//! Резервные копии базы по расписанию и папка сканов: новые файлы ведомостей сами
//! прикрепляются к нужной службе нужного рапорта и отмечаются полученными.

use crate::*;

pub const SCHEMA: &str = "
-- файлы из папки сканов, которые уже разобраны (чтобы не обрабатывать их повторно)
CREATE TABLE IF NOT EXISTS watch_seen (
    path   TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    at     TEXT NOT NULL
);
INSERT OR IGNORE INTO settings(key, value) VALUES ('backup_dir', '');
INSERT OR IGNORE INTO settings(key, value) VALUES ('backup_keep', '14');
INSERT OR IGNORE INTO settings(key, value) VALUES ('watch_dir', '');
INSERT OR IGNORE INTO settings(key, value) VALUES ('watch_orders', '1');
";

// ---------- резервные копии ----------

const BACKUP_PREFIX: &str = "raporty-";

/// Копии базы в папке, от старых к новым.
fn backups_in(dir: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = std::fs::read_dir(dir)
        .map(|rd| {
            rd.flatten()
                .map(|e| e.path())
                .filter(|p| {
                    let n = p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
                    n.starts_with(BACKUP_PREFIX) && n.ends_with(".db")
                })
                .collect()
        })
        .unwrap_or_default();
    v.sort();
    v
}

/// Сделать копию, если сегодня её ещё не было (или `force`). Старше `backup_keep` — удаляются.
pub fn backup_now(c: &Connection, force: bool) -> Res<Value> {
    let dir = setting(c, "backup_dir");
    if dir.trim().is_empty() {
        return Ok(json!({ "skipped": "nodir" }));
    }
    let dir = PathBuf::from(dir);
    if !dir.is_dir() {
        return Err(tr(c, "Папка для копий недоступна", "Папка для копій недоступна"));
    }
    let day = today();
    if !force && setting(c, "backup_last").starts_with(&day) {
        return Ok(json!({ "skipped": "today" }));
    }
    let target = dir.join(format!("{BACKUP_PREFIX}{}.db", Local::now().format("%Y-%m-%d_%H%M%S")));
    c.execute("VACUUM INTO ?1", [target.to_string_lossy()]).map_err(err)?;
    // пароль календаря в копию не попадает: папка копий может быть общей или облачной
    if let Err(e) = scrub_copy(&target, NO_PASS) {
        let _ = std::fs::remove_file(&target);
        return Err(err(e));
    }
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('backup_last', ?1)", [now()]).map_err(err)?;
    let keep = setting(c, "backup_keep").parse::<usize>().unwrap_or(14).max(1);
    let all = backups_in(&dir);
    let mut removed = 0;
    if all.len() > keep {
        for p in &all[..all.len() - keep] {
            if std::fs::remove_file(p).is_ok() {
                removed += 1;
            }
        }
    }
    Ok(json!({ "path": target.to_string_lossy(), "removed": removed, "count": all.len() - removed }))
}

#[tauri::command]
pub fn backup_db(db: State<Db>, force: bool) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let mut res = backup_now(&c, force)?;
    res["state"] = build_state(&c)?;
    Ok(res)
}

#[tauri::command]
pub fn backup_info(db: State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let dir = setting(&c, "backup_dir");
    let list = if dir.is_empty() { Vec::new() } else { backups_in(Path::new(&dir)) };
    let size: u64 = list.iter().filter_map(|p| std::fs::metadata(p).ok()).map(|m| m.len()).sum();
    Ok(json!({ "count": list.len(), "size": size, "last": setting(&c, "backup_last") }))
}

