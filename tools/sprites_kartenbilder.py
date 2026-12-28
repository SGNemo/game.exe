"""Runde 42 (Wunsch der Person: Karten schöner, nicht billig, kein Detailverlust): eigene Kartenbilder.

Zwölf Karten zeigten bisher ein winziges Spiel-Bildchen (Nagel 6x6, Kugel/Erz 8x8, Block 16x16), groß aufgeblasen.
Hier bekommt jede ein eigenes Bild in Fenstergröße (26x20) im Spiel-Stil: dunkler Rand, Licht oben links,
3-4 Töne je Material, kleine Glanzlichter. Sheet `card_art`, Animation = Karten-Id. Fehlt ein Bild, nimmt das Spiel
das alte Bildchen (`alt` in src/data/cards.ts).
Läuft in make_sprites.main() nach sprites_bloecke2.
"""
import math
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402

W, H = 26, 20

# Zeichen -> Farbe. Je Material eine Leiter hell..dunkel.
PAL = {
    'O': '#120c1c', 'w': '#fff6dc',
    # Gold
    'Y': '#fff3a8', 'y': '#ffd04d', 'n': '#d08a2a', 'N': '#8a5418',
    # Metall
    'm': '#e2e0ee', 'M': '#a8a6bc', 'k': '#6c6a84', 'K': '#3e3c52',
    # Holz
    'H': '#c88a52', 'h': '#9a6236', 'v': '#64391e',
    # Rot
    'R': '#ff8a7a', 'r': '#e04a4a', 'x': '#8e2430',
    # Grün
    'G': '#c8f59a', 'g': '#6cc85a', 'j': '#2f8a4a', 'J': '#1c5a3a',
    # Bombe/dunkel
    '4': '#6a6484', '3': '#46405e', '2': '#2c283e', '1': '#1c1828',
    # Papier
    'P': '#f4e4bc', 'p': '#d8bf8a', 'q': '#a8875a',
    # Feuer/Funken
    'F': '#fff1b8', 'f': '#ffb040', 'e': '#f06a2a',
    # Kristall (türkis)
    'C': '#e0fffa', 'c': '#7ae8d8', 'd': '#2e9aa6', 'D': '#1a5a6a',
    # Eule (braun/creme) und Nacht
    'B': '#e8cfa0', 'b': '#b08a5a', 'u': '#7a5636', 'U': '#4a3222',
    'S': '#c8d4ff', 's': '#7a86c8',
    # Rosa
    'Q': '#ffc0dc', 'z': '#f070a8',
    # Runde 48 Weltkarten: Amethyst, Stein, dunkles Rosenrot
    'A': '#efe2ff', 'a': '#b890ff', 'i': '#7c56d4', 'I': '#48308c',
    'L': '#9a92aa', 'l': '#6a6280',
    'Z': '#b8357a', '9': '#6e1e4a',
}


