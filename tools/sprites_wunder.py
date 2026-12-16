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


# ------------------------------------------------------------------ 2 Weltenbaum-Wurzel
def wurzel(f):
    p = Pic(W, H, seed=12)
    roots = [
        ([(78, -4), (70, 30), (40, 52), (16, 92)], 16, 3),
        ([(84, -4), (96, 34), (128, 50), (152, 90)], 15, 3),
        ([(76, -4), (60, 14), (24, 26), (4, 48)], 10, 2),
        ([(88, -4), (110, 12), (140, 18), (158, 34)], 9, 2),
        ([(80, 0), (84, 40), (72, 66), (80, 96)], 14, 4),
        ([(70, 30), (50, 60), (58, 80), (44, 96)], 7, 2),
        ([(100, 40), (106, 62), (120, 80), (118, 96)], 7, 2),
    ]
    for pts, t0, t1 in roots:
        p.add(p.taper(pts, t0, t1, 60), ROOT, base=3, tex=.18, grad=.2)
    # Rinden-Rillen
    for pts, t0, t1 in roots:
        for o in (-.25, .2):
            m = p.taper([(x + o * t0, y) for x, y in pts], 1, 1, 60)
            p.mark(m, -1)
    # feine Haarwurzeln
    for k in range(10):
        x0 = 10 + k * 15
        p.add(p.taper([(x0, 60 + (k * 7) % 20), (x0 + 3, 74 + (k * 5) % 10), (x0 - 2, 90)], 1.6, 1, 16), ROOT, base=2, grad=0, sep=False)
    # Leucht-Knoten
    lit = ("#7affc8", "#d8fff0") if f == 0 else ("#4ad8a8", "#a8ffe0")
    for x, y in ((64, 40), (90, 62), (56, 82)):
        p.glow(p.ell(x, y, 4, 3.4), "#1a4a3a")
        p.glow(p.ell(x, y, 3, 2.4), lit[0])
        p.glow(p.ell(x - .5, y - .5, 1.4, 1.2), lit[1])
    for i in range(14):  # Sporen-Funken
        x, y = (i * 37 + f * 11) % 156 + 2, (i * 23 + f * 17) % 86 + 4
        if p.part[int(y), int(x)] == 0:
            p.dot(x, y, "#9affd8", 160)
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
    return p.render()


# ------------------------------------------------------------------ 4 Schlafender Golem
def golem(f):
    p = Pic(W, H, seed=14)
    b = 1 if f else 0  # atmen
    p.add(p.ell(80, 98, 70, 10), ROCK, base=1, tex=.25, grad=0)
    # Beine (sitzend, nach vorn)
    p.add(p.poly([(50, 76), (76, 76), (78, 92), (44, 92)]), ROCK, base=2, tex=.12)
    p.add(p.poly([(84, 76), (110, 76), (116, 92), (82, 92)]), ROCK, base=2, tex=.12)
    # Körper
    body = p.poly([(52, 36 - b), (108, 36 - b), (116, 54), (110, 80), (50, 80), (44, 54)])
    p.add(body, ROCK, base=3, tex=.12)
    p.mark(p.line([(60, 56), (100, 56)], 1) | p.line([(80, 40), (80, 78)], 1) | p.line([(56, 68), (68, 72)], 1), -1)
    # Arme ruhen auf den Knien
    p.add(p.poly([(40, 40 - b), (54, 38 - b), (56, 60), (46, 62)]), ROCK, base=2, tex=.1)
    p.add(p.poly([(30, 60), (52, 58), (54, 80), (28, 80)]), ROCK, base=3, tex=.1)
    p.add(p.poly([(106, 38 - b), (120, 40 - b), (114, 62), (104, 60)]), ROCK, base=2, tex=.1)
    p.add(p.poly([(108, 58), (130, 60), (132, 80), (106, 80)]), ROCK, base=3, tex=.1)
    for x in (30, 38, 46, 110, 118, 126):    # Finger
        p.mark(p.line([(x + 2, 74), (x + 2, 80)], 1), -1)
    # Kopf, leicht nach vorn geneigt
    p.add(p.poly([(64, 12 - b), (96, 12 - b), (100, 24 - b), (96, 34 - b), (64, 34 - b), (60, 24 - b)]), ROCK, base=3, tex=.1)
    p.mark(p.rect(64, 15 - b, 96, 17 - b), 1)
    p.mark(p.line([(68, 29 - b), (92, 29 - b)], 1), -1)  # Mund-Fuge
    # Moos und Gras auf Schultern und Kopf
    for (x, y, rx) in ((60, 13 - b, 10), (92, 12 - b, 6), (50, 38 - b, 7), (112, 38 - b, 6), (74, 38 - b, 9)):
        p.add(p.ell(x, y, rx, 3) & (p.Y < y + 1.5), MOSS, base=3, grad=0, sep=False)
    for i in range(12):
        x = 56 + i * 4
        p.dot(x, 10 - b - (i % 3), "#78b464")
    # Augen (schlafend: schmale Schlitze, atmet = heller)
    eye = "#78e8d8" if f else "#4ab0a4"
    for x in (72, 87):
        p.glow(p.rect(x - 4, 20 - b, x + 4, 23 - b), "#0e1e22")
        p.glow(p.rect(x - 3, 21 - b, x + 3, 22 - b), eye)
    # Herz-Rune
    p.glow(p.poly([(80, 41 - b), (84, 46 - b), (80, 51 - b), (76, 46 - b)]), "#1c3a3a")
    p.glow(p.poly([(80, 43 - b), (82, 46 - b), (80, 49 - b), (78, 46 - b)]), eye)
    # Kristalle wachsen aus dem Rücken
    for (x, y, hgt) in ((104, 38 - b, 10), (110, 42 - b, 7), (56, 36 - b, 8)):
        p.add(p.poly([(x - 2, y), (x, y - hgt), (x + 2, y)]), ICE, base=3, grad=0)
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
    return p.render()


