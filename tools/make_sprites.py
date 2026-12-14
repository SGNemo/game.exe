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
    "outline": "#2b2140",
    "white": "#fff6e8",
    "crumb_hi": "#ffe3b8",
    "crumb": "#f2c48d",
    "crumb_lo": "#d9905a",
    "cheek": "#ff8fa3",
    "stone_hi": "#c3d3ef",
    "stone": "#8ea3c7",
    "stone_lo": "#6177a8",
    "stone_dk": "#3e4a7a",
    "clay_hi": "#f5b38a",
    "clay": "#d97a5b",
    "clay_lo": "#a8504a",
    "clay_dk": "#6e3344",
    "moss_hi": "#b6eb8f",
    "moss": "#6fc46a",
    "moss_lo": "#3e8f5c",
    "moss_dk": "#255a4c",
    "gold_hi": "#fff1a8",
    "gold": "#ffd166",
    "gold_lo": "#e09a3e",
    "gold_dk": "#8f5530",
    "metal_hi": "#e8eef5",
    "metal": "#b8c0cc",
    "metal_lo": "#7a8494",
    "teal_hi": "#c8fff0",
    "teal": "#5ee0b5",
    "teal_lo": "#2fa384",
    "teal_dk": "#1d6b66",
    "violet_hi": "#e9d1ff",
    "violet": "#b48cf2",
    "violet_lo": "#7a55c7",
    "violet_dk": "#4b3591",
    "pink_hi": "#ffc2d0",
    "pink": "#ff6b8b",
    "pink_lo": "#c94070",
    "pink_dk": "#7d2a5a",
    "night": "#2f3863",
    "sky_hi": "#cdeeff",
    "sky": "#7cc6f2",
    "sky_lo": "#4a86c7",
    "paper": "#fff6e8",
    "paper_lo": "#e8d9c3",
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


# ---------------------------------------------------------------- Kruemel 12x12
CRUMB_KEY = {"k": "outline", "h": "crumb_hi", "c": "crumb", "C": "crumb_lo",
             "p": "cheek", "w": "white", "m": "outline"}
CRUMB = [
    "............",
    "............",
    "....kkkk....",
    "..kkhhhckk..",
    ".khhcccccCk.",
    ".khkcccckCk.",
    "kcckcccckcCk",
    "kcpccmmccpCk",
    "kcccccccccCk",
    ".kCcccccCCk.",
    "..kkCCCCkk..",
    "....kkkk....",
]


def crumb_variant(blink=False, mouth_open=False, squash=False, stretch=False):
    rows = [list(r) for r in CRUMB]
    if blink:
        for x in range(12):
            if rows[5][x] == "k" and 2 < x < 10:
                rows[5][x] = "c"
    if mouth_open:
        rows[7][5] = "m"; rows[7][6] = "m"
        rows[8][5] = "p"; rows[8][6] = "p"
    else:
        # kleines Laecheln: zwei Pixel, Mundwinkel eine Zeile hoeher
        rows[7][5] = "C"; rows[7][6] = "C"
    rows = ["".join(r) for r in rows]
    if squash:  # breiter und flacher
        top = ["............", "............", "............",
               "...kkkkkk...", ".kkhhhhcckk."]
        bottom = ["kcccccccccCk", "kCcccccccCCk", ".kkCCCCCCkk.", "...kkkkkk..."]
        mid = ["k" + rows[5][1:11].replace("h", "c") + "k", rows[6], rows[7]]
        mid[0] = "khh" + mid[0][3:]
        rows = top + mid + bottom
    if stretch:  # eine Koerperzeile doppeln, oben abschneiden
        rows = rows[1:9] + [rows[8]] + rows[9:]
    return from_grid(rows, CRUMB_KEY)


def make_crumb():
    base = crumb_variant()
    frames = [
        base,                                        # 0 normal
        crumb_variant(blink=True),                   # 1 blinzeln
        crumb_variant(squash=True),                  # 2 gestaucht
        shift(crumb_variant(stretch=True), -1),      # 3 gestreckt, hoch
        shift(base, -2),                             # 4 in der Luft
        crumb_variant(squash=True, mouth_open=True), # 5 knabbern (Mund auf)
        shift(crumb_variant(mouth_open=False), -1),  # 6 Kopf hoch
    ]
    return strip(frames), {
        "idle": {"frames": [0, 0, 0, 0, 0, 0, 1, 0], "fps": 6},
        "hop": {"frames": [2, 3, 4, 3, 2, 0], "fps": 12},
        "mine": {"frames": [6, 5], "fps": 8},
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


BALL_RAMP = {"stone": "stone", "copper": "clay", "crystal": "teal", "stardust": "violet",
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
    return strip([normal, lit])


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


def make_ores(order):
    frames = []
    for name in order:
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
def named(names, fps=1):
    return {n: {"frames": [i], "fps": fps} for i, n in enumerate(names)}


def main():
    os.makedirs(OUT, exist_ok=True)
    blocks = ["stone", "copper", "crystal", "stardust", "core", "gold", "bomb", "shard"]
    ores = ["stone", "copper", "crystal", "stardust", "shard"]
    rarities = ["common", "rare", "epic", "legendary"]
    packs = ["closed", "tear", "open"]

    crumb, crumb_anims = make_crumb()
    pack_anims = named(packs)
    pack_anims["opening"] = {"frames": [0, 1, 2], "fps": 6}
    sheets = {
        "krumel": (crumb, 12, 12, crumb_anims),
        "block": (strip([block_variant(b) for b in blocks]), 16, 16, named(blocks)),
        "block_crack": (make_cracks(), 16, 16, {"crack": {"frames": [0, 1, 2], "fps": 1}}),
        "ball": (make_balls(blocks), 8, 8, named(blocks)),
        "peg": (make_pegs(), 6, 6, named(["normal", "lit"])),
        "ore": (make_ores(ores), 8, 8, named(ores)),
        "pack": (make_pack(), 32, 44, pack_anims),
        "card_frame": (make_cards(rarities), 40, 56, named(rarities)),
    }
    manifest = {"scale_hint": 4, "smoothing": False, "sprites": {}}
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
