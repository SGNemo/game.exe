"""Runde 12 Grafik: echte Sprites für alle 13 Hintergrund-Wunder (160x96), dazu je eine goldene Fassung.

Ersetzt das Sheet `wonder` aus sprites_round8.py (dort nur 6 einfache Bilder).
Animationen: `wonder_<id>` und `wonder_<id>_gold`, fps 0 – das Spiel wählt das Bild selbst über
`wonderFrame()` in src/world/wonders.ts (Atmen, Schwanz, Zahnräder, Blinzeln …).
Leuchtende Stellen passen zu `lights` in src/data/wonders.ts.

Wird von make_sprites.main() aufgerufen: add_wonders(sheets).
"""
import math

from PIL import Image

from wpaint import Pic, bez, gold
from sprites_round7 import sheet

W, H = 160, 96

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
    p = Pic(W, H, seed=11)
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


# ------------------------------------------------------------------ 3 Versunkenes Schiff
def schiff(f):
    p = Pic(W, H, seed=13)
    p.add(p.ell(82, 98, 80, 12), ROCK, base=1, tex=.25, grad=0)
    # Rumpf (schräg liegend)
    hull = [(10, 50), (150, 40), (142, 62), (124, 80), (40, 88), (22, 74)]
    p.add(p.poly(hull), WOOD, base=3, tex=.06)
    for i in range(7):                       # Planken
        y0 = 54 + i * 5
        p.mark(p.line([(14 + i * 2, y0 - 2 + i * .3), (146 - i * 3, y0 - 12 + i * .6)], 1), -1)
    p.mark(p.line([(12, 51), (150, 41)], 1.4), 2)   # Reling-Kante hell
    p.add(p.poly([(118, 42), (156, 34), (150, 46), (122, 48)]), WOOD, base=4)        # Achterdeck
    p.add(p.poly([(12, 50), (2, 44), (8, 52)]), WOOD, base=3)                          # Bugspriet
    p.cut(p.poly([(96, 70), (112, 66), (110, 80), (98, 82)]))                          # Loch im Rumpf
    p.add(p.poly([(96, 70), (112, 66), (110, 80), (98, 82)]) & p.rect(0, 0, 160, 96), ["#0a0610", "#140c1a", "#1e1424"], base=1, grad=0, rim=False)
    # Bullaugen
    for x, y in ((51, 58), (73, 56), (116, 53)):
        p.add(p.circ(x, y, 4), BRASS, base=3, grad=0)
        p.glow(p.circ(x, y, 2.6), "#1c3a4a")
        p.glow(p.circ(x, y, 2.0), "#7ad0ff" if (f + x) % 2 else "#a8e4ff")
    # Mast, gebrochen, Segelfetzen
    p.add(p.line([(84, 48), (90, 8)], 3.4), WOOD, base=3)
    p.add(p.line([(90, 9), (106, 15)], 2.4), WOOD, base=3)
    p.add(p.line([(80, 24), (100, 22)], 2), WOOD, base=2)
    p.add(p.poly([(88, 14), (116, 20), (112, 30), (118, 36), (104, 34), (98, 42), (90, 38)]), SAIL, base=3, tex=.1)
    p.mark(p.line([(94, 20), (100, 36)], 1), -1)
    p.add(p.line([(60, 50), (54, 26)], 2.4), WOOD, base=3)
    p.add(p.poly([(55, 28), (44, 32), (48, 40), (58, 38)]), SAIL, base=2)
    p.add(p.line([(90, 10), (60, 50)], 1), SAIL, base=1, grad=0, sep=False, rim=False)   # Tau
    # Fass daneben
    p.add(p.ell(140, 84, 6, 7), WOOD, base=3)
    p.mark(p.rect(134, 81, 147, 82) | p.rect(134, 87, 147, 88), -2)
    # Seetang wiegt sich
    for i in range(8):
        x0 = 18 + i * 17 + (i * 5) % 7
        hgt = 12 + (i * 7) % 10
        sw = 2 if f else -2
        p.add(p.taper([(x0, 96), (x0 + sw, 96 - hgt * .5), (x0 - sw * .5, 96 - hgt)], 2.4, 1, 20), MOSS, base=3, grad=0, sep=False)
    # Runde 23: eingesunken in Geröll, Korallen, Laterne am Heck
    rubble(p, 2, 158, 97, seed=31, big=6, mound=False)
    for (x, y) in ((30, 84), (126, 86), (70, 90)):
        for k in range(3):
            p.add(p.taper([(x + k * 3, y), (x + k * 3 - 2 + k * 2, y - 5 - k), (x + k * 3 + 1, y - 8 - (k % 2) * 3)], 1.6, 1, 12), CORAL, base=3, grad=0)
    p.add(p.line([(140, 36), (140, 44)], 1), WOOD, base=2, grad=0)
    p.add(p.rect(138, 44, 143, 49), BRASS, base=3, grad=0)
    p.glow(p.rect(139, 45, 142, 48), "#ffd890" if f else "#ffc060")
    return p.render()


