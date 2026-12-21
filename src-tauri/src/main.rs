//! Учёт рапортов и ведомостей — десктоп-приложение для Windows.
//!
//! Окно и интерфейс — Tauri (WebView2) с HTML/CSS из папки `ui/`,
//! данные — SQLite в `data\tracker.db` рядом с программой.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::{HashMap, HashSet};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

mod extra;
mod badge;
mod caldav;
mod calsync;
mod textindex;
mod tools;
mod auto;
mod weapons;
mod mcp;
mod explorer;
mod update;

use chrono::{Local, NaiveDate};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use tauri::{Manager, State, WebviewWindow};

const SCHEMA: &str = "
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS reports (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    number     TEXT NOT NULL DEFAULT '',
    title      TEXT NOT NULL DEFAULT '',
    sent_date  TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS services (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id     INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    received_date TEXT,
    note          TEXT NOT NULL DEFAULT '',
    position      INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS files (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id  INTEGER REFERENCES reports(id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
    path       TEXT NOT NULL,
    added_at   TEXT NOT NULL
);
-- текст из прикреплённых файлов для поиска по содержимому (ключ — путь в нижнем регистре)
CREATE TABLE IF NOT EXISTS file_text (
    path   TEXT PRIMARY KEY,
    mtime  INTEGER NOT NULL,
    size   INTEGER NOT NULL,
    status TEXT NOT NULL,
    text   TEXT NOT NULL DEFAULT '',
    low    TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_services_report ON services(report_id);
CREATE INDEX IF NOT EXISTS ix_files_report ON files(report_id);
CREATE INDEX IF NOT EXISTS ix_files_service ON files(service_id);
INSERT OR IGNORE INTO settings(key, value) VALUES ('norm_days', '10');
INSERT OR IGNORE INTO settings(key, value) VALUES ('lang', 'ru');
INSERT OR IGNORE INTO settings(key, value) VALUES ('tray', '1');
INSERT OR IGNORE INTO settings(key, value) VALUES ('archive_dir', '');
INSERT OR IGNORE INTO settings(key, value) VALUES ('archive_mode', 'copy');
INSERT OR IGNORE INTO settings(key, value) VALUES ('auto_pack', '1');
INSERT OR IGNORE INTO settings(key, value) VALUES ('unit_name', '77 ОАеМБр ДШВ');
INSERT OR IGNORE INTO settings(key, value) VALUES ('emblem', '');
INSERT OR IGNORE INTO settings(key, value) VALUES ('notify', '1');
INSERT OR IGNORE INTO settings(key, value) VALUES ('remind_days', '7');
";

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct Db(DbLock);

/// Соединение с базой под замком. Если где-то случится паника, пока замок взят, обычный Mutex
/// «отравляется», и после этого все команды и фоновые проходы отказывали бы до перезапуска.
/// Здесь замок после паники просто снимается: SQLite сам откатывает незавершённую транзакцию.
pub struct DbLock(Mutex<Connection>);
impl DbLock {
    pub fn new(c: Connection) -> Self {
        DbLock(Mutex::new(c))
    }
    pub fn lock(&self) -> Result<std::sync::MutexGuard<'_, Connection>, std::convert::Infallible> {
        Ok(self.0.lock().unwrap_or_else(|e| e.into_inner()))
    }
}
type Res<T> = Result<T, String>;

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

// ---------- вспомогательное ----------

fn db_path() -> PathBuf {
    if let Ok(p) = std::env::var("TRACKER_DB") {
        if !p.is_empty() {
            return PathBuf::from(p);
        }
    }
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("."));
    exe.parent().unwrap_or(Path::new(".")).join("data").join("tracker.db")
}

fn open_db() -> rusqlite::Result<Connection> {
    let path = db_path();
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let conn = Connection::open(path)?;
    conn.execute_batch(SCHEMA)?;
    conn.execute_batch(caldav::SCHEMA)?;
    // интеграция с Google Календарём убрана — её ключи и список событий не храним
    conn.execute_batch(
        "DELETE FROM settings WHERE key IN ('gcal_refresh','gcal_client_id','gcal_client_secret','gcal_email','gcal_status','gcal_calendar');
         DROP TABLE IF EXISTS gcal_events;",
    )?;
    let has_archive: bool = conn
        .prepare("SELECT 1 FROM pragma_table_info('reports') WHERE name = 'archive_path'")?
        .exists([])?;
    if !has_archive {
        conn.execute_batch("ALTER TABLE reports ADD COLUMN archive_path TEXT")?;
    }
    // Где файл лежал до сборки пакета — чтобы пакет можно было отменить.
    let has_orig: bool = conn
        .prepare("SELECT 1 FROM pragma_table_info('files') WHERE name = 'orig_path'")?
        .exists([])?;
    if !has_orig {
        conn.execute_batch("ALTER TABLE files ADD COLUMN orig_path TEXT")?;
    }
    // Наказ: файлы рапорта с kind = 'order' и дата наказа у рапорта.
    let has_kind: bool = conn
        .prepare("SELECT 1 FROM pragma_table_info('files') WHERE name = 'kind'")?
        .exists([])?;
    if !has_kind {
        conn.execute_batch("ALTER TABLE files ADD COLUMN kind TEXT NOT NULL DEFAULT ''")?;
    }
    let has_order_date: bool = conn
        .prepare("SELECT 1 FROM pragma_table_info('reports') WHERE name = 'order_date'")?
        .exists([])?;
    if !has_order_date {
        conn.execute_batch("ALTER TABLE reports ADD COLUMN order_date TEXT")?;
    }
    // Когда собран пакет (дата и время завершения сбора документов).
    let has_packed_at: bool = conn
        .prepare("SELECT 1 FROM pragma_table_info('reports') WHERE name = 'packed_at'")?
        .exists([])?;
    if !has_packed_at {
        conn.execute_batch("ALTER TABLE reports ADD COLUMN packed_at TEXT")?;
    }
    extra::migrate(&conn)?;
    conn.execute_batch(tools::SCHEMA)?;
    conn.execute_batch(auto::SCHEMA)?;
    conn.execute_batch(weapons::SCHEMA)?;
    Ok(conn)
}

fn data_dir() -> PathBuf {
    db_path().parent().map(Path::to_path_buf).unwrap_or_else(|| PathBuf::from("."))
}

fn setting(c: &Connection, key: &str) -> String {
    c.query_row("SELECT value FROM settings WHERE key = ?1", [key], |r| r.get(0))
        .unwrap_or_default()
}

/// Строка на языке интерфейса: русский или украинский.
fn tr(c: &Connection, ru: &str, uk: &str) -> String {
    match setting(c, "lang").as_str() {
        "uk" => uk.to_string(),
        "en" => en_text(ru).unwrap_or(ru).to_string(),
        _ => ru.to_string(),
    }
}

/// Английский вариант строк программы (по русскому тексту).
fn en_text(ru: &str) -> Option<&'static str> {
    Some(match ru {
        "от" => "of",
        "приказ" => "order",
        "рапорт" => "report",
        "Не задана папка OneDrive (Настройки → Пакеты)" => "The OneDrive folder is not set (Settings → Packages)",
        "Пакет ещё не собран — сначала соберите его" => "The package is not built yet — build it first",
        "Папка OneDrive недоступна" => "The OneDrive folder is not available",
        "Папка OneDrive совпадает с папкой архива — выберите другую" => "The OneDrive folder is the same as the archive folder — choose another one",
        "Не удалось скопировать пакет" => "Could not copy the package",
        "срок по нормативу" => "standard deadline",
        "Файлы ведомости" => "Sheet files",
        "Файл приказа" => "Order file",
        "Файлы рапорта" => "Report files",
        "Сохранить отчёт" => "Save report",
        "Сформирован" => "Generated",
        "Нет данных" => "No data",
        "Сохранить архив для переноса" => "Save the transfer archive",
        "Рапорт-Контроль перенос" => "Report Control transfer",
        "Архив для переноса (.zip)" => "Transfer archive (.zip)",
        "Куда распаковать файлы рапортов и ведомостей" => "Where to unpack report and sheet files",
        "Папка для копий недоступна" => "The backup folder is not available",
        "Папка, куда сохраняются сканы ведомостей" => "Folder where sheet scans are saved",
        "Папка для резервных копий базы" => "Folder for database backups",
        "Папка Scriptable в iCloud Drive" => "Scriptable folder in iCloud Drive",
        "Папка виджета недоступна" => "The widget folder is not available",
        "из папки сканов" => "from the scan folder",
        "Не задана папка архива (Настройки)" => "The archive folder is not set (Settings)",
        "Папка архива недоступна" => "The archive folder is not available",
        "Рапорт-Контроль работает в трее" => "Report Control is running in the tray",
        "Напоминания о сроках будут приходить и дальше. Открыть — значок у часов; выйти — правый щелчок → «Выйти»." =>
            "Deadline reminders will keep coming. Open it from the icon by the clock; to quit, right-click → “Quit”.",
        _ => return None,
    })
}

fn same_dir(a: &Path, b: &Path) -> bool {
    let norm = |p: &Path| p.to_string_lossy().trim_end_matches(['\\', '/']).to_lowercase();
    norm(a) == norm(b)
}

fn today() -> String {
    Local::now().date_naive().format("%Y-%m-%d").to_string()
}

fn now() -> String {
    Local::now().format("%Y-%m-%dT%H:%M:%S").to_string()
}

/// Нерабочие дни из настроек: «31.12.2026» — один день, «01.01» — каждый год, «2026-05-09» тоже понимается.
#[derive(Default)]
struct Holidays {
    dates: std::collections::HashSet<NaiveDate>,
    yearly: std::collections::HashSet<(u32, u32)>,
}
impl Holidays {
    fn parse(s: &str) -> Self {
        let mut h = Holidays::default();
        for tok in s.split(|c: char| !(c.is_ascii_digit() || c == '.' || c == '-')).filter(|x| !x.is_empty()) {
            if let Ok(d) = NaiveDate::parse_from_str(tok, "%Y-%m-%d").or_else(|_| NaiveDate::parse_from_str(tok, "%d.%m.%Y")) {
                h.dates.insert(d);
            } else if let [d, m] = tok.trim_matches('.').split('.').collect::<Vec<_>>()[..] {
                if let (Ok(d), Ok(m)) = (d.parse::<u32>(), m.parse::<u32>()) {
                    if (1..=31).contains(&d) && (1..=12).contains(&m) {
                        h.yearly.insert((d, m));
                    }
                }
            }
        }
        h
    }
    fn has(&self, d: NaiveDate) -> bool {
        use chrono::Datelike;
        self.dates.contains(&d) || self.yearly.contains(&(d.day(), d.month()))
    }
}

/// Сколько календарных дней занимают `n` рабочих дней, начиная со дня после `sent`
/// (суббота, воскресенье и нерабочие дни из настроек не считаются).
fn workdays_span(sent: &str, n: i64, hol: &Holidays) -> i64 {
    use chrono::Datelike;
    let Ok(mut d) = NaiveDate::parse_from_str(sent, "%Y-%m-%d") else { return n };
    if n <= 0 {
        return n;
    }
    let (mut left, mut span) = (n, 0);
    while left > 0 && span < 3660 {
        d = d.succ_opt().unwrap_or(d);
        span += 1;
        if d.weekday().number_from_monday() <= 5 && !hol.has(d) {
            left -= 1;
        }
    }
    span
}

fn days_between(a: Option<&str>, b: Option<&str>) -> Option<i64> {
    let a = NaiveDate::parse_from_str(a?, "%Y-%m-%d").ok()?;
    let b = NaiveDate::parse_from_str(b?, "%Y-%m-%d").ok()?;
    Some((b - a).num_days())
}

// ---------- сборка состояния для интерфейса ----------

/// Пути файлов, прикреплённых сразу к нескольким рапортам (в нижнем регистре).
fn shared_paths(c: &Connection) -> Res<HashSet<String>> {
    let mut st = c
        .prepare("SELECT f.path, COALESCE(f.report_id, s.report_id) FROM files f LEFT JOIN services s ON s.id = f.service_id")
        .map_err(err)?;
    let rows = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, Option<i64>>(1)?))).map_err(err)?;
    let mut by: HashMap<String, HashSet<i64>> = HashMap::new();
    for row in rows.flatten() {
        if let (p, Some(rid)) = row {
            by.entry(p.to_lowercase()).or_default().insert(rid);
        }
    }
    Ok(by.into_iter().filter(|(_, ids)| ids.len() > 1).map(|(p, _)| p).collect())
}

