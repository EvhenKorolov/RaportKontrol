//! Метки Рапорт-Контроля на значках файлов в Проводнике Windows.
//!
//! Проводник загружает эту библиотеку и для каждого файла спрашивает каждую из четырёх меток:
//! «этот файл твой?». Ответ берётся из списка, который пишет программа
//! (`%LOCALAPPDATA%\RaportKontrol\explorer-marks.txt`): строка = буква типа, табуляция, путь в нижнем регистре.
//! Базу программа здесь не открываем: Проводник спрашивает очень часто, ответ должен быть мгновенным.
#![allow(non_snake_case)]

pub mod extra;
pub use extra::{can_wrap, make_link, menu_title, propdesc, schema, MENU, PROPS, SAVED_HANDLERS};

use std::collections::HashMap;
use std::ffi::c_void;
use std::os::windows::ffi::OsStrExt;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime};

use windows::core::{implement, Error, Interface, Ref, Result, BOOL, GUID, HRESULT, IUnknown, PCWSTR, PWSTR};
use windows::Win32::Foundation::{CLASS_E_CLASSNOTAVAILABLE, CLASS_E_NOAGGREGATION, E_FAIL, E_POINTER, HMODULE, S_FALSE};
use windows::Win32::System::Com::{IClassFactory, IClassFactory_Impl};
use windows::Win32::System::LibraryLoader::{GetModuleFileNameW, GetModuleHandleExW, GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS, GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT};
use windows::Win32::UI::Shell::{IShellIconOverlayIdentifier, IShellIconOverlayIdentifier_Impl, ISIOI_ICONFILE, ISIOI_ICONINDEX};

/// Метки: класс COM, буква в списке, имя значка (`rk-<имя>.ico` рядом с библиотекой).
pub const KINDS: [(GUID, u8, &str); 4] = [
    (GUID::from_u128(0x58A8D83E_7E9E_4D26_9A13_008880D57E7B), b'r', "report"),
    (GUID::from_u128(0x8B976D79_2486_4620_927A_F62D9E5A88F6), b's', "sheet"),
    (GUID::from_u128(0xD25CB257_BE9B_44DF_95E7_17BE0439A370), b'o', "order"),
    (GUID::from_u128(0xC16E3AF1_B646_4279_BB19_3DE5F18192EE), b'p', "package"),
];

/// Класс метки `i` в виде `{XXXXXXXX-XXXX-...}` — так он записывается в реестр.
pub fn clsid(i: usize) -> String {
    format!("{{{:?}}}", KINDS[i].0)
}

/// Папка программы для Проводника: списки, ярлыки, библиотека.
pub fn data_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|d| PathBuf::from(d).join("RaportKontrol"))
}
/// Файл со списком отмеченных путей для текущего пользователя.
pub fn marks_file() -> Option<PathBuf> {
    data_dir().map(|d| d.join("explorer-marks.txt"))
}
/// Метки ярлыков в папках по типам (их пишет фоновый поток программы, отдельно от основного списка).
pub fn links_file() -> Option<PathBuf> {
    data_dir().map(|d| d.join("explorer-marks-links.txt"))
}
/// Для колонок: имя файла (нижний регистр), размер, тип документа и рапорт — словами на языке программы.
pub fn cols_file() -> Option<PathBuf> {
    data_dir().map(|d| d.join("explorer-cols.txt"))
}
/// Для пункта меню: путь к программе и язык.
pub fn app_file() -> Option<PathBuf> {
    data_dir().map(|d| d.join("explorer-app.txt"))
}

/// Путь в том виде, в каком его сравниваем: обратные косые черты, без косой в конце, нижний регистр.
pub fn norm(p: &str) -> String {
    let s = p.replace('/', "\\");
    let s = s.strip_prefix("\\\\?\\").unwrap_or(&s);
    let s = if s.len() > 3 { s.trim_end_matches('\\') } else { s };
    s.to_lowercase()
}

pub fn parse(text: &str) -> HashMap<String, u8> {
    text.lines()
        .filter_map(|l| {
            let (k, p) = l.split_once('\t')?;
            let k = *k.as_bytes().first()?;
            KINDS.iter().any(|x| x.1 == k).then(|| (norm(p), k))
        })
        .collect()
}

