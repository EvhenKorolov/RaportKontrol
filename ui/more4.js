'use strict';
/* Виджет для iPhone: программа кладёт короткую сводку (RaportKontrol.json) и скрипт виджета
   (Raport-Kontrol.js) в папку Scriptable в iCloud Drive; бесплатное приложение Scriptable на iPhone
   рисует из неё виджет на экране «Домой» и на экране блокировки. */

Object.assign(I18N.ru, {
  wgTitle: 'Виджет на iPhone', wgHint: 'Сводка на экране iPhone: просрочено, ждём, ближайшие сроки. Обновляется каждые 5 минут, пока программа запущена.',
  wgSteps: ['На iPhone установите бесплатное приложение Scriptable из App Store и откройте его один раз.',
    'На компьютере установите «iCloud для Windows» (Microsoft Store), войдите в тот же Apple ID и включите iCloud Drive.',
    'Нажмите «Найти папку Scriptable» — программа положит туда сводку и скрипт «Raport-Kontrol».',
    'На iPhone: удерживайте палец на экране «Домой» → «+» → Scriptable → размер → «Добавить». Нажмите на виджет и выберите Script: Raport-Kontrol. Так же — на экране блокировки.'],
  wgFind: 'Найти папку Scriptable', wgPick: 'Выбрать папку вручную', wgNow: 'Обновить сейчас', wgNoDir: 'Папка не выбрана',
  wgNoScr: 'Папка Scriptable в iCloud Drive не найдена. Установите Scriptable на iPhone и «iCloud для Windows» на компьютере, подождите пару минут и нажмите ещё раз.',
  wgNoIcloud: 'iCloud Drive на этом компьютере не найден — установите «iCloud для Windows» из Microsoft Store.',
  wgLast: a => `Обновлено: ${a}`, wgDone: 'Виджет обновлён', wgFound: 'Папка Scriptable найдена',
  // тексты самого виджета
  wsHead: 'Рапорты', wsLate: 'просрочено', wsSoon: 'срок ≤ 5 дн.', wsWait: 'ждём', wsGot: 'получено за 7 дн.', wsNoOrd: 'без приказа',
  wsLateSvc: 'Просрочено по службам', wsNext: 'Ближайшие сроки', wsAllGood: 'Просрочек нет', wsUpd: 'обновлено', wsNoData: 'Нет данных — откройте «Рапорт-Контроль» на компьютере', wsDays: 'дн.',
});
Object.assign(I18N.uk, {
  wgTitle: 'Віджет на iPhone', wgHint: 'Зведення на екрані iPhone: прострочено, чекаємо, найближчі строки. Оновлюється кожні 5 хвилин, поки програма запущена.',
  wgSteps: ['На iPhone встановіть безкоштовний застосунок Scriptable з App Store і відкрийте його один раз.',
    'На комп’ютері встановіть «iCloud для Windows» (Microsoft Store), увійдіть у той самий Apple ID і ввімкніть iCloud Drive.',
    'Натисніть «Знайти папку Scriptable» — програма покладе туди зведення і скрипт «Raport-Kontrol».',
    'На iPhone: утримуйте палець на екрані «Додому» → «+» → Scriptable → розмір → «Додати». Натисніть на віджет і виберіть Script: Raport-Kontrol. Так само — на екрані блокування.'],
  wgFind: 'Знайти папку Scriptable', wgPick: 'Вибрати папку вручну', wgNow: 'Оновити зараз', wgNoDir: 'Папку не вибрано',
  wgNoScr: 'Папку Scriptable в iCloud Drive не знайдено. Встановіть Scriptable на iPhone та «iCloud для Windows» на комп’ютері, зачекайте кілька хвилин і натисніть ще раз.',
  wgNoIcloud: 'iCloud Drive на цьому комп’ютері не знайдено — встановіть «iCloud для Windows» з Microsoft Store.',
  wgLast: a => `Оновлено: ${a}`, wgDone: 'Віджет оновлено', wgFound: 'Папку Scriptable знайдено',
  wsHead: 'Рапорти', wsLate: 'прострочено', wsSoon: 'строк ≤ 5 дн.', wsWait: 'чекаємо', wsGot: 'отримано за 7 дн.', wsNoOrd: 'без наказу',
  wsLateSvc: 'Прострочено за службами', wsNext: 'Найближчі строки', wsAllGood: 'Прострочень немає', wsUpd: 'оновлено', wsNoData: 'Немає даних — відкрийте «Рапорт-Контроль» на комп’ютері', wsDays: 'дн.',
});
Object.assign(I18N.en, {
  wgTitle: 'iPhone widget', wgHint: 'A summary on your iPhone screen: overdue, waiting, upcoming deadlines. Updated every 5 minutes while the app is running.',
  wgSteps: ['On the iPhone install the free Scriptable app from the App Store and open it once.',
    'On this computer install “iCloud for Windows” (Microsoft Store), sign in with the same Apple ID and turn on iCloud Drive.',
    'Press “Find the Scriptable folder” — the app puts the summary and the “Raport-Kontrol” script there.',
    'On the iPhone: touch and hold the Home Screen → “+” → Scriptable → size → “Add Widget”. Tap the widget and choose Script: Raport-Kontrol. The Lock Screen works the same way.'],
  wgFind: 'Find the Scriptable folder', wgPick: 'Choose folder manually', wgNow: 'Update now', wgNoDir: 'No folder chosen',
  wgNoScr: 'The Scriptable folder was not found in iCloud Drive. Install Scriptable on the iPhone and iCloud for Windows here, wait a couple of minutes and try again.',
  wgNoIcloud: 'iCloud Drive was not found on this computer — install “iCloud for Windows” from the Microsoft Store.',
  wgLast: a => `Updated: ${a}`, wgDone: 'Widget updated', wgFound: 'Scriptable folder found',
  wsHead: 'Reports', wsLate: 'overdue', wsSoon: 'due ≤ 5 d', wsWait: 'waiting', wsGot: 'received, 7 d', wsNoOrd: 'no order',
  wsLateSvc: 'Overdue by service', wsNext: 'Upcoming deadlines', wsAllGood: 'Nothing overdue', wsUpd: 'updated', wsNoData: 'No data — open Report Control on the computer', wsDays: 'd',
});

