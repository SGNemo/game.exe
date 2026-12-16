"""Runde 13: mehr Bodendeko je Oberwelt-Biom (nur Optik).

Hängt an das Sheet surface_deco (16x16, Boden unten) je Biom vier größere, schattierte Teile an, Namen laufen
weiter (`tal_7` …). Das Spiel zählt die Varianten je Biom selbst (Surface.decoN), es braucht keine Code-Änderung.

- tal: Beerenbusch, Farn, Moos-Steine, Blumenbeet
- herbst: Baumstumpf mit Pilzen, roter Busch, Fliegenpilze, Heuballen
- winter: Schneemann, verschneiter Busch, Eisfels, kleine Tanne mit Schnee
- wueste: Saguaro, Tierschädel, Steppenroller, Sandstein
- kueste: Seestern und Muschel, Strandhafer, Anker, Treibholz
- kristall: Kristall-Gruppe, Leuchtpilze, lila Farn, Splitter-Säule
"""
import math

from sprites_round1 import blank, append, outline
from sprites_round9 import px


def ellipse(img, cx, cy, rx, ry, ramp, light=(-0.6, -0.8)):
    """Gefüllte Ellipse mit 3er-Farbleiter (hell, mittel, dunkel), Licht oben links."""
    hi, mid, lo = ramp
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
            d = dx * dx + dy * dy
            if d <= 1:
                l = dx * light[0] + dy * light[1]
                px(img, x, y, hi if l > .45 else lo if l < -.35 else mid)


def done(img):
    outline(img)
    return img


# ------------------------------------------------------------------ Tal
def tal_bush():
    img = blank(16, 16)
    ellipse(img, 8, 11.5, 5.5, 4, ("#5fb07a", "#3f8a5c", "#2a5f4a"))
    ellipse(img, 5.5, 12.5, 3, 2.6, ("#5fb07a", "#3f8a5c", "#2a5f4a"))
    for x, y in ((6, 10), (10, 11), (8, 13), (11, 13)):
        px(img, x, y, "#ff5a8a")
    px(img, 6, 9, "#ffd0e0")
    return done(img)


def tal_fern():
    img = blank(16, 16)
    for side in (-1, 1):
        for i in range(6):
            x, y = 8 + side * i, 15 - round(i * 1.3) - (2 if i > 2 else 0)
            px(img, x, y, "#3f8a5c" if i % 2 else "#5fb07a")
            if i > 1:
                px(img, x, y + 1, "#2a5f4a")
    for y in range(7, 16):
        px(img, 8, y, "#2f6e4f")
    px(img, 8, 6, "#8fd69a")
    return done(img)


def tal_rocks():
    img = blank(16, 16)
    ellipse(img, 6.5, 13.5, 4, 2.6, ("#7a6f9c", "#564c75", "#3d3457"))
    ellipse(img, 11, 14, 2.6, 2, ("#7a6f9c", "#564c75", "#3d3457"))
    for x in range(4, 9):
        px(img, x, 11, "#5cf07a" if x % 2 else "#2b9c55")
    px(img, 10, 12, "#2b9c55")
    return done(img)


def tal_bed():
    img = blank(16, 16)
    for x in range(3, 14):
        px(img, x, 15, "#2f6e4f")
        px(img, x, 14, "#3f8a5c" if x % 2 else "#2f6e4f")
    for x, h, c in ((4, 3, "#ff8ac0"), (6, 5, "#ffe08a"), (8, 4, "#b98cff"), (10, 6, "#8ac8ff"), (12, 3, "#ff8ac0")):
        for y in range(15 - h, 14):
            px(img, x, y, "#2f6e4f")
        y = 14 - h
        for dx, dy in ((-1, 0), (1, 0), (0, -1)):
            px(img, x + dx, y + dy, c)
        px(img, x, y, "#fff4b8")
    return done(img)


# ------------------------------------------------------------------ Herbst
def herbst_stump():
    img = blank(16, 16)
    for y in range(9, 16):
        for x in range(4, 11):
            px(img, x, y, "#a87040" if x == 4 else "#6d4429" if x >= 9 else "#8a5a3a")
    for x in range(4, 11):
        px(img, x, 9, "#d8a870")
    px(img, 6, 9, "#a87040"); px(img, 7, 9, "#c08a50")
    px(img, 3, 15, "#6d4429"); px(img, 11, 15, "#6d4429")
    for cx in (12, 13):  # zwei kleine Pilze an der Seite
        px(img, cx, 14, "#e8dcc8"); px(img, cx, 15, "#e8dcc8")
    for x in range(11, 15):
        px(img, x, 13, "#c0702a")
    px(img, 12, 12, "#d08a3a"); px(img, 13, 12, "#d08a3a")
    return done(img)


