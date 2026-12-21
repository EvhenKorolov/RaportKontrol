/* ================= Настройки → «Обновления» =================
   Проверка новой версии на GitHub, загрузка и перезапуск. Сама загрузка и замена программы — в update.rs. */
Object.assign(I18N.ru, {
  stUpd: 'Обновления', stUpdSub: 'Новая версия программы с GitHub — проверка и установка в один щелчок.',
  updCur: 'Установлена версия', updCheck: 'Проверить обновления', updChecking: 'Проверяю…', updNone: 'Установлена последняя версия',
  updNew: 'Доступна версия', updInstall: 'Обновить и перезапустить', updLoading: 'Загрузка', updWhat: 'Что нового',
  updAuto: 'Проверять обновления автоматически (при запуске и раз в 6 часов)',
  updAutoInst: 'Устанавливать сами, когда программа свёрнута в трей — открытое окно не перезапускается',
  updHint: 'Скачанный файл сверяется с контрольной суммой, которую публикует GitHub. Ваша база и файлы не меняются; прежняя версия остаётся рядом, пока новая не запустится.',
  updToast: 'Доступна новая версия', updErr: 'Не удалось обновить', updNoApp: 'Доступно только в программе для Windows' });
Object.assign(I18N.uk, {
  stUpd: 'Оновлення', stUpdSub: 'Нова версія програми з GitHub — перевірка й встановлення в одне клацання.',
  updCur: 'Встановлено версію', updCheck: 'Перевірити оновлення', updChecking: 'Перевіряю…', updNone: 'Встановлено останню версію',
  updNew: 'Доступна версія', updInstall: 'Оновити й перезапустити', updLoading: 'Завантаження', updWhat: 'Що нового',
  updAuto: 'Перевіряти оновлення автоматично (під час запуску й раз на 6 годин)',
  updAutoInst: 'Встановлювати самостійно, коли програма згорнута в трей — відкрите вікно не перезапускається',
  updHint: 'Завантажений файл звіряється з контрольною сумою, яку публікує GitHub. Ваша база й файли не змінюються; попередня версія лишається поруч, доки нова не запуститься.',
  updToast: 'Доступна нова версія', updErr: 'Не вдалося оновити', updNoApp: 'Доступно лише в програмі для Windows' });
Object.assign(I18N.en, {
  stUpd: 'Updates', stUpdSub: 'New versions from GitHub — check and install with one click.',
  updCur: 'Installed version', updCheck: 'Check for updates', updChecking: 'Checking…', updNone: 'You have the latest version',
  updNew: 'Available version', updInstall: 'Update and restart', updLoading: 'Downloading', updWhat: 'What’s new',
  updAuto: 'Check for updates automatically (at start and every 6 hours)',
  updAutoInst: 'Install by themselves while the app is in the tray — an open window is never restarted',
  updHint: 'The downloaded file is checked against the checksum GitHub publishes. Your database and files are not touched; the previous version stays next to the new one until it starts.',
  updToast: 'A new version is available', updErr: 'Update failed', updNoApp: 'Available only in the Windows app' });
