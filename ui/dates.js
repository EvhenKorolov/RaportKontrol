/* ================= Даты с клавиатуры и период отчётов =================
   1. Каждое поле даты в программе — текстовое: дату можно напечатать (15, 15.12, 151226, 15.12.2026),
      вставить из буфера или выбрать в календаре (controls.js). Для остального кода поле ведёт себя
      как прежде: value — гггг-мм-дд, а события input и change приходят только с правильной датой.
   2. «Отчёты»: выбор периода из списка и стрелки «предыдущий / следующий». */
Object.assign(I18N.ru, {
  dtPh: 'дд.мм.гггг', dtTip: 'Можно напечатать: 15, 15.12 или 15122026. Стрелки ↑ ↓ — день вперёд и назад, F4 — календарь.',
  dtBad: x => `Такой даты нет: «${x}». Введите, например, 15.12.2026`, dtMin: d => `Дата не может быть раньше ${d}`, dtMax: d => `Дата не может быть позже ${d}`, dtKeys: 'Можно напечатать: 15.12 или 15122026',
  prLbl: 'Период', prAll: 'Всё время', prWeek: 'Эта неделя', prWeek1: 'Прошлая неделя', prMonth: 'Этот месяц', prMonth1: 'Прошлый месяц', prQ: 'Этот квартал', prQ1: 'Прошлый квартал',
  prHalf: 'Последние 6 месяцев', prYear: 'Этот год', prYear1: 'Прошлый год', prOwn: 'Свой период', prQn: (q, y) => `${q} квартал ${y}`, prYn: y => `${y} год`, prBack: 'Предыдущий период', prFwd: 'Следующий период' });
Object.assign(I18N.uk, {
  dtPh: 'дд.мм.рррр', dtTip: 'Можна надрукувати: 15, 15.12 або 15122026. Стрілки ↑ ↓ — день уперед і назад, F4 — календар.',
  dtBad: x => `Такої дати немає: «${x}». Введіть, наприклад, 15.12.2026`, dtMin: d => `Дата не може бути раніше ${d}`, dtMax: d => `Дата не може бути пізніше ${d}`, dtKeys: 'Можна надрукувати: 15.12 або 15122026',
  prLbl: 'Період', prAll: 'Увесь час', prWeek: 'Цей тиждень', prWeek1: 'Минулий тиждень', prMonth: 'Цей місяць', prMonth1: 'Минулий місяць', prQ: 'Цей квартал', prQ1: 'Минулий квартал',
  prHalf: 'Останні 6 місяців', prYear: 'Цей рік', prYear1: 'Минулий рік', prOwn: 'Свій період', prQn: (q, y) => `${q} квартал ${y}`, prYn: y => `${y} рік`, prBack: 'Попередній період', prFwd: 'Наступний період' });
Object.assign(I18N.en, {
  dtPh: 'dd.mm.yyyy', dtTip: 'You can type it: 15, 15.12 or 15122026. Arrows ↑ ↓ move by a day, F4 opens the calendar.',
  dtBad: x => `No such date: “${x}”. Type it like 15.12.2026`, dtMin: d => `The date cannot be before ${d}`, dtMax: d => `The date cannot be after ${d}`, dtKeys: 'You can type it: 15.12 or 15122026',
  prLbl: 'Period', prAll: 'All time', prWeek: 'This week', prWeek1: 'Last week', prMonth: 'This month', prMonth1: 'Last month', prQ: 'This quarter', prQ1: 'Last quarter',
  prHalf: 'Last 6 months', prYear: 'This year', prYear1: 'Last year', prOwn: 'Custom period', prQn: (q, y) => `Q${q} ${y}`, prYn: y => `${y}`, prBack: 'Previous period', prFwd: 'Next period' });

