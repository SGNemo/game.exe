"""Runde 48: Grabwurm (ab dem 2. Kernbruch) und Bilder der Stollenkarte (ab dem 4. Kernbruch).
`wurm` (24x24): je Art (jung, stein, zahnrad, glibber) Kopf seitlich/oben/unten mit offenem und geschlossenem Maul,
Ruhe-Bilder (Kopf schaut aus dem Boden, blinzelt, kaut), Körperringe und Schwanz.
`karte_icon` (26x26): Orte der Karte und die Geschenke der Kernbrüche.
"""
from mal47 import OUT, Bild, hsh, ramp, streifen

HAUT = {
    "jung": ramp("#3e1c30", "#6a2f44", "#96485a", "#be6a70", "#dc9088", "#f0b8a4", "#fbdcc8"),
    "stein": ramp("#1e2036", "#343a56", "#505a7a", "#70809c", "#96a8bc", "#bccad4", "#e0e8ea"),
    "zahnrad": ramp("#331a12", "#5c3018", "#8a4c20", "#b4702c", "#d6983e", "#eec066", "#fbe4a0"),
    "glibber": ramp("#0c2c2c", "#144a42", "#1f6e56", "#36966a", "#5cbc7c", "#92dc92", "#ccf4b4"),
}
BAUCH = {
    "jung": ramp("#8a4a50", "#c08078", "#e2ac98", "#f6d2ba"),
    "stein": ramp("#4a4660", "#77738c", "#a29eb0", "#c8c4ce"),
    "zahnrad": ramp("#5a4a50", "#857680", "#b0a2a6", "#d8ccc8"),
    "glibber": ramp("#2c7a54", "#64b070", "#a4dc88", "#dcf6ae"),
}
HELM = ramp("#4a2410", "#80441a", "#b86c22", "#e09a34", "#f6c65c", "#fde8a0")
METALL = ramp("#2a2636", "#4c4860", "#74728c", "#a09eb4", "#ccccd8")
MAUL, ZUNGE, ZAHN, AUGE, WEISS = "#2a0f1c", "#c8505e", "#f6eed8", "#1a1020", "#fff8ea"


def schmuck(b, art, cx, cy, rx, ry, seed):
    """Merkmal der Art auf der Haut: Steinplatten, Nieten, Schleimblasen, Sommersprossen"""
    r = HAUT[art]
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if not b.has(x, y):
                continue
            h = hsh(x, y, seed)
            if art == "jung" and h > .95:
                b.px(x, y, r[2])
            elif art == "stein":
                if (x * 2 + y * 3 + seed) % 13 == 0:
                    b.px(x, y, r[1])
                elif h > .93:
                    b.px(x, y, r[5])
            elif art == "glibber" and h > .94:
                b.px(x, y, r[6])


def ring(art, gr):
    """Körperring, rund (Richtung egal): dunkle Kerbe unten, heller Bauch, Merkmal der Art"""
    b = Bild(24, 24)
    b.blob(12, 12, gr, gr, HAUT[art])
    schmuck(b, art, 12, 12, gr, gr, 7 + int(gr * 2))
    for y in range(24):                         # Bauch-Schimmer unten
        for x in range(24):
            if b.has(x, y) and y > 12 + gr * .35 and b.has(x, y + 1):
                b.px(x, y, BAUCH[art][2 if x < 12 else 1])
    for y in range(24):                         # Ringfalte links und rechts
        for x in range(24):
            if b.has(x, y) and not (b.has(x - 1, y) and b.has(x + 1, y)):
                b.px(x, y, HAUT[art][1 if x > 12 else 2])
    if art == "zahnrad" and gr > 4:             # Niete
        for x, y, c in ((11, 9, 4), (12, 9, 3), (11, 10, 3), (12, 10, 1)):
            b.px(x, y, METALL[c])
    if art == "stein" and gr > 4:               # Platte auf dem Rücken
        for x in range(9, 15):
            b.px(x, 12 - int(gr), HAUT[art][6 if x < 12 else 5])
            b.px(x, 13 - int(gr), HAUT[art][5 if x < 12 else 4])
    b.umriss()
    return b.im


