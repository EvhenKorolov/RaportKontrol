//! Метки, колонки и папки по типам есть только в Проводнике Windows (см. `explorer.rs`).
//! В macOS здесь те же команды: состояние «не поддерживается», включение отвечает ошибкой,
//! а запуск с `--open <путь>` по-прежнему открывает рапорт, к которому относится файл.
use crate::*;

pub fn sync(_c: &Connection) {}

pub fn registered() -> Option<PathBuf> {
    None
}

pub fn deploy() -> Res<PathBuf> {
    Err(unsupported())
}

pub fn elevated(_args: &[String]) -> i32 {
    1
}

fn unsupported() -> String {
    "File Explorer integration is available only on Windows".to_string()
}

fn status() -> Value {
    json!({
        "supported": false,
        "on": false,
        "installed": false,
        "menu": false,
        "cols": false,
        "folders": false,
        "counts": { "report": 0, "sheet": 0, "order": 0, "package": 0 },
    })
}

#[tauri::command]
pub fn explorer_status() -> Res<Value> {
    Ok(status())
}

#[tauri::command]
pub fn explorer_install(cols: Option<bool>) -> Res<Value> {
    let _ = cols;
    Err(unsupported())
}

#[tauri::command]
pub fn explorer_remove() -> Res<Value> {
    Ok(status())
}

#[tauri::command]
pub fn explorer_restart() -> Res<()> {
    Err(unsupported())
}

#[tauri::command]
pub fn explorer_folders(on: bool) -> Res<Value> {
    if on {
        Err(unsupported())
    } else {
        Ok(status())
    }
}

// ---------- «Открыть в Рапорт-Контроле» ----------

/// Рапорт, к которому относится файл (вложение) или папка пакета.
pub fn find_report(c: &Connection, path: &str) -> Option<i64> {
    let key = path.trim_end_matches('/');
    c.query_row(
        "SELECT COALESCE(f.report_id, s.report_id) FROM files f LEFT JOIN services s ON s.id = f.service_id
         WHERE f.path = ?1 AND COALESCE(f.report_id, s.report_id) IS NOT NULL
         UNION ALL SELECT id FROM reports WHERE rtrim(archive_path, '/') = ?1 LIMIT 1",
        [key],
        |r| r.get(0),
    )
    .ok()
}

/// Путь после `--open` в строке запуска.
pub fn open_arg(args: &[String]) -> Option<String> {
    args.iter().position(|a| a == "--open").and_then(|i| args.get(i + 1)).cloned()
}

pub static PENDING_OPEN: Mutex<Option<String>> = Mutex::new(None);

#[tauri::command]
pub fn explorer_take_open(db: State<Db>) -> Res<Value> {
    let Some(p) = PENDING_OPEN.lock().map_err(err)?.take() else { return Ok(Value::Null) };
    let c = db.0.lock().map_err(err)?;
    Ok(json!({ "path": p, "id": find_report(&c, &p) }))
}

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
