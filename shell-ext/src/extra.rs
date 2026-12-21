//! Пункт «Открыть в Рапорт-Контроле» в меню правого щелчка, колонки «Рапорт-Контроль» и ярлыки для папок по типам.
use std::path::Path;
use std::sync::Mutex;

use windows::core::{implement, Error, Interface, Ref, Result, BOOL, GUID, HRESULT, PCWSTR, PWSTR};
use windows::Win32::Foundation::{ERROR_ALREADY_INITIALIZED, E_INVALIDARG, E_NOTIMPL, E_POINTER, PROPERTYKEY, STG_E_ACCESSDENIED, S_FALSE, S_OK};
use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, IBindCtx, IPersistFile, IStream, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STATFLAG_DEFAULT, STATSTG, STGM_READWRITE, STGM_WRITE};
use windows::Win32::System::Registry::{RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ};
use windows::Win32::UI::Shell::PropertiesSystem::{PSRefreshPropertySchema, PSRegisterPropertySchema, PSUnregisterPropertySchema, IInitializeWithStream, IInitializeWithStream_Impl, IPropertyStore, IPropertyStoreCapabilities, IPropertyStoreCapabilities_Impl, IPropertyStore_Impl};
use windows::Win32::UI::Shell::{IEnumExplorerCommand, IExplorerCommand, IExplorerCommand_Impl, IShellItemArray, IShellLinkW, SHStrDupW, ShellLink, ECF_DEFAULT, ECS_ENABLED, ECS_HIDDEN, SIGDN_FILESYSPATH};

use crate::{app_info, info_for, kind_of};

/// Пункт меню правого щелчка.
pub const MENU: GUID = GUID::from_u128(0x22A3621D_9C5C_4A9F_B1E3_7D87E898F928);
/// Обработчик свойств: колонки «Рапорт-Контроль» и «Рапорт-Контроль: рапорт».
pub const PROPS: GUID = GUID::from_u128(0xDBBD342D_DCCF_4B29_AF38_F858C42685C6);
/// Набор наших свойств (схема `.propdesc`): 2 — тип документа, 3 — рапорт.
pub const FMTID: GUID = GUID::from_u128(0x7DB69CC8_3FFB_4E37_8E39_4735D1FE6DB1);
pub const PKEY_KIND: PROPERTYKEY = PROPERTYKEY { fmtid: FMTID, pid: 2 };
pub const PKEY_REPORT: PROPERTYKEY = PROPERTYKEY { fmtid: FMTID, pid: 3 };
/// Где установка запоминает прежний обработчик свойств каждого расширения.
pub const SAVED_HANDLERS: &str = r"SOFTWARE\RaportKontrol\PropertyHandlers";

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}
fn dup(s: &str) -> Result<PWSTR> {
    let w = wide(s);
    unsafe { SHStrDupW(PCWSTR(w.as_ptr())) }
}
/// Ошибка внутри не должна уронить Проводник: панику превращаем в обычную ошибку COM.
fn guard<T>(f: impl FnOnce() -> Result<T>) -> Result<T> {
    std::panic::catch_unwind(std::panic::AssertUnwindSafe(f)).unwrap_or_else(|_| Err(Error::from_hresult(HRESULT(0x8000FFFFu32 as i32))))
}

// ---------- меню ----------

#[implement(IExplorerCommand)]
pub struct Menu;

fn first_path(items: &Ref<'_, IShellItemArray>) -> Option<String> {
    let items = items.as_ref()?;
    unsafe {
        let p = items.GetItemAt(0).ok()?.GetDisplayName(SIGDN_FILESYSPATH).ok()?;
        let s = p.to_string().ok();
        CoTaskMemFree(Some(p.0 as _));
        s
    }
}

pub fn menu_title(lang: &str) -> &'static str {
    match lang {
        "ru" => "Открыть в Рапорт-Контроле",
        "en" => "Open in Raport-Kontrol",
        _ => "Відкрити в Рапорт-Контролі",
    }
}