# ------------------------------------------------------------------ 5 Uraltes Tor
def tor(f):
    p = Pic(W, H, seed=15)
    p.add(p.ell(80, 98, 78, 8), ROCK, base=1, tex=.25, grad=0)
    # Portal-Wirbel
    p.add(p.ell(80, 56, 30, 38), ["#0a0614", "#160c2a", "#241444", "#341c60", "#4a2a80"], base=1, rim=False, grad=0, sep=False)
    for k in range(3):
        a0 = f * .8 + k * 2.09
        pts = [(80 + math.cos(a0 + s * .35) * (4 + s * 1.9), 56 + math.sin(a0 + s * .35) * (5 + s * 2.4)) for s in range(14)]
        p.mark(p.line(pts, 1.6) & p.ell(80, 56, 29, 37), 2)
    p.mark(p.ell(80, 56, 8, 10), 1)
    # Säulen
    for x0 in (28, 110):
        p.add(p.rect(x0, 26, x0 + 22, 92), ROCK_W, base=3, tex=.1)
        for k in range(8):
            p.mark(p.rect(x0, 30 + k * 8, x0 + 22, 31 + k * 8), -1)
            p.mark(p.rect(x0 + (11 if k % 2 else 5), 31 + k * 8, x0 + (12 if k % 2 else 6), 38 + k * 8), -1)
        p.add(p.rect(x0 - 3, 86, x0 + 25, 93), ROCK_W, base=2)
        p.add(p.rect(x0 - 2, 22, x0 + 24, 28), ROCK_W, base=4)
    # Bogen mit Schlussstein
    p.add(p.ell(80, 30, 52, 26, hole=.5) & (p.Y < 32), ROCK_W, base=3, tex=.1)
    for k in range(9):
        a = math.pi + k / 8 * math.pi
        p.mark(p.line([(80 + math.cos(a) * 37, 30 + math.sin(a) * 18), (80 + math.cos(a) * 52, 30 + math.sin(a) * 26)], 1), -1)
    p.add(p.poly([(74, 2), (86, 2), (84, 14), (76, 14)]), ROCK_W, base=4)
    p.glow(p.poly([(80, 5), (82, 8), (80, 11), (78, 8)]), "#e0b0ff")
    # Efeu
    for k in range(6):
        x = 30 + (k * 13) % 20 + (90 if k > 2 else 0)
        p.add(p.taper([(x, 24), (x + 3, 40), (x - 1, 54 + k * 3)], 2, 1.2, 20), MOSS, base=3, grad=0, sep=False)
    # Runen leuchten (Lauflicht)
    for i in range(6):
        on = (i + f) % 3 == 0
        c = "#f0d0ff" if on else "#b07ae8"
        for x0 in (37, 119):
            p.glow(p.rect(x0, 36 + i * 9, x0 + 4, 37 + i * 9) | p.rect(x0 + 1, 37 + i * 9, x0 + 2, 40 + i * 9), c)
    for i in range(5):
        x = 58 + i * 11
        y = 14 + abs(i - 2) * 2
        p.glow(p.rect(x, y, x + 3, y + 3), "#f0d0ff" if (i + f) % 2 else "#b07ae8")
    # Runde 23: Geröll an den Säulen, leuchtende Trittsteine
    rubble(p, 0, 52, 97, seed=32, big=6, mound=False)
    rubble(p, 108, 160, 97, seed=33, big=6, mound=False)
    for k, x in enumerate((62, 72, 88, 98)):
        p.add(p.ell(x, 94, 4, 1.6), ROCK, base=3, grad=0)
        p.glow(p.rect(x - 1, 93, x + 1, 94), "#c890ff" if (k + f) % 2 else "#8a5ad0")
    return p.render()