ICONS.mobile = '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>';

/* ---------- сводка ---------- */
function widgetData() {
  const today = S.today, soonTo = addDays(today, 5), weekAgo = addDays(today, -7);
  const late = new Map(), soon = [];
  let wait = 0, got = 0;
  for (const r of S.reports) for (const s of r.services) {
    if (s.received_date && s.received_date >= weekAgo) got++;
    if (!pending(s)) continue;
    wait++;
    const due = dueDate(r, s);
    if (s.overdue) {
      const k = s.name.trim().toUpperCase(), g = late.get(k) || { n: k, c: 0, d: 0 };
      g.c++; g.d = Math.max(g.d, (s.open_days || 0) - (s.norm || 0)); late.set(k, g);
    } else if (due && due <= soonTo) soon.push({ date: due, svc: s.name, rep: reportName(r, false) });
  }
  soon.sort((a, b) => a.date.localeCompare(b.date));
  const lateList = [...late.values()].sort((a, b) => b.c - a.c || b.d - a.d);
  const noOrd = S.reports.filter(r => r.complete && !r.has_order).length;
  const str = {};
  for (const k of ['wsHead', 'wsLate', 'wsSoon', 'wsWait', 'wsGot', 'wsNoOrd', 'wsLateSvc', 'wsNext', 'wsAllGood', 'wsUpd', 'wsNoData', 'wsDays']) str[k] = t(k);
  return {
    v: 1, at: new Date().toISOString(), lang: LANG, unit: S.settings.unit_name || '',
    accent: getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#5b8def',
    n: { late: lateList.reduce((a, g) => a + g.c, 0), soon: soon.length, wait, got, noOrd },
    lateSvc: lateList.slice(0, 6), soon: soon.slice(0, 6).map(x => ({ ...x, date: ru(x.date).slice(0, 5) })), str,
  };
}

