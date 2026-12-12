/* =====================================================================
   Автоматизация (загружается перед more5.js, чтобы его сворачивание разделов
   настроек подхватило и панель «Автоматизация»):
   1) приказы из папки сканов — разбирает сервер (tools.rs), здесь только переключатель;
   2) утренняя сводка уведомлением Windows;
   3) ступени напоминаний: кому и что напомнить сегодня — готовый текст;
   4) отчёты за неделю и месяц по расписанию — PDF в выбранную папку;
   5) новый рапорт из документа: номер, дата, тема, службы и метки — из текста файла.
   ===================================================================== */
Object.assign(I18N.ru, {
  auTitle: 'Автоматизация', auScan: 'Папка сканов', auScanHint: 'Ведомости и приказы, сохранённые в папку сканов, сами прикрепляются к рапорту и отмечаются полученными (проверка каждые 5 минут).',
  auScanNoDir: 'Папка сканов не выбрана', auScanPick: 'Выбрать папку', auOrders: 'Распознавать приказы (слово «приказ» и номер рапорта в имени файла или в тексте)',
  auMorning: 'Утренняя сводка', auMorningHint: 'Раз в день — уведомление Windows и карточка 🔔 на главной: что просрочено, что истекает, кому напомнить, приоритетные. Если приложение запущено позже — сводка придёт при запуске.',
  auMorningOn: 'Присылать утреннюю сводку', auMorningAt: 'Время', auMorningNow: 'Показать сейчас',
  auRem: 'Ступени напоминаний', auRemHint: 'По просроченным службам приложение само решает, кому пора напомнить сегодня, и готовит текст: ① напомнить — раз в 3 дня, ② повторно — раз в 2 дня (просрочка от 7 дней), ③ доложить — каждый день (от 14 дней). Список — на главной.',
  auRemOn: 'Готовить напоминания на каждый день',
  auRep: 'Отчёты по расписанию', auRepHint: 'В выбранную папку сами сохраняются: по понедельникам — сводка за прошлую неделю, 1-го числа — отчёт за прошлый месяц.',
  auRepNoDir: 'Папка для отчётов не выбрана', auRepPick: 'Выбрать папку', auRepWeek: 'Сводка за неделю (по понедельникам)', auRepMonth: 'Отчёт за месяц (1-го числа)',
  auRepFmt: 'Формат', auRepPdf: 'PDF', auRepDoc: 'Word', auRepWeekNow: 'Неделя — сейчас', auRepMonthNow: 'Месяц — сейчас', auRepOpen: 'Открыть папку',
  auRepSaved: p => `Отчёт сохранён: ${p}`, auRepDocFallback: 'PDF сделать не удалось — сохранён документ Word', auRepLast: (w, m) => `Последние: неделя — ${w}, месяц — ${m}`,
  auDoc: 'Рапорт из документа', auDocHint: 'В окне нового рапорта нажмите «Заполнить из документа» или перетащите туда PDF, Word или скан — номер, дата, тема, службы и метки подставятся сами, а файл прикрепится к рапорту.',
  mdTitle: d => `Утренняя сводка · ${d}`, mdDismiss: 'Прочитано — убрать', mdAt: tm => `отправлена в ${tm}`, mdLate: (n, s) => `⚠ Просрочено ведомостей: ${n} (служб:\u00a0${s})`, mdSoon: n => `⏳ Истекает за 2 дня: ${n}`,
  mdRem: s => `🔔 Напомнить сегодня: ${s}`, mdPins: s => `★ Приоритетные с просрочкой: ${s}`, mdNoOrd: n => `⚖ Ждут приказ: ${n}`, mdAllGood: '✓ Всё в срок, напоминать некому',
  arTitle: 'Напомнить сегодня', arHint: 'по ступеням просрочки', arCopy: 'Текст', arAll: 'Скопировать все и отметить', arNever: 'не напоминали', arLast: d => `последнее: ${d}`,
  arSheets: n => `ведомостей: ${n}`, arRepeat: 'ПОВТОРНОЕ НАПОМИНАНИЕ', arReport: (svc, n) => `Докладываю: службой ${svc} не предоставлены ведомости (рапортов: ${n}), напоминания результата не дали:`,
  arReportEnd: 'Прошу оказать содействие.',
  pfPick: 'Заполнить из документа', pfHint: 'или перетащите сюда PDF, Word или скан', pfReading: 'Читаю документ…', pfNothing: 'В документе не нашлось ни номера, ни даты, ни служб',
  pfFound: s => `Из документа: ${s}`, pfNum: 'номер', pfDate: 'дата', pfTopic: 'тема', pfSvc: n => `служб: ${n}`, pfTags: n => `меток: ${n}`, pfAttach: n => `Файл «${n}» прикрепится к рапорту`,
  pfOcr: 'текст распознан со скана',
});
Object.assign(I18N.uk, {
  auTitle: 'Автоматизація', auScan: 'Папка сканів', auScanHint: 'Відомості й накази, збережені в папку сканів, самі прикріплюються до рапорту й позначаються отриманими (перевірка кожні 5 хвилин).',
  auScanNoDir: 'Папку сканів не вибрано', auScanPick: 'Вибрати папку', auOrders: 'Розпізнавати накази (слово «наказ» і номер рапорту в імені файлу або в тексті)',
  auMorning: 'Ранкове зведення', auMorningHint: 'Раз на день — сповіщення Windows і картка 🔔 на головній: що прострочено, що спливає, кому нагадати, пріоритетні. Якщо програму запущено пізніше — зведення прийде під час запуску.',
  auMorningOn: 'Надсилати ранкове зведення', auMorningAt: 'Час', auMorningNow: 'Показати зараз',
  auRem: 'Ступені нагадувань', auRemHint: 'За простроченими службами програма сама вирішує, кому час нагадати сьогодні, і готує текст: ① нагадати — раз на 3 дні, ② повторно — раз на 2 дні (прострочка від 7 днів), ③ доповісти — щодня (від 14 днів). Список — на головній.',
  auRemOn: 'Готувати нагадування щодня',
  auRep: 'Звіти за розкладом', auRepHint: 'У вибрану папку самі зберігаються: щопонеділка — зводка за минулий тиждень, 1-го числа — звіт за минулий місяць.',
  auRepNoDir: 'Папку для звітів не вибрано', auRepPick: 'Вибрати папку', auRepWeek: 'Зведення за тиждень (щопонеділка)', auRepMonth: 'Звіт за місяць (1-го числа)',
  auRepFmt: 'Формат', auRepPdf: 'PDF', auRepDoc: 'Word', auRepWeekNow: 'Тиждень — зараз', auRepMonthNow: 'Місяць — зараз', auRepOpen: 'Відкрити папку',
  auRepSaved: p => `Звіт збережено: ${p}`, auRepDocFallback: 'PDF зробити не вдалося — збережено документ Word', auRepLast: (w, m) => `Останні: тиждень — ${w}, місяць — ${m}`,
  auDoc: 'Рапорт із документа', auDocHint: 'У вікні нового рапорту натисніть «Заповнити з документа» або перетягніть туди PDF, Word чи скан — номер, дата, тема, служби й мітки підставляться самі, а файл прикріпиться до рапорту.',
  mdTitle: d => `Ранкове зведення · ${d}`, mdDismiss: 'Прочитано — прибрати', mdAt: tm => `надіслано о ${tm}`, mdLate: (n, s) => `⚠ Прострочено відомостей: ${n} (служб:\u00a0${s})`, mdSoon: n => `⏳ Спливає за 2 дні: ${n}`,
  mdRem: s => `🔔 Нагадати сьогодні: ${s}`, mdPins: s => `★ Пріоритетні з прострочкою: ${s}`, mdNoOrd: n => `⚖ Чекають наказ: ${n}`, mdAllGood: '✓ Усе в строк, нагадувати нікому',
  arTitle: 'Нагадати сьогодні', arHint: 'за ступенями прострочки', arCopy: 'Текст', arAll: 'Скопіювати все й позначити', arNever: 'не нагадували', arLast: d => `останнє: ${d}`,
  arSheets: n => `відомостей: ${n}`, arRepeat: 'ПОВТОРНЕ НАГАДУВАННЯ', arReport: (svc, n) => `Доповідаю: службою ${svc} не надано відомості (рапортів: ${n}), нагадування результату не дали:`,
  arReportEnd: 'Прошу посприяти.',
  pfPick: 'Заповнити з документа', pfHint: 'або перетягніть сюди PDF, Word чи скан', pfReading: 'Читаю документ…', pfNothing: 'У документі не знайшлося ні номера, ні дати, ні служб',
  pfFound: s => `З документа: ${s}`, pfNum: 'номер', pfDate: 'дата', pfTopic: 'тема', pfSvc: n => `служб: ${n}`, pfTags: n => `міток: ${n}`, pfAttach: n => `Файл «${n}» прикріпиться до рапорту`,
  pfOcr: 'текст розпізнано зі скану',
});
Object.assign(I18N.en, {
  auTitle: 'Automation', auScan: 'Scan folder', auScanHint: 'Sheets and orders saved to the scan folder attach to their report by themselves and are marked received (checked every 5 minutes).',
  auScanNoDir: 'No scan folder chosen', auScanPick: 'Choose folder', auOrders: 'Recognise orders (the word "order" and the report number in the file name or text)',
  auMorning: 'Morning summary', auMorningHint: 'Once a day, a Windows notification and a 🔔 card on the home page: what is overdue, what is due, whom to remind, priority reports. If the app starts later, the summary comes at startup.',
  auMorningOn: 'Send the morning summary', auMorningAt: 'Time', auMorningNow: 'Show now',
  auRem: 'Reminder steps', auRemHint: 'For overdue services the app decides whom to remind today and prepares the text: ① remind — every 3 days, ② repeat — every 2 days (7+ days late), ③ escalate — daily (14+ days late). The list is on the home page.',
  auRemOn: 'Prepare reminders every day',
  auRep: 'Scheduled reports', auRepHint: 'Saved to the chosen folder automatically: on Mondays — last week\'s summary, on the 1st — last month\'s report.',
  auRepNoDir: 'No reports folder chosen', auRepPick: 'Choose folder', auRepWeek: 'Weekly summary (Mondays)', auRepMonth: 'Monthly report (on the 1st)',
  auRepFmt: 'Format', auRepPdf: 'PDF', auRepDoc: 'Word', auRepWeekNow: 'Week — now', auRepMonthNow: 'Month — now', auRepOpen: 'Open folder',
  auRepSaved: p => `Report saved: ${p}`, auRepDocFallback: 'Could not make a PDF — saved a Word document', auRepLast: (w, m) => `Last: week — ${w}, month — ${m}`,
  auDoc: 'Report from a document', auDocHint: 'In the new report window click "Fill from document" or drop a PDF, Word file or scan there — number, date, topic, services and tags fill in, and the file is attached to the report.',
  mdTitle: d => `Morning summary · ${d}`, mdDismiss: 'Read — dismiss', mdAt: tm => `sent at ${tm}`, mdLate: (n, s) => `⚠ Overdue sheets: ${n} (services:\u00a0${s})`, mdSoon: n => `⏳ Due within 2 days: ${n}`,
  mdRem: s => `🔔 Remind today: ${s}`, mdPins: s => `★ Overdue priority reports: ${s}`, mdNoOrd: n => `⚖ Awaiting order: ${n}`, mdAllGood: '✓ All on time, nobody to remind',
  arTitle: 'Remind today', arHint: 'by escalation step', arCopy: 'Text', arAll: 'Copy all and log', arNever: 'never reminded', arLast: d => `last: ${d}`,
  arSheets: n => `sheets: ${n}`, arRepeat: 'REPEATED REMINDER', arReport: (svc, n) => `Reporting: ${svc} has not provided sheets (reports: ${n}); reminders had no effect:`,
  arReportEnd: 'Please assist.',
  pfPick: 'Fill from document', pfHint: 'or drop a PDF, Word file or scan here', pfReading: 'Reading the document…', pfNothing: 'No number, date or services found in the document',
  pfFound: s => `From the document: ${s}`, pfNum: 'number', pfDate: 'date', pfTopic: 'topic', pfSvc: n => `services: ${n}`, pfTags: n => `tags: ${n}`, pfAttach: n => `"${n}" will be attached to the report`,
  pfOcr: 'text recognised from a scan',
});
const auInv = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
const auToday = () => iso(new Date());
async function auSave(patch) { const st = await call('save_settings', patch); setState(st); return st; }

