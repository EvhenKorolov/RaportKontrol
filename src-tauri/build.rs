use std::path::PathBuf;
use std::process::Command;

fn main() {
    // библиотека меток нужна только Проводнику Windows
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        build_shell_ext();
    }
    tauri_build::build()
}

/// Библиотека меток для Проводника (`../shell-ext`) собирается отдельно и встраивается в программу:
/// программа сама кладёт её на диск, когда пользователь включает метки.
fn build_shell_ext() {
    let dir = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap()).join("..").join("shell-ext");
    for p in ["src", "Cargo.toml", "Cargo.lock", ".cargo"] {
        println!("cargo:rerun-if-changed={}", dir.join(p).display());
    }
    let out = PathBuf::from(std::env::var("OUT_DIR").unwrap());
    // <цель>/<профиль>/build/<пакет>/out → <цель>/rk-shell: одна сборка на тесты и выпуск
    let target = out.ancestors().nth(4).map(|d| d.join("rk-shell")).unwrap_or_else(|| out.join("rk-shell"));
    let status = Command::new(std::env::var("CARGO").unwrap_or_else(|_| "cargo".into()))
        .current_dir(&dir) // там .cargo/config.toml: среда C внутри библиотеки
        .args(["build", "--release", "--lib", "--target-dir"])
        .arg(&target)
        .env_remove("CARGO_ENCODED_RUSTFLAGS")
        .env_remove("RUSTFLAGS")
        .env_remove("CARGO_TARGET_DIR")
        .status()
        .expect("cargo для shell-ext");
    assert!(status.success(), "не собралась библиотека меток Проводника (shell-ext)");
    std::fs::copy(target.join("release").join("rk_shell.dll"), out.join("rk_shell.dll")).expect("rk_shell.dll");
}
