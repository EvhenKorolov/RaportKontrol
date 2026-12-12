/* ================= Живые элементы управления =================
   Календарь выбора дат, путь рапорта в карточке, кнопки с ходом работы, подсветка кольцевых
   диаграмм со списком рапортов и поле, которое «принимает» перетащенный файл.
   Стопка уведомлений и сдвиг-подтверждение — в app.js (toast, ask). */
Object.assign(I18N.ru, {
  dpWd: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  dpToday: 'Сегодня', dpYest: 'Вчера', dpClear: 'Очистить', dpMonth: 'Этот месяц', dpPrev: 'Прошлый', dpQuarter: 'Квартал', dpYear: 'Год', dpAll: 'Всё время',
  dpStart: 'Выберите начало периода', dpEnd: 'Теперь конец периода', dpOff: 'нерабочий день', dpTitle: 'Выбор даты', dpPY: 'Прошлый год', dpPM: 'Предыдущий месяц', dpNM: 'Следующий месяц', dpNY: 'Следующий год',
  rtSent: 'Отправлен', rtSheets: 'Ведомости', rtOrder: 'Приказ', rtPack: 'Пакет', rtWait: s => `ждём: ${s}`, rtLate: s => `просрочено: ${s}`, rtMore: n => `и ещё ${n}`, rtNoOrd: 'ещё нет', rtTurn: 'пора прикрепить', rtPackGo: 'можно собрать', rtPackUpd: 'нужно обновить', rtAttached: 'прикреплён', rtPlus: n => `+${n} дн.`,
  dnOpen: 'Показать список', slGo: 'Сдвиньте, чтобы подтвердить', slKeys: 'Сдвиньте вправо мышью или стрелкой →', ttClose: 'Убрать' });
Object.assign(I18N.uk, {
  dpWd: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'],
  dpToday: 'Сьогодні', dpYest: 'Вчора', dpClear: 'Очистити', dpMonth: 'Цей місяць', dpPrev: 'Минулий', dpQuarter: 'Квартал', dpYear: 'Рік', dpAll: 'Увесь час',
  dpStart: 'Оберіть початок періоду', dpEnd: 'Тепер кінець періоду', dpOff: 'неробочий день', dpTitle: 'Вибір дати', dpPY: 'Минулий рік', dpPM: 'Попередній місяць', dpNM: 'Наступний місяць', dpNY: 'Наступний рік',
  rtSent: 'Відправлено', rtSheets: 'Відомості', rtOrder: 'Наказ', rtPack: 'Пакет', rtWait: s => `чекаємо: ${s}`, rtLate: s => `прострочено: ${s}`, rtMore: n => `і ще ${n}`, rtNoOrd: 'ще немає', rtTurn: 'час прикріпити', rtPackGo: 'можна зібрати', rtPackUpd: 'треба оновити', rtAttached: 'прикріплено', rtPlus: n => `+${n} дн.`,
  dnOpen: 'Показати список', slGo: 'Зсуньте, щоб підтвердити', slKeys: 'Зсуньте вправо мишею або стрілкою →', ttClose: 'Прибрати' });
Object.assign(I18N.en, {
  dpWd: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  dpToday: 'Today', dpYest: 'Yesterday', dpClear: 'Clear', dpMonth: 'This month', dpPrev: 'Last month', dpQuarter: 'Quarter', dpYear: 'Year', dpAll: 'All time',
  dpStart: 'Pick the start of the period', dpEnd: 'Now pick the end', dpOff: 'non-working day', dpTitle: 'Choose a date', dpPY: 'Previous year', dpPM: 'Previous month', dpNM: 'Next month', dpNY: 'Next year',
  rtSent: 'Sent', rtSheets: 'Sheets', rtOrder: 'Order', rtPack: 'Package', rtWait: s => `waiting: ${s}`, rtLate: s => `overdue: ${s}`, rtMore: n => `and ${n} more`, rtNoOrd: 'none yet', rtTurn: 'time to attach', rtPackGo: 'ready to build', rtPackUpd: 'needs an update', rtAttached: 'attached', rtPlus: n => `+${n} d`,
  dnOpen: 'Show the list', slGo: 'Slide to confirm', slKeys: 'Slide right with the mouse or the → key', ttClose: 'Dismiss' });