/// Номер рапорта среди рапортов с таким же номером (по порядку создания) и сколько их всего.
fn dup_index(c: &Connection, report_id: i64, number: &str) -> (i64, i64) {
    let key = number.trim().to_lowercase();
    if key.is_empty() {
        return (1, 1);
    }
    let mut st = match c.prepare("SELECT id, number FROM reports ORDER BY id") {
        Ok(s) => s,
        Err(_) => return (1, 1),
    };
    let ids: Vec<i64> = st
        .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))
        .map(|rows| rows.flatten().filter(|(_, n)| n.trim().to_lowercase() == key).map(|(id, _)| id).collect())
        .unwrap_or_default();
    let idx = ids.iter().position(|&id| id == report_id).map_or(1, |p| p as i64 + 1);
    (idx, ids.len().max(1) as i64)
}

fn build_state(c: &Connection) -> Res<Value> {
    // состояние собирается после каждого изменения — заодно обновляем метки в Проводнике (если список прежний, ничего не пишется)
    explorer::sync(c);
    let mut settings = Map::new();
    let mut norm: i64 = 0;
    let mut workdays = false;
    let mut holidays = Holidays::default();
    {
        let mut st = c.prepare("SELECT key, value FROM settings").map_err(err)?;
        let rows = st
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(err)?;
        for row in rows {
            let (k, v) = row.map_err(err)?;
            if k == "norm_days" {
                norm = v.trim().parse().unwrap_or(0);
            }
            if k == "workdays" {
                workdays = v == "1";
            }
            if k == "holidays" {
                holidays = Holidays::parse(&v);
            }
            if k == "ical_pass" {
                settings.insert("ical_connected".into(), Value::String(if v.is_empty() { "0" } else { "1" }.into()));
                continue;
            }
            settings.insert(k, Value::String(v));
        }
    }
    let today = today();

    let mut files_by_report: HashMap<i64, Vec<Value>> = HashMap::new();
    let mut files_by_service: HashMap<i64, Vec<Value>> = HashMap::new();
    let mut orders_by_report: HashMap<i64, Vec<Value>> = HashMap::new();
    let shared = shared_paths(c)?;
    {
        let mut st = c
            .prepare("SELECT id, report_id, service_id, path, added_at, kind FROM files ORDER BY id")
            .map_err(err)?;
        let rows = st
            .query_map([], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, Option<i64>>(1)?,
                    r.get::<_, Option<i64>>(2)?,
                    r.get::<_, String>(3)?,
                    r.get::<_, String>(4)?,
                    r.get::<_, String>(5)?,
                ))
            })
            .map_err(err)?;
        for row in rows {
            let (id, report_id, service_id, path, added_at, kind) = row.map_err(err)?;
            let p = Path::new(&path);
            let item = json!({
                "id": id,
                "path": path,
                "name": p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
                "folder": p.parent().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
                "exists": p.exists(),
                // тот же самый файл (тот же путь) прикреплён и к другому рапорту
                "shared": shared.contains(&path.to_lowercase()),
                "added_at": added_at,
            });
            if let Some(sid) = service_id {
                files_by_service.entry(sid).or_default().push(item);
            } else if let (Some(rid), "order") = (report_id, kind.as_str()) {
                orders_by_report.entry(rid).or_default().push(item);
            } else if let Some(rid) = report_id {
                files_by_report.entry(rid).or_default().push(item);
            }
        }
    }

    let mut services_by_report: HashMap<i64, Vec<Value>> = HashMap::new();
    let dir_norms = extra::dir_norms(c);
    let reminders = extra::reminder_stats(c);
    {
        let mut st = c
            .prepare(
                "SELECT s.id, s.report_id, s.name, s.received_date, s.note, r.sent_date, s.due_date, s.due_reason
                 FROM services s JOIN reports r ON r.id = s.report_id
                 ORDER BY s.position, s.id",
            )
            .map_err(err)?;
        let rows = st
            .query_map([], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, i64>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, Option<String>>(3)?,
                    r.get::<_, String>(4)?,
                    r.get::<_, String>(5)?,
                    r.get::<_, Option<String>>(6)?,
                    r.get::<_, String>(7)?,
                ))
            })
            .map_err(err)?;
        for row in rows {
            let (id, report_id, name, received, note, sent, due_date, due_reason) = row.map_err(err)?;
            let files = files_by_service.remove(&id).unwrap_or_default();
            let days = days_between(Some(&sent), received.as_deref());
            let open_days = if received.is_none() {
                days_between(Some(&sent), Some(&today))
            } else {
                None
            };
            let elapsed = days.or(open_days);
            // свой норматив службы из справочника, иначе общий
            let base_norm = dir_norms.get(&extra::svc_key(&name)).copied().unwrap_or(norm);
            // продлённый срок: норматив считается до назначенной даты
            let svc_norm = match days_between(Some(&sent), due_date.as_deref()) {
                Some(d) => d.max(0),
                // срок в рабочих днях: переводим в календарные от даты отправления (сб и вс не считаются)
                None if workdays => workdays_span(&sent, base_norm, &holidays),
                None => base_norm,
            };
            let (rem_n, rem_last) = reminders.get(&id).cloned().unwrap_or((0, String::new()));
            let overdue = (svc_norm > 0 || due_date.is_some()) && elapsed.map_or(false, |d| d > svc_norm);
            let done = !files.is_empty();
            services_by_report.entry(report_id).or_default().push(json!({
                "id": id,
                "name": name,
                "received_date": received,
                "note": note,
                "files": files,
                "days": days,
                "open_days": open_days,
                "overdue": overdue,
                "done": done,
                "norm": svc_norm,
                "base_norm": base_norm,
                "due_date": due_date,
                "due_reason": due_reason,
                "reminders": rem_n,
                "last_reminder": if rem_last.is_empty() { Value::Null } else { json!(rem_last) },
            }));
        }
    }

    let mut reports = Vec::new();
    {
        let mut st = c
            .prepare("SELECT id, number, title, sent_date, note, archive_path, order_date, packed_at, tags, created_at FROM reports ORDER BY sent_date DESC, id DESC")
            .map_err(err)?;
        let rows = st
            .query_map([], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, String>(3)?,
                    r.get::<_, String>(4)?,
                    r.get::<_, Option<String>>(5)?,
                    r.get::<_, Option<String>>(6)?,
                    r.get::<_, Option<String>>(7)?,
                    r.get::<_, String>(8)?,
                    r.get::<_, String>(9)?,
                ))
            })
            .map_err(err)?;
        let cloud = extra::cloud_stamps(c);
        for row in rows {
            let (id, number, title, sent, note, archive, order_date, packed_at, tags, created_at) = row.map_err(err)?;
            let (cloud_at, cloud_path) = cloud.get(&id).cloned().map_or((Value::Null, Value::Null), |(a, p)| (json!(a), json!(p)));
            let services = services_by_report.remove(&id).unwrap_or_default();
            let report_files = files_by_report.remove(&id).unwrap_or_default();
            let order_files = orders_by_report.remove(&id).unwrap_or_default();
            let has_order = !order_files.is_empty();
            let order_days = days_between(Some(&sent), order_date.as_deref());
            // Пакет собран, если папка есть и все существующие файлы уже лежат в ней.
            let archive = archive.filter(|a| !a.is_empty());
            let archive_exists = archive.as_deref().map_or(false, |a| Path::new(a).is_dir());
            let all_files = report_files.iter().chain(order_files.iter()).chain(services.iter().flat_map(|s| s["files"].as_array().into_iter().flatten()));
            let outside = all_files
                .filter(|f| f["exists"] == true)
                .filter(|f| {
                    let folder = f["folder"].as_str().unwrap_or("");
                    !archive.as_deref().map_or(false, |a| same_dir(Path::new(folder), Path::new(a)))
                })
                .count();
            let complete = !services.is_empty() && services.iter().all(|s| s["done"] == true);
            let done_count = services.iter().filter(|s| s["done"] == true).count();
            let overdue = services.iter().any(|s| s["overdue"] == true && s["done"] == false);
            reports.push(json!({
                "id": id,
                "number": number,
                "title": title,
                "sent_date": sent,
                "note": note,
                "files": report_files,
                "order_files": order_files,
                "order_date": order_date,
                "packed_at": packed_at,
                "order_days": order_days,
                "has_order": has_order,
                "complete": complete,
                "archive_path": archive,
                "packed": archive_exists && outside == 0,
                "needs_pack": complete && (!archive_exists || outside > 0),
                "done_count": done_count,
                "overdue": overdue,
                "services": services,
                "tags": extra::split_tags(&tags),
                "cloud_at": cloud_at,
                "cloud_path": cloud_path,
                "created_at": created_at,
            }));
        }
    }

    let mut names = Vec::new();
    {
        let mut st = c
            .prepare("SELECT name, COUNT(*) c FROM services GROUP BY name ORDER BY c DESC, name")
            .map_err(err)?;
        let rows = st.query_map([], |r| r.get::<_, String>(0)).map_err(err)?;
        for row in rows {
            names.push(row.map_err(err)?);
        }
    }

    Ok(json!({
        "reports": reports,
        "settings": settings,
        "service_names": names,
        "today": today,
        "trash": extra::trash_list(c)?,
        "service_dir": extra::service_dir(c)?,
        "user": extra::user(),
        "onedrive": extra::onedrive_root(),
        "recent_reminders": extra::recent_reminders(c, 40)?,
    }))
}

// ---------- рапорты ----------

#[derive(Deserialize)]
struct ServiceIn {
    id: Option<i64>,
    name: String,
}

#[derive(Deserialize)]
struct ReportIn {
    id: Option<i64>,
    number: Option<String>,
    title: Option<String>,
    sent_date: Option<String>,
    note: Option<String>,
    #[serde(default)]
    services: Vec<ServiceIn>,
    tags: Option<Vec<String>>,
}

#[tauri::command]
fn get_state(db: State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    build_state(&c)
}

#[tauri::command]
fn save_report(db: State<Db>, data: ReportIn) -> Res<Value> {
    let mut c = db.0.lock().map_err(err)?;
    let id = save_report_core(&mut c, data)?;
    Ok(json!({ "id": id, "state": build_state(&c)? }))
}
/// Создание и правка рапорта с записью в журнал; возвращает id.
fn save_report_core(c: &mut Connection, data: ReportIn) -> Res<i64> {
    let number = data.number.unwrap_or_default().trim().to_string();
    let title = data.title.unwrap_or_default().trim().to_string();
    let note = data.note.unwrap_or_default().trim().to_string();
    let sent = data.sent_date.filter(|s| !s.is_empty()).unwrap_or_else(today);
    // как было до изменения — для журнала
    let before: Option<(String, String, String, Vec<String>, String)> = data.id.and_then(|id| {
        c.query_row("SELECT number, title, sent_date, tags FROM reports WHERE id=?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))
            .ok()
            .map(|(n, t, d, tg): (String, String, String, String)| {
                let svcs = c
                    .prepare("SELECT name FROM services WHERE report_id=?1 ORDER BY position, id")
                    .and_then(|mut st| st.query_map([id], |r| r.get(0)).map(|rows| rows.flatten().collect()))
                    .unwrap_or_default();
                (n, t, d, svcs, tg)
            })
    });

    let tx = c.transaction().map_err(err)?;
    let report_id = match data.id {
        Some(id) => {
            tx.execute(
                "UPDATE reports SET number=?1, title=?2, sent_date=?3, note=?4 WHERE id=?5",
                params![number, title, sent, note, id],
            )
            .map_err(err)?;
            id
        }
        None => {
            tx.execute(
                "INSERT INTO reports(number, title, sent_date, note, created_at) VALUES (?1,?2,?3,?4,?5)",
                params![number, title, sent, note, now()],
            )
            .map_err(err)?;
            tx.last_insert_rowid()
        }
    };

    let mut keep: HashSet<i64> = HashSet::new();
    let services = data.services.into_iter().filter(|s| !s.name.trim().is_empty());
    for (pos, s) in services.enumerate() {
        let name = s.name.trim();
        match s.id {
            Some(sid) => {
                tx.execute(
                    "UPDATE services SET name=?1, position=?2 WHERE id=?3 AND report_id=?4",
                    params![name, pos as i64, sid, report_id],
                )
                .map_err(err)?;
                keep.insert(sid);
            }
            None => {
                tx.execute(
                    "INSERT INTO services(report_id, name, position) VALUES (?1,?2,?3)",
                    params![report_id, name, pos as i64],
                )
                .map_err(err)?;
                keep.insert(tx.last_insert_rowid());
            }
        }
    }
    let existing: Vec<i64> = {
        let mut st = tx.prepare("SELECT id FROM services WHERE report_id=?1").map_err(err)?;
        let rows = st.query_map([report_id], |r| r.get(0)).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)?
    };
    for sid in existing.into_iter().filter(|id| !keep.contains(id)) {
        tx.execute("DELETE FROM services WHERE id=?1", [sid]).map_err(err)?;
    }
    if let Some(tags) = &data.tags {
        tx.execute("UPDATE reports SET tags=?1 WHERE id=?2", params![extra::join_tags(tags), report_id]).map_err(err)?;
    }
    // журнал: что изменилось
    let now_svcs: Vec<String> = tx
        .prepare("SELECT name FROM services WHERE report_id=?1 ORDER BY position, id")
        .and_then(|mut st| st.query_map([report_id], |r| r.get(0)).map(|rows| rows.flatten().collect()))
        .unwrap_or_default();
    match before {
        None => extra::log(&tx, Some(report_id), "create", &now_svcs.join(", ")),
        Some((n0, t0, d0, s0, tg0)) => {
            let mut ch = Vec::new();
            if n0 != number {
                ch.push(format!("№: {n0} → {number}"));
            }
            if d0 != sent {
                ch.push(format!("{}: {} → {}", tr(&tx, "дата", "дата"), fmt_date(&d0), fmt_date(&sent)));
            }
            if t0 != title {
                ch.push(format!("{}: {title}", tr(&tx, "тема", "тема")));
            }
            let up = |v: &[String]| v.iter().map(|x| extra::svc_key(x)).collect::<HashSet<_>>();
            let (a, b) = (up(&s0), up(&now_svcs));
            let added: Vec<&String> = now_svcs.iter().filter(|x| !a.contains(&extra::svc_key(x))).collect();
            let removed: Vec<&String> = s0.iter().filter(|x| !b.contains(&extra::svc_key(x))).collect();
            if !added.is_empty() || !removed.is_empty() {
                let mut part = tr(&tx, "службы:", "служби:");
                for x in added { part += &format!(" +{x}"); }
                for x in removed { part += &format!(" −{x}"); }
                ch.push(part);
            }
            if let Some(tags) = &data.tags {
                if extra::join_tags(tags) != tg0 {
                    ch.push(format!("{}: {}", tr(&tx, "метки", "мітки"), tags.join(", ")));
                }
            }
            if !ch.is_empty() {
                extra::log(&tx, Some(report_id), "edit", &ch.join("; "));
            }
        }
    }
    tx.commit().map_err(err)?;
    Ok(report_id)
}

