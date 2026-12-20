"""Runde 31 „Lieblose Grafiken, zweite Liste“ (nur Optik, Wunsch der Person: jede Grafik mit Liebe, sofort zu erkennen,
klare Pixel-Art mit dunklem Rand).

Die blassesten UI-Icons (Sheet `ui_icons`, 12×12) von Hand neu gesetzt: Nagel, Feld, Einwurf, Tiefe, Nagelbrett, Set,
Ereignisse (Beben, Sporen, Quelle, Riss), Zonen-Erz und Sternschnuppe. Gleiche Namen; die `_glow`-Fassung bekommt
denselben Leuchtrand wie vorher (Farbe je Icon in `GLOW`). Läuft in make_sprites.main() nach sprites_bewohner2.
"""
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402
from sprites_hoehlendeko import FIX  # noqa: E402

PAL = dict(FIX)
PAL.update({'A': '#ffe9f0', 'C': '#ff6a8a', 'L': '#d8d0ff', 'N': '#5ae0ff', 'V': '#2a1e3a'})


def _hex(c):
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


def peg():
    g = G(10, 10)
    # drei Nägel im Dreieck, die Kugel prallt ab
    for (x, y) in ((5, 4), (2, 7), (7, 7)):
        g.r(x, y, 2, 2, 'm'); g.p(x, y, 'B'); g.p(x + 1, y + 1, 'M')
    g.r(1, 1, 2, 2, 'p'); g.p(1, 1, 'A'); g.p(2, 2, 'P')
    g.out()
    g.p(4, 2, 'e')
    return g


def field():
    g = G(10, 10)
    cols = {(0, 0): ('3', '4', '2'), (1, 0): ('W', 'R', 'w'), (0, 1): ('w', 'W', 'v'), (1, 1): ('3', '4', '2')}
    for (bx, by), (mid, hi, lo) in cols.items():
        x, y = 1 + bx * 4, 1 + by * 4
        g.r(x, y, 4, 4, mid); g.r(x, y, 4, 1, hi); g.r(x, y, 1, 4, hi); g.r(x + 1, y + 3, 3, 1, lo); g.r(x + 3, y + 1, 1, 3, lo)
    # Gold-Erz im Stein oben links, Riss unten rechts
    g.p(2, 2, 'y'); g.p(3, 3, 'Y'); g.p(3, 2, 'n')
    g.p(6, 6, 'O'); g.p(7, 7, 'O'); g.p(7, 6, '2')
    g.out()
    return g


def drop():
    g = G(10, 10)
    # Kugel mit Fall-Strichen
    g.d(4, 1, 1, 1, 't'); g.p(3, 0, 'A'); g.p(5, 2, 'T')
    g.p(2, 2, 'e'); g.p(6, 0, 'e')
    # Trichter aus Holz
    g.r(1, 4, 8, 1, 'W'); g.r(2, 5, 6, 1, 'w'); g.r(3, 6, 4, 1, 'w'); g.r(4, 7, 2, 2, 'v')
    g.p(1, 4, 'R'); g.p(8, 4, 'R'); g.p(2, 5, 'W'); g.p(3, 6, 'W')
    g.out()
    return g


def depth():
    g = G(10, 10)
    # Maßband
    g.r(1, 0, 2, 10, 'y'); g.r(1, 0, 1, 10, 'Y')
    for y in (1, 4, 7):
        g.p(2, y, 'n'); g.p(2, y + 1, 'n')
    # Pfeil nach unten
    g.r(6, 0, 2, 5, 'L'); g.r(6, 0, 1, 5, 'B')
    g.r(4, 5, 6, 1, 'K'); g.r(5, 6, 4, 1, 'K'); g.r(6, 7, 2, 1, 'Q')
    g.out()
    return g


def plinko():
    g = G(10, 10)
    # Brett mit Nägeln, Kugel, Fächern
    g.r(1, 1, 8, 8, 'Q'); g.r(1, 1, 8, 1, 'K'); g.r(1, 1, 1, 8, 'K')
    for (x, y) in ((4, 4), (6, 4), (3, 6), (5, 6), (7, 6)):
        g.p(x, y, 'L')
    g.p(4, 2, 'p'); g.p(5, 2, 'p')
    for x in range(1, 9):
        g.p(x, 8, 'n' if x % 2 else 'y')
    g.out()
    return g


def card_set():
    g = G(10, 10)

    def card(x, y, mid, hi, lo):
        g.r(x, y, 4, 6, mid); g.r(x, y, 4, 1, hi); g.r(x, y, 1, 6, hi); g.r(x + 1, y + 5, 3, 1, lo)
        g.p(x + 2, y + 2, 'B'); g.p(x + 2, y + 3, hi)
    card(0, 3, 'T', 't', 'u')
    card(3, 1, 'Q', 'K', 'V')
    card(6, 3, 'y', 'Y', 'n')
    g.out()
    return g


def quake():
    g = G(10, 10)
    g.d(5, 5, 3, 3, '4'); g.r(3, 2, 4, 1, 'e'); g.p(2, 3, 'e'); g.p(2, 4, 'e')
    g.r(4, 8, 4, 1, '3'); g.p(8, 6, '3'); g.p(8, 7, '3')
    # Riss
    g.l(5, 2, 4, 4, 'O'); g.l(4, 4, 6, 6, 'O'); g.l(6, 6, 5, 8, 'O')
    g.out()
    # Wackel-Striche
    g.r(0, 3, 1, 2, 'y'); g.r(9, 5, 1, 2, 'y'); g.p(1, 9, 'e'); g.p(8, 0, 'e')
    return g


