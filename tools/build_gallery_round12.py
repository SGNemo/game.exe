"""Baut preview/runde12/: Galerie Grafik Runde 12 (Wunder, Expeditions-Ziele, Gestein und Erze).

Aufruf: python3 tools/build_gallery_round12.py [alter-assets-ordner]  (für Vorher/Nachher beim Gestein)
"""
import json, os, random, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "preview", "runde12")
os.makedirs(OUT, exist_ok=True)


def load(adir):
    S = json.load(open(os.path.join(adir, "sprites.json")))["sprites"]
    cache = {}

    def frame(sheet, anim, i):
        d = S[sheet]
        if sheet not in cache:
            cache[sheet] = Image.open(os.path.join(adir, d["file"])).convert("RGBA")
        img = cache[sheet]
        fi = d["animations"][anim]["frames"][i % len(d["animations"][anim]["frames"])]
        cols = img.width // d["frameW"]
        x, y = (fi % cols) * d["frameW"], (fi // cols) * d["frameH"]
        return img.crop((x, y, x + d["frameW"], y + d["frameH"]))
    return S, frame


def seam(im):
    a = np.array(im)
    inner = a[2:14, 2:14].reshape(-1, 4)
    vals, cnt = np.unique(inner, axis=0, return_counts=True)
    base = vals[cnt.argmax()]
    m = lambda v: 2 if v == 0 else 13 if v == 15 else 12 if v == 14 else v
    out = a.copy()
    for y in range(16):
        for x in range(16):
            if m(x) != x or m(y) != y:
                out[y, x] = base
    return Image.fromarray(out)


ZONES = [("dirt", ["coal", "bernstein", "copper"]), ("loam", ["copper", "jade", "coal"]), ("stone", ["iron", "saphir", "crystal"]),
         ("hardstone", ["gold", "rubin", "emerald"]), ("obsidian", ["stardust", "leerkristall", "crystal"]),
         ("magma", ["sonnenstein", "gold", "stardust"]), ("deep_stern", ["stardust", "gold", "saphir"]), ("deep_herz", ["rubin", "emerald", "leerkristall"])]
ZONE_ORE = {"bernstein", "jade", "saphir", "rubin", "leerkristall", "sonnenstein"}


def field(adir, host, ores, seed, W=14, H=6):
    S, frame = load(adir)
    rng = random.Random(seed)
    img = Image.new("RGBA", (W * 16, H * 16))
    n = len(S["block"]["animations"][host]["frames"]) if host in S["block"]["animations"] else 0
    for y in range(H):
        for x in range(W):
            r = rng.random()
            vein = abs(x - 3 - y * 1.6) < 1.6 or (8 <= x <= 11 and 2 <= y <= 4 and r < .6)
            if vein:
                o = ores[0] if x < 7 else ores[1 + (x + y) % 2]
                d = ["_poor", "", "_rich"][rng.randrange(3)]
                a = o + d
                if "ore_rock" in S and a + "@" + host in S["ore_rock"]["animations"]:
                    im, sm = frame("ore_rock", a + "@" + host, rng.randrange(9)), True
                elif o in ZONE_ORE:
                    im, sm = frame("zone_ore", a, rng.randrange(9)), True
                else:
                    im, sm = frame("block", a, rng.randrange(9)), True
            else:
                im, sm = frame("block", host, rng.randrange(max(1, n))), True
            if rng.random() < .5:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            img.paste(seam(im) if sm else im, (x * 16, y * 16))
    return img


def main():
    new = os.path.join(ROOT, "assets")
    old = sys.argv[1] if len(sys.argv) > 1 else None
    S, frame = load(new)
    wonders = []
    for a in S["wonder"]["animations"]:
        if a.endswith("_gold"):
            continue
        wid = a[len("wonder_"):]
        for suf in ("", "_gold"):
            fr = S["wonder"]["animations"][a + suf]["frames"]
            strip = Image.new("RGBA", (160 * len(fr), 96))
            for i in range(len(fr)):
                strip.paste(frame("wonder", a + suf, i), (i * 160, 0))
            strip.save(os.path.join(OUT, f"w_{wid}{suf}.png"))
        wonders.append([wid, len(fr)])
    # Ziele
    g = Image.new("RGBA", (8 * 20, 20))
    for k, n in enumerate(("goal_grotte", "goal_bohrturm")):
        for v in range(4):
            g.paste(frame("expedition2", n, v), ((k * 4 + v) * 20 + 2, 2))
    g.resize((g.width * 6, g.height * 6), Image.NEAREST).save(os.path.join(OUT, "ziele.png"))
    # Gestein vorher/nachher
    rows = []
    for i, (host, ores) in enumerate(ZONES):
        b = field(new, host, ores, i)
        a = field(old, host, ores, i) if old else None
        rows.append((a, b))
    for k, nm in ((0, "fels_vorher.png"), (1, "fels_nachher.png")):
        if rows[0][k] is None:
            continue
        im = Image.new("RGBA", (14 * 16, len(rows) * (6 * 16 + 4)), (14, 9, 22, 255))
        for i, r in enumerate(rows):
            im.paste(r[k], (0, i * (6 * 16 + 4)))
        im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(os.path.join(OUT, nm))
    # Erz-Tabelle: jedes Erz in 3 Dichten auf seinem Gestein
    import sprites_fels as F  # noqa
    ores = F.VEIN + F.ZONE
    t = Image.new("RGBA", (len(ores) * 18, 3 * 18), (14, 9, 22, 255))
    for i, o in enumerate(ores):
        for j, d in enumerate(F.DENS):
            t.paste(frame("ore_rock", o + d + "@" + F.HOME[o], 0), (i * 18 + 1, j * 18 + 1))
    t.resize((t.width * 4, t.height * 4), Image.NEAREST).save(os.path.join(OUT, "erze.png"))
    json.dump(wonders, open(os.path.join(OUT, "wonders.json"), "w"))
    print("ok", wonders)


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(__file__))
    main()