/// Выбрать папку: для копий (`backup`) или для сканов (`watch`).
#[tauri::command]
pub fn pick_tool_dir(window: WebviewWindow, db: State<Db>, kind: String) -> Res<Value> {
    let (key, title) = {
        let c = db.0.lock().map_err(err)?;
        if kind == "watch" {
            ("watch_dir", tr(&c, "Папка, куда сохраняются сканы ведомостей", "Папка, куди зберігаються скани відомостей"))
        } else if kind == "weapons" {
            ("weapons_dir", tr(&c, "Папка со сканами документов с номерами оружия", "Папка зі сканами документів з номерами зброї"))
        } else if kind == "reports" {
            ("reports_dir", tr(&c, "Папка для отчётов по расписанию", "Папка для звітів за розкладом"))
        } else if kind == "widget" {
            ("widget_dir", tr(&c, "Папка Scriptable в iCloud Drive", "Папка Scriptable в iCloud Drive"))
        } else {
            ("backup_dir", tr(&c, "Папка для резервных копий базы", "Папка для резервних копій бази"))
        }
    };
    let picked = rfd::FileDialog::new().set_title(&title).set_parent(&window).pick_folder();
    let c = db.0.lock().map_err(err)?;
    if let Some(dir) = picked {
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?1, ?2)", params![key, dir.to_string_lossy()]).map_err(err)?;
        if kind == "watch" {
            // новая папка — разбираем её заново
            let _ = c.execute("DELETE FROM watch_seen", []);
        }
    }
    build_state(&c)
}

// ---------- сопоставление файла с рапортом и службой ----------

/// Слова из букв и цифр в верхнем регистре: «Рапорт №145-2 ЗББ.pdf» → [РАПОРТ, 145, 2, ЗББ, PDF].
pub fn tokens(s: &str) -> Vec<String> {
    s.split(|ch: char| !ch.is_alphanumeric()).filter(|w| !w.is_empty()).map(|w| w.to_uppercase()).collect()
}

/// `needle` встречается в `hay` подряд идущими словами.
fn has_seq(hay: &[String], needle: &[String]) -> bool {
    !needle.is_empty() && hay.windows(needle.len()).any(|w| w == needle)
}

struct Pending {
    report_id: i64,
    number: Vec<String>,
    services: Vec<(i64, Vec<String>, String)>, // id, слова названия, название
}

/// Рапорты с номером, у которых есть службы без файлов и без даты получения.
fn pending_reports(c: &Connection) -> Res<Vec<Pending>> {
    let mut st = c
        .prepare(
            "SELECT r.id, r.number, s.id, s.name FROM reports r JOIN services s ON s.report_id = r.id
             WHERE s.received_date IS NULL AND NOT EXISTS (SELECT 1 FROM files f WHERE f.service_id = s.id)
             ORDER BY r.sent_date DESC, s.position, s.id",
        )
        .map_err(err)?;
    let rows = st
        .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, i64>(2)?, r.get::<_, String>(3)?)))
        .map_err(err)?;
    let mut out: Vec<Pending> = Vec::new();
    for row in rows.flatten() {
        let (rid, number, sid, name) = row;
        let num = tokens(&number);
        if num.is_empty() {
            continue;
        }
        match out.iter_mut().find(|p| p.report_id == rid) {
            Some(p) => p.services.push((sid, tokens(&name), name)),
            None => out.push(Pending { report_id: rid, number: num, services: vec![(sid, tokens(&name), name)] }),
        }
    }
    Ok(out)
}

/// Служба, к которой относится файл: по номеру рапорта и названию службы в имени файла,
/// а если в имени их нет — в тексте документа. Одна ожидаемая служба у рапорта — берём её.
fn match_file(list: &[Pending], name_t: &[String], text_t: Option<&[String]>) -> Option<(i64, i64, String)> {
    let pick = |hay: &[String]| -> Option<(i64, i64, String)> {
        // длинные номера сначала: «145 2» точнее, чем «145»
        let mut cands: Vec<&Pending> = list.iter().filter(|p| has_seq(hay, &p.number)).collect();
        cands.sort_by_key(|p| std::cmp::Reverse(p.number.len()));
        let p = cands.first()?;
        let named: Vec<_> = p.services.iter().filter(|(_, t, _)| has_seq(hay, t)).collect();
        match (named.len(), p.services.len()) {
            (1, _) => Some((p.report_id, named[0].0, named[0].2.clone())),
            (0, 1) => Some((p.report_id, p.services[0].0, p.services[0].2.clone())),
            _ => None,
        }
    };
    pick(name_t).or_else(|| {
        let text = text_t?;
        // номер — из имени файла или из текста, служба — из имени или текста
        let mut both: Vec<String> = name_t.to_vec();
        both.extend_from_slice(text);
        pick(&both)
    })
}

