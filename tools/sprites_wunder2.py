"""Runde 41 (Wunsch der Person, eigene Design-Runde): die Hintergrund-Wunder neu gezeichnet, auf dem Niveau von
Skelett und Uhrwerk. Regeln wie dort: wenige große, klar lesbare Teile mit eigener Farbleiter, dunkler Umriss,
kaum Rauschen, Details als Kerben/Muster (`mark`) statt Krissel, Licht nur an wenigen warmen Stellen.

Gleiche Ids, gleiche Bildzahl (siehe `wonderFrame` in src/world/wonders.ts), Leuchtpunkte passend zu `lights`
in src/data/wonders.ts. `sprites_wunder.py` tauscht die Funktionen am Ende über `NEW` aus; Skelett und Uhrwerk
bleiben dort unverändert, ebenso Schiff, Golem und Pilzwald (die alten Fassungen hatten mehr Detail).
"""
import math

from wpaint import Pic, bez
from sprites_wunder import (W, H, S, ROCK, MOSS, WOOD, BELLY, HORN, ROOT, STEM, ICE, CITY, ROOF, BRASS, SKIN,
                            LEAF, CRATER, EYE_RED, IRON, hsh, rubble)

GOLDC = ["#3a2208", "#6a4210", "#9a6a1c", "#c8962c", "#ecc24a", "#fff0a0"]
DRAGON = ["#1c0a12", "#3a1220", "#5c1e2a", "#822c34", "#a8443e", "#cc6650", "#e88c6a"]
MEMB = ["#1a0a16", "#30121e", "#4a1c28", "#662832", "#82383c"]
GEM = ["#1a0a2a", "#3a1a6a", "#6a3ab4", "#a070ff", "#e0c8ff"]


def _taper_pts(pts, t0, t1, n):
    out = []
    for i in range(n + 1):
        k = i / n
        out.append((bez(pts, k), t0 + (t1 - t0) * k))
    return out


# ------------------------------------------------------------------ Schlafender Drache
def coins(p, box, n, seed):
    """Münz-Kerben auf dem Goldhaufen: kleine Ovale hell/dunkel, nur wo Gold liegt."""
    x0, y0, x1, y1 = box
    gid = None
    for i in range(n):
        x = x0 + hsh(seed, i) * (x1 - x0)
        y = y0 + hsh(seed + 1, i) * (y1 - y0)
        pid = p.at(x, y)
        if not pid or (gid is not None and pid != gid):
            continue
        gid = pid
        p.mark(p.ell(x, y, 1.7, .9) & (p.part == pid), 1 if i % 3 else -1)
        p.mark(p.rect(x - 1, y + .4, x + 1, y + 1.2) & (p.part == pid), -1)


def drache(f):
    p = Pic(W, H, seed=61, vol=True, texk=.3, S=S)
    br = f % 2            # Atmen: Rücken hebt sich um 1
    p.add(p.ell(90, 101, 80, 11), ROCK, base=1, tex=.12, grad=0)
    # Goldberg hinter dem Drachen + Haufen davor
    back = p.ell(112, 82, 46, 18) | p.ell(150, 88, 14, 10) | p.ell(70, 90, 26, 10)
    p.add(back, GOLDC, base=2, grad=.2, tex=.2)
    coins(p, (68, 64, 158, 98), 120, 3)
    # Truhe rechts, halb im Gold
    p.add(p.rect(136, 70, 156, 84), WOOD, base=3)
    p.mark(p.rect(136, 75, 156, 76), -2)
    p.add(p.rect(136, 64, 156, 71) & p.ell(146, 71, 11, 7), WOOD, base=4)
    for x in (139, 152):
        p.add(p.rect(x, 64, x + 2, 84), GOLDC, base=3, grad=0, sep=False)
    p.add(p.rect(144, 73, 148, 77), GOLDC, base=4, grad=0, tex=.2)
    p.add(p.ell(146, 86, 14, 5) | p.ell(128, 88, 10, 5), GOLDC, base=3, grad=0, tex=.2)
    coins(p, (128, 82, 160, 92), 30, 5)
    # Schwanz hinten herum nach vorne
    tail = [(124, 70 - br), (150, 66), (158, 94), (120, 94)]
    p.add(p.taper(tail, 12, 4, 50), DRAGON, base=3, grad=.25, tex=.2)
    for (x, y), w in _taper_pts(tail, 12, 4, 9)[1:-1]:
        p.add(p.poly([(x - 2, y - w / 2 + 1), (x, y - w / 2 - 3), (x + 2, y - w / 2 + 1)]), HORN, base=2, grad=0, sep=False)
    tx, ty = bez(tail, 1)
    p.add(p.poly([(tx + 2, ty - 1), (tx - 5, ty - 6), (tx - 11, ty), (tx - 5, ty + 4)]), DRAGON, base=2, grad=0, tex=.2)
    # Flügel hinter dem Körper
    sh_x, sh_y = 92, 50 - br
    elb = (98, 30 - br)
    wr = (114, 10 - br)
    ends = [(98, 50 - br), (116, 44 - br), (134, 46 - br), (150, 56 - br)]
    prev = (sh_x, sh_y)
    for i, e in enumerate(ends):
        mx, my = (prev[0] + e[0]) / 2, (prev[1] + e[1]) / 2
        panel = p.poly([wr, prev, e])
        if i == 0:
            panel = p.poly([wr, elb, (sh_x, sh_y), e])
        panel &= ~p.ell(mx + 1, my + 2.5, abs(e[0] - prev[0]) * .55 + 1.5, 4)
        p.add(panel, MEMB, base=1 + (i % 2), grad=.35, sep=False)
        prev = e
    for e in ends:
        p.add(p.taper([wr, ((wr[0] + e[0]) / 2 + 2, (wr[1] + e[1]) / 2 - 2), e], 2.4, 1.2, 20), DRAGON, base=4, grad=0, sep=False)
    p.add(p.taper([(sh_x, sh_y), elb, wr], 5, 3, 30), DRAGON, base=4, grad=0, tex=.2)
    p.add(p.circ(*wr, 2.4), DRAGON, base=5, grad=0, tex=.2)
    p.add(p.poly([(wr[0] - 2, wr[1] - 1), (wr[0] - 6, wr[1] - 7), (wr[0] + 1, wr[1] - 2)]), HORN, base=3, grad=0)
    # Körper: runder Rücken
    body = p.ell(108, 64 - br, 27, 19 + br) | p.ell(88, 70, 12, 12)
    pb = p.add(body, DRAGON, base=3, grad=.3, tex=.2)
    p.mark(p.ell(108, 48 - br, 20, 4) & (p.part == pb), -1)          # dunkler Rückenstreif
    for i in range(6):                                              # Rücken-Zacken
        a = math.pi * (.88 - i * .12)
        x = 108 + math.cos(a) * 26
        y = 64 - br - math.sin(a) * (18 + br)
        p.add(p.poly([(x - 2.5, y + 2), (x + 1.5, y - 5), (x + 3, y + 2)]), HORN, base=3, grad=0)
    for j in range(3):                                              # Schuppen-Reihen (Bögen, sparsam)
        for i in range(7):
            x = 92 + i * 7 + (j % 2) * 3.5
            y = 56 + j * 6 - br
            m = p.ell(x, y + 1, 3, 2) & ~p.ell(x, y - .6, 3, 2)
            p.mark(m & (p.part == pb), -1)
    # Bauch
    belly = p.ell(100, 82 - br, 24, 6) & body
    p.add(belly, BELLY, base=2, grad=0, sep=False)
    for i in range(8):
        p.mark(p.rect(74 + i * 6.4, 78, 75 + i * 6.4, 92) & belly, -1)
    # Hinterbein
    p.add(p.ell(122, 78 - br, 11, 11), DRAGON, base=3, tex=.2)
    p.mark(p.ell(119, 74 - br, 6, 5), 1)
    p.add(p.ell(118, 90, 10, 4), DRAGON, base=2, grad=0, tex=.2)
    for k in range(3):
        p.add(p.poly([(109 + k * 4, 90), (107 + k * 4, 94), (111 + k * 4, 92)]), HORN, base=4, grad=0, sep=False)
    # Goldhaufen vorne: der Drache liegt darin
    front = p.ell(92, 96, 56, 9) | p.ell(60, 94, 20, 7) | p.ell(122, 95, 18, 7)
    p.add(front, GOLDC, base=3, grad=.2, tex=.2)
    coins(p, (40, 88, 146, 98), 120, 9)
    p.add(p.poly([(76, 84), (82, 84), (80, 88), (81, 92), (77, 92), (78, 88)]) | p.ell(79, 83, 4, 1.4), GOLDC, base=4, grad=0, tex=.2)
    for (x, y, c) in ((98, 90, GEM), (66, 92, ["#0a2a1a", "#145a32", "#1e8a4a", "#3ec46a", "#a0ffc0"]), (132, 93, GEM)):
        p.add(p.poly([(x, y - 2.5), (x + 2.5, y), (x, y + 2.5), (x - 2.5, y)]), c, base=3, grad=0, sep=False)
    # Hals im Bogen nach unten zum Kopf
    neck = [(88, 60 - br), (70, 50), (54, 58), (40, 70)]
    pn = p.add(p.taper(neck, 13, 9, 50), DRAGON, base=3, grad=.25, tex=.2)
    for (x, y), w in _taper_pts(neck, 13, 9, 6)[1:-1]:
        p.mark(p.circ(x, y + w * .3, w * .28) & (p.part == pn), 1)
    for (x, y), w in _taper_pts(neck, 13, 9, 6)[1:-1]:
        p.add(p.poly([(x - 2, y - w / 2 + 1), (x, y - w / 2 - 4), (x + 2, y - w / 2 + 1)]), HORN, base=2, grad=0, sep=False)
    # Vorderpfoten, Kopf liegt darauf
    p.add(p.ell(50, 89, 12, 5), DRAGON, base=3, tex=.2)
    for k in range(4):
        p.add(p.poly([(38 + k * 4, 90), (36 + k * 4, 95), (40 + k * 4, 93)]), HORN, base=4, grad=0, sep=False)
    # Kopf
    p.add(p.taper([(32, 66), (46, 58), (60, 58)], 4.5, 1.2, 24), HORN, base=3, grad=0)
    p.add(p.taper([(28, 68), (38, 62), (48, 64)], 3.2, 1, 20), HORN, base=2, grad=0)
    p.add(p.poly([(4, 84), (14, 88), (36, 88), (40, 82), (12, 81)]), DRAGON, base=2, grad=0, tex=.2)   # Unterkiefer
    head = p.ell(30, 76, 14, 9.5) | p.poly([(4, 78), (10, 72), (22, 70), (24, 84), (4, 84)])
    ph = p.add(head, DRAGON, base=4, grad=.2, tex=.2)
    p.add(p.poly([(20, 70), (32, 66), (38, 70), (26, 72)]), DRAGON, base=5, grad=0, sep=False)   # Brauenwulst
    p.mark(p.line([(6, 83), (32, 83)], 1) & (p.part == ph), -2)                                # Maul
    for k in range(4):
        p.dot(9 + k * 5, 84, "#e8dcc8")
    p.mark(p.line([(24, 74), (27, 75), (31, 75), (34, 74)], 1), -3)                           # Lid zu
    p.mark(p.line([(26, 76), (32, 76)], 1) & (p.part == ph), 1)
    for k in range(3):                                                                         # Wangen-Schuppen
        p.mark(p.ell(36 + k * 3, 80 - k, 1.5, 1) & (p.part == ph), -1)
    # Nasenloch: Glut + Rauchkringel
    p.glow(p.ell(7, 78, 1.8, 1.2), "#3a1008")
    p.glow(p.ell(7, 78, 1, .7), "#ff9a4a" if f == 0 else "#ffc070")
    for k in range(3):
        x = 5 - k * 2 - f
        y = 73 - k * 4 - f
        p.dot(x, y, "#b8a8b4", 140 - k * 40)
        p.dot(x + 1, y - 1, "#9a8a98", 100 - k * 30)
    for (x, y) in ((86, 70), (104, 66), (134, 76), (66, 86), (150, 84)):
        if p.at(x, y) and p.parts[p.at(x, y)]["ramp"][0] == (0x3a, 0x22, 0x08):
            p.dot(x, y, "#fff6c8")
    return p.render()


