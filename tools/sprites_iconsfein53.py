"""Runde 53 (Paket 5, zweiter Teil): `ui_fein` (24x24), die Icons der Upgrade-Leiste in feiner Fassung.

Die alten `ui_icons` haben 12x12 und werden doppelt groß gezeigt; daneben wirkten sie gröber als die Gebäude- und
Karten-Bilder. Gleiche Namen und gleiche Größe auf dem Bildschirm, aber mit Licht oben links, Struktur und dunklem Rand
(neue Motive nur bei `damage` = Spitzhacke, `monster` = Monster und `slot` = Automat). Fehlt ein Name hier, nimmt das Spiel weiter `ui_icons`.
Ausführen: `python3 tools/sprites_iconsfein53.py --schreiben` erneuert nur dieses Sheet, sonst Vergleichsbild.
"""
import math

from PIL import Image, ImageDraw

from mal47 import Bild, hsh, ramp, streifen
from sprites_zeichen53 import BLAU, CREME, GOLD, GRUEN, HOLZ, LILA, METALL, ORANGE, PAPIER, ROSA, ROT, STEIN, TUERKIS

TEIG = ramp("#3e2212", "#74461f", "#a06a36", "#c89456", "#e0b274", "#f6d8a0")
NACHT = ramp("#0e0a1a", "#1a1430", "#2a2048", "#3c3064", "#54468a", "#7466b0")


# ------------------------------------------------------------------ Helfer
def maske(*formen):
    """Masken aus Vielecken: Liste von Punkten = dazu, ('-', Punkte) = wegnehmen"""
    im = Image.new("L", (24, 24), 0)
    d = ImageDraw.Draw(im)
    for f in formen:
        weg = f[0] == "-"
        d.polygon(f[1] if weg else f, fill=0 if weg else 255)
    p = im.load()
    return {(x, y) for y in range(24) for x in range(24) if p[x, y]}


def relief(b, m, r, base=3, tex=.08, seed=0):
    """Fläche mit heller Kante oben links, dunkler Kante unten rechts, leichtem Verlauf und etwas Körnung"""
    if not m:
        return
    xs, ys = [x for x, _ in m], [y for _, y in m]
    x0, w, y0, h = min(xs), max(1, max(xs) - min(xs)), min(ys), max(1, max(ys) - min(ys))
    for x, y in m:
        v = base + .75 - ((x - x0) / w + (y - y0) / h) * .75
        if (x - 1, y) not in m or (x, y - 1) not in m:
            v += 1.2
        elif (x + 1, y) not in m or (x, y + 1) not in m:
            v -= 1.2
        elif hsh(x, y, seed) < tex:
            v -= 1
        b.px(x, y, r[max(0, min(5, round(v)))])


def stab(b, x0, y0, x1, y1, r, dick=3):
    """schräger oder gerader Stab: helle Seite links/oben, dunkle Seite rechts/unten"""
    n = max(abs(x1 - x0), abs(y1 - y0))
    quer = abs(y1 - y0) >= abs(x1 - x0)
    toene = [4, 3, 2, 1] if dick > 2 else [4, 2]
    for i in range(n + 1):
        x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
        for k in range(dick):
            t = toene[min(k, len(toene) - 1)] - (1 if hsh(i, k, 9) < .12 else 0)
            b.px(x + (k if quer else 0), y + (0 if quer else k), r[t])


def kreis(cx, cy, rad, innen=0):
    return {(x, y) for y in range(24) for x in range(24) if innen <= math.hypot(x + .5 - cx, y + .5 - cy) <= rad}


def stern5(cx, cy, ra, ri):
    return maske([(cx + math.cos(a * math.pi / 5 - math.pi / 2) * (ri if a % 2 else ra),
                   cy + math.sin(a * math.pi / 5 - math.pi / 2) * (ri if a % 2 else ra)) for a in range(10)])


def glanz(b, x, y, r):
    b.px(x, y, r[5])
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        b.px(x + dx, y + dy, r[4])


# ------------------------------------------------------------------ Krümel und Arbeit
def koerper(b, cx=11.5, cy=13, rx=9.4, ry=7.6, wach=True):
    b.blob(cx, cy, rx, ry, TEIG, e=2.5)
    for x, y in ((5, 16), (9, 18), (15, 18), (17, 9), (13, 7)):     # Krümel und Schoko-Stückchen
        b.px(x, y, TEIG[1]); b.px(x + 1, y, TEIG[2])
    ax, ay = int(cx) - 4, int(cy) - 2
    for ex in (ax, ax + 7):
        if wach:
            b.rect(ex, ay, ex + 1, ay + 2, "#1c1024"); b.px(ex, ay, CREME[5])
        else:
            b.rect(ex - 1, ay + 1, ex + 1, ay + 1, "#1c1024")
    b.px(ax - 1, ay + 4, ROSA[3]); b.px(ax + 9, ay + 4, ROSA[3])
    b.rows(ax + 3, ay + 3, ["#..#", ".##."], {"#": "#3e2212"})


def krumel():
    b = Bild(24, 24)
    koerper(b)
    b.rect(6, 20, 8, 21, TEIG[2]); b.rect(14, 20, 16, 21, TEIG[1])
    b.umriss()
    return b.im


def special():
    b = Bild(24, 24)
    koerper(b, cx=11, cy=14.5, rx=8.8, ry=6.8)
    b.umriss()
    k = Bild(24, 24)                                                  # Helm mit Stern
    relief(k, maske([(4, 10), (5, 6), (9, 4), (14, 4), (17, 6), (18, 10)]), GOLD)
    k.rect(3, 10, 19, 10, GOLD[2]); k.umriss()
    b.drauf(k, 0, 0)
    b.rect(10, 6, 12, 8, CREME[5]); b.px(10, 6, GOLD[5]); b.px(12, 8, GOLD[2])
    glanz(b, 20, 4, GOLD)
    return b.im


def spitzhacke(b, klinge=METALL):
    stab(b, 17, 7, 4, 20, HOLZ, 3)
    m = maske([(5, 3), (12, 2), (18, 5), (21, 12), (21, 18), (18, 12), (14, 8), (9, 6), (5, 5)])
    relief(b, m, klinge, base=3)


def damage():
    b = Bild(24, 24)
    spitzhacke(b)
    b.umriss()
    return b.im


def sword():
    b = Bild(24, 24)
    for i in range(14):                                                # Klinge mit heller und dunkler Seite
        x, y = 8 + i, 15 - i
        b.px(x - 1, y - 1, METALL[5]); b.px(x, y - 1, METALL[5]); b.px(x, y, METALL[3]); b.px(x + 1, y, METALL[2])
    b.px(21, 1, METALL[5])
    for i in range(8):                                                 # Parierstange quer dazu
        b.px(4 + i, 12 + i, GOLD[4 if i < 5 else 3]); b.px(4 + i, 13 + i, GOLD[2])
    stab(b, 6, 16, 3, 19, HOLZ, 2)
    b.blob(3, 20.5, 2, 2, ROT)
    b.umriss()
    return b.im


