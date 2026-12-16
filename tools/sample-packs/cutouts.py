#!/usr/bin/env python3
"""cutouts.py - step 1 of the sample pack art (see README.md in this folder).

Cuts three subjects out of the pitch's own generated stills, so the drawn packs can stand next to something real:
  bud.png   the cured bud of assets/generated/g-hero-bud.jpg
  dab.png   the rosin of assets/generated/g-concentrate.jpg
  leaf.png  the fan leaf of assets/generated/g-leaf-cut.jpg
Output: tmp/packs/ (gitignored). Needs Pillow only.
"""
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GEN = os.path.join(ROOT, 'assets', 'generated')
OUT = os.path.join(ROOT, 'tmp', 'packs')
os.makedirs(OUT, exist_ok=True)


def ramp(lo, hi):
    """a 256-entry table: 0 up to lo, 255 from hi, smooth in between"""
    t = []
    for v in range(256):
        x = min(1.0, max(0.0, (v - lo) / float(hi - lo)))
        t.append(int(round(255 * x * x * (3 - 2 * x))))
    return t


def polygon(size, pts, grow=0, blur=0):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    if grow > 0:
        m = m.filter(ImageFilter.MaxFilter(grow * 2 + 1))
    if grow < 0:
        m = m.filter(ImageFilter.MinFilter(-grow * 2 + 1))
    return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m


def key(im, outline, lo, hi, core, channel='max'):
    """alpha = everything inside the shrunken outline, plus whatever is bright enough near the outline's edge"""
    r, g, b = im.split()
    lum = ImageChops.lighter(ImageChops.lighter(r, g), b) if channel == 'max' else (r if channel == 'r' else g)
    bright = lum.point(ramp(lo, hi))
    edge = ImageChops.multiply(bright, polygon(im.size, outline, 8, 2))
    return ImageChops.lighter(edge, polygon(im.size, outline, -core, 3))


def save(im, alpha, name, pad=6):
    out = im.convert('RGBA')
    out.putalpha(alpha)
    x0, y0, x1, y1 = alpha.point(lambda v: 255 if v > 12 else 0).getbbox()
    out = out.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))
    out.save(os.path.join(OUT, name))
    print(name, out.size)


# ---- the bud: black behind it, a grey table under it, a smoke wisp to its right (all left out by the outline)
bud = Image.open(os.path.join(GEN, 'g-hero-bud.jpg')).convert('RGB').crop((1600, 420, 2560, 1320))
BUD = [(262, 84), (300, 64), (350, 58), (398, 64), (412, 128), (440, 144), (466, 156), (472, 122), (498, 82), (532, 82), (530, 150), (546, 154),
       (574, 158), (566, 200), (610, 232), (614, 268), (652, 278), (672, 314), (692, 326), (700, 350), (720, 362), (744, 366), (752, 386), (800, 390),
       (842, 420), (836, 462), (808, 470), (814, 515), (836, 545), (830, 570), (846, 580), (840, 602), (822, 606), (816, 660), (806, 682),
       (770, 708), (700, 748), (640, 752), (560, 758), (500, 742), (440, 742), (400, 774), (380, 748), (330, 722), (286, 754), (262, 744),
       (250, 718), (192, 724), (150, 690), (138, 664), (112, 654), (108, 634), (64, 622), (62, 590), (78, 574), (64, 540), (94, 500), (62, 470),
       (74, 430), (92, 380), (110, 358), (146, 332), (148, 290), (166, 240), (184, 200), (198, 162), (250, 152), (262, 120)]
upper = key(bud, BUD, 26, 62, 34)
# the table under the bud is grey and lit: down there only coloured pixels count as bud
r, g, b = bud.split()
chroma = ImageChops.subtract(ImageChops.lighter(ImageChops.lighter(r, g), b), ImageChops.darker(ImageChops.darker(r, g), b)).point(ramp(22, 56))
lower = ImageChops.lighter(ImageChops.multiply(chroma, polygon(bud.size, BUD, 0, 1)), polygon(bud.size, BUD, -22, 5))
half = Image.new('L', bud.size, 0)
ImageDraw.Draw(half).rectangle((0, 560, bud.width, bud.height), fill=255)
save(bud, Image.composite(lower, upper, half.filter(ImageFilter.GaussianBlur(10))), 'bud.png')

# ---- the rosin: bright yellow on a dark parchment, so its red channel alone separates it
src = Image.open(os.path.join(GEN, 'g-concentrate.jpg')).convert('RGB').crop((300, 60, 2300, 1500))
dab = src.crop((780, 540, 1310, 1010))
DAB = [(196, 44), (230, 24), (300, 22), (372, 46), (430, 86), (470, 140), (498, 180), (494, 246), (506, 340), (482, 384), (440, 386), (400, 420),
       (330, 452), (290, 450), (232, 448), (160, 430), (96, 412), (44, 360), (16, 300), (14, 220), (14, 168), (40, 140), (70, 130), (84, 76), (140, 54)]
save(dab, key(dab, DAB, 142, 182, 44, 'r'), 'dab.png')

# ---- the leaf: lit on pure black
leaf = Image.open(os.path.join(GEN, 'g-leaf-cut.jpg')).convert('RGB')
leaf = leaf.resize((leaf.width // 2, leaf.height // 2), Image.LANCZOS)
r, g, b = leaf.split()
m = ImageChops.lighter(ImageChops.lighter(r, g), b).point(ramp(16, 44)).filter(ImageFilter.MedianFilter(5))
save(leaf, m, 'leaf.png')
