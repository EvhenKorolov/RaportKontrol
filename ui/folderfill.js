/* ================= Новый рапорт из папки =================
   Указываете папку с документами рапорта (кнопка «Из папки» или перетаскиванием) — программа читает
   все файлы и раскладывает их: рапорт, приказ, ведомости по службам, остальное — к рапорту.
   Службы узнаются по названию папки «24.01.26 (ЗББ, Речова, Мед)», по именам и тексту файлов и по тому,
   как назывались файлы служб в прежних рапортах. Перед сохранением всё можно поправить в списке. */

Object.assign(I18N.ru, {
  ffPick: 'Из папки', ffReading: n => `Читаю файлы папки…${n ? ' ' + n : ''}`, ffHead: (d, n) => `📁 ${d} · файлов: ${n}`,
  ffRoles: { report: 'Рапорт', order: 'Приказ', sheet: 'Ведомость', extra: 'К рапорту', skip: 'Не прикреплять' },
  ffSvcAsk: 'служба?', ffEmpty: 'В папке нет файлов', ffFound: x => `Из папки: ${x}`, ffNothing: 'В папке не нашлось ни рапорта, ни ведомостей',
  ffSheets: n => `ведомостей: ${n}`, ffOrder: 'приказ', ffReport: 'рапорт', ffAttached: n => `Из папки прикреплено файлов: ${n}`,
  ffHint: 'Проверьте, кто есть кто: роль, служба и дата получения. Файлы прикрепятся после сохранения, на диске ничего не перемещается.',
  ffClear: 'Убрать список', ffNoSvc: n => `Без службы: ${n} — выберите службу или «К рапорту»`,
});
Object.assign(I18N.uk, {
  ffPick: 'З папки', ffReading: n => `Читаю файли папки…${n ? ' ' + n : ''}`, ffHead: (d, n) => `📁 ${d} · файлів: ${n}`,
  ffRoles: { report: 'Рапорт', order: 'Наказ', sheet: 'Відомість', extra: 'До рапорту', skip: 'Не прикріплювати' },
  ffSvcAsk: 'служба?', ffEmpty: 'У папці немає файлів', ffFound: x => `З папки: ${x}`, ffNothing: 'У папці не знайшлося ні рапорту, ні відомостей',
  ffSheets: n => `відомостей: ${n}`, ffOrder: 'наказ', ffReport: 'рапорт', ffAttached: n => `З папки прикріплено файлів: ${n}`,
  ffHint: 'Перевірте, хто є хто: роль, служба і дата отримання. Файли прикріпляться після збереження, на диску нічого не переміщується.',
  ffClear: 'Прибрати список', ffNoSvc: n => `Без служби: ${n} — виберіть службу або «До рапорту»`,
});
Object.assign(I18N.en, {
  ffPick: 'From folder', ffReading: n => `Reading the folder…${n ? ' ' + n : ''}`, ffHead: (d, n) => `📁 ${d} · files: ${n}`,
  ffRoles: { report: 'Report', order: 'Order', sheet: 'Sheet', extra: 'To report', skip: 'Do not attach' },
  ffSvcAsk: 'service?', ffEmpty: 'The folder has no files', ffFound: x => `From the folder: ${x}`, ffNothing: 'No report or sheets found in the folder',
  ffSheets: n => `sheets: ${n}`, ffOrder: 'order', ffReport: 'report', ffAttached: n => `Files attached from the folder: ${n}`,
  ffHint: 'Check who is who: role, service and date received. Files are attached after saving; nothing is moved on disk.',
  ffClear: 'Remove the list', ffNoSvc: n => `No service: ${n}. Pick a service or "To report"`,
});
// подсказка в поле: теперь можно бросить и папку
I18N.ru.pfHint = 'или перетащите сюда PDF, Word, скан или папку рапорта';
I18N.uk.pfHint = 'або перетягніть сюди PDF, Word, скан чи папку рапорту';
I18N.en.pfHint = 'or drop a PDF, Word file, scan or the report folder here';

