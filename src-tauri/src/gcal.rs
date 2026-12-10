//! Google Календарь: вход через Google (OAuth 2.0 для настольных программ, PKCE + адрес 127.0.0.1)
//! и синхронизация событий: рапорт отправлен, ведомость получена, пакет собран,
//! напоминание «сделать приказ», когда собраны все ведомости.
//!
//! Синхронизация идёт «по состоянию»: из базы строится список нужных событий, он сравнивается с тем,
//! что уже отправлено в календарь (таблица gcal_events), и в календарь уходят только различия.

use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use base64::Engine;
use chrono::{Local, NaiveDate};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tauri::{Emitter, Manager};

use super::{build_state, err, setting, Db, Res};

const AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const API: &str = "https://www.googleapis.com/calendar/v3";
const SCOPES: &str = "openid email https://www.googleapis.com/auth/calendar.events";

pub const SCHEMA: &str = "CREATE TABLE IF NOT EXISTS gcal_events (key TEXT PRIMARY KEY, event_id TEXT NOT NULL, body TEXT NOT NULL);";

static TOKEN: Mutex<Option<(String, Instant)>> = Mutex::new(None);
static SYNCING: AtomicBool = AtomicBool::new(false);
static AGAIN: AtomicBool = AtomicBool::new(false);

fn set(c: &Connection, k: &str, v: &str) -> Res<()> {
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?1, ?2)", params![k, v]).map(|_| ()).map_err(err)
}

fn uk(c: &Connection) -> bool {
    setting(c, "lang") == "uk"
}

/// Случайная строка для PKCE и state: без отдельного генератора — хеш времени, номера процесса и счётчика.
fn random_token() -> String {
    static N: Mutex<u64> = Mutex::new(0);
    let mut n = N.lock().unwrap();
    *n += 1;
    let mut h = Sha256::new();
    h.update(format!("{:?}{}{}{:p}", std::time::SystemTime::now(), std::process::id(), *n, &n as *const _));
    let a = h.finalize();
    let mut h2 = Sha256::new();
    h2.update(a);
    h2.update(format!("{:?}", Instant::now()));
    let b = h2.finalize();
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode([a.as_slice(), b.as_slice()].concat())
}

fn url_encode(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn url_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < b.len() => {
                if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                    out.push(v);
                    i += 2;
                } else {
                    out.push(b'%');
                }
            }
            x => out.push(x),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn query_param(query: &str, name: &str) -> Option<String> {
    query.split('&').find_map(|kv| {
        let (k, v) = kv.split_once('=')?;
        (k == name).then(|| url_decode(v))
    })
}

fn http_err(e: ureq::Error) -> String {
    match e {
        ureq::Error::Status(code, resp) => {
            let body = resp.into_string().unwrap_or_default();
            let msg = serde_json::from_str::<Value>(&body)
                .ok()
                .and_then(|v| {
                    v["error_description"].as_str().map(String::from).or_else(|| v["error"]["message"].as_str().map(String::from)).or_else(|| v["error"].as_str().map(String::from))
                })
                .unwrap_or(body);
            format!("HTTP {code}: {msg}")
        }
        other => other.to_string(),
    }
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new().timeout(Duration::from_secs(25)).build()
}

/// Почта из id_token (средняя часть JWT) — только чтобы показать, какой аккаунт подключён.
fn email_from_id_token(t: &str) -> Option<String> {
    let mid = t.split('.').nth(1)?;
    let raw = base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(mid.trim_end_matches('=')).ok()?;
    serde_json::from_slice::<Value>(&raw).ok()?["email"].as_str().map(String::from)
}

/// Ключ Google-приложения: свой из настроек, иначе вшитый при сборке.
fn client(c: &Connection) -> (String, String) {
    let (id, secret) = (setting(c, "gcal_client_id").trim().to_string(), setting(c, "gcal_client_secret").trim().to_string());
    if !id.is_empty() && !secret.is_empty() {
        return (id, secret);
    }
    match (option_env!("GCAL_CLIENT_ID"), option_env!("GCAL_CLIENT_SECRET")) {
        (Some(i), Some(s)) => (i.to_string(), s.to_string()),
        _ => (id, secret),
    }
}

