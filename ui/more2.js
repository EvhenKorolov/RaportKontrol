'use strict';
/* Удобство и вид: файлы прямо на рапорт в календаре и на доске, быстрые кнопки при наведении,
   отмена по Ctrl+Z, фильтр календаря по службе, подсказки в поиске, «живые» числа месяца,
   единые линейные значки вместо эмодзи. Подключается после more.js. */

Object.assign(I18N.ru, {
  qaRemind: 'Напомнить службам (текст в буфер)', qaFile: 'Прикрепить файлы ведомостей', qaOpen: 'Открыть карточку', qaNothing: 'Все ведомости уже получены',
  dropSheets: 'Перетащите сюда сканы ведомостей — разложатся по службам',
  undoNone: 'Нечего отменять', undoDone: a => `Отменено: ${a}`, undoHint: 'Ctrl+Z — отменить',
  uRecv: 'отметка получения', uSent: 'перенос даты', uOrder: 'дата наказа', uDue: 'срок службы', uNote: 'примечание', uFiles: 'прикреплённые файлы',
  uBulk: 'отметка получения', uDel: 'удаление',
  cfAll: 'Все службы', cfLbl: 'Показать только', cfDue: 'срок', cfGot: 'получено',
  sgSvc: a => `Рапорты службы ${a}`, sgLate: 'Просроченные', sgOpen: 'В работе', sgNoOrder: 'Без наказа', sgDone: 'Выполненные',
  sgMonth: a => `Календарь: ${a}`, sgTag: a => `Метка #${a}`, sgCmd: 'Все команды (Ctrl+K)', sgTitle: 'Подсказки',
});
Object.assign(I18N.uk, {
  qaRemind: 'Нагадати службам (текст у буфер)', qaFile: 'Прикріпити файли відомостей', qaOpen: 'Відкрити картку', qaNothing: 'Усі відомості вже отримано',
  dropSheets: 'Перетягніть сюди скани відомостей — розкладуться по службах',
  undoNone: 'Нічого скасовувати', undoDone: a => `Скасовано: ${a}`, undoHint: 'Ctrl+Z — скасувати',
  uRecv: 'відмітку отримання', uSent: 'перенесення дати', uOrder: 'дату наказу', uDue: 'строк служби', uNote: 'примітку', uFiles: 'прикріплені файли',
  uBulk: 'відмітку отримання', uDel: 'видалення',
  cfAll: 'Усі служби', cfLbl: 'Показати тільки', cfDue: 'строк', cfGot: 'отримано',
  sgSvc: a => `Рапорти служби ${a}`, sgLate: 'Прострочені', sgOpen: 'В роботі', sgNoOrder: 'Без наказу', sgDone: 'Виконані',
  sgMonth: a => `Календар: ${a}`, sgTag: a => `Мітка #${a}`, sgCmd: 'Усі команди (Ctrl+K)', sgTitle: 'Підказки',
});

