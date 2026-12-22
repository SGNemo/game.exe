"""Runde 48: Tiergarten aus einem Guss.

- `park` (72x60, Boden = unterste Reihe, Mitte x 36): `barn` (Stall mit Heuboden, Schindeldach, leuchtenden Fenstern),
  `gate` (Torbogen mit Ranken; die Schrift setzt das Spiel auf das helle Brett).
- `park_small` (28x16, Boden = unterste Reihe): `fence` (24 breit, kachelbar), `bed_0..2` (Strohnest mit Kissen und
  Decke), `bowls` (Näpfe), `sack` (Futtersack).
- `zoo_deco` (32x40): Kletterbaum 1-3, Kuschelhöhle 1-3 (+ nachts), Spielzeugkiste mit Laub, Rinde, Moos und Holz.
- `cage`: Käfig mit gewölbten Stäben, Holz mit Maserung und richtigem Schloss.
Gleiche Namen, Größen und Lage wie vorher.
"""
import math

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp, streifen

HOLZ = ramp("#2a1620", "#45252a", "#653a31", "#87523a", "#a86f47", "#c8935c", "#e4bb80")
DUNKEL = ramp("#1d1120", "#301b2a", "#472a34", "#5f3b3e", "#7a5049", "#976a58")
ROT = ramp("#2c0f22", "#471831", "#65243e", "#85334a", "#a4475a", "#c0666e")
DACH = ramp("#171331", "#251d49", "#362a63", "#4a3b7e", "#64539a", "#8573b8")
LAUB = ramp("#0f2430", "#16373c", "#1f4d47", "#2f6a54", "#4a8a5e", "#77ad6c", "#aecf86")
STROH = ramp("#4a2c22", "#75482a", "#a06c32", "#c89440", "#e4ba5c", "#f6dc90")
STEIN = ramp("#221a38", "#352a4e", "#4d3f68", "#685983", "#87789e", "#aa9dbc", "#cfc5da")
ERDE = ramp("#22131e", "#3a2229", "#553535", "#704a42", "#8d6250", "#ac8064", "#caa283")
LICHT = ramp("#7a3a26", "#c06a32", "#f0a748", "#ffd27a", "#ffefb8")
CREME = ramp("#5c4450", "#8c6f6a", "#b99a80", "#d9bf98", "#efdcb6")
GOLD = ramp("#4a2618", "#7f4720", "#b97427", "#e6a83a", "#ffd968", "#fff2b0")


