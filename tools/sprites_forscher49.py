"""Runde 49: Forscherhaus im Dorf, Kisten der Forscher-Reisen und die Bilder der Reiseziele.
`forscher` (104x60, Boden unten): links das Regal der Ausstellung (Fächer bei (15,8), (4,33), (24,33), je 16x16), rechts das Haus.
`forscher_ding` (16x16): kiste, kiste_gold, rucksack für den Trupp im Dorf.
`reisekiste` (36x32): zu, auf, gold_zu, gold_auf für das Fenster.
`reiseziel` (72x44): ein Landschaftsbild je Ziel.
"""
import math

from mal47 import OUT, Bild, hsh, hx, ramp, streifen

HOLZ = ramp("#2c1712", "#4a291b", "#6b3f27", "#8c5935", "#ad7747", "#cc9a62", "#e8c48c")
BALKEN = ramp("#1f1012", "#371c17", "#50301f", "#6e4529", "#8e5e37", "#b0804e", "#d0a878")
DACH = ramp("#10232f", "#183848", "#235264", "#317083", "#4a909e", "#74b2b6", "#aad6d0")
STEIN = ramp("#221d34", "#352e4b", "#4b4363", "#655c7e", "#847a9b", "#a69cb9", "#cbc3d6")
PUTZ = ramp("#5a4038", "#7d5c4c", "#a07d64", "#bf9c7c", "#d8ba96", "#ead3b0", "#f8ead0")
MESS = ramp("#46260f", "#744214", "#a5671e", "#cf922f", "#ecbb4e", "#fbdc80", "#fff4c4")
GLAS = ramp("#5a2c14", "#a3561c", "#e08a2c", "#f8b84c", "#fddc84", "#fff3c0")
MOOS = ramp("#1f3b30", "#2f5c3f", "#4a8350", "#78ab62")
ROT = ramp("#3a0f1c", "#64182a", "#92283a", "#c0434c", "#e06c66", "#f6a08c")


