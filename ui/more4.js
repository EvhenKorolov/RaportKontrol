'use strict';
/* Виджет для iPhone: программа кладёт короткую сводку (RaportKontrol.json) и скрипт виджета
   (Raport-Kontrol.js) в папку Scriptable в iCloud Drive; бесплатное приложение Scriptable на iPhone
   рисует из неё виджет на экране «Домой» и на экране блокировки. */

Object.assign(I18N.ru, {
  wgTitle: 'Виджет на iPhone', wgHint: 'Сводка на экране iPhone: просрочено, ждём, ближайшие сроки. Обновляется каждые 5 минут, пока программа запущена.',
  wgSteps: ['На iPhone установите бесплатное приложение Scriptable из App Store и откройте его один раз.',
    'На компьютере установите «iCloud для Windows» (Microsoft Store), войдите в тот же Apple ID и включите iCloud Drive.',
    'Нажмите «Найти папку Scriptable» — программа положит туда сводку и скрипт «Raport-Kontrol».',
    'На iPhone: удерживайте палец на экране «Домой» → «+» → Scriptable → размер → «Добавить». Нажмите на виджет и выберите Script: Raport-Kontrol. Так же — на экране блокировки.'],
  wgFind: 'Найти папку Scriptable', wgPick: 'Выбрать папку вручную', wgNow: 'Обновить сейчас', wgNoDir: 'Папка не выбрана',
  wgNoScr: 'Папка Scriptable в iCloud Drive не найдена. Установите Scriptable на iPhone и «iCloud для Windows» на компьютере, подождите пару минут и нажмите ещё раз.',
  wgNoIcloud: 'iCloud Drive на этом компьютере не найден — установите «iCloud для Windows» из Microsoft Store.',
  wgLast: a => `Обновлено: ${a}`, wgDone: 'Виджет обновлён', wgFound: 'Папка Scriptable найдена',
  // тексты самого виджета
  wsHead: 'Рапорты', wsLate: 'просрочено', wsSoon: 'срок ≤ 5 дн.', wsWait: 'ждём', wsGot: 'получено за 7 дн.', wsNoOrd: 'без приказа',
  wsLateSvc: 'Просрочено по службам', wsNext: 'Ближайшие сроки', wsAllGood: 'Просрочек нет', wsUpd: 'обновлено', wsNoData: 'Нет данных — откройте «Рапорт-Контроль» на компьютере', wsDays: 'дн.',
  wsToday: 'Сегодня', wsSent: 'подано рапортов', wsRecv: 'получено ведомостей', wsRecvList: 'Полученные ведомости', wsSentS: 'подано', wsRecvS: 'получено', wsSoonS: '≤ 5 дн.', wsOrd: 'приказов сделано', wsOrdS: 'приказы', wsNoRecv: 'Ведомостей ещё не получено',
});
Object.assign(I18N.uk, {
  wgTitle: 'Віджет на iPhone', wgHint: 'Зведення на екрані iPhone: прострочено, чекаємо, найближчі строки. Оновлюється кожні 5 хвилин, поки програма запущена.',
  wgSteps: ['На iPhone встановіть безкоштовний застосунок Scriptable з App Store і відкрийте його один раз.',
    'На комп’ютері встановіть «iCloud для Windows» (Microsoft Store), увійдіть у той самий Apple ID і ввімкніть iCloud Drive.',
    'Натисніть «Знайти папку Scriptable» — програма покладе туди зведення і скрипт «Raport-Kontrol».',
    'На iPhone: утримуйте палець на екрані «Додому» → «+» → Scriptable → розмір → «Додати». Натисніть на віджет і виберіть Script: Raport-Kontrol. Так само — на екрані блокування.'],
  wgFind: 'Знайти папку Scriptable', wgPick: 'Вибрати папку вручну', wgNow: 'Оновити зараз', wgNoDir: 'Папку не вибрано',
  wgNoScr: 'Папку Scriptable в iCloud Drive не знайдено. Встановіть Scriptable на iPhone та «iCloud для Windows» на комп’ютері, зачекайте кілька хвилин і натисніть ще раз.',
  wgNoIcloud: 'iCloud Drive на цьому комп’ютері не знайдено — встановіть «iCloud для Windows» з Microsoft Store.',
  wgLast: a => `Оновлено: ${a}`, wgDone: 'Віджет оновлено', wgFound: 'Папку Scriptable знайдено',
  wsHead: 'Рапорти', wsLate: 'прострочено', wsSoon: 'строк ≤ 5 дн.', wsWait: 'чекаємо', wsGot: 'отримано за 7 дн.', wsNoOrd: 'без наказу',
  wsLateSvc: 'Прострочено за службами', wsNext: 'Найближчі строки', wsAllGood: 'Прострочень немає', wsUpd: 'оновлено', wsNoData: 'Немає даних — відкрийте «Рапорт-Контроль» на комп’ютері', wsDays: 'дн.',
  wsToday: 'Сьогодні', wsSent: 'подано рапортів', wsRecv: 'отримано відомостей', wsRecvList: 'Отримані відомості', wsSentS: 'подано', wsRecvS: 'отримано', wsSoonS: '≤ 5 дн.', wsOrd: 'наказів зроблено', wsOrdS: 'накази', wsNoRecv: 'Відомостей ще не отримано',
});
Object.assign(I18N.en, {
  wgTitle: 'iPhone widget', wgHint: 'A summary on your iPhone screen: overdue, waiting, upcoming deadlines. Updated every 5 minutes while the app is running.',
  wgSteps: ['On the iPhone install the free Scriptable app from the App Store and open it once.',
    'On this computer install “iCloud for Windows” (Microsoft Store), sign in with the same Apple ID and turn on iCloud Drive.',
    'Press “Find the Scriptable folder” — the app puts the summary and the “Raport-Kontrol” script there.',
    'On the iPhone: touch and hold the Home Screen → “+” → Scriptable → size → “Add Widget”. Tap the widget and choose Script: Raport-Kontrol. The Lock Screen works the same way.'],
  wgFind: 'Find the Scriptable folder', wgPick: 'Choose folder manually', wgNow: 'Update now', wgNoDir: 'No folder chosen',
  wgNoScr: 'The Scriptable folder was not found in iCloud Drive. Install Scriptable on the iPhone and iCloud for Windows here, wait a couple of minutes and try again.',
  wgNoIcloud: 'iCloud Drive was not found on this computer — install “iCloud for Windows” from the Microsoft Store.',
  wgLast: a => `Updated: ${a}`, wgDone: 'Widget updated', wgFound: 'Scriptable folder found',
  wsHead: 'Reports', wsLate: 'overdue', wsSoon: 'due ≤ 5 d', wsWait: 'waiting', wsGot: 'received, 7 d', wsNoOrd: 'no order',
  wsLateSvc: 'Overdue by service', wsNext: 'Upcoming deadlines', wsAllGood: 'Nothing overdue', wsUpd: 'updated', wsNoData: 'No data — open Report Control on the computer', wsDays: 'd',
  wsToday: 'Today', wsSent: 'reports sent', wsRecv: 'sheets received', wsRecvList: 'Received sheets', wsSentS: 'sent', wsRecvS: 'received', wsSoonS: 'due ≤ 5 d', wsOrd: 'orders issued', wsOrdS: 'orders', wsNoRecv: 'No sheets received yet',
});

