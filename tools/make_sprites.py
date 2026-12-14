"""Erzeugt die Pixel-Art-Sprites fuer Kruemelbruch.

Alles ist hier als Pixel-Raster oder kleine Zeichenfunktion beschrieben,
damit Farben und Formen jederzeit angepasst werden koennen.
Aufruf:  python3 tools/make_sprites.py   (schreibt nach assets/)
"""
import json
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "assets")
OUT = os.path.join(ROOT, "sprites")

# ---------------------------------------------------------------- Palette
PALETTE = {
    # Grundtoene: gedaempft, wenig Saettigung
    "outline": "#241f2b",
    "white": "#eae4d9",
    "night": "#2a2d36",
    "paper": "#e3dccf",
    "paper_lo": "#c4baa8",
    # Kruemel-Teig (Grundarbeiter)
    "crumb_hi": "#e6cfa8",
    "crumb": "#c9a877",
    "crumb_lo": "#9a7a52",
    "cheek": "#b98a68",
    # weitere Teigsorten fuer Arbeiter-Arten
    "toast_hi": "#c99c6c",
    "toast": "#a07648",
    "toast_lo": "#6e5034",
    "pale_hi": "#efe8d8",
    "pale": "#d3c6aa",
    "pale_lo": "#a3947a",
    "choco_hi": "#9c7b63",
    "choco": "#77594a",
    "choco_lo": "#4f3b33",
    "sage_hi": "#c3c9ab",
    "sage": "#99a080",
    "sage_lo": "#6d745c",
    "dusk_hi": "#bcc0cb",
    "dusk": "#9196a4",
    "dusk_lo": "#686d7b",
    # Materialien
    "stone_hi": "#a9adb5",
    "stone": "#80858f",
    "stone_lo": "#5d616c",
    "stone_dk": "#3d404a",
    "clay_hi": "#c99a7a",
    "clay": "#a8705a",
    "clay_lo": "#7a4d44",
    "clay_dk": "#4f3236",
    "moss_hi": "#a9b88f",
    "moss": "#7d8f6a",
    "moss_lo": "#56664d",
    "moss_dk": "#38443a",
    "gold_hi": "#e8d59a",
    "gold": "#c9a95a",
    "gold_lo": "#96773e",
    "gold_dk": "#5e4a2c",
    "metal_hi": "#d2d4d8",
    "metal": "#a3a7ad",
    "metal_lo": "#6e7279",
    "teal_hi": "#a9d6c8",
    "teal": "#6fa898",
    "teal_lo": "#487a6f",
    "teal_dk": "#2f5450",
    "violet_hi": "#c2b4d6",
    "violet": "#8f7fae",
    "violet_lo": "#655781",
    "violet_dk": "#413a57",
    "pink_hi": "#d8a8ae",
    "pink": "#b07580",
    "pink_lo": "#7f4f5c",
    "pink_dk": "#52343f",
    "sky_hi": "#b5c8d6",
    "sky": "#7c97ab",
    "sky_lo": "#566c80",
    "spark": "#f0e2a0",
    "pearl_hi": "#f6f1e4",
    "pearl": "#d8cbe6",
    "pearl_lo": "#a693c2",
    "smoke": "#4a4d58",
}

def rgba(name):
    h = PALETTE[name].lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)

CLEAR = (0, 0, 0, 0)

# Materialrampen: (hell, mittel, dunkel, sehr dunkel)
RAMPS = {
    "stone": ("stone_hi", "stone", "stone_lo", "stone_dk"),
    "clay": ("clay_hi", "clay", "clay_lo", "clay_dk"),
    "moss": ("moss_hi", "moss", "moss_lo", "moss_dk"),
    "gold": ("gold_hi", "gold", "gold_lo", "gold_dk"),
    "teal": ("teal_hi", "teal", "teal_lo", "teal_dk"),
    "violet": ("violet_hi", "violet", "violet_lo", "violet_dk"),
    "pink": ("pink_hi", "pink", "pink_lo", "pink_dk"),
    "dark": ("stone_lo", "stone_dk", "night", "outline"),
    "toast": ("toast_hi", "toast", "toast_lo", "outline"),
    "hard": ("stone", "stone_lo", "stone_dk", "outline"),
    "obsidian": ("violet_lo", "violet_dk", "night", "outline"),
}
GEMS = {  # (glanz, mittel, schatten)
    "stone": ("stone_hi", "stone", "stone_lo"),
    "copper": ("clay_hi", "clay", "clay_lo"),
    "crystal": ("teal_hi", "teal", "teal_lo"),
    "stardust": ("violet_hi", "violet", "violet_lo"),
    "shard": ("pink_hi", "pink", "pink_lo"),
    "teal": ("teal_hi", "teal", "teal_lo"),
    "violet": ("violet_hi", "violet", "violet_lo"),
    "gold": ("gold_hi", "gold", "gold_lo"),
}


