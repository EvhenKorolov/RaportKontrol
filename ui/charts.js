'use strict';
/* Небольшие графики на SVG/CSS без внешних библиотек (программа работает без интернета).
   Все графики «прорисовываются» анимацией при появлении. */

const CH = {
  colors: { done: 'var(--done)', dateonly: 'var(--sent)', waiting: 'rgba(var(--ink-rgb),.22)', late: 'var(--late)' },
  dayMs: 864e5,
  parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); },
  diff(a, b) { return Math.round((CH.parse(b) - CH.parse(a)) / CH.dayMs); },
  addDays(s, n) { const d = CH.parse(s); d.setDate(d.getDate() + n); return d; },
  short(d) { return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; },
};

/** Статус службы для графиков. */
function svcStatus(s) {
  if (s.done) return 'done';
  if (s.received_date) return 'dateonly';
  return s.overdue ? 'late' : 'waiting';
}

/** Кольцевая диаграмма. segs: [{value, color, label}]; вместо value можно дать list — рапорты или пары {r, s}:
    тогда щелчок по доле открывает их список (controls.js). */
function donutChart(segs, center, sub) {
  segs = segs.map((x, i) => ({ ...x, i, value: x.list ? x.list.length : x.value, ids: (x.list || []).map(y => y.r ? `${y.r.id}:${y.s.id}` : y.id).join(',') }));
  const r = 62, c = 2 * Math.PI * r, total = segs.reduce((a, s) => a + s.value, 0) || 1;
  let off = 0, i = 0;
  const arcs = segs.filter(s => s.value > 0).map(s => {
    const len = Math.max(0, (s.value / total) * c - (segs.filter(x => x.value).length > 1 ? 3 : 0));
    const el = `<circle class="donut-seg${s.ids ? ' go' : ''}" data-i="${s.i}" cx="80" cy="80" r="${r}" stroke="${s.color}"
      style="--len:${len.toFixed(1)};--c:${c.toFixed(1)};animation-delay:${i++ * 120}ms"
      stroke-dasharray="${len.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"></circle>`;
    off += (s.value / total) * c;
    return el;
  }).join('');
  return `<div class="donut-box"><div class="donut">
    <svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="${r}" class="donut-track"></circle><g transform="rotate(-90 80 80)">${arcs}</g></svg>
    <div class="donut-center"><b data-count="${center}" data-suffix="%">0%</b><span>${sub}</span></div>
  </div>
  <div class="donut-legend">${segs.map(s => {
    const tag = s.ids ? 'button type="button"' : 'div';
    return `<${tag} data-i="${s.i}" data-name="${esc(s.label)}"${s.ids ? ` data-list="${s.ids}" data-color="${s.color}" title="${esc(t('dnOpen'))}"` : ''}><i style="background:${s.color}"></i>${s.label}<b>${s.value}</b></${tag.split(' ')[0]}>`;
  }).join('')}</div></div>`;
}