#[tauri::command]
fn delete_report(db: State<Db>, report_id: i64) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    extra::trash_report(&c, report_id)?;
    build_state(&c)
}

#[tauri::command]
fn set_received(db: State<Db>, service_id: i64, value: Option<String>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    received_core(&c, service_id, value)?;
    build_state(&c)
}
fn received_core(c: &Connection, service_id: i64, value: Option<String>) -> Res<()> {
    let value = value.filter(|v| !v.is_empty());
    c.execute("UPDATE services SET received_date=?1 WHERE id=?2", params![value, service_id])
        .map_err(err)?;
    if let Some((rid, name)) = extra::service_owner(c, service_id) {
        extra::log(c, Some(rid), "received", &format!("{name}: {}", extra::date_or_dash(value.as_deref())));
    }
    Ok(())
}

#[tauri::command]
fn set_order_date(db: State<Db>, report_id: i64, value: Option<String>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    order_date_core(&c, report_id, value)?;
    build_state(&c)
}
fn order_date_core(c: &Connection, report_id: i64, value: Option<String>) -> Res<()> {
    let value = value.filter(|v| !v.is_empty());
    c.execute("UPDATE reports SET order_date=?1 WHERE id=?2", params![value, report_id])
        .map_err(err)?;
    extra::log(c, Some(report_id), "order_date", &extra::date_or_dash(value.as_deref()));
    Ok(())
}

#[tauri::command]
fn set_service_note(db: State<Db>, service_id: i64, note: String) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    service_note_core(&c, service_id, &note)?;
    build_state(&c)
}
fn service_note_core(c: &Connection, service_id: i64, note: &str) -> Res<()> {
    c.execute("UPDATE services SET note=?1 WHERE id=?2", params![note.trim(), service_id])
        .map_err(err)?;
    if let Some((rid, name)) = extra::service_owner(c, service_id) {
        let txt = if note.trim().is_empty() { "—".to_string() } else { note.trim().to_string() };
        extra::log(c, Some(rid), "note", &format!("{name}: {txt}"));
    }
    Ok(())
}

#[tauri::command]
fn save_settings(db: State<Db>, data: HashMap<String, Value>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    for (k, v) in data {
        let v = match v {
            Value::String(s) => s,
            other => other.to_string(),
        };
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?1, ?2)", params![k, v])
            .map_err(err)?;
    }
    build_state(&c)
}

// ---------- файлы ----------

fn attach(c: &Connection, kind: &str, owner_id: i64, paths: &[PathBuf]) -> Res<Value> {
    let col = if kind == "service" { "service_id" } else { "report_id" };
    let fkind = if kind == "order" { "order" } else { "" };
    let mut existing: HashSet<String> = {
        let mut st = c
            .prepare(&format!("SELECT path FROM files WHERE {col}=?1 AND kind=?2"))
            .map_err(err)?;
        let rows = st.query_map(params![owner_id, fkind], |r| r.get::<_, String>(0)).map_err(err)?;
        rows.filter_map(Result::ok).map(|p| p.to_lowercase()).collect()
    };
    let mut added = 0;
    let mut names = Vec::new();
    for p in paths {
        if !p.is_file() {
            continue;
        }
        let p = p.to_string_lossy().to_string();
        if !existing.insert(p.to_lowercase()) {
            continue;
        }
        c.execute(
            &format!("INSERT INTO files({col}, path, added_at, kind) VALUES (?1, ?2, ?3, ?4)"),
            params![owner_id, p, now(), fkind],
        )
        .map_err(err)?;
        added += 1;
        names.push(Path::new(&p).file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default());
    }
    if added > 0 {
        let (rid, what) = match kind {
            "service" => extra::service_owner(c, owner_id).map(|(r, n)| (Some(r), n)).unwrap_or((None, String::new())),
            "order" => (Some(owner_id), tr(c, "приказ", "наказ")),
            _ => (Some(owner_id), tr(c, "рапорт", "рапорт")),
        };
        extra::log(c, rid, "attach", &format!("{what}: {}", names.join(", ")));
    }
    // Ведомость привязали, а дату получения не указали — ставим сегодняшнюю.
    if kind == "service" && added > 0 {
        c.execute(
            "UPDATE services SET received_date=?1 WHERE id=?2 AND received_date IS NULL",
            params![today(), owner_id],
        )
        .map_err(err)?;
    }
    // Наказ привязали без даты — ставим сегодняшнюю.
    if kind == "order" && added > 0 {
        c.execute(
            "UPDATE reports SET order_date=?1 WHERE id=?2 AND order_date IS NULL",
            params![today(), owner_id],
        )
        .map_err(err)?;
    }
    Ok(json!({ "added": added, "state": build_state(c)? }))
}

#[tauri::command]
fn pick_files(window: WebviewWindow, db: State<Db>, kind: String, owner_id: i64) -> Res<Value> {
    let title = {
        let c = db.0.lock().map_err(err)?;
        match kind.as_str() {
            "service" => tr(&c, "Файлы ведомости", "Файли відомості"),
            "order" => tr(&c, "Файл приказа", "Файл наказу"),
            _ => tr(&c, "Файлы рапорта", "Файли рапорту"),
        }
    };
    let paths = rfd::FileDialog::new()
        .set_title(title)
        .set_parent(&window)
        .pick_files()
        .unwrap_or_default();
    let c = db.0.lock().map_err(err)?;
    attach(&c, &kind, owner_id, &paths)
}

#[tauri::command]
fn attach_paths(db: State<Db>, kind: String, owner_id: i64, paths: Vec<String>) -> Res<Value> {
    let paths: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    let c = db.0.lock().map_err(err)?;
    // файлы, брошенные на рапорт в календаре или на доске: раскладываем по ожидающим службам
    if kind == "sheets" {
        let (done, left) = tools::sort_sheets(&c, owner_id, &paths)?;
        return Ok(json!({ "added": done.len(), "done": done, "left": left, "state": build_state(&c)? }));
    }
    attach(&c, &kind, owner_id, &paths)
}

#[tauri::command]
fn remove_file(db: State<Db>, file_id: i64) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    extra::trash_file(&c, file_id)?;
    build_state(&c)
}

#[tauri::command]
fn relink_file(window: WebviewWindow, db: State<Db>, file_id: i64) -> Res<Value> {
    let title = tr(&*db.0.lock().map_err(err)?, "Где теперь лежит файл?", "Де тепер лежить файл?");
    let picked = rfd::FileDialog::new()
        .set_title(&title)
        .set_parent(&window)
        .pick_file();
    let c = db.0.lock().map_err(err)?;
    if let Some(p) = picked {
        c.execute("UPDATE files SET path=?1 WHERE id=?2", params![p.to_string_lossy(), file_id])
            .map_err(err)?;
    }
    build_state(&c)
}

#[tauri::command]
fn open_file(path: String) -> bool {
    if !Path::new(&path).exists() {
        return false;
    }
    Command::new("explorer").arg(&path).creation_flags(CREATE_NO_WINDOW).spawn().is_ok()
}

#[tauri::command]
fn show_in_folder(path: String) -> bool {
    let p = Path::new(&path);
    if p.exists() {
        return Command::new("explorer")
            .raw_arg(format!("/select,\"{}\"", path))
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .is_ok();
    }
    match p.parent() {
        Some(dir) if dir.is_dir() => Command::new("explorer").arg(dir).spawn().is_ok(),
        _ => false,
    }
}

// ---------- экспорт в Excel ----------

#[derive(Deserialize)]
struct SheetIn {
    name: Option<String>,
    #[serde(default)]
    rows: Vec<Map<String, Value>>,
}

fn sheet_name(name: &str) -> String {
    let clean: String = name
        .chars()
        .filter(|ch| !matches!(ch, '[' | ']' | ':' | '*' | '?' | '/' | '\\'))
        .take(31)
        .collect();
    if clean.trim().is_empty() { "Лист".into() } else { clean }
}

