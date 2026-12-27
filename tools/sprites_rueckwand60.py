"""Polish 25.12.: Silhouetten der Höhlen-Rückwand mit Volumen statt flacher Stäbe.

Vorher: Tropfstein, Glühwurm-See, Kristallgrotte, Eishöhle, Obsidian, Sternenriss und Magma hatten in `biome_mid`
einfarbige Spitzen, glatte Balken (Obsidian) und schwebende Schalen (Sternenriss). Jetzt:
- Tropfsteine mit Wachstums-Ringen, Licht links, Schatten rechts und Sockel (Glühwurm-Fäden bleiben),
- Kristall, Eis und Obsidian als Gruppen mit Facetten (Maler aus sprites_jade53), aus Geröll gewachsen,
- Sternenriss: dunkle Zacken mit leuchtendem Riss, alles hängt oder steht,
- Magma: Basalt-Zacken mit Glutader.
Fern = matt, ohne schwarzen Umriss. Läuft in make_sprites.py ganz am Ende (nach jade53).
Nur dieses Sheet neu schreiben: python3 tools/sprites_rueckwand60.py --schreiben
"""
import json
import os
import random
import sys

from PIL import Image

import sprites_jade53 as J

W, H, A = J.MW, J.MH, J.A
h = J.hexc


def leiter(*farben):
    return [h(c) for c in farben]


# dunkle Kante, Schatten, Körper, Licht, Kante links, Grat, Glanz
KRISTALL = leiter("#0a1c30", "#12405c", "#1a6480", "#2488a4", "#48b4c8", "#8adce0", "#e4f6dc")
EIS = leiter("#101c40", "#1e3a72", "#2c589c", "#4078c0", "#6ca4dc", "#a8d0f0", "#eef4e4")
GLAS = leiter("#0e0618", "#221040", "#341a5e", "#4a2880", "#7a4cb4", "#a880dc", "#f0dcf4")
RISS = leiter("#080614", "#16122e", "#221c46", "#322a62", "#544890", "#7a6cc0", "#ffe8b8")
STEIN_T = leiter("#1c1830", "#342e54", "#4a4272", "#62588e", "#8278b0", "#a89cd0", "#d8ccf0")
STEIN_S = leiter("#08222a", "#104048", "#185a62", "#22767c", "#3c9a9c", "#6cc4bc", "#c8f0d8")
BASALT = leiter("#140812", "#2a101e", "#3e182a", "#542236", "#743248", "#94465a", "#ffb060")
GEROELL = {
    "kristall": leiter("#121a30", "#1e2a48", "#2c3a5c", "#3e4e72"),
    "eis": leiter("#101a38", "#1c2c54", "#2a4070", "#3e5a8e"),
    "obsidian": leiter("#10081c", "#1e1232", "#2c1c46", "#3e2a5e"),
    "riss": leiter("#0a0818", "#16122a", "#221c3c", "#322a52"),
}


def gruppen(seed, pal, rock, gross=(26, 78), breit=(3, 4, 5), n=7):
    J.CRY, J.ROCK = pal, rock
    img = Image.new("RGBA", (W, H), J.CLEAR)
    px, rng = img.load(), random.Random(seed)
    fuesse = []
    for i in range(n):
        x, up = 14 + i * 36 + rng.randrange(-8, 9), i % 2 == 0
        by = H - 3 if up else 2
        teile = []
        for j in range(rng.randrange(2, 5)):
            hh = rng.randrange(*gross) if j == 0 else rng.randrange(10, 42)
            w = rng.choice(breit) if j == 0 else rng.choice((2, 2, 3))
            teile.append((hh, w, rng.choice((-.24, -.12, 0, .12, .24)) * (1 if j % 2 else -1), x + (j - 1) * rng.randrange(4, 8)))
        for hh, w, lean, xx in sorted(teile):
            kristall(px, xx, by, hh, w, lean, up, rng)
        J.rubble(px, x, by, 7, 4, rng, up)
        fuesse.append((max(teile), by, up))
    return img, px, rng, fuesse


def ader(px, x, y0, y1, rng, kern, saum):
    """Leuchtender Riss: heller Kern, matter Saum daneben. Bleibt auf dem Stein (malt nur, wo schon etwas ist)."""
    cx = x
    for y in range(y0, y1, 1 if y1 > y0 else -1):
        if rng.random() < .4:
            cx += rng.choice((-1, 1))
        cx = max(x - 2, min(x + 2, cx))
        for dx, c in ((-1, saum), (1, saum), (0, kern)):
            if 0 <= cx + dx < W and 0 <= y < H and px[cx + dx, y][3]:
                px[cx + dx, y] = c + (A,)


def zapfen(px, x, by, laenge, w, up, pal, rng):
    """Tropfstein: knorrige Wülste (links und rechts verschieden), Licht links, Schatten rechts, stumpfe Spitze."""
    al = ar = 0
    lauf, naechste, dreh = float(x), rng.randrange(4, 9), rng.choice((-.05, 0, .05))
    naht = False
    for k in range(laenge):
        y = by - k if up else by + k
        t = 1 - k / laenge
        naht = k == naechste
        if naht:
            naechste += rng.randrange(6, 15)
            al, ar = rng.choice((0, 1, 1)), rng.choice((0, 0, 1))
        lauf += dreh
        X = round(lauf)
        grund = w * t ** .8 + (3 * (1 - k / 5) if k < 5 else 0)
        x0, x1 = X - max(0, round(grund - .4) + (al if t > .25 else 0)), X + max(0, round(grund - .6) + (ar if t > .25 else 0))
        for xx in range(x0, x1 + 1):
            u = (xx - x0) / max(1, x1 - x0)
            c = 4 if u < .16 else 3 if u < .42 else 2 if u < .72 else 1
            if x0 == x1:
                c = 3
            elif xx == x1:
                c = 0
            elif naht and u > .25:
                c = max(0, c - 1)
            elif (xx * 7 + k * 13 + laenge) % 23 == 0:  # Körnung im Stein
                c = max(1, c - 1)
            J.put(px, xx, y, pal[c])
    return by - laenge if up else by + laenge


