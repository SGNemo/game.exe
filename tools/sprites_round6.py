"""Grafik-Review Teil 2, Phase D: Welt und Feinschliff.

- sky: Mond und Sonne (24x24), Sternschnuppe.
- sky_cloud: 3 Wolken (64x24), je als Nacht- und Tag-Variante.
- build: ladder_slim und bridge_slim (schmal, dunkel, ohne schwarzen Kasten) gegen die Gitter-Wirkung.

Wird von make_sprites.main() nach Runde 5 aufgerufen: add_round6(sheets).
"""
import math
import random

import make_sprites as M
from make_sprites import rgba, strip, rect
from sprites_round1 import blank, append, put
from sprites_round2 import mix

K = "outline"
for k, v in {"moon_hi": "#fff8e0", "moon": "#e8dcc0", "moon_lo": "#b8a8b0", "moon_dk": "#8a7a98",
             "sun_hi": "#fff6d0", "sun": "#ffd27a", "sun_lo": "#ff9a5a",
             "cloud_n_hi": "#6a5a9a", "cloud_n": "#3e3168", "cloud_n_lo": "#2a2048",
             "cloud_d_hi": "#ffe0f0", "cloud_d": "#d8b0e0", "cloud_d_lo": "#9a7ab8"}.items():
    M.PALETTE.setdefault(k, v)


def moon():
    img = blank(24, 24)
    for y in range(24):
        for x in range(24):
            d = math.hypot(x - 11.5, y - 11.5)
            if d <= 9.5:
                # Licht von links oben
                s = (x - 11.5) * .6 + (y - 11.5) * .5
                c = "moon_hi" if s < -4.5 else "moon" if s < 3 else "moon_lo"
                img.putpixel((x, y), rgba(c))
    # Krater
    for (cx, cy, r) in [(8, 9, 2), (14, 14, 2.4), (15, 7, 1.3), (9, 16, 1.3)]:
        for y in range(24):
            for x in range(24):
                if math.hypot(x + .5 - cx, y + .5 - cy) <= r and img.getpixel((x, y))[3]:
                    img.putpixel((x, y), rgba("moon_lo" if img.getpixel((x, y)) != rgba("moon_lo") else "moon_dk"))
    return img


def sun():
    img = blank(24, 24)
    for y in range(24):
        for x in range(24):
            d = math.hypot(x - 11.5, y - 11.5)
            if d <= 7.5:
                img.putpixel((x, y), rgba("sun_hi" if d < 4 else "sun" if d < 6.4 else "sun_lo"))
    # kurze Strahlen
    for a in range(8):
        ang = a * math.pi / 4
        for r in (10, 11):
            put(img, [(round(11.5 + math.cos(ang) * r - .5), round(11.5 + math.sin(ang) * r - .5))], "sun")
    return img


def shooting(f):
    img = blank(24, 24)
    x0 = 4 + f * 4
    for i in range(7):
        x, y = x0 - i, 4 + f * 4 - i
        if 0 <= x < 24 and 0 <= y < 24:
            a = 255 - i * 34
            img.putpixel((x, y), rgba("white")[:3] + (max(0, a),))
    return img


def cloud(v, day):
    W, H = 64, 24
    img = blank(W, H)
    rng = random.Random(600 + v)
    hi, mid, lo = ("cloud_d_hi", "cloud_d", "cloud_d_lo") if day else ("cloud_n_hi", "cloud_n", "cloud_n_lo")
    # Buckel auf einer flachen Unterkante
    base = 17
    bumps = [(rng.randrange(12, 52), rng.randrange(4, 8)) for _ in range(4 + v)]
    bumps.append((32, 8))
    top = [base] * W
    for (cx, r) in bumps:
        for x in range(W):
            dx = x - cx
            if abs(dx) <= r * 1.6:
                h = round(math.sqrt(max(0, 1 - (dx / (r * 1.6)) ** 2)) * r)
                top[x] = min(top[x], base - h)
    xs = [x for x in range(W) if top[x] <= base - 2]
    x_min, x_max = max(1, min(xs) - 3), min(W - 2, max(xs) + 3)
    for x in range(x_min, x_max + 1):
        t = top[x]
        if t >= base:
            t = base - 1
        for y in range(t, base + 2):
            c = hi if y == t else lo if y >= base else mid
            img.putpixel((x, y), rgba(c))
    # Enden abrunden
    for x in (x_min, x_max):
        img.putpixel((x, base + 1), (0, 0, 0, 0))
    return img


def slim_ladder():
    """Schmale Strickleiter: zwei duenne Seile, dunkle Sprossen, kein schwarzer Kasten."""
    img = blank(16, 16)
    rope = mix("wood", "deep", .25)
    rung = mix("toast_lo", "deep", .3) if "toast_lo" in M.PALETTE else mix("wood", "deep", .1)
    for y in range(16):
        put(img, [(5, y), (10, y)], rope)
    for y in (2, 7, 12):
        rect(img, 5, y, 10, y, rung)
        put(img, [(5, y), (10, y)], mix("wood", "white", .25))
    return img


def slim_bridge():
    """Flacher Steg: nur die Bohlen unten, kleine Pfosten, kein helles Gelaender-Seil."""
    img = blank(16, 16)
    plank, plank_hi, dark = mix("wood", "deep", .15), mix("wood", "white", .18), mix("wood_lo", "deep", .4)
    rect(img, 0, 13, 15, 13, plank_hi)
    rect(img, 0, 14, 15, 14, plank)
    rect(img, 0, 15, 15, 15, dark)
    for x in (3, 7, 11, 15):
        put(img, [(x, 13), (x, 14)], dark)
    for x in (1, 14):
        put(img, [(x, 11), (x, 12)], plank)
    return img


def add_round6(sheets):
    sheets["sky"] = (strip([moon(), sun()] + [shooting(f) for f in range(5)]), 24, 24,
                     {"moon": {"frames": [0], "fps": 1}, "sun": {"frames": [1], "fps": 1},
                      "shooting": {"frames": [2, 3, 4, 5, 6], "fps": 14}})
    frames, anims = [], {}
    for day in (False, True):
        for v in range(3):
            anims[f"{'day' if day else 'night'}_{v + 1}"] = {"frames": [len(frames)], "fps": 1}
            frames.append(cloud(v, day))
    sheets["sky_cloud"] = (strip(frames), 64, 24, anims)
    append(sheets, "build", [slim_ladder(), slim_bridge()], {"ladder_slim": ([0], 1), "bridge_slim": ([1], 1)})