#[tauri::command]
fn export_report(window: WebviewWindow, db: State<Db>, title: String, sheets: Vec<SheetIn>) -> Res<Option<String>> {
    use rust_xlsxwriter::{Color, Format, Workbook};

    let (l_save, l_made, l_empty) = {
        let c = db.0.lock().map_err(err)?;
        (tr(&c, "Сохранить отчёт", "Зберегти звіт"), tr(&c, "Сформирован", "Сформовано"), tr(&c, "Нет данных", "Немає даних"))
    };

    let file_name: String = format!("{} {}.xlsx", title, Local::now().format("%d.%m.%Y"))
        .chars()
        .filter(|ch| !matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*'))
        .collect();
    let Some(mut target) = rfd::FileDialog::new()
        .set_title(&l_save)
        .set_file_name(&file_name)
        .add_filter("Excel", &["xlsx"])
        .set_parent(&window)
        .save_file()
    else {
        return Ok(None);
    };
    if target.extension().map_or(true, |e| !e.eq_ignore_ascii_case("xlsx")) {
        target.set_extension("xlsx");
    }

    let title_fmt = Format::new().set_bold().set_font_size(14);
    let head_fmt = Format::new()
        .set_bold()
        .set_background_color(Color::RGB(0xDDE7F7))
        .set_text_wrap();
    let cell_fmt = Format::new().set_text_wrap();
    let stamp = Local::now().format("%d.%m.%Y %H:%M").to_string();

    let mut wb = Workbook::new();
    for sheet in sheets {
        let name = sheet.name.unwrap_or_default();
        let ws = wb.add_worksheet();
        ws.set_name(sheet_name(&name)).map_err(err)?;
        ws.write_string_with_format(0, 0, format!("{title} — {name}"), &title_fmt).map_err(err)?;
        ws.write_string(1, 0, format!("{l_made}: {stamp}")).map_err(err)?;
        if sheet.rows.is_empty() {
            ws.write_string(3, 0, &l_empty).map_err(err)?;
            continue;
        }
        let headers: Vec<String> = sheet.rows[0].keys().cloned().collect();
        let mut widths: Vec<usize> = headers.iter().map(|h| h.chars().count()).collect();
        for (ci, h) in headers.iter().enumerate() {
            ws.write_string_with_format(3, ci as u16, h, &head_fmt).map_err(err)?;
        }
        for (ri, row) in sheet.rows.iter().enumerate() {
            let r = 4 + ri as u32;
            for (ci, h) in headers.iter().enumerate() {
                let col = ci as u16;
                match row.get(h) {
                    None | Some(Value::Null) => {}
                    Some(Value::Number(n)) => {
                        ws.write_number(r, col, n.as_f64().unwrap_or(0.0)).map_err(err)?;
                        widths[ci] = widths[ci].max(n.to_string().len());
                    }
                    Some(Value::String(s)) => {
                        ws.write_string_with_format(r, col, s, &cell_fmt).map_err(err)?;
                        let w = s.lines().map(|l| l.chars().count()).max().unwrap_or(0);
                        widths[ci] = widths[ci].max(w);
                    }
                    Some(other) => {
                        ws.write_string(r, col, other.to_string()).map_err(err)?;
                    }
                }
            }
        }
        for (ci, w) in widths.iter().enumerate() {
            ws.set_column_width(ci as u16, ((*w).clamp(8, 68) + 2) as f64).map_err(err)?;
        }
        ws.set_freeze_panes(4, 0).map_err(err)?;
        ws.autofilter(3, 0, 3 + sheet.rows.len() as u32, (headers.len() - 1) as u16)
            .map_err(err)?;
    }
    wb.save(&target).map_err(err)?;
    Ok(Some(target.to_string_lossy().to_string()))
}

// ---------- архив: пакет рапорта ----------

fn clean_name(s: &str) -> String {
    let out: String = s
        .chars()
        .map(|ch| if matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') { '-' } else { ch })
        .collect();
    out.trim().trim_end_matches('.').to_string()
}

fn unique_dest(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let p = Path::new(name);
    let stem = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let ext = p.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    (2..)
        .map(|i| dir.join(format!("{stem} ({i}){ext}")))
        .find(|p| !p.exists())
        .unwrap()
}

fn same_content(a: &Path, b: &Path) -> bool {
    match (std::fs::metadata(a), std::fs::metadata(b)) {
        (Ok(ma), Ok(mb)) if ma.len() == mb.len() => match (std::fs::read(a), std::fs::read(b)) {
            (Ok(x), Ok(y)) => x == y,
            _ => false,
        },
        _ => false,
    }
}

/// Дата из названия рапорта: «Рапорт_СПИСАННЯ_22.08.2025» → «22.08.25». Ищется вида д.м.гг или д.м.гггг
/// (разделитель — точка, подчёркивание, дефис или косая черта).
fn date_in_name(s: &str) -> Option<String> {
    let ch: Vec<char> = s.chars().collect();
    let digits = |i: usize| -> (String, usize) {
        let mut j = i;
        while j < ch.len() && ch[j].is_ascii_digit() { j += 1; }
        (ch[i..j].iter().collect(), j)
    };
    let sep = |c: char| matches!(c, '.' | '_' | '-' | '/');
    let mut i = 0;
    while i < ch.len() {
        if ch[i].is_ascii_digit() && (i == 0 || !ch[i - 1].is_ascii_digit()) {
            let (d, j) = digits(i);
            if (1..=2).contains(&d.len()) && j + 1 < ch.len() && sep(ch[j]) && ch[j + 1].is_ascii_digit() {
                let (m, k) = digits(j + 1);
                if (1..=2).contains(&m.len()) && k + 1 < ch.len() && sep(ch[k]) && ch[k + 1].is_ascii_digit() {
                    let (y, _) = digits(k + 1);
                    let (dn, mn): (u32, u32) = (d.parse().unwrap_or(0), m.parse().unwrap_or(0));
                    if (1..=31).contains(&dn) && (1..=12).contains(&mn) && (y.len() == 2 || y.len() == 4) {
                        return Some(format!("{dn:02}.{mn:02}.{}", &y[y.len() - 2..]));
                    }
                }
            }
            i = j;
        } else {
            i += 1;
        }
    }
    None
}

/// Имя папки пакета: «22.08.25 (ЗББ, РЕЧОВА, МЕДИЧНА)». Дата — из названия рапорта (номер, затем тема),
/// иначе дата отправления. Длинный список служб укорачивается, чтобы путь не вышел за пределы Windows.
fn pack_folder_name(number: &str, title: &str, sent: &str, services: &[String]) -> String {
    let date = date_in_name(number)
        .or_else(|| date_in_name(title))
        .unwrap_or_else(|| NaiveDate::parse_from_str(sent, "%Y-%m-%d").map(|d| d.format("%d.%m.%y").to_string()).unwrap_or_else(|_| sent.to_string()));
    let mut list = services.join(", ");
    if list.chars().count() > 120 {
        list = list.chars().take(118).collect::<String>().trim_end_matches([',', ' ']).to_string() + "…";
    }
    clean_name(&if list.is_empty() { date } else { format!("{date} ({list})") })
}

fn fmt_date(iso: &str) -> String {
    NaiveDate::parse_from_str(iso, "%Y-%m-%d")
        .map(|d| d.format("%d.%m.%Y").to_string())
        .unwrap_or_else(|_| iso.to_string())
}

#[tauri::command]
fn pack_report(db: State<Db>, report_id: i64) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let uk = setting(&c, "lang") == "uk";
    let root = setting(&c, "archive_dir");
    if root.is_empty() {
        return Err(tr(&c, "Не задана папка архива (Настройки)", "Не задано папку архіву (Налаштування)"));
    }
    if let Err(e) = std::fs::create_dir_all(&root) {
        return Err(format!("{}: {root} ({e})", tr(&c, "Папка архива недоступна", "Папка архіву недоступна")));
    }
    let move_files = setting(&c, "archive_mode") == "move";
    let (number, title, sent, archive): (String, String, String, Option<String>) = c
        .query_row("SELECT number, title, sent_date, archive_path FROM reports WHERE id=?1", [report_id], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?))
        })
        .map_err(err)?;

    // Папка: «22.08.25 (ЗББ, РЕЧОВА, МЕДИЧНА)» — дата из названия рапорта и его службы.
    let target = match archive.filter(|a| Path::new(a).is_dir()) {
        Some(a) => PathBuf::from(a),
        None => {
            let services: Vec<String> = {
                let mut st = c.prepare("SELECT name FROM services WHERE report_id=?1 ORDER BY id").map_err(err)?;
                let rows = st.query_map([report_id], |r| r.get::<_, String>(0)).map_err(err)?;
                rows.filter_map(Result::ok).map(|n| n.trim().to_string()).filter(|n| !n.is_empty()).collect()
            };
            let base = pack_folder_name(&number, &title, &sent, &services);
            let mut dir = Path::new(&root).join(&base);
            let mut i = 2;
            while dir.exists() {
                dir = Path::new(&root).join(format!("{base} ({i})"));
                i += 1;
            }
            dir
        }
    };
    std::fs::create_dir_all(&target).map_err(err)?;

    let files: Vec<(i64, String)> = {
        let mut st = c
            .prepare(
                "SELECT f.id, f.path FROM files f LEFT JOIN services s ON s.id = f.service_id
                 WHERE f.report_id = ?1 OR s.report_id = ?1 ORDER BY f.report_id IS NULL, f.id",
            )
            .map_err(err)?;
        let rows = st.query_map([report_id], |r| Ok((r.get(0)?, r.get(1)?))).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)?
    };

    let (mut done, mut missing, mut failed) = (0, Vec::new(), Vec::new());
    let no_order: bool;
    for (id, path) in files {
        let src = PathBuf::from(&path);
        if src.parent().map_or(false, |p| same_dir(p, &target)) {
            continue;
        }
        let name = src.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        if !src.is_file() {
            missing.push(name);
            continue;
        }
        // Такой же файл уже лежит в пакете (например, привязали повторно) — не плодим копии.
        let same = target.join(&name);
        if same.is_file() && same_content(&src, &same) {
            if move_files && !shared_paths(&c)?.contains(&path.to_lowercase()) {
                let _ = std::fs::remove_file(&src);
            }
            c.execute("UPDATE files SET path=?1, orig_path=?3 WHERE id=?2", params![same.to_string_lossy(), id, path])
                .map_err(err)?;
            done += 1;
            continue;
        }
        let dest = unique_dest(&target, &name);
        // этот же файл прикреплён и к другому рапорту — перемещать нельзя, иначе он пропадёт у того рапорта
        let used_elsewhere: bool = c
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM files f LEFT JOIN services s ON s.id = f.service_id
                 WHERE lower(f.path) = lower(?1) AND f.id <> ?2 AND COALESCE(f.report_id, s.report_id) <> ?3)",
                params![path, id, report_id],
                |r| r.get(0),
            )
            .unwrap_or(false);
        let result = if move_files && !used_elsewhere {
            std::fs::rename(&src, &dest)
                .or_else(|_| std::fs::copy(&src, &dest).and_then(|_| std::fs::remove_file(&src)))
        } else {
            std::fs::copy(&src, &dest).map(|_| ())
        };
        match result {
            Ok(()) => {
                c.execute("UPDATE files SET path=?1, orig_path=?3 WHERE id=?2", params![dest.to_string_lossy(), id, path])
                    .map_err(err)?;
                done += 1;
            }
            Err(e) => failed.push(format!("{name}: {e}")),
        }
    }

    // Опись пакета — чтобы в папке было видно, что внутри и какие сроки.
    let mut text = String::new();
    let no = if number.is_empty() { format!("#{report_id}") } else { number.clone() };
    text += &if uk { format!("Рапорт № {no} від {}\r\n", fmt_date(&sent)) } else { format!("Рапорт № {no} от {}\r\n", fmt_date(&sent)) };
    if !title.is_empty() {
        text += &format!("{title}\r\n");
    }
    let (idx, total) = dup_index(&c, report_id, &number);
    if total > 1 {
        text += &if uk {
            format!("Увага: рапортів з таким номером — {total}; це рапорт {idx} з {total} (код у програмі #{report_id})\r\n")
        } else {
            format!("Внимание: рапортов с таким номером — {total}; это рапорт {idx} из {total} (код в программе #{report_id})\r\n")
        };
    }
    // файл рапорта — первым в описи
    let report_paths: Vec<String> = {
        let mut fs = c
            .prepare("SELECT path FROM files WHERE report_id=?1 AND kind='' ORDER BY id")
            .map_err(err)?;
        let rows = fs.query_map([report_id], |r| r.get::<_, String>(0)).map_err(err)?;
        rows.flatten().collect()
    };
    let no_report = report_paths.is_empty();
    text += "\r\n";
    text += if no_report {
        if uk { "Файл рапорту: відсутній\r\n" } else { "Файл рапорта: отсутствует\r\n" }
    } else if uk {
        "Файл рапорту:\r\n"
    } else {
        "Файл рапорта:\r\n"
    };
    for p in &report_paths {
        let n = Path::new(p).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        text += &format!("    {n}\r\n");
    }
    text += "\r\n";
    {
        let mut st = c
            .prepare("SELECT id, name, received_date FROM services WHERE report_id=?1 ORDER BY position, id")
            .map_err(err)?;
        let rows = st
            .query_map([report_id], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<String>>(2)?)))
            .map_err(err)?;
        for row in rows {
            let (sid, name, recv) = row.map_err(err)?;
            let line = match &recv {
                Some(d) => {
                    let days = days_between(Some(&sent), Some(d)).unwrap_or(0);
                    if uk { format!("{name}: отримано {} ({days} дн.)", fmt_date(d)) } else { format!("{name}: получено {} ({days} дн.)", fmt_date(d)) }
                }
                None => format!("{name}: {}", if uk { "не отримано" } else { "не получено" }),
            };
            text += &format!("- {line}\r\n");
            let mut fs = c.prepare("SELECT path FROM files WHERE service_id=?1 ORDER BY id").map_err(err)?;
            let paths = fs.query_map([sid], |r| r.get::<_, String>(0)).map_err(err)?;
            for p in paths.flatten() {
                let n = Path::new(&p).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
                text += &format!("    {n}\r\n");
            }
        }
    }
    {
        let od: Option<String> = c
            .query_row("SELECT order_date FROM reports WHERE id=?1", [report_id], |r| r.get(0))
            .map_err(err)?;
        let mut fs = c
            .prepare("SELECT path FROM files WHERE report_id=?1 AND kind='order' ORDER BY id")
            .map_err(err)?;
        let paths: Vec<String> = fs.query_map([report_id], |r| r.get::<_, String>(0)).map_err(err)?.flatten().collect();
        no_order = paths.is_empty();
        text += "\r\n";
        text += &match (paths.is_empty(), &od) {
            (true, _) => (if uk { "Наказ: відсутній" } else { "Приказ: отсутствует" }).to_string(),
            (false, Some(d)) => if uk { format!("Наказ від {}", fmt_date(d)) } else { format!("Приказ от {}", fmt_date(d)) },
            (false, None) => (if uk { "Наказ" } else { "Приказ" }).to_string(),
        };
        text += "\r\n";
        for p in paths {
            let n = Path::new(&p).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
            text += &format!("    {n}\r\n");
        }
    }
    // когда завершён сбор документов — дата и время последней сборки пакета
    let packed_at = Local::now().format("%Y-%m-%d %H:%M").to_string();
    let stamp = Local::now().format("%d.%m.%Y %H:%M").to_string();
    text += "\r\n";
    text += &if uk { format!("Пакет зібрано: {stamp}\r\n") } else { format!("Пакет собран: {stamp}\r\n") };
    let opis = if uk { "Опис пакета.txt" } else { "Опись пакета.txt" };
    let _ = std::fs::write(target.join(opis), format!("\u{feff}{text}"));

    c.execute(
        "UPDATE reports SET archive_path=?1, packed_at=?3 WHERE id=?2",
        params![target.to_string_lossy(), report_id, packed_at],
    )
    .map_err(err)?;
    extra::log(&c, Some(report_id), "pack", &target.to_string_lossy());
    // по желанию — сразу копия в OneDrive
    let cloud = if setting(&c, "cloud_auto") == "1" && !setting(&c, "cloud_dir").trim().is_empty() {
        match extra::backup_one(&c, report_id) {
            Ok((p, n)) => json!({ "path": p, "files": n }),
            Err(e) => json!({ "error": e }),
        }
    } else {
        Value::Null
    };
    Ok(json!({
        "cloud": cloud,
        "path": target.to_string_lossy(),
        "done": done,
        "missing": missing,
        "failed": failed,
        "no_report": no_report,
        "no_order": no_order,
        "state": build_state(&c)?,
    }))
}

