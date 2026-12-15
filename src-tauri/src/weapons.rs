//! Номера оружия: сканы в выбранной папке (и во всех вложенных) распознаются в фоне;
//! когда номер из такого скана встречается в прикреплённом рапорте, скан копируется
//! в папку рапорта под именем «<оружие> №<номер>.<расширение>» и прикрепляется к рапорту.
//! Исходные файлы не трогаем — только копируем.

use crate::*;
use regex::Regex;

pub const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS weapon_scan (
    path   TEXT PRIMARY KEY,   -- в нижнем регистре
    orig   TEXT NOT NULL,      -- как на диске
    mtime  INTEGER NOT NULL,
    size   INTEGER NOT NULL,
    status TEXT NOT NULL,      -- ok | ocr | empty | big
    text   TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS weapon_copy (
    report_id INTEGER NOT NULL,
    number    TEXT NOT NULL,
    src       TEXT NOT NULL,   -- в нижнем регистре
    dst       TEXT NOT NULL,
    name      TEXT NOT NULL,
    at        TEXT NOT NULL,
    PRIMARY KEY (report_id, number, src)
);
INSERT OR IGNORE INTO settings(key, value) VALUES ('weapons_dir', '');
INSERT OR IGNORE INTO settings(key, value) VALUES ('weapon_names', '');
";

/// Названия по умолчанию — если в настройках свой список не задан.
pub const DEFAULT_NAMES: &str = "АК-74, АКС-74, АК-74М, АКС-74У, АКМ, АКМС, АК-47, РПК, РПК-74, ПК, ПКМ, ПКТ, СВД, СВДС, ПМ, АПС, ПСМ, \
Форт-12, Форт-14, Форт-17, РПГ-7, РПГ-18, РПГ-22, РПГ-26, ГП-25, ГП-30, АГС-17, ДШК, НСВ, КПВТ, \
M4, M4A1, M16, AR-15, M240, M2, CZ BREN 2, CZ Scorpion, FN SCAR, FN MAG, FN Minimi, Glock 17, Glock 19, \
G36, MG3, MG5, HK416, UAR-15, Malyuk, Вепр";

const SCAN_EXT: &[&str] = &["jpg", "jpeg", "png", "bmp", "tif", "tiff", "gif", "pdf", "heic", "webp"];

static RUNNING: AtomicBool = AtomicBool::new(false);
static AGAIN: AtomicBool = AtomicBool::new(false);

// ---------- разбор текста ----------

/// Латинские буквы, похожие на кириллические, — в кириллицу (распознавание путает их).
fn homo(ch: char) -> char {
    match ch {
        'A' => 'А', 'B' => 'В', 'C' => 'С', 'E' => 'Е', 'H' => 'Н', 'I' => 'І', 'K' => 'К',
        'M' => 'М', 'O' => 'О', 'P' => 'Р', 'T' => 'Т', 'X' => 'Х', 'Y' => 'У',
        c => c,
    }
}
/// Верхний регистр + похожие буквы в кириллицу. Знак «№» распознавание часто читает
/// как «N2», «Nº», «Н°» — перед цифрами возвращаем «№», иначе «2» прилипнет к номеру.
fn norm_text(s: &str) -> String {
    let up: String = s.chars().flat_map(|c| c.to_uppercase()).map(homo).collect();
    static NO: std::sync::OnceLock<Regex> = std::sync::OnceLock::new();
    let re = NO.get_or_init(|| Regex::new(r"(^|[^\p{L}\p{N}])[NН][2°º]\.?(\s*\d)").unwrap());
    re.replace_all(&up, "${1}№${2}").into_owned()
}
/// Номер для сравнения: без пробелов и дефисов, похожие буквы — в кириллицу.
fn norm_num(s: &str) -> String {
    norm_text(s).chars().filter(|c| c.is_alphanumeric()).collect()
}

pub struct Entry {
    pub name: String,
    pub number: String, // как в рапорте, без пробелов
    pub key: String,    // для сравнения
}

/// Список названий оружия из настройки (через запятую или с новой строки).
pub fn names_list(setting: &str) -> Vec<String> {
    let src = if setting.trim().is_empty() { DEFAULT_NAMES } else { setting };
    let mut v: Vec<String> = src.split(|c| c == ',' || c == ';' || c == '\n').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
    // длинные названия сначала: «АК-74М» раньше «АК-74»
    v.sort_by_key(|s| std::cmp::Reverse(s.chars().count()));
    v.dedup();
    v
}

/// Регулярное выражение названия: дефис и пробел между частями необязательны, без букв/цифр вплотную.
fn name_re(name: &str) -> Option<Regex> {
    let n = norm_text(name);
    let parts: Vec<String> = n.split(|c: char| c == '-' || c.is_whitespace()).filter(|p| !p.is_empty()).map(regex::escape).collect();
    if parts.is_empty() {
        return None;
    }
    Regex::new(&format!(r"(?:^|[^\p{{L}}\p{{N}}])({})(?:$|[^\p{{L}}\p{{N}}])", parts.join(r"[\s\-]?"))).ok()
}

/// Оружие с номерами из текста рапорта: «АК-74 № 1234567», «ПМ ЕВ 1234», «АК-74 калібр 5,45 мм № 1234567»,
/// строка таблицы «АКМ  1234567». Номер — не короче 4 цифр.
#[cfg(test)]
pub fn extract_entries(text: &str, names: &[String]) -> Vec<Entry> {
    extract_with(text, &compile_names(names))
}

/// Названия с готовыми регулярными выражениями. Собирать их дорого (≈1,5 мс на название),
/// поэтому — один раз на проход, а не для каждого файла.
pub fn compile_names(names: &[String]) -> Vec<(String, Regex)> {
    names.iter().filter_map(|n| name_re(n).map(|re| (n.clone(), re))).collect()
}

fn extract_with(text: &str, names: &[(String, Regex)]) -> Vec<Entry> {
    static WITH_NO: std::sync::OnceLock<Regex> = std::sync::OnceLock::new();
    static BARE: std::sync::OnceLock<Regex> = std::sync::OnceLock::new();
    let t = norm_text(text);
    // после названия: явный «№» в пределах строки…
    let with_no = WITH_NO.get_or_init(|| Regex::new(r"^[^\n]{0,45}?(?:№|N[ОO°º]?\.|НОМЕР)\s*((?:[\p{L}]{1,3}[\s\-]?)?\d[\d\s\-/]{2,14}\d)").unwrap());
    // …или номер почти сразу после названия
    let bare = BARE.get_or_init(|| Regex::new(r"^[^\d\n№]{0,15}?((?:[\p{L}]{1,3}[\s\-]?)?\d[\d\s\-/]{2,14}\d)").unwrap());
    // все упоминания оружия; номер ищем только до следующего упоминания
    let mut spans: Vec<(usize, usize, &String)> = Vec::new();
    for (name, re) in names {
        for m in re.captures_iter(&t) {
            let g = m.get(1).unwrap();
            // «АК-74» внутри уже найденного «АК-74М» не считаем
            if !spans.iter().any(|(s, e, _)| g.start() < *e && g.end() > *s) {
                spans.push((g.start(), g.end(), name));
            }
        }
    }
    spans.sort_by_key(|x| x.0);
    let mut out: Vec<Entry> = Vec::new();
    for (i, &(_, end, name)) in spans.iter().enumerate() {
        {
            let stop = spans.get(i + 1).map_or(t.len(), |x| x.0).max(end);
            let tail: String = t[end..stop].chars().take(70).collect();
            let Some(c) = with_no.captures(&tail).or_else(|| bare.captures(&tail)) else { continue };
            let raw: String = c[1].split_whitespace().collect::<Vec<_>>().join("");
            let raw = raw.trim_matches(|ch| ch == '-' || ch == '/').to_string();
            if raw.chars().filter(|ch| ch.is_ascii_digit()).count() < 4 {
                continue;
            }
            let key = norm_num(&raw);
            if !out.iter().any(|e| e.key == key) {
                out.push(Entry { name: name.clone(), number: raw, key });
            }
        }
    }
    out
}

/// Буква «О» рядом с цифрой — это ноль (частая ошибка распознавания).
pub fn fix_zero(s: &str) -> String {
    let cs: Vec<char> = s.chars().collect();
    let near_digit = |j: Option<usize>| j.and_then(|j| cs.get(j)).map_or(false, |x| x.is_ascii_digit());
    cs.iter()
        .enumerate()
        .map(|(i, &c)| if c == 'О' && (near_digit(i.checked_sub(1)) || near_digit(Some(i + 1))) { '0' } else { c })
        .collect()
}

/// Поиск номера в тексте скана: внутри номера допускаются пробел или дефис, а цифры
/// не должны продолжаться ни слева, ни справа («1234567» не находится в «91234567»).
pub fn number_re(key: &str) -> Option<Regex> {
    let pat: Vec<String> = fix_zero(key).chars().map(|c| regex::escape(&c.to_string())).collect();
    if pat.is_empty() {
        return None;
    }
    Regex::new(&format!(r"(?:^|[^\d]){}(?:$|[^\d])", pat.join(r"[\s\-]?"))).ok()
}

/// Есть ли номер в тексте скана (текст — после norm_text). В рабочем коде регулярное
/// выражение строится один раз на номер (number_re), здесь — для тестов.
#[cfg(test)]
pub fn has_number(scan_norm: &str, key: &str) -> bool {
    number_re(key).map_or(false, |re| re.is_match(&fix_zero(scan_norm)))
}

/// Имя файла без запрещённых символов.
fn safe_name(s: &str) -> String {
    s.chars().map(|ch| if matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') { '-' } else { ch }).collect::<String>().trim().to_string()
}

// ---------- фоновый проход ----------

fn walk(dir: &Path, out: &mut Vec<PathBuf>) {
    for e in std::fs::read_dir(dir).map(|rd| rd.flatten().collect::<Vec<_>>()).unwrap_or_default() {
        let p = e.path();
        if p.is_dir() {
            walk(&p, out);
        } else if p.extension().map_or(false, |x| SCAN_EXT.contains(&x.to_string_lossy().to_lowercase().as_str())) {
            out.push(p);
        }
    }
}

/// Распознать новые и изменённые сканы папки (без блокировки базы на время распознавания).
fn scan_pass(db: &DbLock, mut progress: impl FnMut(usize, usize)) {
    let (dir, known, copies): (String, HashMap<String, (i64, i64)>, HashSet<String>) = {
        let Ok(c) = db.lock();
        let known = c
            .prepare("SELECT path, mtime, size FROM weapon_scan")
            .and_then(|mut st| st.query_map([], |r| Ok((r.get::<_, String>(0)?, (r.get(1)?, r.get(2)?)))).map(|rows| rows.flatten().collect()))
            .unwrap_or_default();
        let copies = c
            .prepare("SELECT dst FROM weapon_copy")
            .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().map(|p| p.to_lowercase()).collect()))
            .unwrap_or_default();
        (setting(&c, "weapons_dir"), known, copies)
    };
    if dir.trim().is_empty() || !Path::new(&dir).is_dir() {
        return;
    }
    let mut files = Vec::new();
    walk(Path::new(&dir), &mut files);
    files.sort();
    // свои же копии (если папка рапорта внутри папки сканов) не разбираем
    files.retain(|p| !copies.contains(&p.to_string_lossy().to_lowercase()));
    let total = files.len();
    let mut alive = HashSet::new();
    for (i, p) in files.iter().enumerate() {
        let key = p.to_string_lossy().to_lowercase();
        alive.insert(key.clone());
        let Some((mtime, size)) = file_stamp(p) else { continue };
        if known.get(&key) == Some(&(mtime, size)) {
            continue;
        }
        let (status, text) = if size as u64 > textindex::MAX_FILE {
            ("big", String::new())
        } else {
            match textindex::extract(p) {
                textindex::Extracted::Text(t) if t.chars().filter(|c| c.is_ascii_digit()).count() >= 4 => ("ok", t),
                _ => match extra::ocr(p) {
                    Some(t) if !t.trim().is_empty() => ("ocr", t),
                    _ => ("empty", String::new()),
                },
            }
        };
        { let Ok(c) = db.lock();
            let _ = c.execute(
                "INSERT OR REPLACE INTO weapon_scan(path, orig, mtime, size, status, text) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![key, p.to_string_lossy(), mtime, size, status, text],
            );
        }
        progress(i + 1, total);
    }
    // файлов, которых больше нет в папке, не помним
    { let Ok(c) = db.lock();
        let stale: Vec<String> = c
            .prepare("SELECT path FROM weapon_scan")
            .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().filter(|p| !alive.contains(p)).collect()))
            .unwrap_or_default();
        for p in stale {
            let _ = c.execute("DELETE FROM weapon_scan WHERE path = ?1", [p]);
        }
    }
}

