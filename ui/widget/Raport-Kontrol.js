// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: clipboard-check;
// Рапорт-Контроль — віджет для iPhone. Файли поруч (RaportKontrol.json, емблема і фон)
// оновлює програма на комп'ютері; цей скрипт вона теж перезаписує, тому правити його не варто.

const fm = FileManager.iCloud();
const dir = fm.documentsDirectory();
async function file(name, kind) {
  const p = fm.joinPath(dir, name);
  if (!fm.fileExists(p)) return null;
  try {
    if (!fm.isFileDownloaded(p)) await fm.downloadFileFromiCloud(p);
    return kind === 'img' ? fm.readImage(p) : fm.readString(p);
  } catch (e) { return null; }
}

// iCloud для Windows иногда кладёт свежую сводку под именем «RaportKontrol 12.json» или
// «RaportKontrol(1).json» — берём самую новую из всех, а не только RaportKontrol.json
const DATA_RE = /^RaportKontrol(?: \d+|\(\d+\))?\.json$/;
let d = null;
try {
  const names = fm.listContents(dir).filter(n => DATA_RE.test(n))
    .map(n => ({ n, t: +(fm.modificationDate(fm.joinPath(dir, n)) || 0) }))
    .sort((a, b) => b.t - a.t).slice(0, 3);
  for (const { n } of names) {
    let x = null;
    try { x = JSON.parse(await file(n)); } catch (e) { x = null; }
    if (x && (!d || String(x.at || '') > String(d.at || ''))) d = x;
  }
} catch (e) { d = null; }
const fam = config.widgetFamily || 'large';
const lock = fam.startsWith('accessory');

// ---------- кольори теми програми ----------
const th = (d && d.theme) || {};
const light = !!th.light;
const C = (hex, a) => new Color(hex || '#888888', a === undefined ? 1 : a);
const ACC = C(th.accent || '#5b8def'), DONE = C(th.done || '#3fb98a'), LATE = C(th.late || '#e0697a');
const WARN = C(th.warn || '#d9a83c'), SENT = C(th.sent || '#6b9cf0'), ORD = C(th.order || '#c9a54a');
const TXT = C(th.text || (light ? '#1b2130' : '#e6e9f2'));
const MUT = C(th.text || (light ? '#1b2130' : '#e6e9f2'), light ? 0.58 : 0.6);
const GLASS = light ? C('#ffffff', 0.55) : C('#ffffff', 0.075);
const EDGE = light ? C('#000000', 0.07) : C('#ffffff', 0.13);
const S = (d && d.str) || {};
// приказы за сегодня показываем, только если они были
const ORDN = (d && d.today && d.today.ord) || 0;

