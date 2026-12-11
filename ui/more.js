'use strict';
/* Шаблоны рапортов, папка сканов, отчёт за месяц, резервные копии базы,
   перетаскивание на доске, своя раскладка главной, компактный режим, подсказки в календаре.
   Подключается после app.js: дополняет уже объявленные функции обёртками. */

Object.assign(I18N.ru, {
  tplLbl: 'Шаблон:', tplSave: 'Сохранить как шаблон', tplName: 'Название шаблона', tplSaved: a => `Шаблон «${a}» сохранён`,
  tplDel: 'Удалить шаблон', tplDelAsk: a => `Удалить шаблон «${a}»?`, tplNone: 'Шаблонов пока нет — заполните форму и сохраните её как шаблон.',
  tplEmpty: 'Нечего сохранять: укажите тему или службы', cmdTpl: 'Новый рапорт по шаблону',
  setTools: 'Резервные копии и папка сканов',
  bkTitle: 'Резервная копия базы', bkHint: 'Раз в день программа сама сохраняет копию базы в выбранную папку и хранит последние копии. Пароль календаря в копию не попадает.',
  bkPick: 'Выбрать папку', bkNow: 'Сделать копию сейчас', bkOpen: 'Открыть папку', bkKeep: 'Хранить копий', bkNoDir: 'Папка не выбрана',
  bkLast: a => `Последняя копия: ${a}`, bkNever: 'копий ещё не было', bkStat: (a, b) => `${a} коп. · ${b}`, bkDone: 'Копия базы сохранена', bkRemoved: a => `, старых удалено: ${a}`,
  wTitle: 'Папка сканов', wHint: 'Положите скан ведомости в эту папку — программа найдёт рапорт по номеру и службу по названию (в имени файла или в тексте), прикрепит файл и отметит ведомость полученной. Пример имени: «145-2 ЗББ.pdf».',
  wPick: 'Выбрать папку', wNow: 'Проверить сейчас', wRetry: 'Проверить нераспознанные ещё раз', wNoDir: 'Папка не выбрана',
  wGot: a => `Из папки сканов: ${a}`, wNothing: 'Новых ведомостей в папке нет', wLeft: a => `Не распознаны (${a}) — назовите файл как «номер рапорта служба» или прикрепите вручную:`,
  mrBtn: 'Отчёт за месяц', mrTitle: 'Отчёт за месяц', mrMonth: 'Месяц', mrExcel: 'Excel', mrPrint: 'Печать / PDF', mrWord: 'Word',
  mrPdfHint: 'Для PDF выберите принтер «Microsoft Print to PDF».',
  mrSum: 'Итоги', mrSent: 'Отправлено рапортов', mrClosed: 'Выполнено за месяц', mrOpen: 'Из них ещё в работе', mrSheets: 'Ведомостей ожидалось',
  mrGot: 'Получено', mrLateNow: 'Просрочено сейчас', mrAvg: 'Средний срок, дн.', mrSvc: 'По службам', mrSlow: 'Дольше всех', mrReps: 'Рапорты',
  mrLateList: 'Просроченные ведомости', colSvc: 'Служба', colSheets: 'Ведомостей', colGot: 'Получено', colAvg: 'Средний срок, дн.', colMax: 'Макс., дн.',
  colLate: 'Сдано с опозданием', colLateNow: 'Просрочено сейчас', colRep: 'Рапорт', colDate: 'Дата', colTitle: 'Тема', colSvcs: 'Службы',
  colState: 'Состояние', colOrder: 'Наказ', colDays: 'Дней', colOver: 'Просрочка, дн.', stDone: 'выполнен', stLate: 'просрочен', stOpen: 'в работе',
  yes: 'есть', no: 'нет', mrNone: 'В этом месяце рапортов нет',
  bdDropSheets: 'Выберите файлы ведомостей — они разложатся по службам по названию в имени файла',
  bdDone: a => `Прикреплено: ${a}`, bdLeft: a => `Не удалось определить службу для: ${a} — прикрепите в карточке`, bdBack: 'Чтобы вернуть рапорт в работу, открепите файлы в его карточке',
  bdNoLate: 'В «Просроченные» рапорт попадает сам, когда истекает срок', bdNoOrder: 'Сначала нужны все ведомости — потом наказ',
  hCustomize: 'Настроить', hCustomDone: 'Готово', hCustomHint: 'Перетаскивайте карточки, глазом — скрыть или показать', hShow: 'Показать', hHide: 'Скрыть',
  hReset: 'Как было',
  setCompact: 'Компактные списки: меньше отступов, больше строк на экране',
  dtWait: 'Ждём ведомости', dtLate: 'просрочено', dtNone: 'В этот день срок ни у кого не истекает', dtGot: 'Получено',
  cmdCompact: 'Компактный режим', cmdBackup: 'Резервная копия базы сейчас', cmdScan: 'Проверить папку сканов',
});
Object.assign(I18N.uk, {
  tplLbl: 'Шаблон:', tplSave: 'Зберегти як шаблон', tplName: 'Назва шаблону', tplSaved: a => `Шаблон «${a}» збережено`,
  tplDel: 'Видалити шаблон', tplDelAsk: a => `Видалити шаблон «${a}»?`, tplNone: 'Шаблонів поки немає — заповніть форму і збережіть її як шаблон.',
  tplEmpty: 'Нічого зберігати: вкажіть тему або служби', cmdTpl: 'Новий рапорт за шаблоном',
  setTools: 'Резервні копії і папка сканів',
  bkTitle: 'Резервна копія бази', bkHint: 'Раз на день програма сама зберігає копію бази в обрану папку і тримає останні копії. Пароль календаря в копію не потрапляє.',
  bkPick: 'Обрати папку', bkNow: 'Зробити копію зараз', bkOpen: 'Відкрити папку', bkKeep: 'Зберігати копій', bkNoDir: 'Папку не обрано',
  bkLast: a => `Остання копія: ${a}`, bkNever: 'копій ще не було', bkStat: (a, b) => `${a} коп. · ${b}`, bkDone: 'Копію бази збережено', bkRemoved: a => `, старих видалено: ${a}`,
  wTitle: 'Папка сканів', wHint: 'Покладіть скан відомості в цю папку — програма знайде рапорт за номером і службу за назвою (в імені файлу або в тексті), прикріпить файл і відмітить відомість отриманою. Приклад імені: «145-2 ЗББ.pdf».',
  wPick: 'Обрати папку', wNow: 'Перевірити зараз', wRetry: 'Перевірити нерозпізнані ще раз', wNoDir: 'Папку не обрано',
  wGot: a => `З папки сканів: ${a}`, wNothing: 'Нових відомостей у папці немає', wLeft: a => `Не розпізнано (${a}) — назвіть файл як «номер рапорту служба» або прикріпіть вручну:`,
  mrBtn: 'Звіт за місяць', mrTitle: 'Звіт за місяць', mrMonth: 'Місяць', mrExcel: 'Excel', mrPrint: 'Друк / PDF', mrWord: 'Word',
  mrPdfHint: 'Для PDF оберіть принтер «Microsoft Print to PDF».',
  mrSum: 'Підсумки', mrSent: 'Відправлено рапортів', mrClosed: 'Виконано за місяць', mrOpen: 'З них ще в роботі', mrSheets: 'Відомостей очікувалось',
  mrGot: 'Отримано', mrLateNow: 'Прострочено зараз', mrAvg: 'Середній строк, дн.', mrSvc: 'За службами', mrSlow: 'Найдовше', mrReps: 'Рапорти',
  mrLateList: 'Прострочені відомості', colSvc: 'Служба', colSheets: 'Відомостей', colGot: 'Отримано', colAvg: 'Середній строк, дн.', colMax: 'Макс., дн.',
  colLate: 'Здано із запізненням', colLateNow: 'Прострочено зараз', colRep: 'Рапорт', colDate: 'Дата', colTitle: 'Тема', colSvcs: 'Служби',
  colState: 'Стан', colOrder: 'Наказ', colDays: 'Днів', colOver: 'Прострочка, дн.', stDone: 'виконано', stLate: 'прострочено', stOpen: 'в роботі',
  yes: 'є', no: 'немає', mrNone: 'У цьому місяці рапортів немає',
  bdDropSheets: 'Оберіть файли відомостей — вони розкладуться по службах за назвою в імені файлу',
  bdDone: a => `Прикріплено: ${a}`, bdLeft: a => `Не вдалося визначити службу для: ${a} — прикріпіть у картці`, bdBack: 'Щоб повернути рапорт у роботу, відкріпіть файли в його картці',
  bdNoLate: 'У «Прострочені» рапорт потрапляє сам, коли спливає строк', bdNoOrder: 'Спершу потрібні всі відомості — потім наказ',
  hCustomize: 'Налаштувати', hCustomDone: 'Готово', hCustomHint: 'Перетягуйте картки, оком — сховати або показати', hShow: 'Показати', hHide: 'Сховати',
  hReset: 'Як було',
  setCompact: 'Компактні списки: менше відступів, більше рядків на екрані',
  dtWait: 'Чекаємо відомості', dtLate: 'прострочено', dtNone: 'Цього дня строк ні в кого не спливає', dtGot: 'Отримано',
  cmdCompact: 'Компактний режим', cmdBackup: 'Резервна копія бази зараз', cmdScan: 'Перевірити папку сканів',
});
I18N.ru.hist.note = 'примечание'; I18N.uk.hist.note = 'примітка';

