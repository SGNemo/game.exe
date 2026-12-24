"""Schlanke Fassung (Optik): Sheet `werkzeug` (28×28: neun Werkzeuge, sechs Geschenke des Ur-Krümels, für das Werkbank-Fenster, 2× gezeigt),
`werkholz` (64×64, waagerecht nahtlos: Bretterwand, Tischplatte, Vorderkante) und `urstube` (240×84: Schlafhöhle des Ur-Krümels).
Allein: python3 tools/sprites_werkzeug57.py <vorschau.png>   oder mit --schreiben nur diese drei Sheets erneuern."""
import json, math, os, sys
from PIL import Image
from mal47 import Bild, ramp, hsh, hx, streifen, OUT

STAHL = ramp("#2c2a40", "#454460", "#646484", "#878aa8", "#aeb4c8", "#d8dce4")
HOLZ = ramp("#2e1a1c", "#4a2a24", "#6b3e2c", "#8c5636", "#ad7444", "#cc9858")
GOLD = ramp("#4a2a1c", "#7c4a22", "#b0742c", "#d99a3c", "#f0c25c", "#fff2c8")
ROT = ramp("#34121c", "#561e26", "#80302e", "#a84a38", "#cc6c48", "#e89a6a")
BLAU = ramp("#16203c", "#243c64", "#386090", "#5490b8", "#84c0d8", "#c8ecf4")
LEDER = ramp("#241420", "#40222a", "#603430", "#844a38", "#a86848", "#c89064")
STEIN = ramp("#1e1828", "#342a3c", "#4c4052", "#685a68", "#867682", "#aa9a9c")
LILA = ramp("#1e1234", "#36205a", "#543484", "#7a52b0", "#a27cd4", "#d0b4f0")
CREME = hx("#fff2c8")


def stab(b, x0, y0, x1, y1, r, d=3):
    """schräger oder gerader Stiel, d Pixel dick, Licht oben links"""
    n = int(max(abs(x1 - x0), abs(y1 - y0))) * 2
    steil = abs(y1 - y0) >= abs(x1 - x0)
    for q in range(d - 1, -1, -1):
        for k in range(n + 1):
            x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
            i = [4, 3, 1, 1][min(q, 3)] if d > 2 else [4, 2][q]
            if hsh(int(x + y), q, 5) < .16:
                i -= 1
            b.px(int(x) + (q if steil else 0), int(y) + (0 if steil else q), r[i])


def hammer():
    b = Bild(28, 28)
    stab(b, 14, 10, 14, 25, HOLZ, 4)
    b.rect(13, 21, 18, 21, LEDER[1]); b.rect(13, 23, 18, 23, LEDER[2]); b.rect(13, 25, 18, 25, LEDER[1])
    b.quader(4, 3, 24, 11, STAHL, 3, 1)
    b.rect(8, 3, 8, 11, STAHL[1]); b.rect(20, 3, 20, 11, STAHL[1]); b.rect(9, 3, 9, 10, STAHL[4]); b.rect(3, 4, 3, 10, STAHL[4]); b.rect(25, 4, 25, 10, STAHL[1])
    b.rect(13, 2, 18, 2, HOLZ[4]); b.rect(12, 6, 17, 7, GOLD[3]); b.rect(12, 8, 17, 8, GOLD[1]); b.px(12, 6, GOLD[5])
    b.umriss(); return b.im