pub fn builtin() -> bool {
    option_env!("GCAL_CLIENT_ID").is_some()
}

/// Client ID и secret из JSON-файла, скачанного в Google Cloud Console.
fn parse_key(text: &str) -> Option<(String, String)> {
    let v: Value = serde_json::from_str(text).ok()?;
    let o = v.get("installed").or_else(|| v.get("web")).unwrap_or(&v);
    Some((o["client_id"].as_str()?.to_string(), o["client_secret"].as_str()?.to_string()))
}

/// Самый свежий client_secret*.json в «Загрузках» (Google сохраняет ключ под таким именем).
fn key_in_downloads() -> Option<(String, String)> {
    let dir = std::path::PathBuf::from(std::env::var("USERPROFILE").ok()?).join("Downloads");
    let mut found: Vec<(std::time::SystemTime, std::path::PathBuf)> = std::fs::read_dir(dir)
        .ok()?
        .filter_map(Result::ok)
        .filter(|e| {
            let n = e.file_name().to_string_lossy().to_lowercase();
            n.starts_with("client_secret") && n.ends_with(".json")
        })
        .filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path())))
        .collect();
    found.sort();
    found.into_iter().rev().find_map(|(_, p)| parse_key(&std::fs::read_to_string(p).ok()?))
}

/// Есть ли ключ, чтобы подключиться одной кнопкой (свой, вшитый или найденный в «Загрузках»).
fn ensure_key(c: &Connection) -> Res<bool> {
    let (id, secret) = client(c);
    if !id.is_empty() && !secret.is_empty() {
        return Ok(true);
    }
    if let Some((i, s)) = key_in_downloads() {
        set(c, "gcal_client_id", &i)?;
        set(c, "gcal_client_secret", &s)?;
        return Ok(true);
    }
    Ok(false)
}

/// Выбрать скачанный JSON-файл ключа вручную.
#[tauri::command]
pub fn gcal_pick_key(db: tauri::State<Db>) -> Res<bool> {
    let Some(path) = rfd::FileDialog::new().add_filter("JSON", &["json"]).pick_file() else { return Ok(false) };
    let text = std::fs::read_to_string(path).map_err(err)?;
    let c = db.0.lock().map_err(err)?;
    let Some((i, s)) = parse_key(&text) else {
        return Err(if uk(&c) { "У файлі немає client_id / client_secret" } else { "В файле нет client_id / client_secret" }.into());
    };
    set(&c, "gcal_client_id", &i)?;
    set(&c, "gcal_client_secret", &s)?;
    Ok(true)
}

/// Открыть нужные страницы Google Cloud Console по порядку (если ключа ещё нет).
#[tauri::command]
pub fn gcal_open_console() {
    open_browser("https://console.cloud.google.com/projectcreate?name=RaportKontrol");
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_millis(700));
        open_browser("https://console.cloud.google.com/apis/library/calendar-json.googleapis.com");
        std::thread::sleep(Duration::from_millis(700));
        open_browser("https://console.cloud.google.com/auth/overview");
        std::thread::sleep(Duration::from_millis(700));
        open_browser("https://console.cloud.google.com/auth/clients/create");
    });
}

fn open_browser(url: &str) {
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).creation_flags(0x0800_0000).spawn();
}