/// Всё, что нужно для сопоставления, — читается из базы быстро, под замком.
pub struct Plan {
    names: Vec<String>,
    texts: HashMap<String, String>,
    report_files: Vec<(i64, String)>,
    copies: HashSet<String>,
    scans: Vec<(String, String, String)>,
    done: HashSet<(i64, String, String)>,
}

/// Найденное совпадение: номер из рапорта есть в скане.
pub struct Hit {
    rid: i64,
    dir: PathBuf,
    name: String,
    number: String,
    key: String,
    src_key: String,
    orig: String,
}

pub fn gather(c: &Connection) -> Res<Option<Plan>> {
    if setting(c, "weapons_dir").trim().is_empty() {
        return Ok(None);
    }
    let names = names_list(&setting(c, "weapon_names"));
    let copies: HashSet<String> = c
        .prepare("SELECT dst FROM weapon_copy")
        .and_then(|mut st| st.query_map([], |r| r.get::<_, String>(0)).map(|rows| rows.flatten().map(|p| p.to_lowercase()).collect()))
        .map_err(err)?;
    // текст файлов рапортов (не приказов и не наших копий) — из индекса поиска по содержимому
    let texts: HashMap<String, String> = c
        .prepare("SELECT path, text FROM file_text WHERE status IN ('ok', 'ocr')")
        .and_then(|mut st| st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map(|rows| rows.flatten().collect()))
        .map_err(err)?;
    let report_files: Vec<(i64, String)> = c
        .prepare("SELECT report_id, path FROM files WHERE report_id IS NOT NULL AND kind = '' ORDER BY id")
        .and_then(|mut st| st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).map(|rows| rows.flatten().collect()))
        .map_err(err)?;
    let scans: Vec<(String, String, String)> = c
        .prepare("SELECT path, orig, text FROM weapon_scan WHERE status IN ('ok', 'ocr')")
        .and_then(|mut st| st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get::<_, String>(2)?))).map(|rows| rows.flatten().collect()))
        .map_err(err)?;
    let done: HashSet<(i64, String, String)> = c
        .prepare("SELECT report_id, number, src FROM weapon_copy")
        .and_then(|mut st| st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).map(|rows| rows.flatten().collect()))
        .map_err(err)?;
    Ok(Some(Plan { names, texts, report_files, copies, scans, done }))
}

