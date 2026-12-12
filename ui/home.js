/* ================= Главная: меню разделов слева, выбранный раздел справа =================
   Устроена как «Настройки» и «Отчёты». Открывается раздел «Сегодня»: сводка, показатели,
   дела и приоритетные рапорты; списки, графики и журнал — в своих разделах меню. */
Object.assign(I18N.ru, {
  hmToday: 'Сегодня', hmgTerms: 'Сроки', hmgDone: 'Завершить', hmgStat: 'Статистика', hmPins: 'Приоритетные', hmPinsSub: 'Рапорты, отмеченные закладкой.',
  hmRemind: 'Кому напомнить', hmRemindSub: 'Службы, которым пора напомнить сегодня. Текст зависит от длины просрочки.', hmRemindNone: 'Сегодня напоминать некому', hmPack: 'Собрать пакеты', hmPackSub: 'Все ведомости получены, пакет документов ещё не собран.', hmPackNone: 'Все готовые пакеты собраны',
  hmOrder: 'Ждут приказа', hmOrderSub: 'Все ведомости получены, осталось прикрепить приказ.', hmOrderNone: 'У всех выполненных рапортов есть приказ', hmCharts: 'Графики', hmChartsSub: 'Ведомости, рапорты и службы за всё время.', hmLog: 'Журнал напоминаний' });
Object.assign(I18N.uk, {
  hmToday: 'Сьогодні', hmgTerms: 'Строки', hmgDone: 'Завершити', hmgStat: 'Статистика', hmPins: 'Пріоритетні', hmPinsSub: 'Рапорти, позначені закладкою.',
  hmRemind: 'Кому нагадати', hmRemindSub: 'Служби, яким час нагадати сьогодні. Текст залежить від тривалості прострочення.', hmRemindNone: 'Сьогодні нагадувати нікому', hmPack: 'Зібрати пакети', hmPackSub: 'Усі відомості отримано, пакет документів ще не зібрано.', hmPackNone: 'Усі готові пакети зібрано',
  hmOrder: 'Чекають наказу', hmOrderSub: 'Усі відомості отримано, лишилося прикріпити наказ.', hmOrderNone: 'Усі виконані рапорти мають наказ', hmCharts: 'Графіки', hmChartsSub: 'Відомості, рапорти та служби за весь час.', hmLog: 'Журнал нагадувань' });
Object.assign(I18N.en, {
  hmToday: 'Today', hmgTerms: 'Deadlines', hmgDone: 'To finish', hmgStat: 'Statistics', hmPins: 'Priority', hmPinsSub: 'Reports you have bookmarked.',
  hmRemind: 'Who to remind', hmRemindSub: 'Services due for a reminder today. The text depends on how overdue they are.', hmRemindNone: 'Nobody to remind today', hmPack: 'Build packages', hmPackSub: 'All sheets are in, but the document package is not built yet.', hmPackNone: 'All finished packages are built',
  hmOrder: 'Awaiting order', hmOrderSub: 'All sheets are in; only the order is left to attach.', hmOrderNone: 'Every completed report has an order', hmCharts: 'Charts', hmChartsSub: 'Sheets, reports and services for all time.', hmLog: 'Reminder log' });

/* ---------- данные ---------- */
function homeData() {
  const reports = S.reports.filter(matches), late = [], soon = [], recent = [], rows = [], bySvc = new Map();
  let waiting = 0;
  const weekAgo = addDays(S.today, -7);
  for (const r of reports) for (const s of visibleServices(r)) {
    rows.push({ r, s });
    if (pending(s)) {
      waiting++;
      if (s.overdue) late.push({ r, s });
      else { const due = dueDate(r, s); if (due && due <= addDays(S.today, 5)) soon.push({ r, s, due }); }
    } else if (s.received_date && s.received_date >= weekAgo) recent.push({ r, s });
  }
  for (const x of late) { const k = x.s.name.trim().toUpperCase(); (bySvc.get(k) || bySvc.set(k, []).get(k)).push(x); }
  const days = x => x.s.open_days ?? 0;
  return {
    reports, late, rows, waiting,
    soon: soon.sort((a, b) => a.due.localeCompare(b.due)),
    recent: recent.sort((a, b) => b.s.received_date.localeCompare(a.s.received_date)),
    groups: [...bySvc.values()].map(l => l.sort((a, b) => days(b) - days(a))).sort((a, b) => b.length - a.length || days(b[0]) - days(a[0])),
    toPack: reports.filter(r => r.needs_pack && S.settings.archive_dir),
    noOrder: reports.filter(r => r.complete && !r.has_order),
  };
}

