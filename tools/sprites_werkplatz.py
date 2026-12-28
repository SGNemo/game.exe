"""Runde 52 (Wunsch der Person: Steinbruch und Sägewerk an die Dorfränder, dort soll man arbeiten sehen):
Bilder für die Werkplätze neben den beiden Werken.

- Sheet `werk_fels` (16x56, Boden = unterste Reihe): eine lange Steinbruch-Wand in Scheiben `f0` … `f11`
  (f0 liegt am Gebäude) und je Länge ein passendes Ende `e1` … `e12` (fällt zum Boden ab). Das Spiel legt
  so viele Scheiben nebeneinander, wie die Werk-Stufe hergibt; die Kanten passen, weil alles aus einem Bild
  geschnitten ist. Gemalt mit Blick nach rechts zum Gebäude (Steinbruch steht ganz links im Dorf).
  In der Wand: Bänke mit frisch geschnittenem hellem Stein, Moos oben, Abbau-Nischen `NICHES` (Lage in
  Pixeln vom Gebäude aus, das Spiel stellt dort die Steinhauer hin).
- Sheet `werkplatz` (32x32, Boden = unterste Reihe): Rohblock, Steinstapel 1-4, Schubkarre, Lore voll/leer,
  Schienen, Laterne an/aus, Baumstumpf (mit Axt), Setzlinge 1-3, liegender Stamm, Holzstapel 1-4, Sägebock.

Stil wie die Gebäude (sprites_grand/sprites_steinbruch): Farben aus der Spiel-Palette (Stein und Putz färbt
das Spiel je Biom um wie die Gebäude, Nadeln wie die Dorfbäume), Licht oben links, dunkler Umriss.
Vorschau: python3 tools/sprites_werkplatz.py --vorschau -> /tmp/werkplatz.png
Nur diese beiden Sheets neu schreiben: python3 tools/sprites_werkplatz.py --schreiben
"""
import json
import math
import os
import sys

from PIL import Image

import make_sprites as M

FW, FH = 16, 56          # Scheiben der Felswand
SLICES = 12
WALL_W = FW * SLICES
IW, IH = 32, 32          # Kleinkram
CLEAR = (0, 0, 0, 0)

# Pinien-Farben wie env_tree (das Spiel färbt sie je Biom wie die Dorfbäume um)
PINE = {"pine_dk": "#123034", "pine_lo": "#183c40", "pine": "#2a5f5c", "pine_hi": "#3f8a7a", "pine_sp": "#5aa88e", "bark": "#7a5040"}


def col(c):
    if c in PINE:
        c = PINE[c]
    if c.startswith("#"):
        return (int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16), 255)
    return M.rgba(c)


def h01(*a):
    """fester Zufall 0..1 aus ganzen Zahlen"""
    v = 0x9E3779B1
    for x in a:
        v = ((v ^ (int(x) & 0xFFFFFFFF)) * 0x85EBCA6B) & 0xFFFFFFFF
        v ^= v >> 13
    return (v & 0xFFFF) / 65536