def from_grid(rows, key):
    h, w = len(rows), len(rows[0])
    for r in rows:
        assert len(r) == w, (r, len(r), w)
    img = Image.new("RGBA", (w, h), CLEAR)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != ".":
                img.putpixel((x, y), rgba(key[ch]))
    return img


def strip(frames):
    w, h = frames[0].size
    out = Image.new("RGBA", (w * len(frames), h), CLEAR)
    for i, f in enumerate(frames):
        out.paste(f, (i * w, 0))
    return out


def shift(img, dy):
    out = Image.new("RGBA", img.size, CLEAR)
    out.paste(img, (0, dy))
    return out


# ---------------------------------------------------------------- Kruemel 16x16
# Koerper 12 breit, unten im 16x16-Frame; oben bleibt Platz fuer Hut/Werkzeug.
CRUMB = [
    "....kkkk....",
    "..kkhhhckk..",
    ".khhcccccCk.",
    ".khkcccckCk.",
    "kcckcccckcCk",
    "kcccc..ccCCk",
    "kcccccccccCk",
    ".kCcccccCCk.",
    "..kkCCCCkk..",
    "....kkkk....",
]
SQUASH = [
    "...kkkkkk...",
    ".kkhhhhcckk.",
    "khhkcccckcCk",
    "kcckcccckcCk",
    "kcccc..ccCCk",
    "kcccccccccCk",
    "kCcccccccCCk",
    ".kkCCCCCCkk.",
    "...kkkkkk...",
]
BODIES = {  # Teigsorte je Arbeiter: (hell, mittel, dunkel)
    "crumb": ("crumb_hi", "crumb", "crumb_lo"),
    "toast": ("toast_hi", "toast", "toast_lo"),
    "pale": ("pale_hi", "pale", "pale_lo"),
    "choco": ("choco_hi", "choco", "choco_lo"),
    "sage": ("sage_hi", "sage", "sage_lo"),
    "dusk": ("dusk_hi", "dusk", "dusk_lo"),
    "pearl": ("pearl_hi", "pearl", "pearl_lo"),
}
# Huete/Werkzeuge: unterste Zeile liegt auf der obersten Umrisszeile des Koerpers.
HATS = {
    "none": None,
    "drill": (["......k.....", ".....kwk....", ".....kml....", "....kmmlk...",
               "....kmmlk...", "...kmmmllk..", "..kkkkkkkkk."],
              {"k": "outline", "w": "metal_hi", "m": "metal", "l": "metal_lo"}),
    "bomb": (["........s...", ".......s....", "......k.....", "....kkkkk...",
              "...kwkkkkk..", "...kkkkkkk..", "....kkkkk..."],
             {"k": "outline", "w": "stone_lo", "s": "spark"}),
    "antenna": (["......s.....", ".....sss....", "......s.....", "......k.....",
                 "......k.....", "....kkkkk..."],
                {"k": "outline", "s": "spark"}),
    "helmet": (["....kkkk....", "..kkhggGkk..", ".khgggggGGk.", ".kggggggGGk.",
                "kkkkkkkkkkkk"],
               {"k": "outline", "h": "gold_hi", "g": "gold", "G": "gold_lo"}),
    "saw": (["...k.k.k....", "..kmmmmmk...", ".kmmlklmmk..", ".kmmkkkmmk..",
             "..kmmlmmk...", "...kkkkk...."],
            {"k": "outline", "m": "metal", "l": "metal_lo"}),
}
# Arbeiter-Arten: Teig + Hut. Faehigkeiten stehen in sprites.json (workers).
WORKERS = {
    "knabber": ("crumb", "none", "common", "Knabbert den Block unter sich an."),
    "bohrer": ("pale", "drill", "common", "Bohrt senkrecht: jeder Treffer geht auch in den Block darunter."),
    "saeger": ("sage", "saw", "rare", "Saegt waagerecht: trifft den Block unter sich und beide Nachbarn."),
    "sprenger": ("toast", "bomb", "rare", "Wirft alle paar Sekunden eine Bombe, die 3x3 Bloecke trifft."),
    "blitzer": ("dusk", "antenna", "epic", "Ruft Blitze auf zufaellige Bloecke irgendwo im Wuerfel."),
    "hammer": ("choco", "helmet", "legendary", "Seltener Riesenschlag: Block sofort kaputt, Nachbarn bekommen Risse."),
}


