# Runde 30: Dinge oben auf dem festen Fels (rocktops) von Hand gesetzt.
# Aufruf: python3 tools/motive_oben.py  -> schreibt src/world/topart.ts
# Bild 26 Pixel hoch, unterste Reihe (25) = Fels-Oberkante; Breite = Zellen × 16 (nicht zugeschnitten).
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402

H = 26
T = {}


def bone_fill(g, cx, cy, rx, ry):
    g.d(cx, cy, rx, ry, None, lambda x, y: 'B' if x + y < -1 else 'c' if x + y > 2 else 'b')


def skelett():
    g = G(48, H); gy = 25
    # liegendes Urtier: Schädel links am Boden, Wirbelsäule im Bogen, Rippen nach unten, Beine, Schwanz
    bone_fill(g, 6, gy - 3, 5, 3)
    g.r(3, gy - 4, 2, 2, 'O'); g.p(9, gy - 4, 'O'); g.p(10, gy - 3, 'O')     # Auge, Nasenloch
    for x in range(2, 11, 2): g.p(x, gy, 'B')                                # Zähne
    g.r(1, gy - 1, 10, 1, 'c')
    g.l(10, gy - 6, 13, gy - 8, 'b')                                         # Horn
    g.p(13, gy - 9, 'B')
    spine = lambda x: gy - 6 - round(math.sin((x - 11) / 26 * math.pi) * 5)
    for x in range(11, 38):
        y = spine(x)
        g.p(x, y, 'B' if x % 3 == 0 else 'b'); g.p(x, y + 1, 'c' if x % 3 else 'b')
        if x % 3 == 0 and 14 < x < 33:                                       # Rippen
            for k in range(2, gy - y):
                xx = x + (1 if k > (gy - y) * .6 else 0)
                g.p(xx, y + k, 'b' if k < 4 else 'c')
    for (x, l) in ((15, 'b'), (31, 'b')):                                    # Beine
        y = spine(x)
        g.l(x, y + 2, x - 2, gy - 2, l); g.l(x - 2, gy - 2, x, gy, l); g.p(x + 1, gy, 'B')
    for x in range(38, 47):                                                  # Schwanz
        g.p(x, spine(37) + (x - 37) // 2, 'b' if x % 2 else 'c')
    g.out()
    return g


def steinmann():
    g = G(16, H)
    # Steinmännchen: jeder Stein eigener Umriss, oben drauf der kleinste
    for (cx, cy, rx, ry) in ((8, 23, 5, 2), (7, 19, 4, 2), (8, 15, 3, 1), (8, 12, 2, 1)):
        s = G(16, H)
        s.d(cx, cy, rx, ry, None, lambda x, y: 'B' if x + y < -1 else 'c' if x + y > 1 else 's')
        s.out()
        for y in range(H):
            for x in range(16):
                if s.a[y][x] != '.':
                    g.a[y][x] = s.a[y][x]
    g.p(9, 10, 'G'); g.p(10, 10, 'g')
    return g


def zelt():
    g = G(32, H); gy = 25
    # Krümel-Zelt: Stoff mit Streifen, offene Tür mit warmem Licht, Stange mit Wimpel
    for y in range(gy - 14, gy + 1):
        k = y - (gy - 14)
        L, R = 16 - k, 16 + k
        for x in range(L, R + 1):
            stripe = ((x - 16) // 3) % 2
            c = 'W' if x < 16 else 'w'
            if stripe: c = 'p' if x < 16 else 'P'
            g.p(x, y, c)
    for y in range(gy - 7, gy + 1):                                          # Tür (Licht von innen)
        k = y - (gy - 7)
        for x in range(24 - k // 2 - 1, 25 + k // 2):
            pass
    for y in range(gy - 7, gy + 1):
        k = y - (gy - 7)
        for x in range(16 - k // 2, 17 + k // 2):
            g.p(x + 7, y, 'y' if k > 2 else 'Y')
    g.l(16, gy - 17, 16, gy - 14, 'v'); g.r(17, gy - 17, 3, 2, 'p')          # Stange + Wimpel
    g.l(2, gy, 1, gy - 1, 'v'); g.l(30, gy, 31, gy - 1, 'v')                # Heringe
    g.out()
    return g


def laterne():
    g = G(16, H); gy = 25
    g.r(5, gy - 22, 2, 23, 'w'); g.r(5, gy - 22, 1, 23, 'W')                 # Pfahl
    g.r(5, gy - 22, 7, 2, 'w'); g.r(5, gy - 22, 7, 1, 'W')                   # Arm
    g.p(10, gy - 20, 'k' if False else 'M')
    g.r(8, gy - 19, 5, 1, 'M'); g.r(8, gy - 18, 5, 5, 'M'); g.r(9, gy - 18, 3, 5, 'y'); g.r(9, gy - 17, 2, 2, 'Y'); g.r(8, gy - 13, 5, 1, 'M')
    g.r(3, gy - 1, 6, 2, '3'); g.r(3, gy - 1, 6, 1, '4')                     # Fuß-Steine
    g.out()
    return g


def pilze():
    g = G(16, H); gy = 25
    for (x, top, r) in ((5, gy - 7, 3), (11, gy - 5, 2), (8, gy - 3, 1)):
        g.r(x, top + 1, 1 if r < 3 else 2, gy - top, 'B'); g.p(x, top + 1, 'b')
        for yy in range(-(r - 1), 1):
            for xx in range(-r, r + 1):
                if (xx / (r + .4)) ** 2 + (yy / max(r - .3, 1)) ** 2 <= 1.05:
                    g.p(x + xx, top + yy, 'A' if yy < 0 and xx <= 0 else 'a' if yy < 0 else 'q')
        g.r(x - r + 1, top, 2 * r - 1, 1, 'q')
        if r > 1: g.p(x - 1, top - r + 1, 'B')
    g.out()
    return g


def prism(g, x, base, h, w, lean):
    for y in range(h):
        X = x + round(lean * y / h); tip = h - y
        ww = w if tip > w // 2 + 1 else max(1, (tip - 1) * 2 + 1)
        L = X - ww // 2
        for k in range(ww):
            rel = k / max(ww - 1, 1)
            g.p(L + k, base - y, 'A' if ww == 1 or rel < .34 else 'a' if rel < .67 else 'q')


def kristalle():
    g = G(16, H); gy = 25
    for s in ((5, gy, 9, 3, -2), (9, gy, 15, 5, 0), (13, gy, 7, 3, 2)):
        prism(g, *s)
    g.out()
    return g


def busch():
    g = G(16, H); gy = 25
    for (cx, cy, r) in ((5, gy - 4, 4), (11, gy - 4, 4), (8, gy - 7, 4)):
        g.d(cx, cy, r, r - 1, None, lambda x, y: 'G' if x + y < -2 else 'h' if x + y > 2 else 'g')
    for (x, y) in ((4, gy - 5), (9, gy - 9), (12, gy - 3), (7, gy - 3)):
        g.p(x, y, 'p'); g.p(x, y - 1, 'R') if False else None
    g.out()
    return g


def kiste():
    g = G(16, H); gy = 25
    g.r(3, gy - 9, 10, 10, 'w'); g.r(3, gy - 9, 10, 1, 'W'); g.r(3, gy - 9, 1, 10, 'W')
    g.r(3, gy - 5, 10, 1, 'v'); g.l(4, gy - 8, 11, gy - 1, 'v')
    for (x, y) in ((3, gy - 9), (12, gy - 9), (3, gy), (12, gy)): g.p(x, y, 'm')
    g.r(6, gy - 11, 4, 2, 'n'); g.p(6, gy - 11, 'u')                           # kleines Säckchen obendrauf
    g.out()
    return g


def schild():
    g = G(16, H); gy = 25
    g.r(7, gy - 18, 2, 19, 'w'); g.r(7, gy - 18, 1, 19, 'W')
    g.r(2, gy - 17, 11, 5, 'w'); g.r(2, gy - 17, 11, 1, 'W'); g.p(13, gy - 15, 'w'); g.p(14, gy - 15, 'w'); g.p(13, gy - 16, 'w'); g.p(13, gy - 14, 'w')
    g.l(4, gy - 15, 10, gy - 15, 'y'); g.p(9, gy - 16, 'y'); g.p(9, gy - 14, 'y')  # Pfeil
    g.r(3, gy - 10, 9, 4, 'w'); g.r(3, gy - 10, 9, 1, 'W'); g.p(2, gy - 8, 'w')
    g.l(5, gy - 8, 9, gy - 8, 'B')
    g.out()
    return g


def bank():
    g = G(32, H); gy = 25
    g.r(4, gy - 6, 22, 2, 'w'); g.r(4, gy - 6, 22, 1, 'W')                    # Sitz
    g.r(4, gy - 11, 22, 2, 'w'); g.r(4, gy - 11, 22, 1, 'W')                  # Lehne
    for x in (5, 24): g.r(x, gy - 11, 2, 12, 'v'); g.p(x, gy - 11, 'w')
    for x in (10, 19): g.r(x, gy - 4, 2, 5, 'v')
    g.r(14, gy - 9, 4, 3, 'p'); g.r(14, gy - 9, 4, 1, 'R' if False else 'P'); g.p(18, gy - 8, 'p')  # Tasse
    g.p(15, gy - 11, 's'); g.p(16, gy - 13, 's')                              # Dampf
    g.out()
    return g


def nest():
    g = G(16, H); gy = 25
    for (cx, cy) in ((6, gy - 4), (9, gy - 5), (11, gy - 4)):
        g.d(cx, cy, 1, 2, None, lambda x, y: 'B' if x + y < 0 else 'b')
    g.p(9, gy - 6, 's')
    for k in range(7):
        g.l(1 + k * 2, gy - 3 + (k % 2), 4 + k * 2, gy - (k % 2), 'W' if k % 3 == 0 else 'w')
        g.l(2 + k * 2, gy, 5 + k * 2, gy - 3, 'v' if k % 2 else 'w')
    g.out()
    return g


def statue():
    g = G(16, H); gy = 25
    g.r(3, gy - 3, 10, 4, '3'); g.r(3, gy - 3, 10, 1, '4'); g.r(12, gy - 2, 1, 3, '1')   # Sockel
    g.d(8, gy - 9, 4, 4, None, lambda x, y: 'B' if x + y < -2 else 'c' if x + y > 2 else 'b')
    g.r(6, gy - 10, 1, 2, 'O'); g.r(9, gy - 10, 1, 2, 'O'); g.p(7, gy - 7, 'O'); g.p(8, gy - 7, 'O')
    g.r(5, gy - 5, 2, 2, 'b'); g.r(9, gy - 5, 2, 2, 'c')
    g.l(11, gy - 14, 12, gy - 6, 'v'); g.r(9, gy - 15, 5, 1, 'm')               # Hacke
    g.p(4, gy - 13, 'G'); g.p(5, gy - 13, 'g')
    g.out()
    return g


def glut():
    g = G(16, H); gy = 25
    g.r(3, gy - 6, 10, 1, 'M'); g.r(4, gy - 5, 8, 2, 'M'); g.r(5, gy - 3, 6, 1, 'k' if False else 'M')  # Schale
    g.r(3, gy - 6, 10, 1, 'm')
    g.r(7, gy - 2, 2, 3, 'M')                                                   # Fuß
    g.r(4, gy - 7, 8, 1, 'r' if False else 'p'); g.p(6, gy - 7, 'y'); g.p(9, gy - 7, 'y')   # Glut
    g.p(6, gy - 8, 'y'); g.p(8, gy - 9, 'y'); g.p(8, gy - 8, 'Y'); g.p(10, gy - 8, 'y'); g.p(7, gy - 10, 'y')
    g.out()
    return g


# ---------------------------------------------------------------- Runde 36: Szenen-Vorlagen (Wunsch 7b der Person)
# Mehrere Dinge, die zusammen eine kleine Geschichte erzählen, aber nur auf langen flachen Fels-Oberseiten in einem
# Bereich mit passendem Deko-Thema (Familie). Gleiche Farben/Umriss wie die einzelnen Dinge.

def fire(g, cx, gy):
    g.r(cx - 4, gy - 1, 9, 2, '3'); g.r(cx - 4, gy - 1, 9, 1, '4')            # Steinkreis
    g.l(cx - 3, gy - 2, cx + 3, gy - 3, 'w'); g.l(cx - 3, gy - 3, cx + 3, gy - 2, 'W')   # Holzscheite
    for (x, y, c) in ((0, 4, 'p'), (-1, 5, 'y'), (1, 5, 'y'), (0, 5, 'Y'), (0, 6, 'y'), (-1, 4, 'p'), (1, 4, 'p'), (0, 7, 'Y'), (1, 7, 'y'), (-1, 6, 'p')):
        g.p(cx + x, gy - y, c)


def rastplatz():
    g = G(80, H); gy = 25
    # kleines Zelt links
    for y in range(gy - 11, gy + 1):
        k = y - (gy - 11)
        for x in range(12 - k, 13 + k):
            stripe = ((x - 12) // 3) % 2
            g.p(x, y, ('p' if x < 12 else 'P') if stripe else ('W' if x < 12 else 'w'))
    for y in range(gy - 5, gy + 1):
        k = y - (gy - 5)
        for x in range(16 - k // 2, 17 + k // 2): g.p(x, y, 'y' if k > 1 else 'Y')
    g.l(12, gy - 14, 12, gy - 11, 'v'); g.r(13, gy - 14, 3, 2, 'p')
    # Dreibein mit Topf über dem Feuer
    fire(g, 38, gy)
    g.l(32, gy, 38, gy - 17, 'v'); g.l(44, gy, 38, gy - 17, 'v'); g.p(38, gy - 18, 'v')
    g.l(38, gy - 16, 38, gy - 14, 'M')
    g.r(35, gy - 13, 7, 1, 'm'); g.r(35, gy - 12, 7, 3, 'M'); g.r(36, gy - 9, 5, 1, 'M'); g.r(36, gy - 12, 2, 2, 'm')
    g.p(37, gy - 15, 's'); g.p(39, gy - 16, 's'); g.p(40, gy - 18, 's')       # Dampf
    # Baumstamm als Bank
    g.r(49, gy - 4, 14, 4, 'w'); g.r(49, gy - 4, 14, 1, 'W'); g.l(51, gy - 2, 60, gy - 2, 'v')
    g.r(62, gy - 4, 2, 4, 'n'); g.p(62, gy - 3, 'N'); g.p(63, gy - 2, 'u')
    g.r(54, gy - 7, 3, 3, 'p'); g.r(54, gy - 7, 3, 1, 'P'); g.p(57, gy - 6, 'p')   # Tasse auf dem Stamm
    # Laterne am Pfahl rechts
    g.r(72, gy - 18, 2, 19, 'w'); g.r(72, gy - 18, 1, 19, 'W'); g.r(72, gy - 18, 6, 2, 'w')
    g.r(75, gy - 16, 5, 1, 'M'); g.r(75, gy - 15, 5, 5, 'M'); g.r(76, gy - 15, 3, 5, 'y'); g.r(76, gy - 14, 2, 2, 'Y'); g.r(75, gy - 10, 5, 1, 'M')
    g.out()
    return g


def grabung():
    g = G(80, H); gy = 25
    # Erdhügel mit halb ausgegrabenem Schädel
    for x in range(2, 34):
        h = round(6 * (1 - ((x - 17) / 16) ** 2))
        for y in range(gy - h, gy + 1): g.p(x, y, '3' if y > gy - h + 1 else '4')
    bone_fill(g, 15, gy - 7, 6, 4)
    g.r(12, gy - 8, 2, 2, 'O'); g.r(17, gy - 8, 2, 2, 'O'); g.p(15, gy - 5, 'O')   # Augen, Nase
    for x in range(10, 21, 2): g.p(x, gy - 3, 'B')                                # Zähne
    for (x, y) in ((26, gy - 6), (29, gy - 4)): g.r(x, y, 4, 1, 'b'); g.p(x - 1, y, 'B'); g.p(x + 4, y, 'B')   # lose Knochen
    # Schaufel steckt im Hügel
    g.l(30, gy - 20, 27, gy - 8, 'w'); g.r(29, gy - 21, 3, 1, 'v')
    g.r(25, gy - 8, 4, 4, 'm'); g.r(25, gy - 8, 4, 1, 'M')
    # Absperrung: Pflöcke mit Schnur und Wimpeln
    for x in (40, 54, 68): g.r(x, gy - 9, 2, 10, 'v'); g.p(x, gy - 9, 'w')
    for x in range(41, 69):
        y = gy - 8 + round(1.5 * abs(((x - 41) % 14) - 7) / 7 * -1 + 1.5)
        g.p(x, y, 's')
        if (x - 41) % 5 == 2: g.p(x, y + 1, 'p' if (x // 5) % 2 else 'a'); g.p(x, y + 2, 'p' if (x // 5) % 2 else 'a')
    # Spitzhacke liegt am Boden, Laterne daneben
    g.l(44, gy, 52, gy - 2, 'w'); g.l(50, gy - 4, 54, gy - 1, 'm'); g.p(49, gy - 4, 'm')
    g.r(60, gy - 5, 5, 1, 'M'); g.r(60, gy - 4, 5, 4, 'M'); g.r(61, gy - 4, 3, 4, 'y'); g.p(62, gy - 3, 'Y'); g.p(62, gy - 6, 'M')
    # Notiz-Tafel
    g.r(73, gy - 12, 2, 13, 'w'); g.r(70, gy - 14, 8, 5, 'w'); g.r(70, gy - 14, 8, 1, 'W')
    g.l(71, gy - 12, 76, gy - 12, 'B'); g.l(71, gy - 11, 74, gy - 11, 'b')
    g.out()
    return g


def kristallgarten():
    g = G(64, H); gy = 25
    for s in ((6, gy, 10, 3, -2), (10, gy, 16, 5, 0), (14, gy, 8, 3, 2), (21, gy, 5, 1, 1)):
        prism(g, *s)
    # Lore voller Kristalle auf zwei Rädern
    g.r(30, gy - 9, 16, 1, 'm'); g.r(31, gy - 8, 14, 5, 'M'); g.r(31, gy - 8, 14, 1, 'm')
    g.l(34, gy - 7, 34, gy - 4, 'm'); g.l(42, gy - 7, 42, gy - 4, 'm')
    for s in ((34, gy - 10, 5, 3, -1), (38, gy - 10, 7, 3, 0), (42, gy - 10, 4, 1, 1)):
        prism(g, *s)
    for cx in (34, 42):
        g.d(cx, gy - 2, 2, 2, 'M'); g.p(cx, gy - 2, 'm')
    # kleiner Kristall-Busch rechts, Krümel-Lampe am Boden
    for s in ((52, gy, 7, 3, -1), (56, gy, 11, 3, 1), (60, gy, 5, 1, 0)):
        prism(g, *s)
    g.out()
    return g


def pilzhain():
    g = G(64, H); gy = 25
    # großer Schirmpilz
    g.r(17, gy - 16, 4, 17, 'B'); g.r(17, gy - 16, 1, 17, 'b'); g.r(20, gy - 16, 1, 17, 'c')
    g.r(16, gy - 2, 6, 3, 'b')
    for yy in range(-6, 1):
        for xx in range(-12, 13):
            if (xx / 12.5) ** 2 + (yy / 6.3) ** 2 <= 1:
                g.p(19 + xx, gy - 17 + yy, 'A' if yy < -2 and xx < 0 else 'a' if yy < -1 else 'q')
    for (x, y) in ((12, gy - 20), (22, gy - 21), (27, gy - 18), (9, gy - 17)): g.p(x, y, 'B'); g.p(x + 1, y, 'B')
    # kleine Pilze und Gras
    for (x, top, r) in ((34, gy - 6, 3), (40, gy - 4, 2), (6, gy - 4, 2), (46, gy - 2, 1)):
        g.r(x, top + 1, 1 if r < 3 else 2, gy - top, 'B')
        for yy in range(-(r - 1), 1):
            for xx in range(-r, r + 1):
                if (xx / (r + .4)) ** 2 + (yy / max(r - .3, 1)) ** 2 <= 1.05:
                    g.p(x + xx, top + yy, 'A' if yy < 0 and xx <= 0 else 'a' if yy < 0 else 'q')
    for x in (2, 3, 26, 29, 31, 44, 50, 52, 58, 61):
        g.p(x, gy, 'g'); g.p(x, gy - 1, 'G' if x % 2 else 'g')
        if x % 3 == 0: g.p(x + 1, gy - 2, 'G')
    # Schnecke auf dem Weg
    g.d(55, gy - 2, 2, 2, None, lambda x, y: 'n' if x + y < 0 else 'N'); g.p(55, gy - 2, 'u')
    g.r(52, gy, 7, 1, 'b'); g.p(51, gy - 1, 'b'); g.p(51, gy - 2, 'B')
    g.out()
    return g


def esse():
    g = G(64, H); gy = 25
    # gemauerte Esse mit Glut
    g.r(4, gy - 14, 20, 15, '3'); g.r(4, gy - 14, 20, 1, '4')
    for (x, y) in ((4, gy - 10), (14, gy - 10), (9, gy - 6), (19, gy - 6), (4, gy - 2), (14, gy - 2)): g.r(x, y, 1, 4, '2')
    g.r(4, gy - 10, 20, 1, '2'); g.r(4, gy - 6, 20, 1, '2'); g.r(4, gy - 2, 20, 1, '2')
    g.r(9, gy - 9, 10, 6, 'v'); g.r(10, gy - 7, 8, 4, 'p'); g.r(11, gy - 6, 6, 2, 'y'); g.r(13, gy - 6, 2, 1, 'Y')
    g.r(8, gy - 22, 6, 8, '2'); g.r(8, gy - 22, 6, 1, '4'); g.p(10, gy - 24, 's'); g.p(11, gy - 25, 's')   # Schornstein
    # Amboss auf Klotz
    g.r(33, gy - 4, 8, 5, 'w'); g.r(33, gy - 4, 8, 1, 'W'); g.l(34, gy - 2, 39, gy - 2, 'v')
    g.r(30, gy - 9, 14, 3, 'M'); g.r(30, gy - 9, 14, 1, 'm'); g.r(27, gy - 8, 3, 1, 'M'); g.r(34, gy - 6, 6, 2, 'M')
    g.p(41, gy - 10, 'y'); g.p(43, gy - 11, 'p')                               # Funken
    # Hammer lehnt, Eimer mit Wasser
    g.l(48, gy, 50, gy - 10, 'w'); g.r(48, gy - 12, 5, 2, 'M')
    g.r(55, gy - 6, 7, 7, 'w'); g.r(55, gy - 6, 7, 1, 'M'); g.r(55, gy - 3, 7, 1, 'M'); g.r(56, gy - 6, 5, 1, 'a')
    g.out()
    return g


# ---------------------------------------------------------------- Runde 36b: Varianten je Familie + Szenen je Areal

def barrel(g, x, gy, h=9):
    g.r(x, gy - h + 1, 7, h, 'w'); g.r(x, gy - h + 1, 1, h, 'W'); g.r(x + 1, gy - h + 1, 5, 1, 'W')
    g.r(x, gy - h + 3, 7, 1, 'M'); g.r(x, gy - 2, 7, 1, 'M'); g.p(x + 6, gy - h + 2, 'v')


def sack(g, cx, gy, r=3):
    g.d(cx, gy - r, r, r, None, lambda x, y: 'u' if x + y < -1 else 'N' if x + y > 1 else 'n')
    g.r(cx - 1, gy - 2 * r - 1, 3, 2, 'n'); g.p(cx, gy - 2 * r - 2, 'N')


def crate(g, x, gy, w=8, h=7):
    g.r(x, gy - h + 1, w, h, 'w'); g.r(x, gy - h + 1, w, 1, 'W'); g.r(x, gy - h + 1, 1, h, 'W')
    g.l(x + 1, gy - h + 2, x + w - 2, gy - 1, 'v')


def candle(g, x, gy, h=4):
    g.r(x, gy - h + 1, 2, h, 'B'); g.r(x + 1, gy - h + 1, 1, h, 'b')
    g.p(x, gy - h, 'y'); g.p(x, gy - h - 1, 'Y')


def stone(g, x, gy, w=7, h=9):
    g.r(x, gy - h + 2, w, h - 1, '3'); g.r(x + 1, gy - h + 1, w - 2, 1, '3')
    g.r(x, gy - h + 2, 1, h - 1, '4'); g.r(x + 1, gy - h + 1, w - 2, 1, '4')
    g.l(x + 2, gy - h + 4, x + w - 3, gy - h + 4, '2'); g.l(x + 2, gy - h + 6, x + w - 4, gy - h + 6, '2')


def gear(g, cx, cy, r, c='M', hi='m'):
    import math
    for y in range(-r - 2, r + 3):
        for x in range(-r - 2, r + 3):
            d = (x * x + y * y) ** .5
            a = math.atan2(y, x)
            teeth = max(6, round(r * 1.4))
            tooth = r - .4 + (1.8 if math.cos(a * teeth) > .55 else 0)
            if d <= tooth and not (r * .38 < d < r * .62 and r >= 5):
                g.p(cx + x, cy + y, hi if x + y < -1 else c)
    g.p(cx, cy, 'v')


def coins(g, cx, gy, w, h):
    for x in range(-w, w + 1):
        hh = round(h * (1 - (x / (w + .5)) ** 2))
        for y in range(0, hh + 1):
            g.p(cx + x, gy - y, 'u' if (x * 3 + y * 5) % 7 == 0 else 'n' if y < hh else 'N' if x > 0 else 'u')


def vorrat():
    g = G(64, H); gy = 25
    barrel(g, 3, gy, 11); barrel(g, 11, gy, 9)
    sack(g, 23, gy, 3); sack(g, 28, gy, 2)
    crate(g, 33, gy, 10, 8); crate(g, 35, gy - 8, 7, 6)
    g.l(48, gy, 54, gy - 20, 'w'); g.l(52, gy, 58, gy - 20, 'w')            # Leiter an der Wand
    for k in range(1, 7): g.l(48 + k, gy - k * 3, 52 + k, gy - k * 3, 'W')
    g.r(59, gy - 3, 4, 3, 'p'); g.r(59, gy - 3, 4, 1, 'P')                  # Krug
    g.out()
    return g


def werkbank():
    g = G(64, H); gy = 25
    g.r(4, gy - 9, 26, 2, 'w'); g.r(4, gy - 9, 26, 1, 'W')                   # Tischplatte
    for x in (5, 27): g.r(x, gy - 7, 2, 8, 'v')
    g.r(7, gy - 4, 20, 1, 'v')
    g.l(10, gy - 10, 18, gy - 10, 'm'); g.r(17, gy - 12, 4, 2, 'w')          # Säge
    g.r(22, gy - 11, 5, 2, 'W'); g.p(26, gy - 12, 'M')                       # Hobel
    for k in range(4):                                                         # Holzstapel
        g.r(34, gy - 2 - k * 3, 16 - k * 2, 3, 'w'); g.r(34, gy - 2 - k * 3, 16 - k * 2, 1, 'W')
        g.r(49 - k * 2, gy - 2 - k * 3, 1, 3, 'n')
    for (x, y) in ((54, gy), (57, gy - 1), (60, gy)): g.p(x, y, 'u')         # Späne
    g.out()
    return g


def gedenkplatz():
    g = G(64, H); gy = 25
    stone(g, 6, gy, 9, 13); stone(g, 20, gy, 7, 10); stone(g, 46, gy, 7, 9)
    g.l(9, gy - 9, 11, gy - 9, '2'); g.l(10, gy - 10, 10, gy - 7, '2')       # Kreuz-Ritzung
    candle(g, 31, gy, 5); candle(g, 35, gy, 3); candle(g, 56, gy, 4)
    for (x, c) in ((17, 'p'), (29, 'a'), (42, 'P'), (44, 'a')):              # Blümchen
        g.p(x, gy, 'g'); g.p(x, gy - 1, 'g'); g.p(x, gy - 2, c)
    g.l(38, gy, 42, gy - 1, 'B'); g.p(37, gy, 'b')                            # kleiner Knochen
    g.out()
    return g


def schleiferei():
    g = G(64, H); gy = 25
    g.d(14, gy - 9, 7, 7, None, lambda x, y: '4' if x + y < -3 else '2' if x + y > 3 else '3')   # Schleifstein-Rad
    g.d(14, gy - 9, 1, 1, 'M')
    g.r(5, gy - 2, 18, 3, 'w'); g.r(5, gy - 2, 18, 1, 'W'); g.l(14, gy - 9, 22, gy - 13, 'v')    # Gestell + Kurbel
    g.r(28, gy - 8, 22, 2, 'w'); g.r(28, gy - 8, 22, 1, 'W'); g.r(29, gy - 6, 2, 7, 'v'); g.r(47, gy - 6, 2, 7, 'v')
    for s in ((33, gy - 9, 5, 3, 0), (38, gy - 9, 3, 1, 0), (43, gy - 9, 6, 3, 1)):
        prism(g, *s)
    g.d(56, gy - 3, 3, 3, None, lambda x, y: 'A' if x + y < -1 else 'a')     # großer roher Kristall-Brocken
    g.p(58, gy - 5, 'q')
    g.out()
    return g


def tuempel():
    g = G(64, H); gy = 25
    g.r(8, gy - 1, 40, 2, '3'); g.r(6, gy, 44, 1, '3')
    g.r(10, gy - 2, 36, 2, 'q'); g.r(11, gy - 2, 34, 1, 'a'); g.l(16, gy - 2, 22, gy - 2, 'A')   # Wasser
    for x in (5, 7, 49, 52):                                                   # Schilf
        g.l(x, gy, x, gy - 11 + (x % 3), 'g'); g.r(x, gy - 13 + (x % 3), 1, 3, 'N')
    g.d(30, gy - 2, 3, 1, None, lambda x, y: 'G' if x + y < 0 else 'g')        # Seerosenblatt
    g.d(37, gy - 4, 2, 2, None, lambda x, y: 'G' if x + y < 0 else 'g'); g.p(36, gy - 6, 'O'); g.p(38, gy - 6, 'O')   # Frosch
    g.r(56, gy - 3, 5, 4, '3'); g.r(56, gy - 3, 5, 1, '4')                    # Stein
    g.out()
    return g


def schmelze():
    g = G(64, H); gy = 25
    g.r(6, gy - 4, 16, 5, '3'); g.r(6, gy - 4, 16, 1, '4'); g.r(9, gy - 3, 10, 3, 'p'); g.r(11, gy - 3, 6, 2, 'y')   # Glutbett
    g.r(9, gy - 11, 10, 7, 'M'); g.r(9, gy - 11, 10, 1, 'm'); g.r(10, gy - 12, 8, 1, 'M')      # Tiegel
    g.r(10, gy - 11, 8, 1, 'y'); g.p(13, gy - 11, 'Y')
    g.l(19, gy - 10, 26, gy - 16, 'v')                                          # Zange
    for k in range(3):                                                           # Barren-Stapel
        for j in range(3 - k):
            g.r(32 + j * 7 + k * 3, gy - 2 - k * 3, 6, 3, 'n'); g.r(32 + j * 7 + k * 3, gy - 2 - k * 3, 6, 1, 'u')
    g.r(55, gy - 7, 7, 8, 'w'); g.r(55, gy - 7, 7, 1, 'M'); g.r(56, gy - 7, 5, 1, 'v')   # Kohle-Eimer
    g.r(56, gy - 8, 2, 1, 'O'); g.r(59, gy - 8, 1, 1, 'O')
    g.out()
    return g


# Areale
def moosgarten():
    g = G(64, H); gy = 25
    g.r(3, gy - 2, 30, 3, 'w'); g.r(3, gy - 2, 30, 1, 'W')                       # Beet-Rahmen
    for x in range(6, 31, 5):                                                     # Setzlinge
        g.l(x, gy - 3, x, gy - 6, 'g'); g.p(x - 1, gy - 6, 'G'); g.p(x + 1, gy - 7, 'G'); g.p(x, gy - 7, 'g')
    g.r(37, gy - 6, 7, 5, 'M'); g.r(37, gy - 6, 7, 1, 'm'); g.l(44, gy - 5, 47, gy - 8, 'M'); g.p(48, gy - 8, 'm')   # Gießkanne
    g.l(38, gy - 8, 43, gy - 8, 'M')
    g.r(50, gy - 5, 10, 3, 'w'); g.r(50, gy - 5, 10, 1, 'W'); g.d(52, gy - 1, 1, 1, 'M')   # Schubkarre
    g.l(59, gy - 4, 62, gy - 8, 'v'); g.r(51, gy - 7, 7, 2, 'g'); g.p(53, gy - 8, 'G')
    g.out()
    return g


def muenzberg():
    g = G(64, H); gy = 25
    coins(g, 15, gy, 12, 8); coins(g, 46, gy, 7, 4)
    g.r(28, gy - 7, 12, 8, 'w'); g.r(28, gy - 7, 12, 1, 'n'); g.r(28, gy - 4, 12, 1, 'n')   # offene Truhe
    g.r(28, gy - 12, 12, 4, 'w'); g.r(28, gy - 12, 12, 1, 'W'); g.r(28, gy - 9, 12, 1, 'n')
    g.r(29, gy - 7, 10, 2, 'u'); g.p(33, gy - 3, 'M')
    for (x, y) in ((12, gy - 10), (16, gy - 11), (20, gy - 9)): g.p(x, y, 'Y')   # Glanz
    g.r(55, gy - 4, 6, 2, 'n'); g.p(55, gy - 5, 'u'); g.p(58, gy - 6, 'u'); g.p(60, gy - 5, 'u'); g.p(58, gy - 4, 'a')   # Krone
    g.out()
    return g


def jadeschrein():
    g = G(64, H); gy = 25
    g.r(18, gy - 2, 28, 3, '3'); g.r(18, gy - 2, 28, 1, '4')                     # Sockel
    g.r(22, gy - 14, 3, 12, '3'); g.r(39, gy - 14, 3, 12, '3')                    # Säulen
    g.r(18, gy - 17, 28, 3, '4'); g.r(20, gy - 19, 24, 2, '3'); g.r(24, gy - 21, 16, 2, '4')   # Dach
    g.r(29, gy - 10, 6, 8, 'q'); g.r(30, gy - 9, 4, 6, 'a'); g.r(31, gy - 8, 2, 2, 'A')        # Jade-Licht
    for s in ((6, gy, 9, 3, -1), (10, gy, 6, 3, 1), (54, gy, 8, 3, 1), (58, gy, 5, 1, 0)):
        prism(g, *s)
    g.out()
    return g


def harzzapfer():
    g = G(64, H); gy = 25
    g.r(8, gy - 20, 6, 21, '2'); g.r(8, gy - 20, 1, 21, '3')                       # alter Stamm (versteinert)
    g.r(14, gy - 12, 4, 1, 'M'); g.l(17, gy - 11, 17, gy - 9, 'n')               # Zapfhahn + Tropfen
    g.r(14, gy - 6, 8, 7, 'w'); g.r(14, gy - 6, 8, 1, 'M'); g.r(15, gy - 6, 6, 1, 'n')   # Eimer mit Harz
    for (cx, r) in ((30, 3), (37, 2), (44, 4)):                                   # Bernstein-Klumpen
        g.d(cx, gy - r, r, r, None, lambda x, y: 'u' if x + y < -1 else 'N' if x + y > 1 else 'n')
    g.p(44, gy - 4, 'O'); g.p(45, gy - 4, 'v')                                    # Käfer im Bernstein
    g.r(52, gy - 9, 9, 2, 'w'); g.r(53, gy - 7, 1, 8, 'v'); g.r(59, gy - 7, 1, 8, 'v')   # Ablage
    g.r(54, gy - 11, 3, 2, 'n'); g.p(55, gy - 12, 'u')
    g.out()
    return g


def kerzenaltar():
    g = G(64, H); gy = 25
    for x in (6, 52):                                                              # Kerzenständer
        g.r(x + 2, gy - 12, 2, 13, 'M'); g.r(x, gy, 6, 1, 'M'); g.r(x - 1, gy - 12, 8, 1, 'M')
        for dx in (0, 3, 6): candle(g, x - 1 + dx, gy - 13, 4 - (dx % 2))
    g.r(24, gy - 11, 16, 2, 'w'); g.r(24, gy - 11, 16, 1, 'W'); g.r(30, gy - 9, 4, 10, 'v')   # Lesepult
    g.r(25, gy - 14, 7, 3, 'B'); g.r(32, gy - 14, 7, 3, 'b'); g.p(31, gy - 13, 'c')      # offenes Buch
    candle(g, 19, gy, 3); candle(g, 43, gy, 5); candle(g, 46, gy, 2)
    g.out()
    return g


def perlenbank():
    g = G(64, H); gy = 25
    for (cx, c1, c2) in ((8, 'a', 'q'), (16, 'P', 'p'), (50, 'a', 'q')):          # Muscheln
        for x in range(-3, 4):
            hh = 3 - abs(x) // 2
            for y in range(hh):
                g.p(cx + x, gy - y, c1 if (x + y) % 2 else c2)
    g.r(24, gy - 7, 12, 8, 'w'); g.r(24, gy - 7, 12, 1, 'W')                      # Korb
    for x in range(25, 36, 2): g.l(x, gy - 6, x, gy, 'v')
    for (x, y) in ((26, gy - 8), (29, gy - 9), (32, gy - 8), (34, gy - 9)): g.p(x, y, 'B'); g.p(x + 1, y, 'b')   # Perlen
    for k in range(5): g.l(39 + k * 2, gy, 41 + k * 2, gy - 6, 's')                # Netz
    g.l(39, gy - 3, 48, gy - 3, 's')
    g.d(58, gy - 2, 2, 2, None, lambda x, y: 'P' if x + y < 0 else 'p')            # Seestern-Knubbel
    g.out()
    return g


def wohnecke():
    g = G(64, H); gy = 25
    g.r(4, gy, 40, 1, 'P'); g.l(6, gy, 42, gy, 'p')                                # Teppich
    g.r(7, gy - 9, 12, 9, 'p'); g.r(7, gy - 9, 12, 1, 'P'); g.r(5, gy - 6, 3, 6, 'p'); g.r(18, gy - 6, 3, 6, 'p')   # Sessel
    g.r(9, gy - 4, 8, 2, 'P')
    g.r(24, gy - 6, 8, 2, 'w'); g.r(27, gy - 4, 2, 4, 'v'); g.r(26, gy - 8, 3, 2, 'B'); g.p(27, gy - 10, 's')   # Tischchen + Tasse
    g.r(36, gy - 18, 14, 19, 'w'); g.r(36, gy - 18, 14, 1, 'W')                   # Regal
    for (y, cols) in ((gy - 16, 'pnPgB'), (gy - 10, 'BgnPp'), (gy - 4, 'nPBpg')):
        for k, c in enumerate(cols): g.r(37 + k * 2 + (k > 2), y, 2, 5, c)
        g.r(37, y + 5, 12, 1, 'v')
    g.r(54, gy - 3, 7, 4, 'n'); g.d(57, gy - 5, 2, 1, 'g')                        # Blumentopf
    g.out()
    return g


def zahnradlager():
    g = G(64, H); gy = 25
    gear(g, 11, gy - 7, 6); gear(g, 24, gy - 4, 3); gear(g, 52, gy - 5, 4)
    g.r(30, gy - 2, 14, 3, 'M'); g.r(30, gy - 2, 14, 1, 'm')                      # Eisenplatte
    g.r(33, gy - 8, 5, 6, 'n'); g.r(33, gy - 8, 5, 1, 'u'); g.l(38, gy - 6, 41, gy - 9, 'n')   # Ölkanne
    g.l(41, gy - 3, 45, gy - 10, 'v'); g.r(44, gy - 12, 3, 3, 'm')               # Schraubenschlüssel
    g.out()
    return g


def spukecke():
    g = G(64, H); gy = 25
    stone(g, 8, gy, 8, 11)
    for k in range(5): g.l(8, gy - 10 + k, 8 + k * 2, gy - 10, 's')               # Spinnweben
    g.r(26, gy - 8, 5, 1, 'M'); g.r(26, gy - 7, 5, 5, 'M'); g.r(27, gy - 7, 3, 5, 'a'); g.p(28, gy - 6, 'A'); g.r(26, gy - 2, 5, 1, 'M')   # Geisterlaterne
    g.r(28, gy - 1, 1, 2, 'M')
    g.d(44, gy - 10, 3, 3, None, lambda x, y: 'A' if y < 0 else 'a')              # kleiner Geist
    for x in range(-3, 4, 2): g.p(44 + x, gy - 6, 'a')
    g.p(43, gy - 11, 'O'); g.p(45, gy - 11, 'O')
    g.r(52, gy - 4, 8, 5, 'w'); g.r(52, gy - 4, 8, 1, 'W'); g.l(53, gy - 3, 58, gy - 1, 'v')   # alte Kiste
    g.p(60, gy - 5, 'B'); g.p(61, gy - 5, 'b')
    g.out()
    return g


for k, f in dict(skelett=skelett, steinmann=steinmann, zelt=zelt, laterne=laterne, pilze=pilze, kristalle=kristalle,
                 busch=busch, kiste=kiste, schild=schild, bank=bank, nest=nest, statue=statue, glut=glut,
                 rastplatz=rastplatz, grabung=grabung, kristallgarten=kristallgarten, pilzhain=pilzhain, esse=esse,
                 vorrat=vorrat, werkbank=werkbank, gedenkplatz=gedenkplatz, schleiferei=schleiferei, tuempel=tuempel, schmelze=schmelze,
                 moosgarten=moosgarten, muenzberg=muenzberg, jadeschrein=jadeschrein, harzzapfer=harzzapfer, kerzenaltar=kerzenaltar,
                 perlenbank=perlenbank, wohnecke=wohnecke, zahnradlager=zahnradlager, spukecke=spukecke).items():
    T[k] = f()


def export(path):
    o = ['/**', ' * Runde 30 „Lieblose Grafiken neu zeichnen“: Dinge oben auf dem festen Fels als von Hand gesetzte Pixel-Bilder',
         ' * (erzeugt aus `tools/motive_oben.py`). Unterste Zeile = Fels-Oberkante. Zeichen wie in `motifart.ts`.', ' */',
         'export const TOP_ART: Record<string, string[]> = {']
    for k, g in T.items():
        rows = [''.join(r) for r in g.a]
        while rows and set(rows[0]) == {'.'}:
            rows.pop(0)
        o.append(f'  {k}: [')
        for r in rows:
            o.append(f"    '{r}',")
        o.append('  ],')
    o.append('};')
    open(path, 'w').write('\n'.join(o) + '\n')


if __name__ == '__main__':
    export(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'src', 'world', 'topart.ts'))
