//! Текст из прикреплённых файлов — для поиска по содержимому.
//! Word/Excel/PowerPoint (docx, xlsx, pptx), OpenDocument, PDF, txt/csv, старые .doc/.xls и .rtf.
//! Сканы (PDF-картинки, фото) текста не содержат — их найти по содержимому нельзя.

use std::io::Read;
use std::path::Path;

/// Файлы больше этого размера не читаем (долго и почти всегда это сканы).
pub const MAX_FILE: u64 = 60 * 1024 * 1024;
/// Сколько текста храним на файл.
const MAX_TEXT: usize = 3 * 1024 * 1024;

pub enum Extracted {
    Text(String),
    /// Формат известен, но текста нет (скан, картинка, пустой документ).
    Empty,
    /// Формат не поддерживается.
    Unsupported,
}

/// Повреждённый файл не должен обрывать фоновую работу: сбой разбора считается файлом без текста.
pub fn extract(path: &Path) -> Extracted {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| extract_raw(path))).unwrap_or(Extracted::Empty)
}

fn extract_raw(path: &Path) -> Extracted {
    let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let read = || std::fs::read(path).ok();
    let text = match ext.as_str() {
        "txt" | "csv" | "md" | "log" | "json" | "ini" => read().map(|b| decode(&b)),
        "xml" | "html" | "htm" => read().map(|b| strip_xml(&decode(&b))),
        "docx" | "docm" | "dotx" | "xlsx" | "xlsm" | "pptx" | "odt" | "ods" | "odp" => office_xml(path, &ext),
        "pdf" => pdf(path),
        "doc" | "xls" | "ppt" | "dot" => read().map(|b| ole_text(&b)),
        "rtf" => read().map(|b| rtf(&b)),
        _ => return Extracted::Unsupported,
    };
    let Some(text) = text else { return Extracted::Empty };
    let mut t = normalize_ws(&text);
    if t.len() > MAX_TEXT {
        let mut cut = MAX_TEXT;
        while !t.is_char_boundary(cut) {
            cut -= 1;
        }
        t.truncate(cut);
    }
    if t.chars().filter(|c| c.is_alphanumeric()).count() < 3 {
        Extracted::Empty
    } else {
        Extracted::Text(t)
    }
}

fn normalize_ws(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut space = false;
    for c in s.chars() {
        if c.is_whitespace() || c == '\u{0}' {
            space = true;
        } else {
            if space && !out.is_empty() {
                out.push(' ');
            }
            space = false;
            out.push(c);
        }
    }
    out
}

// ---------- Word / Excel / PowerPoint / OpenDocument (zip + XML) ----------

fn office_xml(path: &Path, ext: &str) -> Option<String> {
    let f = std::fs::File::open(path).ok()?;
    let mut zip = zip::ZipArchive::new(f).ok()?;
    let mut names: Vec<String> = (0..zip.len()).filter_map(|i| zip.by_index(i).ok().and_then(|e| e.name().ok().map(|n| n.to_string()))).collect();
    names.sort();
    let wanted = |n: &str| -> bool {
        match ext {
            "docx" | "docm" | "dotx" => {
                n.starts_with("word/")
                    && n.ends_with(".xml")
                    && ["document", "header", "footer", "footnotes", "endnotes", "comments"].iter().any(|k| n.contains(k))
            }
            "xlsx" | "xlsm" => n == "xl/sharedStrings.xml" || (n.starts_with("xl/worksheets/sheet") && n.ends_with(".xml")),
            "pptx" => n.starts_with("ppt/slides/slide") && n.ends_with(".xml"),
            _ => n == "content.xml",
        }
    };
    let mut out = String::new();
    for n in names.iter().filter(|n| wanted(n)) {
        let Ok(mut e) = zip.by_name(n) else { continue };
        let mut xml = String::new();
        if e.read_to_string(&mut xml).is_err() {
            continue;
        }
        if n.starts_with("xl/worksheets/") {
            out += &sheet_values(&xml);
        } else {
            out += &strip_xml(&xml);
        }
        out.push('\n');
    }
    Some(out)
}

/// Значения ячеек листа Excel, кроме ссылок на общие строки (они уже взяты из sharedStrings.xml).
fn sheet_values(xml: &str) -> String {
    let mut out = String::new();
    let mut rest = xml;
    while let Some(start) = rest.find("<c ") {
        let tail = &rest[start..];
        let end = tail.find("</c>").map(|e| e + 4).or_else(|| tail.find("/>").map(|e| e + 2)).unwrap_or(tail.len());
        let cell = &tail[..end];
        let head_end = cell.find('>').unwrap_or(cell.len());
        if !cell[..head_end].contains("t=\"s\"") {
            let v = strip_xml(cell);
            if !v.trim().is_empty() {
                out += v.trim();
                out.push(' ');
            }
        }
        rest = &tail[end..];
    }
    out
}

