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

/* ================= Закладки: приоритетные рапорты =================
   Список хранится в настройках (pinned — JSON с id рапортов). Кнопка-закладка есть на плашке
   в календаре, в списке дня, на карточках, на доске, в карточке рапорта и в «Стан на дату»;
   на главной — карточка «Пріоритетні» со ссылками. */
Object.assign(I18N.ru, { pinOn: 'Добавить в приоритетные', pinOff: 'Убрать из приоритетных', pinTitle: 'Приоритетные', pinHint: 'Отметьте рапорт закладкой — в календаре, в списке или в карточке, — и он появится здесь.',
  pinAdded: 'Рапорт в приоритетных', pinRemoved: 'Убрано из приоритетных', pinLate: n => `просрочено: ${n}`, pinReady: 'все ведомости', pinNoOrd: 'ждёт приказ', pinClosed: 'закрыт', pinWait: (a, b) => `ведомостей ${a} из ${b}` });
Object.assign(I18N.uk, { pinOn: 'Додати до пріоритетних', pinOff: 'Прибрати з пріоритетних', pinTitle: 'Пріоритетні', pinHint: 'Позначте рапорт закладкою — у календарі, у списку чи в картці, — і він з’явиться тут.',
  pinAdded: 'Рапорт у пріоритетних', pinRemoved: 'Прибрано з пріоритетних', pinLate: n => `прострочено: ${n}`, pinReady: 'усі відомості', pinNoOrd: 'чекає наказ', pinClosed: 'закрито', pinWait: (a, b) => `відомостей ${a} з ${b}` });
Object.assign(I18N.en, { pinOn: 'Add to priority', pinOff: 'Remove from priority', pinTitle: 'Priority', pinHint: 'Bookmark a report — in the calendar, a list or its card — and it shows up here.',
  pinAdded: 'Report marked as priority', pinRemoved: 'Removed from priority', pinLate: n => `overdue: ${n}`, pinReady: 'all sheets in', pinNoOrd: 'awaiting order', pinClosed: 'closed', pinWait: (a, b) => `sheets ${a} of ${b}` });
ICONS.bookmark = '<path d="M7 3.5h10a1 1 0 0 1 1 1V20.5l-6-4.2-6 4.2V4.5a1 1 0 0 1 1-1z"/>';
const pinList = () => { try { return JSON.parse(S.settings?.pinned || '[]').filter(id => findReport(id)); } catch { return []; } };
const isPinned = id => pinList().includes(+id);
const pinBtn = (id, cls = '') => { const on = isPinned(id);
  return `<button class="pin-btn ${cls}${on ? ' on' : ''}" data-pin="${id}" title="${esc(t(on ? 'pinOff' : 'pinOn'))}" aria-pressed="${on}">${svgIc('bookmark')}</button>`; };
async function togglePin(id) {
  id = +id; const p = pinList(), i = p.indexOf(id);
  if (i >= 0) p.splice(i, 1); else p.unshift(id);
  const v = JSON.stringify(p);
  S.settings = { ...S.settings, pinned: v };
  toast(t(i >= 0 ? 'pinRemoved' : 'pinAdded'), 'good');
  setState(await call('save_settings', { pinned: v }));
}
// клик по закладке не должен открывать рапорт, начинать перетаскивание или разворачивать группу
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pin]'); if (!b) return;
  e.stopPropagation(); e.preventDefault(); togglePin(b.dataset.pin);
}, true);
document.addEventListener('pointerdown', e => { if (e.target.closest('[data-pin]')) e.stopPropagation(); }, true);
/** Ставит закладки туда, где их ещё нет (после каждой перерисовки). */
function decoratePins() {
  const put = (el, id, where, cls) => {
    if (!el || !id) return;
    const old = el.querySelector(':scope > .pin-btn, :scope .pin-btn[data-pin]');
    if (old) { const on = isPinned(id); old.classList.toggle('on', on); old.title = t(on ? 'pinOff' : 'pinOn'); return; }
    el.insertAdjacentHTML(where, pinBtn(id, cls));
  };
  $$('#calGrid .chip[data-rid]').forEach(el => el.classList.toggle('pinned', isPinned(el.dataset.rid)));
  $$('#calGrid .rblock[data-rb]').forEach(el => { el.classList.toggle('pinned', isPinned(el.dataset.rb)); put(el.querySelector('.rb-top'), el.dataset.rb, 'beforeend', 'pb-chip'); });
  $$('#dayPanel .dg-head[data-toggle]').forEach(h => put(h.querySelector('.dg-name'), h.dataset.toggle, 'beforeend', 'pb-sm'));
  $$('.rcard[data-open]').forEach(c => { c.classList.toggle('pinned', isPinned(c.dataset.open)); put(c.querySelector('.rcard-top'), c.dataset.open, 'beforeend', 'pb-card'); });
  $$('.bd-card[data-open]').forEach(c => put(c.querySelector('.bd-top'), c.dataset.open, 'beforeend', 'pb-sm'));
  if (ui.openReportId) put($('#detail .d-head .act-pill'), ui.openReportId, 'afterbegin', 'pb-pill');
  if (ui.dash) put($('#dash .dash-head-act'), ui.dash.reportId, 'afterbegin', 'pb-pill');
}
let pinQ = false;
new MutationObserver(() => { if (pinQ) return; pinQ = true; requestAnimationFrame(() => { pinQ = false; decoratePins(); }); })
  .observe(document.body, { childList: true, subtree: true });

