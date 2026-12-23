"""Runde 53 (Stil vereinheitlichen, Paket Mine): Jadegarten-Höhle neu.

Vorher: Rückwand `bg_jade_1/2` mit Schachbrett-Flecken (Bayer-Muster aus `biome_base`) und
`mid_jade` als flache türkise Stäbe in einer Farbe. Jetzt:
- Rückwand: ruhige Steinplatten in 4 Tönen (weiches, kachelbares Rauschen, kein Schachbrett),
  Jade-Adern mit Licht oben links und Schatten unten rechts, kleine Jade-Knollen. Fern = matt,
  dunkel, ohne Umriss.
- Mitte: Kristall-Gruppen mit Facetten (Lichtseite, Grat, Schattenseite, dunkle Kante),
  Wachstums-Linien, Spitzen mit Glanzpunkt und ein Geröll-Sockel, aus dem sie wachsen.

Läuft in make_sprites.py nach allen Runden (`add_jade53`). Nur diese Bilder neu schreiben
(ohne das ganze make_sprites): python3 tools/sprites_jade53.py --schreiben
"""
import json
import math
import os
import random
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "assets")
CLEAR = (0, 0, 0, 0)
MW, MH = 256, 192


def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


DEEP = hexc("#120c1c")
# Leiter für die ferne Rückwand: von Fels-Schatten bis matter Jade (keine helle Spitze)
WALL = [lerp(hexc("#0c2a24"), DEEP, .5), lerp(hexc("#0c2a24"), DEEP, .36), lerp(hexc("#0c2a24"), DEEP, .22),
        lerp(hexc("#123832"), DEEP, .24)]
VEIN = [lerp(hexc("#1a7a5a"), DEEP, .62), lerp(hexc("#1a7a5a"), DEEP, .42), lerp(hexc("#3ac88a"), DEEP, .52),
        lerp(hexc("#7ae0b0"), DEEP, .5)]
# Leiter der Kristalle (Mitte): dunkle Kante, Schatten, Körper, Licht, Grat, Glanz (warm, nie weiß)
CRY = [lerp(hexc("#0c2a24"), DEEP, .3), hexc("#14564a"), hexc("#1f7a64"), hexc("#2fa07c"), hexc("#55c89a"),
       hexc("#9ae6be"), hexc("#e8f6d0")]
ROCK = [lerp(hexc("#1a2a2c"), DEEP, .35), hexc("#22363a"), hexc("#2e484a"), hexc("#3e5c5a")]


# ------------------------------------------------------------------ kachelbares weiches Rauschen
def tile_noise(seed, cells):
    rng = random.Random(seed)
    g = [[rng.random() for _ in range(cells)] for _ in range(cells)]

    def at(x, y):
        fx, fy = x / 64 * cells, y / 64 * cells
        x0, y0 = int(fx) % cells, int(fy) % cells
        x1, y1 = (x0 + 1) % cells, (y0 + 1) % cells
        tx, ty = fx - int(fx), fy - int(fy)
        tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
        a = g[y0][x0] + (g[y0][x1] - g[y0][x0]) * tx
        b = g[y1][x0] + (g[y1][x1] - g[y1][x0]) * tx
        return a + (b - a) * ty
    return at


def bg_jade53(v):
    """Ferne Rückwand 64x64, kachelbar: Platten, Risse, Jade-Adern, Knollen."""
    img = Image.new("RGBA", (64, 64))
    px = img.load()
    n1, n2 = tile_noise(530 + v, 4), tile_noise(560 + v, 8)
    val = [[n1(x, y) * .7 + n2(x, y) * .3 for x in range(64)] for y in range(64)]
    for y in range(64):
        for x in range(64):
            t = val[y][x]
            k = 0 if t < .33 else 1 if t < .5 else 2 if t < .66 else 3
            px[x, y] = WALL[k] + (255,)
    # Licht oben links an den Platten-Kanten: wo es nach unten rechts dunkler wird, eine helle Kante
    for y in range(64):
        for x in range(64):
            a, b = val[y][x], val[(y + 1) % 64][(x + 1) % 64]
            if a > .5 and a - b > .045:
                px[x, y] = WALL[3] + (255,)
            elif a < .42 and b - a > .05:
                px[x, y] = WALL[0] + (255,)
    rng = random.Random(5300 + v)
    # feine dunkle Risse zwischen den Platten
    for _ in range(3):
        x, y = rng.randrange(64), rng.randrange(64)
        dx = rng.choice((-1, 1))
        for k in range(rng.randrange(10, 22)):
            if rng.random() < .85:
                px[x % 64, y % 64] = WALL[0] + (255,)
            y += 1
            if rng.random() < .45:
                x += dx
    # Jade-Adern: Kern + Licht links/oben + Schatten rechts/unten, mit Lücken
    for i in range(2 + v):
        x, y = rng.randrange(64), rng.randrange(64)
        dx = rng.choice((-1, 1))
        for k in range(26 + rng.randrange(22)):
            if rng.random() < .9:
                px[(x + 1) % 64, y % 64] = VEIN[0] + (255,)
                px[x % 64, y % 64] = VEIN[2 if k % 4 else 1] + (255,)
                if k % 3 == 0:
                    px[(x - 1) % 64, y % 64] = VEIN[1] + (255,)
                if k % 9 == 4:
                    px[x % 64, y % 64] = VEIN[3] + (255,)
            y += 1 if rng.random() < .75 else 0
            if rng.random() < .55:
                x += dx
            if rng.random() < .08:
                dx = -dx
    # kleine Jade-Knollen (2-4 px) mit Licht oben links
    for _ in range(3 + v):
        cx, cy, r = rng.randrange(64), rng.randrange(64), rng.choice((1, 1, 2))
        for yy in range(-r, r + 1):
            for xx in range(-r, r + 1):
                if xx * xx + yy * yy > r * r + r:
                    continue
                c = VEIN[1] if xx + yy > 0 else VEIN[2]
                if xx + yy <= -r:
                    c = VEIN[3]
                px[(cx + xx) % 64, (cy + yy) % 64] = c + (255,)
        px[(cx + r + 1) % 64, (cy + r) % 64] = VEIN[0] + (255,)
    return img


