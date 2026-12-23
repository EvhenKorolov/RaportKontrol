//! Метки в Проводнике Windows: цветной кружок на значках файлов, которые есть в программе.
//!
//! Сами метки рисует библиотека `shell-ext` (её загружает Проводник). Программа:
//! - ведёт список отмеченных путей (`%LOCALAPPDATA%\RaportKontrol\explorer-marks.txt`) и сообщает
//!   Проводнику, какие значки перерисовать;
//! - кладёт библиотеку и значки в `%LOCALAPPDATA%\RaportKontrol\shell`;
//! - регистрирует их в Windows. Список меток Проводника лежит в HKLM, поэтому установка и удаление
//!   выполняются отдельным запуском программы с правами администратора (Windows спрашивает разрешение).
use crate::*;
use winreg::enums::{HKEY_LOCAL_MACHINE, KEY_READ};
use winreg::RegKey;

const DLL: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/rk_shell.dll"));
const ICONS: [(&str, &[u8]); 4] = [
    ("report", include_bytes!("../../shell-ext/icons/rk-report.ico")),
    ("sheet", include_bytes!("../../shell-ext/icons/rk-sheet.ico")),
    ("order", include_bytes!("../../shell-ext/icons/rk-order.ico")),
    ("package", include_bytes!("../../shell-ext/icons/rk-package.ico")),
];
const OVERLAYS: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\ShellIconOverlayIdentifiers";
const APPROVED: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved";

/// Имя метки в списке Проводника. Проводник показывает только первые 15 меток по алфавиту;
/// два пробела в начале ставят наши выше остальных (у MEGA, Dropbox и других — один).
fn overlay_name(i: usize, name: &str) -> String {
    format!("  RaportKontrol{} {name}", i + 1)
}

pub fn shell_dir() -> Option<PathBuf> {
    rk_shell::marks_file().and_then(|f| f.parent().map(|d| d.join("shell")))
}

// ---------- список отмеченных путей ----------

/// Отмеченные пути: (буква типа, путь). Файл, прикреплённый в нескольких ролях, получает самую важную:
/// приказ, затем ведомость, затем рапорт. Папки собранных пакетов — отдельная метка.
pub fn collect(c: &Connection) -> Res<Vec<(u8, String)>> {
    Ok(entries(c)?.into_iter().map(|e| (e.k, rk_shell::norm(&e.path))).collect())
}

fn render(list: &[(u8, String)]) -> String {
    list.iter().map(|(k, p)| format!("{}\t{p}\n", *k as char)).collect()
}

static LAST: Mutex<Option<String>> = Mutex::new(None);

/// Обновить список для Проводника, если метки включены и что-то изменилось. Вызывается при каждой
/// сборке состояния программы — то есть после любого изменения; если список прежний, файл не трогается.
pub fn sync(c: &Connection) {
    sync_extras(c);
    let on = setting(c, "explorer_marks") == "1";
    let Some(file) = rk_shell::marks_file() else { return };
    let text = if on { collect(c).map(|l| render(&l)).unwrap_or_default() } else { String::new() };
    let mut last = LAST.lock().unwrap_or_else(|e| e.into_inner());
    let old = match last.as_ref() {
        Some(t) => t.clone(),
        None => std::fs::read_to_string(&file).unwrap_or_default(),
    };
    if last.is_some() && old == text {
        return;
    }
    if old != text || (on && !file.is_file()) {
        if on {
            let _ = std::fs::create_dir_all(file.parent().unwrap());
            let tmp = file.with_extension("tmp");
            if std::fs::write(&tmp, &text).is_err() || std::fs::rename(&tmp, &file).is_err() {
                let _ = std::fs::remove_file(&tmp);
                return; // попробуем при следующем изменении
            }
        } else {
            let _ = std::fs::remove_file(&file);
        }
        notify(changed(&old, &text));
    }
    *last = Some(text);
}

/// Пути, у которых метка появилась, пропала или сменила цвет.
fn changed(old: &str, new: &str) -> Vec<String> {
    let a = rk_shell::parse(old);
    let b = rk_shell::parse(new);
    let mut v: Vec<String> = a.iter().filter(|(p, k)| b.get(*p) != Some(k)).map(|(p, _)| p.clone()).collect();
    v.extend(b.keys().filter(|p| !a.contains_key(*p)).cloned());
    v
}

/// Попросить Проводник перерисовать значки. С задержкой: библиотека перечитывает список не чаще раза в 0,4 с.
fn notify(paths: Vec<String>) {
    use windows_sys::Win32::UI::Shell::{SHChangeNotify, SHCNE_ASSOCCHANGED, SHCNE_UPDATEITEM, SHCNF_FLUSHNOWAIT, SHCNF_IDLIST, SHCNF_PATHW};
    if paths.is_empty() {
        return;
    }
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(700));
        unsafe {
            if paths.len() > 400 {
                // много сразу (включили метки) — одна общая команда «обновить значки»
                SHChangeNotify(SHCNE_ASSOCCHANGED as i32, SHCNF_IDLIST, std::ptr::null(), std::ptr::null());
                return;
            }
            for p in paths {
                let w: Vec<u16> = p.encode_utf16().chain(Some(0)).collect();
                SHChangeNotify(SHCNE_UPDATEITEM as i32, SHCNF_PATHW | SHCNF_FLUSHNOWAIT, w.as_ptr() as _, std::ptr::null());
            }
        }
    });
}

// ---------- установка ----------

/// Положить библиотеку и значки в `shell`. Загруженную Проводником библиотеку заменить нельзя,
/// но можно переименовать: новая начнёт работать после перезапуска Проводника.
pub fn deploy() -> Res<PathBuf> {
    let dir = shell_dir().ok_or("LOCALAPPDATA not set")?;
    std::fs::create_dir_all(&dir).map_err(err)?;
    for (name, bytes) in ICONS {
        let p = dir.join(format!("rk-{name}.ico"));
        if std::fs::read(&p).ok().as_deref() != Some(bytes) {
            std::fs::write(&p, bytes).map_err(err)?;
        }
    }
    let dll = dir.join("rk-shell.dll");
    if std::fs::read(&dll).ok().as_deref() != Some(DLL) {
        if dll.exists() && std::fs::remove_file(&dll).is_err() {
            let old = dir.join(format!("rk-shell-old-{}.dll", Local::now().format("%Y%m%d%H%M%S")));
            std::fs::rename(&dll, &old).map_err(err)?;
        }
        std::fs::write(&dll, DLL).map_err(err)?;
    }
    // прежние версии, которые Проводник уже отпустил
    for e in std::fs::read_dir(&dir).map(|r| r.flatten().collect::<Vec<_>>()).unwrap_or_default() {
        if e.file_name().to_string_lossy().starts_with("rk-shell-old-") {
            let _ = std::fs::remove_file(e.path());
        }
    }
    Ok(dll)
}

