"""Runde 15 „Leben & Glück“: Tiergarten 3.

- animal: fünf neue Tiere (dachs, eichhorn, waschbaer = scheue Tiere im Bau; libelle, gecko = im Bernstein)
  mit <id>_idle/_walk/_happy. Schlafen (_sleep) und Ruhe-Animationen (_hop/_sniff/_look) bauen
  round17/round18 danach automatisch.
- rescue (16x16): neue Befreiungs-Arten im Untergrund: Bernstein-Block, Bernstein-Klumpen mit Rissen,
  Tierbau-Block mit Augen, offener Bau (hinten dunkel, vorne Erdlippe).
- zoo_care (12x12): Wunsch-Bläschen (Ball, Bürste, Leckerli), Spielball, Fell-Flusen.
- zoo_deco (32x40, Unterkante = Boden): Kletterbaum (3 Stufen), Kuschelhöhle (3 Stufen), Spielzeugkiste.

Aufruf: make_sprites.main() vor round17 (damit Schlaf-Bilder und Ruhe-Animationen die neuen Tiere mitnehmen).
"""
from sprites_round1 import blank, append
import sprites_round7 as R7
from sprites_round7 import hexc, mixc, sheet

OUT = R7.OUT

NEW_ANIMALS = {
    # id: (Körper, dunkel, Akzent) - wie src/data/zoo.ts
    "dachs": ("#a8a4b8", "#2e2a3a", "#f4f0e8"),
    "eichhorn": ("#d8743a", "#8a3a1a", "#ffe0b0"),
    "waschbaer": ("#9a98a8", "#3a3448", "#ffd25a"),
    "libelle": ("#ffb04a", "#a0581a", "#7ae8ff"),
    "gecko": ("#5ad0a0", "#1e7a5a", "#ffd25a"),
}
NEW_SHAPES = {
    "dachs": [
        ".............kkk....",
        "............kadak...",
        "kk....kkkkkkbadaak..",
        "kdkkkkbbbbbbbbddeak.",
        ".kdbbbbbbbbbbbbdaank",
        "..kbbbbbbbbbbbbbaak.",
        "..kddbbbbbbbbbddk...",
        "..kdk.kdk..kdk.kdk..",
        "..kk..kk...kk..kk...",
    ],
    "eichhorn": [
        "..kkk...............",
        ".kbbbk..............",
        "kbbaabk.......k.k...",
        "kbaakbk......kbkbk..",
        "kbak.kbk.....kbbbk..",
        ".kk..kbk....kbbbebk.",
        ".....kbk...kbbbbbnk.",
        ".....kbbk.kbbbaabk..",
        "......kbbkbbbaaak...",
        ".......kbbbbbaak....",
        ".......kbbbbbbk.....",
        "........kdk.kdk.....",
        "........kk..kk......",
    ],
    "waschbaer": [
        "..........kk..kk....",
        ".........kbbkkbbk...",
        ".........kbbbbbbk...",
        "........kbddeddedk..",
        "........kbwwwwwwbk..",
        ".kk......kwwwnwwk...",
        "kdbk...kkkbwwwbk....",
        "kbdbk.kbbbbbbbbk....",
        ".kdbdkbbbbbbbbbyk...",
        "..kdbbbbbbbbbbyyk...",
        "...kkbbbbbbbbbbk....",
        ".....kdk.kdk.kdk....",
        ".....kk..kk..kk.....",
    ],
    "libelle": [
        "......kkk..kkk......",
        ".....kaaak.kaaak....",
        "......kaaakaaak.....",
        ".......kaakaak.kkk..",
        "kk.kk.kkkbkbkkkbbek.",
        "kdkdkdkbbbbbbbbbbbnk",
        ".kk.kk.kkkkkkkkkkkk.",
        "........kk.kk.k.....",
    ],
    "gecko": [
        "..............kkk...",
        ".............kbbbk..",
        "..kk........kbbbebk.",
        ".kbbk..kkkkkbbbbbbnk",
        "kbk.kkkbbybbbbybbkk.",
        "kbk.kbbbbbbbbbbbk...",
        ".kbkbbbybbbbbybk....",
        "..kbbkk.kbk.kbbk....",
        "...kk.k..k..k..k....",
    ],
}


def add_new_animals(sheets):
    R7.ANIMALS.update(NEW_ANIMALS)
    R7.SHAPES.update(NEW_SHAPES)
    fr, rel = [], {}
    for aid in NEW_ANIMALS:
        idle, walk, happy = R7.animal_frames(aid)
        b = len(fr)
        fr += idle + walk + happy
        rel[aid + "_idle"] = ([b, b + 1, b, b + 2, b, b + 3], 3)
        rel[aid + "_walk"] = ([b + 4, b + 5, b + 6, b + 7], 8)
        rel[aid + "_happy"] = ([b + 8, b + 9], 4)
    append(sheets, "animal", fr, rel)


