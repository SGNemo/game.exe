"""Runde 51: Explosion als Wolken-Ballen mit Glut, Rauch und dunklem Rand (vorher eine glatte, einfarbige Scheibe).
Kein Weiß und kein greller Kern: die hellste Farbe ist warmes Bernstein."""
import math
import random
from PIL import Image

S = 48
# von heiß nach kalt; dunkler Rand zuletzt
LEITER = [(250, 200, 128), (244, 172, 88), (232, 134, 66), (204, 94, 62), (156, 66, 68), (112, 54, 78), (82, 52, 88), (64, 46, 78), (48, 36, 62)]
RAND = (26, 18, 36)


def _bild(i, n):
    rnd = random.Random(51)
    t = (i + 1) / n
    weit = 4 + 12.5 * (1 - (1 - t) ** 2.2)          # Ballen fliegen erst schnell, dann langsam auseinander
    dick = 7.5 * math.sin(min(1, t * 1.5) * math.pi / 2) * (1 - max(0, t - 0.55) * 1.75)
    hitze = [None] * (S * S)
    tiefe = [-1e9] * (S * S)
    ballen = []
    for ring, zahl in ((1.0, 9), (0.55, 6), (0.0, 1)):
        for k in range(zahl):
            a = math.tau * (k + rnd.random() * 0.6) / zahl
            f = ring * (0.8 + rnd.random() * 0.3)
            ballen.append((math.cos(a) * f, math.sin(a) * f, 0.75 + rnd.random() * 0.45, ring, rnd.random()))
    for bx, by, g, ring, eig in ballen:
        if ring < 0.9 and t > 0.62 + ring * 0.3 + eig * 0.1:
            continue                               # innen löst sich der Rauch zuerst auf
        r = max(0.0, dick * g * (1.15 if ring == 0 else 1))
        if r < 1.2:
            continue
        cx, cy = S / 2 - 0.5 + bx * weit, S / 2 - 0.5 + by * weit - t * t
        for y in range(max(0, int(cy - r - 1)), min(S, int(cy + r + 2))):
            for x in range(max(0, int(cx - r - 1)), min(S, int(cx + r + 2))):
                dx, dy = (x - cx) / r, (y - cy) / r
                q = dx * dx + dy * dy
                if q > 1:
                    continue
                nz = math.sqrt(1 - q)
                z = nz * r + (1 - ring) * 5
                p = y * S + x
                if z <= tiefe[p]:
                    continue
                tiefe[p] = z
                licht = -dx * 0.45 - dy * 0.6 + nz * 0.55      # Licht oben links
                korn = ((x * 7 + y * 13 + x * y) % 5 - 2) * 0.16
                # außen und später kälter; die Schattenseite glüht dunkler
                hitze[p] = t * 6.4 + ring * 1.5 + eig * 0.7 - 1.0 - licht * 1.9 + korn
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    for y in range(S):
        for x in range(S):
            h = hitze[y * S + x]
            if h is not None:
                img.putpixel((x, y), LEITER[max(0, min(len(LEITER) - 1, int(round(h))))] + (255,))
            elif any(0 <= x + a < S and 0 <= y + b < S and hitze[(y + b) * S + x + a] is not None for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                img.putpixel((x, y), RAND + (255,))
    # Glut-Funken fliegen voraus
    for k in range(10):
        a, f, ab = rnd.random() * math.tau, 0.95 + rnd.random() * 0.35, rnd.random()
        if t < 0.2 or t > 0.6 + ab * 0.35:
            continue
        x, y = round(S / 2 + math.cos(a) * (weit + 4) * f), round(S / 2 + math.sin(a) * (weit + 4) * f)
        if 0 <= x < S and 0 <= y < S and img.getpixel((x, y))[3] == 0:
            img.putpixel((x, y), LEITER[1 if t < 0.5 else 3] + (255,))
    return img


def add_explosion51(sheets):
    n = 9
    out = Image.new("RGBA", (S * n, S), (0, 0, 0, 0))
    for i in range(n):
        out.paste(_bild(i, n), (S * i, 0))
    sheets["explosion"] = (out, S, S, {"boom": {"frames": list(range(n)), "fps": 18}})


if __name__ == "__main__":
    d = {}
    add_explosion51(d)
    i = d["explosion"][0]
    b = Image.new("RGBA", i.size, (70, 40, 40, 255))
    b.alpha_composite(i)
    b.resize((i.width * 4, i.height * 4), 0).save("/tmp/claude-0/r51/ex.png")