# ------------------------------------------------------------------ 6 Schlafender Drache
def drache(f):
    p = Pic(W, H, seed=16)
    br = 1 if f else 0
    p.add(p.ell(84, 98, 78, 10), ROCK, base=1, tex=.25, grad=0)
    # Goldhaufen unter dem Bauch
    p.add(p.ell(96, 94, 44, 8), BRASS, base=4, tex=.4, grad=0)
    # Schwanz hinten herum
    p.add(p.taper([(126, 70), (156, 66), (150, 90), (96, 92)], 12, 3, 60), SCALE, base=3, tex=.06)
    p.add(p.poly([(92, 88), (84, 84), (86, 94)]), SCALE, base=4)
    # Körper
    p.add(p.ell(92, 62 - br, 40, 21 + br), SCALE, base=3, tex=.06)
    # Bauchplatten
    belly = p.ell(86, 74 - br, 32, 8) & p.ell(92, 62 - br, 39, 20 + br)
    p.add(belly, BELLY, base=3, grad=0)
    for k in range(9):
        p.mark(p.rect(58 + k * 7, 66, 59 + k * 7, 84) & belly, -1)
    # Rückenstacheln
    for k in range(8):
        x = 66 + k * 9
        y = 44 - br - math.sin(k / 7 * math.pi) * 3
        p.add(p.poly([(x - 3, y + 2), (x + 1, y - 6), (x + 4, y + 2)]), HORN, base=3, grad=0)
    # Flügel (gefaltet)
    wing = p.poly([(78, 48 - br), (100, 24 - br), (128, 18 - br), (124, 32), (132, 40), (112, 54), (92, 58)])
    p.add(wing, SCALE, base=2, tex=.04)
    for (x1, y1) in ((128, 18), (124, 32), (132, 40)):
        p.mark(p.line([(98, 28 - br), (x1, y1 - br)], 1), 2)
    p.add(p.line([(78, 48 - br), (100, 24 - br), (128, 18 - br)], 2.4), SCALE, base=4, grad=0)
    # Vorderpfote unter dem Kopf
    p.add(p.ell(50, 80, 12, 6), SCALE, base=3)
    for k in range(3):
        p.add(p.poly([(42 + k * 5, 84), (44 + k * 5, 88), (46 + k * 5, 84)]), HORN, base=4, grad=0)
    # Hals und Kopf liegt auf
    p.add(p.taper([(66, 56), (52, 62), (40, 66)], 18, 14, 20), SCALE, base=3)
    p.add(p.ell(30, 66, 18, 11) | p.poly([(2, 70), (18, 60), (30, 74), (6, 77)]), SCALE, base=3, tex=.05)
    p.add(p.poly([(6, 74), (26, 74), (34, 78), (10, 79)]), BELLY, base=2, grad=0)      # Kiefer
    p.add(p.taper([(38, 60), (50, 50), (60, 44)], 4, 1.2, 20), HORN, base=3)
    p.add(p.taper([(30, 61), (36, 52), (40, 46)], 3.2, 1, 20), HORN, base=3)
    p.add(p.poly([(22, 62), (26, 56), (30, 62)]), HORN, base=3, grad=0)
    # geschlossenes Auge, Nüstern glühen
    p.glow(p.line([(30, 67), (34, 68), (38, 67)], 1), "#0e0818")
    p.glow(p.line([(30, 66), (38, 66)], 1), "#8270c8")
    p.glow(p.ell(9, 71, 1.6, 1.2), "#ff8a3a" if f else "#c8501e")
    # Rauch-Kringel
    for k in range(3):
        y = 66 - k * 5 - f * 2
        p.dot(6 - k * 2, y, "#a89ab8", 140 - k * 30)
        p.dot(5 - k * 2, y - 1, "#a89ab8", 110 - k * 30)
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
    return p.render()


