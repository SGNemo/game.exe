"""Runde 52 (Wunsch der Person: Steinbruch, Glücksrad und Sägewerk hatten in der Upgrade-Liste kein Icon).

Eigene 12×12-Icons im Sheet `ui_icons` als `up_<id>` für die Gebäude ohne eigenes Bild und ihre Upgrades:
Steinbruch, Sägewerk, Glücksrad, Gewächshaus, Wunschbrunnen, Rathaus, Steinmetz, Förster, Rad-Speicher,
Goldene Felder. Klare Pixel mit dunklem Rand (gleiche Farben wie `sprites_uiicons2.py`). Die Icon-Leiste
`upgradeIcon` in `src/ui/icons.ts` nimmt `up_<id>` vor allem anderen.

Läuft in make_sprites.main() nach sprites_uiicons2. Ohne den ganzen Generator (hängt nur an ui_icons an):
    python3 tools/sprites_gebaeude52.py            # schreibt assets/sprites/ui_icons.png + sprites.json
    python3 tools/sprites_gebaeude52.py <bild.png> # nur Vorschau (8-fach)
"""
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402
from sprites_uiicons2 import PAL as PAL31  # noqa: E402

PAL = dict(PAL31)
# Glücksrad-Felder wie im Spiel (wheel.ts), etwas gedeckter
PAL.update({'a': '#ff5f6d', 'l': '#5ac8f0', 'o': '#7ad07a', 'q': '#b07ae8', 'I': '#fff3c8'})


def _hex(c):
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


def steinbruch():
    g = G(10, 10)
    # gestapelte Steinquader, oben ein kleiner Brocken, Spitzhacke lehnt daran
    g.r(0, 6, 5, 4, '3'); g.r(0, 6, 5, 1, '4'); g.r(0, 6, 1, 4, '4'); g.r(1, 9, 4, 1, '2')
    g.r(5, 6, 5, 4, '3'); g.r(5, 6, 5, 1, 'e'); g.r(5, 6, 1, 4, '4'); g.r(6, 9, 4, 1, '2')
    g.p(4, 7, '2'); g.p(4, 8, '2'); g.p(9, 7, '2'); g.p(9, 8, '2')
    g.r(2, 3, 5, 3, '3'); g.r(2, 3, 5, 1, 'e'); g.r(2, 3, 1, 3, '4'); g.r(3, 5, 4, 1, '2'); g.p(6, 4, '2')
    g.p(2, 7, 'E'); g.p(7, 8, 'E')
    # Spitzhacke: Stiel schräg, Kopf oben rechts
    g.l(9, 0, 6, 3, 'W'); g.p(8, 1, 'w'); g.p(7, 2, 'w')
    g.r(7, 0, 3, 1, 'm'); g.p(9, 1, 'm'); g.p(7, 0, 'M'); g.p(9, 2, 'M')
    g.out()
    return g


def saegewerk():
    g = G(10, 10)
    # Baumstamm liegt, Kreissäge schneidet von oben hinein
    g.r(0, 6, 10, 4, 'w'); g.r(0, 6, 10, 1, 'W'); g.r(1, 9, 9, 1, 'v')
    g.d(1, 7, 1, 1, 'R'); g.p(1, 7, 'B'); g.p(0, 7, 'b'); g.p(1, 8, 'b')
    g.p(5, 8, 'v'); g.p(7, 7, 'v'); g.p(8, 8, 'v')
    # Sägeblatt
    g.d(6, 3, 3, 3, 'm')
    for (x, y) in ((6, 0), (9, 3), (6, 6), (3, 3), (8, 1), (8, 5), (4, 1), (4, 5)):
        g.p(x, y, 'M')
    g.r(5, 2, 3, 3, 'e'); g.p(5, 2, 'L'); g.p(6, 3, 'k'); g.p(7, 4, 'E')
    g.out()
    # Späne fliegen
    g.p(1, 4, 'Y'); g.p(2, 2, 'y'); g.p(0, 1, 'Y')
    return g