/* ---------- 3) ступени напоминаний ---------- */
const AR_EVERY = { 1: 3, 2: 2, 3: 1 };
/** Службы, которым пора напомнить сегодня: [{ name, list:[{r,s}], lv, last }]. */
function autoRemindGroups() {
  if (S.settings.auto_remind === '0') return [];
  const by = new Map(), today = auToday();
  for (const r of S.reports) for (const s of visibleServices(r)) {
    if (!pending(s) || !s.overdue) continue;
    const k = s.name.trim().toUpperCase();
    (by.get(k) || by.set(k, []).get(k)).push({ r, s });
  }
  const out = [];
  for (const list of by.values()) {
    const worst = Math.max(...list.map(x => (x.s.open_days ?? 0) - svcNorm(x.s)));
    const lv = escLevel(worst);
    const last = list.map(x => x.s.last_reminder).filter(Boolean).sort().pop();
    if (last && CH.diff(last.slice(0, 10), today) < AR_EVERY[lv]) continue;
    list.sort((a, b) => (b.s.open_days ?? 0) - (a.s.open_days ?? 0));
    out.push({ name: list[0].s.name.trim(), list, lv, last });
  }
  return out.sort((a, b) => b.lv - a.lv || b.list.length - a.list.length);
}
/** Текст по ступени: ① обычное напоминание, ② повторное, ③ доклад. */
function autoRemindText(g) {
  if (g.lv === 3) return [t('arReport', g.name, g.list.length), ...g.list.map(x => t('remindLine', remindInfo(x.r, x.s))), t('arReportEnd')].join('\n');
  const base = reminderForService(g.list);
  return g.lv === 2 ? `${t('arRepeat')}\n${base}` : base;
}
async function autoRemindLog(groups) {
  copyText(groups.map(autoRemindText).join('\n\n'));
  let ids = [], st = null;
  for (const g of groups) {
    const res = await call('log_reminders', g.list.map(x => x.s.id), t('escT' + g.lv));
    ids = ids.concat(res.ids || []); st = res.state;
  }
  if (st) setState(st);
  toast(`📋 ${t('copied')}<br>🔔 ${t('remindLogged')} <button class="toast-btn" data-unremind="${ids.join(',')}">${t('undo')}</button>`, 'good');
}
function autoRemindCard() {
  const gs = autoRemindGroups(); if (!gs.length) return '';
  const mark = ['', '①', '②', '③'];
  return `<div class="glass h-card ar-card${foldCls('autorem')}" data-sec="autorem" style="--i:2">${foldHead('🔔 ' + t('arTitle'), `<span class="muted">${gs.length}</span><span class="muted small">${t('arHint')}</span>`)}
    ${gs.map((g, i) => `<div class="ar-row">
      <span class="esc esc-${g.lv}">${mark[g.lv]} ${t('escT' + g.lv)}</span><b class="ar-name">${esc(g.name)}</b>
      <span class="muted small">${t('arSheets', g.list.length)} · ${g.last ? t('arLast', shortDate(g.last)) : t('arNever')}</span><span class="grow"></span>
      <button class="btn sm" data-ar-one="${i}">📋 ${t('arCopy')}</button></div>`).join('')}
    <div class="ar-foot"><button class="btn sm primary" data-ar-all>📋 ${t('arAll')}</button></div></div>`;
}
{
  const _homeAu = renderHome;
  renderHome = function () {
    _homeAu();
    const box = $('#homeBody'); if (!box) return;
    const md = morningCard();
    if (md) $('.h-kpis', box)?.insertAdjacentHTML('beforebegin', md);
    const card = autoRemindCard();
    if (card) {
      $('.h-kpis', box)?.insertAdjacentHTML('afterend', card);
      // те же службы в «Что стоит сделать» не повторяем
      const todo = $('.h-todo', box);
      if (todo) {
        $$('.td-row.td-late', todo).forEach(x => x.remove());
        const n = $$('.td-row', todo).length, cnt = $('.h-title .muted', todo);
        if (cnt) cnt.textContent = n || '';
        if (!n && !$('.h-ok', todo)) todo.insertAdjacentHTML('beforeend', `<div class="h-ok">✓ ${t('hTodoNone')}</div>`);
      }
    }
  };
}
document.addEventListener('click', e => {
  const one = e.target.closest('[data-ar-one]'), all = e.target.closest('[data-ar-all]');
  if (!one && !all) return;
  e.stopPropagation();
  const gs = autoRemindGroups();
  autoRemindLog(all ? gs : [gs[+one.dataset.arOne]].filter(Boolean));
});

