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
const expCall = cmd => window.__TAURI__.core.invoke(cmd);

function expHtml() {
  const st = ui.expStat || { on: S.settings?.explorer_marks === '1' }, k = t('expKinds'), good = st.on && st.installed;
  const legend = EXP_KINDS.map(([id, c, g]) => `<div class="exp-kind">${expMark(c, g)}<span>${esc(k[id])}</span>${st.counts && st.on ? `<b>${st.counts[id] ?? 0}</b>` : ''}</div>`).join('');
  const state = !st.on ? t('expIsOff') : st.installed === false ? t('expBroken') : t('expIsOn');
  return `<div class="st-row st-full"><div class="exp-legend">${legend}</div></div>
    <div class="st-row"><div class="st-txt"><span>${esc(t('expState'))}: <b class="${good ? 'ok' : st.on ? 'warn' : ''}">${esc(state)}</b></span><small>${esc(t('expHint'))}</small></div>
      <div class="st-ctl">${st.on ? `<button class="btn" data-exp="off">${esc(t('expOff'))}</button>` : ''}${good ? '' : `<button class="btn primary" data-exp="on">${esc(t('expOn'))}</button>`}</div></div>
    <div class="st-row"><div class="st-txt"><span>${esc(t('expRestart'))}</span><small>${esc(t('expAfter'))}</small></div><div class="st-ctl"><button class="btn" data-exp="restart">${esc(t('expRestart'))}</button></div></div>
    <div class="st-row st-full"><p class="st-note">${esc(t('expLimit'))}</p></div>`;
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
    else {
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
