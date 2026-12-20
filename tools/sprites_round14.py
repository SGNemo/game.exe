"""Runde 11 (Polish "Dorf schöner"): detailreichere Dorf-Gebäude.

Die alten 32x32-Gebäude aus Runde 1/2 (Sheet `env`) bleiben unverändert im Sheet; das Spiel zeichnet aber
bevorzugt die neuen, größeren Fassungen aus dem Sheet `env_detail` (48x40, Boden = unterste Reihe, Mitte x 24):
Fachwerk, Schindeldächer, Fensterrahmen mit Blumenkästen, Schilder, kleine Dinge vor der Tür und je 4 Bilder
Animation (Fenster flackern, Schild schaukelt, Glut, Flügel, Glitzer).

Namen = Gebäude-Ids aus src/data/village.ts: tavern, smithy, stall, campfire, well, library, storehouse, bakery,
windmill (Flügel drehen sich im Bild), bank, cardshop, observatory, belltower, belltower_ring (Glocke schwingt).
Wird von make_sprites.main() nach Runde 13 aufgerufen: add_round14(sheets).
"""
import math

import make_sprites as M
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round9 import C, px, blend, star4
from sprites_round11 import glow_dot, flame
import sprites_round13  # noqa: F401  (Messing-Farben in der Palette)

W, H = 48, 40
G = 39  # Bodenreihe


# ------------------------------------------------------------------ Helfer
def R(img, x0, y0, x1, y1, c, a=255):
    col = C(c, a)
    for y in range(max(0, y0), min(img.height - 1, y1) + 1):
        for x in range(max(0, x0), min(img.width - 1, x1) + 1):
            img.putpixel((x, y), col)


def hline(img, x0, x1, y, c):
    R(img, x0, y, x1, y, c)


def vline(img, x, y0, y1, c):
    R(img, x, y0, x, y1, c)


def lit(f, k):
    """Fenster-Licht flackert ganz leicht, je Fenster versetzt."""
    return ("lamp", "lamp_hi", "lamp", "lamp_lo")[(f + k * 3) % 4] if (f + k) % 3 == 0 else "lamp"


