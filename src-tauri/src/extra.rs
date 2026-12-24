//! Корзина, журнал изменений, справочник служб (свой норматив, ответственный, телефон),
//! метки, перенос даты, массовые действия, импорт из Excel, распознавание сканов (OCR), сохранение в Word.

use crate::*;
use rusqlite::types::{Value as SqlValue, ValueRef};
use rusqlite::ToSql;

pub const SCHEMA2: &str = "
CREATE TABLE IF NOT EXISTS history (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    at        TEXT NOT NULL,
    user      TEXT NOT NULL DEFAULT '',
    report_id INTEGER,
    label     TEXT NOT NULL DEFAULT '',
    action    TEXT NOT NULL,
    detail    TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS ix_history_report ON history(report_id);
-- удалённые рапорты и файлы: снимок строк базы в JSON, хранится 30 дней
CREATE TABLE IF NOT EXISTS trash (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    kind       TEXT NOT NULL,
    label      TEXT NOT NULL,
    report_id  INTEGER,
    data       TEXT NOT NULL,
    deleted_at TEXT NOT NULL
);
-- справочник служб: ключ — название в верхнем регистре
CREATE TABLE IF NOT EXISTS service_dir (
    key       TEXT PRIMARY KEY,
    name      TEXT NOT NULL,
    norm_days INTEGER,
    person    TEXT NOT NULL DEFAULT '',
    phone     TEXT NOT NULL DEFAULT '',
    note      TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO settings(key, value) VALUES ('ocr', '1');
INSERT OR IGNORE INTO settings(key, value) VALUES ('theme', 'dark');
INSERT OR IGNORE INTO settings(key, value) VALUES ('weekly', '1');
INSERT OR IGNORE INTO settings(key, value) VALUES ('cloud_dir', '');
INSERT OR IGNORE INTO settings(key, value) VALUES ('cloud_auto', '0');
";

pub const TRASH_DAYS: i64 = 30;

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(SCHEMA2)?;
    let has_tags: bool = c
        .prepare("SELECT 1 FROM pragma_table_info('reports') WHERE name = 'tags'")?
        .exists([])?;
    if !has_tags {
        c.execute_batch("ALTER TABLE reports ADD COLUMN tags TEXT NOT NULL DEFAULT ''")?;
    }
    // продлённый срок службы (своя дата вместо норматива) и его причина
    let has_due: bool = c
        .prepare("SELECT 1 FROM pragma_table_info('services') WHERE name = 'due_date'")?
        .exists([])?;
    if !has_due {
        c.execute_batch(
            "ALTER TABLE services ADD COLUMN due_date TEXT;
             ALTER TABLE services ADD COLUMN due_reason TEXT NOT NULL DEFAULT '';",
        )?;
    }
    // копия пакета в облачной папке (OneDrive): куда и когда
    let has_cloud: bool = c
        .prepare("SELECT 1 FROM pragma_table_info('reports') WHERE name = 'cloud_at'")?
        .exists([])?;
    if !has_cloud {
        c.execute_batch("ALTER TABLE reports ADD COLUMN cloud_at TEXT; ALTER TABLE reports ADD COLUMN cloud_path TEXT;")?;
    }
    // журнал напоминаний службам: когда и как напомнили
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS reminders (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
            at         TEXT NOT NULL,
            note       TEXT NOT NULL DEFAULT '',
            user       TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS reminders_svc ON reminders(service_id);",
    )?;
    let cutoff = (Local::now() - chrono::Duration::days(TRASH_DAYS)).format("%Y-%m-%dT%H:%M:%S").to_string();
    c.execute("DELETE FROM trash WHERE deleted_at < ?1", [cutoff])?;
    Ok(())
}

pub fn svc_key(name: &str) -> String {
    name.trim().to_uppercase()
}

/// Метки рапорта: хранятся строками через перевод строки.
pub fn split_tags(s: &str) -> Vec<String> {
    s.split(['\n', ',']).map(|t| t.trim().to_string()).filter(|t| !t.is_empty()).collect()
}
pub fn join_tags(tags: &[String]) -> String {
    let mut seen = HashSet::new();
    tags.iter()
        .map(|t| t.trim().trim_start_matches('#').trim().to_string())
        .filter(|t| !t.is_empty() && seen.insert(t.to_lowercase()))
        .collect::<Vec<_>>()
        .join("\n")
}

// ---------- журнал изменений ----------

/// Процесс запущен ИИ-помощником (--mcp) — в журнале его правки помечаются.
pub static AGENT: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

pub fn user() -> String {
    let name = crate::platform::user_name();
    if AGENT.load(std::sync::atomic::Ordering::Relaxed) { format!("{name} · AI") } else { name }
}

/// Название рапорта для журнала и корзины: номер или «от дд.мм.гггг».
pub fn report_label(c: &Connection, id: i64) -> String {
    c.query_row("SELECT number, sent_date FROM reports WHERE id=?1", [id], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map(|(n, d)| if n.trim().is_empty() { format!("{} {}", tr(c, "от", "від"), fmt_date(&d)) } else { n })
        .unwrap_or_default()
}

pub fn log(c: &Connection, report_id: Option<i64>, action: &str, detail: &str) {
    let label = report_id.map(|id| report_label(c, id)).unwrap_or_default();
    let _ = c.execute(
        "INSERT INTO history(at, user, report_id, label, action, detail) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![now(), user(), report_id, label, action, detail],
    );
}

/// Рапорт и название службы по id службы.
pub fn service_owner(c: &Connection, service_id: i64) -> Option<(i64, String)> {
    c.query_row("SELECT report_id, name FROM services WHERE id=?1", [service_id], |r| Ok((r.get(0)?, r.get(1)?))).ok()
}

pub fn date_or_dash(d: Option<&str>) -> String {
    d.filter(|d| !d.is_empty()).map(fmt_date).unwrap_or_else(|| "—".into())
}

#[tauri::command]
pub fn get_history(db: State<Db>, report_id: Option<i64>, limit: Option<i64>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    history_list(&c, report_id, limit.unwrap_or(300))
}

pub fn history_list(c: &Connection, report_id: Option<i64>, limit: i64) -> Res<Value> {
    let mut st = c
        .prepare(
            "SELECT at, user, report_id, label, action, detail FROM history
             WHERE ?1 IS NULL OR report_id = ?1 ORDER BY id DESC LIMIT ?2",
        )
        .map_err(err)?;
    let rows = st
        .query_map(params![report_id, limit], |r| {
            Ok(json!({
                "at": r.get::<_, String>(0)?, "user": r.get::<_, String>(1)?, "report_id": r.get::<_, Option<i64>>(2)?,
                "label": r.get::<_, String>(3)?, "action": r.get::<_, String>(4)?, "detail": r.get::<_, String>(5)?,
            }))
        })
        .map_err(err)?;
    Ok(Value::Array(rows.flatten().collect()))
}

// ---------- корзина ----------

fn rows_json(c: &Connection, sql: &str, p: &[&dyn ToSql]) -> Res<Vec<Value>> {
    let mut st = c.prepare(sql).map_err(err)?;
    let cols: Vec<String> = st.column_names().iter().map(|s| s.to_string()).collect();
    let rows = st
        .query_map(p, |r| {
            let mut m = Map::new();
            for (i, name) in cols.iter().enumerate() {
                let v = match r.get_ref(i)? {
                    ValueRef::Null => Value::Null,
                    ValueRef::Integer(n) => json!(n),
                    ValueRef::Real(f) => json!(f),
                    ValueRef::Text(t) => Value::String(String::from_utf8_lossy(t).to_string()),
                    ValueRef::Blob(_) => Value::Null,
                };
                m.insert(name.clone(), v);
            }
            Ok(Value::Object(m))
        })
        .map_err(err)?;
    rows.collect::<Result<_, _>>().map_err(err)
}

/// Вставка строки из снимка; без `id`, если такой id уже занят.
fn insert_row(c: &Connection, table: &str, row: &Value, keep_id: bool) -> Res<i64> {
    let Some(obj) = row.as_object() else { return Err("bad snapshot".into()) };
    let known: HashSet<String> = rows_json(c, &format!("SELECT name FROM pragma_table_info('{table}')"), &[])?
        .into_iter()
        .filter_map(|v| v["name"].as_str().map(String::from))
        .collect();
    let mut cols = Vec::new();
    let mut vals: Vec<SqlValue> = Vec::new();
    for (k, v) in obj {
        if !known.contains(k) || (k == "id" && !keep_id) {
            continue;
        }
        cols.push(format!("\"{k}\""));
        vals.push(match v {
            Value::Null => SqlValue::Null,
            Value::Number(n) if n.is_i64() => SqlValue::Integer(n.as_i64().unwrap_or(0)),
            Value::Number(n) => SqlValue::Real(n.as_f64().unwrap_or(0.0)),
            Value::String(s) => SqlValue::Text(s.clone()),
            other => SqlValue::Text(other.to_string()),
        });
    }
    let marks = (1..=vals.len()).map(|i| format!("?{i}")).collect::<Vec<_>>().join(", ");
    c.execute(
        &format!("INSERT INTO {table}({}) VALUES ({marks})", cols.join(", ")),
        rusqlite::params_from_iter(vals.iter()),
    )
    .map_err(err)?;
    Ok(c.last_insert_rowid())
}

/// Рапорт в корзину: снимок рапорта, служб и файлов, затем удаление.
pub fn trash_report(c: &Connection, id: i64) -> Res<()> {
    let report = rows_json(c, "SELECT * FROM reports WHERE id=?1", &[&id])?;
    let Some(report) = report.into_iter().next() else { return Ok(()) };
    let services = rows_json(c, "SELECT * FROM services WHERE report_id=?1", &[&id])?;
    let files = rows_json(
        c,
        "SELECT * FROM files WHERE report_id=?1 OR service_id IN (SELECT id FROM services WHERE report_id=?1)",
        &[&id],
    )?;
    let reminders = rows_json(
        c,
        "SELECT * FROM reminders WHERE service_id IN (SELECT id FROM services WHERE report_id=?1)",
        &[&id],
    )?;
    let label = report_label(c, id);
    let data = json!({ "report": report, "services": services, "files": files, "reminders": reminders });
    c.execute(
        "INSERT INTO trash(kind, label, report_id, data, deleted_at) VALUES ('report', ?1, ?2, ?3, ?4)",
        params![label, id, data.to_string(), now()],
    )
    .map_err(err)?;
    log(c, Some(id), "delete", "");
    c.execute("DELETE FROM reports WHERE id=?1", [id]).map_err(err)?;
    Ok(())
}

/// Файл в корзину (открепление).
pub fn trash_file(c: &Connection, file_id: i64) -> Res<()> {
    let rows = rows_json(c, "SELECT * FROM files WHERE id=?1", &[&file_id])?;
    let Some(row) = rows.into_iter().next() else { return Ok(()) };
    let path = row["path"].as_str().unwrap_or("").to_string();
    let name = Path::new(&path).file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let (rid, what) = match (row["service_id"].as_i64(), row["report_id"].as_i64()) {
        (Some(sid), _) => service_owner(c, sid).map(|(r, n)| (Some(r), n)).unwrap_or((None, String::new())),
        (None, Some(r)) => (Some(r), if row["kind"] == "order" { tr(c, "приказ", "наказ") } else { tr(c, "рапорт", "рапорт") }),
        _ => (None, String::new()),
    };
    c.execute(
        "INSERT INTO trash(kind, label, report_id, data, deleted_at) VALUES ('file', ?1, ?2, ?3, ?4)",
        params![name, rid, json!({ "file": row, "what": what }).to_string(), now()],
    )
    .map_err(err)?;
    log(c, rid, "unlink", &format!("{what}: {name}"));
    c.execute("DELETE FROM files WHERE id=?1", [file_id]).map_err(err)?;
    Ok(())
}

pub fn trash_list(c: &Connection) -> Res<Value> {
    let mut st = c
        .prepare("SELECT id, kind, label, report_id, data, deleted_at FROM trash ORDER BY id DESC")
        .map_err(err)?;
    let rows = st
        .query_map([], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, Option<i64>>(3)?, r.get::<_, String>(4)?, r.get::<_, String>(5)?))
        })
        .map_err(err)?;
    let mut out = Vec::new();
    for (id, kind, label, rid, data, at) in rows.flatten() {
        let d: Value = serde_json::from_str(&data).unwrap_or(Value::Null);
        let (sent, info) = if kind == "report" {
            let svcs: Vec<&str> = d["services"].as_array().map(|a| a.iter().filter_map(|s| s["name"].as_str()).collect()).unwrap_or_default();
            let files = d["files"].as_array().map_or(0, |a| a.len());
            (d["report"]["sent_date"].as_str().unwrap_or("").to_string(), json!({ "services": svcs, "files": files, "title": d["report"]["title"] }))
        } else {
            (String::new(), json!({ "what": d["what"], "path": d["file"]["path"] }))
        };
        // сколько дней осталось до окончательного удаления
        let left = NaiveDate::parse_from_str(at.get(..10).unwrap_or(""), "%Y-%m-%d")
            .map(|day| TRASH_DAYS - (Local::now().date_naive() - day).num_days())
            .unwrap_or(TRASH_DAYS);
        out.push(json!({ "id": id, "kind": kind, "label": label, "report_id": rid, "sent_date": sent, "deleted_at": at, "days_left": left.max(0), "info": info }));
    }
    Ok(Value::Array(out))
}

