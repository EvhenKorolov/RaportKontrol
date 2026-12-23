//! То, что в Windows и macOS делается по-разному: открыть файл или адрес, показать файл в папке,
//! где хранить данные, автозапуск, ярлыки, уведомления.
//!
//! В Windows — Проводник, реестр и уведомления Windows; в macOS — `open`, `osascript`,
//! LaunchAgent в `~/Library/LaunchAgents` и данные в `~/Library/Application Support`.

use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Открыть файл, папку или адрес в программе по умолчанию.
pub fn open(target: &str) -> bool {
    #[cfg(windows)]
    {
        Command::new("explorer").arg(target).creation_flags(CREATE_NO_WINDOW).spawn().is_ok()
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("/usr/bin/open").arg(target).spawn().is_ok()
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        Command::new("xdg-open").arg(target).spawn().is_ok()
    }
}

/// Открыть адрес в браузере.
pub fn open_url(url: &str) -> bool {
    #[cfg(windows)]
    {
        Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).creation_flags(CREATE_NO_WINDOW).spawn().is_ok()
    }
    #[cfg(not(windows))]
    {
        open(url)
    }
}

/// Показать файл выделенным в его папке (Проводник / Finder).
pub fn reveal(path: &Path) -> bool {
    if path.exists() {
        #[cfg(windows)]
        {
            return Command::new("explorer")
                .raw_arg(format!("/select,\"{}\"", path.display()))
                .creation_flags(CREATE_NO_WINDOW)
                .spawn()
                .is_ok();
        }
        #[cfg(target_os = "macos")]
        {
            return Command::new("/usr/bin/open").arg("-R").arg(path).spawn().is_ok();
        }
    }
    match path.parent() {
        Some(dir) if dir.is_dir() => open(&dir.to_string_lossy()),
        _ => false,
    }
}

/// Папка данных программы по умолчанию (база, копии, эмблема).
/// Windows — `data` рядом с exe (программа переносная); macOS — `~/Library/Application Support/RaportKontrol`,
/// потому что внутрь пакета `.app` писать нельзя (подпись и защита папки «Программы»).
pub fn default_data_dir() -> PathBuf {
    #[cfg(target_os = "macos")]
    {
        if let Some(home) = std::env::var_os("HOME") {
            return PathBuf::from(home).join("Library").join("Application Support").join("RaportKontrol");
        }
    }
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("."));
    exe.parent().unwrap_or(Path::new(".")).join("data")
}

/// Имя пользователя для журнала изменений.
pub fn user_name() -> String {
    std::env::var("USERNAME").or_else(|_| std::env::var("USER")).unwrap_or_default()
}

/// Корневая папка OneDrive, если он установлен.
pub fn onedrive_root() -> Option<String> {
    let env = ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"]
        .iter()
        .filter_map(|k| std::env::var(k).ok())
        .find(|p| !p.trim().is_empty() && Path::new(p).is_dir());
    #[cfg(target_os = "macos")]
    {
        // OneDrive для Mac хранит файлы в ~/Library/CloudStorage/OneDrive-…
        if env.is_none() {
            let home = PathBuf::from(std::env::var_os("HOME")?);
            let cloud = home.join("Library").join("CloudStorage");
            let mut found: Vec<PathBuf> = std::fs::read_dir(&cloud)
                .ok()?
                .flatten()
                .map(|e| e.path())
                .filter(|p| p.is_dir() && p.file_name().is_some_and(|n| n.to_string_lossy().starts_with("OneDrive")))
                .collect();
            found.sort();
            return found.into_iter().next().map(|p| p.to_string_lossy().to_string());
        }
    }
    env
}

// ---------- автозапуск ----------

#[cfg(windows)]
const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg(windows)]
const RUN_NAME: &str = "RaportKontrol";

/// Автозапуск при входе в систему (с `--tray`). `on = None` — только узнать текущее состояние.
/// Windows: запись в HKCU\…\Run; macOS: LaunchAgent в `~/Library/LaunchAgents`.
pub fn autostart(on: Option<bool>) -> Result<bool, String> {
    #[cfg(windows)]
    {
        use winreg::enums::{HKEY_CURRENT_USER, KEY_READ, KEY_SET_VALUE};
        use winreg::RegKey;
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let cmd = format!("\"{}\" --tray", exe.display());
        let key = RegKey::predef(HKEY_CURRENT_USER)
            .open_subkey_with_flags(RUN_KEY, KEY_READ | KEY_SET_VALUE)
            .map_err(|e| e.to_string())?;
        match on {
            Some(true) => key.set_value(RUN_NAME, &cmd).map_err(|e| e.to_string())?,
            Some(false) => {
                let _ = key.delete_value(RUN_NAME);
            }
            None => {}
        }
        // включён, только если запись указывает на этот же exe
        Ok(key.get_value::<String, _>(RUN_NAME).is_ok_and(|v| v.eq_ignore_ascii_case(&cmd)))
    }
    #[cfg(target_os = "macos")]
    {
        let home = PathBuf::from(std::env::var_os("HOME").ok_or("HOME not set")?);
        let file = home.join("Library").join("LaunchAgents").join(format!("{LAUNCH_LABEL}.plist"));
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let plist = launch_agent(&exe.to_string_lossy());
        match on {
            Some(true) => {
                std::fs::create_dir_all(file.parent().unwrap()).map_err(|e| e.to_string())?;
                std::fs::write(&file, &plist).map_err(|e| e.to_string())?;
            }
            Some(false) => {
                let _ = std::fs::remove_file(&file);
            }
            None => {}
        }
        // включён, только если агент запускает эту же программу
        Ok(std::fs::read_to_string(&file).is_ok_and(|t| t == plist))
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = on;
        Err("autostart is not supported on this system".into())
    }
}

