"""Runde 7 (Grafik "Glück & Sammeln").

Karten-Glanz und Fusion, Sammelalbum und Vitrine (im Karten-Look), Rubbellose, Doppelt-oder-nichts,
Level-Vorschau-Icons und Stufe-II-Glanz, mehr Block- und Deko-Varianten, neue Seitenhöhle "Schatzgrotte".
Dateinamen und Maße stehen in assets/README.md (Abschnitt Runde 7).

Wird von make_sprites.main() nach Runde 6 aufgerufen: add_round9(sheets).
"""
import colorsys
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, strip, rect, halo
from sprites_round1 import blank, frames_of, put, outline, disc, append
from sprites_round7 import hexc, mixc, sheet, grid
from sprites_round2 import mix, wput, biome_base, BIOME, ICON_KEY
import sprites_round4 as R4
from sprites_round4 import mid_blank, shade, col_shape, MW, MH

K = "outline"
OUT = rgba(K)
TAU = 6.28318


def C(c, a=255):
    """Farbe aus Palette-Name, Hex oder Tupel, mit Alpha."""
    if isinstance(c, tuple):
        return c[:3] + (a,)
    col = hexc(c) if c.startswith("#") else rgba(c)
    return col[:3] + (a,)


def px(img, x, y, c, a=255):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), C(c, a))


def blend(img, x, y, c, a):
    """Halbtransparent über vorhandene Pixel legen."""
    if 0 <= x < img.width and 0 <= y < img.height:
        lay = Image.new("RGBA", (1, 1), C(c, a))
        base = Image.new("RGBA", (1, 1), img.getpixel((x, y)))
        base.alpha_composite(lay)
        img.putpixel((x, y), base.getpixel((0, 0)))


def hue(h, s=.55, v=1.0, a=255):
    r, g, b = colorsys.hsv_to_rgb(h % 1, s, v)
    return (int(r * 255), int(g * 255), int(b * 255), a)


def star4(img, x, y, size, c, center="white"):
    """Vierzackiger Glitzerstern (size 0..3)."""
    if size <= 0:
        return
    px(img, x, y, center)
    for k in range(1, size + 1):
        for (dx, dy) in ((k, 0), (-k, 0), (0, k), (0, -k)):
            px(img, x + dx, y + dy, c if k > 1 else center)
    if size >= 3:
        for (dx, dy) in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
            px(img, x + dx, y + dy, c)


# Mini-Pixelschrift 3x5 (Zahlen, x, ?, römische Ziffern)
FONT = {
    "0": ["kkk", "k.k", "k.k", "k.k", "kkk"], "1": [".k.", "kk.", ".k.", ".k.", "kkk"],
    "2": ["kkk", "..k", "kkk", "k..", "kkk"], "3": ["kkk", "..k", ".kk", "..k", "kkk"],
    "x": ["...", "k.k", ".k.", "k.k", "..."], "?": ["kkk", "..k", ".kk", "...", ".k."],
    "!": [".k.", ".k.", ".k.", "...", ".k."], "I": ["k", "k", "k", "k", "k"],
    "V": ["k.k", "k.k", "k.k", "k.k", ".k."], "+": ["...", ".k.", "kkk", ".k.", "..."],
}


def text(img, s, x, y, c, shadow=None):
    for ch in s:
        g = FONT[ch]
        for yy, row in enumerate(g):
            for xx, v in enumerate(row):
                if v == "k":
                    if shadow:
                        px(img, x + xx + 1, y + yy + 1, shadow)
                    px(img, x + xx, y + yy, c)
        x += len(g[0]) + 1
    return x


def text_w(s):
    return sum(len(FONT[ch][0]) + 1 for ch in s) - 1


def card_mask(x, y, W=40, H=56):
    """Innen der Kartenform (ohne die abgeschrägten Ecken und den Umriss)."""
    return 1 <= x <= W - 2 and 1 <= y <= H - 2


RAR = {
    "common": ("metal_hi", "metal", "metal_lo"),
    "uncommon": ("#b8f0a0", "#6ad060", "#3a8a3a"),
    "rare": ("sky_hi", "sky", "sky_lo"),
    "epic": ("violet_hi", "violet", "violet_lo"),
    "legendary": ("gold_hi", "gold", "gold_lo"),
}


# =========================================================== Shiny-Karte (40x56)
def shiny_frames(n=8):
    """Goldig-regenbogen Glitzerfolie: ein breiter Glanzstreifen wandert diagonal, dazu Sterne."""
    W, H = 40, 56
    rng = random.Random(907)
    stars = [(rng.randrange(4, W - 4), rng.randrange(4, H - 4), rng.random()) for _ in range(9)]
    out = []
    for f in range(n):
        img = blank(W, H)
        pos = -30 + f * (W + H + 30) / n
        for y in range(H):
            for x in range(W):
                if not card_mask(x, y):
                    continue
                d = (x + y * .75) - pos
                # zartes Gold-Regenbogen-Raster überall
                h = ((x * .6 + y * .9) / 60 + f / n) % 1
                if (x + y * 2 + f) % 7 == 0:
                    img.putpixel((x, y), hue(.08 + h * .5, .45, 1, 70))
                if -9 < d < 9:
                    a = int(150 * (1 - abs(d) / 9))
                    c = hue(.1 + (d + 9) / 18 * .7, .35 if abs(d) > 3 else .08, 1, a)
                    img.putpixel((x, y), c)
        for (sx, sy, ph) in stars:
            t = (f / n + ph) % 1
            sz = 3 if t < .15 else 2 if t < .3 else 1 if t < .45 else 0
            star4(img, sx, sy, sz, C("gold_hi", 230), C("white", 255))
        out.append(img)
    return out


def shiny_border_frames(n=6):
    W, H = 40, 56
    per = [(x, 1) for x in range(1, W - 1)] + [(W - 2, y) for y in range(2, H - 1)] \
        + [(x, H - 2) for x in range(W - 3, 0, -1)] + [(1, y) for y in range(H - 3, 1, -1)]
    out = []
    for f in range(n):
        img = blank(W, H)
        for i, (x, y) in enumerate(per):
            c = hue(i / len(per) * 2 + f / n, .5, 1, 255)
            img.putpixel((x, y), c)
            ix, iy = x + (1 if x == 1 else -1 if x == W - 2 else 0), y + (1 if y == 1 else -1 if y == H - 2 else 0)
            img.putpixel((ix, iy), c[:3] + (140,))
        out.append(img)
    return out


def shiny_badge():
    """Kleiner Shiny-Stern für die rechte obere Kartenecke (sitzt im 40x56-Frame)."""
    img = blank(40, 56)
    g = grid(["....k....", "...kyk...", "kkkkykkkk", "kyyywyyyk", ".kyywyyk.", "..kyyyk..", ".kyykyyk.",
              ".kykkkyk.", ".kk...kk."], {"k": OUT, "y": C("gold"), "w": C("white")})
    img.alpha_composite(halo(g, "gold_hi", .9, 1), (40 - 13, 1))
    return img


def add_card_shiny(sheets):
    fr = shiny_frames(8) + shiny_border_frames(6)
    sp = []
    rng = random.Random(77)
    pts = [(rng.randrange(3, 37), rng.randrange(3, 53)) for _ in range(6)]
    for f in range(6):   # nur Sterne (für kleine Karten / Album)
        img = blank(40, 56)
        for i, (x, y) in enumerate(pts):
            t = (f + i * 2) % 6
            star4(img, x, y, [0, 1, 2, 3, 2, 1][t], C("gold_hi"), C("white"))
        sp.append(img)
    fr += sp + [shiny_badge()]
    sheets["card_shiny"] = sheet(fr, 40, 56, {
        "shiny": (range(0, 8), 12), "border": (range(8, 14), 8), "sparkle": (range(14, 20), 8), "badge": ([20], 1)})