/// Вход через Google: открывает браузер, ждёт ответа на 127.0.0.1 и сохраняет ключ обновления.
fn connect_blocking(app: &tauri::AppHandle) -> Res<Value> {
    let (client_id, secret, ukr) = {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        if !ensure_key(&c)? {
            return Err("NEED_KEY".into());
        }
        let (i, s) = client(&c);
        (i, s, uk(&c))
    };
    if client_id.is_empty() || secret.is_empty() {
        return Err("NEED_KEY".into());
    }
    let listener = TcpListener::bind("127.0.0.1:0").map_err(err)?;
    let port = listener.local_addr().map_err(err)?.port();
    let redirect = format!("http://127.0.0.1:{port}");
    let verifier = random_token();
    let challenge = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random_token();
    let url = format!(
        "{AUTH_URL}?client_id={}&redirect_uri={}&response_type=code&scope={}&access_type=offline&prompt=consent&code_challenge={challenge}&code_challenge_method=S256&state={state}",
        url_encode(&client_id),
        url_encode(&redirect),
        url_encode(SCOPES)
    );
    open_browser(&url);

    // ждём, пока браузер вернётся с кодом (до 5 минут)
    listener.set_nonblocking(true).map_err(err)?;
    let deadline = Instant::now() + Duration::from_secs(300);
    let code = loop {
        if Instant::now() > deadline {
            return Err(if ukr { "Вхід не завершено за 5 хвилин" } else { "Вход не завершён за 5 минут" }.into());
        }
        match listener.accept() {
            Ok((mut s, _)) => {
                let _ = s.set_nonblocking(false);
                let _ = s.set_read_timeout(Some(Duration::from_secs(5)));
                let mut buf = [0u8; 8192];
                let n = s.read(&mut buf).unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]);
                let path = req.split_whitespace().nth(1).unwrap_or("");
                let query = path.split_once('?').map(|x| x.1).unwrap_or("");
                let (ok_t, bad_t) = if ukr {
                    ("Готово! Рапорт-Контроль підключено до Google Календаря. Це вікно можна закрити.", "Підключення не вдалося. Поверніться до програми.")
                } else {
                    ("Готово! Рапорт-Контроль подключён к Google Календарю. Это окно можно закрыть.", "Подключение не удалось. Вернитесь в программу.")
                };
                let got = query_param(query, "code").filter(|_| query_param(query, "state").as_deref() == Some(state.as_str()));
                let page = format!(
                    "<!doctype html><meta charset=utf-8><title>Рапорт-Контроль</title><body style=\"font:16px system-ui;display:grid;place-items:center;height:90vh;background:#0f1520;color:#e6e9f2\"><div style=\"text-align:center\"><div style=\"font-size:48px\">{}</div><p>{}</p></div>",
                    if got.is_some() { "✓" } else { "✕" },
                    if got.is_some() { ok_t } else { bad_t }
                );
                let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{page}", page.len());
                if path.starts_with("/favicon") {
                    continue;
                }
                match got {
                    Some(c) => break c,
                    None => {
                        let e = query_param(query, "error").unwrap_or_else(|| "state".into());
                        return Err(if ukr { format!("Google відхилив вхід: {e}") } else { format!("Google отклонил вход: {e}") });
                    }
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(150)),
            Err(e) => return Err(err(e)),
        }
    };

    let resp: Value = agent()
        .post(TOKEN_URL)
        .send_form(&[
            ("code", code.as_str()),
            ("client_id", client_id.as_str()),
            ("client_secret", secret.as_str()),
            ("redirect_uri", redirect.as_str()),
            ("grant_type", "authorization_code"),
            ("code_verifier", verifier.as_str()),
        ])
        .map_err(http_err)?
        .into_json()
        .map_err(err)?;
    let refresh = resp["refresh_token"].as_str().unwrap_or("").to_string();
    if refresh.is_empty() {
        return Err(if ukr { "Google не видав ключ оновлення — спробуйте ще раз" } else { "Google не выдал ключ обновления — попробуйте ещё раз" }.into());
    }
    let email = resp["id_token"].as_str().and_then(email_from_id_token).unwrap_or_default();
    if let Some(at) = resp["access_token"].as_str() {
        let ttl = resp["expires_in"].as_u64().unwrap_or(3000).saturating_sub(120);
        *TOKEN.lock().unwrap() = Some((at.to_string(), Instant::now() + Duration::from_secs(ttl)));
    }
    let db = app.state::<Db>();
    let c = db.0.lock().map_err(err)?;
    set(&c, "gcal_refresh", &refresh)?;
    set(&c, "gcal_email", &email)?;
    // по умолчанию — только новые события (с сегодняшнего дня), без выгрузки всей истории
    if setting(&c, "gcal_since").is_empty() {
        set(&c, "gcal_since", &super::today())?;
    }
    set(&c, "gcal_status", "")?;
    build_state(&c)
}

