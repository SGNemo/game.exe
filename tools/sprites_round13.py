"""Runde 10 (Grafik "Tiefer, weiter, lebendiger").

- Kern-Schichten ab 200 m bekommen eigenes Gestein: Block-Animationen `deep_<schicht>` (je 4 Varianten, fps 0)
  im Sheet `block` für Glutmantel, Sternenader, Leere, Urfeuer, Weltenherz und Jenseits.
- Vier neue Endgame-Höhlen (biome_bg/biome_mid + Deko): Sternenader (250 m), Urfeuer (350 m), Weltenherz (400 m),
  Jenseits (500 m). Dazu mehr Deko für Glutmantel und Leere.
- Neue Seitenhöhle "Uhrwerkhalle" (Gestein obsidian): Zahnräder, Pendel, Dampfrohre, Messinglampen.
- Tiere je Oberwelt-Biom: Sheet `surface_animal` (24x22), je Tier `<name>_walk` (4) und `<name>_idle` (4).
- Späte Oberwelt-Stufen: Sheet `surface_late` (96x80) mit `castle` (Burg) und `observatory` (Sternwarte),
  Sheet `sky_zeppelin` (64x32) mit `zeppelin`.
Dateinamen und Maße stehen in assets/README.md (Abschnitt Runde 10).

Wird von make_sprites.main() nach der Oberwelt aufgerufen: add_round13(sheets).
"""
import math
import random

from PIL import Image

import make_sprites as M
from make_sprites import rgba, strip, rect
from sprites_round1 import blank, outline, append
from sprites_round7 import sheet
from sprites_round2 import mix
from sprites_round4 import mid_blank, col_shape, MW, MH
from sprites_round9 import C, px, blend, star4, OUT
from sprites_round10 import gear
from sprites_round11 import glow_dot, flame

TAU = math.tau

NEW_COLORS = {
    # Messing (Uhrwerkhalle, Burg-Beschläge)
    "brass_hi": "#ffe2a0", "brass": "#d8a24a", "brass_lo": "#8a5a2a", "brass_dk": "#4a2c1e",
    # Sternenader: Nachtblau mit Gold
    "star_bk": "#0c0a22", "star_dk": "#1a1840", "star_lo": "#2e2c6a", "star": "#5a58b0", "star_hi": "#ffe27a",
    # Urfeuer: tiefrot, weißgelbe Flammen
    "fire_bk": "#1a0408", "fire_dk": "#4a0a14", "fire_lo": "#9a1a22", "fire": "#ff4a3a", "fire_hi": "#ffe0a0",
    # Weltenherz: Magenta, pulsierende Adern
    "heart_bk": "#1c0618", "heart_dk": "#4a1240", "heart_lo": "#8a2a6e", "heart": "#ff6ab4", "heart_hi": "#ffd0ec",
    # Jenseits: Eis-Cyan, Glas, Prisma
    "beyond_bk": "#08141e", "beyond_dk": "#14324a", "beyond_lo": "#2a6a8a", "beyond": "#6ad8ff", "beyond_hi": "#e8fbff",
}
for _k, _v in NEW_COLORS.items():
    M.PALETTE.setdefault(_k, _v)

RAINBOW = ["#ff6a8a", "#ffb35a", "#ffe86a", "#7ff09a", "#6ad8ff", "#a88aff"]


def wput(img, x, y, c):
    """Pixel mit Umbruch (kachelbar), Farbe als Name, Hex oder Tupel."""
    img.putpixel((x % img.width, y % img.height), C(c) if isinstance(c, str) else c)


def shade(c, a):
    return C(c, a)


def disc(img, cx, cy, r, c, a=255):
    """Wie sprites_round1.disc, nimmt aber auch Hex-Farben."""
    col = C(c, a)
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            if (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r and 0 <= x < img.width and 0 <= y < img.height:
                img.putpixel((x, y), col)


def _line(img, x0, y0, x1, y1, c, a=255):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1):
        px(img, round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c, a)


def _walk(img, rng, x, y, n, c, wrap=True, turn=1.0):
    ang = rng.random() * TAU
    pts = []
    for _ in range(n):
        if wrap:
            wput(img, round(x), round(y), c)
        else:
            px(img, round(x), round(y), c)
        pts.append((round(x), round(y)))
        ang += (rng.random() - .5) * turn
        x += math.cos(ang); y += math.sin(ang)
    return pts


# =========================================================== Kern-Gestein je Schicht (Block-Varianten)
# (Grund, Fleck, Kante hell, Kante dunkel)
DEEP = {
    "kern": ("#4a1424", "#3a0e1c", "#6e2232", "#24080f"),
    "stern": ("#1c1a44", "#15143a", "#2e2c66", "#0c0a22"),
    "leere": ("#1a0d3a", "#130a2c", "#2c1a5a", "#0b0618"),
    "urfeuer": ("#4a0a14", "#38070f", "#701822", "#1a0408"),
    "herz": ("#4a1240", "#3a0c32", "#6e2058", "#1c0618"),
    "jenseits": ("#14324a", "#0f283c", "#24506e", "#08141e"),
}
DEEP_IDS = list(DEEP)


