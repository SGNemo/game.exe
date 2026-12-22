"""Runde 49: Basislager, Förderkorb, Trampolin, Tresor und Truhe mit echtem Licht und mehr Struktur.

Gleiche Namen, Größen, Bildzahl und Lage wie vorher; gemalt mit mal47 (Leitern, Körnung, dunkler Rand).
Wird von make_sprites.main() aufgerufen: add_mine49(sheets). Vorschau: python3 tools/sprites_mine49.py
"""
import math

from PIL import Image

from mal47 import OUT, Bild, hsh, hx, ramp
from sprites_mine48 import EISEN, GRAS, HOLZ, MESS, STEIN, g, setze

FEUER = ramp("#7a2216", "#c04420", "#ee7c2a", "#ffb040", "#ffdc74", "#fff4c4")
ZIEGEL = ramp("#2a1630", "#46264a", "#663c5e", "#885672", "#ac7886", "#d0a09c")
BLAU = ramp("#141c48", "#22387c", "#365ca4", "#5486c8", "#86b4e8", "#c4e0fc")
ROT = ramp("#48141c", "#7c2a28", "#ac4a34", "#d87444", "#f4a064", "#ffd4a0")
ROSA = ramp("#4a1238", "#7c2254", "#b03c74", "#d86494", "#f49cb8", "#ffd4dc")
STOFF = ramp("#4c3848", "#786070", "#a89098", "#d4c4c0", "#f4ece0")
GOLD = ramp("#4a2412", "#7c4a1c", "#b47a28", "#e4ac3c", "#ffd868", "#fff4b8")
TUER = ramp("#3a2016", "#5e381c", "#8a5626", "#b87e34", "#dca64c", "#fcd880")
SCHLEIM = ramp("#143a26", "#22643a", "#389450", "#62c060", "#a0e47c", "#dcffb4")