/** Команда программы без общего api: ошибки — всплывающим сообщением. */
async function mx(cmd, args = {}) {
  try { return await window.__TAURI__.core.invoke(cmd, args); }
  catch (e) { console.error(e); toast(t('error') + ': ' + esc(e?.message || e), 'bad'); throw e; }
}
const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + (LANG === 'en' ? ' MB' : ' МБ') : Math.max(1, Math.round(b / 1024)) + (LANG === 'en' ? ' KB' : ' КБ');

/* ================= Шаблоны рапортов ================= */
function tplList() { try { return JSON.parse(S.settings.templates || '[]'); } catch { return []; } }
async function tplStore(list) { setState(await call('save_settings', { templates: JSON.stringify(list) })); }
function tplApply(tp) {
  const f = $('#editForm');
  if (tp.title) f.title.value = tp.title;
  if (tp.note) f.note.value = tp.note;
  editServices = tp.services.map(name => ({ name }));
  renderChips();
  f.tags.value = (tp.tags || []).join(', ');
  renderTagSugg();
  $$('#tplRow .tpl-chip').forEach(b => b.classList.toggle('on', b.dataset.tpl === tp.name));
  setTimeout(() => f.number.focus(), 30);
}
function renderTplRow(isNew) {
  let row = $('#tplRow');
  if (!row) {
    row = document.createElement('div'); row.id = 'tplRow'; row.className = 'tpl-row';
    $('#editTitle').after(row);
  }
  const list = tplList();
  row.innerHTML = `<span class="tpl-lbl">${t('tplLbl')}</span>
    ${isNew && list.length ? list.map(tp => `<span class="tpl-chip" data-tpl="${esc(tp.name)}" title="${esc(tp.services.join(', '))}">${esc(tp.name)}<i data-tpl-del="${esc(tp.name)}" title="${esc(t('tplDel'))}">×</i></span>`).join('') : ''}
    ${isNew && !list.length ? `<span class="muted small">${t('tplNone')}</span>` : ''}
    <span class="grow"></span>
    <span class="tpl-new hidden"><input id="tplName" placeholder="${esc(t('tplName'))}"><button type="button" class="btn sm primary" id="tplOk">OK</button></span>
    <button type="button" class="btn sm ghost" id="tplSaveBtn">💾 ${t('tplSave')}</button>`;
}
const _openEditor = openEditor;
openEditor = function (r, date) {
  _openEditor(r, date);
  renderTplRow(!r);
  if (!r && ui.pendingTpl) { const tp = tplList().find(x => x.name === ui.pendingTpl); ui.pendingTpl = null; if (tp) tplApply(tp); }
};
document.addEventListener('click', async e => {
  const del = e.target.closest('[data-tpl-del]');
  if (del) {
    e.stopPropagation();
    const name = del.dataset.tplDel;
    if (!(await ask(t('tplDelAsk', name), t('tplDel'), true))) return;
    await tplStore(tplList().filter(x => x.name !== name));
    return renderTplRow(true);
  }
  const chip = e.target.closest('[data-tpl]');
  if (chip) { const tp = tplList().find(x => x.name === chip.dataset.tpl); if (tp) tplApply(tp); return; }
  if (e.target.closest('#tplSaveBtn')) {
    const f = $('#editForm');
    if (!f.title.value.trim() && !editServices.length) return toast(t('tplEmpty'), 'bad');
    const box = $('#tplRow .tpl-new'); box.classList.remove('hidden');
    const inp = $('#tplName'); inp.value = f.title.value.trim() || editServices.map(s => s.name).join(', ');
    inp.focus(); inp.select();
    return;
  }
  if (e.target.closest('#tplOk')) return tplSaveNow();
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'tplName' && e.key === 'Enter') { e.preventDefault(); tplSaveNow(); }
  if (e.target.id === 'tplName' && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); $('#tplRow .tpl-new').classList.add('hidden'); }
}, true);
async function tplSaveNow() {
  const f = $('#editForm'), name = $('#tplName').value.trim();
  if (!name) return;
  const tp = { name, title: f.title.value.trim(), services: editServices.map(s => s.name), tags: formTags(), note: f.note.value.trim() };
  await tplStore([...tplList().filter(x => x.name !== name), tp]);
  toast(t('tplSaved', esc(name)), 'good');
  renderTplRow(editId == null);
}