#[tauri::command]
pub fn restore_trash(db: State<Db>, trash_id: i64) -> Res<Value> {
    let mut c = db.0.lock().map_err(err)?;
    restore(&mut c, trash_id)?;
    build_state(&c)
}

pub fn restore(c: &mut Connection, trash_id: i64) -> Res<()> {
    let (kind, data): (String, String) = c
        .query_row("SELECT kind, data FROM trash WHERE id=?1", [trash_id], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(err)?;
    let d: Value = serde_json::from_str(&data).map_err(err)?;
    let tx = c.transaction().map_err(err)?;
    if kind == "report" {
        let rid = d["report"]["id"].as_i64().unwrap_or(0);
        let busy: bool = tx.prepare("SELECT 1 FROM reports WHERE id=?1").map_err(err)?.exists([rid]).map_err(err)?;
        // id свободен (AUTOINCREMENT не выдаёт удалённые id повторно) — восстанавливаем как было
        let new_rid = insert_row(&tx, "reports", &d["report"], !busy)?;
        let mut svc_map = HashMap::new();
        for s in d["services"].as_array().into_iter().flatten() {
            let mut s = s.clone();
            s["report_id"] = json!(new_rid);
            let old = s["id"].as_i64().unwrap_or(0);
            let busy: bool = tx.prepare("SELECT 1 FROM services WHERE id=?1").map_err(err)?.exists([old]).map_err(err)?;
            svc_map.insert(old, insert_row(&tx, "services", &s, !busy)?);
        }
        for f in d["files"].as_array().into_iter().flatten() {
            let mut f = f.clone();
            if let Some(sid) = f["service_id"].as_i64() {
                f["service_id"] = json!(svc_map.get(&sid).copied().unwrap_or(sid));
            }
            if f["report_id"].as_i64().is_some() {
                f["report_id"] = json!(new_rid);
            }
            let busy: bool = tx.prepare("SELECT 1 FROM files WHERE id=?1").map_err(err)?.exists([f["id"].as_i64().unwrap_or(0)]).map_err(err)?;
            insert_row(&tx, "files", &f, !busy)?;
        }
        for m in d["reminders"].as_array().into_iter().flatten() {
            let mut m = m.clone();
            let sid = m["service_id"].as_i64().unwrap_or(0);
            m["service_id"] = json!(svc_map.get(&sid).copied().unwrap_or(sid));
            insert_row(&tx, "reminders", &m, false)?;
        }
        log(&tx, Some(new_rid), "restore", "");
    } else {
        let f = &d["file"];
        let owner_ok = match (f["service_id"].as_i64(), f["report_id"].as_i64()) {
            (Some(sid), _) => tx.prepare("SELECT 1 FROM services WHERE id=?1").map_err(err)?.exists([sid]).map_err(err)?,
            (None, Some(rid)) => tx.prepare("SELECT 1 FROM reports WHERE id=?1").map_err(err)?.exists([rid]).map_err(err)?,
            _ => false,
        };
        if !owner_ok {
            return Err(tr(&tx, "Рапорт этого файла удалён — сначала восстановите рапорт", "Рапорт цього файлу видалено — спершу відновіть рапорт"));
        }
        let busy: bool = tx.prepare("SELECT 1 FROM files WHERE id=?1").map_err(err)?.exists([f["id"].as_i64().unwrap_or(0)]).map_err(err)?;
        insert_row(&tx, "files", f, !busy)?;
        let rid = match f["service_id"].as_i64() {
            Some(sid) => service_owner(&tx, sid).map(|x| x.0),
            None => f["report_id"].as_i64(),
        };
        let name = Path::new(f["path"].as_str().unwrap_or("")).file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        log(&tx, rid, "restore_file", &name);
    }
    tx.execute("DELETE FROM trash WHERE id=?1", [trash_id]).map_err(err)?;
    tx.commit().map_err(err)
}

/// Удалить из корзины навсегда: одну запись или (без id) всё.
#[tauri::command]
pub fn purge_trash(db: State<Db>, trash_id: Option<i64>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    match trash_id {
        Some(id) => c.execute("DELETE FROM trash WHERE id=?1", [id]),
        None => c.execute("DELETE FROM trash", []),
    }
    .map_err(err)?;
    build_state(&c)
}

// ---------- справочник служб ----------

pub fn dir_norms(c: &Connection) -> HashMap<String, i64> {
    c.prepare("SELECT key, norm_days FROM service_dir WHERE norm_days IS NOT NULL")
        .and_then(|mut st| st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))).map(|rows| rows.flatten().collect()))
        .unwrap_or_default()
}