/// Убирает разметку XML/HTML: абзацы и строки таблиц → перевод строки, ячейки и табуляция → пробел.
pub fn strip_xml(s: &str) -> String {
    const BLOCK: &[&str] = &["w:p", "a:p", "text:p", "text:h", "si", "row", "w:br", "br", "p", "div", "tr", "li", "h1", "h2", "h3"];
    const SPACE: &[&str] = &["w:tab", "w:tc", "c", "td", "th", "text:tab", "text:s", "a:br"];
    let mut out = String::with_capacity(s.len() / 2);
    let mut chars = s.char_indices().peekable();
    let mut skip_until: Option<&str> = None; // содержимое <script>/<style> пропускаем
    while let Some((i, ch)) = chars.next() {
        if ch != '<' {
            if skip_until.is_none() {
                out.push(ch);
            }
            continue;
        }
        let Some(close) = s[i..].find('>') else { break };
        let tag = &s[i + 1..i + close];
        let name = tag.trim_start_matches('/').split(|c: char| c.is_whitespace() || c == '/').next().unwrap_or("").to_lowercase();
        if let Some(end) = skip_until {
            if tag.starts_with('/') && name == end {
                skip_until = None;
            }
        } else if name == "script" || name == "style" {
            if !tag.ends_with('/') {
                skip_until = Some(if name == "script" { "script" } else { "style" });
            }
        } else if BLOCK.contains(&name.as_str()) {
            out.push('\n');
        } else if SPACE.contains(&name.as_str()) {
            out.push(' ');
        }
        // пропускаем сам тег
        while let Some(&(j, _)) = chars.peek() {
            if j > i + close {
                break;
            }
            chars.next();
        }
    }
    decode_entities(&out)
}

fn decode_entities(s: &str) -> String {
    if !s.contains('&') {
        return s.to_string();
    }
    let mut out = String::with_capacity(s.len());
    let mut rest = s;
    while let Some(p) = rest.find('&') {
        out += &rest[..p];
        let tail = &rest[p..];
        // ищем «;» в первых 12 байтах; срез tail[..12] мог бы разрезать букву (кириллица — 2 байта) и уронить программу
        let Some(semi) = tail.bytes().take(12).position(|b| b == b';') else {
            out.push('&');
            rest = &tail[1..];
            continue;
        };
        let ent = &tail[1..semi];
        let rep = match ent {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" => Some('\''),
            "nbsp" => Some(' '),
            _ if ent.starts_with("#x") || ent.starts_with("#X") => u32::from_str_radix(&ent[2..], 16).ok().and_then(char::from_u32),
            _ if ent.starts_with('#') => ent[1..].parse().ok().and_then(char::from_u32),
            _ => None,
        };
        match rep {
            Some(c) => {
                out.push(c);
                rest = &tail[semi + 1..];
            }
            None => {
                out.push('&');
                rest = &tail[1..];
            }
        }
    }
    out + rest
}

// ---------- PDF ----------

fn pdf(path: &Path) -> Option<String> {
    let bytes = std::fs::read(path).ok()?;
    // разбор PDF может упасть на «кривом» файле — это не должно ронять программу
    std::panic::catch_unwind(move || pdf_extract::extract_text_from_mem(&bytes).ok()).ok().flatten()
}

// ---------- старые .doc / .xls (OLE) ----------

/// Грубое извлечение: последовательности символов UTF-16 (так Word хранит кириллицу) и длинные ASCII-строки.
fn ole_text(b: &[u8]) -> String {
    let ok16 = |c: u16| {
        matches!(c, 0x20..=0x7E | 0x400..=0x4FF | 0xA0 | 0xAB | 0xBB | 0x2116 | 0x2013 | 0x2014 | 0x2018..=0x201E | 0x2026 | 0x0D | 0x09)
    };
    let mut out = String::new();
    for offset in 0..2 {
        let mut run: Vec<u16> = Vec::new();
        let mut i = offset;
        let flush = |run: &mut Vec<u16>, out: &mut String| {
            if run.len() >= 4 {
                let s = String::from_utf16_lossy(run);
                if s.chars().filter(|c| c.is_alphanumeric()).count() * 2 >= s.chars().count() {
                    out.push_str(&s);
                    out.push('\n');
                }
            }
            run.clear();
        };
        while i + 1 < b.len() {
            let c = u16::from_le_bytes([b[i], b[i + 1]]);
            if ok16(c) {
                run.push(c);
            } else {
                flush(&mut run, &mut out);
            }
            i += 2;
        }
        flush(&mut run, &mut out);
    }
    // 8-битные строки (латиница, цифры)
    let mut run = String::new();
    for &x in b {
        if (0x20..0x7F).contains(&x) {
            run.push(x as char);
        } else {
            if run.len() >= 6 && run.chars().filter(|c| c.is_alphanumeric()).count() * 2 >= run.len() {
                out += &run;
                out.push('\n');
            }
            run.clear();
        }
    }
    out
}

