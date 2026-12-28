"""Runde 47: Rubbellos neu gemalt (vorher Rauschen, weich hochgezogen).
`los_papier` (116x116, normal/gold): das Los mit Zierrand, Zackenkante und neun vertieften Feldern.
`scratch_cover` (32x32, cover/cover_gold, je 3 Bilder): Rubbelschicht mit Schräglicht und geprägtem Zeichen.
Maße müssen zu CELL/GAP/PAD in src/ui/luck.ts passen.
"""
from mal47 import OUT, Bild, hsh, ramp

CELL, GAP, PAD = 32, 4, 6
SIZE = PAD * 2 + CELL * 3 + GAP * 2
SILBER = ramp("#2c2840", "#474462", "#605d80", "#79769a", "#9490b2", "#b2aeca", "#d0cde0")
GOLD = ramp("#3a200e", "#653c16", "#8c5a20", "#b07a2c", "#cc9a40", "#e2b85e", "#f2d68a")
PAPIER = ramp("#2c1838", "#45285a", "#5a3874", "#6e488a", "#84609e")
PAPIER_G = ramp("#351c12", "#57321a", "#754a24", "#906030", "#ac7c42")
RAND = ramp("#4a2c12", "#7e5420", "#b08032", "#d8ac50", "#f0d080")

# geprägte Zeichen, 14x14: Fragezeichen, Kleeblatt, Hacke
ZEICHEN = [
    ["....######....", "..##########..", ".####....####.", ".###......###.", "..........###.", ".........####.", ".......#####..", "......####....",
     "......###.....", "......###.....", "..............", "......###.....", "......###.....", ".............."],
    ["...###..###...", "..##########..", "..##########..", "...########...", ".###.####.###.", "######..######", "######..######", ".####.##.####.",
     "..##..##..##..", "......##......", ".......##.....", ".......###....", "........##....", ".............."],
    ["....#######...", "..###########.", ".####...######", ".##......#####", ".#......######", ".......###.###", "......###...##", ".....###....##",
     "....###......#", "...###........", "..###.........", ".###..........", ".##...........", ".............."],
]


def schicht(v, r):
    b = Bild(CELL, CELL)
    n = CELL - 1
    for y in range(CELL):
        for x in range(CELL):
            if (x in (0, n)) and (y in (0, n)):
                continue
            d = (x + y + v * 9) % 34                       # breite Lichtbahn schräg über die Folie
            i = 4 if d < 5 else 3 if d < 9 or 13 <= d < 15 else 2 if y > 24 or x > 26 else 3
            if hsh(x // 2, y, 40 + v) < .10:               # feine Bürst-Striche
                i -= 1
            elif hsh(x, y, 50 + v) > .965:
                i += 1
            if x in (0, n) or y in (0, n):
                i = 0
            elif x == 1 or y == 1:
                i = 5
            elif x == n - 1 or y == n - 1:
                i = 1
            elif (x in (4, n - 4) and 4 <= y <= n - 4 and y % 3) or (y in (4, n - 4) and 4 <= x <= n - 4 and x % 3):
                i -= 1                                     # gestrichelter Innenrand
            b.px(x, y, r[max(0, min(6, i))])
    z = ZEICHEN[v]
    ist = lambda x, y: 0 <= y < 14 and 0 <= x < 14 and z[y][x] == "#"
    for y in range(-1, 15):
        for x in range(-1, 15):
            if ist(x, y):
                c = r[1] if not ist(x, y - 1) or not ist(x - 1, y) else r[2] if hsh(x, y, 9) < .8 else r[1]
            elif ist(x - 1, y - 1) or ist(x, y - 1):
                c = r[5]                                   # Licht an der unteren Kante der Prägung
            else:
                continue
            b.px(9 + x, 9 + y, c)
    return b.im


def papier(r):
    b = Bild(SIZE, SIZE)
    n = SIZE - 1
    for y in range(SIZE):
        for x in range(SIZE):
            q = min(x, y, n - x, n - y)
            lage = x if q in (y, n - y) else y
            if q == 0 and (lage // 2) % 3 == 0:            # Zackenkante wie abgerissen
                continue
            if q == 0:
                c = OUT
            elif q == 1:
                c = OUT if (lage // 2) % 3 == 0 else RAND[1]
            elif q == 2:
                c = RAND[3 if q in (y, x) else 2]
            elif q == 3:
                c = RAND[0]
            else:
                i = 2 + (1 if (x // 3 + y // 3) % 2 == 0 and hsh(x // 3, y // 3) < .8 else 0)   # gewebtes Muster
                if hsh(x, y, 3) < .08:
                    i -= 1
                c = r[i]
            b.px(x, y, c)
    for i in range(9):                                     # vertiefte Felder
        x0, y0 = PAD + (i % 3) * (CELL + GAP), PAD + (i // 3) * (CELL + GAP)
        for y in range(CELL):
            for x in range(CELL):
                q = min(x, y, CELL - 1 - x, CELL - 1 - y)
                if q == 0:
                    c = RAND[0] if x == 0 or y == 0 else RAND[2]
                elif q == 1:
                    c = OUT
                else:
                    dx, dy = x - 15.5, y - 15.5
                    d = (dx * dx + dy * dy) ** .5
                    c = ("#33224c" if d < 8 else "#2a1b42" if d < 13 else "#221538") if y > 3 and x > 3 else "#1a102c"
                    if hsh(x, y, 60 + i) < .05:
                        c = "#3c2a58"
                b.px(x0 + x, y0 + y, c)
    for cx in (PAD + CELL + 1, PAD + 2 * CELL + GAP + 1):  # Nieten an den Kreuzungen
        for cy in (PAD + CELL + 1, PAD + 2 * CELL + GAP + 1):
            b.rows(cx - 1, cy - 1, [".kk.", "k43k", "k32k", ".kk."], {"k": OUT, "4": RAND[4], "3": RAND[3], "2": RAND[2]})
    return b.im


def treffer():
    """Gewinn-Feld: warmer Grund und goldener Rahmen mit Ecknieten, steht ruhig (kein Blinken)."""
    b = Bild(CELL, CELL)
    n = CELL - 1
    for y in range(CELL):
        for x in range(CELL):
            q = min(x, y, n - x, n - y)
            hell = q in (x, y) and q not in (n - x, n - y)
            if q == 0:
                c = OUT
            elif q == 1:
                c = RAND[4 if hell else 2]
            elif q == 2:
                c = RAND[3 if hell else 1]
            elif q == 3:
                c = OUT
            else:
                d = ((x - 15.5) ** 2 + (y - 15.5) ** 2) ** .5
                c = "#6e4030" if d < 7 else "#583028" if d < 11 else "#432422"
                if hsh(x, y, 80) < .06:
                    c = "#7e4c36"
            b.px(x, y, c)
    for cx in (1, n - 4):
        for cy in (1, n - 4):
            b.rows(cx, cy, ["4443", "4332", "4322", "3221"], {str(i): RAND[i] for i in range(5)})
    return b.im


def add_los47(sheets):
    from sprites_round9 import sheet
    sheets["los_papier"] = sheet([papier(PAPIER), papier(PAPIER_G)], SIZE, SIZE, {"normal": ([0], 1), "gold": ([1], 1)})
    sheets["los_treffer"] = sheet([treffer()], CELL, CELL, {"idle": ([0], 1)})
    sheets["scratch_cover"] = sheet([schicht(v, SILBER) for v in range(3)] + [schicht(v, GOLD) for v in range(3)], CELL, CELL,
                                    {"cover": ([0, 1, 2], 0), "cover_gold": ([3, 4, 5], 0)})
