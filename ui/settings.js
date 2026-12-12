/* ================= Настройки: меню разделов слева, строки «подпись — элемент» справа =================
   Сами поля создают renderSettings() и обёртки settingsExtra() в других файлах. Здесь они
   раскладываются по разделам; id и data-атрибуты не меняются, поэтому обработчики прежние. */
Object.assign(I18N.ru, {
  stSearch: 'Поиск настройки', stNothing: 'Ничего не найдено',
  stgReports: 'Рапорты', stgConn: 'Подключения', stgData: 'Данные',
  stLook: 'Внешний вид', stLookSub: 'Тема и плотность интерфейса.', stNotify: 'Уведомления', stNotifySub: 'О чём и когда напоминать.',
  stTerms: 'Сроки и службы', stTermsSub: 'Норматив, рабочие дни и справочник служб.', stDocs: 'Документы и сканы', stDocsSub: 'Папки, за которыми следит программа, и чтение файлов.',
  stArch: 'Архив пакетов', stArchSub: 'Куда собираются готовые пакеты документов.', stRep: 'Отчёты по расписанию', stCal: 'Календарь', stCalSub: 'События в Apple Календаре на iPhone и Mac.',
  stWidget: 'Виджет на iPhone', stAi: 'ИИ-помощник', stAiSub: 'Доступ к данным программы для помощника на этом компьютере.',
  stBackup: 'Резервные копии', stMove: 'Перенос и импорт', stMoveSub: 'Другой компьютер и данные из Excel.', stTrash: 'Корзина', stHist: 'Журнал изменений', stHistSub: 'Кто, когда и что изменил.',
  stGeneralSub: 'Язык, подразделение и работа программы в Windows.', stWin: 'Windows', stOn: 'Подключено', stFolder: 'Папка', stSteps: 'Как подключить', stWhat: 'Что показывать',
  stWeapons: 'Папка со сканами оружия', stSaveWeek: 'Сформировать сейчас', stTest: 'Проверка', stSuggest: 'Найден OneDrive на этом компьютере', stTake: 'Взять эту папку', stAllPk: 'Все готовые пакеты', stOld: 'Прошлые рапорты' });
Object.assign(I18N.uk, {
  stSearch: 'Пошук налаштування', stNothing: 'Нічого не знайдено',
  stgReports: 'Рапорти', stgConn: 'Підключення', stgData: 'Дані',
  stLook: 'Вигляд', stLookSub: 'Тема і щільність інтерфейсу.', stNotify: 'Сповіщення', stNotifySub: 'Про що і коли нагадувати.',
  stTerms: 'Строки і служби', stTermsSub: 'Норматив, робочі дні та довідник служб.', stDocs: 'Документи і скани', stDocsSub: 'Папки, за якими стежить програма, і читання файлів.',
  stArch: 'Архів пакетів', stArchSub: 'Куди збираються готові пакети документів.', stRep: 'Звіти за розкладом', stCal: 'Календар', stCalSub: 'Події в Apple Календарі на iPhone та Mac.',
  stWidget: 'Віджет на iPhone', stAi: 'ШІ-помічник', stAiSub: 'Доступ до даних програми для помічника на цьому комп’ютері.',
  stBackup: 'Резервні копії', stMove: 'Перенесення та імпорт', stMoveSub: 'Інший комп’ютер і дані з Excel.', stTrash: 'Кошик', stHist: 'Журнал змін', stHistSub: 'Хто, коли і що змінив.',
  stGeneralSub: 'Мова, підрозділ і робота програми у Windows.', stWin: 'Windows', stOn: 'Підключено', stFolder: 'Папка', stSteps: 'Як підключити', stWhat: 'Що показувати',
  stWeapons: 'Папка зі сканами зброї', stSaveWeek: 'Сформувати зараз', stTest: 'Перевірка', stSuggest: 'Знайдено OneDrive на цьому комп’ютері', stTake: 'Узяти цю папку', stAllPk: 'Усі готові пакети', stOld: 'Минулі рапорти' });
