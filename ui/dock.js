/* ================= Нижнее меню и переключатель темы =================
   Меню: видны цветные значки разделов, активный раскрывается в капсулу с названием и живым числом.
   Переключатель: солнце рассыпается на пиксели и собирается луной, бегунок можно тянуть. */
Object.assign(I18N.ru, {
  dkTodo: n => n ? `${n} ${pluralRu(n, 'дело', 'дела', 'дел')}` : 'всё сделано', dkToday: n => `${n} сегодня`, dkMonth: n => `${n} за месяц`, dkDates: n => `${n} ${pluralRu(n, 'дата', 'даты', 'дат')}`,
  dkLate: n => `${n} ${pluralRu(n, 'просрочен', 'просрочены', 'просрочено')}`, dkOpen: n => `${n} в работе`, dkAll: 'всё выполнено', dkOnTime: n => `${n}% в срок`, dkNoData: 'нет данных', dkBackup: d => `копия ${d}`, dkNoBackup: 'без копии' });
Object.assign(I18N.uk, {
  dkTodo: n => n ? `${n} ${pluralRu(n, 'справа', 'справи', 'справ')}` : 'усе зроблено', dkToday: n => `${n} сьогодні`, dkMonth: n => `${n} за місяць`, dkDates: n => `${n} ${pluralRu(n, 'дата', 'дати', 'дат')}`,
  dkLate: n => `${n} ${pluralRu(n, 'прострочений', 'прострочені', 'прострочено')}`, dkOpen: n => `${n} в роботі`, dkAll: 'усе виконано', dkOnTime: n => `${n}% вчасно`, dkNoData: 'немає даних', dkBackup: d => `копія ${d}`, dkNoBackup: 'без копії' });
Object.assign(I18N.en, {
  dkTodo: n => n ? `${n} to do` : 'all done', dkToday: n => `${n} today`, dkMonth: n => `${n} this month`, dkDates: n => `${n} ${plEn(n, 'date', 'dates')}`,
  dkLate: n => `${n} overdue`, dkOpen: n => `${n} in progress`, dkAll: 'all completed', dkOnTime: n => `${n}% on time`, dkNoData: 'no data', dkBackup: d => `backup ${d}`, dkNoBackup: 'no backup' });

const px2 = { hash: n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }, mix: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), rgb: (c, a = 1) => `rgba(${c.map(Math.round)},${a})` };

/* ================= Меню: подписи и числа ================= */
/** Число под названием раздела: что там происходит прямо сейчас. */
function dockInfo(view) {
  const list = S.reports || [];
  if (view === 'home') return t('dkTodo', todoItems(homeData()).length);
  if (view === 'calendar') {
    const n = list.filter(r => r.sent_date === S.today).length;
    return n ? t('dkToday', n) : t('dkMonth', list.filter(r => r.sent_date.slice(0, 7) === S.today.slice(0, 7)).length);
  }
  if (view === 'doccal') { const n = new Set(list.map(docDate).filter(Boolean)).size; return n ? t('dkDates', n) : t('dkNoData'); }
  if (view === 'reports') {
    const late = list.filter(r => !r.complete && r.overdue).length, open = list.filter(r => !r.complete).length;
    return !list.length ? t('dkNoData') : late ? t('dkLate', late) : open ? t('dkOpen', open) : t('dkAll');
  }
  if (view === 'analytics') {
    const all = list.flatMap(r => r.services), ok = all.filter(s => s.days != null && !(svcNorm(s) && s.days > svcNorm(s))).length;
    return all.length ? t('dkOnTime', Math.round(ok / all.length * 100)) : t('dkNoData');
  }
  const last = S.settings.backup_dir && S.settings.backup_last;
  return last ? t('dkBackup', ru(last.slice(0, 10)).slice(0, 5)) : t('dkNoBackup');
}
{
  const dock = $('#dock');
  $$('.nav-btn', dock).forEach(b => {
    const tx = document.createElement('span'); tx.className = 'nt';
    tx.append($('.lbl', b), Object.assign(document.createElement('small'), { className: 'nsub' })); b.append(tx);
  });
  const _paint = paintDock;
  paintDock = () => {
    _paint();
    $$('.nav-btn', dock).forEach(b => {
      const s = dockInfo(b.dataset.view), el = $('.nsub', b); if (el.textContent !== s) el.textContent = s;
      b.dataset.tipText = `${$('.lbl', b).textContent} · ${s}`;
    });
  };
  const _go = go;
  go = view => { _go(view); DFX.start(); };
}

/* ================= Меню: движение вокруг активного раздела =================
   Рисуется только пока панель видна и окно активно; при «уменьшить движение» — неподвижно. */