/// В словах есть «наказ» / «приказ» (в любом падеже) или ORDER.
fn is_order(t: &[String]) -> bool {
    t.iter().any(|w| w.starts_with("НАКАЗ") || w.starts_with("ПРИКАЗ") || w == "ORDER")
}

/// Рапорты с номером, к которым ещё не прикреплён приказ: (id, слова номера).
fn pending_orders(c: &Connection) -> Res<Vec<(i64, Vec<String>)>> {
    let mut st = c
        .prepare("SELECT r.id, r.number FROM reports r WHERE NOT EXISTS (SELECT 1 FROM files f WHERE f.report_id = r.id AND f.kind = 'order') ORDER BY r.sent_date DESC")
        .map_err(err)?;
    let rows = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).map_err(err)?;
    Ok(rows.flatten().map(|(id, n)| (id, tokens(&n))).filter(|(_, t)| !t.is_empty()).collect())
}

/// Рапорт, номер которого встречается в словах; длинные номера точнее коротких.
/// Номер из одной цифры-слова без «/» слишком неоднозначен — нужен ровно один кандидат.
fn match_order(list: &[(i64, Vec<String>)], hay: &[String]) -> Option<i64> {
    let mut c: Vec<&(i64, Vec<String>)> = list.iter().filter(|(_, n)| has_seq(hay, n)).collect();
    c.sort_by_key(|(_, n)| std::cmp::Reverse(n.len()));
    let best = c.first()?;
    if best.1.len() == 1 && c.iter().filter(|(_, n)| n.len() == 1).count() > 1 {
        return None;
    }
    Some(best.0)
}

/// Дата файла (изменён) в виде ГГГГ-ММ-ДД, не позже сегодняшней.
fn file_day(p: &Path) -> String {
    let d = std::fs::metadata(p)
        .and_then(|m| m.modified())
        .map(|t| chrono::DateTime::<Local>::from(t).format("%Y-%m-%d").to_string())
        .unwrap_or_else(|_| today());
    d.min(today())
}

const SCAN_EXT: &[&str] = &["pdf", "png", "jpg", "jpeg", "tif", "tiff", "bmp", "doc", "docx", "xls", "xlsx", "odt", "rtf", "txt"];

/// Файлы в папке сканов (и во вложенных папках первого уровня).
fn watch_files(dir: &str) -> Vec<PathBuf> {
    let mut files = Vec::new();
    let mut dirs = vec![(PathBuf::from(dir), 0)];
    while let Some((d, depth)) = dirs.pop() {
        for e in std::fs::read_dir(&d).map(|rd| rd.flatten().collect::<Vec<_>>()).unwrap_or_default() {
            let p = e.path();
            if p.is_dir() {
                if depth < 1 {
                    dirs.push((p, depth + 1));
                }
            } else if p.extension().map_or(false, |x| SCAN_EXT.contains(&x.to_string_lossy().to_lowercase().as_str())) {
                files.push(p);
            }
        }
    }
    files.sort();
    files
}

fn watch_seen(c: &Connection, key: &str) -> bool {
    c.query_row("SELECT 1 FROM watch_seen WHERE path = ?1", [key], |_| Ok(())).is_ok()
}
/// Уже прикреплён где-то вручную.
fn watch_linked(c: &Connection, key: &str) -> bool {
    c.query_row("SELECT 1 FROM files WHERE lower(path) = lower(?1) OR lower(orig_path) = lower(?1)", [key], |_| Ok(())).is_ok()
}

