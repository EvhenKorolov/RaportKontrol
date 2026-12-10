'use strict';
/* Возможности, подсмотренные у систем контроля исполнения:
   рейтинг исполнительской дисциплины служб, ежемесячные (повторяющиеся) рапорты по шаблону,
   нерабочие дни в расчёте сроков. Подключается последним — после i18n-en.js. */

Object.assign(I18N.ru, {
  dsTitle: 'Дисциплина служб', dsHint: 'доля ведомостей, сданных в срок, за 90 дней', dsOnTime: (a, b) => `${a} из ${b} в срок`,
  dsUp: n => `лучше на ${n}% чем за прошлые 90 дней`, dsDown: n => `хуже на ${n}% чем за прошлые 90 дней`, dsNone: 'За 90 дней ещё нет сданных или просроченных ведомостей',
  dsLateNow: n => `просрочено сейчас: ${n}`,
  tplRepeat: 'Каждый месяц, число', tplRepeatHint: 'Пусто — не повторять. Если указать число, в «Что стоит сделать» появится напоминание создать рапорт.',
  tplEvery: d => `каждый месяц ${d}-го`, tdTpl: (n, d) => `Ежемесячный рапорт «${n}» (${d}-го) — пора создать`, tdTplBtn: 'Создать',
  setHolidays: 'Нерабочие дни (праздники, выходные по приказу)',
  setHolidaysHint: 'Через запятую или с новой строки: «31.12.2026» — один день, «01.01» — каждый год. Учитываются, когда срок считается в рабочих днях.',
  gcalDue: 'Срок ведомости (напоминание накануне и в день срока)', gcalLate: 'Просрочено (каждый день в 9:00, по службе)',
  gcalWatch: 'Напоминания приходят на iPhone и Apple Watch. Если на часах их нет: приложение Watch на iPhone → Календарь → «Повтор iPhone».',
});
Object.assign(I18N.uk, {
  dsTitle: 'Дисципліна служб', dsHint: 'частка відомостей, зданих вчасно, за 90 днів', dsOnTime: (a, b) => `${a} з ${b} вчасно`,
  dsUp: n => `краще на ${n}% ніж за попередні 90 днів`, dsDown: n => `гірше на ${n}% ніж за попередні 90 днів`, dsNone: 'За 90 днів ще немає зданих чи прострочених відомостей',
  dsLateNow: n => `прострочено зараз: ${n}`,
  tplRepeat: 'Щомісяця, число', tplRepeatHint: 'Порожньо — не повторювати. Якщо вказати число, у «Що варто зробити» з’явиться нагадування створити рапорт.',
  tplEvery: d => `щомісяця ${d}-го`, tdTpl: (n, d) => `Щомісячний рапорт «${n}» (${d}-го) — час створити`, tdTplBtn: 'Створити',
  setHolidays: 'Неробочі дні (свята, вихідні за наказом)',
  setHolidaysHint: 'Через кому або з нового рядка: «31.12.2026» — один день, «01.01» — щороку. Враховуються, коли строк рахується в робочих днях.',
  gcalDue: 'Строк відомості (нагадування напередодні й у день строку)', gcalLate: 'Прострочено (щодня о 9:00, по службі)',
  gcalWatch: 'Нагадування приходять на iPhone і Apple Watch. Якщо на годиннику їх немає: застосунок Watch на iPhone → Календар → «Дублювати iPhone».',
});
Object.assign(I18N.en, {
  dsTitle: 'Service discipline', dsHint: 'share of sheets delivered on time, last 90 days', dsOnTime: (a, b) => `${a} of ${b} on time`,
  dsUp: n => `${n}% better than the previous 90 days`, dsDown: n => `${n}% worse than the previous 90 days`, dsNone: 'No delivered or overdue sheets in the last 90 days yet',
  dsLateNow: n => `overdue now: ${n}`,
  tplRepeat: 'Every month, day', tplRepeatHint: 'Empty — no repeat. With a day set, “What to do next” reminds you to create the report.',
  tplEvery: d => `every month on day ${d}`, tdTpl: (n, d) => `Monthly report “${n}” (day ${d}) — time to create it`, tdTplBtn: 'Create',
  setHolidays: 'Non-working days (holidays, days off by order)',
  setHolidaysHint: 'Comma or new line separated: “31.12.2026” — a single day, “01.01” — every year. Used when deadlines are counted in working days.',
  gcalDue: 'Sheet due (alert the day before and on the day)', gcalLate: 'Overdue (every day at 9:00, per service)',
  gcalWatch: 'Alerts arrive on iPhone and Apple Watch. If the watch does not show them: Watch app on iPhone → Calendar → “Mirror my iPhone”.',
});

