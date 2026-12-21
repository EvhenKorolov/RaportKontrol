/* ================= Настройки → «Метки в Проводнике» =================
   Цветной кружок на значках файлов, которые есть в программе: рапорт, ведомость, приказ, папка пакета.
   Метки рисует отдельная библиотека, её загружает Проводник Windows; здесь — включение, выключение и легенда. */
Object.assign(I18N.ru, {
  stExp: 'Метки в Проводнике', stExpSub: 'Цветная метка на значках файлов, которые есть в программе, — как значки OneDrive.',
  expKinds: { report: 'Рапорт', sheet: 'Ведомость', order: 'Приказ', package: 'Папка пакета' },
  expOn: 'Включить метки', expOff: 'Выключить', expRestart: 'Перезапустить Проводник', expState: 'Состояние',
  expIsOn: 'Включены', expIsOff: 'Выключены', expBroken: 'Включены в программе, но не зарегистрированы в Windows — включите заново',
  expHint: 'Windows один раз спросит разрешение администратора: список меток Проводника общий для компьютера. Файлы и папки программа не меняет — метки видны только на этом компьютере.',
  expAfter: 'Проводник подхватывает новые метки после перезапуска (или после выхода из системы и входа).',
  expLimit: 'Проводник показывает не больше 15 видов таких меток от всех программ. Наши стоят первыми; если на файле уже есть метка другой программы, видна одна из них.',
  expAskRestart: 'Перезапустить Проводник? Открытые окна папок закроются, панель задач пропадёт на пару секунд.', expDone: 'Проводник перезапущен',
  expSaved: 'Метки включены. Перезапустите Проводник, чтобы они появились', expRemoved: 'Метки выключены. После перезапуска Проводника они исчезнут совсем',
  expNoApp: 'Доступно только в программе Рапорт-Контроль для Windows' });
Object.assign(I18N.uk, {
  stExp: 'Мітки в Провіднику', stExpSub: 'Кольорова мітка на значках файлів, які є в програмі, — як значки OneDrive.',
  expKinds: { report: 'Рапорт', sheet: 'Відомість', order: 'Наказ', package: 'Папка пакета' },
  expOn: 'Увімкнути мітки', expOff: 'Вимкнути', expRestart: 'Перезапустити Провідник', expState: 'Стан',
  expIsOn: 'Увімкнено', expIsOff: 'Вимкнено', expBroken: 'Увімкнено в програмі, але не зареєстровано у Windows — увімкніть знову',
  expHint: 'Windows один раз спитає дозвіл адміністратора: список міток Провідника спільний для комп’ютера. Файли й папки програма не змінює — мітки видно лише на цьому комп’ютері.',
  expAfter: 'Провідник підхоплює нові мітки після перезапуску (або після виходу із системи та входу).',
  expLimit: 'Провідник показує не більше 15 видів таких міток від усіх програм. Наші стоять першими; якщо на файлі вже є мітка іншої програми, видно одну з них.',
  expAskRestart: 'Перезапустити Провідник? Відкриті вікна папок закриються, панель завдань зникне на кілька секунд.', expDone: 'Провідник перезапущено',
  expSaved: 'Мітки увімкнено. Перезапустіть Провідник, щоб вони з’явилися', expRemoved: 'Мітки вимкнено. Після перезапуску Провідника вони зникнуть зовсім',
  expNoApp: 'Доступно лише в програмі Рапорт-Контроль для Windows' });
