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


for k, f in dict(skelett=skelett, steinmann=steinmann, zelt=zelt, laterne=laterne, pilze=pilze, kristalle=kristalle,
                 busch=busch, kiste=kiste, schild=schild, bank=bank, nest=nest, statue=statue, glut=glut).items():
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
