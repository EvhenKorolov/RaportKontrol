//! Apple Календарь (iCloud) по протоколу CalDAV: вход по Apple ID и паролю для приложений
//! (account.apple.com → «Вход и безопасность» → «Пароли для приложений»). Регистрировать своё
//! приложение, как у Google, не нужно. Программа создаёт в iCloud отдельный календарь «Рапорт-Контроль»,
//! он сам появляется на iPhone, iPad и Mac. События — те же, что и для Google (`gcal::desired`).

use std::collections::HashMap;
use std::time::Duration;

use base64::Engine;
use chrono::{DateTime, NaiveDate, Utc};
use rusqlite::{params, Connection};
use serde_json::Value;
use tauri::Manager;

use super::{build_state, err, setting, Db, Res};

const ROOT: &str = "https://caldav.icloud.com";
pub const SCHEMA: &str = "CREATE TABLE IF NOT EXISTS ical_events (key TEXT PRIMARY KEY, href TEXT NOT NULL, body TEXT NOT NULL);";

fn set(c: &Connection, k: &str, v: &str) -> Res<()> {
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?1, ?2)", params![k, v]).map(|_| ()).map_err(err)
}

fn uk(c: &Connection) -> bool {
    setting(c, "lang") == "uk"
}

struct Dav {
    agent: ureq::Agent,
    auth: String,
    ukr: bool,
}

impl Dav {
    fn new(user: &str, pass: &str, ukr: bool) -> Self {
        let token = base64::engine::general_purpose::STANDARD.encode(format!("{}:{}", user.trim(), pass.trim().replace(' ', "")));
        Dav { agent: ureq::AgentBuilder::new().timeout(Duration::from_secs(25)).redirects(0).build(), auth: format!("Basic {token}"), ukr }
    }

    fn fail(&self, e: ureq::Error) -> String {
        match e {
            ureq::Error::Status(401, _) => if self.ukr {
                "iCloud не прийняв Apple ID або пароль. Потрібен саме пароль для застосунків (account.apple.com → «Вхід і безпека»), а не звичайний пароль Apple ID."
            } else {
                "iCloud не принял Apple ID или пароль. Нужен именно пароль для приложений (account.apple.com → «Вход и безопасность»), а не обычный пароль Apple ID."
            }
            .into(),
            ureq::Error::Status(code, r) => format!("iCloud HTTP {code}: {}", r.into_string().unwrap_or_default().chars().take(200).collect::<String>()),
            other => format!("iCloud: {other}"),
        }
    }

    /// Запрос с ручным переходом по перенаправлениям (iCloud отправляет на свой сервер pNN-caldav).
    fn call(&self, method: &str, url: &str, depth: Option<&str>, ctype: &str, body: &str) -> Result<(String, String), ureq::Error> {
        let mut url = url.to_string();
        for _ in 0..4 {
            let mut req = self.agent.request(method, &url).set("Authorization", &self.auth);
            if let Some(d) = depth {
                req = req.set("Depth", d);
            }
            if !ctype.is_empty() {
                req = req.set("Content-Type", ctype);
            }
            let resp = if body.is_empty() { req.call()? } else { req.send_string(body)? };
            if (300..400).contains(&resp.status()) {
                if let Some(loc) = resp.header("Location") {
                    url = absolute(&url, loc);
                    continue;
                }
            }
            return Ok((url, resp.into_string().unwrap_or_default()));
        }
        Ok((url, String::new()))
    }

    fn propfind(&self, url: &str, depth: &str, props: &str) -> Result<(String, String), ureq::Error> {
        let body = format!(r#"<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop>{props}</d:prop></d:propfind>"#);
        self.call("PROPFIND", url, Some(depth), "application/xml; charset=utf-8", &body)
    }
}

/// Абсолютный адрес из ответа сервера (href бывает и полным, и относительным).
fn absolute(base: &str, href: &str) -> String {
    if href.starts_with("http://") || href.starts_with("https://") {
        return href.to_string();
    }
    let origin_end = base.find("://").map(|i| i + 3).and_then(|i| base[i..].find('/').map(|j| i + j)).unwrap_or(base.len());
    format!("{}{}", &base[..origin_end], if href.starts_with('/') { href.to_string() } else { format!("/{href}") })
}

/// Содержимое первого элемента с таким локальным именем (префикс пространства имён не важен).
fn xml_inner<'a>(xml: &'a str, local: &str) -> Option<&'a str> {
    let mut from = 0;
    while let Some(i) = xml[from..].find('<').map(|i| i + from) {
        let rest = &xml[i + 1..];
        let name_end = rest.find(|c: char| c == '>' || c == ' ' || c == '/' || c == '\t' || c == '\n' || c == '\r').unwrap_or(rest.len());
        let name = &rest[..name_end];
        let ln = name.rsplit(':').next().unwrap_or(name);
        if ln == local && !name.starts_with('/') {
            let open_end = i + 1 + rest.find('>')?;
            if xml[..open_end].ends_with('/') {
                return Some("");
            }
            let body = &xml[open_end + 1..];
            // ближайший закрывающий тег с тем же локальным именем
            let mut j = 0;
            while let Some(k) = body[j..].find("</").map(|k| k + j) {
                let tail = &body[k + 2..];
                let e = tail.find('>')?;
                let n = &tail[..e];
                if n.rsplit(':').next() == Some(local) {
                    return Some(&body[..k]);
                }
                j = k + 2;
            }
            return None;
        }
        from = i + 1;
    }
    None
}

