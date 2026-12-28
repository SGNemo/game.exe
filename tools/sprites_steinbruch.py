"""Runde 34 (Wunsch der Person: Stein ist schwer zu bekommen): Steinbruch und Sägewerk im Sheet `env_grand`.

Gleiche Sprache wie die anderen Funktionsgebäude (sprites_grand.py): 64x56, Boden = unterste Reihe,
Steinsockel mit goldener Kante, Wimpel in der Schildfarbe, Wappen, dunkler Umriss.

Animationen (Wunsch der Person: „wenn es an ist, animiert“):
- `steinbruch` (8 Bilder): Kran hebt einen Steinblock aus der Felswand, Hacke schlägt, Staub, Lore rollt.
- `steinbruch_still` (1 Bild): alles steht.
- `saegewerk` (8 Bilder): Wasserrad dreht sich, Kreissäge läuft, Stamm wandert, Sägespäne fliegen.
- `saegewerk_still` (1 Bild).
Aufgerufen aus sprites_grand.add_grand. Vorschau: python3 tools/sprites_steinbruch.py -> /tmp/steinbruch.png
"""
import math

import sprites_grand as SG
from sprites_round1 import blank, outline
from sprites_round9 import px
from sprites_round11 import glow_dot

W, H, G = SG.W, SG.H, SG.G
R, hline, vline, line, disc = SG.R, SG.hline, SG.vline, SG.line, SG.disc
crate, window, shingles, planks = SG.crate, SG.window, SG.shingles, SG.planks

SG.FLAG.setdefault("steinbruch", "#b8b0c8")
SG.FLAG.setdefault("saegewerk", "#d89a5a")
FRAMES = 8