/* ---------- скрипт виджета для Scriptable (кладётся в iCloud Drive как есть) ---------- */
const WIDGET_SCRIPT = [
  '// Variables used by Scriptable.',
  '// These must be at the very top of the file. Do not edit.',
  '// icon-color: deep-blue; icon-glyph: clipboard-check;',
  '// Рапорт-Контроль — віджет. Файл RaportKontrol.json оновлює програма на комп’ютері.',
  'const fm = FileManager.iCloud();',
  'let path = fm.joinPath(fm.documentsDirectory(), "RaportKontrol.json");',
  'const lfm = FileManager.local();',
  'let rfm = fm;',
  'if (lfm.bookmarkExists("RaportKontrol")) { path = lfm.joinPath(lfm.bookmarkedPath("RaportKontrol"), "RaportKontrol.json"); rfm = lfm; }',
  'let d = null;',
  'try {',
  '  if (rfm.fileExists(path)) {',
  '    if (rfm === fm && !fm.isFileDownloaded(path)) await fm.downloadFileFromiCloud(path);',
  '    d = JSON.parse(rfm.readString(path));',
  '  }',
  '} catch (e) { d = null; }',
  'const fam = config.widgetFamily || "large";',
  'const RED = new Color("#ff5c6c"), AMB = new Color("#f5b54a"), GRN = new Color("#3ecf8e"), BLU = new Color("#6ea8ff");',
  'const TXT = Color.dynamic(new Color("#16202f"), new Color("#eef2f8"));',
  'const MUT = Color.dynamic(new Color("#6b7486"), new Color("#9aa6ba"));',
  'const w = new ListWidget();',
  'w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);',
  'const S = (d && d.str) || { wsNoData: "Немає даних — відкрийте «Рапорт-Контроль» на комп’ютері" };',
  'function upd() {',
  '  const at = new Date(d.at), old = Date.now() - at.getTime() > 2 * 3600 * 1000;',
  '  const df = new DateFormatter(); df.dateFormat = old ? "dd.MM HH:mm" : "HH:mm";',
  '  return { text: S.wsUpd + " " + df.string(at), old };',
  '}',
  'function txt(stack, s, size, color, bold) {',
  '  const t = stack.addText(String(s));',
  '  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);',
  '  t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = 0.6;',
  '  return t;',
  '}',
  'function stat(stack, n, label, color) {',
  '  const s = stack.addStack(); s.layoutVertically();',
  '  txt(s, n, 26, n ? color : MUT, true);',
  '  txt(s, label, 10, MUT, false);',
  '  return s;',
  '}',
  'if (!d) {',
  '  if (fam.startsWith("accessory")) txt(w, "—", 14, TXT, true);',
  '  else { txt(w, "Рапорт-Контроль", 14, TXT, true); w.addSpacer(6); txt(w, S.wsNoData, 12, MUT, false).lineLimit = 4; }',
  '} else if (fam === "accessoryCircular") {',
  '  w.addSpacer();',
  '  const t = txt(w, d.n.late, 22, Color.white(), true); t.centerAlignText();',
  '  const l = txt(w, "⚠", 10, Color.white(), false); l.centerAlignText();',
  '  w.addSpacer();',
  '} else if (fam === "accessoryInline") {',
  '  txt(w, "⚠ " + d.n.late + " · ⏳ " + d.n.soon + " · " + S.wsWait + " " + d.n.wait, 12, Color.white(), false);',
  '} else if (fam === "accessoryRectangular") {',
  '  txt(w, S.wsHead, 12, Color.white(), true);',
  '  txt(w, "⚠ " + S.wsLate + ": " + d.n.late, 12, Color.white(), false);',
  '  txt(w, "⏳ " + S.wsSoon + ": " + d.n.soon, 12, Color.white(), false);',
  '} else {',
  '  w.backgroundColor = Color.dynamic(new Color("#f4f6fb"), new Color("#141a26"));',
  '  w.setPadding(14, 14, 12, 14);',
  '  const head = w.addStack(); head.centerAlignContent();',
  '  txt(head, "📋 " + S.wsHead, 13, TXT, true);',
  '  head.addSpacer();',
  '  if (fam !== "small" && d.unit) txt(head, d.unit, 11, MUT, false);',
  '  w.addSpacer(8);',
  '  const row = w.addStack(); row.spacing = fam === "small" ? 10 : 16;',
  '  stat(row, d.n.late, S.wsLate, RED);',
  '  stat(row, d.n.soon, S.wsSoon, AMB);',
  '  if (fam !== "small") { stat(row, d.n.wait, S.wsWait, BLU); stat(row, d.n.got, S.wsGot, GRN); }',
  '  if (fam === "large") stat(row, d.n.noOrd, S.wsNoOrd, AMB);',
  '  const lines = fam === "small" ? 2 : fam === "medium" ? 2 : 5;',
  '  w.addSpacer(10);',
  '  if (!d.lateSvc.length) txt(w, "✓ " + S.wsAllGood, 12, GRN, true);',
  '  else {',
  '    if (fam === "large") { txt(w, S.wsLateSvc, 11, MUT, true); w.addSpacer(3); }',
  '    for (const g of d.lateSvc.slice(0, lines)) {',
  '      const r = w.addStack(); r.centerAlignContent();',
  '      txt(r, g.n, 12, TXT, true); r.addSpacer(4);',
  '      txt(r, g.c + " · +" + g.d + " " + S.wsDays, 12, RED, false);',
  '    }',
  '  }',
  '  if (fam === "large" && d.soon.length) {',
  '    w.addSpacer(8); txt(w, S.wsNext, 11, MUT, true); w.addSpacer(3);',
  '    for (const x of d.soon.slice(0, 5)) {',
  '      const r = w.addStack(); r.centerAlignContent();',
  '      txt(r, x.date, 12, AMB, true); r.addSpacer(6);',
  '      txt(r, x.svc + " · " + x.rep, 12, TXT, false);',
  '    }',
  '  }',
  '  w.addSpacer();',
  '  const u = upd();',
  '  txt(w, u.text, 9, u.old ? AMB : MUT, false);',
  '}',
  'if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w);',
  'else await w.presentLarge();',
  'Script.complete();',
  ''].join('\n');

