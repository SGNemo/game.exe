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
    # neue Arbeiter-Teige
    "mole_hi": "#a596bd",
    "mole": "#76688f",
    "mole_lo": "#4d4266",
    "ember_hi": "#ffc48a",
    "ember": "#df8a54",
    "ember_lo": "#9a5338",
    "mint_hi": "#bff5dc",
    "mint": "#6fc7aa",
    "mint_lo": "#3d7f72",
    # Hintergrund-Berge
    "far": "#1f1836",
    "far_hi": "#352a5a",
    "snow": "#6f66a0",
    "near": "#191230",
    "near_hi": "#2e2452",
}

# Sheets, die das Spiel erst bei Bedarf lädt (z. B. Skins anderer Arten)
LAZY = set()
# Sheets in feinerer Auflösung: Bild ist RES-mal so groß, frameW/frameH bleiben die Größe im Spiel
RES = {}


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
    "mole": ("mole_hi", "mole", "mole_lo"),
    "ember": ("ember_hi", "ember", "ember_lo"),
    "mint": ("mint_hi", "mint", "mint_lo"),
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
    "shovel": (["......kk....", ".....kwmk...", ".....kmmk...", ".....kmlk...", "......kk....",
                "......dk....", "......dk....", "....kkkkk..."],
               {"k": "outline", "w": "metal_hi", "m": "metal", "l": "metal_lo", "d": "wood"}),
    "torch": (["......f.....", ".....fFf....", ".....fFf....", "......k.....", ".....kdk....",
               ".....kdk....", "....kkkkk..."],
              {"k": "outline", "f": "torch", "F": "torch_hi", "d": "wood"}),
    "sack": ([".....kk.....", "....kddk....", "...kkkkkk...", "..ksssssSk..", "..ksgsssSk..",
              "..kssssSSk..", "...kkkkkk..."],
             {"k": "outline", "d": "wood", "s": "pale_lo", "S": "toast_lo", "g": "teal_hi"}),
}
# Arbeiter-Arten: Teig + Hut. Faehigkeiten stehen in sprites.json (workers).
WORKERS = {
    "knabber": ("crumb", "none", "common", "Knabbert den Block unter sich an."),
    "bohrer": ("pale", "drill", "common", "Bohrt senkrecht: jeder Treffer geht auch in den Block darunter."),
    "saeger": ("sage", "saw", "rare", "Saegt waagerecht: trifft den Block unter sich und beide Nachbarn."),
    "sprenger": ("toast", "bomb", "rare", "Wirft alle paar Sekunden eine Bombe, die 3x3 Bloecke trifft."),
    "blitzer": ("dusk", "antenna", "epic", "Ruft Blitze auf zufaellige Bloecke irgendwo im Wuerfel."),
    "hammer": ("choco", "helmet", "legendary", "Seltener Riesenschlag: Block sofort kaputt, Nachbarn bekommen Risse."),
    "maulwurf": ("mole", "shovel", "common", "Graebt Erde und Stein besonders schnell."),
    "fackler": ("ember", "torch", "rare", "Stellt Fackeln in dunkle Gaenge; Licht macht Arbeiter in der Naehe schneller."),
    "sammler": ("mint", "sack", "epic", "Holt mehr aus Erzadern: Erzbloecke geben zusaetzliche Kugeln."),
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
    keep = set()
    for y, r in enumerate(rows):
        line = "".join(r)
        if ".." in line[3:9]:
            i = line.index("..", 3)
            r[i] = r[i + 1] = ("k" if mouth_open else "C")
            keep |= {(i, y), (i + 1, y)}
    rows = ["".join(r) for r in rows]
    img = from_grid(rows, {"k": "outline", "h": hi, "c": mid, "C": lo})
    return shade_body(img, body, keep)


def body_tones(body):
    """Fuenf Toene je Teig: Glanz, hell, mittel, Schatten, tiefer Schatten (Runde 30)."""
    hi, mid, lo = (rgba(n) for n in BODIES[body])
    mx = lambda a, b, t: tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)
    return mx(hi, rgba("white"), .45), hi, mid, lo, mx(lo, rgba("outline"), .38)


def tone_at(nx, ny):
    """Kugel-Licht von oben links: 0 Glanz .. 4 tiefer Schatten (nx, ny in -1..1).
    Ringe um den Lichtpunkt statt schraeger Kante, damit der Koerper rund wirkt."""
    d = ((nx + .36) ** 2 + (ny + .46) ** 2) ** .5
    if d < .2:
        return 0
    if d < .62:
        return 1
    if d < 1.08:
        return 2
    if d < 1.38:
        return 3
    return 4


def shade_body(img, body, keep=()):
    """Malt den Koerper neu mit fuenf Toenen und ein paar Krumen-Poren; Umriss/Augen/Mund bleiben."""
    W, H = img.size
    px = img.load()
    out_c = rgba("outline")
    pts = [(x, y) for y in range(H) for x in range(W) if px[x, y][3] and px[x, y] != out_c]
    if not pts:
        return img
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    rx, ry = (max(xs) - min(xs)) / 2 + .5, (max(ys) - min(ys)) / 2 + .5
    tones = body_tones(body)
    for (x, y) in pts:
        if (x, y) in keep:
            continue
        px[x, y] = tones[tone_at((x - cx) / rx, (y - cy) / ry)]
    # Krumen-Poren: zwei kleine Kuhlen (dunkel mit hellem Rand oben links)
    for (ax, ay) in ((.55, -.35), (-.55, .55)):
        x, y = round(cx + ax * rx), round(cy + ay * ry)
        if (x, y) in pts and (x, y) not in keep and (x - 1, y - 1) in pts:
            px[x, y] = tones[3]
    return img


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


def hold_torch(f):
    out = f.copy()
    for (x, y, c) in [(14, 6, "torch_hi"), (14, 7, "torch"), (13, 7, "torch"), (14, 8, "outline"), (14, 9, "wood"),
                      (14, 10, "wood"), (14, 11, "wood"), (15, 9, "outline"), (15, 10, "outline")]:
        out.putpixel((x, y), rgba(c))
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
        H(frame16(B(CRUMB, sleep=True), 0)),              # 17 verschnaufen (ausatmen)
        H(frame16(B(stretch, look=-1), -1)),               # 18 seitlich ausholen
        H(frame16(B(SQUASH, mouth_open=True, look=1))),    # 19 seitlicher Schlag
        H(frame16(B(stretch, sleep=True, mouth_open=True), -1)),  # 20 gaehnen
        hold_torch(H(frame16(B(look=1)))),                 # 21 haelt Fackel
        H(frame16(B(SQUASH, blink=True))),                 # 22 kurz ducken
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
        # Varianten: pro Kruemel und Aktion zufaellig waehlen
        "idle_2": {"frames": [0, 0, 20, 20, 20, 1, 0, 0], "fps": 4},          # gaehnen
        "idle_3": {"frames": [0, 22, 0, 2, 3, 4, 3, 2, 0, 0], "fps": 10},    # huepft auf der Stelle
        "walk_2": {"frames": [9, 4, 11, 4], "fps": 9},                       # huepfend
        "walk_3": {"frames": [9, 10, 11, 10, 9, 10, 11, 7], "fps": 13},      # eilig, schaut sich um
        "mine_2": {"frames": [18, 18, 19, 19, 0], "fps": 12},                # seitlicher Hieb
        "mine_3": {"frames": [6, 5, 0, 6, 5, 0], "fps": 16},                 # Doppelschlag
        "cheer_2": {"frames": [12, 4, 12, 4, 2, 0], "fps": 8},
        "cheer_3": {"frames": [7, 12, 8, 12, 2, 0], "fps": 8},
        "sleep_2": {"frames": [16, 17, 14, 14, 17, 16], "fps": 2},
        "tired_2": {"frames": [15, 1, 15, 22], "fps": 3},
        "place": {"frames": [0, 21, 21, 21, 2, 0], "fps": 6},               # stellt Fackel auf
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
VARS = ("", "1", "2", "3", "4", "5")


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
    elif layer == "magma" and v < 3:  # Glutadern
        x, y = 1, rng.randint(5, 10)
        while x < 15:
            img.putpixel((x, y), rgba("clay_lo") if rng.random() < .6 else rgba("clay"))
            if rng.random() < .25:
                img.putpixel((x, y - 1), rgba("gold"))
            x += 1; y = max(3, min(12, y + rng.choice((-1, 0, 1))))
    if v >= 3:
        layer_deco(img, layer, v, rng)
    return img


