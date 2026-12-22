"""Runde 51: das eigene Ding jeder Gegend der Stollenkarte (Sheet ortding, 32x32).

Dinge am Block sitzen in der Bildmitte (Block = 8..23), Dinge am Boden stehen auf der untersten Zeile.
Licht oben links, Farbleitern, dunkler Rand, Struktur statt glatter Flächen. Vorschau: python3 tools/sprites_ortding51.py <bild.png>
"""
import math
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp, streifen

S = 32
GOLD = ramp("#3a1f12", "#6e3f18", "#a86a1e", "#d99a2e", "#f5c64a", "#ffe68c", "#fff7d2")
PANZER = ramp("#241018", "#40202a", "#5e3236", "#80484a", "#a56a5e")
SEIDE = ramp("#4a4060", "#6d6286", "#9388ab", "#b9b0cb", "#ddd6e8")
EI = ramp("#241a3c", "#3e2e60", "#5f4a8a", "#8670b4", "#b0a0d8", "#d8ccf2", "#f4eeff")
HUT = ramp("#3a1418", "#6a2420", "#9c3c28", "#cc5e38", "#e88452", "#f8b07c", "#ffdcb4")
STIEL = ramp("#4a3434", "#7a5a50", "#a8866e", "#cfb090", "#ecd6b4", "#fff2dc")
HOLZ = ramp("#1e1014", "#38201e", "#573426", "#7a4c30", "#a06a40", "#c48e58", "#e2b67c")
METALL = ramp("#181420", "#2c2836", "#474454", "#686678", "#9090a0", "#bcbcc8")
ROT = ramp("#30101a", "#5c1a22", "#942e2a", "#cc4e36", "#ee7a4c", "#ffb480")
JADE = ramp("#0c2422", "#144238", "#1f6a50", "#3a9a6c", "#66c88c", "#a4eeb4", "#e8ffec")
KUPFER = ramp("#2a1016", "#54241e", "#86402a", "#b8653a", "#de9054", "#f6c084", "#fff0cc")
STEIN = ramp("#1a1422", "#2a2232", "#3e3444", "#584c5c", "#766878", "#988a98")
BLATT = ramp("#12241a", "#1f4426", "#346a30", "#569440", "#86be58", "#bce484")
RUNE = ramp("#5c2e14", "#a8601c", "#f0a83c", "#ffe08a", "#fff6d4")


def neu(): return Bild(S, S)


def fertig(b): b.umriss(OUT); return b.im


def linie(b, x0, y0, x1, y1, c):
    n = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(n + 1): b.px(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)


