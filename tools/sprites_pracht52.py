"""Runde 52b (Wunsch der Person: Gebäude sollen sich beim Aufwerten richtig verändern, ein bisschen wie Clash of
Clans, nur sanfter; Deko darf eine Stufe sein, aber groß und gut sichtbar).

Drei Stufen je Gebäude (Wahl im Spiel: `bauStufe` in src/data/baustufe.ts):
  I   = die kleinere Fassung aus `env_detail` / `env_wide` (48x40),
  II  = die große Fassung aus `env_grand` (64x56, Steinsockel),
  III = Pracht-Fassung, hier gebaut: das große Bild als eigener Umbau je Gebäude (`UMBAU`: Stockwerk mehr, neues
        Dach-Material, neue Fenster), dazu Laternenpfahl und ein großes Ding, das zeigt, was das Gebäude tut.

Sheet `env_pracht` (64x72, Boden = unterste Reihe, das große Bild sitzt unten, oben 16 px Luft für die Spitze),
gleiche Animations-Namen und Bildzahl wie `env_grand`. Klare Pixel, dunkler Rand, Licht oben links.

Läuft in make_sprites.main() ganz am Ende (nimmt das fertige `env_grand`). Ohne den ganzen Generator:
    python3 tools/sprites_pracht52.py            # schreibt assets/sprites/env_pracht.png + sprites.json
    python3 tools/sprites_pracht52.py <bild.png> # Vorschau: Stufe II und III nebeneinander (4-fach)
"""
import json
import os
import sys

from PIL import Image

W, H = 64, 72
TOP = H - 56  # Luft über dem großen Bild
OUT = (26, 18, 38, 255)

PAL = {
    'O': '#1a1226',
    # Gold
    'Y': '#ffe49a', 'y': '#e8b040', 'n': '#9a6a20', 'N': '#6a4414',
    # Holz
    'W': '#b07a4e', 'w': '#7c4e32', 'v': '#4a2c1e',
    # Metall
    'm': '#c8ccd8', 'M': '#7a7e90', 'K': '#4a4a5e',
    # Stein
    's': '#a8a4bc', 'S': '#77738e', 'T': '#4e4a66',
    # Brot
    'B': '#f4c878', 'b': '#c88a40', 'k': '#8a5226',
    # Papier, Bücher
    'p': '#f0e6cc', 'r': '#c0506a', 'g': '#4f9e70', 'u': '#4c8cb8', 'l': '#9a7ae0',
    # Säcke
    'c': '#efe2c6', 'C': '#c9b898', 'd': '#9a8a6c',
    # Grün, Blüten, Erde
    'G': '#8cc056', 'J': '#c8f08a', 'h': '#4a7a34', 'f': '#f070b0', 'F': '#ffd0e8', 'e': '#ffd166', 'E': '#5a3a28',
    # Wasser
    'a': '#8ad0ff', 'A': '#4a90c8', 'i': '#d8f2ff',
    # Licht
    'L': '#ffd38a', 'Q': '#fff3c8', 'q': '#ff9a4a',
    # Karten
    'x': '#b07ae8', 'X': '#e2c8ff', 'z': '#ff7aa8', 'Z': '#5ac8f0',
}
RGB = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) + (255,) for k, v in PAL.items()}