def body_img(rows, body, blink=False, mouth_open=False, look=0, sleep=False):
    hi, mid, lo = BODIES[body]
    rows = [list(r) for r in rows]
    # Augen: die "k" an Spalte 3 und 8 innerhalb des Koerpers
    eye_rows = [i for i, r in enumerate(rows) if r[3] == "k" and r[8] == "k" and r[4] == "c"]
    if look and eye_rows:  # Blick zur Seite: Augen 1 Pixel verschieben
        for i in eye_rows:
            r = rows[i]
            r[3] = r[8] = "c"
            r[3 + look] = r[8 + look] = "k"
    if (blink or sleep) and eye_rows:
        r = rows[eye_rows[0]]
        for x in range(2, 10):
            if r[x] == "k":
                r[x] = "c"
    # Mund: ".." Platzhalter
    for r in rows:
        line = "".join(r)
        if ".." in line[3:9]:
            i = line.index("..", 3)
            r[i] = r[i + 1] = ("k" if mouth_open else "C")
    rows = ["".join(r) for r in rows]
    return from_grid(rows, {"k": "outline", "h": hi, "c": mid, "C": lo})


def frame16(body_im, dy=0):
    out = Image.new("RGBA", (16, 16), CLEAR)
    out.alpha_composite(body_im, (2, 16 - body_im.height + dy))
    return out


def add_hat(frame, hat):
    if HATS[hat] is None:
        return frame
    rows, key = HATS[hat]
    hat_im = from_grid(rows, key)
    # oberste Koerperzeile finden
    top = next(y for y in range(16) if any(frame.getpixel((x, y))[3] for x in range(16)))
    out = frame.copy()
    out.alpha_composite(hat_im, (2, max(0, top - hat_im.height + 1)), (0, max(0, hat_im.height - 1 - top)))
    return out


def frame_top(f):
    return next(y for y in range(16) if any(f.getpixel((x, y))[3] for x in range(16)))


def lean(f, dx, upto):
    """Kippt alles oberhalb von Zeile `upto` um dx Pixel (Hut kippt mit)."""
    if not dx:
        return f
    out = f.copy()
    for y in range(upto):
        row = [f.getpixel((x, y)) for x in range(16)]
        for x in range(16):
            sx = x - dx
            out.putpixel((x, y), row[sx] if 0 <= sx < 16 else CLEAR)
    return out


def feet(f, xs, leg=()):
    out = f.copy()
    for x in xs:
        out.putpixel((x, 15), rgba("outline"))
    for x in leg:
        out.putpixel((x, 14), rgba("outline"))
    return out


def zz(f):
    out = f.copy()
    for (x, y) in [(12, 1), (13, 1), (13, 2), (12, 3), (13, 3), (14, 0)]:
        out.putpixel((x, y), rgba("white"))
    return out


def make_worker(body, hat, shiny=False):
    stretch = CRUMB[:5] + [CRUMB[6]] + CRUMB[5:]
    B = lambda rows=CRUMB, **k: body_img(rows, body, **k)
    H = lambda f: add_hat(f, hat)
    frames = [
        H(frame16(B())),                                   # 0 normal
        H(frame16(B(blink=True))),                         # 1 blinzeln
        H(frame16(B(SQUASH))),                             # 2 gestaucht (Landung)
        H(frame16(B(stretch), -1)),                        # 3 gestreckt
        H(frame16(B(), -2)),                               # 4 in der Luft
        H(frame16(B(SQUASH, mouth_open=True))),           # 5 Schlag
        H(frame16(B(stretch), -1)),                       # 6 ausholen (gestreckt)
        H(frame16(B(look=-1))),                            # 7 schaut nach links
        H(frame16(B(look=1))),                             # 8 schaut nach rechts
        feet(H(frame16(B(), -1)), [4, 5, 9, 10]),          # 9 Laufen A
        feet(H(frame16(B(look=1), -2)), [3, 4, 11], [5, 10]),    # 10 Laufen B (Schritt)
        feet(H(frame16(B(SQUASH), -1)), [5, 6, 8, 9]),           # 11 Laufen C
        H(frame16(B(stretch, mouth_open=True), -2)),       # 12 Jubel
        H(frame16(B(stretch, mouth_open=True, look=1), -1)),  # 13 Fallen
        zz(H(frame16(B(SQUASH, sleep=True)))),             # 14 Schlafen
    ]
    if shiny:
        for i, f in enumerate(frames):
            for (x, y) in [(1 + (i * 5) % 3, 4 + (i * 7) % 8), (13 + (i * 3) % 2, 2 + (i * 5) % 10)]:
                if f.getpixel((x, y))[3] == 0:
                    f.putpixel((x, y), rgba("spark"))
    return strip(frames), {
        "idle": {"frames": [0, 0, 0, 0, 1, 0, 0, 7, 7, 0, 0, 8, 8, 0], "fps": 5},
        "walk": {"frames": [9, 10, 11, 10], "fps": 10},
        "hop": {"frames": [2, 3, 4, 4, 3, 2], "fps": 12},
        "mine": {"frames": [6, 6, 5, 5, 0], "fps": 12},
        "cheer": {"frames": [2, 12, 12, 4, 2, 0], "fps": 10},
        "fall": {"frames": [13], "fps": 1},
        "sleep": {"frames": [14, 14, 2, 2], "fps": 2},
        "look": {"frames": [7, 7, 0, 8, 8, 0], "fps": 3},
    }