Object.assign(ICONS, { update: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>' });

const updCall = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
const updMb = n => (n / 1048576).toFixed(1).replace('.', S.settings?.lang === 'en' ? '.' : ',') + (S.settings?.lang === 'en' ? ' MB' : ' МБ');

function updHtml() {
  const u = ui.upd || {}, st = S.settings || {};
  let state = '';
  if (u.checking) state = `<span class="upd-st">${esc(t('updChecking'))}</span>`;
  else if (u.error) state = `<span class="upd-st warn">${esc(t('updErr'))}: ${esc(u.error)}</span>`;
  else if (u.info && !u.info.newer) state = `<span class="upd-st ok">${esc(t('updNone'))}</span>`;
  const fresh = u.info?.newer ? `<div class="st-row"><div class="st-txt"><span>${esc(t('updNew'))}: <b class="ok">${esc(u.info.latest)}</b> · ${esc(updMb(u.info.size))}</span>
      ${u.progress ? `<div class="upd-bar"><i style="width:${Math.round(100 * u.progress.done / u.progress.total)}%"></i></div><small>${esc(t('updLoading'))}: ${esc(updMb(u.progress.done))} / ${esc(updMb(u.progress.total))}</small>` : ''}</div>
      <div class="st-ctl"><button class="btn primary" data-upd="install" ${u.installing ? 'disabled' : ''}>${esc(t('updInstall'))}</button></div></div>
    ${u.info.notes ? `<div class="st-row st-full"><details class="upd-notes"><summary>${esc(t('updWhat'))}</summary><pre>${esc(u.info.notes.split(/\n-{3,}\n/)[st.lang === 'en' ? 1 : 0] || u.info.notes)}</pre></details></div>` : ''}` : '';
  return `<div class="st-row"><div class="st-txt"><span>${esc(t('updCur'))}: <b>${esc(u.info?.current || ui.appVersion || '')}</b></span>${state}</div>
      <div class="st-ctl"><button class="btn" data-upd="check" ${u.checking ? 'disabled' : ''}>${esc(t('updCheck'))}</button></div></div>
    ${fresh}
    <div class="st-row st-full"><label class="check"><input type="checkbox" data-upd-key="update_check" ${st.update_check !== '0' ? 'checked' : ''}><span class="switch"></span>${esc(t('updAuto'))}</label></div>
    <div class="st-row st-full"><label class="check"><input type="checkbox" data-upd-key="update_auto" ${st.update_auto !== '0' ? 'checked' : ''}><span class="switch"></span>${esc(t('updAutoInst'))}</label></div>
    <div class="st-row st-full"><p class="st-note">${esc(t('updHint'))}</p></div>`;
}
function updFill() { const b = $('#updBox'); if (b) b.innerHTML = updHtml(); }
async function updCheck() {
  if (!window.__TAURI__?.core) return toast(t('updNoApp'), 'bad');
  ui.upd = { ...(ui.upd || {}), checking: true, error: null }; updFill();
  try { ui.upd.info = await updCall('update_check'); } catch (e) { ui.upd.error = String(e?.message || e); }
  ui.upd.checking = false; updFill();
}
ST_SECTIONS.splice(Math.max(0, ST_SECTIONS.findIndex(s => s.id === 'about')), 0, {
  id: 'update', ic: 'update', name: 'stUpd', sub: 'stUpdSub', group: 'stgApp',
  state: () => ui.upd?.info?.newer ? [ui.upd.info.latest, 'warn'] : null,
  build: () => [stEl(`<div class="st-card" id="updBox">${updHtml()}</div>`)],
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-upd]'); if (!b || b.disabled) return;
  if (b.dataset.upd === 'check') return updCheck();
  if (!window.__TAURI__?.core) return toast(t('updNoApp'), 'bad');
  ui.upd.installing = true; updFill();
  try { await updCall('update_install'); } // при успехе программа закрывается и запускается новая версия
  catch (err) { ui.upd.installing = false; ui.upd.progress = null; ui.upd.error = String(err?.message || err); updFill(); toast(t('updErr') + ': ' + esc(ui.upd.error), 'bad'); }
});
document.addEventListener('change', async e => {
  const k = e.target.dataset?.updKey; if (!k) return;
  setState(await call('save_settings', { [k]: e.target.checked ? '1' : '0' }));
});
{
  const _show = stShow;
  stShow = function (id) { _show(id); if (id === 'update' && !ui.upd?.info && !ui.upd?.checking) updCheck(); };
}
if (window.__TAURI__?.event) {
  window.__TAURI__.event.listen('update-progress', e => { ui.upd = { ...(ui.upd || {}), progress: e.payload }; updFill(); });
  window.__TAURI__.event.listen('update-available', e => {
    const first = !ui.upd?.info?.newer;
    ui.upd = { ...(ui.upd || {}), info: e.payload }; updFill();
    if (first) toast(`${esc(t('updToast'))}: ${esc(e.payload.latest)} — <a href="#" class="toast-btn" data-upd-open>${esc(t('updInstall'))}</a>`, 'good');
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-upd-open]')) { e.preventDefault(); openSettings('update'); } });
  updCall('update_current').then(v => { ui.appVersion = v; updFill(); }).catch(() => { });
}
