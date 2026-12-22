"""Runde 49: Klangsteine (Sheet klangstein, 16x24, Boden unten) und Bild für den Knopf (klang_icon, 26x26).

Ein kleiner stehender Stein aus dunklem Fels, oben eine Kristallspitze in der Farbe des Steins, davor eine Rune.
`idle0..3` ruhig, `ring0..3` klingt: das Licht wandert von der Rune in die Spitze, daneben lösen sich Pixel-Bögen.

Vorschau: python3 tools/sprites_mitte49.py <bild.png>
"""
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp

STEIN = ramp("#1a1630", "#2a2544", "#3f3860", "#59517c", "#7a7298", "#a29abd")
MOOS = ramp("#1f4430", "#32663f", "#5a9a52")
KRIST = [
    ramp("#4a1f1c", "#8a3c22", "#c9702c", "#f0a044", "#ffcf7a", "#fff0c4"),
    ramp("#10333c", "#1c5c60", "#2f9088", "#5ed3c0", "#a2f0dc", "#e4fff4"),
    ramp("#3e1836", "#72305c", "#ac4c84", "#e07fae", "#f7b4d0", "#ffe6f0"),
    ramp("#241c50", "#443890", "#6c5cc8", "#a08ff2", "#cabfff", "#f0ebff"),
]
# Kristallspitze (Zeilen von oben): d dunkel, m mittel, h hell, w Glanz, s Schatten
SPITZE = [
    ["...h...", "..hm...", "..hms..", ".whmsd.", ".hhmsd.", ".hhmsd.", ".hmmsd."],
    ["..h....", "..hm.h.", ".whm.hs", ".hhmshs", ".hhmshd", ".hmmsmd", ".hmmsmd"],
    [".......", "..hhm..", ".whmms.", ".hhmms.", ".hhmsd.", ".hmmsd.", ".hmmsd."],
    ["...h...", "..whs..", "..hms..", ".hhmsd.", ".whmsd.", ".hhmsd.", ".hmmsd."],
]
RUNE = [
    ["#.#", "#.#", ".#.", ".#."],
    ["##.", ".#.", ".##", ".#."],
    [".#.", "#.#", "#.#", ".#."],
    ["#..", "###", "..#", "..#"],
]


def stein(id_, licht=0.0, boegen=-1):
    """licht 0 ruhig .. 1 klingt; boegen = Abstand der Klang-Bögen (-1 keine)"""
    b = Bild(16, 24)
    k = KRIST[id_]
    # Sockel aus zwei Brocken, dann der Stein, nach oben schmaler
    b.blob(4.5, 21.5, 3.2, 2.2, STEIN, e=2.6, spec=False)
    b.blob(11.5, 21.6, 3.0, 2.0, STEIN, e=2.6, spec=False)
    for y in range(9, 23):
        t = (y - 9) / 13
        x0 = 5 - (1 if t > .3 else 0) - (1 if t > .85 else 0)
        x1 = 10 + (1 if t > .45 else 0) + (1 if t > .9 else 0)
        for x in range(x0, x1 + 1):
            u = (x - x0) / (x1 - x0)
            i = 4 if u < .2 else 3 if u < .55 else 2 if u < .85 else 1
            if y == 9: i = 4 if u < .7 else 3
            if hsh(x, y, 40 + id_) > .84: i -= 1
            if hsh(x, y, 60 + id_) > .9: i += 1
            b.px(x, y, STEIN[max(0, min(5, i))])
    # Riss und Moos am Fuß
    for x, y in ((10, 15), (10, 16), (9, 17), (10, 18)):
        b.px(x, y, STEIN[0])
    for x, y, c in ((3, 20, 1), (4, 20, 2), (4, 21, 1), (5, 21, 0), (11, 20, 1), (12, 21, 1), (12, 20, 2)):
        b.px(x, y, MOOS[c])
    # Rune: leuchtet beim Klingen
    r = k[3] if licht < .4 else k[4] if licht < .8 else k[5]
    for j, z in enumerate(RUNE[id_]):
        for i, ch in enumerate(z):
            if ch == "#":
                b.px(6 + i, 13 + j, r)
                if not licht and b.has(7 + i, 14 + j) and (i + 1 > 2 or RUNE[id_][min(3, j + 1)][min(2, i + 1)] != "#"):
                    pass
    # Kristall
    up = 1 if licht > .6 else 0
    pal = {"d": k[0], "s": k[1 + up], "m": k[2 + up], "h": k[3 + up], "w": k[5]}
    b.rows(4, 3, SPITZE[id_], pal)
    b.umriss()
    if boegen >= 0:
        # Klang-Bögen links und rechts der Spitze (offen, zwei Pixel breit gestuft)
        d = boegen
        for sx in (-1, 1):
            cx = 7 + sx * (4 + d) + (1 if sx > 0 else 0)
            for dy, dx in ((-2, -1), (-1, 0), (0, 0), (1, 0), (2, -1)):
                x, y = cx + sx * dx, 6 + dy
                if not b.has(x, y): b.px(x, y, k[4 if d < 2 else 3])
    return b.im


def icon():
    """Knopf: Kern mit Herzschlag-Bögen, davor ein Klangstein"""
    b = Bild(26, 26)
    GLUT = ramp("#2a1018", "#5c1f22", "#9a3a28", "#d9703a", "#ffab58", "#ffe0a0")
    b.blob(13, 13, 11.4, 11.4, STEIN, e=2.2, spec=False)
    for y in range(26):
        for x in range(26):
            if b.has(x, y) and hsh(x // 2, y // 2, 7) > .8: b.px(x, y, STEIN[1])
    b.blob(13, 13, 7.6, 7.6, GLUT)
    for x, y in ((5, 6), (6, 7), (7, 8), (20, 5), (19, 6), (4, 17), (5, 17), (6, 16), (21, 19), (20, 18), (19, 18), (13, 23), (13, 22)):
        b.px(x, y, GLUT[3]); b.px(x + 1, y, GLUT[1])
    b.umriss()
    s = stein(1, 1)
    b.drauf(s, 9, 2)
    return b.im


def streifen(bilder):
    w, h = bilder[0].size
    im = Image.new("RGBA", (w * len(bilder), h), (0, 0, 0, 0))
    for i, q in enumerate(bilder): im.paste(q, (i * w, 0))
    return im


def add_mitte49(sheets):
    bilder, anims = [], {}
    for i in range(4):
        anims[f"idle{i}"] = {"frames": [len(bilder)], "fps": 0}
        bilder.append(stein(i))
        n = len(bilder)
        bilder += [stein(i, .5, 0), stein(i, 1, 1), stein(i, 1, 2), stein(i, .5, 3)]
        anims[f"ring{i}"] = {"frames": list(range(n, n + 4)), "fps": 8}
    sheets["klangstein"] = (streifen(bilder), 16, 24, anims)
    sheets["klang_icon"] = (icon(), 26, 26, {"idle": {"frames": [0], "fps": 0}})


if __name__ == "__main__":
    s = {}
    add_mitte49(s)
    im = Image.new("RGBA", (1300, 420), (44, 34, 58, 255))
    y = 10
    for n, (q, w, h, _) in s.items():
        f = 4 if q.width > 200 else 7
        g = q.resize((q.width * f, q.height * f), Image.NEAREST)
        im.alpha_composite(g, (10, y)); y += g.height + 14
    im.save(sys.argv[1])