def schwanz(art):
    b = Bild(24, 24)
    b.blob(12, 12, 3.2, 3.2, HAUT[art])
    b.px(12, 13, BAUCH[art][2])
    if art == "zahnrad":
        b.rect(11, 8, 12, 9, METALL[3]); b.px(12, 9, METALL[1])
    b.umriss()
    return b.im


def auge(b, x, y, zu=False, blick=0):
    if zu:
        for i in range(3):
            b.px(x + i, y + 2, AUGE)
        b.px(x, y + 1, None); b.px(x + 1, y + 3, AUGE)
        return
    b.rect(x, y, x + 2, y + 3, WEISS)
    b.px(x, y + 3, "#d8c8d8")
    b.rect(x + 1 + blick, y + 1, x + 2 + blick if blick <= 0 else x + 2, y + 2, AUGE)
    b.px(x + 1 + blick, y + 1, "#5a4a78")


def helm(b, cx, y):
    """Grubenhelm mit Lampe"""
    for j, w in enumerate((3, 5, 6)):
        for x in range(cx - w, cx + w):
            t = (x - cx + w) / (2 * w)
            i = 4 if t < .25 else 3 if t < .6 else 2 if t < .85 else 1
            if j == 0 and t < .5:
                i = 5
            b.px(x, y + j, HELM[i])
    for x in range(cx - 7, cx + 7):             # Krempe
        b.px(x, y + 3, HELM[4 if x < cx - 2 else 2 if x < cx + 4 else 1])
    b.px(cx - 1, y, HELM[1]); b.px(cx - 1, y + 1, HELM[1])


def lampe(b, x, y):
    b.rect(x - 1, y - 1, x + 2, y + 2, METALL[1])
    b.rect(x, y, x + 1, y + 1, "#ffd878"); b.px(x, y, "#fff4c8"); b.px(x + 1, y + 1, "#f0a040")
    b.px(x - 1, y - 1, METALL[3]); b.px(x, y - 1, METALL[4]); b.px(x - 1, y, METALL[3])


def zier(b, art, cx, y):
    """kleines Extra am Kopf je Art"""
    r = HAUT[art]
    if art == "stein":
        for x, h in ((cx - 7, 2), (cx + 6, 2)):
            for j in range(h):
                b.px(x, y + 5 - j, r[5 - j])
    if art == "glibber":
        for x in (cx - 5, cx + 4):
            b.px(x, y - 1, r[5]); b.px(x, y - 2, r[6]); b.px(x, y, r[4])


def kopf_seite(art, offen):
    b = Bild(24, 24)
    r = HAUT[art]
    b.blob(11.5, 13.5, 7.5, 6.6, r)
    b.blob(15.5, 16, 5, 4, r, amb=.46)
    schmuck(b, art, 11, 13, 7, 6, 3)
    for y in range(15, 21):                     # Bauch/Kinn
        for x in range(5, 17):
            if b.has(x, y) and y > 16 + (x < 8):
                b.px(x, y, BAUCH[art][2 if x < 12 else 1])
    if offen:
        b.rect(13, 14, 18, 18, MAUL)
        b.rect(14, 17, 17, 18, ZUNGE)
        for x in (14, 16):
            b.px(x, 14, ZAHN); b.px(x, 15, ZAHN)
        b.px(15, 14, ZAHN); b.px(15, 18, ZAHN)
        if art == "zahnrad":                    # Bohrspitze als Schneidezahn
            b.rect(17, 13, 19, 15, METALL[3]); b.px(20, 14, METALL[4]); b.px(18, 15, METALL[1])
    else:
        for x, y in ((13, 16), (14, 17), (15, 17), (16, 17), (17, 16)):
            b.px(x, y, MAUL)
        b.px(15, 18, ZAHN); b.px(16, 18, ZAHN)
    auge(b, 12, 9); auge(b, 16, 9)
    b.px(10, 15, r[2]); b.px(11, 15, "#e87a80"); b.px(12, 15, "#e87a80")
    helm(b, 11, 4); lampe(b, 16, 4); zier(b, art, 11, 5)
    b.umriss()
    return b.im


