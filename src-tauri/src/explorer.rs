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
    let rank = |k: u8| match k { b'o' => 3, b's' => 2, _ => 1 };
    let mut by: HashMap<String, (u8, String)> = HashMap::new();
    let mut st = c.prepare("SELECT path, kind, service_id IS NOT NULL FROM files").map_err(err)?;
    let rows = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, bool>(2)?))).map_err(err)?;
    for (path, kind, svc) in rows.flatten() {
        let k = if kind == "order" { b'o' } else if svc { b's' } else { b'r' };
        let key = rk_shell::norm(&path);
        if by.get(&key).map_or(true, |(old, _)| rank(k) > rank(*old)) {
            by.insert(key, (k, path));
        }
    }
    let mut st = c.prepare("SELECT archive_path FROM reports WHERE archive_path IS NOT NULL AND archive_path <> ''").map_err(err)?;
    for dir in st.query_map([], |r| r.get::<_, String>(0)).map_err(err)?.flatten() {
        by.entry(rk_shell::norm(&dir)).or_insert((b'p', dir));
    }
    let mut v: Vec<(u8, String)> = by.into_iter().map(|(key, (k, _))| (k, key)).collect();
    v.sort_by(|a, b| a.1.cmp(&b.1));
    Ok(v)
}

fn render(list: &[(u8, String)]) -> String {
    list.iter().map(|(k, p)| format!("{}\t{p}\n", *k as char)).collect()
}

static LAST: Mutex<Option<String>> = Mutex::new(None);

/// Обновить список для Проводника, если метки включены и что-то изменилось. Вызывается при каждой
/// сборке состояния программы — то есть после любого изменения; если список прежний, файл не трогается.
pub fn sync(c: &Connection) {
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
        for (i, k) in rk_shell::KINDS.iter().enumerate() {
            let id = rk_shell::clsid(i);
            let _ = overlays.delete_subkey_all(overlay_name(i, k.2));
            let _ = hk.delete_subkey_all(format!(r"SOFTWARE\Classes\CLSID\{id}"));
            let _ = approved.delete_value(&id);
        }
        if args.first().map(String::as_str) == Some("install") {
            let dll = args.get(1).ok_or_else(|| std::io::Error::other("no dll"))?;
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
        "on": setting(c, "explorer_marks") == "1",
        "installed": registered().is_some_and(|p| p.is_file()),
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
pub fn explorer_install(db: State<Db>) -> Res<Value> {
    let dll = deploy()?;
    run_elevated(&lang(&db)?, &format!("--explorer-marks install \"{}\"", dll.display()))?;
    let c = db.0.lock().map_err(err)?;
    set_on(&c, true)?;
    Ok(status_of(&c))
}

#[tauri::command(async)]
pub fn explorer_remove(db: State<Db>) -> Res<Value> {
    if registered().is_some() {
        run_elevated(&lang(&db)?, "--explorer-marks remove")?;
    }
    let c = db.0.lock().map_err(err)?;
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
    }
}