/// Строки списка для колонок: имя → [(размер, тип, рапорт)].
pub type Cols = HashMap<String, Vec<(u64, String, String)>>;
pub fn parse_cols(text: &str) -> Cols {
    let mut m: Cols = HashMap::new();
    for l in text.lines() {
        let mut f = l.split('\t');
        let (Some(name), Some(size), Some(kind), report) = (f.next(), f.next(), f.next(), f.next()) else { continue };
        m.entry(name.to_lowercase()).or_default().push((size.parse().unwrap_or(0), kind.to_string(), report.unwrap_or("").to_string()));
    }
    m
}
/// Тип и рапорт файла по имени и размеру. Одноимённых несколько — берём файл того же размера;
/// если и так неоднозначно, но тип у всех один, показываем только тип.
pub fn pick(cols: &Cols, name: &str, size: u64) -> Option<(String, String)> {
    let all = cols.get(&name.to_lowercase())?;
    let same: Vec<_> = all.iter().filter(|x| x.0 == size).collect();
    let c: Vec<_> = if same.is_empty() { all.iter().collect() } else { same };
    let (k, r) = (&c[0].1, &c[0].2);
    if c.iter().all(|x| &x.1 == k && &x.2 == r) {
        Some((k.clone(), r.clone()))
    } else if c.iter().all(|x| &x.1 == k) {
        Some((k.clone(), String::new()))
    } else {
        None
    }
}

/// Файл, который программа переписывает: перечитывается, когда изменился (проверка не чаще раза в 0,4 с).
struct Watched<T> {
    val: T,
    stamp: Option<(SystemTime, u64)>,
    checked: Option<Instant>,
}
fn watched<T: Default, R>(cell: &Mutex<Option<Watched<T>>>, file: Option<PathBuf>, parse: impl Fn(&str) -> T, read: impl FnOnce(&T) -> R) -> R {
    let mut g = cell.lock().unwrap_or_else(|e| e.into_inner());
    let c = g.get_or_insert_with(|| Watched { val: T::default(), stamp: None, checked: None });
    let now = Instant::now();
    if c.checked.map_or(true, |t| now.duration_since(t) >= Duration::from_millis(400)) {
        c.checked = Some(now);
        let stamp = file.as_ref().and_then(|f| std::fs::metadata(f).ok()).map(|m| (m.modified().unwrap_or(SystemTime::UNIX_EPOCH), m.len()));
        if stamp != c.stamp || stamp.is_none() {
            c.stamp = stamp;
            c.val = file.filter(|_| stamp.is_some()).and_then(|f| std::fs::read_to_string(f).ok()).map(|t| parse(&t)).unwrap_or_default();
        }
    }
    read(&c.val)
}
static MARKS: Mutex<Option<Watched<HashMap<String, u8>>>> = Mutex::new(None);
static LINKS: Mutex<Option<Watched<HashMap<String, u8>>>> = Mutex::new(None);
static COLS: Mutex<Option<Watched<Cols>>> = Mutex::new(None);
static APP: Mutex<Option<Watched<(String, String)>>> = Mutex::new(None);

/// Тип метки файла или папки.
pub fn kind_of(path: &str) -> Option<u8> {
    let key = norm(path);
    watched(&MARKS, marks_file(), parse, |m| m.get(&key).copied())
        .or_else(|| watched(&LINKS, links_file(), parse, |m| m.get(&key).copied()))
}
/// Тип документа и рапорт словами — для колонок.
pub fn info_for(name: &str, size: u64) -> Option<(String, String)> {
    watched(&COLS, cols_file(), parse_cols, |m| pick(m, name, size))
}
/// Путь к программе и язык.
pub fn app_info() -> (String, String) {
    watched(&APP, app_file(), |t| {
        let mut l = t.lines();
        (l.next().unwrap_or("").trim().to_string(), l.next().unwrap_or("").trim().to_string())
    }, |v| v.clone())
}

/// Папка, где лежит эта библиотека (там же значки).
fn own_dir() -> Option<PathBuf> {
    let mut h = HMODULE::default();
    unsafe {
        GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT, PCWSTR(own_dir as *const u16), &mut h).ok()?;
        let mut buf = vec![0u16; 1024];
        let n = GetModuleFileNameW(Some(h), &mut buf) as usize;
        (n > 0 && n < buf.len()).then(|| PathBuf::from(String::from_utf16_lossy(&buf[..n])).parent().map(PathBuf::from))?
    }
}

#[implement(IShellIconOverlayIdentifier)]
struct Overlay {
    kind: usize,
}

