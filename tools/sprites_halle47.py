"""Runde 47: Ruhmeshalle (`ruhmeshalle`), Flügel und Turm (`fame_wing`) neu gemalt.

Vorher fast weiße, flache Flächen. Jetzt gedämpfter Abend-Marmor mit runden, kannelierten Säulen, Quader-Fugen,
Ziegeldach mit Licht und Schatten, Relief im Giebel und ruhigem Fensterlicht (kein Flackern). Maße, Anker und
Bildfolgen bleiben wie vorher.
"""
from mal47 import OUT, Bild, hsh, ramp, streifen
from sprites_statue47 import MAT

MARM = ramp("#352c4c", "#51466c", "#74688f", "#978ab0", "#b9accb", "#d3c8dd", "#e9dfe8")
ZIEG = ramp("#2e1026", "#4c1a36", "#702848", "#94395a", "#b85570", "#d57f8a")
SAMT = ramp("#1f0b1c", "#33122a", "#4b1a38", "#672748", "#843758")
LICHT = ramp("#7a3a1e", "#b8642a", "#e2913c", "#f6bd62", "#ffdf9a")
GRUEN = ramp("#1f4634", "#34694a", "#5a9a5c")
GOLD = MAT["gold"]


def saeule(b, cx, y0, y1, schmal=0):
    """runde Säule, 5 breit (schmal: 4, dann sitzt sie links -1 oder rechts +1), mit Rillen, Kapitell (Voluten) und Fuß"""
    m = MARM
    if schmal:
        q = Bild(b.w, b.h); saeule(q, cx, y0, y1)
        for y in range(b.h):                    # Spalte rechts der Mitte herausnehmen
            for x in range(cx - 3, cx + 3):
                c = q.p[x if x <= cx else x + 1, y]
                if c[3]:
                    b.px(x + (1 if schmal > 0 else 0), y, c)
        return
    for y in range(y0, y1 + 1):
        for i, t in enumerate((4, 6, 4, 3, 1)):
            if i in (2,) and (y - y0) % 7 != 6:
                t = 3                                   # Rille
            if y - y0 < 3:
                t = max(0, t - 2)                       # Schatten vom Gebälk
            elif hsh(cx + i, y, 3) < .08:
                t -= 1
            b.px(cx - 2 + i, y, m[t])
    b.rect(cx - 3, y0 - 2, cx + 3, y0 - 2, m[5]); b.px(cx + 3, y0 - 2, m[3]); b.px(cx + 2, y0 - 2, m[4])
    b.rect(cx - 3, y0 - 1, cx + 3, y0 - 1, m[2]); b.px(cx - 3, y0 - 1, m[5]); b.px(cx + 3, y0 - 1, m[1]); b.px(cx - 2, y0 - 1, m[1]); b.px(cx + 2, y0 - 1, m[0])
    b.rect(cx - 3, y1 - 1, cx + 3, y1 - 1, m[5]); b.px(cx + 2, y1 - 1, m[3]); b.px(cx + 3, y1 - 1, m[2])
    b.rect(cx - 3, y1, cx + 3, y1, m[2]); b.px(cx - 3, y1, m[4])


def kleiner_krumel(b, x, y):
    """goldener Krümel, 8x9"""
    g = GOLD
    b.rows(x, y, ["..5544..", ".566544.", "45655443", "45055043", "44055032", "35411432", "33444321", ".233221.", ".32..21."],
           {str(i): g[i] for i in range(7)})