def herbst_bush():
    img = blank(16, 16)
    ellipse(img, 8, 11.5, 5.5, 4, ("#e0703a", "#b0402a", "#6e2420"))
    ellipse(img, 11, 12.5, 3, 2.6, ("#f0a050", "#d0702a", "#8a3a22"))
    px(img, 6, 9, "#ffc48a"); px(img, 9, 10, "#ffd06a")
    return done(img)


def herbst_amanita():
    img = blank(16, 16)
    for (cx, h, r) in ((6, 4, 3), (11, 3, 2)):
        for y in range(15 - h + 1, 16):
            px(img, cx, y, "#f2e6d0")
        top = 15 - h
        for dx in range(-r, r + 1):
            px(img, cx + dx, top, "#d03a3a")
        for dx in range(-r + 1, r):
            px(img, cx + dx, top - 1, "#e84a4a")
        px(img, cx - 1, top - 1, "#ffffff"); px(img, cx + 1, top, "#ffffff")
    for x in range(3, 14):
        px(img, x, 15, "#7a5a2a" if x % 3 else "#c0702a")
    return done(img)


def herbst_hay():
    img = blank(16, 16)
    ellipse(img, 8, 12, 5.5, 3.5, ("#f0d070", "#d0a040", "#9a7028"))
    for x in range(3, 14, 2):
        px(img, x, 12, "#9a7028")
    px(img, 5, 9, "#fff0a0"); px(img, 13, 10, "#f0d070"); px(img, 14, 11, "#d0a040")
    return done(img)


# ------------------------------------------------------------------ Winter
def winter_snowman():
    img = blank(16, 16)
    ellipse(img, 8, 12.5, 3.5, 3, ("#ffffff", "#dce6ff", "#9aa8d8"))
    ellipse(img, 8, 7.5, 2.5, 2.3, ("#ffffff", "#dce6ff", "#9aa8d8"))
    px(img, 7, 7, "#120c1c"); px(img, 9, 7, "#120c1c"); px(img, 8, 8, "#ff8a4c"); px(img, 9, 8, "#ff8a4c")
    for x in range(6, 11):
        px(img, x, 9, "#d04a5a")
    px(img, 10, 10, "#d04a5a")
    for x in range(7, 10):
        px(img, x, 4, "#2c2638")
        px(img, x, 3, "#2c2638")
    for x in range(6, 11):
        px(img, x, 5, "#2c2638")
    px(img, 4, 10, "#77523f"); px(img, 3, 9, "#77523f"); px(img, 12, 10, "#77523f"); px(img, 13, 9, "#77523f")
    return done(img)


def winter_bush():
    img = blank(16, 16)
    ellipse(img, 8, 12, 5.5, 3.6, ("#4a7a7a", "#2c4a4a", "#1c3434"))
    for x in range(3, 14):
        y = 9 + (abs(x - 8) > 3)
        px(img, x, y, "#f6f8ff")
        px(img, x, y + 1, "#dce6ff" if x % 2 else "#f6f8ff")
    px(img, 6, 12, "#ff5a6a"); px(img, 10, 13, "#ff5a6a")
    return done(img)


def winter_icerock():
    img = blank(16, 16)
    ellipse(img, 8, 13, 5, 2.8, ("#7f8cbc", "#4a5478", "#2e3456"))
    for x in range(4, 13):
        px(img, x, 10 + (x % 3 == 0), "#f6f8ff")
    for x, h in ((5, 3), (9, 2), (11, 3)):  # Eiszapfen an der Kante
        for y in range(12, 12 + h):
            px(img, x, y, "#bfe0ff" if y < 11 + h else "#e8f4ff")
    return done(img)


def winter_pine():
    img = blank(16, 16)
    for i, hw in enumerate((0, 1, 1, 2, 3, 3, 4, 5)):
        y = 4 + i + (i > 3)
        for dx in range(-hw, hw + 1):
            px(img, 8 + dx, y, "#f6f8ff" if i in (0, 3, 6) or (dx < 0 and i % 2) else "#2c4a4a" if dx > 0 else "#3a6060")
    px(img, 8, 14, "#5a3a2c"); px(img, 8, 15, "#5a3a2c")
    return done(img)


