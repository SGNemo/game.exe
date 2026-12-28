"""Runde 13 Grafik: alle 12 Monster neu, detailreicher, mit echten Animationen, dazu eigene Boss-Bilder.

- monster_<id> (20x18): idle (6, Atmen/Blinzeln), move (6, Laufen/Hüpfen/Flattern), attack (6, Ausholen + Zuschlagen),
  hurt (2, zurückzucken + weiß aufblitzen), die (5, zusammensacken und als Funken verwehen).
  Ersetzt die alten 16x14-Bilder aus sprites_round3.py / sprites_round17.py (gleiche Namen).
- boss_<id> (32x28 für die sechs oberen Arten, 40x36 für die sechs Wächter der Kern-Schichten):
  dieselben Animationen in doppelter Auflösung statt grob hochskaliert, mit Boss-Merkmalen
  (Narben, Hörner, Stacheln, Kristall-Krone …). Krone, Name und Lebensbalken zeichnet weiter das Spiel.

Alles ist im 20x18-Raster beschrieben und wird für Bosse mit Faktor S gemalt (wpaint: Licht oben links,
Umriss automatisch). Bilder schauen nach rechts; das Spiel spiegelt nach Laufrichtung.

Wird von make_sprites.main() nach round17 aufgerufen: add_monster2(sheets).
"""
import math

import numpy as np
from PIL import Image

from wpaint import Pic, hx
from sprites_round7 import sheet

BW, BH = 20, 18
G = 16.4  # Bodenlinie im Grundraster (Umriss liegt darunter)
TAU = math.tau

MONSTERS = {
    # id: (c0, c1, c2) wie in src/data/monsters.ts
    "schleim": ("#7ae07a", "#3f8f4a", "#eaffd0"),
    "wurm": ("#d79a6a", "#8a5a3a", "#ffe0c0"),
    "fledermaus": ("#8a7ac8", "#4a3a7a", "#ffd0f0"),
    "krabbe": ("#7ae8ff", "#3a8ab0", "#ffffff"),
    "kaefer": ("#5a4a7a", "#241a3a", "#c89aff"),
    "schnecke": ("#ff8a4a", "#9a3a1a", "#ffe36a"),
    "glutkobold": ("#ff7a3c", "#8a2a1a", "#ffe36a"),
    "sternwicht": ("#ffd25a", "#6a5ab0", "#ffffff"),
    "leerling": ("#5a3a9a", "#1a0e3a", "#e0c8ff"),
    "salamander": ("#ff5f6d", "#8a1a2a", "#ffd27a"),
    "pochling": ("#ff9ad8", "#9a3a6a", "#ffe0f0"),
    "irrlicht": ("#8ae8ff", "#3a6a9a", "#ffffff"),
}
DEEP = {"glutkobold", "sternwicht", "leerling", "salamander", "pochling", "irrlicht"}
MODES = (("idle", 6, 6), ("move", 6, 10), ("attack", 6, 12), ("hurt", 2, 8), ("die", 5, 8))

EYE_DK = "#1a1226"
OUTLINE = "#120c1c"


def mix(a, b, k):
    a, b = hx(a), hx(b)
    return "#%02x%02x%02x" % tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3))


def ramp(c0, c1, c2):
    """6 Stufen dunkel -> hell um die Grundfarbe c0 (Stufe 3)."""
    return [mix(c1, OUTLINE, .5), c1, mix(c1, c0, .55), c0, mix(c0, "#ffffff", .3), mix(c0, c2, .75)]


class Z:
    """Pic im 20x18-Grundraster, mit Faktor S gemalt (Boden unten, mittig)."""
    fein = False    # Runde 48: Bosse laufen über den Maler in sprites_monster48.py

    def __init__(self, S, w, h, seed):
        self.S = S
        self.p = Pic(w, h, seed=seed)
        self.ox = (w - BW * S) / 2
        self.oy = h - BH * S

    def X(self, x):
        return self.ox + x * self.S

    def Y(self, y):
        return self.oy + y * self.S

    def P(self, pts):
        return [(self.X(x), self.Y(y)) for x, y in pts]

    def ell(self, cx, cy, rx, ry):
        return self.p.ell(self.X(cx), self.Y(cy), rx * self.S, ry * self.S)

    def circ(self, cx, cy, r):
        return self.ell(cx, cy, r, r)

    def rect(self, x0, y0, x1, y1):
        return self.p.rect(self.X(x0), self.Y(y0), self.X(x1), self.Y(y1))

    def poly(self, pts):
        return self.p.poly(self.P(pts))

    def line(self, pts, t=1.0):
        return self.p.line(self.P(pts), max(1.0, t * self.S))

    def taper(self, pts, t0, t1, steps=30):
        return self.p.taper(self.P(pts), t0 * self.S, t1 * self.S, steps)

    def add(self, mask, rmp, **kw):
        return self.p.add(mask, rmp, **kw)

    def cut(self, mask):
        self.p.cut(mask)

    def mark(self, mask, d, pid=None):
        self.p.mark(mask, d, pid)

    def glow(self, mask, color, a=255):
        self.p.glow(mask, color, a)

    def px(self, x, y, color, a=255):
        """Ein Grund-Pixel (bei Bossen ein kleiner Block)."""
        s = max(1, round(self.S))
        X, Y = round(self.X(x)), round(self.Y(y))
        self.p.glow(self.p.rect(X, Y, X + s, Y + s), color, a)

    def fpx(self, x, y, color, a=255):
        """Immer genau ein Bild-Pixel (feine Glanzpunkte)."""
        X, Y = int(self.X(x)), int(self.Y(y))
        self.p.glow(self.p.rect(X, Y, X + 1, Y + 1), color, a)


def eye(z, x, y, look=1, closed=False, white="#ffffff", pupil=EYE_DK, big=False):
    if closed:
        z.glow(z.rect(x - .6, y + .3, x + (1.9 if big else 1.4), y + 1.1), pupil)
        return
    z.glow(z.rect(x - .5, y - .5, x + (2 if big else 1.5), y + (1.6 if big else 1.5)), white)
    z.glow(z.rect(x + (.5 if look > 0 else -.3), y, x + (1.5 if look > 0 else .7), y + 1.2), pupil)


def blink(k):
    return k == 4


def osc(k, n, ph=0.0):
    return math.sin(k / n * TAU + ph)