/* ================= Линейные значки ================= */
const ICONS = {
  remind: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h4"/>',
  clip: '<path d="M20 11.5 12.4 19a5 5 0 0 1-7.1-7.1l7.8-7.8a3.3 3.3 0 0 1 4.7 4.7l-7.8 7.8a1.7 1.7 0 0 1-2.4-2.4L15 6.8"/>',
  order: '<path d="M12 4v16M7 20h10M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0L5 8M19 8l-2.5 6a3 3 0 0 0 5 0L19 8"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  print: '<path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  warn: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/><path d="M12 8v4l3 2"/>',
  phone: '<path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.3-1.6-1.3-2.8 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M4.2 6.5l2.6 1.5M17.2 16l2.6 1.5M4.2 17.5l2.6-1.5M17.2 8l2.6-1.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.5 7.4A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9"/>',
  file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
  box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const svgIc = (k, cls = 'lic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
// эмодзи в начале надписи → значок
const EMOJI_IC = { '📋': 'remind', '📎': 'clip', '⚖': 'order', '🗂': 'folder', '🗀': 'box', '📁': 'folder', '📅': 'cal', '🖨': 'print', '📊': 'chart',
  '📈': 'chart', '📝': 'doc', '📄': 'file', '💾': 'save', '🛟': 'shield', '⚠': 'warn', '⏳': 'clock', '⏱': 'clock', '🔔': 'bell', '💡': 'bulb', '🕓': 'history',
  '☎': 'phone', '+': 'plus', '✎': 'edit', '🗑': 'trash', '🎨': 'palette', '⇪': 'upload', '⌨': 'keyboard', '⚙': 'gear', '👁': 'eye', '🙈': 'eyeOff', '📦': 'box' };
const EMOJI_RE = new RegExp('^\\s*(' + Object.keys(EMOJI_IC).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?\\s*');
function iconize(root = document) {
  const sel = '.btn, .icon-btn, h2, h3, .h-title-t, .section-title, summary, .dash-card-t, .remind-btn, .link-btn, .tool-box h3';
  const all = root.matches?.(sel) ? [root, ...root.querySelectorAll(sel)] : root.querySelectorAll(sel);
  for (const el of all) {
    const n = [...el.childNodes].find(x => x.nodeType === 3 ? x.textContent.trim() : true);
    if (!n || n.nodeType !== 3) continue;
    const m = EMOJI_RE.exec(n.textContent);
    if (!m) continue;
    n.textContent = n.textContent.slice(m[0].length);
    if (!n.textContent && el.classList.contains('icon-btn')) el.classList.add('ic-only');
    n.before(document.createRange().createContextualFragment(svgIc(EMOJI_IC[m[1]])));
  }
}
// только добавленное: полный обход окна на каждое изменение заметен на большой базе
const icoAdded = new Set();
new MutationObserver(list => {
  for (const m of list) for (const n of m.addedNodes) icoAdded.add(n.nodeType === 1 ? n : n.parentNode);
  if (icoAdded.q || !icoAdded.size) return;
  icoAdded.q = true;
  requestAnimationFrame(() => {
    icoAdded.q = false; const els = [...icoAdded]; icoAdded.clear();
    for (const el of els) if (el?.isConnected && !el.closest('svg')) iconize(el);
  });
}).observe(document.body, { childList: true, subtree: true });

/* ================= Отмена по Ctrl+Z ================= */
const undoStack = [];
let undoing = false;
function svcById(id) { for (const r of S.reports) for (const s of r.services) if (s.id === id) return { r, s }; return null; }
function fileSnap(reportId) {
  const r = findReport(reportId); if (!r) return null;
  return { ids: new Set([...r.files, ...r.order_files, ...r.services.flatMap(s => s.files)].map(f => f.id)),
    recv: new Map(r.services.map(s => [s.id, s.received_date])), order: r.order_date };
}
/** Что вернуть, если отменить: снимок до действия. */
function undoPlan(name, args) {
  const [a, b] = args;
  if (name === 'set_received') { const x = svcById(a); return x && { label: 'uRecv', run: () => call('set_received', a, x.s.received_date) }; }
  if (name === 'set_sent_date') { const r = findReport(a); return r && { label: 'uSent', run: () => call('set_sent_date', a, r.sent_date) }; }
  if (name === 'set_order_date') { const r = findReport(a); return r && { label: 'uOrder', run: () => call('set_order_date', a, r.order_date) }; }
  if (name === 'set_service_note') { const x = svcById(a); return x && { label: 'uNote', run: () => call('set_service_note', a, x.s.note || '') }; }
  if (name === 'set_service_due') { const x = svcById(a); return x && { label: 'uDue', run: () => call('set_service_due', a, x.s.due_date || null, x.s.due_reason || '') }; }
  if (name === 'bulk_received') {
    const ids = a.flatMap(id => (findReport(id)?.services || []).filter(s => !s.received_date).map(s => s.id));
    return { label: 'uBulk', run: async () => { let st; for (const id of ids) st = await call('set_received', id, null); return st; } };
  }
  if (name === 'delete_report') return { label: 'uDel', run: async () => { await undoDelete(String(a)); } };
  if (name === 'bulk_delete') return { label: 'uDel', run: async () => { await undoDelete(a.join(',')); } };
  if (name === 'attach_paths' || name === 'pick_files') {
    const rid = a === 'service' ? svcById(b)?.r.id : b;
    const snap = rid && fileSnap(rid);
    return snap && filesUndo(rid, snap);
  }
  return null;
}
/** Отмена прикрепления: убрать новые файлы (в корзину) и вернуть прежние даты. */
function filesUndo(rid, snap) {
  return { label: 'uFiles', rid, snap, run: async () => {
    const r = findReport(rid); if (!r) return;
    let st;
    for (const f of [...r.files, ...r.order_files, ...r.services.flatMap(s => s.files)]) if (!snap.ids.has(f.id)) st = await call('remove_file', f.id);
    for (const s of findReport(rid)?.services || []) if (snap.recv.has(s.id) && snap.recv.get(s.id) !== s.received_date) st = await call('set_received', s.id, snap.recv.get(s.id));
    const now = findReport(rid);
    if (now && now.order_date !== snap.order) st = await call('set_order_date', rid, snap.order);
    return st;
  } };
}
const _call = call;
call = async function (name, ...args) {
  const plan = !undoing && undoPlan(name, args);
  const res = await _call(name, ...args);
  if (plan) { undoStack.push(plan); if (undoStack.length > 30) undoStack.shift(); }
  return res;
};
// прикрепление через доску (attach_sheets) идёт мимо call — снимок делаем сами
const _mx = mx;
mx = async function (cmd, args = {}) {
  const snap = cmd === 'attach_sheets' && fileSnap(args.reportId);
  const res = await _mx(cmd, args);
  if (snap && res?.done?.length) undoStack.push(filesUndo(args.reportId, snap));
  return res;
};
async function undoLast() {
  const p = undoStack.pop();
  if (!p) return toast(t('undoNone'));
  undoing = true;
  try {
    const st = await p.run();
    if (st && st.reports) setState(st); else setState(await _call('get_state'));
    toast(t('undoDone', t(p.label)), 'good');
  } catch { /* сообщение об ошибке уже показано */ }
  finally { undoing = false; }
}
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.code !== 'KeyZ') return;
  const el = document.activeElement;
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;   // в полях — обычная отмена ввода
  e.preventDefault();
  undoLast();
});