/// Новые файлы, которым имени мало: нужен текст изнутри.
fn watch_need(c: &Connection) -> Res<Vec<PathBuf>> {
    let dir = setting(c, "watch_dir");
    if dir.trim().is_empty() || !Path::new(&dir).is_dir() {
        return Ok(Vec::new());
    }
    let list = pending_reports(c)?;
    let ords = if setting(c, "watch_orders") != "0" { pending_orders(c)? } else { Vec::new() };
    Ok(watch_files(&dir)
        .into_iter()
        .filter(|p| {
            let key = p.to_string_lossy();
            if watch_seen(c, &key) || watch_linked(c, &key) {
                return false;
            }
            let name_t = tokens(&p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default());
            if is_order(&name_t) { match_order(&ords, &name_t).is_none() } else { match_file(&list, &name_t, None).is_none() }
        })
        .collect())
}

/// Текст файлов для разбора. Выполняется без замка базы: распознавание скана занимает секунды, а то и минуты.
/// Распознаётся не больше `ocr_budget` сканов за проход, остальные ждут следующего.
fn watch_texts(files: Vec<PathBuf>, use_ocr: bool, mut ocr_budget: usize) -> HashMap<PathBuf, Option<String>> {
    let mut out = HashMap::new();
    for p in files {
        let text = match textindex::extract(&p) {
            textindex::Extracted::Text(t) => Some(t),
            textindex::Extracted::Empty | textindex::Extracted::Unsupported if use_ocr => {
                if ocr_budget == 0 {
                    continue;
                }
                ocr_budget -= 1;
                extra::ocr(&p)
            }
            _ => None,
        };
        out.insert(p, text);
    }
    out
}

/// Разложить новые файлы папки сканов по рапортам. Файл, для которого нужен текст, а его ещё нет, остаётся на следующий проход (`more`).
fn watch_scan(c: &Connection, texts: &HashMap<PathBuf, Option<String>>) -> Res<Value> {
    let dir = setting(c, "watch_dir");
    if dir.trim().is_empty() || !Path::new(&dir).is_dir() {
        return Ok(json!({ "skipped": true, "matched": [], "unmatched": [] }));
    }
    let files = watch_files(&dir);
    let mut more = 0;
    let (mut matched, mut unmatched) = (Vec::new(), Vec::new());
    let mut list = pending_reports(c)?;
    let orders_on = setting(c, "watch_orders") != "0";
    let mut ord_list = if orders_on { pending_orders(c)? } else { Vec::new() };
    for p in files {
        let key = p.to_string_lossy().to_string();
        if watch_seen(c, &key) {
            continue;
        }
        let linked = watch_linked(c, &key);
        let fname = p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        let mut status = "linked";
        if !linked {
            let name_t = tokens(&fname);
            // приказ: слово «наказ»/«приказ» в имени файла или в начале текста + номер рапорта
            let mut order_hit = if is_order(&name_t) { match_order(&ord_list, &name_t) } else { None };
            let mut hit = if order_hit.is_some() || is_order(&name_t) { None } else { match_file(&list, &name_t, None) };
            if hit.is_none() && order_hit.is_none() {
                let Some(text) = texts.get(&p) else {
                    more += 1;
                    continue;
                };
                if let Some(text) = text {
                    let tt = tokens(text);
                    let head = &tt[..tt.len().min(40)];
                    if !ord_list.is_empty() && (is_order(&name_t) || is_order(head)) {
                        let mut both = name_t.clone();
                        both.extend_from_slice(&tt);
                        order_hit = match_order(&ord_list, &both);
                    }
                    if order_hit.is_none() && !is_order(&name_t) {
                        hit = match_file(&list, &name_t, Some(&tt));
                    }
                }
            }
            if let Some(rid) = order_hit {
                let day = file_day(&p);
                c.execute("UPDATE reports SET order_date = ?1 WHERE id = ?2 AND order_date IS NULL", params![day, rid]).map_err(err)?;
                attach(c, "order", rid, &[p.clone()])?;
                let what = tr(c, "приказ", "наказ");
                matched.push(json!({ "report_id": rid, "label": extra::report_label(c, rid), "service": what, "file": fname, "order": true }));
                ord_list.retain(|o| o.0 != rid);
                c.execute("INSERT OR REPLACE INTO watch_seen(path, status, at) VALUES (?1, 'matched', ?2)", params![key, now()]).map_err(err)?;
                continue;
            }
            match hit {
                Some((rid, sid, svc)) => {
                    let day = file_day(&p);
                    attach(c, "service", sid, &[p.clone()])?;
                    c.execute("UPDATE services SET received_date = ?1 WHERE id = ?2", params![day, sid])
                        .map_err(err)?;
                    extra::log(c, Some(rid), "received", &format!("{svc}: {} · {}", extra::date_or_dash(Some(&day)), tr(c, "из папки сканов", "з папки сканів")));
                    matched.push(json!({ "report_id": rid, "label": extra::report_label(c, rid), "service": svc, "file": fname }));
                    // эта служба больше не ждёт
                    for p in list.iter_mut() {
                        p.services.retain(|s| s.0 != sid);
                    }
                    list.retain(|p| !p.services.is_empty());
                    status = "matched";
                }
                None => {
                    unmatched.push(json!({ "file": fname, "path": key }));
                    status = "unmatched";
                }
            }
        }
        c.execute("INSERT OR REPLACE INTO watch_seen(path, status, at) VALUES (?1, ?2, ?3)", params![key, status, now()]).map_err(err)?;
    }
    Ok(json!({ "matched": matched, "unmatched": unmatched, "more": more }))
}

