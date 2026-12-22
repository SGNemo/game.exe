"""Runde 52b (Wunsch der Person: Gebäude sollen sich beim Aufwerten richtig verändern, ein bisschen wie Clash of
Clans, nur sanfter; Deko darf eine Stufe sein, aber groß und gut sichtbar).

Drei Stufen je Gebäude (Wahl im Spiel: `bauStufe` in src/data/baustufe.ts):
  I   = die kleinere Fassung aus `env_detail` / `env_wide` (48x40),
  II  = die große Fassung aus `env_grand` (64x56, Steinsockel),
  III = Pracht-Fassung, hier gebaut: das große Bild plus goldene Turmspitze, zwei Laternenpfähle und ein großes
        Ding, das zeigt, was das Gebäude tut (Kistenstapel am Lager, Goldberg an der Schatzkammer, Brotkarren …).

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

# Türmchen auf dem Dach: macht Stufe III deutlich höher (Kuppel in Gold, warmes Fenster)
SPITZE = [
    "....Y....",
    "...YQy...",
    "....y....",
    "...yYy...",
    "..yYYyn..",
    ".yYyyyyn.",
    "nnnnnnnnn",
    ".sssssSS.",
    ".sSLLQsS.",
    ".sSLqLsS.",
    ".sSLLLsS.",
    ".sssssSS.",
    "TTTTTTTTT",
]

BIG = {
    'storehouse': kisten, 'bank': goldberg, 'bakery': brotkarren, 'library': buecher, 'windmill': mehlsaecke,
    'cardshop': kartenstand, 'observatory': fernrohr, 'belltower': blumenkuebel, 'greenhouse': blumenbeet,
    'wishwell': brunnenschale, 'townhall': anschlagtafel,
}
# Spitze: x der Spalte (im 64er Bild), None = keine (Windmühle hat Flügel, Sternwarte das Fernrohr)
SPIRE = {
    'storehouse': 30, 'bank': 32, 'bakery': 24, 'library': 32, 'windmill': None, 'cardshop': 32,
    'observatory': None, 'belltower': 33, 'greenhouse': 32, 'wishwell': 31, 'townhall': 32,
}
# Großes Ding links oder rechts (die andere Seite bekommt die Laterne)
SIDE = {'bakery': 'L', 'library': 'L', 'cardshop': 'L', 'observatory': 'R', 'greenhouse': 'R'}

NAMES = list(BIG)
EXTRA = {'belltower_ring': 'belltower', 'greenhouse_bloom': 'greenhouse'}


def _top_at(img, x):
    for y in range(img.height):
        for dx in (0, -1, 1):
            if 0 <= x + dx < img.width and img.getpixel((x + dx, y))[3] > 0:
                return y
    return img.height


def _clear_corner(fr, x0, x1, keep_y):
    """Kleinkram der großen Fassung in der Ecke wegnehmen (unterhalb keep_y, nur außerhalb des Sockels)."""
    for x in range(max(0, x0), min(fr.width, x1)):
        for y in range(keep_y, fr.height):
            fr.putpixel((x, y), (0, 0, 0, 0))


def pracht_frame(kind, grand):
    """Ein Bild der Pracht-Fassung aus einem Bild der großen Fassung (64x56, ohne Wimpel)."""
    fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = grand.copy()
    fr.alpha_composite(g, (0, TOP))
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
    sx = SPIRE.get(kind)
    if sx is not None:
        sp = art(SPITZE)
        ty = _top_at(fr, sx)
        fr.alpha_composite(sp, (sx - sp.width // 2, max(0, ty - sp.height + 3)))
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
