//! Обновление программы с GitHub: проверка последнего выпуска, загрузка, замена exe и перезапуск.
//!
//! Работающий exe Windows переименовать разрешает, а заменить — нет. Поэтому: новый файл скачивается рядом
//! с данными программы и сверяется (размер, SHA-256 из GitHub, заголовок exe), текущий exe переименовывается
//! в `*.old`, новый встаёт на его место и запускается; он ждёт, пока старый процесс закроется, и убирает `*.old`.
//! Если что-то не так, старый exe возвращается на место.
//!
//! macOS: программа внутри подписанного пакета `.app`, менять её на ходу нельзя. Проверка та же
//! (по файлу `RaportKontrol-macOS.dmg` в выпуске), а «Обновить» открывает страницу выпуска для загрузки.
use crate::*;
use sha2::{Digest, Sha256};
use std::io::Read;
use tauri::Emitter;

const REPO: &str = "EvhenKorolov/RaportKontrol";
#[cfg(not(target_os = "macos"))]
const ASSET: &str = "RaportKontrol.exe";
#[cfg(target_os = "macos")]
const ASSET: &str = "RaportKontrol-macOS.dmg";
/// macOS: обновление ставит сам пользователь из .dmg.
const MANUAL: bool = cfg!(target_os = "macos");
/// Без адреса и имени пользователя: GitHub требует только какое-нибудь имя программы.
const AGENT: &str = "RaportKontrol-updater";

pub fn current() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/// «1.35.1» → (1, 35, 1); «v1.36.0» тоже.
pub fn parse_ver(s: &str) -> Option<(u32, u32, u32)> {
    let s = s.trim().trim_start_matches(['v', 'V']);
    let mut it = s.split(['.', '-', '+']).map(|x| x.parse::<u32>());
    Some((it.next()?.ok()?, it.next()?.ok()?, it.next().unwrap_or(Ok(0)).ok()?))
}

pub fn newer(latest: &str, cur: &str) -> bool {
    matches!((parse_ver(latest), parse_ver(cur)), (Some(a), Some(b)) if a > b)
}

#[derive(Clone, Debug, PartialEq)]
pub struct Release {
    pub version: String,
    pub notes: String,
    pub url: String,
    pub size: u64,
    pub sha256: Option<String>,
    pub page: String,
}

/// Разбор ответа GitHub о последнем выпуске (черновики и предварительные выпуски GitHub сюда не отдаёт).
pub fn parse_release(v: &Value) -> Option<Release> {
    parse_release_for(v, ASSET)
}

fn parse_release_for(v: &Value, asset: &str) -> Option<Release> {
    let a = v["assets"].as_array()?.iter().find(|a| a["name"].as_str() == Some(asset))?;
    let sha256 = a["digest"].as_str().and_then(|d| d.strip_prefix("sha256:")).map(|d| d.to_lowercase());
    Some(Release {
        version: v["tag_name"].as_str()?.trim_start_matches(['v', 'V']).to_string(),
        notes: v["body"].as_str().unwrap_or("").to_string(),
        url: a["browser_download_url"].as_str()?.to_string(),
        size: a["size"].as_u64()?,
        sha256,
        page: v["html_url"].as_str().unwrap_or("").to_string(),
    })
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new().timeout_connect(std::time::Duration::from_secs(15)).timeout_read(std::time::Duration::from_secs(60)).user_agent(AGENT).build()
}

/// Последний выпуск; при обрыве связи — ещё одна попытка через 5 секунд.
pub fn latest() -> Res<Release> {
    latest_once().or_else(|_| {
        std::thread::sleep(std::time::Duration::from_secs(5));
        latest_once()
    })
}

fn latest_once() -> Res<Release> {
    let v: Value = agent()
        .get(&format!("https://api.github.com/repos/{REPO}/releases/latest"))
        .set("Accept", "application/vnd.github+json")
        .call()
        .map_err(err)?
        .into_json()
        .map_err(err)?;
    parse_release(&v).ok_or_else(|| format!("GitHub: в последнем выпуске нет {ASSET}"))
}

fn update_dir() -> Res<PathBuf> {
    #[cfg(windows)]
    let d = rk_shell::data_dir().ok_or("LOCALAPPDATA not set")?.join("update");
    #[cfg(not(windows))]
    let d = crate::platform::default_data_dir().join("update");
    std::fs::create_dir_all(&d).map_err(err)?;
    Ok(d)
}

/// Проверить скачанный файл: размер, SHA-256 (если GitHub его дал) и что это exe для Windows.
pub fn verify(bytes: &[u8], r: &Release) -> Res<()> {
    if bytes.len() as u64 != r.size {
        return Err(format!("размер {} вместо {}", bytes.len(), r.size));
    }
    if let Some(want) = &r.sha256 {
        let got: String = Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect();
        if &got != want {
            return Err("контрольная сумма не совпала".into());
        }
    }
    if bytes.len() < 4096 || &bytes[..2] != b"MZ" {
        return Err("это не программа Windows".into());
    }
    Ok(())
}