/// Один проход за раз: второй запрос, пока идёт первый, ничего не делает.
static WATCHING: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[tauri::command(async)]
pub fn watch_dir_scan(db: State<Db>, retry: bool) -> Res<Value> {
    let _one = match WATCHING.try_lock() {
        Ok(g) => g,
        Err(std::sync::TryLockError::Poisoned(e)) => e.into_inner(),
        Err(std::sync::TryLockError::WouldBlock) => return Ok(json!({ "busy": true, "matched": [], "unmatched": [] })),
    };
    let (need, use_ocr) = {
        let c = db.0.lock().map_err(err)?;
        if retry {
            let _ = c.execute("DELETE FROM watch_seen WHERE status = 'unmatched'", []);
        }
        (watch_need(&c)?, setting(&c, "ocr") != "0")
    };
    let texts = watch_texts(need, use_ocr, 4);
    let c = db.0.lock().map_err(err)?;
    let mut res = watch_scan(&c, &texts)?;
    res["state"] = build_state(&c)?;
    Ok(res)
}

/// Разложить файлы ведомостей рапорта по его ожидающим службам: по названию службы в имени файла,
/// а если служба ждёт одна — все файлы ей. Возвращает службы, получившие файл, и нераспознанные файлы.
pub fn sort_sheets(c: &Connection, report_id: i64, paths: &[PathBuf]) -> Res<(Vec<String>, Vec<String>)> {
    let pend: Vec<(i64, Vec<String>, String)> = c
        .prepare("SELECT id, name FROM services s WHERE report_id = ?1 AND received_date IS NULL AND NOT EXISTS (SELECT 1 FROM files f WHERE f.service_id = s.id) ORDER BY position, id")
        .and_then(|mut st| st.query_map([report_id], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).map(|rows| rows.flatten().map(|(i, n)| (i, tokens(&n), n)).collect()))
        .map_err(err)?;
    let (mut done, mut left) = (Vec::new(), Vec::new());
    for p in paths {
        if !p.is_file() {
            continue;
        }
        let name_t = tokens(&p.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default());
        let named: Vec<_> = pend.iter().filter(|(_, t, _)| has_seq(&name_t, t)).collect();
        let target = match (named.len(), pend.len()) {
            (1, _) => Some(named[0]),
            (0, 1) => Some(&pend[0]),
            _ => None,
        };
        match target {
            Some((sid, _, name)) => {
                attach(c, "service", *sid, &[p.clone()])?;
                done.push(name.clone());
            }
            None => left.push(p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default()),
        }
    }
    Ok((done, left))
}

