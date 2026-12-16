"""Runde 13: Nagelbrett schöner (nur Optik).

- plinko_frame (ersetzt): Rahmen aus warmem Holz mit Messing-Leiste und Nieten, Messing-Ecken mit Stein,
  Rückwand aus dunklem Samt mit feinen Streifen. Gleiche Namen wie vorher (tl, top, …, back).
- plinko_post (ersetzt): Trennwand als Messing-Stab mit Knauf (normal / lit).
- plinko_funnel (ersetzt): Trichter mit Holz-Wänden statt Obsidian, Messing-Rand bleibt.
- plinko_gear 16x16: Zahnrad aus Messing, 4 Bilder (eine Achtel-Drehung), sitzt an den unteren Rahmen-Ecken.
- plinko_bulb 6x6: Glühbirne in Messing-Fassung (off / on); das Spiel blendet weich zwischen beiden über.

Das Tiefbrett (plinko2_*) wird in Runde 9 aus dem alten Rahmen abgeleitet und bleibt, wie es ist.
Wird von make_sprites.main() nach sprites_kruemel_gesicht aufgerufen: add_nagelbrett(sheets).
"""
import math
import random

from PIL import Image

from make_sprites import rgba, strip, rect
from sprites_round1 import blank, put, recolor, frames_of

K = "outline"


def _mix(a, b, t, alpha=255):
    ca, cb = rgba(a), rgba(b)
    return tuple(round(ca[i] + (cb[i] - ca[i]) * t) for i in range(3)) + (alpha,)


# Balken 8 px, von außen nach innen: Umriss, Messing-Leiste, Holz (hell -> dunkel), Umriss
BAR = [K, "gold_lo", "toast_hi", "toast", "toast", "wood", "wood_lo", K]


def frame_top():
    img = blank(16, 16)
    for y, c in enumerate(BAR):
        rect(img, 0, y, 15, y, rgba(c))
    rnd = random.Random(13)
    # Holzmaserung: kurze Striche in Zeile 3-5 (läuft über die Kachel-Grenze nahtlos, weil Ränder gleich)
    for _ in range(7):
        y = rnd.choice((3, 4, 5))
        x = rnd.randrange(0, 14)
        n = rnd.randrange(2, 5)
        c = "toast_lo" if y < 5 else "wood_lo"
        for k in range(n):
            if 0 <= x + k < 16 and not (6 <= x + k <= 9):
                put(img, [(x + k, y)], c)
    put(img, [(2, 2), (11, 2)], "toast_hi")
    put(img, [(5, 1), (13, 1)], "gold")  # Glanz auf der Messing-Leiste
    # Messing-Niete mittig
    put(img, [(7, 3), (8, 3), (7, 4), (8, 4)], "gold_lo")
    put(img, [(7, 3)], "gold_hi")
    put(img, [(8, 4)], "gold_dk")
    put(img, [(7, 5), (8, 5)], "wood_lo")  # kleiner Schatten unter der Niete
    return img


def frame_corner():
    """Ecke oben links: Holzbalken treffen sich, darüber eine Messing-Platte mit vier Nieten und Stein."""
    img = blank(16, 16)
    for i, c in enumerate(BAR):
        rect(img, i, i, 15, i, rgba(c))
        rect(img, i, i, i, 15, rgba(c))
    rect(img, 0, 0, 11, 11, rgba(K))
    rect(img, 1, 1, 10, 10, rgba("gold_lo"))
    rect(img, 1, 1, 10, 1, rgba("gold"))
    rect(img, 1, 1, 1, 10, rgba("gold"))
    rect(img, 2, 10, 10, 10, rgba("gold_dk"))
    rect(img, 10, 2, 10, 10, rgba("gold_dk"))
    put(img, [(1, 1), (2, 1), (1, 2)], "gold_hi")
    # vier kleine Nieten
    for (x, y) in ((2, 2), (8, 2), (2, 8), (8, 8)):
        put(img, [(x, y)], "gold_hi")
        put(img, [(x + 1, y + 1)], "gold_dk")
    # Stein in der Mitte
    rect(img, 4, 4, 7, 7, rgba(K))
    rect(img, 5, 5, 6, 6, rgba("teal"))
    put(img, [(5, 5)], "teal_hi")
    put(img, [(6, 6)], "teal_lo")
    # Messing-Winkel, der auf die Balken greift
    put(img, [(11, 3), (12, 3), (3, 11), (3, 12)], "gold_lo")
    put(img, [(12, 4), (4, 12)], "gold_dk")
    return img


def frame_back():
    """Rückwand: dunkler Samt, feine senkrechte Streifen, ab und zu ein Messing-Pünktchen."""
    img = blank(16, 16)
    base = _mix("night", "obs", .35, 224)
    rect(img, 0, 0, 15, 15, base)
    stripe = _mix("night", "obs", .75, 226)
    for x in (3, 11):
        for y in range(16):
            put(img, [(x, y)], stripe)
    deep = _mix("night", "outline", .5, 224)
    for x in (4, 12):
        for y in range(16):
            put(img, [(x, y)], deep)
    put(img, [(7, 7)], _mix("gold_dk", "night", .35, 228))
    put(img, [(15, 15)], _mix("violet_dk", "night", .4, 226))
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


