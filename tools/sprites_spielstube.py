"""Runde 25: Spielstube in der Brett-Halle (gemütlicher Glücksspiel-Raum unten).

Nur Optik. Sheet `stube` (48x40, Boden = unterste Reihe, Mitte x 24). Jedes Teil sitzt unten mittig:
- `kiosk`: Los-Bude (Holz, gestreiftes Vordach, Fenster mit Rückwand; der Verkäufer-Krümel kommt vom Spiel)
- `kiosk_front`: nur die Theke der Los-Bude (wird über den Krümel gemalt)
- `sofa`, `armchair`, `table` (Beistelltisch mit Karten und Würfeln), `floorlamp`, `plant`
- `shelf` (Wandbrett mit Pokal, Würfeln, Kartenstapel), `poster_777`, `poster_klee`, `poster_karte`
- `neon` (Leuchtschild Herz/Klee/Karo/Pik; das Leuchten malt das Spiel sanft dazu)
- `piano` (kleines Klavier, der Musikant-Krümel kommt vom Spiel)
- `rug` (Teppich-Stück, wird nebeneinander gelegt)

Wird von make_sprites.main() am Ende aufgerufen: add_spielstube(sheets).
"""
import make_sprites as M
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round9 import C

W, H = 48, 40


def px(img, x, y, c, a=255):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), C(c, a))


def rect(img, x, y, w, h, c, a=255):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            px(img, xx, yy, c, a)


def hline(img, x, y, w, c):
    rect(img, x, y, w, 1, c)


def vline(img, x, y, h, c):
    rect(img, x, y, 1, h, c)