def kopf_vorn(art, offen, zu=False, blick=0, dy=0, kau=False):
    """von vorn (Ruhe und nach unten)"""
    b = Bild(24, 24)
    r = HAUT[art]
    b.blob(12, 13.5 + dy, 7.4, 6.8, r)
    schmuck(b, art, 12, 13 + dy, 7, 6, 3)
    for y in range(16 + dy, 22 + dy):
        for x in range(7, 17):
            if b.has(x, y) and y > 17 + dy:
                b.px(x, y, BAUCH[art][2 if x < 13 else 1])
    m = 16 + dy
    if offen:
        b.rect(9, m - 1, 14, m + 2, MAUL); b.rect(10, m + 2, 13, m + 2, ZUNGE)
        b.px(8, m, MAUL); b.px(15, m, MAUL)
        for x in (10, 11, 13):
            b.px(x, m - 1, ZAHN)
        b.px(12, m - 1, ZAHN); b.px(11, m, ZAHN); b.px(12, m, ZAHN)
    elif kau:
        b.rect(10, m, 13, m + 1, MAUL); b.px(10, m + 1, ZUNGE); b.px(11, m + 1, ZUNGE)
    else:
        for x, y in ((9, m - 1), (10, m), (11, m), (12, m), (13, m), (14, m - 1)):
            b.px(x, y, MAUL)
        b.px(11, m + 1, ZAHN); b.px(12, m + 1, ZAHN)
    auge(b, 8, 10 + dy, zu, blick); auge(b, 13, 10 + dy, zu, blick)
    for x in (6, 7, 16, 17):
        if b.has(x, 15 + dy):
            b.px(x, 15 + dy, "#e87a80")
    helm(b, 12, 4 + dy); lampe(b, 11, 4 + dy); zier(b, art, 12, 5 + dy)
    b.umriss()
    return b.im


def kopf_hinten(art):
    """nach oben: Hinterkopf mit Helm"""
    b = Bild(24, 24)
    b.blob(12, 13.5, 7.4, 6.8, HAUT[art])
    schmuck(b, art, 12, 13, 7, 6, 3)
    helm(b, 12, 5)
    zier(b, art, 12, 6)
    b.umriss()
    return b.im


def wurm(sheets):
    fr, anims = [], {}

    def add(name, bilder, fps):
        anims[name] = {"frames": list(range(len(fr), len(fr) + len(bilder))), "fps": fps}
        fr.extend(bilder)
    for a in HAUT:
        add(f"{a}_side", [kopf_seite(a, True), kopf_seite(a, False)], 9)
        add(f"{a}_down", [kopf_vorn(a, True), kopf_vorn(a, False)], 9)
        add(f"{a}_up", [kopf_hinten(a)], 0)
        ruhe = [kopf_vorn(a, False), kopf_vorn(a, False), kopf_vorn(a, False, blick=-1), kopf_vorn(a, False, dy=1),
                kopf_vorn(a, False, zu=True), kopf_vorn(a, False)]
        add(f"{a}_idle", ruhe, 2)
        add(f"{a}_eat", [kopf_vorn(a, True), kopf_vorn(a, False, kau=True, dy=1), kopf_vorn(a, False, zu=True), kopf_vorn(a, False, kau=True, dy=1)], 6)
        add(f"{a}_body", [ring(a, 5.6), ring(a, 5.0), ring(a, 4.4)], 0)
        add(f"{a}_tail", [schwanz(a)], 0)
    sheets["wurm"] = (streifen(fr), 24, 24, anims)


# ------------------------------------------------------------------ Karten-Bilder (26x26)
GOLD = ramp("#4a240c", "#84491a", "#bc7c22", "#e4ae38", "#f8d666", "#fff4bc")
HOLZ = ramp("#24120e", "#462416", "#6c3c20", "#94582e", "#ba7c42", "#d8a468")
STEIN = ramp("#1c1a2c", "#322e48", "#4c4866", "#6c6886", "#908cA6".lower(), "#b8b4c8")
JADE = ramp("#0e2a30", "#16504e", "#228068", "#42b080", "#84dc9e", "#d2f8cc")
LILA = ramp("#22123e", "#40206a", "#663a9a", "#925cc8", "#bc8eea", "#e6ccfc")
ROT = ramp("#380e18", "#661a22", "#9a2c2c", "#c84a38", "#e87a50", "#fcb482")
GRUEN = ramp("#12241a", "#1e3e22", "#30602c", "#4c8438", "#76aa48", "#a8cc68")
PAPIER = ramp("#4a3220", "#80603c", "#b08c5a", "#d4b47e", "#eed8a6", "#fcf0cc")