/* ================= 1. Поле даты ================= */
const DT_NATIVE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const dtText = inp => DT_NATIVE.get.call(inp);
const dtPut = (inp, text) => DT_NATIVE.set.call(inp, text);
/** Дата из чисел, если такая есть в календаре (45.13 и 31.02 — нет). */
function dtMake(y, m, d) {
  if (y < 100) y += 2000;
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const x = new Date(y, m - 1, d);
  return x.getDate() === d ? iso(x) : null;
}
const DT_WORDS = { 'сегодня': 0, 'сьогодні': 0, today: 0, 'вчера': -1, 'вчора': -1, yesterday: -1, 'позавчера': -2, 'позавчора': -2, 'завтра': 1, tomorrow: 1 };
/** Напечатанное → гггг-мм-дд; пусто → '', не дата → null. ahead — поле о будущем (срок), иначе дата скорее прошедшая. */
function dtParse(text, ahead = false) {
  const s = String(text).trim().toLowerCase().replace(/[\s,/\\_-]+/g, '.').replace(/\.{2,}/g, '.').replace(/\.$/, '');
  if (!s) return '';
  if (s in DT_WORDS) return addDays(S.today, DT_WORDS[s]);
  const now = parse(S.today), Y = now.getFullYear(), M = now.getMonth() + 1;
  // год не указан: этот, а в январе «28.12» — это прошлый декабрь (для срока — наоборот, следующий год)
  const near = (d, m) => {
    const v = dtMake(Y, m, d); if (!v) return dtMake(Y - 1, m, d);
    const far = Math.round((parse(v) - now) / 864e5);
    if (ahead) return far < -180 ? dtMake(Y + 1, m, d) : v;
    return far > 31 ? dtMake(Y - 1, m, d) : v;
  };
  let m;
  if ((m = /^(\d{1,2})$/.exec(s))) return dtMake(Y, M, +m[1]);
  if ((m = /^(\d{1,2})\.(\d{1,2})$/.exec(s)) || (m = /^(\d\d)(\d\d)$/.exec(s))) return near(+m[1], +m[2]);
  if ((m = /^((?:19|20)\d\d)\.(\d{1,2})\.(\d{1,2})(?:\D.*)?$/.exec(s))) return dtMake(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d\d)(?:\D.*)?$/.exec(s)) || (m = /^(\d\d)(\d\d)(\d{4}|\d\d)$/.exec(s))) return dtMake(+m[3], +m[2], +m[1]);
  return null;
}
const dtAhead = inp => inp.matches('.due-in');
function dtBadMark(inp, msg) {
  inp.classList.toggle('dt-bad', !!msg); inp.setCustomValidity(msg || '');
  inp.title = msg || t('dtTip');
  if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
}
/** Системное поле даты → текстовое с тем же поведением для остального кода. */
function dtUpgrade(inp) {
  if (inp._dt !== undefined) return;
  const v = DT_NATIVE.get.call(inp);
  inp._dt = v;
  inp.type = 'text'; inp.classList.add('dt');
  inp.autocomplete = 'off'; inp.spellcheck = false; inp.inputMode = 'numeric'; inp.maxLength = 24;
  inp.placeholder = t('dtPh'); inp.title = t('dtTip');
  Object.defineProperty(inp, 'value', { configurable: true, get: () => inp._dt,
    set(x) { inp._dt = /^\d{4}-\d\d-\d\d$/.test(x || '') ? x : ''; dtPut(inp, inp._dt ? ru(inp._dt) : ''); if (inp.classList.contains('dt-bad')) dtBadMark(inp, ''); } });
  dtPut(inp, v ? ru(v) : '');
}
const dtUpgradeAll = (root = document) => { if (root.matches?.('input[type="date"]')) dtUpgrade(root); root.querySelectorAll?.('input[type="date"]').forEach(dtUpgrade); };
const dtIs = el => el?._dt !== undefined;
/** Ввод закончен: правильная дата — дальше по программе, неправильная остаётся в поле красной и никуда не идёт. */
function dtCommit(inp) {
  const text = dtText(inp).trim();
  if (text === (inp._dt ? ru(inp._dt) : '')) { if (inp.classList.contains('dt-bad')) dtBadMark(inp, ''); return true; }
  const v = dtParse(text, dtAhead(inp));
  const msg = v === null ? t('dtBad', text) : v && inp.min && v < inp.min ? t('dtMin', ru(inp.min)) : v && inp.max && v > inp.max ? t('dtMax', ru(inp.max)) : '';
  if (msg) { if (inp.validationMessage !== msg || !inp.classList.contains('dt-bad')) toast(esc(msg), 'bad'); dtBadMark(inp, msg); return false; }
  const same = v === inp._dt;
  inp.value = v;
  if (!same) { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
  return true;
}
/** Для кнопок рядом с полем: с неправильной датой действие не выполняется. */
function dtOk(inp) {
  if (dtCommit(inp)) return true;
  toast(esc(inp.validationMessage), 'bad'); inp.focus(); return false;
}
// «change» самого браузера пришёл бы с недопечатанной датой — вместо него dtCommit
window.addEventListener('change', e => { if (e.isTrusted && dtIs(e.target)) e.stopImmediatePropagation(); }, true);
window.addEventListener('input', e => {
  const inp = e.target; if (!e.isTrusted || !dtIs(inp)) return;
  let x = dtText(inp);
  if (!/[^\d\s.,/\\-]/.test(x) && !/^\s*\d{4}-/.test(x)) {
    const end = inp.selectionStart === x.length;
    let y = x.replace(/[\s,/\\-]+/g, '.').replace(/\.{2,}/g, '.').replace(/^\./, '');
    // точки после дня и месяца ставятся сами, пока печатают в конец поля
    if (end && e.inputType === 'insertText' && (/^\d\d$/.test(y) && +y <= 31 || /^\d{1,2}\.\d\d$/.test(y) && +y.split('.')[1] <= 12)) y += '.';
    if (end && e.inputType === 'insertText' && /^\d{3,8}$/.test(y)) y = y.replace(/^(\d\d)(\d\d?)(\d*)$/, (_, a, b, c) => `${a}.${b}${c ? '.' + c : ''}`);
    if (y !== x) { const at = inp.selectionStart + y.length - x.length; dtPut(inp, y); inp.setSelectionRange(at, at); x = y; }
  }
  if (inp.classList.contains('dt-bad')) dtBadMark(inp, '');
  // дата набрана полностью — календарь рядом сразу показывает её
  const v = /\d{4}\s*$|^\s*\d{4}-\d\d-\d\d/.test(x) ? dtParse(x) : null;
  if (v && typeof DP !== 'undefined' && DP.inp === inp) { dpGo(v); dpMarks(v); }
}, true);
document.addEventListener('focusout', e => {
  const inp = e.target;
  // переключились в другое окно — поле ещё в работе; поле убрали при перерисовке — решать уже нечего
  if (!dtIs(inp) || ui.rendering || !document.hasFocus() || !inp.isConnected || !inp.getClientRects().length) return;
  dtCommit(inp);
}, true);
// Tab и первый щелчок выделяют дату целиком: новую можно печатать сразу поверх
document.addEventListener('focusin', e => { const inp = e.target; if (inp._kept) { inp._kept = false; return; } if (dtIs(inp)) setTimeout(() => { if (document.activeElement === inp && inp.selectionStart === inp.selectionEnd) inp.select(); }, 0); });
window.addEventListener('keydown', e => {
  const inp = e.target; if (!dtIs(inp) || e.isComposing) return;
  if (e.key === 'Enter') { if (!dtCommit(inp)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (e.key === 'Escape' && dtText(inp) !== (inp._dt ? ru(inp._dt) : '')) {   // вернуть прежнюю дату
    e.preventDefault(); e.stopImmediatePropagation(); inp.value = inp._dt; dtBadMark(inp, ''); inp.select(); dpClose(); return;
  }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.altKey && !e.ctrlKey && !e.shiftKey) {
    const v = addDays(dtParse(dtText(inp), dtAhead(inp)) || inp._dt || S.today, e.key === 'ArrowUp' ? 1 : -1);
    e.preventDefault(); e.stopPropagation();
    if ((inp.min && v < inp.min) || (inp.max && v > inp.max)) return;
    dtPut(inp, ru(v)); if (inp.classList.contains('dt-bad')) dtBadMark(inp, '');
    if (DP.inp === inp) { dpGo(v); dpMarks(v); }
  }
}, true);
new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) dtUpgradeAll(n); }).observe(document.body, { childList: true, subtree: true });
dtUpgradeAll();
{
  const _i18n = applyI18n;
  applyI18n = function (...a) { _i18n(...a); $$('input.dt').forEach(inp => { inp.placeholder = t('dtPh'); if (!inp.classList.contains('dt-bad')) inp.title = t('dtTip'); }); };
}