# ------------------------------------------------------------------ Wüste
def wueste_saguaro():
    img = blank(16, 16)
    for y in range(3, 16):
        for x in (7, 8, 9):
            px(img, x, y, "#5a9050" if x == 7 else "#2c4a34" if x == 9 else "#3e6246")
    px(img, 8, 2, "#3e6246")
    for y in range(6, 11):
        px(img, 4, y, "#5a9050"); px(img, 5, y, "#3e6246")
    px(img, 5, 11, "#3e6246"); px(img, 6, 11, "#3e6246")
    for y in range(8, 12):
        px(img, 11, y, "#3e6246"); px(img, 12, y, "#2c4a34")
    px(img, 10, 12, "#3e6246")
    px(img, 8, 1, "#ff8ac0"); px(img, 4, 5, "#ffd0e0")
    for y in (5, 8, 11, 14):
        px(img, 8, y, "#7ab070")
    return done(img)


def wueste_skull():
    img = blank(16, 16)
    ellipse(img, 7, 12.5, 3, 2.5, ("#fff4e0", "#e8dcc8", "#b8a890"))
    for x in range(9, 13):
        px(img, x, 13, "#e8dcc8"); px(img, x, 14, "#b8a890")
    px(img, 6, 12, "#3a2440"); px(img, 8, 12, "#3a2440")
    for i in range(4):  # Horn
        px(img, 4 - i // 2, 10 - i, "#e8dcc8")
    px(img, 2, 7, "#fff4e0")
    for x in range(2, 15):
        px(img, x, 15, "#c09060" if x % 2 else "#a8804a")
    return done(img)


def wueste_tumble():
    img = blank(16, 16)
    for a in range(0, 360, 20):
        for r in (2, 3.5, 5):
            ang = math.radians(a + r * 30)
            x, y = round(8 + r * math.cos(ang)), round(10.5 + r * 0.9 * math.sin(ang))
            px(img, x, y, "#a8804a" if r < 4 else "#8a6030")
    px(img, 7, 8, "#d0a060"); px(img, 9, 12, "#d0a060")
    return done(img)


def wueste_sandstone():
    img = blank(16, 16)
    for y in range(8, 16):
        hw = 5 - (y < 10) - (y < 9)
        for x in range(8 - hw, 8 + hw + 1):
            band = "#e09a6a" if y in (8, 11, 14) else "#c0704a" if y in (9, 12) else "#a85a3a"
            px(img, x, y, band if x < 8 + hw - 1 else "#7a3a2a")
    px(img, 5, 9, "#ffc49a")
    return done(img)


# ------------------------------------------------------------------ Küste
def kueste_star():
    img = blank(16, 16)
    for a in range(5):
        ang = math.radians(-90 + a * 72)
        for r in range(0, 4):
            px(img, round(6 + r * math.cos(ang)), round(12 + r * math.sin(ang)), "#ff8a4c" if r < 3 else "#c4503a")
    px(img, 6, 12, "#ffc59a")
    # Muschel
    for i, hw in enumerate((1, 2, 2)):
        for dx in range(-hw, hw + 1):
            px(img, 12 + dx, 13 + i, "#ffc6ec" if dx % 2 else "#e6a6cc")
    px(img, 12, 12, "#ffc6ec")
    return done(img)


def kueste_grass():
    img = blank(16, 16)
    for x, h, lean in ((5, 8, -1), (7, 10, 0), (8, 7, 1), (10, 9, 1), (12, 6, 2)):
        for i in range(h):
            xx = x + round(lean * i / h * 2)
            px(img, xx, 15 - i, "#8ac8a0" if i > h - 3 else "#4a6a50" if i < 3 else "#6a9a70")
    px(img, 7, 5, "#d8c898"); px(img, 7, 6, "#d8c898")
    for x in range(3, 14):
        px(img, x, 15, "#e8d8a8" if x % 2 else "#d0c090")
    return done(img)


def kueste_anchor():
    img = blank(16, 16)
    for y in range(5, 15):
        px(img, 8, y, "#9a92bb")
    for x in range(6, 11):
        px(img, x, 7, "#9a92bb")
    px(img, 8, 4, "#d6cfee"); px(img, 7, 4, "#625a82"); px(img, 9, 4, "#625a82"); px(img, 8, 3, "#625a82")
    for dx in range(-4, 5):
        y = 13 - (abs(dx) == 4) - (abs(dx) == 3) + (abs(dx) < 2)
        px(img, 8 + dx, y, "#9a92bb" if dx < 0 else "#625a82")
    px(img, 4, 11, "#d6cfee"); px(img, 12, 11, "#625a82")
    for x in range(3, 14):
        px(img, x, 15, "#e8d8a8" if x % 2 else "#d0c090")
    px(img, 9, 10, "#3a8a6a"); px(img, 9, 11, "#3a8a6a")  # etwas Alge
    return done(img)


def kueste_drift():
    img = blank(16, 16)
    for x in range(2, 14):
        y = 13 + (x > 9)
        px(img, x, y, "#c8b8a0" if x % 3 else "#e8dcc8")
        px(img, x, y + 1, "#8f7c63")
    px(img, 14, 14, "#8f7c63"); px(img, 4, 12, "#c8b8a0"); px(img, 3, 11, "#c8b8a0")
    for y in range(9, 13):
        px(img, 10, y, "#3a8a6a" if y % 2 else "#5ab08a")
    px(img, 11, 10, "#5ab08a")
    return done(img)


# ------------------------------------------------------------------ Kristall
def kristall_cluster():
    img = blank(16, 16)
    for (cx, h, c) in ((6, 7, ("#c4fff8", "#4ee0d0", "#1aa0b0")), (9, 10, ("#ecc4ff", "#bd6bff", "#7d3cd0")), (12, 5, ("#c4fff8", "#4ee0d0", "#1aa0b0"))):
        for i in range(h):
            y = 15 - i
            hw = 1 if i < h - 2 else 0
            for dx in range(-hw, hw + 1):
                px(img, cx + dx, y, c[0] if dx < 0 else c[2] if dx > 0 else c[1])
        px(img, cx, 15 - h, c[0])
    return done(img)


def kristall_glowshroom():
    img = blank(16, 16)
    for (cx, h, r) in ((5, 5, 2), (9, 7, 3), (12, 3, 1)):
        for y in range(15 - h + 1, 16):
            px(img, cx, y, "#a8c8d8")
        top = 15 - h
        for dx in range(-r, r + 1):
            px(img, cx + dx, top, "#3ff0dc")
        for dx in range(-r + 1, r):
            px(img, cx + dx, top - 1, "#c4fff8")
    return done(img)


def kristall_fern():
    img = blank(16, 16)
    for side in (-1, 1):
        for i in range(6):
            x, y = 8 + side * (i // 1), 14 - i - (i > 2)
            px(img, x, y, "#bd6bff" if i % 2 else "#ecc4ff")
            px(img, x, y + 1, "#7d3cd0")
    for y in range(6, 16):
        px(img, 8, y, "#5a4a8e")
    px(img, 8, 5, "#4ee0d0")
    return done(img)


def kristall_pillar():
    img = blank(16, 16)
    for i in range(13):
        y = 15 - i
        hw = 2 if i < 9 else 1 if i < 12 else 0
        for dx in range(-hw, hw + 1):
            px(img, 8 + dx, y, "#ecc4ff" if dx < 0 else "#7d3cd0" if dx > 0 else "#bd6bff")
    px(img, 7, 6, "#ffffff"); px(img, 7, 10, "#ffffff")
    for x, y in ((4, 14), (12, 13), (5, 15), (11, 15)):
        px(img, x, y, "#4ee0d0")
    return done(img)


DECO = {
    "tal": [tal_bush, tal_fern, tal_rocks, tal_bed],
    "herbst": [herbst_stump, herbst_bush, herbst_amanita, herbst_hay],
    "winter": [winter_snowman, winter_bush, winter_icerock, winter_pine],
    "wueste": [wueste_saguaro, wueste_skull, wueste_tumble, wueste_sandstone],
    "kueste": [kueste_star, kueste_grass, kueste_anchor, kueste_drift],
    "kristall": [kristall_cluster, kristall_glowshroom, kristall_fern, kristall_pillar],
}


def add_biomdeko(sheets):
    _, _, _, anims = sheets["surface_deco"]
    frames, rel = [], {}
    for biome, fns in DECO.items():
        n = sum(1 for k in anims if k.rsplit("_", 1)[0] == biome)
        for i, fn in enumerate(fns):
            rel[f"{biome}_{n + i + 1}"] = ([len(frames)], 0)
            frames.append(fn())
    append(sheets, "surface_deco", frames, rel)