impl IExplorerCommand_Impl for Menu_Impl {
    fn GetTitle(&self, _items: Ref<'_, IShellItemArray>) -> Result<PWSTR> {
        guard(|| dup(menu_title(&app_info().1)))
    }
    fn GetIcon(&self, _items: Ref<'_, IShellItemArray>) -> Result<PWSTR> {
        guard(|| {
            let exe = app_info().0;
            if exe.is_empty() { Err(E_NOTIMPL.into()) } else { dup(&format!("{exe},0")) }
        })
    }
    fn GetToolTip(&self, _items: Ref<'_, IShellItemArray>) -> Result<PWSTR> {
        Err(E_NOTIMPL.into())
    }
    fn GetCanonicalName(&self) -> Result<GUID> {
        Ok(MENU)
    }
    /// Пункт виден только у файлов и папок, которые есть в программе.
    fn GetState(&self, items: Ref<'_, IShellItemArray>, _slow: BOOL) -> Result<u32> {
        guard(|| {
            let on = first_path(&items).and_then(|p| kind_of(&p)).is_some() && !app_info().0.is_empty();
            Ok(if on { ECS_ENABLED.0 as u32 } else { ECS_HIDDEN.0 as u32 })
        })
    }
    fn Invoke(&self, items: Ref<'_, IShellItemArray>, _ctx: Ref<'_, IBindCtx>) -> Result<()> {
        guard(|| {
            let path = first_path(&items).ok_or_else(|| Error::from_hresult(E_INVALIDARG))?;
            let exe = app_info().0;
            std::process::Command::new(&exe).arg("--open").arg(&path).spawn().map(|_| ()).map_err(|e| Error::new(E_INVALIDARG, e.to_string()))
        })
    }
    fn GetFlags(&self) -> Result<u32> {
        Ok(ECF_DEFAULT.0 as u32)
    }
    fn EnumSubCommands(&self) -> Result<IEnumExplorerCommand> {
        Err(E_NOTIMPL.into())
    }
}

// ---------- колонки ----------

/// Обработчик свойств, который ставится поверх прежнего обработчика расширения: всё, что тот умеет
/// (автор, страницы, размеры фото…), передаётся ему, а к его свойствам добавляются наши два.
/// Работает в отдельном процессе Windows, как и прежний, поэтому файл приходит потоком: путь неизвестен,
/// известны имя и размер — по ним и ищем в списке программы.
#[implement(IInitializeWithStream, IPropertyStore, IPropertyStoreCapabilities)]
pub struct Props {
    st: Mutex<PState>,
    /// для проверки: прежний обработчик задан явно, а не взят из реестра
    forced: Option<Option<GUID>>,
}
#[derive(Default)]
struct PState {
    ready: bool,
    inner: Option<IPropertyStore>,
    ours: Option<(String, String)>,
}
impl Props {
    pub fn new() -> Self {
        Props { st: Mutex::new(PState::default()), forced: None }
    }
    pub fn with_inner(inner: Option<GUID>) -> Self {
        Props { st: Mutex::new(PState::default()), forced: Some(inner) }
    }
}

/// Прежний обработчик расширения, сохранённый при установке.
pub fn saved_handler(ext: &str) -> Option<GUID> {
    let (key, val) = (wide(SAVED_HANDLERS), wide(&ext.to_lowercase()));
    let mut buf = [0u16; 64];
    let mut len = (buf.len() * 2) as u32;
    let r = unsafe { RegGetValueW(HKEY_LOCAL_MACHINE, PCWSTR(key.as_ptr()), PCWSTR(val.as_ptr()), RRF_RT_REG_SZ, None, Some(buf.as_mut_ptr() as _), Some(&mut len)) };
    if r.is_err() {
        return None;
    }
    parse_guid(&String::from_utf16_lossy(&buf[..(len as usize / 2).saturating_sub(1)]))
}

/// `{XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX}` → GUID.
pub fn parse_guid(s: &str) -> Option<GUID> {
    let hex: String = s.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    (hex.len() == 32 && s.trim().len() <= 38).then(|| u128::from_str_radix(&hex, 16).ok().map(GUID::from_u128)).flatten()
}