# ======================================================================= Monster-Maler
# Jede Funktion bekommt (z, mode, k, B, cols): mode idle/move/attack, k = Bild, B = 0 normal / 1 Boss / 2 Wächter

def schleim(z, mode, k, B, cols):
    R = ramp(*cols)
    b = osc(k, 6)
    lift, rx, ry, lean, mouth = 0, 6.4 + .4 * b, 5.2 - .4 * b, 0, 0
    if mode == "move":
        rx, ry, lift = [(7.2, 4.2, 0), (5.6, 6.2, 1.2), (5.2, 6.4, 3), (5.8, 5.8, 2), (7.4, 4.0, 0), (6.6, 5.0, 0)][k]
    if mode == "attack":
        rx, ry, lift, lean, mouth = [(5.6, 6.0, 0, -1, 0), (5.0, 6.8, 0, -1.5, 0), (5.2, 6.4, 1, 0, 1),
                                     (8.0, 4.2, 0, 3, 2), (7.6, 4.4, 0, 2.5, 2), (6.8, 5.0, 0, 1, 1)][k]
    if B:
        rx, ry = rx * 1.06, ry * 1.08
    cx = 10 + lean
    base = G - lift
    top = base - ry * 2
    body = z.ell(cx, base - ry, rx, ry) | z.rect(cx - rx + .6, base - ry, cx + rx - .6, base)
    z.add(body, R, base=3, grad=.3, tex=.05 if B else 0)
    # Glibber-Blasen im Inneren
    for i, (bx, by, r) in enumerate(((-2.5, -2.2, 1.1), (2.6, -3.2, .8), (-.4, -1.2, .7), (1.8, -1.6, .6))):
        yy = base + by - (k * .3 + i) % 2 * .4
        z.mark(z.circ(cx + bx * rx / 6.4, yy, r), 1)
    if B:
        # Kern: ein halb verdautes Erz leuchtet im Bauch
        z.glow(z.circ(cx - 1, base - ry * .8, 1.3), mix(cols[0], "#ffd166", .7), 220)
        z.fpx(cx - 1.4, base - ry * .8 - .6, "#fff6c0")
    # Glanzpunkt oben links
    z.glow(z.rect(cx - rx * .55, top + 1.4, cx - rx * .55 + 1.4, top + 2.2), cols[2])
    z.fpx(cx - rx * .55, top + 2.4, cols[2], 180)
    # Tropfen an der Seite
    dy = (k % 3) * .5
    z.add(z.ell(cx - rx + .4, base - 1.2 + dy, .7, 1.0), R, base=3, grad=0, rim=False)
    # Gesicht
    ey = top + ry * .75
    eye(z, cx + 1.2, ey, closed=mode == "idle" and blink(k), big=B > 0)
    eye(z, cx + 3.6, ey, closed=mode == "idle" and blink(k), big=B > 0)
    if mouth:
        z.glow(z.ell(cx + 3, ey + 3.2, 1.6 + mouth * .5, .6 + mouth * .5), "#1a3a22")
        z.glow(z.rect(cx + 2, ey + 2.6, cx + 2.6, ey + 3.2), "#ffffff")
        z.glow(z.rect(cx + 3.6, ey + 2.6, cx + 4.2, ey + 3.2), "#ffffff")
    else:
        z.glow(z.rect(cx + 2.2, ey + 2.6, cx + 3.8, ey + 3.2), "#1a3a22")
    if B == 0 and mode != "move":
        pass


def wurm(z, mode, k, B, cols):
    R = ramp(*cols)
    belly = ramp(cols[2], cols[0], "#ffffff")
    n = 6 if B else 5
    pts = []
    for i in range(n):
        x = 3.4 + i * 2.5
        y = G - 2.9
        if mode == "idle":
            y -= max(0, osc(k, 6, -i * .9)) * .8
        if mode == "move":   # Raupengang: Buckel wandert nach vorn
            hump = math.exp(-((i - (k / 6) * (n + 1) + 1) ** 2) / 1.4)
            y -= hump * 3
            x += (k / 6) * .8
        if mode == "attack" and i >= n - 2:
            up = [0, 2, 4, 5, 2, 1][k] * (1 if i == n - 1 else .5)
            fw = [0, -1, -1, 2, 3, 1][k] * (1 if i == n - 1 else .4)
            y -= up
            x += fw
        pts.append((x, y))
    # Runde 31 (zweite Liste): Ringe abwechselnd hell/dunkel, Glanz oben, heller Bauch (vorher wie ein Holzscheit)
    R2 = ramp(mix(cols[0], "#ffffff", .18), cols[1], cols[2])
    for i, (x, y) in enumerate(pts[:-1]):
        r = 2.5 + i * .18
        pid = z.add(z.circ(x, y, r), R2 if i % 2 else R, base=3, grad=.45, sep=True)
        z.glow(z.rect(x - r * .6, y + r * .45, x + r * .6, y + r * .85), mix(cols[2], cols[0], .4), 200)
        z.fpx(x - .6, y - r + .9, cols[2], 220)
        if B:  # Stacheln auf dem Rücken
            z.add(z.poly([(x - .8, y - r + .4), (x + .2, y - r - 1.8), (x + 1, y - r + .4)]), ramp("#e8d0b0", "#5a3a2a", "#ffffff"), base=3, grad=0)
    hx_, hy = pts[-1]
    head = z.circ(hx_ + .3, hy - .9, 3.3 if not B else 3.5)
    z.add(head, R, base=3)
    # Bauch-Streifen
    ey = hy - 1.6
    eye(z, hx_ - .2, ey, closed=mode == "idle" and blink(k))
    eye(z, hx_ + 1.8, ey, closed=mode == "idle" and blink(k))
    z.glow(z.rect(hx_ + 1, ey + 2.4, hx_ + 1.8, ey + 3), "#ff8aa0", 200)  # Bäckchen
    if mode == "attack" and k in (2, 3, 4):
        z.glow(z.ell(hx_ + 2.2, hy + 1.4, 1.4, 1.0 + (k == 3) * .5), "#3a1a14")
        z.glow(z.rect(hx_ + 1.4, hy + .6, hx_ + 2, hy + 1.2), "#ffffff")
        z.glow(z.rect(hx_ + 2.6, hy + .6, hx_ + 3.2, hy + 1.2), "#ffffff")
    else:
        z.glow(z.rect(hx_ + 1.6, hy + 1.2, hx_ + 3, hy + 1.7), "#3a1a14")
    # Erdkrümel unter dem Kopf beim Kriechen
    if mode == "move" and k % 2 == 0:
        z.px(hx_ + 3.5, G - .4, mix(cols[1], "#000000", .3))


