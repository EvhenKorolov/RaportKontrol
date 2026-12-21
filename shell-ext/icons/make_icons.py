"""Метки Рапорт-Контроля для значков в Проводнике: кружок в левом нижнем углу.

Цвета — как в программе: рапорт синий, ведомость зелёная, приказ золотой, пакет фиолетовый.
Запуск: python make_icons.py (нужен Pillow). Готовые .ico лежат рядом и встраиваются в программу.
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

KINDS = {
    'report': (61, 123, 232),
    'sheet': (38, 166, 116),
    'order': (206, 156, 30),
    'package': (132, 105, 222),
}
SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
K = 8  # рисуем крупнее и уменьшаем — края гладкие


def glyph(d, kind, cx, cy, r, w):
    white = (255, 255, 255, 255)
    if kind == 'report':  # строки документа
        for dy, k in ((-0.42, 0.9), (0, 0.9), (0.42, 0.55)):
            y = cy + dy * r
            d.line([(cx - 0.5 * r, y), (cx - 0.5 * r + k * r, y)], fill=white, width=w)
    elif kind == 'sheet':  # галочка
        d.line([(cx - 0.5 * r, cy + 0.02 * r), (cx - 0.13 * r, cy + 0.4 * r), (cx + 0.55 * r, cy - 0.38 * r)], fill=white, width=w, joint='curve')
    elif kind == 'order':  # звезда-печать
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            rr = 0.62 * r if i % 2 == 0 else 0.27 * r
            pts.append((cx + rr * math.cos(a), cy + 0.06 * r + rr * math.sin(a)))
        d.polygon(pts, fill=white)
    else:  # коробка пакета
        d.rectangle([cx - 0.5 * r, cy - 0.2 * r, cx + 0.5 * r, cy + 0.48 * r], outline=white, width=w)
        d.line([(cx - 0.58 * r, cy - 0.38 * r), (cx + 0.58 * r, cy - 0.38 * r)], fill=white, width=w)
        d.line([(cx - 0.16 * r, cy + 0.06 * r), (cx + 0.16 * r, cy + 0.06 * r)], fill=white, width=w)


def frame(kind, s):
    S = s * K
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    dia = max(9, round(s * 0.56)) * K
    x0, y0 = 0, S - dia
    ring = max(1, round(s * 0.055)) * K
    d.ellipse([x0, y0, x0 + dia - 1, y0 + dia - 1], fill=(255, 255, 255, 255))
    d.ellipse([x0 + ring, y0 + ring, x0 + dia - 1 - ring, y0 + dia - 1 - ring], fill=KINDS[kind] + (255,))
    if s >= 20:
        r = (dia - 2 * ring) / 2
        glyph(d, kind, x0 + dia / 2, y0 + dia / 2, r, max(K, round(r * 0.2)))
    return im.resize((s, s), Image.LANCZOS)


here = Path(__file__).parent
for kind in KINDS:
    imgs = [frame(kind, s) for s in SIZES]
    imgs[-1].save(here / f'rk-{kind}.ico', format='ICO', sizes=[(s, s) for s in SIZES], append_images=imgs[:-1])
    print(kind, (here / f'rk-{kind}.ico').stat().st_size)

# образец: метки на белом и тёмном фоне, крупно
prev = Image.new('RGBA', (4 * 140, 2 * 150), (255, 255, 255, 255))
d = ImageDraw.Draw(prev)
d.rectangle([0, 150, 560, 300], fill=(32, 32, 32, 255))
for i, kind in enumerate(KINDS):
    for row in range(2):
        for j, s in enumerate((16, 32, 64)):
            doc = Image.new('RGBA', (s, s), (0, 0, 0, 0))
            dd = ImageDraw.Draw(doc)
            dd.rectangle([s * 0.18, s * 0.05, s * 0.82, s * 0.95], fill=(230, 236, 245, 255), outline=(120, 130, 150, 255))
            doc.alpha_composite(frame(kind, s))
            prev.alpha_composite(doc, (i * 140 + 8 + [0, 22, 60][j], row * 150 + 40))
import sys
if len(sys.argv) > 1:
    prev.save(sys.argv[1])