// ---------- RTF ----------

fn rtf(b: &[u8]) -> String {
    const SKIP: &[&str] = &["fonttbl", "colortbl", "stylesheet", "info", "pict", "themedata", "datastore", "latentstyles", "listtable", "listoverridetable", "rsidtbl", "generator", "xmlnstbl", "mmathPr"];
    let s = b;
    let mut out = String::new();
    let mut i = 0;
    let mut skip_depth: Option<usize> = None;
    let mut depth = 0usize;
    let mut uc_skip = 0usize; // сколько символов-заменителей пропустить после \uN
    while i < s.len() {
        let c = s[i];
        match c {
            b'{' => {
                depth += 1;
                if skip_depth.is_none() {
                    // {\* ...} и служебные таблицы — не текст
                    let rest = &s[i + 1..s.len().min(i + 24)];
                    let word: String = rest.iter().skip(1).take_while(|x| x.is_ascii_alphabetic()).map(|&x| x as char).collect();
                    if rest.starts_with(b"\\*") || (rest.first() == Some(&b'\\') && SKIP.contains(&word.as_str())) {
                        skip_depth = Some(depth);
                    }
                }
                i += 1;
            }
            b'}' => {
                if skip_depth == Some(depth) {
                    skip_depth = None;
                }
                depth = depth.saturating_sub(1);
                i += 1;
            }
            b'\\' => {
                i += 1;
                if i >= s.len() {
                    break;
                }
                let n = s[i];
                if n == b'\'' && i + 2 < s.len() {
                    // \'hh — байт в кодировке 1251
                    if let Ok(v) = u8::from_str_radix(std::str::from_utf8(&s[i + 1..i + 3]).unwrap_or(""), 16) {
                        if skip_depth.is_none() {
                            if uc_skip > 0 {
                                uc_skip -= 1;
                            } else {
                                out.push(cp1251(v));
                            }
                        }
                    }
                    i += 3;
                } else if n.is_ascii_alphabetic() {
                    let start = i;
                    while i < s.len() && s[i].is_ascii_alphabetic() {
                        i += 1;
                    }
                    let word = std::str::from_utf8(&s[start..i]).unwrap_or("");
                    let num_start = i;
                    if i < s.len() && (s[i] == b'-' || s[i].is_ascii_digit()) {
                        i += 1;
                        while i < s.len() && s[i].is_ascii_digit() {
                            i += 1;
                        }
                    }
                    let num: Option<i32> = std::str::from_utf8(&s[num_start..i]).ok().and_then(|x| x.parse().ok());
                    if i < s.len() && s[i] == b' ' {
                        i += 1;
                    }
                    if skip_depth.is_some() {
                        continue;
                    }
                    match word {
                        "par" | "line" | "row" | "sect" | "page" => out.push('\n'),
                        "tab" | "cell" => out.push(' '),
                        "u" => {
                            if let Some(v) = num {
                                let v = if v < 0 { v + 65536 } else { v } as u32;
                                if let Some(ch) = char::from_u32(v) {
                                    out.push(ch);
                                }
                                uc_skip = 1;
                            }
                        }
                        _ => {}
                    }
                } else {
                    // \\ \{ \} и прочие экранированные символы
                    if skip_depth.is_none() && matches!(n, b'\\' | b'{' | b'}') {
                        out.push(n as char);
                    }
                    i += 1;
                }
            }
            b'\r' | b'\n' => i += 1,
            _ => {
                if skip_depth.is_none() {
                    if uc_skip > 0 {
                        uc_skip -= 1;
                    } else {
                        out.push(cp1251(c));
                    }
                }
                i += 1;
            }
        }
    }
    out
}

// ---------- кодировки ----------

/// Байты текстового файла → строка: UTF-8 (с BOM или без), UTF-16 с BOM, иначе Windows-1251.
pub fn decode(b: &[u8]) -> String {
    if b.starts_with(&[0xFF, 0xFE]) {
        let u: Vec<u16> = b[2..].chunks_exact(2).map(|p| u16::from_le_bytes([p[0], p[1]])).collect();
        return String::from_utf16_lossy(&u);
    }
    if b.starts_with(&[0xFE, 0xFF]) {
        let u: Vec<u16> = b[2..].chunks_exact(2).map(|p| u16::from_be_bytes([p[0], p[1]])).collect();
        return String::from_utf16_lossy(&u);
    }
    let b = b.strip_prefix(&[0xEF, 0xBB, 0xBF]).unwrap_or(b);
    match std::str::from_utf8(b) {
        Ok(s) => s.to_string(),
        Err(_) => b.iter().map(|&x| cp1251(x)).collect(),
    }
}