// главная: карточка «Пріоритетні» под сводкой
function pinStatus(r) {
  const n = r.services.length, late = r.services.filter(s => pending(s) && s.overdue).length;
  if (late) return { cls: 'late', txt: t('pinLate', late) };
  if (r.complete && r.has_order) return { cls: 'done', txt: t('pinClosed') };
  if (r.complete) return { cls: 'order', txt: t('pinNoOrd') };
  return { cls: 'sent', txt: t('pinWait', r.done_count, n) };
}
function pinsCard() {
  const list = pinList().map(findReport);
  const rows = list.map(r => {
    const n = r.services.length, p = n ? Math.round(r.done_count / n * 100) : 0, st = pinStatus(r);
    return `<div class="pin-row" data-open="${r.id}" style="--c:var(--${st.cls}-rgb)">
      ${pinBtn(r.id, 'pb-sm')}
      <div class="pin-main"><div class="pin-name">${hl(reportName(r))}</div>
        <div class="pin-sub muted small">${t('sentOn', ru(r.sent_date))}${r.title ? ' · ' + hl(r.title) : ''}</div></div>
      <div class="pin-prog"><i style="width:${Math.max(p, 4)}%"></i></div>
      <span class="pin-st">${st.txt}</span><span class="dg-chev">›</span></div>`;
  }).join('');
  return `<div class="glass h-card pin-card${foldCls('pins')}" data-sec="pins" style="--i:2">${foldHead(svgIc('bookmark') + t('pinTitle'), list.length ? `<span class="muted">${list.length}</span>` : '')}
    ${rows || `<div class="muted small h-empty">${t('pinHint')}</div>`}</div>`;
}
{
  const _home5 = renderHome;
  renderHome = function () {
    _home5();
    const k = $('#homeBody .h-kpis'); if (k && !$('#homeBody .pin-card')) k.insertAdjacentHTML('afterend', pinsCard());
  };
}

/* ================= Карта руху рапортів (вкладка «Звіти») =================
   Две интерактивные диаграммы потоков: путь рапортов по этапам и путь ведомостей от служб.
   Наведение подсвечивает поток, щелчок — список рапортов этого потока под картой. */
Object.assign(I18N.ru, { tabFlow: 'Карта движения', flTitle: 'Путь рапортов', flTitle2: 'Ведомости по службам', flHint: 'Наведите на поток — подсветится путь; щёлкните — ниже появится список рапортов.',
  flSent: 'Отправлено', flAll: 'Все ведомости', flWait: 'Ждём, в срок', flLate: 'Просрочено', flOrd: 'Приказ есть', flNoOrd: 'Без приказа', flPack: 'Пакет собран', flNoPack: 'Пакет не собран',
  flOnTime: 'Получено вовремя', flLateGot: 'Получено с опозданием', flWaiting: 'Ждём', flOverdue: 'Просрочено', flOther: 'Другие', flPick: 'Выберите поток на карте', flList: (a, n) => `${a}: ${n}`, flNone: 'За период рапортов нет', flUnit: 'рап.', flUnit2: 'вед.' });
Object.assign(I18N.uk, { tabFlow: 'Карта руху', flTitle: 'Шлях рапортів', flTitle2: 'Відомості за службами', flHint: 'Наведіть на потік — підсвітиться шлях; клацніть — нижче з’явиться список рапортів.',
  flSent: 'Відправлено', flAll: 'Усі відомості', flWait: 'Чекаємо, у строк', flLate: 'Прострочено', flOrd: 'Наказ є', flNoOrd: 'Без наказу', flPack: 'Пакет зібрано', flNoPack: 'Пакет не зібрано',
  flOnTime: 'Отримано вчасно', flLateGot: 'Отримано із запізненням', flWaiting: 'Чекаємо', flOverdue: 'Прострочено', flOther: 'Інші', flPick: 'Оберіть потік на карті', flList: (a, n) => `${a}: ${n}`, flNone: 'За період рапортів немає', flUnit: 'рап.', flUnit2: 'від.' });
