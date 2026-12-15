"""Runde 10 "Fortschritt sichtbar machen": Oberwelt-Biome und Oberwelt-Stufen.

Nach jedem Kernbruch zieht das Dorf weiter (Biom = Kernbrüche % 6). Jedes Biom hat eigene Parallax-Ebenen:
- `mountains_<biom>`  480x128, Animationen `far` (Gipfel) und `near` (Hügel/Wald), wie das alte Sheet `mountains` (= Tal).
- `skyline`           480x128, je Biom `mid_<biom>`: ferne Siedlung zwischen far und near (ab Oberwelt-Stufe 3),
                      zwei Frames (Fenster flackern langsam).
- `surface_deco`      16x16, kleine Bodendeko je Biom `<biom>_<n>` (Blumen, Kürbis, Kaktus, Muschel, Kristall ...).
- `sky_extra`         32x32, `balloon` (Heißluftballon, Stufe 5) und `lantern` (Himmelslaterne, Stufe 4).

Biome: tal (vorhanden), herbst, winter, wueste, kueste, kristall. Alles bleibt dunkel und gemütlich (Nacht-Lila),
nur Farbton und Formen wechseln, damit man den Umzug sofort sieht.

Wird von make_sprites.main() nach Runde 12 aufgerufen: add_oberwelt(sheets).
"""
import math
import random

from PIL import Image

from make_sprites import strip, wrap_noise
from sprites_round1 import blank
from sprites_round9 import px

W, H = 480, 128
TAU = math.tau

# Farben je Biom: far (Grund, Hang im Licht, Kappe), near (Grund, Kante, Akzent 1, Akzent 2)
BIOMES = {
    "herbst": dict(far=("#2a1a30", "#40253c", "#55304a"), near=("#22121e", "#3c1e2a", "#6b2e2a", "#7a4a26")),
    "winter": dict(far=("#222a48", "#34406a", "#7c88bc"), near=("#192038", "#2c3658", "#b8c4e8", "#7f8cbc")),
    "wueste": dict(far=("#311f38", "#4e2c46", "#6a3a48"), near=("#281828", "#46283a", "#2c3e30", "#466246")),
    "kueste": dict(far=("#1f2442", "#2e3a5e", "#18203e"), near=("#1c1a30", "#34304e", "#2e4a40", "#4a6a50")),
    "kristall": dict(far=("#1c1638", "#2e2458", "#5ad0d0"), near=("#160f2c", "#2a1e4a", "#4ee0d0", "#a070ff")),
}
WIN = ("#ffb45a", "#ffd890", "#ff8a4a")  # warme Fenster
SIL = "#2a2044"   # Siedlungs-Silhouette (etwas heller als near, dunkler als far)
SIL_HI = "#3c3060"


def wave(x, parts):
    """Kachelbare Höhe aus Sinus-Teilen [(amp, freq, phase)]."""
    return sum(a * math.sin(x / W * TAU * f + p) for a, f, p in parts)


def fill_col(img, x, top, c):
    for y in range(max(0, int(top)), H):
        px(img, x % W, y, c)


# ---------------------------------------------------------------- far
def far_herbst():
    base, hi, cap = BIOMES["herbst"]["far"]
    img = blank(W, H)
    hts = [44 + wave(x, [(12, 2, 0.3), (7, 5, 1.1), (3, 11, 2)]) + n for x, n in zip(range(W), wrap_noise(W, 8, -2, 2, 41))]
    for x in range(W):
        top = H - hts[x]
        fill_col(img, x, top, base)
        lit = hts[(x + 2) % W] - hts[x - 2] > 0.4
        for y in range(int(top), int(top) + (10 if lit else 3)):
            px(img, x, y, hi if lit else cap)
    # einzelne Baumgruppen auf den Hügelkämmen
    rng = random.Random(42)
    for tx in range(0, W, 9):
        if rng.random() < 0.45:
            continue
        top = int(H - hts[tx])
        r = rng.randint(2, 3)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r:
                    px(img, tx + dx, top - r + dy + 1, cap if dy < 0 and dx < 0 else hi)
    return img


