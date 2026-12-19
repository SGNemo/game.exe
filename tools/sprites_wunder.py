"""Runde 12 Grafik: echte Sprites für alle 13 Hintergrund-Wunder (160x96), dazu je eine goldene Fassung.

Ersetzt das Sheet `wonder` aus sprites_round8.py (dort nur 6 einfache Bilder).
Animationen: `wonder_<id>` und `wonder_<id>_gold`, fps 0 – das Spiel wählt das Bild selbst über
`wonderFrame()` in src/world/wonders.ts (Atmen, Schwanz, Zahnräder, Blinzeln …).
Leuchtende Stellen passen zu `lights` in src/data/wonders.ts.

Wird von make_sprites.main() aufgerufen: add_wonders(sheets).
"""
import math

import numpy as np

from PIL import Image

from wpaint import Pic, bez, gold
from sprites_round7 import sheet

W, H = 160, 96
S = 2   # Runde 29: Wunder in doppelt feiner Auflösung (Bild 320x192, im Spiel 160x96)

BONE = ["#2a221e", "#54483e", "#82745f", "#ad9e83", "#d3c6a8", "#efe5cc"]
ROCK = ["#1a1624", "#2e2a40", "#45405a", "#5f5a78", "#7e7a98", "#a09cb8"]
ROCK_W = ["#1c1820", "#332c36", "#4a4250", "#64596a", "#827688", "#a296a6"]
MOSS = ["#14261a", "#22422a", "#33623a", "#4e8a4c", "#78b464", "#a6d888"]
WOOD = ["#1e110c", "#3a2216", "#56331f", "#764829", "#966034", "#b67c46"]
SAIL = ["#2e2a2a", "#55504a", "#80786c", "#aaa090", "#d0c8b4", "#ece6d6"]
SCALE = ["#140e26", "#261c46", "#3a2e68", "#52448e", "#6e5eb4", "#9282d4"]
BELLY = ["#3a2220", "#62402e", "#8c6440", "#b88c58", "#dcb474", "#f4d89a"]
HORN = ["#2a2220", "#5a4a3e", "#8a7660", "#b8a284", "#e0ceae"]
ROOT = ["#1c100c", "#341e14", "#4e2e1c", "#6a4026", "#875632", "#a46e42"]
STEM = ["#3e3430", "#6e6058", "#9e8e80", "#c8b8a4", "#e8dcc8", "#fff6e6"]
WHALE = ["#0e1a34", "#18305a", "#244a84", "#3468ac", "#4c8ccc", "#78b6e6"]
ICE = ["#1a3a5a", "#2e6a92", "#4ea0c8", "#86d0ec", "#c4f0ff", "#f0fcff"]
CITY = ["#16121e", "#2a2432", "#403848", "#585064", "#726a80", "#948ca2"]
ROOF = ["#1c1220", "#34203a", "#4c2e50", "#643c66", "#7e4c7c", "#9a6094"]
BRASS = ["#2a1608", "#4e2e10", "#7a4c1a", "#a87028", "#d09a3c", "#f0c868", "#fff0b0"]
SHELL = ["#14200e", "#223618", "#344e22", "#4a6a2e", "#66883c", "#86a852"]
SKIN = ["#1e2a1a", "#34442a", "#4e603c", "#6a7e50", "#88a068", "#a8c084"]
LEAF = ["#0e2418", "#173a24", "#22562e", "#2f743a", "#46944a", "#6ab45e"]
CRATER = ["#140e18", "#241a2a", "#382a3c", "#4c3a50", "#644e66", "#7e6680"]
EYE_RED = ["#3a0a18", "#7a1430", "#b4244a", "#e44a6c", "#ff8aa0"]
CORAL = ["#3a0e1e", "#6e1c34", "#a8304a", "#e0506a", "#ff8a96", "#ffc4c4"]
WHITE = ["#6a6070", "#a49aa8", "#d2cad4", "#f0eaf2", "#ffffff"]


def F(n):
    return lambda fn: fn


# ------------------------------------------------------------------ 1 Riesen-Skelett
def skelett(f):
    p = Pic(W, H, seed=11, S=S)
    # Geröllhügel
    p.add(p.ell(84, 96, 84, 12), ROCK, base=1, tex=.25, grad=0)
    p.add(p.ell(30, 94, 26, 7), ROCK, base=2, tex=.25, grad=0)
    # Beinknochen hinten
    p.add(p.line([(132, 66), (146, 80), (150, 90)], 4.5), BONE, base=2)
    p.add(p.circ(150, 90, 3), BONE, base=2)
    # Wirbelsäule: Bogen aus Wirbeln mit Dornfortsätzen
    spine = [(46 + i * 7.6, 60 - math.sin(i / 12 * math.pi) * 14) for i in range(14)]
    for i, (x, y) in enumerate(spine):
        p.add(p.poly([(x - 1, y - 2), (x + 1, y - 9 - (i % 2)), (x + 3, y - 2)]), BONE, base=3, grad=0)
    for i, (x, y) in enumerate(spine):
        p.add(p.ell(x, y, 3.6, 3.2), BONE, base=3)
    # Rippen hängen nach unten (Bögen)
    for i in range(7):
        x, y = spine[2 + i]
        n = 12 + int(math.sin((i + 1) / 8 * math.pi) * 8)
        rib = p.taper([(x, y + 2), (x + 8, y + n * .6), (x + 3, y + n + 6)], 2.8, 1.4, 24)
        p.add(rib, BONE, base=3, grad=.2)
    # Becken
    bx, by = spine[-1][0] + 4, spine[-1][1] + 4
    p.add(p.ell(bx, by, 9, 8), BONE, base=3)
    p.cut(p.ell(bx + 1, by + 1, 3.5, 3.5))
    p.add(p.line([(bx + 2, by + 6), (bx + 10, by + 22), (bx + 4, by + 30)], 4), BONE, base=3)
    p.add(p.ell(bx + 5, by + 31, 4.5, 2.5), BONE, base=2)
    # Vorderbein unterm Schädel
    p.add(p.line([(52, 64), (48, 80), (54, 88)], 4), BONE, base=3)
    p.add(p.ell(55, 89, 4, 2.4), BONE, base=2)
    # Schädel: Hirnschale + Schnauze + Unterkiefer, Horn
    p.add(p.taper([(30, 44), (40, 30), (52, 22)], 5, 1.5, 30), HORN, base=3)
    p.add(p.poly([(4, 66), (10, 70), (36, 72), (44, 66), (30, 64)]), BONE, base=2)   # Unterkiefer
    p.add(p.ell(28, 52, 18, 14) | p.poly([(2, 58), (14, 48), (28, 50), (30, 64), (4, 66)]), BONE, base=3, tex=.08)
    p.mark(p.ell(22, 62, 10, 3), -1)
    p.cut(p.ell(30, 50, 5.5, 5))           # Augenhöhle
    p.cut(p.ell(41, 56, 3, 4))             # Schläfe
    p.cut(p.ell(7, 57, 1.6, 1.4))          # Nasenloch
    for i in range(7):                     # Zähne
        p.add(p.poly([(6 + i * 4, 64), (8 + i * 4, 64), (7 + i * 4, 68)]), BONE, base=5, grad=0, sep=False)
    # Augenglut
    e = .65 if f == 0 else 1.0
    p.glow(p.ell(30, 51, 3.2, 3), "#3a2410")
    p.glow(p.ell(30, 51, 2.0, 1.8), "#ffb04a" if f == 0 else "#ffd27a", int(255 * e))
    p.dot(29, 50, "#fff0c0")
    return p.render()


# ------------------------------------------------------------------ 10 Riesen-Uhrwerk
def gear_mask(p, cx, cy, r, teeth, rot, hole=.45):
    m = p.circ(cx, cy, r)
    for i in range(teeth):
        a = rot + i / teeth * math.tau
        ca, sa = math.cos(a), math.sin(a)
        tw = max(1.6, r * .16)
        m |= p.poly([(cx + ca * (r - 1) - sa * tw, cy + sa * (r - 1) + ca * tw),
                     (cx + ca * (r + 3.5) - sa * tw * .7, cy + sa * (r + 3.5) + ca * tw * .7),
                     (cx + ca * (r + 3.5) + sa * tw * .7, cy + sa * (r + 3.5) - ca * tw * .7),
                     (cx + ca * (r - 1) + sa * tw, cy + sa * (r - 1) - ca * tw)])
    return m


def uhrwerk(f):
    p = Pic(W, H, seed=20, S=S)
    p.add(p.ell(80, 100, 82, 10), ROCK, base=1, tex=.25, grad=0)
    spin = f / 8 * math.tau
    gears = [(54, 50, 26, 16, spin / 16), (112, 40, 17, 11, -spin / 11 + .14), (30, 78, 11, 8, -spin / 8 + .2),
             (100, 78, 10, 8, spin / 8 * 1.4), (140, 72, 9, 7, -spin / 7)]
    for (cx, cy, r, t, rot) in gears:
        p.add(gear_mask(p, cx, cy, r, t, rot), BRASS, base=4, tex=.04)
        p.mark(p.circ(cx, cy, r * .78) & ~p.circ(cx, cy, r * .68), -2)
        if r > 12:                                                        # Speichen-Löcher
            for k in range(5):
                a = rot + k / 5 * math.tau + .3
                p.cut(p.circ(cx + math.cos(a) * r * .45, cy + math.sin(a) * r * .45, r * .16))
        else:
            p.mark(p.circ(cx, cy, r * .55) & ~p.circ(cx, cy, r * .42), -1)
        p.add(p.circ(cx, cy, r * .22), BRASS, base=5, grad=0)
        p.add(p.circ(cx, cy, r * .09 + .6), BRASS, base=1, grad=0, rim=False)
    # Pendel
    sw = math.sin(f / 8 * math.tau) * 7
    p.add(p.line([(148, 0), (148 + sw * .9, 44)], 1.6), BRASS, base=3, grad=0)
    p.add(p.circ(148 + sw, 48, 5), BRASS, base=4)
    # Zifferblatt-Ring an der großen Scheibe
    for k in range(12):
        a = k / 12 * math.tau
        p.glow(p.rect(54 + math.cos(a) * 12 - .5, 50 + math.sin(a) * 12 - .5, 54 + math.cos(a) * 12 + .5, 50 + math.sin(a) * 12 + .5), "#fff0b0")
    p.glow(p.line([(54, 50), (54 + math.cos(spin / 3 - 1.5) * 9, 50 + math.sin(spin / 3 - 1.5) * 9)], 1), "#3a1a08")
    # Dampf-Rohr
    p.add(p.rect(0, 20, 30, 25) | p.rect(26, 20, 31, 40), ["#1c1c24", "#34343e", "#4e4e5a", "#6a6a78", "#8a8a98"], base=3)
    p.add(p.rect(25, 38, 32, 42), BRASS, base=3)
    for k in range(3):
        p.dot(29 + (k + f) % 3 - 1, 44 + k * 3 + f % 3, "#d8d0e8", 150 - k * 40)
    return p.render()



# ================================================================== Runde 23: Wunder schöner (Maßstab: Skelett, Uhrwerk)
# Wird in sprites_wunder.py eingefügt (gleiche Paletten/Helfer). Mehr Einzelteile statt großer Flächen,
# jedes Wunder sitzt auf eigenem Geröll (eingebettet), Licht kommt weich aus wenigen Stellen.

