@echo off
rem Builds RaportKontrol.exe (Rust + Tauri). Build files go to %LOCALAPPDATA%\raporty-build, outside OneDrive.
cd /d "%~dp0src-tauri"
set CARGO_TARGET_DIR=%LOCALAPPDATA%\raporty-build
cargo build --release || (pause & exit /b 1)
copy /y "%CARGO_TARGET_DIR%\release\raporty.exe" "%~dp0RaportKontrol.exe" >nul
echo.
echo Done: %~dp0RaportKontrol.exe
pause
