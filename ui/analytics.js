/* ================= Отчёты: меню разделов слева, выбранный отчёт справа =================
   Устроено как «Настройки» (settings.js): те же панели и пункты меню. Данные для отчётов
   считают termsData / missingData / ordersData в app.js, карту движения рисует more5.js. */
Object.assign(I18N.ru, {
  angTerms: 'Сроки', angMiss: 'Чего не хватает', anOver: 'Обзор', anOverSub: 'Сколько ведомостей получено и укладываются ли службы в срок.', anSvcSub: 'Сколько запросов у каждой службы и сколько дней она отвечает.',
  anOrd: 'Приказы', anOrdSub: 'По каким рапортам есть приказ и через сколько дней он вышел.', anDetSub: 'Все рапорты по датам отправки. Щёлкните по строке, чтобы раскрыть.',
  anNoSheet: 'Ведомости', anNoSheetSub: 'Службы, от которых ещё нет ведомости или её файла.', anNoOrder: 'Рапорты без приказа', anNoOrderSub: 'Отправленные рапорты, к которым приказ ещё не прикреплён.',
  anNoFile: 'Файлы рапортов', anNoFileSub: 'Рапорты, к которым не прикреплён сам файл рапорта.', anFlowSub: 'От отправки до приказа и пакета. Щёлкните по потоку — внизу появится список рапортов.', anFlow2Sub: 'От каких служб ведомости приходят вовремя. Щёлкните по потоку — внизу появится список.',
  anAllOrd: 'У всех рапортов есть приказ', anAllFile: 'У всех рапортов есть файл' });
Object.assign(I18N.uk, {
  angTerms: 'Строки', angMiss: 'Чого бракує', anOver: 'Огляд', anOverSub: 'Скільки відомостей отримано і чи вкладаються служби у строк.', anSvcSub: 'Скільки запитів у кожної служби і скільки днів вона відповідає.',
  anOrd: 'Накази', anOrdSub: 'За якими рапортами є наказ і через скільки днів він вийшов.', anDetSub: 'Усі рапорти за датами відправлення. Клацніть рядок, щоб розгорнути.',
  anNoSheet: 'Відомості', anNoSheetSub: 'Служби, від яких ще немає відомості або її файлу.', anNoOrder: 'Рапорти без наказу', anNoOrderSub: 'Відправлені рапорти, до яких наказ ще не прикріплено.',
  anNoFile: 'Файли рапортів', anNoFileSub: 'Рапорти, до яких не прикріплено сам файл рапорту.', anFlowSub: 'Від відправлення до наказу й пакета. Клацніть потік — унизу з’явиться список рапортів.', anFlow2Sub: 'Від яких служб відомості надходять вчасно. Клацніть потік — унизу з’явиться список.',
  anAllOrd: 'Усі рапорти мають наказ', anAllFile: 'Усі рапорти мають файл' });
Object.assign(I18N.en, {
  angTerms: 'Turnaround', angMiss: 'What is missing', anOver: 'Overview', anOverSub: 'How many sheets are in, and whether services meet the deadline.', anSvcSub: 'How many requests each service has and how many days it takes to answer.',
  anOrd: 'Orders', anOrdSub: 'Which reports have an order, and how many days it took.', anDetSub: 'All reports by date sent. Click a row to expand it.',
  anNoSheet: 'Sheets', anNoSheetSub: 'Services that have not sent a sheet or its file yet.', anNoOrder: 'Reports without an order', anNoOrderSub: 'Sent reports with no order attached yet.',
  anNoFile: 'Report files', anNoFileSub: 'Reports that do not have the report file itself attached.', anFlowSub: 'From sending to the order and the package. Click a flow to list its reports below.', anFlow2Sub: 'Which services send sheets on time. Click a flow to list them below.',
  anAllOrd: 'Every report has an order', anAllFile: 'Every report has its file' });

/* ---------- разметка отчётов ---------- */
const AN_NUM = new Set(['thRequests', 'thReceived', 'thExpected', 'thAvg', 'thMin', 'thMax', 'thOver', 'thPassed', 'thOrderTerm']);   // столбцы с числами — по правому краю
const anTable = (head, rows, empty) => `<div class="table-wrap an-table"><table><tr>${head.map(h => `<th${AN_NUM.has(h) ? ' class="num"' : ''}>${h ? t(h) : ''}</th>`).join('')}</tr>
  ${rows.join('') || `<tr><td colspan="${head.length}" class="empty">${t(empty)}</td></tr>`}</table></div>`;

