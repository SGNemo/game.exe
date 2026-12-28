"""Grafik-Review Teil 2, Phase A: mehr Hoehlen-Arten.

- biome_bg: 6 neue kachelbare Rueckwaende (Pilzgarten, Knochenbett, Gluehwurm-See, Eishoehle,
  Sternenriss, Aschefeld), je 2 Varianten.
- biome_mid: mittlere Parallaxe-Ebene, durchsichtig, kachelbar (256x192): grosse Silhouetten
  je Hoehlen-Art (Wurzeln, Pilze, Stuetzbalken, Rippen, Tropfsteine, Kristalle, Saeulen ...).
- cave_fx: kleine Animationen (Gluehwuermchen, Lava-Blase, Nebel, Schneeflocke, Funkeln).
- cave_deco: neue Deko (Eiszapfen, Riesenpilz, Seerose, Sternsplitter, Aschehaufen, Rippen).

Wird von make_sprites.main() nach Runde 3 aufgerufen: add_round4(sheets).
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, strip
from sprites_round1 import blank, append, put
from sprites_round2 import mix, wput, biome_base, BIOME

NEW_COLORS = {
    "ice_hi": "#e6fbff", "ice": "#8fdcff", "ice_lo": "#3f7fc8", "ice_dk": "#1c2f5e",
    "shroom_hi": "#ffb0e6", "shroom": "#e052b8", "shroom_lo": "#7a2a78", "shroom_dk": "#2a1436",
    "bone_hi": "#efe6d0", "bone": "#b8a890", "bone_lo": "#6e6258",
    "lake_hi": "#b8fff0", "lake": "#3fd8c8", "lake_lo": "#1c6a7a", "lake_dk": "#0e2a3c",
    "star_hi": "#ffffff", "star": "#c8b0ff", "star_lo": "#6a48c8", "void_dk": "#0c0618",
    "ash_hi": "#b8a8b0", "ash": "#6e6068", "ash_lo": "#3a3038", "ash_dk": "#1e161c",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)

BIOME.update({
    "pilz": ("shroom_dk", "shroom_lo", "shroom"),
    "knochen": ("loam_dk", "bone_lo", "bone"),
    "see": ("lake_dk", "lake_lo", "lake"),
    "eis": ("ice_dk", "ice_lo", "ice"),
    "riss": ("void_dk", "obs", "star_lo"),
    "asche": ("ash_dk", "ash_lo", "ash"),
})

TAU = 6.28318


# =========================================================== Rueckwaende 64x64 (kachelbar)
def bg_pilz(v):
    img, rng = biome_base("pilz", 111 + v)
    # grosse Pilzhuete als dunkle Schatten, kleine Leuchtpunkte
    for i in range(4 + v):
        x, y = rng.randrange(64), rng.randrange(64)
        w = rng.randrange(5, 10)
        for dx in range(-w, w + 1):
            h = round(math.sqrt(max(0, w * w - dx * dx)) * .6)
            for dy in range(h):
                wput(img, x + dx, y - dy, mix("shroom_lo", "deep", .45 if dy < h - 1 else .25))
        for dy in range(1, rng.randrange(6, 14)):
            wput(img, x, y + dy, mix("shroom_lo", "deep", .6))
            wput(img, x + 1, y + dy, mix("shroom_lo", "deep", .7))
        for k in range(2):
            wput(img, x - w // 2 + k * w // 2 + 1, y - 2, mix("shroom", "deep", .45))
    for i in range(10):
        wput(img, rng.randrange(64), rng.randrange(64), mix("teal", "deep", .55))
    return img


def bg_knochen(v):
    img, rng = biome_base("knochen", 121 + v)
    c, c2 = mix("bone_lo", "deep", .4), mix("bone", "deep", .55)
    # Rippenbogen eines Urtiers
    cx = 40
    for r in range(5 if v == 2 else 0):
        x0 = cx + r * 7
        for k in range(22):
            y = 12 + k
            x = x0 + round(5 * math.sin(k / 22 * 3.14))
            wput(img, x, y, c)
            if k % 3 == 0:
                wput(img, x + 1, y, c2)
    for x in range(cx - 4, cx + 36 if v == 2 else cx - 4):  # Wirbelsaeule
        wput(img, x, 11, c2 if x % 4 else c)
        wput(img, x, 12, c)
    for i in range(7):  # lose Knochen
        x, y = rng.randrange(64), rng.randrange(40, 64)
        for d in range(4):
            wput(img, x + d, y, c)
        wput(img, x - 1, y - 1, c); wput(img, x + 4, y + 1, c)
    return img


def bg_see(v):
    img, rng = biome_base("see", 131 + v)
    # Wasserspiegel-Linien und Lichtreflexe
    for band in range(6):
        y0 = band * 11 + rng.randrange(3)
        ph = rng.random() * TAU
        for x in range(64):
            if (x + band * 5) % 11 < 7:
                y = y0 + round(1.5 * math.sin(x / 64 * TAU * 2 + ph))
                wput(img, x, y, mix("lake_lo", "deep", .35))
    for i in range(12 + v * 3):
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix("lake", "deep", .35))
        if i % 3 == 0:
            wput(img, x + 1, y, mix("lake_hi", "deep", .5))
    for i in range(3):  # Stalaktiten-Schatten
        x = rng.randrange(64)
        ln = rng.randrange(8, 16)
        for y in range(ln):
            w = max(0, round(2 * (1 - y / ln)))
            for dx in range(-w, w + 1):
                wput(img, x + dx, y, mix("lake_dk", "deep", .1))
    return img


def bg_eis(v):
    img, rng = biome_base("eis", 141 + v)
    # schraege Eis-Facetten und Risse
    for i in range(6 + v):
        x, y = rng.randrange(64), rng.randrange(64)
        ln = rng.randrange(10, 26)
        d = rng.choice((-1, 1))
        for k in range(ln):
            wput(img, x + d * k // 2, y + k, mix("ice_lo", "deep", .4))
            if k % 5 == 2:
                for j in range(1, 5):
                    wput(img, x + d * k // 2 + j * d, y + k - j // 2, mix("ice_lo", "deep", .55))
    for i in range(5):  # Eiszapfen
        x = rng.randrange(64)
        ln = rng.randrange(6, 14)
        y0 = rng.randrange(64)
        for y in range(ln):
            w = 1 if y < ln // 2 else 0
            for dx in range(-w, w + 1):
                wput(img, x + dx, y0 + y, mix("ice", "deep", .55 if dx else .4))
    for i in range(8):
        wput(img, rng.randrange(64), rng.randrange(64), mix("ice_hi", "deep", .45))
    return img


def bg_riss(v):
    img, rng = biome_base("riss", 151 + v)
    # Sternenhimmel in der Tiefe und ein leuchtender Riss
    for i in range(26):
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix(rng.choice(("star", "star_lo", "pink", "teal")), "deep", rng.choice((.3, .5, .65))))
    for i in range(3):
        x, y = rng.randrange(64), rng.randrange(64)
        for d in (-1, 1):
            wput(img, x + d, y, mix("star", "deep", .5)); wput(img, x, y + d, mix("star", "deep", .5))
        wput(img, x, y, mix("star_hi", "deep", .15))
    x = 44
    for y in range(64 if v == 2 else 0):  # der Riss selbst nur in Variante 2
        x2 = x + round(4 * math.sin(y / 64 * TAU) + 2 * math.sin(y / 64 * TAU * 3))
        wput(img, x2, y, mix("star", "deep", .25))
        wput(img, x2 + 1, y, mix("star_lo", "deep", .35))
        if y % 4 == 0:
            wput(img, x2 - 1, y, mix("star_lo", "deep", .55))
    return img


def bg_asche(v):
    img, rng = biome_base("asche", 161 + v)
    # Ascheschichten und glimmende Reste
    for band in range(5):
        y0 = band * 13 + rng.randrange(4)
        ph = rng.random() * TAU
        for x in range(64):
            y = y0 + round(2.5 * math.sin(x / 64 * TAU + ph))
            wput(img, x, y, mix("ash_lo", "deep", .25))
            if (x * 7 + band) % 5 == 0:
                wput(img, x, y - 1, mix("ash", "deep", .5))
    for i in range(7 + v * 2):
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix("lava", "deep", .3))
        wput(img, x + 1, y, mix("lava_lo", "deep", .45))
    for i in range(3):  # verkohlte Staemme
        x = rng.randrange(64)
        y0 = rng.randrange(64)
        for y in range(rng.randrange(14, 26)):
            wput(img, x, y0 + y, mix("ash_dk", "deep", .2))
            wput(img, x + 1, y0 + y, mix("ash_lo", "deep", .5))
    return img


NEW_BG = {"pilz": bg_pilz, "knochen": bg_knochen, "see": bg_see, "eis": bg_eis, "riss": bg_riss, "asche": bg_asche}


def add_biome_bg(sheets):
    frames, rel = [], {}
    for name, fn in NEW_BG.items():
        for v in (1, 2):
            rel[f"bg_{name}_{v}"] = ([len(frames)], 1)
            frames.append(fn(v))
    append(sheets, "biome_bg", frames, rel)


# =========================================================== Mittel-Ebene 256x192 (durchsichtig, kachelbar)
MW, MH = 256, 192


def mid_blank():
    return Image.new("RGBA", (MW, MH), CLEAR)


def shade(c, a):
    r, g, b, _ = rgba(c) if isinstance(c, str) else c
    return (r, g, b, a)


def col_shape(img, x, y0, y1, w_of, body, edge, hi=None):
    """Senkrechte Form: Breite je Zeile aus w_of(t), linke Kante hell (hi), rechte dunkel (edge)."""
    n = max(1, y1 - y0)
    for y in range(y0, y1):
        w = w_of((y - y0) / n)
        if w <= 0:
            continue
        for dx in range(-w, w + 1):
            c = body
            if dx == w:
                c = edge
            elif dx == -w and hi:
                c = hi
            wput(img, x + dx, y, c)


def mid_roots(seed):
    img, rng = mid_blank(), random.Random(seed)
    b, e = shade("wood_lo", 150), shade("dirt_dk", 170)
    for i in range(9):
        x, y = rng.randrange(MW), rng.choice((0, 0, MH // 2))
        dx = rng.choice((-1, 1))
        ln = rng.randrange(40, 150)
        for k in range(ln):
            w = 2 if k < ln * .4 else 1 if k < ln * .8 else 0
            for d in range(-w, w + 1):
                wput(img, x + d, y, e if d == w and w else b)
            y += 1
            if rng.random() < .4:
                x += dx
            if rng.random() < .1:
                dx = -dx
            if rng.random() < .06:
                xx, yy = x, y
                for j in range(rng.randrange(8, 18)):
                    wput(img, xx, yy, b)
                    xx -= dx; yy += j % 2
    return img


def mid_pilz(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(6):
        x = 14 + i * 42 + rng.randrange(-10, 11)
        base = MH - 1
        h = rng.randrange(30, 120)
        w = rng.randrange(9, 17)
        top = base - h
        for y in range(top, base + 1):  # Stiel
            sx = x + round(2 * math.sin((y - top) / 14))
            for d in (-1, 0, 1):
                wput(img, sx + d, y, shade("shroom_lo", 150) if d < 1 else shade("shroom_dk", 190))
        for dx in range(-w, w + 1):  # Hut
            hh = round(math.sqrt(max(0, w * w - dx * dx)) * .55)
            for dy in range(hh + 1):
                c = shade("shroom", 120) if dy == hh and abs(dx) < w - 1 else shade("shroom_lo", 170)
                wput(img, x + dx, top - dy, c)
            if dx % 3 == 0:
                wput(img, x + dx, top + 1, shade("shroom_dk", 200))
        for k in range(3):  # Leuchtpunkte
            wput(img, x - w // 2 + k * (w // 2), top - 2 - (k % 2), shade("teal", 200))
    return img


def mid_mine(seed):
    img, rng = mid_blank(), random.Random(seed)
    b, e, hi = shade("wood_lo", 190), shade("choco_lo", 220), shade("wood", 150)
    for x0 in (24, 150):
        x0 += rng.randrange(-4, 5)
        for y in range(MH):  # Stuetzen
            for d in range(4):
                wput(img, x0 + d, y, hi if d == 0 else e if d == 3 else b)
            for d in range(4):
                wput(img, x0 + 36 + d, y, hi if d == 0 else e if d == 3 else b)
        yb = rng.randrange(10, 120)
        for x in range(x0 - 4, x0 + 44):  # Querbalken
            for d in range(4):
                wput(img, x, yb + d, hi if d == 0 else e if d == 3 else b)
        for k in range(12):  # Strebe
            wput(img, x0 + 4 + k, yb + 4 + k, b); wput(img, x0 + 4 + k, yb + 5 + k, e)
            wput(img, x0 + 35 - k, yb + 4 + k, b); wput(img, x0 + 35 - k, yb + 5 + k, e)
    return img


def mid_knochen(seed):
    """Runde 31: Brustkörbe mit Wirbelsäule, Rippen und dunklem Umriss (vorher nur dünne Striche ohne Umriss),
    dazu ein liegender Röhrenknochen. Klare Pixel-Art, als Silhouette halb durchsichtig."""
    img, rng = mid_blank(), random.Random(seed)
    W, H = MW, MH
    grid = {}  # (x, y) -> 'h' hell, 'm' mittel, 'd' dunkel

    def dot(x, y, v):
        if 1 <= x < W - 1 and 1 <= y < H - 1:
            old = grid.get((x, y))
            if old is None or "dmh".index(v) > "dmh".index(old):
                grid[(x, y)] = v

    def cage(cx, top, n, flip):
        sgn = -1 if flip else 1
        L = n * 8 + 6
        spine = []
        for k in range(L):  # Wirbelsäule: flacher Bogen
            x = cx + sgn * k
            y = top + round(4 * math.sin(k / L * math.pi)) * -1 + 2
            spine.append((x, y))
            for d in range(3):
                dot(x, y + d, "h" if d == 0 else "m" if d == 1 else "d")
            if k % 4 == 0:  # Wirbel-Dorn nach oben
                dot(x, y - 1, "m"); dot(x, y - 2, "h")
        for r in range(n):  # Rippen: hängen nach unten, schwingen nach hinten
            k0 = 4 + r * 8
            sx, sy = spine[min(k0, L - 1)]
            ln = round(30 + 12 * math.sin((r + 0.5) / n * math.pi))
            for k in range(ln):
                t = k / ln
                x = sx + sgn * round(-10 * math.sin(t * math.pi) * 0.9 + 6 * t * t)
                y = sy + 3 + k
                dot(x, y, "h"); dot(x + sgn, y, "m"); dot(x + 2 * sgn, y, "d")
        # Schädel-Stummel vorn: runder Wirbel als Abschluss
        hx, hy = spine[0]
        for yy in range(-3, 5):
            for xx in range(-5, 2):
                if (xx + 2) ** 2 / 12 + (yy - 1) ** 2 / 14 <= 1:
                    dot(hx - sgn * 2 + sgn * xx, hy + yy, "h" if yy < 0 else "m" if yy < 3 else "d")
        dot(hx - sgn * 4, hy + 1, "d"); dot(hx - sgn * 3, hy + 1, "d")  # Augenhöhle

    def long_bone(x0, y0, ln):
        for k in range(ln):
            for d in range(2):
                dot(x0 + k, y0 + d, "h" if d == 0 else "m")
            dot(x0 + k, y0 + 2, "d")
        for ex in (x0 - 1, x0 + ln):  # Gelenk-Knubbel an den Enden
            for dy in range(-1, 4):
                dot(ex, y0 + dy, "h" if dy < 1 else "m")
                dot(ex + (1 if ex > x0 else -1), y0 + dy, "m" if dy < 2 else "d")

    cage(46 + rng.randrange(-8, 9), 20 + rng.randrange(0, 60), 6, False)
    cage(214 + rng.randrange(-8, 9), 40 + rng.randrange(0, 60), 5, True)
    long_bone(96 + rng.randrange(0, 30), 170 + rng.randrange(0, 8), 22)

    col = {"h": shade("bone", 200), "m": shade(mix("bone", "bone_lo", .5), 200), "d": shade("bone_lo", 205)}
    outline = shade("deep", 225)
    for (x, y), v in grid.items():
        wput(img, x, y, col[v])
    for (x, y) in list(grid):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in grid and 0 <= q[0] < W and 0 <= q[1] < H:
                wput(img, q[0], q[1], outline)
    return img


def mid_drips(seed, body="stone_lo", edge="stone_dk", hi="stone", glow=None):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(9):
        x = 8 + i * 28 + rng.randrange(-9, 10)
        ln = rng.randrange(22, 96)
        w0 = rng.randrange(3, 6)
        col_shape(img, x, 0, ln, lambda t: round(w0 * (1 - t) ** 1.3), shade(body, 180), shade(edge, 210), shade(hi, 130))
        if glow and i % 2 == 0:
            wput(img, x, ln, shade(glow, 220)); wput(img, x, ln + 2, shade(glow, 120))
    for i in range(6):
        x = 16 + i * 42 + rng.randrange(-12, 13)
        ln = rng.randrange(14, 60)
        w0 = rng.randrange(3, 7)
        col_shape(img, x, MH - ln, MH, lambda t: round(w0 * t ** 1.2), shade(body, 180), shade(edge, 210), shade(hi, 130))
    return img


def mid_see(seed):
    img = mid_drips(seed, "lake_lo", "lake_dk", "lake", glow="lake_hi")
    rng = random.Random(seed + 1)
    for i in range(26):  # haengende Gluehfaeden
        x = rng.randrange(MW)
        ln = rng.randrange(6, 40)
        for y in range(ln):
            if y % 2 == 0:
                wput(img, x, y, shade("lake", 120))
        wput(img, x, ln, shade("lake_hi", 230))
    return img


def mid_crystals(seed, lo="teal_lo", mid_c="teal_dk", hi="teal", tip="teal_hi"):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(7):
        x = 12 + i * 36 + rng.randrange(-10, 11)
        up = i % 2 == 0
        for j in range(rng.randrange(2, 4)):
            h = rng.randrange(18, 72)
            ox = x + j * 6 - 6
            tilt = rng.choice((-1, 0, 1))
            w0 = rng.randrange(2, 4)
            for k in range(h):
                w = w0 if k < h - 4 else max(0, w0 - (k - (h - 4)))
                xx = ox + (tilt * k) // 5
                y = MH - 1 - k if up else k
                for dx in range(-w, w + 1):
                    c = shade(hi, 150) if dx == -w else shade(lo, 200) if dx == w else shade(mid_c, 190)
                    wput(img, xx + dx, y, c)
            y = MH - 1 - h if up else h
            wput(img, ox + (tilt * (h - 1)) // 5, y, shade(tip, 220))
    return img


def mid_pillars(seed, body="obs", edge="obs_lo", hi="violet_dk", top="violet"):
    img, rng = mid_blank(), random.Random(seed)
    x = 0
    while x < MW - 8:
        w = rng.randrange(5, 10)
        if rng.random() < .75:
            y0 = rng.randrange(0, MH)
            h = rng.randrange(40, 150)
            for k in range(h):
                for dx in range(w):
                    c = shade(hi, 170) if dx == 0 else shade(edge, 215) if dx == w - 1 else shade(body, 200)
                    wput(img, x + dx, y0 + k, c)
            for dx in range(w):
                wput(img, x + dx, y0 - 1 - min(dx, w - 1 - dx), shade(top, 190))
        x += w + rng.randrange(10, 30)
    return img


def mid_riss(seed):
    img, rng = mid_blank(), random.Random(seed)
    # schwebende Felsbrocken und Sternsplitter
    for i in range(14):
        cx, cy = rng.randrange(MW), rng.randrange(MH)
        w = rng.randrange(6, 14)
        for dx in range(-w, w + 1):
            hh = round(math.sqrt(max(0, w * w - dx * dx)) * .5)
            for dy in range(-hh // 3, hh + 1):
                c = shade("star_lo", 150) if dy == -hh // 3 else shade("obs_lo", 215) if dy > hh * .5 else shade("obs", 200)
                wput(img, cx + dx, cy + dy, c)
        wput(img, cx, cy + round(w * .5) + 2, shade("star", 160))
    for i in range(44):
        x, y = rng.randrange(MW), rng.randrange(MH)
        wput(img, x, y, shade("star", 200))
        if i % 4 == 0:
            for d in (-1, 1):
                wput(img, x + d, y, shade("star_lo", 170)); wput(img, x, y + d, shade("star_lo", 170))
    return img


def mid_lava(seed):
    img, rng = mid_blank(), random.Random(seed)
    # Basaltzacken mit gluehenden Adern
    for i in range(8):
        x = 12 + i * 32 + rng.randrange(-9, 10)
        ln = rng.randrange(24, 110)
        w0 = rng.randrange(4, 8)
        col_shape(img, x, MH - ln, MH, lambda t: round(w0 * t), shade("magma_lo", 215), shade("obs_lo", 225), shade("magma", 150))
        y = MH - ln + 6
        xx = x
        while y < MH:
            wput(img, xx, y, shade("lava", 210 if y % 3 else 120))
            y += 1
            if rng.random() < .35:
                xx += rng.choice((-1, 1))
    for i in range(5):
        x = 20 + i * 50 + rng.randrange(-12, 13)
        ln = rng.randrange(10, 40)
        col_shape(img, x, 0, ln, lambda t: round(4 * (1 - t)), shade("magma_lo", 215), shade("obs_lo", 225), shade("magma", 150))
    return img


def mid_asche(seed):
    img, rng = mid_blank(), random.Random(seed)
    # verkohlte Baumstuempfe und Aschehuegel
    for i in range(5):
        x = 20 + i * 50 + rng.randrange(-12, 13)
        h = rng.randrange(30, 110)
        for k in range(h):
            y = MH - 1 - k
            for d in range(-2, 3):
                wput(img, x + d, y, shade("ash_dk", 225) if d > 0 else shade("ash_lo", 200))
            if k in (h // 2, h * 3 // 4):  # Aststummel
                s = rng.choice((-1, 1))
                for j in range(1, 8):
                    wput(img, x + s * (2 + j), y - j // 2, shade("ash_lo", 200))
        if i % 2 == 0:
            wput(img, x, MH - h - 1, shade("lava", 220)); wput(img, x - 1, MH - h, shade("lava_lo", 200))
    for x in range(MW):
        hh = round(4 + 3 * math.sin(x / MW * TAU * 2) + 2 * math.sin(x / MW * TAU * 5))
        for dy in range(hh):
            wput(img, x, MH - 1 - dy, shade("ash", 150) if dy == hh - 1 else shade("ash_lo", 190))
    return img


MID = {
    "wurzel": lambda: mid_roots(301),
    "pilz": lambda: mid_pilz(302),
    "lehm": lambda: mid_mine(303),
    "knochen": lambda: mid_knochen(304),
    "tropf": lambda: mid_drips(305),
    "see": lambda: mid_see(306),
    "kristall": lambda: mid_crystals(307),
    "eis": lambda: mid_crystals(308, "ice_lo", "ice_dk", "ice", "ice_hi"),
    "obsidian": lambda: mid_pillars(309),
    "riss": lambda: mid_riss(310),
    "magma": lambda: mid_lava(311),
    "asche": lambda: mid_asche(312),
}


def make_biome_mid():
    frames, anims = [], {}
    for name, fn in MID.items():
        anims[f"mid_{name}"] = {"frames": [len(frames)], "fps": 1}
        frames.append(fn())
    return strip(frames), anims


# =========================================================== kleine Animationen 16x16
def fx_firefly(f):
    img = blank(16, 16)
    core = ["lake_hi", "lake", "lake_lo", "lake"][f]
    put(img, [(8, 8)], core)
    if f == 0:
        put(img, [(7, 8), (9, 8), (8, 7), (8, 9)], "lake")
    if f in (0, 1):
        put(img, [(7, 7 - (f % 2))], shade("white", 150))  # Fluegel
        put(img, [(9, 7 - (f % 2))], shade("white", 150))
    else:
        put(img, [(6, 8), (10, 8)], shade("white", 110))
    return img


def fx_bubble(f):
    """Lava-Blase: waechst, platzt."""
    img = blank(16, 16)
    if f < 3:
        r = 1 + f
        for dx in range(-r, r + 1):
            hh = round(math.sqrt(max(0, r * r - dx * dx)))
            for dy in range(0, hh + 1):
                c = "lava_hi" if (dx == -r + 1 and dy == hh - 1 and r > 1) else "lava" if dy >= hh - 1 or abs(dx) == r else "lava_lo"
                put(img, [(8 + dx, 13 - dy)], c)
    elif f == 3:
        put(img, [(4, 9), (12, 9), (6, 7), (10, 7), (8, 6)], "lava_hi")
        put(img, [(5, 12), (11, 12), (8, 12)], "lava")
    else:
        put(img, [(3, 8), (13, 8), (8, 4)], "lava")
        put(img, [(5, 5), (11, 5)], "lava_lo")
    return img


def fx_sparkle(f):
    img = blank(16, 16)
    r = [1, 2, 4, 2][f]
    put(img, [(8, 8)], "white")
    for d in range(1, r + 1):
        c = "white" if d < r else "ice"
        put(img, [(8 + d, 8), (8 - d, 8), (8, 8 + d), (8, 8 - d)], c)
    if f == 2:
        put(img, [(7, 7), (9, 9), (7, 9), (9, 7)], "ice")
    return img


def fx_flake(f):
    img = blank(16, 16)
    if f == 0:
        put(img, [(8, 8)], "ice_hi")
        put(img, [(7, 8), (9, 8), (8, 7), (8, 9)], shade("ice", 200))
    else:
        put(img, [(8, 8)], "ice_hi")
        put(img, [(7, 7), (9, 9), (7, 9), (9, 7)], shade("ice", 200))
    return img


def make_mist():
    """Nebelschwaden 64x16: gerasterte Streifen, an den Enden duenner (keine weichen Kanten)."""
    out = []
    for v in range(2):
        img = Image.new("RGBA", (64, 16), CLEAR)
        rng = random.Random(900 + v)
        for row in range(3, 13):
            cy = abs(row - 7.5) / 5
            x0 = rng.randrange(0, 14) + round(cy * 10)
            x1 = 64 - rng.randrange(0, 14) - round(cy * 10)
            for x in range(x0, x1):
                edge = min(x - x0, x1 - 1 - x)
                dens = (1 - cy) * min(1, edge / 10)
                # Raster statt Verlauf
                if dens > .75 or (dens > .45 and (x + row) % 2 == 0) or (dens > .2 and (x + row * 2) % 4 == 0):
                    img.putpixel((x, row), (255, 255, 255, 255))
        out.append(img)
    return out


def make_cave_fx():
    frames, anims = [], {}

    def add(name, fr, fps):
        anims[name] = {"frames": list(range(len(frames), len(frames) + len(fr))), "fps": fps}
        frames.extend(fr)
    add("firefly", [fx_firefly(f) for f in range(4)], 8)
    add("bubble", [fx_bubble(f) for f in range(5)], 7)
    add("sparkle", [fx_sparkle(f) for f in range(4)], 9)
    add("flake", [fx_flake(f) for f in range(2)], 3)
    return strip(frames), anims


# =========================================================== neue Deko 16x16
def deco_icicle():
    img = blank(16, 16)
    for x, ln in ((4, 9), (8, 13), (12, 7)):
        for y in range(ln):
            w = 1 if y < ln * .45 else 0
            for d in range(-w, w + 1):
                put(img, [(x + d, y)], "ice_hi" if d < 0 else "ice" if d == 0 else "ice_lo")
        put(img, [(x, ln)], "ice_hi")
    put(img, [(2, 0), (3, 0), (5, 0), (6, 0), (7, 0), (9, 0), (10, 0), (11, 0), (13, 0)], "ice_lo")
    return img


def deco_ice_block():
    img = blank(16, 16)
    for y in range(8, 16):
        for x in range(3, 13):
            c = "ice_lo"
            if x - 3 + (y - 8) < 5:
                c = "ice"
            if x == 3 or y == 8:
                c = "ice_hi"
            put(img, [(x, y)], c)
    put(img, [(5, 10), (6, 11), (9, 13), (10, 12)], "ice_hi")
    put(img, [(12, 9), (12, 10), (12, 11), (12, 12), (12, 13), (12, 14), (12, 15)], "ice_dk")
    return img


def deco_giant_shroom(f=0):
    img = blank(16, 16)
    for y in range(7, 16):
        put(img, [(7, y)], "pale"); put(img, [(8, y)], "pale_lo")
    for dx in range(-6, 7):
        hh = round(math.sqrt(max(0, 36 - dx * dx)) * .7)
        for dy in range(hh + 1):
            c = "shroom_hi" if dy == hh and abs(dx) < 4 else "shroom" if dy > 0 else "shroom_lo"
            put(img, [(8 + dx, 7 - dy)], c)
    dots = [(5, 5), (9, 4), (11, 6), (7, 3)]
    for i, p in enumerate(dots):
        put(img, [p], "white" if (i + f) % 2 == 0 else "lake_hi")
    return img


def deco_lily(f=0):
    img = blank(16, 16)
    for x in range(2, 14):
        put(img, [(x, 14)], "lake_lo" if (x + f) % 4 else "lake")
    for x in range(4, 11):
        put(img, [(x, 13)], "moss_lo")
    put(img, [(5, 12), (6, 12), (7, 12), (8, 12), (9, 12)], "moss")
    put(img, [(7, 11), (7, 10)], "pink"); put(img, [(6, 11), (8, 11)], "shroom_hi")
    put(img, [(7, 9 - (f % 2))], "white")
    return img


def deco_star_shard(f=0):
    img = blank(16, 16)
    pts = [(8, 4), (7, 5), (8, 5), (9, 5), (6, 6), (7, 6), (8, 6), (9, 6), (10, 6), (7, 7), (8, 7), (9, 7), (8, 8)]
    oy = [0, -1, -1, 0][f]
    for (x, y) in pts:
        c = "star_hi" if (x, y) in ((8, 5), (7, 6)) else "star" if x <= 8 else "star_lo"
        put(img, [(x, y + oy + 3)], c)
    put(img, [(5, 14), (6, 15), (9, 15), (10, 14), (8, 14)], "obs_hi")
    if f % 2 == 0:
        put(img, [(4, 5 + oy), (12, 9 + oy)], "star_hi")
    return img


def deco_ash_pile(f=0):
    img = blank(16, 16)
    for x in range(2, 14):
        hh = round(4 * math.sin((x - 2) / 11 * 3.14))
        for dy in range(hh + 1):
            put(img, [(x, 15 - dy)], "ash_hi" if dy == hh and x < 8 else "ash" if dy >= hh - 1 else "ash_lo")
    put(img, [(6, 13), (9, 14)], "lava" if f == 0 else "lava_hi")
    put(img, [(11, 14)], "lava_lo" if f == 0 else "lava")
    return img


def deco_ribs():
    img = blank(16, 16)
    for i, x in enumerate((3, 7, 11)):
        ln = (9, 12, 8)[i]
        for k in range(ln):
            xx = x + round(2 * math.sin(k / ln * 3.14))
            put(img, [(xx, 15 - k)], "bone" if k % 4 else "bone_hi")
            put(img, [(xx + 1, 15 - k)], "bone_lo")
    return img


def add_cave_deco(sheets):
    frames, rel = [], {}

    def add(name, fr, fps=1):
        rel[name] = (list(range(len(frames), len(frames) + len(fr))), fps)
        frames.extend(fr)
    add("icicle", [deco_icicle()])
    add("ice_block", [deco_ice_block()])
    add("giant_shroom", [deco_giant_shroom(0), deco_giant_shroom(1)], 2)
    add("lily", [deco_lily(f) for f in range(4)], 3)
    add("star_shard", [deco_star_shard(f) for f in range(4)], 4)
    add("ash_pile", [deco_ash_pile(0), deco_ash_pile(1)], 3)
    add("ribs", [deco_ribs()])
    append(sheets, "cave_deco", frames, rel)


def add_round4(sheets):
    add_biome_bg(sheets)
    bm = make_biome_mid()
    sheets["biome_mid"] = (bm[0], MW, MH, bm[1])
    fx = make_cave_fx()
    sheets["cave_fx"] = (fx[0], 16, 16, fx[1])
    mist = make_mist()
    sheets["cave_mist"] = (strip(mist), 64, 16, {"mist_1": {"frames": [0], "fps": 1}, "mist_2": {"frames": [1], "fps": 1}})
    add_cave_deco(sheets)