/* ================= Быстрые кнопки и приём файлов на рапорт ================= */
// в календаре подпись — в общей подсказке дня (data-tip), на доске — обычная
const qaHtml = (id, cal = false) => {
  const tip = k => `${cal ? 'data-tip' : 'title'}="${esc(t(k))}" aria-label="${esc(t(k))}"`;
  return `<span class="qa"><button class="qa-b" data-qa-remind="${id}" ${tip('qaRemind')}>${svgIc('remind')}</button>
    <button class="qa-b" data-qa-file="${id}" ${tip('qaFile')}>${svgIc('clip')}</button></span>`;
};
function decorateCalendar() {
  // блоки рапортов (дни с несколькими рапортами)
  for (const b of $$('#calGrid .rblock[data-rb]')) {
    b.dataset.dropSheets = ''; b.dataset.kind = 'sheets'; b.dataset.id = b.dataset.rb;
    if (!$('.qa', b)) $('.rb-top', b)?.insertAdjacentHTML('beforeend', qaHtml(b.dataset.rb, true));
  }
  // день с одним рапортом: вся ячейка принимает файлы этого рапорта
  for (const cell of $$('#calGrid .day[data-date]:not(.multi)')) {
    const chips = $$('.chip[data-drag]', cell);
    if (chips.length !== 1) continue;
    const id = chips[0].dataset.drag;
    cell.dataset.dropSheets = ''; cell.dataset.kind = 'sheets'; cell.dataset.id = id;
    if (!$('.qa', cell)) $('.dhead', cell)?.insertAdjacentHTML('beforeend', qaHtml(id, true));
  }
}
const _renderCalendar2 = renderCalendar;
renderCalendar = function () { _renderCalendar2(); decorateCalendar(); applySvcFilter(); liveMonthNumbers(); };
const _reportsBoard2 = reportsBoard;
reportsBoard = function (list) {
  return _reportsBoard2(list).replace(/<div class="bd-card" draggable="true" data-open="(\d+)"([^>]*)>/g,
    (m, id, rest) => `<div class="bd-card" draggable="true" data-open="${id}" data-drop-sheets data-kind="sheets" data-id="${id}"${rest}>${qaHtml(id)}`);
};
document.addEventListener('click', async e => {
  const rm = e.target.closest('[data-qa-remind]'), fl = e.target.closest('[data-qa-file]');
  if (!rm && !fl) return;
  e.stopPropagation(); e.preventDefault();
  const r = findReport(+(rm || fl).dataset[rm ? 'qaRemind' : 'qaFile']); if (!r) return;
  const items = r.services.filter(pending).map(s => ({ r, s }));
  if (!items.length) return toast(t('qaNothing'));
  if (rm) return remindAndLog(items);
  const res = await mx('attach_sheets', { reportId: r.id });
  if (!res?.picked) return;
  setState(res.state);
  if (res.left.length) toast(t('bdLeft', esc(res.left.join(', '))), 'bad');
  else if (res.done.length) toast(t('bdDone', esc(res.done.join(', '))), 'good');
}, true);

