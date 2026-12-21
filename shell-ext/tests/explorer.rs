//! Библиотека отвечает так, как её спрашивает Проводник: через COM, без установки в систему.
use std::ffi::c_void;
use windows::core::{Interface, GUID, HRESULT, PCWSTR};
use windows::Win32::Foundation::{CLASS_E_CLASSNOTAVAILABLE, S_FALSE, S_OK};
use windows::Win32::System::Com::IClassFactory;
use windows::Win32::UI::Shell::{IShellIconOverlayIdentifier, ISIOI_ICONFILE, ISIOI_ICONINDEX};

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}

#[test]
fn overlays_answer_like_explorer_asks() {
    let dir = std::env::temp_dir().join(format!("rk-shell-test-{}", std::process::id()));
    std::fs::create_dir_all(dir.join("RaportKontrol")).unwrap();
    std::env::set_var("LOCALAPPDATA", &dir);
    let list = dir.join("RaportKontrol").join("explorer-marks.txt");
    std::fs::write(&list, "r\tc:\\д\\рапорт 145.docx\ns\tc:\\д\\відомість збб.pdf\no\tc:\\д\\наказ.pdf\np\tc:\\д\\пакет 145\n").unwrap();

    let files = ["C:\\Д\\Рапорт 145.docx", "C:\\Д\\Відомість ЗББ.pdf", "C:\\Д\\Наказ.pdf", "C:\\Д\\Пакет 145"];
    for (k, (clsid, _, name)) in rk_shell::KINDS.iter().enumerate() {
        let mut f: *mut c_void = std::ptr::null_mut();
        assert_eq!(unsafe { rk_shell::DllGetClassObject(clsid, &IClassFactory::IID, &mut f) }, S_OK);
        let f = unsafe { IClassFactory::from_raw(f) };
        let ov: IShellIconOverlayIdentifier = unsafe { f.CreateInstance(None) }.unwrap();
        let ask = |p: &str| -> HRESULT { let w = wide(p); unsafe { (Interface::vtable(&ov).IsMemberOf)(Interface::as_raw(&ov), PCWSTR(w.as_ptr()), 0) } };
        // своя метка — только у файла своего типа
        for (j, file) in files.iter().enumerate() {
            assert_eq!(ask(file), if j == k { S_OK } else { S_FALSE }, "{name}: {file}");
        }
        assert_eq!(ask("C:\\Д\\чужий.pdf"), S_FALSE);
        let mut buf = vec![0u16; 260];
        let (mut idx, mut flags) = (-1i32, 0u32);
        unsafe { ov.GetOverlayInfo(&mut buf, &mut idx, &mut flags) }.unwrap();
        let ico = String::from_utf16_lossy(&buf[..buf.iter().position(|&c| c == 0).unwrap()]);
        assert!(ico.ends_with(&format!("rk-{name}.ico")), "{ico}");
        assert_eq!((idx, flags), (0, ISIOI_ICONFILE | ISIOI_ICONINDEX));
        assert_eq!(unsafe { ov.GetPriority() }.unwrap(), 0);
    }

    // программа изменила список — новые ответы без перезапуска Проводника
    std::thread::sleep(std::time::Duration::from_millis(50));
    std::fs::write(&list, "s\tc:\\д\\рапорт 145.docx\n").unwrap();
    std::thread::sleep(std::time::Duration::from_millis(500));
    assert_eq!(rk_shell::kind_of("C:\\Д\\Рапорт 145.docx"), Some(b's'));
    assert_eq!(rk_shell::kind_of("C:\\Д\\Наказ.pdf"), None);
    // списка нет (метки выключены) — меток нет
    std::fs::remove_file(&list).unwrap();
    std::thread::sleep(std::time::Duration::from_millis(500));
    assert_eq!(rk_shell::kind_of("C:\\Д\\Рапорт 145.docx"), None);

    let mut f: *mut c_void = std::ptr::null_mut();
    assert_eq!(unsafe { rk_shell::DllGetClassObject(&GUID::from_u128(1), &IClassFactory::IID, &mut f) }, CLASS_E_CLASSNOTAVAILABLE);
    let _ = std::fs::remove_dir_all(&dir);
}