#[tauri::command]
pub async fn gcal_connect(app: tauri::AppHandle) -> Res<Value> {
    let a = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || connect_blocking(&a)).await.map_err(err)??;
    request_sync(app);
    Ok(res)
}

#[tauri::command]
pub fn gcal_disconnect(db: tauri::State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let refresh = setting(&c, "gcal_refresh");
    if !refresh.is_empty() {
        let r = refresh.clone();
        std::thread::spawn(move || {
            let _ = agent().post("https://oauth2.googleapis.com/revoke").send_form(&[("token", r.as_str())]);
        });
    }
    for k in ["gcal_refresh", "gcal_email", "gcal_status"] {
        set(&c, k, "")?;
    }
    if !super::caldav::connected(&c) {
        set(&c, "gcal_since", "")?;
    }
    c.execute("DELETE FROM gcal_events", []).map_err(err)?;
    *TOKEN.lock().unwrap() = None;
    build_state(&c)
}

/// Запросить синхронизацию: выполняется в фоне; если она уже идёт — повторится сразу после.
#[tauri::command]
pub fn gcal_sync(app: tauri::AppHandle) {
    request_sync(app);
}

/// Выгрузить в календарь и всю прежнюю историю (а не только события с момента подключения).
#[tauri::command]
pub fn gcal_all_history(app: tauri::AppHandle, db: tauri::State<Db>) -> Res<()> {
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
        let (google, apple) = match app.state::<Db>().0.lock() {
            Ok(c) => (!setting(&c, "gcal_refresh").is_empty(), super::caldav::connected(&c)),
            Err(_) => (false, false),
        };
        if apple {
            let res = super::caldav::sync_once(&app);
            let msg = status_text(&app, &res);
            if let Ok(c) = app.state::<Db>().0.lock() {
                let _ = set(&c, "ical_status", &msg);
            }
            let _ = app.emit("ical", msg);
        }
        if google {
        let res = sync_once(&app);
        let msg = match &res {
            Ok((made, changed, gone)) => {
                let db = app.state::<Db>();
                let ukr = db.0.lock().map(|c| uk(&c)).unwrap_or(false);
                let time = Local::now().format("%H:%M").to_string();
                if ukr {
                    format!("ok|{time} · додано {made}, змінено {changed}, прибрано {gone}")
                } else {
                    format!("ok|{time} · добавлено {made}, изменено {changed}, убрано {gone}")
                }
            }
            Err(e) => format!("err|{e}"),
        };
        if let Ok(c) = app.state::<Db>().0.lock() {
            let _ = set(&c, "gcal_status", &msg);
        }
        let _ = app.emit("gcal", msg);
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

fn access_token(app: &tauri::AppHandle) -> Res<String> {
    if let Some((t, until)) = TOKEN.lock().unwrap().clone() {
        if Instant::now() < until {
            return Ok(t);
        }
    }
    let (id, secret, refresh) = {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        let (i, s) = client(&c);
        (i, s, setting(&c, "gcal_refresh"))
    };
    if refresh.is_empty() {
        return Err("not connected".into());
    }
    let resp: Value = agent()
        .post(TOKEN_URL)
        .send_form(&[("client_id", id.trim()), ("client_secret", secret.trim()), ("refresh_token", refresh.as_str()), ("grant_type", "refresh_token")])
        .map_err(http_err)?
        .into_json()
        .map_err(err)?;
    let at = resp["access_token"].as_str().ok_or("no access_token")?.to_string();
    let ttl = resp["expires_in"].as_u64().unwrap_or(3000).saturating_sub(120);
    *TOKEN.lock().unwrap() = Some((at.clone(), Instant::now() + Duration::from_secs(ttl)));
    Ok(at)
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
        // чтобы Google показал его: событие «переезжает» на следующий день, пока приказ не прикреплён)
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
    }
    out
}

fn sync_once(app: &tauri::AppHandle) -> Res<(usize, usize, usize)> {
    let (want, have, cal) = {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        if setting(&c, "gcal_refresh").is_empty() {
            return Ok((0, 0, 0));
        }
        let state = build_state(&c)?;
        let want = desired(&state, &c);
        let mut have: HashMap<String, (String, String)> = HashMap::new();
        let mut st = c.prepare("SELECT key, event_id, body FROM gcal_events").map_err(err)?;
        for row in st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))).map_err(err)? {
            let (k, e, b) = row.map_err(err)?;
            have.insert(k, (e, b));
        }
        let cal = setting(&c, "gcal_calendar");
        (want, have, if cal.trim().is_empty() { "primary".to_string() } else { cal.trim().to_string() })
    };
    let token = access_token(app)?;
    let base = format!("{API}/calendars/{}/events", url_encode(&cal));
    let a = agent();
    let auth = format!("Bearer {token}");
    let (mut made, mut changed, mut gone) = (0, 0, 0);
    let save = |k: &str, e: &str, b: &str| -> Res<()> {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        c.execute("INSERT OR REPLACE INTO gcal_events(key, event_id, body) VALUES (?1, ?2, ?3)", params![k, e, b]).map_err(err)?;
        Ok(())
    };
    let forget = |k: &str| -> Res<()> {
        let db = app.state::<Db>();
        let c = db.0.lock().map_err(err)?;
        c.execute("DELETE FROM gcal_events WHERE key=?1", [k]).map_err(err)?;
        Ok(())
    };

    // новые и изменившиеся
    let mut keys: Vec<&String> = want.keys().collect();
    keys.sort();
    for k in keys {
        let body = &want[k];
        let text = body.to_string();
        match have.get(k) {
            Some((_, b)) if *b == text => {}
            Some((eid, _)) => {
                let r = a.put(&format!("{base}/{}", url_encode(eid))).set("Authorization", &auth).send_json(body.clone());
                match r {
                    Ok(_) => {
                        save(k, eid, &text)?;
                        changed += 1;
                    }
                    // событие удалили в самом календаре — создаём заново
                    Err(ureq::Error::Status(404 | 410, _)) => {
                        let v: Value = a.post(&base).set("Authorization", &auth).send_json(body.clone()).map_err(http_err)?.into_json().map_err(err)?;
                        save(k, v["id"].as_str().unwrap_or(""), &text)?;
                        made += 1;
                    }
                    Err(e) => return Err(http_err(e)),
                }
            }
            None => {
                let v: Value = a.post(&base).set("Authorization", &auth).send_json(body.clone()).map_err(http_err)?.into_json().map_err(err)?;
                save(k, v["id"].as_str().unwrap_or(""), &text)?;
                made += 1;
            }
        }
    }
    // больше не нужные (например, приказ прикреплён — напоминание убираем)
    for (k, (eid, _)) in &have {
        if want.contains_key(k) {
            continue;
        }
        match a.delete(&format!("{base}/{}", url_encode(eid))).set("Authorization", &auth).call() {
            Ok(_) | Err(ureq::Error::Status(404 | 410, _)) => {
                forget(k)?;
                gone += 1;
            }
            Err(e) => return Err(http_err(e)),
        }
    }
    Ok((made, changed, gone))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn key_file_formats() {
        let j = r#"{"installed":{"client_id":"1-a.apps.googleusercontent.com","project_id":"p","client_secret":"GOCSPX-x"}}"#;
        assert_eq!(parse_key(j), Some(("1-a.apps.googleusercontent.com".into(), "GOCSPX-x".into())));
        assert_eq!(parse_key("{}"), None);
    }

    #[test]
    fn url_helpers() {
        assert_eq!(url_decode("4%2F0Ab_x+y"), "4/0Ab_x y");
        assert_eq!(query_param("state=s1&code=4%2Fab", "code").as_deref(), Some("4/ab"));
        assert_eq!(url_encode("a b/č"), "a%20b%2F%C4%8D");
        assert_ne!(random_token(), random_token());
        assert!(random_token().len() >= 43);
    }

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
              "complete": false, "has_order": false, "services": [ { "id": 8, "name": "ІС", "received_date": null } ] },
        ]});
        let d = desired(&state, &c);
        let mut keys: Vec<_> = d.keys().cloned().collect();
        keys.sort();
        assert_eq!(keys, ["ord:1", "pack:1", "rep:1", "svc:7"]);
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