ICONS.mobile = '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>';

/* ---------- сводка ---------- */
function widgetData() {
  const today = S.today, soonTo = addDays(today, 5), weekAgo = addDays(today, -7);
  const late = new Map(), soon = [];
  let wait = 0, got = 0;
  const recv = [];
  let gotToday = 0;
  for (const r of S.reports) for (const s of r.services) {
    if (s.received_date && s.received_date >= weekAgo) got++;
    if (s.received_date === today) gotToday++;
    if (s.received_date) recv.push({ date: s.received_date, svc: s.name, rep: reportName(r, false), days: s.days ?? null, ok: s.days == null || !s.norm || s.days <= s.norm });
    if (!pending(s)) continue;
    wait++;
    const due = dueDate(r, s);
    if (s.overdue) {
      const k = s.name.trim().toUpperCase(), g = late.get(k) || { n: k, c: 0, d: 0 };
      g.c++; g.d = Math.max(g.d, (s.open_days || 0) - (s.norm || 0)); late.set(k, g);
    } else if (due && due <= soonTo) soon.push({ date: due, svc: s.name, rep: reportName(r, false) });
  }
  soon.sort((a, b) => a.date.localeCompare(b.date));
  const lateList = [...late.values()].sort((a, b) => b.c - a.c || b.d - a.d);
  const noOrd = S.reports.filter(r => r.complete && !r.has_order).length;
  const str = {};
  for (const k of ['wsHead', 'wsLate', 'wsSoon', 'wsWait', 'wsGot', 'wsNoOrd', 'wsLateSvc', 'wsNext', 'wsAllGood', 'wsUpd', 'wsNoData', 'wsDays',
    'wsToday', 'wsSent', 'wsRecv', 'wsRecvList', 'wsNoRecv', 'wsSentS', 'wsRecvS', 'wsSoonS', 'wsOrd', 'wsOrdS']) str[k] = t(k);
  recv.sort((a, b) => b.date.localeCompare(a.date));
  const hex = v => { const c = cssVar(v); if (!c) return null; const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; return x.fillStyle.startsWith('#') ? x.fillStyle : null; };
  const locale = { ru: 'ru-RU', uk: 'uk-UA', en: 'en-GB' }[LANG] || 'ru-RU';
  return {
    v: 2, at: new Date().toISOString(), lang: LANG, unit: S.settings.unit_name || '',
    todayLabel: new Date().toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long' }),
    today: { sent: S.reports.filter(r => r.sent_date === today).length, got: gotToday, ord: S.reports.filter(r => r.has_order && r.order_date === today).length },
    recv: recv.slice(0, 6).map(x => ({ ...x, date: ru(x.date).slice(0, 5) })),
    theme: { light: document.body.classList.contains('light'), accent: hex('--accent'), done: hex('--done'), late: hex('--late'), warn: hex('--warn'),
      sent: hex('--sent'), order: hex('--order'), text: hex('--text'), bgTop: hex('--bg-top'), bgBottom: hex('--bg-bottom') },
    n: { late: lateList.reduce((a, g) => a + g.c, 0), soon: soon.length, wait, got, noOrd },
    lateSvc: lateList.slice(0, 6), soon: soon.slice(0, 6).map(x => ({ ...x, date: ru(x.date).slice(0, 5) })), str,
  };
}