/* ---------- содержимое разделов ---------- */
const hmBox = (rows, none) => `<div class="st-card hm-list">${rows.length ? rows.join('') : `<div class="h-ok">✓ ${esc(none)}</div>`}</div>`;
function hmToday(d) {
  const kpi = (attr, name, color, n, cls = '') => `<button class="kpi kpi-link ${cls}" ${attr} title="${esc(t('showList'))}"><span>${name}</span><b style="color:var(--${color})" data-count="${n}">0</b></button>`;
  return `${morningCard()}
    <div class="summary an-kpis h-kpis" style="--i:1">
      ${kpi('data-home-go="late"', t('kOverdueSvc'), 'late', d.late.length, d.late.length ? 'k-late' : '')}
      ${kpi('data-home-go="soon"', t('kSoon'), 'p75', d.soon.length)}
      ${kpi('data-rfilter="open"', t('kWaiting'), 'recv', d.waiting)}
      ${kpi('data-home-go="recent"', `${t('wRecv')} · 7 ${t('dShort')}`, 'done', d.recent.length)}
      ${kpi('data-home-go="order"', t('kNoOrderDone'), 'order', d.noOrder.length)}
    </div>
    ${homeTodo(d)}${pinList().length ? pinsCard() : ''}`;
}
const hmLate = d => d.groups.length ? d.groups.map(list => `<div class="st-card hm-list hm-svc"><div class="h-svc-head"><b>${hl(list[0].s.name)}</b><span class="badge late">${list.length}</span>${escBadge(list)}${contactHtml(list[0].s.name)}${remSummary(list)}<span class="grow"></span>
      <button class="btn sm" data-remind-svc="${esc(list[0].s.name)}" title="${esc(t('remindOne'))}">📋 ${t('remindAll')}</button></div>
    ${list.map(({ r, s }) => `<div class="h-row" data-open="${r.id}">${ordMark(r.has_order)}<span class="h-name">${dupBadge(r)}${hl(reportName(r, false))}</span>
      <span class="muted small nowrap">${t('sentOn', ru(r.sent_date))}</span>${svcMarks(s, false)}<span class="grow"></span><span class="h-late">${t('lateBy', (s.open_days ?? 0) - svcNorm(s))}</span></div>`).join('')}</div>`).join('') : hmBox([], t('hAllGood'));
const hmSoon = d => hmBox(d.soon.map(({ r, s, due }) => `<div class="h-row" data-open="${r.id}"><span class="h-when">${ru(due).slice(0, 5)}</span><span class="h-name"><b>${hl(s.name)}</b> · ${hl(reportName(r))}</span>${svcMarks(s)}<span class="grow"></span>
    <span class="muted small nowrap">${t('inDays', CH.diff(S.today, due))}</span><button class="icon-btn" data-remind="${s.id}" title="${esc(t('remindOne'))}">📋</button></div>`), t('hNothingSoon'));
const hmRecent = d => d.recent.length ? hmBox(d.recent.map(({ r, s }) => `<div class="h-row" data-open="${r.id}"><span class="h-when">${ru(s.received_date).slice(0, 5)}</span><span class="h-name"><b>${hl(s.name)}</b> · ${hl(reportName(r))}</span><span class="grow"></span>
    <span class="muted small nowrap ${s.overdue ? 'late-t' : ''}">${t('days', s.days ?? 0)}</span></div>`)) : `<div class="st-card hm-list"><div class="muted small h-empty">${t('hNoRecent')}</div></div>`;
const hmReports = (list, btn, none) => hmBox(list.map(r => `<div class="h-row" data-open="${r.id}">${ordMark(r.has_order)}<span class="h-name">${hl(reportName(r))}</span><span class="grow"></span>${btn(r)}</div>`), none);
const hmCharts = d => d.rows.length ? `${homeCharts(d.reports, d.rows)}
  <div class="dash-card h-tile h-monthly"><div class="dash-card-t">${t('hMonthly')}</div>${monthlyChart(d.rows, norm(), Math.max(560, ($('#homeBody').clientWidth || 860) - 104))}</div>` : `<div class="empty">${t('noData')}</div>`;