def stone_base(img, x0, x1, y0, seed=0):
    """Sockel aus unregelmäßigen Steinen bis zum Boden."""
    R(img, x0, y0, x1, G, "stone")
    hline(img, x0, x1, y0, "stone_hi")
    for y in range(y0 + 2, G + 1, 2):
        off = ((y // 2) + seed) % 3
        for x in range(x0 + off, x1 + 1, 4 + (y + seed) % 2):
            px(img, x, y, "stone_lo")
        for x in range(x0 + (off + 2) % 4, x1 + 1, 7):
            px(img, x, y - 1, "stone_hi")
    vline(img, x1, y0, G, "stone_lo")


def planks(img, x0, y0, x1, y1, base="wall", lo="wall_lo", hi="wall_hi", step=3, nails=True):
    R(img, x0, y0, x1, y1, base)
    for y in range(y0 + step - 1, y1 + 1, step):
        hline(img, x0, x1, y, lo)
        if nails:
            for x in range(x0 + 2 + (y // step) % 3, x1, 6):
                px(img, x, y - 1, hi)
    vline(img, x0, y0, y1, hi)


def plaster(img, x0, y0, x1, y1, base="pale", lo="pale_lo", hi="pale_hi", seed=0):
    R(img, x0, y0, x1, y1, base)
    for i in range((x1 - x0) * (y1 - y0) // 14):
        x = x0 + (i * 7 + seed * 5 + (i * i) % 5) % (x1 - x0 + 1)
        y = y0 + (i * 3 + seed + (i * 11) % 7) % (y1 - y0 + 1)
        px(img, x, y, lo if i % 3 else hi)


def timber(img, x0, y0, x1, y1, beam="wood", cross=True):
    """Fachwerk-Balken über einer Putzwand."""
    hline(img, x0, x1, y0, beam); hline(img, x0, x1, y1, beam)
    xs = list(range(x0, x1 + 1, 7))
    if xs[-1] != x1:
        xs.append(x1)
    for x in xs:
        vline(img, x, y0, y1, beam)
    if cross:
        for a, b in zip(xs, xs[1:]):
            if (a // 7) % 2 == 0 and b - a >= 5:
                n = y1 - y0
                for i in range(n + 1):
                    px(img, a + round(i * (b - a) / n), y0 + i, beam)


def shingles(img, x0, x1, y0, y1, base="roof", lo="roof_lo", hi="roof_hi", slope=1, apex=None):
    """Satteldach mit Schindel-Reihen. Breite unten x0..x1, oben schmaler (slope Pixel je Reihe)."""
    for y in range(y1, y0 - 1, -1):
        k = (y1 - y) * slope
        a, b = x0 + k, x1 - k
        if apex is not None:
            a, b = max(a, apex[0]), min(b, apex[1]) if (y1 - y) * slope > (x1 - x0) // 2 else b
        if a > b:
            continue
        row = (y1 - y) % 3
        R(img, a, y, b, y, base if row else lo)
        if row == 1:
            for x in range(a + (y % 2) * 2, b + 1, 4):
                px(img, x, y, lo)
        if row == 2:
            for x in range(a + 1 + (y % 2) * 2, b + 1, 4):
                px(img, x, y, hi)
        px(img, a, y, hi)
        px(img, b, y, lo)
    hline(img, x0 - 1, x1 + 1, y1 + 1, "outline")


def window(img, x, y, w, h, f, k=0, box=None, shutters=None, arch=False, cross=True, light=None):
    """Fenster mit Holzrahmen, Sprosse, Sims; optional Blumenkasten und Fensterläden."""
    R(img, x - 1, y - 1, x + w, y + h, "wood_lo")
    glass = light or lit(f, k)
    R(img, x, y, x + w - 1, y + h - 1, glass)
    px(img, x, y, "lamp_hi")
    if arch:
        px(img, x - 1, y - 1, "outline"); px(img, x + w, y - 1, "outline")
        hline(img, x, x + w - 1, y - 2, "wood_lo")
    if cross:
        if w >= 3:
            vline(img, x + w // 2, y, y + h - 1, "wood")
        if h >= 4:
            hline(img, x, x + w - 1, y + h // 2, "wood")
    hline(img, x - 2, x + w + 1, y + h, "pale_lo")
    hline(img, x - 2, x + w + 1, y + h + 1, "outline")
    if shutters:
        R(img, x - 3, y - 1, x - 2, y + h - 1, shutters); R(img, x + w + 1, y - 1, x + w + 2, y + h - 1, shutters)
        px(img, x - 3, y + 1, "outline"); px(img, x + w + 2, y + 1, "outline")
    if box:
        R(img, x - 1, y + h + 1, x + w, y + h + 2, "wood")
        for i in range(w + 2):
            px(img, x - 1 + i, y + h, ("moss", box, "moss_lo", box)[(i + f // 2) % 4])
        px(img, x + i % 2, y + h - 1, "moss")


def door(img, x, y, w, h, col="wood", arch=True, knob="gold"):
    R(img, x, y, x + w - 1, G, col)
    for i in range(x + 1, x + w - 1, 2):
        vline(img, i, y + 1, G, "wood_lo" if col == "wood" else "outline")
    R(img, x - 1, y - 1, x - 1, G, "outline"); R(img, x + w, y - 1, x + w, G, "outline")
    if arch:
        hline(img, x, x + w - 1, y - 1, "outline")
        px(img, x, y, "outline"); px(img, x + w - 1, y, "outline")
    else:
        hline(img, x - 1, x + w, y - 1, "outline")
    px(img, x + w - 2, y + (G - y) // 2, knob)
    hline(img, x - 1, x + w, G, "stone_hi")


def chimney(img, x, y0, y1, w=4):
    R(img, x, y0, x + w - 1, y1, "brick")
    for y in range(y0 + 1, y1 + 1, 2):
        for xx in range(x + (y // 2) % 2, x + w, 2):
            px(img, xx, y, "brick_lo")
    hline(img, x - 1, x + w, y0, "stone_hi"); hline(img, x - 1, x + w, y0 + 1, "stone")


def barrel(img, x, y):
    """Fass, Fuß bei (x, y), 5 breit, 6 hoch."""
    R(img, x - 2, y - 5, x + 2, y, "wood")
    vline(img, x - 2, y - 4, y - 1, "wood_lo"); vline(img, x + 2, y - 4, y - 1, "wood_lo")
    hline(img, x - 2, x + 2, y - 4, "metal_lo"); hline(img, x - 2, x + 2, y - 1, "metal_lo")
    px(img, x - 1, y - 3, "toast_hi")


def crate(img, x, y, s=5):
    R(img, x, y - s + 1, x + s - 1, y, "toast")
    R(img, x, y - s + 1, x + s - 1, y - s + 1, "toast_hi")
    for i in range(s):
        px(img, x + i, y - i, "toast_lo")
    vline(img, x, y - s + 1, y, "toast_lo"); vline(img, x + s - 1, y - s + 1, y, "toast_lo")


def flowers(img, x0, x1, f, cols=("pink", "gold", "violet_hi", "sky_hi")):
    for i, x in enumerate(range(x0, x1 + 1, 2)):
        px(img, x, G, "moss_lo"); px(img, x, G - 1, "moss")
        if (i + f // 2) % 3 != 2:
            px(img, x, G - 2, cols[i % len(cols)])


def hang_sign(img, x, y, f, w=9, h=6, face=None):
    """Schild an einem Arm, schaukelt über f."""
    hline(img, x - 1, x + w + 1, y, "metal_lo")
    sw = (0, 1, 0, -1)[f % 4]
    vline(img, x + 1, y + 1, y + 2, "metal"); vline(img, x + w - 1, y + 1, y + 2, "metal")
    R(img, x + sw, y + 3, x + w + sw, y + 3 + h, "wood")
    R(img, x + 1 + sw, y + 4, x + w - 1 + sw, y + 2 + h, "toast_hi")
    hline(img, x + sw, x + w + sw, y + 3 + h, "wood_lo")
    if face:
        face(img, x + sw + w // 2, y + 3 + h // 2 + 1)


# ------------------------------------------------------------------ Gebäude
def tavern(f):
    img = blank(W, H)
    stone_base(img, 5, 42, 34, seed=1)
    # Erdgeschoss Holz, Obergeschoss Fachwerk (springt etwas vor)
    planks(img, 6, 24, 41, 33, "wood", "wood_lo", "toast_lo", nails=False)
    plaster(img, 5, 14, 42, 23, seed=3)
    timber(img, 5, 14, 42, 23)
    hline(img, 4, 43, 24, "wood_lo")
    # Dach mit Gaube
    shingles(img, 3, 44, 3, 13, slope=2)
    R(img, 20, 6, 27, 12, "pale"); hline(img, 19, 28, 5, "roof_lo"); hline(img, 20, 27, 4, "roof")
    window(img, 22, 8, 4, 3, f, 5, cross=True)
    chimney(img, 34, 1, 9)
    # Fenster oben mit Blumenkästen, unten große warme Fenster
    window(img, 9, 16, 5, 5, f, 0, box="pink", shutters="roof2")
    window(img, 33, 16, 5, 5, f, 1, box="gold", shutters="roof2")
    window(img, 8, 27, 7, 5, f, 2)
    window(img, 31, 27, 7, 5, f, 3)
    door(img, 21, 27, 6, 12)
    # Laterne über der Tür
    px(img, 24, 25, "metal"); R(img, 23, 26, 25, 26, "lamp_hi" if f % 2 else "lamp")
    # Schild mit Krug
    def mug(im, cx, cy):
        R(im, cx - 2, cy - 2, cx + 1, cy + 1, "gold"); hline(im, cx - 2, cx + 1, cy - 3, "white")
        px(im, cx + 2, cy - 1, "gold_lo"); px(im, cx + 2, cy, "gold_lo")
    hang_sign(img, 39, 21, f, w=7, h=6, face=mug)
    outline(img)
    barrel(img, 4, G); barrel(img, 45, G)
    glow_dot(img, 24, 26, 5, "lamp", 60 + 20 * (f % 2))
    return img


def smithy(f):
    img = blank(W, H)
    stone_base(img, 4, 30, 30, seed=2)
    # Steinhaus mit dicken Mauern
    R(img, 5, 16, 30, 29, "stone")
    for y in range(17, 30, 3):
        for x in range(5 + (y // 3 % 2) * 3, 31, 6):
            vline(img, x, y, y + 2, "stone_lo")
        hline(img, 5, 30, y + 2, "stone_lo")
    shingles(img, 3, 32, 6, 15, base="stone_lo", lo="stone_dk", hi="stone_hi", slope=2)
    chimney(img, 22, 0, 10, w=5)
    # offene Esse rechts unter einem Vordach
    R(img, 31, 18, 45, 19, "wood"); hline(img, 30, 46, 17, "roof_lo")
    vline(img, 44, 20, G, "wood_lo")
    R(img, 32, 30, 40, G, "brick")
    for x in range(32, 41, 2):
        px(img, x, 31, "brick_lo")
    glow = ("torch", "torch_hi", "lamp_hi", "torch_hi")[f]
    R(img, 33, 27, 39, 29, "outline"); R(img, 34, 28, 38, 29, glow); px(img, 34 + f, 28, "white")
    flame(img, 36, 27, f, big=True)
    # Werkzeug an der Wand
    for i, x in enumerate((33, 36, 39)):
        vline(img, x, 21, 25, "wood"); px(img, x - 1, 21, "metal_hi"); px(img, x + 1, 21, "metal")
    window(img, 9, 20, 5, 4, f, 0, light="torch")
    door(img, 17, 25, 6, 14, col="wood")
    # Amboss vor der Esse
    R(img, 30, 35, 36, 36, "metal"); hline(img, 29, 35, 34, "metal_hi"); R(img, 32, 37, 34, 38, "metal_lo"); hline(img, 31, 35, G, "metal_lo")
    outline(img)
    # Funken (nach dem Umriss, schweben frei)
    for k in range(3):
        sx, sy = 36 + ((f * 3 + k * 5) % 7) - 3, 24 - ((f + k * 2) % 4) * 2
        px(img, sx, sy, "spark")
    glow_dot(img, 36, 28, 7, "torch", 90 + 25 * (f % 2))
    px(img, 31 + f % 2, 33, "spark")
    return img


def stall(f):
    img = blank(W, H)
    # Tresen mit Ware
    R(img, 8, 30, 39, G, "wood"); hline(img, 8, 39, 30, "toast_hi")
    for x in range(10, 39, 5):
        vline(img, x, 32, G, "wood_lo")
    goods = [("clay", "clay_lo"), ("moss", "moss_lo"), ("gold", "gold_lo"), ("pink", "pink_lo"), ("sky", "sky_lo")]
    for i, x0 in enumerate(range(9, 38, 6)):
        R(img, x0, 27, x0 + 4, 29, "toast_lo")
        hi, lo = goods[i % 5]
        for j in range(5):
            px(img, x0 + j, 26 - (j % 2), hi if j % 2 == 0 else lo)
            px(img, x0 + j, 27, lo)
    # Pfosten
    vline(img, 8, 12, 29, "wood"); vline(img, 39, 12, 29, "wood")
    # Markise mit Streifen und Zacken (flattert)
    for y in range(9, 15):
        k = (14 - y)
        for x in range(5 + k // 2, 43 - k // 2):
            px(img, x, y, "pink" if ((x - 5) // 4) % 2 == 0 else "white")
    flap = (0, 1, 1, 0)[f]
    for x in range(5, 43):
        if ((x - 5) // 4) % 2 == 0:
            d = 1 + ((x - 5) % 4 in (1, 2)) + (flap if x % 8 < 4 else 0)
            for y in range(15, 15 + d):
                px(img, x, y, "pink_lo")
        else:
            d = 1 + ((x - 5) % 4 in (1, 2)) + (flap if x % 8 >= 4 else 0)
            for y in range(15, 15 + d):
                px(img, x, y, "pale")
    hline(img, 5, 42, 8, "pink_lo")
    # Laternchen und Preisschild
    for k, x in enumerate((12, 24, 35)):
        px(img, x, 18, "metal"); px(img, x, 19, "lamp_hi" if (f + k) % 2 else "lamp")
    R(img, 20, 21, 27, 24, "pale_hi"); hline(img, 21, 26, 22, "clay"); hline(img, 21, 24, 23, "wood")
    outline(img)
    crate(img, 2, G, 5); crate(img, 41, G, 5); crate(img, 42, G - 5, 4)
    for k, x in enumerate((12, 24, 35)):
        glow_dot(img, x, 19, 3, "lamp", 50 + 30 * ((f + k) % 2))
    return img


def campfire(f):
    img = blank(W, H)
    # Sitz-Baumstämme links und rechts
    for x0 in (4, 34):
        R(img, x0, 34, x0 + 9, 37, "wood"); hline(img, x0, x0 + 9, 34, "toast_lo")
        R(img, x0 + 9, 34, x0 + 9, 37, "toast_hi"); px(img, x0 + 9, 35, "toast_lo")
        vline(img, x0 + 1, 38, G, "wood_lo"); vline(img, x0 + 8, 38, G, "wood_lo")
    # Steinkreis
    for i, x in enumerate(range(16, 33, 3)):
        R(img, x, 36, x + 2, G, "stone" if i % 2 else "stone_lo"); px(img, x, 36, "stone_hi")
    # Holzscheite gekreuzt
    for i in range(9):
        px(img, 19 + i, 37 - i // 3, "wood"); px(img, 29 - i, 37 - i // 3, "wood_lo")
    # Dreibein mit Kessel
    for i in range(14):
        px(img, 17 + i // 2, 36 - i, "metal_lo"); px(img, 31 - i // 2, 36 - i, "metal_lo")
    vline(img, 24, 23, 27, "metal")
    R(img, 21, 27, 27, 31, "coal_hi"); hline(img, 21, 27, 27, "metal_hi"); hline(img, 22, 26, 32, "coal")
    outline(img)
    # Flammen und Glut (nach dem Umriss)
    for k, x in enumerate((21, 24, 27)):
        flame(img, x, 35, f + k, big=(k == 1))
    for k in range(2):
        px(img, 23 + ((f + k * 2) % 4), 26 - ((f * 2 + k * 3) % 5), "white", 120)  # Dampf
    for k in range(3):
        px(img, 20 + (f * 5 + k * 7) % 10, 29 - (f + k) % 6, "spark")
    glow_dot(img, 24, 34, 9, "torch", 110 + 30 * (f % 2))
    return img


def well(f):
    img = blank(W, H)
    # Pfosten und Schindeldach
    vline(img, 14, 14, 31, "wood"); vline(img, 15, 14, 31, "wood_lo")
    vline(img, 32, 14, 31, "wood"); vline(img, 33, 14, 31, "wood_lo")
    shingles(img, 10, 37, 6, 13, base="roof2", lo="roof2_lo", hi="roof2_hi", slope=2)
    # Kurbel, Seil, Eimer
    hline(img, 15, 32, 18, "wood_lo"); R(img, 34, 17, 35, 19, "metal")
    bob = (0, 1, 2, 1)[f]
    vline(img, 24, 19, 22 + bob, "pale_lo")
    R(img, 22, 23 + bob, 26, 26 + bob, "toast"); hline(img, 22, 26, 23 + bob, "metal_lo"); hline(img, 22, 26, 26 + bob, "metal_lo")
    # Steinring
    R(img, 11, 29, 36, G, "stone")
    for y in range(30, G + 1, 3):
        for x in range(11 + (y // 3 % 2) * 3, 37, 6):
            vline(img, x, y, y + 2, "stone_lo")
        hline(img, 11, 36, y + 2, "stone_lo")
    hline(img, 10, 37, 28, "stone_hi"); hline(img, 12, 35, 29, "sky_lo")
    px(img, 14 + (f * 6) % 20, 29, "teal_hi")
    # Moos und Blumentöpfe
    for x in (12, 20, 30):
        px(img, x, 31, "moss_lo"); px(img, x + 1, 32, "moss_lo")
    outline(img)
    for x0, col in ((4, "pink"), (40, "gold")):
        R(img, x0, 36, x0 + 3, G, "clay_lo"); hline(img, x0, x0 + 3, 36, "clay")
        px(img, x0 + 1, 35, "moss"); px(img, x0 + 2, 34, "moss"); px(img, x0 + 1 + (f // 2) % 2, 33, col)
    return img


def library(f):
    img = blank(W, H)
    stone_base(img, 5, 42, 35, seed=4)
    # helle Steinwand
    R(img, 6, 12, 41, 34, "marble_lo")
    for y in range(13, 35, 3):
        for x in range(6 + (y // 3 % 2) * 4, 42, 8):
            vline(img, x, y, y + 2, "stone_hi")
        hline(img, 6, 41, y + 2, "stone_hi")
    # Dach mit Türmchen
    shingles(img, 4, 43, 4, 11, base="roof2", lo="roof2_lo", hi="roof2_hi", slope=2)
    R(img, 21, 0, 26, 6, "marble_lo"); hline(img, 20, 27, 0, "roof2_hi")
    window(img, 23, 2, 2, 3, f, 4, cross=False)
    # hohe Bogenfenster mit buntem Glas und Bücherregal dahinter
    for k, x in enumerate((9, 16, 30, 36)):
        R(img, x - 1, 15, x + 3, 27, "wood_lo")
        R(img, x, 16, x + 2, 26, "lamp")
        for y in range(18, 26, 3):
            for j in range(3):
                px(img, x + j, y, ("clay", "sky", "moss", "violet_hi")[(j + y + k) % 4])
        px(img, x, 15, "outline"); px(img, x + 2, 15, "outline"); px(img, x + 1, 15, "lamp_hi" if (f + k) % 4 == 0 else "lamp")
        hline(img, x - 2, x + 4, 27, "pale_lo")
    # Rundbogentür mit Buch-Schild
    door(img, 21, 26, 6, 13, col="wood")
    R(img, 20, 17, 27, 22, "wood"); R(img, 21, 18, 23, 21, "violet"); R(img, 24, 18, 26, 21, "sky"); vline(img, 24, 18, 21, "pale_hi")
    outline(img)
    # Bücherstapel und Laterne
    for i, c in enumerate(("clay", "moss", "violet", "gold")):
        hline(img, 2 + i % 2, 6 + i % 2, G - i, c)
    px(img, 44, 28, "metal"); R(img, 43, 29, 45, 31, "lamp" if f % 2 else "lamp_hi"); vline(img, 44, 32, G, "metal_lo")
    glow_dot(img, 44, 30, 4, "lamp", 70)
    for k in range(2):
        star4(img, (8, 40)[k], 3 + ((f + k * 2) % 4), 1 if (f + k) % 2 else 0, C("gold_hi"), "white")
    return img


def storehouse(f):
    img = blank(W, H)
    # Scheune: rote Bretter, großes Tor mit Kreuzstreben, Heuluke mit Flaschenzug
    planks(img, 5, 14, 42, G, "clay_lo", "clay_dk", "clay", step=2, nails=False)
    for x in range(5, 43, 3):
        vline(img, x, 14, G, "clay_dk")
    shingles(img, 3, 44, 2, 13, base="roof_lo", lo="outline", hi="roof", slope=3)
    # Heuluke
    R(img, 20, 7, 27, 13, "wood_lo"); R(img, 21, 8, 26, 13, "gold_lo")
    for x in range(21, 27, 2):
        px(img, x, 8 + (x + f) % 3, "gold")
    hline(img, 18, 31, 5, "wood"); vline(img, 30, 5, 8, "metal_lo")
    swing = (0, 1, 0, -1)[f]
    vline(img, 30 + swing, 9, 17, "pale_lo"); crate(img, 28 + swing, 21, 5)
    # Tor
    R(img, 15, 24, 32, G, "wood")
    hline(img, 15, 32, 24, "toast_lo"); vline(img, 23, 24, G, "wood_lo"); vline(img, 24, 24, G, "wood_lo")
    for half in ((15, 23), (24, 32)):
        a, b = half
        n = G - 25
        for i in range(n + 1):
            px(img, a + round(i * (b - a) / n), 25 + i, "toast_hi")
            px(img, b - round(i * (b - a) / n), 25 + i, "toast_lo")
    hline(img, 14, 33, 23, "outline")
    window(img, 8, 20, 4, 4, f, 0, cross=True)
    window(img, 36, 20, 4, 4, f, 2, cross=True)
    outline(img)
    # Säcke und Kisten
    for x0 in (2, 6):
        R(img, x0, 35, x0 + 3, G, "pale"); hline(img, x0 + 1, x0 + 2, 34, "pale_lo"); px(img, x0 + 1, 36, "pale_hi")
    crate(img, 40, G, 6); crate(img, 42, G - 6, 4)
    return img


def bakery(f):
    img = blank(W, H)
    stone_base(img, 5, 42, 35, seed=5)
    plaster(img, 6, 14, 41, 34, base="pink_hi", lo="blossom_hi", hi="white", seed=2)
    timber(img, 6, 14, 41, 24, beam="choco", cross=False)
    shingles(img, 4, 43, 4, 13, base="clay_lo", lo="clay_dk", hi="clay", slope=2)
    chimney(img, 33, 0, 8)
    # Ofen-Glut im Kamin oben
    px(img, 34, 0, "torch_hi" if f % 2 else "torch")
    # Markise über dem Schaufenster
    for x in range(7, 27):
        for y in range(23, 26):
            px(img, x, y, "white" if ((x - 7) // 3) % 2 else "clay")
        if (x - 7) % 3 == 1:
            px(img, x, 26, "clay" if ((x - 7) // 3) % 2 == 0 else "pale")
    # Schaufenster mit Broten
    R(img, 8, 27, 25, 33, "wood_lo"); R(img, 9, 28, 24, 32, "lamp")
    for i, x in enumerate(range(10, 24, 4)):
        R(img, x, 30, x + 2, 31, "toast_hi"); px(img, x + 1, 30, "crumb_hi"); hline(img, x, x + 2, 32, "toast")
    hline(img, 7, 26, 34, "pale_lo")
    window(img, 9, 16, 4, 4, f, 1, box="pink", shutters="choco")
    window(img, 33, 16, 4, 4, f, 3, box="gold", shutters="choco")
    door(img, 30, 26, 6, 13, col="choco")
    # Brezel-Schild
    def pretzel(im, cx, cy):
        for (dx, dy) in ((-2, 0), (-1, -1), (0, 0), (1, -1), (2, 0), (-2, 1), (2, 1), (-1, 2), (1, 2), (0, 1)):
            px(im, cx + dx, cy + dy, "toast")
    hang_sign(img, 38, 22, f, w=7, h=6, face=pretzel)
    outline(img)
    # Brotkorb vor der Tür
    R(img, 40, 36, 45, G, "toast_lo"); hline(img, 40, 45, 36, "toast"); R(img, 41, 34, 44, 35, "toast_hi")
    glow_dot(img, 17, 30, 8, "lamp", 60 + 20 * (f % 2))
    # Duft-Wölkchen
    for k in range(2):
        px(img, 35 + k * 2 + f % 2, 4 - (f + k * 2) % 4, "white", 140)
    return img


def windmill(f):
    img = blank(W, H)
    # Turm aus Stein, nach oben schmaler
    for y in range(14, G + 1):
        k = (G - y) // 5
        a, b = 15 + k, 32 - k
        R(img, a, y, b, y, "pale")
        if y % 3 == 0:
            hline(img, a, b, y, "pale_lo")
        px(img, a, y, "pale_hi"); px(img, b, y, "pale_lo")
    # Kegeldach
    for y in range(5, 15):
        k = 14 - y
        R(img, 20 - k // 2 - 1, y, 27 + k // 2 + 1, y, "roof" if y % 2 else "roof_lo")
    px(img, 24, 4, "roof_hi"); px(img, 24, 3, "metal")
    window(img, 22, 18, 3, 4, f, 0, cross=False)
    door(img, 21, 30, 6, 9, col="wood")
    # Mehlsäcke
    outline(img)
    for x0 in (8, 34):
        R(img, x0, 35, x0 + 4, G, "pale_hi"); hline(img, x0 + 1, x0 + 3, 34, "pale"); px(img, x0 + 2, 37, "pale_lo")
    # Flügel vor dem Turm (drehen sich: 4 Bilder = 90 Grad / 4), Segel aus hellem Tuch mit Holz-Gitter
    cx, cy = 24, 14
    ang0 = f * (math.pi / 2) / 4
    for i in range(4):
        a = ang0 + i * math.pi / 2
        ca, sa = math.cos(a), math.sin(a)
        for r in range(2, 14):
            if r > 3:
                for s in (1, 2, 3):
                    sx, sy = round(cx + ca * r - sa * s), round(cy + sa * r + ca * s)
                    px(img, sx, sy, "wood_lo" if r % 3 == 0 or s == 3 else ("white" if s == 1 else "pearl"))
            px(img, round(cx + ca * r), round(cy + sa * r), "wood")
    outline(img)
    R(img, cx - 1, cy - 1, cx + 1, cy + 1, "metal"); px(img, cx, cy, "outline")
    return img


def bank(f):
    img = blank(W, H)
    # Stufen
    R(img, 3, 36, 44, G, "marble"); hline(img, 3, 44, 36, "marble_hi"); hline(img, 5, 42, 38, "marble_lo")
    # Wand und Säulen
    R(img, 6, 16, 41, 35, "marble_lo")
    for x in (7, 14, 31, 38):
        R(img, x, 17, x + 2, 35, "marble"); vline(img, x, 17, 35, "marble_hi"); vline(img, x + 2, 17, 35, "marble_lo")
        hline(img, x - 1, x + 3, 16, "marble_hi"); hline(img, x - 1, x + 3, 35, "marble_hi")
    # Gebälk und Giebel mit Münze
    R(img, 4, 13, 43, 15, "marble"); hline(img, 4, 43, 13, "marble_hi")
    for x in range(5, 43, 3):
        px(img, x, 15, "marble_lo")
    for i in range(9):
        R(img, 24 - 2 - i * 2, 4 + i, 23 + 2 + i * 2, 4 + i, "marble" if i < 8 else "marble_lo")
        px(img, 24 - 2 - i * 2, 4 + i, "marble_hi")
    R(img, 22, 6, 25, 10, "gold"); hline(img, 22, 25, 6, "gold_hi"); px(img, 23, 8, "gold_lo"); px(img, 24, 8, "gold_lo")
    # Tresortür rund, mit Rad
    R(img, 19, 22, 28, 35, "metal_lo")
    for y in range(22, 36):
        for x in range(19, 29):
            if (x - 23.5) ** 2 / 25 + (y - 29) ** 2 / 49 > 1:
                px(img, x, y, "marble_lo")
    for y in range(23, 35):
        for x in range(20, 28):
            if (x - 23.5) ** 2 / 16 + (y - 29) ** 2 / 36 <= 1:
                px(img, x, y, "metal")
    ang = f * math.pi / 8
    for r in range(0, 4):
        for a in (ang, ang + math.pi / 2, ang + math.pi, ang + 3 * math.pi / 2):
            px(img, round(23.5 + math.cos(a) * r), round(29 + math.sin(a) * r), "gold" if r < 3 else "gold_hi")
    # Fenster mit Goldschein
    window(img, 11, 21, 2, 6, f, 0, cross=False, light="gold")
    window(img, 34, 21, 2, 6, f, 2, cross=False, light="gold")
    outline(img)
    # Goldstapel davor
    for x0, n in ((3, 3), (41, 2)):
        for i in range(n):
            hline(img, x0, x0 + 3, G - 1 - i, "gold" if i % 2 else "gold_lo"); px(img, x0, G - 1 - i, "gold_hi")
    for k in range(3):
        star4(img, (10, 24, 38)[k], (4, 2, 5)[k] + 7 * (k == 1), 1 if (f + k) % 3 == 0 else 0, C("gold_hi"), "white")
    return img


def cardshop(f):
    img = blank(W, H)
    stone_base(img, 6, 41, 35, seed=6)
    planks(img, 7, 13, 40, 34, "roof2", "roof2_lo", "roof2_hi", step=3)
    shingles(img, 5, 42, 3, 12, base="violet_lo", lo="violet_dk", hi="violet", slope=2)
    # Leuchtschild "Karten" (eine Karte dreht sich)
    R(img, 13, 15, 34, 19, "outline"); R(img, 14, 16, 33, 18, "violet_dk")
    for i, x in enumerate(range(15, 33, 3)):
        px(img, x, 17, ("pink", "gold", "teal", "violet_hi", "sky", "moss")[(i + f) % 6])
    # Schaufenster mit Karten in Seltenheits-Farben
    R(img, 9, 22, 27, 32, "wood_lo"); R(img, 10, 23, 26, 31, "night")
    cols = [("pale", "pale_lo"), ("sky", "sky_lo"), ("violet", "violet_lo"), ("gold", "gold_lo")]
    for i, x in enumerate(range(11, 26, 4)):
        hi, lo = cols[i]
        R(img, x, 25, x + 2, 29, lo); R(img, x, 25, x + 2, 25, hi); px(img, x + 1, 27, hi)
        if (f + i) % 4 == 0:
            px(img, x + 2, 24, "white")
    hline(img, 8, 28, 33, "pale_lo")
    door(img, 31, 24, 6, 15, col="wood")
    px(img, 33, 26, "lamp_hi"); px(img, 34, 26, "lamp")
    outline(img)
    # schwebende Karte über dem Dach (dreht sich: Breite 3,2,1,2)
    wv = (3, 2, 1, 2)[f]
    R(img, 24 - wv // 2, 0, 24 - wv // 2 + wv - 1, 3, "gold" if wv > 1 else "gold_lo")
    if wv == 3:
        px(img, 24, 1, "white")
    # Pack-Kisten vor dem Laden
    R(img, 2, 35, 6, G, "pink_lo"); hline(img, 2, 6, 35, "pink"); px(img, 4, 37, "gold")
    R(img, 42, 36, 45, G, "sky_lo"); hline(img, 42, 45, 36, "sky"); px(img, 43, 37, "gold")
    return img


def observatory(f):
    img = blank(W, H)
    stone_base(img, 7, 40, 30, seed=7)
    R(img, 8, 20, 39, 29, "stone")
    for y in range(21, 30, 3):
        for x in range(8 + (y // 3 % 2) * 3, 40, 6):
            vline(img, x, y, y + 2, "stone_lo")
        hline(img, 8, 39, y + 2, "stone_lo")
    # Kuppel mit Schlitz
    for y in range(4, 20):
        r = math.sqrt(max(0, 15.5 ** 2 - (19.5 - y) ** 2 * 1.6))
        a, b = round(24 - r), round(23 + r)
        R(img, a, y, b, y, "metal" if y > 8 else "metal_hi")
        px(img, a, y, "metal_hi"); px(img, b, y, "metal_lo")
        if y % 4 == 0:
            hline(img, a + 1, b - 1, y, "metal_lo")
    R(img, 22, 4, 25, 19, "night")
    hline(img, 6, 41, 19, "outline")
    # Fernrohr ragt heraus, schwenkt leicht
    tilt = (0, 1, 1, 0)[f]
    for i in range(10):
        x, y = 25 + i, 9 - i // 2 - tilt * (i // 5)
        px(img, x, y, "brass"); px(img, x, y + 1, "brass_lo")
    px(img, 35, 3 - tilt, "brass_hi")
    window(img, 12, 23, 3, 3, f, 0, arch=True, cross=False)
    window(img, 33, 23, 3, 3, f, 2, arch=True, cross=False)
    door(img, 21, 27, 6, 12, col="wood")
    outline(img)
    # Sterne funkeln
    for k, (sx, sy) in enumerate(((5, 4), (42, 8), (39, 1), (9, 12))):
        star4(img, sx, sy, (1, 0, 2, 0)[(f + k) % 4], C("sky_hi"), "white")
    return img


def belltower(f, ring=False):
    img = blank(W, H)
    # schmaler Backsteinturm
    R(img, 17, 14, 30, G, "brick")
    for y in range(15, G + 1, 2):
        for x in range(17 + (y // 2 % 2) * 2, 31, 4):
            px(img, x, y, "brick_lo")
    vline(img, 17, 14, G, "brick_hi"); vline(img, 30, 14, G, "brick_lo")
    stone_base(img, 16, 31, 35, seed=8)
    # Uhr
    for y in range(18, 25):
        for x in range(20, 28):
            if (x - 23.5) ** 2 + (y - 21) ** 2 <= 12:
                px(img, x, y, "pale_hi")
    px(img, 23, 21, "outline"); px(img, 24, 21, "outline")
    a = f * math.pi / 2
    px(img, round(23.5 + math.cos(a) * 2), round(21 + math.sin(a) * 2), "outline")
    vline(img, 23, 19, 20, "outline")
    # Glockenstube (offen) mit Glocke
    R(img, 16, 5, 31, 13, "brick_lo"); R(img, 19, 6, 28, 13, "night")
    vline(img, 18, 5, 13, "brick_hi"); vline(img, 29, 5, 13, "brick")
    sw = (0, 1, 0, -1)[f] if ring else 0
    hline(img, 19, 28, 6, "wood")
    for y in range(7, 13):
        w = 1 + (y - 7) // 2
        R(img, 24 - w + sw, y, 23 + w + sw, y, "gold" if y < 11 else "gold_lo")
        px(img, 24 - w + sw, y, "gold_hi")
    px(img, 24 + sw * 2, 13, "gold_lo")
    # Spitzdach
    for y in range(0, 5):
        R(img, 22 - y * 2, y, 25 + y * 2, y, "roof" if y % 2 else "roof_lo")
    hline(img, 14, 33, 4, "roof_lo")
    window(img, 22, 28, 3, 4, f, 1, cross=False)
    outline(img)
    if ring:
        for k in range(2):
            star4(img, 12 + k * 23, 8 + (f + k) % 3, 1, C("gold_hi"), "white")
    # Fähnchen am Fuß
    flowers(img, 8, 14, f); flowers(img, 33, 39, f + 1)
    return img


# ------------------------------------------------------------------ kleine Deko (Sheet env_small, 24x32, Boden unten)
SW, SH = 24, 32
SG = SH - 1


def s_lamp(f):
    img = blank(SW, SH)
    # Gusseisen-Laterne mit Sockel, Querarm und flackerndem Licht
    R(img, 9, SG - 1, 14, SG, "metal_lo"); hline(img, 10, 13, SG - 2, "metal")
    vline(img, 11, 9, SG - 3, "metal_lo"); vline(img, 12, 9, SG - 3, "metal")
    for y in (14, 20):
        hline(img, 10, 13, y, "metal_hi")
    # Gehäuse
    hline(img, 8, 15, 2, "metal_lo"); hline(img, 9, 14, 1, "metal"); px(img, 11, 0, "metal"); px(img, 12, 0, "metal")
    R(img, 8, 3, 15, 8, "metal_lo")
    glass = ("lamp", "lamp_hi", "lamp", "lamp_hi")[f]
    R(img, 9, 3, 14, 7, glass)
    vline(img, 11, 3, 7, "metal_lo"); vline(img, 12, 3, 7, "metal_lo")
    px(img, 10 + (f % 2), 5, "white")
    hline(img, 8, 15, 8, "metal")
    outline(img)
    glow_dot(img, 11.5, 5, 7, "lamp", 70 + 20 * (f % 2))
    return img


def s_bench(f):
    img = blank(SW, SH)
    R(img, 1, SG - 6, 22, SG - 5, "toast"); hline(img, 1, 22, SG - 6, "toast_hi")
    R(img, 1, SG - 11, 22, SG - 10, "toast"); hline(img, 1, 22, SG - 11, "toast_hi")
    R(img, 1, SG - 8, 22, SG - 8, "toast_lo")
    for x in (3, 20):
        vline(img, x, SG - 12, SG, "metal_lo"); px(img, x, SG - 12, "metal")
    for x in (2, 4, 19, 21):
        px(img, x, SG, "metal_lo")
    outline(img)
    # Kätzchen schläft auf der Bank (ein Bild hebt den Kopf)
    R(img, 15, SG - 9, 19, SG - 7, "pale_lo"); px(img, 19 + (f == 2), SG - 10, "pale_lo"); px(img, 14, SG - 7, "pale")
    return img


def s_sign(f):
    img = blank(SW, SH)
    vline(img, 11, 10, SG, "wood"); vline(img, 12, 10, SG, "wood_lo")
    # zwei Wegweiser-Pfeile
    R(img, 4, 11, 17, 15, "toast"); hline(img, 4, 17, 11, "toast_hi"); px(img, 18, 13, "toast"); px(img, 18, 12, "toast"); px(img, 18, 14, "toast"); px(img, 19, 13, "toast")
    R(img, 7, 18, 19, 21, "toast_lo"); hline(img, 7, 19, 18, "toast"); px(img, 6, 19, "toast_lo"); px(img, 6, 20, "toast_lo"); px(img, 5, 19, "toast_lo")
    for x in range(6, 16, 2):
        px(img, x, 13, "wood_lo")
    for x in range(9, 18, 2):
        px(img, x, 20, "wood")
    outline(img)
    for i, x in enumerate((9, 14)):
        px(img, x, SG, "moss_lo"); px(img, x, SG - 1, "moss"); px(img, x, SG - 2, ("pink", "gold")[i] if (f + i) % 3 else "moss")
    return img


def s_fence(f):
    img = blank(SW, SH)
    for x in range(1, 23, 5):
        R(img, x, SG - 9, x + 2, SG, "pale"); vline(img, x, SG - 9, SG, "pale_hi"); px(img, x + 1, SG - 10, "pale")
    hline(img, 0, 23, SG - 7, "pale_lo"); hline(img, 0, 23, SG - 3, "pale_lo")
    outline(img)
    # Ranke mit Blüten
    for i, x in enumerate(range(2, 22, 3)):
        px(img, x, SG - 5 + (i % 2), "moss_lo")
        if i % 2 == 0:
            px(img, x, SG - 6, ("blossom_hi", "gold", "sky_hi")[(i // 2 + f // 2) % 3])
    return img


def s_barrel(f):
    img = blank(SW, SH)
    R(img, 6, SG - 11, 17, SG, "wood")
    for x in (8, 11, 14):
        vline(img, x, SG - 11, SG, "wood_lo")
    vline(img, 6, SG - 10, SG - 1, "toast_lo"); vline(img, 17, SG - 10, SG - 1, "toast_lo"); vline(img, 7, SG - 10, SG - 1, "toast_hi")
    for y in (SG - 9, SG - 2):
        hline(img, 6, 17, y, "metal_lo"); px(img, 7, y, "metal_hi")
    R(img, 7, SG - 12, 16, SG - 12, "toast_lo")
    outline(img)
    # Apfel obendrauf
    px(img, 10, SG - 14, "clay"); px(img, 11, SG - 14, "clay"); px(img, 10, SG - 13, "clay_lo"); px(img, 11, SG - 13, "clay"); px(img, 11, SG - 15, "moss")
    return img


def s_crate(f):
    img = blank(SW, SH)
    crate(img, 3, SG, 10)
    crate(img, 13, SG, 8)
    crate(img, 6, SG - 10, 7)
    outline(img)
    # Stroh guckt raus
    for x in (5, 8, 15):
        px(img, x, SG - 10 + (x % 2), "gold"); px(img, x + 1, SG - 11, "gold_lo")
    return img


SMALL = {"lamp": (s_lamp, 4), "bench": (s_bench, 1), "sign": (s_sign, 1), "fence": (s_fence, 1), "barrel": (s_barrel, 1), "crate": (s_crate, 1)}


def add_small(sheets):
    frames, anims = [], {}
    for n, (fn, fps) in SMALL.items():
        anims[n] = (list(range(len(frames), len(frames) + 4)), fps)
        frames += [fn(f) for f in range(4)]
    sheets["env_small"] = sheet(frames, SW, SH, anims)


# ------------------------------------------------------------------ Wohnhäuser (Sheet house_parts2, 32x16 je Teil)
# Gleiche Namen wie house_parts (house_base_<st>, house_mid_<st>, house_roof_<st>, je mit _dark), damit
# drawHouse einfach das neue Sheet nehmen kann. Wand x 4..27, Boden des Erdgeschosses = Reihe 15.
HW, HH = 32, 16
STYLE = {
    # Wand-Art, Wandfarben (base, lo, hi), Dach (base, lo, hi), Fensterläden, Blumenfarbe
    "a": ("planks", ("wall", "wall_lo", "wall_hi"), ("roof", "roof_lo", "roof_hi"), "roof_lo", "pink"),
    "b": ("planks", ("wall", "wall_lo", "wall_hi"), ("roof2", "roof2_lo", "roof2_hi"), "roof2_lo", "gold"),
    "c": ("brick", ("brick", "brick_lo", "brick_hi"), ("roof2", "roof2_lo", "roof2_hi"), "roof2", "sky_hi"),
    "d": ("timber", ("pale_hi", "pale", "white"), ("roof", "roof_lo", "roof_hi"), "wood", "pink"),
    "e": ("round", ("pale", "pale_lo", "pale_hi"), ("roof", "roof_lo", "roof_hi"), "wood", "gold"),
    "f": ("stone", ("stone", "stone_lo", "stone_hi"), ("stone_lo", "stone_dk", "stone_hi"), "roof_lo", "violet_hi"),
    "g": ("logs", ("toast_lo", "wood", "toast"), ("gold", "gold_lo", "gold_hi"), "wood_lo", "clay"),
    # Runde 32: Zwiebelkuppel in gedecktem Dachgrün statt grellem Türkis (Wunsch der Person: Häuser stimmig)
    "h": ("tower", ("pearl", "pearl_lo", "white"), ("roof2", "roof2_lo", "roof2_hi"), "roof2_lo", "pink"),
}


def _span(st):
    return {"e": (8, 23), "h": (10, 21)}.get(st, (4, 27))


def _wall(img, st, y0, y1, seed):
    kind, (b, lo, hi), *_ = STYLE[st]
    a, z = _span(st)
    R(img, a, y0, z, y1, b)
    if kind == "planks":
        for y in range(y0 + 1, y1 + 1, 3):
            hline(img, a, z, y, lo)
            for x in range(a + 1 + (y + seed) % 4, z, 7):
                px(img, x, y - 1, hi)
    elif kind == "brick":
        for y in range(y0 + 1, y1 + 1, 2):
            hline(img, a, z, y, lo)
            for x in range(a + (y // 2 % 2) * 2, z + 1, 4):
                px(img, x, y - 1, lo)
        for i in range(3):
            px(img, a + (seed * 7 + i * 9) % (z - a), y0 + (seed + i * 5) % max(1, y1 - y0), hi)
    elif kind == "timber":
        plaster(img, a, y0, z, y1, b, lo, hi, seed=seed)
        for x in (a, a + 7, z - 7, z):
            vline(img, x, y0, y1, "wood")
        hline(img, a, z, (y0 + y1) // 2 + 3, "wood")
    elif kind == "round":
        plaster(img, a, y0, z, y1, b, lo, hi, seed=seed)
        vline(img, a, y0, y1, lo); vline(img, z, y0, y1, lo); vline(img, a + 1, y0, y1, hi)
        for i in range(2):
            R(img, a + 2 + (seed * 5 + i * 7) % 9, y0 + 2 + (seed + i * 4) % 8, a + 3 + (seed * 5 + i * 7) % 9, y0 + 2 + (seed + i * 4) % 8, lo)
    elif kind == "stone":
        for y in range(y0, y1 + 1, 3):
            hline(img, a, z, y, lo)
            for x in range(a + ((y // 3) % 2) * 3, z + 1, 6):
                vline(img, x, y, min(y1, y + 2), lo)
                px(img, x + 1, y + 1, hi)
    elif kind == "logs":
        for y in range(y0, y1 + 1, 2):
            hline(img, a, z, y, b); hline(img, a, z, y + 1, lo)
            px(img, a, y, hi); px(img, z, y, hi)
            px(img, a + (y * 5 + seed) % (z - a), y, hi)
    elif kind == "tower":
        plaster(img, a, y0, z, y1, b, lo, hi, seed=seed)
        vline(img, a, y0, y1, hi); vline(img, z, y0, y1, lo)
    vline(img, a, y0, y1, hi) if kind not in ("logs", "round") else None
    vline(img, z, y0, y1, lo) if kind not in ("logs",) else None


def _win(img, x, y, w, h, dark, f=0, k=0, shut=None, box=None, round_=False):
    glass = "obs" if dark else lit(f, k)
    R(img, x - 1, y - 1, x + w, y + h, "wood_lo")
    R(img, x, y, x + w - 1, y + h - 1, glass)
    if not dark:
        px(img, x, y, "lamp_hi")
    else:
        px(img, x + w - 1, y, "obs_hi")
    if round_:
        px(img, x - 1, y - 1, "outline"); px(img, x + w, y - 1, "outline"); px(img, x - 1, y + h, "outline"); px(img, x + w, y + h, "outline")
    else:
        vline(img, x + w // 2, y, y + h - 1, "wood_lo")
        if h >= 4:
            hline(img, x, x + w - 1, y + h // 2 - (0 if h % 2 else 1), "wood_lo")
    hline(img, x - 1, x + w, y + h + 1, "pale_lo")
    if shut:
        vline(img, x - 2, y - 1, y + h - 1, shut); vline(img, x + w + 1, y - 1, y + h - 1, shut)
    if box:
        hline(img, x - 1, x + w, y + h + 1, "wood")
        for i in range(w + 2):
            px(img, x - 1 + i, y + h, ("moss", box, "moss_lo")[i % 3])


def house_base(st, dark):
    img = blank(HW, HH)
    kind, wc, rc, shut, flower = STYLE[st]
    a, z = _span(st)
    seed = ord(st)
    _wall(img, st, 0, 13, seed)
    # Sockel aus Stein
    R(img, a, 13, z, 15, "stone"); hline(img, a, z, 13, "stone_hi")
    for x in range(a + 1, z, 3):
        px(img, x, 14 + (x % 2), "stone_lo")
    if st in ("e", "h"):
        door(img, (a + z) // 2 - 2, 6, 5, 9, col="wood") if False else None
        dx = (a + z) // 2 - 2
        R(img, dx, 6, dx + 4, 15, "wood"); vline(img, dx + 2, 7, 15, "wood_lo"); hline(img, dx, dx + 4, 5, "outline")
        px(img, dx + 3, 10, "gold"); hline(img, dx - 1, dx + 5, 15, "stone_hi")
        if st == "e":
            _win(img, a + 2, 3, 2, 2, dark, k=1, round_=True)
            _win(img, z - 3, 3, 2, 2, dark, k=2, round_=True)
        return _finish(img)
    # Tür mit Vordach, Stufe und Lämpchen
    dx = 18
    R(img, dx, 6, dx + 5, 15, "wood")
    for x in range(dx + 1, dx + 5, 2):
        vline(img, x, 7, 14, "wood_lo")
    hline(img, dx - 1, dx + 6, 5, "outline"); hline(img, dx - 2, dx + 7, 4, rc[0]); hline(img, dx - 1, dx + 6, 3, rc[2])
    px(img, dx + 4, 10, "gold")
    hline(img, dx - 1, dx + 6, 15, "stone_hi")
    px(img, dx - 2, 7, "metal"); px(img, dx - 2, 8, "lamp_hi" if not dark else "lamp_lo")
    # großes Fenster mit Laden und Kasten
    _win(img, 7, 4, 6, 5, dark, k=0, shut=shut, box=flower)
    if kind == "brick":  # Markise über dem Fenster (Laden im Erdgeschoss)
        for x in range(5, 16):
            px(img, x, 2, "white" if x % 2 else "sky"); px(img, x, 3, "sky_lo" if x % 2 else "white")
    # Pflanze/Krug an der Wand
    px(img, z - 1, 12, "moss"); px(img, z - 1, 11, "moss_lo"); px(img, z - 2, 12, "moss_lo")
    return _finish(img)


def house_mid(st, dark, f=0):
    img = blank(HW, HH)
    kind, wc, rc, shut, flower = STYLE[st]
    a, z = _span(st)
    _wall(img, st, 0, 15, ord(st) + 3)
    # Stockwerk-Gesims
    hline(img, a - 1, z + 1, 15, "wood_lo" if kind != "stone" else "stone_dk")
    if st == "e":
        _win(img, (a + z) // 2 - 1, 5, 3, 4, dark, k=3)
        return _finish(img)
    if st == "h":
        _win(img, (a + z) // 2 - 1, 4, 3, 5, dark, k=3, round_=True)
        hline(img, a, z, 12, "teal_lo")
        return _finish(img)
    _win(img, 7, 4, 5, 6, dark, k=1, shut=shut, box=flower)
    _win(img, 19, 4, 5, 6, dark, k=2, shut=shut)
    # kleiner Balkon-Rest/Wäscheleine-Haken bzw. Efeu an einer Seite
    if kind in ("planks", "timber"):
        for y in range(1, 14, 2):
            px(img, a + 1 + (y // 2) % 2, y, "moss_lo")
    return _finish(img)


def house_roof(st, dark):
    img = blank(HW, HH)
    kind, wc, rc, shut, flower = STYLE[st]
    b, lo, hi = rc
    if st == "e":  # Pilzhut mit Punkten
        for y in range(4, 16):
            r = math.sqrt(max(0, 15.5 ** 2 - (16 - y) ** 2 * 1.7))
            R(img, round(15.5 - r), y, round(15.5 + r), y, b if y < 13 else lo)
        hline(img, 2, 29, 15, lo)
        for (x, y) in ((9, 6), (19, 5), (14, 10), (24, 10), (5, 12)):
            R(img, x, y, x + 1, y + 1, "white"); px(img, x + 1, y + 1, "pale")
        hline(img, 12, 19, 4, hi)
        return _finish(img)
    if st == "h":  # Zwiebelkuppel
        for y in range(3, 15):
            r = 6.5 * math.sin(min(math.pi, (y - 1) / 13 * math.pi)) + 0.5
            R(img, round(15.5 - r), y, round(15.5 + r), y, b)
            px(img, round(15.5 - r), y, hi); px(img, round(15.5 + r), y, lo)
            if y % 3 == 0:  # Schindel-Reihen
                for x in range(round(15.5 - r) + 1, round(15.5 + r), 2):
                    px(img, x, y, lo)
        R(img, 9, 15, 22, 15, "pearl_lo")
        vline(img, 15, 0, 2, "gold"); px(img, 16, 1, "gold_hi")
        return _finish(img)
    # Satteldach mit Schindeln, Schornstein und Gaube
    if kind == "logs":  # Strohdach: hängt über, Halme
        for y in range(3, 16):
            k = (15 - y)
            R(img, 1 + k, y, 30 - k, y, b)
            for x in range(1 + k, 31 - k, 3):
                px(img, x + (y % 2), y, lo if y % 3 else hi)
        hline(img, 1, 30, 15, lo)
        R(img, 13, 8, 18, 12, "wood_lo"); _win(img, 14, 9, 3, 2, dark, k=4)
        return _finish(img)
    chimney(img, 21, 1, 9, w=3)
    for y in range(4, 16):
        k = (15 - y)
        x0, x1 = 2 + k, 29 - k
        if x0 > x1:
            continue
        row = (15 - y) % 3
        R(img, x0, y, x1, y, b if row else lo)
        if row == 2:
            for x in range(x0 + (y % 2) * 2, x1 + 1, 4):
                px(img, x, y, hi)
        px(img, x0, y, hi); px(img, x1, y, lo)
    hline(img, 1, 30, 15, lo)
    # Gaube
    R(img, 12, 8, 18, 13, wc[0]); hline(img, 11, 19, 7, b); hline(img, 12, 18, 6, hi)
    _win(img, 14, 9, 3, 3, dark, k=5)
    return _finish(img)


def _finish(img):
    outline(img)
    return img


def add_houses(sheets):
    frames, anims = [], {}
    for st in "abcdefgh":
        for part, fn in (("base", house_base), ("mid", house_mid), ("roof", house_roof)):
            for d in (False, True):
                anims[f"house_{part}_{st}{'_dark' if d else ''}"] = ([len(frames)], 1)
                frames.append(fn(st, d))
    sheets["house_parts2"] = sheet(frames, HW, HH, anims)


NAMES = ["tavern", "smithy", "stall", "campfire", "well", "library", "storehouse", "bakery", "windmill", "bank",
         "cardshop", "observatory", "belltower"]
FPS = {"tavern": 2, "smithy": 6, "stall": 3, "campfire": 8, "well": 2, "library": 2, "storehouse": 2, "bakery": 2,
       "windmill": 6, "bank": 3, "cardshop": 3, "observatory": 2, "belltower": 1}


def add_round14(sheets):
    fns = {n: globals()[n] for n in NAMES}
    frames, anims = [], {}
    for n in NAMES:
        anims[n] = (list(range(len(frames), len(frames) + 4)), FPS[n])
        frames += [fns[n](f) for f in range(4)]
    anims["belltower_ring"] = (list(range(len(frames), len(frames) + 4)), 8)
    frames += [belltower(f, ring=True) for f in range(4)]
    sheets["env_detail"] = sheet(frames, W, H, anims)
    add_small(sheets)
    add_houses(sheets)


if __name__ == "__main__":
    # Vorschau: python3 tools/sprites_round14.py -> /tmp/env_detail.png (4x vergrößert, Bild 0 je Gebäude)
    import make_sprites  # noqa: F401
    sh = {}
    add_round14(sh)
    img, fw, fh, an = sh["env_detail"]
    from PIL import Image
    names = list(an)
    out = Image.new("RGBA", (len(names) * (fw + 2), fh + 2), (70, 60, 100, 255))
    for i, n in enumerate(names):
        fr = an[n]["frames"][0]
        tile = img.crop((fr * fw, 0, fr * fw + fw, fh))
        out.paste(tile, (i * (fw + 2) + 1, 1), tile)
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save("/tmp/env_detail.png")
    img, fw, fh, an = sh["env_small"]
    out = Image.new("RGBA", (len(an) * (fw + 2), fh + 2), (70, 60, 100, 255))
    for i, n in enumerate(an):
        fr = an[n]["frames"][0]
        tile = img.crop((fr * fw, 0, fr * fw + fw, fh))
        out.paste(tile, (i * (fw + 2) + 1, 1), tile)
    out.resize((out.width * 6, out.height * 6), Image.NEAREST).save("/tmp/env_small.png")
    img, fw, fh, an = sh["house_parts2"]
    out = Image.new("RGBA", (8 * (fw + 4) * 2, fh * 5 + 4), (70, 60, 100, 255))
    for i, st in enumerate("abcdefgh"):
        for d, suf in enumerate(("", "_dark")):
            parts = ["roof", "mid", "mid", "base"]
            for j, part in enumerate(parts):
                fr = an[f"house_{part}_{st}{suf}"]["frames"][0]
                tile = img.crop((fr * fw, 0, fr * fw + fw, fh))
                out.paste(tile, ((i * 2 + d) * (fw + 4) + 2, 2 + j * fh), tile)
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save("/tmp/houses2.png")