# ------------------------------------------------------------------ Kristall-Wal
WBODY = ["#0a1428", "#122244", "#1c3462", "#284a82", "#3a62a0", "#5482bc"]
WPALE = ["#1e2c44", "#3a4e6c", "#5c7494", "#8aa0bc", "#b8c8da", "#dce6f0"]


def wal(f):
    p = Pic(W, H, seed=18, S=S)
    sw = 2 if f else -1
    # Felsbrocken, die er beim Schwimmen durch den Stein mitreißt
    for i in range(6):
        x = 150 + (i % 2) * 5
        y = 22 + i * 11
        p.add(p.ell(x + (f if i % 2 else -f), y, 2.6 - i * .2, 2), ROCK, base=2 + (i % 2), grad=0)
    # Schwanz hebt sich, Fluke waagerecht (typisch Wal, nicht Fisch)
    lift = sw
    stem = [(112, 46), (126, 44), (136, 34 - lift)]
    p.add(p.taper(stem, 12, 6, 30), WBODY, base=3, grad=.2)
    fx, fy = 138, 30 - lift
    fluke = p.poly([(fx - 2, fy + 3), (fx - 8, fy), (fx - 16, fy - 2), (fx - 21, fy - 6), (fx - 12, fy - 6), (fx - 3, fy - 3), (fx, fy - 2),
                    (fx + 3, fy - 3), (fx + 12, fy - 6), (fx + 21, fy - 6), (fx + 16, fy - 2), (fx + 8, fy), (fx + 2, fy + 3)])
    pf = p.add(fluke, WBODY, base=4)
    p.mark(p.rect(fx - 22, fy - 2, fx + 22, fy + 4) & (p.part == pf), -1)
    for k in (-1, 1):
        p.mark(p.line([(fx + k * 18, fy - 5), (fx + k * 14, fy - 2)], 1) & (p.part == pf), 1)
    # Körper: großer Kopf vorne, langer Rücken, schmaler Schwanzstiel
    top = [bez([(6, 54), (8, 30), (40, 24), (72, 28)], k / 30) for k in range(31)] + \
          [bez([(72, 28), (100, 32), (112, 40), (118, 44)], k / 30) for k in range(31)]
    bot = [bez([(118, 50), (110, 58), (96, 70), (66, 72)], k / 30) for k in range(31)] + \
          [bez([(66, 72), (38, 74), (14, 68), (6, 56)], k / 30) for k in range(31)]
    body = p.poly(top + bot)
    pb = p.add(body, WBODY, base=4, grad=.15)
    p.mark(body & (p.Y > 50) & (p.Y < 60), -1)
    p.mark(p.ell(60, 34, 40, 4) & (p.part == pb), 1)
    # Bauch mit Kehlfurchen (Streifen)
    belly = body & (p.Y > 60 + (p.X - 10) * .03) & (p.X < 106)
    pbe = p.add(belly, WPALE, base=3, sep=False)
    for k in range(5):
        y0 = 63 + k * 2
        p.mark(p.line([(12 + k * 2, y0), (44, y0 + 1), (78, y0 + 1), (100 - k * 4, y0 - 1)], 1) & (p.part == pbe), -1)
    # Maul + Höcker auf dem Kopf
    p.mark(p.line([(7, 56), (20, 58), (36, 59), (46, 58)], 1) & (p.part == pb), -3)
    for i in range(7):
        x = 12 + i * 4
        y = 48 - math.sin(i / 7 * 2.4) * 9
        p.add(p.circ(x, y, 1.3), WBODY, base=5, grad=0, sep=False)
    # Auge
    p.add(p.ell(48, 54, 2.5, 2), WPALE, base=2, grad=0)
    p.add(p.rect(47, 53, 49, 55), ["#04060c", "#04060c"], base=0, grad=0, rim=False, sep=False)
    p.glow(p.rect(48, 53, 49, 54), "#8ad8ff" if f else "#6ac0f0")
    p.mark(p.line([(45, 51), (48, 50), (51, 51)], 1) & (p.part == pb), 1)
    # Blasloch, Rückenfinne, Narben
    p.mark(p.rect(30, 27, 34, 28), -2)
    p.add(p.poly([(94, 32), (102, 27), (104, 35)]), WBODY, base=4)
    for (a, b_) in (((60, 36), (68, 38)), ((84, 42), (90, 45)), ((24, 38), (30, 36)), ((104, 44), (110, 46))):
        p.mark(p.line([a, b_], 1) & (p.part == pb), 1)
    # Seepocken
    for (cx, cy, n, sd) in ((16, 62, 4, 31), (24, 36, 3, 32), (64, 64, 3, 33)):
        for i in range(n):
            x = cx + (hsh(sd, i) - .5) * 8
            y = cy + (hsh(sd, i, 1) - .5) * 4
            p.add(p.circ(x, y, 1.1), ["#3a3a42", "#62626c", "#8e8e98", "#b8b8c0"], base=2, grad=0, sep=False)
    # Brustflosse: lang und hell mit Höckern an der Vorderkante
    fin = p.poly([bez([(54, 64), (62, 78), (76, 88 + sw), (96, 90 + sw)], k / 24) for k in range(25)] +
                 [bez([(96, 90 + sw), (86, 84), (74, 74), (66, 64)], k / 24) for k in range(25)])
    pfi = p.add(fin, WPALE, base=3)
    p.mark(p.poly([(60, 66), (70, 78), (84, 86 + sw), (96, 90 + sw), (80, 82), (68, 70)]) & (p.part == pfi), -1)
    for k in range(5):
        x, y = bez([(54, 64), (62, 78), (76, 88 + sw), (96, 90 + sw)], .15 + k * .17)
        p.add(p.circ(x - .5, y + .5, 1.3), WPALE, base=4, grad=0, sep=False)
    # Eiskristalle auf dem Rücken (Kristall-Wal)
    for ci, (cx, cy, n, hgt) in enumerate(((56, 28, 3, 9), (72, 28, 4, 14), (88, 31, 3, 9))):
        for s_ in range(n):
            off = (s_ - (n - 1) / 2) * 3.4
            hh = hgt * (1 - abs(off) / 11) * (.75 + hsh(18, ci, s_) * .35)
            lean = off * .4
            x = cx + off
            shard = p.poly([(x - 1.8, cy + 2), (x - 1.5, cy - hh * .7), (x + lean, cy - hh), (x + 1.6, cy - hh * .72), (x + 1.8, cy + 2)])
            p.add(shard, ICE, base=3, grad=.15)
            p.mark(shard & (p.X < x + lean * .4), 1)
        p.glow(p.ell(cx, cy - hgt * .4, n * 2.4, hgt * .5), "#a8e4ff", 36 if f else 24)
        p.add(p.ell(cx, cy + 1.5, n * 2, 1.5), WBODY, base=3, grad=0, sep=False)
    # Blasen vor dem Kopf
    for k in range(4):
        cy = 40 - k * 7 - f * 3
        cx = 6 - k + (k % 2) * 2
        r = 1.8 - k * .2
        p.glow(p.circ(cx, cy, r) & ~p.circ(cx, cy, r - 1), "#a8e4ff", 170)
    return p.render()


