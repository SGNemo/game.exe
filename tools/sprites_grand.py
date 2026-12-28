"""Runde 12 (Upgrades wohnen in Gebäuden): große Funktionsgebäude im Sheet `env_grand`.

64x56 je Bild, Boden = unterste Reihe (y 55), Mitte x 32. Das Spiel zeichnet sie im Dorf 62 px breit
(`grand()` in src/world/village.ts) und legt Pflaster und Schild selbst dazu.

Damit man sie sofort vom Ambiente (Wohnhäuser, Bäume, Deko) unterscheidet, haben alle dieselbe Sprache:
- breiter Steinsockel mit goldener Kante,
- ein Wimpel in der Schildfarbe des Gebäudes, der im Wind flattert,
- ein leuchtendes Wappen über der Tür,
- mehr Details und je 4 Bilder Animation.

Namen = Gebäude-Ids aus src/data/village.ts: campfire, tavern, well, bakery, smithy, stall, storehouse,
belltower (+ belltower_ring), library, windmill, bank, cardshop, observatory, greenhouse, wishwell, townhall.
Wird von make_sprites.main() nach den anderen Runden aufgerufen: add_grand(sheets).
Vorschau: python3 tools/sprites_grand.py -> /tmp/env_grand.png
"""
import math

import make_sprites as M  # noqa: F401  (Palette)
import sprites_round13  # noqa: F401  (Messing-/Teppich-Farben)
import sprites_round14 as R14
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round9 import C, px, star4
from sprites_round11 import glow_dot, flame

W, H = 64, 56
G = H - 1

R, hline, vline = R14.R, R14.hline, R14.vline
planks, plaster, timber, shingles = R14.planks, R14.plaster, R14.timber, R14.shingles
window, chimney, barrel, crate = R14.window, R14.chimney, R14.barrel, R14.crate
hang_sign, lit = R14.hang_sign, R14.lit

# Schildfarben (gleich wie SIGN_COLOR im Spiel) für Wimpel und Wappen
FLAG = {
    "campfire": "#ff8a3c", "tavern": "#e0a040", "well": "#6ab8ff", "bakery": "#ffcf8a", "smithy": "#c8c8e0",
    "stall": "#ff7aa8", "storehouse": "#c8a070", "belltower": "#ffd166", "library": "#9a8aff", "windmill": "#f0f0d0",
    "bank": "#ffd166", "cardshop": "#ff9ad0", "observatory": "#9fe0ff", "greenhouse": "#7ae07a", "wishwell": "#8ad0ff",
    "townhall": "#ff6a6a",
}


def shade(hexcol, k):
    h = hexcol.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    f = lambda v: max(0, min(255, int(v * k)))
    return "#%02x%02x%02x" % (f(r), f(g), f(b))


def RC(img, x0, y0, x1, y1, hexcol, a=255):
    """Rechteck mit Hex-Farbe (R aus Runde 14 nimmt nur Paletten-Namen)."""
    col = C(hexcol, a)
    for y in range(max(0, y0), min(img.height - 1, y1) + 1):
        for x in range(max(0, x0), min(img.width - 1, x1) + 1):
            img.putpixel((x, y), col)


def line(img, x0, y0, x1, y1, c, a=255):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        px(img, round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c, a)


def disc(img, cx, cy, r, c, top_only=False):
    for y in range(int(cy - r), int(cy + r) + 1):
        if top_only and y > cy:
            continue
        for x in range(int(cx - r), int(cx + r) + 1):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                px(img, x, y, c)


