"""Runde 49: Riesen-Geode (Sheet geode, 144x112 = 9x7 Blöcke) und ihre Kristalle (Sheet geode_kristall, 22x30, Boden unten).

`zu_<art>` drei Bilder: heile, angeknackste und fast offene Knolle. `auf_<art>`: aufgebrochen, mit Achat-Bändern,
Kristallrasen am Rand und dunkler Mitte (liegt hinter Krümeln und Kristallen). Kristalle: `<art>0..2` und `<art>_herz`.
Arten: citrin, tuerkis, amethyst, rosen. Licht oben links, Farbleitern, dunkler Rand, nichts Glattes.

Vorschau: python3 tools/sprites_geode49.py <bild.png>
"""
import math
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp

W, H = 144, 112
SCHALE = ramp("#1b1424", "#2b2234", "#3e3346", "#54475a", "#6d5f70", "#8b7c8a", "#aa9ca6")
ARTEN = {
    "citrin": ramp("#2a1218", "#5a2a1c", "#94501f", "#cf8429", "#f0b448", "#ffdc86", "#fff4cc"),
    "tuerkis": ramp("#0c1c2a", "#123c46", "#1d6a6c", "#36a196", "#66d0ba", "#a6f0da", "#e6fff6"),
    "amethyst": ramp("#1a0f30", "#36205e", "#5a3892", "#8558c4", "#ac84e6", "#d2b6fa", "#f4eaff"),
    "rosen": ramp("#260e20", "#54203e", "#8a3a60", "#c05c86", "#e58cac", "#fabdd0", "#fff0f4"),
}


def pick(r, v):
    return r[max(0, min(len(r) - 1, int(v)))]


def rand(a, seed):
    """Wellige Kontur 0,93..1 je Winkel"""
    return 0.965 + .02 * math.sin(a * 3 + seed) + .016 * math.sin(a * 7 + seed * 2.3) + .01 * math.sin(a * 13 + seed)


def dist(x, y, seed):
    dx, dy = (x + .5 - W / 2) / (W / 2 - 1), (y + .5 - H / 2) / (H / 2 - 1)
    a = math.atan2(dy, dx)
    return (abs(dx) ** 2.15 + abs(dy) ** 2.15) ** (1 / 2.15) / rand(a, seed), a


def buckel(x, y, seed, g=10):
    """Knollige Schale: nächster Punkt eines verwackelten Rasters, dazu Richtung zum Rand des Buckels"""
    cx, cy, best, sec, bx, by, bid = x // g, y // g, 1e9, 1e9, 0, 0, 0
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            px = (cx + i + .15 + .7 * hsh(cx + i, cy + j, seed)) * g
            py = (cy + j + .15 + .7 * hsh(cx + i, cy + j, seed + 9)) * g
            d = math.hypot(x - px, y - py)
            if d < best: sec, best, bx, by, bid = best, d, x - px, y - py, (cx + i) * 31 + cy + j
            elif d < sec: sec = d
    return best, sec - best, bx, by, bid


