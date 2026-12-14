"""Erzeugt die Pixel-Art-Sprites fuer Kruemelbruch.

Alles ist hier als Pixel-Raster oder kleine Zeichenfunktion beschrieben,
damit Farben und Formen jederzeit angepasst werden koennen.
Aufruf:  python3 tools/make_sprites.py   (schreibt nach assets/)
"""
import json
import math
import os
import random
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "assets")
OUT = os.path.join(ROOT, "sprites")

# ---------------------------------------------------------------- Palette
PALETTE = {
    # Cozy-Neon: dunkles Lila als Grund, Neon-Akzente fuer Erze, warmes Fackellicht
    "outline": "#120c1c",
    "white": "#f6ecff",
    "night": "#1d1530",
    "bg": "#160f26",
    "paper": "#2c2245",
    "paper_lo": "#1f1834",
    # Kruemel-Teig (warm, damit sie im Dunkeln gemuetlich wirken)
    "crumb_hi": "#f0cf9e",
    "crumb": "#cf9f6c",
    "crumb_lo": "#93683f",
    "cheek": "#b98a68",
    "toast_hi": "#d39a66",
    "toast": "#a86e43",
    "toast_lo": "#6d4429",
    "pale_hi": "#f2e6d0",
    "pale": "#cdbb9c",
    "pale_lo": "#8f7c63",
    "choco_hi": "#a07560",
    "choco": "#77523f",
    "choco_lo": "#4a3127",
    "sage_hi": "#b9c79a",
    "sage": "#8a9a6c",
    "sage_lo": "#5b6948",
    "dusk_hi": "#aab3d6",
    "dusk": "#7a84ad",
    "dusk_lo": "#4f577c",
    # Gestein: Lila-Grau
    "stone_hi": "#7a6f9c",
    "stone": "#564c75",
    "stone_lo": "#3d3457",
    "stone_dk": "#2a2340",
    "obs_hi": "#4a3570",
    "obs": "#2b1d45",
    "obs_lo": "#1c1230",
    # Neon-Erze
    "clay_hi": "#ffc59a",
    "clay": "#ff8a4c",
    "clay_lo": "#c4503a",
    "clay_dk": "#6b2a2e",
    "moss_hi": "#b8ffb0",
    "moss": "#5cf07a",
    "moss_lo": "#2b9c55",
    "moss_dk": "#14503a",
    "gold_hi": "#fff3a8",
    "gold": "#ffd04d",
    "gold_lo": "#d08a2a",
    "gold_dk": "#6e4420",
    "metal_hi": "#d6cfee",
    "metal": "#9a92bb",
    "metal_lo": "#625a82",
    "teal_hi": "#c4fff8",
    "teal": "#3ff0dc",
    "teal_lo": "#1aa0b0",
    "teal_dk": "#0f4f63",
    "violet_hi": "#ecc4ff",
    "violet": "#bd6bff",
    "violet_lo": "#7d3cd0",
    "violet_dk": "#3e1f78",
    "pink_hi": "#ffc6ec",
    "pink": "#ff4fb4",
    "pink_lo": "#b52a82",
    "pink_dk": "#5e1546",
    "sky_hi": "#bfe0ff",
    "sky": "#5aa2ff",
    "sky_lo": "#2f5cc4",
    "spark": "#fff4b8",
    "pearl_hi": "#fffaff",
    "pearl": "#e6ccff",
    "pearl_lo": "#a98ad6",
    "smoke": "#3a3052",
    # Fackel
    "torch_hi": "#fff0b0",
    "torch": "#ffb14a",
    "torch_lo": "#e8612c",
    "wood": "#5a3a2c",
    "wood_lo": "#38241e",
    # Erdschichten (oben hell -> unten dunkel)
    "grass_hi": "#8fd69a",
    "grass": "#4f9e70",
    "grass_lo": "#2f6552",
    "dirt_hi": "#a68372",
    "dirt": "#7e5f5a",
    "dirt_lo": "#5a4148",
    "dirt_dk": "#3c2a38",
    "loam_hi": "#9c7491",
    "loam": "#785672",
    "loam_lo": "#563d57",
    "loam_dk": "#3a2840",
    "magma_hi": "#6e2c44",
    "magma": "#4a1d36",
    "magma_lo": "#2e1228",
    # neue Erze
    "coal_hi": "#5a5470",
    "coal": "#2c2638",
    "coal_lo": "#17121f",
    "iron_hi": "#f0e0d6",
    "iron": "#c7aa9a",
    "iron_lo": "#8a6a64",
    # Dorf
    "wall_hi": "#6a5684",
    "wall": "#4b3c63",
    "wall_lo": "#33284a",
    "roof_hi": "#a24a6c",
    "roof": "#7a3456",
    "roof_lo": "#52223e",
    "roof2_hi": "#4a8a96",
    "roof2": "#336473",
    "roof2_lo": "#22434f",
    "leaf_hi": "#3f8a7a",
    "leaf": "#2a5f5c",
    "leaf_lo": "#183c40",
    "blossom_hi": "#f2a6cf",
    "blossom": "#c46a9a",
    "blossom_lo": "#7e3e6c",
    "hill": "#241a3c",
    "hill_hi": "#30254f",
    "mount": "#1b1430",
    "mount_hi": "#3b3266",
    "deny": "#ff4a5a",
    "deny_hi": "#ffb0b6",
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
    "metal": ("metal_hi", "metal", "metal_lo", "outline"),
    "dirt": ("dirt_hi", "dirt", "dirt_lo", "dirt_dk"),
    "loam": ("loam_hi", "loam", "loam_lo", "loam_dk"),
    "magma": ("magma_hi", "magma", "magma_lo", "outline"),
    "coal": ("coal_hi", "coal", "coal_lo", "outline"),
    "iron": ("iron_hi", "iron", "iron_lo", "outline"),
    "toast": ("toast_hi", "toast", "toast_lo", "outline"),
    "hard": ("stone", "stone_lo", "stone_dk", "outline"),
    "obsidian": ("obs_hi", "obs", "obs_lo", "outline"),
}
GEMS = {  # (glanz, mittel, schatten)
    "coal": ("coal_hi", "coal", "coal_lo"),
    "iron": ("iron_hi", "iron", "iron_lo"),
    "emerald": ("moss_hi", "moss", "moss_lo"),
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


def sweat(f):
    out = f.copy()
    top = frame_top(f)
    for (x, y, c) in [(13, top + 2, "teal_hi"), (13, top + 3, "teal"), (12, top + 3, "teal_hi")]:
        if 0 <= y < 16:
            out.putpixel((x, y), rgba(c))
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
        sweat(H(frame16(B(blink=True, mouth_open=True)))), # 15 erschoepft, Schweisstropfen
        H(frame16(B(SQUASH, sleep=True), 0)),              # 16 verschnaufen (einatmen)
        H(frame16(B(CRUMB, sleep=True), 0)),               # 17 verschnaufen (ausatmen)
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
        "tired": {"frames": [15, 15, 1], "fps": 4},
        "rest": {"frames": [16, 16, 17, 17, 14, 14, 17, 17], "fps": 3},
    }


