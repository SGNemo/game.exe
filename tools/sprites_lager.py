"""Runde 13 "Tiefe & Wege": Basislager-Ausbau (Sheet 'camp', 32x24, Boden = unterste Reihe).

Vier Stationen mit je drei Stufen, die sichtbar wachsen:
- fire_1..3:  Lagerfeuer (Steinring -> Holzbänke -> großes Feuer mit Lichterkette)
- cook_1..3:  Kochstelle (Dreibein mit Topf -> Regal mit Gläsern -> kleiner Steinofen)
- bed_1..3:   Schlafplätze (Schlafsack -> Stockbett -> Stockbett + Hängematte)
- bench_1..3: Werkbank (Sägebock -> Werkbank mit Werkzeugwand -> Schleifstein)
Dazu ein Schild 'sign' (Lager-Schild mit Laterne).

Wird von make_sprites.main() aufgerufen: add_lager(sheets).
"""
from make_sprites import rect, rgba
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round8 import C, _px

FW, FH = 32, 24
G = FH - 1  # Bodenreihe


def R(img, x0, y0, x1, y1, c):
    rect(img, x0, y0, x1, y1, C(c))


def P(img, pts, c):
    _px(img, pts, c)


# ------------------------------------------------------------------ Teile
def stones(img, x0, x1, y):
    """Reihe runder Steine (Feuerring)."""
    x = x0
    n = 0
    while x <= x1:
        R(img, x, y, x + 2, y + 1, "stone" if n % 2 else "stone_lo")
        P(img, [(x, y)], "stone_hi")
        x += 3
        n += 1


def flame(img, cx, base, h, f, wide=1):
    """Flamme mit Kern, Höhe h, sanft wechselnd je Bild f (kein hartes Flackern)."""
    sway = (0, 1, 0, -1)[f % 4]
    for k in range(h):
        y = base - k
        t = k / max(1, h - 1)
        w = max(0, round((1 - t) * (2 + wide)))
        off = round(sway * t)
        R(img, cx - w + off, y, cx + w + off, y, "ember" if t > 0.75 else "torch")
        if w >= 1 and t < 0.8:
            R(img, cx - w + 1 + off, y, cx + w - 1 + off, y, "torch_hi")
        if t < 0.35:
            P(img, [(cx + off, y)], "white")
    # Spitze und eine kleine Nebenflamme
    P(img, [(cx + sway, base - h)], "deny_hi")
    side = (2, 3, 2, 1)[f % 4]
    for k in range(side):
        P(img, [(cx - 2 - wide, base - k)], "torch" if k < side - 1 else "ember")
        P(img, [(cx + 2 + wide, base - k)], "torch" if k < side - 2 else "ember")


def logs(img, cx, y):
    R(img, cx - 5, y, cx + 5, y, "wood")
    R(img, cx - 4, y - 1, cx - 2, y - 1, "wood_lo")
    R(img, cx + 2, y - 1, cx + 4, y - 1, "wood_lo")
    P(img, [(cx - 5, y), (cx + 5, y)], "toast_hi")


def log_bench(img, x0, x1, y):
    """liegender Baumstamm als Sitzbank"""
    R(img, x0, y - 2, x1, y, "wood")
    R(img, x0, y - 2, x1, y - 2, "toast")
    R(img, x0, y, x1, y, "wood_lo")
    P(img, [(x0, y - 1), (x1, y - 1)], "toast_hi")
    P(img, [(x0 + 2, y - 1), (x1 - 3, y - 1)], "wood_lo")


def post(img, x, y0, y1, c="wood"):
    R(img, x, y0, x, y1, c)


def lantern(img, x, y, f=0):
    R(img, x - 1, y, x + 1, y + 2, "torch_hi")
    P(img, [(x, y + 1)], "white")
    P(img, [(x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 3), (x + 1, y + 3)], "metal_lo")
    P(img, [(x, y - 1)], "metal")