# ---------------------------------------------------------------- Block 16x16
def block(ramp):
    hi, mid, lo, dk = (rgba(n) for n in RAMPS[ramp])
    img = Image.new("RGBA", (16, 16), mid)
    for i in range(16):
        img.putpixel((i, 0), hi); img.putpixel((0, i), hi)
        img.putpixel((i, 15), dk); img.putpixel((15, i), dk)
        if 0 < i < 15:
            img.putpixel((i, 14), lo); img.putpixel((14, i), lo)
    img.putpixel((1, 1), hi); img.putpixel((2, 1), hi); img.putpixel((1, 2), hi)
    img.putpixel((0, 15), lo); img.putpixel((15, 0), lo)
    # ein paar ruhige Sprenkel
    for (x, y) in [(4, 5), (5, 5), (10, 3), (9, 10), (10, 10), (10, 11), (4, 11)]:
        img.putpixel((x, y), lo)
    for (x, y) in [(4, 4), (9, 9), (11, 3)]:
        img.putpixel((x, y), hi)
    return img


NUGGETS = [(3, 3), (10, 5), (5, 10), (11, 11)]


def nugget(img, x, y, gem, shadow):
    h, m, l = (rgba(n) for n in GEMS[gem])
    img.putpixel((x, y), h); img.putpixel((x + 1, y), m)
    img.putpixel((x, y + 1), m); img.putpixel((x + 1, y + 1), l)
    img.putpixel((x + 2, y + 1), shadow); img.putpixel((x + 1, y + 2), shadow)


def sparkle(img, x, y, c, center):
    for p in [(x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)]:
        img.putpixel(p, c)
    img.putpixel((x, y), center)


def block_variant(name):
    if name == "stone":
        return block("stone")
    if name == "treasure":
        img = block("hard")
        chest = from_grid(RELICS["chest"][0], RELICS["chest"][1])
        img.alpha_composite(chest, (2, 3))
        return img
    if name == "ultra":
        img = block("obsidian")
        gem = from_grid(ULTRA, {"k": "outline", "w": "white", "a": "pearl_hi", "b": "pearl", "c": "violet"})
        img.alpha_composite(gem, (3, 3))
        return img
    if name == "hardstone":
        img = block("hard")
        for (x, y) in [(3, 3), (12, 3), (3, 12), (12, 12)]:  # Nieten
            img.putpixel((x, y), rgba("stone_hi")); img.putpixel((x + 1, y + 1), rgba("outline"))
        return img
    if name == "obsidian":
        img = block("obsidian")
        for (x, y) in [(4, 4), (5, 5), (6, 6), (10, 9), (11, 10), (9, 12)]:
            img.putpixel((x, y), rgba("violet"))
        img.putpixel((4, 3), rgba("violet_hi"))
        return img
    if name in ("copper", "crystal", "gold"):
        img = block("stone")
        gem = {"copper": "copper", "crystal": "crystal", "gold": "gold"}[name]
        for (x, y) in NUGGETS:
            nugget(img, x, y, gem, rgba("stone_dk"))
        return img
    if name == "stardust":
        img = block("violet")
        sparkle(img, 5, 5, rgba("violet_hi"), rgba("white"))
        sparkle(img, 11, 10, rgba("violet_hi"), rgba("white"))
        img.putpixel((11, 4), rgba("gold_hi")); img.putpixel((4, 11), rgba("gold_hi"))
        return img
    if name == "core":
        img = block("pink")
        glow = from_grid(["..kkkk..", ".kyYYyk.", "kyYwwYyk", "kYwwwwYk",
                          "kYwwwwYk", "kyYwwYyk", ".kyYYyk.", "..kkkk.."],
                         {"k": "pink_lo", "y": "gold", "Y": "gold_hi", "w": "white"})
        img.alpha_composite(glow, (4, 4))
        return img
    if name == "bomb":
        img = block("dark")
        bomb = from_grid(["......yy.", ".....k.y.", "...kkk...", "..kpkkk..",
                          ".kpkkkkk.", ".kkkkkkk.", ".kkkkkkk.", "..kkkkk..", "...kkk..."],
                         {"k": "outline", "p": "pink", "y": "gold_hi"})
        img.alpha_composite(bomb, (3, 3))
        return img
    if name == "shard":
        img = block("pink")
        for (x, y) in [(4, 3), (10, 8), (5, 10)]:
            for dy, row in enumerate([".w.", "whl", ".l."]):
                for dx, ch in enumerate(row):
                    if ch != ".":
                        img.putpixel((x + dx, y + dy), rgba({"w": "white", "h": "pink_hi", "l": "pink_lo"}[ch]))
        return img
    raise ValueError(name)