def deep_block(kind, v):
    base, spot, hi, dk = DEEP[kind]
    rng = random.Random(7000 + DEEP_IDS.index(kind) * 31 + v)
    img = Image.new("RGBA", (16, 16), C(base))
    for _ in range(26):   # körnige Flecken
        x, y = rng.randrange(16), rng.randrange(16)
        px(img, x, y, spot)
        if rng.random() < .4:
            px(img, x + 1, y, spot)
    for i in range(16):   # Kante: oben/links hell, unten/rechts dunkel
        px(img, i, 0, hi); px(img, 0, i, hi); px(img, i, 15, dk); px(img, 15, i, dk)
    if kind == "kern":       # glühende Risse
        _walk(img, rng, rng.randint(3, 12), rng.randint(3, 12), 9 + v * 2, "core", wrap=False)
        for _ in range(2):
            px(img, rng.randint(2, 13), rng.randint(2, 13), "core_hi")
    elif kind == "stern":    # goldene Sternpunkte, eine feine Ader
        for p in _walk(img, rng, 1, rng.randint(2, 13), 15, "#3c3a80", wrap=False, turn=.7)[::3]:
            px(img, *p, "star_hi", 180)
        for _ in range(2 + v % 2):
            x, y = rng.randint(3, 12), rng.randint(3, 12)
            px(img, x, y, "star_hi")
        if v % 2 == 0:
            star4(img, rng.randint(4, 11), rng.randint(4, 11), 1, C("star_hi"), "white")
    elif kind == "leere":    # fast schwarz, winzige Sterne, ein Wirbel
        for _ in range(4):
            px(img, rng.randint(2, 13), rng.randint(2, 13), rng.choice(["void_hi", "white", "#8a7ad8"]), 200)
        if v >= 2:
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for k in range(14):
                a = k * .7; r = k * .35
                px(img, round(cx + math.cos(a) * r), round(cy + math.sin(a) * r), "void_lo")
    elif kind == "urfeuer":  # Flammen-Risse, Glut
        for _ in range(2):
            x = rng.randint(3, 12)
            for y in range(13, 13 - rng.randint(4, 8), -1):
                px(img, x, y, "fire")
                x += rng.choice([-1, 0, 0, 1])
            px(img, x, y, "fire_hi")
        for _ in range(3):
            px(img, rng.randint(2, 13), rng.randint(2, 13), "torch_hi" if rng.random() < .5 else "fire_lo")
    elif kind == "herz":     # rosa Adern, die sich verzweigen
        for k in range(2):
            pts = _walk(img, rng, rng.randint(2, 13), rng.randint(2, 13), 12 - k * 4, "heart_lo", wrap=False, turn=.8)
            for (x, y) in pts[::3]:
                px(img, x, y, "heart")
        px(img, *pts[len(pts) // 2], "heart_hi")
        if v % 2:
            px(img, rng.randint(3, 12), rng.randint(3, 12), "heart_hi")
    elif kind == "jenseits":  # Glas: helle Diagonalen, Prisma-Funken
        o = rng.randint(-3, 3)
        for i in range(3, 13):
            px(img, i, i + o, "beyond_lo")
            if i % 3 == 0:
                px(img, i + 1, i + o, "beyond")
        px(img, rng.randint(3, 12), rng.randint(3, 12), "beyond_hi")
        px(img, rng.randint(3, 12), rng.randint(3, 12), RAINBOW[v % 6], 220)
    return img


def add_deep_blocks(sheets):
    fr, rel = [], {}
    for k in DEEP_IDS:
        rel["deep_" + k] = (list(range(len(fr), len(fr) + 4)), 0)
        fr += [deep_block(k, v) for v in range(4)]
    append(sheets, "block", fr, rel)


# =========================================================== Endgame-Höhlen: Rückwände (64x64)
def bg_noise(base, dot, seed, thr=1.05):
    rng = random.Random(seed)
    img = Image.new("RGBA", (64, 64), mix(base, "deep", .2) if not base.startswith("#") else C(base))
    ph = [rng.random() * TAU for _ in range(3)]
    for y in range(64):
        for x in range(64):
            w = math.sin(x / 64 * TAU * 2 + ph[0] + math.sin(y / 64 * TAU * 2 + ph[1])) + math.sin((x + y) / 64 * TAU * 3 + ph[2]) * .5
            if w > thr and (x + y) % 2 == 0:
                img.putpixel((x, y), C(dot))
    return img, rng


def bg_stern(v):
    img, rng = bg_noise("#100e2a", "#181640", 2100 + v)
    for k in range(3):   # goldene Adern wie Sternbilder
        x, y = rng.randrange(64), rng.randrange(64)
        ang = rng.random() * TAU
        for i in range(26):
            wput(img, round(x), round(y), "#2a2860" if i % 5 else "#8a7a40")
            ang += (rng.random() - .5) * .4
            x += math.cos(ang); y += math.sin(ang)
    for i in range(18 + v * 4):
        wput(img, rng.randrange(64), rng.randrange(64), "#c8b060" if i % 3 else "#e8e0ff")
    return img


def bg_urfeuer(v):
    img, rng = bg_noise("#1e0508", "#2e080e", 2200 + v, .9)
    for i in range(5 + v):
        x = rng.randrange(64)
        y = rng.randrange(64)
        for k in range(rng.randrange(8, 18)):
            wput(img, x, y - k, "#6a1018" if k % 3 else "#a8302a")
            x += rng.choice([-1, 0, 0, 1])
    for i in range(14):
        wput(img, rng.randrange(64), rng.randrange(64), "#d0703a")
    return img


def bg_herz(v):
    img, rng = bg_noise("#1e0820", "#2c0e2e", 2300 + v)
    for k in range(4 + v):   # Adern
        x, y = rng.randrange(64), rng.randrange(64)
        ang = rng.random() * TAU
        for i in range(34):
            wput(img, round(x), round(y), "#5a1a4a")
            if i % 7 == 3:
                wput(img, round(x) + 1, round(y), "#8a2a6e")
            ang += (rng.random() - .5) * .8
            x += math.cos(ang); y += math.sin(ang)
    for i in range(10):
        wput(img, rng.randrange(64), rng.randrange(64), "#c85a9a")
    return img


def bg_jenseits(v):
    img, rng = bg_noise("#0a1824", "#10263a", 2400 + v, .95)
    for k in range(6):   # Glaskanten
        x, y = rng.randrange(64), rng.randrange(64)
        for i in range(rng.randrange(8, 20)):
            wput(img, x + i, y + i // 2, "#1e4a66")
    for i in range(16 + v * 4):
        wput(img, rng.randrange(64), rng.randrange(64), RAINBOW[i % 6] if i % 4 == 0 else "#9ad8f0")
    return img


def bg_uhr(v):
    img, rng = bg_noise("#1a1424", "#241a30", 2500 + v, 1.1)
    for k in range(3 + v):   # eingelassene Zahnrad-Abdrücke
        cx, cy, R = rng.randrange(64), rng.randrange(64), rng.randint(5, 9)
        for a in range(48):
            t = a / 48 * TAU
            r = R + (1 if math.cos(t * 8) > .3 else 0)
            wput(img, round(cx + math.cos(t) * r), round(cy + math.sin(t) * r), "#3a2c3a")
        wput(img, cx, cy, "#5a4030")
    for i in range(8):   # Nieten
        wput(img, rng.randrange(64), rng.randrange(64), "#6a4a30")
    return img


# =========================================================== Endgame-Höhlen: Mittel-Ebene (256x192)
def mid_stern(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(8):   # dunkle Säulen mit Goldadern
        x = rng.randrange(MW); ln = rng.randrange(40, 130); w0 = rng.randrange(3, 7)
        col_shape(img, x, MH - ln, MH, lambda t: w0, shade("star_dk", 215), shade("star_bk", 235), shade("star_lo", 200))
        for y in range(MH - ln + 4, MH, 7):
            wput(img, x + rng.randint(-w0 + 1, w0 - 1), y, shade("star_hi", 170))
    for i in range(6):   # hängende Spitzen
        x = rng.randrange(MW); ln = rng.randrange(14, 50); w0 = rng.randrange(2, 5)
        col_shape(img, x, 0, ln, lambda t: round(w0 * (1 - t)), shade("star_lo", 200), shade("star_dk", 220), shade("star", 170))
    for i in range(5):   # Sternbilder: Punkte mit feinen Linien
        pts = [(rng.randrange(MW), rng.randrange(20, MH - 60)) for _ in range(rng.randint(3, 5))]
        for (a, b) in zip(pts, pts[1:]):
            n = max(abs(b[0] - a[0]), abs(b[1] - a[1]), 1)
            if n > 60:
                continue
            for k in range(0, n, 2):
                wput(img, round(a[0] + (b[0] - a[0]) * k / n), round(a[1] + (b[1] - a[1]) * k / n), shade("star_hi", 60))
        for (x, y) in pts:
            for (dx, dy) in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                wput(img, x + dx, y + dy, shade("star_hi" if (dx, dy) == (0, 0) else "gold", 200 if (dx, dy) == (0, 0) else 90))
    return img


def mid_urfeuer(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(7):   # Flammen-Säulen (Fels mit glühendem Kern)
        x = rng.randrange(MW); ln = rng.randrange(50, 140); w0 = rng.randrange(4, 8)
        col_shape(img, x, MH - ln, MH, lambda t: round(w0 * (.5 + t * .6)), shade("fire_dk", 220), shade("fire_bk", 240), shade("fire_lo", 200))
        for y in range(MH - ln + 3, MH, 3):
            wput(img, x + round(math.sin(y * .3) * 1.5), y, shade("fire", 150))
    for i in range(70):   # aufsteigende Funken
        x, y = rng.randrange(MW), rng.randrange(MH)
        wput(img, x, y, shade("fire_hi" if i % 3 else "torch", 160))
    return img


def mid_herz(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(9):   # dicke Adern von der Decke
        x = rng.randrange(MW); y = 0
        ang = math.pi / 2 + (rng.random() - .5)
        w = rng.randint(2, 4)
        for k in range(rng.randrange(60, 160)):
            for dx in range(-w // 2, w // 2 + 1):
                wput(img, round(x) + dx, round(y), shade("heart_dk", 220))
            wput(img, round(x) - w // 2, round(y), shade("heart_lo", 200))
            if k % 11 == 5:
                wput(img, round(x), round(y), shade("heart", 210))
            ang += (rng.random() - .5) * .25
            ang = min(max(ang, .5), math.pi - .5)
            x += math.cos(ang); y += math.sin(ang)
    for i in range(5):   # Kammern (rundliche Wülste am Boden)
        cx, r = rng.randrange(MW), rng.randint(14, 28)
        for y in range(r):
            hw = round(math.sqrt(max(0, r * r - (r - y) ** 2)))
            for x in range(-hw, hw + 1):
                wput(img, cx + x, MH - y, shade("heart_dk" if abs(x) < hw else "heart_lo", 220))
    return img


def mid_jenseits(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(10):   # schwebende Glas-Splitter (Rauten)
        cx, cy = rng.randrange(MW), rng.randrange(20, MH - 20)
        h = rng.randint(8, 22); w = rng.randint(3, 7)
        for y in range(-h, h + 1):
            ww = round(w * (1 - abs(y) / h))
            for x in range(-ww, ww + 1):
                c = "beyond_lo" if x < 0 else "beyond_dk"
                if x == -ww:
                    c = "beyond"
                wput(img, cx + x, cy + y, shade(c, 200))
        wput(img, cx - 1, cy - h // 2, shade("beyond_hi", 230))
    for i in range(4):   # Ringe aus Licht
        cx, cy, R = rng.randrange(MW), rng.randrange(30, MH - 30), rng.randint(10, 20)
        for a in range(90):
            t = a / 90 * TAU
            wput(img, round(cx + math.cos(t) * R), round(cy + math.sin(t) * R * .4), shade(RAINBOW[a * 6 // 90], 90))
    return img


def mid_uhr(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(7):   # große Zahnräder als Silhouette
        cx, cy, R = rng.randrange(MW), rng.randrange(40, MH), rng.randint(14, 30)
        teeth = rng.randint(9, 14)
        for y in range(-R - 2, R + 3):
            for x in range(-R - 2, R + 3):
                r = math.hypot(x, y)
                a = math.atan2(y, x)
                inside = r <= R or (r <= R + 2 and math.cos(a * teeth) > .3)
                if inside and r > R * .3 and not (R * .45 < r < R * .75 and math.cos(a * 5) > .5):
                    c = "brass_dk" if x + y > 0 else "brass_lo"
                    wput(img, cx + x, cy + y, shade(c, 210))
    for i in range(5):   # Rohre
        y = rng.randrange(20, MH - 20)
        x0 = rng.randrange(MW); ln = rng.randrange(40, 110)
        for x in range(x0, x0 + ln):
            wput(img, x, y, shade("brass_lo", 200)); wput(img, x, y + 1, shade("brass_dk", 220)); wput(img, x, y - 1, shade("brass", 120))
            if (x - x0) % 24 == 0:
                for dy in (-2, -1, 0, 1, 2):
                    wput(img, x, y + dy, shade("brass", 200))
    return img


# =========================================================== Endgame-Deko (16x16)
def d_star_geode(v):
    img = blank(16, 16)
    disc(img, 8, 11, 6.2, "star_lo")
    rect(img, 1, 14, 15, 15, C("star_lo"))
    disc(img, 8, 11, 4.4, "star_bk")
    disc(img, 6.5, 9, 1.6, "star_lo")
    for k in range(6):   # goldene Kristalle innen
        a = k / 6 * TAU + v
        x, y = 8 + math.cos(a) * 3, 11 + math.sin(a) * 3
        px(img, round(x), round(y), "star_hi"); px(img, round(8 + math.cos(a) * 2), round(11 + math.sin(a) * 2), "gold")
    star4(img, 8, 11, 1, C("star_hi"), "white")
    for x in range(3, 13):
        px(img, x, 5 + round(abs(x - 8) ** 1.3 / 3), "star")
    outline(img)
    return img


def d_star_lantern(f):
    img = blank(16, 16)
    _line(img, 8, 0, 8, 4, "metal_lo")
    rect(img, 6, 5, 10, 5, C("brass_lo")); rect(img, 6, 11, 10, 11, C("brass_lo"))
    rect(img, 6, 6, 10, 10, C("star_dk"))
    s = [1, 2, 1, 0][f]
    star4(img, 8, 8, max(1, s), C("star_hi"), "white")
    outline(img)
    glow_dot(img, 8, 8, 7, "star_hi", 50 + 20 * s)
    return img


def d_ember_flower(f):
    img = blank(16, 16)
    _line(img, 8, 15, 8, 9, "fire_lo")
    px(img, 7, 12, "fire_lo"); px(img, 6, 11, "fire_lo"); px(img, 9, 13, "fire_lo"); px(img, 10, 12, "fire_lo")
    o = [0, 1, 0, -1][f]
    for (dx, dy) in ((-2, 0), (2, 0), (0, -2), (-1, -1), (1, -1), (-1, 1), (1, 1)):
        px(img, 8 + dx, 7 + dy + (o if dy < 0 else 0), "fire")
    px(img, 8, 7, "fire_hi")
    outline(img)
    if f % 2:
        px(img, 8 + o, 2, "torch_hi", 200)
    glow_dot(img, 8, 7, 6, "fire", 60)
    return img


def d_fire_pillar(f):
    img = blank(16, 16)
    rect(img, 5, 10, 10, 15, C("fire_dk")); rect(img, 5, 10, 5, 15, C("fire_lo"))
    rect(img, 4, 15, 11, 15, C("fire_bk"))
    flame(img, 7, 9, f, big=True)
    flame(img, 9, 9, f + 2)
    outline(img)
    return img


def d_heart_vein(f):
    img = blank(16, 16)
    pts = [(2, 14), (4, 12), (5, 10), (7, 9), (8, 7), (10, 6), (11, 4), (13, 2)]
    pulse = f
    for i, (x, y) in enumerate(pts):
        c = "heart_hi" if i == pulse * 2 else "heart" if i == pulse * 2 + 1 else "heart_lo"
        px(img, x, y, c); px(img, x - 1, y, c if c != "heart_lo" else "heart_dk"); px(img, x + 1, y, "heart_dk"); px(img, x, y + 1, "heart_dk")
    for (x, y) in ((4, 9), (3, 8), (10, 8), (11, 9), (12, 10)):
        px(img, x, y, "heart_lo")
    outline(img)
    glow_dot(img, *pts[min(7, pulse * 2)], 4, "heart", 70)
    return img


def d_heart_root(v):
    img = blank(16, 16)
    rng = random.Random(2600 + v)
    for k in range(3):
        x = 8 + rng.randint(-3, 3)
        for y in range(15, 6 + rng.randint(0, 4), -1):
            px(img, x, y, "heart_lo"); px(img, x + 1, y, "heart_dk")
            x += rng.choice([-1, 0, 0, 1])
        disc(img, x + .5, y - .5, 1.6, "heart")
        px(img, x, y - 1, "heart_hi")
    outline(img)
    return img


def d_heart_beat(f):
    """Pochendes Herz-Organ am Boden (Weltenherz)."""
    img = blank(16, 16)
    r = [4.2, 5.0, 4.6, 4.2][f]
    disc(img, 6, 10, r * .8, "heart_lo"); disc(img, 10, 10, r * .8, "heart_lo")
    for y in range(9, 16):
        hw = round((15 - y) * r / 6)
        rect(img, 8 - hw, y, 8 + hw, y, C("heart_lo"))
    disc(img, 6, 9, 1.4, "heart"); px(img, 5, 8, "heart_hi")
    outline(img)
    glow_dot(img, 8, 10, 7, "heart", 40 + 30 * (f == 1))
    return img


def d_prism(f):
    img = blank(16, 16)
    for y in range(4, 15):
        hw = (y - 3) // 2
        rect(img, 8 - hw, y, 8 + hw, y, C("beyond_dk"))
        px(img, 8 - hw, y, "beyond")
    px(img, 8, 4, "beyond_hi")
    for k in range(3):   # Regenbogen-Strahl läuft durch
        px(img, 8 + k, 9 + k, RAINBOW[(f + k) % 6])
    outline(img)
    for k in range(4):
        px(img, 12 + k, 12 + k // 2, RAINBOW[(f * 2 + k) % 6], 200)
    return img


def d_halo_ring(f):
    img = blank(16, 16)
    for a in range(40):
        t = a / 40 * TAU
        x, y = 8 + math.cos(t) * 6, 8 + math.sin(t) * 2.4 - 1
        px(img, round(x), round(y + [0, -1, 0, 1][f] * .5), RAINBOW[(a // 7 + f) % 6], 230 if math.sin(t) > 0 else 150)
    star4(img, 8, 7 + [0, -1, 0, 1][f], 1, C("beyond_hi"), "white")
    return img


def d_void_jelly(f):
    img = blank(16, 16)
    bob = [0, -1, -1, 0][f]
    for y in range(4, 10):
        hw = round(math.sqrt(max(0, 16 - (y - 8) ** 2)) * 1.2) if y < 8 else 4
        rect(img, 8 - hw, y + bob, 8 + hw, y + bob, C("void_lo"))
    rect(img, 5, 6 + bob, 6, 6 + bob, C("void_hi"))
    outline(img)
    for k, x in enumerate((5, 7, 9, 11)):
        for y in range(10, 14 + (k + f) % 2):
            px(img, x + ((y + f) % 2 if k % 2 else 0), y + bob, "void", 200)
    glow_dot(img, 8, 7 + bob, 6, "void_hi", 50)
    return img


def d_void_arch():
    img = blank(16, 16)
    for x in range(2, 15):
        dx = x - 8
        top = 3 + round(dx * dx / 8)
        for y in range(top, top + 2):
            px(img, x, y, "void_lo")
        px(img, x, top, "void")
    rect(img, 2, 6, 3, 15, C("void_lo")); rect(img, 13, 6, 14, 15, C("void_dk"))
    for (x, y) in ((6, 8), (9, 10), (8, 6), (10, 12)):
        px(img, x, y, "void_hi")
    outline(img)
    return img


def d_core_spire(f):
    img = blank(16, 16)
    for y in range(2, 16):
        hw = (y - 1) // 4
        rect(img, 8 - hw, y, 8 + hw, y, C("core_dk"))
        px(img, 8 - hw, y, "core_lo")
    for y in range(4, 15, 3):
        px(img, 8, y, "core" if (y // 3 + f) % 4 else "core_hi")
    outline(img)
    glow_dot(img, 8, 3, 3, "core", 60)
    return img


ENDGAME_DECO = {
    "star_geode": ([d_star_geode(v) for v in range(2)], 0),
    "star_lantern": ([d_star_lantern(f) for f in range(4)], 4),
    "ember_flower": ([d_ember_flower(f) for f in range(4)], 5),
    "fire_pillar": ([d_fire_pillar(f) for f in range(4)], 8),
    "heart_vein": ([d_heart_vein(f) for f in range(4)], 4),
    "heart_root": ([d_heart_root(v) for v in range(2)], 0),
    "heart_beat": ([d_heart_beat(f) for f in range(4)], 3),
    "prism": ([d_prism(f) for f in range(6)], 6),
    "halo_ring": ([d_halo_ring(f) for f in range(4)], 4),
    "void_jelly": ([d_void_jelly(f) for f in range(4)], 3),
    "void_arch": ([d_void_arch()], 1),
    "core_spire": ([d_core_spire(f) for f in range(4)], 4),
}


# =========================================================== Seitenhöhle Uhrwerkhalle (16x16)
BRASS = ("brass_hi", "brass", "brass_lo")
STEEL = ("metal_hi", "metal", "metal_lo")


def cog(img, cx, cy, R, teeth, ang, cols, hole=1.0):
    """Kleines Zahnrad direkt ins Bild (ohne Umriss, den setzt der Aufrufer)."""
    hi, md, lo = cols
    for y in range(int(cy - R - 2), int(cy + R + 3)):
        for x in range(int(cx - R - 2), int(cx + R + 3)):
            dx, dy = x + .5 - cx, y + .5 - cy
            r = math.hypot(dx, dy)
            tooth = math.cos((math.atan2(dy, dx) - ang) * teeth) > .2
            if r < hole:
                continue
            if r <= R - .8 or (tooth and r <= R + .6):
                px(img, x, y, hi if dx + dy < -1.5 else lo if dx + dy > 2 else md)


def d_gear_big(f):
    img = blank(16, 16)
    img.alpha_composite(gear(BRASS, f * TAU / 4 / 10, R=6.6, teeth=10, size=16, hub="brass_dk"))
    return img


def d_gear_small(f):
    img = blank(16, 16)
    cog(img, 5.5, 10.5, 4.2, 7, -f * TAU / 28, STEEL, 1.2)
    cog(img, 11.5, 5.5, 3.4, 6, f * TAU / 24 + .3, BRASS, 1.0)
    outline(img)
    return img


def d_pendulum(f):
    img = blank(16, 16)
    a = [-.35, 0, .35, 0][f]
    x1, y1 = 8 + math.sin(a) * 10, 1 + math.cos(a) * 10
    rect(img, 6, 0, 10, 1, C("brass_lo"))
    _line(img, 8, 1, round(x1), round(y1), "brass_lo")
    disc(img, x1 + .5, y1 + .5, 2.6, "brass")
    px(img, round(x1) - 1, round(y1) - 1, "brass_hi")
    outline(img)
    return img


def d_clock_face(f):
    img = blank(16, 16)
    disc(img, 8, 8, 6.6, "brass_lo")
    disc(img, 8, 8, 5.4, "pale_hi")
    for k in range(12):
        t = k / 12 * TAU
        px(img, round(7.5 + math.cos(t) * 4.6), round(7.5 + math.sin(t) * 4.6), "outline" if k % 3 == 0 else "pale_lo")
    t = f / 4 * TAU - math.pi / 2
    _line(img, 8, 8, round(8 + math.cos(t) * 4), round(8 + math.sin(t) * 4), "outline")
    _line(img, 8, 8, 8, 6, "clay_lo")
    outline(img)
    return img


def d_steam_pipe(f):
    img = blank(16, 16)
    rect(img, 2, 9, 13, 11, C("brass_lo")); rect(img, 2, 9, 13, 9, C("brass"))
    rect(img, 10, 4, 12, 11, C("brass_lo")); rect(img, 10, 4, 10, 11, C("brass"))
    rect(img, 9, 3, 13, 4, C("brass_dk"))
    for x in (4, 8):
        px(img, x, 10, "brass_hi")
    outline(img)
    for k in range(3):   # Dampf
        y = 2 - k - f % 2
        px(img, 11 + (k + f) % 3 - 1, y + 1, "white", 160 - k * 40)
    return img


def d_cog_pile():
    img = blank(16, 16)
    cog(img, 4.5, 12, 3.4, 6, .3, BRASS)
    cog(img, 11.5, 12, 3.4, 6, .1, STEEL)
    cog(img, 8, 6.5, 3.0, 5, .5, BRASS, .8)
    outline(img)
    return img


def d_brass_lamp(f):
    img = blank(16, 16)
    _line(img, 8, 0, 8, 3, "brass_lo")
    rect(img, 5, 4, 11, 5, C("brass"))
    rect(img, 6, 6, 10, 10, C("lamp"))
    px(img, 7, 7, "lamp_hi")
    rect(img, 5, 11, 11, 11, C("brass_lo"))
    outline(img)
    glow_dot(img, 8, 8, 7, "lamp", [70, 85, 75, 60][f])
    return img


def d_cuckoo(f):
    """Kuckucksuhr an der Wand: Vogel schaut im 4. Frame heraus."""
    img = blank(16, 16)
    for y in range(2, 6):
        rect(img, 8 - (y - 1) * 2 + 1, y, 8 + (y - 1) * 2 - 1, y, C("wood"))
    rect(img, 3, 6, 13, 14, C("wood"))
    rect(img, 3, 6, 3, 14, C("toast"))
    disc(img, 8, 10, 2.6, "pale_hi")
    px(img, 8, 9, "outline"); px(img, 8, 10, "outline"); px(img, 9, 10, "outline")
    rect(img, 7, 6, 9, 7, C("outline"))
    if f == 3:
        px(img, 8, 5, "gold"); px(img, 9, 5, "clay")
    outline(img)
    return img


UHR_DECO = {
    "gear_big": ([d_gear_big(f) for f in range(4)], 4),
    "gear_small": ([d_gear_small(f) for f in range(4)], 6),
    "pendulum": ([d_pendulum(f) for f in range(4)], 3),
    "clock_face": ([d_clock_face(f) for f in range(4)], 1),
    "steam_pipe": ([d_steam_pipe(f) for f in range(4)], 5),
    "cog_pile": ([d_cog_pile()], 1),
    "brass_lamp": ([d_brass_lamp(f) for f in range(4)], 3),
    "cuckoo": ([d_cuckoo(f) for f in range(6)], 1),
}


def add_caves(sheets):
    bgs, rel = [], {}
    for cid, fn in (("stern", bg_stern), ("urfeuer", bg_urfeuer), ("herz", bg_herz), ("jenseits", bg_jenseits), ("uhr", bg_uhr)):
        for v in (1, 2):
            rel[f"bg_{cid}_{v}"] = ([len(bgs)], 1)
            bgs.append(fn(v))
    append(sheets, "biome_bg", bgs, rel)
    mids = [("stern", mid_stern(2111)), ("urfeuer", mid_urfeuer(2211)), ("herz", mid_herz(2311)),
            ("jenseits", mid_jenseits(2411)), ("uhr", mid_uhr(2511))]
    append(sheets, "biome_mid", [m for _, m in mids], {f"mid_{n}": ([i], 1) for i, (n, _) in enumerate(mids)})
    fr, rel = [], {}
    for name, (imgs, fps) in {**ENDGAME_DECO, **UHR_DECO}.items():
        assert name not in sheets["cave_deco"][3], name
        rel[name] = (list(range(len(fr), len(fr) + len(imgs))), fps)
        fr.extend(imgs)
    append(sheets, "cave_deco", fr, rel)


# =========================================================== Tiere je Oberwelt-Biom (24x18, schauen nach rechts)
AW, AH = 24, 22
LEG = [(0, 0), (1, -1), (0, 0), (-1, 1)]   # Bein-Versatz vorne/hinten je Lauf-Frame


def quad(f, walking, sp):
    """Vierbeiner: Körper-Ellipse, Kopf, Beine (laufen), Ohren/Hörner/Höcker/Schwanz nach Spezifikation."""
    hi, md, lo = sp["col"]
    img = blank(AW, AH)
    bw, bh = sp["bw"], sp["bh"]
    leg = sp.get("leg", 4)
    cx = 11
    bob = (f % 2) if walking else 0
    cy = AH - 1 - leg - bh + bob
    lc = sp.get("legc", lo)
    lf, lb = LEG[f % 4] if walking else (0, 0)
    # ferne Beine (dunkler)
    for (x, o) in ((cx - bw + 2, -lb), (cx + bw - 2, -lf)):
        rect(img, x + o, cy + bh - 1, x + o, AH - 1, C(lo))
    # Körper
    for y in range(-bh, bh + 1):
        hw = round(bw * math.sqrt(max(0, 1 - (y / (bh + .5)) ** 2)))
        rect(img, cx - hw, cy + y, cx + hw, cy + y, C(md))
        if y < -bh // 2:
            rect(img, cx - hw + 1, cy + y, cx + hw - 2, cy + y, C(hi))
    if sp.get("belly"):
        rect(img, cx - bw + 3, cy + bh - 1, cx + bw - 3, cy + bh - 1, C(sp["belly"]))
    if sp.get("wool"):
        for k in range(-bw + 1, bw, 2):
            px(img, cx + k, cy - bh - 1 + (k % 4 == 1), sp["wool"])
    if sp.get("hump"):
        for k in range(-3, 4):
            rect(img, cx - 1 + k, cy - bh - 3 + abs(k) // 2, cx - 1 + k, cy - bh, C(md if abs(k) > 1 else hi))
    if sp.get("crystals"):
        for k, x in enumerate((cx - 3, cx, cx + 3)):
            for y in range(3):
                px(img, x, cy - bh - 1 - y, sp["crystals"][(k + y) % 2])
    # nahe Beine
    for (x, o) in ((cx - bw + 1, lb), (cx + bw - 1, lf)):
        rect(img, x + o, cy + bh - 1, x + o, AH - 1, C(lc))
        if sp.get("hoof"):
            px(img, x + o, AH - 1, sp["hoof"])
    # Schwanz
    tail = sp.get("tail", "short")
    tx, ty = cx - bw, cy - bh // 2
    wag = [0, -1, 0, 1][f % 4]
    if tail == "short":
        px(img, tx - 1, ty + wag // 2, md); px(img, tx - 1, ty - 1, hi)
    elif tail == "puff":
        disc(img, tx - 1, ty, 1.6, sp.get("tailc", "white"))
    elif tail == "bushy":
        tc = sp.get("tailc", hi)
        for k in range(8):   # großer, nach oben gerollter Schweif
            a = k / 7 * 2.6
            disc(img, tx - 1 - math.sin(a) * 3, ty + 1 - k * 1.1 + (wag if k > 5 else 0), 2.4 - k * .12, tc if k % 3 else md)
    elif tail == "rope":
        _line(img, tx, ty, tx - 2, ty + 3 + wag, lo)
    # Kopf
    hx, hy = cx + bw + sp.get("hdx", 1), cy - bh + sp.get("hdy", 0)
    if not walking and f == 3 and sp.get("graze", True):
        hy += 4   # grast
    hr = sp.get("hr", 2.6)
    disc(img, hx, hy, hr, md)
    disc(img, hx - .5, hy - .8, hr * .5, hi)
    if sp.get("snout"):
        rect(img, round(hx + hr - 1), round(hy), round(hx + hr), round(hy + 1), C(sp["snout"]))
    rect(img, cx + bw - 2, round(hy), round(hx), cy - bh + 3, C(md))   # Hals
    eye = (round(hx + hr * .3), round(hy - .5))
    blink = not walking and f == 2
    px(img, *eye, "outline" if not blink else md)
    ears = sp.get("ears")
    ex, ey = round(hx - 1), round(hy - hr)
    if ears == "long":
        rect(img, ex, ey - 4, ex, ey, C(md)); rect(img, ex + 1, ey - 3, ex + 1, ey, C(hi))
    elif ears == "point":
        px(img, ex, ey, md); px(img, ex, ey - 1, md); px(img, ex + 1, ey, hi)
    elif ears == "round":
        px(img, ex, ey, lo); px(img, ex - 1, ey + 1, lo)
    if sp.get("antler"):
        for (dx, dy) in ((0, -1), (0, -2), (-1, -3), (1, -3), (0, -3), (-1, -4), (2, -4)):
            px(img, ex + dx, ey + dy, sp["antler"])
    if sp.get("horn"):
        for (dx, dy) in ((0, -1), (-1, -2), (-2, -2), (-3, -1), (-3, 0)):
            px(img, ex + dx, ey + dy, sp["horn"])
    if sp.get("tusk"):
        px(img, round(hx + hr), round(hy + 1), "white")
    outline(img)
    if sp.get("cheek"):
        px(img, eye[0], eye[1] + 1, sp["cheek"], 200)
    return img


SPECS = {
    "reh": dict(col=("#d8a070", "#a8683e", "#6a3e24"), bw=5, bh=2, leg=6, hr=2.4, ears="point", tail="puff", tailc="pale_hi", hdy=-3, belly="pale", antler="pale"),
    "lamm": dict(col=("#fff8f0", "#e8dcd0", "#a89c9a"), bw=4, bh=3, leg=3, hr=2.2, ears="round", tail="short", legc="outline", wool="white", cheek="pink"),
    "wildschwein": dict(col=("#8a6a5a", "#5a4038", "#3a2828"), bw=5, bh=3, leg=3, hr=2.8, ears="point", tail="rope", hdy=2, snout="clay_lo", tusk=True, wool="#6a4a40"),
    "steinbock": dict(col=("#c8bcb0", "#8a7c70", "#5a4e48"), bw=5, bh=3, leg=5, hr=2.4, ears="point", tail="short", hdy=-3, horn="#d8c8a0", hoof="outline"),
    "kamel": dict(col=("#f0c88a", "#c8945a", "#8a6038"), bw=5, bh=3, leg=6, hr=2.2, ears="round", tail="rope", hdx=2, hdy=-4, hump=True),
    "kristallschaf": dict(col=("#e8e0ff", "#b8a8ec", "#6a5aa8"), bw=4, bh=3, leg=3, hr=2.2, ears="round", tail="short", legc="outline", wool="#c8fff6", crystals=("#4ee0d0", "#a070ff")),
    "eichhorn": dict(col=("#e88a4a", "#c0602a", "#7a3a1a"), tailc="#f0a060", bw=3, bh=2, leg=2, hr=2.2, ears="point", tail="bushy", hdy=-1, belly="pale_hi", graze=True),
}


def bird(f, walking, kind):
    img = blank(AW, AH)
    if kind == "moewe":
        hi, md, lo, beak = "white", "#dfe6f0", "#8a96aa", "gold"
    else:  # schneeeule
        hi, md, lo, beak = "white", "#eef2ff", "#a8b4d0", "gold_lo"
    hop = (1 if walking and f % 2 else 0) if kind == "schneeeule" else 0
    cx, base = 11, AH - 3 - hop
    if kind == "moewe":
        for y in range(5):   # Körper (länglich)
            rect(img, cx - 5 + y // 2, base - 2 - y, cx + 3, base - 2 - y, C(md if y < 4 else hi))
        rect(img, cx - 4, base - 5, cx + 1, base - 5, C(lo))   # Flügel
        px(img, cx - 6, base - 5, "outline"); px(img, cx - 5, base - 5, "outline")   # Flügelspitze
        nod = [0, 1, 0, 0][f % 4] if walking else (1 if f == 3 else 0)
        disc(img, cx + 4, base - 7 + nod, 2.2, hi)
        rect(img, cx + 6, base - 7 + nod, cx + 7, base - 7 + nod, C(beak))
        px(img, cx + 5, base - 8 + nod, "outline" if not (not walking and f == 2) else hi)
        lf, lb = LEG[f % 4] if walking else (0, 0)
        for (x, o) in ((cx - 1, lb), (cx + 1, lf)):
            rect(img, x + o, base - 1, x + o, AH - 1, C("clay"))
    else:
        disc(img, cx, base - 5, 4.6, md)
        disc(img, cx - 1, base - 7, 2.6, hi)
        for (x, y) in ((cx - 2, base - 3), (cx + 1, base - 4), (cx - 1, base - 1), (cx + 2, base - 2)):
            px(img, x, y, lo)
        open_ = not (not walking and f == 2)
        for ex in (cx - 2, cx + 1):
            px(img, ex, base - 7, "gold" if open_ else lo)
            if open_:
                px(img, ex + 1, base - 7, "outline")
        px(img, cx, base - 6, beak)
        if walking and f % 2:
            px(img, cx - 5, base - 6, hi); px(img, cx + 5, base - 6, hi)   # Flügel heben
        for x in (cx - 2, cx + 1):
            rect(img, x, base, x + 1, AH - 1 - (0 if not hop else 0), C("gold_lo"))
    outline(img)
    return img


def crab(f, walking):
    img = blank(AW, AH)
    cx, cy = 12, AH - 6
    for y in range(-2, 3):
        hw = 5 - abs(y)
        rect(img, cx - hw, cy + y, cx + hw, cy + y, C("clay" if y > -2 else "clay_hi"))
    for x in (cx - 2, cx + 2):   # Stielaugen
        rect(img, x, cy - 5, x, cy - 3, C("clay_lo"))
        px(img, x, cy - 6, "white" if not (not walking and f == 2) else "clay_lo")
        px(img, x, cy - 5, "outline")
    snap = (f % 2) if walking else (f == 3)
    for s in (-1, 1):   # Scheren
        x = cx + s * 7
        rect(img, x - 1, cy - 3 - snap, x + 1, cy - 1 - snap, C("clay_hi"))
        px(img, x + s, cy - 4 - snap * 2, "clay")
        _line(img, cx + s * 4, cy, x, cy - 1 - snap, "clay_lo")
    for k in range(3):   # Beine
        o = (k + f) % 2 if walking else 0
        for s in (-1, 1):
            px(img, cx + s * (3 + k), cy + 3, "clay_lo")
            px(img, cx + s * (4 + k) + (o * s), cy + 4, "clay_lo")
    outline(img)
    return img


def lizard(f, walking):
    img = blank(AW, AH)
    y0 = AH - 4
    sway = [0, 1, 0, -1][f % 4] if walking else 0
    for x in range(3, 18):   # Körper + Schwanz
        y = y0 - (1 if 8 < x < 16 else 0) + round(math.sin((x + f * 2) * .6) * .6 * (walking and x < 9))
        px(img, x, y, "#6ab06a" if x > 6 else "#4a8a5a")
        if 8 < x < 16:
            px(img, x, y + 1, "#4a8a5a")
            if x % 3 == 0:
                px(img, x, y - 1, "#e8c060")
    disc(img, 19, y0 - 1.5, 1.8, "#6ab06a")
    px(img, 20, y0 - 2, "outline" if not (not walking and f == 2) else "#6ab06a")
    if not walking and f == 3:
        px(img, 21, y0 - 1, "clay")   # Zunge
    for (x, o) in ((9, sway), (14, -sway)):
        px(img, x + o, y0 + 1, "#4a8a5a"); px(img, x + o - 1, y0 + 2, "#4a8a5a")
        px(img, x - o, y0 + 1, "#3a6a4a"); px(img, x - o + 1, y0 + 2, "#3a6a4a")
    outline(img)
    return img


def snail(f, walking):
    img = blank(AW, AH)
    st = [0, 1, 2, 1][f % 4] if walking else 0
    y0 = AH - 2
    rect(img, 6, y0 - 1, 17 + st, y0, C("#b8e8d8"))
    rect(img, 15 + st, y0 - 4, 17 + st, y0 - 1, C("#b8e8d8"))
    for k, x in enumerate((15, 17)):
        _line(img, x + st, y0 - 4, x + st + 1, y0 - 7, "#88c8b8")
        px(img, x + st + 1, y0 - 8, "outline" if not (not walking and f == 2) else "#88c8b8")
    # Kristall-Haus
    for y in range(-6, 1):
        hw = 4 - abs(y + 3) // 2
        rect(img, 10 - hw, y0 - 2 + y, 10 + hw, y0 - 2 + y, C("#5a4aa8"))
    for (x, y, c) in ((9, -7, "#a070ff"), (10, -9, "#4ee0d0"), (11, -8, "#c8fff6"), (12, -6, "#a070ff"), (8, -5, "#4ee0d0")):
        px(img, x, y0 - 2 + y, c); px(img, x, y0 - 1 + y, c)
    outline(img)
    glow_dot(img, 10, y0 - 9, 4, "#4ee0d0", 70 if f % 2 else 40)
    return img


ANIMALS = {   # Biom -> Tiere (Name -> Zeichner)
    "tal": ["reh", "lamm"],
    "herbst": ["eichhorn", "wildschwein"],
    "winter": ["steinbock", "schneeeule"],
    "wueste": ["kamel", "eidechse"],
    "kueste": ["krabbe", "moewe"],
    "kristall": ["kristallschaf", "glimmerschnecke"],
}


def animal_frame(name, f, walking):
    if name in SPECS:
        return quad(f, walking, SPECS[name])
    if name in ("moewe", "schneeeule"):
        return bird(f, walking, name)
    return {"krabbe": crab, "eidechse": lizard, "glimmerschnecke": snail}[name](f, walking)


def add_animals(sheets):
    fr, an = [], {}
    for biome, names in ANIMALS.items():
        for n in names:
            an[n + "_walk"] = (list(range(len(fr), len(fr) + 4)), 6 if n not in ("glimmerschnecke",) else 3)
            fr += [animal_frame(n, f, True) for f in range(4)]
            an[n + "_idle"] = (list(range(len(fr), len(fr) + 4)), 2)
            fr += [animal_frame(n, f, False) for f in range(4)]
    sheets["surface_animal"] = sheet(fr, AW, AH, an)


# =========================================================== Späte Oberwelt-Stufen: Burg, Sternwarte, Zeppelin
LW, LH = 96, 80
SIL, SIL_HI, SIL_LO = "#3a2e5a", "#4e4078", "#2a2044"
WIN = ("#ffb45a", "#ffd890", "#ff8a4a")


def _tower(img, x0, x1, top, roof_c, f, wins=2, seed=0):
    rect(img, x0, top, x1, LH - 1, C(SIL))
    rect(img, x0, top, x0, LH - 1, C(SIL_HI))
    rect(img, x1, top, x1, LH - 1, C(SIL_LO))
    w = x1 - x0
    for k in range(w // 2 + 2):   # Spitzdach
        y = top - 1 - k
        a, b = x0 - 1 + k, x1 + 1 - k
        if a > b:
            break
        rect(img, a, y, b, y, C(roof_c))
        px(img, a, y, "#a24a6c")
    peak = (x0 + x1) // 2, top - 1 - (w // 2 + 1)
    _line(img, peak[0], peak[1], peak[0], peak[1] - 5, "metal")
    wave = [0, 1, 1, 0][f]
    rect(img, peak[0] + 1, peak[1] - 5, peak[0] + 4, peak[1] - 4 + wave, C("gold"))   # Fahne
    px(img, peak[0] + 4, peak[1] - 4 - wave, "gold_lo")
    rng = random.Random(seed)
    for i in range(wins):
        y = top + 4 + i * 8
        if y > LH - 6:
            break
        on = (f + i + seed) % 4 != 0 or rng.random() < .5
        rect(img, (x0 + x1) // 2, y, (x0 + x1) // 2, y + 2, C(WIN[(i + f) % 3] if on else SIL_LO))


def castle(f):
    img = blank(LW, LH)
    # Hügel
    for x in range(LW):
        h = 10 + round(6 * math.sin(x / LW * math.pi))
        rect(img, x, LH - h, x, LH - 1, C("#241a3c"))
        px(img, x, LH - h, "#30254f")
    # Mauer mit Zinnen
    rect(img, 14, 46, 82, LH - 9, C(SIL))
    rect(img, 14, 46, 82, 46, C(SIL_HI))
    for x in range(14, 83, 4):
        rect(img, x, 43, x + 1, 45, C(SIL))
    # Tor
    for y in range(58, LH - 9):
        hw = 4 if y > 60 else round(math.sqrt(max(0, 16 - (60 - y) ** 2)))
        rect(img, 48 - hw, y, 48 + hw, y, C("#1a1230"))
    rect(img, 44, 62, 52, 62, C("brass_lo"))
    # Türme
    _tower(img, 8, 18, 30, "#7a3456", f, wins=4, seed=1)
    _tower(img, 78, 88, 32, "#7a3456", f, wins=4, seed=2)
    _tower(img, 40, 56, 14, "#52223e", f, wins=4, seed=3)   # Bergfried
    _tower(img, 26, 32, 36, "#336473", f, wins=1, seed=4)
    _tower(img, 64, 70, 38, "#336473", f, wins=1, seed=5)
    # Mauerfenster
    for x in range(20, 80, 9):
        if abs(x - 48) < 8:
            continue
        on = (x + f * 3) % 4 != 0
        rect(img, x, 51, x + 1, 53, C(WIN[x % 3] if on else SIL_LO))
    outline(img)
    return img


def observatory(f):
    img = blank(LW, LH)
    for x in range(LW):   # Felsnadel
        h = 8 + round(16 * max(0, 1 - abs(x - 48) / 34) ** 1.4)
        rect(img, x, LH - h, x, LH - 1, C("#241a3c"))
        px(img, x, LH - h, "#30254f")
    rect(img, 36, 34, 60, LH - 20, C(SIL)); rect(img, 36, 34, 36, LH - 20, C(SIL_HI)); rect(img, 60, 34, 60, LH - 20, C(SIL_LO))
    for y in range(34, LH - 20, 6):   # Fugen
        rect(img, 37, y, 59, y, C(SIL_LO))
    # Kuppel
    for y in range(14):
        hw = round(math.sqrt(max(0, 196 - y * y)))
        rect(img, 48 - hw, 33 - y, 48 + hw, 33 - y, C("#5a7fc0" if y < 10 else "#8fb0e8"))
        px(img, 48 - hw, 33 - y, "#8fb0e8")
    # Spalt + Teleskop (dreht sich langsam: Winkel je Frame)
    ang = [-.95, -.85, -.75, -.85][f]
    rect(img, 47, 20, 49, 33, C("#1a1230"))
    x1, y1 = 48 + math.cos(ang) * 16, 26 + math.sin(ang) * 16
    _line(img, 48, 26, round(x1), round(y1), "brass")
    _line(img, 48, 27, round(x1), round(y1) + 1, "brass_lo")
    # Fenster
    for i, y in enumerate((40, 48)):
        rect(img, 47, y, 49, y + 3, C(WIN[(i + f) % 3]))
    # Sterne am Rand
    outline(img)
    for (x, y, k) in ((14, 10, 0), (80, 6, 1), (70, 20, 2), (24, 24, 3)):
        if (f + k) % 4 != 0:
            star4(img, x, y, 1 + (f + k) % 2, C("star_hi"), "white")
    return img


def zeppelin(f):
    img = blank(64, 32)
    # Hülle
    for y in range(-8, 9):
        hw = round(26 * math.sqrt(max(0, 1 - (y / 8.6) ** 2)))
        c = "#c46a9a" if y < -3 else "#7a3456" if y > 3 else "#a24a6c"
        rect(img, 32 - hw, 12 + y, 30 + hw, 12 + y, C(c))
    for x in range(12, 52, 8):   # Nähte
        for y in range(5, 20):
            if img.getpixel((x, y))[3]:
                px(img, x, y, "#52223e")
    rect(img, 20, 11, 44, 13, C("gold"))   # Bauchbinde
    px(img, 30, 12, "white")
    # Leitwerk
    for k in range(5):
        rect(img, 5 + k, 6 + k, 7 + k, 6 + k, C("#52223e"))
        rect(img, 5 + k, 18 - k, 7 + k, 18 - k, C("#52223e"))
    # Gondel
    rect(img, 24, 23, 38, 27, C("wood")); rect(img, 24, 23, 38, 23, C("toast"))
    _line(img, 26, 20, 26, 23, "metal_lo"); _line(img, 36, 20, 36, 23, "metal_lo")
    for x in range(26, 37, 3):
        px(img, x, 25, WIN[(x + f) % 3])
    # Propeller hinten an der Gondel
    blade = [(0, -2), (0, 2)] if f % 2 == 0 else [(-1, -1), (1, 1)]
    rect(img, 21, 24, 23, 25, C("metal_lo"))
    for (dx, dy) in blade:
        _line(img, 20, 25, 20 + dx, 25 + dy, "metal_hi")
    outline(img)
    if f in (0, 1):   # Positionslicht blinkt
        glow_dot(img, 56, 12, 4, "clay", 120)
        px(img, 57, 12, "#ff6a6a")
    return img


def add_late(sheets):
    fr = [castle(f) for f in range(4)] + [observatory(f) for f in range(4)]
    sheets["surface_late"] = sheet(fr, LW, LH, {"castle": ([0, 1, 2, 3], 2), "observatory": ([4, 5, 6, 7], 2)})
    sheets["sky_zeppelin"] = sheet([zeppelin(f) for f in range(4)], 64, 32, {"zeppelin": ([0, 1, 2, 3], 6)})


# =========================================================== Dorf: Gewächshaus, Wunschbrunnen, Rathaus (Bestellung Dorf-Thread, PR 81)
EW, EH = 48, 40   # Sheet env_wide: Boden = unterste Reihe, Mitte x 24


def planks(img, x0, y0, x1, y1):
    rect(img, x0, y0, x1, y1, C("wall"))
    for y in range(y0 + 2, y1 + 1, 3):
        rect(img, x0, y, x1, y, C("wall_lo"))
    rect(img, x0, y0, x0, y1, C("wall_hi"))


def greenhouse(f, bloom=False):
    img = blank(EW, EH)
    K = OUT
    # Sockel aus Stein
    rect(img, 8, 35, 39, 39, K); rect(img, 9, 36, 38, 38, C("stone")); rect(img, 9, 36, 38, 36, C("stone_hi"))
    # Glaswände und Satteldach (dunkles Türkis, innen Pflanzen)
    glass, glass_hi = C("#24485a"), C("#3a6e80")
    rect(img, 9, 20, 38, 34, glass)
    for x in range(8, 40):
        top = 20 - min(x - 8, 39 - x) * 10 // 16
        rect(img, x, top, x, 20, glass)
    # Pflanzen innen
    cols = ["pink", "gold", "teal", "clay", "violet_hi"]
    for k, x in enumerate(range(12, 37, 5)):
        h = 6 + (k * 7) % 5 + (1 if (f + k) % 4 == 0 else 0)
        sway = [0, 1, 0, -1][(f + k) % 4] if k % 2 else 0
        for y in range(34, 34 - h, -1):
            px(img, x + (sway if y < 34 - h // 2 else 0), y, "moss_lo")
        px(img, x - 1, 31 - h // 3, "moss"); px(img, x + 1, 30 - h // 3, "moss")
        bx, by = x + sway, 33 - h
        if bloom:
            for (dx, dy) in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
                px(img, bx + dx, by + dy, cols[(k + f) % 5])
            px(img, bx, by, "white")
        else:
            px(img, bx, by, cols[k % 5])
    # Topfbank
    rect(img, 10, 33, 37, 34, C("wood"))
    # Rahmen: Sprossen und Dachkanten
    for x in (9, 16, 23, 24, 31, 38):
        rect(img, x, 20, x, 34, C("metal_hi") if x != 24 else C("metal"))
    rect(img, 8, 20, 39, 20, C("metal_hi"))
    for x in range(8, 40):
        top = 20 - min(x - 8, 39 - x) * 10 // 16
        px(img, x, top, "metal_hi")
        if x in (16, 31):
            rect(img, x, top, x, 20, C("metal"))
    # Tür
    rect(img, 21, 26, 26, 34, C("#1a3040")); rect(img, 21, 26, 21, 34, C("metal_hi")); rect(img, 26, 26, 26, 34, C("metal_hi"))
    px(img, 25, 30, "gold")
    outline(img)
    # Glanz zieht über das Glas
    gx = 10 + f * 7
    for k in range(4):
        px(img, gx + k, 32 - k * 3, "white", 150); px(img, gx + k + 1, 32 - k * 3, "white", 80)
    # Wetterfahne
    px(img, 24, 8, "metal"); px(img, 24, 9, "metal"); rect(img, 24 + (1 if f % 2 else 0), 7, 26 + (1 if f % 2 else 0), 7, C("gold"))
    return img


def wishwell(f):
    img = blank(EW, EH)
    # Dach auf zwei Pfosten
    rect(img, 13, 16, 14, 31, C("wood")); rect(img, 33, 16, 34, 31, C("wood_lo"))
    for i in range(8):
        rect(img, 24 - 3 - i * 2, 9 + i, 23 + 3 + i * 2, 9 + i, C("roof2" if i % 2 else "roof2_hi"))
    rect(img, 9, 17, 38, 17, C("roof2_lo"))
    # Kurbel mit Seil und Eimer (Eimer wippt)
    rect(img, 15, 20, 32, 21, C("wood_lo")); px(img, 35, 20, "metal"); px(img, 36, 21, "metal"); px(img, 36, 22, "metal")
    bob = [0, 1, 2, 1][f]
    rect(img, 24, 22, 24, 24 + bob, C("pale_lo"))
    rect(img, 22, 25 + bob, 26, 28 + bob, C("toast")); rect(img, 22, 25 + bob, 26, 25 + bob, C("metal_lo"))
    # runder Steinrand
    rect(img, 11, 30, 36, 39, C("stone"))
    for y in range(30, 40, 3):
        for x in range(11 + (y // 3 % 2) * 2, 37, 4):
            px(img, x, y, "stone_lo")
            rect(img, x + 1, y + 1, x + 3, y + 1, C("stone_lo")) if y + 1 < 40 and (x + y) % 3 == 0 else None
    rect(img, 10, 29, 37, 30, C("stone_hi"))
    # Wasser
    rect(img, 13, 29, 34, 29, C("sky_lo"))
    for k in range(3):
        px(img, 15 + (f * 5 + k * 7) % 19, 29, "teal_hi")
    outline(img)
    # Münzen davor, eine blinkt
    for k, x in enumerate((6, 9, 39, 42)):
        px(img, x, 39, "gold"); px(img, x + 1, 39, "gold_lo")
    star4(img, [7, 40, 10, 43][f], 37, 1, C("gold_hi"), "white")
    # Lämpchen am Pfosten
    px(img, 12, 19, "lamp_hi"); glow_dot(img, 12, 19, 4, "lamp", 70 + 20 * (f % 2))
    return img


def townhall(f):
    img = blank(EW, EH)
    K = OUT
    # Treppe
    rect(img, 1, 37, 46, 39, C("stone")); rect(img, 1, 37, 46, 37, C("stone_hi"))
    # Hauswand
    planks(img, 3, 18, 44, 36)
    # Säulen
    for x in (6, 14, 32, 40):
        rect(img, x, 19, x + 1, 36, C("plaster_hi" if "plaster_hi" in M.PALETTE else "pale_hi"))
        px(img, x + 1, 19, "pale")
        rect(img, x - 1, 18, x + 2, 18, C("pale")); rect(img, x - 1, 36, x + 2, 36, C("pale"))
    # Fenster (warm, flackern leicht)
    wins = [(9, 22), (35, 22), (18, 22), (27, 22)]
    for i, (x, y) in enumerate(wins):
        rect(img, x, y, x + 2, y + 4, C("lamp" if (i + f) % 5 else "lamp_lo"))
        px(img, x, y, "lamp_hi"); rect(img, x, y + 2, x + 2, y + 2, C("wall_lo"))
    # Tür mit Bogen
    rect(img, 21, 28, 26, 36, C("wood_lo")); rect(img, 22, 27, 25, 27, C("wood_lo"))
    rect(img, 23, 29, 23, 36, C("wood")); px(img, 25, 32, "gold")
    # Giebel (Dreieck) mit Uhr
    for i in range(12):
        rect(img, 24 - 2 - i * 2, 6 + i, 23 + 2 + i * 2, 6 + i, C("roof" if i < 11 else "roof_lo"))
        px(img, 24 - 2 - i * 2, 6 + i, "roof_hi")
    rect(img, 1, 17, 46, 17, C("roof_lo"))
    disc(img, 24, 12, 3.6, "gold")
    disc(img, 24, 12, 2.6, "pale_hi")
    a = f / 4 * TAU - math.pi / 2
    _line(img, 24, 12, round(24 + math.cos(a) * 2), round(12 + math.sin(a) * 2), "outline")
    px(img, 24, 11, "outline")
    outline(img)
    # Fahnen
    wave = [0, 1, 1, 0][f]
    for fx, col in ((2, "pink"), (45, "sky")):
        rect(img, fx, 4, fx, 16, C("metal"))
        d = 1 if fx < 24 else -4
        rect(img, fx + d, 4 + wave, fx + d + 3, 5 + wave, C(col))
        px(img, fx + d + (3 if d > 0 else 0), 6 - wave, col)
    return img


def add_village(sheets):
    fr = [greenhouse(f) for f in range(4)] + [greenhouse(f, True) for f in range(4)] + [wishwell(f) for f in range(4)] + [townhall(f) for f in range(4)]
    sheets["env_wide"] = sheet(fr, EW, EH, {"greenhouse": ([0, 1, 2, 3], 2), "greenhouse_bloom": ([4, 5, 6, 7], 4),
                                            "wishwell": ([8, 9, 10, 11], 3), "townhall": ([12, 13, 14, 15], 1)})


# =========================================================== Einstieg
def add_round13(sheets):
    add_deep_blocks(sheets)
    add_caves(sheets)
    add_animals(sheets)
    add_late(sheets)
    add_village(sheets)