class Pic:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.img = Image.new("RGBA", (w, h), CLEAR)
        self.pxl = self.img.load()

    def p(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.pxl[x, y] = col(c)

    def get(self, x, y):
        return self.pxl[x, y] if 0 <= x < self.w and 0 <= y < self.h else CLEAR

    def r(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.p(xx, yy, c)

    def hl(self, x0, x1, y, c):
        for x in range(x0, x1 + 1):
            self.p(x, y, c)

    def vl(self, x, y0, y1, c):
        for y in range(y0, y1 + 1):
            self.p(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for k in range(n + 1):
            self.p(round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n), c)

    def disc(self, cx, cy, rx, ry, c):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                    self.p(x, y, c)

    def outline(self, c="outline", bottom=False):
        src = self.img.copy().load()
        K = col(c)
        for y in range(self.h):
            for x in range(self.w):
                if src[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < self.w and 0 <= yy < self.h and src[xx, yy][3] > 200:
                        self.pxl[x, y] = K
                        break
        return self


# ------------------------------------------------------------------ Felswand
# Terrassen (Ende in Pixeln vom Gebäude aus, Höhe über dem Boden, Art): 'gras' = alte Kante mit Moos,
# 'schnitt' = frisch abgebaute Bank mit hellem Stein obendrauf
TERRACES = [(12, 45, "gras"), (30, 40, "schnitt"), (50, 47, "gras"), (68, 37, "schnitt"), (90, 43, "gras"),
            (110, 34, "schnitt"), (132, 44, "gras"), (150, 38, "schnitt"), (172, 46, "gras"), (WALL_W + 40, 36, "schnitt")]
# Abbau-Nischen unten in der Wand (Mitte in Pixeln vom Gebäude aus); dort stehen die Steinhauer
NICHES = [20, 58, 98, 140, 180]
NICHE_W, NICHE_H = 16, 17


def terrace(gx):
    for i, (x1, hgt, kind) in enumerate(TERRACES):
        if gx < x1:
            return i, hgt, kind
    return len(TERRACES) - 1, TERRACES[-1][1], TERRACES[-1][2]


def base_height(gx):
    """Höhe der Terrassen mit schrägen, ausgebrochenen Übergängen (keine senkrechten Stufen)"""
    i, hgt, _ = terrace(gx)
    if i > 0:
        x0 = TERRACES[i - 1][0]
        prev = TERRACES[i - 1][1]
        w = 4 + int(h01(i, 41) * 4)
        if gx - x0 < w:
            u = (gx - x0 + 1) / (w + 1)
            hgt = round(prev + (hgt - prev) * (u * u * (3 - 2 * u)))
    return hgt


def wall_top(gx, end=None):
    """Oberkante (Zeile im 56er-Bild) an der Stelle gx; mit end = Länge der Wand fällt sie danach ab."""
    hgt = base_height(gx)
    jag = (1 if h01(gx // 2, 7) < 0.3 else 0) + (1 if h01(gx // 3, 11) < 0.12 else 0)
    if end is not None and gx >= end - 1:
        u = (gx - end + 1) / FW
        hgt = round(hgt * max(0.0, 1 - u ** 0.8) + 2 * (1 - u))
        if hgt <= 1:
            return None
    return FH - hgt + jag


def niche_at(gx):
    for c in NICHES:
        if abs(gx - c) <= NICHE_W // 2:
            return c
    return None


def wall_pixel(gx, y, top):
    """Farbe der Wand an (gx, y); y = Zeile im Bild, top = Oberkante dieser Spalte."""
    d = y - top
    g = FH - 1 - y  # Höhe über dem Boden
    _, _, kind = terrace(gx)
    # Kappe der Terrasse
    if kind == "gras":
        if d == 0:
            return "grass_hi" if h01(gx, 3) < 0.35 else "grass"
        if d == 1:
            return "grass_lo" if h01(gx, 5) < 0.6 else "moss_dk"
        if d == 2 and h01(gx, 9) < 0.25:
            return "grass_lo"
    else:
        if d == 0:
            return "pale_hi" if gx % 5 else "pale"
        if d == 1:
            return "pale"
        if d == 2:
            return "pale_lo"
    # Nische: frisch geschnittene Blockwand (hell), oben ein Schattenrand
    c = niche_at(gx)
    if c is not None and g < NICHE_H:
        lx = gx - (c - NICHE_W // 2)
        if g == NICHE_H - 1:
            return "stone_dk"
        if g == NICHE_H - 2:
            return "pale_lo"
        if lx == 0:
            return "stone_dk"
        if lx == NICHE_W:
            return "pale_lo"
        # große geschnittene Flächen mit Bohrlöchern (senkrechte Punktreihen) statt Mauerwerk
        if g == 8 and h01(c, 3) < 0.7:
            return "pale_lo"
        if lx in (5, 11) and g % 2 == 0 and g < NICHE_H - 3:
            return "pale_lo"
        if lx == 1 or g == NICHE_H - 3:
            return "pale_hi"
        return "pale" if h01(gx, y) > 0.1 else "pale_hi"
    # Gestein: unregelmäßige Brocken (Voronoi, flach gedrückt wie Schichten), dunkle Risse
    # dazwischen, Licht oben links an jedem Brocken, Schatten unten rechts
    tilt = 2.2 * math.sin(gx * 0.07 + 1.3)
    own, edge = rock_cell(gx, y + tilt)
    up, _ = rock_cell(gx, y - 1 + tilt)
    left, _ = rock_cell(gx - 1, y + tilt)
    down, _ = rock_cell(gx, y + 1 + tilt)
    right, _ = rock_cell(gx + 1, y + tilt)
    tone = h01(*own, 5)
    base = "stone_hi" if tone < 0.08 else ("stone" if tone < 0.62 else "stone_lo")
    if g < 3 and base == "stone_hi":
        base = "stone"
    if d > 2 and edge < 0.9 and h01(*own, 6) < 0.85:
        return "stone_dk"
    if d == 3:
        return "stone_hi" if kind == "schnitt" else base
    if up != own or left != own:
        return "stone_hi"
    if down != own or right != own:
        return "stone_lo" if base != "stone_lo" else "stone_dk"
    # feine Körnung und ein Riss je größerem Brocken
    if h01(gx, y, 17) < 0.03:
        return "stone_lo" if base == "stone" else "stone"
    if h01(*own, 9) < 0.18 and abs((gx - own[0] * CELL_W) - (y - own[1] * CELL_H) * 0.7 - 3) < 0.5:
        return "stone_dk"
    return base


CELL_W, CELL_H = 12, 6


def rock_cell(x, y):
    """Nächster Brocken-Mittelpunkt (Zelle) und Abstand zur Grenze (zweitnächster - nächster)."""
    cx, cy = int(x // CELL_W), int(y // CELL_H)
    best = second = 1e9
    own = (cx, cy)
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            ax, ay = cx + i, cy + j
            px = (ax + 0.15 + 0.7 * h01(ax, ay, 1)) * CELL_W
            py = (ay + 0.15 + 0.7 * h01(ax, ay, 2)) * CELL_H
            dd = ((x - px) * 0.75) ** 2 + ((y - py) * 1.25) ** 2
            if dd < best:
                second, best, own = best, dd, (ax, ay)
            elif dd < second:
                second = dd
    return own, math.sqrt(second) - math.sqrt(best)


def paint_wall(end=None, x0=0, x1=WALL_W):
    """Wand von x0 bis x1 (Pixel vom Gebäude aus) als Bild mit Blick nach rechts (Gebäude rechts)."""
    pad = 2
    w = x1 - x0 + 2 * pad
    pic = Pic(w, FH)
    for i in range(w):
        gx = x0 - pad + i
        if gx < 0:
            continue
        top = wall_top(gx, end)
        if top is None:
            continue
        for y in range(top, FH):
            pic.p(w - 1 - i, y, wall_pixel(gx, y, top))
    # Grasbüschel oben und hängende Ranken an den Gras-Terrassen
    for i in range(w):
        gx = x0 - pad + i
        if gx < 0:
            continue
        top = wall_top(gx, end)
        if top is None:
            continue
        _, _, kind = terrace(gx)
        X = w - 1 - i
        if kind == "gras" and h01(gx, 21) < 0.22:
            pic.p(X, top - 1, "grass")
            if h01(gx, 22) < 0.4:
                pic.p(X, top - 2, "grass_hi")
        if kind == "gras" and h01(gx, 23) < 0.08:
            for k in range(2, 2 + int(h01(gx, 24) * 5)):
                pic.p(X, top + k, "grass_lo" if k % 2 else "moss_dk")
        if kind == "schnitt" and h01(gx, 25) < 0.07:
            pic.p(X, top - 1, "pale")  # loser Brocken auf der Bank
    # Schutt am Fuß
    for i in range(w):
        gx = x0 - pad + i
        if gx < 0 or wall_top(gx, end) is None:
            continue
        if h01(gx, 31) < 0.25 and niche_at(gx) is None:
            pic.p(w - 1 - i, FH - 1, "stone_hi" if h01(gx, 32) < 0.5 else "pale_lo")
    pic.outline()
    return pic.img, pad


def wall_frames():
    frames, anims = [], {}
    full, pad = paint_wall(None, 0, WALL_W + FW)
    W = full.width
    for k in range(SLICES):
        # Scheibe k liegt am Gebäude-Ende rechts: Pixel gx in [16k, 16k+16)
        right = W - pad - FW * k
        anims[f"f{k}"] = ([len(frames)], 1)
        frames.append(full.crop((right - FW, 0, right, FH)))
    for n in range(1, SLICES + 1):
        end = FW * n
        img, p2 = paint_wall(end, end - FW, end + FW)
        # nur das Stück hinter der letzten Scheibe (gx in [end, end+16))
        right = img.width - p2 - FW
        anims[f"e{n}"] = ([len(frames)], 1)
        frames.append(img.crop((right - FW, 0, right, FH)))
    return frames, anims


# ------------------------------------------------------------------ Kleinkram
def item(fn, *a):
    pic = Pic(IW, IH)
    fn(pic, *a)
    pic.outline()
    return pic.img


G = IH - 1  # Bodenzeile


def block(p, x, y, w, h, light=True):
    """geschnittener Steinblock mit Licht oben links"""
    p.r(x, y, w, h, "pale")
    p.hl(x, x + w - 1, y, "pale_hi")
    p.vl(x, y, y + h - 1, "pale_hi")
    p.hl(x, x + w - 1, y + h - 1, "pale_lo")
    p.vl(x + w - 1, y + 1, y + h - 1, "pale_lo")
    if w > 4 and h > 3:
        p.p(x + 2 + int(h01(x, y) * (w - 4)), y + 1 + int(h01(y, x) * (h - 3)), "pale_lo")


def rough(p):
    """Rohblock aus der Wand: kantig, Gestein mit einer hellen Schnittseite"""
    pts = [(9, G), (8, G - 8), (11, G - 12), (19, G - 13), (23, G - 9), (23, G)]
    for y in range(G - 13, G + 1):
        xs = []
        for i in range(len(pts)):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % len(pts)]
            if (y0 <= y < y1) or (y1 <= y < y0):
                xs.append(x0 + (y - y0) * (x1 - x0) / (y1 - y0))
        xs.sort()
        for a, b in zip(xs[::2], xs[1::2]):
            for x in range(round(a), round(b) + 1):
                band = (y // 3) % 2
                p.p(x, y, "stone" if band else "stone_lo")
    for x in range(12, 20):
        p.p(x, G - 12, "stone_hi")
    for y in range(G - 9, G):
        for x in range(18, 23):
            p.p(x, y, "pale" if (x + y) % 5 else "pale_lo")
        p.p(18, y, "pale_hi")
    p.line(12, G - 6, 15, G - 3, "stone_dk")
    p.p(10, G - 9, "stone_hi")


def pile(p, n):
    """gestapelte Blöcke, n = 1..4"""
    rows = [[(4, 6), (11, 7), (19, 6)], [(7, 6), (14, 7), (22, 5)], [(9, 6), (16, 6)], [(12, 6)]]
    y = G - 4
    for r in range(n):
        for x, w in rows[r][: (2 if n == 1 and r == 0 else 3)]:
            block(p, x + (r % 2), y, w, 5)
        y -= 5
    if n >= 3:  # Keil und Hammer am Stapel
        p.vl(27, G - 5, G, "wood"); p.r(26, G - 6, 3, 2, "metal")


def barrow(p, full=True):
    """Schubkarre, Rad links, Griffe rechts (fährt nach links zum Stapel)"""
    p.disc(8, G - 3, 3, 3, "wood_lo"); p.p(8, G - 3, "metal_hi")
    for x in range(8, 21):
        y0 = G - 9 + (x - 8) // 6
        p.vl(x, y0, G - 5, "toast" if x % 4 else "toast_lo")
    p.hl(8, 20, G - 9, "toast_hi")
    p.line(20, G - 6, 27, G - 9, "wood")
    p.vl(18, G - 4, G, "wood_lo")
    if full:
        block(p, 9, G - 13, 5, 4); block(p, 14, G - 12, 5, 4)


def rail(p):
    for x in range(0, IW, 4):
        p.r(x, G - 1, 3, 2, "wood_lo")
        p.p(x, G - 1, "wood")
    p.hl(0, IW - 1, G - 2, "metal_lo")
    p.hl(0, IW - 1, G - 3, "metal")


def rail_img():
    pic = Pic(IW, IH)
    rail(pic)
    return pic.img  # ohne Umriss: läuft nahtlos


def cart(p, full=True):
    p.r(8, G - 11, 16, 8, "metal_lo")
    p.hl(8, 23, G - 11, "metal_hi")
    p.hl(8, 23, G - 10, "metal")
    for x in (10, 15, 21):
        p.vl(x, G - 9, G - 4, "stone_dk")
    p.p(8, G - 9, "gold_lo"); p.p(23, G - 9, "gold_lo")
    for cx in (11, 20):
        p.disc(cx, G - 3, 2.2, 2.2, "stone_dk"); p.p(cx, G - 3, "metal")
    if full:
        p.disc(12, G - 12, 3, 2.2, "stone"); p.disc(18, G - 12, 3.5, 2.5, "stone_lo")
        p.p(11, G - 14, "stone_hi"); p.p(17, G - 14, "stone_hi")
        block(p, 14, G - 15, 4, 3)


def lamp(p, on):
    p.vl(16, G - 18, G, "wood"); p.vl(17, G - 18, G, "wood_lo")
    p.hl(16, 21, G - 18, "wood")
    p.vl(21, G - 17, G - 16, "metal_lo")
    p.r(19, G - 15, 5, 6, "metal_lo")
    p.r(20, G - 14, 3, 4, "torch" if on else "smoke")
    if on:
        p.p(20, G - 14, "torch_hi"); p.p(21, G - 13, "spark")
    p.hl(19, 23, G - 16, "metal")
    p.r(14, G - 1, 5, 2, "stone_lo")


def stump(p, axe=False):
    p.r(12, G - 4, 8, 5, "toast_lo")
    p.vl(12, G - 4, G, "wood_lo")
    p.vl(19, G - 4, G, "wood_lo")
    p.hl(11, 20, G, "wood_lo")
    p.hl(12, 19, G - 5, "toast_hi")
    p.hl(13, 18, G - 4, "toast")
    p.p(15, G - 5, "toast"); p.p(16, G - 4, "toast_hi")
    p.p(10, G, "wood"); p.p(21, G, "wood")  # Wurzeln
    if axe:
        p.line(17, G - 5, 22, G - 12, "wood")
        p.r(14, G - 7, 4, 3, "metal"); p.p(14, G - 7, "metal_hi")


def sapling(p, k):
    """junge Pinie, k = 1 (Spross) .. 3 (kleiner Baum)"""
    hgt = [0, 5, 11, 18][k]
    cx = 16
    p.vl(cx, G - hgt // 3, G, "wood")
    for i in range(hgt):
        y = G - 2 - i
        half = max(0, round((i if k == 1 else (hgt - i)) * (0.35 if k > 1 else 0.3)))
        if k == 1:
            half = 1 if i in (1, 3) else 0
        if k > 1 and i < 2:
            continue
        for x in range(cx - half, cx + half + 1):
            c = "pine" if x <= cx else "pine_lo"
            if x == cx - half:
                c = "pine_hi"
            if (i % 4 == 0) and x != cx:
                c = "pine_dk" if x > cx else "pine"
            p.p(x, y, c)
    p.p(cx, G - 1 - hgt, "pine_hi")
    p.p(cx - 3, G, "grass"); p.p(cx + 3, G, "grass_lo")


def log(p):
    """Liegender Stamm: Rinde mit Furchen, Licht oben, rundes Schnittende mit Jahresringen"""
    for x in range(5, 24):
        for y in range(G - 5, G + 1):
            r = y - (G - 5)
            c = "toast" if r == 0 else ("wood" if r == 1 else ("wood_lo" if r == 5 else "toast_lo"))
            if 1 < r < 5 and h01(x, y, 61) < 0.22:
                c = "wood_lo"  # Furche in der Rinde
            if r == 1 and h01(x, 62) < 0.3:
                c = "toast"
            p.p(x, y, c)
    p.p(9, G - 6, "toast_lo"); p.p(9, G - 7, "pine")  # Aststummel mit Trieb
    p.disc(24, G - 2.5, 3, 3.2, "toast_lo")
    p.disc(24, G - 2.5, 2.2, 2.4, "toast_hi")
    p.p(24, G - 3, "toast"); p.p(23, G - 2, "toast"); p.p(25, G - 1, "toast")
    p.p(24, G - 2, "toast_lo")


def logpile(p, n):
    """Stammstapel von vorne (Stirnseiten), n = 1..4"""
    rows = [5, 4, 3, 2][:n] if n > 1 else [3]
    y = G - 2
    for r, cnt in enumerate(rows):
        x0 = 16 - (cnt * 5) // 2 + 2
        for i in range(cnt):
            cx = x0 + i * 5
            p.disc(cx, y, 2.6, 2.6, "wood")
            p.disc(cx, y, 1.8, 1.8, "toast_hi")
            p.p(cx, y, "toast"); p.p(cx + 1, y + 1, "toast")
            p.p(cx + 2, y + 1, "wood_lo")
        y -= 4
    lo, hi = 16 - (rows[0] * 5) // 2 - 1, 16 + (rows[0] * 5) // 2 + 3
    p.vl(lo, G - 6, G, "wood"); p.vl(hi, G - 6, G, "wood_lo")  # Pflöcke


def sawhorse(p):
    p.line(9, G, 13, G - 7, "wood"); p.line(17, G, 13, G - 7, "wood_lo")
    p.line(19, G, 23, G - 7, "wood"); p.line(27, G, 23, G - 7, "wood_lo")
    p.r(5, G - 10, 23, 4, "toast_lo")
    p.hl(5, 27, G - 10, "toast")
    p.disc(27, G - 8, 2, 2.2, "toast_hi")
    p.p(15, G - 11, "pale"); p.p(16, G - 12, "pale_hi")  # Späne


def items():
    frames, anims = [], {}

    def add(name, img):
        anims[name] = ([len(frames)], 1)
        frames.append(img)
    add("rough", item(rough))
    for n in range(1, 5):
        add(f"pile_{n}", item(pile, n))
    add("barrow", item(barrow, True))
    add("barrow_empty", item(barrow, False))
    add("rail", rail_img())
    add("cart", item(cart, True))
    add("cart_empty", item(cart, False))
    add("lamp_on", item(lamp, True))
    add("lamp_off", item(lamp, False))
    add("stump", item(stump, False))
    add("stump_axe", item(stump, True))
    for k in range(1, 4):
        add(f"sapling_{k}", item(sapling, k))
    add("log", item(log))
    for n in range(1, 5):
        add(f"logpile_{n}", item(logpile, n))
    add("sawhorse", item(sawhorse))
    return frames, anims


def sheets_dict():
    wf, wa = wall_frames()
    it, ia = items()
    return {
        "werk_fels": (M.strip(wf), FW, FH, {k: {"frames": f, "fps": fps} for k, (f, fps) in wa.items()}),
        "werkplatz": (M.strip(it), IW, IH, {k: {"frames": f, "fps": fps} for k, (f, fps) in ia.items()}),
    }


def add_werkplatz(sheets):
    for name, (img, fw, fh, anims) in sheets_dict().items():
        sheets[name] = (img, fw, fh, anims)


def write_only():
    """Schreibt nur die beiden Sheets in assets/ und trägt sie in sprites.json ein (Rest bleibt gleich)."""
    root = os.path.join(os.path.dirname(__file__), "..", "assets")
    man_path = os.path.join(root, "sprites.json")
    man = json.load(open(man_path))
    for name, (img, fw, fh, anims) in sheets_dict().items():
        img.save(os.path.join(root, "sprites", f"{name}.png"))
        man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh, "frames": img.width // fw, "animations": anims}
    with open(man_path, "w") as f:
        json.dump(man, f, indent=2)
        f.write("\n")


def preview(path="/tmp/werkplatz.png"):
    sd = sheets_dict()
    wimg = sd["werk_fels"][0]
    # ganze Wand mit 6 Scheiben + Ende, daneben der Kleinkram
    n = 6
    out = Image.new("RGBA", (FW * (n + 1) + 20 + 11 * IW, max(FH, 2 * IH) + 8), (40, 32, 60, 255))
    anims = sd["werk_fels"][3]
    x = 2 + FW * n
    for k in range(n):
        f = anims[f"f{k}"]["frames"][0]
        out.alpha_composite(wimg.crop((f * FW, 0, f * FW + FW, FH)), (x - FW * k, 4))
    f = anims[f"e{n}"]["frames"][0]
    out.alpha_composite(wimg.crop((f * FW, 0, f * FW + FW, FH)), (x - FW * n, 4))
    iimg, ia = sd["werkplatz"][0], sd["werkplatz"][3]
    for i, (k, v) in enumerate(ia.items()):
        f = v["frames"][0]
        out.alpha_composite(iimg.crop((f * IW, 0, f * IW + IW, IH)), (FW * (n + 2) + 20 + (i % 11) * IW, 4 + (i // 11) * IH))
    out.resize((out.width * 4, out.height * 4), Image.NEAREST).save(path)


if __name__ == "__main__":
    if "--schreiben" in sys.argv:
        write_only()
    preview()
