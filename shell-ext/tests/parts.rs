//! Пункт меню, колонки и ярлыки — так, как их вызывает Проводник, без установки в систему.
use windows::core::*;
use windows::Win32::Foundation::S_FALSE;
use windows::Win32::System::Com::*;
use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;
use windows::Win32::UI::Shell::PropertiesSystem::*;
use windows::Win32::UI::Shell::*;

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}
fn items(path: &std::path::Path) -> IShellItemArray {
    let w = wide(&path.to_string_lossy());
    let item: IShellItem = unsafe { SHCreateItemFromParsingName(PCWSTR(w.as_ptr()), None) }.unwrap();
    unsafe { SHCreateShellItemArrayFromShellItem(&item) }.unwrap()
}

#[test]
fn menu_columns_and_links() {
    unsafe { let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED); }
    let dir = std::env::temp_dir().join(format!("rk-parts-{}", std::process::id()));
    let docs = dir.join("Документи");
    std::fs::create_dir_all(dir.join("RaportKontrol")).unwrap();
    std::fs::create_dir_all(&docs).unwrap();
    std::env::set_var("LOCALAPPDATA", &dir);
    // настоящая картинка: обработчик фото Windows должен отдать её размеры
    let jpg = docs.join("Відомість ЗББ.jpg");
    let img = include_bytes!("tiny.jpg").to_vec(); // 60×40
    std::fs::write(&jpg, &img).unwrap();
    let other = docs.join("чужий.jpg");
    std::fs::write(&other, &img).unwrap();
    let base = dir.join("RaportKontrol");
    std::fs::write(base.join("explorer-marks.txt"), format!("s\t{}\n", rk_shell::norm(&jpg.to_string_lossy()))).unwrap();
    std::fs::write(base.join("explorer-cols.txt"), format!("відомість збб.jpg\t{}\tВідомість\t№ 145/2 · ЗББ\n", img.len())).unwrap();
    let exe = std::env::current_exe().unwrap();
    std::fs::write(base.join("explorer-app.txt"), format!("{}\nuk\n", exe.display())).unwrap();

    // ---- меню: виден у файла из программы, скрыт у чужого
    let menu: IExplorerCommand = rk_shell::extra::Menu.into();
    assert_eq!(unsafe { menu.GetState(&items(&jpg), true) }.unwrap(), ECS_ENABLED.0 as u32);
    assert_eq!(unsafe { menu.GetState(&items(&other), true) }.unwrap(), ECS_HIDDEN.0 as u32);
    assert_eq!(unsafe { menu.GetState(None, true) }.unwrap(), ECS_HIDDEN.0 as u32);
    let t = unsafe { menu.GetTitle(&items(&jpg)) }.unwrap();
    assert_eq!(unsafe { t.to_string() }.unwrap(), "Відкрити в Рапорт-Контролі");
    unsafe { CoTaskMemFree(Some(t.0 as _)) };
    let ic = unsafe { menu.GetIcon(None) }.unwrap();
    assert!(unsafe { ic.to_string() }.unwrap().ends_with(",0"));
    unsafe { CoTaskMemFree(Some(ic.0 as _)) };

    // ---- колонки поверх обработчика фото Windows
    let photo = GUID::from_u128(0xa38b883c_1682_497e_97b0_0a3a9e801682);
    let open = |p: &std::path::Path, inner: Option<GUID>| -> IPropertyStore {
        let w = wide(&p.to_string_lossy());
        let stream = unsafe { SHCreateStreamOnFileEx(PCWSTR(w.as_ptr()), STGM_READ.0, 0, false, None) }.unwrap();
        let init: IInitializeWithStream = rk_shell::extra::Props::with_inner(inner).into();
        unsafe { init.Initialize(&stream, STGM_READ.0) }.unwrap();
        // второй раз — ошибка, как требует Windows
        assert!(unsafe { init.Initialize(&stream, STGM_READ.0) }.is_err());
        init.cast().unwrap()
    };
    let text = |ps: &IPropertyStore, k: &windows::Win32::Foundation::PROPERTYKEY| unsafe { ps.GetValue(k) }.unwrap().to_string();
    let plain: IPropertyStore = unsafe { SHGetPropertyStoreFromParsingName(PCWSTR(wide(&jpg.to_string_lossy()).as_ptr()), None, GPS_DEFAULT) }.unwrap();
    let ps = open(&jpg, Some(photo));
    // свойства обработчика фото на месте и те же…
    let width = windows::Win32::Foundation::PROPERTYKEY { fmtid: GUID::from_u128(0x6444048F_4C8B_11D1_8B70_080036B11A03), pid: 3 };
    assert_eq!(text(&ps, &width), "60", "ширина картинки от обработчика фото");
    let n = unsafe { ps.GetCount() }.unwrap();
    assert!(n >= 3, "{n}");
    // …а наши два — последними
    let mut k = Default::default();
    unsafe { ps.GetAt(n - 2, &mut k) }.unwrap();
    assert_eq!(k, rk_shell::extra::PKEY_KIND);
    assert_eq!(text(&ps, &rk_shell::extra::PKEY_KIND), "Відомість");
    assert_eq!(text(&ps, &rk_shell::extra::PKEY_REPORT), "№ 145/2 · ЗББ");
    let caps: IPropertyStoreCapabilities = ps.cast().unwrap();
    assert_eq!(unsafe { caps.IsPropertyWritable(&rk_shell::extra::PKEY_KIND) }, S_FALSE);
    assert!(unsafe { ps.SetValue(&rk_shell::extra::PKEY_KIND, &PROPVARIANT::from("x")) }.is_err());
    // чужой файл: только свойства фото
    let ps2 = open(&other, Some(photo));
    assert_eq!(text(&ps2, &rk_shell::extra::PKEY_KIND), "");
    assert_eq!(text(&ps2, &width), "60");
    // расширения без прежнего обработчика: только наши
    let ps3 = open(&jpg, None);
    assert_eq!(unsafe { ps3.GetCount() }.unwrap(), 2);
    drop(plain);

    // ---- ярлык
    let lnk = dir.join("Відомості").join("Відомість ЗББ.jpg.lnk");
    std::fs::create_dir_all(lnk.parent().unwrap()).unwrap();
    rk_shell::make_link(&lnk, &jpg, "№ 145/2").unwrap();
    let sl: IShellLinkW = unsafe { CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER) }.unwrap();
    let pf: IPersistFile = sl.cast().unwrap();
    unsafe { pf.Load(PCWSTR(wide(&lnk.to_string_lossy()).as_ptr()), STGM_READ) }.unwrap();
    let mut buf = [0u16; 400];
    unsafe { sl.GetPath(&mut buf, std::ptr::null_mut(), 0) }.unwrap();
    let target = String::from_utf16_lossy(&buf[..buf.iter().position(|&c| c == 0).unwrap()]);
    assert_eq!(target.to_lowercase(), jpg.to_string_lossy().to_lowercase());

    // ---- схема свойств — правильный XML
    let x = rk_shell::propdesc("Рапорт-Контроль", "Рапорт-Контроль: рапорт");
    assert!(x.contains("formatID=\"{7DB69CC8-3FFB-4E37-8E39-4735D1FE6DB1}\""), "{x}");
    let _ = std::fs::remove_dir_all(&dir);
}