pub fn service_dir(c: &Connection) -> Res<Value> {
    Ok(Value::Array(rows_json(c, "SELECT key, name, norm_days, person, phone, note FROM service_dir ORDER BY name", &[])?))
}

#[derive(Deserialize)]
pub struct ServiceDirIn {
    name: String,
    norm_days: Option<i64>,
    #[serde(default)]
    person: String,
    #[serde(default)]
    phone: String,
    #[serde(default)]
    note: String,
}

#[tauri::command]
pub fn save_service_dir(db: State<Db>, entry: ServiceDirIn) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    save_dir(&c, &entry)?;
    build_state(&c)
}

pub fn save_dir(c: &Connection, e: &ServiceDirIn) -> Res<()> {
    let key = svc_key(&e.name);
    if key.is_empty() {
        return Ok(());
    }
    let (person, phone, note) = (e.person.trim(), e.phone.trim(), e.note.trim());
    if e.norm_days.is_none() && person.is_empty() && phone.is_empty() && note.is_empty() {
        c.execute("DELETE FROM service_dir WHERE key=?1", [key]).map_err(err)?;
    } else {
        c.execute(
            "INSERT OR REPLACE INTO service_dir(key, name, norm_days, person, phone, note) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![key, e.name.trim(), e.norm_days.filter(|n| *n >= 0), person, phone, note],
        )
        .map_err(err)?;
    }
    Ok(())
}

// ---------- перенос даты и массовые действия ----------

#[tauri::command]
pub fn set_sent_date(db: State<Db>, report_id: i64, date: String) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    if NaiveDate::parse_from_str(&date, "%Y-%m-%d").is_err() {
        return Err("bad date".into());
    }
    let old: String = c.query_row("SELECT sent_date FROM reports WHERE id=?1", [report_id], |r| r.get(0)).map_err(err)?;
    if old != date {
        c.execute("UPDATE reports SET sent_date=?1 WHERE id=?2", params![date, report_id]).map_err(err)?;
        log(&c, Some(report_id), "move_date", &format!("{} → {}", fmt_date(&old), fmt_date(&date)));
    }
    build_state(&c)
}

// ---------- копия пакетов в OneDrive ----------

/// Папка OneDrive текущего пользователя (личный или рабочий), если он установлен.
pub fn onedrive_root() -> Option<String> {
    crate::platform::onedrive_root()
}