/// Зарегистрирована ли библиотека, и где она лежит.
pub fn registered() -> Option<PathBuf> {
    let hk = RegKey::predef(HKEY_LOCAL_MACHINE);
    let first = rk_shell::clsid(0);
    let dll: String = hk.open_subkey_with_flags(format!(r"SOFTWARE\Classes\CLSID\{first}\InprocServer32"), KEY_READ).ok()?.get_value("").ok()?;
    let ov = hk.open_subkey_with_flags(OVERLAYS, KEY_READ).ok()?;
    ov.open_subkey(overlay_name(0, rk_shell::KINDS[0].2)).ok()?;
    Some(PathBuf::from(dll))
}

/// Запуск с правами администратора: `--explorer-marks install <dll>` или `--explorer-marks remove`.
pub fn elevated(args: &[String]) -> i32 {
    let hk = RegKey::predef(HKEY_LOCAL_MACHINE);
    let res: std::io::Result<()> = (|| {
        let approved = hk.create_subkey(APPROVED)?.0;
        let overlays = hk.create_subkey(OVERLAYS)?.0;
        let install = args.first().map(String::as_str) == Some("install");
        let cols = install && args.get(2).map(String::as_str) == Some("1");
        let lang = args.get(3).cloned().unwrap_or_default();
        // сначала вернуть прежние обработчики свойств, потом убирать наш класс
        if !cols {
            cols_restore(&hk);
        }
        let menu = format!("{{{:?}}}", rk_shell::MENU);
        let props = format!("{{{:?}}}", rk_shell::PROPS);
        for id in [&menu, &props] {
            let _ = hk.delete_subkey_all(format!(r"SOFTWARE\Classes\CLSID\{id}"));
            let _ = approved.delete_value(id);
        }
        for base in [r"SOFTWARE\Classes\*\shell", r"SOFTWARE\Classes\Directory\shell"] {
            let _ = hk.delete_subkey_all(format!(r"{base}\RaportKontrol.Open"));
        }
        for (i, k) in rk_shell::KINDS.iter().enumerate() {
            let id = rk_shell::clsid(i);
            let _ = overlays.delete_subkey_all(overlay_name(i, k.2));
            let _ = hk.delete_subkey_all(format!(r"SOFTWARE\Classes\CLSID\{id}"));
            let _ = approved.delete_value(&id);
        }
        let schema_file = shell_dir().map(|d| d.join("raportkontrol.propdesc"));
        if !cols {
            if let Some(f) = schema_file.as_ref().filter(|f| f.is_file()) {
                let _ = rk_shell::schema(f, false);
                let _ = std::fs::remove_file(f);
            }
        }
        if install {
            let dll = args.get(1).ok_or_else(|| std::io::Error::other("no dll"))?;
            let class = |id: &str, desc: &str, model: &str| -> std::io::Result<()> {
                let (cls, _) = hk.create_subkey(format!(r"SOFTWARE\Classes\CLSID\{id}"))?;
                cls.set_value("", &desc)?;
                let (srv, _) = cls.create_subkey("InprocServer32")?;
                srv.set_value("", dll)?;
                srv.set_value("ThreadingModel", &model)?;
                approved.set_value(id, &desc)?;
                Ok(())
            };
            // пункт меню правого щелчка: у файлов и у папок (пакеты)
            class(&menu, "Рапорт-Контроль: пункт меню", "Apartment")?;
            for base in [r"SOFTWARE\Classes\*\shell", r"SOFTWARE\Classes\Directory\shell"] {
                let (k, _) = hk.create_subkey(format!(r"{base}\RaportKontrol.Open"))?;
                k.set_value("ExplorerCommandHandler", &menu)?;
                k.set_value("MUIVerb", &rk_shell::menu_title(&lang))?;
            }
            if cols {
                class(&props, "Рапорт-Контроль: колонки", "Both")?;
                if let Some(f) = &schema_file {
                    let (a, b) = col_titles(&lang);
                    std::fs::write(f, rk_shell::propdesc(a, b))?;
                    rk_shell::schema(f, true).map_err(|e| std::io::Error::other(e.to_string()))?;
                }
                cols_install(&hk)?;
            }
            for (i, k) in rk_shell::KINDS.iter().enumerate() {
                let id = rk_shell::clsid(i);
                let desc = format!("Рапорт-Контроль: метка «{}»", k.2);
                let (cls, _) = hk.create_subkey(format!(r"SOFTWARE\Classes\CLSID\{id}"))?;
                cls.set_value("", &desc)?;
                let (srv, _) = cls.create_subkey("InprocServer32")?;
                srv.set_value("", dll)?;
                srv.set_value("ThreadingModel", &"Apartment")?;
                overlays.create_subkey(overlay_name(i, k.2))?.0.set_value("", &id)?;
                approved.set_value(&id, &desc)?;
            }
        }
        Ok(())
    })();
    i32::from(res.is_err())
}

/// Запустить эту же программу с правами администратора и дождаться её.
fn run_elevated(lang: &str, params: &str) -> Res<()> {
    let tr = |ru: &str, uk: &str, en: &str| match lang { "uk" => uk, "en" => en, _ => ru }.to_string();
    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_CANCELLED};
    use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject};
    use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    let w = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
    let exe = std::env::current_exe().map_err(err)?;
    let (verb, file, par) = (w("runas"), w(&exe.to_string_lossy()), w(params));
    let mut info: SHELLEXECUTEINFOW = unsafe { std::mem::zeroed() };
    info.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
    info.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC;
    info.lpVerb = verb.as_ptr();
    info.lpFile = file.as_ptr();
    info.lpParameters = par.as_ptr();
    unsafe {
        if ShellExecuteExW(&mut info) == 0 {
            return Err(if GetLastError() == ERROR_CANCELLED {
                tr("Windows не получил разрешения администратора — ничего не изменено", "Windows не отримав дозволу адміністратора — нічого не змінено", "Windows did not get administrator permission — nothing was changed")
            } else {
                format!("ShellExecuteEx: {}", std::io::Error::last_os_error())
            });
        }
        WaitForSingleObject(info.hProcess, 60_000);
        let mut code = 1u32;
        GetExitCodeProcess(info.hProcess, &mut code);
        CloseHandle(info.hProcess);
        if code != 0 {
            return Err(tr("Не удалось записать настройки Проводника", "Не вдалося записати налаштування Провідника", "Could not write the File Explorer settings"));
        }
    }
    Ok(())
}

fn status_of(c: &Connection) -> Value {
    let list = if setting(c, "explorer_marks") == "1" { collect(c).unwrap_or_default() } else { Vec::new() };
    let n = |k: u8| list.iter().filter(|x| x.0 == k).count();
    json!({
        "supported": true,
        "on": setting(c, "explorer_marks") == "1",
        "installed": registered().is_some_and(|p| p.is_file()),
        "menu": menu_installed(),
        "cols": cols_installed(),
        "folders": setting(c, "explorer_folders") == "1" && nav_registered(),
        "counts": { "report": n(b'r'), "sheet": n(b's'), "order": n(b'o'), "package": n(b'p') },
    })
}