/// Разбор текстов и поиск номеров в сканах — без базы, его можно делать не держа замок.
pub fn compute(p: Plan) -> Vec<Hit> {
    let names = compile_names(&p.names);
    let mut per_report: Vec<(i64, PathBuf, Vec<Entry>)> = Vec::new();
    for (rid, path) in &p.report_files {
        let low = path.to_lowercase();
        if p.copies.contains(&low) {
            continue;
        }
        let Some(text) = p.texts.get(&low) else { continue };
        let entries = extract_with(text, &names);
        if entries.is_empty() {
            continue;
        }
        let Some(dir) = Path::new(path).parent().filter(|d| d.is_dir()).map(Path::to_path_buf) else { continue };
        match per_report.iter_mut().find(|x| x.0 == *rid) {
            Some(x) => {
                let fresh: Vec<Entry> = entries.into_iter().filter(|e| !x.2.iter().any(|o| o.key == e.key)).collect();
                x.2.extend(fresh);
            }
            None => per_report.push((*rid, dir, entries)),
        }
    }
    if per_report.is_empty() {
        return Vec::new();
    }
    let scans: Vec<(String, String, String)> = p.scans.into_iter().map(|(k, o, t)| (k, o, fix_zero(&norm_text(&t)))).collect();
    let mut hits = Vec::new();
    for (rid, dir, entries) in &per_report {
        for e in entries {
            let Some(re) = number_re(&e.key) else { continue };
            for (key, orig, norm) in &scans {
                if !re.is_match(norm) || p.done.contains(&(*rid, e.key.clone(), key.clone())) {
                    continue;
                }
                hits.push(Hit { rid: *rid, dir: dir.clone(), name: e.name.clone(), number: e.number.clone(), key: e.key.clone(), src_key: key.clone(), orig: orig.clone() });
            }
        }
    }
    hits
}

