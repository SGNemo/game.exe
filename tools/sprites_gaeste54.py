"""Runde 54: das Eigene von Lauf 6, 7 und 8 (Schatzkreuz, Knackkugel, Echo-Krümel).

`gast54` (32x32): Kreuz am Block (Block = 8..23), Fundkiste (steht auf der untersten Zeile), Knackkugel in der Bildmitte.
`gast_icon` (26x26): Bilder für das Kernbruch-Fenster. Vorschau: python3 tools/sprites_gaeste54.py <bild.png>, `--schreiben` erneuert nur diese zwei Sheets.
"""
import json
import math
import os
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp, streifen
from sprites_ortding51 import GOLD, STEIN, truhe

ROT = ramp("#3a1018", "#7a2228", "#b8382e", "#e06040", "#f8a070")
SCHALE = ramp("#1e1626", "#33283e", "#4c3f58", "#6a5a72", "#8c7a90", "#b2a0b0", "#d8c8cc")
PAPIER = ramp("#4a3024", "#7a5638", "#a88052", "#cfa872", "#e8cc98", "#fae8bc")
GEIST = ramp("#2c2450", "#4a3f80", "#6f62b0", "#978cd6", "#c2b8f0", "#e6dcfa")


def kreuz(n):
    """mit roter Kreide auf den Stein gemalt, ungleich dicke Striche"""
    b = Bild(32, 32)
    for i in range(11):
        for x, y, s in ((10 + i, 10 + i + (1 if i in (3, 4) and n else 0), 1), (21 - i, 10 + i, 2)):
            for d in range(3 if 2 < i < 9 else 2):
                b.px(x + d - 1, y, ROT[3 if d == 0 else 2 if hsh(i, d, s + n) > .25 else 1])
    b.px(10, 9, ROT[4]); b.px(12, 11, ROT[4]); b.px(20, 10, ROT[4]); b.px(13, 18, ROT[4])
    b.umriss(OUT)
    return b.im


def kiste(auf):
    """Fundkiste: wie die Runen-Truhe, aber mit rotem Kreuz auf dem Deckel"""
    b = Bild(32, 32)
    b.drauf(truhe(auf), 0, 0)
    for i in range(0 if auf else 6):
        b.px(13 + i, 15 + i, ROT[3]); b.px(14 + i, 15 + i, ROT[2])
        b.px(18 - i, 15 + i, ROT[3]); b.px(19 - i, 15 + i, ROT[2])
    return b.im


RISSE = [
    [(0, -7), (1, -6), (0, -5), (1, -4), (0, -3), (-1, -2)],
    [(6, 2), (5, 2), (4, 1), (3, 2), (2, 1), (1, 0), (0, -1), (-1, -2)],
    [(-6, 4), (-5, 3), (-4, 4), (-3, 2), (-2, 2), (-2, 1), (-1, 0), (-1, -1)],
]


