"""Runde 48: Bosse mit echtem Licht und Struktur (gleiche Figuren, Größen, Animationen und Namen wie vorher).

Die Figuren aus sprites_monster2.py laufen durch einen neuen Maler `Fein`: jeder Teil wird als gewölbter Körper
beleuchtet (9 Töne je Farbe, Licht oben links, Gegenlicht unten rechts, etwas Struktur) und wirft eine dunkle Fuge auf
Teile dahinter. Augen sind einzeln gesetzt, mit Lid und Glanzpunkt. Die schwächsten sechs (Schleim, Leerling, Pochling,
Sternwicht, Irrlicht, Glutkobold) haben hier eigene Fassungen mit mehr Einzelheiten.
Normales Pixel-Raster, keine Halbtöne an Kanten, kein Schachbrett.

Vorschau: python3 tools/sprites_monster48.py <bild.png>
"""
import math
import sys

import numpy as np
from PIL import Image

import sprites_monster2 as M
from mal47 import hsh
from wpaint import Pic, hx

G, TAU = M.G, math.tau
osc, blink, mix = M.osc, M.blink, M.mix
N = 9


def leiter(rmp, n=N):
    """Farbleiter auf n Töne strecken; ganz dunkel etwas ins Lila, damit Schatten nicht grau werden."""
    cs = [np.array(hx(c) if isinstance(c, str) else c[:3], float) for c in rmp]
    out = []
    for i in range(n):
        t = i / (n - 1) * (len(cs) - 1)
        a = int(min(len(cs) - 2, t))
        c = cs[a] + (cs[a + 1] - cs[a]) * (t - a)
        if i < 3:
            c = c * (.8 + .06 * i) + np.array((44, 20, 66)) * (.2 - .06 * i)
        out.append(c)
    return np.array(out)


def L(*cs):
    return leiter(cs)


