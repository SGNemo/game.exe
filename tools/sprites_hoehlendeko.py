"""Runde 30 „Lieblose Grafiken neu zeichnen“ (nur Optik, Wunsch der Person: jede Grafik mit Liebe, sofort zu erkennen,
klare Pixel-Art mit dunklem Rand, gemütlich und dunkel, keine Stilbrüche).

Die häufigsten Höhlen-Deko-Bilder (Sheet `cave_deco`, 16×16) von Hand neu gesetzt: Wurzeln, Spinnweben, Pilze, Knochen,
Fossilien, Kristalle, Tropfsteine, Ranken, Moos, Würmer, Glühwürmchen, Lore und Schienen … Gleiche Namen, gleiche Zahl an
Varianten, gleiche Lage im Bild (Boden-Deko unten, hängende oben), damit das Spiel nichts ändern muss.
Läuft in make_sprites.main() nach allen anderen Runden.
"""
import math
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402

FIX = {
    'O': '#120c1c',
    'B': '#efe4c8', 'b': '#cbbb96', 'c': '#8f8066',
    'W': '#a06a44', 'w': '#74482f', 'v': '#4a2c1e',
    'R': '#8e6040', 'r': '#62402a', 'd': '#3e271a',
    'G': '#8cc056', 'g': '#5a8a3a', 'h': '#365a2a',
    '1': '#262034', '2': '#3a3250', '3': '#544a6c', '4': '#786c92',
    'm': '#c0c4d0', 'M': '#7a7e90', 'k': '#44465a',
    't': '#9ad8f0', 'T': '#4c8cb8', 'u': '#2a4a74',
    'Y': '#ffe49a', 'y': '#e8b040', 'n': '#9a6a20',
    'e': '#aaa6c0', 'E': '#6a6684',
    'z': '#c8ffe0', 'Z': '#6ad8a8',
    'p': '#e88aa0', 'P': '#b0506a',
    # Runde 31: Glut/Lava, Asche, Dampf
    'F': '#ffd27a', 'f': '#f08a3a', 'x': '#b0402a', 'X': '#5a2026',
    'S': '#8a8296', 's': '#5e5868', 'i': '#3c3644',
    'K': '#b6a0e0', 'Q': '#7a62a8',
    # Wiesen-Grün wie die Gras-Blöcke oben am Feld
    'J': '#8fd69a', 'j': '#4f9e70', 'H': '#2f6552',
}
# Farb-Leitern für Kristalle/Pilze (A hell, a mittel, q dunkel)
RAMPS = {
    'lila': ('#e2c8ff', '#a47ae8', '#5e3aa0'), 'teal': ('#b8fff0', '#46d0c0', '#1e7a80'),
    'pink': ('#ffd0e8', '#f070b0', '#962a6a'), 'gruen': ('#d8ffb0', '#78d050', '#3a7a2a'),
    'blau': ('#d0ecff', '#6aa8f0', '#2e4e9a'), 'orange': ('#ffe0b0', '#f09040', '#9a4a1e'),
    'rot': ('#ffc8b8', '#e0604a', '#8a2a2a'), 'gelb': ('#fff0b0', '#e8c048', '#9a7420'),
    'obsidian': ('#8a74b8', '#3e3058', '#1c1428'), 'eis': ('#f0fcff', '#a8e0f8', '#5a9ac8'),
    'stein': ('#8e86a6', '#5a5272', '#342e48'),
    'herz': ('#f2a0c8', '#b83c78', '#661c46'),
}