fn decode_xml(s: &str) -> String {
    s.trim().replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'")
}

/// Найти (или создать) календарь «Рапорт-Контроль» и вернуть его адрес.
fn discover(dav: &Dav) -> Result<String, ureq::Error> {
    let (url, xml) = dav.propfind(&format!("{ROOT}/"), "0", "<d:current-user-principal/>")?;
    let principal = xml_inner(&xml, "current-user-principal").and_then(|p| xml_inner(p, "href")).map(decode_xml).unwrap_or_default();
    let principal = absolute(&url, &principal);
    let (purl, xml) = dav.propfind(&principal, "0", "<c:calendar-home-set/>")?;
    let home = xml_inner(&xml, "calendar-home-set").and_then(|p| xml_inner(p, "href")).map(decode_xml).unwrap_or_default();
    let mut home = absolute(&purl, &home);
    if !home.ends_with('/') {
        home.push('/');
    }
    let cal = format!("{home}raport-kontrol/");
    match dav.propfind(&cal, "0", "<d:resourcetype/>") {
        Ok(_) => Ok(cal),
        Err(ureq::Error::Status(404, _)) => {
            let name = if dav.ukr { "Рапорт-Контроль" } else { "Рапорт-Контроль" };
            let body = format!(
                r#"<?xml version="1.0" encoding="utf-8"?><c:mkcalendar xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/"><d:set><d:prop><d:displayname>{name}</d:displayname><a:calendar-color>#3B82F6FF</a:calendar-color><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>"#
            );
            dav.call("MKCALENDAR", &cal, None, "application/xml; charset=utf-8", &body)?;
            Ok(cal)
        }
        Err(e) => Err(e),
    }
}

fn connect_blocking(app: &tauri::AppHandle, user: String, pass: String) -> Res<Value> {
    let ukr = {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        uk(&c)
    };
    if user.trim().is_empty() || pass.trim().is_empty() {
        return Err(if ukr { "Вкажіть Apple ID і пароль для застосунків" } else { "Укажите Apple ID и пароль для приложений" }.into());
    }
    let dav = Dav::new(&user, &pass, ukr);
    let cal = discover(&dav).map_err(|e| dav.fail(e))?;
    let db = app.state::<Db>();
    let c = db.0.lock().map_err(err)?;
    set(&c, "ical_user", user.trim())?;
    set(&c, "ical_pass", &pass.trim().replace(' ', ""))?;
    set(&c, "ical_cal", &cal)?;
    set(&c, "ical_status", "")?;
    if setting(&c, "gcal_since").is_empty() {
        set(&c, "gcal_since", &super::today())?;
    }
    c.execute("DELETE FROM ical_events", []).map_err(err)?;
    build_state(&c)
}

#[tauri::command]
pub async fn ical_connect(app: tauri::AppHandle, user: String, pass: String) -> Res<Value> {
    let a = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || connect_blocking(&a, user, pass)).await.map_err(err)??;
    super::gcal::request_sync(app);
    Ok(res)
}

#[tauri::command]
pub fn ical_disconnect(db: tauri::State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    for k in ["ical_user", "ical_pass", "ical_cal", "ical_status"] {
        set(&c, k, "")?;
    }
    c.execute("DELETE FROM ical_events", []).map_err(err)?;
    build_state(&c)
}

/// Открыть страницу Apple, где создаётся пароль для приложений.
#[tauri::command]
pub fn ical_open_apple() {
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", "https://account.apple.com/account/manage/section/security"])
        .creation_flags(0x0800_0000)
        .spawn();
}

pub fn connected(c: &Connection) -> bool {
    !setting(c, "ical_pass").is_empty()
}

// ---------- событие в формате iCalendar ----------

fn esc(s: &str) -> String {
    s.replace('\\', "\\\\").replace(';', "\\;").replace(',', "\\,").replace("\r\n", "\\n").replace('\n', "\\n")
}

