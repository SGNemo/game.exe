"""Runde 30 (Wunsch der Person): jedes Wunder sitzt in seiner eigenen Felsnische statt frei in der Luft.

Sheet `wonder_nest` (224x148, Mitte = Mitte des Wunders, Wunder liegt bei NX/NY im Bild): je Wunder ein Bild
`nest_<id>` mit
- Felswand rund um die Silhouette (wird nach außen in Pixel-Stufen durchsichtig, damit sie in jede Rückwand übergeht),
- dunkler Höhlung dahinter (oben Schatten vom Überhang, unten warmes Licht),
- Boden mit Oberfläche, Kieseln und Gras, der nach unten ausläuft,
- Tropfsteinen/Wurzeln an der Decke und kleiner Deko je Art (Muscheln, Münzen, Pilze, Kristalle …).
Gezeichnet in src/world/wonders.ts direkt vor dem Wunder. Klare Pixel, Rand fast schwarz wie das restliche Spiel.
"""
import numpy as np
from PIL import Image

import sprites_wunder as SW

CW, CH = 224, 148
NX, NY = 32, 36          # wo das 160x96-Wunder im Bild liegt
FLOOR = NY + 93          # Oberkante des Bodens
OUT = (18, 12, 28)       # Umriss wie wpaint

# Grund-Felsfarben (neutral lila-grau, passt in jede Höhle), je Art leicht getönt
ROCK = [(26, 20, 36), (38, 31, 50), (52, 44, 66), (68, 59, 84), (88, 78, 104), (110, 100, 126)]
HOLLOW = [(13, 9, 19), (17, 12, 25), (22, 16, 31), (28, 21, 37)]

# Art -> (Tönung Fels, Boden-Palette, Deko-Liste, Decke)
SOIL = [(30, 20, 18), (48, 33, 27), (68, 48, 36), (90, 66, 48), (116, 88, 62)]
SAND = [(40, 34, 38), (70, 60, 56), (104, 90, 72), (140, 122, 92), (176, 156, 116)]
STONE = [(26, 22, 34), (42, 37, 52), (60, 54, 72), (82, 76, 96), (106, 100, 122)]
MARBLE = [(34, 30, 44), (58, 54, 70), (88, 84, 102), (122, 118, 136), (156, 152, 170)]
MOSSY = [(20, 28, 24), (30, 46, 34), (44, 66, 44), (64, 92, 56), (92, 124, 72)]
GOLDP = [(60, 34, 10), (112, 70, 18), (170, 116, 30), (220, 168, 56), (250, 216, 120)]
GRASS = [(28, 52, 34), (44, 82, 46), (72, 116, 60), (110, 150, 80)]
CRYST = [(40, 50, 110), (70, 100, 170), (120, 170, 230), (200, 230, 255)]
GLOW_P = [(120, 40, 120), (190, 80, 180), (240, 150, 230)]
GLOW_T = [(30, 110, 110), (70, 190, 180), (160, 250, 230)]
BRASS = [(60, 40, 16), (110, 78, 32), (164, 124, 56), (210, 176, 96)]
BONEC = [(84, 72, 60), (150, 136, 112), (210, 198, 170)]
SHELL = [(110, 70, 80), (180, 130, 130), (236, 200, 190)]
WATER = [(16, 40, 66), (26, 64, 96), (46, 100, 136), (90, 160, 190)]
EMBER = [(120, 40, 20), (220, 110, 40), (255, 200, 110)]

THEME = {
    "skelett":      dict(tint=(6, 2, -4), floor=SOIL, deco=["bones", "pebbles", "grass", "shrooms"], ceil="drips"),
    "wurzel":       dict(tint=(4, 2, -6), floor=SOIL, deco=["pebbles", "grass", "sprouts", "glowbugs"], ceil="roots"),
    "schiff":       dict(tint=(-6, 0, 8), floor=SAND, deco=["shells", "kelp", "pebbles", "puddle"], ceil="drips"),
    "golem":        dict(tint=(0, 0, 0), floor=STONE, deco=["rubble", "moss", "grass", "pebbles"], ceil="moss"),
    "tor":          dict(tint=(4, -4, 10), floor=MARBLE, deco=["tiles", "candles", "rubble", "vines"], ceil="vines"),
    "drache":       dict(tint=(10, 0, -6), floor=STONE, deco=["coins", "embers", "bones", "pebbles"], ceil="drips"),
    "pilzwald":     dict(tint=(2, 4, 2), floor=MOSSY, deco=["glowshrooms", "grass", "moss", "spores"], ceil="moss"),
    "wal":          dict(tint=(-8, 2, 12), floor=SAND, deco=["shells", "kelp", "puddle", "bubbles"], ceil="drips"),
    "stadt":        dict(tint=(0, -2, 4), floor=STONE, deco=["cobbles", "lanterns", "pebbles", "moss"], ceil="drips"),
    "uhrwerk":      dict(tint=(8, 4, -4), floor=STONE, deco=["gears", "pebbles", "candles", "rubble"], ceil="drips"),
    "stern":        dict(tint=(-4, -2, 12), floor=STONE, deco=["crystals", "pebbles", "stardust", "rubble"], ceil="crystals"),
    "schildkroete": dict(tint=(0, 4, -2), floor=MOSSY, deco=["grass", "flowers", "puddle", "pebbles"], ceil="vines"),
    "waechter":     dict(tint=(4, -2, 8), floor=STONE, deco=["rubble", "candles", "crystals", "moss"], ceil="drips"),
}

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