#[tauri::command]
pub fn explorer_status(db: State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    Ok(status_of(&c))
}

fn set_on(c: &Connection, on: bool) -> Res<()> {
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('explorer_marks', ?1)", [if on { "1" } else { "0" }]).map_err(err)?;
    sync(c);
    Ok(())
}

fn lang(db: &State<Db>) -> Res<String> {
    Ok(setting(&*db.0.lock().map_err(err)?, "lang"))
}

/// Включить метки: библиотека на место, разрешение администратора (его спрашивает Windows; база всё это время свободна).
#[tauri::command(async)]
pub fn explorer_install(db: State<Db>, cols: Option<bool>) -> Res<Value> {
    let dll = deploy()?;
    let lang = lang(&db)?;
    let cols = cols.unwrap_or_else(cols_installed);
    run_elevated(&lang, &format!("--explorer-marks install \"{}\" {} {}", dll.display(), u8::from(cols), if lang.is_empty() { "uk" } else { &lang }))?;
    let c = db.0.lock().map_err(err)?;
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('explorer_cols', ?1)", [if cols { "1" } else { "0" }]).map_err(err)?;
    set_on(&c, true)?;
    Ok(status_of(&c))
}

#[tauri::command(async)]
pub fn explorer_remove(db: State<Db>) -> Res<Value> {
    if registered().is_some() || menu_installed() || cols_installed() {
        run_elevated(&lang(&db)?, "--explorer-marks remove")?;
    }
    let c = db.0.lock().map_err(err)?;
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('explorer_cols', '0')", []).map_err(err)?;
    set_on(&c, false)?;
    Ok(status_of(&c))
}

/// Перезапуск Проводника: только так он подхватывает новую или убирает удалённую библиотеку.
#[tauri::command(async)]
pub fn explorer_restart() -> Res<()> {
    const NO_WINDOW: u32 = 0x0800_0000;
    let running = || {
        Command::new("tasklist").args(["/fi", "imagename eq explorer.exe", "/nh"]).creation_flags(NO_WINDOW).output()
            .map(|o| String::from_utf8_lossy(&o.stdout).to_lowercase().contains("explorer.exe")).unwrap_or(false)
    };
    Command::new("taskkill").args(["/f", "/im", "explorer.exe"]).creation_flags(NO_WINDOW).status().map_err(err)?;
    // Windows обычно сам запускает Проводник снова; если нет — запускаем мы
    for _ in 0..8 {
        std::thread::sleep(std::time::Duration::from_millis(500));
        if running() {
            return Ok(());
        }
    }
    let win = std::env::var("WINDIR").unwrap_or_else(|_| r"C:\Windows".into());
    Command::new(Path::new(&win).join("explorer.exe")).spawn().map_err(err)?;
    Ok(())
}

// ---------- колонки, папки по типам, пункт меню ----------

/// Расширения, для которых ставятся колонки (прежний обработчик каждого сохраняется и работает дальше).
pub const COL_EXTS: [&str; 17] = [".pdf", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".odt", ".rtf", ".txt", ".jpg", ".jpeg", ".png", ".tif", ".tiff", ".heic", ".bmp", ".webp"];
const HANDLERS: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\PropertySystem\PropertyHandlers";
/// Папка «Рапорт-Контроль» в левой панели Проводника.
pub const NAV: &str = "{8224CB17-AD6E-4FD7-9FD5-76E2569D9599}";
const NAV_NS: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\Desktop\NameSpace";
const NAV_HIDE: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\HideDesktopIcons\NewStartPanel";

/// Файл в программе: путь, буква типа, рапорт, его номер и дата, служба.
#[derive(Clone, PartialEq, Debug)]
pub struct Entry {
    pub path: String,
    pub k: u8,
    pub report: i64,
    pub number: String,
    pub date: String,
    pub service: String,
}

/// Все файлы и папки пакетов программы, по одному на путь (роль — как у меток).
pub fn entries(c: &Connection) -> Res<Vec<Entry>> {
    let rank = |k: u8| match k { b'o' => 3, b's' => 2, _ => 1 };
    let mut by: HashMap<String, Entry> = HashMap::new();
    let mut st = c
        .prepare(
            "SELECT f.path, f.kind, f.service_id IS NOT NULL, COALESCE(r.id, 0), COALESCE(r.number, ''), COALESCE(r.sent_date, ''), COALESCE(s.name, '')
             FROM files f LEFT JOIN services s ON s.id = f.service_id
             LEFT JOIN reports r ON r.id = COALESCE(f.report_id, s.report_id)",
        )
        .map_err(err)?;
    let rows = st
        .query_map([], |r| {
            let (kind, svc): (String, bool) = (r.get(1)?, r.get(2)?);
            Ok(Entry {
                path: r.get(0)?,
                k: if kind == "order" { b'o' } else if svc { b's' } else { b'r' },
                report: r.get(3)?,
                number: r.get(4)?,
                date: r.get(5)?,
                service: r.get(6)?,
            })
        })
        .map_err(err)?;
    for e in rows.flatten() {
        let key = rk_shell::norm(&e.path);
        if by.get(&key).map_or(true, |old| rank(e.k) > rank(old.k)) {
            by.insert(key, e);
        }
    }
    let mut st = c.prepare("SELECT archive_path, id, number, sent_date FROM reports WHERE archive_path IS NOT NULL AND archive_path <> ''").map_err(err)?;
    let rows = st.query_map([], |r| Ok(Entry { path: r.get(0)?, k: b'p', report: r.get(1)?, number: r.get(2)?, date: r.get(3)?, service: String::new() })).map_err(err)?;
    for e in rows.flatten() {
        by.entry(rk_shell::norm(&e.path)).or_insert(e);
    }
    let mut v: Vec<Entry> = by.into_values().collect();
    v.sort_by(|a, b| rk_shell::norm(&a.path).cmp(&rk_shell::norm(&b.path)));
    Ok(v)
}

fn kind_label(lang: &str, k: u8) -> &'static str {
    let i = match k { b'r' => 0, b's' => 1, b'o' => 2, _ => 3 };
    match lang {
        "ru" => ["Рапорт", "Ведомость", "Приказ", "Пакет"][i],
        "en" => ["Report", "Sheet", "Order", "Package"][i],
        _ => ["Рапорт", "Відомість", "Наказ", "Пакет"][i],
    }
}

/// Подпись рапорта для колонки: дата впереди, чтобы сортировка шла по времени.
fn report_label(e: &Entry) -> String {
    let mut s = String::new();
    if !e.date.is_empty() {
        s.push_str(&e.date);
    }
    if !e.number.is_empty() {
        if !s.is_empty() {
            s.push_str(" · ");
        }
        s.push_str("№ ");
        s.push_str(&e.number);
    }
    if !e.service.is_empty() {
        if !s.is_empty() {
            s.push_str(" · ");
        }
        s.push_str(&e.service);
    }
    s
}