def fledermaus(z, mode, k, B, cols):
    R = ramp(*cols)
    W = ramp(mix(cols[1], "#000000", .2), mix(cols[1], "#000000", .55), cols[0])
    sp = {"idle": 6, "move": 6, "attack": 6}[mode]
    flap = osc(k, sp) if mode != "attack" else [-.6, -.8, -1, -1, .2, .8][k]
    cy = 7.5 + (osc(k, 6, 1.4) * .8 if mode == "idle" else osc(k, 6, 1.4) * .5)
    cx = 10
    tilt = 0
    if mode == "attack":
        cy += [0, -1, -1.5, 2, 3.5, 1.5][k]
        cx += [0, -1, -1, 1.5, 3, 1.5][k]
        tilt = [0, 0, 0, 1, 1, 0][k]
    wy = -flap * 4.5
    span = 8.8 if not B else 9.3
    for side in (-1, 1):
        tip = (cx + side * span, cy + wy - 1)
        mid = (cx + side * span * .55, cy + wy * .6 - 2.4)
        low = (cx + side * span * .8, cy + wy * .7 + 2.6)
        pts = [(cx + side * 1.4, cy - 1.4), mid, tip, low, (cx + side * span * .45, cy + wy * .4 + 1.2), (cx + side * 1.4, cy + 2)]
        pid = z.add(z.poly(pts), W, base=3, grad=.2)
        # Finger-Knochen
        z.mark(z.line([(cx + side * 1.4, cy - 1), mid, tip], .8), 2 if z.fein else 1, pid)
        z.mark(z.line([mid, low], .8), 2 if z.fein else 1, pid)
        if B:  # zerfetzte Flügelkante
            z.cut(z.circ(low[0] - side * 1.2, low[1] + .4, .9))
            z.cut(z.circ(tip[0] - side * .6, tip[1] + 2.2, .7))
    body = z.ell(cx, cy, 3.2, 3.6)
    z.add(body, R, base=3, tex=.08 if B else 0)
    for side in (-1, 1):  # Ohren
        ex = cx + side * 1.6
        z.add(z.poly([(ex - 1.2, cy - 2.6), (ex + side * .8, cy - 6.2 - (B * .8)), (ex + 1.2 * side + (0 if side > 0 else 0), cy - 2.4)]), R, base=3, grad=0)
        z.glow(z.rect(ex - .2 + (.2 if side > 0 else -.2), cy - 4.4, ex + .6 + (.2 if side > 0 else -.2), cy - 3.2), cols[2], 170)
    ey = cy - 1.2
    red = "#ff5a7a" if B else cols[2]
    eye(z, cx - .4, ey, white=red, closed=mode == "idle" and blink(k))
    eye(z, cx + 1.8, ey, white=red, closed=mode == "idle" and blink(k))
    # Zähnchen
    open_ = mode == "attack" and k in (3, 4)
    z.glow(z.rect(cx + .4, cy + 1.2, cx + 2.4, cy + (2.4 if open_ else 1.7)), "#3a1030")
    z.glow(z.rect(cx + .4, cy + 1.2, cx + 1, cy + 2.2 if open_ else cy + 2.0), "#ffffff")
    z.glow(z.rect(cx + 1.8, cy + 1.2, cx + 2.4, cy + 2.2 if open_ else cy + 2.0), "#ffffff")
    # Füßchen
    z.add(z.rect(cx - 1.4, cy + 3.2, cx - .4, cy + 4.4) | z.rect(cx + .4, cy + 3.2, cx + 1.4, cy + 4.4), W, base=2, grad=0)


def krabbe(z, mode, k, B, cols):
    R = ramp(*cols)
    C = ramp("#c8faff", "#3aa0c8", "#ffffff")
    bob = (osc(k, 6) * .3 if mode == "idle" else abs(osc(k, 6)) * -.6 if mode == "move" else 0)
    cx = 10 + (osc(k, 6) * .6 if mode == "move" else 0)
    by = G - 3.6 + bob
    # Beine (3 je Seite)
    for i in range(3):
        for side in (-1, 1):
            st = osc(k, 6, i * 2 + (side > 0) * 3) if mode == "move" else 0
            x0 = cx + side * (2 + i * 1.3)
            x1 = cx + side * (4.2 + i * 1.6) + st * .8
            z.add(z.line([(x0, by + 1), (x1, by - .2 - (i == 1) * .4), (x1 + side * .6, G - .2 - max(0, st) * .9)], .9), R, base=2, grad=0, rim=False)
    # Panzer
    body = z.ell(cx, by, 5.4, 3.3) | z.rect(cx - 5, by, cx + 5, by + 2)
    pid = z.add(body, R, base=3, grad=.35)
    z.mark(z.line([(cx - 3.6, by + 1.4), (cx + 3.6, by + 1.4)], .9), -1, pid)
    # Kristalle auf dem Rücken
    spikes = [(-2.6, 2.6, .9), (-.4, 4.2 + B * 1.4, 1.1), (1.6, 3.2 + B * .6, 1)] + ([(-4, 1.8, .7)] if B else [])
    for (sx, h, w) in spikes:
        x = cx + sx
        pid = z.add(z.poly([(x - w, by - 2.2), (x, by - 2.6 - h), (x + w, by - 2.2)]), C, base=4, grad=0)
        z.mark(z.poly([(x, by - 2.6 - h), (x + w, by - 2.2), (x + .1, by - 2.2)]), -1, pid)
    shine = (k % 6) / 6
    z.fpx(cx - .4, by - 4.6 - B, "#ffffff", 220 if mode != "idle" or k in (1, 2) else 120)
    # Augen auf Stielen
    for j, ex in enumerate((cx + 3.2, cx + 4.9) if not z.fein else (cx + 3.0, cx + 5.8)):
        eh = 2.6 + (osc(k, 6, j) * .5 if mode == "idle" else 0)
        z.add(z.rect(ex, by - 2.6 - eh + 1, ex + .9, by - 1.6), ramp("#3a8ab0", "#123a5a", "#7ae8ff"), base=3, grad=0)
        ey = by - 3.4 - eh + 1
        if z.fein:
            eye(z, ex - .1, ey + .4, closed=mode == "idle" and blink(k))
            continue
        z.glow(z.rect(ex - .6, ey - .6, ex + 1.5, ey + 1.4), "#ffffff")
        if not (mode == "idle" and blink(k)):
            z.glow(z.rect(ex + .4, ey - .1, ex + 1.4, ey + 1), EYE_DK)
        else:
            z.glow(z.rect(ex - .6, ey + .4, ex + 1.5, ey + 1.4), "#3a8ab0")
    # Scheren
    for side in (-1, 1):
        up = 0
        open_ = .4 + .4 * max(0, osc(k, 6)) if mode == "idle" else .6
        if mode == "attack" and side > 0:
            up, open_ = [(0, .6), (2, 1.2), (4, 1.6), (1.5, 0), (1, 0), (.5, .6)][k]
        sx = cx + side * 6.2 + (side > 0) * ([0, 0, .5, 2.4, 2, 1][k] if mode == "attack" else 0)
        sy = by - .4 - up
        z.add(z.line([(cx + side * 3.8, by + .4), (sx - side * .6, sy + 1)], 1.3), R, base=2, grad=0)
        sz = 2.3 if not B else 2.6
        pid = z.add(z.circ(sx, sy, sz), ramp("#5ac8f0", "#1a5a80", "#c8faff"), base=3)
        z.cut(z.poly([(sx, sy), (sx + side * 3, sy - open_ * 2.2), (sx + side * 3, sy + open_ * .6)]))
    if mode == "attack" and k == 3:
        z.px(cx + 10.2, by - 2.6, "#ffffff")
        z.px(cx + 9.4, by - 4.2, "#c8faff")


