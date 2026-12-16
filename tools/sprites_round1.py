"""Iterationsrunde 1: neue Sprites (Arbeiter, Plinko, Dorf, Pack-Varianten, Deko).

Wird von make_sprites.main() aufgerufen: add_round1(sheets) haengt neue Frames an
bestehende Sheets an und legt neue Sheets an. Nutzt die Helfer aus make_sprites.
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, rect, from_grid, strip, halo, seed_of

NEW_COLORS = {
    # neue Arbeiter-Teige
    "ghost_hi": "#fbf7ff", "ghost": "#cfc6f2", "ghost_lo": "#8a80c2",
    "ice_hi": "#eafcff", "ice": "#a3e4f7", "ice_lo": "#5a9fd0",
    "berry_hi": "#ffa3b4", "berry": "#e25a74", "berry_lo": "#963250",
    "clover_hi": "#d2ffb8", "clover": "#86d866", "clover_lo": "#3f8f45",
    "sun_hi": "#fff2a8", "sun": "#f5c04c", "sun_lo": "#b27628",
    "khaki_hi": "#ead39c", "khaki": "#b89b63", "khaki_lo": "#7b6440",
    # Dorf
    "brick_hi": "#a8607a", "brick": "#7d4058", "brick_lo": "#542a40",
    "plaster": "#d9c7e6", "plaster_lo": "#a893bd",
    "skin": "#f0c9a8", "skin_lo": "#c08f74",
    "steam": "#bdb3d9",
    "flame_red": "#ff5a3c",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({
    "ghost": ("ghost_hi", "ghost", "ghost_lo"),
    "ice": ("ice_hi", "ice", "ice_lo"),
    "berry": ("berry_hi", "berry", "berry_lo"),
    "clover": ("clover_hi", "clover", "clover_lo"),
    "sun": ("sun_hi", "sun", "sun_lo"),
    "khaki": ("khaki_hi", "khaki", "khaki_lo"),
})
M.HATS.update({
    "wisp": ([".....pp.....", "....pwwp....", ".....pp.....", "............"],
             {"p": "violet_hi", "w": "white"}),
    "beanie": ([".....kk.....", "....kwwk....", "...kkkkkk...", "..kbBbBbbk..", ".kbbbbbbbBk.", ".kkkkkkkkkk."],
               {"k": "outline", "w": "white", "b": "sky", "B": "sky_hi"}),
    "shako": (["......s.....", "....kkkk....", "...krrrRk...", "...kgggGk...", "...krrrRk...", "..kkkkkkkk.."],
              {"k": "outline", "r": "berry", "R": "berry_lo", "g": "gold", "G": "gold_lo", "s": "white"}),
    "clover": ([".kk.kk......", "kggkgGk.....", ".kggGk......", "kggkgGk.....", ".kk.kd......", ".....kd.....", "...kkkkk...."],
               {"k": "outline", "g": "moss", "G": "moss_lo", "d": "clover_lo"}),
    "propeller": (["kppppkkbbbbk", ".....kk.....", "...krrrrk...", "..krrwrrrk..", ".kkkkkkkkkk."],
                  {"k": "outline", "p": "pink", "b": "sky", "r": "clay", "w": "white"}),
    "explorer": (["....kkkk....", "...khhhhk...", "...kbbbbk...", ".kkhhhhhhkk.", "kkkkkkkkkkkk"],
                 {"k": "outline", "h": "khaki_lo", "b": "berry_lo"}),
})
NEW_WORKERS = {
    "geist": ("ghost", "wisp", "legendary", "Schwebt durch Bloecke hindurch und trifft, wo er will."),
    "frost": ("ice", "beanie", "rare", "Friert Bloecke ein: gefrorene Bloecke zerspringen beim naechsten Treffer."),
    "trommler": ("berry", "shako", "epic", "Trommelt: Krümel in der Naehe arbeiten schneller."),
    "glueck": ("clover", "clover", "common", "Wuerfelt bei jedem Biss: manchmal ein Jackpot."),
    "wirbel": ("sun", "propeller", "common", "Dreht sich wie ein Kreisel und trifft alles rundherum."),
    "schatz": ("khaki", "explorer", "rare", "Schnueffelt nach Schaetzen und Spezial-Bloecken."),
}
M.WORKERS.update(NEW_WORKERS)


# ---------------------------------------------------------------- Helfer
def blank(w, h):
    return Image.new("RGBA", (w, h), CLEAR)


def frames_of(img, fw):
    return [img.crop((i * fw, 0, (i + 1) * fw, img.height)) for i in range(img.width // fw)]


def append(sheets, name, new_frames, rel_anims):
    """Haengt Frames an ein Sheet an; rel_anims: name -> (relative Frame-Indizes, fps)."""
    img, fw, fh, anims = sheets[name]
    base = img.width // fw
    out = strip(frames_of(img, fw) + new_frames)
    anims = dict(anims)
    for a, (fr, fps) in rel_anims.items():
        anims[a] = {"frames": [base + i for i in fr], "fps": fps}
    sheets[name] = (out, fw, fh, anims)


def alpha_mul(img, f):
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (r, g, b, int(a * f))
    return out


def recolor(img, mapping):
    """mapping: Palettenname -> Palettenname."""
    m = {rgba(a): rgba(b) for a, b in mapping.items()}
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            c = px[x, y]
            if c in m:
                px[x, y] = m[c]
    return out


def put(img, pts, c):
    col = rgba(c) if isinstance(c, str) else c
    for (x, y) in pts:
        if 0 <= x < img.width and 0 <= y < img.height:
            img.putpixel((x, y), col)


def disc(img, cx, cy, r, c, a=255):
    col = rgba(c)[:3] + (a,)
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            if (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r and 0 <= x < img.width and 0 <= y < img.height:
                img.putpixel((x, y), col)


def outline(img, c="outline"):
    src = img.copy()
    K = rgba(c)
    for y in range(img.height):
        for x in range(img.width):
            if src.getpixel((x, y))[3] == 0 and any(
                    0 <= x + dx < img.width and 0 <= y + dy < img.height and src.getpixel((x + dx, y + dy))[3] > 200
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                img.putpixel((x, y), K)
    return img


DARK_MAP = {"torch": "night", "torch_hi": "wall_lo", "torch_lo": "night", "gold_hi": "gold_lo"}


def dark(img):
    return recolor(img, DARK_MAP)


# ---------------------------------------------------------------- Arbeiter-Extras
def worker_extras(img, kind):
    f = frames_of(img, 16)
    out = []
    if kind == "geist":
        out = [alpha_mul(f[0], a) for a in (.8, .5, .25, .5)]
        return out, {"phase": ([0, 1, 2, 3, 2, 1], 8)}
    if kind == "frost":
        for n in range(3):
            fr = f[12].copy()
            for i in range(n + 2):
                put(fr, [(12 + i, 9 - (i % 2)), (12 + i, 10 + (i % 3 == 0))], "ice_hi" if i % 2 else "white")
            out.append(fr)
        return out, {"cast": ([0, 1, 2, 2, 1], 10)}
    if kind == "trommler":
        for n in range(4):
            fr = (f[0] if n % 2 else f[2]).copy()
            drum = from_grid(["kkkkkk", "kwwwwk", "krgrgk", "kgrgrk", "kkkkkk"],
                             {"k": "outline", "w": "pale_hi", "r": "berry", "g": "gold"})
            fr.alpha_composite(drum, (10, 10))
            sx = 11 if n < 2 else 14
            put(fr, [(sx, 7 + (n % 2) * 2), (sx, 8 + (n % 2) * 2)], "wood")
            put(fr, [(sx, 6 + (n % 2) * 2)], "pale_hi")
            out.append(fr)
        return out, {"drum": ([0, 1, 2, 3], 10)}
    if kind == "glueck":
        spots = [(1, 2), (14, 3), (0, 9), (15, 10), (7, 0), (3, 13)]
        for n in range(4):
            fr = (f[12] if n % 2 == 0 else f[4]).copy()
            for j, (x, y) in enumerate(spots):
                if (j + n) % 2 == 0:
                    put(fr, [(x, y)], "spark" if j % 2 else "moss_hi")
            out.append(fr)
        return out, {"jackpot": ([0, 1, 2, 3, 0, 1], 12)}
    if kind == "wirbel":
        base = f[0]
        for n in range(6):
            w = [12, 8, 4, 8, 12, 14][n]
            fr = blank(16, 16)
            src = base if n < 3 else base.transpose(Image.FLIP_LEFT_RIGHT)
            sq = src.resize((max(2, w), 16), Image.NEAREST)
            fr.alpha_composite(sq, ((16 - sq.width) // 2, 0))
            for y in (9, 12):
                put(fr, [(0 + n % 2, y), (15 - n % 2, y + 1)], "sun_hi")
            out.append(fr)
        return out, {"spin": ([0, 1, 2, 3, 4, 5], 16)}
    if kind == "schatz":
        for n in range(3):
            fr = (f[22] if n != 1 else f[8]).copy()
            lx, ly = 11 + (n % 2), 10 + (n == 2)
            lens = from_grid([".kk.", "kwtk", "kttk", ".kkd", "...d"],
                             {"k": "outline", "w": "white", "t": "teal_hi", "d": "wood"})
            fr.alpha_composite(lens, (lx, ly))
            out.append(fr)
        return out, {"sniff": ([0, 1, 0, 2, 2, 0], 6)}
    return [], {}


def ghostify(img):
    # halb durchsichtig + wellige Unterkante
    out = alpha_mul(img, .82)
    return out


def add_workers(sheets):
    for w, (body, hat, rarity, ability) in NEW_WORKERS.items():
        for shiny in (False, True):
            img, anims = M.make_worker("pearl" if shiny else body, hat, shiny=shiny)
            extra, rel = worker_extras(img, w)
            name = f"krumel_{w}" + ("_shiny" if shiny else "")
            sheets[name] = (img, 16, 16, anims)
            if extra:
                append(sheets, name, extra, rel)
            if w == "geist":
                im, fw, fh, an = sheets[name]
                sheets[name] = (ghostify(im), fw, fh, an)


def fx_frost():
    frames = []
    for n in range(3):
        img = blank(16, 16)
        for y in range(16):
            for x in range(16):
                edge = x in (0, 15) or y in (0, 15)
                if edge:
                    img.putpixel((x, y), rgba("ice_hi")[:3] + (200,))
                elif (x + y + n) % 5 == 0 and (x * 7 + y) % 3:
                    img.putpixel((x, y), rgba("ice")[:3] + (120,))
                else:
                    img.putpixel((x, y), rgba("ice")[:3] + (55,))
        for (x, y) in [(3, 3), (4, 4), (5, 5), (11, 3), (10, 4), (12, 10), (11, 11), (4, 11)]:
            img.putpixel((x, y), rgba("white")[:3] + (230,))
        sx, sy = [(4, 4), (11, 5), (8, 11)][n]
        M.sparkle(img, sx, sy, rgba("ice_hi"), rgba("white"))
        frames.append(img)
    return strip(frames), {"ice": {"frames": [0, 1, 2], "fps": 4}}


# ---------------------------------------------------------------- Plinko
PEG_KEYS = {
    "gold": (("gold_hi", "gold", "gold_lo"), ("white", "gold_hi", "gold")),
    "split": (("metal_hi", "metal", "metal_lo"), ("white", "metal_hi", "metal")),
    "bumper": (("pink_hi", "pink", "pink_lo"), ("white", "pink_hi", "pink")),
    "lucky": (("moss_hi", "moss", "moss_lo"), ("white", "moss_hi", "moss")),
    "multi": (("teal_hi", "teal", "teal_lo"), ("white", "teal_hi", "teal")),
}


def make_peg_extras():
    frames, rel = [], {}
    for name, (norm, lit) in PEG_KEYS.items():
        for suffix, (h, m, l) in (("", norm), ("_lit", lit)):
            img = from_grid(M.PEG, {"k": "outline", "w": "white", "h": h, "m": m, "l": l})
            if name == "split":
                put(img, [(2, 1), (3, 2), (2, 3), (3, 4)], "outline")
            if name == "bumper":
                put(img, [(0, 2), (5, 2), (0, 3), (5, 3)], "pink_hi" if suffix else "pink_lo")
            if name == "lucky":
                put(img, [(2, 2), (3, 3)], "white" if suffix else "moss_hi")
            if name == "multi":
                put(img, [(1, 2), (3, 1), (4, 3), (2, 4)], "white")
            if name == "gold":
                put(img, [(1, 1)], "white")
            rel[name + suffix] = ([len(frames)], 1)
            frames.append(img)
    # Portal: lila Wirbel, 4 Frames
    swirl = [(1, 1), (4, 1), (4, 4), (1, 4)]
    for suffix, cols in (("", ("violet_lo", "violet", "violet_hi")), ("_lit", ("violet", "violet_hi", "white"))):
        idx = []
        for n in range(4):
            img = from_grid(M.PEG, {"k": "outline", "w": cols[2], "h": cols[1], "m": cols[0], "l": "violet_dk"})
            img = blank(6, 6)
            disc(img, 3, 3, 3, "outline")
            disc(img, 3, 3, 2.2, cols[0])
            put(img, [swirl[n], swirl[(n + 2) % 4]], cols[2])
            put(img, [(2, 2), (3, 3), (2, 3), (3, 2)], cols[1] if n % 2 else "violet_dk")
            idx.append(len(frames))
            frames.append(img)
        rel["portal" + suffix] = ([i for i in idx], 8)
    # Magnet-Nagel (Karten-Icon und Brett): rot-silbernes Hufeisen
    for suffix, red in (("", "flame_red"), ("_lit", "pink_hi")):
        img = from_grid([".kkkk.", "krkkmk", "krkkmk", "krrrmk", ".kkkk.", "......"],
                        {"k": "outline", "r": red, "m": "metal_hi"})
        rel["magnet" + suffix] = ([len(frames)], 1)
        frames.append(img)
    return frames, rel


def make_ball_extras():
    frames, rel = [], {}
    giant = from_grid(M.BALL, {"k": "outline", "w": "white", "h": "metal_hi", "m": "metal", "l": "metal_lo", "D": "stone_dk"})
    put(giant, [(1, 4), (2, 4), (3, 4), (4, 4), (5, 4), (6, 4)], "gold_lo")
    rel["giant"] = ([0], 1)
    frames.append(giant)
    hues = ["pink", "clay", "gold", "moss", "teal", "violet"]
    idx = []
    for n in range(6):
        img = from_grid(M.BALL, {"k": "outline", "w": "white", "h": "white", "m": "white", "l": "white", "D": "white"})
        for y in range(1, 7):
            for x in range(1, 7):
                if img.getpixel((x, y))[3] and img.getpixel((x, y)) != rgba("outline"):
                    c = hues[(x + y + n) // 2 % 6]
                    img.putpixel((x, y), rgba(c + ("_hi" if (x, y) in ((2, 1), (1, 2), (2, 2)) else "")))
        idx.append(len(frames))
        frames.append(img)
    rel["rainbow"] = (idx, 10)
    lucky = from_grid(M.BALL, {"k": "outline", "w": "white", "h": "pearl_hi", "m": "pearl_hi", "l": "pearl", "D": "pearl_lo"})
    put(lucky, [(2, 2), (5, 5), (3, 4), (4, 3)], "outline")
    put(lucky, [(5, 2), (2, 5)], "pink")
    rel["lucky"] = ([len(frames)], 1)
    frames.append(lucky)
    bounce = from_grid(M.BALL, {"k": "outline", "w": "white", "h": "moss_hi", "m": "moss", "l": "moss_lo", "D": "moss_dk"})
    put(bounce, [(3, 2), (4, 2), (2, 3), (5, 3)], "white")
    rel["bounce"] = ([len(frames)], 1)
    frames.append(bounce)
    return frames, rel


def make_slot_machine():
    W, H = 64, 48
    K = rgba("outline")

    def base(bulbs, win=False):
        img = blank(W, H)
        # Gehaeuse
        rect(img, 2, 6, 54, 47, K)
        rect(img, 3, 7, 53, 46, rgba("violet_lo"))
        rect(img, 3, 7, 4, 46, rgba("violet"))
        rect(img, 52, 7, 53, 46, rgba("violet_dk"))
        # Kopf mit Lichterkette
        rect(img, 0, 0, 56, 8, K)
        rect(img, 1, 1, 55, 7, rgba("pink_lo" if not win else "gold_lo"))
        rect(img, 1, 1, 55, 1, rgba("pink" if not win else "gold"))
        for i, x in enumerate(range(3, 55, 4)):
            on = (i + bulbs) % 3 == 0 or win
            put(img, [(x, 4), (x + 1, 4)], "gold_hi" if on else "pink_dk")
            put(img, [(x, 3)], "white" if on else "pink_dk")
        # Fenster (Code zeichnet Symbole hinein, Mitte x=15/29/43, y=21)
        for cx in (15, 29, 43):
            rect(img, cx - 7, 13, cx + 6, 28, K)
            rect(img, cx - 6, 14, cx + 5, 27, rgba("paper_lo"))
            rect(img, cx - 6, 14, cx + 5, 14, rgba("night"))
            rect(img, cx - 6, 27, cx + 5, 27, rgba("night"))
        rect(img, 7, 20, 49, 21, rgba("gold_lo") if win else CLEAR) if win else None
        # Gewinnlinie links/rechts
        put(img, [(6, 20), (6, 21), (50, 20), (50, 21)], "gold_hi" if win else "pink")
        # Muenzschacht + Ablage
        rect(img, 8, 33, 48, 41, K)
        rect(img, 9, 34, 47, 40, rgba("night"))
        rect(img, 9, 40, 47, 40, rgba("metal_lo"))
        if win:
            for x in range(11, 46, 5):
                put(img, [(x, 39), (x + 1, 39), (x + 1, 38)], "gold")
                put(img, [(x, 38)], "gold_hi")
        rect(img, 24, 30, 32, 31, K)
        rect(img, 25, 30, 31, 30, rgba("metal"))
        # Hebel rechts
        rect(img, 55, 20, 58, 30, K)
        rect(img, 56, 21, 57, 29, rgba("metal"))
        rect(img, 59, 8 if not win else 14, 60, 25, K)
        disc(img, 60, 7 if not win else 13, 3, "outline")
        disc(img, 60, 7 if not win else 13, 2.2, "pink" if not win else "gold")
        put(img, [(59, 6 if not win else 12)], "white")
        # Fuesse
        rect(img, 4, 46, 10, 47, K)
        rect(img, 46, 46, 52, 47, K)
        return img
    frames = [base(0), base(1), base(0), base(1), base(2), base(0, True), base(1, True)]
    return strip(frames), {"idle": {"frames": [0, 1], "fps": 2}, "spin": {"frames": [2, 3, 4], "fps": 12},
                           "win": {"frames": [5, 6], "fps": 8}}


def make_slot_symbols():
    names = ["ore", "shard", "ball", "clover", "star", "seven"]
    out = []
    for n in names:
        img = blank(12, 12)
        if n == "ore":
            g = from_grid(M.ORE, {"k": "outline", "w": "white", "h": "teal_hi", "m": "teal", "l": "teal_lo"})
            img.alpha_composite(g.resize((8, 8), Image.NEAREST), (2, 2))
        elif n == "shard":
            g = from_grid(["...kk...", "..kwpk..", ".kwppPk.", ".kpppPk.", "kppppPPk", ".kpppPk.", "..kpPk..", "...kk..."],
                          {"k": "outline", "w": "white", "p": "pink", "P": "pink_lo"})
            img.alpha_composite(g, (2, 2))
        elif n == "ball":
            img.alpha_composite(from_grid(M.BALL, {"k": "outline", "w": "white", "h": "sky_hi", "m": "sky", "l": "sky_lo", "D": "outline"}), (2, 2))
        elif n == "clover":
            g = from_grid([".kk..kk...", "kggkkggk..", "kgGggGgk..", ".kggggk...", "kggkkggk..", "kgGkkGgk..", ".kk.kk....", "....kdk...", ".....kdk..", "......kk.."],
                          {"k": "outline", "g": "moss", "G": "moss_hi", "d": "moss_lo"})
            img.alpha_composite(g, (1, 1))
        elif n == "star":
            img.alpha_composite(from_grid(M.STAR, {"k": "outline", "y": "gold"}), (0, 0))
            put(img, [(5, 4), (4, 5)], "gold_hi")
        elif n == "seven":
            g = from_grid(["kkkkkkkk", "krrrrrrk", "kkkkkrrk", "...krrk.", "..krrk..", "..krrk..", ".krrk...", ".krrk...", ".kkkk..."],
                          {"k": "outline", "r": "flame_red"})
            img.alpha_composite(g, (2, 1))
            put(img, [(3, 2), (4, 2)], "white")
        out.append(img)
    return strip(out), M.named(names)


def make_bin_fire():
    frames = []
    for n in range(4):
        img = blank(16, 16)
        rng = random.Random(seed_of("binfire", n))
        for x in range(1, 15):
            h = 4 + int(4 * abs(math.sin(x * 1.3 + n * 1.7))) + rng.randint(0, 2)
            for y in range(16 - h, 16):
                d = (y - (16 - h)) / h
                c = "white" if d > .75 and 4 < x < 12 else "torch_hi" if d > .5 else "torch" if d > .25 else "flame_red"
                img.putpixel((x, y), rgba(c))
        for _ in range(2):
            img.putpixel((rng.randint(2, 13), rng.randint(1, 6)), rgba("torch_hi"))
        frames.append(img)
    return strip(frames), {"burn": {"frames": [0, 1, 2, 3], "fps": 10}}


def make_bin_jackpot():
    crown = ["k..k..k..k", "kyk.kyk.ky", "kyykyyykyy", "kyyyyyyyyy", "kyrryyGGyy", "kkkkkkkkkk"]
    frames = []
    for n in range(4):
        img = blank(16, 16)
        g = from_grid([r + "k" if r[-1] != "k" else r + "." for r in crown],
                      {"k": "outline", "y": "gold", "r": "pink", "G": "moss"})
        img.alpha_composite(halo(g, "gold_hi", .5 + .25 * (n % 2), 2), (1, 3 + (n in (1, 2))))
        for j, (x, y) in enumerate([(1, 1), (14, 2), (13, 14), (2, 13)]):
            if (j + n) % 2 == 0:
                M.sparkle(img, x, y, rgba("gold_hi"), rgba("white"))
        frames.append(img)
    return strip(frames), {"glow": {"frames": [0, 1, 2, 3], "fps": 6}}


# ---------------------------------------------------------------- Dorf: neue Gebaeude 32x32
def library():
    img = M.house("roof2")
    K = rgba("outline")
    # Fenster -> Buecherregal
    rect(img, 7, 19, 13, 25, K)
    for i, c in enumerate(["clay", "sky", "moss", "pink", "gold"]):
        rect(img, 8 + i, 20, 8 + i, 22, rgba(c)); rect(img, 8 + i, 23, 8 + i, 24, rgba(["violet", "clay", "teal", "gold", "sky"][i]))
    rect(img, 8, 22, 12, 22, rgba("wood"))
    # Buch-Schild
    rect(img, 24, 12, 31, 19, K); rect(img, 25, 13, 30, 18, rgba("sky_lo"))
    rect(img, 27, 13, 28, 18, rgba("pale_hi")); put(img, [(26, 15), (29, 15)], "pale_hi")
    return img


def storehouse():
    img = blank(32, 32)
    K = rgba("outline")
    for i, y in enumerate(range(8, 15)):  # breites Scheunendach
        rect(img, 1 + i // 2 * 0, y, 30, y, K if i in (0, 6) else rgba("roof_lo" if i % 2 else "roof"))
    rect(img, 1, 14, 30, 14, K)
    rect(img, 2, 15, 29, 31, K); rect(img, 3, 16, 28, 31, rgba("wood"))
    for x in range(5, 28, 3):
        rect(img, x, 16, x, 31, rgba("wood_lo"))
    # grosses Tor mit X
    rect(img, 9, 19, 22, 31, K); rect(img, 10, 20, 21, 31, rgba("toast_lo"))
    for i in range(11):
        put(img, [(10 + i, 20 + i), (21 - i, 20 + i)], "toast")
    # Saecke + Kiste
    for x0 in (0, 25):
        rect(img, x0, 25, x0 + 6, 31, K); rect(img, x0 + 1, 26, x0 + 5, 31, rgba("pale_lo"))
        put(img, [(x0 + 3, 25), (x0 + 2, 27)], "pale")
    return img


def bakery():
    img = M.house("roof")
    K = rgba("outline")
    # Ofen-Glut im Fenster
    rect(img, 8, 20, 12, 24, rgba("torch_lo")); rect(img, 9, 22, 11, 24, rgba("torch"))
    put(img, [(10, 23)], "torch_hi")
    # Brezel-Schild
    rect(img, 24, 13, 24, 15, K)
    pretzel = from_grid([".kk.kk.", "kttkttk", "kt.k.tk", ".kttk..", "..kk..."], {"k": "outline", "t": "toast"})
    rect(img, 23, 15, 31, 22, K); rect(img, 24, 16, 30, 21, rgba("pale_hi"))
    img.alpha_composite(pretzel, (24, 16))
    # Brot im Korb vor der Tuer
    rect(img, 0, 27, 5, 31, K); rect(img, 1, 28, 4, 30, rgba("wood"))
    put(img, [(1, 27), (2, 26), (3, 26), (4, 27)], "toast_hi")
    # warmer Kamin
    put(img, [(22, 4), (23, 4)], "torch")
    return img


def windmill():
    img = blank(32, 32)
    K = rgba("outline")
    for y in range(10, 32):  # Turm (Trapez)
        w = 4 + (y - 10) // 3
        rect(img, 16 - w - 1, y, 15 + w + 1, y, K)
        rect(img, 16 - w, y, 15 + w, y, rgba("plaster" if (y // 4) % 2 else "plaster_lo"))
        put(img, [(16 - w, y)], "white")
    for i, y in enumerate(range(5, 11)):  # Kappe
        rect(img, 12 - i // 2, y, 19 + i // 2, y, K if i == 0 else rgba("roof"))
    rect(img, 10, 10, 21, 10, K)
    rect(img, 13, 24, 18, 31, K); rect(img, 14, 25, 17, 31, rgba("wood"))
    rect(img, 14, 15, 17, 18, K); put(img, [(15, 16), (16, 16), (15, 17), (16, 17)], "torch")
    disc(img, 16, 10, 1.6, "metal")
    return img


def windmill_blades():
    frames = []
    for n in range(4):
        img = blank(32, 32)
        a0 = n * math.pi / 8
        for k in range(4):
            a = a0 + k * math.pi / 2
            for r in range(2, 15):
                x = 16 + math.cos(a) * r
                y = 10 + math.sin(a) * r
                for s in (-1, 0, 1, 2) if r > 4 else (0,):
                    px = int(round(x - math.sin(a) * s))
                    py = int(round(y + math.cos(a) * s))
                    if 0 <= px < 32 and 0 <= py < 32:
                        img.putpixel((px, py), rgba("wood" if s == 0 else "pale_hi" if (r % 3) else "pale_lo"))
        disc(img, 16, 10, 1.6, "outline")
        put(img, [(16, 10)], "metal_hi")
        frames.append(img)
    return frames


def bank():
    img = blank(32, 32)
    K = rgba("outline")
    for i, y in enumerate(range(5, 13)):  # Giebel
        w = 2 + i * 2
        rect(img, 16 - w - 1, y, 15 + w + 1, y, K)
        rect(img, 16 - w, y, 15 + w, y, rgba("stone_hi" if i % 3 == 0 else "stone"))
    disc(img, 16, 9, 2.2, "gold"); put(img, [(15, 8)], "gold_hi")
    rect(img, 1, 13, 30, 15, K); rect(img, 2, 14, 29, 14, rgba("stone_hi"))
    rect(img, 3, 16, 28, 29, rgba("stone_lo"))
    for x in (4, 10, 20, 26):  # Saeulen
        rect(img, x - 1, 16, x + 2, 29, K); rect(img, x, 16, x + 1, 29, rgba("plaster"))
        put(img, [(x, y) for y in range(16, 30, 3)], "plaster_lo")
    rect(img, 13, 20, 18, 29, K); rect(img, 14, 21, 17, 29, rgba("gold_lo"))
    put(img, [(16, 25)], "gold_hi")
    rect(img, 0, 29, 31, 31, K); rect(img, 1, 30, 30, 30, rgba("stone"))
    for (x, y) in [(7, 27), (23, 27), (8, 26)]:
        put(img, [(x, y), (x + 1, y)], "gold")
    return img


def cardshop():
    img = M.house("roof2", shop=True)
    K = rgba("outline")
    rect(img, 7, 22, 13, 28, K); rect(img, 8, 23, 12, 27, rgba("night"))
    pk = from_grid(["kkkk", "kvpk", "kpvk", "kvvk", "kkkk"], {"k": "outline", "v": "violet", "p": "pink"})
    img.alpha_composite(pk, (9, 23))
    put(img, [(8, 23), (12, 27)], "spark")
    # Stern auf dem Schild
    put(img, [(15, 16), (16, 16), (15, 17), (16, 17), (14, 16), (17, 17)], "gold_hi")
    return img


def observatory():
    img = blank(32, 32)
    K = rgba("outline")
    rect(img, 5, 18, 26, 31, K); rect(img, 6, 19, 25, 31, rgba("stone"))
    for y in range(21, 31, 3):
        rect(img, 6, y, 25, y, rgba("stone_lo"))
    disc(img, 15.5, 18, 10, "outline")
    disc(img, 15.5, 18, 9, "metal")
    rect(img, 4, 18, 27, 31, CLEAR)
    rect(img, 5, 18, 26, 31, K); rect(img, 6, 19, 25, 31, rgba("stone"))
    for y in range(21, 31, 3):
        rect(img, 6, y, 25, y, rgba("stone_lo"))
    for y in range(9, 18):  # Spalt
        put(img, [(15, y), (16, y)], "night")
    put(img, [(10, 12), (11, 11), (12, 10)], "metal_hi")
    # Teleskop
    for i in range(7):
        put(img, [(17 + i, 11 - i), (18 + i, 11 - i)], "outline" if i in (0, 6) else "gold")
    rect(img, 13, 24, 18, 31, K); rect(img, 14, 25, 17, 31, rgba("wood"))
    rect(img, 8, 22, 10, 24, rgba("torch"))
    for (x, y) in [(3, 3), (28, 6), (6, 8), (25, 1)]:
        put(img, [(x, y)], "spark")
    return img


def belltower(swing=0):
    img = blank(32, 32)
    K = rgba("outline")
    for i, y in enumerate(range(0, 7)):  # Spitzdach
        rect(img, 15 - i, y, 16 + i, y, K if i in (0, 6) or True else rgba("roof"))
        if i > 0:
            rect(img, 16 - i, y, 15 + i, y, rgba("roof" if i % 2 else "roof_hi"))
    rect(img, 8, 6, 23, 6, K)
    rect(img, 9, 7, 22, 15, K)
    rect(img, 10, 7, 21, 15, rgba("night"))  # offene Glockenstube
    rect(img, 9, 7, 10, 15, K); rect(img, 21, 7, 22, 15, K)
    # Glocke (schwingt)
    bell = from_grid(["..kk..", ".kggk.", ".kggk.", "kgggGk", "kkkkkk", "..kk.."], {"k": "outline", "g": "gold", "G": "gold_lo"})
    if swing:
        bell = bell.rotate(-18 * swing, resample=Image.NEAREST, expand=True)
    img.alpha_composite(bell, (13 + swing, 8))
    rect(img, 9, 15, 22, 31, K); rect(img, 10, 16, 21, 31, rgba("brick"))
    for y in range(18, 31, 3):
        for x in range(10, 22, 4):
            put(img, [(x + (y // 3) % 2 * 2, y)], "brick_lo")
    put(img, [(10, y) for y in range(16, 31)], "brick_hi")
    disc(img, 15.5, 20, 2.6, "outline"); disc(img, 15.5, 20, 1.8, "plaster")
    put(img, [(15, 19), (15, 20), (16, 20)], "outline")
    rect(img, 13, 25, 18, 31, K); rect(img, 14, 26, 17, 31, rgba("wood"))
    return img


def steam():
    out = []
    for i in range(3):
        sm = blank(32, 32)
        for (x, y, r) in [(16, 26 - i * 4, 2 + i), (17, 18 - i * 5, 2 + i), (15, 10 - i * 4, 1 + i)]:
            disc(sm, x, y, r, "steam", 150 - i * 40)
        out.append(sm)
    return out


# ---------------------------------------------------------------- Dorf: Haus-Ausbau 32x48
def tall_house(roof, level, lit=True):
    img = blank(32, 48)
    K = rgba("outline")
    wt = 14 if level == 2 else 10
    rh, rm, rl = rgba(roof + "_hi"), rgba(roof), rgba(roof + "_lo")
    for i, y in enumerate(range(wt - 10, wt + 1)):
        w = 2 + i * 1.5
        x0, x1 = max(1, int(16 - w)), min(30, int(15 + w))
        rect(img, x0, y, x1, y, K)
        if x1 - x0 > 2:
            rect(img, x0 + 1, y, x1 - 1, y, rm if i % 2 else rh if i % 4 == 0 else rl)
    rect(img, 1, wt, 30, wt, K)
    rect(img, 21, wt - 7, 24, wt - 1, K); rect(img, 22, wt - 6, 23, wt - 1, rgba("stone_lo"))
    wall, wall_hi, wall_lo = ("plaster", "white", "plaster_lo") if level == 3 else ("wall", "wall_hi", "wall_lo")
    rect(img, 3, wt + 1, 28, 47, K); rect(img, 4, wt + 1, 27, 47, rgba(wall))
    rect(img, 4, wt + 1, 4, 47, rgba(wall_hi))
    if level == 3:  # Fachwerk
        for x in (4, 15, 27):
            rect(img, x, wt + 1, x, 47, rgba("wood"))
        for y in (wt + 1, 31, 47):
            rect(img, 4, y, 27, y, rgba("wood"))
        for i in range(10):
            put(img, [(5 + i, 31 - i * 1), (26 - i, 31 - i * 1)], "wood") if 31 - i > wt + 1 else None
    else:
        for y in range(wt + 4, 47, 3):
            rect(img, 4, y, 27, y, rgba(wall_lo))
        rect(img, 3, 31, 28, 32, K); rect(img, 4, 31, 27, 31, rgba("wood"))  # Stockwerkbalken

    def window(x, y):
        rect(img, x, y, x + 6, y + 6, K)
        rect(img, x + 1, y + 1, x + 5, y + 5, rgba("torch" if lit else "night"))
        rect(img, x + 1, y + 1, x + 2, y + 2, rgba("torch_hi" if lit else "wall_lo"))
        rect(img, x + 3, y + 1, x + 3, y + 5, rgba("wood")); rect(img, x + 1, y + 3, x + 5, y + 3, rgba("wood"))
    window(7, wt + 5); window(18, wt + 5)
    window(6, 36)
    if level == 3:  # Balkon mit Blumen
        rect(img, 5, wt + 12, 26, wt + 13, K)
        for x in range(6, 26, 2):
            put(img, [(x, wt + 11)], ["pink", "gold", "blossom_hi"][x % 3])
        put(img, [(x, wt + 12) for x in range(6, 26)], "wood")
    rect(img, 17, 37, 23, 47, K); rect(img, 18, 38, 22, 47, rgba("wood"))
    rect(img, 20, 38, 20, 47, rgba("wood_lo")); put(img, [(21, 42)], "gold")
    return img


# ---------------------------------------------------------------- Dorfbewohner 12x12
VILLAGER_STYLES = {
    "": ("sky", "sky_lo", "toast_lo"),
    "_b": ("blossom", "blossom_lo", "gold_lo"),
    "_c": ("moss_lo", "moss_dk", "outline"),
}


def villager(style, step, blink=False, bob=0):
    shirt, shirt_lo, hair = VILLAGER_STYLES[style]
    img = blank(12, 12)
    y0 = 1 + bob
    # Kopf
    disc(img, 6, y0 + 3, 3.2, "outline")
    disc(img, 6, y0 + 3, 2.4, "skin")
    rect(img, 3, y0, 8, y0 + 1, rgba(hair)); put(img, [(3, y0 + 2)], hair)
    if not blink:
        put(img, [(6, y0 + 3), (8, y0 + 3)], "outline")
    else:
        put(img, [(6, y0 + 4), (8, y0 + 4)], "skin_lo")
    put(img, [(8, y0 + 5)], "pink")
    # Koerper
    rect(img, 3, y0 + 6, 8, y0 + 9, K := rgba("outline"))
    rect(img, 4, y0 + 6, 7, y0 + 8, rgba(shirt)); put(img, [(7, y0 + 7), (7, y0 + 8)], shirt_lo)
    # Beine
    legs = {0: [(4, 11), (7, 11)], 1: [(3, 11), (8, 10)], 2: [(5, 11), (6, 11)], 3: [(4, 10), (8, 11)]}[step]
    for (x, y) in legs:
        if y0 + 9 <= y < 12:
            put(img, [(x, y)], "outline")
    put(img, [(4, 10), (7, 10)] if step in (0, 2) else [], "outline")
    return img


def make_villagers():
    frames, anims = [], {}
    for st in ("", "_b", "_c"):
        i0 = len(frames)
        frames += [villager(st, 0), villager(st, 0, blink=True)]
        frames += [villager(st, 1, bob=-1), villager(st, 2), villager(st, 3, bob=-1), villager(st, 2)]
        anims["idle" + st] = {"frames": [i0, i0, i0, i0, i0 + 1], "fps": 3}
        anims["walk" + st] = {"frames": [i0 + 2, i0 + 3, i0 + 4, i0 + 5], "fps": 8}
    return strip(frames), anims


def make_firefly():
    a = blank(4, 4)
    put(a, [(1, 1), (2, 1), (1, 2), (2, 2)], "moss_hi")
    put(a, [(1, 1)], "white")
    for (x, y) in [(0, 1), (3, 2), (1, 0), (2, 3)]:
        a.putpixel((x, y), rgba("moss")[:3] + (110,))
    b = blank(4, 4)
    put(b, [(1, 1), (2, 2)], "moss")
    b.putpixel((2, 1), rgba("moss_lo")[:3] + (140,))
    return strip([a, b]), {"glow": {"frames": [0, 0, 1], "fps": 4}}


def bread():
    return from_grid(["........", "..kkkk..", ".kthTtk.", "kthtTttk", "kttTtTtk", "kTttttTk", ".kkkkkk.", "........"],
                     {"k": "outline", "t": "toast", "T": "toast_lo", "h": "toast_hi"})


# ---------------------------------------------------------------- Packs: Varianten
PACK_RECOLOR = {
    # Goldpack: seltener, mehr Karten
    "gold": {"violet_hi": "gold_hi", "violet": "gold", "violet_lo": "gold_lo", "pink": "clay", "teal_hi": "white",
             "gold": "pink", "gold_hi": "pink_hi"},
    # Regenbogen/Holo-Pack: garantiert episch+
    "holo": {"violet_hi": "teal_hi", "violet": "teal", "violet_lo": "teal_lo", "pink": "violet", "teal_hi": "pink_hi"},
    # Mondpack: Nacht-Variante (nur Aussehen)
    "moon": {"violet_hi": "sky_hi", "violet": "sky", "violet_lo": "sky_lo", "pink": "violet_hi", "teal_hi": "white"},
}


def add_pack_variants(sheets):
    img, fw, fh, anims = sheets["pack"]
    fr = frames_of(img, fw)
    new, rel = [], {}
    for v, mp in PACK_RECOLOR.items():
        base = len(new)
        new += [recolor(f, mp) for f in fr]
        for a, d in anims.items():
            rel[f"{a}_{v}"] = ([base + i for i in d["frames"]], d["fps"])
    append(sheets, "pack", new, rel)


# ---------------------------------------------------------------- Funkeln 8x8
def make_sparkle():
    frames = []
    for n, r in enumerate([0, 1, 2, 3, 2, 1]):
        img = blank(8, 8)
        if r == 0:
            put(img, [(3, 3)], "white")
        else:
            for i in range(1, r + 1):
                a = 255 if i < r else 150
                for (x, y) in [(3 + i, 3), (3 - i, 3), (3, 3 + i), (3, 3 - i)]:
                    if 0 <= x < 8 and 0 <= y < 8:
                        img.putpixel((x, y), rgba("white")[:3] + (a,))
            put(img, [(3, 3)], "white")
            if r >= 2:
                for (x, y) in [(2, 2), (4, 2), (2, 4), (4, 4)]:
                    img.putpixel((x, y), rgba("spark")[:3] + (120,))
        frames.append(img)
    return strip(frames), {"twinkle": {"frames": list(range(6)), "fps": 12}, "star": {"frames": [3], "fps": 1}}


# ---------------------------------------------------------------- Hoehlen-Deko (mehr Sorten)
def make_cave_deco_extras():
    K = rgba("outline")
    names = ["lantern", "gems_teal", "gems_pink", "stalactite", "vine", "minecart", "rails", "skull",
             "glowworms", "fossil_shell", "crystal_big", "barrel_old", "mushroom_big", "candle", "web_spider", "gold_vein"]
    fr = {n: blank(16, 16) for n in names}
    # Laterne an Haken (2 Frames Flackern gibt der Code mit Glow; hier 1 Frame)
    L = fr["lantern"]
    rect(L, 7, 0, 7, 4, rgba("metal_lo"))
    rect(L, 5, 5, 9, 11, K); rect(L, 6, 6, 8, 10, rgba("torch")); put(L, [(7, 7), (7, 8)], "torch_hi")
    rect(L, 5, 4, 9, 4, rgba("metal")); rect(L, 5, 12, 9, 12, rgba("metal"))
    for nm, c in (("gems_teal", "teal"), ("gems_pink", "pink")):
        G = fr[nm]
        for (x, h, w) in [(4, 5, 2), (7, 8, 2), (10, 4, 2), (12, 3, 1)]:
            for y in range(16 - h, 16):
                rect(G, x, y, x + w - 1, y, rgba(c))
                put(G, [(x + w - 1, y)], c + "_lo")
            put(G, [(x, 16 - h)], c + "_hi")
            put(G, [(x, 15 - h)], "white")
    S = fr["stalactite"]
    for (x, ln) in [(3, 9), (8, 13), (12, 6)]:
        for y in range(ln):
            w = max(0, 2 - y * 2 // ln)
            rect(S, x - w // 2, y, x + w - w // 2, y, rgba("stone_lo"))
            put(S, [(x - w // 2, y)], "stone")
        put(S, [(x, ln)], "teal_hi") if x == 8 else None
    V = fr["vine"]
    for x0 in (4, 10):
        x = x0
        for y in range(14):
            put(V, [(x, y)], "leaf")
            if y % 3 == 1:
                put(V, [(x + 1, y), (x - 1, y + 1)], "leaf_hi")
            if y % 4 == 3:
                x += 1 if (y // 4) % 2 else -1
        put(V, [(x, 13)], "blossom_hi")
    C = fr["minecart"]
    rect(C, 2, 7, 13, 13, K); rect(C, 3, 8, 12, 12, rgba("metal_lo")); rect(C, 3, 8, 12, 8, rgba("metal"))
    for (x, c) in [(4, "coal"), (6, "teal"), (8, "gold"), (10, "coal_hi")]:
        put(C, [(x, 6), (x + 1, 6), (x, 7)], c)
    disc(C, 4.5, 14, 1.6, "outline"); disc(C, 11.5, 14, 1.6, "outline")
    R = fr["rails"]
    rect(R, 0, 13, 15, 13, rgba("metal")); rect(R, 0, 15, 15, 15, rgba("metal_lo"))
    for x in range(1, 16, 4):
        rect(R, x, 14, x + 1, 15, rgba("wood"))
    Sk = fr["skull"]
    disc(Sk, 8, 11, 3.5, "pearl_lo"); rect(Sk, 6, 13, 10, 15, rgba("pearl_lo"))
    put(Sk, [(6, 11), (7, 11), (9, 11), (10, 11)], "outline"); put(Sk, [(8, 13)], "outline")
    put(Sk, [(7, 14), (9, 14)], "outline")
    W = fr["glowworms"]
    for (x, ln) in [(2, 6), (5, 10), (9, 4), (12, 8), (14, 5)]:
        for y in range(ln):
            W.putpixel((x, y), rgba("teal_hi")[:3] + (90,))
        put(W, [(x, ln)], "teal_hi")
    F = fr["fossil_shell"]
    for i in range(24):
        a = i * 0.5
        r = 1 + i * 0.22
        put(F, [(int(8 + math.cos(a) * r), int(9 + math.sin(a) * r))], "pale_lo")
    Cb = fr["crystal_big"]
    for (x, h, c) in [(5, 9, "violet"), (8, 13, "teal"), (11, 7, "violet")]:
        for y in range(16 - h, 16):
            w = 2 if y > 16 - h + 1 else 1
            rect(Cb, x, y, x + w, y, rgba(c)); put(Cb, [(x + w, y)], c + "_lo")
        put(Cb, [(x, 16 - h)], "white")
    B = fr["barrel_old"]
    rect(B, 4, 6, 11, 15, K); rect(B, 5, 7, 10, 15, rgba("wood")); rect(B, 5, 9, 10, 9, rgba("metal_lo")); rect(B, 5, 13, 10, 13, rgba("metal_lo"))
    put(B, [(6, 7), (6, 8)], "toast_hi")
    Mb = fr["mushroom_big"]
    rect(Mb, 7, 9, 8, 15, rgba("pale")); disc(Mb, 7.5, 8, 5, "outline"); disc(Mb, 7.5, 8.3, 4.2, "pink")
    rect(Mb, 2, 9, 13, 15, CLEAR); rect(Mb, 7, 9, 8, 15, rgba("pale")); rect(Mb, 3, 9, 12, 9, rgba("outline"))
    put(Mb, [(5, 6), (9, 5), (10, 7)], "pink_hi")
    Ca = fr["candle"]
    for (x, h) in [(5, 4), (8, 6), (11, 3)]:
        rect(Ca, x, 16 - h, x + 1, 15, rgba("pearl")); put(Ca, [(x, 15 - h)], "torch"); put(Ca, [(x, 14 - h)], "torch_hi")
    Ws = fr["web_spider"]
    rect(Ws, 10, 0, 10, 8, rgba("pearl_lo"))
    disc(Ws, 10.5, 10, 1.8, "outline"); put(Ws, [(8, 9), (12, 9), (8, 11), (12, 11)], "outline"); put(Ws, [(10, 9)], "pink")
    Gv = fr["gold_vein"]
    x, y = 0, 4
    for i in range(18):
        put(Gv, [(x, y)], "gold" if i % 3 else "gold_hi")
        x += 1
        y += (1 if i % 4 == 1 else -1 if i % 5 == 3 else 0)
        y = max(1, min(14, y))
    return [fr[n] for n in names], names


# ---------------------------------------------------------------- Oberflaeche: Pflanzen/Steine 16x16
def make_flora():
    names = ["tuft", "tuft_tall", "flower_pink", "flower_gold", "flower_blue", "rock", "bush", "shroom_red", "reeds", "clover_patch"]
    fr = {n: blank(16, 16) for n in names}
    T = fr["tuft"]
    for (x, h) in [(5, 3), (6, 4), (7, 2), (9, 3), (10, 2)]:
        rect(T, x, 16 - h, x, 15, rgba("grass_hi" if x % 2 else "grass"))
    T2 = fr["tuft_tall"]
    for (x, h) in [(3, 5), (4, 7), (5, 4), (8, 6), (9, 9), (11, 5), (12, 7)]:
        for y in range(16 - h, 16):
            put(T2, [(x + (1 if y < 16 - h + 2 and x % 2 else 0), y)], "grass" if y > 12 else "grass_hi")
    for nm, c in (("flower_pink", "pink"), ("flower_gold", "gold"), ("flower_blue", "sky")):
        Fl = fr[nm]
        for (x, h) in [(5, 5), (10, 7)]:
            rect(Fl, x, 16 - h, x, 15, rgba("grass"))
            put(Fl, [(x - 1, 15 - h), (x + 1, 15 - h), (x, 14 - h), (x, 16 - h)], c)
            put(Fl, [(x, 15 - h)], "white" if c != "gold" else "clay")
        put(Fl, [(7, 14), (8, 15)], "grass_hi")
    Rk = fr["rock"]
    disc(Rk, 8, 15, 4.5, "outline"); disc(Rk, 8, 15.2, 3.7, "stone"); put(Rk, [(6, 12), (7, 12), (6, 13)], "stone_hi")
    rect(Rk, 0, 16, 15, 15, CLEAR)
    Bu = fr["bush"]
    for (cx, cy, r) in [(5, 12, 3.5), (10, 11, 4.2), (13, 13, 2.5)]:
        disc(Bu, cx, cy, r, "leaf")
    for (x, y) in [(4, 10), (9, 9), (10, 10), (12, 12)]:
        put(Bu, [(x, y)], "leaf_hi")
    put(Bu, [(6, 13), (11, 13)], "blossom_hi")
    outline(Bu)
    Sh = fr["shroom_red"]
    rect(Sh, 7, 11, 8, 15, rgba("pale")); disc(Sh, 7.5, 10.5, 3.2, "flame_red"); rect(Sh, 3, 11, 12, 11, CLEAR)
    rect(Sh, 7, 11, 8, 15, rgba("pale")); put(Sh, [(6, 9), (9, 8)], "white")
    Re = fr["reeds"]
    for (x, h) in [(4, 9), (7, 12), (10, 8), (12, 10)]:
        rect(Re, x, 16 - h, x, 15, rgba("grass_lo"))
        rect(Re, x, 16 - h, x, 17 - h + 1, rgba("toast"))
    Cl = fr["clover_patch"]
    for (x, y) in [(4, 13), (8, 12), (11, 14)]:
        put(Cl, [(x, y), (x + 1, y), (x, y - 1), (x + 1, y - 1), (x - 1, y), (x + 2, y - 1)], "moss_lo")
        put(Cl, [(x, y - 1)], "moss")
        rect(Cl, x, y + 1, x, 15, rgba("grass_lo"))
    return strip([fr[n] for n in names]), M.named(names)


# ---------------------------------------------------------------- Karten-Holo-Overlay 40x56
def make_card_holo():
    frames = []
    hues = ["pink", "gold", "moss", "teal", "sky", "violet"]
    for n in range(6):
        img = blank(40, 56)
        for y in range(1, 55):
            for x in range(1, 39):
                d = (x + y * 0.7 + n * 8) % 24
                if d < 3:
                    c = rgba(hues[int((x + y + n * 4) / 9) % 6] + "_hi")
                    img.putpixel((x, y), c[:3] + (95,))
                elif (x * 7 + y * 13 + n) % 53 == 0:
                    img.putpixel((x, y), rgba("white")[:3] + (180,))
        frames.append(img)
    return strip(frames), {"holo": {"frames": list(range(6)), "fps": 8}}


# ---------------------------------------------------------------- Einstieg
def add_round1(sheets):
    add_workers(sheets)
    sheets["fx_frost"] = (fx_frost()[0], 16, 16, fx_frost()[1])
    pf, pr = make_peg_extras()
    append(sheets, "peg", pf, pr)
    bf, br = make_ball_extras()
    append(sheets, "ball", bf, br)
    sm = make_slot_machine()
    sheets["slot_machine"] = (sm[0], 64, 48, sm[1])
    ss = make_slot_symbols()
    sheets["slot_symbols"] = (ss[0], 12, 12, ss[1])
    bfi = make_bin_fire()
    sheets["bin_fire"] = (bfi[0], 16, 16, bfi[1])
    bj = make_bin_jackpot()
    sheets["bin_jackpot"] = (bj[0], 16, 16, bj[1])
    # Dorf: neue Gebaeude in env
    blades = windmill_blades()
    ring = [belltower(s) for s in (-1, 0, 1, 0)]
    builds = [("library", [library()]), ("storehouse", [storehouse()]), ("bakery", [bakery()]),
              ("windmill", [windmill()]), ("bank", [bank()]), ("cardshop", [cardshop()]),
              ("observatory", [observatory()]), ("belltower", [belltower(0)])]
    items = list(builds) + [(n + "_dark", [dark(f) for f in fs]) for n, fs in builds]
    items += [("windmill_blades", blades), ("belltower_ring", ring), ("steam", steam())]
    fps = {"windmill_blades": 6, "belltower_ring": 6, "steam": 4}
    new, rel = [], {}
    for n, fs in items:
        rel[n] = (list(range(len(new), len(new) + len(fs))), fps.get(n, 1))
        new += fs
    append(sheets, "env", new, rel)
    # Haus-Ausbau 32x48
    tall, tanim = [], {}
    for lvl in (2, 3):
        for key, roof in (("a", "roof"), ("b", "roof2"), ("c", "roof")):
            for d in (False, True):
                nm = f"house_{key}_{lvl}" + ("_dark" if d else "")
                tanim[nm] = {"frames": [len(tall)], "fps": 1}
                im = tall_house(roof, lvl, lit=not d)
                if key == "c":  # Laden-Variante: Markise
                    for x in range(3, 29):
                        rect(im, x, 33, x, 34, rgba("roof2_hi") if (x // 2) % 2 else rgba("pearl"))
                    rect(im, 3, 35, 28, 35, rgba("outline"))
                tall.append(im)
    sheets["env_tall"] = (strip(tall), 32, 48, tanim)
    vi = make_villagers()
    sheets["villager"] = (vi[0], 12, 12, vi[1])
    ff = make_firefly()
    sheets["firefly"] = (ff[0], 4, 4, ff[1])
    append(sheets, "ore", [bread()], {"bread": ([0], 1)})
    # eigene Sachen: Packs, Funkeln, Deko, Holo
    add_pack_variants(sheets)
    sp = make_sparkle()
    sheets["sparkle"] = (sp[0], 8, 8, sp[1])
    cf, cn = make_cave_deco_extras()
    append(sheets, "cave_deco", cf, {n: ([i], 1) for i, n in enumerate(cn)})
    fl = make_flora()
    sheets["flora"] = (fl[0], 16, 16, fl[1])
    ho = make_card_holo()
    sheets["card_holo"] = (ho[0], 40, 56, ho[1])
