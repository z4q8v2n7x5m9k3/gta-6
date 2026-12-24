#!/usr/bin/env python3
"""Copies finished images into the game and switches them on.

Usage:  python3 tools/sync_images.py "/path/to/folder with the images"
Only files with the names from image-prompts.md are used. Run it again whenever new images arrive.
"""
import os, re, shutil, sys

KNOWN = (['facade_%s.jpg' % k for k in 'abcde'] + ['shops_a.jpg', 'shops_b.jpg', 'road_asphalt.jpg', 'pavement.jpg', 'roof_concrete.jpg']
         + ['billboard_%d.jpg' % i for i in range(1, 7)] + ['mural_%d.jpg' % i for i in range(1, 4)]
         + ['sky_sunset.jpg', 'sky_day.jpg', 'sky_night.jpg', 'emblem.png', 'bus_ad.jpg', 'web_strand.png', 'web_splat.png', 'cover.jpg', 'menu_bg.jpg', 'grass.jpg', 'concrete.jpg', 'sign_highway.jpg', 'leaf_tree.png', 'leaf_palm.png', 'bark_tree.jpg', 'bark_palm.jpg', 'flare_sun.png', 'glow_lamp.png', 'headlight.png', 'loading_1.jpg', 'loading_2.jpg', 'loading_3.jpg', 'portrait_hero.png', 'icons.png'])
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(ROOT, 'assets')


def soften_sky_seam(src, dst):
    """A 360 degree sky must join up where its left and right edges meet. Image tools often leave a hard vertical
    band there. This rebuilds a narrow strip at the left edge from the sky next to it, then lets the right edge
    drift toward the same colours, so the join no longer shows."""
    import numpy as np
    from PIL import Image, ImageFilter
    im = Image.open(src).convert('RGB'); W, H = im.size
    a = np.asarray(im).astype(np.float32)
    Z = int(W * 0.037)
    a[:, :Z] = a[:, 2 * Z:Z:-1]                                              # mirror the strip beside it
    sw, sh = W // 8, H // 8
    low = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((sw, sh), Image.BILINEAR).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)
    band = int(sw * 0.073); delta = np.zeros_like(low)
    for d in range(band):
        t = d / band; s = t * t * (3 - 2 * t)
        delta[:, sw - 1 - d] = (low[:, d] - low[:, sw - 1 - d]) * (1 - s)
    up = np.asarray(Image.fromarray(np.clip(delta / 2 + 128, 0, 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32)
    a += (up - 128) * 2
    for d in range(8): a[:, W - 1 - d] = a[:, d] * (1 - d / 8) + a[:, W - 1 - d] * (d / 8)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(dst, quality=93)


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    src = sys.argv[1]
    if os.path.isdir(os.path.join(src, 'assets')): src = os.path.join(src, 'assets')
    os.makedirs(DEST, exist_ok=True)
    added, other = [], []
    for name in sorted(os.listdir(src)):
        p = os.path.join(src, name)
        if not os.path.isfile(p) or name.startswith('.'): continue
        if name not in KNOWN: other.append(name); continue
        d = os.path.join(DEST, name); stamp = d + '.src'
        sig = '%d %d' % (os.path.getsize(p), int(os.path.getmtime(p)))
        if os.path.exists(d) and os.path.exists(stamp) and open(stamp).read() == sig: continue
        if name.startswith('sky_'):
            try: soften_sky_seam(p, d)
            except Exception as e: print('  could not soften the seam of %s (%s), copied as it is' % (name, e)); shutil.copyfile(p, d)
        else: shutil.copyfile(p, d)
        open(stamp, 'w').write(sig); added.append(name)
    cover = os.path.join(os.path.dirname(src), 'marketing art', 'Cover art.jpg')         # shown while the game loads
    if os.path.isfile(cover):
        d = os.path.join(DEST, 'cover.jpg'); stamp = d + '.src'; sig = '%d %d' % (os.path.getsize(cover), int(os.path.getmtime(cover)))
        if not (os.path.exists(d) and os.path.exists(stamp) and open(stamp).read() == sig):
            from PIL import Image
            im = Image.open(cover).convert('RGB'); im.thumbnail((2200, 2200)); im.save(d, quality=86); open(stamp, 'w').write(sig); added.append('cover.jpg')
    have = [n for n in KNOWN if os.path.exists(os.path.join(DEST, n))]
    js = os.path.join(ROOT, 'js', 'assets.js'); text = open(js).read()
    line = 'window.PN_ASSETS = [' + ', '.join("'%s'" % n for n in have) + '];'
    text, k = re.subn(r'window\.PN_ASSETS = \[[^\]]*\];', line, text, count=1)
    if k != 1: sys.exit('could not find the PN_ASSETS line in js/assets.js')
    open(js, 'w').write(text)
    print('new or changed: ' + (', '.join(added) or 'none'))
    print('in the game now (%d): %s' % (len(have), ', '.join(have)))
    print('still built in: ' + (', '.join(n for n in KNOWN if n not in have) or 'none'))
    if other: print('not used (name not in image-prompts.md): ' + ', '.join(other))


if __name__ == '__main__':
    main()