def halle(f):
    m = MARM
    b = Bild(48, 40)
    # Innenraum: Samtwand mit Rautenmuster, nach oben dunkler, warmer Schein um das Standbild
    for y in range(14, 34):
        for x in range(8, 40):
            d = ((x - 23.5) / 9) ** 2 + ((y - 25) / 9) ** 2
            t = 0 if y < 16 else 1
            if (x + y) % 6 == 0 or (x - y) % 6 == 0:
                t += 1
            if d < 1:
                t += 1
            if d < .45:
                t += 1
            b.px(x, y, SAMT[min(4, t)])
    # Vorhänge in den Seitenfeldern
    for x0 in (12, 33):
        for x in range(x0, x0 + 3):
            for y in range(15, 33):
                b.px(x, y, SAMT[(3, 4, 2)[x - x0] - (1 if y > 29 else 0)])
        b.rect(x0, 25, x0 + 2, 25, GOLD[4]); b.px(x0 + 2, 25, GOLD[2]); b.px(x0 + 1, 26, GOLD[3])
    # Sockel und Standbild in der Mitte
    b.quader(19, 30, 28, 33, m, base=3, seed=2, tex=.12)
    b.rect(22, 31, 25, 32, GOLD[2]); b.rect(22, 31, 25, 31, GOLD[5])
    k = Bild(48, 40); kleiner_krumel(k, 20, 21); k.umriss(); b.drauf(k, 0, 0)
    # Säulen
    for cx in (9, 17, 30, 38):
        s = Bild(48, 40); saeule(s, cx, 15, 33, -1 if cx < 24 else 1); s.umriss(); b.drauf(s, 0, 0)
    # Stufen mit Fugen und Läufer
    s = Bild(48, 40)
    s.quader(4, 37, 43, 38, m, base=3, seed=21, tex=.18)
    s.quader(6, 34, 41, 36, m, base=4, seed=22, tex=.16)
    s.rect(6, 36, 41, 36, m[1])
    for x in (12, 18, 31, 37):
        s.px(x, 35, m[2]); s.px(x + 2, 38, m[1])
    for y, t in ((34, 4), (35, 3), (36, 1), (37, 4), (38, 2)):
        s.rect(21, y, 26, y, SAMT[t]); s.px(21, y, GOLD[4 if t > 2 else 2]); s.px(26, y, GOLD[3 if t > 2 else 1])
    s.umriss(); b.drauf(s, 0, 0)
    # Gebälk mit Zahnschnitt
    s = Bild(48, 40)
    s.rect(4, 10, 43, 10, m[5]); s.rect(36, 10, 43, 10, m[4])
    s.rect(4, 11, 43, 11, m[3])
    for x in range(4, 44):
        s.px(x, 12, m[1] if x % 3 == 0 else m[4 if x < 33 else 3])
    # Giebel: Rahmen hell, Feld vertieft
    for i in range(9):
        y, x0, x1 = 9 - i, 6 + i * 2, 41 - i * 2
        for x in range(x0, x1 + 1):
            rand = x < x0 + 3 or x > x1 - 3 or i == 8
            t = (5 if x < 24 else 3) if rand else (2 if hsh(x, y, 6) > .2 else 1)
            s.px(x, y, m[t])
        s.px(x0, y, m[6]); s.px(x1, y, m[2])
    s.rect(9, 9, 38, 9, m[1])
    s.umriss()
    # Relief: Lorbeerkranz um goldenen Stern
    for x, y, t in ((20, 7, 1), (19, 6, 2), (20, 5, 2), (21, 4, 1), (19, 7, 0), (27, 7, 0), (28, 6, 1), (27, 5, 2), (26, 4, 1), (28, 7, 0), (21, 8, 1), (26, 8, 0)):
        s.px(x, y, GRUEN[t])
    s.rows(22, 4, [".56.", "5665", ".43.", "3..2"], {str(i): GOLD[i] for i in range(7)})
    s.px(15, 7, m[4]); s.px(16, 8, m[4]); s.px(14, 8, m[3]); s.px(32, 7, m[3]); s.px(31, 8, m[3]); s.px(33, 8, m[3])
    b.drauf(s, 0, 0)
    # Efeu an der linken Säule und am Gesims
    for x, y, t in ((5, 13, 1), (6, 13, 2), (6, 14, 1), (7, 15, 2), (6, 16, 1), (7, 17, 1), (6, 18, 2), (6, 19, 0), (7, 21, 1), (41, 13, 1), (42, 13, 0), (41, 14, 2), (41, 15, 0)):
        b.px(x, y, GRUEN[t])
    # Fackeln (ruhige Flamme)
    for cx in (4, 43):
        b.rect(cx, 23, cx, 27, "#4d2c20"); b.px(cx, 23, "#94603a"); b.px(cx - 1, 22, "#5a5478"); b.px(cx, 22, "#8a82a6"); b.px(cx + 1, 22, "#3a3450")
        o = (0, 1, 0, -1)[f % 4]
        b.px(cx, 21, LICHT[3]); b.px(cx, 20, LICHT[4]); b.px(cx - 1, 21, LICHT[1]); b.px(cx + 1, 21, LICHT[1]); b.px(cx, 19, LICHT[2]); b.px(cx + o, 18, LICHT[1])
    return b.im


