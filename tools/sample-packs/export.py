#!/usr/bin/env python3
"""export.py - step 3 of the sample pack art (see README.md in this folder).

Puts every product of src/content/menu.json on one shared frame, so a row of cards reads as one shelf: cropped to what
is visible, scaled to the same box, standing on the same base line. Sources are the packs drawn in step 2
(tmp/packs/png/) and, for the real products, the client's own cut-outs (assets/photos/), which are only cropped and
resized. Output: assets/menu/<product id>-480.webp and -1200.webp (6:5, transparent).

Packs that stand next to a cut-out from a generated still carry the IPTC label "composite with generative AI" in their
XMP; menu.mjs reads that label and gives the same images data-ai="generated".
"""
import json
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'menu')
W, H = 1200, 1000
SIDE, TOP, BASE = 40, 34, 940          # free space left and right, above, and the line every product stands on
WIDTHS = (480, 1200)
GENERATED = {'jar', 'pouch', 'extract', 'dropper', 'balm'}   # kinds that use bud.png, dab.png or leaf.png

XMP = open(os.path.join(ROOT, 'tools', 'ai-label.xmp'), encoding='utf-8').read()
assert XMP.count('digitalsourcetype/trainedAlgorithmicMedia') == 1
XMP = XMP.replace('digitalsourcetype/trainedAlgorithmicMedia', 'digitalsourcetype/compositeWithTrainedAlgorithmicMedia')
assert XMP.count('AI-generated illustrative image. It is not') == 1
XMP = XMP.replace('AI-generated illustrative image. It is not', 'A drawn sample pack beside a subject cut out of an AI-generated image. It is not').encode('utf-8')


def uses_generated(p):
    k = p.get('pack')
    return bool(k) and k['kind'] in GENERATED and not k.get('ground') and k.get('tone') != 'shatter'


def frame(im):
    """the visible product, scaled to the shared box and set on the base line (soft shadows may run past the box)"""
    x0, y0, x1, y1 = im.split()[3].point(lambda v: 255 if v > 150 else 0).getbbox()
    k = min((W - 2 * SIDE) / (x1 - x0), (BASE - TOP) / (y1 - y0))
    big = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.paste(big, (round(W / 2 - (x0 + x1) / 2 * k), round(BASE - y1 * k)))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    menu = json.load(open(os.path.join(ROOT, 'src', 'content', 'menu.json'), encoding='utf-8'))
    keep, total, labelled = set(), 0, 0
    for p in menu['products']:
        src = os.path.join(ROOT, 'assets', 'photos', p['photo']) if p.get('photo') else os.path.join(ROOT, 'tmp', 'packs', 'png', p['id'] + '.png')
        im = frame(Image.open(src).convert('RGBA'))
        ai = uses_generated(p)
        labelled += ai
        for w in WIDTHS:
            name = f"{p['id']}-{w}.webp"
            v = im if w == W else im.resize((w, round(H * w / W)), Image.LANCZOS)
            v.save(os.path.join(OUT, name), 'WEBP', quality=80 if w == W else 82, alpha_quality=88, method=6, **({'xmp': XMP} if ai else {}))
            keep.add(name)
            total += os.path.getsize(os.path.join(OUT, name))
    stale = sorted(f for f in os.listdir(OUT) if f.endswith('.webp') and f not in keep)
    print(f"{len(menu['products'])} products, {len(keep)} files, {total / 1024:.0f} KB, {labelled} products with the AI label")
    if stale:
        print('not in menu.json any more (delete by hand):', ', '.join(stale))


if __name__ == '__main__':
    main()