/// Отмена пакета: файлы возвращаются туда, где лежали до сборки, копии из архива удаляются.
#[tauri::command]
fn unpack_report(db: State<Db>, report_id: i64) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let (restored, kept) = unpack_core(&c, report_id)?;
    Ok(json!({ "restored": restored, "kept": kept, "state": build_state(&c)? }))
}

fn unpack_core(c: &Connection, report_id: i64) -> Res<(i64, i64)> {
    let archive: Option<String> = c
        .query_row("SELECT archive_path FROM reports WHERE id=?1", [report_id], |r| r.get(0))
        .map_err(err)?;
    let Some(archive) = archive.filter(|a| !a.is_empty()) else {
        return Ok((0, 0));
    };
    let target = PathBuf::from(&archive);
    let files: Vec<(i64, String, Option<String>)> = {
        let mut st = c
            .prepare(
                "SELECT f.id, f.path, f.orig_path FROM files f LEFT JOIN services s ON s.id = f.service_id
                 WHERE f.report_id = ?1 OR s.report_id = ?1",
            )
            .map_err(err)?;
        let rows = st.query_map([report_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)?
    };
    let (mut restored, mut kept) = (0, 0);
    for (id, path, orig) in files {
        let cur = PathBuf::from(&path);
        if !cur.parent().map_or(false, |p| same_dir(p, &target)) {
            continue; // файл и так вне пакета
        }
        let Some(orig) = orig.filter(|o| !o.is_empty()) else {
            kept += 1; // пакет собран старой версией — исходное место неизвестно
            continue;
        };
        let orig_p = PathBuf::from(&orig);
        let ok = if orig_p.is_file() {
            // копия: оригинал на месте — удаляем копию; если её правили, рапорт остаётся с правленой
            if cur.is_file() && !same_content(&cur, &orig_p) {
                c.execute("UPDATE files SET orig_path=NULL WHERE id=?1", [id]).map_err(err)?;
                kept += 1;
                continue;
            }
            let _ = std::fs::remove_file(&cur);
            true
        } else if cur.is_file() {
            // перемещение: возвращаем файл обратно
            if let Some(dir) = orig_p.parent() {
                let _ = std::fs::create_dir_all(dir);
            }
            std::fs::rename(&cur, &orig_p)
                .or_else(|_| std::fs::copy(&cur, &orig_p).and_then(|_| std::fs::remove_file(&cur)))
                .is_ok()
        } else {
            false
        };
        if ok {
            c.execute("UPDATE files SET path=?1, orig_path=NULL WHERE id=?2", params![orig, id]).map_err(err)?;
            restored += 1;
        } else {
            kept += 1;
        }
    }
    for opis in ["Опис пакета.txt", "Опись пакета.txt"] {
        let _ = std::fs::remove_file(target.join(opis));
    }
    let _ = std::fs::remove_dir(&target); // удаляется, только если папка опустела
    c.execute("UPDATE reports SET archive_path=NULL, packed_at=NULL WHERE id=?1", [report_id]).map_err(err)?;
    extra::log(c, Some(report_id), "unpack", &archive);
    Ok((restored, kept))
}

// ---------- перенос на другой компьютер ----------

#[derive(Serialize, Deserialize, Default)]
struct Manifest {
    version: u32,
    files: HashMap<i64, String>,
    archives: HashMap<i64, String>,
    emblem: Option<String>,
}

fn zip_name(rel: &str) -> String {
    rel.replace('\\', "/")
}

#[tauri::command(async)]
fn export_bundle(window: WebviewWindow, db: State<Db>, include_files: bool) -> Res<Option<String>> {
    use std::io::Write;
    use zip::write::SimpleFileOptions;

    let (title, default_name) = {
        let c = db.0.lock().map_err(err)?;
        (
            tr(&c, "Сохранить архив для переноса", "Зберегти архів для перенесення"),
            format!("{} {}.zip", tr(&c, "Рапорт-Контроль перенос", "Рапорт-Контроль перенесення"), Local::now().format("%Y-%m-%d")),
        )
    };
    let Some(mut target) = rfd::FileDialog::new()
        .set_title(&title)
        .set_file_name(&default_name)
        .add_filter("ZIP", &["zip"])
        .set_parent(&window)
        .save_file()
    else {
        return Ok(None);
    };
    if target.extension().map_or(true, |e| !e.eq_ignore_ascii_case("zip")) {
        target.set_extension("zip");
    }

    // Согласованная копия базы, пока она открыта.
    let tmp_db = std::env::temp_dir().join(format!("raporty-export-{}.db", std::process::id()));
    let _ = std::fs::remove_file(&tmp_db);
    let mut manifest = Manifest { version: 1, ..Default::default() };
    let mut entries: Vec<(String, PathBuf)> = Vec::new();
    {
        let c = db.0.lock().map_err(err)?;
        c.execute("VACUUM INTO ?1", [tmp_db.to_string_lossy()]).map_err(err)?;
        // не удалось убрать пароль и ключи — архив не создаём
        if let Err(e) = scrub_copy(&tmp_db, "DELETE FROM settings WHERE key IN ('ical_user','ical_pass','ical_cal','ical_status','mcp_access','mcp_docs'); DELETE FROM ical_events;") {
            let _ = std::fs::remove_file(&tmp_db);
            return Err(err(e));
        }
        let emblem = setting(&c, "emblem");
        if !emblem.is_empty() && Path::new(&emblem).is_file() {
            let name = format!("data/{}", Path::new(&emblem).file_name().unwrap().to_string_lossy());
            entries.push((name.clone(), PathBuf::from(&emblem)));
            manifest.emblem = Some(name);
        }
        if include_files {
            let mut archive_dirs: HashMap<String, String> = HashMap::new(); // путь папки (нижний регистр) -> имя в zip
            let mut st = c.prepare("SELECT id, archive_path FROM reports WHERE archive_path IS NOT NULL").map_err(err)?;
            let rows = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).map_err(err)?;
            for (rid, dir) in rows.flatten() {
                let dirp = PathBuf::from(&dir);
                if !dirp.is_dir() {
                    continue;
                }
                let folder = dirp.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| format!("{rid}"));
                let rel = format!("archive/{folder}");
                manifest.archives.insert(rid, rel.clone());
                archive_dirs.insert(dir.to_lowercase().trim_end_matches(['\\', '/']).to_string(), rel.clone());
                if let Ok(list) = std::fs::read_dir(&dirp) {
                    for e in list.flatten() {
                        if e.path().is_file() {
                            entries.push((format!("{rel}/{}", e.file_name().to_string_lossy()), e.path()));
                        }
                    }
                }
            }
            let mut st = c.prepare("SELECT id, path FROM files").map_err(err)?;
            let rows = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).map_err(err)?;
            for (id, path) in rows.flatten() {
                let p = PathBuf::from(&path);
                if !p.is_file() {
                    continue;
                }
                let name = p.file_name().unwrap().to_string_lossy().to_string();
                let parent = p.parent().map(|d| d.to_string_lossy().to_lowercase().trim_end_matches(['\\', '/']).to_string()).unwrap_or_default();
                if let Some(rel) = archive_dirs.get(&parent) {
                    manifest.files.insert(id, format!("{rel}/{name}"));
                } else {
                    let rel = format!("files/{id}/{name}");
                    manifest.files.insert(id, rel.clone());
                    entries.push((rel, p));
                }
            }
        }
    }

    let result = (|| -> Result<(), String> {
        let file = std::fs::File::create(&target).map_err(err)?;
        let mut zip = zip::ZipWriter::new(file);
        let opts = SimpleFileOptions::default()
            .compression_method(zip::CompressionMethod::Deflated)
            .large_file(true);
        let mut add = |name: &str, src: &Path| -> Result<(), String> {
            zip.start_file(zip_name(name), opts).map_err(err)?;
            let mut f = std::fs::File::open(src).map_err(|e| format!("{}: {e}", src.display()))?;
            std::io::copy(&mut f, &mut zip).map_err(err)?;
            Ok(())
        };
        if let Ok(exe) = std::env::current_exe() {
            add("RaportKontrol.exe", &exe)?;
        }
        add("data/tracker.db", &tmp_db)?;
        for (name, src) in &entries {
            add(name, src)?;
        }
        zip.start_file("manifest.json", opts).map_err(err)?;
        zip.write_all(serde_json::to_string_pretty(&manifest).map_err(err)?.as_bytes()).map_err(err)?;
        zip.finish().map_err(err)?;
        Ok(())
    })();
    let _ = std::fs::remove_file(&tmp_db);
    result?;
    Ok(Some(target.to_string_lossy().to_string()))
}

/// Выполнить SQL в копии базы так, чтобы удалённое (пароль) не осталось в свободных местах файла.
pub(crate) fn scrub_copy(path: &Path, sql: &str) -> rusqlite::Result<()> {
    Connection::open(path)?.execute_batch(&format!("PRAGMA secure_delete = ON; {sql}"))
}
const NO_PASS: &str = "DELETE FROM settings WHERE key = 'ical_pass';";

/// Целая ли база в архиве переноса: проверяем до того, как трогать рабочую.
fn check_bundle_db(path: &Path) -> Result<(), String> {
    let c = Connection::open(path).map_err(err)?;
    let ok: String = c.query_row("PRAGMA quick_check", [], |r| r.get(0)).map_err(err)?;
    if ok != "ok" {
        return Err(ok);
    }
    for t in ["reports", "services", "files", "settings"] {
        c.query_row(&format!("SELECT COUNT(*) FROM {t}"), [], |r| r.get::<_, i64>(0)).map_err(err)?;
    }
    Ok(())
}

/// Заменить файл рабочей базы другим. Не вышло — возвращается прежняя база из `backup`.
fn swap_db(c: &mut Connection, new: &Path, live: &Path, backup: Option<&Path>, open: impl Fn() -> rusqlite::Result<Connection>) -> Res<()> {
    *c = Connection::open_in_memory().map_err(err)?;
    let res = std::fs::copy(new, live).map_err(err).and_then(|_| open().map_err(err));
    match res {
        Ok(n) => {
            *c = n;
            Ok(())
        }
        Err(e) => {
            if let Some(b) = backup {
                std::fs::copy(b, live).map_err(|e2| format!("{e}; {e2}. {}", b.display()))?;
            }
            *c = open().map_err(|e2| format!("{e}; {e2}"))?;
            Err(e)
        }
    }
}