/* ================= 2. Период отчётов ================= */
const prDay = (y, m, d) => iso(new Date(y, m, d));
/** Границы готовых периодов относительно сегодняшнего дня. */
function prRange(k) {
  const n = parse(S.today), y = n.getFullYear(), m = n.getMonth(), q = m - m % 3, mon = mondayOf(S.today);
  return { all: ['', ''], week: [mon, addDays(mon, 6)], week1: [addDays(mon, -7), addDays(mon, -1)], month: [prDay(y, m, 1), prDay(y, m + 1, 0)], month1: [prDay(y, m - 1, 1), prDay(y, m, 0)],
    q: [prDay(y, q, 1), prDay(y, q + 3, 0)], q1: [prDay(y, q - 3, 1), prDay(y, q, 0)], half: [prDay(y, m - 5, 1), prDay(y, m + 1, 0)], year: [prDay(y, 0, 1), prDay(y, 11, 31)], year1: [prDay(y - 1, 0, 1), prDay(y - 1, 11, 31)] }[k];
}
const PR_KEYS = [['all', 'prAll'], ['week', 'prWeek'], ['week1', 'prWeek1'], ['month', 'prMonth'], ['month1', 'prMonth1'], ['q', 'prQ'], ['q1', 'prQ1'], ['half', 'prHalf'], ['year', 'prYear'], ['year1', 'prYear1']];
/** Сколько целых месяцев в периоде: с первого числа по последнее; 0 — период не из целых месяцев. */
function prMonths(a, b) {
  if (!a || !b) return 0;
  const x = parse(a), z = parse(addDays(b, 1));
  return x.getDate() === 1 && z.getDate() === 1 ? (z.getFullYear() - x.getFullYear()) * 12 + z.getMonth() - x.getMonth() : 0;
}
function prName(a, b) {
  const x = parse(a || S.today), n = prMonths(a, b), m = x.getMonth(), y = x.getFullYear();
  return n === 1 ? `${t('months')[m].replace(/^./, c => c.toUpperCase())} ${y}` : n === 3 && m % 3 === 0 ? t('prQn', ['I', 'II', 'III', 'IV'][LANG === 'en' ? -1 : m / 3] || m / 3 + 1, y) : n === 12 && m === 0 ? t('prYn', y) : t('prOwn');
}
function prSync() {
  const sel = $('#anPeriod'); if (!sel) return;
  const a = $('#anFrom').value, b = $('#anTo').value, hit = PR_KEYS.find(([k]) => { const r = prRange(k); return r[0] === a && r[1] === b; })?.[0];
  sel.innerHTML = PR_KEYS.map(([k, n]) => `<option value="${k}"${k === hit ? ' selected' : ''}>${esc(t(n))}</option>`).join('')
    + `<option value="own"${hit ? '' : ' selected'}>${esc(hit ? t('prOwn') : prName(a, b))}</option>`;
  $('#anPrev').disabled = $('#anNext').disabled = !(a && b);
  for (const [id, k] of [['#anPrev', 'prBack'], ['#anNext', 'prFwd']]) { $(id).title = t(k); $(id).setAttribute('aria-label', t(k)); }
}
function prSet(a, b) { $('#anFrom').value = a; $('#anTo').value = b; FL.sel = null; renderAnalytics(); }
function prShift(dir) {
  const a = $('#anFrom').value, b = $('#anTo').value; if (!a || !b) return;
  const n = prMonths(a, b), x = parse(a), len = Math.round((parse(b) - x) / 864e5) + 1;
  if (n) prSet(prDay(x.getFullYear(), x.getMonth() + dir * n, 1), prDay(x.getFullYear(), x.getMonth() + dir * n + n, 0));
  else prSet(addDays(a, dir * len), addDays(b, dir * len));
}
/** Изменили одну границу, и она зашла за другую: вторая больше не подходит — снимаем её, период остаётся открытым. */
function prFix(edited) {
  const f = $('#anFrom'), to = $('#anTo');
  if (f.value && to.value && f.value > to.value) (edited === f ? to : f).value = '';
}
{
  const _an = renderAnalytics;
  renderAnalytics = function () { prSync(); _an(); };
  document.addEventListener('change', e => {
    if (e.target.id !== 'anPeriod') return;
    if (e.target.value === 'own') { prSync(); $('#anFrom').focus(); return dpOpen($('#anFrom')); }
    prSet(...prRange(e.target.value));
  });
  document.addEventListener('click', e => { const b = e.target.closest('#anPrev, #anNext'); if (b) prShift(b.id === 'anPrev' ? -1 : 1); });
}