CRACKS = [
    [(7, 6), (8, 7), (8, 8), (9, 9)],
    [(7, 6), (8, 7), (8, 8), (9, 9), (6, 5), (5, 5), (4, 4), (9, 10), (10, 11), (8, 9), (7, 10)],
    [(7, 6), (8, 7), (8, 8), (9, 9), (6, 5), (5, 5), (4, 4), (9, 10), (10, 11), (8, 9), (7, 10),
     (6, 11), (6, 12), (10, 6), (11, 5), (12, 5), (3, 4), (2, 3), (11, 12), (12, 12), (9, 6)],
]


def make_cracks():
    frames = []
    for pts in CRACKS:
        img = Image.new("RGBA", (16, 16), CLEAR)
        for p in pts:
            img.putpixel(p, rgba("outline"))
        frames.append(img)
    return strip(frames)


# ---------------------------------------------------------------- Kugel 8x8
BALL = [
    "..kkkk..",
    ".kwhmmk.",
    "khmmmmlk",
    "kmmmmmlk",
    "kmmmmmlk",
    "klmmmlDk",
    ".klllDk.",
    "..kkkk..",
]


BALL_RAMP = {"treasure": "hard", "ultra": "obsidian", "hardstone": "hard", "obsidian": "obsidian", "stone": "stone", "copper": "clay", "crystal": "teal", "stardust": "violet",
             "core": "pink", "gold": "gold", "bomb": "dark", "shard": "pink"}


def make_balls(order):
    frames = []
    for name in order:
        hi, mid, lo, dk = RAMPS[BALL_RAMP[name]]
        frames.append(from_grid(BALL, {"k": "outline", "w": "white", "h": hi,
                                       "m": mid, "l": lo, "D": dk}))
    return strip(frames)


# ---------------------------------------------------------------- Nagel 6x6
PEG = [
    ".kkkk.",
    "kwhmmk",
    "khmmlk",
    "kmmllk",
    ".kllk.",
    "..kk..",
]


def make_pegs():
    normal = from_grid(PEG, {"k": "outline", "w": "white", "h": "metal_hi", "m": "metal", "l": "metal_lo"})
    lit = from_grid(PEG, {"k": "outline", "w": "white", "h": "white", "m": "gold_hi", "l": "gold"})
    bonus = from_grid(PEG, {"k": "outline", "w": "white", "h": "teal_hi", "m": "teal", "l": "teal_lo"})
    bonus_lit = from_grid(PEG, {"k": "outline", "w": "white", "h": "white", "m": "teal_hi", "l": "teal"})
    return strip([normal, lit, bonus, bonus_lit])


# ---------------------------------------------------------------- Erz 8x8
ORE = [
    "........",
    "..kkkk..",
    ".kwhmlk.",
    "khhmmllk",
    "kmmmlllk",
    ".kmlllk.",
    "..kllk..",
    "...kk...",
]