fn col_titles(lang: &str) -> (&'static str, &'static str) {
    match lang {
        "en" => ("Raport-Kontrol", "Raport-Kontrol: report"),
        "ru" => ("Рапорт-Контроль", "Рапорт-Контроль: рапорт"),
        _ => ("Рапорт-Контроль", "Рапорт-Контроль: рапорт"),
    }
}

/// Строки списка для колонок: имя файла, размер, тип, рапорт.
fn render_cols(lang: &str, list: &[Entry], size: impl Fn(&str) -> u64) -> String {
    let mut out = String::new();
    for e in list {
        let name = Path::new(&e.path).file_name().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
        if name.is_empty() || e.k == b'p' {
            continue; // папкам пакетов колонки не нужны: у папок нет обработчика свойств
        }
        let clean = |s: &str| s.replace(['\t', '\n', '\r'], " ");
        out.push_str(&format!("{}\t{}\t{}\t{}\n", clean(&name), size(&e.path), kind_label(lang, e.k), clean(&report_label(e))));
    }
    out
}

fn folder_names(lang: &str) -> [&'static str; 6] {
    match lang {
        "ru" => ["Рапорты", "Ведомости", "Приказы", "Пакеты", "По службам", "По месяцам"],
        "en" => ["Reports", "Sheets", "Orders", "Packages", "By service", "By month"],
        _ => ["Рапорти", "Відомості", "Накази", "Пакети", "За службами", "За місяцями"],
    }
}

/// Имя, допустимое для папки или файла Windows.
fn safe_name(s: &str) -> String {
    let t: String = s.chars().map(|c| if "<>:\"/\\|?*".contains(c) || (c as u32) < 32 { '_' } else { c }).collect();
    let t = t.trim().trim_end_matches(['.', ' ']).to_string();
    if t.is_empty() { "_".into() } else { t.chars().take(80).collect() }
}

/// Какие ярлыки должны лежать в папках по типам: путь ярлыка внутри папки → (цель, подпись).
pub fn plan_links(lang: &str, list: &[Entry]) -> Vec<(String, String, String)> {
    let names = folder_names(lang);
    let mut used: HashMap<String, String> = HashMap::new(); // ярлык (нижний регистр) → цель
    let mut out = Vec::new();
    let mut add = |dir: String, e: &Entry, out: &mut Vec<(String, String, String)>| {
        let file = Path::new(&e.path.trim_end_matches(['\\', '/'])).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        if file.is_empty() {
            return;
        }
        let file = safe_name(&file);
        let target = rk_shell::norm(&e.path);
        for n in 1.. {
            let name = if n == 1 { format!("{file}.lnk") } else { format!("{file} ({n}).lnk") };
            let rel = format!("{dir}\\{name}");
            match used.get(&rel.to_lowercase()) {
                Some(t) if *t == target => return,
                Some(_) => continue,
                None => {
                    used.insert(rel.to_lowercase(), target);
                    out.push((rel, e.path.clone(), report_label(e)));
                    return;
                }
            }
        }
    };
    for e in list {
        let i = match e.k { b'r' => 0, b's' => 1, b'o' => 2, _ => 3 };
        add(names[i].to_string(), e, &mut out);
        if e.k == b's' && !e.service.trim().is_empty() {
            add(format!("{}\\{}", names[4], safe_name(&e.service.to_uppercase())), e, &mut out);
        }
        if e.k != b'p' && e.date.len() >= 7 {
            add(format!("{}\\{}", names[5], &e.date[..7]), e, &mut out);
        }
    }
    out
}

/// Цветные папки в духе FileOS: цвет и знак — как у меток на файлах.
const FOLDER_ICONS: [(&str, &[u8]); 7] = [
    ("report", include_bytes!("../../shell-ext/icons/fld-report.ico")),
    ("sheet", include_bytes!("../../shell-ext/icons/fld-sheet.ico")),
    ("order", include_bytes!("../../shell-ext/icons/fld-order.ico")),
    ("package", include_bytes!("../../shell-ext/icons/fld-package.ico")),
    ("service", include_bytes!("../../shell-ext/icons/fld-service.ico")),
    ("month", include_bytes!("../../shell-ext/icons/fld-month.ico")),
    ("root", include_bytes!("../../shell-ext/icons/fld-root.ico")),
];

fn attrs(p: &Path, add: u32, remove: u32) {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::{GetFileAttributesW, SetFileAttributesW, INVALID_FILE_ATTRIBUTES};
    let w: Vec<u16> = p.as_os_str().encode_wide().chain(Some(0)).collect();
    unsafe {
        let a = GetFileAttributesW(w.as_ptr());
        if a != INVALID_FILE_ATTRIBUTES && (a | add) & !remove != a {
            SetFileAttributesW(w.as_ptr(), (a | add) & !remove);
        }
    }
}

/// Значки папок (скрытая `.icons` в корне). Путь к значку `kind`.
fn folder_icon(root: &Path, kind: &str) -> Option<PathBuf> {
    let dir = root.join(".icons");
    let (_, bytes) = FOLDER_ICONS.iter().find(|x| x.0 == kind)?;
    let p = dir.join(format!("fld-{kind}.ico"));
    if std::fs::read(&p).ok().as_deref() != Some(*bytes) {
        std::fs::create_dir_all(&dir).ok()?;
        std::fs::write(&p, bytes).ok()?;
        attrs(&dir, windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_HIDDEN, 0);
    }
    Some(p)
}

/// Папке — свой значок через `desktop.ini` (так делает и сам Windows для «Документов», «Загрузок»).
fn set_folder_icon(dir: &Path, icon: &Path) {
    use windows_sys::Win32::Storage::FileSystem::{FILE_ATTRIBUTE_HIDDEN, FILE_ATTRIBUTE_READONLY, FILE_ATTRIBUTE_SYSTEM};
    if !dir.is_dir() {
        return;
    }
    let ini = dir.join("desktop.ini");
    let text = format!("[.ShellClassInfo]\r\nIconResource={},0\r\n[RaportKontrol]\r\nIcons=2\r\n", icon.display());
    // UTF-16 с меткой порядка байтов: путь может быть не латиницей
    let bytes: Vec<u8> = [0xFFu8, 0xFE].into_iter().chain(text.encode_utf16().flat_map(|c| c.to_le_bytes())).collect();
    if std::fs::read(&ini).ok().as_deref() != Some(bytes.as_slice()) {
        attrs(&ini, 0, FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM | FILE_ATTRIBUTE_READONLY);
        if std::fs::write(&ini, &bytes).is_err() {
            return;
        }
        touch_dir(dir);
    }
    attrs(&ini, FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM, 0);
    // Проводник читает desktop.ini только у папок с атрибутом «только чтение» или «системный»
    attrs(dir, FILE_ATTRIBUTE_READONLY, 0);
}

