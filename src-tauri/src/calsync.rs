//! Календарь: какие события должны быть в календаре (рапорт отправлен, ведомость получена, пакет собран,
//! напоминание «сделать приказ», когда собраны все ведомости) и фоновая синхронизация с Apple Календарём.
//!
//! Синхронизация идёт «по состоянию»: из базы строится список нужных событий, он сравнивается с тем,
//! что уже отправлено в календарь, и в календарь уходят только различия.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};

use chrono::{Local, NaiveDate};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use tauri::{Emitter, Manager};

use super::{err, setting, Db, Res};

static SYNCING: AtomicBool = AtomicBool::new(false);
static AGAIN: AtomicBool = AtomicBool::new(false);

fn set(c: &Connection, k: &str, v: &str) -> Res<()> {
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?1, ?2)", params![k, v]).map(|_| ()).map_err(err)
}

fn uk(c: &Connection) -> bool {
    setting(c, "lang") == "uk"
}

/// Запросить синхронизацию: выполняется в фоне; если она уже идёт — повторится сразу после.
#[tauri::command]
pub fn cal_sync(app: tauri::AppHandle) {
    request_sync(app);
}

/// Выгрузить в календарь и всю прежнюю историю (а не только события с момента подключения).
#[tauri::command]
pub fn cal_all_history(app: tauri::AppHandle, db: tauri::State<Db>) -> Res<()> {
    {
        let c = db.0.lock().map_err(err)?;
        set(&c, "gcal_since", "0000-00-00")?;
    }
    request_sync(app);
    Ok(())
}

pub fn request_sync(app: tauri::AppHandle) {
    if SYNCING.swap(true, Ordering::SeqCst) {
        AGAIN.store(true, Ordering::SeqCst);
        return;
    }
    std::thread::spawn(move || loop {
        AGAIN.store(false, Ordering::SeqCst);
        let apple = app.state::<Db>().0.lock().map(|c| super::caldav::connected(&c)).unwrap_or(false);
        if apple {
            let res = super::caldav::sync_once(&app);
            let msg = status_text(&app, &res);
            { let st = app.state::<Db>(); let Ok(c) = st.0.lock();
                let _ = set(&c, "ical_status", &msg);
            }
            let _ = app.emit("ical", msg);
        }
        if !AGAIN.load(Ordering::SeqCst) {
            SYNCING.store(false, Ordering::SeqCst);
            // запрос мог прийти между проверкой и сбросом флага
            if AGAIN.swap(false, Ordering::SeqCst) && !SYNCING.swap(true, Ordering::SeqCst) {
                continue;
            }
            break;
        }
    });
}

fn status_text(app: &tauri::AppHandle, res: &Res<(usize, usize, usize)>) -> String {
    match res {
        Ok((made, changed, gone)) => {
            let ukr = app.state::<Db>().0.lock().map(|c| uk(&c)).unwrap_or(false);
            let time = Local::now().format("%H:%M").to_string();
            if ukr {
                format!("ok|{time} · додано {made}, змінено {changed}, прибрано {gone}")
            } else {
                format!("ok|{time} · добавлено {made}, изменено {changed}, убрано {gone}")
            }
        }
        Err(e) => format!("err|{e}"),
    }
}


fn next_day(d: &str) -> String {
    NaiveDate::parse_from_str(d, "%Y-%m-%d").ok().and_then(|x| x.succ_opt()).map(|x| x.format("%Y-%m-%d").to_string()).unwrap_or_else(|| d.to_string())
}

fn ru_date(d: &str) -> String {
    NaiveDate::parse_from_str(d, "%Y-%m-%d").map(|x| x.format("%d.%m.%Y").to_string()).unwrap_or_else(|_| d.to_string())
}