ORE_EXTRA = {
    "relic": (["........", ".kkkkkk.", "kgggggGk", "kkkkkkkk", "kbbkykbk", "kbbkkkbk", "kBBBBBBk", "kkkkkkkk"],
              {"k": "outline", "g": "clay", "G": "clay_lo", "b": "clay_hi", "B": "clay_lo", "y": "gold_hi"}),
    "ultra": (["...kk...", "..kwak..", ".kwaabk.", "kwaaabbk", "kaabbbck", ".kabbck.", "..kbck..", "...kk..."],
              {"k": "outline", "w": "white", "a": "pearl_hi", "b": "pearl", "c": "violet"}),
}


def make_ores(order):
    frames = []
    for name in order:
        if name in ORE_EXTRA:
            frames.append(from_grid(*ORE_EXTRA[name]))
            continue
        hi, mid, lo = GEMS[name]
        frames.append(from_grid(ORE, {"k": "outline", "w": "white", "h": hi, "m": mid, "l": lo}))
    return strip(frames)


# ---------------------------------------------------------------- Booster 32x44
def rect(img, x0, y0, x1, y1, col):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < img.width and 0 <= y < img.height:
                img.putpixel((x, y), col)


STAR = [
    ".....k.....",
    "....kyk....",
    "....kyk....",
    "kkkkyyykkkk",
    "kyyyyyyyyyk",
    ".kyyyyyyyk.",
    "..kyyyyyk..",
    "..kyyyyyk..",
    ".kyyykyyyk.",
    ".kyk...kyk.",
    ".kk.....kk.",
]


def pack_body(frame):
    W, H = 32, 44
    img = Image.new("RGBA", (W, H), CLEAR)
    K, hi, mid, lo = rgba("outline"), rgba("pink_hi"), rgba("pink"), rgba("pink_lo")
    top = 5
    if frame == 2:
        top = 7  # Kopfteil ist ab
    # Koerper
    rect(img, 2, top, 29, 39, K)
    rect(img, 3, top + 1, 28, 38, mid)
    rect(img, 3, top + 1, 4, 38, hi)        # Glanzkante links
    rect(img, 26, top + 1, 28, 38, lo)      # Schatten rechts
    rect(img, 7, top + 1, 7, 38, hi)        # Folienstreifen
    # Banderole
    rect(img, 3, 28, 28, 32, rgba("white"))
    rect(img, 3, 33, 28, 33, rgba("paper_lo"))
    for x in range(6, 26, 3):
        img.putpixel((x, 30), rgba("pink_lo"))
    # Stern
    star = from_grid(STAR, {"k": "outline", "y": "gold"})
    img.alpha_composite(star, (11, 14))
    img.putpixel((15, 17), rgba("gold_hi")); img.putpixel((14, 18), rgba("gold_hi"))
    # Crimp-Kanten (Zickzack) unten
    rect(img, 2, 39, 29, 41, K)
    rect(img, 3, 39, 28, 40, rgba("metal"))
    for x in range(3, 29, 2):
        img.putpixel((x, 41), CLEAR)
        img.putpixel((x, 40), rgba("metal_lo"))
    # Crimp oben
    if frame == 0:
        rect(img, 2, 2, 29, 5, K)
        rect(img, 3, 3, 28, 4, rgba("metal"))
        for x in range(3, 29, 2):
            img.putpixel((x, 2), CLEAR)
            img.putpixel((x, 3), rgba("metal_lo"))
    elif frame == 1:
        # Kopfteil reisst schraeg ab und hebt sich
        rect(img, 4, 0, 31, 3, K)
        rect(img, 5, 1, 30, 2, rgba("metal"))
        for x in range(5, 31, 2):
            img.putpixel((x, 0), CLEAR)
        # Risskante
        for x in range(2, 30):
            if x % 3 == 0:
                img.putpixel((x, top), CLEAR)
            img.putpixel((x, top + 1), K if x % 3 else hi)
    else:
        # offen: Glanz kommt raus
        for x in range(3, 29):
            img.putpixel((x, top), K)
        for (x, y) in [(15, 2), (16, 2), (15, 1), (10, 4), (21, 3), (22, 4), (16, 0), (6, 5), (26, 5)]:
            img.putpixel((x, y), rgba("gold_hi"))
        rect(img, 5, top + 1, 26, top + 1, rgba("gold_hi"))
    return img


def make_pack():
    return strip([pack_body(0), pack_body(1), pack_body(2)])


# ---------------------------------------------------------------- Kartenrahmen 40x56
RARITY = {
    "common": ("metal_hi", "metal", "metal_lo"),
    "rare": ("sky_hi", "sky", "sky_lo"),
    "epic": ("violet_hi", "violet", "violet_lo"),
    "legendary": ("gold_hi", "gold", "gold_lo"),
}