def hsh(*a):
    """Feste Pseudo-Zufallszahl 0..1 (nie Python-hash())."""
    h = 2166136261
    for v in a:
        h = ((h ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
    h ^= h >> 13
    h = (h * 1274126177) & 0xffffffff
    return (h & 0xffffff) / 0x1000000


def rubble(p, x0, x1, y=96, seed=0, big=7, ramp=None, mound=True):
    """Geröllhügel aus einzelnen Brocken, damit das Wunder im Fels sitzt."""
    ramp = ramp or ROCK
    if mound:
        p.add(p.ell((x0 + x1) / 2, y + 2, (x1 - x0) / 2, 9), ramp, base=1, tex=.18, grad=0)
    x = x0
    i = 0
    while x < x1:
        r = big * (.45 + hsh(seed, i) * .7)
        cy = y - r * .35 - hsh(seed, i, 2) * 3
        p.add(p.ell(x + r, cy, r * 1.1, r * .75), ramp, base=2 + (i % 2), tex=.08)
        if r > 4:
            p.mark(p.line([(x + r * .5, cy - r * .1), (x + r * 1.3, cy + r * .3)], 1), -1)
        x += r * 1.6 + hsh(seed, i, 3) * 4
        i += 1
    for k in range(int((x1 - x0) / 6)):                     # Kiesel
        px = x0 + hsh(seed, k, 7) * (x1 - x0)
        p.add(p.ell(px, y - 1 - hsh(seed, k, 8) * 2, 1.4, 1), ramp, base=3, grad=0)


def bark(p, pts, t0, t1, pid, seed=0, n=40):
    """Rinden-Rillen entlang einer dicken Kurve (taper)."""
    for j, off in enumerate((-.32, -.05, .22, .4)):
        seg = []
        for i in range(n + 1):
            k = i / n
            x, y = bez(pts, k)
            x2, y2 = bez(pts, min(1, k + .01))
            dx, dy = x2 - x, y2 - y
            ln = math.hypot(dx, dy) or 1
            nx, ny = -dy / ln, dx / ln
            w = t0 + (t1 - t0) * k
            seg.append((x + nx * w * off, y + ny * w * off))
        for i in range(0, n, 1):
            if hsh(seed, j, i) < .7:
                p.mark(p.line([seg[i], seg[i + 1]], 1) & (p.part == pid), -1)
    # Lichtkante oben/links
    for i in range(n):
        k = i / n
        x, y = bez(pts, k)
        x2, y2 = bez(pts, min(1, k + .02))
        dx, dy = x2 - x, y2 - y
        ln = math.hypot(dx, dy) or 1
        nx, ny = -dy / ln, dx / ln
        w = t0 + (t1 - t0) * k
        if nx + ny < 0:
            nx, ny = -nx, -ny
        p.mark(p.rect(round(x - nx * w * .38), round(y - ny * w * .38), round(x - nx * w * .38) + 1, round(y - ny * w * .38) + 1) & (p.part == pid), 1)


def facets(p, pid, box, nx, ny, seed, amp=1):
    """Kristall-Facetten: Dreiecke im Teil abwechselnd heller/dunkler (oben links heller)."""
    x0, y0, x1, y1 = box
    pts = [[(x0 + (x1 - x0) * i / nx + (hsh(seed, i, j) - .5) * (x1 - x0) / nx * .7 * (0 < i < nx),
             y0 + (y1 - y0) * j / ny + (hsh(seed, j, i, 5) - .5) * (y1 - y0) / ny * .7 * (0 < j < ny))
            for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]
            for tri, side in (((a, b, c), 1), ((a, c, d), -1)):
                r = hsh(seed, i, j, side + 9)
                dlt = (1 if r > .55 else (-1 if r < .3 else 0)) + (side if (i + j) % 2 else 0)
                dlt = max(-amp, min(amp, dlt))
                if dlt:
                    p.mark(p.poly(list(tri)) & (p.part == pid), dlt)


def motes(p, n, seed, f, cols, box=(4, 4, 156, 84), a=(220, 110)):
    x0, y0, x1, y1 = box
    for i in range(n):
        x = x0 + hsh(seed, i) * (x1 - x0)
        y = y0 + ((hsh(seed, i, 1) * (y1 - y0) - f * 4) % (y1 - y0))
        p.dot(x, y, cols[i % len(cols)], a[0] if (i + f) % 2 else a[1])


GLOWCYAN = ["#0e3a3a", "#1a6a62", "#2ea890", "#5ae0c0", "#a0fff0", "#e8fffa"]
LICHEN = ["#1a2a14", "#2c4a22", "#467032", "#6a9a46", "#96c464"]


# ------------------------------------------------------------------ 2 Weltenbaum-Wurzel (neu)
def wurzel(f):
    p = Pic(W, H, seed=12, vol=True, texk=.35, S=S)
    # Brocken, um die sich die Wurzeln krallen
    for (x, y, r) in ((14, 88, 9), (44, 92, 6), (120, 92, 7), (146, 86, 10), (84, 94, 6)):
        p.add(p.ell(x, y, r * 1.2, r * .8), ROCK, base=2, tex=.08)
        p.mark(p.line([(x - r * .5, y - r * .2), (x + r * .3, y + r * .3)], 1), -1)
    rubble(p, 0, 160, 97, seed=12, big=5, mound=False)
    # hintere, dünne Wurzeln (dunkler)
    back = [[(70, 10), (40, 30), (24, 60), (6, 82)], [(92, 10), (120, 34), (140, 58), (156, 70)],
            [(76, 30), (66, 56), (58, 76), (50, 94)], [(86, 30), (98, 52), (104, 74), (112, 94)]]
    for k, pts in enumerate(back):
        pid = p.add(p.taper(pts, 7, 2.5, 50), ROOT, base=2, grad=.1)
        bark(p, pts, 7, 2.5, pid, seed=30 + k)
    # Hauptwurzeln
    main = [([(74, 26), (48, 44), (30, 70), (14, 86)], 13, 4), ([(88, 26), (116, 44), (132, 68), (146, 84)], 13, 4),
            ([(80, 34), (82, 60), (78, 80), (84, 94)], 12, 5), ([(76, 30), (56, 56), (46, 78), (40, 94)], 9, 3),
            ([(84, 30), (104, 56), (114, 76), (120, 92)], 9, 3)]
    for k, (pts, t0, t1) in enumerate(main):
        pid = p.add(p.taper(pts, t0, t1, 60), ROOT, base=3, grad=.15)
        bark(p, pts, t0, t1, pid, seed=40 + k, n=50)
    # Stamm von oben (verdreht: zwei Stränge)
    trunk = [(80, -8), (78, 10), (82, 22), (80, 34)]
    pid = p.add(p.taper(trunk, 34, 20, 60), ROOT, base=3, grad=.1)
    bark(p, trunk, 34, 20, pid, seed=50, n=50)
    for s in (-1, 1):
        tw = [(80 + s * 10, -6), (80 - s * 6, 10), (80 + s * 6, 24), (80 - s * 2, 34)]
        p.mark(p.taper(tw, 2, 1, 40) & (p.part == pid), -1)
    # Astloch mit Leuchtpilzen
    p.add(p.ell(80, 18, 4, 5), ["#08060a", "#120c10", "#1c1418"], base=1, grad=0, rim=False)
    for (x, y, r) in ((74, 30, 3.2), (70, 34, 2.6), (90, 28, 3), (94, 33, 2.2), (32, 64, 2.6), (128, 62, 2.6), (60, 52, 2.2)):
        p.add(p.ell(x, y, r, r * .55) & (p.Y < y + .5), GLOWCYAN, base=3 + f % 2, grad=0)
    # Moos auf den Oberseiten
    for k, (pts, t0, t1) in enumerate(main[:2]):
        for i in range(3, 9):
            x, y = bez(pts, i / 10)
            if hsh(7, k, i) < .6:
                p.add(p.ell(x + (1 if k else -1), y - t0 * .3, 3.2, 1.6), MOSS, base=3, grad=0)
    # hängende Würzelchen mit Leuchttropfen
    bulbs = [(56, 42, 20), (66, 38, 30), (98, 40, 24), (108, 44, 16), (40, 60, 14), (124, 58, 14), (88, 46, 34)]
    lights = []
    for i, (x, y, ln) in enumerate(bulbs):
        sw = math.sin(i * 1.7 + f * 1.4) * 1.5
        p.add(p.taper([(x, y), (x + sw * .5, y + ln * .5), (x + sw, y + ln)], 1.6, 1, 20), ROOT, base=2, grad=0)
        on = (i + f) % 3 != 0
        p.glow(p.circ(x + sw, y + ln + 2, 2.4), "#1a6a62")
        p.glow(p.circ(x + sw, y + ln + 2, 1.6), "#8affe8" if on else "#4ad8c0")
        p.dot(x + sw - .5, y + ln + 1, "#ffffff", 230 if on else 140)
        lights.append((x + sw, y + ln + 2))
    motes(p, 22, 12, f, ["#a0fff0", "#e0ffd0", "#80e0ff"])
    return p.render()


# ------------------------------------------------------------------ 11 Gefallener Stern (neu)
def stern(f):
    p = Pic(W, H, seed=21, vol=True, texk=.35, S=S)
    cx, cy = 80, 50
    # Krater: hinterer Wall
    p.add(p.ell(80, 80, 72, 14), CRATER, base=2, tex=.15)
    p.add(p.ell(80, 81, 58, 8), ["#0a0608", "#160c10", "#241418", "#341c1e"], base=1, tex=.2, grad=0, rim=False)
    for k in range(9):                                                                     # glühende Risse
        a = k / 9 * math.tau + .2
        pts = [(80 + math.cos(a) * (6 + s * 8) + (hsh(21, k, s) - .5) * 4, 81 + math.sin(a) * (1.5 + s * 1.3)) for s in range(7)]
        p.glow(p.line(pts, 1) & p.ell(80, 81, 57, 7.5), "#ffcc66" if (k + f) % 2 else "#ff8a3a")
    # Stern mit Facetten (5 Zacken, je zwei Hälften)
    rot = -math.pi / 2 + .22
    pts = []
    for i in range(10):
        r = 28 if i % 2 == 0 else 12
        a = rot + i / 10 * math.tau
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    STAR = ["#5a3008", "#9a5a10", "#d89420", "#ffc838", "#ffe890", "#fffbe0", "#ffffff"]
    sp = p.add(p.poly(pts), STAR, base=3, grad=0, rim=True)
    for i in range(10):
        tri = p.poly([(cx, cy), pts[i], pts[(i + 1) % 10]])
        mx, my = (pts[i][0] + pts[(i + 1) % 10][0]) / 2 - cx, (pts[i][1] + pts[(i + 1) % 10][1]) / 2 - cy
        lit = -(mx + my) / (math.hypot(mx, my) or 1)
        p.mark(tri & (p.part == sp), 1 if lit > .3 else (-1 if lit < -.3 else 0))
    # Gesicht: schläft und lächelt
    p.glow(p.line([(73, 48), (75, 49), (77, 48)], 1) | p.line([(83, 48), (85, 49), (87, 48)], 1), "#7a4a08")
    p.glow(p.line([(78, 53), (80, 54), (82, 53)], 1), "#7a4a08")
    p.glow(p.ell(71, 52, 2, 1), "#ff9a7a", 160)
    p.glow(p.ell(89, 52, 2, 1), "#ff9a7a", 160)
    # vorderer Kraterrand aus Brocken (Stern steckt dahinter)
    rubble(p, 14, 146, 92, seed=22, big=7, ramp=CRATER, mound=False)
    for (x, y, r) in ((6, 84, 6), (154, 84, 6)):
        p.add(p.ell(x, y, r, r * .7), CRATER, base=3, tex=.08)
    # Stern-Splitter im Boden
    for i, (x, y, h) in enumerate(((28, 76, 7), (40, 80, 5), (122, 77, 8), (134, 81, 5), (60, 86, 4), (104, 87, 4))):
        sh_ = p.poly([(x - 2, y), (x + (1 if i % 2 else -1), y - h), (x + 2, y)])
        p.add(sh_, STAR, base=4 if (i + f) % 2 else 3, grad=0)
        p.mark(sh_ & (p.X < x), 1)
    motes(p, 14, 21, f, ["#fff2a0", "#ffd890"], box=(20, 6, 140, 70))
    return p.render()


# ------------------------------------------------------------------ 13 Steinernes Auge (neu)
def waechter(f):
    p = Pic(W, H, seed=23, vol=True, texk=.35, S=S)
    blink = f == 1
    # Fels-Platte, unregelmäßiger Rand
    pts = []
    for i in range(36):
        a = i / 36 * math.tau
        r = 1 + (hsh(23, i) - .5) * .12
        pts.append((80 + math.cos(a) * 62 * r, 50 + math.sin(a) * 42 * r))
    slab = p.add(p.poly(pts), ROCK_W, base=2, tex=.12)
    for pts2 in ([(26, 30), (36, 36), (34, 46)], [(130, 22), (124, 32)], [(120, 80), (130, 74), (140, 76)], [(30, 70), (40, 76)]):
        p.mark(p.line(pts2, 1) & (p.part == slab), -1)
    # gemeißelte Ringe
    p.add(p.ell(80, 48, 50, 34, hole=.80), ROCK_W, base=3, tex=.06)
    p.mark(p.ell(80, 48, 50, 34, hole=.9), -1)
    # Runen-Steine im Ring
    for k in range(14):
        a = k / 14 * math.tau
        x, y = 80 + math.cos(a) * 45, 48 + math.sin(a) * 30
        p.add(p.ell(x, y, 3.4, 3), ROCK_W, base=4, grad=0)
        on = (k + f) % 3 == 0
        g = "#ff7aa0" if on else "#a83a5a"
        if k % 3 == 0:
            p.glow(p.line([(x, y - 1.5), (x, y + 1.5)], 1) | p.line([(x - 1, y - .5), (x + 1, y - .5)], 1), g)
        elif k % 3 == 1:
            p.glow(p.line([(x - 1, y + 1), (x, y - 1), (x + 1, y + 1)], 1), g)
        else:
            p.glow(p.rect(x - 1, y - 1, x + 1, y + 1), g)
    # Augenhöhle
    sock = p.ell(80, 48, 30, 15)
    p.add(sock, ["#08060c", "#120c16", "#1c1420", "#261c2a"], base=1, grad=0, rim=False)
    # Augapfel
    eye = p.ell(80, 48, 26, 12.5)
    p.add(eye, ["#4a4050", "#8a8094", "#bcb4c4", "#e2dce6", "#f6f2f8", "#ffffff"], base=4, grad=.3)
    for k in range(6):                                                                       # Äderchen
        a = (k / 6) * math.pi + (math.pi if k % 2 else 0) * 0
        x0 = 56 + k * 9
        p.glow(p.line([(x0, 44 + (k % 3)), (x0 + 3, 46 + (k % 2)), (x0 + 5, 47)], 1) & eye & ~p.circ(80, 48, 12), "#e8a0b0", 140)
    # Iris mit Strahlen, Schlitz-Pupille, Glanz
    iris = p.circ(80, 48, 10.5) & eye
    ip = p.add(iris, EYE_RED + ["#ffd0dc"], base=3, grad=0, sep=False)
    for k in range(16):
        a = k / 16 * math.tau
        p.mark(p.line([(80 + math.cos(a) * 4, 48 + math.sin(a) * 4), (80 + math.cos(a) * 9.5, 48 + math.sin(a) * 9.5)], 1) & (p.part == ip), -1 if k % 2 else 1)
    p.mark(p.circ(80, 48, 10.5) & ~p.circ(80, 48, 9.3) & (p.part == ip), -2)
    p.glow(p.ell(80, 48, 1.8, 7), "#14040a")
    p.glow(p.ell(75, 43, 2.6, 1.8), "#ffffff", 230)
    p.dot(84, 52, "#ffd0dc", 200)
    # Lider aus Stein (beim Blinzeln fast zu)
    big = p.ell(80, 48, 34, 19)
    opening = p.ell(80, 52, 27, 2.4) if blink else p.ell(80, 48, 27, 13.2)
    p.add(big & ~opening & (p.Y < (52 if blink else 48)), ROCK_W, base=3, tex=.06)
    p.add(big & ~opening & (p.Y >= (52 if blink else 48)), ROCK_W, base=2, tex=.06)
    p.mark((p.ell(80, 52, 29, 4.2) if blink else p.ell(80, 48, 29, 15)) & ~opening & big, -1)
    p.mark(p.ell(80, 48, 33, 18, hole=.86) & (p.Y < 48), 1)
    # Ranken und Wurzeln über dem Rand, Moos
    for k, pts2 in enumerate(([(40, 12), (46, 24), (42, 38), (46, 52)], [(110, 10), (116, 22), (112, 34)], [(70, 8), (66, 16), (68, 24)])):
        p.add(p.taper(pts2, 2, 1, 30), MOSS, base=3, grad=0)
        for i in range(1, 6):
            x, y = bez(pts2, i / 6)
            p.add(p.ell(x + (1.5 if i % 2 else -1.5), y, 1.6, 1), LEAF, base=4, grad=0)
    for (x, y, w) in ((60, 10, 14), (100, 9, 12), (34, 22, 8)):
        p.add(p.ell(x, y, w, 3) & (p.Y < y + 1), MOSS, base=3, grad=0)
    # kleine Tropfsteine unten
    for (x, h) in ((54, 6), (62, 4), (98, 5), (108, 7)):
        p.add(p.poly([(x - 2, 88), (x, 88 + h), (x + 2, 88)]), ROCK_W, base=3, grad=0)
    return p.render()



# ================================================================== Runde 25: zweiter Durchgang (Schiff, Tor, Pilzwald, Stadt, Golem)
# Eingefügt in sprites_wunder.py. Alles aus Einzelteilen (Planken, Steine, Lamellen), runde Teile (vol), wenig Rauschen.
DWOOD = ["#140a08", "#26140e", "#3a2016", "#50301e", "#6a4228", "#865834"]
STONE = ["#16141e", "#2a2734", "#403c4c", "#5a5568", "#767088", "#948ea6"]
PORTAL = ["#0c0618", "#1c0c34", "#2e1458", "#46207e", "#6a34aa", "#9a5ad8", "#d0a0ff"]
GILL = ["#1a1018", "#2a1a24", "#3e2a32", "#56404a", "#6e5660"]
WARM = "#ffd890"


# ------------------------------------------------------------------ 7 Riesen-Pilzwald (Runde 25)
def pilzwald(f):
    p = Pic(W, H, seed=17, vol=True, texk=.35, S=S)
    shrooms = [  # x, Hut-y, Hut-Breite, Stiel-Dicke, Hut-Farbe, Leucht-Farbe
        (128, 40, 18, 6, ["#2a1406", "#5a2c0c", "#8e4a14", "#c4721e", "#eea040", "#ffd078"], "#ffe0a0"),
        (36, 30, 21, 7, ["#2a0e24", "#4a1a3e", "#76285e", "#a83a84", "#d05aa8", "#ffa0d8"], "#ffd8f0"),
        (90, 16, 27, 9, ["#0a2a2a", "#145050", "#1e7a72", "#2ea898", "#5ad0bc", "#a0f0e0"], "#d8fff4"),
        (62, 54, 13, 5, ["#1a0e34", "#2c1a5a", "#462c86", "#6a46b4", "#9474dc", "#c4b0ff"], "#eadcff"),
        (14, 64, 11, 4, ["#2a0e24", "#4a1a3e", "#76285e", "#a83a84", "#d05aa8", "#ffa0d8"], "#ffd8f0"),
        (150, 66, 9, 3, ["#0a2a2a", "#145050", "#1e7a72", "#2ea898", "#5ad0bc", "#a0f0e0"], "#d8fff4"),
    ]
    for i, (x, y, w, t, cap, dots) in enumerate(shrooms):
        dots = shrooms[i][5]
        lean = (i % 3 - 1) * 2
        stem = p.taper([(x + lean, 96), (x + lean * .5, (96 + y) / 2), (x, y + 4)], t + 2, t, 30)
        sp = p.add(stem, ["#2e2628", "#54484a", "#7e6e6a", "#a89484", "#ccb8a0", "#ece0c8"], base=3, grad=.25)
        p.glow(stem & (p.Y < y + 12) & (p.Y > y + 3), dots, 70)
        for k in range(3):                                                                    # Fasern
            p.mark(p.line([(x + lean - t * .3 + k * t * .3, 94), (x - t * .3 + k * t * .3, y + 6)], 1) & (p.part == sp), -1)
        p.add(p.ell(x + lean * .3, y + 10 + w * .25, t * 1.1, 2.2) & (p.Y > y + 9 + w * .25), STEM, base=2, grad=0)   # Manschette
        p.add(p.ell(x + lean, 94, t * .9 + 2, 3), STEM, base=2, grad=0)                       # Knolle
    for i, (x, y, w, t, cap, dots) in enumerate(shrooms):
        under = p.ell(x, y + 1, w - 1, 4.5) & (p.Y > y)
        up_ = p.add(under, GILL, base=2, grad=0, rim=False, vol=False)
        for k in range(-int(w) + 2, int(w) - 1, 2):                                           # Lamellen
            p.mark(p.line([(x + k * .25, y + 1), (x + k, y + 4.5)], 1) & (p.part == up_), -1)
        p.glow(p.ell(x, y + 3, w * .6, 1.4) & under, dots, 90 if f else 60)
        hat = p.ell(x, y + 1, w, w * .56) & (p.Y <= y + 1)
        hp = p.add(hat, cap, base=3)
        p.mark(p.ell(x, y + 1, w, 2.4, hole=.3) & (p.part == hp), -1)                          # Hutrand dunkler
        for j in range(7):                                                                     # Tupfen (erhaben)
            a = -math.pi + (j + .5) / 7 * math.pi
            rx, ry = x + math.cos(a) * w * .62, y - 1 + math.sin(a) * w * .3
            r = max(1.1, w * (.06 + .03 * (j % 2)))
            p.add(p.ell(rx, ry, r * 1.2, r * .8) & hat, [dots, dots, "#ffffff"] if False else ["#c8c0d0", "#e8e0f0", dots, "#ffffff"], base=2, grad=0, vol=False)
    # Glühende Sporen steigen auf, kleine Pilze und Moos am Boden
    rubble(p, 0, 160, 98, seed=34, big=5, mound=False)
    for i in range(10):
        x = 6 + i * 16 + hsh(35, i) * 8
        p.add(p.rect(x, 91, x + 1, 95), STEM, base=3, grad=0, vol=False)
        c = shrooms[i % 6][4]
        p.add(p.ell(x + .5, 91, 2.6, 1.6) & (p.Y <= 91.5), c, base=4, grad=0, vol=False)
        if (i + f) % 3 == 0:
            p.glow(p.circ(x + .5, 90, .8), shrooms[i % 6][5])
    for i in range(16):
        x = 4 + i * 10 + hsh(34, i) * 6
        p.add(p.ell(x, 95.5, 4, 1.6) & (p.Y < 96), MOSS, base=3, grad=0, vol=False)
    motes(p, 26, 17, f, ["#ffd0f0", "#a0fff0", "#ffe0a0", "#eadcff"])
    return p.render()


# ------------------------------------------------------------------ 9 Versunkene Zwergenstadt (Runde 25)
def stadt(f):
    p = Pic(W, H, seed=19, vol=True, texk=.35, S=S)
    # Felswand mit Schichten, in die die Stadt gehauen ist
    cliff = p.poly([(0, 96), (0, 30), (14, 14), (40, 6), (70, 0), (100, 2), (128, 8), (150, 20), (160, 34), (160, 96)])
    cp = p.add(cliff, ROCK, base=1, tex=.25, grad=0, vol=False)
    for k in range(6):
        p.mark(p.line([(0, 22 + k * 13), (60, 18 + k * 13 + (k % 2) * 3), (160, 24 + k * 13)], 1) & (p.part == cp), -1)
    # Ebenen: Häuser in drei Stufen
    def house(x, y, w, h, roof=True, lit=()):
        hp = p.add(p.rect(x, y, x + w, y + h), CITY, base=3, grad=.1)
        for k in range(int(y) + 4, int(y + h), 5):                               # Steinlagen
            p.mark(p.rect(x, k, x + w, k + 1) & (p.part == hp), -1)
        if roof:
            p.add(p.poly([(x - 2, y + 1), (x + w / 2, y - 8), (x + w + 2, y + 1)]), ROOF, base=3)
        for i, wx in enumerate(range(int(x) + 3, int(x + w) - 3, 6)):
            wy = y + 4
            m = p.rect(wx, wy, wx + 3, wy + 5) | p.rect(wx + 1, wy - 1, wx + 2, wy)
            on = i in lit and not (f and i == lit[-1])
            p.glow(m, WARM if on else "#0e0a14")
            if on:
                p.glow(p.rect(wx, wy + 5, wx + 3, wy + 6), "#ffd890", 90)
    # obere Reihe (klein, hinten)
    for (x, y, w) in ((24, 26, 12), (40, 22, 14), (104, 22, 14), (120, 28, 12)):
        house(x, y, w, 12, lit=(0,) if x % 3 else ())
    # Mitte: großer Hallenbau mit Säulen und Tor
    p.add(p.poly([(54, 34), (80, 18), (106, 34)]), ROOF, base=3)
    p.add(p.rect(56, 34, 104, 78), CITY, base=3, grad=.1)
    for k in range(6):
        x = 58 + k * 8
        p.add(p.rect(x, 36, x + 4, 78), STONE, base=4, grad=.15)
    p.add(p.rect(70, 56, 90, 78) | p.ell(80, 56, 10, 8), ["#06040a", "#100a14", "#1a1220"], base=1, grad=0, rim=False)
    for x in (68, 92):                                                              # Tor-Fackeln
        p.add(p.rect(x, 62, x + 1, 68), STONE, base=2, grad=0, vol=False)
        p.glow(p.rect(x - 1, 59, x + 2, 62), "#ffc66a" if (x // 4 + f) % 2 else "#ffb050")
    p.add(p.circ(80, 26, 4), BRASS, base=4)                                           # Wappen
    p.mark(p.line([(78, 26), (82, 26)], 1) | p.line([(80, 24), (80, 28)], 1), -2)
    # untere Reihe
    for (x, y, w, lit) in ((4, 52, 18, (0, 1)), (24, 60, 16, (1,)), (108, 56, 18, (0,)), (128, 50, 16, (0, 1)), (146, 62, 12, ()) ):
        house(x, y, w, 96 - y, lit=lit)
    # Brücke und Treppe
    p.add(p.rect(38, 46, 56, 48), STONE, base=4, grad=0)
    for k in range(4):
        p.add(p.rect(40 + k * 4, 48, 41 + k * 4, 52 - abs(1.5 - k)), STONE, base=3, grad=0)
    for i in range(7):
        p.add(p.rect(62 + i * 3, 94 - i * 2, 98 - i * 3, 96 - i * 2), STONE, base=4 - (i % 2), grad=0)
    # Banner
    for (x, c) in ((58, ["#3a0e10", "#6e1c1e", "#a8302c", "#d8504a"]), (98, ["#0e1a3a", "#1c306e", "#2c4ca8", "#4a70d8"])):
        sw = 1 if f else 0
        p.add(p.poly([(x, 38), (x + 4, 38), (x + 4 + sw, 52), (x + 2, 50), (x + sw, 52)]), c, base=2, grad=0)
    # Laternen, Rauch aus einem Schornstein
    for x in (22, 106, 138):
        p.add(p.rect(x, 44, x + 1, 50), STONE, base=2, grad=0, vol=False)
        p.glow(p.rect(x - 1, 41, x + 2, 44), "#ffc66a")
    p.add(p.rect(132, 40, 135, 50), CITY, base=3, grad=0)
    for k in range(3):
        p.glow(p.ell(133.5 + k * 1.5 + f, 36 - k * 6 - f * 2, 2 + k * .6, 1.6 + k * .5), "#a49aa8", 150 - k * 40)
    # Wasserfall rechts aus dem Fels
    for k in range(20):
        y = 30 + k * 3
        if y > 92:
            break
        p.glow(p.rect(156, y, 159, y + 3), "#8ad8ff" if (k + f) % 2 else "#c4f0ff", 200)
    rubble(p, 0, 160, 99, seed=35, big=5, mound=False)
    motes(p, 8, 19, f, ["#ffd890", "#ffe8c0"], box=(20, 20, 140, 80))
    return p.render()


# ------------------------------------------------------------------ 4 Schlafender Golem (Runde 25)
def golem(f):
    p = Pic(W, H, seed=14, vol=True, texk=.35, S=S)
    b = 1 if f else 0
    G = ["#151420", "#262636", "#3a3a4e", "#525268", "#6c6c84", "#8c8ca2"]
    rubble(p, 6, 154, 97, seed=14, big=6)

    def blk(pts, base=3, crack=None):
        pid = p.add(p.poly(pts), G, base=base)
        if crack:
            p.mark(p.line(crack, 1) & (p.part == pid), -1)
        return pid
    # hinterer Arm
    blk([(110, 46 + b), (126, 44 + b), (132, 60), (118, 64)], 2)
    blk([(118, 64), (134, 60), (142, 80), (126, 84)], 2)
    # Beine: Knie hoch, Füße vorn
    for (x, d) in ((54, -1), (106, 1)):
        blk([(x - 16, 78), (x - 8, 62), (x + 10, 62), (x + 16, 78), (x + 6, 86), (x - 10, 86)], 3, [(x - 4, 66), (x, 74), (x - 2, 80)])
        fx = x + d * 12
        blk([(fx - 12, 84), (fx + 12, 84), (fx + 14, 94), (fx - 14, 94)], 3)
        for k in range(3):
            tx = fx - 9 + k * 7
            blk([(tx - 3, 91), (tx + 3, 91), (tx + 3, 95), (tx - 3, 95)], 4)
    # Rumpf
    blk([(52, 40 + b), (108, 40 + b), (116, 56 + b), (106, 74), (54, 74), (44, 56 + b)], 3, [(60, 44), (64, 54), (60, 62)])
    blk([(66, 46 + b), (94, 46 + b), (98, 58 + b), (80, 68 + b), (62, 58 + b)], 4)        # Brustplatte
    rune = "#7af0e0" if f else "#3ab0a0"
    p.glow(p.line([(80, 50 + b), (80, 63 + b)], 1) | p.line([(74, 53 + b), (80, 57 + b), (86, 53 + b)], 1)
           | p.line([(72, 59 + b), (76, 61 + b)], 1) | p.line([(88, 59 + b), (84, 61 + b)], 1), rune)
    p.glow(p.circ(80, 56.5 + b, 1.8), "#c8fff0")
    p.glow(p.ell(80, 57 + b, 9, 7), "#3ab0a0", 50 if f else 30)
    # Schultern
    for x in (44, 116):
        blk([(x - 12, 46 + b), (x - 6, 36 + b), (x + 8, 36 + b), (x + 13, 46 + b), (x + 6, 54 + b), (x - 8, 54 + b)], 3, [(x - 4, 40 + b), (x + 2, 46 + b)])
    # vorderer Arm ruht auf dem Knie, Hand mit Fingern
    blk([(30, 50 + b), (44, 48 + b), (46, 66), (32, 68)], 3)
    blk([(32, 68), (48, 66), (54, 78), (36, 80)], 3)
    for k in range(4):
        tx = 38 + k * 5
        blk([(tx - 2, 78), (tx + 2.5, 78), (tx + 2.5, 85), (tx - 2, 85)], 4)
    # Kopf: kantig, Stirnwulst, Kinn
    blk([(64, 20 + b), (96, 20 + b), (100, 30 + b), (96, 42 + b), (64, 42 + b), (60, 30 + b)], 3)
    blk([(62, 24 + b), (98, 24 + b), (98, 29 + b), (62, 29 + b)], 4)
    blk([(70, 37 + b), (90, 37 + b), (88, 43 + b), (72, 43 + b)], 2)
    for x in (72, 88):                                                                 # Augen zu, glimmen
        p.glow(p.rect(x - 4, 31 + b, x + 4, 32 + b), "#2a8a80" if f else "#1e6a64")
        p.glow(p.rect(x - 2, 31 + b, x + 2, 32 + b), "#7af0e0" if f else "#4ac0b4")
    # Moos-Kappen mit Hängemoos
    for (x, y, w) in ((80, 20, 15), (44, 36, 10), (116, 36, 10), (134, 60, 5)):
        p.add(p.ell(x, y + b, w, 3.4) & (p.Y < y + b + 1.5), MOSS, base=3, grad=0)
        for k in range(int(w)):
            if hsh(14, x, k) < .35:
                xx = x - w + k * 2
                p.add(p.rect(xx, y + b, xx + 1, y + b + 2 + hsh(15, x, k) * 4), MOSS, base=2, grad=0, rim=False, vol=False)
    # Kristalle an der Schulter, Spross und Vogelnest auf dem Kopf
    for (x, y, hgt, lean) in ((110, 36, 13, -2), (117, 37, 9, 2), (123, 40, 6, 3)):
        sh_ = p.poly([(x - 2.5, y + b), (x + lean, y - hgt + b), (x + 2.5, y + b)])
        p.add(sh_, ICE, base=3, grad=.1, vol=False)
        p.mark(sh_ & (p.X < x + lean * .5), 1)
    p.add(p.taper([(86, 17 + b), (88, 11 + b), (92, 8 + b)], 1.2, 1, 12), LEAF, base=3, grad=0, vol=False)
    p.add(p.ell(93, 8 + b, 2.6, 1.4), LEAF, base=4, grad=0, vol=False)
    p.add(p.ell(70, 16 + b, 6, 2.6) & (p.Y > 14 + b), ["#2a1a0c", "#4a3018", "#6a4a26", "#8a6634"], base=2, grad=0)   # Nest
    p.add(p.ell(70, 13 + b - (1 if f else 0), 2.6, 2.2), ["#2a3a5a", "#4a6a9a", "#7aa0d0", "#b0d0f0"], base=2, grad=0)  # Vögelchen
    p.dot(71, 12 + b - (1 if f else 0), "#101018")
    p.dot(73, 13 + b - (1 if f else 0), "#ffb040")
    for (x, y) in ((50, 34), (54, 35)):
        p.add(p.rect(x, y + b, x + 1, y + 2 + b), STEM, base=3, grad=0, vol=False)
        p.add(p.ell(x + .5, y + b, 2, 1.2) & (p.Y < y + b + .3), ["#2a0e24", "#76285e", "#d05aa8", "#ffa0d8"], base=2, grad=0, vol=False)
    motes(p, 10, 14, f, ["#8af0e0", "#d0fff8"], box=(20, 6, 140, 60))
    return p.render()


# ================================================================== Runde 29: realistischer, doppelt feine Pixel
# (Schildkröte, Wal, Schiff, Tor neu; Wunsch der Person: Tiere sollen wie Tiere aussehen, Portal/Schiff schöner)
TSHELL = ["#120e0a", "#241a10", "#3a2a18", "#544024", "#6e5630", "#8a703e", "#a88c52", "#c4aa70"]
TSKIN = ["#14140e", "#262618", "#3a3a26", "#525236", "#6c6a48", "#88845c", "#a6a076", "#c4be96"]
PLASTRON = ["#2a2214", "#4a3c22", "#6e5a34", "#94804e", "#b8a46c", "#d8c890"]


def scale_cells(p, pid, box, cw, ch, seed, d=-1):
    """Schuppen: versetzte kleine Platten, je Platte eine feine dunkle Fuge unten rechts, Licht oben links."""
    x0, y0, x1, y1 = box
    j = 0
    y = y0
    while y < y1:
        off = (cw / 2) if j % 2 else 0
        x = x0 - off
        i = 0
        while x < x1:
            w = cw * (.8 + hsh(seed, i, j) * .4)
            yy = y + (hsh(seed, i, j, 3) - .5) * ch * .3
            cell = p.ell(x + w / 2, yy + ch / 2, w / 2, ch / 2)
            p.mark(cell & ~p.ell(x + w / 2 - .5, yy + ch / 2 - .5, w / 2 - .5, ch / 2 - .5) & (p.part == pid), d)
            if hsh(seed, i, j, 4) < .5:
                p.mark(p.ell(x + w / 2 - w * .15, yy + ch / 2 - ch * .15, w * .22, ch * .2) & (p.part == pid), 1)
            x += w
            i += 1
        y += ch * .85
        j += 1


def schildkroete(f):
    """Ur-Schildkröte (Runde 29): echte Riesen-Landschildkröte, Hornplatten mit Wachstumsringen,
    schuppige Säulenbeine mit Krallen, faltiger Hals, Kopf mit Hornschnabel; oben ein kleiner Wald."""
    p = Pic(W, H, seed=22, vol=True, texk=.3, S=S)
    hb = .5 if f else 0
    rubble(p, 2, 158, 98, seed=23, big=5)
    # --- Beine hinten (fern, dunkler)
    for (x, y) in ((44, 78), (112, 78)):
        lp = p.add(p.poly([(x - 8, y - 8), (x + 8, y - 8), (x + 9.5, y + 2), (x + 8, y + 10), (x + 10, y + 13), (x - 10, y + 13), (x - 8, y + 10), (x - 9.5, y + 2)]), TSKIN, base=2)
        scale_cells(p, lp, (x - 10, y - 8, x + 10, y + 14), 5, 3.6, x)
    # --- Schwanz
    p.add(p.taper([(26, 66), (19, 70), (15, 76)], 5, 1.5, 20), TSKIN, base=3)
    # --- Panzer
    CX, BASE, RX, RY = 75, 70, 54, 39
    dome = p.ell(CX, BASE, RX, RY) & (p.Y < BASE)
    sp = p.add(dome, TSHELL, base=4, tex=.08)
    hgt = np.sqrt(np.clip(1 - ((p.X - CX) / RX) ** 2, 0, 1)) * RY
    v = (BASE - p.Y) / np.maximum(hgt, .1)
    xs = (p.X - CX) / RX                     # -1 .. 1
    seam = lambda m: p.mark(m & (p.part == sp), -3)
    # Reihen-Fugen (Rand / Seite / Rücken)
    for lv in (.2, .66):
        seam((np.abs(v - lv) < .028 * (1 + (lv < .3))) & (np.abs(xs) < .97))
    # senkrechte Fugen, leicht strahlenförmig
    def vseam(x_at, v0, v1):
        seam((np.abs(xs - (x_at + (v - v0) * x_at * .25)) < .012) & (v > v0) & (v < v1))
    for xa in (-.62, -.22, .2, .6):
        vseam(xa, .66, 1.1)                  # Rückenplatten
    for xa in (-.78, -.42, 0, .42, .78):
        vseam(xa, .2, .66)                   # Seitenplatten
    for k in range(15):
        vseam(-.94 + k * .134, 0, .2)        # Randplatten
    # Wachstumsringe je Platte (feine Linien), Kern heller
    def rings(cx, cv, w, n):
        cy = BASE - cv * (np.sqrt(max(0, 1 - ((cx - CX) / RX) ** 2)) * RY)
        h = w * .55
        for r in range(n):
            k = 1 - r / (n + .3)
            p.mark(p.ell(cx, cy, w * k, h * k, hole=.82) & (p.part == sp), -1)
        p.mark(p.ell(cx - w * .1, cy - h * .15, w * .3, h * .3) & (p.part == sp), 1)
        for t in range(5):                                       # feine Kratzer
            a = hsh(22, cx, t) * math.tau
            rx = cx + math.cos(a) * w * .6
            ry = cy + math.sin(a) * h * .5
            p.mark(p.line([(rx, ry), (rx + 1.5, ry + .5)], .5) & (p.part == sp), -1)
    for cx, w in ((CX - 43, 5), (CX - 22, 9), (CX, 10), (CX + 21, 9), (CX + 42, 5)):
        rings(cx, .43, w, 4)
    for cx, w in ((CX - 28, 6), (CX - 11, 7), (CX + 10, 7), (CX + 27, 6)):
        rings(cx, .84, w, 2)
    # Randplatten: gezackter Unterrand, Licht oben
    for k in range(15):
        x = CX - RX * .94 + k * RX * .134 + RX * .067
        p.add(p.ell(x, BASE + .2, 3.6, 2.2) & (p.Y > BASE - .4), TSHELL, base=3)
    # Bauchpanzer-Kante
    p.add(p.ell(CX, BASE + 2.4, RX * .8, 3) & (p.Y > BASE + 1), PLASTRON, base=3, grad=0)
    # Moos und Flechten in Fugen und unten
    for i in range(22):
        x = CX - RX * .9 + hsh(24, i) * RX * 1.8
        vv = .08 + hsh(24, i, 1) * .45
        y = BASE - vv * (math.sqrt(max(0, 1 - ((x - CX) / RX) ** 2)) * RY)
        if i % 3 == 0:
            continue
        mp = p.add(p.ell(x, y, 1.2 + hsh(24, i, 2) * 1.6, .8 + hsh(24, i, 3) * .7), MOSS, base=2 + (i % 2), grad=0)
        for j in range(3):
            p.dot(x - 1 + j, y - .5 + (j % 2) * .5, "#6a9a46", 200, s=.5)
    for i in range(14):
        x = CX - RX * .8 + hsh(25, i) * RX * 1.6
        vv = .3 + hsh(25, i, 1) * .6
        y = BASE - vv * (math.sqrt(max(0, 1 - ((x - CX) / RX) ** 2)) * RY)
        p.dot(x, y, "#c8c49a" if i % 2 else "#9aa878", 200, s=.5)
        p.dot(x + .5, y, "#b8b48a", 160, s=.5)
    # --- Beine vorn (nah)
    for (x, y, lean) in ((50, 76, -2), (104, 76, 2)):
        l = lean * .4
        leg = p.poly([(x - 8, y - 10), (x + 8, y - 10), (x + 10.5, y + 1), (x + 8.5 + l, y + 9), (x + 11 + l, y + 14), (x - 11 + l, y + 14), (x - 8.5 + l, y + 9), (x - 10.5, y + 1)])
        lp = p.add(leg, TSKIN, base=3)
        scale_cells(p, lp, (x - 12, y - 9, x + 12, y + 15), 5.4, 3.8, x + 7)
        p.mark(p.ell(x + l, y + 9.5, 9, 1.2) & (p.part == lp), -1)                              # Knöchel-Falte
        p.mark(p.rect(x - 12, y - 10, x + 12, y - 8) & (p.part == lp), -2)                  # Schatten unter dem Panzer
        for k in range(4):                                                                    # Krallen
            cx = x - 7.5 + k * 5 + lean * .3
            p.add(p.ell(cx, y + 14.2, 1.6, 1.3) & (p.Y > y + 13.2), ["#2a2418", "#5a4e38", "#8a7c5c", "#b8a884"], base=2, grad=0)
    # --- Hals (faltig) und Kopf
    hx_, hy = 145, 55 + hb
    neck = p.taper([(116, 64), (130, 62 + hb), (140, 56 + hb)], 15, 10, 30)
    np_ = p.add(neck, TSKIN, base=3)
    for k in range(7):                                                                         # Falten quer
        x = 122 + k * 2.6
        p.mark(p.line([(x, 54 + hb + k * .3), (x - 1.2, 60 + hb), (x + .4, 67 + hb - k * .4)], .5) & (p.part == np_), -1)
        p.mark(p.line([(x + .5, 55 + hb + k * .3), (x - .7, 60 + hb)], .5) & (p.part == np_), 1)
    head = p.ell(hx_, hy, 11, 8) | p.ell(hx_ + 7, hy + 1.5, 6, 5.5)
    hp = p.add(head, TSKIN, base=4)
    # Kopfschilde
    for (x, y, w, h) in ((141, 49.5, 4, 2.6), (147, 49, 3.6, 2.4), (152, 51, 2.6, 2), (138, 53, 3, 2.4)):
        p.mark(p.ell(x, y + hb, w, h, hole=.7) & (p.part == hp), -1)
        p.mark(p.ell(x - .6, y + hb - .5, w * .4, h * .4) & (p.part == hp), 1)
    # Hornschnabel
    beak = p.poly([(149, 57 + hb), (157, 55 + hb), (157.5, 59 + hb), (152, 62 + hb), (147, 61 + hb)])
    p.add(beak & head, ["#1a160e", "#3a3220", "#5e5236", "#857654", "#aa9c74"], base=2, grad=0)
    p.glow(p.line([(146, 59.5 + hb), (151, 60 + hb), (156.5, 58 + hb)], .5), "#0e0c08")
    p.dot(155, 54.5 + hb, "#0e0c08", s=.5)                                                      # Nasenloch
    # Auge mit Lid (blinzelt langsam)
    ex, ey = 147, 53 + hb
    p.add(p.ell(ex, ey, 2.4, 1.9), ["#0a0806", "#1e160c"], base=1, grad=0, rim=False)
    if f:
        p.glow(p.ell(ex, ey + .2, 2.2, 1.1), "#3a3a26")
        p.glow(p.line([(ex - 2, ey + .5), (ex + 2, ey + .5)], .5), "#14140e")
    else:
        p.glow(p.ell(ex + .2, ey + .1, 1.3, 1.3), "#5a3a14")
        p.glow(p.ell(ex + .3, ey + .1, .7, .8), "#0a0604")
        p.dot(ex - .5, ey - .5, "#f4e8c8", s=.5)
    p.mark(p.ell(ex, ey - 2.2, 3.4, 1.2) & (p.part == hp), 1)                                  # Braue
    p.mark(p.ell(ex, ey + 2.4, 3, .8) & (p.part == hp), -1)
    # --- kleiner Wald oben auf dem Panzer
    top = BASE - RY
    soil = p.ell(CX, top + 3.5, 36, 6) & (p.Y < top + 6)
    p.add(soil, ["#140e08", "#261a10", "#3a2a1a", "#523c24", "#6a5030"], base=2, grad=0)
    for i in range(10):                                                                          # Wurzeln über den Rand
        x = CX - 32 + i * 7 + hsh(26, i) * 3
        p.add(p.taper([(x, top + 4), (x + (hsh(26, i, 1) - .5) * 4, top + 8), (x + (hsh(26, i, 2) - .5) * 5, top + 11 + hsh(26, i, 3) * 6)], 1.4, .6, 14),
              ["#1a120a", "#2e2014", "#46321e"], base=2, grad=0, vol=False)
    p.add(p.ell(CX, top + 1, 36, 3.4) & (p.Y < top + 2), LEAF, base=4, grad=0)
    for i in range(40):                                                                          # Grashalme
        x = CX - 34 + i * 1.75
        hh = 1.5 + hsh(27, i) * 2.5
        p.add(p.line([(x, top + 1), (x + (hsh(27, i, 1) - .5) * 1.5, top + 1 - hh)], .5), LEAF, base=3 + (i % 3 == 0), grad=0, rim=False, vol=False)
    trees = [(48, top, 11, 0), (60, top - 1, 15, 1), (99, top - 1, 14, 0), (110, top, 10, 1), (88, top, 7, 2)]
    for (x, y, h, kind) in trees:
        p.add(p.poly([(x - 1.2, y), (x - .6, y - h * .55), (x + .6, y - h * .55), (x + 1.2, y)]), ["#1a0e08", "#2e1c10", "#4a301c", "#664428"], base=2, grad=0)
        if kind == 1:                                                                            # Tanne
            for k in range(4):
                yy = y - h * .3 - k * h * .22
                wdt = 7 - k * 1.4
                tp = p.add(p.poly([(x - wdt, yy), (x - wdt * .3, yy - h * .2), (x, yy - h * .38), (x + wdt * .3, yy - h * .2), (x + wdt, yy)]),
                           ["#081a10", "#0e2a18", "#173e22", "#22562e", "#2f743a", "#46944a"], base=3 + (k >= 2), grad=.35)
                for j in range(int(wdt * 2)):
                    xx = x - wdt + .5 + j
                    p.mark(p.rect(xx, yy - .5, xx + .5, yy) & (p.part == tp), -1 if j % 2 else 1)
        else:
            blobs = ((-3.2, -h * .6, h * .42), (3.4, -h * .66, h * .4), (0, -h * .95, h * .44), (-1, -h * .72, h * .38))
            for bi, (dx, dy, r) in enumerate(blobs):
                lp = p.add(p.circ(x + dx, y + dy, r), ["#0a1e12", "#123020", "#1c4628", "#285e32", "#38783e", "#509650", "#6ab060"], base=3, grad=.35)
                for j in range(8):                                                               # Blätter-Büschel
                    a = hsh(28, x, bi, j) * math.tau
                    rr = r * (.3 + hsh(28, x, bi, j, 1) * .6)
                    bx, by = x + dx + math.cos(a) * rr, y + dy + math.sin(a) * rr
                    p.mark(p.ell(bx, by, 1, .7) & (p.part == lp), 1 if by < y + dy else -1)
            if kind == 2:
                for k in range(4):
                    p.glow(p.circ(x - 2.4 + k * 1.6, y - h * .8 + (k % 2) * 1.6, .55), "#e04848")
                    p.dot(x - 2.6 + k * 1.6, y - h * .86 + (k % 2) * 1.6, "#ffb0a0", s=.5)
    # Häuschen mit Fachwerk und warmem Fenster
    hx0, hy0 = 72, top - 9
    p.add(p.rect(hx0, hy0, hx0 + 11, hy0 + 8.5), ["#3a2c20", "#5a4632", "#7e6648", "#a28a64", "#c2ac84"], base=3)
    for (a, b) in (((hx0, hy0 + 4), (hx0 + 11, hy0 + 4)), ((hx0 + 5.5, hy0), (hx0 + 5.5, hy0 + 8.5)), ((hx0, hy0), (hx0 + 5.5, hy0 + 4))):
        p.mark(p.line([a, b], .5), -2)
    roof = p.add(p.poly([(hx0 - 2, hy0 + .5), (hx0 + 5.5, hy0 - 6.5), (hx0 + 13, hy0 + .5)]), ["#2a0c0c", "#4a1414", "#6e1e1c", "#962c26", "#bc4238"], base=3, grad=.3)
    for k in range(4):
        p.mark(p.line([(hx0 - 1 + k * 1.6, hy0 - k * 1.6), (hx0 + 12 - k * 1.6, hy0 - k * 1.6)], .5) & (p.part == roof), -1)
    p.add(p.rect(hx0 + 8, hy0 - 6, hx0 + 10, hy0 - 2), STONE, base=3, grad=0)
    p.add(p.rect(hx0 + 1.5, hy0 + 5, hx0 + 4, hy0 + 8.5), DWOOD, base=2, grad=0)
    p.glow(p.rect(hx0 + 6.5, hy0 + 5, hx0 + 9.5, hy0 + 7.5), "#ffd890" if f else "#ffc468")
    p.glow(p.line([(hx0 + 8, hy0 + 5), (hx0 + 8, hy0 + 7.5)], .5) | p.line([(hx0 + 6.5, hy0 + 6.2), (hx0 + 9.5, hy0 + 6.2)], .5), "#7a4a20")
    for k in range(6):                                                                           # Zaun
        p.add(p.rect(88 + k * 2.2, top - 3, 88.5 + k * 2.2, top + .5), WOOD, base=4, grad=0, vol=False)
    p.add(p.rect(88, top - 2, 100, top - 1.5), WOOD, base=3, grad=0, vol=False)
    # Bächlein vom Wald über den Panzerrand
    for k in range(26):
        y = top + 3 + k * 1.3
        x = 38 - k * .42 - (k > 14) * (k - 14) * .5
        p.glow(p.rect(x, y, x + 1.5, y + 1.5), "#8ad8ff" if (k + f) % 3 else "#d4f4ff", 200)
    motes(p, 10, 24, f, ["#e0ff8a", "#fff0a0"], box=(40, 4, 120, 30))
    return p.render()


WBACK = ["#080e1c", "#0e1830", "#152444", "#1e325a", "#2a4472", "#3a588a", "#4e70a2"]
WBELLY = ["#2a3446", "#46526a", "#66738c", "#8a96ac", "#aeb8c8", "#ced6e0", "#e8eef4"]
BARN = ["#2a2a30", "#55555e", "#8a8a94", "#b8b8c2", "#e0e0e6"]


def curve(pts, n=40):
    return [bez(pts, i / n) for i in range(n + 1)]


def wal(f):
    """Kristall-Wal (Runde 29): echter Buckelwal im Fels. Kehlfurchen, lange Brustflosse mit Höckern,
    Seepocken, Narben, Fluke mit gezackter Hinterkante; ein paar Eiskristalle wachsen aus dem Rücken."""
    p = Pic(W, H, seed=18, vol=True, texk=.3, S=S)
    sw = 1 if f else -1
    # Fels-Bröckchen, die er hinter sich lässt, und Blasen
    for i in range(9):
        x = 150 + hsh(18, i) * 8 - (i % 3) * 2
        y = 16 + i * 8 + (hsh(18, i, 1) - .5) * 4
        r = 1.2 + hsh(18, i, 2) * 2
        p.add(p.ell(x + (f if i % 2 else -f), y, r * 1.2, r), ROCK, base=2 + (i % 2), grad=0)
    # --- Fluke (hinter dem Schwanzstiel): schräg gesehen, zwei Lappen mit Kerbe und gezackter Kante
    tx, ty = 126, 50
    d = 3 * sw                                   # Flossenschlag: Fluke kippt
    up = [(tx - 4, ty - 2), (tx + 10, ty - 5 + d * .4), (tx + 24, ty - 10 + d), (tx + 33, ty - 13 + d)]
    lo = [(tx - 4, ty + 2), (tx + 10, ty + 6 + d * .4), (tx + 22, ty + 13 + d), (tx + 31, ty + 17 + d)]
    edge = [(tx + 33, ty - 13 + d), (tx + 27, ty - 7 + d * .8), (tx + 21, ty - 1 + d * .6), (tx + 23, ty + 1.5 + d * .6),
            (tx + 21, ty + 4 + d * .6), (tx + 26, ty + 11 + d * .8), (tx + 31, ty + 17 + d)]
    fl = curve(up, 16) + edge + list(reversed(curve(lo, 16)))
    flp = p.add(p.poly(fl), WBACK, base=3)
    for k in range(10):                                            # Zacken an der Hinterkante
        a_, b_ = (edge[0], edge[2]) if k < 5 else (edge[4], edge[6])
        t = (k % 5 + .5) / 5
        x, y = a_[0] + (b_[0] - a_[0]) * t, a_[1] + (b_[1] - a_[1]) * t
        p.cut(p.circ(x + 1, y, .7))
    p.mark(p.poly([(tx + 4, ty + 1), (tx + 20, ty + 3 + d * .6), (tx + 30, ty + 16 + d), (tx + 12, ty + 7)]) & (p.part == flp), -1)
    p.mark(p.line(curve([(tx + 2, ty - 1), (tx + 16, ty - 5 + d * .6), (tx + 31, ty - 12 + d)], 20), .5) & (p.part == flp), 1)
    # --- Körper
    top = curve([(8, 50), (12, 30), (40, 26), (70, 28)], 30) + curve([(70, 28), (100, 30), (114, 42), (128, 48)], 30)
    bot = curve([(128, 52), (114, 56), (96, 68), (70, 70)], 30) + curve([(70, 70), (42, 72), (18, 66), (8, 54)], 30)
    body = p.poly(top + bot)
    bp = p.add(body, WBACK, base=4, tex=.06)
    # Bauch hell (Gegenschattierung), Grenze wellig
    bl = lambda x: 56 + (x - 20) * .02 + math.sin(x * .25) * .8
    belly = body & (p.Y > np.vectorize(bl)(p.X)) & (p.X < 112)
    bel = p.add(belly, WBELLY, base=3, sep=False)
    # Kehlfurchen: feine Linien vom Kinn bis zum Nabel
    for k in range(9):
        y0 = 59 + k * 1.5
        pts = curve([(12 + k * 1.2, y0 - 2), (40, y0 + 1 + k * .2), (70, y0 + .5 + k * .15), (96 - k * 2, y0 - 2 + k * .3)], 40)
        p.mark(p.line(pts, .5) & (p.part == bel), -2)
    # Maul (lange Linie, nach hinten gebogen) und Unterkiefer-Kante
    mouth = curve([(8, 53), (20, 55), (34, 57), (44, 56)], 30)
    p.glow(p.line(mouth, .5), "#060a14")
    p.mark(p.line([(pt[0], pt[1] - .5) for pt in mouth], .5) & (p.part == bp), 1)
    # Höcker (Tuberkel) auf dem Oberkiefer, mit je einem Härchen-Punkt
    for i in range(9):
        x = 11 + i * 3.4
        y = 50 - math.sin(i / 9 * 2.6) * 8 + hsh(18, i, 5) * 1.5
        p.add(p.ell(x, y, 1.1, .9), WBACK, base=5, grad=0)
        p.dot(x - .5, y - .5, "#8aa4c8", 200, s=.5)
    # Auge mit hellem Ring und Lid
    ex, ey = 46, 53
    p.add(p.ell(ex, ey, 2.4, 1.8), WBELLY, base=2, grad=0)
    p.add(p.ell(ex, ey, 1.5, 1.1), ["#04060c", "#0a1020"], base=1, grad=0, rim=False)
    p.glow(p.ell(ex + .2, ey, .8, .7), "#8ad8ff" if f else "#6ac0f0")
    p.dot(ex - .5, ey - .5, "#ffffff", s=.5)
    p.mark(p.ell(ex, ey - 2, 3.4, 1) & (p.part == bp), 1)
    # Blasloch
    p.mark(p.ell(34, 28.6, 2, .7), -2)
    p.mark(p.ell(34, 27.6, 2.4, .6) & (p.part == bp), 1)
    # Rückenfinne (klein, mit Höcker davor)
    p.add(p.poly([(96, 31), (104, 26), (106, 33)]), WBACK, base=4)
    for k in range(3):
        p.add(p.ell(110 + k * 5, 36 + k * 2.6, 2, 1), WBACK, base=4, grad=0)
    # Narben (feine helle Kratzer)
    for (pts, a) in (([(60, 34), (68, 37), (76, 36)], 150), ([(84, 40), (90, 44)], 120), ([(54, 40), (58, 44), (57, 49)], 130),
                     ([(116, 44), (122, 46)], 120), ([(24, 36), (30, 34)], 140)):
        p.glow(p.line(curve(pts if len(pts) > 2 else pts, 12) if len(pts) > 2 else pts, .5), "#7e94b4", a)
    # Seepocken-Grüppchen (Kinn, Kopf, Flosse)
    def barnacles(cx, cy, n, sd):
        for i in range(n):
            x = cx + (hsh(sd, i) - .5) * 7
            y = cy + (hsh(sd, i, 1) - .5) * 4
            r = .7 + hsh(sd, i, 2) * .7
            p.add(p.circ(x, y, r), BARN, base=3, grad=0)
            p.dot(x, y, "#2a2a30", s=.5)
    barnacles(14, 60, 7, 31)
    barnacles(22, 34, 5, 32)
    barnacles(60, 62, 4, 33)
    # --- Brustflosse (lang, hell, Höcker an der Vorderkante)
    fpts = curve([(52, 62), (60, 76), (74, 86 + sw), (94, 88 + sw)], 24) + curve([(94, 88 + sw), (86, 82), (72, 72), (66, 62)], 24)
    fin = p.add(p.poly(fpts), WBELLY, base=3)
    p.mark(p.poly(curve([(56, 64), (66, 76), (80, 84 + sw), (94, 88 + sw)], 20) + curve([(94, 88 + sw), (78, 80), (66, 70), (60, 64)], 20)) & (p.part == fin), -2)
    for k in range(7):
        x, y = bez([(52, 62), (60, 76), (74, 86 + sw), (94, 88 + sw)], .12 + k * .12)
        p.add(p.circ(x - .8, y + .4, 1.3), WBELLY, base=4, grad=0)
    barnacles(76, 84, 4, 34)
    # --- Eiskristalle wachsen aus dem Rücken (Kristall-Wal)
    clusters = [(56, 28, 3, 9), (72, 28, 4, 13), (88, 30, 3, 8)]
    for ci, (cx, cy, n, hgt) in enumerate(clusters):
        for s_ in range(n):
            off = (s_ - (n - 1) / 2) * 3.2
            hh = hgt * (1 - abs(off) / 10) * (.7 + hsh(18, ci, s_) * .4)
            lean = off * .45
            shard = p.poly([(cx + off - 1.6, cy + 2), (cx + off - 1.2, cy - hh * .7), (cx + off + lean, cy - hh), (cx + off + 1.4, cy - hh * .75), (cx + off + 1.6, cy + 2)])
            sp_ = p.add(shard, ICE, base=3, grad=.15)
            p.mark(shard & (p.X < cx + off + lean * .4), 1)
            p.mark(shard & (p.X > cx + off + lean * .4 + .8), -1)
            p.dot(cx + off + lean * .7 - .5, cy - hh * .9, "#ffffff", 230, s=.5)
        p.glow(p.ell(cx, cy - hgt * .4, n * 2.4, hgt * .5), "#a8e4ff", 40 if f else 28)
        p.add(p.ell(cx, cy + 1.6, n * 1.9, 1.4), WBACK, base=3, grad=0)
    # Blasen vor dem Kopf
    for k in range(5):
        cy = 40 - k * 6 - f * 3
        cx = 10 - k * .8 + (k % 2)
        r = 1.6 - k * .15
        p.glow(p.circ(cx, cy, r) & ~p.circ(cx, cy, r - .5), "#a8e4ff", 190)
        p.dot(cx - r * .4, cy - r * .5, "#ffffff", 200, s=.5)
    motes(p, 8, 19, f, ["#a8e4ff", "#d8f4ff"], box=(20, 6, 150, 90), a=(150, 80))
    return p.render()


SHIPW = ["#0e0806", "#1c110b", "#2c1a10", "#3e2416", "#52301c", "#683e24", "#7e4e2e", "#966240"]
GILT = ["#2a1606", "#5a3410", "#8a5a1c", "#b8862c", "#e0b448", "#ffe08a"]
ROPE = ["#2a2014", "#4a3a24", "#6e5a3a"]
IRON = ["#0e0e12", "#1c1c24", "#2e2e38", "#44444e", "#5e5e6a"]
FAN = ["#2a0e1a", "#4e1a2c", "#7a2a40", "#a83e54", "#d0606c", "#f0949a"]


def schiff(f):
    """Versunkenes Schiff (Runde 29): Galeone im Fels, Planken mit feinen Fugen, Stückpforten mit Kanonen,
    Heckgalerie mit warmem Licht und Goldschnitzerei, gebrochener Großmast, Wanten mit Webeleinen, Anker."""
    p = Pic(W, H, seed=13, vol=True, texk=.3, S=S)
    sw = .5 if f else -.5
    deck = lambda x: 47 - ((x - 74) / 64) ** 2 * 13 - (x - 74) * .06      # Sprung: Bug/Heck höher, leichte Schlagseite
    keel = lambda x: 92 - ((x - 76) / 68) ** 2 * 34 - (x - 76) * .05
    # --- hinter dem Rumpf: Masten, Rahen, Segel
    p.add(p.taper([(58, 46), (57, 24), (56, 6)], 3.4, 2.4, 30), SHIPW, base=4)                      # Fockmast
    p.add(p.rect(50, 8, 63, 10.5), SHIPW, base=5, grad=0)                                            # Mastkorb
    p.add(p.rect(51, 6, 62, 8), SHIPW, base=4, grad=0)
    for k in range(5):
        p.add(p.rect(51.5 + k * 2.4, 4.5, 52.3 + k * 2.4, 6), SHIPW, base=5, grad=0, vol=False)
    p.add(p.taper([(40, 14), (57, 13), (74, 15)], 1.8, 1.4, 20), SHIPW, base=4, grad=0)           # Rahe
    sail = p.poly(curve([(42, 15), (50, 16), (64, 16), (72, 16)], 10) + [(74 + sw * 2, 26), (70, 34 + sw), (66, 30), (62, 36), (56, 31), (50, 35), (44, 28)])
    sp = p.add(sail, SAIL, base=2, grad=.25, tex=.1)
    for (x, y, r) in ((54, 23, 2.2), (64, 27, 1.6), (59, 31, 1.2), (68, 21, 1)):
        p.cut(p.ell(x, y, r * 1.4, r) & (p.part == sp))
        p.mark(p.ell(x, y, r * 1.4 + .8, r + .8, hole=.6) & (p.part == sp), -1)
    for k in range(4):                                                                             # Falten
        p.mark(p.line(curve([(46 + k * 7, 16), (47 + k * 7 + sw, 24), (45 + k * 7, 32)], 12), .5) & (p.part == sp), -1)
        p.mark(p.line(curve([(47.5 + k * 7, 16), (48.5 + k * 7 + sw, 24), (46.5 + k * 7, 31)], 12), .5) & (p.part == sp), 1)
    # Großmast gebrochen (Bruchkante gezackt), Stumpf
    p.add(p.poly([(96, 46), (95, 22), (96.5, 19), (97.5, 23), (99, 18), (100, 23), (101, 46)]), SHIPW, base=4)
    p.add(p.poly([(101, 21), (126, 30), (127, 33), (101, 25)]), SHIPW, base=3)                       # abgebrochenes Stück lehnt
    # Besanmast hinten
    p.add(p.taper([(127, 34), (127.5, 16), (128, 6)], 2.6, 1.8, 20), SHIPW, base=4)
    p.add(p.poly([(128, 8), (142, 20 + sw), (129, 22)]), SAIL, base=2, grad=.3)                     # Lateinersegel-Fetzen
    # Wanten mit Webeleinen (feine Taue)
    for (top, bots) in (((57, 11), ((40, deck(40) - 2), (48, deck(48) - 2), (68, deck(68) - 2))), ((97, 22), ((86, deck(86) - 2), (108, deck(108) - 2))), ((127.5, 8), ((120, deck(120) - 14), (134, deck(134) - 16)))):
        for b in bots:
            p.glow(p.line([top, b], .5), "#5a4a30", 230)
        if len(bots) >= 2:
            for r in range(1, 7):
                t = r / 7.5
                a_ = (top[0] + (bots[0][0] - top[0]) * t, top[1] + (bots[0][1] - top[1]) * t)
                b_ = (top[0] + (bots[-1][0] - top[0]) * t, top[1] + (bots[-1][1] - top[1]) * t)
                p.glow(p.line([a_, b_], .5), "#3e3222", 170)
    p.glow(p.line(curve([(57, 8), (30, 16), (4, 27)], 20), .5), "#5a4a30", 230)                   # Vorstag
    # --- Rumpf
    xs = list(range(8, 143, 2))
    hull = p.poly([(x, deck(x)) for x in xs] + [(142, deck(142)), (143, 62)] + [(x, keel(x)) for x in reversed(range(14, 140, 2))] + [(10, 50)])
    hp = p.add(hull, SHIPW, base=4, tex=.12)
    for k in range(13):                                                                            # Plankengänge
        yk = lambda x, k=k: deck(x) + 2 + k * 3.1 + (x - 76) * .0 + ((x - 76) / 70) ** 2 * k * .9
        pts = [(x, yk(x)) for x in range(8, 144, 3)]
        p.mark(p.line(pts, .5) & (p.part == hp), -2)
        if k % 3 == 1:
            p.mark(p.line([(x, y - .5) for x, y in pts], .5) & (p.part == hp), 1)
        for j in range(5):                                                                         # Stöße
            sx = 14 + ((k * 23 + j * 29) % 124)
            p.mark(p.rect(sx, yk(sx) - 3.1, sx + .5, yk(sx)) & (p.part == hp), -2)
            p.mark(p.rect(sx + 3, yk(sx) - 2, sx + 3.5, yk(sx) - 1.5) & (p.part == hp), -1)       # Nagel
    for i in range(60):                                                                            # Maserung
        x = 12 + hsh(13, i) * 126
        y = deck(x) + 3 + hsh(13, i, 1) * 30
        p.mark(p.line([(x, y), (x + 2 + hsh(13, i, 2) * 3, y + .3)], .5) & (p.part == hp), -1 if i % 2 else 1)
    # Barkholz (dunkles Band) und Goldleiste
    wale = lambda x: deck(x) + 10
    p.add(p.poly([(x, wale(x)) for x in range(12, 142, 3)] + [(x, wale(x) + 2.5) for x in reversed(range(12, 142, 3))]), SHIPW, base=2, grad=0)
    p.add(p.poly([(x, deck(x) + 1) for x in range(10, 142, 3)] + [(x, deck(x) + 2.2) for x in reversed(range(10, 142, 3))]), GILT, base=3, grad=0)
    # Reling mit Stützen
    p.add(p.poly([(x, deck(x) - 3) for x in range(10, 128, 3)] + [(x, deck(x) - 2) for x in reversed(range(10, 128, 3))]), SHIPW, base=5, grad=0)
    for x in range(13, 126, 4):
        p.add(p.rect(x, deck(x) - 2.5, x + .8, deck(x)), SHIPW, base=4, grad=0, vol=False)
    # Stückpforten: offene Luken mit Kanonen
    for i, x in enumerate(range(26, 118, 13)):
        y = deck(x) + 5
        p.add(p.rect(x, y, x + 4.5, y + 3.8), ["#040204", "#0c0608"], base=1, grad=0, rim=False)
        lid = p.poly([(x - .3, y - .3), (x + 4.8, y - .3), (x + 5.5 + (i % 2), y - 3.4), (x + .4 + (i % 2), y - 3.6)])
        p.add(lid, SHIPW, base=5, grad=0)
        if i % 3 != 2:
            p.add(p.rect(x - 2.5, y + 1.2, x + 1.5, y + 2.8), IRON, base=3, grad=0)
            p.add(p.ell(x - 2.6, y + 2, .9, 1.1), IRON, base=2, grad=0)
    # Heckaufbau mit Galerie
    st_ = p.poly([(116, deck(116) - 6), (142, deck(142) - 12), (147, deck(147) - 11), (147, 60), (141, 64), (116, deck(116) + 4)])
    sp2 = p.add(st_, SHIPW, base=4)
    for k in range(7):
        p.mark(p.line([(116, deck(116) - 3 + k * 3), (147, deck(147) - 9 + k * 3.4)], .5) & (p.part == sp2), -2)
    for k in range(3):                                                                             # Fenster (gewölbt)
        x = 124 + k * 6.2
        y = deck(x) - 7 - k * 1.2
        p.add(p.rect(x, y, x + 4, y + 6) | p.ell(x + 2, y, 2, 1.8), GILT, base=3, grad=0)
        on = (k + f) % 3 != 0
        glass = p.rect(x + .5, y + .5, x + 3.5, y + 5.5) | p.ell(x + 2, y + .5, 1.5, 1.3)
        p.glow(glass, WARM if on else "#7a5030")
        p.glow(p.line([(x + 2, y - .5), (x + 2, y + 5.5)], .5) | p.line([(x + .5, y + 2.8), (x + 3.5, y + 2.8)], .5), "#5a3a14")
    p.add(p.poly([(115, deck(115) - 7), (147, deck(147) - 13), (148, deck(148) - 11), (115, deck(115) - 5.5)]), GILT, base=4, grad=0)
    for k in range(5):                                                                             # Schnitzerei-Schnörkel
        x = 120 + k * 5.5
        p.mark(p.ell(x, deck(x) + 4, 1.4, 1, hole=.3) & (p.part == sp2), 2)
    # Heck-Laterne (schwingt)
    lx = 147 + sw * 2
    p.glow(p.line([(146, deck(146) - 12), (lx, deck(146) - 16)], .5), "#3a2a1a")
    p.add(p.rect(lx - 1.6, deck(146) - 20, lx + 1.6, deck(146) - 15) | p.poly([(lx - 2, deck(146) - 20), (lx, deck(146) - 22.5), (lx + 2, deck(146) - 20)]), GILT, base=3, grad=0)
    p.glow(p.rect(lx - 1, deck(146) - 19.5, lx + 1, deck(146) - 15.5), WARM)
    # Ruder
    p.add(p.poly([(141, 62), (148, 60), (147, 76), (139, 79)]), SHIPW, base=3)
    for k in range(3):
        p.add(p.rect(140.5, 65 + k * 4, 147.5, 66 + k * 4), IRON, base=3, grad=0, vol=False)
    # Bug: Bugspriet, Galionsfigur, Anker an der Kette
    p.add(p.taper([(16, 36), (6, 29), (-2, 24)], 2.8, 1.8, 20), SHIPW, base=4)
    p.add(p.taper([(13, 40), (8, 43), (6, 48)], 4, 2.6, 16), GILT, base=3)
    p.add(p.circ(7.5, 38.5, 2.2), GILT, base=4, grad=0)
    p.glow(p.line([(7, 38.5), (8.5, 38.5)], .5), "#5a3410")
    chain = curve([(16, 46), (13, 60), (18, 74), (22, 84)], 18)
    for k, (x, y) in enumerate(chain):
        p.add(p.ell(x, y, .9, .6) if k % 2 else p.ell(x, y, .6, .9), IRON, base=3, grad=0, vol=False)
    p.add(p.rect(21, 84, 23, 92), IRON, base=3, grad=0)
    p.add(p.taper([(15, 90), (22, 94), (29, 90)], 1.6, 1.6, 14) | p.rect(18, 85, 26, 86.5), IRON, base=3, grad=0)
    # Leck im Rumpf: Spanten sichtbar, Schatz glänzt
    hole = p.poly([(66, 66), (74, 61), (84, 64), (86, 74), (78, 80), (68, 78)])
    p.add(hole, ["#040204", "#0a0608", "#140c0e"], base=1, grad=0, rim=False)
    for k in range(3):
        p.add(p.taper([(70 + k * 6, 62), (71 + k * 6, 71), (70 + k * 6, 80)], 1.6, 1.4, 12) & hole, SHIPW, base=2, grad=0)
    for k in range(9):
        x = 69 + k * 1.9
        y = 78.5 - (k % 3) * .9 - (2 if 2 < k < 6 else 0)
        p.add(p.ell(x, y, 1.1, .7), GILT, base=4, grad=0, vol=False)
    p.dot(76, 75, "#fff4c0", s=.5)
    p.dot(72.5, 76, "#fff4c0", 200, s=.5)
    for k in range(6):                                                                             # Splitter am Rand
        a = k / 6 * math.tau
        x, y = 76 + math.cos(a) * 10, 70 + math.sin(a) * 8.5
        p.add(p.poly([(x, y), (x + math.cos(a + .4) * 3, y + math.sin(a + .4) * 3), (x + math.cos(a - .3) * 2.6, y + math.sin(a - .3) * 2.6)]) & ~hole, SHIPW, base=3, grad=0)
    # Seepocken und Tang an der Wasserlinie
    for i in range(26):
        x = 16 + hsh(37, i) * 120
        y = keel(x) - 2 - hsh(37, i, 1) * 10
        if p.at(x, y) == hp:
            p.add(p.circ(x, y, .7 + hsh(37, i, 2) * .5), ["#2a2a30", "#6a6a74", "#a8a8b2"], base=2, grad=0)
    for i in range(9):                                                                             # Tang hängt von der Reling
        x = 20 + i * 11 + hsh(38, i) * 4
        y = deck(x) - 1
        ln = 4 + hsh(38, i, 1) * 6
        p.add(p.taper([(x, y), (x + sw + .6, y + ln * .5), (x - .5, y + ln)], 1.2, .6, 10), KELP, base=3, grad=0, vol=False)
    # Grund: Geröll, Fächerkorallen, Seetang, Muscheln
    rubble(p, 6, 154, 99, seed=31, big=7, mound=True)
    rubble(p, 20, 140, 101, seed=35, big=9, mound=False)
    def fan(cx, cy, w, h, sd):
        m = p.ell(cx, cy, w, h) & (p.Y < cy)
        fp = p.add(m, FAN, base=3, grad=.2)
        for k in range(7):
            a = math.pi + (k + .5) / 7 * math.pi
            p.mark(p.line([(cx, cy), (cx + math.cos(a) * w, cy + math.sin(a) * h)], .5) & (p.part == fp), -1)
        for k in range(3):
            p.mark(p.ell(cx, cy, w * (.4 + k * .22), h * (.4 + k * .22), hole=.9) & (p.part == fp), -1)
        p.add(p.rect(cx - .5, cy - .5, cx + .5, cy + 3), FAN, base=1, grad=0, vol=False)
    fan(36, 90, 5, 7, 1)
    fan(118, 90, 4, 6, 2)
    fan(96, 92, 3, 4.5, 3)
    for i in range(9):
        x = 6 + i * 18 + hsh(39, i) * 6
        s_ = 1.5 * (1 if (i + f) % 2 else -1)
        h = 10 + hsh(39, i, 1) * 10
        p.add(p.taper([(x, 97), (x + s_, 97 - h * .4), (x - s_, 97 - h * .75), (x + s_ * .5, 97 - h)], 1.6, .7, 24), KELP[:4], base=2, grad=0, vol=False)
    for (x, y) in ((52, 93), (134, 92), (84, 94)):
        p.add(p.ell(x, y, 2, 1.3) & (p.Y < y + .6), CLAM, base=3, grad=0)
        p.mark(p.line([(x - 1, y), (x, y - 1)], .5), 1)
    motes(p, 10, 13, f, ["#a8e4ff", "#d8f4ff"], box=(20, 4, 150, 70), a=(170, 90))
    return p.render()


MARBLE = ["#14121a", "#26232e", "#3a3644", "#524d5e", "#6c6678", "#888294", "#a49fb0", "#c0bccb"]


def tor(f):
    """Uraltes Tor (Runde 29): kannelierte Säulen mit Kapitell, Bogen aus Keilsteinen mit Runen-Band,
    Wirbel aus Sternennebel (je Bild weitergedreht), Kohlebecken, ausgetretene Stufen, Efeu, kreisende Steine."""
    p = Pic(W, H, seed=15, vol=True, texk=.3, S=S)
    cx, ay, R0, R1 = 80, 38, 24, 39
    rot = f / 4 * math.tau
    opening = (p.rect(cx - R0, ay, cx + R0, 89) | p.circ(cx, ay, R0))
    # --- Nebel-Wirbel (pro Pixel gerechnet, in Stufen)
    dx, dy = (p.X - cx) / R0, (p.Y - 60) / 32
    r = np.sqrt(dx * dx + dy * dy)
    th = np.arctan2(dy, dx)
    sp = .5 + .5 * np.sin(3 * th - 7 * np.sqrt(r + .02) + rot)
    sp2 = .5 + .5 * np.sin(5 * th - 11 * np.sqrt(r + .02) + rot * 1.5 + 1)
    val = sp * .55 + sp2 * .2 + np.clip(1 - r, 0, 1) ** 2 * .9
    p.add(opening, PORTAL, base=0, grad=0, rim=False, vol=False)
    cols = ["#1c0c34", "#2e1458", "#46207e", "#6a34aa", "#9a5ad8", "#c890ff", "#ecd8ff"]
    for i, c in enumerate(cols):
        p.glow(opening & (val > .32 + i * .17), c, 235)
    for i in range(26):                                                                    # Sterne
        a = hsh(15, i) * math.tau + rot * .35
        rr = .15 + hsh(15, i, 1) * .8
        x, y = cx + math.cos(a) * rr * 22, 60 + math.sin(a) * rr * 30
        big_ = hsh(15, i, 2) < .2
        p.dot(x, y, "#ffffff", 230 if (i + f) % 3 else 130, s=1 if big_ else .5)
    edge = opening & ~(p.rect(cx - R0 + 1, ay, cx + R0 - 1, 89) | p.circ(cx, ay, R0 - 1))
    p.glow(edge, "#d8b8ff", 150)
    # --- Säulen
    for side in (-1, 1):
        x0 = cx - R0 - 16 if side < 0 else cx + R0
        x1 = x0 + 16
        shaft = p.rect(x0 + 2, ay, x1 - 2, 84)
        sid = p.add(shaft, MARBLE, base=4, tex=.06)
        for k in range(6):                                                                 # Kanneluren
            xx = x0 + 3.5 + k * 2.1
            p.mark(p.rect(xx, ay + 1, xx + .5, 83) & (p.part == sid), -2)
            p.mark(p.rect(xx + .5, ay + 1, xx + 1, 83) & (p.part == sid), 1)
        for (yy, ln) in ((52, 6), (68, 4)):                                                # Risse
            pts = [(x0 + 4 + hsh(side, yy) * 6, yy)]
            for j in range(4):
                pts.append((pts[-1][0] + (hsh(side, yy, j) - .5) * 3, pts[-1][1] + ln / 4))
            p.mark(p.line(pts, .5) & (p.part == sid), -3)
        # Kapitell mit Schnecken
        cap = p.add(p.rect(x0, ay - 4, x1, ay) | p.rect(x0 + 1.5, ay, x1 - 1.5, ay + 2), MARBLE, base=5)
        for vx in (x0 + 2.5, x1 - 2.5):
            p.mark(p.circ(vx, ay - 1.5, 1.8) & ~p.circ(vx, ay - 1.5, 1) & (p.part == cap), -2)
            p.mark(p.circ(vx, ay - 1.5, .5) & (p.part == cap), 1)
        p.mark(p.rect(x0, ay - .5, x1, ay) & (p.part == cap), -2)
        # Sockel
        p.add(p.rect(x0 + 1, 84, x1 - 1, 87) | p.rect(x0, 87, x1, 90), MARBLE, base=4)
        # Runen-Tafel mitten auf der Säule
        ry = 62
        p.add(p.rect(x0 + 4, ry - 5, x1 - 4, ry + 5), MARBLE, base=3, grad=0)
        on = (f + (side > 0) * 2) % 4 < 2
        g = "#d8b0ff" if on else "#7a50b8"
        mx = (x0 + x1) / 2
        p.glow(p.poly([(mx, ry - 3.5), (mx + 2.2, ry), (mx, ry + 3.5), (mx - 2.2, ry)]) & ~p.poly([(mx, ry - 2.5), (mx + 1.4, ry), (mx, ry + 2.5), (mx - 1.4, ry)]), g, 230)
        p.glow(p.circ(mx, ry, .6), g, 230)
    # --- Bogen aus Keilsteinen mit Runen
    n = 13
    for i in range(n):
        a0, a1 = math.pi + i / n * math.pi, math.pi + (i + 1) / n * math.pi
        pts = [(cx + math.cos(a0) * R0, ay + math.sin(a0) * R0), (cx + math.cos(a0) * R1, ay + math.sin(a0) * R1),
               (cx + math.cos(a1) * R1, ay + math.sin(a1) * R1), (cx + math.cos(a1) * R0, ay + math.sin(a1) * R0)]
        vid = p.add(p.poly(pts), MARBLE, base=4 + (i % 2 == 0) - (hsh(16, i) < .25), tex=.06)
        am = (a0 + a1) / 2
        gx, gy = cx + math.cos(am) * (R0 + R1) / 2, ay + math.sin(am) * (R0 + R1) / 2
        lit = (i + f * 3) % n < 3
        kind = i % 4
        if kind == 0:
            gm = p.line([(gx, gy - 2), (gx, gy + 2)], .5) | p.line([(gx, gy - 2), (gx + 1.5, gy - .5)], .5)
        elif kind == 1:
            gm = p.circ(gx, gy, 1.4) & ~p.circ(gx, gy, .9)
        elif kind == 2:
            gm = p.line([(gx - 1.5, gy + 1.5), (gx, gy - 1.5), (gx + 1.5, gy + 1.5)], .5)
        else:
            gm = p.line([(gx - 1.5, gy), (gx + 1.5, gy)], .5) | p.line([(gx, gy - 1.5), (gx, gy + 1.5)], .5)
        p.glow(gm & (p.part == vid), "#e0c4ff" if lit else "#5a3a8a", 240 if lit else 210)
        if hsh(17, i) < .35:
            p.mark(p.line([(gx + 2, gy - 3), (gx + 3, gy)], .5) & (p.part == vid), -2)
    # Schlussstein mit Kristall
    kp = p.add(p.poly([(cx - 6, ay - R1 - 1), (cx + 6, ay - R1 - 1), (cx + 4, ay - R0 + 2), (cx - 4, ay - R0 + 2)]), MARBLE, base=5)
    crys = p.poly([(cx, ay - R1 + 1), (cx + 3, ay - R1 + 5), (cx, ay - R1 + 10), (cx - 3, ay - R1 + 5)])
    p.add(crys, ["#2a1048", "#4a2080", "#7a40c0", "#a878f0", "#d8c0ff"], base=3, grad=0)
    p.mark(crys & (p.X < cx), 1)
    p.dot(cx - 1, ay - R1 + 4, "#ffffff", s=.5)
    p.glow(p.circ(cx, ay - R1 + 5.5, 5), "#b080f0", 40 if f % 2 else 25)
    # --- Stufen (ausgetreten), Moos in den Fugen
    for k in range(3):
        x0, x1 = 30 + k * 6, 130 - k * 6
        y = 89 + k * 2.6
        stp = p.add(p.rect(x0, y, x1, y + 2.8) & ~p.ell(80, y - .5, 16 - k * 3, 1.2), MARBLE, base=4 - (k > 0), grad=0)
        for j in range(5):
            sx = x0 + 6 + hsh(18, k, j) * (x1 - x0 - 12)
            p.mark(p.rect(sx, y, sx + .5, y + 2.8) & (p.part == stp), -2)
        p.add(p.rect(x0, y + 2.4, x1, y + 2.9) & (p.X % 9 < 3), MOSS, base=3, grad=0, rim=False, vol=False)
    # --- Kohlebecken links und rechts (sanfte Flamme)
    for bx in (26, 134):
        by = 80
        for lx in (-3, 0, 3):
            p.add(p.line([(bx, by + 2), (bx + lx * 1.4, by + 10)], .5), IRON, base=3, grad=0, vol=False)
        p.add(p.ell(bx, by, 5, 2.6) & (p.Y > by - .5), IRON, base=3)
        p.add(p.rect(bx - 5.5, by - 1, bx + 5.5, by), IRON, base=4, grad=0)
        fl = [(bx - 3, by - 1), (bx - 2.5 + (f % 2) * .6, by - 4), (bx - .5, by - 6.5 - (f % 2)), (bx + .5, by - 9 + (f % 2)), (bx + 1.5, by - 5.5), (bx + 3, by - 1)]
        p.glow(p.poly(fl), "#c8501a", 220)
        p.glow(p.poly([(bx - 1.8, by - 1), (bx - .5, by - 4.5 - (f % 2) * .5), (bx + .5, by - 6), (bx + 1.8, by - 1)]), "#ffb040", 230)
        p.glow(p.ell(bx, by - 1.5, 1, 1.2), "#ffe8a0", 240)
        p.glow(p.circ(bx, by - 4, 8), "#ff9a40", 26)
    # --- Efeu mit feinen Blättern
    for k, pts in enumerate(([(cx - R1 + 2, ay - 14), (cx - R1 - 1, ay + 2), (cx - R1 + 3, ay + 18), (cx - R1, ay + 34)],
                             [(cx + R1 - 6, ay - 26), (cx + R1, ay - 10), (cx + R1 - 2, ay + 8)],
                             [(cx - 18, ay - R1 + 6), (cx - 22, ay - 30), (cx - 21, ay - 22)])):
        p.add(p.taper(pts, 1.1, .6, 30), MOSS[:4], base=2, grad=0, vol=False)
        for i in range(1, 12):
            x, y = bez(pts, i / 12)
            s_ = 1 if i % 2 else -1
            lp = p.add(p.poly([(x, y), (x + s_ * 2.2, y - 1.2), (x + s_ * 3, y + .3), (x + s_ * 1.6, y + 1.2)]), LEAF, base=4 - (i % 3 == 0), grad=0, vol=False)
            p.mark(p.line([(x, y), (x + s_ * 2.4, y)], .5) & (p.part == lp), -1)
    # --- schwebende Steine kreisen ums Tor
    for i in range(5):
        a = rot / 2 + i * math.tau / 5
        x, y = cx + math.cos(a) * 46, 58 + math.sin(a) * 9
        if math.sin(a) < -.2:
            continue                                         # hinter dem Tor verdeckt
        s_ = 1.6 + hsh(19, i) * 1.4
        p.add(p.poly([(x - s_, y), (x - s_ * .3, y - s_), (x + s_, y - s_ * .2), (x + s_ * .4, y + s_ * .8)]), MARBLE, base=4, grad=0)
        p.glow(p.circ(x, y + s_ + 1, .5), "#b080f0", 160)
    rubble(p, 0, 30, 98, seed=32, big=6, mound=False)
    rubble(p, 132, 160, 98, seed=33, big=6, mound=False)
    motes(p, 10, 15, f, ["#d0b0ff", "#a080e0"], box=(50, 20, 110, 86), a=(170, 90))
    return p.render()



DSCALE = ["#0c0818", "#18102c", "#241844", "#32225e", "#443078", "#584294", "#7058ae", "#8c74c6"]
DBELLY = ["#2a1a14", "#4a3020", "#704a2c", "#98683a", "#c08c4e", "#e0b26a", "#f4d494"]
DMEMB = ["#140a1c", "#24122e", "#361c44", "#4a285a", "#603672", "#784a8a"]
COIN = ["#3a1c06", "#7a4410", "#b87818", "#e8b028", "#ffd858", "#fff4b0"]


def spikes(p, pts, n, h0, h1, ramp, side=-1, t0=.05, t1=.95):
    """Rückenzacken entlang einer Kurve (nach außen = side)."""
    for i in range(n):
        k = t0 + (t1 - t0) * i / max(1, n - 1)
        x, y = bez(pts, k)
        x2, y2 = bez(pts, min(1, k + .02))
        dx, dy = x2 - x, y2 - y
        ln = math.hypot(dx, dy) or 1
        nx, ny = dy / ln * side, -dx / ln * side
        h = h0 + (h1 - h0) * i / max(1, n - 1)
        w = h * .45
        tip = (x + nx * h - dx / ln * h * .5, y + ny * h - dy / ln * h * .5)
        p.add(p.poly([(x - dx / ln * w, y - dy / ln * w), tip, (x + dx / ln * w, y + dy / ln * w)]), ramp, base=3, grad=0)


def drache(f):
    """Schlafender Drache (Runde 29): eingerollt auf dem Schatz, Kopf auf der Vorderpfote, angelegter
    Flügel mit Fingerknochen, Schuppen, Bauchplatten, Rückenzacken, Rauchkringel aus der Nase."""
    p = Pic(W, H, seed=16, vol=True, texk=.3, S=S)
    b = .6 if f else 0
    # --- Schatz-Hügel aus Münzen, Pokal, Truhe
    p.add(p.ell(86, 99, 78, 14), COIN, base=2, tex=.2, grad=0)
    for i in range(150):
        x = 10 + hsh(16, i) * 150
        y = 87 + hsh(16, i, 1) * 10 + abs(x - 86) * .06
        p.add(p.ell(x, y, 1.6, .9), COIN, base=3 + (i % 3 == 0), grad=0, vol=False)
        if i % 4 == 0:
            p.dot(x - .5, y - .5, "#fff4b0", s=.5)
    p.add(p.rect(134, 76, 152, 89), SHIPW, base=4)                                               # Truhe
    p.add(p.ell(143, 76.5, 9, 4.5) & (p.Y < 77), SHIPW, base=5)
    for k in range(3):
        p.mark(p.rect(134, 79 + k * 3.4, 152, 79.5 + k * 3.4), -2)
    p.add(p.rect(134, 80, 152, 81.5) | p.rect(141.5, 78, 144.5, 84), GILT, base=4, grad=0)
    p.glow(p.ell(143, 75.5, 7, 1.2) & (p.Y > 75.5), "#ffd860", 120)
    gob = p.poly([(118, 80), (124, 80), (122.5, 84), (121.5, 84), (121.5, 87), (123.5, 88), (118.5, 88), (120.5, 87), (120.5, 84), (119.5, 84)])
    p.add(gob, GILT, base=3)
    for (x, y, c) in ((30, 91, "#ff5a8a"), (104, 92, "#5ad8ff"), (64, 95, "#7aff9a"), (128, 91, "#c08aff")):
        p.add(p.poly([(x - 1.6, y), (x, y - 1.8), (x + 1.6, y), (x, y + 1.6)]), [c, c, c], base=1, grad=0)
        p.dot(x - .5, y - 1, "#ffffff", s=.5)
    # --- Schwanz, um den Schatz gelegt (hinter dem Körper beginnend)
    tail = [(120, 70), (154, 70), (152, 94), (96, 94)]
    tp = p.add(p.taper(tail, 13, 3, 70), DSCALE, base=4)
    scale_cells(p, tp, (90, 64, 160, 96), 2.6, 1.8, 5)
    spikes(p, tail, 9, 3.2, 1.4, HORN, side=-1, t0=.08, t1=.85)
    tip = bez(tail, 1)
    p.add(p.poly([(tip[0] + 1, tip[1] - 2.5), (tip[0] - 7, tip[1] - 1), (tip[0] + 1, tip[1] + 2.5)]), DSCALE, base=4, grad=0)
    # --- Hinterbein (angewinkelt)
    hl = p.add(p.ell(113, 72, 13, 12 - b * .3) | p.ell(108, 86, 8, 4), DSCALE, base=4)
    scale_cells(p, hl, (98, 58, 128, 92), 2.6, 1.8, 6)
    for k in range(3):
        p.add(p.poly([(101 + k * 3, 88), (99.5 + k * 3, 91), (102.5 + k * 3, 89)]), HORN, base=2, grad=0)
    # --- Körper
    body = p.ell(88, 66 - b * .5, 36, 20 + b * .5)
    bp = p.add(body, DSCALE, base=4, tex=.05)
    scale_cells(p, bp, (50, 44, 126, 88), 3.8, 2.6, 7)
    belly = body & (p.Y > 77 - b * .5) & (p.X < 104)
    bel = p.add(belly, DBELLY, base=3, sep=False)
    for k in range(14):
        x = 58 + k * 4.4
        p.mark(p.line([(x, 77), (x - 1.2, 88)], .5) & (p.part == bel), -2)
    # --- angelegter Flügel: Arm-Knochen oben, Haut in Falten
    wing = p.poly([(60, 58), (68, 42 - b), (76, 28 - b), (86, 33 - b), (100, 38 - b), (118, 44), (126, 56), (110, 60), (88, 62)])
    wp = p.add(wing, DMEMB, base=2, grad=.5)
    for k in range(5):                                                                            # Fingerknochen + Falten
        a = (76.5 - k * .3, 29 - b + k * .6)
        bx = (84 + k * 9.5, 61.5 - k * 1.2)
        p.add(p.line(curve([a, ((a[0] + bx[0]) / 2 + 2, (a[1] + bx[1]) / 2 - 2), bx], 16), .8), DSCALE, base=5, grad=0, vol=False)
        p.mark(p.taper([(a[0] + 2, a[1] + 1.5), ((a[0] + bx[0]) / 2 + 3.5, (a[1] + bx[1]) / 2), (bx[0] + 3, bx[1])], 2.2, 3, 16) & (p.part == wp), 1)
        p.mark(p.line(curve([(a[0] + 3.5, a[1] + 2.5), ((a[0] + bx[0]) / 2 + 6, (a[1] + bx[1]) / 2 + 1), (bx[0] + 6, bx[1])], 16), .5) & (p.part == wp), -1)
    arm = [(60, 58), (66, 42 - b), (76, 28 - b)]
    p.add(p.taper(arm, 3.6, 2.4, 24), DSCALE, base=5)
    p.add(p.poly([(76, 28 - b), (72, 23 - b), (78, 26.5 - b)]), HORN, base=3, grad=0)            # Daumenkralle
    p.add(p.taper([(76, 28 - b), (100, 37 - b), (125, 54)], 2.2, 1.2, 24), DSCALE, base=5, grad=0)
        # --- Hals (zum Kopf hinunter)
    neck = [(66, 62), (52, 52), (40, 60), (36, 72)]
    npid = p.add(p.taper(neck, 17, 12, 40), DSCALE, base=4)
    scale_cells(p, npid, (26, 40, 76, 84), 2.4, 1.7, 8)
    nb = p.add(p.taper([(64, 70), (54, 60), (45, 66), (41, 76)], 6, 5, 30) & (p.part == npid), DBELLY, base=3, sep=False)
    for k in range(8):
        x, y = bez([(64, 70), (54, 60), (45, 66), (41, 76)], k / 8)
        p.mark(p.line([(x, y - 3), (x + 1, y + 3)], .5) & (p.part == nb), -2)
        spikes(p, [(66, 50), (90, 44), (110, 48)], 5, 4, 3, HORN, side=-1, t0=.0, t1=.9)
    # --- Vorderpfote, Kopf liegt darauf
    pw = p.add(p.ell(40, 88, 12, 4) | p.ell(48, 84, 5, 5), DSCALE, base=4)
    scale_cells(p, pw, (28, 80, 54, 92), 2.2, 1.5, 9)
    for k in range(4):
        x = 30 + k * 3.4
        p.add(p.poly([(x, 89), (x - 2.2, 91.6), (x + 1, 90.6)]), HORN, base=3, grad=0)
    # Kopf: lange Schnauze, Kiefer, Brauenwulst, Hörner nach hinten
    hy = 76 + b * .3
    head = p.poly([(6, hy + 1), (8, hy - 4), (19, hy - 6.5), (32, hy - 10), (44, hy - 9), (48, hy - 2), (46, hy + 6), (32, hy + 7.5), (17, hy + 7), (7, hy + 5.5)])
    hp = p.add(head, DSCALE, base=5)
    scale_cells(p, hp, (8, hy - 9, 46, hy + 7), 2, 1.4, 10)
    jaw = p.poly([(10, hy + 3), (32, hy + 4), (44, hy + 5), (32, hy + 6.5), (18, hy + 6.5), (10, hy + 5)])
    p.add(jaw, DBELLY, base=2, grad=0, sep=False)
    p.glow(p.line([(10, hy + 3), (22, hy + 3.4), (34, hy + 3.2)], .5), "#06040a")
    for k in range(5):                                                                            # Zähnchen
        x = 13 + k * 4
        p.glow(p.poly([(x, hy + 3.2), (x + .7, hy + 4.6), (x + 1.4, hy + 3.2)]), "#e8dcc4")
    p.dot(10.5, hy - 1.5, "#06040a", s=.5)                                                       # Nasenloch
    p.dot(11, hy - 1.5, "#06040a", s=.5)
    p.glow(p.circ(10.5, hy - 1, 1.2), "#ff7a2a", 90 if f else 60)                                 # Glut in der Nase
    brow = p.poly([(28, hy - 7), (36, hy - 10), (42, hy - 8), (36, hy - 6)])
    p.add(brow, DSCALE, base=6, grad=0)
    p.glow(p.line(curve([(29, hy - 4), (32.5, hy - 3), (36, hy - 4.5)], 10), .5), "#06040a")      # Auge zu
    p.glow(p.line([(30, hy - 3.6), (35, hy - 4)], .5), "#3a2a5e", 200)
    for (base_, tipx, tipy, t) in (((40, hy - 8), 66, hy - 20, 3.4), ((43, hy - 5), 62, hy - 12, 2.6)):
        p.add(p.taper([base_, ((base_[0] + tipx) / 2, (base_[1] + tipy) / 2 - 3), (tipx, tipy)], t, .6, 24), HORN, base=3)
        for r in range(4):
            x, y = bez([base_, ((base_[0] + tipx) / 2, (base_[1] + tipy) / 2 - 3), (tipx, tipy)], .15 + r * .18)
            p.mark(p.circ(x, y, t * .5 * (1 - r * .15)) & ~p.circ(x - .5, y - .5, t * .5 * (1 - r * .15) - .4), -1)
    for k in range(4):                                                                            # Kiefer-Stacheln
        x = 30 + k * 4
        p.add(p.poly([(x, hy + 5.5), (x + 3, hy + 9 + k * .4), (x + 2.5, hy + 5.5)]), DSCALE, base=4, grad=0)
    # Rauch-Kringel (langsam)
    for k in range(3):
        y = hy - 6 - k * 6 - (f * 2)
        x = 6 - k * 1.5 + (k % 2) * 2
        r = 2 + k * .8
        p.glow(p.circ(x, y, r) & ~p.circ(x + .4, y + .4, r - .7), "#6a6070", 110 - k * 25)
    return p.render()


WONDERS = [  # id, Funktion, Bilder
    ("skelett", skelett, 2), ("wurzel", wurzel, 2), ("schiff", schiff, 2), ("golem", golem, 2),
    ("tor", tor, 4), ("drache", drache, 2), ("pilzwald", pilzwald, 2), ("wal", wal, 2),
    ("stadt", stadt, 2), ("uhrwerk", uhrwerk, 8), ("stern", stern, 2), ("schildkroete", schildkroete, 2),
    ("waechter", waechter, 2),
]


def add_wonders(sheets, res_map=None):
    frames, anims = [], {}
    for i, (wid, fn, n) in enumerate(WONDERS):
        imgs = [fn(k) for k in range(n)]
        anims["wonder_" + wid] = (list(range(len(frames), len(frames) + n)), 0)
        frames += imgs
        anims["wonder_" + wid + "_gold"] = (list(range(len(frames), len(frames) + n)), 0)
        frames += [gold(im, sparkle_seed=900 + i * 10 + k) for k, im in enumerate(imgs)]
    # mehrere Reihen (sonst wird das Bild über 16000 px breit)
    sheets["wonder"] = grid_sheet(frames, W, H, anims, cols=8, res=S)
    if res_map is not None:
        res_map["wonder"] = S


def grid_sheet(frames, fw, fh, anims, cols, res=1):
    rows = (len(frames) + cols - 1) // cols
    img = Image.new("RGBA", (fw * res * cols, fh * res * rows), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        img.paste(fr, ((i % cols) * fw * res, (i // cols) * fh * res))
    return (img, fw, fh, {k: {"frames": list(f), "fps": fps} for k, (f, fps) in anims.items()})


# ================================================================== Expeditions-Ziele (16x16, Sheet expedition2)
RUST = ["#1e0e08", "#3e1c10", "#6a3418", "#94502a", "#b8703a", "#d89a5a"]
STEEL = ["#16141c", "#2c2a36", "#45424f", "#615e6c", "#827f8c", "#a8a6b0"]
PEARL = ["#6a5a74", "#a494aa", "#d6cade", "#f2ecf6", "#ffffff"]
CLAM = ["#2a1a2a", "#4e3448", "#7a566a", "#a88090", "#d0aab4", "#f0d4d8"]
SEA = ["#0a1e2e", "#123850", "#1e5a78", "#2e84a0", "#4ab4c8", "#8ae4ec"]
KELP = ["#0e2418", "#1a3e26", "#2a6034", "#3e8444", "#5eaa58", "#8ad07a"]


def goal_grotte(v):
    p = Pic(16, 16, seed=300 + v)
    if v == 0:      # offene Muschel mit Perle
        p.add(p.ell(8, 12, 6.5, 3.4) & (p.Y > 11), CLAM, base=3)
        p.add(p.poly([(2, 11), (5, 4), (11, 3), (14, 9), (13, 11)]), CLAM, base=3)
        for k in range(4):
            p.mark(p.line([(8, 11), (4 + k * 3, 4.5 + abs(k - 1.5))], 1), -1)
        p.add(p.circ(8.5, 11, 2.2), PEARL, base=3, grad=0)
        p.dot(7, 10, "#ffffff")
    elif v == 1:    # Koralle
        p.add(p.ell(8, 15, 6, 2), ROCK, base=2, grad=0)
        br = [[(8, 15), (8, 9), (6, 5)], [(8, 11), (11, 8), (12, 3)], [(8, 12), (4, 9), (3, 5)], [(11, 8), (14, 6)], [(6, 7), (8, 3)]]
        for b in br:
            p.add(p.line(b, 2.2), CORAL, base=3, grad=0)
        for (x, y) in ((6, 5), (12, 3), (3, 5), (14, 6), (8, 3)):
            p.dot(x, y - 1, "#ffd8d0")
    elif v == 2:    # stilles Wasser mit Tang
        p.add(p.ell(8, 12, 7, 3.6), SEA, base=3, grad=0)
        p.mark(p.line([(4, 11), (7, 11)], 1) | p.line([(9, 13), (12, 13)], 1), 2)
        for (x, h) in ((4, 9), (11, 11), (13, 7)):
            p.add(p.taper([(x, 13), (x + 1.5, 13 - h * .5), (x - .5, 13 - h)], 1.8, 1, 10), KELP, base=3, grad=0)
        p.glow(p.circ(8, 4, 1.2) & ~p.circ(8, 4, .4), "#a8e4ff", 220)
        p.dot(6, 7, "#a8e4ff", 180)
    else:           # Seestern auf Stein, Perle daneben
        p.add(p.ell(8, 13, 7, 3), SEA, base=2, grad=0)
        from math import cos, sin, pi
        pts = [(7 + cos(-pi / 2 + i * pi / 5) * (5 if i % 2 == 0 else 2.2), 9 + sin(-pi / 2 + i * pi / 5) * (5 if i % 2 == 0 else 2.2)) for i in range(10)]
        p.add(p.poly(pts), ["#3a1008", "#7a2a10", "#b84a1a", "#e87a2a", "#ffb060", "#ffe0a0"], base=3, grad=.2)
        p.add(p.circ(13, 12, 1.8), PEARL, base=3, grad=0)
        p.dot(12, 11, "#ffffff")
    return p.render()


def goal_bohrturm(v):
    p = Pic(16, 16, seed=320 + v)
    if v == 0:      # rostiges Gerüst
        p.add(p.rect(2, 1, 4, 16) | p.rect(12, 1, 14, 16), RUST, base=3, grad=0)
        p.add(p.line([(4, 2), (12, 8), (4, 14)], 1.2) | p.line([(12, 2), (4, 8), (12, 14)], 1.2), RUST, base=2, grad=0)
        p.add(p.rect(2, 1, 14, 3), STEEL, base=3, grad=0)
        for (x, y) in ((3, 6), (13, 6), (3, 11), (13, 11)):
            p.dot(x, y, "#d89a5a")
    elif v == 1:    # halbes Zahnrad im Schutt
        p.add(gear_mask(p, 8, 8.5, 3.6, 7, .2), RUST, base=3)
        p.mark(p.circ(8, 8.5, 2.2) & ~p.circ(8, 8.5, 1.2), -1)
        p.cut(p.circ(8, 8.5, 1))
        p.add(p.ell(8, 16, 8, 2.6), ROCK, base=2, tex=.3, grad=0)
    elif v == 2:    # Bohrkopf
        p.add(p.rect(6, 0, 10, 5), STEEL, base=3, grad=0)
        p.add(p.poly([(3, 5), (13, 5), (8, 15)]), STEEL, base=3)
        for k in range(3):
            p.mark(p.line([(4 + k * 1.6, 6 + k * 3), (12 - k * 1.6, 8 + k * 3)], 1), -2)
        p.add(p.rect(5, 4, 11, 6), RUST, base=4, grad=0)
    else:           # Kiste mit Zahnrädern und Leuchtkristall
        p.add(p.rect(2, 7, 14, 15), WOOD, base=3)
        p.mark(p.rect(2, 10, 14, 11), -2)
        p.add(p.circ(5.5, 6, 2.2), BRASS, base=4, grad=0)
        p.cut(p.circ(5.5, 6, .7))
        p.add(p.poly([(8, 7), (10, 1), (12, 3), (13, 7)]), ICE, base=3, grad=0)
        p.glow(p.rect(10, 3, 11, 6), "#e8fbff")
    return p.render()


def add_goals(sheets):
    from sprites_round1 import append
    fr = [goal_grotte(v) for v in range(4)] + [goal_bohrturm(v) for v in range(4)]
    append(sheets, "expedition2", fr, {"goal_grotte": ([0, 1, 2, 3], 0), "goal_bohrturm": ([4, 5, 6, 7], 0)})
