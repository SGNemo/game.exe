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
S = 1   # Runde 30 (Wunsch der Person): wieder klare Pixel wie das restliche Spiel; 2 = doppelt feine Pixel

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


MSTEM = ["#241c1e", "#3e3234", "#5e4e4a", "#82706a", "#a69284", "#c8b49e", "#e4d4ba"]
MGILL = ["#140c12", "#22161e", "#32222c", "#46323c", "#5c444e"]
BARK2 = ["#120c08", "#22160e", "#342216", "#48301e", "#5e4028", "#765234"]


def big_shroom(p, x, y, w, t, cap, glowc, lean, f, seed, warts=True, ground=96):
    """Großer Pilz: Knolle mit Scheide, faseriger Stiel mit hängendem Ring, Lamellen von unten, Hut mit Streifen."""
    pts = [(x + lean, ground - 2), (x + lean * .2 + t * .5, (ground + y) / 2 + 4), (x, y + 4)]
    stem = p.taper(pts, t * 1.5 + 2, t * .85, 40) | p.taper([pts[0], (pts[0][0], ground - 8)], t * 1.9 + 2, t * 1.4, 10)
    sp = p.add(stem, MSTEM, base=3, grad=.3)
    for k in range(5):                                                                     # Fasern
        o = (k - 2) * t * .2
        p.mark(p.line(curve([(pts[0][0] + o, ground - 3), (pts[1][0] + o * .9, pts[1][1]), (pts[2][0] + o * .8, y + 6)], 30), .5) & (p.part == sp), -1 if k % 2 else 1)
    for k in range(6):                                                                     # Schuppen-Bänder
        yy = y + 14 + k * (ground - y - 18) / 6
        xx = bez(pts, 1 - (yy - y) / (ground - y))[0]
        p.mark(p.ell(xx - t * .2, yy, t * .25, .5) & (p.part == sp), -1)
    p.glow(stem & (p.Y < y + 14) & (p.Y > y + 3), glowc, 50)
    # Knolle mit zerrissener Scheide
    bx = x + lean
    p.add(p.ell(bx, ground - 2, t * .9 + 2.5, 4), MSTEM, base=3)
    for k in range(5):
        sx = bx - t * .9 - 2 + k * (t * 1.8 + 4) / 4
        p.add(p.poly([(sx - 1.4, ground - 1), (sx, ground - 5 - hsh(seed, k) * 2), (sx + 1.4, ground - 1)]), MSTEM, base=2, grad=0)
    # Lamellen-Unterseite (man schaut leicht von unten)
    under = p.ell(x, y + 1, w - .5, w * .17) & (p.Y > y)
    up_ = p.add(under, MGILL, base=2, grad=0, rim=False, vol=False)
    for k in range(int(w * 2.2)):
        gx = x - w + .5 + k * (2 * w - 1) / (w * 2.2)
        p.mark(p.line([(x + (gx - x) * .15, y + w * .16), (gx, y + 1)], .5) & (p.part == up_), -1 if k % 2 else 1)
    p.glow(p.ell(x, y + w * .1, w * .7, w * .07 + .5) & under, glowc, 110 if f else 80)
    # hängender Ring (Manschette)
    ry = y + w * .17 + 3
    ring = p.ell(x, ry, t * .75 + 1.5, 1.6) | p.poly([(x - t * .75 - 1.5, ry), (x + t * .75 + 1.5, ry), (x + t * .6 + 1, ry + 3.4), (x - t * .6 - 1, ry + 3.4)])
    rp = p.add(ring, STEM, base=3, grad=.3)
    for k in range(5):
        p.mark(p.line([(x - t * .5 + k * t * .25, ry + .5), (x - t * .55 + k * t * .27, ry + 3.2)], .5) & (p.part == rp), -1)
    # Hut: Kuppel, Rand leicht eingerollt, Streifen zur Mitte, Warzen
    hat = (p.ell(x, y + 1, w, w * .62) & (p.Y <= y + 1.5)) | (p.ell(x, y + 1, w + .6, 1.6) & (p.Y > y + 1))
    hp = p.add(hat, cap, base=3, grad=.25)
    for k in range(int(w * 1.4)):                                                          # feine Streifen
        a = math.pi + (k + .5) / (w * 1.4) * math.pi
        x0, y0 = x + math.cos(a) * w * .55, y + 1 + math.sin(a) * w * .3
        x1, y1 = x + math.cos(a) * w, y + 1 + math.sin(a) * w * .62
        p.mark(p.line([(x0, y0), (x1, y1)], .5) & (p.part == hp), -1 if k % 2 else 0)
    p.mark(p.ell(x, y + 1, w, 2.2, hole=.35) & (p.part == hp), -1)                          # Rand dunkler
    p.mark(p.ell(x - w * .25, y - w * .32, w * .38, w * .16) & (p.part == hp), 1)
    p.mark(p.ell(x - w * .3, y - w * .36, w * .16, w * .07) & (p.part == hp), 1)            # Glanz
    if warts:
        for j in range(int(w * .45)):
            a = math.pi + .2 + hsh(seed, j) * (math.pi - .4)
            rr = .15 + hsh(seed, j, 1) * .7
            wx, wy = x + math.cos(a) * w * rr, y + 1 + math.sin(a) * w * .62 * rr
            r = (1.9 - rr) * (.7 + hsh(seed, j, 2) * .6) * w / 20
            if r < .45:
                continue
            p.add(p.ell(wx, wy, r * 1.2, r * .8) & hat, ["#6e625c", "#9c8e84", "#c4b6a6", "#e2d6c4"], base=2, grad=0, vol=False)
            p.dot(wx - r * .4, wy - r * .4, "#fff4e0", 160, s=.5)
    return hp