/** Диаграмма хода выполнения: полоса от отправки до получения по каждой службе. */
function timelineChart(r, norm, today) {
  const svcs = r.services;
  if (!svcs.length) return '';
  const L = 120, W = 420, rowH = 30, top = 32;
  const lastRecv = [...svcs.map(s => s.received_date), r.order_date].filter(Boolean).sort().pop();
  let span = Math.max(CH.diff(r.sent_date, today), lastRecv ? CH.diff(r.sent_date, lastRecv) : 0, norm || 0, 1) + 1;
  const sc = W / span;
  const n = svcs.length + 1;   // + строка наказа
  const H = top + n * rowH + 8;
  const step = Math.max(1, Math.ceil(span / 7));
  let axis = '';
  for (let d = 0; d <= span; d += step) {
    const x = L + d * sc;
    axis += `<line x1="${x}" y1="${top - 6}" x2="${x}" y2="${H}" class="tl-grid"/>
      <text x="${x}" y="${top - 12}" class="tl-tick" text-anchor="middle">${CH.short(CH.addDays(r.sent_date, d))}</text>`;
  }
  const rows = svcs.map((s, i) => {
    const y = top + i * rowH, st = svcStatus(s);
    const days = s.days ?? s.open_days ?? 0;
    const w = Math.max(4, days * sc);
    const fill = st === 'waiting' ? 'url(#tlStripes)' : st === 'late' && !s.received_date ? 'url(#tlStripesLate)' : CH.colors[st];
    return `<text x="${L - 12}" y="${y + rowH / 2 + 4}" class="tl-label" text-anchor="end">${esc(s.name.length > 16 ? s.name.slice(0, 15) + '…' : s.name)}</text>
      <rect x="${L}" y="${y + 8}" width="${w}" height="${rowH - 16}" rx="4" fill="${fill}" class="tl-bar" style="animation-delay:${150 + i * 90}ms"/>
      <text x="${L + w + 8}" y="${y + rowH / 2 + 4}" class="tl-val ${st}" style="animation-delay:${450 + i * 90}ms">${days} ${t('dShort')}${s.received_date ? '' : ' …'}</text>`;
  }).join('') + (() => {
    // Наказ: от отправки до даты наказа (или до сегодня, пока его нет)
    const i = svcs.length, y = top + i * rowH + 4;
    const has = r.has_order, d = Math.max(0, has && r.order_date ? CH.diff(r.sent_date, r.order_date) : CH.diff(r.sent_date, today));
    const w = Math.max(4, d * sc);
    return `<line x1="${L - 110}" y1="${y - 2}" x2="${L + W + 50}" y2="${y - 2}" class="tl-grid" style="stroke-dasharray:3 3"/>
      <text x="${L - 12}" y="${y + rowH / 2 + 4}" class="tl-label" text-anchor="end" style="fill:var(--order)">⚖ ${t('order')}</text>
      <rect x="${L}" y="${y + 8}" width="${w}" height="${rowH - 16}" rx="4" fill="${has ? 'var(--order)' : 'url(#tlStripesLate)'}" class="tl-bar" style="animation-delay:${150 + i * 90}ms"/>
      <text x="${L + w + 8}" y="${y + rowH / 2 + 4}" class="tl-val ${has ? 'done' : 'late'}" style="animation-delay:${450 + i * 90}ms">${has ? (r.order_date ? d + ' ' + t('dShort') : '✓') : t('orderNo')}</text>`;
  })();
  const todayX = L + CH.diff(r.sent_date, today) * sc;
  const normLine = norm ? `<line x1="${L + norm * sc}" y1="${top - 4}" x2="${L + norm * sc}" y2="${H}" class="tl-norm"/>
     <text x="${L + norm * sc + 4}" y="${H - 4}" class="tl-norm-t">${t('dashNorm')}</text>` : '';
  return `<svg class="timeline" viewBox="0 0 ${L + W + 60} ${H}" preserveAspectRatio="xMinYMin meet">
    <defs>
      <pattern id="tlStripes" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="rgba(var(--ink-rgb),.08)"/><rect width="3" height="8" fill="rgba(var(--ink-rgb),.22)"/></pattern>
      <pattern id="tlStripesLate" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="rgba(224,105,122,.18)"/><rect width="3" height="8" fill="rgba(224,105,122,.6)"/></pattern>
    </defs>
    ${axis}${normLine}
    <line x1="${todayX}" y1="${top - 4}" x2="${todayX}" y2="${H}" class="tl-today"/>
    <text x="${todayX + 4}" y="${top + 4}" class="tl-today-t">${t('dashToday')}</text>
    ${rows}
  </svg>`;
}

/** Горизонтальные полосы сроков по службам с отметкой норматива. */
function termBars(r, norm) {
  const vals = r.services.map(s => s.days ?? s.open_days ?? 0);
  const max = Math.max(norm || 0, ...vals, 1) * 1.1;
  return `<div class="tbars">${r.services.map((s, i) => {
    const v = vals[i], st = svcStatus(s);
    return `<div class="tbar-row"><span class="tbar-name" title="${esc(s.name)}">${esc(s.name)}</span>
      <div class="tbar-track">
        <i class="tbar ${st}" style="width:${(v / max * 100).toFixed(1)}%;animation-delay:${i * 70}ms"></i>
        ${norm ? `<em class="tbar-norm" style="left:${(norm / max * 100).toFixed(1)}%"></em>` : ''}
      </div>
      <b class="tbar-v">${v}</b></div>`;
  }).join('')}</div>`;
}

