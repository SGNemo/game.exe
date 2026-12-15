"""Runde 9 (Grafik "Gemütlich, Ruhm und Endgame").

Ruhmeshalle-Ausbau (Anbauten, Banner, Sockel, Lichtkegel/Konfetti), gemütliche Welt (Laternen, Lichterketten,
Lagerfeuer, Leucht-Halos, Höhlen-Wohnecken), neues Seiten-Biom "Wurzelstube", zweites Plinko-Brett (Kernbrett),
Endgame-Symbole und Kern-Zonen (Glutkern, Leere).
Dateinamen und Maße stehen in assets/README.md (Abschnitt Runde 9).

Wird von make_sprites.main() nach Runde 8 aufgerufen: add_round11(sheets).
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import rgba, strip, rect, halo
from sprites_round1 import blank, put, outline, disc, append
from sprites_round7 import sheet, grid
from sprites_round2 import mix, wput, biome_base, ICON_KEY
from sprites_round4 import mid_blank, shade, col_shape, MW, MH
from sprites_round9 import C, px, blend, hue, star4, OUT
from sprites_round10 import g, center, bottom

TAU = 6.28318

NEW_COLORS = {
    # Kern (Endgame): glühendes Rot-Gold auf fast Schwarz
    "core_hi": "#ffe6a8", "core": "#ff9a3c", "core_lo": "#d2433a", "core_dk": "#5a1426", "core_bk": "#1e0a16",
    # Leere: tiefes Violett mit kaltem Cyan
    "void_hi": "#d8c4ff", "void": "#8a5cff", "void_lo": "#45238f", "void_dk": "#1a0d3a", "void_bk": "#0b0618",
    # gemütlich: warmes Laternenlicht, Stoffe
    "lamp_hi": "#fff2c2", "lamp": "#ffc967", "lamp_lo": "#e08a3a",
    "rug": "#b8494f", "rug_hi": "#e07a6a", "rug_lo": "#6e2638",
    "cloth": "#5a7fc0", "cloth_hi": "#8fb0e8", "cloth_lo": "#34497a",
}
for _k, _v in NEW_COLORS.items():
    M.PALETTE.setdefault(_k, _v)

RAINBOW = ["#ff6a8a", "#ffb35a", "#ffe86a", "#7ff09a", "#6ad8ff", "#a88aff"]


def glow_dot(img, cx, cy, r, col, amax=120):
    """Weicher Leuchtfleck (halbtransparent, nach außen auslaufend)."""
    c = C(col)
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            d = math.hypot(x + .5 - cx, y + .5 - cy) / r
            if d < 1 and 0 <= x < img.width and 0 <= y < img.height:
                a = int(amax * (1 - d) ** 1.6)
                if a > 6:
                    blend(img, x, y, c, a)


def flame(img, x, y, f, big=False):
    """Kleine Flamme mit Fuß bei (x, y), flackert über f."""
    seq = [("torch", "torch_hi", "lamp_hi"), ("torch_lo", "torch", "torch_hi"), ("torch", "lamp_hi", "white"),
           ("torch_lo", "torch_hi", "lamp_hi")][f % 4]
    px(img, x, y, seq[0]); px(img, x, y - 1, seq[1]); px(img, x + (1 if f % 2 else -1) * (f % 3 == 0), y - 2, seq[2], 220)
    if big:
        px(img, x - 1, y, seq[0]); px(img, x + 1, y, seq[0]); px(img, x - 1, y - 1, seq[0], 200)
        px(img, x + 1, y - 1 - f % 2, seq[1], 200); px(img, x, y - 3 - (f % 2), seq[2], 160)


# =========================================================== Ruhmeshalle-Ausbau (Bestellung Ruhmeshalle-Thread)
def fame_wing(side, f):
    """32x40 Seitenflügel: niedriger Marmor-Anbau mit Säule, Dach, zwei warm leuchtenden Bogenfenstern."""
    W, H = 32, 40
    img = blank(W, H)
    # Stufen/Sockel
    rect(img, 0, 36, 30, 39, OUT); rect(img, 0, 37, 29, 38, C("marble_lo")); rect(img, 0, 37, 29, 37, C("marble"))
    # Wand
    rect(img, 0, 18, 28, 36, OUT); rect(img, 0, 19, 27, 35, C("marble")); rect(img, 0, 19, 27, 19, C("marble_hi"))
    for y in range(22, 35, 4):   # Mauerfugen
        for x in range(0, 27):
            if (x + (y // 4) * 3) % 9 == 0:
                px(img, x, y, "marble_lo")
    # Dach (Pultdach, steigt zur Halle hin an; Halle liegt bei 'right' links)
    for x in range(0, 31):
        top = 9 + round(x * 7 / 30)
        rect(img, x, top, x, 18, OUT)
        if x < 30:
            for y in range(top + 1, 18):
                px(img, x, y, "velvet" if (y - top) % 3 else "velvet_lo")
            px(img, x, top + 1, "velvet_hi")
            if x % 3 == 0:
                px(img, x, 17, "gold")
    # kleine Girlande unter der Traufe
    for x in range(2, 22, 2):
        px(img, x, 20 + (x // 2) % 2, "moss_lo")
    px(img, 11, 21, "gold_hi")
    # Säule an der Außenseite (rechts im Bild, wird für 'left' gespiegelt)
    cx = 26
    rect(img, cx - 2, 18, cx + 2, 36, OUT); rect(img, cx - 1, 19, cx + 1, 35, C("marble"))
    for y in range(19, 36):
        px(img, cx - 1, y, "marble_hi"); px(img, cx + 1, y, "marble_lo")
    rect(img, cx - 3, 17, cx + 3, 18, OUT); rect(img, cx - 2, 17, cx + 2, 17, C("marble_hi"))
    # zwei Bogenfenster mit warmem Licht (flackert)
    fl = [("lamp", "lamp_hi"), ("lamp_lo", "lamp"), ("lamp", "lamp_hi"), ("lamp", "white")][f % 4]
    for wx in (4, 13):
        rect(img, wx - 1, 22, wx + 6, 32, OUT)
        rect(img, wx, 24, wx + 5, 31, C(fl[0]))
        rect(img, wx + 1, 23, wx + 4, 23, C(fl[0]))
        px(img, wx, 23, OUT); px(img, wx + 5, 23, OUT)
        rect(img, wx + 1, 25, wx + 2, 27, C(fl[1]))
        rect(img, wx, 28, wx + 5, 28, OUT); rect(img, wx + 2 + (wx == 13), 24, wx + 2 + (wx == 13), 31, OUT)
        # Silhouette im Fenster: kleine Statue/Porträt
        if wx == 4:
            px(img, wx + 4, 30, "gold_lo"); px(img, wx + 4, 29, "gold_lo")
        else:
            rect(img, wx + 4, 29, wx + 5, 31, C("velvet_lo"))
        rect(img, wx - 1, 32, wx + 6, 33, OUT); rect(img, wx, 32, wx + 5, 32, C("marble_hi"))
        # Lichtschein unter dem Fenster
        for k in range(3):
            blend(img, wx + 1 + k * 2, 34, C("lamp"), 60 + (f % 2) * 20)
    if side == "left":
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    return img


def fame_tower(f):
    """32x40 schmaler Turm (mittig): Marmor, goldene Kuppel, funkelnder Stern."""
    W, H = 32, 40
    img = blank(W, H)
    x0, x1 = 10, 21
    rect(img, x0 - 2, 36, x1 + 2, 39, OUT); rect(img, x0 - 1, 37, x1 + 1, 38, C("marble_lo"))
    rect(img, x0 - 1, 37, x1 + 1, 37, C("marble"))
    rect(img, x0, 14, x1, 36, OUT); rect(img, x0 + 1, 15, x1 - 1, 35, C("marble"))
    for y in range(15, 36):
        px(img, x0 + 1, y, "marble_hi"); px(img, x1 - 1, y, "marble_lo")
    # Gesims-Ringe
    for y in (20, 28):
        rect(img, x0 - 1, y, x1 + 1, y + 1, OUT); rect(img, x0, y, x1, y, C("marble_hi"))
    # Fenster mit Licht
    fl = ("lamp_hi", "lamp", "lamp_hi", "white")[f % 4]
    rect(img, 14, 22, 17, 26, OUT); rect(img, 15, 23, 16, 26, C("lamp")); px(img, 15, 23, fl)
    rect(img, 14, 30, 17, 35, OUT); rect(img, 15, 31, 16, 35, C("velvet_lo")); px(img, 15, 31, "gold")
    # Uhr/Medaillon
    disc(img, 15.5, 17.5, 2.6, "outline"); disc(img, 15.5, 17.5, 1.8, "gold"); px(img, 15, 17, "gold_hi")
    # Kuppel
    for y in range(7, 14):
        w = round(math.sqrt(max(0, 1 - ((13.5 - y) / 7) ** 2)) * 7)
        rect(img, 16 - w - 1, y, 15 + w + 1, y, OUT)
        if w > 0:
            rect(img, 16 - w, y, 15 + w, y, C("gold"))
            px(img, 16 - w, y, "gold_hi"); px(img, 15 + w, y, "gold_lo")
            if y > 9:
                px(img, 13, y, "gold_hi")
    rect(img, x0 - 1, 13, x1 + 1, 13, OUT)
    # Spitze + Stern
    px(img, 15, 6, "gold_lo"); px(img, 15, 5, "gold_lo"); px(img, 16, 6, "gold_lo"); px(img, 16, 5, "gold_lo")
    size = (1, 2, 3, 2)[f % 4]
    star4(img, 15, 2, size, C("gold_hi"), C("white"))
    if f % 4 == 2:
        glow_dot(img, 15.5, 2.5, 5, "gold_hi", 90)
    return img


BANNERS = {"erster": "#ffe08a", "meister": "#ffd166", "grossmeister": "#8ae8ff", "legende": "rainbow",
           "boss": "#ff7a7a", "held": "#9fe3a0", "kernbrecher": "#ff9a5a"}
BANNER_SYM = {
    "erster": [".k.", "kk.", ".k.", "kkk"],                  # "1"
    "meister": ["k.k", "kkk", "kkk", ".k."],                 # Krone klein
    "grossmeister": ["kkk", "k.k", "kkk", ".k."],            # Pokal
    "legende": [".k.", "kkk", ".k.", "k.k"],                 # Stern
    "boss": ["kkk", "k.k", "kkk", "k.k"],                    # Schädel
    "held": ["..k", ".k.", "k..", "kk."],                    # Schwert
    "kernbrecher": [".k.", "k.k", "k.k", ".k."],             # Kern-Ring
}


def _shade_hex(hx, t):
    r, gg, b = int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16)
    if t > 0:
        return (int(r + (255 - r) * t), int(gg + (255 - gg) * t), int(b + (255 - b) * t), 255)
    return (int(r * (1 + t)), int(gg * (1 + t)), int(b * (1 + t)), 255)


def fame_banner(kind, f):
    """8x20 Banner: Stange oben, Fahne hängt und weht (Spalten-Welle), Schwalbenschwanz, kleines Symbol."""
    img = blank(8, 20)
    rect(img, 0, 0, 7, 1, OUT); rect(img, 1, 0, 6, 0, C("gold")); px(img, 0, 0, "gold_hi"); px(img, 7, 0, "gold_lo")
    col = BANNERS[kind]
    for x in range(1, 7):
        off = round(math.sin(f / 4 * TAU + x * .9) * .9)
        top, bot = 2, 16 + off + (1 if x in (1, 6) else 0) - (1 if x in (3, 4) else 0)
        for y in range(top, bot + 1):
            if col == "rainbow":
                base = RAINBOW[(y - 2 + f) // 2 % len(RAINBOW)]
            else:
                base = col
            t = .25 if x == 1 else (-.35 if x == 6 else (.0 if (x + f) % 3 else .12))
            c = _shade_hex(base, t)
            img.putpixel((x, y), c)
        img.putpixel((x, bot + 1), OUT)
        if x in (1, 6):
            for y in range(2, bot + 1):
                if x == 1:
                    img.putpixel((0, y), OUT)
                else:
                    img.putpixel((7, y), OUT)
    # Goldborte unten
    for x in range(1, 7):
        for y in range(19, 1, -1):
            if img.getpixel((x, y))[:3] == OUT[:3] and img.getpixel((x, y - 1))[3] and img.getpixel((x, y - 1))[:3] != OUT[:3]:
                img.putpixel((x, y - 1), C("gold"))
                break
    sym = BANNER_SYM[kind]
    off = round(math.sin(f / 4 * TAU + 3 * .9) * .5)
    for yy, row in enumerate(sym):
        for xx, ch in enumerate(row):
            if ch == "k":
                px(img, 2 + xx, 5 + yy + off, _shade_hex(col, -.6) if col != "rainbow" else "white")
    return img


def fame_pedestal(kind, f=0):
    """24x12 Sockel: Platte, Körper mit Zierleiste, Fuß."""
    img = blank(24, 12)
    if kind == "legend":
        hi, md, lo = (None, None, None)
    cols = {"stone": ("stone_hi", "stone", "stone_lo"), "bronze": ("bronze_hi", "bronze", "bronze_lo"),
            "gold": ("gold_hi", "gold", "gold_lo"), "legend": ("marble_hi", "marble", "marble_lo")}[kind]
    hi, md, lo = cols
    rect(img, 1, 0, 22, 2, OUT); rect(img, 2, 1, 21, 1, C(hi))
    rect(img, 3, 2, 20, 9, OUT); rect(img, 4, 3, 19, 8, C(md))
    for y in range(3, 9):
        px(img, 4, y, hi); px(img, 19, y, lo)
    rect(img, 1, 9, 22, 11, OUT); rect(img, 2, 10, 21, 10, C(lo))
    # Zierleiste
    for x in range(5, 19):
        if kind == "legend":
            c = RAINBOW[(x + f) % len(RAINBOW)]
            px(img, x, 5, c); px(img, x, 6, RAINBOW[(x + f + 1) % len(RAINBOW)])
        elif x % 3 == 0:
            px(img, x, 5, hi); px(img, x, 6, lo)
    if kind == "gold":
        px(img, 11, 4, "white"); px(img, 12, 4, "gold_hi")
    if kind == "legend":
        sx = 4 + (f * 3) % 16
        star4(img, sx, 1, 1, C("void_hi"), C("white"))
    return img


def fame_spotlight(f):
    """32x48 weicher Lichtkegel von oben mit schwebendem Staub (halbtransparent)."""
    img = blank(32, 48)
    for y in range(48):
        w = 3 + y * 11 / 47
        a_row = 70 * (1 - y / 60)
        for x in range(32):
            d = abs(x + .5 - 16) / w
            if d < 1:
                a = int(a_row * (1 - d ** 2) * (0.85 + .15 * math.sin(f / 6 * TAU + y * .2)))
                if a > 4:
                    img.putpixel((x, y), C("lamp_hi", a))
    rng = random.Random(77)
    for i in range(10):
        x0, y0, sp = rng.randrange(10, 22), rng.randrange(48), rng.random() * TAU
        y = (y0 + f * 2) % 48
        x = round(x0 + math.sin(sp + f) * 1.5)
        if abs(x - 16) < 3 + y * 11 / 47:
            px(img, x, y, "white", 170 if i % 3 else 230)
    return img


def fame_confetti(f):
    """32x48 Konfetti-Regen (8 Frames, einmal abspielbar): fällt, dreht, wird dünner."""
    img = blank(32, 48)
    rng = random.Random(4242)
    cols = ["gold_hi", "pink", "teal", "violet_hi", "moss_hi", "clay_hi", "white"]
    for i in range(34):
        x0, delay, vy = rng.randrange(1, 31), rng.random() * 3, 5 + rng.random() * 4
        t = f - delay
        if t < 0:
            continue
        y = round(t * vy) - 2 + rng.randrange(12)
        x = round(x0 + math.sin(t * 1.3 + i) * 2)
        if not (0 <= y < 48):
            continue
        a = 255 if f < 6 else (180 if f == 6 else 110)
        c = cols[i % len(cols)]
        if (i + f) % 3 == 0:
            px(img, x, y, c, a); px(img, x + 1, y, c, a)
        elif (i + f) % 3 == 1:
            px(img, x, y, c, a); px(img, x, y + 1, c, a)
        else:
            px(img, x, y, c, a)
    return img


def add_fame2(sheets):
    fr, an = [], {}
    for name, fn in (("left", lambda f: fame_wing("left", f)), ("right", lambda f: fame_wing("right", f)),
                     ("tower", fame_tower)):
        an[name] = (range(len(fr), len(fr) + 4), 4 if name != "tower" else 6)
        fr += [fn(f) for f in range(4)]
    sheets["fame_wing"] = sheet(fr, 32, 40, an)
    fr, an = [], {}
    for kind in BANNERS:
        an[kind] = (range(len(fr), len(fr) + 4), 6)
        fr += [fame_banner(kind, f) for f in range(4)]
    sheets["fame_banner"] = sheet(fr, 8, 20, an)
    fr = [fame_pedestal(k) for k in ("stone", "bronze", "gold")] + [fame_pedestal("legend", f) for f in range(6)]
    sheets["fame_pedestal"] = sheet(fr, 24, 12, {"stone": ([0], 1), "bronze": ([1], 1), "gold": ([2], 1),
                                                 "legend": (range(3, 9), 8)})
    fr = [fame_spotlight(f) for f in range(6)] + [fame_confetti(f) for f in range(8)]
    sheets["fame_fx"] = sheet(fr, 32, 48, {"spotlight": (range(6), 6), "confetti": (range(6, 14), 10)})



# =========================================================== Gemütliche Welt (Atmosphäre-Thread)
def lantern_body(img, x, y, f, col="metal_lo"):
    """Kleine Laterne (5x7) mit Oberkante bei y, Mitte x; leuchtet warm."""
    fl = [("lamp", "lamp_hi"), ("lamp_lo", "lamp"), ("lamp", "white"), ("lamp", "lamp_hi")][f % 4]
    rect(img, x - 2, y, x + 2, y + 6, OUT)
    rect(img, x - 1, y + 1, x + 1, y + 5, C(fl[0]))
    px(img, x, y + 3, fl[1]); px(img, x, y + 2, fl[1])
    rect(img, x - 2, y, x + 2, y, C(col)); rect(img, x - 2, y + 6, x + 2, y + 6, C(col))
    px(img, x, y - 1, col)


def cozy_lantern_hang(f):
    img = blank(16, 16)
    glow_dot(img, 8, 10, 7 + (f % 2), "lamp", 60)
    for y in range(0, 5):
        px(img, 8, y, "metal_lo" if y % 2 else "metal")
    rect(img, 6, 4, 10, 4, C("metal"))
    lantern_body(img, 8, 6, f)
    return img


def cozy_string_lights(f):
    img = blank(16, 16)
    cols = ["lamp", "pink", "teal_hi", "moss_hi", "lamp_hi"]
    pts = []
    for x in range(16):
        y = 3 + round(math.sin(x / 15 * math.pi) * 4)
        px(img, x, y, "wood_lo"); pts.append(y)
    for i, x in enumerate((2, 6, 10, 14)):
        on = (i + f) % 4 != 0
        c = cols[(i + f // 2) % len(cols)]
        y = pts[x] + 1
        if on:
            glow_dot(img, x + .5, y + 1.5, 3.2, c, 80)
        px(img, x, y, c if on else "stone_lo"); px(img, x, y + 1, c if on else "stone")
        if on:
            px(img, x, y + 1, "white", 180)
    return img


def cozy_candle_jar(f):
    img = blank(16, 16)
    glow_dot(img, 8, 9, 6 + f % 2, "lamp", 70)
    rect(img, 5, 8, 10, 15, OUT); rect(img, 6, 9, 9, 14, C("sky_lo", 150))
    rect(img, 6, 11, 9, 14, C("pale_hi")); px(img, 6, 11, "white")
    px(img, 7, 10, "outline")
    flame(img, 7, 9, f)
    rect(img, 5, 7, 10, 7, C("wood"))
    px(img, 9, 9, "white", 150)
    return img


def cozy_flower_pot(v):
    img = blank(16, 16)
    pot = [("clay", "clay_lo"), ("sky", "sky_lo"), ("pale", "pale_lo"), ("pink", "pink_lo")][v]
    rect(img, 4, 10, 11, 15, OUT); rect(img, 5, 11, 10, 14, C(pot[0])); rect(img, 5, 14, 10, 14, C(pot[1]))
    rect(img, 4, 10, 11, 10, C(pot[0])); px(img, 5, 12, "white", 140)
    flowers = [("pink", "pink_hi"), ("gold", "gold_hi"), ("violet", "violet_hi"), ("teal", "teal_hi")][v]
    rng = random.Random(90 + v)
    for k in range(3 + v % 2):
        x = 5 + rng.randrange(6); top = 3 + rng.randrange(4)
        for y in range(top + 1, 10):
            px(img, x, y, "moss_lo" if y % 2 else "moss")
        if v == 2:   # Lavendel: Ähren
            for y in range(top, top + 3):
                px(img, x, y, flowers[0] if y % 2 else flowers[1])
        else:
            for (dx, dy) in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                px(img, x + dx, top + dy, flowers[0])
            px(img, x, top, flowers[1] if v != 1 else "clay")
    px(img, 4, 9, "moss"); px(img, 11, 8, "moss_lo")
    return img


def cozy_cat_sleep(f):
    """Zusammengerollte, getigerte Katze auf einem Kissen, atmet, kleine Zzz."""
    img = blank(16, 16)
    rect(img, 1, 13, 14, 15, OUT); rect(img, 2, 14, 13, 14, C("cloth")); rect(img, 2, 13, 13, 13, C("cloth_hi"))
    br = (0, 0, 1, 0)[f]
    top = 8 - br
    # Körper: Halb-Oval
    for y in range(top, 14):
        t = (y - top) / max(1, 13 - top)
        w = round(5.5 * math.sqrt(max(0, 1 - (1 - t) ** 2 * .9)))
        for x in range(7 - w, 8 + w):
            c = "clay" if (x + y // 2) % 4 else "clay_lo"
            px(img, x, y, c)
        px(img, 7 - w - 1, y, "outline"); px(img, 8 + w, y, "outline")
    rect(img, 3, top - 1, 11, top - 1, OUT)
    for x in range(4, 10):
        px(img, x, top, "clay_hi")
    # Kopf vorne rechts, Ohren
    hx, hy = 10, top + 1
    rect(img, hx - 1, hy, hx + 4, hy + 4, OUT); rect(img, hx, hy + 1, hx + 3, hy + 3, C("clay"))
    px(img, hx, hy - 1, "outline"); px(img, hx + 3, hy - 1, "outline"); px(img, hx, hy, "clay_lo"); px(img, hx + 3, hy, "clay_lo")
    px(img, hx + 1, hy + 2, "outline"); px(img, hx + 3, hy + 2, "outline"); px(img, hx + 2, hy + 3, "pink")
    # Schwanz vorne herum
    for x in range(3, 10):
        px(img, x, 12, "clay_lo" if x % 2 else "clay_hi")
    if f in (1, 2, 3):
        zx, zy = 13, 6 - f
        for (dx, dy) in ((0, 0), (1, 0), (1, 1), (0, 2), (1, 2)):
            px(img, zx + dx, zy + dy, "white", 210)
    return img


def cozy_mug_steam(f):
    img = blank(16, 16)
    rect(img, 4, 9, 10, 15, OUT); rect(img, 5, 10, 9, 14, C("rug_hi")); rect(img, 5, 14, 9, 14, C("rug"))
    px(img, 5, 11, "white", 160); rect(img, 5, 10, 9, 10, C("choco"))
    rect(img, 11, 10, 12, 13, OUT); px(img, 11, 11, "rug_hi"); px(img, 11, 12, "rug_hi")
    px(img, 7, 12, "white")   # Herzchen-Punkt
    for k in range(3):
        y = 8 - ((f * 2 + k * 3) % 8)
        x = 6 + k + round(math.sin((y + k) * .9))
        px(img, x, y, "white", 150 - y * 6)
    return img


def cozy_firefly_jar(f):
    img = blank(16, 16)
    glow_dot(img, 8, 10, 6, "moss_hi", 50 + (f % 2) * 20)
    rect(img, 4, 6, 11, 15, OUT); rect(img, 5, 7, 10, 14, C("sky_lo", 120))
    rect(img, 5, 5, 10, 6, C("wood")); rect(img, 4, 4, 11, 4, OUT)
    px(img, 5, 8, "white", 140); px(img, 5, 9, "white", 100)
    pos = [(7, 9), (9, 12), (6, 13), (8, 11)]
    for i, (x, y) in enumerate(pos):
        if (i + f) % 3:
            dx = (f + i) % 2
            px(img, x + dx, y, "moss_hi"); blend(img, x + dx + 1, y, C("moss_hi"), 90)
    return img


def cozy_birds_wire(f):
    """Zwei runde Vögelchen auf einem Draht, hüpfen abwechselnd."""
    img = blank(16, 16)
    for x in range(16):
        px(img, x, 11 + (1 if 4 < x < 11 else 0), "stone_lo")
    for i, (x, col) in enumerate(((1, ("clay", "clay_lo", "pale_hi")), (9, ("sky", "sky_lo", "pale_hi")))):
        hop = 1 if (f + i * 2) % 4 == 0 else 0
        y = 5 - hop + (1 if 4 < x + 3 < 11 else 0)
        b = g([".kkkk..", "kaaaak.", "kabaaak", "kaaaaak", ".kAAAk.", "..k.k.."], a=col[0], A=col[1], b="outline")
        if i == 0:
            b = b.transpose(Image.FLIP_LEFT_RIGHT)
        img.alpha_composite(b, (x, y))
        bx = x + (6 if i else -1) if i else x
        px(img, x + 6 if i else x, y + 2, "gold")   # Schnabel
        px(img, x + 3, y + 3, col[2])   # Brust
    return img


def cozy_wind_spinner(f):
    img = blank(16, 16)
    rect(img, 7, 8, 8, 15, C("wood")); px(img, 7, 15, "wood_lo")
    cols = ["pink", "gold", "teal", "violet"]
    for i in range(4):
        a = f * TAU / 8 + i * TAU / 4
        for r in range(1, 5):
            x = round(7.5 + math.cos(a) * r); y = round(6 + math.sin(a) * r * .9)
            px(img, x, y, cols[i])
            x2 = round(7.5 + math.cos(a + .35) * r); y2 = round(6 + math.sin(a + .35) * r * .9)
            if r > 2:
                px(img, x2, y2, cols[i])
    px(img, 7, 6, "white"); px(img, 8, 6, "outline")
    return img


def cozy_mushroom_lamp(f):
    img = blank(16, 16)
    glow_dot(img, 8, 8, 7, "teal_hi", 55 + (f % 2) * 25)
    rect(img, 7, 9, 8, 15, C("pale")); px(img, 7, 15, "pale_lo"); px(img, 8, 12, "pale_lo")
    cap = ["...kkkkkk...", ".kkttttttkk.", "kttwtttttTtk", "kttttwtttTTk", "kkkkkkkkkkkk"]
    img.alpha_composite(g(cap, t="teal" if f % 2 else "teal_hi", T="teal_lo"), (2, 4))
    if f == 2:
        star4(img, 12, 3, 1, C("teal_hi"), C("white"))
    return img


def cozy_depth_sign(v):
    img = blank(16, 16)
    px(img, 7 + v, 0, "metal"); px(img, 7 + v, 1, "metal_lo"); px(img, 4, 3, "metal_lo"); px(img, 11, 3, "metal_lo")
    px(img, 5, 2, "metal_lo"); px(img, 10, 2, "metal_lo"); px(img, 6, 1, "metal_lo"); px(img, 9, 1, "metal_lo")
    rect(img, 1, 3, 14, 11, OUT)
    rect(img, 2, 4, 13, 10, C("wood" if v == 0 else "toast"))
    for y in (5, 8):
        for x in range(2, 14):
            if (x + y) % 5 == 0:
                px(img, x, y, "wood_lo" if v == 0 else "toast_lo")
    px(img, 2, 4, "toast_hi"); px(img, 3, 4, "toast_hi")
    px(img, 2, 10, "wood_lo"); px(img, 13, 10, "wood_lo")
    if v == 1:   # kleine Laterne am Schild
        px(img, 14, 12, "metal"); px(img, 14, 13, "lamp"); px(img, 14, 14, "lamp_lo")
    return img


def cozy_roots_hang(v):
    img = blank(16, 16)
    rng = random.Random(500 + v)
    for k in range(2 + v % 3):
        x = rng.randrange(2, 14); ln = rng.randrange(6, 15)
        for y in range(ln):
            px(img, x, y, "wood_lo" if y % 3 else "wood")
            if rng.random() < .3:
                x += rng.choice((-1, 1))
                x = max(0, min(15, x))
        if v == 3:
            px(img, x, ln, "moss_hi")
    for x in range(16):
        if rng.random() < .5:
            px(img, x, 0, "dirt_dk")
    return img


def cozy_grass_lip(v):
    img = blank(16, 16)
    rng = random.Random(600 + v)
    for x in range(16):
        ln = 1 + rng.randrange(2 + v)
        for y in range(ln):
            px(img, x, y, "grass" if y < ln - 1 else "grass_lo")
        px(img, x, 0, "grass_hi")
        if v >= 2 and rng.random() < .18:
            px(img, x, ln, "pink" if v == 2 else "gold")
    return img


COZY = {
    "lantern_hang": ([cozy_lantern_hang(f) for f in range(4)], 4),
    "string_lights": ([cozy_string_lights(f) for f in range(4)], 3),
    "candle_jar": ([cozy_candle_jar(f) for f in range(4)], 6),
    "flower_pot": ([cozy_flower_pot(v) for v in range(4)], 0),
    "cat_sleep": ([cozy_cat_sleep(f) for f in range(4)], 2),
    "mug_steam": ([cozy_mug_steam(f) for f in range(4)], 4),
    "firefly_jar": ([cozy_firefly_jar(f) for f in range(4)], 3),
    "birds_wire": ([cozy_birds_wire(f) for f in range(4)], 3),
    "wind_spinner": ([cozy_wind_spinner(f) for f in range(4)], 6),
    "mushroom_lamp": ([cozy_mushroom_lamp(f) for f in range(4)], 2),
    "depth_sign": ([cozy_depth_sign(v) for v in range(2)], 0),
    "roots_hang": ([cozy_roots_hang(v) for v in range(4)], 0),
    "grass_lip": ([cozy_grass_lip(v) for v in range(4)], 0),
}


def stone_ring(img, cx, y, w):
    for i, x in enumerate(range(cx - w, cx + w + 1, 3)):
        rect(img, x, y, x + 2, y + 2, OUT); rect(img, x, y, x + 1, y + 1, C("stone_hi" if i % 2 else "stone"))


def fire(img, cx, by, f, size=1.0):
    """Lagerfeuer-Flammen (mehrere Zungen), Fuß bei by."""
    rng = random.Random(f)
    for k in range(-2, 3):
        h = int((6 + (2 - abs(k)) * 3 + ((f + k) % 3)) * size)
        for y in range(h):
            t = y / max(1, h)
            c = "lamp_hi" if t < .3 and abs(k) < 1 else ("lamp" if t < .4 else ("torch_hi" if t < .6 else ("torch" if t < .85 else "torch_lo")))
            x = cx + k * 2 + round(math.sin(y * .6 + f * 1.7 + k) * .8 * t * 2)
            px(img, x, by - y, c); px(img, x + 1, by - y, c if t > .2 else "lamp_hi")
    for i in range(3):   # Funken
        sy = by - 12 - ((f * 3 + i * 5) % 10)
        px(img, cx - 2 + i * 2 + (f + i) % 2, sy, "lamp_hi", 220 - (by - sy) * 6)


def logs(img, cx, by):
    rect(img, cx - 6, by - 1, cx + 6, by + 1, OUT); rect(img, cx - 5, by, cx + 5, by, C("wood"))
    rect(img, cx - 4, by - 2, cx + 4, by - 2, OUT); rect(img, cx - 3, by - 2, cx + 3, by - 2, C("wood_lo"))
    px(img, cx - 5, by, "pale"); px(img, cx + 5, by, "pale")


def big_campfire(f):
    img = blank(32, 32)
    glow_dot(img, 16, 22, 15, "torch", 70 + (f % 3) * 10)
    stone_ring(img, 16, 27, 8)
    logs(img, 16, 26)
    fire(img, 15, 24, f)
    return img


def big_lantern_line(f):
    img = blank(32, 32)
    for x0 in (1, 29):   # Pfosten
        rect(img, x0, 8, x0 + 1, 31, C("wood")); px(img, x0 + 1, 8, "wood_lo")
        rect(img, x0 - 1, 7, x0 + 2, 7, OUT)
    pts = {}
    for x in range(2, 30):
        y = 8 + round(math.sin((x - 2) / 27 * math.pi) * 6)
        px(img, x, y, "outline"); pts[x] = y
    cols = ["lamp", "pink", "lamp", "teal_hi", "lamp"]
    for i, x in enumerate((6, 11, 16, 21, 26)):
        y = pts[x] + 1
        c = cols[i]
        sway = round(math.sin(f / 4 * TAU + i))
        glow_dot(img, x + .5 + sway * .5, y + 4, 5, c, 70)
        px(img, x, y, "outline")
        rect(img, x - 1 + (sway > 0), y + 1, x + 1 + (sway > 0), y + 4, OUT)
        rect(img, x + (sway > 0), y + 2, x + (sway > 0), y + 3, C(c))
        if (i + f) % 4 == 0:
            px(img, x + (sway > 0), y + 2, "white")
    return img


def big_tea_stand(f):
    img = blank(32, 32)
    # Tisch
    rect(img, 4, 20, 27, 22, OUT); rect(img, 5, 20, 26, 21, C("wood")); rect(img, 5, 20, 26, 20, C("toast_hi"))
    for x in (6, 24):
        rect(img, x, 22, x + 1, 31, C("wood_lo"))
    # Tischdecke-Zipfel
    for x in range(5, 27, 2):
        px(img, x, 22, "rug_hi"); px(img, x + 1, 23, "rug")
    # Markise
    for x in range(3, 29):
        c = "rug_hi" if (x // 3) % 2 else "pale_hi"
        for y in range(4, 8):
            px(img, x, y, c)
        px(img, x, 8 if (x % 3) else 9, c)
    rect(img, 3, 3, 28, 3, OUT)
    for x in (4, 27):
        rect(img, x, 9, x, 20, C("wood_lo"))
    # Kanne + Tassen
    rect(img, 9, 15, 14, 19, OUT); rect(img, 10, 16, 13, 19, C("teal")); px(img, 10, 16, "teal_hi")
    px(img, 15, 16, "teal"); px(img, 16, 15, "teal"); rect(img, 11, 14, 12, 14, OUT)
    for x in (18, 22):
        rect(img, x, 17, x + 2, 19, OUT); rect(img, x, 18, x + 2, 19, C("pale_hi"))
    for k in range(2):
        y = 12 - ((f * 2 + k * 4) % 7)
        px(img, 11 + k + round(math.sin(y)), y, "white", 140)
    # Lampe an der Markise
    lantern_body(img, 16, 10, f)
    return img


def big_bench_lamp(f):
    img = blank(32, 32)
    glow_dot(img, 24, 12, 11, "lamp", 60 + (f % 2) * 15)
    rect(img, 23, 10, 24, 31, C("metal_lo")); px(img, 23, 10, "metal")
    rect(img, 21, 6, 26, 6, OUT); lantern_body(img, 24, 6, f)
    # Bank
    rect(img, 2, 22, 19, 23, OUT); rect(img, 3, 22, 18, 22, C("wood"))
    rect(img, 2, 17, 19, 18, OUT); rect(img, 3, 17, 18, 17, C("wood"))
    for x in (4, 17):
        rect(img, x, 18, x, 31, C("wood_lo"))
    # Kissen + Buch
    rect(img, 5, 20, 9, 21, C("cloth")); px(img, 5, 20, "cloth_hi")
    rect(img, 13, 21, 16, 21, C("rug")); px(img, 13, 20, "pale_hi"); px(img, 14, 20, "pale_hi")
    return img


def big_bonfire_seats(f):
    img = blank(32, 32)
    glow_dot(img, 16, 22, 16, "torch", 75)
    # Baumstamm-Sitze links und rechts
    for x0 in (0, 24):
        rect(img, x0, 25, x0 + 7, 30, OUT); rect(img, x0 + 1, 26, x0 + 6, 29, C("wood"))
        rect(img, x0 + 1, 26, x0 + 6, 26, C("toast_hi"))
        disc(img, x0 + 1.5 if x0 else x0 + 6.5, 27.5, 1.6, "pale")
    stone_ring(img, 16, 28, 5)
    logs(img, 16, 27)
    fire(img, 15, 25, f, .8)
    # Stock mit Marshmallow über dem Feuer
    for i in range(7):
        px(img, 25 - i, 22 - i // 2, "wood_lo")
    px(img, 18, 18, "pale_hi"); px(img, 17, 18, "pale_hi" if f % 2 else "toast")
    return img


COZY_BIG = {
    "campfire": ([big_campfire(f) for f in range(6)], 8),
    "lantern_line": ([big_lantern_line(f) for f in range(4)], 3),
    "tea_stand": ([big_tea_stand(f) for f in range(4)], 4),
    "bench_lamp": ([big_bench_lamp(f) for f in range(4)], 3),
    "bonfire_seats": ([big_bonfire_seats(f) for f in range(6)], 8),
}


def light_glow(col, f):
    """32x32 weicher Leucht-Halo zum additiven Zeichnen (pulsiert leicht)."""
    img = blank(32, 32)
    r = 15 - (0, 1, 2, 1)[f] * .7
    amax = (150, 140, 128, 140)[f]
    c = C(col)
    for y in range(32):
        for x in range(32):
            d = math.hypot(x + .5 - 16, y + .5 - 16) / r
            if d < 1:
                a = int(amax * (1 - d) ** 2)
                # leichte Pixel-Stufen statt glattem Verlauf
                a = (a // 16) * 16
                if a:
                    img.putpixel((x, y), c[:3] + (a,))
    return img


def add_cozy(sheets):
    fr, an = [], {}
    for name, (imgs, fps) in COZY.items():
        an[name] = (range(len(fr), len(fr) + len(imgs)), fps)
        fr += imgs
    sheets["cozy"] = sheet(fr, 16, 16, an)
    fr, an = [], {}
    for name, (imgs, fps) in COZY_BIG.items():
        an[name] = (range(len(fr), len(fr) + len(imgs)), fps)
        fr += imgs
    sheets["cozy_big"] = sheet(fr, 32, 32, an)
    fr, an = [], {}
    for name, col in (("warm", "lamp"), ("cool", "sky_hi"), ("pink", "pink_hi"), ("moss", "moss_hi"),
                      ("core", "core"), ("void", "void")):
        an[name] = (range(len(fr), len(fr) + 4), 4)
        fr += [light_glow(col, f) for f in range(4)]
    sheets["light_glow"] = sheet(fr, 32, 32, an)



# =========================================================== Höhlen-Wohnecken + Seiten-Biom "Wurzelstube"
def d_lantern_wall(f):
    img = blank(16, 16)
    glow_dot(img, 9, 8, 7, "lamp", 70 + (f % 2) * 15)
    rect(img, 2, 6, 6, 6, C("metal_lo")); rect(img, 2, 5, 2, 7, C("metal"))   # Wandhaken
    px(img, 6, 5, "metal_lo"); px(img, 7, 4, "metal_lo"); px(img, 8, 4, "metal_lo")
    lantern_body(img, 9, 6, f)
    return img


def d_miner_tent():
    img = blank(16, 16)
    for y in range(4, 15):
        w = (y - 4) * 7 // 10
        for x in range(8 - w, 8 + w + 1):
            c = "cloth" if x < 8 else "cloth_lo"
            if (x + y) % 5 == 0:
                c = "cloth_hi" if x < 8 else "cloth"
            px(img, x, y, c)
    for y in range(9, 15):   # Eingang
        w = (y - 9) // 2
        for x in range(8 - w, 8 + w + 1):
            px(img, x, y, "night")
    px(img, 8, 3, "wood"); px(img, 8, 2, "wood"); px(img, 9, 2, "rug_hi"); px(img, 10, 2, "rug")   # Wimpel
    rect(img, 1, 15, 14, 15, C("wood_lo"))
    outline(img)
    px(img, 8, 13, "lamp")
    return img


def d_tea_kettle(f):
    img = blank(16, 16)
    glow_dot(img, 8, 14, 5, "torch", 70)
    rect(img, 4, 7, 11, 12, OUT); rect(img, 5, 8, 10, 11, C("metal")); rect(img, 5, 8, 6, 9, C("metal_hi"))
    rect(img, 6, 6, 9, 6, OUT); rect(img, 7, 5, 8, 5, C("metal_lo"))
    px(img, 12, 8, "metal_lo"); px(img, 13, 7, "metal_lo")   # Ausguss
    for x in range(5, 11):
        px(img, x, int(4 + abs(x - 7.5) // 2), "metal_lo")
    rect(img, 4, 14, 11, 15, OUT); rect(img, 5, 15, 10, 15, C("wood"))
    flame(img, 6, 13, f); flame(img, 9, 13, f + 1)
    for k in range(2):
        y = 6 - ((f * 2 + k * 3) % 6)
        px(img, 14 - (y % 2), y, "white", 150)
    return img


def d_rug(v):
    img = blank(16, 16)
    a, b = [("rug", "lamp"), ("cloth", "pale_hi")][v]
    rect(img, 1, 12, 14, 15, OUT)
    for x in range(2, 14):
        for y in range(13, 15):
            px(img, x, y, a if (x + y) % 4 else b)
    rect(img, 2, 13, 13, 13, C(a)); 
    for x in range(1, 15, 2):
        px(img, x, 15, b)
    return img


def d_bookshelf():
    img = blank(16, 16)
    rect(img, 2, 1, 13, 15, OUT); rect(img, 3, 2, 12, 14, C("wood_lo"))
    for y in (5, 9, 14):
        rect(img, 3, y, 12, y, C("wood"))
    cols = ["rug", "cloth", "moss_lo", "gold_lo", "violet", "teal_lo", "clay"]
    rng = random.Random(7)
    for y0 in (2, 6, 10):
        x = 3
        while x < 12:
            w = 1 + (rng.random() < .3)
            h = 3 - (rng.random() < .3)
            c = cols[rng.randrange(len(cols))]
            rect(img, x, y0 + 3 - h, min(11, x + w - 1), y0 + 2, C(c))
            x += w + (rng.random() < .2)
    px(img, 11, 12, "lamp"); px(img, 11, 11, "lamp_hi")   # Kerze im Regal
    return img


def d_hammock(f):
    img = blank(16, 16)
    sway = round(math.sin(f / 4 * TAU) * 1)
    for x in range(1, 15):
        y = 6 + round(math.sin((x - 1) / 13 * math.pi) * 4) + (sway if 3 < x < 12 else 0)
        px(img, x, y, "cloth"); px(img, x, y - 1, "cloth_hi" if x % 3 else "cloth")
    px(img, 0, 3, "wood_lo"); px(img, 15, 3, "wood_lo"); px(img, 1, 4, "pale"); px(img, 14, 4, "pale")
    # schlafender Krümel darin
    cx = 7 + sway
    disc(img, cx, 7.5, 2.4, "crumb"); px(img, cx - 1, 7, "outline"); px(img, cx + 1, 7, "outline")
    px(img, cx - 2, 6, "crumb_hi")
    if f % 2:
        px(img, cx + 3, 3, "white", 200); px(img, cx + 4, 3, "white", 200); px(img, cx + 3, 4, "white", 200)
    return img


def d_root_lamp(f):
    """Leuchtende Wurzelknolle (hängt), pulsiert warm."""
    img = blank(16, 16)
    glow_dot(img, 8, 10, 6 + f % 2, "lamp", 80)
    for y in range(0, 7):
        px(img, 8 + (y % 3 == 1) - (y % 4 == 3), y, "wood_lo" if y % 2 else "wood")
    disc(img, 8, 10, 2.8, "lamp_lo"); disc(img, 8, 9.6, 1.8, ("lamp", "lamp_hi", "lamp_hi", "lamp")[f])
    px(img, 7, 9, "white")
    outline(img)
    return img


def d_round_door():
    img = blank(16, 16)
    disc(img, 8, 11, 7.2, "outline")
    disc(img, 8, 11, 6.2, "moss_lo")
    for y in range(5, 16):
        for x in range(2, 15):
            if img.getpixel((x, y))[:3] == rgba("moss_lo")[:3] and x in (5, 8, 11):
                px(img, x, y, "moss_dk")
    disc(img, 8, 11, 2.2, "moss_lo")
    disc(img, 11.5, 11.5, .9, "gold"); px(img, 11, 11, "gold_hi")
    rect(img, 1, 15, 15, 15, C("wood_lo"))
    return img


def d_round_window(f):
    img = blank(16, 16)
    glow_dot(img, 8, 8, 8, "lamp", 60 + (f % 2) * 20)
    disc(img, 8, 8, 5.4, "outline"); disc(img, 8, 8, 4.6, "wood")
    disc(img, 8, 8, 3.6, ("lamp", "lamp_hi", "lamp", "lamp_lo")[f])
    rect(img, 8, 4, 8, 12, OUT); rect(img, 4, 8, 12, 8, OUT)
    px(img, 6, 6, "white", 200)
    for x in (4, 6, 10, 12):   # Blumenkasten
        px(img, x, 13, "pink" if x % 4 else "gold")
    rect(img, 3, 14, 13, 14, C("wood_lo"))
    return img


def d_honey_pot():
    img = blank(16, 16)
    disc(img, 8, 11.5, 4.2, "gold_lo"); disc(img, 7.5, 11, 3.4, "gold"); px(img, 6, 10, "gold_hi"); px(img, 6, 9, "white")
    rect(img, 5, 6, 10, 7, C("cloth")); px(img, 5, 6, "cloth_hi")
    for x in (7, 8):
        px(img, x, 8, "gold_hi")
    px(img, 9, 8, "gold"); px(img, 9, 9, "gold")   # Tropfen
    outline(img)
    return img


def d_jar_shelf(f):
    img = blank(16, 16)
    rect(img, 1, 11, 14, 12, OUT); rect(img, 2, 11, 13, 11, C("wood"))
    px(img, 3, 13, "wood_lo"); px(img, 12, 13, "wood_lo")
    for i, (x, c) in enumerate(((2, "moss_hi"), (6, "pink"), (10, "lamp"))):
        rect(img, x, 5, x + 3, 10, OUT); rect(img, x + 1, 6, x + 2, 9, C("sky_lo", 140))
        on = (i + f) % 3 != 0
        px(img, x + 1, 8, c if on else "stone"); px(img, x + 2, 7, c if on else "stone_lo")
        rect(img, x + 1, 4, x + 2, 4, C("wood"))
    return img


STUBE_DECO = {
    "lantern_wall": ([d_lantern_wall(f) for f in range(4)], 4),
    "miner_tent": ([d_miner_tent()], 1),
    "tea_kettle": ([d_tea_kettle(f) for f in range(4)], 6),
    "rug": ([d_rug(v) for v in range(2)], 0),
    "bookshelf": ([d_bookshelf()], 1),
    "hammock": ([d_hammock(f) for f in range(4)], 2),
    "root_lamp": ([d_root_lamp(f) for f in range(4)], 3),
    "round_door": ([d_round_door()], 1),
    "round_window": ([d_round_window(f) for f in range(4)], 2),
    "honey_pot": ([d_honey_pot()], 1),
    "jar_shelf": ([d_jar_shelf(f) for f in range(3)], 2),
}


def bg_stube(v):
    """64x64 kachelbar: warmes Erdreich mit Wurzelgeflecht und kleinen Licht-Pünktchen."""
    img, rng = biome_base("dirt", 61 + v)
    for k in range(5 + v):
        x, y = rng.randrange(64), rng.randrange(64)
        ang = rng.random() * TAU
        for i in range(40 + rng.randrange(30)):
            wput(img, round(x), round(y), mix("toast_lo", "deep", .35))
            ang += (rng.random() - .5) * .5
            x += math.cos(ang); y += math.sin(ang) * .6 + .3
    for i in range(10):
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix("lamp", "deep", .45))
        if i % 3 == 0:
            wput(img, x + 1, y, mix("lamp_lo", "deep", .6))
    return img


def mid_stube(seed):
    img, rng = mid_blank(), random.Random(seed)
    # Wurzelbögen von der Decke
    for i in range(7):
        x0 = rng.randrange(MW); w = rng.randrange(30, 70); h = rng.randrange(30, 80)
        for k in range(w):
            t = k / w
            y = round(math.sin(t * math.pi) * h)
            xx = x0 + k
            wput(img, xx, y, shade("toast", 170)); wput(img, xx, y + 1, shade("toast_lo", 210))
            wput(img, xx, y + 2, shade("wood_lo", 220)); wput(img, xx, y + 3, shade("wood_lo", 120))
            if k % 9 == 4:
                for j in range(rng.randrange(4, 14)):
                    wput(img, xx + (j // 5) % 2, y + 2 + j, shade("wood_lo", 160))
    # hängende Leuchtknollen
    for i in range(12):
        x, y = rng.randrange(MW), rng.randrange(8, 90)
        for j in range(y):
            if j % 2 == 0:
                wput(img, x, j, shade("wood_lo", 120))
        for (dx, dy) in ((0, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
            wput(img, x + dx, y + dy, shade("lamp", 210))
        wput(img, x, y + 1, shade("lamp_hi", 230))
        for (dx, dy) in ((-2, 1), (2, 1), (0, 3), (0, -1)):
            wput(img, x + dx, y + dy, shade("lamp", 70))
    # Wurzelsäulen am Boden
    for i in range(6):
        x = rng.randrange(MW); ln = rng.randrange(20, 60); w0 = rng.randrange(2, 5)
        col_shape(img, x, MH - ln, MH, lambda t: round(w0 * (.4 + t)), shade("toast_lo", 190), shade("wood_lo", 200),
                  shade("toast", 140))
    return img


def add_stube(sheets):
    append(sheets, "biome_bg", [bg_stube(1), bg_stube(2)], {"bg_stube_1": ([0], 1), "bg_stube_2": ([1], 1)})
    append(sheets, "biome_mid", [mid_stube(911)], {"mid_stube": ([0], 1)})
    fr, rel = [], {}
    for name, (imgs, fps) in STUBE_DECO.items():
        assert name not in sheets["cave_deco"][3], name
        rel[name] = (list(range(len(fr), len(fr) + len(imgs))), fps)
        fr.extend(imgs)
    append(sheets, "cave_deco", fr, rel)



# =========================================================== Endgame: Tiefbrett (zweites Plinko-Brett)
CORE_MAP = {
    "obs_hi": "#6a2236", "obs": "#46172a", "obs_lo": "core_bk", "violet_dk": "#3c0c1e", "violet_lo": "core_lo",
    "violet": "core", "teal": "core_hi", "teal_lo": "core", "gold_dk": "#7a3a14", "gold_lo": "#c0702a",
    "gold": "#f0a838", "gold_hi": "core_hi", "#120b1e": "#14060c", "#181029": "#1a0810", "#1c122d": "#1e0a14",
}


def remap(img, mapping):
    """Ersetzt Palettenfarben (Name oder Hex) pixelgenau, Alpha bleibt."""
    def key(c):
        return C(c)[:3]
    m = {key(a): key(b) for a, b in mapping.items()}
    out = img.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, gg, b, a = p[x, y]
            if a and (r, gg, b) in m:
                p[x, y] = m[(r, gg, b)] + (a,)
    return out


def sheet_like(sheets, src, mapping):
    img, fw, fh, anims = sheets[src]
    return (remap(img, mapping), fw, fh, dict(anims))


PEG2 = {
    "bell": [".kkkk.", "kyhyyk", "kyhyyk", "kyyyYk", "kkkkkk", "..kk.."],
    "bell_lit": [".kkkk.", "khwhhk", "khwhyk", "khhhyk", "kkkkkk", "..kh.."],
    "core": [".kkkk.", "kohhok", "kohOok", "kOooOk", "kkOOkk", ".kkkk."],
    "core_lit": [".kkkk.", "khwhhk", "khwhok", "kohhok", "kkookk", ".kkkk."],
    "void": [".kkkk.", "kvVVvk", "kVkkVk", "kVkkVk", "kvVVvk", ".kkkk."],
    "void_lit": [".kkkk.", "kwvvwk", "kvsVvk", "kvVsvk", "kwvvwk", ".kkkk."],
    "star": ["..kk..", ".kyhk.", "kyhwyk", "kyyyyk", ".kYYk.", "..kk.."],
    "star_lit": ["..kk..", ".khwk.", "khwwhk", "kwhhwk", ".khhk.", "..kk.."],
}


def peg2(name):
    rows = PEG2[name]
    return g(rows, o="core", O="core_lo", v="void", V="void_lo", s="sky_hi")


def bin2(kind, f=0):
    """16x16 Fach-Symbole fürs Tiefbrett (transparent, mittig)."""
    img = blank(16, 16)
    if kind == "mult":
        ore = g(["...kkkk...", "..kttttk..", ".kwtttttk.", "kwttttTTTk", "ktttttTTTk", ".kttTTTTk.", "..kTTTTk..",
                 "...kkkk..."])
        img.alpha_composite(ore, (1, 1))
        xg = blank(7, 7)
        for i in range(5):
            px(xg, 1 + i, 1 + i, "gold_hi"); px(xg, 5 - i, 1 + i, "gold_hi")
        outline(xg)
        img.alpha_composite(xg, (8, 8))
    elif kind == "coin":
        disc(img, 8, 8, 5.6, "outline"); disc(img, 8, 8, 4.6, "gold"); disc(img, 8, 8, 3.2, "gold_lo")
        rect(img, 7, 5, 8, 10, C("gold_hi")); px(img, 5, 5, "white"); px(img, 6, 4, "gold_hi")
    elif kind == "ticket":
        rect(img, 2, 4, 13, 11, OUT); rect(img, 3, 5, 12, 10, C("pink_hi"))
        rect(img, 3, 5, 12, 5, C("white"))
        for y in (6, 8, 10):
            px(img, 2, y, (0, 0, 0, 0)); px(img, 13, y, (0, 0, 0, 0))
        rect(img, 5, 7, 10, 9, C("metal")); px(img, 6, 8, "metal_hi"); px(img, 9, 8, "gold")
    elif kind == "bell":
        glow_dot(img, 8, 8, 8, "gold_hi", 60 + f * 20)
        sw = (0, 1, 0, -1)[f % 4]
        b = g(["...kk...", "..kyhk..", ".kyhyyk.", ".kyhyyk.", ".kyhyyk.", "kyyyyyYk", "kkkkkkkk", "...kk..."])
        img.alpha_composite(b, (4 + sw, 3))
        px(img, 7 + sw, 2, "outline"); px(img, 8 + sw, 2, "outline")
        if f % 4 in (1, 3):
            for (x, y) in ((2, 6), (1, 8), (14, 6), (15, 8)):
                px(img, x, y, "gold_hi", 200)
    elif kind == "trapdoor":
        if f == 0:   # zu: Holzklappe mit Eisenbändern und Ring
            rect(img, 0, 9, 15, 15, OUT); rect(img, 1, 10, 14, 14, C("wood"))
            for x in range(1, 15):
                if x % 4 == 0:
                    rect(img, x, 10, x, 14, C("wood_lo"))
            rect(img, 1, 10, 14, 10, C("toast_hi"))
            rect(img, 1, 12, 14, 12, C("metal_lo")); px(img, 2, 12, "metal_hi"); px(img, 13, 12, "metal_hi")
            disc(img, 8, 13.5, 1.5, "metal"); px(img, 8, 13, "night")
        else:        # offen: Klappen hängen links/rechts nach unten, darunter glüht das Tiefbrett
            rect(img, 0, 9, 15, 15, OUT); rect(img, 2, 10, 13, 15, C("core_bk"))
            for k in range(5):
                blend(img, 4 + k * 2, 15 - k % 2, C("core"), 120)
            glow_dot(img, 8, 15, 6, "core", 110)
            for x0 in (0, 14):
                rect(img, x0, 9, x0 + 1, 15, C("wood")); px(img, x0, 9, "metal_hi"); px(img, x0 + 1, 12, "metal_lo")
    return img


def slot_reel4(state, f=0):
    """22x48 Zusatz-Walze LINKS am Glücksautomaten (Fenster mittig bei y 21, Breite 14, gleiche Farben)."""
    W, H = 22, 48
    win = state == "win"
    img = blank(W, H)
    rect(img, 0, 6, 21, 47, OUT); rect(img, 1, 7, 21, 46, C("violet_lo"))
    rect(img, 1, 7, 2, 46, C("violet"))
    # Kopf mit Lichterkette
    rect(img, 0, 0, 21, 8, OUT)
    rect(img, 1, 1, 21, 7, C("gold_lo" if win else "pink_lo")); rect(img, 1, 1, 21, 1, C("gold" if win else "pink"))
    for i, x in enumerate(range(3, 21, 4)):
        on = (i + f) % 3 == 0 or win
        px(img, x, 4, "gold_hi" if on else "pink_dk"); px(img, x + 1, 4, "gold_hi" if on else "pink_dk")
        px(img, x, 3, "white" if on else "pink_dk")
    # Fenster (Symbol mittig x=11, y=21)
    rect(img, 4, 13, 17, 28, OUT); rect(img, 5, 14, 16, 27, C("paper_lo"))
    rect(img, 5, 14, 16, 14, C("night")); rect(img, 5, 27, 16, 27, C("night"))
    if state == "spin":   # Bewegungs-Streifen
        for k in range(3):
            y = 15 + (f * 4 + k * 4) % 12
            rect(img, 6, y, 15, y, C("paper", 255)); px(img, 8 + k * 3, y, "pink")
    if win:
        rect(img, 5, 20, 16, 21, C("gold_lo"))
    px(img, 2, 20, "gold_hi" if win else "pink"); px(img, 2, 21, "gold_hi" if win else "pink")
    # Plakette "4"
    rect(img, 7, 31, 14, 38, OUT); rect(img, 8, 32, 13, 37, C("gold" if win else "gold_lo"))
    four = ["k.k", "k.k", "kkk", "..k", "..k"]
    for yy, row in enumerate(four):
        for xx, ch in enumerate(row):
            if ch == "k":
                px(img, 9 + xx, 32 + yy, "outline")
    # kleine Glühbirnen-Säule
    for y in range(10, 45, 4):
        on = ((y // 4) + f) % 2 == 0 or win
        px(img, 19, y, "gold_hi" if on else "pink_dk")
    rect(img, 2, 46, 8, 47, OUT)
    return img


SLOT2 = {
    "x2": ["kkkkk.kkkk.", "kwk.kk.kk..", ".kwk..kk...", "..kwk..kk..", ".kwk.kk.kk.", "kwk.kkkkkkk"],
    "x3": ["kkkkk.kkkk.", "kwk.kk..kk.", ".kwk..kkk..", "..kwk...kk.", ".kwk.kk.kk.", "kwk..kkkk.."],
}


def slot_symbol2(kind):
    img = blank(12, 12)
    if kind in ("x2", "x3"):
        rows = ["..kk....", ".kwwk...", "..kwwk..", "...kwwk.", "..kwwk..", ".kwwk...", "..kk...."]
        disc(img, 6, 6, 5.6, "outline"); disc(img, 6, 6, 4.8, "core_lo" if kind == "x3" else "void_lo")
        disc(img, 5.4, 5.4, 3, "core" if kind == "x3" else "void")
        t = "x" + kind[1]
        digit = {"2": ["kkk", "..k", "kkk", "k..", "kkk"], "3": ["kkk", "..k", ".kk", "..k", "kkk"]}[kind[1]]
        xm = ["k.k", ".k.", "k.k"]
        for yy, row in enumerate(xm):
            for xx, ch in enumerate(row):
                if ch == "k":
                    px(img, 2 + xx, 5 + yy, "white")
        for yy, row in enumerate(digit):
            for xx, ch in enumerate(row):
                if ch == "k":
                    px(img, 6 + xx, 4 + yy, "white")
    elif kind == "crown":
        cr = g(["k..kk..k", "kykyykyk", "kyyyyyyk", "kyhyyhyk", "kyyyyyYk", "kkkkkkkk"])
        img.alpha_composite(cr, (2, 3))
        px(img, 5, 3, "pink"); px(img, 6, 3, "pink")
    elif kind == "free":
        rect(img, 1, 3, 10, 8, OUT); rect(img, 2, 4, 9, 7, C("moss"))
        rect(img, 2, 4, 9, 4, C("moss_hi"))
        # "+1"
        px(img, 3, 6, "white"); px(img, 4, 5, "white"); px(img, 4, 6, "white"); px(img, 4, 7, "white"); px(img, 5, 6, "white")
        rect(img, 7, 5, 7, 7, C("white")); px(img, 6, 5, "white")
        star4(img, 10, 2, 1, C("gold_hi"), C("white"))
    elif kind == "blank":
        rect(img, 3, 5, 8, 6, C("stone_lo"))
    return img


def endgame_icon(name):
    rows = {
        "kern_shard": [".....k.....", "....kwk....", "...kohok...", "..kohoook..", ".kohhooOOk.", "kohhoooOOOk",
                       ".koooooOOk.", "..kooOOOk..", "...koOOk...", "....kOk....", ".....k....."],
        "board2": ["kkkkkkkkkkkk", "kvvvvvvvvvvk", "kvvhvvvvhvvk", "kvvvvhvvvvvk", "kvhvvvwvhvvk", "kvvvvhvvvvvk",
                   "kvvvvvvvvvvk", "kokykokykook", "kokykokykook", "kkkkkkkkkkkk"],
        "infinity": [".vvv...vvv.", "v...v.v...v", "v....v....v", "v...v.v...v", ".vvv...vvv."],
        "crown_core": ["k...k...k", "kk.kok.kk", "kokoookok", "kooohoook", "koohwhook", "kooohoook", "kOOOOOOOk",
                       "kkkkkkkkk"],
        "void_eye": ["...kkkkkk...", ".kkVVVVVVkk.", "kVVvvkkvvVVk", "kVvvkswkkvVk", "kVvvkkkkkvVk", "kVVvvkkvvVVk",
                     ".kkVVVVVVkk.", "...kkkkkk..."],
        "ascend": ["....kk....", "...khhk...", "..khhhhk..", ".khhyyhhk.", "kkkkyykkkk", "...kyyk...", "..kkyykk..",
                   ".khhyyhhk.", "kkkkyykkkk", "...kyyk...", "...kkkk..."],
        "core_heart": [".kkk.kkk.", "kohhkoook", "kohoooOOk", "koooooOOk", ".kooooOk.", "..kooOk..", "...kOk...",
                       "....k...."],
        "star_forge": [".....k.....", "....kyk....", "..kkkhkkk..", "..kyhwhyk..", "...kkykk...", "..kk.k.kk..",
                       "kkkkkkkkkk.", "kmmmmmmmMk.", ".kkmmmMkk..", "..kmmmMk...", ".kkkkkkkk.."],
    }[name]
    icon = g(rows, o="core", O="core_lo", v="void", V="void_lo", s="sky_hi")
    if name == "infinity":
        icon = g(rows, v="void_hi")
        outline(icon)
        icon = icon.crop((0, 0, icon.width, icon.height))
    img = blank(16, 16)
    center(img, icon)
    col = {"kern_shard": "core", "board2": "violet", "infinity": "void_hi", "crown_core": "core", "void_eye": "void",
           "ascend": "gold_hi", "core_heart": "core", "star_forge": "gold"}[name]
    gl = halo(icon, col, 1.0, 2)
    glow = blank(16, 16)
    center(glow, gl)
    return img, glow


ENDGAME = ["kern_shard", "board2", "infinity", "crown_core", "void_eye", "ascend", "core_heart", "star_forge"]


def add_board2(sheets):
    sheets["plinko2_frame"] = sheet_like(sheets, "plinko_frame", CORE_MAP)
    sheets["plinko2_funnel"] = sheet_like(sheets, "plinko_funnel", CORE_MAP)
    sheets["plinko2_post"] = sheet_like(sheets, "plinko_post", CORE_MAP)
    names = list(PEG2)
    append(sheets, "peg", [peg2(n) for n in names], {n: ([i], 1) for i, n in enumerate(names)})
    fr, an = [], {}
    for kind in ("mult", "coin", "ticket"):
        an[kind] = ([len(fr)], 1); fr.append(bin2(kind))
    an["bell"] = (range(len(fr), len(fr) + 4), 8); fr += [bin2("bell", f) for f in range(4)]
    an["trapdoor"] = (range(len(fr), len(fr) + 2), 0); fr += [bin2("trapdoor", f) for f in range(2)]
    sheets["board2_bins"] = sheet(fr, 16, 16, an)
    fr = [slot_reel4("idle", 0), slot_reel4("idle", 1), slot_reel4("spin", 0), slot_reel4("spin", 1), slot_reel4("spin", 2),
          slot_reel4("win", 0), slot_reel4("win", 1)]
    sheets["slot_reel4"] = sheet(fr, 22, 48, {"idle": ([0, 1], 2), "spin": ([2, 3, 4], 12), "win": ([5, 6], 8)})
    names = ["x2", "x3", "crown", "free", "blank"]
    append(sheets, "slot_symbols", [slot_symbol2(n) for n in names], {n: ([i], 1) for i, n in enumerate(names)})
    fr, an = [], {}
    for n in ENDGAME:
        a, b = endgame_icon(n)
        an[n] = ([len(fr)], 1); an[n + "_glow"] = ([len(fr) + 1], 1)
        fr += [a, b]
    sheets["endgame_icons"] = sheet(fr, 16, 16, an)


# =========================================================== Kern-Zonen: Glutkern (ab 200 m) und Leere (ab 300 m)
def bg_kern(v):
    rng = random.Random(1200 + v)
    img = Image.new("RGBA", (64, 64), mix("core_bk", "deep", .2))
    ph = [rng.random() * TAU for _ in range(3)]
    for y in range(64):
        for x in range(64):
            w = math.sin(x / 64 * TAU * 2 + ph[0] + math.sin(y / 64 * TAU * 2 + ph[1])) + math.sin((x - y) / 64 * TAU * 3 + ph[2]) * .5
            if w > 1.05 and (x + y) % 2 == 0:
                img.putpixel((x, y), mix("core_dk", "deep", .3))
            if w > 1.35:
                img.putpixel((x, y), mix("core_lo", "deep", .55))
    for i in range(4 + v):   # glühende Risse
        x, y = rng.randrange(64), rng.randrange(64)
        ang = rng.random() * TAU
        for k in range(rng.randrange(10, 22)):
            wput(img, round(x), round(y), mix("core", "deep", .35) if k % 4 else mix("core_hi", "deep", .3))
            ang += (rng.random() - .5) * 1.1
            x += math.cos(ang); y += math.sin(ang)
    for i in range(8):
        wput(img, rng.randrange(64), rng.randrange(64), mix("core_hi", "deep", .5))
    return img


def bg_leere(v):
    rng = random.Random(1300 + v)
    img = Image.new("RGBA", (64, 64), mix("void_bk", "deep", .2))
    ph = [rng.random() * TAU for _ in range(2)]
    for y in range(64):
        for x in range(64):
            w = math.sin(x / 64 * TAU + ph[0] + math.sin(y / 64 * TAU * 2 + ph[1]) * 1.5)
            if w > .75 and (x * 3 + y) % 3 == 0:
                img.putpixel((x, y), mix("void_dk", "deep", .2))
    for i in range(22 + v * 6):   # Sterne
        x, y = rng.randrange(64), rng.randrange(64)
        c = ["void_hi", "sky_hi", "white", "pink_hi"][i % 4]
        wput(img, x, y, mix(c, "deep", .35 if i % 5 else .1))
        if i % 9 == 0:
            for (dx, dy) in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                wput(img, x + dx, y + dy, mix(c, "deep", .65))
    return img


def mid_kern(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(8):   # Basalt-Säulen mit Glutkanten
        x = rng.randrange(MW); ln = rng.randrange(40, 130); w0 = rng.randrange(3, 7)
        col_shape(img, x, MH - ln, MH, lambda t: w0, shade("core_dk", 210), shade("core_bk", 230), shade("core_lo", 200))
        for dx in range(-w0 + 1, w0):   # Glut-Deckel
            wput(img, x + dx, MH - ln, shade("core", 210))
        for y in range(MH - ln + 6, MH, 9):
            for dx in range(-w0 + 1, w0, 2):
                wput(img, x + dx, y, shade("core_lo", 170))
    for i in range(7):   # hängende Kristalle
        x = rng.randrange(MW); ln = rng.randrange(14, 46); w0 = rng.randrange(2, 5)
        col_shape(img, x, 0, ln, lambda t: round(w0 * (1 - t)), shade("core_lo", 190), shade("core_dk", 220),
                  shade("core_hi", 170))
    for i in range(40):   # aufsteigende Glut
        x, y = rng.randrange(MW), rng.randrange(MH)
        wput(img, x, y, shade("core_hi" if i % 3 else "core", 150))
    return img


def mid_leere(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(9):   # schwebende Felsinseln
        cx, cy = rng.randrange(MW), rng.randrange(30, MH - 30)
        w, h = rng.randrange(12, 30), rng.randrange(10, 20)
        for y in range(h):
            ww = round(w * (1 - y / h) ** .8)
            for x in range(-ww, ww + 1):
                c = shade("void_lo", 230) if y > 1 else shade("void", 230)
                if x == ww or x == -ww:
                    c = shade("void_dk", 240)
                wput(img, cx + x, cy + y, c)
        for x in range(-w + 2, w - 1, 4):   # Glitzer auf der Oberkante
            wput(img, cx + x, cy - 1, shade("void_hi", 170))
        for k in range(3):   # Staubfaden nach unten
            wput(img, cx + k * 3 - 3, cy + h + 2 + k * 3, shade("void_hi", 90))
    for i in range(5):   # Risse im Raum
        x, y = rng.randrange(MW), rng.randrange(MH)
        for k in range(rng.randrange(12, 30)):
            wput(img, x, y, shade("void_hi", 120 + (k % 3) * 40))
            x += rng.choice((-1, 0, 1)); y += 1
    for i in range(60):
        wput(img, rng.randrange(MW), rng.randrange(MH), shade(["white", "void_hi", "sky_hi"][i % 3], 120 + i % 4 * 30))
    return img


def d_core_crystal(v):
    img = blank(16, 16)
    cols = [("core_hi", "core", "core_lo"), ("lamp_hi", "core_hi", "core")][v]
    for i, (x, h, w) in enumerate(((5, 9, 2), (9, 12, 2), (12, 6, 1))):
        for y in range(16 - h, 16):
            for dx in range(-w + (y < 16 - h + 2), w + 1 - (y < 16 - h + 2)):
                px(img, x + dx, y, cols[0] if dx < 0 else (cols[1] if dx == 0 else cols[2]))
    outline(img)
    px(img, 8, 6, "white")
    return img


def d_core_vent(f):
    img = blank(16, 16)
    glow_dot(img, 8, 13, 6, "core", 90)
    rect(img, 3, 13, 12, 15, OUT); rect(img, 4, 14, 11, 15, C("core_bk")); rect(img, 6, 13, 9, 13, C("core_hi"))
    for k in range(4):
        y = 12 - ((f * 3 + k * 3) % 12)
        x = 7 + k % 2 + round(math.sin(y * .5 + k))
        px(img, x, y, "core_hi" if y > 7 else "core", 230 - (12 - y) * 14)
    return img


def d_void_rift(f):
    """Leuchtender Riss in der Wand, Ränder flackern, Sternchen springen heraus."""
    img = blank(16, 16)
    glow_dot(img, 8, 8, 8, "void", 80 + (f % 2) * 30)
    pts = [(8, 1), (7, 3), (9, 5), (7, 8), (9, 10), (8, 13), (8, 15)]
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        for k in range(y1 - y0 + 1):
            x = round(x0 + (x1 - x0) * k / max(1, y1 - y0)); y = y0 + k
            w = 1 if 2 < y < 13 else 0
            for dx in range(-w - 1, w + 2):
                c = "white" if dx == 0 else ("void_hi" if abs(dx) <= w else "void_lo")
                px(img, x + dx, y, c)
    star4(img, (4, 12, 11, 5)[f % 4], (4, 6, 12, 11)[f % 4], 1 + (f == 2), C("void_hi"), C("white"))
    return img


def d_star_shard(f):
    """Schwebender Sternsplitter (Leere), wippt."""
    img = blank(16, 16)
    bob = (0, -1, -1, 0)[f]
    sh = g(["...k...", "..kwk..", ".kwvvk.", "kwvvvVk", ".kvvVk.", "..kVk..", "...k..."], v="void_hi", V="void")
    glow_dot(img, 8, 8 + bob, 6, "void_hi", 70)
    img.alpha_composite(sh, (5, 4 + bob))
    rect(img, 6, 14, 10, 14, C("void_dk", 160))
    if f == 2:
        star4(img, 12, 3, 1, C("white"), C("white"))
    return img


KERN_DECO = {
    "core_crystal": ([d_core_crystal(v) for v in range(2)], 0),
    "core_vent": ([d_core_vent(f) for f in range(4)], 6),
    "void_rift": ([d_void_rift(f) for f in range(4)], 4),
    "void_shard": ([d_star_shard(f) for f in range(4)], 3),
}


def add_kern_zones(sheets):
    append(sheets, "biome_bg", [bg_kern(1), bg_kern(2), bg_leere(1), bg_leere(2)],
           {"bg_kern_1": ([0], 1), "bg_kern_2": ([1], 1), "bg_leere_1": ([2], 1), "bg_leere_2": ([3], 1)})
    append(sheets, "biome_mid", [mid_kern(1211), mid_leere(1311)], {"mid_kern": ([0], 1), "mid_leere": ([1], 1)})
    fr, rel = [], {}
    for name, (imgs, fps) in KERN_DECO.items():
        assert name not in sheets["cave_deco"][3], name
        rel[name] = (list(range(len(fr), len(fr) + len(imgs))), fps)
        fr.extend(imgs)
    append(sheets, "cave_deco", fr, rel)


# =========================================================== Einstieg
def add_round11(sheets):
    add_fame2(sheets)
    add_cozy(sheets)
    add_stube(sheets)
    add_board2(sheets)
    add_kern_zones(sheets)