/* ================= Рейтинг исполнительской дисциплины служб ================= */
function disciplineData() {
  const today = S.today, from = addDays(today, -90), prev = addDays(today, -180);
  const by = new Map();
  const slot = name => { const k = name.trim().toUpperCase(); if (!by.has(k)) by.set(k, { name: k, ok: 0, bad: 0, pOk: 0, pBad: 0, lateNow: 0 }); return by.get(k); };
  for (const r of S.reports) {
    if (r.sent_date < prev) continue;
    const cur = r.sent_date >= from;
    for (const s of r.services) {
      const g = slot(s.name);
      let res = null;
      if (s.received_date) res = !(s.norm > 0) || (s.days ?? 0) <= s.norm;
      else if (s.overdue) { res = false; g.lateNow++; }
      if (res == null) continue;
      if (cur) res ? g.ok++ : g.bad++; else res ? g.pOk++ : g.pBad++;
    }
  }
  return [...by.values()].filter(g => g.ok + g.bad > 0).map(g => {
    const pct = Math.round(g.ok / (g.ok + g.bad) * 100);
    const prevPct = g.pOk + g.pBad ? Math.round(g.pOk / (g.pOk + g.pBad) * 100) : null;
    return { ...g, pct, trend: prevPct == null ? 0 : pct - prevPct };
  }).sort((a, b) => a.pct - b.pct || b.bad - a.bad);
}
function disciplineCard() {
  const list = disciplineData();
  const lvl = p => p >= 90 ? 'g' : p >= 70 ? 'y' : 'r';
  const rows = list.map(g => {
    const tr = Math.abs(g.trend) >= 5 ? `<i class="ds-tr ${g.trend > 0 ? 'up' : 'down'}" title="${esc(t(g.trend > 0 ? 'dsUp' : 'dsDown', Math.abs(g.trend)))}">${g.trend > 0 ? '▲' : '▼'}</i>` : '';
    return `<button class="ds-row ds-${lvl(g.pct)}" data-svc-search="${esc(g.name)}" title="${esc(t('dsOnTime', g.ok, g.ok + g.bad) + (g.lateNow ? ' · ' + t('dsLateNow', g.lateNow) : ''))}">
      <span class="ds-name">${esc(g.name)}</span><span class="ds-bar"><i style="width:${g.pct}%"></i></span><b>${g.pct}%</b>${tr}</button>`;
  }).join('');
  return `<div class="glass h-card${foldCls('disc')}" data-sec="disc" id="hDisc">${foldHead(svgIc('shield') + esc(t('dsTitle')), `<span class="muted small">${t('dsHint')}</span>`)}
    ${list.length ? `<div class="ds-list">${rows}</div>` : `<div class="h-ok">${t('dsNone')}</div>`}</div>`;
}