def place(part):
    """Teil unten mittig in einen 48x40-Rahmen setzen."""
    out = blank(W, H)
    out.paste(part, ((W - part.width) // 2, H - part.height), part)
    return out


# ---------------------------------------------------------------- Los-Bude
def kiosk(front_only=False):
    w, h = 40, 40
    img = blank(w, h)
    if not front_only:
        # Pfosten
        for x in (2, w - 4):
            rect(img, x, 8, 2, 30, "toast")
            vline(img, x, 8, 30, "toast_hi")
        # Rückwand mit Brettern und Fächern voller Lose
        rect(img, 4, 12, w - 8, 14, "choco_lo")
        for x in range(4, w - 4, 6):
            vline(img, x, 12, 14, "wood_lo")
        for row, y in enumerate((14, 20)):
            hline(img, 5, y + 4, w - 10, "choco")
            for k in range(5):
                bx = 7 + k * 6 + (row * 3) % 6
                col = ["pink", "teal", "gold", "violet", "moss"][(k + row * 2) % 5]
                rect(img, bx, y, 3, 4, col)
                px(img, bx, y, col + "_hi")
        # Vordach: gestreift pink/creme mit Wellenkante
        for x in range(0, w):
            stripe = "pink" if (x // 4) % 2 == 0 else "pale_hi"
            lo = "pink_lo" if stripe == "pink" else "pale"
            for y in range(2, 9):
                px(img, x, y, stripe if y < 7 else lo)
            if (x // 2) % 2 == 0:
                px(img, x, 9, lo)
        hline(img, 0, 1, w, "roof_lo")
        hline(img, 1, 0, w - 2, "roof")
    # Theke (vorn)
    rect(img, 1, 26, w - 2, 3, "toast_hi")
    hline(img, 1, 26, w - 2, "pale")
    rect(img, 2, 29, w - 4, 11, "toast")
    for x in range(4, w - 4, 5):
        vline(img, x, 30, 9, "toast_lo")
    hline(img, 2, 39, w - 4, "toast_lo")
    # Schild an der Theke: Los mit goldenem Stern
    rect(img, w // 2 - 7, 31, 14, 6, "pale_hi")
    rect(img, w // 2 - 7, 31, 14, 1, "gold")
    rect(img, w // 2 - 7, 36, 14, 1, "gold_lo")
    for (dx, dy) in ((0, 0), (-1, 1), (1, 1), (0, 1), (0, 2), (-2, 1), (2, 1), (-1, 3), (1, 3)):
        px(img, w // 2 + dx, 32 + dy, "gold_lo" if dy == 3 else "gold")
    px(img, w // 2 - 6, 34, "pink")
    px(img, w // 2 + 5, 34, "pink")
    # Lose-Rolle auf der Theke
    rect(img, 4, 23, 5, 3, "pale_hi")
    px(img, 6, 24, "pink")
    return outline(img)


# ---------------------------------------------------------------- Möbel
def sofa():
    w, h = 40, 20
    img = blank(w, h)
    # Lehne
    rect(img, 3, 2, w - 6, 9, "violet_lo")
    hline(img, 3, 2, w - 6, "violet")
    for x in range(8, w - 6, 8):  # Knöpfe/Steppung
        px(img, x, 6, "violet_dk")
        px(img, x - 4, 8, "violet_dk")
    # Armlehnen
    for x in (0, w - 6):
        rect(img, x, 6, 6, 9, "violet")
        hline(img, x, 6, 6, "violet_hi")
        rect(img, x + 1, 7, 4, 1, "pearl_lo")
    # Sitzkissen
    rect(img, 6, 11, w - 12, 4, "violet")
    hline(img, 6, 11, w - 12, "violet_hi")
    vline(img, w // 2, 11, 4, "violet_lo")
    # Rahmen + Füße
    rect(img, 1, 15, w - 2, 3, "violet_dk")
    for x in (2, w - 4):
        rect(img, x, 18, 2, 2, "choco")
    # Kissen links
    rect(img, 7, 7, 6, 5, "gold")
    hline(img, 7, 7, 6, "gold_hi")
    px(img, 10, 9, "gold_lo")
    return outline(img)


def armchair():
    w, h = 22, 22
    img = blank(w, h)
    rect(img, 3, 1, w - 6, 12, "teal_lo")
    hline(img, 3, 1, w - 6, "teal")
    for x in range(6, w - 4, 5):
        px(img, x, 6, "teal_dk")
    for x in (0, w - 5):
        rect(img, x, 7, 5, 9, "teal")
        hline(img, x, 7, 5, "teal_hi")
    rect(img, 5, 12, w - 10, 4, "teal")
    hline(img, 5, 12, w - 10, "teal_hi")
    rect(img, 1, 16, w - 2, 3, "teal_dk")
    for x in (2, w - 4):
        rect(img, x, 19, 2, 3, "choco")
    # Häkeldecke über der Lehne
    for x in range(5, w - 5):
        px(img, x, 2 + (x % 2), "pale_hi" if x % 3 else "pink_hi")
    return outline(img)


def table():
    w, h = 20, 16
    img = blank(w, h)
    rect(img, 1, 6, w - 2, 2, "toast_hi")
    hline(img, 1, 6, w - 2, "pale")
    hline(img, 2, 8, w - 4, "toast_lo")
    vline(img, w // 2 - 1, 9, 6, "toast")
    vline(img, w // 2, 9, 6, "toast_lo")
    rect(img, w // 2 - 4, 15, 8, 1, "toast_lo")
    # Karten-Fächer
    for k, col in enumerate(("pale_hi", "pale_hi", "pale_hi")):
        rect(img, 3 + k * 2, 3 - k, 3, 3, col)
        px(img, 4 + k * 2, 4 - k, "pink" if k != 1 else "outline")
    # zwei Würfel
    rect(img, 12, 3, 3, 3, "white")
    px(img, 13, 4, "outline")
    rect(img, 15, 4, 3, 2, "pale_hi")
    px(img, 15, 4, "pink")
    px(img, 17, 5, "pink")
    # Chips-Stapel
    for k in range(3):
        hline(img, 9, 5 - k, 2, "gold" if k % 2 == 0 else "pink")
    return outline(img)


def floorlamp():
    w, h = 14, 38
    img = blank(w, h)
    # Schirm (warmes Licht von innen)
    for y in range(0, 9):
        half = 3 + y * 3 // 8
        for x in range(w // 2 - half, w // 2 + half):
            px(img, x, y, "torch_hi" if y > 5 else ("torch" if x < w // 2 else "torch_lo"))
    hline(img, w // 2 - 4, 0, 8, "clay_lo")
    for x in range(w // 2 - 6, w // 2 + 6, 2):
        px(img, x, 9, "gold_lo")
    vline(img, w // 2, 10, 26, "metal_lo")
    vline(img, w // 2 - 1, 10, 26, "metal")
    rect(img, w // 2 - 4, 36, 8, 2, "metal_lo")
    hline(img, w // 2 - 4, 36, 8, "metal")
    return outline(img)


def plant():
    w, h = 18, 26
    img = blank(w, h)
    rect(img, 4, 17, 10, 9, "clay_lo")
    hline(img, 3, 17, 12, "clay")
    hline(img, 3, 18, 12, "clay_dk")
    vline(img, 5, 19, 6, "clay")
    # Blätter: große runde Blätter (Monstera-artig)
    leaves = [(9, 3, 4), (4, 8, 4), (14, 8, 4), (6, 13, 3), (12, 13, 3), (9, 9, 3)]
    for (cx, cy, r) in leaves:
        for y in range(cy - r, cy + r + 1):
            for x in range(cx - r, cx + r + 1):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    px(img, x, y, "leaf_hi" if (x - cx) + (y - cy) < -1 else "leaf" if (x - cx) + (y - cy) < 2 else "leaf_lo")
        px(img, cx, cy, "moss_dk")
    for y in range(8, 17):
        px(img, 9, y, "leaf_lo")
    return outline(img)


def shelf():
    w, h = 36, 18
    img = blank(w, h)
    rect(img, 0, 14, w, 2, "toast")
    hline(img, 0, 14, w, "toast_hi")
    for x in (3, w - 5):
        rect(img, x, 16, 2, 2, "toast_lo")
    # Pokal
    rect(img, 4, 4, 7, 4, "gold")
    hline(img, 4, 4, 7, "gold_hi")
    px(img, 3, 5, "gold_lo"), px(img, 11, 5, "gold_lo")
    rect(img, 6, 8, 3, 3, "gold_lo")
    rect(img, 5, 11, 5, 3, "choco")
    px(img, 7, 6, "spark")
    # Würfel
    rect(img, 14, 10, 4, 4, "white")
    px(img, 15, 11, "outline"), px(img, 16, 12, "outline")
    rect(img, 19, 11, 3, 3, "pink")
    px(img, 20, 12, "white")
    # Kartenstapel + Glas mit Münzen
    for k in range(4):
        hline(img, 23, 13 - k, 5, "pale_hi" if k % 2 == 0 else "pale")
    rect(img, 29, 7, 5, 7, "teal_dk", 200)
    vline(img, 29, 7, 7, "teal_hi")
    for (x, y) in ((30, 12), (32, 12), (31, 11), (30, 10), (32, 9)):
        px(img, x, y, "gold")
    hline(img, 29, 6, 5, "metal")
    return outline(img)


def poster(kind):
    w, h = 18, 22
    img = blank(w, h)
    rect(img, 0, 0, w, h, "gold_lo")
    rect(img, 1, 1, w - 2, h - 2, "gold_dk")
    bg = {"777": "violet_dk", "klee": "moss_dk", "karte": "pink_dk", "wuerfel": "teal_dk"}[kind]
    rect(img, 2, 2, w - 4, h - 4, bg)
    if kind == "777":
        seven = ["####", "...#", "..#.", ".#..", ".#.."]
        for k in range(3):
            for y, row in enumerate(seven):
                for x, ch in enumerate(row):
                    if ch == "#":
                        px(img, 2 + k * 5 + x, 7 + y, "clay" if y else "clay_hi")
        hline(img, 3, 4, w - 6, "gold")
        hline(img, 3, 15, w - 6, "gold")
        for x in range(3, w - 3, 3):
            px(img, x, 17, "pink_hi")
    elif kind == "klee":
        for (cx, cy) in ((9, 7), (6, 10), (12, 10), (9, 13)):
            for y in range(cy - 2, cy + 2):
                for x in range(cx - 2, cx + 2):
                    if abs(x - cx + 0.5) + abs(y - cy + 0.5) <= 2.5:
                        px(img, x, y, "moss" if y < cy else "moss_lo")
        px(img, 9, 10, "moss_hi")
        for y in range(14, 18):
            px(img, 9 + (y - 14) // 2, y, "moss_lo")
        px(img, 4, 4, "gold_hi"), px(img, 13, 16, "gold_hi")
    elif kind == "wuerfel":
        # zwei Würfel, schräg übereinander
        rect(img, 4, 5, 6, 6, "white")
        hline(img, 4, 10, 6, "pale")
        for (x, y) in ((5, 6), (8, 9), (6, 8)):
            px(img, x, y, "outline")
        rect(img, 8, 11, 6, 6, "pink_hi")
        hline(img, 8, 16, 6, "pink")
        for (x, y) in ((9, 12), (12, 12), (9, 15), (12, 15)):
            px(img, x, y, "pink_dk")
        px(img, 3, 17, "teal_hi"), px(img, 14, 4, "teal_hi")
    else:
        rect(img, 5, 4, 8, 13, "pale_hi")
        hline(img, 5, 4, 8, "white")
        # Herz
        for (x, y) in ((7, 8), (8, 8), (10, 8), (11, 8), (7, 9), (8, 9), (9, 9), (10, 9), (11, 9), (8, 10), (9, 10), (10, 10), (9, 11)):
            px(img, x, y, "pink")
        px(img, 6, 5, "pink"), px(img, 12, 15, "pink")
    return outline(img)


def neon():
    """Leuchtschild: vier Spielkarten-Zeichen auf dunkler Tafel (Leuchten malt das Spiel)."""
    w, h = 44, 14
    img = blank(w, h)
    rect(img, 0, 0, w, h, "obs_lo")
    hline(img, 0, 0, w, "obs_hi")
    hline(img, 0, h - 1, w, "outline")
    heart = [".#.#.", "#####", "#####", ".###.", "..#.."]
    club = ["..#..", ".###.", "#####", "#.#.#", "..#.."]
    diamond = ["..#..", ".###.", "#####", ".###.", "..#.."]
    spade = ["..#..", ".###.", "#####", "#####", "..#.."]
    for k, (shape, col) in enumerate(((heart, "pink"), (club, "moss"), (diamond, "gold"), (spade, "teal"))):
        ox, oy = 4 + k * 10, 4
        for y, row in enumerate(shape):
            for x, ch in enumerate(row):
                if ch == "#":
                    px(img, ox + x, oy + y, col + "_hi" if (x + y) % 3 == 0 else col)
    # Ketten oben
    px(img, 6, 0, "metal"), px(img, w - 7, 0, "metal")
    return img


def piano():
    w, h = 36, 30
    img = blank(w, h)
    rect(img, 1, 2, w - 2, 18, "choco")
    hline(img, 1, 2, w - 2, "choco_hi")
    rect(img, 0, 0, w, 3, "choco_lo")
    hline(img, 0, 0, w, "choco_hi")
    # Holz-Paneele
    for x in (5, w // 2, w - 6):
        rect(img, x - 3, 6, 6, 9, "choco_lo")
        hline(img, x - 3, 6, 6, "outline")
    # Notenblatt
    rect(img, w // 2 - 5, 3, 10, 4, "pale_hi")
    for x in range(w // 2 - 4, w // 2 + 4, 2):
        px(img, x, 4 + (x % 3 == 0), "outline")
    # Tasten
    rect(img, 1, 20, w - 2, 3, "white")
    for x in range(2, w - 2, 2):
        px(img, x, 20, "outline")
        if x % 6 != 0:
            px(img, x, 21, "outline")
    hline(img, 1, 23, w - 2, "choco_lo")
    rect(img, 1, 24, w - 2, 4, "choco")
    for x in (2, w - 4):
        rect(img, x, 28, 2, 2, "choco_lo")
    return outline(img)


def rug():
    """Teppich-Stück 32x4 (dicht gewebt, goldene Borte); wird aneinander gelegt."""
    w, h = 32, 4
    img = blank(w, h)
    rect(img, 0, 0, w, h, "roof")
    hline(img, 0, 0, w, "gold_lo")
    hline(img, 0, h - 1, w, "roof_lo")
    for x in range(0, w, 4):
        px(img, x + 1, 1, "gold")
        px(img, x + 3, 2, "pink_lo")
        px(img, x + 2, 2, "roof_hi")
    return img


def add_spielstube(sheets):
    parts = [
        ("kiosk", kiosk()), ("kiosk_front", kiosk(True)), ("sofa", sofa()), ("armchair", armchair()),
        ("table", table()), ("floorlamp", floorlamp()), ("plant", plant()), ("shelf", shelf()),
        ("poster_777", poster("777")), ("poster_klee", poster("klee")), ("poster_karte", poster("karte")), ("poster_wuerfel", poster("wuerfel")),
        ("neon", neon()), ("piano", piano()), ("rug", rug()),
    ]
    frames = [place(p) for _, p in parts]
    sheets["stube"] = sheet(frames, W, H, {n: ([i], 0) for i, (n, _) in enumerate(parts)})


if __name__ == "__main__":
    # Vorschau: python3 tools/sprites_spielstube.py -> /tmp/stube.png (6-fach)
    s = {}
    add_spielstube(s)
    img = s["stube"][0]
    img.resize((img.width * 6, img.height * 6), M.Image.NEAREST).save("/tmp/stube.png")