# ---------------------------------------------------------------- Bausteine
def brett(b, x0, x1, y0, y1, s=0, r=HOLZ, base=3):
    """liegendes Brett: helle Oberkante, lange Maserung, Hirnholz an den Enden"""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = base + (1.4 if y == y0 else 0) - (1 if y == y1 and y1 > y0 else 0)
            i += (hsh(x // 3, y, s) - .5) * 1.7 - (x > x0 + (x1 - x0) * .75) * .5
            b.px(x, y, g(r, i))
    if y1 - y0 >= 1:
        b.px(x1, y0 + 1, r[4]); b.px(x0, y0 + 1, r[4])


def pfosten(b, x, y0, y1, s=0, r=HOLZ, w=2, base=3):
    """stehender Pfosten: Licht links, Maserung und ein Ast"""
    for y in range(y0, y1 + 1):
        for k in range(w):
            i = base + .9 - k * 1.9 / max(1, w - 1) + (hsh(k, y // 2, s) - .5) * 1.3
            b.px(x + k, y, g(r, i))
    if y1 - y0 > 6:
        b.px(x, y0 + 3 + int(hsh(x, s, 2) * (y1 - y0 - 5)), r[1])
    b.px(x, y0, r[5] if base > 2 else r[4])


def laterne(b, x, y, s=0):
    """kleine Laterne 5x6: Haube, Glas mit Flamme, Fuß"""
    b.rect(x + 1, y, x + 3, y, EISEN[3]); b.px(x + 1, y, EISEN[4])
    b.rect(x, y + 1, x + 4, y + 1, EISEN[2]); b.px(x, y + 1, EISEN[3])
    for yy in range(y + 2, y + 5):
        b.px(x, yy, EISEN[2]); b.px(x + 4, yy, EISEN[1])
        b.rect(x + 1, yy, x + 3, yy, "#f4b04c")
    b.px(x + 1, y + 2, "#ffd884"); b.px(x + 2, y + 2, "#ffd884")
    b.px(x + 2, y + 3, "#fff4c4"); b.px(x + 1 + s % 2, y + 3, "#ffe49a"); b.px(x + 2, y + 4, "#fff4c4"); b.px(x + 3, y + 4, "#d88434")
    b.rect(x, y + 5, x + 4, y + 5, EISEN[2]); b.px(x, y + 5, EISEN[4])


def flamme(b, cx, base, h, f, w=3.0, s=0):
    """Flamme aus Zungen: außen Rot, innen hell; vier ruhige Bilder"""
    ph = f * math.pi / 2
    zungen = [(0, h, w), (-w * .75, h * .58, w * .62), (w * .8, h * .5, w * .6)]
    for y in range(base - h, base + 1):
        for x in range(cx - 8, cx + 9):
            v = 0
            for n, (ox, zh, zw) in enumerate(zungen):
                zh = zh + (math.sin(ph + n * 2.1 + s) * (1.1 if n else .5))
                t = (base - y) / max(1, zh)
                if t > 1.02:
                    continue
                sw = math.sin(ph + t * 2.6 + n * 1.7) * t * 1.2
                hw = zw * max(0, 1 - t) ** .75 * (.82 + .5 * min(1, t * 3)) + .35
                d = abs(x + .0 - cx - ox - sw) / hw
                if d <= 1:
                    v = max(v, (1 - d) * 1.0 + (1 - t) * .75 + .02)
            if v > 0:
                b.px(x, y, FEUER[max(0, min(5, int(v * 3.3 + .35)))])


def stein(b, x, y, w, h, s):
    """runder Feuerstein mit Licht oben links"""
    for yy in range(h):
        for xx in range(w):
            if h > 1 and yy == 0 and xx == w - 1 and hsh(s, 1) > .3:
                continue
            i = 4.4 - yy * 1.3 - xx * .7 + (hsh(xx, yy, s) - .5)
            b.px(x + xx, y + yy, g(STEIN, i))


def ring(b, x0, x1, y):
    x, n = x0, 0
    while x <= x1:
        w = min(3 if n % 3 else 2, x1 - x + 1)
        stein(b, x, y - (1 if n % 2 == 0 else 0), w, 3 if n % 2 == 0 else 2, n + x0)
        x += w; n += 1


def scheite(b, cx, y):
    """gekreuzte Scheite mit Rinde, Glut darunter"""
    for x in range(cx - 5, cx + 6):
        k = (x - cx + 5) / 10
        b.px(x, y - round(k * 2), g(HOLZ, 2.4 + (hsh(x, 1) - .5) * 1.6))
        b.px(x, y - 2 + round(k * 2), g(HOLZ, 3.1 + (hsh(x, 2) - .5) * 1.6))
    b.px(cx - 5, y, HOLZ[5]); b.px(cx + 5, y - 2, HOLZ[4]); b.px(cx - 5, y - 2, HOLZ[5]); b.px(cx + 5, y, HOLZ[5])
    for x in range(cx - 3, cx + 4):
        b.px(x, y, FEUER[2 if hsh(x, 5) > .5 else 1])


def bank(b, x0, x1, y):
    """liegender Stamm als Sitzbank: Rinde, Jahresringe am Ende"""
    for yy in range(3):
        for x in range(x0, x1 + 1):
            b.px(x, y - 2 + yy, g(HOLZ, 3.7 - yy * 1.1 + (hsh(x // 2, yy, x0) - .5) * 1.7))
    b.px(x0, y - 2, HOLZ[4]); b.px(x0, y - 1, HOLZ[5]); b.px(x0 + 1, y - 1, HOLZ[2]); b.px(x0, y, HOLZ[4])
    b.px(x1, y - 1, HOLZ[4]); b.px(x1, y, HOLZ[2])
    b.px(x0 + 4, y - 2, GRAS[3]); b.px(x0 + 5, y - 2, GRAS[4]); b.px(x0 + 5, y - 1, GRAS[2])


# ---------------------------------------------------------------- Basislager 32x24, Boden = Reihe 23
B0 = 23


def feuer(l, f):
    b = Bild(32, 24)
    glut = Bild(32, 24)
    if l >= 3:                                   # zwei Pfosten mit Lichterkette und Wimpeln
        pfosten(b, 1, 6, B0 - 2, 3); pfosten(b, 29, 6, B0 - 2, 5)
    if l >= 2:
        bank(b, 1, 8, B0 - 1); bank(b, 23, 30, B0 - 1)
        b.rect(3, B0 - 5, 4, B0 - 4, ROT[3]); b.px(3, B0 - 5, ROT[5])
        b.rect(27, B0 - 5, 28, B0 - 4, BLAU[3]); b.px(27, B0 - 5, BLAU[5])
    ring(b, 9, 22, B0 - 1)
    scheite(b, 16, B0 - 2)
    b.umriss()
    if l >= 3:
        for x in range(3, 29):
            y = 7 + round(math.sin((x - 2) / 27 * math.pi) * 3)
            b.px(x, y, HOLZ[2])
            if (x - 2) % 4 == 3:
                k = (x // 4) % 4
                c = (GOLD, ROSA, BLAU, SCHLEIM)[k]
                b.px(x, y + 1, c[5 if (k + f) % 4 == 0 else 4]); b.px(x, y + 2, c[3])
    h = {1: 7, 2: 8, 3: 10}[l]
    flamme(glut, 16, B0 - 3, h, f, {1: 2.1, 2: 2.4, 3: 2.9}[l], l)
    b.drauf(glut, 0, 0)
    for n in range(l + (l == 3)):                # Funken steigen ruhig
        k = (f + n * 1.7) % 4
        x = 16 + round(math.sin(n * 2.3 + k) * (3 + l)); y = B0 - 3 - h - round(k * .9) - n % 2
        if y >= 0 and not b.has(x, y):
            b.px(x, y, FEUER[3 if k < 2 else 2])
    return b.im


def topf(b, cx, f):
    """Kessel am Dreibein über kleiner Glut, Suppe blubbert"""
    yb = B0
    for k in range(11):                          # Dreibein
        t = k / 10
        b.px(round(cx - 1 - t * 4), yb - 10 + k, g(HOLZ, 3.6 - (k % 3 == 0)))
        b.px(round(cx + 1 + t * 4), yb - 10 + k, g(HOLZ, 2.4 - (k % 4 == 0)))
    b.px(cx, yb - 11, HOLZ[5]); b.px(cx, yb - 10, HOLZ[3]); b.px(cx, yb - 9, EISEN[3])
    b.blob(cx + .5, yb - 4.6, 4.2, 3.4, EISEN, 2.4, amb=.30)
    for x in range(cx - 4, cx + 5):              # Rand und Suppe
        b.px(x, yb - 8, g(EISEN, 4.6 - (x - cx + 4) * .28))
    for x in range(cx - 3, cx + 4):
        b.px(x, yb - 7, SCHLEIM[3 if (x + f) % 3 else 4])
    b.px(cx - 2 + f, yb - 8, SCHLEIM[5]); b.px(cx + 2 - f // 2, yb - 7, SCHLEIM[5])
    b.px(cx - 4, yb - 7, EISEN[4]); b.px(cx + 4, yb - 7, EISEN[1])
    b.px(cx - 5, yb, HOLZ[2]); b.px(cx + 5, yb, HOLZ[2])


def dampf(b, cx, y0, f, s=0):
    for k in range(5):
        y = y0 - k * 2 - (f // 2)
        x = cx + round(math.sin(k * 1.4 + f * math.pi / 2 + s) * (.6 + k * .28))
        c = ("#a898c0", "#8c7ca8", "#70608c", "#584a72", "#443a5c")[k]
        if 0 <= y < 24 and not b.has(x, y):
            b.px(x, y, c)
            if k < 3 and not b.has(x + 1, y):
                b.px(x + 1, y, ("#8c7ca8", "#70608c", "#584a72")[k])


def koch(l, f):
    b = Bild(32, 24)
    cx = 16 if l == 1 else 15
    topf(b, cx, f)
    if l >= 2:                                   # Regal: Gläser, Brett, Kräuter, Wasserkrug
        pfosten(b, 2, 12, B0, 4, base=2); pfosten(b, 8, 12, B0, 6, base=2)
        brett(b, 1, 9, 11, 12, 3)
        for n, r in enumerate((ROSA, GOLD, BLAU)):
            x = 2 + n * 3 - (n == 2)
            b.rect(x, 8, x + 1, 10, r[3]); b.px(x, 8, r[5]); b.px(x, 9, r[4]); b.px(x + 1, 10, r[1])
            b.rect(x, 7, x + 1, 7, HOLZ[4 if n % 2 else 3])
        brett(b, 2, 9, 17, 17, 8, base=2)
        b.blob(5.6, 20.6, 2.3, 2.9, ramp("#3c1c1c", "#643428", "#8c5438", "#b4784e", "#d8a272", "#f4cc9c"), 2.6)
        b.rect(5, 17, 6, 18, HOLZ[4]); b.px(5, 18, HOLZ[2])
        b.px(4, 13, GRAS[4]); b.px(4, 14, GRAS[3]); b.px(4, 15, GRAS[2]); b.px(5, 13, GRAS[2]); b.px(6, 13, ROT[3]); b.px(6, 14, ROT[4]); b.px(6, 15, ROT[2])
    if l >= 3:                                   # gemauerter Ofen mit Rohr und Brot
        for y in range(13, B0 + 1):
            for x in range(21, 30):
                if y == 13 and x in (21, 29):
                    continue
                row = (y - 13) // 2
                fuge = (y - 13) % 2 == 1 and hsh(x, y, 9) > .25 or (x + row % 2 * 2) % 4 == 0 and (y - 13) % 2 == 0
                i = 3.3 - (x - 21) * .17 - (y - 13) * .05 + (hsh((x + row % 2 * 2) // 4, row, 5) - .5) * 1.6
                b.px(x, y, g(ZIEGEL, i - 1.6 if fuge else i + (.7 if y == 13 else 0)))
        for y in range(3, 13):                   # Rohr
            b.px(26, y, EISEN[4 if y % 4 else 2]); b.px(27, y, EISEN[2 if y % 4 else 1])
        b.rect(25, 3, 28, 3, EISEN[3]); b.px(25, 3, EISEN[5]); b.rect(25, 12, 28, 12, EISEN[2])
        for y in range(17, 22):                  # Feuerloch mit Bogen
            for x in range(23, 28):
                if y == 17 and x in (23, 27):
                    continue
                b.px(x, y, "#2a0e14")
        for x in range(24, 27):
            h = 2 + (x + f) % 2
            for k in range(h):
                b.px(x, 21 - k, FEUER[4 - k if x == 25 else 3 - k])
        b.px(23, 21, FEUER[1]); b.px(27, 21, FEUER[1])
        for x in range(22, 25):                  # Brotlaib obenauf
            b.px(x, 12, HOLZ[4]); b.px(x, 11, HOLZ[5])
        b.px(23, 11, HOLZ[3]); b.px(24, 12, HOLZ[3])
    b.umriss()
    for x in range(cx - 2, cx + 3):              # Glut unter dem Topf
        b.px(x, B0, FEUER[(2, 3, 4, 3, 2)[x - cx + 2] - ((x + f) % 2)])
        if abs(x - cx) < 2:
            b.px(x, B0 - 1, FEUER[3 + (x + f) % 2])
    dampf(b, cx, B0 - 10, f)
    if l >= 3:
        dampf(b, 26, 1, f, 1)
    return b.im


def decke(b, x0, x1, y0, y1, r, s=0):
    """Decke mit Falten und Karo-Naht"""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = 3.3 + (y == y0) * .9 - (y == y1) * 1.1 - ((x - x0) % 4 == 3) * 1.1 + (hsh(x, y, s) - .5) * .7
            b.px(x, y, g(r, i))


def kissen(b, x, y):
    b.rect(x, y, x + 2, y + 1, STOFF[3]); b.px(x, y, STOFF[4]); b.px(x + 1, y, STOFF[4]); b.px(x + 2, y + 1, STOFF[2])


def bett(l, f):
    b = Bild(32, 24)
    if l == 1:
        # Schlafsack auf Matte, zurückgeschlagen, Kissen
        for x in range(2, 19):
            b.px(x, B0, HOLZ[4 if x % 3 else 2])
        decke(b, 6, 17, B0 - 3, B0 - 1, BLAU, 2)
        b.px(17, B0 - 3, (0, 0, 0, 0))
        for y in range(B0 - 3, B0):
            b.px(6, y, STOFF[3 if y > B0 - 3 else 4]); b.px(7, y, STOFF[2])
        kissen(b, 3, B0 - 3); b.rect(3, B0 - 1, 5, B0 - 1, STOFF[1])
        # Kiste mit Laterne
        for y in range(18, B0 + 1):
            for x in range(21, 27):
                b.px(x, y, g(HOLZ, 3.2 - (x > 24) * .8 - ((y - 18) % 2 == 1) * 1.3 + (y == 18) * 1.4 + (hsh(x // 2, y, 3) - .5)))
        b.px(21, 20, EISEN[4]); b.px(26, 20, EISEN[2]); b.px(21, 22, EISEN[4]); b.px(26, 22, EISEN[2])
        laterne(b, 21, 12)
    else:
        # Stockbett: Pfosten, zwei Betten, Leiter
        pfosten(b, 1, 9, B0, 2); pfosten(b, 13, 9, B0, 7)
        for y0, r, s in ((11, BLAU, 1), (17, ROT, 4)):
            brett(b, 3, 12, y0 + 3, y0 + 3, s, base=2)
            decke(b, 5, 12, y0, y0 + 2, r, s)
            kissen(b, 3, y0); b.px(3, y0 + 2, STOFF[1]); b.px(4, y0 + 2, STOFF[2])
        b.rect(3, 22, 5, 23, HOLZ[2]); b.px(3, 22, HOLZ[4])                                            # Schuhe unterm Bett
        b.rect(7, 22, 10, 23, ROT[1]); b.rect(7, 22, 10, 22, ROT[3]); b.px(8, 23, GOLD[4])                 # Truhe
        for y in range(12, B0 + 1):              # Leiter
            b.px(16, y, HOLZ[2])
            if y % 3 == 0:
                b.px(15, y, HOLZ[4])
        if l == 2:
            laterne(b, 17, 14)
            b.rect(17, 20, 20, B0, HOLZ[3]); b.rect(17, 20, 20, 20, HOLZ[5]); b.rect(17, 22, 20, 22, HOLZ[1])
            for x in range(22, 31):
                b.px(x, B0, HOLZ[4 if x % 3 else 2])
            decke(b, 24, 30, B0 - 3, B0 - 1, BLAU, 6)
            kissen(b, 22, B0 - 3); b.rect(22, B0 - 1, 23, B0 - 1, STOFF[1])
        else:
            pfosten(b, 17, 10, B0, 3); pfosten(b, 29, 10, B0, 8)
            sw = (0, 0, 1, 0)[f]
            for x in range(18, 30):              # Hängematte mit Streifen und Fransen
                t = (x - 17.5) / 12
                y = 12 + round(math.sin(t * math.pi) * 2.6) + (sw if .25 < t < .75 else 0)
                if .06 < t < .95:
                    c = (ROSA, ROSA, ROT, ROSA)[(x // 2) % 4]
                    b.px(x, y, c[min(len(c) - 1, 4)]); b.px(x, y + 1, c[3]); b.px(x, y + 2, c[1])
                    if x % 2:
                        b.px(x, y + 3, c[2])
                else:
                    b.px(x, y, STOFF[2])
            b.px(18, 11, STOFF[3]); b.px(29, 11, STOFF[3])
            for y in range(0, 1):
                b.px(23, y, EISEN[3])
            laterne(b, 21, 1, f // 2)
    b.umriss()
    return b.im


def amboss(b, x, y):
    """kleiner Amboss 6x4 mit Horn"""
    for k in range(6):
        b.px(x + k, y, EISEN[5 if k < 2 else 4])
    b.rect(x + 1, y + 1, x + 5, y + 1, EISEN[3]); b.px(x, y + 1, EISEN[2])
    b.rect(x + 2, y + 2, x + 4, y + 2, EISEN[2])


def werkbank(l, f):
    b = Bild(32, 24)
    if l == 1:
        # zwei Böcke, dicke Platte, Säge und Werkstück
        for x in (7, 21):
            for k in range(3):
                b.px(x - k // 2 - (k > 0), B0 - 2 + k, HOLZ[3]); b.px(x + 1 + k // 2 + (k > 0), B0 - 2 + k, HOLZ[2])
            b.rect(x - 1, B0 - 1, x + 2, B0 - 1, HOLZ[2])
        brett(b, 4, 27, B0 - 4, B0 - 3, 5)
        for x in (9, 15, 22):
            b.px(x, B0 - 3, HOLZ[1])
        amboss(b, 11, B0 - 7)
        b.rect(19, B0 - 6, 23, B0 - 5, HOLZ[4]); b.rect(19, B0 - 6, 23, B0 - 6, HOLZ[5]); b.px(23, B0 - 5, HOLZ[2])
        b.px(25, B0 - 5, EISEN[4]); b.px(26, B0 - 5, EISEN[3])
    else:
        # Werkzeugwand
        for y in range(1, 8):
            for x in range(2, 19):
                b.px(x, y, g(HOLZ, 1.5 + (y == 1) * 1.3 + (hsh(x // 4, y // 2, 6) - .5) * .9 - (y % 3 == 0) * .5 - (x == 18)))
        b.rect(4, 3, 4, 6, HOLZ[4]); b.rect(3, 2, 5, 2, EISEN[4]); b.px(3, 2, EISEN[5]); b.px(5, 3, EISEN[2])         # Hammer
        b.rect(7, 4, 7, 6, ROT[3]); b.rect(7, 2, 7, 3, EISEN[4]); b.px(7, 4, ROT[5])                                  # Schraubenzieher
        b.px(9, 2, EISEN[4]); b.px(11, 2, EISEN[3]); b.rect(10, 3, 10, 6, EISEN[3]); b.px(9, 3, EISEN[4]); b.px(11, 3, EISEN[2]); b.px(10, 4, EISEN[4])  # Schlüssel
        for k in range(4):                       # Säge
            b.rect(13, 3, 13 + k, 3, EISEN[4])
        b.rect(12, 3, 15, 3, EISEN[5]); b.rect(12, 4, 15, 4, EISEN[4]); b.px(12, 5, EISEN[3]); b.px(14, 5, EISEN[3])
        b.rect(16, 3, 17, 5, ROT[3]); b.px(16, 3, ROT[5]); b.px(17, 5, ROT[1])
        # schwere Bank mit Schublade, Schraubstock, Spänen
        xe = 27 if l == 2 else 21
        pfosten(b, 3, 18, B0, 2, base=2); pfosten(b, xe - 2, 18, B0, 5, base=2)
        for y in range(18, 21):
            for x in range(5, xe - 2):
                b.px(x, y, g(HOLZ, 2.1 + (y == 18) * -.8 + (hsh(x // 3, y, 8) - .5)))
        b.rect(8, 19, 13, 20, HOLZ[3]); b.rect(8, 19, 13, 19, HOLZ[4]); b.px(10, 20, MESS[4]); b.px(11, 20, MESS[3])
        brett(b, 1, xe, 16, 17, 9)
        for x in (6, 12, 17):
            b.px(x, 17, HOLZ[1])
        for x in range(5, xe - 2):               # Ablage unten mit Kram
            b.px(x, 22, g(HOLZ, 2.6 + (hsh(x // 2, 22) - .5)))
        b.rect(6, 21, 8, 21, ROT[3]); b.px(6, 21, ROT[5]); b.px(15, 21, EISEN[4]); b.px(16, 21, EISEN[3]); b.px(17, 21, EISEN[2])
        b.rect(6, 14, 11, 15, HOLZ[4]); b.rect(6, 14, 11, 14, HOLZ[5]); b.px(8, 15, HOLZ[2]); b.px(11, 15, HOLZ[2]); b.px(5, 15, HOLZ[5])  # Werkstück
        amboss(b, xe - 7, 13)
        if l == 3:                               # Schleifstein im Bock, dreht sich
            pfosten(b, 22, 17, B0, 4, base=2); pfosten(b, 30, 17, B0, 6, base=2)
            for y in range(13, 23):
                for x in range(21, 31):
                    d = math.hypot(x + .5 - 26.5, y + .5 - 18)
                    if d <= 4.4:
                        w = math.atan2(y - 17.5, x - 26) - f * math.pi / 8
                        i = 3.5 - (x - 26 + y - 18) * .3 + (hsh(int((w + 7) * 2.6), int(d), 3) - .5) * .5
                        if d > 3.5:
                            i += .8 if x + y < 44 else -.5
                        if abs(math.sin(w * 2)) < .2 and 1.4 < d < 3.6:
                            i -= 1.5
                        b.px(x, y, g(STEIN, i))
            b.px(26, 17, MESS[4]); b.px(26, 18, MESS[2]); b.px(27, 18, MESS[1]); b.px(27, 17, MESS[3])
    b.umriss()
    if l == 3:
        for n in range(2):
            k = (f + n * 2) % 4
            x, y = 30 + (k > 1), 13 - k + n
            b.px(x, y, FEUER[5 - k])
    return b.im


def schild():
    b = Bild(32, 24)
    pfosten(b, 15, 8, B0, 3)
    b.px(14, B0, GRAS[3]); b.px(13, B0, GRAS[2]); b.px(17, B0, GRAS[4]); b.px(17, B0 - 1, GRAS[3])
    brett(b, 7, 23, 5, 11, 4)
    for x in range(7, 24):
        b.px(x, 8, g(HOLZ, 1.6 + (hsh(x // 3, 1) - .5)))
    b.px(8, 6, EISEN[4]); b.px(22, 6, EISEN[3]); b.px(8, 10, EISEN[4]); b.px(22, 10, EISEN[3])
    for k in range(4):
        for x in range(12 - k, 13 + k):
            b.px(x, 7 + k, BLAU[4 if x < 12 else 2])
    b.px(12, 7, BLAU[5]); b.px(12, 9, "#2a1420"); b.px(12, 10, "#ffcf70")
    b.px(19, 7, FEUER[2]); b.px(19, 8, FEUER[3]); b.px(18, 9, FEUER[3]); b.px(19, 9, FEUER[5]); b.px(20, 9, FEUER[2]); b.rect(17, 10, 21, 10, HOLZ[1])
    b.rect(24, 6, 26, 6, EISEN[3]); laterne(b, 24, 8)
    b.umriss()
    return b.im


# ---------------------------------------------------------------- Förderkorb und Zahnräder 32x32
def korb():
    """Förderkorb: Aufhängung, Blechdach, Eisenrahmen mit Gitter, Laterne innen, Holzwanne"""
    b = Bild(32, 32)
    b.px(15, 7, EISEN[4]); b.px(16, 7, EISEN[3]); b.px(14, 8, EISEN[3]); b.px(17, 8, EISEN[2]); b.px(15, 8, EISEN[2])
    for x in range(8, 24):                       # Dach: gewelltes Blech, leicht gewölbt
        y = 10 if x < 11 or x > 20 else 9
        b.px(x, y, g(EISEN, 4.4 - (x - 8) * .1 - (x % 3 == 2)))
        b.px(x, y + 1, g(EISEN, 2.8 - (x - 8) * .06 - (x % 3 == 2)))
        if y == 9:
            b.px(x, 11, EISEN[1])
    b.px(10, 10, ROT[2]); b.px(19, 10, ROT[2])
    for y in range(11, 20):                      # innen dunkel mit warmem Schein um die Laterne
        for x in range(9, 23):
            d = math.hypot(x - 15.5, (y - 14) * 1.2)
            if not b.has(x, y):
                b.px(x, y, "#a45c28" if d < 2.6 else "#6a3824" if d < 4.6 else "#3c2020" if d < 6.4 else "#22141e")
    b.rect(15, 12, 16, 12, EISEN[3]); b.rect(15, 13, 16, 14, "#fff0b0"); b.px(16, 14, "#f8b850"); b.rect(15, 15, 16, 15, EISEN[2])
    for x in (12, 19):                           # Gitterstäbe
        for y in range(11, 17):
            b.px(x, y, HOLZ[3 if y % 3 else 2])
    pfosten(b, 8, 11, 20, 2, EISEN, base=3); pfosten(b, 22, 11, 20, 3, EISEN, base=2)
    for y in range(17, 21):                      # Wanne aus Brettern mit Beschlag
        for x in range(8, 24):
            i = 3.4 - (x - 8) * .05 + (y in (17, 19)) * .9 - (y in (18, 20)) * .5 + (hsh(x // 3, y, 2) - .5) * 1.3
            b.px(x, y, g(HOLZ, i))
    for x in (10, 21):
        for y in range(17, 21):
            b.px(x, y, EISEN[3 if x < 15 else 2])
        b.px(x, 18, EISEN[5 if x < 15 else 4])
    b.rect(8, 21, 23, 21, EISEN[2]); b.px(8, 21, EISEN[4]); b.px(9, 21, EISEN[3])
    b.px(7, 13, MESS[3]); b.px(7, 18, MESS[3]); b.px(24, 13, MESS[2]); b.px(24, 18, MESS[2])   # Führungsrollen an den Schienen
    b.umriss()
    return b.im


def rad(f, r, zaehne, leiter, nabe, speichen=False):
    """Zahnrad/Seilrad mit Licht oben links, dreht sich um eine Zahnteilung je vier Bilder"""
    b = Bild(32, 32)
    for y in range(32):
        for x in range(32):
            dx, dy = x + .5 - 16, y + .5 - 16
            d = math.hypot(dx, dy)
            a = math.atan2(dy, dx) - f / 4 * math.tau / zaehne
            z = math.cos(a * zaehne)
            if d > r - (1.5 if z < -.05 else 0) if not speichen else d > r:
                continue
            if d < nabe * .55:
                b.px(x, y, OUT); continue
            i = 3.0 - (dx + dy) / r * 1.3 + (hsh(x, y, 4) - .5) * .5
            if d > r - 2.4:
                i += .7 if dx + dy < 0 else -.4
            elif d > r - 3.4:
                i -= 1.0
            if d < nabe:
                i = 4.2 - (dx + dy) * .4
            elif speichen and d < r - 1.6:
                if math.cos(a * 4) < .35:
                    continue
                i -= .4
            elif not speichen and abs(d - (r + nabe) / 2 + .8) < .75 and math.cos(a * 4 + .4) > .55:
                i -= 2.4                         # Bohrungen
            b.px(x, y, g(leiter, i))
    b.umriss()
    return b.im


# ---------------------------------------------------------------- Bauten 16x16
def trampolin(f=None):
    """Glibber-Sprungtuch auf Holzrahmen. f: 0 unten, 1 tiefer, 2 hoch, 3 aus"""
    b = Bild(16, 16)
    dip = (0, 1, 2, -2, 0)[0 if f is None else f + 1]
    for x, d in ((2, -1), (12, 1)):              # gekreuzte Beine mit Fuß
        pfosten(b, x, 12, 15, x, base=3 if d < 0 else 2)
        b.px(x + (d > 0) * 2 - (d < 0), 15, HOLZ[2])
    b.rect(4, 14, 11, 14, HOLZ[2]); b.px(5, 14, HOLZ[3]); b.px(6, 14, HOLZ[3])
    if dip < 2:
        brett(b, 1, 14, 12, 12, 3, base=2)
    for x in range(1, 15):                       # Glibber-Kissen
        t = 1 - ((x - 7.5) / 7) ** 2
        y = 10 + round(dip * t)
        hoch = 2 if t > .3 else 1
        if dip < 0:
            hoch += round(-dip * t)
        for k in range(hoch + 1):
            i = (4.4 if k == 0 else 3 if k == 1 else 1.9) - (x > 10) * .7 + (hsh(x, k, 7) - .5) * .5
            b.px(x, y + k, g(SCHLEIM, i))
    y = 10 + round(dip * .6)
    b.px(4, y, SCHLEIM[5]); b.px(5, y, SCHLEIM[5]); b.px(11, 11 + max(0, dip // 2), SCHLEIM[2])
    b.px(1, 11, MESS[3]); b.px(14, 11, MESS[2])
    if f in (None, 0, 3):
        b.px(3, 13, SCHLEIM[3]); b.px(9, 13, SCHLEIM[2])       # Tropfen am Rand
    b.umriss()
    if f == 2:
        for x, yy in ((5, 5), (8, 3), (11, 6)):
            b.px(x, yy, SCHLEIM[4]); b.px(x, yy + 1, SCHLEIM[2])
    return b.im


# ---------------------------------------------------------------- Tresor und Truhe 16x16
def tresor(v):
    """Eisen-Tresor im Gestein: Rahmen mit Nieten, Tür mit Messing-Rad, Goldschein in der Fuge"""
    b = Bild(16, 16)
    for y in range(3, 14):
        for x in range(3, 13):
            i = 2.9 - (x - 3) * .10 - (y - 3) * .09 + (hsh(x, y, 5 + v) - .5) * .9
            if y == 3 or x == 3:
                i = 4.4 - (x + y - 6) * .07
            elif y == 13 or x == 12:
                i = 1.2
            b.px(x, y, g(EISEN, i))
    for x in range(5, 11):                       # Fuge der Tür
        b.px(x, 5, EISEN[0]); b.px(x, 12, EISEN[0])
    for y in range(5, 13):
        b.px(4, y, GOLD[2 if (y + v) % 3 else 3]); b.px(11, y, EISEN[0])
    for y in range(6, 12):
        for x in range(5, 11):
            b.px(x, y, g(TUER, 3.5 - (x - 5) * .24 - (y - 6) * .18 + (y == 6 or x == 5) * .9 + (hsh(x, y, 9) - .5) * .6))
    for x, y in ((3, 3), (12, 3), (3, 13), (12, 13)):
        b.px(x, y, MESS[3])
    # Handrad: vier Stellungen
    c = [(7, 7), (8, 7), (9, 8), (9, 9), (8, 10), (7, 10), (6, 9), (6, 8)]
    for n, (x, y) in enumerate(c):
        b.px(x, y, EISEN[5 if n in (0, 7) else 4 if n in (1, 6) else 2 if n in (3, 4) else 3])
    b.rect(7, 8, 8, 9, TUER[0])
    b.px((7, 8, 8, 7)[v], (8, 8, 9, 9)[v], GOLD[5])
    b.px(12, 7, EISEN[3]); b.px(12, 10, EISEN[3])   # Scharniere
    if v == 1:
        b.px(5, 11, ROT[2]); b.px(5, 10, ROT[1])
    if v == 2:
        b.px(10, 6, ROT[2]); b.px(10, 7, ROT[1])
    b.umriss()
    return b.im


def truhe(st):
    """Truhe 16x16: closed / open / opened"""
    b = Bild(16, 16)
    oben = {"closed": 6, "open": 8, "opened": 8}[st]
    for y in range(9, 15):                       # Kasten
        for x in range(2, 14):
            i = 3.3 - (x - 2) * .07 - (y in (11, 13)) * 1.2 + (y == 9) * .8 + (hsh(x // 3, y, 6) - .5) * 1.2
            b.px(x, y, g(HOLZ, i))
    for x in (3, 12):
        for y in range(9, 15):
            b.px(x, y, MESS[3 if x == 3 else 2])
        b.px(x, 9, MESS[4])
    b.rect(2, 14, 13, 14, HOLZ[1]); b.px(3, 14, MESS[1]); b.px(12, 14, MESS[1])
    if st == "closed":                           # gewölbter Deckel
        for y in range(5, 9):
            for x in range(2 + (y == 5), 14 - (y == 5)):
                i = 4.6 - (y - 5) * .75 - (x - 2) * .06 + (hsh(x // 3, y, 2) - .5) * 1.1
                b.px(x, y, g(HOLZ, i))
        for x in (3, 12):
            for y in range(5 + 0, 9):
                b.px(x, y, MESS[4 if y < 7 and x == 3 else 3 if y < 7 else 2])
        b.rect(2, 9, 13, 9, HOLZ[0]); b.px(3, 9, MESS[1]); b.px(12, 9, MESS[1])
        b.rect(7, 8, 8, 11, MESS[3]); b.px(7, 8, MESS[4]); b.px(8, 11, MESS[1]); b.px(7, 10, HOLZ[0]); b.px(8, 9, MESS[4])
    else:                                        # Deckel hinten, Gold darin
        for y in range(3, 7):
            for x in range(3, 13):
                i = (4.4 if y == 3 else 1.4) - (x - 3) * .05 + (hsh(x // 3, y, 2) - .5)
                b.px(x, y, g(HOLZ, i))
        for y in range(3, 7):
            b.px(4, y, MESS[4 if y == 3 else 2]); b.px(11, y, MESS[3 if y == 3 else 1])
        leer = st == "opened"
        for x in range(3, 13):
            t = 1 - ((x - 7.5) / 5.5) ** 2
            h = 0 if leer else round(t * 1.8)
            b.px(x, 8, "#1c0e14" if leer else GOLD[3 if hsh(x, 1) > .4 else 2])
            b.px(x, 7, "#1c0e14" if leer else GOLD[4 if hsh(x, 2) > .4 else 3])
            for k in range(1, h + 1):
                b.px(x, 7 - k, GOLD[4 if hsh(x, k, 3) > .35 else 3])
        if not leer:
            b.px(6, 5, GOLD[5]); b.px(9, 6, GOLD[5]); b.px(10, 6, ROSA[4]); b.px(5, 6, SCHLEIM[4])
        else:
            b.px(5, 8, GOLD[3]); b.px(9, 8, GOLD[2])
        b.rect(7, 9, 8, 11, MESS[3]); b.px(7, 9, MESS[4]); b.px(8, 11, MESS[1]); b.px(7, 10, HOLZ[0])
    b.umriss()
    return b.im


def teile():
    return {
        "block_kind": {"tresor": [tresor(v) for v in range(4)]},
        "expedition": {"lift_cabin": [korb()], "lift_wheel": [rad(f, 5.0, 4, HOLZ, 1.7, True) for f in range(4)]},
        "build": {"trampoline": [trampolin()], "trampoline_bounce": [trampolin(f) for f in range(4)]},
        "camp": {**{f"fire_{l}": [feuer(l, f) for f in range(4)] for l in (1, 2, 3)}, **{f"cook_{l}": [koch(l, f) for f in range(4)] for l in (1, 2, 3)},
                 "bed_1": [bett(1, 0)], "bed_2": [bett(2, 0)], "bed_3": [bett(3, f) for f in range(4)],
                 "bench_1": [werkbank(1, 0)], "bench_2": [werkbank(2, 0)], "bench_3": [werkbank(3, f) for f in range(4)], "sign": [schild()]},
        "story_chest": {k: [truhe(k)] for k in ("closed", "open", "opened")},
    }


def add_mine49(sheets):
    for name, t in teile().items():
        setze(sheets, name, t)


if __name__ == "__main__":
    import json
    import os
    import sys
    alt = sys.argv[1]                            # Ordner mit alten Bildern (assets)
    d = json.load(open(alt + "/sprites.json"))
    d = d.get("sprites", d)
    s, W = 7, 1960
    im = Image.new("RGB", (W, 4000), (40, 32, 58))
    x = y = 4
    rh = 0
    for name, t in teile().items():
        m = d[name]
        png = Image.open(f"{alt}/sprites/{name}.png").convert("RGBA")
        fw, fh = m["frameW"], m["frameH"]
        for a, bilder in t.items():
            v = m["animations"][a]
            fr = v.get("frames", v) if isinstance(v, dict) else v
            if isinstance(fr, int):
                fr = list(range(v.get("start", 0), v.get("start", 0) + fr))
            kk = [png.crop((k % (png.width // fw) * fw, k // (png.width // fw) * fh, k % (png.width // fw) * fw + fw, k // (png.width // fw) * fh + fh)) for k in fr]
            n = min(len(bilder), 4)
            if x + n * fw * s > W:
                x = 4; y += rh + 10; rh = 0
            for r, reihe in enumerate((kk, bilder)):
                for k, q in enumerate(reihe[:n]):
                    q = q.resize((fw * s, fh * s), 0)
                    im.paste(q, (x + k * fw * s, y + r * fh * s), q)
            x += n * fw * s + 10; rh = max(rh, 2 * fh * s)
    im.crop((0, 0, W, y + rh + 8)).save(sys.argv[2])