def pilzwald(f):
    """Riesen-Pilzwald (Runde 29): echte Riesenpilze mit Knolle, Ring, Lamellen und Warzen, Büschel
    dünner Glöckchen-Pilze, umgestürzter Stamm mit Baumpilzen, Moospolster, Sporen."""
    p = Pic(W, H, seed=17, vol=True, texk=.3, S=S)
    TEAL = ["#08201e", "#0e3634", "#16504a", "#227066", "#36928a", "#5ab4a8", "#8ad4c8"]
    PINK = ["#200a1c", "#3a1232", "#5a1e4c", "#7e2e6a", "#a2448a", "#c264a8", "#de90c8"]
    AMBER = ["#200e04", "#3c1c08", "#5e2e0e", "#844616", "#ac6222", "#d08636", "#eeae58"]
    # hinten: umgestürzter Stamm mit Baumpilzen
    log = p.taper([(52, 90), (90, 86), (126, 90)], 9, 8, 40)
    lp = p.add(log, BARK2, base=3, tex=.1)
    for k in range(6):
        p.mark(p.line(curve([(52, 86.5 + k * 1.5), (90, 82.5 + k * 1.5), (126, 86.5 + k * 1.4)], 40), .5) & (p.part == lp), -1 if k % 2 else 1)
    p.add(p.taper([(54, 86), (90, 82), (124, 86)], 3, 2, 30) & (p.part == lp), MOSS, base=3, grad=0, sep=False)
    p.add(p.ell(126, 90, 2.6, 4.4), ["#3a2414", "#5e3c22", "#86603a", "#a88458", "#c4a478"], base=2, grad=0)
    for k in range(3):
        p.mark(p.ell(126, 90, 2.2 - k * .7, 4 - k * 1.2, hole=.7), -1)
    for i, (bx, by, bw) in enumerate(((62, 86, 4), (76, 85, 5), (84, 86.5, 3.5), (110, 86, 4.5))):
        br = p.add(p.ell(bx, by, bw, bw * .45) & (p.Y < by + .5), AMBER, base=3, grad=.2)
        for k in range(2):
            p.mark(p.ell(bx, by + .5, bw * (.55 + k * .25), bw * .45 * (.55 + k * .25), hole=.85) & (p.part == br), -1)
        p.glow(p.ell(bx, by + .6, bw * .8, .5), "#ffd090", 120)
    # große Pilze
    big_shroom(p, 134, 46, 16, 5.5, AMBER, "#ffe0a0", 3, f, 51)
    big_shroom(p, 34, 34, 21, 7, PINK, "#ffd8f0", -4, f, 52)
    big_shroom(p, 90, 20, 27, 9, TEAL, "#d8fff4", 3, f, 53)
    # Büschel dünner Glöckchen-Pilze
    for k in range(6):
        x = 50 + k * 3.4 + hsh(54, k) * 1.5
        hh = 18 + hsh(54, k, 1) * 16
        top = 94 - hh
        lean = (k - 2.5) * 1.6
        p.add(p.taper([(x, 95), (x + lean * .3, 95 - hh * .5), (x + lean, top + 2)], 1.4, 1, 20), MSTEM, base=4, grad=0)
        bell = p.ell(x + lean, top + 2.2, 2.6, 3.2) & (p.Y < top + 2.6)
        p.add(bell, ["#1a0e34", "#2c1a5a", "#462c86", "#6a46b4", "#9474dc", "#c4b0ff"], base=3, grad=.2)
        p.mark(p.line([(x + lean, top - .6), (x + lean, top + 2.4)], .5), -1)
        p.glow(p.ell(x + lean, top + 2.6, 2.2, .5), "#eadcff", 170 if (k + f) % 2 else 110)
    # Boden: Moospolster, kleine Pilze, Geröll
    rubble(p, 0, 160, 99, seed=34, big=5, mound=False)
    for i in range(18):
        x = 2 + i * 9 + hsh(34, i) * 6
        mp = p.add(p.ell(x, 95.5, 4.5, 2) & (p.Y < 96.5), MOSS, base=3, grad=0)
        for j in range(5):
            p.dot(x - 3 + j * 1.5, 94.2 + (j % 2) * .5, "#8ad070" if j % 2 else "#4e8a4c", 220, s=.5)
    for i in range(12):
        x = 8 + i * 13 + hsh(35, i) * 6
        c = [TEAL, PINK, AMBER][i % 3]
        p.add(p.rect(x, 91.5, x + .5, 95), MSTEM, base=4, grad=0, vol=False)
        p.add(p.ell(x + .25, 91.5, 1.8, 1.3) & (p.Y <= 92), c, base=4, grad=0, vol=False)
        if (i + f) % 3 == 0:
            p.glow(p.ell(x + .25, 92, 1.2, .4), ["#d8fff4", "#ffd8f0", "#ffe0a0"][i % 3], 200)
    motes(p, 30, 17, f, ["#ffd0f0", "#a0fff0", "#ffe0a0", "#eadcff"], a=(200, 100))
    return p.render()


DRESS = ["#18141e", "#2a2532", "#3e3848", "#544d60", "#6c6478", "#867e92", "#a29aac"]
BEARD = ["#1e1812", "#3a3024", "#5a4a38", "#7c6a52", "#a08c6e", "#c4b090"]


