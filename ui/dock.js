/* ================= Нижнее меню и переключатель темы =================
   Меню: вокруг линзы активного раздела идёт своё движение, у каждого раздела — своё.
   Переключатель: солнце рассыпается на пиксели и собирается луной, бегунок можно тянуть. */
const px2 = { hash: n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }, mix: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), rgb: (c, a = 1) => `rgba(${c.map(Math.round)},${a})` };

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
    const r = this.box(dock, b), col = this.col[this.view];
    c.save();
    if (this.view !== 'reports') { c.beginPath(); c.rect(0, 0, W, H); c.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, r.r); c.clip('evenodd'); }
    if (!document.body.classList.contains('light') && this.view !== 'reports') c.globalCompositeOperation = 'lighter';
    c.globalAlpha = .9; this[this.view](c, r, tm, col, p * .5); c.restore();
  },
  /** Где сейчас линза: рисунок едет вместе с ней, пока она скользит к новому разделу. */
  box(dock, b) {
    const l = $('.dock-lens', dock), m = this.pad, a = l.getBoundingClientRect(), o = dock.getBoundingClientRect(), k = o.width / dock.offsetWidth || 1;
    const q = a.width ? { x: (a.left - o.left) / k, y: (a.top - o.top) / k, w: a.width / k, h: a.height / k } : { x: b.offsetLeft - 6, y: b.offsetTop, w: b.offsetWidth + 12, h: b.offsetHeight };
    return { x: q.x + m, y: q.y + m, w: q.w, h: q.h, r: q.h / 2 };
  },
  ring(c, b, d) { c.beginPath(); c.roundRect(b.x - d, b.y - d, b.w + d * 2, b.h + d * 2, b.r + d); c.stroke(); },
  /** Точка на контуре линзы: k — доля пути (0…1), d — отступ наружу; n — направление от линзы. */
  edge(b, k, d) {
    const R = b.h / 2, half = Math.max(0, b.w - b.h), P = 2 * half + 2 * Math.PI * R; let s = (k % 1 + 1) % 1 * P, a, x, y;
    if (s < half) { a = -Math.PI / 2; x = b.x + R + s; y = b.y + R; }
    else if ((s -= half) < Math.PI * R) { a = -Math.PI / 2 + s / R; x = b.x + b.w - R; y = b.y + R; }
    else if ((s -= Math.PI * R) < half) { a = Math.PI / 2; x = b.x + b.w - R - s; y = b.y + R; }
    else { a = Math.PI / 2 + (s - half) / R; x = b.x + R; y = b.y + R; }
    return { x: x + Math.cos(a) * (R + d), y: y + Math.sin(a) * (R + d), a };
  },
  /** Главная — светлячки, календарь — ветер, календарь рапортов — дни отмечаются по кругу, рапорты — листы, отчёты — столбики, настройки — шестерёнки. */
  home(c, b, tm, col, p) {
    const { hash, mix, rgb } = px2;
    for (let i = 0; i < 13; i++) {
      const dir = i % 2 ? 1 : -1, at = s => this.edge(b, hash(i) + dir * s * (.018 + .022 * hash(i + 3)), (7 + 9 * hash(i + 6) + Math.sin(s * (.8 + hash(i + 2)) + i * 2) * 5) * p * 2);
      const on = Math.max(0, Math.sin(tm * (.9 + hash(i + 8) * .9) + i * 1.7)) ** .7 * (.3 + .7 * Math.abs(Math.sin(at(tm).a))), cl = mix([255, 226, 130], col, hash(i + 4) * .8);
      for (let n = 5; n > 0; n--) { const q = at(tm - n * .16); c.fillStyle = rgb(cl, on * .09 * (6 - n)); c.beginPath(); c.arc(q.x, q.y, 1.5 - n * .18, 0, 7); c.fill(); }
      const q = at(tm), g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 7); g.addColorStop(0, rgb(cl, on * .75)); g.addColorStop(1, rgb(cl, 0));
      c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, 7, 0, 7); c.fill(); c.fillStyle = rgb(mix(cl, document.body.classList.contains('light') ? col : [255, 255, 255], .6), on); c.beginPath(); c.arc(q.x, q.y, 1.7, 0, 7); c.fill();
    }
  },
  calendar(c, b, tm, col, p) {
    c.lineWidth = 1.5; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { c.strokeStyle = px2.rgb(col, .75 - i * .2); c.setLineDash([60 + i * 22, 70 + i * 14]); c.lineDashOffset = (i % 2 ? 1 : -1) * tm * (30 + i * 9); this.ring(c, b, (5 + i * 6) * p); }
    c.setLineDash([]);
  },
  doccal(c, b, tm, col, p) {
    const { rgb } = px2, n = Math.round((2 * (b.w - b.h) + Math.PI * (b.h + 18)) / 13), head = tm * 5 % (n + 9);
    c.lineWidth = 1.1; c.lineCap = c.lineJoin = 'round';
    for (let i = 0; i < n; i++) {   // клетки-дни вокруг линзы: волна заполняет их и ставит отметки
      const age = head - i, k = Math.max(0, Math.min(1, age / 1.2)), out = Math.max(0, Math.min(1, (head - n - 5) / 3)), f = k * (1 - out), hop = Math.sin(k * Math.PI), q = this.edge(b, i / n, 18 * p + hop * 3), s = (3.7 + hop * 1.4) * Math.min(1, p * 2);
      const side = Math.max(0, Math.min(1, (Math.abs(Math.sin(q.a)) - .55) / .3)); if (!side) continue;   // сбоку — подписи соседних разделов
      c.save(); c.globalAlpha *= side; c.translate(q.x, q.y); c.rotate(q.a + Math.PI / 2);
      c.strokeStyle = rgb(col, .4 + .5 * f); c.beginPath(); c.roundRect(-s, -s, s * 2, s * 2, 2); c.stroke();
      if (f) { c.fillStyle = rgb(col, .75 * f); c.fill(); c.globalCompositeOperation = 'source-over'; c.strokeStyle = `rgba(255,255,255,${f})`; c.beginPath(); c.moveTo(-s * .5, 0); c.lineTo(-s * .1, s * .42); c.lineTo(s * .55, -s * .42); c.stroke(); }
      c.restore();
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
    const { hash, mix, rgb } = px2, x0 = b.x + b.r * .75, w = b.w - b.r * 1.5, n = Math.max(5, Math.round(w / 9)), st = w / n, pts = [];
    for (let i = 0; i < n; i++) {   // столбики растут из-за линзы, по вершинам бежит точка
      const h = (9 + 19 * (.5 + .5 * Math.sin(tm * (.7 + hash(i) * .7) + i * 1.3)) * (.55 + .45 * i / (n - 1))) * p * 2, x = x0 + st * i + st / 2, dip = b.r - Math.sqrt(Math.max(0, b.r ** 2 - Math.max(0, b.x + b.r - x, x - (b.x + b.w - b.r)) ** 2)), y = b.y - h;
      const g = c.createLinearGradient(0, y, 0, b.y + dip); g.addColorStop(0, rgb(col, .95)); g.addColorStop(1, rgb(col, .3));
      c.fillStyle = g; c.beginPath(); c.roundRect(x - st * .31, y, st * .62, h + dip + 1, [2, 2, 0, 0]); c.fill(); pts.push([x, y - 4]);
    }
    c.strokeStyle = rgb(mix(col, document.body.classList.contains('light') ? [90, 60, 0] : [255, 255, 255], .45), .8); c.lineWidth = 1.3; c.lineJoin = 'round'; c.beginPath(); pts.forEach(q => c.lineTo(...q)); c.stroke();
    const k = (.5 - .5 * Math.cos(tm * .9)) * (n - 1), i = Math.min(n - 2, Math.floor(k)), a = pts[i], e = pts[i + 1], f = k - i;
    c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(a[0] + (e[0] - a[0]) * f, a[1] + (e[1] - a[1]) * f, 2.6, 0, 7); c.fill();
  },
  settings(c, b, tm, col, p) {
    const { mix, rgb } = px2, light = document.body.classList.contains('light');
    // шестерёнки выглядывают из-за линзы и крутят друг друга: скорость обратна числу зубьев
    const gear = (x, y, R, z, turn, al) => {
      c.save(); c.translate(x, y); c.rotate(turn); c.beginPath();
      for (let i = 0; i < z; i++) { const a = i / z * 6.2832, u = 6.2832 / z; for (const [k, r] of [[-.3, R - 2.6], [-.17, R], [.17, R], [.3, R - 2.6]]) c.lineTo(Math.cos(a + k * u) * r, Math.sin(a + k * u) * r); }
      c.closePath(); c.moveTo(R * .36, 0); c.arc(0, 0, R * .36, 0, 6.2832, true);
      c.fillStyle = rgb(mix(col, light ? [60, 80, 115] : [255, 255, 255], .18), al); c.fill('evenodd'); c.restore();
    };
    const up = 1 - p * 2, w = tm * .5, A = [b.x + b.w * .3, b.y - 1 + up * 16], R1 = 15, R2 = 10, an = -.42, d = R1 + R2 - 2.4;
    gear(A[0], A[1], R1, 12, w, .85);
    // вторая в зацеплении: её зуб попадает во впадину первой
    gear(A[0] + Math.cos(an) * d, A[1] + Math.sin(an) * d, R2, 8, an + Math.PI + Math.PI / 8 - (w - an) * 1.5, .7);
    gear(b.x + b.w - 5 - up * 10, b.y + b.h * .8, 11, 9, -w * 1.2, .6);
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