#[tauri::command(async)]
fn import_bundle(window: WebviewWindow, db: State<Db>) -> Res<Option<Value>> {
    let (t_zip, t_dir) = {
        let c = db.0.lock().map_err(err)?;
        (
            tr(&c, "Архив для переноса (.zip)", "Архів для перенесення (.zip)"),
            tr(&c, "Куда распаковать файлы рапортов и ведомостей", "Куди розпакувати файли рапортів і відомостей"),
        )
    };
    let Some(zip_path) = rfd::FileDialog::new().set_title(&t_zip).add_filter("ZIP", &["zip"]).set_parent(&window).pick_file() else {
        return Ok(None);
    };
    let mut archive = zip::ZipArchive::new(std::fs::File::open(&zip_path).map_err(err)?).map_err(err)?;
    let manifest: Manifest = match archive.by_name("manifest.json") {
        Ok(mut f) => {
            let mut text = String::new();
            std::io::Read::read_to_string(&mut f, &mut text).map_err(err)?;
            serde_json::from_str(&text).map_err(err)?
        }
        Err(_) => return Err("manifest.json не найден — это не архив переноса".into()),
    };
    let needs_dir = archive.file_names().flatten().any(|n| n.starts_with("files/") || n.starts_with("archive/"));
    let dest = if needs_dir {
        match rfd::FileDialog::new().set_title(&t_dir).set_parent(&window).pick_folder() {
            Some(d) => d,
            None => return Ok(None),
        }
    } else {
        data_dir()
    };

    let tmp_db = std::env::temp_dir().join(format!("raporty-import-{}.db", std::process::id()));
    let data = data_dir();
    for i in 0..archive.len() {
        let mut f = archive.by_index(i).map_err(err)?;
        if f.is_dir() {
            continue;
        }
        let Some(rel) = f.enclosed_name() else { continue }; // защита от путей вида ../
        let rel_s = rel.to_string_lossy().replace('\\', "/");
        let out = if rel_s == "data/tracker.db" {
            tmp_db.clone()
        } else if rel_s.starts_with("files/") || rel_s.starts_with("archive/") {
            dest.join(&rel)
        } else if rel_s.starts_with("data/emblem.") {
            data.join(rel.file_name().unwrap())
        } else {
            continue; // exe и manifest не нужны
        };
        if let Some(dir) = out.parent() {
            std::fs::create_dir_all(dir).map_err(err)?;
        }
        let mut w = std::fs::File::create(&out).map_err(|e| format!("{}: {e}", out.display()))?;
        std::io::copy(&mut f, &mut w).map_err(err)?;
    }
    if !tmp_db.is_file() {
        return Err("В архиве нет базы data/tracker.db".into());
    }

    let mut c = db.0.lock().map_err(err)?;
    // Резервная копия текущей базы и подмена файла базы.
    let live = db_path();
    if let Err(e) = check_bundle_db(&tmp_db) {
        let _ = std::fs::remove_file(&tmp_db);
        return Err(format!("{}: {e}", tr(&c, "База в архиве повреждена, данные программы не изменены", "База в архіві пошкоджена, дані програми не змінено")));
    }
    let mut backup = None;
    if live.is_file() {
        let b = data.join(format!("tracker-backup-{}.db", Local::now().format("%Y%m%d-%H%M%S")));
        c.execute("VACUUM INTO ?1", [b.to_string_lossy()]).map_err(err)?;
        backup = Some(b);
    }
    let swapped = swap_db(&mut c, &tmp_db, &live, backup.as_deref(), open_db);
    let _ = std::fs::remove_file(&tmp_db);
    if let Some(b) = &backup {
        let _ = scrub_copy(b, NO_PASS);
    }
    swapped?;

    for (id, rel) in &manifest.files {
        let p = dest.join(rel.replace('/', "\\"));
        c.execute("UPDATE files SET path=?1, orig_path=NULL WHERE id=?2", params![p.to_string_lossy(), id]).map_err(err)?;
    }
    for (rid, rel) in &manifest.archives {
        let p = dest.join(rel.replace('/', "\\"));
        c.execute("UPDATE reports SET archive_path=?1 WHERE id=?2", params![p.to_string_lossy(), rid]).map_err(err)?;
    }
    if !manifest.archives.is_empty() {
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('archive_dir', ?1)", [dest.join("archive").to_string_lossy()])
            .map_err(err)?;
    }
    let emblem = manifest.emblem.as_ref().and_then(|e| Path::new(e).file_name().map(|n| data.join(n))); // повреждённый manifest не роняет восстановление
    c.execute(
        "INSERT OR REPLACE INTO settings(key, value) VALUES ('emblem', ?1)",
        [emblem.filter(|e| e.is_file()).map(|e| e.to_string_lossy().to_string()).unwrap_or_default()],
    )
    .map_err(err)?;
    Ok(Some(json!({ "files": manifest.files.len(), "dest": dest.to_string_lossy(), "state": build_state(&c)? })))
}

// ---------- push-уведомления Windows ----------

const AUMID: &str = "Raporty.Tracker";

/// Регистрирует программу как источник уведомлений (раздел HKCU, права администратора не нужны).
fn register_aumid(icon: &Path, name: &str) {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    if let Ok((key, _)) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(format!(r"Software\Classes\AppUserModelId\{AUMID}")) {
        let _ = key.set_value("DisplayName", &name.to_string());
        let _ = key.set_value("IconUri", &icon.to_string_lossy().to_string());
    }
}

fn notify_icon(c: &Connection) -> PathBuf {
    let emblem = setting(c, "emblem");
    if emblem.to_lowercase().ends_with(".png") && Path::new(&emblem).is_file() {
        return PathBuf::from(emblem);
    }
    // WEBP/JPG уведомления Windows не показывают — один раз переводим в PNG
    if Path::new(&emblem).is_file() {
        let png = data_dir().join("emblem-icon.png");
        if png.is_file() || emblem_rgba(&emblem).is_some_and(|img| img.save(&png).is_ok()) {
            return png;
        }
    }
    let p = data_dir().join("app-icon-v2.png");
    if !p.is_file() {
        let _ = std::fs::write(&p, include_bytes!("../icons/icon.png"));
    }
    p
}

#[tauri::command]
fn notify(app: tauri::AppHandle, db: State<Db>, title: String, body: String) -> Res<()> {
    {
        let c = db.0.lock().map_err(err)?;
        register_aumid(&notify_icon(&c), "Рапорт-Контроль");
    }
    show_toast(&app, &title, &body)
}

fn show_toast(app: &tauri::AppHandle, title: &str, body: &str) -> Res<()> {
    use tauri_winrt_notification::{Duration, Sound, Toast};
    let handle = app.clone();
    Toast::new(AUMID)
        .title(title)
        .text1(body)
        .sound(Some(Sound::Default))
        .duration(Duration::Short)
        .on_activated(move |_| {
            show_main(&handle);
            Ok(())
        })
        .show()
        .map_err(err)
}

// ---------- поиск по содержимому файлов ----------

/// Индексация идёт в фоне; повторный запрос во время работы — ещё один проход после текущего.
static INDEXING: AtomicBool = AtomicBool::new(false);
static INDEX_AGAIN: AtomicBool = AtomicBool::new(false);

fn file_stamp(p: &Path) -> Option<(i64, i64)> {
    let m = std::fs::metadata(p).ok()?;
    let t = m.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?.as_secs() as i64;
    Some((t, m.len() as i64))
}

/// Достаёт текст из новых и изменённых файлов. Тяжёлая часть — без блокировки базы.
fn run_indexer(app: tauri::AppHandle) {
    if INDEXING.swap(true, Ordering::SeqCst) {
        INDEX_AGAIN.store(true, Ordering::SeqCst);
        return;
    }
    std::thread::spawn(move || loop {
        use tauri::Emitter;
        INDEX_AGAIN.store(false, Ordering::SeqCst);
        // сбой на одном файле не должен навсегда оставить отметку «идёт чтение»
        let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let db = app.state::<Db>();
            index_pass(&db.0, |done, total| {
                let _ = app.emit("index-progress", json!({ "done": done, "total": total }));
            });
        }));
        if !INDEX_AGAIN.load(Ordering::SeqCst) {
            INDEXING.store(false, Ordering::SeqCst);
            // запрос мог прийти между проверкой и сбросом флага
            if INDEX_AGAIN.swap(false, Ordering::SeqCst) && !INDEXING.swap(true, Ordering::SeqCst) {
                continue;
            }
            let _ = app.emit("index-done", ());
            break;
        }
    });
}

/// Один проход индексации: текст новых и изменённых файлов, удаление текста откреплённых.
fn index_pass(db: &DbLock, mut progress: impl FnMut(usize, usize)) {
    let (paths, known, use_ocr): (Vec<String>, HashMap<String, (i64, i64)>, bool) = {
        let Ok(c) = db.lock();
        let use_ocr = setting(&c, "ocr") != "0";
        let paths = c
            .prepare("SELECT DISTINCT path FROM files")
            .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().collect()))
            .unwrap_or_default();
        let known = c
            .prepare("SELECT path, mtime, size FROM file_text")
            .and_then(|mut st| st.query_map([], |r| Ok((r.get::<_, String>(0)?, (r.get(1)?, r.get(2)?)))).map(|rows| rows.flatten().collect()))
            .unwrap_or_default();
        (paths, known, use_ocr)
    };
    let mut seen = HashSet::new();
    let total = paths.len();
    let mut done = 0usize;
    for path in paths {
        let key = path.to_lowercase();
        if !seen.insert(key.clone()) {
            continue;
        }
        done += 1;
        let p = Path::new(&path);
        let Some((mtime, size)) = file_stamp(p) else { continue };
        if known.get(&key) == Some(&(mtime, size)) {
            continue;
        }
        let (mut status, mut text) = if size as u64 > textindex::MAX_FILE {
            ("big", String::new())
        } else {
            match textindex::extract(p) {
                textindex::Extracted::Text(t) => ("ok", t),
                textindex::Extracted::Empty => ("empty", String::new()),
                textindex::Extracted::Unsupported => ("unsupported", String::new()),
            }
        };
        // скан (PDF без текста, фото, картинка) — распознаём встроенным OCR Windows
        if use_ocr && status != "ok" && size < 60 * 1024 * 1024 {
            if let Some(t) = extra::ocr(p).filter(|t| t.chars().filter(|ch| ch.is_alphanumeric()).count() >= 3) {
                status = "ocr";
                text = t;
            }
        }
        let low = text.to_lowercase();
        { let Ok(c) = db.lock();
            let _ = c.execute(
                "INSERT OR REPLACE INTO file_text(path, mtime, size, status, text, low) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![key, mtime, size, status, text, low],
            );
        }
        progress(done, total);
    }
    // текст файлов, которые больше не прикреплены, не храним (lower() в SQLite не знает кириллицы — сравниваем в Rust)
    { let Ok(c) = db.lock();
        let keep: HashSet<String> = c
            .prepare("SELECT path FROM files")
            .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().map(|p| p.to_lowercase()).collect()))
            .unwrap_or_default();
        let stale: Vec<String> = c
            .prepare("SELECT path FROM file_text")
            .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().filter(|p| !keep.contains(p)).collect()))
            .unwrap_or_default();
        for p in stale {
            let _ = c.execute("DELETE FROM file_text WHERE path=?1", [p]);
        }
    }
}

/// Проверить новые и изменённые файлы (быстро, если всё уже прочитано).
#[tauri::command]
fn index_files(app: tauri::AppHandle) {
    run_indexer(app);
}

/// Поиск по тексту файлов: где встречается фраза и фрагмент вокруг неё.
#[tauri::command]
fn search_content(db: State<Db>, query: String) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    search_text(&c, &query)
}

fn search_text(c: &Connection, query: &str) -> Res<Value> {
    let q = query.trim().to_lowercase();
    let (indexed, no_text): (i64, i64) = c
        .query_row(
            "SELECT COUNT(*), COALESCE(SUM(status NOT IN ('ok', 'ocr')), 0) FROM file_text",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(err)?;
    let mut hits = Vec::new();
    if q.chars().count() >= 2 {
        let mut st = c
            .prepare("SELECT path, text, low, status FROM file_text WHERE status IN ('ok', 'ocr') AND instr(low, ?1) > 0")
            .map_err(err)?;
        let rows = st
            .query_map([&q], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, String>(3)?)))
            .map_err(err)?;
        let qn = q.chars().count();
        for (path, text, low, status) in rows.flatten() {
            let pos = low.find(&q).unwrap_or(0);
            let count = low.matches(&q).count();
            hits.push(json!({ "path": path, "count": count, "snippet": textindex::snippet(&text, &low, pos, qn), "ocr": status == "ocr" }));
        }
    }
    Ok(json!({ "hits": hits, "indexed": indexed, "no_text": no_text, "running": INDEXING.load(Ordering::SeqCst) }))
}

// ---------- трей и автозапуск ----------

/// Выход через меню трея (а не скрытие окна в трей).
static QUITTING: AtomicBool = AtomicBool::new(false);
const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const RUN_NAME: &str = "RaportKontrol";