/// Скопировать и прикрепить найденные сканы. Возвращает число новых копий.
pub fn apply(c: &Connection, hits: Vec<Hit>) -> Res<usize> {
    let mut made = 0;
    for h in hits {
        let (rid, key) = (h.rid, &h.src_key);
        // пока считали без замка, могли уже скопировать
        let done: bool = c
            .query_row("SELECT 1 FROM weapon_copy WHERE report_id = ?1 AND number = ?2 AND src = ?3", params![rid, h.key, key], |_| Ok(()))
            .is_ok();
        if done {
            continue;
        }
        let src = Path::new(&h.orig);
        if !src.is_file() {
            continue;
        }
        let ext = src.extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
        let base = safe_name(&format!("{} №{}", h.name, h.number));
        let mut dst = h.dir.join(format!("{base}.{ext}"));
        let src_len = std::fs::metadata(src).map(|m| m.len()).unwrap_or(0);
        let mut n = 2;
        // такое имя уже занято другим файлом — «(2)», «(3)»…; тот же файл — не копируем повторно
        while dst.exists() && std::fs::metadata(&dst).map(|m| m.len()).unwrap_or(0) != src_len {
            dst = h.dir.join(format!("{base} ({n}).{ext}"));
            n += 1;
        }
        if !dst.exists() && std::fs::copy(src, &dst).is_err() {
            continue;
        }
        let dst_s = dst.to_string_lossy().to_string();
        c.execute(
            "INSERT OR REPLACE INTO weapon_copy(report_id, number, src, dst, name, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![rid, h.key, key, dst_s, h.name, now()],
        )
        .map_err(err)?;
        let attached: bool = c
            .query_row("SELECT 1 FROM files WHERE report_id = ?1 AND lower(path) = lower(?2)", params![rid, dst_s], |_| Ok(()))
            .is_ok();
        if !attached {
            c.execute("INSERT INTO files(report_id, path, added_at, kind) VALUES (?1, ?2, ?3, '')", params![rid, dst_s, now()])
                .map_err(err)?;
        }
        let fname = dst.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
        extra::log(c, Some(rid), "attach", &format!("{}: {fname}", tr(c, "скан оружия", "скан зброї")));
        made += 1;
    }
    Ok(made)
}

