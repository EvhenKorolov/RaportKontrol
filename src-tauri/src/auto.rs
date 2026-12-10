//! Автоматизация: текст документа для заполнения нового рапорта и сохранение отчётов
//! по расписанию (PDF через Microsoft Edge без окна, иначе — документ Word).

use crate::*;
use std::os::windows::process::CommandExt;

pub const SCHEMA: &str = "
INSERT OR IGNORE INTO settings(key, value) VALUES ('reports_dir', '');
";

/// Выбрать документ рапорта, из которого заполнить новый рапорт.
#[tauri::command]
pub fn pick_doc_file(window: WebviewWindow, db: State<Db>) -> Res<Option<String>> {
    let title = tr(&*db.0.lock().map_err(err)?, "Документ рапорта", "Документ рапорту");
    let picked = rfd::FileDialog::new()
        .set_title(&title)
        .add_filter("Документ", &["pdf", "docx", "doc", "odt", "rtf", "txt", "png", "jpg", "jpeg", "tif", "tiff", "bmp"])
        .set_parent(&window)
        .pick_file();
    Ok(picked.map(|p| p.to_string_lossy().to_string()))
}

/// Текст документа; скан без текстового слоя — через распознавание Windows (если `ocr`).
/// Отдельный поток: распознавание идёт несколько секунд, окно при этом не замирает.
#[tauri::command]
pub async fn doc_text(path: String, ocr: bool) -> Res<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = PathBuf::from(&path);
        if !p.is_file() {
            return Err("file not found".to_string());
        }
        let (text, how) = match textindex::extract(&p) {
            textindex::Extracted::Text(t) => (t, "text"),
            textindex::Extracted::Empty if ocr => match extra::ocr(&p) {
                Some(t) => (t, "ocr"),
                None => (String::new(), "none"),
            },
            _ => (String::new(), "none"),
        };
        let name = p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        // для разбора хватает начала документа
        let text: String = text.chars().take(20000).collect();
        Ok(json!({ "path": path, "name": name, "text": text, "how": how }))
    })
    .await
    .map_err(err)?
}

/// Microsoft Edge есть в каждой Windows 10/11 — им и печатаем в PDF без окна.
fn edge_exe() -> Option<PathBuf> {
    ["ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"]
        .iter()
        .filter_map(|v| std::env::var_os(v))
        .map(|b| PathBuf::from(b).join(r"Microsoft\Edge\Application\msedge.exe"))
        .find(|p| p.is_file())
}

/// file:///C:/… с процентной записью всего, кроме простых символов.
fn file_url(p: &Path) -> String {
    let s = p.to_string_lossy().replace('\\', "/");
    let mut out = String::from("file:///");
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"/:-_.~".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

fn html_to_pdf(html: &str, target: &Path) -> bool {
    let Some(edge) = edge_exe() else { return false };
    let dir = std::env::temp_dir().join("RaportKontrol");
    let _ = std::fs::create_dir_all(&dir);
    let src = dir.join("auto-report.html");
    if std::fs::write(&src, html).is_err() {
        return false;
    }
    let _ = std::fs::remove_file(target);
    // отдельный профиль: иначе запущенный Edge перехватит команду и PDF не появится
    let profile = dir.join("edge-profile");
    let child = Command::new(edge)
        .arg("--headless")
        .arg("--disable-gpu")
        .arg("--no-first-run")
        .arg("--no-pdf-header-footer")
        .arg(format!("--user-data-dir={}", profile.to_string_lossy()))
        .arg(format!("--print-to-pdf={}", target.to_string_lossy()))
        .arg(file_url(&src))
        .creation_flags(CREATE_NO_WINDOW)
        .spawn();
    let Ok(mut child) = child else { return false };
    let start = std::time::Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if start.elapsed().as_secs() < 60 => std::thread::sleep(std::time::Duration::from_millis(200)),
            _ => {
                let _ = child.kill();
                break;
            }
        }
    }
    // процесс-запускатель Edge может выйти раньше, чем PDF дописан: ждём, пока размер перестанет расти
    let size = || std::fs::metadata(target).map_or(0, |m| m.len());
    let (mut last, mut steady) = (0, 0);
    while start.elapsed().as_secs() < 75 && steady < 3 {
        std::thread::sleep(std::time::Duration::from_millis(250));
        let now = size();
        if now > 0 && now == last { steady += 1 } else { steady = 0 }
        last = now;
    }
    let _ = std::fs::remove_file(&src);
    size() > 0
}

/// Сохранить отчёт в папку отчётов: PDF (`pdf`), а если не вышло — документ Word.
#[tauri::command]
pub async fn save_auto_report(dir: String, file_name: String, html: String, pdf: bool) -> Res<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = PathBuf::from(dir.trim());
        if dir.as_os_str().is_empty() || !dir.is_dir() {
            return Err("nodir".to_string());
        }
        let name: String = file_name
            .chars()
            .map(|ch| if matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') { '-' } else { ch })
            .collect();
        let name = name.trim().trim_end_matches('.').to_string();
        if pdf {
            let target = dir.join(format!("{name}.pdf"));
            if html_to_pdf(&html, &target) {
                return Ok(json!({ "path": target.to_string_lossy(), "pdf": true }));
            }
        }
        let target = dir.join(format!("{name}.doc"));
        std::fs::write(&target, format!("\u{feff}{html}")).map_err(err)?;
        Ok(json!({ "path": target.to_string_lossy(), "pdf": false }))
    })
    .await
    .map_err(err)?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn url_is_escaped() {
        assert_eq!(file_url(Path::new(r"C:\Temp\a b.html")), "file:///C:/Temp/a%20b.html");
        assert!(file_url(Path::new(r"C:\Звіт.html")).starts_with("file:///C:/%D0%97"));
    }
}
