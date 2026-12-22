"""Runde 48: schwache Dinge in Mine und Friedhof neu gezeichnet (gleiche Namen, Größen, Bildzahl und Lage).

cave_tree (Höhlenbäume a-e + Stumpf), rescue (Bernstein, Tierbau), expedition2 (Wasser-/Gastasche, Ziele, Pumpe, Lüfter,
Zelt, Gondel), grave/grave_fresh/friedhof_props lantern, monster_nest, trap. Maler: mal47.py (Farbleitern, Licht oben
links, dunkler Rand). Bewegung nur als wandernde Lichtpunkte und Wasserlinien, nichts blinkt hart.

Vorschau: python3 tools/sprites_mine48.py <bild.png>
"""
import math
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, hx, ramp

RINDE = ramp("#1c1018", "#33202a", "#4f3436", "#6e4c44", "#8e6852", "#b08a68")
RINDE_B = ramp("#121426", "#22283e", "#35405a", "#4c5c78", "#6a7e98", "#92a8bc")
RINDE_G = ramp("#161a1c", "#28322c", "#3e4c3a", "#58684a", "#768660", "#9aa87c")
ERDE = ramp("#1e1218", "#362228", "#523634", "#6e4c42", "#8c6650", "#ab8262")
STEIN = ramp("#1a1630", "#2c2648", "#433c64", "#5e5680", "#7e769e", "#a49cc0", "#ccc6e0")
HOLZ = ramp("#24141a", "#422628", "#623c32", "#85563e", "#a8764e", "#cc9c68")
GRAS = ramp("#12281f", "#1f4430", "#32663f", "#4c8a4e", "#74ae62")
EISEN = ramp("#1c1a2c", "#34324c", "#54526e", "#7c7a96", "#a8a6be", "#d8d6e6")
MESS = ramp("#3a2016", "#6e4420", "#a87030", "#dca048", "#ffd884")


def g(r, i):
    return r[max(0, min(len(r) - 1, int(i)))]