# ------------------------------------------------------------------ 8 Kristall-Wal
def wal(f):
    p = Pic(W, H, seed=18)
    tail = -5 if f else 4
    # Schwanzflosse
    p.add(p.poly([(122, 44), (146, 30 + tail), (158, 28 + tail), (148, 46 + tail * .4), (158, 64 - tail), (146, 64 - tail), (122, 56)]), WHALE, base=2, tex=.05)
    # Körper
    body = p.ell(74, 50, 58, 22) | p.poly([(100, 36), (128, 44), (128, 56), (100, 66)])
    p.add(body, WHALE, base=3, tex=.05)
    # heller Bauch mit Furchen
    belly = p.ell(70, 62, 50, 9) & body
    p.add(belly, ["#24406a", "#3a6494", "#5a8ebc", "#86b8dc", "#b4dcf2"], base=3, grad=0)
    for k in range(5):
        p.mark(p.line([(28 + k * 4, 61 + k * .6), (110 - k * 4, 62 + k * .6)], 1) & belly, -1)
    # Facetten im Körper (Kristall)
    for k in range(6):
        p.mark(p.line([(30 + k * 16, 34), (22 + k * 16, 60)], 1) & body & ~belly, 1)
    # Brustflosse
    p.add(p.poly([(58, 60), (70, 78 - (2 if f else 0)), (82, 74), (78, 60)]), WHALE, base=2)
    # Kristallzacken auf dem Rücken
    for i in range(8):
        x = 34 + i * 11
        hgt = 12 + (i % 3) * 5
        y = 34 - math.sin(i / 7 * math.pi) * 4
        p.add(p.poly([(x - 4, y + 4), (x + 1, y - hgt), (x + 5, y + 4)]), ICE, base=3 + (i % 2), grad=.2)
        p.mark(p.line([(x + 1, y - hgt + 2), (x + 1, y + 2)], 1), 1)
    # Auge, Maul
    p.glow(p.circ(34, 48, 3.2), "#0a1424")
    p.glow(p.circ(34, 47.5, 2), "#c4f0ff")
    p.dot(33, 47, "#ffffff")
    p.glow(p.line([(16, 54), (28, 57), (44, 56)], 1), "#0e1a34")
    # Glitzer
    for i in range(7):
        x, y = 40 + i * 13, 38 + (i * 7) % 20
        if (i + f) % 2:
            p.dot(x, y, "#ffffff")
    # Luftblasen
    for k in range(4):
        p.glow(p.circ(20 - k, 40 - k * 7 - f * 3, 1.6 - k * .2, ) & ~p.circ(20 - k, 40 - k * 7 - f * 3, .7), "#a8e4ff", 200)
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