/// Проводник хранит эскиз папки, пока не изменится её дата: без этого крупные значки остаются жёлтыми.
fn touch_dir(dir: &Path) {
    use std::os::windows::fs::OpenOptionsExt;
    const FILE_WRITE_ATTRIBUTES: u32 = 0x100;
    const FILE_FLAG_BACKUP_SEMANTICS: u32 = 0x0200_0000;
    if let Ok(f) = std::fs::OpenOptions::new().access_mode(FILE_WRITE_ATTRIBUTES).custom_flags(FILE_FLAG_BACKUP_SEMANTICS).open(dir) {
        let _ = f.set_modified(std::time::SystemTime::now());
    }
    use windows_sys::Win32::UI::Shell::{SHChangeNotify, SHCNE_UPDATEITEM, SHCNF_FLUSHNOWAIT, SHCNF_PATHW};
    let w: Vec<u16> = dir.to_string_lossy().encode_utf16().chain(Some(0)).collect();
    unsafe { SHChangeNotify(SHCNE_UPDATEITEM as i32, SHCNF_PATHW | SHCNF_FLUSHNOWAIT, w.as_ptr() as _, std::ptr::null()) };
}

/// Метки для ярлыков в папках по типам (цвет — по файлу, на который ярлык ведёт) и для самих разделов.
pub fn link_marks(root: &Path, lang: &str, plan: &[(String, String, String)], list: &[Entry]) -> String {
    let kinds: HashMap<String, u8> = list.iter().map(|e| (rk_shell::norm(&e.path), e.k)).collect();
    let mut out = String::new();
    for (rel, target, _) in plan {
        if let Some(k) = kinds.get(&rk_shell::norm(target)) {
            out.push_str(&format!("{}\t{}\n", *k as char, rk_shell::norm(&root.join(rel).to_string_lossy())));
        }
    }
    for (name, k) in folder_names(lang).iter().zip([b'r', b's', b'o', b'p']) {
        out.push_str(&format!("{}\t{}\n", k as char, rk_shell::norm(&root.join(name).to_string_lossy())));
    }
    out
}

/// Значки всех папок по типам: разделы, папки служб и месяцев внутри, сам корень.
pub fn decorate(root: &Path, lang: &str) {
    let names = folder_names(lang);
    let kinds = ["report", "sheet", "order", "package", "service", "month"];
    if let Some(i) = folder_icon(root, "root") {
        set_folder_icon(root, &i);
    }
    for (name, kind) in names.iter().zip(kinds) {
        let Some(icon) = folder_icon(root, kind) else { continue };
        let dir = root.join(name);
        set_folder_icon(&dir, &icon);
        if kind == "service" || kind == "month" {
            for e in std::fs::read_dir(&dir).map(|r| r.flatten().collect::<Vec<_>>()).unwrap_or_default() {
                if e.file_type().is_ok_and(|t| t.is_dir()) {
                    set_folder_icon(&e.path(), &icon);
                }
            }
        }
    }
}

fn folders_root() -> Option<PathBuf> {
    rk_shell::data_dir().map(|d| d.join("Folders"))
}

/// Привести папки по типам к плану. Удаляются только ярлыки, созданные программой (они записаны в `folders.txt`).
pub fn sync_folders(root: &Path, plan: &[(String, String, String)]) -> Res<usize> {
    let manifest = root.join("folders.txt");
    let old: HashMap<String, String> = std::fs::read_to_string(&manifest)
        .unwrap_or_default()
        .lines()
        .filter_map(|l| l.split_once('\t').map(|(a, b)| (a.to_string(), b.to_string())))
        .collect();
    let want: HashMap<&str, &str> = plan.iter().map(|(r, t, _)| (r.as_str(), t.as_str())).collect();
    for (rel, target) in &old {
        if want.get(rel.as_str()) != Some(&target.as_str()) && rel.ends_with(".lnk") && !rel.contains("..") {
            let _ = std::fs::remove_file(root.join(rel));
        }
    }
    std::fs::create_dir_all(root).map_err(err)?;
    let mut made = Vec::new();
    for (rel, target, desc) in plan {
        let lnk = root.join(rel);
        if old.get(rel) != Some(target) || !lnk.is_file() {
            if let Some(d) = lnk.parent() {
                let _ = std::fs::create_dir_all(d);
            }
            if rk_shell::make_link(&lnk, Path::new(target), desc).is_err() {
                continue;
            }
        }
        made.push(format!("{rel}\t{target}\n"));
    }
    // пустые папки, оставшиеся от удалённых ярлыков
    fn prune(d: &Path, top: bool) {
        if let Ok(rd) = std::fs::read_dir(d) {
            for e in rd.flatten() {
                if e.file_type().is_ok_and(|t| t.is_dir()) && e.file_name() != ".icons" {
                    prune(&e.path(), false);
                }
            }
        }
        if !top {
            // в папке остался только её значок (desktop.ini) — она пустая
            let only_ini = std::fs::read_dir(d).map(|r| r.flatten().all(|e| e.file_name().eq_ignore_ascii_case("desktop.ini"))).unwrap_or(false);
            if only_ini {
                let ini = d.join("desktop.ini");
                attrs(&ini, 0, 0x7); // только чтение, скрытый, системный
                let _ = std::fs::remove_file(&ini);
                attrs(d, 0, 0x1);
            }
            let _ = std::fs::remove_dir(d); // удалится, только если пустая
        }
    }
    prune(root, true);
    std::fs::write(&manifest, made.concat()).map_err(err)?;
    hide(&manifest);
    Ok(made.len())
}

fn hide(p: &Path) {
    use std::os::windows::ffi::OsStrExt;
    let w: Vec<u16> = p.as_os_str().encode_wide().chain(Some(0)).collect();
    unsafe { windows_sys::Win32::Storage::FileSystem::SetFileAttributesW(w.as_ptr(), windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_HIDDEN) };
}

