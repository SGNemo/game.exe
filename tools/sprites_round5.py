"""Grafik-Review Teil 2, Phase C: Plinko und Kugeln.

- ball: 6 neue Kugeln in der Farbe der Zonen-Erze (bernstein, jade, saphir, rubin, leerkristall, sonnenstein).
- plinko_frame: Rahmen des Nagelbretts als 16x16-Kacheln (Ecken, Kanten, Rueckwand).
- plinko_funnel: Trichter ueber dem Brett (idle / lit), 96x32.
- plinko_post: Trennwand zwischen zwei Faechern mit Knauf (normal / lit), 8x34.

Wird von make_sprites.main() nach Runde 4 aufgerufen: add_round5(sheets).
"""
from PIL import Image

import make_sprites as M
from make_sprites import rgba, strip, rect, from_grid
from sprites_round1 import blank, append, put
from sprites_round2 import mix
import sprites_round3  # noqa: F401  (Farben der Zonen-Erze)

K = "outline"

ZONE_BALLS = {"bernstein": "amber", "jade": "jade", "saphir": "sapph", "rubin": "ruby", "leerkristall": "void", "sonnenstein": "sun2"}


def add_zone_balls(sheets):
    frames, rel = [], {}
    for name, c in ZONE_BALLS.items():
        img = from_grid(M.BALL, {"k": K, "w": "white", "h": c + "_hi", "m": c, "l": c + "_lo", "D": c + "_lo"})
        put(img, [(5, 5)], mix(c + "_lo", K, .4))
        rel[name] = ([len(frames)], 1)
        frames.append(img)
    append(sheets, "ball", frames, rel)


# =========================================================== Rahmen (16x16-Kacheln, Balken 8 px breit)
BAR = [K, "violet_dk", "violet_lo", "obs_hi", "obs_hi", "obs", "obs_lo", K]


def frame_top():
    img = blank(16, 16)
    for y, c in enumerate(BAR):
        rect(img, 0, y, 15, y, rgba(c))
    # Niete und Fuge
    put(img, [(7, 3), (8, 3), (7, 4), (8, 4)], "metal_lo")
    put(img, [(7, 3)], "metal_hi")
    put(img, [(15, 2), (15, 3), (15, 4), (15, 5)], "obs_lo")
    return img


def frame_corner():
    """Ecke oben links: zwei Balken treffen sich, darueber eine Messing-Kappe mit Stein."""
    img = blank(16, 16)
    for i, c in enumerate(BAR):
        rect(img, i, i, 15, i, rgba(c))
        rect(img, i, i, i, 15, rgba(c))
    rect(img, 0, 0, 10, 10, rgba(K))
    rect(img, 1, 1, 9, 9, rgba("gold_lo"))
    rect(img, 1, 1, 9, 1, rgba("gold"))
    rect(img, 1, 1, 1, 9, rgba("gold"))
    rect(img, 2, 9, 9, 9, rgba("gold_dk"))
    rect(img, 9, 2, 9, 9, rgba("gold_dk"))
    put(img, [(1, 1)], "gold_hi")
    rect(img, 3, 3, 7, 7, rgba(K))
    rect(img, 4, 4, 6, 6, rgba("teal"))
    put(img, [(4, 4)], "teal_hi")
    put(img, [(6, 6), (5, 6), (6, 5)], "teal_lo")
    return img


def frame_back():
    """Rueckwand: dunkel, leicht durchsichtig, feines Rauten-Muster."""
    img = blank(16, 16)
    base = rgba("deep")[:3] + (214,)
    rect(img, 0, 0, 15, 15, base)
    dot = mix("obs", "deep", .6)[:3] + (224,)
    for (x, y) in [(0, 0), (8, 8)]:
        put(img, [(x, y), ((x + 1) % 16, y), (x, (y + 1) % 16), ((x - 1) % 16, y), (x, (y - 1) % 16)], dot)
    put(img, [(0, 0), (8, 8)], mix("obs_hi", "deep", .6)[:3] + (230,))
    return img


