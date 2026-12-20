# Fels-Motive (Runde 30) von Hand gesetzt: Aufruf `python3 tools/motive_fels_export.py` schreibt src/world/motifart.ts
import math, sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from pixelgrid import G
M = {}   # id -> list of variants (G)
LIGHTS = {}

def shade_fill(g, cx, cy, rx, ry, hi='B', mid='b', lo='c', k=0.45):
    def f(x, y):
        s = (x / (rx + .5) + y / (ry + .5))
        return hi if s < -k else lo if s > k + .25 else mid
    g.d(cx, cy, rx, ry, None, f)

# --- Fisch-Gerippe (groß) ---
def skelett(flipfin=False):
    g = G(48, 32); sy = 12
    # Schädel
    shade_fill(g, 8, sy, 6, 5)
    g.r(4, sy - 3, 3, 3, 'O'); g.p(5, sy - 2, 'c'); g.p(4, sy - 3, 'b')   # Augenhöhle
    g.l(3, sy + 3, 11, sy + 5, 'b'); g.l(4, sy + 4, 11, sy + 6, 'c')     # Kiefer
    for x in range(4, 11, 2): g.p(x, sy + 5 + (x > 7), 'B')               # Zähne
    g.l(13, sy - 5, 14, sy, 'c'); g.l(14, sy, 13, sy + 5, 'c')            # Kiemenbogen
    g.l(12, sy - 4, 13, sy, 'b')
    # Wirbelsäule
    for x in range(15, 38):
        g.p(x, sy, 'B' if x % 3 == 0 else 'b'); g.p(x, sy + 1, 'c' if x % 3 else 'b')
    # Rippen oben/unten
    for n, xs in enumerate(range(16, 35, 3)):
        L = 7 - n * 3 // 4
        for k in range(1, L + 1):
            g.p(xs + k // 3, sy - k, 'B' if k < 3 else 'b')
            g.p(xs + k // 3, sy + 1 + k, 'b' if k < 3 else 'c')
    # Rückenflosse: Strahlen über den Rippen
    for xs in range(21, 30, 2):
        g.l(xs + 2, sy - 7, xs + 4, sy - 10, 'c')
    # Schwanzflosse
    for k in range(5):
        g.l(38, sy, 45, sy - 7 + k, 'b' if k == 0 else 'c')
        g.l(38, sy + 1, 45, sy + 8 - k, 'b' if k == 0 else 'c')
    g.out()
    return g
M['skelett'] = [skelett()]

def fisch():
    g = G(32, 16)
    def f(x, y):
        if y <= -2: return 'B'
        if y >= 2: return 'c'
        return 'c' if (x + 2 * y) % 4 == 0 and x > -4 else 'b'
    g.d(12, 7, 8, 3, None, f)
    g.r(6, 5, 2, 2, 'O'); g.p(6, 5, 'c')                     # Auge
    g.p(4, 8, 'c'); g.p(5, 8, 'c')                            # Maul
    g.l(9, 4, 9, 10, 'c')                                     # Kieme
    for k in range(4): g.l(20, 7, 25, 3 + k * 2 + (k > 1) * 1, 'b' if k in (0, 3) else 'c')  # Schwanz
    g.l(12, 3, 16, 2, 'c'); g.p(13, 2, 'c'); g.p(14, 2, 'b')  # Rückenflosse
    g.l(13, 11, 15, 12, 'c')                                  # Bauchflosse
    g.out()
    return g
M['fisch'] = [fisch()]

def fossil():
    g = G(32, 32); cx, cy, R = 15, 15, 11
    a = R / (2 * math.pi * 2.4)
    for y in range(-R - 1, R + 2):
        for x in range(-R - 1, R + 2):
            r = math.hypot(x, y)
            if r > R + .4: continue
            th = math.atan2(y, x) % (2 * math.pi)
            # Abstand zur Spiral-Rille
            best = min(abs(r - a * (th + 2 * math.pi * k)) for k in range(4))
            rib = (math.degrees(th) // 24) % 2 == 0
            lit = (x + y) < -4
            if best < .7 and r > 2: c = 'O'
            elif best < 1.4: c = 'c'
            else: c = ('B' if lit else 'b') if rib else ('b' if lit else 'c')
            g.p(cx + x, cy + y, c)
    g.r(cx - 1, cy - 1, 2, 2, 'c')
    g.out()
    return g
M['fossil'] = [fossil()]

def muschel():
    g = G(16, 16); hx, hy = 7, 12
    for y in range(2, 13):
        for x in range(1, 15):
            dx, dy = x - hx, hy - y
            if dy < 0: continue
            if (dx / 6.6) ** 2 + ((dy - 1) / 9.5) ** 2 > 1 or abs(dx) > dy * 1.15 + 1.5: continue
            ang = math.atan2(dx, dy)
            rib = int((ang + 1.6) / 0.34) % 2 == 0
            g.p(x, y, ('B' if dy > 5 else 'b') if rib else 'c')
    g.r(4, 12, 7, 2, 'b'); g.p(4, 13, 'c'); g.p(10, 13, 'c'); g.r(6, 13, 3, 1, 'c')
    g.out()
    return g
M['muschel'] = [muschel()]

def gesicht(eyes):
    g = G(48, 48); cx, cy = 23, 25
    def f(x, y):
        s = x / 15 + y / 17
        return '4' if s < -0.75 else '1' if s > 0.85 else '3'
    g.d(cx, cy, 14, 16, None, f)
    # Moos-Haar
    for x in range(cx - 10, cx + 11):
        h = 2 + (x * 7) % 3
        for y in range(h): g.p(x, cy - 16 + y - (1 if abs(x - cx) < 6 else 0), 'G' if (x + y) % 3 else 'g')
    # Brauen
    g.r(cx - 10, cy - 7, 7, 2, '1'); g.r(cx + 4, cy - 7, 7, 2, '1'); g.r(cx - 10, cy - 7, 7, 1, '2'); g.r(cx + 4, cy - 7, 7, 1, '2')
    if eyes == 'zu':
        for k in range(7):
            yy = cy - 3 + (0 if k in (0, 6) else 1)
            g.p(cx - 10 + k, yy, 'O'); g.p(cx + 4 + k, yy, 'O')
        g.p(cx - 7, cy + 1, '4'); g.p(cx + 7, cy + 1, '4')
    else:
        for ex in (cx - 9, cx + 5):
            g.r(ex, cy - 4, 5, 3, 'O'); g.p(ex + 2, cy - 3, 'a'); g.r(ex, cy - 1, 5, 1, '4')
    # Nase
    g.r(cx - 1, cy - 4, 3, 9, '4'); g.r(cx + 2, cy - 3, 1, 9, '1'); g.r(cx - 2, cy + 5, 6, 1, '1'); g.p(cx - 2, cy + 4, '1')
    # Lächeln
    for k in range(-5, 6): g.p(cx + k, cy + 9 + (1 if abs(k) < 4 else 0), 'O')
    g.r(cx - 3, cy + 11, 7, 1, '4')
    # Wangen-Flechte
    for (x, y) in ((cx - 12, cy + 3), (cx - 11, cy + 4), (cx - 13, cy + 5), (cx + 11, cy + 3), (cx + 12, cy + 4), (cx + 11, cy + 5)): g.p(x, y, 'a')
    g.out()
    return g
M['gesicht'] = [gesicht('zu'), gesicht('wach')]

def thick(g, pts, w0, w1, cols=('W', 'w', 'v')):
    # dicke Linie durch Punkte, Breite w0 -> w1; links hell, rechts dunkel
    segs = list(zip(pts, pts[1:])); tot = sum(math.dist(a, b) for a, b in segs); acc = 0
    for (x0, y0), (x1, y1) in segs:
        n = max(1, int(math.dist((x0, y0), (x1, y1)) * 2))
        for k in range(n + 1):
            t = k / n; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
            w = w0 + (w1 - w0) * (acc + math.dist((x0, y0), (x1, y1)) * t) / tot
            hw = w / 2
            for xx in range(int(math.floor(x - hw)), int(math.ceil(x + hw)) + 1):
                if abs(xx + .5 - x) <= hw + .2:
                    rel = (xx + .5 - (x - hw)) / max(w, 1)
                    c = cols[0] if rel < .34 else cols[2] if rel > .7 else cols[1]
                    if w < 1.8: c = cols[1]
                    g.p(xx, round(y), c)
        acc += math.dist((x0, y0), (x1, y1))

def wurzel():
    g = G(32, 48)
    thick(g, [(16, 0), (15, 10), (17, 22), (15, 34), (17, 44)], 5, 1)
    thick(g, [(15, 8), (9, 15), (5, 25), (4, 34)], 3, 1)
    thick(g, [(16, 16), (23, 22), (26, 32), (28, 40)], 3, 1)
    thick(g, [(8, 17), (3, 21)], 1.4, 1)
    thick(g, [(24, 26), (28, 27)], 1.4, 1)
    thick(g, [(16, 28), (11, 36), (10, 42)], 2, 1)
    for (x, y) in ((4, 35), (28, 41), (17, 45), (10, 43)): g.p(x, y, 'v')
    g.out()
    return g
M['wurzel'] = [wurzel()]

def wurzelband():
    g = G(32, 16)
    thick(g, [(0, 5), (8, 6), (16, 4), (24, 6), (31, 5)], 3, 2, ('W', 'w', 'v'))
    thick(g, [(7, 7), (6, 12)], 1.4, 1)
    thick(g, [(18, 6), (20, 11), (19, 13)], 1.6, 1)
    thick(g, [(26, 7), (27, 10)], 1.2, 1)
    g.out()
    return g
M['wurzelband'] = [wurzelband()]

def vein(g, x0, x1, ybase, amp, seed, wide=True):
    ys = []
    for x in range(x0, x1):
        y = ybase + round(amp * math.sin(x * 0.23 + seed) + amp * 0.5 * math.sin(x * 0.61 + seed * 2))
        ys.append((x, y))
    for x, y in ys:
        g.p(x, y - 1, 'q'); g.p(x, y, 'a' if (x * 7 + seed) % 9 else 'A'); g.p(x, y + 1, 'q' if wide else 'O')
        if wide and (x + seed) % 11 == 0: g.p(x, y, 'A'); g.p(x + 1, y, 'A')
    return ys

def lava():
    g = G(48, 32)
    ys = vein(g, 2, 46, 13, 3, 1)
    # Seitenäste
    for (x, y) in ys:
        if x in (12, 30):
            for k in range(1, 7): g.p(x + k // 2, y + 1 + k, 'a' if k < 4 else 'q')
        if x in (21, 38):
            for k in range(1, 6): g.p(x + k // 2, y - 1 - k, 'a' if k < 3 else 'q')
    # Kruste: kleine dunkle Krater
    for (x, y) in ((8, 22), (34, 6), (25, 24)): g.r(x, y, 3, 2, '1'); g.r(x, y + 2, 3, 1, '4')
    g.out(keep='O1234')
    return g
M['lava'] = [lava()]
LIGHTS['lava'] = [(24, 13, 18, .32)]

def glut():
    g = G(32, 16)
    vein(g, 1, 31, 8, 2, 3, wide=False)
    g.out(keep='O1234')
    return g
M['glut'] = [glut()]
LIGHTS['glut'] = [(16, 8, 12, .26)]

def prism(g, bx, base, h, w, lean):
    # Spitze oben, linke Fläche hell, rechte dunkel, Mittelkante
    for y in range(h):
        t = y / h
        X = bx + round(lean * y / h)
        tip = h - y
        ww = w if tip > w // 2 + 1 else max(1, (tip - 1) * 2 + 1)
        L = X - ww // 2
        for xx in range(ww):
            rel = xx / max(ww - 1, 1)
            c = 'A' if rel < .34 else 'a' if rel < .67 else 'q'
            if ww == 1: c = 'A'
            g.p(L + xx, base - y, c)
    g.p(bx + round(lean * (h - 1) / h), base - h + 1, 'A')

def kristall(seed):
    g = G(32, 32)
    specs = [(9, 27, 13, 5, -3), (16, 28, 22, 7, 0), (23, 27, 15, 5, 3), (12, 28, 8, 3, -2), (20, 29, 9, 3, 2)]
    if seed: specs = [(8, 27, 16, 5, -2), (15, 28, 19, 7, 1), (23, 28, 11, 5, 3), (19, 29, 7, 3, 2)]
    for s in specs: prism(g, *s)
    g.r(5, 28, 22, 2, '2'); g.r(6, 28, 20, 1, '4')
    g.out(diag=False)
    return g
M['kristall'] = [kristall(0), kristall(1)]
LIGHTS['kristall'] = [(16, 16, 14, .25)]

def kristall2():
    g = G(32, 16)
    for s in [(7, 13, 7, 3, -2), (13, 13, 10, 5, 0), (20, 13, 8, 3, 2), (25, 13, 5, 3, 2)]: prism(g, *s)
    g.r(4, 13, 24, 1, '2')
    g.out()
    return g
M['kristall2'] = [kristall2()]
LIGHTS['kristall2'] = [(15, 8, 10, .2)]

def splitter():
    g = G(16, 16)
    prism(g, 7, 13, 10, 5, -1); prism(g, 11, 13, 6, 3, 2)
    g.out()
    return g
M['splitter'] = [splitter()]
LIGHTS['splitter'] = [(8, 8, 7, .18)]

def geode():
    g = G(32, 32); cx, cy = 15, 16
    g.d(cx, cy, 12, 11, None, lambda x, y: '4' if x + y < -12 else '1' if x + y > 10 else '3')
    g.d(cx, cy, 9, 8, 'b' if False else 'O')
    for y in range(-9, 10):
        for x in range(-10, 11):
            e = (x / 9.5) ** 2 + (y / 8.5) ** 2
            if e > 1: continue
            a = math.atan2(y, x); spike = (math.cos(a * 9) + 1) / 2
            depth = 1 - e   # 0 am Rand, 1 in der Mitte
            if depth < 0.12: c = '4' if x + y < -2 else '1'
            elif depth < 0.2 + 0.45 * spike: c = 'A' if (x - y) < 0 else 'a'
            elif depth < 0.3 + 0.5 * spike: c = 'q'
            else: c = 'O'
            g.p(cx + x, cy + y, c)
    g.out()
    return g
M['geode'] = [geode()]
LIGHTS['geode'] = [(15, 16, 12, .25)]

GLYPHS = [
    ['a.a', 'aaa', '.a.', '.a.', '.a.'],
    ['aaa', 'a..', 'aa.', 'a..', 'aaa'],
    ['.a.', 'a.a', 'a.a', 'a.a', '.a.'],
    ['a..', 'aa.', 'a.a', 'aa.', 'a..'],
    ['a.a', '.a.', 'a.a', '.a.', 'a.a'],
    ['aaa', '.a.', 'aaa', '.a.', 'aaa'],
]
def glyph(g, x, y, n):
    for j, row in enumerate(GLYPHS[n % len(GLYPHS)]):
        for i, ch in enumerate(row):
            if ch == 'a': g.p(x + i, y + j, 'a'); g.p(x + i, y + j + 1, 'q') if g.g(x + i, y + j + 1) in '.3' else None

def runen():
    g = G(32, 32); cx, cy = 15, 15
    g.d(cx, cy, 12, 12, None, lambda x, y: '4' if x + y < -13 else '1' if x + y > 12 else '3')
    for k in range(80):
        a = k / 80 * 2 * math.pi
        g.p(round(cx + math.cos(a) * 10), round(cy + math.sin(a) * 10), 'O')
        g.p(round(cx + math.cos(a) * 6), round(cy + math.sin(a) * 6), 'q')
    # acht Zeichen-Kerben zwischen den Ringen
    for n in range(8):
        a = n * math.pi / 4
        for r in (7, 8, 9): g.p(round(cx + math.cos(a) * r), round(cy + math.sin(a) * r), 'a' if r == 8 else 'q')
    # Stern in der Mitte
    g.l(cx, cy - 4, cx, cy + 4, 'a'); g.l(cx - 4, cy, cx + 4, cy, 'a'); g.l(cx - 2, cy - 2, cx + 2, cy + 2, 'q'); g.l(cx + 2, cy - 2, cx - 2, cy + 2, 'q')
    g.p(cx, cy, 'A'); g.p(cx, cy - 4, 'A')
    g.out()
    return g
M['runen'] = [runen()]
LIGHTS['runen'] = [(15, 15, 18, .28)]

def runenband():
    g = G(32, 16)
    g.r(1, 3, 30, 10, '3'); g.r(1, 3, 30, 1, '4'); g.r(1, 12, 30, 1, '1'); g.r(30, 4, 1, 9, '1'); g.r(1, 4, 1, 8, '4')
    for k in range(5): glyph(g, 3 + k * 6, 5, k * 2 + 1)
    g.out()
    return g
M['runenband'] = [runenband()]
LIGHTS['runenband'] = [(16, 8, 12, .18)]

def spirale():
    g = G(16, 16); cx, cy = 7, 7
    for k in range(140):
        t = k / 140 * 2.6 * 2 * math.pi
        r = 0.9 * t / 2.6 + .5
        x, y = round(cx + math.cos(t) * r), round(cy + math.sin(t) * r)
        g.p(x, y, 'O')
        if g.g(x, y + 1) == '.': g.p(x, y + 1, '4')
    return g
M['spirale'] = [spirale()]

def saeule():
    g = G(32, 48)
    x0, w = 8, 16
    # Kapitell mit Schnecken
    g.r(x0 - 3, 3, w + 6, 3, '3'); g.r(x0 - 3, 3, w + 6, 1, '4'); g.r(x0 - 3, 6, w + 6, 1, '1')
    g.r(x0 - 1, 7, w + 2, 2, '2'); g.r(x0 - 1, 8, w + 2, 1, '1')
    for vx in (x0 - 4, x0 + w + 1):
        g.r(vx, 4, 3, 3, '3'); g.p(vx + 1, 5, 'O')
    # Schaft mit Rillen
    for y in range(9, 40):
        for xx in range(w):
            c = '4' if xx < 3 else '1' if xx >= w - 3 else '3'
            if xx in (4, 8, 12): c = '2' if xx < w - 3 else '1'
            g.p(x0 + xx, y, c)
    # Riss
    g.l(x0 + 3, 20, x0 + 8, 23, 'O'); g.l(x0 + 8, 23, x0 + 11, 22, 'O'); g.l(x0 + 11, 22, x0 + 13, 26, 'O')
    # Sockel
    g.r(x0 - 2, 40, w + 4, 2, '3'); g.r(x0 - 2, 40, w + 4, 1, '4'); g.r(x0 - 4, 42, w + 8, 3, '3'); g.r(x0 - 4, 42, w + 8, 1, '4'); g.r(x0 - 4, 44, w + 8, 1, '1')
    # Efeu
    for y in range(12, 38, 3): g.p(x0 + w - 1 - (y % 2), y, 'G'); g.p(x0 + w - (y % 2), y + 1, 'g')
    g.out()
    return g
M['saeule'] = [saeule()]

def treppe():
    g = G(48, 48)
    for s in range(6):
        x, y = 3 + s * 7, 40 - s * 6
        g.r(x, y, 10, 2, '4')            # Trittfläche
        g.r(x, y + 2, 10, 4, '2')        # Stufen-Front
        g.r(x + 10, y, 1, 6, 'O')
        for yy in range(y + 6, 46): g.r(x, yy, 7, 1, '3')  # Masse unter den Stufen
    # kleines Laternchen auf halber Höhe
    g.r(25, 21, 3, 4, 'v'); g.p(26, 22, 'y'); g.p(26, 23, 'Y'); g.p(26, 20, 'v')
    g.out()
    return g
M['treppe'] = [treppe()]
LIGHTS['treppe'] = [(26, 22, 10, .3, True)]

def statue(candle):
    g = G(32, 48); cx = 15
    # Nische
    for y in range(4, 41):
        for x in range(-11, 12):
            if y < 15 and x * x + (y - 15) ** 2 > 121: continue
            g.p(cx + x, y, 'O' if (x * x + (y - 15) ** 2 > 90 and y < 15) or abs(x) > 9 else '1')
    # Sockel
    g.r(cx - 8, 37, 17, 3, '3'); g.r(cx - 8, 37, 17, 1, '4'); g.r(cx - 8, 39, 17, 1, '2')
    # Krümel (rund, Stein)
    g.d(cx, 28, 7, 7, None, lambda x, y: 'B' if x + y < -6 else 'c' if x + y > 5 else 'b')
    g.r(cx - 3, 26, 1, 2, 'O'); g.r(cx + 2, 26, 1, 2, 'O')        # Augen
    g.p(cx - 1, 30, 'O'); g.p(cx, 31, 'O'); g.p(cx + 1, 30, 'O')    # Lächeln
    g.r(cx - 6, 35, 4, 2, 'b'); g.r(cx + 3, 35, 4, 2, 'c')           # Füße
    g.l(cx + 5, 19, cx + 10, 33, 'w'); g.r(cx + 2, 18, 7, 2, 'm'); g.p(cx + 1, 19, 'M'); g.p(cx + 9, 19, 'M')  # Hacke
    if candle:
        g.r(cx - 10, 34, 2, 3, 'B'); g.p(cx - 10, 33, 'y'); g.p(cx - 10, 32, 'Y')
    g.p(cx + 9, 36, 'G'); g.p(cx + 8, 36, 'p')
    g.out()
    return g
M['statue'] = [statue(False), statue(True)]
LIGHTS['statue'] = [None, (5, 33, 9, .3, True)]

def nische():
    g = G(16, 32)
    for y in range(5, 26):
        for x in range(-5, 6):
            if y < 10 and x * x + (y - 10) ** 2 > 25: continue
            g.p(7 + x, y, '1' if abs(x) >= 4 or (y < 10 and x * x + (y - 10) ** 2 > 12) else 'O')
    g.r(2, 26, 11, 1, '4'); g.r(2, 27, 11, 1, '2')
    g.r(6, 21, 3, 5, 'B'); g.r(8, 21, 1, 5, 'b'); g.p(7, 20, 'v'); g.p(7, 19, 'y'); g.p(7, 18, 'Y')
    g.out()
    return g
M['nische'] = [nische()]
LIGHTS['nische'] = [(7, 19, 11, .35, True)]

def fenster():
    g = G(16, 16)
    g.d(7, 7, 5, 5, 'v'); g.d(7, 7, 4, 4, 'y'); g.d(6, 6, 2, 2, 'Y')
    g.r(3, 7, 9, 1, 'w'); g.r(7, 3, 1, 9, 'w')
    g.r(2, 13, 11, 1, 'W')
    g.out()
    return g
M['fenster'] = [fenster()]
LIGHTS['fenster'] = [(7, 7, 9, .32, True)]

def balken():
    g = G(32, 16)
    y = 5
    g.r(1, y, 28, 6, 'w'); g.r(1, y, 28, 1, 'W'); g.r(1, y + 5, 28, 1, 'v')
    for x in range(3, 28, 5): g.p(x, y + 2 + (x % 3 == 0), 'v')
    g.l(29, y, 31, y + 2, 'w'); g.l(29, y + 5, 30, y + 3, 'v'); g.p(29, y + 2, 'W')  # gesplittertes Ende
    for x in (5, 22): g.p(x, y + 3, 'm'); g.p(x, y + 2, 'M')
    g.out()
    return g
M['balken'] = [balken()]

def schild():
    g = G(32, 16)
    g.r(3, 3, 26, 9, 'w'); g.r(3, 3, 26, 1, 'W'); g.r(3, 11, 26, 1, 'v')
    for x in range(4, 28, 3): g.p(x, 7, 'v')
    g.p(4, 4, 'm'); g.p(27, 4, 'm')
    # Spitzhacke-Zeichen
    g.l(12, 9, 18, 5, 'y'); g.l(14, 4, 19, 4, 'Y'); g.p(13, 5, 'Y'); g.p(20, 5, 'Y')
    g.out()
    return g
M['schild'] = [schild()]

def nest():
    g = G(32, 16)
    # Eier
    g.d(12, 6, 2, 3, None, lambda x, y: 'B' if x + y < 1 else 'b'); g.d(17, 6, 2, 3, None, lambda x, y: 'B' if x + y < 1 else 'b'); g.d(22, 7, 2, 2, None, lambda x, y: 'B' if x + y < 1 else 'b')
    g.p(12, 5, 's'); g.p(18, 7, 's')
    # Zweige
    for k in range(-1, 11):
        g.l(5 + k * 2, 9 + (k % 2), 9 + k * 2, 12 - (k % 2), 'W' if k % 3 == 0 else 'w')
        g.l(6 + k * 2, 12, 10 + k * 2, 9, 'v' if k % 2 else 'w')
    g.r(6, 12, 22, 1, 'v')
    g.out()
    return g
M['nest'] = [nest()]

def zahnrad():
    g = G(32, 32); cx, cy = 15, 15
    def f(x, y):
        r = math.hypot(x, y); a = math.atan2(y, x)
        tooth = math.cos(a * 8) > 0.3
        if r > 11.5 and not (tooth and r < 13.5): return None
        if r > 13.5: return None
        if r < 3: return 'O' if r < 1.8 else 'N'
        spoke = min(abs(((a / (math.pi / 2)) % 1) - 0.5) for _ in [0]) > 0.38
        if 5 < r < 8.5 and not spoke: return 'O'
        return 'u' if x + y < -5 else 'N' if x + y > 6 else 'n'
    for y in range(-14, 15):
        for x in range(-14, 15):
            c = f(x, y)
            if c: g.p(cx + x, cy + y, c)
    g.out()
    return g
M['zahnrad'] = [zahnrad()]

def wandbild():
    g = G(48, 32)
    # großes Tier (Mammut-artig) in Ocker
    g.d(28, 14, 9, 5, 'P'); g.d(20, 12, 4, 4, 'P'); g.l(17, 14, 15, 20, 'P'); g.l(16, 14, 14, 20, 'P')  # Rüssel
    for lx in (22, 26, 31, 35): g.r(lx, 19, 2, 5, 'P')
    g.l(37, 12, 40, 15, 'P'); g.p(19, 10, 'O')
    g.l(16, 15, 13, 13, 'B')  # Stoßzahn
    # drei Krümel mit Speeren
    for n, kx in enumerate((4, 9, 43)):
        g.d(kx, 22, 2, 2, 'p'); g.r(kx - 1, 25, 1, 2, 'p'); g.r(kx + 1, 25, 1, 2, 'p')
        g.l(kx + (2 if kx < 30 else -2), 24, kx + (6 if kx < 30 else -6), 15, 'p')
    # Sonne und Handabdruck
    g.d(7, 5, 2, 2, 'P'); [g.p(7 + dx, 5 + dy, 'P') for dx, dy in ((0, -4), (0, 4), (-4, 0), (4, 0), (3, 3), (-3, -3), (3, -3), (-3, 3))]
    g.r(41, 3, 4, 4, 'p'); [g.r(41 + k, 0 + (k % 2), 1, 3, 'p') for k in range(4)]; g.r(45, 4, 1, 2, 'p')
    return g
M['wandbild'] = [wandbild()]

def kiesel():
    g = G(16, 16)
    for (x, y, rx, ry) in ((5, 10, 3, 2), (10, 11, 2, 2), (8, 7, 2, 1)):
        g.d(x, y, rx, ry, None, lambda a, b: 'B' if a + b < -1 else 'c' if a + b > 1 else 's')
    g.out()
    return g
M['kiesel'] = [kiesel()]

if __name__ == '__main__':
    import motive_fels_export