/// Папка «Рапорт-Контроль» в левой панели Проводника (для текущего пользователя, без прав администратора).
pub fn nav_set(on: bool, lang: &str) -> Res<()> {
    use winreg::enums::HKEY_CURRENT_USER;
    let hk = RegKey::predef(HKEY_CURRENT_USER);
    let cls = format!(r"Software\Classes\CLSID\{NAV}");
    if !on {
        let _ = hk.delete_subkey_all(&cls);
        let _ = hk.delete_subkey_all(format!(r"{NAV_NS}\{NAV}"));
        if let Ok(k) = hk.open_subkey_with_flags(NAV_HIDE, winreg::enums::KEY_SET_VALUE) {
            let _ = k.delete_value(NAV);
        }
        notify_dir(None);
        return Ok(());
    }
    let root = folders_root().ok_or("LOCALAPPDATA not set")?;
    std::fs::create_dir_all(&root).map_err(err)?;
    let exe = std::env::current_exe().map_err(err)?;
    let name = if lang == "en" { "Raport-Kontrol" } else { "Рапорт-Контроль" };
    let (k, _) = hk.create_subkey(&cls).map_err(err)?;
    k.set_value("", &name).map_err(err)?;
    k.set_value("System.IsPinnedToNameSpaceTree", &1u32).map_err(err)?;
    k.set_value("SortOrderIndex", &0x42u32).map_err(err)?;
    let icon = folder_icon(&root, "root").map(|p| format!("{},0", p.display())).unwrap_or_else(|| format!("{},0", exe.display()));
    k.create_subkey("DefaultIcon").map_err(err)?.0.set_value("", &icon).map_err(err)?;
    let (srv, _) = k.create_subkey("InProcServer32").map_err(err)?;
    srv.set_value("", &r"%SystemRoot%\system32\shell32.dll".to_string()).map_err(err)?;
    let (inst, _) = k.create_subkey("Instance").map_err(err)?;
    inst.set_value("CLSID", &"{0E5AAE11-A475-4c5b-AB00-C66DE400274E}").map_err(err)?;
    let (bag, _) = inst.create_subkey("InitPropertyBag").map_err(err)?;
    bag.set_value("Attributes", &0x11u32).map_err(err)?;
    bag.set_value("TargetFolderPath", &root.to_string_lossy().to_string()).map_err(err)?;
    let (sf, _) = k.create_subkey("ShellFolder").map_err(err)?;
    sf.set_value("FolderValueFlags", &0x28u32).map_err(err)?;
    sf.set_value("Attributes", &0xF080004Du32).map_err(err)?;
    hk.create_subkey(format!(r"{NAV_NS}\{NAV}")).map_err(err)?.0.set_value("", &name).map_err(err)?;
    hk.create_subkey(NAV_HIDE).map_err(err)?.0.set_value(NAV, &1u32).map_err(err)?;
    notify_dir(None);
    Ok(())
}

pub fn nav_registered() -> bool {
    use winreg::enums::HKEY_CURRENT_USER;
    RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags(format!(r"{NAV_NS}\{NAV}"), KEY_READ).is_ok()
}

/// Сообщить Проводнику, что содержимое папки изменилось (без пути — что изменились ассоциации и левая панель).
fn notify_dir(dir: Option<&Path>) {
    use windows_sys::Win32::UI::Shell::{SHChangeNotify, SHCNE_ASSOCCHANGED, SHCNE_UPDATEDIR, SHCNF_FLUSHNOWAIT, SHCNF_IDLIST, SHCNF_PATHW};
    unsafe {
        match dir {
            Some(d) => {
                let w: Vec<u16> = d.to_string_lossy().encode_utf16().chain(Some(0)).collect();
                SHChangeNotify(SHCNE_UPDATEDIR as i32, SHCNF_PATHW | SHCNF_FLUSHNOWAIT, w.as_ptr() as _, std::ptr::null());
            }
            None => SHChangeNotify(SHCNE_ASSOCCHANGED as i32, SHCNF_IDLIST, std::ptr::null(), std::ptr::null()),
        }
    }
}

