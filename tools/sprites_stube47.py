"""Runde 47: Kleinmöbel der Spielstube neu gemalt (Sheet `stube`, 48x40, gleiche Namen und Lage):
Los-Bude mit Theke, Stehlampe, Pflanze, Wandregal und die vier Plakate. Vorher glatte Flächen in einer Farbe.
"""
from mal47 import OUT, Bild, hsh, ramp
from sprites_statue47 import MAT

HOLZ = ramp("#2a1710", "#42261a", "#5f3825", "#7f4e31", "#a06a42", "#c08a58", "#dcae7c")
MESS = MAT["gold"]
STAHL = ramp("#242038", "#3d3856", "#5f5980", "#8780a8", "#b4adce")
PINK = ramp("#4a1238", "#7a2056", "#a83478", "#cc5096", "#e67cb2")
CREME = ramp("#5e4a52", "#8a7270", "#b09a8a", "#cdb9a2", "#e2d1b8")
BLATT = ramp("#12282a", "#1d4038", "#2c5c48", "#3f7d58", "#62a06a", "#94c684")
TON = ramp("#3a1614", "#5e2720", "#883e2c", "#ae573a", "#cf7a50", "#e8a476")
FARBE = {
    "p": ramp("#5c1c46", "#a8347c", "#dc62a6", "#f4a4cc"), "t": ramp("#14484e", "#24828a", "#4cbcb8", "#a0e6d8"),
    "g": ramp("#6a4214", "#b47a24", "#e8b244", "#ffe08e"), "l": ramp("#33245e", "#6446a4", "#9270d0", "#c6aaf0"),
    "h": ramp("#1c4a2a", "#348a48", "#5cbc66", "#a8e69a"),
}


def leer():
    return Bild(48, 40)


