/* ================= Фоновые рисунки особых тем (ДШВ, Україна) =================
   Рисуются векторно (SVG) на всё окно: preserveAspectRatio="xMidYMid slice" — картинка
   заполняет окно любой формы. Цвета приходят из темы (artC), поэтому один рисунок служит
   и тёмной, и светлой версии. */

const ART_W = 1600, ART_H = 1000;
const svgWrap = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART_W} ${ART_H}" preserveAspectRatio="xMidYMid slice">${body}</svg>`;

/** ДШВ: как на эмблеме — два золотых топора и серебряные крылья, распахнутые на всё окно. */
function artDshv(c) {
  // правое крыло: «завиток» у топоров и семь перьев веером вверх-вправо, верхние длиннее
  let feathers = '';
  for (let i = 6; i >= 0; i--) {                 // нижние рисуем первыми — верхние ложатся поверх
    const a = -40 + i * 10, L = 640 - i * 62, w = 44 - i * 2.5;
    const y0 = -70 + i * 30, x0 = 120 + i * 6;
    feathers += `<path transform="translate(${x0} ${y0}) rotate(${a})" d="M0 ${-w} C${L * .45} ${-w * 1.25} ${L * .85} ${-w * .7} ${L} ${-w * .15} C${L * .8} ${w * .45} ${L * .45} ${w} 0 ${w} Q-14 0 0 ${-w}Z" fill="${c.wing}" stroke="${c.edge}" stroke-width="2.5"/>`;
  }
  const arc = 'M150 -110 A120 120 0 0 0 150 130';
  const curl = `<path d="${arc}" fill="none" stroke="${c.wing}" stroke-width="34" stroke-linecap="round"/><path d="${arc}" fill="none" stroke="${c.edge}" stroke-width="2.5"/>`;
  const wing = curl + feathers;
  // топоры: древки рядом, лезвия смотрят наружу
  const axe = `<g fill="${c.axe}" stroke="${c.axeEdge}" stroke-width="2">
    <rect x="770" y="150" width="24" height="760" rx="6"/><rect x="806" y="150" width="24" height="760" rx="6"/>
    <path d="M770 160 L690 140 Q655 205 690 270 L770 250 Z"/>
    <path d="M830 160 L910 140 Q945 205 910 270 L830 250 Z"/>
    <rect x="752" y="140" width="96" height="26" rx="5"/></g>`;
  // цвета непрозрачные, прозрачность — у всей группы: перья не темнеют там, где ложатся друг на друга
  return svgWrap(`<g opacity="${c.op}"><g transform="translate(800 470)">${wing}</g><g transform="translate(800 470) scale(-1 1)">${wing}</g>${axe}</g>`);
}

/** Прапор: синяя и жёлтая волны через всё окно. */
function artFlag(c) {
  const wave = (y, amp, ph) => {
    let d = `M0 ${y}`;
    for (let x = 40; x <= ART_W; x += 40) d += ` L${x} ${(y + Math.sin(x / 260 + ph) * amp).toFixed(1)}`;
    return d;
  };
  return svgWrap(`<path d="${wave(500, 60, 0)} L${ART_W} 0 L0 0Z" fill="${c.blue}"/>
    <path d="${wave(500, 60, 0)} L${ART_W} ${ART_H} L0 ${ART_H}Z" fill="${c.yellow}"/>
    <path d="${wave(300, 40, .6)}" fill="none" stroke="${c.line}" stroke-width="2"/>
    <path d="${wave(720, 46, .4)}" fill="none" stroke="${c.line}" stroke-width="2"/>`);
}

/** Поле: синее небо над жёлтым полем и колосья вдоль нижнего края. */
function artField(c) {
  let ears = '';
  let seed = 7;                                  // псевдослучайно, но одинаково при каждом запуске
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 34; i++) {
    const x = 20 + i * 47 + rnd() * 20, h = 150 + rnd() * 170, tilt = (rnd() - .5) * 16;
    let grains = '';
    for (let k = 0; k < 7; k++) {
      const y = -h + 12 + k * 15;
      grains += `<ellipse cx="-7" cy="${y}" rx="5.5" ry="11" transform="rotate(-24 -7 ${y})"/><ellipse cx="7" cy="${y + 7}" rx="5.5" ry="11" transform="rotate(24 7 ${y + 7})"/>`;
    }
    ears += `<g transform="translate(${x.toFixed(0)} ${ART_H}) rotate(${tilt.toFixed(1)})"><path d="M0 0 L0 ${-h + 10}" stroke="${c.wheat}" stroke-width="3" fill="none"/><g fill="${c.wheat}">${grains}</g></g>`;
  }
  return svgWrap(`<defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky}"/><stop offset="1" stop-color="${c.sky}" stop-opacity="0"/></linearGradient>
      <linearGradient id="fld" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.gold}" stop-opacity="0"/><stop offset="1" stop-color="${c.gold}"/></linearGradient></defs>
    <rect width="${ART_W}" height="560" fill="url(#sky)"/>
    <rect y="520" width="${ART_W}" height="480" fill="url(#fld)"/>${ears}`);
}

/** Вишиванка: полоса орнамента крестиком вдоль нижнего края (сверху мешала бы заголовку и поиску). */
function artVyshyvanka(c) {
  // мотив 13×13: восьмиконечная звезда (1 — основной цвет, 2 — второй)
  const M = [
    '0000002000000',
    '0000021200000',
    '0000211120000',
    '0002111112000',
    '2021110111202',
    '1211101011121',
    '2111010101112',
    '1211101011121',
    '2021110111202',
    '0002111112000',
    '0000211120000',
    '0000021200000',
    '0000002000000'];
  const px = 9;
  let cells = '';
  M.forEach((row, y) => [...row].forEach((v, x) => {
    if (v !== '0') cells += `<rect x="${x * px}" y="${y * px}" width="${px - 1}" height="${px - 1}" fill="${v === '1' ? c.red : c.black}"/>`;
  }));
  const tile = M.length * px + 18;
  const zig = `<path d="M0 ${tile - 6} ${Array.from({ length: 14 }, (_, i) => `L${i * 9 + 4.5} ${tile - (i % 2 ? 6 : 12)}`).join(' ')}" stroke="${c.black}" stroke-width="2" fill="none"/>`;
  const band = y => `<rect y="${y}" width="${ART_W}" height="${tile + 10}" fill="url(#vy)"/>`;
  return svgWrap(`<defs><pattern id="vy" width="${tile}" height="${tile + 10}" patternUnits="userSpaceOnUse">
      <g transform="translate(9 5)">${cells}</g>${zig}</pattern></defs>
    ${band(ART_H - tile - 10)}<rect y="${ART_H - tile - 22}" width="${ART_W}" height="3" fill="${c.red}"/>`);
}

const ART = { dshv: artDshv, flag: artFlag, field: artField, vyshyvanka: artVyshyvanka };
/** Готовый url(...) для CSS. */
function artUrl(theme) {
  const f = theme && ART[theme.art];
  // одинарные кавычки: строка вставляется и в атрибут style="..." карточки темы
  return f ? `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(f(theme.artC)).replace(/'/g, '%27')}')` : '';
}
