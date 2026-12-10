'use strict';
/* Единые выпадающие списки из матового стекла вместо системных:
   — все <select> в программе (фильтр служб в календаре, «Отчёты», импорт из Excel и любые новые);
   — подсказки к полям с list="…" (службы в редакторе рапорта).
   Сам <select> остаётся на месте (его значение, события и стили работают как раньше),
   у него только отключается системный список. */

Object.assign(I18N.ru, { glFind: 'Поиск…', glNone: 'Ничего не найдено' });
Object.assign(I18N.uk, { glFind: 'Пошук…', glNone: 'Нічого не знайдено' });
Object.assign(I18N.en, { glFind: 'Search…', glNone: 'Nothing found' });

const GL = { pop: null, anchor: null, box: null, items: [], idx: -1, kind: '', onPick: null, closedAt: 0 };

function glPop() {
  if (GL.pop) return GL.pop;
  const p = document.createElement('div');
  p.className = 'gl-pop glass-pop hidden';
  p.setAttribute('role', 'listbox');
  p.innerHTML = '<div class="gl-search hidden"><input type="text" autocomplete="off" spellcheck="false"></div><div class="gl-list"></div>';
  document.body.appendChild(p);
  // mousedown не уводит фокус с поля ввода подсказок
  p.addEventListener('mousedown', e => { if (!e.target.closest('.gl-search')) e.preventDefault(); });
  p.addEventListener('click', e => {
    const it = e.target.closest('.gl-item'); if (!it || it.classList.contains('dis')) return;
    glChoose(+it.dataset.i);
  });
  p.addEventListener('mousemove', e => {
    const it = e.target.closest('.gl-item'); if (it && +it.dataset.i !== GL.idx) glHi(+it.dataset.i, false);
  });
  p.querySelector('.gl-search input').addEventListener('input', e => glFill(e.target.value));
  GL.pop = p;
  return p;
}

function glMark(text, q) {
  const s = esc(text);
  if (!q) return s;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  return i < 0 ? s : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}

/* items: [{ label, value, selected, disabled }] */
function glFill(q = '') {
  const p = glPop(), list = p.querySelector('.gl-list');
  const ql = q.trim().toLowerCase();
  GL.items = GL.all.filter(x => !ql || x.label.toLowerCase().includes(ql));
  list.innerHTML = GL.items.length
    ? GL.items.map((x, i) => `<div class="gl-item${x.selected ? ' sel' : ''}${x.disabled ? ' dis' : ''}" role="option" data-i="${i}" aria-selected="${!!x.selected}">
        <span class="gl-tick">${x.selected ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</span><span class="gl-txt">${glMark(x.label, ql)}</span></div>`).join('')
    : `<div class="gl-empty">${esc(t('glNone'))}</div>`;
  const sel = GL.items.findIndex(x => x.selected);
  glHi(GL.kind === 'select' ? Math.max(sel, 0) : (ql && GL.items.length ? 0 : -1), true);
}