def brett(b, x0, y0, x1, y1, base=4, seed=0):
    """waagerechtes Brett: Lichtkante, Maserung, Schattenkante"""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = base + (1 if y == y0 else -1 if y == y1 and y1 > y0 else 0) - (1 if x > x0 + (x1 - x0) * .72 else 0)
            if y > y0 and hsh(x // 3, y, seed) < .22:
                i -= 1
            b.px(x, y, HOLZ[max(0, min(6, i))])


def dielen(b, x0, y0, x1, y1, w, base=3, seed=0):
    """senkrechte Dielen mit Fuge, Lichtkante, Maserung und Astloch"""
    for x in range(x0, x1 + 1):
        k, d = divmod(x - x0, w)
        for y in range(y0, y1 + 1):
            i = base + (1 if d == 1 else 0) - (1 if x > x0 + (x1 - x0) * .7 else 0)
            if d == 0:
                i = base - 2
            elif hsh(x, (y + k * 3) // 4, seed) < .2:
                i -= 1
            if y >= y1 - 1:
                i -= 1
            b.px(x, y, HOLZ[max(0, min(6, i))])


def beutel(b, x, y, f):
    """Los-Tütchen 4x5 mit Knick oben und Glanz"""
    r = FARBE[f]
    b.rows(x, y, ["3221", "0110", "3221", "2211", "1100"], {str(i): r[i] for i in range(4)})


def theke(b):
    """Theke ab y 26 mit Schild, Losstapel"""
    s = leer()
    dielen(s, 6, 29, 41, 39, 5, 3, 7)
    for x in range(6, 42):
        s.px(x, 29, HOLZ[1])
    brett(s, 5, 26, 42, 28, 4, 3)
    for x in (6, 41):
        for y in range(30, 40):
            s.px(x, y, HOLZ[4 if x == 6 else 1])
    # Schild mit goldenem Los
    s.rect(16, 31, 31, 37, OUT)
    for x in range(17, 31):
        for y in range(32, 37):
            t = (x - 17) / 13
            s.px(x, y, CREME[(4 if t < .55 else 3) - (1 if y == 36 else 0)])
        s.px(x, 31, MESS[5 if x < 26 else 4]); s.px(x, 37, MESS[2 if x < 26 else 1])
    for y in range(32, 37):
        s.px(16, y, MESS[4]); s.px(31, y, MESS[2])
    s.rows(21, 32, ["..4..", ".454.", "45553", ".343.", ".3.2."], {"2": MESS[1], "3": MESS[2], "4": MESS[3], "5": MESS[4]})
    for x in (18, 28):
        s.px(x, 34, PINK[2]); s.px(x + 1, 34, PINK[3]); s.px(x, 35, PINK[1])
    # Losstapel und Klingel auf der Theke
    s.rows(8, 23, ["44433", "4p433", "22221"], {"4": CREME[4], "3": CREME[3], "2": CREME[2], "1": CREME[1], "p": PINK[3]})
    s.rows(36, 24, [".5..", "4532"], {"5": MESS[5], "4": MESS[4], "3": MESS[3], "2": MESS[2]})
    s.umriss()
    b.drauf(s, 0, 0)


def kiosk(vorn=False):
    b = leer()
    if vorn:
        theke(b)
        return b.im
    s = leer()
    dielen(s, 8, 9, 40, 28, 6, 1, 3)
    # weicher Schatten unter dem Dach
    for x in range(8, 41):
        for y in (9, 10, 11):
            s.px(x, y, HOLZ[0])
    for k, (y, fs, x0) in enumerate(((17, "pgltph", 9), (24, "hlgpt", 14))):
        for i, f in enumerate(fs):
            if x0 + i * 5 + 3 < 38:
                beutel(s, x0 + i * 5 + 1, y - 5, f)
        brett(s, 8, y, 39, y, 4, k)
        s.rect(8, y + 1, 39, y + 1, HOLZ[0])
    for x in (6, 40):                       # Pfosten
        for y in range(9, 28):
            s.px(x, y, HOLZ[5 if x == 6 else 3]); s.px(x + 1, y, HOLZ[3 if x == 6 else 1])
    s.umriss()
    b.drauf(s, 0, 0)
    theke(b)
    # Markise: Bahnen mit Wölbung, Falten und gebogten Enden
    m = leer()
    for x in range(5, 43):
        k, d = divmod(x - 5, 4)
        r = PINK if k % 2 == 0 else CREME
        end = 9 + (1 if d in (1, 2) else 0)
        for y in range(2, end + 1):
            i = 3 if y < 4 else 4 if y < 6 else 3 if y < 8 else 2
            if d == 3:
                i -= 1
            if d == 0 and y < 8:
                i = min(4, i + (1 if y > 2 else 0))
            if x > 33:
                i -= 1
            if y == 8:
                i = 1
            m.px(x, y, r[max(0, i)])
    for x in range(5, 43):
        m.px(x, 1, MESS[4 if x < 30 else 3] if x % 4 else MESS[5])
    m.umriss()
    b.drauf(m, 0, 0)
    return b.im


def stehlampe():
    b = leer()
    SCH = ramp("#6e2a20", "#a8452a", "#d8703a", "#f0a04e", "#fac878", "#fde6b0")
    for y in range(13, 36):
        b.px(23, y, MESS[4 if y % 7 else 5]); b.px(24, y, MESS[2 if y % 7 else 3])
    for y in (18, 27):                      # gedrechselte Knöpfe
        b.px(22, y, MESS[4]); b.px(23, y, MESS[6]); b.px(24, y, MESS[3]); b.px(25, y, MESS[1])
        b.px(23, y + 1, MESS[3]); b.px(24, y + 1, MESS[1])
    for i, (x0, x1) in enumerate(((21, 26), (19, 28), (18, 29))):   # Fuß
        for x in range(x0, x1 + 1):
            t = (x - x0) / (x1 - x0)
            b.px(x, 37 + i, MESS[(5 if i == 0 else 4 if i == 1 else 2) - (0 if t < .5 else 1 if t < .8 else 2)])
    b.px(23, 36, MESS[4]); b.px(24, 36, MESS[2])
    # Schirm mit Falten: unten am hellsten, wo das Licht herauskommt
    for y in range(3, 12):
        h = 4 + (y - 3) * .42
        for x in range(int(24 - h), int(24 + h)):
            t = (x - 24 + h) / (2 * h)
            i = 1 + (y - 3) * .38 + (.8 if .2 < t < .6 else 0) - (1 if t > .85 else 0) - (.7 if (x + (y // 4)) % 3 == 0 else 0)
            b.px(x, y, SCH[max(0, min(5, int(i)))])
    for x in range(21, 27):
        b.px(x, 2, MESS[4 if x < 24 else 2])
    b.px(23, 1, MESS[5]); b.px(24, 1, MESS[3])
    for x in range(17, 31):                 # Borte und Fransen
        b.px(x, 12, MESS[5 if x < 25 else 4])
        if x % 2:
            b.px(x, 13, MESS[3])
    b.umriss()
    return b.im


def pflanze():
    b = leer()
    # Blätter: lange gebogene Wedel aus der Mitte
    wedel = [(-8, -7, 1), (8, -8, 0), (-4, -13, 2), (5, -12, 1), (0, -15, 3), (-9, -1, 0), (9, -2, 0), (-6, -4, 2), (6, -5, 1)]
    for n, (dx, dy, l) in enumerate(wedel):
        s = leer()
        for k in range(16):
            t = k / 15
            x, y = 24 + dx * t, 30 + dy * t * (1.55 - .55 * t) - 1 + max(0, t - .7) * 6 * (abs(dx) > 5)
            w = 1.9 * (1 - abs(t - .45) * 1.5)
            for o in range(-3, 4):
                if abs(o) <= max(.4, w):
                    i = 2 + l * .6 + (1.1 if o < 0 else -.6) + (.5 if k % 3 == 0 else 0) - (1 - t) * 1.2
                    px, py = (x, y + o) if abs(dx) > 5 else (x + o, y)
                    s.px(int(px), int(py), BLATT[max(0, min(5, int(i)))])
            s.px(int(x), int(y), BLATT[max(1, min(5, 3 + l // 2 - (k % 2)))])
        s.umriss(BLATT[0]) if n < 8 else s.umriss()
        b.drauf(s, 0, 0)
    q = leer()
    for y in range(30, 40):                 # bauchiger Topf mit Zickzack-Band
        h = 5.4 if y > 31 else 6.5
        h -= max(0, y - 36) * .5
        for x in range(int(24 - h), int(24 + h)):
            t = (x - 24 + h) / (2 * h)
            i = 4 if t < .3 else 3 if t < .6 else 2 if t < .85 else 1
            if y == 30:
                i += 1
            if y == 32:
                i = 1
            if y in (34, 35) and (x + (y == 35) * 2) % 4 < 2:
                i = min(5, i + 1)
            if hsh(x, y, 4) < .08:
                i -= 1
            q.px(x, y, TON[max(0, i)])
    q.umriss()
    b.drauf(q, 0, 0)
    b.umriss()
    return b.im


def regal():
    b = leer()
    # Pokal
    b.rows(9, 24, [
        ".6555443.", "655554432", "4.55443.2", ".4554432.", "..54432..", "...443...", "....3....", "...542...", "..hhhii..", ".hhhiiij."],
        {"6": MESS[6], "5": MESS[5], "4": MESS[4], "3": MESS[3], "2": MESS[1], "h": STAHL[3], "i": STAHL[2], "j": STAHL[1]})
    b.px(12, 26, PINK[2]); b.px(13, 26, PINK[3]); b.px(13, 27, PINK[2])
    # Bücher, zwei Würfel, Glas mit Klee
    for x, hh, f in ((20, 8, "l"), (22, 7, "t"), (24, 8, "p")):
        for y in range(34 - hh, 34):
            b.px(x, y, FARBE[f][2 if y > 34 - hh else 3]); b.px(x + 1, y, FARBE[f][1])
        b.px(x, 36 - hh, MESS[4]); b.px(x + 1, 36 - hh, MESS[2]); b.px(x, 32, MESS[4]); b.px(x + 1, 32, MESS[2])
    b.rows(27, 29, ["44443", "4o433", "44433", "433o2", "33322"], {"4": CREME[4], "3": CREME[3], "2": CREME[1], "o": OUT})
    b.rows(33, 24, [
        ".hhhg.", "gwwwwg", "w.44.v", "w4543v", "w.33.v", "w.k..v", "wkkkkv", "wkjjjv", "wjjjiv", ".vvvv."],
        {"h": HOLZ[5], "g": HOLZ[3], "w": STAHL[4], "v": STAHL[2], "4": BLATT[4], "5": BLATT[5], "3": BLATT[3], "k": TON[3], "j": TON[2], "i": TON[1], ".": "#1f2c3c"})
    for y in range(24, 34):
        for x in range(34, 38):
            if b.has(x, y) is False:
                b.px(x, y, "#1c2434")
    s = leer()
    brett(s, 6, 34, 41, 36, 4, 9)
    for x in (9, 36):                       # geschwungene Winkel
        s.rows(x, 37, ["443", "43.", "3.."] if x == 9 else ["332", ".32", "..2"], {"4": MESS[4], "3": MESS[3], "2": MESS[1]})
    s.umriss()
    b.umriss(); b.drauf(s, 0, 0)
    return b.im


def plakat(motiv):
    """18x22 bei (15,18): geschnitzter Goldrahmen, innen 14x18 mit Verlauf und Motiv"""
    b = leer()
    x0, y0, x1, y1 = 15, 18, 32, 39
    b.rect(x0, y0, x1, y1, OUT)
    for x in range(x0 + 1, x1):
        for y in range(y0 + 1, y1):
            e = min(x - x0, y - y0, x1 - x, y1 - y)
            if e == 1:
                k = 5 if (y == y0 + 1 or x == x0 + 1) else 2
                b.px(x, y, MESS[k - ((x + y) % 3 == 0)])
            elif e == 2:
                b.px(x, y, MESS[1] if (y == y0 + 2 or x == x0 + 2) else MESS[3])
    for x, y in ((x0 + 1, y0 + 1), (x1 - 1, y0 + 1), (x0 + 1, y1 - 1), (x1 - 1, y1 - 1)):
        b.px(x, y, MESS[6])
    F = {"777": ramp("#1c1038", "#2a1852", "#3c246e", "#523488"), "klee": ramp("#0c2624", "#123a30", "#1b4e3c", "#28664a"),
         "karte": ramp("#2a0c28", "#421338", "#5c1d4a", "#782c5c"), "wuerfel": ramp("#0c2434", "#12384c", "#1b4e62", "#286a7a")}[motiv]
    cx, cy = 23.5, 28
    for x in range(x0 + 3, x1 - 2):
        for y in range(y0 + 3, y1 - 2):
            d = ((x - cx) / 7) ** 2 + ((y - cy) / 9) ** 2
            i = 3 if d < .3 else 2 if d < .75 else 1
            if (x + y) % 2 and (.24 < d < .3 or .66 < d < .75):
                i -= 1
            if y == y0 + 3:
                i = 0
            b.px(x, y, F[i])
    s = leer()
    if motiv == "777":
        R = ramp("#5a161c", "#b03a30", "#e8663e", "#ffb070")
        for x, y in ((18, 25), (22, 24), (26, 25)):
            for dx, dy, r in ((0, 0, R),):
                s.rows(x + dx, y + dy, ["332", "..2", ".21", ".2.", ".1."], {str(i): (r[i] if r else OUT) for i in range(4)})
        s.rows(19, 32, [".4....4.", "454..454", ".3....3."], {"5": MESS[6], "4": MESS[4], "3": MESS[3]})
        for x in range(19, 29):
            s.px(x, 35, MESS[4 if x < 25 else 3]); s.px(x, 23 if x in (19, 28) else 22, MESS[4 if x < 25 else 3])
    elif motiv == "klee":
        G = ramp("#0a1c1a", "#1f6a3c", "#35944c", "#58bc62", "#92dc84")
        q = leer()
        q.rows(18, 22, ["...44.33...", "...44333...", "...34332...", ".44.333.33.", "4444.3.3332", "44433233322", "33332123222", ".33.221.22.",
                        "...332222..", "...33222...", "...32.21...", ".....1.....", ".....21....", "......2...."],
               {str(i): G[i] for i in range(1, 5)})
        q.umriss(G[0]); s.drauf(q, 0, 0)
        for x, y in ((20, 35), (28, 34)):
            s.px(x, y, MESS[5]); s.px(x, y + 1, MESS[3])
    elif motiv == "karte":
        for dx, dy, h in ((3, 2, 0), (0, 0, 1)):   # zwei Karten übereinander
            s.rect(18 + dx, 22 + dy, 26 + dx, 34 + dy, OUT)
            for y in range(11):
                for x in range(7):
                    s.px(19 + dx + x, 23 + dy + y, CREME[(4 if h else 2) - (1 if x > 4 or y > 8 else 0)])
        s.rows(20, 26, ["23.32", "34332", "23321", ".221.", "..1.."], {str(i): PINK[i] for i in range(5)})
        s.px(19, 23, PINK[2]); s.px(19, 24, PINK[1]); s.px(25, 33, PINK[2]); s.px(25, 32, PINK[1])
    else:
        def w(x, y, r, augen):
            q = leer()
            q.rows(x, y, [".4433.", "444333"], {str(i): r[i] for i in range(5)})   # Oberseite
            for j in range(5):
                for i in range(6):
                    q.px(x + i, y + 2 + j, r[1 if i == 5 or j == 4 else 3 if i < 3 and j < 3 else 2])
            for i, j in augen:
                q.px(x + i, y + 2 + j, OUT)
            q.umriss(); s.drauf(q, 0, 0)
        w(19, 22, CREME, ((1, 0), (2, 2), (4, 3)))
        w(22, 29, PINK, ((1, 0), (4, 0), (1, 3), (4, 3)))
        for x, y in ((27, 24), (19, 32)):
            s.px(x, y, FARBE["t"][3]); s.px(x, y + 1, FARBE["t"][1])
    for x in range(x0 + 3, x1 - 2):         # das Motiv bleibt im Rahmen
        for y in range(y0 + 3, y1 - 2):
            if s.has(x, y):
                b.px(x, y, s.p[x, y])
    return b.im


def add_stube47(sheets):
    from sprites_detail42 import replace_frames
    replace_frames(sheets, "stube", {"kiosk": kiosk(), "kiosk_front": kiosk(True), "floorlamp": stehlampe(), "plant": pflanze(), "shelf": regal(),
                                     "poster_777": plakat("777"), "poster_klee": plakat("klee"), "poster_karte": plakat("karte"), "poster_wuerfel": plakat("wuerfel")})