/// Можно ли поставить колонки поверх обработчика `clsid`: он должен принимать файл потоком.
/// Обработчики, которым нужен путь, не трогаем — расширение остаётся без колонок.
pub fn can_wrap(clsid: &str) -> bool {
    let Some(g) = parse_guid(clsid) else { return false };
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        CoCreateInstance::<_, windows::core::IUnknown>(&g, None, CLSCTX_INPROC_SERVER).is_ok_and(|u| u.cast::<IInitializeWithStream>().is_ok())
    }
}

/// Зарегистрировать (`on`) или убрать схему наших свойств. Нужны права администратора.
pub fn schema(path: &Path, on: bool) -> Result<()> {
    let w = wide(&path.to_string_lossy());
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let r = if on { PSRegisterPropertySchema(PCWSTR(w.as_ptr())) } else { PSUnregisterPropertySchema(PCWSTR(w.as_ptr())) };
        let _ = PSRefreshPropertySchema();
        r
    }
}

fn is_ours(key: *const PROPERTYKEY) -> bool {
    !key.is_null() && unsafe { (*key).fmtid == FMTID }
}
fn lock(p: &Props) -> std::sync::MutexGuard<'_, PState> {
    p.st.lock().unwrap_or_else(|e| e.into_inner())
}

impl IInitializeWithStream_Impl for Props_Impl {
    fn Initialize(&self, stream: Ref<'_, IStream>, mode: u32) -> Result<()> {
        guard(|| {
            let stream = stream.ok()?;
            let mut st = lock(self);
            if st.ready {
                return Err(HRESULT::from_win32(ERROR_ALREADY_INITIALIZED.0).into());
            }
            let mut stat = STATSTG::default();
            unsafe { stream.Stat(&mut stat, STATFLAG_DEFAULT)? };
            let name = if stat.pwcsName.is_null() { String::new() } else { unsafe { let n = stat.pwcsName.to_string().unwrap_or_default(); CoTaskMemFree(Some(stat.pwcsName.0 as _)); n } };
            let ext = Path::new(&name).extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
            let writing = mode & (STGM_WRITE.0 | STGM_READWRITE.0) != 0;
            if let Some(clsid) = self.forced.unwrap_or_else(|| saved_handler(&ext)) {
                let inner = (|| -> Result<IPropertyStore> {
                    let init: IInitializeWithStream = unsafe { CoCreateInstance(&clsid, None, CLSCTX_INPROC_SERVER)? };
                    unsafe { init.Initialize(stream, mode)? };
                    init.cast()
                })();
                match inner {
                    Ok(s) => st.inner = Some(s),
                    // запись — только через прежний обработчик; при чтении наши колонки покажем и без него
                    Err(e) if writing => return Err(e),
                    Err(_) => {}
                }
            }
            st.ours = info_for(&name, stat.cbSize);
            st.ready = true;
            Ok(())
        })
    }
}