# ------------------------------------------------------------------ Gefallener Stern
STARC = ["#3a2010", "#6e4418", "#a8702a", "#d8a040", "#f4cc6a", "#fff0b4"]
GLOWC = ["#5a1e10", "#a8401a", "#e07030", "#ffa850", "#ffd890"]


def stern(f, star=True, stones=True):
    p = Pic(W, H, seed=21, S=S)
    # Krater: Wall aus Fels, innen dunkel, Risse glühen
    p.add(p.ell(80, 84, 78, 14), CRATER, base=2, grad=.2)
    p.add(p.ell(80, 82, 62, 9), CRATER, base=0, grad=0, rim=False)
    for i in range(16):                                   # Brocken am Kraterrand
        a = i / 16 * math.tau
        x = 80 + math.cos(a) * 66 + (hsh(21, i) - .5) * 4
        y = 84 + math.sin(a) * 11
        if y < 80:
            continue
        r = 2.2 + hsh(21, i, 1) * 2.4
        p.add(p.ell(x, y, r * 1.3, r), CRATER, base=3, grad=0)
    cracks = [[(80, 82), (58, 84), (40, 82), (26, 86)], [(80, 82), (104, 85), (122, 82), (136, 86)],
              [(80, 82), (70, 88), (62, 92)], [(80, 82), (92, 89), (98, 93)], [(76, 82), (50, 79), (32, 78)], [(84, 82), (112, 79), (128, 78)]]
    for c in cracks:
        p.glow(p.line(c, 1), GLOWC[2] if f == 0 else GLOWC[3], 220)
    # ausgeworfene Steinchen, die noch schweben
    for i in range(7 if stones else 0):
        x = 30 + i * 17 + (hsh(22, i) - .5) * 6
        y = 46 + hsh(22, i, 1) * 18 - f * (i % 2)
        p.add(p.ell(x, y, 1.8, 1.4), CRATER, base=3, grad=0)
    if not star:
        p.glow(p.ell(80, 82, 34, 5), "#ff9a4a", 40 if f else 28)
        return p.render()
    # Stern: fünf Zacken, jede Zacke zwei Facetten (hell/dunkel)
    cx, cy = 80, 56 - f
    R, r = 30, 13
    tips = [(cx + math.cos(-math.pi / 2 + k * math.tau / 5 + .38) * R, cy + math.sin(-math.pi / 2 + k * math.tau / 5 + .38) * R * .92) for k in range(5)]
    vals = [(cx + math.cos(-math.pi / 2 + (k + .5) * math.tau / 5 + .38) * r, cy + math.sin(-math.pi / 2 + (k + .5) * math.tau / 5 + .38) * r) for k in range(5)]
    star = p.poly([pt for k in range(5) for pt in (tips[k], vals[k])])
    ps = p.add(star, STARC, base=3, grad=0)
    for k in range(5):                                    # Facetten: linke Hälfte je Zacke heller
        t = tips[k]
        v0 = vals[k - 1]
        v1 = vals[k]
        p.mark(p.poly([(cx, cy), v0, t]) & (p.part == ps), 1 if k in (0, 4) else 0)
        p.mark(p.poly([(cx, cy), t, v1]) & (p.part == ps), -1 if k in (1, 2) else 0)
        p.mark(p.line([(cx, cy), t], 1) & (p.part == ps), 1)
    p.mark(p.circ(cx, cy, 5) & (p.part == ps), 1)
    # Sternspitze steckt im Krater: unterer Teil vom Kraterboden verdeckt
    p.glow(p.ell(80, 82, 34, 5), "#ff9a4a", 40 if f else 28)
    p.add(p.ell(80, 87, 44, 6) & (p.Y > 82.5), CRATER, base=1, grad=0)
    for x in (52, 66, 94, 108):
        p.add(p.ell(x, 83.5, 3.4, 2.4), CRATER, base=3, grad=0)
    # Leuchten: weicher Kern, kein Weiß
    p.glow(p.circ(cx, cy, 4), "#fff0b4", 180 if f else 140)
    p.glow(p.circ(cx, cy, 2), "#fffbe0", 220)
    for k in range(5):
        tx, ty = tips[k]
        p.dot(tx + (cx - tx) * .2, ty + (cy - ty) * .2, "#fff6d0", 200)
    # Funken drum herum (Plus-Form, sanft)
    for i, (x, y) in enumerate(((44, 30), (118, 26), (128, 56), (34, 58), (100, 14))):
        if (i + f) % 2:
            continue
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            p.dot(x + dx, y + dy, "#ffe6a0", 220 if (dx, dy) == (0, 0) else 120)
    return p.render()


# ------------------------------------------------------------------ Riesen-Schildkröte mit Dorf
SHELLB = ["#1a160c", "#322a16", "#4c4022", "#6a5a30", "#887442", "#a89058"]