fn report_name(r: &Value, ukr: bool) -> String {
    let n = r["number"].as_str().unwrap_or("").trim();
    if n.is_empty() {
        format!("{} {}", if ukr { "Рапорт від" } else { "Рапорт от" }, ru_date(r["sent_date"].as_str().unwrap_or("")))
    } else if n.to_lowercase().starts_with("рапорт") {
        n.to_string()
    } else {
        format!("Рапорт № {n}")
    }
}

fn all_day(summary: String, description: String, date: &str, color: &str, key: &str) -> Value {
    json!({
        "summary": summary, "description": description, "colorId": color,
        "start": { "date": date }, "end": { "date": next_day(date) },
        "transparency": "transparent",
        "reminders": { "useDefault": false, "overrides": [] },
        "extendedProperties": { "private": { "raportKontrol": key } },
    })
}

/// Список событий, которые должны быть в календаре сейчас: ключ → тело события.
pub fn desired(state: &Value, c: &Connection) -> HashMap<String, Value> {
    let ukr = uk(c);
    let lang = setting(c, "lang");
    let tx = |ru: &'static str, uk: &'static str, en: &'static str| match lang.as_str() { "uk" => uk, "en" => en, _ => ru };
    let since = setting(c, "gcal_since");
    let on = |k: &str| setting(c, k) != "0";
    let today = super::today();
    let mut out = HashMap::new();
    for r in state["reports"].as_array().into_iter().flatten() {
        let id = r["id"].as_i64().unwrap_or(0);
        let name = report_name(r, ukr);
        let sent = r["sent_date"].as_str().unwrap_or("");
        let created = r["created_at"].as_str().unwrap_or("");
        let title = r["title"].as_str().unwrap_or("").trim();
        let svcs: Vec<&Value> = r["services"].as_array().map(|v| v.iter().collect()).unwrap_or_default();
        let names = svcs.iter().filter_map(|s| s["name"].as_str()).collect::<Vec<_>>().join(", ");

        if on("gcal_rep") && (sent >= since.as_str() || created.get(..10).unwrap_or("") >= since.as_str()) && !sent.is_empty() {
            let mut d = String::new();
            if !title.is_empty() {
                d += &format!("{}: {title}\n", if ukr { "Тема" } else { "Тема" });
            }
            d += &format!("{}: {names}\n\nРапорт-Контроль", if ukr { "Служби" } else { "Службы" });
            out.insert(format!("rep:{id}"), all_day(format!("📄 {name} — {}", if ukr { "відправлено" } else { "отправлен" }), d, sent, "9", &format!("rep:{id}")));
        }
        if on("gcal_svc") {
            for s in &svcs {
                let (Some(sid), Some(got)) = (s["id"].as_i64(), s["received_date"].as_str()) else { continue };
                if got < since.as_str() {
                    continue;
                }
                let sn = s["name"].as_str().unwrap_or("");
                let days = s["days"].as_i64().map(|d| if ukr { format!(" · {d} дн.") } else { format!(" · {d} дн.") }).unwrap_or_default();
                let d = format!("{}: {name}\n{}: {}{days}\n\nРапорт-Контроль", if ukr { "Рапорт" } else { "Рапорт" }, if ukr { "Відправлено" } else { "Отправлен" }, ru_date(sent));
                out.insert(format!("svc:{sid}"), all_day(format!("✓ {} {sn} — {name}", if ukr { "Відомість" } else { "Ведомость" }), d, got, "10", &format!("svc:{sid}")));
            }
        }
        if on("gcal_pack") {
            if let Some(p) = r["packed_at"].as_str().filter(|p| p.len() >= 10 && &p[..10] >= since.as_str()) {
                let folder = r["archive_path"].as_str().and_then(|a| std::path::Path::new(a).file_name()).map(|f| f.to_string_lossy().to_string()).unwrap_or_default();
                let d = format!("{}: {folder}\n\nРапорт-Контроль", if ukr { "Папка" } else { "Папка" });
                out.insert(format!("pack:{id}"), all_day(format!("🗀 {} — {name}", if ukr { "Пакет зібрано" } else { "Пакет собран" }), d, &p[..10], "5", &format!("pack:{id}")));
            }
        }
        // все ведомости собраны, приказа нет — напоминание на 9:00 (не раньше сегодняшнего дня,
        // чтобы календарь показал его: событие «переезжает» на следующий день, пока приказ не прикреплён)
        if on("gcal_ord") && r["complete"] == true && r["has_order"] != true {
            let last = svcs.iter().filter_map(|s| s["received_date"].as_str()).max().unwrap_or(sent);
            let mut day = next_day(last);
            if day < today {
                day = today.clone();
            }
            let off = Local::now().format("%:z").to_string();
            let d = format!(
                "{}\n{}: {names}\n\nРапорт-Контроль",
                if ukr { "Усі відомості зібрано — підготуйте наказ і прикріпіть його в програмі." } else { "Все ведомости собраны — подготовьте приказ и прикрепите его в программе." },
                if ukr { "Служби" } else { "Службы" }
            );
            out.insert(
                format!("ord:{id}"),
                json!({
                    "summary": format!("⚖ {} — {name}", if ukr { "Зробити наказ" } else { "Сделать приказ" }),
                    "description": d, "colorId": "11",
                    "start": { "dateTime": format!("{day}T09:00:00{off}") }, "end": { "dateTime": format!("{day}T09:30:00{off}") },
                    "reminders": { "useDefault": false, "overrides": [{ "method": "popup", "minutes": 0 }, { "method": "popup", "minutes": 60 }] },
                    "extendedProperties": { "private": { "raportKontrol": format!("ord:{id}") } },
                }),
            );
        }
        // срок ведомости: событие на день срока в 9:00 с напоминанием накануне и в сам день —
        // на iPhone и Apple Watch приходит уведомление, пока ведомость не получена
        if on("gcal_due") {
            for s in &svcs {
                if !s["received_date"].is_null() || s["overdue"] == true {
                    continue;
                }
                let Some(sid) = s["id"].as_i64() else { continue };
                let due = match s["due_date"].as_str() {
                    Some(d) => d.to_string(),
                    None => match (s["norm"].as_i64().filter(|n| *n > 0), NaiveDate::parse_from_str(sent, "%Y-%m-%d")) {
                        (Some(n), Ok(d0)) => (d0 + chrono::Duration::days(n)).format("%Y-%m-%d").to_string(),
                        _ => continue,
                    },
                };
                if due < today {
                    continue;
                }
                let sn = s["name"].as_str().unwrap_or("");
                let d = format!("{}: {name}\n{}: {}\n{}: {}\n\nРапорт-Контроль",
                    tx("Рапорт", "Рапорт", "Report"), tx("Отправлен", "Відправлено", "Sent"), ru_date(sent),
                    tx("Срок", "Строк", "Due"), ru_date(&due));
                out.insert(format!("due:{sid}"), timed(
                    format!("⏳ {} {sn} — {name}", tx("Срок ведомости", "Строк відомості", "Sheet due:")),
                    d, &due, "6", &format!("due:{sid}"), &[0, 1440]));
            }
        }
    }
    // просрочка: одно событие на службу сегодня в 9:00 («переезжает» на каждый новый день),
    // чтобы часы напоминали, пока ведомости не получены
    if on("gcal_late") {
        let mut by: std::collections::BTreeMap<String, Vec<String>> = Default::default();
        for r in state["reports"].as_array().into_iter().flatten() {
            for s in r["services"].as_array().into_iter().flatten() {
                if s["received_date"].is_null() && s["overdue"] == true {
                    let sn = s["name"].as_str().unwrap_or("").trim().to_uppercase();
                    let late = s["open_days"].as_i64().unwrap_or(0) - s["norm"].as_i64().unwrap_or(0);
                    by.entry(sn).or_default().push(format!("• {} — +{late} {}", report_name(r, ukr), tx("дн.", "дн.", "d")));
                }
            }
        }
        for (sn, list) in by {
            let d = format!("{}\n\nРапорт-Контроль", list.join("\n"));
            let key = format!("late:{sn}");
            out.insert(key.clone(), timed(
                format!("⚠ {sn}: {} {}", tx("просрочено ведомостей", "прострочено відомостей", "overdue sheets"), list.len()),
                d, &today, "11", &key, &[0]));
        }
    }
    out
}