/* ================= Резервные копии базы и папка сканов ================= */
async function backupRun(force) {
  if (!S.settings.backup_dir) { if (force) toast(t('bkNoDir'), 'bad'); return; }
  try {
    const res = await window.__TAURI__.core.invoke('backup_db', { force });
    if (res?.state) { S.settings = res.state.settings; }
    if (force && res?.path) toast(t('bkDone') + (res.removed ? t('bkRemoved', res.removed) : ''), 'good');
    if ($('#toolsPanel')) fillTools();
  } catch (e) { if (force) toast(t('error') + ': ' + esc(e?.message || e), 'bad'); }
}
async function watchRun(retry, manual) {
  if (!S.settings.watch_dir) { if (manual) toast(t('wNoDir'), 'bad'); return; }
  let res;
  try { res = await window.__TAURI__.core.invoke('watch_dir_scan', { retry }); }
  catch (e) { if (manual) toast(t('error') + ': ' + esc(e?.message || e), 'bad'); return; }
  if (!res) return;
  ui.watchLeft = [...new Map([...(ui.watchLeft || []), ...res.unmatched].map(x => [x.path, x])).values()]
    .filter(x => !(res.matched || []).some(m => m.file === x.file));
  if (res.matched?.length) {
    setState(res.state);
    toast(t('wGot', res.matched.map(m => `${esc(m.service)} — ${esc(m.label)}`).join('; ')), 'good');
  } else if (manual) toast(t('wNothing'));
  if ($('#toolsPanel')) fillTools();
}
function toolsPanelHtml() {
  return `<div class="glass panel wide-panel" id="toolsPanel" style="--i:6">
    <h2>🛟 ${t('setTools')}</h2>
    <div class="tools-grid">
      <div class="tool-box"><h3>💾 ${t('bkTitle')}</h3><p class="muted small">${t('bkHint')}</p>
        <div class="tool-path" id="bkPath"></div>
        <div class="tool-row"><button class="btn sm" data-mx="bk-pick">📁 ${t('bkPick')}</button>
          <button class="btn sm primary" data-mx="bk-now">${t('bkNow')}</button>
          <button class="btn sm ghost" data-mx="bk-open">${t('bkOpen')}</button>
          </div><div class="tool-row au-row"><label class="au-field"><span>${t('bkKeep')}</span><input type="number" min="1" max="365" id="bkKeep" value="${esc(S.settings.backup_keep || '14')}"></label></div>
        <div class="muted small" id="bkStat"></div></div>
      <div class="tool-box"><h3>🗂 ${t('wTitle')}</h3><p class="muted small">${t('wHint')}</p>
        <div class="tool-path" id="wPath"></div>
        <div class="tool-row"><button class="btn sm" data-mx="w-pick">📁 ${t('wPick')}</button>
          <button class="btn sm primary" data-mx="w-now">${t('wNow')}</button>
          <button class="btn sm ghost" data-mx="w-open">${t('bkOpen')}</button></div>
        <div id="wLeft"></div></div>
    </div></div>`;
}
async function fillTools() {
  const st = S.settings;
  $('#bkPath').innerHTML = st.backup_dir ? esc(st.backup_dir) : `<span class="muted">${t('bkNoDir')}</span>`;
  $('#wPath').innerHTML = st.watch_dir ? esc(st.watch_dir) : `<span class="muted">${t('wNoDir')}</span>`;
  const last = st.backup_last ? t('bkLast', ru(st.backup_last.slice(0, 10)) + ' ' + st.backup_last.slice(11, 16)) : t('bkNever');
  $('#bkStat').textContent = last;
  if (st.backup_dir) {
    const info = await window.__TAURI__.core.invoke('backup_info').catch(() => null);
    if (info && $('#bkStat')) $('#bkStat').textContent = `${last} · ${t('bkStat', info.count, fmtSize(info.size))}`;
  }
  const left = ui.watchLeft || [];
  $('#wLeft').innerHTML = left.length ? `<div class="w-left"><div class="muted small">${t('wLeft', left.length)}</div>
    ${left.slice(0, 12).map(x => `<button class="link-btn" data-mx-open="${esc(x.path)}">📄 ${esc(x.file)}</button>`).join('')}
    <button class="btn sm ghost" data-mx="w-retry">↻ ${t('wRetry')}</button></div>` : '';
}
const _settingsExtra = settingsExtra;
settingsExtra = function (box) {
  _settingsExtra(box);
  $('#histAll')?.closest('.panel')?.insertAdjacentHTML('beforebegin', toolsPanelHtml());
  // компактный режим — рядом с остальными настройками оформления
  $('#setWeekly')?.closest('label')?.insertAdjacentHTML('afterend',
    `<label class="check"><input type="checkbox" id="setCompact" ${S.settings.compact === '1' ? 'checked' : ''}><span class="switch"></span>${t('setCompact')}</label>`);
  fillTools();
};
document.addEventListener('click', async e => {
  const op = e.target.closest('[data-mx-open]');
  if (op) { await call('open_file', op.dataset.mxOpen); return; }
  const b = e.target.closest('[data-mx]'); if (!b) return;
  const a = b.dataset.mx;
  if (a === 'bk-pick' || a === 'w-pick') {
    setState(await mx('pick_tool_dir', { kind: a === 'w-pick' ? 'watch' : 'backup' }));
    if (a === 'w-pick') { ui.watchLeft = []; watchRun(false, true); } else backupRun(false);
  }
  if (a === 'bk-now') backupRun(true);
  if (a === 'w-now') watchRun(false, true);
  if (a === 'w-retry') { ui.watchLeft = []; watchRun(true, true); }
  if (a === 'bk-open' || a === 'w-open') {
    const dir = S.settings[a === 'bk-open' ? 'backup_dir' : 'watch_dir'];
    if (!dir) return toast(t(a === 'bk-open' ? 'bkNoDir' : 'wNoDir'), 'bad');
    if (!(await call('open_folder', dir))) toast(t('folderNotFound'), 'bad');
  }
  if (a === 'month') openMonthReport();
  if (a === 'h-custom') toggleHomeEdit();
  if (a === 'h-reset') { localStorage.removeItem('home_order'); localStorage.removeItem('home_hidden'); renderHome(); }
});
document.addEventListener('change', async e => {
  if (e.target.id === 'bkKeep') {
    const n = Math.min(365, Math.max(1, Math.round(+e.target.value || 14)));
    e.target.value = n;
    S = await call('save_settings', { backup_keep: String(n) });
    toast(t('settingsSaved'), 'good');
  }
  if (e.target.id === 'setCompact') setCompact(e.target.checked);
});
// при запуске и потом регулярно: копия базы (раз в день) и новые сканы в папке
setTimeout(() => { backupRun(false); watchRun(false, false); }, 6000);
setInterval(() => backupRun(false), 60 * 60000);
setInterval(() => watchRun(false, false), 5 * 60000);

