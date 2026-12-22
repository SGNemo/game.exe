"""Runde 45: Winterfest im Dorf (Baum, Schmuck, Geschenke, Mützen, Punsch-Bude, Schneehäufchen).
Klare Pixel-Art im normalen Raster: dunkler Rand, Licht oben links, viele kleine Details.
Allein laufen lassen (schreibt nur die Winter-Sheets):  python3 tools/sprites_winterfest.py"""
import json
import os
from PIL import Image

OUT = (18, 12, 28, 255)
C = {
    '.': None, 'O': '#120c1c',
    # Tannengrün (wie env_tree), Schnee, Holz
    '1': '#0c2428', '2': '#123034', '3': '#183c40', '4': '#2a5f5c', '5': '#3f8a7a',
    's': '#e6ebfb', 'S': '#b9c3e6', 'z': '#8a94c4',
    'w': '#38241e', 'W': '#6d4429', 'v': '#a86e43', 'V': '#cf9460',
    # Rot, Gold, Blau, Grün, Rosa (je dunkel/mittel/hell)
    'r': '#7e2036', 'R': '#c8374a', 'Q': '#f0787a',
    'g': '#9a5e24', 'G': '#e0a040', 'Y': '#ffdf8a',
    'b': '#2c4a8a', 'B': '#4f86d0', 'c': '#a4d4f4',
    'n': '#2c6a48', 'N': '#4fae6a', 'm': '#a6e08c',
    'p': '#7a3a86', 'P': '#b86ac8', 'q': '#eab0ee',
    'k': '#2a1d3c', 'K': '#5d5a78', 'e': '#9a98b8',
    'h': '#8a4e2c', 'H': '#c27a42', 'i': '#fff3dc', 'f': '#f2c49a',
}


def rgb(ch):
    v = C[ch]
    return (0, 0, 0, 0) if v is None else (int(v[1:3], 16), int(v[3:5], 16), int(v[5:7], 16), 255)


