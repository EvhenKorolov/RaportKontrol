'use strict';

/* ================= Состояние ================= */
/** Значение из localStorage; испорченная запись (обрыв записи, ручная правка) не должна оставлять окно пустым. */
function lsJSON(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key) ?? 'null'); return v ?? def; }
  catch { localStorage.removeItem(key); return def; }
}
let S = { reports: [], settings: {}, service_names: [], today: iso(new Date()) };
const ui = {
  view: 'home',
  mlFold: new Set([lsJSON('mlFold', [])].flat()),   // свёрнутые дни в списке месяца
  tag: null,             // фильтр по метке
  month: firstOfMonth(new Date()),
  selected: null,          // выбранный день; null — справа список рапортов за месяц
  filter: 'all',
  query: '',
  openReportId: null,
  dash: null,            // { date, reportId } — открытая панель даты
  dashAnim: false,
  anTab: 'terms', anSec: 'over',
  animate: true,         // анимировать появление при следующей отрисовке
  calDir: '',
  expanded: new Set(),   // раскрытые рапорты в панели дня
  expandedDate: null,
  anToggled: new Set(),  // группы «Детально», свёрнутые/развёрнутые вручную
  calMode: 'sent',       // 'sent' — по датам отправки, 'doc' — по датам из названия рапорта
  calStash: null,        // месяц и выбранный день другого календаря
  docPanel: 'years',     // правая панель календаря рапортов: 'years' — сводка по годам, 'day' — выбранный день
  yearsClosed: new Set(),
  reportGroup: localStorage.getItem('reportGroup') || 'list', // список рапортов: 'list' или 'svc' — по службам
  svcToggled: new Set(), // группы служб, раскрытые вручную
  sideSvcOpen: localStorage.getItem('sideSvcOpen') === '1',
  // поиск по содержимому файлов: результаты для запроса q (путь в нижнем регистре → фрагмент)
  content: { q: '', hits: new Map(), indexed: 0, no_text: 0, running: false, progress: null },
};
let api = null;
let prevComplete = null;   // id выполненных рапортов — чтобы заметить новое выполнение
let emblemUrl = null;

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function firstOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function ru(s) { return s ? s.split('-').reverse().join('.') : '—'; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function reportName(r, withDup = true) { return (r.number ? (/^\s*рапорт/i.test(r.number) ? r.number : t('reportNo', r.number)) : t('reportOf', ru(r.sent_date))) + (withDup ? dupSuffix(r) : ''); }

/* ---------- Рапорты с одинаковым номером ---------- */
const dupKey = r => (r.number || '').trim().toLowerCase().replace(/\s+/g, ' ');
/** Отмечает рапорты с одинаковым номером: r._dup = { i, n } — какой по счёту (по порядку создания) и сколько всего. */
function markDuplicates() {
  const by = new Map();
  for (const r of S.reports) { delete r._dup; const k = dupKey(r); if (k) (by.get(k) || by.set(k, []).get(k)).push(r); }
  for (const list of by.values()) if (list.length > 1) list.sort((a, b) => a.id - b.id).forEach((r, i) => { r._dup = { i: i + 1, n: list.length }; });
}
function dupSuffix(r) { return r._dup ? ' ' + t('dupTag', r._dup.i, r._dup.n) : ''; }
/** Метка «1/2» перед названием — видна, даже если название обрезано. */
function dupBadge(r) { return r._dup ? `<span class="dup-badge" title="${esc(t('dupTitle', r._dup.i, r._dup.n))}">${r._dup.i}/${r._dup.n}</span>` : ''; }
function dupShort(r) { return r._dup ? ` #${r._dup.i}` : ''; }
function dupOthers(r) { const k = dupKey(r); return k ? S.reports.filter(x => x.id !== r.id && dupKey(x) === k) : []; }
/** Чем рапорты с одинаковым номером отличаются: файл рапорта, службы. */
function dupHint(r) {
  const file = r.files[0]?.name, svcs = r.services.map(s => s.name).join(', ');
  return [file ? '📄 ' + file : t('dupNoFile'), svcs].filter(Boolean).join(' · ');
}
function norm() { return Number(S.settings.norm_days || 0); }
function findReport(id) { return S.reports.find(r => r.id === id); }
function findService(id) {
  for (const r of S.reports) { const s = r.services.find(x => x.id === id); if (s) return { r, s }; }
  return null;
}

const DEFAULT_EMBLEM = `<svg viewBox="0 0 40 46" aria-hidden="true">
  <path d="M20 1.5 37.5 7.5V22c0 12-8 19-17.5 22.5C10.5 41 2.5 34 2.5 22V7.5Z" fill="#6e1d29" stroke="#c9a54a" stroke-width="1.6"/>
  <path d="M8 16c4-1 7-3 12-7 5 4 8 6 12 7" fill="none" stroke="#c9a54a" stroke-width="1.3" opacity=".8"/>
  <text x="20" y="32" text-anchor="middle" font-size="14" font-weight="800" fill="#f1e2b4" font-family="Segoe UI, sans-serif">77</text></svg>`;

/** Подтверждение в стиле программы вместо системного confirm(). slide — для необратимого: ползунок вместо кнопки. */
function ask(text, okLabel = 'OK', danger = false, slide = false) {
  return new Promise(resolve => {
    const o = $('#confirmOverlay'), yes = $('#confirmYes'), no = $('#confirmNo'), sl = $('#confirmSlide');
    $('#confirmText').textContent = text;
    yes.textContent = okLabel;
    yes.className = 'btn ' + (danger ? 'danger' : 'primary') + (slide ? ' hidden' : '');
    sl.classList.toggle('hidden', !slide);
    o.classList.remove('hidden');
    const done = v => { o.classList.add('hidden'); o.onclick = yes.onclick = no.onclick = o.onkeydown = null; resolve(v); };
    const focus = slide ? slideArm(sl, okLabel, () => done(true)) : yes;
    setTimeout(() => focus.focus(), 30);
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    o.onclick = e => { if (e.target === o) done(false); };
    o.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
  });
}
/** Ползунок подтверждения: отпустили раньше края — возвращается назад. */
function slideArm(sl, label, done) {
  const knob = $('.sl-knob', sl), text = $('.sl-text', sl);
  let k = 0, x0 = null, over = false;
  const set = v => { k = Math.max(0, Math.min(1, v)); sl.style.setProperty('--k', k); knob.setAttribute('aria-valuenow', Math.round(k * 100)); };
  const finish = () => { if (over) return; over = true; set(1); sl.classList.add('ok'); setTimeout(done, 260); };
  sl.className = 'slide'; set(0);
  text.textContent = `${label} — ${t('slGo').toLowerCase()}`;
  knob.setAttribute('aria-label', `${label}. ${t('slKeys')}`); knob.title = t('slKeys');
  const way = () => sl.clientWidth - knob.offsetWidth - 8;
  knob.onpointerdown = e => { if (over || e.button) return; x0 = e.clientX - k * way(); knob.setPointerCapture(e.pointerId); sl.classList.add('drag'); };
  knob.onpointermove = e => { if (x0 != null && !over) set((e.clientX - x0) / way()); };
  knob.onpointerup = knob.onpointercancel = e => { if (x0 == null) return; x0 = null; sl.classList.remove('drag'); if (e.type === 'pointerup' && k > .94) finish(); else if (!over) set(0); };
  knob.onkeydown = e => {
    const d = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25 }[e.key]; if (!d || over) return;
    e.preventDefault(); e.stopPropagation(); set(k + d); if (k === 1) finish();
  };
  return knob;
}

/* ---------- Уведомления: стопка справа вверху ----------
   Новое ложится сверху, прежние выглядывают из-под него. Наведение раскрывает стопку в список и
   останавливает отсчёт; уведомление можно смахнуть вправо или закрыть крестиком. */
const TOAST_MAX = 6;
function toast(msg, kind = '') {
  const box = $('#toast'), same = toastList().find(x => x._msg === msg && !x._btn);
  if (same) { same._left = same._life; box.prepend(same); same.classList.remove('again'); void same.offsetWidth; same.classList.add('again'); return toastLay(); }
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el._msg = msg;
  el.innerHTML = `<div class="tt-body">${msg}</div><button type="button" class="tt-x" title="${esc(t('ttClose'))}" aria-label="${esc(t('ttClose'))}">${svgIc('close')}</button>`;
  el._btn = !!$('.toast-btn', el);
  el._left = el._life = el._btn ? 9000 : kind === 'bad' ? 7000 : 3800;   // с «Отменить» и ошибки висят дольше
  box.prepend(el);
  toastList().slice(TOAST_MAX).forEach(toastClose);
  toastLay(); void el.offsetWidth; el.classList.add('show'); toastLay();
  if (!toast._t) toast._t = setInterval(toastTick, 200);
}
const toastList = () => $$('#toast > .toast').filter(x => !x.classList.contains('out'));
const toastOpen = () => { const b = $('#toast'); return b.matches(':hover') || b.contains(document.activeElement) || !!$('.drag', b); };
function toastTick() {
  const list = toastList(); if (!list.length) { clearInterval(toast._t); toast._t = null; return; }
  if (!toastOpen()) list.forEach(x => { if ((x._left -= 200) <= 0) toastClose(x); });
}
function toastLay() {
  const box = $('#toast'), list = toastList(), open = toastOpen() && list.length > 1; let y = 0;
  list.forEach((el, i) => {
    el.style.height = ''; const h = el._h = el.offsetHeight;
    if (!open && i) el.style.height = list[0]._h + 'px';
    el.style.zIndex = 50 - i;
    el.style.setProperty('--y', (open ? y : i * 9) + 'px'); el.style.setProperty('--s', open ? 1 : 1 - i * .045); el.style.setProperty('--o', open || i < 3 ? 1 : 0);
    el.classList.toggle('under', !open && i > 0);
    y += h + 8;
  });
  box.classList.toggle('open', open);
  box.style.height = !list.length ? '0' : (open ? y : list[0]._h + Math.min(list.length - 1, 2) * 9) + 'px';
}
function toastClose(el) {
  if (!el || el.classList.contains('out')) return;
  if (el.contains(document.activeElement)) document.activeElement.blur();
  el.classList.add('out'); toastLay(); setTimeout(() => { el.remove(); toastLay(); }, 260);
}
function bindToasts() {
  const box = $('#toast'); let drag = null;
  ['mouseenter', 'mouseleave', 'focusin', 'focusout'].forEach(ev => box.addEventListener(ev, () => setTimeout(toastLay)));
  box.addEventListener('click', e => { if (e.target.closest('.tt-x')) { e.stopPropagation(); toastClose(e.target.closest('.toast')); } });
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('.toast'); if (!el || e.button || e.target.closest('button, a')) return;
    drag = { el, x: e.clientX }; el.setPointerCapture(e.pointerId); el.classList.add('drag');
  });
  box.addEventListener('pointermove', e => { if (drag) { const d = e.clientX - drag.x; drag.el.style.setProperty('--dx', (d > 0 ? d : d * .2) + 'px'); } });
  const end = e => {
    if (!drag) return; const { el, x } = drag; drag = null; el.classList.remove('drag');
    if (e.type === 'pointerup' && e.clientX - x > 90) toastClose(el); else { el.style.setProperty('--dx', '0px'); toastLay(); }
  };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
}

async function call(name, ...args) {
  try { return await api[name](...args); }
  catch (e) { console.error(e); toast(t('error') + ': ' + esc(e?.message || e), 'bad'); throw e; }
}

function setState(st) {
  if (st) S = st;
  LANG = ['uk', 'en'].includes(S.settings.lang) ? S.settings.lang : 'ru';
  markDuplicates();
  scheduleIndex();
  const nowComplete = new Set(S.reports.filter(r => r.complete).map(r => r.id));
  const fresh = prevComplete ? [...nowComplete].filter(id => !prevComplete.has(id)) : [];
  prevComplete = nowComplete;
  renderAll();
  updateTray();
  calAutoSync();
  fresh.forEach(id => onReportCompleted(findReport(id)));
}

/* ---------- Трей: подсказка со сводкой и подписи меню ---------- */
function trayCounts() {
  let late = 0, wait = 0;
  for (const r of S.reports) for (const s of r.services) {
    if (s.done || s.received_date) continue;
    wait++; if (s.overdue) late++;
  }
  return { late, wait };
}
function updateTray() {
  const { late, wait } = trayCounts();
  const tip = `${t('appShort')}\n${t('trayTip', late, wait)}`;
  const key = tip + LANG;
  if (updateTray._k === key) return;
  updateTray._k = key;
  api.tray_update(tip, t('trayOpen'), t('trayCheck'), t('trayQuit')).catch(() => { });
}
/** «Проверить сроки» из меню трея: сводка приходит всегда, без ограничения «раз в день». */
async function trayCheck() {
  setState(await call('get_state'));
  const list = [];
  for (const r of S.reports) for (const s of r.services) {
    if (s.done || s.received_date) continue;
    list.push({ r, s, el: s.open_days ?? 0 });
  }
  list.sort((a, b) => b.el - a.el);
  const { late } = trayCounts();
  const body = list.length
    ? list.slice(0, 4).map(x => `${x.s.overdue ? '⚠ ' : ''}${x.s.name} — ${reportName(x.r)} (${t('days', x.el)})`).join('\n') + (list.length > 4 ? '\n' + t('more', list.length - 4) : '')
    : t('trayAllDone');
  try { await api.notify(t('trayTip', late, list.length), body); } catch (e) { console.warn('notify', e); }
}

/* ================= Дата рапорта из названия ================= */
const DATE_RE = /(?<!\d)(\d{1,2})[._\-\/ ](\d{1,2})[._\-\/ ](\d{4}|\d{2})(?!\d)|(?<!\d)(\d{4})[._\-\/](\d{1,2})[._\-\/](\d{1,2})(?!\d)/;
/** Первая дата в тексте: 18.10.2025, 18_10_2025, 18-10-25, 2025-10-18 … → '2025-10-18'. */
function parseDate(text) {
  const m = DATE_RE.exec(String(text || ''));
  if (!m) return null;
  let d, mo, y;
  if (m[1]) { d = +m[1]; mo = +m[2]; y = +m[3]; if (m[3].length === 2) y += 2000; }
  else { y = +m[4]; mo = +m[5]; d = +m[6]; }
  if (mo < 1 || mo > 12 || d < 1 || y < 1990 || y > 2100) return null;
  const dt = new Date(y, mo - 1, d);
  return dt.getDate() === d ? iso(dt) : null;
}
/** Дата рапорта: из номера, темы или имени файла рапорта (второй слой календаря). */
function docDate(r) {
  if (r._doc === undefined) r._doc = [r.number, r.title, ...r.files.map(f => f.name)].map(parseDate).find(Boolean) || null;
  return r._doc;
}
const docMode = () => ui.calMode === 'doc';
/** Кнопка с датой рапорта: переход в календарь рапортов на эту дату. */
function docJump(r) {
  const d = docDate(r);
  return d ? `<button class="ddate-t" data-jump="doc:${d}" title="${t('jumpDoc')}">${svgIc('cal')}<span>${hl(ru(d))}</span></button>` : '';
}
/** Переход к дате в календаре: 'doc' — календарь рапортов, 'sent' — обычный. */
function jumpTo(mode, date) {
  closeDetail(); closeDash(); hidePopover();
  const view = mode === 'doc' ? 'doccal' : 'calendar';
  if (ui.view !== view) go(view);
  ui.selected = date;
  ui.month = firstOfMonth(parse(date));
  if (mode === 'doc') ui.docPanel = 'day';
  ui.animate = true; renderCalendar(); ui.animate = false;
}

/* ================= Поиск по содержимому файлов ================= */
async function runContentSearch() {
  const qq = q();
  if (qq.length < 2) { ui.content.q = ''; ui.content.hits = new Map(); renderSearchDrop(); return; }
  let res;
  try { res = await api.search_content(ui.query); } catch (e) { console.warn('search_content', e); return; }
  if (q() !== qq) return;   // пока искали, запрос изменился
  ui.content = { ...ui.content, ...res, q: qq, hits: new Map(res.hits.map(h => [h.path, h])) };
  renderAll();
  renderSearchDrop();
}