impl IPropertyStore_Impl for Props_Impl {
    fn GetCount(&self) -> Result<u32> {
        guard(|| {
            let st = lock(self);
            let n = match &st.inner { Some(i) => unsafe { i.GetCount()? }, None => 0 };
            Ok(n + if st.ours.is_some() { 2 } else { 0 })
        })
    }
    fn GetAt(&self, i: u32, key: *mut PROPERTYKEY) -> Result<()> {
        guard(|| {
            if key.is_null() {
                return Err(E_POINTER.into());
            }
            let st = lock(self);
            let n = match &st.inner { Some(s) => unsafe { s.GetCount()? }, None => 0 };
            if i < n {
                return unsafe { st.inner.as_ref().unwrap().GetAt(i, key) };
            }
            match (st.ours.is_some(), i - n) {
                (true, 0) => unsafe { *key = PKEY_KIND },
                (true, 1) => unsafe { *key = PKEY_REPORT },
                _ => return Err(E_INVALIDARG.into()),
            }
            Ok(())
        })
    }
    fn GetValue(&self, key: *const PROPERTYKEY) -> Result<PROPVARIANT> {
        guard(|| {
            if key.is_null() {
                return Err(E_POINTER.into());
            }
            let st = lock(self);
            if is_ours(key) {
                let v = st.ours.as_ref().map(|(k, r)| if unsafe { (*key).pid } == PKEY_KIND.pid { k.as_str() } else { r.as_str() });
                return Ok(v.filter(|s| !s.is_empty()).map(PROPVARIANT::from).unwrap_or_default());
            }
            match &st.inner {
                Some(s) => unsafe { s.GetValue(key) },
                None => Ok(PROPVARIANT::default()),
            }
        })
    }
    fn SetValue(&self, key: *const PROPERTYKEY, v: *const PROPVARIANT) -> Result<()> {
        guard(|| {
            let st = lock(self);
            match &st.inner {
                Some(s) if !is_ours(key) => unsafe { s.SetValue(key, v) },
                _ => Err(STG_E_ACCESSDENIED.into()),
            }
        })
    }
    fn Commit(&self) -> Result<()> {
        guard(|| match &lock(self).inner {
            Some(s) => unsafe { s.Commit() },
            None => Ok(()),
        })
    }
}

impl IPropertyStoreCapabilities_Impl for Props_Impl {
    fn IsPropertyWritable(&self, key: *const PROPERTYKEY) -> HRESULT {
        guard(|| {
            let st = lock(self);
            Ok(match &st.inner {
                _ if is_ours(key) => S_FALSE,
                None => S_FALSE,
                Some(s) => match s.cast::<IPropertyStoreCapabilities>() {
                    Ok(c) => unsafe { c.IsPropertyWritable(key) },
                    Err(_) => S_OK, // прежний обработчик не уточняет — значит, может писать всё
                },
            })
        })
        .unwrap_or(S_FALSE)
    }
}

// ---------- ярлыки ----------

/// Ярлык `lnk` на файл или папку `target` (поток должен быть инициализирован для COM: делает это сама).
pub fn make_link(lnk: &Path, target: &Path, desc: &str) -> Result<()> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let sl: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
        let t = wide(&target.to_string_lossy());
        sl.SetPath(PCWSTR(t.as_ptr()))?;
        if let Some(dir) = target.parent() {
            let d = wide(&dir.to_string_lossy());
            sl.SetWorkingDirectory(PCWSTR(d.as_ptr()))?;
        }
        let d = wide(desc);
        sl.SetDescription(PCWSTR(d.as_ptr()))?;
        let pf: IPersistFile = sl.cast()?;
        let l = wide(&lnk.to_string_lossy());
        pf.Save(PCWSTR(l.as_ptr()), true)
    }
}

/// Схема наших свойств для Windows (подписи колонок — на языке программы).
pub fn propdesc(kind_label: &str, report_label: &str) -> String {
    let esc = |s: &str| s.replace('&', "&amp;").replace('<', "&lt;").replace('"', "&quot;");
    let one = |name: &str, pid: u32, label: &str| {
        format!(
            r#"    <propertyDescription name="RaportKontrol.{name}" formatID="{{{FMTID:?}}}" propID="{pid}">
      <searchInfo inInvertedIndex="false" isColumn="false"/>
      <typeInfo type="String" isInnate="true" canGroupBy="true" canStackBy="true" isViewable="true" isQueryable="true"/>
      <labelInfo label="{}"/>
      <displayInfo displayType="String" defaultColumnWidth="18"/>
    </propertyDescription>
"#,
            esc(label)
        )
    };
    format!(
        "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<schema xmlns=\"http://schemas.microsoft.com/windows/2006/propertydescription\" schemaVersion=\"1.0\">\n  <propertyDescriptionList publisher=\"RaportKontrol\" product=\"RaportKontrol\">\n{}{}  </propertyDescriptionList>\n</schema>\n",
        one("Kind", 2, kind_label),
        one("Report", 3, report_label)
    )
}