def kristall(px, bx, by, hh, w, lean, up, rng):
    """Kristall mit zwei Flächen und schräg geschliffener Spitze; kurze Kratzer statt Ringe ringsum."""
    spitze, pal = w + 3, J.CRY
    kratzer = {rng.randrange(4, max(5, hh - spitze)): rng.random() for _ in range(hh // 9)}
    for k in range(hh):
        y, cx = (by - k if up else by + k), bx + lean * k
        rest = hh - 1 - k
        l = w if rest >= spitze else round(w * rest / spitze)
        r = w if rest >= spitze - 2 else round(w * rest / max(1, spitze - 2))
        x0, x1, grat = round(cx - l), round(cx + r), round(cx - w * .2)
        for x in range(x0 - 1, x1 + 1):
            if x < x0:
                J.put(px, x, y, pal[0], 150)
                continue
            c = 0 if x == x1 and x1 > x0 else 4 if x == x0 else 5 if x == grat else 3 if x < grat else 2 if x < cx + w * .55 else 1
            if rest < spitze and c in (2, 3):
                c += 1  # die Schliff-Fläche oben fängt Licht
            if k in kratzer and grat < x < x1 - 1 and (x - grat) / (w * 2) < kratzer[k]:
                c = 3
            J.put(px, x, y, pal[c])
    J.put(px, round(bx + lean * (hh - 1)), by - hh + 1 if up else by + hh - 1, pal[6 if up else 5])


def tropfen(seed, pal, faeden=None, glut=False):
    img = Image.new("RGBA", (W, H), J.CLEAR)
    px, rng = img.load(), random.Random(seed)
    for up in (False, True):
        x = 6 + rng.randrange(8)
        while x < W - 8:
            by = H - 1 if up else 0
            for j in range(rng.choice((1, 2, 3))):  # kleine Gruppen: ein großer, daneben kleinere
                l = (rng.randrange(28, 66) if up else rng.randrange(34, 84)) if j == 0 else rng.randrange(12, 30)
                w = rng.randrange(4, 7) if j == 0 else rng.randrange(2, 4)
                xx = x + (0 if j == 0 else (-1) ** j * rng.randrange(7, 11))
                ende = zapfen(px, xx, by, l, w, up, pal, rng)
                if glut and j == 0:
                    ader(px, xx, by, by + (-l + 8 if up else l - 8), rng, h("#f08a3c"), h("#8a2c24"))
                elif faeden and not up and rng.random() < .6:
                    for k in range(3, rng.randrange(12, 34)):  # Glühwurm-Faden mit Tropfen
                        if k % 4 == 0:
                            J.put(px, xx, ende + k, faeden[1] if k % 8 == 0 else faeden[0], 190)
            x += rng.randrange(34, 58)
    return img


def riss60():
    img, px, rng, fuesse = gruppen(6050, RISS, GEROELL["riss"], (34, 84), (4, 5, 6))
    for (l, w, lean, x), by, up in fuesse:  # ein Riss voll Sternenlicht läuft dem größten Zacken nach
        cx = float(x)
        for k in range(4, l - 5):
            cx += lean + (rng.choice((-1, 1)) if rng.random() < .22 else 0)
            mitte = x + lean * k
            cx = max(mitte - w + 2, min(mitte + w - 2, cx))
            y = by - k if up else by + k
            X = round(cx)
            if rng.random() < .86 and 1 <= X < W - 1 and 0 <= y < H:
                px[X, y] = (h("#ffe2a8") if k % 11 == 5 else h("#a89aff")) + (A,)
                if px[X + 1, y][3]:
                    px[X + 1, y] = h("#4a3e9a") + (A,)
    return img


BILDER = {
    "tropf": lambda: tropfen(6010, STEIN_T),
    "see": lambda: tropfen(6020, STEIN_S, (h("#2e8a84"), h("#b8f4d8"))),
    "kristall": lambda: gruppen(6030, KRISTALL, GEROELL["kristall"])[0],
    "eis": lambda: gruppen(6040, EIS, GEROELL["eis"], (24, 70), (3, 4, 4))[0],
    "obsidian": lambda: gruppen(6060, GLAS, GEROELL["obsidian"], (40, 88), (4, 5, 6))[0],
    "riss": riss60,
    "magma": lambda: tropfen(6070, BASALT, glut=True),
}


def add_rueckwand60(sheets):
    alt = J.CRY, J.ROCK
    img, fw, fh, anims = sheets["biome_mid"]
    for name, maler in BILDER.items():
        img.paste(maler(), (anims[f"mid_{name}"]["frames"][0] * fw, 0))
    J.CRY, J.ROCK = alt


if __name__ == "__main__" and "--schreiben" in sys.argv:
    s = json.load(open(os.path.join(J.ROOT, "sprites.json")))["sprites"]["biome_mid"]
    pfad = os.path.join(J.ROOT, s["file"])
    sh = {"biome_mid": (Image.open(pfad).convert("RGBA"), s["frameW"], s["frameH"], s["animations"])}
    add_rueckwand60(sh)
    sh["biome_mid"][0].save(pfad)