def schale(b, seed, innen=0.0):
    for y in range(H):
        for x in range(W):
            d, a = dist(x, y, seed)
            if d > 1 or d < innen: continue
            n, kante, bx, by, bid = buckel(x, y, seed, 17)
            _, k2, cx, cy, _ = buckel(x + 40, y + 40, seed + 31, 7)
            dx, dy = (x - W / 2) / (W / 2), (y - H / 2) / (H / 2)
            v = 2.2 - 2.3 * (dx * .5 + dy * .8) + 1.3 * math.sqrt(max(0, 1 - min(1, d * d)))
            v += -(bx * .5 + by * .8) / 7.5 - (cx * .5 + cy * .8) / 9 + (hsh(bid, 3, seed) - .5) * .8
            if kante < 1.2 and hsh(bid, 8, seed) > .3: v -= 1.1
            elif k2 < .8 and hsh(x // 3, y // 3, seed) > .5: v -= .8
            if hsh(x, y, seed + 2) > .9: v += .8
            elif hsh(x, y, seed + 3) > .9: v -= .8
            if d > .95 and dy > .2: v += .4
            b.px(x, y, pick(SCHALE, v))


def riss(b, r, x, y, a, n, seed, breit):
    """Klaffender Riss: innen leuchtende Kristallfarbe, oben dunkle, unten helle Bruchkante"""
    pts, a0 = [], a
    for k in range(n):
        a += (hsh(k // 2, 1, seed) - .5) * 1.5 - (a - a0) * .3
        x += math.cos(a) * 1.25; y += math.sin(a) * 1.25
        pts.append((x, y, breit * math.sin(math.pi * min(1, (k + 2) / (n + 2)))))
    for x, y, w in pts:
        for j in range(-int(w) - 1, int(w) + 2):
            if b.has(int(x), int(y) + j):
                b.px(int(x), int(y) + j, SCHALE[0] if j < 0 else SCHALE[1])
        if b.has(int(x), int(y) + int(w) + 2): b.px(int(x), int(y) + int(w) + 2, SCHALE[5])
    for k, (x, y, w) in enumerate(pts):
        for j in range(-int(w), int(w) + 1):
            if b.has(int(x), int(y) + j):
                b.px(int(x), int(y) + j, pick(r, 4.6 - abs(j) * 1.1 + (hsh(k, j, seed) - .5) * 2.2))
    return pts


def spitze(b, r, bx, by, a, L, w, seed):
    """Ein Kristall: sechseckige Säule mit Spitze, heller Grat, dunkle rechte Seite, dunkler Rand"""
    ux, uy = math.cos(a), math.sin(a)
    vx, vy = -uy, ux
    hell = -(vx * .5 + vy * .8)  # zeigt die v-Seite nach oben links?
    R = int(L + w + 2)
    ton = (hsh(seed, 4, 5) - .5) * 1.2
    for y in range(int(by) - R, int(by) + R + 1):
        for x in range(int(bx) - R, int(bx) + R + 1):
            px, py = x + .5 - bx, y + .5 - by
            u, v = px * ux + py * uy, px * vx + py * vy
            if u < -2 or u > L + .8: continue
            ww = w if u < L * .62 else w * max(0, 1 - (u - L * .62) / (L * .38))
            if abs(v) > ww + .9: continue
            if abs(v) > ww - .05 or u > L: b.px(x, y, r[0]); continue
            t = v / max(.5, ww) * (1 if hell > 0 else -1)
            i = 4.4 if t > .35 else 3.4 if t > -.3 else 2.2
            if u > L * .62: i += .8
            if u < L * .2: i -= 1
            b.px(x, y, pick(r, i + ton))
    # Glanz auf dem Grat
    if w > 2:
        s = 1 if hell > 0 else -1
        for k in range(2, max(3, int(L * .4))):
            x, y = bx + ux * (L * .28 + k) + vx * w * .45 * s, by + uy * (L * .28 + k) + vy * w * .45 * s
            if b.has(int(x), int(y)): b.px(int(x), int(y), r[6] if k % 4 else r[5])


def zu(art, stufe, seed):
    b = Bild(W, H)
    r = ARTEN[art]
    schale(b, seed)
    # kleine Kristalle, die schon aus der Schale schauen
    for k, (x, y, a) in enumerate(((32, 34, -2.2), (106, 30, -1.0), (118, 72, .5), (50, 90, 2.0), (22, 66, 2.9))):
        for j in range(3):
            spitze(b, r, x + (j - 1) * 4, y + (hsh(k, j, 3) - .5) * 4, a + (j - 1) * .5, 7 + 3 * hsh(k, j, 7), 2.1, seed + k * 7 + j)
    n = (16, 34, 52)[stufe]
    w = (.9, 1.8, 3.1)[stufe]
    m = riss(b, r, 66, 30, 1.1, n, seed, w)
    riss(b, r, 84, 50, .1, int(n * .7), seed + 3, w * .8)
    if stufe:
        x, y, _ = m[len(m) // 2]
        riss(b, r, x, y, 2.7, int(n * .8), seed + 5, w * .8)
        riss(b, r, 96, 80, -2.3, int(n * .6), seed + 11, w * .7)
    if stufe > 1:
        riss(b, r, 40, 52, -.9, 30, seed + 21, 1.8)
        riss(b, r, 78, 92, -1.2, 26, seed + 25, 1.6)
    b.umriss()
    return b.im


def auf(art, seed):
    b = Bild(W, H)
    r = ARTEN[art]
    # dunkle Mitte: Farbe läuft in groben Punkten aus
    for y in range(H):
        for x in range(W):
            d, a = dist(x, y, seed)
            if d > .96: continue
            v = (d - .42) / .5 * 1.5
            b.px(x, y, (12, 8, 20, 255) if v + (hsh(x // 2, y // 2, seed) - .5) * .9 < .55 else pick(r, v * .75 + (hsh(x, y, seed + 1) - .5) * .5))
    # zwei Reihen Kristallrasen, hinten dunkler und länger
    # (gedämpft, damit die sechs Kristalle davor herausstechen)
    hinten = [r[0], r[0], r[0], r[1], r[1], r[2], r[3]]
    vorn = [r[0], r[0], r[1], r[2], r[3], r[4], r[4]]
    for reihe, (rr, cnt, L, w, pal) in enumerate(((.86, 40, 21, 3.4, hinten), (.90, 52, 13, 3.0, vorn))):
        order = sorted(range(cnt), key=lambda k: hsh(k, reihe, seed + 6))
        for k in order:
            a = (k + .5 * hsh(k, reihe, seed)) / cnt * math.tau
            q = rand(a, seed) * rr
            c, s = math.cos(a), math.sin(a)
            f = (abs(c) ** 2.15 + abs(s) ** 2.15) ** (-1 / 2.15)
            x, y = W / 2 + c * f * q * (W / 2 - 1), H / 2 + s * f * q * (H / 2 - 1)
            zur = math.atan2((H / 2 - y) * 1.15, (W / 2 - x)) + (hsh(k, reihe + 4, seed) - .5) * .8
            spitze(b, pal, x, y, zur, L * (.6 + .75 * hsh(k, reihe + 2, seed)), w * (.7 + .6 * hsh(k, reihe + 3, seed)), seed + k * 3 + reihe)
    # Achat-Bänder und Schale darüber (vorn am Bruchrand)
    band = [r[1], r[4], r[3], r[5], r[2], r[4], r[1]]
    for y in range(H):
        for x in range(W):
            d, a = dist(x, y, seed)
            wob = .008 * math.sin(a * 17 + seed)
            t = (d + wob - .885) / .062
            if 0 <= t < 1:
                c = band[int(t * len(band))]
                b.px(x, y, c if hsh(x, y, seed + 8) > .08 else r[2])
    schale(b, seed, .945)
    for y in range(H):
        for x in range(W):
            d, a = dist(x, y, seed)
            if .938 <= d < .952: b.px(x, y, SCHALE[0] if math.sin(a) < .2 else SCHALE[5])
    b.umriss()
    return b.im


def kristall(art, form):
    """Pflückbarer Kristall: Gruppe aus drei Säulen auf einem Steinbrocken; herz = großer mit warmem Kern"""
    b = Bild(22, 30)
    r = ARTEN[art]
    if form == 3:
        spitze(b, r, 6, 25, -math.pi / 2 - .42, 13, 2.6, 3)
        spitze(b, r, 16.5, 25, -math.pi / 2 + .4, 12, 2.5, 5)
        spitze(b, r, 11, 26, -math.pi / 2, 23.5, 5.2, 7)
        # Herz im Inneren
        for j, z in enumerate((".#.#.", "#####", "#####", ".###.", "..#..")):
            for i, ch in enumerate(z):
                if ch == "#": b.px(9 + i, 13 + j, r[6] if j < 2 and i < 3 else r[5])
        for x, y in ((8, 14), (14, 14), (8, 13), (14, 13), (10, 12), (12, 12), (11, 13), (9, 16), (13, 16), (10, 17), (12, 17), (11, 18)):
            b.px(x, y, r[1])
    else:
        f = [((7, -.35, 11, 2.3), (15, .38, 9, 2.2), (11, .02, 18, 3.6)), ((15, .3, 14, 2.6), (6, -.5, 8, 2.0), (10, -.12, 16, 3.3)), ((6, -.25, 13, 2.5), (16, .5, 8, 2.1), (12, .12, 17, 3.2))][form]
        for k, (x, a, L, w) in enumerate(f): spitze(b, r, x, 25.5, -math.pi / 2 + a, L, w, form * 7 + k)
    b.blob(7, 27, 5, 2.4, SCHALE, e=2.5, spec=False)
    b.blob(15, 27.2, 5, 2.2, SCHALE, e=2.5, spec=False)
    b.umriss()
    return b.im


def streifen(bilder):
    w, h = bilder[0].size
    im = Image.new("RGBA", (w * len(bilder), h), (0, 0, 0, 0))
    for i, q in enumerate(bilder): im.paste(q, (i * w, 0))
    return im


def add_geode49(sheets):
    bilder, an, kr, ka = [], {}, [], {}
    for n, art in enumerate(ARTEN):
        s = 11 + n * 17
        an[f"zu_{art}"] = {"frames": [len(bilder) + k for k in range(3)], "fps": 0}
        bilder += [zu(art, k, s) for k in range(3)]
        an[f"auf_{art}"] = {"frames": [len(bilder)], "fps": 0}
        bilder.append(auf(art, s))
        for k in range(4):
            ka[f"{art}_herz" if k == 3 else f"{art}{k}"] = {"frames": [len(kr)], "fps": 0}
            kr.append(kristall(art, k))
    sheets["geode"] = (streifen(bilder), W, H, an)
    sheets["geode_kristall"] = (streifen(kr), 22, 30, ka)


if __name__ == "__main__":
    s = {}
    add_geode49(s)
    g, k = s["geode"][0], s["geode_kristall"][0]
    im = Image.new("RGBA", (8 * W + 60, 4 * H + 40 + 130), (44, 34, 58, 255))
    im = Image.new("RGBA", (4 * W * 3 + 50, 2 * H * 3 + 150), (44, 34, 58, 255))
    for j, a in enumerate((0, 2)):
        for i, f in enumerate((0, 1, 2, 3)):
            q = g.crop(((a * 4 + f) * W, 0, (a * 4 + f + 1) * W, H)).resize((W * 3, H * 3), Image.NEAREST)
            im.alpha_composite(q, (10 + i * (W * 3 + 10), 10 + j * (H * 3 + 10)))
    im.alpha_composite(k.resize((k.width * 4, k.height * 4), Image.NEAREST), (10, 2 * H * 3 + 28))
    im.save(sys.argv[1])