def bretter(b, x0, y0, x1, y1, r, seed, h=4, base=3):
    """waagerechte Bohlen mit Fugen, Stößen, Maserung und Ästen"""
    for y in range(y0, y1 + 1):
        k = (y - y0) // h
        t = (y - y0) % h
        stoss = x0 + 5 + int(hsh(k, 1, seed) * max(1, x1 - x0 - 8))
        for x in range(x0, x1 + 1):
            i = base + (1 if t == 0 else 0) - (2 if t == h - 1 else 0)
            q = hsh(x // 3, y, seed + k)
            if q < .16:
                i -= 1
            elif q > .9:
                i += 1
            if x == stoss and t < h - 1:
                i = base - 2
            if (x - x0) / max(1, x1 - x0) > .8:
                i -= 1
            b.px(x, y, r[max(0, min(6, i))])


def regal(b):
    """Ausstellungs-Regal: Giebeldach mit Schindeln, ein Fach oben, zwei unten, Lampe im Giebel"""
    dunkel, d2 = hx("#1c1230"), hx("#281a42")
    # Rückwand mit Samt-Muster
    for x0, y0, x1, y1 in ((13, 8, 32, 26), (3, 32, 42, 51)):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                b.px(x, y, d2 if (x + y) % 6 == 0 and (x - y) % 6 == 0 else dunkel)
    # warmer Schein aus dem Giebel
    for x in range(16, 30):
        for y in range(8, 12):
            if abs(x - 22.5) < 7 - (y - 8) * 1.4 and (x + y) % 2 == 0:
                b.px(x, y, hx("#4a2c4a"))
    # unteres Möbel
    for x in (1, 2, 43, 44):
        for y in range(30, 58):
            b.px(x, y, BALKEN[5 if x in (1, 43) else 3])
    b.quader(0, 28, 45, 31, HOLZ, base=4, seed=4, tex=.2)
    b.quader(22, 32, 23, 51, BALKEN, base=4, seed=8, tex=.1)
    b.quader(1, 52, 44, 54, HOLZ, base=4, seed=6, tex=.2)
    bretter(b, 3, 55, 42, 57, BALKEN, 5, 3, 2)
    # oberes Fach
    for x in (11, 12, 33, 34):
        for y in range(8, 28):
            b.px(x, y, BALKEN[5 if x in (11, 33) else 3])
    # Giebel mit Schindeln
    for y in range(0, 9):
        w = 3 + int(y * 1.55)
        for x in range(23 - w, 23 + w):
            t = (x + (y // 3) * 2) % 4
            i = 4 if y % 3 == 0 else 3
            i -= 1 if t == 0 else 0
            i -= 1 if x > 23 + w * .45 else 0
            i += 1 if x < 23 - w * .55 else 0
            b.px(x, y, DACH[max(0, min(6, i))])
    b.quader(8, 8, 37, 9, HOLZ, base=4, seed=2, tex=.15)
    # Stern aus Messing im Giebel
    b.rows(20, 2, ["..5...", "..4...", "354432", ".4332.", ".3..2."], {str(i): MESS[i] for i in range(7)})
    # Konsolen-Bretter, Messing-Schildchen unter jedem Fach
    b.quader(12, 25, 33, 27, HOLZ, base=4, seed=3, tex=.2)
    for x, y in ((20, 26), (10, 53), (30, 53)):
        b.rect(x, y, x + 5, y + 1, MESS[2]); b.rect(x, y, x + 4, y, MESS[5]); b.px(x + 1, y + 1, MESS[0]); b.px(x + 3, y + 1, MESS[0])
    for x, y, c in ((0, 57, 1), (1, 56, 2), (2, 57, 3), (3, 57, 1), (40, 57, 2), (41, 57, 1), (0, 28, 2), (1, 28, 3), (0, 29, 1)):
        b.px(x, y, MOOS[c])


def fenster(b, x, y, w, h):
    b.rect(x - 1, y - 1, x + w, y + h, BALKEN[1])
    b.rect(x - 1, y - 1, x + w, y - 1, BALKEN[5])
    for j in range(h):
        for i in range(w):
            v = 4 - (abs(i - w * .4) + abs(j - h * .55)) * .55
            b.px(x + i, y + j, GLAS[max(1, min(5, int(v + hsh(i, j, 3) * .8)))])
    b.rect(x + w // 2, y, x + w // 2, y + h - 1, BALKEN[2]); b.rect(x, y + h // 2, x + w - 1, y + h // 2, BALKEN[2])
    b.rect(x - 2, y + h, x + w + 1, y + h, HOLZ[5]); b.rect(x - 2, y + h + 1, x + w + 1, y + h + 1, HOLZ[2])


def haus(b, fr):
    ox = 48
    # Steinfuß
    b.quader(ox + 3, 50, ox + 50, 57, STEIN, base=3, seed=12, fugen=4, tex=.16)
    # Wand: Putz zwischen Balken
    for y in range(29, 50):
        for x in range(ox + 5, ox + 49):
            i = 4
            t = (x - ox) / 50
            i -= 1 if t > .7 else 0
            i -= 1 if y < 33 else 0                       # Dachschatten
            i -= 1 if y < 31 else 0
            q = hsh(x, y, 4)
            i += -1 if q < .10 else 1 if q > .94 else 0
            b.px(x, y, PUTZ[max(0, min(6, i))])
    for x, y in ((9, 45), (10, 46), (11, 46), (12, 47), (45, 38), (44, 39), (44, 40)):   # Risse im Putz
        b.px(ox + x, y, PUTZ[1])
    for x in (5, 20, 33, 47):
        b.zyl(ox + x, 29, ox + x + 2, 49, BALKEN)
    b.quader(ox + 4, 48, ox + 50, 50, BALKEN, base=4, seed=3, tex=.2)
    for k in range(9):                                    # Strebe
        b.px(ox + 8 + k, 47 - k * 2, BALKEN[4]); b.px(ox + 9 + k, 47 - k * 2, BALKEN[2]); b.px(ox + 8 + k, 46 - k * 2, BALKEN[4]); b.px(ox + 9 + k, 46 - k * 2, BALKEN[2])
    # Tür mit rundem Bogen und Bullauge
    b.blob(ox + 27.5, 39, 6.4, 7.5, STEIN, e=2.4, spec=False); b.rect(ox + 21, 40, ox + 33, 57, STEIN[3])
    for y in range(38, 57, 4):
        b.px(ox + 21, y, STEIN[1]); b.px(ox + 33, y, STEIN[1]); b.px(ox + 21, y + 1, STEIN[5])
    for y in range(35, 58):
        for x in range(ox + 23, ox + 32):
            if y < 37 and abs(x - ox - 27) > 2 + (y - 35) * 1.2:
                continue
            i = 4 if (x - ox - 23) % 3 == 0 else 3
            i -= 1 if x > ox + 29 else 0
            i -= 1 if hsh(x, y // 2, 9) < .2 else 0
            b.px(x, y, ROT[max(0, min(5, i - 1))])
    for y in (42, 53):
        b.rect(ox + 23, y, ox + 31, y, MESS[2]); b.px(ox + 24, y, MESS[5])
    b.rows(ox + 25, 37, [".333.", "34453", "35543", "34433", ".332."], {"3": BALKEN[2], "4": GLAS[3], "5": GLAS[4], "2": BALKEN[1]})
    b.px(ox + 30, 48, MESS[5]); b.px(ox + 30, 49, MESS[2])
    b.rect(ox + 21, 57, ox + 33, 57, STEIN[5]); b.rect(ox + 20, 58, ox + 34, 58, STEIN[3]); b.rect(ox + 20, 59, ox + 34, 59, STEIN[1])
    fenster(b, ox + 10, 36, 8, 8)
    fenster(b, ox + 37, 36, 8, 8)
    # Blumenkasten unter dem linken Fenster
    b.quader(ox + 8, 46, ox + 19, 48, HOLZ, base=3, seed=5)
    for i, c in enumerate("#7ac862 #ff8aa8 #4a8a4a #ffd166 #7ac862 #c890ff #4a8a4a #ff8aa8 #7ac862 #ffd166 #4a8a4a".split()):
        b.px(ox + 8 + i, 45 - (1 if c not in ("#7ac862", "#4a8a4a") else 0), c)
        b.px(ox + 8 + i, 45, "#3a7a44" if i % 2 else "#5aa850")
    # Dach: Schindeln mit Licht links, Moos, Traufe
    for y in range(9, 31):
        t = (y - 9) / 21
        w0, w1 = int(17 - t * 17), int(37 + t * 17)
        for x in range(ox + w0, ox + w1 + 1):
            if x >= b.w:
                continue
            reihe = (y - 9) // 4
            u, v = (x + (reihe % 2) * 3) % 6, (y - 9) % 4
            i = [5, 4, 3, 1][v]
            if u == 0:
                i = 1
            elif u == 1 and v < 3:
                i += 1
            p = (x - ox - w0) / (w1 - w0)
            i -= 1 if p > .55 else 0
            i -= 1 if p > .85 else 0
            i -= 1 if hsh((x + (reihe % 2) * 3) // 6, reihe, 6) < .25 else 0
            if hsh((x + (reihe % 2) * 3) // 6, reihe, 16) < .10 and v < 3 and u:
                b.px(x, y, MOOS[min(3, max(0, 3 - v))])
            else:
                b.px(x, y, DACH[max(0, min(6, i))])
    b.quader(ox + 16, 7, ox + 38, 9, HOLZ, base=4, seed=9, tex=.2)
    b.quader(ox, 30, min(b.w - 1, ox + 55), 31, BALKEN, base=4, seed=10, tex=.2)
    # Dachgaube mit rundem Fenster und Fernrohr
    b.blob(ox + 17, 21, 8, 8.6, PUTZ, e=2.6, spec=False)
    for x in range(-9, 10):                                # Gaubendach
        h = int(abs(x) * .62)
        for k in range(3):
            b.px(ox + 17 + x, 11 + h + k, DACH[[6, 4, 2][k]] if x < 4 else DACH[[4, 3, 1][k]])
    b.blob(ox + 17, 21.5, 5, 5, BALKEN, e=2, spec=False)
    for y in range(17, 26):
        for x in range(ox + 13, ox + 21):
            if (x + .5 - ox - 17) ** 2 + (y + .5 - 21.5) ** 2 < 13:
                b.px(x, y, GLAS[4 if (x - ox) + (y - 14) < 24 else 3 if (x - ox) + y < 41 else 2])
    b.rect(ox + 17, 18, ox + 17, 24, BALKEN[2]); b.rect(ox + 14, 21, ox + 20, 21, BALKEN[2])
    # Fernrohr oben auf dem First
    for k in range(13):
        x, y = ox + 26 + k, 5 - k // 3
        d = 1 if k < 5 else 2 if k < 10 else 3
        for j in range(-d + 1, d + 1):
            c = MESS[max(0, min(6, 4 - j))]
            if k in (5, 10):
                c = MESS[max(0, 2 - j)] if j > -d + 1 else MESS[5]
            b.px(x, y + j, c)
    b.px(ox + 39, 1, "#aee8ff"); b.px(ox + 39, 2, "#6ab8e0"); b.px(ox + 39, 0, "#e8fbff")
    b.zyl(ox + 30, 5, ox + 31, 8, BALKEN)
    # Fahnenmast am rechten Giebel: Fahne weht in vier Bildern
    b.zyl(ox + 44, 2, ox + 45, 15, BALKEN)
    b.px(ox + 44, 1, MESS[5]); b.px(ox + 45, 1, MESS[3])
    for i in range(9):
        d = round(math.sin((i * .8) - fr * math.pi / 2) * (.3 + i * .11))
        for j in range(5):
            if ox + 46 + i >= b.w:
                continue
            b.px(ox + 46 + i, 3 + j + d, ROT[max(1, min(5, (4 if j < 2 else 3) - (1 if math.sin(i * .8 - fr * math.pi / 2) > .4 else 0)))])
        if ox + 46 + i < b.w and i in (3, 4):
            b.px(ox + 46 + i, 5 + d, MESS[5])
    # Laterne neben der Tür, Kompass-Schild am Balken
    b.rows(ox + 35, 40, [".2.", "353", "454", "343", ".2."], {"2": MESS[1], "3": MESS[3], "4": GLAS[4], "5": GLAS[5]})
    # Efeu an der linken Ecke
    for x, y, c in ((4, 49, 1), (5, 48, 2), (5, 47, 3), (4, 46, 2), (6, 46, 1), (5, 45, 2), (5, 44, 3), (4, 43, 1), (6, 43, 2), (6, 42, 3), (5, 41, 1),
                    (3, 51, 1), (4, 52, 2), (4, 51, 3), (6, 50, 2), (7, 49, 3), (49, 56, 1), (48, 57, 2), (47, 56, 3), (49, 57, 1)):
        b.px(ox + x, y, MOOS[c])


def forscher(fr):
    b = Bild(104, 60)
    r = Bild(104, 60); regal(r); r.umriss()
    h = Bild(104, 60); haus(h, fr); h.umriss()
    b.drauf(h, 0, 0); b.drauf(r, 0, 1)
    return b.im


# ---------------- Kisten ----------------
def kiste_klein(gold):
    b = Bild(16, 16)
    r, m = (MESS, ROT) if gold else (HOLZ, MESS)
    b.quader(2, 8, 13, 14, r, base=3, seed=3, tex=.2)
    b.blob(8, 6.6, 6.2, 4, r, e=3, spec=gold); b.rect(2, 7, 13, 7, r[1])
    for x in (4, 11):
        for y in range(4, 15):
            if b.has(x, y):
                b.px(x, y, m[4 if y < 8 else 3])
    b.rect(7, 6, 8, 9, STEIN[5] if gold else MESS[5]); b.px(8, 9, r[0]); b.px(7, 8, r[0])
    b.umriss()
    return b.im


def rucksack():
    b = Bild(16, 16)
    r = ramp("#23321f", "#38502c", "#53723a", "#74934c", "#9ab566", "#c4d88e")
    b.blob(8, 9, 3.4, 4.4, r, e=2.8, spec=False)
    b.rect(5, 3, 10, 4, ROT[3]); b.rect(5, 3, 9, 3, ROT[4]); b.px(5, 4, ROT[2]); b.px(10, 4, ROT[1])
    b.rect(6, 9, 9, 9, r[1]); b.px(7, 10, MESS[5])
    b.umriss()
    return b.im


def kiste(gold, auf):
    b = Bild(36, 32)
    r = MESS if gold else HOLZ
    band = ROT if gold else ramp("#2a2636", "#444058", "#666280", "#908cac", "#bcb8d0", "#e4e2ee")
    if auf:
        # offener Deckel hinten, Licht und Schätze
        b.blob(18, 6.5, 14, 6, r, e=3.2, spec=False)
        b.rect(6, 6, 29, 11, r[1])
        for x in range(6, 30):
            for y in range(5, 11):
                if (x + y) % 3 == 0:
                    b.px(x, y, r[0])
        for x in (8, 26):
            for y in range(1, 6):
                if b.has(x, y):
                    b.px(x, y, band[4]); b.px(x + 1, y, band[2])
        glut = ramp("#7a3c12", "#c06a1c", "#f0a83a", "#fdd870", "#fff6cc")
        for x in range(5, 31):
            h = 12 - int(2.6 * math.sin((x - 5) / 25 * math.pi) + hsh(x // 2, 2, 5) * 2)
            for y in range(h, 16):
                b.px(x, y, glut[1 + int(hsh(x, y, 8) * 3.6)] if y > h else glut[4] if x % 3 else glut[3])
        for x, y, c in ((10, 9, "#7ae8ff"), (11, 9, "#c8f8ff"), (10, 10, "#3aa0d0"), (11, 10, "#7ae8ff"), (23, 8, "#ff9ad0"), (24, 8, "#ffd8f0"), (23, 9, "#d05a9a"), (24, 9, "#ff9ad0"),
                        (17, 8, "#b8f08a"), (18, 8, "#e4ffc8"), (17, 9, "#6ab850"), (18, 9, "#b8f08a")):
            b.px(x, y, c)
    else:
        b.blob(18, 11, 15.4, 8.4, r, e=3.2, spec=False)
        for y in range(3, 15):                      # Bohlen-Wölbung
            for x in range(3, 34):
                if b.has(x, y) and y in (6, 9, 12):
                    b.px(x, y, r[1 if x > 24 else 2])
                elif b.has(x, y) and hsh(x // 3, y, 7) < .16:
                    b.px(x, y, r[3])
        for x in (8, 26):
            for y in range(2, 15):
                if b.has(x, y):
                    b.px(x - 1, y, band[4]); b.px(x, y, band[3]); b.px(x + 1, y, band[1])
    # Korpus
    b.quader(3, 16, 32, 29, r, base=3, seed=21, tex=.1)
    bretter(b, 4, 17, 31, 28, r, 13, 4, 3)
    b.rect(3, 15, 32, 16, r[1]); b.rect(3, 15, 32, 15, r[5])
    for x in (8, 26):
        b.rect(x - 1, 16, x + 1, 29, band[3]); b.rect(x - 1, 16, x - 1, 29, band[4]); b.rect(x + 1, 16, x + 1, 29, band[1])
        for y in (18, 23, 27):
            b.px(x, y, band[5]); b.px(x, y + 1, band[0])
    for x, y in ((3, 28), (3, 29), (4, 29), (32, 28), (32, 29), (31, 29)):
        b.px(x, y, band[3])
    s = band if gold else MESS
    yy = 17 if auf else 13
    b.rows(15, yy, [".4543.", "454332", "430032", "433032", "343221", ".2221."], {str(i): s[min(i, len(s) - 1)] for i in range(6)})
    b.umriss()
    return b.im


# ---------------- Reiseziele ----------------
W, H = 72, 44


def himmel(b, r, bis, sterne=0, seed=1):
    """Himmel in Stufen mit ausgefransten Grenzen (Muster 2x1), dazu Sterne"""
    n = len(r)
    for y in range(bis):
        for x in range(W):
            v = y / bis * n + ((x // 2 + y) % 2) * .45 - .2
            b.px(x, y, r[max(0, min(n - 1, int(v)))])
    for k in range(sterne):
        x, y = int(hsh(k, 1, seed) * W), int(hsh(k, 2, seed) * bis * .8)
        b.px(x, y, "#fff6d8" if k % 3 else "#c8b8ff")
        if k % 6 == 0:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                b.px(x + dx, y + dy, "#8a78c0")


def huegel(b, r, fn, seed, unten=H, saum=None):
    """Hügelkette: heller Rand oben, nach unten dunkler, körnig, Schatten rechts vom Gipfel"""
    n = len(r) - 1
    for x in range(W):
        y0 = int(fn(x))
        steig = fn(x + 1) - fn(x - 1)
        for y in range(max(0, y0), unten):
            d = y - y0
            i = n - 1 - d // 4 - (1 if steig > .4 else 0) + (1 if steig < -.4 else 0)
            q = hsh(x, y, seed)
            i += -1 if q < .13 else 1 if q > .93 else 0
            if d == 0:
                i = n
            b.px(x, y, r[max(0, min(n, i))])
        if saum and hsh(x, 5, seed) < .5:
            b.px(x, y0 - 1, saum)


def wasser(b, y0, y1, r, licht, lx=36, seed=2):
    n = len(r) - 1
    for y in range(y0, y1):
        for x in range(W):
            i = n - 1 - (y - y0) * n // max(1, y1 - y0)
            q = hsh((x + y * 3) // 5, y, seed)
            i += 1 if q > .82 else -1 if q < .16 else 0
            b.px(x, y, r[max(0, min(n, i))])
        w = 2 + (y - y0) * .5
        for x in range(int(lx - w), int(lx + w) + 1):
            if hsh(x // 2, y, seed + 4) < .45:
                b.px(x, y, licht)


def tanne(b, x, y, h, r):
    b.rect(x, y - 2, x, y, "#3a2018")
    for j in range(h):
        w = 1 + (j % 3) + j // 3
        for i in range(-w, w + 1):
            b.px(x + i, y - 2 - h + j, r[3 if i < -w + 2 else 1 if i > w - 2 or j % 3 == 2 else 2])
    b.px(x, y - 3 - h, r[3])


def teil(b, fn):
    """Vordergrund-Teil mit dunklem Umriss"""
    t = Bild(W, H); fn(t); t.umriss(); b.drauf(t, 0, 0)


def pilz(t, x, y, h, w, r, st=PUTZ):
    t.zyl(x - w // 4, y - h, x + w // 4, y, st)
    t.blob(x + .5, y - h, w / 2 + 1, w * .36 + 1, r, e=2.3)
    for yy in range(int(y - h + w * .08) + 1, y - h + w):
        for xx in range(x - w, x + w + 1):
            if t.has(xx, yy) and abs(xx - x) > w // 4 and yy > y - h + w * .1:
                t.px(xx, yy, (0, 0, 0, 0))
    for k in range(-w // 2 + 1, w // 2 + 1):
        t.px(x + k, int(y - h + w * .1) + 1, st[4 if k % 2 else 2])
    for k in range(max(2, w // 3)):
        a, c = x - w // 3 + int(hsh(k, x, 1) * w * .7), y - h - int(hsh(k, x, 2) * w * .25)
        t.px(a, c, "#fff4d8"); t.px(a + 1, c, "#f0d8b8")


def pilzhain():
    b = Bild(W, H)
    himmel(b, ramp("#14203a", "#1c3148", "#264655", "#345e60", "#4c7a68"), 30, 6, 4)
    g = ramp("#10282c", "#173a38", "#205044", "#2f6a4e", "#48885a", "#70a868")
    for k in range(9):
        tanne(b, 3 + k * 8 + int(hsh(k, 1, 7) * 4), 29 + int(hsh(k, 2, 7) * 3), 10 + int(hsh(k, 3, 7) * 7), ramp("#0e2230", "#14303a", "#1c4246", "#2a5852"))
    huegel(b, g, lambda x: 29 + 2.4 * math.sin(x * .13 + 1), 3, saum="#88c070")
    lila = ramp("#38143c", "#5c2058", "#883474", "#b44e8a", "#da769e", "#f4a8b8", "#ffdcd8")
    blau = ramp("#0e2c50", "#164878", "#226c9c", "#3696ba", "#5cc0d0", "#98e4e0", "#d8fff4")
    teil(b, lambda t: pilz(t, 20, 38, 19, 22, ROT + [hx("#ffd0b8")]))
    teil(b, lambda t: pilz(t, 47, 40, 13, 15, lila))
    teil(b, lambda t: pilz(t, 62, 37, 9, 10, blau))
    teil(b, lambda t: pilz(t, 33, 41, 6, 8, blau))
    teil(b, lambda t: (t.blob(56, 39, 5, 2.6, HOLZ, e=3, spec=False), t.blob(51.5, 39, 2, 2.6, ramp("#6b3f27", "#8c5935", "#cc9a62", "#e8c48c", "#f8e0b0"), e=2, spec=False)))
    for k in range(26):
        x, y = int(hsh(k, 8, 2) * W), 36 + int(hsh(k, 9, 2) * 8)
        b.px(x, y, g[5]); b.px(x, y - 1, g[4])
    for x, y in ((8, 20), (39, 17), (58, 22), (30, 27), (66, 14)):
        b.px(x, y, "#fff2a0"); b.px(x + 1, y, "#b8c060"); b.px(x - 1, y, "#b8c060"); b.px(x, y + 1, "#b8c060"); b.px(x, y - 1, "#b8c060")
    return b


def zahnrad(t, cx, cy, r0, m, n):
    for y in range(int(cy - r0) - 3, int(cy + r0) + 4):
        for x in range(int(cx - r0) - 3, int(cx + r0) + 4):
            dx, dy = x + .5 - cx, y + .5 - cy
            d, a = math.hypot(dx, dy), math.atan2(dy, dx)
            if d > r0 + (2.4 if math.cos(a * n) > .1 else 0) or d < r0 * .26:
                continue
            i = 3 - (dx * .5 + dy * .7) / r0 * 1.8
            if r0 * .55 < d < r0 * .72:
                i -= 1.4
            i += -1 if hsh(x, y, 5) < .1 else 0
            t.px(x, y, m[max(0, min(6, int(i + .5)))])


def werkstatt():
    b = Bild(W, H)
    w = ramp("#1c1420", "#2a1d2a", "#3a2934", "#4e3840", "#66494c")
    for y in range(H):
        for x in range(W):
            v, o = y % 6, (y // 6 % 2) * 5
            i = 2 + (1 if v == 0 else 0) - (2 if v == 5 or (x + o) % 11 == 0 else 0)
            i += -1 if hsh(x, y, 2) < .12 else 1 if hsh((x + o) // 11, y // 6, 9) > .8 else 0
            d = math.hypot((x - 50) * .7, y - 14)
            i += 1 if d < 16 else 0
            i -= 1 if d > 34 else 0
            b.px(x, y, w[max(0, min(4, i))])
    teil(b, lambda t: zahnrad(t, 15, 15, 10.5, MESS, 10))
    teil(b, lambda t: zahnrad(t, 31, 24, 7, ramp("#241c30", "#3a3248", "#565068", "#78748e", "#a09cb4", "#c8c6d6", "#ecebf4"), 8))
    def lampe(t):
        t.rect(50, 0, 50, 7, HOLZ[1]); t.blob(50.5, 10, 6, 3.4, DACH, e=2.4, spec=False); t.rect(48, 13, 52, 14, GLAS[5])
    teil(b, lampe)
    for y in range(15, 32):
        for x in range(W):
            if abs(x - 50) < (y - 13) * .62 and (x + y) % 2 == 0:
                c = b.p[x, y]
                b.px(x, y, (min(255, c[0] + 62), min(255, c[1] + 40), min(255, c[2] + 12), 255))
    def tisch(t):
        t.quader(28, 32, 70, 34, HOLZ, base=4, seed=2, tex=.2); t.quader(32, 35, 34, 43, BALKEN, base=3, seed=4); t.quader(63, 35, 65, 43, BALKEN, base=3, seed=5)
        t.quader(35, 37, 62, 38, BALKEN, base=3, seed=7)
    teil(b, tisch)
    def zeug(t):
        t.zyl(38, 24, 43, 31, ROT + [hx("#ffd0b8")]); t.rect(38, 26, 43, 26, MESS[4]); t.rect(39, 22, 42, 23, MESS[3]); t.px(40, 21, MESS[5])
        t.quader(52, 27, 60, 31, STEIN, base=3, seed=5); t.rect(54, 24, 55, 26, STEIN[4]); t.rect(52, 23, 57, 24, STEIN[5])
        t.rows(46, 27, ["..45..", ".4554.", "453354", "45..54", ".4554."], {str(i): MESS[i] for i in range(7)})
    teil(b, zeug)
    teil(b, lambda t: (t.quader(3, 34, 17, 43, HOLZ, base=3, seed=9, fugen=5), t.rect(3, 38, 17, 38, HOLZ[1])))
    teil(b, lambda t: zahnrad(t, 10, 32, 3.4, MESS, 6))
    for x, y in ((44, 20), (56, 18), (60, 25), (40, 17), (53, 21)):
        b.px(x, y, "#ffe8a8")
    return b


def nebelkueste():
    b = Bild(W, H)
    himmel(b, ramp("#1a2240", "#283556", "#3c4e6e", "#587088", "#7c98a4", "#a4bcbc"), 27, 5, 9)
    wasser(b, 25, H, ramp("#101c34", "#182c48", "#24425e", "#345c74", "#4e7e8c", "#80aeb0"), "#fbe0a0", 54)
    f = ramp("#1a1a2e", "#282a42", "#3a3e5a", "#525876", "#707894", "#98a2b6")
    teil(b, lambda t: huegel(t, f, lambda x: 21 + x * .28 + 2 * math.sin(x * .5) if x < 30 else 60, 4))
    def turm(t):
        for y in range(9, 27):
            hw = 3 + (y - 9) * .16
            for x in range(int(14 - hw), int(14 + hw) + 1):
                v = 5 - int((x - 14 + hw) / (2 * hw) * 4)
                streif = ((y - 9) // 4) % 2 == 0
                t.px(x, y, (ROT if streif else PUTZ[1:])[max(0, min(5, v))])
        t.quader(10, 7, 18, 8, STEIN, base=3, seed=3); t.rect(12, 3, 16, 6, GLAS[4]); t.rect(12, 3, 12, 6, GLAS[5]); t.rect(16, 3, 16, 6, GLAS[2])
        t.blob(14.5, 2.4, 3.4, 2.4, DACH, e=2, spec=False)
    for x in range(18, W):                                  # Lichtkegel
        for y in range(H):
            if abs(y - 5 - (x - 18) * .10) < 1 + (x - 18) * .10 and (x + y) % 2 == 0 and y < 26:
                c = b.p[x, y]; b.px(x, y, (min(255, c[0] + 50), min(255, c[1] + 44), min(255, c[2] + 14), 255))
    teil(b, turm)
    def boot(t):
        for j, (a, c) in enumerate(((44, 64), (45, 63), (46, 62), (48, 60))):
            for x in range(a, c):
                t.px(x, 31 + j, HOLZ[5 if j == 0 else 4 - j + (1 if x < 50 else 0)])
        t.zyl(53, 14, 53, 31, HOLZ)
        for y in range(15, 29):
            for x in range(54, 54 + int((y - 13) * .55)):
                t.px(x, y, PUTZ[5 if x < 57 else 4 if (y % 5) else 3])
            for x in range(52 - int((y - 14) * .3), 53):
                t.px(x, y, PUTZ[4])
        t.rect(54, 12, 57, 13, ROT[3])
    teil(b, boot)
    for k in range(5):                                      # Nebelbänke: Streifen mit Lücken
        y, x0, l = 24 + k * 4, int(hsh(k, 1, 6) * 50) - 6, 20 + int(hsh(k, 2, 6) * 22)
        for x in range(x0, x0 + l):
            for j in (0, 1):
                e = min(x - x0, x0 + l - x)
                if 0 <= x < W and (e > 5 or (x + j) % 2 == 0) and (j == 0 or e > 3):
                    c = b.p[x, y + j] if y + j < H else (0, 0, 0, 255)
                    b.px(x, y + j, tuple(int(c[i] * .5 + (190, 210, 220)[i] * .5) for i in range(3)) + (255,))
    return b


def kristall(t, x, y, h, w, r, schief=0.0):
    for j in range(h):
        yy = y - j
        k = 1 if j < h * .72 else max(0, 1 - (j - h * .72) / (h * .28))
        hw = w * k / 2
        mx = x + schief * j
        for xx in range(math.floor(mx - hw), math.floor(mx + hw) + 1):
            u = (xx - mx) / max(.5, hw)
            i = 5 if u < -.35 else 3 if u < .3 else 2
            i += 1 if j > h * .72 and u < .3 else 0
            i -= 1 if j < 3 else 0
            t.px(xx, yy, r[max(0, min(6, i))])
    t.px(int(x - w * .2 + schief * h * .4), int(y - h * .4), r[6])


EIS = ramp("#10305a", "#18508a", "#247ab4", "#3aa6d2", "#6cd0e8", "#aef0f4", "#eaffff")
VIO = ramp("#2a1450", "#46247c", "#683ca8", "#8e5ccc", "#b688e4", "#dcb8f6", "#f8ecff")


def kristallsee():
    b = Bild(W, H)
    himmel(b, ramp("#120e2a", "#1a1640", "#242056", "#302c6a", "#403e7c"), 28, 9, 12)
    huegel(b, ramp("#16143a", "#201e4c", "#2c2c60", "#3c4078", "#545c92", "#7a88b0"), lambda x: 20 - 9 * max(0, 1 - abs(x - 18) / 16) - 6 * max(0, 1 - abs(x - 50) / 15) + 1.2 * math.sin(x * .9), 5, 30)
    wasser(b, 27, H, ramp("#0c1c40", "#103058", "#164a74", "#206c90", "#3492ac", "#66c4cc"), "#b8f8ff", 40)
    teil(b, lambda t: huegel(t, STEIN[:6], lambda x: 31 + abs(x - 6) * .55 + math.sin(x * .8) if x < 24 else 60, 6))
    teil(b, lambda t: huegel(t, STEIN[:6], lambda x: 33 + abs(x - 68) * .5 + math.sin(x * .7) if x > 54 else 60, 7))
    def kr(t):
        kristall(t, 5, 34, 17, 6, VIO, -.12); kristall(t, 17, 36, 13, 5, VIO, .22); kristall(t, 10, 36, 24, 8, EIS, .05)
    teil(b, kr)
    def kr2(t):
        kristall(t, 69, 38, 15, 5, EIS, .1); kristall(t, 58, 39, 10, 4, EIS, -.2); kristall(t, 63, 39, 19, 7, VIO, -.04)
    teil(b, kr2)
    teil(b, lambda t: kristall(t, 37, 33, 9, 5, EIS, .06))
    for x, y in ((10, 38), (11, 39), (9, 40), (10, 41), (63, 42), (64, 41), (37, 35), (38, 36), (37, 37)):
        b.px(x, y, "#8ae0f0")
    for x, y in ((26, 14), (45, 21), (52, 9), (29, 24)):
        b.px(x, y, "#dffcff"); b.px(x + 1, y, "#6cb0e0"); b.px(x, y + 1, "#6cb0e0")
    return b


def kugelbucht():
    b = Bild(W, H)
    himmel(b, ramp("#2a1c4e", "#4a2a68", "#7a3e7a", "#b05c80", "#e08a80", "#f8bc88"), 22, 5, 15)
    b.blob(50, 19, 7, 7, ramp("#d8685c", "#f08c5c", "#fab468", "#fdd880", "#fff0b0", "#fffbe0"), spec=False)
    wasser(b, 21, 36, ramp("#231c50", "#342e6a", "#4a4884", "#6a689c", "#9a88b0", "#dca8b0"), "#ffe0a0", 50)
    sand = ramp("#5a3a48", "#80545a", "#a8766a", "#c89a7c", "#e2be98", "#f6e0ba")
    huegel(b, sand, lambda x: 34 + 2.5 * math.sin(x * .09 + 2.4), 8)
    for x in range(W):
        y = int(34 + 2.5 * math.sin(x * .09 + 2.4))
        b.px(x, y - 1, "#f8f0f0" if hsh(x // 2, 1, 4) > .25 else "#c8b8d8")
    def palme(t):
        for k in range(24):
            x = 12 + int((k / 24) ** 2 * 7)
            t.px(x, 38 - k, HOLZ[4 if k % 3 else 2]); t.px(x + 1, 38 - k, HOLZ[3 if k % 3 else 1]); t.px(x + 2, 38 - k, HOLZ[2])
        gr = ramp("#123a34", "#1c5a44", "#2e7e50", "#54a45c", "#8cc870")
        for dx, dy, l in ((-1, -.35, 11), (1, -.4, 12), (-1, .3, 11), (1, .25, 13), (-.5, -.8, 7), (.6, -.8, 8)):
            for k in range(l):
                x, y = 20 + dx * k, 14 + dy * k + k * k * .045
                t.px(int(x), int(y), gr[4]); t.px(int(x), int(y) + 1, gr[3 if k % 2 else 2])
                if k % 2 == 0:
                    t.px(int(x), int(y) + 2, gr[1])
        t.blob(19, 16, 2, 2, HOLZ, spec=False); t.blob(22.5, 16.5, 2, 2, HOLZ, spec=False)
    teil(b, palme)
    for x, y, r, m in ((34, 39, 3.6, EIS), (43, 40, 3, MESS), (39.5, 34.5, 3, VIO), (57, 38.5, 4, ROT + [hx("#ffdccc")]), (65, 41, 2.6, EIS), (27, 41, 2.4, MESS), (50, 42, 2, VIO)):
        teil(b, lambda t, x=x, y=y, r=r, m=m: t.blob(x, y, r, r, m))
    teil(b, lambda t: t.rows(60, 31, ["..5..", ".454.", "55443", ".343.", ".3.2."], {str(i): ROT[i] for i in range(6)}))
    return b


def markt():
    b = Bild(W, H)
    himmel(b, ramp("#1a1436", "#281c4a", "#3a285e", "#523670", "#70487e", "#946088"), 32, 9, 21)
    huegel(b, ramp("#1c1838", "#28204a", "#362a5a", "#483a6c", "#5e4c7e"), lambda x: 25 + 3 * math.sin(x * .1), 5)
    huegel(b, ramp("#2c1e30", "#44303c", "#5e4648", "#7c6054", "#9c7e66"), lambda x: 35 + 1 * math.sin(x * .2), 9)
    def stand(t, x, w, a, c):
        t.zyl(x + 1, 22, x + 2, 40, BALKEN); t.zyl(x + w - 2, 22, x + w - 1, 40, BALKEN)
        t.rect(x + 3, 24, x + w - 3, 32, hx("#241530"))
        for i in range(-2, w + 3):
            f = a if (i + 2) // 4 % 2 == 0 else c
            for j in range(9):
                if i < -2 + (8 - j) * .4 or i > w + 2 - (8 - j) * .4:
                    continue
                v = 4 - (j // 3) - (1 if i > w * .75 else 0) + (1 if j == 0 else 0)
                t.px(x + i, 14 + j, f[max(0, min(5, v))])
            if (i + 2) % 4 in (1, 2):
                t.px(x + i, 23, f[2])
        t.quader(x, 33, x + w, 40, HOLZ, base=3, seed=x, fugen=4)
    teil(b, lambda t: stand(t, 5, 24, ROT, PUTZ[1:]))
    teil(b, lambda t: stand(t, 42, 24, DACH, PUTZ[1:]))
    def ware(t):
        for x, m in ((10, MESS), (15, EIS), (20, VIO), (25, ROT + [hx("#ffdccc")])):
            t.blob(x, 30.4, 2.2, 2.4, m)
    teil(b, ware)
    def packs(t):                                             # Booster-Packs
        for x, m in ((46, VIO), (53, EIS), (60, MESS)):
            t.quader(x, 25, x + 4, 32, m, base=3, seed=x); t.rect(x, 26, x + 4, 26, m[1]); t.px(x + 2, 29, m[6]); t.px(x + 1, 29, m[5]); t.px(x + 3, 29, m[5]); t.px(x + 2, 28, m[5]); t.px(x + 2, 30, m[5])
    teil(b, packs)
    for x in range(W):                                        # Lichterkette
        y = int(5 + 5 * (1 - ((x % 36 - 18) / 18) ** 2))
        b.px(x, y, "#2a1a30")
        if x % 6 == 3:
            c = ("#ffd166", "#ff9ad0", "#8ae0ff")[x // 6 % 3]
            b.px(x, y + 1, c); b.px(x, y + 2, "#fff4d0"); b.px(x - 1, y + 2, c); b.px(x + 1, y + 2, c); b.px(x, y + 3, c)
    teil(b, lambda t: (t.blob(35.5, 38, 4, 3.6, HOLZ, e=3, spec=False), t.rect(32, 37, 39, 37, MESS[3]), t.blob(35.5, 33.6, 2.6, 2, ROT + [hx("#ffdccc")])))
    return b


def glutberg():
    b = Bild(W, H)
    himmel(b, ramp("#1a0e24", "#30142c", "#501c30", "#782a30", "#a44232", "#cc6a3a"), 32, 4, 31)
    def rauch(t):
        for k in range(8):
            t.blob(37 + k * 2.6 + math.sin(k) * 2, 8 - k * .9, 3.4 + k * .5, 2.6 + k * .3, ramp("#2a1a2c", "#402838", "#5a3a46", "#785056", "#986c68"), spec=False)
    rauch(b)
    berg = ramp("#1a1020", "#2a1a2a", "#3e2834", "#563a40", "#70504e", "#92706a")
    teil(b, lambda t: huegel(t, berg, lambda x: 11 + (2 if 32 < x < 41 else 0) + max(0, abs(x - 36.5) - 5) * 1.02 + math.sin(x * 1.1), 6))
    lava = ramp("#7a1c14", "#b83a18", "#e8641c", "#fa9a34", "#fdd060", "#fff4b4")
    for x in range(33, 41):
        b.px(x, 13, lava[4]); b.px(x, 12, lava[5]); b.px(x, 14, lava[3])
    for sx, d, l in ((35, -.45, 29), (39, .5, 24), (37, .1, 16)):
        x = sx
        for k in range(l):
            x += d + (hsh(k, sx, 3) - .5) * 1.2
            for j in (0, 1, 2 if k > 8 else 1):
                b.px(int(x) + j, 14 + k, lava[4 - min(3, k // 8) if j == 0 else 3 - min(2, k // 9)])
    huegel(b, ramp("#180e1c", "#281624", "#3c222c", "#553234", "#74483e"), lambda x: 37 + 1.6 * math.sin(x * .17 + 1), 11)
    for k in range(5):
        x = 4 + int(hsh(k, 4, 5) * 64)
        for j in range(4 + int(hsh(k, 5, 5) * 6)):
            b.px(x + j, 41 + (j // 3) % 2, lava[3 if j % 3 else 4])
    for x, y, h in ((9, 39, 9), (62, 40, 12), (56, 41, 7)):
        teil(b, lambda t, x=x, y=y, h=h: kristall(t, x, y, h, 5, MESS, .1))
    for k in range(14):
        b.px(24 + int(hsh(k, 6, 9) * 30), 1 + int(hsh(k, 7, 9) * 24), lava[3 + k % 2])
    return b


def sternenkrater():
    b = Bild(W, H)
    himmel(b, ramp("#0e0c24", "#141232", "#1c1a44", "#282456", "#363068"), 30, 24, 41)
    for k in range(60):                                        # Milchstraße
        x = int(hsh(k, 1, 77) * W)
        y = int(20 - x * .22 + (hsh(k, 2, 77) - .5) * 7)
        b.px(x, y, ("#4a4280", "#5e549a", "#3c3670")[k % 3])
    b.blob(60, 8, 5.4, 5.4, ramp("#5a4a78", "#8c7aa4", "#beaeca", "#e4d8e4", "#fff8f0"), spec=False)
    b.px(58, 7, "#a898bc"); b.px(59, 7, "#a898bc"); b.px(62, 10, "#8c7aa4"); b.px(61, 5, "#beaeca")
    erde = ramp("#181430", "#262044", "#383058", "#50446e", "#6e6088", "#948aa8")
    huegel(b, erde, lambda x: 27 + 1.5 * math.sin(x * .15), 4)
    for y in range(28, 43):                                    # Kraterschüssel
        for x in range(W):
            d = ((x - 36) / 27) ** 2 + ((y - 35) / 6.6) ** 2
            if d < 1:
                i = 0 if y < 33 else 1 if y < 36 else 2
                i += 1 if hsh(x, y, 5) > .85 else 0
                b.px(x, y, erde[i])
            elif d < 1.2:
                b.px(x, y, erde[5 if y < 35 else 4 if (x + y) % 3 else 3])
    glut = ramp("#3a2a78", "#5a48a8", "#8a78d8", "#c0b0f8")
    for y in range(29, 42):
        for x in range(W):
            d = math.hypot((x - 36) * .6, y - 34)
            if d < 9 and (x + y) % 2 == 0 and ((x - 36) / 27) ** 2 + ((y - 35) / 6.6) ** 2 < 1:
                b.px(x, y, glut[max(0, 2 - int(d / 3.4))])
    def stern(t):
        g = ramp("#8a4a1c", "#c47a24", "#f0ac3c", "#fdd468", "#fff0a8", "#fffde0")
        for y in range(18, 40):
            for x in range(24, 49):
                dx, dy = x + .5 - 36, y + .5 - 29.5
                a, d = math.atan2(dy, dx) + math.pi / 2 + .18, math.hypot(dx, dy)
                k = (a % (2 * math.pi / 5)) - math.pi / 5
                if d < 10.2 * .50 / max(.5, math.cos(math.pi / 5 - abs(k)) if abs(k) < .01 else math.cos(abs(k) * .0 + (math.pi / 5 - abs(k)) * 0)) * (1 + abs(k) / (math.pi / 5) * .9) / 1.0 and d < 10:
                    i = 3 - (dx * .5 + dy * .7) / 5.5
                    t.px(x, y, g[max(0, min(5, int(i + .4)))])
        for x in (33, 38):
            t.rect(x, 28, x, 30, "#5a2c14"); t.px(x, 28, "#fffde0")
        t.px(35, 31, "#5a2c14"); t.px(36, 31, "#5a2c14"); t.px(31, 31, "#ff9a7a"); t.px(40, 31, "#ff9a7a")
    teil(b, stern)
    for k in range(18):                                        # Schweif, den er gezogen hat
        b.px(42 + k, 17 - k // 2, ("#fff0a8", "#c0b0f8", "#5a48a8")[min(2, k // 6)])
        if k < 12:
            b.px(43 + k, 18 - k // 2, "#8a78d8")
    for x, y, h, m in ((8, 40, 8, VIO), (13, 41, 5, EIS), (64, 41, 9, VIO)):
        teil(b, lambda t, x=x, y=y, h=h, m=m: kristall(t, x, y, h, 4, m, .08))
    return b


def kartenrand():
    b = Bild(W, H)
    himmel(b, ramp("#0c1030", "#141c48", "#22306a", "#3a4c8c", "#6a6ca4", "#a08cb0", "#dcb0a8"), H, 20, 51)
    for cx, cy, w in ((60, 33, 9), (50, 39, 12), (66, 25, 6), (68, 40, 9)):      # Wolken unter dem Rand
        for k in range(4):
            b.blob(cx - w * .7 + k * w * .5, cy + (k % 2), w * .36, 3.2, ramp("#5a5a90", "#8080ac", "#a8a0c4", "#d0c0d4", "#f4e4e0"), spec=False)
    per = ramp("#6a4428", "#946838", "#bc9050", "#dcb870", "#f0d898", "#fcf0c8")
    def karte(t):                                              # die Welt als Pergament, dessen Rand abbricht
        for x in range(0, 47):
            y0 = 25 + int(1.6 * math.sin(x * .16)) + (int((x - 40) * .4) if x > 40 else 0)
            y1 = 36 + int(3 * hsh(x // 3, 3, 8)) - (int((x - 30) * .35) if x > 30 else 0)
            for y in range(y0, y1):
                d = y - y0
                i = 5 if d == 0 else 4 if d < 7 else 2
                i -= 1 if hsh(x, y, 3) < .12 else 0
                t.px(x, y, per[max(0, i)])
    teil(b, karte)
    for k in range(14):                                        # gestrichelter Weg, Kreuz
        x = 4 + k * 2
        if k % 3 != 2:
            b.px(x, 29 + int(1.5 * math.sin(k * .8)), "#a83a30"); b.px(x + 1, 29 + int(1.5 * math.sin(k * .8)), "#a83a30")
    for x, y in ((9, 33), (10, 32), (11, 31), (12, 32), (13, 33), (14, 32), (15, 31), (16, 32), (17, 33)):
        b.px(x, y, per[1])
    def fahne(t):
        t.zyl(35, 9, 36, 28, BALKEN); t.px(35, 8, MESS[5]); t.px(36, 8, MESS[3])
        for i in range(12):
            d = round(math.sin(i * .6) * 1)
            for j in range(7):
                t.px(37 + i, 10 + j + d, MESS[max(1, min(6, (5 if j < 2 else 4 if j < 5 else 3) - (1 if math.sin(i * .6) > .5 else 0)))])
        for x, y in ((41, 12), (42, 13), (43, 14), (41, 14), (43, 12)):
            t.px(x, y, ROT[2])
    teil(b, fahne)
    def fels(t):                                               # Schollen brechen ab und schweben
        t.blob(52, 27, 4, 2.4, per, e=3, spec=False); t.blob(57, 21, 2.4, 1.6, per, e=3, spec=False)
        t.rect(49, 25, 54, 25, per[5])
    teil(b, fels)
    def figur(t):                                              # kleiner Krümel mit Hut schaut hinaus
        k = ramp("#4a2c1c", "#7a4c2c", "#a87444", "#d0a064", "#ecca90", "#fbe8bc")
        t.blob(28, 24, 3.4, 3, k, e=2.4, spec=False); t.rect(25, 20, 31, 20, ROT[3]); t.rect(26, 18, 30, 19, ROT[4]); t.px(30, 19, ROT[2])
        t.rect(29, 23, 29, 24, "#1a1020"); t.px(31, 25, k[1])
    teil(b, figur)
    b.blob(12, 9, 5, 5, ramp("#c8705c", "#e49a68", "#f8c880", "#ffeab0", "#fffbe0"), spec=False)
    return b


ZIELE = dict(pilzhain=pilzhain, werkstatt=werkstatt, nebelkueste=nebelkueste, kristallsee=kristallsee, kugelbucht=kugelbucht,
             markt=markt, glutberg=glutberg, sternenkrater=sternenkrater, kartenrand=kartenrand)


def add_forscher49(sheets):
    def blatt(name, w, h, bilder, fps=None):
        frames, anims = [], {}
        for k, v in bilder.items():
            v = v if isinstance(v, list) else [v]
            anims[k] = {"frames": list(range(len(frames), len(frames) + len(v))), "fps": (fps or {}).get(k, 0)}
            frames += v
        sheets[name] = (streifen(frames), w, h, anims)
    blatt("forscher", 104, 60, {"idle": [forscher(i) for i in range(4)]}, {"idle": 3})
    blatt("forscher_ding", 16, 16, {"kiste": kiste_klein(False), "kiste_gold": kiste_klein(True), "rucksack": rucksack()})
    blatt("reisekiste", 36, 32, {"zu": kiste(False, False), "auf": kiste(False, True), "gold_zu": kiste(True, False), "gold_auf": kiste(True, True)})
    blatt("reiseziel", W, H, {k: f().im for k, f in ZIELE.items()})