def kugel(b, cx, cy, n, r=7.5):
    """Steinschale mit n Rissen (0..2), aus denen es golden glimmt; 3 = offen, der Goldkern"""
    if n >= 3:
        b.blob(cx, cy, r - 1.5, r - 1.5, GOLD)
        for a in range(5):  # Kristall-Facetten
            w = a * math.tau / 5 - .6
            for q in range(1, 5):
                b.px(round(cx - .5 + math.cos(w) * q), round(cy - .5 + math.sin(w) * q), GOLD[2 if q > 2 else 6])
        for w in (.3, 1.7, 2.6):  # letzte Schalenstücke hängen noch dran
            for d in (-.22, 0, .22):
                for q in (5, 6):
                    b.px(round(cx - .5 + math.cos(w + d) * q), round(cy - .5 + math.sin(w + d) * q), SCHALE[3 if q == 6 else 1])
    else:
        b.blob(cx, cy, r, r, SCHALE, spec=False)
        for y in range(b.h):
            for x in range(b.w):
                if b.has(x, y):
                    h = hsh(x // 2, y // 2, 4)
                    if h > .84: b.px(x, y, SCHALE[2])
                    elif h < .10: b.px(x, y, SCHALE[5])
        for k in range(n + 1):
            for x, y in RISSE[k]:
                on = k < n
                b.px(int(cx) + x, int(cy) + y, GOLD[5 if on else 0])
                if on and b.has(int(cx) + x + 1, int(cy) + y): b.px(int(cx) + x + 1, int(cy) + y, GOLD[3])
    b.umriss(OUT)


def knack(n):
    b = Bild(32, 32)
    kugel(b, 16, 16, n)
    return b.im


def i_kreuz():
    b = Bild(26, 26)
    for y in range(4, 22):
        for x in range(3, 23):
            if (x, y) in ((3, 4), (22, 4), (3, 9), (22, 13), (22, 14), (3, 16), (22, 21), (3, 21)): continue
            k = (x - 3) // 7
            b.px(x, y, PAPIER[max(1, (4 if k != 1 else 3) - (1 if hsh(x, y, 4) > .9 else 0) - (1 if (x - 3) % 7 == 0 and x > 3 else 0) - (1 if y > 19 else 0))])
    for x, y in ((6, 18), (7, 17), (9, 17), (10, 16), (11, 14), (10, 12)): b.px(x, y, PAPIER[0])
    for i in range(7):
        b.rect(12 + i, 6 + i, 13 + i, 6 + i, ROT[2]); b.rect(18 - i, 6 + i, 19 - i, 6 + i, ROT[3 if i < 4 else 1])
    b.umriss(OUT)
    return b.im


def i_knack():
    b = Bild(26, 26)
    kugel(b, 13, 13, 2, 9.5)
    return b.im


def i_echo():
    """Zwei Krümel-Umrisse hintereinander, hinten verblasst"""
    b = Bild(26, 26)
    for cx, cy, r, ram in ((18, 9, 5, GEIST[:4]), (10.5, 15, 7.2, GEIST)):
        f = Bild(26, 26)
        f.blob(cx, cy, r, r - .3, ram, e=2.4, spec=False)
        y = int(cy + r) - 1
        f.rect(int(cx) - 4, y, int(cx) - 2, y + 1, ram[1]); f.rect(int(cx) + 1, y, int(cx) + 3, y + 1, ram[1])
        f.umriss(OUT); b.drauf(f, 0, 0)
    for x in (8, 13): b.rect(x, 13, x, 15, GEIST[0]); b.px(x, 13, GEIST[5])
    for x, y in ((9, 17), (10, 18), (11, 18), (12, 17)): b.px(x, y, GEIST[0])
    b.rect(16, 7, 16, 8, GEIST[0]); b.rect(20, 7, 20, 8, GEIST[0])
    return b.im


def add_gaeste54(sheets):
    fr, an = [], {}
    def add(name, bilder):
        an[name] = {"frames": list(range(len(fr), len(fr) + len(bilder))), "fps": 0}; fr.extend(bilder)
    add("kreuz", [kreuz(0), kreuz(1)]); add("kiste", [kiste(False), kiste(True)]); add("knack", [knack(i) for i in range(4)])
    sheets["gast54"] = (streifen(fr), 32, 32, an)
    ic = {"kreuz": i_kreuz(), "knack": i_knack(), "echo": i_echo()}
    sheets["gast_icon"] = (streifen(list(ic.values())), 26, 26, {k: {"frames": [i], "fps": 0} for i, k in enumerate(ic)})


if __name__ == "__main__":
    sh = {}
    add_gaeste54(sh)
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    if "--schreiben" in sys.argv:
        path = os.path.join(root, "sprites.json")
        man = json.load(open(path))
        for name, (img, fw, fh, anims) in sh.items():
            img.save(os.path.join(root, "sprites", f"{name}.png"))
            man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh, "frames": img.width // fw, "animations": anims}
        with open(path, "w") as f:
            json.dump(man, f, indent=2); f.write("\n")
    else:
        c = Image.new("RGBA", (256, 60), (74, 60, 88, 255)); y = 0
        for img, *_ in sh.values(): c.alpha_composite(img, (0, y)); y += 33
        c.resize((256 * 6, 360), 0).save(sys.argv[1])
