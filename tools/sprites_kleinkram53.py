"""Runde 53, Paket 6 (STIL.md): kleine Dinge ohne dunklen Rand.
Käfig vor dem Freilegen, Flatter-Flügel, Powerups, Seil, Fach-Feuer und das alte Sheet `animal`.
Gleiche Namen und Bildzahl; Rahmen darf rundum wachsen, weil das Spiel überall mittig zeichnet.
Vorschau alt gegen neu: python3 tools/sprites_kleinkram53.py <alte assets> <bild.png>"""
from PIL import Image

OUT = (18, 12, 28, 255)                                     # #120c1c
CREME = (255, 242, 200, 255)


def hx(s):
    return (int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16), 255)


def streifen(fr):
    im = Image.new("RGBA", (fr[0].width * len(fr), fr[0].height), (0, 0, 0, 0))
    for i, f in enumerate(fr):
        im.paste(f, (i * f.width, 0))
    return im


def bilder(sheet):
    img, fw, fh, _ = sheet
    return [img.crop((x, 0, x + fw, fh)) for x in range(0, img.width, fw)]


def folge(a):
    return a["frames"] if isinstance(a, dict) else a[0]


def groesser(im, rx, ry):
    n = Image.new("RGBA", (im.width + 2 * rx, im.height + 2 * ry), (0, 0, 0, 0))
    n.paste(im, (rx, ry))
    return n


def aussen(im, teil=None):
    """Alle durchsichtigen Pixel, die vom Bildrand aus erreichbar sind (Innenlöcher zählen nicht)."""
    w, h = im.size
    p = im.load()
    voll = (lambda x, y: (x, y) in teil) if teil is not None else (lambda x, y: p[x, y][3] > 0)
    st = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    da = set()
    while st:
        x, y = st.pop()
        if (x, y) in da or not (0 <= x < w and 0 <= y < h) or voll(x, y):
            continue
        da.add((x, y))
        st += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return da


