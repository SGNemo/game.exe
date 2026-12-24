"""Schlanke Fassung, zweite Optik-Runde.
Sheet `urplatz` (120x84, Boden = unterste Zeile): der Schlafplatz des Ur-Krümels im Dorf, `hinten` (Kopfteil, Laternen) und `vorn` (Fußteil, Tisch mit Kuchen).
Sheet `urfest` (120x84): `torte`, `girlande` und `andenken` (goldenes Denkmal) für das Kuchenfest nach dem 4. Kernbruch.
Sheet `traumdeko` (24x16, je Traum): `<id>_boden` (steht unten), `<id>_decke` (hängt oben), `<id>_blase` (mittig, 15x15). So sieht man in der Mine, welchen Traum man gerade nachgräbt.
Vorschau: python3 tools/sprites_urplatz58.py <bild.png>, `--schreiben` erneuert nur diese Sheets.
"""
import json
import os
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp, streifen

HOLZ = ramp("#2a1520", "#462534", "#693a3a", "#8f5540", "#b4744a", "#d39a5e")
GOLD = ramp("#7a4218", "#b8742a", "#e8a848", "#ffd98a")
W, H = 120, 84


def balken(b, x0, y0, x1, y1, hell=3, quer=False):
    """Brett mit Maserung: Licht oben links, dunkle Unterkante."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            i = hell
            if (y == y0 if quer else x == x0): i += 1
            if (y == y1 if quer else x == x1): i -= 1
            k = hsh(x // (7 if quer else 1), y // (1 if quer else 7), 11)
            if k < .16: i -= 1
            elif k > .9: i += 1
            b.px(x, y, HOLZ[max(0, min(5, i))])


def laterne(b, x, y):
    b.rect(x - 1, y, x + 1, y, HOLZ[1]); b.rect(x - 3, y + 1, x + 3, y + 2, GOLD[0]); b.rect(x - 3, y + 1, x + 1, y + 1, GOLD[1])
    b.rect(x - 2, y + 3, x + 2, y + 7, "#f0a848"); b.rect(x - 1, y + 4, x + 1, y + 7, "#ffd98a"); b.px(x - 3, y + 5, GOLD[0]); b.px(x + 3, y + 5, GOLD[0])
    b.rect(x - 3, y + 8, x + 3, y + 8, GOLD[0])


def hinten():
    b = Bild(W, H)
    # Kopfteil: geschwungene Bretter, in der Mitte am höchsten
    for i, x in enumerate(range(18, 102, 7)):
        u = abs(x + 3 - 59.5) / 42
        oben = 20 + int(u * u * 22)
        balken(b, x, oben, x + 6, 80, 2 + i % 2)
        b.rect(x + 6, oben + 1, x + 6, 80, HOLZ[0])
    for x in range(18, 102):                 # Abschlussleiste folgt dem Bogen
        u = abs(x - 59.5) / 42
        y = 17 + int(u * u * 22)
        for k in range(4): b.px(x, y + k, HOLZ[(5, 4, 3, 1)[k]])
    # Pfosten mit Knauf
    for x in (13, 102):
        balken(b, x, 32, x + 4, 82, 3); b.rect(x - 1, 30, x + 5, 32, HOLZ[4]); b.rect(x - 1, 32, x + 5, 32, HOLZ[1]); b.blob(x + 2, 27, 3, 3, GOLD)
    b.umriss()
    # geschnitzter Keks über der Mütze ist verdeckt, darum links und rechts je einer
    for x in (25, 94):
        b.blob(x, 45, 4, 4, ramp("#5a3028", "#7c4836", "#96602f", "#bc8240")); b.px(x - 1, 44, HOLZ[0]); b.px(x + 1, 46, HOLZ[0]); b.px(x + 1, 43, HOLZ[0])
    # Galgen mit Laternen
    m = Bild(W, H)
    for s, x in ((-1, 13), (1, 106)):
        for i in range(8): m.px(x + s * i, 38, HOLZ[4]); m.px(x + s * i, 39, HOLZ[2])
        laterne(m, x + s * 7, 41)
    m.umriss()
    b.drauf(m, 0, 0)
    return b.im


def vorn():
    b = Bild(W, H)
    # Fußteil: niedrig, damit die Flickendecke zu sehen bleibt
    for x in range(14, 106):
        d = 1 if 30 < x < 90 else 0
        for k in range(3): b.px(x, 71 + d + k, HOLZ[(5, 4, 2)[k]])
    for i, x in enumerate(range(18, 102, 12)): balken(b, x, 74, x + 11, 80, 3 - i % 2, True); b.rect(x + 11, 75, x + 11, 80, HOLZ[0])
    for x in (13, 102): balken(b, x, 68, x + 4, 83, 4); b.rect(x - 1, 66, x + 5, 68, HOLZ[4]); b.rect(x - 1, 68, x + 5, 68, HOLZ[1])
    for x in range(26, 98, 12): b.px(x, 77, GOLD[2]); b.px(x, 78, GOLD[0])
    b.umriss()
    # Fass als Tischchen mit Kuchen und dampfender Tasse
    t = Bild(W, H)
    for y in range(72, 84):
        l, r = (105, 118) if 74 < y < 81 else (106, 117)
        for x in range(l, r + 1): t.px(x, y, HOLZ[max(1, 4 - (x - l) // 4 - (1 if (x - l) % 4 == 3 else 0))])
    for y in (74, 81): t.rect(105, y, 118, y, "#6a6478"); t.px(107, y, "#a8a2b4")
    t.rect(105, 71, 118, 71, HOLZ[5])
    # Kuchenstück: Teig, Creme, Teig, Kirsche
    t.rect(106, 66, 112, 70, "#c98a4c"); t.rect(106, 68, 112, 68, "#f0dcc0"); t.rect(106, 65, 112, 66, "#e8c8cc"); t.px(106, 67, "#e8c8cc"); t.px(110, 67, "#e8c8cc"); t.rect(108, 63, 109, 64, "#c8485a"); t.px(108, 63, "#f08a8a")
    t.rect(114, 67, 117, 70, "#6aa0a8"); t.rect(114, 67, 114, 70, "#a4d0cc"); t.rect(114, 67, 117, 67, "#5a3028")
    t.umriss()
    b.drauf(t, 0, 0)
    # Holzpantoffeln links
    p = Bild(W, H)
    for x in (2, 8): p.rect(x, 80, x + 4, 82, "#9a5a4a"); p.rect(x, 79, x + 1, 79, "#c07a5c"); p.rect(x + 2, 79, x + 4, 79, "#e0c8b0"); p.px(x, 80, "#c07a5c")
    p.umriss()
    b.drauf(p, 0, 0)
    return b.im


def goldkeks(b, cx, cy, rx, ry):
    """Der Ur-Krümel aus Gold: Kugel, Mütze, Bart, geschlossene Augen."""
    G = ramp("#4a2410", "#7a4218", "#a8681c", "#d8922e", "#f0b84c", "#ffdc88", "#fff0c0")
    b.blob(cx, cy, rx, ry, G)
    for x, y in ((-9, -2), (9, 0), (-11, 5), (12, 6)): b.rect(int(cx + x), int(cy + y), int(cx + x) + 1, int(cy + y) + 1, G[1])
    c = int(cx)
    cy = int(cy)
    for s in (-1, 1):                         # buschige Brauen, geschlossene Lider
        r = 1 if s > 0 else 0
        for i in range(6): b.px(c + s * (3 + i) + r, cy - 4 + i // 3, G[6 if i < 4 else 5]); b.px(c + s * (3 + i) + r, cy - 3 + i // 3, G[2])
        for i, d in enumerate((0, 1, 1, 0)): b.px(c + s * (4 + i) + r, cy - 1 + d, G[0])
    t = Bild(W, H)                            # Vollbart: breit an den Backen, unten spitz, wenig Kontrast, damit er Gold bleibt
    for x in range(-11, 13):
        u = abs(x - .5) / 12
        o, n = cy + 2 - int(max(0, u - .6) * 11), int(13 * (1 - u ** 2.4)) - (0, 1, 2, 0)[x % 4] + int(max(0, u - .6) * 11)
        for y in range(max(2, n)):
            i = 5 - int(u * 1.6) - (1 if (x * 2 + y // 3) % 5 == 0 else 0) - (1 if y > 9 else 0) + (1 if y == 0 else 0) - (1 if x > 5 else 0)
            t.px(c + x, o + y, G[max(2, min(6, i))])
    t.umriss(G[1])
    b.drauf(t, 0, 0)
    for s in (-1, 1):                         # Schnauzer
        for i in range(8):
            r = 1 if s > 0 else 0; y = cy + 2 + (0, 0, 1, 1, 1, 1, 0, -1)[i]
            b.px(c + s * i + r, y, G[6]); b.px(c + s * i + r, y + 1, G[5 if i < 6 else 2]); b.px(c + s * i + r, y + 2, G[1])
    m = Bild(W, H)                            # Mütze
    y0 = int(cy - ry) - 7
    for y in range(9):
        l, r = c - 1 - y, c + 2 + y
        for x in range(l, r + 1): m.px(x, y0 + y, G[max(1, 5 - int((x - l) / max(1, r - l) * 3.6) - (1 if (y + x // 2) % 5 == 0 else 0))])
    for x in range(c - 11, c + 13):
        for k in range(3): m.px(x, y0 + 9 + k, G[(6, 5, 3)[k] - (1 if x % 3 == 0 else 0)])
    m.blob(c + 13, y0 + 12, 2.5, 2.5, G)
    m.umriss()
    b.drauf(m, 0, 0)


def andenken():
    b = Bild(W, H)
    S = ramp("#2c2638", "#443c54", "#605870", "#80788e", "#a49cb0", "#c8c0cc")
    def stein(x0, y0, x1, y1, hell):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                i = hell + (1 if y == y0 or x == x0 else 0) - (1 if y == y1 or x > x1 - 4 else 0)
                k = hsh(x // 2, y, 31); i += -1 if k < .14 else 1 if k > .93 else 0
                b.px(x, y, S[max(0, min(5, i))])
    stein(34, 77, 85, 83, 2); stein(38, 71, 81, 76, 3); stein(42, 55, 77, 70, 2); stein(39, 51, 80, 54, 4)
    b.umriss()
    t = Bild(W, H)                            # Messingtafel mit Keks
    t.rect(47, 58, 72, 68, GOLD[1]); t.rect(47, 58, 72, 58, GOLD[3]); t.rect(47, 58, 47, 68, GOLD[2]); t.rect(49, 60, 70, 66, GOLD[0])
    t.blob(59.5, 63, 3.2, 3.2, GOLD); t.px(58, 62, GOLD[0]); t.px(60, 64, GOLD[0]); t.px(61, 61, GOLD[0])
    for x in (51, 53, 55, 64, 66, 68): t.rect(x, 62, x, 64, GOLD[2])
    t.umriss(); b.drauf(t, 0, 0)
    g = Bild(W, H); goldkeks(g, 59, 36, 18, 15); g.umriss(); b.drauf(g, 0, 0)
    for x, y in ((35, 76), (37, 76), (36, 75), (82, 82), (84, 82), (83, 81), (33, 82), (34, 81)): b.px(x, y, "#4c7a4a"); b.px(x, y + 1, "#2f5238")
    return b.im


def torte(n):
    """Drei Stockwerke auf einer Holzplatte; die Kerzen flackern nur in der Flamme (2 Bilder)."""
    b = Bild(W, H)
    T = ramp("#6e4024", "#96602f", "#bc8240", "#d9a558", "#ecc47a"); C = ramp("#a88a94", "#d0b4b4", "#ecd8cc", "#fbf0e0"); L = ramp("#3a2560", "#54388c", "#7a58b8", "#9c7cd8", "#c4a8f0")
    b.rect(24, 80, 95, 82, HOLZ[3]); b.rect(24, 80, 95, 80, HOLZ[5]); b.rect(24, 82, 95, 82, HOLZ[1])
    for bx in (30, 87): b.rect(bx, 83, bx + 3, 83, HOLZ[2])
    def stock(x0, x1, y0, y1, teig, guss):
        w = x1 - x0
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                u = (x - x0) / w; i = (1 if u < .05 else 3 if u < .4 else 2 if u < .75 else 1) + (1 if .1 < u < .22 else 0)
                b.px(x, y, teig[max(0, min(len(teig) - 1, i - (1 if y == y1 else 0) + (1 if hsh(x, y, 3) > .9 else 0)))])
        for x in range(x0, x1 + 1):
            u = (x - x0) / w; n2 = 4 + (0, 1, 3, 4, 3, 1, 0, 0)[(x - x0) % 8]
            for k in range(n2): b.px(x, y0 + k, guss[max(0, min(len(guss) - 1, len(guss) - 1 - int(u * 2.2) - (1 if k == n2 - 1 else 0)))])
        for x in range(x0 + 3, x1 - 1, 6): b.rect(x, y1 - 2, x + 1, y1 - 1, C[3]); b.px(x + 1, y1 - 1, C[1])
    stock(30, 89, 63, 79, T, C); stock(38, 81, 47, 62, L, C); stock(46, 73, 34, 46, T, ramp("#5c2036", "#8c2f48", "#c8506a", "#ec8c98"))
    for x in (34, 45, 56, 67, 78, 85): b.rect(x, 71, x + 2, 73, "#5a3028"); b.px(x, 71, "#7c4836")
    for x in (43, 53, 63, 74):
        b.blob(x + .5, 55.5, 1.8, 1.8, GOLD)
    b.umriss()
    k = Bild(W, H)
    for i, x in enumerate((49, 54, 59, 64, 69)):
        c = ("#84d4c0", "#ec8c98", "#ffd98a", "#bc9cf0", "#84d4c0")[i]
        k.rect(x, 26, x + 1, 33, c); k.px(x + 1, 28, "#fbf0e0"); k.px(x, 31, "#fbf0e0")
        f = (i + n) % 2
        k.rect(x, 23, x + 1, 25, "#f0a040"); k.px(x + f, 22, "#f0a040"); k.px(x + 1 - f, 24, "#ffe6a0"); k.px(x, 25, "#ffe6a0")
    k.umriss(); b.drauf(k, 0, 0)
    return b.im


def girlande():
    b = Bild(W, H)
    F = [ramp("#8c2f48", "#c8506a", "#ec8c98"), ramp("#a8681c", "#e0a03a", "#ffdc88"), ramp("#1f5a5c", "#3a9690", "#84d4c0"), ramp("#54388c", "#8a64c8", "#bc9cf0")]
    def seil(x): u = (x % 40) / 40; return 8 + int(4 * u * (1 - u) * 9)
    for x in range(2, 118): b.px(x, seil(x), "#b89a78"); b.px(x, seil(x) + 1, "#6a4a3a")
    for i, x in enumerate(range(5, 112, 9)):
        y = seil(x + 3) + 1; f = F[i % 4]
        if i % 3 == 2:                        # Lampion
            b.rect(x + 2, y, x + 3, y + 1, "#6a4a3a"); b.blob(x + 2.5, y + 5.5, 4, 4, ramp("#a8501c", "#d8782a", "#f0a848", "#ffd98a", "#fff0c0")); b.rect(x + 1, y + 10, x + 4, y + 10, "#7a4218"); b.rect(x + 1, y + 1, x + 4, y + 1, "#7a4218")
        else:                                 # Wimpel
            for k in range(7):
                for q in range(k // 2 + (k % 2), 7 - k // 2): b.px(x + q, y + k, f[2 if k == 0 or q == k // 2 + (k % 2) else 1 if q < 5 else 0])
    b.umriss()
    return b.im


# Zeichen: dunkel nach hell je Farbe
FARBE = {
    "w": "#8c9cc4", "W": "#b8c8e4", "V": "#dce6f2",                       # Schnee, Eis
    "b": "#3f5c94", "B": "#6a92cc",
    "t": "#9a6a3c", "T": "#cc9a58", "U": "#ecc88c", "Y": "#f8e4b8",      # Teig
    "k": "#4a2a1c", "K": "#8a5228",                                     # Schokolade, Stiel
    "g": "#a8681c", "G": "#e0a03a", "H": "#ffdc88",                      # Gold
    "r": "#8c2f48", "R": "#c8506a", "S": "#ec8c98",                      # Rot
    "l": "#54388c", "L": "#8a64c8", "M": "#bc9cf0",                      # Lila
    "c": "#1f5a5c", "C": "#3a9690", "D": "#84d4c0",                      # Türkis
    "n": "#3c364c", "N": "#605870", "P": "#8a8298", "Q": "#b8b0c0",      # Stein
    "o": "#0f0a16", "x": OUT,
}
BODEN = {
    "winter": ["......VV........", "...VVVVVVV......", ".VVVVWVVVVVV.VV.", "VVWWWVWWWVVVVVWV", "WWwWWWWwWWWwWWWw"],
    "teig": ["......KU........", ".....KKUU.......", "....K..TUY......", ".......TUU......", "..UUYYYYUUUU....", ".UUYYUUUYYUUUU..", "TUUUUUTUUUUUTUUT", "tTTtTTTTtTTTTtTt"],
    "lied": [".....HGG........", "....HGGGG.......", "....HGggG.......", "....GGgoG...B...", ".....GGG...BVB..", "..D...g....BBb..", ".DCc..g...bBBb..", ".Cc.rRRRRr.bBb..", ".cc.rSRRRr.bb...", "..c.rrrrrr.b...."],
    "geschenk": ["....HG..GH......", ".....HGGH.......", ".LLLLLGHLLLL....", ".MLLLLGHLLLl....", ".MLLLLGHLLLl.HH.", ".GGGGGGHGGGg.RS.", ".MLLLLGHLLLl.RR.", ".MLLLLGHLLLl.GH.", ".lllllgglll..rR."],
    "gewusel": ["..........UU....", ".........UTTT...", "..UU.....oTTo...", ".UTTT....TTTT...", ".oTTo.UU.tTTt...", ".TTTT.TTTk..k...", ".tkkt.oTot......", ".k..k.tTTt......"],
    "riese": [".....UUUU.......", "...UUTTTTT......", "..UTTkkTTTTT....", ".UTTTkkTTTTTT...", ".UTTTTTTTTkkTt..", "UTTkTTTTTTkkTt..", "UTTTTTkkTTTTTt..", "TTTTTTkkTTTTtt.T", "tTTTTTTTTTTtt.tT"],
    "klopf": [".......QPP......", "......QPPPNn....", "......PPPPNn....", ".......NKNn.....", "........K.......", "........K...H...", "...HG...K..HGG..", "..HGGG.HG.HGGGg.", ".HGGGgGGGGGGGGgg", ".gGGggGgGggGgggg"],
    "stur": ["....QQQPP.......", "..QQPPPPPPN.....", ".QPPPPPPPPNN....", ".PoooPPoooNn....", ".PPPooooPPNn....", ".PPVoPPVoPNn....", ".PPPPPPPPNNn....", ".NPPooooPNNn....", ".NNoPPPPoNnn....", "..nNNNNNNnn....."],
}
DECKE = {
    "winter": ["VVVWVVVVWWVVVVWV", ".WVW.WVVW.VVWVW.", ".WB...WVB..WB.B.", "..B...WB...WB...", "......B.....B...", "......B........."],
    "teig": ["UYUUUUYYUUUUYUUU", "TUUTUUUUUTTUUUUT", ".TU..TUUT..TUUT.", ".TU...TU....UT..", "..T...TU....U...", "......TY........", ".......U........"],
    "lied": ["gGGGGGGGGGGGGGg.", ".P...P...P...P..", ".P...P...P...P..", "BVb.DVc..P..MVl.", "BBb.DCc.HHg.MLl.", "BBb.DCc.HGg.MLl.", "BBb.....HGg.MLl.", "Bbb.....HGg.....", "........HGg....."],
    "geschenk": ["QQ...........QQ.", "RRQQQQQQQQQQQLL.", "RRRSGGGHCCCDLLM.", ".RR.GGH.CCD.LM..", ".R...G...C...L..", ".....G...C......"],
    "gewusel": ["..k..k....k..k..", "..tTTt....tTTt..", "..TTTT....TTTT..", "..oTTo....oTTo..", "..TUUT....TUUT..", "...UU......UU..."],
    "riese": [".TTTTTTTTTTTTT..", ".TTTTTTTTTTTTTt.", ".TTTtTTtTTtTTtT.", ".TUTtTUtTUtTUTT.", ".TUUtTUtTUtTUtt.", ".YVU.YV.YV.YV...", ".TUT............"],
    "klopf": ["GHGgGGHGGgGGHGGg", ".gG.gGHG...gGg..", "..g..GHg....g...", ".....gG.........", "......G.........", "......g........."],
    "stur": ["NNNNNNNNNNNNNNN.", ".NPPPPPPPPPPPNn.", ".PPooPPPPPooPNn.", "..PPooPPPooPPn..", "..PVoPPPPVoPNn..", "...PPNQQNPPNn...", "....PPQPPPNn....", ".....NNNNn......"],
}
MOTIV = {
    "winter": ["....V....", ".V..V..V.", "..V.V.V..", "...VVV...", "VVVVBVVVV", "...VVV...", "..V.V.V..", ".V..V..V.", "....V...."],
    "teig": ["...UUU...", ".UUTTTT..", ".UTkkTTT.", "UTTkkTTTT", "UTTTTTkTT", "UTkTTTkTt", ".TTTTTTt.", ".tTkkTtt.", "...ttt..."],
    "lied": ["...BBBBB.", "...BBBBB.", "...B...B.", "...B...B.", "...B...B.", ".BVB.BVB.", "BVBBBVBB.", "BBBbBBBb.", ".bb..bb.."],
    "geschenk": ["....H....", "....G....", "...HGG...", "HHHGGGGGG", ".GGGGGGg.", "..GGGGg..", "..GGgGG..", ".GGg.gGg.", ".g.....g."],
    "gewusel": [".........", "..UUU....", ".UTTTTT..", ".TTTTTTt.", ".ToTToTt.", ".TTooTTt.", ".tTTTTtt.", "..kttk...", "..k..k..."],
    "riese": [".TT......", ".TT.TT...", "....TT.TT", "..TTT..TT", ".TUUTTT..", ".TUTTTTt.", ".TTTTTTt.", "..TTTTt..", "...ttt..."],
    "klopf": ["..QPPP...", ".QPPPPNn.", ".PPPPNNn.", "..NNKNn..", "....K....", "....K....", "....K....", "....K....", "....k...."],
    "stur": ["..QQQPP..", ".QPPPPPN.", "QPPPPPPPN", "PooPPPooN", "PPooPooPN", "PPVoPVoPN", "NPPPPPPNn", ".NPoooPn.", "..NNNnn.."],
}


def raster(rows, x0, y0, b):
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != ".": b.px(x0 + x, y0 + y, FARBE[c])


def deko(id, art):
    b = Bild(24, 16)
    if art == "blase":
        m = Bild(24, 16)
        raster(MOTIV[id], 8, 3, m)
        # dünne Traumblase: dunkler Rand, lila Haut, ein Lichtfleck
        for y in range(15):
            for x in range(17):
                d = ((x - 8) ** 2 + (y - 7) ** 2) ** .5
                if 6.6 <= d < 7.6: b.px(4 + x, y, FARBE["L" if x + y < 16 else "l"])
                elif d < 6.6: b.im.putpixel((4 + x, y), (52, 34, 92, 150))
        b.drauf(m, 0, 0)
        b.px(8, 3, "#efe4ff"); b.px(9, 2, "#efe4ff"); b.px(7, 4, FARBE["M"])
        return b.im
    rows = (BODEN if art == "boden" else DECKE)[id]
    raster(rows, 4, 16 - len(rows) if art == "boden" else 0, b)
    b.umriss()
    return b.im


def add_urplatz58(sheets):
    sheets["urplatz"] = (streifen([hinten(), vorn()]), W, H, {"hinten": {"frames": [0], "fps": 0}, "vorn": {"frames": [1], "fps": 0}})
    sheets["urfest"] = (streifen([torte(0), torte(1), girlande(), andenken()]), W, H, {"torte": {"frames": [0, 1], "fps": 4}, "girlande": {"frames": [2], "fps": 0}, "andenken": {"frames": [3], "fps": 0}})
    fr, an = [], {}
    for id in BODEN:
        for art in ("boden", "decke", "blase"): an[f"{id}_{art}"] = {"frames": [len(fr)], "fps": 0}; fr.append(deko(id, art))
    sheets["traumdeko"] = (streifen(fr), 24, 16, an)


if __name__ == "__main__":
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    sh = {}
    add_urplatz58(sh)
    if "--schreiben" in sys.argv:
        path = os.path.join(root, "sprites.json")
        man = json.load(open(path))
        for name, (img, fw, fh, anims) in sh.items():
            img.save(os.path.join(root, "sprites", f"{name}.png"))
            man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh, "frames": img.width // fw, "animations": anims}
        with open(path, "w") as f:
            json.dump(man, f, indent=2); f.write("\n")
    else:
        c = Image.new("RGBA", (260, 230), (44, 32, 60, 255))
        p, d = sh["urplatz"][0], sh["traumdeko"][0]
        ur = Image.open(os.path.join(root, "sprites", "urkruemel.png")).convert("RGBA")
        for i, k in enumerate((6, 0)):
            c.alpha_composite(p.crop((0, 0, W, H)), (2 + i * 124, 0)); c.alpha_composite(ur.crop((k * 72, 0, k * 72 + 72, 56)), (26 + i * 124, 20)); c.alpha_composite(p.crop((W, 0, W * 2, H)), (2 + i * 124, 0))
        for i in range(24): c.alpha_composite(d.crop((i * 24, 0, i * 24 + 24, 16)), (4 + i // 3 * 30, 88 + i % 3 * 18))
        fe = sh["urfest"][0]
        for i, k in enumerate((0, 3)): c.alpha_composite(fe.crop((k * W, 0, k * W + W, H)), (2 + i * 124, 146))
        c.alpha_composite(fe.crop((2 * W, 0, 3 * W, H)), (2, 0))
        c.resize((c.width * 6, c.height * 6), 0).save(sys.argv[1])
