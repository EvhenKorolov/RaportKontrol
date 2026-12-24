# Report Control (Рапорт-Контроль)

[Русский](README.md) · **English**

A Windows and macOS app for tracking reports sent to services, the response sheets that come back, their deadlines,
and whether an order has been issued for each report. It answers three questions at a glance: what was sent,
what has come back and on time, and what is still missing.

Written in Rust (Tauri 2): a single `RaportKontrol.exe` (~5 MB), no installer, no Python.
It needs WebView2, which is already part of Windows 10/11. The interface is available in **English, Ukrainian and Russian**.

| Dark theme | Light theme |
| --- | --- |
| ![Home](docs/screenshots/home-dark.jpg) | ![Calendar](docs/screenshots/calendar-light.jpg) |

📸 **[Every window and feature — screenshots in the dark and light themes](docs/SCREENSHOTS.md)** (descriptions in Russian with English headings; the interface is shown in Ukrainian)

## Getting started
Double-click **RaportKontrol.exe**. Starting it again does not open a second window; it brings the open one forward.
Switch the language with the **RU / UA / EN** buttons at the bottom of the sidebar or in **Settings → General**.

## Building from source
You need Rust (`rustup`) and Visual Studio Build Tools (C++). Run **Собрать.bat**: it builds the app
(intermediate files go to `%LOCALAPPDATA%\raporty-build`, outside OneDrive) and puts `RaportKontrol.exe` in this folder.

### macOS
| Dark theme | Light theme |
| --- | --- |
| ![Report Control on a Mac, home](docs/screenshots/mac-home-dark.jpg) | ![Report Control on a Mac, reports](docs/screenshots/mac-reports-light.jpg) |

Download **RaportKontrol-macOS.dmg** from Releases (one app for Apple Silicon and Intel, macOS 11+) and drag the app
into Applications. The app is not notarized by Apple, so macOS blocks the first launch:
allow it in System Settings → Privacy & Security → **Open Anyway** (or run
`xattr -dr com.apple.quarantine /Applications/RaportKontrol.app`).
To build it yourself on a Mac you need the Xcode Command Line Tools, Rust and Node.js: run `./build-mac.sh`
(`./build-mac.sh universal` for both processor types). GitHub Actions (`.github/workflows/build.yml`) builds the same `.dmg`.

On macOS the data lives in `~/Library/Application Support/RaportKontrol`. The window uses the native buttons, the tray icon
is in the menu bar, autostart is a LaunchAgent, notifications go to Notification Center, the badge is on the Dock icon,
and shortcuts use ⌘. Not available on macOS: File Explorer marks, columns and folders by type (Windows only);
scan recognition (OCR) uses macOS Vision and needs the Command Line Tools; updates open the release page to download the new `.dmg`.

## Main ideas
- A **report** is sent on a date to one or more **services**. Each service must return a **sheet** (a document file).
- A service is done when its sheet file is attached. When every service is done, the report is **completed**.
- The time from sending to receipt is counted automatically and compared with the **standard deadline**
  (10 days by default, configurable per service). Overdue items are highlighted in red.
- After all sheets arrive, the report waits for an **order**; once the order is attached, the report is **closed**.
- Completed reports can be assembled into an **archive package**: a folder with the report, every sheet, the order and an inventory.

## Features

### Home
A menu of sections with counts on the left, the selected section on the right.
- **Today**: the morning summary, key figures (click one to open its list), **What to do next** with an action button in every row,
  and priority reports. The header has the **Monthly report** (Excel, Word or print/PDF) and the weekly summary.
- **Deadlines**: overdue sheets by service (with the contact person and a ready-made reminder), deadlines in the next 5 days,
  who to remind today, and sheets received this week.
- **To finish**: packages to build (if an archive folder is set) and completed reports awaiting an order.
- **Statistics**: charts, the reminder log and **service discipline** — the share of sheets each service delivered on time over
  the last 90 days, worst first, with a ▲/▼ trend against the previous 90 days.

Analytics and Settings use the same layout. Home and Analytics sections can also be opened from the command palette (**Ctrl+K**).

### Calendar
- Month and week views. Each day shows the reports sent on it, coloured by readiness (green — all sheets, orange — 75%+,
  yellow — 50%+, red — overdue) with a thin readiness bar.
- Hover a day to see whose sheets are due and what has arrived. Drag a report to another day to change its sending date.
- **Filter by service**: highlight only one service's deadlines and received sheets.
- Drop sheet scans from Explorer straight onto a report — they are sorted to services by the name in the file name.
- A second **Report calendar** places reports by the date in their number or title (e.g. `18.10.2025`).

### Reports
- List, **by service** and **board** views (in progress, overdue, completed awaiting an order, closed). Drag cards between columns.
- Filters, tags, full-text search (including text inside Word, Excel, PDF and recognised scans), search suggestions.
- Bulk actions: mark received, copy reminders, build packages, export to Excel, print, move to trash.
- **Templates**: save the subject, services and tags and create a report in one click. A template can **repeat monthly** on a given
  day — Home reminds you when it is time to create that month's report.
- The report card slides in from the right: files, order, services with receipt dates, notes, deadline extensions,
  reminder log and change history.

### Deadlines and reminders
- Standard deadline per service (Settings → Service directory) or a general one.
- Optional counting in **working days**: weekends and the **non-working days** you list (one-off `31.12.2026` or yearly `01.01`) are skipped.
- Extend a single deadline with a reason.
- Windows notifications about overdue and expiring deadlines, a weekly summary, escalation levels
  (remind → remind again → report to the commander).