/// Строки длиннее 75 байт переносятся (RFC 5545), не разрывая символы UTF-8.
fn fold(line: &str) -> String {
    let mut out = String::new();
    let mut len = 0;
    for ch in line.chars() {
        let w = ch.len_utf8();
        if len + w > 74 {
            out.push_str("\r\n ");
            len = 1;
        }
        out.push(ch);
        len += w;
    }
    out
}

fn ics_date(d: &str) -> String {
    d.replace('-', "")
}

fn ics_time(dt: &str) -> Option<String> {
    DateTime::parse_from_rfc3339(dt).ok().map(|t| t.with_timezone(&Utc).format("%Y%m%dT%H%M%SZ").to_string())
}

pub fn uid(key: &str) -> String {
    format!("raport-kontrol-{}", key.replace(':', "-"))
}

/// Событие Google (то, что строит `gcal::desired`) → VCALENDAR.
pub fn to_ics(key: &str, ev: &Value) -> String {
    let mut l = vec!["BEGIN:VCALENDAR".to_string(), "VERSION:2.0".into(), "PRODID:-//Raport-Kontrol//RU".into(), "CALSCALE:GREGORIAN".into(), "BEGIN:VEVENT".into()];
    l.push(format!("UID:{}", uid(key)));
    l.push(format!("DTSTAMP:{}", Utc::now().format("%Y%m%dT%H%M%SZ")));
    if let Some(d) = ev["start"]["date"].as_str() {
        l.push(format!("DTSTART;VALUE=DATE:{}", ics_date(d)));
        let end = ev["end"]["date"].as_str().map(String::from).unwrap_or_else(|| {
            NaiveDate::parse_from_str(d, "%Y-%m-%d").ok().and_then(|x| x.succ_opt()).map(|x| x.format("%Y-%m-%d").to_string()).unwrap_or_default()
        });
        l.push(format!("DTEND;VALUE=DATE:{}", ics_date(&end)));
        l.push("TRANSP:TRANSPARENT".into());
    } else if let Some(s) = ev["start"]["dateTime"].as_str().and_then(ics_time) {
        l.push(format!("DTSTART:{s}"));
        if let Some(e) = ev["end"]["dateTime"].as_str().and_then(ics_time) {
            l.push(format!("DTEND:{e}"));
        }
    }
    l.push(format!("SUMMARY:{}", esc(ev["summary"].as_str().unwrap_or(""))));
    if let Some(d) = ev["description"].as_str() {
        l.push(format!("DESCRIPTION:{}", esc(d)));
    }
    for m in ev["reminders"]["overrides"].as_array().into_iter().flatten() {
        let min = m["minutes"].as_i64().unwrap_or(0);
        l.push("BEGIN:VALARM".into());
        l.push("ACTION:DISPLAY".into());
        l.push(format!("DESCRIPTION:{}", esc(ev["summary"].as_str().unwrap_or(""))));
        l.push(format!("TRIGGER:-PT{min}M"));
        l.push("END:VALARM".into());
    }
    l.push("END:VEVENT".into());
    l.push("END:VCALENDAR".into());
    l.iter().map(|x| fold(x)).collect::<Vec<_>>().join("\r\n") + "\r\n"
}

/// Сравнение без DTSTAMP — иначе каждое событие казалось бы изменившимся.
fn stable(ics: &str) -> String {
    ics.lines().filter(|l| !l.starts_with("DTSTAMP:")).collect::<Vec<_>>().join("\n")
}