Object.assign(I18N.en, { tabFlow: 'Flow map', flTitle: 'Report journey', flTitle2: 'Sheets by service', flHint: 'Hover a flow to highlight its path; click it to list the reports below.',
  flSent: 'Sent', flAll: 'All sheets in', flWait: 'Waiting, on time', flLate: 'Overdue', flOrd: 'Order issued', flNoOrd: 'No order', flPack: 'Package built', flNoPack: 'No package',
  flOnTime: 'Received on time', flLateGot: 'Received late', flWaiting: 'Waiting', flOverdue: 'Overdue', flOther: 'Other', flPick: 'Pick a flow on the map', flList: (a, n) => `${a}: ${n}`, flNone: 'No reports in this period', flUnit: 'rep.', flUnit2: 'sh.' });
ICONS.flow = '<path d="M3.5 6h4c4 0 5 12 9 12h4M3.5 18h4c4 0 5-12 9-12h4"/>';
const FL = { sel: null, graphs: [] };
function flowReports() {
  const from = $('#anFrom').value, to = $('#anTo').value, svc = $('#anService').value;
  return S.reports.filter(r => (!from || r.sent_date >= from) && (!to || r.sent_date <= to) && matches(r) && (!svc || r.services.some(s => s.name === svc)));
}
/** Узлы и потоки: путь рапорта. Единица — рапорт. */
function flowJourney(list) {
  const N = [], L = [], node = (id, col, label, c) => (N.push({ id, col, label, c }), id);
  const link = (s, tg, ids) => ids.length && L.push({ s, t: tg, ids });
  node('sent', 0, t('flSent'), 'sent'); node('all', 1, t('flAll'), 'done'); node('wait', 1, t('flWait'), 'recv'); node('late', 1, t('flLate'), 'late');
  node('ord', 2, t('flOrd'), 'order'); node('noord', 2, t('flNoOrd'), 'p75'); node('pack', 3, t('flPack'), 'done'); node('nopack', 3, t('flNoPack'), 'warn');
  const late = list.filter(r => !r.complete && r.services.some(s => pending(s) && s.overdue)), all = list.filter(r => r.complete);
  link('sent', 'all', all.map(r => r.id)); link('sent', 'wait', list.filter(r => !r.complete && !late.includes(r)).map(r => r.id)); link('sent', 'late', late.map(r => r.id));
  const ord = all.filter(r => r.has_order);
  link('all', 'ord', ord.map(r => r.id)); link('all', 'noord', all.filter(r => !r.has_order).map(r => r.id));
  link('ord', 'pack', ord.filter(r => r.packed).map(r => r.id)); link('ord', 'nopack', ord.filter(r => !r.packed).map(r => r.id));
  return { N, L, unit: t('flUnit') };
}
/** Узлы и потоки: служба → состояние ведомости. Единица — ведомость (рапорт × служба). */
function flowServices(list) {
  const N = [], L = [], by = new Map(), svcF = $('#anService').value;
  for (const r of list) for (const s of visibleServices(r)) {
    if (svcF && s.name !== svcF) continue;
    const k = s.name.trim().toUpperCase();
    const st = s.received_date ? (s.overdue ? 'lateGot' : 'onTime') : (s.overdue ? 'overdue' : 'waiting');
    const g = by.get(k) || by.set(k, { name: s.name.trim(), n: 0, st: {} }).get(k);
    g.n++; (g.st[st] ||= []).push(r.id);
  }
  let groups = [...by.values()].sort((a, b) => b.n - a.n);
  if (groups.length > 9) {             // хвост — в «Інші»
    const rest = groups.slice(8), o = { name: t('flOther'), n: 0, st: {} };
    for (const g of rest) { o.n += g.n; for (const [k, v] of Object.entries(g.st)) (o.st[k] ||= []).push(...v); }
    groups = [...groups.slice(0, 8), o];
  }
  const ST5 = [['onTime', t('flOnTime'), 'done'], ['lateGot', t('flLateGot'), 'p75'], ['waiting', t('flWaiting'), 'recv'], ['overdue', t('flOverdue'), 'late']];
  groups.forEach((g, i) => N.push({ id: 'g' + i, col: 0, label: g.name, c: 'sent' }));
  ST5.forEach(([k, lb, c]) => N.push({ id: k, col: 1, label: lb, c }));
  groups.forEach((g, i) => ST5.forEach(([k]) => g.st[k]?.length && L.push({ s: 'g' + i, t: k, ids: g.st[k] })));
  return { N, L, unit: t('flUnit2') };
}
/** Раскладка и рисование диаграммы потоков (SVG). */
function sankeySvg(G, gi, W = 1000, H = 360) {
  const cols = Math.max(...G.N.map(n => n.col)) + 1, NW = 14, PAD = 8, LBL = 150, RL = 230;
  const byId = Object.fromEntries(G.N.map(n => [n.id, n]));
  G.N.forEach(n => { n.in = G.L.filter(l => l.t === n.id).reduce((a, l) => a + l.ids.length, 0); n.out = G.L.filter(l => l.s === n.id).reduce((a, l) => a + l.ids.length, 0); n.v = Math.max(n.in, n.out); });
  const nodes = G.N.filter(n => n.v > 0);
  const colX = c => cols === 1 ? 0 : LBL + (W - LBL - RL - NW) * c / (cols - 1);
  const maxSum = Math.max(...Array.from({ length: cols }, (_, c) => nodes.filter(n => n.col === c).reduce((a, n) => a + n.v, 0)));
  const maxCnt = Math.max(...Array.from({ length: cols }, (_, c) => nodes.filter(n => n.col === c).length));
  const k = (H - 20 - (maxCnt - 1) * PAD) / Math.max(1, maxSum);
  for (let c = 0; c < cols; c++) {
    const col = nodes.filter(n => n.col === c), sum = col.reduce((a, n) => a + n.v * k, 0) + (col.length - 1) * PAD;
    let y = (H - sum) / 2;
    for (const n of col) { n.x = colX(c); n.y = y; n.h = Math.max(2, n.v * k); n.oy = n.y; n.iy = n.y; y += n.h + PAD; }
  }
  const paths = G.L.map((l, li) => {
    const a = byId[l.s], b = byId[l.t], w = l.ids.length * k;
    const y0 = a.oy + w / 2, y1 = b.iy + w / 2; a.oy += w; b.iy += w;
    const x0 = a.x + NW, x1 = b.x, mx = (x0 + x1) / 2;
    return `<path class="fl-link" data-fl="${gi}:${li}" d="M${x0} ${y0.toFixed(1)} C${mx} ${y0.toFixed(1)} ${mx} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}"
      stroke="url(#flg${gi}-${li})" stroke-width="${Math.max(1.5, w).toFixed(1)}" style="--d:${li * 60}ms"><title>${esc(a.label)} → ${esc(b.label)}: ${l.ids.length} ${G.unit}</title></path>
      <linearGradient id="flg${gi}-${li}" gradientUnits="userSpaceOnUse" x1="${x0}" x2="${x1}" y1="0" y2="0"><stop offset="0" stop-color="rgb(var(--${a.c}-rgb))"/><stop offset="1" stop-color="rgb(var(--${b.c}-rgb))"/></linearGradient>`;
  }).join('');
  const rects = nodes.map(n => {
    const right = n.col === cols - 1, lx = right ? n.x + NW + 8 : n.x - 8;
    return `<g class="fl-node" data-fln="${gi}:${n.id}"><rect x="${n.x}" y="${n.y.toFixed(1)}" width="${NW}" height="${n.h.toFixed(1)}" rx="4" fill="rgb(var(--${n.c}-rgb))"/>
      <text x="${n.col === 0 ? n.x - 8 : right ? lx : n.x + NW + 8}" y="${(n.y + n.h / 2).toFixed(1)}" text-anchor="${n.col === 0 ? 'end' : 'start'}" dominant-baseline="middle">
        <tspan class="fl-lbl">${esc(n.label)}</tspan><tspan class="fl-num" dx="6">${n.v}</tspan></text></g>`;
  }).join('');
  return `<svg class="fl-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${paths}${rects}</svg>`;
}
function flowListHtml() {
  if (!FL.sel) return `<div class="muted small fl-pick">${t('flPick')}</div>`;
  const ids = [...new Set(FL.sel.ids)], rs = ids.map(findReport).filter(Boolean);
  return `<div class="fl-list-t">${esc(FL.sel.label)} <span class="muted">${rs.length}</span></div>
    <div class="fl-list">${rs.map(r => { const st = pinStatus(r);
      return `<div class="pin-row" data-open="${r.id}" style="--c:var(--${st.cls}-rgb)">${pinBtn(r.id, 'pb-sm')}<div class="pin-main"><div class="pin-name">${hl(reportName(r))}</div>
        <div class="pin-sub muted small">${t('sentOn', ru(r.sent_date))}${r.title ? ' · ' + hl(r.title) : ''}</div></div><span class="pin-st">${st.txt}</span><span class="dg-chev">›</span></div>`; }).join('')}</div>`;
}
function renderFlow() {
  const list = flowReports(), body = $('#anBody');
  if (!list.length) { body.innerHTML = `<div class="glass panel empty">${t('flNone')}</div>`; return; }
  FL.graphs = [flowJourney(list), flowServices(list)];
  const svcH = Math.max(260, Math.min(520, FL.graphs[1].N.filter(n => n.col === 0).length * 46));
  body.innerHTML = `<div class="glass panel fl-panel" style="--i:0"><div class="fl-head"><h3>${svgIc('flow')}${t('flTitle')}</h3><span class="muted small">${t('flHint')}</span></div>${sankeySvg(FL.graphs[0], 0, 1000, 330)}</div>
    <div class="glass panel fl-panel" style="--i:1"><div class="fl-head"><h3>${svgIc('flow')}${t('flTitle2')}</h3></div>${sankeySvg(FL.graphs[1], 1, 1000, svcH)}</div>
    <div class="glass panel fl-panel" id="flList" style="--i:2">${flowListHtml()}</div>`;
}
{
  const _an5 = renderAnalytics;
  renderAnalytics = function () {
    if (ui.anTab !== 'flow') { $('#view-analytics').classList.remove('an-flow'); return _an5(); }
    $('#view-analytics').classList.add('an-flow');
    const sel = $('#anService'), cur = sel.value;     // список служб заполняет обычная вкладка — делаем то же
    sel.innerHTML = `<option value="">${t('all')}</option>` + S.service_names.map(n => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('');
    renderFlow();
  };
  const tabs = $('#anTabs');
  if (tabs && !tabs.querySelector('[data-t="flow"]')) tabs.insertAdjacentHTML('beforeend', `<button data-t="flow">${t('tabFlow')}</button>`);
}
function flSelect(el, persist) {
  const svg = el.closest('.fl-svg'); if (!svg) return;
  const [gi, key] = (el.dataset.fl || el.dataset.fln).split(':'), G = FL.graphs[+gi];
  let ids, label, hot = new Set();
  if (el.dataset.fl) { const l = G.L[+key]; ids = l.ids; label = `${G.N.find(n => n.id === l.s).label} → ${G.N.find(n => n.id === l.t).label}`; hot.add(+key); }
  else { const ls = G.L.map((l, i) => [l, i]).filter(([l]) => l.s === key || l.t === key); ls.forEach(([, i]) => hot.add(i)); ids = ls.filter(([l]) => l.t === key).flatMap(([l]) => l.ids);
    if (!ids.length) ids = ls.flatMap(([l]) => l.ids); label = G.N.find(n => n.id === key).label; }
  svg.classList.add('fl-dim');
  svg.querySelectorAll('.fl-link').forEach(p => p.classList.toggle('hot', hot.has(+p.dataset.fl.split(':')[1])));
  if (persist) { FL.sel = { ids, label }; $('#flList').innerHTML = flowListHtml(); $('#flList').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
}
document.addEventListener('mouseover', e => { const el = e.target.closest('.fl-link, .fl-node'); if (el) flSelect(el, false); });
document.addEventListener('mouseout', e => { const svg = e.target.closest('.fl-svg'); if (svg && !svg.contains(e.relatedTarget)) svg.classList.remove('fl-dim'); });
document.addEventListener('click', e => { const el = e.target.closest('.fl-link, .fl-node'); if (el) flSelect(el, true); });
// быстрые команды и кнопка на главной
{
  const _cmd5 = cmdItems;
  cmdItems = function (q) {
    const out = _cmd5(q), lbl = t('tabFlow');
    if (!q || lbl.toLowerCase().includes(q.trim().toLowerCase())) out.splice(Math.min(out.length, 7), 0, { kind: 'cmdGo', icon: svgIc('flow'), label: lbl, hint: t(TITLES.analytics), run: openFlow });
    return out;
  };
}
function openFlow() { ui.anTab = 'flow'; go('analytics'); $$('#anTabs button').forEach(b => b.classList.toggle('active', b.dataset.t === 'flow')); renderAnalytics(); }
document.addEventListener('click', e => { if (e.target.closest('[data-open-flow]')) openFlow(); });
{
  const _home6 = renderHome;
  renderHome = function () { _home6(); $('#homeBody [data-mx="month"]')?.insertAdjacentHTML('beforebegin', `<button class="btn ghost" data-open-flow>${svgIc('flow')}${t('tabFlow')}</button>`); };
}