/// Скачать выпуск в папку обновлений; повторно не качает, если файл уже скачан и сходится.
pub fn download(r: &Release, progress: impl Fn(u64, u64)) -> Res<PathBuf> {
    let file = update_dir()?.join(format!("RaportKontrol-{}.exe", r.version));
    if let Ok(b) = std::fs::read(&file) {
        if verify(&b, r).is_ok() {
            return Ok(file);
        }
    }
    let resp = agent().get(&r.url).call().map_err(err)?;
    let mut rd = resp.into_reader().take(r.size + 1);
    let mut buf = Vec::with_capacity(r.size as usize);
    let mut chunk = vec![0u8; 256 * 1024];
    let mut last = std::time::Instant::now();
    loop {
        let n = rd.read(&mut chunk).map_err(err)?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);
        if last.elapsed().as_millis() > 300 {
            last = std::time::Instant::now();
            progress(buf.len() as u64, r.size);
        }
    }
    verify(&buf, r)?;
    let tmp = file.with_extension("part");
    std::fs::write(&tmp, &buf).map_err(err)?;
    std::fs::rename(&tmp, &file).map_err(err)?;
    Ok(file)
}

fn old_path(exe: &Path) -> PathBuf {
    exe.with_extension("old")
}

/// Поставить новый exe на место текущего; прежний остаётся рядом как `*.old`.
pub fn swap(exe: &Path, new: &Path) -> Res<()> {
    let old = old_path(exe);
    if old.exists() {
        std::fs::remove_file(&old).map_err(|e| format!("{}: {e}", old.display()))?;
    }
    std::fs::rename(exe, &old).map_err(|e| format!("не удалось переименовать {}: {e}", exe.display()))?;
    if let Err(e) = std::fs::copy(new, exe) {
        let _ = std::fs::remove_file(exe);
        let _ = std::fs::rename(&old, exe); // вернуть как было
        return Err(format!("не удалось записать {}: {e}", exe.display()));
    }
    Ok(())
}

/// При запуске после обновления: дождаться, пока закроется прежний процесс, и убрать прежний exe и скачанные файлы.
pub fn after_start() {
    let args: Vec<String> = std::env::args().collect();
    if let Some(pid) = args.iter().position(|a| a == "--wait-pid").and_then(|i| args.get(i + 1)).and_then(|p| p.parse::<u32>().ok()) {
        #[cfg(windows)]
        unsafe {
            use windows_sys::Win32::Foundation::CloseHandle;
            use windows_sys::Win32::System::Threading::{OpenProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE};
            let h = OpenProcess(PROCESS_SYNCHRONIZE, 0, pid);
            if !h.is_null() {
                WaitForSingleObject(h, 20_000);
                CloseHandle(h);
            }
        }
        #[cfg(not(windows))]
        let _ = pid;
    }
    std::thread::spawn(|| {
        let Ok(exe) = std::env::current_exe() else { return };
        for _ in 0..10 {
            let old = old_path(&exe);
            if !old.exists() || std::fs::remove_file(&old).is_ok() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_secs(2));
        }
        // скачанные выпуски не нужны, кроме более новых, чем этот (их поставит следующее обновление)
        if let Ok(d) = update_dir() {
            for e in std::fs::read_dir(d).map(|r| r.flatten().collect::<Vec<_>>()).unwrap_or_default() {
                let n = e.file_name().to_string_lossy().into_owned();
                let v = n.trim_start_matches("RaportKontrol-").trim_end_matches(".exe").trim_end_matches(".part");
                if !newer(v, current()) {
                    let _ = std::fs::remove_file(e.path());
                }
            }
        }
    });
}

fn release_json(r: &Release) -> Value {
    json!({ "current": current(), "latest": r.version, "newer": newer(&r.version, current()), "notes": r.notes, "size": r.size, "page": r.page, "manual": MANUAL })
}

static LAST: Mutex<Option<Release>> = Mutex::new(None);
static BUSY: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[tauri::command]
pub fn update_current() -> String {
    current().to_string()
}

#[tauri::command(async)]
pub fn update_check() -> Res<Value> {
    let r = latest()?;
    let j = release_json(&r);
    *LAST.lock().map_err(err)? = Some(r);
    Ok(j)
}

/// Скачать, поставить и перезапустить программу.
#[tauri::command(async)]
pub fn update_install(app: tauri::AppHandle) -> Res<()> {
    if BUSY.swap(true, Ordering::SeqCst) {
        return Err("обновление уже идёт".into());
    }
    let res = install(&app);
    BUSY.store(false, Ordering::SeqCst);
    res
}