/* ================= Ежемесячные рапорты по шаблону ================= */
function tplDone() { try { return JSON.parse(S.settings.tpl_done || '{}'); } catch { return {}; } }
const monthKey = d => d.slice(0, 7);
function tplDueItems() {
  const today = S.today, day = +today.slice(8, 10), done = tplDone();
  return tplList().filter(tp => tp.day && day >= tp.day && done[tp.name] !== monthKey(today));
}
const _homeTodo = homeTodo;
homeTodo = function (data) {
  let html = _homeTodo(data);
  const due = tplDueItems();
  if (!due.length) return html;
  const rows = due.map(tp => `<div class="td-row td-order"><span class="td-ic">${svgIc('cal')}</span><span class="td-text">${esc(t('tdTpl', tp.name, tp.day))}</span>
    <button class="btn sm primary" data-tpl-new="${esc(tp.name)}">${t('tdTplBtn')}</button></div>`).join('');
  // «срочных дел нет» уже не так — меняем на список
  html = html.replace(/<div class="h-ok">[^]*?<\/div><\/div>$/, '</div>');
  return html.replace(/<\/div>$/, rows + '</div>');
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tpl-new]'); if (!b) return;
  ui.pendingTpl = b.dataset.tplNew; openEditor(null, null);
});
// какой шаблон применили в форме — чтобы засчитать месяц после сохранения
const _tplApply = tplApply;
tplApply = function (tp) { _tplApply(tp); ui.appliedTpl = tp.name; };
const _openEditor3 = openEditor;
openEditor = function (r, date) { ui.appliedTpl = null; _openEditor3(r, date); decorateTplRow(); };
const _call3 = call;
call = async function (name, ...args) {
  const res = await _call3(name, ...args);
  if (name === 'save_report' && !args[0]?.id && ui.appliedTpl && tplList().some(x => x.name === ui.appliedTpl && x.day)) {
    const done = { ...tplDone(), [ui.appliedTpl]: monthKey(args[0].sent_date || S.today) };
    ui.appliedTpl = null;
    const st = await _call3('save_settings', { tpl_done: JSON.stringify(done) });
    return res?.state ? { ...res, state: st } : res;
  }
  return res;
};
// поле «каждый месяц, число» при сохранении шаблона и метка ↻ у повторяющихся
function decorateTplRow() {
  const row = $('#tplRow'); if (!row) return;
  const nw = $('.tpl-new', row);
  if (nw && !$('#tplDay', nw)) $('#tplName', nw).insertAdjacentHTML('afterend',
    `<input id="tplDay" type="number" min="1" max="28" placeholder="${esc(t('tplRepeat'))}" title="${esc(t('tplRepeatHint'))}">`);
  for (const chip of $$('.tpl-chip[data-tpl]', row)) {
    const tp = tplList().find(x => x.name === chip.dataset.tpl);
    if (tp?.day && !$('.tpl-rep', chip)) { chip.insertAdjacentHTML('afterbegin', `<span class="tpl-rep" title="${esc(t('tplEvery', tp.day))}">↻${tp.day}</span>`); }
  }
}
const _tplSaveNow = tplSaveNow;
tplSaveNow = async function () {
  const name = $('#tplName')?.value.trim(), day = Math.min(28, Math.max(0, +($('#tplDay')?.value || 0)));
  await _tplSaveNow();
  if (!name) return;
  const list = tplList(), tp = list.find(x => x.name === name);
  if (tp && (tp.day || 0) !== day) {
    if (day) tp.day = day; else delete tp.day;
    await tplStore(list);
  }
  decorateTplRow();
};
// при открытии поля имени подставляем прежнее число повтора
document.addEventListener('click', e => {
  if (!e.target.closest('#tplSaveBtn')) return;
  setTimeout(() => {
    const inp = $('#tplDay'), name = $('#tplName')?.value.trim();
    const tp = tplList().find(x => x.name === name);
    if (inp) inp.value = tp?.day || '';
  }, 0);
});

/* ================= Главная: карточка дисциплины ================= */
const _renderHome3 = renderHome;
renderHome = function () {
  _renderHome3();
  const grid = $('#homeBody .h-even');
  if (!grid || $('#hDisc')) return;
  grid.insertAdjacentHTML('afterbegin', `<div class="h-wrap">${disciplineCard()}</div>`);
  // пересчитать пары карточек и пользовательский порядок
  $$('.h-even > .span2', $('#homeBody')).forEach(x => x.classList.remove('span2'));
  if (typeof applyHomeLayout === 'function') applyHomeLayout();
  const cards = $$('.h-even > *', $('#homeBody')).filter(el => !el.classList.contains('sec-off') && !(el.classList.contains('h-wrap') && !el.children.length));
  if (cards.length % 2) cards[cards.length - 1].classList.add('span2');
};

/* ================= Настройки: нерабочие дни ================= */
function holidaysField() {
  const wd = $('#setWorkdays'); if (!wd || $('#setHolidays')) return;
  const lbl = wd.closest('label');
  lbl.insertAdjacentHTML('afterend', `<label class="field hol-field">${esc(t('setHolidays'))}
    <textarea id="setHolidays" rows="2" placeholder="01.01, 08.03, 31.12.2026">${esc(S.settings.holidays || '')}</textarea>
    <span class="hint">${esc(t('setHolidaysHint'))}</span></label>`);
  $('#setHolidays').addEventListener('change', async e => {
    setState(await call('save_settings', { holidays: e.target.value.trim() }));
    toast(t('settingsSaved'), 'good');
  });
}
new MutationObserver(() => holidaysField()).observe(document.body, { childList: true, subtree: true });

if (S.reports.length && $('#homeBody') && !$('#homeBody').closest('.hidden')) renderHome();
