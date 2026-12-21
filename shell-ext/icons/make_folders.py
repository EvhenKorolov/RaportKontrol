"""Цветные «стеклянные» папки для папок по типам в Проводнике (в духе FileOS).

Цвет и знак — как у меток на файлах: рапорт синий, ведомость зелёная, приказ золотой, пакет фиолетовый;
службы — бирюзовые, месяцы — оранжевые, общая папка «Рапорт-Контроль» — индиго.
Запуск: python make_folders.py (нужен Pillow). Готовые fld-*.ico лежат рядом и встраиваются в программу.
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

KINDS = {
    'report': (61, 123, 232),
    'sheet': (38, 166, 116),
    'order': (206, 156, 30),
    'package': (132, 105, 222),
    'service': (22, 150, 170),
    'month': (232, 118, 48),
    'root': (88, 86, 214),
}
SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
K = 4


def mix(c, t, k):
    return tuple(round(a + (b - a) * k) for a, b in zip(c, t))


def glyph(d, kind, cx, cy, r, w):
    white = (255, 255, 255, 240)
    if kind == 'report':
        for dy, k in ((-0.42, 0.9), (0, 0.9), (0.42, 0.55)):
            y = cy + dy * r
            d.line([(cx - 0.5 * r, y), (cx - 0.5 * r + k * r, y)], fill=white, width=w)
    elif kind == 'sheet':
        d.line([(cx - 0.5 * r, cy + 0.02 * r), (cx - 0.13 * r, cy + 0.4 * r), (cx + 0.55 * r, cy - 0.38 * r)], fill=white, width=w, joint='curve')
    elif kind == 'order':
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            rr = 0.66 * r if i % 2 == 0 else 0.29 * r
            pts.append((cx + rr * math.cos(a), cy + 0.06 * r + rr * math.sin(a)))
        d.polygon(pts, fill=white)
    elif kind == 'package':
        d.rectangle([cx - 0.5 * r, cy - 0.2 * r, cx + 0.5 * r, cy + 0.48 * r], outline=white, width=w)
        d.line([(cx - 0.58 * r, cy - 0.38 * r), (cx + 0.58 * r, cy - 0.38 * r)], fill=white, width=w)
        d.line([(cx - 0.16 * r, cy + 0.06 * r), (cx + 0.16 * r, cy + 0.06 * r)], fill=white, width=w)
    elif kind == 'service':  # щит
        pts = [(cx, cy - 0.6 * r), (cx + 0.5 * r, cy - 0.4 * r), (cx + 0.45 * r, cy + 0.15 * r), (cx, cy + 0.62 * r), (cx - 0.45 * r, cy + 0.15 * r), (cx - 0.5 * r, cy - 0.4 * r)]
        d.line(pts + [pts[0]], fill=white, width=w, joint='curve')
    elif kind == 'month':  # календарь
        d.rounded_rectangle([cx - 0.55 * r, cy - 0.42 * r, cx + 0.55 * r, cy + 0.55 * r], radius=0.12 * r, outline=white, width=w)
        d.line([(cx - 0.55 * r, cy - 0.12 * r), (cx + 0.55 * r, cy - 0.12 * r)], fill=white, width=w)
        for x in (-0.28, 0.28):
            d.line([(cx + x * r, cy - 0.62 * r), (cx + x * r, cy - 0.3 * r)], fill=white, width=w)
    else:  # стопка документов
        for i, dy in enumerate((-0.38, -0.08, 0.22)):
            d.rounded_rectangle([cx - 0.5 * r + i * 0.0, cy + dy * r, cx + 0.5 * r, cy + (dy + 0.3) * r], radius=0.08 * r, outline=white, width=max(1, w * 3 // 4))


def frame(kind, s):
    S = s * K
    c = KINDS[kind]
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    m = S * 0.04
    top, bottom = S * 0.16, S * 0.9
    rad = S * 0.08
    # тень
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([m + S * 0.02, top + S * 0.2, S - m, bottom + S * 0.04], radius=rad, fill=(0, 0, 0, 70))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(S * 0.025)))
    d = ImageDraw.Draw(im)
    # задняя стенка с ушком
    back = mix(c, (0, 0, 0), 0.22)
    d.rounded_rectangle([m, top, S * 0.44, top + S * 0.2], radius=rad, fill=back + (255,))
    d.rounded_rectangle([m, top + S * 0.08, S - m, bottom], radius=rad, fill=back + (255,))
    # листы внутри
    if s >= 24:
        d.rounded_rectangle([S * 0.13, top + S * 0.12, S * 0.87, bottom - S * 0.1], radius=rad * 0.6, fill=(245, 247, 252, 255))
        d.rounded_rectangle([S * 0.17, top + S * 0.07, S * 0.83, bottom - S * 0.2], radius=rad * 0.6, fill=(226, 231, 242, 255))
    # передняя «стеклянная» стенка: градиент сверху вниз, полупрозрачная
    front = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ft = top + S * 0.27
    grad = Image.new('RGBA', (1, S))
    for y in range(S):
        k = min(1, max(0, (y - ft) / (bottom - ft)))
        col = mix(mix(c, (255, 255, 255), 0.28), c, k)
        grad.putpixel((0, y), col + (232,))
    grad = grad.resize((S, S))
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([m, ft, S - m, bottom], radius=rad, fill=255)
    front.paste(grad, (0, 0), mask)
    im.alpha_composite(front)
    d = ImageDraw.Draw(im)
    # блик по верхнему краю передней стенки
    d.rounded_rectangle([m, ft, S - m, bottom], radius=rad, outline=(255, 255, 255, 110), width=max(1, round(S * 0.012)))
    # знак типа
    if s >= 20:
        r = (bottom - ft) * 0.36
        glyph(d, kind, S / 2, (ft + bottom) / 2 + S * 0.01, r, max(K, round(r * 0.16)))
    return im.resize((s, s), Image.LANCZOS)


here = Path(__file__).parent
sheet = Image.new('RGBA', (len(KINDS) * 140, 140), (32, 33, 40, 255))
for i, kind in enumerate(KINDS):
    imgs = [frame(kind, s) for s in SIZES]
    imgs[-1].save(here / f'fld-{kind}.ico', format='ICO', sizes=[(s, s) for s in SIZES], append_images=imgs[:-1])
    sheet.alpha_composite(imgs[-2].resize((128, 128)), (i * 140 + 6, 6))
    print(kind, (here / f'fld-{kind}.ico').stat().st_size)
import sys
if len(sys.argv) > 1:
    sheet.save(sys.argv[1])