fn show_main(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn tray_menu(app: &tauri::AppHandle, open: &str, check: &str, quit: &str) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{MenuBuilder, MenuItem};
    let open = MenuItem::with_id(app, "open", open, true, None::<&str>)?;
    let check = MenuItem::with_id(app, "check", check, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", quit, true, None::<&str>)?;
    MenuBuilder::new(app).item(&open).item(&check).separator().item(&quit).build()
}

fn setup_tray(app: &tauri::AppHandle, uk: bool) -> tauri::Result<()> {
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
    let menu = if uk {
        tray_menu(app, "Відкрити", "Перевірити строки", "Вийти")?
    } else {
        tray_menu(app, "Открыть", "Проверить сроки", "Выйти")?
    };
    let mut b = TrayIconBuilder::with_id("main")
        .tooltip("Рапорт-Контроль")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id().as_ref() {
            "open" => show_main(app),
            "check" => {
                use tauri::Emitter;
                let _ = app.emit("tray-check", ());
            }
            "quit" => {
                QUITTING.store(true, Ordering::SeqCst);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        b = b.icon(icon.clone());
    }
    b.build(app)?;
    Ok(())
}

/// Подсказка трея (сводка по срокам) и подписи меню на текущем языке.
#[tauri::command]
fn tray_update(app: tauri::AppHandle, tip: String, open: String, check: String, quit: String) -> Res<()> {
    if let Some(tray) = app.tray_by_id("main") {
        tray.set_tooltip(Some(&tip)).map_err(err)?;
        let menu = tray_menu(&app, &open, &check, &quit).map_err(err)?;
        tray.set_menu(Some(menu)).map_err(err)?;
    }
    Ok(())
}

/// Автозапуск с Windows: запись в HKCU\…\Run (права администратора не нужны).
/// `on = None` — только узнать текущее состояние.
#[tauri::command]
fn autostart(on: Option<bool>) -> Res<bool> {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE};
    use winreg::RegKey;
    let exe = std::env::current_exe().map_err(err)?;
    let cmd = format!("\"{}\" --tray", exe.display());
    let key = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey_with_flags(RUN_KEY, KEY_READ | KEY_SET_VALUE)
        .map_err(err)?;
    match on {
        Some(true) => key.set_value(RUN_NAME, &cmd).map_err(err)?,
        Some(false) => {
            let _ = key.delete_value(RUN_NAME);
        }
        None => {}
    }
    // включён, только если запись указывает на этот же exe
    Ok(key.get_value::<String, _>(RUN_NAME).is_ok_and(|v| v.eq_ignore_ascii_case(&cmd)))
}

/// Страница выпусков программы на GitHub (адрес зашит здесь, из интерфейса приходит только вызов).
#[tauri::command]
fn open_project_page() -> bool {
    Command::new("explorer").arg("https://github.com/EvhenKorolov/RaportKontrol/releases").creation_flags(CREATE_NO_WINDOW).spawn().is_ok()
}

#[tauri::command]
fn open_folder(path: String) -> bool {
    Path::new(&path).is_dir() && Command::new("explorer").arg(&path).spawn().is_ok()
}

/// Ярлыки в меню «Пуск» (и на рабочем столе): из них программу можно закрепить на панели задач.
/// Закрепить напрямую Windows не даёт — это делает только сам пользователь.
#[tauri::command]
fn create_shortcuts(db: State<Db>, desktop: bool) -> Res<()> {
    let _ = db;
    let name = "Рапорт-Контроль".to_string();
    let exe = std::env::current_exe().map_err(err)?;
    const SCRIPT: &str = "$ErrorActionPreference='Stop';$s=New-Object -ComObject WScript.Shell;\
        $dirs=@([Environment]::GetFolderPath('Programs'));if($env:RAP_DESK -eq '1'){$dirs+=[Environment]::GetFolderPath('Desktop')};\
        foreach($d in $dirs){$l=$s.CreateShortcut((Join-Path $d ($env:RAP_NAME+'.lnk')));$l.TargetPath=$env:RAP_EXE;\
        $l.WorkingDirectory=(Split-Path $env:RAP_EXE);$l.IconLocation=$env:RAP_EXE+',0';$l.Description=$env:RAP_NAME;$l.Save()}";
    let out = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", SCRIPT])
        .env("RAP_EXE", &exe)
        .env("RAP_NAME", &name)
        .env("RAP_DESK", if desktop { "1" } else { "0" })
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(err)?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
    }
}

#[tauri::command]
fn pick_archive_dir(window: WebviewWindow, db: State<Db>) -> Res<Value> {
    let title = tr(&*db.0.lock().map_err(err)?, "Папка для хранения пакетов", "Папка для зберігання пакетів");
    let picked = rfd::FileDialog::new().set_title(&title).set_parent(&window).pick_folder();
    let c = db.0.lock().map_err(err)?;
    if let Some(dir) = picked {
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('archive_dir', ?1)", [dir.to_string_lossy()])
            .map_err(err)?;
    }
    build_state(&c)
}

// ---------- эмблема ----------

/// Эмблема (PNG, JPG, WEBP, ICO) → квадратный значок 256×256 с прозрачными полями.
fn emblem_rgba(path: &str) -> Option<image::RgbaImage> {
    let img = image::open(path).ok()?.into_rgba8();
    let (w, h) = img.dimensions();
    let side = w.max(h);
    let mut sq = image::RgbaImage::new(side, side);
    image::imageops::overlay(&mut sq, &img, ((side - w) / 2) as i64, ((side - h) / 2) as i64);
    Some(image::imageops::resize(&sq, 256, 256, image::imageops::FilterType::Lanczos3))
}

fn emblem_icon(path: &str) -> Option<tauri::image::Image<'static>> {
    if path.is_empty() {
        return None;
    }
    let img = emblem_rgba(path)?;
    let (w, h) = img.dimensions();
    Some(tauri::image::Image::new_owned(img.into_raw(), w, h))
}

/// Значок окна (и кнопки на панели задач) и значок в трее: эмблема, а без неё — встроенный значок программы.
fn apply_icons(app: &tauri::AppHandle, emblem: &str) {
    let icon = emblem_icon(emblem).or_else(|| app.default_window_icon().cloned());
    let Some(icon) = icon else { return };
    if let Some(w) = app.get_webview_window("main") {
        set_window_icons(&w, badged(&icon));
    }
    if let Some(tray) = app.tray_by_id("main") {
        let _ = tray.set_icon(Some(icon));
    }
}

/// Значок окна с кружками по углам (если есть что показать).
fn badged(icon: &tauri::image::Image<'_>) -> tauri::image::Image<'static> {
    let counts = *badge::COUNTS.lock().unwrap();
    let plain = || tauri::image::Image::new_owned(icon.rgba().to_vec(), icon.width(), icon.height());
    if counts.iter().all(|&n| n == 0) {
        return plain();
    }
    let Some(base) = image::RgbaImage::from_raw(icon.width(), icon.height(), icon.rgba().to_vec()) else { return plain() };
    let img = badge::compose(&base, counts);
    let (w, h) = img.dimensions();
    tauri::image::Image::new_owned(img.into_raw(), w, h)
}

/// Числа для кружков на значке: просрочено, создано сегодня, ждут приказ, срок скоро.
#[tauri::command]
fn set_badges(app: tauri::AppHandle, db: State<Db>, counts: [u32; 4]) -> Res<()> {
    {
        let mut cur = badge::COUNTS.lock().map_err(err)?;
        if *cur == counts {
            return Ok(());
        }
        *cur = counts;
    }
    let emblem = setting(&*db.0.lock().map_err(err)?, "emblem");
    let icon = emblem_icon(&emblem).or_else(|| app.default_window_icon().cloned());
    if let (Some(icon), Some(w)) = (icon, app.get_webview_window("main")) {
        set_window_icons(&w, badged(&icon));
    }
    Ok(())
}

/// Маленький значок окна — через Tauri, большой (кнопка в панели задач) — напрямую через Windows,
/// и метка поверх значка: её Windows показывает и у закреплённой на панели программы.
fn set_window_icons(w: &WebviewWindow, icon: tauri::image::Image<'static>) {
    let counts = *badge::COUNTS.lock().unwrap();
    let _ = w.set_overlay_icon(badge::overlay(counts).map(|img| {
        let (iw, ih) = img.dimensions();
        tauri::image::Image::new_owned(img.into_raw(), iw, ih)
    }));
    if let (Ok(hwnd), Some(img)) = (w.hwnd(), image::RgbaImage::from_raw(icon.width(), icon.height(), icon.rgba().to_vec())) {
        badge::set_taskbar_icon(hwnd.0 as isize, &img);
    }
    let _ = w.set_icon(icon);
}

#[tauri::command]
fn pick_emblem(window: WebviewWindow, db: State<Db>) -> Res<Value> {
    let title = tr(&*db.0.lock().map_err(err)?, "Эмблема подразделения", "Емблема підрозділу");
    let picked = rfd::FileDialog::new()
        .set_title(&title)
        .add_filter("PNG / JPG / SVG", &["png", "jpg", "jpeg", "svg", "webp"])
        .set_parent(&window)
        .pick_file();
    let c = db.0.lock().map_err(err)?;
    if let Some(src) = picked {
        let ext = src.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_else(|| "png".into());
        let dir = data_dir();
        for old in ["png", "jpg", "jpeg", "svg", "webp"] {
            let _ = std::fs::remove_file(dir.join(format!("emblem.{old}")));
        }
        let dest = dir.join(format!("emblem.{ext}"));
        std::fs::copy(&src, &dest).map_err(err)?;
        let dest = dest.to_string_lossy().to_string();
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('emblem', ?1)", [&dest]).map_err(err)?;
        let _ = std::fs::remove_file(dir.join("emblem-icon.png"));
        apply_icons(window.app_handle(), &dest);
    }
    build_state(&c)
}

#[tauri::command]
fn clear_emblem(app: tauri::AppHandle, db: State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let path = setting(&c, "emblem");
    if !path.is_empty() {
        let _ = std::fs::remove_file(path);
    }
    let _ = std::fs::remove_file(data_dir().join("emblem-icon.png"));
    apply_icons(&app, "");
    c.execute("UPDATE settings SET value='' WHERE key='emblem'", []).map_err(err)?;
    build_state(&c)
}

/// Эмблема как data: URL, чтобы показать её в интерфейсе.
#[tauri::command]
fn get_emblem(db: State<Db>) -> Res<Option<String>> {
    use base64::Engine;
    let path = setting(&*db.0.lock().map_err(err)?, "emblem");
    if path.is_empty() {
        return Ok(None);
    }
    let Ok(bytes) = std::fs::read(&path) else { return Ok(None) };
    let mime = match Path::new(&path).extension().map(|e| e.to_string_lossy().to_lowercase()).as_deref() {
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("svg") => "image/svg+xml",
        Some("webp") => "image/webp",
        _ => "image/png",
    };
    Ok(Some(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes))))
}

/// Раз в день при запуске — копия базы в `dataackups	racker-ГГГГ-ММ-ДД.db`; хранятся последние 30.
fn daily_backup(c: &Connection) {
    let Some(dir) = db_path().parent().map(|d| d.join("backups")) else { return };
    backup_into(c, &dir);
}

fn backup_into(c: &Connection, dir: &Path) {
    if std::fs::create_dir_all(dir).is_err() {
        return;
    }
    let file = dir.join(format!("tracker-{}.db", Local::now().format("%Y-%m-%d")));
    if !file.exists() {
        // сначала во временный файл: прерванная копия не сойдёт за готовую; пароль календаря в неё не попадает
        let tmp = dir.join(format!("copying-{}.tmp", std::process::id()));
        let _ = std::fs::remove_file(&tmp);
        let made = c.execute("VACUUM INTO ?1", [tmp.to_string_lossy()]).is_ok() && scrub_copy(&tmp, NO_PASS).is_ok();
        if !made || std::fs::rename(&tmp, &file).is_err() {
            let _ = std::fs::remove_file(&tmp);
        }
    }
    let mut old: Vec<PathBuf> = std::fs::read_dir(dir)
        .map(|it| it.flatten().map(|e| e.path()).filter(|p| {
            p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("tracker-") && n.ends_with(".db"))
        }).collect())
        .unwrap_or_default();
    old.sort();
    let extra = old.len().saturating_sub(30);
    for p in &old[..extra] {
        let _ = std::fs::remove_file(p);
    }
}