/* ---------- запись ---------- */
let wgBusy = false, wgTimer = 0;
async function widgetRun(manual) {
  if (!S.settings.widget_dir || wgBusy) return;
  wgBusy = true;
  try {
    const res = await window.__TAURI__.core.invoke('widget_write', { data: JSON.stringify(widgetData()), script: WIDGET_SCRIPT });
    if (res?.ok) { S.settings.widget_last = res.at; if (manual) toast(t('wgDone'), 'good'); fillWidget(); }
  } catch (e) { if (manual) toast(String(e), 'bad'); }
  finally { wgBusy = false; }
}
// после изменений — через 15 с (чтобы не писать на каждый щелчок), и раз в 5 минут
const _setState4 = setState;
setState = function (st) {
  _setState4(st);
  clearTimeout(wgTimer);
  wgTimer = setTimeout(() => widgetRun(false), 15000);
};
setInterval(() => widgetRun(false), 5 * 60 * 1000);
setTimeout(() => widgetRun(false), 8000);

/* ---------- настройки ---------- */
function widgetBox() {
  return `<div class="tool-box" id="wgBox"><h3>${svgIc("mobile")}${t('wgTitle')}</h3><p class="muted small">${t('wgHint')}</p>
    <ol class="wg-steps">${t('wgSteps').map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div class="tool-path" id="wgPath"></div>
    <div class="tool-row"><button class="btn sm primary" data-wg="find">${t('wgFind')}</button>
      <button class="btn sm" data-wg="pick">${t('wgPick')}</button>
      <button class="btn sm" data-wg="now">${t('wgNow')}</button>
      <button class="btn sm ghost" data-wg="open">${t('bkOpen')}</button></div>
    <div class="muted small" id="wgStat"></div></div>`;
}
function fillWidget() {
  const p = $('#wgPath'); if (!p) return;
  const st = S.settings;
  p.innerHTML = st.widget_dir ? esc(st.widget_dir) : `<span class="muted">${t('wgNoDir')}</span>`;
  $('#wgStat').textContent = st.widget_last ? t('wgLast', ru(st.widget_last.slice(0, 10)) + ' ' + st.widget_last.slice(11, 16)) : '';
}
const _settingsExtra4 = settingsExtra;
settingsExtra = function (box) {
  _settingsExtra4(box);
  $('#toolsPanel .tools-grid')?.insertAdjacentHTML('beforeend', widgetBox());
  fillWidget();
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wg]'); if (!b) return;
  const a = b.dataset.wg;
  if (a === 'find') {
    const f = await window.__TAURI__.core.invoke('widget_detect');
    if (!f.scriptable) return toast(t(f.icloud ? 'wgNoScr' : 'wgNoIcloud'), 'bad');
    setState(await call('save_settings', { widget_dir: f.scriptable }));
    toast(t('wgFound'), 'good');
    await widgetRun(true);
  }
  if (a === 'pick') { setState(await mx('pick_tool_dir', { kind: 'widget' })); await widgetRun(true); }
  if (a === 'now') { if (!S.settings.widget_dir) return toast(t('wgNoDir'), 'bad'); await widgetRun(true); }
  if (a === 'open') {
    if (!S.settings.widget_dir) return toast(t('wgNoDir'), 'bad');
    if (!(await call('open_folder', S.settings.widget_dir))) toast(t('folderNotFound'), 'bad');
  }
  fillWidget();
});