const DFX = {
  pad: 34, c: null, raf: 0, view: '', at: 0, last: 0,
  col: { home: [255, 138, 70], calendar: [52, 206, 158], doccal: [196, 120, 246], reports: [96, 156, 255], analytics: [240, 184, 60], settings: [140, 164, 200] },
  calm: matchMedia('(prefers-reduced-motion: reduce)'),
  on() { const d = $('#dock'); return !document.hidden && document.hasFocus() && !d.classList.contains('min') && $('#detailOverlay').classList.contains('hidden') && $('#dashOverlay').classList.contains('hidden'); },
  start() { if (!this.raf) this.raf = requestAnimationFrame(ms => this.frame(ms)); },
  frame(ms) {
    this.raf = 0;
    const dock = $('#dock'), b = $('.nav-btn.active', dock); if (!b) return;
    if (this.view !== b.dataset.view) { this.view = b.dataset.view; this.at = ms; }
    const still = this.calm.matches, live = this.on();
    if (ms - this.last >= 32 || !live || still) { this.last = ms; this.draw(dock, b, still ? 3 : ms / 1000, still ? 1 : Math.min(1, (ms - this.at) / 450)); }
    if (live && !still) this.start();
  },
  draw(dock, b, tm, p) {
    const m = this.pad, k = Math.max(1, devicePixelRatio), W = dock.offsetWidth + m * 2, H = dock.offsetHeight + m * 2, c = this.c.getContext('2d');
    if (this.c.width !== Math.round(W * k) || this.c.height !== Math.round(H * k)) { this.c.width = Math.round(W * k); this.c.height = Math.round(H * k); this.c.style.width = W + 'px'; this.c.style.height = H + 'px'; }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    const r = { x: b.offsetLeft + m, y: b.offsetTop + m, w: b.offsetWidth, h: b.offsetHeight, r: b.offsetHeight / 2 }, col = this.col[this.view];
    c.save();
    if (this.view !== 'reports') { c.beginPath(); c.rect(0, 0, W, H); c.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, r.r); c.clip('evenodd'); }
    if (!document.body.classList.contains('light') && this.view !== 'reports') c.globalCompositeOperation = 'lighter';
    c.globalAlpha = .9; this[this.view](c, r, tm, col, p * .5); c.restore();
  },
  ring(c, b, d) { c.beginPath(); c.roundRect(b.x - d, b.y - d, b.w + d * 2, b.h + d * 2, b.r + d); c.stroke(); },
  /** Главная — огоньки, календарь — ветер, календарь рапортов — лепестки, рапорты — листы, отчёты — лучи, настройки — орбита. */
  home(c, b, tm, col, p) {
    const { hash, mix, rgb } = px2;
    for (let i = 0; i < 44; i++) {
      const l = (tm * (.35 + hash(i) * .4) + hash(i + 7)) % 1, x = b.x + b.w * (.06 + .88 * hash(i + 3)) + Math.sin(tm * 3 + i) * 4 * l, e = Math.abs((x - b.x) / b.w - .5) * 2;
      const y = b.y + b.h * .3 * e ** 4 + 3 - l * 50 * p * (1 - e * .4), s = 8 * (1 - l) * p * (.5 + hash(i + 5));
      c.fillStyle = rgb(mix([255, 214, 110], col, l), .55 * (1 - l)); c.beginPath(); c.ellipse(x, y, s * .75, s * 1.5, 0, 0, 7); c.fill();
    }
  },
  calendar(c, b, tm, col, p) {
    c.lineWidth = 1.5; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { c.strokeStyle = px2.rgb(col, .75 - i * .2); c.setLineDash([60 + i * 22, 70 + i * 14]); c.lineDashOffset = (i % 2 ? 1 : -1) * tm * (30 + i * 9); this.ring(c, b, (5 + i * 6) * p); }
    c.setLineDash([]);
  },
  doccal(c, b, tm, col, p) {
    const { hash, mix, rgb } = px2;
    for (let i = 0; i < 18; i++) {
      const l = (tm * .16 + hash(i)) % 1, a = hash(i + 4) * 6.283, d = l * 40 * p;
      c.save(); c.translate(b.x + b.w / 2 + Math.cos(a) * (b.w / 2 + d), b.y + b.h / 2 + Math.sin(a) * (b.h / 2 + d) + l * l * 6); c.rotate(a + tm * .8 + i);
      c.fillStyle = rgb(mix([255, 170, 226], col, hash(i + 2)), Math.sin(l * Math.PI) * .9); c.beginPath(); c.moveTo(-4.5, 0); c.quadraticCurveTo(0, -4.5, 4.5, 0); c.quadraticCurveTo(0, 4.5, -4.5, 0); c.fill(); c.restore();
    }
  },
  reports(c, b, tm, col, p) {
    const { mix, rgb } = px2, n = 9;
    for (let i = 0; i < n; i++) {
      const l = (tm * .17 + i / n) % 1, s = i % 2 ? 1 : -1;
      c.save(); c.translate(b.x + b.w * (.12 + .76 * px2.hash(i + 2)) + s * Math.sin(l * 3.1) * 8, b.y + 2 - l * 44 * p); c.rotate(s * (l * 1.4 - .3)); c.globalAlpha = Math.sin(l * Math.PI) * .95;
      c.fillStyle = rgb(mix([255, 255, 255], col, .25)); c.fillRect(-3.5, -4.5, 7, 9); c.fillStyle = rgb(col); c.fillRect(-2, -2.5, 4, 1); c.fillRect(-2, -.2, 4, 1); c.fillRect(-2, 2, 2.5, 1); c.restore();
    }
  },
  analytics(c, b, tm, col, p) {
    const { hash, rgb } = px2, n = 30, P = 2 * (b.w - b.h) + Math.PI * b.h, half = b.w - b.h;
    c.lineCap = 'round'; c.lineWidth = 2;
    for (let i = 0; i < n; i++) {   // лучи идут от края капсулы наружу
      let d = ((i + tm * .25) % n) / n * P, x, y, nx = 0, ny = -1; const R = b.h / 2;
      if (d < half) { x = b.x + R + d; y = b.y; }
      else if ((d -= half) < Math.PI * R) { const a = -Math.PI / 2 + d / R; nx = Math.cos(a); ny = Math.sin(a); x = b.x + b.w - R + nx * R; y = b.y + R + ny * R; }
      else if ((d -= Math.PI * R) < half) { x = b.x + b.w - R - d; y = b.y + b.h; ny = 1; }
      else { const a = Math.PI / 2 + (d - half) / R; nx = Math.cos(a); ny = Math.sin(a); x = b.x + R + nx * R; y = b.y + R + ny * R; }
      const len = (7 + 13 * Math.abs(Math.sin(tm * .9 + hash(i) * 6))) * p, g = c.createLinearGradient(x, y, x + nx * len, y + ny * len);
      g.addColorStop(0, rgb(col, .9)); g.addColorStop(1, rgb(col, 0)); c.strokeStyle = g; c.beginPath(); c.moveTo(x + nx, y + ny); c.lineTo(x + nx * len, y + ny * len); c.stroke();
    }
  },
  settings(c, b, tm, col, p) {
    const d = 7 * p, P = 2 * (b.w - b.h) + Math.PI * (b.h + d * 2);
    c.lineWidth = 1; c.strokeStyle = px2.rgb(col, .45); this.ring(c, b, d);
    c.lineWidth = 3.4; c.lineCap = 'round'; c.strokeStyle = px2.rgb(px2.mix(col, [255, 255, 255], document.body.classList.contains('light') ? 0 : .35)); c.setLineDash([.1, P / 7 - .1]); c.lineDashOffset = -tm * 14; this.ring(c, b, d); c.setLineDash([]);
  },
};
{
  const dock = $('#dock');
  DFX.c = document.createElement('canvas'); DFX.c.className = 'dock-fx'; DFX.c.setAttribute('aria-hidden', 'true'); dock.prepend(DFX.c);
  const wake = () => DFX.start();
  addEventListener('focus', wake); document.addEventListener('visibilitychange', wake);
  new ResizeObserver(wake).observe(dock);
  const mo = new MutationObserver(wake);   // вернулись из карточки, сменили тему, развернули панель
  for (const el of [dock, document.body, $('#detailOverlay'), $('#dashOverlay')]) mo.observe(el, { attributes: true, attributeFilter: ['class'] });
}