def hexc(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def to_img(g, ramp='lila'):
    pal = {k: hexc(v) for k, v in FIX.items()}
    A, a, q = RAMPS[ramp]
    pal.update(A=hexc(A), a=hexc(a), q=hexc(q))
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = im.load()
    for y in range(16):
        for x in range(16):
            ch = g.a[y][x]
            if ch != '.':
                px[x, y] = pal[ch]
    return im


def ramp_fill(g, pts, hi='A', mid='a', lo='q'):
    """Polygon (Prisma) füllen: linkes Drittel hell, Mitte, rechts dunkel."""
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    for y in range(min(ys), max(ys) + 1):
        inside = []
        for x in range(min(xs), max(xs) + 1):
            if _pin(x + .5, y + .5, pts):
                inside.append(x)
        if not inside:
            continue
        L, R = inside[0], inside[-1]
        for x in inside:
            rel = (x - L) / max(R - L, 1)
            g.p(x, y, hi if rel < .34 and R > L else lo if rel > .66 else mid)


def _pin(x, y, pts):
    n = len(pts)
    c = False
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi:
            c = not c
        j = i
    return c


def prism(g, x, base, h, w, lean=0):
    """Kristall-Säule: Spitze oben, Grundlinie `base`."""
    hw = w / 2
    top = (x + lean, base - h)
    pts = [(round(x - hw), base + 1), (round(x - hw + lean * .6), base - h + w // 2 + 1), top,
           (round(x + hw + lean * .6), base - h + w // 2 + 1), (round(x + hw), base + 1)]
    ramp_fill(g, pts)
    g.p(round(top[0]), round(top[1]) + 1, 'A')


# ---------------------------------------------------------------- Boden
def mushroom(v):
    g = G(16, 16)
    specs = [[(5, 9, 3, 'rot'), (10, 11, 2, 'rot')], [(8, 8, 4, 'gelb')], [(4, 11, 2, 'lila'), (9, 9, 3, 'lila'), (13, 12, 1, 'lila')]][v]
    for (x, top, r, _) in specs:
        stem_h = 15 - top - 1
        g.r(x - 1 if r > 1 else x, top + 1, 2 if r > 1 else 1, stem_h, 'b')
        g.p(x - 1 if r > 1 else x, top + 1, 'c')
        for yy in range(-2 if r > 2 else -1, 1):
            for xx in range(-r, r + 1):
                if abs(xx) <= r + yy * (1 if r > 2 else 1) + (1 if yy == 0 else 0) and not (yy < 0 and abs(xx) > r - 1 + yy + 1):
                    g.p(x + xx, top + yy, 'A' if yy < 0 and xx < 0 else 'q' if yy == 0 else 'a')
        g.r(x - r + 1, top + 1, 2 * r - 1, 1, 'q')
        if r >= 3:
            g.p(x - 1, top - 1, 'B'); g.p(x + 1, top, 'B'); g.p(x - 2, top, 'B')
        elif r == 2:
            g.p(x - 1, top - 1, 'B')
    g.r(2, 15, 12, 1, 'h')
    g.out()
    g.r(0, 15, 16, 1, '.')
    for x in range(3, 13):
        if g.g(x, 14) != '.':
            g.p(x, 15, 'h')
    return g, specs[0][3]


def crystal_small(v):
    g = G(16, 16)
    sets = [[(9, 15, 7, 3, -1), (11, 15, 4, 3, 1)], [(8, 15, 8, 3, 0), (5, 15, 4, 3, -1)],
            [(7, 15, 6, 3, -1), (10, 15, 8, 3, 1)], [(9, 15, 5, 3, 0), (6, 15, 3, 3, -1), (12, 15, 4, 3, 1)]]
    for s in sets[v]:
        prism(g, *s)
    g.out()
    return g


def crystal_big(v):
    g = G(16, 16)
    sets = [[(6, 15, 9, 4, -2), (10, 15, 12, 5, 1), (13, 15, 5, 3, 2)], [(8, 15, 12, 5, 0), (4, 15, 6, 3, -2), (12, 15, 7, 3, 2)],
            [(5, 15, 10, 4, -1), (10, 15, 9, 5, 2), (8, 15, 5, 3, 0)]]
    for s in sets[v]:
        prism(g, *s)
    g.out()
    return g


def crystal_cluster(v):
    g = G(16, 16)
    sets = [[(3, 15, 6, 3, -2), (7, 15, 11, 4, -1), (11, 15, 9, 4, 1), (14, 15, 5, 3, 2)],
            [(4, 15, 8, 4, -2), (9, 15, 12, 5, 0), (13, 15, 6, 3, 2)],
            [(3, 15, 5, 3, -1), (6, 15, 9, 4, -1), (10, 15, 7, 4, 1), (13, 15, 10, 4, 1)]]
    for s in sets[v]:
        prism(g, *s)
    g.r(2, 15, 13, 1, '2')
    g.out()
    return g


def gems(v):
    g = G(16, 16)
    sets = [[(6, 15, 6, 3, -1), (10, 15, 8, 3, 1)], [(8, 15, 7, 3, 0), (11, 15, 4, 3, 2), (5, 15, 3, 3, -1)]]
    for s in sets[v]:
        prism(g, *s)
    g.r(4, 15, 9, 1, '3')
    g.out()
    return g


def obsidian_shard(v):
    g = G(16, 16)
    if v == 0:
        ramp_fill(g, [(4, 16), (6, 6), (8, 4), (10, 8), (12, 16)])
        ramp_fill(g, [(10, 16), (12, 10), (14, 16)])
    else:
        ramp_fill(g, [(3, 16), (6, 9), (9, 16)])
        ramp_fill(g, [(7, 16), (9, 5), (11, 4), (13, 16)])
    for y in range(6, 15, 3):
        x = 7 + (y % 2)
        if g.g(x, y) != '.':
            g.p(x, y, 'A')
    g.out()
    return g


def stalagmite(v):
    g = G(16, 16)
    if v == 0:
        ramp_fill(g, [(3, 16), (6, 8), (7, 4), (8, 8), (11, 16)], 'A', 'a', 'q')
        ramp_fill(g, [(10, 16), (12, 11), (14, 16)])
    else:
        ramp_fill(g, [(2, 16), (5, 10), (7, 9), (9, 16)])
        ramp_fill(g, [(7, 16), (10, 6), (11, 3), (12, 7), (15, 16)])
    for y in range(5, 15, 3):
        for x in range(16):
            if g.g(x, y) == 'a' and g.g(x - 1, y) == 'A':
                g.p(x, y, 'q')
                break
    g.out()
    return g


def bones(v):
    g = G(16, 16)
    if v == 0:  # gekreuzte Knochen
        for (x0, y0, x1, y1) in ((3, 12, 12, 15), (3, 15, 12, 12)):
            g.l(x0, y0, x1, y1, 'b')
        for (x, y) in ((2, 11), (2, 15), (13, 11), (13, 15)):
            g.r(x, y - 1 if y > 12 else y, 2, 2, 'B')
        g.p(7, 13, 'c'); g.p(8, 14, 'c')
    else:  # ein langer Knochen + Wirbel
        g.l(2, 14, 11, 12, 'b'); g.l(2, 15, 11, 13, 'c')
        g.r(1, 13, 2, 3, 'B'); g.r(11, 11, 2, 3, 'B'); g.p(12, 13, 'b'); g.p(2, 15, 'b')
        g.r(13, 14, 2, 2, 'b'); g.p(13, 14, 'B')
    g.out()
    return g


def skull_pile():
    g = G(16, 16)
    # Schädel links, Knochen rechts
    g.d(5, 12, 3, 3, None, lambda x, y: 'B' if x + y < -1 else 'c' if x + y > 2 else 'b')
    g.r(3, 11, 2, 2, 'O'); g.r(6, 11, 2, 2, 'O'); g.p(5, 13, 'O')
    g.r(3, 15, 5, 1, 'b'); g.p(4, 15, 'O'); g.p(6, 15, 'O')
    g.l(9, 15, 15, 12, 'b'); g.r(14, 11, 2, 2, 'B'); g.p(9, 14, 'B')
    g.l(10, 12, 14, 15, 'c'); g.p(10, 11, 'B')
    g.out()
    return g


def ribs():
    g = G(16, 16)
    # Brustkorb liegt auf dem Boden: Wirbelsäule unten, Rippen-Bögen nach oben
    g.l(2, 15, 14, 15, 'b')
    for x in range(2, 15, 2):
        g.p(x, 15, 'B')
    for n, x in enumerate(range(3, 14, 3)):
        h = [6, 9, 10, 8][n]
        for k in range(h):
            g.p(x + (1 if k > h * .55 else 0) + (1 if k > h * .85 else 0), 14 - k, 'B' if k > h - 3 else 'b')
    g.out()
    return g


def worm():
    g = G(16, 16)
    # dicker Regenwurm im Bogen, Ringe, Köpfchen mit Auge
    for x in range(2, 12):
        y = 13 - round(2 * math.sin((x - 2) / 9 * math.pi))
        g.p(x, y, 'p'); g.p(x, y + 1, 'p'); g.p(x, y + 2, 'P')
        if x % 3 == 0:
            g.p(x, y, 'P'); g.p(x, y + 1, 'P')
    g.r(11, 11, 3, 3, 'p'); g.p(11, 13, 'P'); g.p(13, 13, 'P')
    g.p(12, 12, 'O'); g.p(12, 11, 'e'); g.p(14, 12, 'p')
    g.out()
    return g


def puddle():
    g = G(16, 16)
    g.r(3, 14, 10, 2, 'T'); g.r(4, 14, 8, 1, 't'); g.r(2, 15, 12, 1, 'u'); g.p(6, 14, 'e'); g.p(10, 15, 'T')
    g.out()
    g.r(0, 15, 16, 1, '.')
    g.r(2, 15, 12, 1, 'u'); g.r(4, 15, 8, 1, 'T')
    return g


def moss_patch(v):
    g = G(16, 16)
    w = (1, 14) if v == 0 else (3, 12)
    for x in range(w[0], w[0] + w[1]):
        h = 1 + ((x * 5 + v * 3) % 3)
        for y in range(h):
            g.p(x, 15 - y, 'G' if y == h - 1 else 'g')
    for x in range(w[0] + 2, w[0] + w[1] - 1, 4):
        g.p(x, 15 - 3 - (x % 2), 'G'); g.p(x, 15 - 2, 'g')
    if v == 1:
        g.p(6, 11, 'Y'); g.p(10, 12, 'p')
    g.out()
    g.r(0, 15, 16, 1, '.')
    for x in range(w[0], w[0] + w[1]):
        g.p(x, 15, 'h')
    return g


def mushroom_glow(v):
    g = G(16, 16)
    specs = [[(5, 8, 3), (11, 11, 2)], [(8, 7, 4)], [(4, 10, 2), (8, 7, 3), (12, 11, 2)]][v]
    for (x, top, r) in specs:
        g.r(x, top + 1, 1, 15 - top - 1, 'e')
        if r > 2:
            g.p(x - 1, 15 - 1, 'E')
        for yy in range(-(r - 1), 1):
            for xx in range(-r, r + 1):
                if xx * xx / (r + .3) ** 2 + (yy / (r - .2 if r > 1 else 1)) ** 2 <= 1.05:
                    g.p(x + xx, top + yy, 'A' if yy < 0 and xx <= 0 else 'a' if yy < 0 else 'q')
        g.r(x - r + 1, top, 2 * r - 1, 1, 'q')
        g.p(x - 1, top - r + 2, 'e')
        for k in range(-r + 1, r, 2):
            g.p(x + k, top + 1, 'A')
    g.out()
    return g


def minecart():
    g = G(16, 16)
    g.r(2, 7, 12, 1, 'm'); g.r(3, 8, 10, 4, 'M'); g.r(3, 8, 10, 1, 'm'); g.r(4, 9, 8, 2, 'k')
    for x in (4, 8, 12): g.p(x, 9, 'M')
    # Erz im Wagen
    g.r(4, 5, 3, 2, 'a'); g.p(4, 5, 'A'); g.r(7, 6, 3, 1, 'y'); g.p(7, 5, 'Y'); g.r(10, 5, 2, 2, 'a'); g.p(10, 5, 'A')
    g.r(3, 12, 10, 1, 'k')
    for x in (5, 10):
        g.r(x - 1, 13, 3, 2, 'k'); g.p(x, 13, 'M'); g.p(x, 14, 'm')
    g.out()
    g.r(0, 15, 16, 1, '.')
    g.r(0, 15, 16, 1, 'v'); [g.p(x, 15, 'W') for x in range(1, 16, 5)]
    return g


def rails():
    g = G(16, 16)
    # Schwellen aus Holz, darauf eine Eisen-Schiene (durchgehend, damit Stücke aneinander passen)
    for x in (1, 6, 11):
        g.r(x, 14, 4, 2, 'w'); g.r(x, 14, 4, 1, 'W'); g.p(x + 3, 15, 'v')
    g.r(0, 12, 16, 1, 'm'); g.r(0, 13, 16, 1, 'M')
    for x in (2, 7, 12):
        g.p(x, 13, 'k')
    return g


def pickaxe():
    g = G(16, 16)
    g.l(4, 14, 11, 6, 'W'); g.l(5, 14, 12, 6, 'w')
    g.l(7, 3, 10, 4, 'm'); g.l(10, 4, 13, 7, 'M'); g.l(13, 7, 14, 10, 'M'); g.p(7, 3, 'm'); g.p(6, 3, 'M'); g.p(14, 11, 'k')
    g.p(11, 5, 'k')
    g.out()
    return g


def beam_frame():
    g = G(16, 16)
    g.r(1, 1, 3, 15, 'w'); g.r(1, 1, 1, 15, 'W'); g.r(12, 1, 3, 15, 'w'); g.r(12, 1, 1, 15, 'W')
    g.r(0, 0, 16, 3, 'w'); g.r(0, 0, 16, 1, 'W'); g.r(0, 2, 16, 1, 'v')
    for y in (5, 9, 13):
        g.p(2, y, 'v'); g.p(13, y, 'v')
    g.l(4, 3, 6, 5, 'w'); g.l(11, 3, 9, 5, 'w')  # Streben
    g.p(2, 1, 'm'); g.p(13, 1, 'm')
    return g


# ---------------------------------------------------------------- hängend (oben)
def roots():
    g = G(16, 16)
    for (pts, c) in (([(7, 0), (6, 4), (8, 8), (7, 12)], 'R'), ([(6, 3), (3, 7), (4, 10)], 'r'), ([(8, 6), (11, 9), (11, 12)], 'r'),
                     ([(9, 0), (10, 3), (12, 5)], 'r')):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            g.l(x0, y0, x1, y1, c)
    g.r(6, 0, 4, 2, 'R'); g.p(6, 0, 'd'); g.r(7, 2, 1, 3, 'R')
    for (x, y) in ((7, 12), (4, 10), (11, 12), (12, 5)):
        g.p(x, y + 1, 'd')
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(5, 0, 6, 1, 'R'); g.p(9, 0, 'r')
    return g


def roots_hang():
    g = G(16, 16)
    for n, x in enumerate((4, 8, 12)):
        L = (11, 13, 8)[n]
        for y in range(L):
            g.p(x + (1 if y > L // 2 else 0) - (1 if y > L - 3 and n == 0 else 0), y, 'R' if y < 3 else 'r')
        g.p(x - 1, 5, 'r'); g.p(x - 2, 6, 'r')
    g.p(8, 12, 'G'); g.p(9, 13, 'g')
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(2, 0, 12, 1, 'd'); [g.p(x, 0, 'R') for x in (4, 8, 12)]
    return g


def cobweb():
    g = G(16, 16)
    # Ecke oben links: Speichen + Fäden
    for (x1, y1) in ((11, 0), (10, 5), (7, 8), (3, 10), (0, 11)):
        g.l(0, 0, x1, y1, 'E')
    for r in (4, 8):
        prev = None
        for (x1, y1) in ((11, 0), (10, 5), (7, 8), (3, 10), (0, 11)):
            L = math.hypot(x1, y1); p = (round(x1 * r / L), round(y1 * r / L))
            if prev:
                g.l(prev[0], prev[1], p[0], p[1], 'e')
            prev = p
    return g


def web_spider():
    g = cobweb_small()
    # Spinne am Faden
    g.l(10, 0, 10, 8, 'E')
    g.r(9, 9, 3, 3, 'k'); g.p(9, 9, 'M'); g.p(10, 10, 'p')
    for (x0, x1, y) in ((8, 6, 9), (8, 6, 11), (12, 14, 9), (12, 14, 11)):
        g.l(x0, y, x1, y + 1, 'k')
    return g


def cobweb_small():
    g = G(16, 16)
    for (x1, y1) in ((7, 0), (6, 4), (3, 6), (0, 7)):
        g.l(0, 0, x1, y1, 'E')
    for r in (3, 5):
        prev = None
        for (x1, y1) in ((7, 0), (6, 4), (3, 6), (0, 7)):
            L = math.hypot(x1, y1); p = (round(x1 * r / L), round(y1 * r / L))
            if prev:
                g.l(prev[0], prev[1], p[0], p[1], 'e')
            prev = p
    return g


def stalactite():
    g = G(16, 16)
    ramp_fill(g, [(2, 0), (14, 0), (12, 3), (10, 6), (9, 13), (8, 14), (7, 8), (5, 4), (4, 3)], 'A', 'a', 'q')
    ramp_fill(g, [(3, 0), (6, 0), (5, 7), (4, 8)], 'A', 'a', 'q')
    ramp_fill(g, [(11, 0), (14, 0), (12, 9)], 'A', 'a', 'q')
    g.p(8, 15, 't')
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(2, 0, 13, 1, 'q')
    return g


def icicle():
    g = G(16, 16)
    for (x, L) in ((4, 9), (8, 13), (11, 7), (13, 4)):
        for y in range(L):
            w = 2 if y < L * .55 else 1
            for k in range(w):
                g.p(x + k, y, 'A' if k == 0 else 'a')
        g.p(x, L, 't')
    g.r(2, 0, 13, 2, 'a'); g.r(2, 0, 13, 1, 'A')
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(2, 0, 13, 1, 'A')
    return g


def vine():
    g = G(16, 16)
    for (x, L, ph) in ((4, 14, 0), (9, 11, 2), (12, 8, 1)):
        for y in range(L):
            xx = x + (1 if (y + ph) % 6 >= 3 else 0)
            g.p(xx, y, 'g')
            if (y + ph) % 4 == 1:
                g.p(xx - 1, y, 'G'); g.p(xx - 2, y + 1, 'g')
            if (y + ph) % 4 == 3:
                g.p(xx + 1, y, 'G'); g.p(xx + 2, y + 1, 'g')
    g.p(5, 14, 'p'); g.p(10, 11, 'Y')
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(3, 0, 11, 1, 'h')
    return g


def glowworms():
    g = G(16, 16)
    for (x, L) in ((3, 6), (5, 10), (8, 7), (10, 11), (13, 5)):
        g.l(x, 0, x, L - 1, 'E')
        g.p(x, L, 'z'); g.p(x, L + 1, 'Z')
    return g


# ---------------------------------------------------------------- Wand
def fossil_fish():
    g = G(16, 16)
    # kleines Fisch-Gerippe mit Schädel, Wirbeln, Rippen, Schwanz
    g.d(3, 8, 2, 2, None, lambda x, y: 'B' if x + y < 0 else 'b')
    g.p(2, 7, 'O'); g.p(1, 9, 'c'); g.p(2, 10, 'c')
    for x in range(5, 12):
        g.p(x, 8, 'B' if x % 2 else 'b')
    for x in range(6, 12, 2):
        L = 3 if x < 10 else 2
        for k in range(1, L + 1):
            g.p(x + (k > 1), 8 - k, 'b'); g.p(x + (k > 1), 8 + k, 'c')
    g.l(12, 8, 14, 5, 'b'); g.l(12, 8, 14, 11, 'b'); g.p(13, 8, 'c'); g.p(14, 7, 'c'); g.p(14, 9, 'c')
    g.out()
    return g


def fossil_shell():
    g = G(16, 16)
    cx, cy, R = 7, 8, 5
    a = R / (2 * math.pi * 2.0)
    for y in range(-R, R + 1):
        for x in range(-R, R + 1):
            r = math.hypot(x, y)
            if r > R + .3:
                continue
            th = math.atan2(y, x) % (2 * math.pi)
            best = min(abs(r - a * (th + 2 * math.pi * k)) for k in range(3))
            if best < .6 and r > 1:
                c = 'O'
            elif best < 1.2:
                c = 'c'
            else:
                c = 'B' if x + y < -2 else 'b'
            g.p(cx + x, cy + y, c)
    g.out()
    return g


def gold_vein():
    g = G(16, 16)
    pts = [(0, 6), (3, 5), (6, 6), (9, 4), (12, 5), (15, 4)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        g.l(x0, y0, x1, y1, 'y')
    for (x, y) in ((3, 5), (9, 4), (13, 5)):
        g.r(x - 1, y - 1, 2, 2, 'y'); g.p(x - 1, y - 1, 'Y')
    g.p(6, 7, 'n'); g.p(11, 6, 'n'); g.p(7, 5, 'Y')
    g.out()
    return g


def coral(v):
    g = G(16, 16)
    def br(pts):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            g.l(x0, y0, x1, y1, 'a'); g.l(x0 + 1, y0, x1 + 1, y1, 'q')
    if v == 0:
        br([(7, 15), (7, 10), (4, 7), (4, 4)]); br([(7, 11), (10, 8), (10, 4)]); br([(4, 7), (2, 6)]); br([(10, 8), (13, 6), (13, 3)])
    else:
        br([(8, 15), (8, 9), (6, 5)]); br([(8, 10), (11, 6), (12, 3)]); br([(6, 5), (3, 4), (3, 2)]); br([(8, 12), (4, 10)])
    for y in range(16):
        for x in range(16):
            if g.g(x, y) == 'a' and g.g(x, y - 1) == '.':
                g.p(x, y, 'A')
    g.out()
    return g


# ---------------------------------------------------------------- Runde 30b: weitere häufige Deko
def candle(v):
    g = G(16, 16)
    sets = [[(7, 9, 3)], [(5, 10, 2), (9, 8, 3)], [(4, 11, 2), (7, 9, 3), (11, 12, 2)]][v]
    for (x, top, w) in sets:
        g.r(x, top, w, 15 - top, 'B'); g.r(x + w - 1, top, 1, 15 - top, 'b'); g.p(x, top, 'b')
        g.p(x + w // 2, top - 1, 'v')
        g.p(x + w // 2, top - 2, 'y'); g.p(x + w // 2, top - 3, 'Y')
        g.p(x + w - 1, top + 2, 'B')  # Wachstropfen
    g.r(3, 15, 11, 1, 'c')
    g.out()
    return g


def skull(v):
    g = G(16, 16)
    g.d(8, 11, 3, 3, None, lambda x, y: 'B' if x + y < -1 else 'c' if x + y > 2 else 'b')
    g.r(6, 10, 2, 2, 'O'); g.r(9, 10, 2, 2, 'O'); g.p(8, 12, 'O')
    g.r(6, 14, 5, 2, 'b'); g.p(7, 15, 'O'); g.p(9, 15, 'O'); g.p(6, 15, 'c'); g.p(10, 15, 'c')
    if v == 1:  # mit Kerze obendrauf
        g.r(8, 5, 2, 3, 'B'); g.p(9, 5, 'b'); g.p(8, 4, 'y'); g.p(8, 3, 'Y')
    else:       # mit Moos
        g.p(6, 8, 'G'); g.p(7, 7, 'g'); g.p(8, 8, 'G')
    g.out()
    return g


def lantern(v):
    g = G(16, 16)
    g.l(7, 0, 7, 3, 'k')
    g.r(5, 4, 5, 1, 'M'); g.r(6, 3, 3, 1, 'k')
    g.r(5, 5, 5, 6, 'k'); g.r(6, 5, 3, 6, 'y' if v == 0 else 'T'); g.r(6, 6, 2, 3, 'Y' if v == 0 else 't'); g.p(7, 7, 'B' if v == 0 else 'e')
    g.r(5, 11, 5, 1, 'M'); g.p(7, 12, 'k')
    g.out()
    return g


def mushroom_big(v):
    g = G(16, 16)
    g.r(7, 8, 3, 8, 'b'); g.r(7, 8, 1, 8, 'B'); g.r(9, 8, 1, 8, 'c'); g.r(6, 14, 5, 2, 'b')
    for yy in range(-4, 1):
        for xx in range(-6, 7):
            if (xx / 6.5) ** 2 + ((yy + .3) / 4.6) ** 2 <= 1:
                g.p(8 + xx, 7 + yy, 'A' if yy < -1 and xx < 1 else 'q' if yy == 0 else 'a')
    g.r(4, 8, 9, 1, 'q')
    for (x, y) in ((5, 5), (8, 4), (11, 6), (6, 3)):
        g.p(x, y, 'B')
    g.out()
    return g


def barrel_old(v):
    g = G(16, 16)
    g.r(5, 6, 7, 10, 'w')
    for x in (6, 8, 10):
        g.r(x, 6, 1, 10, 'W' if x == 6 else 'v')
    g.r(5, 7, 7, 1, 'M'); g.r(5, 13, 7, 1, 'M'); g.r(5, 7, 1, 1, 'm'); g.r(5, 13, 1, 1, 'm')
    g.r(5, 6, 7, 1, 'W')
    if v == 1:
        g.p(10, 9, 'd'); g.p(9, 10, 'd'); g.r(4, 15, 2, 1, 'G'); g.p(12, 15, 'g')
    g.out()
    return g


def clay_pot(v):
    g = G(16, 16)
    col = [('W', 'w', 'v'), ('Y', 'y', 'n'), ('t', 'T', 'u')][v]
    for y in range(7, 16):
        r = [2, 3, 4, 4, 4, 4, 3, 3, 2][y - 7]
        for x in range(-r, r + 1):
            g.p(8 + x, y, col[0] if x < -r // 2 else col[2] if x > r // 2 else col[1])
    g.r(6, 6, 5, 1, col[1]); g.r(6, 6, 5, 1, col[0]); g.p(10, 6, col[2])
    g.r(5, 11, 7, 1, col[2]); g.p(6, 10, 'B')
    g.out()
    return g


def ice_block(v):
    g = G(16, 16)
    g.r(3, 6, 10, 10, 'a'); g.r(3, 6, 10, 1, 'A'); g.r(3, 6, 1, 10, 'A'); g.r(12, 7, 1, 9, 'q'); g.r(4, 15, 9, 1, 'q')
    g.l(5, 8, 7, 8, 'A'); g.l(5, 9, 5, 10, 'A'); g.l(9, 11, 11, 13, 'q')
    g.out()
    return g


# ---------------------------------------------------------------- bewegte Deko (Runde 31)
def drip(fi):
    """Tropfstein-Nase, an der ein Tropfen wächst, sich löst und fällt (kein Boden: hängt frei unter der Decke)."""
    g = G(16, 16)
    ramp_fill(g, [(4, 0), (12, 0), (10, 2), (9, 5), (8, 7), (7, 5), (6, 2)])
    ramp_fill(g, [(11, 0), (14, 0), (12, 3)])
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(3, 0, 12, 1, 'q')
    if fi == 0:
        g.p(8, 8, 't')
    elif fi == 1:
        g.p(8, 8, 't'); g.p(8, 9, 'T')
    elif fi == 2:
        g.p(8, 10, 't'); g.p(8, 11, 'T'); g.p(8, 12, 'u')
    else:
        g.p(8, 14, 't'); g.p(8, 15, 'T'); g.p(8, 9, 'u')
    return g


def lava_pool(fi):
    """Kleiner Lavasee im Steinrand: Blase steigt auf und platzt, Kruste treibt."""
    g = G(16, 16)
    # Steinrand
    g.d(8, 13, 7, 2, 's', lambda x, y: 'S' if y < 0 and x < 2 else 's' if y <= 0 else 'i')
    g.r(3, 12, 10, 2, 'f'); g.r(4, 12, 8, 1, 'F'); g.r(3, 13, 1, 1, 'x'); g.r(12, 13, 1, 1, 'x')
    g.r(5, 13, 6, 1, 'x'); g.p(6, 13, 'f'); g.p(9, 13, 'f')
    # Kruste treibt nach rechts
    cx = 4 + (fi * 2) % 8
    g.p(cx, 12, 'X'); g.p(cx + 1, 12, 'x')
    # Blase
    bx = 9
    if fi == 0:
        g.p(bx, 12, 'Y')
    elif fi == 1:
        g.p(bx, 11, 'F'); g.p(bx - 1, 12, 'F'); g.p(bx + 1, 12, 'F'); g.p(bx, 12, 'Y')
    g.out()
    # Steinbrocken am Rand
    for (x, y) in ((1, 13), (14, 13), (2, 12)):
        if g.g(x, y) == 'O':
            g.p(x, y, 'i')
    if fi == 2:
        g.p(bx - 1, 9, 'y'); g.p(bx + 1, 9, 'F'); g.p(bx, 10, 'f')
    if fi == 3:
        g.p(bx - 2, 8, 'x'); g.p(bx + 2, 7, 'f')
    return g


def ember_vent(fi):
    """Glut-Spalte zwischen zwei Steinen, Funken steigen auf und verglühen."""
    g = G(16, 16)
    for (cx, w) in ((3, 2), (12, 2)):
        g.d(cx, 13, w, 2, 's', lambda x, y: 'S' if y < 0 and x < 1 else 's' if y < 1 else 'i')
    g.r(7, 12, 2, 4, 'f'); g.p(7, 12, 'F'); g.p(8, 13, 'F'); g.p(7, 14, 'F'); g.p(8, 15, 'x')
    g.p(5, 11, 'S'); g.p(11, 11, 'S'); g.p(3, 14, 'i'); g.p(13, 14, 'i')
    g.out()
    g.r(0, 15, 16, 1, '.')
    g.r(1, 15, 6, 1, 'i'); g.r(9, 15, 6, 1, 'i'); g.r(7, 15, 2, 1, 'x')
    # Funken: drei Bahnen, je Bild 3 Pixel höher
    for k, (x0, ph) in enumerate(((7, 0), (9, 2), (6, 3))):
        y = 9 - ((fi + ph) % 4) * 3
        x = x0 + (1 if (fi + k) % 2 else 0)
        c = 'Y' if y > 6 else 'f' if y > 2 else 'x'
        g.p(x, y, c)
    return g


def purple_vent():
    """Schlot aus Stein mit lila Glut und runden Dampfwölkchen."""
    g = G(16, 16)
    ramp_fill(g, [(4, 16), (5, 11), (6, 10), (11, 10), (12, 11), (13, 16)], 'S', 's', 'i')
    g.r(6, 10, 6, 1, 'Q'); g.r(7, 10, 4, 1, 'K')
    g.p(6, 13, 'S'); g.p(10, 12, 'i'); g.p(11, 14, 'i')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(3, 15, 11, 1, 'i'); g.r(4, 15, 3, 1, 's')
    # Dampf: Wölkchen ohne Rand, unten dicht, oben locker
    g.rows(3, 1, [
        '     KQ  ',
        '         ',
        '  KK     ',
        ' KKKQ    ',
        '  QQ  K  ',
        '    KKKQ ',
        '   KKKKQQ',
        '    QQQQ ',
        '     KQ  ',
    ])
    return g


def ash_pile(fi):
    """Aschehaufen mit verkohlten Stückchen und Glutpunkten, die abwechselnd glimmen."""
    g = G(16, 16)
    g.d(8, 14, 6, 4, 's', lambda x, y: 'S' if y < -1 and x < 2 else 's' if y < 1 else 'i')
    g.p(4, 13, 'k'); g.p(10, 11, 'k'); g.p(11, 11, 'i'); g.p(7, 14, 'k'); g.p(12, 13, 'k'); g.p(6, 10, 'k')
    g.p(7, 10, 'e'); g.p(8, 10, 'S')
    on = ((5, 13), (9, 13)) if fi == 0 else ((8, 12), (11, 14))
    for (x, y) in on:
        g.p(x, y, 'f'); g.p(x + 1, y, 'x')
    g.p(on[0][0], on[0][1], 'F')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(1, 15, 14, 1, 'i'); g.r(3, 15, 4, 1, 's')
    # Rauchfaden
    g.p(8 + fi, 7, 'E'); g.p(8, 5 - fi, 'E')
    return g


def star_shard(fi):
    """Sternsplitter: kleiner Kristall im Kiesel, Funkeln wandert über die Spitzen."""
    g = G(16, 16)
    prism(g, 8, 13, 9, 4, 0)
    prism(g, 5, 14, 5, 2, -1)
    prism(g, 11, 14, 4, 2, 1)
    g.out()
    g.r(0, 15, 16, 1, '.')
    g.r(3, 15, 10, 1, '2'); g.p(4, 15, '3'); g.p(10, 15, '3'); g.r(2, 14, 1, 1, '2'); g.p(13, 14, '2')
    tips = [(8, 4), (4, 9), (12, 10), (9, 7)]
    x, y = tips[fi]
    g.p(x, y, 'Y')
    if fi in (0, 2):
        g.p(x - 1, y, 'e'); g.p(x + 1, y, 'e'); g.p(x, y - 1, 'e')
    return g


def lily(fi):
    """Seerose auf dem Wasser: Blatt mit Kerbe, rosa Blüte, Wellen wandern."""
    g = G(16, 16)
    g.d(8, 13, 5, 1, 'g', lambda x, y: 'G' if y < 0 else 'g' if x < 3 else 'h')
    g.p(10, 12, '.'); g.p(11, 12, '.'); g.p(10, 13, '.')  # Kerbe
    g.l(5, 13, 7, 13, 'G')
    # Blüte
    g.p(7, 11, 'P'); g.p(9, 11, 'P'); g.p(8, 11, 'p')
    g.p(6, 10, 'p'); g.p(8, 9, 'B' if fi % 2 else 'p'); g.p(10, 10, 'p'); g.p(7, 10, 'p'); g.p(9, 10, 'p')
    g.p(8, 10, 'y')
    g.out()
    g.r(0, 14, 16, 2, '.')
    g.r(0, 15, 16, 1, 'u'); g.r(1, 14, 14, 1, 'T')
    for k in range(3):
        x = (fi * 2 + k * 6) % 16
        g.p(x, 15, 'T'); g.p((x + 1) % 16, 14, 't')
    return g


def heart_vein(fi):
    """Herz-Ader quer durchs Bild, mit Knoten und Seitenästen; ein Pulsschlag läuft entlang."""
    g = G(16, 16)
    path = [(1, 14), (3, 12), (5, 11), (7, 9), (9, 7), (10, 5), (12, 3), (14, 1)]
    for (a, b) in zip(path, path[1:]):
        g.l(a[0], a[1] + 1, b[0], b[1] + 1, 'q'); g.l(a[0], a[1], b[0], b[1], 'a'); g.l(a[0] + 1, a[1], b[0] + 1, b[1], 'a')
    g.l(5, 11, 3, 8, 'q'); g.l(4, 10, 2, 7, 'a'); g.l(9, 7, 13, 9, 'q'); g.l(9, 6, 13, 8, 'a'); g.l(10, 5, 8, 2, 'q')
    for (x, y) in ((5, 11), (9, 7), (12, 3)):
        g.r(x - 1, y - 1, 3, 3, 'a'); g.p(x - 1, y - 1, 'A'); g.p(x + 1, y + 1, 'q')
    g.out()
    px, py = path[(fi * 2 + 1) % len(path)]
    g.r(px - 1, py - 1, 3, 2, 'A'); g.p(px, py - 1, 'B'); g.p(px + 1, py + 1, 'a')
    return g


def heart_root(v):
    """Herz-Knolle auf dickem Strunk, unten breiten sich Wurzeln aus."""
    g = G(16, 16)
    hx, hy = (8, 4) if v == 0 else (7, 5)
    # Strunk
    g.r(hx - 1, hy + 3, 3, 12 - hy - 2, 'a'); g.r(hx - 1, hy + 3, 1, 12 - hy - 2, 'A'); g.r(hx + 1, hy + 4, 1, 12 - hy - 3, 'q')
    # Wurzeln: zwei kräftige nach außen, eine kleine
    sp = (5, 4) if v == 0 else (4, 6)
    g.l(hx - 1, 10, hx - sp[0], 15, 'a'); g.l(hx - 1, 11, hx - sp[0] + 1, 15, 'A')
    g.l(hx + 1, 10, hx + sp[1], 15, 'q'); g.l(hx + 1, 11, hx + sp[1] - 1, 15, 'a')
    g.l(hx, 12, hx + (2 if v == 0 else -2), 15, 'q')
    # Herz-Knolle
    for y in range(-3, 4):
        for x in range(-4, 5):
            if (x + 1.5) ** 2 + (y + 1) ** 2 <= 4.5 or (x - 1.5) ** 2 + (y + 1) ** 2 <= 4.5 or (y >= -1 and abs(x) <= 3 - (y + 1)):
                g.p(hx + x, hy + y, 'a')
    g.p(hx - 2, hy - 2, 'A'); g.p(hx - 3, hy - 1, 'A'); g.p(hx - 2, hy - 1, 'B')
    g.p(hx + 2, hy + 1, 'q'); g.p(hx + 1, hy + 2, 'q'); g.p(hx + 3, hy, 'q')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(hx - 4, 15, 9, 1, 'q'); g.r(hx - 1, 15, 3, 1, 'a')
    return g


def kelp(fi):
    """Seetang: drei Halme mit wenigen Blättern, wiegen sich (Phase je Bild)."""
    g = G(16, 16)
    for n, (x, L, c, cl) in enumerate(((4, 11, 'g', 'G'), (8, 14, 'h', 'g'), (12, 9, 'g', 'G'))):
        pts = []
        for y in range(L):
            sw = round(math.sin(y * .5 + (fi + n * 1.3) * math.pi / 2) * (y / L) * 1.5)
            pts.append((x + sw, 15 - y))
        for (a, b) in zip(pts, pts[1:]):
            g.l(a[0], a[1], b[0], b[1], c); g.p(b[0] + 1, b[1], cl if b[1] % 2 else c)
        for k in range(3, L - 1, 4):
            px, py = pts[k]
            sd = -1 if (k // 4 + n) % 2 else 2
            g.p(px + sd, py, cl); g.p(px + sd + (1 if sd > 0 else -1), py - 1, cl)
        tx, ty = pts[-1]
        g.p(tx, ty - 1, cl)
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(2, 15, 13, 1, 'h')
    return g


def giant_shroom(fi):
    """Riesenpilz mit gepunktetem Hut, Lamellen und Stiel; ab und zu fliegt eine Spore."""
    g = G(16, 16)
    g.r(7, 7, 3, 9, 'b'); g.r(7, 7, 1, 9, 'B'); g.r(9, 8, 1, 8, 'c')
    g.d(8, 4, 6, 3, 'a', lambda x, y: 'A' if y < 0 and x < -1 else 'a' if y < 1 else 'q')
    g.r(2, 6, 13, 1, '.')
    g.r(3, 6, 11, 1, 'q'); g.r(5, 7, 7, 1, 'P')
    for (x, y) in ((5, 3), (9, 2), (11, 4), (7, 5)):
        g.p(x, y, 'B')
    g.p(8, 3, 'b')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(5, 15, 7, 1, 'c'); g.p(6, 15, 'O'); g.p(11, 15, 'O')
    if fi == 1:
        g.p(13, 0, 'p')
    else:
        g.p(2, 1, 'p')
    return g


def clover_glow(fi):
    """Leuchtendes Kleeblatt mit vier Herzblättern; der Glanz läuft reihum."""
    g = G(16, 16)
    leaves = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    cx, cy = 8, 7
    for k, (dx, dy) in enumerate(leaves):
        lx, ly = cx + dx * 3, cy + dy * 3
        g.d(lx, ly, 2, 2, 'g', lambda x, y, dx=dx, dy=dy: 'h' if x * dx + y * dy > 1 else 'g')
    g.r(cx - 1, cy - 1, 3, 3, 'g'); g.p(cx, cy, 'h')
    g.l(cx, cy + 2, cx + 1, 15, 'h'); g.p(cx + 2, 14, 'g')
    lx, ly = leaves[fi]
    g.p(cx + lx * 3, cy + ly * 3, 'z'); g.p(cx + lx * 3 - 1, cy + ly * 3, 'Z'); g.p(cx + lx * 3, cy + ly * 3 - 1, 'Z')
    for (dx, dy) in leaves:
        if (dx, dy) != leaves[fi]:
            g.p(cx + dx * 3 - 1, cy + dy * 3 - 1, 'G')
    g.out()
    return g


DRAW = {
    'mushroom': (lambda v: mushroom(v)[0], 3, ['teal', 'pink', 'orange']),
    'crystal_small': (crystal_small, 4, ['lila', 'orange', 'gruen', 'blau']),
    'crystal_big': (crystal_big, 3, ['lila', 'rot', 'gruen']),
    'crystal_cluster': (crystal_cluster, 3, ['teal', 'pink', 'gruen']),
    'gems_teal': (gems, 2, ['teal', 'teal']),
    'gems_pink': (gems, 2, ['pink', 'pink']),
    'obsidian_shard': (obsidian_shard, 2, ['obsidian', 'obsidian']),
    'stalagmite': (stalagmite, 2, ['stein', 'stein']),
    'bones': (bones, 2, None),
    'bones_pile': (lambda v: skull_pile(), 1, None),
    'ribs': (lambda v: ribs(), 1, None),
    'worm': (lambda v: worm(), 1, None),
    'puddle': (lambda v: puddle(), 1, None),
    'moss_patch': (moss_patch, 2, None),
    'mushroom_glow': (mushroom_glow, 3, ['teal', 'blau', 'orange']),
    'minecart': (lambda v: minecart(), 1, ['teal']),
    'rails': (lambda v: rails(), 1, None),
    'pickaxe': (lambda v: pickaxe(), 1, None),
    'beam': (lambda v: beam_frame(), 1, None),
    'roots': (lambda v: roots(), 1, None),
    'roots_hang': (lambda v: roots_hang(), 1, None),
    'cobweb': (lambda v: cobweb(), 1, None),
    'web_spider': (lambda v: web_spider(), 1, None),
    'stalactite': (lambda v: stalactite(), 1, ['stein']),
    'icicle': (lambda v: icicle(), 1, ['eis']),
    'vine': (lambda v: vine(), 1, None),
    'glowworms': (lambda v: glowworms(), 1, None),
    'fossil_fish': (lambda v: fossil_fish(), 1, None),
    'fossil_shell': (lambda v: fossil_shell(), 1, None),
    'gold_vein': (lambda v: gold_vein(), 1, None),
    'coral_pink': (coral, 2, ['pink', 'pink']),
    'coral_teal': (coral, 2, ['teal', 'teal']),
    'candle': (candle, 3, None),
    'skull': (skull, 2, None),
    'lantern': (lantern, 2, None),
    'mushroom_big': (mushroom_big, 3, ['pink', 'gruen', 'lila']),
    'barrel_old': (barrel_old, 2, None),
    'clay_pot': (clay_pot, 3, None),
    'ice_block': (lambda v: ice_block(v), 1, ['eis']),
    # Runde 31: bewegte Deko, je Bild ein Aufruf (gleiche Bildzahl wie vorher)
    'drip': (drip, 4, ['stein'] * 4),
    'lava_pool': (lava_pool, 4, None),
    'ember_vent': (ember_vent, 4, None),
    'purple_vent': (lambda v: purple_vent(), 1, None),
    'ash_pile': (ash_pile, 2, None),
    'star_shard': (star_shard, 4, ['lila'] * 4),
    'lily': (lily, 4, None),
    'heart_vein': (heart_vein, 4, ['herz'] * 4),
    'heart_root': (heart_root, 2, ['herz'] * 2),
    'kelp': (kelp, 4, None),
    'giant_shroom': (giant_shroom, 2, ['pink'] * 2),
    'clover_glow': (clover_glow, 4, None),
}


# ---------------------------------------------------------------- Oberfläche und Höhlenkanten (Runde 31)
def _blade(g, x, h, lean, c, tip):
    for y in range(h):
        xx = x + round(lean * y / max(h - 1, 1))
        g.p(xx, 15 - y, c if y < h - 1 else tip)


def tuft(v):
    """Grasbüschel: kurze Halme in drei Grüntönen."""
    g = G(16, 16)
    for (x, h, ln, c) in ((5, 3, -1, 'h'), (6, 5, -1, 'g'), (7, 4, 0, 'g'), (8, 6, 1, 'g'), (9, 3, 1, 'h'), (10, 4, 2, 'g')):
        _blade(g, x, h, ln, c, 'G')
    g.p(7, 13, 'G'); g.p(8, 12, 'G')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(5, 15, 6, 1, 'h')
    return g


def tuft_tall(v):
    """Hohes Gras mit Rispen."""
    g = G(16, 16)
    for (x, h, ln, c) in ((3, 6, -1, 'h'), (4, 9, -1, 'g'), (6, 7, 0, 'g'), (7, 12, 0, 'h'), (8, 10, 1, 'g'), (10, 8, 1, 'g'),
                          (11, 11, 2, 'h'), (12, 5, 2, 'g')):
        _blade(g, x, h, ln, c, 'G')
    for (x, y) in ((6, 3), (10, 4)):
        g.p(x, y, 'b'); g.p(x, y + 1, 'c'); g.p(x + 1, y + 1, 'b')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(3, 15, 10, 1, 'h')
    return g


def flowers(v):
    """Zwei Blumen mit Stiel, Blättern und vier Blütenblättern (Farbe aus der Leiter)."""
    g = G(16, 16)
    for (x, top) in ((5, 7), (10, 4)):
        g.r(x, top + 2, 1, 15 - top - 2, 'g')
        g.p(x - 1, 12, 'G'); g.p(x - 2, 11, 'g'); g.p(x + 1, 10 if x > 6 else 13, 'G')
        g.p(x, top, 'y'); g.p(x - 1, top, 'a'); g.p(x + 1, top, 'a'); g.p(x, top - 1, 'A'); g.p(x, top + 1, 'q')
        g.p(x - 2, top, 'q'); g.p(x + 2, top, 'q'); g.p(x, top - 2, 'a'); g.p(x - 1, top - 1, 'A'); g.p(x + 1, top + 1, 'q')
    _blade(g, 7, 3, 0, 'h', 'g'); _blade(g, 12, 2, 1, 'h', 'g')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(4, 15, 9, 1, 'h')
    return g


def pebble(v):
    """Kleiner runder Stein mit Glanz und etwas Moos."""
    g = G(16, 16)
    g.d(8, 13, 4, 2, '3', lambda x, y: '4' if y < 0 and x < 0 else '3' if y < 1 and x < 3 else '2')
    g.p(6, 12, 'e'); g.p(10, 14, '1'); g.p(9, 11, 'G'); g.p(10, 11, 'g'); g.p(11, 12, 'g')
    g.d(13, 15, 1, 0, '2', lambda x, y: '3' if x < 0 else '2')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(4, 15, 11, 1, '2'); g.r(5, 15, 3, 1, '3')
    return g


def bush(v):
    """Runder Busch aus Blätter-Ballen mit ein paar Beeren."""
    g = G(16, 16)
    for (cx, cy, r) in ((5, 11, 3), (10, 10, 4), (8, 12, 3), (13, 12, 2)):
        g.d(cx, cy, r, r - 1, 'g', lambda x, y: 'G' if x + y < -1 else 'g' if x + y < 2 else 'h')
    for (x, y) in ((4, 9), (9, 7), (12, 9), (7, 11)):
        g.p(x, y, 'G')
    for (x, y) in ((6, 12), (11, 11), (13, 13)):
        g.p(x, y, 'P'); g.p(x, y - 1, 'p')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(3, 15, 12, 1, 'h')
    return g


def shroom_red(v):
    """Fliegenpilz: roter Hut mit weißen Tupfen, heller Stiel."""
    g = G(16, 16)
    g.r(7, 10, 3, 6, 'b'); g.r(7, 10, 1, 6, 'B'); g.r(9, 11, 1, 5, 'c')
    g.d(8, 8, 4, 2, 'a', lambda x, y: 'A' if y < 0 and x < -1 else 'a' if y < 1 else 'q')
    g.r(4, 10, 9, 1, 'q'); g.r(6, 11, 5, 1, 'c')
    for (x, y) in ((6, 7), (9, 6), (11, 8), (8, 8)):
        g.p(x, y, 'B')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(5, 15, 7, 1, 'h'); g.r(7, 15, 3, 1, 'c')
    return g


def reeds(v):
    """Rohrkolben: grüne Halme, braune Kolben."""
    g = G(16, 16)
    for (x, h, kol) in ((4, 9, True), (7, 13, True), (9, 7, False), (11, 11, True), (13, 6, False)):
        _blade(g, x, h, 0, 'g', 'G')
        if kol:
            g.r(x, 15 - h + 1, 1, 3, 'W'); g.p(x + 1, 15 - h + 2, 'w'); g.p(x + 1, 15 - h + 3, 'v'); g.p(x, 15 - h, 'g')
            g.p(x, 15 - h + 1, 'R')
    g.p(6, 11, 'G'); g.p(5, 10, 'g'); g.p(12, 10, 'G')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(3, 15, 11, 1, 'h')
    return g


def clover_patch(v):
    """Kleeblätter dicht am Boden, eine weiße Blüte."""
    g = G(16, 16)
    for (cx, cy) in ((4, 13), (8, 12), (12, 13)):
        for (dx, dy) in ((-1, 0), (1, 0), (0, -1)):
            g.d(cx + dx, cy + dy, 0, 0, 'g', lambda x, y: 'g')
        g.p(cx - 1, cy, 'G'); g.p(cx, cy - 1, 'G'); g.p(cx + 1, cy, 'g'); g.p(cx, cy, 'h'); g.p(cx, cy + 1, 'h'); g.p(cx, cy + 2, 'h')
    g.p(10, 9, 'B'); g.p(9, 10, 'b'); g.p(11, 10, 'b'); g.p(10, 10, 'B'); g.p(10, 11, 'h')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(2, 15, 12, 1, 'h')
    return g


def roots_ceiling(v):
    """Wurzeln, die aus der Höhlendecke hängen: je Bild eine andere Anordnung, mit Würzelchen, Knoten, mal ein Blatt."""
    g = G(16, 16)
    sets = [((4, 11, 1), (9, 14, -1), (12, 7, 1)), ((3, 8, 1), (7, 13, 1), (11, 10, -1)),
            ((5, 14, -1), (10, 9, 1)), ((2, 6, 1), (6, 10, -1), (9, 15, 1), (13, 8, -1))][v]
    for n, (x, L, sd) in enumerate(sets):
        xx = x
        for y in range(L):
            if y and y % 5 == 0:
                xx += sd
            w = 2 if y < L * .4 else 1
            for k in range(w):
                g.p(xx + k, y, 'R' if k == 0 and w == 2 else 'r')
            if y == L // 2:
                g.p(xx - sd, y + 1, 'r'); g.p(xx - 2 * sd, y + 2, 'r')
        g.p(xx, L, 'd')
    if v == 1:
        g.p(8, 14, 'G'); g.p(9, 14, 'g')
    if v == 3:
        g.p(9, 15, 'z')
    g.out()
    g.r(0, 0, 16, 1, '.'); g.r(1, 0, 14, 1, 'd')
    for (x, L, sd) in sets:
        g.p(x, 0, 'R')
    return g


def grass_lip(v):
    """Grasnarbe an der Kante: Erde oben, Gras hängt drüber, mal Blüte, mal Moos."""
    g = G(16, 16)
    g.r(0, 0, 16, 2, 'd'); g.r(0, 2, 16, 1, 'h')
    for x in range(16):
        L = 1 + ((x * 7 + v * 5) % 5 == 0) * 3 + ((x * 3 + v) % 4 == 0) * 1 + (v * 2 + x) % 2
        for y in range(L):
            g.p(x, 2 + y, 'g' if y < L - 1 else 'G' if L < 4 else 'h')
    for x in range(0, 16, 3):
        g.p(x + (v % 2), 0, 'R'); g.p(x + 1, 1, 'r')
    if v == 2:
        g.p(5, 5, 'p'); g.p(6, 6, 'P')
    if v == 3:
        g.p(11, 6, 'y'); g.p(3, 4, 'Y')
    if v == 1:
        g.l(9, 3, 9, 8, 'r'); g.p(10, 9, 'r')
    g.out()
    g.r(0, 0, 16, 1, 'd')
    return g


def _meadow(fn):
    def f(v):
        g = fn(v)
        for row in g.a:
            for i, ch in enumerate(row):
                row[i] = {'G': 'J', 'g': 'j', 'h': 'H'}.get(ch, ch)
        return g
    return f


EXTRA = {
    'flora': {
        'tuft': (_meadow(tuft), 1, None), 'tuft_tall': (_meadow(tuft_tall), 1, None),
        'flower_pink': (_meadow(flowers), 1, ['pink']), 'flower_gold': (_meadow(flowers), 1, ['gelb']), 'flower_blue': (_meadow(flowers), 1, ['blau']),
        'rock': (_meadow(pebble), 1, None), 'bush': (_meadow(bush), 1, None), 'shroom_red': (_meadow(shroom_red), 1, ['rot']),
        'reeds': (_meadow(reeds), 1, None), 'clover_patch': (_meadow(clover_patch), 1, None),
    },
    'cozy': {
        'roots_hang': (roots_ceiling, 4, None), 'grass_lip': (_meadow(grass_lip), 4, None),
    },
}


# ---------------------------------------------------------------- Sonderblöcke (Runde 31)
# Volle 16×16-Kacheln (das Spiel franst die Kanten selbst aus), deshalb deckend und ohne Umriss außen.
def _hash(x, y, k):
    n = (x * 374761393 + y * 668265263 + k * 2246822519) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return (n ^ (n >> 16)) / 0xffffffff


BLOCK_PAL = {
    # Urgestein: warmer, alter Fels, goldene Einschlüsse
    'U': '#8a7254', 'u': '#66523e', 'V': '#4a3c32', 'o': '#302622', 'X': '#1a1412', 'N': '#e8cc8a', 'n': '#b08a44',
    # Kristallpanzer: lila Platten
    'L': '#bcaaf4', 'l': '#806cd8', 'k': '#5a48b0', 'K': '#382a74', 'Z': '#1a1234',
    # Glutkern: Basalt mit glühenden Rissen
    'b': '#4a2a2c', 'B': '#62383a', 'd': '#2e1a1e', 'D': '#180c10', 'F': '#ffd27a', 'f': '#f08a3a', 'x': '#b0402a',
}


def _tile_img(rows):
    im = Image.new('RGBA', (16, 16))
    px = im.load()
    for y in range(16):
        for x in range(16):
            px[x, y] = hexc(BLOCK_PAL[rows[y][x]])
    return im


def _voronoi(seeds):
    """Zelle und Abstand zur Grenze je Pixel (kachelbar: Nachbar-Kopien der Saatpunkte)."""
    own, edge = {}, {}
    pts = [(sx + ox, sy + oy, n) for n, (sx, sy) in enumerate(seeds) for ox in (-16, 0, 16) for oy in (-16, 0, 16)]
    for y in range(16):
        for x in range(16):
            d = sorted(((x - a) ** 2 + (y - b) ** 2, n) for (a, b, n) in pts)
            own[x, y] = d[0][1]
            edge[x, y] = math.sqrt(d[1][0]) - math.sqrt(d[0][0])
    return own, edge


def urgestein(v):
    """Uralter Fels aus runden Brocken mit dunklen Fugen; in einem Brocken ein goldener Fund (Ammonit, Rune, Ader, Knolle)."""
    seeds = [[(4, 4), (12, 6), (6, 12), (13, 14)], [(5, 6), (12, 3), (11, 12), (3, 14)],
             [(8, 5), (3, 11), (12, 12)], [(4, 3), (11, 8), (5, 13), (14, 2)]][v]
    own, edge = _voronoi(seeds)
    rows = [['V'] * 16 for _ in range(16)]
    for (x, y), e in edge.items():
        sx, sy = seeds[own[x, y]]
        lit = (x - sx) + (y - sy)
        h = _hash(x, y, 7 + v)
        if e < 1.0:
            c = 'X'
        elif e < 1.8:
            c = 'o' if lit > -1 else 'u'
        else:
            c = 'U' if lit < -3 else 'u' if lit < 2 else 'V'
            if h < .08:
                c = 'o'
            elif h > .95 and c != 'U':
                c = 'U'
        rows[y][x] = c
    cx, cy = seeds[0]
    if v == 0:  # Ammonit
        for (dx, dy, c) in ((0, 0, 'n'), (1, 0, 'N'), (1, 1, 'n'), (0, 1, 'n'), (-1, 1, 'N'), (-1, 0, 'n'), (-1, -1, 'N'), (0, -1, 'N'),
                            (1, -1, 'N'), (2, -1, 'n'), (2, 0, 'N'), (2, 1, 'n'), (2, 2, 'n'), (1, 2, 'n'), (0, 2, 'o'), (-1, 2, 'n')):
            rows[cy + dy][cx + dx] = c
    elif v == 1:  # Rune
        for (dx, dy) in ((0, -2), (0, -1), (0, 0), (0, 1), (0, 2), (1, -1), (2, -2), (1, 1), (2, 2)):
            rows[cy + dy][cx + dx] = 'N'
            if rows[cy + dy + 1][cx + dx] not in 'N':
                rows[cy + dy + 1][cx + dx] = 'o'
    elif v == 2:  # Goldader quer
        for x in range(3, 13):
            y = cy + round(math.sin(x * .7) * 1.2)
            rows[y][x] = 'N' if x % 3 else 'n'
            rows[y + 1][x] = 'n' if x % 2 else 'o'
    else:  # Goldknolle
        for (dx, dy, c) in ((0, 0, 'N'), (1, 0, 'n'), (0, 1, 'n'), (1, 1, 'n'), (-1, 0, 'n'), (0, -1, 'N'), (2, 1, 'o'), (1, 2, 'o')):
            rows[cy + dy][cx + dx] = c
    return _tile_img(rows)


def panzer(v):
    """Kristallpanzer: Kruste aus lila Kristall-Facetten, jede Fläche flach schattiert, heller Grat oben links, dunkle Fugen."""
    seeds = [[(3, 3), (10, 2), (14, 9), (7, 9), (2, 13), (11, 14)], [(5, 2), (13, 4), (9, 9), (2, 9), (6, 14), (14, 14)],
             [(2, 5), (8, 3), (14, 2), (11, 10), (5, 11), (13, 15)], [(4, 4), (12, 3), (8, 8), (3, 12), (12, 12), (8, 15)]][v]
    own, edge = _voronoi(seeds)
    tone = ['l', 'k', 'K', 'k', 'l', 'K']
    rows = [['K'] * 16 for _ in range(16)]
    for (x, y), e in edge.items():
        n = own[x, y]
        if e < 1.0:
            c = 'Z'
        else:
            c = tone[(n + v) % 6]
            # heller Grat an der Kante oben/links der Facette
            up = own.get((x, y - 1), n) != n or own.get((x - 1, y), n) != n
            if e < 2.0 and up:
                c = 'L' if c != 'K' else 'l'
        rows[y][x] = c
    sx, sy = seeds[0]
    rows[sy][sx] = 'L'
    return _tile_img(rows)


def glut(v):
    """Glutkern: dunkler Basalt mit Rissen, die von innen glühen; in der Mitte ein heißer Kern."""
    rows = [['b'] * 16 for _ in range(16)]
    for y in range(16):
        for x in range(16):
            h = _hash(x, y, 40 + v)
            rows[y][x] = 'B' if h < .18 else 'd' if h > .8 else 'b'
            if (x + y) % 7 == 0 and h < .5:
                rows[y][x] = 'B'
    cx, cy = [(8, 8), (7, 9), (9, 7), (8, 9)][v]
    # Risse vom Kern nach außen (zur Kante, damit Nachbarn passen)
    rng = [((0, -1), (1, 1), (-1, 1)), ((1, 0), (-1, -1), (0, 1)), ((-1, 0), (1, -1), (1, 1)), ((0, 1), (1, -1), (-1, -1))][v]
    for k, (dx, dy) in enumerate(rng):
        x, y = cx, cy
        for st in range(9):
            jx = 1 if _hash(st, k, v) > .7 else 0
            x += dx if dx else (jx if st % 2 else -jx)
            y += dy if dy else (jx if st % 2 else -jx)
            if not (0 <= x < 16 and 0 <= y < 16):
                break
            rows[y][x] = 'f' if st < 3 else 'x'
            for (ax, ay) in ((x + 1, y), (x, y + 1)):
                if 0 <= ax < 16 and 0 <= ay < 16 and rows[ay][ax] not in 'fxF':
                    rows[ay][ax] = 'D'
    for (dx, dy) in ((-1, -1), (0, -1), (1, -1), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2), (0, -2)):
        rows[cy + dy][cx + dx] = 'f'
    for (dx, dy) in ((0, 0), (-1, 0), (0, -1)):
        rows[cy + dy][cx + dx] = 'F'
    for (dx, dy) in ((-2, -2), (2, -2), (-3, 1), (3, 1), (-1, 3), (1, 3), (2, 2), (-2, 2)):
        if rows[cy + dy][cx + dx] not in 'fxF':
            rows[cy + dy][cx + dx] = 'D'
    return _tile_img(rows)


BLOCK_DRAW = {'urgestein': urgestein, 'panzer': panzer, 'glut': glut}


def frames_for(kind, table=None):
    fn, n, ramps = (table or DRAW)[kind]
    return [to_img(fn(v), ramps[v] if ramps else 'lila') for v in range(n)]


def add_hoehlendeko(sheets):
    img, fw, fh, anims = sheets['cave_deco']
    img = img.copy()
    cols = img.width // fw
    for kind in DRAW:
        a = anims.get(kind)
        if not a:
            continue
        new = frames_for(kind)
        # gleiche Bilder ersetzen (Zahl der Varianten bleibt)
        for k, f in enumerate(a['frames']):
            im = new[k % len(new)]
            x, y = (f % cols) * fw, (f // cols) * fh
            img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
            img.paste(im, (x, y), im)
    sheets['cave_deco'] = (img, fw, fh, anims)
    for name, table in EXTRA.items():
        if name in sheets:
            sheets[name] = _replace(sheets[name], table)
    if 'block_kind' in sheets:
        img, fw, fh, anims = sheets['block_kind']
        img = img.copy()
        cols = img.width // fw
        for kind, fn in BLOCK_DRAW.items():
            for k, f in enumerate(anims[kind]['frames']):
                im = fn(k % 4)
                img.paste(im, ((f % cols) * fw, (f // cols) * fh))
        sheets['block_kind'] = (img, fw, fh, anims)


def _replace(sheet, table):
    img, fw, fh, anims = sheet
    img = img.copy()
    cols = img.width // fw
    for kind in table:
        a = anims.get(kind)
        if not a:
            continue
        new = frames_for(kind, table)
        for k, f in enumerate(a['frames']):
            im = new[k % len(new)]
            x, y = (f % cols) * fw, (f // cols) * fh
            img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
            img.paste(im, (x, y), im)
    return (img, fw, fh, anims)
