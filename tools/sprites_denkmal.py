"""Denkmäler (Runde 14 "Feinschliff", Thread "Endgame-Ziele nach dem Tiefen Kern").

Sheet `denkmal` (16x32, Boden unten, je 1 Bild, ruhig – Leuchten macht das Spiel sanft dazu):
- <id>_<0..5>: Denkmal auf Steinsockel in Bronze, Silber, Gold, Platin, Diamant, Sternen.
- <id>_ghost: leerer Sockel mit blassem Umriss (noch nicht erreicht).
ids: tiefe (Obelisk), kern (Kern-Kugel), glocke (Glockenstuhl), bloecke (gekreuzte Hacken),
     packs (Pack), monster (Hörner-Trophäe), blitz (Sanduhr), sammler (Krone auf Kissen).

Die Formen sind Masken ('#' = Material, 'a' = Akzentfarbe des Denkmals, 'b' = zweiter Akzent).
Schattierung automatisch: Umriss außen, Licht oben/links, Schatten rechts – so passen alle Stufen zusammen.
Wird von make_sprites.main() aufgerufen: add_denkmal(sheets).
"""
from sprites_round1 import blank
from sprites_round7 import hexc, sheet

FW, FH = 16, 32

# Material: Umriss, dunkel, mittel, hell, Glanz
MATS = [
    ["#3a2010", "#8a4a20", "#c07838", "#e0a060", "#ffd8a0"],  # Bronze
    ["#2a3040", "#7a8494", "#b0bac8", "#dce4ee", "#ffffff"],  # Silber
    ["#4a2c08", "#b07818", "#f0b830", "#ffe680", "#fffbe0"],  # Gold
    ["#123438", "#3aa0a0", "#6ae0d0", "#b8fff4", "#ffffff"],  # Platin
    ["#261848", "#6a4ab8", "#a890ff", "#d8ccff", "#ffffff"],  # Diamant
    ["#0c0a20", "#24246a", "#3c3cae", "#7a7ae8", "#ffffff"],  # Sternen
]
MATS = [[hexc(c) for c in m] for m in MATS]

SHAPES = {
    "tiefe": ("#8fd3ff", "#4a7ab0", [
        ".....##.....",
        "....####....",
        "....####....",
        "....#aa#....",
        "....####....",
        "...######...",
        "...##aa##...",
        "...######...",
        "...##aa##...",
        "...######...",
        "...#aaaa#...",
        "...######...",
        "....#aa#....",
        "..########..",
        "..########..",
        ".##########.",
    ]),
    "kern": ("#ff6ad5", "#ffd0f0", [
        "....####....",
        "..########..",
        ".##########.",
        ".###ba#####.",
        "##aaaa######",
        "##aaaa######",
        ".###aa#####.",
        ".##########.",
        "..########..",
        "....####....",
        ".....##.....",
        ".....##.....",
        "....####....",
        "...######...",
        "..########..",
    ]),
    "glocke": ("#ffd25a", "#6a4a2a", [
        "############",
        "############",
        ".#...##...#.",
        ".#..####..#.",
        ".#.######.#.",
        ".#.######.#.",
        ".#.######.#.",
        ".#########.#",
        ".#...aa...#.",
        ".#........#.",
        ".#........#.",
        "############",
        "############",
    ]),
    "bloecke": ("#5ae0ff", "#9a6a3a", [
        "aa........aa",
        "a##......##a",
        "..##....##..",
        "...b#..#b...",
        "....bbbb....",
        "....bbbb....",
        "...bb..bb...",
        "..bb....bb..",
        "############",
        "#aa#########",
        "############",
        "#######aa###",
        "###aa#######",
        "############",
    ]),
    "packs": ("#c77dff", "#ffe08a", [
        ".#.#.#.#.#.#",
        "############",
        "############",
        "############",
        "#####bb#####",
        "####bbbb####",
        "##bbbbbbbb##",
        "####bbbb####",
        "###bb##bb###",
        "############",
        "#aaaaaaaaaa#",
        "############",
        "############",
        ".#.#.#.#.#.#",
    ]),
    "monster": ("#ff7a7a", "#f0e6d0", [
        "b..........b",
        "bb........bb",
        ".bb......bb.",
        ".bbb....bbb.",
        "..########..",
        ".##########.",
        ".##aa##aa##.",
        ".##aa##aa##.",
        ".##########.",
        "..###bb###..",
        "..##b##b##..",
        "...######...",
        "....####....",
        ".....##.....",
    ]),
    "blitz": ("#ffe08a", "#5a3a2a", [
        "############",
        ".##########.",
        "..#aaaaaa#..",
        "...#aaaa#...",
        "....#aa#....",
        ".....##.....",
        ".....a#.....",
        "....#a.#....",
        "...#..a.#...",
        "..#..aaa.#..",
        ".#aaaaaaaa#.",
        ".##########.",
        "############",
    ]),
    "sammler": ("#ff5a6a", "#c8304a", [
        "#....##....#",
        "##..####..##",
        "##..####..##",
        "###.####.###",
        "############",
        "#a##a##a##a#",
        "############",
        "############",
        ".bbbbbbbbbb.",
        "bbbbbbbbbbbb",
        ".bbbbbbbbbb.",
    ]),
}