def far_winter():
    base, hi, snow = BIOMES["winter"]["far"]
    shade = "#525c92"
    img = blank(W, H)
    peaks = wrap_noise(W, 24, 40, 116, 77)
    fine = wrap_noise(W, 5, -3, 3, 78)
    hts = [max(40 + wave(x, [(8, 3, 0)]), p) + f for x, p, f in zip(range(W), peaks, fine)]
    for x in range(W):
        top = H - hts[x]
        lit = hts[(x + 4) % W] - hts[x - 4] > 1.0
        for y in range(int(top), H):
            d = y - top
            c = base
            if d < (hts[x] - 50) * 0.55 + 3:
                c = snow if lit else shade
            elif lit and d < 26 and (x + y) % 3:
                c = hi
            px(img, x, y, c)
    return img


def far_wueste():
    base, hi, band = BIOMES["wueste"]["far"]
    img = blank(W, H)
    # Tafelberge: flache Kuppen mit steilen Flanken, dazwischen niedrige Ebene
    lvl = [30.0] * W
    rng = random.Random(53)
    x = 0
    while x < W:
        w = rng.randint(30, 70)
        h = rng.randint(55, 92)
        for k in range(w):
            edge = min(k, w - 1 - k)
            lvl[(x + k) % W] = max(lvl[(x + k) % W], h - max(0, 6 - edge) * 6)
        x += w + rng.randint(20, 60)
    for x in range(W):
        top = H - lvl[x]
        for y in range(int(top), H):
            d = y - top
            c = base
            if lvl[x] > 45 and d < 3:
                c = band
            elif lvl[x] > 45 and 10 < d < 13:
                c = hi
            elif lvl[x] > 45 and 24 < d < 26 and x % 5:
                c = hi
            px(img, x, y, c)
    return img