Object.assign(I18N.en, {
  stSearch: 'Search settings', stNothing: 'Nothing found',
  stgReports: 'Reports', stgConn: 'Connections', stgData: 'Data',
  stLook: 'Appearance', stLookSub: 'Theme and interface density.', stNotify: 'Notifications', stNotifySub: 'What to remind about, and when.',
  stTerms: 'Deadlines and services', stTermsSub: 'Standard term, working days and the service directory.', stDocs: 'Documents and scans', stDocsSub: 'Folders the app watches, and reading files.',
  stArch: 'Package archive', stArchSub: 'Where finished document packages are collected.', stRep: 'Scheduled reports', stCal: 'Calendar', stCalSub: 'Events in Apple Calendar on iPhone and Mac.',
  stWidget: 'iPhone widget', stAi: 'AI assistant', stAiSub: 'Access to the app data for an assistant on this computer.',
  stBackup: 'Backups', stMove: 'Transfer and import', stMoveSub: 'Another computer, and data from Excel.', stTrash: 'Trash', stHist: 'Change log', stHistSub: 'Who changed what, and when.',
  stGeneralSub: 'Language, unit, and how the app works in Windows.', stWin: 'Windows', stOn: 'Connected', stFolder: 'Folder', stSteps: 'How to connect', stWhat: 'What to show',
  stWeapons: 'Weapon scans folder', stSaveWeek: 'Generate now', stTest: 'Test', stSuggest: 'OneDrive found on this computer', stTake: 'Use this folder', stAllPk: 'All finished packages', stOld: 'Past reports' });
Object.assign(ICONS, {
  robot: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.5M9.5 4.5h5M9 12.5v1.5M15 12.5v1.5M2.5 12v3M21.5 12v3"/>',
  swap: '<path d="M4 8.5h15M15.5 5 19 8.5 15.5 12M20 15.5H5M8.5 12 5 15.5 8.5 19"/>',
});

/* ---------- кирпичики ---------- */
const stEl = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const stCtl = (...nodes) => { const d = document.createElement('div'); d.className = 'st-ctl'; d.append(...nodes.filter(Boolean)); return d; };
/** Строка: слева название и пояснение (текст), справа элементы управления. */
function stRow(title, hint, ...ctl) {
  const r = stEl(`<div class="st-row"><div class="st-txt"><span>${esc(title)}</span>${hint ? `<small>${esc(hint)}</small>` : ''}</div></div>`);
  if (ctl.some(Boolean)) r.append(stCtl(...ctl));
  return r;
}
/** Переключатель: подпись слева, тумблер справа; щёлкать можно по всей строке. */
function stCheck(input, hint) {
  const l = input.closest('label'), sw = l.querySelector('.switch'), txt = stEl('<div class="st-txt"><span></span></div>');
  txt.firstElementChild.append(...[...l.childNodes].filter(n => n !== input && n !== sw));
  if (hint) txt.append(stEl(`<small>${esc(hint)}</small>`));
  l.removeAttribute('style'); l.classList.add('st-row');
  l.replaceChildren(txt, input, sw);
  return l;
}
/** Папка: название и кнопки, под ними путь и пояснение на всю ширину. */
function stPath(title, hint, path, ...btns) {
  const r = stRow(title, '', ...btns);
  path.classList.add('st-path'); r.append(path);
  if (hint) r.append(stEl(`<small class="st-txt st-hint">${esc(hint)}</small>`));
  return r;
}
const stFull = (...nodes) => { const d = stEl('<div class="st-row st-full"></div>'); d.append(...nodes.filter(Boolean)); return d; };
const stCard = (title, ...rows) => {
  const f = document.createDocumentFragment(), c = stEl('<div class="st-card"></div>');
  if (title) f.append(stEl(`<h3 class="st-h3">${esc(title)}</h3>`));
  c.append(...rows.filter(Boolean)); f.append(c);
  return f;
};