/* ---------- скрипт виджета: ui/widget/Raport-Kontrol.js, кладётся в iCloud Drive как есть ---------- */
let wgScript = null;
async function widgetScript() {
  if (wgScript === null) wgScript = await fetch('widget/Raport-Kontrol.js').then(r => r.text()).catch(() => '');
  return wgScript;
}

/* ---------- эмблема и фон в цветах темы (рисуются здесь, на iPhone их только показывают) ---------- */
function cssVar(n) { return getComputedStyle(document.body).getPropertyValue(n).trim(); }
function clear(ctx, c) { ctx.fillStyle = c; const v = ctx.fillStyle; return v.startsWith('#') ? v + '00' : v.replace(/[\d.]+\)$/, '0)'); }
function canvasJpg(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const lg = ctx.createLinearGradient(0, 0, 0, h);
  lg.addColorStop(0, cssVar('--bg-top') || '#0e1424'); lg.addColorStop(1, cssVar('--bg-bottom') || '#0a0e1a');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);
  // те же цветные пятна, что на фоне программы (.bg в style.css)
  const blobs = [['--blob1', .08, .06, .62, .75], ['--blob2', .62, .38, .55, .7], ['--blob3', .96, .92, .7, .85], ['--blob4', .88, .08, .48, .6]];
  for (const [v, x, y, rx, ry] of blobs) {
    const c = cssVar(v); if (!c) continue;
    ctx.save(); ctx.translate(x * w, y * h); ctx.scale(rx * w, ry * h);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    rg.addColorStop(0, c); rg.addColorStop(1, clear(ctx, c));
    ctx.fillStyle = rg; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  // скляний блик, как у карточек: светлее сверху слева
  const light = document.body.classList.contains('light');
  const sh = ctx.createLinearGradient(0, 0, w * .6, h);
  sh.addColorStop(0, light ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.07)');
  sh.addColorStop(.45, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh; ctx.fillRect(0, 0, w, h);
  return cv.toDataURL('image/jpeg', .88).split(',')[1];
}
function loadImg(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
}
async function emblemPng() {
  const src = emblemUrl || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(DEFAULT_EMBLEM.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="184" '));
  const img = await loadImg(src);
  const H = 184, W = Math.round(H * (img.naturalWidth || 40) / (img.naturalHeight || 46)) || 160;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  cv.getContext('2d').drawImage(img, 0, 0, W, H);
  return cv.toDataURL('image/png').split(',')[1];
}
let wgImgKey = '', wgImgs = null;
async function widgetImages() {
  // перерисовываем, только когда сменилась тема или эмблема
  const key = [document.body.className, cssVar('--bg-top'), cssVar('--blob1'), cssVar('--blob3'), emblemUrl ? emblemUrl.length : 0].join('|');
  if (key === wgImgKey) return null;
  const imgs = { 'rk-bg-small.jpg': canvasJpg(480, 480), 'rk-bg-medium.jpg': canvasJpg(1020, 480), 'rk-bg-large.jpg': canvasJpg(1020, 1068) };
  try { imgs['rk-emblem.png'] = await emblemPng(); } catch { }
  wgImgKey = key; wgImgs = imgs;
  return imgs;
}

/* ---------- запись ---------- */
let wgBusy = false, wgTimer = 0;
async function widgetRun(manual) {
  if (!S.settings.widget_dir || wgBusy) return;
  wgBusy = true;
  try {
    const images = await widgetImages();
    const res = await window.__TAURI__.core.invoke('widget_write', { data: JSON.stringify(widgetData()), script: await widgetScript(), images });
    if (!res?.ok && images) wgImgKey = '';
    if (res?.ok) { S.settings.widget_last = res.at; if (manual) toast(t('wgDone'), 'good'); fillWidget(); }
  } catch (e) { wgImgKey = ''; if (manual) toast(String(e), 'bad'); }
  finally { wgBusy = false; }
}
// после изменений — через 15 с (чтобы не писать на каждый щелчок), и раз в 5 минут
const _setState4 = setState;
setState = function (st) {
  _setState4(st);
  clearTimeout(wgTimer);
  wgTimer = setTimeout(() => widgetRun(false), 15000);
};
setInterval(() => widgetRun(false), 5 * 60 * 1000);
setTimeout(() => widgetRun(false), 8000);

/* ---------- настройки ---------- */
function widgetBox() {
  // отдельный раздел настроек, сразу под «Apple Календарь»: слева шаги, справа папка и кнопки
  return `<div class="glass panel wide-panel wg-panel" id="wgBox" style="--i:4">
    <h2>${svgIc("mobile")}${t('wgTitle')}</h2>
    <p class="muted small" style="margin-top:0">${t('wgHint')}</p>
    <div class="wg-grid">
      <ol class="wg-steps">${t('wgSteps').map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="wg-side">
        <div class="tool-path" id="wgPath"></div>
        <div class="tool-row"><button class="btn sm primary" data-wg="find">${t('wgFind')}</button>
          <button class="btn sm" data-wg="pick">${t('wgPick')}</button></div>
        <div class="tool-row"><button class="btn sm" data-wg="now">${t('wgNow')}</button>
          <button class="btn sm ghost" data-wg="open">${t('bkOpen')}</button></div>
        <div class="muted small" id="wgStat"></div>
      </div>
    </div></div>`;
}
function fillWidget() {
  const p = $('#wgPath'); if (!p) return;
  const st = S.settings;
  p.innerHTML = st.widget_dir ? esc(st.widget_dir) : `<span class="muted">${t('wgNoDir')}</span>`;
  $('#wgStat').textContent = st.widget_last ? t('wgLast', ru(st.widget_last.slice(0, 10)) + ' ' + st.widget_last.slice(11, 16)) : '';
}
const _settingsExtra4 = settingsExtra;
settingsExtra = function (box) {
  _settingsExtra4(box);
  const cal = box.querySelector('.gcal-panel');
  if (cal) cal.insertAdjacentHTML('afterend', widgetBox());
  else (box.querySelector('#toolsPanel') || box.lastElementChild)?.insertAdjacentHTML('beforebegin', widgetBox());
  fillWidget();
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wg]'); if (!b) return;
  const a = b.dataset.wg;
  if (a === 'find') {
    const f = await window.__TAURI__.core.invoke('widget_detect');
    if (!f.scriptable) return toast(t(f.icloud ? 'wgNoScr' : 'wgNoIcloud'), 'bad');
    setState(await call('save_settings', { widget_dir: f.scriptable }));
    toast(t('wgFound'), 'good');
    await widgetRun(true);
  }
  if (a === 'pick') { setState(await mx('pick_tool_dir', { kind: 'widget' })); await widgetRun(true); }
  if (a === 'now') { if (!S.settings.widget_dir) return toast(t('wgNoDir'), 'bad'); await widgetRun(true); }
  if (a === 'open') {
    if (!S.settings.widget_dir) return toast(t('wgNoDir'), 'bad');
    if (!(await call('open_folder', S.settings.widget_dir))) toast(t('folderNotFound'), 'bad');
  }
  fillWidget();
});