/* ================= Отчёт за месяц ================= */
function monthData(ym) {
  const reps = S.reports.filter(r => r.sent_date.slice(0, 7) === ym).sort((a, b) => a.sent_date.localeCompare(b.sent_date));
  const lastRecv = r => r.services.map(s => s.received_date || '').sort().pop() || '';
  const closed = S.reports.filter(r => r.complete && lastRecv(r).slice(0, 7) === ym);
  const by = new Map(), lateNow = [];
  let sheets = 0, got = 0, sumDays = 0, nDays = 0;
  for (const r of reps) for (const s of r.services) {
    const k = s.name.trim().toUpperCase();
    const e = by.get(k) || by.set(k, { name: s.name.trim(), n: 0, got: 0, sum: 0, cnt: 0, max: 0, late: 0, lateNow: 0 }).get(k);
    e.n++; sheets++;
    if (!pending(s)) {
      e.got++; got++;
      if (s.days != null) { e.sum += s.days; e.cnt++; e.max = Math.max(e.max, s.days); sumDays += s.days; nDays++; if (s.days > svcNorm(s)) e.late++; }
    } else if (s.overdue) { e.lateNow++; lateNow.push({ r, s }); }
  }
  const svc = [...by.values()].map(e => ({ ...e, avg: e.cnt ? Math.round(e.sum / e.cnt * 10) / 10 : null }))
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || b.lateNow - a.lateNow);
  return { reps, closed, svc, lateNow, sheets, got, avg: nDays ? Math.round(sumDays / nDays * 10) / 10 : null,
    open: reps.filter(r => !r.complete).length };
}
function monthName(ym) { const [y, m] = ym.split('-').map(Number); return `${t('months')[m - 1]} ${y}`; }
function repState(r) { return r.complete ? t('stDone') : r.overdue ? t('stLate') : t('stOpen'); }
function monthDoc(ym) {
  const d = monthData(ym), title = `${t('mrTitle')} — ${monthName(ym)}`;
  const tr = cells => `<tr>${cells.map(c => `<td>${esc(c ?? '—')}</td>`).join('')}</tr>`;
  const th = cells => `<tr>${cells.map(c => `<th>${esc(c)}</th>`).join('')}</tr>`;
  if (!d.reps.length && !d.closed.length) return { title, body: `<h1>${esc(title)}</h1><p>${t('mrNone')}</p>`, d };
  const slow = d.svc.filter(e => e.avg != null).slice(0, 3).map(e => `${e.name} (${e.avg})`).join(', ');
  const body = `<h1>${esc(title)}</h1><p>${esc(S.settings.unit_name || '')}</p>
    <h2>${t('mrSum')}</h2><table>
    ${tr([t('mrSent'), d.reps.length])}${tr([t('mrOpen'), d.open])}${tr([t('mrClosed'), d.closed.length])}
    ${tr([t('mrSheets'), d.sheets])}${tr([t('mrGot'), d.got])}${tr([t('mrLateNow'), d.lateNow.length])}${tr([t('mrAvg'), d.avg])}
    ${slow ? tr([t('mrSlow'), slow]) : ''}</table>
    <h2>${t('mrSvc')}</h2><table>${th([t('colSvc'), t('colSheets'), t('colGot'), t('colAvg'), t('colMax'), t('colLate'), t('colLateNow')])}
    ${d.svc.map(e => tr([e.name, e.n, e.got, e.avg, e.cnt ? e.max : null, e.late, e.lateNow])).join('')}</table>
    ${d.lateNow.length ? `<h2>${t('mrLateList')}</h2><table>${th([t('colRep'), t('colSvc'), t('colDays'), t('colOver')])}
      ${d.lateNow.sort((a, b) => (b.s.open_days ?? 0) - (a.s.open_days ?? 0)).map(({ r, s }) => tr([reportName(r), s.name, s.open_days, (s.open_days ?? 0) - svcNorm(s)])).join('')}</table>` : ''}
    <h2>${t('mrReps')}</h2><table>${th([t('colRep'), t('colDate'), t('colTitle'), t('colSvcs'), t('colGot'), t('colState'), t('colOrder')])}
    ${d.reps.map(r => tr([reportName(r), ru(r.sent_date), r.title, r.services.map(s => s.name).join(', '), `${r.done_count}/${r.services.length}`, repState(r), r.has_order ? t('yes') : t('no')])).join('')}</table>`;
  return { title, body, d };
}
async function monthExcel(ym) {
  const { title, d } = monthDoc(ym);
  const row = (keys, vals) => Object.fromEntries(keys.map((k, i) => [k, vals[i] ?? '']));
  const sumK = [t('mrSum'), ''];
  const sheets = [
    { name: t('mrSum'), rows: [[t('mrSent'), d.reps.length], [t('mrOpen'), d.open], [t('mrClosed'), d.closed.length], [t('mrSheets'), d.sheets],
      [t('mrGot'), d.got], [t('mrLateNow'), d.lateNow.length], [t('mrAvg'), d.avg ?? '']].map(v => row(sumK, v)) },
    { name: t('mrSvc'), rows: d.svc.map(e => row([t('colSvc'), t('colSheets'), t('colGot'), t('colAvg'), t('colMax'), t('colLate'), t('colLateNow')],
      [e.name, e.n, e.got, e.avg ?? '', e.cnt ? e.max : '', e.late, e.lateNow])) },
    { name: t('mrReps'), rows: d.reps.map(r => row([t('colRep'), t('colDate'), t('colTitle'), t('colSvcs'), t('colGot'), t('colState'), t('colOrder')],
      [reportName(r), ru(r.sent_date), r.title, r.services.map(s => s.name).join(', '), `${r.done_count}/${r.services.length}`, repState(r), r.has_order ? t('yes') : t('no')])) },
    { name: t('mrLateList'), rows: d.lateNow.map(({ r, s }) => row([t('colRep'), t('colSvc'), t('colDays'), t('colOver')], [reportName(r), s.name, s.open_days ?? '', (s.open_days ?? 0) - svcNorm(s)])) },
  ];
  const path = await call('export_report', title, sheets);
  if (path) toast(t('docSaved', esc(path)), 'good');
}
function openMonthReport() {
  let o = $('#monthOverlay');
  if (!o) {
    o = document.createElement('div'); o.id = 'monthOverlay'; o.className = 'overlay hidden';
    document.body.appendChild(o);
    o.addEventListener('mousedown', e => { if (e.target === o) o.classList.add('hidden'); });
    o.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); o.classList.add('hidden'); } });
    o.addEventListener('click', async e => {
      const b = e.target.closest('[data-mr]'); if (!b) return;
      const ym = $('#mrMonth').value; if (!ym) return;
      const doc = monthDoc(ym);
      if (b.dataset.mr === 'xlsx') await monthExcel(ym);
      if (b.dataset.mr === 'print') printDoc(doc.title, doc.body);
      if (b.dataset.mr === 'word') await saveWord(doc.title, doc.body);
      if (b.dataset.mr === 'close') o.classList.add('hidden');
    });
    o.addEventListener('input', () => paintMonthPreview());
  }
  // по умолчанию — прошлый месяц, если текущий только начался
  const d = parse(S.today); if (d.getDate() <= 5) d.setMonth(d.getMonth() - 1);
  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  o.innerHTML = `<div class="sheet glass narrow month-sheet"><h2>📅 ${t('mrTitle')}</h2>
    <label class="field"><span>${t('mrMonth')}</span><input type="month" id="mrMonth" value="${ym}" max="${S.today.slice(0, 7)}"></label>
    <div class="mr-prev" id="mrPrev"></div>
    <small class="muted">${t('mrPdfHint')}</small>
    <div class="actions"><button class="btn ghost" data-mr="close">${t('cancel')}</button><span class="grow"></span>
      <button class="btn" data-mr="word">📝 ${t('mrWord')}</button><button class="btn" data-mr="print">🖨 ${t('mrPrint')}</button>
      <button class="btn primary" data-mr="xlsx">📊 ${t('mrExcel')}</button></div></div>`;
  o.classList.remove('hidden');
  paintMonthPreview();
  setTimeout(() => $('#mrMonth').focus(), 30);
}
function paintMonthPreview() {
  const ym = $('#mrMonth')?.value; if (!ym) return;
  const d = monthData(ym);
  const k = (l, v, c = '') => `<div class="mr-k"><span>${l}</span><b${c ? ` style="color:var(--${c})"` : ''}>${v ?? '—'}</b></div>`;
  $('#mrPrev').innerHTML = d.reps.length || d.closed.length ? `<div class="mr-kpis">${k(t('mrSent'), d.reps.length, 'sent')}${k(t('mrClosed'), d.closed.length, 'done')}
    ${k(t('mrGot'), `${d.got}/${d.sheets}`)}${k(t('mrLateNow'), d.lateNow.length, 'late')}${k(t('mrAvg'), d.avg)}</div>
    ${d.svc.filter(e => e.avg != null).length ? `<div class="muted small">${t('mrSlow')}: ${d.svc.filter(e => e.avg != null).slice(0, 3).map(e => `<b>${esc(e.name)}</b> ${e.avg}`).join(' · ')}</div>` : ''}`
    : `<div class="muted">${t('mrNone')}</div>`;
}