def spore():
    g = G(10, 10)
    g.d(4, 4, 3, 2, 'g'); g.r(2, 3, 5, 1, 'G'); g.p(3, 2, 'G'); g.p(5, 2, 'J')
    g.p(2, 4, 'B'); g.p(5, 3, 'B'); g.r(1, 6, 7, 1, 'h')
    g.r(4, 7, 2, 3, 'B'); g.p(5, 8, 'b'); g.p(5, 9, 'b')
    g.out()
    for (x, y) in ((8, 1), (9, 4), (0, 1), (7, 0)):
        g.p(x, y, 'z')
    return g


def spring():
    g = G(10, 10)
    # Tropfen
    g.p(5, 0, 't'); g.r(4, 1, 2, 1, 't'); g.d(5, 4, 2, 2, 'T'); g.r(4, 2, 3, 1, 'T')
    g.p(4, 3, 't'); g.p(4, 4, 'A'); g.p(6, 5, 'u'); g.p(5, 6, 'u')
    # Pfütze
    g.r(1, 8, 8, 1, 'T'); g.r(2, 9, 6, 1, 'u'); g.p(2, 8, 't'); g.p(7, 8, 't')
    g.out()
    g.p(0, 7, 't'); g.p(9, 7, 't')
    return g


def rift():
    g = G(10, 10)
    g.d(5, 5, 4, 4, '2'); g.r(2, 1, 6, 1, '3'); g.p(1, 2, '3'); g.p(1, 3, '3')
    # glühender Spalt
    for (x, y) in ((6, 1), (5, 2), (5, 3), (4, 4), (5, 5), (6, 6), (5, 7), (4, 8)):
        g.p(x, y, 'F')
    for (x, y) in ((6, 2), (4, 3), (5, 4), (4, 5), (6, 5), (5, 6), (4, 7)):
        g.p(x, y, 'f')
    g.p(5, 4, 'Y')
    g.out()
    return g


def zone_ore():
    g = G(10, 10)
    # Fels-Brocken mit Erz-Kristall
    g.d(4, 6, 4, 2, '3'); g.r(1, 5, 7, 1, '4'); g.r(2, 8, 6, 1, '2')
    g.r(4, 1, 3, 5, 'f'); g.r(4, 1, 1, 5, 'F'); g.r(6, 2, 1, 4, 'x'); g.p(5, 0, 'F')
    g.r(2, 3, 2, 3, 'f'); g.p(2, 3, 'F'); g.p(3, 2, 'F')
    g.p(5, 2, 'Y')
    g.out()
    return g


def shooting_star():
    g = G(10, 10)
    # Schweif
    g.l(1, 8, 3, 6, 'f'); g.l(1, 7, 3, 5, 'n'); g.p(2, 8, 'n')
    # großer Stern
    g.rows(3, 0, ['   y   ', '   y   ', 'yyyYyyy', ' yyByy ', '  yyy  ', ' yy yy ', ' y   y '])
    g.p(6, 1, 'Y'); g.p(5, 3, 'Y')
    g.out()
    return g


DRAW = {
    'peg': peg, 'field': field, 'drop': drop, 'depth': depth, 'plinko': plinko, 'set': card_set,
    'ev_quake': quake, 'ev_spore': spore, 'ev_spring': spring, 'ev_rift': rift, 'zone_ore': zone_ore,
    'wx_star': shooting_star,
}
GLOW = {
    'peg': 'gold_hi', 'field': 'white', 'drop': 'sky_hi', 'depth': 'white', 'plinko': 'white', 'set': 'white',
    'ev_quake': 'stone_hi', 'ev_spore': 'moss_hi', 'ev_spring': 'sky_hi', 'ev_rift': 'gold_hi', 'zone_ore': 'magma_hi',
    'wx_star': 'gold_hi',
}


def icon_img(name):
    g = DRAW[name]()
    im = Image.new('RGBA', (g.w, g.h), (0, 0, 0, 0))
    px = im.load()
    for y in range(g.h):
        for x in range(g.w):
            ch = g.a[y][x]
            if ch != '.':
                px[x, y] = _hex(PAL[ch])
    return im.crop(im.getbbox())


def _center(img, w=12, h=12):
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(img, ((w - img.width) // 2, (h - img.height) // 2), img)
    return out


def add_uiicons2(sheets):
    if 'ui_icons' not in sheets:
        return
    from make_sprites import halo, PALETTE
    img, fw, fh, anims = sheets['ui_icons']
    img = img.copy()
    cols = img.width // fw
    for name in DRAW:
        base = icon_img(name)
        glow_col = GLOW[name] if GLOW[name] in PALETTE else 'white'
        for key, im in ((name, _center(base, fw, fh)), (name + '_glow', _center(halo(base, glow_col, .7, 1), fw, fh))):
            a = anims.get(key)
            if not a:
                continue
            f = a['frames'][0]
            x, y = (f % cols) * fw, (f // cols) * fh
            img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
            img.paste(im, (x, y), im)
    sheets['ui_icons'] = (img, fw, fh, anims)
