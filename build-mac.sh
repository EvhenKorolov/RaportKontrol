#!/bin/sh
# Сборка для macOS на самом Mac: RaportKontrol.app и RaportKontrol-macOS.dmg в этой папке.
# Нужны Xcode Command Line Tools (xcode-select --install), Rust (https://rustup.rs) и Node.js (для npx).
# ./build-mac.sh            — для этого Mac
# ./build-mac.sh universal  — одна программа для Apple Silicon и Intel
set -e
cd "$(dirname "$0")"
if [ "$1" = "universal" ]; then
  rustup target add aarch64-apple-darwin x86_64-apple-darwin
  npx --yes @tauri-apps/cli@2 build --target universal-apple-darwin
  out=src-tauri/target/universal-apple-darwin/release/bundle
else
  npx --yes @tauri-apps/cli@2 build
  out=src-tauri/target/release/bundle
fi
rm -rf RaportKontrol.app
cp -R "$out/macos/RaportKontrol.app" .
cp "$(ls "$out"/dmg/*.dmg | head -1)" RaportKontrol-macOS.dmg
echo
echo "Done: $(pwd)/RaportKontrol.app and RaportKontrol-macOS.dmg"