function anOverview() {
  const { rows, summary } = termsData(), ords = ordersData(), withOrd = ords.filter(r => r.has_order), got = rows.filter(x => x.s.days != null);
  const avg = got.length ? (got.reduce((a, x) => a + x.s.days, 0) / got.length).toFixed(1) : null;
  return `<div class="summary an-kpis" style="--i:0">
      <div class="kpi"><span>${t('aWithOrder')}</span><b style="color:var(--order)"><span data-count="${withOrd.length}">0</span> ${t('of')} ${ords.length}</b></div>
      <div class="kpi"><span>${t('aRequests')}</span><b data-count="${rows.length}">0</b></div>
      <div class="kpi"><span>${t('aReceived')}</span><b data-count="${got.length}">0</b></div>
      <div class="kpi"><span>${t('aAvg')}</span><b>${avg != null ? `<span data-count="${avg}">0</span> ${t('dShort')}` : '—'}</b></div>
      <div class="kpi"><span>${t('aOverNorm')}</span><b style="color:var(--late)" data-count="${rows.filter(x => x.s.overdue).length}">0</b></div>
    </div>${analyticsCharts(rows, summary) || `<div class="empty">${t('noData')}</div>`}`;
}
function anServices() {
  return anTable(['thService', 'thRequests', 'thReceived', 'thExpected', 'thAvg', 'thMin', 'thMax', 'thOver'], termsData().summary.map(g => `<tr><td>${hl(g.name)}</td><td class="num">${g.total}</td><td class="num">${g.got}</td><td class="num">${g.wait}</td>
    <td class="num">${g.got ? (g.sum / g.got).toFixed(1) : '—'}</td><td class="num">${g.got ? g.min : '—'}</td><td class="num">${g.got ? g.max : '—'}</td>
    <td class="num" style="${g.late ? 'color:var(--late)' : ''}">${g.late}</td></tr>`), 'noData');
}
function anOrders() {
  const ords = ordersData(), done = ords.filter(r => r.has_order), timed = done.filter(r => r.order_days != null);
  const avg = timed.length ? (timed.reduce((a, r) => a + r.order_days, 0) / timed.length).toFixed(1) : null;
  return `<p class="an-line">${t('aWithOrder')}: <b>${done.length}</b> ${t('of')} ${ords.length}${avg != null ? ` · ${t('aAvg')}: <b>${avg}</b> ${t('dShort')}` : ''}</p>`
    + anTable(['thReport', 'thSent', 'order', 'thOrderDate', 'thOrderTerm', 'thStatus'], ords.map(r => `<tr class="click" data-open="${r.id}"><td>${hl(reportName(r))}</td><td>${ru(r.sent_date)}</td><td>${orderChip(r)}</td>
      <td>${ru(r.order_date)}</td><td class="num">${r.order_days ?? (r.has_order ? '—' : `<span class="muted">${CH.diff(r.sent_date, S.today)} (${t('waitingSuffix')})</span>`)}</td>
      <td>${r.has_order ? `<span class="badge done">${t('sOrderOk')}</span>` : `<span class="badge late">${t('sOrderNo')}</span>`}</td></tr>`), 'noData');
}
const anDetailed = () => `<div class="an-tools"><button class="btn ghost" data-grp-all="open">${t('expandAll')}</button><button class="btn ghost" data-grp-all="close">${t('collapseAll')}</button></div>
  <div class="table-wrap an-table">${detailedGrouped(termsData().rows)}</div>`;
const anSheets = () => anTable(['thReport', 'thSent', 'thService', 'thPassed', 'thLack', ''], missingData().out.map(({ r, s, what }) => `<tr class="click" data-open="${r.id}"><td>${hl(reportName(r))}</td><td>${ru(r.sent_date)}</td><td>${hl(s.name)}</td>
  <td class="num" style="${s.overdue ? 'color:var(--late)' : ''}">${s.days ?? s.open_days}</td><td>${esc(what)}</td>
  <td class="btn-cell">${s.files.length ? '' : `<button class="btn sm" data-pick="service:${s.id}" title="${esc(t('attachSheet'))}">＋<span class="an-lbl"> ${t('attachSheet')}</span></button>`}${pending(s) ? `<button class="btn sm ghost" data-remind="${s.id}" title="${esc(t('remindOne'))}">📋</button>` : ''}</td></tr>`), 'mAllHere');
const anReportRows = (list, empty) => anTable(['thReport', 'thSent', 'thTopic', 'thPassed', ''], list.map(r => `<tr class="click" data-open="${r.id}"><td>${hl(reportName(r))}</td><td>${ru(r.sent_date)}</td><td>${hl(r.title)}</td>
  <td class="num">${Math.max(0, CH.diff(r.sent_date, S.today))}</td><td class="btn-cell">${missBtns(r)}</td></tr>`), empty);