/// Когда и куда последний раз копировался пакет: id рапорта → (время, путь).
pub fn cloud_stamps(c: &Connection) -> HashMap<i64, (String, String)> {
    let mut out = HashMap::new();
    if let Ok(mut st) = c.prepare("SELECT id, cloud_at, COALESCE(cloud_path, '') FROM reports WHERE cloud_at IS NOT NULL") {
        if let Ok(rows) = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))) {
            for (id, at, p) in rows.flatten() {
                out.insert(id, (at, p));
            }
        }
    }
    out
}

fn copy_dir(src: &Path, dst: &Path) -> std::io::Result<usize> {
    std::fs::create_dir_all(dst)?;
    let mut n = 0;
    for e in std::fs::read_dir(src)? {
        let e = e?;
        let to = dst.join(e.file_name());
        if e.file_type()?.is_dir() {
            n += copy_dir(&e.path(), &to)?;
        } else {
            std::fs::copy(e.path(), &to)?;
            n += 1;
        }
    }
    Ok(n)
}

fn norm_path(p: &Path) -> String {
    std::fs::canonicalize(p).unwrap_or_else(|_| p.to_path_buf()).to_string_lossy().to_lowercase().trim_end_matches(['\\', '/']).to_string()
}

/// Скопировать собранный пакет рапорта в облачную папку. Копия заменяется целиком,
/// чтобы в облаке не оставались файлы, убранные из пакета. Возвращает (путь копии, число файлов).
/// Папка для копии пакета. Занятую папку заменяем, только если это прежняя копия этого же рапорта:
/// у двух рапортов с одинаковыми датой и службами имена пакетов совпадают.
fn cloud_target(c: &Connection, report_id: i64, root: &Path, name: &str) -> Res<PathBuf> {
    let mut st = c.prepare("SELECT id, cloud_path FROM reports WHERE cloud_path IS NOT NULL AND cloud_path <> ''").map_err(err)?;
    let used: Vec<(i64, String)> = st
        .query_map([], |r| Ok((r.get(0)?, r.get::<_, String>(1)?)))
        .map_err(err)?
        .flatten()
        .map(|(id, p)| (id, norm_path(Path::new(&p))))
        .collect();
    for i in 1.. {
        let dst = root.join(if i == 1 { name.to_string() } else { format!("{name} ({i})") });
        let key = norm_path(&dst);
        let mine = used.iter().any(|(id, p)| *id == report_id && *p == key) && !used.iter().any(|(id, p)| *id != report_id && *p == key);
        if mine || !dst.exists() {
            return Ok(dst);
        }
    }
    unreachable!()
}

pub fn backup_one(c: &Connection, report_id: i64) -> Res<(String, usize)> {
    let root = setting(c, "cloud_dir");
    if root.trim().is_empty() {
        return Err(tr(c, "Не задана папка OneDrive (Настройки → Пакеты)", "Не задано папку OneDrive (Налаштування → Пакети)"));
    }
    let archive: Option<String> = c.query_row("SELECT archive_path FROM reports WHERE id=?1", [report_id], |r| r.get(0)).map_err(err)?;
    let Some(src) = archive.filter(|a| Path::new(a).is_dir()) else {
        return Err(tr(c, "Пакет ещё не собран — сначала соберите его", "Пакет ще не зібрано — спершу зберіть його"));
    };
    let src = PathBuf::from(src);
    let root_p = PathBuf::from(root.trim());
    std::fs::create_dir_all(&root_p).map_err(|e| format!("{}: {} ({e})", tr(c, "Папка OneDrive недоступна", "Папка OneDrive недоступна"), root_p.display()))?;
    // облачная папка не должна совпадать с архивом или лежать внутри пакета — иначе копия затрёт оригинал
    let (ns, nr) = (norm_path(&src), norm_path(&root_p));
    let parent = src.parent().map(norm_path).unwrap_or_default();
    if nr == ns || nr.starts_with(&format!("{ns}{}", std::path::MAIN_SEPARATOR)) || nr == parent {
        return Err(tr(c, "Папка OneDrive совпадает с папкой архива — выберите другую", "Папка OneDrive збігається з папкою архіву — оберіть іншу"));
    }
    let name = src.file_name().ok_or("bad archive path")?;
    let dst = cloud_target(c, report_id, &root_p, &name.to_string_lossy())?;
    let tmp = root_p.join(format!("{}.copying", name.to_string_lossy()));
    let _ = std::fs::remove_dir_all(&tmp);
    let n = copy_dir(&src, &tmp).map_err(|e| {
        let _ = std::fs::remove_dir_all(&tmp);
        format!("{}: {e}", tr(c, "Не удалось скопировать пакет", "Не вдалося скопіювати пакет"))
    })?;
    if dst.exists() {
        std::fs::remove_dir_all(&dst).map_err(err)?;
    }
    std::fs::rename(&tmp, &dst).map_err(err)?;
    let at = Local::now().format("%Y-%m-%d %H:%M").to_string();
    c.execute("UPDATE reports SET cloud_at=?1, cloud_path=?2 WHERE id=?3", params![at, dst.to_string_lossy(), report_id]).map_err(err)?;
    log(c, Some(report_id), "cloud", &dst.to_string_lossy());
    Ok((dst.to_string_lossy().to_string(), n))
}

#[tauri::command]
pub fn backup_package(db: State<Db>, report_id: i64) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let (path, files) = backup_one(&c, report_id)?;
    Ok(json!({ "path": path, "files": files, "state": build_state(&c)? }))
}

/// Скопировать все собранные пакеты, у которых копии нет или она старее сборки.
#[tauri::command]
pub fn backup_all_packages(db: State<Db>, force: bool) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let ids: Vec<i64> = c
        .prepare("SELECT id FROM reports WHERE archive_path IS NOT NULL AND (?1 OR cloud_at IS NULL OR packed_at IS NULL OR cloud_at < packed_at) ORDER BY sent_date")
        .and_then(|mut st| st.query_map([force], |r| r.get(0)).map(|rows| rows.flatten().collect()))
        .map_err(err)?;
    let (mut done, mut failed) = (0, Vec::new());
    for id in ids {
        match backup_one(&c, id) {
            Ok(_) => done += 1,
            Err(e) => {
                // не собранные (папки нет) пропускаем молча
                if Path::new(&c.query_row("SELECT archive_path FROM reports WHERE id=?1", [id], |r| r.get::<_, String>(0)).unwrap_or_default()).is_dir() {
                    failed.push(json!({ "label": report_label(&c, id), "error": e }));
                }
            }
        }
    }
    Ok(json!({ "done": done, "failed": failed, "state": build_state(&c)? }))
}