def schildkroete(f):
    p = Pic(W, H, seed=22, S=S)
    st = f % 2                     # Schritt: Vorderbein hebt sich
    p.add(p.ell(80, 100, 78, 9), ROCK, base=1, tex=.12, grad=0)
    # Schwanz und hinteres Bein
    p.add(p.taper([(26, 70), (16, 74), (10, 80)], 6, 2, 20), SKIN, base=3)
    for (x, lift) in ((38, 0), (58, 0), (102, 0), (120, st)):
        leg = p.rect(x - 7, 70, x + 7, 92 - lift) | p.ell(x, 92 - lift, 8, 3.5)
        pl = p.add(leg, SKIN, base=3 if x in (38, 102) else 2)
        for k in range(3):
            p.mark(p.ell(x - 2 + (k % 2) * 4, 76 + k * 5, 2, 1.2) & (p.part == pl), -1)
        for k in range(3):
            p.add(p.ell(x - 5 + k * 5, 93 - lift, 1.6, 1.2), HORN, base=3, grad=0, sep=False)
    # Hals und Kopf rechts
    p.add(p.taper([(112, 66), (130, 62), (140, 54)], 14, 10, 30), SKIN, base=3, grad=.2)
    for k in range(3):
        p.mark(p.line([(122 + k * 5, 58), (120 + k * 5, 70)], 1), -1)
    head = p.ell(146, 52, 12, 8.5)
    ph = p.add(head, SKIN, base=4)
    p.mark(p.ell(150, 46, 6, 2) & (p.part == ph), 1)
    p.mark(p.line([(140, 57), (146, 58), (153, 56), (157, 54)], 1) & (p.part == ph), -2)   # Lächeln
    p.add(p.ell(146, 49, 2.4, 2.2), ["#0a0c08", "#1a2010", "#2a3418"], base=1, grad=0, rim=False)
    p.dot(146, 48, "#e8f0d0")
    p.mark(p.line([(143, 46), (146, 45), (149, 46)], 1) & (p.part == ph), -1)                 # Lid
    p.dot(156, 50, "#1a2010")
    # Panzer: Kuppel mit großen Schilden und Randschilden
    dome = p.ell(70, 66, 52, 34) & (p.Y < 70)
    psh = p.add(dome, SHELLB, base=3, grad=.2)
    rim = (p.ell(70, 68, 55, 8)) & ~dome
    pr = p.add(rim | (p.ell(70, 68, 55, 8) & (p.Y >= 70)), SHELLB, base=2, grad=0)
    for k in range(13):                                          # Randschilde
        x = 18 + k * 8.4
        p.mark(p.line([(x, 63), (x - 1, 75)], 1) & (p.part == pr), -2)
    # Mittel-Schilde: drei Reihen Sechsecke (Fugen dunkel, Mitte heller)
    cells = [(70, 42, 11), (48, 50, 10), (92, 50, 10), (32, 60, 8), (58, 62, 9), (82, 62, 9), (106, 60, 8)]
    for (x, y, r) in cells:
        hexm = p.poly([(x + math.cos(a) * r, y + math.sin(a) * r * .75) for a in [k * math.tau / 6 for k in range(6)]])
        p.mark(hexm & (p.part == psh) & ~p.poly([(x + math.cos(a) * (r - 1.5), y + math.sin(a) * (r - 1.5) * .75) for a in [k * math.tau / 6 for k in range(6)]]), -2)
        p.mark(p.ell(x - 1, y - 1, r * .45, r * .3) & (p.part == psh), 1)
        for k in range(2):                                       # Wachstumsringe
            p.mark(p.poly([(x + math.cos(a) * (r - 4 - k * 2), y + math.sin(a) * (r - 4 - k * 2) * .75) for a in [j * math.tau / 6 for j in range(6)]]) &
                   ~p.poly([(x + math.cos(a) * (r - 5 - k * 2), y + math.sin(a) * (r - 5 - k * 2) * .75) for a in [j * math.tau / 6 for j in range(6)]]) & (p.part == psh), -1)
    # Moos an den Fugen
    for i in range(10):
        x = 26 + hsh(22, i) * 90
        y = 46 + hsh(22, i, 1) * 18
        if p.at(x, y) == psh:
            p.add(p.ell(x, y, 2.4, 1.2), MOSS, base=3, grad=0, sep=False)
    # Dorf obendrauf: Erde, Gras, Bäume, Häuschen mit Licht
    p.add(p.ell(70, 33, 30, 5), MOSS, base=3, grad=.3)
    for (x, y, r) in ((50, 24, 7), (60, 20, 8), (96, 24, 6)):
        p.add(p.rect(x - 1, y, x + 1, 32), WOOD, base=2, grad=0)
        pt = p.add(p.circ(x, y, r) | p.circ(x - r * .5, y + 2, r * .7) | p.circ(x + r * .5, y + 2, r * .7), LEAF, base=3)
        p.mark(p.circ(x - 2, y - 2, r * .45) & (p.part == pt), 1)
    p.add(p.rect(74, 22, 88, 31), ["#2a1e20", "#4a3836", "#6e5a52", "#94806e", "#b8a48c"], base=3)
    p.add(p.poly([(72, 23), (81, 15), (90, 23)]), ROOF, base=4)
    p.add(p.rect(84, 13, 86, 18), CITY, base=3, grad=0)
    p.add(p.rect(76, 25, 79, 31), WOOD, base=2, grad=0)
    p.glow(p.rect(81, 25, 85, 29), "#ffc060" if f == 0 else "#ffd27a")
    p.glow(p.rect(83, 25, 84, 29), "#8a5a20")
    for k in range(3):
        p.dot(85 + k - f, 11 - k * 2, "#b0a8b8", 130 - k * 35)
    # Laterne an einem Haken am Panzerrand
    p.add(p.line([(34, 40), (36, 44)], 1), CITY, base=3, grad=0)
    p.add(p.rect(34, 45, 39, 51), BRASS, base=3)
    p.glow(p.rect(35, 46, 38, 50), "#ffc060")
    return p.render()


# ------------------------------------------------------------------ Uralte Wurzel
SAP = "#5ef0c8"


def wurzel(f):
    p = Pic(W, H, seed=12, S=S)
    rubble(p, 0, 160, seed=12)
    roots = [((64, 32), (30, 34), (12, 60), (8, 94), 15, 5), ((70, 38), (46, 52), (58, 78), (38, 96), 13, 4),
             ((80, 40), (88, 62), (70, 80), (80, 96), 13, 5), ((90, 38), (112, 52), (100, 78), (122, 96), 13, 4),
             ((96, 32), (130, 34), (148, 60), (152, 94), 15, 5)]
    side = [((22, 46), (34, 58), (28, 70), 5, 2), ((138, 46), (126, 58), (132, 72), 5, 2), ((50, 66), (40, 80), (24, 94), 4, 2),
            ((106, 66), (118, 80), (136, 94), 4, 2), ((10, 86), (18, 92), (24, 96), 3, 1.5), ((150, 86), (142, 92), (136, 96), 3, 1.5)]
    for (a, b_, c, w0, w1) in side:
        p.add(p.taper([a, b_, c], w0, w1, 30), ROOT, base=2)
    pids = []
    for i, (a, b_, c, d, w0, w1) in enumerate(roots):
        pts = [a, b_, c, d]
        pid = p.add(p.taper(pts, w0, w1, 60), ROOT, base=3 if i % 2 else 2, grad=.15)
        pids.append(pid)
        for off in (-.25, .2):                               # Rinden-Furchen längs der Wurzel
            ln = []
            for k in range(1, 20):
                t = k / 20
                x, y = bez(pts, t)
                x2, y2 = bez(pts, min(1, t + .02))
                nx, ny = -(y2 - y), x2 - x
                n = math.hypot(nx, ny) or 1
                w = (w0 + (w1 - w0) * t)
                ln.append((x + nx / n * w * off, y + ny / n * w * off))
            p.mark(p.line(ln, 1) & (p.part == pid), -1)
        for k in range(3):                                   # Knoten
            x, y = bez(pts, .3 + k * .22)
            p.mark(p.ell(x, y, 2, 1.4) & (p.part == pid), 1)
    # Stamm von oben, unten weit ausgestellt in die Wurzeln
    L = [bez([(46, 0), (62, 12), (64, 24), (58, 36)], k / 20) for k in range(21)]
    R = [bez([(102, 36), (96, 24), (98, 12), (114, 0)], k / 20) for k in range(21)]
    trunk = p.poly(L + [(70, 40), (80, 42), (90, 40)] + R)
    pt = p.add(trunk, ROOT, base=3, grad=0)
    for k in range(7):
        x0 = 54 + k * 8.5
        p.mark(p.line([bez([(x0, 0), (x0 + (80 - x0) * .35 + (2 if k % 2 else -2), 14), (x0 + (80 - x0) * .4, 26), (x0 + (80 - x0) * .2, 38)], j / 12) for j in range(13)], 1) & (p.part == pt), -1)
    # Astloch mit leuchtendem Saft
    p.add(p.ell(80, 18, 6, 7), ROOT, base=4, grad=0)
    p.add(p.ell(80, 18, 3.6, 4.8), ["#06120e", "#0a1e18"], base=1, grad=0, rim=False, sep=False)
    p.glow(p.ell(80, 20, 2.2, 2.4), SAP, 120 if f else 90)
    p.dot(79, 17, "#c8fff0", 200)
    # Saft-Tropfen, Glühpilze und Glühwürmchen
    for (x, y) in ((70, 34), (60, 44), (101, 50)):
        p.glow(p.rect(x, y, x + 1, y + 2), SAP, 200)
    for (x, y) in ((22, 88), (58, 92), (104, 92), (134, 90)):
        p.add(p.rect(x, y - 3, x + 1, y), STEM, base=3, grad=0)
        p.add(p.ell(x + .5, y - 3.5, 2.5, 1.5), ["#0a2a26", "#14524a", "#22887a", "#38c0a8", "#8af0dc"], base=3, grad=0)
        p.glow(p.ell(x + .5, y - 3, 2, .8), SAP, 70)
    # Laterne an einer Wurzel
    p.add(p.line([(128, 54), (130, 57)], 1), CITY, base=3, grad=0)
    p.add(p.rect(128, 58, 133, 64), BRASS, base=3)
    p.glow(p.rect(129, 59, 132, 63), "#ffc060")
    for i, (x, y) in enumerate(((40, 30), (118, 24), (26, 52), (140, 40), (96, 74))):
        if (i + f) % 2 == 0:
            p.dot(x, y + (i % 2), "#b8ffe8", 220)
    return p.render()