def outline(im):
    src = im.copy()
    a, b = src.load(), im.load()
    for y in range(im.height):
        for x in range(im.width):
            if a[x, y][3]:
                continue
            if any(0 <= x + dx < im.width and 0 <= y + dy < im.height and a[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                b[x, y] = OUT
    return im


def art(rows, w=16, h=16, dy=0, ol=True):
    """Pixelbild mittig, unten bündig, Umriss automatisch."""
    aw = max(len(r) for r in rows)
    im = Image.new('RGBA', (w, h))
    ox, oy = (w - aw) // 2, h - len(rows) - dy
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch not in '. ':
                im.putpixel((ox + x, oy + y), rgb(ch))
    return outline(im) if ol else im


# ---------------- Baum ----------------
TW, TH = 64, 80
# Etagen: oben, unten, halbe Breite oben/unten
TIERS = [(8, 22, 0, 9), (17, 34, 1, 14), (28, 47, 2, 19), (40, 60, 4, 24), (53, 72, 6, 28)]


def h2(x, y, k=0):
    n = (x * 374761393 + y * 668265263 + k * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 1023) / 1023


def tree():
    im = Image.new('RGBA', (TW, TH))
    cx = 32
    P = im.load()
    # Stamm und Holzkübel mit Schleife
    for y in range(68, 74):
        for x in range(cx - 3, cx + 3):
            P[x, y] = rgb('w' if x > cx else 'W' if (x + y) % 3 else 'v')
    pot = ["VVVVVVVVVVVVVV", "vWvvWvvvWvvWvw", ".vWvvRQRvvWvw.", ".vWvRrRrRvWvw.", ".vWvvrvrvvWww.", ".WwWWwWWwWWww."]
    for j, r in enumerate(pot):
        for i, ch in enumerate(r):
            if ch != '.':
                P[cx - 7 + i, 73 + j] = rgb(ch)
    # Etagen von unten nach oben, damit die obere über der unteren liegt
    for ti in range(len(TIERS) - 1, -1, -1):
        y0, y1, a, b = TIERS[ti]
        edge = {}
        for x in range(-b - 1, b + 2):
            # untere Kante: hängt zu den Spitzen durch, gezackt wie Zweige
            u = abs(x) / b
            tooth = (0, 1, 2, 1, 0, 1)[(x + ti * 2) % 6]
            edge[x] = y1 - round(5 * (u - 0.15) ** 2) - 2 + tooth
        for y in range(y0, y1 + 1):
            q = (y - y0) / (y1 - y0)
            half = a + (b - a) * q ** 0.9
            half += (0, 1, 0, -1)[(y + ti) % 4] * 0.8
            for x in range(-b - 1, b + 2):
                if abs(x + 0.5) > half or y > edge[x]:
                    continue
                # Licht von links oben, Nadel-Striche schräg nach außen
                side = (x + 0.5) / b
                l = 0.62 - side * 0.62 - (q - 0.5) * 0.25
                if y > edge[x] - 2:
                    l -= 0.30  # Unterseite der Zweige
                d = (x + (y if x > 0 else -y) * 1 + ti * 3) % 5
                l += (0.13 if d == 0 else -0.10 if d == 2 else 0) + (h2(x, y, ti) - 0.5) * 0.12
                ch = '5' if l > 0.80 else '4' if l > 0.55 else '3' if l > 0.27 else '2' if l > 0.0 else '1'
                P[cx + x, y] = rgb(ch)
        # Schatten der Etage auf die Zweige darunter
        if ti < len(TIERS) - 1:
            low = {rgb('5'): rgb('3'), rgb('4'): rgb('2'), rgb('3'): rgb('1'), rgb('2'): rgb('1')}
            for x in range(-b, b + 1):
                for k in (1, 2, 3):
                    c = P[cx + x, edge[x] + k]
                    if c in low and (k < 3 or (x & 1)):
                        P[cx + x, edge[x] + k] = low[c]
        # Schnee liegt in kleinen Polstern auf den Zweigspitzen
        for n, u in enumerate((-0.86, -0.42, 0.08, 0.50, 0.88)):
            if (n + ti) % 5 == 3 and ti < 4:
                continue
            mx, w = round(u * b), 2 + (n + ti) % 3 + (1 if ti > 2 else 0)
            for x in range(mx - w, mx + w + 1):
                if x not in edge:
                    continue
                y = edge[mx if mx in edge else x] - 4 - (1 if abs(x - mx) < w - 1 else 0) + (1 if abs(x) > b * 0.8 else 0)
                bright = x < b * 0.35
                for k, ch in enumerate(('s' if bright else 'S', 'S' if bright else 'z', 'S' if abs(x - mx) < w - 1 and (x + n) % 3 else None)):
                    if ch and y + k > y0 and P[cx + x, y + k][3]:
                        P[cx + x, y + k] = rgb(ch)
    # Perlenketten, die um den Baum laufen (Gold, jede zweite Perle dunkler)
    for (x0, y0, x1, y1, sag) in GARLAND:
        for x in range(x0, x1 + 1):
            q = (x - x0) / (x1 - x0)
            y = round(y0 + (y1 - y0) * q + sag * 4 * q * (1 - q))
            if P[cx + x, y][3]:
                P[cx + x, y] = rgb(('Y' if x < 2 else 'G') if (x & 1) else 'g')
    # Schneemütze an der Spitze
    for x, y, ch in ((-1, 9, 's'), (0, 8, 's'), (0, 9, 'S'), (-1, 10, 's')):
        P[cx + x, y] = rgb(ch)
    outline(im)
    # Schneedecke am Fuß
    for x in range(-17, 18):
        hgt = 1 if abs(x) > 12 else 2
        for k in range(hgt):
            if P[cx + x, TH - 1 - k][3] == 0 or P[cx + x, TH - 1 - k] == OUT:
                P[cx + x, TH - 1 - k] = rgb('s' if k == hgt - 1 and x < 8 else 'S')
    return im


GARLAND = [(-6, 19, 7, 16, 2), (-11, 30, 12, 26, 3), (-16, 43, 17, 38, 4), (-21, 56, 22, 50, 5), (-25, 68, 25, 63, 4)]

# ---------------- Zwölf Anhänger (je Geschenk kommt einer dazu) ----------------
ORN = {
    'orn_0': ["..G..", ".QRR.", "QQRRr", "RRRRr", ".Rrr."],                       # rote Kugel
    'orn_1': ["VvvvV", ".fHf.", "iHHHi", ".HiH.", "HH.HH"],                       # Lebkuchen-Krümel
    'orn_2': ["..Y..", ".YG..", ".YGg.", "YGGgg", "..k.."],                       # Glocke
    'orn_3': [".iR..", "R..i.", "...R.", "...i.", "...R."],                       # Zuckerstange
    'orn_4': ["..G..", ".cBB.", "cYBYb", "BBBBb", ".Bbb."],                       # blaue Kugel mit Sternen
    'orn_5': ["..c..", "c.i.c", ".iBi.", "c.i.c", "..c.."],                       # Schneeflocke
    'orn_6': ["V...v", "vV.vv", ".HHh.", ".kHk.", ".hRh."],                       # Rentier
    'orn_7': ["..G..", ".mNN.", "mYYYn", "NNNNn", ".Nnn."],                       # grüne Kugel
    'orn_8': ["ee...", ".vVe.", "..vVe", "..v.e", ".v..."],                       # Spitzhacke
    'orn_9': [".Q.R.", "QQRRR", "RiRir", ".RRr.", "..r.."],                       # Lebkuchen-Herz
    'orn_10': [".kkk.", ".rRr.", ".iii.", "ikiki", "iiiSS"],                      # Schneemann
    'orn_11': ["..q..", ".qPp.", "qqPpp", ".Ppp.", "..p.."],                      # Kristall
}

GIFTS = {
    'gift_0': [".YG..YG..", "..YGYG...", "QRRYGRRRr", "RRRYGRRrr", "YYYYGGGGg", "RRRYGRRrr", "RrRYGrRrr", "rrrGgrrrr"],
    'gift_1': ["..iS.iS...", "...iiS....", "cBBBiSBBBb", "BcBBiSBcBb", "BBBBiSBBBb", "BBcBiSBBbb", "bbbbSzbbbb"],
    'gift_2': [".Q...R.", "..QRR..", "mNNRNNn", "NYNRNYn", "NNNRNNn", "RRRRRrr", "NNNRNNn", "NYNRNYn", "NNNRNNn", "nnnrnnn"],
    'gift_3': [".YG.YG.", "..YYG..", "qPPYPPp", "PPqYPPp", "YYYYGGg", "PPPYqPp", "pppGppp"],
}

# Bommelmützen: Spitze fällt nach hinten (Blick nach rechts), dicker Fellrand. unterste Zeile = Stirn
HATS = {}
for i, (d, m, l) in enumerate((('r', 'R', 'Q'), ('n', 'N', 'm'), ('b', 'B', 'c'), ('p', 'P', 'q'))):
    HATS[f'hat_{i}'] = [r.translate(str.maketrans('123', d + m + l)) for r in (
        ".ii.....", "iiS322..", ".S.3222.", "...32221", "iiiiiiiS", "SiSiSiSz")]
    HATS[f'cap_{i}'] = [r.translate(str.maketrans('123', d + m + l)) for r in (
        "ii.....", "iS322..", "..32221", "iiiiiiS")]

SMALL = {
    'wreath': [".5454.", "5YR.24", "4...2R", "4...3Y", "2R..32", ".YRR1.", "..Rr.."],
    'bow': ["5454343", "RQ.R.Rr", ".RRQRr.", ".Rr.rR.", "Rr...rR"],
    'star': ["...Y...", "...Y...", "YYYYYGG", ".YYiGG.", "..YGG..", ".YG.Gg.", ".G...g."],
    'star_dim': ["...G...", "...G...", "GGGGGgg", ".GGGgg.", "..Ggg..", ".Gg.gg.", ".g...g."],
    'drift_0': ["....sss.......", "..ssssssSss...", "sssssSSSSSSSSz"],
    'drift_1': ["...ss.....", "sssssSss..", "ssSSSSSSSz"],
    'drift_2': ["........sss...", ".ss...ssssSS..", "ssssssssSSSSS.", "SssSSSSSSSzzSz"],
    'cane': [".iRi.", "R..Ri", "i..iR", "...Ri", "...iR", "...Ri", "...iR", "...Ri", "...iR", "...Ri", "..sSS"],
}
NO_OUTLINE = {'drift_0', 'drift_1', 'drift_2'}

STAND = [
    "............sss......................",
    "....ssssssssssssSssssssssssSsssssS...",
    "...sRRRsiiisRRRsiiisRRRsiiisRRRrSiiS..",
    "..RRRRiiiiRRRRiiiiRRRRiiiiRRRRiiiSRRr.",
    ".RRRRiiiiRRRRiiiiRRRRiiiiRRRRiiiSSRRrr",
    ".RRRRiiiiRRRRiiiiRRRRiiiiRRRRiiiSSRRrr",
    ".rrrr.SSS.rrrr.SSS.rrrr.SSS.rrrr.SSSrr",
    "..vW...Y....Y....Y....Y....Y....Y..Ww.",
    "..vW...........wwwwwwwwwwwwwwwwwwwwWw.",
    "..vW.wwwwwwwwwwwRiRwwwHwHwwwRiRwwwwWw.",
    "..vWwwvwwwvwwwwRiiiRwHHHHHwRiiiRwwwWw.",
    "..vWwkvwkwvwkwwwRiRwwwHHHwwwRiRwwwwWw.",
    "..vWwRQRwNmNwwwwwRwwwwwHwwwwwRwwwwwWw.",
    "..vWwRRrwNNnwwwwwwwwwwwwwwwwwwwwwwwWw.",
    "..vWwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwWw.",
    "..vWwwwwKKKKKKwwwwwwwwwwwwwwwwHhwwwWw.",
    "..vWwweKRRQRRRKewwwwiSwiSwiSwHiHhwwWw.",
    "..vWwwwKeKKKKKkwwwwRQRRQRRQRwHHhHhwWw.",
    "..vWwwwKKeKKKkkwwwwRRrRRrRRrwHhHhhwWw.",
    ".VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVv",
    ".vvWvvvvWvvvvWvvvvWvvvvWvvvvWvvvvWvvWw",
    "..RRRRiiiiRRRRiiiiRRRRiiiiRRRRiiiiRr..",
    "..vrrvvSSvvrrvvSSvvrrvvSSvvrrvvSSvrw..",
    "..vWvvvvvWvvvvvvWvvvvvvWvvvvvWvvvvWw..",
    "..vWvvvVvWvvYvvvWvvYvvvWvvVvvWvvvvWw..",
    "..vWWWWWWwWWWWWWwWWWWWWwWWWWWwWWWWWw..",
    "..vWvvvvvWvVvvvvWvvvvVvWvvvvvWvvVvWw..",
    "..Wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww..",
]


# Runde 49: Bescherung und Silvester (28x28, unten bündig)
MOMENT = {
    'sack': [
        "......QR....Yg......",
        "....sQRRR..YGg.cb...",
        "...ssSRYYR.HHhcBBb..",
        "...HHWRRr.HkHkhBb...",
        "....HHWWHHHHHhhW....",
        ".....YGYYGGYGggw....",
        "......HYGgGHgW......",
        ".....fHHWYgHHHWw....",
        "....fHHHHWHHWHHWw...",
        "...fHHHHHHWHHHWHWw..",
        "..fHHfHHRRQRRHHHWWw.",
        "..fHHHHRRQiQRRHHHWw.",
        ".fHHHHHRQiiiQRHHWHWw",
        ".fHWHHHRRQiQRRHHHHWw",
        ".fHHHHHHRRQRRHHHHWWw",
        ".HHHHHWHHHHHHHHWHHWw",
        ".HHHWHHHHHHHWHHHHWWw",
        "..HHHHHHHWHHHHHHWWw.",
        "..WHHWHHHHHHHWHWWww.",
        "...WWWWWWWWWWWWWww..",
        "ssSssssSssssSSssSSSz",
    ],
    'kiste': [
        "....Q.......c.......",
        "...QRr..Y..cBb..q...",
        "...RRr.YGg.BBb.qPp..",
        "...iSi.GGg.iSi.PPp..",
        "...RRr.iSi.BBb.iSi..",
        "...iSi.GGg.iSi.PPp..",
        "...RRr.iSi.BBb.iSi..",
        "...iSi.GGg.iSi.PPp..",
        "....v..iSi..v..iSi..",
        "....v...v...v...v...",
        ".VVVVVVVVVVVVVVVVVv.",
        ".vWvvWvvvvWvvvWvvWw.",
        ".vWvvvvvYvvvvvvvvWw.",
        ".vWWWWWYYGWWWWWWWWw.",
        ".VVVVYYYiGGgVVVVVVv.",
        ".vWvvvYiGGgvvvvWvWw.",
        ".vWvvvYGvGgvvvvvvWw.",
        ".vWvvvGvvvgvWvvvvWw.",
        ".WwwwwwwwwwwwwwwwWw.",
        "ssSsssSSssssSssSSSSz",
    ],
    'lok': [
        ".RRRRr..Yg",
        ".vcbW...Rr",
        ".vcbWQRRRr",
        ".vWWWRRRRr",
        "GGGGGGGGGg",
        ".kKk..kKk.",
    ],
    'wagen_0': ["..Q..mN.", ".QRrmNNn", "vVVVVVVW", "vvYvvYvW", "WwwwwwwW", ".kKkkKk."],
    'wagen_1': [".cB.HHh.", "cBBbHkHk", "vVVVVVVW", "vvRvvRvW", "WwwwwwwW", ".kKkkKk."],
    'schwein': [
        ".q.......q..",
        ".qqqqqqqqPN.",
        "qqkqqkqqPnmN",
        "qqqqqqqqPPN.",
        "qqPkPkqqPPPp",
        "qqqPPqqPPPPp",
        ".qRRRRRPPPp.",
        ".qPPYGPPPPp.",
        "..Pp..PPpp..",
        "..pp...pp...",
    ],
}


def sheet(frames, fw, fh):
    im = Image.new('RGBA', (fw * len(frames), fh))
    for i, f in enumerate(frames.values()):
        im.paste(f, (i * fw, 0))
    return (im, fw, fh, {k: {'frames': [i], 'fps': 0} for i, k in enumerate(frames)})


def add_winterfest(sheets):
    fr = {}
    for tab in (ORN, GIFTS, HATS, SMALL):
        for k, rows in tab.items():
            fr[k] = art(rows, dy=0 if k in NO_OUTLINE or k == 'cane' else 1, ol=k not in NO_OUTLINE)
    sheets['winter'] = sheet(fr, 16, 16)
    sheets['winter_tree'] = sheet({'tree': tree()}, TW, TH)
    sheets['winter_stand'] = sheet({'stand': art(STAND, 44, 32)}, 44, 32)
    sheets['winter_moment'] = sheet({k: art(r, 28, 28, dy=1 if k not in ('sack', 'kiste') else 0) for k, r in MOMENT.items()}, 28, 28)


if __name__ == '__main__':
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
    sheets = {}
    add_winterfest(sheets)
    path = os.path.join(root, 'sprites.json')
    with open(path) as f:
        man = json.load(f)
    for name, (img, fw, fh, anims) in sheets.items():
        img.save(os.path.join(root, 'sprites', name + '.png'))
        man['sprites'][name] = {'file': f'sprites/{name}.png', 'frameW': fw, 'frameH': fh, 'frames': img.width // fw, 'animations': anims}
    with open(path, 'w') as f:
        json.dump(man, f, indent=2)
        f.write('\n')