# ------------------------------------------------------------------ Steinbruch
def _cliff(img):
    """Felswand hinten links: zerklüftete Silhouette, abgestufte Bänke mit hellen frischen Schnittflächen."""
    benches = [(6, 22), (14, 30), (22, 36), (31, 41)]  # (Oberkante, rechtes Ende) je Bank
    def top(x):
        jag = (x * 5 + 3) % 7 // 3
        for y0, x1 in benches:
            if x <= x1:
                return y0 + (jag if x > x1 - 3 or x < 3 else 0)
        return None
    for x in range(1, 42):
        t = top(x)
        if t is None:
            continue
        for y in range(t, G + 1):
            h = (x * 7 + y * 13 + (x // 5) * 3) % 19
            c = "stone_lo" if (y // 3) % 2 else "stone"
            if h == 0 or (x + y) % 11 == 0:
                c = "stone_dk"
            elif h == 7:
                c = "stone_hi"
            px(img, x, y, c)
    # frische Schnittflächen: helle Bank-Oberseite, darunter eine glatte gesägte Wand
    for y0, x1 in benches:
        for x in range(1, x1 - 2):
            px(img, x, y0, "pale_hi" if x % 5 else "pale")
            px(img, x, y0 + 1, "pale")
            px(img, x, y0 + 2, "pale_lo")
        for y in range(y0, y0 + 7):
            px(img, x1 - 2, y, "stone_dk")
    # angefangene, schon vorgezeichnete Blöcke (Fugen)
    for bx, by in ((8, 14), (16, 14), (24, 22), (12, 22), (30, 31), (20, 31)):
        vline(img, bx, by + 3, by + 6, "stone_dk")
        hline(img, bx - 5, bx, by + 6, "stone_dk")
        px(img, bx + 1, by + 3, "pale_lo")
    # Moos und Gras oben, ein Büschel hängt über
    for x in range(1, 20):
        px(img, x, 5, "moss" if x % 3 else "moss_hi")
        if x % 5 == 2:
            px(img, x, 4, "grass_hi"); px(img, x, 6, "moss_lo")
    for x in (3, 4, 11):
        vline(img, x, 6, 8, "moss_lo")


def _crane(img, f, run):
    """Holzkran (Dreibein + Ausleger) rechts von der Wand; Block hängt am Seil und hebt/senkt sich."""
    # Mast
    vline(img, 47, 8, G, "wood"); vline(img, 48, 8, G, "wood_lo")
    line(img, 47, 22, 53, G, "wood_lo")  # Stütze
    line(img, 48, 22, 42, G, "wood_lo")
    # Ausleger nach links über die Wand
    line(img, 48, 9, 30, 11, "wood")
    line(img, 48, 10, 30, 12, "wood_lo")
    line(img, 48, 8, 39, 4, "wood_lo")   # Abspannung
    line(img, 39, 4, 31, 10, "toast_lo")
    # Seilrolle oben, Kurbel mit Rad am Mast
    disc(img, 31, 12, 1.4, "metal_lo"); px(img, 31, 12, "metal_hi")
    cx, cy = 51, 36
    disc(img, cx, cy, 4.4, "wood_lo")
    disc(img, cx, cy, 3.2, "wood")
    a = (f * math.pi / 4) if run else 0.4
    for k in range(4):
        ang = a + k * math.pi / 2
        line(img, cx, cy, round(cx + math.cos(ang) * 3.6), round(cy + math.sin(ang) * 3.6), "toast_lo")
    px(img, cx, cy, "metal_hi")
    # Seil und Block: hebt sich über 8 Bilder (auf und ab)
    lift = (0, 2, 4, 6, 7, 6, 4, 2)[f] if run else 0
    by = 30 - lift
    vline(img, 31, 13, by - 1, "toast_lo")
    px(img, 31, by - 1, "metal")  # Haken
    R(img, 27, by - 1, 35, by + 6, "outline")
    R(img, 28, by, 34, by + 5, "pale")
    hline(img, 28, 34, by, "pale_hi"); vline(img, 34, by + 1, by + 5, "pale_lo"); hline(img, 28, 34, by + 5, "pale_lo")
    px(img, 29, by + 2, "white"); px(img, 32, by + 3, "pale_lo")
    # Seil vom Rad zum Mast
    line(img, cx - 1, cy - 4, 47, 10, "toast_lo")


def _cart(img, f, run):
    """Lore mit Steinen auf kurzer Schiene vorne rechts; rollt beim Laufen hin und her."""
    hline(img, 36, 63, G, "metal_lo")
    for x in range(37, 63, 4):
        px(img, x, G - 1, "wood_lo")
    dx = (0, 1, 2, 3, 3, 2, 1, 0)[f] if run else 0
    x0 = 52 + dx - 3
    R(img, x0, G - 7, x0 + 9, G - 3, "wood")
    hline(img, x0, x0 + 9, G - 7, "toast_hi"); hline(img, x0, x0 + 9, G - 5, "wood_lo")
    vline(img, x0, G - 7, G - 3, "metal_lo"); vline(img, x0 + 9, G - 7, G - 3, "metal_lo")
    # Steine in der Lore
    for i, (sx, sy, c) in enumerate(((1, -9, "pale"), (4, -10, "pale_hi"), (6, -9, "pale_lo"), (2, -8, "pale_lo"))):
        R(img, x0 + sx, G + sy, x0 + sx + 2, G + sy + 1, c)
    # Räder (drehen: Speiche wandert)
    for wx in (x0 + 2, x0 + 7):
        disc(img, wx, G - 2, 1.5, "outline")
        px(img, wx, G - 2, "metal_hi" if (f + wx) % 2 and run else "metal")


def _mason(img, f, run):
    """Kleiner Steinmetz-Krümel mit Hacke an der unteren Bank; schlägt beim Laufen, Staub stiebt."""
    x, y = 20, G
    # Körper (Krümel-braun, Helm gelb)
    R(img, x - 2, y - 6, x + 2, y - 1, "crumb")
    hline(img, x - 2, x + 2, y - 6, "crumb_hi")
    px(img, x - 3, y - 4, "crumb_lo"); px(img, x + 3, y - 4, "crumb_lo")
    R(img, x - 2, y - 8, x + 2, y - 7, "gold"); px(img, x - 1, y - 8, "gold_hi")
    vline(img, x - 1, y - 5, y - 4, "outline"); vline(img, x + 1, y - 5, y - 4, "outline")
    px(img, x - 2, y - 3, "cheek"); px(img, x + 2, y - 3, "cheek")
    vline(img, x + 2, y - 5, y - 1, "crumb_lo")
    px(img, x - 1, y, "choco"); px(img, x + 1, y, "choco")
    # Hacke: oben (Bild 0-1), Schlag (2-3) …
    up = (not run) or (f % 4) in (0, 1)
    if up:
        line(img, x + 3, y - 4, x + 5, y - 10, "wood")
        hline(img, x + 3, x + 7, y - 11, "metal_hi")
    else:
        line(img, x + 3, y - 4, x + 8, y - 6, "wood")
        vline(img, x + 9, y - 8, y - 4, "metal_hi")
    if run and (f % 4) in (2, 3):
        for k in range(4):
            dx = (k * 5 + f) % 7 - 1
            dy = (k * 3 + f) % 4
            px(img, x + 9 + dx, y - 7 - dy, "pale_hi" if k % 2 else "smoke", 200)
        px(img, x + 10, y - 9, "spark")


def steinbruch(f=0, run=True):
    img = blank(W, H)
    _cliff(img)
    SG.plinth(img, 36, 46, 50, seed=5)  # Sockel unter dem Kran
    _crane(img, f, run)
    # Steinhaufen fertiger Blöcke vorne links
    for i, (bx, by) in enumerate(((2, G - 4), (7, G - 4), (4, G - 8), (12, G - 4))):
        R(img, bx, by, bx + 4, by + 3, "pale" if i % 2 else "pale_lo")
        hline(img, bx, bx + 4, by, "pale_hi"); vline(img, bx + 4, by, by + 3, "stone_lo")
        hline(img, bx, bx + 4, by + 3, "stone_lo")
    _mason(img, f, run)
    _cart(img, f, run)
    outline(img)
    # Laterne am Mast (nach dem Umriss, leuchtet)
    SG.lantern(img, 45, 24, f if run else 0)
    SG.crest(img, 47, 46, "steinbruch", f if run else 0)
    SG.pennant(img, 48, 8, f if run else 1, "steinbruch", 6)
    # Staubwolke an der Wand beim Abbau
    if run:
        for k in range(3):
            t = (f + k * 3) % 8
            dx, dy = 38 - t * 2, 20 - t
            if t < 6:
                px(img, dx, dy, "smoke", 160 - t * 20)
                px(img, dx + 1, dy, "pale_hi", 120 - t * 15)
    return img


# ------------------------------------------------------------------ Sägewerk
def _wheel(img, cx, cy, r, f, run):
    """Wasserrad mit Schaufeln; dreht sich beim Laufen (8 Bilder = 1/2 Umdrehung bei 8 Schaufeln)."""
    a0 = (f * math.pi / 16) if run else 0.2
    disc(img, cx, cy, r, "wood_lo")
    disc(img, cx, cy, r - 1.5, "night")
    for k in range(8):
        ang = a0 + k * math.pi / 4
        line(img, cx, cy, round(cx + math.cos(ang) * (r - 1)), round(cy + math.sin(ang) * (r - 1)), "wood")
        # Schaufel außen
        sx, sy = cx + math.cos(ang) * r, cy + math.sin(ang) * r
        px(img, round(sx), round(sy), "toast_hi")
        px(img, round(cx + math.cos(ang) * (r + 1)), round(cy + math.sin(ang) * (r + 1)), "wood")
    disc(img, cx, cy, 1.6, "metal"); px(img, cx, cy, "metal_hi")


def _water(img, f, run):
    """Wasserrinne von oben aufs Rad, Becken unten mit Wellen."""
    R(img, 46, 13, 63, 14, "wood"); hline(img, 46, 63, 15, "wood_lo")
    for x in range(47, 63):
        px(img, x, 12, "sky" if (x + f) % 3 else "sky_hi")
    if run:
        for y in range(15, 24):
            px(img, 47, y, "sky_hi" if (y + f) % 3 == 0 else "sky")
            px(img, 48, y, "sky" if (y + f) % 2 else "sky_lo")
    # Becken
    R(img, 44, G - 3, 63, G, "sky_lo")
    for x in range(44, 64):
        if (x + (f if run else 0)) % 4 == 0:
            px(img, x, G - 3, "sky_hi")


def _saw(img, f, run):
    """Kreissäge im offenen Schuppen, Stamm auf dem Sägebock wandert, Späne fliegen."""
    cx, cy, r = 30, 40, 5
    a0 = (f * math.pi / 6) if run else 0
    disc(img, cx, cy, r, "metal_lo")
    disc(img, cx, cy, r - 1, "metal")
    for k in range(10):
        ang = a0 + k * math.pi / 5
        px(img, round(cx + math.cos(ang) * r), round(cy + math.sin(ang) * r), "metal_hi")
    for k in range(3):
        ang = a0 + k * 2 * math.pi / 3
        px(img, round(cx + math.cos(ang) * 2), round(cy + math.sin(ang) * 2), "metal_hi")
    disc(img, cx, cy, 1, "iron_lo")
    # Sägetisch
    R(img, 14, 45, 46, 46, "wood"); hline(img, 14, 46, 45, "toast_hi")
    for x in (16, 43):
        vline(img, x, 47, G, "wood_lo")
    # Stamm (wandert nach rechts zur Säge)
    shift = (0, 1, 1, 2, 2, 3, 3, 4)[f] if run else 2
    x0, x1 = 12 + shift, 27 + shift
    R(img, x0, 41, min(x1, cx - 1), 44, "wood")
    hline(img, x0, min(x1, cx - 1), 41, "toast_hi")
    hline(img, x0, min(x1, cx - 1), 44, "wood_lo")
    for x in range(x0 + 2, min(x1, cx - 1), 4):
        px(img, x, 42, "wood_lo")
    # Stirnseite mit Jahresringen
    R(img, x0 - 1, 41, x0, 44, "toast"); px(img, x0 - 1, 42, "toast_hi"); px(img, x0, 43, "toast_lo")
    # geschnittene Bretter rechts
    for i in range(3):
        R(img, 36, 43 - i * 2, 45, 43 - i * 2, "toast_hi" if i % 2 else "toast")
    # Späne
    if run:
        for k in range(5):
            t = (f + k * 2) % 8
            sx = cx + 2 + t
            sy = cy - 4 - (t * (8 - t)) // 4
            px(img, sx, sy, "toast_hi" if k % 2 else "pale")


def saegewerk(f=0, run=True):
    img = blank(W, H)
    SG.plinth(img, 8, 44, 47, seed=2)
    # Schuppen: Holzwände hinten, offene Front
    planks(img, 9, 24, 44, 46, base="wood", lo="wood_lo", hi="toast_hi", step=3, nails=False)
    R(img, 12, 30, 41, 46, "night")  # offenes Inneres
    # Pfosten
    for x in (9, 10, 43, 44):
        vline(img, x, 22, 46, "wood" if x in (9, 43) else "wood_lo")
    # Dach (Schindeln)
    shingles(img, 5, 48, 12, 23, base="roof2", lo="roof2_lo", hi="roof2_hi", slope=2)
    # Giebelfenster
    window(img, 24, 16, 5, 4, f if run else 0, 0, cross=True)
    # Wasserrad rechts außen
    _water(img, f, run)
    _wheel(img, 53, 32, 9, f, run)
    # Achse vom Rad in den Schuppen
    hline(img, 44, 52, 32, "metal_lo")
    _saw(img, f, run)
    # Holzstapel links vor dem Schuppen
    for i in range(3):
        for j in range(3 - i):
            cx = 3 + j * 3 + i
            cy = G - 1 - i * 3
            disc(img, cx, cy, 1.5, "wood")
            px(img, cx, cy, "toast_hi")
    outline(img)
    SG.lantern(img, 12, 26, f if run else 0)
    SG.crest(img, 27, 27, "saegewerk", f if run else 0)
    SG.pennant(img, 41, 15, f if run else 1, "saegewerk", 6)
    return img


def add_frames(frames, anims):
    """Hängt die Bilder an die Liste aus sprites_grand.add_grand an."""
    for name, fn, fps in (("steinbruch", steinbruch, 7), ("saegewerk", saegewerk, 8)):
        anims[name] = (list(range(len(frames), len(frames) + FRAMES)), fps)
        frames += [fn(f, True) for f in range(FRAMES)]
        anims[name + "_still"] = ([len(frames)], 1)
        frames.append(fn(0, False))


if __name__ == "__main__":
    from PIL import Image
    tiles = [steinbruch(f) for f in range(FRAMES)] + [steinbruch(0, False)] + [saegewerk(f) for f in range(FRAMES)] + [saegewerk(0, False)]
    out = Image.new("RGBA", (9 * (W + 4), 2 * (H + 4)), (70, 60, 100, 255))
    for i, t in enumerate(tiles):
        out.paste(t, ((i % 9) * (W + 4) + 2, (i // 9) * (H + 4) + 2), t)
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save("/tmp/steinbruch.png")