def fluegel(side, f):
    """32x40, gemalt für 'right' (links schließt die Halle an), für 'left' gespiegelt"""
    m = MARM
    b = Bild(32, 40)
    b.quader(0, 19, 27, 35, m, base=4, seed=41, fugen=4, tex=.13)
    for y in range(19, 36):                              # links geht die Wand an der Halle weiter (keine helle Kante)
        b.px(0, y, m[2])
    b.rect(0, 19, 27, 19, m[1]); b.rect(0, 20, 27, 20, m[2])     # Dachschatten
    # Bogenfenster mit warmem Licht
    for wx in (4, 14):
        b.rect(wx - 1, 23, wx + 6, 33, m[5]); b.rect(wx + 6, 24, wx + 6, 33, m[2])
        b.px(wx - 1, 23, m[3]); b.px(wx + 6, 23, m[3]); b.rect(wx + 2, 22, wx + 3, 22, m[5])
        for y in range(24, 32):
            for x in range(wx, wx + 6):
                d = abs(x - wx - 2.2) + abs(y - 28.5) * .8
                b.px(x, y, LICHT[4 if d < 1.6 else 3 if d < 3.4 else 2 if d < 5 else 1])
        for x in (wx, wx + 5):
            b.px(x, 24, OUT)
        b.rect(wx, 23, wx + 5, 23, OUT)
        for y in range(24, 32):
            b.px(wx + 3, y, "#3a2030")
        b.rect(wx, 27, wx + 5, 27, "#3a2030")
        if wx == 4:      # Büste hinter dem Glas
            for x, y in ((5, 30), (5, 31), (6, 31), (4, 31), (5, 29), (6, 30)):
                b.px(x, y, "#5a2c22")
        else:            # Pokal
            for x, y in ((18, 29), (19, 29), (18, 30), (19, 30), (18, 31), (19, 31)):
                b.px(x, y, "#824514")
        b.rect(wx - 1, 32, wx + 6, 32, m[6]); b.px(wx + 6, 32, m[4]); b.rect(wx - 1, 33, wx + 6, 33, m[1])
        for x in range(wx, wx + 6):
            if (x + f // 2) % 3 == 0:
                b.px(x, 34, "#a88a94")
    # Efeu-Girlande unter der Traufe
    for x in range(1, 24):
        y = 20 + (0, 1, 1, 2, 1, 1)[x % 6]
        b.px(x, y, GRUEN[(1, 2, 0, 1, 2, 1)[x % 6]])
        if x % 6 == 3:
            b.px(x, y + 1, GRUEN[0]); b.px(x, y, "#c96a86" if x % 12 == 3 else GOLD[5])
    # Dach: Ziegelreihen, vorn hell, unten im Schatten
    s = Bild(32, 40)
    for x in range(0, 30):
        top = 10 + round(x * 7 / 30)
        for y in range(top, 18):
            k = y - top
            row = y // 2
            t = 4 if k == 0 else 3 - (1 if x > 19 else 0)
            if k and (x + row * 2) % 4 == 0:
                t = 1
            elif k and y % 2 == 1:
                t -= 1
            if hsh(x // 2, row, 12) > .86:
                t += 1
            s.px(x, y, ZIEG[max(0, min(5, t))])
        if x % 7 < 3:
            s.px(x, top, ZIEG[5])
    s.rect(0, 17, 29, 17, GOLD[2])
    for x in range(1, 30, 3):
        s.px(x, 17, GOLD[5]); s.px(x + 1, 17, GOLD[4])
    s.umriss()
    q = Bild(32, 40); saeule(q, 26, 20, 35); q.umriss()
    b.umriss(); b.drauf(q, 0, 0); b.drauf(s, 0, 0)
    u = Bild(32, 40); u.quader(0, 37, 29, 38, m, base=3, seed=77, tex=.18)
    for x in (6, 13, 21):
        u.px(x, 38, m[1])
    u.px(0, 37, m[4]); u.umriss(); b.drauf(u, 0, 0)
    im = b.im
    return im.transpose(0) if side == "left" else im     # 0 = FLIP_LEFT_RIGHT


def turm(f):
    """32x40, Mitte 15,5: runder Turm mit Umlauf, Uhr-Medaillon, goldener Rippen-Kuppel und Stern"""
    m = MARM
    b = Bild(32, 40)
    b.zyl(11, 14, 20, 35, [m[1], m[2], m[3], m[4], m[5], m[5]])
    for y in range(14, 36):
        for x in range(11, 21):
            k = hsh(x, y, 51)
            if (y % 4 == 1 and (x + y) % 5) or k < .06:
                c = b.p[x, y]
                b.px(x, y, m[max(0, m.index(c) - 1)])
    b.rect(11, 14, 20, 14, m[1])
    b.rect(14, 23, 17, 27, OUT); b.rect(15, 23, 16, 26, LICHT[3]); b.px(15, 24, LICHT[4]); b.px(16, 26, LICHT[2]); b.px(14, 27, m[5]); b.px(15, 27, m[5]); b.px(16, 27, m[5]); b.px(17, 27, m[3])
    b.rect(14, 31, 17, 35, OUT); b.rect(15, 31, 16, 35, "#4d2c20"); b.px(15, 32, "#70432b"); b.px(15, 34, "#70432b"); b.px(16, 33, GOLD[5])
    b.umriss()
    for y in (20, 28):
        s = Bild(32, 40); s.rect(10, y, 21, y, m[5]); s.rect(17, y, 21, y, m[3]); s.px(10, y, m[6]); s.umriss(); b.drauf(s, 0, 0)
    s = Bild(32, 40); s.blob(16, 17.5, 2.6, 2.6, GOLD, spec=False); s.px(15, 16, GOLD[6]); s.px(16, 17, GOLD[0]); s.px(16, 18, GOLD[0]); s.px(17, 18, GOLD[0]); b.drauf(s, 0, 0)
    # Kuppel mit Rippen
    s = Bild(32, 40)
    s.blob(16, 13.5, 7, 7.4, GOLD, spec=False)
    for y in range(13, 24):
        for x in range(32):
            s.p[x, y] = (0, 0, 0, 0)
    for y in range(6, 13):
        for x in range(9, 23):
            if s.has(x, y) and x in (12, 16, 19):
                s.px(x, y, GOLD[max(0, GOLD.index(s.p[x, y]) - 2)])
    s.px(13, 8, GOLD[6]); s.px(12, 9, GOLD[6]); s.px(13, 9, GOLD[6])
    s.rect(8, 12, 23, 12, GOLD[2]); s.rect(8, 12, 15, 12, GOLD[5]); s.rect(15, 5, 16, 5, GOLD[4])
    s.umriss(); b.drauf(s, 0, 0)
    b.px(15, 4, GOLD[3]); b.px(16, 4, GOLD[1])
    st = ((6, 5), (5, 5), (5, 4), (5, 5))[f % 4]                 # Stern glimmt nur leicht
    b.px(15, 2, GOLD[st[0]]); b.px(16, 2, GOLD[st[1]]); b.px(15, 1, GOLD[st[1]]); b.px(15, 3, GOLD[4]); b.px(16, 1, GOLD[4]); b.px(14, 2, GOLD[4]); b.px(17, 2, GOLD[3]); b.px(16, 3, GOLD[3]); b.px(15, 0, GOLD[4])
    u = Bild(32, 40); u.quader(9, 37, 22, 38, m, base=3, seed=78, tex=.16); u.umriss(); b.drauf(u, 0, 0)
    return b.im


def add_halle47(sheets):
    from sprites_round10 import ruhmeshalle_dark
    fr = [halle(f) for f in range(4)]
    _, fw, fh, a = sheets["ruhmeshalle"]
    sheets["ruhmeshalle"] = (streifen(fr + [ruhmeshalle_dark(fr[0])]), fw, fh, a)
    _, fw, fh, a = sheets["fame_wing"]
    sheets["fame_wing"] = (streifen([fluegel("left", f) for f in range(4)] + [fluegel("right", f) for f in range(4)] + [turm(f) for f in range(4)]), fw, fh, a)