def post(lit):
    """Messing-Stab mit rundem Knauf, 8x34 (Mitte bei x = 4)."""
    img = blank(8, 34)
    rect(img, 3, 6, 5, 33, rgba(K))
    rect(img, 4, 6, 4, 32, rgba("gold" if lit else "gold_lo"))
    put(img, [(4, 7), (4, 8)], "gold_hi" if lit else "gold")
    put(img, [(4, 33)], "gold_dk")
    # Fuß-Manschette
    rect(img, 2, 30, 6, 33, rgba(K))
    rect(img, 3, 31, 5, 32, rgba("gold_lo"))
    put(img, [(3, 31)], "gold")
    # Knauf
    rect(img, 2, 1, 6, 6, rgba(K))
    rect(img, 3, 0, 5, 7, rgba(K))
    cap = ("white", "gold_hi", "gold") if lit else ("gold_hi", "gold", "gold_lo")
    rect(img, 3, 1, 5, 6, rgba(cap[1]))
    rect(img, 3, 2, 5, 5, rgba(cap[1]))
    put(img, [(3, 1), (3, 2)], cap[0])
    put(img, [(5, 5), (5, 6), (4, 6)], cap[2])
    return img


WOOD_MAP = {"violet_lo": "toast_hi", "violet_dk": "toast", "obs_hi": "toast", "obs": "wood", "obs_lo": "wood_lo"}


def funnel_wood(sheets):
    img, fw, fh, anims = sheets["plinko_funnel"]
    frames = frames_of(img, fw)
    out = []
    for i, f in enumerate(frames):
        # Kragen-Band (Zeile 24/25) bleibt neon bzw. gold, nur die Wände werden Holz
        band = f.crop((0, 24, fw, 26))
        g = recolor(f, WOOD_MAP)
        g.paste(band, (0, 24))
        out.append(g)
    sheets["plinko_funnel"] = (strip(out), fw, fh, anims)


def gear(f):
    img = blank(16, 16)
    cx = cy = 7.5
    rot = f * (math.pi / 4) / 4
    for y in range(16):
        for x in range(16):
            dx, dy = x + .5 - 8, y + .5 - 8
            r = math.hypot(dx, dy)
            a = math.atan2(dy, dx) - rot
            tooth = math.cos(a * 8) > 0.2
            R = 7 if tooth else 5.6
            if r <= R:
                img.putpixel((x, y), rgba(K))
            if r <= R - 1:
                light = (-dx - dy) / max(1, r) if r > 0 else 0
                c = "gold_hi" if light > .75 and r > 3.5 else "gold" if light > 0 else "gold_lo" if light > -.6 else "gold_dk"
                img.putpixel((x, y), rgba(c))
            if 2.6 < r <= 3.6:
                img.putpixel((x, y), rgba("gold_dk"))
            if r <= 1.6:
                img.putpixel((x, y), rgba(K))
    # Speichen-Löcher drehen sich mit
    for k in range(4):
        a = rot + k * math.pi / 2 + math.pi / 4
        x, y = round(8 + 4.4 * math.cos(a) - .5), round(8 + 4.4 * math.sin(a) - .5)
        put(img, [(x, y)], "gold_dk")
    return img


def bulb(on):
    img = blank(6, 6)
    rect(img, 1, 0, 4, 5, rgba(K))
    rect(img, 0, 1, 5, 4, rgba(K))
    if on:
        rect(img, 1, 1, 4, 4, rgba("torch"))
        rect(img, 1, 1, 3, 3, rgba("gold_hi"))
        put(img, [(1, 1), (2, 1)], "white")
    else:
        rect(img, 1, 1, 4, 4, rgba("gold_dk"))
        put(img, [(1, 1)], "gold_lo")
        put(img, [(4, 4)], "wood_lo")
    return img


def add_nagelbrett(sheets):
    img, anims = make_frame()
    sheets["plinko_frame"] = (img, 16, 16, anims)
    sheets["plinko_post"] = (strip([post(False), post(True)]), 8, 34,
                             {"normal": {"frames": [0], "fps": 1}, "lit": {"frames": [1], "fps": 1}})
    funnel_wood(sheets)
    sheets["plinko_gear"] = (strip([gear(f) for f in range(4)]), 16, 16, {"turn": {"frames": [0, 1, 2, 3], "fps": 6}})
    sheets["plinko_bulb"] = (strip([bulb(False), bulb(True)]), 6, 6,
                             {"off": {"frames": [0], "fps": 1}, "on": {"frames": [1], "fps": 1}})