def card(rarity):
    W, H = 40, 56
    hi, mid, lo = (rgba(n) for n in RARITY[rarity])
    K = rgba("outline")
    img = Image.new("RGBA", (W, H), CLEAR)
    rect(img, 1, 0, W - 2, H - 1, K)
    rect(img, 0, 1, W - 1, H - 2, K)
    rect(img, 1, 1, W - 2, H - 2, mid)
    rect(img, 1, 1, W - 2, 1, hi); rect(img, 1, 1, 1, H - 2, hi)
    rect(img, 2, H - 2, W - 2, H - 2, lo); rect(img, W - 2, 2, W - 2, H - 2, lo)
    # Bildfenster
    rect(img, 4, 6, W - 5, 33, K)
    rect(img, 5, 7, W - 6, 32, rgba("sky_hi"))
    rect(img, 5, 25, W - 6, 32, rgba("paper_lo"))
    # Textfeld
    rect(img, 4, 36, W - 5, H - 5, K)
    rect(img, 5, 37, W - 6, H - 6, rgba("paper"))
    rect(img, 5, H - 6, W - 6, H - 6, rgba("paper_lo"))
    # Stein oben in der Mitte
    gem = from_grid([".kk.", "kwhk", "khlk", ".kk."],
                    {"k": "outline", "w": "white", "h": RARITY[rarity][0], "l": RARITY[rarity][1]})
    # Steinfarbe zeigt Seltenheit kraeftiger
    gem = from_grid([".kk.", "kwmk", "kmlk", ".kk."],
                    {"k": "outline", "w": "white", "m": RARITY[rarity][1], "l": RARITY[rarity][2]})
    img.alpha_composite(gem, (18, 1))
    if rarity in ("epic", "legendary"):
        for (x, y) in [(3, 3), (W - 4, 3), (3, H - 4), (W - 4, H - 4)]:
            img.putpixel((x, y), rgba("white"))
    if rarity == "legendary":
        for (x, y) in [(2, 3), (4, 3), (3, 2), (3, 4), (W - 5, 3), (W - 3, 3), (W - 4, 2), (W - 4, 4)]:
            img.putpixel((x, y), rgba("gold_hi"))
    return img


def make_cards(order):
    return strip([card(r) for r in order])


# ---------------------------------------------------------------- Ausgabe
# ---------------------------------------------------------------- Schaetze 12x12
RELICS = {
    "chest": (["............", "...kkkkkk...", "..kgGGGGgk..", ".kgggggggGk.", ".kkkkkkkkkk.",
               ".kbbbkybbbk.", ".kbBbkkbBbk.", ".kbBbbbbBbk.", ".kBBBBBBBBk.", ".kkkkkkkkkk.",
               "............", "............"],
              {"k": "outline", "g": "clay", "G": "clay_lo", "b": "clay_hi", "B": "clay_lo", "y": "gold_hi"}),
    "fossil": (["............", "....kkkk....", "..kkhhhhkk..", ".khhhkhhhhk.", ".khhhkhhhhk.",
                "khhhhhhkhhhk", "khkhhhhhhhhk", "khhhhhkhhhhk", ".khhhhhhhhk.", "..kkhhhhkk..",
                "....kkkk....", "............"],
               {"k": "outline", "h": "paper"}),
    "gear": (["....k..k....", "...kmkkmk...", "..kmmmmmmk..", ".kmmmllmmmk.", "kmmmlkklmmmk",
              ".kmmlkklmmk.", ".kmmlkklmmk.", "kmmmllllmmmk", ".kmmmmmmmmk.", "..kmmmmmmk..",
              "...kmkkmk...", "....k..k...."],
             {"k": "outline", "m": "gold", "l": "gold_lo"}),
}


def make_relics():
    return strip([from_grid(r, k) for r, k in RELICS.values()]), named(list(RELICS))


# ---------------------------------------------------------------- Ultra-Punkt 10x10
ULTRA = ["....kk....", "...kwak...", "..kwaabk..", ".kwaaabbk.", "kwaaaabbbk",
         "kaaaabbbck", ".kabbbcck.", "..kbbcck..", "...kcck...", "....kk...."]


def make_ultra():
    frames = []
    shifts = [("pearl_hi", "pearl", "violet", "violet_lo"), ("white", "pearl_hi", "pearl", "violet"),
              ("pearl_hi", "teal_hi", "pearl", "violet_lo"), ("pearl", "pearl_hi", "teal_hi", "violet")]
    for w, a, b, c in shifts:
        frames.append(from_grid(ULTRA, {"k": "outline", "w": w, "a": a, "b": b, "c": c}))
    return strip(frames), {"shine": {"frames": [0, 1, 2, 3], "fps": 6}}