def laub(b, kugeln, r=LAUB, seed=0, bluete=None):
    """Laub aus Büscheln: jede Kugel hat Licht oben links, der Rand franst in Blatt-Gruppen aus"""
    n = len(r) - 1
    for k, (cx, cy, rx, ry) in enumerate(kugeln):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                h = hsh(x // 2, y // 2, seed + k)
                d = dx * dx + dy * dy + (h - .5) * .28
                if d > 1:
                    continue
                v = .46 - dx * .30 - dy * .46 + (h - .5) * .34
                if d > .72 and dy > 0:
                    v -= .18
                b.px(x, y, r[max(0, min(n, int(v * n + .5)))])
                if bluete and hsh(x, y, seed + 77) < .035 and d < .7:
                    b.px(x, y, bluete)


def brett(b, x0, y0, x1, y1, r=HOLZ, base=3, seed=0):
    """Holzbrett: Licht oben, Schatten unten, Maserung in kurzen Strichen, Nägel"""
    n = len(r) - 1
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = base
            if hsh(x // 4, y, seed) < .24:
                i -= 1
            elif hsh(x // 3, y, seed + 9) > .86:
                i += 1
            if y == y0:
                i = base + 2 if hsh(x // 3, 1, seed) > .25 else base + 1
            elif y == y1 and y1 > y0 + 1:
                i = base - 1
            b.px(x, y, r[max(0, min(n, i))])


def pfosten(b, x0, y0, x1, y1, r=HOLZ, seed=0):
    """Balken senkrecht: links Licht, rechts Schatten, Astlöcher"""
    n = len(r) - 1
    w = max(1, x1 - x0)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            t = (x - x0) / w
            i = 4 if t < .3 else 3 if t < .7 else 1
            if hsh(x, y // 3, seed) < .2:
                i -= 1
            b.px(x, y, r[max(0, min(n, i))])
    for y in range(y0 + 4, y1 - 2, 9):
        if hsh(y, x0, seed) > .4:
            b.px(x0 + w // 2, y, r[0]); b.px(x0 + w // 2, y + 1, r[1])


# ------------------------------------------------------------------ Stall
def laterne(b, x, y):
    b.px(x, y - 1, STEIN[2]); b.rect(x - 1, y, x + 1, y, STEIN[3])
    b.rect(x - 1, y + 1, x + 1, y + 3, LICHT[3]); b.px(x, y + 2, LICHT[4]); b.px(x + 1, y + 3, LICHT[2])
    b.rect(x - 1, y + 4, x + 1, y + 4, STEIN[1])


def fenster(b, x, y, w, h):
    b.rect(x - 1, y - 1, x + w, y + h, HOLZ[1]); b.rect(x - 1, y - 1, x + w, y - 1, HOLZ[5])
    for j in range(h):
        for i in range(w):
            v = 3 - (j > h * .6) - (i > w * .7) + (i < 2 and j < 2)
            b.px(x + i, y + j, LICHT[max(1, v)])
    for j in range(h):
        b.px(x + w // 2, y + j, HOLZ[1])
    for i in range(w):
        b.px(x + i, y + h // 2, HOLZ[1])
    # Fensterbrett mit Blumenkasten
    b.rect(x - 2, y + h + 1, x + w + 1, y + h + 1, HOLZ[4]); b.rect(x - 2, y + h + 2, x + w + 1, y + h + 2, HOLZ[2])
    for i in range(-1, w + 1):
        c = hsh(i, x, 3)
        b.px(x + i, y + h, LAUB[4] if c < .5 else LAUB[2])
        if c > .66:
            b.px(x + i, y + h - 1, "#e87aa6" if c > .83 else "#ffd27a")


def barn():
    b = Bild(72, 60)
    x0, x1, g = 12, 60, 58
    wt = 31                                       # Wand beginnt
    # Rückseite Giebel: Wand unter dem Dach (Mansarddach)
    def dach(y):                                  # halbe Breite je Zeile
        if y < 6:
            return -1
        if y < 17:
            return 5 + (y - 6) * 1.35
        return 19.9 + (y - 17) * .62
    for y in range(6, wt + 1):
        hw = dach(y)
        for x in range(int(36 - hw), int(36 + hw) + 1):
            b.px(x, y, ROT[2])
    # Bretterwand: senkrechte Bretter mit Fugen, unten dunkler und feucht
    for y in range(8, g + 1):
        for x in range(x0, x1 + 1):
            if y <= wt and abs(x + .5 - 36.5) > dach(y) - 1:
                continue
            k = (x - x0) // 4
            f = (x - x0) % 4
            i = 3 if f else 1
            if f == 1:
                i = 4
            if hsh(k, 0, 5) > .62 and f:
                i -= 1
            if hsh(x, y // 4, 8) < .16:
                i -= 1
            if y < wt + 3:
                i -= 1                             # Schatten des Dachs
            if x > x1 - 7:
                i -= 1
            if y > g - 4 and hsh(x, y, 2) < .6:
                i -= 1
            b.px(x, y, ROT[max(0, min(5, i))])
    # Steinsockel
    for x in range(x0, x1 + 1):
        s = (x + 1) // 5
        for y in range(g - 2, g + 2):
            i = 3 + (hsh(s, 1, 4) > .5) - ((x + 1) % 5 == 0) * 2 - (y > g) + (y == g - 2)
            b.px(x, y, STEIN[max(0, min(6, i))])
    # Eckbalken und Querbalken
    pfosten(b, x0, wt, x0 + 1, g - 3, CREME, 1); pfosten(b, x1 - 1, wt, x1, g - 3, CREME, 2)
    brett(b, x0 + 2, wt + 1, x1 - 2, wt + 2, CREME, 2, 3)
    # Dach: zwei Schindel-Flächen, Reihen versetzt, mit Moos
    for y in range(4, wt + 2):
        hw = dach(max(6, y))
        for s in (-1, 1):
            for q in range(6):
                x = int(round(36 + s * (hw + 2.4 - q)))
                row = y // 3
                i = 3 if s < 0 else 2
                if y % 3 == 2:
                    i -= 2
                elif (x + row * 2) % 4 == 0:
                    i -= 1
                elif y % 3 == 0 and hsh(x, y, 6) > .4:
                    i += 1
                if q == 0:
                    i = 4 if s < 0 else 3
                if q >= 5:
                    i = 0
                c = DACH[max(0, min(5, i))]
                if hsh(x // 2, y // 2, 31) < (.20 if y > 17 else .06):
                    c = LAUB[3 if y % 3 else 4]
                b.px(x, y, c)
    b.rect(30, 3, 42, 3, DACH[5]); b.rect(30, 4, 42, 5, DACH[2]); b.rect(31, 4, 41, 4, DACH[3])
    # Wetterhahn
    b.rect(36, -0, 36, 2, STEIN[4]); b.px(35, 0, GOLD[4]); b.px(37, 0, GOLD[3]); b.px(38, 0, GOLD[2]); b.px(34, 1, GOLD[3]); b.px(37, 1, GOLD[2]); b.px(35, 1, GOLD[3])
    # Heuboden-Luke
    for y in range(13, 24):
        hw = 6 if y > 15 else 6 - (15 - y)
        b.rect(36 - hw - 1, y, 36 + hw + 1, y, CREME[3 if y < 15 else 2])
        b.rect(36 - hw, y, 36 + hw, y, DUNKEL[0])
    for y in range(17, 24):
        for x in range(30, 43):
            if y > 18 + abs(x - 35) * .35 + hsh(x, 1, 9) * 1.6:
                b.px(x, y, STROH[max(1, min(5, 4 - (y - 18) // 2 + (hsh(x, y, 3) > .7) - (hsh(x, y, 4) < .25)))])
    brett(b, 28, 24, 44, 25, HOLZ, 3, 12)
    for x in (31, 34, 39, 41):                    # Halme hängen über die Kante
        b.px(x, 26, STROH[3]); b.px(x, 25, STROH[4])
    laterne(b, 36, 11)
    # Tor: zwei Flügel mit Kreuz, einer steht einen Spalt offen, warmes Licht dahinter
    brett(b, 24, 35, 48, 36, CREME, 3, 7)
    b.rect(25, 37, 47, g, DUNKEL[0])
    for a, z in ((25, 34), (38, 47)):
        for y in range(37, g + 1):
            for x in range(a, z + 1):
                f = (x - a) % 3
                i = 2 - (f == 0) + (f == 1) - (hsh(x, y // 3, 14) < .2)
                b.px(x, y, ROT[max(0, i)])
        for y in range(37, g + 1):
            t = (y - 37) / (g - 37)
            for q in (0, 1):
                b.px(a + round(t * (z - a)) + 0, y - q, CREME[3 - q]); b.px(z - round(t * (z - a)), y - q, CREME[2 - q + 1])
        b.rect(a, 37, z, 37, CREME[3]); b.rect(a, g, z, g, CREME[1]); b.rect(a, 47, z, 47, CREME[2])
        for y in range(37, g + 1):
            b.px(a, y, CREME[3]); b.px(z, y, CREME[1])
    for y in range(38, g + 1):
        for x in (35, 36, 37):
            b.px(x, y, LICHT[1 if x == 36 else 0] if y < 50 else STROH[2 if hsh(x, y) > .4 else 1])
    fenster(b, 15, 39, 6, 7); fenster(b, 51, 39, 6, 7)
    # Hufeisen, Wagenrad, Eimer, Efeu
    for x, y in ((35, 31), (35, 32), (36, 33), (37, 33), (38, 32), (38, 31)):
        b.px(x, y, STEIN[5])
    for k in range(16):
        a = k / 16 * math.tau
        b.px(round(55 + math.cos(a) * 4.4), round(54 + math.sin(a) * 4.4), HOLZ[5 if a > math.pi else 3])
    for k in range(-3, 4):
        b.px(55 + k, 54, HOLZ[3]); b.px(55, 54 + k, HOLZ[4])
    b.px(55, 54, HOLZ[6])
    for y in range(29, g - 1):
        w = 1 + (hsh(y, 2, 21) > .45) + (y > 46)
        for x in range(x0 - 1, x0 - 1 + w + 1):
            if hsh(x, y, 22) > .25:
                b.px(x, y, LAUB[2 + int(hsh(x, y, 23) * 3)])
    b.umriss()
    return b.im


def gate():
    b = Bild(72, 60)
    g, D = 59, 9                                  # D: Dach und Schild tiefer (sonst hinter der Kopfzeile)
    for a in (20, 48):
        pfosten(b, a, 26 + D, a + 3, g, HOLZ, a)
        for y in range(g - 4, g + 1):
            b.rect(a - 1, y, a + 4, y, STEIN[3 if y < g - 1 else 2])
        b.rect(a - 1, g - 4, a + 3, g - 4, STEIN[5]); b.px(a + 1, g - 2, STEIN[1])
        # Streben
        s = 1 if a == 20 else -1
        q = a + 4 if s > 0 else a - 1
        for k in range(5):
            b.px(q + s * k, 34 + D - k, HOLZ[4]); b.px(q + s * k, 35 + D - k, HOLZ[2])
    # Schild mit Rahmen, Schindeldach darüber
    brett(b, 16, 17 + D, 55, 28 + D, HOLZ, 2, 4)
    b.rect(18, 19 + D, 53, 26 + D, CREME[3])
    for y in range(19, 27):
        for x in range(18, 54):
            h = hsh(x // 5, y, 41)
            b.px(x, y + D, CREME[4 if h > .72 else 2 if h < .12 or y == 26 or x == 53 else 3])
    for x, y in ((18, 19), (53, 19), (18, 26), (53, 26)):
        b.px(x, y + D, HOLZ[1])
    for y in range(9, 17):
        hw = 15 + (y - 9) * 1.05
        for x in range(int(36 - hw), int(36 + hw)):
            row = y // 3
            i = 3 - (x > 40) - ((x + row * 2) % 4 == 0) - 2 * (y % 3 == 2) + (y % 3 == 0 and hsh(x, y, 2) > .5) + (y == 9) * 2
            c = DACH[max(0, min(5, i))]
            if hsh(x // 2, y // 2, 17) < .16:
                c = LAUB[4 if y % 3 == 0 else 3]
            b.px(x, y + D, c)
    # Pfoten-Zeichen auf dem First
    for x, y in ((34, 6), (36, 5), (38, 6), (35, 8), (36, 8), (37, 8), (36, 7), (35, 7), (37, 7)):
        b.px(x, y + D, GOLD[4 if x < 37 else 3])
    # Ranken mit Blüten an beiden Pfosten
    for a in (20, 48):
        for y in range(25 + D, g - 4):
            w = math.sin(y * .75 + a) * 2.4
            for q in (0, 1):
                x = round(a + 1.5 + w) + q
                if hsh(x, y, a) > .22:
                    b.px(x, y, LAUB[3 + q if w < 1 else 2 + q])
            if y % 6 == a % 6:
                x = round(a + 1.5 + w)
                b.px(x, y, "#f08ab4"); b.px(x + 1, y, "#c85c90"); b.px(x, y - 1, "#ffd0e0")
    laterne(b, 17, 30 + D); laterne(b, 54, 30 + D)
    b.px(17, 28 + D, STEIN[2]); b.px(54, 28 + D, STEIN[2])
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Kleines
def fence():
    b = Bild(28, 16)
    for y0 in (5, 10):
        for x in range(2, 26):
            for q in range(2):
                i = (5 if q == 0 else 2) - (hsh(x // 3, y0 + q, 3) < .25)
                b.px(x, y0 + q, HOLZ[i])
            b.px(x, y0 + 2, OUT); b.px(x, y0 - 1, OUT)
    for a, t in ((4, 2), (12, 3), (20, 2)):
        for y in range(t, 16):
            b.px(a - 1, y, OUT); b.px(a + 3, y, OUT)
        pfosten(b, a, t, a + 2, 15, HOLZ, a)
        b.px(a, t, HOLZ[6]); b.px(a + 1, t - 1, HOLZ[5]); b.px(a + 1, t - 2, OUT); b.px(a, t - 1, OUT); b.px(a + 2, t - 1, OUT)
        b.px(a + 1, 6, STEIN[5]); b.px(a + 1, 11, STEIN[5])
    return b.im


def bed(k):
    b = Bild(28, 16)
    for y in range(8, 16):                       # Nest: dunkle Mulde, Halme legen sich im Bogen herum
        for x in range(2, 26):
            dx, dy = (x + .5 - 14) / 11.5, (y + .5 - 11.6) / 3.9
            d = dx * dx + dy * dy + (hsh(x // 2, y, 5) - .5) * .2
            if d > 1:
                continue
            i = 3 + (dy < -.3) - (dy > .5) + (hsh(x // 2, y, k + 2) > .7) - (hsh(x // 3, y, k + 6) < .3)
            if d < .45:
                i = 1 + (hsh(x, y, 4) > .6)
            b.px(x, y, STROH[max(0, min(5, i))])
    for x, y, s in ((1, 10, 1), (3, 7, 1), (24, 8, -1), (26, 11, -1), (9, 14, 1)):
        b.px(x, y, STROH[4]); b.px(x + s, y + 1, STROH[3])
    C = [ramp("#2e1f5a", "#46317e", "#6248a2", "#8468c2", "#ab92dc"), ramp("#4a1a3c", "#702a52", "#983f68", "#bf5f82", "#e290a4"),
         ramp("#173350", "#234c6e", "#346a8c", "#5089a6", "#7fb0c2")][k]
    for y in range(7, 14):                       # Decke mit Karos und Faltenwurf
        for x in range(13, 23):
            t = (x - 13) / 9
            if y < 8 + abs(t - .45) * 2.2 or y > 13 - (t > .8):
                continue
            i = 3 - (y > 11) - (t > .7) + (y < 9)
            if (x - 13) % 4 == 3 or (y - 7) % 3 == 2:
                i = min(4, i + 1)
            b.px(x, y, C[max(0, i)])
    for x, y in ((6, 8), (7, 8), (8, 8), (9, 8), (10, 8)):
        b.px(x, y, CREME[4])
    b.rect(5, 9, 11, 10, CREME[3]); b.rect(6, 11, 11, 11, CREME[2]); b.px(11, 9, CREME[2]); b.px(6, 9, CREME[4]); b.px(8, 10, CREME[2])
    b.umriss()
    return b.im


def bowls():
    b = Bild(28, 16)
    for a, c, f in ((3, ramp("#5a1f2e", "#8c3440", "#bc5450", "#e08a70"), "#c8935c"), (12, ramp("#1c3458", "#2c5480", "#477ca6", "#7cadc8"), "#7fb0c2"),
                    (20, ramp("#3c2458", "#5c3a80", "#8258a6", "#b08cc8"), "#77ad6c")):
        w = 6
        b.rect(a, 12, a + w, 12, c[3]); b.rect(a, 13, a + w, 14, c[2]); b.rect(a + 1, 15, a + w - 1, 15, c[1])
        b.px(a + w, 13, c[1]); b.px(a + w, 14, c[1]); b.px(a + 1, 13, c[3])
        for x in range(a + 1, a + w):
            b.px(x, 11 if hsh(x, a) > .35 else 12, f); b.px(x, 12, ERDE[3] if f != "#7fb0c2" else "#477ca6")
    b.umriss()
    return b.im


def sack():
    b = Bild(28, 16)
    b.blob(14, 10.5, 6.2, 5.6, ERDE[1:], e=3, spec=False)
    for y in range(6, 15):
        for x in range(8, 20):
            if b.has(x, y) and (x + y) % 3 == 0 and hsh(x, y, 5) > .45:
                b.px(x, y, ERDE[4] if x < 15 else ERDE[2])
    b.rect(11, 4, 17, 5, ERDE[5]); b.rect(11, 5, 17, 5, ERDE[2])
    for x in range(11, 18):
        b.px(x, 3 if hsh(x, 7) > .4 else 4, STROH[4]); b.px(x, 4, STROH[3 if x % 2 else 4])
    for x, y in ((12, 9), (14, 8), (16, 9), (13, 11), (14, 11), (15, 11), (14, 10)):
        b.px(x, y, HOLZ[1])
    for x, y in ((3, 15), (5, 15), (22, 15), (24, 14), (21, 14)):
        b.px(x, y, STROH[4])
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Gehege-Deko
def baum(lv, f=0):
    b = Bild(32, 40)
    top = (20, 12, 7)[lv - 1]
    # Wurzelfuß und Stamm mit Rinde
    for y in range(top + 6, 40):
        w = 2.4 + max(0, y - 35) * .8
        cx = 16 + math.sin(y / 6) * .8
        for x in range(int(cx - w), int(cx + w) + 1):
            t = (x - cx + w) / (2 * w)
            i = 4 if t < .25 else 3 if t < .6 else 1
            if hsh(x, y // 3, 11) < .28:
                i -= 1
            b.px(x, y, HOLZ[max(0, i)])
    # Plattformen mit Stütze, Kante und Teppich
    for k in range(lv):
        y = (33, 25, 17)[k]
        a, z = ((3, 14) if k % 2 == 0 else (18, 29))
        brett(b, a, y, z, y + 2, HOLZ, 3, 20 + k)
        T = (ramp("#702a52", "#bf5f82", "#e290a4"), ramp("#234c6e", "#5089a6", "#7fb0c2"), ramp("#75482a", "#e4ba5c", "#f6dc90"))[k]
        for x in range(a + 2, z - 1):
            b.px(x, y, T[1 + (x % 3 == 0)]); b.px(x, y + 1, T[0])
        for q in range(3):
            b.px((z - q) if k % 2 == 0 else (a + q), y + 3 + q, HOLZ[2])
    # Krone
    o = (0, 1, 0, -1)[f % 4]
    c = top
    laub(b, [(10 + o, c + 3, 7, 5), (22 + o, c + 3, 7, 5), (16 + o, c - 1, 8.5, 6.4), (12 + o, c - 0, 5, 4.4), (20 + o, c + 1, 5, 4)], seed=lv * 7, bluete="#f08ab4")
    if lv >= 2:                                  # Kratzseil mit Quaste
        x = 26 if lv == 2 else 5
        y0 = 28 if lv == 2 else 20
        for y in range(y0, y0 + 7):
            b.px(x, y, STROH[4 if y % 2 else 2])
        b.rect(x - 1, y0 + 7, x + 1, y0 + 8, "#bf5f82"); b.px(x - 1, y0 + 7, "#e290a4")
    if lv >= 3:                                  # Vogelhäuschen am Stamm
        b.rect(19, 12, 25, 16, HOLZ[4]); b.rect(24, 12, 25, 16, HOLZ[2])
        for k in range(4):
            b.rect(19 - 1 + k, 11 - k, 26 - k, 11 - k, ROT[4 if k else 3])
        b.rect(21, 13, 22, 14, OUT); b.px(22, 15, GOLD[4])
        laterne(b, 9, 20)
    b.umriss()
    return b.im


def hoehle(lv, nacht=False):
    b = Bild(32, 40)
    rx, ry = 14.5, 12.8
    cy = 39.5
    # Hügel aus Erde mit eingelassenen Steinen
    for y in range(int(cy - ry), 40):
        for x in range(32):
            dx, dy = (x + .5 - 16) / rx, (y + .5 - cy) / ry
            d = abs(dx) ** 2.3 + abs(dy) ** 2.3
            if d > 1 + (hsh(x // 2, y // 2, 3) - .5) * .1:
                continue
            v = 3.4 - dx * 1.7 - dy * 1.3 - 1 + (hsh(x // 2, y // 2, 7) - .5) * 1.7
            b.px(x, y, ERDE[max(0, min(6, round(v)))])
    for sx, sy, a in ((5, 36, 2.8), (26, 35, 3.2), (23, 30, 2.2), (8, 31, 2.0)):
        b.blob(sx, sy, a, a * .8, STEIN[1:], spec=False)
    # Moosdach hängt in Zipfeln herunter
    for x in range(2, 30):
        dx = (x + .5 - 16) / rx
        t = cy - ry * (max(0, 1 - abs(dx) ** 2.3) ** (1 / 2.3))
        dick = 3 + int(hsh(x // 2, 1, 9) * 4) + (2 if 8 < x < 20 else 0)
        for q in range(-1, dick):
            i = 4 - q // 2 + (hsh(x, q + 3, 5) > .7) - (hsh(x, q + 3, 6) < .25) + (x < 14) - (x > 24)
            if q == -1 and hsh(x, 4, 12) < .5:
                continue
            if t + q < 40:
                b.px(x, int(t) + q, LAUB[max(0, min(6, i))])
    # Eingang: Rundbogen aus Steinen, dahinter Stroh und warmes Dunkel
    for y in range(29, 40):
        for x in range(8, 25):
            dx, dy = (x + .5 - 16.5), (y + .5 - 37)
            d = math.hypot(dx / 6.2, dy / 6.6)
            if d <= 1 or (y > 36 and abs(dx) < 6.2):
                b.px(x, y, "#3a1f24" if (nacht or lv >= 3) and d < .75 else DUNKEL[0])
                if y > 36 + (abs(dx) < 3) * -1 + (hsh(x, 1, 2) > .5):
                    b.px(x, y, STROH[4 if hsh(x, y, 8) > .55 else 2])
            elif d < 1.32 and y <= 38:
                k = int((math.atan2(dy, dx) + math.pi) / .42)
                i = 4 - (dx > 2) - (hsh(k, 1, 3) > .6) + (dy < -4 and dx < 0)
                if abs(((math.atan2(dy, dx) + math.pi) / .42) % 1) < .17:
                    i = 1
                b.px(x, y, STEIN[i])
    if nacht:                                    # zwei schlafende Augen und ein Glimmen
        for x in (14, 15, 18, 19):
            b.px(x, 34, "#ffd27a")
    if lv >= 2:
        for x, y, c in ((4, 33, "#f08ab4"), (6, 34, "#ab92dc"), (28, 34, "#ffd27a"), (25, 28, "#f08ab4")):
            b.px(x, y, c); b.px(x, y + 1, LAUB[4]); b.px(x + 1, y, "#ffe8d0")
    if lv >= 3:
        for y in range(21, 32):
            b.px(28, y, HOLZ[3 if y % 3 else 4]); b.px(29, y, HOLZ[1])
        b.rect(25, 20, 29, 20, HOLZ[4]); laterne(b, 26, 22)
        for x in range(10, 23):                  # Wimpelkette über dem Eingang
            y = 28 - 0 + round(math.sin((x - 10) / 12 * math.pi) * 1.4)
            b.px(x, y, CREME[3])
            if x % 3 == 0:
                b.px(x, y + 1, ("#e290a4", "#7fb0c2", "#ffd27a", "#ab92dc")[x // 3 % 4]); b.px(x, y + 2, ("#983f68", "#346a8c", "#a06c32", "#6248a2")[x // 3 % 4])
    b.umriss()
    return b.im


def truhe():
    b = Bild(32, 40)
    # Spielzeug schaut heraus
    b.blob(12, 28, 3.6, 3.6, ramp("#5a1226", "#8c2036", "#c23a4c", "#e8686a", "#ffa898"))
    for x in range(9, 16):
        if b.has(x, 28):
            b.px(x, 28, "#ffe8d0")
    for y in range(24, 33):
        b.px(17, y, "#5089a6"); b.px(18, y, "#346a8c")
    b.blob(17.5, 24, 2.4, 1.8, ramp("#234c6e", "#5089a6", "#9ed0d8"), spec=False)
    b.blob(22, 28.5, 3, 3, STROH[1:])           # Teddy
    b.px(20, 26, STROH[2]); b.px(24, 26, STROH[2]); b.px(19, 25, STROH[3]); b.px(24, 25, STROH[3]); b.px(21, 28, OUT); b.px(23, 28, OUT); b.px(22, 29, "#75482a")
    for y0, sd in ((31, 1), (34, 2), (37, 3)):
        brett(b, 8, y0, 24, y0 + 2, HOLZ, 3, sd * 5)
    for x in (8, 16, 24):
        for y in range(31, 40):
            b.px(x, y, STEIN[4 if x < 20 else 2]); b.px(x + (1 if x < 20 else -1), y, STEIN[2] if x == 16 else b.p[x + (1 if x < 20 else -1), y])
        b.px(x, 32, STEIN[6]); b.px(x, 38, STEIN[6])
    b.rect(7, 30, 25, 30, HOLZ[5]); b.rect(7, 31, 25, 31, HOLZ[1])
    b.rect(14, 33, 18, 36, GOLD[3]); b.rect(14, 33, 18, 33, GOLD[4]); b.rect(18, 34, 18, 36, GOLD[2]); b.px(16, 34, OUT); b.px(16, 35, OUT)
    b.blob(28, 37.8, 2.2, 2.2, ramp("#173350", "#346a8c", "#5089a6", "#9ed0d8")); b.px(28, 38, "#ffd27a"); b.px(27, 38, "#ffd27a")
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Käfig
def kaefig(art, f=0):
    b = Bild(16, 16)
    if art == "cage_block":                      # Zelle im Fels: Dunkel hinter den Stäben
        for y in range(16):
            for x in range(16):
                b.px(x, y, STEIN[0 if 2 <= x <= 13 and 2 <= y <= 13 and hsh(x // 2, y // 2, 3) > .2 else 1])
    leer = art == "cage_empty"
    for x in (1, 4, 7, 10, 13):
        if leer and x in (7, 10):
            continue
        for y in range(2, 14):
            b.px(x, y, STEIN[6 if y in (3, 4) else 5 if y < 11 else 4]); b.px(x + 1, y, STEIN[2])
        b.px(x, 8, STEIN[3])
    for y0, sd in ((0, 2), (14, 5)):
        for x in range(16):
            b.px(x, y0, HOLZ[5 if hsh(x // 3, y0, sd) > .3 else 4]); b.px(x, y0 + 1, HOLZ[2 if hsh(x // 2, y0, sd) > .3 else 1])
        for x in (0, 15):
            b.px(x, y0, GOLD[4]); b.px(x, y0 + 1, GOLD[2])
        b.px(7, y0, STEIN[5]); b.px(8, y0, STEIN[3])
    if not leer:
        o = f
        b.px(7 + o, 7, STEIN[5]); b.px(8 + o, 7, STEIN[4]); b.px(6 + o, 8, STEIN[5]); b.px(9 + o, 8, STEIN[3])
        for y in range(9, 13):
            for x in range(5, 11):
                b.px(x + o, y, GOLD[4 if x < 7 and y < 11 else 3 if x < 9 else 2]) if not (y == 12 and x in (5, 10)) else None
        b.px(6 + o, 9, GOLD[5]); b.px(7 + o, 10, OUT); b.px(8 + o, 10, OUT); b.px(7 + o, 11, OUT)
        for x in range(5, 11):
            if x in (5, 10):
                b.px(x + o, 9, GOLD[2])
    return b.im


def namen(a):
    return a["frames"] if isinstance(a, dict) else a[0]


def add_tiergarten48(sheets):
    fr = [barn(), gate()]
    sheets["park"] = (streifen(fr), 72, 60, {"barn": {"frames": [0], "fps": 1}, "gate": {"frames": [1], "fps": 1}})
    fr = [fence(), bed(0), bed(1), bed(2), bowls(), sack()]
    sheets["park_small"] = (streifen(fr), 28, 16, {k: {"frames": [i], "fps": 1} for i, k in enumerate(("fence", "bed_0", "bed_1", "bed_2", "bowls", "sack"))})
    alt = sheets["zoo_deco"][3]
    fr, an = [], {}
    for k, v in alt.items():
        n = len(namen(v))
        an[k] = {"frames": list(range(len(fr), len(fr) + n)), "fps": v["fps"] if isinstance(v, dict) else v[1]}
        for f in range(n):
            fr.append(baum(int(k[-1]), f) if k.startswith("tree") else truhe() if k == "toybox" else hoehle(3, True) if k == "cave_night" else hoehle(int(k[-1])))
    sheets["zoo_deco"] = (streifen(fr), 32, 40, an)
    alt = sheets["cage"][3]
    fr, an = [], {}
    for k, v in alt.items():
        n = len(namen(v))
        an[k] = {"frames": list(range(len(fr), len(fr) + n)), "fps": v["fps"] if isinstance(v, dict) else v[1]}
        fr += [kaefig(k, (0, 1, 0, -1)[f % 4] if n > 1 else 0) for f in range(n)]
    sheets["cage"] = (streifen(fr), 16, 16, an)


if __name__ == "__main__":                       # Vorschau: python3 tools/sprites_tiergarten48.py <bild.png>
    import sys
    al = [barn(), gate(), fence(), bed(0), bed(1), bed(2), bowls(), sack(), baum(1), baum(2), baum(3), hoehle(1), hoehle(2), hoehle(3), hoehle(3, True), truhe(), kaefig("cage_block"), kaefig("cage_open"), kaefig("cage_empty")]
    s, W = 6, 1700
    im = Image.new("RGB", (W, 900), (40, 32, 58)); x = y = 4; rh = 0
    for a in al:
        q = a.resize((a.width * s, a.height * s), 0)
        if x + q.width > W:
            x, y, rh = 4, y + rh + 6, 0
        im.paste(q, (x, y), q); x += q.width + 6; rh = max(rh, q.height)
    im.crop((0, 0, W, y + rh + 4)).save(sys.argv[1])