def layer_deco(img, layer, v, rng):
    """Zusatz-Deko fuer Varianten 3-5: Kiesel, Adern, Wurzeln, Knochen, Pilze, Kristallsplitter."""
    pools = {"grass": ["clover", "pebbles", "worm"], "dirt": ["pebbles", "worm", "root", "bone"],
             "loam": ["strata", "pebbles", "bone", "shell"], "stone": ["strata", "vein", "pebbles", "moss"],
             "hardstone": ["vein", "strata", "fleck", "rivet"], "obsidian": ["fleck", "vein", "glass"],
             "magma": ["ember", "glass", "vein"]}
    kind = pools[layer][v % len(pools[layer])]
    ramp = {"grass": "dirt", "hardstone": "hard"}.get(layer, layer)
    hi, mid, lo, dk = (rgba(n) for n in RAMPS[ramp])
    P = img.putpixel
    if kind == "pebbles":
        for _ in range(rng.randint(3, 5)):
            x, y = rng.randint(2, 12), rng.randint(4, 12)
            P((x, y), hi); P((x + 1, y), mid); P((x, y + 1), lo); P((x + 1, y + 1), dk)
    elif kind == "worm":
        x, y = rng.randint(3, 8), rng.randint(6, 11)
        for i in range(5):
            P((x + i, y + (i % 2)), rgba("pink_lo") if i else rgba("pink"))
    elif kind == "root":
        x, y = rng.randint(8, 12), 1
        while y < 11:
            P((x, y), rgba("wood_lo")); y += 1; x += rng.choice((0, 1, -1)); x = max(2, min(13, x))
            if rng.random() < .3:
                P((x + 1, y), rgba("wood_lo"))
    elif kind == "bone":
        x, y = rng.randint(3, 7), rng.randint(5, 10)
        for i in range(5):
            P((x + i, y), rgba("pearl_lo"))
        for (dx, dy) in [(-1, -1), (-1, 1), (5, -1), (5, 1)]:
            P((x + dx, y + dy), rgba("pearl_lo"))
    elif kind == "shell":
        x, y = rng.randint(4, 9), rng.randint(5, 9)
        for (dx, dy) in [(1, 0), (2, 0), (0, 1), (3, 1), (0, 2), (2, 2), (3, 2), (1, 3), (2, 3)]:
            P((x + dx, y + dy), rgba("pearl_lo"))
        P((x + 1, y + 1), lo)
    elif kind == "strata":
        y = rng.randint(4, 11)
        for x in range(1, 15):
            P((x, y), lo); P((x, y + 1), hi if x % 3 else mid)
            y = max(3, min(12, y + (1 if rng.random() < .15 else -1 if rng.random() < .15 else 0)))
    elif kind == "vein":
        x, y = 2, rng.randint(3, 12)
        while x < 14:
            P((x, y), rgba("stone_hi") if layer in ("stone", "hardstone") else rgba("violet_lo") if layer == "obsidian" else rgba("clay_lo"))
            x += 1; y = max(2, min(13, y + rng.choice((-1, 0, 0, 1))))
    elif kind == "moss":
        for x in range(rng.randint(6, 9), 14):
            for y in range(13, 13 - rng.randint(1, 3), -1):
                P((x, y), rgba("grass_lo"))
    elif kind == "fleck":
        for _ in range(rng.randint(4, 7)):
            P((rng.randint(2, 13), rng.randint(2, 13)), rgba("violet") if layer == "obsidian" else hi)
    elif kind == "rivet":
        y = rng.randint(5, 10)
        for x in range(2, 14):
            P((x, y), dk)
        P((rng.randint(3, 12), y - 1), hi)
    elif kind == "glass":
        x, y = rng.randint(4, 9), rng.randint(4, 9)
        for i in range(4):
            P((x + i, y + 3 - i), rgba("violet_hi") if i == 3 else rgba("violet_lo"))
            P((x + i, y + 4 - i), rgba("outline"))
    elif kind == "ember":
        for _ in range(rng.randint(3, 5)):
            x, y = rng.randint(2, 13), rng.randint(2, 13)
            P((x, y), rgba("gold")); P((x + 1, y), rgba("clay"))
    elif kind == "clover":
        for (x, y, c) in [(11, 5, "grass_hi"), (12, 4, "grass_hi"), (13, 5, "grass_hi"), (12, 6, "grass_lo")]:
            P((x, y), rgba(c))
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
    """Runde 42 (Wunsch der Person: schöner, nicht billig): Folien-Tüte mit Rundung (Licht links, Schatten rechts),
    Knitterfalten an den Siegelnähten, Medaillon hinter dem Stern, Banderole mit Schrift-Zeichen.
    Nur die Farben violet_hi/violet/violet_lo/pink/teal_hi für die Folie, damit die Varianten (Gold, Holo, Mond) sie umfärben."""
    W, H = 32, 44
    img = Image.new("RGBA", (W, H), CLEAR)
    K, hi, mid, lo = rgba("outline"), rgba("violet_hi"), rgba("violet"), rgba("violet_lo")
    pk, tw = rgba("pink"), rgba("teal_hi")
    top = 7 if frame == 2 else 5
    rect(img, 2, top, 29, 39, K)
    # Rundung der Tüte: Licht links, Schatten rechts, dazwischen ruhige Folie (wenig Raster, sonst wirkt es verrauscht)
    for y in range(top + 1, 39):
        for x in range(3, 29):
            c = mid
            if x == 3 or x >= 26: c = lo
            elif x in (5, 6): c = hi
            elif x == 25: c = lo if y % 2 else mid
            elif x == 7: c = hi if y % 3 == 0 else mid
            img.putpixel((x, y), c)
    # Holo-Folie: schräge Streifen wie früher, aber gestrichelt und im Schatten dunkler (Folie bleibt erkennbar)
    for y in range(top + 3, 37):
        for x in range(4, 28):
            v = (x + y) % 7
            if v == 0 and (y // 3) % 3 != 2:
                c = img.getpixel((x, y))
                img.putpixel((x, y), pk if c[:3] == mid[:3] else mid if c[:3] == lo[:3] else c)
            elif v == 1 and (y // 3) % 3 == 0 and img.getpixel((x, y))[:3] == mid[:3]:
                img.putpixel((x, y), hi)
    # Knitterfalten an beiden Nähten: Paare aus Licht und Schatten
    for x in range(4, 26):
        for y in (top + 1, top + 2, 37, 38):
            if x % 4 == 1: img.putpixel((x, y), hi)
            elif x % 4 == 2: img.putpixel((x, y), lo)
    for x in range(4, 26, 4):
        img.putpixel((x + 1, top + 3), hi); img.putpixel((x + 2, 36), lo)
    # Folien-Glitzer: wenige kleine Funkel-Kreuze und kurze schräge Striche
    for (x, y) in [(9, top + 6), (23, top + 9), (6, 25), (24, 24), (11, 35), (20, 34)]:
        img.putpixel((x, y), tw)
        for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if img.getpixel((x + dx, y + dy))[:3] != K[:3]:
                img.putpixel((x + dx, y + dy), hi)
    for (x, y) in [(20, top + 4), (26, 13), (8, 31), (16, 34), (4, 15)]:
        img.putpixel((x, y), pk); img.putpixel((x + 1, y - 1), pk)
    # Medaillon hinter dem Stern: dunkle Scheibe, schwarzer Ring, heller Rand oben links
    cx, cy = 15.5, 18.5
    for y in range(9, 29):
        for x in range(4, 28):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** .5
            if d < 8.2:
                img.putpixel((x, y), K)
            if d < 7.3:
                lit = (x - cx) + (y - cy) < -2
                img.putpixel((x, y), (pk if lit else lo) if d >= 6.4 else lo)
    star = from_grid(STAR, {"k": "outline", "y": "gold"})
    img.alpha_composite(star, (10, 13))
    # Stern mit Licht oben links (nur gold/gold_hi/white, damit die Gold-Variante ihn sauber umfärbt)
    for (x, y) in [(15, 14), (15, 15), (14, 16), (15, 16), (12, 17), (13, 17), (14, 17), (13, 18)]:
        img.putpixel((x, y), rgba("gold_hi"))
    img.putpixel((15, 15), rgba("white"))
    # Banderole: Papier mit Kante, kleine Schrift-Zeichen und Pünktchen
    rect(img, 3, 28, 28, 32, K)
    rect(img, 3, 29, 28, 31, rgba("paper"))
    rect(img, 3, 29, 28, 29, rgba("obs_hi"))
    for x in range(5, 27):
        g = (x * 5) % 7
        if x % 4 != 0 and g < 4:
            img.putpixel((x, 30), tw if g == 0 else rgba("metal_hi") if g < 3 else rgba("metal"))
    img.putpixel((3, 30), pk); img.putpixel((28, 30), pk)
    # Glanzband
    if shine is not None:
        for y in range(top + 1, 39):
            for x in range(3, 29):
                d = (x - y * 0.6) - shine
                if 0 <= d < 3:
                    c = img.getpixel((x, y))
                    w = rgba("white")
                    k = .65 if 0.5 <= d < 2.5 else .35
                    img.putpixel((x, y), tuple(int(c[i] * (1 - k) + w[i] * k) for i in range(3)) + (255,))
    # Siegelnaht unten: Metall mit Riefen, Licht oben
    rect(img, 2, 39, 29, 41, K)
    rect(img, 3, 39, 28, 40, rgba("metal"))
    for x in range(3, 29):
        img.putpixel((x, 39), rgba("metal_hi") if x % 2 else rgba("metal"))
    for x in range(3, 29, 2):
        img.putpixel((x, 41), CLEAR)
        img.putpixel((x, 40), rgba("metal_lo"))
    if frame == 0:
        rect(img, 2, 2, 29, 5, K)
        rect(img, 3, 3, 28, 4, rgba("metal"))
        for x in range(3, 29, 2):
            img.putpixel((x, 2), CLEAR)
            img.putpixel((x, 3), rgba("metal_hi"))
            img.putpixel((x + 1, 4), rgba("metal_lo"))
    elif frame == 1:
        rect(img, 4, 0, 31, 3, K)
        rect(img, 5, 1, 30, 2, rgba("metal"))
        for x in range(5, 31, 2):
            img.putpixel((x, 0), CLEAR)
            img.putpixel((x, 1), rgba("metal_hi"))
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
    """Runde 42: Kartenrücken mit Tiefe: abgesetzter Rand mit Licht/Schatten, Rauten-Gitter mit Knoten,
    das zum Rand hin dunkler wird, Medaillon mit goldenem Ring hinter dem Stern, kleine Eck-Zierden."""
    import math
    W, H = 40, 56
    img = Image.new("RGBA", (W, H), CLEAR)
    K = rgba("outline")
    rect(img, 1, 0, W - 2, H - 1, K); rect(img, 0, 1, W - 1, H - 2, K)
    rect(img, 1, 1, W - 2, H - 2, rgba("violet_lo"))
    rect(img, 1, 1, W - 2, 1, rgba("violet")); rect(img, 1, 1, 1, H - 2, rgba("violet"))
    rect(img, 2, H - 2, W - 2, H - 2, rgba("violet_dk")); rect(img, W - 2, 2, W - 2, H - 2, rgba("violet_dk"))
    rect(img, 3, 3, W - 4, H - 4, rgba("violet_dk"))
    rect(img, 3, 3, W - 4, 3, K); rect(img, 3, 3, 3, H - 4, K)
    cx, cy = (W - 1) / 2, (H - 1) / 2
    for y in range(4, H - 4):
        for x in range(4, W - 4):
            edge = min(x - 4, W - 5 - x, y - 4, H - 5 - y)
            on = (x + y) % 6 == 0 or (x - y) % 6 == 0
            node = (x + y) % 6 == 0 and (x - y) % 6 == 0
            if node and edge > 1:
                img.putpixel((x, y), rgba("violet"))
            elif on and (edge > 2 or (x + y) % 2 == 0):
                img.putpixel((x, y), rgba("obs_hi"))
    # Medaillon: schwarzer Ring, goldener Rand mit Licht oben links, dunkle Mitte
    for y in range(H):
        for x in range(W):
            d = math.hypot(x - cx, y - cy)
            if d < 10.5:
                img.putpixel((x, y), K)
            if d < 9.5:
                lit = (x - cx) + (y - cy) < -1
                img.putpixel((x, y), (rgba("gold") if lit else rgba("gold_lo")) if d >= 8.5 else rgba("night"))
            if d < 8.5 and d >= 7.5:
                img.putpixel((x, y), K)
    for k in range(12):
        a = k * math.pi / 6
        for r in (3.5, 4.5, 5.5, 6.5):
            x, y = int(round(cx + math.cos(a) * r)), int(round(cy + math.sin(a) * r))
            if (int(r) + k) % 2 == 0:
                img.putpixel((x, y), rgba("violet_dk"))
    star = from_grid(STAR, {"k": "outline", "y": "gold"})
    img.alpha_composite(halo(star, "gold_hi", .8, 1), (14, 21))
    for (x, y) in [(19, 23), (19, 24), (18, 25), (19, 25), (17, 26), (18, 26)]:
        img.putpixel((x, y), rgba("gold_hi"))
    img.putpixel((19, 24), rgba("white"))
    # Eck-Zierden
    for (x, y, dx, dy) in ((5, 5, 1, 1), (W - 6, 5, -1, 1), (5, H - 6, 1, -1), (W - 6, H - 6, -1, -1)):
        img.putpixel((x, y), rgba("gold")); img.putpixel((x + dx, y), rgba("gold_lo")); img.putpixel((x, y + dy), rgba("gold_lo"))
        img.putpixel((x + 2 * dx, y), rgba("violet")); img.putpixel((x, y + 2 * dy), rgba("violet"))
    return img


# ---------------------------------------------------------------- Kartenrahmen 40x56
RARITY = {
    "common": ("metal_hi", "metal", "metal_lo"),
    "rare": ("sky_hi", "sky", "sky_lo"),
    "epic": ("violet_hi", "violet", "violet_lo"),
    "legendary": ("gold_hi", "gold", "gold_lo"),
    "mythic": ("pink_hi", "pink", "pink_lo"),  # Runde 33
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
    # Runde 31 (zweite Liste): Rahmen mit Profil, Eck-Beschlägen und Nieten statt glatter Fläche
    for y in range(4, H - 4):
        if y % 6 != 0:
            img.putpixel((2, y), lo); img.putpixel((W - 3, y), lo)
    for (cx, cy, dx, dy) in ((1, 1, 1, 1), (W - 2, 1, -1, 1), (1, H - 2, 1, -1), (W - 2, H - 2, -1, -1)):
        for k in range(4):
            img.putpixel((cx + dx * k, cy + dy * 2), lo); img.putpixel((cx + dx * 2, cy + dy * k), lo)
        img.putpixel((cx + dx, cy + dy), hi)
    for (x, y) in ((2, 34), (W - 3, 34), (W // 2 - 1, H - 3), (W // 2, H - 3)):
        img.putpixel((x, y), K); img.putpixel((x, y - 1), hi)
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
    # Runde 42 (Wunsch der Person: schöner, nicht billig): Rahmen mit Tiefe statt flacher Leiste.
    # Über den Fenstern liegt Schatten (lo), darunter fängt die Kante Licht (hi),
    # das Textfeld bekommt eine weiche Innenkante oben/links.
    for (x0, y0, x1, y1) in ((4, 6, W - 5, 33), (4, 36, W - 5, H - 5)):
        for x in range(x0, x1 + 1):
            if img.getpixel((x, y0 - 1))[:3] == mid[:3]: img.putpixel((x, y0 - 1), lo)
            if img.getpixel((x, y1 + 1))[:3] == mid[:3]: img.putpixel((x, y1 + 1), hi)
        for y in range(y0, y1 + 1):
            if img.getpixel((x0 - 1, y))[:3] == mid[:3] and y % 6: img.putpixel((x0 - 1, y), lo if y % 2 else mid)
            if img.getpixel((x1 + 1, y))[:3] == mid[:3]: img.putpixel((x1 + 1, y), hi if y % 3 == 0 else mid)
    for x in range(5, W - 5):
        img.putpixel((x, 37), rgba("paper_lo"))
    for y in range(37, H - 6):
        img.putpixel((5, y), rgba("paper_lo"))
    for x in range(6, W - 6):
        img.putpixel((x, 38), rgba("paper"))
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
    # Runde 31 (zweite Liste): Ammonit mit Spirale statt runder Scheibe
    "fossil": (["............", "...kkkkkk...", "..kssshhhk..", ".kshkkkkhhk.", ".kskhhhhkhdk",
                "kshkhkkhkhdk", "kshkhkhhkhdk", "khhkhhhkhhdk", ".khkkkkkhddk", ".khhhhhhddk.",
                "..kkdddddk..", "....kkkkk..."],
               {"k": "outline", "h": "pearl", "s": "pearl_hi", "d": "pearl_lo"}),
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
def house(roof, two=False, shop=False, lit=True):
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
        rect(img, x + 1, y + 1, x + 5, y + 5, rgba("torch" if lit else "night"))
        rect(img, x + 1, y + 1, x + 2, y + 2, rgba("torch_hi" if lit else "wall_lo"))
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
             ("stall", [stall()]), ("campfire", campfire()), ("shaft", [shaft()]), ("barrel", [barrels]), ("crate", [crates]),
             ("house_a_dark", [house("roof", lit=False)]), ("house_b_dark", [house("roof2", two=True, lit=False)]),
             ("house_c_dark", [house("roof", shop=True, lit=False)]), ("plot", [plot()])]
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


def plot():
    """Leeres Baufeld: Erdflaeche, Pflocke mit Schnur, Schild mit Hammer."""
    img = Image.new("RGBA", (32, 32), CLEAR)
    K = rgba("outline")
    rect(img, 2, 29, 29, 31, K); rect(img, 3, 30, 28, 31, rgba("dirt_lo"))
    for x in range(4, 28, 3):
        img.putpixel((x, 30), rgba("dirt"))
    for x in (3, 28):
        rect(img, x - 1, 22, x, 29, K); img.putpixel((x - 1, 23), rgba("wood"))
    for x in range(4, 28):
        img.putpixel((x, 23 + (1 if 8 < x < 22 else 0)), rgba("pearl_lo"))
    rect(img, 15, 18, 16, 29, K); rect(img, 15, 19, 15, 28, rgba("wood"))
    rect(img, 9, 11, 22, 19, K); rect(img, 10, 12, 21, 18, rgba("wood"))
    # Hammer-Symbol
    rect(img, 13, 13, 18, 14, rgba("metal")); rect(img, 15, 15, 16, 17, rgba("wood_lo"))
    img.putpixel((13, 13), rgba("metal_hi"))
    return img


def wrap_noise(W, step, lo, hi, seed):
    rng = random.Random(seed)
    pts = [rng.uniform(lo, hi) for _ in range(W // step)]
    out = []
    for x in range(W):
        i, f = divmod(x, step)
        a, b = pts[i % len(pts)], pts[(i + 1) % len(pts)]
        out.append(a + (b - a) * (f / step))
    return out


def make_mountains():
    """Zwei kachelbare Parallax-Ebenen (480x128, unten buendig): far = Gipfel mit Schnee, near = Waldhuegel."""
    W, H = 480, 128
    far = Image.new("RGBA", (W, H), CLEAR)
    peaks = wrap_noise(W, 30, 40, 108, 3)
    base = [36 + 10 * math.sin(x / W * 2 * math.pi * 2) for x in range(W)]
    fine = wrap_noise(W, 6, -3, 3, 5)
    smooth = [max(bb, p) for bb, p in zip(base, peaks)]
    hts = [sm + f for sm, f in zip(smooth, fine)]
    for x in range(W):
        top = int(H - hts[x])
        lit = smooth[(x + 2) % W] - smooth[x - 2] > 0.5     # Hang zur Mondseite
        for y in range(top, H):
            d = y - top
            c = "far"
            if hts[x] > 80 and d < (hts[x] - 76) * .4 + 2:
                c = "snow" if lit else "far_hi"
            elif lit and (d < 18 or (d < 30 and (x + y) % 2 == 0)):
                c = "far_hi"
            far.putpixel((x, y), rgba(c))
    near = Image.new("RGBA", (W, H), CLEAR)
    hill = [30 + 8 * math.sin(x / W * 2 * math.pi * 3 + 1) + 5 * math.sin(x / W * 2 * math.pi * 7) for x in range(W)]
    for x in range(W):
        top = int(H - hill[x])
        near.putpixel((x, top), rgba("near_hi"))
        for y in range(top + 1, H):
            near.putpixel((x, y), rgba("near"))
    rng = random.Random(9)
    for tx in range(0, W, 7):
        tx += rng.randint(-2, 2)
        if rng.random() < .35:
            continue
        h = rng.randint(9, 18)
        gy = int(H - hill[tx % W]) + 3
        for i in range(h):
            hw = (i % 5 + i // 2) // 2 if i > 1 else 0
            for xx in range(-hw, hw + 1):
                near.putpixel(((tx + xx) % W, gy - h + i), rgba("near_hi") if xx == -hw and i % 5 == 0 else rgba("near"))
        near.putpixel((tx % W, gy - h - 1), rgba("near_hi"))
    for wx in range(23, W, 61):  # ein paar warme Fenster im Wald
        gy = int(H - hill[wx]) + 4
        near.putpixel((wx, gy), rgba("torch")); near.putpixel((wx + 2, gy), rgba("torch_lo"))
    return strip([far, near]), {"far": {"frames": [0], "fps": 1}, "near": {"frames": [1], "fps": 1}}


CAVE_LAYERS = ["dirt", "loam", "stone", "hardstone", "obsidian", "magma"]


def cave_wall(layer, v):
    """Rueckwand in ausgegrabenen Stellen: dunkel, ohne Kante, kachelbar."""
    ramp = {"hardstone": "hard"}.get(layer, layer)
    hi, mid, lo, dk = (rgba(n) for n in RAMPS[ramp])
    mix = lambda c, t: tuple(int(c[i] * (1 - t) + rgba("outline")[i] * t) for i in range(3)) + (255,)
    base, spot, light = mix(lo, .45), mix(dk, .3), mix(mid, .45)
    rng = random.Random(seed_of("cave", layer, v))
    img = Image.new("RGBA", (16, 16), base)
    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < .16:
                img.putpixel((x, y), spot)
            elif r < .2:
                img.putpixel((x, y), light)
    # Schichtlinien / Brocken
    if v == 1:
        y = rng.randint(4, 11)
        for x in range(16):
            img.putpixel((x, y), spot); img.putpixel((x, y + 1), light if x % 4 else base)
    if v == 2:
        for _ in range(3):
            x, y = rng.randint(1, 12), rng.randint(1, 12)
            rect(img, x, y, x + 2, y + 1, light); rect(img, x, y + 2, x + 2, y + 2, spot)
    if layer == "magma" and v != 1:
        for _ in range(2):
            img.putpixel((rng.randint(1, 14), rng.randint(1, 14)), mix(rgba("clay"), .35))
    return img


def make_cave_wall():
    frames, anims = [], {}
    for layer in CAVE_LAYERS:
        anims[layer] = {"frames": list(range(len(frames), len(frames) + 3)), "fps": 0}
        frames += [cave_wall(layer, v) for v in range(3)]
    return strip(frames), anims


def make_cave_deco():
    K = rgba("outline")
    names = ["roots", "mushroom", "crystal_small", "bones", "cobweb", "puddle", "beam", "pickaxe"]
    fr = {n: Image.new("RGBA", (16, 16), CLEAR) for n in names}
    P = lambda n, x, y, c: fr[n].putpixel((x, y), rgba(c))
    for (x0, ln) in [(3, 7), (7, 11), (11, 5)]:  # Wurzeln von oben
        x = x0
        for y in range(ln):
            P("roots", x, y, "wood_lo")
            if y and y % 3 == 0:
                x += 1 if x0 < 8 else -1
        P("roots", x, ln, "wood")
    for (x, h, c) in [(4, 4, "teal"), (8, 6, "teal_hi"), (11, 3, "teal")]:  # leuchtende Pilze
        rect(fr["mushroom"], x, 15 - h, x, 15, rgba("pale_lo"))
        rect(fr["mushroom"], x - 1, 15 - h - 1, x + 1, 15 - h - 1, rgba(c))
        P("mushroom", x, 15 - h - 2, c)
    for (x, h) in [(6, 6), (9, 8), (11, 4)]:  # Kristall-Cluster
        for y in range(16 - h, 16):
            P("crystal_small", x, y, "violet"); P("crystal_small", x + 1, y, "violet_lo")
        P("crystal_small", x, 16 - h, "violet_hi"); P("crystal_small", x, 15 - h, K and "white")
    for i in range(6):  # Knochen + Schaedelchen
        P("bones", 3 + i, 14, "pearl_lo")
    for (x, y) in [(2, 13), (2, 15), (9, 13), (9, 15)]:
        P("bones", x, y, "pearl_lo")
    rect(fr["bones"], 10, 11, 13, 14, rgba("pearl_lo")); P("bones", 11, 12, "outline"); P("bones", 13, 12, "outline")
    for i in range(9):  # Spinnweben oben links
        P("cobweb", i, 0, "pearl_lo"); P("cobweb", 0, i, "pearl_lo")
        if i < 7:
            P("cobweb", i, i, "smoke")
    for (x, y) in [(5, 2), (4, 3), (3, 4), (2, 5), (8, 3), (7, 5), (5, 7), (3, 8)]:
        P("cobweb", x, y, "smoke")
    rect(fr["puddle"], 3, 14, 12, 15, rgba("teal_dk")); rect(fr["puddle"], 5, 14, 9, 14, rgba("teal_lo"))
    P("puddle", 6, 14, "teal_hi")
    for x in (1, 14):  # Grubenholz-Stuetze
        rect(fr["beam"], x - 1, 2, x + 1, 15, K); rect(fr["beam"], x, 3, x, 15, rgba("wood"))
    rect(fr["beam"], 0, 0, 15, 2, K); rect(fr["beam"], 1, 1, 14, 1, rgba("wood"))
    for i in range(8):  # Spitzhacke an der Wand
        P("pickaxe", 4 + i, 13 - i, "wood")
    for (x, y) in [(8, 4), (9, 4), (10, 5), (11, 6), (12, 7), (13, 9), (7, 5), (6, 6), (5, 8)]:
        P("pickaxe", x, y, "metal")
    return strip([fr[n] for n in names]), named(names)


def make_shaft_wall():
    """Schacht unter dem Dorf: Holzrueckwand (3 Varianten), Leiter, Pfosten, Querbalken; dazu unabbaubarer Fels."""
    K = rgba("outline")
    frames = []
    for v in range(3):
        img = Image.new("RGBA", (16, 16), rgba("wall_lo"))
        rng = random.Random(seed_of("shaft", v))
        for y in (0, 5, 10, 15):
            rect(img, 0, y, 15, y, rgba("night"))
        for y in range(16):
            if y % 5:
                img.putpixel((rng.randint(0, 15), y), rgba("wood_lo"))
        if v == 1:
            img.putpixel((4, 2), rgba("metal")); img.putpixel((11, 7), rgba("metal"))
        if v == 2:
            rect(img, 9, 11, 12, 13, rgba("wood_lo"))
        frames.append(img)
    lad = frames[0].copy()
    for x in (3, 12):
        rect(lad, x, 0, x, 15, rgba("wood")); rect(lad, x + 1, 0, x + 1, 15, rgba("wood_lo"))
    for y in (2, 7, 12):
        rect(lad, 4, y, 11, y, rgba("wood")); rect(lad, 4, y + 1, 11, y + 1, rgba("wood_lo"))
    frames.append(lad)
    post = frames[0].copy()
    rect(post, 5, 0, 10, 15, K); rect(post, 6, 0, 9, 15, rgba("wood")); rect(post, 8, 0, 9, 15, rgba("wood_lo"))
    post.putpixel((7, 4), rgba("metal")); post.putpixel((7, 11), rgba("metal"))
    frames.append(post)
    beam = frames[0].copy()
    rect(beam, 0, 5, 15, 10, K); rect(beam, 0, 6, 15, 9, rgba("wood")); rect(beam, 0, 8, 15, 9, rgba("wood_lo"))
    frames.append(beam)
    for v in range(2):  # Fels unterm Dorf: nicht abbaubar (Eisenbaender)
        img = block("hard", 40 + v)
        for y in (4, 11) if v == 0 else (7,):
            rect(img, 0, y, 15, y, rgba("metal_lo")); img.putpixel((3, y), rgba("metal_hi")); img.putpixel((12, y), rgba("metal_hi"))
        frames.append(img)
    anims = {"wood": {"frames": [0, 1, 2], "fps": 0}, "ladder": {"frames": [3], "fps": 1},
             "post": {"frames": [4], "fps": 1}, "beam": {"frames": [5], "fps": 1}, "bedrock": {"frames": [6, 7], "fps": 0}}
    return strip(frames), anims


def make_zzz():
    frames = []
    for i in range(4):
        img = Image.new("RGBA", (12, 12), CLEAR)
        for j, (x, y) in enumerate([(1, 9), (4, 5), (7, 1)]):
            if j > i:
                break
            yy = y - (i - j)
            if yy < 0:
                continue
            for (dx, dy) in [(0, 0), (1, 0), (2, 0), (1, 1), (0, 2), (1, 2), (2, 2)]:
                if 0 <= yy + dy < 12:
                    img.putpixel((x + dx, yy + dy), rgba("pearl") if j < 2 else rgba("white"))
        frames.append(img)
    return strip(frames), {"float": {"frames": [0, 1, 2, 3, 3], "fps": 3}}


def named(names, fps=1):
    return {n: {"frames": [i], "fps": fps} for i, n in enumerate(names)}


def main():
    os.makedirs(OUT, exist_ok=True)
    import sprites_round1  # Iterationsrunde 1: neue Arbeiter, Plinko, Dorf, Packs, Deko
    import sprites_round2  # Iterationsrunde 2: Arbeiter-Formen, Klettern, Haeuser, Biome, UI, Effekte
    import sprites_round3  # Iterationsrunde 3: Fuesse, Holz/Bauen, Monster, Friedhof, XP, Powerups, Zonen
    import sprites_round4  # Grafik-Review Teil 2: mehr Hoehlen-Arten, Parallaxe-Ebene, kleine Animationen
    import sprites_round5  # Grafik-Review Teil 2: Plinko-Rahmen, Trichter, Kugeln der Zonen-Erze
    import sprites_round6  # Grafik-Review Teil 2: Himmel (Mond, Sonne, Wolken), schmale Leiter und Bruecke
    import sprites_round7  # Runde 5: Seil-Klettern, Block-Varianten, Tiergarten, Expedition, Gem-Skins, Block-Arten
    import sprites_round8  # Runde 6: Skins für alle Arten, Höhlen-Wunder, Expedition 2, Bosse, Tiergarten 2, Dorfleben
    import sprites_round9  # Runde 7: Shiny/Fusion, Album/Vitrine, Rubbellose, Doppelt-oder-nichts, Vorschau-Icons, Varianten, Schatzgrotte
    import sprites_round10  # Runde 8: Herausforderungen, Tagesaufgaben, Wetter, Ketten, Rückblick, Ruhmeshalle, Automatik, Korallengrotte
    import sprites_round11  # Runde 9: Ruhmeshalle-Ausbau, gemütliche Welt, Wurzelstube, Tiefbrett, Endgame, Kern-Zonen
    import sprites_round12  # Kuriositäten (Easter Eggs)
    import sprites_oberwelt  # Runde 10: Oberwelt-Biome (Dorf zieht nach Kernbruch um) und Oberwelt-Stufen
    import sprites_round15  # Runde 11: Tiefen-Krümel (Kristall, Glut, Lanze, Stern, Schatten), läuft direkt nach Runde 2
    import sprites_leben  # Runde 15: Pilz-, Imker-, Spiegel-Krümel, läuft direkt nach Runde 11 (add_workers3)
    import sprites_flausch  # Flausch-Krümel (flauschiger Schnee-Krümel), läuft direkt nach sprites_leben
    import sprites_mythisch  # Runde 33: Mythische Krümel (Mond, Phönix, Uhrwerk), läuft direkt nach sprites_flausch
    import sprites_kruemel37  # Runde 37: Igel, Wolke, Laterne, Golem, läuft direkt nach sprites_mythisch
    import sprites_helden  # Runde 38: Helden-Krümel, läuft direkt nach sprites_kruemel37
    import sprites_spielstube  # Runde 25: Spielstube in der Brett-Halle
    import sprites_round13  # Runde 10: Kern-Gestein, Endgame-Höhlen, Uhrwerkhalle, Tiere je Biom, Burg/Sternwarte/Zeppelin
    import sprites_round14  # Runde 11 Polish: detailreichere Dorf-Gebäude (env_detail)
    import sprites_dorf2  # Runde 11 Polish: Dorfbäume, Friedhof, Tiergarten, Anlaufstellen
    import sprites_berge  # Runde 11 Polish: ferne Bergkette (Tal, Schneeberge) ohne Spalten-Schatten
    import sprites_grand  # Runde 12: große Funktionsgebäude (env_grand 64x56)
    import sprites_round16  # Runde 11 Grafik: Nagel-Arten, Plinko-Spaß, Regenbogen-Pack
    import sprites_tiergarten3  # Runde 15: neue Tiere, Bernstein/Tierbau, Wünsche, Gehege-Deko
    import sprites_round17  # Monster und Tiere der Kern-Schichten, Schlaf-Bilder
    import sprites_monster2  # Runde 13 Grafik: alle Monster neu (Angriff), eigene Boss-Bilder
    import sprites_wunder  # Runde 12 Grafik: alle 13 Wunder neu + goldene Fassung (ersetzt Sheet wonder)
    import sprites_portal  # Runde 13: Krümel-Portale für große Felder
    import sprites_denkmal  # Runde 14: Denkmäler (Endgame-Ziele)
    import sprites_fels  # Runde 12 Grafik: Gestein und Erze je Zone neu, Erz passend zum Fels (ore_rock)
    import sprites_lager  # Runde 13: Basislager-Ausbau (Sheet camp)
    import sprites_round18  # Flatter-Flügel statt Höhlen-Seile, mehr Ruhe-Animationen (Krümel, Helden, Tiere)
    import sprites_musikbox  # Runde 13: Musik-Box im Dorf (Jukebox)
    import sprites_idle2  # Runde 13 Grafik: gähnen/kratzen/schütteln/summen (Krümel), Dorfbewohner-Ruhe-Animationen
    import sprites_kruemel_gesicht  # Runde 12: Krümel-Gesichter mit Gefühlen, Laufzyklus, Spitzhacke
    import sprites_nagelbrett  # Runde 13: Nagelbrett aus Holz und Messing, Zahnräder, Lämpchen
    import sprites_biomdeko  # Runde 13: mehr Bodendeko je Oberwelt-Biom
    import sprites_gluecksrad  # Runde 15: Glücksrad im Dorf
    import sprites_werkzeug  # Runde 16: Werkzeug-Stufen
    import sprites_spezialnaegel  # Runde 16: Ketten- und Dreh-Nägel
    import sprites_tiere_gross  # Runde 25: Tiere groß und rund (tier_<id>)
    import sprites_hoehlendeko  # Runde 30: Höhlen-Deko neu
    import sprites_kruemel_rund  # Runde 28: Krümel runder, doppelte Auflösung (läuft als letztes)
    ores_b = ["coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard"]
    blocks = ([l + v for l in LAYERS for v in VARS]
              + [o + d for o in ores_b for d in ("_poor", "", "_rich")]
              + ["core", "bomb", "laser", "coin", "treasure", "ultra"])
    ores = ["stone", "coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard", "coin", "relic", "ultra"]
    rarities = ["common", "rare", "epic", "legendary", "mythic"]
    gigas = ["stone", "hardstone", "obsidian", "coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard"]

    crumb, crumb_anims = make_worker("crumb", "none")
    block_anims = named(blocks)
    for base in LAYERS:  # fps 0 = eine Variante zufaellig waehlen
        block_anims[base] = {"frames": [blocks.index(base + v) for v in VARS], "fps": 0}
        for v in VARS[1:]:
            del block_anims[base + v]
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
        "mountains": (make_mountains()[0], 480, 128, make_mountains()[1]),
        "cave_wall": (make_cave_wall()[0], 16, 16, make_cave_wall()[1]),
        "cave_deco": (make_cave_deco()[0], 16, 16, make_cave_deco()[1]),
        "shaft_wall": (make_shaft_wall()[0], 16, 16, make_shaft_wall()[1]),
        "zzz": (make_zzz()[0], 12, 12, make_zzz()[1]),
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
    sprites_round1.add_round1(sheets)
    sprites_round2.add_round2(sheets)
    sprites_round15.add_workers3(sheets)  # neue Arten vor Runde 3, damit Füße/Seil/Skins sie mitnehmen
    sprites_leben.add_workers4(sheets)  # Runde 15: Pilz, Imker, Spiegel (gleicher Grund)
    sprites_flausch.add_workers5(sheets)  # Flausch-Krümel (gleicher Grund)
    sprites_mythisch.add_workers6(sheets)  # Runde 33: Mythische Krümel (gleicher Grund)
    sprites_kruemel37.add_workers7(sheets)  # Runde 37: mehr Krümel (gleicher Grund)
    sprites_helden.add_heroes(sheets)  # Runde 38: Helden-Krümel
    sprites_round3.add_round3(sheets)
    import sprites_kruemel_ikon  # Runde 33: jede Krümel-Art eigene klare Farbe + Merkmal (vor Skins/Gesichtern)
    sprites_kruemel_ikon.add_ikon(sheets)
    sprites_round4.add_round4(sheets)
    sprites_round5.add_round5(sheets)
    sprites_round6.add_round6(sheets)
    sprites_round7.add_round7(sheets)
    sprites_round8.add_round8(sheets)
    sprites_round9.add_round9(sheets)
    sprites_round10.add_round10(sheets)
    sprites_round11.add_round11(sheets)
    sprites_round12.add_round12(sheets)
    sprites_oberwelt.add_oberwelt(sheets)
    sprites_round13.add_round13(sheets)
    sprites_round14.add_round14(sheets)
    sprites_dorf2.add_dorf2(sheets)
    sprites_berge.add_berge(sheets)
    sprites_grand.add_grand(sheets)
    sprites_round16.add_round16(sheets)
    sprites_tiergarten3.add_tiergarten3(sheets)  # vor round17/18: Schlaf- und Ruhe-Bilder nehmen die neuen Tiere mit
    sprites_round17.add_round17(sheets)
    sprites_monster2.add_monster2(sheets)
    sprites_round18.add_round18(sheets)
    sprites_idle2.add_idle2(sheets)
    sprites_wunder.add_wonders(sheets, RES)
    import sprites_wunder_nische  # Runde 30: Felsnische mit Boden und Deko hinter jedem Wunder
    sprites_wunder_nische.add_nests(sheets)
    sprites_wunder.add_goals(sheets)
    sprites_fels.add_fels(sheets)
    sprites_lager.add_lager(sheets)  # Runde 13: Basislager-Ausbau
    sprites_musikbox.add_musikbox(sheets)
    sprites_portal.add_portal(sheets)
    sprites_denkmal.add_denkmal(sheets)
    sprites_kruemel_gesicht.add_gesichter(sheets)  # Gesichter/Gefühle/Füße, ganz am Ende
    import sprites_idle42  # Runde 42: umschauen/einnicken/niesen (braucht die fertigen Gesichter)
    sprites_idle42.add_idles42(sheets)
    sprites_nagelbrett.add_nagelbrett(sheets)
    sprites_biomdeko.add_biomdeko(sheets)
    sprites_gluecksrad.add_gluecksrad(sheets)  # Runde 15
    sprites_werkzeug.add_werkzeug(sheets)  # Runde 16: Werkzeug-Stufen der Kruemel
    sprites_spezialnaegel.add_spezialnaegel(sheets)  # Runde 16: Ketten- und Dreh-Nägel
    sprites_tiere_gross.add_tiere_gross(sheets)  # Runde 25: Tiergarten-Tiere neu gemalt
    sprites_spielstube.add_spielstube(sheets)  # Runde 25: Spielstube (Los-Bude, Sofa, Klavier …)
    sprites_hoehlendeko.add_hoehlendeko(sheets)  # Runde 30: Höhlen-Deko von Hand neu gezeichnet
    import sprites_dorfdeko2  # Runde 31: Kleinkram an Häusern neu
    sprites_dorfdeko2.add_dorfdeko2(sheets)
    import sprites_bewohner2  # Runde 31: Bewohner neu
    sprites_bewohner2.add_bewohner2(sheets)
    import sprites_uiicons2  # Runde 31: blasse UI-Icons neu
    sprites_uiicons2.add_uiicons2(sheets)
    import sprites_gebaeude52  # Runde 52: Icons für Steinbruch, Sägewerk, Glücksrad & Co.
    sprites_gebaeude52.add_gebaeude52(sheets)
    import sprites_pracht52  # Runde 52b: Prachtbau-Stufe der Gebäude (env_pracht, aus env_grand)
    sprites_pracht52.add_pracht(sheets)
    import sprites_bloecke2  # Runde 31: Bombe und Kernsplitter-Blöcke neu
    sprites_bloecke2.add_bloecke2(sheets)
    import sprites_detail42  # Runde 42: glatte Flächen mit Volumen und Struktur (Wolken …)
    sprites_detail42.add_detail42(sheets)
    import sprites_kartenbilder  # Runde 42: eigene Kartenbilder in voller Fenstergröße
    sprites_kartenbilder.add_kartenbilder(sheets)
    import sprites_winterfest  # Runde 45: Winterfest (Baum, Schmuck, Geschenke, Mützen, Punsch-Bude)
    sprites_winterfest.add_winterfest(sheets)
    import sprites_statue47, sprites_halle47, sprites_automat47  # Runde 47: Statuen, Ruhmeshalle, Glücksautomaten neu gemalt
    sprites_statue47.add_statue47(sheets)
    sprites_halle47.add_halle47(sheets)
    sprites_automat47.add_automat47(sheets)
    import sprites_stube47  # Runde 47: Kleinmöbel und Plakate der Spielstube
    sprites_stube47.add_stube47(sheets)
    import sprites_los47  # Runde 47: Rubbellos (Papier, Rubbelschicht, Gewinn-Feld)
    sprites_los47.add_los47(sheets)
    import sprites_tiergarten48  # Runde 48: Tiergarten-Gebiet, Gehege-Deko, Käfig
    sprites_tiergarten48.add_tiergarten48(sheets)
    import sprites_monster48  # Runde 48: Bosse und Monster mit echtem Licht
    sprites_monster48.add_monster48(sheets)
    import sprites_mine48  # Runde 48: Höhlenbäume, Taschen, Bernstein, Bau, Ziele, Gräber, Nest, Falle
    sprites_mine48.add_mine48(sheets)
    import sprites_mine49  # Runde 49: Basislager, Förderkorb, Trampolin, Tresor, Truhe
    sprites_mine49.add_mine49(sheets)
    import sprites_kernlauf48  # Runde 48: Grabwurm und Bilder der Stollenkarte
    sprites_kernlauf48.add_kernlauf48(sheets)
    import sprites_forscher49  # Runde 49: Forscherhaus, Reise-Kisten, Bilder der Reiseziele
    sprites_forscher49.add_forscher49(sheets)
    import sprites_skins49  # Runde 49: Körperfarben der Gem-Skins (seit der neuen Teig-Farbe verloren)
    sprites_skins49.add_skins49(sheets)
    import sprites_mitte49  # Runde 49: Klangsteine
    sprites_mitte49.add_mitte49(sheets)
    import sprites_geode49  # Runde 49: Riesen-Geode und ihre Kristalle
    sprites_geode49.add_geode49(sheets)
    import sprites_weltbosse  # Runde 50: Bosse der fünf Welten nach dem Weltenbruch
    sprites_weltbosse.add_weltbosse(sheets)
    import sprites_hausinnen50  # Runde 50: Möbel für den Blick in die Wohnhäuser
    sprites_hausinnen50.add_hausinnen50(sheets)
    import sprites_ortding51  # Runde 51: das eigene Ding jeder Gegend der Stollenkarte
    sprites_ortding51.add_ortding51(sheets)
    import sprites_explosion51  # Runde 51: Explosion als Wolken-Ballen statt glatter Scheibe
    sprites_explosion51.add_explosion51(sheets)
    import sprites_werkplatz  # Runde 52: Werkplätze von Steinbruch und Sägewerk am Dorfrand
    sprites_werkplatz.add_werkplatz(sheets)
    import sprites_nagelbrett53  # Runde 53: Nagelbrett im gemeinsamen Stil (dunkler Rand an allen Nägeln)
    sprites_nagelbrett53.add_nagelbrett53(sheets)
    import sprites_dorf53  # Runde 53: Dorf und Tiergarten im gleichen Stil (ruhigere Farben, Rand, Vogelscheuche, Maibaum)
    sprites_dorf53.add_dorf53(sheets)
    import sprites_zeichen53  # Runde 53: Pixel-Zeichen statt Schriftzeichen, Glücksrad-Felder, Ultra-Laden
    sprites_zeichen53.add_zeichen53(sheets)
    import sprites_jade53  # Runde 53: Jadegarten-Rückwand ohne Schachbrett, Kristalle mit Facetten
    sprites_jade53.add_jade53(sheets)
    import sprites_rueckwand53  # Runde 53: Schachbrett-Flecken aus allen Rückwänden
    sprites_rueckwand53.add_rueckwand53(sheets)
    import sprites_schloss53  # Runde 53: „zu hart!“ als Schloss statt rotem Quadrat
    sprites_schloss53.add_schloss53(sheets)
    import sprites_kleinkram53  # Runde 53: Käfig, Flügel, Powerups, Seil, Fach-Feuer mit dunklem Rand, altes Tier-Sheet
    sprites_kleinkram53.add_kleinkram53(sheets)
    import sprites_gaeste54  # Runde 54: Schatzkreuz, Knackkugel und Icons für Lauf 6 bis 8
    sprites_gaeste54.add_gaeste54(sheets)
    import sprites_urkruemel57  # Schlanke Fassung: der Ur-Krümel
    sprites_urkruemel57.add_urkruemel57(sheets)
    import sprites_werkzeug57  # Schlanke Fassung: Werkzeug-Bilder, Werkbank-Holz, Schlafhöhle
    sprites_werkzeug57.add_werkzeug57(sheets)
    import sprites_urplatz58  # Schlanke Fassung: Bett des Ur-Krümels im Dorf, Traum-Deko in der Mine
    sprites_urplatz58.add_urplatz58(sheets)
    import sprites_welten54  # Runde 54: Sporen mit Flaum und Rand, Eis als Reif statt Glas-Kästchen
    sprites_welten54.add_welten54(sheets)
    # sprites_kruemel_rund.add_rund(sheets, RES)  # Runde 28 rund, Runde 29b auf Wunsch der Person wieder aus (klarer Pixel-Stil)
    import sprites_hommagen55  # Runde 55: sechs Kuriositäten als eigene Krümel-Parodie
    sprites_hommagen55.add_hommagen55(sheets)
    import sprites_rueckwand60  # Polish 25.12.: Silhouetten der Rückwand mit Volumen statt flacher Stäbe
    sprites_rueckwand60.add_rueckwand60(sheets)
    manifest = {"scale_hint": 3, "smoothing": False, "sprites": {}, "workers": {
        w: {"sprite": "krumel" if w == "knabber" else f"krumel_{w}", "rarity": r, "ability": a}
        for w, (_, _, r, a) in WORKERS.items()}}
    # Andere Dateien tragen über `import make_sprites as M` in M.LAZY ein; läuft diese Datei als Skript,
    # ist das ein zweites Modul-Objekt (früher gingen die Einträge so verloren und alle Skins luden sofort)
    import sys as _sys
    _lazy_other = getattr(_sys.modules.get("make_sprites"), "LAZY", set())
    for name, (img, fw, fh, anims) in sheets.items():
        img.save(os.path.join(OUT, f"{name}.png"))
        res = RES.get(name, 1)
        manifest["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh,
                                     "frames": img.width // (fw * res), "animations": anims}
        if res != 1:
            manifest["sprites"][name]["res"] = res  # Bild in res-facher Auflösung (feinere Pixel)
        if name in LAZY or name in _lazy_other:
            manifest["sprites"][name]["lazy"] = True  # lädt das Spiel erst bei Bedarf (ensureSheet)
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