def far_kueste():
    isl, hi, sea = BIOMES["kueste"]["far"]
    img = blank(W, H)
    # ferne Inseln über dem Meer
    for x in range(W):
        h = 48 + max(0, wave(x, [(26, 2, 0.8), (10, 5, 0.2)])) + max(0, wave(x, [(14, 3, 2.4)]))
        top = H - h
        lit = (x // 3) % 4 == 0
        for y in range(int(top), H - 44):
            px(img, x, y, hi if (y - top) < 2 or (lit and y - top < 6) else isl)
    # Meer-Band unten mit Wellen-Strichen und Glitzern
    rng = random.Random(64)
    for y in range(H - 44, H):
        for x in range(W):
            px(img, x, y, sea)
    for y in range(H - 43, H, 3):
        for x in range(W):
            if rng.random() < 0.22:
                for k in range(rng.randint(2, 6)):
                    px(img, x + k, y, "#2c3c70")
    for _ in range(90):
        px(img, rng.randrange(W), rng.randrange(H - 43, H - 2), "#6c84c0")
    return img


def far_kristall():
    base, hi, glow = BIOMES["kristall"]["far"]
    img = blank(W, H)
    hts = [34 + wave(x, [(8, 2, 0.6), (4, 7, 0.2)]) for x in range(W)]
    for x in range(W):
        fill_col(img, x, H - hts[x], base)
    # Kristall-Türme: schlanke Spitzen mit leuchtender Kante
    rng = random.Random(91)
    for cx in range(6, W, 34):
        cx += rng.randint(-8, 8)
        h = rng.randint(40, 96)
        w = rng.randint(4, 8)
        tilt = rng.choice((-1, 0, 1))
        foot = int(H - hts[cx % W]) + 4
        for i in range(h):
            y = foot - i
            half = max(0, int(w * (1 - i / h) ** 0.7))
            off = int(tilt * i / 12)
            for dx in range(-half, half + 1):
                c = base if dx > 0 else hi
                if dx == -half:
                    c = glow if i > h * 0.35 else hi
                px(img, cx + off + dx, y, c)
        px(img, cx + int(tilt * h / 12), foot - h, "#d8fffa")
    return img


# ---------------------------------------------------------------- near
def hill_profile(seed, base=30, parts=((8, 3, 1), (5, 7, 0))):
    n = wrap_noise(W, 10, -1.5, 1.5, seed)
    return [base + wave(x, list(parts)) + n[x] for x in range(W)]


def near_herbst():
    base, edge, red, ochre = BIOMES["herbst"]["near"]
    img = blank(W, H)
    hill = hill_profile(11)
    for x in range(W):
        top = int(H - hill[x])
        px(img, x, top, edge)
        fill_col(img, x, top + 1, base)
    rng = random.Random(12)
    # runde Laubbäume in Rot/Ocker, Stamm dunkel
    for tx in range(0, W, 8):
        tx += rng.randint(-2, 2)
        if rng.random() < 0.3:
            continue
        gy = int(H - hill[tx % W]) + 2
        r = rng.randint(4, 7)
        trunk = rng.randint(3, 6)
        for y in range(gy - trunk, gy + 1):
            px(img, tx, y, "#1a0c14")
        cy = gy - trunk - r + 1
        leaf = rng.choice((red, ochre, edge))
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r + 1:
                    c = leaf if (dx + dy < -1 and (dx * 3 + dy * 5) % 4) else base
                    px(img, tx + dx, cy + dy, c)
    for wx in range(31, W, 67):
        gy = int(H - hill[wx]) + 5
        px(img, wx, gy, WIN[0]); px(img, wx + 2, gy, WIN[2])
    return img


def near_winter():
    base, edge, snow, snow_lo = BIOMES["winter"]["near"]
    img = blank(W, H)
    hill = hill_profile(21)
    for x in range(W):
        top = int(H - hill[x])
        px(img, x, top, snow)
        px(img, x, top + 1, snow_lo)
        fill_col(img, x, top + 2, base)
    rng = random.Random(22)
    for tx in range(0, W, 6):
        tx += rng.randint(-2, 2)
        if rng.random() < 0.3:
            continue
        h = rng.randint(10, 20)
        gy = int(H - hill[tx % W]) + 3
        for i in range(h):
            hw = (i % 5 + i // 2) // 2 if i > 1 else 0
            for xx in range(-hw, hw + 1):
                c = base
                if i % 5 == 0 and xx <= 0:
                    c = snow if xx == -hw or i < 2 else snow_lo
                elif xx == -hw:
                    c = edge
                px(img, tx + xx, gy - h + i, c)
        px(img, tx, gy - h - 1, snow)
    for wx in range(17, W, 73):
        gy = int(H - hill[wx]) + 5
        px(img, wx, gy, WIN[1]); px(img, wx + 2, gy, WIN[0])
    return img


def near_wueste():
    base, edge, cac, cac_hi = BIOMES["wueste"]["near"]
    img = blank(W, H)
    hill = hill_profile(31, 26, ((10, 2, 0.4), (4, 5, 1.7)))
    for x in range(W):
        top = int(H - hill[x])
        px(img, x, top, edge)
        if (x // 2) % 3 == 0:
            px(img, x, top + 1, edge)
        fill_col(img, x, top + 1 + ((x // 2) % 3 == 0), base)
    # Dünen-Linien
    for x in range(W):
        y = int(H - hill[x] * 0.55 + 2 * math.sin(x / 13))
        if (x // 3) % 2:
            px(img, x, y, edge)
    rng = random.Random(32)
    for tx in range(10, W, 29):
        tx += rng.randint(-8, 8)
        gy = int(H - hill[tx % W]) + 2
        h = rng.randint(9, 16)
        for y in range(gy - h, gy + 1):
            px(img, tx, y, cac); px(img, tx + 1, y, cac_hi if y % 3 else cac)
        for side, ah in ((-1, rng.randint(4, 7)), (1, rng.randint(3, 6))):
            if rng.random() < 0.8:
                ay = gy - h // 2 - rng.randint(-1, 2)
                for k in range(1, 3):
                    px(img, tx + (side * k if side < 0 else 1 + side * k), ay, cac)
                ax = tx - 2 if side < 0 else tx + 3
                for y in range(ay - ah, ay + 1):
                    px(img, ax, y, cac_hi if side > 0 and y % 2 else cac)
    return img


def near_kueste():
    base, edge, grass, grass_hi = BIOMES["kueste"]["near"]
    img = blank(W, H)
    hill = hill_profile(41, 24, ((7, 3, 2.1), (4, 6, 0.3)))
    for x in range(W):
        top = int(H - hill[x])
        px(img, x, top, edge)
        fill_col(img, x, top + 1, base)
    rng = random.Random(42)
    # Strandhafer-Büschel
    for x in range(0, W, 3):
        if rng.random() < 0.45:
            top = int(H - hill[x])
            for k in range(rng.randint(2, 5)):
                px(img, x + (k % 3 == 2), top - k, grass if k % 2 else grass_hi)
    # windschiefe Palmen
    for tx in range(25, W, 83):
        tx += rng.randint(-10, 10)
        gy = int(H - hill[tx % W]) + 2
        h = rng.randint(16, 24)
        xx = tx
        for i in range(h):
            if i % 5 == 4:
                xx += 1
            px(img, xx, gy - i, "#2a2034"); px(img, xx + 1, gy - i, "#3c2e44" if i % 3 else "#2a2034")
        top = gy - h
        for dx, dy in ((-6, 3), (-4, 1), (-2, 0), (2, 0), (4, 1), (6, 3), (-5, 2), (5, 2), (-1, -1), (1, -1), (3, 2), (-3, 2), (7, 4), (-7, 4)):
            px(img, xx + dx, top + dy, grass if dy > 1 else grass_hi)
    for wx in range(51, W, 97):
        gy = int(H - hill[wx]) + 5
        px(img, wx, gy, WIN[0])
    return img


def near_kristall():
    base, edge, teal, violet = BIOMES["kristall"]["near"]
    img = blank(W, H)
    hill = hill_profile(51)
    for x in range(W):
        top = int(H - hill[x])
        px(img, x, top, edge)
        fill_col(img, x, top + 1, base)
    rng = random.Random(52)
    # Kristall-Büschel und Leuchtpilze
    for tx in range(4, W, 11):
        tx += rng.randint(-3, 3)
        gy = int(H - hill[tx % W]) + 2
        col = rng.choice((teal, violet))
        if rng.random() < 0.6:
            for (dx, h) in ((0, rng.randint(6, 11)), (-2, rng.randint(3, 6)), (2, rng.randint(3, 7))):
                for i in range(h):
                    px(img, tx + dx, gy - i, col if (i < h - 1 and dx <= 0) else "#d8fffa" if i == h - 1 else edge)
                    if i < h - 2:
                        px(img, tx + dx + 1, gy - i, base)
        else:
            h = rng.randint(4, 8)
            for i in range(h):
                px(img, tx, gy - i, "#3a2e5e")
            for dx in range(-3, 4):
                px(img, tx + dx, gy - h, col)
                if abs(dx) < 3:
                    px(img, tx + dx, gy - h - 1, col)
            px(img, tx - 1, gy - h - 1, "#d8fffa")
    return img


# ---------------------------------------------------------------- mid (ferne Siedlung)
def house(img, x, gy, w, h, roof="pointed", lit=(), snow=False):
    for yy in range(gy - h, gy + 1):
        for xx in range(x, x + w):
            px(img, xx, yy, SIL)
    if roof == "pointed":
        for i in range(w // 2 + 2):
            for xx in range(x - 1 + i, x + w + 1 - i):
                px(img, xx, gy - h - i, "#b8c4e8" if snow and i < 2 else SIL_HI if xx == x - 1 + i else SIL)
    elif roof == "barn":
        for i in range(4):
            for xx in range(x - 1 + (i // 2), x + w + 1 - (i // 2)):
                px(img, xx, gy - h - i, SIL_HI if i == 3 else SIL)
    elif roof == "dome":
        r = w // 2
        for dy in range(r + 1):
            hw = int(math.sqrt(max(0, r * r - dy * dy)))
            for xx in range(x + r - hw, x + r + hw + 1):
                px(img, xx, gy - h - dy, SIL_HI if xx == x + r - hw else SIL)
    elif roof == "spire":
        for i in range(w * 2 + 4):
            hw = max(0, (w * 2 + 4 - i) // 4)
            for xx in range(x + w // 2 - hw, x + w // 2 + hw + 1):
                px(img, xx, gy - h - i, SIL)
    for i, (wx, wy) in enumerate(lit):
        px(img, x + wx, gy - wy, WIN[i % 3])


def skyline(kind):
    img0, img1 = blank(W, H), blank(W, H)
    rng = random.Random(hash(kind) % 1000 + 7 if False else sum(map(ord, kind)) * 13)
    ground = [6 + wave(x, [(3, 2, 0.5), (2, 5, 1)]) for x in range(W)]
    for img in (img0, img1):
        for x in range(W):
            fill_col(img, x, H - ground[x], SIL)
    # Gruppen von Gebäuden mit Lücken (jede ~120 px eine kleine Siedlung)
    for gx in range(20, W, 120):
        gx += rng.randint(-10, 10)
        n = rng.randint(3, 6)
        x = gx
        for k in range(n):
            gy = int(H - ground[x % W])
            w = rng.randint(6, 10)
            h = rng.randint(5, 11)
            wins = [(rng.randint(1, w - 2), rng.randint(2, h - 1)) for _ in range(rng.randint(1, 2))]
            off = [] if rng.random() < 0.35 else wins[:1]
            roof = "pointed"
            snow = False
            extra = None
            if kind == "herbst":
                roof = rng.choice(("barn", "barn", "pointed"))
                if k == 1:
                    extra = "silo"
            elif kind == "winter":
                snow = True
                if k == 2:
                    roof, h = "dome", h + 4
            elif kind == "wueste":
                roof = rng.choice(("flat", "flat", "dome"))
                if k == 2:
                    extra = "tower"
            elif kind == "kueste":
                if k == 0 and gx < 200:
                    extra = "lighthouse"
                elif k == n - 1:
                    extra = "mast"
            elif kind == "kristall":
                roof = "spire"
                h += rng.randint(4, 14)
                w = max(5, w - 2)
            elif kind == "tal":
                if k == 1:
                    extra = "mill"
                elif k == 3:
                    extra = "church"
            for img, ws in ((img0, wins), (img1, [p for p in wins if p not in off])):
                house(img, x, gy, w, h, roof if roof != "flat" else "none", ws, snow)
                if extra == "silo":
                    for yy in range(gy - h - 10, gy + 1):
                        for xx in range(x + w + 1, x + w + 5):
                            px(img, xx, yy, SIL)
                    for xx in range(x + w + 1, x + w + 5):
                        px(img, xx, gy - h - 11, SIL_HI)
                if extra == "tower":
                    for yy in range(gy - h - 16, gy + 1):
                        for xx in range(x + w + 1, x + w + 4):
                            px(img, xx, yy, SIL)
                    px(img, x + w + 2, gy - h - 17, SIL_HI); px(img, x + w + 2, gy - h - 12, WIN[1])
                if extra == "mill":
                    cx, cy = x + w // 2, gy - h - 4
                    for i in range(-6, 7):
                        px(img, cx + i, cy + i, SIL_HI if img is img0 else SIL)
                        px(img, cx + i, cy - i, SIL if img is img0 else SIL_HI)
                if extra == "church":
                    for yy in range(gy - h - 12, gy - h + 1):
                        for xx in range(x + 1, x + 4):
                            px(img, xx, yy, SIL)
                    for i in range(6):
                        px(img, x + 2, gy - h - 12 - i, SIL_HI if i == 5 else SIL)
                    px(img, x + 2, gy - h - 8, WIN[1])
                if extra == "lighthouse":
                    top = gy - 34
                    for yy in range(top, gy + 1):
                        hw = 2 + (yy - top) // 14
                        for xx in range(x + 4 - hw, x + 5 + hw):
                            px(img, xx, yy, "#4a3a5e" if ((yy - top) // 5) % 2 else SIL)
                    for xx in range(x + 2, x + 7):
                        px(img, xx, top - 1, SIL_HI)
                    for xx in range(x + 3, x + 6):
                        px(img, xx, top - 3, "#fff0b0" if img is img0 else WIN[1])
                        px(img, xx, top - 2, WIN[0])
                    px(img, x + 4, top - 5, SIL_HI); px(img, x + 4, top - 4, SIL)
                if extra == "mast":
                    for yy in range(gy - 22, gy - 2):
                        px(img, x + w + 4, yy, SIL_HI)
                    for i in range(8):
                        for xx in range(x + w + 5, x + w + 5 + (8 - i) // 2):
                            px(img, xx, gy - 20 + i, "#3a3256")
            x += w + rng.randint(1, 4)
    return [img0, img1]


# ---------------------------------------------------------------- Bodendeko 16x16
def deco_sprites():
    D = {}

    def new():
        return blank(16, 16)

    def flower(petal, center, stem="#2f6e4f", h=5):
        img = new()
        for y in range(15 - h, 16):
            px(img, 8, y, stem)
        px(img, 7, 14, stem); px(img, 9, 13, stem)
        cy = 15 - h
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            px(img, 8 + dx, cy + dy, petal)
        px(img, 8, cy, center)
        return img

    def tuft(c1, c2):
        img = new()
        for x, h in ((5, 3), (6, 4), (7, 2), (8, 5), (9, 3), (10, 4), (11, 2)):
            for y in range(16 - h, 16):
                px(img, x, y, c1 if (x + y) % 2 else c2)
        return img

    def stone(c, hi):
        img = new()
        for x in range(5, 11):
            px(img, x, 15, c)
        for x in range(6, 10):
            px(img, x, 14, c)
        px(img, 6, 14, hi); px(img, 7, 13, hi); px(img, 8, 13, c)
        return img

    def mushroom(cap, dot):
        img = new()
        for y in range(12, 16):
            px(img, 8, y, "#e8dcc8")
        for dx in range(-3, 4):
            px(img, 8 + dx, 11, cap)
        for dx in range(-2, 3):
            px(img, 8 + dx, 10, cap)
        px(img, 7, 10, dot); px(img, 9, 11, dot)
        return img

    D["tal"] = [flower("#b98cff", "#ffe08a"), flower("#ff8ac0", "#fff0b0", h=4), tuft("#2f6e4f", "#3f8a5c"),
                mushroom("#d04a5a", "#f6ecff"), stone("#3a2e4e", "#5a4a70"), flower("#8ac8ff", "#f6ecff", h=6)]
    # Herbst: Laubhaufen, Kürbis, brauner Pilz, Büschel
    leaves = new()
    for x, y, c in ((5, 15, "#a04a2a"), (6, 14, "#c0702a"), (7, 15, "#7a2e26"), (8, 14, "#d08a3a"), (9, 15, "#a04a2a"),
                    (10, 14, "#c0702a"), (11, 15, "#7a2e26"), (7, 13, "#d08a3a"), (9, 13, "#a04a2a"), (8, 12, "#c0702a"), (6, 15, "#5a2420"), (10, 15, "#5a2420")):
        px(leaves, x, y, c)
    pump = new()
    for dy in range(4):
        for dx in range(-3 + (dy in (0, 3)), 4 - (dy in (0, 3))):
            px(pump, 8 + dx, 12 + dy, "#d0702a" if dx % 2 else "#b05820")
    px(pump, 8, 11, "#3a5a30"); px(pump, 9, 10, "#3a5a30"); px(pump, 6, 13, "#f0a050")
    D["herbst"] = [leaves, pump, mushroom("#8a5a3a", "#d0b090"), tuft("#7a5a2a", "#9a6a30"), flower("#d08a3a", "#5a2420", "#5a4a26"),
                   stone("#3a2a34", "#5a4048")]
    # Winter: Schneehäufchen, Eisblume, verschneiter Stein, kleiner Tannen-Spross
    pile = new()
    for x in range(4, 12):
        px(pile, x, 15, "#b8c4e8")
    for x in range(5, 11):
        px(pile, x, 14, "#dce6ff" if x < 8 else "#b8c4e8")
    for x in range(6, 9):
        px(pile, x, 13, "#f6f8ff")
    sprout = new()
    for i, hw in enumerate((0, 1, 1, 2, 2, 3)):
        for dx in range(-hw, hw + 1):
            px(sprout, 8 + dx, 10 + i, "#2c4a4a" if i % 2 else "#dce6ff" if dx < 0 else "#3a5a5a")
    D["winter"] = [pile, flower("#8ad0ff", "#f6f8ff", "#4a6a8a"), stone("#4a5478", "#dce6ff"), sprout, tuft("#7f8cbc", "#b8c4e8")]
    # Wüste: kleiner Kaktus, Feigenkaktus, trockenes Büschel, Knöchelchen, Sandstein
    cac = new()
    for y in range(9, 16):
        px(cac, 8, y, "#3e6246"); px(cac, 9, y, "#2c4a34")
    for y in range(10, 13):
        px(cac, 6, y, "#3e6246")
    px(cac, 7, 12, "#3e6246"); px(cac, 8, 8, "#ff8ac0")
    pear = new()
    for cx, cy in ((7, 13), (9, 12), (8, 10)):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if abs(dx) + abs(dy) < 2:
                    px(pear, cx + dx, cy + dy, "#466246" if dx < 0 else "#2c4a34")
    px(pear, 8, 15, "#2c4a34"); px(pear, 7, 14, "#2c4a34"); px(pear, 8, 9, "#ffd36a")
    bone = new()
    for x in range(6, 11):
        px(bone, x, 15, "#e8dcc8")
    for x, y in ((5, 14), (5, 15), (11, 14), (11, 15)):
        px(bone, x, y, "#f6ecff")
    D["wueste"] = [cac, pear, tuft("#8a6a3a", "#a8804a"), bone, stone("#6a3a48", "#8a5060")]
    # Küste: Muschel, Seestern, Strandhafer, Kieselsteine
    shell = new()
    for dy in range(3):
        for dx in range(-2 + dy // 2, 3 - dy // 2):
            px(shell, 8 + dx, 13 + dy, "#f0c8b0" if (dx + dy) % 2 else "#d0a090")
    px(shell, 8, 12, "#f6ecff")
    star = new()
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, -1), (2, 1), (-2, 1), (0, -2), (1, 1), (-1, 1), (2, 2), (-2, 2)):
        px(star, 8 + dx, 13 + dy, "#ff8a6a" if dy < 1 else "#d05a4a")
    D["kueste"] = [shell, star, tuft("#2e4a40", "#4a6a50"), stone("#3a4a6a", "#6a7aa0"), flower("#f6ecff", "#ffe08a", "#2e4a40", 4)]
    # Kristall: kleine Kristalle in Türkis/Violett, Leuchtpilz
    def crystal(c, hi):
        img = new()
        for dx, h in ((0, 7), (-2, 4), (2, 5)):
            for i in range(h):
                px(img, 8 + dx, 15 - i, hi if i == h - 1 else c)
                if i < h - 2:
                    px(img, 9 + dx, 15 - i, "#2a1e4a")
        return img
    D["kristall"] = [crystal("#4ee0d0", "#d8fffa"), crystal("#a070ff", "#e8d8ff"), mushroom("#4ee0d0", "#d8fffa"),
                     stone("#2a1e4a", "#5ad0d0"), tuft("#3a2e5e", "#5a4a8e")]
    return D


# ---------------------------------------------------------------- Himmel 32x32
def sky_extra():
    frames, anims = [], {}
    # Heißluftballon: Hülle in Streifen, Korb, Flamme flackert
    for f in range(2):
        img = blank(32, 32)
        cx, cy, r = 16, 11, 9
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                dx, dy = x - cx + 0.5, y - cy + 0.5
                if dx * dx / (r * r) + dy * dy / ((r + 1) ** 2) <= 1:
                    stripe = int((dx + r) / 4) % 2
                    c = ("#ff8a6a" if stripe else "#ffd36a") if dx < 2 else ("#c05a4a" if stripe else "#c8a040")
                    px(img, x, y, c)
        for y in range(cy + r - 1, cy + r + 3):
            w = cy + r + 3 - y
            px(img, cx - w, y, "#5a3c40"); px(img, cx + w, y, "#5a3c40")
        for x in range(cx - 3, cx + 4):
            for y in range(25, 28):
                px(img, x, y, "#7a5030" if y > 25 else "#a87040")
        px(img, cx, 23, "#ffd36a" if f == 0 else "#ff8a4a"); px(img, cx, 22 + f, "#fff0b0")
        frames.append(img)
    anims["balloon"] = {"frames": [0, 1], "fps": 3}
    # Himmelslaterne: kleines Papierlicht
    for f in range(2):
        img = blank(32, 32)
        for y in range(12, 20):
            hw = 2 + (y - 12) // 4
            for x in range(16 - hw, 16 + hw + 1):
                px(img, x, y, "#ffd890" if (x == 16 - hw or y == 12) else "#ffb45a" if f == 0 else "#ff9a4a")
        px(img, 16, 20, "#fff0b0" if f == 0 else "#ffd890")
        frames.append(img)
    anims["lantern"] = {"frames": [2, 3], "fps": 4}
    return strip(frames), anims


def caravan():
    """Umzugs-Karawane nach dem Kernbruch: Planwagen (vom Fohlen gezogen) und Handkarren mit Hausrat. 40x24."""
    OUT, WOOD, WOOD_HI, WOOD_DK = "#120c1c", "#7a4a2a", "#a87040", "#4a2c22"
    CLOTH, CLOTH_HI, CLOTH_DK = "#e8dcc8", "#fff4e0", "#b8a890"
    frames, anims = [], {}

    def wheel(img, cx, cy, f):
        for a in range(0, 360, 10):
            r = math.radians(a)
            px(img, round(cx + 4 * math.cos(r)), round(cy + 4 * math.sin(r)), OUT)
        for a in range(0, 360, 12):
            r = math.radians(a)
            px(img, round(cx + 3 * math.cos(r)), round(cy + 3 * math.sin(r)), WOOD)
        for k in range(4):
            r = math.radians(k * 45 + f * 22.5)
            for d in (1, 2):
                px(img, round(cx + d * math.cos(r)), round(cy + d * math.sin(r)), WOOD_HI)
                px(img, round(cx - d * math.cos(r)), round(cy - d * math.sin(r)), WOOD_HI)
        px(img, cx, cy, "#d8c8e8")

    # Planwagen
    for f in range(2):
        img = blank(40, 24)
        for x in range(6, 35):  # Wagenkasten
            for y in range(13, 18):
                px(img, x, y, OUT if y in (13, 17) or x in (6, 34) else (WOOD_HI if y == 14 else WOOD if (x // 4) % 2 else WOOD_DK))
        for x in range(8, 33):  # Plane als Bogen
            dx = (x - 20) / 13
            top = round(4 + 5 * dx * dx)
            for y in range(top, 13):
                c = OUT if y == top else (CLOTH_HI if y == top + 1 else CLOTH_DK if x % 6 == 0 else CLOTH)
                px(img, x, y, c)
        for y in range(6, 13):  # Öffnung hinten (dunkel) mit warmem Licht
            px(img, 9, y, OUT); px(img, 10, y, "#3a2440")
        px(img, 10, 10, "#ffb45a"); px(img, 10, 11, "#ffd890")
        for x in range(34, 39):  # Deichsel
            px(img, x, 15, WOOD_DK)
        px(img, 5, 12, "#5a3a2c"); px(img, 5, 13, "#ffd36a" if f == 0 else "#ffb45a")  # Laterne hinten
        wheel(img, 12, 19, f); wheel(img, 28, 19, f)
        frames.append(img)
    anims["wagon"] = {"frames": [0, 1], "fps": 4}
    # Handkarren mit Kisten, Fass und Topfpflanze
    for f in range(2):
        img = blank(40, 24)
        for x in range(12, 30):
            for y in range(16, 19):
                px(img, x, y, OUT if y == 18 or x in (12, 29) else WOOD)
        for x in range(29, 36):
            px(img, x, 15 - (x - 29) // 3, WOOD_DK)
        for x in range(13, 20):  # Kiste
            for y in range(10, 16):
                px(img, x, y, OUT if x in (13, 19) or y in (10, 15) else ("#b08850" if (x + y) % 5 else "#8a6a3a"))
        for x in range(21, 27):  # Fass
            for y in range(9, 16):
                px(img, x, y, OUT if x in (21, 26) or y == 9 else ("#6a4a32" if y in (11, 14) else "#8a5a3a"))
        px(img, 16, 8, "#3e7a3a"); px(img, 15, 7, "#6fc98a"); px(img, 17, 7, "#6fc98a"); px(img, 16, 6, "#ff9ad0")  # Pflanze
        for y in range(5, 10):
            px(img, 24, y, "#d8c8e8")  # kleine Fahne
        px(img, 25, 5, "#ffd36a"); px(img, 26, 5, "#ffd36a"); px(img, 25, 6, "#ffb14a")
        wheel(img, 20, 19, f)
        frames.append(img)
    anims["cart"] = {"frames": [2, 3], "fps": 4}
    return strip(frames), anims


def add_oberwelt(sheets):
    builders = {"herbst": (far_herbst, near_herbst), "winter": (far_winter, near_winter), "wueste": (far_wueste, near_wueste),
                "kueste": (far_kueste, near_kueste), "kristall": (far_kristall, near_kristall)}
    for name, (fa, ne) in builders.items():
        sheets[f"mountains_{name}"] = (strip([fa(), ne()]), W, H, {"far": {"frames": [0], "fps": 1}, "near": {"frames": [1], "fps": 1}})
    frames, anims = [], {}
    for name in ("tal", "herbst", "winter", "wueste", "kueste", "kristall"):
        a = len(frames)
        frames += skyline(name)
        anims[f"mid_{name}"] = {"frames": [a, a, a, a + 1], "fps": 0.5}
    sheets["skyline"] = (strip(frames), W, H, anims)
    frames, anims = [], {}
    for biome, imgs in deco_sprites().items():
        for i, img in enumerate(imgs):
            anims[f"{biome}_{i + 1}"] = {"frames": [len(frames)], "fps": 0}
            frames.append(img)
    sheets["surface_deco"] = (strip(frames), 16, 16, anims)
    img, anims = sky_extra()
    sheets["sky_extra"] = (img, 32, 32, {k: v for k, v in anims.items()})
    img, anims = caravan()
    sheets["caravan"] = (img, 40, 24, anims)
