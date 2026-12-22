"""Runde 47: Glücksautomat klein (`slot_machine`), Bonus-Walze (`slot_reel4`) und großer Automat (`slot_gross`,
Hebel `slot_hebel`) aus einem Guss: Lack-Gehäuse mit Licht und Schatten, Messing-Säulen, Kopf mit Bommel-Leiste,
gewölbte Pergament-Walzen statt heller Flächen. Fenster, Ablage und Hebel sitzen genau wie vorher (Code zeichnet
Symbole und Texte hinein). Lämpchen wandern ruhig, nichts blinkt grell.
"""
from mal47 import OUT, Bild, hsh, ramp, streifen
from sprites_statue47 import MAT

LACK = ramp("#1f1238", "#2f1b52", "#432673", "#593394", "#7146b2", "#8f64cb", "#b38de0")
ROSA = ramp("#3d0f33", "#631a4c", "#8c2866", "#b43c80", "#d25c98", "#ea8ab4")
MESS = MAT["gold"]
WALZE = ramp("#43344a", "#6a5564", "#947d7c", "#b59f90", "#cbb7a2", "#dccbb4")
NACHT = ramp("#0e0818", "#181026", "#241a38", "#352850")
CHROM = ramp("#2c2842", "#4c4768", "#777094", "#a59ebd", "#d3cddf")


def lampe(b, x, y, an):
    """Glühbirne 3x3 in Messing-Fassung"""
    a, h = (("#e8a24a", "#ffe2a0") if an else ("#5a2a3e", "#7d4052"))
    b.px(x, y - 1, a); b.px(x - 1, y, a); b.px(x + 1, y, "#b8702e" if an else "#451f33"); b.px(x, y, h)
    b.px(x, y + 1, "#b8702e" if an else "#451f33")