# =========================================================== Fusion (64x64)
def mini_card(rar, w=10, h=14, shiny=False):
    hi, md, lo = (C(c) for c in RAR[rar])
    img = blank(w, h)
    rect(img, 1, 0, w - 2, h - 1, OUT); rect(img, 0, 1, w - 1, h - 2, OUT)
    rect(img, 1, 1, w - 2, h - 2, md)
    rect(img, 1, 1, w - 2, 1, hi); rect(img, 1, 1, 1, h - 2, hi)
    rect(img, w - 2, 2, w - 2, h - 2, lo)
    rect(img, 2, 3, w - 3, h // 2 + 1, C("night"))
    rect(img, 2, h // 2 + 3, w - 3, h - 3, C("paper"))
    if shiny:
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if (x + y) % 4 == 0:
                    blend(img, x, y, hue((x + y) / 12, .5, 1), 140)
        px(img, w // 2, 1, "white")
    return img


def rot_paste(dst, src, cx, cy, ang):
    r = src.rotate(math.degrees(ang), resample=Image.NEAREST, expand=True)
    dst.alpha_composite(r, (int(round(cx - r.width / 2)), int(round(cy - r.height / 2))))


def fusion_frames():
    S = 64
    out = []
    card = mini_card("rare")
    # 0-8: drei Karten kreisen und ziehen sich zusammen
    for f in range(9):
        img = blank(S, S)
        t = f / 8
        rad = 22 * (1 - t) ** 1.3
        for k in range(3):
            a = TAU * k / 3 + t * 5
            cx, cy = 32 + math.cos(a) * rad, 32 + math.sin(a) * rad
            # Leuchtspur
            for j in range(1, 4):
                a2 = a - j * .25
                r2 = rad + j
                px(img, int(32 + math.cos(a2) * r2), int(32 + math.sin(a2) * r2), hue(.12 + k * .3, .5, 1), 200 - j * 50)
            rot_paste(img, card, cx, cy, -t * 120 + k * 30)
        if f >= 5:   # Licht in der Mitte wächst
            disc(img, 32, 32, (f - 4) * 1.6, "gold_hi", 120)
            disc(img, 32, 32, (f - 4) * .9, "white", 200)
        out.append(img)
    # 9-10: weißer Blitz
    for r in (13, 18):
        img = blank(S, S)
        disc(img, 32, 32, r + 3, "gold_hi", 90)
        disc(img, 32, 32, r, "white", 230)
        out.append(img)
    # 11-15: Strahlenkranz, neue Shiny-Karte erscheint
    big = mini_card("legendary", 16, 22, shiny=True)
    for f in range(5):
        img = blank(S, S)
        n = 12
        for i in range(n):
            a = TAU * i / n + f * .08
            for r in range(10 + f * 2, 18 + f * 3):
                if (r + i) % 2 == 0 or i % 2 == 0:
                    px(img, int(32 + math.cos(a) * r), int(32 + math.sin(a) * r),
                       hue(.1 + i / n, .4, 1), max(30, 220 - f * 40))
        for i in range(6):   # Funken
            a = TAU * i / 6 + 0.5
            r = 8 + f * 5
            star4(img, int(32 + math.cos(a) * r), int(32 + math.sin(a) * r), max(0, 3 - f // 2), C("gold_hi"), C("white"))
        img.alpha_composite(halo(big, "gold_hi", .9, 2), (32 - 10, 32 - 13))
        out.append(img)
    # 16-19: Bereit-Glühen (3 Karten gestapelt, pulsierender Ring)
    for f in range(4):
        img = blank(S, S)
        r = 20 + [0, 1, 2, 1][f]
        for i in range(48):
            a = TAU * i / 48
            if (i + f) % 3:
                px(img, int(32 + math.cos(a) * r), int(32 + math.sin(a) * r), "gold_hi", 160)
        for k, dx in enumerate((-6, 0, 6)):
            rot_paste(img, card, 32 + dx, 33 - abs(dx) // 3, -dx * 2)
        out.append(img)
    return out


def add_fusion(sheets):
    fr = fusion_frames()
    sheets["card_fusion"] = sheet(fr, 64, 64, {"fuse": (range(0, 16), 14), "ready": (range(16, 20), 6)})


# =========================================================== Sammelalbum
def dashed_rect(img, x0, y0, x1, y1, c, a=255, on=2, off=2, ph=0):
    per = [(x, y0) for x in range(x0, x1 + 1)] + [(x1, y) for y in range(y0 + 1, y1 + 1)] \
        + [(x, y1) for x in range(x1 - 1, x0 - 1, -1)] + [(x0, y) for y in range(y1 - 1, y0, -1)]
    for i, (x, y) in enumerate(per):
        if (i + ph) % (on + off) < on:
            px(img, x, y, c, a)


def album_slot(kind, f=0):
    """Leerer Kartenplatz im Album (40x56, gleiche Form wie eine Karte)."""
    W, H = 40, 56
    img = blank(W, H)
    for y in range(2, H - 2):   # leichte Mulde
        for x in range(2, W - 2):
            img.putpixel((x, y), C("paper_lo", 200))
    if kind == "locked":
        for y in range(2, H - 2):
            for x in range(2, W - 2):
                img.putpixel((x, y), C("night", 220))
        dashed_rect(img, 1, 1, W - 2, H - 2, "stone_lo")
        lock = grid(["..kkk..", ".k...k.", ".k...k.", "kkkkkkk", "kmmmmmk", "kmmkmmk", "kmmkmmk", "kmmmmmk", "kkkkkkk"],
                    {"k": OUT, "m": C("metal_lo")})
        img.alpha_composite(lock, (W // 2 - 3, H // 2 - 5))
        return img
    col = {"empty": "stone_hi", "new": "gold_hi", "shiny": None}[kind]
    if kind == "shiny":
        per_c = hue(f / 6, .5, 1)
        dashed_rect(img, 1, 1, W - 2, H - 2, per_c, 255, 3, 2, f)
        dashed_rect(img, 2, 2, W - 3, H - 3, hue(f / 6 + .3, .4, 1), 120, 3, 2, f + 2)
    else:
        dashed_rect(img, 1, 1, W - 2, H - 2, col, 255, 3, 2, f)
    if kind == "new":
        a = [70, 120, 170, 120][f % 4]
        for (x0, y0, x1, y1) in ((0, 0, W - 1, H - 1),):
            for x in range(x0 + 1, x1):
                px(img, x, y0, "gold", a); px(img, x, y1, "gold", a)
            for y in range(y0 + 1, y1):
                px(img, x0, y, "gold", a); px(img, x1, y, "gold", a)
    # Fragezeichen-Silhouette
    q = blank(7, 11)
    qrows = [".kkkkk.", "kk...kk", "kk...kk", "....kk.", "...kk..", "...kk..", "...kk..", ".......", "...kk..", "...kk.."]
    for y, r in enumerate(qrows):
        for x, ch in enumerate(r):
            if ch == "k":
                q.putpixel((x, y), C("stone" if kind != "new" else "gold_lo", 200))
    img.alpha_composite(q, (W // 2 - 3, 20))
    return img


def album_book(kind, f=0):
    W, H = 64, 48
    img = blank(W, H)
    leather, leather_lo, leather_hi = C("#7a2e5a"), C("#4a1a3a"), C("#a8457e")
    if kind == "closed":
        rect(img, 10, 2, 54, 45, OUT)
        rect(img, 11, 3, 53, 44, leather)
        rect(img, 11, 3, 53, 3, leather_hi); rect(img, 11, 3, 11, 44, leather_hi)
        rect(img, 53, 4, 53, 44, leather_lo); rect(img, 12, 44, 53, 44, leather_lo)
        rect(img, 13, 3, 15, 44, leather_lo)   # Buchrücken-Falz
        for (x, y) in ((17, 5), (50, 5), (17, 41), (50, 41)):   # Goldecken
            rect(img, x - 1, y - 1, x + 1, y + 1, C("gold"))
            px(img, x - 1, y - 1, "gold_hi")
        # Karten-Emblem in der Mitte
        mc = mini_card("legendary", 12, 16, shiny=True)
        img.alpha_composite(halo(mc, "gold_hi", .8, 1), (26, 14))
        for x in range(19, 49):   # Prägelinie
            if x % 2:
                px(img, x, 35, "gold_lo")
        return img
    # offenes Album: zwei Seiten mit je 2x2 Mini-Plätzen
    lift = [0, 2, 5, 9][f] if kind == "turn" else 0
    rect(img, 1, 6, 62, 45, OUT)
    rect(img, 2, 7, 61, 44, leather)
    for side, x0 in ((0, 4), (1, 33)):
        rect(img, x0, 8, x0 + 26, 42, C("pale_hi"))
        rect(img, x0, 41, x0 + 26, 42, C("pale"))
        for gy in range(2):
            for gx in range(2):
                sx, sy = x0 + 3 + gx * 12, 11 + gy * 15
                if (side + gx + gy) % 3 == 0:
                    img.alpha_composite(mini_card(["rare", "epic", "common", "legendary"][(gx + gy * 2 + side) % 4], 10, 13), (sx, sy))
                else:
                    dashed_rect(img, sx, sy, sx + 9, sy + 12, "pale_lo", 255, 2, 1)
    rect(img, 31, 7, 32, 44, C("pale_lo"))   # Falz
    if kind == "turn" and f > 0:   # umblätternde Seite
        x1 = 59 - lift * 3
        for y in range(8 - lift // 2, 43 - lift // 2):
            for x in range(33, x1):
                px(img, x, y, "white" if x > x1 - 3 else "pale_hi")
        for y in range(8 - lift // 2, 43 - lift // 2):
            px(img, x1, y, "pale_lo")
    return img


def album_deco(kind):
    img = blank(8, 8)
    g = C("gold"); gh = C("gold_hi"); gl = C("gold_lo")
    if kind.startswith("corner"):
        tri = [(x, y) for y in range(6) for x in range(6) if x + y <= 5]
        for (x, y) in tri:
            img.putpixel((x, y), gh if x + y <= 1 else g if x + y <= 4 else gl)
        for (x, y) in tri:
            if x + y == 5:
                img.putpixel((x, y), OUT)
        if kind == "corner_tr":
            img = img.transpose(Image.FLIP_LEFT_RIGHT)
        elif kind == "corner_bl":
            img = img.transpose(Image.FLIP_TOP_BOTTOM)
        elif kind == "corner_br":
            img = img.transpose(Image.ROTATE_180)
    elif kind == "tape":
        for y in range(2, 6):
            for x in range(0, 8):
                img.putpixel((x, y), C("pale_hi", 170))
        for x in range(0, 8, 2):
            px(img, x, 2, "white", 200)
    elif kind == "pin":
        disc(img, 3.5, 3.5, 2.6, "deny")
        px(img, 2, 2, "white"); outline(img)
    elif kind == "star":
        star4(img, 3, 3, 3, C("gold"), C("gold_hi")); outline(img)
    elif kind == "heart":
        g2 = grid([".kk.kk.", "kppkppk", "kpwpppk", "kpppppk", ".kpppk.", "..kpk..", "...k..."],
                  {"k": OUT, "p": C("pink"), "w": C("white")})
        img.alpha_composite(g2, (0, 0))
    return img


def album_sticker(kind):
    """20x20 Sticker-Platz: 'frame' = weißer, leicht gezackter Rand; 'empty' = gestrichelt."""
    S = 20
    img = blank(S, S)
    if kind == "frame":
        for y in range(1, S - 1):
            for x in range(1, S - 1):
                edge = x in (1, S - 2) or y in (1, S - 2)
                if edge and (x + y) % 2:
                    continue   # Zacken
                img.putpixel((x, y), C("white") if (edge or x in (2, S - 3) or y in (2, S - 3)) else CLEAR)
        for y in range(2, S - 2):
            px(img, S - 3, y, "pale")
        for x in range(2, S - 2):
            px(img, x, S - 3, "pale")
        # Schatten unten rechts
        for i in range(2, S - 1):
            px(img, S - 1, i, "outline", 120); px(img, i, S - 1, "outline", 120)
    else:
        for y in range(2, S - 2):
            for x in range(2, S - 2):
                img.putpixel((x, y), C("paper_lo", 160))
        dashed_rect(img, 1, 1, S - 2, S - 2, "stone_hi", 220, 2, 2)
    return img


def add_album(sheets):
    fr, an = [], {}

    def add(name, imgs, fps=1):
        an[name] = (range(len(fr), len(fr) + len(imgs)), fps)
        fr.extend(imgs)
    add("slot_empty", [album_slot("empty")])
    add("slot_locked", [album_slot("locked")])
    add("slot_new", [album_slot("new", f) for f in range(4)], 6)
    add("slot_shiny", [album_slot("shiny", f) for f in range(6)], 8)
    sheets["album_slot"] = sheet(fr, 40, 56, an)
    sheets["album_book"] = sheet([album_book("closed"), album_book("open")] + [album_book("turn", f) for f in range(4)], 64, 48,
                                 {"closed": ([0], 1), "open": ([1], 1), "turn": (range(2, 6), 10)})
    names = ["corner_tl", "corner_tr", "corner_bl", "corner_br", "tape", "pin", "star", "heart"]
    sheets["album_deco"] = sheet([album_deco(n) for n in names], 8, 8, {n: ([i], 1) for i, n in enumerate(names)})
    sheets["album_sticker"] = sheet([album_sticker("frame"), album_sticker("empty")], 20, 20,
                                    {"frame": ([0], 1), "empty": ([1], 1)})


# =========================================================== Vitrine, Regal, Pokale
WOOD = ("#c08a5a", "#8a5a36", "#5a3620")
BRASS = ("#ffe9a0", "#e0b048", "#9a6a20")


def vitrine(f, empty=False):
    W, H = 48, 64
    img = blank(W, H)
    wh, wm, wl = (C(c) for c in WOOD)
    rect(img, 2, 2, W - 3, H - 1, OUT)
    rect(img, 3, 3, W - 4, H - 2, wm)
    rect(img, 3, 3, W - 4, 4, wh); rect(img, 3, 3, 3, H - 2, wh)
    rect(img, W - 4, 4, W - 4, H - 2, wl)
    rect(img, 1, 1, W - 2, 4, OUT); rect(img, 2, 2, W - 3, 3, wh)   # Kranz oben
    rect(img, 4, H - 7, W - 5, H - 3, wl)   # Sockel
    rect(img, 6, 7, W - 7, H - 9, OUT)
    for y in range(8, H - 9):   # Glas, innen dunkel
        for x in range(7, W - 7):
            img.putpixel((x, y), C("#2a2048") if not empty else C("#221a3a"))
    for sy in (24, 40):   # Böden
        rect(img, 7, sy, W - 8, sy + 1, wl); rect(img, 7, sy, W - 8, sy, wh)
    if not empty:   # Licht von oben
        for y in range(8, 23):
            for x in range(12, W - 12):
                if (x + y) % 3 == 0 and y < 12 + (x % 5):
                    blend(img, x, y, C("gold_hi"), 50)
    # Glanzstreifen wandert über das Glas
    pos = -10 + f * 14
    for y in range(8, H - 9):
        for x in range(7, W - 7):
            d = x - (pos + (H - y) * .35)
            if 0 <= d < 2 or 4 <= d < 5:
                blend(img, x, y, C("white"), 70 if not empty else 40)
    # Messing-Knopf
    px(img, W - 9, H // 2, BRASS[0]); px(img, W - 9, H // 2 + 1, BRASS[2])
    return img


def vitrine_shelf():
    W, H = 96, 12
    img = blank(W, H)
    wh, wm, wl = (C(c) for c in WOOD)
    rect(img, 0, 1, W - 1, 5, OUT)
    rect(img, 0, 2, W - 1, 4, wm)
    for x in range(W):
        px(img, x, 2, wh)
        if x % 13 == 5:
            px(img, x, 3, wl)
        if x % 17 == 9:
            px(img, x, 4, wh)
    rect(img, 0, 5, W - 1, 5, OUT)
    for x0 in (10, W - 14):   # Messing-Halter
        for y in range(6, 11):
            w = max(1, 4 - (y - 6))
            for dx in range(w):
                px(img, x0 + dx, y, BRASS[1] if dx else BRASS[0])
            px(img, x0 + w, y, OUT)
        px(img, x0, 11, OUT)
    return img


TROPHY = {"bronze": ("#f0b080", "#c07040", "#7a4020"), "silber": ("#ffffff", "#c8cce0", "#7a80a0"),
          "gold": ("gold_hi", "gold", "gold_lo"), "platin": ("#e8fff8", "#a8e0d8", "#5a9a98"),
          "diamant": ("#e8f8ff", "#8ad8ff", "#4a7ad0")}


def trophy(kind, f=0):
    S = 24
    img = blank(S, S)
    if kind == "leer":
        hi = md = lo = C("#3a3058")
    else:
        hi, md, lo = (C(c) for c in TROPHY[kind])
    # Pokal: Schale, Henkel, Stiel, Sockel
    for y in range(3, 12):
        w = 7 - max(0, y - 8) * 2
        for x in range(12 - w, 12 + w):
            img.putpixel((x, y), hi if x < 12 - w + 2 else lo if x >= 12 + w - 2 else md)
    rect(img, 5, 3, 18, 3, hi)
    for (hx, s) in ((3, -1), (20, 1)):   # Henkel
        for y in range(5, 10):
            px(img, hx + (0 if 6 <= y <= 8 else -s), y, md)
    rect(img, 11, 12, 12, 15, md); px(img, 11, 12, hi)
    rect(img, 8, 16, 15, 17, md); rect(img, 7, 18, 16, 20, lo); rect(img, 8, 18, 15, 18, md)
    outline(img)
    if kind == "leer":
        return img
    if kind == "diamant":   # Edelstein vorn
        put(img, [(11, 6), (12, 6), (10, 7), (11, 7), (12, 7), (13, 7), (11, 8), (12, 8)], C("#ff8ae0"))
        px(img, 11, 6, "white")
    elif kind in ("gold", "platin"):
        star4(img, 12, 7, 1, C("white"), C("white"))
    # Glitzern: wandert über die Schale
    sx = [7, 10, 14, 16][f % 4]
    star4(img, sx, 4 + (f % 2) * 3, 2 if f % 2 == 0 else 1, C("white", 230), C("white"))
    return img


def glass_dome(f):
    W, H = 24, 24
    img = blank(W, H)
    rect(img, 3, 19, 20, 22, OUT); rect(img, 4, 20, 19, 21, C(WOOD[1])); rect(img, 4, 20, 19, 20, C(WOOD[0]))
    for y in range(4, 20):
        for x in range(4, 20):
            if ((x + .5 - 12) / 8) ** 2 + ((y + .5 - 12) / 9) ** 2 <= 1 or y >= 12:
                blend(img, x, y, C("#9ab8e8"), 40)
    for y in range(3, 20):   # Glasrand
        for x in range(3, 21):
            inside = lambda xx, yy: (((xx + .5 - 12) / 8) ** 2 + ((yy + .5 - 12) / 9) ** 2 <= 1 or (yy >= 12 and 4 <= xx <= 19))
            if not inside(x, y) and any(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px(img, x, y, "#c8dcff", 200)
    gx = [6, 8, 10, 12][f]
    for y in range(6, 15):
        if y - 6 < 6:
            px(img, gx + (y - 6) // 3, y, "white", 170)
    return img


def add_vitrine(sheets):
    fr = [vitrine(f) for f in range(6)] + [vitrine(0, empty=True)]
    sheets["vitrine"] = sheet(fr, 48, 64, {"idle": (range(0, 6), 4), "empty": ([6], 1)})
    sheets["vitrine_shelf"] = sheet([vitrine_shelf()], 96, 12, {"wood": ([0], 1)})
    sheets["vitrine_dome"] = sheet([glass_dome(f) for f in range(4)], 24, 24, {"dome": (range(4), 4)})
    fr, an = [], {}
    for k in ("bronze", "silber", "gold", "platin", "diamant"):
        an[k] = (range(len(fr), len(fr) + 4), 4)
        fr += [trophy(k, f) for f in range(4)]
    an["leer"] = ([len(fr)], 1)
    fr.append(trophy("leer"))
    sheets["trophy"] = sheet(fr, 24, 24, an)


# =========================================================== Rubbellos
TICKET = {"bronze": ("#f0b080", "#c07040", "#7a4020", "#3a1c10"),
          "silber": ("#ffffff", "#c8cce0", "#7a80a0", "#2a2c40"),
          "gold": ("gold_hi", "gold", "gold_lo", "gold_dk"),
          "holo": ("#ffd8ff", "#c89cff", "#7a5ac8", "#2a1a50")}
SLOT_X = (6, 25, 44)
SLOT_Y = 17


def ticket(kind, f=0):
    W, H = 64, 40
    hi, md, lo, dk = (C(c) for c in TICKET[kind])
    img = blank(W, H)
    rect(img, 0, 1, W - 1, H - 2, OUT); rect(img, 1, 0, W - 2, H - 1, OUT)
    rect(img, 1, 1, W - 2, H - 2, md)
    rect(img, 1, 1, W - 2, 1, hi); rect(img, 1, 1, 1, H - 2, hi)
    rect(img, 2, H - 2, W - 2, H - 2, lo); rect(img, W - 2, 2, W - 2, H - 2, lo)
    for y in range(4, H - 3, 4):   # Perforation links/rechts
        px(img, 0, y, CLEAR); px(img, W - 1, y, CLEAR)
        img.putpixel((0, y), CLEAR); img.putpixel((W - 1, y), CLEAR)
    # Kopf-Band mit Kleeblatt + Sternen
    rect(img, 4, 3, W - 5, 12, dk)
    rect(img, 4, 3, W - 5, 3, lo)
    for x in range(6, W - 6, 5):
        px(img, x, 8, hi if kind != "silber" else "gold_hi")
    clover = grid([".gg.gg.", "gGggGgg", ".gggggg", "gGggGg.", ".gg.gg.", "...k...", "...k..."],
                  {"g": C("moss"), "G": C("moss_hi"), "k": C("moss_lo")})
    img.alpha_composite(clover, (W // 2 - 3, 4))
    star4(img, 12, 7, 2, C("gold_hi"), C("white")); star4(img, W - 13, 7, 2, C("gold_hi"), C("white"))
    # drei Rubbelfelder (je 14x14), mit Rinne
    for sx in SLOT_X:
        rect(img, sx - 1, SLOT_Y - 1, sx + 14, SLOT_Y + 14, OUT)
        rect(img, sx, SLOT_Y, sx + 13, SLOT_Y + 13, C("paper"))
        rect(img, sx, SLOT_Y + 13, sx + 13, SLOT_Y + 13, C("paper_lo"))
    # Fußleiste: kleine Punkte
    for x in range(5, W - 5, 3):
        px(img, x, H - 5, lo)
    if kind == "holo":
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                in_slot = any(sx - 1 <= x <= sx + 14 and SLOT_Y - 1 <= y <= SLOT_Y + 14 for sx in SLOT_X)
                if not in_slot and (x + y * .7 + f * 6) % 18 < 2:
                    blend(img, x, y, hue((x + y) / 40 + f / 6, .45, 1), 120)
    if kind == "gold":
        for (x, y) in ((3, 3), (W - 4, 3), (3, H - 4), (W - 4, H - 4)):
            px(img, x, y, "white")
    return img


def scratch_cover(v, gold=False):
    S = 14
    img = blank(S, S)
    rng = random.Random(500 + v + (50 if gold else 0))
    base = ("#d8dcec", "#a8aec8", "#7a809c") if not gold else ("#fff3a8", "#e0b048", "#9a6a20")
    for y in range(S):
        for x in range(S):
            r = rng.random()
            img.putpixel((x, y), C(base[1]) if r < .7 else C(base[0]) if r < .85 else C(base[2]))
    for i in range(3):   # Kratz-Struktur
        y = rng.randrange(2, S - 2)
        for x in range(rng.randrange(0, 4), rng.randrange(9, S)):
            px(img, x, y, base[0])
    # Münz-Fragezeichen in der Mitte (geprägt)
    q = ["kkk", "..k", ".kk", "...", ".k."]
    for yy, row in enumerate(q):
        for xx, ch in enumerate(row):
            if ch == "k":
                px(img, 5 + xx, 4 + yy, base[2]); px(img, 6 + xx, 5 + yy, base[0])
    star4(img, 2 + v * 3 % 9, 2 + v * 5 % 9, 1, C("white"), C("white"))
    return img


SYMS = {
    "kleeblatt": ([".gg.gg.", "gGggGgg", "gggggg.", ".ggkgg.", "gGggGgg", "gggggg.", ".gg.gg.", "...kk..", "....kk."],
                  {"g": "moss", "G": "moss_hi", "k": "moss_lo"}),
    "muenze": ([".kkkkk.", "kyyyyyk", "kyhYyyk", "kyhYyyk", "kyyYyyk", "kyyyyyk", ".kkkkk."],
               {"y": "gold", "h": "gold_hi", "Y": "gold_lo"}),
    "stern": (["...k...", "..kyk..", "kkkykkk", "kyyhyyk", ".kyyyk.", "kyyyyyk", "kyk.kyk", "kk...kk"],
              {"y": "gold", "h": "white"}),
    "krone": (["k..k..k", "kyky kyk".replace(" ", ""), "kyyyyyk", "kyrypyk", "kyyyyyk", "kkkkkkk"],
              {"y": "gold", "r": "deny", "p": "sky"}),
    "herz": ([".kk.kk.", "kppkppk", "kpwpppk", "kpppppk", ".kpppk.", "..kpk..", "...k..."],
             {"p": "pink", "w": "white"}),
    "sieben": (["kkkkkkk", "krrrrrk", "kkkkrrk", "...krk.", "..krk..", "..krk..", "..kkk.."],
               {"r": "deny"}),
    "diamant": ([".kkkkk.", "kwttttk", "kttTttk", ".kttTk.", "..ktk..", "...k..."],
                {"t": "teal", "T": "teal_lo", "w": "white"}),
    "pack": (["kkkkkk", "kvVvVk", "kvvvvk", "kvyyvk", "kvyyvk", "kvvvvk", "kVvVvk", "kkkkkk"],
             {"v": "violet", "V": "violet_hi", "y": "gold"}),
    "kugel": ([".kkk.", "kwssk", "kssSk", "ksSSk", ".kkk."], {"s": "sky", "S": "sky_lo", "w": "white"}),
    "gem": (["..k..", ".kpk.", "kpwpk", "kpppk", ".kpk.", "..k.."], {"p": "pink", "w": "white"}),
    "niete": ([".kkkkk.", "kmmmmmk", "kmkmkmk", "kmmmmmk", "kmkkkmk", ".kmmmk.", "..kkk.."],
              {"m": "stone_hi"}),
}


def sym(name):
    rows, key = SYMS[name]
    g = grid(rows, {**{k: C(v) for k, v in key.items()}, "k": OUT})
    return g


SY = 24   # Frame der Rubbel-Symbole (Felder im Spiel sind 32x32)


def center24(g, dy=0):
    img = blank(SY, SY)
    img.alpha_composite(g, ((SY - g.width) // 2, (SY - g.height) // 2 + dy))
    return img


def scratch_symbol(name):
    g = sym(name)
    if name != "niete":
        g = halo(g, {"kleeblatt": "moss_hi", "herz": "pink_hi", "sieben": "deny_hi", "diamant": "teal_hi",
                     "pack": "violet_hi", "kugel": "sky_hi", "gem": "pink_hi"}.get(name, "gold_hi"), .6, 1)
    return center24(g)


def sheet_frame(sheets, name, anim, i=0):
    img, fw, fh, anims = sheets[name]
    f = anims[anim]["frames"][i]
    return img.crop((f * fw, 0, f * fw + fw, fh))


def ore_pile(sheets, kinds, f=0):
    """Erz-Häufchen aus den 8x8-Erz-Bildern des Spiels."""
    img = blank(SY, SY)
    n = len(kinds)
    rows = [[], [], []]
    for i, k in enumerate(kinds):
        rows[0 if i >= n - 1 else 1 if i >= n - 3 else 2].append(k)
    y = SY - 9
    for r in (rows[2], rows[1], rows[0]):
        x0 = (SY - len(r) * 6 - 2) // 2
        for j, k in enumerate(r):
            img.alpha_composite(sheet_frame(sheets, "ore", k), (x0 + j * 6, y))
        y -= 5
    if f:
        sx, sy = [(6, 8), (15, 6), (18, 12), (9, 13)][f % 4]
        star4(img, sx, sy, 2, C("white", 230), C("white"))
    return img


def sym_ball():
    img = blank(SY, SY)
    disc(img, 12, 12, 8, "sky_lo")
    disc(img, 11.5, 11.5, 7, "sky")
    disc(img, 10, 10, 4, "sky_hi")
    put(img, [(8, 8), (9, 8), (8, 9)], "white")
    outline(img)
    return halo(img.crop(img.getbbox()), "sky_hi", .6, 1)


def sym_shard():
    m = R8Mask()
    m.poly([(12, 2), (17, 9), (15, 21), (9, 21), (7, 9)], "p")
    img = blank(SY, SY)
    for (x, y) in m:
        img.putpixel((x, y), C("pink"))
    for y in range(3, 21):   # Facetten
        px(img, 12, y, "pink_hi" if y < 12 else "pink_lo")
    for (x, y) in m:
        if x < 10 and y < 14:
            img.putpixel((x, y), C("pink_hi"))
        if x > 14:
            img.putpixel((x, y), C("pink_lo"))
    put(img, [(11, 5), (11, 6), (10, 8)], "white")
    outline(img)
    return halo(img.crop(img.getbbox()), "pink_hi", .7, 1)


class R8Mask(set):
    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for i in range(len(pts)):
                (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % len(pts)]
                if (y1 <= y + .5 < y2) or (y2 <= y + .5 < y1):
                    xs.append(x1 + (y + .5 - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(int(round(a)), int(round(b))):
                    self.add((x, y))


def sym_key(sheets):
    g = sheet_frame(sheets, "slot_symbols", "key")
    g = g.crop(g.getbbox())
    return halo(g, "gold_hi", .7, 1)


def sym_tools(f=0):
    img = blank(SY, SY)
    # Stiel diagonal
    for i in range(14):
        x, y = 6 + i, 19 - i
        px(img, x, y, "wood"); px(img, x + 1, y, "wood_lo")
    # Kopf der Spitzhacke
    head = [(5, 5), (6, 4), (7, 4), (8, 4), (9, 4), (10, 5), (11, 5), (12, 6), (13, 6), (14, 7), (15, 7), (16, 8),
            (17, 9), (18, 10), (19, 11), (19, 12)]
    for (x, y) in head:
        px(img, x - 1, y + 1, "metal"); px(img, x - 1, y + 2, "metal_lo")
        px(img, x - 1, y, "metal_hi")
    outline(img)
    for k, (sx, sy) in enumerate(((4, 3), (20, 9), (3, 9), (21, 3))):
        if (k + f) % 2 == 0:
            star4(img, sx, sy, 2 if k % 2 == f % 2 else 1, C("torch_hi"), C("white"))
    return img


def sym_pack():
    W, H = 14, 19
    img = blank(W, H)
    rect(img, 0, 2, W - 1, H - 1, OUT)
    rect(img, 1, 3, W - 2, H - 2, C("violet"))
    rect(img, 1, 3, 1, H - 2, C("violet_hi")); rect(img, W - 2, 3, W - 2, H - 2, C("violet_lo"))
    for x in range(0, W):   # Reißkante oben (Zacken)
        y = 1 + (x % 2)
        px(img, x, y, "outline")
        if 0 < x < W - 1:
            px(img, x, y + 1, "violet_hi")
    rect(img, 1, 8, W - 2, 11, C("gold")); rect(img, 1, 8, W - 2, 8, C("gold_hi")); rect(img, 1, 11, W - 2, 11, C("gold_lo"))
    star4(img, W // 2, 15, 1, C("gold_hi"), C("white"))
    return halo(img, "violet_hi", .6, 1)


SEVEN = ["kkkkkkk", "krrrrrk", "krRRrrk", "kkkkrrk", "...krrk", "..krrk.", "..krrk.", ".krrk..", ".krrk..", ".kkkk.."]


def sym_jackpot(f=0):
    img = blank(SY, SY)
    g = grid(SEVEN, {"k": OUT, "r": C("deny"), "R": C("deny_hi")})
    for i in range(3):
        img.alpha_composite(g, (1 + i * 7 + (0 if i < 2 else 0), 9 - (2 if i == 1 else 0)))
    crown = grid(["k..k..k", "kyky kyk".replace(" ", "y"), "kyyyyyk", "kkkkkkk"], {"k": OUT, "y": C("gold")})
    img.alpha_composite(crown, (SY // 2 - 3, 2))
    for i in range(SY):   # Goldleiste unten
        if 1 <= i <= SY - 2:
            px(img, i, 20, "gold" if (i + f) % 3 else "gold_hi"); px(img, i, 21, "gold_lo")
    spots = [(2, 4), (21, 5), (3, 19), (20, 18)]
    sx, sy = spots[f % 4]
    star4(img, sx, sy, 2, C("gold_hi"), C("white"))
    return img


def win_ring(f):
    S = SY
    img = blank(S, S)
    per = [(x, 0) for x in range(S)] + [(S - 1, y) for y in range(1, S)] + [(x, S - 1) for x in range(S - 2, -1, -1)] \
        + [(0, y) for y in range(S - 2, 0, -1)]
    for i, (x, y) in enumerate(per):
        if (i + f * 3) % 8 < 4:
            px(img, x, y, "gold_hi")
        else:
            px(img, x, y, "gold_lo", 200)
    for (x, y) in ((0, 0), (S - 1, 0), (0, S - 1), (S - 1, S - 1)):
        star4(img, x, y, 1 + f % 2, C("white"), C("white"))
    return img


def ticket_icon():
    """Kleines Rubbellos (16x16) für den HUD-Knopf."""
    img = blank(16, 16)
    rect(img, 0, 3, 15, 12, OUT)
    rect(img, 1, 4, 14, 11, C("gold"))
    rect(img, 1, 4, 14, 4, C("gold_hi")); rect(img, 1, 11, 14, 11, C("gold_lo"))
    for y in (6, 8, 10):
        px(img, 0, y, "gold_lo")
    rect(img, 3, 6, 7, 9, C("#c8cce0")); rect(img, 9, 6, 12, 9, C("#c8cce0"))
    put(img, [(4, 7), (5, 8), (10, 7), (11, 7)], C("#7a80a0"))   # Kratzspuren
    star4(img, 13, 2, 2, C("gold_hi"), C("white"))
    return img


def scratch_fx():
    out = []
    for f in range(4):   # Rubbel-Krümel fallen
        img = blank(8, 8)
        rng = random.Random(9)
        for i in range(5):
            x, y = rng.randrange(1, 7), rng.randrange(0, 3) + f * 2
            px(img, x, y, "#d8dcec" if i % 2 else "#a8aec8", 255 - f * 40)
        out.append(img)
    return out


def scratch_coin(tilt):
    S = 12
    img = blank(S, S)
    disc(img, 5.5 + tilt, 5.5, 4.6, "gold")
    disc(img, 5 + tilt, 5, 3, "gold_hi")
    px(img, 6 + tilt, 6, "gold_lo"); px(img, 5 + tilt, 7, "gold_lo")
    outline(img)
    return img


def add_scratch(sheets):
    an, fr = {}, []
    for k in ("bronze", "silber", "gold"):
        an[k] = ([len(fr)], 1)
        fr.append(ticket(k))
    an["holo"] = (range(len(fr), len(fr) + 6), 8)
    fr += [ticket("holo", f) for f in range(6)]
    ic = blank(64, 40)
    ic.alpha_composite(ticket_icon(), (24, 12))
    an["icon"] = ([len(fr)], 1)   # 16x16 mittig im 64x40-Frame; einzeln: Sheet scratch_icon
    fr.append(ic)
    sheets["scratch_ticket"] = sheet(fr, 64, 40, an)
    sheets["scratch_cover"] = sheet([scratch_cover(v) for v in range(3)] + [scratch_cover(v, True) for v in range(3)], 14, 14,
                                    {"cover": ([0, 1, 2], 0), "cover_gold": ([3, 4, 5], 0)})
    fr, an = [], {}

    def add(name, imgs, fps=1):
        an[name] = (range(len(fr), len(fr) + len(imgs)), fps)
        fr.extend(imgs)
    # Bestellung Rubbellos-Thread (Felder 32x32): ore, orebig, ball, shard, key, tools, pack, jackpot
    add("ore", [ore_pile(sheets, ["copper", "coal", "iron"])])
    add("orebig", [ore_pile(sheets, ["gold", "crystal", "gold", "gold", "emerald", "gold"], f) for f in range(4)], 6)
    add("ball", [center24(sym_ball())])
    add("shard", [center24(sym_shard())])
    add("key", [center24(sym_key(sheets))])
    add("tools", [sym_tools(f) for f in range(2)], 4)
    add("pack", [center24(sym_pack())])
    add("jackpot", [sym_jackpot(f) for f in range(4)], 6)
    for n in SYMS:   # weitere Symbole
        if n not in an:
            add(n, [scratch_symbol(n)])
    add("win", [win_ring(f) for f in range(4)], 8)
    sheets["scratch_symbols"] = sheet(fr, SY, SY, an)
    sheets["scratch_icon"] = sheet([ticket_icon()], 16, 16, {"icon": ([0], 1)})
    sheets["scratch_fx"] = sheet(scratch_fx(), 8, 8, {"dust": (range(4), 12)})
    sheets["scratch_coin"] = sheet([scratch_coin(0), scratch_coin(-1), scratch_coin(1)], 12, 12,
                                   {"idle": ([0], 1), "scratch": ([1, 0, 2, 0], 12)})


# =========================================================== Doppelt oder nichts
def coin_face(kind, w=1.0, glint=-1):
    S = 24
    img = blank(S, S)
    rx = max(.8, 9.5 * w)
    if kind == "edge":
        rect(img, 11, 2, 12, 21, C("gold_lo")); px(img, 11, 2, "gold_hi")
        outline(img)
        return img
    hi, md, lo = ("gold_hi", "gold", "gold_lo") if kind == "win" else ("#b0a8c8", "#6a6088", "#3a3058")
    for y in range(S):
        for x in range(S):
            dx, dy = (x + .5 - 12) / rx, (y + .5 - 12) / 9.5
            if dx * dx + dy * dy <= 1:
                img.putpixel((x, y), C(md))
                if dx * dx + dy * dy > .72:
                    img.putpixel((x, y), C(lo if dx + dy > 0 else hi))
    if w > .6:
        if kind == "win":
            tw = text_w("x2")
            ox = 12 - tw // 2
            text(img, "x2", ox, 10, C("gold_dk"), None)
            text(img, "x2", ox, 9, C("white"))
        else:   # Riss + traurige Krümel-Augen
            for (x, y) in ((10, 6), (11, 7), (11, 8), (12, 9), (12, 10), (13, 11), (12, 12), (12, 13)):
                px(img, int(12 + (x - 12) * w), y, "outline")
            px(img, int(12 - 4 * w), 14, "outline"); px(img, int(12 + 4 * w), 14, "outline")
            for x in range(-2, 3):
                px(img, int(12 + x * w), 17 - (1 if abs(x) == 2 else 0), "outline")
    outline(img)
    if glint >= 0:
        star4(img, 7 + glint * 3, 6 + glint, 2 if glint % 2 == 0 else 1, C("white"), C("white"))
    return img


def coin_frames():
    spin = []
    ws = [1, .7, .35, 0, .35, .7, 1, .7, .35, 0, .35, .7]
    for i, w in enumerate(ws):
        face = "win" if (i < 3 or i >= 9) else "lose"
        spin.append(coin_face("edge") if w == 0 else coin_face(face, w))
    idle = [coin_face("win", 1, g) for g in range(4)]
    return spin, idle


def dbl_button(state, f=0):
    W, H = 48, 20
    img = blank(W, H)
    if state == "off":
        hi, md, lo = C("#6a6088"), C("#4a4068"), C("#2a2440")
    else:
        hi, md, lo = C("#ff9a8a"), C("#e04a5a"), C("#8a1e3a")
    press = 1 if state == "press" else 0
    top = 1 + press
    rect(img, 1, top - 1, W - 2, H - 2, OUT); rect(img, 0, top, W - 1, H - 3, OUT)
    if not press:
        rect(img, 1, H - 3, W - 2, H - 2, C("#5a1028") if state != "off" else C("#1a1628"))   # Kante unten
        rect(img, 0, H - 4, W - 1, H - 3, OUT); rect(img, 1, H - 2, W - 2, H - 2, OUT)
    body_bot = H - 5 + press
    rect(img, 1, top, W - 2, body_bot, md)
    rect(img, 1, top, W - 2, top, hi); rect(img, 1, top, 1, body_bot, hi)
    rect(img, W - 2, top + 1, W - 2, body_bot, lo); rect(img, 2, body_bot, W - 2, body_bot, lo)
    rect(img, 1, body_bot + 1, W - 2, body_bot + 1, OUT)
    if state == "hover":
        for x in range(3, W - 3, 2):
            px(img, x, top + 1, "white", 120)
    # Münze links, dann "x2 ?"
    coin = coin_face("win", .5).crop((5, 2, 19, 22)).resize((7, 10), Image.NEAREST)
    img.alpha_composite(coin, (5, top + 2))
    tc = C("white") if state != "off" else C("#8a80a8")
    x = text(img, "x2", 16, top + 4, tc, C("#5a1028") if state != "off" else None)
    text(img, "?", x + 3, top + 4, C("gold_hi") if state != "off" else tc, C("#5a1028") if state != "off" else None)
    if state == "glow":
        a = [60, 110, 160, 110][f]
        for x in range(W):
            px(img, x, 0, "gold_hi", a)
        for y in range(H):
            blend(img, 0, y, C("gold_hi"), a // 2); blend(img, W - 1, y, C("gold_hi"), a // 2)
    return img


def add_double(sheets):
    spin, idle = coin_frames()
    fr = spin + idle + [coin_face("win"), coin_face("lose")]
    sheets["double_coin"] = sheet(fr, 24, 24, {
        "spin": (range(0, 12), 16), "idle": (range(12, 16), 5), "win": ([16], 1), "lose": ([17], 1)})
    fr = [dbl_button(s) for s in ("idle", "hover", "press", "off")] + [dbl_button("glow", f) for f in range(4)]
    sheets["double_button"] = sheet(fr, 48, 20, {"idle": ([0], 1), "hover": ([1], 1), "press": ([2], 1), "off": ([3], 1),
                                                  "glow": (range(4, 8), 6)})


# =========================================================== Level-Vorschau-Icons, Stufe II
NEW_ICONS = {
    # nächster Level: Pfeil hoch über Stufe
    "next_level": ["....kk....", "...kyyk...", "..kyhyyk..", ".kyyyyyyk.", "kkkkyykkkk", "...kyyk...", "...kyyk...",
                   "kkkkkkkkkk", "kmmmmmmmmk", "kkkkkkkkkk"],
    # Geschenk (Belohnung bei Level-Up)
    "gift": ["..kk.kk...", ".kpkkpk...", "kkkkkkkkkk", "kppppyppk.", "kkkkkkkkkk", ".kppyppk..", ".kppyppk..",
             ".kppyppk..", ".kPPyPPk..", ".kkkkkkk.."],
    # Geheimnis (?)
    "mystery": ["..kkkkk...", ".kvvvvvk..", "kvvkkkvvk.", "kvk..kvvk.", "....kvvk..", "...kvvk...", "...kvk....",
                "...kkk....", "...kvk....", "...kkk...."],
    # Freischaltung bald: offenes Schloss
    "unlock_soon": ["..kkkk....", ".kmmmmk...", ".kk..kmk..", "......kmk.", "kkkkkkkkk.", "kyyyyyyyk.", "kyyykyyyk.",
                    "kyyykyyyk.", "kYYYYYYYk.", "kkkkkkkkk."],
    # nächstes Pack
    "next_pack": ["kkkkkkkk..", "kvVvVvvk..", "kkkkkkkk..", "kvvvvvvk..", "kvvyyvvk..", "kvyhhyvk..", "kvvyyvvk..",
                  "kvvvvvvk..", "kVvVvVvk..", "kkkkkkkk.."],
    # nächstes Laden-Upgrade (Tüte mit +)
    "next_shop": ["...kkk....", "..k...k...", ".kkkkkkk..", ".kaaaaak..", "kaaakaaak.", "kaakkkaak.", "kaaakaaak.",
                  "kaaaaaaak.", "kAAAAAAAk.", ".kkkkkkk.."],
    # Stufe II: zwei Balken mit Glanz
    "tier2": ["kkkk.kkkk.", "kyhk.kyhk.", "kyyk.kyyk.", "kyyk.kyyk.", "kyyk.kyyk.", "kyyk.kyyk.", "kyyk.kyyk.",
              "kYYk.kYYk.", "kkkk.kkkk.", ".........."],
    "fusion": ["kkk...kkk.", "kpk...ksk.", "kkkk.kkkk.", "...kyk....", "..kyhyk...", "...kyk....", "....k.....",
               "...kvk....", "...kvk....", "...kkk...."],
    "album": [".kkkkkkk..", "kVvvvvvvk.", "kVvkkkvvk.", "kVvkykvvk.", "kVvkkkvvk.", "kVvvvvvvk.", "kVvkkkkvk.",
              "kVvvvvvvk.", "kVkkkkkkk.", ".kk......."],
    "scratch": ["kkkkkkkkkk", "kmmmyymmmk", "kmeeeeeemk", "kmeeeeeemk", "kmeeAeAemk", "kmeeeeeemk", "kmmmmmmmmk",
                "kkkkkkkkkk", "..........", ".........."],
    "double": ["..kkkkk...", ".kyyyyyk..", "kyhyyyyyk.", "kyk.kyyyk.", "kyyky.kyk.", "kyk.k.kyk.", "kyyyyyyyk.",
               ".kYYYYYk..", "..kkkkk...", ".........."],
    "shiny": ["....k.....", "...kyk....", "kkkkhkkkk.", "kyyhwhyyk.", ".kyyhyyk..", "..kyyyk...", ".kyyk.yk..",
              ".kyk..kyk.", ".kk....kk.", ".........."],
}
NEW_GLOW = {"next_level": "gold_hi", "gift": "pink_hi", "mystery": "violet_hi", "unlock_soon": "gold_hi",
            "next_pack": "violet_hi", "next_shop": "white", "tier2": "gold_hi", "fusion": "gold_hi",
            "album": "violet_hi", "scratch": "white", "double": "gold_hi", "shiny": "white"}


def icon_img(rows):
    from make_sprites import from_grid
    wd = max(len(r) for r in rows)
    g = from_grid([r.ljust(wd, ".") for r in rows], ICON_KEY)
    g = g.crop(g.getbbox())
    img = blank(12, 12)
    img.alpha_composite(g, ((12 - g.width) // 2, (12 - g.height) // 2))
    return img, g


def add_preview_icons(sheets):
    fr, rel = [], {}
    _, _, anims = sheets["ui_icons"][1:]
    for name, rows in NEW_ICONS.items():
        assert name not in anims, name
        img, g = icon_img(rows)
        rel[name] = ([len(fr)], 1)
        fr.append(img)
        gl = halo(g, NEW_GLOW[name], .7, 1)
        im2 = blank(12, 12)
        im2.alpha_composite(gl, ((12 - gl.width) // 2, (12 - gl.height) // 2))
        rel[name + "_glow"] = ([len(fr)], 1)
        fr.append(im2)
    append(sheets, "ui_icons", fr, rel)


TIER_COL = {"I": ("#f0b080", "#c07040", "#7a4020"), "II": ("#ffffff", "#c8cce0", "#7a80a0"),
            "III": ("gold_hi", "gold", "gold_lo"), "IV": ("violet_hi", "violet", "violet_lo"),
            "V": (None, None, None)}


def tier_badge(n, f=0):
    W, H = 16, 9
    img = blank(W, H)
    hi, md, lo = TIER_COL[n]
    rect(img, 1, 0, W - 2, H - 1, OUT); rect(img, 0, 1, W - 1, H - 2, OUT)
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if n == "V":
                img.putpixel((x, y), hue((x + y) / 18 + f / 6, .45, 1))
            else:
                img.putpixel((x, y), C(hi) if y == 1 else C(lo) if y == H - 2 else C(md))
    tw = text_w(n)
    text(img, n, (W - tw) // 2, 2, C("outline"))
    return img


def tier_glow(f):
    """24x24 Rahmen-Glanz für Upgrades der Stufe II+ (über das Icon-Feld legen)."""
    S = 24
    img = blank(S, S)
    per = [(x, 0) for x in range(S)] + [(S - 1, y) for y in range(1, S)] + [(x, S - 1) for x in range(S - 2, -1, -1)] \
        + [(0, y) for y in range(S - 2, 0, -1)]
    n = len(per)
    head = f * n // 8
    for i, (x, y) in enumerate(per):
        d = (head - i) % n
        if d < 10:
            a = 255 - d * 22
            px(img, x, y, "white" if d < 2 else "gold_hi", a)
            ix, iy = min(S - 2, max(1, x)), min(S - 2, max(1, y))
            px(img, ix, iy, "gold", a // 2)
        else:
            px(img, x, y, "gold_lo", 110)
    for (x, y) in ((0, 0), (S - 1, 0), (0, S - 1), (S - 1, S - 1)):
        px(img, x, y, "gold_hi")
    star4(img, 3 + (f * 3) % 18, 3 + (f * 5) % 18, 2 if f % 2 else 1, C("gold_hi", 200), C("white"))
    return img


def add_tiers(sheets):
    fr, an = [], {}
    for n in ("I", "II", "III", "IV"):
        an[n] = ([len(fr)], 1)
        fr.append(tier_badge(n))
    an["V"] = (range(len(fr), len(fr) + 6), 8)
    fr += [tier_badge("V", f) for f in range(6)]
    sheets["tier_badge"] = sheet(fr, 16, 9, an)
    sheets["tier_glow"] = sheet([tier_glow(f) for f in range(8)], 24, 24, {"glow": (range(8), 10)})


# =========================================================== Mehr Block-Varianten
def extra_block_deco(img, layer, v, rng):
    """Kleine Funde im Gestein: Kiesel, Haarrisse, Glimmer, Muschel, Würmchen."""
    pick = v % 4
    if pick == 0:   # Kiesel-Nest
        for i in range(3):
            x, y = rng.randrange(3, 12), rng.randrange(3, 12)
            put(img, [(x, y), (x + 1, y)], "stone_hi" if layer not in ("magma", "obsidian") else "obs_hi")
            put(img, [(x, y + 1), (x + 1, y + 1)], "stone_lo")
    elif pick == 1:   # Haarriss
        x, y = rng.randrange(3, 8), rng.randrange(2, 6)
        for k in range(7):
            put(img, [(x, y)], "outline")
            x += rng.choice((0, 1, 1)); y += 1
    elif pick == 2:   # Glimmer
        for i in range(4):
            x, y = rng.randrange(2, 14), rng.randrange(2, 14)
            put(img, [(x, y)], "white" if i == 0 else "pearl_hi")
    else:   # winzige Muschel / Wurzel je nach Schicht
        x, y = rng.randrange(4, 10), rng.randrange(4, 10)
        if layer in ("dirt", "loam", "grass"):
            put(img, [(x, y), (x + 1, y), (x + 2, y + 1), (x + 3, y + 1)], "wood_lo")
            put(img, [(x + 1, y + 1)], "dirt_lo")
        else:
            put(img, [(x + 1, y), (x, y + 1), (x + 1, y + 1), (x + 2, y + 1), (x + 1, y + 2)], "pearl")
            put(img, [(x + 1, y + 1)], "pearl_lo")
    return img


def add_more_variants(sheets):
    import sprites_round7 as R7
    img, fw, fh, anims = sheets["block"]
    frames = frames_of(img, fw)
    anims = dict(anims)
    new = []
    for layer in M.LAYERS:
        a = anims[layer]
        start = len(frames) + len(new)
        for v in range(10, 14):
            im = M.layer_block(layer, v)
            rng = random.Random(M.seed_of("r9layer", layer, v))
            extra_block_deco(im, layer, v, rng)
            new.append(im)
        anims[layer] = {"frames": list(a["frames"]) + list(range(start, start + 4)), "fps": 0}
    sheets["block"] = (strip(frames + new), fw, fh, anims)
    # Block-Arten: je eine weitere Variante (gespiegelt + eigene Funken)
    img, fw, fh, anims = sheets["block_kind"]
    frames = frames_of(img, fw)
    anims = dict(anims)
    new = []
    for kind in ("zaeh", "urgestein", "eisen", "panzer", "glut", "tresor"):
        a = anims.get(kind)
        if not a:
            continue
        try:
            im = R7.kind_block(kind, 3)
        except Exception:
            im = frames[a["frames"][0]].transpose(Image.FLIP_LEFT_RIGHT)
        anims[kind] = {"frames": list(a["frames"]) + [len(frames) + len(new)], "fps": 0}
        new.append(im)
    sheets["block_kind"] = (strip(frames + new), fw, fh, anims)


# =========================================================== Deko-Varianten
HUE_VARIANTS = {   # Deko -> Farbtöne (Hue-Verschiebung) für weitere Varianten
    "mushroom": (.35, .62), "mushroom_big": (.5, .8), "mushroom_glow": (.2, .55), "crystal_small": (.3, .55, .8),
    "crystal_big": (.25, .6), "crystal_cluster": (.4, .75), "gems_teal": (.6,), "gems_pink": (.4,), "geode": (.5,),
    "clay_pot": (.1, .6), "lantern": (.55,), "moss_patch": (.15,), "obsidian_shard": (.3,), "barrel_old": (.05,),
}


def hue_shift(img, dh, sat_min=.18):
    out = img.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = p[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < sat_min:
                continue
            r2, g2, b2 = colorsys.hsv_to_rgb((h + dh) % 1, s, v)
            p[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
    return out


def squash_candle(img, rows=3):
    """Heruntergebrannt: einige Zeilen unter der Spitze herausnehmen, Spitze rutscht nach unten."""
    bb = img.getbbox()
    if not bb or bb[3] - bb[1] < rows + 6:
        return img
    cut = bb[1] + 3
    out = blank(img.width, img.height)
    out.alpha_composite(img.crop((0, cut + rows, img.width, img.height)), (0, cut + rows))
    out.alpha_composite(img.crop((0, 0, img.width, cut)), (0, rows))
    return out


def add_deco_variants(sheets):
    img, fw, fh, anims = sheets["cave_deco"]
    frames = frames_of(img, fw)
    anims = dict(anims)
    new = []

    def add(name, imgs):
        a = anims[name]
        start = len(frames) + len(new)
        new.extend(imgs)
        anims[name] = {"frames": list(a["frames"]) + list(range(start, start + len(imgs))), "fps": 0}
    for name, hs in HUE_VARIANTS.items():
        a = anims.get(name)
        if not a or len(a["frames"]) != 1:
            continue
        base = frames[a["frames"][0]]
        add(name, [hue_shift(base, h) for h in hs])
    for name in ("candle", "stalagmite", "bones", "skull"):
        a = anims.get(name)
        if not a or len(a["frames"]) != 1:
            continue
        base = frames[a["frames"][0]]
        if name == "candle":
            add(name, [squash_candle(base, 3), squash_candle(base, 5)])
        elif name == "stalagmite":
            add(name, [squash_candle(base, 4)])
        else:   # Knochen/Schädel mit Moos-Fleck
            v = base.copy()
            bb = v.getbbox()
            if bb:
                rng = random.Random(name)
                for i in range(4):
                    x, y = rng.randrange(bb[0] + 1, bb[2] - 1), rng.randrange(bb[1] + 1, bb[3] - 1)
                    if v.getpixel((x, y))[3] and v.getpixel((x, y))[:3] != OUT[:3]:
                        v.putpixel((x, y), C("moss_lo"))
            add(name, [v])
    sheets["cave_deco"] = (strip(frames + new), fw, fh, anims)
    # neue Deko für die Schatzgrotte
    fr, rel = [], {}
    for name, fn in SCHATZ_DECO.items():
        imgs = fn()
        rel[name] = (list(range(len(fr), len(fr) + len(imgs))), {"coin_garland": 3, "clover_glow": 4}.get(name, 1))
        fr.extend(imgs)
    append(sheets, "cave_deco", fr, rel)


# =========================================================== Schatzgrotte (Seitenhöhle)
TREASURE = {"tre_hi": "#ffe8a0", "tre": "#d0943a", "tre_lo": "#7a4a22", "tre_dk": "#2a160e"}
for _k, _v in TREASURE.items():
    M.PALETTE.setdefault(_k, _v)
BIOME["schatz"] = ("tre_dk", "tre_lo", "tre")


def coin_px(img, x, y, dim=0.0, wrap=True):
    put_ = (lambda xx, yy, c: wput(img, xx, yy, c)) if wrap else (lambda xx, yy, c: px(img, xx, yy, c))
    for (dx, dy) in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        put_(x + dx, y + dy, mix("gold", "deep", dim))
    put_(x - 1, y - 1, mix("gold_hi", "deep", dim))
    put_(x + 1, y + 1, mix("gold_lo", "deep", dim))


def bg_schatz(v):
    img, rng = biome_base("schatz", 271 + v)
    for i in range(10 + v * 3):   # eingeschlossene Münzen
        coin_px(img, rng.randrange(64), rng.randrange(64), .55)
    for i in range(2):   # alte Truhen-Umrisse
        x, y = rng.randrange(64), rng.randrange(64)
        for dx in range(9):
            wput(img, x + dx, y, mix("tre_lo", "deep", .2)); wput(img, x + dx, y + 6, mix("tre_lo", "deep", .2))
        for dy in range(7):
            wput(img, x, y + dy, mix("tre_lo", "deep", .2)); wput(img, x + 8, y + dy, mix("tre_lo", "deep", .2))
        wput(img, x + 4, y + 2, mix("gold", "deep", .4))
    for i in range(3):   # verlorene Karten (Rechtecke)
        x, y = rng.randrange(64), rng.randrange(64)
        for dy in range(6):
            for dx in range(4):
                wput(img, x + dx, y + dy, mix("violet_lo" if i % 2 else "sky_lo", "deep", .55))
    for i in range(14):
        wput(img, rng.randrange(64), rng.randrange(64), mix("tre_hi", "deep", .5))
    return img


def mid_schatz(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(8):   # Münzberge am Boden
        x = rng.randrange(MW)
        h = rng.randrange(14, 44)
        w0 = rng.randrange(12, 26)
        for y in range(MH - h, MH):
            t = (y - (MH - h)) / h
            w = int(w0 * math.sqrt(t))
            for dx in range(-w, w + 1):
                c = shade("tre_lo", 200) if dx < w - 1 else shade("tre_dk", 220)
                if dx == -w:
                    c = shade("tre", 160)
                wput(img, x + dx, y, c)
                hsh = (dx * 73856093 ^ y * 19349663 ^ x * 83492791) & 1023
                if hsh < 60:
                    wput(img, x + dx, y, shade("gold", 170))
                elif hsh < 75:
                    wput(img, x + dx, y, shade("gold_hi", 160))
        wput(img, x, MH - h, shade("tre_hi", 200))
    for i in range(7):   # Tropfsteine mit hängenden Ketten
        x = rng.randrange(MW)
        ln = rng.randrange(18, 60)
        w0 = rng.randrange(2, 5)
        col_shape(img, x, 0, ln, lambda t: round(w0 * (1 - t) ** 1.2), shade("tre_lo", 150), shade("tre_dk", 190),
                  shade("tre", 110))
        if i % 2 == 0:
            for k in range(ln, ln + rng.randrange(12, 30), 2):
                wput(img, x, k, shade("gold_lo", 150))
            wput(img, x, ln + 30, shade("gold", 170))
    for i in range(16):   # schwebender Goldstaub
        wput(img, rng.randrange(MW), rng.randrange(20, MH - 40), shade("gold_hi", 120))
    return img


def deco_coin_pile():
    out = []
    for v in range(1):
        img = blank(16, 16)
        rng = random.Random(31)
        for y in range(9, 16):
            w = (y - 8) * 1
            for x in range(8 - w, 8 + w):
                img.putpixel((x, y), C("gold") if (x + y) % 3 else C("gold_lo"))
        for i in range(6):
            x, y = rng.randrange(4, 12), rng.randrange(11, 15)
            px(img, x, y, "gold_hi")
        px(img, 8, 9, "white")
        outline(img)
        out.append(img)
    return out


def deco_chest_old():
    img = blank(16, 16)
    g = grid(["..kkkkkkkkkk..", ".kwwwwwwwwwwk.", "kwWWWWWWWWWWwk", "kkkkkkkkkkkkkk", "kwwwwwkkwwwwwk",
              "kwwwwkyykwwwwk", "kwwwwkyykwwwwk", "kwwwwwkkwwwwwk", "kWWWWWWWWWWWWk", "kkkkkkkkkkkkkk"],
             {"k": OUT, "w": C(WOOD[1]), "W": C(WOOD[2]), "y": C("gold")})
    img.alpha_composite(g, (1, 6))
    for x in range(3, 13, 3):   # Goldglanz unter dem Deckel
        px(img, x, 8, "gold_hi")
    return [img]


def deco_clover_glow():
    out = []
    base = grid([".gg.gg.", "gGggGgg", "gggggg.", ".ggkgg.", "gGggGgg", "gggggg.", ".gg.gg.", "...kk..", "....k..",
                 "....k.."], {"g": C("moss"), "G": C("moss_hi"), "k": C("moss_lo")})
    for f in range(4):
        img = blank(16, 16)
        g = halo(base, "moss_hi", [.5, .8, 1, .8][f], 1)
        img.alpha_composite(g, ((16 - g.width) // 2, 16 - g.height))
        out.append(img)
    return out


def deco_card_lost():
    img = blank(16, 16)
    c = mini_card("epic", 8, 11)
    r = c.rotate(-20, resample=Image.NEAREST, expand=True)
    img.alpha_composite(r, ((16 - r.width) // 2, 16 - r.height))
    return [img]


def deco_idol():
    img = blank(16, 16)
    g = grid(["..kkk..", ".kyhyk.", ".kyky k".replace(" ", "y"), ".kyyyk.", "..kyk..", ".kyyyk.", "kyyyyyk", "kyyyyyk",
              ".kyyyk.", ".kyyyk.", "kkkkkkk", "kmmmmmk", "kkkkkkk"], {"k": OUT, "y": C("gold"), "h": C("gold_hi"),
                                                                       "m": C("stone")})
    img.alpha_composite(g, (4, 3))
    px(img, 6, 5, "deny"); px(img, 8, 5, "deny")
    return [img]


def deco_coin_garland():
    out = []
    for f in range(3):
        img = blank(16, 16)
        for y in range(0, 10):
            x = 8 + round(math.sin(y / 3 + f * 2) * .8)
            px(img, x, y, "gold_lo")
            if y % 3 == 2:
                coin_px(img, x, y, 0, wrap=False)
        out.append(img)
    return out


SCHATZ_DECO = {"coin_pile": deco_coin_pile, "chest_old": deco_chest_old, "clover_glow": deco_clover_glow,
               "card_lost": deco_card_lost, "idol": deco_idol, "coin_garland": deco_coin_garland}


def add_schatz_biome(sheets):
    append(sheets, "biome_bg", [bg_schatz(1), bg_schatz(2)], {"bg_schatz_1": ([0], 1), "bg_schatz_2": ([1], 1)})
    append(sheets, "biome_mid", [mid_schatz(407)], {"mid_schatz": ([0], 1)})


# =========================================================== Einstieg
def add_round9(sheets):
    add_card_shiny(sheets)
    add_fusion(sheets)
    add_album(sheets)
    add_vitrine(sheets)
    add_scratch(sheets)
    add_double(sheets)
    add_preview_icons(sheets)
    add_tiers(sheets)
    add_more_variants(sheets)
    add_deco_variants(sheets)
    add_schatz_biome(sheets)