/** Анимированный счёт чисел от 0 до значения (data-count, data-suffix). */
function countUp(root = document) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const target = parseFloat(el.dataset.count);
    if (isNaN(target)) return;
    const dec = String(el.dataset.count).includes('.') ? 1 : 0, suf = el.dataset.suffix || '';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = target.toFixed(dec) + suf; return; }
    const t0 = performance.now(), dur = 700;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (target * e).toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/* ================= Графики вкладки «Отчёты» ================= */

/** Сроки по службам: полоса — средний срок, тонкая линия — от минимума до максимума, пунктир — норматив. */
function serviceTermsChart(summary, norm) {
  const list = summary.filter(g => g.total);
  if (!list.length) return `<div class="empty">${t('noData')}</div>`;
  const L = 130, W = 440, rowH = 30, top = 26;
  const vals = list.map(g => Math.max(g.got ? g.max : 0, g.wait ? g.waitMax || 0 : 0));
  const max = Math.max(norm || 0, ...vals, 1) * 1.08;
  const sc = W / max, H = top + list.length * rowH + 6;
  const step = Math.max(1, Math.ceil(max / 6));
  let axis = '';
  for (let d = 0; d <= max; d += step) axis += `<line x1="${L + d * sc}" y1="${top - 6}" x2="${L + d * sc}" y2="${H}" class="tl-grid"/>
    <text x="${L + d * sc}" y="${top - 12}" class="tl-tick" text-anchor="middle">${d}</text>`;
  const rows = list.map((g, i) => {
    const y = top + i * rowH, cy = y + rowH / 2;
    const avg = g.got ? g.sum / g.got : null;
    const late = avg != null && norm && avg > norm;
    const range = g.got && g.max > g.min ? `<line x1="${L + g.min * sc}" y1="${cy}" x2="${L + g.max * sc}" y2="${cy}" class="ch-range"/>
      <line x1="${L + g.min * sc}" y1="${cy - 5}" x2="${L + g.min * sc}" y2="${cy + 5}" class="ch-range"/><line x1="${L + g.max * sc}" y1="${cy - 5}" x2="${L + g.max * sc}" y2="${cy + 5}" class="ch-range"/>` : '';
    const bar = avg != null ? `<rect x="${L}" y="${y + 9}" width="${Math.max(3, avg * sc)}" height="${rowH - 18}" rx="4" fill="${late ? 'var(--late)' : 'var(--done)'}" class="tl-bar" style="animation-delay:${100 + i * 70}ms;opacity:.85"/>` : '';
    const wait = g.wait ? `<rect x="${L}" y="${y + rowH - 8}" width="${Math.max(3, (g.waitMax || 0) * sc)}" height="3" rx="1.5" fill="url(#tlStripes2)" class="tl-bar" style="animation-delay:${200 + i * 70}ms"/>` : '';
    const label = avg != null ? `${avg.toFixed(1)} ${t('dShort')}` : t('chNoRecv');
    return `<text x="${L - 12}" y="${cy + 4}" class="tl-label" text-anchor="end">${esc(g.name.length > 16 ? g.name.slice(0, 15) + '…' : g.name)}</text>
      ${bar}${range}${wait}
      <text x="${L + Math.max(avg != null ? avg : 0, g.got ? g.max : 0) * sc + 8}" y="${cy + 4}" class="tl-val ${late ? 'late' : avg != null ? 'done' : ''}" style="animation-delay:${400 + i * 70}ms">${label}</text>`;
  }).join('');
  const normLine = norm ? `<line x1="${L + norm * sc}" y1="${top - 4}" x2="${L + norm * sc}" y2="${H}" class="tl-norm"/>
    <text x="${L + norm * sc + 4}" y="${H - 2}" class="tl-norm-t">${t('dashNorm')} ${norm}</text>` : '';
  return `<svg class="timeline" viewBox="0 0 ${L + W + 70} ${H + 4}" preserveAspectRatio="xMinYMin meet">
    <defs><pattern id="tlStripes2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="rgba(var(--ink-rgb),.1)"/><rect width="2" height="6" fill="rgba(var(--ink-rgb),.35)"/></pattern></defs>
    ${axis}${normLine}${rows}</svg>
    <div class="ch-legend"><span><i style="background:var(--done)"></i>${t('chAvg')}</span><span><i class="ln"></i>${t('chRange')}</span>
      <span><i class="st"></i>${t('chWaitLeg')}</span><span><i style="background:var(--late)"></i>${t('chAvgLate')}</span></div>`;
}