def h(*a):
    return SW.hsh(*a)


def dist_out(mask):
    """Chamfer-Abstand (in Pixeln) jedes Pixels zur Maske (0 in der Maske)."""
    INF = 10 ** 6
    d = np.where(mask, 0.0, INF).astype(float)
    hh, ww = d.shape
    a, b = 1.0, 1.4142
    for y in range(hh):
        for x in range(ww):
            v = d[y, x]
            if v == 0:
                continue
            if x > 0: v = min(v, d[y, x - 1] + a)
            if y > 0:
                v = min(v, d[y - 1, x] + a)
                if x > 0: v = min(v, d[y - 1, x - 1] + b)
                if x < ww - 1: v = min(v, d[y - 1, x + 1] + b)
            d[y, x] = v
    for y in range(hh - 1, -1, -1):
        for x in range(ww - 1, -1, -1):
            v = d[y, x]
            if v == 0:
                continue
            if x < ww - 1: v = min(v, d[y, x + 1] + a)
            if y < hh - 1:
                v = min(v, d[y + 1, x] + a)
                if x < ww - 1: v = min(v, d[y + 1, x + 1] + b)
                if x > 0: v = min(v, d[y + 1, x - 1] + b)
            d[y, x] = v
    return d


def noise(seed, sx, sy):
    """weiches Wert-Rauschen 0..1 im ganzen Bild (Gitter sx x sy)."""
    gx, gy = CW // sx + 2, CH // sy + 2
    g = np.array([[h(seed, i, j) for i in range(gx)] for j in range(gy)])
    ys, xs = np.mgrid[0:CH, 0:CW]
    fx, fy = xs / sx, ys / sy
    ix, iy = fx.astype(int), fy.astype(int)
    tx, ty = fx - ix, fy - iy
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a = g[iy, ix] * (1 - tx) + g[iy, ix + 1] * tx
    b = g[iy + 1, ix] * (1 - tx) + g[iy + 1, ix + 1] * tx
    return a * (1 - ty) + b * ty


def tint(c, t, k=1.0):
    return tuple(int(max(0, min(255, c[i] + t[i] * k))) for i in range(3))


class Canvas:
    def __init__(self):
        self.rgb = np.zeros((CH, CW, 3), np.uint8)
        self.a = np.zeros((CH, CW), np.uint8)

    def put(self, x, y, c, a=255):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < CW and 0 <= y < CH:
            self.rgb[y, x] = c[:3]
            self.a[y, x] = a

    def rect(self, x, y, w, hh, c, a=255):
        for j in range(int(hh)):
            for i in range(int(w)):
                self.put(x + i, y + j, c, a)

    def image(self):
        return Image.fromarray(np.dstack([self.rgb, self.a]), "RGBA")


