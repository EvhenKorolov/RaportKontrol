#!/bin/bash
# Скриншоты программы на Mac: ставит демо-данные, открывает разделы клавишами 1–6, снимает окно.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
out="$PWD/shots"; mkdir -p "$out"
export TRACKER_DB=/tmp/rk-demo/tracker.db
rm -rf /tmp/rk-demo; mkdir -p /tmp/rk-demo
bin=/Applications/RaportKontrol.app/Contents/MacOS/raporty
swiftc -o /tmp/window "$here/window.swift" || exit 1
/tmp/window size

front() { osascript -e "tell application \"System Events\" to set frontmost of (first process whose unix id is $pid) to true"; }
key() { osascript -e "tell application \"System Events\" to key code $1"; sleep 3; }
start() { "$bin" 2>>"$out/app.log" & pid=$!; sleep 8; front; sleep 1; }
stop() { kill "$pid"; wait "$pid" 2>/dev/null; sleep 1; }
shot() {
  local id; id=$(/tmp/window id "$pid")
  [ -n "$id" ] || { echo "no window for $1"; return 1; }
  screencapture -x -o -l "$id" "$out/$1.png" && sips -g pixelWidth -g pixelHeight "$out/$1.png" | tail -2
}

start; stop                       # первый запуск создаёт базу
for theme in dark light; do
  python3 "$here/demo_db.py" "$TRACKER_DB" "$theme"
  start
  shot "mac-home-$theme"
  key 19; shot "mac-calendar-$theme"     # 2
  key 21; shot "mac-reports-$theme"      # 4
  key 23; shot "mac-analytics-$theme"    # 5
  key 22; shot "mac-settings-$theme"     # 6
  key 18                           # 1
  [ "$theme" = dark ] && screencapture -x "$out/mac-desktop-$theme.png"
  if [ "$theme" = dark ]; then
    # закрытие прячет окно, программа работает; повторный «open» (как щелчок в Dock) возвращает окно
    osascript -e "tell application \"System Events\" to click (first button of window 1 of (first process whose unix id is $pid) whose subrole is \"AXCloseButton\")"; sleep 2
    kill -0 "$pid" && [ -z "$(/tmp/window id "$pid")" ] && echo "CHECK close hides window: ok" || echo "CHECK close hides window: FAILED"
    open /Applications/RaportKontrol.app; sleep 4
    [ -n "$(/tmp/window id "$pid")" ] && echo "CHECK reopen shows window: ok" || echo "CHECK reopen shows window: FAILED"
  fi
  stop
done
ls -l "$out"; cat "$out/app.log"