/// Задание для фонового потока: всё, от чего зависят колонки и папки.
#[derive(Clone, PartialEq)]
struct Job {
    lang: String,
    cols: bool,
    folders: bool,
    list: Vec<Entry>,
}
static LAST_JOB: Mutex<Option<Job>> = Mutex::new(None);
static NEXT_JOB: Mutex<Option<Job>> = Mutex::new(None);
static WORKING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Колонки, папки и путь к программе для пункта меню. Под замком базы только запрос; файлы (размеры,
/// ярлыки) — в фоновом потоке, последнее задание вытесняет ожидающее.
fn sync_extras(c: &Connection) {
    let lang = setting(c, "lang");
    write_app_file(&lang);
    let cols = setting(c, "explorer_cols") == "1";
    let folders = setting(c, "explorer_folders") == "1";
    let list = if cols || folders { entries(c).unwrap_or_default() } else { Vec::new() };
    let job = Job { lang, cols, folders, list };
    {
        let mut last = LAST_JOB.lock().unwrap_or_else(|e| e.into_inner());
        if last.as_ref() == Some(&job) {
            return;
        }
        *last = Some(job.clone());
    }
    *NEXT_JOB.lock().unwrap_or_else(|e| e.into_inner()) = Some(job);
    if WORKING.swap(true, Ordering::SeqCst) {
        return; // поток уже работает и заберёт новое задание
    }
    std::thread::spawn(|| loop {
        std::thread::sleep(std::time::Duration::from_millis(300));
        let job = NEXT_JOB.lock().unwrap_or_else(|e| e.into_inner()).take();
        let Some(job) = job else {
            WORKING.store(false, Ordering::SeqCst);
            // задание могло прийти между take и store
            if NEXT_JOB.lock().map(|j| j.is_none()).unwrap_or(true) || WORKING.swap(true, Ordering::SeqCst) {
                return;
            }
            continue;
        };
        run_job(&job);
    });
}

fn run_job(job: &Job) {
    if let Some(f) = rk_shell::cols_file() {
        if job.cols {
            let text = render_cols(&job.lang, &job.list, |p| std::fs::metadata(p).map(|m| m.len()).unwrap_or(0));
            if std::fs::read_to_string(&f).ok().as_deref() != Some(text.as_str()) {
                let _ = std::fs::create_dir_all(f.parent().unwrap());
                let tmp = f.with_extension("tmp");
                if std::fs::write(&tmp, &text).is_ok() && std::fs::rename(&tmp, &f).is_err() {
                    let _ = std::fs::remove_file(&tmp);
                }
            }
        } else {
            let _ = std::fs::remove_file(&f);
        }
    }
    if let Some(root) = folders_root() {
        let plan = if job.folders {
            let live: Vec<Entry> = job.list.iter().filter(|e| Path::new(&e.path).exists()).cloned().collect();
            plan_links(&job.lang, &live)
        } else {
            Vec::new()
        };
        if job.folders || root.exists() {
            if sync_folders(&root, &plan).is_ok() {
                if job.folders {
                    decorate(&root, &job.lang);
                }
                if let Some(f) = rk_shell::links_file() {
                    let text = if job.folders { link_marks(&root, &job.lang, &plan, &job.list) } else { String::new() };
                    if std::fs::read_to_string(&f).unwrap_or_default() != text {
                        if text.is_empty() {
                            let _ = std::fs::remove_file(&f);
                        } else {
                            let tmp = f.with_extension("tmp");
                            if std::fs::write(&tmp, &text).is_ok() && std::fs::rename(&tmp, &f).is_err() {
                                let _ = std::fs::remove_file(&tmp);
                            }
                        }
                        // значки ярлыков: библиотека перечитывает список не чаще раза в 0,4 с
                        std::thread::sleep(std::time::Duration::from_millis(700));
                        notify_dir(None);
                    }
                }
                notify_dir(Some(&root));
            }
        }
        if !job.folders && root.exists() {
            let _ = std::fs::remove_file(root.join("folders.txt"));
            let _ = std::fs::remove_dir_all(root.join(".icons")); // только наши значки
            let ini = root.join("desktop.ini");
            attrs(&ini, 0, 0x7);
            let _ = std::fs::remove_file(&ini);
            attrs(&root, 0, 0x1);
            let _ = std::fs::remove_dir(&root);
        }
    }
}

static APP_FILE: Mutex<Option<String>> = Mutex::new(None);

/// Путь к программе и язык — для пункта меню Проводника.
fn write_app_file(lang: &str) {
    let Ok(exe) = std::env::current_exe() else { return };
    let text = format!("{}\n{lang}\n", exe.display());
    let mut last = APP_FILE.lock().unwrap_or_else(|e| e.into_inner());
    if last.as_deref() == Some(text.as_str()) {
        return;
    }
    let Some(f) = rk_shell::app_file() else { return };
    if std::fs::read_to_string(&f).ok().as_deref() != Some(text.as_str()) {
        let _ = std::fs::create_dir_all(f.parent().unwrap());
        if std::fs::write(&f, &text).is_err() {
            return;
        }
    }
    *last = Some(text);
}

// ---------- «Открыть в Рапорт-Контроле» ----------

/// Рапорт, к которому относится файл или папка пакета.
pub fn find_report(c: &Connection, path: &str) -> Option<i64> {
    let key = rk_shell::norm(path);
    entries(c).ok()?.into_iter().find(|e| rk_shell::norm(&e.path) == key && e.report > 0).map(|e| e.report)
}

/// Путь после `--open` в строке запуска.
pub fn open_arg(args: &[String]) -> Option<String> {
    args.iter().position(|a| a == "--open").and_then(|i| args.get(i + 1)).cloned()
}

pub static PENDING_OPEN: Mutex<Option<String>> = Mutex::new(None);

/// Программа запущена пунктом меню: окно открывается и спрашивает, какой рапорт показать.
#[tauri::command]
pub fn explorer_take_open(db: State<Db>) -> Res<Value> {
    let Some(p) = PENDING_OPEN.lock().map_err(err)?.take() else { return Ok(Value::Null) };
    let c = db.0.lock().map_err(err)?;
    Ok(json!({ "path": p, "id": find_report(&c, &p) }))
}

/// Пункт меню выбран, когда программа уже работает.
pub fn open_from_args(app: &tauri::AppHandle, args: &[String]) {
    let Some(p) = open_arg(args) else { return };
    let id = {
        let db = app.state::<Db>();
        let Ok(c) = db.0.lock();
        find_report(&c, &p)
    };
    use tauri::Emitter;
    let _ = app.emit("explorer-open", json!({ "path": p, "id": id }));
}

// ---------- установка колонок (с правами администратора) ----------

fn saved_values(hk: &RegKey) -> Vec<(String, String)> {
    hk.open_subkey_with_flags(rk_shell::SAVED_HANDLERS, KEY_READ)
        .map(|k| k.enum_values().flatten().map(|(n, v)| (n, v.to_string())).collect())
        .unwrap_or_default()
}

/// Вернуть прежние обработчики свойств.
fn cols_restore(hk: &RegKey) {
    let ours = format!("{{{:?}}}", rk_shell::PROPS);
    for (ext, old) in saved_values(hk) {
        let Ok(k) = hk.open_subkey_with_flags(format!(r"{HANDLERS}\{ext}"), winreg::enums::KEY_ALL_ACCESS) else { continue };
        let cur: String = k.get_value("").unwrap_or_default();
        if !cur.eq_ignore_ascii_case(&ours) {
            continue; // кто-то уже поставил свой — не трогаем
        }
        if old.is_empty() {
            drop(k);
            let _ = hk.delete_subkey(format!(r"{HANDLERS}\{ext}"));
        } else {
            let _ = k.set_value("", &old);
        }
    }
    let _ = hk.delete_subkey_all(rk_shell::SAVED_HANDLERS);
}

/// Поставить колонки поверх прежних обработчиков; прежние запоминаются.
fn cols_install(hk: &RegKey) -> std::io::Result<()> {
    let ours = format!("{{{:?}}}", rk_shell::PROPS);
    let (saved, _) = hk.create_subkey(rk_shell::SAVED_HANDLERS)?;
    for ext in COL_EXTS {
        let (k, _) = hk.create_subkey(format!(r"{HANDLERS}\{ext}"))?;
        let cur: String = k.get_value("").unwrap_or_default();
        if cur.eq_ignore_ascii_case(&ours) {
            continue;
        }
        if !cur.is_empty() && !rk_shell::can_wrap(&cur) {
            continue;
        }
        saved.set_value(ext, &cur)?;
        k.set_value("", &ours)?;
    }
    Ok(())
}

pub fn cols_installed() -> bool {
    !saved_values(&RegKey::predef(HKEY_LOCAL_MACHINE)).is_empty()
}

pub fn menu_installed() -> bool {
    RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey_with_flags(r"SOFTWARE\Classes\*\shell\RaportKontrol.Open", KEY_READ).is_ok()
}

#[tauri::command(async)]
pub fn explorer_folders(db: State<Db>, on: bool) -> Res<Value> {
    let lang = lang(&db)?;
    nav_set(on, &lang)?;
    let c = db.0.lock().map_err(err)?;
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('explorer_folders', ?1)", [if on { "1" } else { "0" }]).map_err(err)?;
    sync(&c);
    Ok(status_of(&c))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marks_by_role_with_order_first() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        for col in ["reports ADD COLUMN archive_path TEXT", "files ADD COLUMN orig_path TEXT", "files ADD COLUMN kind TEXT NOT NULL DEFAULT ''", "reports ADD COLUMN order_date TEXT", "reports ADD COLUMN packed_at TEXT"] {
            c.execute_batch(&format!("ALTER TABLE {col}")).unwrap();
        }
        extra::migrate(&c).unwrap();
        c.execute("INSERT INTO reports(id, number, title, sent_date, note, created_at, archive_path) VALUES (1, '1', '', '2026-12-01', '', '2026-12-01', 'C:/Архів/Пакет 1/')", []).unwrap();
        c.execute("INSERT INTO services(id, report_id, name, position) VALUES (10, 1, 'ЗББ', 0)", []).unwrap();
        for (id, rid, sid, path, kind) in [
            (1, Some(1), None, r"C:\Д\Рапорт.docx", ""),
            (2, None, Some(10), r"C:\Д\Відомість.pdf", ""),
            (3, Some(1), None, r"C:\Д\Наказ.pdf", "order"),
            // тот же файл и как рапорт, и как приказ — метка приказа
            (4, Some(1), None, r"c:/д/наказ.PDF", ""),
        ] {
            c.execute("INSERT INTO files(id, report_id, service_id, path, added_at, kind) VALUES (?1, ?2, ?3, ?4, '2026-12-01', ?5)", params![id, rid, sid, path, kind]).unwrap();
        }
        let got = collect(&c).unwrap();
        assert_eq!(got, vec![
            (b'p', r"c:\архів\пакет 1".to_string()),
            (b's', r"c:\д\відомість.pdf".to_string()),
            (b'o', r"c:\д\наказ.pdf".to_string()),
            (b'r', r"c:\д\рапорт.docx".to_string()),
        ]);
        // список, как его читает библиотека Проводника
        let m = rk_shell::parse(&render(&got));
        assert_eq!(m.get(&rk_shell::norm(r"C:\Д\НАКАЗ.pdf")), Some(&b'o'));
        assert_eq!(changed("r\tc:\\a\ns\tc:\\b\n", "o\tc:\\a\ns\tc:\\b\nr\tc:\\c\n").len(), 2);
        assert!(overlay_name(0, "report") < " MEGA (NotFound)".to_string());
        assert_eq!(rk_shell::clsid(0), "{58A8D83E-7E9E-4D26-9A13-008880D57E7B}");

        // «Открыть в Рапорт-Контроле»: файл службы и папка пакета ведут к своему рапорту
        assert_eq!(find_report(&c, r"C:/Д/ВІДОМІСТЬ.pdf"), Some(1));
        assert_eq!(find_report(&c, r"C:\Архів\Пакет 1"), Some(1));
        assert_eq!(find_report(&c, r"C:\Д\інше.pdf"), None);
        assert_eq!(open_arg(&["x".into(), "--open".into(), r"C:\a b.pdf".into()]), Some(r"C:\a b.pdf".to_string()));

        // колонки: тип и подпись рапорта, по имени и размеру
        c.execute("UPDATE reports SET number = '145/2'", []).unwrap();
        let list = entries(&c).unwrap();
        let cols = rk_shell::parse_cols(&render_cols("uk", &list, |_| 7));
        assert_eq!(rk_shell::pick(&cols, "Відомість.PDF", 7), Some(("Відомість".into(), "2026-12-01 · № 145/2 · ЗББ".into())));
        assert_eq!(rk_shell::pick(&cols, "наказ.pdf", 7).unwrap().0, "Наказ");
        assert!(rk_shell::pick(&cols, "пакет 1", 0).is_none(), "папки пакетов без колонок");

        // папки по типам
        let plan = plan_links("ru", &list);
        let rels: Vec<&str> = plan.iter().map(|x| x.0.as_str()).collect();
        assert!(rels.contains(&r"Ведомости\Відомість.pdf.lnk"), "{rels:?}");
        assert!(rels.contains(&r"По службам\ЗББ\Відомість.pdf.lnk"), "{rels:?}");
        assert!(rels.contains(&r"По месяцам\2026-12\Наказ.pdf.lnk"), "{rels:?}");
        assert!(rels.contains(&r"Пакеты\Пакет 1.lnk"), "{rels:?}");
    }

    #[test]
    fn same_names_and_bad_characters() {
        let e = |path: &str, k: u8, svc: &str| Entry { path: path.into(), k, report: 1, number: "1".into(), date: "2026-01-05".into(), service: svc.into() };
        let plan = plan_links("en", &[e(r"C:\a\x.pdf", b'r', ""), e(r"C:\b\X.pdf", b'r', ""), e(r"C:\c\y.pdf", b's', "A/B:C")]);
        let rels: Vec<&str> = plan.iter().map(|x| x.0.as_str()).collect();
        assert!(rels.contains(&r"Reports\x.pdf.lnk") && rels.contains(&r"Reports\X.pdf (2).lnk"), "{rels:?}");
        assert!(rels.contains(&r"By service\A_B_C\y.pdf.lnk"), "{rels:?}");
        assert_eq!(safe_name(" .. "), "_");
    }

    /// Ярлыки создаются и убираются; чужие файлы в папке не трогаются.
    #[test]
    fn folders_follow_the_plan() {
        let dir = std::env::temp_dir().join(format!("rk-folders-{}", std::process::id()));
        let src = dir.join("src");
        std::fs::create_dir_all(&src).unwrap();
        let (a, b) = (src.join("a.pdf"), src.join("b.pdf"));
        std::fs::write(&a, b"a").unwrap();
        std::fs::write(&b, b"b").unwrap();
        let root = dir.join("Folders");
        let p = |rel: &str, t: &Path| (rel.to_string(), t.to_string_lossy().into_owned(), "d".to_string());
        assert_eq!(sync_folders(&root, &[p(r"R\a.pdf.lnk", &a), p(r"M\2026-01\b.pdf.lnk", &b)]).unwrap(), 2);
        assert!(root.join(r"R\a.pdf.lnk").is_file() && root.join(r"M\2026-01\b.pdf.lnk").is_file());
        std::fs::write(root.join(r"R\mine.txt"), b"x").unwrap();
        assert_eq!(sync_folders(&root, &[p(r"R\a.pdf.lnk", &a)]).unwrap(), 1);
        assert!(!root.join("M").exists(), "пустые папки убраны");
        assert!(root.join(r"R\mine.txt").is_file(), "чужой файл остался");
        assert_eq!(sync_folders(&root, &[]).unwrap(), 0);
        assert!(!root.join(r"R\a.pdf.lnk").exists() && root.join(r"R\mine.txt").is_file());

        // цветные значки папок; папка, где остался только desktop.ini, убирается
        let names = folder_names("uk");
        let lnk = format!("{}\\{}", names[1], "a.pdf.lnk");
        let svc = format!("{}\\ЗББ\\a.pdf.lnk", names[4]);
        sync_folders(&root, &[p(&lnk, &a), p(&svc, &a)]).unwrap();
        decorate(&root, "uk");
        decorate(&root, "uk"); // второй раз — без ошибок, файлы те же
        let ini = std::fs::read(root.join(names[4]).join("ЗББ").join("desktop.ini")).unwrap();
        let text = String::from_utf16_lossy(&ini[2..].chunks(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect::<Vec<_>>());
        assert!(text.contains("fld-service.ico,0"), "{text}");
        assert!(root.join(".icons").join("fld-sheet.ico").is_file() && root.join(names[1]).join("desktop.ini").is_file());
        sync_folders(&root, &[p(&lnk, &a)]).unwrap();
        assert!(!root.join(names[4]).exists(), "папка служб без ярлыков убрана вместе с desktop.ini");
        assert!(root.join(".icons").is_dir(), "значки остаются");
        let ini = String::from_utf16_lossy(&std::fs::read(root.join(names[1]).join("desktop.ini")).unwrap()[2..].chunks(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect::<Vec<_>>());
        assert!(ini.contains("Icons=2"), "{ini}");
        // метки ярлыков: цвет по файлу, на который ведёт ярлык, и у самих разделов
        let list = [Entry { path: a.to_string_lossy().into_owned(), k: b's', report: 1, number: "1".into(), date: "2026-01-05".into(), service: String::new() }];
        let m = rk_shell::parse(&link_marks(&root, "uk", &[p(&lnk, &a)], &list));
        assert_eq!(m.get(&rk_shell::norm(&root.join(&lnk).to_string_lossy())), Some(&b's'));
        assert_eq!(m.get(&rk_shell::norm(&root.join(names[2]).to_string_lossy())), Some(&b'o'));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
