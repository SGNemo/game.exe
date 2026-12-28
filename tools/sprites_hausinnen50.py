"""Runde 50: Möbel für den Blick in die Wohnhäuser (Sheet `haus_innen`, 48x40, Boden = unterste Reihe, Mitte x 24).

Gleicher Maler wie die Spielstube (mal47): feste Farbleitern, Licht oben links, Maserung, dunkler Rand ringsum.
Bewegtes (Feuer, Pendel, Kuckuck) als eigene Bilder; Kerzenflammen und Licht malt das Spiel.
Vorschau: python3 sprites_hausinnen50.py <bild.png>
"""
from mal47 import OUT, Bild, hsh, ramp, streifen
from sprites_statue47 import MAT

W, H = 48, 40
HOLZ = ramp("#2a1710", "#42261a", "#5f3825", "#7f4e31", "#a06a42", "#c08a58", "#dcae7c")
DUNKELHOLZ = ramp("#1c1018", "#2e1a1e", "#45281f", "#5e3a27", "#7a4f33", "#966a45")
EISEN = ramp("#16121e", "#24202e", "#363042", "#4c455a", "#686076", "#8a8298")
STEIN = ramp("#2a2434", "#3e3648", "#554c5e", "#6e6478", "#8a7f92", "#a89cae", "#c6bccb")
TON = ramp("#3a1614", "#5e2720", "#883e2c", "#ae573a", "#cf7a50", "#e8a476")
MESS = MAT["gold"]
CREME = ramp("#5e4a52", "#8a7270", "#b09a8a", "#cdb9a2", "#e2d1b8", "#f2e6d0")
ROT = ramp("#3e1220", "#66202e", "#902f3a", "#b8464a", "#d66a5e", "#ec9a84")
GRUEN = ramp("#152a22", "#1f4232", "#2e5c40", "#427a4e", "#5f9a5e", "#8cbc7a")
BLAU = ramp("#1a1e3e", "#262f5e", "#384684", "#4f64a8", "#7088c6", "#9eb2e0")
SENF = ramp("#3e2a10", "#6a4818", "#94681e", "#bc8c2a", "#dcb04a", "#f0d27c")
LILA = ramp("#2a1a3e", "#40285e", "#5a3c80", "#7656a0", "#9878c0", "#bea2dc")
FEUER = ramp("#5a1a10", "#9a3412", "#d4561a", "#f08a28", "#f8b84a", "#fde08a")
STROH = ramp("#4a3412", "#6e521c", "#94722a", "#b8963c", "#d6b85a", "#ecd48a")


def leer():
    return Bild(W, H)