impl IShellIconOverlayIdentifier_Impl for Overlay_Impl {
    fn IsMemberOf(&self, path: &PCWSTR, _attrib: u32) -> Result<()> {
        let want = KINDS[self.kind].1;
        // ошибка внутри не должна уронить Проводник: в худшем случае метки просто нет
        let hit = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            !path.is_null() && unsafe { path.to_string() }.ok().and_then(|p| kind_of(&p)) == Some(want)
        }))
        .unwrap_or(false);
        if hit {
            Ok(())
        } else {
            Err(Error::from_hresult(S_FALSE))
        }
    }

    fn GetOverlayInfo(&self, file: PWSTR, cchmax: i32, index: *mut i32, flags: *mut u32) -> Result<()> {
        if file.is_null() || index.is_null() || flags.is_null() {
            return Err(E_POINTER.into());
        }
        let ico = own_dir().ok_or_else(|| Error::from_hresult(E_FAIL))?.join(format!("rk-{}.ico", KINDS[self.kind].2));
        let w: Vec<u16> = ico.as_os_str().encode_wide().chain(Some(0)).collect();
        if w.len() > cchmax.max(0) as usize {
            return Err(E_FAIL.into());
        }
        unsafe {
            std::ptr::copy_nonoverlapping(w.as_ptr(), file.0, w.len());
            *index = 0;
            *flags = ISIOI_ICONFILE | ISIOI_ICONINDEX;
        }
        Ok(())
    }

    fn GetPriority(&self) -> Result<i32> {
        Ok(0)
    }
}

/// Что выдаёт фабрика: метку (номер), пункт меню или обработчик колонок.
#[derive(Clone, Copy)]
enum What {
    Mark(usize),
    Menu,
    Props,
}

#[implement(IClassFactory)]
struct Factory {
    what: What,
}

impl IClassFactory_Impl for Factory_Impl {
    fn CreateInstance(&self, outer: Ref<'_, IUnknown>, riid: *const GUID, ppv: *mut *mut c_void) -> Result<()> {
        if ppv.is_null() || riid.is_null() {
            return Err(E_POINTER.into());
        }
        unsafe { *ppv = std::ptr::null_mut() };
        if !outer.is_null() {
            return Err(CLASS_E_NOAGGREGATION.into());
        }
        let unk: IUnknown = match self.what {
            What::Mark(kind) => Overlay { kind }.into(),
            What::Menu => extra::Menu.into(),
            What::Props => extra::Props::new().into(),
        };
        unsafe { unk.query(riid, ppv).ok() }
    }

    fn LockServer(&self, _lock: BOOL) -> Result<()> {
        Ok(())
    }
}

/// Точка входа COM: Проводник просит фабрику метки, пункта меню или обработчика колонок.
#[no_mangle]
pub unsafe extern "system" fn DllGetClassObject(clsid: *const GUID, riid: *const GUID, ppv: *mut *mut c_void) -> HRESULT {
    if ppv.is_null() || clsid.is_null() || riid.is_null() {
        return E_POINTER;
    }
    unsafe { *ppv = std::ptr::null_mut() };
    let id = unsafe { *clsid };
    let what = match KINDS.iter().position(|k| k.0 == id) {
        Some(kind) => What::Mark(kind),
        None if id == MENU => What::Menu,
        None if id == PROPS => What::Props,
        None => return CLASS_E_CLASSNOTAVAILABLE,
    };
    let f: IClassFactory = Factory { what }.into();
    unsafe { f.query(riid, ppv) }
}

/// Библиотека остаётся в памяти, пока работает Проводник: так проще и надёжнее.
#[no_mangle]
pub extern "system" fn DllCanUnloadNow() -> HRESULT {
    S_FALSE
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paths_compare_regardless_of_case_and_slashes() {
        assert_eq!(norm("C:/Users/Я/Відомість.PDF"), "c:\\users\\я\\відомість.pdf");
        assert_eq!(norm("\\\\?\\C:\\Пакет\\"), "c:\\пакет");
        assert_eq!(norm("C:\\"), "c:\\");
        let m = parse("s\tc:\\a\\ВІДОМІСТЬ.pdf\nx\tc:\\bad\nbroken line\no\tC:/b/наказ.docx\n");
        assert_eq!(m.len(), 2);
        assert_eq!(m.get("c:\\a\\відомість.pdf"), Some(&b's'));
        assert_eq!(m.get("c:\\b\\наказ.docx"), Some(&b'o'));
    }
}
