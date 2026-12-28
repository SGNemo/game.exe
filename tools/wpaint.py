"""Kleiner Pixel-Maler für große Sprites (Runde 12 Grafik: Wunder, Fels).

Man malt „Teile“ (Form + Farbleiter). Beim Fertigmachen bekommt jeder Teil selbst Licht von oben links
(heller Rand oben/links, Schatten unten/rechts, etwas dunkler nach unten), eine dunkle Fuge zu Teilen dahinter
und eine Umrandung außen. Leuchtende Stellen (`glow`) werden zuletzt ohne Schatten gesetzt.
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw


def hx(c):
    c = c.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))


class Pic:
    def __init__(self, w, h, seed=0, outline="#120c1c", vol=False, texk=1.0, S=1):
        # Runde 29: S = feinere Auflösung. Koordinaten bleiben in w x h, das Bild hat w*S x h*S Pixel.
        self.S = S
        self.uw, self.uh = w, h
        w, h = w * S, h * S
        self.w, self.h = w, h
        self.texk = texk                            # Runde 25: Rauschen dämpfen (sauberer)
        self.vol = vol                              # Runde 25: runde Teile (Kern heller, breiterer Schatten unten rechts)
        self.part = np.zeros((h, w), np.int32)
        self.lvl = np.zeros((h, w), np.int32)      # Zusatz-Stufe je Pixel (Muster, Kerben)
        self.parts = [None]
        self.over = []                              # (Maske, Farbe, Alpha) ohne Licht
        self.rng = random.Random(seed)
        self.outline = outline
        yy, xx = np.mgrid[0:h, 0:w]
        self.X, self.Y = (xx + 0.5) / S, (yy + 0.5) / S

    # ------------------------------------------------------------ Formen (bool-Masken)
    def _pil(self, fn):
        im = Image.new("L", (self.w, self.h), 0)
        fn(ImageDraw.Draw(im))
        return np.array(im) > 0

    def ell(self, cx, cy, rx, ry, hole=0.0):
        d = ((self.X - cx) / max(rx, .01)) ** 2 + ((self.Y - cy) / max(ry, .01)) ** 2
        return (d <= 1) & (d >= hole)

    def circ(self, cx, cy, r):
        return self.ell(cx, cy, r, r)

    def rect(self, x0, y0, x1, y1):
        return (self.X >= x0) & (self.X < x1) & (self.Y >= y0) & (self.Y < y1)

    def poly(self, pts):
        return self._pil(lambda d: d.polygon([(float(x) * self.S, float(y) * self.S) for x, y in pts], fill=255))

    def line(self, pts, t=1.0):
        m = np.zeros((self.h, self.w), bool)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(1, int(math.hypot(x1 - x0, y1 - y0) * 2 * self.S))
            for i in range(n + 1):
                k = i / n
                if t > 1.2:
                    m |= self.circ(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, t / 2)
                elif self.S == 1:   # wie bisher (andere Sheets bleiben Pixel für Pixel gleich)
                    xr, yr = round(x0 + (x1 - x0) * k - .5), round(y0 + (y1 - y0) * k - .5)
                    m |= self.rect(xr, yr, xr + 1, yr + 1)
                else:   # dünne Linie: Quadrat mit Kante t (bei S=2 geht t=.5 = ein feines Pixel)
                    q = max(1, round(t * self.S)) / self.S
                    px = math.floor((x0 + (x1 - x0) * k - q / 2) * self.S + .5) / self.S
                    py = math.floor((y0 + (y1 - y0) * k - q / 2) * self.S + .5) / self.S
                    m |= self.rect(px, py, px + q, py + q)
        return m

    def taper(self, pts, t0, t1, steps=40):
        """Dicke Linie entlang einer Bezier-Kurve (3 oder 4 Punkte), Dicke von t0 nach t1."""
        m = np.zeros((self.h, self.w), bool)
        for i in range(steps + 1):
            k = i / steps
            x, y = bez(pts, k)
            r = (t0 + (t1 - t0) * k) / 2
            m |= self.circ(x, y, max(.6, r))
        return m

    # ------------------------------------------------------------ Malen
    def add(self, mask, ramp, base=None, tex=0.0, rim=True, sep=True, grad=0.35, shade=True, vol=True):
        """Neuer Teil vor allem bisherigen. ramp: Farben dunkel -> hell. base: Stufe der Fläche."""
        ramp = [hx(c) if isinstance(c, str) else c for c in ramp]
        pid = len(self.parts)
        self.parts.append(dict(ramp=ramp, base=len(ramp) // 2 if base is None else base, tex=tex, rim=rim,
                               sep=sep, grad=grad, shade=shade, vol=vol))
        self.part[mask] = pid
        self.lvl[mask] = 0
        return pid

    def cut(self, mask):
        self.part[mask] = 0

    def mark(self, mask, d, pid=None):
        """Stufe in einem Teil verschieben (Kerben, Muster, Bretter)."""
        m = mask & (self.part > 0) if pid is None else mask & (self.part == pid)
        self.lvl[m] += d

    def glow(self, mask, color, a=255):
        self.over.append((mask, hx(color), a))

    def dot(self, x, y, color, a=255, s=1.0):
        """Punkt; s = Kante in Koordinaten (bei S=2 ist s=.5 ein feines Pixel)."""
        if s >= 1:
            x0, y0 = int(x), int(y)
        else:
            x0, y0 = math.floor(x * self.S) / self.S, math.floor(y * self.S) / self.S
        self.over.append((self.rect(x0, y0, x0 + s, y0 + s), hx(color), a))

    def at(self, x, y):
        """Teil-Nummer an einer Stelle (Koordinaten)."""
        xi, yi = int(x * self.S), int(y * self.S)
        if 0 <= xi < self.w and 0 <= yi < self.h:
            return self.part[yi, xi]
        return 0

    # ------------------------------------------------------------ Fertig
    def render(self):
        h, w = self.h, self.w
        P = self.part
        out = np.zeros((h, w, 4), np.uint8)

        def sh(a, dx, dy, fill=0):
            r = np.full_like(a, fill)
            ys = slice(max(0, dy), h + min(0, dy)); yd = slice(max(0, -dy), h + min(0, -dy))
            xs = slice(max(0, dx), w + min(0, dx)); xd = slice(max(0, -dx), w + min(0, -dx))
            r[ys, xs] = a[yd, xd]
            return r
        up, dn, lf, rt = sh(P, 0, 1), sh(P, 0, -1), sh(P, 1, 0), sh(P, -1, 0)
        S = self.S
        dn2 = sh(P, 0, -2 * S)
        if self.vol:
            d2 = sh(P, -2 * S, -2 * S)
        rng = self.rng
        noise = np.array([[rng.random() for _ in range(w)] for _ in range(h)])
        if S > 1:   # Rauschen in groben Pixeln, damit es nicht krisselt
            noise = noise[::S, ::S].repeat(S, 0).repeat(S, 1)
        for pid in range(1, len(self.parts)):
            d = self.parts[pid]
            M = P == pid
            if not M.any():
                continue
            ys = np.where(M.any(axis=1))[0]
            y0, y1 = ys[0], ys[-1] + 1
            L = np.full((h, w), d["base"], np.int32) + self.lvl
            if d["shade"]:
                if d["grad"]:
                    frac = (self.Y - y0) / max(1, y1 - y0)
                    L -= (frac > 1 - d["grad"]).astype(np.int32)
                if d["rim"]:
                    L += ((up != pid) | (lf != pid)).astype(np.int32)
                    L -= ((dn != pid) | (rt != pid)).astype(np.int32)
                    L -= ((dn2 != pid) & (dn == pid)).astype(np.int32) * (1 if d["grad"] else 0)
                    if self.vol and d.get("vol", True):
                        # Kern: Pixel, die 3 Schritte nach oben links und unten rechts noch im Teil liegen
                        core = M.copy()
                        for dx, dy in ((3, 3), (-2, -2), (3, -1), (-1, 3)):
                            core &= sh(P, dx * S, dy * S) == pid
                        L += (core & (sh(P, 2 * S, 2 * S) == pid) & (sh(P, 4 * S, 4 * S) == pid)).astype(np.int32)
                        L -= ((d2 != pid) & (rt == pid) & (dn == pid)).astype(np.int32)
            if d["tex"] * self.texk:
                tx = d["tex"] * self.texk
                L += (noise < tx * .5).astype(np.int32) - (noise > 1 - tx * .5).astype(np.int32)
            if d["sep"]:
                behind = np.zeros((h, w), bool)
                for nb in (up, dn, lf, rt):
                    behind |= (nb > 0) & (nb < pid) & self._sep(nb)
                L[behind] = 0
            L = np.clip(L, 0, len(d["ramp"]) - 1)
            ramp = np.array(d["ramp"], np.uint8)
            out[M, :3] = ramp[L[M]]
            out[M, 3] = 255
        # Umrandung außen
        if self.outline:
            filled = P > 0
            ring = ~filled & (sh(filled, 0, 1, False) | sh(filled, 0, -1, False) | sh(filled, 1, 0, False) | sh(filled, -1, 0, False))
            out[ring, :3] = hx(self.outline)
            out[ring, 3] = 255
        for m, c, a in self.over:
            if a >= 255:
                out[m, :3] = c
                out[m, 3] = 255
            else:
                base = out[m].astype(np.float32)
                k = a / 255
                base[:, :3] = base[:, :3] * (1 - k) + np.array(c) * k
                base[:, 3] = np.maximum(base[:, 3], a)
                out[m] = base.astype(np.uint8)
        return Image.fromarray(out, "RGBA")

    def _sep(self, nb):
        seps = np.array([False] + [p["sep"] for p in self.parts[1:]])
        return seps[nb]


def bez(pts, k):
    if len(pts) == 2:
        (a, b), (c, d) = pts
        return a + (c - a) * k, b + (d - b) * k
    if len(pts) == 3:
        (x0, y0), (x1, y1), (x2, y2) = pts
        u = 1 - k
        return u * u * x0 + 2 * u * k * x1 + k * k * x2, u * u * y0 + 2 * u * k * y1 + k * k * y2
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = pts
    u = 1 - k
    return (u ** 3 * x0 + 3 * u * u * k * x1 + 3 * u * k * k * x2 + k ** 3 * x3,
            u ** 3 * y0 + 3 * u * u * k * y1 + 3 * u * k * k * y2 + k ** 3 * y3)


def gold(img, sparkle_seed=None):
    """Goldene Fassung: Helligkeit auf eine Gold-Leiter (Bronze bis fast weiß), Leuchtpunkte bleiben hell."""
    a = np.array(img).astype(np.float32)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    lum = (0.3 * r + 0.55 * g + 0.15 * b) / 255
    ramp = np.array([hx(c) for c in ("#2a1408", "#5a2e10", "#8a5418", "#c08a28", "#e8b83a", "#ffd866", "#fff0b0", "#fffbe8")], np.float32)
    idx = np.clip((lum * 1.35 + 0.05) * (len(ramp) - 1), 0, len(ramp) - 1).astype(int)
    out = a.copy()
    out[..., :3] = ramp[idx]
    out[..., 3] = al
    im = Image.fromarray(out.astype(np.uint8), "RGBA")
    if sparkle_seed is not None:
        rng = random.Random(sparkle_seed)
        opaque = [(x, y) for y in range(2, img.height - 2) for x in range(2, img.width - 2) if al[y, x] > 0 and lum[y, x] > .35]
        for _ in range(min(10, len(opaque) // 200 + 4)):
            if not opaque:
                break
            x, y = rng.choice(opaque)
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                im.putpixel((x + dx, y + dy), (255, 255, 240, 255) if (dx, dy) == (0, 0) else (255, 240, 170, 255))
    return im
