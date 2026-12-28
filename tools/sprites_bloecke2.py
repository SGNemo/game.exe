"""Runde 31 „Lieblose Grafiken, zweite Liste“ (nur Optik): Bombe und Kernsplitter-Blöcke im Sheet `block` neu.

- `bomb`: runde Bombe mit Glanz, Zündschnur und Funken (das Spiel schneidet ein rundes Fenster aus, `ROUND_ANIMS`,
  deshalb bleibt alles innerhalb des Kreises).
- `shard_poor`/`shard`/`shard_rich` (je 4 Varianten): rosa Kristall-Splitter mit Facetten und dunklem Rand, 1/2/3 Stück.
  Der Stein-Hintergrund bleibt der alte (das Spiel sucht ihn per Farbe und ersetzt ihn durch das Nachbar-Gestein).
Läuft in make_sprites.main() nach sprites_uiicons2.
"""
import os
import sys
from collections import Counter

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402
from sprites_hoehlendeko import FIX  # noqa: E402

PAL = dict(FIX)
PAL.update({'A': '#ffe9f0', 'C': '#ff8ac8', 'c': '#e0508e', 'D': '#8e2a66', 'N': '#2c2838', 'n': '#46405a'})


def _hex(c):
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


def _paint(img, g, ox=0, oy=0):
    px = img.load()
    for y in range(g.h):
        for x in range(g.w):
            ch = g.a[y][x]
            if ch != '.' and 0 <= x + ox < img.width and 0 <= y + oy < img.height:
                px[x + ox, y + oy] = _hex(PAL[ch])


def bomb():
    g = G(16, 16)
    g.d(7, 9, 4, 4, 'k')
    g.r(5, 6, 3, 1, 'S'); g.p(4, 7, 'S'); g.p(4, 8, 'S'); g.p(5, 7, 'e'); g.p(6, 6, 'e')
    g.r(6, 13, 5, 1, 'i'); g.r(8, 12, 3, 1, 'i'); g.p(10, 11, 'i'); g.p(11, 10, 'i'); g.p(11, 11, 'i')
    # Kappe und Zündschnur
    g.r(8, 4, 2, 1, 'M'); g.p(8, 4, 'm')
    g.p(10, 3, 'b'); g.p(11, 2, 'b')
    g.out()
    # Funke (ohne Rand)
    g.p(12, 1, 'F'); g.p(11, 1, 'f'); g.p(12, 2, 'f'); g.p(13, 1, 'f'); g.p(12, 0, 'f')
    return g


SHARD = [
    ('  C ', ' CcD', 'CAcD', 'CccD', ' cD ', ' D  '),
    (' C ', 'CcD', 'AcD', 'ccD', ' D '),
    ('  C', ' Cc', 'CAD', 'ccD', 'cD ', 'D  '),
]
SPOTS = {  # je Stufe und Variante: (x, y, Form)
    'shard_poor': [[(6, 6, 1)], [(5, 7, 1)], [(7, 5, 1)], [(6, 7, 2)]],
    'shard': [[(3, 5, 0), (9, 7, 1)], [(4, 8, 1), (8, 3, 0)], [(3, 3, 2), (9, 8, 0)], [(5, 6, 0), (10, 3, 1)]],
    'shard_rich': [[(2, 3, 0), (8, 2, 2), (6, 9, 1)], [(3, 8, 0), (9, 6, 0), (6, 2, 1)],
                   [(2, 5, 2), (7, 7, 0), (10, 2, 1)], [(3, 2, 1), (9, 3, 0), (5, 8, 0)]],
}


def shard_frame(old, spots):
    """Alter Stein-Hintergrund ohne die alten Punkte, darauf neue Splitter."""
    img = old.copy()
    px = img.load()
    cnt = Counter(px[x, y] for y in range(16) for x in range(16) if px[x, y][3] == 255)
    bg = [c for c, _ in cnt.most_common(4)]

    def near(c):
        return min(bg, key=lambda b: sum((b[i] - c[i]) ** 2 for i in range(3)))
    for y in range(16):
        for x in range(16):
            c = px[x, y]
            if c[3] == 255 and c not in bg:
                px[x, y] = near(c)
    for (x, y, k) in spots:
        g = G(16, 16)
        g.rows(x, y, list(SHARD[k]))
        g.out(ch='O')
        _paint(img, g)
    return img


def add_bloecke2(sheets):
    if 'block' not in sheets:
        return
    img, fw, fh, anims = sheets['block']
    img = img.copy()
    cols = img.width // fw

    def put(f, im):
        x, y = (f % cols) * fw, (f // cols) * fh
        img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
        img.paste(im, (x, y), im)

    def get(f):
        x, y = (f % cols) * fw, (f // cols) * fh
        return img.crop((x, y, x + fw, y + fh))
    a = anims.get('bomb')
    if a:
        for f in a['frames']:
            im = shard_frame(get(f), [])
            _paint(im, bomb())
            put(f, im)
    for name, spots in SPOTS.items():
        a = anims.get(name)
        if not a:
            continue
        for k, f in enumerate(a['frames']):
            put(f, shard_frame(get(f), spots[k % len(spots)]))
    sheets['block'] = (img, fw, fh, anims)
