"""Iterationsrunde 3: Fuesse fuer alle Arbeiter, Holz/Bauen, Feld-Struktur, Monster,
Friedhof, XP/Powerups/Loot, Zonen-Erze und -Ereignisse.

Wird von make_sprites.main() nach Runde 2 aufgerufen: add_round3(sheets).
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, rect, from_grid, strip, halo
from sprites_round1 import blank, frames_of, append, put, disc, outline, alpha_mul

K = "outline"
NEW_COLORS = {
    "slime_hi": "#c8ff9e", "slime": "#7fdc5a", "slime_lo": "#3f9a45",
    "lava_hi": "#ffd27a", "lava": "#ff8a3c", "lava_lo": "#c2412e",
    "bark_hi": "#8a6a5a", "bark": "#5e4440", "bark_lo": "#3c2a30",
    "leaf_hi": "#9ff0e0", "leaf": "#4fc0b4", "leaf_lo": "#2a7a86",
    "rock_hi": "#3a3150", "rock": "#2a2340", "rock_lo": "#1a1428",
    "xp_hi": "#e6ffb0", "xp": "#8cf05a", "xp_lo": "#3aa860",
    "amber_hi": "#ffe39a", "amber": "#ffab3a", "amber_lo": "#b8641e",
    "jade_hi": "#c9ffd9", "jade": "#4fd69a", "jade_lo": "#1f8a6a",
    "sapph_hi": "#c9dcff", "sapph": "#4f7dff", "sapph_lo": "#2a3db8",
    "ruby_hi": "#ffc0c8", "ruby": "#ff3a5c", "ruby_lo": "#a81c42",
    "void_hi": "#f0e0ff", "void": "#7a3cff", "void_lo": "#2a0e6a",
    "sun2_hi": "#ffffff", "sun2": "#fff27a", "sun2_lo": "#ffa02a",
    "bronze": "#c47a48", "silver": "#c8cde6", "diamond": "#8ff3ff",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)


def anim_frames(n, start=0, fps=6):
    return {"frames": list(range(start, start + n)), "fps": fps}


# =========================================================== Fuesse
def _runs(f, y):
    W = f.width
    runs, x = [], 0
    while x < W:
        if f.getpixel((x, y))[3] > 0:
            s = x
            while x < W and f.getpixel((x, y))[3] > 0:
                x += 1
            runs.append((s, x - 1))
        else:
            x += 1
    return runs


def _main_color(f):
    cnt = {}
    for y in range(f.height // 2, f.height):  # Runde 30: nur unten zaehlen (5 Koerper-Toene, Hut/Kappe oben)
        for x in range(f.width):
            p = f.getpixel((x, y))
            if p[3] == 255 and p != rgba(K):
                cnt[p] = cnt.get(p, 0) + 1
    return max(cnt, key=cnt.get) if cnt else rgba("crumb")


def _darken(c, t=.72):
    return (int(c[0] * t), int(c[1] * t), int(c[2] * t), 255)


def add_feet(f, fill, step=0, mw=4):
    """Zwei kleine Schuhe unter den Koerper. step: -1/0/1 verschiebt sie gegenlaeufig (Laufen)."""
    W, H = f.size
    # Koerperunterkante: unterste Zeile mit einem Lauf >= mw Pixel
    b = None
    for y in range(H - 1, -1, -1):
        if any(e - s + 1 >= mw for s, e in _runs(f, y)):
            b = y
            break
    if b is None:
        return f
    out = f.copy()
    if b == H - 1:  # steht am Boden: wenn oben Platz ist, 1 Pixel anheben, sonst Fuesse ueberlappen
        top = f.getbbox()[1]
        if top >= 1:
            out = blank(W, H)
            out.alpha_composite(f.crop((0, 1, W, H)), (0, 0))
        b -= 1
    for y in range(b + 1, H):  # alte Fuss-Pixel weg
        for x in range(W):
            out.putpixel((x, y), CLEAR)
    # Koerperbreite in den 3 untersten Zeilen
    s0, e0 = W, -1
    for y in range(max(0, b - 3), b + 1):
        for s, e in _runs(out, y):
            if e - s + 1 >= mw:
                s0, e0 = min(s0, s), max(e0, e)
    cx = (s0 + e0) / 2
    half = max(3 if e0 - s0 >= 8 else 2, round((e0 - s0 + 1) * .24))  # Runde 30: runde Körper sind unten schmaler, Füße nie zusammenkleben
    y0 = min(b + 1, H - 2)
    sole = _darken(fill, .55)
    for side, off in ((-1, -step), (1, step)):
        fx = round(cx + side * half) + off
        xs = [fx - 1, fx, fx + 1]
        # Schuh: Fuellung, Spitze nach rechts (Blickrichtung), Sohle darunter wenn Platz
        shine = tuple(min(255, int(c + (255 - c) * .22)) for c in fill[:3]) + (255,)
        for x in xs:
            if 0 <= x < W:
                out.putpixel((x, y0), shine if x == xs[0] else fill)  # Runde 30: Glanz oben an der Ferse
        if 0 <= xs[-1] + 1 < W and out.getpixel((xs[-1] + 1, y0))[3] == 0:
            out.putpixel((xs[-1] + 1, y0), rgba(K))
        if 0 <= xs[0] - 1 < W and out.getpixel((xs[0] - 1, y0))[3] == 0:
            out.putpixel((xs[0] - 1, y0), rgba(K))
        if y0 + 1 < H:
            for x in xs + [xs[-1] + 1]:
                if 0 <= x < W:
                    out.putpixel((x, y0 + 1), sole if xs[0] < x <= xs[-1] else rgba(K))  # runde Ferse
        else:
            # am Bildrand: Sohle dunkler einfaerben, damit der Schuh Form hat
            if 0 <= xs[0] < W:
                out.putpixel((xs[0], y0), sole)
    return out


SKIP_FEET = ("krumel_glieder", "krumel_geist")  # Glieder hat Beine, Geist schwebt


def feet_for_sheet(name, sheet):
    img, fw, fh, anims = sheet
    frames = frames_of(img, fw)
    fill = _darken(_main_color(frames[0]), .8)
    walk = set()
    for a, d in anims.items():
        if a.startswith("walk") or a == "run":
            walk.update(d["frames"])
    out = []
    for i, f in enumerate(frames):
        step = 0
        if i in walk:
            step = (-1, 0, 1, 0)[sorted(walk).index(i) % 4]
        out.append(add_feet(f, fill, step, mw=4 if fw <= 16 else 6))
    return (strip(out), fw, fh, anims)


def all_feet(sheets):
    for name in list(sheets):
        if name.startswith("krumel") and not name.startswith(SKIP_FEET):
            sheets[name] = feet_for_sheet(name, sheets[name])




# =========================================================== Helfer
KEY = {"k": K, "w": "white", "y": "gold", "Y": "gold_lo", "h": "gold_hi", "t": "teal", "T": "teal_lo", "u": "teal_hi",
       "v": "violet", "V": "violet_lo", "i": "violet_hi", "p": "pink", "P": "pink_lo", "q": "pink_hi",
       "m": "metal", "M": "metal_lo", "n": "metal_hi", "g": "moss", "G": "moss_lo", "j": "moss_hi",
       "d": "wood", "D": "wood_lo", "b": "bark", "B": "bark_lo", "a": "bark_hi",
       "s": "slime", "S": "slime_lo", "z": "slime_hi", "l": "lava", "L": "lava_lo", "x": "lava_hi",
       "e": "stone_hi", "E": "stone", "F": "stone_lo", "r": "deny", "R": "deny_hi",
       "c": "crumb", "C": "crumb_lo", "o": "clay", "O": "clay_lo", "f": "torch", "!": "torch_hi",
       "1": "xp_hi", "2": "xp", "3": "xp_lo", "4": "bronze", "5": "silver", "6": "diamond",
       "7": "rock_hi", "8": "rock", "9": "rock_lo", "#": "leaf", "%": "leaf_lo", "&": "leaf_hi",
       "@": "sky", "$": "sky_lo", "*": "spark"}


def G(rows):
    wd = max(len(r) for r in rows)
    return from_grid([r.ljust(wd, ".") for r in rows], KEY)


def centered(img, w, h, dx=0, dy=0, bottom=False):
    out = blank(w, h)
    x = (w - img.width) // 2 + dx
    y = (h - img.height if bottom else (h - img.height) // 2) + dy
    out.alpha_composite(img, (x, y)) if x >= 0 and y >= 0 else out.paste(img, (x, y), img)
    return out


def glow_frame(img, w, h, color, strength=.8, dx=0, dy=0, bottom=False):
    bb = img.getbbox()
    g = halo(img.crop(bb), color, strength, 1)
    return centered(g, w, h, dx, dy, bottom)


def sheet(frames, fw, fh, anims):
    return (strip(frames), fw, fh, anims)


def seq(names_counts, fps_map=None):
    """[(name, n)] -> anims mit fortlaufenden Frames."""
    a, i = {}, 0
    for name, n in names_counts:
        a[name] = {"frames": list(range(i, i + n)), "fps": (fps_map or {}).get(name, 6)}
        i += n
    return a


def rng_for(*parts):
    return random.Random(M.seed_of(*parts))


# =========================================================== Holz & Bauen
def cave_tree(kind, f):
    """16x32: knorriger Hoehlenbaum, Stamm unten, Krone oben (wiegt leicht)."""
    img = blank(16, 32)
    r = rng_for("tree", kind)
    sway = [0, 1, 0, -1][f % 4] if kind != "tree_c" else [0, 1, 1, 0][f % 4]
    # Stamm
    for y in range(14, 32):
        bend = round(math.sin((y - 14) / 6 + (1 if kind == "tree_b" else 0)) * 1.2)
        top_sway = sway if y < 20 else 0
        x0 = 6 + bend + top_sway
        w = 3 if y < 26 else 4 if y < 30 else 6
        if y >= 30:
            x0 -= 1
        for x in range(x0, x0 + w):
            put(img, [(x, y)], "bark_hi" if x == x0 else "bark_lo" if x == x0 + w - 1 else "bark")
    # Wurzeln
    put(img, [(3, 31), (4, 31), (4, 30), (12, 31), (11, 31), (11, 30)], "bark")
    # Aeste
    put(img, [(4 + sway, 16), (5 + sway, 17), (11 + sway, 15), (10 + sway, 16)], "bark")
    # Krone
    cols = {"tree_a": ("leaf_hi", "leaf", "leaf_lo"), "tree_b": ("violet_hi", "violet", "violet_lo"),
            "tree_c": ("moss_hi", "moss", "moss_lo")}[kind]
    blobs = {"tree_a": [(8, 9, 6), (4, 12, 3.5), (12, 12, 3.5), (8, 4, 3.5)],
             "tree_b": [(8, 8, 5), (3, 13, 3), (13, 11, 3), (6, 3, 3), (11, 4, 2.6)],
             "tree_c": [(8, 10, 5.5), (5, 5, 3), (11, 6, 3)]}[kind]
    crown = blank(16, 32)
    for (cx, cy, rr) in blobs:
        disc(crown, cx + sway, cy, rr, cols[1])
    px = crown.load()
    for y in range(32):
        for x in range(16):
            if px[x, y][3]:
                # Licht von oben links
                if y > 0 and x > 0 and px[x - 1, y - 1][3] == 0:
                    px[x, y] = rgba(cols[0])
                elif (y + 1 < 32 and px[x, y + 1][3] == 0) or (x + 1 < 16 and px[x + 1, y][3] == 0):
                    px[x, y] = rgba(cols[2])
                elif r.random() < .08:
                    px[x, y] = rgba(cols[2])
    img.alpha_composite(crown)
    outline(img)
    # Moos am Stamm, leuchtende Pilze / Fruechte
    put(img, [(6, 22), (6, 23), (7, 26)], "moss_lo")
    glow = {"tree_a": "teal_hi", "tree_b": "pink_hi", "tree_c": "gold_hi"}[kind]
    for (x, y) in [(5, 9), (11, 8), (8, 13), (3, 13)][: 3 + (f % 2)]:
        if img.getpixel((x + sway, y))[3]:
            put(img, [(x + sway, y)], glow)
    if kind == "tree_a":  # Leuchtpilz am Fuss
        put(img, [(10, 29), (11, 29), (12, 29)], "teal")
        put(img, [(11, 30)], "pale")
        put(img, [(11, 28)], "teal_hi")
    return img


def stump():
    img = blank(16, 32)
    rows = ["..kkkkkk..", ".kaabbbak.", ".kBaaaaBk.", ".kbbbbbBk.", ".kbbabbBk.", "kbbbbbbbBk", "kkbkkkbkkk"]
    img.alpha_composite(G(rows), (3, 25))
    put(img, [(5, 25), (6, 25)], "moss")
    return img


def ladder(dark=False):
    img = blank(16, 16)
    for y in range(16):
        for x in (3, 12):
            put(img, [(x - 1, y)], K)
            put(img, [(x, y)], "wood")
            put(img, [(x + 1, y)], "wood_lo")
            put(img, [(x + 2, y)], K)
        if y % 5 == 2:
            for x in range(4, 13):
                put(img, [(x, y)], "dirt_hi" if x % 4 else "wood")
            for x in range(4, 13):
                put(img, [(x, y + 1)], K)
    put(img, [(3, 2), (12, 7), (3, 12)], "dirt_hi")  # Naegel
    return img


def bridge():
    img = blank(16, 16)
    # Seilgelaender
    for x in range(16):
        y = 6 + round(math.sin(x / 15 * math.pi) * 1.5)
        put(img, [(x, y)], "pale_lo" if x % 3 else "pale")
    for x in (1, 9):
        for y in range(6, 13):
            put(img, [(x, y)], "wood")
        put(img, [(x + 1, 8), (x + 1, 9), (x + 1, 10), (x + 1, 11), (x + 1, 12)], "wood_lo")
    # Bohlen
    for x in range(16):
        c = ["dirt_hi", "wood", "wood", "dirt_hi", "wood", "wood_lo", "dirt_hi", "wood"][x % 8]
        put(img, [(x, 12)], c if x % 4 != 3 else K)
        put(img, [(x, 13)], "wood_lo" if x % 4 != 3 else K)
        put(img, [(x, 14)], K)
    put(img, [(2, 12), (10, 12)], "metal")
    return img


def trampoline(f=0):
    """f: 0 ruhig, 1 eingedrueckt, 2 tief, 3 schnellt hoch"""
    img = blank(16, 16)
    sag = [0, 1, 2, -1][f]
    # Beine
    for x in (2, 13):
        for y in range(12, 16):
            put(img, [(x, y)], "wood")
        put(img, [(x - 1, 15), (x + 1, 15)], K)
    # Rahmen
    for x in range(1, 15):
        put(img, [(x, 11)], "wood" if x not in (1, 14) else "wood_lo")
        put(img, [(x, 12)], "wood_lo")
    put(img, [(0, 11), (15, 11), (0, 12), (15, 12)], K)
    # Glibber-Tuch
    for x in range(2, 14):
        d = round(sag * math.sin((x - 2) / 11 * math.pi))
        y = 10 + d
        put(img, [(x, y)], "slime" if 4 <= x <= 11 else "slime_lo")
        put(img, [(x, y - 1)], K if sag >= 0 or not 4 <= x <= 11 else "slime_hi")
        if 5 <= x <= 7:
            put(img, [(x, y)], "slime_hi")
    if f == 3:
        put(img, [(5, 6), (10, 5), (8, 4)], "slime_hi")
        put(img, [(4, 7), (11, 6)], "slime")
    return img


def bedrock(v):
    """Unabbaubarer Fels: sehr dunkel, kantige Platten mit kaltem Glanz, kachelbar, keine Risse/Erze."""
    img = blank(16, 16)
    r = rng_for("bedrock", v)
    for y in range(16):
        for x in range(16):
            put(img, [(x, y)], "rock")
    # 2-3 kantige Platten (Polygone aus Rechtecken mit abgeschraegten Ecken)
    slabs = [[(0, 0, 9, 7), (9, 0, 16, 10), (0, 7, 7, 16), (7, 10, 16, 16)],
             [(0, 0, 6, 9), (6, 0, 16, 6), (0, 9, 10, 16), (10, 6, 16, 16)],
             [(0, 0, 16, 5), (0, 5, 8, 16), (8, 5, 16, 12), (8, 12, 16, 16)],
             [(0, 0, 11, 11), (11, 0, 16, 16), (0, 11, 11, 16)]][v]
    for (x0, y0, x1, y1) in slabs:
        for x in range(x0, x1):
            put(img, [(x, y0)], "rock_hi")
        for y in range(y0, y1):
            put(img, [(x0, y)], "rock_hi")
        for x in range(x0, x1):
            put(img, [(x, y1 - 1)], "rock_lo")
        for y in range(y0, y1):
            put(img, [(x1 - 1, y)], "rock_lo")
        put(img, [(x0, y0)], "stone_lo")
        if x1 - x0 > 4 and y1 - y0 > 4:  # kalter Glanzpunkt
            put(img, [(x0 + 1, y0 + 1), (x0 + 2, y0 + 1), (x0 + 1, y0 + 2)], "stone_lo")
    for _ in range(4):
        put(img, [(r.randrange(1, 15), r.randrange(1, 15))], "rock_lo")
    if v == 2:
        put(img, [(4, 8), (5, 9), (12, 7)], "obs_hi")
    return img


def flag(f):
    img = blank(12, 12)
    put(img, [(3, y) for y in range(2, 12)], "dirt_hi")
    put(img, [(2, y) for y in range(2, 12)], K)
    put(img, [(4, y) for y in range(2, 12)], K)
    put(img, [(3, 1)], "gold_hi")
    wave = [0, 1, 0, -1][f]
    for x in range(5, 11):
        dy = round(math.sin((x - 5) / 2 + f * 1.5) * 1) if x > 6 else 0
        for y in range(2, 6):
            c = "pink_hi" if y == 2 else "pink" if y < 5 else "pink_lo"
            if x == 10 and y in (3, 4):
                c = "gold"
            put(img, [(x, y + dy)], c)
    outline(img)
    put(img, [(3, 1)], "gold_hi")
    return img


LOG = ["..kkkkk.", ".kddddak", "kdddddhk", "kDdddaak", ".kkkkkkk"]


def log_icon():
    rows = ["....kkk.", "...kaakk", "..kaakhYk", ".kbbbkyhk", "kbbbbkYYk", "kBbbbbkkk", ".kBBBk...", "..kkk...."]
    return G(rows)


# =========================================================== Icons fuer ui_icons (12x12)
NEW_ICONS = {
    "wood": ["....kkkkk.", "...kdddhyk", "..kdddkhYk", ".kddddkyyk", "kdddddkkk.", "kDdddk....", ".kDDk.....", "..kk......"],
    "ladder": ["kk....kk", "kdk..kdk", "kdkkkkdk", "kdddddDk", "kdkkkkdk", "kdk..kdk", "kdkkkkdk", "kdddddDk",
               "kdkkkkdk", "kdk..kdk", "kk....kk"],
    "bridge": ["e........e", "ke......ek", "kde....edk", "kd.eeee.dk", "kd......dk", "kkkkkkkkkk", "kdddkdddkd",
               "kDDDkDDDkD", "kkkkkkkkkk"],
    "trampoline": ["...zz.zz...", "....zzz....", "...........", "kkkkkkkkkkk", "kszzssssssk", "kkSSSSSSSkk",
                   "kdkkkkkkkdk", "kdk.....kdk", "kkk.....kkk"],
    "mark": ["kk.......", "kdkkkkk..", "kdkqqppk.", "kdkqpppyk", "kdkpppPk.", "kdkkkkk..", "kdk......",
             "kdk......", "kdk......", "kkk......"],
    "axe": ["...kkkk...", "..kmnnmk..", ".kmnnmMk..", ".kmmmkkdk.", "..kMk.kdk.", "...k..kdk.", "......kdk.",
            ".....kdk..", ".....kdk..", "....kDk...", "....kk...."],
    "friedhof": ["...kkkk...", "..keeeek..", ".keEEEEEk.", ".kEEkkEEk.", ".kEkkkkEk.", ".kEEkkEEk.", ".kEEkkEEk.",
                 ".kEEEEEFk.", ".kFEEEEFk.", "kgkkkkkkgk", "kGgggggggk"],
    "monster": ["........kk", ".......knk", "......knmk", ".....knmk.", "....knmk..", ".k.knmk...", "kykkmk....",
                ".kyyk.....", "..kdyk....", ".kdk.k....", "kdk.......", "kk........"],
    "xp": ["....k....", "...k1k...", "..k121k..", ".k12223k.", "k1222223k", ".k22233k.", "..k233k..", "...k3k...",
           "....k...."],
    "powerup": ["...kkkk...", "..kyhhyk..", ".kyhkkhyk.", ".kyyyhkyk.", ".kyyyhkyk.", ".kyyhkyyk.", ".kyyykyyk.",
                "..kyyyyk..", "...kkkk..."],
}
NEW_GLOW = {"wood": "gold", "ladder": "gold", "bridge": "gold", "trampoline": "moss_hi", "mark": "pink_hi",
            "axe": "white", "friedhof": "violet_hi", "monster": "deny_hi", "xp": "moss_hi", "powerup": "gold_hi"}


def add_icons(sheets):
    if "ui_icons" not in sheets:
        return
    frames, rel = [], {}
    for name, rows in NEW_ICONS.items():
        g = G(rows)
        g = g.crop(g.getbbox())
        rel[name] = ([len(frames)], 1)
        frames.append(centered(g, 12, 12))
        gl = halo(g, NEW_GLOW.get(name, "white"), .7, 1)
        rel[name + "_glow"] = ([len(frames)], 1)
        frames.append(centered(gl, 12, 12))
    append(sheets, "ui_icons", frames, rel)


def add_build(sheets):
    frames, anims = [], {}
    for kind in ("tree_a", "tree_b", "tree_c"):
        anims[kind] = {"frames": list(range(len(frames), len(frames) + 4)), "fps": 3}
        frames += [cave_tree(kind, f) for f in range(4)]
    anims["stump"] = {"frames": [len(frames)], "fps": 1}
    frames.append(stump())
    sheets["cave_tree"] = sheet(frames, 16, 32, anims)
    b = [ladder(), bridge(), trampoline(0)] + [trampoline(f) for f in (1, 2, 3, 0)]
    sheets["build"] = sheet(b, 16, 16, {"ladder": {"frames": [0], "fps": 1}, "bridge": {"frames": [1], "fps": 1},
                                        "trampoline": {"frames": [2], "fps": 1},
                                        "trampoline_bounce": {"frames": [3, 4, 5, 6], "fps": 14}})
    names = ["rock_a", "rock_b", "rock_c", "rock_d"]
    sheets["bedrock"] = sheet([bedrock(i) for i in range(4)], 16, 16,
                              dict({n: {"frames": [i], "fps": 1} for i, n in enumerate(names)},
                                   rock={"frames": [0, 1, 2, 3], "fps": 0}))
    sheets["mark"] = sheet([flag(f) for f in range(4)], 12, 12, {"flag": {"frames": [0, 1, 2, 3], "fps": 6}})
    sheets["wood"] = sheet([centered(log_icon(), 8, 8)], 8, 8, {"log": {"frames": [0], "fps": 1}})



# =========================================================== Monster (16x14, cozy statt gruselig)
MON_COLS = {
    "schleim": ("slime_hi", "slime", "slime_lo"),
    "wurm": ("clay_hi", "loam_hi", "loam"),
    "fledermaus": ("violet_hi", "violet_lo", "violet_dk"),
    "krabbe": ("teal_hi", "teal", "teal_lo"),
    "kaefer": ("pearl_lo", "stone_hi", "stone"),
    "schnecke": ("lava_hi", "lava", "lava_lo"),
}


def shade_blob(img, cols, light=(-1, -1)):
    px = img.load()
    W, H = img.size
    hi, mid, lo = (rgba(c) for c in cols)
    src = img.copy().load()
    for y in range(H):
        for x in range(W):
            if src[x, y][3] and src[x, y][:3] == hi[:3] or src[x, y] == mid:
                up = y > 0 and x > 0 and src[x - 1, y - 1][3] == 0
                down = (y + 1 < H and src[x, y + 1][3] == 0) or (x + 1 < W and src[x + 1, y][3] == 0)
                if up:
                    px[x, y] = hi
                elif down:
                    px[x, y] = lo


def ellipse(img, cx, cy, rx, ry, c):
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1 and 0 <= x < img.width and 0 <= y < img.height:
                img.putpixel((x, y), rgba(c))


def eyes(img, x, y, gap=3, closed=False, hurt=False, big=False):
    for ex in (x, x + gap):
        if hurt:
            put(img, [(ex - 1, y - 1), (ex, y), (ex + 1, y + 1), (ex + 1, y - 1), (ex - 1, y + 1)][:3], K)
            put(img, [(ex + 1, y - 1), (ex - 1, y + 1)], K)
        elif closed:
            put(img, [(ex, y), (ex + 1, y)], K)
        else:
            put(img, [(ex, y), (ex, y + 1)], K)
            if big:
                put(img, [(ex + 1, y), (ex + 1, y + 1)], K)
                put(img, [(ex + 1, y)], "white")


def monster_frame(kind, mode, f):
    """mode: idle, move, hurt, die"""
    W, H = 16, 14
    img = blank(W, H)
    cols = MON_COLS[kind]
    hi, mid, lo = cols
    hurt = mode == "hurt"
    t = f / 4 * 2 * math.pi
    if mode == "die":
        sq = f / 3
    else:
        sq = 0
    if kind == "schleim":
        bob = round(math.sin(t)) if mode == "idle" else [0, -1, -2, 0][f] if mode == "move" else 0
        rx = 6 + (1 if (mode == "move" and f == 3) or mode == "hurt" else 0) + sq * 2
        ry = max(1.2, 4.5 - (1 if mode == "move" and f == 3 else 0) + (bob < 0) * .5 - sq * 3.2)
        cy = H - 1 - ry + bob * 0
        dy = bob if mode == "move" else 0
        ellipse(img, 8, cy + dy, rx, ry, mid)
        rect(img, 2 + int(sq * -2), H - 2 + dy, 13 + int(sq * 2), H - 1 + dy, rgba(mid)) if ry > 2 else None
        shade_blob(img, cols)
        outline(img)
        if f < 3 or mode != "die":
            eyes(img, 6, int(cy + dy) - 1, 4, closed=mode == "die", hurt=hurt)
            put(img, [(8, int(cy + dy) + 1), (9, int(cy + dy) + 1)], lo)
        put(img, [(4, int(cy + dy) - 2)], "white")
        # Wurzelstueckchen im Glibber
        put(img, [(10, int(cy + dy) + 1), (11, int(cy + dy))], "bark")
    elif kind == "wurm":
        n = 5
        for i in range(n):
            ph = t + i * .9
            x = 3 + i * 2.4 + (f % 2 if mode == "move" else 0)
            y = H - 4 - (abs(math.sin(ph)) * 2 if mode != "die" else 0) - (1 if i == n - 1 else 0)
            r_ = 2.2 if i < n - 1 else 2.8
            if mode == "die":
                r_ *= (1 - sq * .5)
            ellipse(img, x, y + (sq * 2), r_, r_ * .9, mid if i % 2 else hi)
        outline(img)
        hx = int(3 + (n - 1) * 2.4 + (f % 2 if mode == "move" else 0))
        hy = int(H - 5 - (abs(math.sin(t + 3.6)) * 2 if mode != "die" else -sq * 2))
        eyes(img, hx - 1, hy - 1, 2, closed=mode == "die", hurt=hurt)
        put(img, [(hx + 1, hy + 1)], "pink")
    elif kind == "fledermaus":
        flap = [0, 1, 2, 1][f] if mode != "die" else 2
        cy = 6 + (round(math.sin(t)) if mode in ("idle", "move") else 0) + (sq * 6)
        ellipse(img, 8, cy, 3.2, 3, mid)
        # Ohren
        put(img, [(6, int(cy) - 3), (10, int(cy) - 3)], mid)
        # Fluegel
        for side in (-1, 1):
            for i in range(5):
                wx = 8 + side * (3 + i)
                wy = int(cy) - 2 + [i // 2, -i // 2 + 1, i // 2 + 1][flap] + (1 if i == 4 else 0)
                for k in range(3 - i // 2):
                    put(img, [(wx, wy + k)], lo if k else mid)
        outline(img)
        eyes(img, 7, int(cy) - 1, 2, closed=mode == "die", hurt=hurt, big=True)
        put(img, [(8, int(cy) + 1)], "white")
    elif kind == "krabbe":
        wob = [0, 1, 0, -1][f] if mode == "move" else 0
        cy = 8 + (1 if mode == "idle" and f == 2 else 0) + sq * 2
        ellipse(img, 8 + wob * .5, cy, 5, 3 - sq, mid)
        # Kristall auf dem Ruecken
        put(img, [(7, int(cy) - 4), (8, int(cy) - 5), (8, int(cy) - 4), (9, int(cy) - 4), (8, int(cy) - 3)], "teal_hi")
        put(img, [(6, int(cy) - 3), (10, int(cy) - 3)], "violet_hi")
        # Beine
        for i, lx in enumerate((4, 6, 10, 12)):
            up = (i + f) % 2 if mode == "move" else 0
            put(img, [(lx, int(cy) + 3 - up), (lx + (1 if lx > 8 else -1), int(cy) + 4 - up)], lo)
        # Scheren
        snap = f % 2 if mode in ("idle", "hurt") else 0
        for sx in (1, 14):
            put(img, [(sx, int(cy) - 2), (sx, int(cy) - 1), (sx + (1 if sx < 8 else -1), int(cy) - 1)], mid)
            if not snap:
                put(img, [(sx, int(cy) - 3)], mid)
        outline(img)
        eyes(img, 6 + wob, int(cy) - 1, 3, closed=mode == "die", hurt=hurt)
    elif kind == "kaefer":
        step = f % 2 if mode == "move" else 0
        cy = 8 + sq * 2
        ellipse(img, 8, cy, 5.5, 3.6 - sq, mid)
        ellipse(img, 13, cy + 1, 2, 1.8, lo)  # Kopf
        for lx in (4, 8, 11):
            put(img, [(lx + (step if lx != 8 else -step), int(cy) + 4)], K)
        outline(img)
        # Panzer-Naht + Glanz
        put(img, [(8, int(cy) - 3), (8, int(cy) - 2), (8, int(cy) - 1), (8, int(cy))], lo)
        put(img, [(5, int(cy) - 2), (6, int(cy) - 3), (4, int(cy) - 1)], "violet_hi")
        put(img, [(10, int(cy) - 2), (11, int(cy) - 1)], "teal_hi")
        if mode != "die" and not hurt:
            put(img, [(13, int(cy)), (14, int(cy))], "white")
            put(img, [(14, int(cy))], K)
        else:
            eyes(img, 13, int(cy), 1, closed=True)
        put(img, [(15, int(cy) - 2), (14, int(cy) - 2)], K)
    elif kind == "schnecke":
        stretch = [0, 1, 2, 1][f] if mode == "move" else 0
        cy = 7
        # Haus (glueht)
        ellipse(img, 6, cy + sq * 2, 4.5, 4.3, "lava")
        for i, (x, y) in enumerate([(6, 7), (7, 6), (7, 8), (5, 8), (5, 6), (4, 7)]):
            put(img, [(x, y + int(sq * 2))], "lava_hi" if i < 3 else "lava_lo")
        # Fuss/Koerper
        for x in range(2, 14 + stretch):
            put(img, [(x, H - 3), (x, H - 2)], "pale" if x > 9 else "pale_lo")
        for y in range(5, H - 3):
            put(img, [(12 + stretch, y), (13 + stretch, y)], "pale")
        put(img, [(12 + stretch, 3), (14 + stretch, 3), (12 + stretch, 4), (14 + stretch, 4)], "pale")
        outline(img)
        put(img, [(12 + stretch, 3), (14 + stretch, 3)], K if mode != "die" else "pale")
        put(img, [(12 + stretch, 2), (14 + stretch, 2)], "lava_hi" if not hurt else "white")
        put(img, [(13 + stretch, 7)], "pink")
    if hurt:  # weiss aufblitzen
        px = img.load()
        for y in range(H):
            for x in range(W):
                if px[x, y][3] and px[x, y] != rgba(K) and (x + y) % 2 == 0:
                    px[x, y] = rgba("white")
    if mode == "die":
        img = alpha_mul(img, 1 - f * .22)
        for i in range(f + 1):  # Sternchen/Puff
            put(img, [((3 + i * 4) % 16, max(0, 5 - f - i % 2))], "white")
    return img


def add_monsters(sheets):
    for kind in MON_COLS:
        frames = []
        for mode, n in (("idle", 4), ("move", 4), ("hurt", 1), ("die", 4)):
            frames += [monster_frame(kind, mode, f) for f in range(n)]
        sheets["monster_" + kind] = sheet(frames, 16, 14, seq([("idle", 4), ("move", 4), ("hurt", 1), ("die", 4)],
                                                              {"idle": 5, "move": 8, "hurt": 1, "die": 8}))



# =========================================================== Jaeger-Kruemel (Angriff gegen Monster)
M.HATS["knight"] = (["....kkkk....", "...knnmmk...", "..knnmmmMk..", ".kknmmmmMkk.", ".kkkkkkkkkk."],
                    {"k": K, "n": "metal_hi", "m": "metal", "M": "metal_lo"})


def sword(f, pose):
    """Holzschwert ueber das Frame legen. pose: hold, up, slash, down"""
    out = f.copy()
    if pose == "hold":
        pts = [(14, 5, "pale_hi"), (14, 6, "pale"), (14, 7, "pale"), (14, 8, "pale"), (13, 9, "gold"), (14, 9, "gold"),
               (15, 9, "gold"), (14, 10, "wood"), (14, 11, "wood")]
    elif pose == "up":
        pts = [(9, 0, "pale_hi"), (10, 1, "pale"), (11, 2, "pale"), (12, 3, "pale"), (12, 5, "gold"), (14, 3, "gold"),
               (13, 4, "gold"), (14, 5, "wood"), (15, 6, "wood")]
    elif pose == "slash":
        pts = [(15, 8, "pale_hi"), (14, 8, "pale"), (13, 8, "pale"), (12, 8, "pale"), (11, 7, "gold"), (11, 9, "gold"),
               (11, 8, "gold"), (10, 8, "wood")]
        pts += [(13, 3, "white"), (14, 4, "white"), (15, 5, "white"), (15, 6, "pink_hi"), (15, 11, "pink_hi")]
    else:  # down
        pts = [(15, 14, "pale_hi"), (14, 13, "pale"), (13, 12, "pale"), (12, 11, "pale"), (11, 11, "gold"),
               (12, 10, "gold"), (11, 10, "gold"), (10, 9, "wood")]
    for (x, y, c) in pts:
        put(out, [(x, y)], c)
    # Umriss um die Klinge, wo leer
    src = out.copy()
    for (x, y, c) in pts:
        if c in ("white", "pink_hi"):
            continue
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < 16 and 0 <= ny < 16 and src.getpixel((nx, ny))[3] == 0:
                out.putpixel((nx, ny), rgba(K))
    return out


def make_jaeger(shiny=False):
    import sprites_round2 as R2
    img, anims = M.make_worker("pearl" if shiny else "berry", "knight", shiny=shiny)
    fr = frames_of(img, 16)
    poses = {6: "up", 5: "slash", 18: "up", 19: "slash"}
    fr = [sword(f, poses.get(i, "hold")) for i, f in enumerate(fr)]
    base = len(fr)
    fr += [sword(fr0, p) for fr0, p in ((frames_of(img, 16)[6], "up"), (frames_of(img, 16)[5], "slash"),
                                         (frames_of(img, 16)[2], "down"), (frames_of(img, 16)[0], "hold"))]
    anims = dict(anims)
    anims["attack"] = {"frames": [base, base, base + 1, base + 2, base + 3], "fps": 12}
    anims["attack_2"] = {"frames": [base + 1, base + 2, base, base + 1, base + 3], "fps": 14}
    sheets = {"j": (strip(fr), 16, 16, anims)}
    new, rel = R2.old_worker_extras(sheets["j"][0])
    new = [sword(f, "hold") for f in new]
    append(sheets, "j", new, rel)
    return sheets["j"]


# =========================================================== Friedhof
def grave(kind):
    img = blank(12, 14)
    if kind == "cross":
        rows = ["....kkk.....", "....keEk....", "..kkkeEkkk..", "..keeeeEEk..", "..kkkeEkkk..", "....keEk....",
                "....keEk....", "....keEk....", "....keFk....", "....kEFk...."]
    elif kind == "round":
        rows = ["...kkkkkk...", "..keeeeeEk..", ".keEEEEEEFk.", ".keEkkkkEFk.", ".keEEEEEEFk.", ".keEkkkEEFk.",
                ".keEEEEEEFk.", ".keEEEEEEFk.", ".kEEEEEEEFk.", ".kFFFFFFFFk."]
    elif kind == "plank":
        rows = ["..kkkkkkk...", "..kaabbbk...", "..kabkkbk...", "..kabbbbk...", "..kakkbbk...", "..kabbbBk...",
                "...kbbBk....", "...kbbBk....", "...kbbBk....", "...kbbBk...."]
    else:  # Pilz-Grab
        rows = [".kkkkkkkkk..", "kppqpppPPPk.", "kpwpppwpPPk.", "kPPPPPPPPPk.", ".kkkkkkkkk..", "...kpaak....",
                "...kaaak....", "...kaaBk....", "...kaaBk....", "...kaaBk...."]
    g = G(rows)
    img.alpha_composite(g, (0, 14 - g.height - 2))
    # Erdhuegel + Gras
    for x in range(1, 11):
        put(img, [(x, 12)], "dirt" if x % 3 else "dirt_hi")
        put(img, [(x, 13)], "dirt_lo")
    put(img, [(0, 12), (11, 12), (0, 13), (11, 13)], K)
    put(img, [(2, 11), (9, 11), (10, 11)], "moss_lo")
    if kind == "round":
        put(img, [(3, 11)], "pink")
    return img


def grave_fresh():
    img = blank(12, 14)
    for y, (x0, x1) in zip(range(9, 14), [(4, 7), (2, 9), (1, 10), (1, 10), (0, 11)]):
        for x in range(x0, x1 + 1):
            put(img, [(x, y)], "dirt_hi" if y == 9 or x == x0 else "dirt" if (x + y) % 4 else "dirt_lo")
    outline(img)
    # Blume
    put(img, [(6, 5), (6, 6), (6, 7), (6, 8)], "moss_lo")
    put(img, [(5, 4), (7, 4), (6, 3), (6, 5)], "pink")
    put(img, [(6, 4)], "gold_hi")
    put(img, [(7, 7)], "moss")
    return img


def friedhof_prop(kind):
    img = blank(16, 20)
    if kind == "fence":
        for x in (1, 6, 11):
            for y in range(9, 20):
                put(img, [(x, y), (x + 1, y)], "stone" if y > 9 else "stone_hi")
            put(img, [(x, 8), (x + 1, 8)], "stone_hi")
        for y in (12, 16):
            for x in range(16):
                put(img, [(x, y)], "stone_lo")
        outline(img)
    elif kind == "gate":
        for x in (0, 13):
            for y in range(4, 20):
                put(img, [(x + 1, y), (x + 2, y)], "stone" if y > 4 else "stone_hi")
        for x in range(3, 13):
            put(img, [(x, 6 + round(-math.sin((x - 3) / 9 * math.pi) * 3))], "metal")
            if x % 2:
                for y in range(7, 20):
                    put(img, [(x, y)], "metal_lo")
        for x in range(3, 13):
            put(img, [(x, 12)], "metal")
        put(img, [(7, 3), (8, 3)], "gold")
        outline(img)
        put(img, [(1, 3), (2, 3), (14, 3), (15, 3)], "torch")
    elif kind == "lantern":
        for y in range(6, 20):
            put(img, [(7, y), (8, y)], "metal_lo" if y > 8 else "metal")
        put(img, [(6, 19), (9, 19)], "metal_lo")
        rect(img, 5, 1, 10, 6, rgba("metal"))
        rect(img, 6, 2, 9, 5, rgba("violet_hi"))
        put(img, [(7, 3), (8, 4)], "white")
        outline(img)
        put(img, [(7, 0), (8, 0)], "metal")
    else:  # Trauerweide-Baeumchen
        for y in range(9, 20):
            put(img, [(7 + (y < 13), y), (8 + (y < 13), y)], "bark")
        for i in range(7):
            x = 2 + i * 2
            top = 3 + abs(i - 3)
            for y in range(top, 15 - abs(i - 3) // 2):
                put(img, [(x, y)], "leaf" if y % 3 else "leaf_lo")
                if i % 2 == 0:
                    put(img, [(x + 1, y)], "leaf_hi" if y < top + 2 else "leaf")
        ellipse(img, 8, 4, 5, 2.6, "leaf")
        put(img, [(6, 3), (7, 2), (9, 3)], "leaf_hi")
        outline(img)
        put(img, [(4, 9), (11, 8), (8, 12)], "teal_hi")
    return img


def ghost_krumel(f):
    img = blank(12, 12)
    dy = [0, -1, -1, 0][f]
    body = [".kkkkkk.", "kwwwwwik", "kwkwwkik", "kwwwwwik", "kwwiwwik", "kiwwwiik", "k.kik.k."[:8] if f % 2 else ".kik.kik"]
    rows = [".kkkkkk.", "kwwwwwik", "kwkwwkik", "kwwwwwik", "kwwwwiik", "kiwwiiik"]
    g = from_grid(rows, {"k": "ghost_lo", "w": "ghost_hi", "i": "ghost"})
    img.alpha_composite(alpha_mul(g, .85), (2, 4 + dy))
    put(img, [(4, 6 + dy), (7, 6 + dy)], K)
    tail = [(3, 10 + dy), (5, 10 + dy), (7, 10 + dy)] if f % 2 else [(4, 10 + dy), (6, 10 + dy), (8, 10 + dy)]
    put(img, tail, "ghost")
    # Heiligenschein
    for x in range(4, 8):
        put(img, [(x, 1 + dy if 1 + dy >= 0 else 0)], "gold_hi" if x in (5, 6) else "gold")
    put(img, [(3, 2 + dy), (8, 2 + dy)], "gold")
    return img


def item_glibber(f=0):
    rows = ["...kk...", "..kzzk..", ".kzsssk.", "kzwssssk", "kzsssSk.", "kssssSSk", ".kSSSSk.", "..kkkk.."]
    g = G(rows)
    return g


def add_friedhof(sheets):
    kinds = ["cross", "round", "plank", "shroom"]
    sheets["grave"] = sheet([grave(k) for k in kinds], 12, 14,
                            dict({k: {"frames": [i], "fps": 1} for i, k in enumerate(kinds)},
                                 grave={"frames": [0, 1, 2, 3], "fps": 0}))
    sheets["grave_fresh"] = sheet([grave_fresh()], 12, 14, {"fresh": {"frames": [0], "fps": 1}})
    props = ["fence", "gate", "lantern", "willow"]
    sheets["friedhof_props"] = sheet([friedhof_prop(k) for k in props], 16, 20,
                                     {k: {"frames": [i], "fps": 1} for i, k in enumerate(props)})
    sheets["ghost_krumel"] = sheet([ghost_krumel(f) for f in range(4)], 12, 12, {"float": {"frames": [0, 1, 2, 3], "fps": 5}})
    sheets["item_glibber"] = sheet([item_glibber()], 8, 8, {"glibber": {"frames": [0], "fps": 1}})
    for shiny in (False, True):
        sheets["krumel_jaeger" + ("_shiny" if shiny else "")] = make_jaeger(shiny)



# =========================================================== XP, Powerups, Loot, Level-Up
PU_ICONS = {
    "ore": ["...kkk...", "..khhyk..", ".khyyyYk.", "khyyhyYYk", "kyyyyYYYk", ".kYyyYYk.", "..kkkkk.."],
    "dmg": [".kkkkkkk..", "knnnnnnmk.", "kmkkdkkMk.", "kk.kdk.kk.", "...kdk.kk.", "...kdkkRk.", "...kdkRRk.",
            "...kDkkRk.", "...kkk.k..."],
    "xp": ["....k....", "...k1k...", "..k121k..", "kkk222kkk", "k1222223k", ".k22223k.", "..k2k3k..", ".k2k.k3k.",
           ".kk...kk."],
    "balls": [".kkk..kkk.", "kqppkkuttk", "kpwpkktutk", "kpPPkkTTTk", ".kkkkkkkk.", "...kyyk...", "..kyhyYk..",
              "..kyyYYk..", "...kkkk..."],
    "shards": ["....kk...", "...kqk...", "..kqpk.k.", "..kpPkkqk", ".kqpPkpPk", ".kpPk.kk.", "..kk..kk.",
               "......kqk", ".......k."],
    "luck": ["..kk.kk..", ".kjgkgjk.", ".kgggggk.", "kkkgkgkkk", "kjgkkkggk", "kgggkgggk", ".kgk.kgk.",
             "..k.kGk..", "....kGk..", ".....k..."],
}
PU_GLOW = {"ore": "gold_hi", "dmg": "deny_hi", "xp": "xp_hi", "balls": "teal_hi", "shards": "pink_hi", "luck": "moss_hi"}


def powerup_frame(kind, f):
    img = blank(16, 16)
    t = f / 6 * 2 * math.pi
    dy = round(math.sin(t) * 1.4)
    # Blase / Aura (Kreis-Ring, pulsiert)
    col = PU_GLOW[kind]
    r = 6.6 + (f % 3 == 0) * .4
    for y in range(16):
        for x in range(16):
            d = math.hypot(x + .5 - 8, y + .5 - 8 - dy)
            if r - 1 <= d <= r:
                img.putpixel((x, y), rgba(col)[:3] + (210,))
            elif d < r - 1:
                img.putpixel((x, y), rgba("night")[:3] + (150,))
    # Glanz auf der Blase
    put(img, [(4, 4 + dy), (5, 3 + dy)], "white")
    ic = G(PU_ICONS[kind])
    img.alpha_composite(ic, ((16 - ic.width) // 2, (16 - ic.height) // 2 + dy))
    # Funkeln
    sx, sy = [(13, 2), (2, 12), (14, 11), (1, 3), (12, 14), (8, 0)][f]
    put(img, [(sx, sy)], "white")
    return img


def pop_frame(f):
    img = blank(16, 16)
    r = 2 + f * 1.3
    for i in range(10):
        ang = i / 10 * 2 * math.pi + f * .2
        x, y = 8 + math.cos(ang) * r, 8 + math.sin(ang) * r
        c = ["white", "gold_hi", "pink_hi", "teal_hi", "xp_hi"][i % 5]
        if f < 5 or i % 2:
            put(img, [(int(x), int(y))], c)
            if f < 3:
                put(img, [(int(x + math.cos(ang)), int(y + math.sin(ang)))], c)
    if f < 2:
        disc(img, 8, 8, 3 - f, "white")
    return img


def xp_orb(f):
    img = blank(8, 8)
    disc(img, 4, 4, 3, "xp")
    put(img, [(3, 2), (2, 3), (3, 3)], "xp_hi")
    put(img, [(5, 5), (4, 6), (6, 4)], "xp_lo")
    outline(img, "xp_lo")
    if f in (1, 2):
        put(img, [(2, 2) if f == 1 else (5, 3)], "white")
    if f == 3:
        put(img, [(4, 0), (0, 4), (7, 4), (4, 7)], "xp_hi")
    return img


def rank_badge(tier):
    cols = [("bronze", "clay_lo", "toast_lo"), ("white", "silver", "metal_lo"), ("gold_hi", "gold", "gold_lo"),
            ("white", "diamond", "teal_lo"), None][tier]
    img = blank(8, 8)
    shape = ["..kkkk..", ".kaaabk.", "kaabbbck", "kabbbbck", "kabbbcck", ".kbbcck.", "..kcck..", "...kk..."]
    if cols is None:  # Regenbogen-Stern
        rows = ["...kk...", "...kyk..", "kkkyyykk", "kpyywyyk", ".kttyyk.", ".ktk.vk.", "kkk..kkk", "........"]
        rows = ["...kk...", "...kyk..", "kkkyhkkk", "kppwyttk", ".kppttk.", ".kvkkvk.", "kvk..kvk", "kk....kk"]
        return G(rows)
    a, b, c = cols
    return from_grid(shape, {"k": K, "a": a, "b": b, "c": c})


LOOT = {
    "ball": [".kkkk.", "kqppPk", "kpwpPk", "kppPPk", "kPPPPk", ".kkkk."],
    "chest": ["kkkkkkkk", "kdyddydk", "kkkkkkkk", "kddhyddk", "kdDyYDdk", "kkkkkkkk"],
    "ultra": ["...k...", "..kpk..", ".kpqpk.", "kpqwqpk", ".kpqpk.", "..kpk..", "...k..."],
    "gold": ["..kkk..", ".khyyk.", "khyyyYk", "kyyyYYk", ".kYYYk.", "..kkk.."],
    "shard": ["..kk..", ".kqpk.", ".kqpk.", "kqpPk.", "kpPk..", ".kk..."],
    "bomb": ["....kh", "...kk.", ".kkkk.", "kmnmmk", "kmmmMk", "kmmMMk", ".kkkk."],
}
LOOT_GLOW = {"ball": "pink_hi", "chest": "gold_hi", "ultra": "pink_hi", "gold": "gold_hi", "shard": "pink_hi",
             "bomb": "deny_hi"}


def loot_frames():
    frames, anims = [], {}
    for name, rows in LOOT.items():
        g = G(rows)
        idx = []
        for f in range(4):
            dy = [0, -1, -1, 0][f]
            fr = glow_frame(g, 10, 10, LOOT_GLOW[name], .55 + .25 * (f in (1, 2)), dy=dy)
            idx.append(len(frames))
            frames.append(fr)
        anims[name] = {"frames": idx, "fps": 5}
    return frames, anims


def loot_glint(f):
    """16x16-Overlay fuer Bloecke mit Inhalt: funkelnde Ecken + wandernder Glanz."""
    img = blank(16, 16)
    a = [140, 200, 255, 200, 140, 90][f]
    for (x, y) in [(0, 0), (1, 0), (0, 1), (15, 0), (14, 0), (15, 1), (0, 15), (1, 15), (0, 14), (15, 15), (14, 15), (15, 14)]:
        img.putpixel((x, y), rgba("gold_hi")[:3] + (a,))
    # diagonaler Glanzstreifen
    k = f * 5 - 6
    for i in range(16):
        x, y = k + i, 15 - i
        for w in (0, 1):
            if 0 <= x + w < 16 and 0 <= y < 16:
                img.putpixel((x + w, y), (255, 255, 255, 70 if w else 110))
    sx, sy = [(3, 3), (12, 4), (11, 12), (4, 11), (8, 2), (2, 8)][f]
    put(img, [(sx, sy)], "white")
    put(img, [(sx + 1, sy), (sx - 1, sy), (sx, sy + 1), (sx, sy - 1)], "spark")
    return img


def levelup_frame(f):
    """32x32: Ring + Strahlen + Sterne, 8 Frames."""
    img = blank(32, 32)
    r = 3 + f * 1.8
    for y in range(32):
        for x in range(32):
            d = math.hypot(x + .5 - 16, y + .5 - 16)
            if abs(d - r) < .8 and f < 7:
                img.putpixel((x, y), rgba("xp_hi" if f < 4 else "xp")[:3] + (255 - f * 30,))
    for i in range(8):  # Strahlen
        ang = i / 8 * 2 * math.pi + f * .08
        for k in range(3):
            rr = r * .5 + k + 2
            x, y = 16 + math.cos(ang) * rr, 16 + math.sin(ang) * rr
            if f < 6:
                put(img, [(int(x), int(y))], "gold_hi" if i % 2 else "white")
    for i in range(6):  # Sterne steigen auf
        x = 4 + i * 5
        y = 26 - f * 3 - (i % 3) * 2
        if 0 <= y < 32 and f > 1:
            c = ["gold_hi", "pink_hi", "teal_hi"][i % 3]
            put(img, [(x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], c)
            put(img, [(x, y)], "white")
    if f < 3:
        disc(img, 16, 16, 4 - f, "white")
    # "UP"-Pfeil in der Mitte
    if 2 <= f <= 6:
        arrow = G(["..k..", ".k1k.", "k121k", "kk2kk", ".k2k.", ".k3k.", ".kkk."])
        img.alpha_composite(arrow, (14, 12 - (f - 2)))
    return img


def add_xp(sheets):
    frames, anims = [], {}
    for kind in PU_ICONS:
        anims[kind] = {"frames": list(range(len(frames), len(frames) + 6)), "fps": 8}
        frames += [powerup_frame(kind, f) for f in range(6)]
    anims["pop"] = {"frames": list(range(len(frames), len(frames) + 6)), "fps": 16}
    frames += [pop_frame(f) for f in range(6)]
    sheets["powerup"] = sheet(frames, 16, 16, anims)
    sheets["xp"] = sheet([xp_orb(f) for f in range(4)], 8, 8, {"orb": {"frames": [0, 1, 2, 3], "fps": 8}})
    tiers = ["bronze", "silver", "gold", "diamond", "rainbow"]
    sheets["rank_badge"] = sheet([rank_badge(i) for i in range(5)], 8, 8,
                                 dict({t: {"frames": [i], "fps": 1} for i, t in enumerate(tiers)},
                                      lvl={"frames": [0, 1, 2, 3, 4], "fps": 1}))
    lf, la = loot_frames()
    sheets["loot"] = sheet(lf, 10, 10, la)
    sheets["loot_glint"] = sheet([loot_glint(f) for f in range(6)], 16, 16, {"glint": {"frames": list(range(6)), "fps": 8}})
    sheets["fx_levelup"] = sheet([levelup_frame(f) for f in range(8)], 32, 32, {"burst": {"frames": list(range(8)), "fps": 14}})



# =========================================================== Zonen-Erze und Ereignisse
ZONE_ORES = {  # name: (Gestein, Farbe)
    "bernstein": ("dirt", "amber"), "jade": ("loam", "jade"), "saphir": ("stone", "sapph"),
    "rubin": ("hard", "ruby"), "leerkristall": ("obsidian", "void"), "sonnenstein": ("magma", "sun2"),
}


def zone_ore_block(name, density):
    base, col = ZONE_ORES[name]
    M.GEMS[name] = (col + "_hi", col, col + "_lo")
    M.ORE_GEM[name] = name
    M.ORE_BASE[name] = base
    img = M.ore_block(name, density)
    # Zonen-Erze funkeln immer ein bisschen (Kennzeichen: Stern-Funkeln)
    r = rng_for("zone", name, density)
    for _ in range({"poor": 1, "normal": 2, "rich": 3}[density]):
        x, y = r.randint(3, 12), r.randint(3, 12)
        put(img, [(x, y)], col + "_hi")
        put(img, [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], col)
    return img


def rubble(f):
    img = blank(16, 16)
    r = rng_for("rubble")
    rocks = [(r.randint(1, 13), r.randint(-6, 2), r.choice((1, 2, 2, 3))) for _ in range(7)]
    for (x, y0, sz) in rocks:
        y = y0 + f * 3
        if 0 <= y < 16:
            rect(img, x, y, min(15, x + sz - 1), min(15, y + sz - 1), rgba("stone"))
            put(img, [(x, y)], "stone_hi")
    for i in range(5 + f):  # Staub
        x, y = r.randint(0, 15), min(15, r.randint(0, 6) + f * 2)
        img.putpixel((x, y), rgba("dirt_hi")[:3] + (max(40, 160 - f * 20),))
    outline(img)
    return img


def crystal_drop(f):
    img = blank(8, 8)
    rows = ["..k..", ".kuk.", "kutTk", "kttTk", ".kTk.", "..k.."]
    g = G(rows)
    img.alpha_composite(g, (1, 1))
    for i in range(f % 2 + 1):
        put(img, [(6, 1 + i * 3)], "white")
    if f >= 2:
        put(img, [(0, f), (7, 7 - f)], "teal_hi")
    return img


def lava_tile(f):
    img = blank(16, 16)
    for y in range(16):
        for x in range(16):
            v = math.sin((x + f * 4) / 16 * 2 * math.pi * 2 + y * .4) + math.sin((x - f * 4) / 16 * 2 * math.pi + y * .7)
            c = "lava_hi" if v > 1.2 else "lava" if v > -.3 else "lava_lo"
            if y < 3:
                c = "lava_hi" if (x + f * 4) % 16 < 4 and y == 2 else "lava" if y == 2 else None
                if y < 2:
                    if (x + f * 4) % 8 == 0 and y == 1:
                        c = "lava_hi"
                    else:
                        continue
            put(img, [(x, y)], c)
    return img


def add_zones(sheets):
    frames, anims = [], {}
    for name in ZONE_ORES:
        for d, suf in (("poor", "_poor"), ("normal", ""), ("rich", "_rich")):
            anims[name + suf] = {"frames": [len(frames)], "fps": 1}
            frames.append(zone_ore_block(name, d))
    sheets["zone_ore"] = sheet(frames, 16, 16, anims)
    items, rel = [], {}
    for name, (_, col) in ZONE_ORES.items():
        rel[name] = ([len(items)], 1)
        items.append(from_grid(M.ORE, {"k": K, "w": "white", "h": col + "_hi", "m": col, "l": col + "_lo"}))
    append(sheets, "ore", items, rel)
    sheets["fx_rubble"] = sheet([rubble(f) for f in range(6)], 16, 16, {"fall": {"frames": list(range(6)), "fps": 12}})
    sheets["fx_crystal_rain"] = sheet([crystal_drop(f) for f in range(4)], 8, 8, {"fall": {"frames": [0, 1, 2, 3], "fps": 8}})
    sheets["lava_flow"] = sheet([lava_tile(f) for f in range(4)], 16, 16, {"flow": {"frames": [0, 1, 2, 3], "fps": 6}})



# ---- weitere Ereignis-Sprites (Sheet fx_event 16x16)
def rubble_block(v):
    img = blank(16, 16)
    r = rng_for("rubble_block", v)
    stones = []
    for _ in range(9):
        x, y, w, h = r.randint(0, 11), r.randint(3, 12), r.randint(3, 5), r.randint(2, 4)
        stones.append((x, y, w, h))
    stones.sort(key=lambda t: t[1])
    for (x, y, w, h) in stones:
        rect(img, x, y, min(15, x + w - 1), min(15, y + h - 1), rgba(r.choice(["stone", "stone_lo", "dirt"])))
        put(img, [(x, y), (x + 1, y)], "stone_hi")
    rect(img, 0, 13, 15, 15, rgba("stone_lo"))
    outline(img)
    return img


def lava_cool(v):
    """Abgekuehlte Basalt-Kruste: Fels-Platten, Fugen gluehen noch."""
    img = bedrock(v)
    px = img.load()
    lo = rgba("rock_lo")
    r = rng_for("basalt", v)
    for y in range(16):
        for x in range(16):
            if px[x, y] == lo and r.random() < .55:
                px[x, y] = rgba("lava_lo" if r.random() < .7 else "lava")
    return img


def spore(f):
    img = blank(16, 16)
    dy = [0, -1, -2, -1][f]
    disc(img, 8, 8 + dy, 2.2 + (f % 2) * .3, "moss")
    put(img, [(7, 7 + dy)], "moss_hi")
    for i in range(4):
        ang = i * math.pi / 2 + f * .4
        put(img, [(int(8 + math.cos(ang) * 4.5), int(8 + dy + math.sin(ang) * 4.5))], "jade_hi")
    out = halo(img.crop(img.getbbox()), "moss_hi", .5, 1)
    return centered(out, 16, 16, dy=dy)


def spring(f):
    img = blank(16, 16)
    # Becken
    for x in range(2, 14):
        put(img, [(x, 14)], "sky_lo")
        put(img, [(x, 13)], "sky" if (x + f) % 3 else "sky_hi")
    put(img, [(1, 13), (14, 13), (1, 14), (14, 14)], "stone")
    # Fontaene
    h = [6, 8, 9, 7][f]
    for y in range(13 - h, 13):
        put(img, [(7, y), (8, y)], "sky_hi" if y < 13 - h + 2 else "sky")
    for i, (dx, dy) in enumerate([(-3, 1), (3, 2), (-2, 4), (2, 0)]):
        y = 13 - h + dy + (f + i) % 3
        if y < 13:
            put(img, [(8 + dx, y)], "sky_hi")
    put(img, [(7, 13 - h)], "white")
    return img


def rift(f):
    img = blank(16, 16)
    pts = [(2, 13), (4, 11), (5, 9), (7, 8), (8, 6), (10, 5), (11, 3), (13, 2)]
    for i, (x, y) in enumerate(pts):
        lit = (i - f * 2) % 8 < 3
        put(img, [(x, y), (x + 1, y)], "gold_hi" if lit else "gold")
        if lit:
            put(img, [(x, y - 1), (x + 1, y + 1)], "white")
    out = halo(img.crop(img.getbbox()), "gold_hi", .6, 1)
    return centered(out, 16, 16)


EV_ICONS = {
    "ev_quake": ["..kk..kk..", ".keEk.kek.", ".kEFk..k..", "..kk.kk...", "....keEk..", ".kk.kEFk..", "keEk.kk.k.",
                 "kEFk...kek", ".kk.....k.", "kkkkkkkkkk"],
    "ev_crystal": ["...k.....", "..kuk..k.", "..ktk.kuk", ".kutTk.k.", ".kttTk...", "..kTk..k.", "...k..kuk",
                   ".k....ktk", "kuk....k.", ".k......."],
    "ev_lava": ["....k.....", "...kxk....", "..kxlk....", "..kllLk...", ".kxllLLk..", "kkkkkkkkkk", "kxllxllLLk",
                "kLLlLLlLLk", "kkkkkkkkkk"],
    "ev_spore": [".k....k..", "kjk..kjk.", ".k.kk.k..", "..kjgk...", ".kjggGk..", ".kgggGk..", "..kGGk.k.",
                 "...kk.kjk", ".......k."],
    "ev_spring": ["....kk....", "...kwuk...", "...kuuk...", "..k.ku.k..", ".kuk.k.kuk", "..k.....k.", "kkkkkkkkkk",
                  "k@@w@@@@$k", "kkkkkkkkkk"],
    "ev_rift": ["......kkk", ".....khyk", "....khyk.", "...khyk..", "..khyk...", "..kyk....", ".khyk....",
                "khyk.....", "kkk......"],
    "zone_ore": ["....kk....", "...kxxk...", "..kxlllk..", ".kxllLLk..", ".kllLLLk.k", "..kLLLk.kxk",
                 "...kkk...k.", ".k.........", "kxk........", ".k........."],
}


def add_events(sheets):
    frames, anims = [], {}

    def add(name, fr, fps):
        anims[name] = {"frames": list(range(len(frames), len(frames) + len(fr))), "fps": fps}
        frames.extend(fr)
    add("rubble", [rubble_block(v) for v in range(3)], 0)
    add("lava_cool", [lava_cool(v) for v in range(3)], 0)
    add("spore", [spore(f) for f in range(4)], 6)
    add("spring", [spring(f) for f in range(4)], 8)
    add("rift", [rift(f) for f in range(4)], 8)
    for i, n in enumerate(["rubble", "lava_cool"]):
        for k, fi in enumerate(anims[n]["frames"]):
            anims[f"{n}_{'abc'[k]}"] = {"frames": [fi], "fps": 1}
    sheets["fx_event"] = sheet(frames, 16, 16, anims)
    # Giga-Varianten der Zonen-Erze (32x32)
    gig = []
    for name in ZONE_ORES:
        g = M.giga(name)
        gig.append(g)
    sheets["zone_ore_giga"] = sheet(gig, 32, 32, {n: {"frames": [i], "fps": 1} for i, n in enumerate(ZONE_ORES)})
    # Icons
    glow = {"ev_quake": "stone_hi", "ev_crystal": "teal_hi", "ev_lava": "lava_hi", "ev_spore": "moss_hi",
            "ev_spring": "sky_hi", "ev_rift": "gold_hi", "zone_ore": "lava_hi"}
    fr, rel = [], {}
    for name, rows in EV_ICONS.items():
        g = G(rows)
        g = g.crop(g.getbbox())
        rel[name] = ([len(fr)], 1)
        fr.append(centered(g, 12, 12))
        rel[name + "_glow"] = ([len(fr)], 1)
        fr.append(centered(halo(g, glow[name], .7, 1), 12, 12))
    append(sheets, "ui_icons", fr, rel)


def add_round3(sheets):
    add_friedhof(sheets)  # vor den Fuessen: Jaeger bekommt sie mit
    all_feet(sheets)
    add_build(sheets)
    add_icons(sheets)
    add_monsters(sheets)
    add_xp(sheets)
    add_zones(sheets)
    add_events(sheets)