def kaefer(z, mode, k, B, cols):
    R = ramp(*cols)
    shell = ramp("#8a7ab8", "#2a1e44", "#d8b8ff")
    lean = [0, -1, -1.2, 1.4, 2, .6][k] if mode == "attack" else 0
    bob = abs(osc(k, 6)) * -.4 if mode == "move" else osc(k, 6) * .2
    cx = 9.4 + lean
    by = G - 3.4 + bob
    # Beine
    for i in range(3):
        st = osc(k, 6, i * 2) if mode == "move" else 0
        x = cx - 3 + i * 3
        z.add(z.line([(x, by + 1.4), (x + st * .9 - .6, G - .2)], .9), R, base=1, grad=0, rim=False)
    # Panzer mit Mittelnaht und Glanz
    open_ = mode == "attack" and k in (3, 4)
    body = z.ell(cx, by - .4, 5.2, 4.0) | z.rect(cx - 5.2, by - .4, cx + 5.2, by + 1.6)
    pid = z.add(body, shell, base=3, grad=.3)
    z.mark(z.line([(cx - .2, by - 4.2), (cx + .4, by + 1.6)], .9), -2, pid)
    if open_:  # Flügeldecken heben sich leicht, Hautflügel blitzen
        z.glow(z.poly(z.P([(cx - 2, by - 3), (cx - 7.6, by - 6.4), (cx - 4, by - 2)])), mix(cols[2], "#ffffff", .3), 150)
    # Kopf + Horn
    hx_ = cx + 5.0
    horn_l = 3.4 + (B * 1.2) + ([0, 0, 0, 1.4, 1.8, .6][k] if mode == "attack" else 0)
    z.add(z.taper([(hx_ + .6, by - .4), (hx_ + horn_l * .75, by - .2), (hx_ + horn_l * .9, by - 2.6), (hx_ + horn_l * .7, by - 4.0)], 2.4, .8, 30), ramp("#d8c8f0", "#4a3a6a", "#ffffff"), base=3, grad=0)
    if B:
        z.add(z.taper([(hx_, by - 1), (hx_ + 1.4, by - 3.8), (hx_ + 1, by - 6)], 1.3, .5, 16), ramp("#d8c8f0", "#4a3a6a", "#ffffff"), base=2, grad=0)
    z.add(z.ell(hx_, by + .4, 2.4, 2.1), shell, base=2)
    ey = by - .4
    if not (mode == "idle" and blink(k)):
        z.glow(z.rect(hx_ + .4, ey, hx_ + 1.4, ey + 1), cols[2])
        z.fpx(hx_ + .9, ey, "#ffffff")
    z.glow(z.line([(cx - 3.2, by - 2.4), (cx - 1.4, by - 3.4)], 1), cols[2], 210)
    z.fpx(cx - 3.4, by - 1.6, cols[2], 160)
    if B:  # Runen
        for (rx_, ry_) in ((1.8, -2.4), (3, -.6), (1, .6)):
            z.px(cx + rx_, by + ry_, "#d0a0ff", 230)