def ic():
    return Bild(26, 26)


def huegel(b, r=STEIN, y0=19):
    """Boden unter dem Ding"""
    for x in range(3, 23):
        top = y0 + int(abs(x - 12.5) / 4.5) + (hsh(x, 1, 5) > .6)
        for y in range(top, 24):
            b.px(x, y, r[3 if y == top else 2 if hsh(x, y, 6) > .25 and y < top + 3 else 1])


def i_gold():
    b = ic(); huegel(b)
    for cx, cy, q in ((8, 18, 3.6), (17, 18, 4), (12.5, 13, 5)):
        b.blob(cx, cy, q, q * .86, GOLD, e=2.6)
    for x, y in ((10, 16), (14, 11), (18, 20), (7, 20), (15, 15)):
        b.px(x, y, GOLD[1])
    for x, y in ((19, 7), (18, 7), (20, 7), (19, 6), (19, 8)):
        b.px(x, y, GOLD[5])
    b.umriss(); return b.im


def i_nest():
    b = ic()
    b.blob(13, 14, 10, 9.5, STEIN, e=2.4, spec=False)
    b.blob(13, 16, 7, 7, ramp("#0c0714", "#0c0714", "#140b20", "#1c1030"), spec=False)
    for x in (8, 14):
        b.rect(x, 13, x + 3, 15, "#f2b440"); b.px(x, 13, None if False else "#0c0714"); b.px(x + 3 if x == 8 else x, 13, "#0c0714")
        b.rect(x + 1, 14, x + 2, 15, "#7a1c22"); b.px(x + 1, 13, "#ffe08a")
    for x in range(8, 18):
        if x % 3 != 1:
            b.px(x, 19, ZAHN)
        if x % 3 == 2:
            b.px(x, 20, "#d0c4b0")
    for x in range(5, 21):
        if hsh(x, 4, 8) > .5:
            b.px(x, 22, STEIN[4])
    b.umriss(); return b.im


def i_pilz():
    b = ic(); huegel(b, GRUEN)
    b.zyl(11, 12, 15, 20, PAPIER)
    b.blob(13, 9.5, 9, 6, ROT, e=2.2)
    b.rect(3, 13, 22, 17, None) if False else None
    for x in range(5, 21):
        if b.has(x, 13):
            b.px(x, 13, PAPIER[2])
    for cx, cy in ((9, 8), (15, 6), (18, 10), (12, 11)):
        b.px(cx, cy, WEISS); b.px(cx + 1, cy, WEISS); b.px(cx, cy + 1, "#e8c8c0")
    b.zyl(5, 17, 6, 20, PAPIER); b.blob(5.8, 16, 3, 2.2, ROT)
    b.umriss(); return b.im


def i_schatz():
    b = ic(); huegel(b)
    b.quader(4, 12, 21, 21, HOLZ, base=3, seed=2)
    b.quader(4, 6, 21, 11, HOLZ, base=4, seed=3)
    for x in (4, 5): b.px(x, 6, None)
    for x in range(4, 22):
        b.px(x, 12, HOLZ[0]); b.px(x, 11, GOLD[3 if x < 15 else 2]); b.px(x, 21, GOLD[2])
    for x in (6, 19):
        for y in range(6, 22):
            b.px(x, y, GOLD[4 if y < 9 else 3 if y < 15 else 2]); b.px(x + 1, y, GOLD[1])
    b.rect(11, 10, 14, 15, GOLD[3]); b.rect(11, 10, 13, 10, GOLD[5]); b.rect(12, 12, 13, 13, HOLZ[0]); b.px(14, 15, GOLD[1])
    b.umriss(); return b.im