# ------------------------------------------------------------------ Kristalle (Mitte)
A = 214  # Deckkraft der Mitte (wie die alten Kristalle, Rückwand schimmert leicht durch)


def put(px, x, y, c, a=A):
    if 0 <= x < MW and 0 <= y < MH:
        px[x, y] = c + (a,)


def crystal(px, bx, by, h, w, lean, up, rng):
    """Ein Kristall: Fuß bei (bx, by), wächst nach oben (up) bzw. unten, Breite 2w+1, Neigung lean px je Reihe."""
    tip = max(3, w + 2)
    band = rng.randrange(6, 11)
    off = rng.randrange(band)
    for k in range(h):
        y = by - k if up else by + k
        cx = bx + lean * k
        ww = w if k < h - tip else max(0, round(w * (h - 1 - k) / tip))
        x0, x1 = round(cx - ww), round(cx + ww)
        ridge = round(cx - ww * .25)
        stria = (k + off) % band == 0 and k < h - tip
        for x in range(x0, x1 + 1):
            if x == x1 or (ww == 0):
                c = CRY[0]
            elif x == x0:
                c = CRY[4]
            elif x == ridge:
                c = CRY[5]
            elif x < ridge:
                c = CRY[3] if x - x0 > 1 else CRY[4]
            else:
                c = CRY[2] if x1 - x > 2 else CRY[1]
            if stria and x0 < x < x1:
                c = CRY[max(0, CRY.index(c) - 1)]
            put(px, x, y, c)
        if ww > 0:
            put(px, x0 - 1, y, CRY[0], 150)
    # Glanz an der Spitze
    ty = by - (h - 1) if up else by + (h - 1)
    tx = round(bx + lean * (h - 1))
    put(px, tx, ty, CRY[6] if up else CRY[5])
    put(px, tx - 1, ty + (1 if up else -1), CRY[5])


def rubble(px, cx, cy, w, h, rng, up):
    """Geröll-Sockel aus 3-6 kleinen Steinen mit Licht oben links."""
    for _ in range(rng.randrange(3, 7)):
        sx = cx + rng.randrange(-w, w + 1)
        r = rng.choice((2, 2, 3, 4))
        sy = cy - (r // 2 if up else -r // 2)
        for yy in range(-r, r + 1):
            for xx in range(-r - 1, r + 2):
                if (xx / (r + 1)) ** 2 + (yy / r) ** 2 > 1:
                    continue
                d = xx + yy
                c = ROCK[3] if d < -r * .6 else ROCK[2] if d < .5 else ROCK[1]
                if (xx / (r + 1)) ** 2 + (yy / r) ** 2 > .72 and d > 0:
                    c = ROCK[0]
                put(px, sx + xx, sy + yy, c, 230)


def mid_jade53(seed=404):
    img = Image.new("RGBA", (MW, MH), CLEAR)
    px = img.load()
    rng = random.Random(seed + 5300)
    for i in range(7):
        x = 14 + i * 36 + rng.randrange(-9, 10)
        up = i % 2 == 0
        by = MH - 3 if up else 2
        n = rng.randrange(2, 5)
        parts = []
        for j in range(n):
            h = rng.randrange(20, 74) if j == 0 else rng.randrange(10, 46)
            w = rng.choice((3, 4, 4, 5)) if j == 0 else rng.choice((2, 2, 3, 3))
            lean = rng.choice((-.22, -.12, 0, .12, .22)) * (1 if j % 2 else -1)
            parts.append((h, w, lean, x + (j - n // 2) * rng.randrange(4, 8)))
        # kleine hinten, große vorn
        for h, w, lean, xx in sorted(parts, key=lambda p: p[0]):
            crystal(px, xx, by, h, w, lean, up, rng)
        rubble(px, x, by, 7, 4, rng, up)
    return img


# ------------------------------------------------------------------ einsetzen
def add_jade53(sheets):
    img, fw, fh, anims = sheets["biome_bg"]
    for v in (1, 2):
        f = anims[f"bg_jade_{v}"]["frames"][0]
        img.paste(bg_jade53(v), (f * fw, 0))
    img, fw, fh, anims = sheets["biome_mid"]
    f = anims["mid_jade"]["frames"][0]
    img.paste(Image.new("RGBA", (fw, fh), CLEAR), (f * fw, 0))
    m = mid_jade53()
    img.paste(m, (f * fw, 0), m)


def write_only():
    with open(os.path.join(ROOT, "sprites.json")) as fh:
        man = json.load(fh)["sprites"]
    sheets = {}
    for name in ("biome_bg", "biome_mid"):
        s = man[name]
        sheets[name] = (Image.open(os.path.join(ROOT, s["file"])).convert("RGBA"), s["frameW"], s["frameH"], s["animations"])
    add_jade53(sheets)
    for name, (img, *_r) in sheets.items():
        img.save(os.path.join(ROOT, man[name]["file"]))


if __name__ == "__main__":
    if "--schreiben" in sys.argv:
        write_only()