/* ================= Доска: перетаскивание рапорта между колонками ================= */
const _reportsBoard = reportsBoard;
reportsBoard = function (list) {
  const ids = ['open', 'late', 'noord', 'closed'];
  let i = 0;
  return _reportsBoard(list)
    .replace(/<div class="bd-col"/g, () => `<div class="bd-col" data-col="${ids[i++]}"`)
    .replace(/<div class="bd-card"/g, '<div class="bd-card" draggable="true"');
};
const colOf = r => !r.complete ? (r.overdue ? 'late' : 'open') : r.has_order ? 'closed' : 'noord';
let bdDrag = null;
document.addEventListener('dragstart', e => {
  const card = e.target.closest?.('.bd-card[draggable]'); if (!card) return;
  bdDrag = +card.dataset.open;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', String(bdDrag));
  card.classList.add('dragging');
});
document.addEventListener('dragend', () => { bdDrag = null; $$('.bd-card.dragging, .bd-col.drop-on').forEach(x => x.classList.remove('dragging', 'drop-on')); });
document.addEventListener('dragover', e => {
  if (bdDrag == null) return;
  const col = e.target.closest('.bd-col[data-col]'); if (!col) return;
  e.preventDefault();
  $$('.bd-col.drop-on').forEach(x => x !== col && x.classList.remove('drop-on'));
  col.classList.add('drop-on');
});
document.addEventListener('drop', async e => {
  if (bdDrag == null) return;
  const col = e.target.closest('.bd-col[data-col]'); if (!col) return;
  e.preventDefault();
  const r = findReport(bdDrag), to = col.dataset.col; bdDrag = null;
  $$('.bd-col.drop-on').forEach(x => x.classList.remove('drop-on'));
  if (!r || to === colOf(r)) return;
  if (to === 'late') return toast(t('bdNoLate'));
  if (to === 'open') return toast(t('bdBack'));
  if (!r.complete) {
    toast(t('bdDropSheets'));
    const res = await mx('attach_sheets', { reportId: r.id });
    if (!res?.picked) return;
    setState(res.state);
    if (res.done.length) toast(t('bdDone', esc(res.done.join(', '))), 'good');
    if (res.left.length) { toast(t('bdLeft', esc(res.left.join(', '))), 'bad'); openDetail(r.id); }
    // в «Закрытые» — сразу и наказ, если ведомости теперь все
    if (to === 'closed' && findReport(r.id)?.complete && !findReport(r.id).has_order) setState(await call('pick_files', 'order', r.id));
    return;
  }
  if (to === 'closed' && !r.has_order) setState(await call('pick_files', 'order', r.id));
  else if (to === 'noord') toast(t('bdBack'));
});