# ------------------------------------------------------------------ Lagerfeuer
def fire(lvl, f):
    img = blank(FW, FH)
    cx = 16
    if lvl >= 3:
        # Lichterkette zwischen zwei Stangen (ruhige Farben, leuchten fest)
        post(img, 2, 8, G - 1)
        post(img, 29, 8, G - 1)
        cols = ["torch_hi", "pink_hi", "teal_hi", "gold_hi", "sky_hi", "mint_hi"]
        for i, x in enumerate(range(3, 29)):
            sag = round(5 * (1 - ((x - 15.5) / 13) ** 2))
            P(img, [(x, 8 + sag)], "wood_lo")
            if x % 4 == 1:
                P(img, [(x, 9 + sag)], cols[(x // 4) % len(cols)])
    if lvl >= 2:
        log_bench(img, 1, 8, G)
        log_bench(img, 23, 30, G)
        # Becher auf der Bank
        P(img, [(4, G - 3), (4, G - 4)], "clay")
        P(img, [(27, G - 3)], "sky")
    h = (6, 8, 10)[lvl - 1]
    flame(img, cx, G - 3, h, f, wide=1 if lvl < 3 else 2)
    logs(img, cx, G - 2)
    stones(img, cx - 7, cx + 5, G - 1)
    if lvl >= 3:
        # Funken steigen (weiche Punkte, wandern je Bild)
        for i, (x, y) in enumerate(((13, 6), (19, 4), (15, 2))):
            P(img, [(x + (f + i) % 2, y - f % 3)], "ember_hi" if i % 2 else "torch")
    outline(img)
    return img


# ------------------------------------------------------------------ Kochstelle
def steam(img, x, y, f, n=3):
    for i in range(n):
        yy = y - i * 3 - (f % 3)
        xx = x + (1 if (i + f) % 2 else -1) * (i % 2)
        if yy > 0:
            P(img, [(xx, yy)], "smoke")
            if i < n - 1:
                P(img, [(xx + 1, yy - 1)], "pearl_lo")


def pot(img, cx, y, f):
    """Topf am Dreibein über Glut"""
    # Dreibein
    for k in range(9):
        P(img, [(cx - 5 + k // 2, y + 4 - k), (cx + 5 - k // 2, y + 4 - k)], "wood")
    P(img, [(cx, y - 5), (cx - 1, y - 5), (cx + 1, y - 5)], "wood_lo")
    P(img, [(cx, y - 4), (cx, y - 3)], "metal_lo")  # Kette
    # Topf
    R(img, cx - 3, y - 2, cx + 3, y + 1, "metal_lo")
    R(img, cx - 2, y + 2, cx + 2, y + 2, "metal_lo")
    R(img, cx - 3, y - 2, cx + 3, y - 2, "metal")
    R(img, cx - 2, y - 2, cx + 2, y - 2, "moss_hi" if f % 2 else "moss")  # Eintopf
    P(img, [(cx - 2, y - 1)], "metal")
    # Glut
    R(img, cx - 2, y + 4, cx + 2, y + 4, "ember")
    P(img, [(cx - 1, y + 4), (cx + 1, y + 4)], "torch" if f % 2 else "ember_hi")
    P(img, [(cx, y + 3)], "torch")
    steam(img, cx, y - 4, f)


def shelf(img, x0, x1, y):
    R(img, x0, y, x1, y, "wood")
    R(img, x0, y + 1, x1, y + 1, "wood_lo")
    post(img, x0 + 1, y + 2, G)
    post(img, x1 - 1, y + 2, G)
    jars = [("pink", "pink_hi"), ("gold", "gold_hi"), ("teal", "teal_hi"), ("sage", "sage_hi")]
    x = x0 + 1
    for i, (c, h) in enumerate(jars):
        if x + 1 > x1:
            break
        R(img, x, y - 3, x + 1, y - 1, c)
        P(img, [(x, y - 3)], h)
        P(img, [(x, y - 4), (x + 1, y - 4)], "paper")
        x += 3
    # Sack unten
    R(img, x0 + 2, G - 3, x0 + 5, G, "dirt_hi")
    P(img, [(x0 + 3, G - 4), (x0 + 4, G - 4)], "dirt")
    P(img, [(x0 + 3, G - 2)], "dirt")


def oven(img, x0, f):
    """kleiner Steinofen mit Brot und Rohr"""
    R(img, x0, G - 8, x0 + 8, G, "stone_lo")
    R(img, x0 + 1, G - 9, x0 + 7, G - 9, "stone_lo")
    for (x, y) in ((x0 + 1, G - 7), (x0 + 5, G - 6), (x0 + 2, G - 2), (x0 + 6, G - 1)):
        P(img, [(x, y), (x + 1, y)], "stone")
    R(img, x0 + 2, G - 5, x0 + 6, G - 3, "night")
    R(img, x0 + 3, G - 4, x0 + 5, G - 3, "ember" if f % 2 else "torch")
    P(img, [(x0 + 3, G - 5), (x0 + 5, G - 5)], "night")
    # Brot obenauf
    R(img, x0 + 2, G - 11, x0 + 5, G - 10, "toast")
    P(img, [(x0 + 3, G - 11), (x0 + 4, G - 11)], "toast_hi")
    # Rohr mit Rauch
    R(img, x0 + 7, G - 14, x0 + 8, G - 10, "metal_lo")
    steam(img, x0 + 7, G - 16, f + 1, 2)


def cook(lvl, f):
    img = blank(FW, FH)
    pot(img, 16 if lvl == 1 else 15, G - 6, f)
    if lvl >= 2:
        shelf(img, 1, 9, G - 9)
    if lvl >= 3:
        oven(img, 21, f)
        # Kräuter und Würste hängen am Regal
        P(img, [(2, G - 7), (2, G - 6), (8, G - 7)], "sage")
        P(img, [(3, G - 7), (3, G - 6)], "clay_lo")
    outline(img)
    return img


# ------------------------------------------------------------------ Schlafplätze
def bedroll(img, x0, x1, y, c):
    R(img, x0, y - 1, x1, y, c)
    R(img, x0, y - 1, x1, y - 1, c + "_hi")
    R(img, x0 - 3, y - 2, x0 - 1, y, "paper")  # Kissen
    P(img, [(x0 - 3, y - 2)], "pearl_hi")
    for x in range(x0 + 2, x1, 3):
        P(img, [(x, y)], c + "_lo")


def bunk(img, x0, x1):
    post(img, x0, G - 13, G)
    post(img, x1, G - 13, G)
    R(img, x0, G - 13, x1, G - 13, "wood_lo")
    # unten
    R(img, x0 + 1, G - 3, x1 - 1, G - 3, "wood")
    bedroll(img, x0 + 4, x1 - 1, G - 4, "clay")
    # oben
    R(img, x0 + 1, G - 9, x1 - 1, G - 9, "wood")
    bedroll(img, x0 + 4, x1 - 1, G - 10, "sky")
    # Leiter
    for y in range(G - 8, G, 2):
        P(img, [(x1 + 1, y)], "wood")
    post(img, x1 + 2, G - 9, G, "wood_lo")


def hammock(img, x0, x1, y, f):
    post(img, x0, y - 3, G)
    post(img, x1, y - 3, G)
    sw = (0, 1, 0, 0)[f % 4]
    for x in range(x0 + 1, x1):
        t = (x - x0) / (x1 - x0)
        yy = y + round(3 * (1 - (2 * t - 1) ** 2)) + (sw if 0.3 < t < 0.7 else 0)
        P(img, [(x, yy)], "pink")
        P(img, [(x, yy - 1)], "pink_hi" if x % 2 else "pink")
    # Fuß schaut raus
    P(img, [(x1 - 2, y + 1)], "crumb")


def bed(lvl, f):
    img = blank(FW, FH)
    if lvl == 1:
        bedroll(img, 6, 16, G, "sky")
        R(img, 21, G - 3, 25, G, "wood")
        R(img, 21, G - 3, 25, G - 3, "toast")
        lantern(img, 23, G - 7)
    else:
        bunk(img, 1, 12)
        if lvl >= 3:
            hammock(img, 17, 30, G - 9, f)
            lantern(img, 23, 2)
            P(img, [(23, 1), (23, 0)], "metal_lo")
        else:
            bedroll(img, 19, 28, G, "sky")
            lantern(img, 17, G - 4)
    outline(img)
    return img


# ------------------------------------------------------------------ Werkbank
def tools_wall(img, x0, x1, y0):
    R(img, x0, y0, x1, y0 + 6, "wood_lo")
    for x in range(x0 + 1, x1, 2):
        for y in range(y0 + 1, y0 + 6, 2):
            P(img, [(x, y)], "dirt_dk")
    # Hammer
    post(img, x0 + 2, y0 + 2, y0 + 5, "wood")
    R(img, x0 + 1, y0 + 1, x0 + 3, y0 + 1, "metal")
    # Schraubenschlüssel
    post(img, x0 + 6, y0 + 2, y0 + 5, "metal_lo")
    P(img, [(x0 + 5, y0 + 1), (x0 + 7, y0 + 1)], "metal")
    # Säge
    R(img, x0 + 9, y0 + 2, x0 + 13, y0 + 3, "metal_hi")
    P(img, [(x0 + 9, y0 + 4), (x0 + 11, y0 + 4), (x0 + 13, y0 + 4)], "metal_lo")
    R(img, x0 + 14, y0 + 2, x0 + 15, y0 + 3, "clay")


def grindstone(img, cx, f):
    cy = G - 6
    post(img, cx - 4, cy - 1, G, "wood")
    post(img, cx + 4, cy - 1, G, "wood")
    R(img, cx - 4, cy, cx + 4, cy, "wood_lo")
    for y in range(cy - 4, cy + 5):
        for x in range(cx - 4, cx + 5):
            if (x - cx) ** 2 + (y - cy) ** 2 <= 16:
                P(img, [(x, y)], "stone")
    for y in range(cy - 4, cy + 5):
        for x in range(cx - 4, cx + 5):
            if 9 < (x - cx) ** 2 + (y - cy) ** 2 <= 16:
                P(img, [(x, y)], "stone_lo")
    # Speiche dreht sich
    sp = [((1, 0), (2, 0), (3, 0)), ((1, 1), (2, 2), (2, 2)), ((0, 1), (0, 2), (0, 3)), ((-1, 1), (-2, 2), (-2, 2))][f % 4]
    P(img, [(cx + dx, cy + dy) for dx, dy in sp], "stone_hi")
    P(img, [(cx - dx, cy - dy) for dx, dy in sp], "stone_dk")
    P(img, [(cx, cy)], "metal")
    # Funken (weich, nur ein, zwei Punkte)
    P(img, [(cx + 5, cy - 3 - f % 2), (cx + 6 + f % 2, cy - 4)], "torch_hi" if f % 2 else "ember")


def bench(lvl, f):
    img = blank(FW, FH)
    if lvl == 1:
        # Sägebock mit Brett
        for x0 in (6, 18):
            P(img, [(x0, G), (x0 + 1, G - 1), (x0 + 2, G - 2), (x0 + 4, G), (x0 + 3, G - 1)], "wood")
        R(img, 4, G - 4, 25, G - 3, "wood")
        R(img, 4, G - 4, 25, G - 4, "toast")
        # Hammer und Nägel auf dem Brett
        R(img, 10, G - 6, 14, G - 5, "metal")
        R(img, 13, G - 5, 15, G - 5, "wood_lo")
        P(img, [(19, G - 5), (21, G - 5)], "metal_hi")
    else:
        x1 = 21 if lvl >= 3 else 27
        R(img, 2, G - 7, x1, G - 5, "wood")
        R(img, 2, G - 7, x1, G - 7, "toast")
        post(img, 3, G - 4, G)
        post(img, x1 - 1, G - 4, G)
        R(img, 4, G - 2, x1 - 2, G - 2, "wood_lo")  # Querstrebe
        # Schraubstock
        R(img, x1 - 5, G - 10, x1 - 2, G - 8, "metal_lo")
        R(img, x1 - 5, G - 10, x1 - 2, G - 10, "metal")
        P(img, [(x1 - 6, G - 9)], "metal_hi")
        # Brett im Stock + Späne
        R(img, 6, G - 9, 12, G - 8, "toast")
        P(img, [(8, G - 1), (11, G), (14, G)], "toast_hi")
        tools_wall(img, 2, 18, 1)
        if lvl >= 3:
            grindstone(img, 26, f)
    outline(img)
    return img


def sign():
    img = blank(FW, FH)
    post(img, 15, 8, G)
    post(img, 16, 8, G, "wood_lo")
    R(img, 8, 6, 23, 11, "wood")
    R(img, 8, 6, 23, 6, "toast")
    R(img, 8, 11, 23, 11, "wood_lo")
    # kleines Zelt-Zeichen + Feuer statt Schrift
    for k in range(4):
        R(img, 12 - k, 7 + k, 12 + k, 7 + k, "sky")
    P(img, [(12, 9), (12, 10)], "night")
    P(img, [(18, 9), (19, 8), (20, 9)], "torch")
    P(img, [(19, 9)], "torch_hi")
    R(img, 17, 10, 21, 10, "wood_lo")
    lantern(img, 25, 9)
    post(img, 23, 8, 8, "metal_lo")
    outline(img)
    return img


def add_lager(sheets):
    fr, an = [], {}

    def add(name, frames, fps):
        an[name] = (range(len(fr), len(fr) + len(frames)), fps)
        fr.extend(frames)

    for lvl in (1, 2, 3):
        add(f"fire_{lvl}", [fire(lvl, f) for f in range(4)], 6)
        add(f"cook_{lvl}", [cook(lvl, f) for f in range(4)], 4)
        add(f"bed_{lvl}", [bed(lvl, f) for f in range(4)] if lvl == 3 else [bed(lvl, 0)], 2 if lvl == 3 else 0)
        add(f"bench_{lvl}", [bench(lvl, f) for f in range(4)] if lvl == 3 else [bench(lvl, 0)], 8 if lvl == 3 else 0)
    add("sign", [sign()], 0)
    sheets["camp"] = sheet(fr, FW, FH, an)