# =========================================================== kleine Mal-Helfer
def px(img, x, y, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def box(img, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px(img, x, y, c)


def blob(img, cx, cy, rx, ry, c):
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                px(img, x, y, c)


def ring(img, c=OUT):
    """Umriss um alle sichtbaren Pixel."""
    src = img.copy()
    for y in range(img.height):
        for x in range(img.width):
            if src.getpixel((x, y))[3] == 0 and any(
                    0 <= x + dx < img.width and 0 <= y + dy < img.height and src.getpixel((x + dx, y + dy))[3] > 160
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                img.putpixel((x, y), c)
    return img


def fade(c, a):
    return c[:3] + (a,)


AMB = hexc("#ffb04a")
AMB_HI = hexc("#ffe08a")
AMB_LO = hexc("#c06a1a")
AMB_DK = hexc("#7a3a10")
SOIL = hexc("#6a4a3a")
SOIL_HI = hexc("#8a6a4a")
SOIL_LO = hexc("#3e2a22")
HOLE = hexc("#140a14")
GRASS = hexc("#5ab06a")
WOOD = hexc("#8a5a3a")
WOOD_HI = hexc("#b07a50")
WOOD_LO = hexc("#5a3a2a")
LEAF = hexc("#4a9a5a")
LEAF_HI = hexc("#7ad07a")
LEAF_LO = hexc("#2e6a40")


# =========================================================== Befreiungs-Arten im Untergrund
def amber_block():
    """Geschlossener Bernstein im Fels: honigfarbener Klumpen, darin ein dunkler Schatten."""
    im = blank(16, 16)
    blob(im, 8, 8.5, 6.2, 5.6, AMB_LO)
    blob(im, 8, 8, 5.6, 5, AMB)
    blob(im, 6.5, 6.2, 2.4, 1.6, AMB_HI)
    blob(im, 9, 9.5, 2.6, 1.8, fade(AMB_DK, 200))   # Schatten eines Tieres
    px(im, 10, 9, hexc("#2a1408"))
    px(im, 5, 5, hexc("#fff6d0")); px(im, 6, 5, hexc("#fff6d0"))
    return ring(im)


def amber_lump(crack):
    """Offener Bernstein-Klumpen (halb durchsichtig gemalt, das Tier liegt dahinter). crack 0..2."""
    im = blank(16, 16)
    blob(im, 8, 9, 7, 6.2, fade(AMB_LO, 150))
    blob(im, 8, 8.6, 6.4, 5.6, fade(AMB, 120))
    blob(im, 5.5, 5.8, 2.4, 1.4, fade(AMB_HI, 190))
    px(im, 4, 5, hexc("#fff6d0")); px(im, 5, 5, hexc("#fff6d0"))
    ring(im, hexc("#5a2a0a"))
    lines = [[(8, 3), (8, 4), (9, 5), (9, 6)],
             [(4, 9), (5, 10), (6, 10), (7, 11), (12, 7), (11, 8), (11, 9)],
             [(10, 12), (10, 13), (3, 7), (3, 8), (13, 11), (12, 12), (6, 13)]]
    for k in range(crack + 1):
        for (x, y) in lines[k]:
            px(im, x, y, hexc("#fff0c0"))
    return im


def burrow_block():
    """Geschlossener Bau im Erdreich: Erdhügel mit dunklem Loch, zwei leuchtende Augen."""
    im = blank(16, 16)
    blob(im, 8, 10, 7, 5, SOIL)
    blob(im, 7, 9, 5, 3.4, SOIL_HI)
    blob(im, 8, 10.5, 3.6, 2.8, HOLE)
    for (x, y) in ((3, 12), (12, 13), (5, 14), (11, 7), (4, 8)):
        px(im, x, y, SOIL_LO)
    px(im, 6, 4, GRASS); px(im, 7, 3, GRASS); px(im, 10, 4, GRASS)
    return ring(im)


def burrow_eyes(blink):
    im = blank(16, 16)
    if not blink:
        for x in (7, 9):
            px(im, x, 10, hexc("#ffe36a")); px(im, x, 11, hexc("#c89a2a"))
    else:
        for x in (7, 9):
            px(im, x, 11, hexc("#c89a2a"))
    return im


def burrow_back():
    """Offener Bau, hinterer Teil: dunkle Höhlung."""
    im = blank(16, 16)
    blob(im, 8, 10, 7, 5.4, SOIL_LO)
    blob(im, 8, 10.5, 5.2, 4.2, HOLE)
    return im


def burrow_lip():
    """Offener Bau, vorderer Teil: Erdlippe mit Grasbüscheln (liegt vor dem Tier)."""
    im = blank(16, 16)
    for x in range(1, 15):
        h = 2 + (1 if 4 <= x <= 11 else 0)
        for y in range(16 - h - 1, 16):
            px(im, x, y, SOIL if y > 16 - h else SOIL_HI)
    for (x, y) in ((2, 12), (3, 11), (12, 11), (13, 12)):
        px(im, x, y, GRASS)
    return ring(im)


def add_rescue(sheets):
    fr = [amber_block(), amber_lump(0), amber_lump(1), amber_lump(2), burrow_block(), burrow_eyes(False), burrow_eyes(True), burrow_back(), burrow_lip()]
    sheets["rescue"] = sheet(fr, 16, 16, {
        "amber_block": ([0], 1), "amber_0": ([1], 1), "amber_1": ([2], 1), "amber_2": ([3], 1),
        "burrow_block": ([4], 1), "burrow_eyes": ([5, 5, 5, 5, 5, 6], 3), "burrow_back": ([7], 1), "burrow_lip": ([8], 1),
    })


# =========================================================== Pflege: Wünsche, Ball, Flusen
def bubble(icon):
    """Weißes Gedanken-Bläschen (10x8 + Spitze) mit kleinem Bild darin."""
    im = blank(12, 12)
    W = hexc("#fff8f0")
    box(im, 1, 0, 10, 8, W)
    px(im, 1, 0, (0, 0, 0, 0)); px(im, 10, 0, (0, 0, 0, 0)); px(im, 1, 8, (0, 0, 0, 0)); px(im, 10, 8, (0, 0, 0, 0))
    px(im, 5, 9, W); px(im, 6, 9, W); px(im, 5, 10, W)
    ring(im, hexc("#5a4a6a"))
    icon(im)
    return im


def ic_ball(im):
    blob(im, 5.5, 4.5, 3, 3, hexc("#ff5a7a"))
    box(im, 3, 4, 8, 4, hexc("#fff8f0"))
    px(im, 4, 3, hexc("#ffd0dc"))


def ic_brush(im):
    box(im, 2, 2, 8, 3, WOOD)
    box(im, 2, 2, 8, 2, WOOD_HI)
    for x in (2, 4, 6, 8):
        box(im, x, 4, x, 6, hexc("#e8d8b0"))
    box(im, 8, 1, 9, 1, WOOD_LO)


def ic_treat(im):
    # Knochen-Keks
    box(im, 3, 4, 8, 5, hexc("#e0a070"))
    for (x, y) in ((2, 3), (2, 6), (9, 3), (9, 6), (3, 3), (3, 6), (8, 3), (8, 6)):
        px(im, x, y, hexc("#e0a070"))
    box(im, 4, 4, 7, 4, hexc("#ffd0a0"))


def toy_ball(f):
    im = blank(12, 12)
    blob(im, 6, 6, 3.2, 3.2, hexc("#ff5a7a"))
    # Streifen dreht sich mit
    for x in range(3, 10):
        y = 6 + [-2, 0, 2, 0][f % 4] * (x - 6) // 4
        px(im, x, y, hexc("#fff8f0"))
    px(im, 5, 4, hexc("#ffd0dc"))
    return ring(im)


def fluff(v):
    im = blank(12, 12)
    c = [hexc("#f0e8e0"), hexc("#d8c8b8"), hexc("#fff8f0")][v % 3]
    pts = [[(5, 5), (6, 5), (6, 6), (5, 4)], [(5, 6), (6, 6), (7, 5)], [(6, 5), (5, 6), (6, 7), (7, 6)]][v % 3]
    for (x, y) in pts:
        px(im, x, y, c)
    return im


def add_care(sheets):
    fr = [bubble(ic_ball), bubble(ic_brush), bubble(ic_treat)] + [toy_ball(f) for f in range(4)] + [fluff(v) for v in range(3)]
    sheets["zoo_care"] = sheet(fr, 12, 12, {
        "wish_ball": ([0], 1), "wish_brush": ([1], 1), "wish_treat": ([2], 1),
        "ball": ([3, 4, 5, 6], 8), "fluff": ([7, 8, 9], 0),
    })


# =========================================================== Gehege-Deko
def tree(stage):
    """Kletterbaum mit Ästen und Plattformen; Stufe 1-3 wird größer, Stufe 3 mit Häuschen."""
    im = blank(32, 40)
    top = [22, 14, 6][stage - 1]
    # Stamm
    box(im, 14, top + 6, 17, 39, WOOD)
    box(im, 14, top + 6, 14, 39, WOOD_HI)
    box(im, 17, top + 6, 17, 39, WOOD_LO)
    box(im, 11, 37, 20, 39, WOOD)   # Wurzeln
    # Plattformen (Bretter) links und rechts
    plats = [(28, -1)] if stage == 1 else [(28, -1), (20, 1)] if stage == 2 else [(30, -1), (22, 1), (14, -1)]
    for (y, side) in plats:
        x0 = 6 if side < 0 else 17
        box(im, x0, y, x0 + 9, y + 1, WOOD_HI)
        box(im, x0, y + 2, x0 + 9, y + 2, WOOD_LO)
    # Seil mit Knoten (Stufe 2+)
    if stage >= 2:
        for y in range(top + 10, top + 22):
            px(im, 24, y, hexc("#e8d8a0"))
        px(im, 24, top + 22, hexc("#c8b070"))
    # Krone
    blob(im, 16, top + 3, 9 + stage, 5 + stage // 2, LEAF_LO)
    blob(im, 15, top + 2, 8 + stage, 4 + stage // 2, LEAF)
    blob(im, 13, top, 4, 2, LEAF_HI)
    for (x, y) in ((9, top + 3), (20, top + 1), (17, top + 5)):
        px(im, x, y, hexc("#ff9ad0"))   # Blüten
    if stage == 3:
        # kleines Vogelhäuschen
        box(im, 18, 10, 23, 14, WOOD_HI)
        box(im, 17, 9, 24, 9, hexc("#c84a4a"))
        px(im, 20, 12, HOLE); px(im, 21, 12, HOLE)
    return ring(im)


def cave(stage, night=False):
    """Kuschelhöhle: Erdhügel mit Moos, rundes Loch, Stroh; Stufe 2+ mit Blumen, 3 mit Laterne."""
    im = blank(32, 40)
    blob(im, 16, 37, 14, 10, SOIL)
    blob(im, 15, 35, 12, 8, SOIL_HI)
    blob(im, 13, 30, 7, 3, hexc("#5ab06a"))        # Moos-Dach
    blob(im, 16, 37.5, 6, 5, HOLE)
    box(im, 11, 38, 21, 39, hexc("#e8c860"))       # Stroh
    for x in (12, 15, 18, 20):
        px(im, x, 37, hexc("#ffe08a"))
    if night:
        for (x, y) in ((14, 35), (18, 35)):
            px(im, x, y, hexc("#ffe36a"))
    if stage >= 2:
        for (x, y, c) in ((5, 36, "#ff9ad0"), (26, 35, "#ffe36a"), (7, 34, "#c89aff")):
            px(im, x, y, hexc(c)); px(im, x, y + 1, GRASS)
    if stage >= 3:
        box(im, 27, 26, 27, 34, WOOD_LO)
        box(im, 26, 24, 28, 25, hexc("#ffe08a"))
        px(im, 27, 23, WOOD_LO)
    return ring(im)


def toybox():
    im = blank(32, 40)
    box(im, 9, 31, 22, 39, WOOD)
    box(im, 9, 31, 22, 32, WOOD_HI)
    box(im, 9, 35, 22, 35, WOOD_LO)
    box(im, 8, 30, 23, 30, WOOD_LO)
    # Spielzeug schaut heraus
    blob(im, 12, 29, 2.4, 2.4, hexc("#ff5a7a"))
    box(im, 16, 26, 17, 30, hexc("#7ac8ff"))
    blob(im, 20, 29, 2, 2, hexc("#ffe36a"))
    px(im, 15, 34, hexc("#ffe08a")); px(im, 16, 34, hexc("#ffe08a"))
    return ring(im)


def add_deco(sheets):
    fr = [tree(1), tree(2), tree(3), cave(1), cave(2), cave(3), cave(3, True), toybox()]
    sheets["zoo_deco"] = sheet(fr, 32, 40, {
        "tree_1": ([0], 1), "tree_2": ([1], 1), "tree_3": ([2], 1),
        "cave_1": ([3], 1), "cave_2": ([4], 1), "cave_3": ([5], 1), "cave_night": ([6], 1),
        "toybox": ([7], 1),
    })


def add_tiergarten3(sheets):
    add_new_animals(sheets)
    add_rescue(sheets)
    add_care(sheets)
    add_deco(sheets)