def brett(b, x0, y0, x1, y1, r=HOLZ, base=4, seed=0):
    """waagerechtes Brett: Lichtkante oben, Schatten unten und rechts, Maserung"""
    n = len(r) - 1
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = base + (1 if y == y0 else -1 if y == y1 and y1 > y0 else 0) - (1 if x > x0 + (x1 - x0) * .75 else 0)
            if y0 < y < y1 and hsh(x // 3, y, seed) < .22:
                i -= 1
            b.px(x, y, r[max(0, min(n, i))])


def pfosten(b, x, y0, y1, r=HOLZ, base=3, w=2):
    """senkrechter Pfosten/Bein: links hell, rechts Schatten"""
    for y in range(y0, y1 + 1):
        for k in range(w):
            b.px(x + k, y, r[max(0, min(len(r) - 1, base + (1 if k == 0 else -1) - (1 if y == y1 else 0)))])


def flamme(b, cx, by, f, gross=1.0):
    """Herdfeuer: drei Zungen, wandern je Bild (kein Blinken, nur Form)"""
    for k, (dx, hh) in enumerate(((-3, 4), (0, 6), (3, 4))):
        h = round((hh + (1 if (f + k) % 3 == 0 else 0) - (1 if (f + k) % 3 == 2 else 0)) * gross)
        for j in range(h):
            t = j / max(1, h - 1)
            w = 1 if t > .55 else 2
            sx = cx + dx + (1 if (f + k + j) % 4 == 0 and t > .4 else 0)
            for o in range(-w + 1, w):
                i = 5 - int(t * 3) - (1 if abs(o) == w - 1 and w > 1 else 0)
                b.px(sx + o, by - j, FEUER[max(1, min(5, i))])
    for x in range(cx - 5, cx + 6):            # Glut
        b.px(x, by + 1, FEUER[2 if (x + f) % 3 else 3])


def herd(f):
    """gusseiserner Holzofen mit Ofenrohr, Topf und Feuerklappe"""
    b = leer()
    s = leer()
    s.quader(13, 22, 34, 39, EISEN, base=3, seed=4, tex=.08)
    for x in range(13, 35):                    # Kochplatte
        s.px(x, 21, EISEN[5 if x < 28 else 4]); s.px(x, 22, EISEN[3])
    s.rect(16, 26, 31, 35, EISEN[0])          # Feuerklappe offen
    for x in range(16, 32):
        s.px(x, 25, MESS[3 if x < 26 else 2])
    flamme(s, 23, 33, f)
    for x in (16, 31):
        for y in range(26, 36):
            s.px(x, y, MESS[2 if x == 31 else 4])
    for x in range(16, 32, 3):                 # Gitter
        s.px(x, 35, EISEN[4])
    for x in (14, 33):                         # Füße
        s.px(x, 39, EISEN[1])
    s.rect(27, 0, 30, 20, EISEN[2])            # Ofenrohr
    for y in range(0, 21):
        s.px(27, y, EISEN[4]); s.px(28, y, EISEN[3]); s.px(30, y, EISEN[1])
        if y in (6, 14):
            for x in range(26, 32):
                s.px(x, y, EISEN[5 if x < 29 else 2])
    # Suppentopf mit Deckel
    s.blob(20, 18, 5, 3.5, TON, e=3.2)
    for x in range(15, 26):
        s.px(x, 15, TON[4 if x < 22 else 3])
    s.px(20, 13, TON[5]); s.px(21, 13, TON[3]); s.px(19, 14, TON[3]); s.px(20, 14, TON[4]); s.px(21, 14, TON[2])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def kamin(f):
    """gemauerter Kamin mit Sims, Kessel am Haken und Holzscheiten"""
    b = leer()
    s = leer()
    s.quader(9, 12, 38, 39, STEIN, base=3, seed=11, fugen=5, tex=.12)
    brett(s, 7, 11, 40, 13, DUNKELHOLZ, 4, 2)  # Sims
    # Öffnung mit Bogen
    for y in range(22, 40):
        for x in range(15, 33):
            dx = (x + .5 - 24) / 9
            if y > 26 or dx * dx + ((y - 27) / 5) ** 2 <= 1:
                s.px(x, y, (12, 8, 18, 255) if y < 37 else STEIN[0])
    flamme(s, 24, 36, f, 1.2)
    for x in range(18, 31):                    # Scheite
        s.px(x, 38, DUNKELHOLZ[3 if x % 4 else 5]); s.px(x, 37, DUNKELHOLZ[2] if (x - 18) % 6 < 4 else (0, 0, 0, 0))
    # Kessel am Haken
    for y in range(23, 28):
        s.px(24, y, EISEN[3])
    s.blob(24, 30, 4, 3, EISEN, e=2.4)
    s.px(21, 27, EISEN[4]); s.px(27, 27, EISEN[3])
    # Kleinkram auf dem Sims: Kerze, Krug, Kristall
    s.rows(11, 5, [".f.", ".c.", "ccc", "ccc", "222"], {"f": FEUER[4], "c": CREME[4], "2": MESS[3]})
    s.blob(33, 8, 2.5, 3, TON, e=2.2)
    s.px(33, 4, TON[3])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def pilzofen(f):
    """runder Lehmofen (Pilzhaus) mit Brot-Öffnung und Schornstein-Röhre"""
    b = leer()
    s = leer()
    s.blob(24, 30, 13, 11, TON, e=2.2)
    for x in range(10, 39):
        s.px(x, 39, TON[1])
    for y in range(30, 40):                    # Öffnung
        for x in range(18, 31):
            dx = (x + .5 - 24) / 6.5
            if y > 34 or dx * dx + ((y - 35) / 5) ** 2 <= 1:
                s.px(x, y, (14, 8, 16, 255))
    flamme(s, 24, 37, f, .9)
    for k in range(6):                         # Steinchen eingedrückt
        x, y = 14 + int(hsh(k, 1, 5) * 20), 22 + int(hsh(k, 2, 5) * 6)
        s.px(x, y, CREME[3]); s.px(x + 1, y, CREME[1])
    s.rect(29, 6, 32, 20, TON[2])
    for y in range(6, 21):
        s.px(29, y, TON[4]); s.px(32, y, TON[1])
    for x in range(28, 34):
        s.px(x, 5, TON[5 if x < 31 else 3])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def tisch():
    """Esstisch mit Decke (rot-weiß kariert) und gedrechselten Beinen"""
    b = leer()
    s = leer()
    for x in (12, 34):
        pfosten(s, x, 31, 39, HOLZ, 3)
        s.px(x, 35, HOLZ[5]); s.px(x + 1, 35, HOLZ[2])
    brett(s, 9, 28, 38, 30, HOLZ, 4, 6)
    for x in range(10, 38):                    # Decke hängt vorn über
        for y in range(27, 32 + (1 if 14 < x < 34 else 0)):
            kar = ((x // 2) + (y // 2)) % 2 == 0
            i = 4 if kar else 2
            if y == 27:
                i += 1
            if x > 31:
                i -= 1
            s.px(x, y, (CREME if kar else ROT)[max(0, min(5, i))])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def hocker():
    b = leer()
    s = leer()
    brett(s, 20, 33, 27, 34, HOLZ, 4, 1)
    pfosten(s, 20, 35, 39, HOLZ, 3, 1)
    pfosten(s, 26, 35, 39, HOLZ, 2, 1)
    for x in range(21, 26):
        s.px(x, 37, HOLZ[2])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def bett(decke=None):
    """Holzbett mit hohem Kopfteil links, Kissen und Matratze; decke = nur die Steppdecke (über den Schläfer gelegt)"""
    b = leer()
    s = leer()
    if decke is None:
        for x in (8, 39):                      # Kopf- und Fußteil
            top = 22 if x == 8 else 28
            s.rect(x, top, x + 2, 39, HOLZ[3])
            for y in range(top, 40):
                s.px(x, y, HOLZ[5]); s.px(x + 2, y, HOLZ[1])
            s.px(x + 1, top - 1, HOLZ[5]); s.px(x, top - 1, HOLZ[4]); s.px(x + 2, top - 1, HOLZ[3])
        for y in range(24, 31, 3):             # Sprossen im Kopfteil
            s.px(9, y, HOLZ[2])
        brett(s, 10, 34, 39, 36, HOLZ, 3, 2)   # Rahmen
        for x in range(11, 39):
            s.px(x, 33, CREME[4 if x < 30 else 3]); s.px(x, 32, CREME[5] if x < 30 else CREME[4])
        s.blob(15, 30, 4, 2.4, CREME, e=2.6)   # Kissen
        s.px(13, 29, CREME[5]); s.px(17, 31, CREME[2])
        s.px(11, 37, HOLZ[1]); s.px(38, 37, HOLZ[1])
        for x in range(11, 39):                # Schatten unterm Bett
            s.px(x, 38, (14, 10, 22, 255)); s.px(x, 39, (14, 10, 22, 255))
    else:
        farben = [ROT, BLAU, GRUEN, SENF, LILA]
        a, c = farben[decke % 5], farben[(decke + 2) % 5]
        for x in range(17, 39):
            for y in range(30, 37):
                fl = ((x - 17) // 5 + (y - 30) // 4) % 2
                r = a if fl == 0 else c
                i = 3 + (1 if y == 30 else 0) - (1 if y >= 35 else 0) - (1 if x > 34 else 0)
                if (x - 17) % 5 == 0 or (y - 30) % 4 == 0:
                    i -= 1
                if y == 31 and hsh(x, decke, 3) < .3:
                    i += 1
                s.px(x, y, r[max(0, min(5, i))])
        for y in range(31, 38):                # Decke fällt vorn über
            s.px(38, y, a[1])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def nachttisch():
    b = leer()
    s = leer()
    s.quader(19, 30, 28, 39, HOLZ, base=3, seed=2, tex=.06)
    for x in range(20, 28):
        s.px(x, 34, HOLZ[1])
    s.px(23, 32, MESS[4]); s.px(24, 32, MESS[2])
    s.px(23, 36, MESS[4]); s.px(24, 36, MESS[2])
    # Kerzenhalter (Flamme malt das Spiel)
    s.rows(22, 24, [".c.", ".c.", ".c.", "222", ".2.", "222"], {"c": CREME[5], "2": MESS[3]})
    s.px(23, 23, FEUER[2])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def truhe(auf=False):
    b = leer()
    s = leer()
    s.quader(16, 31, 32, 39, DUNKELHOLZ, base=3, seed=9, tex=.1)
    for x in range(16, 33):                    # Eisenband
        s.px(x, 35, EISEN[3 if x < 28 else 2])
    for y in range(31, 40):
        s.px(19, y, EISEN[4]); s.px(29, y, EISEN[3])
    if auf:
        s.rect(17, 29, 31, 31, (16, 10, 20, 255))
        for x in range(16, 33):                # Deckel offen nach hinten
            for y in range(22, 29):
                s.px(x, y, DUNKELHOLZ[3 if y < 26 else 2] if x not in (19, 29) else EISEN[3])
        s.rows(21, 27, ["cccc", "c22c"], {"c": CREME[5], "2": CREME[3]})   # Brief
        s.px(22, 27, ROT[3])
    else:
        for x in range(16, 33):                # gewölbter Deckel
            for y in range(28, 31):
                s.px(x, y, DUNKELHOLZ[5 if y == 28 else 4] if x not in (19, 29) else EISEN[4])
        s.rows(23, 33, ["22", "21"], {"2": MESS[4], "1": MESS[1]})
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def regal():
    """Wandbrett mit Gläsern, Büchern und Keksdose (hängt; unterste Reihe = Brett)"""
    b = leer()
    s = leer()
    for k, y in enumerate((29, 39)):
        brett(s, 8, y, 40, y, HOLZ, 4, k)
        s.px(10, y + 0, HOLZ[2])
    for x, y in ((10, 30), (37, 30)):          # Konsolen
        s.rows(x, y, ["22", "2."], {"2": HOLZ[2]})
    # oben: Gläser mit Eingemachtem, Krug
    for i, (x, r) in enumerate(((10, ROT), (15, SENF), (20, GRUEN))):
        s.rect(x, 22, x + 3, 28, r[3])
        for y in range(22, 29):
            s.px(x, y, r[4]); s.px(x + 3, y, r[1])
        for xx in range(x, x + 4):
            s.px(xx, 21, CREME[4] if (xx + i) % 2 else ROT[4]); s.px(xx, 20, CREME[3])
        s.px(x + 1, 23, CREME[5])
    s.blob(30, 25, 3.5, 4, TON, e=2.2)
    s.px(34, 24, TON[3]); s.px(34, 25, TON[2]); s.px(29, 20, TON[4]); s.px(30, 20, TON[3]); s.px(31, 20, TON[2])
    # unten: Bücher und Keksdose
    for i, r in enumerate((BLAU, ROT, GRUEN, SENF, LILA)):
        x = 10 + i * 3
        h = 7 + (i * 5) % 3
        for y in range(39 - h, 39):
            s.px(x, y, r[4]); s.px(x + 1, y, r[3]); s.px(x + 2, y, r[1])
        s.px(x + 1, 39 - h + 2, MESS[4])
    s.blob(33, 35, 4, 3.4, BLAU, e=3.5)        # Keksdose
    for x in range(29, 38):
        s.px(x, 31, BLAU[5 if x < 34 else 4])
    s.px(32, 35, CREME[5]); s.px(33, 35, CREME[4]); s.px(34, 35, CREME[5])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def uhr(k):
    """Kuckucksuhr mit Dach, Zapfen-Gewichten; k=0/1 Pendel links/rechts, k=2 Kuckuck draußen"""
    b = leer()
    s = leer()
    for y in range(10, 18):                    # Dach
        w = (y - 10) + 2
        for x in range(24 - w, 24 + w):
            s.px(x, y, DUNKELHOLZ[5 if x < 24 else 3] if y % 2 else DUNKELHOLZ[4 if x < 24 else 2])
    s.quader(17, 18, 30, 30, HOLZ, base=3, seed=5, tex=.06)
    s.blob(23.5, 24, 4, 4, CREME, e=2)         # Zifferblatt
    s.px(23, 22, OUT); s.px(23, 23, OUT); s.px(24, 24, OUT); s.px(25, 24, OUT)
    s.rect(22, 14, 25, 17, (16, 10, 20, 255))  # Türchen
    if k == 2:
        s.rows(21, 12, [".yy..", "yyyy3", ".yyy.", "..2.."], {"y": SENF[4], "3": FEUER[3], "2": HOLZ[2]})
        s.px(22, 12, OUT)
    for x, h in ((20, 36), (27, 34)):          # Ketten und Zapfen
        for y in range(31, h):
            if y % 2:
                s.px(x, y, MESS[3])
        s.rows(x - 1, h, [".2.", "232", "232", ".2."], {"2": DUNKELHOLZ[3], "3": DUNKELHOLZ[5]})
    px = 23 + (-2 if k == 0 else 2 if k == 1 else 0)
    for t in range(5):
        s.px(round(23.5 + (px - 23.5) * t / 4), 31 + t, MESS[3])
    s.blob(px, 37, 1.6, 1.6, MESS, e=2, spec=False)
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def bild(k):
    """gerahmtes Bild an der Wand: k=0 Berge mit Mond, k=1 Krümel-Porträt, k=2 Blumen"""
    b = leer()
    s = leer()
    x0, y0, x1, y1 = 17, 27, 31, 38
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            edge = x in (x0, x1) or y in (y0, y1)
            if edge:
                s.px(x, y, MESS[4 if (x == x0 or y == y0) else 2])
    inner = (x0 + 1, y0 + 1, x1 - 1, y1 - 1)
    for y in range(inner[1], inner[3] + 1):
        for x in range(inner[0], inner[2] + 1):
            if k == 0:
                sky = BLAU[1] if y < 31 else BLAU[2]
                berg = y > 36 - abs(x - 22) * .6 or y > 37 - abs(x - 27) * .9
                s.px(x, y, GRUEN[2] if berg else sky)
            elif k == 1:
                s.px(x, y, ROT[1] if (x + y) % 2 else ROT[2])
            else:
                s.px(x, y, SENF[1])
    if k == 0:
        s.px(27, 29, CREME[5]); s.px(28, 29, CREME[4]); s.px(27, 30, CREME[4])
        s.px(19, 30, CREME[3]); s.px(25, 29, CREME[3])
    elif k == 1:
        s.blob(24, 33, 3.6, 3.6, ramp("#6a3e1e", "#94602e", "#c08a46", "#e0b070", "#f4d49a"), e=2.2)
        s.px(23, 33, OUT); s.px(25, 33, OUT); s.px(24, 35, ROT[3])
        s.px(22, 29, SENF[4]); s.px(23, 29, SENF[4]); s.px(24, 29, SENF[3])  # Hütchen
    else:
        for i, (x, r) in enumerate(((20, ROT), (24, LILA), (28, BLAU))):
            for y in range(32, 37):
                s.px(x, y, GRUEN[3])
            s.px(x, 31, r[4]); s.px(x - 1, 31, r[3]); s.px(x + 1, 31, r[3]); s.px(x, 30, r[3]); s.px(x, 32, r[2])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def sessel():
    """Ohrensessel mit Flicken und Wolldecke über der Lehne"""
    b = leer()
    s = leer()
    s.blob(24, 26, 8, 10, GRUEN, e=3.2)        # Rückenlehne
    s.blob(24, 34, 10, 4, GRUEN, e=3.6)        # Sitz
    s.blob(15, 31, 3, 5, GRUEN, e=3)           # Armlehnen
    s.blob(33, 31, 3, 5, GRUEN, e=3)
    for x in (16, 31):
        s.px(x, 38, DUNKELHOLZ[3]); s.px(x, 39, DUNKELHOLZ[2])
    s.rows(26, 22, ["rrrr", "r55r", "rrrr"], {"r": SENF[3], "5": SENF[5]})   # Flicken
    for x in range(18, 25):                    # Decke über der Lehne
        for y in range(17 + (x - 18) // 3, 24 + (x - 18) // 2):
            s.px(x, y, (ROT if (x + y) % 4 < 2 else CREME)[3 if y < 22 else 2])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def lampe():
    """Stehlampe mit Stoffschirm (Licht malt das Spiel)"""
    b = leer()
    s = leer()
    for y in range(18, 37):
        s.px(23, y, MESS[4]); s.px(24, y, MESS[2])
    for x in range(20, 28):
        s.px(x, 38, MESS[4 if x < 24 else 2]); s.px(x, 39, MESS[1])
    for y in range(9, 18):
        h = 3 + (y - 9) * .45
        for x in range(int(24 - h), int(24 + h)):
            t = (x - 24 + h) / (2 * h)
            i = 2 + (y - 9) * .3 + (.7 if t < .55 else 0) - (1 if t > .85 else 0)
            s.px(x, y, SENF[max(0, min(5, int(i)))])
    for x in range(19, 30):
        if x % 2:
            s.px(x, 18, ROT[3])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def teleskop():
    """Messing-Fernrohr auf Dreibein, schräg nach oben"""
    b = leer()
    s = leer()
    for k, (dx, dy) in enumerate(((-6, 12), (6, 12), (1, 13))):
        for t in range(14):
            x, y = 24 + dx * t / 13, 26 + dy * t / 13
            s.px(round(x), round(y), DUNKELHOLZ[4 if k == 0 else 3])
    for t in range(18):                        # Rohr
        x, y = 16 + t * 1.0, 16 + t * .55
        w = 1 if t < 4 else 2
        for o in range(-w, w + 1):
            s.px(round(x), round(y + o), MESS[5 if o < 0 else 3 if o == 0 else 2])
    s.blob(16, 16, 2.3, 2.6, MESS, e=2.2)
    s.blob(24, 25, 2, 2, EISEN, e=2)
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def staffelei(k):
    """Staffelei mit Bild (k: halb bzw. fast fertig)"""
    b = leer()
    s = leer()
    for (x0, x1) in ((19, 16), (29, 32)):
        for y in range(16, 40):
            s.px(round(x0 + (x1 - x0) * (y - 16) / 23), y, HOLZ[4 if x0 < 24 else 2])
    for y in range(14, 40):
        s.px(24, y, HOLZ[3])
    brett(s, 16, 31, 32, 32, HOLZ, 4, 3)
    for x in range(17, 32):
        for y in range(15, 31):
            edge = x in (17, 31) or y in (15, 30)
            s.px(x, y, CREME[2] if edge else CREME[5])
    # Bild: Dorf mit Mond (wird je Bild voller)
    for x in range(18, 31):
        if k >= 0:
            for y in range(25, 30):
                s.px(x, y, GRUEN[3 if y < 27 else 2])
        if k >= 1:
            for y in range(16, 22):
                s.px(x, y, BLAU[2])
    if k >= 1:
        s.rows(20, 21, [".r..", "rrr.", "w2w.", "w2w."], {"r": ROT[3], "w": CREME[4], "2": DUNKELHOLZ[2]})
        s.px(28, 17, CREME[5]); s.px(27, 18, CREME[4])
    s.rows(26, 22, ["y", "y", "y"] if k == 0 else [], {"y": SENF[4]})
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def kisten():
    """gestapelte Kisten, alte Laterne, aufgerolltes Bild"""
    b = leer()
    s = leer()
    s.quader(10, 28, 24, 39, HOLZ, base=3, seed=12, tex=.08)
    s.quader(13, 19, 23, 27, HOLZ, base=4, seed=13, tex=.08)
    s.quader(26, 32, 36, 39, DUNKELHOLZ, base=3, seed=14, tex=.08)
    for x0, x1, y in ((10, 24, 33), (13, 23, 23)):
        for x in range(x0, x1 + 1):
            s.px(x, y, HOLZ[1])
    s.rows(15, 29, ["K R U M", ], {"K": CREME[3], "R": CREME[3], "U": CREME[3], "M": CREME[3]})
    # Laterne
    s.rows(29, 24, [".2.", "222", "2y2", "2y2", "222"], {"2": EISEN[3], "y": SENF[3]})
    # Rolle
    for x in range(32, 41):
        s.px(x, 30, CREME[4]); s.px(x, 31, CREME[2])
    s.px(41, 30, CREME[3]); s.px(41, 31, CREME[1])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def spielkiste():
    """Spielzeugkiste mit Teddy, Holzpferdchen davor"""
    b = leer()
    s = leer()
    s.quader(14, 31, 27, 39, ROT, base=3, seed=8, tex=.05)
    for x in range(14, 28):
        s.px(x, 31, SENF[4])
    s.blob(20, 28, 3, 3, ramp("#4a2a14", "#6e421e", "#94602e", "#b8803e", "#d6a466"), e=2.2)
    s.px(18, 25, DUNKELHOLZ[4]); s.px(22, 25, DUNKELHOLZ[4]); s.px(19, 28, OUT); s.px(21, 28, OUT)
    s.rows(29, 31, [".hhh.", "hhhhh", ".h.h.", "22222"], {"h": SENF[3], "2": HOLZ[2]})
    s.px(29, 30, SENF[4]); s.px(28, 30, SENF[4])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def kraeuter():
    """Kräuterbündel an einer Schnur (hängt unter dem Balken, oberste Reihe = Schnur)"""
    b = leer()
    s = leer()
    for x in range(10, 39):
        s.px(x, 0 + (1 if 16 < x < 32 else 0), STROH[2])
    for i, (x, r) in enumerate(((13, GRUEN), (20, SENF), (27, GRUEN), (34, LILA))):
        top = 1 + (1 if 16 < x < 32 else 0)
        s.px(x, top, STROH[4]); s.px(x, top + 1, STROH[3])
        for j in range(7):
            w = 1 + j // 3
            for o in range(-w, w + 1):
                if hsh(x + o, j, i) < .8:
                    s.px(x + o, top + 2 + j, r[2 + (1 if o < 0 else 0) + (1 if j % 3 == 0 else 0)])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def teppich():
    """Flickenteppich (liegt flach, unterste Reihen)"""
    b = leer()
    s = leer()
    farben = [ROT, SENF, BLAU, GRUEN, LILA]
    for x in range(6, 42):
        r = farben[((x - 6) // 4) % 5]
        s.px(x, 37, r[4]); s.px(x, 38, r[3]); s.px(x, 39, r[2])
    for x in range(6, 42, 2):
        s.px(x, 36, CREME[4])
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def matte():
    """Strohmatte für müde Arbeiter-Krümel"""
    b = leer()
    s = leer()
    for x in range(14, 34):
        for y in (37, 38, 39):
            i = 4 if y == 37 else 3 if y == 38 else 2
            if (x + y) % 3 == 0:
                i -= 1
            s.px(x, y, STROH[i])
    s.blob(16, 36, 2.6, 1.6, CREME, e=2.4)
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


def mausloch(maus=False):
    b = leer()
    s = leer()
    for y in range(35, 40):
        for x in range(21, 28):
            dx = (x + .5 - 24.5) / 3.6
            if y > 37 or dx * dx + ((y - 38) / 3.2) ** 2 <= 1:
                s.px(x, y, (12, 8, 16, 255))
    if maus:
        s.rows(22, 37, [".g.gg", "gggggg", ".g.g.."], {"g": STEIN[4]})
        s.px(22, 37, ROT[4]); s.px(24, 38, OUT); s.px(27, 39, STEIN[3]); s.px(28, 39, STEIN[3])
    b.drauf(s, 0, 0)
    return b.im


def socke():
    b = leer()
    s = leer()
    s.rows(20, 35, ["rwr.", "wrw.", "rwr.", "wrwrw", "rwrwr"], {"r": ROT[3], "w": CREME[4]})
    s.umriss()
    b.drauf(s, 0, 0)
    return b.im


TEILE = [
    ("herd", [herd(f) for f in range(3)], 6),
    ("kamin", [kamin(f) for f in range(3)], 6),
    ("pilzofen", [pilzofen(f) for f in range(3)], 6),
    ("tisch", [tisch()], 0), ("hocker", [hocker()], 0),
    ("bett", [bett()], 0),
    *[(f"decke_{k}", [bett(k)], 0) for k in range(5)],
    ("nachttisch", [nachttisch()], 0),
    ("truhe", [truhe()], 0), ("truhe_auf", [truhe(True)], 0),
    ("regal", [regal()], 0),
    ("uhr", [uhr(0), uhr(1)], 1), ("uhr_kuckuck", [uhr(2)], 0),
    *[(f"bild_{k}", [bild(k)], 0) for k in range(3)],
    ("sessel", [sessel()], 0), ("lampe", [lampe()], 0),
    ("teleskop", [teleskop()], 0), ("staffelei", [staffelei(0), staffelei(1)], 0),
    ("kisten", [kisten()], 0), ("spielkiste", [spielkiste()], 0), ("kraeuter", [kraeuter()], 0),
    ("teppich", [teppich()], 0), ("matte", [matte()], 0),
    ("mausloch", [mausloch()], 0), ("maus", [mausloch(True)], 0), ("socke", [socke()], 0),
]


def add_hausinnen50(sheets):
    bilder, an = [], {}
    for name, fr, fps in TEILE:
        an[name] = {"frames": [len(bilder) + i for i in range(len(fr))], "fps": fps}
        bilder += fr
    sheets["haus_innen"] = (streifen(bilder), W, H, an)


if __name__ == "__main__":
    import sys
    from PIL import Image
    s = {}
    add_hausinnen50(s)
    img = s["haus_innen"][0]
    n = img.width // W
    cols = 8
    rows = (n + cols - 1) // cols
    k = 4
    out = Image.new("RGBA", (cols * W * k, rows * H * k), (58, 44, 70, 255))
    for i in range(n):
        f = img.crop((i * W, 0, (i + 1) * W, H)).resize((W * k, H * k), Image.NEAREST)
        out.alpha_composite(f, ((i % cols) * W * k, (i // cols) * H * k))
    out.save(sys.argv[1] if len(sys.argv) > 1 else "/tmp/haus_innen.png")