/* ---------- 2) утренняя сводка ---------- */
function morningLines() {
  let late = 0, soon = 0; const lateSvc = new Set(), today = auToday();
  for (const r of S.reports) for (const s of visibleServices(r)) {
    if (!pending(s)) continue;
    if (s.overdue) { late++; lateSvc.add(s.name.trim().toUpperCase()); }
    else { const due = dueDate(r, s); if (due && due <= addDays(today, 2)) soon++; }
  }
  const lines = [];
  if (late) lines.push(t('mdLate', late, lateSvc.size));
  if (soon) lines.push(t('mdSoon', soon));
  const rem = autoRemindGroups();
  if (rem.length) lines.push(t('mdRem', rem.map(g => g.name).join(', ')));
  const pins = (typeof pinList === 'function' ? pinList() : []).map(findReport).filter(r => r && r.services.some(s => pending(s) && s.overdue));
  if (pins.length) lines.push(t('mdPins', pins.map(r => reportName(r, false)).join(', ')));
  const noOrd = S.reports.filter(r => r.complete && !r.has_order).length;
  if (noOrd) lines.push(t('mdNoOrd', noOrd));
  return lines.length ? lines : [t('mdAllGood')];
}
async function morningRun(force) {
  const today = auToday();
  if (!force) {
    if (S.settings.morning === '0' || S.settings.morning_last === today) return;
    const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (hm < (S.settings.morning_time || '09:00')) return;
  }
  if (morningRun._busy) return; morningRun._busy = true;
  try {
    const title = t('mdTitle', ru(today).slice(0, 5)), lines = morningLines();
    try { await api.notify(title, lines.join('\n')); } catch (e) { console.warn('notify', e); }
    if (document.hasFocus() || force) toast(`<b>${esc(title)}</b><br>${lines.map(esc).join('<br>')}`, 'good');
    // время отправки — для карточки 🔔 на главной; «Показать сейчас» возвращает и убранную карточку
    const now = new Date(), at = `${today}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const patch = { morning_at: at };
    if (force) patch.morning_seen = '';
    else patch.morning_last = today;
    const st = await api.save_settings(patch); S.settings = st.settings;
    renderHome();
  } finally { morningRun._busy = false; }
}
/** Карточка «Ранкове зведення» на главной: каждый день после заданного часа (или после «Показать сейчас»),
    с актуальными цифрами, пока её не уберут крестиком — до следующего дня. */
function morningCard() {
  const st = S.settings, today = auToday();
  if (st.morning === '0' || (st.morning_seen || '').slice(0, 10) === today) return '';
  const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const sentToday = (st.morning_at || '').slice(0, 10) === today;
  if (!sentToday && st.morning_last !== today && hm < (st.morning_time || '09:00')) return '';
  const lines = morningLines();
  return `<div class="glass h-card md-card${foldCls('morning')}" data-sec="morning" style="--i:1">${foldHead('🔔 ' + esc(t('mdTitle', ru(today).slice(0, 5))),
      `${sentToday ? `<span class="muted small">${t('mdAt', st.morning_at.slice(11, 16))}</span>` : ''}<span class="grow"></span>
       <button class="md-x" data-md-dismiss title="${esc(t('mdDismiss'))}" aria-label="${esc(t('mdDismiss'))}">✕</button>`)}
    <div class="md-lines">${lines.map(l => `<div class="md-line">${esc(l)}</div>`).join('')}</div></div>`;
}
document.addEventListener('click', async e => {
  if (!e.target.closest('[data-md-dismiss]')) return;
  e.stopPropagation(); e.preventDefault();          // не сворачивать карточку
  e.target.closest('.md-card')?.classList.add('md-gone');
  const st = await api.save_settings({ morning_seen: auToday() }); S.settings = st.settings;
  setTimeout(() => renderHome(), 220);
}, true);
// карточка появляется в заданный час, даже если сводка уже была отправлена раньше
setInterval(() => { if (!$('#homeBody .md-card') && morningCard()) renderHome(); }, 60 * 1000);

/* ---------- 4) отчёты по расписанию ---------- */
function prevMonth(day) { const d = parse(day); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
async function autoReports(force) {
  const dir = S.settings.reports_dir;
  if (!dir) { if (force) toast(t('auRepNoDir'), 'bad'); return; }
  if (autoReports._busy) return; autoReports._busy = true;
  try {
    const today = auToday(), jobs = [];
    const wk = mondayOf(today), mk = today.slice(0, 7);
    if (force === 'week' || (!force && S.settings.rep_week === '1' && S.settings.rep_week_last !== wk)) jobs.push({ key: 'rep_week_last', val: wk, doc: weekDoc(lastWeek()) });
    if (force === 'month' || (!force && S.settings.rep_month === '1' && S.settings.rep_month_last !== mk)) jobs.push({ key: 'rep_month_last', val: mk, doc: monthDoc(prevMonth(today)) });
    for (const j of jobs) {
      let res;
      try { res = await auInv('save_auto_report', { dir, fileName: j.doc.title, html: docShell(j.doc.title, j.doc.body), pdf: S.settings.rep_fmt !== 'doc' }); }
      catch (e) { if (force) toast(t('error') + ': ' + esc(e === 'nodir' ? t('auRepNoDir') : e?.message || e), 'bad'); continue; }
      const st = await api.save_settings({ [j.key]: j.val }); S.settings = st.settings;
      const msg = t('auRepSaved', res.path) + (S.settings.rep_fmt !== 'doc' && !res.pdf ? ` · ${t('auRepDocFallback')}` : '');
      if (document.hasFocus() || force) toast(esc(msg), 'good'); else pushNotify(t('auRep'), msg);
    }
  } finally { autoReports._busy = false; if ($('#autoPanel')) fillAutoPanel(); }
}

/* ---------- 5) новый рапорт из документа ---------- */
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordIn = (hay, w) => new RegExp(`(^|[^\\p{L}\\p{N}])${reEsc(w)}(?=$|[^\\p{L}\\p{N}])`, 'iu').test(hay);
const MONTHS_GEN = ['січня|января|january', 'лютого|февраля|february', 'березня|марта|march', 'квітня|апреля|april', 'травня|мая|may', 'червня|июня|june',
  'липня|июля|july', 'серпня|августа|august', 'вересня|сентября|september', 'жовтня|октября|october', 'листопада|ноября|november', 'грудня|декабря|december'];
/** Из текста документа: номер, дата, тема, службы, метки. */
function prefillParse(text, fileName) {
  const name = (fileName || '').replace(/\.[^.]+$/, ''), src = `${name}\n${text || ''}`, out = {};
  const num = '(\\d{1,6}(?:\\s*[\\/\\-]\\s*\\d{1,4})*)';
  const m = src.match(new RegExp(`рапорт\\p{L}*\\s*(?:№|N[oº°]?\\.?)?\\s*${num}`, 'iu')) || src.match(new RegExp(`(?:№|N[oº°]\\.?)\\s*${num}`, 'u'));
  if (m) out.number = m[1].replace(/\s+/g, '');
  const maxDay = addDays(auToday(), 3), ok = (y, mo, d) => {
    if (y < 100) y += 2000;
    const v = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return y >= 2000 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && v <= maxDay ? v : null;
  };
  for (const dm of src.matchAll(/(?<!\d)(\d{1,2})[.\/](\d{1,2})[.\/](\d{4}|\d{2})(?!\d)/g)) { const v = ok(+dm[3], +dm[2], +dm[1]); if (v) { out.date = v; break; } }
  if (!out.date) {
    const mm = src.match(new RegExp(`(\\d{1,2})\\s+(${MONTHS_GEN.join('|')})\\s+(\\d{4})`, 'iu'));
    if (mm) { const mo = MONTHS_GEN.findIndex(x => x.split('|').includes(mm[2].toLowerCase())) + 1; out.date = ok(+mm[3], mo, +mm[1]) || undefined; }
  }
  const tm = (text || '').match(/(?:^|\n)[ \t]*(?:Тема|Про|Щодо|О|Об|Относительно|Re|Subject)[ \t]*[:\-–]?[ \t]+([^\n]{4,160})/iu);
  if (tm) { const v = tm[1].trim().replace(/[.;,]+$/, ''); out.title = v.charAt(0).toUpperCase() + v.slice(1); }
  out.services = (S.service_names || []).filter(n => n.trim() && wordIn(src, n.trim()));
  const tags = new Set(); for (const r of S.reports) for (const g of r.tags || []) tags.add(g);
  out.tags = [...tags].filter(g => wordIn(src, g));
  return out;
}
async function prefillFromPaths(paths) {
  const p = paths?.[0]; if (!p) return;
  const bar = $('#pfBar'); bar?.classList.add('busy');
  const hint = $('#pfHint'); if (hint) hint.textContent = t('pfReading');
  let res;
  try { res = await auInv('doc_text', { path: p, ocr: S.settings.ocr !== '0' }); }
  catch (e) { toast(t('error') + ': ' + esc(e?.message || e), 'bad'); return; }
  finally { bar?.classList.remove('busy'); }
  const f = $('#editForm'), x = prefillParse(res.text, res.name), got = [];
  if (x.number) { f.number.value = x.number; got.push(t('pfNum')); }
  if (x.date) { f.sent_date.value = x.date; got.push(t('pfDate')); }
  if (x.title && !f.title.value.trim()) { f.title.value = x.title; got.push(t('pfTopic')); }
  if (x.services.length) { addServiceNames(x.services.join(',')); got.push(t('pfSvc', x.services.length)); }
  if (x.tags.length) {
    const cur = formTags(), add = x.tags.filter(g => !cur.some(c => c.toLowerCase() === g.toLowerCase()));
    if (add.length) { f.tags.value = [...cur, ...add].join(', '); f.tags.dispatchEvent(new Event('input', { bubbles: true })); got.push(t('pfTags', add.length)); }
  }
  ui.prefill = { path: res.path, name: res.name };
  if (hint) hint.innerHTML = `📎 ${esc(t('pfAttach', res.name))}${res.how === 'ocr' ? ` · ${t('pfOcr')}` : ''} <button type="button" class="pf-x" data-pf-clear title="✕">✕</button>`;
  toast(got.length ? esc(t('pfFound', got.join(', '))) : t('pfNothing'), got.length ? 'good' : '');
}
{
  const _openEd = openEditor;
  openEditor = function (r, date) {
    _openEd(r, date);
    ui.prefill = null;
    let bar = $('#pfBar');
    if (!bar) {
      $('#editTitle').insertAdjacentHTML('afterend', `<div class="pf-bar dropzone" id="pfBar" data-kind="prefill" data-id="0">
        <button type="button" class="btn sm" data-pf-pick>📄 <span></span></button><span class="muted small" id="pfHint"></span></div>`);
      bar = $('#pfBar');
    }
    bar.classList.toggle('hidden', !!r);
    $('[data-pf-pick] span', bar).textContent = t('pfPick');
    $('#pfHint').textContent = t('pfHint');
  };
  // после сохранения нового рапорта — прикрепить документ, из которого он заполнен
  const _callAu = call;
  call = async function (name, ...args) {
    const res = await _callAu(name, ...args);
    if (name === 'save_report' && ui.prefill && !args[0]?.id && res?.id) {
      const pf = ui.prefill; ui.prefill = null;
      try { const r2 = await _callAu('attach_paths', 'report', res.id, [pf.path]); if (r2?.state) res.state = r2.state; } catch { }
    }
    return res;
  };
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-pf-pick]')) { const p = await auInv('pick_doc_file').catch(() => null); if (p) prefillFromPaths([p]); return; }
  if (e.target.closest('[data-pf-clear]')) { ui.prefill = null; $('#pfHint').textContent = t('pfHint'); }
});

/* ---------- панель «Автоматизация» в настройках ---------- */
function autoPanelHtml() {
  const st = S.settings, ck = (id, on, lbl) => `<label class="check"><input type="checkbox" data-au="${id}" ${on ? 'checked' : ''}><span class="switch"></span>${lbl}</label>`;
  return `<div class="glass panel wide-panel" id="autoPanel" style="--i:6">
    <h2>⚡ ${t('auTitle')}</h2>
    <div class="tools-grid au-grid">
      <div class="tool-box"><h3>🗂 ${t('auScan')}</h3><p class="muted small">${t('auScanHint')}</p>
        <div class="tool-path" id="auScanPath"></div>
        <div class="tool-row"><button class="btn sm" data-mx="w-pick">📁 ${t('auScanPick')}</button><button class="btn sm ghost" data-mx="w-now">${t('wNow')}</button></div>
        ${ck('watch_orders', st.watch_orders !== '0', t('auOrders'))}</div>
      <div class="tool-box wp-box"><h3>🎯 ${t('wpTitle')}</h3><p class="muted small">${t('wpHint')}</p>
        <div class="tool-path" id="wpPath"></div>
        <div class="tool-row"><button class="btn sm" data-au-act="wp-pick">📁 ${t('auScanPick')}</button>
          <button class="btn sm ghost" data-au-act="wp-run">${t('wNow')}</button><button class="btn sm ghost" data-au-act="wp-open">${t('auRepOpen')}</button></div>
        <div class="muted small" id="wpStat"></div>
        <details class="wp-names"><summary class="small">${t('wpNames')}</summary>
          <textarea data-au-names rows="3" placeholder="${esc(t('wpNamesPh'))}">${esc(st.weapon_names || '')}</textarea>
          <small class="muted">${t('wpNamesHint')}</small></details>
        <div id="wpRecent"></div></div>
      <div class="tool-box"><h3>🌅 ${t('auMorning')}</h3><p class="muted small">${t('auMorningHint')}</p>
        ${ck('morning', st.morning !== '0', t('auMorningOn'))}
        <div class="tool-row au-row"><label class="au-field"><span>${t('auMorningAt')}</span><input type="time" data-au-time value="${esc(st.morning_time || '09:00')}"></label>
          <button class="btn sm ghost" data-au-act="morning">${t('auMorningNow')}</button></div></div>
      <div class="tool-box"><h3>🔔 ${t('auRem')}</h3><p class="muted small">${t('auRemHint')}</p>
        ${ck('auto_remind', st.auto_remind !== '0', t('auRemOn'))}</div>
      <div class="tool-box"><h3>🗓 ${t('auRep')}</h3><p class="muted small">${t('auRepHint')}</p>
        <div class="tool-path" id="auRepPath"></div>
        <div class="tool-row"><button class="btn sm" data-au-act="rep-pick">📁 ${t('auRepPick')}</button><button class="btn sm ghost" data-au-act="rep-open">${t('auRepOpen')}</button></div>
        <div class="tool-row au-row"><label class="au-field"><span>${t('auRepFmt')}</span><select data-au-fmt><option value="pdf" ${st.rep_fmt !== 'doc' ? 'selected' : ''}>${t('auRepPdf')}</option><option value="doc" ${st.rep_fmt === 'doc' ? 'selected' : ''}>${t('auRepDoc')}</option></select></label></div>
        ${ck('rep_week', st.rep_week === '1', t('auRepWeek'))}${ck('rep_month', st.rep_month === '1', t('auRepMonth'))}
        <div class="tool-row"><button class="btn sm" data-au-act="rep-week">${t('auRepWeekNow')}</button><button class="btn sm" data-au-act="rep-month">${t('auRepMonthNow')}</button></div>
        <div class="muted small" id="auRepStat"></div></div>
      <div class="tool-box"><h3>📄 ${t('auDoc')}</h3><p class="muted small">${t('auDocHint')}</p>
        <div class="tool-row"><button class="btn sm primary" data-au-act="new-doc">＋ ${t('pfPick')}</button></div></div>
      <div class="tool-box"><h3>🤖 ${t('mcpTitle')}</h3><p class="muted small">${t('mcpHint')}</p>
        <div class="tool-row au-row"><label class="au-field"><span>${t('mcpAccess')}</span><select data-au-mcp>
          ${['', 'read', 'write'].map(v => `<option value="${v}" ${(st.mcp_access || '') === v ? 'selected' : ''}>${t('mcpAcc_' + (v || 'off'))}</option>`).join('')}</select></label></div>
        ${ck('mcp_docs', st.mcp_docs === '1', t('mcpDocs'))}
        <div class="tool-row"><button class="btn sm" data-au-act="mcp-copy">📋 ${t('mcpCopy')}</button></div>
        <p class="muted small mcp-how">${t('mcpHow')}</p></div>
    </div></div>`;
}
function fillAutoPanel() {
  const st = S.settings;
  if ($('#auScanPath')) $('#auScanPath').innerHTML = st.watch_dir ? esc(st.watch_dir) : `<span class="muted">${t('auScanNoDir')}</span>`;
  if ($('#auRepPath')) $('#auRepPath').innerHTML = st.reports_dir ? esc(st.reports_dir) : `<span class="muted">${t('auRepNoDir')}</span>`;
  if ($('#auRepStat')) $('#auRepStat').textContent = st.rep_week_last || st.rep_month_last ? t('auRepLast', st.rep_week_last ? ru(st.rep_week_last) : '—', st.rep_month_last ? st.rep_month_last.split('-').reverse().join('.') : '—') : '';
  if ($('#wpPath')) $('#wpPath').innerHTML = st.weapons_dir ? esc(st.weapons_dir) : `<span class="muted">${t('wpNoDir')}</span>`;
  weaponsStatus();
}

/* ---------- номера оружия: папка сканов, распознавание в фоне, копии в папки рапортов ---------- */
async function weaponsStatus() {
  if (!$('#wpStat') || !S.settings.weapons_dir) { if ($('#wpStat')) $('#wpStat').textContent = ''; if ($('#wpRecent')) $('#wpRecent').innerHTML = ''; return; }
  const s = await auInv('weapons_status').catch(() => null); if (!s || !$('#wpStat')) return;
  const prog = ui.wpProgress && s.running ? ` · ${t('wpReading', ui.wpProgress.done, ui.wpProgress.total)}` : '';
  $('#wpStat').textContent = t('wpStat', s.read, s.total, s.copied) + prog;
  $('[data-au-names]')?.setAttribute('placeholder', s.default_names || '');
  $('#wpRecent').innerHTML = s.recent.length ? `<div class="wp-recent"><div class="muted small">${t('wpRecent')}</div>
    ${s.recent.map(x => `<button class="link-btn" data-open="${x.report_id}" title="${esc(x.path)}">📎 ${esc(x.file)} → ${esc(x.label)}</button>`).join('')}</div>` : '';
}
async function weaponsRun(manual) {
  if (!S.settings.weapons_dir) { if (manual) toast(t('wpNoDir'), 'bad'); return; }
  try { await auInv('weapons_run'); if (manual) toast(t('wpStarted')); } catch (e) { if (manual) toast(t('error') + ': ' + esc(e?.message || e), 'bad'); }
  setTimeout(weaponsStatus, 600);
}
if (window.__TAURI__?.event?.listen) {
  window.__TAURI__.event.listen('weapons-progress', e => { ui.wpProgress = e.payload; clearTimeout(weaponsStatus._t); weaponsStatus._t = setTimeout(weaponsStatus, 400); });
  window.__TAURI__.event.listen('weapons-done', async e => {
    ui.wpProgress = null;
    const made = e.payload?.made || 0;
    if (made) {
      setState(await call('get_state'));
      if (document.hasFocus()) toast(t('wpCopied', made), 'good'); else pushNotify(t('wpTitle'), t('wpCopied', made));
    }
    weaponsStatus();
  });
  // текст нового рапорта прочитан — сверить его номера со сканами
  window.__TAURI__.event.listen('index-done', () => weaponsRun(false));
}
setTimeout(() => weaponsRun(false), 20000);
setInterval(() => weaponsRun(false), 10 * 60 * 1000);
{
  const _setAu = settingsExtra;
  settingsExtra = function (box) {
    _setAu(box);
    const anchor = $('#toolsPanel', box) || $('#histAll', box)?.closest('.panel');
    if (anchor) anchor.insertAdjacentHTML('beforebegin', autoPanelHtml()); else box.insertAdjacentHTML('beforeend', autoPanelHtml());
    fillAutoPanel();
  };
}
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.au) { await auSave({ [el.dataset.au]: el.checked ? '1' : '0' }); toast(t('settingsSaved'), 'good'); if (el.checked && el.dataset.au.startsWith('rep_')) autoReports(); return; }
  if ('auTime' in el.dataset && el.value) { await auSave({ morning_time: el.value }); toast(t('settingsSaved'), 'good'); return; }
  if ('auFmt' in el.dataset) { await auSave({ rep_fmt: el.value }); toast(t('settingsSaved'), 'good'); return; }
  if ('auMcp' in el.dataset) { await auSave({ mcp_access: el.value }); toast(t('settingsSaved'), 'good'); return; }
  if ('auNames' in el.dataset) { await auSave({ weapon_names: el.value.trim() }); toast(t('settingsSaved'), 'good'); weaponsRun(false); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-au-act]'); if (!b) return;
  const a = b.dataset.auAct;
  if (a === 'mcp-copy') { try { await copyText(await auInv('mcp_config')); } catch (e) { toast(t('error') + ': ' + esc(e?.message || e), 'bad'); } return; }
  if (a === 'morning') return morningRun(true);
  if (a === 'rep-week') return autoReports('week');
  if (a === 'rep-month') return autoReports('month');
  if (a === 'rep-open') { if (!S.settings.reports_dir) return toast(t('auRepNoDir'), 'bad'); if (!(await call('open_folder', S.settings.reports_dir))) toast(t('folderNotFound'), 'bad'); return; }
  if (a === 'rep-pick') { const st = await auInv('pick_tool_dir', { kind: 'reports' }).catch(() => null); if (st) { setState(st); autoReports(); } return; }
  if (a === 'wp-pick') { const st = await auInv('pick_tool_dir', { kind: 'weapons' }).catch(() => null); if (st) { setState(st); weaponsRun(true); } return; }
  if (a === 'wp-run') return weaponsRun(true);
  if (a === 'wp-open') { if (!S.settings.weapons_dir) return toast(t('wpNoDir'), 'bad'); if (!(await call('open_folder', S.settings.weapons_dir))) toast(t('folderNotFound'), 'bad'); return; }
  if (a === 'new-doc') { openEditor(null); const p = await auInv('pick_doc_file').catch(() => null); if (p) prefillFromPaths([p]); }
});
// после смены папки сканов в панели «Инструменты» обновляем и нашу
{ const _fillT = fillTools; fillTools = async function () { await _fillT(); fillAutoPanel(); }; }

/* ---------- расписание ---------- */
setTimeout(() => { morningRun(false); autoReports(); }, 9000);
setInterval(() => morningRun(false), 60 * 1000);
setInterval(() => autoReports(), 30 * 60 * 1000);

/* тексты раздела «Номера оружия» */
Object.assign(I18N.ru, { wpTitle: 'Номера оружия', wpNoDir: 'Папка со сканами не выбрана',
  wpHint: 'Укажите папку со сканами и фото документов с номерами оружия (вложенные папки тоже). Программа в фоне распознаёт номера, и если номер есть в прикреплённом рапорте, копирует скан в папку рапорта с именем «АК-74 №1234567» и прикрепляет к рапорту. Исходные файлы не меняются.',
  wpNames: 'Названия оружия', wpNamesPh: '', wpNamesHint: 'Через запятую. Пусто — стандартный список. Номер ищется после названия: «АК-74 № 1234567», «ПМ ЕВ 4521».',
  wpStat: (r, n, c) => `Распознано файлов: ${r} из ${n} · скопировано в рапорты: ${c}`, wpReading: (d, n) => `читаю ${d} из ${n}…`,
  wpRecent: 'Последние копии', wpStarted: 'Проверка папки запущена в фоне', wpCopied: n => `Сканы оружия скопированы в папки рапортов: ${n}` });
Object.assign(I18N.uk, { wpTitle: 'Номери зброї', wpNoDir: 'Папку зі сканами не вибрано',
  wpHint: 'Вкажіть папку зі сканами й фото документів з номерами зброї (вкладені папки теж). Програма у фоні розпізнає номери, і якщо номер є в прикріпленому рапорті, копіює скан у папку рапорту з назвою «АК-74 №1234567» і прикріплює до рапорту. Вихідні файли не змінюються.',
  wpNames: 'Назви зброї', wpNamesPh: '', wpNamesHint: 'Через кому. Порожньо — стандартний список. Номер шукається після назви: «АК-74 № 1234567», «ПМ ЕВ 4521».',
  wpStat: (r, n, c) => `Розпізнано файлів: ${r} з ${n} · скопійовано до рапортів: ${c}`, wpReading: (d, n) => `читаю ${d} з ${n}…`,
  wpRecent: 'Останні копії', wpStarted: 'Перевірку папки запущено у фоні', wpCopied: n => `Скани зброї скопійовано до папок рапортів: ${n}` });
Object.assign(I18N.en, { wpTitle: 'Weapon numbers', wpNoDir: 'No scan folder chosen',
  wpHint: 'Choose the folder with scans and photos of documents with weapon numbers (subfolders included). The app recognises the numbers in the background, and when a number appears in an attached report it copies the scan into the report folder as "AK-74 №1234567" and attaches it. Original files are not changed.',
  wpNames: 'Weapon names', wpNamesPh: '', wpNamesHint: 'Comma-separated. Empty — the standard list. The number is looked for after the name: "АК-74 № 1234567", "ПМ ЕВ 4521".',
  wpStat: (r, n, c) => `Files recognised: ${r} of ${n} · copied to reports: ${c}`, wpReading: (d, n) => `reading ${d} of ${n}…`,
  wpRecent: 'Recent copies', wpStarted: 'Folder check started in the background', wpCopied: n => `Weapon scans copied to report folders: ${n}` });

/* ---------- ИИ-помощник (MCP): данные изменил другой процесс — обновляем окно ---------- */
{
  let seen = null, busy = false;
  setInterval(async () => {
    if (busy || !S?.settings?.mcp_access) { if (!busy) seen = null; return; }
    busy = true;
    try {
      const v = await auInv('data_version');
      if (seen === null) seen = v;
      else if (v !== seen && !document.activeElement?.matches?.('input, textarea, select')) {   // не мешаем вводу
        setState(await call('get_state'));
        seen = v;
        toast(t('mcpChanged'), 'good');
      }
    } catch (e) { console.warn('mcp', e); } finally { busy = false; }
  }, 4000);
}
Object.assign(I18N.ru, { mcpTitle: 'ИИ-помощник (MCP)', mcpAccess: 'Доступ', mcpAcc_off: 'Выключен', mcpAcc_read: 'Только чтение', mcpAcc_write: 'Чтение и заполнение',
  mcpHint: 'Помощник на этом компьютере сможет узнавать сроки и искать рапорты, а с заполнением — создавать рапорты, ставить даты и прикреплять файлы. Удалять он не может, его правки помечены в журнале «AI». Прочитанные данные помощник передаёт своему ИИ-сервису в интернете.',
  mcpDocs: 'Разрешить поиск по тексту документов', mcpCopy: 'Скопировать настройку', mcpHow: 'Вставьте её в помощник: в Claude Desktop — Settings → Developer → Edit Config, затем перезапустите его.',
  mcpChanged: 'ИИ-помощник обновил данные' });
Object.assign(I18N.uk, { mcpTitle: 'ШІ-помічник (MCP)', mcpAccess: 'Доступ', mcpAcc_off: 'Вимкнено', mcpAcc_read: 'Лише читання', mcpAcc_write: 'Читання і заповнення',
  mcpHint: 'Помічник на цьому комп’ютері зможе дізнаватися строки й шукати рапорти, а із заповненням — створювати рапорти, ставити дати і прикріплювати файли. Видаляти він не може, його правки позначено в журналі «AI». Прочитані дані помічник передає своєму ШІ-сервісу в інтернеті.',
  mcpDocs: 'Дозволити пошук у тексті документів', mcpCopy: 'Скопіювати налаштування', mcpHow: 'Вставте його в помічник: у Claude Desktop — Settings → Developer → Edit Config, потім перезапустіть його.',
  mcpChanged: 'ШІ-помічник оновив дані' });
Object.assign(I18N.en, { mcpTitle: 'AI assistant (MCP)', mcpAccess: 'Access', mcpAcc_off: 'Off', mcpAcc_read: 'Read only', mcpAcc_write: 'Read and fill in',
  mcpHint: 'An assistant on this computer can check deadlines and find reports and, with filling in allowed, create reports, set dates and attach files. It cannot delete anything, and its edits are marked "AI" in the log. The assistant sends the data it reads to its AI service on the internet.',
  mcpDocs: 'Allow searching document text', mcpCopy: 'Copy configuration', mcpHow: 'Paste it into the assistant: in Claude Desktop, Settings → Developer → Edit Config, then restart it.',
  mcpChanged: 'The AI assistant updated the data' });