# ------------------------------------------------------------------ 7 Riesen-Pilzwald
def pilzwald(f):
    p = Pic(W, H, seed=17)
    p.add(p.ell(80, 100, 82, 10), ROCK, base=1, tex=.25, grad=0)
    shrooms = [  # x, Hut-y, Hut-Halbbreite, Stiel-Dicke, Leiter Hut, Punkte
        (96, 18, 32, 9, ["#0e2a2c", "#1a4a4c", "#2a6e6e", "#3a9696", "#5cbcb4", "#a0f0e0"], "#d0fff4"),
        (38, 30, 25, 7, ["#2a0e24", "#4a1a3e", "#76285e", "#a83a84", "#d05aa8", "#ffa0d8"], "#ffd8f0"),
        (134, 44, 18, 5, ["#2a1608", "#4e2a10", "#7a4618", "#b06a24", "#d8903a", "#ffd080"], "#fff0c0"),
        (66, 56, 14, 4, ["#1a0e30", "#2e1a52", "#462a7a", "#6440a6", "#8a62cc", "#c0a0ff"], "#eadcff"),
        (14, 64, 12, 3, ["#2a0e24", "#4a1a3e", "#76285e", "#a83a84", "#d05aa8", "#ffa0d8"], "#ffd8f0"),
    ]
    for x, y, w, t, cap, dots in shrooms:
        stem = p.poly([(x - t / 2 - 1, 96), (x - t / 2, y + 4), (x + t / 2, y + 4), (x + t / 2 + 1, 96)])
        p.add(stem, STEM, base=3, grad=.15)
        p.mark(p.rect(x + t / 2 - 2, y + 4, x + t / 2 + 2, 96), -1)
        p.add(p.ell(x, y + 6, t * .9, 2) & (p.Y > y + 5), STEM, base=2, grad=0)       # Ring
    for x, y, w, t, cap, dots in shrooms:
        under = p.ell(x, y + 1, w - 1, 4) & (p.Y > y)
        p.add(under, ["#1a1018", "#2a1a24", "#3e2a32", "#56404a", "#6e5660"], base=2, grad=0, rim=False)
        for k in range(-int(w) + 3, int(w) - 2, 3):
            p.mark(p.line([(x + k * .3, y + 1), (x + k, y + 4)], 1) & under, -1)
        hat = p.ell(x, y, w, w * .42) & (p.Y <= y + 1)
        p.add(hat, cap, base=3, tex=.04)
        for i in range(6):
            dx = (i - 2.5) * w * .3
            dy = -w * .2 + ((i * 3) % 4) * 1.2
            p.glow(p.ell(x + dx, y + dy, max(1.2, w * .07), max(1, w * .05)) & hat, dots)
    # schwebende Sporen
    for i in range(30):
        x = (i * 41) % 156 + 2
        y = (i * 29 + 6 - f * 3) % 84 + 4
        p.dot(x, y, ["#ffd0f0", "#a0fff0", "#ffe0a0"][i % 3], 200 if (i + f) % 2 else 110)
    # kleine Pilze am Boden
    for i in range(9):
        x = 6 + i * 18 + (i * 7) % 9
        p.add(p.rect(x, 90, x + 2, 95), STEM, base=3, grad=0)
        p.add(p.ell(x + 1, 90, 3, 2) & (p.Y <= 90.5), shrooms[i % 4][4], base=4, grad=0)
    # Runde 23: moosiger Boden mit Steinen
    rubble(p, 0, 160, 98, seed=34, big=5, mound=False)
    for i in range(14):
        x = 4 + i * 11 + hsh(34, i) * 6
        p.add(p.ell(x, 95, 4, 1.6) & (p.Y < 95.5), MOSS, base=3, grad=0)
    return p.render()


