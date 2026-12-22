"""Pixel-Maler der Runde 47: Flächen mit echtem Licht (Kugel, Zylinder, Quader) in festen Farbleitern.

Jede Farbleiter geht dunkel -> hell (6 bis 7 Töne). Licht kommt von oben links. Gemalt wird Pixel für Pixel im
normalen Raster (keine Halbtöne, keine feineren Pixel); Struktur kommt aus festen Kratzern, Kerben und Moos.
"""
import math

from PIL import Image

OUT = (18, 12, 28, 255)


def hx(c, a=255):
    c = c.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def ramp(*cs):
    return [hx(c) for c in cs]


def hsh(a, b=0, s=0):
    """fester Pseudo-Zufall 0..1 (nie Python hash(): je Prozess anders)"""
    h = (a * 374761393 + b * 668265263 + s * 1442695041) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return (h ^ (h >> 16)) / 4294967296


class Bild:
    def __init__(self, w, h):
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.p = self.im.load()
        self.w, self.h = w, h

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.p[x, y] = hx(c) if isinstance(c, str) else c

    def has(self, x, y):
        return 0 <= x < self.w and 0 <= y < self.h and self.p[x, y][3] > 0

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def blob(self, cx, cy, rx, ry, r, e=2.0, lx=-.45, ly=-.62, amb=.40, dif=.62, spec=True):
        """gewölbter Körper (Superellipse, e=2 rund, größer = kastiger) mit Glanzfleck und Gegenlicht unten rechts"""
        n = len(r) - 1
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                d = abs(dx) ** e + abs(dy) ** e
                if d > 1:
                    continue
                nz = math.sqrt(max(0, 1 - min(1, d)))
                v = amb + dif * (dx * lx + dy * ly) + .30 * nz
                if dx > .45 and dy > .45 and d > .82:
                    v += .16                       # Gegenlicht
                i = max(0, min(n - (1 if spec else 0), int(v * (n + 1))))
                self.px(x, y, r[i])
        if spec:
            sx, sy = int(cx - rx * .42), int(cy - ry * .52)
            self.px(sx, sy, r[n]); self.px(sx + 1, sy, r[n]); self.px(sx, sy + 1, r[n])

    def zyl(self, x0, y0, x1, y1, r):
        """stehender Zylinder (Säule, Stange)"""
        n = len(r) - 1
        w = max(1, x1 - x0)
        for x in range(x0, x1 + 1):
            t = (x - x0) / w
            v = 1 - abs(t - .28) * (1.3 if t > .28 else 1.5)
            if x == x1 and w > 3:
                v += .12
            i = max(0, min(n, round(v * n)))
            for y in range(y0, y1 + 1):
                self.px(x, y, r[i])

    def quader(self, x0, y0, x1, y1, r, base=3, seed=0, fugen=0, tex=.10):
        """Steinblock: helle Oberkante und linke Kante, Schatten rechts/unten, Körnung, wahlweise Fugen alle n Pixel"""
        n = len(r) - 1
        h = max(1, y1 - y0)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                i = base
                t = (x - x0) / max(1, x1 - x0)
                if t > .72:
                    i -= 1
                if h > 5 and (y - y0) / h > .66:
                    i -= 1
                k = hsh(x, y, seed)
                if k < tex:
                    i -= 1
                elif k > 1 - tex * .7:
                    i += 1
                if y == y0:
                    i = base + 2 if t < .8 else base + 1
                elif x == x0:
                    i = base + 1
                elif x == x1 or (y == y1 and h > 2):
                    i = min(i, base - 1)
                self.px(x, y, r[max(0, min(n, i))])
        if fugen:
            rows = max(1, round((h + 1) / fugen))
            for k in range(rows):
                yy = y0 + round((k + 1) * (h + 1) / rows)
                if k < rows - 1:
                    for x in range(x0, x1 + 1):
                        self.px(x, yy, r[max(0, base - 2)])
                        if hsh(x, yy, seed + 5) > .35:
                            self.px(x, yy + 1, r[min(n, base + 1)])
                off = (k % 2) * 5 + 4 + int(hsh(k, 3, seed) * 3)
                ya = y0 + round(k * (h + 1) / rows)
                for x in range(x0 + off, x1, 10):
                    for y in range(ya + 1, min(y1 + 1, yy)):
                        self.px(x, y, r[max(0, base - 2)])
                        if x + 1 < x1:
                            self.px(x + 1, y, r[min(n, base + 1)])

    def rows(self, x, y, zeilen, pal):
        """Zeichen-Karte; '.' = frei lassen"""
        for j, z in enumerate(zeilen):
            for i, ch in enumerate(z):
                if ch != "." and ch != " ":
                    self.px(x + i, y + j, pal[ch])

    def umriss(self, c=OUT):
        q = self.im.copy().load()
        for y in range(self.h):
            for x in range(self.w):
                if q[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = x + dx, y + dy
                    if 0 <= a < self.w and 0 <= b < self.h and q[a, b][3] > 200:
                        self.p[x, y] = c
                        break

    def drauf(self, other, x, y):
        self.im.alpha_composite(other.im if isinstance(other, Bild) else other, (x, y))
        self.p = self.im.load()


def streifen(frames):
    w, h = frames[0].size
    s = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.paste(f, (i * w, 0))
    return s