/// Выбор облачной папки: диалог открывается в OneDrive, если он есть.
#[tauri::command]
pub fn pick_cloud_dir(window: WebviewWindow, db: State<Db>) -> Res<Value> {
    let title = tr(&*db.0.lock().map_err(err)?, "Папка OneDrive для копий пакетов", "Папка OneDrive для копій пакетів");
    let mut dlg = rfd::FileDialog::new().set_title(&title).set_parent(&window);
    if let Some(od) = onedrive_root() {
        dlg = dlg.set_directory(od);
    }
    let picked = dlg.pick_folder();
    let c = db.0.lock().map_err(err)?;
    if let Some(dir) = picked {
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('cloud_dir', ?1)", [dir.to_string_lossy()]).map_err(err)?;
    }
    build_state(&c)
}

/// Последние напоминания для главной: когда, какой службе, по какому рапорту, с какой пометкой.
pub fn recent_reminders(c: &Connection, limit: i64) -> Res<Value> {
    Ok(Value::Array(rows_json(
        c,
        "SELECT m.id, m.at, m.note, m.user, m.service_id, s.name AS service, s.report_id
         FROM reminders m JOIN services s ON s.id = m.service_id
         ORDER BY m.at DESC, m.id DESC LIMIT ?1",
        &[&limit],
    )?))
}

/// Сводка напоминаний по службам: id службы → (сколько раз, когда последний).
pub fn reminder_stats(c: &Connection) -> HashMap<i64, (i64, String)> {
    let mut out = HashMap::new();
    if let Ok(mut st) = c.prepare("SELECT service_id, COUNT(*), MAX(at) FROM reminders GROUP BY service_id") {
        if let Ok(rows) = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?, r.get::<_, String>(2)?))) {
            for (sid, n, at) in rows.flatten() {
                out.insert(sid, (n, at));
            }
        }
    }
    out
}

/// Продлить (или вернуть к нормативу при date = None) срок получения ведомости от службы.
#[tauri::command]
pub fn set_service_due(db: State<Db>, service_id: i64, date: Option<String>, reason: String) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    set_due(&c, service_id, date, reason)?;
    build_state(&c)
}
pub fn set_due(c: &Connection, service_id: i64, date: Option<String>, reason: String) -> Res<()> {
    let date = date.filter(|d| !d.trim().is_empty());
    if let Some(d) = &date {
        if NaiveDate::parse_from_str(d, "%Y-%m-%d").is_err() {
            return Err("bad date".into());
        }
    }
    let reason = reason.trim().to_string();
    let (rid, name) = service_owner(c, service_id).ok_or_else(|| "service not found".to_string())?;
    c.execute(
        "UPDATE services SET due_date=?1, due_reason=?2 WHERE id=?3",
        params![date, if date.is_some() { reason.clone() } else { String::new() }, service_id],
    )
    .map_err(err)?;
    let detail = match &date {
        Some(d) if reason.is_empty() => format!("{name}: {}", fmt_date(d)),
        Some(d) => format!("{name}: {} — {reason}", fmt_date(d)),
        None => format!("{name}: {}", tr(c, "срок по нормативу", "строк за нормативом")),
    };
    log(c, Some(rid), "extend", &detail);
    Ok(())
}

/// Записать напоминание сразу нескольким службам (например, всем просроченным одной службы).
#[tauri::command]
pub fn log_reminders(db: State<Db>, service_ids: Vec<i64>, note: String) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let ids = add_reminders(&c, &service_ids, &note)?;
    Ok(json!({ "state": build_state(&c)?, "ids": ids }))
}
/// Возвращает id новых записей (для «Отменить»).
pub fn add_reminders(c: &Connection, service_ids: &[i64], note: &str) -> Res<Vec<i64>> {
    let note = note.trim();
    let mut ids = Vec::new();
    for &sid in service_ids {
        let Some((rid, name)) = service_owner(c, sid) else { continue };
        c.execute(
            "INSERT INTO reminders(service_id, at, note, user) VALUES (?1, ?2, ?3, ?4)",
            params![sid, now(), note, user()],
        )
        .map_err(err)?;
        ids.push(c.last_insert_rowid());
        log(c, Some(rid), "remind", &if note.is_empty() { name } else { format!("{name}: {note}") });
    }
    Ok(ids)
}

/// Напоминания одной службы, новые сверху.
#[tauri::command]
pub fn get_reminders(db: State<Db>, service_id: i64) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    Ok(Value::Array(rows_json(&c, "SELECT id, at, note, user FROM reminders WHERE service_id=?1 ORDER BY at DESC, id DESC", &[&service_id])?))
}

#[tauri::command]
pub fn delete_reminder(db: State<Db>, ids: Vec<i64>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    for id in ids {
        c.execute("DELETE FROM reminders WHERE id=?1", [id]).map_err(err)?;
    }
    build_state(&c)
}

/// Дата получения для всех служб выбранных рапортов, у которых её ещё нет.
#[tauri::command]
pub fn bulk_received(db: State<Db>, report_ids: Vec<i64>, date: String) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let mut n = 0;
    for rid in report_ids {
        let names: Vec<String> = c
            .prepare("SELECT name FROM services WHERE report_id=?1 AND received_date IS NULL ORDER BY position, id")
            .and_then(|mut st| st.query_map([rid], |r| r.get(0)).map(|rows| rows.flatten().collect()))
            .map_err(err)?;
        if names.is_empty() {
            continue;
        }
        n += c
            .execute("UPDATE services SET received_date=?1 WHERE report_id=?2 AND received_date IS NULL", params![date, rid])
            .map_err(err)?;
        log(&c, Some(rid), "received", &format!("{}: {}", names.join(", "), fmt_date(&date)));
    }
    Ok(json!({ "changed": n, "state": build_state(&c)? }))
}

#[tauri::command]
pub fn bulk_delete(db: State<Db>, report_ids: Vec<i64>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    for rid in report_ids {
        trash_report(&c, rid)?;
    }
    build_state(&c)
}

// ---------- импорт из Excel ----------

fn cell_text(d: &calamine::Data) -> String {
    use calamine::{Data, DataType};
    match d {
        Data::Empty | Data::Error(_) => String::new(),
        Data::String(s) => s.trim().to_string(),
        Data::Int(i) => i.to_string(),
        Data::Float(f) if f.fract() == 0.0 && f.abs() < 1e15 => format!("{}", *f as i64),
        Data::Float(f) => f.to_string(),
        Data::Bool(b) => b.to_string(),
        Data::DateTime(_) => d.as_date().map(|x| x.format("%Y-%m-%d").to_string()).unwrap_or_default(),
        Data::DateTimeIso(s) => s.get(..10).unwrap_or(s).to_string(),
        Data::DurationIso(s) => s.clone(),
    }
}

/// Прочитать таблицу: листы со строками ячеек (даты — в виде гггг-мм-дд).
pub fn read_table(path: &Path) -> Res<Value> {
    use calamine::{open_workbook_auto, Reader};
    let mut wb = open_workbook_auto(path).map_err(err)?;
    let mut sheets = Vec::new();
    for name in wb.sheet_names().into_iter().take(10) {
        let Ok(range) = wb.worksheet_range(&name) else { continue };
        let rows: Vec<Vec<String>> = range
            .rows()
            .take(5000)
            .map(|row| row.iter().take(40).map(cell_text).collect::<Vec<_>>())
            .filter(|row: &Vec<String>| row.iter().any(|c| !c.is_empty()))
            .collect();
        if !rows.is_empty() {
            sheets.push(json!({ "name": name, "rows": rows }));
        }
    }
    Ok(json!({ "path": path.to_string_lossy(), "sheets": sheets }))
}