/* ---------- разбор ---------- */
const ffStem = n => String(n || '').replace(/\.[^.\\/]{1,6}$/, '');
const ffExt = n => (String(n || '').match(/\.([^.\\/]{1,6})$/) || [, ''])[1].toLowerCase();
const FF_STOP = new Set(['відомість', 'відомості', 'відомостей', 'ведомость', 'ведомости', 'ведомостей', 'рапорт', 'рапорту', 'рапорта', 'наказ', 'наказу',
  'приказ', 'приказа', 'про', 'на', 'за', 'від', 'от', 'для', 'року', 'рік', 'год', 'копія', 'копия', 'скан', 'scan', 'img', 'та', 'по', 'до', 'із', 'из',
  'списання', 'списание', 'додаток', 'приложение', 'новий', 'новый', 'final', 'docx', 'xlsx', 'pdf']);
const ffTok = s => (String(s || '').toLowerCase().match(/\p{L}[\p{L}'’ʼ]*/gu) || []).filter(w => w.length >= 2 && !FF_STOP.has(w));
const ffIsOrder = s => /(^|[^\p{L}])(наказ|приказ)/iu.test(s);
const ffIsSheet = s => /(відоміст|ведомост|відомост)/iu.test(s);
const ffIsReport = s => /(^|[^\p{L}])рапорт/iu.test(s);

/** Первая дата в строке (дд.мм.гг или дд.мм.гггг), не позже чем через 3 дня от сегодня. */
function ffDate(s) {
  const max = addDays(auToday(), 3);
  for (const m of String(s || '').matchAll(/(?<!\d)(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4}|\d{2})(?!\d)/g)) {
    let y = +m[3]; if (y < 100) y += 2000;
    const mo = +m[2], d = +m[1];
    if (y < 2000 || mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    const v = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (v <= max) return v;
  }
  return null;
}

/** Все известные службы и чему учат прежние рапорты: слово из имени файла ведомости → служба. */
function ffKnowledge() {
  const names = new Map();   // нижний регистр → как пишется
  const learn = new Map();   // слово → Map(служба → сколько раз)
  const add = n => { if (n && n.trim()) names.set(n.trim().toLowerCase(), n.trim()); };
  (S.service_names || []).forEach(add);
  for (const r of S.reports || []) for (const s of r.services || []) {
    add(s.name);
    for (const f of s.files || []) for (const w of ffTok(ffStem(f.name))) {
      if (!learn.has(w)) learn.set(w, new Map());
      const m = learn.get(w); m.set(s.name, (m.get(s.name) || 0) + 1);
    }
  }
  return { names, learn };
}

/** Служба для короткой записи из названия папки: «Мед» → «МЕДИЧНА», «ІС» → «ІС». */
function ffSvcByShort(item, K) {
  const s = item.trim(); if (!s) return null;
  const low = s.toLowerCase();
  if (K.names.has(low)) return K.names.get(low);
  const pre = [...K.names.keys()].filter(n => low.length >= 2 && n.startsWith(low));
  if (pre.length === 1) return K.names.get(pre[0]);
  const l = K.learn.get(low);
  if (l) return [...l.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return s.toUpperCase();
}

/** Служба для файла ведомости: название службы целиком, начало названия, слово из прежних файлов этой службы. */
function ffSvcFor(str, pool, K) {
  const score = new Map(), add = (n, v) => score.set(n, (score.get(n) || 0) + v);
  for (const n of pool) if (wordIn(str, n)) add(n, 10);
  for (const w of ffTok(str)) {
    if (w.length >= 3) for (const n of pool) if (n.toLowerCase().startsWith(w)) add(n, 4);
    const l = K.learn.get(w);
    if (l) for (const [n, c] of l) if (pool.includes(n)) add(n, Math.min(c, 3));
  }
  const best = [...score.entries()].sort((a, b) => b[1] - a[1]);
  return best.length && (best.length === 1 || best[0][1] > best[1][1]) ? best[0][0] : null;
}

/** План: что заполнить в форме и что куда прикрепить. */
function ffPlan(res) {
  const K = ffKnowledge(), files = res.files || [];
  const folderDate = ffDate(res.name);
  const listed = ((res.name.match(/\(([^)]*)\)/) || [])[1] || '').split(/[,;+]/).map(x => ffSvcByShort(x, K)).filter(Boolean);
  const head = f => (f.text || '').slice(0, 400);
  const rows = files.map(f => {
    const stem = ffStem(f.name);
    const role = ffIsOrder(stem) ? 'order' : ffIsSheet(stem) || /^\s*(відомість|ведомость)/iu.test(head(f)) ? 'sheet' : ffIsReport(stem) ? 'report' : 'extra';
    return { path: f.path, name: f.name, mtime: f.mtime, text: f.text || '', how: f.how, stem, role, svc: '', date: '' };
  });
  // рапорт — один: имя начинается с «Рапорт», Word/PDF, текст начинается со слова «РАПОРТ»
  const rs = rows.filter(r => r.role === 'report' || /^\s*рапорт/iu.test(head(r)))
    .map(r => ({ r, sc: (/^рапорт/iu.test(r.stem) ? 3 : 0) + (['docx', 'doc', 'pdf', 'odt', 'rtf'].includes(ffExt(r.name)) ? 2 : 0) + (/^\s*рапорт/iu.test(head(r)) ? 2 : 0) }))
    .sort((a, b) => b.sc - a.sc);
  rows.forEach(r => { if (r.role === 'report') r.role = 'extra'; });
  const main = rs[0]?.r; if (main && main.role !== 'order') main.role = 'report';
  let orderSeen = false;
  rows.forEach(r => { if (r.role === 'order') { if (orderSeen) r.role = 'extra'; orderSeen = true; } });

  const x = main ? prefillParse(main.text, main.name) : { services: [], tags: [] };
  // дата в имени рапорта и в названии папки надёжнее, чем первая дата в тексте (там бывают даты печати, бланков)
  const sent = (main && ffDate(main.stem)) || folderDate || x.date || null;
  const today = auToday();
  // дата получения: из имени файла, из текста, по дате изменения файла (если она близко к отправке), иначе — дата отправки
  const near = v => v && (!sent || (v >= sent && v <= addDays(sent, 90))) && v <= today;
  const dateFor = r => {
    const inName = ffDate(r.stem);
    if (inName && (!sent || inName >= sent) && inName <= today) return inName;
    for (const m of r.text.slice(0, 3000).matchAll(/(?<!\d)\d{1,2}[.\-/]\d{1,2}[.\-/](?:\d{4}|\d{2})(?!\d)/g)) { const v = ffDate(m[0]); if (near(v)) return v; }
    if (near(r.mtime)) return r.mtime;
    return sent || today;
  };
  // службы рапорта: из названия папки и текста рапорта; ведомости ищем сначала среди них
  const svcs = [...new Set([...listed, ...(x.services || [])])];
  const all = [...new Set([...svcs, ...K.names.values()])];
  for (const r of rows) {
    if (r.role === 'order') r.date = dateFor(r);
    if (r.role !== 'sheet') continue;
    r.svc = ffSvcFor(r.stem, svcs, K) || ffSvcFor(r.stem, all, K) || ffSvcFor(r.text.slice(0, 3000), svcs, K) || '';
    r.date = dateFor(r);
    if (r.svc && !svcs.some(s => s.toLowerCase() === r.svc.toLowerCase())) svcs.push(r.svc);
  }
  return { dir: res.dir, name: res.name, rows, x, sent, svcs };
}

/* ---------- окно нового рапорта ---------- */
async function ffScan(path) {
  const bar = $('#pfBar'), hint = $('#pfHint');
  bar?.classList.add('busy'); if (hint) hint.textContent = t('ffReading', '');
  let res;
  try { res = await auInv('scan_report_folder', { path: path || null, ocr: S.settings.ocr !== '0' }); }
  catch (e) { toast(t('error') + ': ' + esc(e?.message || e), 'bad'); if (hint) hint.textContent = t('pfHint'); return; }
  finally { bar?.classList.remove('busy'); }
  if (res?.notdir) return 'notdir';
  if (!res) { if (hint) hint.textContent = t('pfHint'); return; }
  if (!res.files?.length) { if (hint) hint.textContent = t('pfHint'); return toast(t('ffEmpty'), 'bad'); }
  const plan = ffPlan(res), f = $('#editForm'), got = [];
  if (plan.x.number) { f.number.value = plan.x.number; got.push(t('pfNum')); }
  if (plan.sent) { f.sent_date.value = plan.sent; got.push(t('pfDate')); }
  if (plan.x.title && !f.title.value.trim()) { f.title.value = plan.x.title; got.push(t('pfTopic')); }
  if (plan.svcs.length) { addServiceNames(plan.svcs.join('\n')); got.push(t('pfSvc', plan.svcs.length)); }
  if (plan.x.tags?.length) {
    const cur = formTags(), add = plan.x.tags.filter(g => !cur.some(c => c.toLowerCase() === g.toLowerCase()));
    if (add.length) { f.tags.value = [...cur, ...add].join(', '); f.tags.dispatchEvent(new Event('input', { bubbles: true })); got.push(t('pfTags', add.length)); }
  }
  const nSheets = plan.rows.filter(r => r.role === 'sheet').length;
  if (plan.rows.some(r => r.role === 'report')) got.push(t('ffReport'));
  if (plan.rows.some(r => r.role === 'order')) got.push(t('ffOrder'));
  if (nSheets) got.push(t('ffSheets', nSheets));
  ui.prefill = null; ui.ff = plan;
  if (hint) hint.innerHTML = `${esc(t('ffHead', plan.name, plan.rows.length))} <button type="button" class="pf-x" data-ff-clear title="${esc(t('ffClear'))}">✕</button>`;
  ffRender();
  toast(got.length ? esc(t('ffFound', got.join(', '))) : t('ffNothing'), got.length ? 'good' : '');
}

const FF_ICON = { report: '📄', order: '⚖️', sheet: '📊', extra: '📎', skip: '⏸' };
function ffRender() {
  let box = $('#ffBox');
  const plan = ui.ff;
  if (!plan) { box?.remove(); return; }
  if (!box) { $('#pfBar').insertAdjacentHTML('afterend', '<div class="ff-box" id="ffBox"></div>'); box = $('#ffBox'); }
  const roles = t('ffRoles'), names = editServices.map(s => s.name);
  const opt = (v, l, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(l)}</option>`;
  const noSvc = plan.rows.filter(r => r.role === 'sheet' && !names.some(n => n.toLowerCase() === (r.svc || '').toLowerCase())).length;
  box.innerHTML = `<p class="muted small ff-note">${esc(t('ffHint'))}</p>${plan.rows.map((r, i) => {
    const svcOk = names.some(n => n.toLowerCase() === (r.svc || '').toLowerCase());
    return `<div class="ff-row ff-${r.role}${r.role === 'sheet' && !svcOk ? ' ff-ask' : ''}" data-ff="${i}">
      <span class="ff-name" title="${esc(r.path)}">${FF_ICON[r.role]} ${esc(r.name)}${r.how === 'ocr' ? ` <small class="muted">${esc(t('pfOcr'))}</small>` : ''}</span>
      <select data-ff-role>${Object.keys(roles).map(k => opt(k, roles[k], r.role === k)).join('')}</select>
      ${r.role === 'sheet' ? `<select data-ff-svc>${svcOk ? '' : opt('', t('ffSvcAsk'), true)}${names.map(n => opt(n, n, n.toLowerCase() === (r.svc || '').toLowerCase())).join('')}</select>` : '<span></span>'}
      ${r.role === 'sheet' || r.role === 'order' ? `<input type="date" data-ff-date value="${esc(r.date || auToday())}">` : '<span></span>'}</div>`;
  }).join('')}${noSvc ? `<p class="small ff-warn">${esc(t('ffNoSvc', noSvc))}</p>` : ''}`;
}
document.addEventListener('change', e => {
  const row = e.target.closest('[data-ff]'); if (!row || !ui.ff) return;
  const r = ui.ff.rows[+row.dataset.ff];
  if (e.target.matches('[data-ff-role]')) {
    // приказ один: новый приказ — прежний к рапорту; рапорт тоже один
    if (['order', 'report'].includes(e.target.value)) ui.ff.rows.forEach(o => { if (o !== r && o.role === e.target.value) o.role = 'extra'; });
    r.role = e.target.value;
    if ((r.role === 'sheet' || r.role === 'order') && !r.date) r.date = auToday();
    ffRender();
  } else if (e.target.matches('[data-ff-svc]')) { r.svc = e.target.value; ffRender(); }
  else if (e.target.matches('[data-ff-date]')) r.date = e.target.value;
});
document.addEventListener('click', async e => {
  if (e.target.closest('[data-ff-pick]')) return ffScan(null);
  if (e.target.closest('[data-ff-clear]')) { ui.ff = null; ffRender(); $('#pfHint').textContent = t('pfHint'); }
});

/** После сохранения нового рапорта: прикрепить файлы по ролям, поставить даты ведомостей и приказа. */
async function ffApply(rid, plan, state) {
  let st = state, n = 0;
  const take = r => { if (r?.state) st = r.state; else if (r?.reports) st = r; };
  const by = role => plan.rows.filter(r => r.role === role);
  const toReport = [...by('report'), ...by('extra')].map(r => r.path);
  if (toReport.length) { take(await api.attach_paths('report', rid, toReport)); n += toReport.length; }
  for (const r of by('order')) {
    take(await api.attach_paths('order', rid, [r.path])); n++;
    if (r.date) take(await api.set_order_date(rid, r.date));
  }
  for (const r of by('sheet')) {
    const rep = (st?.reports || []).find(x => x.id === rid);
    const s = rep?.services.find(x => x.name.toLowerCase() === (r.svc || '').toLowerCase());
    if (!s) { take(await api.attach_paths('report', rid, [r.path])); n++; continue; }
    take(await api.attach_paths('service', s.id, [r.path])); n++;
    if (r.date) take(await api.set_received(s.id, r.date));
  }
  if (n) toast(esc(t('ffAttached', n)), 'good');
  return st;
}
{
  const _openEd = openEditor;
  openEditor = function (r, date) {
    _openEd(r, date);
    ui.ff = null; $('#ffBox')?.remove();
    const bar = $('#pfBar');
    if (bar && !$('[data-ff-pick]', bar)) $('[data-pf-pick]', bar).insertAdjacentHTML('afterend', '<button type="button" class="btn sm" data-ff-pick>📁 <span></span></button>');
    const b = bar && $('[data-ff-pick] span', bar); if (b) b.textContent = t('ffPick');
  };
  // перетащили папку — разбираем папку, файл — как раньше
  const _pf = prefillFromPaths;
  prefillFromPaths = async function (paths) {
    const p = paths?.[0]; if (!p) return;
    if (await ffScan(p) === 'notdir') return _pf(paths);
  };
  const _rc = renderChips;
  renderChips = function () { _rc(); if (ui.ff && $('#ffBox')) ffRender(); };
  const _call = call;
  call = async function (name, ...args) {
    const res = await _call(name, ...args);
    if (name === 'save_report' && ui.ff && !args[0]?.id && res?.id) {
      const plan = ui.ff; ui.ff = null;
      try { const st = await ffApply(res.id, plan, res.state); if (st) res.state = st; }
      catch (e) { toast(t('error') + ': ' + esc(e?.message || e), 'bad'); }
    }
    return res;
  };
}

/* ---------- размер окна рапорта: тянется за правый нижний угол и запоминается ---------- */
{
  const KEY = 'rk-editor-size', form = () => $('#editForm');
  const _open = openEditor;
  openEditor = function (r, date) {
    _open(r, date);
    const f = form(); if (!f) return;
    let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { }
    f.style.width = v?.w ? Math.min(v.w, innerWidth - 56) + 'px' : '';
    f.style.height = v?.h ? Math.min(v.h, innerHeight - 56) + 'px' : '';
  };
  let ro = null;
  const watch = () => {
    const f = form(); if (!f || ro) return;
    let first = true;
    ro = new ResizeObserver(() => {
      if (first) { first = false; return; }
      // сохраняем только размер, выставленный рукой (тогда в style есть width/height)
      if (!f.style.width && !f.style.height) return;
      const b = f.getBoundingClientRect();
      if (b.width && b.height && !$('#editOverlay').classList.contains('hidden')) localStorage.setItem(KEY, JSON.stringify({ w: Math.round(b.width), h: Math.round(b.height) }));
    });
    ro.observe(f);
  };
  document.addEventListener('DOMContentLoaded', watch); if (document.readyState !== 'loading') watch();
  // двойной щелчок по заголовку — вернуть обычный размер
  document.addEventListener('dblclick', e => {
    if (!e.target.closest('#editTitle')) return;
    const f = form(); f.style.width = f.style.height = ''; localStorage.removeItem(KEY);
  });
}