def hexc(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def to_img(g):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = im.load()
    for y in range(H):
        for x in range(W):
            ch = g.a[y][x]
            if ch != '.':
                px[x, y] = hexc(PAL[ch])
    return im


def ball(g, cx, cy, r, ramp, spec='w'):
    """Kugel mit Licht oben links: ramp = (hell, mittel, dunkel[, ganz dunkel])."""
    for y in range(-r - 1, r + 2):
        for x in range(-r - 1, r + 2):
            d = math.hypot(x, y)
            if d > r + .35:
                continue
            nx, ny = x / (r + .5), y / (r + .5)
            lum = -nx * .55 - ny * .65 + math.sqrt(max(0, 1 - nx * nx - ny * ny)) * .5
            k = 0 if lum > .55 else 1 if lum > .1 else 2
            if len(ramp) > 3 and d > r - .8 and (x + y) > 0:
                k = 3
            g.p(cx + x, cy + y, ramp[min(k, len(ramp) - 1)])
    g.p(cx - r // 2, cy - r // 2, spec)
    if r >= 4:
        g.p(cx - r // 2 + 1, cy - r // 2, spec)


def poly(g, pts, c):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    for y in range(min(ys), max(ys) + 1):
        for x in range(min(xs), max(xs) + 1):
            inside = False
            j = len(pts) - 1
            for i in range(len(pts)):
                xi, yi = pts[i]; xj, yj = pts[j]
                if (yi > y + .5) != (yj > y + .5) and x + .5 < (xj - xi) * (y + .5 - yi) / (yj - yi) + xi:
                    inside = not inside
                j = i
            if inside:
                g.p(x, y, c)


def sparkle(g, x, y, c='w', arm='Y'):
    g.p(x, y, c)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        if g.g(x + dx, y + dy) == '.':
            g.p(x + dx, y + dy, arm)


def finish(g):
    g.out()
    return to_img(g)


# ---------------------------------------------------------------- Nägel
def peg(g, cx, cy, ramp, r=3):
    # Nagel: runder Kopf auf kurzem Stift, Schatten rechts unten
    g.r(cx, cy + r, 1, 3, 'k'); g.p(cx + 1, cy + r, 'K'); g.p(cx + 1, cy + r + 1, 'K')
    ball(g, cx, cy, r, ramp)


def doppel():
    g = G(W, H)
    # Holzleiste unten, zwei goldene Nägel, eine Kugel prallt dazwischen mit zwei Funken (doppelt)
    g.r(1, 15, 24, 3, 'h'); g.r(1, 15, 24, 1, 'H'); g.r(1, 17, 24, 1, 'v')
    for x in (4, 11, 18): g.p(x, 16, 'v')
    peg(g, 7, 9, ('Y', 'y', 'n', 'N'), 3)
    peg(g, 18, 9, ('Y', 'y', 'n', 'N'), 3)
    ball(g, 12, 3, 2, ('m', 'M', 'k'))
    for (x, y) in ((10, 6), (14, 6)): g.p(x, y, 'M')
    sparkle(g, 3, 4); sparkle(g, 22, 3)
    g.p(7, 9, 'w')
    return finish(g)


def teiler():
    g = G(W, H)
    g.r(1, 16, 24, 2, 'h'); g.r(1, 16, 24, 1, 'H')
    peg(g, 12, 9, ('c', 'd', 'D'), 3)
    # Eine Kugel kommt von oben und teilt sich in zwei
    ball(g, 12, 2, 1, ('m', 'M', 'k'))
    for (x, y) in ((8, 8), (7, 9), (6, 11), (16, 8), (17, 9), (18, 11)):
        g.p(x, y, 'M')
    ball(g, 4, 13, 2, ('m', 'M', 'k'))
    ball(g, 20, 13, 2, ('m', 'M', 'k'))
    g.p(12, 6, 'C'); g.p(11, 6, 'c'); g.p(13, 6, 'c')
    return finish(g)


def magnet():
    g = G(W, H)
    # Hufeisen-Magnet (rot, silberne Pole), zieht eine Kugel mit Feldlinien
    for y in range(3, 17):
        for x in range(2, 16):
            d = math.hypot(x - 8.5, (y - 9.5) * 1.05)
            if 3.2 < d < 7.2 and x <= 9 or (x > 9 and (3 <= y <= 6 or 13 <= y <= 16) and x < 15):
                g.p(x, y, 'r')
    # Licht oben, Schatten unten
    for x in range(2, 16):
        for y in range(3, 17):
            if g.g(x, y) == 'r':
                if g.g(x, y - 1) == '.' or g.g(x - 1, y) == '.': g.p(x, y, 'R')
                elif g.g(x, y + 1) == '.': g.p(x, y, 'x')
    g.r(13, 3, 3, 4, 'm'); g.r(13, 13, 3, 4, 'm')
    g.r(13, 6, 3, 1, 'M'); g.r(13, 16, 3, 1, 'M'); g.p(13, 3, 'w'); g.p(13, 13, 'w')
    for (x, y) in ((18, 5), (19, 7), (19, 13), (18, 15)):
        g.p(x, y, 'z')
    ball(g, 22, 10, 2, ('m', 'M', 'k'))
    for y in (8, 10, 12): g.p(18, y, 'Q')
    return finish(g)


# ---------------------------------------------------------------- Kugeln
def goldkugel():
    g = G(W, H)
    ball(g, 12, 10, 7, ('Y', 'y', 'n', 'N'))
    # Ring-Muster (Prägung) und Glanz
    for a in range(0, 360, 30):
        x = 12 + round(math.cos(math.radians(a)) * 4.5); y = 10 + round(math.sin(math.radians(a)) * 4.5)
        if g.g(x, y) in 'yn': g.p(x, y, 'n' if g.g(x, y) == 'y' else 'N')
    g.p(9, 6, 'w'); g.p(8, 7, 'w'); g.p(10, 6, 'Y'); g.p(8, 8, 'Y')
    sparkle(g, 21, 4); sparkle(g, 3, 15, 'Y', 'y')
    # kleine x5-Münzen
    ball(g, 22, 15, 2, ('Y', 'y', 'n'))
    return finish(g)


def bombenkugel():
    g = G(W, H)
    ball(g, 11, 11, 7, ('4', '3', '2', '1'))
    g.p(8, 7, 'm'); g.p(7, 8, 'M'); g.p(9, 7, 'M')
    # Kappe und Zündschnur mit Funke
    g.r(14, 3, 4, 3, 'k'); g.r(14, 3, 4, 1, 'M')
    g.l(17, 2, 19, 0, 'p'); g.p(18, 1, 'q')
    sparkle(g, 20, 1, 'F', 'f'); g.p(21, 2, 'e'); g.p(22, 0, 'f')
    # drei Fächer-Striche unten rechts (zählt 3 Fächer)
    for i, x in enumerate((19, 21, 23)):
        g.r(x, 13 + i % 2, 1, 5 - i % 2, 'z')
    return finish(g)


def springkugel():
    g = G(W, H)
    # grüne Gummikugel über einer Feder, Bewegungs-Bögen
    for i in range(4):
        y = 14 + i
        g.r(9, y, 7, 1, 'M' if i % 2 else 'm'); g.p(8 + (i % 2) * 8, y, 'k')
    g.r(7, 18, 11, 1, 'k')
    ball(g, 12, 6, 5, ('G', 'g', 'j', 'J'))
    g.l(8, 4, 16, 4, 'G') if False else None
    for x in range(8, 17):
        if g.g(x, 6) in 'gj': g.p(x, 6, 'G' if x < 12 else 'g')
    for (x, y) in ((2, 9), (3, 6), (5, 3), (22, 9), (21, 6), (19, 3)):
        g.p(x, y, 'G')
    return finish(g)


# ---------------------------------------------------------------- Sonstiges
def eule():
    g = G(W, H)
    # Ast unten, Eule mit großen Augen, Mondsichel oben rechts
    g.r(1, 16, 24, 2, 'h'); g.r(1, 16, 24, 1, 'H'); g.p(20, 15, 'g'); g.p(21, 14, 'g'); g.p(4, 15, 'g')
    for y in range(4, 16):
        for x in range(5, 19):
            if ((x - 11.5) / 6.3) ** 2 + ((y - 10.5) / 6.2) ** 2 <= 1:
                g.p(x, y, 'u' if x < 12 else 'U')
    # Ohren
    g.p(7, 3, 'u'); g.p(6, 2, 'u'); g.p(16, 3, 'U'); g.p(17, 2, 'U')
    # Brust hell mit Federn
    for y in range(10, 16):
        for x in range(9, 15):
            if ((x - 11.5) / 3.3) ** 2 + ((y - 13) / 3.2) ** 2 <= 1:
                g.p(x, y, 'B' if (x + y) % 3 else 'b')
    # Augen: große Scheiben
    for cx in (9, 14):
        for y in range(5, 10):
            for x in range(cx - 2, cx + 3):
                if math.hypot(x - cx, y - 7) <= 2.3:
                    g.p(x, y, 'P')
        g.p(cx, 7, 'O'); g.p(cx, 8, 'O'); g.p(cx - 1, 7, 'O'); g.p(cx - 1, 6, 'w')
    g.p(11, 9, 'f'); g.p(12, 9, 'f'); g.p(11, 10, 'e')
    # Füße auf dem Ast
    for x in (9, 10, 13, 14): g.p(x, 16, 'f')
    # Mond
    for y in range(0, 7):
        for x in range(19, 26):
            if math.hypot(x - 22, y - 3) <= 3 and math.hypot(x - 23.5, y - 2) > 2.2:
                g.p(x, y, 'S' if x < 22 else 's')
    return finish(g)


def klee():
    g = G(W, H)
    # Vierblättriges Kleeblatt, jedes Blatt herzförmig mit Licht und Mittelrippe, Tautropfen
    def leaf(cx, cy, ax, ay):
        for y in range(-4, 5):
            for x in range(-4, 5):
                px, py = cx + x, cy + y
                a = math.hypot(x - ax * 1.2 + ay * 1.4, y - ay * 1.2 - ax * 1.4) <= 2.4
                b = math.hypot(x - ax * 1.2 - ay * 1.4, y - ay * 1.2 + ax * 1.4) <= 2.4
                c = abs(x - ax * 1.5) + abs(y - ay * 1.5) <= 2.5
                if a or b or c:
                    lit = (x + y) < 0
                    g.p(px, py, 'G' if lit and (x + y) < -3 else 'g' if lit or (x + y) < 2 else 'j')
        for k in range(1, 4):
            g.p(cx + ax * k, cy + ay * k, 'j')
    cx, cy = 12, 9
    for ax, ay in ((0, -1), (1, 0), (0, 1), (-1, 0)):
        leaf(cx + ax * 3, cy + ay * 3, ax, ay)
    g.r(cx - 1, cy - 1, 3, 3, 'g'); g.p(cx, cy, 'J')
    # Stiel
    g.l(13, 13, 15, 19, 'j'); g.l(14, 13, 16, 19, 'J')
    # Tautropfen
    g.p(8, 5, 'C'); g.p(8, 6, 'c'); g.p(7, 6, 'w')
    sparkle(g, 22, 3, 'w', 'Q'); sparkle(g, 3, 15, 'w', 'Q')
    return finish(g)


def schatz():
    g = G(W, H)
    # Aufgerollte Schatzkarte: Papier mit Rollen links/rechts, gepunkteter Weg, rotes X
    g.r(4, 3, 18, 14, 'P')
    for y in range(3, 17):
        g.p(4, y, 'p'); g.p(21, y, 'p')
        if y % 4 == 0: g.p(12, y, 'p')
    for x in range(4, 22):
        g.p(x, 16, 'p')
        if (x * 3) % 7 == 0: g.p(x, 3, 'p')
    # Rollen
    for (x0, x1) in ((1, 4), (21, 24)):
        g.r(x0, 2, 3, 16, 'p'); g.r(x0, 2, 1, 16, 'P'); g.r(x0 + 2, 2, 1, 16, 'q')
        g.p(x0 + 1, 1, 'q'); g.p(x0 + 1, 18, 'q')
    # Landschaft: kleine Berge, Wasser
    for (x, y) in ((7, 6), (6, 7), (8, 7), (5, 8), (9, 8)): g.p(x, y, 'q')
    for x in range(14, 20): g.p(x, 14, 's')
    for x in range(15, 19): g.p(x, 13, 'S')
    # Weg
    for (x, y) in ((7, 11), (9, 12), (11, 11), (13, 10), (15, 9)): g.p(x, y, 'x')
    # X
    for k in range(-1, 2):
        g.p(17 + k, 7 + k, 'r'); g.p(17 + k, 7 - k, 'r')
    g.p(16, 6, 'R')
    # Palme
    g.p(9, 4, 'g'); g.p(8, 4, 'g'); g.p(10, 4, 'g'); g.p(9, 5, 'h')
    return finish(g)


# ---------------------------------------------------------------- Werkzeuge
def diamant():
    g = G(W, H)
    # Spitzhacke mit Diamant-Spitze (türkise Kristall-Zähne)
    g.l(5, 18, 15, 6, 'h'); g.l(6, 18, 16, 6, 'v'); g.l(5, 17, 14, 6, 'H')
    # Kopf: gebogenes Metall
    for x in range(6, 22):
        y = 5 - round(math.sin((x - 6) / 15 * math.pi) * 3)
        g.p(x, y + 3, 'M'); g.p(x, y + 4, 'k'); g.p(x, y + 2, 'm')
    # Kristall-Zähne an beiden Enden
    for (x, y, s) in ((4, 8, -1), (22, 8, 1)):
        g.p(x, y, 'C'); g.p(x + s, y + 1, 'c'); g.p(x, y + 1, 'c'); g.p(x, y + 2, 'd'); g.p(x + s, y + 2, 'D')
        g.p(x - s, y - 1, 'c')
    g.r(14, 6, 3, 3, 'K'); g.p(14, 6, 'k')
    sparkle(g, 2, 4, 'C', 'c'); sparkle(g, 24, 13, 'C', 'c')
    return finish(g)


def gluecksbiss():
    g = G(W, H)
    # Krümel-Zähne beißen in einen Block, Glücksstern (Volltreffer)
    g.r(9, 7, 13, 12, '3'); g.r(9, 7, 13, 1, '4'); g.r(9, 7, 1, 12, '4'); g.r(21, 8, 1, 11, '2'); g.r(10, 18, 12, 1, '2')
    for (x, y) in ((12, 10), (16, 13), (19, 9), (13, 15)): g.p(x, y, '2')
    # Biss-Loch links oben am Block
    for (x, y) in ((9, 7), (10, 7), (9, 8), (11, 7), (9, 9), (10, 8)): g.p(x, y, '.')
    g.l(11, 8, 9, 10, '1')
    # Riss
    g.l(14, 9, 16, 12, '1'); g.l(16, 12, 15, 15, '1')
    # Glücksstern
    star = ["..Y..", ".YyY.", "YYyYY", ".yYy.", "y...y"]
    g.rows(2, 1, [r.replace('.', ' ') for r in star])
    sparkle(g, 8, 3, 'w', 'Y'); sparkle(g, 23, 4, 'Y', 'y')
    for (x, y) in ((6, 9), (5, 11), (7, 12)): g.p(x, y, 'P')
    return finish(g)


def goldhammer():
    g = G(W, H)
    # Goldener Hammer, schräg, mit Glanz und kleinen Loot-Funken
    g.l(6, 18, 14, 9, 'h'); g.l(7, 18, 15, 9, 'v'); g.l(5, 18, 13, 9, 'H')
    g.r(5, 17, 3, 2, 'v')
    # Kopf
    poly(g, [(9, 3), (20, 3), (22, 5), (22, 10), (9, 10)], 'y')
    g.r(9, 3, 12, 1, 'Y'); g.r(9, 3, 1, 8, 'Y'); g.r(10, 10, 13, 1, 'n'); g.r(22, 5, 1, 6, 'n')
    g.r(14, 4, 2, 6, 'n'); g.p(14, 4, 'y')
    g.p(10, 4, 'w'); g.p(11, 4, 'w')
    sparkle(g, 3, 4, 'w', 'Y'); sparkle(g, 24, 15, 'Y', 'y'); g.p(19, 15, 'y')
    return finish(g)


def kette():
    g = G(W, H)
    # Drei Blöcke in einer Reihe, Risse laufen von einem zum nächsten, Funken dazwischen
    for i, x in enumerate((1, 9, 17)):
        g.r(x, 8, 8, 8, '3'); g.r(x, 8, 8, 1, '4'); g.r(x, 8, 1, 8, '4'); g.r(x + 7, 9, 1, 7, '2'); g.r(x + 1, 15, 7, 1, '2')
        if i:
            g.l(x, 11, x + 3, 13, '1'); g.l(x + 3, 13, x + 2, 15, '1')
        if i == 2:
            g.l(x + 4, 9, x + 6, 12, '1')
    # Funken an den Fugen
    sparkle(g, 9, 6, 'F', 'f'); sparkle(g, 17, 5, 'F', 'f'); g.p(13, 4, 'e'); g.p(21, 3, 'f')
    # erster Block zerbröselt: Brocken fallen
    for (x, y) in ((2, 17), (5, 18), (7, 17)): g.p(x, y, '3')
    sparkle(g, 4, 5, 'F', 'f')
    return finish(g)


# ---------------------------------------------------------------- Runde 48: Weltkarten (eine je Welt)
def crystal(g, cx, top, base, hw, slope=0.0):
    """Kristall-Nadel: Spitze oben, linke Fläche im Licht, rechte im Schatten, Kante dunkel."""
    for y in range(top, base + 1):
        w = min(hw, (y - top) * 0.75 + 0.5)
        c = cx + slope * (base - y)
        x0, x1 = round(c - w), round(c + w)
        for x in range(x0, x1 + 1):
            dx = x - c
            col = 'A' if dx < -w / 3 else 'a' if dx <= w / 4 else 'i'
            if x == x1 and w >= 1.5:
                col = 'I'
            g.p(x, y, col)
        # Mittelkante als feine helle Linie, ab und zu ein Funkeln im Kristall
        if y > top + 2 and (y - top) % 4 == 1:
            g.p(round(c - w / 3), y, 'w')
    g.p(round(cx + slope * (base - top)), top, 'A')


def w_amethyst():
    g = G(W, H)
    # Felsbrocken als Sockel
    g.d(13, 17, 10, 2, 'l', lambda x, y: 'L' if y < 0 and x < 4 else '3' if y > 0 and x > 2 else 'l')
    for x in (6, 10, 15, 19):
        g.p(x, 17, '3')
    # drei Kristall-Nadeln, die mittlere am größten
    crystal(g, 6.5, 6, 15, 2.2, -0.22)
    crystal(g, 19.5, 5, 15, 2.2, 0.22)
    crystal(g, 13, 1, 16, 3.2)
    # kleine Kristalle am Fuß
    crystal(g, 9.5, 12, 16, 1.2, -0.3)
    crystal(g, 16.5, 12, 16, 1.2, 0.3)
    # Klang: gepunktete Bögen laufen nach außen
    for x0, sgn in ((2, -1), (23, 1)):
        for k, y in enumerate(range(5, 13)):
            if k % 3 != 2:
                g.p(x0 + sgn * (1 if 7 <= y <= 10 else 0), y, 'a' if k % 2 else 'S')
    for x, y in ((0, 7), (0, 9), (25, 6), (25, 9)):
        g.p(x, y, 's')
    sparkle(g, 9, 2, 'w', 'a')
    return finish(g)


def stone_block(g, x, y, w, h, ramp=('L', 'l', '3', '2')):
    """Runder Steinblock: Licht oben links, Schatten unten rechts, ein paar Risse."""
    g.r(x + 1, y, w - 2, h, ramp[1]); g.r(x, y + 1, w, h - 2, ramp[1])
    g.r(x + 1, y, w - 2, 1, ramp[0]); g.r(x, y + 1, 1, h - 3, ramp[0])
    g.r(x + 1, y + h - 1, w - 2, 1, ramp[2]); g.r(x + w - 1, y + 2, 1, h - 3, ramp[2])
    g.p(x + w - 2, y + h - 2, ramp[3])


def w_gold():
    g = G(W, H)
    # vier Blöcke: oben links reines Gold, das Gold kriecht in die Nachbarn
    stone_block(g, 2, 1, 10, 8, ('Y', 'y', 'n', 'N'))
    for x, y in ((4, 3), (8, 5), (6, 6)):
        g.p(x, y, 'n')
    g.p(4, 2, 'w'); g.p(5, 2, 'Y')
    stone_block(g, 13, 1, 10, 8)
    stone_block(g, 2, 10, 10, 8)
    stone_block(g, 13, 10, 10, 8)
    # Goldadern von der Kante des Goldblocks hinein
    for pts in (((13, 3), (15, 4), (16, 3), (18, 5), (19, 5)), ((13, 6), (14, 7), (16, 7)),
                ((4, 10), (5, 12), (4, 13), (6, 15)), ((8, 10), (8, 12), (9, 13)),
                ((13, 10), (14, 11), (15, 11))):
        for a, b in zip(pts, pts[1:]):
            g.l(a[0], a[1], b[0], b[1], 'y')
        g.p(pts[0][0], pts[0][1], 'Y')
    for x, y in ((16, 4), (5, 14), (18, 6)):
        g.p(x, y, 'n')
    # Funken springen über
    sparkle(g, 12, 0, 'w', 'Y'); sparkle(g, 12, 9, 'Y', 'y'); sparkle(g, 23, 0, 'Y', 'y')
    g.p(20, 13, 'y'); g.p(18, 15, 'Y')
    return finish(g)


def w_tuerkis():
    g = G(W, H)
    cx, cy = 13, 13
    # Muschel: Fächer mit Rippen, Licht oben links
    for y in range(2, 14):
        for x in range(3, 24):
            d = math.hypot(x - cx, (y - cy) * 1.05)
            if d > 10.2:
                continue
            a = math.atan2(cy - y, x - cx)
            band = int(a / (math.pi / 9))
            edge = d > 9.2
            if edge and (a % (math.pi / 9)) < 0.07:
                continue  # Wellenkante zwischen den Rippen
            col = 'P' if band % 2 == 0 else 'p'
            if x > cx + 3 and col == 'p':
                col = 'q'
            if edge:
                col = 'q' if x > cx else 'p'
            g.p(x, y, col)
    # Rippen als dunkle Linien vom Scharnier nach außen
    for k in range(1, 9):
        a = k * math.pi / 9
        for r in range(4, 10):
            x, y = round(cx + math.cos(a) * r), round(cy - math.sin(a) * r / 1.05)
            if g.g(x, y) != '.':
                g.p(x, y, 'q' if x <= cx + 3 else 'b')
    for x in range(9, 18):
        g.p(x, 13, 'q')
    g.r(11, 14, 5, 2, 'p'); g.p(11, 15, 'q'); g.p(15, 15, 'q')
    g.p(9, 5, 'w'); g.p(10, 4, 'w')
    # Perle am Scharnier
    ball(g, 13, 11, 2, ('C', 'c', 'd'))
    # Wellen unten
    for x in range(0, W):
        top = 16 + round(math.sin(x * 0.75) * 0.9)
        for y in range(top, H):
            g.p(x, y, 'C' if y == top else 'c' if y == top + 1 else 'd' if y < 19 else 'D')
    # Blasen
    for x, y in ((3, 4), (2, 7), (22, 3), (23, 6)):
        g.p(x, y, 'C')
    g.p(4, 5, 'c'); g.p(21, 4, 'c')
    return finish(g)


def w_rosen():
    g = G(W, H)
    # Ranke: kringelt sich von unten links nach oben, mit Dornen und Blättern
    path = [(1, 19), (3, 17), (5, 16), (7, 16), (9, 15), (10, 13), (12, 12), (13, 12)]
    for a, b in zip(path, path[1:]):
        g.l(a[0], a[1], b[0], b[1], 'j')
    for x, y in ((4, 18), (6, 17), (8, 17)):
        g.p(x, y, 'J')
    for x, y in ((4, 15), (8, 14), (11, 14)):
        g.p(x, y, 'G')  # Dornen
    g.l(18, 19, 21, 16, 'j'); g.l(21, 16, 23, 16, 'j'); g.p(22, 15, 'G')
    for cx, cy, rx in ((4, 13, 2), (20, 14, 2), (24, 14, 1)):
        g.d(cx, cy, rx, 1, 'g', lambda x, y: 'G' if y < 0 else 'g' if x < 1 else 'j')
    # Blüte: Schalen von außen nach innen, Licht oben links
    bx, by = 15, 7
    for y in range(0, 15):
        for x in range(7, 24):
            d = math.hypot(x - bx, (y - by) * 1.1)
            if d > 6.4:
                continue
            lit = (x - bx) + (y - by) < -2
            col = 'Q' if lit and d > 4.2 else 'z' if d > 4.2 or lit else 'Z'
            if d > 5.6 and (x - bx) + (y - by) > 3:
                col = 'Z'
            g.p(x, y, col)
    # Blütenblatt-Kanten als Spirale
    for k in range(40):
        a = k * 0.32
        r = 0.6 + a * 0.42
        if r > 5.2:
            break
        g.p(round(bx + math.cos(a) * r), round(by + math.sin(a) * r * 0.9), '9' if r < 2.5 else 'Z')
    g.p(bx, by, '9')
    g.p(11, 3, 'w'); g.p(12, 2, 'Q')
    # Kelch
    g.p(13, 13, 'g'); g.p(14, 13, 'G'); g.p(16, 13, 'g'); g.p(17, 12, 'j')
    # Knospe oben links
    g.d(4, 4, 1, 2, 'z', lambda x, y: 'Q' if x < 0 else 'z' if y < 1 else 'Z')
    g.p(4, 7, 'g'); g.p(5, 8, 'j'); g.p(6, 9, 'j')
    return finish(g)


def w_glut():
    g = G(W, H)
    # Glutbrocken: dunkle Kohle mit glühenden Rissen
    poly(g, [(5, 10), (9, 7), (15, 6), (20, 8), (22, 12), (21, 16), (16, 18), (8, 18), (4, 15)], '3')
    for y in range(6, 19):
        for x in range(4, 23):
            if g.g(x, y) == '3':
                if (x - 9) + (y - 9) < -1:
                    g.p(x, y, '4')
                elif (x - 15) + (y - 16) > 2:
                    g.p(x, y, '2')
    for pts in (((7, 12), (10, 11), (12, 13), (15, 12), (18, 13), (20, 12)),
                ((12, 13), (11, 16), (12, 17)), ((15, 12), (16, 9), (15, 7)), ((18, 13), (19, 16))):
        for a, b in zip(pts, pts[1:]):
            g.l(a[0], a[1], b[0], b[1], 'e')
    for x, y in ((10, 11), (12, 13), (15, 12), (16, 9), (11, 15), (18, 13)):
        g.p(x, y, 'f')
    g.p(13, 13, 'F'); g.p(15, 11, 'F')
    # kleine Flammen oben
    for cx, h0 in ((10, 4), (14, 5), (18, 3)):
        for k in range(h0):
            y = 7 - k
            wdt = max(0, 1 - k // 2)
            for x in range(cx - wdt, cx + wdt + 1):
                g.p(x, y, 'F' if k < 1 and x == cx else 'f' if k < 3 else 'e')
        g.p(cx, 8 - h0, 'e')
    # Funken
    for x, y in ((6, 3), (21, 1), (3, 8), (23, 5), (8, 1)):
        g.p(x, y, 'f' if (x + y) % 2 else 'e')
    return finish(g)


ART = {
    'doppel': doppel, 'teiler': teiler, 'magnet': magnet,
    'goldkugel': goldkugel, 'bombenkugel': bombenkugel, 'springkugel': springkugel,
    'eule': eule, 'klee': klee, 'schatz': schatz,
    'diamant': diamant, 'gluecksbiss': gluecksbiss, 'goldhammer': goldhammer, 'kette': kette,
    # Runde 48
    'w_amethyst': w_amethyst, 'w_gold': w_gold, 'w_tuerkis': w_tuerkis, 'w_rosen': w_rosen, 'w_glut': w_glut,
}


def make():
    frames, anims = [], {}
    for i, (name, fn) in enumerate(ART.items()):
        frames.append(fn())
        anims[name] = {"frames": [i], "fps": 1}
    img = Image.new('RGBA', (W * len(frames), H), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        img.paste(f, (i * W, 0))
    return img, W, H, anims


def add_kartenbilder(sheets):
    sheets['card_art'] = make()


if __name__ == '__main__':
    img, w, h, anims = make()
    bg = Image.new('RGBA', (img.width + len(anims) * 4, h + 4), (30, 22, 44, 255))
    for i in range(len(anims)):
        bg.alpha_composite(img.crop((i * w, 0, i * w + w, h)), (i * (w + 4) + 2, 2))
    bg.resize((bg.width * 6, bg.height * 6), Image.NEAREST).save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/kartenbilder.png')