fn install(app: &tauri::AppHandle) -> Res<()> {
    let r = match LAST.lock().map_err(err)?.clone() {
        Some(r) => r,
        None => latest()?,
    };
    if !newer(&r.version, current()) {
        return Err(format!("уже установлена последняя версия {}", current()));
    }
    if MANUAL {
        let page = if r.page.is_empty() { format!("https://github.com/{REPO}/releases/latest") } else { r.page.clone() };
        return if crate::platform::open_url(&page) { Ok(()) } else { Err(page) };
    }
    let h = app.clone();
    let file = download(&r, move |done, total| {
        let _ = h.emit("update-progress", json!({ "done": done, "total": total }));
    })?;
    let exe = std::env::current_exe().map_err(err)?;
    swap(&exe, &file)?;
    let mut cmd = Command::new(&exe);
    cmd.arg("--wait-pid").arg(std::process::id().to_string());
    if !app.get_webview_window("main").is_some_and(|w| w.is_visible().unwrap_or(false)) {
        cmd.arg("--tray"); // окно было скрыто — новая версия тоже стартует в трее
    }
    if let Err(e) = cmd.spawn() {
        let _ = std::fs::remove_file(&exe);
        let _ = std::fs::rename(old_path(&exe), &exe);
        return Err(format!("не удалось запустить новую версию: {e}"));
    }
    crate::QUITTING.store(true, Ordering::SeqCst);
    app.exit(0);
    Ok(())
}

/// Фоновая проверка: при запуске (через минуту) и раз в 6 часов. Нашлась новая версия — окну сообщение;
/// если включена автоматическая установка и окно скрыто (программа в трее), ставится сразу.
pub fn watch(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(60));
        loop {
            let (check, auto) = {
                let st = app.state::<Db>();
                let Ok(c) = st.0.lock();
                (setting(&c, "update_check") != "0", setting(&c, "update_auto") != "0")
            };
            if check {
                if let Ok(r) = latest() {
                    if newer(&r.version, current()) {
                        *LAST.lock().unwrap_or_else(|e| e.into_inner()) = Some(r.clone());
                        let hidden = !app.get_webview_window("main").is_some_and(|w| w.is_visible().unwrap_or(false));
                        if auto && hidden && !MANUAL && !BUSY.swap(true, Ordering::SeqCst) {
                            let res = install(&app);
                            BUSY.store(false, Ordering::SeqCst);
                            if res.is_ok() {
                                return;
                            }
                        }
                        let _ = app.emit("update-available", release_json(&r));
                    }
                }
            }
            std::thread::sleep(std::time::Duration::from_secs(6 * 3600));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions_and_release_parsing() {
        assert!(newer("1.36.0", "1.35.1"));
        assert!(newer("v1.35.10", "1.35.9"));
        assert!(!newer("1.35.1", "1.35.1"));
        assert!(!newer("1.34.9", "1.35.0"));
        assert!(!newer("junk", "1.35.0"));
        let v = json!({
            "tag_name": "v1.36.0", "body": "нове", "html_url": "https://github.com/x",
            "assets": [{ "name": "other.zip", "size": 1, "browser_download_url": "u0" },
                       { "name": "RaportKontrol.exe", "size": 5000, "browser_download_url": "u1", "digest": "sha256:ABC" }]
        });
        let r = parse_release_for(&v, "RaportKontrol.exe").unwrap();
        assert_eq!((r.version.as_str(), r.url.as_str(), r.size, r.sha256.as_deref()), ("1.36.0", "u1", 5000, Some("abc")));
        assert!(parse_release(&json!({ "tag_name": "v1", "assets": [] })).is_none());
    }

    /// Настоящий запрос к GitHub (сеть): запускать вручную, `cargo test -- --ignored live_github`.
    #[test]
    #[ignore]
    fn live_github() {
        let r = latest().unwrap();
        println!("latest {} size {} sha256 {:?}", r.version, r.size, r.sha256);
        assert!(parse_ver(&r.version).is_some() && r.size > 1_000_000 && r.url.ends_with(ASSET));
    }

    #[test]
    fn verify_and_swap() {
        let mut exe = b"MZ".to_vec();
        exe.resize(5000, 7);
        let sum: String = Sha256::digest(&exe).iter().map(|b| format!("{b:02x}")).collect();
        let r = Release { version: "9.9.9".into(), notes: String::new(), url: String::new(), size: 5000, sha256: Some(sum), page: String::new() };
        assert!(verify(&exe, &r).is_ok());
        assert!(verify(&exe[..4999], &r).is_err(), "обрезанный");
        let mut bad = exe.clone();
        bad[100] = 0;
        assert!(verify(&bad, &r).is_err(), "чужая сумма");
        let html = vec![b'<'; 5000];
        assert!(verify(&html, &Release { sha256: None, ..r.clone() }).is_err(), "страница вместо программы");

        let dir = std::env::temp_dir().join(format!("rk-upd-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let cur = dir.join("RaportKontrol.exe");
        let new = dir.join("new.exe");
        std::fs::write(&cur, b"old").unwrap();
        std::fs::write(&new, b"new").unwrap();
        swap(&cur, &new).unwrap();
        assert_eq!(std::fs::read(&cur).unwrap(), b"new");
        assert_eq!(std::fs::read(old_path(&cur)).unwrap(), b"old");
        // новый файл не найден — старый остаётся на месте
        std::fs::remove_file(old_path(&cur)).unwrap();
        assert!(swap(&cur, &dir.join("нет.exe")).is_err());
        assert_eq!(std::fs::read(&cur).unwrap(), b"new");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