const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= 1. Календарь выбора дат =================
   Поле остаётся обычным: дату по-прежнему можно напечатать. Вместо системного календаря — стеклянный.
   Поля «с … по …» в «Отчётах» открывают выбор периода двумя щелчками. */
const DP = { pop: null, inp: null, month: null, range: null, from: '', to: '', half: false, hover: '', focus: '' };
const DP_RANGE = ['#anFrom', '#anTo'];
const dpOpened = () => !!DP.inp;
/** Нерабочий день: суббота, воскресенье или дата из настроек («01.01», «31.12.2026»). */
function dpOff(d) {
  const x = parse(d); if (x.getDay() === 0 || x.getDay() === 6) return true;
  for (const m of (S.settings.holidays || '').matchAll(/(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?/g))
    if (+m[1] === x.getDate() && +m[2] === x.getMonth() + 1 && (!m[3] || +m[3] === x.getFullYear())) return true;
  return false;
}
const dpDis = d => !DP.range && !!((DP.inp.min && d < DP.inp.min) || (DP.inp.max && d > DP.inp.max));
function dpOpen(inp, keyboard = false) {
  if (inp.disabled || inp.readOnly || DP.inp === inp) return;
  dpClose();
  if (glIsOpen()) glClose();
  if (!DP.pop) {
    DP.pop = document.createElement('div');
    DP.pop.className = 'gl-pop dp hidden'; DP.pop.setAttribute('role', 'dialog');
    document.body.append(DP.pop);
    DP.pop.addEventListener('mousedown', e => e.preventDefault());   // поле не теряет курсор
    DP.pop.addEventListener('click', dpClick);
    DP.pop.addEventListener('mouseover', e => { const b = e.target.closest('[data-d]'); if (b && DP.half && DP.hover !== b.dataset.d) { DP.hover = b.dataset.d; dpMarks(); } });
  }
  DP.inp = inp;
  DP.range = DP_RANGE.some(s => inp.matches(s)) ? DP_RANGE.map(s => $(s)) : null;
  DP.half = false; DP.hover = '';
  if (DP.range) { DP.from = DP.range[0].value; DP.to = DP.range[1].value; }
  DP.focus = inp.value || (DP.range && (DP.from || DP.to)) || S.today;
  DP.month = DP.focus.slice(0, 8) + '01';
  DP.pop.classList.remove('hidden'); DP.pop.setAttribute('aria-label', t('dpTitle'));
  inp.classList.add('dp-open');
  dpDraw(); dpPlace();
  DP.pop.classList.remove('show'); void DP.pop.offsetWidth; DP.pop.classList.add('show');
  if (keyboard) dpFocus(DP.focus);
}
function dpClose(back = false) {
  if (!DP.inp) return;
  const inp = DP.inp; DP.inp = null;
  DP.pop.classList.add('hidden'); inp.classList.remove('dp-open');
  if (back && document.contains(inp)) inp.focus();
}
function dpPlace() {
  const p = DP.pop, r = DP.inp.getBoundingClientRect(), h = p.offsetHeight, w = p.offsetWidth;
  const up = innerHeight - r.bottom - 10 < h && r.top - 10 > innerHeight - r.bottom;
  p.classList.toggle('up', up);
  p.style.left = Math.min(Math.max(8, r.left), innerWidth - w - 8) + 'px';
  p.style.top = Math.min(Math.max(8, up ? r.top - h - 6 : r.bottom + 6), Math.max(8, innerHeight - h - 8)) + 'px';
}
function dpDraw() {
  const m = parse(DP.month), start = mondayOf(DP.month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const nav = (a, tip, path) => `<button type="button" class="dp-nav" data-dp="${a}" title="${esc(t(tip))}" aria-label="${esc(t(tip))}"><svg viewBox="0 0 24 24"><path d="${path}"/></svg></button>`;
  const noClear = DP.inp.required || DP.inp.id === 'bulkDate' || DP.inp.matches('.due-in');
  const pre = DP.range ? [['month', 'dpMonth'], ['prev', 'dpPrev'], ['quarter', 'dpQuarter'], ['year', 'dpYear'], ['all', 'dpAll']]
    : [['yest', 'dpYest'], ['today', 'dpToday'], ...(noClear ? [] : [['clear', 'dpClear']])];
  const preOff = a => !DP.range && ((a === 'today' && dpDis(S.today)) || (a === 'yest' && dpDis(addDays(S.today, -1))));
  DP.pop.innerHTML = `<div class="dp-head">${nav('py', 'dpPY', 'M12 6l-6 6 6 6M19 6l-6 6 6 6')}${nav('pm', 'dpPM', 'M15 6l-6 6 6 6')}
      <b class="dp-title" aria-live="polite">${t('months')[m.getMonth()]} ${m.getFullYear()}</b>${nav('nm', 'dpNM', 'M9 6l6 6-6 6')}${nav('ny', 'dpNY', 'M5 6l6 6-6 6M12 6l6 6-6 6')}</div>
    ${DP.range ? '<div class="dp-hint muted small"></div>' : ''}
    <div class="dp-grid">${t('dpWd').map((x, i) => `<span class="dp-wd${i > 4 ? ' off' : ''}">${x}</span>`).join('')}
      ${days.map(d => {
        const off = dpOff(d);
        return `<button type="button" class="dp-d${d.slice(0, 7) !== DP.month.slice(0, 7) ? ' out' : ''}${off ? ' off' : ''}${d === S.today ? ' today' : ''}" data-d="${d}" tabindex="-1"${dpDis(d) ? ' disabled' : ''} aria-label="${ru(d)}"${off ? ` title="${esc(t('dpOff'))}"` : ''}><span>${parse(d).getDate()}</span></button>`;
      }).join('')}</div>
    <div class="dp-foot">${pre.map(([a, k]) => `<button type="button" class="dp-pre" data-dp="${a}"${preOff(a) ? ' disabled' : ''}>${t(k)}</button>`).join('')}</div>`;
  dpMarks();
}
/** Выбранный день или период: только классы, без перерисовки. */
function dpMarks() {
  let a = DP.inp.value, b = a;
  if (DP.range) { a = DP.from; b = DP.half ? (DP.hover || DP.from) : DP.to; if (DP.half && b < a) [a, b] = [b, a]; }
  $$('.dp-d', DP.pop).forEach(el => {
    const d = el.dataset.d, sel = d === a || d === b;
    el.classList.toggle('sel', sel); el.setAttribute('aria-pressed', sel);
    // задан только один край — период открытый
    const inR = !!DP.range && !!(a || b) && a !== b && (!a || d >= a) && (!b || d <= b);
    el.classList.toggle('in', inR); el.classList.toggle('r0', inR && d === a); el.classList.toggle('r1', inR && d === b);
  });
  const h = $('.dp-hint', DP.pop); if (h) h.textContent = t(DP.half ? 'dpEnd' : 'dpStart');
}
function dpGo(d) { DP.focus = d; const m = d.slice(0, 8) + '01'; if (m !== DP.month) { DP.month = m; dpDraw(); dpPlace(); } }
function dpFocus(d) { dpGo(d); $(`.dp-d[data-d="${d}"]`, DP.pop)?.focus(); }
function dpShift(months) { const m = parse(DP.month); m.setMonth(m.getMonth() + months); DP.month = DP.focus = iso(m); dpDraw(); dpPlace(); }
function dpSet(inp, v) {
  if (inp.value === v) return;
  inp.value = v;
  inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
}
function dpRange(a, b) {
  const [f, to] = DP.range; dpClose(true);
  if (f.value === a) return dpSet(to, b);
  to.value = b;   // обе даты меняем до пересчёта, чтобы отчёт не строился дважды
  dpSet(f, a);
}
function dpPick(d) {
  if (dpDis(d)) return;
  if (!DP.range) { const inp = DP.inp; dpClose(true); return dpSet(inp, d); }
  if (!DP.half) { DP.from = d; DP.to = ''; DP.half = true; DP.hover = d; DP.focus = d; return dpMarks(); }
  dpRange(...[DP.from, d].sort());
}
function dpClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.d) return dpPick(b.dataset.d);
  const a = b.dataset.dp, step = { py: -12, pm: -1, nm: 1, ny: 12 }[a];
  if (step) return dpShift(step);
  if (a === 'today') return dpPick(S.today);
  if (a === 'yest') return dpPick(addDays(S.today, -1));
  if (a === 'clear') { const inp = DP.inp; dpClose(true); return dpSet(inp, ''); }
  const now = parse(S.today), y = now.getFullYear(), m = now.getMonth(), q0 = m - m % 3, f = (mm, dd) => iso(new Date(y, mm, dd));
  dpRange(...{ month: [f(m, 1), f(m + 1, 0)], prev: [f(m - 1, 1), f(m, 0)], quarter: [f(q0, 1), f(q0 + 3, 0)], year: [f(0, 1), f(11, 31)], all: ['', ''] }[a]);
}
document.addEventListener('click', e => {
  const inp = e.target.closest?.('input[type="date"]'); if (!inp) return;
  e.preventDefault();   // системный календарь не открываем
  if (e.detail !== 0) dpOpen(inp);
}, true);
document.addEventListener('mousedown', e => { if (dpOpened() && !e.target.closest('.dp') && e.target !== DP.inp) dpClose(); }, true);
document.addEventListener('input', e => {
  if (!dpOpened() || !e.isTrusted || e.target !== DP.inp || !/^(19|20)\d\d-/.test(DP.inp.value)) return;
  if (DP.range) { DP.from = DP.range[0].value; DP.to = DP.range[1].value; DP.half = false; }
  dpGo(DP.inp.value); dpMarks();
});
window.addEventListener('keydown', e => {
  const inp = e.target.matches?.('input[type="date"]') ? e.target : null;
  if (inp && (e.key === 'F4' || e.key === ' ' || (e.key === 'ArrowDown' && e.altKey))) {
    e.preventDefault(); e.stopPropagation();
    if (DP.inp === inp) dpFocus(DP.focus); else dpOpen(inp, true);
    return;
  }
  if (!dpOpened()) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return dpClose(true); }
  if (e.target === DP.inp) { if (e.key === 'Tab' || e.key === 'Enter') dpClose(); return; }
  if (!e.target.closest?.('.dp')) return;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], pg = { PageUp: -1, PageDown: 1 }[e.key];
  if (step) {
    e.preventDefault(); e.stopPropagation();
    const d = addDays(DP.focus, step); if (DP.half) DP.hover = d;
    dpFocus(d); dpMarks();
  } else if (pg) {
    e.preventDefault(); e.stopPropagation();
    const x = parse(DP.focus), end = new Date(x.getFullYear(), x.getMonth() + pg + 1, 0);
    dpFocus(iso(new Date(end.getFullYear(), end.getMonth(), Math.min(x.getDate(), end.getDate()))));
  } else if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopPropagation();
}, true);
addEventListener('resize', () => dpClose());
document.addEventListener('scroll', e => { if (dpOpened() && !e.target.closest?.('.dp')) dpPlace(); }, true);
// поле исчезло при перерисовке или закрыли окно, в котором оно стоит
new MutationObserver(() => { if (dpOpened() && !DP.inp.getClientRects().length) dpClose(); })
  .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