#[tauri::command]
pub fn import_excel_read(window: WebviewWindow, db: State<Db>) -> Res<Option<Value>> {
    let title = tr(&*db.0.lock().map_err(err)?, "Журнал рапортов в Excel", "Журнал рапортів в Excel");
    let Some(path) = rfd::FileDialog::new()
        .set_title(&title)
        .add_filter("Excel", &["xlsx", "xlsm", "xls", "ods"])
        .set_parent(&window)
        .pick_file()
    else {
        return Ok(None);
    };
    read_table(&path).map(Some)
}

#[derive(Deserialize)]
pub struct ImportSvc {
    name: String,
    received_date: Option<String>,
}

#[derive(Deserialize)]
pub struct ImportItem {
    #[serde(default)]
    number: String,
    #[serde(default)]
    title: String,
    sent_date: String,
    #[serde(default)]
    note: String,
    #[serde(default)]
    tags: Vec<String>,
    order_date: Option<String>,
    #[serde(default)]
    services: Vec<ImportSvc>,
}

#[tauri::command]
pub fn import_reports(db: State<Db>, items: Vec<ImportItem>, source: String) -> Res<Value> {
    let mut c = db.0.lock().map_err(err)?;
    let added = import_items(&mut c, &items, &source)?;
    Ok(json!({ "added": added, "state": build_state(&c)? }))
}

pub fn import_items(c: &mut Connection, items: &[ImportItem], source: &str) -> Res<usize> {
    let valid = |d: &Option<String>| d.as_deref().filter(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").is_ok()).map(String::from);
    let tx = c.transaction().map_err(err)?;
    let mut added = 0;
    for it in items {
        if NaiveDate::parse_from_str(&it.sent_date, "%Y-%m-%d").is_err() {
            continue;
        }
        tx.execute(
            "INSERT INTO reports(number, title, sent_date, note, created_at, order_date, tags) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![it.number.trim(), it.title.trim(), it.sent_date, it.note.trim(), now(), valid(&it.order_date), join_tags(&it.tags)],
        )
        .map_err(err)?;
        let rid = tx.last_insert_rowid();
        let mut seen = HashSet::new();
        for (pos, s) in it.services.iter().filter(|s| !s.name.trim().is_empty()).enumerate() {
            if !seen.insert(svc_key(&s.name)) {
                continue;
            }
            tx.execute(
                "INSERT INTO services(report_id, name, received_date, position) VALUES (?1, ?2, ?3, ?4)",
                params![rid, s.name.trim(), valid(&s.received_date), pos as i64],
            )
            .map_err(err)?;
        }
        log(&tx, Some(rid), "import", source);
        added += 1;
    }
    tx.commit().map_err(err)?;
    Ok(added)
}

// ---------- сохранение в Word ----------

/// Сохранить документ (HTML, который Word открывает как документ) в .doc.
#[tauri::command]
pub fn save_doc(window: WebviewWindow, db: State<Db>, file_name: String, html: String) -> Res<Option<String>> {
    let title = tr(&*db.0.lock().map_err(err)?, "Сохранить для Word", "Зберегти для Word");
    let name: String = file_name.chars().filter(|ch| !matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*')).collect();
    let Some(mut target) = rfd::FileDialog::new()
        .set_title(&title)
        .set_file_name(format!("{name}.doc"))
        .add_filter("Word", &["doc"])
        .set_parent(&window)
        .save_file()
    else {
        return Ok(None);
    };
    if target.extension().map_or(true, |e| !e.eq_ignore_ascii_case("doc")) {
        target.set_extension("doc");
    }
    std::fs::write(&target, format!("\u{feff}{html}")).map_err(err)?;
    Ok(Some(target.to_string_lossy().to_string()))
}

// ---------- распознавание сканов (OCR Windows) ----------

#[cfg(windows)]
const OCR_SCRIPT: &str = include_str!("ocr.ps1");
#[cfg_attr(not(any(windows, target_os = "macos")), allow(dead_code))]
pub const OCR_EXT: &[&str] = &["pdf", "png", "jpg", "jpeg", "bmp", "tif", "tiff", "gif"];

/// Текст скана через встроенный в Windows OCR (PowerShell + Windows.Media.Ocr). None — не удалось.
#[cfg(windows)]
pub fn ocr(path: &Path) -> Option<String> {
    let ext = path.extension()?.to_string_lossy().to_lowercase();
    if !OCR_EXT.contains(&ext.as_str()) {
        return None;
    }
    let dir = std::env::temp_dir().join("RaportKontrol");
    std::fs::create_dir_all(&dir).ok()?;
    let script = dir.join("ocr-v1.ps1");
    if std::fs::read_to_string(&script).ok().as_deref() != Some(OCR_SCRIPT) {
        // UTF-8 с BOM — иначе Windows PowerShell 5 читает кириллицу в комментариях как ANSI
        std::fs::write(&script, format!("\u{feff}{OCR_SCRIPT}")).ok()?;
    }
    // своё имя на каждый вызов: распознавание может идти сразу из двух фоновых потоков
    static SEQ: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let n = SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let out = dir.join(format!("ocr-{}-{n}.txt", std::process::id()));
    let _ = std::fs::remove_file(&out);
    let mut child = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File"])
        .arg(&script)
        .arg(path)
        .arg(&out)
        .creation_flags(CREATE_NO_WINDOW)
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .ok()?;
    // не больше 2 минут на файл
    let start = std::time::Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if start.elapsed().as_secs() < 120 => std::thread::sleep(std::time::Duration::from_millis(150)),
            _ => {
                let _ = child.kill();
                return None;
            }
        }
    }
    let text = std::fs::read_to_string(&out).ok()?;
    let _ = std::fs::remove_file(&out);
    Some(text.trim_start_matches('\u{feff}').trim().to_string())
}

