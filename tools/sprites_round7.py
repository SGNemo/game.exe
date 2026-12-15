"""Runde 5 (Grafik nach Fable): Seil-Klettern, mehr Block-Varianten, Tiergarten-Tiere,
Expedition, Gem-Skins.

- Alle krumel*-Sheets: `rope` (4 Frames, Hand über Hand am Seil hoch) und `rope_idle`
  (2 Frames, hängt mit beiden Händen am Seil). Das Seil läuft genau durch die Mitte des Frames.
- block: jede Erdschicht 10 statt 6 Varianten, jedes Erz (alle Dichten) 4 Varianten (fps 0 = Zufall je Block).
- zone_ore: 3 Varianten je Zonen-Erz und Dichte (fps 0).
- animal: 12 Tiere (20x18, Füße unten mittig, schauen nach rechts) mit <id>_idle, <id>_walk, <id>_happy;
  dazu heart, cage_block, cage_open (3 Rüttel-Frames).
- zoo_props: Zaun, Tor, Schild, Teich, Futterkrippe, Heuballen (32x24).
- expedition: chasm (3), chasm_edge_l/_r, rope_bridge, scaffold (4 Fortschritt), fog_wing, cache_ping (4),
  scan_wave, lift_cabin, lift_wheel (4), cog (16x16).
- krumel_skin_<id>: echte Skin-Sprites für den normalen Krümel (Farben + Hut/Kostüm, alle Animationen).

Wird von make_sprites.main() nach Runde 6 aufgerufen: add_round7(sheets).
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, strip
from sprites_round1 import blank, frames_of, put

K = "outline"
OUT = rgba(K)


def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mixc(a, b, t):
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)


def sheet(frames, fw, fh, anims):
    return (strip(frames), fw, fh, {k: {"frames": list(f), "fps": fps} for k, (f, fps) in anims.items()})


def grid(rows, key):
    """Pixel-Raster mit freier Breite (wird rechts aufgefüllt). key: Zeichen -> RGBA."""
    w = max(len(r) for r in rows)
    img = blank(w, len(rows))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != "." and ch != " ":
                img.putpixel((x, y), key[ch])
    return img


def place(img, w, h, dx=0, dy=0):
    """Unten mittig in einen w x h-Frame setzen."""
    out = blank(w, h)
    x = (w - img.width) // 2 + dx
    y = h - img.height + dy
    out.paste(img, (x, y), img)
    return out


# =========================================================== Seil-Klettern
ROPE = hexc("#96704e")
ROPE_HI = hexc("#d6b482")
ROPE_LO = hexc("#5e4030")


def _body_top(f):
    bb = f.getbbox()
    return bb if bb else (0, 0, f.width, f.height)


def rope_frame(base, fill, hands, dy, sway=0):
    """Krümel am Seil: Seil durch die Mitte (hinter dem Körper), Arme hoch zu den Händen am Seil.
    hands = (y links, y rechts) relativ zur Körper-Oberkante."""
    W, H = base.size
    cx = W // 2
    out = blank(W, H)
    # Seil (mit kleinem Muster), läuft unten noch zwei Pixel weiter
    x0, y0, x1, y1 = _body_top(base)
    for y in range(0, min(H, y1 + dy + 2)):
        out.putpixel((cx, y), ROPE_HI if (y + dy) % 3 == 0 else ROPE)
    body = blank(W, H)
    body.paste(base, (sway, dy), base)
    out.alpha_composite(body)
    top = y0 + dy
    lo = mixc(fill, (0, 0, 0, 255), 0.35)
    for side, hy in ((-1, hands[0]), (1, hands[1])):
        hx = cx + side          # Hand direkt neben dem Seil
        sy = top + 2            # Schulter
        sx = cx + side * max(2, (x1 - x0) // 3) + sway
        ty = top + hy
        n = max(1, abs(sy - ty), abs(sx - hx))
        pts = []
        for k in range(n + 1):
            pts.append((round(sx + (hx - sx) * k / n), round(sy + (ty - sy) * k / n)))
        # Arm in Körperfarbe mit Umriss außen (nur wo noch frei ist oder über dem Kopf)
        for (ax, ay) in pts:
            if 0 <= ax < W and 0 <= ay < H and (ay < top + 1 or out.getpixel((ax, ay))[3] == 0):
                out.putpixel((ax, ay), fill)
        for (ax, ay) in pts:
            for (ox, oy) in ((side, 0), (0, -1), (-side, 0)):
                qx, qy = ax + ox, ay + oy
                if 0 <= qx < W and 0 <= qy < H and out.getpixel((qx, qy))[3] == 0 and qx != cx:
                    out.putpixel((qx, qy), OUT)
        # Faust am Seil: zwei Pixel, eins davon vor dem Seil
        for (px, py, c) in ((hx, ty, fill), (cx, ty, lo), (hx, ty - 1, OUT), (cx, ty - 1, OUT), (hx + side, ty, OUT)):
            if 0 <= px < W and 0 <= py < H:
                out.putpixel((px, py), c)
    # Hände greifen über das Seil: Seil an den Händen verdeckt
    return out


def add_rope(sheets):
    for name in list(sheets):
        if not name.startswith("krumel") or "geist" in name:
            continue
        img, fw, fh, anims = sheets[name]
        if "idle" not in anims:
            continue
        frames = frames_of(img, fw)
        base = frames[anims["idle"]["frames"][0]]
        cnt = {}
        for y in range(base.height):
            for x in range(base.width):
                p = base.getpixel((x, y))
                if p[3] == 255 and p != OUT:
                    cnt[p] = cnt.get(p, 0) + 1
        fill = max(cnt, key=cnt.get) if cnt else rgba("crumb")
        top = _body_top(base)[1]
        # Platz über dem Kopf für die Arme: Körper nach unten schieben, wenn oben zu wenig frei ist
        push = max(0, 5 - top)
        new = [
            rope_frame(base, fill, (-4, -1), push),
            rope_frame(base, fill, (-3, -2), push - 1),
            rope_frame(base, fill, (-1, -4), push),
            rope_frame(base, fill, (-2, -3), push - 1),
            rope_frame(base, fill, (-3, -3), push, 0),
            rope_frame(base, fill, (-3, -3), push, 1 if fw > 16 else 0),
        ]
        b = len(frames)
        out = strip(frames + new)
        anims = dict(anims)
        anims["rope"] = {"frames": [b, b + 1, b + 2, b + 3], "fps": 8}
        anims["rope_idle"] = {"frames": [b + 4, b + 4, b + 5, b + 4], "fps": 2}
        sheets[name] = (out, fw, fh, anims)


# =========================================================== Block-Varianten
def extra_layer_deco(img, layer, v, rng):
    """Neue Deko für die Varianten 6-9 (zusätzlich zu den alten)."""
    ramp = {"grass": "dirt", "hardstone": "hard"}.get(layer, layer)
    hi, mid, lo, dk = (rgba(n) for n in M.RAMPS[ramp])
    P = lambda x, y, c: img.putpixel((x, y), c if isinstance(c, tuple) else rgba(c))
    kinds = {
        "grass": ["flowers", "mushrooms", "clover", "stones"],
        "dirt": ["stones", "carrot", "bone", "beetle"],
        "loam": ["amber", "ammonite", "stones", "strata"],
        "stone": ["quartz", "lichen", "stones", "geode"],
        "hardstone": ["geode", "ironvein", "quartz", "plate"],
        "obsidian": ["shard", "amethyst", "glint", "plate"],
        "magma": ["pocket", "embercrack", "shard", "pocket"],
    }[layer]
    kind = kinds[v % len(kinds)]
    if kind == "flowers":
        for (x, c) in ((3, "pink"), (8, "gold_hi"), (12, "sky")):
            x += rng.randint(-1, 1)
            P(x, 4, "grass_lo"); P(x, 3, c); P(x - 1, 3, c + "" if False else c); P(x, 2, "pearl")
    elif kind == "mushrooms":
        for x in (rng.randint(2, 5), rng.randint(9, 12)):
            P(x, 6, "pale"); P(x, 5, "pale")
            for dx in (-1, 0, 1):
                P(x + dx, 4, "teal")
            P(x, 3, "teal_hi")
    elif kind == "clover":
        x, y = rng.randint(3, 10), rng.randint(7, 10)
        for (dx, dy) in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 1), (0, 2)):
            P(x + dx, y + dy, "grass")
        P(x, y, "grass_hi")
    elif kind == "stones":
        for _ in range(rng.randint(4, 6)):
            x, y = rng.randint(2, 12), rng.randint(3, 12)
            P(x, y, hi); P(x + 1, y, mid); P(x + 1, y + 1, dk)
    elif kind == "carrot":
        x, y = rng.randint(4, 9), rng.randint(4, 7)
        for i in range(4):
            P(x + i // 2, y + i, "clay" if i < 3 else "clay_lo")
        P(x, y - 1, "grass"); P(x - 1, y - 2, "grass_lo"); P(x + 1, y - 2, "grass")
    elif kind == "bone":
        x, y = rng.randint(3, 7), rng.randint(5, 10)
        for i in range(4):
            P(x + i, y + i // 2, "pearl_lo")
        P(x - 1, y - 1, "pearl"); P(x + 4, y + 3, "pearl")
    elif kind == "beetle":
        x, y = rng.randint(4, 10), rng.randint(5, 11)
        P(x, y, "teal_lo"); P(x + 1, y, "teal"); P(x, y + 1, "teal_dk"); P(x + 1, y + 1, "teal_lo"); P(x + 2, y, OUT)
    elif kind == "amber":
        x, y = rng.randint(4, 10), rng.randint(4, 10)
        for (dx, dy, c) in ((0, 0, "amber_hi"), (1, 0, "amber"), (0, 1, "amber"), (1, 1, "amber_lo"), (2, 1, "amber_lo"), (1, 2, "amber_lo")):
            P(x + dx, y + dy, c)
    elif kind == "ammonite":
        x, y = rng.randint(4, 8), rng.randint(4, 8)
        for (dx, dy) in ((1, 0), (2, 0), (3, 1), (3, 2), (2, 3), (1, 3), (0, 2), (0, 1), (1, 1), (2, 2)):
            P(x + dx, y + dy, "pearl_lo")
        P(x + 1, y + 2, lo)
    elif kind == "strata":
        y = rng.randint(5, 10)
        for x in range(1, 15):
            P(x, y + (x // 5) % 2, lo)
            if x % 3 == 0:
                P(x, y - 1 + (x // 5) % 2, hi)
    elif kind == "quartz":
        x, y = rng.randint(4, 10), rng.randint(6, 11)
        for (dx, h) in ((0, 3), (1, 4), (2, 2)):
            for k in range(h):
                P(x + dx, y - k, "pearl_hi" if k == h - 1 else "pearl" if dx != 1 else "pearl_hi")
        P(x + 3, y, "pearl_lo")
    elif kind == "lichen":
        for _ in range(7):
            x, y = rng.randint(1, 13), rng.randint(1, 4)
            P(x, y, "mint_lo" if rng.random() < .6 else "mint")
    elif kind == "geode":
        x, y = rng.randint(4, 8), rng.randint(4, 8)
        for (dx, dy) in ((1, 0), (2, 0), (0, 1), (3, 1), (0, 2), (3, 2), (1, 3), (2, 3)):
            P(x + dx, y + dy, dk)
        P(x + 1, y + 1, "violet_hi"); P(x + 2, y + 1, "violet"); P(x + 1, y + 2, "violet"); P(x + 2, y + 2, "violet_lo")
    elif kind == "ironvein":
        x, y = 1, rng.randint(4, 11)
        while x < 15:
            P(x, y, "iron_lo" if rng.random() < .6 else "iron")
            x += 1
            y = max(2, min(13, y + rng.choice((-1, 0, 0, 1))))
    elif kind == "plate":
        x0, y0 = rng.randint(2, 5), rng.randint(2, 5)
        for x in range(x0, x0 + 7):
            P(x, y0, hi); P(x, y0 + 6, dk)
        for y in range(y0, y0 + 7):
            P(x0, y, hi); P(x0 + 6, y, dk)
    elif kind == "shard":
        x, y = rng.randint(4, 10), rng.randint(4, 9)
        for k in range(4):
            P(x + k, y + k, "violet_hi" if k == 0 else "obs_hi")
            P(x + k + 1, y + k, "violet_lo")
    elif kind == "amethyst":
        x, y = rng.randint(4, 10), rng.randint(8, 12)
        for (dx, h) in ((0, 2), (1, 4), (2, 3)):
            for k in range(h):
                P(x + dx, y - k, "violet_hi" if k == h - 1 else "violet")
        P(x + 1, y + 1, "violet_lo")
    elif kind == "glint":
        for _ in range(3):
            x, y = rng.randint(2, 13), rng.randint(2, 13)
            P(x, y, "pearl_hi")
    elif kind == "pocket":
        x, y = rng.randint(4, 9), rng.randint(5, 9)
        for (dx, dy) in ((0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (3, 1), (1, 2), (2, 2)):
            P(x + dx, y + dy, "lava")
        P(x + 1, y, "lava_hi"); P(x + 1, y + 1, "sun2"); P(x + 3, y + 2, "lava_lo")
    elif kind == "embercrack":
        x, y = rng.randint(3, 6), 2
        while y < 14:
            P(x, y, "ember" if rng.random() < .5 else "ember_lo")
            y += 1
            x = max(2, min(13, x + rng.choice((-1, 0, 1))))


def add_block_variants(sheets):
    img, fw, fh, anims = sheets["block"]
    frames = frames_of(img, fw)
    anims = dict(anims)
    new = []

    def add(name, imgs):
        a = anims[name]
        start = len(frames) + len(new)
        new.extend(imgs)
        anims[name] = {"frames": list(a["frames"]) + list(range(start, start + len(imgs))), "fps": 0}

    for layer in M.LAYERS:
        imgs = []
        for v in range(6, 10):
            im = M.layer_block(layer, v)
            extra_layer_deco(im, layer, v, random.Random(M.seed_of("r7layer", layer, v)))
            imgs.append(im)
        add(layer, imgs)
    for ore in ["coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard"]:
        for dens, suf in (("poor", "_poor"), ("normal", ""), ("rich", "_rich")):
            if ore + suf in anims:
                add(ore + suf, [M.ore_block(ore, dens, v) for v in (1, 2, 3)])
    sheets["block"] = (strip(frames + new), fw, fh, anims)

    # Zonen-Erze: je 2 weitere Varianten
    import sprites_round3 as R3
    zimg, zfw, zfh, zanims = sheets["zone_ore"]
    zframes = frames_of(zimg, zfw)
    zanims = dict(zanims)
    znew = []
    for name in R3.ZONE_ORES:
        col = R3.ZONE_ORES[name][1]
        for dens, suf in (("poor", "_poor"), ("normal", ""), ("rich", "_rich")):
            a = zanims.get(name + suf)
            if not a:
                continue
            start = len(zframes) + len(znew)
            for v in (1, 2):
                im = M.ore_block(name, dens, v)
                r = random.Random(M.seed_of("r7zone", name, dens, v))
                for _ in range({"poor": 1, "normal": 2, "rich": 3}[dens]):
                    x, y = r.randint(3, 12), r.randint(3, 12)
                    put(im, [(x, y)], col + "_hi")
                    put(im, [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], col)
                znew.append(im)
            zanims[name + suf] = {"frames": list(a["frames"]) + [start, start + 1], "fps": 0}
    sheets["zone_ore"] = (strip(zframes + znew), zfw, zfh, zanims)


# =========================================================== Tiergarten
AW, AH = 20, 18
ANIMALS = {
    # id: (Körper, dunkel, Akzent)  - wie src/data/zoo.ts
    "hase": ("#c8b8a0", "#8a7a68", "#ff9ad0"),
    "igel": ("#8a6a50", "#4a3a2a", "#ffd8b0"),
    "maus": ("#a8a0b8", "#6a6278", "#ffb0c8"),
    "frosch": ("#7ad07a", "#3a8a4a", "#fff27a"),
    "fuchs": ("#ff9a4a", "#b0582a", "#fff0d8"),
    "kauz": ("#9a8ac8", "#5a4a8a", "#ffe36a"),
    "otter": ("#7a5a40", "#4a3424", "#d8c0a0"),
    "kroete": ("#7ae8ff", "#3a8ab0", "#ffffff"),
    "panda": ("#f4f0ff", "#2a2438", "#9aff9a"),
    "axolotl": ("#ff9ad0", "#b0508a", "#c89aff"),
    "drache": ("#ff7a4a", "#9a2a1a", "#ffe36a"),
    "fohlen": ("#e0d8ff", "#8a7ac8", "#ffd166"),
}
# b Körper, d dunkel, a Akzent, w hell (Bauch), e Auge, n Nase/Wange, g Moos, c Kristall, y Gold, s Stern
SHAPES = {
    "hase": [
        ".........k.k..",
        "........kbkak.",
        "........kbkak.",
        "........kbkak.",
        ".......kbbbbbk",
        "......kbbbbebk",
        ".kk..kbbbbbbbnk",
        "kwbbbbbbbbbbbk",
        "kwbbbbbbbbbbk.",
        ".kbbbbbbbwwbk.",
        "..kbbbbbbbbk..",
        "..kddk..kddk..",
    ],
    "igel": [
        "...k.k.k.k.....",
        "..kdkdkdkdk....",
        ".kdddddddddk...",
        "kddkddkddddak..",
        "kdddddddddaaek.",
        "kddkddkdddaaaank",
        ".kbbbbbbbbaaak.",
        "..kdk...kdk....",
    ],
    "maus": [
        "........kk.kk..",
        ".......kaakaak.",
        ".......kaakaak.",
        "......kbbbbbbk.",
        ".....kbbbbbebk.",
        "....kbbbbbbbbnk",
        "dd.kbbbbbbbbbk.",
        ".dkbbbbbbwwbk..",
        "..kbbbbbbbbk...",
        "...kdk..kdk....",
    ],
    "frosch": [
        "........kkkk...",
        ".......kbwewk..",
        ".....kkkbbbbk..",
        "....kbbbbbbbbk.",
        "...kbdbbbbbbbbk",
        "..kbdbbbbbbaaak",
        ".kbddbbbbbaaak.",
        "kbbdddbbbbbbk..",
        "kbbkkkbbbbbk...",
        ".kkk..kkkkk....",
    ],
    "fuchs": [
        "kk..............k.k.",
        "kwak...........kbkbk",
        "kwaak.........kbbbbbk",
        ".kaabk........kbbbebk",
        "..kabbkkkkkkkkbbbwwwnk",
        "...kbbbbbbbbbbbbwwk..",
        "...kbbbbbbbbbbbbk....",
        "....kbbbwwwwbbbk.....",
        "....kdk.....kdk......",
        "....kdk.....kdk......",
    ],
    "kauz": [
        "..k......k..",
        "..kdk..kdk..",
        "..kbbbbbbk..",
        ".kbaabbaabk.",
        ".kbaebbaebk.",
        ".kbbbnnbbbk.",
        "kdbbwwwwbbdk",
        "kdbwwbwwbbdk",
        "kdbwbwwbwbdk",
        ".kbbwwwwbbk.",
        "..kbbbbbbk..",
        "...kn..nk...",
    ],
    "otter": [
        "............kk..",
        "...........kbbk.",
        "..........kbbebk",
        ".........kbbwwwnk",
        "dddkkkkkkbbbwwk.",
        ".kdbbbbbbbbbbk..",
        "..kbbbbbbbbbbk..",
        "...kbbwwwwwbbk..",
        "...kdk....kdk...",
    ],
    "kroete": [
        "......kk.......",
        ".....kcck......",
        "....kccwck.....",
        "...kkcccckkkk..",
        "..kddbbbbbbbbk.",
        ".kddbbbbbbbbebk",
        "kbbbbbbbbbbbbbnk",
        "kbbbwwwwwwbbbk.",
        ".kddk.....kddk.",
    ],
    "panda": [
        ".kkk....kkk.",
        "kdddkkkkdddk",
        "kddwwwwwwddk",
        ".kwwwwwwwwk.",
        "kwddwwwwddwk",
        "kwdewwwwdewk",
        "kwwwwnnwwwwk",
        ".kwwwkkwwwk.",
        "kdddwwwwdddk",
        "kddwwwwwwddk",
        "kddwwwwwwddk",
        ".kddkkkkddk.",
        "..kk....kk..",
    ],
    "axolotl": [
        ".........a...a.....",
        "........kakkka.....",
        ".........kbbbk.a...",
        "........kbbbbbka...",
        "........kbbbebbk...",
        ".kk.kkkkkbbbbnnk...",
        "kddkbbbbbbbbbbk....",
        ".kddbbbbbwwwbbk....",
        "..kkbbbbbbbbbk.....",
        "....kbk...kbk......",
    ],
    "drache": [
        "....kk...........kk.",
        "...kddk.........kddk",
        "..kdddk.........kbbbk",
        "..kddddk.......kbbebbk",
        "...kddddk.....kbbbbbbnk",
        "kk..kddbbkkkkkbbwwbbk.",
        "kbk.kbbbbbbbbbbwwk...",
        ".kbbbbbbbbbbbbbwwk...",
        "..kkbbbbbyyyyybbk....",
        "....kbbbbyyyybbk.....",
        "....kbbbbbbbbbbk.....",
        "....kddk....kddk.....",
    ],
    "fohlen": [
        "...............kk..",
        "..............kbbk.",
        ".............kybbbk",
        "............kyybbebk",
        "...........kyyybbbbnk",
        "..y.........kybbbbkk",
        ".kyy.......kbbbbk...",
        "kyyyk.kkkkkbbbbbk...",
        ".kyykbbbbbbbbbbk....",
        "...kbbbbbbbbbbbk....",
        "...kbbbbwwwbbbbk....",
        "...kbk.kbk.kbk.kbk..",
        "...kdk.kdk.kdk.kdk..",
    ],
}


def animal_key(aid):
    b, d, a = (hexc(c) for c in ANIMALS[aid])
    return {"k": OUT, "b": b, "d": d, "a": a, "w": mixc(b, (255, 255, 255, 255), 0.55), "e": OUT,
            "n": hexc("#ff8ab0"), "g": rgba("moss"), "c": rgba("teal_hi") if aid == "kroete" else rgba("teal"),
            "y": a if aid in ("fohlen", "drache") else rgba("gold"), "s": rgba("gold_hi")}


def _eyes(rows):
    return [(x, y) for y, r in enumerate(rows) for x, ch in enumerate(r) if ch == "e"]


def animal_frames(aid):
    rows = SHAPES[aid]
    key = animal_key(aid)
    base = grid(rows, key)
    eyes = _eyes(rows)
    # Augen-Glanz: Pixel rechts oben neben dem Auge hell (wenn frei im Körper)
    body = key["b"]

    def frame(blink=False, happy=False, dy=0, legs=0, heart=False, tail=0):
        im = base.copy()
        for (x, y) in eyes:
            if blink:
                im.putpixel((x, y), key["d"])
            elif happy:
                im.putpixel((x, y), body)
                if y > 0:
                    im.putpixel((x, y - 1), OUT)   # ^-Auge
                if x > 0 and im.getpixel((x - 1, y))[3]:
                    im.putpixel((x - 1, y), OUT if False else im.getpixel((x - 1, y)))
                if x + 1 < im.width and im.getpixel((x + 1, y))[3]:
                    pass
        if legs:
            # Beine (unterste zwei Zeilen) gegenläufig verschieben: vordere Hälfte vor, hintere zurück
            H, W = im.height, im.width
            leg = im.crop((0, H - 2, W, H))
            top = im.crop((0, 0, W, H - 2))
            out = blank(W, H)
            out.paste(top, (0, 0), top)
            half = W // 2
            back, front = leg.crop((0, 0, half, 2)), leg.crop((half, 0, W, 2))
            out.paste(back, (-legs, 0 + H - 2), back)
            out.paste(front, (half + legs, H - 2), front)
            im = out
        f = place(im, AW, AH, 0, dy)
        if aid == "fuchs":   # Schwanzspitze leuchtet
            for y in range(AH):
                for x in range(AW // 2):
                    if f.getpixel((x, y)) == key["a"] and (x + y + tail) % 3 == 0:
                        f.putpixel((x, y), hexc("#fffbe0"))
        if heart:
            hx, hy = AW // 2 + 4, 1
            for (dx, ddy) in ((0, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (3, 1), (0, 2), (1, 2), (2, 2), (1, 3)):
                if 0 <= hx + dx < AW:
                    f.putpixel((hx + dx, hy + ddy), hexc("#ff5a9a"))
            f.putpixel((hx, hy + 1), hexc("#ffd0e4"))
        return f

    idle = [frame(), frame(dy=0, tail=1), frame(blink=True), frame(tail=2)]
    walk = [frame(dy=0, legs=1), frame(dy=-1, legs=0), frame(dy=0, legs=-1), frame(dy=-1, legs=0)]
    happy = [frame(happy=True, heart=True), frame(happy=True, dy=-1)]
    return idle, walk, happy


def heart_frames():
    out = []
    for s in (0, 1):
        im = blank(9, 9)
        pts = [(1, 1), (2, 1), (5, 1), (6, 1), (0, 2), (1, 2), (2, 2), (3, 2), (4, 2), (5, 2), (6, 2), (7, 2),
               (0, 3), (1, 3), (2, 3), (3, 3), (4, 3), (5, 3), (6, 3), (7, 3), (1, 4), (2, 4), (3, 4), (4, 4), (5, 4), (6, 4),
               (2, 5), (3, 5), (4, 5), (5, 5), (3, 6), (4, 6)]
        for (x, y) in pts:
            im.putpixel((x, y + s), hexc("#ff5a9a"))
        im.putpixel((1, 2 + s), hexc("#ffd0e4")); im.putpixel((2, 2 + s), hexc("#ffa0c8"))
        out.append(im)
    return out


def cage(shake=0, open_=False):
    im = blank(16, 16)
    wood, wood_lo, bar, bar_hi, gold = hexc("#8a5a3a"), hexc("#5a3a2a"), hexc("#c8b090"), hexc("#fff0d0"), rgba("gold")
    for x in range(16):
        im.putpixel((x, 0), wood); im.putpixel((x, 1), wood_lo); im.putpixel((x, 14), wood); im.putpixel((x, 15), wood_lo)
    for k in range(5):
        x = 1 + k * 3 + (shake if k % 2 else -shake)
        x = max(0, min(15, x))
        if open_ and k in (2,):
            continue
        for y in range(2, 14):
            im.putpixel((x, y), bar_hi if y == 2 else bar)
    for (x, y) in ((0, 0), (15, 0), (0, 15), (15, 15)):
        im.putpixel((x, y), gold)
    if not open_:
        # Schloss
        for (x, y, c) in ((7, 8, gold), (8, 8, gold), (6, 9, gold), (7, 9, gold), (8, 9, gold), (9, 9, gold),
                          (6, 10, gold), (7, 10, rgba("gold_lo")), (8, 10, gold), (9, 10, gold), (7, 7, OUT), (8, 7, OUT)):
            im.putpixel((x + shake, y), c)
    return im


def cage_block():
    im = M.block("stone", 31)
    c = cage()
    im.alpha_composite(c)
    return im


def zoo_prop(kind):
    W, H = 32, 24
    im = blank(W, H)
    P = lambda x, y, c: 0 <= x < W and 0 <= y < H and im.putpixel((x, y), c if isinstance(c, tuple) else hexc(c))
    if kind == "fence":
        for px in (2, 15, 28):
            for y in range(10, 24):
                P(px, y, "#9a6a4a"); P(px + 1, y, "#6a4a32")
            P(px, 9, "#c89a6a"); P(px + 1, 9, "#c89a6a")
        for y in (13, 19):
            for x in range(0, 32):
                P(x, y, "#b07a50"); P(x, y + 1, "#7a5232")
    elif kind == "gate":
        for px in (1, 29):
            for y in range(4, 24):
                P(px, y, "#9a6a4a"); P(px + 1, y, "#6a4a32")
        for x in range(1, 31):
            P(x, 4, "#c89a6a"); P(x, 5, "#7a5232")
        for x in range(4, 28, 3):
            for y in range(8, 23):
                P(x, y, "#b07a50")
        for x in range(4, 28):
            P(x, 8, "#c89a6a"); P(x, 22, "#7a5232")
        P(15, 2, "#ffd166"); P(16, 2, "#ffd166"); P(15, 3, "#ffd166"); P(16, 3, "#e0a040")
    elif kind == "sign":
        for y in range(10, 24):
            P(15, y, "#7a5a3a"); P(16, y, "#5a3a2a")
        for y in range(2, 11):
            for x in range(3, 29):
                P(x, y, "#e8c890" if 2 < y < 10 and 3 < x < 28 else "#8a5a3a")
        # kleine Pfote + Herz als "Schrift"
        for (x, y) in ((8, 5), (10, 4), (12, 5), (9, 6), (10, 6), (11, 6), (10, 7)):
            P(x, y, "#5a3a2a")
        for (x, y) in ((19, 5), (20, 4), (22, 4), (23, 5), (19, 5), (20, 5), (21, 5), (22, 5), (20, 6), (21, 6), (22, 6), (21, 7)):
            P(x, y, "#ff5a9a")
    elif kind == "pond":
        for y in range(16, 24):
            w = [10, 13, 14, 14, 14, 13, 11, 8][y - 16]
            for x in range(16 - w, 16 + w):
                edge = x in (16 - w, 16 + w - 1) or y == 23
                P(x, y, "#6a5a48" if edge else "#3a7ab0" if (x + y) % 7 else "#5aa0d8")
        for x in range(10, 16):
            P(x, 18, "#9ad8ff")
        for (x, y) in ((22, 15), (23, 14), (24, 15)):  # Seerose
            P(x, y, "#5ab06a")
        P(23, 13, "#ff9ad0")
    elif kind == "trough":
        for y in range(16, 24):
            for x in range(6, 26):
                P(x, y, "#8a5a3a" if y > 16 else "#c89a6a")
        for x in range(8, 24):
            P(x, 16, "#e0c070"); P(x, 15, "#f0d888" if x % 3 else "#c8a050")
        for (x, y) in ((10, 14), (14, 13), (19, 14), (22, 15)):
            P(x, y, "#ff7a5a")   # Beeren
        for y in range(18, 24):
            P(6, y, "#5a3a2a"); P(25, y, "#5a3a2a")
    elif kind == "hay":
        for y in range(12, 24):
            for x in range(5, 27):
                c = "#e8c868" if (x * 3 + y * 5) % 7 else "#c8a040"
                if y == 12 or x in (5, 26):
                    c = "#a8802a"
                P(x, y, c)
        for x in range(5, 27):
            P(x, 17, "#8a5a3a"); P(x, 18, "#6a4224")
        for x in (8, 13, 19, 24):
            P(x, 11, "#e8c868"); P(x + 1, 10, "#e8c868")
    return im


def add_zoo(sheets):
    frames, anims = [], {}
    for aid in ANIMALS:
        idle, walk, happy = animal_frames(aid)
        b = len(frames)
        frames += idle + walk + happy
        anims[aid + "_idle"] = ([b, b + 1, b, b + 2, b, b + 3], 3)
        anims[aid + "_walk"] = ([b + 4, b + 5, b + 6, b + 7], 8)
        anims[aid + "_happy"] = ([b + 8, b + 9], 4)
    sheets["animal"] = sheet(frames, AW, AH, anims)
    sheets["zoo_heart"] = sheet(heart_frames(), 9, 9, {"heart": ([0, 1], 3)})
    sheets["cage"] = sheet([cage_block(), cage(0), cage(1), cage(-1), cage(0, True)], 16, 16,
                           {"cage_block": ([0], 1), "cage_open": ([1, 2, 1, 3], 12), "cage_still": ([1], 1), "cage_empty": ([4], 1)})
    props = ["fence", "gate", "sign", "pond", "trough", "hay"]
    sheets["zoo_props"] = sheet([zoo_prop(p) for p in props], 32, 24, {p: ([i], 1) for i, p in enumerate(props)})


# =========================================================== Expedition
def chasm_tile(v):
    rng = random.Random(700 + v)
    im = Image.new("RGBA", (16, 16), hexc("#06020c"))
    for _ in range(10):
        x, y = rng.randrange(16), rng.randrange(16)
        im.putpixel((x, y), hexc("#120a20"))
    for _ in range(2 + v):
        x, y = rng.randrange(16), rng.randrange(16)
        im.putpixel((x, y), hexc("#3a2a5a"))
    if v == 2:   # hängende Wurzel
        x = rng.randint(4, 11)
        for y in range(0, 9):
            im.putpixel((x + (y // 4) % 2, y), hexc("#2a1a24"))
    return im


def chasm_edge(left):
    im = Image.new("RGBA", (16, 16), hexc("#06020c"))
    rng = random.Random(720 + left)
    for y in range(16):
        d = 3 + rng.choice((0, 0, 1, -1))
        for x in range(d):
            xx = x if left else 15 - x
            im.putpixel((xx, y), hexc("#2a2340") if x < d - 1 else hexc("#4a3a6a"))
        # Kantenlicht
        xx = d if left else 15 - d
        if rng.random() < .5:
            im.putpixel((xx, y), hexc("#7a6aa8", 160))
    return im


def rope_bridge(prog=1.0):
    W, H = 32, 12
    im = blank(W, H)
    plank, plank_lo, rope, rope_hi = hexc("#a8703f"), hexc("#6e4230"), hexc("#c8a878"), hexc("#f0d8a8")
    n = int(W * prog)
    for x in range(W):
        sag = round(2.5 * math.sin(math.pi * x / (W - 1)))
        if x < n:
            if x % 4 != 3:
                im.putpixel((x, 6 + sag), plank)
                im.putpixel((x, 7 + sag), plank_lo)
            # Handlauf
            hy = 2 + round(1.5 * math.sin(math.pi * x / (W - 1)))
            im.putpixel((x, hy), rope if x % 3 else rope_hi)
            if x % 6 == 0:
                for y in range(hy + 1, 6 + sag):
                    im.putpixel((x, y), rope)
    for px in (0, W - 1):
        for y in range(0, 10):
            im.putpixel((px, y), hexc("#5a3a2a"))
        im.putpixel((px, 0), hexc("#c89a6a"))
    return im


def scaffold(f):
    """Brücke im Bau: Pfosten stehen, Bretter kommen Stück für Stück dazu (f = 0..3)."""
    im = rope_bridge((f + 1) / 4 * 0.9 if f < 3 else 0.95)
    # Baustellen-Balken über der Lücke
    for x in range(0, 32):
        if x % 8 < 2 and x <= (f + 1) * 8:
            im.putpixel((x, 10), hexc("#ffd166"))
    return im


def fog_tile(f):
    rng = random.Random(740)
    im = blank(16, 16)
    for y in range(16):
        for x in range(16):
            v = (math.sin((x + f * 2) * 0.7) + math.sin((y + x * 0.5) * 0.9 + f)) * 0.5
            a = int(70 + 50 * v)
            if rng.random() < .1:
                a += 30
            im.putpixel((x, y), (40, 30, 64, max(0, min(200, a))))
    return im


def cache_ping(f):
    im = blank(16, 16)
    r = 2 + f * 2
    for a in range(48):
        ang = a / 48 * math.tau
        x, y = round(7.5 + math.cos(ang) * r), round(7.5 + math.sin(ang) * r)
        if 0 <= x < 16 and 0 <= y < 16:
            im.putpixel((x, y), hexc("#8af0ff", 255 - f * 55))
    for (x, y) in ((7, 5), (8, 5), (9, 6), (8, 7), (8, 9)):   # Fragezeichen
        im.putpixel((x, y), hexc("#e8fdff"))
    return im


def scan_wave(f):
    im = blank(32, 32)
    r = 4 + f * 3.5
    for a in range(120):
        ang = a / 120 * math.tau
        for dr, al in ((0, 220), (-1, 110), (-2, 50)):
            x, y = round(15.5 + math.cos(ang) * (r + dr)), round(15.5 + math.sin(ang) * (r + dr))
            if 0 <= x < 32 and 0 <= y < 32:
                im.putpixel((x, y), hexc("#8af0ff", max(0, al - f * 40)))
    return im


def lift_cabin():
    im = blank(16, 10)
    for y in range(10):
        for x in range(16):
            c = None
            if y == 0 or y == 9:
                c = "#c08a50" if y == 0 else "#5a3420"
            elif x in (0, 15):
                c = "#5a3420"
            elif y in (1, 2):
                c = "#a8703f"
            elif x % 3 == 1:
                c = "#8a6a4a"   # Gitter
            elif y >= 6:
                c = "#6e4230"
            if c:
                im.putpixel((x, y), hexc(c))
    for (x, y) in ((7, 4), (8, 4), (7, 5), (8, 5)):
        im.putpixel((x, y), rgba("gold"))
    im.putpixel((7, 4), rgba("gold_hi"))
    return im


def cog_img(size, f, col=("#c8cde6", "#8a90b0", "#5a5e7a")):
    hi, mid, lo = (hexc(c) for c in col)
    im = blank(size, size)
    c = (size - 1) / 2
    R, r_in = size / 2 - 1.5, size / 2 - 3.2
    teeth = 8
    for y in range(size):
        for x in range(size):
            dx, dy = x - c, y - c
            d = math.hypot(dx, dy)
            ang = (math.atan2(dy, dx) - f * math.pi / 16) % (math.tau / teeth)
            tooth = ang < math.tau / teeth / 2
            if d <= r_in or (d <= R + 0.5 and tooth):
                col_ = hi if dx + dy < -2 else mid if dx + dy < 3 else lo
                im.putpixel((x, y), col_)
            if d < size / 7:
                im.putpixel((x, y), CLEAR if d < size / 12 else OUT)
    # Umriss
    out = blank(size, size)
    for y in range(size):
        for x in range(size):
            if im.getpixel((x, y))[3]:
                continue
            if any(0 <= x + a < size and 0 <= y + b < size and im.getpixel((x + a, y + b))[3] and im.getpixel((x + a, y + b)) != OUT
                   for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), OUT)
    out.alpha_composite(im)
    return out


def add_expedition(sheets):
    F = []
    A = {}

    def add(name, imgs, fps=1):
        A[name] = (list(range(len(F), len(F) + len(imgs))), fps)
        F.extend(imgs)

    pad = lambda im: place(im, 32, 32, 0, -10) if im.size != (32, 32) else im
    add("chasm", [pad(chasm_tile(v)) for v in range(3)], 0)
    add("chasm_edge_l", [pad(chasm_edge(True))])
    add("chasm_edge_r", [pad(chasm_edge(False))])
    add("rope_bridge", [place(rope_bridge(), 32, 32, 0, -10)])
    add("scaffold", [place(scaffold(f), 32, 32, 0, -10) for f in range(4)], 0)
    add("fog_wing", [pad(fog_tile(f)) for f in range(4)], 2)
    add("cache_ping", [pad(cache_ping(f)) for f in range(4)], 6)
    add("scan_wave", [scan_wave(f) for f in range(6)], 10)
    add("lift_cabin", [place(lift_cabin(), 32, 32, 0, -11)])
    add("lift_wheel", [place(cog_img(10, f, ("#b8a890", "#8a7a6a", "#5a4a3a")), 32, 32, 0, -11) for f in range(4)], 8)
    add("cog", [place(cog_img(16, f), 32, 32, 0, -8) for f in range(4)], 6)
    sheets["expedition"] = sheet(F, 32, 32, A)
    # kleine Einzel-Tiles für das Feld (16x16, in Block-Größe)
    sheets["chasm"] = sheet([chasm_tile(v) for v in range(3)] + [chasm_edge(True), chasm_edge(False)] + [fog_tile(f) for f in range(4)], 16, 16,
                            {"chasm": ([0, 1, 2], 0), "edge_l": ([3], 1), "edge_r": ([4], 1), "fog": ([5, 6, 7, 8], 2)})


# =========================================================== Gem-Skins
# Farbtöne (hell, mittel, dunkel) + Accessoire. Gilt für den normalen Krümel (Sheet krumel).
SKIN_COLS = {
    "mint": ("#c8ffe4", "#7af0b0", "#3aa878"),
    "rosa": ("#ffe0f0", "#ff9ad0", "#c85a98"),
    "blau": ("#c0d0ff", "#6a8aff", "#3a4ab8"),
    "schoko": ("#a8744a", "#6a3f24", "#3e2214"),
    "frost": ("#ffffff", "#c8f4ff", "#7ab8d8"),
    "lava": ("#ffd27a", "#ff5a2a", "#a82a1a"),
    "schatten": ("#4a3a6a", "#2a1a40", "#140a22"),
    "gold": ("#fff3a8", "#ffd04d", "#c08a1a"),
    "neon": ("#f0b8ff", "#d06bff", "#7a2ab8"),
    "disco": ("#ffe0ff", "#ff7ad0", "#b03a8a"),
    "regenbogen": ("#ffffff", "#ffe8a0", "#c8a0ff"),
}
# Accessoires: Raster über dem Kopf (Unterkante sitzt auf der Kopf-Oberkante), x-Mitte = Kopfmitte
HATS = {
    "mint": (["..j..", ".jgj.", "..G.."], {"j": "mint_hi", "g": "mint", "G": "moss_lo"}),            # Minzblatt
    "rosa": (["pp.pp", "pqPqp", ".p.p."], {"p": "pink", "q": "pink_hi", "P": "pink_lo"}),             # Schleife
    "blau": ([".bb.", "bBBb", "BBBB"], {"b": "sky", "B": "sky_lo"}),                                   # Mütze
    "schoko": (["..w..", ".wcw.", "wwwww"], {"w": "pearl_hi", "c": "pink"}),                           # Sahnehaube + Kirsche
    "frost": (["s.s.s", "sssss"], {"s": "sky_hi"}),                                                    # Eiskrone
    "lava": (["..f..", ".fyf.", "fyyyf"], {"f": "torch", "y": "torch_hi"}),                            # Flammenhaar
    "schatten": (["kkkkk", "kpkpk"], {"k": "outline", "p": "violet_hi"}),                             # Kapuze mit Leuchtaugen
    "gold": (["y.y.y", "yyyyy", "YrYrY"], {"y": "gold_hi", "Y": "gold", "r": "pink"}),                 # Krone
    "neon": (["..q..", "..v..", "..v.."], {"q": "pink_hi", "v": "violet_hi"}),                         # Antenne
    "disco": ([".ab.", "baba", ".ab."], {"a": "pearl_hi", "b": "sky_hi"}),                              # Discokugel
    "regenbogen": (["rogyb"], {"r": "pink", "o": "torch", "g": "gold_hi", "y": "mint", "b": "sky"}),  # Regenbogen-Band
}


def skin_sheet(base_sheet, sid):
    img, fw, fh, anims = base_sheet
    src = [rgba("crumb_hi"), rgba("crumb"), rgba("crumb_lo")]
    dst = [hexc(c) for c in SKIN_COLS[sid]]
    hat_rows, hat_key = HATS[sid]
    hat = grid(hat_rows, {k: rgba(v) for k, v in hat_key.items()})
    frames = []
    for f in frames_of(img, fw):
        g = f.copy()
        px = g.load()
        for y in range(g.height):
            for x in range(g.width):
                p = px[x, y]
                if p[3] and p in src:
                    px[x, y] = dst[src.index(p)]
                elif p[3] == 255 and sid == "regenbogen" and p not in (OUT,):
                    pass
        if sid == "regenbogen":
            # Streifen in Regenbogen-Farben über den Körper
            cols = [hexc(c) for c in ("#ff7a7a", "#ffb05a", "#ffe86a", "#8af07a", "#6ac8ff", "#b08aff")]
            for y in range(g.height):
                for x in range(g.width):
                    if px[x, y] == dst[1]:
                        px[x, y] = cols[(y // 2) % len(cols)]
        if sid == "schatten":   # Augen leuchten im Dunkeln
            for y in range(1, g.height - 1):
                for x in range(1, g.width - 1):
                    if px[x, y] == OUT and px[x - 1, y] in dst and px[x + 1, y] in dst and px[x, y - 1] in dst:
                        px[x, y] = rgba("violet_hi")
        if sid == "schoko":   # Schoko-Stückchen
            for (x, y) in ((6, 9), (10, 11), (8, 12)):
                if px[x, y] in dst:
                    px[x, y] = hexc("#2a140a")
        bb = g.getbbox()
        if bb:
            top = bb[1]
            row = [x for x in range(g.width) if px[x, top][3]]
            cx = (row[0] + row[-1]) // 2 if row else g.width // 2
            hx = cx - hat.width // 2 + (0 if hat.width % 2 else 1)
            hy = top - hat.height + 1
            if hy < 0:
                hy = 0
            g.alpha_composite(hat, (max(0, min(g.width - hat.width, hx)), hy))
        frames.append(g)
    return (strip(frames), fw, fh, anims)


def add_skins(sheets):
    for sid in SKIN_COLS:
        sheets["krumel_skin_" + sid] = skin_sheet(sheets["krumel"], sid)


# =========================================================== Block-Arten (Bestellung "Blöcke und Abbau neu denken")
def _bevel(im, hi, lo, dk):
    for i in range(16):
        im.putpixel((i, 0), hi); im.putpixel((0, i), hi)
        im.putpixel((i, 15), dk); im.putpixel((15, i), dk)
        if 0 < i < 15:
            im.putpixel((i, 14), lo); im.putpixel((14, i), lo)


def kind_block(kind, v):
    rng = random.Random(M.seed_of("r7kind", kind, v))
    P = lambda im, x, y, c: 0 <= x < 16 and 0 <= y < 16 and im.putpixel((x, y), c if isinstance(c, tuple) else hexc(c))
    if kind == "zaeh":   # dicht, dunkle Bänder, schwer
        im = M.block("stone", 40 + v)
        for k in range(3):
            y0 = 3 + k * 4 + rng.randint(-1, 1)
            for x in range(1, 15):
                y = y0 + (1 if (x + k + v) % 6 < 2 else 0)
                P(im, x, y - 1, "#8a7aa8"); P(im, x, y, "#1a1428"); P(im, x, y + 1, "#2a2238")
        _bevel(im, hexc("#9a8ab8"), hexc("#2a2238"), hexc("#140c1e"))
        for _ in range(3):
            P(im, rng.randint(2, 13), rng.randint(2, 13), "#8a7aa0")
        return im
    if kind == "urgestein":   # uralt, Runen und Fossil-Andeutung
        im = M.block("obsidian", 50 + v)
        _bevel(im, hexc("#6a5a8a"), hexc("#2a2040"), hexc("#140c22"))
        rune = [[(0, 0), (0, 1), (0, 2), (0, 3), (1, 1), (2, 0)], [(0, 0), (1, 1), (2, 2), (2, 0), (0, 2), (1, 3)],
                [(1, 0), (0, 1), (2, 1), (1, 2), (1, 3)]][v % 3]
        x0, y0 = rng.randint(3, 6), rng.randint(3, 5)
        for (x, y) in rune:
            P(im, x0 + x, y0 + y, "#5ae0ff")
        fx, fy = rng.randint(8, 10), rng.randint(8, 10)
        for (x, y) in ((1, 0), (2, 0), (0, 1), (3, 1), (0, 2), (2, 2), (3, 2), (1, 3), (2, 3)):   # Fossil
            P(im, fx + x, fy + y, "#8a7aa0")
        return im
    if kind == "eisen":   # graue Metallplatten mit Nieten
        im = Image.new("RGBA", (16, 16), hexc("#7a7f98"))
        for y in range(16):
            for x in range(16):
                if rng.random() < .1:
                    P(im, x, y, "#6a6e88")
        seam = 7 + (v - 1)
        for i in range(16):
            P(im, i, seam, "#4a4e66"); P(im, i, seam + 1, "#a8aec8")
            if v == 2:
                P(im, seam, i, "#4a4e66"); P(im, seam + 1, i, "#a8aec8")
        _bevel(im, hexc("#c8cde6"), hexc("#5a5e7a"), hexc("#3a3e52"))
        for (x, y) in ((2, 2), (13, 2), (2, 13), (13, 13), (2, seam - 2), (13, seam + 3)):
            P(im, x, y, "#e8ecff"); P(im, x + 1, y + 1, "#3a3e52")
        if v == 0:   # Rostfleck
            for (x, y) in ((9, 11), (10, 11), (10, 12), (11, 12)):
                P(im, x, y, "#b0583a")
        return im
    if kind == "panzer":   # blau-violette Kristallschale
        im = M.block("stone", 60 + v)
        cols = ["#c9dcff", "#8a7aff", "#4f5dd0", "#2a2a8a"]
        for _ in range(7 + v):
            x, y = rng.randint(1, 12), rng.randint(1, 12)
            h = rng.randint(2, 4)
            for k in range(h):
                for dx in range(2):
                    P(im, x + dx + k // 2, y + k, cols[min(3, k + dx)])
        _bevel(im, hexc("#c9dcff"), hexc("#3a3aa0"), hexc("#1a1a5a"))
        P(im, 3, 3, "#ffffff"); P(im, 11, 5, "#ffffff")
        return im
    if kind == "glut":   # glühender Kern in Basalt
        im = M.block("obsidian", 70 + v)
        cx, cy = 7 + rng.randint(-1, 1), 7 + rng.randint(-1, 1)
        for y in range(16):
            for x in range(16):
                d = math.hypot(x - cx, y - cy)
                if d < 2:
                    P(im, x, y, "#fff27a")
                elif d < 3.2:
                    P(im, x, y, "#ffab3a")
                elif d < 4.2 and (x + y + v) % 2:
                    P(im, x, y, "#c2412e")
        for a in range(3 + v):   # Glutrisse
            ang = rng.random() * math.tau
            for r in range(4, 8):
                P(im, round(cx + math.cos(ang) * r), round(cy + math.sin(ang) * r), "#ff8a3c" if r < 6 else "#c2412e")
        return im
    if kind == "tresor":   # kleine Truhe im Fels mit Schloss
        im = M.block("hard", 80 + v)
        wood, wood_lo, band = hexc("#a8703f"), hexc("#6e4230"), hexc("#ffd04d")
        for y in range(5, 13):
            for x in range(3, 13):
                c = wood if y > 7 else hexc("#c08a50")
                if y in (5, 12) or x in (3, 12):
                    c = OUT
                P(im, x, y, c)
        for x in range(4, 12):
            P(im, x, 8, wood_lo)
        for y in range(6, 12):
            P(im, 5, y, band); P(im, 10, y, band)
        for (x, y, c) in ((7, 8, band), (8, 8, band), (7, 9, band), (8, 9, "#c08a1a"), (7, 10, OUT)):
            P(im, x, y, c)
        if v == 1:
            P(im, 4, 4, "#fff3a8")
        if v == 2:
            P(im, 12, 4, "#fff3a8"); P(im, 13, 3, "#ffd04d")
        return im


def lock_overlay(f):
    im = blank(16, 16)
    chain, chain_hi = hexc("#8a90b0"), hexc("#c8cde6")
    for i in range(16):   # Ketten diagonal
        for (x, y) in ((i, i), (15 - i, i)):
            if (i + f) % 3 != 2:
                im.putpixel((x, y), chain_hi if i % 3 == 0 else chain)
    g, gl, gh = rgba("gold"), rgba("gold_lo"), rgba("gold_hi")
    pts = {(6, 6): OUT, (7, 5): OUT, (8, 5): OUT, (9, 6): OUT, (6, 7): OUT, (9, 7): OUT}
    for y in range(8, 13):
        for x in range(5, 11):
            pts[(x, y)] = OUT if y in (8, 12) or x in (5, 10) else g
    pts[(6, 9)] = gh; pts[(7, 9)] = gh
    pts[(7, 10)] = OUT; pts[(8, 10)] = OUT; pts[(7, 11)] = gl
    for (x, y), c in pts.items():
        im.putpixel((x, y + (1 if f == 1 else 0)), c)
    return im


def key_symbol():
    im = blank(12, 12)
    g, gh, gl = rgba("gold"), rgba("gold_hi"), rgba("gold_lo")
    for (x, y) in ((1, 2), (2, 1), (3, 1), (4, 2), (4, 3), (3, 4), (2, 4), (1, 3)):
        im.putpixel((x, y), g)
    im.putpixel((2, 2), gh)
    for k in range(6):
        im.putpixel((4 + k, 4 + k), g if k % 2 else gh)
        im.putpixel((5 + k, 4 + k), gl)
    for (x, y) in ((8, 10), (9, 9), (7, 9)):
        im.putpixel((x, y), g)
    return im


def add_block_kinds(sheets):
    kinds = ["zaeh", "urgestein", "eisen", "panzer", "glut", "tresor"]
    frames, anims = [], {}
    for k in kinds:
        anims[k] = (list(range(len(frames), len(frames) + 3)), 0)
        frames += [kind_block(k, v) for v in range(3)]
    anims["lock"] = ([len(frames), len(frames) + 1], 2)
    frames += [lock_overlay(0), lock_overlay(1)]
    sheets["block_kind"] = sheet(frames, 16, 16, anims)
    from sprites_round1 import append
    append(sheets, "slot_symbols", [key_symbol()], {"key": ([0], 1)})


def add_round7(sheets):
    add_block_variants(sheets)
    add_block_kinds(sheets)
    add_zoo(sheets)
    add_expedition(sheets)
    add_rope(sheets)       # nach allen Arbeiter-Sheets (inkl. Füße)
    add_skins(sheets)      # Skins erben auch rope/rope_idle