const anNoOrders = () => ordersData().filter(r => !r.has_order);

/* ---------- разделы ----------
   tab — какую книгу Excel выгружает кнопка экспорта; svc: false — отчёт по рапортам целиком, выбор службы к нему не относится */
const AN_SECTIONS = [
  { id: 'over', ic: 'chart', name: 'anOver', sub: 'anOverSub', group: 'angTerms', tab: 'terms', html: anOverview },
  { id: 'services', ic: 'list', name: 'byService', sub: 'anSvcSub', group: 'angTerms', tab: 'terms', html: anServices },
  { id: 'orders', ic: 'order', name: 'anOrd', sub: 'anOrdSub', group: 'angTerms', tab: 'terms', svc: false, html: anOrders },
  { id: 'details', ic: 'cal', name: 'detailed', sub: 'anDetSub', group: 'angTerms', tab: 'terms', html: anDetailed },
  { id: 'sheets', ic: 'clip', name: 'anNoSheet', sub: 'anNoSheetSub', group: 'angMiss', tab: 'missing', count: () => missingData().out.length, html: anSheets },
  { id: 'noorder', ic: 'warn', name: 'anNoOrder', sub: 'anNoOrderSub', group: 'angMiss', tab: 'missing', svc: false, count: () => anNoOrders().length, html: () => anReportRows(anNoOrders(), 'anAllOrd') },
  { id: 'nofile', ic: 'doc', name: 'anNoFile', sub: 'anNoFileSub', group: 'angMiss', tab: 'missing', svc: false, count: () => missingData().noReportFile.length, html: () => anReportRows(missingData().noReportFile, 'anAllFile') },
  { id: 'flow', ic: 'flow', name: 'flTitle', sub: 'anFlowSub', group: 'tabFlow', tab: 'flow', html: () => flowHtml(0) },
  { id: 'flowsvc', ic: 'docs', name: 'flTitle2', sub: 'anFlow2Sub', group: 'tabFlow', tab: 'flow', html: () => flowHtml(1) },
];

function renderAnalytics() {
  const sel = $('#anService'), cur = sel.value, sec = AN_SECTIONS.find(s => s.id === ui.anSec) || AN_SECTIONS[0];
  sel.innerHTML = `<option value="">${t('all')}</option>` + [...new Map(S.service_names.map(n => [n.trim().toUpperCase(), n])).values()].map(n => `<option ${cur && sameSvc(n, cur) ? 'selected' : ''}>${esc(n)}</option>`).join('');
  ui.anSec = sec.id; ui.anTab = sec.tab;
  let group = '';
  $('#anNav').innerHTML = AN_SECTIONS.map(s => {
    const head = s.group !== group ? `<div class="st-group">${esc(t(s.group))}</div>` : ''; group = s.group;
    return head + stItem(`data-an-go="${s.id}"`, s.ic, t(s.name), null, s.count?.(), s === sec);
  }).join('');
  $('#anTitle').textContent = t(sec.name); $('#anSub').textContent = t(sec.sub);
  $('#anSvcBox').classList.toggle('hidden', sec.svc === false);
  $('#btnExport').classList.toggle('hidden', sec.tab === 'flow');
  const body = $('#anBody');
  body.classList.toggle('stagger', !!ui.animate);
  body.innerHTML = sec.html();
  if (ui.animate) countUp(body); else $$('[data-count]', body).forEach(el => { el.textContent = el.dataset.count + (el.dataset.suffix || ''); });
}
/** Открыть отчёт по id раздела. */
function openAnalytics(id) {
  if (ui.anSec !== id) FL.sel = null;
  ui.anSec = id; ui.animate = true;
  if (ui.view === 'analytics') renderAnalytics(); else go('analytics');
  ui.animate = false;
  $('#view-analytics .st-main').scrollTop = 0;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-an-go]'); if (b) openAnalytics(b.dataset.anGo); });
// отчёты — в быстрых командах (Ctrl+K)
{
  const _cmd = cmdItems;
  cmdItems = function (q) {
    const out = _cmd(q), s = q.trim().toLowerCase(); if (!s) return out;
    const hits = AN_SECTIONS.filter(x => `${t(x.name)} ${t(x.group)}`.toLowerCase().includes(s))
      .map(x => ({ kind: 'cmdGo', icon: svgIc(x.ic), label: `${t(TITLES.analytics)}: ${t(x.name)}`, hint: t(x.group), run: () => openAnalytics(x.id) }));
    const at = out.map(x => x.kind).lastIndexOf('cmdGo');
    out.splice(at >= 0 ? at + 1 : out.filter(x => x.kind === 'cmdNew').length, 0, ...hits);
    return out;
  };
}