Object.assign(I18N.en, {
  stExp: 'File Explorer marks', stExpSub: 'A coloured mark on the icons of files that are in the app, like the OneDrive icons.',
  expKinds: { report: 'Report', sheet: 'Sheet', order: 'Order', package: 'Package folder' },
  expOn: 'Turn marks on', expOff: 'Turn off', expRestart: 'Restart File Explorer', expState: 'Status',
  expIsOn: 'On', expIsOff: 'Off', expBroken: 'On in the app but not registered in Windows — turn them on again',
  expHint: 'Windows asks for administrator permission once: the list of File Explorer marks is shared by the whole computer. The app does not change your files or folders — the marks are visible only on this computer.',
  expAfter: 'File Explorer picks up new marks after a restart (or after signing out and back in).',
  expLimit: 'File Explorer shows at most 15 kinds of such marks from all apps. Ours come first; if a file already has another app\'s mark, one of them is shown.',
  expAskRestart: 'Restart File Explorer? Open folder windows will close and the taskbar disappears for a couple of seconds.', expDone: 'File Explorer restarted',
  expSaved: 'Marks are on. Restart File Explorer to see them', expRemoved: 'Marks are off. They disappear completely after File Explorer restarts',
  expNoApp: 'Available only in the Raport-Kontrol app for Windows' });
Object.assign(I18N.ru, {"expMenu": "Пункт «Открыть в Рапорт-Контроле»", "expMenuSub": "В меню правого щелчка у файлов и папок пакетов из программы. В Windows 11 — в «Показать дополнительные параметры» (или Shift + правый щелчок).", "expMenuOld": "Не установлен: метки включены прежней версией. Нажмите «Обновить установку»", "expUpdate": "Обновить установку", "expCols": "Колонки в Проводнике", "expColsSub": "Колонки «Рапорт-Контроль» (тип документа) и «Рапорт-Контроль: рапорт» (дата, номер, служба). По ним можно сортировать, группировать и отбирать файлы. Добавить: правый щелчок по заголовку колонок → «Подробнее…» → отметить обе.", "expColsNote": "Колонки ставятся поверх обработчиков Windows и программ (Office, PDF-XChange…), всё, что они показывали, остаётся. Windows спросит разрешение администратора.", "expColsOn": "Включить колонки", "expColsOff": "Выключить колонки", "expFold": "Папки по типам", "expFoldSub": "Папка «Рапорт-Контроль» в левой панели Проводника: Рапорты, Ведомости, Приказы, Пакеты, По службам, По месяцам. Внутри — ярлыки, сами файлы остаются на месте. Обновляется сама.", "expFoldOn": "Добавить папки", "expFoldOff": "Убрать папки", "expColsSaved": "Колонки включены. Перезапустите Проводник и добавьте их через «Подробнее…»", "expColsRemoved": "Колонки выключены", "expFoldSaved": "Папка «Рапорт-Контроль» добавлена в левую панель Проводника. Если её не видно — откройте новое окно Проводника", "expFoldRemoved": "Папки по типам убраны", "expNotFound": "Этого файла нет в программе"});
Object.assign(I18N.uk, {"expMenu": "Пункт «Відкрити в Рапорт-Контролі»", "expMenuSub": "У меню правого клацання у файлів і папок пакетів із програми. У Windows 11 — у «Показати додаткові параметри» (або Shift + праве клацання).", "expMenuOld": "Не встановлено: мітки увімкнула попередня версія. Натисніть «Оновити встановлення»", "expUpdate": "Оновити встановлення", "expCols": "Колонки в Провіднику", "expColsSub": "Колонки «Рапорт-Контроль» (тип документа) і «Рапорт-Контроль: рапорт» (дата, номер, служба). За ними можна сортувати, групувати й відбирати файли. Додати: праве клацання по заголовку колонок → «Докладніше…» → позначити обидві.", "expColsNote": "Колонки ставляться поверх обробників Windows і програм (Office, PDF-XChange…), усе, що вони показували, залишається. Windows спитає дозвіл адміністратора.", "expColsOn": "Увімкнути колонки", "expColsOff": "Вимкнути колонки", "expFold": "Папки за типами", "expFoldSub": "Папка «Рапорт-Контроль» у лівій панелі Провідника: Рапорти, Відомості, Накази, Пакети, За службами, За місяцями. Усередині — ярлики, самі файли залишаються на місці. Оновлюється сама.", "expFoldOn": "Додати папки", "expFoldOff": "Прибрати папки", "expColsSaved": "Колонки увімкнено. Перезапустіть Провідник і додайте їх через «Докладніше…»", "expColsRemoved": "Колонки вимкнено", "expFoldSaved": "Папку «Рапорт-Контроль» додано в ліву панель Провідника. Якщо її не видно — відкрийте нове вікно Провідника", "expFoldRemoved": "Папки за типами прибрано", "expNotFound": "Цього файлу немає в програмі"});
Object.assign(I18N.en, {"expMenu": "“Open in Raport-Kontrol” item", "expMenuSub": "In the right-click menu of files and package folders that are in the app. In Windows 11 it is under “Show more options” (or Shift + right-click).", "expMenuOld": "Not installed: the marks were turned on by an earlier version. Press “Update installation”", "expUpdate": "Update installation", "expCols": "File Explorer columns", "expColsSub": "Columns “Raport-Kontrol” (document type) and “Raport-Kontrol: report” (date, number, service). Sort, group and filter files by them. To add: right-click the column header → “More…” → tick both.", "expColsNote": "The columns sit on top of the Windows and app handlers (Office, PDF-XChange…); everything they showed stays. Windows asks for administrator permission.", "expColsOn": "Turn columns on", "expColsOff": "Turn columns off", "expFold": "Folders by type", "expFoldSub": "A “Raport-Kontrol” folder in the File Explorer navigation pane: Reports, Sheets, Orders, Packages, By service, By month. It holds shortcuts; the files stay where they are. Kept up to date automatically.", "expFoldOn": "Add folders", "expFoldOff": "Remove folders", "expColsSaved": "Columns are on. Restart File Explorer and add them via “More…”", "expColsRemoved": "Columns are off", "expFoldSaved": "The “Raport-Kontrol” folder was added to the File Explorer navigation pane. If you do not see it, open a new File Explorer window", "expFoldRemoved": "Folders by type removed", "expNotFound": "This file is not in the app"});
Object.assign(ICONS, {
  explorer: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="8" cy="15.5" r="3.2" fill="currentColor" stroke="none"/>',
});