def _wheel(g, cx, cy, r, cols, rim='y', rim_hi='Y'):
    import math
    for y in range(cy - r - 1, cy + r + 2):
        for x in range(cx - r - 1, cx + r + 2):
            dx, dy = x - cx, y - cy
            d = math.hypot(dx, dy)
            if d > r + .5:
                continue
            if d > r - .6:
                g.p(x, y, rim_hi if dx + dy < -1 else rim)
                continue
            ang = (math.atan2(dy, dx) + math.pi * 2) % (math.pi * 2)
            g.p(x, y, cols[int(ang / (math.pi * 2) * len(cols)) % len(cols)])
    g.p(cx, cy, 'I')


def gluecksrad():
    g = G(10, 11)
    # Holzständer
    g.r(4, 8, 2, 2, 'w'); g.r(1, 10, 8, 1, 'W'); g.p(4, 8, 'W')
    _wheel(g, 5, 4, 4, ['a', 'l', 'y', 'o', 'a', 'q', 'y', 'l'])
    g.out()
    # Zeiger oben
    g.p(5, 0, 'C'); g.p(4, 0, 'O'); g.p(6, 0, 'O')
    return g


def radspeicher():
    g = G(10, 10)
    _wheel(g, 4, 3, 3, ['a', 'l', 'y', 'o', 'q', 'y'])
    # Lämpchen darunter: gespeicherte Drehungen
    g.r(0, 8, 10, 2, 'w'); g.r(0, 8, 10, 1, 'W')
    for x in (1, 4, 7):
        g.r(x, 7, 2, 2, 'y'); g.p(x, 7, 'Y')
    g.out()
    g.p(9, 1, 'Y'); g.p(9, 3, 'y')
    return g


def radgold():
    g = G(10, 10)
    _wheel(g, 5, 5, 4, ['Y', 'n', 'y', 'n', 'Y', 'n', 'y', 'n'], rim='n', rim_hi='y')
    g.p(4, 3, 'I'); g.p(6, 4, 'I')
    g.out()
    # Funkeln
    g.p(0, 0, 'Y'); g.p(9, 1, 'Y'); g.p(0, 9, 'y')
    return g


def steinmetz():
    g = G(10, 10)
    # Steinquader mit eingemeißeltem Stern
    g.r(0, 4, 7, 6, '3'); g.r(0, 4, 7, 1, 'e'); g.r(0, 4, 1, 6, '4'); g.r(1, 9, 6, 1, '2'); g.r(6, 5, 1, 4, '2')
    g.p(3, 6, 'K'); g.p(2, 7, 'K'); g.p(4, 7, 'K'); g.p(3, 8, 'Q'); g.p(3, 7, 'L')
    # Meißel und Hammer
    g.l(6, 3, 8, 1, 'm'); g.p(9, 0, 'M'); g.p(8, 0, 'W'); g.p(9, 1, 'W')
    g.out()
    g.p(5, 2, 'Y'); g.p(4, 1, 'y')
    return g


def foerster():
    g = G(10, 10)
    # Tanne und kleiner Setzling daneben
    g.rows(1, 0, ['  G  ', ' GJG ', ' gGg ', 'gGJGg', ' gGg ', 'ggGgg', 'hgggh'])
    g.r(3, 7, 1, 3, 'w'); g.p(3, 7, 'W')
    g.p(8, 6, 'J'); g.p(7, 7, 'G'); g.p(9, 7, 'g'); g.p(8, 7, 'G'); g.r(8, 8, 1, 2, 'w')
    g.r(0, 9, 10, 1, 'R')
    g.out()
    return g


def greenhouse():
    g = G(10, 10)
    # Glasdach, Rahmen, Pflanzen drin
    g.rows(0, 0, ['    m     ', '   mtm    ', '  mtttm   ', ' mtLtttm  ', 'mmmmmmmmm '])
    g.r(0, 5, 9, 5, 'T'); g.r(0, 5, 9, 1, 't')
    for x in (0, 4, 8):
        g.r(x, 5, 1, 5, 'm')
    g.p(2, 7, 'G'); g.p(2, 8, 'g'); g.p(1, 8, 'J'); g.p(6, 6, 'p'); g.p(6, 7, 'G'); g.p(6, 8, 'g'); g.p(5, 8, 'J')
    g.r(0, 9, 9, 1, 'w')
    g.out()
    return g