/// Перетаскивание рапорта на доске в «Выполненные»: выбрать файлы ведомостей и разложить их по службам.
#[tauri::command]
pub fn attach_sheets(window: WebviewWindow, db: State<Db>, report_id: i64) -> Res<Value> {
    let title = tr(&*db.0.lock().map_err(err)?, "Файлы ведомостей этого рапорта", "Файли відомостей цього рапорту");
    let paths = rfd::FileDialog::new().set_title(&title).set_parent(&window).pick_files().unwrap_or_default();
    let c = db.0.lock().map_err(err)?;
    let (done, left) = sort_sheets(&c, report_id, &paths)?;
    Ok(json!({ "picked": paths.len(), "done": done, "left": left, "state": build_state(&c)? }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scan_folder_reads_text_outside_lock() {
        let d = std::env::temp_dir().join(format!("raporty-test-watch-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(crate::SCHEMA).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        for col in ["reports ADD COLUMN archive_path TEXT", "files ADD COLUMN orig_path TEXT", "files ADD COLUMN kind TEXT NOT NULL DEFAULT ''", "reports ADD COLUMN order_date TEXT", "reports ADD COLUMN packed_at TEXT"] {
            c.execute_batch(&format!("ALTER TABLE {col}")).unwrap();
        }
        extra::migrate(&c).unwrap();
        c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('watch_dir', ?1)", [d.to_string_lossy()]).unwrap();
        c.execute("INSERT INTO reports(id, number, title, sent_date, note, created_at) VALUES (1, '145/2', '', '2026-12-01', '', '2026-12-01')", []).unwrap();
        c.execute("INSERT INTO services(id, report_id, name, position) VALUES (10, 1, 'ЗББ', 0), (11, 1, 'РАО', 1)", []).unwrap();
        std::fs::write(d.join("145-2 ЗББ.txt"), "текст").unwrap();
        std::fs::write(d.join("scan1.txt"), "Відомість до рапорту 145/2 служба РАО").unwrap();
        // по имени ясен только первый; без текста второй ждёт, а не считается нераспознанным
        assert_eq!(watch_need(&c).unwrap(), vec![d.join("scan1.txt")]);
        let r = watch_scan(&c, &HashMap::new()).unwrap();
        assert_eq!((r["matched"].as_array().unwrap().len(), r["unmatched"].as_array().unwrap().len(), r["more"].as_i64()), (1, 0, Some(1)));
        let texts = watch_texts(watch_need(&c).unwrap(), false, 4);
        let r = watch_scan(&c, &texts).unwrap();
        assert_eq!(r["matched"][0]["service"], "РАО");
        assert!(watch_need(&c).unwrap().is_empty());
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn orders_match_by_number() {
        let list = vec![(1, tokens("145/2")), (2, tokens("145")), (3, tokens("7")), (4, tokens("8"))];
        assert!(is_order(&tokens("Наказ 145-2 ЗББ")));
        assert!(is_order(&tokens("копія наказу")));
        assert!(!is_order(&tokens("Відомість 145 РАО")));
        assert_eq!(match_order(&list, &tokens("Наказ до рапорту 145/2")), Some(1));
        assert_eq!(match_order(&list, &tokens("наказ 145")), Some(2));
        // однословные номера «7» и «8» в одном тексте — неоднозначно
        assert_eq!(match_order(&list, &tokens("наказ 7 від 8 грудня")), None);
    }

    fn pend(id: i64, num: &str, svcs: &[&str]) -> Pending {
        Pending { report_id: id, number: tokens(num), services: svcs.iter().enumerate().map(|(i, n)| (id * 10 + i as i64, tokens(n), n.to_string())).collect() }
    }

    #[test]
    fn matches_by_file_name() {
        let list = vec![pend(1, "145/2", &["ЗББ", "РЕЧОВА"]), pend(2, "145", &["ЗББ"]), pend(3, "77", &["ПММ"])];
        // номер и служба в имени
        assert_eq!(match_file(&list, &tokens("Рапорт 145-2 ЗББ"), None).map(|m| m.1), Some(10));
        // «145» без «2» — другой рапорт
        assert_eq!(match_file(&list, &tokens("145 збб скан"), None).map(|m| m.1), Some(20));
        // у рапорта одна служба — название не обязательно
        assert_eq!(match_file(&list, &tokens("відомість до 77"), None).map(|m| m.1), Some(30));
        // две службы и ни одна не названа — не угадываем
        assert!(match_file(&list, &tokens("145_2"), None).is_none());
        // «1452» — не «145 2»
        assert!(match_file(&list, &tokens("1452 ЗББ"), None).is_none());
        // служба нашлась в тексте документа
        assert_eq!(match_file(&list, &tokens("145_2"), Some(&tokens("Відомість речова служба"))).map(|m| m.1), Some(11));
    }

    #[test]
    fn backup_keeps_last_copies() {
        let dir = std::env::temp_dir().join(format!("raporty-bk-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(crate::SCHEMA).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        c.execute("UPDATE settings SET value = ?1 WHERE key = 'backup_dir'", [dir.to_string_lossy()]).unwrap();
        c.execute("UPDATE settings SET value = '2' WHERE key = 'backup_keep'", []).unwrap();
        c.execute("INSERT INTO settings(key, value) VALUES ('ical_pass', 'secret')", []).unwrap();
        for name in ["raporty-2020-01-01_000000.db", "raporty-2020-01-02_000000.db", "other.db"] {
            std::fs::write(dir.join(name), b"x").unwrap();
        }
        let r = backup_now(&c, false).unwrap();
        assert_eq!(r["count"], 2);
        assert!(!dir.join("raporty-2020-01-01_000000.db").exists());
        assert!(dir.join("other.db").exists());
        // второй раз за день без force — пропуск
        assert_eq!(backup_now(&c, false).unwrap()["skipped"], "today");
        let copy = Connection::open(r["path"].as_str().unwrap()).unwrap();
        let pass: Option<String> = copy.query_row("SELECT value FROM settings WHERE key='ical_pass'", [], |r| r.get(0)).ok();
        assert!(pass.is_none());
        drop(copy);
        let _ = std::fs::remove_dir_all(&dir);
    }
}

// ---------- виджет для iPhone (Scriptable) ----------

/// Папка Scriptable в iCloud Drive на этом компьютере (появляется, когда Scriptable установлен
/// на iPhone и включён iCloud Drive в «iCloud для Windows»), и сам iCloud Drive.
#[tauri::command]
pub fn widget_detect() -> Value {
    #[cfg(target_os = "macos")]
    let (icloud, scr) = {
        // в macOS iCloud Drive встроен: общие файлы и папки приложений лежат рядом в Mobile Documents
        let docs = PathBuf::from(std::env::var_os("HOME").unwrap_or_default()).join("Library").join("Mobile Documents");
        (docs.join("com~apple~CloudDocs"), docs.join("iCloud~dk~simonbs~Scriptable").join("Documents"))
    };
    #[cfg(not(target_os = "macos"))]
    let (icloud, scr) = {
        let icloud = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_default()).join("iCloudDrive");
        let scr = icloud.join("iCloud~dk~simonbs~Scriptable");
        (icloud, scr)
    };
    let show = |p: &Path| if p.is_dir() { json!(p.to_string_lossy()) } else { Value::Null };
    json!({ "scriptable": show(&scr), "icloud": show(&icloud) })
}

/// Копии сводки, которые делает iCloud: «RaportKontrol 12.json», «RaportKontrol(1).json»,
/// и временный файл прежних версий.
fn widget_copy_name(n: &str) -> bool {
    if n == "RaportKontrol.json.tmp" {
        return true;
    }
    let Some(mid) = n.strip_prefix("RaportKontrol").and_then(|x| x.strip_suffix(".json")) else { return false };
    let num = mid.strip_prefix(' ').or_else(|| mid.strip_prefix('(').and_then(|x| x.strip_suffix(')')));
    num.is_some_and(|x| !x.is_empty() && x.bytes().all(|b| b.is_ascii_digit()))
}

#[cfg(test)]
mod widget_tests {
    #[test]
    fn copy_names() {
        for n in ["RaportKontrol 2.json", "RaportKontrol 107.json", "RaportKontrol(1).json", "RaportKontrol.json.tmp"] {
            assert!(super::widget_copy_name(n), "{n}");
        }
        for n in ["RaportKontrol.json", "Raport-Kontrol.js", "RaportKontrol .json", "RaportKontrol x.json", "RaportKontrol 1.json.bak", "rk-emblem.png", "RaportKontrol().json"] {
            assert!(!super::widget_copy_name(n), "{n}");
        }
    }
}

/// Записать сводку и скрипт виджета в выбранную папку. Сводка пишется через временный файл,
/// чтобы iCloud не выгрузил половину; скрипт перезаписывается, только если изменился.
#[tauri::command]
pub fn widget_write(db: State<Db>, data: String, script: String, images: Option<HashMap<String, String>>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let dir = setting(&c, "widget_dir");
    if dir.is_empty() {
        return Ok(json!({ "ok": false }));
    }
    let d = Path::new(&dir);
    if !d.is_dir() {
        return Err(tr(&c, "Папка виджета недоступна", "Папка віджета недоступна"));
    }
    // Пишем прямо в RaportKontrol.json. Раньше писали во временный файл и переименовывали
    // поверх: iCloud для Windows принимал это за конфликт и складывал записи в
    // «RaportKontrol 12.json», а сам RaportKontrol.json на iPhone переставал обновляться.
    std::fs::write(d.join("RaportKontrol.json"), data.as_bytes()).map_err(err)?;
    // убираем такие копии и старый временный файл — это только наши сводки для виджета
    if let Ok(rd) = std::fs::read_dir(d) {
        for e in rd.flatten() {
            if widget_copy_name(&e.file_name().to_string_lossy()) {
                let _ = std::fs::remove_file(e.path());
            }
        }
    }
    // эмблема и фон в цветах темы (base64 из интерфейса); пишем только известные имена и только изменённые
    for (name, b64) in images.unwrap_or_default() {
        if !["rk-emblem.png", "rk-bg-small.jpg", "rk-bg-medium.jpg", "rk-bg-large.jpg"].contains(&name.as_str()) {
            continue;
        }
        use base64::Engine;
        let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64.as_bytes()) else { continue };
        let p = d.join(&name);
        if std::fs::read(&p).ok().as_deref() != Some(bytes.as_slice()) {
            std::fs::write(&p, &bytes).map_err(err)?;
        }
    }
    let sp = d.join("Raport-Kontrol.js");
    if std::fs::read_to_string(&sp).ok().as_deref() != Some(script.as_str()) {
        std::fs::write(&sp, script.as_bytes()).map_err(err)?;
    }
    let at = Local::now().format("%Y-%m-%dT%H:%M:%S").to_string();
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('widget_last', ?1)", [&at]).map_err(err)?;
    Ok(json!({ "ok": true, "at": at }))
}
