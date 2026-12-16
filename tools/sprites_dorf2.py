"""Runde 11 (Polish "Dorf weiter verschönern"): Bäume, Friedhof, Tiergarten, Anlaufstellen.

Nur Optik. Alles in eigenen Sheets, die alten Fassungen bleiben als Rückfall im Spiel:

- `env_tree` (40x48, Boden = unterste Reihe, Mitte x 20): Dorfbäume in je 3 Varianten, 4 Bilder Wiegen im Wind.
  Namen `tree_0..2`, `tree_round_0..2`, `tree_blossom_0..2`. Laub nur in den Farben `leaf*`/`blossom*`, damit die
  Biom-Umfärbung (BIOME_LOOKS in src/data/surface.ts, Farbton 150-205 bzw. 295-345) weiter greift.
- `friedhof_bg` (80x44, Mitte x 40 = Mitte des Friedhofs): Trauerweide, Mauer mit Efeu, Eisenzaun, Torbogen,
  Gruft, Kiesweg, Rabe. Die Gräber, Laterne und Blumen zeichnet das Spiel davor.
- `zoo_bg` (136x48, Mitte x 68 = Mitte des Tiergartens): Stall mit Heuboden, Zaun, Torbogen (Schrift macht das
  Spiel), Hundehütte, Vogelhaus, Baum, Blumen. Teich, Heu und Krippe bleiben eigene Sprites davor.
- `env_spot` (32x48, Boden = unterste Reihe, Mitte x 16): woodpile (Unterstand, Hackklotz), garden_patch (Hochbeet,
  Vogelscheuche), notice_board / notice_board_fest, maypole (Kranz), signpost (Schild wackelt).

Wird von make_sprites.main() am Ende aufgerufen: add_dorf2(sheets).
"""
import math
import random

import make_sprites as M
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round9 import C, px, blend  # noqa: F401
import sprites_round13  # noqa: F401  (Lampen-, Teppich-, Stoff-Farben in der Palette)

K = "outline"


def R(img, x0, y0, x1, y1, c, a=255):
    col = C(c, a)
    for y in range(max(0, y0), min(img.height - 1, y1) + 1):
        for x in range(max(0, x0), min(img.width - 1, x1) + 1):
            img.putpixel((x, y), col)


def hline(img, x0, x1, y, c):
    R(img, x0, y, x1, y, c)


def vline(img, x, y0, y1, c):
    R(img, x, y0, x, y1, c)


def opaque(img, x, y):
    return 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] > 0