def schnecke(z, mode, k, B, cols):
    R = ramp(*cols)
    body = ramp("#c8a090", "#4a2a24", "#ffe0c0")
    stretch = (osc(k, 6) * .9 if mode == "move" else 0)
    lunge = [0, -.6, -1, 1.6, 2.2, .8][k] if mode == "attack" else 0
    by = G - 1.3
    # Fuß
    fx0, fx1 = 2.8 - stretch * .3, 15.6 + stretch + lunge
    pid = z.add(z.ell((fx0 + fx1) / 2, by, (fx1 - fx0) / 2, 1.6) | z.rect(fx0 + 1, by, fx1 - 1, by + 1.4), body, base=3, grad=.4)
    # Hals + Kopf
    hx_ = fx1 - 1.6
    hy = by - 3.2 - (osc(k, 6) * .3 if mode == "idle" else 0) - (lunge * .3)
    z.add(z.taper([(hx_ - 1.6, by), (hx_ - .4, by - 1.6), (hx_, hy)], 2.6, 2.2, 20), body, base=3, grad=.2)
    # Fühler mit Leucht-Augen
    for j, (dx, h) in enumerate(((-.6, 3.6), (1, 3.0)) if not z.fein else ((-1.3, 3.7), (1.7, 3.1))):
        wob = osc(k, 6, j * 1.7) * .5
        tip = (hx_ + dx + wob + .6, hy - h)
        z.add(z.line([(hx_ + dx * .5, hy - .6), tip], .9), body, base=2, grad=0)
        z.glow(z.circ(*z.P([tip])[0], max(.9, .9 * z.S)) if False else z.circ(tip[0], tip[1], .9), "#ffe36a")
        if not (mode == "idle" and blink(k)):
            z.fpx(tip[0] + .2, tip[1], EYE_DK)
    z.glow(z.rect(hx_ + .6, hy + 1, hx_ + 1.8, hy + 1.5), "#4a1a14")
    # Haus: Spirale mit glühenden Rissen
    sx, sy, sr = 7.4 - stretch * .3, by - 4.6, 4.8 + B * .2
    pid = z.add(z.circ(sx, sy, sr), R, base=3, grad=.25, tex=.06)
    pts = [(sx + math.cos(a) * sr * (1 - a / 14), sy + math.sin(a) * sr * (1 - a / 14)) for a in np.linspace(0, 11, 40)]
    z.mark(z.line(pts, .9), -2, pid)
    glow = "#ffe36a" if k % 3 != 2 or mode != "idle" else "#ffc04a"
    for a in (1.0, 3.2, 5.4):
        r0 = sr * (1 - a / 14)
        z.glow(z.rect(sx + math.cos(a) * r0 - .4, sy + math.sin(a) * r0 - .4, sx + math.cos(a) * r0 + .5, sy + math.sin(a) * r0 + .5), glow, 230)
    if B:  # kleiner Vulkan-Schlot mit Rauchkringel
        z.add(z.poly([(sx - 1.6, sy - sr + .8), (sx - .6, sy - sr - 2.2), (sx + .8, sy - sr - 2.2), (sx + 1.8, sy - sr + .8)]), ramp("#6a4a40", "#1a1010", "#a08070"), base=3, grad=0)
        z.glow(z.rect(sx - .4, sy - sr - 2.4, sx + .7, sy - sr - 1.8), "#ffe36a")
        z.px(sx + .2 + (k % 3) * .4, sy - sr - 3.6 - (k % 3) * .6, "#8a7a8a", 160)
    # Spucke beim Angriff
    if mode == "attack" and k in (3, 4, 5):
        d = [0, 0, 0, 1.8, 3.6, 5][k]
        z.glow(z.circ(hx_ + 2 + d, hy + .6 - (k - 3) * .2, .9), "#ffe36a")
        z.fpx(hx_ + 2 + d, hy + .2, "#ffffff")
    # Schleimspur
    z.glow(z.rect(fx0 - 2.4, G + .1, fx0 + .4, G + .7), mix(cols[0], "#000000", .2), 140)


def glutkobold(z, mode, k, B, cols):
    R = ramp(*cols)
    D = ramp("#6a3028", "#1a0a0c", "#a05040")
    cx = 9.6
    bob = abs(osc(k, 6)) * -.7 if mode == "move" else osc(k, 6) * .25
    lean = [0, -.8, -1, 1.2, 1.4, .4][k] if mode == "attack" else 0
    base = G + bob
    # Beine
    for side, ph in ((-1, 0), (1, math.pi)):
        st = osc(k, 6, ph) if mode == "move" else 0
        z.add(z.line([(cx + side * 1.2, base - 3.6), (cx + side * 1.4 + st * 1.2, base - .3)], 1.4), D, base=3, grad=0)
    # Körper (Bauch mit Glutkern)
    bx = cx + lean
    pid = z.add(z.ell(bx, base - 5.4, 3.3, 3.2), R, base=3, grad=.3)
    z.glow(z.ell(bx + .4, base - 5, 1.3, 1.2), "#ffe36a", 200)
    if B:  # Gürtel mit Schnalle
        z.mark(z.rect(bx - 3.4, base - 4.4, bx + 3.4, base - 3.6), -2, pid)
        z.glow(z.rect(bx + .2, base - 4.5, bx + 1.2, base - 3.5), "#ffd166")
    # Arme
    if mode == "attack":
        reach = [(-2, -1), (-3, -2.6), (-3.2, -3.4), (4.4, -1.4), (5.6, -1), (3, -.4)][k]
        z.add(z.line([(bx + 2.4, base - 6), (bx + 2.4 + reach[0], base - 6 + reach[1])], 1.3), R, base=2, grad=0)
        if k in (1, 2):
            z.glow(z.circ(bx + 2.4 + reach[0], base - 6 + reach[1] - .4, 1.1), "#ffd166")
        if k in (3, 4, 5):
            d = [0, 0, 0, 1.4, 3.6, 5.6][k]
            z.glow(z.circ(bx + 7 + d, base - 7.6, 1.3), "#ff7a3c")
            z.glow(z.circ(bx + 7 + d, base - 7.8, .7), "#ffe36a")
            z.px(bx + 5.4 + d, base - 7.2, "#ff9a4c", 170)
    else:
        sw = osc(k, 6) * 1.2 if mode == "move" else 0
        z.add(z.line([(bx + 2.6, base - 6.2), (bx + 3.4 - sw, base - 3.6)], 1.2), R, base=2, grad=0)
    z.add(z.line([(bx - 2.6, base - 6.2), (bx - 3.4 + (osc(k, 6) * 1.2 if mode == "move" else 0), base - 3.8)], 1.2), R, base=2, grad=0)
    # Kopf mit spitzen Ohren
    hy = base - 10.2 + (.3 if mode == "attack" and k in (3, 4) else 0)
    hxx = bx + .6 + (lean * .3)
    z.add(z.poly([(hxx - 2.6, hy - .2), (hxx - 4.4, hy - 1.4), (hxx - 2.4, hy + 1.2)]) | z.poly([(hxx + 2.6, hy - .2), (hxx + 4.4, hy - 1.6), (hxx + 2.4, hy + 1.2)]), R, base=2, grad=0)
    z.add(z.ell(hxx, hy + .4, 3.2, 2.8), R, base=3)
    if B:  # Hörnchen
        for side in (-1, 1):
            z.add(z.taper([(hxx + side * 1.4, hy - 1.8), (hxx + side * 2.2, hy - 3.4), (hxx + side * 1.6, hy - 4.6)], 1.2, .4, 12), ramp("#f0e0c0", "#4a3020", "#ffffff"), base=3, grad=0)
    # Flammen-Haar (flackert, ohne Licht)
    fl = [(-1.6, 1.8), (-.2, 2.8), (1.2, 2.0)]
    for i, (dx, h) in enumerate(fl):
        hh = h + (osc(k, 6, i * 2.1) * .7) + B * .8
        z.glow(z.poly([(hxx + dx - 1, hy - 2), (hxx + dx + .2 * osc(k, 6, i), hy - 2.2 - hh), (hxx + dx + 1, hy - 2)]), "#ff9a3c")
        z.glow(z.poly([(hxx + dx - .5, hy - 2), (hxx + dx, hy - 2 - hh * .55), (hxx + dx + .5, hy - 2)]), "#ffe36a")
    ey = hy
    eye(z, hxx - .2, ey, white="#2a0a08", pupil="#ffe36a", closed=mode == "idle" and blink(k))
    eye(z, hxx + 1.8, ey, white="#2a0a08", pupil="#ffe36a", closed=mode == "idle" and blink(k))
    grin = mode == "attack" and k in (2, 3, 4)
    z.glow(z.rect(hxx, hy + 1.6, hxx + 2.2, hy + (2.6 if grin else 2.1)), "#3a0a08")
    if grin:
        z.glow(z.rect(hxx + .4, hy + 1.6, hxx + 1, hy + 2.1), "#ffffff")
        z.glow(z.rect(hxx + 1.4, hy + 1.6, hxx + 2, hy + 2.1), "#ffffff")