pub fn sync_once(app: &tauri::AppHandle) -> Res<(usize, usize, usize)> {
    let (want, have, cal, user, pass, ukr) = {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        let state = build_state(&c)?;
        let want: HashMap<String, Value> = super::gcal::desired(&state, &c);
        let mut have: HashMap<String, (String, String)> = HashMap::new();
        let mut st = c.prepare("SELECT key, href, body FROM ical_events").map_err(err)?;
        for row in st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))).map_err(err)? {
            let (k, h, b) = row.map_err(err)?;
            have.insert(k, (h, b));
        }
        (want, have, setting(&c, "ical_cal"), setting(&c, "ical_user"), setting(&c, "ical_pass"), uk(&c))
    };
    let dav = Dav::new(&user, &pass, ukr);
    // календарь могли удалить на iPhone — создаём заново
    let cal = match dav.propfind(&cal, "0", "<d:resourcetype/>") {
        Ok(_) => cal,
        Err(ureq::Error::Status(404, _)) => {
            let fresh = discover(&dav).map_err(|e| dav.fail(e))?;
            let db = app.state::<Db>();
            let c = db.0.lock().map_err(err)?;
            set(&c, "ical_cal", &fresh)?;
            c.execute("DELETE FROM ical_events", []).map_err(err)?;
            return sync_again(app);
        }
        Err(e) => return Err(dav.fail(e)),
    };
    let save = |k: &str, h: &str, b: &str| -> Res<()> {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        c.execute("INSERT OR REPLACE INTO ical_events(key, href, body) VALUES (?1, ?2, ?3)", params![k, h, b]).map_err(err)?;
        Ok(())
    };
    let (mut made, mut changed, mut gone) = (0, 0, 0);
    let mut keys: Vec<&String> = want.keys().collect();
    keys.sort();
    for k in keys {
        let ics = to_ics(k, &want[k]);
        let st = stable(&ics);
        let href = format!("{cal}{}.ics", uid(k));
        match have.get(k) {
            Some((_, b)) if *b == st => continue,
            Some(_) => changed += 1,
            None => made += 1,
        }
        dav.call("PUT", &href, None, "text/calendar; charset=utf-8", &ics).map_err(|e| dav.fail(e))?;
        save(k, &href, &st)?;
    }
    for (k, (href, _)) in &have {
        if want.contains_key(k) {
            continue;
        }
        match dav.call("DELETE", href, None, "", "") {
            Ok(_) | Err(ureq::Error::Status(404 | 410, _)) => {
                let db = app.state::<Db>();
                let c = db.0.lock().map_err(err)?;
                c.execute("DELETE FROM ical_events WHERE key=?1", [k]).map_err(err)?;
                gone += 1;
            }
            Err(e) => return Err(dav.fail(e)),
        }
    }
    Ok((made, changed, gone))
}

fn sync_again(app: &tauri::AppHandle) -> Res<(usize, usize, usize)> {
    sync_once(app)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn xml_parsing() {
        let x = r#"<?xml version="1.0"?><multistatus xmlns="DAV:"><response><href>/</href><propstat><prop><current-user-principal xmlns="DAV:"><href xmlns="DAV:">/123456/principal/</href></current-user-principal></prop></propstat></response></multistatus>"#;
        assert_eq!(xml_inner(x, "current-user-principal").and_then(|p| xml_inner(p, "href")), Some("/123456/principal/"));
        let y = r#"<d:multistatus xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav"><d:response><d:propstat><d:prop><cal:calendar-home-set><d:href>https://p42-caldav.icloud.com:443/123456/calendars/</d:href></cal:calendar-home-set></d:prop></d:propstat></d:response></d:multistatus>"#;
        assert_eq!(xml_inner(y, "calendar-home-set").and_then(|p| xml_inner(p, "href")), Some("https://p42-caldav.icloud.com:443/123456/calendars/"));
        assert_eq!(absolute("https://caldav.icloud.com/", "/1/principal/"), "https://caldav.icloud.com/1/principal/");
        assert_eq!(absolute("https://p42-caldav.icloud.com:443/1/calendars/", "https://x.y/z"), "https://x.y/z");
    }

    #[test]
    fn ics_events() {
        let all_day = json!({ "summary": "✓ Ведомость ЗББ — Рапорт № 1, 2", "description": "a;b\nc", "start": { "date": "2026-12-02" }, "end": { "date": "2026-12-03" } });
        let s = to_ics("svc:7", &all_day);
        assert!(s.contains("UID:raport-kontrol-svc-7\r\n"));
        assert!(s.contains("DTSTART;VALUE=DATE:20261202\r\n"));
        assert!(s.contains("DTEND;VALUE=DATE:20261203\r\n"));
        assert!(s.contains("SUMMARY:✓ Ведомость ЗББ — Рапорт № 1\\, 2"));
        assert!(s.contains("DESCRIPTION:a\\;b\\nc"));
        let timed = json!({ "summary": "⚖ Сделать приказ", "start": { "dateTime": "2026-12-10T09:00:00+02:00" }, "end": { "dateTime": "2026-12-10T09:30:00+02:00" },
            "reminders": { "overrides": [{ "minutes": 0 }, { "minutes": 60 }] } });
        let t = to_ics("ord:1", &timed);
        assert!(t.contains("DTSTART:20261210T070000Z"));
        assert!(t.contains("TRIGGER:-PT60M"));
        // длинные строки переносятся, каждая не длиннее 75 байт
        let long = json!({ "summary": "Ж".repeat(80), "start": { "date": "2026-12-02" } });
        assert!(to_ics("rep:1", &long).split("\r\n").all(|l| l.len() <= 75));
        assert_eq!(stable("A\nDTSTAMP:1\nB"), stable("A\nDTSTAMP:2\nB"));
    }
}