/* ================= 2. Путь рапорта в карточке =================
   Отправлен → ведомости → приказ → пакет: где рапорт сейчас и сколько дней занял каждый шаг. */
function routeHtml(r) {
  const n = r.services.length, left = r.services.filter(s => !s.done), late = left.filter(s => s.overdue);
  const names = l => l.slice(0, 2).map(s => s.name).join(', ') + (l.length > 2 ? ' ' + t('rtMore', l.length - 2) : '');
  const got = n > 0 && !left.length, last = got ? r.services.map(s => s.received_date).filter(Boolean).sort().pop() : null;
  const gap = (a, b) => a && b && b >= a ? t('rtPlus', CH.diff(a, b)) : '';
  const st = [
    { id: 'files', ic: 'send', name: t('rtSent'), sub: ru(r.sent_date), ok: true },
    { id: 'sheets', ic: 'clip', name: `${t('rtSheets')}${n ? ` ${n - left.length}/${n}` : ''}`, ok: got, late: late.length > 0, gap: gap(r.sent_date, last), part: n ? (n - left.length) / n : 0,
      sub: !n ? t('noServices') : got ? ru(last) : late.length ? t('rtLate', names(late)) : t('rtWait', names(left)) },
    { id: 'order', ic: 'order', name: t('rtOrder'), ok: !!r.has_order, gap: r.has_order ? gap(last, r.order_date) : '',
      sub: r.has_order ? (r.order_date ? ru(r.order_date) : t('rtAttached')) : got ? t('rtTurn') : t('rtNoOrd') },
  ];
  if (S.settings.archive_dir || r.archive_path) {
    const fresh = !!r.archive_path && !r.needs_pack, at = r.packed_at?.slice(0, 10);
    st.push({ id: 'pack', ic: 'box', name: t('rtPack'), ok: fresh, gap: fresh ? gap(r.order_date, at) : '',
      sub: fresh ? (at ? ru(at) : '✓') : r.archive_path ? t('rtPackUpd') : got ? t('rtPackGo') : '—' });
  }
  const cur = st.findIndex(x => !x.ok);
  return `<div class="route" style="--n:${st.length}">${st.map((x, i) => {
    const cls = x.ok ? 'ok' : x.late ? 'late' : i === cur ? 'cur' : 'todo', next = st[i + 1];
    const fill = !next || !x.ok ? 0 : next.ok ? 100 : next.part ? Math.round(next.part * 100) : 0;
    return `<button type="button" class="rt ${cls}" data-route="${x.id}" title="${esc(`${x.name}: ${x.sub}`)}">
      <span class="rt-dot">${svgIc(x.ok ? 'tick' : x.ic)}</span>${next ? `<span class="rt-line"><i style="--w:${fill}%"></i>${next.gap ? `<em>${next.gap}</em>` : ''}</span>` : ''}
      <b>${esc(x.name)}</b><small>${esc(x.sub)}</small></button>`;
  }).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-route]'); if (!b) return;
  const el = $({ files: '.dropzone[data-kind="report"]', sheets: '.svc', order: '.order-box', pack: '.arch-wrap' }[b.dataset.route], $('#detail')); if (!el) return;
  el.scrollIntoView({ behavior: calmMotion() ? 'auto' : 'smooth', block: 'center' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
});

/* ================= 3. Кнопки с ходом работы =================
   Состояние хранится по селектору кнопки, а не в самой кнопке: экран во время работы перерисовывается. */
const BUSY = new Map();
const busyCls = el => [...el.classList].filter(c => c.startsWith('bz-'));
function busyPaint() {
  for (const [sel, b] of BUSY) for (const el of $$(sel)) {
    let z = $(':scope > .bz', el);
    if (!z) {
      el.insertAdjacentHTML('beforeend', '<span class="bz" aria-hidden="true"><span class="bz-bar"><i></i></span><em></em><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>');
      z = $(':scope > .bz', el);
    }
    const cls = `bz-on bz-${b.state}${b.part == null ? ' bz-any' : ''}`;
    if (el.dataset.bz !== cls) { el.classList.remove(...busyCls(el)); el.classList.add(...cls.split(' ')); el.dataset.bz = cls; el.setAttribute('aria-busy', b.state === 'run'); }
    if (b.part != null) { z.style.setProperty('--p', b.part); const txt = Math.round(b.part * 100) + '%', em = $('em', z); if (em.textContent !== txt) em.textContent = txt; }
  }
}
function busyClear(sel, b) {
  if (BUSY.get(sel) !== b) return;
  BUSY.delete(sel);
  $$(sel).forEach(el => { el.classList.remove(...busyCls(el)); delete el.dataset.bz; el.removeAttribute('aria-busy'); $(':scope > .bz', el)?.remove(); });
}
/** Показать ход работы на кнопке. fn получает step(доля); вернула false — отменено или ошибка, галочки не будет. */
async function busyRun(sel, fn) {
  if (BUSY.get(sel)?.state === 'run') return;
  const b = { state: 'run', part: null }, t0 = performance.now(); BUSY.set(sel, b); busyPaint();
  let ok = false;
  try {
    const res = await fn(p => { b.part = Math.max(0, Math.min(1, p)); busyPaint(); });
    ok = res !== false; return res;
  } finally {
    setTimeout(() => {
      if (!ok) return busyClear(sel, b);
      b.state = 'ok'; b.part = null; busyPaint();
      setTimeout(() => busyClear(sel, b), 1300);
    }, Math.max(0, 450 - (performance.now() - t0)));   // мгновенная работа не мигает
  }
}
document.addEventListener('click', e => { if (e.target.closest?.('.bz-run')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
let busyQ = false;
new MutationObserver(() => {
  if (busyQ || !BUSY.size) return;
  busyQ = true; requestAnimationFrame(() => { busyQ = false; busyPaint(); });
}).observe(document.body, { childList: true, subtree: true });
{
  const _pack = packReport, _backup = backupRun, _watch = watchRun;
  packReport = (id, silent) => busyRun(`.btn[data-pack="${id}"]`, () => _pack(id, silent));
  backupRun = force => force && S.settings.backup_dir ? busyRun('[data-mx="bk-now"]', () => _backup(true)) : _backup(force);
  watchRun = (retry, manual) => manual && S.settings.watch_dir ? busyRun(retry ? '[data-mx="w-retry"]' : '[data-mx="w-now"]', () => _watch(retry, true)) : _watch(retry, manual);
}
/** Синхронизация идёт в фоне: ждём событие «ical» о её окончании. */
let calWait = null;
function calBusy(sel, start) {
  return busyRun(sel, async () => {
    const end = new Promise(res => { calWait = res; setTimeout(() => res(false), 180000); });
    await start();
    return end;
  });
}
function calDone(payload) { calWait?.(!String(payload || '').startsWith('err')); calWait = null; }

/* ================= 4. Кольцевые диаграммы =================
   Наведение выделяет долю и показывает её число в центре; щелчок открывает список рапортов этой доли. */
const DN = '.donut-seg, .donut-legend > [data-i]';
function donutFocus(box, i) {
  $$(DN, box).forEach(el => { el.classList.toggle('on', el.dataset.i === i); el.classList.toggle('dim', i != null && el.dataset.i !== i); });
  const c = $('.donut-center', box), row = i == null ? null : $(`.donut-legend > [data-i="${i}"]`, box);
  if (!c) return;
  if (!row) { c.classList.remove('hov'); return; }
  let h = $('.donut-hov', c);
  if (!h) { c.insertAdjacentHTML('beforeend', '<div class="donut-hov"><b></b><span></span></div>'); h = $('.donut-hov', c); }
  h.children[0].textContent = $('b', row).textContent; h.children[1].textContent = row.dataset.name; c.classList.add('hov');
}
for (const [ev, on] of [['mouseover', true], ['mouseout', false], ['focusin', true], ['focusout', false]]) document.addEventListener(ev, e => {
  const el = e.target.closest?.(DN), box = el?.closest('.donut-box'); if (!box) return;
  if (!on && e.relatedTarget?.closest?.(DN)?.closest('.donut-box') === box) return;
  donutFocus(box, on ? el.dataset.i : null);
});
document.addEventListener('click', e => {
  const el = e.target.closest(DN), row = el && $(`.donut-legend > [data-i="${el.dataset.i}"]`, el.closest('.donut-box'));
  if (row?.dataset.list) openRepList(row.dataset.name, row.dataset.color, row.dataset.list);
});
/** Окно со списком: рапорты или пары «служба · рапорт». items — строка «рапорт:служба,…». */
function openRepList(title, color, items) {
  let o = $('#repList');
  if (!o) {
    o = document.createElement('div'); o.id = 'repList'; o.className = 'overlay hidden'; document.body.append(o);
    o.addEventListener('click', e => {
      e.stopPropagation();
      const row = e.target.closest('[data-open]');
      if (row) { closeRepList(); openDetail(+row.dataset.open); } else if (e.target === o || e.target.closest('[data-rl-x]')) closeRepList();
    });
  }
  const list = items.split(',').map(x => { const [rid, sid] = x.split(':').map(Number), r = findReport(rid); return r && { r, s: sid ? r.services.find(s => s.id === sid) : null }; })
    .filter(Boolean).sort((a, b) => b.r.sent_date.localeCompare(a.r.sent_date));
  const info = s => s.days != null ? `<span class="muted small nowrap${svcNorm(s) && s.days > svcNorm(s) ? ' late-t' : ''}">${t('days', s.days)}</span>`
    : s.overdue ? `<span class="h-late">${t('lateBy', (s.open_days ?? 0) - svcNorm(s))}</span>` : `<span class="muted small nowrap">${t('days', s.open_days ?? 0)}</span>`;
  o.innerHTML = `<div class="sheet glass rl-box" role="dialog" aria-label="${esc(title)}" tabindex="-1">
    <div class="rl-head"><i style="background:${color}"></i><h3>${esc(title)}</h3><span class="muted">${list.length}</span><button class="icon-btn" data-rl-x title="${esc(t('ttClose'))}" aria-label="${esc(t('ttClose'))}">${svgIc('close')}</button></div>
    <div class="rl-list hm-list">${list.map(({ r, s }) => `<button type="button" class="h-row" data-open="${r.id}"><span class="h-when">${ru(r.sent_date).slice(0, 5)}</span>
      <span class="h-name">${s ? `<b>${esc(s.name)}</b> · ` : ''}${esc(reportName(r))}${!s && r.title ? ` <span class="muted">${esc(r.title)}</span>` : ''}</span><span class="grow"></span>${s ? info(s) : statusBadge(r)}</button>`).join('')}</div></div>`;
  o._back = document.activeElement; o.classList.remove('hidden'); $('.rl-box', o).focus();
}
function closeRepList() {
  const o = $('#repList'); if (!o || o.classList.contains('hidden')) return false;
  o.classList.add('hidden'); if (document.contains(o._back)) o._back?.focus?.();
  return true;
}
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !dpOpened() && closeRepList()) { e.preventDefault(); e.stopPropagation(); } }, true);

/* ================= 5. Приём файла =================
   Граница поля тянется к файлу, «глотает» его и наливается зелёным, когда файл прикреплён. */
const DZ = { el: null, zone: null, r: null, x: 0, top: 0, bot: 0, vt: 0, vb: 0, tt: 0, tb: 0, raf: 0, mode: '' };
const DZ_M = 64;   // запас вокруг поля, куда может вытянуться граница
function dzNear(x, y) {
  let best = null, bd = 60;
  for (const z of $$('.dropzone')) {
    const r = z.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (d >= bd) continue;
    const at = document.elementFromPoint(Math.min(Math.max(r.left + 4, x), r.right - 4), Math.min(Math.max(r.top + 4, y), r.bottom - 4));
    if (at && z.contains(at)) { best = z; bd = d; }
  }
  return best;
}
function dzRect(z) {
  DZ.zone = z; const r = DZ.r = z.getBoundingClientRect();
  if (!DZ.el) {
    DZ.el = document.createElement('div'); DZ.el.className = 'dz-mem';
    DZ.el.innerHTML = '<svg class="dz-edge"><path/></svg><span class="dz-tick"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
    document.body.append(DZ.el);
  }
  DZ.el.style.cssText = `left:${r.left - DZ_M}px;top:${r.top - DZ_M}px;width:${r.width + DZ_M * 2}px;height:${r.height + DZ_M * 2}px`;
}
function dzDraw() {
  const r = DZ.r, x0 = DZ_M, y0 = DZ_M, x1 = x0 + r.width, y1 = y0 + r.height, c = 10, w = Math.min(84, r.width / 2 - c);
  const cx = Math.min(Math.max(DZ.x - r.left + DZ_M, x0 + c + w), x1 - c - w), a = DZ.top, b = DZ.bot;
  $('path', DZ.el).setAttribute('d', `M${x0 + c} ${y0}L${cx - w} ${y0}C${cx - w * .45} ${y0} ${cx - w * .4} ${y0 - a} ${cx} ${y0 - a}S${cx + w * .45} ${y0} ${cx + w} ${y0}L${x1 - c} ${y0}Q${x1} ${y0} ${x1} ${y0 + c}L${x1} ${y1 - c}Q${x1} ${y1} ${x1 - c} ${y1}`
    + `L${cx + w} ${y1}C${cx + w * .45} ${y1} ${cx + w * .4} ${y1 + b} ${cx} ${y1 + b}S${cx - w * .45} ${y1} ${cx - w} ${y1}L${x0 + c} ${y1}Q${x0} ${y1} ${x0} ${y1 - c}L${x0} ${y0 + c}Q${x0} ${y0} ${x0 + c} ${y0}Z`);
}
function dzTick() {
  DZ.raf = 0; if (!DZ.zone) return;
  if (calmMotion()) { DZ.top = DZ.bot = 0; return dzDraw(); }
  DZ.vt = (DZ.vt + (DZ.tt - DZ.top) * .2) * .74; DZ.top += DZ.vt;
  DZ.vb = (DZ.vb + (DZ.tb - DZ.bot) * .2) * .74; DZ.bot += DZ.vb;
  dzDraw();
  if (Math.abs(DZ.vt) + Math.abs(DZ.vb) + Math.abs(DZ.tt - DZ.top) + Math.abs(DZ.tb - DZ.bot) > .08) dzRun();
}
function dzRun() { if (!DZ.raf) DZ.raf = requestAnimationFrame(dzTick); }
/** Файл несут над окном: x, y — координаты в окне. */
function dzOver(x, y) {
  if (DZ.mode === 'ok') { clearTimeout(DZ.end); DZ.mode = ''; }
  if (DZ.mode) return;
  const z = dzNear(x, y); if (!z) return dzLeave();
  if (z !== DZ.zone) DZ.top = DZ.bot = DZ.vt = DZ.vb = 0;
  dzRect(z); DZ.x = x;
  const r = DZ.r, up = r.top - y, dn = y - r.bottom, pull = d => Math.min(d * .9, 46) * (1 - d / 110);
  const inside = up <= 0 && dn <= 0 && x >= r.left && x <= r.right;
  DZ.tt = up > 0 ? pull(up) : inside ? 7 : 0; DZ.tb = dn > 0 ? pull(dn) : inside ? 7 : 0;
  DZ.el.className = 'dz-mem on' + (inside ? ' in' : '');
  dzRun();
}
function dzLeave() { if (DZ.mode) return; DZ.zone = null; if (DZ.el) DZ.el.className = 'dz-mem'; }
/** Файл отпустили: он влетает в поле, а бугорок уходит по границе вправо. */
function dzEat(zone, x, y, paths) {
  clearTimeout(DZ.end); DZ.mode = '';
  if (!zone?.matches('.dropzone')) return dzLeave();
  dzRect(zone); DZ.mode = 'eat'; DZ.x = x; DZ.el.className = 'dz-mem on in';
  if (calmMotion()) return dzRun();
  const name = String(paths?.[0] || '').split(/[\\/]/).pop(), r = DZ.r, tx = Math.min(Math.max(x, r.left + 60), r.right - 60), ty = r.top + r.height / 2;
  const pill = document.createElement('div'); pill.className = 'dz-pill';
  pill.innerHTML = `${svgIc('file')}<span>${esc(name)}</span>${paths?.length > 1 ? `<b>+${paths.length - 1}</b>` : ''}`;
  document.body.append(pill);
  const fly = pill.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,-120%) scale(1)`, opacity: 1 }, { transform: `translate(${tx}px,${ty}px) translate(-50%,-50%) scale(.2)`, opacity: .2 }], { duration: 320, easing: 'cubic-bezier(.5,-.2,.8,.6)' });
  fly.onfinish = fly.oncancel = () => pill.remove();
  DZ.tt = DZ.tb = 11; dzRun();
  const t0 = performance.now() + 260, run = now => {
    if (DZ.mode !== 'eat' || !DZ.zone) return;
    const k = Math.max(0, Math.min(1, (now - t0) / 520));
    DZ.x = x + (r.right - x) * k * k; if (k >= 1) DZ.tt = DZ.tb = 0;
    dzRun(); if (k < 1) requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}
/** Итог: поле после перерисовки находим заново по виду и номеру. */
function dzDone(kind, id, ok) {
  const z = ok && $$(`.dropzone[data-kind="${kind}"][data-id="${id}"]`).find(x => x.getClientRects().length);
  if (!z) { DZ.mode = ''; return dzLeave(); }
  dzRect(z); DZ.mode = 'ok'; DZ.tt = DZ.tb = 0; DZ.el.className = 'dz-mem on ok'; dzDraw(); dzRun();
  clearTimeout(DZ.end); DZ.end = setTimeout(() => { DZ.mode = ''; dzLeave(); }, 1100);
}