/* ================= Главная: свой порядок карточек и скрытие ================= */
const homeOrder = () => { try { return JSON.parse(localStorage.getItem('home_order') || '[]'); } catch { return []; } };
const homeHidden = () => { try { return new Set(JSON.parse(localStorage.getItem('home_hidden') || '[]')); } catch { return new Set(); } };
const secOf = el => el.dataset.sec || el.querySelector('[data-sec]')?.dataset.sec || '';
function applyHomeLayout() {
  const box = $('#homeBody'); if (!box) return;
  const hidden = homeHidden(), editing = box.classList.contains('h-edit');
  $$('[data-sec]', box).forEach(card => {
    const off = hidden.has(card.dataset.sec);
    card.classList.toggle('sec-off', off);
    if (editing && !$('.h-edit-bar', card)) ($('.h-title', card) || card).insertAdjacentHTML('beforeend',
      `<div class="h-edit-bar"><span class="h-grip" title="${esc(t('hCustomHint'))}">⠿</span>
        <button class="icon-btn" data-sec-eye="${card.dataset.sec}" title="${esc(off ? t('hShow') : t('hHide'))}">${off ? '🙈' : '👁'}</button></div>`);
    if (editing) card.setAttribute('draggable', 'true'); else card.removeAttribute('draggable');
  });
  const grid = $('.h-even', box); if (!grid) return;
  const order = homeOrder();
  const kids = [...grid.children];
  kids.forEach((el, i) => { const k = order.indexOf(secOf(el)); el.style.order = k < 0 ? 100 + i : k; });
  // ровные пары: нечётное число видимых — последняя на всю ширину
  kids.forEach(el => el.classList.remove('span2'));
  const vis = kids.filter(el => {
    if (el.classList.contains('h-wrap') && !el.children.length) return false;
    return editing || !hidden.has(secOf(el));
  }).sort((a, b) => a.style.order - b.style.order);
  kids.forEach(el => el.classList.toggle('sec-gone', !editing && hidden.has(secOf(el))));
  if (vis.length % 2) vis[vis.length - 1].classList.add('span2');
}
const _renderHome = renderHome;
renderHome = function () {
  _renderHome();
  const top = $('#homeBody .h-top');
  top?.querySelector('[data-fold-all]')?.insertAdjacentHTML('beforebegin',
    `<button class="btn ghost" data-mx="month">📅 ${t('mrBtn')}</button>
     ${ui.homeEdit ? `<button class="btn ghost" data-mx="h-reset">${t('hReset')}</button>` : ''}
     <button class="btn ${ui.homeEdit ? 'primary' : 'ghost'}" data-mx="h-custom">${ui.homeEdit ? '✓ ' + t('hCustomDone') : '⚙ ' + t('hCustomize')}</button>`);
  $('#homeBody').classList.toggle('h-edit', !!ui.homeEdit);
  if (ui.homeEdit) top?.insertAdjacentHTML('afterend', `<div class="h-edit-hint muted small">${t('hCustomHint')}</div>`);
  applyHomeLayout();
};
function toggleHomeEdit() { ui.homeEdit = !ui.homeEdit; renderHome(); }
document.addEventListener('click', e => {
  const eye = e.target.closest('[data-sec-eye]'); if (!eye) return;
  e.stopPropagation();
  const h = homeHidden(), k = eye.dataset.secEye;
  h.has(k) ? h.delete(k) : h.add(k);
  localStorage.setItem('home_hidden', JSON.stringify([...h]));
  renderHome();
}, true);
let secDrag = null;
document.addEventListener('dragstart', e => {
  const card = e.target.closest?.('#homeBody.h-edit [data-sec]'); if (!card) return;
  const gridKid = card.closest('.h-even > *');
  if (!gridKid) { e.preventDefault(); return; }   // верхние карточки (на всю ширину) остаются на месте
  secDrag = secOf(gridKid);
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', secDrag);
  gridKid.classList.add('dragging');
});
document.addEventListener('dragover', e => {
  if (!secDrag) return;
  const kid = e.target.closest('#homeBody .h-even > *'); if (!kid) return;
  e.preventDefault();
  $$('.h-even > .drop-on').forEach(x => x !== kid && x.classList.remove('drop-on'));
  if (secOf(kid) !== secDrag) kid.classList.add('drop-on');
});
document.addEventListener('drop', e => {
  if (!secDrag) return;
  const kid = e.target.closest('#homeBody .h-even > *'); if (!kid) return;
  e.preventDefault();
  const grid = kid.parentElement;
  const cur = [...grid.children].sort((a, b) => a.style.order - b.style.order).map(secOf).filter(Boolean);
  const from = cur.indexOf(secDrag), to = cur.indexOf(secOf(kid));
  if (from >= 0 && to >= 0 && from !== to) { cur.splice(to, 0, cur.splice(from, 1)[0]); localStorage.setItem('home_order', JSON.stringify(cur)); }
  secDrag = null;
  applyHomeLayout();
});
document.addEventListener('dragend', () => { secDrag = null; $$('.h-even > .dragging, .h-even > .drop-on').forEach(x => x.classList.remove('dragging', 'drop-on')); });

