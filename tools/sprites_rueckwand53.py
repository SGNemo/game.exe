"""Runde 53 (Paket Mine): Schachbrett-Flecken aus allen Höhlen-Rückwänden.

`sprites_round2.biome_base` legt in jede Rückwand-Kachel (`biome_bg`) weiche
Flecken als 1-Pixel-Schachbrett. Im Spiel wirkt das wie ein Raster. Hier wird
das Schachbrett in jedem Bild gesucht und durch die Mitte beider Farben mit
dunklen und hellen Klumpen ersetzt: gleiche Farben, gleiche Fläche, kein Detail
weg, nur ohne Raster. Alles andere (Wurzeln, Adern, Steine) bleibt unberührt.

Aufruf: `python3 tools/sprites_rueckwand53.py --schreiben` erneuert nur
`biome_bg.png`. Läuft in `make_sprites.py` nach `sprites_jade53`.
"""
import json
import math
import os
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")


def _noise(fw, fh, seed):
    """Weiches, kachelbares Rauschen 0..1 (Summe von Sinus-Wellen, ganze Perioden)."""
    waves = []
    s = seed
    for k in range(5):
        s = (s * 1103515245 + 12345) & 0x7FFFFFFF
        fx = 1 + s % 5
        s = (s * 1103515245 + 12345) & 0x7FFFFFFF
        fy = 1 + s % 5
        s = (s * 1103515245 + 12345) & 0x7FFFFFFF
        ph = (s % 6283) / 1000
        waves.append((fx + k, fy + (k * 2) % 5, ph, 1 / (1 + k * .5)))
    tot = sum(w[3] for w in waves)
    out = []
    for y in range(fh):
        row = []
        for x in range(fw):
            v = sum(a * math.sin(6.2832 * (fx * x / fw + fy * y / fh) + ph) for fx, fy, ph, a in waves)
            row.append(.5 + .5 * v / tot)
        out.append(row)
    return out


def _mix(a, b, t=.5):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(4))


def fix_checker(img, seed=1):
    """Ersetzt Schachbrett-Stellen in einem kachelbaren Bild durch Klumpen."""
    fw, fh = img.size
    p = img.load()
    mask = set()
    for y in range(fh):
        for x in range(fw):
            a = p[x, y]
            l, r = p[(x - 1) % fw, y], p[(x + 1) % fw, y]
            u, d = p[x, (y - 1) % fh], p[x, (y + 1) % fh]
            if a[3] and l == r == u == d and l != a and p[(x + 1) % fw, (y + 1) % fh] == a:
                mask.add((x, y))
                for q in ((x - 1) % fw, y), ((x + 1) % fw, y), (x, (y - 1) % fh), (x, (y + 1) % fh):
                    mask.add(q)
    if not mask:
        return 0
    n = _noise(fw, fh, seed)
    # Partner-Farbe je Stelle: die vier Nachbarn der Fleck-Mitte
    pair = {}
    for (x, y) in mask:
        a = p[x, y]
        b = p[(x + 1) % fw, y]
        if b == a:
            b = p[x, (y + 1) % fh]
        pair[(x, y)] = (a, b)
    new = {}
    for (x, y), (a, b) in pair.items():
        # dunklere Farbe = Grund, hellere = Fleck
        lo, hi = (a, b) if sum(a[:3]) <= sum(b[:3]) else (b, a)
        # meist die Mitte beider Farben (so hell wie das Schachbrett wirkte),
        # dazu dunkle und helle Klumpen, damit die Fläche Struktur behält
        v = n[y][x]
        new[(x, y)] = lo if v < .36 else _mix(lo, hi) if v < .66 else hi
    for q, c in new.items():
        p[q] = c
    return len(mask)


def add_rueckwand53(sheets, skip=("bg_jade_",)):
    img, fw, fh, anims = sheets["biome_bg"]
    done = set()
    for name, a in anims.items():
        if any(name.startswith(s) for s in skip):
            continue
        for f in a["frames"]:
            if f in done:
                continue
            done.add(f)
            ox = f * fw
            tile = img.crop((ox, 0, ox + fw, fh))
            if fix_checker(tile, seed=17 + f * 31):
                img.paste(tile, (ox, 0))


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