/* ================= Переключатель светлая / тёмная ================= */
const MSW = { w: 70, h: 36, t: null, to: 0, raf: 0, last: 0, moon: [], sun: [] };
for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
  const d = Math.hypot(x, y);
  if (d <= 5.6 && Math.hypot(x - 2.8, y + 2) > 4.7) MSW.moon.push([x, y]);
  if (d <= 3.1 || ((x === 0 || y === 0) && d >= 4.6 && d <= 6) || (Math.abs(x) === Math.abs(y) && Math.abs(x) === 4)) MSW.sun.push([x, y]);
}
MSW.moon.push([4, -5], [5, -4], [3, -4], [4, -3], [4, -4]);   // звёздочка рядом с луной
/** t: 0 — солнце (светлая тема), 1 — луна (тёмная). */
function mswDraw() {
  const cv = $('#modeSw canvas'), { w, h } = MSW, { hash, mix, rgb } = px2, k = Math.max(2, devicePixelRatio);
  if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  const c = cv.getContext('2d'), t = MSW.t, e = t * t * (3 - 2 * t), r = h * .3, gp = 2.5, kw = h - gp * 2 + 1, kh = h - gp * 2, kx = gp + (w - gp * 2 - kw) * e, kc = kx + kw / 2, ky = h / 2;
  const col = mix([255, 170, 60], [110, 215, 255], e), box = (x, y, W, H, R) => { c.beginPath(); c.roundRect(x, y, W, H, R); };
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.save(); box(0, 0, w, h, r); c.clip();
  let g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, rgb(mix([190, 197, 213], [8, 9, 14], e))); g.addColorStop(1, rgb(mix([222, 227, 238], [24, 26, 37], e))); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.shadowColor = rgb(col, .95); c.shadowBlur = h * .34 * k; c.shadowOffsetY = h * .06 * k; box(kx, gp, kw, kh, r * .84); c.fillStyle = rgb(col); c.fill(); c.shadowColor = 'transparent';
  g = c.createLinearGradient(0, gp, 0, h); g.addColorStop(0, rgb(mix([255, 255, 255], [112, 118, 142], e))); g.addColorStop(1, rgb(mix([226, 231, 242], [56, 60, 80], e))); c.fillStyle = g; box(kx, gp, kw, kh, r * .84); c.fill();
  g = c.createConicGradient(Math.PI * (.5 - e * 2) - 1.3, kc, ky); g.addColorStop(0, rgb(col, 0)); g.addColorStop(.2, rgb(col)); g.addColorStop(.42, rgb(col, 0)); g.addColorStop(1, rgb(col, 0)); c.strokeStyle = g; c.lineWidth = 1.5; box(kx + .8, gp + .8, kw - 1.6, kh - 1.6, r * .8); c.stroke();
  const s = h * .05, burst = Math.sin(Math.PI * t); c.fillStyle = rgb(mix([226, 124, 8], [248, 242, 222], e));
  for (let i = 0, n = Math.max(MSW.moon.length, MSW.sun.length); i < n; i++) {
    const a = MSW.sun[i % MSW.sun.length], b = MSW.moon[i % MSW.moon.length], q = hash(i) * 6.283 + t * 5, f = burst * h * (.1 + .2 * hash(i + 9));
    c.fillRect(kc + (a[0] + (b[0] - a[0]) * e) * s + Math.cos(q) * f - s * .46, ky + (a[1] + (b[1] - a[1]) * e) * s + Math.sin(q) * f - s * .46, s * .92, s * .92);
  }
  c.restore();
}
function mswTo(v) {
  MSW.to = v;
  if (MSW.t == null || DFX.calm.matches) { MSW.t = v; return mswDraw(); }
  if (MSW.raf || MSW.t === v) return;
  MSW.last = performance.now();
  const step = ms => {
    const d = MSW.to - MSW.t; MSW.t += Math.sign(d) * Math.min(Math.abs(d), Math.max(0, Math.min(50, ms - MSW.last)) / 700); MSW.last = ms;
    mswDraw(); MSW.raf = MSW.t === MSW.to ? 0 : requestAnimationFrame(step);
  };
  MSW.raf = requestAnimationFrame(step);
}
{
  const sw = $('#modeSw'); sw.innerHTML = '<canvas aria-hidden="true"></canvas>';
  const _sync = syncModeSw;
  syncModeSw = () => { _sync(); mswTo(document.body.classList.contains('light') ? 0 : 1); };
  let x0 = null, t0 = 0, moved = false;
  sw.addEventListener('pointerdown', e => { if (e.button) return; x0 = e.clientX; t0 = MSW.t; moved = false; sw.setPointerCapture(e.pointerId); });
  sw.addEventListener('pointermove', e => {
    if (x0 == null) return; const d = e.clientX - x0;
    if (!moved && Math.abs(d) < 4) return;
    moved = true; cancelAnimationFrame(MSW.raf); MSW.raf = 0; MSW.t = Math.max(0, Math.min(1, t0 + d / (MSW.w - MSW.h))); mswDraw();
  });
  const end = e => {
    if (x0 == null) return; x0 = null; if (!moved) return;
    const dark = MSW.t > .5, now = !document.body.classList.contains('light');
    if (e.type === 'pointerup' && dark !== now) toggleMode(); else mswTo(now ? 1 : 0);
  };
  sw.addEventListener('pointerup', end); sw.addEventListener('pointercancel', end);
  sw.addEventListener('click', e => { if (moved) { moved = false; e.stopImmediatePropagation(); } }, true);   // тянули, а не щёлкали
  addEventListener('resize', () => { if (MSW.t != null) mswDraw(); });   // другой монитор — другая плотность точек
}