def i_pulver():
    b = ic(); huegel(b)
    b.zyl(6, 9, 18, 21, ROT)
    for y in (10, 11, 19, 20):
        for x in range(6, 19):
            b.px(x, y, METALL[3 if x < 10 else 2 if x < 15 else 1] if y % 2 else METALL[1])
    for x in range(7, 18):
        b.px(x, 8, ROT[4 if x < 13 else 3]); b.px(x, 9, ROT[1])
    b.rect(10, 13, 14, 17, PAPIER[4]); b.px(12, 13, OUT); b.rect(11, 14, 13, 15, OUT); b.px(12, 16, OUT); b.px(12, 17, OUT)
    for x, y in ((12, 7), (13, 6), (14, 5), (15, 5), (16, 4)):
        b.px(x, y, HOLZ[5])
    b.umriss()
    for x, y, c in ((17, 3, "#fff0a8"), (18, 3, "#ffb040"), (17, 2, "#ffb040"), (18, 1, "#ff7a30"), (19, 4, "#ff7a30")):
        b.px(x, y, c)
    return b.im


def nadel(b, x, y0, y1, w, r, lean=0):
    """Kristallnadel mit Facetten"""
    h = y1 - y0
    for y in range(y0, y1 + 1):
        q = min(w, 1 + (y - y0) * 0.75)
        ox = round(lean * (y1 - y) / h)
        for i in range(int(-q), int(q) + 1):
            c = 5 if i == int(-q) and y < y0 + h * .6 else 4 if i < 0 else 2 if i < q - .5 else 1
            b.px(x + ox + i, y, r[c if hsh(x + i, y, 2) > .1 else max(0, c - 1)])


def i_kristall():
    b = ic()
    nadel(b, 7, 11, 21, 2, JADE, -2); nadel(b, 19, 10, 21, 2, JADE, 2); nadel(b, 13, 3, 21, 4, JADE)
    huegel(b, STEIN, 20)
    b.umriss(); return b.im