/* ---------- разделы ---------- */
const ST_SECTIONS = [
  { id: 'general', ic: 'gear', name: 'setGeneral', sub: 'stGeneralSub', build: ({ q }) => [
    stCard('', stRow(t('setLang'), '', q('#setLang')), stRow(t('setUnit'), '', q('#setUnit')),
      stRow(t('setEmblem'), t('setEmblemHint'), q('.emblem-big'), q('#btnEmblem'), q('#btnEmblemClear'))),
    stCard(t('stWin'), stCheck(q('#setAutostart')), stCheck(q('#setTray'), t('setTrayHint')), stCheck(q('#setBadges')), stFull(q('.badge-legend'))),
    stCard('', stRow(t('setPin'), t('setPinHint'), q('#btnPin')), stCheck(q('#pinDesk')), stFull(q('.pin-list')))] },
  { id: 'look', ic: 'palette', name: 'stLook', sub: 'stLookSub', build: ({ q }) => [
    stCard('', stCheck(q('#setThemeAuto'), t('themeAutoHint')), stFull(q('#themePick'))),
    stCard('', stCheck(q('#setCompact')), stRow(t('keysTitle'), '', q('#btnKeys')))] },
  { id: 'notify', ic: 'bell', name: 'stNotify', sub: 'stNotifySub', build: ({ q }) => [
    stCard('', stCheck(q('#setNotify'), t('setNotifyHint')), stRow(t('setRemind'), t('setRemindHint'), q('#setRemind')), stCheck(q('#setWeekly')), stRow(t('stTest'), '', q('#btnTestNotify'))),
    stCard(t('auMorning'), stCheck(q('[data-au="morning"]'), t('auMorningHint')), stRow(t('auMorningAt'), '', q('[data-au-time]'), q('[data-au-act="morning"]'))),
    stCard(t('auRem'), stCheck(q('[data-au="auto_remind"]'), t('auRemHint')))] },
  { id: 'terms', ic: 'clock', name: 'stTerms', sub: 'stTermsSub', group: 'stgReports', build: ({ q }) => [
    stCard('', stRow(t('setNorm'), t('setNormHint'), q('#setNorm')), stCheck(q('#setWorkdays')),
      (() => { const r = stRow(t('setHolidays'), t('setHolidaysHint')); r.classList.add('st-full'); r.append(q('#setHolidays')); return r; })()),
    stCard(t('setDir'), stFull(stEl(`<p class="st-note">${esc(t('setDirHint'))}</p>`), q('.dir-wrap')))] },
  { id: 'docs', ic: 'folder', name: 'stDocs', sub: 'stDocsSub', group: 'stgReports', build: ({ q }) => [
    stCard(t('wTitle'), stPath(t('stFolder'), t('wHint'), q('#wPath'), q('#toolsPanel [data-mx="w-pick"]'), q('#toolsPanel [data-mx="w-now"]'), q('[data-mx="w-open"]')),
      stFull(q('#wLeft')), stCheck(q('[data-au="watch_orders"]'))),
    stCard(t('wpTitle'), stPath(t('stWeapons'), t('wpHint'), q('#wpPath'), q('[data-au-act="wp-pick"]'), q('[data-au-act="wp-run"]'), q('[data-au-act="wp-open"]')),
      stFull(q('#wpStat')), stFull(q('.wp-names')), stFull(q('#wpRecent'))),
    stCard('', stRow(t('auDoc'), t('auDocHint'), q('[data-au-act="new-doc"]')), stCheck(q('#setOcr'), t('setOcrHint')))] },
  { id: 'archive', ic: 'box', name: 'stArch', sub: 'stArchSub', group: 'stgReports', build: ({ q, all }) => [
    stCard('', stPath(t('setArchiveDir'), t('setArchiveHint'), q('#btnArchiveDir').closest('.path-row').querySelector('code'), q('#btnArchiveDir'), q('#btnArchiveDir + [data-open-folder]')),
      (() => { const r = stRow(t('setMode'), ''); r.classList.add('st-full'); r.append(...all('[name="amode"]').map(x => x.closest('label'))); return r; })(),
      stCheck(q('#setAuto'))),
    stCard(t('cloudTitle'), stPath(t('cloudDir'), [t('cloudHint'), S.onedrive ? '' : t('cloudNoOd')].filter(Boolean).join(' '), q('.cloud-set code'), q('#btnCloudDir'), q('#btnCloudDir + [data-open-folder]')),
      q('[data-cloud-use]') && stRow(t('stSuggest'), S.onedrive, q('[data-cloud-use]')), stCheck(q('#setCloudAuto')), q('[data-cloud-all]') && stRow(t('stAllPk'), '', q('[data-cloud-all]'))),
    stEl(`<p class="st-note">${esc(t('setData'))}</p>`)] },
  { id: 'reports', ic: 'chart', name: 'stRep', subText: () => t('auRepHint'), group: 'stgReports', build: ({ q }) => [
    stCard('', stPath(t('stFolder'), '', q('#auRepPath'), q('[data-au-act="rep-pick"]'), q('[data-au-act="rep-open"]')), stRow(t('auRepFmt'), '', q('[data-au-fmt]')),
      stCheck(q('[data-au="rep_week"]')), stCheck(q('[data-au="rep_month"]')), stRow(t('stSaveWeek'), '', q('[data-au-act="rep-week"]'), q('[data-au-act="rep-month"]')), stFull(q('#auRepStat')))] },
  { id: 'calendar', ic: 'cal', name: 'stCal', sub: 'stCalSub', group: 'stgConn', state: st => st.ical_connected === '1' ? [t('stOn'), 'ok'] : null, build: ({ q, all }) => S.settings.ical_connected === '1' ? [
    stCard('', stRow(S.settings.ical_user || 'iCloud', t('calsHint'), q('#btnCalSync'), q('#btnIcalOff')), stFull(q('#icalStatus'))),
    stCard(t('stWhat'), ...all('.gcal-sw input').map(x => stCheck(x))),
    stCard('', stRow(t('stOld'), t('icalWhere'), q('#btnCalHistory'))), stEl(`<p class="st-note">${t('gcalWatch')}</p>`),
  ] : [
    stCard(t('stSteps'), stFull(stEl(`<p class="st-note">${esc(t('icalHint'))}</p>`), q('.gcal-panel ol'), stCtl(q('#btnIcalApple')))),
    stCard('', stRow('Apple ID', '', q('#icalUser')), stRow(t('icalPass'), '', q('#icalPass')), stRow(t('icalTitle'), t('calsHint'), q('#btnIcalConnect')))] },
  { id: 'widget', ic: 'mobile', name: 'stWidget', subText: () => t('wgHint'), group: 'stgConn', build: ({ q }) => [
    stCard('', stPath(t('stFolder'), '', q('#wgPath'), q('[data-wg="find"]'), q('[data-wg="pick"]'), q('[data-wg="now"]'), q('[data-wg="open"]')), stFull(q('#wgStat'))),
    stCard(t('stSteps'), stFull(q('.wg-steps')))] },
  { id: 'ai', ic: 'robot', name: 'stAi', sub: 'stAiSub', group: 'stgConn', state: st => st.mcp_access ? [t('mcpAcc_' + st.mcp_access), 'ok'] : null, build: ({ q }) => [
    stCard('', stRow(t('mcpAccess'), t('mcpHint'), q('[data-au-mcp]')), stCheck(q('[data-au="mcp_docs"]')), stRow(t('stSteps'), t('mcpHow'), q('[data-au-act="mcp-copy"]')))] },
  { id: 'backup', ic: 'shield', name: 'stBackup', subText: () => t('bkHint'), group: 'stgData', state: st => st.backup_dir ? null : [t('bkNoDir'), 'warn'], build: ({ q }) => [
    stCard('', stPath(t('stFolder'), '', q('#bkPath'), q('[data-mx="bk-pick"]'), q('[data-mx="bk-now"]'), q('[data-mx="bk-open"]')), stRow(t('bkKeep'), '', q('#bkKeep')), stFull(q('#bkStat')))] },
  { id: 'move', ic: 'swap', name: 'stMove', sub: 'stMoveSub', group: 'stgData', build: ({ q }) => [
    stCard('', stRow(t('setTransfer'), t('setTransferHint'), q('#btnExportBundle'), q('#btnImportBundle')), stCheck(q('#trFiles'))),
    stCard('', stRow(t('setImport'), t('setImportHint'), q('#btnImportExcel')))] },
  { id: 'trash', ic: 'trash', name: 'stTrash', subText: () => t('setTrashHint'), group: 'stgData', count: () => (S.trash || []).length, build: ({ q }) => [
    q('#btnTrashClear') && stCtl(q('#btnTrashClear')), stCard('', stFull(q('#trashBody')))] },
  { id: 'history', ic: 'history', name: 'stHist', sub: 'stHistSub', group: 'stgData', build: ({ q }) => [stCard('', stFull(q('#histFilter'), q('#histAll')))] },
];
// по этим id другие файлы проверяют, открыты ли их панели
const ST_IDS = { docs: 'autoPanel', backup: 'toolsPanel' };