# ------------------------------------------------------------------ gemeinsame Teile
def plinth(img, x0, x1, y0, seed=0):
    """Breiter Steinsockel bis zum Boden mit goldener Kante oben (Kennzeichen der Funktionsgebäude)."""
    R(img, x0, y0, x1, G, "stone")
    for y in range(y0 + 2, G + 1, 3):
        hline(img, x0, x1, y, "stone_lo")
        off = ((y // 3) + seed) % 2 * 3
        for x in range(x0 + off, x1 + 1, 6):
            vline(img, x, y - 2, y - 1, "stone_lo")
            px(img, x + 1, y - 2, "stone_hi")
    hline(img, x0, x1, y0, "gold")
    hline(img, x0, x1, y0 + 1, "gold_lo")
    for x in range(x0 + 2, x1, 5):
        px(img, x, y0, "gold_hi")
    vline(img, x1, y0 + 2, G, "stone_dk")


def steps(img, cx, w, n=2, col="stone"):
    """Kleine Treppe vor der Tür, unterste Stufe am Boden."""
    for i in range(n):
        y = G - i * 2
        R(img, cx - w - (n - i), y - 1, cx + w + (n - i) - 1, y, col)
        hline(img, cx - w - (n - i), cx + w + (n - i) - 1, y - 1, col + "_hi")


def pennant(img, x, y, f, name, h=8):
    """Fahnenmast mit Wimpel in der Schildfarbe; Fuß bei (x, y), Spitze bei y - h."""
    col = FLAG[name]
    vline(img, x, y - h, y, "metal_lo")
    px(img, x, y - h - 1, "gold_hi")
    wave = (0, 1, 0, -1)[f % 4]
    for i in range(7):
        dy = round(math.sin((i + f) * 1.1) * 0.8) if i > 1 else 0
        top = y - h + 1 + dy + (i * 2) // 7
        bot = y - h + 4 + dy - (i * 2) // 7 + (wave if i > 4 else 0)
        for yy in range(top, bot + 1):
            if 0 <= x + 1 + i < img.width and 0 <= yy < img.height:
                img.putpixel((x + 1 + i, yy), C(shade(col, 1.15 if yy == top else (0.7 if yy == bot else 1.0))))


def crest(img, cx, cy, name, f, kind="disc"):
    """Leuchtendes Wappen (Goldrahmen, Farbe des Gebäudes, kleiner Glanz) über der Tür."""
    col = FLAG[name]
    glow_dot(img, cx + 0.5, cy + 0.5, 6, "lamp", 50 + 15 * (f % 2))
    RC(img, cx - 3, cy - 3, cx + 3, cy + 3, "#1a0f2c")
    R(img, cx - 2, cy - 2, cx + 2, cy + 2, "gold")
    RC(img, cx - 1, cy - 1, cx + 1, cy + 1, col)
    px(img, cx - 2, cy - 2, "gold_hi")
    px(img, cx, cy - 3, "gold"); px(img, cx, cy + 3, "gold_lo")
    if f % 4 == 1:
        px(img, cx - 1, cy - 1, "white")


def lantern(img, x, y, f, k=0):
    """Wandlaterne an einem Arm: Arm bei (x, y)."""
    px(img, x, y, "metal_lo"); px(img, x, y + 1, "metal")
    R(img, x - 1, y + 2, x + 1, y + 4, "outline")
    px(img, x, y + 3, "lamp_hi" if (f + k) % 3 else "lamp")
    glow_dot(img, x + 0.5, y + 3.5, 5, "lamp", 70 + 20 * ((f + k) % 2))


def flowerbed(img, x0, x1, f, cols=("pink", "gold", "violet_hi", "sky_hi")):
    for i, x in enumerate(range(x0, x1 + 1)):
        px(img, x, G, "moss_lo")
        if i % 2 == 0:
            px(img, x, G - 1, "moss")
            if (i // 2 + f // 2) % 3 != 2:
                px(img, x, G - 2, cols[(i // 2) % len(cols)])
        else:
            px(img, x, G - 1, "moss_lo")


def big_door(img, x, y, w, col="wood", knob="gold", arch=True):
    """Tür (bis G) mit Rahmen, Bogen und Beschlägen."""
    R(img, x, y, x + w - 1, G, col)
    for i in range(x + 1, x + w - 1, 2):
        lo = col.rsplit("_", 1)[0] + "_lo" if col.endswith(("_lo", "_hi")) else col + "_lo"
        vline(img, i, y + 1, G, "wood_lo" if col == "wood" else (lo if lo in M.PALETTE and lo != col else "outline"))
    vline(img, x - 1, y, G, "outline"); vline(img, x + w, y, G, "outline")
    if arch:
        hline(img, x + 1, x + w - 2, y - 1, "outline")
        px(img, x, y, "outline"); px(img, x + w - 1, y, "outline")
        hline(img, x + 1, x + w - 2, y - 2, "stone_hi")
    else:
        hline(img, x - 1, x + w, y - 1, "outline")
    hline(img, x, x + w - 1, y + 3, "metal_lo"); hline(img, x, x + w - 1, G - 3, "metal_lo")
    px(img, x + w - 2, (y + G) // 2, knob)


def smoke_free_chimney(img, x, y0, y1, w=5):
    chimney(img, x, y0, y1, w)


# ------------------------------------------------------------------ Gebäude
def campfire(f):
    """Lagerplatz: großes Feuer im Steinring, Kessel am Dreibein, Holzpergola mit Lichterkette, Sitzstämme."""
    img = blank(W, H)
    # Pergola
    for x in (8, 55):
        R(img, x, 22, x + 1, G, "wood"); vline(img, x + 1, 22, G, "wood_lo")
    R(img, 5, 18, 58, 20, "wood"); hline(img, 5, 58, 18, "toast_hi"); hline(img, 5, 58, 21, "wood_lo")
    for x in range(7, 58, 5):
        R(img, x, 15, x + 2, 17, "roof2"); px(img, x, 15, "roof2_hi")
    line(img, 9, 22, 13, 18, "wood"); line(img, 54, 22, 50, 18, "wood")
    # Lichterkette
    for i, x in enumerate(range(11, 54, 4)):
        y = 23 + round(math.sin((x - 11) / 42 * math.pi) * 4)
        px(img, x, y - 1, "outline")
        c = ("lamp_hi", "pink_hi", "sky_hi", "gold_hi")[(i + f) % 4]
        px(img, x, y, c)
        if (i + f) % 2 == 0:
            glow_dot(img, x + 0.5, y + 0.5, 3, "lamp", 50)
    for x in range(11, 54):
        y = 23 + round(math.sin((x - 11) / 42 * math.pi) * 4) - 1
        if img.getpixel((x, y))[3] == 0:
            px(img, x, y, "outline", 160)
    # Steinring + Glut
    for x in range(22, 43):
        d = abs(x - 32)
        y = G - (1 if d < 9 else 0)
        px(img, x, y, "stone" if x % 3 else "stone_hi")
        px(img, x, G, "stone_lo")
    R(img, 24, G - 2, 40, G - 1, "ember")
    for x in range(24, 41, 2):
        px(img, x + f % 2, G - 2, "ember_hi")
    # Holzscheite
    line(img, 25, G - 2, 31, G - 6, "wood"); line(img, 39, G - 2, 33, G - 6, "wood_lo")
    # großes Feuer
    hts = (14, 11, 15, 12)
    for k, dx in enumerate((-5, -3, -1, 1, 3, 5)):
        h = max(3, hts[(f + k) % 4] - abs(dx) * 2)
        for i in range(h):
            c = "torch_lo" if i < h * 0.3 else ("torch" if i < h * 0.6 else ("torch_hi" if i < h * 0.85 else "lamp_hi"))
            sway = round(math.sin((i + f * 2 + k) * 0.7) * (i / h) * 1.5)
            px(img, 32 + dx + sway, G - 3 - i, c)
            px(img, 33 + dx + sway, G - 3 - i, c if i < h - 2 else "lamp_hi", 200)
    for k in range(3):
        sx = 28 + (f * 5 + k * 7) % 10
        sy = 30 - (f * 3 + k * 5) % 8
        px(img, sx, sy, "spark")
    glow_dot(img, 32.5, G - 8, 16, "torch", 70 + 15 * (f % 2))
    # Dreibein mit Kessel
    line(img, 23, G, 32, 30, "wood_lo"); line(img, 41, G, 32, 30, "wood_lo"); line(img, 22, G, 31, 30, "wood")
    vline(img, 32, 31, 37, "metal_lo")
    for y in range(38, 44):
        w = 4 - max(0, y - 41)
        R(img, 32 - w, y, 32 + w, y, "coal")
        px(img, 32 - w, y, "coal_hi")
    hline(img, 27, 37, 38, "metal_lo"); R(img, 29, 38, 35, 38, "berry")
    for k in range(3):
        px(img, 30 + (k * 2 + f) % 5, 36 - (k + f) % 3, "steam", 160)
    # Sitzstämme
    for x0 in (11, 44):
        R(img, x0, G - 4, x0 + 9, G, "wood"); hline(img, x0, x0 + 9, G - 4, "toast_hi")
        R(img, x0, G - 4, x0 + 1, G, "toast"); px(img, x0, G - 2, "toast_lo")
    # Wimpel + Wappen an der Pergola
    pennant(img, 56, 14, f, "campfire", 9)
    crest(img, 32, 12, "campfire", f)
    outline(img)
    return img


def tavern(f):
    """Gasthaus: zwei Geschosse, Fachwerk, großer Giebel mit Gaube, Balkon, Krug-Schild, Fässer und Tisch."""
    img = blank(W, H)
    plinth(img, 6, 57, 46, seed=1)
    planks(img, 7, 34, 56, 45, "wood", "wood_lo", "toast_lo", nails=False)
    plaster(img, 6, 21, 57, 33, seed=3)
    timber(img, 6, 21, 57, 33)
    hline(img, 5, 58, 34, "wood_lo")
    # Balkon
    R(img, 22, 31, 41, 32, "wood"); hline(img, 22, 41, 29, "wood")
    for x in range(22, 42, 3):
        vline(img, x, 29, 31, "wood_lo")
    # Dach
    shingles(img, 3, 60, 4, 20, slope=2)
    R(img, 26, 8, 37, 18, "pale"); timber(img, 26, 8, 37, 18, cross=False)
    hline(img, 25, 38, 7, "roof_lo"); hline(img, 26, 37, 6, "roof"); hline(img, 28, 35, 5, "roof_hi")
    window(img, 29, 11, 6, 5, f, 5)
    chimney(img, 46, 0, 12, 5)
    # Fenster oben
    window(img, 10, 24, 6, 5, f, 0, box="pink", shutters="roof2")
    window(img, 47, 24, 6, 5, f, 1, box="gold", shutters="roof2")
    window(img, 27, 24, 4, 4, f, 6); window(img, 33, 24, 4, 4, f, 7)
    # unten
    window(img, 9, 37, 9, 6, f, 2)
    window(img, 45, 37, 9, 6, f, 3)
    big_door(img, 28, 37, 8)
    lantern(img, 25, 36, f); lantern(img, 39, 36, f, 1)

    def mug(im, cx, cy):
        R(im, cx - 2, cy - 2, cx + 1, cy + 2, "gold"); hline(im, cx - 2, cx + 1, cy - 3, "white")
        px(im, cx + 2, cy - 1, "gold_lo"); px(im, cx + 2, cy, "gold_lo"); px(im, cx + 2, cy + 1, "gold_lo")
    hang_sign(img, 55, 28, f, w=8, h=7, face=mug)
    outline(img)
    pennant(img, 9, 12, f, "tavern", 7)
    crest(img, 32, 21, "tavern", f)
    # Fässer, Tisch
    barrel(img, 4, G); barrel(img, 4, G - 6); barrel(img, 59, G)
    R(img, 19, G - 4, 25, G - 4, "wood"); vline(img, 20, G - 3, G, "wood_lo"); vline(img, 24, G - 3, G, "wood_lo")
    px(img, 21, G - 5, "gold"); px(img, 23, G - 5, "gold_lo")
    return img


def well(f):
    """Großer Dorfbrunnen: runder Steinrand, Ziegeldach auf zwei Pfosten, Kurbel, Eimer, Wasserglanz, Tränke."""
    img = blank(W, H)
    # Pfosten
    R(img, 17, 18, 19, 44, "wood"); vline(img, 19, 18, 44, "wood_lo")
    R(img, 44, 18, 46, 44, "wood"); vline(img, 46, 18, 44, "wood_lo")
    line(img, 20, 24, 24, 20, "wood"); line(img, 43, 24, 39, 20, "wood")
    # Dach
    for i in range(12):
        y = 6 + i
        a, b = 31 - 3 - i * 2, 32 + 3 + i * 2
        R(img, a, y, b, y, "roof2" if i % 3 else "roof2_lo")
        if i % 3 == 1:
            for x in range(a + (i % 2) * 2, b, 4):
                px(img, x, y, "roof2_hi")
        px(img, a, y, "roof2_hi"); px(img, b, y, "roof2_lo")
    hline(img, 6, 57, 18, "wood_lo"); hline(img, 7, 56, 19, "outline")
    px(img, 31, 4, "gold"); px(img, 32, 4, "gold"); px(img, 31, 5, "gold_lo"); px(img, 32, 5, "gold_lo")
    # Kurbel und Welle
    R(img, 20, 24, 43, 25, "wood_lo"); hline(img, 20, 43, 24, "wood")
    a = f * math.pi / 2
    px(img, 48, 24, "metal"); px(img, 48 + round(math.cos(a) * 2), 24 + round(math.sin(a) * 2), "metal_hi")
    px(img, 47, 24, "metal_lo")
    bob = (0, 1, 2, 1)[f]
    vline(img, 32, 26, 31 + bob, "pale_lo")
    R(img, 29, 32 + bob, 35, 36 + bob, "toast"); hline(img, 29, 35, 32 + bob, "metal_lo"); hline(img, 29, 35, 35 + bob, "metal_lo")
    # Steinrand rund
    for y in range(40, G + 1):
        bulge = 2 if y < 47 else (1 if y < 52 else 0)
        R(img, 11 - bulge, y, 52 + bulge, y, "stone")
    for y in range(42, G + 1, 3):
        for x in range(10 + (y // 3 % 2) * 3, 54, 6):
            vline(img, x, y - 1, y, "stone_lo"); px(img, x + 1, y - 2, "stone_hi")
        hline(img, 9, 54, y, "stone_lo")
    R(img, 8, 39, 55, 40, "stone_hi"); hline(img, 8, 55, 41, "gold_lo")
    # Wasser
    R(img, 12, 39, 51, 39, "sky_lo")
    for k in range(4):
        px(img, 14 + (f * 6 + k * 9) % 36, 39, "teal_hi")
    # Tränke rechts
    R(img, 55, 48, 62, G, "stone_lo"); R(img, 56, 49, 61, 50, "sky_lo"); px(img, 57 + f % 3, 49, "sky_hi")
    outline(img)
    # Moos und Blumen
    for x in (10, 22, 37, 50):
        px(img, x, 42, "moss"); px(img, x + 1, 43, "moss_lo")
    flowerbed(img, 1, 7, f)
    crest(img, 32, 47, "well", f)
    pennant(img, 47, 12, f, "well", 6)
    lantern(img, 15, 22, f)
    return img


def bakery(f):
    """Bäckerei: rosa Putz, Steinofen mit Kamin, gestreifte Markise, Brot im Schaufenster, Brezel-Schild."""
    img = blank(W, H)
    plinth(img, 6, 57, 47, seed=2)
    plaster(img, 6, 20, 57, 46, "pink_hi", "pink", "white", seed=4)
    timber(img, 6, 20, 57, 31, cross=False)
    # Ofen-Anbau rechts (Backstein, Glut)
    R(img, 46, 30, 58, 46, "brick")
    for y in range(31, 47, 2):
        for x in range(46 + (y // 2 % 2) * 2, 59, 4):
            px(img, x, y, "brick_lo")
    disc(img, 52, 41, 4, "outline", True); R(img, 48, 41, 56, 45, "outline")
    disc(img, 52, 41, 3, "ember", True); R(img, 49, 41, 55, 45, "ember")
    for x in range(49, 56, 2):
        px(img, x + f % 2, 43, "ember_hi"); px(img, x, 44, "fire_hi" if (x + f) % 3 == 0 else "ember_lo")
    glow_dot(img, 52.5, 43, 6, "torch", 80)
    chimney(img, 50, 4, 29, 5)
    # Dach
    shingles(img, 3, 47, 5, 19, base="roof", lo="roof_lo", hi="roof_hi", slope=2)
    R(img, 45, 27, 59, 29, "roof_lo"); hline(img, 45, 59, 27, "roof")
    # Fenster oben
    window(img, 12, 23, 6, 5, f, 0, box="gold", shutters="wood")
    window(img, 32, 23, 6, 5, f, 1, box="pink", shutters="wood")
    # Markise
    for x in range(7, 45):
        c = "white" if (x // 3) % 2 else "pink"
        vline(img, x, 32, 34, c)
        if x % 3 == 1:
            px(img, x, 35, c)
    hline(img, 6, 45, 31, "wood_lo")
    # Schaufenster mit Brot
    R(img, 9, 37, 26, 45, "wood_lo"); R(img, 10, 38, 25, 44, "lamp")
    hline(img, 10, 25, 42, "wood")
    for i, x in enumerate(range(11, 25, 4)):
        R(img, x, 40, x + 2, 41, "toast_hi" if i % 2 else "toast"); px(img, x + 1, 40, "crumb_hi")
        R(img, x + 1, 43, x + 3, 44, "toast"); px(img, x + 2, 43, "toast_hi")
    px(img, 10, 38, "lamp_hi")
    big_door(img, 31, 37, 7, "toast")

    def pretzel(im, cx, cy):
        for (dx, dy) in ((-2, -1), (-1, -2), (0, -1), (1, -2), (2, -1), (-2, 0), (2, 0), (-1, 1), (1, 1), (0, 0)):
            px(im, cx + dx, cy + dy, "toast")
        px(im, cx - 1, cy - 2, "toast_hi")
    hang_sign(img, 40, 33, f, w=6, h=6, face=pretzel)
    outline(img)
    crest(img, 25, 11, "bakery", f)
    pennant(img, 6, 13, f, "bakery", 6)
    # Brotkorb + Mehlsäcke
    R(img, 1, G - 3, 5, G, "toast_lo"); px(img, 2, G - 4, "toast_hi"); px(img, 4, G - 4, "toast")
    for x in (59, 62):
        R(img, x - 1, G - 4, x + 1, G, "paper"); px(img, x, G - 5, "paper_lo"); px(img, x, G - 2, "paper_lo")
    return img


def smithy(f):
    """Schmiede: Steinhaus mit offener Werkstatt, glühende Esse, Amboss, Werkzeugwand, Funken."""
    img = blank(W, H)
    plinth(img, 4, 40, 46, seed=3)
    R(img, 5, 22, 40, 45, "stone")
    for y in range(23, 46, 3):
        for x in range(5 + (y // 3 % 2) * 3, 41, 6):
            vline(img, x, y, y + 2, "stone_lo")
        hline(img, 5, 40, y + 2, "stone_lo")
    shingles(img, 2, 42, 8, 21, base="stone_lo", lo="stone_dk", hi="stone_hi", slope=2)
    chimney(img, 10, 1, 14, 6)
    # Fenster und Tür
    window(img, 9, 27, 7, 6, f, 0)
    window(img, 27, 27, 7, 6, f, 1, shutters="iron")
    big_door(img, 19, 36, 6, "iron", knob="metal_hi")
    # offene Werkstatt rechts unter Vordach
    R(img, 41, 28, 60, 30, "wood"); hline(img, 41, 60, 28, "toast_hi")
    for x in range(42, 61, 3):
        px(img, x, 27, "roof_lo")
    vline(img, 59, 31, G, "wood"); vline(img, 60, 31, G, "wood_lo")
    R(img, 41, 31, 58, G, "night")
    # Werkzeugwand
    for i, x in enumerate(range(43, 57, 3)):
        vline(img, x, 32, 35 + i % 2, "metal")
        px(img, x, 32, "metal_hi")
    hline(img, 42, 57, 31, "wood_lo")
    # Esse
    R(img, 43, 41, 50, G, "brick"); hline(img, 43, 50, 41, "brick_hi")
    R(img, 44, 39, 49, 40, "ember"); px(img, 45 + f % 3, 39, "fire_hi"); px(img, 47, 38, "torch_hi" if f % 2 else "torch")
    glow_dot(img, 46.5, 39, 9, "torch", 90 + 20 * (f % 2))
    # Amboss
    R(img, 52, 46, 57, 47, "iron_hi"); R(img, 53, 48, 56, 49, "iron"); R(img, 52, 50, 57, G, "wood_lo")
    px(img, 51, 46, "iron")
    if f in (1, 2):
        for k in range(4):
            px(img, 54 + (k * 3 + f) % 5 - 2, 44 - (k + f) % 3, "spark")
    outline(img)
    crest(img, 22, 18, "smithy", f)
    pennant(img, 39, 9, f, "smithy", 6)
    # Hufeisen-Schild, Eimer, Barren
    R(img, 30, 37, 35, 41, "wood"); px(img, 31, 38, "metal"); px(img, 34, 38, "metal")
    vline(img, 31, 38, 40, "metal"); vline(img, 34, 38, 40, "metal"); hline(img, 31, 34, 41, "metal")
    R(img, 1, G - 4, 3, G, "metal_lo"); hline(img, 1, 3, G - 4, "metal_hi"); px(img, 2, G - 3, "sky")
    for i in range(3):
        R(img, 61, G - i * 2 - 1, 63, G - i * 2, ("gold", "metal_hi", "bronze")[i])
    return img


def stall(f):
    """Markthalle: Holzgerüst, großes gestreiftes Dach, Theke mit Kisten voller Obst und Erz, Wimpelkette."""
    img = blank(W, H)
    # Pfosten
    for x in (7, 56):
        R(img, x, 20, x + 1, G, "wood"); vline(img, x + 1, 20, G, "wood_lo")
    # Dach: Satteldach gestreift
    for i in range(14):
        y = 6 + i
        a, b = 31 - 4 - i * 2, 32 + 4 + i * 2
        for x in range(a, b + 1):
            c = "pink" if ((x - 31) // 4) % 2 else "white"
            px(img, x, y, c if i % 4 else (c + "_lo" if c == "pink" else "pale"))
    for x in range(3, 61):
        c = "pink" if ((x - 31) // 4) % 2 else "white"
        px(img, x, 20, c)
        if x % 4 == 1:
            px(img, x, 21, c); px(img, x, 22, c if c == "pink" else "pale")
    hline(img, 3, 60, 19, "pink_lo")
    # Wimpelkette
    for i, x in enumerate(range(10, 54, 4)):
        y = 24 + round(math.sin((x - 10) / 44 * math.pi) * 2)
        c = ("gold", "sky", "mint", "violet_hi")[i % 4]
        px(img, x, y, c); px(img, x + 1, y, c); px(img, x, y + 1 + (i + f) % 2, c)
    # Rückwand mit Regal
    R(img, 9, 27, 55, 42, "wood_lo")
    hline(img, 9, 55, 33, "wood")
    for i, x in enumerate(range(11, 54, 3)):
        c = ("berry", "gold", "leaf", "sky", "pink", "clay")[i % 6]
        px(img, x, 32, c); px(img, x + 1, 32, c + "_hi" if c + "_hi" in M.PALETTE else c)
        if i % 2:
            px(img, x, 31, c)
    # Theke
    R(img, 6, 43, 57, G, "wood"); hline(img, 6, 57, 43, "toast_hi")
    for x in range(8, 57, 6):
        vline(img, x, 44, G, "wood_lo")
    # Kisten auf der Theke
    goods = [("berry", "berry_hi"), ("gold", "gold_hi"), ("leaf", "leaf_hi"), ("teal", "teal_hi"), ("clay", "clay_hi")]
    for i, (c, ch) in enumerate(goods):
        x = 10 + i * 9
        R(img, x, 38, x + 6, 42, "toast"); hline(img, x, x + 6, 42, "toast_lo")
        for k in range(5):
            px(img, x + 1 + k, 37, c); px(img, x + 1 + k, 36 + (k % 2), ch if (k + f) % 3 else c)
    # Waage + Händler-Lampe
    vline(img, 51, 34, 36, "brass"); hline(img, 49, 53, 34, "brass_hi")
    lantern(img, 32, 23, f)
    outline(img)
    crest(img, 32, 13, "stall", f)
    pennant(img, 57, 13, f, "stall", 6)
    return img


def storehouse(f):
    """Lagerhaus: hohe Scheune mit Kranbalken und Seilzug, großes Doppeltor, Kisten und Säcke."""
    img = blank(W, H)
    plinth(img, 5, 58, 49, seed=4)
    planks(img, 6, 18, 57, 48, "brick", "brick_lo", "brick_hi", step=3, nails=False)
    # Ecken
    R(img, 6, 18, 8, 48, "stone"); R(img, 55, 18, 57, 48, "stone")
    for y in range(19, 49, 3):
        px(img, 7, y, "stone_lo"); px(img, 56, y, "stone_lo")
    # Dach (Mansarde)
    shingles(img, 3, 60, 2, 17, base="roof2", lo="roof2_lo", hi="roof2_hi", slope=2)
    # Ladeluke oben mit Kranbalken
    R(img, 27, 10, 36, 19, "wood_lo"); R(img, 28, 11, 35, 19, "night")
    hline(img, 31, 31, 11, "lamp")
    hline(img, 31, 45, 9, "wood"); hline(img, 31, 45, 10, "wood_lo")
    line(img, 37, 11, 43, 10, "wood_lo")
    sw = (0, 1, 0, -1)[f]
    vline(img, 44 + sw, 11, 18, "pale_lo")
    R(img, 42 + sw, 19, 46 + sw, 22, "toast"); hline(img, 42 + sw, 46 + sw, 19, "toast_hi")
    px(img, 44 + sw, 20, "toast_lo")
    # Doppeltor
    R(img, 22, 30, 41, G, "wood")
    for x in range(23, 41, 2):
        vline(img, x, 31, G, "wood_lo")
    vline(img, 31, 30, G, "outline"); vline(img, 32, 30, G, "outline")
    line(img, 22, 31, 31, G, "toast_lo"); line(img, 41, 31, 32, G, "toast_lo")
    hline(img, 21, 42, 29, "outline"); vline(img, 21, 29, G, "outline"); vline(img, 42, 29, G, "outline")
    px(img, 29, 43, "gold"); px(img, 34, 43, "gold")
    # Fenster
    window(img, 11, 25, 6, 5, f, 0)
    window(img, 47, 25, 6, 5, f, 1)
    lantern(img, 18, 30, f); lantern(img, 45, 30, f, 1)
    outline(img)
    crest(img, 31, 25, "storehouse", f)
    pennant(img, 6, 9, f, "storehouse", 6)
    # Ware
    crate(img, 1, G, 6); crate(img, 2, G - 6, 5); crate(img, 9, G, 5)
    for x in (49, 53):
        R(img, x, G - 5, x + 3, G, "khaki"); hline(img, x, x + 3, G - 5, "khaki_hi"); px(img, x + 1, G - 6, "khaki_lo")
    barrel(img, 60, G)
    return img


def belltower(f, ring=False):
    """Glockenturm: hoher Backsteinturm, Uhr mit Goldrand, offene Glockenstube, Spitzdach mit Wetterfahne."""
    img = blank(W, H)
    plinth(img, 18, 45, 44, seed=5)
    R(img, 21, 14, 42, 43, "brick")
    for y in range(15, 44, 2):
        for x in range(21 + (y // 2 % 2) * 2, 43, 4):
            px(img, x, y, "brick_lo")
    vline(img, 21, 14, 43, "brick_hi"); vline(img, 42, 14, 43, "brick_lo")
    # Eckquader
    for y in range(15, 44, 4):
        R(img, 21, y, 22, y + 1, "stone_hi"); R(img, 41, y, 42, y + 1, "stone")
    # Uhr
    disc(img, 31.5, 25.5, 5.5, "gold")
    disc(img, 31.5, 25.5, 4.5, "pale_hi")
    for k in range(12):
        a = k * math.pi / 6
        px(img, round(31.5 + math.cos(a) * 3.6), round(25.5 + math.sin(a) * 3.6), "outline" if k % 3 == 0 else "pale_lo")
    a = f * math.pi / 2 - math.pi / 2
    line(img, 31, 25, 31 + round(math.cos(a) * 3), 25 + round(math.sin(a) * 3), "outline")
    line(img, 32, 25, 32, 23, "outline")
    px(img, 31, 25, "gold_lo")
    # Glockenstube
    R(img, 19, 4, 44, 13, "brick_lo"); R(img, 23, 5, 40, 13, "night")
    vline(img, 22, 4, 13, "brick_hi"); vline(img, 41, 4, 13, "brick")
    hline(img, 18, 45, 13, "stone_hi"); hline(img, 18, 45, 14, "gold_lo")
    sw = (0, 2, 0, -2)[f] if ring else 0
    hline(img, 23, 40, 5, "wood")
    for y in range(6, 13):
        w = 1 + (y - 6) * 2 // 3
        R(img, 31 - w + sw * (y - 5) // 7, y, 32 + w + sw * (y - 5) // 7, y, "gold" if y < 11 else "gold_lo")
        px(img, 31 - w + sw * (y - 5) // 7, y, "gold_hi")
    px(img, 31 + sw, 13, "gold_lo")
    # Spitzdach
    for y in range(0, 4):
        R(img, 29 - y * 4, y, 34 + y * 4, y, "roof" if y % 2 else "roof_lo")
    hline(img, 15, 48, 3, "roof_lo"); hline(img, 16, 47, 2, "roof")
    # Fenster + Tür
    window(img, 29, 33, 5, 5, f, 1, arch=True)
    big_door(img, 28, 47, 8)
    outline(img)
    if ring:
        for k in range(3):
            star4(img, (12, 50, 8)[k], (8, 6, 16)[k] + (f + k) % 3, 1, C("gold_hi"), "white")
        for k in range(2):
            px(img, (16, 47)[k] + (f % 2) * (1 if k else -1), 9, "gold_hi")
    lantern(img, 25, 46, f); lantern(img, 38, 46, f, 1)
    pennant(img, 45, 11, f, "belltower", 6)
    flowerbed(img, 4, 16, f); flowerbed(img, 47, 60, f + 1)
    return img


def library(f):
    """Bibliothek: Steinbau mit Säulen, hohen Bogenfenstern (bunte Buchrücken), Kuppel mit Laterne."""
    img = blank(W, H)
    plinth(img, 5, 58, 47, seed=6)
    R(img, 6, 22, 57, 46, "pale")
    for y in range(24, 46, 4):
        hline(img, 6, 57, y, "pale_lo")
    # Säulen
    for x in (7, 19, 43, 55):
        R(img, x, 22, x + 2, 46, "marble"); vline(img, x, 22, 46, "marble_hi"); vline(img, x + 2, 22, 46, "marble_lo")
        hline(img, x - 1, x + 3, 22, "marble_hi"); hline(img, x - 1, x + 3, 46, "marble_lo")
    # Gesims
    R(img, 4, 19, 59, 21, "marble"); hline(img, 4, 59, 19, "marble_hi"); hline(img, 4, 59, 21, "marble_lo")
    for x in range(5, 59, 3):
        px(img, x, 20, "marble_lo")
    # Kuppel
    disc(img, 31.5, 19, 13, "violet", True)
    for y in range(7, 19):
        for x in range(19, 45):
            if (x - 31.5) ** 2 + (y - 19) ** 2 <= 169:
                if (x - 19) % 5 == 0:
                    px(img, x, y, "violet_lo")
                elif (x - 31.5) < -7 and (x - 31.5) ** 2 + (y - 19) ** 2 > 100:
                    px(img, x, y, "violet_hi")
    R(img, 29, 2, 34, 6, "pale"); R(img, 30, 3, 33, 5, "lamp" if f % 2 else "lamp_hi"); hline(img, 28, 35, 1, "violet_lo")
    px(img, 31, 0, "gold"); px(img, 32, 0, "gold")
    glow_dot(img, 31.5, 4, 5, "lamp", 60)
    # Bogenfenster mit Bücherregalen
    for k, x in enumerate((11, 24, 35, 47)):
        if 24 <= x <= 35:
            continue
        R(img, x, 26, x + 5, 40, "wood_lo"); R(img, x + 1, 27, x + 4, 39, "lamp")
        px(img, x, 26, "outline"); px(img, x + 5, 26, "outline")
        for row in (30, 35, 39):
            hline(img, x + 1, x + 4, row, "wood")
            for i in range(4):
                c = ("berry", "sky", "leaf", "gold", "violet_hi", "clay")[(i + row + k) % 6]
                vline(img, x + 1 + i, row - 3, row - 1, c)
        if (f + k) % 4 == 0:
            px(img, x + 1, 27, "white")
    big_door(img, 27, 33, 10, "wood")
    steps(img, 32, 6, 2, "marble")
    outline(img)
    crest(img, 31, 27, "library", f)
    pennant(img, 56, 11, f, "library", 7)
    lantern(img, 24, 30, f); lantern(img, 40, 30, f, 1)
    # Bücherstapel und Eule
    for i, c in enumerate(("berry", "sky", "gold")):
        R(img, 0, G - i * 2 - 1, 4, G - i * 2, c)
    R(img, 59, G - 4, 62, G, "wood"); R(img, 60, G - 8, 62, G - 5, "toast_lo")
    px(img, 60, G - 7, "gold_hi" if f != 3 else "toast_lo"); px(img, 62, G - 7, "gold_hi" if f != 3 else "toast_lo")
    return img


def windmill(f):
    """Windmühle: hoher gemauerter Turm, Holzkappe, vier große Gitter-Flügel (drehen sich über die 4 Bilder), Galerie."""
    img = blank(W, H)
    plinth(img, 14, 49, 48, seed=7)
    for y in range(20, 48):
        k = (y - 20) * 6 // 28
        R(img, 22 - k, y, 41 + k, y, "plaster")
        if y % 3 == 0:
            hline(img, 22 - k, 41 + k, y, "plaster_lo")
            for x in range(22 - k + (y // 3 % 2) * 3, 42 + k, 6):
                px(img, x, y - 1, "plaster_lo")
        px(img, 22 - k, y, "pale_hi"); px(img, 41 + k, y, "stone_lo")
    # Galerie
    R(img, 12, 38, 51, 39, "wood"); hline(img, 12, 51, 35, "wood"); hline(img, 12, 51, 40, "wood_lo")
    for x in range(12, 52, 3):
        vline(img, x, 35, 38, "wood_lo")
    # Kappe (Holz, gewölbt)
    for i in range(9):
        y = 12 + i
        w = 4 + round(math.sqrt(i) * 5)
        R(img, 31 - w, y, 32 + w, y, "wood" if i % 3 else "wood_lo")
        px(img, 31 - w, y, "toast_hi")
    hline(img, 15, 48, 21, "outline")
    vline(img, 31, 9, 11, "metal"); px(img, 32, 9, "gold")
    window(img, 25, 26, 3, 4, f, 0, cross=False)
    window(img, 36, 26, 3, 4, f, 1, cross=False)
    big_door(img, 28, 44, 8)
    lantern(img, 24, 41, f)
    # Flügel (vor dem Umriss, damit sie eine Kante bekommen)
    hx, hy = 31.5, 18.5
    for s_ in range(4):
        a = s_ * math.pi / 2 + f * math.pi / 8 + 0.25
        ca, sa = math.cos(a), math.sin(a)
        for y in range(H):
            for x in range(W):
                rx, ry = x + 0.5 - hx, y + 0.5 - hy
                u = rx * ca + ry * sa
                v = -rx * sa + ry * ca
                if 1 <= u <= 22 and abs(v) < 0.75:
                    px(img, x, y, "wood_lo")
                elif 5 <= u <= 22 and 0.75 <= v <= 5:
                    edge = v > 4.2 or u > 21.2 or u < 5.8
                    px(img, x, y, "wood" if edge or int(u) % 3 == 0 else ("pale" if int(v * 2) % 3 else "pale_hi"))
    disc(img, hx, hy, 2.2, "brass"); px(img, 31, 18, "brass_hi")
    outline(img)
    # Säcke + Kiste
    for x in (5, 9):
        R(img, x - 1, G - 4, x + 2, G, "paper"); px(img, x, G - 5, "paper_lo"); px(img, x + 1, G - 2, "paper_lo")
    crate(img, 55, G, 6)
    pennant(img, 50, 27, f, "windmill", 7)
    crest(img, 31, 31, "windmill", f)
    return img


def bank(f):
    """Bank: Marmortempel mit Giebel und Goldmünze, sechs Säulen, Treppe, Tresortür, Goldsäckchen."""
    img = blank(W, H)
    steps(img, 31, 22, 3, "marble")
    R(img, 6, 44, 57, 50, "marble"); hline(img, 6, 57, 44, "marble_hi"); hline(img, 6, 57, 45, "gold")
    R(img, 9, 22, 54, 43, "marble_lo")
    # Säulen
    for x in (9, 17, 25, 36, 44, 52):
        R(img, x, 22, x + 2, 43, "marble_hi" if x < 31 else "marble")
        vline(img, x + 1, 23, 42, "marble"); vline(img, x + 2, 22, 43, "marble_lo")
        hline(img, x - 1, x + 3, 22, "marble_hi"); hline(img, x - 1, x + 3, 43, "marble")
    # Gebälk + Giebel
    R(img, 5, 18, 58, 21, "marble"); hline(img, 5, 58, 18, "marble_hi"); hline(img, 5, 58, 21, "gold_lo")
    for i in range(12):
        y = 17 - i
        R(img, 5 + i * 2 + 1, y, 58 - i * 2 - 1, y, "marble")
        px(img, 5 + i * 2 + 1, y, "marble_hi"); px(img, 58 - i * 2 - 1, y, "marble_lo")
    for i in range(10):
        y = 16 - i
        a, b = 9 + i * 2 + 2, 54 - i * 2 - 2
        if a < b:
            R(img, a, y, b, y, "marble_lo")
    # Münze im Giebel
    disc(img, 31.5, 12, 3.6, "gold"); disc(img, 31.5, 12, 2.4, "gold_hi")
    vline(img, 31, 10, 14, "gold_lo"); vline(img, 32, 10, 14, "gold_lo")
    star4(img, 34, 8 + (f % 2), 1 if f % 2 else 0, C("gold_hi"), "white")
    # Tresortür
    R(img, 27, 26, 36, 43, "outline")
    disc(img, 31.5, 34, 4, "metal"); disc(img, 31.5, 34, 2.5, "metal_lo")
    a = f * math.pi / 2
    line(img, 31, 34, 31 + round(math.cos(a) * 2), 34 + round(math.sin(a) * 2), "gold_hi")
    R(img, 28, 27, 35, 28, "metal_lo")
    # Fenster mit Goldgitter
    for x in (13, 47):
        R(img, x, 28, x + 3, 37, "lamp"); vline(img, x + 1, 28, 37, "gold_lo"); hline(img, x, x + 3, 32, "gold_lo")
        px(img, x, 28, "lamp_hi")
    outline(img)
    pennant(img, 57, 10, f, "bank", 7)
    lantern(img, 21, 26, f); lantern(img, 41, 26, f, 1)
    # Goldsäckchen
    for x in (1, 59):
        R(img, x, G - 4, x + 3, G, "khaki"); px(img, x + 1, G - 5, "gold"); px(img, x + 1, G - 2, "gold")
    for k in range(2):
        if (f + k) % 2 == 0:
            star4(img, (4, 60)[k], G - 7, 1, C("gold_hi"), "white")
    return img


def cardshop(f):
    """Kartenladen: Türkis-Laden, lila Dach mit Gaube, großes Schaufenster mit leuchtenden Karten, Karten-Schild."""
    img = blank(W, H)
    plinth(img, 5, 58, 48, seed=8)
    planks(img, 6, 20, 57, 47, "teal", "teal_lo", "teal_hi", step=3, nails=False)
    shingles(img, 3, 60, 4, 19, base="violet", lo="violet_lo", hi="violet_hi", slope=2)
    R(img, 26, 7, 37, 17, "teal_lo"); hline(img, 25, 38, 6, "violet_lo"); hline(img, 26, 37, 5, "violet")
    window(img, 29, 10, 6, 5, f, 4)
    # Leuchtschrift-Leiste
    R(img, 9, 22, 54, 26, "outline")
    for i, x in enumerate(range(11, 53, 3)):
        c = ("pink_hi", "gold_hi", "sky_hi", "mint_hi")[(i + f) % 4]
        px(img, x, 24, c); px(img, x + 1, 24, c)
    glow_dot(img, 31.5, 24, 14, "pink", 35)
    # Schaufenster mit Karten
    R(img, 8, 30, 38, 45, "wood_lo"); R(img, 9, 31, 37, 44, "night")
    rar = ("stone_hi", "sky", "violet_hi", "gold", "pink_hi")
    for i in range(5):
        x = 10 + i * 6
        y = 33 + (1 if i % 2 else 0)
        R(img, x, y, x + 4, y + 7, "outline")
        R(img, x + 1, y + 1, x + 3, y + 6, rar[i])
        px(img, x + 2, y + 3, "white")
        if (i + f) % 5 == 0:
            star4(img, x + 2, y - 1, 1, C("white"), "white")
    hline(img, 9, 37, 42, "wood")
    for i in range(3):
        R(img, 12 + i * 9, 43, 16 + i * 9, 44, ("berry", "sky", "gold")[i])
    glow_dot(img, 23, 38, 12, "violet_hi", 40 + 15 * (f % 2))
    big_door(img, 44, 33, 8, "violet_lo")
    window(img, 46, 35, 4, 3, f, 2, cross=False)
    outline(img)
    crest(img, 48, 29, "cardshop", f)
    pennant(img, 5, 10, f, "cardshop", 7)
    # Karten-Hängeschild
    sw = (0, 1, 0, -1)[f]
    hline(img, 57, 63, 29, "metal_lo")
    R(img, 58 + sw, 31, 62 + sw, 38, "outline"); R(img, 59 + sw, 32, 61 + sw, 37, "pink")
    px(img, 60 + sw, 34, "gold_hi"); vline(img, 59, 30, 30, "metal"); vline(img, 61, 30, 30, "metal")
    # Kartenkisten
    R(img, 0, G - 4, 4, G, "violet_lo"); hline(img, 0, 4, G - 4, "violet_hi")
    return img


def observatory(f):
    """Sternwarte: Steinsockel-Turm, große Kuppel mit Spalt, Fernrohr, Sterne glitzern, Planeten-Wappen."""
    img = blank(W, H)
    plinth(img, 8, 55, 44, seed=9)
    R(img, 10, 24, 53, 43, "stone")
    for y in range(25, 44, 3):
        for x in range(10 + (y // 3 % 2) * 3, 54, 6):
            vline(img, x, y, y + 1, "stone_lo")
        hline(img, 10, 53, y + 2, "stone_lo")
    hline(img, 8, 55, 23, "stone_hi"); hline(img, 8, 55, 24, "gold_lo")
    # Kuppel
    disc(img, 31.5, 23, 16, "iron", True)
    for y in range(7, 23):
        for x in range(15, 49):
            d = (x - 31.5) ** 2 + (y - 23) ** 2
            if d <= 256:
                if (x - 31.5) < -6 and d > 140:
                    px(img, x, y, "iron_hi")
                elif (x - 31.5) > 8:
                    px(img, x, y, "iron_lo")
                if abs(x - 31.5) in (8.5, 15.5) or y in (12, 18):
                    px(img, x, y, "iron_lo")
    # Spalt + Fernrohr
    R(img, 30, 8, 33, 22, "night")
    for k in range(3):
        px(img, 31, 10 + k * 4, "star_hi" if (f + k) % 2 else "star")
    for i in range(14):
        x, y = 32 + i, 17 - i
        R(img, x, y, x + 1, y + 1, "brass")
        px(img, x, y, "brass_hi")
    R(img, 45, 2, 48, 4, "brass_lo"); px(img, 47, 2, "sky_hi")
    # Fenster und Tür
    window(img, 15, 29, 5, 5, f, 0, arch=True, light="sky_lo")
    window(img, 44, 29, 5, 5, f, 1, arch=True, light="sky_lo")
    big_door(img, 27, 34, 9, "violet_lo")
    outline(img)
    # Planeten-Wappen
    crest(img, 31, 29, "observatory", f)
    pennant(img, 12, 16, f, "observatory", 6)
    lantern(img, 22, 33, f); lantern(img, 41, 33, f, 1)
    for k in range(4):
        sx, sy = ((4, 6), (58, 10), (52, 2), (8, 18))[k]
        star4(img, sx, sy, 1 if (f + k) % 2 == 0 else 0, C("star_hi"), "white")
    # Globus
    disc(img, 59, G - 4, 3, "sky"); px(img, 58, G - 5, "leaf"); px(img, 60, G - 3, "leaf")
    R(img, 58, G - 1, 60, G, "brass")
    return img


def greenhouse(f, bloom=False):
    """Gewächshaus: großer Glasbau mit Metallsprossen und Rundgiebel, Pflanzen innen, Töpfe davor."""
    img = blank(W, H)
    plinth(img, 5, 58, 48, seed=10)
    glass, glass_hi, glass_lo = "#24485a", "#3a6e80", "#1a3040"
    RC(img, 6, 24, 57, 47, glass)
    for x in range(6, 58):
        top = 24 - round(math.sqrt(max(0, 1 - ((x - 31.5) / 26) ** 2)) * 16)
        RC(img, x, top, x, 24, glass)
    # Pflanzen innen
    cols = ["pink", "gold", "teal_hi", "clay", "violet_hi", "berry"]
    for k, x in enumerate(range(10, 55, 4)):
        h = 9 + (k * 7) % 8
        sway = (0, 1, 0, -1)[(f + k) % 4] if k % 2 else 0
        for y in range(46, 46 - h, -1):
            px(img, x + (sway if y < 46 - h // 2 else 0), y, "moss_lo" if y > 42 else "moss")
        px(img, x - 1, 42 - h // 3, "leaf"); px(img, x + 1, 41 - h // 3, "leaf_hi")
        px(img, x - 1, 38 - h // 2, "leaf")
        bx, by = x + sway, 45 - h
        c = cols[(k + (f if bloom else 0)) % 6]
        if bloom or k % 2 == 0:
            for (dx, dy) in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
                px(img, bx + dx, by + dy, c)
            px(img, bx, by, "white" if bloom else c)
    # Kletterpflanze oben
    for x in range(12, 52, 3):
        y = 24 - round(math.sqrt(max(0, 1 - ((x - 31.5) / 26) ** 2)) * 16) + 2
        px(img, x, y, "leaf"); px(img, x + 1, y + 1, "moss")
    # Töpfe-Bank
    R(img, 8, 45, 55, 46, "wood")
    # Sprossen
    for x in (6, 14, 22, 30, 33, 41, 49, 57):
        top = 24 - round(math.sqrt(max(0, 1 - ((x - 31.5) / 26) ** 2)) * 16)
        vline(img, x, top, 47, "metal_hi" if x not in (30, 33) else "metal")
    for y in (24, 35):
        hline(img, 6, 57, y, "metal_hi")
    for x in range(6, 58):
        top = 24 - round(math.sqrt(max(0, 1 - ((x - 31.5) / 26) ** 2)) * 16)
        px(img, x, top, "metal_hi")
    # Tür
    RC(img, 27, 36, 36, 47, glass_lo); vline(img, 27, 36, 47, "metal_hi"); vline(img, 36, 36, 47, "metal_hi")
    hline(img, 27, 36, 36, "metal_hi"); vline(img, 31, 37, 47, "metal"); vline(img, 32, 37, 47, "metal")
    px(img, 30, 42, "gold"); px(img, 33, 42, "gold")
    outline(img)
    # Glanz zieht über das Glas
    gx = 8 + f * 12
    for k in range(6):
        px(img, gx + k, 44 - k * 3, "white", 140); px(img, gx + k + 1, 44 - k * 3, "white", 70)
    # Wetterfahne + Wappen
    vline(img, 31, 4, 8, "metal"); R(img, 32 + (f % 2), 4, 35 + (f % 2), 5, "gold")
    crest(img, 31, 14, "greenhouse", f)
    pennant(img, 3, 40, f, "greenhouse", 8)
    # Töpfe davor
    for i, x in enumerate((44, 49, 54, 59)):
        R(img, x, G - 3, x + 3, G, "clay"); hline(img, x, x + 3, G - 3, "clay_hi")
        px(img, x + 1, G - 4, "leaf"); px(img, x + 2, G - 5, cols[(i + f) % 6] if bloom else "leaf_hi")
    if bloom:
        for k in range(3):
            star4(img, 12 + k * 18, 6 + (f + k) % 3 * 2, 1, C("pink_hi"), "white")
    return img


def wishwell(f):
    """Wunschbrunnen: verzierter Rundbrunnen mit Bogen, leuchtendes Wasser, Münzen glitzern, Wunschzettel."""
    img = blank(W, H)
    # Bogen
    for a_i in range(0, 181, 3):
        a = math.radians(a_i)
        for r in (19, 20, 21):
            x = 31.5 + math.cos(a) * r
            y = 34 - math.sin(a) * r * 1.2
            px(img, round(x), round(y), "marble" if r != 21 else "marble_hi")
    for x in (11, 12, 51, 52):
        vline(img, x, 34, 44, "marble")
    # Wunschzettel am Bogen
    for k, a_i in enumerate((40, 70, 110, 140)):
        a = math.radians(a_i)
        x = round(31.5 + math.cos(a) * 18); y = round(34 - math.sin(a) * 18 * 1.2) + 1
        vline(img, x, y, y + 2, "paper_lo")
        R(img, x - 1, y + 3 + (f + k) % 2, x + 1, y + 5 + (f + k) % 2, ("pink_hi", "sky_hi", "gold_hi", "mint_hi")[k])
    # Stern oben
    star4(img, 31, 7, 2 if f % 2 else 1, C("gold_hi"), "white")
    glow_dot(img, 31.5, 7.5, 6, "gold", 70)
    # Becken
    for y in range(42, G + 1):
        bulge = 3 if y < 48 else (2 if y < 52 else 1)
        R(img, 8 - bulge, y, 55 + bulge, y, "marble")
    for y in range(45, G + 1, 3):
        hline(img, 6, 57, y, "marble_lo")
        for x in range(7 + (y // 3 % 2) * 4, 57, 8):
            vline(img, x, y - 2, y - 1, "marble_lo")
    R(img, 4, 41, 59, 42, "marble_hi"); hline(img, 4, 59, 43, "gold")
    # Wasser leuchtet
    R(img, 7, 40, 56, 40, "sky")
    for k in range(5):
        px(img, 8 + (f * 7 + k * 10) % 48, 40, "sky_hi")
    glow_dot(img, 31.5, 38, 18, "sky", 50 + 15 * (f % 2))
    # Fontäne
    for i in range(10):
        y = 39 - i
        px(img, 31 + (1 if i > 6 and f % 2 else 0), y, "sky_hi" if i % 2 else "white", 200)
    for k in range(4):
        dx = (-3, -2, 2, 3)[k]
        px(img, 31 + dx + (f % 2) * (1 if dx > 0 else -1), 31 + abs(dx) + (f + k) % 2, "sky_hi", 180)
    outline(img)
    crest(img, 31, 48, "wishwell", f)
    pennant(img, 53, 26, f, "wishwell", 7)
    # Münzen davor
    for x in (2, 5, 58, 61):
        px(img, x, G, "gold"); px(img, x + 1, G, "gold_lo")
    star4(img, (3, 59, 6, 62)[f], G - 2, 1, C("gold_hi"), "white")
    return img


def townhall(f):
    """Rathaus: breiter Bau mit Mittelturm und Uhr, rotes Dach, Balkon mit Fahnen, Treppe, Säulen am Eingang."""
    img = blank(W, H)
    plinth(img, 3, 60, 47, seed=11)
    plaster(img, 4, 25, 59, 46, "pale", "pale_lo", "pale_hi", seed=7)
    # Flügel-Dächer
    shingles(img, 1, 24, 15, 24, base="roof", lo="roof_lo", hi="roof_hi", slope=1)
    shingles(img, 39, 62, 15, 24, base="roof", lo="roof_lo", hi="roof_hi", slope=1)
    # Mittelturm
    R(img, 23, 10, 40, 46, "pale_hi")
    vline(img, 23, 10, 46, "pale"); vline(img, 40, 10, 46, "pale_lo")
    for y in range(12, 46, 4):
        R(img, 23, y, 24, y + 1, "stone_hi"); R(img, 39, y, 40, y + 1, "stone")
    for y in range(0, 10):
        R(img, 31 - 1 - y, y, 32 + 1 + y, y, "roof" if y % 2 else "roof_lo")
    hline(img, 20, 43, 9, "roof_lo")
    px(img, 31, 0, "gold"); px(img, 32, 0, "gold")
    # Uhr
    disc(img, 31.5, 16, 4.5, "gold"); disc(img, 31.5, 16, 3.5, "pale_hi")
    a = f * math.pi / 2 - math.pi / 2
    line(img, 31, 16, 31 + round(math.cos(a) * 2), 16 + round(math.sin(a) * 2), "outline")
    vline(img, 32, 14, 16, "outline")
    # Balkon
    R(img, 22, 29, 41, 30, "stone"); hline(img, 22, 41, 26, "stone_hi")
    for x in range(22, 42, 2):
        vline(img, x, 27, 28, "stone_lo")
    window(img, 28, 22, 8, 4, f, 4)
    # Fahnen am Balkon
    for k, x in enumerate((24, 39)):
        vline(img, x, 17, 26, "metal_lo")
        sw = (0, 1, 0, -1)[(f + k) % 4]
        RC(img, x + (1 if k == 0 else -3), 18, x + (3 if k == 0 else -1), 23 + (1 if sw > 0 else 0), FLAG["townhall"])
        px(img, x + (1 if k == 0 else -1), 18, "gold")
    # Fenster in den Flügeln
    for k, x in enumerate((7, 15, 45, 53)):
        window(img, x, 29, 4, 6, f, k, arch=True)
        window(img, x, 39, 4, 4, f, k + 4)
    # Eingang mit Säulen
    for x in (25, 37):
        R(img, x, 33, x + 1, 46, "marble"); vline(img, x, 33, 46, "marble_hi")
    big_door(img, 28, 36, 8, "roof_lo")
    steps(img, 31, 7, 3, "stone")
    outline(img)
    pennant(img, 3, 8, f, "townhall", 7)
    lantern(img, 21, 34, f); lantern(img, 42, 34, f, 1)
    flowerbed(img, 0, 8, f); flowerbed(img, 55, 63, f + 1)
    return img


NAMES = ["campfire", "tavern", "well", "bakery", "smithy", "stall", "storehouse", "belltower", "library", "windmill",
         "bank", "cardshop", "observatory", "greenhouse", "wishwell", "townhall"]
FPS = {"campfire": 8, "tavern": 2, "well": 3, "bakery": 3, "smithy": 6, "stall": 3, "storehouse": 3, "belltower": 1,
       "library": 2, "windmill": 6, "bank": 3, "cardshop": 4, "observatory": 2, "greenhouse": 2, "wishwell": 4,
       "townhall": 2}


def add_grand(sheets):
    old = R14.G
    R14.G = G  # Helfer aus Runde 14 (Türen, Blumen) rechnen mit dem Boden des Bildes
    try:
        frames, anims = [], {}
        for n in NAMES:
            anims[n] = (list(range(len(frames), len(frames) + 4)), FPS[n])
            frames += [globals()[n](f) for f in range(4)]
        anims["belltower_ring"] = (list(range(len(frames), len(frames) + 4)), 8)
        frames += [belltower(f, ring=True) for f in range(4)]
        anims["greenhouse_bloom"] = (list(range(len(frames), len(frames) + 4)), 2)
        frames += [greenhouse(f, bloom=True) for f in range(4)]
        import sprites_steinbruch  # Runde 34: Steinbruch und Sägewerk (laufen = animiert, sonst still)
        sprites_steinbruch.add_frames(frames, anims)
        sheets["env_grand"] = sheet(frames, W, H, anims)
    finally:
        R14.G = old


if __name__ == "__main__":
    sh = {}
    add_grand(sh)
    img, fw, fh, an = sh["env_grand"]
    from PIL import Image
    names = list(an)
    cols = 6
    rows = (len(names) + cols - 1) // cols
    out = Image.new("RGBA", (cols * (fw + 4), rows * (fh + 4)), (70, 60, 100, 255))
    for i, n in enumerate(names):
        fr = an[n]["frames"][0]
        tile = img.crop((fr * fw, 0, fr * fw + fw, fh))
        out.paste(tile, ((i % cols) * (fw + 4) + 2, (i // cols) * (fh + 4) + 2), tile)
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save("/tmp/env_grand.png")