# ---------------------------------------------------------------- Explosion 24x24
def make_boom():
    import math
    frames = []
    steps = [(3, "white", None), (6, "spark", "white"), (8, "gold", "spark"), (10, "clay", "gold"),
             (10, "smoke", "clay"), (11, None, "smoke")]
    for i, (r, fill, inner) in enumerate(steps):
        img = Image.new("RGBA", (24, 24), CLEAR)
        for y in range(24):
            for x in range(24):
                d = math.hypot(x - 11.5, y - 11.5)
                wob = 0.8 * math.sin(math.atan2(y - 11.5, x - 11.5) * 5 + i)
                if fill and d < r + wob:
                    img.putpixel((x, y), rgba(fill))
                if inner and d < (r + wob) * 0.55:
                    img.putpixel((x, y), rgba(inner))
                if i == 5 and r - 1.5 < d + wob < r and (x + y) % 3:
                    img.putpixel((x, y), rgba("smoke"))
        frames.append(img)
    return strip(frames), {"boom": {"frames": list(range(6)), "fps": 18}}


def named(names, fps=1):
    return {n: {"frames": [i], "fps": fps} for i, n in enumerate(names)}


def main():
    os.makedirs(OUT, exist_ok=True)
    blocks = ["stone", "copper", "crystal", "stardust", "core", "gold", "bomb", "shard", "hardstone", "obsidian", "treasure", "ultra"]
    ores = ["stone", "copper", "crystal", "stardust", "shard", "relic", "ultra"]
    rarities = ["common", "rare", "epic", "legendary"]
    packs = ["closed", "tear", "open"]

    crumb, crumb_anims = make_worker("crumb", "none")
    pack_anims = named(packs)
    pack_anims["opening"] = {"frames": [0, 1, 2], "fps": 6}
    sheets = {
        "krumel": (crumb, 16, 16, crumb_anims),
        "block": (strip([block_variant(b) for b in blocks]), 16, 16, named(blocks)),
        "block_crack": (make_cracks(), 16, 16, {"crack": {"frames": [0, 1, 2], "fps": 1}}),
        "ball": (make_balls(blocks), 8, 8, named(blocks)),
        "peg": (make_pegs(), 6, 6, named(["normal", "lit", "bonus", "bonus_lit"])),
        "relic": (make_relics()[0], 12, 12, make_relics()[1]),
        "ultra": (make_ultra()[0], 10, 10, make_ultra()[1]),
        "explosion": (make_boom()[0], 24, 24, make_boom()[1]),
        "ore": (make_ores(ores), 8, 8, named(ores)),
        "pack": (make_pack(), 32, 44, pack_anims),
        "card_frame": (make_cards(rarities), 40, 56, named(rarities)),
    }
    for w, (body, hat, rarity, ability) in WORKERS.items():
        if w == "knabber":
            continue
        img, anims = make_worker(body, hat)
        sheets[f"krumel_{w}"] = (img, 16, 16, anims)
    for w, (body, hat, rarity, ability) in WORKERS.items():
        img, anims = make_worker("pearl", hat, shiny=True)
        sheets[("krumel" if w == "knabber" else f"krumel_{w}") + "_shiny"] = (img, 16, 16, anims)
    manifest = {"scale_hint": 3, "smoothing": False, "sprites": {}, "workers": {
        w: {"sprite": "krumel" if w == "knabber" else f"krumel_{w}", "rarity": r, "ability": a}
        for w, (_, _, r, a) in WORKERS.items()}}
    for name, (img, fw, fh, anims) in sheets.items():
        img.save(os.path.join(OUT, f"{name}.png"))
        manifest["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh,
                                     "frames": img.width // fw, "animations": anims}
    with open(os.path.join(ROOT, "sprites.json"), "w") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    with open(os.path.join(ROOT, "palette.json"), "w") as f:
        json.dump(PALETTE, f, indent=2)
        f.write("\n")
    pal = Image.new("RGBA", (8 * len(PALETTE), 8), CLEAR)
    for i, n in enumerate(PALETTE):
        rect(pal, i * 8, 0, i * 8 + 7, 7, rgba(n))
    pal.save(os.path.join(OUT, "palette.png"))


if __name__ == "__main__":
    main()