# ------------------------------------------------------------------ 9 Versunkene Zwergenstadt
def stadt(f):
    p = Pic(W, H, seed=19)
    # Felswand-Bogen dahinter
    p.add(p.ell(80, 96, 84, 92, hole=.82) & (p.Y < 96), ROCK, base=1, tex=.25, grad=0)
    houses = [(8, 60, 24), (30, 46, 22), (74, 40, 28), (104, 52, 22), (124, 32, 22), (146, 58, 12)]
    for (x, y, w) in houses:
        p.add(p.rect(x, y, x + w, 94), CITY, base=3, tex=.08)
        for k in range(y + 4, 94, 6):                          # Steinlagen
            p.mark(p.rect(x, k, x + w, k + 1), -1)
        p.add(p.poly([(x - 3, y + 1), (x + w / 2, y - 11), (x + w + 3, y + 1)]), ROOF, base=3, tex=.06)
        for k in range(3):
            p.mark(p.line([(x + w / 2 - 4 - k * 4, y - 6 + k * 3), (x + w / 2 + 4 + k * 4, y - 6 + k * 3)], 1), -1)
    # großer Turm mit Glocke
    p.add(p.rect(56, 6, 70, 94), CITY, base=3, tex=.08)
    for k in range(10, 94, 6):
        p.mark(p.rect(56, k, 70, k + 1), -1)
    p.add(p.poly([(53, 7), (63, -6), (73, 7)]), ROOF, base=3)
    p.add(p.rect(58, 9, 68, 17), CITY, base=1, grad=0, rim=False)
    p.add(p.ell(63, 14, 3, 3) & (p.Y < 15.5), BRASS, base=4, grad=0)
    # Fenster
    wins = []
    for (x, y, w) in houses + [(56, 18, 14)]:
        for r in range(3):
            for c in range(max(1, int((w - 4) // 8))):
                wx, wy = x + 4 + c * 8, y + 6 + r * 11
                if wy > 84:
                    continue
                wins.append((wx, wy))
    for i, (wx, wy) in enumerate(wins):
        m = p.rect(wx, wy, wx + 4, wy + 6) | p.rect(wx + 1, wy - 1, wx + 3, wy)
        lit = (i * 7) % 5 == 0 or (wx, wy) in ((38, 52), (78, 46), (112, 58), (132, 38))
        flick = lit and (i % 3 == 0) and f
        p.glow(m, "#ffd890" if lit and not flick else ("#c88a40" if lit else "#0e0a14"))
        if lit and not flick:
            p.dot(wx + 1, wy + 1, "#fff4d0")
    # Tor in der Mitte, Treppe, Laternen
    p.add(p.rect(88, 78, 98, 94) | p.ell(93, 78, 5, 4), ["#0a0810", "#140e18", "#1e1624"], base=1, grad=0, rim=False)
    for i in range(7):
        p.add(p.rect(36 + i * 3, 94 - i * 2, 44 + i * 3, 96 - i * 2), CITY, base=4, grad=0)
    for x in (52, 102):
        p.add(p.rect(x, 82, x + 1, 94), CITY, base=2, grad=0)
        p.glow(p.rect(x - 1, 79, x + 2, 82), "#ffc66a")
    # Runde 23: Trümmer und Brocken vor der Stadt
    rubble(p, 0, 34, 98, seed=35, big=6, mound=False)
    rubble(p, 112, 160, 98, seed=36, big=6, mound=False)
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
    p = Pic(W, H, seed=20)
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
    p = Pic(W, H, seed=12)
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


# ------------------------------------------------------------------ 4 Schlafender Golem (neu)
def golem(f):
    p = Pic(W, H, seed=14)
    b = 1 if f else 0
    rubble(p, 6, 154, 97, seed=14, big=6)
    G = ["#151420", "#262636", "#3a3a4e", "#525268", "#6c6c84", "#8c8ca2"]
    # hinterer Arm
    p.add(p.ell(124, 58 + b, 11, 9), G, base=2, tex=.06)
    p.add(p.ell(134, 78, 10, 8), G, base=2, tex=.06)
    # Beine: Oberschenkel + Füße
    for (x, d) in ((54, -1), (106, 1)):
        p.add(p.ell(x, 76, 16, 11), G, base=3, tex=.06)
        p.add(p.ell(x + d * 10, 88, 13, 7), G, base=3, tex=.06)
        for k in range(3):
            p.add(p.ell(x + d * 10 - 8 + k * 7 + d * 2, 92, 3, 2.4), G, base=4, grad=0)
    # Rumpf
    torso = p.poly([(52, 40 + b), (108, 40 + b), (116, 58), (106, 74), (54, 74), (44, 58)])
    pid = p.add(torso, G, base=3, tex=.07)
    for pts in ([(60, 44), (64, 54), (60, 62)], [(100, 46), (96, 56), (102, 66)], [(70, 66), (78, 70), (88, 68)]):
        p.mark(p.line(pts, 1) & (p.part == pid), -1)
    # Brustplatte mit Runen
    p.add(p.poly([(68, 46 + b), (92, 46 + b), (96, 56 + b), (80, 66 + b), (64, 56 + b)]), G, base=4, tex=.03)
    rune = "#5ae0c0" if f else "#3ab0a0"
    p.glow(p.line([(80, 50 + b), (80, 61 + b)], 1) | p.line([(75, 53 + b), (80, 56 + b), (85, 53 + b)], 1)
           | p.line([(74, 58 + b), (77, 60 + b)], 1) | p.line([(86, 58 + b), (83, 60 + b)], 1), rune)
    p.glow(p.circ(80, 55.5 + b, 1.6), "#c8fff0")
    # Schultern
    for x in (46, 114):
        p.add(p.ell(x, 44 + b, 12, 9), G, base=3, tex=.06)
        p.mark(p.line([(x - 6, 42 + b), (x + 2, 46 + b)], 1), -1)
    # vorderer Arm ruht auf dem Knie, Hand
    p.add(p.ell(38, 60 + b, 9, 11), G, base=3, tex=.06)
    p.add(p.ell(44, 74, 11, 8), G, base=3, tex=.06)
    for k in range(4):
        p.add(p.ell(36 + k * 5, 80, 2.6, 3), G, base=4, grad=0)
    # Kopf
    head = p.poly([(66, 18 + b), (94, 18 + b), (98, 26 + b), (96, 40 + b), (64, 40 + b), (62, 26 + b)])
    p.add(head, G, base=3, tex=.05)
    p.add(p.rect(64, 22 + b, 96, 27 + b), G, base=4, grad=0)                        # Stirn-Wulst
    p.mark(p.line([(70, 35 + b), (90, 35 + b)], 1), -1)
    for x in (72, 88):                                                                 # Augen zu, glimmen
        p.glow(p.rect(x - 4, 29 + b, x + 4, 30 + b), "#2a8a80" if f else "#1e6a64")
        p.glow(p.rect(x - 2, 29 + b, x + 2, 30 + b), "#7af0e0" if f else "#4ac0b4")
    # Moos-Kappen mit Hängemoos
    for (x, y, w) in ((80, 18, 14), (46, 36, 10), (114, 36, 10), (124, 50, 6)):
        p.add(p.ell(x, y + b, w, 3.4) & (p.Y < y + b + 1.5), MOSS, base=3, grad=0)
        for k in range(int(w)):
            if hsh(14, x, k) < .35:
                xx = x - w + k * 2
                p.add(p.rect(xx, y + b, xx + 1, y + b + 2 + hsh(15, x, k) * 4), MOSS, base=2, grad=0, rim=False)
    # Kristalle wachsen aus der Schulter, Pilze, Spross auf dem Kopf
    for (x, y, hgt, lean) in ((110, 36, 12, -2), (116, 38, 8, 2), (122, 40, 6, 3)):
        sh_ = p.poly([(x - 2.5, y + b), (x + lean, y - hgt + b), (x + 2.5, y + b)])
        p.add(sh_, ICE, base=3, grad=.1)
        p.mark(sh_ & (p.X < x + lean * .5), 1)
    p.add(p.taper([(84, 16 + b), (86, 10 + b), (90, 7 + b)], 1.2, 1, 12), LEAF, base=3, grad=0)
    p.add(p.ell(91, 7 + b, 2.6, 1.4), LEAF, base=4, grad=0)
    p.add(p.ell(81, 8 + b, 2.4, 1.3), LEAF, base=4, grad=0)
    for (x, y) in ((50, 34), (54, 35)):
        p.add(p.rect(x, y + b, x + 1, y + 2 + b), STEM, base=3, grad=0)
        p.add(p.ell(x + .5, y + b, 2, 1.2) & (p.Y < y + b + .3), ["#2a0e24", "#76285e", "#d05aa8", "#ffa0d8"], base=2, grad=0)
    motes(p, 10, 14, f, ["#8af0e0", "#d0fff8"], box=(20, 6, 140, 60))
    return p.render()


# ------------------------------------------------------------------ 6 Schlafender Drache (neu)
def drache(f):
    p = Pic(W, H, seed=16)
    b = 1 if f else 0
    COIN = ["#3a1c06", "#7a4410", "#b87818", "#e8b028", "#ffd858", "#fff4b0"]
    # Schatz-Hügel
    p.add(p.ell(86, 98, 74, 14), COIN, base=2, tex=.25, grad=0)
    for i in range(60):
        x = 16 + hsh(16, i) * 140
        y = 88 + hsh(16, i, 1) * 9 - max(0, 18 - abs(x - 86) * .25) * .4
        p.add(p.ell(x, y, 2.2, 1.3), COIN, base=3 + (i % 2), grad=0)
    # Truhe, Pokal
    p.add(p.rect(132, 78, 150, 90), WOOD, base=3)
    p.add(p.ell(141, 78, 9, 4) & (p.Y < 78.5), WOOD, base=4)
    p.add(p.rect(132, 82, 150, 84) | p.rect(139, 80, 143, 86), BRASS, base=4, grad=0)
    p.add(p.poly([(20, 80), (26, 80), (24, 86), (22, 86)]) | p.rect(21, 86, 26, 88), BRASS, base=4)
    # Schwanz hinten (Bogen nach rechts, Spitze vorne)
    tail = [(118, 62), (152, 64), (150, 92), (100, 90)]
    pid_t = p.add(p.taper(tail, 14, 4, 60), SCALE, base=3, tex=.04)
    # Körper (zusammengerollt)
    body = p.ell(88, 62 + b * .5, 38, 20 - b * .5)
    pid = p.add(body, SCALE, base=3, tex=.04)
    # Schuppen-Bögen
    for j in range(5):
        for i in range(12):
            x = 56 + i * 6 + (j % 2) * 3
            y = 48 + j * 5
            p.mark(p.ell(x, y, 3, 2.4, hole=.5) & (p.Y > y) & (p.part == pid), -1)
    for i in range(12):
        x = 112 + i * 3.6
        p.mark(p.ell(x, 63 + math.sin(i) * 1, 2.4, 2, hole=.45) & (p.Y > 63) & (p.part == pid_t), -1)
    # Bauchplatten
    belly = p.ell(86, 76, 30, 7) & body
    p.add(belly, BELLY, base=3, grad=0)
    for k in range(9):
        p.mark(p.line([(62 + k * 6, 70), (61 + k * 6, 84)], 1) & belly, -1)
    # Rückenzacken
    for i in range(9):
        x = 62 + i * 7
        y = 44 + (abs(i - 4) ** 1.6) * .5 + b * .5
        h = 7 - abs(i - 3) * .6
        p.add(p.poly([(x - 3, y + 2), (x + 1, y - h), (x + 3, y + 2)]), HORN, base=3, grad=.2)
    # Flügel (gefaltet) mit Knochen und Haut-Feldern
    wing = p.poly([(76, 50 + b), (96, 14 + b), (110, 10 + b), (130, 24 + b), (138, 42 + b), (118, 56 + b)])
    wpid = p.add(wing, ["#120a22", "#1e1440", "#2e2260", "#423482", "#5848a4", "#7868c4"], base=3, grad=0)
    bones = [(110, 10), (130, 24), (138, 42)]
    for k, (bx, by) in enumerate(bones):
        p.add(p.taper([(80, 50 + b), ((80 + bx) / 2 + 2, (50 + by) / 2 - 2 + b), (bx, by + b)], 3, 1.4, 30), HORN, base=2, grad=0)
    for k in range(3):                                                                 # Felder abschattieren
        p.mark(p.poly([(80, 50 + b), bones[k] if k < 3 else bones[2], (bones[k + 1] if k < 2 else (118, 56))]) & (p.part == wpid), -1 + (k % 2))
    p.add(p.ell(96, 14 + b, 2.4, 2.4), HORN, base=4, grad=0)                           # Daumen-Kralle
    # Hals und Kopf auf den Pfoten
    p.add(p.taper([(66, 58 + b), (50, 60), (40, 66)], 16, 12, 30), SCALE, base=3, tex=.04)
    head = p.ell(32, 67, 13, 9) | p.poly([(10, 68), (18, 62), (32, 60), (32, 76), (12, 76)]) | p.ell(13, 71, 5, 5)
    hp = p.add(head, SCALE, base=3, tex=.03)
    p.add(p.poly([(10, 75), (30, 76), (36, 79), (14, 80)]), SCALE, base=2)               # Unterkiefer
    p.mark(p.line([(12, 76), (34, 77)], 1), -2)
    for k in range(4):                                                                   # Zähnchen
        p.dot(16 + k * 4, 77, "#e8dcc8")
    p.add(p.poly([(20, 62), (36, 58), (40, 63), (24, 65)]), SCALE, base=4, grad=0)        # Brauen-Wulst
    p.add(p.taper([(36, 61), (48, 54), (60, 53)], 4.5, 1.2, 30), HORN, base=3)           # Hörner
    p.add(p.taper([(32, 60), (40, 50), (50, 46)], 3.6, 1.1, 30), HORN, base=4)
    for (x, y) in ((44, 70), (40, 74), (48, 66)):                                         # Wangen-Stacheln
        p.add(p.poly([(x, y - 1.5), (x + 6, y + 1), (x, y + 1.5)]), HORN, base=3, grad=0)
    p.mark(p.ell(14, 68, 4, 2) & (p.part == hp), 1)
    p.glow(p.line([(24, 67), (28, 68.5), (33, 67)], 1), "#0a0618")                       # Auge zu
    p.glow(p.circ(10.5, 70, .9), "#0a0618")                                              # Nüster
    # Pfoten vorn mit Krallen
    for x in (44, 62):
        p.add(p.ell(x, 80, 8, 5), SCALE, base=3)
        for k in range(3):
            p.add(p.poly([(x - 5 + k * 4, 83), (x - 3 + k * 4, 83), (x - 4 + k * 4, 86)]), HORN, base=4, grad=0, sep=False)
    # Schwanz-Spitze vorne
    p.add(p.poly([(96, 84), (86, 80), (88, 90)]), HORN, base=3)
    # Rauchkringel aus der Nase
    for k in range(3):
        a = 200 - k * 60
        p.glow(p.ell(4 - k * 1 + f, 62 - k * 6 - f * 2, 2.2 + k * .6, 1.6 + k * .4, hole=.35), "#a49aa8", a)
    # Glut im Maul, Edelsteine im Schatz
    p.glow(p.rect(14, 76, 30, 77), "#ff9a3a" if f else "#e86a2a")
    for (x, y, c) in ((40, 90, "#ff6a8a"), (110, 92, "#7ad8ff"), (124, 88, "#9aff7a"), (70, 94, "#c890ff")):
        p.glow(p.poly([(x, y - 2), (x + 2, y), (x, y + 2), (x - 2, y)]), c)
        p.dot(x, y - 1, "#ffffff")
    for i in range(8):                                                                    # Glitzer
        x, y = 20 + hsh(17, i) * 130, 86 + hsh(17, i, 1) * 10
        if (i + f) % 2:
            p.dot(x, y, "#fffbe8")
    return p.render()


# ------------------------------------------------------------------ 8 Kristall-Wal (neu)
def wal(f):
    p = Pic(W, H, seed=18)
    tail = -4 if f else 3
    # Fels-Bröckchen hinter ihm: er schwimmt durch den Stein
    for i in range(9):
        x = 4 + hsh(18, i) * 14 + (i % 3) * 3
        y = 22 + i * 6.5 + (hsh(18, i, 1) - .5) * 4
        r = 1.6 + hsh(18, i, 2) * 2.2
        p.add(p.ell(x + (f * 2 if i % 2 else -f), y, r * 1.2, r), ROCK, base=2 + (i % 2), grad=0)
    for (x, y, r) in ((150, 20, 2.4), (156, 30, 1.8), (152, 76, 2.2), (157, 84, 1.6)):
        p.add(p.ell(x, y, r * 1.2, r), ROCK, base=3, grad=0)
    # Schwanzflosse (Facetten)
    fl = p.poly([(118, 46), (140, 34 + tail), (156, 26 + tail), (148, 46), (156, 66 - tail), (140, 60 - tail), (118, 54)])
    fp = p.add(fl, WHALE, base=3)
    facets(p, fp, (118, 24, 158, 68), 3, 2, 81)
    # Körper
    body = p.ell(72, 50, 54, 21) | p.poly([(96, 38), (124, 45), (124, 55), (96, 64)])
    bp = p.add(body, WHALE, base=3)
    facets(p, bp, (16, 28, 126, 72), 9, 3, 82)
    # innerer Kristallkern (leuchtet durch)
    p.glow(p.ell(70, 48, 34, 9), "#9ad8ff", 60 if f else 40)
    p.glow(p.ell(70, 48, 20, 5), "#d8f4ff", 60 if f else 40)
    # Bauch mit Furchen
    belly = p.ell(66, 62, 46, 9) & body
    p.add(belly, ["#24406a", "#3a6494", "#5a8ebc", "#86b8dc", "#b4dcf2", "#e0f4ff"], base=3, grad=0)
    for k in range(6):
        p.mark(p.line([(24 + k * 3, 60 + k * .9), (108 - k * 4, 61 + k * .9)], 1) & belly, -1)
    # Brustflosse
    fin = p.poly([(52, 60), (62, 80 - (2 if f else 0)), (76, 78 - (1 if f else 0)), (72, 60)])
    fp2 = p.add(fin, WHALE, base=2)
    facets(p, fp2, (50, 58, 78, 82), 2, 2, 83)
    # Kristall-Büschel auf dem Rücken
    clusters = [(40, 32, 2, 10), (62, 29, 3, 16), (86, 30, 2, 13), (108, 37, 2, 8)]
    for ci, (cx, cy, n, hgt) in enumerate(clusters):
        for s in range(n):
            off = (s - (n - 1) / 2) * 5
            hh = hgt * (1 - abs(off) / 14) * (.75 + hsh(18, ci, s) * .4)
            lean = off * .5
            shard = p.poly([(cx + off - 2.6, cy + 3), (cx + off + lean, cy - hh), (cx + off + 2.6, cy + 3)])
            p.add(shard, ICE, base=3, grad=.15)
            p.mark(shard & (p.X < cx + off + lean * .4), 1)
            p.mark(shard & (p.X > cx + off + lean * .4 + 1.2), -1)
        p.add(p.ell(cx, cy + 3, n * 2.4, 2), WHALE, base=2, grad=0)                       # Fuß des Büschels
    # Seitliche Kristalle
    for (x, y) in ((40, 50), (84, 54), (102, 50)):
        p.add(p.poly([(x - 2, y), (x + 4, y - 3), (x + 2, y + 2)]), ICE, base=4, grad=0)
    # Auge, Maul
    p.add(p.ell(30, 48, 4.2, 3.6), ["#0a1424", "#14243a", "#1e3450"], base=1, grad=0, rim=False)
    p.glow(p.circ(30.5, 48, 2.2), "#8ad8ff" if f else "#6ac0f0")
    p.dot(29.5, 47, "#ffffff")
    p.mark(p.line([(25, 44), (34, 43)], 1), 1)
    p.glow(p.line([(18, 56), (28, 58), (44, 57)], 1), "#0e1a34")
    # Glitzer und Blasen
    for i in range(9):
        x, y = 26 + hsh(19, i) * 96, 32 + hsh(19, i, 1) * 28
        if (i + f) % 2 and p.part[int(y), int(x)] > 0:
            p.dot(x, y, "#ffffff")
    for k in range(4):
        cy = 36 - k * 7 - f * 3
        p.glow(p.circ(18 - k, cy, 1.8 - k * .2) & ~p.circ(18 - k, cy, .8), "#a8e4ff", 200)
    return p.render()


# ------------------------------------------------------------------ 11 Gefallener Stern (neu)
def stern(f):
    p = Pic(W, H, seed=21)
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


# ------------------------------------------------------------------ 12 Ur-Schildkröte (neu)
def schildkroete(f):
    p = Pic(W, H, seed=22)
    hb = 1 if f else 0
    rubble(p, 4, 156, 98, seed=23, big=5)
    # Beine (hinten dunkler) mit Schuppen und Krallen
    for (x, y, bs) in ((118, 82, 2), (40, 82, 2), (100, 86, 3), (64, 86, 3)):
        lp = p.add(p.ell(x, y, 9, 8) | p.rect(x - 8, y, x + 8, y + 9), SKIN, base=bs, tex=.05)
        for k in range(4):
            p.mark(p.ell(x - 4 + (k % 2) * 6, y + 1 + (k // 2) * 4, 2.2, 1.6, hole=.4) & (p.part == lp), -1)
        for k in range(3):
            p.add(p.ell(x - 5 + k * 5, y + 9, 1.8, 1.2), HORN, base=3, grad=0)
    # Kopf mit Falten, Auge zu
    hx_, hy = 142, 64 + hb
    p.add(p.taper([(118, 70), (130, 68 + hb), (138, 66 + hb)], 13, 11, 20), SKIN, base=3, tex=.04)
    hp = p.add(p.ell(hx_, hy, 11, 8), SKIN, base=3, tex=.04)
    for k in range(3):
        p.mark(p.line([(124 + k * 4, 63 + hb), (126 + k * 4, 74 + hb)], 1), -1)
    p.glow(p.line([(141, 61 + hb), (144, 62 + hb), (147, 61 + hb)], 1), "#1e2a1a")
    p.glow(p.line([(148, 68 + hb), (152, 67 + hb)], 1), "#1e2a1a")
    p.mark(p.ell(146, 59 + hb, 4, 1.5) & (p.part == hp), 1)
    # Panzer: Unterrand-Platten
    rimp = p.add(p.ell(78, 74, 58, 10) & (p.Y > 70), SHELL, base=2)
    for k in range(12):
        p.mark(p.line([(26 + k * 9, 72), (24 + k * 9, 84)], 1) & (p.part == rimp), -1)
    # Panzer-Kuppel
    dome = p.ell(78, 72, 54, 32) & (p.Y < 74)
    dp = p.add(dome, SHELL, base=3)
    # Schilde als eigene Teile (erhaben)
    plates = [(78, 54, 10, 7), (56, 58, 10, 7), (100, 58, 10, 7), (36, 66, 8, 5), (120, 66, 8, 5),
              (66, 68, 8, 4.5), (90, 68, 8, 4.5), (78, 44, 7, 4)]
    for (x, y, w, h) in plates:
        hexm = p.poly([(x - w, y), (x - w * .5, y - h), (x + w * .5, y - h), (x + w, y), (x + w * .5, y + h), (x - w * .5, y + h)]) & dome
        pp = p.add(hexm, SHELL, base=4, tex=.03)
        p.mark(p.poly([(x - w * .5, y - h * .4), (x + w * .5, y - h * .4), (x + w * .3, y + h * .4), (x - w * .3, y + h * .4)]) & (p.part == pp), -1)
    # Erde und Wiese oben auf dem Panzer
    soil = p.ell(78, 44, 40, 7) & (p.Y < 46)
    p.add(soil, ["#1a120c", "#2e2016", "#463020", "#5e432c"], base=2, grad=0)
    p.add(p.ell(78, 40, 40, 4) & (p.Y < 41), LEAF, base=4, grad=0)
    # Bäume (verschiedene Arten)
    trees = [(48, 40, 9, 0), (62, 38, 12, 1), (100, 38, 11, 0), (114, 40, 8, 1), (88, 40, 6, 2)]
    for (x, y, h, kind) in trees:
        p.add(p.rect(x - 1, y - h * .5, x + 1, y), WOOD, base=3, grad=0)
        if kind == 1:                                                                     # Tanne
            for k in range(3):
                yy = y - h * .4 - k * h * .32
                p.add(p.poly([(x - 7 + k * 1.6, yy), (x, yy - h * .45), (x + 7 - k * 1.6, yy)]), LEAF, base=3 + (k == 2), grad=.3)
        else:
            for (dx, dy, r) in ((-3, -h * .7, h * .5), (3, -h * .75, h * .48), (0, -h * 1.0, h * .5)):
                p.add(p.circ(x + dx, y + dy, r), LEAF, base=3, grad=.3)
                p.mark(p.circ(x + dx - r * .3, y + dy - r * .3, r * .4) & (p.part == len(p.parts) - 1), 1)
            if kind == 2:                                                                 # Apfelbaum
                for k in range(3):
                    p.glow(p.circ(x - 2 + k * 2, y - h * .9 + (k % 2) * 2, .8), "#ff5a5a")
    # Häuschen mit Licht, Zaun, Wasserfall vom Rand
    p.add(p.rect(74, 30, 84, 38), ["#4a3a2c", "#6e5a44", "#927a5c", "#b49a74"], base=3)
    p.add(p.poly([(72, 31), (79, 24), (86, 31)]), ["#3a0e10", "#6e1c1e", "#a8302c", "#d8504a"], base=3)
    p.glow(p.rect(76, 33, 78, 35), "#ffd890" if f else "#ffc060")
    p.add(p.rect(81, 26, 83, 29), CITY, base=3, grad=0)
    for k in range(4):
        p.add(p.rect(88 + k * 3, 37, 89 + k * 3, 40), WOOD, base=4, grad=0)
    p.add(p.rect(88, 38, 98, 39), WOOD, base=3, grad=0)
    wx = 36
    for k in range(12):
        y = 46 + k * 2
        p.glow(p.rect(wx - (k // 4), y, wx + 2 - (k // 4), y + 2), "#8ad8ff" if (k + f) % 2 else "#c4f0ff", 220)
    # Glühwürmchen über dem Wäldchen
    motes(p, 10, 24, f, ["#e0ff8a", "#fff0a0"], box=(40, 14, 120, 40))
    return p.render()


# ------------------------------------------------------------------ 13 Steinernes Auge (neu)
def waechter(f):
    p = Pic(W, H, seed=23)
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


WONDERS = [  # id, Funktion, Bilder
    ("skelett", skelett, 2), ("wurzel", wurzel, 2), ("schiff", schiff, 2), ("golem", golem, 2),
    ("tor", tor, 4), ("drache", drache, 2), ("pilzwald", pilzwald, 2), ("wal", wal, 2),
    ("stadt", stadt, 2), ("uhrwerk", uhrwerk, 8), ("stern", stern, 2), ("schildkroete", schildkroete, 2),
    ("waechter", waechter, 2),
]


def add_wonders(sheets):
    frames, anims = [], {}
    for i, (wid, fn, n) in enumerate(WONDERS):
        imgs = [fn(k) for k in range(n)]
        anims["wonder_" + wid] = (list(range(len(frames), len(frames) + n)), 0)
        frames += imgs
        anims["wonder_" + wid + "_gold"] = (list(range(len(frames), len(frames) + n)), 0)
        frames += [gold(im, sparkle_seed=900 + i * 10 + k) for k, im in enumerate(imgs)]
    # mehrere Reihen (sonst wird das Bild über 16000 px breit)
    sheets["wonder"] = grid_sheet(frames, W, H, anims, cols=8)


def grid_sheet(frames, fw, fh, anims, cols):
    rows = (len(frames) + cols - 1) // cols
    img = Image.new("RGBA", (fw * cols, fh * rows), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        img.paste(fr, ((i % cols) * fw, (i // cols) * fh))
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
