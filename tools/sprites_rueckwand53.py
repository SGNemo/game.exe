"""Runde 53 (Paket Mine): Schachbrett-Flecken aus allen Höhlen-Rückwänden.

`sprites_round2.biome_base` legt in jede Rückwand-Kachel (`biome_bg`) weiche
Flecken als 1-Pixel-Schachbrett aus Grundfarbe und Fleckfarbe. Im Spiel wirkt
das wie ein Raster. Hier werden genau diese zwei Farben gesucht und die Flecken
als Stein-Stellen neu gemalt: fleckig, mit ausgefranstem Rand, Licht oben links
und Schatten unten rechts, im Mittel so hell wie vorher. Alles, was darüber
gemalt ist (Wurzeln, Adern, Funken, Ketten), bleibt Pixel für Pixel gleich.

Aufruf: `python3 tools/sprites_rueckwand53.py --schreiben` erneuert nur
`biome_bg.png` (ein zweiter Lauf ändert nichts mehr). Läuft in
`make_sprites.py` nach `sprites_jade53`.
"""
import json
import os
import random
import sys
from collections import Counter

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
MIN_CHECKER = 100  # weniger = gewollte weiche Ränder (Kern-Glut), kein Fleck
ORTHO = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIAG = ((1, 1), (-1, 1), (1, -1), (-1, -1))


def _mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(4))


def _noise(size, cells, rng):
    """Kachelbares Wert-Rauschen 0..1, in alle Richtungen gleich (keine Streifen)."""
    g = [[rng.random() for _ in range(cells)] for _ in range(cells)]
    out = []
    for y in range(size):
        fy = y * cells / size
        y0, ty = int(fy), fy % 1
        ty = ty * ty * (3 - 2 * ty)
        row = []
        for x in range(size):
            fx = x * cells / size
            x0, tx = int(fx), fx % 1
            tx = tx * tx * (3 - 2 * tx)
            a, b = g[y0][x0], g[y0][(x0 + 1) % cells]
            c, d = g[(y0 + 1) % cells][x0], g[(y0 + 1) % cells][(x0 + 1) % cells]
            row.append((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty)
        out.append(row)
    return out


def _find(img):
    """(Fleck-Pixel, Grundfarbe, Fleckfarbe) oder None."""
    w, h = img.size
    p = img.load()

    def at(x, y):
        return p[x % w, y % h]

    base = Counter(p[x, y] for y in range(h) for x in range(w)).most_common(1)[0][0]
    hits = Counter()
    for y in range(h):
        for x in range(w):
            a = p[x, y]
            if a != base and all(at(x + dx, y + dy) == base for dx, dy in ORTHO) \
                    and sum(at(x + dx, y + dy) == a for dx, dy in DIAG) >= 2:
                hits[a] += 1
    if not hits:
        return None
    hi, n = hits.most_common(1)[0]
    if n < MIN_CHECKER:
        return None
    dots = {(x, y) for y in range(h) for x in range(w) if p[x, y] == hi
            and not any(at(x + dx, y + dy) == hi for dx, dy in ORTHO)
            and any(at(x + dx, y + dy) == hi for dx, dy in DIAG)}
    gaps = {(x, y) for y in range(h) for x in range(w) if p[x, y] == base
            and sum(((x + dx) % w, (y + dy) % h) in dots for dx, dy in ORTHO) >= 2}
    return dots | gaps, base, hi


def fix_checker(img, seed=1):
    """Malt die Schachbrett-Flecken eines kachelbaren Bilds als Stein-Stellen neu."""
    found = _find(img)
    if not found:
        return 0
    area, base, hi = found
    w, h = img.size
    p = img.load()
    rng = random.Random(seed)
    coarse, fine = _noise(w, 11, rng), _noise(w, 26, rng)

    def inside(x, y):
        return (x % w, y % h) in area

    # Rand ausfransen: Rand-Pixel fallen je nach Rauschen weg
    keep = {(x, y) for x, y in area
            if all(inside(x + dx, y + dy) for dx, dy in ORTHO) or fine[y][x] > .42}
    for x, y in area:
        if (x, y) not in keep:
            p[x, y] = base
            continue
        v = .65 * coarse[y][x] + .35 * fine[y][x]
        t = .34 if v < .42 else .5 if v < .58 else .68
        if ((x - 1) % w, y) not in keep or (x, (y - 1) % h) not in keep:
            t += .16
        elif ((x + 1) % w, y) not in keep or (x, (y + 1) % h) not in keep:
            t -= .14
        p[x, y] = _mix(base, hi, t)
    return len(area)


def add_rueckwand53(sheets):
    img, fw, fh, anims = sheets["biome_bg"]
    for f in sorted({f for a in anims.values() for f in a["frames"]}):
        box = (f * fw, 0, f * fw + fw, fh)
        tile = img.crop(box)
        if fix_checker(tile, seed=17 + f * 31):
            img.paste(tile, box)


def write_only():
    with open(os.path.join(ROOT, "sprites.json")) as fh:
        s = json.load(fh)["sprites"]["biome_bg"]
    path = os.path.join(ROOT, s["file"])
    img = Image.open(path).convert("RGBA")
    add_rueckwand53({"biome_bg": (img, s["frameW"], s["frameH"], s["animations"])})
    img.save(path)


if __name__ == "__main__":
    if "--schreiben" in sys.argv:
        write_only()