def sway(img, f, top, bottom, amp=1):
    """Wiegen im Wind: Zeilen oberhalb von `bottom` wandern seitlich, oben mehr als unten."""
    off = [0, 1, 0, -1][f % 4] * amp
    if off == 0:
        return img
    out = img.copy()
    for y in range(0, bottom):
        o = off if y < top + (bottom - top) * 0.55 else (off // 2 if amp > 1 else 0)
        if o == 0:
            continue
        row = [img.getpixel((x, y)) for x in range(img.width)]
        for x in range(img.width):
            sx = x - o
            out.putpixel((x, y), row[sx] if 0 <= sx < img.width else (0, 0, 0, 0))
    return out


# ------------------------------------------------------------------ Bäume
TW, TH = 40, 48
TG = TH - 1
LEAF = ("leaf_hi", "leaf", "leaf_lo", "#123034")        # Farbton 160-190: wird je Biom umgefärbt
LEAF_TOP = "#5aa88e"                                     # Glanz, Farbton ~160
BLOS = ("blossom_hi", "blossom", "blossom_lo", "#5a2a50")
BLOS_TOP = "#ffd2ea"


def trunk(img, x, y0, w=2, roots=True, seed=0):
    """Stamm mit Rinde, Licht von links, Wurzeln am Boden."""
    for y in range(y0, TG + 1):
        for k in range(w + 1):
            c = "wood_lo" if k == w else ("#7a5040" if k == 0 else "wood")
            px(img, x + k, y, c)
        if (y + seed) % 4 == 0:
            px(img, x + 1, y, "wood_lo")
    if roots:
        px(img, x - 1, TG, "wood"); px(img, x - 2, TG, "wood_lo")
        px(img, x + w + 1, TG, "wood_lo"); px(img, x + w + 2, TG, "wood_lo")
        px(img, x - 1, TG - 1, "#7a5040")


def canopy(img, blobs, cols, top_col, rng, light=(-0.6, -0.8), clumps=26):
    """Laubkrone aus Kugeln: Licht von links oben, Blattbüschel als helle Häkchen, dunkle Löcher."""
    hi, mid, lo, dk = cols
    w, h = img.width, img.height
    mask = {}
    for y in range(h):
        for x in range(w):
            best = None
            for (cx, cy, r) in blobs:
                d = math.hypot(x + .5 - cx, (y + .5 - cy) * 1.08) / r
                if d < 1 and (best is None or d < best[0]):
                    best = (d, cx, cy, r)
            if best:
                mask[(x, y)] = best
    if not mask:
        return
    ys = [y for (_, y) in mask]
    ytop, ybot = min(ys), max(ys)
    for (x, y), (d, cx, cy, r) in mask.items():
        nx, ny = (x + .5 - cx) / r, (y + .5 - cy) / r
        lam = -(nx * light[0] + ny * light[1]) * 0.8 + (1 - d) * 0.35 + rng.random() * 0.12
        g = (y - ytop) / max(1, ybot - ytop)            # unten dunkler (Eigenschatten)
        lam -= g * 0.35
        c = hi if lam > 0.55 else mid if lam > 0.12 else lo if lam > -0.35 else dk
        px(img, x, y, c)
    # Blattbüschel: kleine helle Häkchen oben links, dunkle unten rechts
    keys = sorted(mask)
    for _ in range(clumps):
        x, y = keys[rng.randrange(len(keys))]
        d, cx, cy, r = mask[(x, y)]
        up = (x - cx) + (y - cy) < 0
        c = hi if up else dk
        if (x + 1, y) in mask and (x, y - 1) in mask:
            px(img, x, y, c); px(img, x + 1, y, c if up else lo); px(img, x, y - 1, c if up else lo)
    for _ in range(clumps // 3):
        x, y = keys[rng.randrange(len(keys))]
        if mask[(x, y)][0] < .8 and y < ytop + (ybot - ytop) * .55:
            px(img, x, y, top_col)


def finish(img):
    outline(img)
    return img


def pine(v, f):
    img = blank(TW, TH)
    rng = random.Random(100 + v)
    tall = [0, 4, -3][v]
    top = 6 - tall
    trunk(img, 19, TG - 6, w=1, seed=v)
    tiers = 5 if v != 2 else 4
    span = TG - 5 - top
    layer = blank(TW, TH)
    for i in reversed(range(tiers)):
        y0 = int(top + i * span / (tiers + 0.6))
        y1 = y0 + int(span / tiers * 1.55)
        hw = 3 + i * (13 - tiers) // 3 + (1 if v == 1 else 0)
        for y in range(int(y0), min(TG - 4, y1) + 1):
            q = (y - y0) / max(1, y1 - y0)
            ww = int(hw * q ** 0.85) + 1
            # gezackter Rand: Zweigspitzen hängen leicht
            jag = 1 if (y + i) % 3 == 0 and q > .5 else 0
            for x in range(20 - ww - jag, 20 + ww + jag):
                s = (x - 20) / max(1, ww)
                c = LEAF[0] if s < -0.45 and q < .8 else LEAF[1] if s < 0.3 else LEAF[2]
                if q > .8:
                    c = LEAF[3] if s > -0.5 else LEAF[2]
                elif q > .68 and s > 0:
                    c = LEAF[3]
                px(layer, x, y, c)
            if q < .3 and (y % 2 == 0):
                px(layer, 19 - ww // 2, y, LEAF_TOP)
    # Zweig-Linien: dunkle Striche quer durch die Lagen
    for _ in range(18):
        y = rng.randint(top + 4, TG - 6)
        x = rng.randint(12, 27)
        if opaque(layer, x, y) and opaque(layer, x + 2, y + 1):
            px(layer, x, y, LEAF[2]); px(layer, x + 1, y + 1, LEAF[2])
    # Spitze
    px(layer, 19, top - 1, LEAF[1]); px(layer, 20, top - 1, LEAF[0]); px(layer, 20, top - 2, LEAF[0])
    if v == 0:      # Zapfen
        for (x, y) in ((15, 27), (24, 33), (18, 37)):
            px(layer, x, y, "toast"); px(layer, x, y + 1, "toast_lo")
    layer = sway(layer, f, top, TG - 10)
    img.alpha_composite(layer)
    finish(img)
    if v == 1:      # Vogelhäuschen am Stamm
        R(img, 21, TG - 12, 24, TG - 9, "toast"); px(img, 22, TG - 11, K)
        hline(img, 20, 25, TG - 13, "roof"); hline(img, 21, 24, TG - 14, "roof_hi")
        px(img, 22, TG - 8, "wood_lo")
    if v == 2:      # kleine Laterne an einem Ast (warm, bleibt im Biom gleich)
        lx = 11 + [0, 1, 0, -1][f % 4]
        vline(img, lx, 30, 32, "metal_lo")
        R(img, lx - 1, 33, lx + 1, 35, "lamp"); px(img, lx, 34, "lamp_hi"); hline(img, lx - 1, lx + 1, 36, "metal_lo")
    return img


def round_tree(v, f, blossom=False):
    img = blank(TW, TH)
    rng = random.Random((200 if blossom else 300) + v)
    cols, topc = (BLOS, BLOS_TOP) if blossom else (LEAF, LEAF_TOP)
    shapes = [
        [(20, 18, 11), (12, 23, 7), (28, 22, 7.5), (16, 11, 6.5), (25, 12, 6), (20, 26, 7)],
        [(20, 16, 9), (13, 21, 7.5), (27, 21, 8), (20, 9, 6), (20, 25, 7.5), (33, 24, 4)],
        [(19, 20, 10), (11, 24, 6), (27, 25, 6.5), (14, 14, 6), (24, 13, 6.5), (19, 8, 4.5)],
    ]
    blobs = shapes[v]
    blobs = [(x, y + (7 if blossom else 5), r * (0.95 if blossom else 1)) for (x, y, r) in blobs]
    ytrunk = int(max(y + r * .6 for (x, y, r) in blobs))
    trunk(img, 18 + (v == 2), min(ytrunk, TG - 8), w=3, seed=v)
    # Astgabel, die unten aus der Krone schaut
    for k in range(4):
        px(img, 17 - k, ytrunk - 1 - k, "wood"); px(img, 22 + k, ytrunk - 1 - k, "wood_lo")
    layer = blank(TW, TH)
    canopy(layer, blobs, cols, topc, rng, clumps=34)
    if blossom:     # weiße Blütenpunkte und dunkle Zweige
        keys = [(x, y) for y in range(TH) for x in range(TW) if opaque(layer, x, y)]
        for _ in range(20):
            x, y = keys[rng.randrange(len(keys))]
            px(layer, x, y, "white" if rng.random() < .4 else BLOS_TOP)
    if not blossom and v == 1:      # Äpfel
        for (x, y) in ((13, 22), (24, 26), (28, 18), (17, 27), (21, 15)):
            if opaque(layer, x, y):
                px(layer, x, y, "berry"); px(layer, x + 1, y, "berry_lo"); px(layer, x, y - 1, "berry_hi")
    top = min(y - r for (x, y, r) in blobs)
    layer = sway(layer, f, int(top), int(ytrunk - 4))
    tmp = blank(TW, TH)
    tmp.alpha_composite(layer)
    outline(tmp)
    img.alpha_composite(tmp)
    if not blossom and v == 2:      # Schaukel am Ast
        sx = 27
        vline(img, sx, ytrunk - 2, TG - 6, "pale_lo"); vline(img, sx + 5, ytrunk - 2, TG - 6, "pale_lo")
        hline(img, sx - 1, sx + 6, TG - 5, "toast"); hline(img, sx - 1, sx + 6, TG - 4, "toast_lo")
    if not blossom and v == 0:      # Pilze am Fuß
        for (x, c) in ((14, "berry"), (25, "toast_hi")):
            px(img, x, TG, "pale_hi"); hline(img, x - 1, x + 1, TG - 1, c); px(img, x, TG - 2, c)
            px(img, x - 1, TG - 1, "white")
    if blossom and v == 2:          # Papierlaternen
        for (x, y, k) in ((12, ytrunk - 3, 0), (28, ytrunk - 1, 1)):
            vline(img, x, y - 2, y, "pale_lo")
            R(img, x - 1, y + 1, x + 1, y + 3, ("lamp", "rug_hi")[k]); px(img, x, y + 2, "lamp_hi")
    if blossom:                     # fallende Blütenblätter
        for k in range(3):
            fx = (7 + k * 11 + f * 3) % TW
            fy = ytrunk - 2 + ((f * 4 + k * 7) % (TG - ytrunk))
            if not opaque(img, fx, fy):
                px(img, fx, fy, BLOS[0] if k % 2 else "white", 230)
    return img


def add_trees(sheets):
    frames, anims = [], {}
    for name, fn in (("tree", lambda v, f: pine(v, f)), ("tree_round", lambda v, f: round_tree(v, f)),
                     ("tree_blossom", lambda v, f: round_tree(v, f, True))):
        for v in range(3):
            anims[f"{name}_{v}"] = (list(range(len(frames), len(frames) + 4)), 2)
            frames += [fn(v, f) for f in range(4)]
    sheets["env_tree"] = sheet(frames, TW, TH, anims)


# ------------------------------------------------------------------ Friedhof
FW, FH = 80, 44
FG = FH - 1
FC = 40   # Mitte


def willow(img, x, f):
    """Trauerweide mit hängenden Zweigen, die im Wind schwingen."""
    rng = random.Random(77)
    trunk_top = FG - 22
    for y in range(trunk_top, FG + 1):
        bend = round(math.sin((y - trunk_top) / 7) * 1.2)
        for k in range(4):
            px(img, x + bend + k, y, ("#7a5040", "wood", "wood", "wood_lo")[k])
        if y % 3 == 0:
            px(img, x + bend + 1, y, "wood_lo")
    px(img, x - 1, FG, "wood"); px(img, x + 4, FG, "wood_lo"); px(img, x + 5, FG, "wood_lo")
    layer = blank(FW, FH)
    canopy(layer, [(x + 2, trunk_top - 3, 9), (x - 5, trunk_top + 1, 6), (x + 9, trunk_top + 1, 6.5)],
           ("#6aa886", "#457e68", "#2e5a50", "#1a3a38"), "#9ad0aa", rng, clumps=14)
    # hängende Zweige
    for i in range(16):
        bx = x - 10 + i * 1.6 + rng.random()
        ln = 10 + rng.randint(0, 10) - abs(i - 8) // 2
        sw = [0, 1, 0, -1][(f + i // 5) % 4]
        for k in range(ln):
            yy = trunk_top - 2 + k
            xx = int(bx + (sw if k > ln // 2 else 0))
            px(layer, xx, yy, "#6aa886" if k % 4 == 0 else "#457e68" if i % 2 else "#2e5a50")
    tmp = blank(FW, FH)
    tmp.alpha_composite(layer)
    outline(tmp)
    img.alpha_composite(tmp)


def friedhof(f):
    img = blank(FW, FH)
    # Kiesweg vom Tor nach vorne
    for y in range(FG - 2, FG + 1):
        for x in range(FC + 1, FC + 12):
            px(img, x, y, "ash_hi" if (x * 3 + y) % 5 == 0 else "ash")
    # niedrige Bruchsteinmauer hinten mit Efeu
    my = FG - 6
    for x in range(FC - 24, FC + 34):
        for y in range(my, FG - 2):
            c = "stone" if (x // 3 + y // 2) % 2 else "stone_lo"
            if (x + y * 2) % 7 == 0:
                c = "stone_hi"
            px(img, x, y, c)
        px(img, x, my - 1, "stone_hi" if x % 4 else "stone")
    for x in range(FC - 24, FC + 34, 5):          # Efeu
        for k in range((x * 7) % 4 + 1):
            px(img, x + (k % 2), my + k, "grass" if k % 2 else "grass_lo")
        px(img, x, my - 1, "grass_hi")
    # Eisenzaun auf der Mauer
    for x in range(FC - 22, FC + 33, 3):
        if FC + 1 <= x <= FC + 11:
            continue
        vline(img, x, my - 7, my - 2, "coal_hi"); px(img, x, my - 8, "metal")
    hline(img, FC - 22, FC, my - 5, "coal_hi"); hline(img, FC + 12, FC + 33, my - 5, "coal_hi")
    # Torbogen (Lychgate) mit kleinem Dach
    gx0, gx1 = FC + 1, FC + 11
    for x in (gx0, gx1):
        R(img, x - 1, FG - 18, x, FG - 2, "stone_lo"); vline(img, x - 1, FG - 18, FG - 2, "stone_hi")
    for x in range(gx0 - 3, gx1 + 4):
        yy = FG - 21 + abs(x - (gx0 + gx1) // 2) // 4
        px(img, x, yy, "roof_lo"); px(img, x, yy - 1, "roof"); px(img, x, yy - 2, "roof_hi" if x % 2 else "roof")
    hline(img, gx0, gx1, FG - 18, "wood")
    # Gittertor halb offen
    for x in range(gx0 + 1, gx0 + 5):
        vline(img, x * 1, FG - 14, FG - 2, "coal_hi" if x % 2 else "coal")
    hline(img, gx0 + 1, gx0 + 4, FG - 10, "coal_hi")
    px(img, (gx0 + gx1) // 2, FG - 24, "metal_hi"); vline(img, (gx0 + gx1) // 2, FG - 23, FG - 22, "metal")
    # Gruft rechts hinten
    cx0, cx1 = FC + 20, FC + 33
    R(img, cx0, FG - 17, cx1, FG - 3, "stone")
    for y in range(FG - 17, FG - 2, 3):
        hline(img, cx0, cx1, y, "stone_lo")
    vline(img, cx0, FG - 17, FG - 3, "stone_hi")
    for x in range(cx0 - 1, cx1 + 2):
        yy = FG - 18 - min(x - cx0 + 1, cx1 + 1 - x) // 2
        vline(img, x, yy, FG - 18, "stone_dk" if x > (cx0 + cx1) // 2 else "stone_lo")
        px(img, x, yy, "stone_hi")
    R(img, cx0 + 4, FG - 11, cx1 - 4, FG - 3, "obs_lo")
    vline(img, (cx0 + cx1) // 2, FG - 11, FG - 3, "coal")
    px(img, (cx0 + cx1) // 2, FG - 25, "pearl"); vline(img, (cx0 + cx1) // 2, FG - 24, FG - 22, "pearl_lo")
    hline(img, (cx0 + cx1) // 2 - 1, (cx0 + cx1) // 2 + 1, FG - 23, "pearl_lo")
    for x in range(cx0, cx1 + 1, 2):              # Moos auf dem Dach
        if x % 4 == 0:
            px(img, x, FG - 17, "grass_lo")
    # Kerzen vor der Gruft
    for k, x in enumerate((cx0 + 2, cx1 - 2)):
        px(img, x, FG - 3, "pale"); px(img, x, FG - 4, "pale_hi")
        px(img, x, FG - 5, ("lamp", "lamp_hi", "torch", "lamp_hi")[(f + k) % 4])
    willow(img, FC - 30, f)
    # Rabe auf dem Zaun (blinzelt, hüpft)
    rx, ry = FC - 12 + (1 if f == 2 else 0), my - 9 - (1 if f == 2 else 0)
    R(img, rx, ry, rx + 2, ry + 1, "coal"); px(img, rx + 3, ry, "coal"); px(img, rx + 3, ry - 1, "coal")
    px(img, rx + 4, ry - 1, "gold_lo"); px(img, rx - 1, ry + 1, "coal")
    px(img, rx + 3, ry - 1, "coal" if f == 3 else "white")
    # Gras und Unkraut am Boden
    for x in range(FC - 34, FC + 36, 3):
        if not (FC + 1 <= x <= FC + 11):
            px(img, x, FG - 1, "grass_hi" if x % 2 else "grass"); px(img, x, FG, "grass_lo")
    return img


# ------------------------------------------------------------------ Tiergarten
ZW, ZH = 136, 48
ZG = ZH - 1
ZC = 68


def zoo(f):
    img = blank(ZW, ZH)
    rng = random.Random(9)
    # Baum hinten rechts (Laub fest grün, Tiere sitzen darunter)
    trunk_x = ZC + 30
    for y in range(ZG - 14, ZG + 1):
        R(img, trunk_x, y, trunk_x + 2, y, "wood"); px(img, trunk_x, y, "#7a5040"); px(img, trunk_x + 2, y, "wood_lo")
    layer = blank(ZW, ZH)
    canopy(layer, [(trunk_x + 1, ZG - 24, 10), (trunk_x - 8, ZG - 19, 6.5), (trunk_x + 10, ZG - 19, 7), (trunk_x + 2, ZG - 32, 6)],
           ("grass_hi", "grass", "grass_lo", "#1f4a40"), "#bff0b0", rng, clumps=26)
    layer = sway(layer, f, ZG - 38, ZG - 16)
    outline(layer)
    img.alpha_composite(layer)
    # Stall links: Holz, rotes Dach, Heuboden, Tor
    sx0, sx1 = 7, 33
    R(img, sx0, ZG - 18, sx1, ZG, "brick")
    for x in range(sx0, sx1 + 1, 3):
        vline(img, x, ZG - 18, ZG, "brick_lo")
    vline(img, sx0, ZG - 18, ZG, "brick_hi")
    # weiße Balken-Kreuze am Tor
    R(img, sx0 + 8, ZG - 11, sx0 + 20, ZG, "brick_lo")
    for k in range(12):
        px(img, sx0 + 8 + k, ZG - 11 + k * 11 // 12, "pale_hi"); px(img, sx0 + 20 - k, ZG - 11 + k * 11 // 12, "pale_hi")
    R(img, sx0 + 8, ZG - 12, sx0 + 20, ZG - 12, "pale_hi"); vline(img, sx0 + 8, ZG - 11, ZG, "pale_hi"); vline(img, sx0 + 20, ZG - 11, ZG, "pale_hi")
    # Dach (spitz) mit Heuluke
    for x in range(sx0 - 2, sx1 + 3):
        h = 10 - abs(x - (sx0 + sx1) // 2) * 10 // ((sx1 - sx0) // 2 + 2)
        for y in range(ZG - 18 - h, ZG - 18):
            px(img, x, y, "roof" if (x + y) % 3 else "roof_lo")
        px(img, x, ZG - 19 - h, "roof_hi")
    R(img, 17, ZG - 25, 23, ZG - 20, "wood_lo")
    for x in range(17, 24):
        px(img, x, ZG - 20 - (x * 7 % 3), "khaki_hi" if x % 2 else "khaki")
    px(img, 20, ZG - 28, "metal_hi"); vline(img, 20, ZG - 27, ZG - 26, "metal")   # Wetterhahn-Stange
    hline(img, 18, 22, ZG - 29, "gold"); px(img, 22, ZG - 30, "gold_hi")
    # Fenster mit Licht
    R(img, sx0 + 22, ZG - 15, sx0 + 24, ZG - 12, "lamp"); px(img, sx0 + 22, ZG - 15, "lamp_hi")
    # Zaun hinten über die ganze Breite (zwei Latten), am Stall und Tor unterbrochen
    for x in range(sx1 + 2, ZW - 6):
        if ZC - 17 <= x <= ZC + 17:
            continue
        if (x - sx1) % 6 == 0:
            R(img, x, ZG - 12, x + 1, ZG, "toast"); px(img, x, ZG - 13, "toast_hi"); px(img, x + 1, ZG - 13, "toast_hi")
        px(img, x, ZG - 10, "toast_hi" if x % 5 else "toast"); px(img, x, ZG - 5, "toast" if x % 4 else "toast_lo")
    # Torbogen in der Mitte: zwei Pfosten, Brett (Schrift vom Spiel), Blumenranken
    for x in (ZC - 16, ZC + 14):
        R(img, x, ZG - 26, x + 2, ZG, "toast"); vline(img, x, ZG - 26, ZG, "toast_hi"); vline(img, x + 2, ZG - 26, ZG, "toast_lo")
        for y in range(ZG - 24, ZG, 3):
            px(img, x + (y // 3) % 3, y, "grass" if y % 2 else "grass_hi")
        px(img, x + 1, ZG - 18, "pink_hi"); px(img, x + 1, ZG - 9, "gold_hi")
    R(img, ZC - 14, ZG - 28, ZC + 13, ZG - 20, "toast_hi")
    R(img, ZC - 13, ZG - 27, ZC + 12, ZG - 21, "khaki_hi")
    hline(img, ZC - 14, ZC + 13, ZG - 20, "toast_lo")
    for x in range(ZC - 17, ZC + 18):     # kleines Dach über dem Brett
        yy = ZG - 30 - (1 if abs(x - ZC) < 10 else 0)
        px(img, x, yy, "roof2_hi" if x % 2 else "roof2"); px(img, x, yy + 1, "roof2_lo")
    # Pfotenabdruck-Symbole links/rechts aufs Brett
    for x in (ZC - 12, ZC + 10):
        px(img, x, ZG - 23, "toast_lo"); px(img, x + 1, ZG - 23, "toast_lo")
        px(img, x - 1, ZG - 25, "toast_lo"); px(img, x + 2, ZG - 25, "toast_lo")
    # Hundehütte rechts vom Tor
    hx = ZC + 18
    R(img, hx, ZG - 7, hx + 9, ZG, "cloth")
    vline(img, hx, ZG - 7, ZG, "cloth_hi")
    R(img, hx + 3, ZG - 4, hx + 6, ZG, "obs_lo")
    for x in range(hx - 1, hx + 11):
        yy = ZG - 8 - (4 - abs(x - hx - 5)) if abs(x - hx - 5) < 5 else ZG - 8
        vline(img, x, yy, ZG - 8, "roof"); px(img, x, yy, "roof_hi")
    hline(img, hx + 3, hx + 6, ZG - 6, "gold_hi")
    # Vogelhaus auf Stange links vom Tor
    bx = ZC - 26
    vline(img, bx + 2, ZG - 16, ZG, "wood")
    R(img, bx, ZG - 21, bx + 4, ZG - 17, "pale"); px(img, bx + 2, ZG - 19, K)
    for x in range(bx - 1, bx + 6):
        px(img, x, ZG - 22 - (2 - abs(x - bx - 2)) if abs(x - bx - 2) < 3 else ZG - 22, "roof2")
    if f in (1, 2):     # Vögelchen sitzt auf dem Dach
        px(img, bx + 3, ZG - 25, "sky_hi"); px(img, bx + 4, ZG - 25, "sky"); px(img, bx + 5, ZG - 25, "gold")
    # Wasserpumpe
    px_ = ZC + 52
    R(img, px_, ZG - 9, px_ + 2, ZG, "metal_lo"); vline(img, px_, ZG - 9, ZG, "metal")
    hline(img, px_ - 2, px_ + 2, ZG - 10, "metal"); hline(img, px_ + 3, px_ + 4, ZG - 7, "metal_lo")
    lever = [ZG - 12, ZG - 11, ZG - 12, ZG - 13][f]
    px(img, px_ - 2, lever, "metal_hi"); px(img, px_ - 3, lever - 1, "metal_hi")
    R(img, px_ + 2, ZG - 2, px_ + 7, ZG, "toast"); hline(img, px_ + 3, px_ + 6, ZG - 2, "sky_lo")
    if f % 2 == 0:
        px(img, px_ + 4, ZG - 5, "sky_hi")
    # Blumen und Grasbüschel am Boden
    for x in range(5, ZW - 5, 4):
        c = ("pink_hi", "gold_hi", "sky_hi", "violet_hi", "white")[(x * 7) % 5]
        if (x * 13) % 3 == 0 and not (ZC - 13 <= x <= ZC + 12):
            px(img, x, ZG - 2, c); px(img, x, ZG - 1, "grass_lo")
        else:
            px(img, x, ZG, "grass_hi")
    return img


# ------------------------------------------------------------------ Anlaufstellen
SW, SH = 32, 48
SG = SH - 1
SCX = 16


def woodpile(f):
    """Unterstand mit Schindeldach, Hackklotz mit Axt; die Scheite legt das Spiel davor."""
    img = blank(SW, SH)
    x0, x1 = SCX - 13, SCX + 13
    for x in (x0, x1):
        R(img, x, SG - 13, x + 1, SG, "wood"); px(img, x, SG - 13, "#7a5040")
    for x in range(x0 - 2, x1 + 4):
        yy = SG - 16 + (x - x0 + 2) * 3 // (x1 - x0 + 6)
        vline(img, x, yy - 1, yy + 1, "roof2" if x % 3 else "roof2_lo"); px(img, x, yy - 2, "roof2_hi")
    R(img, x0 + 2, SG - 12, x1 - 1, SG, "wood_lo", 140)
    # Laterne unterm Dach
    lx = x1 - 3
    vline(img, lx, SG - 13, SG - 12, "metal_lo")
    R(img, lx - 1, SG - 11, lx + 1, SG - 9, ("lamp", "lamp_hi", "lamp", "lamp_lo")[f]); hline(img, lx - 1, lx + 1, SG - 8, "metal_lo")
    # Hackklotz und Axt links
    hx = x0 - 1
    R(img, hx, SG - 3, hx + 4, SG, "wood"); hline(img, hx, hx + 4, SG - 4, "toast_hi"); px(img, hx + 2, SG - 4, "toast")
    vline(img, hx + 3, SG - 9, SG - 5, "toast")
    R(img, hx + 1, SG - 10, hx + 3, SG - 9, "metal_hi"); px(img, hx + 1, SG - 8, "metal")
    # Säge an der Wand
    hline(img, x0 + 6, x0 + 14, SG - 11, "metal");
    for x in range(x0 + 6, x0 + 15, 2):
        px(img, x, SG - 10, "metal_lo")
    R(img, x0 + 15, SG - 12, x0 + 16, SG - 10, "toast")
    # Späne
    for k, x in enumerate((hx + 6, hx + 8, hx - 1)):
        px(img, x, SG, "khaki_hi" if (k + f) % 2 else "khaki")
    return img


def garden_patch(f):
    img = blank(SW, SH)
    # Hochbeet
    R(img, 2, SG - 4, 29, SG, "toast"); hline(img, 2, 29, SG - 4, "toast_hi"); vline(img, 2, SG - 4, SG, "toast_hi")
    for x in range(3, 29, 7):
        vline(img, x + 6, SG - 3, SG, "toast_lo")
    R(img, 3, SG - 5, 28, SG - 5, "dirt_lo")
    # Gemüse: Kohl, Möhren, Kürbis, Salat
    for k, x in enumerate(range(4, 28, 4)):
        kind = k % 4
        if kind == 0:
            R(img, x, SG - 8, x + 2, SG - 6, "clover"); px(img, x + 1, SG - 8, "clover_hi"); px(img, x, SG - 6, "clover_lo")
        elif kind == 1:
            px(img, x + 1, SG - 6, "clay"); vline(img, x + 1, SG - 9, SG - 7, "grass_hi"); px(img, x, SG - 8, "grass")
        elif kind == 2:
            R(img, x, SG - 8, x + 2, SG - 6, "clay"); px(img, x, SG - 8, "clay_hi"); px(img, x + 1, SG - 9, "grass")
        else:
            R(img, x, SG - 7, x + 2, SG - 6, "grass_hi"); px(img, x + 1, SG - 8, "clover_hi")
    # Vogelscheuche hinten links
    sx = 9
    vline(img, sx, SG - 26, SG - 5, "wood"); hline(img, sx - 6, sx + 6, SG - 20, "wood")
    R(img, sx - 2, SG - 30, sx + 2, SG - 26, "khaki_hi"); px(img, sx - 1, SG - 28, K); px(img, sx + 1, SG - 28, K)
    hline(img, sx - 4, sx + 4, SG - 31, "toast"); R(img, sx - 2, SG - 34, sx + 2, SG - 32, "toast_lo")
    R(img, sx - 3, SG - 25, sx + 3, SG - 15, "cloth"); vline(img, sx, SG - 25, SG - 15, "cloth_lo")
    hline(img, sx - 3, sx + 3, SG - 20, "rug")
    arm = [0, 1, 0, 0][f]
    for x in (sx - 6, sx + 6):
        px(img, x, SG - 20 + arm, "khaki_hi"); px(img, x, SG - 19 + arm, "khaki")
    if f == 3:      # Krähe landet kurz
        px(img, sx + 5, SG - 22, "coal"); px(img, sx + 6, SG - 22, "coal"); px(img, sx + 7, SG - 23, "gold_lo")
    # Gießkanne rechts
    gx = 25
    R(img, gx, SG - 10, gx + 3, SG - 7, "sky_lo"); px(img, gx, SG - 10, "sky"); hline(img, gx - 2, gx - 1, SG - 10, "sky_lo")
    px(img, gx + 1, SG - 11, "sky_lo"); px(img, gx + 2, SG - 11, "sky_lo")
    return img


def notice_board(f, fest=False):
    img = blank(SW, SH)
    x0, x1 = SCX - 8, SCX + 7
    for x in (x0, x1):
        R(img, x, SG - 18, x + 1, SG, "wood"); px(img, x, SG - 18, "#7a5040")
    R(img, x0, SG - 17, x1 + 1, SG - 6, "toast_lo")
    R(img, x0 + 1, SG - 16, x1, SG - 7, "toast")
    for x in range(x0 - 2, x1 + 4):
        yy = SG - 19 - (2 - abs(x - SCX) // 4 if abs(x - SCX) < 8 else 0)
        vline(img, x, yy, SG - 18, "roof"); px(img, x, yy, "roof_hi")
    # Zettel
    papers = [(x0 + 2, SG - 15, 4, 5, "pale_hi"), (x0 + 7, SG - 14, 4, 4, "white"), (x0 + 11, SG - 16, 3, 6, "pale"),
              (x0 + 3, SG - 9, 5, 2, "gold_hi" if fest else "sky_hi")]
    for (x, y, w, h, c) in papers:
        R(img, x, y, x + w - 1, y + h - 1, c)
        px(img, x + w // 2, y, "berry")
        for yy in range(y + 2, y + h, 2):
            hline(img, x + 1, x + w - 2, yy, "pale_lo")
    flap = (x0 + 11 + (1 if f % 2 else 0), SG - 10)
    px(img, flap[0], flap[1], "pale")
    if fest:        # Girlande
        for x in range(x0 - 1, x1 + 3):
            yy = SG - 18 + int(math.sin((x - x0) / 15 * math.pi) * 2)
            px(img, x, yy, ("pink", "gold", "sky", "clover")[(x + f) % 4])
    return img


def maypole(f):
    img = blank(SW, SH)
    vline(img, SCX, 6, SG, "khaki_hi"); vline(img, SCX + 1, 6, SG, "khaki")
    for y in range(8, SG, 4):                 # Spiralband
        px(img, SCX, y, "rug_hi"); px(img, SCX + 1, y + 1, "rug")
    # Kranz oben mit Blumen
    for k in range(16):
        a = k / 16 * math.pi * 2
        x = SCX + round(math.cos(a) * 6); y = 7 + round(math.sin(a) * 1.5)
        px(img, x, y, "grass" if k % 2 else "grass_hi")
        if k % 4 == f % 4:
            px(img, x, y - 1, ("pink_hi", "gold_hi", "sky_hi", "white")[k % 4])
    px(img, SCX, 4, "gold_hi"); px(img, SCX + 1, 4, "gold"); px(img, SCX, 3, "gold_hi")
    # Steinsockel
    R(img, SCX - 3, SG - 2, SCX + 4, SG, "stone"); hline(img, SCX - 3, SCX + 4, SG - 2, "stone_hi")
    return img


def signpost(f):
    img = blank(SW, SH)
    R(img, SCX - 1, SG - 24, SCX + 1, SG, "wood"); vline(img, SCX - 1, SG - 24, SG, "#7a5040")
    px(img, SCX, SG - 25, "wood_lo")
    w = [0, 1, 0, -1][f]

    def sign(y, d, c, cl, dx=0):
        xa = SCX + 2 if d > 0 else SCX - 11
        R(img, xa + dx, y, xa + 9 + dx, y + 4, c)
        hline(img, xa + dx, xa + 9 + dx, y + 4, cl)
        tip = xa + 10 + dx if d > 0 else xa - 1 + dx
        R(img, tip, y + 1, tip, y + 3, c); px(img, tip + d, y + 2, c)
        hline(img, xa + 2 + dx, xa + 7 + dx, y + 2, "pale_hi")
        px(img, xa + (1 if d > 0 else 8) + dx, y + 1, "metal")
    sign(SG - 23, 1, "toast_hi", "toast_lo", w)
    sign(SG - 16, -1, "toast", "toast_lo")
    sign(SG - 9, 1, "violet_lo", "violet_dk")
    # Blumenbüschel am Fuß
    for x, c in ((SCX - 4, "pink_hi"), (SCX + 3, "gold_hi"), (SCX + 5, "sky_hi")):
        px(img, x, SG, "grass_lo"); px(img, x, SG - 1, "grass"); px(img, x, SG - 2, c)
    return img


def add_spots(sheets):
    frames, anims = [], {}
    for name, fn in (("woodpile", woodpile), ("garden_patch", garden_patch), ("notice_board", notice_board),
                     ("notice_board_fest", lambda f: notice_board(f, True)), ("maypole", maypole), ("signpost", signpost)):
        outl = name not in ("maypole",)
        anims[name] = (list(range(len(frames), len(frames) + 4)), 2)
        for f in range(4):
            img = fn(f)
            if outl:
                outline(img)
            frames.append(img)
    sheets["env_spot"] = sheet(frames, SW, SH, anims)


# ------------------------------------------------------------------ Förderturm über dem Schacht
FTW, FTH = 112, 84
FTG = FTH - 1
FTC = 56


def beam(img, x0, y0, x1, y1, c, c2=None):
    """Balken (2 px breit) von (x0,y0) nach (x1,y1); c2 = zweite, dunklere Spur."""
    n = max(abs(x1 - x0), abs(y1 - y0)) or 1
    for i in range(n + 1):
        x = round(x0 + (x1 - x0) * i / n); y = round(y0 + (y1 - y0) * i / n)
        px(img, x, y, c); px(img, x + 1, y, c2 or c)


def sheave(img, cx, cy, r, f, rim="metal", spoke="metal_lo", hub="metal_hi"):
    for a in range(0, 360, 6):
        t = math.radians(a)
        px(img, round(cx + r * math.cos(t)), round(cy + r * math.sin(t)), rim)
        px(img, round(cx + (r - 1) * math.cos(t)), round(cy + (r - 1) * math.sin(t)), "metal_lo" if a % 24 else rim)
    for k in range(3):
        t = math.radians(k * 60 + f * 15)
        for d in range(-(r - 2), r - 1):
            px(img, round(cx + d * math.cos(t)), round(cy + d * math.sin(t)), spoke)
    R(img, cx - 1, cy - 1, cx + 1, cy + 1, hub); px(img, cx, cy, "outline")


def shaft_tower(f):
    """Großer Förderturm: zwei Stützen mit Kreuzstreben, Bühne mit Geländer, Seilscheiben (drehen sich),
    Dach mit Glocke, Laternen, Schild, Bretterkranz um die Öffnung. Die Öffnung selbst bleibt frei."""
    img = blank(FTW, FTH)
    top = FTG - 52           # Querträger unter den Scheiben
    deck = FTG - 30
    # Stützen: von den Rändern der Öffnung schräg nach innen
    for side in (-1, 1):
        xb, xt = FTC + side * 38, FTC + side * 18
        beam(img, xb - (1 if side > 0 else 0), FTG, xt, top, "toast", "toast_lo")
        beam(img, xb - (1 if side > 0 else 0) - side * 3, FTG, xt - side * 3, top, "wood", "wood_lo")
        # Fußplatte aus Stein
        R(img, xb - 4, FTG - 2, xb + 3, FTG, "stone"); hline(img, xb - 4, xb + 3, FTG - 2, "stone_hi")
    # Kreuzstreben zwischen den Stützen (zwei Felder unter der Bühne, eins darüber)
    def leg_x(side, y):
        q = (FTG - y) / (FTG - top)
        return round(FTC + side * (38 - 20 * q))
    for (ya, yb) in ((FTG - 6, deck + 2), (deck - 2, top + 2)):
        for side in (-1, 1):
            beam(img, leg_x(-side, ya), ya, leg_x(side, yb), yb, "wood_lo")
        if ya < FTG - 10:
            hline(img, leg_x(-1, ya), leg_x(1, ya), ya, "wood")
    # Bühne mit Geländer
    R(img, leg_x(-1, deck) - 6, deck, leg_x(1, deck) + 6, deck + 2, "toast"); hline(img, leg_x(-1, deck) - 6, leg_x(1, deck) + 6, deck, "toast_hi")
    for x in range(leg_x(-1, deck) - 6, leg_x(1, deck) + 7, 4):
        vline(img, x, deck - 5, deck - 1, "wood")
    hline(img, leg_x(-1, deck) - 6, leg_x(1, deck) + 6, deck - 5, "toast")
    # Kopf: Querträger, zwei Seilscheiben, Dach mit Glocke
    R(img, FTC - 22, top - 2, FTC + 22, top, "toast"); hline(img, FTC - 22, FTC + 22, top - 2, "toast_hi")
    sheave(img, FTC - 9, top - 9, 8, f)
    sheave(img, FTC + 9, top - 9, 8, (f + 2) % 4)
    for x in range(FTC - 24, FTC + 25):
        yy = top - 19 - (7 - abs(x - FTC) * 7 // 25)
        vline(img, x, yy, yy + 3, "roof" if x % 3 else "roof_lo"); px(img, x, yy, "roof_hi")
        if abs(x - FTC) in (10, 18):
            vline(img, x, yy + 4, top - 2, "wood")
    R(img, FTC - 3, top - 31, FTC + 3, top - 27, "wood"); px(img, FTC, top - 32, "gold_hi")
    bell = [0, 1, 0, -1][f]
    R(img, FTC - 1 + bell, top - 30, FTC + 1 + bell, top - 28, "gold"); px(img, FTC + bell, top - 27, "gold_lo")
    # Seile von den Scheiben in den Schacht
    for x in (FTC - 1, FTC + 1):
        vline(img, x, top - 9, FTG - 2, "pale_lo")
    for k, y in enumerate(range(top - 4, FTG - 2, 5)):
        px(img, FTC - 1, y + (f + k) % 2, "pale")
    # Schild an der Bühne (Spitzhacke und Krümel)
    sx = FTC
    R(img, sx - 9, deck + 4, sx + 9, deck + 11, "toast_hi"); R(img, sx - 8, deck + 5, sx + 8, deck + 10, "khaki_hi")
    for i in range(5):
        px(img, sx - 4 + i, deck + 9 - i, "wood"); px(img, sx + 4 - i, deck + 9 - i, "metal_lo")
    hline(img, sx - 6, sx - 3, deck + 5, "metal"); hline(img, sx + 3, sx + 6, deck + 5, "wood")
    vline(img, sx - 9, deck + 2, deck + 4, "metal_lo"); vline(img, sx + 9, deck + 2, deck + 4, "metal_lo")
    # Laternen links und rechts unter der Bühne
    for side in (-1, 1):
        lx = leg_x(side, deck) + side * 5
        vline(img, lx, deck + 3, deck + 4, "metal_lo")
        R(img, lx - 1, deck + 5, lx + 1, deck + 8, ("lamp", "lamp_hi", "lamp", "lamp_lo")[(f + (side > 0)) % 4])
        hline(img, lx - 1, lx + 1, deck + 4, "metal"); hline(img, lx - 1, lx + 1, deck + 9, "metal")
    # Bretterkranz an den Rändern der Öffnung und Lore auf Schienen links
    for side in (-1, 1):
        x0 = FTC + side * 40
        R(img, min(x0, x0 + side * 8), FTG - 1, max(x0, x0 + side * 8), FTG, "toast")
        hline(img, min(x0, x0 + side * 8), max(x0, x0 + side * 8), FTG - 1, "toast_hi")
    lx = FTC - 50
    hline(img, lx - 4, lx + 6, FTG, "metal_lo")
    R(img, lx - 3, FTG - 6, lx + 5, FTG - 2, "metal_lo"); hline(img, lx - 3, lx + 5, FTG - 6, "metal")
    for k in range(3):
        px(img, lx - 2 + k * 3, FTG - 7, ("gold", "teal", "pink")[k]); px(img, lx - 1 + k * 3, FTG - 7, ("gold_hi", "teal_hi", "pink_hi")[k])
    px(img, lx - 2, FTG - 1, "outline"); px(img, lx + 4, FTG - 1, "outline")
    outline(img)
    return img


def add_dorf2(sheets):
    add_trees(sheets)
    frames = []
    for f in range(4):
        img = friedhof(f)
        outline(img)
        frames.append(img)
    sheets["friedhof_bg"] = sheet(frames, FW, FH, {"idle": ([0, 1, 2, 3], 2)})
    frames = []
    for f in range(4):
        img = zoo(f)
        outline(img)
        frames.append(img)
    sheets["zoo_bg"] = sheet(frames, ZW, ZH, {"idle": ([0, 1, 2, 3], 2)})
    add_spots(sheets)
    sheets["env_shaft"] = sheet([shaft_tower(f) for f in range(4)], FTW, FTH, {"tower": ([0, 1, 2, 3], 4)})


if __name__ == "__main__":
    # Vorschau: python3 tools/sprites_dorf2.py -> /tmp/dorf2_*.png (vergrößert, Bild 0 je Animation)
    from PIL import Image
    sh = {}
    add_dorf2(sh)
    for name, scale in (("env_tree", 5), ("friedhof_bg", 5), ("zoo_bg", 4), ("env_spot", 5), ("env_shaft", 5)):
        img, fw, fh, an = sh[name]
        names = list(an)
        out = Image.new("RGBA", (len(names) * (fw + 2), fh + 2), (70, 80, 110, 255))
        for i, n in enumerate(names):
            fr = an[n]["frames"][0]
            tile = img.crop((fr * fw, 0, fr * fw + fw, fh))
            out.paste(tile, (i * (fw + 2) + 1, 1), tile)
        out.resize((out.width * scale, out.height * scale), Image.NEAREST).save(f"/tmp/dorf2_{name}.png")