# ------------------------------------------------------------------ 11 Gefallener Stern
def star_mask(p, cx, cy, r0, r1, n=5, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        r = r0 if i % 2 == 0 else r1
        a = rot + i / (n * 2) * math.tau
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return p.poly(pts)


def stern(f):
    p = Pic(W, H, seed=21)
    # Krater mit Rand
    p.add(p.ell(80, 82, 74, 14), CRATER, base=3, tex=.2)
    p.add(p.ell(80, 82, 62, 9), CRATER, base=1, tex=.15, grad=0, rim=False)
    for (x, y, r) in ((14, 78, 6), (26, 72, 5), (140, 74, 7), (150, 82, 5), (40, 90, 4), (122, 90, 5)):
        p.add(p.ell(x, y, r, r * .7), CRATER, base=3, tex=.1)
    # glühende Risse
    for k in range(7):
        a = k / 7 * math.tau + .3
        pts = [(80 + math.cos(a) * (12 + s * 7), 80 + math.sin(a) * (3 + s * 1.5)) for s in range(6)]
        p.glow(p.line(pts, 1) & p.ell(80, 82, 70, 12), "#ffcc66" if (k + f) % 2 else "#ff9a3a")
    # Stern
    p.add(star_mask(p, 80, 56, 22, 10, rot=-math.pi / 2 + .25), ["#5a3a08", "#9a6a10", "#d8a020", "#ffd040", "#ffee90", "#fffbe0"], base=4, grad=.2)
    p.add(star_mask(p, 80, 56, 12, 6, rot=-math.pi / 2 + .25), ["#d8a020", "#ffd040", "#ffee90", "#fffbe0", "#ffffff"], base=3, grad=0, rim=False, sep=False)
    # Gesicht: schläft und lächelt
    p.glow(p.line([(74, 55), (77, 56)], 1) | p.line([(83, 56), (86, 55)], 1), "#8a5a10")
    p.glow(p.line([(78, 60), (80, 61), (82, 60)], 1), "#8a5a10")
    # Strahlen pulsieren
    ln = 30 if f else 26
    for k in range(8):
        a = k / 8 * math.tau + (.2 if f else 0)
        p.glow(p.line([(80 + math.cos(a) * 24, 56 + math.sin(a) * 24), (80 + math.cos(a) * ln, 56 + math.sin(a) * ln)], 1), "#fff2a0", 200)
    # Funken
    for i in range(12):
        x = 30 + (i * 53) % 100
        y = 14 + (i * 31 + f * 7) % 50
        p.dot(x, y, "#fff2a0", 230 if (i + f) % 2 else 120)
    return p.render()


# ------------------------------------------------------------------ 12 Ur-Schildkröte
def schildkroete(f):
    p = Pic(W, H, seed=22)
    hb = 1 if f else 0
    p.add(p.ell(78, 98, 76, 8), ROCK, base=1, tex=.25, grad=0)
    # Beine
    for (x, y) in ((38, 80), (66, 84), (100, 84), (124, 80)):
        p.add(p.ell(x, y, 9, 10) | p.rect(x - 9, y, x + 9, y + 10), SKIN, base=3, tex=.1)
        for k in range(3):
            p.add(p.ell(x - 5 + k * 5, y + 10, 2, 1.4), HORN, base=3, grad=0)
    # Kopf und Hals
    p.add(p.taper([(120, 66), (136, 62 + hb), (146, 60 + hb)], 14, 12, 20), SKIN, base=3, tex=.08)
    p.add(p.ell(148, 60 + hb, 10, 8), SKIN, base=3)
    p.glow(p.line([(149, 57 + hb), (153, 57 + hb)], 1), "#1a2410")       # müdes Auge
    p.glow(p.line([(150, 64 + hb), (156, 63 + hb)], 1), "#1a2410")
    # Panzer
    shell = p.ell(78, 64, 56, 30) & (p.Y < 78)
    p.add(shell, SHELL, base=3, tex=.06)
    p.add(p.ell(78, 78, 58, 5), ["#2a2410", "#4a3e1c", "#6e5c2a", "#94803c", "#b8a258"], base=3, grad=0)  # Rand
    # Panzer-Platten (Sechsecke)
    for (cx, cy) in ((50, 60), (78, 52), (106, 60), (64, 70), (92, 70), (36, 72), (120, 72)):
        hexm = p.poly([(cx + 11 * math.cos(a), cy + 7 * math.sin(a)) for a in [k / 6 * math.tau for k in range(6)]])
        ring = hexm & ~p.poly([(cx + 9 * math.cos(a), cy + 5.4 * math.sin(a)) for a in [k / 6 * math.tau for k in range(6)]])
        p.mark(ring & shell, -2)
    # Wald oben: Bäume, Gras, Häuschen
    p.add(p.ell(78, 37, 44, 6) & (p.Y < 40), MOSS, base=3, grad=0)
    sway = 1 if f else 0
    for (x, hgt, r) in ((44, 16, 7), (56, 22, 8), (100, 20, 8), (114, 14, 6), (70, 14, 6)):
        p.add(p.rect(x - 1, 36 - hgt + r, x + 2, 38), WOOD, base=3, grad=0)
        p.add(p.circ(x + sway, 36 - hgt, r) | p.circ(x + sway - r * .6, 36 - hgt + r * .5, r * .7) | p.circ(x + sway + r * .6, 36 - hgt + r * .5, r * .7), LEAF, base=3, tex=.1)
    # Häuschen
    p.add(p.rect(80, 22, 92, 34), ["#3a2418", "#5a3a26", "#7a5034", "#9a6844", "#b88458"], base=3)
    p.add(p.poly([(78, 23), (86, 14), (94, 23)]), ["#3a1010", "#6a1e1a", "#9a2e26", "#c44a3a", "#e07058"], base=3)
    p.glow(p.rect(83, 25, 86, 28), "#ffd890")
    p.add(p.rect(89, 15, 91, 20), CITY, base=3, grad=0)
    p.dot(90, 12 - f, "#b8b0c0", 150)
    p.dot(89, 9 - f, "#b8b0c0", 100)
    # Glühwürmchen im Wald
    for i in range(5):
        p.dot(46 + i * 15, 18 + (i * 7 + f * 3) % 12, "#c8ff9a", 220)
    return p.render()


# ------------------------------------------------------------------ 13 Steinernes Auge
def waechter(f):
    p = Pic(W, H, seed=23)
    closed = f == 1
    # Steinplatte, eingelassen in Fels
    p.add(p.ell(80, 50, 62, 40), ROCK_W, base=3, tex=.14)
    p.mark(p.ell(80, 50, 62, 40, hole=.86), -1)
    for k in range(10):     # Risse und Kerben
        a = k / 10 * math.tau
        p.mark(p.line([(80 + math.cos(a) * 46, 50 + math.sin(a) * 30), (80 + math.cos(a + .08) * 58, 50 + math.sin(a + .08) * 37)], 1), -1)
    # Brauen-Wulst
    p.add(p.poly([(42, 30), (80, 22), (118, 28), (116, 34), (80, 30), (44, 36)]), ROCK_W, base=4)
    # Augenhöhle
    p.add(p.ell(80, 48, 30, 16), ["#0e0a12", "#1a141e", "#2a2230", "#3a3044"], base=1, grad=0, rim=False)
    if closed:
        p.add(p.ell(80, 48, 29, 15) & (p.Y < 49), ROCK_W, base=3)
        p.add(p.ell(80, 49, 29, 3) & (p.Y > 47), ROCK_W, base=2, grad=0)
        p.glow(p.line([(52, 49), (80, 51), (108, 49)], 1), "#ff6a8a", 180)
    else:
        p.add(p.ell(80, 48, 26, 13), WHITE, base=3, grad=.25)
        p.add(p.circ(80, 47, 11), EYE_RED, base=3, grad=.2)
        p.mark(p.circ(80, 47, 11) & ~p.circ(80, 47, 9.5), -1)
        p.glow(p.ell(80, 47, 3, 7), "#12040a")          # Schlitz-Pupille
        p.glow(p.circ(75, 42, 2), "#ffffff")
        p.dot(84, 51, "#ffd0dc")
        # Lider
        p.add(p.ell(80, 48, 30, 16) & ~p.ell(80, 48, 27, 13.5) & (p.Y < 48), ROCK_W, base=3)
    # Runen unten
    for i in range(6):
        x = 36 + i * 17
        y = 80 - abs(i - 2.5) * 2
        p.glow(p.rect(x, y, x + 6, y + 1) | p.rect(x + 2, y - 2, x + 4, y + 3), "#ff6a8a" if (i + f) % 2 == 0 else "#c03a5a")
    # Ranken
    for k in range(3):
        x = 24 + k * 50
        p.add(p.taper([(x, 12 + k * 4), (x + 6, 30), (x + 2, 44)], 2, 1, 18), MOSS, base=3, grad=0, sep=False)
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
CORAL = ["#3a0e1e", "#6e1c34", "#a8304a", "#e0506a", "#ff8a96", "#ffc4c4"]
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