/// Сопоставить номера из прикреплённых рапортов со сканами: скопировать и прикрепить совпавшие.
/// Возвращает число новых копий. (В фоне то же самое делается по частям, см. start.)
#[cfg(test)]
pub fn match_pass(c: &Connection) -> Res<usize> {
    match gather(c)? {
        Some(p) => apply(c, compute(p)),
        None => Ok(0),
    }
}

/// Запустить фоновый проход (если уже идёт — повторить по окончании).
pub fn start(app: tauri::AppHandle) {
    if RUNNING.swap(true, Ordering::SeqCst) {
        AGAIN.store(true, Ordering::SeqCst);
        return;
    }
    std::thread::spawn(move || loop {
        use tauri::Emitter;
        AGAIN.store(false, Ordering::SeqCst);
        // сбой на одном файле не должен навсегда оставить отметку «идёт проверка»
        let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let db = app.state::<Db>();
            scan_pass(&db.0, |done, total| {
                let _ = app.emit("weapons-progress", json!({ "done": done, "total": total }));
            });
            // база занята только на чтение и запись; разбор текстов (секунды) — без замка,
            // чтобы программа не подвисала после сохранения рапорта
            let plan = db.0.lock().ok().and_then(|c| gather(&c).ok().flatten());
            let hits = plan.map(compute).unwrap_or_default();
            let made = if hits.is_empty() { 0 } else { db.0.lock().ok().and_then(|c| apply(&c, hits).ok()).unwrap_or(0) };
            let _ = app.emit("weapons-done", json!({ "made": made }));
        }));
        if !AGAIN.load(Ordering::SeqCst) {
            RUNNING.store(false, Ordering::SeqCst);
            // запрос мог прийти между проверкой и сбросом флага
            if AGAIN.swap(false, Ordering::SeqCst) && !RUNNING.swap(true, Ordering::SeqCst) {
                continue;
            }
            break;
        }
    });
}