- **Ctrl+Z** undoes the last action: receipt marks, date moves, order dates, deadlines, notes, attached files, deletion.

### Files and archive
- Attach files with a button or by dragging from Explorer. Only paths are stored; moved files are flagged so you can relink them.
- **New report from a folder**: "From folder" in the new report window (or drop the folder) fills in number, date, subject and services and sorts the report, order and sheets by service, learning from file names in earlier reports. You review the list before saving.
- **Scan folder**: put a scan named like `145-2 ZBB.pdf` into a watched folder and the app attaches it to the right report and service.
- Packages are built automatically when all sheets arrive (copy or move mode), can be undone, and can be copied to OneDrive.
- Package inventory, weekly summary and report lists can be printed or saved for Word.

### Data safety
- Daily database backup into a folder of your choice (the last N copies are kept; the calendar password is never included).
- Trash keeps deleted reports and unlinked files for 30 days. A change log records who changed what and when.
- **About** (Settings): the installed version, what the app does, a guide with diagrams and the change history.
- **Move to another computer**: export everything into one .zip and import it on the new machine.

### Integrations and look
- **iPhone widget** (Settings → iPhone widget): every 5 minutes the app writes a summary to iCloud Drive and the free
  **Scriptable** app shows it as a Home Screen or Lock Screen widget styled like the app (emblem, theme background and colours,
  glass tiles): reports sent, sheets received and orders issued today, overdue, due within 5 days, waiting, no order, the latest received sheets
  with their receipt dates and overdue by service. Needs Scriptable on the iPhone and iCloud for Windows on the computer;
  “Find the Scriptable folder” locates the folder and puts the “Raport-Kontrol” script there.
- Apple Calendar (iCloud) sync: report sent, sheet received, package built, “make an order” reminder,
  **sheet due** (alert the day before and at 9:00 on the day) and **overdue** per service (every day at 9:00 until received).
  iPhone calendar alerts are mirrored to **Apple Watch** (Watch app → Calendar → Mirror my iPhone).
- Import an existing log from Excel with automatic column detection.
- 48 themes (dark, light, Air Assault and Ukraine themes), frosted-glass interface, compact mode, tray and autostart,
  taskbar icon badges, keyboard shortcuts (F1) and a command palette (**Ctrl+K**).
- **Animated bottom menu**: a glass lens slides to the active section, and each section has its own motion around it: fireflies, breeze, ticked days, flying sheets, bars and gears.
- **Eclipse theme switch**: click or drag the glass drop; the moon is eclipsed, a golden ring turns into the sun, and the new theme spreads across the window from the switch.
- **Report path** at the top of a card: sent → sheets → order → package, with dates and the days between the steps.
- **Dates by keyboard or calendar**: type `15`, `15.12`, `151226` or `15.12.2026`, or click the field for a calendar with weekends and holidays marked. A date that does not exist is highlighted and not saved.
- **File Explorer marks**: files that are in the app get a coloured circle on their icon, like OneDrive — report blue, sheet green, order gold, package folder purple. Turn them on in Settings → File Explorer marks (Windows asks for administrator permission once, then File Explorer restarts). The files themselves are not changed.
- **File Explorer and the app together**: “Open in Raport-Kontrol” in the right-click menu opens the file's report card;
  the “Raport-Kontrol” and “Raport-Kontrol: report” columns sort, group and filter files by type and report;
  a “Raport-Kontrol” folder in the navigation pane gathers shortcuts by type, service and month in coloured folders. Turned on in the same settings section.
- **Updates from GitHub**: the app checks for a new version, downloads it, verifies the checksum and restarts
  (Settings → Updates; while the app is in the tray, updates install by themselves).
- **Report period**: a list (week, month, quarter, half-year, year, custom) with arrows to the neighbouring periods.
- **Ring charts** highlight a segment on hover and open the list of its reports on click.
- **Stacked notifications** (hover to expand, swipe to dismiss), buttons that show progress, a slide-to-confirm control
  for irreversible actions, and drop zones that reach for a dragged file.

## Keyboard shortcuts
| Key | Action |
| --- | --- |
| ← → | previous / next month (week) |
| T | today |
| W | month / week |
| N | new report |
| 1–6 | Home, Calendar, Report calendar, Reports, Analytics, Settings |
| Ctrl+K | command palette |
| Ctrl+F | search |
| Ctrl+Z | undo the last action |
| Esc | close / clear search |
| F1 or ? | help |

## Data
The database is `data\tracker.db` next to `RaportKontrol.exe`. Files are not copied into it — only their paths are stored.
To restore a backup, close the app and replace `tracker.db` with the copy you need.

## Project layout
- `ui/` — the interface: `app.js` (core logic), `features.js` (home, week view, tags, trash, log, directory, import, printing),
  `more.js` … `more5.js` (newer features: `more4.js` is the iPhone widget, `more5.js` the glass dropdowns), `home.js`, `analytics.js` and `settings.js` (the tabs with a section menu), `charts.js` (SVG charts), `i18n.js` and `i18n-en.js` (translations),
  `style.css`, `glass.css`, `features.css`, `theme-light.css`.
- `src-tauri/src/main.rs` — SQLite storage, files, dialogs, Excel export; `extra.rs` — trash, log, directory, Excel import, Word, OCR;
  `tools.rs` — backups and the scan folder; `textindex.rs` — text extraction; `calsync.rs` / `caldav.rs` — calendar sync.

The repository contains only the source code: no database, reports or other user files.