/// macOS: распознавание через Vision (`swift`, если установлены Command Line Tools). None — не удалось.
#[cfg(target_os = "macos")]
pub fn ocr(path: &Path) -> Option<String> {
    let ext = path.extension()?.to_string_lossy().to_lowercase();
    if !OCR_EXT.contains(&ext.as_str()) || ext == "pdf" {
        return None;
    }
    let swift = Path::new("/usr/bin/swift");
    // без Command Line Tools вызов swift открывает окно установки — тогда не распознаём
    let tools = Path::new("/Library/Developer/CommandLineTools/usr/bin").is_dir() || Path::new("/Applications/Xcode.app").is_dir();
    if !swift.is_file() || !tools {
        return None;
    }
    let dir = std::env::temp_dir().join("RaportKontrol");
    std::fs::create_dir_all(&dir).ok()?;
    let script = dir.join("ocr-v1.swift");
    if std::fs::read_to_string(&script).ok().as_deref() != Some(OCR_SWIFT) {
        std::fs::write(&script, OCR_SWIFT).ok()?;
    }
    let mut child = Command::new(swift)
        .arg(&script)
        .arg(path)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null())
        .spawn()
        .ok()?;
    // читаем вывод сразу: иначе при большом тексте канал заполнится и swift остановится
    let mut pipe = child.stdout.take()?;
    let reader = std::thread::spawn(move || {
        let mut text = String::new();
        std::io::Read::read_to_string(&mut pipe, &mut text).map(|_| text)
    });
    let start = std::time::Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if start.elapsed().as_secs() < 120 => std::thread::sleep(std::time::Duration::from_millis(150)),
            _ => {
                let _ = child.kill();
                return None;
            }
        }
    }
    let text = reader.join().ok()?.ok()?;
    Some(text.trim().to_string())
}

#[cfg(target_os = "macos")]
const OCR_SWIFT: &str = r#"import Foundation
import Vision
import AppKit
let url = URL(fileURLWithPath: CommandLine.arguments[1])
guard let img = NSImage(contentsOf: url), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { exit(1) }
let req = VNRecognizeTextRequest()
req.recognitionLevel = .accurate
req.recognitionLanguages = ["uk-UA", "ru-RU", "en-US"]
try? VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
for o in req.results ?? [] { if let t = o.topCandidates(1).first { print(t.string) } }
"#;