#[tauri::command]
pub fn weapons_run(app: tauri::AppHandle) {
    start(app);
}

/// Состояние для настроек: сколько файлов разобрано, сколько с текстом, последние копии.
#[tauri::command]
pub fn weapons_status(db: State<Db>) -> Res<Value> {
    let c = db.0.lock().map_err(err)?;
    let (total, read): (i64, i64) = c
        .query_row("SELECT COUNT(*), COALESCE(SUM(status IN ('ok', 'ocr')), 0) FROM weapon_scan", [], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(err)?;
    let copied: i64 = c.query_row("SELECT COUNT(*) FROM weapon_copy", [], |r| r.get(0)).map_err(err)?;
    let mut st = c
        .prepare("SELECT report_id, dst, at FROM weapon_copy ORDER BY at DESC LIMIT 8")
        .map_err(err)?;
    let recent: Vec<Value> = st
        .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))
        .map_err(err)?
        .flatten()
        .map(|(rid, dst, at)| {
            let file = Path::new(&dst).file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
            json!({ "report_id": rid, "label": extra::report_label(&c, rid), "file": file, "path": dst, "at": at })
        })
        .collect();
    Ok(json!({ "total": total, "read": read, "copied": copied, "recent": recent, "running": RUNNING.load(Ordering::SeqCst),
        "default_names": DEFAULT_NAMES }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names() -> Vec<String> {
        names_list("")
    }

    #[test]
    fn entries_from_report_text() {
        let t = "Прошу списати: автомат АК-74 № 1234567, пістолет ПМ серія ЕВ 4521;\n\
                 АК-74М калібр 5,45 мм № 7788990\nАКМ   556677\nПМ-гільзи 12 шт";
        let e = extract_entries(t, &names());
        let got: Vec<(String, String)> = e.iter().map(|x| (x.name.clone(), x.number.clone())).collect();
        assert!(got.contains(&("АК-74".into(), "1234567".into())), "{got:?}");
        assert!(got.contains(&("АК-74М".into(), "7788990".into())), "{got:?}");
        assert!(got.contains(&("АКМ".into(), "556677".into())), "{got:?}");
        // «ЕВ 4521» после слова «серія»: номер без «№» далеко от названия — не берём, но с буквами рядом — берём
        let e2 = extract_entries("ПМ ЕВ 4521", &names());
        assert_eq!(e2.first().map(|x| x.number.as_str()), Some("ЕВ4521"));
        // меньше 4 цифр — не номер
        assert!(extract_entries("ПМ 12 шт", &names()).is_empty());
    }

    #[test]
    fn number_found_in_scan() {
        let scan = norm_text("Формуляр. Автомат АК-74 заводський № 12З4567 ... 1234567 рік 2019");
        assert!(has_number(&scan, &norm_num("1234567")));
        assert!(!has_number(&norm_text("№ 91234567"), &norm_num("1234567")));
        // «О» вместо нуля у распознавания
        assert!(has_number(&norm_text("номер 1О2О304"), &norm_num("1020304")));
        // латинские буквы в серии
        assert!(has_number(&norm_text("EB 4521"), &norm_num("ЕВ4521")));
        // так Windows OCR прочитал «№ 1234567» на тестовом скане
        assert!(has_number(&norm_text("заводський номер N21234567"), &norm_num("1234567")));
    }

    #[test]
    fn ocr_number_sign_in_report() {
        let e = extract_entries("Автомат АК-74, заводський номер N2 1234567\nПМ ЕВ 4521, 2019 р.", &names());
        let got: Vec<(&str, &str)> = e.iter().map(|x| (x.name.as_str(), x.number.as_str())).collect();
        assert!(got.contains(&("АК-74", "1234567")), "{got:?}");
        assert!(got.contains(&("ПМ", "ЕВ4521")), "{got:?}");
    }

    #[test]
    fn number_stays_with_its_weapon() {
        let e = extract_entries("Автомат АК-74 калібр 5,45, пістолет ПМ № 4521", &names());
        let ak = e.iter().find(|x| x.name == "АК-74");
        assert!(ak.is_none(), "номер ПМ не должен уйти к АК-74: {:?}", e.iter().map(|x| (&x.name, &x.number)).collect::<Vec<_>>());
        assert_eq!(e.iter().find(|x| x.name == "ПМ").map(|x| x.number.as_str()), Some("4521"));
    }

    /// Целиком: рапорт с номером в тексте + скан во вложенной папке → копия с новым именем
    /// в папке рапорта, прикреплена к рапорту, повторно не копируется. База — в памяти, папки — временные.
    #[test]
    fn copies_matching_scan_into_report_folder() {
        let root = std::env::temp_dir().join(format!("rk-weapons-test-{}", std::process::id()));
        let scans = root.join("Скани").join("2026").join("грудень");
        let rep_dir = root.join("Рапорт 145");
        std::fs::create_dir_all(&scans).unwrap();
        std::fs::create_dir_all(&rep_dir).unwrap();
        let rep_file = rep_dir.join("Рапорт 145.docx");
        std::fs::write(&rep_file, b"x").unwrap();
        let scan = scans.join("IMG_0001.jpg");
        std::fs::write(&scan, b"jpeg-bytes").unwrap();
        let other = scans.join("IMG_0002.jpg");
        std::fs::write(&other, b"other").unwrap();

        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(crate::SCHEMA).unwrap();
        for col in ["reports ADD COLUMN archive_path TEXT", "files ADD COLUMN orig_path TEXT", "files ADD COLUMN kind TEXT NOT NULL DEFAULT ''", "reports ADD COLUMN order_date TEXT", "reports ADD COLUMN packed_at TEXT"] {
            c.execute_batch(&format!("ALTER TABLE {col}")).unwrap();
        }
        extra::migrate(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        c.execute("INSERT INTO settings(key, value) VALUES ('weapons_dir', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [root.join("Скани").to_string_lossy()]).unwrap();
        c.execute("INSERT INTO reports(id, number, title, sent_date, created_at) VALUES (1, '145', 'Списання', '2026-12-01', '2026-12-01T10:00:00')", []).unwrap();
        c.execute("INSERT INTO files(report_id, path, added_at, kind) VALUES (1, ?1, '2026-12-01', '')", [rep_file.to_string_lossy()]).unwrap();
        c.execute(
            "INSERT INTO file_text(path, mtime, size, status, text, low) VALUES (?1, 0, 0, 'ok', ?2, '')",
            params![rep_file.to_string_lossy().to_lowercase(), "Прошу списати автомат АК-74 № 1234567"],
        )
        .unwrap();
        for (p, txt) in [(&scan, "Формуляр автомата, заводський номер 1234567"), (&other, "Номер 7654321")] {
            c.execute(
                "INSERT INTO weapon_scan(path, orig, mtime, size, status, text) VALUES (?1, ?2, 0, 0, 'ocr', ?3)",
                params![p.to_string_lossy().to_lowercase(), p.to_string_lossy(), txt],
            )
            .unwrap();
        }

        assert_eq!(match_pass(&c).unwrap(), 1);
        let copy = rep_dir.join("АК-74 №1234567.jpg");
        assert!(copy.is_file(), "нет копии {copy:?}");
        assert_eq!(std::fs::read(&copy).unwrap(), b"jpeg-bytes");
        assert!(scan.is_file(), "исходный скан должен остаться");
        let attached: i64 = c.query_row("SELECT COUNT(*) FROM files WHERE report_id = 1 AND path = ?1", [copy.to_string_lossy()], |r| r.get(0)).unwrap();
        assert_eq!(attached, 1);
        // второй проход ничего не копирует
        assert_eq!(match_pass(&c).unwrap(), 0);
        let _ = std::fs::remove_dir_all(&root);
    }

    /// Замер на копии базы: BENCH_DB=путь к копии (не к рабочей базе), cargo test --release bench_weapons -- --ignored --nocapture.
    /// Только читает: файлы не копирует. «extract» — прежний способ (выражения на каждый файл).
    #[test]
    #[ignore]
    fn bench_weapons() {
        let Ok(p) = std::env::var("BENCH_DB") else { return };
        let c = Connection::open_with_flags(&p, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).unwrap();
        let names = names_list(&setting(&c, "weapon_names"));
        let texts: Vec<String> = c.prepare("SELECT text FROM file_text WHERE status IN ('ok','ocr')").unwrap().query_map([], |r| r.get(0)).unwrap().flatten().collect();
        let t0 = std::time::Instant::now();
        let mut keys = Vec::new();
        for t in &texts { keys.extend(extract_entries(t, &names).into_iter().map(|e| e.key)); }
        let t1 = t0.elapsed();
        let scans: Vec<String> = c.prepare("SELECT text FROM weapon_scan WHERE status IN ('ok','ocr')").unwrap().query_map([], |r| r.get(0)).unwrap().flatten().collect();
        let t2 = std::time::Instant::now();
        let scans: Vec<String> = scans.iter().map(|t| fix_zero(&norm_text(t))).collect();
        let t3 = t2.elapsed();
        let t4 = std::time::Instant::now();
        let mut hits = 0;
        for k in &keys { let re = number_re(k).unwrap(); hits += scans.iter().filter(|s| re.is_match(s)).count(); }
        let t5 = std::time::Instant::now();
        let plan = gather(&c).unwrap();
        let t6 = t5.elapsed();
        let n = plan.map(|p| compute(p).len()).unwrap_or(0);
        eprintln!("BENCH new: gather (под замком) {:?}, compute (без замка) {:?}, новых совпадений {}", t6, t5.elapsed(), n);
        eprintln!("BENCH texts={} entries={} scans={} | extract {:?} | norm scans {:?} | match {:?} hits={}", texts.len(), keys.len(), scans.len(), t1, t3, t4.elapsed(), hits);
    }

    #[test]
    fn names_are_sorted_long_first() {
        let n = names_list("ПМ, АК-74, АК-74М");
        assert_eq!(n[0], "АК-74М");
    }
}