def dwarf_statue(p, x, base, f, mirror=1):
    """Steinerner Zwergenwächter: Helm mit Nasenschutz, langer geflochtener Bart, Hände auf dem Hammer."""
    s = mirror
    p.add(p.rect(x - 7, base - 4, x + 7, base) | p.rect(x - 8, base - 1.5, x + 8, base), DRESS, base=4)     # Sockel
    p.mark(p.rect(x - 7, base - 3, x + 7, base - 2.5), -2)
    robe = p.poly([(x - 8, base - 27), (x + 8, base - 27), (x + 8.5, base - 23), (x + 7, base - 4), (x - 7, base - 4), (x - 8.5, base - 23)])
    rp = p.add(robe, DRESS, base=4)
    for k in range(4):
        p.mark(p.line([(x - 4 + k * 2.6, base - 18), (x - 5 + k * 3.3, base - 4.5)], .5) & (p.part == rp), -1)
    p.add(p.rect(x - 6, base - 15, x + 6, base - 13), GILT, base=2, grad=0)                                 # Gürtel
    p.add(p.rect(x - 1.4, base - 15.4, x + 1.4, base - 12.6), GILT, base=4, grad=0)
    # Hammer vor dem Körper (Kopf unten)
    p.add(p.rect(x - .7, base - 22, x + .7, base - 6), SHIPW, base=4, grad=0)
    p.add(p.rect(x - 4, base - 7, x + 4, base - 3.5), DRESS, base=5)
    p.mark(p.rect(x - 4, base - 5.5, x + 4, base - 5), -2)
    # Kopf, Helm, Bart
    p.add(p.ell(x, base - 30, 4.8, 4.4), DRESS, base=5)
    p.add(p.rect(x - 3.4, base - 31, x + 3.4, base - 28.6), DRESS, base=1, grad=0, rim=False)          # Augenschatten
    helm = p.ell(x, base - 31.5, 5.6, 4.6) & (p.Y < base - 31)
    p.add(helm, DRESS, base=6)
    p.add(p.rect(x - .6, base - 31, x + .6, base - 27.5), DRESS, base=6, grad=0)                             # Nasenschutz
    for hx_ in (-1, 1):                                                                                       # Hörnchen
        p.add(p.taper([(x + hx_ * 4.6, base - 32.5), (x + hx_ * 7, base - 35), (x + hx_ * 6.6, base - 38)], 1.8, .6, 12), HORN, base=3)
    p.glow(p.ell(x - 1.8, base - 29.6, .7, .4) | p.ell(x + 1.8, base - 29.6, .7, .4), "#ffb050", 150)       # glimmende Augen
    beard = p.poly([(x - 5.2, base - 29), (x - 2, base - 28), (x + 2, base - 28), (x + 5.2, base - 29), (x + 5.4, base - 23), (x + 2.6, base - 16), (x, base - 12.5), (x - 2.6, base - 16), (x - 5.4, base - 23)])
    bp = p.add(beard, DRESS, base=5)
    for k in range(5):
        bx = x - 4 + k * 2
        p.mark(p.line([(bx, base - 28), (bx + (x - bx) * .4, base - 17)], .5) & (p.part == bp), -1 if k % 2 else 1)
    p.add(p.ell(x, base - 11.5, 2.4, 1.5), DRESS, base=5, grad=0)                                         # Hände am Stiel
    p.add(p.ell(x, base - 9.2, 2.4, 1.5), DRESS, base=5, grad=0)
    for k in range(3):                                                                                        # Bart-Ringe
        p.add(p.rect(x - 1.4 + k * .0, base - 20 + k * 2, x + 1.4, base - 19.4 + k * 2), GILT, base=3, grad=0, vol=False)