/* ---------- разделы ---------- */
const HM_SECTIONS = [
  { id: 'today', ic: 'home', name: 'hmToday', sub: () => homeDate(), html: hmToday, tools: () => `<button class="btn" data-mx="month">📅 ${t('mrBtn')}</button><button class="btn" data-week-doc>🖨 ${t('printSummary')}</button>` },
  { id: 'pins', ic: 'bookmark', name: 'hmPins', sub: () => t('hmPinsSub'), count: () => pinList().length, html: pinsCard, card: true },
  { id: 'late', ic: 'warn', name: 'hAttention', sub: () => t('hAttentionHint'), group: 'hmgTerms', count: d => d.late.length, html: hmLate },
  { id: 'soon', ic: 'clock', name: 'hSoon', sub: () => t('hSoonHint'), group: 'hmgTerms', count: d => d.soon.length, html: hmSoon },
  { id: 'remind', ic: 'remind', name: 'hmRemind', sub: () => t('hmRemindSub'), group: 'hmgTerms', on: () => S.settings.auto_remind !== '0', count: () => autoRemindGroups().length, html: () => autoRemindCard() || hmBox([], t('hmRemindNone')), card: true },
  { id: 'recent', ic: 'tick', name: 'hRecent', sub: () => t('hRecentHint'), group: 'hmgTerms', count: d => d.recent.length, html: hmRecent },
  { id: 'pack', ic: 'box', name: 'hmPack', sub: () => t('hmPackSub'), group: 'hmgDone', on: () => !!S.settings.archive_dir, count: d => d.toPack.length, tools: d => d.toPack.length > 1 ? `<button class="btn primary" data-pack-all>${t('tdPackAll')}</button>` : '',
    html: d => hmReports(d.toPack, r => `<button class="btn sm" data-pack="${r.id}">${t('packNow')}</button>`, t('hmPackNone')) },
  { id: 'order', ic: 'order', name: 'hmOrder', sub: () => t('hmOrderSub'), group: 'hmgDone', count: d => d.noOrder.length, html: d => hmReports(d.noOrder, r => `<button class="btn sm" data-pick="order:${r.id}">＋ ${t('attachOrder')}</button>`, t('hmOrderNone')) },
  { id: 'charts', ic: 'chart', name: 'hmCharts', sub: () => t('hmChartsSub'), group: 'hmgStat', html: hmCharts, tools: () => `<button class="btn" data-open-flow>${svgIc('flow')}${t('tabFlow')}</button>` },
  { id: 'disc', ic: 'shield', name: 'dsTitle', sub: () => t('dsHint'), group: 'hmgStat', html: disciplineCard, card: true },
  { id: 'log', ic: 'history', name: 'hmLog', sub: () => t('hRemHint'), group: 'hmgStat', html: () => `<div class="st-card hm-list">${homeReminders()}</div>` },
];
function homeDate() {
  const d = parse(S.today), wd = t('weekdays')[d.getDay()];
  return `${d.getDate()} ${t('monthsGen')[d.getMonth()]} ${d.getFullYear()}, ${LANG === 'en' ? wd : wd.toLowerCase()}`;
}

function renderHome() {
  const body = $('#homeBody'); if (!body || !S) return;
  const d = homeData(), list = HM_SECTIONS.filter(s => !s.on || s.on()), sec = list.find(s => s.id === ui.homeSec) || list[0];
  ui.homeSec = sec.id;
  let group = '';
  $('#homeNav').innerHTML = list.map(s => {
    const head = s.group && s.group !== group ? `<div class="st-group">${esc(t(s.group))}</div>` : ''; group = s.group || '';
    return head + stItem(`data-home-go="${s.id}"`, s.ic, t(s.name), null, s.count?.(d), s === sec);
  }).join('');
  $('#homeTitle').textContent = t(sec.name); $('#homeSub').textContent = sec.sub();
  $('#homeTools').innerHTML = sec.tools?.(d) || '';
  body.className = `hm-body${sec.card ? ' hm-one' : ''}${ui.animate ? ' stagger' : ''}`;
  body.innerHTML = sec.html(d);
  if (ui.animate) countUp(body); else $$('[data-count]', body).forEach(el => { el.textContent = el.dataset.count + (el.dataset.suffix || ''); });
}
/** Открыть раздел «Главной» по id. */
function openHome(id) {
  ui.homeSec = id; ui.animate = true;
  if (ui.view === 'home') renderHome(); else go('home');
  ui.animate = false;
  $('#view-home .st-main').scrollTop = 0;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-home-go]'); if (b) openHome(b.dataset.homeGo); });
// разделы «Главной» — в быстрых командах (Ctrl+K)
{
  const _cmd = cmdItems;
  cmdItems = function (q) {
    const out = _cmd(q), s = q.trim().toLowerCase(); if (!s) return out;
    const hits = HM_SECTIONS.filter(x => (!x.on || x.on()) && t(x.name).toLowerCase().includes(s))
      .map(x => ({ kind: 'cmdGo', icon: svgIc(x.ic), label: `${t(TITLES.home)}: ${t(x.name)}`, hint: x.group ? t(x.group) : '', run: () => openHome(x.id) }));
    const at = out.map(x => x.kind).lastIndexOf('cmdGo');
    out.splice(at >= 0 ? at + 1 : out.filter(x => x.kind === 'cmdNew').length, 0, ...hits);
    return out;
  };
}