// ---------- будівельні блоки ----------
function text(stack, s, size, color, weight, opts) {
  const t = stack.addText(String(s));
  const w = weight || 'regular';
  t.font = w === 'num' ? Font.boldRoundedSystemFont(size)
    : w === 'bold' ? Font.boldSystemFont(size)
    : w === 'semi' ? Font.semiboldSystemFont(size)
    : w === 'medium' ? Font.mediumSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = (opts && opts.lines) || 1;
  t.minimumScaleFactor = (opts && opts.scale) || 0.7;
  return t;
}
// скляна плитка, як картки в програмі
function glass(parent, radius, pad) {
  const s = parent.addStack();
  s.backgroundColor = GLASS;
  s.borderColor = EDGE;
  s.borderWidth = 1;
  s.cornerRadius = radius || 12;
  const p = pad === undefined ? 7 : pad;
  s.setPadding(p, p + 2, p, p + 2);
  return s;
}
// плитка з числом: кольорова крапка, число, підпис
function tile(row, value, label, color, big) {
  const g = glass(row, big ? 14 : 12, big ? 8 : 6);
  const col = g.addStack();
  col.layoutVertically();
  const top = col.addStack();
  top.centerAlignContent();
  text(top, value, big ? 26 : 20, value ? color : MUT, 'num');
  top.addSpacer();
  if (big) {
    const dot = top.addStack();
    dot.size = new Size(8, 8);
    dot.cornerRadius = 4;
    dot.backgroundColor = value ? color : C(th.text || '#888888', 0.25);
  }
  const lb = col.addStack();
  text(lb, label, big ? 10 : 9, MUT, 'medium', { lines: 1, scale: 0.6 });
  lb.addSpacer();
  return g;
}
function pill(stack, s, color, size) {
  const p = stack.addStack();
  p.backgroundColor = new Color(color.hex, light ? 0.16 : 0.22);
  p.cornerRadius = 6;
  p.setPadding(1, 5, 1, 5);
  text(p, s, size || 10, color, 'semi');
  return p;
}
function section(w, title, color) {
  const h = w.addStack();
  h.centerAlignContent();
  const bar = h.addStack();
  bar.size = new Size(3, 10);
  bar.cornerRadius = 1.5;
  bar.backgroundColor = color;
  h.addSpacer(5);
  text(h, title.toUpperCase(), 9, MUT, 'semi');
  h.addSpacer();
  w.addSpacer(4);
}
function header(w, emblem, compact) {
  const h = w.addStack();
  h.centerAlignContent();
  if (emblem) {
    const im = h.addImage(emblem);
    im.imageSize = compact ? new Size(20, 23) : new Size(24, 28);
    h.addSpacer(7);
  }
  const col = h.addStack();
  col.layoutVertically();
  text(col, compact ? (S.wsToday || 'Сьогодні') : 'Рапорт-Контроль', compact ? 13 : 14, TXT, 'bold');
  const sub = compact ? d.todayLabel : [d.unit, d.todayLabel].filter(Boolean).join(' · ');
  if (sub) text(col, sub, 9, MUT, 'medium');
  h.addSpacer();
  if (!compact) {
    const old = Date.now() - new Date(d.at).getTime() > 2 * 3600 * 1000;
    const df = new DateFormatter();
    df.dateFormat = old ? 'dd.MM HH:mm' : 'HH:mm';
    const g = glass(h, 8, 3);
    text(g, '⟳ ' + df.string(new Date(d.at)), 9, old ? WARN : MUT, 'medium');
  }
}
function recvRow(w, x, small) {
  const r = w.addStack();
  r.centerAlignContent();
  pill(r, x.date, DONE, small ? 9 : 10);
  r.addSpacer(6);
  text(r, x.svc, small ? 11 : 12, TXT, 'semi');
  r.addSpacer(5);
  text(r, x.rep, small ? 10 : 11, MUT, 'regular', { scale: 0.6 });
  r.addSpacer();
  if (x.days !== null && x.days !== undefined) text(r, x.days + ' ' + (S.wsDays || 'дн.'), 10, x.ok ? DONE : LATE, 'semi');
}
function lateRow(w, g) {
  const r = w.addStack();
  r.centerAlignContent();
  const dot = r.addStack();
  dot.size = new Size(6, 6);
  dot.cornerRadius = 3;
  dot.backgroundColor = LATE;
  r.addSpacer(6);
  text(r, g.n, 12, TXT, 'semi');
  r.addSpacer();
  text(r, g.c + '', 12, LATE, 'num');
  r.addSpacer(4);
  pill(r, '+' + g.d + ' ' + (S.wsDays || 'дн.'), LATE, 9);
}

// ---------- віджет ----------
const w = new ListWidget();
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