/// Один байт Windows-1251 → символ.
pub fn cp1251(b: u8) -> char {
    const HI: [u16; 64] = [
        0x0402, 0x0403, 0x201A, 0x0453, 0x201E, 0x2026, 0x2020, 0x2021, 0x20AC, 0x2030, 0x0409, 0x2039, 0x040A, 0x040C, 0x040B, 0x040F,
        0x0452, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x0020, 0x2122, 0x0459, 0x203A, 0x045A, 0x045C, 0x045B, 0x045F,
        0x00A0, 0x040E, 0x045E, 0x0408, 0x00A4, 0x0490, 0x00A6, 0x00A7, 0x0401, 0x00A9, 0x0404, 0x00AB, 0x00AC, 0x00AD, 0x00AE, 0x0407,
        0x00B0, 0x00B1, 0x0406, 0x0456, 0x0491, 0x00B5, 0x00B6, 0x00B7, 0x0451, 0x2116, 0x0454, 0x00BB, 0x0458, 0x0405, 0x0455, 0x0457,
    ];
    match b {
        0x00..=0x7F => b as char,
        0x80..=0xBF => char::from_u32(HI[(b - 0x80) as usize] as u32).unwrap_or(' '),
        _ => char::from_u32(0x0410 + (b - 0xC0) as u32).unwrap_or(' '),
    }
}

/// Фрагмент текста вокруг найденного (по символам), с многоточиями.
pub fn snippet(text: &str, low: &str, byte_pos: usize, q_chars: usize) -> String {
    let at = low[..byte_pos.min(low.len())].chars().count();
    let total = text.chars().count();
    let from = at.saturating_sub(70);
    let to = (at + q_chars + 110).min(total);
    let mut s: String = text.chars().skip(from).take(to - from).collect();
    if from > 0 {
        s = format!("…{s}");
    }
    if to < total {
        s.push('…');
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn xml_and_entities() {
        let x = "<w:p><w:r><w:t>Рапорт</w:t></w:r><w:r><w:t xml:space=\"preserve\"> № 28.04</w:t></w:r></w:p><w:p><w:t>ЗББ &amp; РХБЗ</w:t></w:p>";
        assert_eq!(normalize_ws(&strip_xml(x)), "Рапорт № 28.04 ЗББ & РХБЗ");
    }

    #[test]
    fn bare_ampersand_before_cyrillic() {
        // раньше срез по 12 байтам попадал внутрь буквы и ронял разбор
        assert_eq!(decode_entities("Р&Д ааааааааааа &lt;"), "Р&Д ааааааааааа <");
        assert_eq!(decode_entities("&ааааааааааааа"), "&ааааааааааааа");
    }

    #[test]
    fn rtf_cyrillic() {
        let r = br"{\rtf1\ansi\ansicpg1251{\fonttbl{\f0 Times;}}\f0 \'d0\'e0\'ef\'ee\'f0\'f2 \u8470? 5\par}";
        assert_eq!(normalize_ws(&rtf(r)), "Рапорт № 5");
    }

    #[test]
    fn cp1251_text() {
        assert_eq!(decode(&[0xD1, 0xEB, 0xF3, 0xE6, 0xE1, 0xE0, 0x20, 0xB2, 0xD1]), "Служба ІС");
    }

    #[test]
    fn excel_cells_skip_shared_refs() {
        let x = r#"<row><c r="A1" t="s"><v>0</v></c><c r="B1"><v>1234</v></c><c r="C1" t="inlineStr"><is><t>текст</t></is></c></row>"#;
        assert_eq!(normalize_ws(&sheet_values(x)), "1234 текст");
    }
}

#[cfg(test)]
mod real_files {
    /// Ручная проверка на настоящих документах: TEXT_DIR=папка cargo test -- --ignored --nocapture
    #[test]
    #[ignore]
    fn extract_dir() {
        let dir = std::env::var("TEXT_DIR").expect("TEXT_DIR");
        for e in std::fs::read_dir(dir).unwrap().flatten() {
            let r = match super::extract(&e.path()) {
                super::Extracted::Text(t) => t,
                super::Extracted::Empty => "<EMPTY>".into(),
                super::Extracted::Unsupported => "<UNSUPPORTED>".into(),
            };
            let short: String = r.chars().take(160).collect();
            let low = r.to_lowercase();
            println!("{} => {} [рхбз:{} 4471:{} а1234:{}]", e.file_name().to_string_lossy(), short, low.contains("рхбз"), low.contains("4471"), low.contains("а1234"));
        }
    }
}