def star_pts(cx, cy, r0, r1, rot, n=5):
    return [(cx + math.cos(rot + i * math.pi / n - math.pi / 2) * (r0 if i % 2 == 0 else r1),
             cy + math.sin(rot + i * math.pi / n - math.pi / 2) * (r0 if i % 2 == 0 else r1)) for i in range(n * 2)]


def sternwicht(z, mode, k, B, cols):
    R = ramp(*cols)
    cape = ramp("#9a8ad0", "#2a1a5a", "#d0c8ff")
    cy = 8.6 + (osc(k, 6) * .9 if mode != "attack" else 0)
    cx = 10
    rot = osc(k, 6) * .12 if mode == "idle" else (.25 if mode == "move" else [0, -.3, -.6, 1.2, 2.4, 3.1][k] if mode == "attack" else 0)
    sc = 1 + (B * .1) + ([0, .05, .1, .15, .1, 0][k] if mode == "attack" else 0)
    # kleines Cape hinten
    if mode != "attack" or k < 3:
        wave = osc(k, 6) * .8
        z.add(z.poly([(cx - 2, cy - 1.4), (cx - 6.8, cy + 1 + wave), (cx - 5.6, cy + 3.2 + wave), (cx - 1, cy + 2.4)]), cape, base=3, grad=.2)
    pid = z.add(z.poly(star_pts(cx, cy, 6.6 * sc, 3.0 * sc, rot)), R, base=3, grad=.3)
    z.mark(z.poly(star_pts(cx, cy, 3.4 * sc, 1.6 * sc, rot)), 1, pid)
    if B:  # Sternen-Diadem: Punkte an den Spitzen
        for p in star_pts(cx, cy, 6.6 * sc, 3.0 * sc, rot)[::2]:
            z.fpx(p[0], p[1] + .6, "#ffffff")
    if not (mode == "attack" and k in (3, 4)):
        eye(z, cx - .6, cy - .8, closed=mode == "idle" and blink(k), pupil="#3a2a6a")
        eye(z, cx + 1.4, cy - .8, closed=mode == "idle" and blink(k), pupil="#3a2a6a")
        z.glow(z.rect(cx, cy + 1.2, cx + 1.6, cy + 1.7), "#8a4a2a")
        z.glow(z.rect(cx - 1.6, cy + .4, cx - .9, cy + 1), "#ff9a9a", 180)
    else:
        z.glow(z.rect(cx - 1, cy - .4, cx + 2.4, cy + .2), "#3a2a6a")
    # Funken
    n = 3 if mode != "attack" else 6
    for i in range(n):
        a = i / n * TAU + k / 6 * TAU * (.3 if mode != "attack" else 1)
        r = 8 + (i % 2) + ([0, 0, 1, 2, 3, 2][k] if mode == "attack" else 0)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * .7
        if 0 < x < BW - .5 and 0 < y < BH - .5:
            z.fpx(x, y, "#fff6c0" if i % 2 else cols[0], 200)


def leerling(z, mode, k, B, cols):
    R = ramp("#7a5ac0", "#140a2e", "#e0c8ff")
    cx = 10 + ([0, -.6, -1, 1, 1.6, .6][k] if mode == "attack" else 0)
    lean = .6 if mode == "move" else 0
    top = 3.2 - (osc(k, 6) * .6 if mode == "idle" else 0) - ([0, .6, 1.4, .8, .4, 0][k] if mode == "attack" else 0)
    w = 6 + B * .4 + ([0, 0, .4, 1, 1, .4][k] if mode == "attack" else 0)
    hem = G - .2
    pts = [(cx - w + lean, hem)]
    for i in range(7):
        x = cx - w + lean + i * (2 * w / 6)
        y = hem - (1.2 if i % 2 else 0) + osc(k, 6, i * 1.3) * .6
        pts.append((x, y))
    body = z.ell(cx, top + w * .9, w, w * .95) | z.poly([(cx - w, top + w * .9), (cx + w, top + w * .9)] + list(reversed(pts)))
    pid = z.add(body, R, base=3, grad=.35)
    # Sterne im Inneren (Leere)
    for i, (sx, sy) in enumerate(((-3, 6), (2.6, 9), (-1, 10.4), (3.6, 5.4), (-4, 9.6))):
        tw = (k + i) % 6 < 3
        z.fpx(cx + sx, top + sy, "#ffffff" if tw else cols[2], 220 if tw else 110)
    ey = top + 4.4
    open_ = mode == "attack" and k in (3, 4)
    glow_c = cols[2] if not B else "#ff9ad8"
    if not (mode == "idle" and blink(k)):
        z.glow(z.ell(cx - .6, ey, .9, 1.2 + open_ * .3), glow_c)
        z.glow(z.ell(cx + 2.8, ey, .9, 1.2 + open_ * .3), glow_c)
    else:
        z.glow(z.rect(cx - 1.4, ey, cx + 3.8, ey + .6), glow_c, 150)
    if open_:
        z.glow(z.ell(cx + 1.2, ey + 4, 2.2, 2), "#05020e")
        z.glow(z.ell(cx + 1.2, ey + 4.4, 1.2, 1), "#3a1a6a")
    else:
        z.glow(z.ell(cx + 1.2, ey + 3.2, 1, .7), "#05020e")
    if B:  # Ranken aus Leere
        for side in (-1, 1):
            z.add(z.taper([(cx + side * w * .8, top + 7), (cx + side * (w + 2.6), top + 4 + osc(k, 6, side) * 1.2), (cx + side * (w + 1.6), top + 1.4)], 1.4, .5, 16), R, base=2, grad=0)