#[cfg(not(any(windows, target_os = "macos")))]
pub fn ocr(_path: &Path) -> Option<String> {
    None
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
        migrate(&c).unwrap();
        c
    }

    fn sample(c: &Connection) {
        c.execute("INSERT INTO reports(number, title, sent_date, note, created_at, tags) VALUES ('R-1', 'тема', '2026-12-01', '', '', 'ГСМ')", []).unwrap();
        c.execute("INSERT INTO services(report_id, name, position) VALUES (1, 'ЗББ', 0), (1, 'РХБЗ', 1)", []).unwrap();
        c.execute("INSERT INTO files(report_id, path, added_at) VALUES (1, 'C:/x/r.docx', '')", []).unwrap();
        c.execute("INSERT INTO files(service_id, path, added_at) VALUES (2, 'C:/x/v.pdf', '')", []).unwrap();
    }

    #[test]
    fn cloud_copy_never_replaces_other_report() {
        let d = std::env::temp_dir().join(format!("raporty-test-cloud-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("X")).unwrap();
        let c = db();
        for id in [1, 2] {
            c.execute("INSERT INTO reports(id, number, title, sent_date, note, created_at) VALUES (?1, '1', '', '2026-12-01', '', '2026-12-01')", [id]).unwrap();
        }
        c.execute("UPDATE reports SET cloud_path=?1 WHERE id=1", [d.join("X").to_string_lossy()]).unwrap();
        assert_eq!(cloud_target(&c, 1, &d, "X").unwrap(), d.join("X"));
        assert_eq!(cloud_target(&c, 2, &d, "X").unwrap(), d.join("X (2)"));
        assert_eq!(cloud_target(&c, 2, &d, "Y").unwrap(), d.join("Y"));
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn report_goes_to_trash_and_comes_back_whole() {
        let mut c = db();
        sample(&c);
        trash_report(&c, 1).unwrap();
        assert_eq!(c.query_row("SELECT COUNT(*) FROM services", [], |r| r.get::<_, i64>(0)).unwrap(), 0);
        let list = trash_list(&c).unwrap();
        assert_eq!(list[0]["label"], "R-1");
        assert_eq!(list[0]["info"]["files"], 2);
        let tid = list[0]["id"].as_i64().unwrap();
        restore(&mut c, tid).unwrap();
        let (n, tags): (String, String) = c.query_row("SELECT number, tags FROM reports WHERE id=1", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
        assert_eq!((n.as_str(), tags.as_str()), ("R-1", "ГСМ"));
        assert_eq!(c.query_row("SELECT COUNT(*) FROM files f JOIN services s ON s.id=f.service_id WHERE s.report_id=1", [], |r| r.get::<_, i64>(0)).unwrap(), 1);
        assert_eq!(trash_list(&c).unwrap().as_array().unwrap().len(), 0);
        let h = history_list(&c, Some(1), 10).unwrap();
        assert_eq!(h[0]["action"], "restore");
        assert_eq!(h[1]["action"], "delete");
    }

    #[test]
    fn file_restore_needs_its_report() {
        let mut c = db();
        sample(&c);
        trash_file(&c, 2).unwrap();
        assert_eq!(history_list(&c, Some(1), 1).unwrap()[0]["detail"], "ЗББ: v.pdf".replace("ЗББ", "РХБЗ"));
        let fid = trash_list(&c).unwrap()[0]["id"].as_i64().unwrap();
        trash_report(&c, 1).unwrap();
        assert!(restore(&mut c, fid).is_err());
        let rid = trash_list(&c).unwrap()[0]["id"].as_i64().unwrap();
        restore(&mut c, rid).unwrap();
        restore(&mut c, fid).unwrap();
        assert_eq!(c.query_row("SELECT COUNT(*) FROM files", [], |r| r.get::<_, i64>(0)).unwrap(), 2);
    }

    #[test]
    fn service_norm_overrides_general() {
        let c = db();
        sample(&c);
        c.execute("UPDATE settings SET value='10' WHERE key='norm_days'", []).unwrap();
        c.execute("UPDATE reports SET sent_date='2000-01-01'", []).unwrap();
        save_dir(&c, &ServiceDirIn { name: " ррр".into(), norm_days: None, person: String::new(), phone: String::new(), note: String::new() }).unwrap();
        save_dir(&c, &ServiceDirIn { name: "збб ".into(), norm_days: Some(5), person: "Петренко".into(), phone: "123".into(), note: String::new() }).unwrap();
        assert_eq!(dir_norms(&c).get("ЗББ"), Some(&5));
        assert_eq!(service_dir(&c).unwrap().as_array().unwrap().len(), 1);
        let st = build_state(&c).unwrap();
        let s = &st["reports"][0]["services"];
        assert_eq!(s[0]["norm"], 5);
        assert_eq!(s[1]["norm"], 10);
        assert_eq!(st["reports"][0]["tags"][0], "ГСМ");
    }

    #[test]
    fn extended_due_and_reminders_survive_trash() {
        let mut c = db();
        sample(&c);
        c.execute("UPDATE settings SET value='10' WHERE key='norm_days'", []).unwrap();
        c.execute("UPDATE reports SET sent_date='2000-01-01'", []).unwrap();
        c.execute("UPDATE services SET received_date=NULL", []).unwrap();
        let sid: i64 = c.query_row("SELECT id FROM services WHERE report_id=1 ORDER BY position, id", [], |r| r.get(0)).unwrap();
        let st = build_state(&c).unwrap();
        assert_eq!(st["reports"][0]["services"][0]["overdue"], true);
        // срок продлён далеко вперёд — не просрочено, норматив = дни до новой даты
        set_due(&c, sid, Some("2100-01-01".into()), " согласовано ".into()).unwrap();
        let st = build_state(&c).unwrap();
        let s0 = &st["reports"][0]["services"][0];
        assert_eq!(s0["overdue"], false);
        assert_eq!(s0["due_reason"], "согласовано");
        assert_eq!(s0["base_norm"], 10);
        assert!(set_due(&c, sid, Some("01.01.2100".into()), String::new()).is_err());
        add_reminders(&c, &[sid, sid], "звонил").unwrap();
        let st = build_state(&c).unwrap();
        assert_eq!(st["reports"][0]["services"][0]["reminders"], 2);
        assert_eq!(history_list(&c, Some(1), 1).unwrap()[0]["action"], "remind");
        // корзина хранит и продление, и напоминания
        trash_report(&c, 1).unwrap();
        assert_eq!(c.query_row("SELECT COUNT(*) FROM reminders", [], |r| r.get::<_, i64>(0)).unwrap(), 0);
        let tid = trash_list(&c).unwrap()[0]["id"].as_i64().unwrap();
        restore(&mut c, tid).unwrap();
        let st = build_state(&c).unwrap();
        let s0 = &st["reports"][0]["services"][0];
        assert_eq!((s0["reminders"].as_i64(), s0["due_date"].as_str()), (Some(2), Some("2100-01-01")));
        // сброс продления — снова по нормативу
        set_due(&c, sid, None, "x".into()).unwrap();
        let st = build_state(&c).unwrap();
        assert_eq!(st["reports"][0]["services"][0]["overdue"], true);
        assert_eq!(st["reports"][0]["services"][0]["due_reason"], "");
    }

    #[test]
    fn package_backup_mirrors_folder_and_refuses_archive_itself() {
        let c = db();
        sample(&c);
        let base = std::env::temp_dir().join(format!("raporty-cloud-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let pkg = base.join("archive").join("2026-12-01 Рапорт № 1");
        std::fs::create_dir_all(pkg.join("ЗББ")).unwrap();
        std::fs::write(pkg.join("рапорт.txt"), "r").unwrap();
        std::fs::write(pkg.join("ЗББ").join("v.pdf"), "v").unwrap();
        c.execute("UPDATE reports SET archive_path=?1 WHERE id=1", [pkg.to_string_lossy()]).unwrap();
        assert!(backup_one(&c, 1).is_err()); // папка OneDrive не задана
        let cloud = base.join("OneDrive");
        c.execute("UPDATE settings SET value=?1 WHERE key='cloud_dir'", [cloud.to_string_lossy()]).unwrap();
        let (path, n) = backup_one(&c, 1).unwrap();
        assert_eq!(n, 2);
        assert!(Path::new(&path).join("ЗББ").join("v.pdf").is_file());
        // файл убран из пакета — после повторной копии его нет и в облаке
        std::fs::remove_file(pkg.join("рапорт.txt")).unwrap();
        backup_one(&c, 1).unwrap();
        assert!(!Path::new(&path).join("рапорт.txt").exists());
        assert!(!cloud.join("2026-12-01 Рапорт № 1.copying").exists());
        let st = build_state(&c).unwrap();
        assert!(st["reports"].as_array().unwrap().iter().any(|r| r["id"] == 1 && r["cloud_at"].is_string()));
        assert_eq!(history_list(&c, Some(1), 1).unwrap()[0]["action"], "cloud");
        // облачная папка = папка архива: копия затёрла бы сам пакет
        c.execute("UPDATE settings SET value=?1 WHERE key='cloud_dir'", [base.join("archive").to_string_lossy()]).unwrap();
        assert!(backup_one(&c, 1).is_err());
        assert!(pkg.join("ЗББ").join("v.pdf").is_file());
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn excel_written_by_xlsxwriter_is_read_back() {
        // обе библиотеки Excel (запись и чтение) работают поверх zip — проверяем круг целиком
        let path = std::env::temp_dir().join(format!("raporty-xlsx-{}.xlsx", std::process::id()));
        let mut wb = rust_xlsxwriter::Workbook::new();
        let ws = wb.add_worksheet();
        ws.set_name("Журнал").unwrap();
        ws.write_string(0, 0, "№ рапорту").unwrap();
        ws.write_string(0, 1, "Дата").unwrap();
        ws.write_string(1, 0, "112").unwrap();
        let date = rust_xlsxwriter::ExcelDateTime::from_ymd(2025, 3, 2).unwrap();
        ws.write_datetime_with_format(1, 1, &date, &rust_xlsxwriter::Format::new().set_num_format("dd.mm.yyyy")).unwrap();
        ws.write_number(2, 0, 113.0).unwrap();
        wb.save(&path).unwrap();
        let t = read_table(&path).unwrap();
        let _ = std::fs::remove_file(&path);
        let sh = &t["sheets"][0];
        assert_eq!(sh["name"], "Журнал");
        assert_eq!(sh["rows"][0][0], "№ рапорту");
        assert_eq!(sh["rows"][1][0], "112");
        assert_eq!(sh["rows"][1][1], "2025-03-02");
        assert_eq!(sh["rows"][2][0], "113");
    }

    #[test]
    fn import_creates_reports_with_services() {
        let mut c = db();
        let items: Vec<ImportItem> = serde_json::from_value(json!([
            { "number": "15", "title": "ремонт", "sent_date": "2025-03-02", "tags": ["ремонт", "Ремонт"], "order_date": "bad",
              "services": [{ "name": "ЗББ", "received_date": "2025-03-09" }, { "name": "зббб" }, { "name": "збб" }] },
            { "number": "16", "sent_date": "не дата" }
        ])).unwrap();
        assert_eq!(import_items(&mut c, &items, "журнал.xlsx").unwrap(), 1);
        let (tags, ord): (String, Option<String>) = c.query_row("SELECT tags, order_date FROM reports", [], |r| Ok((r.get(0)?, r.get(1)?))).unwrap();
        assert_eq!((tags.as_str(), ord), ("ремонт", None));
        assert_eq!(c.query_row("SELECT COUNT(*) FROM services", [], |r| r.get::<_, i64>(0)).unwrap(), 2);
    }

    #[test]
    fn ocr_reads_a_scan() {
        // OCR_FILE — путь к скану; без него тест пропускается
        let Ok(f) = std::env::var("OCR_FILE") else { return };
        let t = ocr(Path::new(&f)).expect("ocr failed");
        println!("{t}");
        assert!(t.contains("7731"));
    }
}