/* ================= Компактный режим ================= */
function syncCompact() { document.body.classList.toggle('compact', S?.settings?.compact === '1'); }
async function setCompact(on) {
  setState(await call('save_settings', { compact: on ? '1' : '0' }));
  toast(t('settingsSaved'), 'good');
}
const _setState = setState;
setState = function (st) { _setState(st); syncCompact(); };

/* ================= Календарь: подсказка при наведении на день ================= */
function dayTipHtml(day, item) {
  const wait = [], got = [];
  for (const r of S.reports) for (const s of r.services) {
    if (pending(s)) { if (dueDate(r, s) === day) wait.push({ r, s }); }
    else if (s.received_date === day) got.push({ r, s });
  }
  const row = ({ r, s }) => `<div class="dt-row"><b>${esc(s.name)}</b><span>${esc(reportName(r))}</span>${s.overdue ? `<i class="late-t">${t('dtLate')}</i>` : ''}</div>`;
  // то, на что наведена мышь (блок рапорта, плашка), — раньше это была отдельная чёрная подсказка Windows
  let h = `<div class="dt-head">${ru(day)}</div>${item ? `<div class="dt-item">${esc(item).replace(/\n/g, '<br>')}</div>` : ''}`;
  h += wait.length ? `<div class="dt-sec">⏳ ${t('dtWait')} · ${wait.length}</div>${wait.slice(0, 8).map(row).join('')}${wait.length > 8 ? `<div class="muted small">${t('more', wait.length - 8)}</div>` : ''}`
    : `<div class="muted small">${t('dtNone')}</div>`;
  if (got.length) h += `<div class="dt-sec">↙ ${t('dtGot')} · ${got.length}</div>${got.slice(0, 6).map(row).join('')}${got.length > 6 ? `<div class="muted small">${t('more', got.length - 6)}</div>` : ''}`;
  return h;
}
// системные подсказки (title) в календаре убираем: их текст показываем в нашей подсказке
const _renderCalendar = renderCalendar;
renderCalendar = function () {
  _renderCalendar();
  $$('#calGrid [title]').forEach(el => { el.dataset.tip = el.title; el.removeAttribute('title'); });
};
let tipTimer = null, tipKey = null;
function hideDayTip() { clearTimeout(tipTimer); tipKey = null; $('#dayTip')?.classList.remove('show'); }
function placeDayTip(cell, day, item) {
  let tip = $('#dayTip');
  if (!tip) { tip = document.createElement('div'); tip.id = 'dayTip'; tip.className = 'day-tip glass'; document.body.appendChild(tip); }
  tip.innerHTML = dayTipHtml(day, item);
  const rc = cell.getBoundingClientRect();
  tip.classList.add('show');
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = rc.right + 8, y = rc.top;
  if (x + w > innerWidth - 8) x = rc.left - w - 8;
  if (x < 8) {
    // узкое окно: сбоку места нет — под ячейкой (или над ней), не закрывая сам день
    x = Math.min(Math.max(8, rc.left), innerWidth - w - 8);
    y = rc.bottom + 8 + h <= innerHeight - 8 ? rc.bottom + 8 : rc.top - h - 8;
  }
  if (y + h > innerHeight - 8) y = innerHeight - h - 8;
  tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
}
document.addEventListener('mouseover', e => {
  const cell = e.target.closest?.('#calGrid [data-date]');
  if (!cell) { if (!e.target.closest?.('#dayTip')) hideDayTip(); return; }
  const day = cell.dataset.date, item = e.target.closest('[data-tip]')?.dataset.tip || '';
  const key = day + '|' + item;
  if (key === tipKey) return;
  const shown = $('#dayTip')?.classList.contains('show') && tipKey?.startsWith(day + '|');
  clearTimeout(tipTimer); tipKey = key;
  // в пределах того же дня — сразу, без задержки
  if (shown) return placeDayTip(cell, day, item);
  $('#dayTip')?.classList.remove('show');
  tipTimer = setTimeout(() => placeDayTip(cell, day, item), 450);
});
document.addEventListener('mousedown', hideDayTip, true);
document.addEventListener('dragstart', hideDayTip, true);