def salamander(z, mode, k, B, cols):
    R = ramp(*cols)
    by = G - 2.6
    wig = osc(k, 6) if mode == "move" else osc(k, 6) * .3
    lunge = [0, -.8, -1, 1.2, 1.6, .6][k] if mode == "attack" else 0
    # Schwanz (Kurve nach links)
    z.add(z.taper([(7, by), (3.6, by + wig * 1.2), (1.2, by - 1.6 - wig)], 3.0, .8, 30), R, base=3, grad=.3)
    # Beine
    for i, (lx, ph) in enumerate(((7.4, 0), (13, math.pi))):
        for side in (0, 1):
            st = osc(k, 6, ph + side * math.pi) if mode == "move" else 0
            x = lx + lunge * .5 + st * .9 - side * .6
            z.add(z.line([(lx + lunge * .5 - side * .4, by + .4), (x, G - .3)], 1.2), R, base=2 if side else 3, grad=0, rim=False)
    # Körper
    pid = z.add(z.ell(10 + lunge * .6, by - .2, 4.8, 2.2), R, base=3, grad=.35)
    # Rückenkamm
    for i in range(4 + B * 2):
        x = 7 + i * (6.6 / (3 + B * 2)) + lunge * .6
        z.add(z.poly([(x - .7, by - 1.8), (x, by - 3.2 - B * .8), (x + .7, by - 1.8)]), ramp("#ffd27a", "#8a2a1a", "#ffffff"), base=3, grad=0)
    # Kopf
    hx_ = 15.2 + lunge
    hy = by - 1 - ([0, 1, 1.6, .4, 0, 0][k] if mode == "attack" else 0)
    z.add(z.ell(hx_, hy - .2, 3.0, 2.3), R, base=3)
    z.add(z.ell(hx_ + 2, hy + .5, 1.8, 1.3), R, base=3, grad=0, sep=False)
    # Leuchtflecken
    for (sx, sy) in ((-2.4, -.6), (0, -1), (2.2, -.4), (-5.4, .4)):
        z.glow(z.rect(10 + lunge * .6 + sx, by + sy, 10 + lunge * .6 + sx + 1, by + sy + 1), "#ffd27a", 230)
    if not (mode == "idle" and blink(k)):
        z.glow(z.rect(hx_ + .2, hy - 1.4, hx_ + 1.4, hy - .2), "#ffe36a")
        z.glow(z.rect(hx_ + .9, hy - 1.2, hx_ + 1.4, hy - .2), EYE_DK)
    # Feueratem
    if mode == "attack" and k in (3, 4, 5):
        L = [0, 0, 0, 2.6, 4.2, 2][k]
        x0 = hx_ + 3
        z.glow(z.poly(z.P([(x0, hy), (x0 + L, hy - 1.4), (x0 + L + .6, hy + .6), (x0 + L, hy + 1.8)])), "#ff7a3c", 230)
        z.glow(z.poly(z.P([(x0, hy + .2), (x0 + L * .7, hy - .4), (x0 + L * .7, hy + 1)])), "#ffe36a")
    else:
        z.glow(z.rect(hx_ + 1.4, hy + 1, hx_ + 3, hy + 1.4), "#4a0a10")


def heart(z, cx, cy, s):
    return z.circ(cx - s * .5, cy - s * .2, s * .58) | z.circ(cx + s * .5, cy - s * .2, s * .58) | \
        z.poly([(cx - s * 1.05, cy), (cx + s * 1.05, cy), (cx, cy + s * 1.15)])


def pochling(z, mode, k, B, cols):
    R = ramp(*cols)
    beat = [1, 1.1, 1, .97, 1, 1][k] if mode == "idle" else 1
    jump = [0, 1.4, 2.6, 2, .6, 0][k] if mode == "move" else ([0, -.4, 1.6, 3, 0, 0][k] if mode == "attack" else 0)
    squash = 1.12 if (mode == "attack" and k == 4) or (mode == "move" and k == 5) else 1
    s = 5.0 * beat * (1 + B * .06)
    cx, cy = 10, G - 6.8 - jump
    # Beinchen
    for side in (-1, 1):
        st = osc(k, 6, side) * .8 if mode == "move" and jump < 1 else 0
        z.add(z.line([(cx + side * 1.6, cy + 3.6), (cx + side * 2 + st, G - .3 - jump * .3)], 1.0), ramp("#9a3a6a", "#3a0a2a", "#ff9ad8"), base=3, grad=0)
    body = heart(z, cx, cy, s)
    if squash > 1:
        body = z.ell(cx, cy + 2.4, s * 1.1, s * .9) | heart(z, cx, cy + 1, s)
    pid = z.add(body, R, base=3, grad=.3)
    # Runde 31: Kerbe oben, damit man das Herz auch klein erkennt (vorher wie ein Fünfeck)
    z.cut(z.poly([(cx - s * .28, cy - s * .95), (cx, cy - s * .3), (cx + s * .28, cy - s * .95)]))
    if B:  # Naht/Flicken
        z.mark(z.line([(cx - 2.2, cy - 2.6), (cx - .6, cy - .8)], .9), -2, pid)
        for i in range(3):
            z.px(cx - 2.2 + i * .7, cy - 1.2 - i * .6, "#ffe0f0", 200)
    z.glow(z.rect(cx - 3.2, cy - 3.6, cx - 2, cy - 2.6), cols[2], 230)
    ey = cy - .6
    eye(z, cx - .6, ey, closed=mode == "idle" and blink(k), big=B > 0)
    eye(z, cx + 1.8, ey, closed=mode == "idle" and blink(k), big=B > 0)
    z.glow(z.rect(cx + .2, ey + 2.2, cx + 1.6, ey + 2.8), "#5a0a2a")
    z.glow(z.rect(cx - 2, ey + 1.6, cx - 1.2, ey + 2.2), "#ff5a9a", 200)
    z.glow(z.rect(cx + 2.8, ey + 1.6, cx + 3.6, ey + 2.2), "#ff5a9a", 200)
    if mode == "attack" and k in (4, 5):  # Stampf-Welle
        r = 5 + (k - 4) * 2.4
        for side in (-1, 1):
            z.px(cx + side * r, G - .6, "#ffe0f0", 220 - (k - 4) * 80)
            z.px(cx + side * (r - 1), G - 1.4, cols[0], 180 - (k - 4) * 60)