def make_frame():
    top = frame_top()
    left = top.transpose(Image.TRANSPOSE)
    tl = frame_corner()
    frames = {
        "tl": tl, "top": top, "tr": tl.transpose(Image.FLIP_LEFT_RIGHT),
        "left": left, "right": left.transpose(Image.FLIP_LEFT_RIGHT),
        "bl": tl.transpose(Image.FLIP_TOP_BOTTOM), "bottom": top.transpose(Image.FLIP_TOP_BOTTOM),
        "br": tl.transpose(Image.ROTATE_180), "back": frame_back(),
    }
    names = list(frames)
    return strip([frames[n] for n in names]), {n: {"frames": [i], "fps": 1} for i, n in enumerate(names)}


# =========================================================== Trichter 96x32
def funnel(lit):
    W, H = 96, 32
    img = blank(W, H)

    def half(y):
        if y < 4:
            return 46
        if y < 22:
            return round(44 - (y - 4) * 20 / 18)
        return 24

    for y in range(H):
        h = half(y)
        x0, x1 = 48 - h, 47 + h
        rect(img, x0, y, x1, y, rgba(K))
        if y in (0, H - 1):
            continue
        if y < 4:  # Messing-Rand
            c = "gold" if y == 1 else "gold_lo" if y == 2 else "gold_dk"
            rect(img, x0 + 1, y, x1 - 1, y, rgba(c))
            continue
        for x in range(x0 + 1, x1):
            t = (x - x0) / max(1, x1 - x0)  # 0 links .. 1 rechts
            c = "violet_lo" if t < .08 else "violet_dk" if t < .3 else "obs_hi" if t < .7 else "obs" if t < .92 else "obs_lo"
            img.putpixel((x, y), rgba(c))
    put(img, [(3, 1), (4, 1), (5, 1), (40, 1), (41, 1)], "gold_hi")
    # Blech-Fugen, die zur Mitte laufen
    for fx in (-30, -15, 0, 15, 30):
        for y in range(5, 22):
            x = round(48 + fx * half(y) / 44)
            put(img, [(x, y)], mix("obs_lo", K, .3))
    # Nieten unter dem Rand
    for x in range(8, 92, 12):
        put(img, [(x, 5)], "metal_lo")
    # Kragen am Auslauf mit Leucht-Band
    rect(img, 23, 22, 72, 23, rgba(K))
    band = ("gold_hi", "gold") if lit else ("violet", "violet_lo")
    rect(img, 25, 24, 70, 24, rgba(band[0]))
    rect(img, 25, 25, 70, 25, rgba(band[1]))
    rect(img, 24, 26, 71, 26, rgba(K))
    for x in range(28, 70, 7):
        put(img, [(x, 28), (x, 29)], mix("obs_lo", K, .3))
    return img


# =========================================================== Trennwand 8x34
def post(lit):
    img = blank(8, 34)
    # Saeule (3 px), mittig auf x = 3..5 -> Mitte bei 4
    rect(img, 3, 6, 5, 33, rgba(K))
    rect(img, 4, 6, 4, 33, rgba("violet_lo" if not lit else "violet"))
    put(img, [(4, 33)], "violet_dk")
    # Knauf
    rect(img, 2, 1, 6, 6, rgba(K))
    rect(img, 3, 0, 5, 7, rgba(K))
    cap = ("white", "gold_hi", "gold") if lit else ("metal_hi", "metal", "metal_lo")
    rect(img, 3, 1, 5, 6, rgba(cap[1]))
    rect(img, 2 + 1, 2, 5, 5, rgba(cap[1]))
    put(img, [(3, 1), (3, 2)], cap[0])
    put(img, [(5, 5), (5, 6), (4, 6)], cap[2])
    return img


def add_round5(sheets):
    add_zone_balls(sheets)
    img, anims = make_frame()
    sheets["plinko_frame"] = (img, 16, 16, anims)
    sheets["plinko_funnel"] = (strip([funnel(False), funnel(True)]), 96, 32,
                               {"idle": {"frames": [0], "fps": 1}, "lit": {"frames": [1], "fps": 1}})
    sheets["plinko_post"] = (strip([post(False), post(True)]), 8, 34,
                             {"normal": {"frames": [0], "fps": 1}, "lit": {"frames": [1], "fps": 1}})