def gehaeuse(b, x0, y0, x1, y1):
    """Lack-Korpus: gewölbt (links Licht, rechts Schatten), Schattenkante unter dem Kopf, Messing-Säulen, Sockel"""
    w = x1 - x0
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            t = (x - x0) / w
            i = 4 if t < .30 else 3 if t < .74 else 2
            if t < .12 or .27 < t < .30:
                i = 4 if (x + y) % 2 or t < .1 else 3
            if .70 < t < .74 and (x + y) % 2:
                i = 2
            if y > y1 - 9:
                i -= 1
            if y < y0 + 2:
                i = 1
            b.px(x, y, LACK[i])
    # Säulen aus Messing mit gedrehter Rille
    for x, k in ((x0 + 1, 0), (x1 - 2, 2)):
        for y in range(y0 + 2, y1 - 4):
            r = (y // 2) % 3
            b.px(x, y, MESS[max(1, (5, 4, 3)[r] - k)]); b.px(x + 1, y, MESS[max(0, (3, 2, 1)[r] - k // 2)])
        for y in (y0 + 2, y1 - 5):
            b.px(x - 1, y, MESS[max(1, 4 - k)]); b.px(x, y, MESS[6 - k]); b.px(x + 1, y, MESS[4 - k // 2]); b.px(x + 2, y, MESS[max(1, 2 - k // 2)])
    b.rect(x0, y0 + 2, x0, y1, LACK[5]); b.rect(x1, y0 + 2, x1, y1, LACK[1])
    # Sockel mit Messing-Leiste
    b.rect(x0, y1 - 4, x1, y1 - 4, LACK[1])
    for x in range(x0, x1 + 1):
        t = (x - x0) / w
        b.px(x, y1 - 3, MESS[5 if t < .3 else 4 if t < .7 else 2]); b.px(x, y1 - 2, MESS[2 if t < .7 else 1])
        b.px(x, y1 - 1, LACK[2 if t < .7 else 1]); b.px(x, y1, LACK[1 if t < .7 else 0])
        if (x - x0) % 6 == 3 and x < x1:
            b.px(x, y1 - 3, MESS[6 if t < .6 else 4]); b.px(x + 1, y1 - 2, MESS[0])


def kopf(b, x0, y0, x1, phase, farbe):
    """Kopfleiste, 9 hoch: gewölbter Lack, Lämpchen, unten Bommel-Borte aus Messing"""
    r = farbe
    for y in range(y0, y0 + 7):
        for x in range(x0, x1 + 1):
            t = (x - x0) / (x1 - x0)
            i = (4, 5, 4, 3, 3, 2, 1)[y - y0] - (1 if t > .72 else 0)
            if y == y0 + 1 and t > .5:
                i -= 1
            b.px(x, y, r[max(0, i)])
    for i, x in enumerate(range(x0 + 4, x1 - 2, 5)):
        b.rect(x - 1, y0 + 2, x + 1, y0 + 4, r[1])
        lampe(b, x, y0 + 3, phase == "alle" or (i + phase) % 4 == 0)
    for x in range(x0, x1 + 1):
        t = (x - x0) / (x1 - x0)
        b.px(x, y0 + 7, MESS[(5 if t < .5 else 4) if x % 3 else 2])
    b.px(x0, y0, None)


def walze(b, x0, y0, x1, y1, hell=True):
    """gewölbte Walze: oben und unten im Schatten, seitlich eine Rille"""
    h = y1 - y0
    for y in range(y0, y1 + 1):
        t = abs((y - y0) / h - .46) * 2
        i = 4 if t < .42 else 3 if t < .66 else 2 if t < .84 else 1 if t < .97 else 0
        for x in range(x0, x1 + 1):
            k = i - (1 if x == x1 else 0)
            if i > 1 and hsh(x, y, 71) < .05:
                k -= 1
            b.px(x, y, WALZE[max(0, k)])


def rahmen(b, x0, y0, x1, y1):
    """Messing-Rahmen um ein Fenster mit Nieten"""
    b.rect(x0, y0, x1, y1, NACHT[0])
    b.rect(x0, y0, x1, y0, MESS[5]); b.rect(x0 + (x1 - x0) * 2 // 3, y0, x1, y0, MESS[4])
    b.rect(x0, y0, x0, y1, MESS[4]); b.rect(x1, y0 + 1, x1, y1, MESS[2]); b.rect(x0 + 1, y1, x1, y1, MESS[1])
    for x, y in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
        b.px(x, y, MESS[6 if x == x0 else 5])


def ablage(b, x0, y0, x1, y1, muenzen=False, rauf=False):
    """Vertiefung für den Preis: dunkler Samt, Messing-Lippe unten"""
    b.rect(x0, y0, x1, y1, OUT)
    for y in range(y0 + 1, y1):
        for x in range(x0 + 1, x1):
            b.px(x, y, NACHT[0 if y == y0 + 1 else 2 if (x + y * 2) % 7 == 0 else 1])
    b.rect(x0, y1, x1, y1, MESS[3]); b.rect(x0, y1, x0 + (x1 - x0) // 2, y1, MESS[5]); b.px(x1, y1, MESS[1])
    if muenzen:
        for i, x in enumerate(range(x0 + 3, x1 - 3, 4)):
            y = y1 - 2 - (1 if i % 3 == 1 else 0)
            b.px(x, y, MESS[6]); b.px(x + 1, y, MESS[4]); b.px(x, y + 1, MESS[3]); b.px(x + 1, y + 1, MESS[1]); b.px(x + 2, y + 1, MESS[2])


def hebel(b, x, y_kugel, y_halter, farbe):
    """Chrom-Stange mit Kugel, Halterung am Gehäuse; x = linke Spalte der Halterung"""
    s = Bild(b.w, b.h)
    for y in range(y_halter, y_halter + 10):
        s.px(x, y, CHROM[3 if y - y_halter < 8 else 1]); s.px(x + 1, y, CHROM[1])
    s.px(x, y_halter, CHROM[4]); s.px(x, y_halter + 4, MESS[5]); s.px(x + 1, y_halter + 4, MESS[2])
    for y in range(y_kugel + 2, y_halter + 6):
        s.px(x + 3, y, CHROM[4] if y % 6 else CHROM[2]); s.px(x + 4, y, CHROM[1])
    s.rect(x + 2, y_halter + 5, x + 4, y_halter + 6, CHROM[2]); s.px(x + 2, y_halter + 5, CHROM[3])
    s.blob(x + 4, y_kugel + .5, 2.6, 2.6, farbe, spec=False); s.px(x + 3, y_kugel - 1, farbe[-1])
    s.umriss()
    b.drauf(s, 0, 0)


def klein(phase, win=False):
    b = Bild(64, 48)
    g = Bild(64, 48)
    gehaeuse(g, 3, 7, 53, 46)
    rahmen(g, 6, 11, 50, 30)
    for cx in (15, 29, 43):
        g.rect(cx - 7, 12, cx + 6, 29, NACHT[0])
        walze(g, cx - 6, 13, cx + 5, 28)
    for x in (21, 22, 35, 36):
        g.rect(x, 12, x, 29, LACK[2] if x % 2 else LACK[1])
    # Gewinnlinien-Zeiger links und rechts
    c = MESS if win else ROSA
    for x, d in ((7, 0), (49, 1)):
        g.px(x, 19, c[3]); g.px(x, 20, c[5]); g.px(x, 21, c[4]); g.px(x, 22, c[2])
    # Münzschlitz
    g.rect(23, 31, 33, 32, MESS[2]); g.rect(23, 31, 29, 31, MESS[5]); g.rect(26, 32, 30, 32, OUT)
    ablage(g, 8, 33, 48, 41, muenzen=win)
    g.umriss()
    k = Bild(64, 48)
    kopf(k, 1, 1, 55, "alle" if win else phase, [MESS[i] for i in (0, 1, 2, 3, 4, 5)] if win else ROSA)
    k.umriss()
    b.drauf(g, 0, 0); b.drauf(k, 0, 0)
    hebel(b, 56, 14 if win else 8, 20, ROSA)
    return b.im


def reel4(phase, win=False):
    """22x48 Anbau: Fenster innen 12x14 um (11, 21)"""
    b = Bild(22, 48)
    g = Bild(22, 48)
    gehaeuse(g, 1, 8, 20, 46)
    rahmen(g, 3, 12, 18, 29)
    walze(g, 5, 14, 16, 27)
    s = Bild(22, 48)
    s.rect(7, 32, 14, 39, MESS[2]); s.rect(7, 32, 14, 32, MESS[5]); s.rect(7, 32, 7, 39, MESS[4]); s.rect(8, 39, 14, 39, MESS[1])
    s.rows(9, 33, ["1..1", "1..1", "1111", "...1", "...1"], {"1": MESS[0]}); s.rows(10, 33, ["..5", "..5", "...", "...", "..."], {"5": MESS[5]})
    s.umriss(); g.drauf(s, 0, 0)
    g.umriss()
    k = Bild(22, 48)
    kopf(k, 1, 1, 20, "alle" if win else phase, [MESS[i] for i in (0, 1, 2, 3, 4, 5)] if win else ROSA)
    k.umriss()
    b.drauf(g, 0, 0); b.drauf(k, 0, 0)
    return b.im


def gross(phase, art="ruhe"):
    """64x80 (Bild beginnt bei x0/y0 aus renderBig). Walzen je 13x41 ab x=11/25/39, y=13; Preisfeld y 66..75"""
    b = Bild(64, 80)
    g = Bild(64, 80)
    gehaeuse(g, 2, 9, 59, 78)
    rahmen(g, 9, 11, 53, 55)
    for x in (11, 25, 39):
        walze(g, x, 13, x + 12, 53)
        for y in (26, 27, 40):               # Fugen zwischen den drei Reihen
            g.rect(x, y, x + 12, y, WALZE[2]) if y != 27 else None
    for x in (24, 38):
        g.rect(x, 12, x, 54, MESS[2]); g.px(x, 12, MESS[5]); g.px(x, 54, MESS[1])
    # Schildchen für die Linien-Anzeige mit zwei Edelsteinen
    g.rect(14, 57, 47, 63, NACHT[0]); g.rect(15, 58, 46, 62, NACHT[2]); g.rect(15, 58, 46, 58, NACHT[1])
    g.rect(14, 63, 47, 63, MESS[3]); g.rect(14, 63, 30, 63, MESS[4])
    for x in (10, 51):
        g.rows(x - 2, 58, ["..o..", ".oao.", "oabdo", ".odo.", "..o.."], {"o": OUT, "a": ROSA[5], "b": ROSA[4], "d": ROSA[2]})
    ablage(g, 6, 65, 55, 74, muenzen=False)
    g.umriss()
    k = Bild(64, 80)
    farbe = ROSA if art in ("ruhe", "dreh") else [MESS[i] for i in (0, 1, 2, 3, 4, 5)]
    kopf(k, 1, 1, 60, "alle" if art == "win" else phase, farbe)
    k.umriss()
    b.drauf(g, 0, 0); b.drauf(k, 0, 0)
    return b.im


def grosser_hebel(gezogen):
    b = Bild(12, 56)
    hebel(b, 1, 14 if gezogen else 4, 36, ROSA)
    return b.im


def add_automat47(sheets):
    _, fw, fh, a = sheets["slot_machine"]
    sheets["slot_machine"] = (streifen([klein(0), klein(1), klein(2), klein(3), klein(0, True)]), fw, fh,
                              {"idle": {"frames": [0, 1, 2, 3], "fps": 1}, "spin": {"frames": [0, 1, 2, 3], "fps": 5}, "win": {"frames": [4], "fps": 1}})
    _, fw, fh, a = sheets["slot_reel4"]
    sheets["slot_reel4"] = (streifen([reel4(0), reel4(1), reel4(2), reel4(3), reel4(0, True)]), fw, fh,
                            {"idle": {"frames": [0, 1, 2, 3], "fps": 1}, "spin": {"frames": [0, 1, 2, 3], "fps": 5}, "win": {"frames": [4], "fps": 1}})
    fr = [gross(p) for p in range(4)] + [gross(p, "frei") for p in range(4)] + [gross(0, "win")]
    sheets["slot_gross"] = (streifen(fr), 64, 80, {
        "idle": {"frames": [0, 1, 2, 3], "fps": 1}, "spin": {"frames": [0, 1, 2, 3], "fps": 5},
        "frei": {"frames": [4, 5, 6, 7], "fps": 2}, "win": {"frames": [8], "fps": 1}})
    sheets["slot_hebel"] = (streifen([grosser_hebel(False), grosser_hebel(True)]), 12, 56, {"oben": {"frames": [0], "fps": 1}, "unten": {"frames": [1], "fps": 1}})