# ======================================================================= Höhlenbäume (16x32)
def stamm(b, r, y0, seed, biegung=1.0):
    """gedrehter Stamm mit Wurzeln, Rinde in Längsrissen, Moos links; gibt die Mitte je Höhe zurück"""
    def mitte(y):
        t = (31 - y) / 20
        return 7.6 + math.sin(t * 2.6 + seed) * biegung - math.sin(seed) * biegung
    for y in range(y0, 31):
        t = (31 - y) / (31 - y0)
        hw = 1.6 + max(0, .28 - t) * 7 + max(0, t - .8) * 1.5
        c = mitte(y)
        for x in range(int(c - hw), int(c + hw) + 1):
            d = (x + .5 - c) / hw
            i = 3.2 - d * 1.7 - (hsh(x * 2 + int(y * .3), (y + x) // 4, int(seed * 10)) < .28) * 1.3
            b.px(x, y, g(r, i))
    # Wurzeln
    for x, y in ((3, 30), (2, 30), (12, 30), (13, 30), (4, 29), (11, 29), (5, 30), (10, 30)):
        b.px(x, y, g(r, 3 if x < 8 else 1))
    # Astloch
    b.px(int(mitte(21)), 21, r[0]); b.px(int(mitte(21)), 22, r[0]); b.px(int(mitte(21)) - 1, 21, r[4])
    return mitte


def krone(b, kugeln, r, seed, dx=0):
    """Laub aus Blattbüscheln (2 Pixel), ausgefranster Rand, Schatten zwischen den Büscheln"""
    n = len(r) - 1
    for k, (cx, cy, rx, ry) in enumerate(kugeln):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(1, 15):
                ex, ey = (x + .5 - cx - dx) / rx, (y + .5 - cy) / ry
                h = hsh((x + (y // 2 % 2)) // 2, y // 2, seed + k)
                d = ex * ex + ey * ey + (h - .5) * .3
                if d > 1:
                    continue
                v = .5 - ex * .28 - ey * .44 + (h - .5) * .38 - (d > .7 and ey > 0) * .2
                b.px(x, y, g(r, v * n + .5))


def punkte(b, ps, f, hell, dunkel):
    """Leuchtpunkte, die der Reihe nach sanft heller werden"""
    for i, (x, y) in enumerate(ps):
        if b.has(x, y):
            b.px(x, y, hell if (f + i) % 4 < 2 else dunkel)


def tree(v, f):
    b = Bild(16, 32)
    dx = (0, .3, 0, -.3)[f]
    if v == "tree_a":                    # Höhlentanne mit Leuchtflechten
        r = ramp("#0c1c26", "#123038", "#1c4a4c", "#2a6860", "#40897a", "#66ae98")
        stamm(b, RINDE, 15, 1, .5)
        for y in range(1, 20):
            st = (y - 1) % 6
            hw = .8 + (y - 1) * .27 + st * .42
            for x in range(1, 15):
                d = (x + .5 - 8 - dx * (1 - y / 20)) / hw
                if abs(d) > 1 + (hsh(x, y // 2, 4) - .5) * .35:
                    continue
                i = 3.4 - d * 1.5 - (st >= 5) * 1.6 + (st <= 1) * .6 + (hsh(x, y, 8) - .5) * 1.6
                b.px(x, y, g(r, i))
        for x in (3, 6, 10, 13):            # Flechten hängen von den Ästen
            for y in range(19, 21 + x % 3):
                if not b.has(x, y):
                    b.px(x, y, r[3 if y < 20 else 2])
        punkte(b, [(6, 7), (10, 11), (4, 14), (8, 17), (12, 17)], f, "#b8fff0", "#5cc8b4")
        for x, y, c in ((12, 28, "#8af0e0"), (13, 28, "#48b8b0"), (11, 28, "#c8fff4"), (12, 29, "#cfc0b0"), (12, 30, "#8a7a78")):
            b.px(x, y, c)
    elif v in ("tree_b", "tree_e"):       # Hängekrone: violett bzw. Herbst
        r = ramp("#22124a", "#3a2070", "#5a3698", "#7e54c0", "#a57ce0", "#d2b2fa") if v == "tree_b" else ramp("#3a1420", "#662424", "#963c26", "#c45e2e", "#e68c48", "#fcc27e")
        m = stamm(b, RINDE if v == "tree_b" else RINDE_G, 10, 2.2 if v == "tree_b" else 4.4, 1.2)
        for i in range(4):                 # Äste
            b.px(int(m(13)) - 1 - i, 13 - i, RINDE[3]); b.px(int(m(12)) + 2 + i, 12 - i, RINDE[2])
        krone(b, [(4.4, 10, 3.6, 2.8), (11.8, 9.4, 3.4, 3), (8.2, 9.4, 4.4, 2.8), (5, 6.4, 3.8, 3), (10.8, 5.8, 3.8, 3.2), (7.6, 3.8, 4.2, 2.9)], r, 11 if v == "tree_b" else 31, dx)
        for i, x in enumerate(range(1, 15)):   # hängende Ranken
            if x in (7, 8) or hsh(x, 5, 6) < .3:
                continue
            ln = 2 + int(hsh(x, 1, 7) * 5)
            sw = (1 if f == 1 and x % 3 == 0 else 0)
            for y in range(11, 12 + ln):
                q = x + (sw if y > 12 + ln / 2 else 0)
                b.px(q, y, g(r, 3.4 - (y - 11) * .45 - (x > 9) * .8 + (y % 2) * .5))
        punkte(b, [(4, 6), (10, 5), (7, 9), (12, 10), (3, 11)], f, r[5], r[4])
    else:                                 # tree_c grün, tree_d Blüten: Stockwerke aus Laubpolstern
        c = v == "tree_c"
        r = ramp("#0f2a1c", "#1c4a2a", "#2f6e38", "#4c9648", "#78bc5c", "#b0de84") if c else ramp("#3e1236", "#6a2050", "#9a386c", "#cc5a8a", "#ee8aac", "#ffc4d4")
        rr = RINDE if c else RINDE_B
        m = stamm(b, rr, 9, .6 if c else 3.6, 1.3)
        for i in range(4):
            b.px(int(m(17)) + 1 + i, 17 - i, rr[2]); b.px(int(m(15)) - 1 - i, 15 - i, rr[4])
        krone(b, [(11.6, 12.6, 3.4, 2.7), (4.2, 11.4, 3.7, 3), (8.4, 8.6, 5.4, 3.3), (7.6, 4.6, 4.4, 3.7)] if c else
              [(3.8, 12.2, 3.3, 2.6), (12, 11.2, 3.3, 3), (7.6, 9, 5.6, 3.4), (9, 4.8, 4.4, 3.8), (5.6, 6, 3, 2.6)], r, 51 if c else 71, dx)
        if c:
            punkte(b, [(5, 5), (9, 3), (6, 9), (12, 12), (3, 11), (10, 8)], f, "#fff2a0", "#d8c860")
        else:
            punkte(b, [(6, 4), (11, 6), (4, 9), (9, 10), (12, 11)], f, "#fff0f4", "#ffc4d4")
            for x, y in ((3, 30), (11, 29), (13, 30), (1 + f, 18 + f * 2), (13 - f, 21 + f)):   # gefallene/fallende Blüten
                b.px(x, y, r[4])
    for x, y in ((5, 26), (6, 25), (5, 27), (6, 28), (4, 29)):     # Moos am Fuß
        if b.has(x, y):
            b.px(x, y, g(GRAS, 2 + (x + y) % 3))
    b.umriss()
    return b.im


def stumpf():
    b = Bild(16, 32)
    for y in range(27, 31):
        for x in range(4, 12):
            d = (x - 7.5) / 4
            b.px(x, y, g(RINDE, 3.2 - d * 1.7 - (hsh(x, y // 2, 3) < .3) * 1.4))
    for x in (3, 12):
        b.px(x, 30, RINDE[2])
    b.rect(5, 26, 10, 26, HOLZ[4]); b.rect(4, 27, 11, 27, HOLZ[5]); b.rect(6, 27, 9, 27, HOLZ[3]); b.px(7, 27, HOLZ[5]); b.px(9, 26, HOLZ[2])
    for x, y, i in ((4, 28, 3), (4, 27, 4), (5, 28, 2), (4, 29, 2), (5, 26, 4)):
        b.px(x, y, GRAS[i])
    b.px(11, 25, GRAS[4]); b.px(11, 26, GRAS[3]); b.px(12, 25, GRAS[3])
    b.umriss()
    return b.im


# ======================================================================= Bernstein und Tierbau (16x16)
AMB = ramp("#4a1c0c", "#7e3610", "#b45a16", "#dc8424", "#f6b040", "#ffd878", "#fff4c4")


def klumpen(x, y, cx=8, cy=8.8, rx=6.6, ry=6.0, seed=3):
    """> 0 innen: eckiger Harz-Brocken statt Kugel"""
    a = math.atan2((y + .5 - cy) / ry, (x + .5 - cx) / rx)
    q = 1 + .035 * math.sin(a * 5 + seed) + .045 * math.sin(a * 3 + seed * 2)
    return q - math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry)


def bernstein(zu, riss=0):
    b = Bild(16, 16)
    for y in range(16):
        for x in range(16):
            k = klumpen(x, y)
            if k < 0:
                continue
            dx, dy = (x - 8) / 6.6, (y - 8.8) / 6
            v = 3.1 - dx * 1.5 - dy * 1.7 + (dx + dy > .7) * 1.4 + (hsh((x + y) // 3, (x - y) // 4, 5) - .5) * 1.7
            if k < .16:
                v -= .9 if dx + dy > 0 else -.8
            c = g(AMB, v)
            if not zu:                       # Tier liegt dahinter: innen durchsichtig, Rand kräftig
                c = c[:3] + (215 if k < .17 else 120,)
            b.px(x, y, c)
    if zu:                                   # eingeschlossenes Tier als Schatten, dazu Blatt und Bläschen
        for x, y, i in ((7, 9, 0), (8, 9, 0), (9, 9, 0), (10, 9, 0), (6, 10, 0), (7, 10, 0), (8, 10, 0), (9, 10, 0), (10, 10, 0), (11, 10, 1), (7, 11, 1), (8, 11, 1), (9, 11, 1), (10, 8, 0), (11, 8, 1), (11, 9, 0), (6, 9, 1)):
            b.px(x, y, AMB[i])
        b.px(5, 12, "#5a6a20"); b.px(6, 12, "#7a8a30"); b.px(4, 11, "#5a6a20")
    for x, y in ((4, 5), (5, 5), (5, 4), (4, 6)):
        b.px(x, y, AMB[6])
    b.px(3, 8, AMB[5]); b.px(11, 13, AMB[5]); b.px(12, 12, AMB[5])
    b.px(12, 6, AMB[6][:3] + (230,)); b.px(6, 13, AMB[5][:3] + (220,))
    linien = [[(9, 3), (8, 4), (9, 5), (9, 6), (10, 7)], [(2, 9), (3, 9), (4, 10), (5, 10), (6, 11), (13, 7), (12, 8), (12, 9), (11, 10)], [(10, 13), (9, 12), (10, 11), (7, 4), (6, 5), (5, 6), (6, 14), (7, 13), (13, 11)]]
    for k in range(riss + 1 if not zu else 0):
        for i, (x, y) in enumerate(linien[k]):
            b.px(x, y, "#fff4c8")
            if b.has(x + 1, y + 1) and i % 2:
                b.px(x + 1, y + 1, AMB[1])
    b.umriss((58, 22, 14, 255) if not zu else OUT)
    return b.im


def bau(teil):
    """Tierbau: Erdhügel mit Wurzeln, Steinchen und Gras. teil: block (zu, mit Loch), back (Höhlung), lip (Erdlippe)"""
    b = Bild(16, 16)
    if teil != "lip":
        for y in range(16):
            for x in range(16):
                d = math.hypot((x + .5 - 8) / 7, (y + .5 - 10) / 5.6) + (hsh(x // 2, y // 2, 9) - .5) * .12
                if d > 1 or y > 14:
                    continue
                v = 2.8 - (x - 8) * .13 - (y - 9) * .3 + (hsh(x // 2, y, 12) - .5) * 1.8 - (teil == "back") * 1.2
                b.px(x, y, g(ERDE, v))
        rx, ry = (3.7, 3.0) if teil == "block" else (5.2, 4.3)
        for y in range(16):
            for x in range(16):
                d = math.hypot((x + .5 - 8) / rx, (y + .5 - 10.8) / ry)
                if d <= 1:
                    b.px(x, y, (14, 8, 18, 255) if d < .74 else ERDE[0])
                elif d < 1.24 and y < 11 and b.has(x, y):
                    b.px(x, y, g(ERDE, 4.4 - (x - 6) * .22))      # Kante im Licht
        for x, y in ((6, 8), (6, 9), (10, 8)):                     # Wurzelfäden vor dem Loch
            if teil == "back":
                b.px(x, y, ERDE[3])
        for x, y, i in ((3, 12, 4), (4, 12, 3), (12, 13, 4), (13, 12, 3), (12, 7, 5), (3, 8, 4)):
            b.px(x, y, STEIN[i])
        if teil == "block":
            for x, y, i in ((4, 6, 3), (4, 5, 4), (5, 5, 2), (6, 4, 3), (6, 3, 4), (7, 4, 2), (10, 4, 3), (11, 3, 4), (11, 5, 2), (12, 6, 3), (3, 7, 3)):
                b.px(x, y, GRAS[i])
            b.px(8, 3, "#ffb0d0"); b.px(8, 4, GRAS[3])
    else:
        for x in range(16):
            top = 12 + (x < 3 or x > 12) - (4 < x < 7) + (hsh(x // 2, 3, 4) > .7)
            for y in range(top, 16):
                b.px(x, y, g(ERDE, 4.6 - (y - top) * .9 - x * .06 + (hsh(x // 2, y, 6) - .5) * 1.6))
        for x, y, i in ((1, 12, 3), (1, 11, 4), (2, 12, 2), (4, 11, 3), (4, 10, 4), (5, 11, 2), (11, 11, 3), (12, 11, 2), (12, 10, 4), (14, 12, 3), (14, 11, 4)):
            b.px(x, y, GRAS[i])
        for x, y, i in ((7, 14, 5), (8, 14, 4), (3, 14, 4), (11, 14, 4)):
            b.px(x, y, STEIN[i])
    b.umriss()
    return b.im


# ======================================================================= Expedition (16x16)
def tasche(gas, f):
    """Hohlraum im Fels: Steinrand mit Licht, darin Wasser mit Wellenlinie und Lichtnetz bzw. wirbelndes Gas"""
    b = Bild(16, 16)
    W = ramp("#0a1a3c", "#123060", "#1c4c8c", "#2c72b8", "#54a2dc", "#9cdcf6")
    Q = ramp("#0e2216", "#1a4024", "#2c6632", "#4c9040", "#82ba54", "#c4e488")
    for y in range(16):
        for x in range(16):
            k = klumpen(x, y, 8, 8.2, 7.2, 6.9, 7 if gas else 2)
            if k < 0:
                continue
            if k < .2:                        # Steinrand: außen dunkel, Innenkante unten rechts im Licht
                b.px(x, y, STEIN[1 if x + y < 14 else 3 if k > .1 else 2])
                continue
            if gas:
                a = math.atan2(y - 8, x - 8); d = math.hypot(x - 8, y - 8)
                v = 2.2 + 1.7 * math.sin(a * 2 + d * .9 - f * math.pi / 2) + (hsh(x // 2, y // 2, 3) - .5) * 1.0 - (d > 4.6) * .6
                b.px(x, y, g(Q, v))
            else:
                sp = 5 + round(.6 * math.sin(x * .9 + f * math.pi / 2))
                if y < sp:
                    b.px(x, y, (12, 14, 32, 255))
                elif y == sp:
                    b.px(x, y, W[5] if (x + f) % 5 else W[4])
                else:
                    netz = math.sin(x * 1.1 + math.sin(y * .9 + f * 1.57) * 1.4) + math.sin(y * 1.3 - x * .4 + f * 1.57)
                    b.px(x, y, g(W, 3.9 - (y - sp) * .33 + (netz > 1.25) * 1.2))
    if gas:
        for i, (x, y) in enumerate(((5, 11), (9, 6), (11, 10))):
            yy = y - (f + i) % 4
            b.px(x, yy, Q[5]); b.px(x + 1, yy, Q[4])
    else:
        for i, (x, y) in enumerate(((5, 12), (10, 11), (8, 13))):   # Bläschen steigen
            yy = y - (f + i * 2) % 4
            if yy > 6:
                b.px(x, yy, W[5])
        b.px(4, 13, "#3c7a58"); b.px(4, 12, "#54a070"); b.px(11, 13, STEIN[4]); b.px(10, 13, STEIN[3])
    b.umriss()
    return b.im


def ruine(v):
    b = Bild(16, 16)
    if v == 0:                                # Mauerrest
        for j, (y, a, e) in enumerate(((5, 4, 9), (8, 2, 12), (11, 1, 14))):
            x = a
            while x <= e:
                w = 3 + int(hsh(x, j, 3) * 3)
                b.quader(x, y, min(e, x + w - 1), y + 2, STEIN, base=3 - (hsh(x, j, 5) < .3), seed=x + j)
                x += w
            for x in range(a, e + 1):
                if hsh(x, j, 8) < .3:
                    b.px(x, y, GRAS[3])
        b.rect(1, 14, 14, 14, ERDE[1])
    elif v == 1:                              # Säule mit Kanneluren, oben gebrochen
        b.zyl(5, 5, 10, 13, STEIN)
        for x in (6, 8, 10):
            for y in range(6, 13):
                if hsh(x, y, 2) > .12:
                    b.px(x, y, STEIN[1 if x < 10 else 0])
        b.rect(4, 4, 11, 4, STEIN[5]); b.rect(4, 5, 11, 5, STEIN[2]); b.px(10, 4, (0, 0, 0, 0)); b.px(11, 4, (0, 0, 0, 0))
        b.rect(4, 13, 11, 13, STEIN[4]); b.rect(3, 14, 12, 14, STEIN[2])
        for x, y, i in ((4, 12, 3), (5, 11, 4), (5, 10, 2), (4, 13, 3), (6, 12, 2), (9, 4, 3)):
            b.px(x, y, GRAS[i])
    else:                                     # Runenplatte
        b.quader(3, 3, 12, 13, STEIN, base=3, seed=4, tex=.2)
        for x, y in ((6, 5), (7, 5), (8, 6), (9, 5), (8, 7), (7, 8), (6, 9), (7, 10), (8, 11), (9, 10), (9, 8)):
            b.px(x, y, "#c8a8ff"); b.px(x, y + 1, "#7a58c0") if not (x + y) % 2 else None
        for x, y in ((11, 4), (10, 4), (11, 5), (12, 3), (4, 12), (3, 13)):
            b.px(x, y, STEIN[1])
        b.px(12, 3, (0, 0, 0, 0)); b.px(3, 12, GRAS[3]); b.px(4, 13, GRAS[2]); b.px(3, 11, GRAS[4])
    b.umriss()
    return b.im


def pilz(b, x, gy, h, rx, ry, seed):
    K = ramp("#4a0e3e", "#7a1e5c", "#ae3680", "#dc5ea4", "#f894c6", "#ffd0e4")
    S = ramp("#4a3a4e", "#80708a", "#b8a8b4", "#e8dccc")
    for y in range(gy - h, gy + 1):
        b.px(x, y, S[3]); b.px(x + 1, y, S[1])
    b.px(x - 1, gy, S[2])
    cy = gy - h
    for y in range(int(cy - ry) - 1, cy + 2):
        for xx in range(int(x - rx), int(x + rx) + 2):
            dx, dy = (xx - x - .5 + .5) / rx, (y - cy - .5) / ry
            if dx * dx + (dy * dy if dy < 0 else (dy * 2.2) ** 2) > 1.05:
                continue
            b.px(xx, y, g(K, 3 - dx * 1.6 - dy * 1.4 - (y >= cy) * 2.4 + (hsh(xx, y, seed) - .5)))
    b.px(x - 1, cy - 2, "#ffeef4"); b.px(x + int(rx * .5), cy - 1, "#ffd8e8"); b.px(x + 1, int(cy - ry) + 1, "#ffeef4")


def goal_pilz(v):
    b = Bild(16, 16)
    for a in ([(4, 14, 5, 3.4, 3), (10, 14, 7, 4.2, 4), (13, 14, 2, 1.6, 1.6)], [(12, 14, 4, 2.8, 2.6), (7, 14, 7, 4.4, 4), (3, 14, 2, 1.6, 1.6)], [(8, 14, 7, 3.6, 3.6), (3, 14, 4, 2.6, 2.6), (13, 14, 4, 2.6, 2.6)])[v]:
        pilz(b, *a, seed=a[0])
    for x in range(2, 14):
        if hsh(x, v, 5) < .6:
            b.px(x, 15, g(GRAS, 1 + x % 3)); b.px(x, 14, GRAS[3]) if hsh(x, v, 6) < .25 else None
    b.umriss()
    return b.im


def goal_kristall(f):
    b = Bild(16, 16)
    K = ramp("#083044", "#0e5468", "#168494", "#2cbcc0", "#74ecdc", "#d8fff4")
    for cx, top, hw, sl in ((4, 8, 1.5, -.12), (12, 7, 1.6, .14), (8, 2, 2.4, 0), (10, 9, 1.4, .25), (6, 10, 1.3, -.2)):
        for y in range(top, 15):
            w = min(hw, (y - top + 1) * .8)
            c = cx + (14 - y) * sl
            for x in range(int(c - w), int(c + w) + 1):
                d = (x + .5 - c) / max(.6, w)
                i = 4.4 if d < -.2 else 3 if d < .4 else 1.6
                b.px(x, y, g(K, i - (y > 12) * .8 + ((x + y) % 5 == 0) * .6))
    y = 4 + f * 2                              # Licht wandert langsam am Kristall hinab
    b.px(7, y, K[5]); b.px(7, y + 1, K[5]); b.px(6, 5, K[5])
    for x in range(2, 14):
        b.px(x, 15, g(STEIN, 2 + (hsh(x, 1, 4) - .3) * 3))
        if hsh(x, 2, 4) < .4:
            b.px(x, 14, STEIN[3])
    b.umriss()
    return b.im


def goal_lager(v):
    b = Bild(16, 16)
    if v == 0:                                # Kiste mit Beschlag
        for y in range(7, 15):
            for x in range(3, 13):
                b.px(x, y, g(HOLZ, 3 - (x > 10) - (y in (9, 12)) * 2 - (hsh(x // 3, y, 2) < .3) + (y in (10, 13)) * .8))
        b.rect(3, 7, 12, 7, HOLZ[5]); b.rect(3, 8, 12, 8, HOLZ[4]); b.rect(3, 9, 12, 9, HOLZ[0])
        for x in (4, 11):
            b.rect(x, 7, x, 14, EISEN[3]); b.px(x, 7, EISEN[5]); b.px(x, 11, EISEN[1])
        b.rect(7, 9, 8, 11, MESS[3]); b.px(7, 9, MESS[4]); b.px(8, 11, MESS[1]); b.px(7, 10, MESS[0])
        b.px(5, 6, "#c8b088"); b.px(6, 6, "#e8d8a8"); b.px(7, 6, "#c8b088")   # Papierrolle
    else:                                     # Fass
        for y in range(5, 15):
            hw = 4.4 - abs(y - 10) * .16
            for x in range(int(8 - hw), int(8 + hw)):
                d = (x + .5 - 8) / hw
                b.px(x, y, g(HOLZ, 3.6 - d * 1.6 - ((x - 3) % 3 == 2) * 1.5 - (hsh(x, y // 3, 5) < .2)))
        b.rect(5, 5, 10, 5, HOLZ[5]); b.rect(6, 5, 9, 5, HOLZ[2])
        for y in (7, 12):
            for x in range(4, 12):
                b.px(x, y, g(EISEN, 4.4 - (x - 4) * .45))
        b.px(7, 10, MESS[3]); b.px(7, 11, MESS[1]); b.px(8, 10, MESS[1])
    b.umriss()
    return b.im


def pumpe(f):
    """Handpumpe aus Gusseisen: Schwengel geht auf und ab, Wasser tropft in den Eimer"""
    b = Bild(16, 16)
    b.rect(3, 12, 11, 12, HOLZ[1]); b.rect(3, 11, 11, 11, HOLZ[4]); b.px(5, 11, HOLZ[2]); b.px(9, 11, HOLZ[2])
    G = ramp("#1c2a30", "#2c464a", "#42686a", "#609088", "#94c0ae")
    b.zyl(6, 5, 8, 10, G); b.rect(5, 10, 9, 10, G[1]); b.rect(5, 5, 9, 5, G[4]); b.px(9, 5, G[2]); b.px(7, 4, G[3])
    b.px(9, 7, G[3]); b.px(10, 7, G[4]); b.px(11, 7, G[2]); b.px(11, 8, G[1])
    dy = (-1, 1, 3, 1)[f]
    for i in range(1, 6):
        b.px(7 - i, 4 + round(dy * i / 5), EISEN[4 if i > 1 else 2])
    b.px(2, 4 + dy, "#c84a4a")
    if f in (1, 2, 3):
        b.px(11, 8 + f, "#8ad0ff" if f < 3 else "#4a90d8")
    b.umriss()
    return b.im


def luefter(f):
    b = Bild(16, 16)
    b.quader(3, 3, 12, 12, EISEN, base=2, seed=2)
    for y in range(4, 12):
        for x in range(4, 12):
            d = math.hypot(x - 7.5, y - 7.5)
            if d < 4.2:
                b.px(x, y, (16, 12, 26, 255) if d > .8 else MESS[3])
                a = (math.atan2(y - 7.5, x - 7.5) + f * math.pi / 8) % (math.pi / 2)
                if .8 < d < 3.8 and a < .75:
                    b.px(x, y, EISEN[4 if a < .35 else 3])
    for x, y in ((3, 3), (12, 3), (3, 12), (12, 12)):
        b.px(x, y, EISEN[5 if x + y < 10 else 3])
    b.px(12, 7, "#a05a3c"); b.px(12, 8, "#7a4030")
    b.umriss()
    return b.im


def zelt(v):
    b = Bild(16, 16)
    r = ramp("#101c48", "#1c3474", "#2c549c", "#4a7ec4", "#80aee4", "#c0dcf8") if v == 0 else ramp("#481410", "#7c2a1a", "#ac4824", "#d87034", "#f49c58", "#ffd09c")
    for y in range(3, 14):
        hw = (y - 2) * .66
        for x in range(int(8 - hw), int(8 + hw) + 1):
            l = x < 8
            i = 3.7 if l else 2.1
            i += (hsh(x // 2, y // 3, 4) - .5) * .9 - ((x + (y // 3)) % 5 == 0) * .8 - (y == 13)
            b.px(x, y, g(r, i))
    for y in range(3, 14):                     # Naht am First und Saum
        b.px(int(8 - (y - 2) * .66), y, r[5])
    for y in range(7, 14):                     # Eingang mit Licht und zurückgeschlagener Klappe
        hw = (y - 6) * .42
        for x in range(int(8.5 - hw), int(8.5 + hw) + 1):
            b.px(x, y, "#2a1420" if y < 10 else "#5a3020")
        b.px(int(8.5 + hw) + 1, y, r[4])
    b.px(8, 11, "#ffcf70"); b.px(8, 12, "#f09a40"); b.px(9, 12, "#c06a30")
    b.px(8, 2, HOLZ[4]); b.px(8, 1, HOLZ[3]) if False else None
    b.rect(5, 9, 6, 10, r[1] if v else r[1]); b.px(5, 9, r[5])   # Flicken
    b.px(0, 13, HOLZ[4]); b.px(15, 13, HOLZ[3])                  # Heringe
    b.umriss()
    return b.im


def gondel(f):
    b = Bild(16, 16)
    dx = f
    b.px(8, 2, EISEN[4]); b.px(9, 2, EISEN[3]); b.px(8, 3, EISEN[3]); b.px(8 + dx, 4, EISEN[4]); b.px(8 + dx, 5, EISEN[2])
    R = ramp("#3c1022", "#641c34", "#943446", "#c0545a", "#e08872", "#f8c4a0")
    x0 = 3 + dx - (dx and 1)
    b.quader(x0, 6, x0 + 10, 13, R, base=3, seed=3)
    b.rect(x0, 6, x0 + 10, 6, HOLZ[5]); b.rect(x0, 7, x0 + 10, 7, HOLZ[3])
    for a in (1, 6):                           # Fenster mit warmem Licht
        b.rect(x0 + a, 8, x0 + a + 3, 10, "#ffc864"); b.rect(x0 + a, 10, x0 + a + 3, 10, "#d88838"); b.px(x0 + a, 8, "#fff0b8")
    b.rect(x0 + 5, 8, x0 + 5, 12, R[1]); b.rect(x0 + 1, 11, x0 + 9, 11, MESS[3]); b.rect(x0 + 1, 12, x0 + 9, 12, R[2])
    b.umriss()
    return b.im


# ======================================================================= Friedhof, Nest, Falle
def sockel(b, seed):
    for x in range(1, 11):
        for y in (11, 12):
            b.px(x, y, g(ERDE, 3 - (y == 12) - (x > 8) + (hsh(x // 2, y, seed) - .5) * 2.2))
    for x, y in ((1, 11), (1, 10), (2, 11), (10, 11), (10, 10), (9, 11)):
        b.px(x, y, g(GRAS, 2 + (y == 10) * 2 + x % 2))


def grab(art, moos=False):
    b = Bild(12, 14)
    if art == "cross":
        b.quader(5, 3, 6, 10, STEIN, base=4, seed=1, tex=.2); b.rect(3, 5, 8, 5, STEIN[4])
        b.px(5, 5, STEIN[6]); b.px(6, 6, STEIN[2]); b.px(6, 8, STEIN[1]); b.px(5, 9, STEIN[1])
    elif art == "round":
        for y in range(3, 11):
            for x in range(2, 10):
                if y == 3 and x in (2, 3, 8, 9) or y == 4 and x in (2, 9):
                    continue
                b.px(x, y, g(STEIN, 3.6 - (x > 7) * 1.4 + (x == 2 or y == 3) * 1.3 - (y > 8) - (hsh(x, y, 5) < .18)))
        for x in (4, 5, 6, 7):
            b.px(x, 6, STEIN[1])
        for x in (4, 5, 6):
            b.px(x, 8, STEIN[1])
        b.px(5, 4, STEIN[1]); b.px(6, 4, STEIN[1]); b.px(5, 5, STEIN[5])
        b.px(8, 9, STEIN[1]); b.px(7, 10, STEIN[1]); b.px(8, 5, STEIN[1])
        b.px(3, 10, "#ff9ac0"); b.px(3, 11, "#ffd0e0")
    elif art == "plank":
        for y in range(3, 11):
            for x in range(3, 9):
                if (y == 3 and x in (3, 6, 8)) or (y > 7 and x in (3, 8)):
                    continue
                b.px(x, y, g(HOLZ, 3.2 - (x > 6) + (x == 3) + (y == 3) - (hsh(x, y // 3, 5) < .35) * 1.4))
        for x in (4, 5, 6, 7):
            b.px(x, 5, HOLZ[0]) if x != 6 else None
            b.px(x, 7, HOLZ[0]) if x < 7 else None
        b.px(4, 4, EISEN[4]); b.px(7, 9, HOLZ[0])
    else:
        pilz(b, 5, 11, 5, 4, 3.6, 3)
        b.px(4, 9, "#2a1a2a"); b.px(5, 9, "#2a1a2a")
    sockel(b, len(art))
    if moos:
        for x, y, i in ((4, 3, 4), (5, 3, 3), (5, 4, 2), (3, 5, 3), (8, 4, 3), (7, 3, 4), (3, 6, 2)):
            if b.has(x, y):
                b.px(x, y, GRAS[i])
    b.umriss()
    return b.im


def frisch():
    b = Bild(12, 14)
    for y in range(8, 13):
        hw = 2.2 + (y - 8) * .85
        for x in range(int(6 - hw), int(6 + hw)):
            b.px(x, y, g(ERDE, 4.2 - (y - 8) * .55 - (x > 7) * .8 + (hsh(x // 2, y, 7) - .5) * 2))
    b.px(4, 11, STEIN[4]); b.px(8, 10, STEIN[3])
    b.px(6, 7, GRAS[3]); b.px(6, 6, GRAS[4]); b.px(7, 7, GRAS[2])
    for x, y, c in ((6, 3, "#ffb0d0"), (5, 4, "#ff8ab8"), (7, 4, "#e0689a"), (6, 5, "#c84a80"), (6, 4, "#ffe890")):
        b.px(x, y, c)
    b.umriss()
    return b.im


def laterne():
    b = Bild(16, 20)
    b.zyl(7, 8, 8, 17, STEIN); b.quader(5, 17, 10, 18, STEIN, base=3, seed=3)
    b.rect(6, 1, 9, 1, STEIN[5]); b.rect(5, 2, 10, 2, STEIN[4]); b.px(10, 2, STEIN[2]); b.rect(5, 8, 10, 8, STEIN[2])
    for y in range(3, 8):
        for x in range(6, 10):
            b.px(x, y, ("#fff4c8", "#ffd27a", "#f0a048")[min(2, abs(x * 2 - 15) // 2 + (y in (3, 7)))])
    b.rect(5, 3, 5, 7, STEIN[3]); b.rect(10, 3, 10, 7, STEIN[1])
    b.px(6, 14, GRAS[3]); b.px(6, 15, GRAS[2]); b.px(6, 16, GRAS[4]); b.px(9, 11, GRAS[2]); b.px(9, 12, GRAS[3])
    b.umriss()
    return b.im


def nest(mode, f):
    b = Bild(24, 16)
    G = ramp("#1a3a2c", "#2c6246", "#4a9468", "#7cc894", "#c4f0c0")
    L = ramp("#3a2458", "#64468c", "#9a78c0", "#ccaee6", "#f2e2ff")
    E = ramp("#16403e", "#286a62", "#48988a", "#7cc8b2", "#c0f0da")
    if mode != "empty":
        for i, (cx, cy, rx, ry, r) in enumerate(((7, 7.4, 3.4, 3.8, E), (17, 7.6, 3.2, 3.6, E), (12, 6.4, 3.3, 4.2, L))):
            w = .35 * math.sin((f + i * 1.4) * math.pi / 2)            # Eier wackeln ein wenig
            b.blob(cx + w, cy, rx, ry, r)
            for k in range(3):                                            # Sprenkel
                x, y = int(cx - 1 + hsh(k, i, 3) * 3), int(cy - 1 + hsh(k, i, 4) * 3)
                b.px(x, y, r[1])
    else:
        for x, y, c in ((7, 8, E[3]), (6, 9, E[2]), (8, 9, E[1]), (8, 8, E[4]), (16, 9, L[3]), (17, 8, L[4]), (18, 9, L[2]), (12, 9, E[3]), (13, 9, E[1])):
            b.px(x, y, c)
    # geflochtener Rand: Zweige kreuz und quer
    for y in range(9, 15):
        hw = 10.4 - abs(y - 11) * .9
        for x in range(int(12 - hw), int(12 + hw)):
            q = (x + y * 2) % 7 if (x // 5 + y // 3) % 2 else (x - y * 2) % 7
            b.px(x, y, g(HOLZ, 2.6 - (y - 10) * .35 - (x > 17) * .7 + (q == 0) * 1.6 - (q == 2) * 1.6 + (hsh(x, y, 9) - .5)))
    for x0, y0, x1, y1 in ((2, 10, 0, 8), (21, 10, 23, 8), (5, 9, 3, 7), (18, 9, 21, 7), (10, 14, 12, 15)):  # abstehende Zweige
        for t in range(3):
            b.px(round(x0 + (x1 - x0) * t / 2), round(y0 + (y1 - y0) * t / 2), HOLZ[4 if t else 2])
    # Glibber tropft über den Rand
    for x, n in ((5, 3), (6, 2), (14, 4), (15, 3), (19, 2)):
        for y in range(9, 9 + n):
            b.px(x, y, G[3 if y < 10 else 2])
        b.px(x, 9 + n - 1, G[4] if n > 2 else G[3])
    b.umriss()
    if mode == "hurt":                         # kurzer Treffer: etwas heller (kein Schachbrett, kein Weiß)
        im = b.im
        p = im.load()
        k = (.34, .16)[f]
        for y in range(16):
            for x in range(24):
                c = p[x, y]
                if c[3] and c != OUT:
                    p[x, y] = tuple(int(c[i] + ((255, 226, 200)[i] - c[i]) * k) for i in range(3)) + (c[3],)
    return b.im


def falle(mode, f):
    b = Bild(16, 16)
    G = ramp("#16402a", "#287040", "#4aa458", "#86d678", "#d4ffb4")
    for y in (13, 14):
        for x in range(2, 14):
            b.px(x, y, g(HOLZ, 4 - (y == 14) * 2 - (hsh(x // 3, y, 2) < .4)))
    b.px(3, 13, EISEN[4]); b.px(12, 13, EISEN[3])
    if mode == "set":                          # flache Zahnbügel, in der Mitte klebriger Köder
        for x in range(2, 14):
            b.px(x, 12, g(EISEN, 4 - (x > 9)))
        for x in (2, 4, 11, 13):
            b.px(x, 11, EISEN[5])
        for x, y, i in ((6, 11, 2), (7, 11, 3), (8, 11, 2), (9, 11, 1), (6, 12, 1), (7, 12, 2), (8, 12, 2), (9, 12, 1), (7, 10, 4), (8, 10, 3), (10, 12, 1), (5, 12, 1)):
            b.px(x, y - (f == 1 and y == 10 and x == 7), G[i])
        b.px(9, 13, G[2]); b.px(9, 14, G[1])
    else:
        h = (3, 9, 8)[f]
        for i in range(h + 1):
            t = i / h
            hw = 5.5 * (1 - t) ** .7 if f else 5.5 - t * 2.5
            for s in (-1, 1):
                x = int(7.5 + s * hw + (s > 0) * .5)
                b.px(x, 12 - i, g(EISEN, 4 - (s > 0) - (i % 3 == 2)))
                if i % 2 and f:
                    b.px(x - s, 12 - i, EISEN[5])
        if f:
            for x, y in ((6, 12), (7, 12), (8, 12), (9, 12), (5, 11), (10, 11)):
                b.px(x, y, G[2 + x % 2])
    b.umriss()
    if mode == "snap" and f:
        for x, y in ((2, 3), (13, 3), (7, 0)) if f == 1 else ((1, 5), (14, 5), (3, 1), (12, 1)):
            b.px(x, y, "#ffe8a0" if f == 1 else "#c8a868")
    return b.im


# ======================================================================= einsetzen
def setze(sheets, name, teile):
    """Bilder einzelner Animationen ersetzen, Reihenfolge und Zahl wie im alten Sheet; geteilte Bilder nur einmal"""
    im, w, h, an = sheets[name]
    im = im.copy()
    cols = max(1, im.width // w)
    for a, bilder in teile.items():
        v = an[a]
        fr = v["frames"] if isinstance(v, dict) else v[0]
        fr = list(range(v.get("start", 0), v.get("start", 0) + fr)) if isinstance(fr, int) else list(fr)
        for i, f in enumerate(fr):
            q = bilder[i % len(bilder)]
            assert q.size == (w, h), (name, a, q.size)
            im.paste(q, (f % cols * w, f // cols * h))
    sheets[name] = (im, w, h, an)


GRAB = [("cross", 0), ("round", 0), ("plank", 0), ("shroom", 0), ("cross", 1), ("round", 1), ("plank", 1)]


def teile():
    return {
        "cave_tree": {**{f"tree_{c}": [tree(f"tree_{c}", f) for f in range(4)] for c in "abcde"}, "stump": [stumpf()]},
        "rescue": {"amber_block": [bernstein(True)], **{f"amber_{i}": [bernstein(False, i)] for i in range(3)}, "burrow_block": [bau("block")], "burrow_back": [bau("back")], "burrow_lip": [bau("lip")]},
        "expedition2": {"goal_ruine": [ruine(v) for v in range(3)], "goal_pilz": [goal_pilz(v) for v in range(3)], "goal_kristall": [goal_kristall(f) for f in range(4)],
                        "goal_lager": [goal_lager(0), goal_lager(1)], "pocket_water": [tasche(False, f) for f in range(4)], "pocket_gas": [tasche(True, f) for f in range(4)],
                        "pump": [pumpe(f) for f in range(4)], "vent": [luefter(f) for f in range(4)], "camp_tent": [zelt(0), zelt(1)], "cable_car": [gondel(0), gondel(1)]},
        "grave": {**{a: [grab(a)] for a in ("cross", "round", "plank", "shroom")}, "grave": [grab(a, m) for a, m in GRAB]},
        "grave_fresh": {"fresh": [frisch()]},
        "friedhof_props": {"lantern": [laterne()]},
        "monster_nest": {"idle": [nest("idle", f) for f in range(4)], "hurt": [nest("hurt", f) for f in range(2)], "empty": [nest("empty", 0)]},
        "trap": {"set": [falle("set", f) for f in range(2)], "snap": [falle("snap", f) for f in range(3)]},
    }


def add_mine48(sheets):
    for name, t in teile().items():
        setze(sheets, name, t)


if __name__ == "__main__":
    s, W = 6, 1700
    im = Image.new("RGB", (W, 1200), (40, 32, 58))
    x = y = 4
    rh = 0
    for t in teile().values():
        for bilder in t.values():
            for a in bilder:
                q = a.resize((a.width * s, a.height * s), 0)
                if x + q.width > W:
                    x, y, rh = 4, y + rh + 6, 0
                im.paste(q, (x, y), q)
                x += q.width + 6
                rh = max(rh, q.height)
    im.crop((0, 0, W, y + rh + 4)).save(sys.argv[1])