def power():
    b = Bild(24, 24)
    stab(b, 11, 9, 11, 21, HOLZ, 3)
    b.quader(3, 3, 19, 9, METALL, base=3, seed=3)
    b.rect(10, 3, 14, 9, METALL[2]); b.rect(10, 3, 14, 3, METALL[4])
    b.rect(11, 18, 13, 18, GOLD[3]); b.rect(11, 20, 13, 20, GOLD[2])
    b.umriss()
    return b.im


def speed():
    b = Bild(24, 24)
    relief(b, maske([(13, 1), (19, 1), (15, 8), (20, 8), (7, 22), (10, 13), (4, 13)]), GOLD, base=3.4, tex=.04)
    b.umriss()
    for y, x in ((5, 3), (9, 1), (18, 1)):                             # Fahrtwind
        b.rect(x, y, x + 3, y, CREME[3]); b.px(x + 4, y, CREME[2])
    return b.im


def crit():
    b = Bild(24, 24)
    relief(b, stern5(11.5, 12.4, 11.2, 5), GOLD, base=3.2, tex=.04)
    for i in range(5):                                                # Kanten vom Mittelpunkt zu den Spitzen
        a = i * 2 * math.pi / 5 - math.pi / 2
        for k in range(1, 8):
            b.px(round(11.5 + math.cos(a) * k), round(12.4 + math.sin(a) * k), GOLD[5 if i in (0, 4) else 2])
    b.umriss()
    return b.im


def luck():
    b = Bild(24, 24)
    stab(b, 12, 13, 17, 22, GRUEN, 2)
    for cx, cy in ((7, 6.5), (16, 6.5), (7, 14.5), (16, 14.5)):
        dx, dy = (1 if cx > 11 else -1), (1 if cy > 10 else -1)
        for ox, oy in ((dx * 1.6, -dy * .6), (-dx * .6, dy * 1.6), (-dx, -dy)):
            b.blob(cx + ox, cy + oy, 3.3, 3.3, GRUEN, spec=False)
        for k in range(4):                                             # helle Blattader
            b.px(int(cx) + dx * (k - 1), int(cy) + dy * (k - 1), GRUEN[5])
    b.umriss()
    return b.im