def stadt(f):
    """Versunkene Zwergenstadt (Runde 29): in den Fels gehauen. Großes Stufentor mit zwei steinernen
    Wächtern, Runen-Sturz, Wohnhöhlen auf zwei Terrassen mit Balkonen und Laternen, Wasserrad am
    Wasserfall, Lore auf Schienen, Rauch aus Schloten."""
    p = Pic(W, H, seed=19, vol=True, texk=.3, S=S)
    cliff = p.poly([(0, 96), (0, 28), (12, 12), (40, 4), (70, -2), (100, 0), (128, 6), (150, 18), (160, 30), (160, 96)])
    cp = p.add(cliff, ROCK, base=1, tex=.1, grad=0, vol=False)
    for k in range(7):
        p.mark(p.line(curve([(0, 20 + k * 12), (60, 16 + k * 12 + (k % 2) * 3), (160, 22 + k * 12)], 30), .5) & (p.part == cp), -1)
    # --- Tor-Fassade (behauener Stein)
    fac = p.poly([(52, 96), (52, 26), (60, 18), (100, 18), (108, 26), (108, 96)])
    fp = p.add(fac, DRESS, base=3, tex=.05)
    for yy in range(22, 96, 5):                                                                   # Quaderlagen
        p.mark(p.rect(52, yy, 108, yy + .5) & (p.part == fp), -1)
        off = 3 if (yy // 5) % 2 else 0
        for xx in range(54 + off, 108, 7):
            p.mark(p.rect(xx, yy, xx + .5, yy + 5) & (p.part == fp), -1)
    # Wappen: Hammer auf Amboss im Sechseck
    hexm = p.poly([(80 + math.cos(a) * 9, 30 + math.sin(a) * 8) for a in [i * math.pi / 3 + math.pi / 6 for i in range(6)]])
    p.add(hexm, DRESS, base=5)
    anvil = p.poly([(72, 31), (86, 31), (87, 32.5), (83, 33.5), (82, 36), (85, 38), (75, 38), (78, 36), (77, 33.5), (74, 33), (71, 32.2)])
    p.add(anvil, GILT, base=3, grad=0)
    p.add(p.poly([(76, 23), (79, 22), (87, 29.5), (86, 30.5)]), GILT, base=2, grad=0)                # Stiel schräg
    p.add(p.poly([(73.5, 24.5), (77, 21), (80, 24), (76.5, 27.5)]), GILT, base=4, grad=0)            # Hammerkopf
    # Runen-Sturz
    p.add(p.rect(64, 42, 96, 48), DRESS, base=5)
    for k in range(7):
        rx = 66.5 + k * 4.2
        on = (k + f * 2) % 7 < 3
        g = "#ffc070" if on else "#7a4a20"
        gm = [p.line([(rx, 43.5), (rx, 46.5)], .5) | p.line([(rx, 43.5), (rx + 1.5, 45)], .5),
              p.line([(rx - 1, 46.5), (rx, 43.5), (rx + 1, 46.5)], .5),
              p.circ(rx, 45, 1.2) & ~p.circ(rx, 45, .7)][k % 3]
        p.glow(gm, g, 230)
    # Stufentor (dunkel, warmes Schmiedelicht innen)
    door = p.rect(70, 56, 90, 92) | p.rect(72, 52, 88, 56) | p.rect(74, 49, 86, 52)
    p.add(door, ["#040206", "#0a0608", "#140c0e"], base=1, grad=0, rim=False)
    for k in range(3):
        p.glow(door & (p.Y > 92 - 12 - k * 8) & p.ell(80, 92, 10 - k * 2, 20 - k * 4), ["#3a1a08", "#6a3010", "#a85018"][k], 160)
    for k in range(3):                                                                            # Stufen-Rahmen
        fr = (p.rect(69 - k, 56 - k * 0, 91 + k, 92) | p.rect(71 - k, 52 - k, 89 + k, 56) | p.rect(73 - k, 49 - k, 87 + k, 52)) & ~door
        if k == 0:
            p.add(fr & ~(p.rect(70, 56, 90, 92) | p.rect(72, 52, 88, 56) | p.rect(74, 49, 86, 52)), DRESS, base=5, grad=0)
    # Treppe vor dem Tor
    for i in range(4):
        p.add(p.rect(64 - i * 3, 92 + i * 1.2, 96 + i * 3, 93.2 + i * 1.2), DRESS, base=4 - (i % 2), grad=0)
    # Wächter-Statuen
    dwarf_statue(p, 60, 92, f)
    dwarf_statue(p, 100, 92, f)
    # Feuerschalen neben dem Tor
    for x in (66.5, 93.5):
        p.add(p.ell(x, 74, 2.4, 1.2) & (p.Y > 73.6), IRON, base=3, grad=0)
        p.glow(p.poly([(x - 1.6, 74), (x - .4, 70.5 - (f % 2) * .6), (x + .4, 71.5), (x + 1.6, 74)]), "#ffb050", 230)
        p.glow(p.circ(x, 72, 5), "#ff9a40", 26)
    # --- Wohnhöhlen auf Terrassen (links und rechts)
    def dwelling(x, y, w, h, lit, door_=True):
        p.add(p.rect(x - 1, y - 1, x + w + 1, y + h), DRESS, base=4, grad=0)                          # Rahmen
        p.add(p.rect(x, y, x + w, y + h), DRESS, base=2, grad=.2)
        p.add(p.rect(x - 1.5, y - 2.4, x + w + 1.5, y - 1), DRESS, base=5, grad=0)                   # Sturz
        if door_:
            dx = x + 1.5
            p.add(p.rect(dx, y + h - 6, dx + 3.4, y + h) | p.ell(dx + 1.7, y + h - 6, 1.7, 1.2), SHIPW, base=3, grad=0)
            p.dot(dx + 2.6, y + h - 3, "#e0b448", s=.5)
        for i, wx in enumerate([x + w - 4.5] + ([x + w - 9] if w > 12 else [])):
            on = i in lit and not (f and i == 0 and len(lit) > 1)
            win = p.rect(wx, y + 2, wx + 3, y + 5)
            p.glow(win, WARM if on else "#120c10")
            p.glow(p.line([(wx + 1.5, y + 2), (wx + 1.5, y + 5)], .5), "#3a2410" if on else "#06040a")
            if on:
                p.glow(p.rect(wx - .5, y + 5, wx + 3.5, y + 5.5), "#ffd890", 120)
    def ledge(x0, x1, y):
        p.add(p.rect(x0, y, x1, y + 2.4), DRESS, base=4, grad=0)
        for xx in range(int(x0) + 1, int(x1), 3):
            p.add(p.rect(xx, y - 3, xx + .5, y), DRESS, base=5, grad=0, vol=False)
        p.add(p.rect(x0, y - 3.4, x1, y - 2.8), DRESS, base=5, grad=0, vol=False)
    # links
    dwelling(6, 22, 16, 10, (0,))
    dwelling(28, 24, 12, 8, ())
    ledge(2, 46, 32)
    dwelling(4, 46, 18, 12, (0, 1))
    dwelling(28, 48, 14, 10, (0,))
    ledge(0, 48, 58)
    for i in range(7):                                                                            # Treppe hinauf
        p.add(p.rect(44 - i * .2, 88 - i * 4.2, 50 - i * .2, 89.5 - i * 4.2), DRESS, base=4, grad=0)
    # rechts
    dwelling(114, 26, 14, 9, (0,))
    dwelling(132, 30, 12, 8, (0,))
    ledge(112, 150, 35)
    dwelling(114, 50, 16, 12, (1,))
    ledge(110, 140, 62)
    # Laternen an Ketten
    for (lx, ly) in ((24, 34), (40, 60), (128, 37), (124, 64)):
        p.glow(p.line([(lx, ly), (lx, ly + 3)], .5), "#2a2230")
        p.add(p.rect(lx - 1.2, ly + 3, lx + 1.2, ly + 6), GILT, base=3, grad=0)
        p.glow(p.rect(lx - .7, ly + 3.5, lx + .7, ly + 5.5), "#ffd890")
        p.glow(p.circ(lx, ly + 4.5, 4), "#ffb050", 22)
    # Schlote mit Rauch
    for (sx, sy) in ((18, 14), (136, 22)):
        p.add(p.rect(sx, sy, sx + 3, sy + 8), DRESS, base=4, grad=0)
        for k in range(3):
            p.glow(p.ell(sx + 1.5 + k * 1.2 + f * .6, sy - 2 - k * 5 - f * 1.5, 1.8 + k * .6, 1.4 + k * .5), "#8a8094", 130 - k * 35)
    # --- Wasserfall rechts mit Wasserrad
    for k in range(40):
        y = 24 + k * 1.8
        if y > 94:
            break
        p.glow(p.rect(155, y, 158.5, y + 1.8), "#7ac8f0" if (k + f) % 3 else "#c4f0ff", 210)
    wx, wy, wr = 146, 80, 9
    p.add(p.circ(wx, wy, wr) & ~p.circ(wx, wy, wr - 1.4), SHIPW, base=4, grad=0)
    rot = f * math.pi / 8
    for k in range(8):
        a = rot + k * math.pi / 4
        p.add(p.line([(wx, wy), (wx + math.cos(a) * (wr - 1), wy + math.sin(a) * (wr - 1))], .8), SHIPW, base=3, grad=0, vol=False)
        bx, by = wx + math.cos(a) * wr, wy + math.sin(a) * wr
        p.add(p.poly([(bx - math.sin(a) * 1.6, by + math.cos(a) * 1.6), (bx + math.cos(a) * 2.2, by + math.sin(a) * 2.2), (bx + math.sin(a) * 1.6, by - math.cos(a) * 1.6)]), SHIPW, base=4, grad=0)
    p.add(p.circ(wx, wy, 1.8), IRON, base=3, grad=0)
    p.glow(p.ell(152, 92, 6, 1.4), "#c4f0ff", 120)
    # --- Schienen und Lore mit Erz
    p.add(p.rect(0, 93.5, 160, 94.3), IRON, base=4, grad=0, vol=False)
    for xx in range(2, 160, 5):
        p.add(p.rect(xx, 94.3, xx + 2.5, 95.5), SHIPW, base=3, grad=0, vol=False)
    p.add(p.poly([(20, 85), (36, 85), (34, 92), (22, 92)]), IRON, base=3)
    p.mark(p.rect(21, 87, 35, 87.5), -1)
    for (ox, oy, c) in ((24, 84, "#5ad8ff"), (28, 83, "#ffd858"), (31.5, 84, "#ff7aa0"), (26, 85.2, "#c08aff")):
        p.add(p.poly([(ox - 1.6, oy + 1), (ox, oy - 1), (ox + 1.6, oy + 1)]), [c, c, c], base=1, grad=0)
    for whx in (24, 32):
        p.add(p.circ(whx, 92.6, 1.4), IRON, base=2, grad=0)
    rubble(p, 0, 160, 100, seed=35, big=4, mound=False)
    motes(p, 8, 19, f, ["#ffd890", "#ffe8c0"], box=(20, 20, 140, 80))
    return p.render()


GSTONE = ["#121016", "#1e1b22", "#2c2830", "#3c3640", "#4e4752", "#625a64", "#786f78", "#90868c"]


def _shift(m, dx, dy):
    r = np.zeros_like(m)
    h, w = m.shape
    r[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return r


def rounded(p, m, r=2):
    """Ecken abrunden: erst schrumpfen, dann wachsen (r in feinen Pixeln)."""
    offs = [(dx, dy) for dx in range(-r, r + 1) for dy in range(-r, r + 1) if dx * dx + dy * dy <= r * r]
    e = m.copy()
    for dx, dy in offs:
        e &= _shift(m, dx, dy)
    d = np.zeros_like(m)
    for dx, dy in offs:
        d |= _shift(e, dx, dy)
    return d


def stone_detail(p, pid, box, seed, cracks=3, lichen=6):
    """Fels-Oberfläche: Bruchlinien, kleine Mulden, Flechten-Flecken oben."""
    x0, y0, x1, y1 = box
    for c in range(cracks):
        x, y = x0 + hsh(seed, c) * (x1 - x0), y0 + hsh(seed, c, 1) * (y1 - y0)
        pts = [(x, y)]
        for j in range(5):
            x += (hsh(seed, c, j, 2) - .5) * 5
            y += 1.5 + hsh(seed, c, j, 3) * 2.5
            pts.append((x, y))
        p.mark(p.line(pts, .5) & (p.part == pid), -2)
        p.mark(p.line([(a + .5, b) for a, b in pts], .5) & (p.part == pid), 1)
    for k in range(int((x1 - x0) * (y1 - y0) / 60)):
        x, y = x0 + hsh(seed, k, 5) * (x1 - x0), y0 + hsh(seed, k, 6) * (y1 - y0)
        p.mark(p.ell(x, y, .8, .5) & (p.part == pid), -1)
        p.mark(p.ell(x - .5, y - .5, .5, .3) & (p.part == pid), 1)
    for k in range(lichen):
        x, y = x0 + hsh(seed, k, 7) * (x1 - x0), y0 + hsh(seed, k, 8) * (y1 - y0) * .4
        if p.at(x, y) == pid:
            c = ["#8a9a5a", "#a8a870", "#c89a4a"][k % 3]
            for j in range(4):
                p.dot(x + (hsh(seed, k, j) - .5) * 3, y + (hsh(seed, k, j, 1) - .5) * 1.5, c, 210, s=.5)


def golem(f):
    """Schlafender Golem (Runde 29): aus abgerundeten Felsbrocken, Bruchlinien, Flechten, Moos-Polster
    mit Hängemoos, Runenband auf der Brust, Kristalle wachsen aus der Schulter, Vogelnest auf dem Kopf."""
    p = Pic(W, H, seed=14, vol=True, texk=.3, S=S)
    b = .6 if f else 0
    rubble(p, 6, 154, 97, seed=14, big=6)

    def blk(pts, base=4, seed=0, r=3, cracks=2):
        m = rounded(p, p.poly(pts), r)
        pid = p.add(m, GSTONE, base=base, tex=.08)
        xs = [q[0] for q in pts]; ys = [q[1] for q in pts]
        stone_detail(p, pid, (min(xs), min(ys), max(xs), max(ys)), seed, cracks=cracks, lichen=4)
        return pid
    # hinterer Arm
    blk([(110, 46 + b), (126, 44 + b), (132, 60), (118, 64)], 3, 1)
    blk([(118, 63), (134, 59), (142, 80), (126, 84)], 3, 2)
    # Beine: Knie hoch, Füße vorn
    for (x, d) in ((54, -1), (106, 1)):
        blk([(x - 16, 78), (x - 8, 62), (x + 10, 62), (x + 16, 78), (x + 6, 86), (x - 10, 86)], 4, x, r=4)
        fx = x + d * 12
        blk([(fx - 12, 84), (fx + 12, 84), (fx + 14, 94), (fx - 14, 94)], 4, x + 1)
        for k in range(3):
            tx = fx - 9 + k * 7
            blk([(tx - 3.4, 90.5), (tx + 3.4, 90.5), (tx + 3.4, 95.5), (tx - 3.4, 95.5)], 5, x + k, r=2, cracks=0)
    # Rumpf
    tp = blk([(52, 40 + b), (108, 40 + b), (116, 56 + b), (106, 74), (54, 74), (44, 56 + b)], 4, 3, r=5, cracks=4)
    # Brustplatte mit Runenband
    bp = blk([(66, 46 + b), (94, 46 + b), (98, 58 + b), (80, 68 + b), (62, 58 + b)], 5, 4, r=3, cracks=1)
    rune = "#7af0e0" if f else "#3ab0a0"
    p.glow(p.line([(80, 50 + b), (80, 63 + b)], .5) | p.line([(74, 53 + b), (80, 57 + b), (86, 53 + b)], .5)
           | p.line([(72, 59 + b), (76, 61 + b)], .5) | p.line([(88, 59 + b), (84, 61 + b)], .5)
           | (p.circ(80, 56.5 + b, 3.2) & ~p.circ(80, 56.5 + b, 2.6)), rune)
    p.glow(p.circ(80, 56.5 + b, 1.4), "#c8fff0")
    p.glow(p.ell(80, 57 + b, 10, 8), "#3ab0a0", 45 if f else 28)
    for k in range(9):                                                                         # Runenband am Gürtel
        rx = 58 + k * 5.4
        p.glow(p.line([(rx, 70), (rx + 1.5, 68.5), (rx + 3, 70)], .5), "#2a8a80", 200)
    # Schultern
    for i, x in enumerate((44, 116)):
        blk([(x - 12, 46 + b), (x - 6, 35 + b), (x + 8, 35 + b), (x + 13, 46 + b), (x + 6, 54 + b), (x - 8, 54 + b)], 5, 5 + i, r=4)
    # vorderer Arm ruht auf dem Knie, Hand mit Fingern
    blk([(30, 50 + b), (44, 48 + b), (46, 66), (32, 68)], 4, 7)
    blk([(32, 67), (48, 65), (54, 78), (36, 80)], 4, 8)
    for k in range(4):
        tx = 38 + k * 5
        blk([(tx - 2.2, 77.5), (tx + 2.6, 77.5), (tx + 2.6, 85.5), (tx - 2.2, 85.5)], 5, 9 + k, r=2, cracks=0)
    # Kopf: Stirnwulst, Kinn, tiefe Augenhöhlen
    hp = blk([(64, 20 + b), (96, 20 + b), (100, 30 + b), (96, 42 + b), (64, 42 + b), (60, 30 + b)], 4, 12, r=4, cracks=2)
    blk([(62, 24 + b), (98, 24 + b), (98, 29.5 + b), (62, 29.5 + b)], 5, 13, r=2, cracks=1)
    blk([(70, 37 + b), (90, 37 + b), (88, 43 + b), (72, 43 + b)], 3, 14, r=2, cracks=0)
    for x in (72, 88):                                                                         # Augen zu, glimmen
        p.add(p.ell(x, 32 + b, 5, 2), GSTONE, base=1, grad=0, rim=False)
        p.glow(p.line([(x - 3.5, 32 + b), (x + 3.5, 32.4 + b)], .5), "#2a8a80" if f else "#1e6a64")
        p.glow(p.line([(x - 1.6, 32 + b), (x + 1.6, 32.2 + b)], .5), "#7af0e0" if f else "#4ac0b4")
    # Moos-Polster mit Hängemoos
    for (x, y, w) in ((80, 20, 15), (44, 35, 10), (116, 35, 10), (134, 59, 5)):
        mp = p.add(p.ell(x, y + b, w, 3.4) & (p.Y < y + b + 1.4), MOSS, base=3, grad=0)
        for j in range(int(w * 2)):
            p.dot(x - w + 1 + j, y + b - 1.6 + (hsh(41, x, j) - .5), "#8ad070" if j % 2 else "#4e8a4c", 220, s=.5)
        for k in range(int(w)):
            if hsh(14, x, k) < .4:
                xx = x - w + k * 2 + .5
                ln = 2 + hsh(15, x, k) * 5
                p.add(p.line([(xx, y + b + 1), (xx + .3, y + b + 1 + ln)], .5), MOSS, base=2 + (k % 2), grad=0, rim=False, vol=False)
    # Kristalle wachsen aus der Schulter
    for (x, y, hgt, lean) in ((110, 36, 13, -2), (115.5, 37, 10, 1), (121, 39, 7, 3), (126, 41, 4, 4)):
        sh_ = p.poly([(x - 2.4, y + b), (x - 2, y - hgt * .7 + b), (x + lean, y - hgt + b), (x + 2, y - hgt * .75 + b), (x + 2.4, y + b)])
        p.add(sh_, ICE, base=3, grad=.1, vol=False)
        p.mark(sh_ & (p.X < x + lean * .5), 1)
        p.mark(sh_ & (p.X > x + lean * .5 + .8), -1)
        p.dot(x + lean * .7 - .5, y - hgt * .85 + b, "#ffffff", 220, s=.5)
    # Spross und Vogelnest auf dem Kopf
    p.add(p.taper([(86, 17 + b), (88, 11 + b), (92, 8 + b)], 1, .7, 12), LEAF, base=3, grad=0, vol=False)
    for (lx, ly, d) in ((93, 8, 1), (88.5, 12, -1)):
        p.add(p.poly([(lx, ly + b), (lx + d * 3, ly - 1.5 + b), (lx + d * 4, ly + .5 + b), (lx + d * 1.5, ly + 1.2 + b)]), LEAF, base=4, grad=0, vol=False)
    nest = p.ell(70, 16 + b, 6.4, 2.8) & (p.Y > 14 + b)
    npid = p.add(nest, ["#2a1a0c", "#4a3018", "#6a4a26", "#8a6634", "#a88450"], base=2, grad=0)
    for k in range(10):
        a = hsh(42, k) * math.pi
        p.mark(p.line([(64 + k * 1.3, 15.5 + b + (k % 2)), (65.5 + k * 1.3, 17 + b - (k % 2))], .5) & (p.part == npid), 1 if k % 2 else -1)
    by = 13 + b - (1 if f else 0)
    p.add(p.ell(70, by, 2.6, 2.2), ["#2a3a5a", "#4a6a9a", "#7aa0d0", "#b0d0f0"], base=2, grad=0)
    p.add(p.poly([(67.5, by + .5), (65, by - .5), (67.5, by - .8)]), ["#1a2a4a", "#3a5a8a"], base=1, grad=0, vol=False)
    p.dot(71, by - 1, "#101018", s=.5)
    p.add(p.poly([(72.4, by - .6), (74, by - .2), (72.4, by + .2)]), ["#a06010", "#ffb040"], base=1, grad=0, vol=False)
    for (x, y) in ((50, 33), (53.5, 34)):
        p.add(p.rect(x, y + b, x + .5, y + 2 + b), STEM, base=3, grad=0, vol=False)
        p.add(p.ell(x + .25, y + b, 1.8, 1.1) & (p.Y < y + b + .3), ["#2a0e24", "#76285e", "#d05aa8", "#ffa0d8"], base=2, grad=0, vol=False)
    motes(p, 10, 14, f, ["#8af0e0", "#d0fff8"], box=(20, 6, 140, 60), a=(170, 90))
    return p.render()


SOIL = ["#120c08", "#20160e", "#302216", "#42301e", "#563e28"]


def root(p, pts, t0, t1, seed, depth, ramp, base, tips, n=50):
    """Knorrige Wurzel mit Rinde; teilt sich in kleinere Wurzeln und endet in feinen Härchen."""
    # Knick: Mittelpunkte leicht verschieben
    q = [pts[0]] + [(x + (hsh(seed, i) - .5) * 4 * (depth + 1), y + (hsh(seed, i, 1) - .5) * 2) for i, (x, y) in enumerate(pts[1:-1])] + [pts[-1]]
    pid = p.add(p.taper(q, t0, t1, n), ramp, base=base, grad=.1)
    bark(p, q, t0, t1, pid, seed=seed, n=max(20, n - 10))
    for k in range(int(t0 * 1.5)):                                                           # Knoten
        kx, ky = bez(q, .15 + hsh(seed, k, 4) * .7)
        p.mark(p.ell(kx, ky, .9, .6) & (p.part == pid), -2)
        p.mark(p.ell(kx - .5, ky - .5, .6, .4) & (p.part == pid), 1)
    if depth > 0:
        for c in range(2):
            k = .45 + c * .22 + hsh(seed, c, 7) * .08
            sx, sy = bez(q, k)
            ex, ey = bez(q, 1)
            side = 1 if (c + seed) % 2 else -1
            dx = (ex - sx)
            tx, ty = sx + dx * .6 + side * (10 + hsh(seed, c, 8) * 10) * (depth / 2 + .5), ey + (hsh(seed, c, 9) - .2) * 10
            tt = t0 + (t1 - t0) * k
            root(p, [(sx, sy), (sx + (tx - sx) * .3 + side * 3, sy + (ty - sy) * .5), (tx, ty)], tt * .55, tt * .2, seed * 7 + c + 1, depth - 1, ramp, base, tips, n=30)
    # feine Härchen am Ende
    ex, ey = bez(q, 1)
    for h in range(4):
        a = math.pi / 2 + (hsh(seed, h, 11) - .5) * 1.8
        ln = 2 + hsh(seed, h, 12) * 4
        p.add(p.line(curve([(ex, ey), (ex + math.cos(a) * ln * .5 + .6, ey + math.sin(a) * ln * .5), (ex + math.cos(a) * ln, ey + math.sin(a) * ln)], 8), .5),
              ramp, base=base + 1, grad=0, rim=False, vol=False)
    tips.append((ex, ey))
    return pid


def wurzel(f):
    """Weltenbaum-Wurzel (Runde 29): knorrige Wurzeln aus der Decke, die sich verzweigen und in feinen
    Härchen enden; Erdklumpen und Steine dazwischen, Astloch, Moos, leuchtende Wurzelspitzen."""
    p = Pic(W, H, seed=12, vol=True, texk=.3, S=S)
    for (x, y, r) in ((14, 88, 9), (44, 92, 6), (120, 92, 7), (146, 86, 10), (84, 94, 6)):
        p.add(p.ell(x, y, r * 1.2, r * .8), ROCK, base=2, tex=.06)
        p.mark(p.line([(x - r * .5, y - r * .2), (x + r * .3, y + r * .3)], .5), -1)
    rubble(p, 0, 160, 97, seed=12, big=5, mound=False)
    tips = []
    # hintere Wurzeln (dunkler)
    for k, pts in enumerate(([(70, 8), (40, 28), (22, 58)], [(92, 8), (122, 30), (142, 56)], [(78, 26), (66, 54), (56, 84)], [(84, 26), (98, 52), (108, 86)])):
        root(p, pts, 6, 2, 30 + k, 1, ROOT, 2, tips)
    # Hauptwurzeln
    for k, (pts, t0) in enumerate((([(72, 24), (44, 40), (14, 84)], 12), ([(88, 24), (118, 40), (146, 82)], 12),
                                   ([(80, 32), (84, 62), (82, 92)], 11), ([(76, 30), (54, 58), (40, 92)], 8), ([(84, 30), (106, 58), (120, 92)], 8))):
        root(p, pts, t0, 3, 40 + k, 2, ROOT, 3, tips, n=60)
    # Stamm-Fuß aus der Decke (zwei verdrehte Stränge)
    trunk = [(80, -8), (78, 10), (82, 22), (80, 34)]
    pid = p.add(p.taper(trunk, 34, 16, 60), ROOT, base=2, grad=.1)
    bark(p, trunk, 34, 16, pid, seed=50, n=50)
    for k in range(9):                                                                       # tiefe Rindenfurchen
        xo = -14 + k * 3.5
        p.mark(p.line(curve([(80 + xo, -2), (79 + xo * .8, 14), (80 + xo * .5, 30)], 20), .5) & (p.part == pid), -1)
    for s_ in (-1, 1):
        tw = [(80 + s_ * 10, -6), (80 - s_ * 6, 10), (80 + s_ * 6, 24), (80 - s_ * 2, 34)]
        p.mark(p.taper(tw, 1.6, .8, 40) & (p.part == pid), -2)
    # Astloch mit kleinen Leuchtpilzen
    p.add(p.ell(80, 16, 4.4, 5.6), ["#08060a", "#120c10", "#1c1418"], base=1, grad=0, rim=False)
    p.mark(p.ell(80, 16, 5.6, 6.8, hole=.7), 1)
    p.glow(p.ell(81, 18, 1.2, .8), "#8affe8", 160 if f else 110)
    p.glow(p.ell(79, 19.5, .8, .5), "#8affe8", 130)
    # Moos-Polster auf den oberen Seiten, Baumpilze
    for i in range(14):
        x = 20 + hsh(61, i) * 120
        for y in range(4, 90):
            if p.at(x, y) > 0:
                break
        else:
            continue
        if y < 30 or y > 80:
            continue
        p.add(p.ell(x, y + .6, 2.4, 1.1) & (p.Y < y + 1.2), MOSS, base=3, grad=0)
        p.dot(x - 1, y, "#8ad070", 220, s=.5)
    for (x, y, r) in ((70, 34, 3), (92, 32, 2.6), (32, 62, 2.4), (130, 60, 2.4), (58, 54, 2)):
        sh_ = p.add(p.ell(x, y, r, r * .5) & (p.Y < y + .4), GLOWCYAN, base=3, grad=0)
        p.mark(p.ell(x, y + .2, r * .7, r * .3, hole=.8) & (p.part == sh_), -1)
        p.glow(p.ell(x, y + .5, r * .8, .5), "#a0fff0", 150 if f else 100)
    # leuchtende Wurzelspitzen (ruhig, kein Blinken)
    tips = [t for t in tips if 20 < t[1] < 92]
    for i, (x, y) in enumerate(tips[::2][:10]):
        on = (i + f) % 3 != 0
        p.glow(p.circ(x, y + .5, 2.2), "#1a6a62", 90)
        p.glow(p.circ(x, y + .5, 1), "#8affe8" if on else "#4ad8c0", 230)
    motes(p, 22, 12, f, ["#a0fff0", "#e0ffd0", "#80e0ff"], a=(170, 90))
    return p.render()



WONDERS = [  # id, Funktion, Bilder
    ("skelett", skelett, 2), ("wurzel", wurzel, 2), ("schiff", schiff, 2), ("golem", golem, 2),
    ("tor", tor, 4), ("drache", drache, 2), ("pilzwald", pilzwald, 2), ("wal", wal, 2),
    ("stadt", stadt, 2), ("uhrwerk", uhrwerk, 8), ("stern", stern, 2), ("schildkroete", schildkroete, 2),
    ("waechter", waechter, 2),
]

# Runde 41 (eigene Design-Runde): alle Wunder außer Skelett und Uhrwerk neu gezeichnet in sprites_wunder2.py,
# gleiche Ids/Bildzahl. Die alten Fassungen oben bleiben als Rückfall/Vergleich.
import sprites_wunder2  # noqa: E402
WONDERS = [(wid, sprites_wunder2.NEW.get(wid, fn), n) for wid, fn, n in WONDERS]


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