#[cfg(any(target_os = "macos", test))]
const LAUNCH_LABEL: &str = "local.raporty.tracker";

#[cfg(any(target_os = "macos", test))]
fn xml_esc(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

/// Описание LaunchAgent: запуск программы с `--tray` при входе пользователя.
#[cfg(any(target_os = "macos", test))]
fn launch_agent(exe: &str) -> String {
    format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n\
<plist version=\"1.0\">\n<dict>\n\
\t<key>Label</key>\n\t<string>{LAUNCH_LABEL}</string>\n\
\t<key>ProgramArguments</key>\n\t<array>\n\t\t<string>{}</string>\n\t\t<string>--tray</string>\n\t</array>\n\
\t<key>RunAtLoad</key>\n\t<true/>\n\
\t<key>ProcessType</key>\n\t<string>Interactive</string>\n\
</dict>\n</plist>\n",
        xml_esc(exe)
    )
}

// ---------- ярлыки ----------

/// Ярлыки программы. Windows: меню «Пуск» (и рабочий стол) — из них программу закрепляют на панели задач.
/// macOS: псевдоним на рабочем столе; в Dock программу закрепляют сами («Параметры → Оставить в Dock»).
pub fn create_shortcuts(name: &str, desktop: bool) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        const SCRIPT: &str = "$ErrorActionPreference='Stop';$s=New-Object -ComObject WScript.Shell;\
            $dirs=@([Environment]::GetFolderPath('Programs'));if($env:RAP_DESK -eq '1'){$dirs+=[Environment]::GetFolderPath('Desktop')};\
            foreach($d in $dirs){$l=$s.CreateShortcut((Join-Path $d ($env:RAP_NAME+'.lnk')));$l.TargetPath=$env:RAP_EXE;\
            $l.WorkingDirectory=(Split-Path $env:RAP_EXE);$l.IconLocation=$env:RAP_EXE+',0';$l.Description=$env:RAP_NAME;$l.Save()}";
        let out = Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", SCRIPT])
            .env("RAP_EXE", &exe)
            .env("RAP_NAME", name)
            .env("RAP_DESK", if desktop { "1" } else { "0" })
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| e.to_string())?;
        if out.status.success() {
            Ok(())
        } else {
            Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
        }
    }
    #[cfg(target_os = "macos")]
    {
        if !desktop {
            return Ok(());
        }
        // …/RaportKontrol.app/Contents/MacOS/raporty → …/RaportKontrol.app
        let app = exe.ancestors().find(|p| p.extension().is_some_and(|e| e == "app")).ok_or("the program is not inside an .app bundle")?;
        let home = PathBuf::from(std::env::var_os("HOME").ok_or("HOME not set")?);
        let link = home.join("Desktop").join(name);
        let _ = std::fs::remove_file(&link);
        std::os::unix::fs::symlink(app, &link).map_err(|e| e.to_string())
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = (exe, name, desktop);
        Err("shortcuts are not supported on this system".into())
    }
}

// ---------- уведомления ----------

/// Уведомление macOS через Центр уведомлений (osascript; программа не держит своих разрешений).
#[cfg(target_os = "macos")]
pub fn mac_notify(title: &str, body: &str) -> Result<(), String> {
    fn q(s: &str) -> String {
        format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
    }
    let script = format!("display notification {} with title {} sound name \"default\"", q(body), q(title));
    Command::new("/usr/bin/osascript").arg("-e").arg(script).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn launch_agent_escapes_path() {
        let p = launch_agent("/Applications/A&B <1>.app/Contents/MacOS/raporty");
        assert!(p.contains("<string>/Applications/A&amp;B &lt;1&gt;.app/Contents/MacOS/raporty</string>"));
        assert!(p.contains("<string>--tray</string>") && p.contains(LAUNCH_LABEL));
    }
}