def sleep():
    b = Bild(24, 24)
    relief(b, kreis(16.5, 14.5, 4.6, 2.4), CREME, base=3)
    b.zyl(3, 9, 15, 20, CREME)
    b.rect(4, 21, 14, 21, CREME[2])
    b.rect(3, 9, 15, 9, CREME[5]); b.rect(4, 10, 14, 11, HOLZ[1]); b.rect(6, 10, 9, 10, HOLZ[3])
    b.rows(6, 14, [".#.#.", "#####", ".###.", "..#.."], {"#": ROSA[3]})
    b.umriss()
    for x, s in ((6, 0), (11, 1)):                                     # Dampf
        for k in range(5):
            b.px(x + ((k + s) // 2) % 2, 2 + k, CREME[4 if k > 1 else 2])
    return b.im


# ------------------------------------------------------------------ Dorf und Bauen
def haus(b, x0, x1, dy, dach, wand):
    cx = (x0 + x1) // 2
    b.quader(x0 + 2, dy + 8, x1 - 2, 20, wand, base=3, seed=5)
    relief(b, maske([(cx, dy), (cx + 1, dy), (x1, dy + 8), (x0, dy + 8)]), dach)
    for y in range(dy + 3, dy + 8, 2):                                 # Ziegelreihen
        for x in range(x0, x1 + 1):
            if b.has(x, y) and (x + y) % 3 == 0:
                b.px(x, y, dach[1])


def fenster(b, x, y):
    b.rect(x, y, x + 2, y + 3, HOLZ[1]); b.rect(x, y, x + 1, y + 2, GOLD[4]); b.px(x, y, GOLD[5])


def house():
    b = Bild(24, 24)
    b.rect(16, 3, 18, 8, STEIN[3]); b.rect(16, 3, 18, 3, STEIN[5]); b.rect(18, 4, 18, 8, STEIN[2])
    haus(b, 1, 21, 2, ROSA, LILA)
    b.rect(12, 14, 15, 20, HOLZ[3]); b.rect(12, 14, 12, 20, HOLZ[4]); b.rect(15, 14, 15, 20, HOLZ[1]); b.px(14, 17, GOLD[4])
    fenster(b, 6, 13)
    b.umriss()
    return b.im


def building():
    b = Bild(24, 24)
    b.quader(3, 11, 20, 21, LILA, base=3, seed=8, fugen=4)
    b.quader(12, 5, 19, 12, LILA, base=3, seed=2)
    for x in (12, 15, 18):                                             # Zinnen
        b.rect(x, 3, x + 1, 5, LILA[4]); b.px(x + 1, 5, LILA[2])
    b.rect(5, 2, 5, 11, HOLZ[4]); b.rect(6, 2, 6, 11, HOLZ[1])
    relief(b, maske([(7, 2), (12, 3), (10, 5), (12, 7), (7, 7)]), ROT, base=3.4)
    b.rect(9, 15, 12, 21, HOLZ[2]); b.rect(9, 15, 9, 21, HOLZ[4]); b.px(11, 18, GOLD[4])
    fenster(b, 15, 7); fenster(b, 5, 14); fenster(b, 16, 15)
    b.umriss()
    return b.im


def wood():
    b = Bild(24, 24)
    for x0, y in ((7, 4), (2, 12), (10, 12)):                           # drei Stämme von vorn
        cx, cy = x0 + 5, y + 5
        relief(b, kreis(cx, cy, 5.1), HOLZ, base=2, seed=x0)
        for x, yy in kreis(cx, cy, 3.9):
            d = math.hypot(x + .5 - cx, yy + .5 - cy)
            b.px(x, yy, TEIG[4 if int(d * 1.1) % 2 else 3] if x + yy < cx + cy + 2 else TEIG[3 if int(d * 1.1) % 2 else 2])
        b.px(cx, cy, TEIG[1])
    b.umriss()
    b.px(9, 14, GRUEN[3])
    return b.im


def ladder():
    b = Bild(24, 24)
    for y in (4, 9, 14, 19):
        b.rect(6, y, 17, y, HOLZ[5]); b.rect(6, y + 1, 17, y + 1, HOLZ[3]); b.rect(6, y + 2, 17, y + 2, HOLZ[1])
    b.zyl(4, 1, 7, 22, HOLZ); b.zyl(15, 1, 18, 22, HOLZ)
    for y in (5, 10, 15, 20):
        b.px(5, y, METALL[5]); b.px(16, y, METALL[5])
    b.umriss()
    return b.im


def bridge():
    b = Bild(24, 24)
    b.quader(1, 8, 4, 21, STEIN, base=3, seed=1); b.quader(18, 8, 21, 21, STEIN, base=3, seed=4)
    b.rect(2, 3, 3, 8, HOLZ[3]); b.rect(19, 3, 20, 8, HOLZ[3]); b.px(2, 3, HOLZ[5]); b.px(19, 3, HOLZ[5])
    for x in range(4, 19):
        t = (x - 11) / 7.5
        ys, yb = round(9 - t * t * 5), round(16 - t * t * 4)
        b.px(x, ys, CREME[4 if x % 3 else 2])
        if x % 3 == 0:
            for y in range(ys + 1, yb):
                b.px(x, y, CREME[2])
        if x % 4:
            b.px(x, yb, HOLZ[5]); b.px(x, yb + 1, HOLZ[3]); b.px(x, yb + 2, HOLZ[1])
        else:
            b.px(x, yb + 1, HOLZ[0])
    b.umriss()
    return b.im


def trampoline():
    b = Bild(24, 24)
    for x0, x1 in ((4, 2), (18, 20)):
        stab(b, x0, 15, x1, 21, METALL, 2)
    for x in (8, 11, 14):                                              # Federn
        for k in range(4):
            b.px(x + k % 2, 16 + k, METALL[4 if k % 2 else 2])
    b.blob(11.5, 13.5, 10.2, 3.4, METALL, spec=False)
    b.blob(11.5, 12.8, 8.4, 2.3, GRUEN, spec=False)
    b.umriss()
    p = Bild(24, 24)
    relief(p, maske([(11, 1), (12, 1), (16, 5), (13, 5), (13, 8), (10, 8), (10, 5), (7, 5)]), GRUEN, base=3.6)
    p.umriss(); b.drauf(p, 0, 0)
    return b.im


def mark():
    b = Bild(24, 24)
    b.zyl(4, 2, 6, 21, HOLZ); b.rect(4, 1, 6, 2, GOLD[4])
    m = maske([(7, 3), (12, 4), (16, 3), (21, 5), (18, 8), (21, 12), (16, 11), (12, 12), (7, 11)])
    relief(b, m, ROSA, base=3.2)
    for y in range(5, 11):                                             # Falte im Stoff
        b.px(13, y, ROSA[2]); b.px(14, y, ROSA[4])
    b.umriss()
    b.rows(1, 20, ["..........", ".########."], {"#": STEIN[2]})
    return b.im


def axe():
    b = Bild(24, 24)
    stab(b, 14, 3, 7, 21, HOLZ, 3)
    m = maske([(14, 4), (8, 3), (3, 1), (2, 7), (4, 12), (9, 10), (12, 10)])
    relief(b, m, METALL)
    for x, y in ((3, 2), (2, 4), (2, 6), (3, 8), (3, 10)):
        b.px(x, y, METALL[5])
    b.rect(13, 5, 15, 5, ROT[3]); b.rect(12, 8, 14, 8, ROT[2])
    b.umriss()
    return b.im


def gear():
    b = Bild(24, 24)
    m = kreis(12, 12, 8.2, 3.4)
    for i in range(8):
        a = i * math.pi / 4
        cx, cy = 12 + math.cos(a) * 9, 12 + math.sin(a) * 9
        m |= {(x, y) for x, y in kreis(cx, cy, 2.1)}
    relief(b, m, METALL)
    relief(b, kreis(12, 12, 4.9, 3.4), METALL, base=2)
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Feld
def ore():
    b = Bild(24, 24)
    for y in range(3, 21):                                             # großer Kristall mit Facetten
        half = 5 + (y - 3) * .95 if y < 9 else 10.6 * (21 - y) / 12
        for x in range(int(11.5 - half), int(11.5 + half) + 1):
            dx = x + .5 - 12
            if y < 9:
                i = 5 if dx < -half * .35 else 4 if dx < half * .4 else 3
                i -= y == 8
            else:
                i = 4 if dx < -half * .35 else 3 if dx < half * .35 else 2
                if abs(abs(dx) - half * .35) < .5:
                    i = 5 if dx < 0 else 1
            b.px(x, y, TUERKIS[i])
    b.umriss()
    glanz(b, 7, 6, CREME)
    return b.im


def fels(b, x0, y0, x1, y1, r, seed):
    b.quader(x0, y0, x1, y1, r, base=3, seed=seed, tex=.16)


def field():
    b = Bild(24, 24)
    fels(b, 2, 2, 11, 11, NACHT, 1); fels(b, 12, 2, 21, 11, HOLZ, 2)
    fels(b, 2, 12, 11, 21, HOLZ, 3); fels(b, 12, 12, 21, 21, STEIN, 4)
    for x, y, r in ((5, 5, GOLD), (8, 7, GOLD), (5, 8, GOLD), (15, 15, TUERKIS), (18, 17, TUERKIS), (15, 18, TUERKIS)):
        b.px(x, y, r[5]); b.px(x + 1, y, r[3]); b.px(x, y + 1, r[3]); b.px(x + 1, y + 1, r[2])
    b.umriss()
    return b.im


def block():
    b = Bild(24, 24)
    fels(b, 2, 2, 21, 21, STEIN, 7)
    for x0, y0 in ((5, 5), (13, 12), (6, 15)):
        relief(b, maske([(x0 + 2, y0), (x0 + 5, y0 + 2), (x0 + 3, y0 + 5), (x0, y0 + 3)]), ROSA, base=3.4)
    for x, y in ((14, 4), (15, 5), (15, 6), (16, 7), (17, 7), (18, 8)):  # Riss
        b.px(x, y, STEIN[0])
    b.umriss()
    return b.im


def aoe():
    b = Bild(24, 24)
    for rad, inn, base in ((10.8, 9.2, 2.4), (7.3, 5.8, 3.2)):           # zwei Druckwellen, an den Ecken offen
        ring = {(x, y) for x, y in kreis(12, 12, rad, inn) if abs(abs(x - 11.5) - abs(y - 11.5)) > 1.6}
        relief(b, ring, ROSA, base=base)
    b.blob(12, 12, 3.6, 3.6, GOLD)
    b.umriss()
    return b.im


def light():
    b = Bild(24, 24)
    stab(b, 11, 12, 10, 22, HOLZ, 4)
    b.rect(9, 11, 15, 13, METALL[2]); b.rect(9, 11, 15, 11, METALL[4])
    relief(b, maske([(12, 0), (15, 4), (17, 7), (15, 11), (9, 11), (7, 7), (9, 5), (10, 6)]), ORANGE, base=3.3)
    relief(b, maske([(12, 4), (14, 7), (13, 10), (10, 10), (10, 8)]), GOLD, base=4)
    b.umriss()
    for x, y in ((4, 3), (19, 2), (20, 8)):
        b.px(x, y, ORANGE[4])
    return b.im


def store():
    b = Bild(24, 24)
    relief(b, maske([(8, 2), (15, 2), (14, 6), (9, 6)]), CREME, base=3)
    b.blob(11.5, 14.5, 9.4, 7.4, CREME, e=2.4, spec=False)
    for x, y in ((6, 11), (5, 14), (16, 12), (17, 16), (8, 19), (14, 19)):   # Falten
        b.px(x, y, CREME[2]); b.px(x, y + 1, CREME[2])
    b.rect(8, 6, 15, 7, HOLZ[3]); b.rect(8, 6, 12, 6, HOLZ[5]); b.rect(15, 8, 16, 10, HOLZ[3])
    relief(b, maske([(11, 11), (15, 14), (12, 18), (8, 15)]), LILA, base=3)
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Nagelbrett und Glück
def drop():
    b = Bild(24, 24)
    b.blob(11.5, 5, 4, 4, BLAU)
    b.umriss()
    t = Bild(24, 24)                                                   # Trichter aus Holz mit Messing-Rand
    relief(t, maske([(2, 11), (21, 11), (14, 18), (14, 22), (9, 22), (9, 18)]), HOLZ, base=2.8, tex=.14)
    t.rect(1, 10, 22, 10, GOLD[4]); t.rect(1, 11, 22, 11, GOLD[2]); t.rect(9, 18, 14, 18, GOLD[3])
    t.umriss(); b.drauf(t, 0, 0)
    return b.im


def peg():
    b = Bild(24, 24)
    for x, y in ((5, 13), (17, 13), (11, 20), (17, 4)):                 # Nägel aus Metall
        b.blob(x + .5, y + .5, 2.7, 2.7, METALL)
    b.umriss()
    k = Bild(24, 24)
    k.blob(8, 6, 4.4, 4.4, ROSA); k.umriss(); b.drauf(k, 0, 0)
    for x, y in ((9, 14), (11, 16), (13, 13)):                          # Weg der Kugel
        b.px(x, y, ROSA[4]); b.px(x + 1, y, ROSA[3])
    return b.im


def ball():
    b = Bild(24, 24)
    b.blob(12, 12, 9.6, 9.6, ROSA)
    g = Bild(24, 24)
    for (cx, cy, r) in ((1, 0, GOLD), (0, 1, TUERKIS), (1, 1, BLAU)):
        g.blob(12, 12, 9.6, 9.6, r, spec=False)
        for x in range(12 * cx, 12 * cx + 12):
            for y in range(12 * cy, 12 * cy + 12):
                if b.has(x, y):
                    b.px(x, y, g.p[x, y])
    b.umriss()
    return b.im


def bin_():
    b = Bild(24, 24)
    m = maske([(2, 5), (7, 11), (11, 3), (12, 3), (16, 11), (21, 5), (20, 18), (3, 18)])
    relief(b, m, GOLD, base=3)
    b.rect(3, 18, 20, 20, GOLD[2]); b.rect(3, 18, 20, 18, GOLD[5]); b.rect(3, 20, 20, 20, GOLD[1])
    for x, y in ((2, 4), (11, 2), (20, 4)):
        b.rect(x, y, x + 1, y + 1, ROSA[4]); b.px(x + 1, y + 1, ROSA[2])
    for x, r in ((6, TUERKIS), (11, ROT), (16, TUERKIS)):
        b.rect(x, 14, x + 1, 16, r[3]); b.px(x, 14, r[5])
    b.umriss()
    return b.im


def pack():
    b = Bild(24, 24)
    b.quader(4, 3, 19, 21, LILA, base=3, seed=6, tex=.05)
    for x in range(4, 20):
        b.px(x, 2, LILA[4] if x % 2 else None); b.px(x, 22, LILA[1] if x % 2 else None)
    b.rect(4, 5, 19, 5, LILA[1]); b.rect(4, 19, 19, 19, LILA[1])
    relief(b, stern5(11.5, 12.6, 6.2, 2.9), GOLD, base=3.6)
    for k in range(5):                                                 # Glanz auf der Folie
        b.px(6 + k // 2, 10 - k, LILA[5])
    b.umriss()
    return b.im


def gamble():
    b = Bild(24, 24)
    b.quader(3, 3, 20, 20, CREME, base=4, seed=3, tex=.02)
    for x, y in ((3, 3), (20, 3), (3, 20), (20, 20)):
        b.p[x, y] = (0, 0, 0, 0)
    for x, y in ((6, 6), (15, 6), (10, 10), (6, 15), (15, 15)):
        b.rect(x, y, x + 2, y + 2, ROT[2]); b.px(x, y, ROT[1]); b.px(x + 2, y + 2, ROT[4])
    b.umriss()
    return b.im


def slot():
    b = Bild(24, 24)
    b.quader(2, 3, 18, 21, ROT, base=3, seed=4, tex=.04)
    b.rect(2, 4, 18, 5, GOLD[3]); b.rect(3, 4, 15, 4, GOLD[5])
    b.rect(3, 8, 17, 15, NACHT[0])
    sieben = ["1111", "...1", "..2.", "..2.", ".3..", ".3.."]
    for x in (4, 9, 14):
        b.rect(x - 1, 9, x + 3 if x < 14 else 17, 14, CREME[4]); b.rect(x - 1, 14, x + 3 if x < 14 else 17, 14, CREME[3])
        b.rows(x - (0 if x < 14 else 0), 9, [z[:4] for z in sieben], {"1": ROT[3], "2": ROT[2], "3": ROT[1]})
    for x in (8, 13):
        b.rect(x, 8, x, 15, NACHT[1])
    b.rect(5, 18, 15, 19, NACHT[1]); b.rect(8, 18, 10, 18, GOLD[4]); b.rect(12, 18, 13, 18, GOLD[3])
    b.rect(19, 12, 20, 13, METALL[3]); b.rect(20, 6, 21, 13, METALL[4]); b.rect(21, 6, 21, 13, METALL[2])
    b.blob(21, 5, 2.2, 2.2, ROT)
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Kampf, Zeit, Level
def offline():
    b = Bild(24, 24)
    m = kreis(11, 12, 9.8) - kreis(15.5, 9.5, 8)
    relief(b, m, BLAU, base=3.4)
    for x, y in ((3, 13), (6, 18), (10, 20)):                           # Krater
        b.px(x, y, BLAU[2]); b.px(x + 1, y, BLAU[2]); b.px(x, y + 1, BLAU[4])
    b.umriss()
    glanz(b, 17, 9, GOLD); b.px(20, 15, GOLD[4]); b.px(14, 4, GOLD[3])
    return b.im


def monster():
    b = Bild(24, 24)
    b.blob(11.5, 11.5, 9, 9, GRUEN, e=2.3, spec=False)
    b.rect(3, 12, 19, 19, GRUEN[3])
    for x in range(3, 20):
        for y in range(12, 22):
            t = (x - 3) / 16
            ende = 21 if (x // 3) % 2 == 0 else 19
            if y <= ende:
                b.px(x, y, GRUEN[4 if t < .15 else 3 if t < .7 else 2 if hsh(x, y) > .1 else 1])
            else:
                b.p[x, y] = (0, 0, 0, 0)
    relief(b, maske([(4, 6), (3, 1), (8, 4)]), CREME); relief(b, maske([(19, 6), (20, 1), (15, 4)]), CREME, base=2.5)
    for x in (6, 13):
        b.rect(x, 8, x + 3, 12, CREME[5]); b.rect(x + 1, 9, x + 2, 12, "#1c1024"); b.px(x + 1, 9, CREME[5])
    b.rows(7, 15, ["#########", ".#o#o#o#.", "..#####.."], {"#": GRUEN[0], "o": CREME[5]})
    b.px(6, 5, GRUEN[5]); b.px(7, 4, GRUEN[5])
    b.umriss()
    return b.im


def friedhof():
    b = Bild(24, 24)
    relief(b, maske([(5, 20), (5, 8), (7, 4), (10, 2), (13, 2), (16, 4), (18, 8), (18, 20)]), STEIN, tex=.16, seed=3)
    b.rect(10, 6, 12, 15, STEIN[0]); b.rect(8, 9, 14, 10, STEIN[0])
    b.rect(13, 6, 13, 8, STEIN[4]); b.rect(13, 11, 13, 15, STEIN[4]); b.rect(8, 11, 9, 11, STEIN[4])
    for x, y in ((6, 13), (7, 14), (7, 15), (6, 16)):                    # Riss
        b.px(x, y, STEIN[1])
    b.umriss()
    for x in range(1, 23):                                              # Gras davor
        h = 2 + int(hsh(x, 1, 4) * 3)
        for k in range(h):
            b.px(x, 22 - k, GRUEN[1 + min(3, k + (x % 2))])
    b.px(3, 17, ROSA[4]); b.px(2, 18, ROSA[3]); b.px(4, 18, ROSA[3]); b.px(3, 18, GOLD[5])
    return b.im


def xp():
    b = Bild(24, 24)
    m = maske([(11, 1), (12, 1), (15, 8), (22, 11), (22, 12), (15, 15), (12, 22), (11, 22), (8, 15), (1, 12), (1, 11), (8, 8)])
    relief(b, m, GRUEN, base=3.4, tex=.03)
    relief(b, maske([(11, 7), (12, 7), (16, 11), (16, 12), (12, 16), (11, 16), (7, 12), (7, 11)]), GRUEN, base=4.2, tex=0)
    b.umriss()
    return b.im


def powerup():
    b = Bild(24, 24)
    b.blob(12, 12, 10, 10, GOLD)
    relief(b, kreis(12, 12, 10, 8.4), GOLD, base=2.6)
    frage = [".####.", "##..##", "....##", "...##.", "..##..", "..##..", "......", "..##..", "..##.."]
    b.rows(10, 8, frage, {"#": GOLD[5]}); b.rows(9, 7, frage, {"#": GOLD[0]})
    b.umriss()
    return b.im


def level():
    b = Bild(24, 24)
    relief(b, maske([(11, 1), (12, 1), (21, 10), (16, 10), (16, 16), (7, 16), (7, 10), (2, 10)]), GOLD, base=3.4)
    b.rect(7, 19, 16, 21, GOLD[3]); b.rect(7, 19, 16, 19, GOLD[5]); b.rect(8, 21, 16, 21, GOLD[2])
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Kern-Baum, Dorfkiste, Vorschau, Zusammenfassung, Rückblick
def time():
    b = Bild(24, 24)
    relief(b, maske([(6, 4), (17, 4), (17, 7), (13, 11), (13, 12), (17, 16), (17, 19), (6, 19), (6, 16), (10, 12), (10, 11), (6, 7)]), BLAU, base=2, tex=0)
    for y, x0, x1 in ((7, 8, 15), (8, 9, 14), (9, 10, 13), (10, 11, 12), (11, 11, 12), (13, 12, 12), (15, 11, 12), (16, 10, 13), (17, 8, 15), (18, 7, 16)):
        for x in range(x0, x1 + 1):                                    # Sand
            b.px(x, y, GOLD[5 if x == x0 else 4 if x < x1 - 1 else 2])
    b.px(7, 5, BLAU[5]); b.px(7, 6, BLAU[5]); b.px(8, 16, BLAU[5])
    for y in (1, 20):
        b.rect(4, y, 19, y, HOLZ[5]); b.rect(4, y + 1, 19, y + 1, HOLZ[3]); b.rect(4, y + 2, 19, y + 2, HOLZ[1])
        b.rect(4, y, 5, y + 2, GOLD[4]); b.rect(18, y, 19, y + 2, GOLD[2])
    b.umriss()
    return b.im


def uhr():
    b = Bild(24, 24)
    b.rect(10, 1, 13, 3, GOLD[3]); b.rect(10, 1, 11, 2, GOLD[5])
    relief(b, kreis(12, 13, 9.2), GOLD, base=3)
    for x, y in kreis(12, 13, 6.9):
        b.px(x, y, CREME[5 if x + y < 23 else 4 if x + y < 29 else 3])
    for x, y in ((11, 7), (11, 18), (6, 12), (17, 12)):
        b.rect(x, y, x + (y in (7, 18)), y + (y == 12), HOLZ[2])
    b.rect(11, 9, 12, 13, LILA[0]); b.rect(12, 13, 15, 14, LILA[0]); b.px(11, 13, ROT[3])
    b.umriss()
    return b.im


def coin():
    b = Bild(24, 24)
    b.blob(13.5, 13.5, 8.8, 8.8, GOLD, spec=False)                     # zweite Münze dahinter
    b.umriss()
    v = Bild(24, 24)
    v.blob(10.5, 10.5, 9.2, 9.2, GOLD)
    relief(v, kreis(10.5, 10.5, 9.2, 7.4), GOLD, base=3.4, tex=0)
    for x, y in kreis(10.5, 10.5, 7.4, 6.5):
        v.px(x, y, GOLD[2 if x + y < 21 else 4])
    relief(v, maske([(10, 5), (14, 10), (10, 15), (6, 10)]), TUERKIS, base=3.4, tex=0)   # Erz-Prägung
    for x, y in ((10, 4), (15, 10), (10, 16), (5, 10)):
        v.px(x, y, GOLD[1])
    v.umriss(); b.drauf(v, 0, 0)
    return b.im


def karte_bild(b, x0, y0, rand, grund, zeichen_r):
    b.quader(x0, y0, x0 + 12, y0 + 17, rand, base=4, seed=x0, tex=.03)
    b.rect(x0 + 2, y0 + 2, x0 + 10, y0 + 10, grund[1]); b.rect(x0 + 2, y0 + 2, x0 + 10, y0 + 2, grund[0])
    b.rect(x0 + 2, y0 + 9, x0 + 10, y0 + 10, grund[2])
    relief(b, maske([(x0 + 6, y0 + 3), (x0 + 9, y0 + 6), (x0 + 6, y0 + 9), (x0 + 3, y0 + 6)]), zeichen_r, base=3.6, tex=0)
    for y, w in ((12, 8), (14, 6)):
        b.rect(x0 + 2, y0 + y, x0 + 2 + w, y0 + y, rand[1])


def card():
    b = Bild(24, 24)
    karte_bild(b, 9, 2, LILA, NACHT, ROSA)                              # hintere Karte schaut rechts heraus
    b.umriss()
    v = Bild(24, 24)
    karte_bild(v, 2, 4, PAPIER, BLAU, GOLD)
    v.umriss(); b.drauf(v, 0, 0)
    return b.im


def kristall(b, m, r, mitte):
    """geschliffener Stein: links hell, rechts dunkel, helle Kante in der Mitte"""
    xs = [x for x, _ in m]
    x0, x1 = min(xs), max(xs)
    oben = min(y for _, y in m)
    for x, y in m:
        i = 4 if x < mitte - (x1 - x0) * .18 else 3 if x < mitte + (x1 - x0) * .16 else 2
        if (x - 1, y) not in m and y < oben + 12:
            i = 5
        elif (x + 1, y) not in m or (x, y + 1) not in m:
            i = 1
        elif x == mitte:
            i = 5
        b.px(x, y, r[i])


def core():
    b = Bild(24, 24)                                                    # Kern-Splitter: glühendes Bruchstück
    kristall(b, maske([(13, 1), (19, 6), (21, 12), (17, 20), (10, 22), (3, 16), (4, 7)]), ORANGE, 11)
    relief(b, maske([(12, 7), (16, 11), (14, 16), (10, 17), (7, 12)]), GOLD, base=3.8, tex=0)
    for x, y in ((8, 5), (9, 6), (18, 13), (17, 14), (7, 17), (8, 18)):
        b.px(x, y, ORANGE[1])
    b.umriss()
    return b.im


def splitter():
    b = Bild(24, 24)
    kristall(b, maske([(17, 9), (21, 14), (18, 21), (14, 20), (13, 14)]), ROSA, 17)
    b.umriss()
    v = Bild(24, 24)
    kristall(v, maske([(9, 1), (14, 7), (13, 18), (9, 22), (4, 17), (3, 8)]), ROSA, 9)
    v.umriss(); b.drauf(v, 0, 0)
    glanz(b, 18, 4, ROSA)
    return b.im


def gem():
    b = Bild(24, 24)
    m = maske([(6, 3), (17, 3), (22, 9), (12, 21), (11, 21), (1, 9)])
    for x, y in m:
        dx = x + .5 - 12
        half = 10.5 * (21.5 - y) / 12.5 if y >= 9 else 5.5 + (y - 3) * .8
        if y < 9:
            i = 5 if dx < -half * .5 else 4 if dx < half * .2 else 3
        else:
            i = 4 if dx < -half * .4 else 3 if dx < half * .35 else 2
            if abs(abs(dx) - half * .38) < .55:
                i = 5 if dx < 0 else 1
        b.px(x, y, BLAU[i])
    b.rect(3, 8, 20, 8, BLAU[2]); b.rect(3, 8, 9, 8, BLAU[3])
    b.umriss()
    return b.im


def ascend():
    b = Bild(24, 24)                                                    # Doppelpfeil mit Schweif
    relief(b, maske([(11, 9), (12, 9), (19, 16), (15, 16), (15, 21), (8, 21), (8, 16), (4, 16)]), ORANGE, base=3)
    b.umriss()
    v = Bild(24, 24)
    relief(v, maske([(11, 1), (12, 1), (20, 9), (16, 9), (16, 12), (12, 8), (11, 8), (7, 12), (7, 9), (3, 9)]), GOLD, base=3.6)
    v.umriss(); b.drauf(v, 0, 0)
    return b.im


def board2():
    b = Bild(24, 24)
    b.quader(2, 2, 21, 21, HOLZ, base=3, seed=2, tex=.12)
    b.rect(4, 4, 19, 19, NACHT[1]); b.rect(4, 4, 19, 4, NACHT[0]); b.rect(4, 4, 4, 19, NACHT[0])
    for y, xs in ((6, (7, 12, 17)), (9, (9, 14)), (12, (7, 12, 17)), (15, (9, 14))):
        for x in xs:
            b.px(x, y, METALL[5]); b.px(x + 1, y, METALL[3]); b.px(x, y + 1, METALL[3]); b.px(x + 1, y + 1, METALL[1])
    for x, r in ((5, TUERKIS), (9, GOLD), (13, ROSA), (17, TUERKIS)):
        b.rect(x, 18, x + 2, 19, r[3]); b.rect(x, 18, x + 1, 18, r[4])
    b.umriss()
    k = Bild(24, 24)
    k.blob(11.5, 9, 2.6, 2.6, ROSA); k.umriss(); b.drauf(k, 0, 0)
    return b.im


def bell():
    b = Bild(24, 24)
    b.blob(11.5, 20, 2.4, 2.2, HOLZ)
    b.zyl(10, 1, 13, 4, HOLZ)
    m = maske([(9, 4), (14, 4), (17, 8), (18, 14), (21, 18), (2, 18), (5, 14), (6, 8)])
    xs = {}
    for x, y in m:
        xs.setdefault(y, []).append(x)
    for x, y in m:
        t = (x - min(xs[y])) / max(1, max(xs[y]) - min(xs[y]))
        i = 3 if t < .1 else 5 if t < .24 else 4 if t < .45 else 3 if t < .72 else 2 if t < .92 else 1
        b.px(x, y, GOLD[i - (1 if y in (8, 15) and i > 1 else 0)])
    b.rect(2, 18, 21, 18, GOLD[1])
    b.umriss()
    return b.im


def unlock():
    b = Bild(24, 24)
    for x, y in ((5, 9), (5, 8), (5, 7), (5, 6), (6, 5), (6, 4), (7, 3), (8, 2), (9, 2), (10, 2), (11, 2), (12, 3), (13, 4), (13, 5), (14, 6)):
        b.rect(x, y, x + 1, y + 1, METALL[3]); b.px(x, y, METALL[5])     # offener Bügel
    b.quader(3, 10, 20, 21, GOLD, base=3, seed=5, tex=.05)
    b.rect(3, 13, 20, 13, GOLD[2])
    b.rect(10, 14, 13, 16, HOLZ[0]); b.rect(11, 17, 12, 19, HOLZ[0])
    for x, y in ((5, 12), (18, 12), (5, 19), (18, 19)):
        b.px(x, y, GOLD[5]); b.px(x + 1, y, GOLD[1])
    b.umriss()
    return b.im


def scratch():
    b = Bild(24, 24)
    b.quader(1, 5, 22, 19, GOLD, base=3, seed=3, tex=.04)
    for y in range(6, 19, 3):                                          # Lochrand
        b.px(1, y, None); b.p[1, y] = (0, 0, 0, 0); b.p[22, y] = (0, 0, 0, 0)
    b.rect(4, 7, 19, 8, ROT[2]); b.rect(4, 7, 12, 7, ROT[3])
    for x in (4, 10, 16):
        b.rect(x, 10, x + 3, 16, METALL[3]); b.rect(x, 10, x + 3, 10, METALL[5]); b.rect(x + 3, 11, x + 3, 16, METALL[1])
        for y in range(11, 16, 2):
            b.px(x + (y // 2) % 2, y, METALL[4])
    b.rect(10, 11, 12, 16, CREME[5])                                    # Mitte schon frei gerubbelt
    b.rows(10, 11, ["###", "..#", ".#.", ".#."], {"#": ROT[2]})
    b.umriss()
    return b.im


def gift():
    b = Bild(24, 24)
    b.quader(3, 11, 20, 21, LILA, base=3, seed=6, tex=.06)
    b.rect(10, 11, 13, 21, GOLD[3]); b.rect(10, 11, 10, 21, GOLD[5]); b.rect(13, 11, 13, 21, GOLD[2])
    b.quader(2, 7, 21, 11, LILA, base=4, seed=2, tex=.04)
    b.rect(10, 7, 13, 11, GOLD[4]); b.rect(10, 7, 10, 11, GOLD[5]); b.rect(13, 7, 13, 11, GOLD[2]); b.rect(3, 12, 20, 12, LILA[1])
    b.umriss()
    s = Bild(24, 24)                                                    # Schleife
    relief(s, maske([(11, 6), (5, 7), (3, 4), (5, 1), (9, 2)]), GOLD, base=3.4); relief(s, maske([(12, 6), (18, 7), (20, 4), (18, 1), (14, 2)]), GOLD, base=3)
    s.rect(6, 4, 7, 5, GOLD[1]); s.rect(16, 4, 17, 5, GOLD[1]); s.rect(10, 4, 13, 7, GOLD[4]); s.rect(13, 5, 13, 7, GOLD[2])
    s.umriss(); b.drauf(s, 0, 0)
    return b.im


def kiste():
    b = Bild(24, 24)
    b.quader(2, 11, 21, 21, HOLZ, base=3, seed=6, tex=.14)
    relief(b, maske([(2, 10), (3, 6), (6, 4), (17, 4), (20, 6), (21, 10)]), HOLZ, base=3.6, tex=.14)
    b.rect(2, 15, 21, 15, HOLZ[1]); b.rect(3, 7, 20, 7, HOLZ[2])
    b.rect(2, 10, 21, 11, METALL[2]); b.rect(2, 10, 21, 10, METALL[4])
    for x in (5, 17):
        b.rect(x, 4, x + 1, 21, METALL[2]); b.rect(x, 4, x, 21, METALL[4])
    b.rect(10, 9, 13, 14, GOLD[3]); b.rect(10, 9, 12, 9, GOLD[5]); b.rect(13, 10, 13, 14, GOLD[1]); b.rect(11, 11, 12, 13, HOLZ[0])
    b.umriss()
    return b.im


def depth():
    b = Bild(24, 24)
    b.zyl(2, 1, 6, 22, HOLZ)                                            # Messlatte
    for y in range(3, 22, 3):
        b.rect(4 if y % 2 else 3, y, 6, y, CREME[5])
    b.umriss()
    v = Bild(24, 24)
    relief(v, maske([(12, 1), (17, 1), (17, 11), (22, 11), (15, 21), (14, 21), (8, 11), (12, 11)]), BLAU, base=3.4)
    v.umriss(); b.drauf(v, 0, 0)
    return b.im


def shiny():
    b = Bild(24, 24)
    relief(b, stern5(10.5, 13.4, 9.6, 4.6), GOLD, base=3.6, tex=0)
    b.umriss()
    glanz(b, 19, 4, CREME); glanz(b, 21, 17, GOLD); b.px(4, 3, GOLD[5]); b.px(14, 1, CREME[4])
    return b.im


def mystery():
    b = Bild(24, 24)
    b.blob(12, 12, 10, 10, LILA)
    frage = [".#####.", "###.###", "##...##", "....###", "...###.", "..###..", "..##...", ".......", "..###..", "..###.."]
    b.rows(10, 8, frage, {"#": LILA[0]}); b.rows(9, 7, frage, {"#": CREME[5]})
    b.umriss()
    return b.im


def pokal():
    b = Bild(24, 24)
    relief(b, kreis(5, 7, 4.2, 2.3) | kreis(19, 7, 4.2, 2.3), GOLD, base=2.6, tex=0)
    m = maske([(5, 2), (18, 2), (18, 8), (15, 13), (13, 14), (10, 14), (8, 13), (5, 8)])
    for x, y in m:
        t = (x - 5) / 13
        b.px(x, y, GOLD[4 if t < .12 else 5 if t < .27 else 4 if t < .5 else 3 if t < .78 else 2])
    b.rect(5, 2, 18, 2, GOLD[5]); b.rect(6, 3, 17, 3, GOLD[2])
    b.rect(10, 14, 13, 17, GOLD[3]); b.rect(10, 14, 10, 17, GOLD[5]); b.rect(13, 14, 13, 17, GOLD[1])
    b.quader(6, 18, 17, 21, HOLZ, base=3, seed=2)
    b.rect(9, 19, 14, 20, GOLD[4])
    relief(b, stern5(11.5, 8, 3.6, 1.6), ROT, base=3.4, tex=0)
    b.umriss()
    return b.im


def stein():
    b = Bild(24, 24)
    relief(b, maske([(14, 9), (20, 11), (22, 16), (21, 21), (12, 21)]), STEIN, base=2, tex=.14, seed=4)
    b.umriss()
    v = Bild(24, 24)
    relief(v, maske([(6, 5), (12, 3), (16, 7), (17, 14), (15, 21), (3, 21), (1, 14), (3, 8)]), STEIN, base=3.4, tex=.14, seed=2)
    relief(v, maske([(6, 5), (12, 4), (14, 8), (9, 11), (4, 9)]), STEIN, base=4.4, tex=.06)
    for x, y in ((9, 12), (9, 13), (10, 14), (10, 15), (11, 16)):
        v.px(x, y, STEIN[1])
    v.umriss(); b.drauf(v, 0, 0)
    return b.im


def boss():
    b = Bild(24, 24)
    b.blob(11.5, 14.5, 9.4, 7.8, ROT, e=2.6, spec=False)
    for x in (6, 14):                                                  # böse Augen
        b.rect(x, 12, x + 3, 15, GOLD[5]); b.rect(x + 1, 13, x + 2, 15, HOLZ[0])
    b.rows(5, 10, ["##.........##", ".###.....###.", "...##...##..."], {"#": ROT[0]})
    b.rows(6, 17, ["###########", ".#o##o##o#.", "..#######.."], {"#": ROT[0], "o": CREME[5]})
    b.umriss()
    k = Bild(24, 24)                                                    # Krone
    relief(k, maske([(4, 1), (8, 4), (11, 0), (12, 0), (15, 4), (19, 1), (18, 8), (5, 8)]), GOLD, base=3.4)
    k.rect(5, 7, 18, 8, GOLD[2]); k.rect(11, 5, 12, 6, TUERKIS[4])
    k.umriss(); b.drauf(k, 0, 0)
    return b.im


def held():
    b = Bild(24, 24)
    relief(b, maske([(6, 15), (17, 15), (22, 22), (1, 22)]), ROT, base=3)  # Umhang
    b.umriss()
    v = Bild(24, 24)
    koerper(v, cx=11.5, cy=12.5, rx=8.6, ry=7.2)
    v.umriss(); b.drauf(v, 0, 0)
    k = Bild(24, 24)
    relief(k, maske([(6, 1), (9, 3), (11, 0), (12, 0), (14, 3), (17, 1), (16, 6), (7, 6)]), GOLD, base=3.6)
    k.umriss(); b.drauf(k, 0, 0)
    return b.im


def herz_maske(cx, cy, s):
    m = set()
    for y in range(24):
        for x in range(24):
            X, Y = (x + .5 - cx) / s, -(y + .5 - cy) / s
            if (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0:
                m.add((x, y))
    return m


def herz():
    b = Bild(24, 24)
    relief(b, herz_maske(12, 12.6, 8.6), ROSA, base=3, tex=.03)
    b.rect(6, 6, 7, 7, ROSA[5]); b.px(5, 8, ROSA[5])
    b.umriss()
    return b.im


def kernherz():
    b = Bild(24, 24)
    relief(b, herz_maske(12, 12.6, 8.2), ORANGE, base=2.8, tex=.05)
    relief(b, herz_maske(11.6, 12, 4.6), GOLD, base=3.8, tex=0)
    for x, y in ((15, 6), (16, 7), (16, 8), (17, 9), (7, 15), (8, 16), (9, 16)):
        b.px(x, y, ORANGE[1])
    b.umriss()
    return b.im


ICONS = {
    "krumel": krumel, "special": special, "damage": damage, "power": power, "sword": sword, "speed": speed, "crit": crit, "luck": luck,
    "sleep": sleep, "house": house, "building": building, "wood": wood, "ladder": ladder, "bridge": bridge,
    "trampoline": trampoline, "mark": mark, "axe": axe, "gear": gear, "ore": ore, "field": field, "block": block,
    "aoe": aoe, "light": light, "store": store, "drop": drop, "peg": peg, "ball": ball, "bin": bin_, "pack": pack,
    "gamble": gamble, "slot": slot, "offline": offline, "monster": monster, "friedhof": friedhof, "xp": xp,
    "powerup": powerup, "level": level,
    "time": time, "uhr": uhr, "coin": coin, "card": card, "core": core, "splitter": splitter, "gem": gem, "ascend": ascend,
    "board2": board2, "bell": bell, "unlock": unlock, "scratch": scratch, "gift": gift, "kiste": kiste, "depth": depth,
    "shiny": shiny, "mystery": mystery, "pokal": pokal, "stein": stein, "boss": boss, "held": held, "herz": herz, "kernherz": kernherz,
}


def add_iconsfein53(sheets):
    bilder = [f() for f in ICONS.values()]
    sheets["ui_fein"] = (streifen(bilder), 24, 24, {k: {"frames": [i], "fps": 0} for i, k in enumerate(ICONS)})


if __name__ == "__main__":
    import json
    import os
    import sys
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    path = os.path.join(root, "sprites.json")
    man = json.load(open(path))
    sh = {}
    add_iconsfein53(sh)
    img, fw, fh, anims = sh["ui_fein"]
    if "--schreiben" in sys.argv:
        img.save(os.path.join(root, "sprites", "ui_fein.png"))
        man["sprites"]["ui_fein"] = {"file": "sprites/ui_fein.png", "frameW": fw, "frameH": fh,
                                     "frames": len(anims), "animations": anims}
        with open(path, "w") as f:
            json.dump(man, f, indent=2)
            f.write("\n")
    else:                                                               # Vergleich: links alt, rechts neu
        alt = Image.open(os.path.join(root, "sprites", "ui_icons.png")).convert("RGBA")
        S, C = 4, 6
        n = len(ICONS)
        c = Image.new("RGBA", (C * (S * 48 + 24), -(-n // C) * (S * 24 + 14)), (38, 28, 58, 255))
        for i, k in enumerate(ICONS):
            x, y = i % C * (S * 48 + 24) + 8, i // C * (S * 24 + 14) + 6
            a = man["sprites"]["ui_icons"]["animations"].get(k)
            f = a["frames"][0] if a else 0
            if a:
                c.alpha_composite(alt.crop((f * 12, 0, f * 12 + 12, 12)).resize((S * 24, S * 24), Image.NEAREST), (x, y))
            c.alpha_composite(img.crop((i * 24, 0, i * 24 + 24, 24)).resize((S * 24, S * 24), Image.NEAREST), (x + S * 24 + 4, y))
        c.save(sys.argv[1] if len(sys.argv) > 1 else "/tmp/iconsfein53.png")