fn main() {
    // запуск ИИ-помощником: без окна, обмен через stdin/stdout
    if std::env::args().nth(1).as_deref() == Some("--mcp") {
        std::process::exit(mcp::run());
    }
    // включение и выключение меток Проводника: отдельный запуск с правами администратора
    if std::env::args().nth(1).as_deref() == Some("--explorer-marks") {
        std::process::exit(explorer::elevated(&std::env::args().skip(2).collect::<Vec<_>>()));
    }
    // запуск после обновления: дождаться, пока закроется прежняя версия
    update::after_start();
    let conn = match open_db() {
        Ok(c) => c,
        Err(e) => {
            rfd::MessageDialog::new()
                .set_title("Рапорт-Контроль")
                .set_description(format!("Не удалось открыть базу данных {}:\n{e}", db_path().display()))
                .set_level(rfd::MessageLevel::Error)
                .show();
            return;
        }
    };
    daily_backup(&conn);
    // запуск пунктом меню Проводника «Открыть в Рапорт-Контроле»
    *explorer::PENDING_OPEN.lock().unwrap() = explorer::open_arg(&std::env::args().collect::<Vec<_>>());
    tauri::Builder::default()
        // повторный запуск не открывает второе окно, а показывает уже открытое
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            show_main(app);
            explorer::open_from_args(app, &args);
        }))
        .setup(|app| {
            let (emblem, uk) = {
                let db = app.state::<Db>();
                let c = db.0.lock().unwrap();
                (setting(&c, "emblem"), setting(&c, "lang") == "uk")
            };
            if let Err(e) = setup_tray(app.handle(), uk) {
                eprintln!("tray: {e}");
            }
            apply_icons(app.handle(), &emblem);
            run_indexer(app.handle().clone());
            update::watch(app.handle().clone());
            // метки Проводника включены — библиотека и значки этой версии на месте
            if explorer::registered().is_some() {
                std::thread::spawn(|| { let _ = explorer::deploy(); });
            }
            // Календарь: синхронизация при запуске и раз в 30 минут (напоминание о приказе переносится на новый день)
            {
                let h = app.handle().clone();
                std::thread::spawn(move || loop {
                    calsync::request_sync(h.clone());
                    std::thread::sleep(std::time::Duration::from_secs(1800));
                    // программа может работать в трее неделями — копия дня нужна и без перезапуска
                    let st = h.state::<Db>();
                    let Ok(c) = st.0.lock();
                    daily_backup(&c);
                });
            }
            // при автозапуске (--tray) окно остаётся скрытым, программа работает в трее
            if !std::env::args().any(|a| a == "--tray") {
                show_main(app.handle());
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if QUITTING.load(Ordering::SeqCst) || window.app_handle().tray_by_id("main").is_none() {
                    return;
                }
                let db = window.state::<Db>();
                let Ok(c) = db.0.lock();
                if setting(&c, "tray") == "0" {
                    return;
                }
                api.prevent_close();
                let _ = window.hide();
                // один раз подсказываем, где теперь программа
                if setting(&c, "tray_hinted") != "1" {
                    let _ = c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('tray_hinted', '1')", []);
                    register_aumid(&notify_icon(&c), "Рапорт-Контроль");
                    let t = tr(&c, "Рапорт-Контроль работает в трее", "Рапорт-Контроль працює у треї");
                    let b = tr(&c, "Напоминания о сроках будут приходить и дальше. Открыть — значок у часов; выйти — правый щелчок → «Выйти».",
                        "Нагадування про строки й надалі приходитимуть. Відкрити — значок біля годинника; вийти — правий клік → «Вийти».");
                    let _ = show_toast(window.app_handle(), &t, &b);
                }
            }
        })
        .manage(Db(DbLock::new(conn)))
        .invoke_handler(tauri::generate_handler![
            get_state,
            save_report,
            delete_report,
            set_received,
            set_order_date,
            create_shortcuts,
            set_service_note,
            save_settings,
            pick_files,
            attach_paths,
            remove_file,
            relink_file,
            open_file,
            show_in_folder,
            export_report,
            pack_report,
            open_folder,
            open_project_page,
            pick_archive_dir,
            pick_emblem,
            clear_emblem,
            get_emblem,
            unpack_report,
            export_bundle,
            import_bundle,
            notify,
            tray_update,
            autostart,
            index_files,
            search_content,
            extra::get_history,
            extra::restore_trash,
            extra::purge_trash,
            extra::save_service_dir,
            extra::set_sent_date,
            extra::bulk_received,
            extra::bulk_delete,
            extra::import_excel_read,
            extra::import_reports,
            extra::save_doc,
            extra::set_service_due,
            extra::log_reminders,
            extra::get_reminders,
            extra::delete_reminder,
            extra::backup_package,
            tools::backup_db,
            tools::backup_info,
            tools::pick_tool_dir,
            tools::watch_dir_scan,
            explorer::explorer_status,
            explorer::explorer_install,
            explorer::explorer_remove,
            explorer::explorer_restart,
            explorer::explorer_folders,
            explorer::explorer_take_open,
            update::update_check,
            update::update_current,
            update::update_install,
            tools::attach_sheets,
            auto::pick_doc_file,
            auto::doc_text,
            auto::scan_report_folder,
            auto::save_auto_report,
            weapons::weapons_run,
            weapons::weapons_status,
            mcp::data_version,
            mcp::mcp_config,
            tools::widget_detect,
            tools::widget_write,
            extra::backup_all_packages,
            extra::pick_cloud_dir,
            calsync::cal_sync,
            set_badges,
            calsync::cal_all_history,
            caldav::ical_connect,
            caldav::ical_disconnect,
            caldav::ical_open_apple,
        ])
        .run(tauri::generate_context!())
        .expect("не удалось запустить приложение");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        for col in ["reports ADD COLUMN archive_path TEXT", "files ADD COLUMN orig_path TEXT", "files ADD COLUMN kind TEXT NOT NULL DEFAULT ''", "reports ADD COLUMN order_date TEXT", "reports ADD COLUMN packed_at TEXT"] {
            c.execute_batch(&format!("ALTER TABLE {col}")).unwrap();
        }
        extra::migrate(&c).unwrap();
        c
    }

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("raporty-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn daily_copy_has_no_calendar_password() {
        let d = tmp("daily");
        let c = db();
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('ical_pass', 'sekret-sekret')", []).unwrap();
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('unit_name', 'abc')", []).unwrap();
        backup_into(&c, &d);
        let files: Vec<PathBuf> = std::fs::read_dir(&d).unwrap().flatten().map(|e| e.path()).collect();
        assert_eq!(files.len(), 1, "{files:?}");
        let bytes = std::fs::read(&files[0]).unwrap();
        assert!(!bytes.windows(13).any(|w| w == b"sekret-sekret"));
        assert_eq!(setting(&Connection::open(&files[0]).unwrap(), "unit_name"), "abc");
        assert_eq!(setting(&c, "ical_pass"), "sekret-sekret");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn unpack_keeps_edited_copy() {
        let d = tmp("unpack");
        let (src, pack) = (d.join("src"), d.join("pack"));
        std::fs::create_dir_all(&src).unwrap();
        std::fs::create_dir_all(&pack).unwrap();
        let c = db();
        c.execute("INSERT INTO reports(id, number, title, sent_date, note, archive_path, created_at) VALUES (1, '1', '', '2026-12-01', '', ?1, '2026-12-01')", [pack.to_string_lossy()]).unwrap();
        for (i, (name, text)) in [("a.txt", "old"), ("b.txt", "edited")].iter().enumerate() {
            std::fs::write(src.join(name), "old").unwrap();
            std::fs::write(pack.join(name), text).unwrap();
            c.execute("INSERT INTO files(id, report_id, path, orig_path, added_at) VALUES (?1, 1, ?2, ?3, '2026-12-01')", params![i as i64 + 1, pack.join(name).to_string_lossy(), src.join(name).to_string_lossy()]).unwrap();
        }
        assert_eq!(unpack_core(&c, 1).unwrap(), (1, 1));
        let path = |id: i64| PathBuf::from(c.query_row("SELECT path FROM files WHERE id=?1", [id], |r| r.get::<_, String>(0)).unwrap());
        assert_eq!(path(1), src.join("a.txt"));
        assert!(!pack.join("a.txt").exists());
        // правленая копия осталась, и рапорт ведёт на неё
        assert_eq!(path(2), pack.join("b.txt"));
        assert_eq!(std::fs::read_to_string(path(2)).unwrap(), "edited");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn broken_import_keeps_current_base() {
        let d = tmp("import");
        let (live, backup, bad, good) = (d.join("live.db"), d.join("b.db"), d.join("bad.db"), d.join("good.db"));
        let c0 = db();
        c0.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('unit_name', 'mine')", []).unwrap();
        for p in [&live, &backup, &good] {
            c0.execute("VACUUM INTO ?1", [p.to_string_lossy()]).unwrap();
        }
        std::fs::write(&bad, b"this is not a database at all, just some text").unwrap();
        assert!(check_bundle_db(&bad).is_err());
        assert!(check_bundle_db(&good).is_ok());
        let open = || { let c = Connection::open(&live)?; c.query_row("SELECT COUNT(*) FROM reports", [], |r| r.get::<_, i64>(0))?; Ok(c) };
        let mut c = open().unwrap();
        // база не открылась или файла нет — работает прежняя
        assert!(swap_db(&mut c, &bad, &live, Some(&backup), open).is_err());
        assert_eq!(setting(&c, "unit_name"), "mine");
        assert!(swap_db(&mut c, &d.join("none.db"), &live, Some(&backup), open).is_err());
        assert_eq!(setting(&c, "unit_name"), "mine");
        assert!(swap_db(&mut c, &good, &live, Some(&backup), open).is_ok());
        drop(c);
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn workdays_skip_weekends() {
        // пятница 2026-12-04 + 1 рабочий день = понедельник, то есть 3 календарных
        assert_eq!(workdays_span("2026-12-04", 1, &Holidays::default()), 3);
        // понедельник + 5 рабочих = следующий понедельник
        assert_eq!(workdays_span("2026-12-07", 5, &Holidays::default()), 7);
        assert_eq!(workdays_span("2026-12-07", 10, &Holidays::default()), 14);
        assert_eq!(workdays_span("2026-12-07", 0, &Holidays::default()), 0);
        // нерабочие дни: разовый 08.12.2026 и ежегодный 09.12 пропускаются
        let h = Holidays::parse("08.12.2026, 09.12; 2026-12-10");
        assert_eq!(workdays_span("2026-12-07", 1, &h), 4);
        assert!(h.has(NaiveDate::from_ymd_opt(2030, 12, 9).unwrap()));
    }

    #[test]
    fn pack_folder_named_by_report_date_and_services() {
        let s = |v: &[&str]| v.iter().map(|x| x.to_string()).collect::<Vec<_>>();
        assert_eq!(pack_folder_name("22.08.25", "", "2026-12-01", &s(&["ЗББ", "РЕЧОВА", "МЕДИЧНА"])), "22.08.25 (ЗББ, РЕЧОВА, МЕДИЧНА)");
        assert_eq!(pack_folder_name("Рапорт_СПИСАННЯ_22.08.2024_1_АЕМР", "", "2026-12-01", &s(&["ІС"])), "22.08.24 (ІС)");
        assert_eq!(pack_folder_name("5", "списання 3.7.2025", "2026-12-01", &s(&[])), "03.07.25");
        assert_eq!(pack_folder_name("17", "", "2026-12-07", &s(&["РХБЗ"])), "07.12.26 (РХБЗ)");
        assert_eq!(pack_folder_name("№ 18/10/2025", "", "2026-12-07", &s(&["А/Б"])), "18.10.25 (А-Б)");
    }

    #[test]
    fn same_number_reports_get_their_own_index() {
        let c = db();
        for n in ["Рапорт_СПИСАННЯ_28.04.23", "інший", " рапорт_списання_28.04.23 "] {
            c.execute("INSERT INTO reports(number, title, sent_date, note, created_at) VALUES (?1, '', '2026-12-07', '', '')", [n]).unwrap();
        }
        assert_eq!(dup_index(&c, 1, "Рапорт_СПИСАННЯ_28.04.23"), (1, 2));
        assert_eq!(dup_index(&c, 3, " рапорт_списання_28.04.23 "), (2, 2));
        assert_eq!(dup_index(&c, 2, "інший"), (1, 1));
    }

    #[test]
    fn file_attached_to_two_reports_is_shared() {
        let c = db();
        for _ in 0..2 {
            c.execute("INSERT INTO reports(number, title, sent_date, note, created_at) VALUES ('X', '', '2026-12-07', '', '')", []).unwrap();
        }
        c.execute("INSERT INTO services(report_id, name, position) VALUES (2, 'ЗББ', 0)", []).unwrap();
        c.execute("INSERT INTO files(report_id, path, added_at) VALUES (1, 'C:/a/Рапорт.docx', '')", []).unwrap();
        c.execute("INSERT INTO files(service_id, path, added_at) VALUES (1, 'c:/a/рапорт.docx', '')", []).unwrap();
        c.execute("INSERT INTO files(report_id, path, added_at) VALUES (1, 'C:/b/Рапорт.docx', '')", []).unwrap();
        let s = shared_paths(&c).unwrap();
        assert!(s.contains("c:/a/рапорт.docx"));
        assert!(!s.contains("c:/b/рапорт.docx"));
    }

    #[test]
    fn index_and_search_real_documents() {
        // TEXT_DIR — папка с test.docx, test.pdf и т. п. (см. textindex::real_files); без неё тест пропускается
        let Ok(dir) = std::env::var("TEXT_DIR") else { return };
        let c = db();
        c.execute("INSERT INTO reports(number, title, sent_date, note, created_at) VALUES ('1', '', '2026-12-07', '', '')", []).unwrap();
        for e in std::fs::read_dir(&dir).unwrap().flatten() {
            c.execute("INSERT INTO files(report_id, path, added_at) VALUES (1, ?1, '')", [e.path().to_string_lossy()]).unwrap();
        }
        let m = DbLock::new(c);
        let mut calls = 0;
        index_pass(&m, |_, _| calls += 1);
        assert!(calls > 0);
        let c = m.lock().unwrap();
        let res = search_text(&c, "накладної 4471").unwrap();
        let hits = res["hits"].as_array().unwrap();
        for h in hits {
            println!("{} :: {}", h["path"], h["snippet"]);
        }
        assert!(hits.len() >= 5, "found in {} files", hits.len());
        // повторный проход ничего не перечитывает
        drop(c);
        let mut again = 0;
        index_pass(&m, |_, _| again += 1);
        assert_eq!(again, 0);
    }
}