# ------------------------------------------------------------------ Helfer: Steinquader, Risse
def block(p, x0, y0, x1, y1, c=3):
    """Steinquader mit abgeschrägten Ecken."""
    return p.poly([(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)])


def cracks(p, box, n, seed, d=-1):
    """Kleine Risse (2-3 Knicke) und helle Abplatzer auf Stein, nur innerhalb eines Teils."""
    x0, y0, x1, y1 = box
    for i in range(n):
        x = x0 + hsh(seed, i) * (x1 - x0)
        y = y0 + hsh(seed, i, 1) * (y1 - y0)
        pid = p.at(x, y)
        if not pid:
            continue
        a = hsh(seed, i, 2) * 6
        pts = [(x, y)]
        for k in range(2 + i % 2):
            a += (hsh(seed, i, k + 3) - .5) * 1.6
            x, y = x + math.cos(a) * 3, y + math.sin(a) * 3
            pts.append((x, y))
        p.mark(p.line(pts, 1) & (p.part == pid), d)
        if i % 3 == 0:
            p.mark(p.rect(pts[0][0] + 1, pts[0][1] - 1, pts[0][0] + 3, pts[0][1]) & (p.part == pid), 1)


# ------------------------------------------------------------------ Uraltes Tor
VOID = ["#0a0614", "#140a26", "#22103e", "#341a5a", "#4c2a7e", "#6a40a4"]
TORSTONE = ["#16121e", "#2a2434", "#3e3648", "#554c60", "#6e6478", "#8a8094", "#a49cae"]


def tor(f):
    p = Pic(W, H, seed=15, S=S)
    cx, cy = 80, 50
    # Stufen
    for k in range(3):
        p.add(block(p, 34 - k * 8, 86 + k * 3, 126 + k * 8, 90 + k * 3, 1), TORSTONE, base=3 - (k % 2))
    rubble(p, 0, 160, y=98, seed=15, big=5)
    # Öffnung: Wirbel aus Nebel, dreht sich je Bild
    door = p.rect(cx - 22, cy - 6, cx + 22, 86) | p.ell(cx, cy - 6, 22, 30)
    p.add(door, VOID, base=1, grad=0, rim=False)
    rot = f / 4 * math.tau / 3
    for arm in range(3):
        pts = []
        for k in range(26):
            t = k / 25
            a = rot + arm * math.tau / 3 + t * 4.2
            r = 2 + t * 22
            pts.append((cx + math.cos(a) * r, cy + 10 + math.sin(a) * r * 1.15))
        p.mark(p.line(pts, 2) & door, 2)
        p.mark(p.line(pts[:12], 1) & door, 1)
    p.glow(p.ell(cx, cy + 10, 5, 6), "#c890ff", 120)
    p.glow(p.ell(cx, cy + 10, 2, 2.5), "#f0dcff", 160)
    for i in range(8):                                       # Sterne im Nebel
        a = rot * 1.5 + i * .8
        r = 6 + (i * 5) % 18
        x, y = cx + math.cos(a) * r, cy + 10 + math.sin(a) * r * 1.15
        if door[min(95, max(0, int(y))), min(159, max(0, int(x)))]:
            p.dot(x, y, "#e0c8ff", 200)
    # Säulen mit Kapitell und Runen-Band
    for x in (cx - 32, cx + 32):
        ps = p.add(p.rect(x - 7, 40, x + 7, 86), TORSTONE, base=3)
        for k in range(3):
            p.mark(p.rect(x - 4 + k * 4, 42, x - 3 + k * 4, 84) & (p.part == ps), -1)
        p.add(block(p, x - 9, 34, x + 9, 41, 1), TORSTONE, base=4)
        p.add(block(p, x - 9, 82, x + 9, 88, 1), TORSTONE, base=4)
        for k in range(4):
            y = 48 + k * 9
            p.add(p.rect(x - 2, y, x + 2, y + 4), TORSTONE, base=2, grad=0, sep=False)
            p.glow(p.rect(x - 1, y + 1, x + 1, y + 3) if k % 2 else p.rect(x - 1, y + 1, x + 1, y + 2), "#b080f0", 150 + (40 if (k + f) % 4 == 0 else 0))
    # Bogen aus Keilsteinen
    n = 11
    for i in range(n):
        a0 = math.pi + i / n * math.pi
        a1 = math.pi + (i + 1) / n * math.pi
        R0, R1 = 24, 38
        stone = p.poly([(cx + math.cos(a0) * R0, 40 + math.sin(a0) * R0 * 1.1), (cx + math.cos(a0) * R1, 40 + math.sin(a0) * R1 * 1.0),
                        (cx + math.cos(a1) * R1, 40 + math.sin(a1) * R1 * 1.0), (cx + math.cos(a1) * R0, 40 + math.sin(a1) * R0 * 1.1)])
        stone &= ~p.ell(cx, 40, R0, R0 * 1.1) & (p.Y < 41)
        pk = p.add(stone, TORSTONE, base=3 + (i % 2))
        am = (a0 + a1) / 2
        p.mark(p.circ(cx + math.cos(am) * 31, 40 + math.sin(am) * 31, 1.3) & (p.part == pk), -2)
    # Schlussstein mit Edelstein
    p.add(p.poly([(cx - 6, 0), (cx + 6, 0), (cx + 5, 16), (cx - 5, 16)]), TORSTONE, base=5)
    p.add(p.poly([(cx, 2), (cx + 3, 5), (cx, 9), (cx - 3, 5)]), GEM, base=3, grad=0)
    p.dot(cx - 1, 4, "#f0e0ff")
    # Efeu
    for (x, y0, n_) in ((cx - 38, 30, 7), (cx + 36, 24, 9), (cx - 28, 10, 4)):
        for k in range(n_):
            yy = y0 + k * 4
            xx = x + math.sin(k * 1.3) * 2
            p.add(p.ell(xx, yy, 2, 1.4), LEAF, base=3 + (k % 2), grad=0, sep=False)
    # Kohlebecken
    for x in (26, 134):
        p.add(p.rect(x - 1, 78, x + 1, 90), IRON, base=2, grad=0)
        p.add(p.poly([(x - 6, 74), (x + 6, 74), (x + 3, 79), (x - 3, 79)]), IRON, base=3)
        fl = (f + (x > 80)) % 2
        p.glow(p.poly([(x - 3, 74), (x, 66 - fl * 2), (x + 3, 74)]), "#e06a2a")
        p.glow(p.poly([(x - 1.5, 74), (x, 69 - fl), (x + 1.5, 74)]), "#ffc070")
    return p.render()


# ------------------------------------------------------------------ Zwergenstadt im Fels
WARM = "#ffb85a"