def rand(im, teil=None):
    """1 Pixel dunkler Rand außen um das Bild (bzw. nur um die Pixel in `teil`)."""
    w, h = im.size
    p = im.load()
    voll = teil if teil is not None else {(x, y) for x in range(w) for y in range(h) if p[x, y][3]}
    ziel = [(x, y) for x, y in aussen(im, voll) if any((x + a, y + b) in voll for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for q in ziel:
        im.putpixel(q, OUT)
    return im


def groesstes(im):
    """Größter zusammenhängender Teil (8 Nachbarn), lose Funken bleiben draußen."""
    w, h = im.size
    p = im.load()
    rest = {(x, y) for x in range(w) for y in range(h) if p[x, y][3]}
    best = set()
    while rest:
        st, t = [rest.pop()], set()
        while st:
            q = st.pop()
            t.add(q)
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    n = (q[0] + a, q[1] + b)
                    if n in rest:
                        rest.discard(n)
                        st.append(n)
        best = max(best, t, key=len)
    return best


# ---------------- Käfig ----------------
def kaefig(im, leer):
    n = groesser(im, 1, 1)
    p = n.load()
    for y in range(3, 15):                                  # hinter den Stäben ist es dunkel, Stäbe setzen sich ab
        for x in range(2, 16):
            if p[x, y][3] == 0 and not (leer and 8 <= x <= 11 and 4 <= y <= 13):
                p[x, y] = OUT
    for x in range(2, 16):                                  # Schatten unter dem oberen Balken
        c = p[x, 3]
        p[x, 3] = tuple(int(v * .62) for v in c[:3]) + (c[3],)
    return rand(n)


# ---------------- Flügel ----------------
FEDER = {"k": OUT, "h": CREME, "w": hx("#e2d6ec"), "v": hx("#b3a2cf"), "d": hx("#7d6ba6"), "s": hx("#54457c")}
FLUEGEL = {
    "up": ["..kkk.....",
           ".khhvk....",
           ".kwhwvk...",
           "..kwhwvk..",
           ".kkvwhwvk.",
           ".kwkdvwwvk",
           "..kvkdvvdk",
           "...kkkddsk",
           "......kkk."],
    "mid": ["..........",
            ".kkkkk....",
            "khhhwwkkk.",
            "kvwhhwwwvk",
            ".kkvwwwvdk",
            ".kwkvvvddk",
            "..kvkkddsk",
            "...kk.kkk.",
            ".........."],
    "down": ["..........",
             "......kkk.",
             "...kkkwwvk",
             ".kkwhhwwdk",
             "khhhwwvvdk",
             "kwwvkvddsk",
             ".kkwkkdsk.",
             "..kvk.kk..",
             "...k......"],
    "glide": ["kkk.......",
              "khhkkk....",
              "kvwhhwkkk.",
              ".kvwhhwwvk",
              "..kkvwwvdk",
              "..kwkkvddk",
              "...kvk.ksk",
              "....k...k.",
              ".........."],
}


def fluegel(pose, tiefer=0):
    n = Image.new("RGBA", (28, 14), (0, 0, 0, 0))
    q = Image.new("RGBA", (10, 9), (0, 0, 0, 0))
    for y, z in enumerate(FLUEGEL[pose]):
        for x, c in enumerate(z):
            if c != ".":
                q.putpixel((x, y), FEDER[c])
    n.paste(q, (2, 3 + tiefer), q)
    m = q.transpose(Image.FLIP_LEFT_RIGHT)
    n.paste(m, (16, 3 + tiefer), m)
    return n


# ---------------- Powerups ----------------
def powerup(im):
    n = groesser(im, 1, 1)
    kern = groesstes(n)
    p = n.load()
    xs, ys = [q[0] for q in kern], [q[1] for q in kern]
    mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    r = max(max(xs) - mx, max(ys) - my)
    draussen = aussen(n, kern)
    ring = {q for q in kern if any((q[0] + a, q[1] + b) in draussen for a in (-1, 0, 1) for b in (-1, 0, 1))}
    for x, y in ring:                                       # Ring als Metall-Reif: Licht oben links, Schatten unten rechts
        l = ((mx - x) + (my - y)) / r
        c = p[x, y][:3]
        if max(c) < 130:
            continue
        if l > .75:
            c = tuple(int(v + (w - v) * .45) for v, w in zip(c, CREME))
        elif l < -.2:
            f = .74 if l > -.9 else .56
            c = tuple(int(v * f + w * (1 - f) * .5) for v, w in zip(c, (70, 40, 110)))
        p[x, y] = c + (255,)
    for x in range(n.width):                                # dunkles Glas dahinter in drei Tönen
        for y in range(n.height):
            if (x, y) in draussen or p[x, y][3] > 200 or (x, y) in ring:
                continue
            d = ((x - mx) + (y - my)) / r
            p[x, y] = hx("#3d2a5c" if d < -.55 else "#2e1f48" if d < .35 else "#221636")
    for x, y in draussen:                                   # lose Funken warm statt weiß
        if p[x, y][3] and min(p[x, y][:3]) > 215:
            p[x, y] = CREME
    return rand(n, {q for q in ((x, y) for x in range(n.width) for y in range(n.height)) if q not in draussen})


def platzen(i, im):
    n = groesser(im, 1, 1)
    p = n.load()
    for x in range(n.width):
        for y in range(n.height):
            if p[x, y][3] and min(p[x, y][:3]) > 215:
                p[x, y] = hx("#ffd98a") if i < 2 else CREME
    if i > 1:
        return n
    t = groesstes(n)
    mx, my = sum(q[0] for q in t) / len(t), sum(q[1] for q in t) / len(t)
    for x, y in t:                                          # kein weißer Blitz: warmer Funkenball mit Licht und Schatten
        l = (mx - x) + (my - y)
        p[x, y] = CREME if 1 < l < 4 else hx("#ffd98a") if l > -1 else hx("#f0a848") if l > -3.5 else hx("#b8662e")
    return rand(n, t) if i == 0 else n


# ---------------- Seil ----------------
def seil():
    f = [hx(c) for c in ("#e0b478", "#b98650", "#8a5c36", "#5c3a26")]
    n = Image.new("RGBA", (5, 16), (0, 0, 0, 0))
    for y in range(16):                                     # gedrehte Stränge, alle 4 Pixel, läuft nahtlos weiter
        n.putpixel((0, y), OUT)
        n.putpixel((4, y), OUT)
        for x in range(3):
            n.putpixel((x + 1, y), f[((3, 1, 0, 1), (2, 3, 1, 0), (2, 2, 3, 1))[x][y % 4]])
    return n


# ---------------- Fach-Feuer ----------------
HOEHE = [                                                   # Höhe der Flamme je Spalte (14 Spalten), drei Zungen
    [3, 5, 8, 6, 5, 7, 10, 12, 9, 6, 5, 8, 6, 3],
    [3, 6, 9, 7, 5, 6, 9, 11, 13, 9, 5, 6, 7, 4],
    [4, 7, 6, 5, 6, 9, 12, 10, 7, 6, 7, 9, 5, 3],
    [3, 5, 7, 9, 6, 7, 11, 9, 7, 5, 6, 10, 7, 4],
]
FUNKEN = [[(3, 3), (11, 4)], [(4, 2), (12, 5)], [(2, 5), (9, 1)], [(5, 3), (13, 2)]]
GLUT = [hx(c) for c in ("#a8283a", "#e2502e", "#f58a34", "#ffbf4e", "#ffe28c", "#fff2c8")]


def feuer(i):
    n = Image.new("RGBA", (18, 18), (0, 0, 0, 0))
    voll = {(x + 2, 16 - y) for x, h in enumerate(HOEHE[i]) for y in range(h)}
    tief = {}
    for x, y in voll:                                       # Abstand zur Außenkante, nach unten offen
        d = 1
        while all((x + a, y + b) in voll or y + b > 16 for a in range(-d, d + 1) for b in range(-d, d + 1) if abs(a) + abs(b) <= d):
            d += 1
            if d > 6:
                break
        tief[(x, y)] = d
    for (x, y), d in tief.items():
        t = min(5, d - 1 + (1 if y > 13 and 4 < x < 14 and d > 1 else 0))
        n.putpixel((x, y), GLUT[t])
    rand(n, voll)
    for x, y in FUNKEN[i]:
        if n.getpixel((x + 1, y))[3] == 0:
            n.putpixel((x + 1, y), hx("#ffbf4e"))
    return n


# ---------------- Altes Tier-Sheet ----------------
def tiere(sheets):
    """Sichtbar ist nur noch das Fohlen vor dem Planwagen, die übrigen Namen sind Rückfall: alle Bilder aus tier_<id>."""
    img, fw, fh, alt = sheets["animal"]
    fr, an, ruhe = [], {}, {}

    def holen(idd, name):
        s = sheets["tier_" + idd]
        b = bilder(s)
        return [b[k].crop((4, 9, 36, 45)) for k in folge(s[3][name])]   # Füße 9 Pixel unter der Mitte, wie bisher

    for k, v in alt.items():
        idd = k.split("_")[0]
        fps = v["fps"] if isinstance(v, dict) else v[1]
        if idd == "fohlen":
            neu = holen(idd, k)
            an[k] = {"frames": list(range(len(fr), len(fr) + len(neu))), "fps": fps}
            fr += neu
        else:
            if idd not in ruhe:
                ruhe[idd] = len(fr)
                fr.append(holen(idd, idd + "_idle")[0])
            an[k] = {"frames": [ruhe[idd]], "fps": 1}
    sheets["animal"] = (streifen(fr), 32, 36, an)


def add_kleinkram53(sheets):
    an = sheets["cage"][3]
    leer = set(folge(an["cage_empty"]))
    sheets["cage"] = (streifen([kaefig(b, i in leer) for i, b in enumerate(bilder(sheets["cage"]))]), 18, 18, an)
    sheets["kwings"] = (streifen([fluegel("up"), fluegel("mid"), fluegel("down", 1), fluegel("mid"), fluegel("glide"), fluegel("glide", 1)]), 28, 14, sheets["kwings"][3])
    an = sheets["powerup"][3]
    pop = folge(an["pop"])
    sheets["powerup"] = (streifen([platzen(pop.index(i), b) if i in pop else powerup(b) for i, b in enumerate(bilder(sheets["powerup"]))]), 18, 18, an)
    sheets["rope"] = (seil(), 5, 16, sheets["rope"][3])
    sheets["bin_fire"] = (streifen([feuer(i) for i in range(4)]), 18, 18, sheets["bin_fire"][3])
    tiere(sheets)


if __name__ == "__main__":
    import json
    import sys
    A = sys.argv[1]
    d = json.load(open(A + "/sprites.json"))["sprites"]
    sh = {k: (Image.open(f"{A}/{d[k]['file']}").convert("RGBA"), d[k]["frameW"], d[k]["frameH"], d[k]["animations"])
          for k in d if k in ("cage", "kwings", "powerup", "rope", "bin_fire", "animal") or k.startswith("tier_")}
    alt = dict(sh)
    add_kleinkram53(sh)
    Z, W = 7, 1900
    im = Image.new("RGB", (W, 2400), (58, 44, 70))
    y = 6
    for k, wahl in (("cage", [0, 1, 6]), ("kwings", range(6)), ("powerup", [0, 7, 13, 19, 25, 31, 36, 37, 38, 39]), ("rope", [0] * 3), ("bin_fire", range(4)), ("animal", None)):
        for s in (alt, sh):
            b = bilder(s[k])
            w = wahl if wahl is not None else folge(s[k][3]["fohlen_idle"])[:2] + folge(s[k][3]["fohlen_walk"])
            x = 6
            for i in w:
                q = b[i].resize((b[i].width * Z, b[i].height * Z), 0)
                im.paste(q, (x, y), q)
                x += q.width + 8
            y += b[0].height * Z + 6
    im.crop((0, 0, W, min(2400, y))).save(sys.argv[2])