/** Те же цвета и знаки, что у меток в Проводнике (shell-ext/icons). */
const EXP_KINDS = [
  ['report', '#3d7be8', '<path d="M6.6 7.4h6.8M6.6 10h6.8M6.6 12.6h4.2"/>'],
  ['sheet', '#26a674', '<path d="M6.4 10.1l2.5 2.6 4.7-5.2"/>'],
  ['order', '#ce9c1e', '<path d="M10 5.9l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.5-2.5 1.5.6-2.8-2.1-1.9 2.8-.3z" fill="#fff" stroke="none"/>'],
  ['package', '#8469de', '<path d="M6.4 8.3h7.2M7 9.6h6v4H7zM9 11.3h2"/>'],
];
const expMark = (color, glyph) => `<svg class="exp-mark" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#fff"/><circle cx="10" cy="10" r="7.6" fill="${color}"/><g fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`;
const expCall = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);

function expHtml() {
  const st = ui.expStat || { on: S.settings?.explorer_marks === '1' }, k = t('expKinds'), good = st.on && st.installed;
  const legend = EXP_KINDS.map(([id, c, g]) => `<div class="exp-kind">${expMark(c, g)}<span>${esc(k[id])}</span>${st.counts && st.on ? `<b>${st.counts[id] ?? 0}</b>` : ''}</div>`).join('');
  const state = !st.on ? t('expIsOff') : st.installed === false ? t('expBroken') : t('expIsOn');
  return `<div class="st-row st-full"><div class="exp-legend">${legend}</div></div>
    <div class="st-row"><div class="st-txt"><span>${esc(t('expState'))}: <b class="${good ? 'ok' : st.on ? 'warn' : ''}">${esc(state)}</b></span><small>${esc(t('expHint'))}</small></div>
      <div class="st-ctl">${st.on ? `<button class="btn" data-exp="off">${esc(t('expOff'))}</button>` : ''}${good ? '' : `<button class="btn primary" data-exp="on">${esc(t('expOn'))}</button>`}</div></div>
    ${expExtra(st)}
    <div class="st-row"><div class="st-txt"><span>${esc(t('expRestart'))}</span><small>${esc(t('expAfter'))}</small></div><div class="st-ctl"><button class="btn" data-exp="restart">${esc(t('expRestart'))}</button></div></div>
    <div class="st-row st-full"><p class="st-note">${esc(t('expLimit'))}</p></div>`;
}
/** Цветные папки, как их показывает Проводник (shell-ext/icons/fld-*.ico). */
const EXP_FOLDERS = [['#3d7be8', 0], ['#26a674', 1], ['#ce9c1e', 2], ['#8469de', 3], ['#1696aa', 4], ['#e87630', 5]];
const expFolderNames = () => ({ ru: ['Рапорты', 'Ведомости', 'Приказы', 'Пакеты', 'По службам', 'По месяцам'], en: ['Reports', 'Sheets', 'Orders', 'Packages', 'By service', 'By month'] })[S.settings?.lang] || ['Рапорти', 'Відомості', 'Накази', 'Пакети', 'За службами', 'За місяцями'];
const EXP_FGLYPH = [
  '<path d="M17 25h12M17 29h12M17 33h7"/>',
  '<path d="M17 29l4 4 8-8"/>',
  '<path d="M23 22.5l1.9 4 4.4.5-3.3 3 .9 4.4-3.9-2.3-3.9 2.3.9-4.4-3.3-3 4.4-.5z" fill="#fff" stroke="none"/>',
  '<path d="M16 25h14M17 27h12v7H17zM21 30.5h4"/>',
  '<path d="M23 22l5 2-.5 5.5L23 34l-4.5-4.5L18 24z"/>',
  '<path d="M17 25h12v9H17zM17 28h12M20 23v3M26 23v3"/>',
];
function expFolder(color, i) {
  return `<svg class="exp-fld" viewBox="0 0 46 40" aria-hidden="true"><path d="M3 9a3 3 0 0 1 3-3h11l3 3h20a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="${color}" style="filter:brightness(.78)"/>
    <rect x="7" y="10" width="32" height="20" rx="2" fill="#e3e8f2"/><rect x="3" y="16" width="40" height="21" rx="3" fill="${color}" opacity=".93"/>
    <rect x="3" y="16" width="40" height="21" rx="3" fill="url(#expGl)"/><g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${EXP_FGLYPH[i]}</g></svg>`;
}
function expFolders() {
  const n = expFolderNames();
  return `<div class="exp-flds"><svg width="0" height="0" style="position:absolute"><defs><linearGradient id="expGl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs></svg>${EXP_FOLDERS.map(([c, i]) => `<div class="exp-fitem">${expFolder(c, i)}<span>${esc(n[i])}</span></div>`).join('')}</div>`;
}
/** Пункт меню, колонки, папки по типам. Меню и колонки — вместе с метками (одна установка), папки — сами по себе. */
function expExtra(st) {
  const good = st.on && st.installed, onOff = v => `<b class="${v ? 'ok' : ''}">${esc(t(v ? 'expIsOn' : 'expIsOff'))}</b>`;
  const menu = !good ? '' : st.menu === false
    ? `<div class="st-row"><div class="st-txt"><span>${esc(t('expMenu'))}: <b class="warn">${esc(t('expMenuOld'))}</b></span><small>${esc(t('expMenuSub'))}</small></div><div class="st-ctl"><button class="btn primary" data-exp="on">${esc(t('expUpdate'))}</button></div></div>`
    : `<div class="st-row"><div class="st-txt"><span>${esc(t('expMenu'))}: ${onOff(true)}</span><small>${esc(t('expMenuSub'))}</small></div></div>`;
  const cols = !good ? '' : `<div class="st-row"><div class="st-txt"><span>${esc(t('expCols'))}: ${onOff(st.cols)}</span><small>${esc(t('expColsSub'))}</small><small>${esc(t('expColsNote'))}</small></div>
      <div class="st-ctl"><button class="btn${st.cols ? '' : ' primary'}" data-exp="${st.cols ? 'cols-off' : 'cols-on'}">${esc(t(st.cols ? 'expColsOff' : 'expColsOn'))}</button></div></div>`;
  const fold = `<div class="st-row"><div class="st-txt"><span>${esc(t('expFold'))}: ${onOff(st.folders)}</span><small>${esc(t('expFoldSub'))}</small></div>
      <div class="st-ctl"><button class="btn${st.folders ? '' : ' primary'}" data-exp="${st.folders ? 'fold-off' : 'fold-on'}">${esc(t(st.folders ? 'expFoldOff' : 'expFoldOn'))}</button></div></div>
    <div class="st-row st-full">${expFolders()}</div>`;
  return menu + cols + fold;
}
function expFill() {
  const box = $('#expBox'); if (box) box.innerHTML = expHtml();
}
async function expLoad() {
  if (!window.__TAURI__?.core) return;
  try { ui.expStat = await expCall('explorer_status'); } catch { ui.expStat = null; }
  expFill();
}
ST_SECTIONS.splice(ST_SECTIONS.findIndex(s => s.id === 'archive') + 1, 0, {
  id: 'explorer', ic: 'explorer', name: 'stExp', sub: 'stExpSub', group: 'stgReports',
  state: st => st.explorer_marks === '1' ? [t('expIsOn'), 'ok'] : null,
  build: () => [stEl(`<div class="st-card" id="expBox">${expHtml()}</div>`)],
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-exp]'); if (!b || b.disabled) return;
  const a = b.dataset.exp;
  if (!window.__TAURI__?.core) return toast(t('expNoApp'), 'bad');
  if (a === 'restart' && !(await ask(t('expAskRestart'), t('expRestart')))) return;
  $$('[data-exp]').forEach(x => { x.disabled = true; });
  try {
    if (a === 'restart') { await expCall('explorer_restart'); toast(t('expDone'), 'good'); }
    else if (a === 'cols-on' || a === 'cols-off') {
      ui.expStat = await expCall('explorer_install', { cols: a === 'cols-on' });
      toast(t(a === 'cols-on' ? 'expColsSaved' : 'expColsRemoved'), 'good');
    } else if (a === 'fold-on' || a === 'fold-off') {
      ui.expStat = await expCall('explorer_folders', { on: a === 'fold-on' });
      S.settings.explorer_folders = a === 'fold-on' ? '1' : '0';
      toast(t(a === 'fold-on' ? 'expFoldSaved' : 'expFoldRemoved'), 'good');
    } else {
      ui.expStat = await expCall(a === 'on' ? 'explorer_install' : 'explorer_remove');
      S.settings.explorer_marks = ui.expStat.on ? '1' : '0';
      toast(t(a === 'on' ? 'expSaved' : 'expRemoved'), 'good');
      renderSettings();
    }
  } catch (err) { toast(t('error') + ': ' + esc(err?.message || err), 'bad'); }
  finally { $$('[data-exp]').forEach(x => { x.disabled = false; }); expFill(); }
});
// при каждом открытии раздела — свежее состояние и числа по типам
{
  const _show = stShow;
  stShow = function (id) { _show(id); if (id === 'explorer') expLoad(); };
}

// «Открыть в Рапорт-Контроле» из Проводника: карточка рапорта этого файла
function expOpen(p) {
  if (!p) return;
  if (p.id && findReport(p.id)) openDetail(p.id);
  else toast(t('expNotFound') + ': ' + esc(String(p.path || '').split(/[\\/]/).pop()), 'bad');
}
if (window.__TAURI__?.event) {
  window.__TAURI__.event.listen('explorer-open', e => expOpen(e.payload));
  // программа запущена этим пунктом: ждём, пока загрузятся рапорты
  (async () => {
    for (let i = 0; i < 100 && !S.reports.length; i++) await new Promise(r => setTimeout(r, 150));
    try { expOpen(await expCall('explorer_take_open')); } catch { }
  })();
}