class P:
    """Kleines Pixel-Raster mit Zeichen-Farben (wie tools/pixelgrid.py)."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a = [['.'] * w for _ in range(h)]

    def p(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.a[y][x] = c

    def g(self, x, y):
        return self.a[y][x] if 0 <= x < self.w and 0 <= y < self.h else '.'

    def r(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.p(xx, yy, c)

    def rows(self, x, y, lines):
        for j, ln in enumerate(lines):
            for i, ch in enumerate(ln):
                if ch not in '. ':
                    self.p(x + i, y + j, ch)

    def out(self):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.a[y][x] != '.':
                    continue
                if any(self.g(x + dx, y + dy) not in '.O' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    add.append((x, y))
        for x, y in add:
            self.a[y][x] = 'O'
        return self

    def img(self):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                c = self.a[y][x]
                if c != '.':
                    im.putpixel((x, y), RGB[c])
        return im


def art(lines, pad=1):
    """ASCII-Bild mit Rand ringsum (unten auch, steht auf dem Boden)."""
    w = max(len(r) for r in lines)
    g = P(w + 2 * pad, len(lines) + 2 * pad)
    g.rows(pad, pad, lines)
    return g.out().img()


# ------------------------------------------------------------------ Bausteine
CRATE = ["WWWWWWW", "wvWWWvw", "wWvWvWw", "wWWvWWw", "wWvWvWw", "wvWWWvw", "vvvvvvv"]
BARREL = [".WWWW.", "MmMMmM", "wWWwWw", "wWwWWw", "wWWwWw", "MmMMmM", "wWwWWw", ".vvvv."]
SACK = ["..d..", ".cCc.", "cccCc", "cCccc", "CccCC", ".CdC."]


def stack(parts, w, h):
    g = P(w, h)
    for (x, y, lines) in parts:
        g.rows(x, y, lines)
    return g


def kisten():
    g = stack([(0, 7, CRATE), (7, 7, CRATE), (3, 0, CRATE), (14, 6, BARREL)], 20, 14)
    return art([''.join(r) for r in g.a])


def goldberg():
    return art([
        "........Y........",
        ".......YyY.......",
        "......YyynY..Y...",
        ".....YyyYynY.yY..",
        "...YYyYyynyyYyyY.",
        "..YyyynyYyyynyyyY",
        ".YyynyyynyyYyynyn",
        "YynnyynnyynnyynnN",
        "wWWWWWw..........",
        "wyYyYyw..........",
        "vvvvvvv..........",
    ][::1])


def brotkarren():
    return art([
        "...BbB..BbB.......",
        "..BkkBBBkkBBb.....",
        ".BbBbBbBbBbBbB....",
        "WWWWWWWWWWWWWWWw..",
        "wvwwwvwwwvwwwvww..",
        "wwwwwwwwwwwwwwww.v",
        "..vMMv.....vMMv.v.",
        ".vMKKMv...vMKKMv..",
        "..vMMv.....vMMv...",
    ])


def buecher():
    return art([
        "..........AAA.",
        ".........AaGaA",
        "..uuuuuu.aGGaA",
        ".rrrrrrp.AaaAA",
        "..gggggg..AAA.",
        ".llllllp...M..",
        "rrrrrrrp..MMM.",
        ".uuuuuup.wwwww",
        "gggggggp.vvvvv",
    ])


def mehlsaecke():
    g = stack([(0, 5, SACK), (5, 5, SACK), (10, 5, SACK), (2, 0, SACK), (7, 0, SACK)], 15, 11)
    return art([''.join(r) for r in g.a])


def kartenstand():
    return art([
        ".xxxx.zzzz.ZZZZ.",
        ".xXXx.zFFz.ZiiZ.",
        ".xXXx.zFFz.ZiiZ.",
        ".xxxx.zzzz.ZZZZ.",
        "WWWWWWWWWWWWWWWW",
        "wvwwwwwwwwwwwwvw",
        ".w............w.",
        ".w..xXx..zFz..w.",
        ".w..xxx..zzz..w.",
        "vvvvvvvvvvvvvvvv",
    ])


def fernrohr():
    return art([
        "...........mM",
        ".........mmMK",
        ".......yyYM..",
        ".....yyYy....",
        "...nyYy......",
        "....nw.......",
        "...w.w.......",
        "..w..w.w.....",
        ".w...w..w....",
        "w....w...w...",
    ])


def blumenkuebel():
    return art([
        ".f.F..f.F.f.",
        "fFfGfFfGfFf.",
        ".GJhGJhGJhG.",
        "WWWWWWWWWWWW",
        "wvWWwvWWwvWw",
        "wWWvwWWvwWWw",
        "vvvvvvvvvvvv",
    ])


def blumenbeet():
    return art([
        "..f...F...f...e.",
        ".fFf.FfF.fFf.eYe",
        "..G.J.G.J.G.J.G.",
        ".hGJhGJhGJhGJhG.",
        "SSSSSSSSSSSSSSSS",
        "sEEEEEEEEEEEEEES",
        "TTTTTTTTTTTTTTTT",
    ])


def brunnenschale():
    return art([
        ".....i.......",
        "....iai......",
        ".....a.......",
        "sssssAsssssss",
        "SaaiaaayaaaYS",
        "SAAaAAyAAAAAS",
        ".TSSSSSSSSST.",
        "...TSSSST....",
        "...SSSSSS....",
    ])


def anschlagtafel():
    return art([
        "yYYYYYYYYYYy",
        "Yppp.pppp.nY",
        "Yppp.pppp.nY",
        "Y....rr...nY",
        "Ypppp.ppp.nY",
        "Ypppp.ppp.nY",
        "ynnnnnnnnnny",
        "..w......w..",
        "..w......w..",
        ".vvv....vvv.",
    ])


LATERNE = [
    ".nYn.",
    "nQLQn",
    "nLqLn",
    ".nnn.",
    "..K..",
    "..K..",
    "..M..",
    "..K..",
    "..K..",
    "..K..",
    "..K..",
    "..K..",
    "..K..",
    ".KMK.",
    "KKKKK",
]

BIG = {
    'storehouse': kisten, 'bank': goldberg, 'bakery': brotkarren, 'library': buecher, 'windmill': mehlsaecke,
    'cardshop': kartenstand, 'observatory': fernrohr, 'belltower': blumenkuebel, 'greenhouse': blumenbeet,
    'wishwell': brunnenschale, 'townhall': anschlagtafel,
}
# Großes Ding links oder rechts (die andere Seite bekommt die Laterne)
SIDE = {'bakery': 'L', 'library': 'L', 'cardshop': 'L', 'observatory': 'R', 'greenhouse': 'R'}

NAMES = list(BIG)
EXTRA = {'belltower_ring': 'belltower', 'greenhouse_bloom': 'greenhouse'}


# ------------------------------------------------------------------ Umbau je Gebäude (Runde 52c)
# Stufe III ist kein Aufsatz mehr, sondern ein eigener Umbau je Gebäude: ein Stockwerk bzw. Turmstück mehr (ein Streifen
# des großen Bilds wird mit allen Details verdoppelt, Tür/Wappen darin durch Wand ersetzt), anderes Dach-Material
# (Farbleiter nach Helligkeit getauscht) und, wo die neue Wand leer wäre, ein neues Fenster.
RAMPS = {
    'ziegel': ['#3a1622', '#5e2230', '#8a3436', '#b0503e', '#d0744e', '#e89a66'],
    'kupfer': ['#123430', '#1d5048', '#2c6e5e', '#3f907a', '#62b496', '#9ad8b8'],
    'gold':   ['#4a2c10', '#7a4c18', '#a8701e', '#d09a2a', '#efc450', '#ffe49a'],
    'schiefer': ['#161a2e', '#232a48', '#333e62', '#46557e', '#5e7098', '#8296b8'],
    'rosa':   ['#2e1426', '#4a2238', '#6a3048', '#8a4458', '#a85a6a', '#c27a84'],
    'bronze': ['#2a1a14', '#4a2e1e', '#6e4628', '#966234', '#bc8448', '#e0b070'],
}

# ins: (Zeile a, Zeile b, Masken [(x0, x1)]) = Zeilen a..b-1 werden über a eingefügt (Masken = mit Wand füllen)
# roof: (y0, y1, Farbton-Bereich, max. Sättigung oder None, min. Sättigung, Leiter, max. Helligkeit)
# win: Fenster im neuen Stockwerk (x-Mitte, dy ab a, Breite, Höhe)
UMBAU = {
    'storehouse': dict(ins=(20, 31, [(19, 44)]), roof=(0, 20, (150, 230), None, 0.15, 'ziegel', 1.0), win=[(31, 2, 7, 7)]),
    'bank': dict(ins=(24, 36, [(27, 38)]), roof=(0, 22, (0, 360), None, 0.5, 'gold', 1.0), win=[(32, 2, 7, 8)]),
    'bakery': dict(ins=(21, 31, []), roof=(0, 21, (300, 360), None, 0.2, 'ziegel', 0.75)),
    'library': dict(ins=(22, 34, [(23, 41)]), roof=(0, 21, (255, 300), None, 0.2, 'kupfer', 1.0), win=[(32, 2, 7, 8)]),
    'windmill': dict(ins=(41, 48, [(22, 39)]), roof=(9, 23, (10, 45), None, 0.12, 'ziegel', 0.6)),
    'greenhouse': dict(ins=(19, 28, []), roof=(0, 56, (220, 280), 0.35, 0.0, 'gold', 1.0)),
    'cardshop': dict(ins=(20, 28, [(42, 53)]), roof=(0, 21, (255, 300), None, 0.2, 'rosa', 1.0)),
    'observatory': dict(ins=(25, 34, [(26, 39)]), roof=(4, 23, (0, 50), 0.35, 0.0, 'bronze', 1.0), win=[(32, 1, 7, 7)]),
    'belltower': dict(ins=(31, 41, []), roof=(0, 6, (280, 360), None, 0.15, 'kupfer', 1.0)),
    'wishwell': dict(ins=(28, 39, []), roof=(0, 50, (200, 300), 0.3, 0.0, 'gold', 1.0)),
    'townhall': dict(ins=(34, 44, [(24, 40)]), roof=(0, 27, (300, 360), None, 0.15, 'schiefer', 1.0), win=[(32, 1, 7, 8)]),
}


def _rowfill(im, y, x0, x1):
    """Häufigste Wandfarbe einer Zeile (ohne Umriss, ohne Maske), für die Stellen, wo Tür/Wappen weg sind."""
    from collections import Counter
    cnt = Counter()
    for x in range(im.width):
        if x0 <= x < x1:
            continue
        c = im.getpixel((x, y))
        if c[3] > 200 and sum(c[:3]) > 120:
            cnt[c] += 1
    return cnt.most_common(1)[0][0] if cnt else None


def umbau(kind, g):
    """Großes Bild (64x56) zum Prachtbau umbauen: Streifen verdoppeln, Dach-Material, neue Fenster."""
    import colorsys
    u = UMBAU.get(kind)
    if not u:
        return g
    a, b, masks = u['ins']
    n = b - a
    band = g.crop((0, a, g.width, b))
    for (x0, x1) in masks:
        for yy in range(n):
            fill = _rowfill(band, yy, x0, x1)
            if fill is None:
                continue
            row_l = [x for x in range(band.width) if band.getpixel((x, yy))[3] > 0]
            if not row_l:
                continue
            for x in range(max(x0, row_l[0] + 1), min(x1, row_l[-1])):
                band.putpixel((x, yy), fill)
    out = Image.new('RGBA', (g.width, g.height + n), (0, 0, 0, 0))
    out.paste(g.crop((0, 0, g.width, a)), (0, 0))
    out.paste(band, (0, a))
    out.paste(g.crop((0, a, g.width, g.height)), (0, a + n))
    # Dach-Material
    y0, y1, (h0, h1), smax, smin, ramp, vmax = u['roof']
    sel = {}
    for y in range(y0, min(out.height, y1)):
        for x in range(out.width):
            c = out.getpixel((x, y))
            if c[3] < 200:
                continue
            h, sat, v = colorsys.rgb_to_hsv(*(q / 255 for q in c[:3]))
            if not (h0 <= h * 360 <= h1) or sat < smin or (smax is not None and sat > smax) or v > vmax or v < 0.18:
                continue
            sel[(x, y)] = c
    if sel:
        cols = sorted(set(sel.values()), key=lambda c: 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2])
        R = RAMPS[ramp]
        if len(cols) < len(R):  # wenige Töne: aus der Mitte der Leiter nehmen, nicht bis ganz hell
            off = (len(R) - len(cols)) // 2
            idx = {c: off + i for i, c in enumerate(cols)}
        else:
            idx = {c: round(i * (len(R) - 1) / max(1, len(cols) - 1)) for i, c in enumerate(cols)}
        for (x, y), c in sel.items():
            hx = R[idx[c]]
            out.putpixel((x, y), (int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16), 255))
    # neue Fenster im neuen Stockwerk (warm erleuchtet, Holzrahmen, Fensterkreuz)
    for (cx, dy, w, h) in u.get('win', []):
        x0, yt = cx - w // 2, a + dy
        for y in range(yt, yt + h):
            for x in range(x0, x0 + w):
                edge = x in (x0, x0 + w - 1) or y in (yt, yt + h - 1)
                inner = x in (x0 + 1, x0 + w - 2) or y in (yt + 1, yt + h - 2)
                if edge:
                    c = RGB['O']
                elif inner:
                    c = RGB['w'] if y < yt + h - 2 else RGB['W']
                elif x == cx or y == yt + h // 2:
                    c = RGB['v']
                else:
                    c = RGB['Q'] if (x < cx and y < yt + h // 2) else RGB['L']
                out.putpixel((x, y), c)
        for x in range(x0 - 1, x0 + w + 1):  # Fensterbank
            out.putpixel((x, yt + h), RGB['n'] if x in (x0 - 1, x0 + w) else RGB['y'])
    return out


def pracht_frame(kind, grand):
    """Ein Bild der Pracht-Fassung aus einem Bild der großen Fassung (64x56, ohne Wimpel)."""
    fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = umbau(kind, grand.copy())
    fr.alpha_composite(g, (0, H - g.height))
    side = SIDE.get(kind, 'R')
    big = BIG[kind]()
    lamp = art(LATERNE, pad=0)
    lamp_o = P(lamp.width + 2, lamp.height + 1)
    lamp_o.rows(1, 1, [''.join('.' if lamp.getpixel((x, y))[3] == 0 else _key(lamp.getpixel((x, y)))
                               for x in range(lamp.width)) for y in range(lamp.height)])
    lamp = lamp_o.out().img()
    # großes Ding vorn in der Ecke, steht auf dem Boden und darf über den Rand des Sockels ragen
    if side == 'L':
        bx, lx = 0, W - lamp.width
    else:
        bx, lx = W - big.width, 0
    fr.alpha_composite(big, (bx, H - big.height))
    fr.alpha_composite(lamp, (lx, H - lamp.height))
    return fr


def _key(px):
    for k, v in RGB.items():
        if v == tuple(px):
            return k
    return 'O'


def grand_ohne_wimpel(name, f):
    """Großes Bild neu malen, aber ohne Fahnenmast/Wimpel (Wunsch der Person: keine Fahnen)."""
    sys.path.insert(0, os.path.dirname(__file__))
    import sprites_grand as SG
    old_p, old_g = SG.pennant, SG.R14.G
    SG.pennant = lambda *a, **k: None
    SG.R14.G = SG.G
    try:
        if name == 'belltower_ring':
            return SG.belltower(f, ring=True)
        if name == 'greenhouse_bloom':
            return SG.greenhouse(f, bloom=True)
        return getattr(SG, name)(f)
    finally:
        SG.pennant, SG.R14.G = old_p, old_g


def add_pracht(sheets):
    if 'env_grand' not in sheets:
        return
    img, fw, fh, anims = sheets['env_grand']

    frames, out = [], {}
    for name in NAMES + list(EXTRA):
        src = anims.get(name)
        if not src:
            continue
        kind = EXTRA.get(name, name)
        idx = []
        for k in range(len(src['frames'])):
            idx.append(len(frames))
            frames.append(pracht_frame(kind, grand_ohne_wimpel(name, k).convert('RGBA')))
        out[name] = {'frames': idx, 'fps': src['fps']}
    strip = Image.new('RGBA', (len(frames) * W, H), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * W, 0))
    sheets['env_pracht'] = (strip, W, H, out)


def _patch_assets():
    root = os.path.join(os.path.dirname(__file__), '..', 'assets')
    mf = os.path.join(root, 'sprites.json')
    with open(mf) as f:
        man = json.load(f)
    e = man['sprites']['env_grand']
    img = Image.open(os.path.join(root, e['file'])).convert('RGBA')
    sheets = {'env_grand': (img, e['frameW'], e['frameH'], e['animations'])}
    add_pracht(sheets)
    img, fw, fh, anims = sheets['env_pracht']
    img.save(os.path.join(root, 'sprites', 'env_pracht.png'))
    man['sprites']['env_pracht'] = {'file': 'sprites/env_pracht.png', 'frameW': fw, 'frameH': fh,
                                    'frames': img.width // fw, 'animations': anims}
    with open(mf, 'w') as f:
        json.dump(man, f, indent=2)
        f.write('\n')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        root = os.path.join(os.path.dirname(__file__), '..', 'assets')
        man = json.load(open(os.path.join(root, 'sprites.json')))['sprites']
        e = man['env_grand']
        img = Image.open(os.path.join(root, e['file'])).convert('RGBA')
        sheets = {'env_grand': (img, 64, 56, e['animations'])}
        add_pracht(sheets)
        pimg, _, _, pan = sheets['env_pracht']
        cols = img.width // 64
        b = Image.new('RGBA', (len(NAMES) // 2 * 140 + 140, 2 * (H + 6)), (40, 30, 55, 255))
        for i, k in enumerate(NAMES):
            f = e['animations'][k]['frames'][0]
            g = img.crop(((f % cols) * 64, 0, (f % cols + 1) * 64, 56))
            p = pimg.crop((pan[k]['frames'][0] * W, 0, pan[k]['frames'][0] * W + W, H))
            ox, oy = (i % 6) * 140, (i // 6) * (H + 6)
            b.alpha_composite(g, (ox, oy + H - 56))
            b.alpha_composite(p, (ox + 68, oy))
        b.resize((b.width * 3, b.height * 3), Image.NEAREST).save(sys.argv[1])
    else:
        _patch_assets()