def irrlicht(z, mode, k, B, cols):
    R = ramp("#c8f6ff", "#2a5a8a", "#ffffff")
    cx = 10 + ([0, -.4, -.6, .8, 1.2, .4][k] if mode == "attack" else 0)
    cy = 10 + osc(k, 6) * 1.0
    flare = [1, 1, 1.1, 1.35, 1.25, 1.05][k] if mode == "attack" else 1
    r = 3.6 * flare * (1 + B * .08)
    sway = osc(k, 6, .8) * 1.2 + (-1.2 if mode == "move" else 0)
    tip = (cx + sway - .6, cy - r * 2.6)
    shape = z.circ(cx, cy, r) | z.poly([(cx - r * .95, cy - r * .3), tip, (cx + r * .95, cy - r * .3)])
    pid = z.add(shape, R, base=3, grad=.2, rim=True)
    # zweite kleine Flamme
    t2 = (cx + sway * .6 + 1.6, cy - r * 1.8)
    z.add(z.poly([(cx + .4, cy - r * .7), t2, (cx + 2.6, cy - r * .3)]), R, base=4, grad=0, sep=False)
    z.glow(z.circ(cx - .4, cy + .4, r * .55), "#ffffff", 210)
    ey = cy - .4
    if not (mode == "idle" and blink(k)):
        z.glow(z.rect(cx - 1.4, ey, cx - .6, ey + 1.2), "#2a4a7a")
        z.glow(z.rect(cx + .8, ey, cx + 1.6, ey + 1.2), "#2a4a7a")
    else:
        z.glow(z.rect(cx - 1.6, ey + .6, cx + 1.8, ey + 1), "#2a4a7a")
    z.glow(z.rect(cx - .4, ey + 2, cx + .6, ey + 2.6 + (mode == "attack" and k in (3, 4)) * .8), "#2a4a7a")
    # Schweif-Funken unten
    for i in range(3 + B):
        a = (k / 6 + i / 3) % 1
        z.fpx(cx - 3 + i * 2 - sway * .3, cy + r + 1 + a * 2.4, cols[0], int(220 * (1 - a)))
    if mode == "attack" and k in (3, 4):
        for i in range(6):
            a = i / 6 * TAU + k
            z.fpx(cx + math.cos(a) * (r + 3), cy + math.sin(a) * (r + 2), "#ffffff", 220)


PAINT = {"schleim": schleim, "wurm": wurm, "fledermaus": fledermaus, "krabbe": krabbe, "kaefer": kaefer,
         "schnecke": schnecke, "glutkobold": glutkobold, "sternwicht": sternwicht, "leerling": leerling,
         "salamander": salamander, "pochling": pochling, "irrlicht": irrlicht}


# ======================================================================= Rahmen
def paint(mid, mode, k, B, S, w, h):
    z = Z(S, w, h, seed=sum(map(ord, mid)) * 7 + k)
    PAINT[mid](z, mode, k, B, MONSTERS[mid])
    return z.p.render()


def whiten(img, k):
    a = np.array(img).astype(np.float32)
    m = a[..., 3] > 0
    a[m, :3] = a[m, :3] * (1 - k) + 255 * k
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def shift(img, dx, dy):
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, (dx, dy), img)
    return out


def squash(img, fy, fx=1.0):
    bb = img.getbbox()
    if not bb:
        return img
    x0, y0, x1, y1 = bb
    body = img.crop(bb)
    nw, nh = max(1, round((x1 - x0) * fx)), max(1, round((y1 - y0) * fy))
    body = body.resize((nw, nh), Image.NEAREST)
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    cx = (x0 + x1) // 2
    out.paste(body, (cx - nw // 2, y1 - nh), body)
    return out


def die_frames(base, col, S):
    """Zusammensacken, heller werden, als Funken nach oben verwehen (ohne Flackern)."""
    out = []
    w, h = base.size
    rng = np.random.RandomState(7)
    order = rng.permutation(w * h).reshape(h, w)
    for i in range(5):
        f = squash(base, [1, .85, .7, .55, .4][i], [1, 1.06, 1.12, 1.16, 1.2][i])
        f = whiten(f, [0.5, .25, .35, .5, .65][i])
        a = np.array(f)
        keep = order < (w * h) * (1 - i * .2)
        a[..., 3] = np.where(keep, a[..., 3], 0)
        a[..., 3] = (a[..., 3] * (1 - i * .12)).astype(np.uint8)
        f = Image.fromarray(a, "RGBA")
        s = max(1, round(S))
        c = hx(col)
        for j in range(2 + i):
            x = int((w * (.25 + .5 * ((j * 37 + i * 11) % 10) / 10)))
            y = int(h * .6 - (i + 1) * 1.6 * S - (j % 3) * 2 * S)
            if 0 <= y < h - s:
                for dx in range(s):
                    for dy in range(s):
                        f.putpixel((min(w - 1, x + dx), y + dy), (255, 255, 255, 230) if j % 2 else c + (220,))
        out.append(f)
    return out


def monster_sheet(mid, B, S, w, h):
    frames, anims = [], {}
    for mode, n, fps in MODES:
        b = len(frames)
        if mode in ("idle", "move", "attack"):
            frames += [paint(mid, mode, k, B, S, w, h) for k in range(n)]
        elif mode == "hurt":
            base = paint(mid, "idle", 0, B, S, w, h)
            frames += [whiten(shift(squash(base, .9, 1.08), -max(1, round(S)), 0), .65), shift(base, -max(1, round(S)), 0)]
        else:
            frames += die_frames(paint(mid, "idle", 1, B, S, w, h), MONSTERS[mid][0], S)
        anims[mode] = (list(range(b, b + n)), fps)
    return sheet(frames, w, h, anims)


def add_monster2(sheets):
    for mid in MONSTERS:
        sheets["monster_" + mid] = monster_sheet(mid, 0, 1, BW, BH)
        if mid in DEEP:
            sheets["boss_" + mid] = monster_sheet(mid, 2, 2, 40, 36)
        else:
            sheets["boss_" + mid] = monster_sheet(mid, 1, 1.6, 32, 28)