# ---------------------------------------------------------------- Bloecke
def seed_of(*parts):
    return sum((i + 1) * ord(ch) for i, ch in enumerate("|".join(map(str, parts))))


def block(ramp, seed=0, size=16):
    """Gestein mit Kante, Koernung und ein paar Kieseln. seed = Variante."""
    hi, mid, lo, dk = (rgba(n) for n in RAMPS[ramp])
    rng = random.Random(seed_of(ramp, seed, size))
    n = size
    img = Image.new("RGBA", (n, n), mid)
    # Koernung
    for y in range(1, n - 1):
        for x in range(1, n - 1):
            v = rng.random()
            if v < 0.13:
                img.putpixel((x, y), lo)
            elif v < 0.17:
                img.putpixel((x, y), hi)
    # Kiesel: hell oben links, dunkel unten rechts
    for _ in range(rng.randint(2, 3) * (n // 16)):
        w, h = rng.randint(2, 4), rng.randint(2, 3)
        x0, y0 = rng.randint(2, n - 3 - w), rng.randint(2, n - 3 - h)
        for y in range(h):
            for x in range(w):
                img.putpixel((x0 + x, y0 + y), mid)
        for x in range(w):
            img.putpixel((x0 + x, y0), hi)
            img.putpixel((x0 + x, y0 + h), lo)
        img.putpixel((x0 + w, y0 + h), dk)
        for y in range(h):
            img.putpixel((x0 + w, y0 + y + 1), lo)
    # Haarriss
    x, y = rng.randint(3, n - 5), rng.randint(3, n - 5)
    for _ in range(rng.randint(2, 4)):
        img.putpixel((x, y), dk)
        x += rng.choice((0, 1)); y += 1
        if x >= n - 2 or y >= n - 2:
            break
    # Kanten (Fase)
    for i in range(n):
        img.putpixel((i, 0), hi); img.putpixel((0, i), hi)
        img.putpixel((i, n - 1), dk); img.putpixel((n - 1, i), dk)
        if 0 < i < n - 1:
            img.putpixel((i, n - 2), lo); img.putpixel((n - 2, i), lo)
    img.putpixel((1, 1), hi); img.putpixel((0, n - 1), lo); img.putpixel((n - 1, 0), lo)
    return img


ORE_GEM = {"coal": "coal", "copper": "copper", "iron": "iron", "crystal": "crystal", "gold": "gold",
           "emerald": "emerald", "stardust": "stardust", "shard": "shard"}
ORE_BASE = {"coal": "dirt", "copper": "loam", "iron": "stone", "crystal": "stone", "gold": "hard",
            "emerald": "hard", "stardust": "obsidian", "shard": "hard"}
LAYERS = ["grass", "dirt", "loam", "stone", "hardstone", "obsidian", "magma"]


def layer_block(layer, v):
    """Erdschichten mit 3 Varianten; Varianten bringen kleine Deko (Wurzeln, Moos, Pilze, Fossil, Glut)."""
    rng = random.Random(seed_of("layer", layer, v))
    ramp = {"grass": "dirt", "hardstone": "hard"}.get(layer, layer)
    img = block(ramp, v + 11)
    if layer == "grass":
        # Grasnarbe oben mit Halmen
        for x in range(16):
            h = rng.choice((2, 3, 3, 4))
            for y in range(h):
                img.putpixel((x, y), rgba("grass") if y else rgba("grass_hi"))
            img.putpixel((x, h), rgba("grass_lo"))
            if rng.random() < .3:
                img.putpixel((x, 0), rgba("grass_hi"))
        if v == 1:  # Pilzchen
            for (x, y, c) in [(10, 5, "pink"), (11, 5, "pink"), (12, 5, "pink"), (11, 4, "pink_hi"), (11, 6, "pale")]:
                img.putpixel((x, y), rgba(c))
        if v == 2:  # Bluete
            for (x, y, c) in [(4, 4, "gold_hi"), (3, 4, "pearl"), (5, 4, "pearl"), (4, 3, "pearl"), (4, 5, "grass_lo")]:
                img.putpixel((x, y), rgba(c))
    elif layer == "dirt" and v == 1:  # Wurzel
        x, y = rng.randint(3, 6), 1
        while y < 13:
            img.putpixel((x, y), rgba("wood")); img.putpixel((x + 1, y), rgba("wood_lo"))
            y += 1; x += rng.choice((0, 0, 1, -1)); x = max(2, min(12, x))
    elif layer == "loam" and v == 2:  # kleines Fossil
        for (x, y) in [(6, 7), (7, 6), (8, 6), (9, 7), (8, 8), (7, 8), (7, 7)]:
            img.putpixel((x, y), rgba("pearl_lo"))
        img.putpixel((8, 7), rgba("loam_lo"))
    elif layer == "stone" and v == 1:  # Moos
        for x in range(2, 9):
            for y in range(1, rng.randint(2, 4)):
                img.putpixel((x, y), rgba("grass_lo") if y > 1 else rgba("grass"))
    elif layer == "hardstone":
        for (x, y) in [(3, 3), (12, 3), (3, 12), (12, 12)]:
            img.putpixel((x, y), rgba("stone_hi")); img.putpixel((x + 1, y + 1), rgba("outline"))
    elif layer == "obsidian":
        x, y = rng.randint(3, 6), rng.randint(3, 6)
        for i in range(5):
            img.putpixel((x + i, y + i), rgba("violet_lo"))
        img.putpixel((x, y), rgba("violet"))
    elif layer == "magma":  # Glutadern
        x, y = 1, rng.randint(5, 10)
        while x < 15:
            img.putpixel((x, y), rgba("clay_lo") if rng.random() < .6 else rgba("clay"))
            if rng.random() < .25:
                img.putpixel((x, y - 1), rgba("gold"))
            x += 1; y = max(3, min(12, y + rng.choice((-1, 0, 1))))
    return img


def coin_block(v=0):
    img = block("stone", 21 + v)
    coin = from_grid([".kkk.", "kyYyk", "kYwYk", "kyYyk", ".kkk."], {"k": "gold_dk", "y": "gold", "Y": "gold_hi", "w": "white"})
    edge = from_grid([".kkk.", "kyyyk", ".kkk."], {"k": "gold_dk", "y": "gold_lo"})
    for (x, y) in [(2, 3), (8, 2), (5, 8), (10, 9)]:
        img.alpha_composite(coin, (x, y))
    img.alpha_composite(edge, (2, 12)); img.alpha_composite(edge, (10, 4))
    return img


def nugget(img, x, y, gem, size, rng):
    h, m, l = (rgba(n) for n in GEMS[gem])
    sh = rgba("outline")
    if size == 1:
        img.putpixel((x, y), m); img.putpixel((x + 1, y + 1), sh)
        if rng.random() < .5:
            img.putpixel((x + 1, y), l)
        return
    if size == 2:
        pts = [(0, 0, h), (1, 0, m), (0, 1, m), (1, 1, l)]
    else:  # dicker Brocken / Kristall
        pts = [(1, 0, h), (0, 1, h), (1, 1, m), (2, 1, m), (1, 2, m), (2, 2, l), (0, 2, l), (2, 0, m), (3, 2, l), (2, 3, l)]
    for dx, dy, c in pts:
        if x + dx < img.width - 1 and y + dy < img.height - 1:
            img.putpixel((x + dx, y + dy), c)
    for dx, dy in [(size, size), (size + (1 if size == 3 else 0), size - 1)]:
        if x + dx < img.width - 1 and y + dy < img.height - 1:
            img.putpixel((x + dx, y + dy), sh)


def ore_block(ore, density, variant=0, size=16):
    base = ORE_BASE[ore]
    img = block(base, seed_of(ore, density, variant), size)
    rng = random.Random(seed_of("ore", ore, density, variant, size))
    gem = ORE_GEM[ore]
    if density == "poor":
        spec = [1, 1, 2]
    elif density == "normal":
        spec = [2, 2, 2, 1, 1]
    else:  # rich: Ader + dicke Brocken
        spec = [3, 3, 2, 2, 2, 1, 1]
        # Ader quer durch
        h, m, l = (rgba(n) for n in GEMS[gem])
        x, y = 2, rng.randint(4, size - 6)
        while x < size - 2:
            img.putpixel((x, y), l)
            if rng.random() < .4:
                img.putpixel((x, y - 1), m)
            x += 1
            y = max(3, min(size - 4, y + rng.choice((-1, 0, 0, 1))))
    spec = spec * (size // 16) ** 2
    for sz in spec:
        x, y = rng.randint(2, size - 3 - sz), rng.randint(2, size - 3 - sz)
        nugget(img, x, y, gem, sz, rng)
    if density == "rich":
        for _ in range(2):
            img.putpixel((rng.randint(3, size - 4), rng.randint(3, size - 4)), rgba("white"))
    return img


def sparkle(img, x, y, c, center):
    for p in [(x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)]:
        img.putpixel(p, c)
    img.putpixel((x, y), center)


def halo(icon, color, strength=1.0, pad=2):
    """Leuchtrand um ein Icon (halbtransparente Pixel)."""
    w, h = icon.size
    out = Image.new("RGBA", (w + pad * 2, h + pad * 2), CLEAR)
    r, g, b, _ = rgba(color)
    solid = [(x, y) for y in range(h) for x in range(w) if icon.getpixel((x, y))[3]]
    sset = set(solid)
    for y in range(-pad, h + pad):
        for x in range(-pad, w + pad):
            if (x, y) in sset:
                continue
            d = min((abs(x - sx) + abs(y - sy) for sx, sy in solid), default=99)
            if d <= pad:
                a = int(255 * strength * (0.65 if d == 1 else 0.28))
                out.putpixel((x + pad, y + pad), (r, g, b, min(255, a)))
    out.alpha_composite(icon, (pad, pad))
    return out


def block_variant(name):
    for layer in LAYERS:
        if name == layer or (name[:-1] == layer and name[-1].isdigit()):
            return layer_block(layer, int(name[-1]) if name[-1].isdigit() else 0)
    if name == "coin":
        return coin_block()
    if name.startswith("stone"):
        return block("stone", int(name[-1]) if name[-1].isdigit() else 0)
    if name.startswith("hardstone"):
        img = block("hard", int(name[-1]) if name[-1].isdigit() else 0)
        for (x, y) in [(3, 3), (12, 3), (3, 12), (12, 12)]:  # Nieten
            img.putpixel((x, y), rgba("stone_hi")); img.putpixel((x + 1, y + 1), rgba("outline"))
        return img
    if name.startswith("obsidian"):
        v = int(name[-1]) if name[-1].isdigit() else 0
        img = block("obsidian", v)
        rng = random.Random(seed_of("obs", v))
        x, y = rng.randint(3, 6), rng.randint(3, 6)
        for i in range(5):  # Glanzkante
            img.putpixel((x + i, y + i), rgba("violet_lo"))
        img.putpixel((x, y), rgba("violet"))
        return img
    for ore in ORE_GEM:
        if name == ore or name.startswith(ore + "_"):
            dens = "normal" if name == ore else name.split("_")[1]
            return ore_block(ore, dens)
    if name == "treasure":
        img = block("hard", 7)
        icon = from_grid(RELICS["chest"][0], RELICS["chest"][1])
        img.alpha_composite(halo(icon, "gold", 1.0, 1), (1, 2))
        return img
    if name == "ultra":
        img = block("obsidian", 7)
        gem = from_grid(ULTRA, {"k": "outline", "w": "white", "a": "pearl_hi", "b": "pearl", "c": "teal"})
        img.alpha_composite(halo(gem, "teal", 1.0, 1), (2, 2))
        return img
    if name == "core":
        img = block("obsidian", 3)
        glow = from_grid(["..kkkk..", ".kyYYyk.", "kyYwwYyk", "kYwwwwYk",
                          "kYwwwwYk", "kyYwwYyk", ".kyYYyk.", "..kkkk.."],
                         {"k": "pink_lo", "y": "pink_hi", "Y": "gold_hi", "w": "white"})
        img.alpha_composite(halo(glow, "pink_hi", .8, 1), (3, 3))
        return img
    if name == "bomb":
        img = block("dark", 2)
        bomb = from_grid(["......yy.", ".....k.y.", "...kkk...", "..kpkkk..",
                          ".kpkkkkk.", ".kkkkkkk.", ".kkkkkkk.", "..kkkkk..", "...kkk..."],
                         {"k": "outline", "p": "clay", "y": "gold_hi"})
        img.alpha_composite(bomb, (3, 3))
        for (x, y) in [(2, 2), (13, 2), (2, 13), (13, 13)]:
            img.putpixel((x, y), rgba("clay"))
        return img
    if name == "laser":
        img = block("obsidian", 4)
        lens = from_grid(["..t..", ".tkt.", "tkwkt", ".tkt.", "..t.."], {"t": "teal", "k": "teal_lo", "w": "white"})
        img.alpha_composite(halo(lens, "teal", 1.0, 2), (4, 4))
        for i in range(2, 5):  # Pfeile in vier Richtungen
            for (x, y) in [(i - 1, 7), (i - 1, 8), (16 - i, 7), (16 - i, 8), (7, i - 1), (8, i - 1), (7, 16 - i), (8, 16 - i)]:
                img.putpixel((x, y), rgba("teal_hi") if i == 2 else rgba("teal_lo"))
        return img
    raise ValueError(name)


# ---------------------------------------------------------------- Giga-Block 32x32
def giga(kind):
    if kind == "stone":
        return block("stone", 9, 32)
    if kind == "hardstone":
        img = block("hard", 9, 32)
        for (x, y) in [(4, 4), (26, 4), (4, 26), (26, 26)]:
            img.putpixel((x, y), rgba("stone_hi")); img.putpixel((x + 1, y + 1), rgba("outline"))
        return img
    if kind == "obsidian":
        img = block("obsidian", 9, 32)
        for i in range(10):
            img.putpixel((7 + i, 6 + i), rgba("violet_lo"))
        img.putpixel((7, 6), rgba("violet"))
        return img
    if kind in ORE_GEM:
        img = ore_block(kind, "rich", 9, 32)
        # grosser Kristall/Brocken in der Mitte
        h, m, l = GEMS[ORE_GEM[kind]]
        big = from_grid([
            "....kk....", "...khmk...", "..khhmmk..", "..khmmlk..", ".khhmmllk.",
            ".khmmmllk.", "khhmmmlllk", "khmmmllllk", ".kmmmlllk.", "..kkkkkk.."],
            {"k": "outline", "h": h, "m": m, "l": l})
        img.alpha_composite(halo(big, m, .9, 2), (9, 9))
        return img
    raise ValueError(kind)


# ---------------------------------------------------------------- Risse 16x16, 4 Stufen
def make_cracks():
    rng = random.Random(42)
    K = rgba("outline")
    hl = rgba("stone_hi")
    lines = []
    # Hauptriss von der Mitte nach aussen, dann Verzweigungen
    def walk(x, y, dx, dy, n):
        pts = []
        for _ in range(n):
            pts.append((x, y))
            if rng.random() < .45:
                x += dx
            if rng.random() < .45:
                y += dy
            if rng.random() < .3:
                x += rng.choice((-1, 1)) if dx == 0 else 0
            x, y = max(1, min(14, x)), max(1, min(14, y))
        return pts
    s1 = walk(7, 7, 1, 1, 4) + walk(7, 7, -1, -1, 3)
    s2 = s1 + walk(9, 9, 1, 1, 5) + walk(5, 5, -1, -1, 4) + walk(8, 7, 1, -1, 4)
    s3 = s2 + walk(11, 11, 1, 0, 3) + walk(4, 4, 0, -1, 3) + walk(6, 8, -1, 1, 5) + walk(10, 5, 1, -1, 3)
    s4 = s3 + walk(3, 10, -1, 1, 4) + walk(12, 3, 1, -1, 3) + walk(7, 12, 0, 1, 3) + walk(2, 6, -1, 0, 2)
    chips = {2: [(0, 0), (1, 0), (0, 1)], 3: [(0, 0), (1, 0), (0, 1), (15, 15), (14, 15), (15, 14)],
             4: [(0, 0), (1, 0), (0, 1), (2, 0), (15, 15), (14, 15), (15, 14), (15, 0), (14, 0), (0, 15), (6, 15), (7, 15)]}
    frames = []
    for i, pts in enumerate([s1, s2, s3, s4], 1):
        img = Image.new("RGBA", (16, 16), CLEAR)
        for (x, y) in pts:  # Lichtkante unter dem Riss
            if (x + 1, y + 1) not in pts and x < 15 and y < 15:
                img.putpixel((x + 1, y + 1), (hl[0], hl[1], hl[2], 150))
        for p in pts:
            img.putpixel(p, K)
        for p in chips.get(i, []):
            img.putpixel(p, K)
        if i == 4:  # kleine Loecher
            for p in [(9, 9), (5, 5)]:
                img.putpixel(p, rgba("bg")); img.putpixel((p[0] + 1, p[1]), K)
        frames.append(img)
    return strip(frames)


# ---------------------------------------------------------------- "Zu hart"-Overlay 16x16
def make_lock():
    frames = []
    lock = from_grid([".kkk.", "k...k", "kkkkk", "kwwwk", "kwkwk", "kwwwk", "kkkkk"], {"k": "outline", "w": "deny_hi"})
    for a in (1.0, .65, .3):
        img = Image.new("RGBA", (16, 16), CLEAR)
        r, g, b, _ = rgba("deny")
        for i in range(16):
            for (x, y) in [(i, 0), (i, 15), (0, i), (15, i)]:
                img.putpixel((x, y), (r, g, b, int(255 * a)))
            for (x, y) in [(i, 1), (i, 14), (1, i), (14, i)]:
                if 0 < i < 15:
                    img.putpixel((x, y), (r, g, b, int(110 * a)))
        if a > .5:
            img.alpha_composite(lock, (5, 4))
        frames.append(img)
    return strip(frames), {"deny": {"frames": [0, 0, 1, 2], "fps": 10}}


# ---------------------------------------------------------------- Fackel 8x16
def make_torch():
    frames = []
    flames = [
        ["...y....", "..yYy...", "..yYY...", ".yYWYy..", ".yYWYy..", "..oYo...", "..ooo..."],
        ["....y...", "...yY...", "..yYYy..", "..yWWy..", ".yYWYy..", "..oYo...", "..ooo..."],
        ["........", "..y.....", "..yYy...", ".yYWYy..", ".yYWYy..", "..oYYo..", "..ooo..."],
        ["...y....", "...Yy...", "..yYYy..", "..YWWy..", ".yYWYy..", "..oYo...", "..ooo..."],
    ]
    for fl in flames:
        img = Image.new("RGBA", (8, 16), CLEAR)
        img.alpha_composite(from_grid(fl, {"y": "torch", "Y": "torch_hi", "W": "white", "o": "torch_lo"}), (0, 0))
        stick = from_grid(["..kkkk..", "..kmmk..", "...kwk..", "...kwk..", "...kwk..", "...kwk..",
                           "..kkwkk.", "..kwwwk.", "...kkk.."], {"k": "outline", "m": "metal", "w": "wood"})
        img.alpha_composite(stick, (0, 7))
        frames.append(img)
    return strip(frames), {"burn": {"frames": [0, 1, 2, 3, 1, 2], "fps": 9}}


# ---------------------------------------------------------------- Laserstrahl 16x8
def make_laser():
    frames = []
    for i in range(3):
        img = Image.new("RGBA", (16, 8), CLEAR)
        w = [3, 2, 3][i]
        for x in range(16):
            wob = (x + i) % 4 == 0
            for y in range(8):
                d = abs(y - 3.5)
                if d < 0.6 + (0.5 if wob else 0):
                    img.putpixel((x, y), rgba("white"))
                elif d < w - .5:
                    img.putpixel((x, y), rgba("teal_hi"))
                elif d < w + .5:
                    c = rgba("teal"); img.putpixel((x, y), (c[0], c[1], c[2], 160))
        frames.append(img)
    return strip(frames), {"beam": {"frames": [0, 1, 2], "fps": 20}}


# ---------------------------------------------------------------- Lichtstrahlen 48x48
def make_rays():
    frames = []
    for i in range(2):
        img = Image.new("RGBA", (48, 48), CLEAR)
        g = rgba("gold_hi")
        for y in range(48):
            for x in range(48):
                dx, dy = x - 23.5, y - 23.5
                d = math.hypot(dx, dy)
                if d > 23 or d < 3:
                    continue
                ang = math.atan2(dy, dx) + i * math.pi / 12
                if math.cos(ang * 6) > 0.55:
                    a = int(200 * (1 - d / 23))
                    img.putpixel((x, y), (g[0], g[1], g[2], a))
        frames.append(img)
    return strip(frames), {"spin": {"frames": [0, 1], "fps": 6}}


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


BALL_RAMP = {"grass": "dirt", "dirt": "dirt", "loam": "loam", "magma": "magma", "coin": "gold", "coal": "coal", "iron": "iron", "emerald": "moss", "laser": "teal", "giga": "stone", "treasure": "hard", "ultra": "obsidian", "hardstone": "hard", "obsidian": "obsidian", "stone": "stone", "copper": "clay", "crystal": "teal", "stardust": "violet",
             "core": "pink", "gold": "gold", "bomb": "dark", "shard": "pink"}


def make_balls(order):
    frames = []
    for name in order:
        hi, mid, lo, dk = RAMPS[BALL_RAMP.get(name.split("_")[0].rstrip("0123456789"), "stone")]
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
    "coin": (["..kkkk..", ".kyYYyk.", "kyYwwYyk", "kyYwYYyk", "kyYYYYyk", "kyyYYyyk", ".kyyyyk.", "..kkkk.."],
             {"k": "gold_dk", "y": "gold", "Y": "gold_hi", "w": "white"}),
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


def pack_body(frame, shine=None):
    W, H = 32, 44
    img = Image.new("RGBA", (W, H), CLEAR)
    K, hi, mid, lo = rgba("outline"), rgba("violet_hi"), rgba("violet"), rgba("violet_lo")
    top = 7 if frame == 2 else 5
    rect(img, 2, top, 29, 39, K)
    rect(img, 3, top + 1, 28, 38, mid)
    # Holo-Folie: diagonale Streifen
    for y in range(top + 1, 39):
        for x in range(3, 29):
            v = (x + y) % 7
            if v == 0:
                img.putpixel((x, y), rgba("pink"))
            elif v == 1:
                img.putpixel((x, y), rgba("violet_hi"))
            elif v == 4 and (x * 3 + y) % 5 == 0:
                img.putpixel((x, y), rgba("teal_hi"))
    rect(img, 3, top + 1, 3, 38, hi)
    rect(img, 27, top + 1, 28, 38, lo)
    # Banderole
    rect(img, 3, 28, 28, 32, rgba("outline"))
    rect(img, 3, 29, 28, 31, rgba("paper"))
    for x in range(5, 27, 3):
        img.putpixel((x, 30), rgba("teal"))
    # Stern mit Leuchtrand
    star = from_grid(STAR, {"k": "outline", "y": "gold"})
    img.alpha_composite(halo(star, "gold_hi", .9, 1), (10, 13))
    img.putpixel((15, 17), rgba("gold_hi")); img.putpixel((14, 18), rgba("gold_hi")); img.putpixel((16, 16), rgba("white"))
    # Glanzband
    if shine is not None:
        for y in range(top + 1, 39):
            for x in range(3, 29):
                d = (x - y * 0.6) - shine
                if 0 <= d < 3:
                    c = img.getpixel((x, y))
                    w = rgba("white")
                    img.putpixel((x, y), tuple(int(c[i] * .35 + w[i] * .65) for i in range(3)) + (255,))
    # Crimp unten
    rect(img, 2, 39, 29, 41, K)
    rect(img, 3, 39, 28, 40, rgba("metal"))
    for x in range(3, 29, 2):
        img.putpixel((x, 41), CLEAR)
        img.putpixel((x, 40), rgba("metal_lo"))
    if frame == 0:
        rect(img, 2, 2, 29, 5, K)
        rect(img, 3, 3, 28, 4, rgba("metal"))
        for x in range(3, 29, 2):
            img.putpixel((x, 2), CLEAR)
            img.putpixel((x, 3), rgba("metal_lo"))
    elif frame == 1:
        rect(img, 4, 0, 31, 3, K)
        rect(img, 5, 1, 30, 2, rgba("metal"))
        for x in range(5, 31, 2):
            img.putpixel((x, 0), CLEAR)
        for x in range(2, 30):
            if x % 3 == 0:
                img.putpixel((x, top), CLEAR)
            img.putpixel((x, top + 1), K if x % 3 else rgba("gold_hi"))
    else:
        for x in range(3, 29):
            img.putpixel((x, top), K)
        for (x, y) in [(15, 2), (16, 2), (15, 1), (10, 4), (21, 3), (22, 4), (16, 0), (6, 5), (26, 5), (12, 1), (19, 0)]:
            img.putpixel((x, y), rgba("gold_hi"))
        rect(img, 5, top + 1, 26, top + 1, rgba("white"))
    return img


def make_pack():
    frames = [pack_body(0), pack_body(0, -4), pack_body(0, 8), pack_body(0, 20), pack_body(1), pack_body(2)]
    anims = {"closed": {"frames": [0], "fps": 1}, "shine": {"frames": [0, 1, 2, 3, 0, 0, 0, 0], "fps": 12},
             "tear": {"frames": [4], "fps": 1}, "open": {"frames": [5], "fps": 1},
             "opening": {"frames": [0, 4, 5], "fps": 6}}
    return strip(frames), anims


def card_back():
    W, H = 40, 56
    img = Image.new("RGBA", (W, H), CLEAR)
    rect(img, 1, 0, W - 2, H - 1, rgba("outline")); rect(img, 0, 1, W - 1, H - 2, rgba("outline"))
    rect(img, 1, 1, W - 2, H - 2, rgba("violet_lo"))
    rect(img, 3, 3, W - 4, H - 4, rgba("violet_dk"))
    for y in range(4, H - 4):
        for x in range(4, W - 4):
            if (x + y) % 6 == 0 or (x - y) % 6 == 0:
                img.putpixel((x, y), rgba("obs_hi"))
    star = from_grid(STAR, {"k": "outline", "y": "gold"})
    img.alpha_composite(halo(star, "gold_hi", .8, 1), (14, 21))
    return img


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
    rect(img, 5, 7, W - 6, 32, rgba("night"))
    for y in range(7, 33):  # weicher Lichtschein im Bildfenster
        for x in range(5, W - 5):
            if (x - 19.5) ** 2 / 2 + (y - 19) ** 2 < 60 and (x + y) % 2 == 0:
                img.putpixel((x, y), rgba("paper"))
    rect(img, 5, 29, W - 6, 32, rgba("paper"))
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
               {"k": "outline", "h": "pearl"}),
    "gear": (["....k..k....", "...kmkkmk...", "..kmmmmmmk..", ".kmmmllmmmk.", "kmmmlkklmmmk",
              ".kmmlkklmmk.", ".kmmlkklmmk.", "kmmmllllmmmk", ".kmmmmmmmmk.", "..kmmmmmmk..",
              "...kmkkmk...", "....k..k...."],
             {"k": "outline", "m": "gold", "l": "gold_lo"}),
}


RELIC_GLOW = {"chest": "gold", "fossil": "pink_hi", "gear": "torch"}


def make_relics():
    frames, anims = [], {}
    for i, (name, (r, k)) in enumerate(RELICS.items()):
        icon = from_grid(r, k)
        frames += [halo(icon, RELIC_GLOW[name], .55, 2), halo(icon, RELIC_GLOW[name], 1.0, 2)]
        anims[name] = {"frames": [2 * i, 2 * i + 1], "fps": 3}
    return strip(frames), anims


# ---------------------------------------------------------------- Ultra-Punkt 10x10
ULTRA = ["....kk....", "...kwak...", "..kwaabk..", ".kwaaabbk.", "kwaaaabbbk",
         "kaaaabbbck", ".kabbbcck.", "..kbbcck..", "...kcck...", "....kk...."]


def make_ultra():
    frames = []
    shifts = [("pearl_hi", "pearl", "teal", "violet_lo"), ("white", "pearl_hi", "pearl", "violet"),
              ("pearl_hi", "teal_hi", "pearl", "violet_lo"), ("pearl", "pearl_hi", "teal_hi", "violet")]
    for w, a, b, c in shifts:
        gem = from_grid(ULTRA, {"k": "outline", "w": w, "a": a, "b": b, "c": c})
        frames.append(halo(gem, ["teal", "pink_hi", "violet_hi", "teal_hi"][len(frames)], .9, 2))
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


# ---------------------------------------------------------------- Dorf / Umgebung
def house(roof, two=False, shop=False):
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    wt = 6 if two else 14          # Wand oben
    rt = 0 if two else 4           # Dachspitze
    # Wand
    rect(img, 4, wt, 27, 31, K); rect(img, 5, wt + 1, 26, 31, rgba("wall"))
    for y in range(wt + 3, 31, 3):
        rect(img, 5, y, 26, y, rgba("wall_lo"))
    rect(img, 5, wt + 1, 5, 31, rgba("wall_hi"))
    # Dach (Stufen)
    rh, rm, rl = rgba(roof + "_hi"), rgba(roof), rgba(roof + "_lo")
    for i, y in enumerate(range(rt, wt + 1)):
        w = 3 + i * 2
        x0, x1 = 16 - w, 15 + w
        x0, x1 = max(1, x0), min(30, x1)
        rect(img, x0, y, x1, y, K)
        if x1 - x0 > 2:
            rect(img, x0 + 1, y, x1 - 1, y, rm if i % 2 else rh if i % 4 == 0 else rl)
    rect(img, 1, wt, 30, wt, K)
    # Kamin
    rect(img, 21, rt + 1, 24, rt + 6, K); rect(img, 22, rt + 2, 23, rt + 6, rgba("stone_lo"))
    # Fenster (leuchtend)
    def window(x, y):
        rect(img, x, y, x + 6, y + 6, K)
        rect(img, x + 1, y + 1, x + 5, y + 5, rgba("torch"))
        rect(img, x + 1, y + 1, x + 2, y + 2, rgba("torch_hi"))
        rect(img, x + 3, y + 1, x + 3, y + 5, rgba("wood")); rect(img, x + 1, y + 3, x + 5, y + 3, rgba("wood"))
    window(7, wt + 5 if not two else 18)
    if two:
        window(7, 9); window(18, 9)
    # Tuer
    rect(img, 17, 22, 23, 31, K); rect(img, 18, 23, 22, 31, rgba("wood"))
    rect(img, 20, 23, 20, 31, rgba("wood_lo")); img.putpixel((21, 27), rgba("gold"))
    if shop:  # Markise + Schild
        for x in range(3, 29):
            rect(img, x, 19, x, 20, rgba("roof2_hi") if (x // 2) % 2 else rgba("pearl"))
        rect(img, 3, 21, 28, 21, K)
        rect(img, 9, 15, 22, 18, K); rect(img, 10, 16, 21, 17, rgba("wood"))
        for x in range(11, 21, 2):
            img.putpixel((x, 16), rgba("gold_hi"))
    return img


def tree(kind):
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    rect(img, 15, 24, 16, 31, K); img.putpixel((15, 31), rgba("wood"))
    rect(img, 15, 24, 15, 30, rgba("wood"))
    if kind == "pine":
        for i, y in enumerate(range(4, 26)):
            w = 1 + (i % 7) + i // 4
            rect(img, 16 - w - 1, y, 15 + w + 1, y, K)
            rect(img, 16 - w, y, 15 + w, y, rgba("leaf") if (i % 7) > 1 else rgba("leaf_hi"))
            img.putpixel((15 + w, y), rgba("leaf_lo"))
        img.putpixel((15, 3), K); img.putpixel((16, 3), K)
    else:
        hi, mid, lo = ("blossom_hi", "blossom", "blossom_lo") if kind == "blossom" else ("leaf_hi", "leaf", "leaf_lo")
        rng = random.Random(seed_of("tree", kind))
        for y in range(4, 27):
            for x in range(3, 29):
                d = ((x - 15.5) / 12) ** 2 + ((y - 15) / 10.5) ** 2 + rng.random() * .08
                if d < 1:
                    img.putpixel((x, y), rgba(lo if d > .7 or x > 20 and y > 15 else mid if d > .3 else hi))
        # Umriss
        src = img.copy()
        for y in range(32):
            for x in range(32):
                if src.getpixel((x, y))[3] == 0 and any(0 <= x + dx < 32 and 0 <= y + dy < 32 and src.getpixel((x + dx, y + dy))[3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    img.putpixel((x, y), K)
        rect(img, 15, 26, 16, 31, K); rect(img, 15, 26, 15, 30, rgba("wood"))
        if kind == "blossom":
            for _ in range(10):
                img.putpixel((rng.randint(6, 25), rng.randint(6, 22)), rgba("white"))
    return img


def lamp(on):
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    rect(img, 15, 12, 16, 31, K); rect(img, 15, 13, 15, 30, rgba("metal_lo"))
    rect(img, 12, 30, 19, 31, K)
    rect(img, 12, 5, 19, 12, K)
    rect(img, 13, 6, 18, 11, rgba("torch_hi" if on else "torch"))
    rect(img, 13, 6, 14, 7, rgba("white" if on else "torch_hi"))
    rect(img, 11, 4, 20, 4, K); rect(img, 14, 3, 17, 3, K)
    return img


def small_props():
    K = rgba("outline")
    well = Image.new("RGBA", (32, 32), CLEAR)
    rect(well, 8, 20, 23, 31, K); rect(well, 9, 21, 22, 30, rgba("stone"))
    for y in range(22, 31, 3):
        rect(well, 9, y, 22, y, rgba("stone_lo"))
    rect(well, 8, 9, 9, 20, K); rect(well, 22, 9, 23, 20, K)
    for i in range(6):
        rect(well, 6 + i, 9 - i, 25 - i, 9 - i, K if i in (0, 5) else rgba("roof"))
    rect(well, 14, 12, 17, 16, K); rect(well, 15, 13, 16, 15, rgba("wood"))
    fence = Image.new("RGBA", (32, 32), CLEAR)
    for x in (1, 11, 21, 31):
        rect(fence, x - 1, 22, x, 31, K)
        fence.putpixel((x - 1, 23), rgba("wood"))
    rect(fence, 0, 24, 31, 25, K); rect(fence, 0, 28, 31, 29, K)
    for x in range(0, 32):
        fence.putpixel((x, 24), rgba("wood")); fence.putpixel((x, 28), rgba("wood"))
    sign = Image.new("RGBA", (32, 32), CLEAR)
    rect(sign, 15, 18, 16, 31, K); rect(sign, 15, 19, 15, 30, rgba("wood"))
    rect(sign, 7, 12, 24, 20, K); rect(sign, 8, 13, 23, 19, rgba("wood"))
    rect(sign, 10, 15, 21, 15, rgba("wood_lo")); rect(sign, 10, 17, 18, 17, rgba("wood_lo"))
    bench = Image.new("RGBA", (32, 32), CLEAR)
    rect(bench, 5, 24, 26, 26, K); rect(bench, 6, 25, 25, 25, rgba("wood"))
    rect(bench, 5, 20, 26, 22, K); rect(bench, 6, 21, 25, 21, rgba("wood"))
    for x in (7, 24):
        rect(bench, x, 26, x + 1, 31, K)
    smokes = []
    for i in range(3):
        sm = Image.new("RGBA", (32, 32), CLEAR)
        c = rgba("smoke")
        for (x, y, r) in [(16, 26 - i * 4, 3 + i), (18, 18 - i * 5, 2 + i), (15, 10 - i * 4, 1 + i)]:
            for yy in range(-r, r + 1):
                for xx in range(-r, r + 1):
                    if xx * xx + yy * yy <= r * r and 0 <= x + xx < 32 and 0 <= y + yy < 32:
                        sm.putpixel((x + xx, y + yy), (c[0] + 20, c[1] + 18, c[2] + 26, 170 - i * 40))
        smokes.append(sm)
    return well, fence, sign, bench, smokes


def tavern():
    img = house("roof2", two=True)
    K = rgba("outline")
    # Haengeschild mit Krug
    rect(img, 24, 14, 31, 14, K)
    rect(img, 25, 15, 31, 21, K); rect(img, 26, 16, 30, 20, rgba("wood"))
    mug = from_grid(["kkk.", "kgkk", "kgk.", "kkk."], {"k": "outline", "g": "gold"})
    img.alpha_composite(mug, (27, 16))
    # Fass vor der Tuer
    rect(img, 0, 25, 4, 31, K); rect(img, 1, 26, 3, 30, rgba("wood"))
    rect(img, 1, 28, 3, 28, rgba("metal_lo"))
    return img


def smithy():
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    # offene Werkstatt: Pfosten + Dach
    for i, y in enumerate(range(6, 14)):
        rect(img, 1 + i, y, 30 - i, y, K if i in (0, 7) else rgba("stone_lo" if i % 2 else "stone"))
    rect(img, 1, 13, 30, 13, K)
    rect(img, 3, 14, 4, 31, K); rect(img, 27, 14, 28, 31, K)
    rect(img, 5, 14, 26, 31, rgba("wall_lo"))
    # Esse mit Glut
    rect(img, 18, 18, 26, 31, K); rect(img, 19, 19, 25, 31, rgba("stone_lo"))
    rect(img, 20, 22, 24, 25, rgba("torch")); rect(img, 21, 23, 23, 24, rgba("torch_hi"))
    rect(img, 21, 1, 24, 6, K); rect(img, 22, 2, 23, 6, rgba("stone_lo"))
    # Amboss
    anvil = from_grid(["kkkkkkk", "kmmmmmk", ".kkmkk.", "..kmk..", ".kkkkk."], {"k": "outline", "m": "metal"})
    img.alpha_composite(anvil, (7, 25))
    img.putpixel((9, 24), rgba("spark")); img.putpixel((11, 22), rgba("torch_hi"))
    return img


def stall():
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    for x in range(2, 30):  # gestreifte Markise
        for y in range(10, 15):
            img.putpixel((x, y), rgba("blossom") if (x // 3) % 2 else rgba("pearl"))
        img.putpixel((x, 15 + (x % 3 == 0)), K)
    rect(img, 2, 9, 29, 9, K)
    rect(img, 3, 16, 4, 31, K); rect(img, 27, 16, 28, 31, K)
    rect(img, 4, 23, 27, 31, K); rect(img, 5, 24, 26, 30, rgba("wood"))
    rect(img, 5, 26, 26, 26, rgba("wood_lo"))
    for (x, c) in [(6, "clay"), (9, "moss"), (12, "gold"), (16, "clay"), (19, "pink"), (22, "moss")]:  # Obst/Waren
        rect(img, x, 21, x + 2, 22, rgba(c)); img.putpixel((x, 21), rgba("white"))
    return img


def campfire():
    frames = []
    flames = [["...y....", "..yYy...", ".yYWYy..", ".yYWWy..", "..oYo..."],
              ["....y...", "..yYy...", "..yWYy..", ".yYWWy..", "..oYo..."],
              ["..y.....", "..yYy.y.", ".yYWYy..", ".yYWYy..", "..oYYo.."],
              ["...y....", "...Yy...", ".yYWWy..", ".yYWYy..", "..oYo..."]]
    for fl in flames:
        img = Image.new("RGBA", (32, 32), CLEAR)
        img.alpha_composite(from_grid(fl, {"y": "torch", "Y": "torch_hi", "W": "white", "o": "torch_lo"}), (12, 21))
        logs = from_grid(["k.kkkkkk.k", "kwkwwwwkwk", ".kkkkkkkk."], {"k": "outline", "w": "wood"})
        img.alpha_composite(logs, (11, 26))
        for (x, c) in [(8, "stone_lo"), (10, "stone"), (21, "stone"), (23, "stone_lo")]:
            rect(img, x, 29, x + 1, 30, rgba(c)); img.putpixel((x, 31), rgba("outline")); img.putpixel((x + 1, 31), rgba("outline"))
        # Holzklotz zum Sitzen
        rect(img, 1, 27, 6, 31, rgba("outline")); rect(img, 2, 28, 5, 30, rgba("wood"))
        frames.append(img)
    return frames


def shaft():
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    # Schachtoeffnung
    rect(img, 8, 26, 23, 31, K); rect(img, 9, 27, 22, 31, rgba("bg"))
    rect(img, 8, 25, 23, 25, rgba("wood")); rect(img, 8, 24, 23, 24, K)
    # Foerderturm (A-Gestell), dicke Holzbeine
    for i in range(21):
        y = 24 - i
        for side in (0, 1):
            x = 5 + i // 3 if side == 0 else 24 - i // 3
            img.putpixel((x, y), K); img.putpixel((x + 3, y), K)
            img.putpixel((x + 1, y), rgba("wood")); img.putpixel((x + 2, y), rgba("wood_lo"))
    for yy in (14, 20):
        rect(img, 7, yy - 1, 24, yy + 1, K); rect(img, 8, yy, 23, yy, rgba("wood"))
    # Bretter-Rand um die Oeffnung
    rect(img, 6, 24, 25, 26, K); rect(img, 7, 25, 24, 25, rgba("wood"))
    for x in (9, 14, 19):
        img.putpixel((x, 25), rgba("wood_lo"))
    # Rad
    wheel = from_grid(["..kkkk..", ".k.mm.k.", "k.kmmk.k", "kmmkkmmk", "kmmkkmmk", "k.kmmk.k", ".k.mm.k.", "..kkkk.."],
                      {"k": "outline", "m": "metal"})
    img.alpha_composite(wheel, (12, 1))
    # Seil + Laterne
    rect(img, 15, 9, 15, 26, rgba("pale_lo"))
    rect(img, 2, 17, 5, 22, K); rect(img, 3, 18, 4, 19, rgba("torch_hi")); rect(img, 3, 20, 4, 21, rgba("torch"))
    rect(img, 3, 16, 4, 16, K)
    return img


def barrel_crate():
    K = rgba("outline")
    b = Image.new("RGBA", (32, 32), CLEAR)
    for (x0, h) in [(6, 10), (16, 12)]:
        rect(b, x0, 31 - h, x0 + 8, 31, K); rect(b, x0 + 1, 32 - h, x0 + 7, 31, rgba("wood"))
        rect(b, x0 + 1, 31 - h + 3, x0 + 7, 31 - h + 3, rgba("metal_lo")); rect(b, x0 + 1, 28, x0 + 7, 28, rgba("metal_lo"))
        rect(b, x0 + 2, 32 - h, x0 + 2, 30, rgba("toast_hi"))
    c = Image.new("RGBA", (32, 32), CLEAR)
    for (x0, y0, n) in [(4, 21, 10), (15, 19, 12), (9, 13, 8)]:
        rect(c, x0, y0, x0 + n, y0 + n if y0 + n < 32 else 31, K)
        rect(c, x0 + 1, y0 + 1, x0 + n - 1, min(30, y0 + n - 1), rgba("toast"))
        for i in range(1, n - 1):
            if y0 + i < 31:
                c.putpixel((x0 + i, y0 + i), rgba("toast_lo")); c.putpixel((x0 + n - i, y0 + i), rgba("toast_lo"))
    return b, c


def make_env():
    well, fence, sign, bench, smokes = small_props()
    barrels, crates = barrel_crate()
    items = [("house_a", [house("roof")]), ("house_b", [house("roof2", two=True)]), ("house_c", [house("roof", shop=True)]),
             ("tree", [tree("pine")]), ("tree_round", [tree("round")]), ("tree_blossom", [tree("blossom")]),
             ("lamp", [lamp(True), lamp(False)]), ("well", [well]), ("fence", [fence]), ("sign", [sign]),
             ("bench", [bench]), ("smoke", smokes), ("tavern", [tavern()]), ("smithy", [smithy()]),
             ("stall", [stall()]), ("campfire", campfire()), ("shaft", [shaft()]), ("barrel", [barrels]), ("crate", [crates])]
    frames, anims = [], {}
    for name, fs in items:
        anims[name] = {"frames": list(range(len(frames), len(frames) + len(fs))), "fps": {"lamp": 6, "smoke": 4, "campfire": 9}.get(name, 1)}
        frames += fs
    anims["lamp"]["frames"] = [anims["lamp"]["frames"][0]] * 7 + [anims["lamp"]["frames"][1]]
    return strip(frames), anims


def make_village():
    """Breiter, kachelbarer Hintergrund: Berge, Huegel, ferne Haeuser mit Lichtern. Unten buendig."""
    W, H = 320, 96
    frames = []
    for f in range(2):
        img = Image.new("RGBA", (W, H), CLEAR)
        rng = random.Random(7)
        # Berge
        for x in range(W):
            h = 46 + 14 * math.sin(x / W * 2 * math.pi * 2) + 8 * math.sin(x / W * 2 * math.pi * 5 + 1)
            top = int(H - h)
            for y in range(top, H):
                img.putpixel((x, y), rgba("mount"))
            if 46 + 14 * math.sin(x / W * 2 * math.pi * 2) > 52:
                for y in range(top, min(H, top + 3)):
                    img.putpixel((x, y), rgba("mount_hi"))
        # Huegel
        for x in range(W):
            h = 24 + 6 * math.sin(x / W * 2 * math.pi * 3 + 2) + 3 * math.sin(x / W * 2 * math.pi * 7)
            top = int(H - h)
            img.putpixel((x, top), rgba("hill_hi"))
            for y in range(top + 1, H):
                img.putpixel((x, y), rgba("hill"))
        # ferne Haeuschen mit Lichtern
        for hx in range(12, W - 12, 37):
            hx += rng.randint(-6, 6)
            base = int(H - (24 + 6 * math.sin(hx / W * 2 * math.pi * 3 + 2) + 3 * math.sin(hx / W * 2 * math.pi * 7))) + 2
            w, h = rng.randint(7, 11), rng.randint(5, 8)
            rect(img, hx, base - h, hx + w, base, rgba("outline"))
            for i in range(4):
                rect(img, hx + i, base - h - i, hx + w - i, base - h - i, rgba("outline"))
            lit = rng.random() < (.8 if f == 0 else .65)
            if lit:
                rect(img, hx + 2, base - h + 2, hx + 3, base - h + 3, rgba("torch"))
            if rng.random() < .5:
                img.putpixel((hx + w - 3, base - h + 2), rgba("torch_hi"))
        frames.append(img)
    return strip(frames), {"day": {"frames": [0, 0, 0, 1], "fps": 1}}


def named(names, fps=1):
    return {n: {"frames": [i], "fps": fps} for i, n in enumerate(names)}


def main():
    os.makedirs(OUT, exist_ok=True)
    ores_b = ["coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard"]
    blocks = ([l + v for l in LAYERS for v in ("", "1", "2")]
              + [o + d for o in ores_b for d in ("_poor", "", "_rich")]
              + ["core", "bomb", "laser", "coin", "treasure", "ultra"])
    ores = ["stone", "coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard", "coin", "relic", "ultra"]
    rarities = ["common", "rare", "epic", "legendary"]
    gigas = ["stone", "hardstone", "obsidian", "coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard"]

    crumb, crumb_anims = make_worker("crumb", "none")
    block_anims = named(blocks)
    for base in LAYERS:  # fps 0 = eine Variante zufaellig waehlen
        block_anims[base] = {"frames": [blocks.index(base), blocks.index(base + "1"), blocks.index(base + "2")], "fps": 0}
        del block_anims[base + "1"], block_anims[base + "2"]
    pack_img, pack_anims = make_pack()
    sheets = {
        "krumel": (crumb, 16, 16, crumb_anims),
        "block": (strip([block_variant(b) for b in blocks]), 16, 16, block_anims),
        "block_giga": (strip([giga(g) for g in gigas]), 32, 32, named(gigas)),
        "block_giga_crack": (make_cracks().resize((128 * 2, 32), Image.NEAREST), 32, 32, {"crack": {"frames": [0, 1, 2, 3], "fps": 1}}),
        "block_crack": (make_cracks(), 16, 16, {"crack": {"frames": [0, 1, 2, 3], "fps": 1}}),
        "ball": (make_balls(blocks), 8, 8, named([b for b in blocks])),
        "peg": (make_pegs(), 6, 6, named(["normal", "lit", "bonus", "bonus_lit"])),
        "relic": (make_relics()[0], 16, 16, make_relics()[1]),
        "ultra": (make_ultra()[0], 14, 14, make_ultra()[1]),
        "explosion": (make_boom()[0], 24, 24, make_boom()[1]),
        "laser_beam": (make_laser()[0], 16, 8, make_laser()[1]),
        "torch": (make_torch()[0], 8, 16, make_torch()[1]),
        "rays": (make_rays()[0], 48, 48, make_rays()[1]),
        "env": (make_env()[0], 32, 32, make_env()[1]),
        "block_lock": (make_lock()[0], 16, 16, make_lock()[1]),
        "village": (make_village()[0], 320, 96, make_village()[1]),
        "ore": (make_ores(ores), 8, 8, named(ores)),
        "pack": (pack_img, 32, 44, pack_anims),
        "card_frame": (make_cards(rarities), 40, 56, named(rarities)),
        "card_back": (card_back(), 40, 56, {"back": {"frames": [0], "fps": 1}}),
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