class Fein:
    """Maler auf Bild-Pixeln, malt sofort (Reihenfolge = Tiefe). Gleiche Aufrufe wie wpaint.Pic."""

    def __init__(self, w, h, seed=0):
        self.w, self.h, self.seed = w, h, seed % 97
        self.f = Pic(w, h)
        self.lv = np.zeros((h, w))
        self.rid = np.zeros((h, w), int)          # 0 leer, -1 feste Farbe, sonst Leiter
        self.pid = np.zeros((h, w), int)
        self.col = np.zeros((h, w, 3))
        self.al = np.zeros((h, w))
        self.ramps = [None]
        self.n = 0
        self.X, self.Y = self.f.X, self.f.Y
        for k in ("ell", "rect", "poly", "line", "taper"):
            setattr(self, k, getattr(self.f, k))
        # weiche, klumpige Struktur (fest je Bild-Ort)
        self.noise = np.array([[hsh(x, y, self.seed) for x in range(w)] for y in range(h)])
        self.klump = np.array([[hsh(x // 2 + (y // 2 % 2), y // 2, self.seed + 3) for x in range(w)] for y in range(h)])

    def add(self, mask, ramp, base=None, tex=0.0, rim=True, sep=True, grad=.35, shade=True, vol=True, ball=None, amb=.46, dif=.42, body=None):
        self.n += 1
        if not mask.any():
            return self.n
        r = ramp if isinstance(ramp, np.ndarray) else leiter(ramp)
        self.ramps.append(r)
        ys, xs = np.where(mask)
        if ball is None:
            ball = ((xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2, max(1.2, (xs.max() - xs.min() + 1) / 2), max(1.2, (ys.max() - ys.min() + 1) / 2))
        cx, cy, rx, ry = ball
        dx, dy = (self.X - cx) / rx, (self.Y - cy) / ry
        d = np.clip(dx * dx + dy * dy, 0, 1)
        v = amb + dif * (-.5 * dx - .66 * dy) + .2 * np.sqrt(1 - d)
        big = min(rx, ry) > 3
        if big:
            v = v + ((dx > .3) & (dy > .35) & (d > .74)) * .13         # Gegenlicht
        b = 3 if base is None else base
        lv = v * (N - 1) + (b - 3) * 1.3
        if big or tex:
            t = max(tex * 3, .12 if big else 0)
            lv = lv - (self.klump < t) * .9 + (self.klump > 1 - t * .7) * .8
        if rim:
            up, lf = np.roll(mask, 1, 0), np.roll(mask, 1, 1)
            dn, rt = np.roll(mask, -1, 0), np.roll(mask, -1, 1)
            lv = lv + (~up | ~lf) * .8 - (~dn | ~rt) * 1.1
        if sep:                                    # Fuge auf dem, was dahinter liegt
            rand = np.zeros_like(mask)
            for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
                rand |= np.roll(mask, s, ax)
            rand &= ~mask & (self.rid > 0)
            self.lv[rand] = np.minimum(self.lv[rand] - 2.4, 1.6)
        self.lv[mask] = lv[mask]
        self.rid[mask] = len(self.ramps) - 1
        self.pid[mask] = self.n
        self.al[mask] = 1
        return self.n

    def cut(self, mask):
        self.rid[mask] = 0
        self.al[mask] = 0
        self.pid[mask] = 0

    def mark(self, mask, d, pid=None):
        m = mask & (self.rid > 0) if pid is None else mask & (self.pid == pid) & (self.rid > 0)
        self.lv[m] += d * 1.25

    def bake(self):
        for i in range(1, len(self.ramps)):
            m = self.rid == i
            self.col[m] = self.ramps[i][np.clip(np.round(self.lv[m]).astype(int), 0, N - 1)]

    def glow(self, mask, color, a=255):
        c = np.array(hx(color) if isinstance(color, str) else color, float)
        if not mask.any():
            return
        k = a / 255
        for y, x in zip(*np.where(mask)):
            r = self.rid[y, x]
            old = self.col[y, x] if r < 0 else self.ramps[r][int(np.clip(round(self.lv[y, x]), 0, N - 1))] if r > 0 else c
            self.col[y, x] = old * (1 - k) + c * k
            self.al[y, x] = max(self.al[y, x], k)
            self.rid[y, x] = -1 if r or k > .99 else -2        # -2 = freies Leuchten ohne Umriss

    def render(self):
        self.bake()
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[..., :3] = np.clip(self.col, 0, 255)
        out[..., 3] = np.clip(self.al * 255, 0, 255)
        fest = (self.rid > 0) | ((self.rid == -1) & (self.pid > 0))
        p = np.pad(fest, 1)
        ring = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~fest & (self.rid == 0)
        out[ring] = (18, 12, 28, 255)
        return Image.fromarray(out, "RGBA")


class ZF(M.Z):
    fein = True

    def __init__(self, S, w, h, seed):
        super().__init__(S, w, h, seed)
        self.p = Fein(w, h, seed)

    def karte(self, x, y, zeilen, pal):
        """Zeichen-Karte in Bild-Pixeln ab Bild-Ort (x, y); '.' = frei"""
        for j, z in enumerate(zeilen):
            for i, ch in enumerate(z):
                if ch in pal:
                    self.p.glow(self.p.rect(x + i, y + j, x + i + 1, y + j + 1), pal[ch])


AUGE = {4: ["dddd", "WWpp", "Wwgp", "Wwpp", ".ww."], 3: ["ddd", "Wgp", "wpp", ".w."]}
ZU = {4: ["....", "....", "d..d", ".dd."], 3: ["...", "...", "ddd"]}


def auge(z, x, y, look=1, closed=False, white="#ffffff", pupil=M.EYE_DK, big=False):
    """Einzelnes Boss-Auge mit Lid, Pupille und Glanzpunkt (zwischen zwei Augen bleibt ein Pixel Haut)."""
    if z.S == 1:
        return _altes_auge(z, x, y, look, closed, white, pupil, big)
    b = 4 if z.S >= 2 else 3
    hell = sum(hx(white)) > 300
    pal = {"d": "#1a0f22", "W": white, "w": mix(white, "#8a80b0" if hell else "#000000", .28), "p": pupil, "g": "#ffffff"}
    X, Y = round(z.X(x) - .6 * z.S), round(z.Y(y) - .9 * z.S)
    z.karte(X, Y, (ZU if closed else AUGE)[b], pal)


_altes_auge = M.eye


# ======================================================================= eigene Fassungen der schwächsten sechs
def schleim(z, mode, k, B, cols):
    """Durchscheinender Glibber: dunkler Kern, helle Kante, Blasen mit Rand, Knochen und Erz im Bauch."""
    R = L("#0f3328", "#1c5a3c", "#2f8648", "#4fb457", "#7ddc6c", "#b4f58c", "#eaffc8")
    b = osc(k, 6)
    lift, rx, ry, lean, mouth = 0, 6.4 + .4 * b, 5.2 - .4 * b, 0, 0
    if mode == "move":
        rx, ry, lift = [(7.2, 4.2, 0), (5.6, 6.2, 1.2), (5.2, 6.4, 3), (5.8, 5.8, 2), (7.4, 4.0, 0), (6.6, 5.0, 0)][k]
    if mode == "attack":
        rx, ry, lift, lean, mouth = [(5.6, 6.0, 0, -1, 0), (5.0, 6.8, 0, -1.5, 0), (5.2, 6.4, 1, 0, 1),
                                     (8.0, 4.2, 0, 3, 2), (7.6, 4.4, 0, 2.5, 2), (6.8, 5.0, 0, 1, 1)][k]
    rx, ry = rx * 1.12, ry * 1.12
    cx, base = 10 + lean, G - lift
    cy, top = base - ry, base - ry * 2
    # Pfütze mit Lappen
    fuss = z.ell(cx, base - .7, rx * 1.16, 1.0)
    for i in range(5):
        fuss |= z.ell(cx - rx * 1.05 + i * rx * .52, base - .55 + (i % 2) * .2, 1.3, .7)
    z.add(fuss, R, base=2, sep=False)
    body = z.ell(cx, cy, rx, ry) | z.ell(cx, base - ry * .45, rx * 1.06, ry * .46)
    pid = z.add(body, R, base=3, amb=.44, dif=.5)
    # innen dunkler (man sieht hinein), unten sammelt sich Licht
    z.mark(z.ell(cx + .3, cy + .2, rx * .66, ry * .62), -1, pid)
    z.mark(z.ell(cx + rx * .1, base - ry * .26, rx * .7, ry * .16), 1, pid)
    if z.S > 1:
        # verschluckte Dinge: Knochen, Erzbrocken
        yb = cy + ry * .5 + osc(k, 6, 1) * .3
        for x, y in ((-3.4, .5), (-3.4, -.3), (-2.8, .1), (-2.2, -.1), (-1.6, -.3), (-1.0, -.4), (-1.0, -1.1), (-.5, -.7)):
            z.fpx(cx + x, yb + y, "#e6f0c4", 215)
        ex, eyy = cx + 1.6, yb + .3
        z.glow(z.circ(ex, eyy, 1.35), "#8a5a1c", 235)
        z.glow(z.circ(ex - .2, eyy - .2, .95), "#e8a83a", 245)
        z.fpx(ex - .5, eyy - .7, "#fff0b0")
    # Blasen mit Rand und Glanz
    for i, (bx, by, r) in enumerate(((-.62, -.1, 1.0), (.66, .3, .8), (-.1, -.62, .75), (.52, -.55, .6), (-.35, .72, .6))):
        X, Y = cx + bx * rx, cy + by * ry - (k * .25 + i * .4) % 1.2
        z.mark(z.circ(X, Y, r), 1, pid)
        z.mark(z.circ(X + .2, Y + .2, r * .5), -1, pid)
        if z.S > 1:
            z.fpx(X - r * .5, Y - r * .6, "#eaffd0", 230)
    # Glanzbogen oben links
    for a in (3.55, 3.75, 3.95, 4.15, 4.3):
        z.fpx(cx + math.cos(a) * rx * .8, cy + math.sin(a) * ry * .8, "#f4ffe0", 235)
    z.fpx(cx - rx * .7, cy + .2, "#c8f8a0", 220)
    if z.S > 1:
        # Tropfen, die oben herunterlaufen
        for s, x in ((0, -.78), (1, .82)):
            dy = ((k + s * 3) % 6) * .35
            z.add(z.ell(cx + x * rx, cy + ry * .2 + dy, .8, 1.3), R, base=4, sep=False)
    ey = top + ry * .8
    zu = mode == "idle" and blink(k)
    auge(z, cx + .7, ey, closed=zu)
    auge(z, cx + 3.2, ey, closed=zu)
    if mouth:
        z.glow(z.ell(cx + 2.6, ey + 3.0, 1.7 + mouth * .5, .6 + mouth * .5), "#0c2a20")
        z.glow(z.ell(cx + 2.8, ey + 3.5, 1.0, .4 + mouth * .1), "#c8506a")
        for t in (1.5, 3.4):
            z.glow(z.rect(cx + t, ey + 2.4, cx + t + .6, ey + 3.0), "#f4ffe0")
    else:
        z.glow(z.rect(cx + 1.4, ey + 2.6, cx + 3.8, ey + 3.1), "#0c2a20")
        z.fpx(cx + 1.0, ey + 2.2, "#0c2a20")
        z.fpx(cx + 1.8, ey + 3.1, "#f4ffe0")


def leerling(z, mode, k, B, cols):
    """Umhang aus Nacht: Kapuze mit schwarzem Gesicht, Falten, Sternennebel innen, zerfetzter Saum, Krallen-Ranken."""
    R = L("#0e0826", "#1d1146", "#33206e", "#4e3596", "#7050ba", "#9a7cdc", "#d8c4ff")
    cx = 10 + ([0, -.6, -1, 1, 1.6, .6][k] if mode == "attack" else 0)
    lean = -.8 if mode == "move" else 0
    top = 2.6 - (osc(k, 6) * .6 if mode == "idle" else 0) - ([0, .6, 1.4, .8, .4, 0][k] if mode == "attack" else 0)
    w = 5.4 + ([0, 0, .4, .9, .9, .4][k] if mode == "attack" else 0)
    hem = G - .2
    # Ranken hinter dem Umhang
    for side in (-1, 1):
        for j, (dy, ln) in enumerate(((7.2, 3.6), (10, 2.6)) if z.S > 1 else ((8, 3.0),)):
            o = osc(k, 6, side + j * 1.6) * 1.0
            kr = [(cx + side * w * .7, top + dy), (cx + side * (w + ln * .8), top + dy + .6 + o * .3), (cx + side * (w + ln), top + dy - 3.2 + o), (cx + side * (w + ln * .5), top + dy - 4 + o)]
            z.add(z.taper(kr, 1.7, .5, 26), R, base=2, sep=False)
            z.fpx(kr[3][0], kr[3][1], "#ff9ad8", 220)
    # Umhang: oben Kapuze, unten Fetzen
    pts = [(cx - w * .86, top + 4), (cx - w - .6 + lean, hem - 2.4)]
    n = 9
    for i in range(n):
        x = cx - w - .6 + lean + i * ((2 * w + 1.2) / (n - 1))
        y = hem - (2.2 if i % 2 else 0) - (.7 if i % 3 == 0 else 0) + osc(k, 6, i * 1.3) * .5
        pts.append((x, y))
    pts += [(cx + w + .6 + lean, hem - 2.4), (cx + w * .86, top + 4)]
    kap = z.ell(cx, top + 5, w * .92, 5) | z.poly([(cx - w * .55, top + 2), (cx - .8 + lean, top - 1.6), (cx + w * .6, top + 2)])
    pid = z.add(kap | z.poly(pts), R, base=3, amb=.44, dif=.44)
    # Falten im Stoff
    for i, x in enumerate((-.78, -.44, -.08, .3, .62, .86) if z.S > 1 else (-.5, .15, .75)):
        f = [(cx + x * w * .7, top + 9.2), (cx + x * w * .95 + lean * .5, top + 11), (cx + x * w * 1.1 + lean, hem)]
        z.mark(z.line(f, .5), -2, pid)
        z.mark(z.line([(a - .55, b) for a, b in f], .5), 1, pid)
    # Sternennebel im Stoff
    for i, (x, y, c) in enumerate((((-.7, 9.4, "#b088ff"), (-.52, 11.2, "#ffffff"), (.1, 10.6, "#8ad0ff"), (.66, 9.2, "#ffffff"), (.46, 11.8, "#ff9ad8"), (-.2, 12.4, "#ffffff"), (.84, 11.0, "#b088ff"), (-.88, 7.4, "#8ad0ff")))[::1 if z.S > 1 else 3]):
        hell = 235 if (k + i) % 6 < 4 else 150
        z.fpx(cx + x * w, top + y, c, hell)
        if i in (1, 3) and z.S > 1:
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                z.fpx(cx + x * w + a / z.S, top + y + b / z.S, "#7050ba", 230)
    # Kapuzen-Öffnung: schwarz mit Leuchten am unteren Rand
    gx, gy = cx + 1.0, top + 4.9
    z.mark(z.ell(gx, gy, w * .74, 3.9), 1, pid)
    z.glow(z.ell(gx, gy + .15, w * .64, 3.35), "#0a0518")
    z.glow(z.ell(gx + .2, gy + 1.9, w * .42, 1.2), "#1f1040")
    zu = mode == "idle" and blink(k)
    open_ = mode == "attack" and k in (3, 4)
    for x in (gx - 1.7, gx + 1.5):
        if zu:
            z.glow(z.rect(x - .8, gy - .2, x + .9, gy + .3), "#ff9ad8", 200)
        else:
            if z.S == 1:
                z.glow(z.rect(x - .5, gy - 1, x + .5, gy + 1.0 + open_), "#ff9ad8")
                continue
            z.glow(z.ell(x, gy - .2, 1.15, 1.35 + open_ * .3), "#8a2f7a")
            z.glow(z.ell(x, gy - .2, .8, 1.0 + open_ * .3), "#ff9ad8")
            z.fpx(x - .3, gy - .8, "#fff0ff")
    if open_:
        z.glow(z.ell(gx, gy + 2.2, 1.7, 1.1), "#3a1a6a")
        z.glow(z.ell(gx, gy + 2.3, 1.1, .6), "#8a5ad0")
    elif z.S > 1:
        for x, y in ((-1.0, 1.9), (-.5, 2.3), (0, 2.0), (.5, 2.3), (1.0, 1.9)):
            z.fpx(gx + x, gy + y, "#ff9ad8", 190)
    # Spange
    z.glow(z.rect(cx + .3, top + 8.4, cx + 1.8, top + 9.9), "#8a5418")
    z.glow(z.rect(cx + .3, top + 8.4, cx + 1.3, top + 9.4), "#f0c050")
    z.fpx(cx + .8, top + 8.9, "#ff6ab0")


def pochling(z, mode, k, B, cols):
    """Pochendes Herz: Adern, Muskel-Wölbung, Naht mit Flicken, kleine Schuhe."""
    R = L("#4a0f3a", "#7a2256", "#ac3a74", "#d85a92", "#f586b4", "#ffb0cf", "#ffe4f0")
    beat = [1, 1.08, 1.02, .97, 1, 1][k] if mode == "idle" else 1
    jump = [0, 1.4, 2.6, 2, .6, 0][k] if mode == "move" else ([0, -.4, 1.6, 3, 0, 0][k] if mode == "attack" else 0)
    sq = (mode == "attack" and k == 4) or (mode == "move" and k == 5)
    s = (5.5 if z.S > 1 else 5.0) * beat
    cx, cy = 10, G - 6.9 - jump + (1 if sq else 0)
    D = L("#2a0a24", "#4a1438", "#7a2a54", "#a84a74", "#d07a9c")
    for side in (-1, 1):
        st = osc(k, 6, side) * .8 if mode == "move" and jump < 1 else 0
        z.add(z.line([(cx + side * 1.9, cy + 2.6), (cx + side * 2.3 + st, G - 1 - jump * .3)], 1.1), D, base=3)
        z.add(z.ell(cx + side * 2.5 + st + .4, G - .7 - jump * .3, 1.5, .85), L("#1a1030", "#33204e", "#543a78", "#8060a8", "#b898dc"), base=3)
    e = 1.1 if sq else 1
    lob_l, lob_r = z.ell(cx - s * .56 * e, cy - s * .36, s * .6 * e, s * .62), z.ell(cx + s * .56 * e, cy - s * .36, s * .6 * e, s * .62)
    spitz = z.poly([(cx - s * 1.1 * e, cy - s * .06), (cx - s * .6, cy - s * .36), (cx, cy - s * .36), (cx + s * .6, cy - s * .36), (cx + s * 1.1 * e, cy - s * .06), (cx + s * .55, cy + s * .72), (cx + .5, cy + s * 1.12), (cx - .5, cy + s * 1.12), (cx - s * .55, cy + s * .72)])
    pid = z.add(lob_l | lob_r | spitz, R, base=3, amb=.41, dif=.46)
    # Furche zwischen den Kammern und Schatten der linken auf die rechte
    z.mark(z.line([(cx, cy - s * .5), (cx - .1, cy - s * .32), (cx - .5, cy - 1)], .6), -2, pid)
    z.mark(z.ell(cx + s * .26, cy - s * .55, .8, 1.1), -1, pid)
    if z.S > 1:
        # Adern auf der Haut
        for w in ([(4.2, -.4), (3.4, .8), (3.5, 2.0), (2.5, 3.1)], [(3.4, .8), (4.5, 1.4)], [(-4.8, .6), (-3.7, 1.5), (-3.2, 2.7), (-1.8, 3.6)], [(-3.7, 1.5), (-4.2, 2.4)], [(-3.2, 2.7), (-2.4, 2.4)]):
            z.mark(z.line([(cx + x * s / 5.5, cy + y * s / 5.5) for x, y in w], .5), -1.6, pid)
    # Glanz
    for x, y in ((-4.9, -3.0), (-4.6, -3.5), (-4.1, -4.0), (-3.5, -4.3), (-5.1, -2.4), (2.3, -4.2), (2.8, -4.4)):
        z.fpx(cx + x, cy + y, "#fff0f6" if z.S > 1 else "#ffd4e6", 240)
    z.mark(z.ell(cx - 3.4, cy - 2.8, 1.3, 1.0), 1, pid)
    if z.S > 1:
        # Flicken mit Naht
        F = L("#3a1a5a", "#5a3488", "#7e54b4", "#a880dc", "#d4b8ff")
        z.add(z.poly([(cx - 4.4, cy - .2), (cx - 2.3, cy - .8), (cx - 1.9, cy + 1.3), (cx - 4, cy + 1.8)]), F, base=3)
        for x, y in ((-4.6, .6), (-3.4, -.8), (-1.8, .3), (-3.0, 1.9)):
            z.fpx(cx + x, cy + y, "#ffe8a0")
    zu = mode == "idle" and blink(k)
    ey = cy - .5
    auge(z, cx - .7, ey, closed=zu)
    auge(z, cx + 1.8, ey, closed=zu)
    auf = mode == "attack" and k in (2, 3)
    z.glow(z.ell(cx + 1.3, ey + 3.0, 1.2, .6 + auf * .6), "#4a0826")
    z.glow(z.rect(cx + .9, ey + 2.5, cx + 1.4, ey + 3.0), "#ffffff")
    for x in (-1.5, 3.9):
        z.glow(z.rect(cx + x, ey + 1.9, cx + x + 1, ey + 2.4), "#ff4a8a", 190)
    if mode == "attack" and k in (4, 5):  # Stampf-Welle
        r = 5.6 + (k - 4) * 2.2
        for side in (-1, 1):
            z.px(cx + side * r, G - .6, "#ffe0f0", 220 - (k - 4) * 80)
            z.px(cx + side * (r - 1), G - 1.4, cols[0], 180 - (k - 4) * 60)


def sternwicht(z, mode, k, B, cols):
    """Stern mit geschliffenen Zacken (jede hat eine Licht- und eine Schattenseite), Umhang mit Futter, Kronreif."""
    R = L("#6a2c1c", "#96501e", "#c47c24", "#e8a834", "#ffd058", "#ffe890", "#fffbe0")
    U = L("#1c1040", "#2e1c66", "#4a3494", "#6e58c0", "#9c8ae4", "#d0c8ff")
    cy = 9 + (osc(k, 6) * .8 if mode != "attack" else 0)
    cx = 10
    rot = osc(k, 6) * .1 if mode == "idle" else (.22 if mode == "move" else [0, -.3, -.6, 1.2, 2.4, 3.1][k] if mode == "attack" else 0)
    sc = 1.08 + ([0, .04, .08, .1, .08, 0][k] if mode == "attack" else 0)
    if mode != "attack" or k < 3:
        o = osc(k, 6) * .8
        z.add(z.poly([(cx - 1, cy - 2), (cx - 5.4, cy - .6 + o * .4), (cx - 9, cy + 3 + o), (cx - 7.6, cy + 4.4 + o), (cx - 7.2, cy + 6.2 + o), (cx - 5.4, cy + 5.2 + o), (cx - 4, cy + 6.6 + o * .6), (cx - .6, cy + 3)]), U, base=3)
        for a, b in (((-3, .2), (-7.2, 4 + o)), ((-2.4, 1.4), (-5, 5 + o))):
            z.mark(z.line([(cx + a[0], cy + a[1]), (cx + b[0], cy + b[1])], .5), -2)
            z.mark(z.line([(cx + a[0] + .2, cy + a[1] - .6), (cx + b[0] + .2, cy + b[1] - .6)], .5), 1)
        z.fpx(cx - 6.4, cy + 2.6 + o, "#ffe890")
        z.fpx(cx - 5, cy + 4 + o, "#ffe890", 200)
    P = M.star_pts(cx, cy, 6.7 * sc, 3.2 * sc, rot)
    pid = z.add(z.poly(P), R, base=3, amb=.42, dif=.28)
    # Facetten: je Zacke Kante zur Mitte, Seite zum Licht heller
    for i in range(0, 10, 2):
        sp = P[i]
        for j, nb in ((-1, P[i - 1]), (1, P[(i + 1) % 10])):
            mx, my = (sp[0] + nb[0]) / 2 - cx, (sp[1] + nb[1]) / 2 - cy
            q = (sp[0] - cx) * (nb[1] - cy) - (sp[1] - cy) * (nb[0] - cx)
            nx, ny = (nb[1] - sp[1]), -(nb[0] - sp[0])
            if nx * mx + ny * my < 0:
                nx, ny = -nx, -ny
            ln = math.hypot(nx, ny) or 1
            hell = (-nx * .55 - ny * .83) / ln
            z.mark(z.poly([sp, nb, (cx, cy)]), round(hell * 1.8 * 2) / 2, pid)
        z.mark(z.line([(sp[0] * .9 + cx * .1, sp[1] * .9 + cy * .1), (cx * .5 + sp[0] * .5, cy * .5 + sp[1] * .5)], .5), 1, pid)
    # Gesichtsfeld weich gewölbt
    z.mark(z.ell(cx + .4, cy + .2, 3.0, 2.5), .7, pid)
    # kleine Narben/Krater
    for x, y in ((-2.4, 2.6), (2.9, 3.0), (-3.6, -1.0)):
        c, s_ = math.cos(rot), math.sin(rot)
        X, Y = cx + x * c - y * s_, cy + x * s_ + y * c
        z.mark(z.circ(X, Y, .5), -2, pid)
        z.fpx(X - .5, Y - .5, "#fff4c0", 200)
    if not (mode == "attack" and k in (3, 4)):
        zu = mode == "idle" and blink(k)
        auge(z, cx - .9, cy - .2, closed=zu, pupil="#3a2a6a")
        auge(z, cx + 1.6, cy - .2, closed=zu, pupil="#3a2a6a")
        z.glow(z.rect(cx + .3, cy + 2.2, cx + 1.8, cy + 2.7), "#7a3418")
        z.fpx(cx - .1, cy + 1.8, "#7a3418")
        z.fpx(cx + 1.9, cy + 1.8, "#7a3418")
        for x in (-2.0, 3.4):
            z.glow(z.rect(cx + x, cy + 1.6, cx + x + .9, cy + 2.1), "#ff8a7a", 190)
        # Kronreif auf der Stirn
        if z.S == 1:
            return
        for i, x in enumerate((-1.6, -.9, -.2, .5, 1.2, 1.9)):
            z.glow(z.rect(cx + x, cy - 2.4, cx + x + .7, cy - 1.9), "#8a7ae0" if i % 2 else "#6a58c4")
        z.glow(z.rect(cx, cy - 3.1, cx + 1, cy - 2.1), "#8ae8ff")
        z.fpx(cx + .1, cy - 3.0, "#ffffff")
    else:
        z.glow(z.rect(cx - 1.4, cy - .2, cx + .1, cy + .3), "#3a2a6a")
        z.glow(z.rect(cx + 1, cy - .2, cx + 2.6, cy + .3), "#3a2a6a")
    n = 3 if mode != "attack" else 6
    for i in range(n):
        a = i / n * TAU + k / 6 * TAU * (.3 if mode != "attack" else 1)
        r = 8 + (i % 2) + ([0, 0, 1, 2, 3, 2][k] if mode == "attack" else 0)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * .7
        if 0 < x < M.BW - .5 and 0 < y < M.BH - .5:
            z.fpx(x, y, "#fff6c0" if i % 2 else cols[0], 200)


def irrlicht(z, mode, k, B, cols):
    """Kaltes Feuer in Schichten: dunkler Saum, züngelnde Flammen, heller Kern; schwebt in einem Laternen-Ring."""
    cx = 10 + ([0, -.4, -.6, .8, 1.2, .4][k] if mode == "attack" else 0)
    cy = 10.6 + osc(k, 6) * .8
    fl = [1, 1, 1.08, 1.22, 1.16, 1.04][k] if mode == "attack" else 1
    r = 4.0 * fl
    sway = osc(k, 6, .8) * 1.0 + (-1.4 if mode == "move" else 0)
    stufen = (("#173a6e", 1.0), ("#2c6aa8", .84), ("#58aedd", .67), ("#9fe4fa", .49), ("#e8fdff", .32))

    def zunge(x0, br, ho, wank, q):
        """Flammenzunge: Fuß bei cy, Spitze oben, je Schicht schmaler und niedriger"""
        X, h = x0, ho * (.35 + .65 * q)
        b = br * q
        return z.poly([(cx + X - b, cy + r * .3), (cx + X - b * .92, cy - h * .3), (cx + X - b * .35 + wank * .4, cy - h * .62),
                       (cx + X + wank, cy - h), (cx + X + b * .5 + wank * .5, cy - h * .55), (cx + X + b * .95, cy - h * .22), (cx + X + b, cy + r * .3)])

    zungen = [(-1.9, 1.9, r * 1.55 + osc(k, 6, 2.2) * .8, sway * .7 - .6), (2.1, 1.7, r * 1.75 + osc(k, 6, 4.0) * .9, sway * .8 + .7), (.1, 2.9, r * 2.45 + osc(k, 6, .4) * .6, sway)]
    for i, (c, q) in enumerate(stufen):
        m = z.ell(cx, cy + (1 - q) * .8, r * (q + .05), r * (q + .03))
        for zg in zungen:
            if q > .4 or zg is zungen[2]:
                m = m | zunge(*zg, q)
        if i == 0:
            z.add(m, [c, c], base=3, sep=False, rim=False)
        z.glow(m, c)
    # Züge in der Flamme: feine helle und dunkle Fäden
    for x0, y0, x1, y1, c in ((-2.6, -.6, -2.2, -3.4, "#9fe4fa"), (2.7, -.4, 2.6, -3.2, "#9fe4fa"), (-.9, -3.2, -.2 + sway * .5, -6.2, "#e8fdff"), (1.2, -2.6, .9 + sway * .4, -4.8, "#2c6aa8"), (-1.6, -2.2, -1.3 + sway * .3, -4.2, "#2c6aa8")):
        z.glow(z.line([(cx + x0, cy + y0), (cx + x1, cy + y1)], .5), c, 210)
    # Gegenlicht unten
    for a in (.5, .8, 1.1, 1.4, 1.7):
        z.fpx(cx + math.cos(a) * r * .84, cy + math.sin(a) * r * .86, "#7cc8ee", 230)
    ey = cy - .2
    zu = mode == "idle" and blink(k)
    for x in (-1.5, 1.3):
        if zu:
            z.glow(z.rect(cx + x - .6, ey + .6, cx + x + .9, ey + 1.1), "#1c3a70")
        else:
            z.glow(z.rect(cx + x - .5, ey - .7, cx + x + .6, ey + 1.4), "#1c3a70")
            z.fpx(cx + x - .4, ey - .6, "#ffffff")
            z.fpx(cx + x - .4, ey - 1.2, "#1c3a70", 200)
    auf = mode == "attack" and k in (3, 4)
    z.glow(z.rect(cx - .6, ey + 2.1, cx + .8, ey + 2.6 + auf * .9), "#1c3a70")
    for x in (-2.6, 2.4):
        z.glow(z.rect(cx + x, ey + 1.6, cx + x + 1, ey + 2.1), "#7ab4f0", 200)
    # Ring aus altem Messing mit Kettchen: hält das Licht fest
    if mode != "attack" or k in (0, 1, 5):
        MESS = ("#4a2c18", "#8a5a24", "#d09a3c", "#ffe08a")
        for i in range(25):
            a = math.pi * (i / 24)
            X, Y = cx - math.cos(a) * r * 1.12, cy + 1.5 + math.sin(a) * r * .55
            z.fpx(X, Y, MESS[2 if 4 < i < 13 else 1])
            z.fpx(X, Y + .5, MESS[0])
        z.fpx(cx - 2, cy + 1.6 + r * .46, MESS[3])
        for i in range(3):
            z.fpx(cx + r * 1.1 + (i % 2) * .5, cy + 2.2 + i * .6, MESS[2 if i % 2 else 1])
    for i in range(4):
        a = (k / 6 + i / 4) % 1
        z.fpx(cx - 3.4 + i * 2.2 - sway * .3, cy + r + .8 + a * 1.8, cols[0], int(220 * (1 - a)))
    if auf:
        for i in range(8):
            a = i / 8 * TAU + k
            z.fpx(cx + math.cos(a) * (r + 2.4), cy + math.sin(a) * (r + 1.4), "#c8f6ff", 220)


def glutkobold(z, mode, k, B, cols):
    """Glühender Stein-Kobold: rissige Kruste mit Glut darunter, Lederschurz, Hörner, Feuerschopf in Schichten."""
    if z.S == 1:
        return M.glutkobold(z, mode, k, B, cols)
    R = L("#3a0e14", "#6a1c1a", "#a03420", "#d4562a", "#f5803c", "#ffb060", "#ffe0a0")
    D = L("#1a0c14", "#34181e", "#54282a", "#7c4438", "#a86c50")
    H = L("#4a3020", "#7a5838", "#b09468", "#e0cca0", "#fff6dc")
    cx = 9.6
    bob = abs(osc(k, 6)) * -.7 if mode == "move" else osc(k, 6) * .25
    lean = [0, -.8, -1, 1.2, 1.4, .4][k] if mode == "attack" else 0
    base = G + bob
    bx = cx + lean
    hxx, hy = bx + .6 + lean * .3, base - 9.9 + (.3 if mode == "attack" and k in (3, 4) else 0)
    # Feuerschopf hinter dem Kopf: drei Schichten
    for c, q in (("#8a2214", 1.0), ("#e8601e", .82), ("#ffb03a", .58), ("#ffe88a", .34)):
        m = None
        for i, (dx, h, br) in enumerate(((-2.4, 2.8, 1.3), (-1.0, 4.2, 1.4), (.6, 5.0, 1.5), (2.1, 3.4, 1.3))):
            hh = (h + osc(k, 6, i * 2.1) * .7) * (.3 + .7 * q)
            t = z.poly([(hxx + dx - br * q, hy - .6), (hxx + dx - br * q * .7, hy - 2 - hh * .4), (hxx + dx - .3 + osc(k, 6, i) * .4, hy - 2 - hh), (hxx + dx + br * q * .7, hy - 2 - hh * .35), (hxx + dx + br * q, hy - .6)])
            m = t if m is None else m | t
        if q == 1.0:
            z.add(m, [c, c], base=3, sep=False, rim=False)
        z.glow(m, c)
    # Beine mit Steinfüßen
    for side, ph in ((-1, 0), (1, math.pi)):
        st = osc(k, 6, ph) if mode == "move" else 0
        fx = cx + side * 1.6 + st * 1.2
        z.add(z.line([(cx + side * 1.4, base - 3.8), (fx, base - 1.2)], 1.7), D, base=3)
        z.add(z.ell(fx + .4, G - .8, 1.6, .9), D, base=4)
        z.fpx(fx + .9, G - .5, "#1a0c14")
    # hinterer Arm
    sw = osc(k, 6) * 1.2 if mode == "move" else 0
    z.add(z.line([(bx - 2.8, base - 6.6), (bx - 4.0 + sw, base - 3.8)], 1.5), R, base=2)
    z.add(z.circ(bx - 4.1 + sw, base - 3.5, 1.05), D, base=4)
    # Rumpf
    pid = z.add(z.ell(bx, base - 5.3, 3.7, 3.3), R, base=3, amb=.46, dif=.5)
    # Kruste: dunkle Platten mit glühenden Rissen
    for pts in ([(-3.4, -7.4), (-1.6, -8.2), (-1.2, -6.8), (-2.8, -6)], [(1.2, -8.2), (3, -7.2), (3.4, -5.6), (2, -6.2)]):
        z.add(z.poly([(bx + a, base + b) for a, b in pts]), D, base=4, sep=False)
    for w in ([(-.9, -8.2), (-.5, -7.2), (-1.0, -6.4), (-.2, -5.8)], [(-.5, -7.2), (.6, -6.9), (1.0, -7.8)], [(.6, -6.9), (1.2, -6.0), (.8, -5.4)]):
        z.glow(z.line([(bx + a, base + b) for a, b in w], .5), "#ffd86a")
    # Lederschurz mit Gürtel und Schnalle
    z.add(z.poly([(bx - 3.2, base - 4.4), (bx + 3.3, base - 4.4), (bx + 2.6, base - 1.8), (bx + 1.2, base - 2.3), (bx, base - 1.5), (bx - 1.4, base - 2.2), (bx - 2.6, base - 1.9)]), L("#24121a", "#442428", "#6a3c34", "#925c44", "#bc8860"), base=3)
    z.glow(z.rect(bx - 3.3, base - 4.6, bx + 3.4, base - 3.9), "#2a141a")
    z.glow(z.rect(bx - .3, base - 4.8, bx + 1.2, base - 3.5), "#d08a28")
    z.fpx(bx - .3, base - 4.8, "#ffe8a0")
    z.fpx(bx + .3, base - 4.2, "#4a2410")
    # vorderer Arm
    if mode == "attack":
        rx, ry = [(-2, -1), (-3, -2.6), (-3.2, -3.4), (4.4, -1.4), (5.6, -1), (3, -.4)][k]
        hx_, hy_ = bx + 2.6 + rx, base - 6.4 + ry
        z.add(z.line([(bx + 2.6, base - 6.4), (hx_, hy_)], 1.5), R, base=3)
        z.add(z.circ(hx_, hy_, 1.15), D, base=4)
        if k in (1, 2):
            z.glow(z.circ(hx_, hy_ - 1.6, 1.3), "#e8601e")
            z.glow(z.circ(hx_, hy_ - 1.6, .8), "#ffe36a")
        if k in (3, 4, 5):
            d = [0, 0, 0, 1.4, 3.6, 5.6][k]
            z.glow(z.circ(bx + 7 + d, base - 7.6, 1.3), "#ff7a3c")
            z.glow(z.circ(bx + 7 + d, base - 7.8, .7), "#ffe36a")
            z.px(bx + 5.4 + d, base - 7.2, "#ff9a4c", 170)
    else:
        z.add(z.line([(bx + 2.8, base - 6.6), (bx + 3.9 - sw, base - 3.9)], 1.5), R, base=3)
        z.add(z.circ(bx + 4 - sw, base - 3.6, 1.1), D, base=4)
    # Ohren, Kopf, Hörner
    for side in (-1, 1):
        z.add(z.poly([(hxx + side * 2.4, hy - .8), (hxx + side * 5.4, hy - 2.2), (hxx + side * 4.2, hy + .4), (hxx + side * 2.4, hy + 1.2)]), R, base=2)
        z.mark(z.line([(hxx + side * 2.9, hy + .1), (hxx + side * 4.4, hy - 1.2)], .5), -2)
    kopf = z.add(z.ell(hxx, hy + .4, 3.7, 3.0), R, base=3, amb=.47, dif=.48)
    for side in (-1, 1):
        z.add(z.taper([(hxx + side * 2.4, hy - 1.4), (hxx + side * 4.4, hy - 2.6), (hxx + side * 3.5, hy - 5.2)], 1.4, .5, 16), H, base=3)
        z.mark(z.rect(hxx + side * 3.5 - .8, hy - 3.2, hxx + side * 3.5 + .8, hy - 2.7), -2)
    # Augenwulst, Sprenkel, Riss auf der Wange
    z.mark(z.rect(hxx - 1.4, hy - 1.4, hxx + 3.2, hy - .9), -2, kopf)
    for x, y in ((-2.6, 1.0), (-2.0, 1.9), (-2.9, .1), (.2, -2.0), (1.4, -1.9)):
        z.mark(z.rect(hxx + x, hy + y, hxx + x + .5, hy + y + .5), -1.6, kopf)
    zu = mode == "idle" and blink(k)
    auge(z, hxx - .8, hy + .4, white="#2a0a08", pupil="#ffe36a", closed=zu)
    auge(z, hxx + 1.7, hy + .4, white="#2a0a08", pupil="#ffe36a", closed=zu)
    grin = mode == "attack" and k in (2, 3, 4)
    z.glow(z.rect(hxx - .4, hy + 2.3, hxx + 2.4, hy + (3.2 if grin else 2.8)), "#2a0608")
    for t in (0, 1.4):
        z.fpx(hxx + t, hy + 2.3, "#fff0d0")


def salamander(z, mode, k, B, cols):
    M.salamander(z, mode, k, 0, cols)
    # Rückensegel mit Haut zwischen den Strahlen (vorher einzelne Stäbe)
    by = G - 2.6
    lu = ([0, -.8, -1, 1.2, 1.6, .6][k] if mode == "attack" else 0) * .6
    hs = (1.6, 2.8, 3.6, 3.9, 3.4, 2.4)
    pts = [(5.8 + lu, by - 1.5)]
    for i, h in enumerate(hs):
        x = 6.4 + i * 1.45 + lu + osc(k, 6, i * .5) * .15
        pts += [(x - .1, by - 1.6 - h), (x + .8, by - 1.6 - h * .7)]
    pts.append((14.4 + lu, by - 1.4))
    S = L("#5a1420", "#8a2a22", "#c25a2c", "#f0963e", "#ffc868", "#ffecae")
    pid = z.add(z.poly(pts), S, base=3, amb=.42, dif=.5)
    for i, h in enumerate(hs):
        x = 6.4 + i * 1.45 + lu
        z.mark(z.line([(x, by - 1.8 - h), (x + .3, by - 1.8)], .5), 1.6, pid)
        z.mark(z.line([(x + .7, by - 1.6 - h * .55), (x + .8, by - 1.8)], .5), -1.4, pid)
    # Bauchschuppen und Flecken mit dunklem Rand
    for i in range(5):
        z.fpx(6.8 + i * 1.5 + lu, by + 1.0, "#ffc890", 210)
    for i, (x, y) in enumerate(((-2.8, -.4), (-.4, .1), (1.9, -.5))):
        z.mark(z.circ(10 + lu + x + .3, by + y + .3, 1.0), -2)
        z.glow(z.circ(10 + lu + x + .3, by + y + .2, .6), "#ffd27a")


def krabbe(z, mode, k, B, cols):
    M.krabbe(z, mode, k, B, cols)
    if z.S == 1:
        return
    bob = (osc(k, 6) * .3 if mode == "idle" else abs(osc(k, 6)) * -.6 if mode == "move" else 0)
    cx = 10 + (osc(k, 6) * .6 if mode == "move" else 0)
    by = G - 3.6 + bob
    # Panzer-Rillen, Sprenkel, Seepocken
    z.mark(z.line([(cx - 4.2, by - .8), (cx - 1.6, by - 1.7), (cx + 1.6, by - 1.7), (cx + 4.2, by - .8)], .5), -2)
    z.mark(z.line([(cx - 4.2, by - .2), (cx - 1.6, by - 1.1), (cx + 1.6, by - 1.1), (cx + 4.2, by - .2)], .5), 1)
    for x, y in ((-3, .3), (-.9, -.3), (1.2, .4), (3.1, .1), (-1.9, .9)):
        z.mark(z.rect(cx + x, by + y, cx + x + .5, by + y + .5), -2)
    for x, y in ((-3.9, .7), (3.6, -.5)):
        z.glow(z.rect(cx + x, by + y, cx + x + 1, by + y + .7), "#e8e0d0", 230)
        z.fpx(cx + x + .5, by + y + .3, "#5a5a78")


def kaefer(z, mode, k, B, cols):
    M.kaefer(z, mode, k, B, cols)
    lean = [0, -1, -1.2, 1.4, 2, .6][k] if mode == "attack" else 0
    bob = abs(osc(k, 6)) * -.4 if mode == "move" else osc(k, 6) * .2
    cx, by = 9.4 + lean, G - 3.4 + bob
    # Rillen und Grübchen auf den Flügeldecken
    for x in (-3.6, -2.0, 2.1):
        z.mark(z.line([(cx + x, by - 2.4), (cx + x * 1.12, by + .9)], .5), -1.6)
        z.mark(z.line([(cx + x - .6, by - 2.2), (cx + x * 1.12 - .6, by + .7)], .5), .8)
    z.mark(z.rect(cx - 5, by + .9, cx + 4.6, by + 1.4), 1.4)


def wurm(z, mode, k, B, cols):
    M.wurm(z, mode, k, B, cols)
    for i in range(0, 5, 2):                       # jeder zweite Ring dunkler (Teil 1 + 2 * i, dazwischen die Stacheln)
        z.mark(z.p.pid > 0, -1.5, 1 + 2 * i)


def fledermaus(z, mode, k, B, cols):
    M.fledermaus(z, mode, k, B, cols)
    if z.S == 1:
        return
    cy = 7.5 + (osc(k, 6, 1.4) * .8 if mode == "idle" else osc(k, 6, 1.4) * .5)
    cx = 10
    if mode == "attack":
        cy += [0, -1, -1.5, 2, 3.5, 1.5][k]
        cx += [0, -1, -1, 1.5, 3, 1.5][k]
    # Brustfell: helle Büschel
    for x, y in ((-1.8, 1.9), (-1.0, 2.6), (-.2, 3.0), (.8, 2.7), (-2.4, .9), (1.8, 2.3)):
        z.fpx(cx + x, cy + y, "#b8a8ec", 225)
        z.fpx(cx + x, cy + y + .6, "#4a3a7a", 200)


EIGEN = {"schleim": schleim, "leerling": leerling, "pochling": pochling, "sternwicht": sternwicht, "irrlicht": irrlicht,
         "glutkobold": glutkobold, "salamander": salamander, "krabbe": krabbe, "kaefer": kaefer, "wurm": wurm, "fledermaus": fledermaus}


def paint(mid, mode, k, B, S, w, h):
    # seed ohne k: die Struktur bleibt von Bild zu Bild gleich, nichts krisselt
    z = ZF(S, w, h, seed=sum(map(ord, mid)) * 7)
    EIGEN.get(mid, M.PAINT[mid])(z, mode, k, B, M.MONSTERS[mid])
    return z.p.render()


KLEIN_ALT = ("wurm", "krabbe")   # klein wirken die Streifen und Beine der alten Fassung klarer


def add_monster48(sheets):
    """kleine Fassungen (S = 1) mit demselben Maler, aber ohne den feinen Kleinkram, der dort nur krisselt"""
    alt = M.paint, M.eye
    M.paint, M.eye = paint, auge
    try:
        for mid in M.MONSTERS:
            tief = mid in M.DEEP
            if mid not in KLEIN_ALT:
                sheets["monster_" + mid] = M.monster_sheet(mid, 0, 1, M.BW, M.BH)
            sheets["boss_" + mid] = M.monster_sheet(mid, 2 if tief else 1, 2 if tief else 1.6, 40 if tief else 32, 36 if tief else 28)
    finally:
        M.paint, M.eye = alt


if __name__ == "__main__":
    M.eye = auge
    out = Image.new("RGBA", (6 * 164, 12 * 148), (40, 32, 58, 255))
    for j, mid in enumerate(M.MONSTERS):
        tief = mid in M.DEEP
        a = (2, 2, 40, 36) if tief else (1, 1.6, 32, 28)
        for i, (mo, k) in enumerate((("idle", 0), ("idle", 4), ("move", 1), ("move", 4), ("attack", 2), ("attack", 3))):
            im = paint(mid, mo, k, *a)
            out.alpha_composite(im.resize((im.width * 4, im.height * 4), 0), (i * 164, j * 148))
    out.save(sys.argv[1])