/** По месяцам отправки: столбцы «запросов» и «получено», линия — средний срок. */
function monthlyChart(rows, norm, wide = 0) {   // wide — растянуть столбцы на эту ширину
  const by = {};
  for (const { r, s } of rows) {
    const m = r.sent_date.slice(0, 7);
    const g = (by[m] ||= { m, total: 0, got: 0, sum: 0, n: 0 });
    g.total++;
    if (s.done) g.got++;
    if (s.days != null) { g.sum += s.days; g.n++; }
  }
  const list = Object.values(by).sort((a, b) => a.m.localeCompare(b.m)).slice(-12);
  if (!list.length) return `<div class="empty">${t('noData')}</div>`;
  const L = 34, R = 40, top = 14, ch = 150, bottom = 34;
  const colW = wide ? Math.max(46, wide / list.length) : Math.min(90, Math.max(46, 640 / list.length));
  const W = list.length * colW, H = top + ch + bottom;
  const maxC = Math.max(...list.map(g => g.total), 1);
  const avgs = list.map(g => g.n ? g.sum / g.n : null);
  const maxD = Math.max(norm || 0, ...avgs.filter(v => v != null), 1) * 1.15;
  const yC = v => top + ch - v / maxC * ch, yD = v => top + ch - v / maxD * ch;
  let grid = '';
  for (let k = 0; k <= 4; k++) { const y = top + ch * k / 4; grid += `<line x1="${L}" y1="${y}" x2="${L + W}" y2="${y}" class="tl-grid"/>
    <text x="${L - 6}" y="${y + 4}" class="tl-tick" text-anchor="end">${Math.round(maxC * (4 - k) / 4)}</text>
    <text x="${L + W + 6}" y="${y + 4}" class="tl-tick" style="fill:var(--order)">${(maxD * (4 - k) / 4).toFixed(0)}</text>`; }
  const bw = Math.min(wide ? 26 : 18, colW / 3.2);
  const cols = list.map((g, i) => {
    const cx = L + i * colW + colW / 2;
    const [y, mo] = g.m.split('-');
    return `<rect x="${cx - bw - 2}" y="${yC(g.total)}" width="${bw}" height="${top + ch - yC(g.total)}" rx="3" fill="var(--sent)" opacity=".55" class="ch-col" style="animation-delay:${i * 60}ms"/>
      <rect x="${cx + 2}" y="${yC(g.got)}" width="${bw}" height="${top + ch - yC(g.got)}" rx="3" fill="var(--done)" class="ch-col" style="animation-delay:${80 + i * 60}ms"/>
      <text x="${cx}" y="${top + ch + 15}" class="tl-tick" text-anchor="middle">${t('months')[+mo - 1].slice(0, 3)}</text>
      <text x="${cx}" y="${top + ch + 28}" class="tl-tick" text-anchor="middle" style="opacity:.6">${y}</text>`;
  }).join('');
  const pts = avgs.map((v, i) => v == null ? null : [L + i * colW + colW / 2, yD(v)]);
  const path = pts.filter(Boolean).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const dots = pts.map((p, i) => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" class="ch-dot"/><text x="${p[0]}" y="${p[1] - 8}" class="ch-dot-t" text-anchor="middle">${avgs[i].toFixed(1)}</text>` : '').join('');
  const normLine = norm ? `<line x1="${L}" y1="${yD(norm)}" x2="${L + W}" y2="${yD(norm)}" class="tl-norm"/>` : '';
  return `<svg class="timeline" viewBox="0 0 ${L + W + R} ${H}" preserveAspectRatio="xMinYMin meet" style="max-height:260px">
    ${grid}${cols}${normLine}<path d="${path}" class="ch-line"/>${dots}</svg>
    <div class="ch-legend"><span><i style="background:var(--sent);opacity:.55"></i>${t('chRequests')}</span><span><i style="background:var(--done)"></i>${t('chReceived')}</span>
      <span><i style="background:var(--order)"></i>${t('chAvgDays')}</span>${norm ? `<span><i class="nm"></i>${t('dashNorm')} ${norm} ${t('dShort')}</span>` : ''}</div>`;
}