/// Событие в 9:00 нужного дня с напоминаниями за `alarms` минут (0 — в момент начала).
fn timed(summary: String, description: String, day: &str, color: &str, key: &str, alarms: &[i64]) -> Value {
    let off = Local::now().format("%:z").to_string();
    json!({
        "summary": summary, "description": description, "colorId": color,
        "start": { "dateTime": format!("{day}T09:00:00{off}") }, "end": { "dateTime": format!("{day}T09:15:00{off}") },
        "reminders": { "useDefault": false, "overrides": alarms.iter().map(|m| json!({ "method": "popup", "minutes": m })).collect::<Vec<_>>() },
        "extendedProperties": { "private": { "raportKontrol": key } },
    })
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desired_events() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);").unwrap();
        c.execute_batch("INSERT INTO settings VALUES ('lang','uk'),('gcal_since','2026-12-01');").unwrap();
        let state = json!({ "reports": [
            { "id": 1, "number": "22.08.25", "title": "списання", "sent_date": "2026-12-02", "created_at": "2026-12-02T10:00:00",
              "complete": true, "has_order": false, "packed_at": "2026-12-05T12:00:00", "archive_path": "D:\\a\\22.08.25 (ЗББ)",
              "services": [ { "id": 7, "name": "ЗББ", "received_date": "2026-12-04", "days": 2 } ] },
            { "id": 2, "number": "старий", "sent_date": "2026-11-01", "created_at": "2026-11-01T10:00:00",
              "complete": false, "has_order": false, "services": [ { "id": 8, "name": "ІС", "received_date": null, "overdue": true, "open_days": 39, "norm": 10 } ] },
            { "id": 3, "number": "майбутній", "sent_date": "2100-01-01", "created_at": "2026-12-02T10:00:00",
              "complete": false, "has_order": false, "services": [ { "id": 9, "name": "ЗББ", "received_date": null, "overdue": false, "norm": 10 } ] },
        ]});
        let d = desired(&state, &c);
        let mut keys: Vec<_> = d.keys().cloned().collect();
        keys.sort();
        assert_eq!(keys, ["due:9", "late:ІС", "ord:1", "pack:1", "rep:1", "rep:3", "svc:7"]);
        assert_eq!(d["due:9"]["start"]["dateTime"].as_str().unwrap()[..16], *"2100-01-11T09:00");
        assert_eq!(d["due:9"]["reminders"]["overrides"][1]["minutes"], 1440);
        assert!(d["late:ІС"]["summary"].as_str().unwrap().contains("прострочено відомостей 1"));
        assert_eq!(d["rep:1"]["start"]["date"], "2026-12-02");
        assert_eq!(d["rep:1"]["end"]["date"], "2026-12-03");
        assert!(d["svc:7"]["summary"].as_str().unwrap().contains("Відомість ЗББ"));
        assert!(d["ord:1"]["summary"].as_str().unwrap().starts_with("⚖ Зробити наказ"));
        // приказ прикреплён — напоминания нет
        let mut s2 = state.clone();
        s2["reports"][0]["has_order"] = json!(true);
        assert!(!desired(&s2, &c).contains_key("ord:1"));
        // типы событий можно отключить
        c.execute_batch("INSERT INTO settings VALUES ('gcal_svc','0');").unwrap();
        assert!(!desired(&state, &c).contains_key("svc:7"));
    }
}