/* ================= Фильтр календаря по службе ================= */
function svcNames() {
  const m = new Map();
  for (const r of S.reports) for (const s of r.services) { const k = s.name.trim().toUpperCase(); m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function renderSvcFilter() {
  const lg = $('.legend'); if (!lg) return;
  let sel = $('#calSvc');
  if (!sel) {
    lg.insertAdjacentHTML('afterbegin', `<label class="cal-svc" title="${esc(t('cfLbl'))}">${svgIc('eye')}<select id="calSvc"></select></label>`);
    sel = $('#calSvc');
    sel.addEventListener('change', () => { ui.calSvc = sel.value; renderCalendar(); });
  }
  const cur = ui.calSvc || '';
  sel.innerHTML = `<option value="">${esc(t('cfAll'))}</option>` + svcNames().map(n => `<option value="${esc(n)}" ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('');
  sel.closest('.cal-svc').classList.toggle('on', !!cur);
}
function applySvcFilter() {
  renderSvcFilter();
  const k = ui.calSvc, grid = $('#calGrid');
  grid.classList.toggle('svc-filter', !!k);
  if (!k) return;
  const due = new Map(), got = new Map(), sent = new Set();
  for (const r of S.reports) for (const s of r.services) {
    if (s.name.trim().toUpperCase() !== k) continue;
    sent.add(r.id);
    if (pending(s)) { const d = dueDate(r, s); if (d) due.set(d, (due.get(d) || 0) + 1); }
    else if (s.received_date) got.set(s.received_date, (got.get(s.received_date) || 0) + 1);
  }
  for (const cell of $$('[data-date]', grid)) {
    const d = cell.dataset.date;
    const marks = [due.get(d) && `<span class="cf-due">${svgIc('clock')}${due.get(d)}</span>`, got.get(d) && `<span class="cf-got">↙${got.get(d)}</span>`].filter(Boolean).join('');
    const has = !!marks || $$('[data-rb], [data-drag]', cell).some(x => sent.has(+(x.dataset.rb || x.dataset.drag)));
    cell.classList.toggle('cf-hit', has);
    cell.classList.toggle('cf-dim', !has);
    $('.cf-marks', cell)?.remove();
    if (marks) cell.insertAdjacentHTML('beforeend', `<div class="cf-marks">${marks}</div>`);
    // блоки других рапортов в этом дне приглушаем
    for (const x of $$('[data-rb], .chip[data-drag]', cell)) x.classList.toggle('cf-off', !sent.has(+(x.dataset.rb || x.dataset.drag)));
  }
}

/* ================= «Живые» числа итогов месяца ================= */
let lastMonthKey = '';
function liveMonthNumbers() {
  const key = ui.month ? `${ui.month.getFullYear()}-${ui.month.getMonth()}` : '';
  if (key === lastMonthKey) return;
  lastMonthKey = key;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const b of $$('#dayPanel .ml-kpis b')) {
    const to = +b.textContent; if (!to) continue;
    const t0 = performance.now(), dur = 600;
    const step = now => { const p = Math.min(1, (now - t0) / dur); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    b.textContent = '0'; requestAnimationFrame(step);
  }
}

/* ================= Подсказки в поиске ================= */
function suggestions(text) {
  const x = text.trim().toLowerCase(); if (!x) return [];
  const out = [];
  const starts = s => s.toLowerCase().split(/[\s_.-]+/).some(w => w.startsWith(x)) || s.toLowerCase().startsWith(x);
  for (const n of svcNames()) if (starts(n)) out.push({ ic: 'folder', label: t('sgSvc', n), act: `svc:${n}` });
  for (const [k, lbl] of [['late', 'sgLate'], ['open', 'sgOpen'], ['noorder', 'sgNoOrder'], ['done', 'sgDone']]) if (starts(t(lbl))) out.push({ ic: 'chart', label: t(lbl), act: `filter:${k}` });
  t('months').forEach((m, i) => { if (starts(m) || starts(t('monthsGen')[i])) out.push({ ic: 'cal', label: t('sgMonth', m), act: `month:${i}` }); });
  for (const tg of (typeof allTags === 'function' ? allTags() : [])) if (starts(tg.name)) out.push({ ic: 'doc', label: t('sgTag', tg.name), act: `tag:${tg.name}` });
  return out.slice(0, 6);
}
const _renderSearchDrop = renderSearchDrop;
renderSearchDrop = function () {
  _renderSearchDrop();
  const box = $('#searchDrop'), inp = $('#search');
  if (document.activeElement !== inp) return;
  const sg = suggestions(inp.value);
  if (!sg.length) return;
  const html = `<div class="sd-sugg"><div class="sd-sugg-t">${t('sgTitle')}</div>${sg.map(s => `<button class="sd-sg" data-sg="${esc(s.act)}">${svgIc(s.ic)}<span>${esc(s.label)}</span></button>`).join('')}</div>`;
  if (box.classList.contains('hidden')) { box.innerHTML = html; box.classList.remove('hidden'); }
  else box.insertAdjacentHTML('afterbegin', html);
};
document.addEventListener('mousedown', async e => {
  const b = e.target.closest('[data-sg]'); if (!b) return;
  e.preventDefault();
  const [kind, val] = [b.dataset.sg.slice(0, b.dataset.sg.indexOf(':')), b.dataset.sg.slice(b.dataset.sg.indexOf(':') + 1)];
  const inp = $('#search');
  const setQ = v => { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
  if (kind === 'svc') { setQ(val); ui.reportGroup = 'svc'; go('reports'); }
  if (kind === 'filter') { setQ(''); ui.filter = val; go('reports'); }
  if (kind === 'month') { setQ(''); const y = parse(S.today).getFullYear(); ui.month = new Date(+val > parse(S.today).getMonth() ? y - 1 : y, +val, 1); go('calendar'); }
  if (kind === 'tag') { setQ(''); document.querySelector(`[data-tag="${CSS.escape(val)}"]`)?.click(); }
  inp.blur();
  $('#searchDrop').classList.add('hidden');
});
$('#search')?.addEventListener('focus', () => renderSearchDrop());
$('#search')?.addEventListener('input', () => setTimeout(renderSearchDrop, 0));

/* ================= Перетаскивание мышью вместо HTML5 ================= */
/* В окне программы Tauri забирает себе HTML5 drag-and-drop (ради файлов из Проводника),
   поэтому карточки доски и блоки «Главной» таскаем указателем, а обработчикам
   отдаём привычные события dragstart / dragover / drop / dragend. */
document.addEventListener('dragstart', e => {
  if (e.isTrusted && e.target.closest?.('[draggable="true"]')) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
let pd = null, pdClickBlock = false;
const pdFire = (type, el, e, dt) => {
  const ev = new DragEvent(type, { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, dataTransfer: dt });
  el.dispatchEvent(ev);
  return ev;
};
document.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('button, input, select, textarea, a, label, .qa')) return;
  const src = e.target.closest('[draggable="true"]');
  if (src) pd = { src, x: e.clientX, y: e.clientY, on: false, dt: null, ghost: null };
});
const pdStop = () => {
  if (!pd) return;
  pd.ghost?.remove(); document.body.classList.remove('pdragging');
  pd = null;
};
window.addEventListener('pointermove', e => {
  if (!pd) return;
  if (!pd.on) {
    if (Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < 7) return;
    pd.on = true; pd.dt = new DataTransfer();
    if (pdFire('dragstart', pd.src, e, pd.dt).defaultPrevented) { pd = null; return; }
    const r = pd.src.getBoundingClientRect();
    pd.dx = e.clientX - r.left; pd.dy = e.clientY - r.top;
    pd.ghost = pd.src.cloneNode(true);
    pd.ghost.classList.add('pd-ghost'); pd.ghost.classList.remove('dragging');
    pd.ghost.style.width = r.width + 'px'; pd.ghost.style.height = Math.min(r.height, 260) + 'px';
    document.body.appendChild(pd.ghost); document.body.classList.add('pdragging');
    getSelection()?.removeAllRanges();
  }
  pd.ghost.style.transform = `translate(${e.clientX - pd.dx}px, ${e.clientY - pd.dy}px) rotate(1.5deg)`;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (el) pdFire('dragover', el, e, pd.dt);
});
window.addEventListener('pointerup', e => {
  if (!pd) return;
  const p = pd;
  if (!p.on) { pd = null; return; }
  p.ghost.remove(); document.body.classList.remove('pdragging');
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (el) pdFire('drop', el, e, p.dt);
  pdFire('dragend', p.src, e, p.dt);
  pd = null;
  pdClickBlock = true; setTimeout(() => { pdClickBlock = false; }, 80);
});
window.addEventListener('pointercancel', () => { if (pd?.on) pdFire('dragend', pd.src, {}, pd.dt); pdStop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pd?.on) { pdFire('dragend', pd.src, {}, pd.dt); pdStop(); } });
// после перетаскивания карточка не должна ещё и открыться по клику
document.addEventListener('click', e => { if (pdClickBlock) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ================= Кнопки карточки рапорта: стеклянные капсулы ================= */
Object.assign(I18N.ru, { pClose: 'Закрыть' }); Object.assign(I18N.uk, { pClose: 'Закрити' });
function pillify() {
  const tl = $('#detail .d-head .tools'); if (!tl || tl.dataset.pill) return;
  const e = $('[data-edit]', tl), d = $('[data-del]', tl), c = $('[data-close]', tl);
  if (!e || !d || !c) return;
  tl.dataset.pill = '1';
  for (const [b, ic, lbl] of [[e, 'edit', t('edit')], [d, 'trash', t('del')], [c, 'close', t('pClose')]]) {
    b.innerHTML = svgIc(ic); b.title = lbl; b.setAttribute('aria-label', lbl);
  }
  const rest = [...tl.children].filter(x => x !== e && x !== d && x !== c);
  const g1 = document.createElement('div'); g1.className = 'act-pill'; g1.append(...rest, e, d);
  const g2 = document.createElement('div'); g2.className = 'act-pill'; g2.append(c);
  tl.classList.add('act-pills'); tl.append(g1, g2);
}
new MutationObserver(() => pillify()).observe(document.body, { childList: true, subtree: true });

/* ================= Статус рапорта — капсула рядом с названием ================= */
function statusPill() {
  const b = $('#detail .d-head > .badge'), h = $('#detail .d-head h2');
  if (!b || !h) return;
  b.classList.add('st-pill');
  const row = document.createElement('div'); row.className = 'd-title-row';
  h.replaceWith(row); row.append(h, b);
}
new MutationObserver(() => statusPill()).observe(document.body, { childList: true, subtree: true });

/* статус «выполнено» — точка у капсулы уже есть, галочка в тексте лишняя */
I18N.ru.stBadgeDone = 'Выполнено'; I18N.uk.stBadgeDone = 'Виконано';