function stLayout(box) {
  const old = ui.setOld || {};
  ui.setOld = null;
  holidaysField();
  // подпись «Как закрепить» — без собственного id, помечаем до разбора
  box.querySelector('#btnPin')?.parentElement.querySelector('ol')?.classList.add('pin-list');
  // исходные панели остаются в коробке, пока из них не разобраны все элементы: $() ищет внутри документа
  const ctx = { q: s => box.querySelector(s), all: s => [...box.querySelectorAll(s)] };
  const main = stEl('<div class="glass st-main"></div>');
  for (const s of ST_SECTIONS) {
    const sec = stEl(`<section class="st-sec" data-st="${s.id}"><header><h2>${esc(t(s.name))}</h2><p>${esc(s.subText ? s.subText() : t(s.sub))}</p></header></section>`);
    sec.append(...s.build(ctx).filter(Boolean));
    if (ST_IDS[s.id]) sec.id = ST_IDS[s.id];
    main.append(sec);
  }
  main.querySelectorAll('.btn.sm').forEach(b => b.classList.remove('sm'));
  // одинаковые кнопки папок — с одинаковыми подписями, тогда они стоят друг под другом
  const use = main.querySelector('[data-cloud-use]'); if (use) use.textContent = t('stTake');
  main.querySelector('#btnCloudDir').textContent = t('pickFolder');
  main.querySelectorAll('.gcal-big').forEach(b => b.classList.remove('gcal-big'));
  box.className = 'st-wrap';
  box.replaceChildren(stNavEl(), main);
  stFilter();
  stShow(ui.setSec || 'general');
  main.scrollTop = old.top || 0; $('#stNav').scrollTop = old.nav || 0;
  // окно обновилось во время ввода в поиск — возвращаем курсор на место
  if (old.find != null) { const i = $('#stSearch'); i.focus(); i.setSelectionRange(old.find, old.find); }
}
/** Пункт меню разделов (настройки и отчёты): state — [текст, класс] под названием, n — число справа. */
const stItem = (attr, ic, name, state, n, on) => `<button class="st-item${on ? ' active' : ''}" ${attr}${on ? ' aria-current="page"' : ''}>${svgIc(ic)}<span class="st-name">${esc(name)}${state ? `<small class="${state[1]}">${esc(state[0])}</small>` : ''}</span>${n ? `<b class="st-count">${n}</b>` : ''}</button>`;
function stNavEl() {
  const st = S.settings; let group = '';
  const items = ST_SECTIONS.map(s => {
    const state = s.state?.(st), n = s.count?.() || 0, head = s.group && s.group !== group ? `<div class="st-group">${esc(t(s.group))}</div>` : '';
    group = s.group || '';
    return head + stItem(`data-st-go="${s.id}"`, s.ic, t(s.name), state, n);
  }).join('');
  return stEl(`<nav class="glass st-nav" id="stNav"><label class="st-search">${svgIc('search')}<input id="stSearch" placeholder="${esc(t('stSearch'))}" value="${esc(ui.setQ || '')}" spellcheck="false"></label>
    ${items}<div class="st-none muted small hidden">${esc(t('stNothing'))}</div></nav>`);
}
function stShow(id) {
  if (!ST_SECTIONS.some(s => s.id === id)) id = 'general';
  ui.setSec = id;
  $$('#settingsBody .st-sec').forEach(s => s.classList.toggle('hidden', s.dataset.st !== id));
  $$('#stNav .st-item').forEach(b => { const on = b.dataset.stGo === id; b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
/** Поиск: в меню остаются разделы, где есть совпадение, подходящие строки подсвечиваются. Возвращает id найденных разделов. */
function stFilter() {
  const q = (ui.setQ || '').trim().toLowerCase(), found = [];
  for (const sec of $$('#settingsBody .st-sec')) {
    let hit = !q || sec.querySelector('header').textContent.toLowerCase().includes(q);
    sec.querySelectorAll('.st-h3').forEach(h => { if (q && h.textContent.toLowerCase().includes(q)) hit = true; });
    sec.querySelectorAll('.st-txt').forEach(x => {
      const on = !!q && x.textContent.toLowerCase().includes(q);
      x.parentElement.classList.toggle('st-hit', on); if (on) hit = true;
    });
    $(`#stNav [data-st-go="${sec.dataset.st}"]`).classList.toggle('hidden', !hit);
    if (hit) found.push(sec.dataset.st);
  }
  $$('#stNav .st-group').forEach(g => g.classList.toggle('hidden', !!q));
  $('#stNav .st-none').classList.toggle('hidden', found.length > 0);
  return found;
}
/** Открыть настройки сразу на нужном разделе. */
function openSettings(id) { ui.setQ = ''; ui.setSec = id; go('settings'); $('#view-settings .st-main').scrollTop = 0; }

{
  const _render = renderSettings;
  renderSettings = function () {
    const a = document.activeElement;
    // запоминаем до перерисовки: она стирает прежнюю разметку
    ui.setOld = { top: $('#view-settings .st-main')?.scrollTop, nav: $('#stNav')?.scrollTop, find: a?.id === 'stSearch' ? a.selectionStart : null };
    return _render();
  };
  const _set = settingsExtra;
  settingsExtra = function (box) { _set(box); stLayout(box); };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-st-go]'); if (!b) return;
  stShow(b.dataset.stGo); $('#view-settings .st-main').scrollTop = 0;
});
document.addEventListener('input', e => {
  if (e.target.id !== 'stSearch') return;
  ui.setQ = e.target.value;
  const found = stFilter();
  if (found.length && !found.includes(ui.setSec)) { stShow(found[0]); $('#view-settings .st-main').scrollTop = 0; }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'stSearch' && e.key === 'Escape' && ui.setQ) { e.stopPropagation(); e.target.value = ui.setQ = ''; stFilter(); }
}, true);
// подразделение и норматив сохраняются сразу, отдельной кнопки больше нет
document.addEventListener('change', async e => {
  const data = e.target.id === 'setUnit' ? { unit_name: e.target.value.trim() } : e.target.id === 'setNorm' ? { norm_days: String(Math.max(0, Math.round(+e.target.value || 0))) } : null;
  if (!data) return;
  setState(await call('save_settings', data));
  toast(t('settingsSaved'), 'good');
});
// разделы настроек — в быстрых командах (Ctrl+K)
{
  const _cmd = cmdItems;
  cmdItems = function (q) {
    const out = _cmd(q), s = q.trim().toLowerCase(); if (!s) return out;
    const hits = ST_SECTIONS.filter(x => t(x.name).toLowerCase().includes(s))
      .map(x => ({ kind: 'cmdGo', icon: svgIc(x.ic), label: `${t(TITLES.settings)}: ${t(x.name)}`, hint: '', run: () => openSettings(x.id) }));
    const at = out.map(x => x.kind).lastIndexOf('cmdGo');
    out.splice(at >= 0 ? at + 1 : out.filter(x => x.kind === 'cmdNew').length, 0, ...hits);
    return out;
  };
}