function glHi(i, scroll) {
  GL.idx = i;
  const list = glPop().querySelector('.gl-list');
  list.querySelectorAll('.gl-item').forEach(el => el.classList.toggle('hi', +el.dataset.i === i));
  if (scroll && i >= 0) list.querySelector(`.gl-item[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
}

function glPlace() {
  const p = GL.pop, a = GL.box || GL.anchor; if (!p || !a) return;
  const r = a.getBoundingClientRect();
  p.style.minWidth = Math.max(r.width, 180) + 'px';
  p.style.maxWidth = Math.max(r.width, 360) + 'px';
  const h = p.offsetHeight, below = innerHeight - r.bottom - 10, up = below < Math.min(h, 220) && r.top > below;
  p.style.left = Math.min(Math.max(8, r.left), innerWidth - p.offsetWidth - 8) + 'px';
  p.style.top = (up ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  p.classList.toggle('up', up);
}

function glOpen(anchor, kind, items, onPick, q = '', box = null) {
  const p = glPop();
  GL.anchor = anchor; GL.box = box; GL.kind = kind; GL.all = items; GL.onPick = onPick;
  const search = p.querySelector('.gl-search');
  search.classList.toggle('hidden', !(kind === 'select' && items.length > 9));
  search.querySelector('input').value = '';
  search.querySelector('input').placeholder = t('glFind');
  p.classList.remove('hidden');
  glFill(q);
  glPlace();
  p.classList.remove('show'); void p.offsetWidth; p.classList.add('show');
  anchor.classList.add('gl-open');
  if (kind === 'select' && !search.classList.contains('hidden')) setTimeout(() => search.querySelector('input').focus(), 0);
}

function glClose() {
  if (!GL.pop || GL.pop.classList.contains('hidden')) return;
  GL.pop.classList.add('hidden');
  GL.anchor?.classList.remove('gl-open');
  if (GL.kind === 'select' && document.activeElement?.closest('.gl-pop')) GL.anchor?.focus();
  GL.anchor = null; GL.box = null; GL.closedAt = Date.now();
}
const glIsOpen = () => GL.pop && !GL.pop.classList.contains('hidden');

function glChoose(i) {
  const x = GL.items[i]; if (!x || x.disabled) return;
  const pick = GL.onPick;
  glClose();
  pick(x);
}

/* ---------- <select> ---------- */
function glSelectOpen(sel) {
  if (sel.disabled) return;
  const items = [...sel.options].map(o => ({ label: o.textContent.trim() || '—', value: o.value, selected: o.selected, disabled: o.disabled, o }));
  glOpen(sel, 'select', items, x => {
    if (sel.value === x.value) return;
    sel.value = x.value;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
document.addEventListener('mousedown', e => {
  const sel = e.target.closest?.('select:not([multiple]):not([size])');
  if (sel) {
    e.preventDefault();   // системный список не открываем
    if (glIsOpen() && GL.anchor === sel) glClose();
    else { sel.focus(); glSelectOpen(sel); }
    return;
  }
  if (glIsOpen() && !e.target.closest('.gl-pop') && e.target !== GL.anchor) glClose();
}, true);

/* ---------- подсказки к полям с list="…" ---------- */
function glListInputs(root = document) {
  root.querySelectorAll?.('input[list]').forEach(inp => {
    inp.dataset.glList = inp.getAttribute('list');
    inp.removeAttribute('list');   // убираем системные подсказки
    inp.setAttribute('autocomplete', 'off');
  });
}
function glSuggest(inp) {
  const dl = document.getElementById(inp.dataset.glList); if (!dl) return;
  // в редакторе рапорта уже выбранные службы не предлагаем
  const taken = inp.id === 'svcInput' && typeof editServices !== 'undefined' ? new Set(editServices.map(s => s.name.toLowerCase())) : new Set();
  const q = inp.value.trim();
  const items = [...dl.options].map(o => o.value).filter(v => v && !taken.has(v.toLowerCase()))
    .filter(v => !q || v.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => q ? (b.toLowerCase().startsWith(q.toLowerCase()) - a.toLowerCase().startsWith(q.toLowerCase())) : 0)
    .slice(0, 60).map(v => ({ label: v, value: v }));
  if (!items.length) return glClose();
  glOpen(inp, 'list', items, x => {
    inp.value = x.value;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    if (inp.id === 'svcInput') setTimeout(() => { inp.focus(); glSuggest(inp); }, 0);
  }, q, inp.closest('#svcChips'));   // у полі з чипами список рівняємо по всьому полю
}
document.addEventListener('focusin', e => {
  const inp = e.target.closest?.('input[data-gl-list]');
  if (inp && Date.now() - GL.closedAt > 150) glSuggest(inp);
});
document.addEventListener('input', e => {
  const inp = e.target.closest?.('input[data-gl-list]');
  if (inp && e.isTrusted) glSuggest(inp);
});
document.addEventListener('focusout', e => {
  if (e.target.matches?.('input[data-gl-list]') && GL.anchor === e.target) setTimeout(() => { if (!document.activeElement?.closest('.gl-pop')) glClose(); }, 120);
});

/* ---------- клавиатура (раньше обработчиков программы, чтобы Enter/Esc не уходили дальше) ---------- */
window.addEventListener('keydown', e => {
  const t0 = e.target;
  if (!glIsOpen()) {
    if (t0.matches?.('select:not([multiple]):not([size])') && (e.key === ' ' || e.key === 'Enter' || (e.key === 'ArrowDown' && e.altKey) || e.key === 'F4')) {
      e.preventDefault(); e.stopPropagation(); glSelectOpen(t0);
    } else if (t0.matches?.('input[data-gl-list]') && e.key === 'ArrowDown') { e.preventDefault(); glSuggest(t0); }
    return;
  }
  const n = GL.items.length;
  const fromAnchor = t0 === GL.anchor || t0.closest?.('.gl-pop');
  if (!fromAnchor) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); glHi(n ? (GL.idx + 1) % n : -1, true); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); glHi(n ? (GL.idx - 1 + n) % n : -1, true); }
  else if (e.key === 'Home' && GL.kind === 'select') { e.preventDefault(); glHi(0, true); }
  else if (e.key === 'End' && GL.kind === 'select') { e.preventDefault(); glHi(n - 1, true); }
  else if (e.key === 'Enter' && GL.idx >= 0) { e.preventDefault(); e.stopPropagation(); glChoose(GL.idx); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); glClose(); }
  else if (e.key === 'Tab') glClose();
  else if (GL.kind === 'select' && e.key.length === 1 && !e.ctrlKey && !e.altKey && t0 === GL.anchor) {
    // буква — к первому пункту на неё
    const i = GL.items.findIndex(x => x.label.toLowerCase().startsWith(e.key.toLowerCase()));
    if (i >= 0) { e.preventDefault(); glHi(i, true); }
  }
}, true);

addEventListener('resize', glClose);
document.addEventListener('scroll', e => { if (glIsOpen() && !e.target.closest?.('.gl-pop')) glPlace(); }, true);

/* новые поля (редактор, настройки, импорт) появляются при перерисовке */
new MutationObserver(list => {
  for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) glListInputs(n.matches?.('input[list]') ? n.parentNode : n);
  if (glIsOpen() && !document.contains(GL.anchor)) glClose();
}).observe(document.body, { childList: true, subtree: true });
glListInputs();

/* ---------- Панель выбранных рапортов: стеклянная полоса вверху списка вместо полосы внизу ----------
   Появляется на месте фильтров, остаётся видна при прокрутке; действия — стеклянные кнопки со значками,
   в узком окне — только значки. */
Object.assign(I18N.ru, { sbOf: n => `из ${n}`, sbClose: 'Снять выбор (Esc)', sbSel: 'выбрано' });
Object.assign(I18N.uk, { sbOf: n => `з ${n}`, sbClose: 'Зняти вибір (Esc)', sbSel: 'вибрано' });
Object.assign(I18N.en, { sbOf: n => `of ${n}`, sbClose: 'Clear selection (Esc)', sbSel: 'selected' });
ICONS.checkAll = '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12.5l3 3 5-6"/>';
ICONS.tick = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
ICONS.xls = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 12l4 6M14 12l-4 6"/>';

renderBulkBar = function () {
  const view = $('#view-reports');
  let bar = $('#bulkBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'bulkBar'; }
  if (bar.parentNode !== view || view.firstElementChild !== bar) view.prepend(bar);
  bar.className = 'sel-bar glass';
  for (const id of [...ui.sel]) if (!findReport(id)) ui.sel.delete(id);
  const n = ui.sel.size, on = n > 0 && ui.view === 'reports' && ui.reportGroup === 'list';
  bar.classList.toggle('show', on);
  view.classList.toggle('selecting', on);
  if (!on) return;
  const total = visibleReportIds().length;
  const b = (act, ic, label, cls = '') => `<button class="sb-btn ${cls}" data-bulk="${act}" title="${esc(label)}">${svgIc(ic)}<span class="lbl">${esc(label)}</span></button>`;
  bar.innerHTML = `
    <button class="sb-x" data-bulk="none" title="${esc(t('sbClose'))}">${svgIc('close')}</button>
    <div class="sb-count"><b>${n}</b><span>${t('sbSel')} ${t('sbOf', total)}</span></div>
    ${n < total ? b('all', 'checkAll', t('selAll'), 'ghost') : ''}
    <span class="sb-grow"></span>
    <div class="sb-recv" title="${esc(t('bulkRecvTip'))}">
      <label class="sb-date"><input type="date" id="bulkDate" value="${S.today}"></label>
      <button class="sb-btn primary" data-bulk="recv">${svgIc('tick')}<span class="lbl">${esc(t('bulkRecv'))}</span></button>
    </div>
    ${b('remind', 'remind', t('bulkRemind'))}
    ${b('pack', 'box', t('bulkPack'))}
    ${b('excel', 'xls', t('bulkExcel'))}
    ${b('print', 'print', t('bulkPrint'))}
    ${b('del', 'trash', t('bulkDel'), 'danger')}`;
};
// Esc снимает выбор, если не открыто никакое окно
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !ui.sel?.size || ui.view !== 'reports') return;
  if (document.querySelector('.overlay:not(.hidden), #detailOverlay:not(.hidden), #editOverlay:not(.hidden)') || glIsOpen()) return;
  if (document.activeElement?.id === 'search' && document.activeElement.value) return;
  e.preventDefault(); ui.sel.clear(); renderReports();
});

/* ---------- Значки для плашек файлов (единый вид: стеклянная капсула + контурный значок) ---------- */
ICONS.fileNone = '<path d="M7 3h7l5 5v13H7z" stroke-dasharray="2.6 2.4"/><path d="M14 3v5h5"/>';
ICONS.send = '<path d="M7 17 17 7M9 7h8v8"/>';
ICONS.relink = '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5"/>';

/* ---------- Палитра команд: значки вместо текстовых глифов ⌂ ▦ ▤ ☰ ◔ ◎ ⇄ ◐ ＋ ---------- */
const PAL_IC = { '⌂': 'home', '▦': 'cal', '▤': 'calDoc', '☰': 'list', '◔': 'chart', '⚙': 'gear', '◎': 'today', '⇄': 'week', '◐': 'palette', '＋': 'plus' };
{
  const _pal = cmdItems;
  cmdItems = function (q) {
    return _pal(q).map(it => PAL_IC[it.icon] ? { ...it, icon: svgIc(PAL_IC[it.icon]) } : it);
  };
}

/* ---------- Цветные эмодзи → контурные значки по всему интерфейсу ----------
   iconize() из more2.js меняет эмодзи только в начале кнопок и заголовков. Здесь — все остальные
   места (подсказки, «Що варто зробити», всплывающие окна, кошик, палитра, журнал): эмодзи в тексте
   заменяется значком в цвет текста. Поля ввода и редактируемый текст не трогаем. */
Object.assign(ICONS, {
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7 18.5z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>',
  pin: '<path d="M9 3.5h6l-1 5.5 3.5 3.5h-11L10 9z"/><path d="M12 12.5V21"/>',
  watch: '<rect x="6.5" y="6" width="11" height="12" rx="3"/><path d="M9 6l.6-2.5h4.8L15 6M9 18l.6 2.5h4.8L15 18M12 9.5V12l1.5 1"/>',
  window: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9h17M6.5 6.8h.01M9 6.8h.01"/>',
  folderOpen: '<path d="M3.5 18V6.5A1.5 1.5 0 0 1 5 5h4l2 2.5h6.5A1.5 1.5 0 0 1 19 9v1.5"/><path d="M3.5 18 6 11.5h15L18.5 18z"/>',
  home: '<path d="M4 11 12 4.5l8 6.5"/><path d="M6 9.5V19a1 1 0 0 0 1 1h3.5v-5.5h3V20H17a1 1 0 0 0 1-1V9.5"/>',
  calDoc: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 13.5h8M8 16.5h5"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
  today: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><circle cx="12" cy="14.5" r="2"/>',
  week: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M4 14.5h16"/>',
  docs: '<path d="M8 6.5V3.5h8l4 4v11h-3"/><path d="M4 6.5h8l4 4v10H4z"/><path d="M12 6.5v4h4"/>',
});
const EMOJI_ALL = Object.assign({}, EMOJI_IC, { '☁': 'cloud', '🔎': 'search', '🔍': 'search', '📌': 'pin', '⌚': 'watch', '🗔': 'window',
  '📂': 'folderOpen', '📑': 'docs', '🗒': 'doc', '📆': 'cal' });
delete EMOJI_ALL['+'];
const EMOJI_ANY = new RegExp('(' + Object.keys(EMOJI_ALL).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'g');
const EMOJI_TEST = new RegExp(EMOJI_ANY.source);
const EMOJI_SKIP = 'input, textarea, select, option, script, style, svg, [contenteditable], .no-ic';
function iconizeAll(root) {
  if (!root || root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => EMOJI_TEST.test(n.data) && !n.parentElement?.closest(EMOJI_SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  const list = []; for (let n; (n = w.nextNode());) list.push(n);
  for (const n of list) {
    const frag = document.createDocumentFragment(); let last = 0, m;
    EMOJI_ANY.lastIndex = 0;
    while ((m = EMOJI_ANY.exec(n.data))) {
      if (m.index > last) frag.append(n.data.slice(last, m.index));
      // пробел после значка не нужен — отступ даёт сам значок
      const k = EMOJI_ALL[m[1]], end = !n.data.slice(m.index + m[0].length).trim() && !n.nextSibling;
      frag.append(document.createRange().createContextualFragment(svgIc(k, 'lic ic-inl ic-' + k + (end ? ' ic-end' : ''))));
      last = m.index + m[0].length;
      if (n.data[last] === ' ' && m.index === 0) last++;
    }
    if (last < n.data.length) frag.append(n.data.slice(last));
    n.replaceWith(frag);
  }
}
let icoAllQ = false;
new MutationObserver(() => {
  if (icoAllQ) return;
  icoAllQ = true;
  requestAnimationFrame(() => { icoAllQ = false; iconizeAll(document.body); });
}).observe(document.body, { childList: true, subtree: true, characterData: true });
iconizeAll(document.body);

/* ================= Сворачивание разделов: колонки доски и разделы настроек =================
   Щелчок по заголовку сворачивает раздел; что свёрнуто — запоминается на этом компьютере. */
Object.assign(I18N.ru, { foldSec: 'Свернуть или развернуть', themes_scene: 'Пейзажи' });
Object.assign(I18N.uk, { foldSec: 'Згорнути або розгорнути', themes_scene: 'Пейзажі' });
Object.assign(I18N.en, { foldSec: 'Collapse or expand', themes_scene: 'Scenery' });
ICONS.chev = '<path d="M8 10l4 4 4-4"/>';
const FOLD_KEY = 'rk-folded';
const foldSet = () => { try { return new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || '[]')); } catch { return new Set(); } };
function foldFlip(key) {
  const s = foldSet(); s.has(key) ? s.delete(key) : s.add(key);
  localStorage.setItem(FOLD_KEY, JSON.stringify([...s]));
  return s.has(key);
}
const foldBtn = () => `<span class="fold-chev" title="${esc(t('foldSec'))}">${svgIc('chev')}</span>`;
// доска: у каждой колонки — шеврон; свёрнутая колонка становится узкой полосой с названием и числом
{
  const _board = reportsBoard, ids = ['open', 'late', 'noord', 'closed'];
  reportsBoard = function (list) {
    const f = foldSet(); let i = 0;
    return _board(list)
      .replace(/<div class="bd-col"/g, () => { const id = ids[i++]; return `<div class="bd-col${f.has('bd:' + id) ? ' folded' : ''}" data-bd="${id}"`; })
      .replace(/<div class="bd-head">([\s\S]*?<\/span>)<\/div>/g, `<div class="bd-head" data-bd-fold title="${esc(t('foldSec'))}">$1${foldBtn()}</div>`);
  };
}
// настройки: шеврон у заголовка каждого раздела
{
  const _set5 = settingsExtra;
  settingsExtra = function (box) {
    _set5(box);
    const f = foldSet();
    box.querySelectorAll(':scope > .panel').forEach((p, i) => {
      const h = p.querySelector(':scope > h2'); if (!h || h.querySelector('.fold-chev')) return;
      p.dataset.fold = 'set:' + (p.id || i);
      h.setAttribute('data-set-fold', ''); h.insertAdjacentHTML('beforeend', foldBtn());
      p.classList.toggle('folded', f.has(p.dataset.fold));
    });
  };
}
document.addEventListener('click', e => {
  const bh = e.target.closest('[data-bd-fold]');
  if (bh) { const col = bh.closest('.bd-col'); col.classList.toggle('folded', foldFlip('bd:' + col.dataset.bd)); return; }
  const sh = e.target.closest('[data-set-fold]');
  if (sh && !e.target.closest('button, a, input, label, select')) { const p = sh.closest('.panel'); p.classList.toggle('folded', foldFlip(p.dataset.fold)); }
});

/* ================= Новые темы «Пейзажи»: векторный рисунок на всё окно ================= */
function sceneRnd(seed) { return () => (seed = (seed * 9301 + 49297) % 233280) / 233280; }
function sceneStars(c, n, seed, maxY = ART_H) {
  const r = sceneRnd(seed); let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${(r() * ART_W).toFixed(0)}" cy="${(r() * maxY).toFixed(0)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="${c.star}" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`;
  return s;
}
/** Хребты: несколько слоёв гор от дальнего к ближнему; луна или солнце; звёзды — если заданы. */
function artMountains(c) {
  const ridge = (base, amp, seed) => {
    const r = sceneRnd(seed); let d = `M0 ${ART_H} L0 ${base}`, y = base;
    for (let x = 0; x <= ART_W; x += 40) { y = Math.min(ART_H - 40, Math.max(base - amp, y + (r() - .5) * amp * .45)); d += ` L${x} ${y.toFixed(0)}`; }
    return d + ` L${ART_W} ${ART_H}Z`;
  };
  return svgWrap(`<defs><radialGradient id="glow"><stop offset="0" stop-color="${c.sun}" stop-opacity=".55"/><stop offset="1" stop-color="${c.sun}" stop-opacity="0"/></radialGradient></defs>
    ${c.star ? sceneStars(c, 140, 11, 560) : ''}
    <circle cx="1180" cy="250" r="260" fill="url(#glow)"/><circle cx="1180" cy="250" r="${c.sunR || 70}" fill="${c.sun}"/>
    <path d="${ridge(560, 220, 3)}" fill="${c.l1}"/><path d="${ridge(660, 200, 8)}" fill="${c.l2}"/>
    <path d="${ridge(760, 160, 21)}" fill="${c.l3}"/><path d="${ridge(860, 110, 34)}" fill="${c.l4}"/>`);
}
/** Северное сияние: размытые полотна света над тёмным горизонтом и звёзды. */
function artAurora(c) {
  const curtain = (y, amp, ph, col, w) => {
    let d = `M-50 ${y}`;
    for (let x = 0; x <= ART_W + 50; x += 50) d += ` L${x} ${(y + Math.sin(x / 210 + ph) * amp + Math.sin(x / 90 + ph * 2) * amp * .25).toFixed(0)}`;
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" filter="url(#bl)"/>`;
  };
  return svgWrap(`<defs><filter id="bl" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="38"/></filter></defs>
    ${sceneStars(c, 180, 5)}
    ${curtain(300, 90, 0, c.a1, 120)}${curtain(380, 70, 1.7, c.a2, 90)}${curtain(250, 60, 3.1, c.a3, 70)}
    <path d="M0 ${ART_H} L0 880 Q400 820 800 870 T1600 850 L1600 ${ART_H}Z" fill="${c.ground}"/>`);
}
/** Звёздное небо: россыпь звёзд, полоса Млечного Пути и пара созвездий. */
function artStars(c) {
  const con = pts => `<path d="M${pts.map(p => p.join(' ')).join(' L')}" fill="none" stroke="${c.line}" stroke-width="1.2"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${c.star}"/>`).join('');
  return svgWrap(`<defs><filter id="mw"><feGaussianBlur stdDeviation="60"/></filter></defs>
    <path d="M-100 900 Q600 500 1700 80" stroke="${c.milky}" stroke-width="260" fill="none" filter="url(#mw)"/>
    ${sceneStars(c, 320, 17)}
    ${con([[180, 160], [260, 210], [330, 190], [400, 250], [470, 230], [520, 300]])}
    ${con([[1250, 640], [1320, 590], [1400, 610], [1450, 540], [1380, 500]])}`);
}
/** Топокарта: изолинии рельефа вокруг нескольких вершин. */
function artTopo(c) {
  const hill = (cx, cy, n, seed) => {
    const r = sceneRnd(seed); let s = '';
    const k = Array.from({ length: 6 }, () => r() * 2 * Math.PI);
    for (let i = 1; i <= n; i++) {
      const R = i * 34; let d = '';
      for (let a = 0; a <= 64; a++) {
        const t = a / 64 * 2 * Math.PI;
        const rr = R * (1 + .16 * Math.sin(3 * t + k[0]) + .1 * Math.sin(5 * t + k[1]) + .06 * Math.sin(2 * t + k[2] + i * .2));
        d += `${a ? 'L' : 'M'}${(cx + rr * Math.cos(t)).toFixed(0)} ${(cy + rr * .78 * Math.sin(t)).toFixed(0)}`;
      }
      s += `<path d="${d}Z" fill="none" stroke="${i % 5 ? c.line : c.major}" stroke-width="${i % 5 ? 1.3 : 2.2}"/>`;
    }
    return s;
  };
  return svgWrap(hill(260, 820, 14, 4) + hill(1350, 180, 12, 9) + hill(1450, 900, 8, 13) + hill(620, 120, 6, 2));
}
/** Бриз: слои мягких волн у нижнего края и солнце. */
function artSea(c) {
  const wave = (y, amp, len, ph, col) => {
    let d = `M0 ${ART_H} L0 ${y}`;
    for (let x = 0; x <= ART_W; x += 20) d += ` L${x} ${(y + Math.sin(x / len + ph) * amp).toFixed(1)}`;
    return `<path d="${d} L${ART_W} ${ART_H}Z" fill="${col}"/>`;
  };
  return svgWrap(`<defs><radialGradient id="sg"><stop offset="0" stop-color="${c.sun}" stop-opacity=".6"/><stop offset="1" stop-color="${c.sun}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="360" cy="230" r="300" fill="url(#sg)"/><circle cx="360" cy="230" r="80" fill="${c.sun}"/>
    ${wave(640, 22, 120, 0, c.w1)}${wave(720, 26, 150, 1.3, c.w2)}${wave(800, 22, 110, 2.4, c.w3)}${wave(880, 18, 90, .7, c.w4)}`);
}
Object.assign(ART, { mountains: artMountains, aurora: artAurora, stars: artStars, topo: artTopo, sea: artSea });
const ST = { sent: '#6b9cf0', recv: '#a99be0', done: '#4cbf8e', late: '#ef6f80', warn: '#dcae46', p50: '#d6c13f', p75: '#e2873a', order: '#d4a24c' };
const STL = { sent: '#2f6fc0', recv: '#6a5cc2', done: '#1f8f5c', late: '#c4404f', warn: '#a5780e', p50: '#8c860c', p75: '#c0621a', order: '#9e7a18' };
THEMES.push(
  { id: 'sc_aurora', group: 'scene', dark: true, ru: 'Северное сияние', uk: 'Північне сяйво', bg: '#061015', text: '#e6f2f0', base: '14,30,36', ink: '226,242,240', top: '#071419', bottom: '#04090c',
    blobs: ['rgba(60,220,160,.22)', 'rgba(120,90,230,.14)', 'rgba(40,160,200,.20)', 'rgba(200,90,200,.10)'], accent: '#4fe0b0', ...ST,
    art: 'aurora', artC: { star: 'rgba(255,255,255,.55)', a1: 'rgba(70,230,170,.42)', a2: 'rgba(130,100,240,.34)', a3: 'rgba(60,190,230,.30)', ground: 'rgba(2,8,10,.85)' } },
  { id: 'sc_peaks_night', group: 'scene', dark: true, ru: 'Горы · Ночь', uk: 'Гори · Ніч', bg: '#0b1020', text: '#e8ebf5', base: '22,28,48', ink: '230,234,246', top: '#0e1428', bottom: '#070a14',
    blobs: ['rgba(90,120,230,.24)', 'rgba(170,190,255,.08)', 'rgba(120,100,220,.20)', 'rgba(240,220,160,.06)'], accent: '#8fa8ff', ...ST,
    art: 'mountains', artC: { star: 'rgba(255,255,255,.5)', sun: 'rgba(244,241,225,.75)', sunR: 54, l1: 'rgba(60,72,120,.55)', l2: 'rgba(40,50,92,.7)', l3: 'rgba(26,33,66,.85)', l4: 'rgba(14,19,40,.95)' } },
  { id: 'sc_sunset', group: 'scene', dark: true, ru: 'Закат', uk: 'Захід сонця', bg: '#1a0d14', text: '#f6ebe6', base: '46,24,34', ink: '246,235,230', top: '#24101a', bottom: '#10070b',
    blobs: ['rgba(255,120,80,.26)', 'rgba(255,190,90,.12)', 'rgba(190,60,120,.24)', 'rgba(110,80,200,.10)'], accent: '#ff8a5c', ...ST,
    art: 'mountains', artC: { sun: 'rgba(255,170,100,.42)', sunR: 90, l1: 'rgba(160,60,90,.45)', l2: 'rgba(110,40,75,.62)', l3: 'rgba(70,26,52,.8)', l4: 'rgba(36,14,28,.95)' } },
  { id: 'sc_stars', group: 'scene', dark: true, ru: 'Звёздное небо', uk: 'Зоряне небо', bg: '#05060f', text: '#e9eaf6', base: '16,18,36', ink: '233,234,246', top: '#070818', bottom: '#030308',
    blobs: ['rgba(120,110,255,.18)', 'rgba(80,160,255,.10)', 'rgba(170,110,240,.16)', 'rgba(255,200,140,.06)'], accent: '#a79bff', ...ST,
    art: 'stars', artC: { star: 'rgba(255,255,255,.6)', line: 'rgba(170,160,255,.28)', milky: 'rgba(150,140,255,.16)' } },
  { id: 'sc_peaks_day', group: 'scene', dark: false, ru: 'Горы · День', uk: 'Гори · День', bg: '#eaf1f8', text: '#15233a', base: '251,253,255', ink: '21,35,58', shade: '40,70,110', top: '#f4f8fc', bottom: '#e4edf5',
    blobs: ['rgba(80,150,230,.18)', 'rgba(120,200,180,.12)', 'rgba(80,120,220,.14)', 'rgba(255,210,140,.14)'], accent: '#2f7fd8', ...STL,
    art: 'mountains', artC: { sun: 'rgba(255,205,120,.45)', sunR: 64, l1: 'rgba(120,160,210,.28)', l2: 'rgba(90,135,190,.32)', l3: 'rgba(70,115,170,.36)', l4: 'rgba(55,95,150,.4)' } },
  { id: 'sc_topo', group: 'scene', dark: false, ru: 'Топокарта', uk: 'Топокарта', bg: '#f1efe6', text: '#262318', base: '253,252,247', ink: '38,35,24', shade: '80,70,40', top: '#f7f5ee', bottom: '#ebe7da',
    blobs: ['rgba(140,160,90,.16)', 'rgba(200,170,110,.14)', 'rgba(110,140,90,.12)', 'rgba(210,150,90,.10)'], accent: '#5f7d32', ...STL,
    art: 'topo', artC: { line: 'rgba(120,100,50,.13)', major: 'rgba(120,100,50,.24)' } },
  { id: 'sc_sea', group: 'scene', dark: false, ru: 'Бриз', uk: 'Бриз', bg: '#e9f4f7', text: '#11293a', base: '250,254,255', ink: '17,41,58', shade: '30,80,110', top: '#f3fafc', bottom: '#e0eff4',
    blobs: ['rgba(40,170,210,.18)', 'rgba(255,200,120,.14)', 'rgba(60,140,220,.14)', 'rgba(120,220,200,.12)'], accent: '#1689b8', ...STL,
    art: 'sea', artC: { sun: 'rgba(255,205,120,.5)', w1: 'rgba(60,170,210,.16)', w2: 'rgba(40,140,200,.2)', w3: 'rgba(30,115,180,.24)', w4: 'rgba(20,90,150,.28)' } },
);
THEME_GROUPS.push('scene');
document.getElementById('themeVars').textContent = themeCss();