/** Кому принадлежит файл: рапорт, служба или приказ (по пути в нижнем регистре). */
function fileOwners() {
  const map = new Map();
  const add = (f, r, what) => { const k = f.path.toLowerCase(); if (!map.has(k)) map.set(k, []); map.get(k).push({ f, r, what }); };
  for (const r of S.reports) {
    r.files.forEach(f => add(f, r, t('dgReportFiles')));
    r.order_files.forEach(f => add(f, r, t('order')));
    r.services.forEach(s => s.files.forEach(f => add(f, r, s.name)));
  }
  return map;
}

/** Выпадающий список под поиском: в каких файлах найдено и фрагмент текста. */
function renderSearchDrop() {
  const box = $('#searchDrop');
  if (!q() || q().length < 2 || document.activeElement !== $('#search')) { box.classList.add('hidden'); return; }
  const c = ui.content;
  const status = c.running || c.progress
    ? `<span class="sd-busy">⟳ ${c.progress ? t('sdIndexing', c.progress.done, c.progress.total) : t('sdIndexingShort')}</span>`
    : `<span>${t('sdIndexed', c.indexed, c.no_text)}</span>`;
  let body;
  if (c.q !== q()) body = `<div class="sd-empty">${t('sdSearching')}</div>`;
  else if (!c.hits.size) body = `<div class="sd-empty">${t('sdNone')}</div>`;
  else {
    const owners = fileOwners();
    body = [...c.hits.values()].sort((a, b) => b.count - a.count).slice(0, 40).map(h => {
      const own = owners.get(h.path) || [];
      const f = own[0]?.f, name = f ? f.name : h.path.split(/[\\/]/).pop();
      const where = own.map(o => `${esc(reportName(o.r))} · ${esc(o.what)}`).join('<br>');
      return `<div class="sd-item" ${own[0] ? `data-sd-open="${own[0].r.id}"` : ''} title="${esc(f?.path || h.path)}">
        <div class="sd-top"><span class="sd-name">📄 ${hl(name)}</span>${h.ocr ? `<span class="sd-ocr">${t('sdOcr')}</span>` : ''}${h.count > 1 ? `<span class="sd-count">×${h.count}</span>` : ''}
          ${f ? `<button class="sd-open" data-sd-file="${esc(f.path)}" title="${t('sdOpenFile')}">↗</button>` : ''}</div>
        <div class="sd-where">${where || t('sdUnlinked')}</div>
        <div class="sd-snip">${hl(h.snippet)}</div></div>`;
    }).join('');
  }
  box.innerHTML = `<div class="sd-head"><b>${t('sdTitle', c.q === q() ? c.hits.size : '…')}</b>${status}</div><div class="sd-list">${body}</div>
    <div class="sd-foot">${t('sdHint')}</div>`;
  box.classList.remove('hidden');
}

/** После изменений — проверить новые файлы (в фоне, не чаще раза в 2 с). */
function scheduleIndex() {
  clearTimeout(scheduleIndex._t);
  scheduleIndex._t = setTimeout(() => api.index_files().catch(() => { }), 2000);
}