def window(p, x, y, w=4, h=5, lit=True, f=0):
    p.add(p.rect(x - 1, y - 1, x + w + 1, y + h + 1), CITY, base=1, grad=0, sep=False)
    if lit:
        p.glow(p.rect(x, y, x + w, y + h), WARM if (x + f) % 3 else "#ffd890")
        p.glow(p.rect(x + w // 2, y, x + w // 2 + 1, y + h), "#7a4a18")
        p.glow(p.rect(x, y + h // 2, x + w, y + h // 2 + 1), "#7a4a18")
    else:
        p.glow(p.rect(x, y, x + w, y + h), "#0e0a12")


def stadt(f):
    p = Pic(W, H, seed=19, S=S)
    # Fels-Masse, oben Tropfsteine
    top = [(x, 4 + 14 * (abs(x - 80) / 80) ** 2 + math.sin(x * .45) * 1.5 + hsh(19, x, 9) * 2) for x in range(0, 161, 4)]
    cliff = p.poly([(0, 96)] + top + [(160, 96)]) & ~p.ell(-6, 8, 14, 22) & ~p.ell(166, 6, 12, 20)
    pc = p.add(cliff, CITY, base=2, grad=0)
    cracks(p, (2, 10, 158, 94), 60, 190)
    for i in range(9):
        x = 8 + i * 18 + hsh(19, i) * 6
        if 50 < x < 110:
            continue
        p.add(p.poly([(x - 3, 8), (x, 8 + 6 + hsh(19, i, 1) * 8), (x + 3, 8)]), CITY, base=3, grad=0)
    # Terrassen mit Häusern links und rechts
    for (x0, x1, y) in ((4, 52, 40), (8, 48, 64), (108, 156, 44), (112, 150, 68)):
        p.add(p.rect(x0, y, x1, y + 3), CITY, base=4, grad=0)
        p.mark(p.rect(x0, y + 3, x1, y + 4), -1)
    houses = [(8, 26, 12, 14), (26, 24, 14, 16), (14, 50, 14, 14), (32, 52, 12, 12), (112, 30, 14, 14), (132, 28, 14, 16), (116, 54, 12, 14), (134, 56, 12, 12)]
    for i, (x, y, w, h) in enumerate(houses):
        ph = p.add(p.rect(x, y, x + w, y + h), CITY, base=3)
        p.add(p.poly([(x - 1, y), (x + w / 2, y - 5), (x + w + 1, y)]), ROOF, base=3, grad=0)
        window(p, x + 2, y + 3, 4, 4, lit=(i % 3 != 1), f=f)
        p.add(p.rect(x + w - 5, y + h - 7, x + w - 2, y + h), WOOD, base=2, grad=0, sep=False)
    window(p, 17, 48, 4, 4, True, f)
    window(p, 120, 52, 4, 4, True, f)
    # Treppe zum Tor
    for k in range(4):
        p.add(p.rect(56 - k * 4, 86 + k * 2.6, 104 + k * 4, 89 + k * 2.6), CITY, base=4 - (k % 2), grad=0)
    # Großes Tor: Rahmen mit Pfeilern, Bogen, Licht innen
    p.add(p.rect(58, 30, 102, 87), CITY, base=4)
    for x in (58, 98):
        pp = p.add(p.rect(x, 30, x + 4, 87), CITY, base=5)
        p.mark(p.rect(x + 1, 32, x + 2, 85) & (p.part == pp), -1)
    p.add(p.rect(54, 24, 106, 31), CITY, base=5)
    for k in range(9):
        p.mark(p.rect(56 + k * 5.6, 26, 57 + k * 5.6, 30), -1)
    door = p.rect(68, 56, 92, 87) | p.ell(80, 56, 12, 12)
    p.add(door, ["#0a0608", "#140c0a", "#22140c"], base=0, grad=0, rim=False)
    for k in range(6):                                            # Halle dahinter: warmes Licht von unten
        p.glow(p.rect(68, 87 - k * 3, 92, 90 - k * 3) & door, "#a86020", 150 - k * 22)
    for x in (72, 87):                                            # Säulen in der Halle
        p.glow(p.rect(x, 60, x + 1, 87), "#3a200c", 200)
    p.add(p.poly([(72, 38), (88, 38), (86, 42), (82, 42), (82, 46), (86, 48), (74, 48), (78, 46), (78, 42), (74, 42)]), BRASS, base=4, grad=0)
    # Zwergen-Statuen mit Kohlebecken
    for (x, m) in ((48, 1), (112, -1)):
        p.add(p.rect(x - 5, 76, x + 5, 87), CITY, base=4)
        p.add(p.ell(x, 66, 5, 6), CITY, base=4)                         # Körper
        p.add(p.ell(x, 57, 3.4, 3.4), CITY, base=5)                     # Kopf
        p.add(p.poly([(x - 3.5, 58), (x + 3.5, 58), (x, 70)]), CITY, base=3, grad=0)   # Bart
        p.add(p.poly([(x - 4, 55), (x + 4, 55), (x, 50)]), CITY, base=5, grad=0)        # Helm
        p.add(p.line([(x + 5 * m, 60), (x + 6 * m, 74)], 1.6), CITY, base=3, grad=0)   # Axt-Stiel
        p.add(p.ell(x + 6 * m, 60, 2.4, 3), CITY, base=5, grad=0)
    for x in (66, 94):
        p.add(p.poly([(x - 3, 72), (x + 3, 72), (x + 2, 76), (x - 2, 76)]), IRON, base=3)
        fl = (f + (x > 80)) % 2
        p.glow(p.poly([(x - 2, 72), (x, 66 - fl), (x + 2, 72)]), "#e06a2a")
        p.glow(p.poly([(x - 1, 72), (x, 69 - fl), (x + 1, 72)]), "#ffc070")
    # Wasserrad mit Wasserfall rechts
    p.glow(p.rect(152, 10, 156, 96), "#3a5a8a", 200)
    for k in range(6):
        p.glow(p.rect(153, 12 + ((k * 13 + f * 5) % 80), 154, 16 + ((k * 13 + f * 5) % 80)), "#8ab8e0", 200)
    p.add(p.circ(146, 84, 10) & ~p.circ(146, 84, 7.5), WOOD, base=3)
    for k in range(8):
        a = k / 8 * math.tau + f * .4
        p.add(p.line([(146, 84), (146 + math.cos(a) * 9, 84 + math.sin(a) * 9)], 1), WOOD, base=2, grad=0, sep=False)
    p.add(p.circ(146, 84, 2), IRON, base=3, grad=0)
    return p.render()


# ------------------------------------------------------------------ Wächter-Auge im Fels
def waechter(f):
    p = Pic(W, H, seed=23, S=S)
    blink = f == 1
    rubble(p, 10, 150, seed=23)
    # Steinkopf: großer Fels mit gemeißeltem Gesicht, Runen-Ring
    head = p.ell(80, 52, 56, 40) & (p.Y < 92)
    ph = p.add(head, TORSTONE, base=3)
    cracks(p, (28, 16, 132, 90), 40, 230)
    ring = p.ell(80, 50, 46, 32) & ~p.ell(80, 50, 42, 28)
    p.mark(ring, -1)
    for k in range(16):
        a = k / 16 * math.tau
        x, y = 80 + math.cos(a) * 44, 50 + math.sin(a) * 30
        if y > 82:
            continue
        p.mark(p.rect(x - 1, y - 1, x + 2, y + 2) & (p.part == ph), -2)
        p.glow(p.rect(x, y, x + 1, y + 1), "#ff6a7a", 120 if (k + f) % 4 else 220)
    # Augenhöhle, Brauen-Wulst
    p.add(p.ell(80, 34, 30, 6) & (p.Y < 36), TORSTONE, base=4)
    socket = p.ell(80, 48, 26, 13)
    p.add(socket, TORSTONE, base=1, grad=0, rim=False)
    # Augapfel (gedämpft, nicht weiß), Iris rot, Schlitz-Pupille
    eye = p.ell(80, 48, 22, 10)
    p.add(eye, ["#3a3036", "#6a5a5e", "#968488", "#b8a8a8", "#d0c2bc"], base=3, grad=0)
    p.add(p.ell(80, 48, 8, 8) & eye, EYE_RED, base=2, grad=0, sep=False)
    p.mark(p.ell(80, 48, 5, 5) & eye, 1)
    p.add(p.ell(80, 48, 1.6, 6) & eye, ["#0a0208", "#1a0610"], base=1, grad=0, rim=False, sep=False)
    p.dot(76, 45, "#ffd0d8")
    # Lider: oben schwer aus Stein, beim Blinzeln halb zu
    lid = p.ell(80, 40 if not blink else 46, 27, 10) & ~p.ell(80, 60, 30, 14) if False else (p.ell(80, 48, 27, 14) & (p.Y < (42 if not blink else 48)))
    p.add(lid, TORSTONE, base=3)
    p.add(p.ell(80, 48, 27, 14) & (p.Y > 56), TORSTONE, base=2)
    for k in range(7):
        x = 60 + k * 6.6
        p.mark(p.rect(x, 41 if not blink else 47, x + 1, 43 if not blink else 49), -1)
    # Moos und Wurzeln oben, Tropfen
    for (x, w) in ((60, 10), (98, 12), (80, 6)):
        p.add(p.ell(x, 14 + abs(x - 80) * .25, w, 3) & (p.Y > 12 + abs(x - 80) * .25), MOSS, base=3, grad=0, sep=False)
    for x in (44, 116):
        p.add(p.taper([(x, 20), (x + (4 if x < 80 else -4), 34), (x, 46)], 2.4, 1, 20), ROOT, base=3, grad=0)
    p.glow(p.ell(80, 48, 12, 8), "#ff4a5a", 30 if f else 20)
    return p.render()


# ================================================================== Runde 41b (Feedback der Person)
# Alte Fassungen hatten mehr Detail, die neuen die schönere Form. Mischungen: Wurzel = neue Form mit altem
# Detail (Rinde, Knoten, Härchen, Moos, Leuchtpilze), Wal = alter Wal mit neuer Schwanzflosse,
# Tor = neuer Rahmen mit altem Nebel-Wirbel. Stern, Schildkröte, Stadt, Wächter bleiben alt.

def wurzel_mix(f):
    import sprites_wunder as SW
    p = Pic(W, H, seed=12, vol=True, texk=.3, S=S)
    for (x, y, r) in ((14, 88, 9), (44, 92, 6), (120, 92, 7), (146, 86, 10), (84, 94, 6)):
        p.add(p.ell(x, y, r * 1.2, r * .8), ROCK, base=2, tex=.06)
        p.mark(p.line([(x - r * .5, y - r * .2), (x + r * .3, y + r * .3)], 1), -1)
    rubble(p, 0, 160, 97, seed=12, big=5, mound=False)
    tips = []
    side = [([(22, 46), (34, 58), (28, 70)], 5), ([(138, 46), (126, 58), (132, 72)], 5), ([(50, 66), (40, 80), (24, 94)], 4),
            ([(106, 66), (118, 80), (136, 94)], 4)]
    for k, (pts, t0) in enumerate(side):
        SW.root(p, pts, t0, 1.6, 30 + k, 0, ROOT, 2, tips, n=30)
    roots = [([(64, 32), (30, 34), (12, 60), (8, 94)], 15), ([(70, 38), (46, 52), (58, 78), (38, 96)], 13),
             ([(80, 40), (88, 62), (70, 80), (80, 96)], 13), ([(90, 38), (112, 52), (100, 78), (122, 96)], 13),
             ([(96, 32), (130, 34), (148, 60), (152, 94)], 15)]
    for k, (pts, t0) in enumerate(roots):
        SW.root(p, pts, t0, 4, 40 + k, 1, ROOT, 3 if k % 2 else 2, tips, n=60)
    # Stamm aus der Decke, unten weit in die Wurzeln ausgestellt
    L = [bez([(46, 0), (62, 12), (64, 24), (58, 36)], k / 20) for k in range(21)]
    R = [bez([(102, 36), (96, 24), (98, 12), (114, 0)], k / 20) for k in range(21)]
    pid = p.add(p.poly(L + [(70, 40), (80, 42), (90, 40)] + R), ROOT, base=2, grad=.1, tex=.12)
    for k in range(9):
        x0 = 52 + k * 7
        line = [bez([(x0, 0), (x0 + (80 - x0) * .35 + (2 if k % 2 else -2), 14), (x0 + (80 - x0) * .4, 26), (x0 + (80 - x0) * .2, 38)], j / 16) for j in range(17)]
        for j in range(16):
            if hsh(51, k, j) < .75:
                p.mark(p.line(line[j:j + 2], 1) & (p.part == pid), -1)
    for s_ in (-1, 1):
        tw = [(80 + s_ * 14, 0), (80 - s_ * 6, 12), (80 + s_ * 8, 26), (80 - s_ * 2, 38)]
        p.mark(p.taper(tw, 1.6, 1, 40) & (p.part == pid), -2)
    for k in range(10):
        kx, ky = 62 + hsh(52, k) * 36, 4 + hsh(52, k, 1) * 30
        p.mark(p.ell(kx, ky, 1.4, 1) & (p.part == pid), -2)
        p.mark(p.rect(kx - 1, ky - 1, kx, ky) & (p.part == pid), 1)
    # Astloch mit Leuchtsaft
    p.add(p.ell(80, 18, 5, 6.4), ["#08060a", "#120c10", "#1c1418"], base=1, grad=0, rim=False)
    p.mark(p.ell(80, 18, 6.4, 7.8, hole=.65), 1)
    p.glow(p.ell(81, 20, 2, 1.4), "#8affe8", 160 if f else 110)
    p.glow(p.ell(79, 22, 1.2, .8), "#8affe8", 130)
    # Moos-Polster oben auf den Wurzeln, Baumpilze mit Licht
    for i in range(18):
        x = 10 + hsh(61, i) * 140
        for y in range(4, 92):
            if p.at(x, y) > 0:
                break
        else:
            continue
        if y < 30 or y > 84:
            continue
        p.add(p.ell(x, y + .6, 2.6, 1.2) & (p.Y < y + 1.4), MOSS, base=3, grad=0)
        p.dot(x - 1, y, "#8ad070", 220)
    for (x, y, r) in ((70, 34, 3), (92, 34, 2.6), (30, 44, 2.6), (130, 60, 2.6), (58, 58, 2.2), (112, 58, 2.2)):
        sh_ = p.add(p.ell(x, y, r, r * .55) & (p.Y < y + .6), SW.GLOWCYAN, base=3, grad=0)
        p.mark(p.rect(x - r, y, x + r, y + 1) & (p.part == sh_), -1)
        p.glow(p.ell(x, y + 1, r * .8, .6), "#a0fff0", 150 if f else 100)
    tips = [t for t in tips if 20 < t[1] < 94]
    for i, (x, y) in enumerate(tips[::2][:10]):
        on = (i + f) % 3 != 0
        p.glow(p.circ(x, y + .5, 2.2), "#1a6a62", 90)
        p.glow(p.circ(x, y + .5, 1), "#8affe8" if on else "#4ad8c0", 230)
    SW.motes(p, 22, 12, f, ["#a0fff0", "#e0ffd0", "#80e0ff"], a=(170, 90))
    return p.render()


def tor_mix(f):
    """Rahmen aus `tor` (neu), in der Öffnung der Nebel-Wirbel der alten Fassung."""
    import numpy as np
    import sprites_wunder as SW
    new = np.array(tor(f))
    old = np.array(SW.tor(f))
    p = Pic(W, H, S=S)
    door = p.rect(58, 44, 102, 86) | p.ell(80, 44, 22, 30)
    m = door & (old[..., 3] > 0)
    new[m] = old[m]
    from PIL import Image
    return Image.fromarray(new, "RGBA")


def wal_mix(f):
    """Kristall-Wal (Runde 29): echter Buckelwal im Fels. Kehlfurchen, lange Brustflosse mit Höckern,
    Seepocken, Narben, Fluke mit gezackter Hinterkante; ein paar Eiskristalle wachsen aus dem Rücken."""
    p = Pic(W, H, seed=18, vol=True, texk=.3, S=S)
    sw = 1 if f else -1
    import numpy as np
    from sprites_wunder import WBACK, WBELLY, BARN, curve, motes
    # Fels-Bröckchen, die er hinter sich lässt, und Blasen
    for i in range(9):
        x = 150 + hsh(18, i) * 8 - (i % 3) * 2
        y = 16 + i * 8 + (hsh(18, i, 1) - .5) * 4
        r = 1.2 + hsh(18, i, 2) * 2
        p.add(p.ell(x + (f if i % 2 else -f), y, r * 1.2, r), ROCK, base=2 + (i % 2), grad=0)
    # --- Schwanz hebt sich, Fluke waagerecht (Runde 41b: Form aus der neuen Fassung)
    lift = 2 if f else -1
    stem = [(110, 44), (124, 42), (134, 32 - lift)]
    sp = p.add(p.taper(stem, 12, 6, 30), WBACK, base=4, tex=.06)
    p.mark(p.taper([(112, 48), (124, 46), (134, 36 - lift)], 3, 1.5, 20) & (p.part == sp), -1)
    fx, fy = 136, 28 - lift
    fl = p.poly([(fx - 2, fy + 3), (fx - 8, fy), (fx - 16, fy - 2), (fx - 21, fy - 6), (fx - 12, fy - 6), (fx - 3, fy - 3), (fx, fy - 2),
                 (fx + 3, fy - 3), (fx + 12, fy - 6), (fx + 21, fy - 6), (fx + 16, fy - 2), (fx + 8, fy), (fx + 2, fy + 3)])
    flp = p.add(fl, WBACK, base=4)
    p.mark(p.rect(fx - 22, fy - 1.5, fx + 22, fy + 4) & (p.part == flp), -1)
    for k in (-1, 1):
        p.mark(p.line([(fx + k * 18, fy - 5), (fx + k * 13, fy - 2)], 1) & (p.part == flp), 1)
        for j in range(4):                                         # Zacken an der Hinterkante
            p.cut(p.circ(fx + k * (6 + j * 4), fy + .6 - j * .6, .7))
    # --- Körper
    top = curve([(8, 50), (12, 30), (40, 26), (70, 28)], 30) + curve([(70, 28), (98, 30), (110, 40), (118, 44)], 30)
    bot = curve([(118, 50), (110, 58), (96, 68), (70, 70)], 30) + curve([(70, 70), (42, 72), (18, 66), (8, 54)], 30)
    body = p.poly(top + bot)
    bp = p.add(body, WBACK, base=4, tex=.06)
    # Bauch hell (Gegenschattierung), Grenze wellig
    bl = lambda x: 56 + (x - 20) * .02 + math.sin(x * .25) * .8
    belly = body & (p.Y > np.vectorize(bl)(p.X)) & (p.X < 112)
    bel = p.add(belly, WBELLY, base=3, sep=False)
    # Kehlfurchen: feine Linien vom Kinn bis zum Nabel
    for k in range(9):
        y0 = 59 + k * 1.5
        pts = curve([(12 + k * 1.2, y0 - 2), (40, y0 + 1 + k * .2), (70, y0 + .5 + k * .15), (96 - k * 2, y0 - 2 + k * .3)], 40)
        p.mark(p.line(pts, .5) & (p.part == bel), -2)
    # Maul (lange Linie, nach hinten gebogen) und Unterkiefer-Kante
    mouth = curve([(8, 53), (20, 55), (34, 57), (44, 56)], 30)
    p.glow(p.line(mouth, .5), "#060a14")
    p.mark(p.line([(pt[0], pt[1] - .5) for pt in mouth], .5) & (p.part == bp), 1)
    # Höcker (Tuberkel) auf dem Oberkiefer, mit je einem Härchen-Punkt
    for i in range(9):
        x = 11 + i * 3.4
        y = 50 - math.sin(i / 9 * 2.6) * 8 + hsh(18, i, 5) * 1.5
        p.add(p.ell(x, y, 1.1, .9), WBACK, base=5, grad=0)
        p.dot(x - .5, y - .5, "#8aa4c8", 200, s=.5)
    # Auge mit hellem Ring und Lid
    ex, ey = 46, 53
    p.add(p.ell(ex, ey, 2.4, 1.8), WBELLY, base=2, grad=0)
    p.add(p.ell(ex, ey, 1.5, 1.1), ["#04060c", "#0a1020"], base=1, grad=0, rim=False)
    p.glow(p.ell(ex + .2, ey, .8, .7), "#8ad8ff" if f else "#6ac0f0")
    p.dot(ex - .5, ey - .5, "#ffffff", s=.5)
    p.mark(p.ell(ex, ey - 2, 3.4, 1) & (p.part == bp), 1)
    # Blasloch
    p.mark(p.ell(34, 28.6, 2, .7), -2)
    p.mark(p.ell(34, 27.6, 2.4, .6) & (p.part == bp), 1)
    # Rückenfinne (klein, mit Höcker davor)
    p.add(p.poly([(96, 31), (104, 26), (106, 33)]), WBACK, base=4)
    for k in range(3):
        p.add(p.ell(110 + k * 5, 36 + k * 2.6, 2, 1), WBACK, base=4, grad=0)
    # Narben (feine helle Kratzer)
    for (pts, a) in (([(60, 34), (68, 37), (76, 36)], 150), ([(84, 40), (90, 44)], 120), ([(54, 40), (58, 44), (57, 49)], 130),
                     ([(24, 36), (30, 34)], 140)):
        p.glow(p.line(curve(pts if len(pts) > 2 else pts, 12) if len(pts) > 2 else pts, .5), "#7e94b4", a)
    # Seepocken-Grüppchen (Kinn, Kopf, Flosse)
    def barnacles(cx, cy, n, sd):
        for i in range(n):
            x = cx + (hsh(sd, i) - .5) * 7
            y = cy + (hsh(sd, i, 1) - .5) * 4
            r = .7 + hsh(sd, i, 2) * .7
            p.add(p.circ(x, y, r), BARN, base=3, grad=0)
            p.dot(x, y, "#2a2a30", s=.5)
    barnacles(14, 60, 7, 31)
    barnacles(22, 34, 5, 32)
    barnacles(60, 62, 4, 33)
    # --- Brustflosse (lang, hell, Höcker an der Vorderkante)
    fpts = curve([(52, 62), (60, 76), (74, 86 + sw), (94, 88 + sw)], 24) + curve([(94, 88 + sw), (86, 82), (72, 72), (66, 62)], 24)
    fin = p.add(p.poly(fpts), WBELLY, base=3)
    p.mark(p.poly(curve([(56, 64), (66, 76), (80, 84 + sw), (94, 88 + sw)], 20) + curve([(94, 88 + sw), (78, 80), (66, 70), (60, 64)], 20)) & (p.part == fin), -2)
    for k in range(7):
        x, y = bez([(52, 62), (60, 76), (74, 86 + sw), (94, 88 + sw)], .12 + k * .12)
        p.add(p.circ(x - .8, y + .4, 1.3), WBELLY, base=4, grad=0)
    barnacles(76, 84, 4, 34)
    # --- Eiskristalle wachsen aus dem Rücken (Kristall-Wal)
    clusters = [(56, 28, 3, 9), (72, 28, 4, 13), (88, 30, 3, 8)]
    for ci, (cx, cy, n, hgt) in enumerate(clusters):
        for s_ in range(n):
            off = (s_ - (n - 1) / 2) * 3.2
            hh = hgt * (1 - abs(off) / 10) * (.7 + hsh(18, ci, s_) * .4)
            lean = off * .45
            shard = p.poly([(cx + off - 1.6, cy + 2), (cx + off - 1.2, cy - hh * .7), (cx + off + lean, cy - hh), (cx + off + 1.4, cy - hh * .75), (cx + off + 1.6, cy + 2)])
            sp_ = p.add(shard, ICE, base=3, grad=.15)
            p.mark(shard & (p.X < cx + off + lean * .4), 1)
            p.mark(shard & (p.X > cx + off + lean * .4 + .8), -1)
            p.dot(cx + off + lean * .7 - .5, cy - hh * .9, "#ffffff", 230, s=.5)
        p.glow(p.ell(cx, cy - hgt * .4, n * 2.4, hgt * .5), "#a8e4ff", 40 if f else 28)
        p.add(p.ell(cx, cy + 1.6, n * 1.9, 1.4), WBACK, base=3, grad=0)
    # Blasen vor dem Kopf
    for k in range(5):
        cy = 40 - k * 6 - f * 3
        cx = 10 - k * .8 + (k % 2)
        r = 1.6 - k * .15
        p.glow(p.circ(cx, cy, r) & ~p.circ(cx, cy, r - .5), "#a8e4ff", 190)
        p.dot(cx - r * .4, cy - r * .5, "#ffffff", 200, s=.5)
    motes(p, 8, 19, f, ["#a8e4ff", "#d8f4ff"], box=(20, 6, 150, 90), a=(150, 80))
    return p.render()


def stern_mix(f):
    """Alter Stern mit Gesicht über dem neuen Krater (ohne schwebende Steinchen)."""
    import numpy as np
    import sprites_wunder as SW
    from PIL import Image
    base = np.array(stern(f, star=False, stones=False))
    old = np.roll(np.array(SW.stern(f)), 4, axis=0)
    old[:4] = 0
    yy, xx = np.mgrid[0:H, 0:W]
    r, g, b, a = (old[..., i].astype(int) for i in range(4))
    top = (yy < 70) & (a > 0)
    tip = (yy >= 70) & (yy < 79) & (xx > 56) & (xx < 100) & (a > 0) & (r > 120) & (r > b + 60) & (g > 90)
    m = top | tip
    base[m] = old[m]
    return Image.fromarray(base.astype(np.uint8), "RGBA")


NEW = {"drache": drache, "wurzel": wurzel_mix, "tor": tor_mix, "stern": stern_mix, "wal": wal_mix}