def kaefer(art):
    """Goldkäfer von oben: Skarabäus mit Rillen, Kopfschild, Beinen; fliegt mit offenen Deckflügeln"""
    b = neu()
    g = 1 if art == "lauf" else 0
    for i, (dx, dy) in enumerate(((-1, -4), (-1, 0), (-1, 4), (1, -4), (1, 0), (1, 4))):
        k = 1 if (i % 2) == g else 0
        x, y = 16 + dx * 5, 17 + dy
        linie(b, x, y, x + dx * 3, y + (1 if dy >= 0 else -1) * (1 + k), PANZER[3])
        b.px(x + dx * 4, y + (1 if dy >= 0 else -1) * (2 + k), PANZER[4])
    if art.startswith("flug"):
        up = art == "flug0"
        for d in (-1, 1):  # Flughaut, darüber die goldenen Deckel
            for t in range(9):
                yy = (12 if up else 17) + t // 2 * (-1 if up else 1)
                for q in range(4 - t // 4): b.px(16 + d * (4 + t), yy + q, SEIDE[4 if q == 0 else 3 if (t + q) % 3 else 2])
            b.blob(16 + d * 6.5, 13, 3.6, 5.2, GOLD)
        b.blob(16, 18, 3.6, 5.6, PANZER, spec=False)
        for y in (16, 18, 20): b.rect(14, y, 17, y, PANZER[1])
    else:
        b.blob(16, 18, 6, 7, GOLD)
        for y in range(13, 25):  # Mittelnaht und Rillen
            if b.has(16, y): b.px(16, y, GOLD[1])
            for x, c in ((13, 2), (19, 1)):
                if b.has(x, y) and y % 4 != 1: b.px(x, y, GOLD[c])
        b.px(12, 15, GOLD[6]); b.px(12, 16, GOLD[5])
    b.blob(16, 11.5, 4.4, 2.8, GOLD); b.rect(13, 13, 18, 13, GOLD[1])
    b.blob(16, 8.5, 3, 2.2, PANZER, spec=False)
    b.px(14, 8, "#fff7d2"); b.px(17, 8, "#fff7d2")
    linie(b, 14, 6, 12, 5, PANZER[4]); linie(b, 17, 6, 19, 5, PANZER[4])
    return fertig(b)


def gelege(n):
    """drei Eier in einem Gespinst; n = wie weit sie sich regen (0, 1)"""
    b = neu()
    for i, (x, y) in enumerate(((8, 9), (23, 8), (7, 22), (24, 23), (16, 7), (16, 25))): linie(b, 16, 16, x, y, SEIDE[1 + i % 2])
    for r, c in ((5, 1), (8, 0)):
        for k in range(26):
            a = k / 26 * math.tau
            rr = r + (.9 if k % 4 < 2 else -.4)
            if hsh(k, r, 4) > .2: b.px(int(16 + math.cos(a) * rr), int(16 + math.sin(a) * rr), SEIDE[c + (k % 3 == 0)])
    for i, (x, y, rx, ry) in enumerate(((12.5, 14, 3.7, 4.7), (19.6, 14.6, 3.6, 4.4), (16, 19.4, 4.3, 4.4))):
        b.blob(x, y, rx + .8, ry + .8, [OUT], spec=False)
        b.blob(x, y, rx, ry, EI)
        for k in range(5):  # dunkle Tupfen
            a, q = hsh(k, i, 3) * 6.28, .3 + hsh(k, i, 8) * .5
            b.px(int(x + math.cos(a) * rx * q), int(y + 1 + math.sin(a) * ry * q), EI[1])
        if n and i != 1:  # Riss, dahinter glüht ein Auge
            linie(b, int(x - 2), int(y - 1), int(x), int(y), EI[0]); linie(b, int(x), int(y), int(x + 2), int(y - 2), EI[0])
            b.px(int(x), int(y - 1), "#ffb45a"); b.px(int(x + 1), int(y - 1), "#ffb45a")
    for x, y in ((9, 17), (10, 18), (22, 19), (21, 20), (14, 23), (18, 23)): b.px(x, y, SEIDE[4])
    return b.im


def pilz(n):
    """Sporenpilz: Knospe, junger Pilz, dicker reifer Hut mit glühenden Lamellen"""
    b = neu()
    def einer(cx, h, r, hh):
        q, ty = neu(), 31 - h
        q.blob(cx + .5, ty, r, hh, HUT)
        for y in range(ty + 2, S):  # nur die obere Hälfte ist Hut
            for x in range(S): q.p[x, y] = (0, 0, 0, 0)
        for k in range(int(r)):
            a = hsh(k, cx, 5) * 2 - 1; yy = ty - 1 - int(hsh(k, cx, 6) * (hh - 2) * (1 - a * a))
            if q.has(int(cx + a * r * .8), yy): q.px(int(cx + a * r * .8), yy, STIEL[5]); q.px(int(cx + a * r * .8) + 1, yy, STIEL[4])
        for x in range(int(cx - r) + 1, int(cx + r) + 1): q.px(x, ty + 1, "#ffc874" if x % 2 else HUT[2])
        w = 2 if r > 6 else 1
        for y in range(ty + 2, S):
            for x in range(cx - w, cx + w + 1): q.px(x, y, STIEL[max(0, min(5, 4 - (x - cx + w) * 3 // (2 * w + 1) - (1 if y == ty + 2 else 0) - (1 if hsh(x, y, 2) > .8 else 0)))])
        q.umriss(OUT); b.drauf(q, 0, 0)
    if n == 0:
        einer(16, 5, 3.4, 3.6)
    elif n == 1:
        einer(14, 10, 6, 5.6); einer(22, 5, 3.4, 3.2)
    else:
        einer(16, 15, 9.6, 9); einer(6, 6, 4, 3.6); einer(26, 8, 4.4, 4.2)
    for x in range(9, 24):
        if hsh(x, n, 7) > .55: b.px(x, 31, BLATT[2 + x % 2])
        if hsh(x, n, 9) > .8: b.px(x, 30, BLATT[3])
    return fertig(b)


def rune(k, an=True):
    """Runen-Siegel auf dem Block: gravierte Platte mit glühendem Zeichen"""
    b = neu()
    b.quader(9, 9, 22, 22, STEIN, base=3, seed=k + 3, tex=.22)
    for x, y in ((9, 9), (22, 9), (9, 22), (22, 22)): b.p[x, y] = (0, 0, 0, 0)
    for x in range(11, 21): b.px(x, 11, STEIN[1]); b.px(x, 20, STEIN[4])
    for y in range(11, 21): b.px(11, y, STEIN[1]); b.px(20, y, STEIN[4])
    for x, y in ((10, 10), (21, 10), (10, 21), (21, 21)): b.px(x, y, GOLD[4])
    z = (("...##...", "..#..#..", ".#.##.#.", "..#..#..", "...##...", "...#....", "..###..."),
         ("#..#..#.", ".#.#.#..", "..###...", "...#....", "..###...", ".#.#.#..", "...#...."),
         (".#####..", ".#...#..", "...##...", "..#.....", "..####..", ".....#..", ".####..."))[k]
    for j, r in enumerate(z):
        for i, c in enumerate(r):
            if c == "#":
                b.px(12 + i, 13 + j, RUNE[1]); b.px(12 + i, 12 + j, RUNE[3 if (i + j) % 3 else 4])
    return fertig(b)


def fass(n):
    """Pulverfass mit Eisenreifen und Totenkopf-freiem Warnzeichen (Flamme); n = 1: Lunte brennt"""
    b = neu()
    for y in range(8, 25):
        w = 5 + (1 if 11 <= y <= 21 else 0) + (1 if 13 <= y <= 19 else 0)
        for x in range(16 - w, 16 + w):
            t = (x - 16 + w) / (2 * w)
            i = 4.6 - abs(t - .3) * 5
            if (x - 16 + 20) % 4 == 0: i -= 1.6
            if hsh(x, y // 3, 5) > .82: i -= 1
            if y in (11, 12, 20, 21):
                b.px(x, y, METALL[max(0, min(5, round(4.4 - abs(t - .3) * 5 - (y % 2 == 0) * 1.2)))])
            else: b.px(x, y, HOLZ[max(0, min(6, round(i)))])
    b.blob(16, 8.5, 5.2, 2, HOLZ, spec=False)
    for x in (10, 21): b.px(x, 11, METALL[5]); b.px(x, 20, METALL[5])
    for j, r in enumerate(("..r..", ".ro..", ".roo.", "royor", ".ryr.")):
        for i, c in enumerate(r):
            if c != ".": b.px(14 + i, 14 + j, {"r": ROT[3], "o": ROT[4], "y": "#ffe08a"}[c])
    linie(b, 16, 7, 18, 5, STIEL[2]); b.px(19, 4, STIEL[3]); b.px(20, 4, STIEL[1])
    if n:
        for x, y, c in ((20, 3, "#fff0b0"), (21, 4, "#ffc060"), (20, 2, "#ff9a4a"), (22, 3, "#ff9a4a"), (19, 2, "#ffc060")): b.px(x, y, c)
    return fertig(b)


def blume(n):
    """Kristallblume: Knospe, halb offen, volle Blüte aus Jade-Blättern"""
    b = neu()
    R = (3.5, 6, 9)[n]; m = (5, 6, 8)[n]
    for a0, r, off in ((0, R, 0), (math.pi / m, R * .62, 1)):
        for k in range(m):
            a = a0 + k * math.tau / m - math.pi / 2
            ux, uy = math.cos(a), math.sin(a)
            for y in range(S):
                for x in range(S):
                    dx, dy = x + .5 - 16, y + .5 - 16
                    t, s = dx * ux + dy * uy, -dx * uy + dy * ux
                    if t < 0 or t > r: continue
                    w = (r * .34 + .6) * (t / r * 2.2 if t < r * .45 else (1 - t / r) * 1.8)
                    if abs(s) > w: continue
                    v = 3 + off - (ux * .55 + uy * .9) * 1.3 + (1.2 if s < 0 else -.8) - (1 if abs(s) > w - .8 else 0)
                    b.px(x, y, JADE[max(0, min(6, round(v)))])
    b.blob(16, 16, 1.6 + n * .7, 1.6 + n * .7, KUPFER[2:] if n == 2 else JADE)
    return fertig(b)


def kessel(n, voll):
    """Teekessel am Dreibein überm Feuer; n = Flammen-Bild 0..3, voll = Dampf aus der Tülle"""
    b = neu()
    for x0, x1 in ((16, 5), (16, 27)):
        linie(b, x0, 5, x1, 31, HOLZ[4]); linie(b, x0 + 1, 5, x1 + 1, 31, HOLZ[2])
    linie(b, 16, 6, 16, 11, METALL[3])
    for x, y in ((14, 5), (15, 4), (16, 4), (17, 5), (15, 5), (16, 5)): b.px(x, y, STIEL[3])
    b.blob(16, 17.5, 6, 5, KUPFER)
    for x in range(12, 21): b.px(x, 14, KUPFER[2])
    b.rect(14, 12, 18, 12, KUPFER[4]); b.px(16, 11, KUPFER[5]); b.rect(13, 13, 19, 13, KUPFER[5])
    linie(b, 21, 18, 24, 15, KUPFER[4]); linie(b, 21, 19, 24, 16, KUPFER[2]); b.px(25, 14, KUPFER[5])
    linie(b, 10, 15, 8, 17, KUPFER[3]); linie(b, 8, 17, 10, 20, KUPFER[2])
    fl = ((3, 5, 3), (4, 4, 2), (2, 6, 3), (3, 4, 4))[n]
    for cx, h in zip((12, 16, 20), fl):
        for t in range(h):
            w = max(0, 2 - t * 2 // h)
            for x in range(cx - w, cx + w + 1): b.px(x, 28 - t, "#ffe08a" if x == cx and t < h - 2 else ROT[4] if t < h - 1 else ROT[3])
    linie(b, 9, 30, 21, 28, HOLZ[4]); linie(b, 9, 31, 21, 29, HOLZ[2]); linie(b, 11, 28, 23, 30, HOLZ[3]); linie(b, 11, 29, 23, 31, HOLZ[1])
    for x in range(7, 26, 3): b.px(x, 31, STEIN[4]); b.px(x + 1, 31, STEIN[2]); b.px(x, 30, STEIN[5])
    im = fertig(b)
    if voll:
        q = im.load()
        for i in range(5):
            x, y = 26 + (i + n) % 2, 12 - i * 2 - n % 2
            for dx, dy in ((0, 0), (1, 0), (0, -1)):
                if 0 <= x + dx < S and 0 <= y + dy: q[x + dx, y + dy] = (236, 226, 240, 220 - i * 34)
    return im


def truhe(auf):
    """Schatztruhe mit drei Siegel-Schlössern; offen liegt Gold darin"""
    b = neu()
    y0 = 17
    b.quader(5, y0 + 4, 26, 31, HOLZ, base=3, seed=6, fugen=4, tex=.16)
    if auf:
        for x in range(5, 27):
            for y in range(6, 14):
                b.px(x, y, HOLZ[1 + (y < 8) + (x < 9)] if 0 < x - 5 < 21 and y > 7 else HOLZ[4])
        b.rect(5, 14, 26, 20, HOLZ[0])
        for x in range(6, 26):
            h = 17 - round(3 * math.sin((x - 6) / 19 * math.pi) + hsh(x, 1, 2) * 1.6)
            for y in range(h, 21): b.px(x, y, GOLD[3 + int(hsh(x, y, 3) * 3)])
        for x, y, c in ((10, 14, ROT[4]), (11, 14, ROT[5]), (10, 15, ROT[3]), (19, 14, JADE[5]), (20, 14, JADE[4]), (19, 15, JADE[3])): b.px(x, y, c)
    else:
        for y in range(11, 21):
            w = 11 if y > 13 else 9 + (y - 11)
            for x in range(16 - w, 16 + w): b.px(x, y, HOLZ[max(1, min(6, 5 - (y - 11) // 3 - (1 if hsh(x // 3, y, 7) > .7 else 0) - (x > 22)))])
    for x in (7, 8, 23, 24):
        for y in range(6 if auf else 12, 32):
            if b.has(x, y) and not (auf and 14 <= y <= 20): b.px(x, y, GOLD[4 if x % 2 else 2])
    b.rect(5, y0 + 4, 26, y0 + 4, GOLD[3]); b.rect(5, y0 + 5, 26, y0 + 5, GOLD[1])
    b.rect(5, 31, 26, 31, GOLD[2])
    for i, x in enumerate((12, 16, 20)):
        b.rect(x - 1, 23, x + 1, 26, OUT); b.rect(x - 1, 23, x, 25, GOLD[5 if i == 0 else 4]); b.px(x + 1, 24, GOLD[2]); b.px(x, 25, GOLD[2]); b.px(x, 24, OUT)
    return fertig(b)


def add_ortding51(sheets):
    fr, an = [], {}
    def add(name, bilder, fps=0):
        an[name] = {"frames": list(range(len(fr), len(fr) + len(bilder))), "fps": fps}; fr.extend(bilder)
    add("kaefer", [kaefer("sitz"), kaefer("lauf")], 3); add("kaefer_flug", [kaefer("flug0"), kaefer("flug1")], 14)
    add("gelege", [gelege(0), gelege(1)]); add("pilz", [pilz(i) for i in range(3)]); add("rune", [rune(i) for i in range(3)])
    add("fass", [fass(0), fass(1)]); add("blume", [blume(i) for i in range(3)])
    add("kessel", [kessel(i, False) for i in range(4)], 7); add("kessel_voll", [kessel(i, True) for i in range(4)], 7)
    add("truhe", [truhe(False), truhe(True)])
    sheets["ortding"] = (streifen(fr), S, S, an)


if __name__ == "__main__":
    sh = {}; add_ortding51(sh); im = sh["ortding"][0]; n = im.width // S; c = 8; k = 6
    o = Image.new("RGBA", (c * S * k, ((n + c - 1) // c) * S * k), (58, 44, 70, 255))
    for i in range(n):
        f = im.crop((i * S, 0, i * S + S, S)).resize((S * k, S * k), 0); o.alpha_composite(f, ((i % c) * S * k, (i // c) * S * k))
    o.save(sys.argv[1])