/* ================= Быстрые команды (Ctrl+K): шаблоны, отчёт, копия, сканы, компактный режим ================= */
const _cmdItems = cmdItems;
cmdItems = function (q) {
  const out = _cmdItems(q);
  const ql = q.trim().toLowerCase();
  const re = ql && new RegExp('(^|[\\s:·(«/№_.-])' + ql.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const has = txt => !ql || re.test(txt);
  const more = [];
  const add = (icon, label, run, hint = '') => { if (has(label + ' ' + hint)) more.push({ kind: 'cmdAct', icon, label, run, hint }); };
  for (const tp of tplList()) add('📑', `${t('cmdTpl')}: ${tp.name}`, () => { ui.pendingTpl = tp.name; openEditor(null, null); }, tp.services.join(', '));
  add('📅', t('mrTitle'), () => openMonthReport());
  add('💾', t('cmdBackup'), () => backupRun(true));
  add('🗂', t('cmdScan'), () => watchRun(false, true));
  add('▤', t('cmdCompact'), () => setCompact(S.settings.compact !== '1'), S.settings.compact === '1' ? '✓' : '');
  let at = out.map(x => x.kind).lastIndexOf('cmdAct');
  if (at < 0) at = out.findIndex(x => x.kind === 'cmdTheme') - 1;
  out.splice(at + 1, 0, ...more);
  return out;
};