def niche(wid, frame0):
    th = THEME[wid]
    seed = 7000 + sum(ord(ch) for ch in wid) * 13
    cv = Canvas()
    ys, xs = np.mgrid[0:CH, 0:CW]

    # Silhouette des Wunders im großen Bild
    wm = np.zeros((CH, CW), bool)
    wm[NY:NY + 96, NX:NX + 160] = np.array(frame0)[:, :, 3] > 40
    # Ausbuchtung: Silhouette + Abstand, mit Rauschen ausgefranst; der Boden gehört immer dazu
    d = dist_out(wm)
    n1 = noise(seed, 14, 12)
    n2 = noise(seed + 1, 5, 5)
    reach = 9 + n1 * 8 + n2 * 3
    hollow = d < reach
    # oben nicht zu weit, seitlich am Boden breiter (Nische sitzt auf dem Boden)
    hollow &= ys < FLOOR + 1
    # Höhlung soll eine ruhige Form haben: Lücken innen schließen (Zeilen/Spalten füllen)
    for y in range(CH):
        row = np.nonzero(hollow[y])[0]
        if len(row) > 1:
            hollow[y, row[0]:row[-1] + 1] = True
    for x in range(CW):
        col = np.nonzero(hollow[:, x])[0]
        if len(col) > 1:
            hollow[col[0]:FLOOR + 1, x] = True
    # Kanten glätten (Mehrheit im 5x5-Feld), damit die Nische rund wirkt statt eckig
    for _ in range(2):
        pad = np.pad(hollow.astype(int), 2)
        cnt = sum(pad[2 + dy:2 + dy + CH, 2 + dx:2 + dx + CW] for dy in range(-2, 3) for dx in range(-2, 3))
        hollow = (cnt >= 13) | wm
        hollow &= ys < FLOOR + 1

    # Abstand nach außen von der Höhlung: Felsrahmen, der in Stufen ausläuft
    dh = dist_out(hollow)
    rim_w = 10 + noise(seed + 2, 18, 18) * 9
    t = th["tint"]

    # ---------- Felsrahmen (außen) ----------
    rn = noise(seed + 3, 3, 3)
    blob = noise(seed + 9, 3, 3) * .7 + noise(seed + 10, 2, 2) * .3
    blocks = noise(seed + 4, 7, 5)
    for y in range(CH):
        for x in range(CW):
            if hollow[y, x]:
                continue
            dd = dh[y, x]
            if dd > rim_w[y, x]:
                continue
            k = dd / rim_w[y, x]                       # 0 an der Kante .. 1 außen
            # Licht oben links: Rand unten/rechts der Höhlung heller (dort fällt Licht auf die Kante)
            lvl = 3 - k * 2.2 + (rn[y, x] - .5) * 1.2 + (blocks[y, x] > .62) * .8 - (blocks[y, x] < .3) * .6
            if dd <= 1.5:
                lvl = 1                                 # dunkle Kante zur Höhlung
            c = tint(ROCK[int(max(0, min(5, round(lvl))))], t)
            # ausdünnen nach außen (Bayer-Stufen statt weicher Alpha)
            fade = (k - .5) / .5
            if fade > blob[y, x]:
                continue
            cv.put(x, y, c, 255)
    # Risse im Rahmen
    for i in range(10):
        x, y = h(seed, i, 5) * CW, h(seed, i, 6) * CH
        for s in range(int(4 + h(seed, i, 7) * 6)):
            x += h(seed, i, s, 8) * 2 - 1
            y += 1
            xi, yi = int(x), int(y)
            if 0 <= xi < CW and 0 <= yi < CH and cv.a[yi, xi] and not hollow[yi, xi] and dh[yi, xi] > 2:
                cv.put(xi, yi, tint(ROCK[0], t))

    # ---------- Höhlung (innen, hinter dem Wunder) ----------
    top = np.array([np.argmax(hollow[:, x]) if hollow[:, x].any() else CH for x in range(CW)])
    hn = noise(seed + 5, 6, 6)
    sn = noise(seed + 13, 16, 10)
    lumps = noise(seed + 14, 4, 3)
    for y in range(CH):
        for x in range(CW):
            if not hollow[y, x]:
                continue
            depth_from_top = y - top[x]
            lvl = 1.2 + (y - NY) / 96 * 1.6 + (hn[y, x] - .5) * .9
            if depth_from_top < 6:
                lvl -= (6 - depth_from_top) / 4     # Schatten unter dem Überhang
            if dh[y, x] == 0 and dist_edge_in(hollow, x, y) <= 1:
                lvl = 0
            # ferne Schichten und Brocken in der Rückwand der Nische
            band = (y + int(sn[y, x] * 14)) % 17
            if band == 0 and lumps[y, x] < .55:
                lvl -= .6
            if lumps[y, x] > .7:
                lvl += .6
            # warmes Licht vom Boden her
            warm = max(0, 1 - (FLOOR - y) / 26)
            c = tint(HOLLOW[int(max(0, min(3, round(lvl))))], t, .5)
            if warm > .25 and warm > blob[y, x] * .9:
                c = tint(c, (14, 8, 0), warm)
            cv.put(x, y, c)
    # dunkle Linie an der Kante innen + schwache helle Linie an der Unterkante der Öffnung
    for y in range(1, CH - 1):
        for x in range(1, CW - 1):
            if hollow[y, x] and not (hollow[y - 1, x] and hollow[y + 1, x] and hollow[y, x - 1] and hollow[y, x + 1]):
                cv.put(x, y, OUT)

    # ---------- Decke: Tropfsteine / Wurzeln / Moos / Kristalle ----------
    ceil = th["ceil"]
    for i in range(16):
        x = int(NX - 10 + h(seed, i, 11) * (160 + 20))
        if not (0 <= x < CW) or top[x] >= FLOOR - 20:
            continue
        y0 = top[x]
        ln = int(3 + h(seed, i, 12) * (9 if ceil != "moss" else 5))
        if ceil == "drips":
            for s in range(ln):
                w = 2 if s < ln * .45 else 1
                for j in range(w):
                    lvl = 3 if j == 0 else 2
                    cv.put(x + j, y0 + s, tint(ROCK[lvl - (s > ln * .7)], t))
            cv.put(x - 1, y0, tint(ROCK[1], t))
            if h(seed, i, 13) > .6:
                cv.put(x, y0 + ln + 2, (120, 170, 220))  # Tropfen
        elif ceil == "roots":
            xx = float(x)
            for s in range(ln + 4):
                xx += (h(seed, i, s, 14) - .5) * 1.4
                cv.put(xx, y0 + s, SOIL[2 if s % 3 else 3])
            cv.put(xx, y0 + ln + 4, GLOW_T[1])
        elif ceil == "moss":
            for s in range(ln):
                cv.put(x + (s % 2), y0 + s, MOSSY[3 - min(3, s // 2)])
            cv.put(x, y0, MOSSY[4])
        elif ceil == "vines":
            xx = float(x)
            for s in range(ln + 6):
                xx += (h(seed, i, s, 15) - .5) * 1.2
                cv.put(xx, y0 + s, GRASS[1 + (s % 3 == 0)])
                if s % 4 == 2:
                    cv.put(xx + 1, y0 + s, GRASS[3])
        elif ceil == "crystals":
            for s in range(ln):
                w = max(1, 3 - s // 2)
                for j in range(w):
                    cv.put(x + j - w // 2, y0 + s, CRYST[min(3, 1 + j)])
            cv.put(x, y0 + ln, CRYST[3])

    # ---------- Boden ----------
    fl = th["floor"]
    xs_h = np.nonzero(hollow[FLOOR - 2])[0]
    fx0 = (xs_h.min() if len(xs_h) else NX) - 6
    fx1 = (xs_h.max() if len(xs_h) else NX + 160) + 6
    fn = noise(seed + 6, 9, 4)
    blobf = noise(seed + 11, 3, 2) * .7 + noise(seed + 12, 2, 2) * .3
    surf = {}
    for x in range(max(0, fx0), min(CW, fx1 + 1)):
        edge = min(x - fx0, fx1 - x)
        sy = FLOOR + int(round((fn[0, x] - .5) * 3)) + (2 if edge < 4 else 0) + (1 if edge < 8 else 0)
        surf[x] = sy
        bottom_fade = CH - sy
        for y in range(sy, CH):
            k = (y - sy) / max(1, bottom_fade)
            side = 1 - min(1, edge / 10)
            fade = max(k * 1.25 - .25, side)
            if fade > blobf[y, x]:
                continue
            if y == sy:
                c = fl[4] if (x + y) % 5 else fl[3]
            elif y == sy + 1:
                c = fl[3]
            else:
                lv = 2 - (y - sy) // 6 + (fn[min(CH - 1, y), x] > .65)
                c = fl[max(0, min(4, lv))]
            if y > sy + 2 and h(seed, x, y, 16) > .93:
                c = fl[max(0, fl.index(c) - 1)] if c in fl else c
            cv.put(x, y, c)
        if sy - 1 >= 0:
            cv.put(x, sy - 1, OUT) if not wm[sy - 1, x] else None

    # ---------- Deko je Art ----------
    free = [x for x in surf if not wm[max(0, surf[x] - 3):surf[x], x].any()]
    for di, kind in enumerate(th["deco"]):
        deco(cv, kind, seed + 100 * di, surf, free, hollow, top, wm)
    return cv.image()


def dist_edge_in(mask, x, y):
    for r in (1, 2):
        if (x - r < 0 or not mask[y, x - r] or x + r >= CW or not mask[y, x + r]
                or y - r < 0 or not mask[y - r, x] or y + r >= CH or not mask[y + r, x]):
            return r
    return 3


def pick(free, seed, n, i):
    if not free:
        return None
    return free[int(h(seed, i, n) * len(free)) % len(free)]


def deco(cv, kind, seed, surf, free, hollow, top, wm):
    P = cv.put
    if kind in ("pebbles", "rubble"):
        n = 9 if kind == "pebbles" else 6
        for i in range(n):
            x = pick(free, seed, 1, i)
            if x is None:
                return
            y = surf[x]
            if kind == "pebbles":
                P(x, y - 1, ROCK[3]); P(x + 1, y - 1, ROCK[2]); P(x, y - 2, ROCK[4]) if h(seed, i) > .5 else None
            else:
                w = 3 + int(h(seed, i, 2) * 3)
                for j in range(w):
                    for k in range(1 + (j > 0 and j < w - 1) + (j == w // 2)):
                        P(x + j, y - 1 - k, ROCK[2 + (k == 0 and j < w - 1) + (j == 0)])
                P(x - 1, y - 1, OUT); P(x + w, y - 1, OUT)
    elif kind == "grass":
        for i in range(14):
            x = pick(free, seed, 2, i)
            if x is None:
                return
            y = surf[x]
            for j in range(-1, 2):
                hh = 1 + int(h(seed, i, j) * 3)
                for s in range(hh):
                    P(x + j, y - 1 - s, GRASS[min(3, 1 + s)])
    elif kind == "moss":
        for x in free:
            if h(seed, x) > .55:
                P(x, surf[x], MOSSY[4 if h(seed, x, 1) > .5 else 3])
    elif kind == "flowers":
        cols = [(230, 140, 170), (250, 220, 120), (180, 150, 240), (250, 250, 230)]
        for i in range(8):
            x = pick(free, seed, 3, i)
            if x is None:
                return
            y = surf[x]
            P(x, y - 1, GRASS[1]); P(x, y - 2, GRASS[2]); P(x, y - 3, cols[i % 4])
    elif kind in ("shrooms", "glowshrooms"):
        for i in range(6 if kind == "shrooms" else 9):
            x = pick(free, seed, 4, i)
            if x is None:
                return
            y = surf[x]
            cap = (GLOW_P if i % 2 else GLOW_T) if kind == "glowshrooms" else [(120, 60, 50), (170, 90, 70), (220, 160, 130)]
            hh = 2 + int(h(seed, i, 4) * 3)
            for s in range(hh):
                P(x, y - 1 - s, (200, 190, 170))
            P(x - 1, y - 1 - hh, cap[1]); P(x, y - 1 - hh, cap[2]); P(x + 1, y - 1 - hh, cap[1])
            P(x - 1, y - hh, OUT); P(x + 1, y - hh, OUT)
            P(x, y - 2 - hh, cap[0])
    elif kind == "sprouts":
        for i in range(7):
            x = pick(free, seed, 5, i)
            if x is None:
                return
            y = surf[x]
            P(x, y - 1, SOIL[3]); P(x, y - 2, GRASS[2]); P(x - 1, y - 3, GRASS[3]); P(x + 1, y - 3, GRASS[2])
    elif kind in ("glowbugs", "spores", "stardust", "bubbles"):
        cols = {"glowbugs": GLOW_T, "spores": GLOW_P, "stardust": CRYST, "bubbles": WATER}[kind]
        for i in range(12):
            x = int(16 + h(seed, i, 6) * (CW - 32))
            y = int(NY + h(seed, i, 7) * 90)
            if not hollow[y, x] or wm[y, x]:
                continue
            P(x, y, cols[-1])
            if kind == "bubbles":
                P(x + 1, y, cols[-2]); P(x, y - 1, cols[-2])
    elif kind == "shells":
        for i in range(6):
            x = pick(free, seed, 8, i)
            if x is None:
                return
            y = surf[x]
            P(x, y - 1, SHELL[1]); P(x + 1, y - 1, SHELL[2]); P(x + 2, y - 1, SHELL[1]); P(x + 1, y - 2, SHELL[2])
            P(x - 1, y - 1, OUT); P(x + 3, y - 1, OUT)
    elif kind == "kelp":
        for i in range(6):
            x = pick(free, seed, 9, i)
            if x is None:
                return
            y = surf[x]
            hh = 5 + int(h(seed, i, 9) * 8)
            xx = float(x)
            for s in range(hh):
                xx += (h(seed, i, s) - .5) * 1.1
                P(xx, y - 1 - s, (40, 110, 80) if s % 3 else (70, 150, 100))
    elif kind == "puddle":
        x = pick(free, seed, 10, 0)
        if x is None:
            return
        w = 10 + int(h(seed, 1) * 8)
        for j in range(w):
            xx = x - w // 2 + j
            if xx in surf and not wm[surf[xx] - 1, xx]:
                y = surf[xx]
                P(xx, y, WATER[1] if j % 4 else WATER[3])
                if 1 < j < w - 2:
                    P(xx, y + 1, WATER[0])
    elif kind == "bones":
        for i in range(3):
            x = pick(free, seed, 11, i)
            if x is None:
                return
            y = surf[x]
            for j in range(5):
                P(x + j, y - 1, BONEC[1 + (j % 4 == 0)])
            P(x, y - 2, BONEC[2]); P(x + 4, y - 2, BONEC[2])
            P(x - 1, y - 1, OUT); P(x + 5, y - 1, OUT)
    elif kind == "coins":
        for x in free:
            if h(seed, x) > .5:
                y = surf[x]
                P(x, y - 1, GOLDP[2 + (x % 3 == 0)])
                if h(seed, x, 1) > .7:
                    P(x, y - 2, GOLDP[3]); P(x + 1, y - 2, GOLDP[4])
    elif kind == "embers":
        for i in range(10):
            x = pick(free, seed, 12, i)
            if x is None:
                return
            y = surf[x] - 2 - int(h(seed, i, 12) * 14)
            P(x, y, EMBER[i % 3])
    elif kind == "tiles":
        for x in surf:
            y = surf[x]
            if x % 8 == 0:
                for s in range(4):
                    P(x, y + s, MARBLE[1])
            P(x, y, MARBLE[4] if x % 8 else MARBLE[2])
    elif kind == "cobbles":
        for x in surf:
            y = surf[x]
            if (x + (y % 2) * 3) % 6 == 0:
                P(x, y, STONE[1]); P(x, y + 1, STONE[1])
            else:
                P(x, y, STONE[4] if x % 6 < 3 else STONE[3])
    elif kind in ("candles", "lanterns"):
        for i in range(3 if kind == "candles" else 2):
            x = pick(free, seed, 13, i)
            if x is None:
                return
            y = surf[x]
            if kind == "candles":
                for s in range(3):
                    P(x, y - 1 - s, (230, 220, 200))
                P(x, y - 4, EMBER[2]); P(x, y - 5, EMBER[1])
                P(x - 1, y - 1, OUT); P(x + 1, y - 1, OUT)
            else:
                for s in range(8):
                    P(x, y - 1 - s, (40, 34, 44))
                P(x - 1, y - 9, (40, 34, 44)); P(x, y - 9, (40, 34, 44)); P(x + 1, y - 9, (40, 34, 44))
                P(x - 1, y - 11, (60, 50, 50)); P(x + 1, y - 11, (60, 50, 50))
                P(x, y - 11, EMBER[2]); P(x, y - 10, EMBER[1]); P(x, y - 12, (60, 50, 50))
    elif kind == "gears":
        for i in range(3):
            x = pick(free, seed, 14, i)
            if x is None:
                return
            y = surf[x] - 3
            r = 2 + int(h(seed, i, 14) * 2)
            for yy in range(-r - 1, r + 2):
                for xx in range(-r - 1, r + 2):
                    dd = (xx * xx + yy * yy) ** .5
                    if dd <= r + .4 or (dd <= r + 1.3 and (xx + yy) % 2 == 0):
                        P(x + xx, y + yy + 3 - r, BRASS[1 + (yy < 0) + (dd < 1)])
    elif kind == "crystals":
        for i in range(5):
            x = pick(free, seed, 15, i)
            if x is None:
                return
            y = surf[x]
            hh = 3 + int(h(seed, i, 15) * 5)
            for s in range(hh):
                w = max(1, 2 - s * 2 // hh)
                for j in range(w):
                    P(x + j, y - 1 - s, CRYST[1 + j + (s > hh // 2)])
            P(x - 1, y - 1, OUT); P(x + 2, y - 1, OUT)


def add_nests(sheets):
    frames, anims = [], {}
    for wid, fn, _ in SW.WONDERS:
        anims["nest_" + wid] = ([len(frames)], 0)
        frames.append(niche(wid, fn(0)))
    sheets["wonder_nest"] = SW.grid_sheet(frames, CW, CH, anims, cols=7)