STONE = [hexc(c) for c in ("#1e1828", "#3e3450", "#5c5070", "#7e7294", "#a296b4")]
SPARK = hexc("#ffffff")
GHOST = hexc("#a296b4")


def plinth(img, plaque):
    """Steinsockel (14 breit, 7 hoch) unten, mit Täfelchen in der Stufenfarbe."""
    o, d, m, l, h = STONE
    x0, y0 = 1, FH - 7
    for y in range(y0, FH):
        for x in range(x0, x0 + 14):
            top = y < y0 + 2
            if top:
                c = o if (y == y0 or x in (x0, x0 + 13)) else (h if y == y0 + 1 and x < x0 + 6 else l)
            else:
                xx0, xx1 = x0 + 1, x0 + 12
                if x < xx0 or x > xx1:
                    continue
                c = o if (y == FH - 1 or x in (xx0, xx1)) else (l if x == xx0 + 1 else d if x == xx1 - 1 else m)
            img.putpixel((x, y), c)
    if plaque:
        for x in range(x0 + 4, x0 + 10):
            img.putpixel((x, y0 + 3), plaque[3])
            img.putpixel((x, y0 + 4), plaque[1])
        img.putpixel((x0 + 4, y0 + 3), plaque[4])


def statue(img, rows, mat, acc, acc2, ghost=False):
    """Maske unten mittig über den Sockel setzen und automatisch schattieren."""
    h, w = len(rows), max(len(r) for r in rows)
    ox, oy = (FW - w) // 2, FH - 7 - h
    cell = lambda x, y: rows[y][x] if 0 <= y < h and 0 <= x < len(rows[y]) else "."
    inside = lambda x, y: cell(x, y) != "."
    o, dk, md, lt, hi = mat
    for y in range(-1, h + 1):
        for x in range(-1, w + 1):
            X, Y = ox + x, oy + y
            if not (0 <= X < FW and 0 <= Y < FH):
                continue
            ch = cell(x, y)
            if ch == ".":
                # Umriss außen
                if any(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) and Y < FH - 7:
                    img.putpixel((X, Y), GHOST if ghost else o)
                continue
            if ghost:
                continue  # leerer Sockel: nur Umriss
            if ch == "a":
                c = acc
            elif ch == "b":
                c = acc2
            else:
                left, right, up = not inside(x - 1, y), not inside(x + 1, y), not inside(x, y - 1)
                if up and not right:
                    c = hi
                elif left or not inside(x - 2, y) and not right:
                    c = lt
                elif right or not inside(x + 2, y):
                    c = dk
                else:
                    c = md
            img.putpixel((X, Y), c)


def frame(sid, tier):
    acc, acc2, rows = SHAPES[sid]
    img = blank(FW, FH)
    ghost = tier < 0
    mat = MATS[max(0, tier)]
    plinth(img, None if ghost else mat)
    statue(img, rows, mat, hexc(acc), hexc(acc2), ghost)
    if tier == 5:
        # Sternen: feste kleine Lichtpunkte im Material (ruhig, kein Funkeln)
        for (x, y) in ((5, 12), (9, 15), (7, 19), (10, 10), (6, 22), (8, 8)):
            px = img.getpixel((x, y))
            if px[3] and px[:3] in (MATS[5][1][:3], MATS[5][2][:3]):
                img.putpixel((x, y), SPARK)
    return img


def add_denkmal(sheets):
    frames, anims = [], {}
    for sid in SHAPES:
        for t in range(-1, 6):
            anims[f"{sid}_{'ghost' if t < 0 else t}"] = ([len(frames)], 0)
            frames.append(frame(sid, t))
    sheets["denkmal"] = sheet(frames, FW, FH, anims)


if __name__ == "__main__":
    import sys
    from PIL import Image
    s = {}
    add_denkmal(s)
    img, fw, fh, an = s["denkmal"]
    n = len(SHAPES)
    out = Image.new("RGBA", (7 * (FW + 4) + 4, n * (FH + 4) + 4), (34, 26, 52, 255))
    for i in range(n * 7):
        fr = img.crop((i * FW, 0, (i + 1) * FW, FH))
        out.paste(fr, (4 + (i % 7) * (FW + 4), 4 + (i // 7) * (FH + 4)), fr)
    out.resize((out.width * 6, out.height * 6), Image.NEAREST).save(sys.argv[1] if len(sys.argv) > 1 else "/tmp/denkmal.png")