def i_rast():
    b = ic(); huegel(b, STEIN, 20)
    for i in range(13):                       # Holzscheite
        b.px(6 + i, 21 - i // 5, HOLZ[4]); b.px(6 + i, 22 - i // 5, HOLZ[2])
        b.px(19 - i, 21 - i // 5, HOLZ[3]); b.px(19 - i, 22 - i // 5, HOLZ[1])
    fl = ["......2.....", ".....22.....", "....232..1..", ".1..2332.2..", ".2.23332.21.", ".2223443322.", ".2334443332.", ".2345554332.", "..23555543..", "...345554..."]
    c = {"1": "#a83020", "2": "#d85a28", "3": "#f08c34", "4": "#fcc050", "5": "#fff0a8"}
    b.rows(7, 9, fl, c)
    b.umriss(); return b.im


def i_holz():
    b = ic(); huegel(b, GRUEN)
    b.zyl(11, 12, 14, 21, HOLZ)
    b.px(10, 21, HOLZ[2]); b.px(15, 21, HOLZ[1])
    for cx, cy, rx, ry in ((7.5, 11, 4.5, 4), (18, 11, 4.6, 4), (12.5, 7.5, 6.5, 5.5)):
        b.blob(cx, cy, rx, ry, GRUEN, e=2.2)
    for y in range(2, 16):
        for x in range(3, 23):
            if b.has(x, y) and hsh(x, y, 12) > .84 and not (11 <= x <= 14 and y > 12):
                b.px(x, y, GRUEN[1 if hsh(y, x, 2) > .4 else 5])
    b.umriss(); return b.im


def i_frage():
    b = ic()
    b.blob(13, 13, 9, 9, LILA, spec=False)
    f = ["..####..", ".######.", ".##..##.", ".....##.", "....##..", "...##...", "...##...", "........", "...##...", "...##..."]
    b.rows(9, 9, f, {"#": LILA[0]}); b.rows(9, 8, f, {"#": PAPIER[4]})
    b.umriss(); return b.im


def i_karte():
    b = ic()
    for y in range(5, 22):
        for x in range(3, 23):
            k = (x - 3) // 5
            yy = y + (1 if k % 2 else 0)
            i = (4 if k % 2 == 0 else 3) - (1 if hsh(x, y, 4) > .9 else 0)
            if (x - 3) % 5 == 0 and x > 3: i = 1
            b.px(x, yy, PAPIER[i])
    for x, y in ((6, 8), (7, 10), (8, 11), (10, 12), (12, 13), (13, 15), (15, 16), (17, 16)):
        b.px(x, y, "#8a2c2c"); b.px(x + 1, y, "#8a2c2c")
    for i in range(4):
        b.px(17 + i, 17 + i - 1, ROT[3]); b.px(20 - i, 17 + i - 1, ROT[3])
    b.rect(5, 6, 7, 8, GRUEN[3]); b.px(5, 6, GRUEN[4]); b.px(16, 8, STEIN[2]); b.px(17, 7, STEIN[3]); b.px(18, 8, STEIN[2]); b.px(17, 8, STEIN[2])
    b.umriss(); return b.im


def i_thema():
    """Lauf-Themen: Schriftrolle mit Siegel"""
    b = ic()
    b.quader(6, 5, 19, 20, PAPIER, base=3, seed=8)
    for y in (4, 21):
        for x in range(4, 22):
            b.px(x, y, PAPIER[5 if x < 9 else 3]); b.px(x, y + 1, PAPIER[2 if x < 16 else 1])
    for y, w in ((8, 9), (10, 7), (12, 9)):
        for x in range(8, 8 + w):
            if (x + y) % 4: b.px(x, y, PAPIER[0])
    b.blob(15.5, 17, 3.4, 3.4, ROT)
    b.umriss(); return b.im


def i_brett():
    """Tiefbrett: zweites Brett mit Nägeln und Glocke"""
    b = ic()
    b.quader(3, 3, 22, 22, HOLZ, base=3, seed=5)
    b.rect(5, 5, 20, 20, HOLZ[0])
    for y in range(5, 21):
        for x in range(5, 21):
            if hsh(x, y, 9) > .85: b.px(x, y, HOLZ[1])
    for j, y in enumerate((7, 11)):
        for x in range(7 + (j % 2) * 2, 20, 4):
            b.px(x, y, METALL[4]); b.px(x + 1, y, METALL[2]); b.px(x, y + 1, METALL[2]); b.px(x + 1, y + 1, METALL[0])
    b.blob(9, 15, 2.4, 2.4, ROT)
    b.blob(16, 16.5, 3, 3.4, GOLD); b.rect(13, 19, 19, 19, GOLD[4]); b.px(16, 20, GOLD[2])
    b.umriss(); return b.im


def i_welt():
    b = ic()
    nadel(b, 6, 12, 21, 2, LILA, -2); nadel(b, 20, 11, 21, 2, LILA, 2); nadel(b, 10, 6, 21, 3, LILA, -1); nadel(b, 15, 3, 21, 3, LILA, 1)
    huegel(b, STEIN, 20)
    b.umriss(); return b.im


def i_kern():
    b = ic()
    b.blob(13, 13, 10, 10, STEIN, e=2.3, spec=False)
    b.blob(13, 13, 7, 7, ROT)
    b.blob(12.5, 12.5, 4, 4, GOLD)
    for x, y in ((5, 9), (6, 10), (20, 17), (19, 16), (18, 6), (19, 5), (8, 19), (7, 20)):
        b.px(x, y, ROT[4])
    b.umriss(); return b.im


def add_kernlauf48(sheets):
    wurm(sheets)
    from PIL import Image
    kopf = Image.new("RGBA", (26, 26), (0, 0, 0, 0)); kopf.paste(kopf_vorn("jung", False), (1, 0))
    bilder = {"gold": i_gold(), "nest": i_nest(), "pilz": i_pilz(), "schatz": i_schatz(), "pulver": i_pulver(), "kristall": i_kristall(),
              "rast": i_rast(), "holz": i_holz(), "frage": i_frage(), "karte": i_karte(), "thema": i_thema(), "brett": i_brett(), "welt": i_welt(), "kern": i_kern(), "wurm": kopf}
    sheets["karte_icon"] = (streifen(list(bilder.values())), 26, 26, {k: {"frames": [i], "fps": 0} for i, k in enumerate(bilder)})