if (!d) {
  if (lock) text(w, '—', 14, Color.white(), 'bold');
  else {
    w.backgroundGradient = (() => { const g = new LinearGradient(); g.colors = [C('#0e1424'), C('#0a0e1a')]; g.locations = [0, 1]; return g; })();
    text(w, 'Рапорт-Контроль', 14, C('#e6e9f2'), 'bold');
    w.addSpacer(6);
    text(w, S.wsNoData || 'Немає даних — відкрийте «Рапорт-Контроль» на комп’ютері', 12, C('#e6e9f2', 0.6), 'regular', { lines: 4 });
  }
} else if (fam === 'accessoryCircular') {
  // екран блокування: просрочено в кружку
  w.addAccessoryWidgetBackground = true;
  w.addSpacer();
  const t1 = text(w, d.n.late, 20, Color.white(), 'num'); t1.centerAlignText();
  const t2 = text(w, '⚠', 9, Color.white(), 'regular'); t2.centerAlignText();
  w.addSpacer();
} else if (fam === 'accessoryInline') {
  text(w, '📄 ' + d.today.sent + '  ✓ ' + d.today.got + (ORDN ? '  ⚖ ' + ORDN : '') + '  ⚠ ' + d.n.late, 12, Color.white(), 'regular');
} else if (fam === 'accessoryRectangular') {
  text(w, (S.wsToday || 'Сьогодні') + ': 📄 ' + d.today.sent + ' · ✓ ' + d.today.got + (ORDN ? ' · ⚖ ' + ORDN : ''), 12, Color.white(), 'semi');
  text(w, '⚠ ' + S.wsLate + ': ' + d.n.late, 12, Color.white(), 'regular');
  text(w, '⏳ ' + S.wsSoon + ': ' + d.n.soon, 12, Color.white(), 'regular');
} else {
  // фон — той самий, що в програмі (градієнт і кольорові плями теми), поверх — скляні плитки
  const bg = await file('rk-bg-' + (fam === 'small' ? 'small' : fam === 'medium' ? 'medium' : 'large') + '.jpg', 'img');
  if (bg) w.backgroundImage = bg;
  else { const g = new LinearGradient(); g.colors = [C(th.bgTop || '#0e1424'), C(th.bgBottom || '#0a0e1a')]; g.locations = [0, 1]; w.backgroundGradient = g; }
  const emblem = await file('rk-emblem.png', 'img');

  if (fam === 'small') {
    w.setPadding(12, 12, 12, 12);
    header(w, emblem, true);
    w.addSpacer(8);
    const r1 = w.addStack(); r1.spacing = 6;
    tile(r1, d.today.sent, S.wsSentS, SENT);
    tile(r1, d.today.got, S.wsRecvS, DONE);
    w.addSpacer(6);
    const r2 = w.addStack(); r2.spacing = 6;
    tile(r2, d.n.late, S.wsLate, LATE);
    if (ORDN) tile(r2, ORDN, S.wsOrdS, ORD); else tile(r2, d.n.soon, S.wsSoonS, WARN);
    w.addSpacer();
  } else if (fam === 'medium') {
    w.setPadding(12, 14, 12, 14);
    header(w, emblem, false);
    w.addSpacer(8);
    const r = w.addStack(); r.spacing = 6;
    tile(r, d.today.sent, S.wsSentS, SENT);
    tile(r, d.today.got, S.wsRecvS, DONE);
    if (ORDN) tile(r, ORDN, S.wsOrdS, ORD);
    tile(r, d.n.late, S.wsLate, LATE);
    tile(r, d.n.soon, S.wsSoonS, WARN);
    w.addSpacer(8);
    if (d.recv.length) for (const x of d.recv.slice(0, 2)) { recvRow(w, x, true); w.addSpacer(3); }
    else text(w, S.wsNoRecv, 11, MUT, 'regular');
    w.addSpacer();
  } else {
    w.setPadding(14, 14, 12, 14);
    header(w, emblem, false);
    w.addSpacer(10);
    section(w, S.wsToday || 'Сьогодні', ACC);
    const r1 = w.addStack(); r1.spacing = 8;
    tile(r1, d.today.sent, ORDN ? S.wsSentS : S.wsSent, SENT, true);
    tile(r1, d.today.got, ORDN ? S.wsRecvS : S.wsRecv, DONE, true);
    if (ORDN) tile(r1, ORDN, S.wsOrdS, ORD, true);
    w.addSpacer(6);
    const r2 = w.addStack(); r2.spacing = 6;
    tile(r2, d.n.late, S.wsLate, LATE);
    tile(r2, d.n.soon, S.wsSoonS, WARN);
    tile(r2, d.n.wait, S.wsWait, ACC);
    tile(r2, d.n.noOrd, S.wsNoOrd, ORD);
    w.addSpacer(10);
    section(w, S.wsRecvList || 'Отримані відомості', DONE);
    const rl = glass(w, 12, 6); rl.layoutVertically();
    if (d.recv.length) d.recv.slice(0, d.lateSvc.length ? 4 : 6).forEach((x, i) => { if (i) rl.addSpacer(3); recvRow(rl, x, false); });
    else text(rl, S.wsNoRecv, 11, MUT, 'regular');
    if (d.lateSvc.length) {
      w.addSpacer(8);
      section(w, S.wsLateSvc, LATE);
      const ll = glass(w, 12, 6); ll.layoutVertically();
      d.lateSvc.slice(0, 2).forEach((g, i) => { if (i) ll.addSpacer(3); lateRow(ll, g); });
    }
    w.addSpacer();
  }
}

if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w);
else await w.presentLarge();
Script.complete();