def fass():
    b = Bild(28, 28)
    for y in range(7, 26):
        w = 8 + (1 if 9 <= y <= 23 else 0) + (1 if 12 <= y <= 20 else 0)
        for x in range(13 - w, 14 + w):
            t = (x - 13 + w) / (2 * w); v = 1 - abs(t - .3) * 1.35
            i = round(v * 4.6)
            if (x - 13) % 4 == 0: i -= 1
            if hsh(x, y // 3, 4) < .12: i -= 1
            b.px(x, y, ROT[max(0, min(5, i))])
    for y in (10, 21):
        w = 9 + (1 if y > 11 else 0)
        for x in range(13 - w, 14 + w):
            v = 1 - abs((x - 13 + w) / (2 * w) - .3) * 1.35
            b.px(x, y, STAHL[max(0, min(5, round(v * 5)))]); b.px(x, y + 1, STAHL[max(0, min(5, round(v * 5) - 2))])
    b.rect(6, 6, 20, 6, ROT[4]); b.rect(7, 5, 19, 5, ROT[1])
    # Schild mit Funken
    b.blob(13, 16.5, 4.4, 3.6, GOLD[1:5], spec=False)
    b.rows(11, 14, ["..x..", ".xx..", "xxxx.", ".xxxx", "..xx."], {"x": ROT[1]})
    # Lunte
    for x, y in ((14, 5), (14, 4), (15, 3), (16, 3), (17, 2), (18, 2), (19, 3)): b.px(x, y, HOLZ[5])
    b.umriss()
    for x, y, c in ((20, 3, GOLD[5]), (21, 2, GOLD[4]), (21, 4, ROT[4]), (22, 3, GOLD[3]), (20, 1, ROT[4]), (23, 1, GOLD[2]), (19, 1, GOLD[2]), (22, 5, GOLD[2])): b.px(x, y, c)
    return b.im


def gabel():
    b = Bild(28, 28)
    b.zyl(8, 2, 10, 13, STAHL); b.zyl(17, 2, 19, 13, STAHL)
    for y in range(13, 18):
        for x in range(8, 20):
            d = math.hypot((x - 13.5) / 6, (y - 12.5) / 5)
            if .52 < d <= 1.02: b.px(x, y, STAHL[4 if x < 12 else 3 if x < 16 else 2])
    b.zyl(12, 17, 15, 21, STAHL)
    b.blob(13.5, 23.3, 3, 2.8, BLAU)
    b.px(8, 2, STAHL[5]); b.px(17, 2, STAHL[5])
    b.umriss()
    for x0, s in ((4, -1), (23, 1)):   # Klangwellen
        for y, o in ((4, 0), (5, 1), (6, 1), (7, 1), (8, 1), (9, 0)): b.px(x0 + o * s, y, BLAU[4])
        for y, o in ((3, 0), (4, 1), (5, 2), (6, 2), (7, 2), (8, 2), (9, 1), (10, 0)):
            if y % 2: b.px(x0 + (o + 1) * s, y, BLAU[3])
    return b.im


def kanone():
    b = Bild(28, 28)
    for k in range(40):          # Rohr schräg nach rechts oben
        t = k / 39; cx, cy = 8 + 13 * t, 16 - 9 * t; r = 5.4 - 1.5 * t
        for q in range(-12, 13):
            u = q / 12; x, y = cx + u * r * .57, cy + u * r * .82
            i = round(4.4 - abs(u + .45) * 3.2)
            b.px(int(x), int(y), STAHL[max(0, min(5, i))])
    for t0 in (.28, .92):
        cx, cy = 8 + 13 * t0, 16 - 9 * t0; r = 6.2 - 1.3 * t0
        for q in range(-14, 15):
            u = q / 14
            for z in (0, 1): b.px(int(cx + u * r * .57 + z), int(cy + u * r * .82 - z * .7), GOLD[max(1, min(5, round(4.4 - abs(u + .4) * 3)))])
    b.blob(22, 6.4, 2.2, 2.9, ramp("#0c0814", "#120c1c", "#1c1428"), spec=False)
    b.rect(4, 20, 19, 22, HOLZ[3]); b.rect(4, 20, 19, 20, HOLZ[5]); b.rect(4, 22, 19, 22, HOLZ[1])
    b.blob(11, 21.5, 4.8, 4.8, HOLZ, spec=False); b.blob(11, 21.5, 3, 3, HOLZ[0:3], spec=False)
    b.rect(8, 21, 14, 21, HOLZ[4]); b.rect(11, 18, 11, 25, HOLZ[4]); b.rect(10, 20, 12, 22, GOLD[3]); b.px(10, 20, GOLD[5])
    b.blob(22, 23, 2.7, 2.7, STAHL)
    b.umriss(); return b.im


def stiefel():
    b = Bild(28, 28)
    def einer(o, dy, dunkel):
        r = LEDER[0:5] if dunkel else LEDER[1:]
        for y in range(5, 20):
            for x in range(7, 15):
                b.px(x + o, y + dy, r[max(0, min(len(r) - 1, round(3.6 - abs(x - 9) * .55 - (hsh(x, y, 3) < .12))))])
        b.blob(o + 14, dy + 19, 6.8, 3.6, r, 2.6)
        b.rect(6 + o, 4 + dy, 15 + o, 6 + dy, STEIN[5]); b.rect(6 + o, 6 + dy, 15 + o, 6 + dy, STEIN[3])
        for x in range(6, 16, 3): b.px(x + o, 7 + dy, STEIN[4])
        b.rect(6 + o, 22 + dy, 20 + o, 23 + dy, HOLZ[0]); b.rect(7 + o, 22 + dy, 20 + o, 22 + dy, HOLZ[2])
        for y in (9, 12, 15): b.rect(12 + o, y + dy, 14 + o, y + dy, GOLD[4])
    c = Bild(28, 28); b0 = b
    b = c; einer(4, -2, True); c.umriss()
    b = Bild(28, 28); einer(-1, 1, False); b.umriss()
    c.drauf(b, 0, 0)
    # kleiner Flügel an der Ferse
    f = Bild(28, 28)
    f.rows(0, 9, [".www....", "wwwwww..", ".swwwww.", "..sswwww", "...ssww."], {"w": CREME, "s": hx("#c8b0a0")}); f.umriss()
    c.drauf(f, 0, 2)
    return c.im


def glocke():
    b = Bild(28, 28)
    b.blob(13.5, 4.2, 3.2, 2.8, GOLD, spec=False); b.rect(12, 4, 14, 4, OUT)
    for y in range(7, 21):
        t = (y - 7) / 13; w = 4 + 3.4 * t ** .6 + (3 * max(0, t - .72) / .28)
        for x in range(int(13.5 - w), int(13.5 + w) + 1):
            u = (x - 13.5 + w) / (2 * w); i = round((1 - abs(u - .3) * 1.35) * 4.8)
            if y in (16, 17): i -= 1 if y == 17 else -1
            if hsh(x, y, 8) < .07: i -= 1
            b.px(x, y, GOLD[max(0, min(5, i))])
    b.rect(3, 20, 24, 21, GOLD[3]); b.rect(3, 20, 14, 20, GOLD[5]); b.rect(3, 22, 24, 22, GOLD[1])
    b.blob(13.5, 24, 2.6, 2.2, STAHL)
    b.umriss()
    for x, y in ((3, 5), (24, 9)):
        b.px(x, y, CREME)
        for a, c in ((1, 0), (-1, 0), (0, 1), (0, -1)): b.px(x + a, y + c, GOLD[4])
    return b.im


def meissel():
    b = Bild(28, 28)
    # Steinbrocken mit Goldader, Meißel steckt darin
    b.blob(14, 20.5, 12, 6.6, STEIN, 2.7, spec=False)
    for x in range(3, 26):
        for y in range(14, 27):
            if b.has(x, y) and hsh(x // 2, y // 2, 6) < .2: b.px(x, y, STEIN[2])
    ader = [(4, 22), (5, 21), (6, 21), (7, 20), (8, 21), (9, 21), (10, 20), (11, 19), (12, 19), (13, 20), (14, 20), (15, 21), (16, 21), (17, 20), (18, 19), (19, 19), (20, 20), (21, 21), (22, 21), (23, 20), (12, 21), (12, 22), (11, 23), (10, 24), (18, 21), (19, 22), (19, 23), (20, 24)]
    for k, (x, y) in enumerate(ader): b.px(x, y + 1, GOLD[2]); b.px(x, y, GOLD[5 if k % 5 == 2 else 4])
    m = Bild(28, 28)
    m.zyl(12, 9, 15, 17, STAHL); m.rect(13, 18, 14, 19, STAHL[4])
    m.zyl(11, 2, 16, 8, ROT); m.rect(10, 1, 17, 2, STAHL[4]); m.rect(10, 2, 17, 2, STAHL[2]); m.rect(11, 8, 16, 8, GOLD[3])
    m.umriss(); b.umriss(); b.drauf(m, 0, 0)
    for x, y, c in ((7, 11, GOLD[4]), (20, 10, GOLD[5]), (22, 13, STEIN[4]), (5, 14, STEIN[4]), (21, 11, GOLD[3])): b.px(x, y, c)
    return b.im


def kessel():
    b = Bild(28, 28)
    for x in range(4, 24):      # Bügel
        y = 9 - math.sqrt(max(0, 1 - ((x - 13.5) / 10) ** 2)) * 7
        b.px(x, int(y), STAHL[4 if x < 14 else 2]); b.px(x, int(y) + 1, STAHL[1])
    b.blob(13.5, 16.5, 10.4, 8.4, STEIN[0:1] + STAHL[0:4], 2.3)
    b.blob(13.5, 10.4, 9.4, 2.6, ramp("#1a3c2c", "#2c6a44", "#4a9c5c", "#84cc74"), spec=False)
    b.blob(9.5, 10, 1.7, 1.2, ramp("#4a9c5c", "#84cc74", "#d4f0a8")); b.blob(16, 10.6, 2, 1.3, ramp("#4a9c5c", "#84cc74", "#d4f0a8"))
    b.rect(3, 12, 4, 13, STAHL[3]); b.rect(23, 12, 24, 13, STAHL[1])
    b.rect(6, 24, 8, 25, STAHL[1]); b.rect(19, 24, 21, 25, STAHL[1])
    b.umriss()
    for x, y in ((8, 6), (12, 7), (17, 5), (19, 7)): b.px(x, y, hx("#84cc74")); b.px(x - 1, y + 1, hx("#2c6a44"))
    for x, y, c in ((3, 25, ROT[4]), (10, 26, GOLD[3]), (11, 25, ROT[4]), (13, 26, GOLD[4]), (15, 25, ROT[4]), (16, 26, GOLD[3]), (24, 25, ROT[3])): b.px(x, y, c)
    return b.im


def donner():     # Donnerglocke: schwere dunkle Glocke am Balken, Blitz darauf
    b = Bild(28, 28)
    r = ramp("#1e1a3a", "#322c5a", "#4c4880", "#6e6ca6", "#989cc8", "#ccd4ec")
    b.quader(2, 1, 25, 4, HOLZ, 3, 6); b.rect(11, 5, 16, 6, STAHL[3]); b.rect(11, 5, 11, 6, STAHL[4])
    for y in range(7, 23):
        t = (y - 7) / 15; w = 5.4 + 3 * t ** .6 + (3 * max(0, t - .74) / .26)
        for x in range(int(13.5 - w), int(13.5 + w) + 1):
            u = (x - 13.5 + w) / (2 * w); i = round((1 - abs(u - .28) * 1.35) * 4.6)
            if y in (9, 19): i += 1
            elif y in (10, 20): i -= 1
            if hsh(x, y, 8) < .08: i -= 1
            b.px(x, y, r[max(0, min(5, i))])
    b.rect(2, 22, 25, 23, r[3]); b.rect(2, 22, 13, 22, r[5]); b.rect(2, 24, 25, 24, r[1]); b.blob(13.5, 25.6, 2.6, 1.8, STAHL)
    bl = Bild(28, 28)
    bl.rows(9, 9, ["....yyy.", "...yyo..", "..yyo...", ".yywyyo.", "...wyo..", "..wyo...", "..yo....", ".yo.....", ".o......"], {"y": GOLD[4], "w": CREME, "o": GOLD[2]})
    bl.umriss(); b.umriss(); b.drauf(bl, 0, 0); return b.im


def platz():      # Geschenk: längere Werkbank
    b = Bild(28, 28)
    b.quader(1, 12, 26, 16, HOLZ, 3, 3); b.rect(9, 13, 9, 16, HOLZ[1]); b.rect(18, 13, 18, 16, HOLZ[1])
    for x in (3, 21): b.quader(x, 17, x + 3, 25, HOLZ, 2, 4)
    b.rect(7, 21, 20, 22, HOLZ[2]); b.rect(7, 21, 20, 21, HOLZ[4])
    b.quader(20, 8, 25, 11, STAHL, 3, 2); b.rect(22, 5, 23, 8, STAHL[2])
    b.umriss()
    p = Bild(28, 28); p.rect(9, 1, 11, 9, hx("#5fae62")); p.rect(6, 4, 14, 6, hx("#5fae62")); p.rect(9, 1, 9, 9, hx("#a4e08c")); p.rect(6, 4, 14, 4, hx("#a4e08c")); p.umriss(); b.drauf(p, 0, 0)
    return b.im


def erbe():       # Kästchen mit Erbstücken
    b = Bild(28, 28)
    b.quader(3, 14, 24, 25, HOLZ, 2, 7, fugen=6); b.quader(3, 5, 24, 11, HOLZ, 3, 8)
    b.rect(4, 11, 23, 14, hx("#1c1018"))
    for x, c in ((6, GOLD), (10, BLAU), (14, GOLD), (18, ROT), (21, GOLD)): b.blob(x + .5, 12.8, 2, 2, c)
    for x in (6, 20): b.rect(x, 5, x + 1, 10, STAHL[3]); b.rect(x, 15, x + 1, 25, STAHL[2])
    b.quader(11, 15, 16, 20, GOLD, 3, 2); b.rect(13, 17, 14, 18, OUT)
    b.umriss(); return b.im


def muerb():      # mürbe Decke: Stein zerbröselt
    b = Bild(28, 28)
    b.quader(2, 4, 25, 13, STEIN, 3, 5)
    for x, y in ((9, 4), (9, 5), (10, 6), (10, 7), (11, 8), (10, 9), (11, 10), (12, 11), (12, 12), (11, 13), (18, 4), (18, 5), (17, 6), (17, 7), (18, 8), (19, 9), (18, 10), (18, 11), (17, 12), (17, 13), (13, 9), (14, 9), (15, 10), (16, 10)): b.px(x, y, OUT)
    for x in (12, 13, 14, 15, 16):
        for y in range(11, 14): b.p[x, y] = (0, 0, 0, 0)
    for x, y, r in ((13, 17, 2.3), (7, 20, 2.6), (18, 21, 3), (12.5, 24, 2.5), (22, 25, 1.9), (4, 25, 1.7)): b.blob(x, y, r, r * .8, STEIN, 2.6, spec=False)
    b.umriss()
    for x, y in ((9, 16), (16, 16), (21, 17), (11, 20), (5, 16)): b.px(x, y, STEIN[4])
    return b.im


def zwilling():   # zwei gleiche Hämmer gekreuzt
    a = hammer(); k = a.resize((20, 20), 0)
    b = Bild(28, 28)
    stab(b, 8, 9, 19, 25, HOLZ, 3); stab(b, 19, 9, 8, 25, HOLZ, 3)
    b.quader(2, 3, 11, 9, STAHL, 3, 1); b.quader(16, 3, 25, 9, STAHL, 3, 1)
    b.rect(5, 5, 7, 7, GOLD[3]); b.rect(19, 5, 21, 7, GOLD[3]); b.rect(12, 16, 15, 18, GOLD[3]); b.rect(12, 16, 15, 16, GOLD[5]); b.rect(12, 18, 15, 18, GOLD[1])
    b.umriss(); return b.im


def gehoer():     # Hörrohr
    b = Bild(28, 28)
    for k in range(46):
        t = k / 45; cx, cy = 5 + 15 * t, 22 - 12 * t; r = 1.4 + 6.6 * t ** 2.2
        for q in range(-14, 15):
            u = q / 14; b.px(int(cx + u * r * .5), int(cy + u * r * .87), GOLD[max(0, min(5, round(4.6 - abs(u + .4) * 3.2)))])
    b.blob(20.5, 9.8, 3.6, 7, ramp("#1c1018", "#2e1a1c", "#4a2a1c"), spec=False)
    b.blob(4.5, 22.5, 2.3, 2.1, LEDER)
    b.umriss()
    for y, o in ((5, 0), (6, 1), (7, 1), (8, 2), (9, 2), (10, 2), (11, 1), (12, 1), (13, 0)): b.px(24 + min(o, 2), y, BLAU[4])
    return b.im


def esse():       # Glut in der Esse
    b = Bild(28, 28)
    b.quader(3, 12, 24, 25, STEIN, 3, 9, fugen=5)
    b.blob(13.5, 21, 7.4, 6.6, ramp("#120c1c", "#1c1018", "#2e1218"), spec=False)
    for x in range(7, 21):
        for y in range(21, 26):
            r = hsh(x, y, 12); b.px(x, y, ROT[4] if r > .6 else GOLD[3] if r > .4 else ROT[2])
    b.rows(9, 12, ["....o.....", "...oo..o..", "..oyo.oo..", "..oyyoyo..", ".oyywyyoo.", ".oywwwyyo.", ".oyywwyyo.", "..oyyyyo.."], {"o": ROT[4], "y": GOLD[3], "w": CREME})
    b.rect(2, 11, 25, 12, STEIN[4]); b.rect(2, 12, 25, 12, STEIN[2])
    b.quader(9, 2, 18, 10, STEIN, 2, 11, fugen=4)
    b.umriss(); return b.im


TEILE = {"hammer": hammer, "fass": fass, "gabel": gabel, "kanone": kanone, "stiefel": stiefel, "gloeckchen": glocke, "meissel": meissel, "kessel": kessel, "donner": donner,
         "ur_platz": platz, "ur_erbe": erbe, "ur_muerb": muerb, "ur_zwilling": zwilling, "ur_gehoer": gehoer, "ur_esse": esse}


def werkholz():
    """Bretterwand (dunkel, damit das Werkzeug davor steht), Tischplatte ab Zeile 41, Vorderkante"""
    b = Bild(64, 64)
    wand = ramp("#150d1c", "#1e1322", "#291a2a", "#352230", "#422b36")
    for y in range(41):
        for x in range(64):
            br = x // 16; k = x % 16; r = hsh(x, y // 5 + br * 9, 3)
            i = 2 + (hsh(br, 1, 4) > .5) - (r < .2) + (r > .9)
            if k == 0: i = 0
            elif k == 1: i += 1
            if y < 5 - k // 6: i -= 1
            if y > 35: i -= 1
            b.px(x, y, wand[max(0, min(4, i))])
    for x, y in ((8, 7), (24, 7), (40, 7), (56, 7)): b.px(x, y, STAHL[3]); b.px(x, y + 1, STAHL[0])
    for y in range(41, 64):
        for x in range(64):
            if y == 41: i = 5
            elif y < 46: i = 4 - (hsh(x // 5, y, 6) < .3) - (hsh(x, y, 7) < .06)
            elif y == 46: i = 0
            else:
                i = 2 - (hsh(x // 6, y, 8) < .3) + (y == 47)
                if y > 60: i = 0
            b.px(x, y, HOLZ[i])
    for x in (0, 32):
        for y in range(47, 61): b.px(x, y, HOLZ[0]); b.px(x + 1, y, HOLZ[3])
        for y in (50, 57): b.px(x + 4, y, STAHL[3]); b.px(x + 28, y, STAHL[3]); b.px(x + 4, y + 1, HOLZ[0]); b.px(x + 28, y + 1, HOLZ[0])
    for x, y in ((14, 53), (45, 55)):  # Astlöcher
        b.blob(x, y, 2.6, 1.7, HOLZ[0:2], spec=False)
    return b.im


def urstube():
    """Schlafhöhle: Felswand im Bogen, Laternen, Regal, Kristalle, Teppich; Mitte bleibt frei für ihn"""
    W, H = 240, 84
    b = Bild(W, H)
    fels = ramp("#0e0916", "#16101f", "#20172a", "#2c2036", "#3a2a42", "#4a3650", "#5e4860")
    warm = ramp("#160c14", "#24141c", "#382026", "#4e2e30", "#68403a", "#845646", "#a47256")
    lichter = [(38, 24), (202, 24), (120, 60)]
    kern = [(int(hsh(k, 1, 7) * W), int(hsh(k, 2, 7) * 70), hsh(k, 3, 7)) for k in range(100)]
    for y in range(H):
        for x in range(W):
            ds = sorted(((x - kx) ** 2 / 2.2 + (y - ky) ** 2, kx, ky, q) for kx, ky, q in kern)[:2]
            rand = math.sqrt(ds[1][0]) - math.sqrt(ds[0][0]); d0 = ds[0]
            li = max(0, max(1 - math.hypot(x - lx, (y - ly) * 1.2) / 62 for lx, ly in lichter[:2]))
            v = .8 + d0[3] * 1.0 + li * 2.9
            if rand < .8: v -= 1.7
            elif rand < 2.2: v += .7 if (d0[1] - x) + (d0[2] - y) > 0 else -.6
            v += (hsh(x // 2, y, 1) < .08) * .8
            b.px(x, y, (warm if li > .3 + .12 * d0[3] else fels)[max(0, min(6, int(v + .5)))])
    # Decke mit Tropfsteinen
    for x in range(W):
        t = 4 + 3 * math.sin(x / 9.0) + 2 * math.sin(x / 3.7 + 1) + 13 * abs(x - 120) ** 2.4 / 120 ** 2.4
        z = max(0, 9 - abs((x % 37) - 18) * 2.2) if hsh(x // 37, 4, 3) > .4 else 0
        for y in range(int(t + z) + 1): b.px(x, y, fels[0] if y < t + z - 1 else fels[4] if x % 37 < 18 else fels[2])
    # Boden aus gestampfter Erde
    for x in range(W):
        o = 67 + int(1.4 * math.sin(x / 13) + 1.2 * math.sin(x / 5.1))
        for y in range(o, H):
            r = hsh(x, y, 9); i = 5 if y == o else 3 if y < o + 3 else 2
            b.px(x, y, HOLZ[max(0, min(5, i - (1 if r < .2 else 0) - (1 if y > 78 else 0) - (1 if abs(x - 120) > 84 + 9 * hsh(x // 3, y // 2, 5) else 0)))])
    # runder Teppich
    for y in range(68, 83):
        for x in range(52, 190):
            d = ((x - 120) / 66) ** 2 + ((y - 75) / 7) ** 2
            if d <= 1:
                ring = int(math.sqrt(d) * 6); c = [LILA[3], ROT[3], LILA[2], GOLD[2], LILA[2], ROT[2], LILA[1]][ring]
                if hsh(x, y, 13) < .14: c = tuple(max(0, q - 16) for q in c[:3]) + (255,)
                b.px(x, y, c)
    def ding(im, x, y): b.drauf(im, x, y)
    # Laternen an Ketten
    for lx in (34, 198):
        l = Bild(12, 34)
        for y in range(0, 18, 2): l.px(5, y, STAHL[2]); l.px(6, y + 1, STAHL[3])
        l.rect(3, 18, 8, 19, STAHL[3]); l.rect(2, 20, 9, 29, GOLD[3]); l.rect(4, 21, 7, 28, GOLD[4]); l.rect(5, 23, 6, 27, CREME); l.rect(2, 20, 2, 29, STAHL[1]); l.rect(9, 20, 9, 29, STAHL[1]); l.rect(2, 30, 9, 31, STAHL[2]); l.umriss(); ding(l, lx, 0)
    # Regal mit Krügen und Büchern
    r = Bild(46, 30)
    for x, y, h, c in ((4, 2, 9, ROT), (7, 3, 8, BLAU), (10, 1, 10, LILA), (13, 4, 7, GOLD)): r.rect(x, y, x + 2, y + h, c[3]); r.rect(x, y, x, y + h, c[4]); r.rect(x + 2, y, x + 2, y + h, c[1]); r.rect(x, y + 2, x + 2, y + 2, GOLD[3])
    r.blob(24, 8, 4, 4.4, STEIN); r.rect(22, 3, 26, 4, STEIN[4]); r.blob(36, 8.5, 4.2, 3.6, ROT); r.rect(34, 5, 38, 5, ROT[1]); r.quader(1, 12, 44, 14, HOLZ, 3, 1)
    r.rect(5, 15, 6, 18, HOLZ[2]); r.rect(39, 15, 40, 18, HOLZ[2]); r.umriss(); ding(r, 52, 28); 
    # Uhr und Bild gegenüber
    q = Bild(26, 24); q.quader(1, 1, 24, 20, GOLD[0:5], 2, 2); q.rect(3, 3, 22, 18, hx("#241a3c")); q.rect(3, 13, 22, 18, hx("#3a5a3a")); q.blob(17, 7, 2.6, 2.6, GOLD); q.blob(9, 12.5, 4.6, 4, HOLZ[1:], spec=False); q.px(7, 11, OUT); q.px(11, 11, OUT); q.rect(8, 14, 10, 14, HOLZ[1]); q.umriss(); ding(q, 148, 28)
    # Kristallgruppen links und rechts, Kissen, schlafende Krümel
    for x0, r_, sp in ((6, LILA, 1), (212, BLAU, -1)):
        k = Bild(28, 34)
        for ox, h, n in ((13, 23, .04), (8, 16, -.2), (18, 17, .22), (5, 9, -.35), (22, 10, .35)):
            for j in range(h):
                hb = min(2, (h - j)); mx = ox + n * j
                for i in range(-hb, hb + 1): k.px(int(mx + i), 32 - j, r_[4 if i < -0 else 3 if i == 0 else 1] if j < h - 2 else r_[5])
        k.umriss(); ding(k, x0, 40)
    for x0, r_ in ((40, ROT), (176, BLAU)):
        k = Bild(26, 14); k.blob(12.5, 8, 11.5, 5, r_, 2.8, spec=False)
        for x in range(3, 23, 4): k.px(x, 8 + (x // 4) % 2, r_[4])
        c = LEDER[2:] + [hx("#e8c08c")]; k.blob(12, 5, 5, 4.2, c, spec=False); k.rect(9, 5, 10, 5, OUT); k.rect(13, 5, 14, 5, OUT); k.px(8, 7, hx("#d88070")); k.px(15, 7, hx("#d88070")); k.umriss(); ding(k, x0, 62)
    return b.im


def add_werkzeug57(sheets):
    fr = [f() for f in TEILE.values()]
    sheets["werkzeug"] = (streifen(fr), 28, 28, {k: {"frames": [i], "fps": 0} for i, k in enumerate(TEILE)})
    sheets["werkholz"] = (werkholz(), 64, 64, {"wand": {"frames": [0], "fps": 0}})
    sheets["urstube"] = (urstube(), 240, 84, {"stube": {"frames": [0], "fps": 0}})


if __name__ == "__main__":
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    sh = {}
    add_werkzeug57(sh)
    if "--schreiben" in sys.argv:
        path = os.path.join(root, "sprites.json")
        man = json.load(open(path))
        for name, (img, fw, fh, anims) in sh.items():
            img.save(os.path.join(root, "sprites", f"{name}.png"))
            man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh, "frames": img.width // fw, "animations": anims}
        with open(path, "w") as f:
            json.dump(man, f, indent=2); f.write("\n")
    else:
        c = Image.new("RGBA", (300, 230), (34, 22, 50, 255))
        im = sh["werkzeug"][0]
        for i in range(15): c.alpha_composite(im.crop((i * 28, 0, i * 28 + 28, 28)), ((i % 9) * 32 + 2, i // 9 * 32 + 2))
        for i in range(3): c.alpha_composite(sh["werkholz"][0], (i * 64, 72))
        c.alpha_composite(sh["urstube"][0], (2, 142))
        c.resize((1500, 1150), 0).save(sys.argv[1])