def wishwell():
    g = G(10, 10)
    # Dach, Seil mit Eimer, Steinrund
    g.r(0, 0, 10, 1, 'R'); g.r(1, 1, 8, 1, 'w'); g.p(0, 0, 'W')
    g.r(1, 2, 1, 4, 'w'); g.r(8, 2, 1, 4, 'w')
    g.r(4, 2, 1, 2, 'e'); g.r(4, 4, 2, 1, 'W')
    g.r(0, 6, 10, 4, '3'); g.r(0, 6, 10, 1, '4'); g.r(1, 9, 9, 1, '2')
    g.p(3, 7, '2'); g.p(7, 8, '2'); g.p(5, 7, 'T')
    g.out()
    # Münze im Flug
    g.p(7, 3, 'Y'); g.p(7, 4, 'y')
    return g


def townhall():
    g = G(10, 10)
    # Uhrturm in der Mitte, zwei Flügel mit Fenstern
    g.r(3, 0, 4, 1, 'P'); g.r(3, 1, 4, 4, 'B'); g.p(3, 1, 'B'); g.r(6, 1, 1, 4, 'b')
    g.p(4, 2, 'y'); g.p(5, 2, 'y'); g.p(4, 3, 'n'); g.p(5, 3, 'Y')
    g.r(0, 4, 10, 1, 'P'); g.r(0, 5, 10, 5, 'B'); g.r(0, 9, 10, 1, 'c'); g.r(9, 5, 1, 4, 'b')
    for x in (1, 7):
        g.r(x, 6, 2, 2, 'y'); g.p(x, 6, 'Y')
    g.r(4, 6, 2, 3, 'v'); g.p(4, 6, 'w')
    g.out()
    return g


DRAW = {
    'up_steinbruch': steinbruch, 'up_saegewerk': saegewerk, 'up_gluecksrad': gluecksrad,
    'up_radspeicher': radspeicher, 'up_radgold': radgold, 'up_steinmetz': steinmetz, 'up_foerster': foerster,
    'up_greenhouse': greenhouse, 'up_wishwell': wishwell, 'up_townhall': townhall,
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


def _center(img, w, h):
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(img, ((w - img.width) // 2, (h - img.height) // 2), img)
    return out


def add_gebaeude52(sheets):
    """Hängt die Icons an `ui_icons` an (oder ersetzt sie, wenn es sie schon gibt)."""
    if 'ui_icons' not in sheets:
        return
    img, fw, fh, anims = sheets['ui_icons']
    cols = img.width // fw
    n = sum(1 for _ in range(cols))
    used = max((f for a in anims.values() for f in a['frames']), default=-1) + 1
    new = [k for k in DRAW if k not in anims]
    if new:
        grown = Image.new('RGBA', ((max(used, n) + len(new)) * fw, fh), (0, 0, 0, 0))
        grown.paste(img, (0, 0))
        img = grown
        for i, k in enumerate(new):
            anims[k] = {'frames': [max(used, n) + i], 'fps': 0}
        cols = img.width // fw
    else:
        img = img.copy()
    for k in DRAW:
        f = anims[k]['frames'][0]
        x = (f % cols) * fw
        img.paste((0, 0, 0, 0), (x, 0, x + fw, fh))
        im = _center(icon_img(k), fw, fh)
        img.paste(im, (x, 0), im)
    sheets['ui_icons'] = (img, fw, fh, anims)


def _patch_assets():
    root = os.path.join(os.path.dirname(__file__), '..', 'assets')
    mf = os.path.join(root, 'sprites.json')
    with open(mf) as f:
        man = json.load(f)
    e = man['sprites']['ui_icons']
    img = Image.open(os.path.join(root, e['file'])).convert('RGBA')
    sheets = {'ui_icons': (img, e['frameW'], e['frameH'], e['animations'])}
    add_gebaeude52(sheets)
    img, fw, fh, anims = sheets['ui_icons']
    img.save(os.path.join(root, e['file']))
    e['frames'] = img.width // fw
    e['animations'] = anims
    with open(mf, 'w') as f:
        json.dump(man, f, indent=2)
        f.write('\n')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        ims = [_center(icon_img(k), 12, 12) for k in DRAW]
        b = Image.new('RGBA', (len(ims) * 14 + 2, 16), (34, 22, 52, 255))
        for i, im in enumerate(ims):
            b.alpha_composite(im, (2 + i * 14, 2))
        b.resize((b.width * 8, b.height * 8), Image.NEAREST).save(sys.argv[1])
    else:
        _patch_assets()