/* ================= Поиск ================= */
function q() { return ui.query.trim().toLowerCase(); }
function has(text) { const x = q(); return !!x && String(text ?? '').toLowerCase().includes(x); }
/** Файл найден по содержимому (текст внутри совпал с запросом). */
function fileHit(f) { return !!q() && ui.content.q === q() && ui.content.hits.has(f.path.toLowerCase()); }
function reportHit(r) { return [r.number, r.title, r.note, ...(r.tags || []), ru(r.sent_date), docDate(r) && ru(docDate(r)), r.order_date && ru(r.order_date), ...r.files.map(f => f.name), ...r.order_files.map(f => f.name)].some(has) || r.files.some(fileHit) || r.order_files.some(fileHit); }
function serviceHit(s) { return [s.name, s.note, s.received_date && ru(s.received_date), ...s.files.map(f => f.name)].some(has) || s.files.some(fileHit); }
/** Рапорт виден, если совпал он сам или хотя бы одна служба. */
function matches(r) { return tagOk(r) && (!q() || reportHit(r) || r.services.some(serviceHit)); }
/** Какие службы показывать: все — если совпал рапорт целиком, иначе только совпавшие. */
function visibleServices(r) { return !q() || reportHit(r) ? r.services : r.services.filter(serviceHit); }
/** Текст с подсветкой найденного. */
function hl(text) {
  const x = q();
  if (!x) return esc(text);
  // делим исходный текст, а экранируем уже части: иначе «amp» или «quot» нашлись бы внутри &amp; и &quot;
  return String(text ?? '').split(new RegExp(`(${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
}

/** «07.12.2026 15:17» — когда собран пакет. */
function packedAt(r) { return r.packed_at ? ru(r.packed_at.slice(0, 10)) + ' ' + r.packed_at.slice(11, 16) : ''; }

function statusOf(r) { return r.complete ? 'done' : r.overdue ? 'late' : 'open'; }
function statusBadge(r) {
  if (r.complete) return `<span class="badge done">${t('stBadgeDone')}</span>`;
  if (!r.services.length) return `<span class="badge warn">${t('stBadgeNoSvc')}</span>`;
  if (r.overdue) return `<span class="badge late">${t('stBadgeLate')}</span>`;
  return `<span class="badge open">${t('stBadgeOpen')}</span>`;
}
/** Уровень готовности для цвета: 100% зелёный, ≥75% оранжевый, ≥50% жёлтый, просрочка — красный. */
function reportLevel(r) {
  if (!r.services.length) return null;
  if (r.complete) return 'g100';
  if (r.overdue) return 'late';
  const p = r.done_count / r.services.length;
  return p >= 0.75 ? 'g75' : p >= 0.5 ? 'g50' : 'g0';
}
/** Отметка наказа: зелёная галочка — наказ есть, красная — нет. */
function ordMark(ok, title) { return `<span class="ord-mark ${ok ? 'ok' : 'no'}" title="${esc(title || (ok ? t('orderMarkOk') : t('orderMarkNo')))}">✓</span>`; }
function orderChip(r) {
  if (!r.has_order) return `<span class="svc-chip order-chip missing">${svgIc('order')}<span>${t('orderNo')}</span></span>`;
  const n = r.order_files.length;
  return `<span class="svc-chip order-chip ok ${q() && r.order_files.some(f => has(f.name)) ? 'hit' : ''}" data-files="ord:${r.id}" title="${esc(r.order_files.map(f => f.name).join('\n'))}">${svgIc('order')}<span>${hl(n === 1 ? r.order_files[0].name : t('order'))}</span>${n > 1 ? `<small class="muted">×${n}</small>` : ''}</span>`;
}
const LEVEL_RANK = { late: 5, g0: 4, g50: 3, g75: 2, g100: 1 };
const LEVEL_CLASS = { late: 'late', g0: '', g50: 'p50', g75: 'p75', g100: 'done' };

/* ================= Рендер ================= */
const TITLES = { home: 'navHome', calendar: 'navCalendar', doccal: 'navDocCal', reports: 'navReports', analytics: 'navAnalytics', settings: 'navSettings' };

/* Перерисовка не должна отбирать начатое: пока человек печатает примечание или дату, окно может обновиться
   (сохранилось соседнее поле, пришли сканы, прошло 15 минут). Запоминаем курсор и недописанный текст, потом возвращаем. */
const KEEP_IN = ['#detail', '#settingsBody', '#homeBody', '#anBody', '#dayPanel', '#dash'];
const keepable = el => /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio|file|range|color|button|submit)$/.test(el.type);
const keepText = el => dtIs(el) ? dtText(el) : el.value;
const keepDef = el => dtIs(el) ? (el.defaultValue ? ru(el.defaultValue) : '') : el.defaultValue;
const keepKey = el => el.id || [el.tagName, el.name, el.className.replace(/\b(dt|dt-bad|dp-open|gl-open)\b/g, '').trim(), JSON.stringify(el.dataset), el.closest('[data-ctl]')?.dataset.ctl, el.closest('[data-dir]')?.dataset.dir].join('|');
function keepTake() {
  const list = new Map(), act = document.activeElement;
  for (const sel of KEEP_IN) for (const el of $$(`${sel} input, ${sel} textarea`)) {
    if (!keepable(el)) continue;
    const focus = el === act, val = keepText(el), def = keepDef(el);
    if (focus || val !== def) list.set(keepKey(el), { val, def, focus, a: focus && el.type !== 'number' ? el.selectionStart : null, b: focus && el.type !== 'number' ? el.selectionEnd : null });
  }
  return list;
}
function keepBack(list, sels = KEEP_IN) {
  if (!list?.size) return;
  for (const sel of sels) for (const el of $$(`${sel} input, ${sel} textarea`)) {
    if (!keepable(el)) continue;
    if (el.type === 'date') dtUpgrade(el);
    const key = keepKey(el), k = list.get(key); if (!k) continue;
    list.delete(key);
    const def = keepDef(el);
    // в базе уже другое значение — показываем его, если только человек не продолжает печатать дальше
    if (k.val !== def && k.val !== k.def && (def === k.def || (k.focus && def && k.val.startsWith(def)))) {
      if (dtIs(el)) dtPut(el, k.val);
      else {
        el.value = k.val;
        if (k.focus) {   // браузер не считает такой текст введённым: при уходе с поля сообщаем о нём сами
          let sent = false;
          el.addEventListener('change', () => { sent = true; });
          el.addEventListener('blur', () => { if (!sent && !ui.rendering && el.value !== el.defaultValue) el.dispatchEvent(new Event('change', { bubbles: true })); });
        }
      }
    }
    if (k.focus && document.activeElement !== el) {
      el._kept = true; el.focus({ preventScroll: true });
      if (k.a != null) try { el.setSelectionRange(k.a, k.b); } catch { }
    }
  }
}
function renderAll() {
  const kept = keepTake(), rep = ui.openReportId;
  ui.rendering = true;
  try { renderAllNow(kept); } finally { ui.rendering = false; }
  if (rep === ui.openReportId) keepBack(kept);
}
// поле исчезает вместе со старой разметкой — это не конец ввода
window.addEventListener('change', e => { if (ui.rendering && e.isTrusted) e.stopImmediatePropagation(); }, true);
function renderAllNow(kept) {
  ui.kept = kept;
  applyI18n();
  applyTheme();
  renderTagBar();
  $('#viewTitle').textContent = t(TITLES[ui.view]);
  $('#unitName').textContent = S.settings.unit_name || '';
  $('#tbTitle').textContent = t('appShort');
  $('#tbUnit').textContent = S.settings.unit_name ? '· ' + S.settings.unit_name : '';
  $$('#langSwitch button').forEach(b => b.classList.toggle('active', b.dataset.lang === LANG));
  document.body.classList.toggle('searching', !!q());
  renderLogo();
  renderStats();
  paintDock();
  renderSearchCount();
  if (ui.view === 'home') renderHome();
  if (ui.view === 'calendar' || ui.view === 'doccal') renderCalendar();
  if (ui.view === 'reports') renderReports();
  if (ui.view === 'analytics') renderAnalytics();
  if (ui.view === 'settings') renderSettings();
  if (ui.openReportId) renderDetail();
  if (ui.dash) renderDash();
  $('#svcNames').innerHTML = S.service_names.map(n => `<option value="${esc(n)}">`).join('');
  ui.animate = false;
  try { window.__TAURI__.window.getCurrentWindow().setTitle(t('appTitle')); } catch { }
}

function renderLogo() {
  const html = emblemUrl ? `<img src="${emblemUrl}" alt="">` : DEFAULT_EMBLEM;
  $('#logo').innerHTML = html;
  $('#tbLogo').innerHTML = html;
}

function renderSearchCount() {
  let el = $('#searchCount');
  if (!el) { el = document.createElement('span'); el.id = 'searchCount'; el.className = 'search-count'; $('.search').appendChild(el); }
  if (!q()) { el.textContent = ''; return; }
  const n = S.reports.filter(matches).reduce((a, r) => a + Math.max(1, visibleServices(r).length), 0);
  el.textContent = t('found', n);
}

function renderStats() {
  const all = S.reports.length;
  const done = S.reports.filter(r => r.complete).length;
  const late = S.reports.filter(r => !r.complete && r.overdue).length;
  const waiting = S.reports.reduce((a, r) => a + r.services.filter(s => !s.done).length, 0);
  const noOrder = S.reports.filter(r => !r.has_order).length;
  const html = `
    <button class="stat" data-rfilter="all" title="${esc(t('showList'))}"><span>${t('stReports')}</span><b data-count="${all}">${all}</b></button>
    <button class="stat" data-rfilter="done" title="${esc(t('showList'))}"><span>${t('stDone')}</span><b style="color:var(--done)" data-count="${done}">${done}</b></button>
    <button class="stat" data-rfilter="open" title="${esc(t('showList'))}"><span>${t('stWaiting')}</span><b style="color:var(--recv)" data-count="${waiting}">${waiting}</b></button>
    <button class="stat" data-rfilter="late" title="${esc(t('showList'))}"><span>${t('stLate')}</span><b style="color:var(--late)" data-count="${late}">${late}</b></button>
    <button class="stat" data-rfilter="noorder" title="${esc(t('showList'))}"><span>${t('stNoOrder')}</span><b style="color:var(--order)" data-count="${noOrder}">${noOrder}</b></button>`;
  const box = $('#sideStats');
  if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; countUp(box); }
  renderSideServices();
}

/** Сводка по службам: сколько рапортов, получено, ждём, просрочено, средний срок. */
function serviceSummary(reports, all = false) {
  const by = new Map();
  for (const r of reports) for (const s of (q() && !all ? visibleServices(r) : r.services)) {
    const key = s.name.trim().toUpperCase();
    let g = by.get(key);
    if (!g) by.set(key, g = { name: s.name, total: 0, got: 0, wait: 0, late: 0, sum: 0, cnt: 0, items: [] });
    g.total++;
    if (s.done || s.received_date) { g.got++; if (s.days != null) { g.sum += s.days; g.cnt++; } } else { g.wait++; if (s.overdue) g.late++; }
    g.items.push({ r, s });
  }
  return [...by.values()].map(g => ({ ...g, avg: g.cnt ? g.sum / g.cnt : null }))
    .sort((a, b) => b.late - a.late || b.wait - a.wait || a.name.localeCompare(b.name));
}

/* ---------- Боковая панель: разбивка по службам (сворачивается) ---------- */
function renderSideServices() {
  let box = $('#sideSvc');
  if (!box) { box = document.createElement('div'); box.id = 'sideSvc'; box.className = 'side-svc'; $('#sideStats').after(box); }
  const list = serviceSummary(S.reports, true);
  const active = q().trim().toUpperCase();
  const rows = list.map(g => {
    const pct = g.total ? Math.round(g.got / g.total * 100) : 0;
    return `<button class="ss-row ${g.late ? 'late' : g.wait ? '' : 'ok'} ${active === g.name.trim().toUpperCase() ? 'active' : ''}" data-svc-search="${esc(g.name)}" title="${esc(t('ssTip', g.got, g.total, g.wait, g.late))}">
      <span class="ss-name">${esc(g.name)}</span>
      <span class="ss-num">${g.late ? `<i class="ss-late">${g.late}</i>` : ''}${g.got}/${g.total}</span>
      <span class="ss-bar"><i style="width:${pct}%"></i></span></button>`;
  }).join('');
  const lateSvc = list.filter(g => g.late).length;
  const html = `<button class="ss-head" data-side-svc>${t('ssTitle')}<span class="muted">${list.length}</span>${lateSvc ? `<i class="ss-late">${lateSvc}</i>` : ''}<span class="dg-chev">›</span></button>
    <div class="ss-body"><div class="ss-inner">${rows || `<div class="muted small">${t('nothingFound')}</div>`}</div></div>`;
  box.classList.toggle('open', ui.sideSvcOpen);
  if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
}

/* ---------- Плашка службы и меню файлов ---------- */
function svcChip(s, extra = '') {
  const cls = [s.done ? 'ok' : s.overdue ? 'late' : '', s.files.length ? '' : 'nofile', q() && serviceHit(s) ? 'hit' : '', extra].join(' ');
  const n = s.files.length;
  return `<span class="svc-chip ${cls}" data-files="svc:${s.id}" title="${n ? esc(s.files.map(f => f.name).join('\n')) : t('noFiles')}">
    ${svgIc(n ? 'file' : 'fileNone')}<span>${hl(s.name)}</span>${n > 1 ? `<small class="muted">×${n}</small>` : ''}</span>`;
}

function showFiles(anchor, key) {
  const [kind, idStr] = key.split(':'), id = +idStr;
  let files, title;
  if (kind === 'svc') { const x = findService(id); if (!x) return; files = x.s.files; title = x.s.name; }
  else if (kind === 'ord') { const r = findReport(id); if (!r) return; files = r.order_files; title = t('order') + ' · ' + reportName(r); }
  else { const r = findReport(id); if (!r) return; files = r.files; title = reportName(r); }
  if (!files.length) return toast(t('noFiles') + ': ' + esc(title));
  const pv = $('#popover');
  pv.innerHTML = `<div class="pv-t">${esc(t('filesOf', title))}</div>` + files.map(f => `
    <div class="pv-row" title="${esc(f.path)}">
      <button class="pv-open" data-openfile="${esc(f.path)}">${f.exists ? '📄' : '⚠'}<span>${esc(f.name)}</span></button>
      <button class="pv-folder" data-folder="${esc(f.path)}" title="${t('showInFolder')}">📂</button>
    </div>`).join('');
  pv.classList.remove('hidden');
  const r = anchor.getBoundingClientRect(), w = pv.offsetWidth, h = pv.offsetHeight;
  pv.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  pv.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
}
function hidePopover() { $('#popover').classList.add('hidden'); }

/* ---------- Календарь ---------- */
function eventsByDay() {
  const map = {};
  const add = (d, e) => (map[d] ||= []).push(e);
  for (const r of S.reports) {
    if (!matches(r)) continue;
    if (docMode()) { if (docDate(r)) add(docDate(r), { type: 'doc', r }); continue; }
    add(r.sent_date, { type: 'sent', r });
    for (const s of visibleServices(r)) if (s.received_date) add(s.received_date, { type: 'recv', r, s });
    if (r.has_order && r.order_date) add(r.order_date, { type: 'order', r });
  }
  return map;
}
function chipClass(e) {
  if (e.type === 'sent' || e.type === 'doc') return e.r.complete ? 'done' : e.r.overdue ? 'late' : 'sent';
  if (e.type === 'order') return 'order';
  return e.s.done ? (e.r.complete ? 'done' : 'recv') : 'late';
}
function chipText(e) {
  const n = (e.r.number ? '№' + e.r.number : ru(e.r.sent_date).slice(0, 5)) + dupShort(e.r);
  if (e.type === 'order') return `⚖ ${n} · ${t('evOrder')}`;
  if (e.type === 'doc') return `📄 ${e.r.number && !parseDate(e.r.number) ? '№' + e.r.number + dupShort(e.r) : (e.r.title ? e.r.title + dupShort(e.r) : n)} · ↗${ru(e.r.sent_date).slice(0, 5)}`;
  return e.type === 'sent' ? `↗ ${n}` : `↙ ${n} · ${e.s.name}`;
}

function renderCalendar() {
  renderRangeSwitch();
  if (ui.calRange === 'week') return renderWeek();
  $('#calGrid').classList.remove('week');
  const m = ui.month;
  $('#calMonth').textContent = `${t('months')[m.getMonth()]} ${m.getFullYear()}`;
  $('#calDow').innerHTML = t('dow').map(d => `<span>${d}</span>`).join('');
  const start = new Date(m); start.setDate(1 - ((m.getDay() + 6) % 7));
  const map = eventsByDay();
  let html = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = iso(d);
    const ev = map[key] || [];
    const cls = ['day'];
    if (d.getMonth() !== m.getMonth()) cls.push('other');
    if (d.getDay() === 0 || d.getDay() === 6) cls.push('weekend');
    if (key === S.today) cls.push('today');
    if (key === ui.selected) cls.push('selected');
    if (ev.length) cls.push('has-ev');
    if (q() && ev.length) cls.push('hit-day');
    // цвет ячейки — по готовности рапортов, отправленных в этот день
    const sent = ev.filter(e => e.type === (docMode() ? 'doc' : 'sent')).map(e => e.r);
    if (sent.length > 1) {
      // несколько рапортов за день: ячейка растягивается, у каждого рапорта свой блок и своя кнопка перехода
      cls.push('multi');
      if (sent.length >= 4) cls.push('dense');   // много рапортов — блоки в одну строку
      const ids = new Set(sent.map(r => r.id));
      const blocks = sent.map(r => {
        const lvl = reportLevel(r) || 'g0', n = r.services.length, p = n ? Math.round(r.done_count / n * 100) : 0;
        const second = docMode() ? r.sent_date : docDate(r);
        const jump = second ? `<button class="ddate ${docMode() ? 'sent' : ''}" data-jump="${docMode() ? 'sent' : 'doc'}:${second}"
          title="${esc((docMode() ? t('jumpSent') : t('jumpDoc')) + ': ' + ru(second))}">${docMode() ? '↗ ' : ''}${ru(second).slice(0, 5)}<span class="dd-y">.${ru(second).slice(8)}</span></button>` : '';
        const got = ev.filter(e => e.type === 'recv' && e.r.id === r.id).length;
        const hit = q() && reportHit(r) ? ' hit' : '';
        return `<div class="rblock lv-${lvl}${hit}" data-rb="${r.id}" style="--p:${p}%" title="${esc(reportName(r) + (r.title ? '\n' + r.title : '') + ' · ' + p + '%')}">
          <div class="rb-top">${jump}<span class="rb-pct">${p}%</span>${ordMark(r.has_order)}</div>
          <div class="rb-name">${r._dup ? `<span class="dup-badge" title="${esc(t('dupTitle', r._dup.i, r._dup.n))}">${r._dup.i}/${r._dup.n}</span>` : ''}${hl(r.number && !parseDate(r.number) ? '№' + r.number : r.title || reportName(r))}${got ? `<small> · ↙${got}</small>` : ''}</div>
          <div class="rb-bar"><i style="width:${Math.max(p, 3)}%"></i></div></div>`;
      }).join('');
      // события других рапортов (получение, наказ), не отправленных в этот день
      const rest = ev.filter(e => !ids.has(e.r.id));
      const shownRest = rest.slice(0, 2).map(e => `<div class="chip ${chipClass(e)}"${e.r ? ` data-rid="${e.r.id}"` : ''} title="${esc(chipText(e))}">${hl(chipText(e))}</div>`).join('');
      const moreRest = rest.length > 2 ? `<div class="chip more">${t('more', rest.length - 2)}</div>` : '';
      html += `<div class="${cls.join(' ')}" data-date="${key}" style="--i:${i}">
        <div class="dhead"><div class="num">${d.getDate()}</div><span class="rb-count" title="${t('nReports', sent.length)}"><b>${sent.length}</b><span> ${t('nRepShort')}</span></span></div>
        ${blocks}${shownRest}${moreRest}</div>`;
      continue;
    }
    // вторая дата: в обычном календаре — дата рапорта, в календаре рапортов — дата отправки
    const second = [...new Set(sent.map(r => docMode() ? r.sent_date : docDate(r)).filter(Boolean))];
    const dd = second.length ? `<button class="ddate ${docMode() ? 'sent' : ''}" data-jump="${docMode() ? 'sent' : 'doc'}:${second[0]}"
      title="${esc((docMode() ? t('jumpSent') : t('jumpDoc')) + ': ' + second.map(ru).join(', '))}">${docMode() ? '↗ ' : ''}${ru(second[0]).slice(0, 5)}<span class="dd-y">.${ru(second[0]).slice(8)}</span>${second.length > 1 ? ' +' + (second.length - 1) : ''}</button>` : '';
    let level = null, done = 0, total = 0;
    for (const r of sent) {
      const l = reportLevel(r);
      if (l && (!level || LEVEL_RANK[l] > LEVEL_RANK[level])) level = l;
      done += r.done_count; total += r.services.length;
    }
    if (level) cls.push('st-' + level);
    const pct = total ? Math.round(done / total * 100) : 0;
    const bar = level ? `<div class="pbar"><i style="width:${Math.max(pct, 4)}%"></i></div><span class="pct pct-b">${pct}%</span>` : '';
    // наказ по рапортам, отправленным в этот день: плашка под службами и галочка на всю ячейку
    const withOrder = sent.filter(r => r.has_order).length;
    const allOrder = sent.length && withOrder === sent.length;
    let ordChip = '';
    if (sent.length) {
      const txt = sent.length > 1 ? t('orderOf', withOrder, sent.length) : allOrder ? `${t('order')}${sent[0].order_date ? ' ' + ru(sent[0].order_date).slice(0, 5) : ''}` : t('orderNo');
      ordChip = `<div class="chip ${allOrder ? 'ord-ok' : 'ord-no'}" title="${esc(txt)}">⚖ ${esc(txt)}</div>`;
    }
    const top = sent.length ? `<div class="dtop">${ordMark(allOrder)}</div>` : '';
    const slots = ordChip ? 2 : 3;
    const shown = ev.slice(0, slots).map(e => {
      const hit = q() && (e.type === 'recv' ? serviceHit(e.s) : reportHit(e.r)) ? ' hit' : '';
      return `<div class="chip ${chipClass(e)}${hit}" ${e.type === 'sent' ? `data-drag="${e.r.id}"` : ''}${e.r ? ` data-rid="${e.r.id}"` : ''} title="${esc(chipText(e))}">${hl(chipText(e))}</div>`;
    }).join('');
    const more = ev.length > slots ? `<div class="chip more">${t('more', ev.length - slots)}</div>` : '';
    html += `<div class="${cls.join(' ')}" data-date="${key}" style="--i:${i}"><div class="dhead"><div class="num">${d.getDate()}</div>${dd}</div>${top}${shown}${ordChip}${more}${bar}</div>`;
  }
  const grid = $('#calGrid');
  grid.innerHTML = html;
  grid.classList.remove('anim', 'slide-left', 'slide-right');
  if (ui.animate || ui.calDir) {
    void grid.offsetWidth;
    grid.classList.add(ui.calDir ? 'slide-' + ui.calDir : 'anim');
    ui.calDir = '';
  }
  renderDayPanel();
}

/** Рапорты выбранного дня, сгруппированные: отправка и полученные ведомости одного рапорта — в одной карточке. */
function dayGroups(date) {
  const groups = [];
  for (const r of S.reports) {
    if (!matches(r)) continue;
    const svcs = visibleServices(r);
    if (docMode()) { if (docDate(r) === date) groups.push({ r, sent: true, recv: [], svcs, ord: false }); continue; }
    const sent = r.sent_date === date;
    const recv = svcs.filter(s => s.received_date === date);
    const ord = r.has_order && r.order_date === date;
    if (sent || recv.length || ord) groups.push({ r, sent, recv, svcs, ord });
  }
  return groups;
}

function docTabs() {
  return `<div class="seg panel-tabs"><button data-dpanel="years" class="${ui.docPanel === 'years' ? 'active' : ''}">${t('tabYears')}</button>
    <button data-dpanel="day" class="${ui.docPanel === 'day' ? 'active' : ''}">${t('tabDay')}</button></div>`;
}

/** Сводка календаря рапортов: все даты рапортов, по годам и месяцам. */
function renderYears() {
  const list = S.reports.filter(matches);
  const dated = list.filter(docDate).sort((a, b) => docDate(b).localeCompare(docDate(a)) || b.id - a.id);
  const none = list.filter(r => !docDate(r));
  const years = {};
  for (const r of dated) (years[docDate(r).slice(0, 4)] ||= []).push(r);
  let html = '';
  for (const [y, rs] of Object.entries(years).sort((a, b) => b[0].localeCompare(a[0]))) {
    const open = !ui.yearsClosed.has(y);
    const dates = new Set(rs.map(docDate)).size;
    let body = '', lastM = '';
    for (const r of rs) {
      const d = docDate(r), m = d.slice(5, 7);
      if (m !== lastM) { body += `<div class="yr-month">${t('months')[+m - 1]}</div>`; lastM = m; }
      const lvl = reportLevel(r);
      body += `<button class="yr-row ${d === ui.selected ? 'active' : ''}" data-goto="${d}" title="${esc(r.title || reportName(r))}">
        <span class="yr-date">${ru(d).slice(0, 5)}</span><i class="dot ${{ late: 'late', g0: 'sent', g50: 'p50', g75: 'p75', g100: 'done' }[lvl] || 'sent'}"></i>
        <span class="yr-name">${hl(r.number && !parseDate(r.number) ? reportName(r) : (r.title ? r.title + dupSuffix(r) : reportName(r)))}</span>${ordMark(r.has_order)}</button>`;
    }
    html += `<div class="yr ${open ? 'open' : ''}">
      <button class="yr-head" data-year="${y}"><b>${y}</b><span class="muted small">${t('yrCount', rs.length, dates)}</span><span class="dg-chev">›</span></button>
      <div class="yr-body"><div class="yr-inner">${body}</div></div></div>`;
  }
  if (!dated.length) html += `<div class="empty">${t('noDocDates')}</div>`;
  if (none.length) html += `<div class="yr-none"><div class="dg-label">${t('noDocDateList', none.length)}</div>
    ${none.map(r => `<button class="yr-row" data-open="${r.id}"><span class="yr-date">—</span><span class="yr-name">${hl(reportName(r))}${r.title ? ' · ' + hl(r.title) : ''}</span></button>`).join('')}</div>`;
  return html;
}

function renderDayPanel() {
  if (docMode() && ui.docPanel === 'years') {
    $('#dayPanel').innerHTML = docTabs() + `<div class="muted small">${t('docCalHint')}</div>` + renderYears();
    return;
  }
  if (!daySelected()) { $('#dayPanel').innerHTML = (docMode() ? docTabs() : '') + renderMonthList(); return; }
  const d = parse(ui.selected);
  if (ui.expandedDate !== ui.selected) { ui.expanded = new Set(); ui.expandedDate = ui.selected; }
  const groups = dayGroups(ui.selected);
  let html = (docMode() ? docTabs() : '') + `<button class="back-month" data-month-list>‹ ${t('monthAll', t('months')[ui.month.getMonth()])}</button><h3>${d.getDate()} ${t('monthsGen')[d.getMonth()]}</h3><div class="muted small">${t('weekdays')[d.getDay()]}, ${d.getFullYear()}</div>
    ${docMode() ? `<div class="muted small">${t('docCalHint')}</div>` : `<button class="btn primary sm" data-new-on="${ui.selected}" style="align-self:flex-start">＋ ${t('reportOnDate')}</button>`}`;
  if (!groups.length) html += `<div class="empty">${t('noEvents')}</div>`;
  groups.forEach(({ r, sent, recv, svcs, ord }, i) => {
    const open = groups.length === 1 || !!q() || ui.expanded.has(r.id);
    const lvl = reportLevel(r);
    const total = r.services.length, pct = total ? r.done_count / total * 100 : 0;
    const rows = (sent ? svcs : recv).map(s => {
      const when = s.received_date ? `${ru(s.received_date)} · ${s.days} ${t('dShort')}` : t('waitingN', s.open_days ?? 0);
      return `<div class="dg-row">${svcChip(s)}<span class="when" style="${!s.received_date && s.overdue ? 'color:var(--late)' : ''}">${when}</span></div>`;
    }).join('');
    const reportFiles = sent && r.files.length
      ? `<div class="dg-label">${t('dgReportFiles')}</div><div class="dg-row"><span class="svc-chip ${q() && reportHit(r) ? 'hit' : ''}" data-files="rep:${r.id}">${svgIc('file')}<span>${hl(r.files.length === 1 ? r.files[0].name : reportName(r))}</span>${r.files.length > 1 ? `<small class="muted">×${r.files.length}</small>` : ''}</span></div>` : '';
    html += `<div class="dgroup ${LEVEL_CLASS[lvl] || ''} ${open ? 'open' : ''}" style="--i:${i}">
      <div class="dg-head" data-toggle="${r.id}">
        <div class="dg-name">${ordMark(r.has_order)}<span>${dupBadge(r)}${hl(reportName(r, false))}</span>${r.complete ? '<span class="badge done">✓</span>' : ''}</div>
        <span class="dg-chev">›</span>
        <div class="dg-sub">${docMode() ? `<button class="ddate-t sent" data-jump="sent:${r.sent_date}" title="${t('jumpSent')}">${svgIc('send')}<span>${ru(r.sent_date)}</span></button>` : sent ? `<span>↗ ${t('lgSent')}</span>` : ''}${!docMode() && docDate(r) ? `${docJump(r)}` : ''}${recv.length ? `<span>↙ ${t('recvN', recv.length)}</span>` : ''}${ord ? `<span style="color:var(--order)">⚖ ${t('evOrder')}</span>` : ''}
          <div class="mini-progress"><i style="width:${pct}%"></i></div><span>${r.done_count}/${total}</span></div>
      </div>
      <div class="dg-body"><div class="dg-inner">
        ${r.title ? `<div class="muted small" style="padding:0 12px 6px">${hl(r.title)}</div>` : ''}
        <div class="dg-list">${reportFiles}${rows ? `<div class="dg-label">${t('dgServices')}</div>${rows}` : ''}
          <div class="dg-label">${t('order')}</div>
          <div class="dg-row order-row">${orderChip(r)}${r.has_order
            ? `<span class="when">${r.order_date ? ru(r.order_date) + (r.order_days != null ? ' · ' + r.order_days + ' ' + t('dShort') : '') : ''}</span>`
            : `<button class="btn sm" data-pick="order:${r.id}">＋ ${t('attachOrder')}</button>`}</div></div>
        <div class="dg-actions"><button class="btn sm" data-dash="${r.id}">${t('openDash')}</button><button class="btn sm ghost" data-open="${r.id}">${t('openCardShort')}</button></div>
      </div></div>
    </div>`;
  });
  $('#dayPanel').innerHTML = html;
}

/** Выбран ли день в показанном месяце (иначе справа — список рапортов за месяц). */
function daySelected() {
  if (!ui.selected) return false;
  const d = parse(ui.selected);
  return d.getFullYear() === ui.month.getFullYear() && d.getMonth() === ui.month.getMonth();
}

/** Свёрнутые дни в списке месяца (хранятся между запусками, только последние 300). */
function saveMlFold() {
  localStorage.setItem('mlFold', JSON.stringify([...ui.mlFold].slice(-300)));
}

/** Все рапорты месяца, сгруппированные по датам (дата отправки или дата рапорта — по календарю). */
function renderMonthList() {
  const y = ui.month.getFullYear(), m = ui.month.getMonth();
  const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
  const dateOf = r => docMode() ? docDate(r) : r.sent_date;
  const list = S.reports.filter(matches).filter(r => (dateOf(r) || '').startsWith(prefix))
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.id - b.id);
  const byDate = new Map();
  for (const r of list) { const d = dateOf(r); if (!byDate.has(d)) byDate.set(d, []); byDate.get(d).push(r); }
  const cnt = k => list.filter(REPORT_FILTERS[k]).length;
  const allFolded = byDate.size > 0 && [...byDate.keys()].every(d => ui.mlFold.has(d));
  let html = `<div class="ml-title-row"><h3 class="ml-title">${t('months')[m]} ${y}</h3>
    ${byDate.size > 1 ? `<button class="ml-fold-all" data-mlfold-all="${allFolded ? 'open' : 'close'}">${t(allFolded ? 'mlUnfoldAll' : 'mlFoldAll')}</button>` : ''}</div>
    <div class="muted small">${t(docMode() ? 'monthByDoc' : 'monthBySent', list.length)}</div>
    ${list.length ? `<div class="ml-kpis">
      <span class="done"><b>${cnt('done')}</b>${t('fDone')}</span><span class="open"><b>${cnt('open')}</b>${t('fOpen')}</span>
      <span class="late"><b>${cnt('late')}</b>${t('fLate')}</span><span class="noord"><b>${cnt('noorder')}</b>${t('fNoOrder')}</span></div>` : ''}`;
  if (!list.length) return html + `<div class="empty">${t('monthEmpty')}</div>`;
  let i = 0;
  for (const [date, rs] of byDate) {
    const d = parse(date);
    const folded = ui.mlFold.has(date);
    html += `<div class="ml-group${folded ? ' folded' : ''}" style="--i:${i++}">
      <div class="ml-head">
        <button class="ml-fold" data-mlfold="${date}" aria-expanded="${!folded}" title="${t('mlFoldHint')}"><span class="ml-caret">▾</span><b>${d.getDate()}</b><span>${t('monthsGen')[d.getMonth()]}, ${LANG === 'en' ? t('weekdays')[d.getDay()] : t('weekdays')[d.getDay()].toLowerCase()}</span></button>
        <span class="ml-dots">${rs.map(r => `<i class="${LEVEL_CLASS[reportLevel(r)] || 'open'}"></i>`).join('')}</span>
        <span class="ml-n">${t('nReports', rs.length)}</span>
        <button class="ml-go dg-chev" data-goto="${date}" title="${t('openDay')}">›</button></div>
      <div class="ml-body"><div class="ml-inner">
      ${rs.map(r => {
        const total = r.services.length, pct = total ? Math.round(r.done_count / total * 100) : 0, lvl = reportLevel(r);
        return `<div class="ml-row ${LEVEL_CLASS[lvl] || ''}" data-mday="${date}" data-mrep="${r.id}">
          <div class="ml-top">${ordMark(r.has_order)}<span class="ml-name">${dupBadge(r)}${hl(reportName(r, false))}</span><span class="ml-pct">${pct}%</span></div>
          <div class="ml-sub">${docMode() ? `<button class="ddate-t sent" data-jump="sent:${r.sent_date}" title="${t('jumpSent')}">${svgIc('send')}<span>${ru(r.sent_date)}</span></button>` : docDate(r) ? docJump(r) : ''}
            <span class="muted">${r.done_count}/${total}</span>${r.overdue && !r.complete ? `<span class="ml-late">⚠ ${t('fLate')}</span>` : ''}</div>
          <div class="mini-progress"><i style="width:${pct}%"></i></div></div>`;
      }).join('')}</div></div></div>`;
  }
  return html;
}

/* ---------- Панель даты (графики) ---------- */
function reportsOnDay(date) {
  return dayGroups(date).map(g => g.r.id);
}

function openDash(date, reportId) {
  const ids = reportsOnDay(date);
  if (!ids.length) return;
  ui.dash = { date, reportId: reportId && ids.includes(reportId) ? reportId : ids[0] };
  ui.dashAnim = true;
  $('#dashOverlay').classList.remove('hidden', 'closing');
  renderDash();
}
function closeDash() {
  if (!ui.dash) return;
  ui.dash = null;
  const o = $('#dashOverlay');
  o.classList.add('closing');
  setTimeout(() => { if (!ui.dash) o.classList.add('hidden'); o.classList.remove('closing'); }, 220);
}

function renderDash() {
  const ids = reportsOnDay(ui.dash.date);
  if (!ids.length) return closeDash();
  if (!ids.includes(ui.dash.reportId)) ui.dash.reportId = ids[0];
  const r = findReport(ui.dash.reportId);
  const d = parse(ui.dash.date);
  const n = r.services.length;
  const cnt = { done: 0, dateonly: 0, waiting: 0, late: 0 };
  r.services.forEach(s => cnt[svcStatus(s)]++);
  const pct = n ? Math.round(cnt.done / n * 100) : 0;
  const got = r.services.filter(s => s.days != null);
  const avg = got.length ? (got.reduce((a, s) => a + s.days, 0) / got.length).toFixed(1) : null;
  const wait = Math.max(0, ...r.services.filter(s => s.days == null).map(s => s.open_days || 0));
  const allFiles = r.files.length + r.order_files.length + r.services.reduce((a, s) => a + s.files.length, 0);

  const tabs = ids.length > 1 ? `<div class="seg dash-tabs">${ids.map(id => {
    const x = findReport(id);
    return `<button class="${id === r.id ? 'active' : ''}" data-dash-tab="${id}"><i class="dot ${x.complete ? 'done' : x.overdue ? 'late' : 'sent'}"></i>${esc((x.number ? '№ ' + x.number : ru(x.sent_date)) + dupShort(x))}</button>`;
  }).join('')}</div>` : '';

  $('#dash').innerHTML = `
    <div class="dash-head">
      <div>
        <div class="muted small">${t('dashTitle')} · ${d.getDate()} ${t('monthsGen')[d.getMonth()]} ${d.getFullYear()}</div>
        <h2>${hl(reportName(r))}</h2>
        <div class="muted">${hl(r.title || t('noDescr'))} · ${t('sentOn', ru(r.sent_date))}${docDate(r) ? ` · ${t('docDate')}: ${docJump(r)}` : ''}</div>
      </div>
      <div class="dash-head-act">
        ${statusBadge(r)}
        <button class="btn primary sm" data-open-card="${r.id}">${t('dashOpenCard')} →</button>
        <button class="btn sm ghost" data-dash-close>✕</button>
      </div>
    </div>
    ${tabs}
    <div class="dash-kpis k5">
      <div class="kpi ${r.has_order ? 'ord-ok' : 'ord-no'}"><span>${t('order')}</span><b>${r.has_order ? '✓ ' + (r.order_date ? ru(r.order_date).slice(0, 5) : '') : '✕'}</b></div>
      <div class="kpi"><span>${t('kRecv')}</span><b><span data-count="${cnt.done}">0</span> ${t('of')} ${n}</b></div>
      <div class="kpi"><span>${t('kAvg')}</span><b>${avg != null ? `<span data-count="${avg}">0</span> ${t('dShort')}` : '—'}</b></div>
      <div class="kpi"><span>${t('kLongest')}</span><b>${wait ? `<span data-count="${wait}">0</span> ${t('dShort')}` : '—'}</b></div>
      <div class="kpi"><span>${t('dashFiles')}</span><b data-count="${allFiles}">0</b></div>
    </div>
    <div class="dash-grid">
      <div class="dash-card">
        <div class="dash-card-t">${t('dashStatus')}</div>
        ${donutChart([
          { value: cnt.done, color: CH.colors.done, label: t('dsDone') },
          { value: cnt.dateonly, color: CH.colors.dateonly, label: t('dsDateOnly') },
          { value: cnt.waiting, color: 'rgba(var(--ink-rgb),.28)', label: t('dsWaiting') },
          { value: cnt.late, color: CH.colors.late, label: t('dsLate') },
        ], pct, t('dashProgress'))}
      </div>
      <div class="dash-card">
        <div class="dash-card-t">${t('dashTerms')}${norm() ? ` · ${t('normInfo', t('days', norm()))}` : ''}</div>
        ${termBars(r, norm())}
        <div class="dg-label" style="margin-top:14px">${t('dgServices')}</div>
        <div class="svc-mini" style="margin-top:6px">${r.services.map(s => svcChip(s)).join('')}</div>
        <div class="dg-label" style="margin-top:12px">${t('order')}</div>
        <div class="order-row" style="margin-top:6px">${orderChip(r)}${r.has_order ? (r.order_days != null ? `<span class="muted small">${t('orderAfter', r.order_days)}</span>` : '')
          : `<span class="muted small">${t('orderWait', Math.max(0, r.services.length ? CH.diff(r.sent_date, S.today) : 0))}</span><button class="btn sm" data-pick="order:${r.id}">＋ ${t('attachOrder')}</button>`}</div>
      </div>
    </div>
    <div class="dash-card">
      <div class="dash-card-t">${t('dashTimeline')}</div>
      ${timelineChart(r, norm(), S.today)}
    </div>
    <div class="dash-card">${archiveBlock(r)}</div>`;
  const dash = $('#dash');
  dash.classList.toggle('no-anim', !ui.dashAnim);
  if (ui.dashAnim) countUp(dash); else $$('[data-count]', dash).forEach(el => { el.textContent = el.dataset.count + (el.dataset.suffix || ''); });
  ui.dashAnim = false;
}

/* ---------- Архив ---------- */
function archiveBlock(r) {
  const dir = S.settings.archive_dir;
  let body;
  if (r.packed) {
    body = `<div class="arch-row ok"><button class="arch-ic" data-unpack="${r.id}" title="${t('unpackTitle')}"><span>✓</span></button>
      <div class="grow"><b>${t('archivePacked')}</b>${r.packed_at ? `<span class="packed-at">🕓 ${packedAt(r)}</span>` : ''}<div class="muted small path">${esc(r.archive_path)}</div></div>
      <button class="btn sm" data-open-folder="${esc(r.archive_path)}">📂 ${t('openFolder')}</button></div>`;
  } else if (r.archive_path && r.needs_pack) {
    body = `<div class="arch-row warn"><button class="arch-ic" data-unpack="${r.id}" title="${t('unpackTitle')}">!</button>
      <div class="grow"><b>${t('archiveNeedsUpdate')}</b>${r.packed_at ? `<span class="packed-at muted">${t('packedPrev', packedAt(r))}</span>` : ''}<div class="muted small path">${esc(r.archive_path)}</div></div>
      <button class="btn sm" data-open-folder="${esc(r.archive_path)}">📂</button><button class="btn sm primary" data-pack="${r.id}">${t('packUpdate')}</button></div>`;
  } else if (!dir) {
    body = `<div class="arch-row"><span class="arch-ic">🗀</span><div class="grow muted">${t('archiveNoDir')}</div>
      <button class="btn sm" data-go="settings">${t('goSettings')}</button></div>`;
  } else if (r.complete) {
    body = `<div class="arch-row"><span class="arch-ic">⇪</span><div class="grow"><b>${t('lgDone')}</b><div class="muted small path">${esc(dir)}</div></div>
      <button class="btn sm primary" data-pack="${r.id}">${t('packNow')}</button></div>`;
  } else {
    body = `<div class="arch-row"><span class="arch-ic">⏳</span><div class="grow muted">${t('archiveWaiting')}</div>
      <button class="btn sm ghost" data-pack="${r.id}">${t('packAnyway')}</button></div>`;
  }
  // рапорт и приказ тоже должны лежать в пакете — если их нет, подсказываем и даём прикрепить
  if ((r.archive_path || r.complete) && (!r.files.length || !r.has_order)) {
    const miss = [!r.files.length && t('missReport'), !r.has_order && t('missOrder')].filter(Boolean).join(', ');
    body += `<div class="arch-row warn arch-miss"><span class="arch-ic">!</span>
      <div class="grow"><b>${t('packIncomplete')}</b><div class="muted small">${miss}</div></div>
      ${!r.files.length ? `<button class="btn sm" data-pick="report:${r.id}">＋ ${t('addReport')}</button>` : ''}
      ${!r.has_order ? `<button class="btn sm" data-pick="order:${r.id}">＋ ${t('addOrder')}</button>` : ''}</div>`;
  }
  if (r.archive_path) body += cloudRow(r);
  return `<div class="dash-card-t">${t('secArchive')}</div>${body}`;
}

async function packReport(id, silent = false) {
  const res = await call('pack_report', id);
  setState(res.state);
  let msg = t('packed', res.done, esc(res.path));
  if (res.missing.length) msg += '<br>' + t('packMissing', esc(res.missing.join(', ')));
  if (res.failed.length) msg += '<br>' + t('packFailed', esc(res.failed.join('; ')));
  const miss = [res.no_report && t('missReport'), res.no_order && t('missOrder')].filter(Boolean);
  if (miss.length) msg += '<br>' + t('packIncomplete') + ': ' + miss.join(', ');
  if (res.cloud?.path) msg += '<br>☁ ' + t('cloudDone', res.cloud.files);
  if (res.cloud?.error) msg += '<br>☁ ' + esc(res.cloud.error);
  const bad = !!(res.missing.length || res.failed.length || res.cloud?.error);
  toast(msg, bad ? 'bad' : silent || miss.length ? '' : 'good');
  return !bad;
}

async function unpackReport(id) {
  if (!(await ask(t('confirmUnpack'), t('unpack'), true))) return;
  const res = await call('unpack_report', id);
  setState(res.state);
  toast(t('unpacked', res.restored, res.kept), res.kept ? '' : 'good');
}

/** Выбор файлов через диалог; если пакет уже собран — дополняем его. */
async function pickFiles(key) {
  const [k, id] = key.split(':');
  const res = await call('pick_files', k, +id);
  setState(res.state);
  if (res.added) { toast(t('attached', res.added), 'good'); dzDone(k, id, true); await refreshPack(k, +id); }
}
async function refreshPack(kind, id) {
  const r = kind === 'service' ? findService(id)?.r : findReport(id);
  if (r && r.archive_path && r.needs_pack && S.settings.auto_pack === '1' && S.settings.archive_dir) {
    try { await packReport(r.id, true); } catch { }
  }
}

async function onReportCompleted(r) {
  if (!r) return;
  celebrate(reportName(r));
  if (S.settings.auto_pack === '1' && S.settings.archive_dir && r.needs_pack) {
    try { await packReport(r.id, true); } catch { }
  }
  if (!document.hasFocus()) pushNotify(t('dashComplete'), reportName(r));
}

/* ---------- Push-уведомления Windows ---------- */
async function pushNotify(title, body) {
  if (S.settings.notify !== '1') return;
  try { await api.notify(title, body); } catch (e) { console.warn('notify', e); }
}

/** Просроченные и истекающие сроки: по каждой службе не чаще раза в день. */
function checkDeadlines() {
  if (S.settings.notify !== '1') return;
  const today = S.today, rd = Number(S.settings.remind_days || 0);
  const log = lsJSON('notified', {});
  const late = [], due = [], remind = [];
  for (const r of S.reports) for (const s of r.services) {
    if (s.done || s.received_date) continue;
    const el = s.open_days ?? 0;
    const n = svcNorm(s);
    if (n && el > n) { if (log['late:' + s.id] !== today) { late.push({ r, s, el }); log['late:' + s.id] = today; } }
    else {
      // ведомости нет дольше N дней — пора напомнить службе (раз в день)
      if (rd && el > rd && log['remind:' + s.id] !== today) { remind.push({ r, s, el }); log['remind:' + s.id] = today; }
      if (n && el >= n - 1 && !log['due:' + s.id]) { due.push({ r, s, el }); log['due:' + s.id] = today; }
    }
  }
  if (remind.length) {
    const svcs = [...new Set(remind.map(x => x.s.name))];
    pushNotify(t('nRemindTitle', svcs.length), remind.slice(0, 4).map(x => `${x.s.name} — ${reportName(x.r)} (${t('days', x.el)})`).join('\n') + (remind.length > 4 ? '\n' + t('more', remind.length - 4) : ''));
  }
  const lines = list => list.slice(0, 4).map(x => `${x.s.name} — ${reportName(x.r)} (${t('days', x.el)})`).join('\n') + (list.length > 4 ? '\n' + t('more', list.length - 4) : '');
  if (late.length) pushNotify(t('nLateTitle', late.length), lines(late));
  if (due.length) pushNotify(t('nDueTitle', due.length), lines(due));
  // чистим записи старше недели
  for (const [k, v] of Object.entries(log)) if (v < iso(new Date(Date.now() - 7 * 864e5))) delete log[k];
  localStorage.setItem('notified', JSON.stringify(log));
}

/* ---------- Эффект выполнения ---------- */
function celebrate(name) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { toast(`✓ ${t('dashComplete')} ${esc(name)}`, 'good'); return; }
  const el = $('#celebrate');
  const colors = ['var(--done)', 'var(--accent)', 'var(--order)', 'var(--recv)', 'var(--text)'];
  let bits = '';
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, dist = 120 + Math.random() * 110;
    bits += `<i style="--x:${(Math.cos(a) * dist).toFixed(0)}px;--y:${(Math.sin(a) * dist).toFixed(0)}px;--r:${(Math.random() * 360).toFixed(0)}deg;background:${colors[i % colors.length]};animation-delay:${(Math.random() * 120).toFixed(0)}ms"></i>`;
  }
  el.innerHTML = `<div class="cel-box"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="cel-ring"/><path d="M24 41l11 11 21-23" class="cel-check"/></svg>
    <b>${t('dashComplete')}</b><span>${esc(name)}</span><div class="cel-bits">${bits}</div></div>`;
  el.classList.remove('hidden');
  clearTimeout(celebrate._t);
  celebrate._t = setTimeout(() => el.classList.add('hidden'), 2200);
}

/* ---------- Список рапортов ---------- */
const REPORT_FILTERS = { all: () => true, open: r => statusOf(r) === 'open', late: r => statusOf(r) === 'late', done: r => statusOf(r) === 'done', noorder: r => !r.has_order };

/** Числа под вкладками: сколько рапортов в каждом разделе (с учётом поиска). */
function renderReportCounts(found, list) {
  for (const b of $$('#reportFilter button')) {
    const n = found.filter(REPORT_FILTERS[b.dataset.f]).length;
    const c = b.querySelector('.cnt'); if (c) c.textContent = n;
    b.classList.toggle('zero', !n);
  }
  const svcN = serviceSummary(list).length;
  for (const b of $$('#reportGroup button')) {
    const c = b.querySelector('.cnt'); if (c) c.textContent = b.dataset.g === 'svc' ? t('nSvc', svcN) : b.dataset.g === 'board' ? t('nCols', 4) : t('nRep', list.length);
  }
}

function renderReports() {
  const found = S.reports.filter(matches);
  const list = found.filter(REPORT_FILTERS[ui.filter] || REPORT_FILTERS.all);
  renderReportCounts(found, list);
  const box = $('#reportList');
  box.classList.toggle('stagger', ui.animate);
  $$('#reportGroup button').forEach(b => b.classList.toggle('active', b.dataset.g === ui.reportGroup));
  box.classList.toggle('by-svc', ui.reportGroup === 'svc');
  box.classList.toggle('board', ui.reportGroup === 'board' && list.length > 0);
  if (!list.length) { box.innerHTML = `<div class="glass panel empty">${t('nothingFound')}</div>`; return renderBulkBar(); }
  if (ui.reportGroup === 'svc') { box.innerHTML = reportsByService(list); return renderBulkBar(); }
  box.classList.toggle('board', ui.reportGroup === 'board');
  if (ui.reportGroup === 'board') { box.innerHTML = reportsBoard(list); return renderBulkBar(); }
  box.innerHTML = list.map((r, i) => {
    const total = r.services.length, pct = total ? Math.round(r.done_count / total * 100) : 0;
    const svcs = visibleServices(r), hidden = r.services.length - svcs.length;
    return `<div class="glass rcard ${statusOf(r)}" data-open="${r.id}" style="--i:${i}">
      <div class="rcard-top"><div><h3>${dupBadge(r)}${hl(reportName(r, false))}</h3>
        <div class="sub">${t('sentOn', hl(ru(r.sent_date)))}${docDate(r) ? ` · ${docJump(r)}` : ''}${r.title ? ' · ' + hl(r.title) : ''}</div></div>${statusBadge(r)}</div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <div class="muted small">${t('recvCount', r.done_count, total)} · ${t('reportFiles', r.files.length)} · <span class="order-badge ${r.has_order ? 'ok' : 'no'}">⚖ ${r.has_order ? t('order') + (r.order_date ? ' ' + ru(r.order_date) : '') : t('orderNo')}</span>${r.packed ? ' · <span class="packed-mark">🗀 ' + t('archivePacked') + (r.packed_at ? ' ' + packedAt(r) : '') + '</span>' : ''}</div>
      <div class="svc-mini">${svcs.map(s => `<span class="${s.done ? 'ok' : s.overdue ? 'late' : ''} ${q() && serviceHit(s) ? 'hit' : ''}" data-files="svc:${s.id}" title="${s.files.length ? esc(s.files.map(f => f.name).join('\n')) : t('noFiles')}">${s.done ? '✓ ' : ''}${hl(s.name)}${s.days != null ? ` · ${s.days} ${t('dShort')}` : ''}</span>`).join('')}${hidden ? `<span class="muted">${t('moreSvc', hidden)}</span>` : ''}</div>
    </div>`;
  }).join('');
  enhanceReportList();
}

/** Рапорты, разбитые по службам: группа службы сворачивается, внутри — её рапорты и статус. */
function reportsByService(list) {
  const groups = serviceSummary(list);
  const isOpen = name => !!q() || groups.length === 1 || ui.svcToggled.has(name.toUpperCase());
  const head = `<div class="sg-tools"><span class="muted small">${t('sgCount', groups.length)}</span><span class="grow"></span>
    <button class="btn sm ghost" data-svc-all="open">${t('expandAll')}</button><button class="btn sm ghost" data-svc-all="close">${t('collapseAll')}</button></div>`;
  return head + groups.map((g, i) => {
    const pct = g.total ? Math.round(g.got / g.total * 100) : 0;
    const items = g.items.slice().sort((a, b) => (a.s.received_date ? 1 : 0) - (b.s.received_date ? 1 : 0) || (b.s.open_days ?? 0) - (a.s.open_days ?? 0) || b.r.sent_date.localeCompare(a.r.sent_date));
    const rows = items.map(({ r, s }) => {
      const st = s.received_date
        ? `<span class="sg-st ${s.overdue ? 'late' : 'ok'}">✓ ${ru(s.received_date)} · ${t('days', s.days ?? 0)}</span>`
        : `<span class="sg-st ${s.overdue ? 'late' : 'wait'}">${s.overdue ? '⚠ ' : '⏳ '}${t('waitingN', s.open_days ?? 0)}</span>`;
      return `<div class="sg-row" data-open="${r.id}">
        ${ordMark(r.has_order)}<span class="sg-name">${hl(reportName(r))}</span>
        <span class="muted small">${t('sentOn', ru(r.sent_date))}</span>${docDate(r) ? docJump(r) : ''}
        <span class="grow"></span>${svcChip(s)}${st}</div>`;
    }).join('');
    return `<div class="glass sgroup ${isOpen(g.name) ? 'open' : ''} ${g.late ? 'late' : g.wait ? '' : 'ok'}" style="--i:${i}">
      <button class="sg-head" data-svc-grp="${esc(g.name.toUpperCase())}"><span class="dg-chev">›</span>
        <b>${hl(g.name)}</b>
        <span class="muted small">${t('sgStats', g.total, g.got, g.wait)}${g.avg != null ? ' · ' + t('sgAvg', g.avg.toFixed(1)) : ''}</span>
        ${g.late ? `<span class="badge late">${t('dsLate')}: ${g.late}</span>` : ''}
        <span class="grow"></span><span class="sg-pct">${pct}%</span><span class="sg-bar"><i style="width:${pct}%"></i></span></button>
      <div class="sg-body"><div class="sg-inner">${rows}</div></div></div>`;
  }).join('');
}

/** В карточке: есть другие рапорты с таким же номером — показать их и чем они отличаются. */
function dupBox(r) {
  const others = dupOthers(r);
  if (!others.length) return '';
  return `<div class="dup-box"><div class="dup-t">⚠ ${t('dupBoxTitle', others.length + 1, r._dup?.i || 1)}</div>
    <div class="dup-me">${t('dupThis')}: ${esc(dupHint(r))}</div>
    ${others.map(o => `<button class="dup-row" data-open="${o.id}"><b>${esc(reportName(o))}</b>
      <span class="muted">${t('sentOn', ru(o.sent_date))} · ${esc(dupHint(o))}</span><span class="dg-chev">›</span></button>`).join('')}
    <div class="muted small">${t('dupBoxHint')}</div></div>`;
}

/* ---------- Карточка рапорта ---------- */
function fileHtml(f) {
  const hit = fileHit(f) && ui.content.hits.get(f.path.toLowerCase());
  return `<div class="file ${f.exists ? '' : 'missing'} ${hit ? 'has-snip' : ''}" title="${esc(f.path)}${f.exists ? '' : '\n' + t('fileMissing')}">
    ${svgIc(f.exists ? 'file' : 'warn')}
    <span class="fname" data-openfile="${esc(f.path)}">${hl(f.name)}</span>${f.shared ? `<span class="shared-mark" title="${esc(t('fileShared'))}">⧉</span>` : ''}
    <span class="fx">
      <button title="${t('showInFolder')}" data-folder="${esc(f.path)}">${svgIc('folder')}</button>
      ${f.exists ? '' : `<button title="${t('relink')}" data-relink="${f.id}">${svgIc('relink')}</button>`}
      <button title="${t('unlink')}" data-unlink="${f.id}">${svgIc('close')}</button>
    </span>${hit ? `<div class="f-snip">🔎 ${hl(hit.snippet)}${hit.count > 1 ? ` <b>×${hit.count}</b>` : ''}</div>` : ''}</div>`;
}
function dropzone(kind, id, files, label) {
  return `<div class="dropzone" data-kind="${kind}" data-id="${id}">
    <div class="files">${files.map(fileHtml).join('')}
      <button class="btn sm" data-pick="${kind}:${id}">＋ ${label}</button>
      <span class="drop-hint">${t('dropHint')}</span></div></div>`;
}

function renderDetail() {
  const r = findReport(ui.openReportId);
  if (!r) { closeDetail(); return; }
  const received = r.services.filter(s => s.days != null);
  const avg = received.length ? (received.reduce((a, s) => a + s.days, 0) / received.length).toFixed(1) : '—';
  const maxOpen = Math.max(0, ...r.services.filter(s => s.days == null).map(s => s.open_days || 0));
  $('#detail').innerHTML = `
    <div class="d-head">
      <div><h2>${hl(reportName(r))}</h2><div class="sub">${hl(r.title || t('noDescr'))}${docDate(r) ? ` · ${t('docDate')}: ${docJump(r)}` : ''}</div></div>
      ${statusBadge(r)}
      <div class="tools">
        <button class="btn sm" data-edit="${r.id}">${t('edit')}</button>
        <button class="btn sm danger" data-del="${r.id}">${t('del')}</button>
        <button class="btn sm ghost" data-close>✕</button>
      </div>
    </div>
    <div class="d-grid">
      <div class="kpi"><span>${t('kSent')}</span><b>${ru(r.sent_date)}</b></div>
      <div class="kpi"><span>${t('kRecv')}</span><b>${r.done_count} ${t('of')} ${r.services.length}</b></div>
      <div class="kpi"><span>${t('kAvg')}</span><b>${avg}${avg !== '—' ? ' ' + t('dShort') : ''}</b></div>
      <div class="kpi"><span>${t('kLongest')}</span><b>${maxOpen ? t('days', maxOpen) : '—'}</b></div>
    </div>
    ${routeHtml(r)}
    ${r.note ? `<div class="muted" style="margin-bottom:8px">📝 ${hl(r.note)}</div>` : ''}
    ${dupBox(r)}
    <div class="section-title">${t('secReportFiles')}</div>
    ${dropzone('report', r.id, r.files, t('attachReport'))}
    <div class="section-title">${t('secOrder')}</div>
    <div class="order-box ${r.has_order ? 'ok' : ''}">
      <div><label>${t('orderDate')}</label><input type="date" data-order-date="${r.id}" value="${r.order_date || ''}" min="${r.sent_date}">
        <div class="term">${ordMark(r.has_order)} ${r.has_order ? (r.order_days != null ? t('orderAfter', r.order_days) : t('orderMarkOk')) : t('orderMarkNo')}</div></div>
      ${dropzone('order', r.id, r.order_files, t('attachOrder'))}
    </div>
    <div class="section-title">${t('secServices')}${norm() ? ` · ${t('normInfo', t('days', norm()))}` : ''}</div>
    ${r.services.length ? '' : `<div class="empty">${t('noServices')}</div>`}
    ${r.services.map(s => {
      const cls = [s.done ? 'done' : s.overdue ? 'late' : '', q() && serviceHit(s) ? 'hit' : ''].join(' ');
      const term = s.days != null
        ? `<div class="term">${s.days} <small>${t('daysWord', s.days)}</small></div><small class="muted">${t('fromSentToRecv')}</small>`
        : `<div class="term" style="color:${s.overdue ? 'var(--late)' : 'var(--muted)'}">${s.open_days ?? 0} <small>${t('waitingDays')}</small></div><small class="muted">${t('notReceived')}</small>`;
      return `<div class="svc ${cls}">
        <div><div class="name"><span class="status-ic">${s.done ? '✓' : ''}</span>${hl(s.name)}</div>
          <input class="note-in" data-note="${s.id}" value="${esc(s.note)}" placeholder="${t('notePh')}"></div>
        <div><label>${t('recvDate')}</label><input type="date" data-recv="${s.id}" value="${s.received_date || ''}" min="${r.sent_date}"></div>
        <div>${term}</div>
        ${dropzone('service', s.id, s.files, t('attachSheet'))}
      </div>`;
    }).join('')}
    <div class="section-title">${t('secArchive')}</div>
    <div class="arch-wrap">${archiveBlock(r).replace(/^<div class="dash-card-t">.*?<\/div>/, '')}</div>`;
  enhanceDetail(r);
}

function openDetail(id) { closeDash(); hidePopover(); ui.openReportId = id; $('#detailOverlay').classList.remove('hidden'); renderDetail(); }
function closeDetail() { ui.openReportId = null; $('#detailOverlay').classList.add('hidden'); }

/* ---------- Редактор ---------- */
let editServices = [], editId = null;
function openEditor(r, date) {
  closeDash();
  editId = r ? r.id : null;
  editServices = r ? r.services.map(s => ({ id: s.id, name: s.name })) : [];
  const f = $('#editForm');
  f.number.value = r?.number || '';
  f.title.value = r?.title || '';
  f.note.value = r?.note || '';
  f.sent_date.value = r?.sent_date || date || S.today;
  $('#editTitle').textContent = r ? t('editExisting') : t('editNew');
  editorTags(r);
  renderChips();
  $('#editOverlay').classList.remove('hidden');
  setTimeout(() => f.number.focus(), 50);
}
function closeEditor() { $('#editOverlay').classList.add('hidden'); }
function renderChips() {
  const box = $('#svcChips'), input = $('#svcInput');
  $$('.tag', box).forEach(x => x.remove());
  editServices.forEach((s, i) => {
    const el = document.createElement('span');
    el.className = 'tag';
    el.innerHTML = `${esc(s.name)}<button type="button" data-rm="${i}" tabindex="-1">×</button>`;
    box.insertBefore(el, input);
  });
}
function addServiceNames(text) {
  for (const raw of text.split(/[\n,;]+/)) {
    const name = raw.trim();
    if (name && !editServices.some(s => s.name.toLowerCase() === name.toLowerCase())) editServices.push({ name });
  }
  renderChips();
}

/* ---------- Отчёты ---------- */
/** Одна и та же служба: регистр и пробелы по краям не важны. */
const sameSvc = (a, b) => a.trim().toUpperCase() === b.trim().toUpperCase();
function analyticsRows() {
  const from = $('#anFrom').value, to = $('#anTo').value, svc = $('#anService').value;
  const rows = [];
  for (const r of S.reports) {
    if (from && r.sent_date < from) continue;
    if (to && r.sent_date > to) continue;
    if (!matches(r)) continue;
    for (const s of visibleServices(r)) {
      if (svc && !sameSvc(s.name, svc)) continue;
      rows.push({ r, s });
    }
  }
  return rows;
}

function termsData() {
  const rows = analyticsRows();
  const by = {};
  for (const { s } of rows) {
    const g = (by[s.name.trim().toUpperCase()] ||= { name: s.name.trim(), total: 0, got: 0, sum: 0, min: Infinity, max: 0, late: 0, wait: 0 });
    g.total++;
    if (s.days != null) { g.got++; g.sum += s.days; g.min = Math.min(g.min, s.days); g.max = Math.max(g.max, s.days); }
    else { g.wait++; g.waitMax = Math.max(g.waitMax || 0, s.open_days || 0); }
    if (s.overdue) g.late++;
  }
  return { rows, summary: Object.values(by).sort((a, b) => a.name.localeCompare(b.name, LANG)) };
}

function missingData() {
  const out = [];
  for (const { r, s } of analyticsRows()) {
    if (!s.files.length) out.push({ r, s, what: s.received_date ? t('lackDateNoFile') : t('lackNotReceived') });
    const lost = s.files.filter(f => !f.exists);
    if (lost.length) out.push({ r, s, what: t('lackLost', lost.map(f => f.name).join(', ')) });
  }
  const from = $('#anFrom').value, to = $('#anTo').value;
  const noReportFile = S.reports.filter(r => matches(r) && (!from || r.sent_date >= from) && (!to || r.sent_date <= to) && !r.files.length);
  return { out, noReportFile };
}

/** Наказы по рапортам с учётом фильтров периода и поиска. */
function ordersData() {
  const from = $('#anFrom').value, to = $('#anTo').value;
  return S.reports.filter(r => matches(r) && (!from || r.sent_date >= from) && (!to || r.sent_date <= to));
}

/** Графики вкладки «Сроки выполнения». */
function analyticsCharts(rows, summary) {
  if (!rows.length) return '';
  const n = norm();
  const cnt = { ok: [], lateRecv: [], wait: [], over: [] };
  for (const x of rows) {
    const { s } = x;
    cnt[s.days != null ? (svcNorm(s) && s.days > svcNorm(s) ? 'lateRecv' : 'ok') : s.overdue ? 'over' : 'wait'].push(x);
  }
  const pct = Math.round(cnt.ok.length / rows.length * 100);
  return `<div class="an-charts" style="--i:1">
    <div class="glass dash-card"><div class="dash-card-t">${t('chStatus')}</div>
      ${donutChart([
        { list: cnt.ok, color: 'var(--done)', label: t('chInTerm') },
        { list: cnt.lateRecv, color: 'var(--p75)', label: t('chLateRecv') },
        { list: cnt.wait, color: 'rgba(var(--ink-rgb),.28)', label: t('chWaiting') },
        { list: cnt.over, color: 'var(--late)', label: t('chOverdue') },
      ], pct, t('chInTermPct'))}</div>
    <div class="glass dash-card"><div class="dash-card-t">${t('chByService')}${n ? ' · ' + t('normInfo', t('days', n)) : ''}</div>${serviceTermsChart(summary, n)}</div>
    <div class="glass dash-card wide"><div class="dash-card-t">${t('chMonthly')}</div>${monthlyChart(rows, n, Math.max(560, ($('#anBody').clientWidth || 860) - 112))}</div>
  </div>`;
}

/** «Детально»: группы по дате отправки → рапорт → службы; группы сворачиваются. */
function grpOpen(key) {
  if (q()) return true;
  const def = key.startsWith('d:');            // даты раскрыты, рапорты свёрнуты
  return ui.anToggled.has(key) ? !def : def;
}
function detailedGrouped(rows) {
  if (!rows.length) return `<table><tr><td class="empty">${t('noData')}</td></tr></table>`;
  const byDate = new Map();
  for (const x of rows) {
    const d = (byDate.get(x.r.sent_date) || byDate.set(x.r.sent_date, new Map()).get(x.r.sent_date));
    (d.get(x.r.id) || d.set(x.r.id, []).get(x.r.id)).push(x.s);
  }
  const stat = list => {
    const got = list.filter(s => s.days != null), late = list.filter(s => s.overdue).length;
    const avg = got.length ? (got.reduce((a, s) => a + s.days, 0) / got.length).toFixed(1) : null;
    return { got: list.filter(s => s.done).length, total: list.length, avg, late };
  };
  let html = `<table class="grp-table"><tr><th>${t('thService')}</th><th>${t('thRecvSheet')}</th><th>${t('thTerm')}</th><th>${t('thStatus')}</th></tr>`;
  for (const [date, reps] of [...byDate].sort((a, b) => b[0].localeCompare(a[0]))) {
    const all = [...reps.values()].flat(), st = stat(all), dk = 'd:' + date, dOpen = grpOpen(dk);
    html += `<tr class="grp g-date ${dOpen ? 'open' : ''}" data-grp="${dk}"><td colspan="4"><span class="g-chev">›</span><b>${ru(date)}</b>
      <span class="muted">· ${t('grpReports', reps.size)} · ${t('grpSvc', st.total)} · ${t('recvCount', st.got, st.total)}${st.avg != null ? ` · ${t('aAvg').toLowerCase()} ${st.avg} ${t('dShort')}` : ''}</span>
      ${st.late ? `<span class="badge late">${t('sLate')}: ${st.late}</span>` : ''}</td></tr>`;
    if (!dOpen) continue;
    for (const [rid, svcs] of reps) {
      const r = findReport(rid), rs = stat(svcs), rk = 'r:' + rid, rOpen = grpOpen(rk);
      html += `<tr class="grp g-rep ${rOpen ? 'open' : ''}" data-grp="${rk}"><td colspan="4"><span class="g-chev">›</span>${ordMark(r.has_order)}
        <b>${hl(reportName(r))}</b>${docDate(r) ? ` ${docJump(r)}` : ''}
        <span class="muted">· ${rs.got}/${rs.total}${rs.avg != null ? ` · ${rs.avg} ${t('dShort')}` : ''}</span>
        ${r.complete ? `<span class="badge done">${t('stBadgeDone')}</span>` : rs.late ? `<span class="badge late">${t('sLate')}</span>` : ''}
        ${r.packed_at ? `<span class="packed-at muted">🗀 ${packedAt(r)}</span>` : ''}
        <button class="btn sm ghost g-open" data-open="${rid}">${t('openCardShort')}</button></td></tr>`;
      if (!rOpen) continue;
      html += svcs.map(s => `<tr class="click g-svc" data-open="${rid}"><td>${svcChip(s)}</td><td>${ru(s.received_date)}</td>
        <td class="num">${s.days ?? `<span class="muted">${s.open_days} (${t('waitingSuffix')})</span>`}</td>
        <td>${s.done ? `<span class="badge done">${t('sHasFile')}</span>` : s.overdue ? `<span class="badge late">${t('sLate')}</span>` : `<span class="badge open">${t('sExpected')}</span>`}</td></tr>`).join('');
    }
  }
  return html + '</table>';
}

async function exportAnalytics() {
  const period = [$('#anFrom').value && t('periodFrom', ru($('#anFrom').value)), $('#anTo').value && t('periodTo', ru($('#anTo').value)), $('#anService').value].filter(Boolean).join(' ');
  let title, sheets;
  if (ui.anTab === 'terms') {
    const { rows, summary } = termsData();
    title = t('xTerms') + (period ? ' ' + period : '');
    sheets = [
      { name: t('byService'), rows: summary.map(g => ({ [t('thService')]: g.name, [t('thRequests')]: g.total, [t('thReceived')]: g.got, [t('thExpected')]: g.wait,
        [t('xAvg')]: g.got ? +(g.sum / g.got).toFixed(1) : '', [t('xMin')]: g.got ? g.min : '', [t('xMax')]: g.got ? g.max : '', [t('thOver')]: g.late })) },
      { name: t('detailed'), rows: rows.map(({ r, s }) => ({ [t('thReport')]: reportName(r), [t('thTopic')]: r.title, [t('docDate')]: docDate(r) ? ru(docDate(r)) : '', [t('xSentDate')]: ru(r.sent_date), [t('thService')]: s.name,
        [t('xRecvDate')]: s.received_date ? ru(s.received_date) : '', [t('thTerm')]: s.days ?? '', [t('xWait')]: s.days == null ? s.open_days : '',
        [t('thStatus')]: s.done ? t('sHasFile') : s.overdue ? t('sLate') : t('sExpected'), [t('xPackedAt')]: packedAt(r), [t('xFiles')]: s.files.map(f => f.path).join('\n') })) },
      { name: t('xOrders'), rows: ordersData().map(r => ({ [t('thReport')]: reportName(r), [t('thTopic')]: r.title, [t('xSentDate')]: ru(r.sent_date),
        [t('order')]: r.has_order ? t('sOrderOk') : t('sOrderNo'), [t('thOrderDate')]: r.order_date ? ru(r.order_date) : '', [t('thOrderTerm')]: r.order_days ?? '',
        [t('xFiles')]: r.order_files.map(f => f.path).join('\n') })) },
    ];
  } else {
    const { out, noReportFile } = missingData();
    title = t('xMissing') + (period ? ' ' + period : '');
    sheets = [
      { name: t('xSheets'), rows: out.map(({ r, s, what }) => ({ [t('thReport')]: reportName(r), [t('thTopic')]: r.title, [t('xSentDate')]: ru(r.sent_date), [t('thService')]: s.name,
        [t('thPassed')]: s.days ?? s.open_days, [t('thLack')]: what })) },
      { name: t('xReportFiles'), rows: noReportFile.map(r => ({ [t('thReport')]: reportName(r), [t('thTopic')]: r.title, [t('xSentDate')]: ru(r.sent_date), [t('thLack')]: t('lackReportFile') })) },
      { name: t('xOrders'), rows: ordersData().filter(r => !r.has_order).map(r => ({ [t('thReport')]: reportName(r), [t('thTopic')]: r.title, [t('xSentDate')]: ru(r.sent_date),
        [t('thPassed')]: CH.diff(r.sent_date, S.today), [t('thLack')]: t('lackOrder') })) },
    ];
  }
  const path = await call('export_report', title, sheets);
  if (path) toast(t('savedTo', esc(path)), 'good');
}

/* ---------- Настройки ---------- */
function renderSettings() {
  const st = S.settings;
  const box = $('#settingsBody');
  const keepFiles = $('#trFiles') ? $('#trFiles').checked : true;
  box.classList.toggle('stagger', ui.animate);
  box.innerHTML = `
    <div class="glass panel" style="--i:0">
      <h2>${t('setGeneral')}</h2>
      <label class="field">${t('setLang')}
        <div class="seg" id="setLang"><button data-lang="ru" class="${LANG === 'ru' ? 'active' : ''}">Русский</button><button data-lang="uk" class="${LANG === 'uk' ? 'active' : ''}">Українська</button><button data-lang="en" class="${LANG === 'en' ? 'active' : ''}">English</button></div>
      </label>
      <label class="field">${t('setUnit')}<input id="setUnit" value="${esc(st.unit_name || '')}"></label>
      <label class="field">${t('setNorm')}<input type="number" min="0" id="setNorm" value="${esc(st.norm_days ?? 10)}">
        <small>${t('setNormHint')}</small></label>
      <label class="check" style="margin-bottom:14px"><input type="checkbox" id="setWorkdays" ${st.workdays === '1' ? 'checked' : ''}><span class="switch"></span>${t('setWorkdays')}</label>
    </div>
    <div class="glass panel" style="--i:1">
      <h2>${t('setEmblem')}</h2>
      <div class="emblem-row">
        <div class="emblem-big">${emblemUrl ? `<img src="${emblemUrl}" alt="">` : DEFAULT_EMBLEM}</div>
        <div class="grow">
          <div class="emblem-btns"><button class="btn" id="btnEmblem">${t('pickImage')}</button>
          ${st.emblem ? `<button class="btn ghost" id="btnEmblemClear">${t('remove')}</button>` : ''}</div>
          <small class="muted">${t('setEmblemHint')}</small>
        </div>
      </div>
      <h2 style="margin-top:22px">${t('setNotify')}</h2>
      <label class="check"><input type="checkbox" id="setNotify" ${st.notify === '1' ? 'checked' : ''}><span class="switch"></span>${t('setNotifyOn')}</label>
      <small class="muted" style="display:block;margin-bottom:10px">${t('setNotifyHint')}</small>
      <label class="field" style="margin-top:12px">${t('setRemind')}<input type="number" min="0" id="setRemind" value="${esc(st.remind_days ?? 7)}" style="max-width:110px">
        <small>${t('setRemindHint')}</small></label>
      <button class="btn" id="btnTestNotify">🔔 ${t('testNotify')}</button>
    </div>
    <div class="glass panel wide-panel" style="--i:2">
      <h2>🗔 ${t('setTray')}</h2>
      <label class="check"><input type="checkbox" id="setTray" ${st.tray !== '0' ? 'checked' : ''}><span class="switch"></span>${t('setTrayOn')}</label>
      <label class="check"><input type="checkbox" id="setBadges" ${st.taskbar_badges !== '0' ? 'checked' : ''}><span class="switch"></span>${t('setBadges')}</label>
      <div class="badge-legend small muted"><span><i style="background:#E53935"></i>↗</span><span><i style="background:#22A055"></i>↖</span><span><i style="background:#3B6FE0"></i>↘</span><span><i style="background:#F0A010"></i>↙</span> ${esc(t('setBadgesHint'))}</div>
      <label class="check"><input type="checkbox" id="setAutostart" disabled><span class="switch"></span>${t('setAutostart')}</label>
      <p class="muted small" style="margin-top:4px">${esc(t('setTrayHint'))}</p>
      <h2 style="margin-top:22px">📌 ${t('setPin')}</h2>
      <p class="muted small" style="margin-top:0">${esc(t('setPinHint'))}</p>
      <label class="check"><input type="checkbox" id="pinDesk" checked><span class="switch"></span>${t('pinDesktop')}</label>
      <button class="btn primary" id="btnPin">${t('pinBtn')}</button>
      <ol class="pin-steps small">${t('pinSteps').map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    </div>
    <div class="glass panel wide-panel" style="--i:2">
      <h2>${t('setArchive')}</h2>
      <label class="field">${t('setArchiveDir')}
        <div class="path-row"><code class="grow">${st.archive_dir ? esc(st.archive_dir) : `<span class="muted">${t('notSet')}</span>`}</code>
          <button class="btn" id="btnArchiveDir">${t('pickFolder')}</button>
          ${st.archive_dir ? `<button class="btn ghost" data-open-folder="${esc(st.archive_dir)}">📂</button>` : ''}</div>
        <small>${t('setArchiveHint')}</small>
      </label>
      <div class="field">${t('setMode')}
        <label class="radio"><input type="radio" name="amode" value="copy" ${st.archive_mode !== 'move' ? 'checked' : ''}> ${t('modeCopy')}</label>
        <label class="radio"><input type="radio" name="amode" value="move" ${st.archive_mode === 'move' ? 'checked' : ''}> ${t('modeMove')}</label>
      </div>
      <label class="check"><input type="checkbox" id="setAuto" ${st.auto_pack === '1' ? 'checked' : ''}><span class="switch"></span>${t('setAuto')}</label>
      ${cloudSettings(st)}
      <p class="muted small">${esc(t('setData'))}</p>
    </div>
    ${calPanel(st)}
    <div class="glass panel wide-panel" style="--i:4">
      <h2>${t('setTransfer')}</h2>
      <p class="muted small" style="margin-top:0">${esc(t('setTransferHint'))}</p>
      <label class="check"><input type="checkbox" id="trFiles" ${keepFiles ? 'checked' : ''}><span class="switch"></span>${t('transferFiles')}</label>
      <div class="transfer-btns">
        <button class="btn primary" id="btnExportBundle">${t('exportBundle')}</button>
        <button class="btn" id="btnImportBundle">${t('importBundle')}</button>
      </div>
    </div>`;
  settingsExtra(box);
  icalStatus();
  // автозапуск хранится в реестре Windows — узнаём фактическое состояние
  api.autostart().then(on => { const cb = $('#setAutostart'); if (cb) { cb.checked = on; cb.disabled = false; } }).catch(() => { });
}

async function loadEmblem() {
  emblemUrl = S.settings.emblem ? await call('get_emblem') : null;
}

async function setLang(lang) {
  if (lang === LANG) return;
  ui.animate = true;
  document.body.classList.add('lang-fade');
  setTimeout(() => document.body.classList.remove('lang-fade'), 350);
  setState(await call('save_settings', { lang }));
}

/* ================= Навигация ================= */
function go(view) {
  const cal = v => v === 'calendar' || v === 'doccal';
  if (cal(view) && (view === 'doccal') !== docMode()) {
    // у каждого календаря свой месяц и выбранный день
    const other = ui.calStash || { month: firstOfMonth(new Date()), selected: null };
    ui.calStash = { month: ui.month, selected: ui.selected };
    ui.month = other.month; ui.selected = other.selected;
    ui.calMode = view === 'doccal' ? 'doc' : 'sent';
  }
  ui.view = view;
  ui.animate = true;
  closeDash();
  closeDetail();
  hidePopover();
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  moveDockLens();
  $$('.view').forEach(v => {
    const on = v.id === 'view-' + (view === 'doccal' ? 'calendar' : view);
    v.classList.toggle('hidden', !on);
    if (on) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
  });
  renderAll();
}

/* ================= Заголовок окна ================= */
function bindTitlebar() {
  const w = window.__TAURI__.window.getCurrentWindow();
  $('#tbMin').onclick = () => w.minimize();
  $('#tbMax').onclick = () => w.toggleMaximize();
  $('#tbClose').onclick = () => w.close();
  const upd = async () => {
    const m = await w.isMaximized();
    $('#tbMax').innerHTML = m ? '&#xE923;' : '&#xE922;';
    document.body.classList.toggle('maximized', m);
  };
  w.onResized(upd);
  upd();
}

/* ================= События ================= */
function bind() {
  bindTitlebar();
  $$('.nav-btn').forEach(b => b.onclick = () => go(b.dataset.view));
  $('#btnNew').onclick = () => openEditor(null, ui.view === 'calendar' ? ui.selected : null);
  $('#search').oninput = e => {
    ui.query = e.target.value;
    if (ui.query && ui.view === 'settings') return go('reports');
    // введена полная дата — календарь переходит к ней
    const d = /\d{4}|\d{1,2}[._\-\/]\d{1,2}[._\-\/]\d{2}$/.test(ui.query.trim()) ? parseDate(ui.query) : null;
    if (d && (ui.view === 'calendar' || ui.view === 'doccal')) {
      let target = d;
      if (!docMode()) {
        const hasDay = S.reports.some(r => r.sent_date === d || r.order_date === d || r.services.some(s => s.received_date === d));
        const byDoc = S.reports.find(r => docDate(r) === d);
        if (!hasDay && byDoc) target = byDoc.sent_date;
      }
      ui.selected = target; ui.month = firstOfMonth(parse(target)); ui.animate = true;
    }
    // список перерисовывается, когда печатать перестали: на большой базе это заметно быстрее
    clearTimeout(sInput._r); sInput._r = setTimeout(renderAll, ui.query ? 140 : 0);
  };
  // поиск в заголовке: Ctrl+F — фокус, Esc — очистить, ✕ — сбросить
  const sInput = $('#search');
  const syncSearch = () => $('#tbSearch').classList.toggle('has-q', !!sInput.value);
  sInput.addEventListener('input', syncSearch);
  sInput.addEventListener('input', () => { clearTimeout(runContentSearch._t); runContentSearch._t = setTimeout(runContentSearch, 250); });
  sInput.addEventListener('focus', renderSearchDrop);
  sInput.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== sInput) $('#searchDrop').classList.add('hidden'); }, 180));
  $('#searchDrop').addEventListener('mousedown', e => { if (!e.target.closest('input')) e.preventDefault(); });   // фокус остаётся в поле поиска
  $('#searchDrop').addEventListener('click', e => {
    const of = e.target.closest('[data-sd-file]');
    if (of) { api.open_file(of.dataset.sdFile).catch(() => { }); return; }
    const it = e.target.closest('[data-sd-open]');
    if (it) { sInput.blur(); $('#searchDrop').classList.add('hidden'); openDetail(+it.dataset.sdOpen); }
  });
  $('#searchClear').onclick = () => { sInput.value = ''; sInput.dispatchEvent(new Event('input')); sInput.focus(); };
  sInput.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (sInput.value) $('#searchClear').click(); else sInput.blur();
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyF') { e.preventDefault(); sInput.focus(); sInput.select(); }
  });
  $('#langSwitch').onclick = e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); };

  const shiftMonth = dir => { if (ui.calRange === 'week') return shiftWeek(dir); ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + dir, 1); ui.calDir = dir > 0 ? 'left' : 'right'; renderCalendar(); };
  $('#calPrev').onclick = () => shiftMonth(-1);
  $('#calNext').onclick = () => shiftMonth(1);
  $('#calToday').onclick = () => { ui.week = mondayOf(S.today); ui.month = firstOfMonth(new Date()); ui.selected = S.today; ui.animate = true; renderCalendar(); ui.animate = false; };
  $('#calGrid').onclick = e => {
    if (e.target.closest('[data-jump]')) return;   // обрабатывается общим обработчиком
    const d = e.target.closest('.day'); if (!d) return;
    if (docMode()) ui.docPanel = 'day';
    ui.selected = d.dataset.date;
    const dm = parse(ui.selected);
    if (ui.calRange !== 'week' && dm.getMonth() !== ui.month.getMonth()) { ui.calDir = dm > ui.month ? 'left' : 'right'; ui.month = firstOfMonth(dm); }
    renderCalendar();
    const rb = e.target.closest('[data-rb]');
    openDash(ui.selected, rb ? +rb.dataset.rb : undefined);
  };
  let wheelLock = 0;
  $('#calGrid').addEventListener('wheel', e => {
    // если месяц выше окна (растянутые ячейки) — сначала прокручиваем, у края листаем месяц
    const g = e.currentTarget, down = e.deltaY > 0;
    if (g.scrollHeight > g.clientHeight + 2 && (down ? g.scrollTop + g.clientHeight < g.scrollHeight - 2 : g.scrollTop > 2)) return;
    e.preventDefault(); const now = Date.now(); if (now - wheelLock < 350) return; wheelLock = now; shiftMonth(e.deltaY > 0 ? 1 : -1); }, { passive: false });

  $('#reportGroup').onclick = e => { const b = e.target.closest('button'); if (!b) return;
    ui.reportGroup = b.dataset.g; localStorage.setItem('reportGroup', ui.reportGroup); ui.animate = true; renderReports(); ui.animate = false; };
  $('#reportFilter').onclick = e => { const b = e.target.closest('button'); if (!b) return;
    ui.filter = b.dataset.f; ui.animate = true; $$('#reportFilter button').forEach(x => x.classList.toggle('active', x === b)); renderReports(); ui.animate = false; };
  ['#anFrom', '#anTo', '#anService'].forEach(s => $(s).onchange = e => { prFix(e.target); FL.sel = null; renderAnalytics(); });
  $('#btnExport').onclick = exportAnalytics;

  // Настройки (содержимое перерисовывается, поэтому делегирование)
  $('#settingsBody').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lang) return setLang(b.dataset.lang);
    if (b.id === 'btnArchiveDir') return setState(await call('pick_archive_dir'));
    if (b.id === 'btnEmblem') { S = await call('pick_emblem'); await loadEmblem(); return setState(); }
    if (b.id === 'btnEmblemClear') { S = await call('clear_emblem'); await loadEmblem(); return setState(); }
    if (b.id === 'btnPin') {
      await call('create_shortcuts', $('#pinDesk').checked);
      return toast(t('pinDone'), 'good');
    }
    if (b.id === 'btnTestNotify') { try { await api.notify(t('appTitle'), t('testNotifyBody')); } catch (err) { toast(t('error') + ': ' + esc(err), 'bad'); } return; }
    if (b.id === 'btnIcalConnect') return icalConnect(b);
    if (b.id === 'btnIcalApple') return api.ical_open_apple();
    if (b.id === 'btnIcalOff') {
      if (!(await ask(t('icalOffAsk'), t('gcalOff'), true))) return;
      return setState(await call('ical_disconnect'));
    }
    if (b.id === 'btnCalSync') { icalStatus('…'); return calBusy('#btnCalSync', () => api.cal_sync()); }
    if (b.id === 'btnCalHistory') {
      if (!(await ask(t('gcalHistoryAsk'), t('gcalHistory')))) return;
      icalStatus('…'); return calBusy('#btnCalHistory', () => api.cal_all_history());
    }
    if (b.id === 'btnExportBundle') {
      const files = $('#trFiles').checked;
      return busyRun('#btnExportBundle', async () => {
        const path = await call('export_bundle', files); if (!path) return false;
        toast(t('savedTo', esc(path)), 'good');
      });
    }
    if (b.id === 'btnImportBundle') {
      if (!(await ask(t('confirmImport'), t('importBtn'), true, true))) return;
      return busyRun('#btnImportBundle', async () => {
        const res = await call('import_bundle'); if (!res) return false;
        S = res.state; prevComplete = null;
        await loadEmblem();
        setState();
        toast(t('imported', res.files, esc(res.dest)), 'good');
      });
    }
  });
  $('#settingsBody').addEventListener('change', async e => {
    if (e.target.name === 'amode') setState(await call('save_settings', { archive_mode: e.target.value }));
    if (e.target.id === 'setAuto') setState(await call('save_settings', { auto_pack: e.target.checked ? '1' : '0' }));
    if (e.target.dataset.calKey) {
      const k = e.target.dataset.calKey, v = e.target.type === 'checkbox' ? (e.target.checked ? '1' : '0') : e.target.value.trim();
      setState(await call('save_settings', { [k]: v }));
      if (S.settings.ical_connected === '1') api.cal_sync();
      return;
    }
    if (e.target.id === 'setWorkdays') { setState(await call('save_settings', { workdays: e.target.checked ? '1' : '0' })); return toast(t('settingsSaved'), 'good'); }
    if (e.target.id === 'setRemind') { setState(await call('save_settings', { remind_days: Math.max(0, +e.target.value || 0) })); return toast(t('settingsSaved'), 'good'); }
    if (e.target.id === 'setBadges') { setState(await call('save_settings', { taskbar_badges: e.target.checked ? '1' : '0' })); return toast(t('settingsSaved'), 'good'); }
    if (e.target.id === 'setTray') { setState(await call('save_settings', { tray: e.target.checked ? '1' : '0' })); return toast(t('settingsSaved'), 'good'); }
    if (e.target.id === 'setAutostart') {
      const on = await call('autostart', e.target.checked);
      e.target.checked = on;
      return toast(t(on ? 'autostartOn' : 'autostartOff'), 'good');
    }
    if (e.target.id === 'setNotify') { setState(await call('save_settings', { notify: e.target.checked ? '1' : '0' })); checkDeadlines(); }
  });

  // Всплывающее меню файлов
  $('#popover').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    hidePopover();
    if (b.dataset.openfile) { if (!(await call('open_file', b.dataset.openfile))) toast(t('fileMissing'), 'bad'); }
    if (b.dataset.folder) { if (!(await call('show_in_folder', b.dataset.folder))) toast(t('folderNotFound'), 'bad'); }
  });

  // Общий обработчик кликов
  document.addEventListener('click', async e => {
    if (!e.target.closest('#popover')) hidePopover();
    const chip = e.target.closest('[data-files]');
    if (chip) { e.stopPropagation(); return showFiles(chip, chip.dataset.files); }
    const tog = e.target.closest('[data-toggle]');
    if (tog) {
      const id = +tog.dataset.toggle, g = tog.closest('.dgroup');
      const open = !g.classList.contains('open');
      g.classList.toggle('open', open);
      open ? ui.expanded.add(id) : ui.expanded.delete(id);
      return;
    }
    const jb = e.target.closest('[data-jump]');
    if (jb) { e.stopPropagation(); const [m, d] = jb.dataset.jump.split(':'); return jumpTo(m, d); }
    const dp = e.target.closest('[data-dpanel]');
    if (dp) { ui.docPanel = dp.dataset.dpanel; return renderDayPanel(); }
    const yh = e.target.closest('[data-year]');
    if (yh) { const y = yh.dataset.year; ui.yearsClosed.has(y) ? ui.yearsClosed.delete(y) : ui.yearsClosed.add(y); yh.parentElement.classList.toggle('open'); return; }
    const ml = e.target.closest('[data-month-list]');
    if (ml) { ui.selected = null; ui.animate = true; renderCalendar(); ui.animate = false; return; }
    const fold = e.target.closest('[data-mlfold]');
    if (fold) {   // свернуть/развернуть день без перерисовки панели
      const d = fold.dataset.mlfold, on = !ui.mlFold.has(d);
      on ? ui.mlFold.add(d) : ui.mlFold.delete(d);
      saveMlFold();
      fold.closest('.ml-group').classList.toggle('folded', on);
      fold.setAttribute('aria-expanded', String(!on));
      return;
    }
    const foldAll = e.target.closest('[data-mlfold-all]');
    if (foldAll) {
      const days = [...$('#dayPanel').querySelectorAll('[data-mlfold]')].map(b => b.dataset.mlfold);
      days.forEach(d => foldAll.dataset.mlfoldAll === 'close' ? ui.mlFold.add(d) : ui.mlFold.delete(d));
      saveMlFold();
      return renderDayPanel();
    }
    const mr = e.target.closest('[data-mrep]');
    if (mr && !e.target.closest('[data-jump],[data-files]')) return openDash(mr.dataset.mday, +mr.dataset.mrep);
    const gt = e.target.closest('[data-goto]');
    if (gt) {
      ui.selected = gt.dataset.goto; ui.month = firstOfMonth(parse(ui.selected)); ui.animate = true;
      renderCalendar(); ui.animate = false;
      return;
    }
    const sideSvc = e.target.closest('[data-side-svc]');
    if (sideSvc) { ui.sideSvcOpen = !ui.sideSvcOpen; localStorage.setItem('sideSvcOpen', ui.sideSvcOpen ? '1' : '0'); return renderSideServices(); }
    const svcSearch = e.target.closest('[data-svc-search]');
    if (svcSearch) {
      const v = svcSearch.dataset.svcSearch, inp = $('#search');
      inp.value = inp.value.trim().toUpperCase() === v.toUpperCase() ? '' : v;   // повторный щелчок снимает фильтр
      inp.dispatchEvent(new Event('input'));
      return;
    }
    const sga = e.target.closest('[data-svc-all]');
    if (sga) {
      ui.svcToggled = new Set(sga.dataset.svcAll === 'open' ? serviceSummary(S.reports).map(g => g.name.toUpperCase()) : []);
      return renderReports();
    }
    const sgr = e.target.closest('[data-svc-grp]');
    if (sgr) {
      // смотрим, как группа выглядит сейчас: при поиске она открыта и без записи в svcToggled
      const k = sgr.dataset.svcGrp, on = sgr.closest('.sgroup').classList.toggle('open');
      on ? ui.svcToggled.add(k) : ui.svcToggled.delete(k);
      return;
    }
    const ga = e.target.closest('[data-grp-all]');
    if (ga) {
      ui.anToggled = new Set();
      if (ga.dataset.grpAll === 'open') termsData().rows.forEach(x => ui.anToggled.add('r:' + x.r.id));
      else termsData().rows.forEach(x => ui.anToggled.add('d:' + x.r.sent_date));
      return renderAnalytics();
    }
    const gr = e.target.closest('[data-grp]');
    if (gr && !e.target.closest('[data-open],[data-jump],[data-files]')) {
      const k = gr.dataset.grp; ui.anToggled.has(k) ? ui.anToggled.delete(k) : ui.anToggled.add(k);
      return renderAnalytics();
    }
    const pk = e.target.closest('[data-pick]');
    if (pk && !e.target.closest('#detail')) return pickFiles(pk.dataset.pick);
    const el = e.target.closest('[data-open],[data-new-on],[data-dash],[data-dash-tab],[data-dash-close],[data-open-card],[data-pack],[data-unpack],[data-open-folder],[data-go]');
    if (!el) return;
    const d = el.dataset;
    if (d.openFolder) { if (!(await call('open_folder', d.openFolder))) toast(t('folderNotFound'), 'bad'); return; }
    if (d.unpack) return unpackReport(+d.unpack);
    if (d.pack) return packReport(+d.pack);
    if (d.go) return go(d.go);
    if (d.dashTab) { ui.dash.reportId = +d.dashTab; ui.dashAnim = true; return renderDash(); }
    if ('dashClose' in d) return closeDash();
    if (d.openCard) return openDetail(+d.openCard);
    if (d.dash) return openDash(ui.selected, +d.dash);
    if (d.open && !e.target.closest('#detail')) return openDetail(+d.open);
    if (d.newOn) return openEditor(null, d.newOn);
  });
  document.addEventListener('scroll', hidePopover, true);

  $('#dashOverlay').onclick = e => { if (e.target.id === 'dashOverlay') closeDash(); };

  // Карточка рапорта
  $('#detailOverlay').onclick = e => { if (e.target.id === 'detailOverlay') closeDetail(); };
  $('#detail').addEventListener('click', async e => {
    const b = e.target.closest('button, [data-openfile]');
    if (!b) return;
    const d = b.dataset;
    if ('close' in d) return closeDetail();
    if (d.edit) return openEditor(findReport(+d.edit));
    if (d.del) {
      const r = findReport(+d.del);
      if (!(await ask(t('confirmDel', reportName(r)), t('del'), true))) return;
      closeDetail(); setState(await call('delete_report', r.id)); return undoToast([r.id]);
    }
    if (d.pick) return pickFiles(d.pick);
    if (d.openfile) { if (!(await call('open_file', d.openfile))) toast(t('fileMissing'), 'bad'); return; }
    if (d.folder) { if (!(await call('show_in_folder', d.folder))) toast(t('folderNotFound'), 'bad'); return; }
    if (d.relink) return setState(await call('relink_file', +d.relink));
    if (d.unlink) { if (await ask(t('confirmUnlink'), t('unlink'), true)) setState(await call('remove_file', +d.unlink)); }
  });
  $('#detail').addEventListener('change', async e => {
    const d = e.target.dataset;
    // поле даты присылает change только с готовой датой (dates.js) — сохраняем сразу: две даты подряд не теряются
    if (d.recv !== undefined) setState(await call('set_received', +d.recv, e.target.value || null));
    if (d.orderDate !== undefined) setState(await call('set_order_date', +d.orderDate, e.target.value || null));
    if (d.note !== undefined) setState(await call('set_service_note', +d.note, e.target.value));
  });

  // Перетаскивание файлов из Проводника (Tauri отдаёт полные пути и координаты)
  const zoneAt = pos => {
    const r = window.devicePixelRatio || 1;
    return document.elementFromPoint(pos.x / r, pos.y / r)?.closest('.dropzone, [data-drop-sheets]');
  };
  const clearDrag = () => $$('.dropzone.drag, [data-drop-sheets].drag').forEach(z => z.classList.remove('drag'));
  window.__TAURI__.webview.getCurrentWebview().onDragDropEvent(async ev => {
    const p = ev.payload;
    if (p.type === 'over' || p.type === 'enter') { clearDrag(); if (p.position) { zoneAt(p.position)?.classList.add('drag'); const k = window.devicePixelRatio || 1; dzOver(p.position.x / k, p.position.y / k); } return; }
    if (p.type === 'leave') { clearDrag(); return dzLeave(); }
    if (p.type !== 'drop') return;
    clearDrag();
    const dpr = window.devicePixelRatio || 1;
    const z = zoneAt(p.position) || dzNear(p.position.x / dpr, p.position.y / dpr);   // поле уже тянулось к файлу — значит, примет
    if (!z) { dzLeave(); return toast(t('dropWhere')); }
    const { kind, id } = z.dataset;
    dzEat(z, p.position.x / dpr, p.position.y / dpr, p.paths);
    if (kind === 'prefill') { setTimeout(() => dzDone(), 700); return prefillFromPaths(p.paths); }
    let res; try { res = await call('attach_paths', kind, +id, p.paths); } catch { return dzDone(); }
    // на рапорт в календаре или на доске: файлы разложены по службам, нераспознанные — списком
    if (res.left?.length) toast(t('bdLeft', esc(res.left.join(', '))), 'bad');
    else toast(res.added ? (res.done ? t('bdDone', esc(res.done.join(', '))) : t('attached', res.added)) : t('alreadyAttached'), res.added ? 'good' : '');
    setState(res.state);
    dzDone(kind, id, !!res.added);
    if (res.added) await refreshPack(kind === 'sheets' ? 'report' : kind, +id);
  });

  // Редактор
  $('#editCancel').onclick = closeEditor;
  $('#editOverlay').onclick = e => { if (e.target.id === 'editOverlay') closeEditor(); };
  const si = $('#svcInput');
  si.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ',') && si.value.trim()) { e.preventDefault(); addServiceNames(si.value); si.value = ''; }
    else if (e.key === 'Enter') e.preventDefault();
    else if (e.key === 'Backspace' && !si.value && editServices.length) { editServices.pop(); renderChips(); }
  });
  si.addEventListener('paste', e => { const x = e.clipboardData.getData('text'); if (/[\n,;]/.test(x)) { e.preventDefault(); addServiceNames(x); } });
  si.addEventListener('change', () => { if (S.service_names.includes(si.value)) { addServiceNames(si.value); si.value = ''; } });
  // «×» у службы — только мышью: фокус на себя не берёт, а Enter/пробел его не нажимают
  // (раньше Enter после выбора службы иногда попадал на «×» и служба пропадала)
  $('#svcChips').addEventListener('mousedown', e => { if (e.target.closest('[data-rm]')) e.preventDefault(); });
  $('#svcChips').onclick = e => {
    const b = e.target.closest('[data-rm]');
    if (b && e.detail > 0) { editServices.splice(+b.dataset.rm, 1); renderChips(); }
    si.focus();
  };
  $('#svcChips').addEventListener('keydown', e => { if (e.target !== si && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); si.focus(); } });
  let saving = false;   // второй Enter или двойной щелчок по «Сохранить» не создаёт второй такой же рапорт
  $('#editForm').onsubmit = async e => {
    e.preventDefault();
    if (saving) return;
    saving = true;
    const btn = $('#editForm button[type=submit]'); btn.disabled = true;
    try { await saveEditor(e.target); } catch (err) { console.error(err); } finally { saving = false; btn.disabled = false; }
  };
  const saveEditor = async f => {
    if (si.value.trim()) { addServiceNames(si.value); si.value = ''; }
    if (!editServices.length && !(await ask(t('confirmNoSvc'), t('save')))) return;
    // рапорт с таким номером уже есть — это бывает (одинаковые названия, разное содержимое), но переспросим
    const key = dupKey({ number: f.number.value });
    const same = key ? S.reports.filter(x => x.id !== editId && dupKey(x) === key) : [];
    if (same.length && !(await ask(t('dupAsk', reportName({ number: f.number.value.trim() }, false), same.map(x => `• ${t('sentOn', ru(x.sent_date))} — ${dupHint(x)}`).join('\n')), t('dupCreate')))) return;
    const res = await call('save_report', { id: editId, number: f.number.value, title: f.title.value, sent_date: f.sent_date.value, note: f.note.value, services: editServices, tags: formTags() });
    closeEditor();
    ui.selected = f.sent_date.value; ui.month = firstOfMonth(parse(f.sent_date.value));
    setState(res.state);
    openDetail(res.id);
    // новый рапорт уже с файлом (из документа или папки) — просить прикрепить файл незачем
    toast(editId || findReport(res.id)?.files?.length ? t('saved') : t('created'), 'good');
  };

  // Волна от нажатия на кнопку
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn, .nav-btn, .seg button');
    if (!b || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
    const w = document.createElement('span');
    w.className = 'ripple';
    w.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.appendChild(w);
    setTimeout(() => w.remove(), 600);
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !$('#confirmOverlay').classList.contains('hidden')) return;
    if (!$('#popover').classList.contains('hidden')) hidePopover();
    else if (!$('#editOverlay').classList.contains('hidden')) closeEditor();
    else if (ui.openReportId) closeDetail();
    else if (ui.dash) closeDash();
  });
}

/* ================= Связь с Rust (Tauri) ================= */
function makeApi() {
  const inv = window.__TAURI__.core.invoke;
  return {
    get_state: () => inv('get_state'),
    save_report: data => inv('save_report', { data }),
    delete_report: reportId => inv('delete_report', { reportId }),
    set_received: (serviceId, value) => inv('set_received', { serviceId, value }),
    set_order_date: (reportId, value) => inv('set_order_date', { reportId, value }),
    set_service_note: (serviceId, note) => inv('set_service_note', { serviceId, note }),
    save_settings: data => inv('save_settings', { data }),
    pick_files: (kind, ownerId) => inv('pick_files', { kind, ownerId }),
    attach_paths: (kind, ownerId, paths) => inv('attach_paths', { kind, ownerId, paths }),
    remove_file: fileId => inv('remove_file', { fileId }),
    relink_file: fileId => inv('relink_file', { fileId }),
    open_file: path => inv('open_file', { path }),
    show_in_folder: path => inv('show_in_folder', { path }),
    open_folder: path => inv('open_folder', { path }),
    export_report: (title, sheets) => inv('export_report', { title, sheets }),
    pack_report: reportId => inv('pack_report', { reportId }),
    unpack_report: reportId => inv('unpack_report', { reportId }),
    pick_archive_dir: () => inv('pick_archive_dir'),
    pick_cloud_dir: () => inv('pick_cloud_dir'),
    backup_package: reportId => inv('backup_package', { reportId }),
    backup_all_packages: force => inv('backup_all_packages', { force }),
    pick_emblem: () => inv('pick_emblem'),
    clear_emblem: () => inv('clear_emblem'),
    get_emblem: () => inv('get_emblem'),
    export_bundle: includeFiles => inv('export_bundle', { includeFiles }),
    import_bundle: () => inv('import_bundle'),
    notify: (title, body) => inv('notify', { title, body }),
    create_shortcuts: desktop => inv('create_shortcuts', { desktop }),
    tray_update: (tip, open, check, quit) => inv('tray_update', { tip, open, check, quit }),
    autostart: (on = null) => inv('autostart', { on }),
    index_files: () => inv('index_files'),
    search_content: query => inv('search_content', { query }),
    get_history: (reportId, limit) => inv('get_history', { reportId, limit }),
    restore_trash: trashId => inv('restore_trash', { trashId }),
    purge_trash: trashId => inv('purge_trash', { trashId }),
    save_service_dir: entry => inv('save_service_dir', { entry }),
    set_sent_date: (reportId, date) => inv('set_sent_date', { reportId, date }),
    bulk_received: (reportIds, date) => inv('bulk_received', { reportIds, date }),
    bulk_delete: reportIds => inv('bulk_delete', { reportIds }),
    import_excel_read: () => inv('import_excel_read'),
    import_reports: (items, source) => inv('import_reports', { items, source }),
    save_doc: (fileName, html) => inv('save_doc', { fileName, html }),
    set_service_due: (serviceId, date, reason) => inv('set_service_due', { serviceId, date, reason }),
    log_reminders: (serviceIds, note) => inv('log_reminders', { serviceIds, note }),
    get_reminders: serviceId => inv('get_reminders', { serviceId }),
    delete_reminder: ids => inv('delete_reminder', { ids }),
    cal_sync: () => inv('cal_sync'),
    set_badges: counts => inv('set_badges', { counts }),
    cal_all_history: () => inv('cal_all_history'),
    ical_connect: (user, pass) => inv('ical_connect', { user, pass }),
    ical_disconnect: () => inv('ical_disconnect'),
    ical_open_apple: () => inv('ical_open_apple'),
  };
}

/* ================= Старт ================= */
async function start() {
  api = makeApi();
  bind(); bindToasts();
  bindFeatures();
  S = await call('get_state');
  await loadEmblem();
  setState();
  document.body.classList.add('ready');
  setTimeout(() => { checkDeadlines(); checkWeekly(); }, 3000);
  window.__TAURI__.event.listen('tray-check', () => trayCheck());
  window.__TAURI__.event.listen('ical', e => { S.settings.ical_status = e.payload; icalStatus(); calDone(e.payload); });
  window.__TAURI__.event.listen('index-progress', e => { ui.content.progress = e.payload; ui.content.running = true; if (!renderSearchDrop._t) renderSearchDrop._t = setTimeout(() => { renderSearchDrop._t = null; renderSearchDrop(); }, 400); });
  window.__TAURI__.event.listen('index-done', () => { ui.content.progress = null; ui.content.running = false; ui.content.q = ''; if (q().length >= 2) runContentSearch(); });
  // раз в 15 минут обновляем счётчики дней и проверяем сроки
  setInterval(async () => {
    const st = await call('get_state');
    if (!ui.openReportId && !ui.dash) setState(st); else { S = st; markDuplicates(); }
    checkDeadlines();
    checkWeekly();
  }, 15 * 60000);
}
document.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
// запускаем, когда загружены все скрипты: разделы и обёртки лежат в файлах после этого
document.addEventListener('DOMContentLoaded', start);
