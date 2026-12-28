"""Runde 50: die fünf Welt-Bosse nach dem Weltenbruch (weltboss_<welt>, 48x44).

Gemalt mit dem Maler `Fein` aus Runde 48 (gewölbtes Licht oben links, 9 Töne je Farbe, Fugen, dunkler Umriss,
einzelne Augen mit Lid und Glanz) im 20x18-Grundraster, Faktor S = 2.4. Bilder schauen nach rechts.

Animationen: idle (6), move (6), cast (6, Ausholen in der Vorwarnung), attack (6, die Wirkung der Welt),
weak (6, Schwäche: Krone offen / Münzen zählen / auf dem Trockenen / Blüte offen / Schuppen kühl),
hurt (2, kurz zurück und warm getönt, kein Weiß-Blitz), die (5, sacken zusammen, verwehen als Funken).

Vorschau: python3 tools/sprites_weltbosse.py <bild.png>
Nur diese Sheets neu schreiben: python3 tools/sprites_weltbosse.py --schreiben
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image

import sprites_monster2 as M
import sprites_monster48 as F
from sprites_round7 import sheet

G, TAU = M.G, math.tau
osc, mix = M.osc, M.mix
L, auge = F.L, F.auge
W, H, S = 48, 44, 2.4
OUT_DK = "#1a0f22"


def zz(seed):
    return F.ZF(S, W, H, seed)


# ======================================================================= Amethyst: Klangkönigin
def amethra(z, mode, k):
    """Glockenförmiges Kristall-Gewand mit Facetten und Saum-Kristallen, rundes Gesicht im Kragen,
    Krone aus Kristall-Splittern, kleiner Klöppel in der Hand."""
    R = L("#140a32", "#25145a", "#3c2486", "#5a3aac", "#7c5ad0", "#a080e8", "#c8b0f8")
    K = L("#2a1460", "#4a2a9a", "#7454c8", "#9a7ce4", "#bea6f4", "#e2d6ff")
    Sk = L("#3a2a5a", "#5a4688", "#7e66ae", "#a28ad0", "#c4b0e8", "#e6dcfa")
    GO = L("#4a2a10", "#7a4a18", "#b07a28", "#e0b048", "#ffe08a", "#fff6c8")
    sway = osc(k, 6) * .35 if mode in ("idle", "weak") else 0
    lift = abs(osc(k, 6)) * .6 if mode == "move" else 0
    cx = 9.4 + sway
    base = G - lift
    hum = [0, .2, .4, .2, 0, 0][k] if mode == "attack" else 0
    weak = mode == "weak"
    sag = .8 if weak else 0
    hy = 6.6 + sag
    wid = 6.8 + hum
    # Gewand: Glocke
    gt = hy + 2.2
    pts = [(cx - 2.6, gt), (cx - 3.6, gt + 2.4), (cx - 5.0, gt + 4.6), (cx - wid, base - 1.4), (cx - wid + .6, base - .3),
           (cx + wid - .6, base - .3), (cx + wid, base - 1.4), (cx + 5.0, gt + 4.6), (cx + 3.6, gt + 2.4), (cx + 2.6, gt)]
    pid = z.add(z.poly(pts), R, base=3, amb=.44, dif=.5)
    for x in (-4.4, -2.2, 0, 2.2, 4.4):
        a_ = (cx + x * .5, gt + 1.0)
        b_ = (cx + x * 1.18, base - .8)
        z.mark(z.line([a_, b_], .5), -1.8 if x > 0 else -1.2, pid)
        z.mark(z.line([(a_[0] - .5, a_[1] + .3), (b_[0] - .5, b_[1])], .5), 1.0, pid)
    z.mark(z.line([(cx - wid + 1, base - 2.5), (cx + wid - 1, base - 2.5)], .5), -1.6, pid)
    z.mark(z.line([(cx - wid + 1, base - 3.0), (cx + wid - 1, base - 3.0)], .5), 1.0, pid)
    if mode == "attack" and k in (2, 3, 4):
        yy = gt + 1.6 + (k - 2) * 2.2
        z.mark(z.ell(cx, yy, wid * .74, .55) & ~z.ell(cx, yy - .3, wid * .74 - .6, .4), 1.8, pid)
    # Saum-Kristalle vorn am Boden
    for i in range(5):
        x = cx - wid + 1.4 + i * (2 * wid - 2.8) / 4 + (.4 if i % 2 else -.2)
        h = .5 + ((i * 2) % 3) * .45
        p2 = z.add(z.poly([(x - .8, base), (x - .1, base - h - .9), (x + .8, base)]), K, base=3)
        z.mark(z.line([(x - .1, base - h - .6), (x - .3, base - .2)], .4), 1.2, p2)
    # Edelsteine im Gewand
    for x, y, c in ((-2.4, gt + 2.6, "#ff9ad8"), (2.0, gt + 3.8, "#8ae8ff"), (-.2, gt + 5.4, "#ffe08a")):
        z.glow(z.circ(cx + x, y, .8), "#1a0a30")
        z.glow(z.circ(cx + x - .1, y - .1, .55), c)
        z.fpx(cx + x - .4, y - .45, "#ffffff", 220)
    # Kragen
    z.add(z.ell(cx + .3, gt + .2, 3.8, 1.1), K, base=2)
    for x in (-2.8, -1.4, 0, 1.4, 2.8):
        z.fpx(cx + .3 + x, gt + .3, "#bea6f4", 220)
    # Gesicht
    hx_ = cx + .5
    ph = z.add(z.ell(hx_, hy, 2.8, 2.4), Sk, base=3, amb=.46, dif=.44)
    if weak:
        for x in (hx_ - 1.0, hx_ + 1.3):
            z.karte(round(z.X(x) - 1.5), round(z.Y(hy - .2) - 1.5), ["ddd.", "d..d", "d.dd", ".dd."], {"d": OUT_DK})
        z.glow(z.ell(hx_ + .2, hy + 1.6, .6, .45), "#2a1040")
    else:
        zu = mode == "idle" and M.blink(k)
        auge(z, hx_ - 1.0, hy - .3, closed=zu, pupil="#2a1060")
        auge(z, hx_ + 1.4, hy - .3, closed=zu, pupil="#2a1060")
        if mode == "attack" and k in (2, 3, 4):
            z.glow(z.ell(hx_ + .3, hy + 1.6, .7, .6), "#2a1040")
            z.glow(z.ell(hx_ + .3, hy + 1.8, .4, .3), "#c8506a")
        else:
            z.glow(z.rect(hx_ - .3, hy + 1.4, hx_ + .9, hy + 1.8), "#2a1040")
    for x in (-2.2, 2.2):
        z.glow(z.rect(hx_ + x - .4, hy + .8, hx_ + x + .4, hy + 1.2), "#ff8ad0", 170)
    # Arm mit Klöppel (rechts, vor dem Körper)
    raise_ = {"cast": [0, .6, 1.2, 1.6, 1.8, 1.8], "attack": [1.8, -.4, -1.2, -1.2, -.6, 0]}.get(mode, [0] * 6)[k]
    sx, sy = cx + 3.4, gt + 1.6
    hx2, hy2 = sx + 2.4, sy + 1.0 - raise_ * 1.4
    if weak:
        hx2, hy2 = sx + 2.0, sy + 3.4
    z.add(z.taper([(sx, sy), (sx + 1.4, sy + .9), (hx2, hy2)], 1.3, 1.0, 20), R, base=4)
    z.add(z.circ(hx2, hy2, .7), Sk, base=3)
    stab = [(hx2, hy2), (hx2 + .4, hy2 - 2.8 + (2.4 if weak else 0))]
    z.add(z.line(stab, .55), GO, base=3, sep=False)
    kx, ky = stab[1]
    z.add(z.circ(kx, ky, 1.0), K, base=4)
    z.fpx(kx - .4, ky - .5, "#ffffff", 220)
    # Krone aus Kristallen (in der Schwäche aufgesprungen)
    ok = (1.2 + osc(k, 6) * .15) if weak else 0
    hell = mode == "cast" or (mode == "attack" and k < 3)
    kt = hy - 2.2
    for i, (dx, h, br) in enumerate(((-2.2, 1.5, .8), (-1.1, 2.3, .9), (.4, 3.0, 1.0), (1.8, 2.2, .9), (2.9, 1.4, .7))):
        side = (dx - .3) / 3
        bx, by_ = hx_ + dx - .3 + side * ok * 1.4, kt - ok * .3 * (1 - abs(side))
        tilt = side * ok * .9
        m = z.poly([(bx - br, by_), (bx - br * .4 + tilt, by_ - h), (bx + tilt * 1.2, by_ - h - .8), (bx + br * .4 + tilt, by_ - h), (bx + br, by_)])
        p2 = z.add(m, K, base=3 + (1 if hell else 0), amb=.46, dif=.4)
        z.mark(z.line([(bx + tilt * .5 - .2, by_ - .2), (bx + tilt * 1.1 - .2, by_ - h - .3)], .5), 1.2, p2)
    z.add(z.rect(hx_ - 3.0, kt - .3, hx_ + 3.0, kt + .6), GO, base=3)
    for x in (-2.0, -.4, 1.2, 2.6):
        z.fpx(hx_ + x, kt, "#fff6c8", 220)
    z.glow(z.circ(hx_ + .1, kt + .1, .45), "#ff5a9a")
    if hell or weak:
        for x, y in ((-1.1, -2.2), (.5, -3.2), (1.9, -2.0)):
            z.fpx(hx_ + x, kt + y, "#f4eeff", 230)
    # Klangwellen bei der Wirkung (Pixel-Bögen neben dem Kopf)
    if mode == "attack" and k in (1, 2, 3, 4):
        r = 3.4 + (k - 1) * 1.0
        for side in (-1, 1):
            for j in range(-2, 3):
                a = j * .32
                x, y = hx_ + side * r * math.cos(a), hy + r * math.sin(a) * .8
                if .3 < x < 19.7:
                    z.fpx(x, y, "#d8c8ff", 220 - (k - 1) * 40)


# ======================================================================= Gold: Gulp
def coin(z, x, y, r=1.25, a=255):
    """flache Münze mit dunklem Rand und hellem Rand-Licht"""
    z.glow(z.ell(x, y + .2, r + .25, r * .45 + .25), "#4a2a06", a)
    z.glow(z.ell(x, y + .15, r, r * .45), "#c08a1c", a)
    z.glow(z.ell(x - .1, y, r * .8, r * .32), "#ffd860", a)
    z.fpx(x - r * .5, y - .1, "#fffad0", min(255, a))


def gulp(z, mode, k):
    """Dicke Kröte auf einem Münzhaufen: Warzen, Goldbrocken im Rücken, Beutel, breites Maul, schiefes Krönchen."""
    R = L("#1a160a", "#332a10", "#544418", "#786426", "#9e8634", "#c4a84c", "#e8d080")
    Be = L("#4a3a20", "#7a6440", "#a89068", "#d4c094", "#f4e6c0")
    C = L("#5a3808", "#8a5a10", "#c08a1c", "#f0c038", "#ffe070", "#fffad0")
    Sk = L("#2a1408", "#4a2a14", "#6e4424", "#966438", "#bc8a58")
    puff = [0, .3, .6, .9, 1.1, 1.2][k] if mode == "cast" else ([1.2, .2, 0, 0, 0, 0][k] if mode == "attack" else 0)
    hop = [0, .6, 1.4, 1.0, .2, 0][k] if mode == "move" else 0
    breath = osc(k, 6) * .25 if mode in ("idle", "weak") else 0
    weak = mode == "weak"
    cx, base = 9.4, G
    # Münzhaufen hinten
    for x, y in ((-7.2, -.4), (-6.0, -.4), (-6.6, -1.0), (7.0, -.4), (8.2, -.4), (7.6, -1.0), (7.4, -1.6)):
        coin(z, cx + x, base + y - .2)
    by = base - 5.6 - hop + .2 * puff
    rx, ry = 6.4 + puff * .6 + breath * .3, 4.8 + puff * .3 - breath * .2
    # Beutel am Rücken
    z.add(z.ell(cx - 6.0, by + 1.4, 1.8, 2.1), Sk, base=3)
    z.add(z.rect(cx - 6.8, by - .9, cx - 5.2, by - .3), Sk, base=1)
    z.glow(z.rect(cx - 6.4, by + .6, cx - 5.9, by + 1.1), "#ffd860")
    # Hinterbeine: dicke Schenkel
    z.add(z.ell(cx - 3.6, base - 2.0 - hop * .5, 3.0, 2.1), R, base=2)
    z.add(z.ell(cx - 3.0, base - .45 - hop * .2, 2.6, .7), R, base=2)
    # Körper
    pid = z.add(z.ell(cx, by + .8, rx, ry), R, base=3, amb=.43, dif=.5)
    z.mark(z.ell(cx + 1.8, by + 2.8, rx * .6, ry * .42), 0, pid)
    pb = z.add(z.ell(cx + 1.8, by + 3.0, rx * .55, ry * .4) & z.ell(cx, by + .8, rx, ry), Be, base=3, sep=False, amb=.5)
    z.mark(z.ell(cx + 2.4, by + 4.0, rx * .4, .6), -.8, pb)
    # Warzen mit dunklem Rand
    for x, y in ((-4.4, -.6), (-2.6, -2.6), (-5.2, 1.4), (-.8, -3.4), (-3.4, 2.4), (1.2, -3.2)):
        z.mark(z.circ(cx + x + .25, by + y + .25, .6), -1.8, pid)
        z.mark(z.circ(cx + x, by + y, .45), 1.6, pid)
    # Goldbrocken im Rücken
    for x, y, r in ((-2.8, -3.9, .9), (-4.8, -2.2, .8), (-.4, -4.6, .75)):
        z.add(z.poly([(cx + x - r, by + y + r * .6), (cx + x - r * .3, by + y - r), (cx + x + r, by + y - r * .4), (cx + x + r * .8, by + y + r * .7)]), C, base=4, amb=.5)
        z.fpx(cx + x - r * .3, by + y - r * .5, "#ffffff", 230)
    # Vorderbeine: kurz, gebeugt, Finger gespreizt
    for x in (1.6, 4.4):
        hand_y = base - .5
        z.add(z.taper([(cx + x - .8, by + 2.6), (cx + x - 1.6, by + 4.4), (cx + x, hand_y - .4)], 1.4, 1.1, 16), R, base=2)
        if weak and x > 3:
            continue
        z.add(z.ell(cx + x + .3, hand_y, 1.3, .55), R, base=3)
        for f_ in (-.6, .2, 1.0):
            z.fpx(cx + x + .3 + f_, hand_y + .2, "#e8d080", 220)
    # Kopf: Augenbuckel oben, breites Maul
    hx_, hy = cx + 2.6, by - 2.0
    for x in (-.6, 2.4):
        z.add(z.circ(hx_ + x, hy - .5, 1.5 + puff * .1), R, base=4)
    zu = weak or (mode == "idle" and M.blink(k))
    auge(z, hx_ - 1.0, hy - .5, closed=zu, white="#fff2b8", pupil="#2a1408")
    auge(z, hx_ + 2.0, hy - .5, closed=zu, white="#fff2b8", pupil="#2a1408")
    mouth = mode == "attack" and k in (1, 2, 3, 4)
    if mouth:
        op = 1.4 if k in (2, 3) else .8
        z.glow(z.ell(hx_ + 1.2, hy + 3.6, 3.6, op), "#2a1206")
        z.glow(z.ell(hx_ + 1.2, hy + 3.9 + op * .3, 2.2, op * .45), "#c8506a")
        for j in range(3):
            q = (k - 1 + j * .7)
            x, y = hx_ + 4.4 + q * 1.3, hy + 2.8 - q * 1.2 + q * q * .15
            if x < 19.2:
                coin(z, x, y, .8)
    else:
        sm = .3 if weak else 0
        pts = [(hx_ - 2.4, hy + 3.0), (hx_ - 1.0, hy + 3.6 + sm), (hx_ + 1.2, hy + 3.9 + sm), (hx_ + 3.4, hy + 3.6 + sm), (hx_ + 4.6, hy + 2.9)]
        z.glow(z.line(pts, .5), "#2a1408")
        z.mark(z.line([(x, y + .5) for x, y in pts[1:4]], .5), 1.2)
    for x in (-2.4, 4.0):
        z.glow(z.rect(hx_ + x, hy + 1.8, hx_ + x + 1, hy + 2.3), "#ff8a6a", 150)
    # Krönchen schief zwischen den Augen
    kx, ky = hx_ + .9, hy - 2.3
    z.add(z.poly([(kx - 1.5, ky + .5), (kx - 1.4, ky - .8), (kx - .7, ky - .1), (kx, ky - 1.3), (kx + .7, ky - .2), (kx + 1.5, ky - .9), (kx + 1.6, ky + .5)]), C, base=4)
    z.fpx(kx, ky - .3, "#ff5a9a")
    # Schwäche: zählt Münzen: Stapel vor sich, eine Münze in der Hand
    if weak:
        for j in range(2 + k // 2):
            coin(z, cx + 6.8, base - .5 - j * .65, 1.1)
        q = osc(k, 6) * .4
        z.add(z.ell(cx + 5.2, by + 4.0 + q, .8, .8), R, base=3)
        coin(z, cx + 5.4, by + 3.0 + q, .9)


# ======================================================================= Türkis: Nixa
def nixa(z, mode, k):
    """Krake mit Mantel, Saugnäpfen, Muschel-Ohrring und Algen; spritzt aus dem Trichter."""
    R = L("#0c2a34", "#154a56", "#1f6a78", "#2f9a9c", "#5fe0c8", "#a8f4e0", "#e8fff8")
    D = L("#0a1e2a", "#123a48", "#1a5a68", "#2a8088", "#48b8b0", "#90e0d0")
    P = L("#5a1a3a", "#8a3a5a", "#c86a8a", "#f0a0b8", "#ffd4e0")
    weak = mode == "weak"
    inflate = [0, .3, .6, .9, 1.1, 1.2][k] if mode == "cast" else ([1.0, .2, -.2, -.2, 0, 0][k] if mode == "attack" else 0)
    bob = osc(k, 6) * .4 if mode == "idle" else (abs(osc(k, 6)) * -.6 if mode == "move" else 0)
    flat = 2.2 if weak else 0
    cx, base = 9.4, G
    my = 7.8 + bob + flat * .7
    rx, ry = 4.8 + inflate * .5 + flat * .5, 4.2 + inflate * .3 - flat * .45
    # Arme hinten (dunkler), dann vorne
    for back in (True, False):
        for j in range(3):
            side = (-1, 1, -1)[j] if back else (1, -1, 1)[j]
            spread = 1 + (.5 if weak else 0)
            x0 = cx + side * (1.2 + j * 1.0)
            ph = k / 6 * TAU + j * 1.7 + (0 if back else 2)
            wav = math.sin(ph) * (.5 if mode != "move" else 1.0)
            up = inflate * (1.4 + j * .5) if not back else inflate * .4
            if True:
                pts = [(x0, my + 2.8), (x0 + side * 1.8 * spread, base - 1.6 + (0 if not weak else .6)), (x0 + side * (3.6 + j * .8) * spread, base - .7), (x0 + side * (4.6 + j * .9) * spread, base - 2.2 + wav - up * 1.6)]
            m = z.taper(pts, 1.6 - j * .15, .55, 30)
            p = z.add(m, D if back else R, base=2 if back else 3, sep=not back)
            if not back:
                for q in (.35, .55, .75):
                    t = q
                    x = (1 - t) ** 3 * pts[0][0] + 3 * (1 - t) ** 2 * t * pts[1][0] + 3 * (1 - t) * t * t * pts[2][0] + t ** 3 * pts[3][0]
                    y = (1 - t) ** 3 * pts[0][1] + 3 * (1 - t) ** 2 * t * pts[1][1] + 3 * (1 - t) * t * t * pts[2][1] + t ** 3 * pts[3][1]
                    z.glow(z.circ(x, y + .35, .35), "#ffd4e0", 220)
                    z.fpx(x, y + .35, "#8a3a5a", 200)
    # Mantel
    mant = z.ell(cx, my, rx, ry) | z.ell(cx - .6, my - ry * .55, rx * .78, ry * .7)
    pid = z.add(mant, R, base=3, amb=.44, dif=.5)
    # Flecken mit dunklem Rand
    for x, y, r in ((-2.8, -2.4, .9), (-1.0, -4.0, .7), (-3.6, -.2, .6), (.8, -3.0, .55), (-1.8, 1.0, .5)):
        z.mark(z.circ(cx + x + .2, my + y + .2, r + .2), -1.6, pid)
        z.mark(z.circ(cx + x, my + y, r), 1.2, pid)
    # Glanz oben links
    for a in (3.6, 3.85, 4.1, 4.35):
        z.fpx(cx - .6 + math.cos(a) * rx * .72, my - ry * .55 + math.sin(a) * ry * .72, "#e8fff8", 235)
    # Algen auf dem Kopf
    for x, h, ph in ((-1.6, 2.4, 0), (-.2, 3.0, 1.2), (1.2, 2.0, 2.4)):
        w_ = osc(k, 6, ph) * .5
        bx, by_ = cx + x, my - ry * 1.12
        z.add(z.taper([(bx, by_ + .6), (bx + w_ * .5, by_ - h * .5), (bx + w_, by_ - h)], .7, .3, 16), L("#14381c", "#235a2a", "#3a8a3c", "#6abc58", "#a8e888"), base=3, sep=False)
    # Muschel-Ohrring
    sx, sy = cx - rx + .6, my + .8
    z.add(z.ell(sx, sy, 1.2, 1.0), P, base=3)
    for a in (-.6, 0, .6):
        z.mark(z.line([(sx, sy + .8), (sx + math.sin(a) * 1.0, sy - .7)], .4), -1.2)
    # Gesicht
    ey = my + .4
    ex = cx + 1.2
    if weak:
        z.glow(z.rect(ex - 1.4, ey, ex - .2, ey + .4), OUT_DK)
        z.glow(z.rect(ex + 1.4, ey, ex + 2.6, ey + .4), OUT_DK)
        z.glow(z.ell(ex + .7, ey + 2.4, .9, .9 - .3 * abs(osc(k, 6))), "#0a1e2a")
        # Schweißtropfen
        z.glow(z.ell(cx + rx - .4, my - 1.0 + (k % 3) * .4, .4, .6), "#c8f4ff", 230)
    else:
        zu = mode == "idle" and M.blink(k)
        auge(z, ex - .8, ey, closed=zu, pupil="#0a2a3a")
        auge(z, ex + 1.8, ey, closed=zu, pupil="#0a2a3a")
        z.glow(z.rect(ex + .2, ey + 2.1, ex + 1.6, ey + 2.5), "#0a2a3a")
    for x in (-1.9, 3.1):
        z.glow(z.rect(ex + x, ey + 1.5, ex + x + .8, ey + 1.9), "#ff9ab8", 170)
    # Trichter vorn und Wasserstrahl
    tx, ty = cx + rx - .4, my + 2.2
    z.add(z.ell(tx, ty, 1.1, .8), D, base=4)
    if mode == "attack" and k in (1, 2, 3, 4):
        ln = [3, 6, 8, 7][k - 1]
        for j in range(int(ln)):
            x = tx + 1 + j * 1.0
            if x > 19.6:
                break
            y = ty + math.sin(j * .9 + k) * .3
            z.glow(z.ell(x, y, .7, .55 - j * .02), "#5fd8e8", 230)
            z.glow(z.ell(x - .1, y - .15, .4, .25), "#e8fff8", 240)
        for j in range(3):
            z.fpx(tx + 2 + j * 1.6 + k * .3, ty - 1.2 - (j % 2) * .6, "#c8f8ff", 220)


# ======================================================================= Rosen: Rosalind
def rosalind(z, mode, k):
    """Hügel aus Blättern und Dornen-Ranken, Gesicht im Laub, große Rosenknospe oben (in der Schwäche offen)."""
    Gr = L("#0e2a1a", "#174a26", "#246a32", "#3a8a3c", "#5aac4a", "#8ad06a", "#c8f0a0")
    Dk = L("#0a1e14", "#123a20", "#1c5228", "#2c7032", "#469044")
    Ro = L("#4a0a2a", "#7a1a4a", "#b03070", "#e05a9a", "#ff8adf", "#ffc0ec", "#fff0fa")
    Th = L("#3a2010", "#5a3418", "#8a5a2a", "#c89050", "#f0d090")
    weak = mode == "weak"
    sway = osc(k, 6) * .4 if mode != "attack" else 0
    cx, base = 9.6, G
    hop = abs(osc(k, 6)) * .4 if mode == "move" else 0
    # Ranken-Arme (hinten)
    lift = {"cast": [0, .4, .8, 1.2, 1.5, 1.6], "attack": [1.6, 2.4, 1.0, .2, 0, 0]}.get(mode, [0] * 6)[k]
    whip = [0, .6, 1.8, 2.6, 2.2, 1.0][k] if mode == "attack" else 0
    for side in (-1, 1):
        x0 = cx + side * 4.2
        pts = [(x0, base - 4.6), (x0 + side * 2.6, base - 6.0 - lift * 1.6), (x0 + side * (4.4 + whip), base - 4.2 - lift * 2.2), (x0 + side * (5.2 + whip * 1.2), base - 6.4 - lift * 1.8 + osc(k, 6, side) * .5)]
        m = z.taper(pts, 1.2, .45, 30)
        p = z.add(m, Dk, base=3)
        for t in (.3, .55, .8):
            x = (1 - t) ** 3 * pts[0][0] + 3 * (1 - t) ** 2 * t * pts[1][0] + 3 * (1 - t) * t * t * pts[2][0] + t ** 3 * pts[3][0]
            y = (1 - t) ** 3 * pts[0][1] + 3 * (1 - t) ** 2 * t * pts[1][1] + 3 * (1 - t) * t * t * pts[2][1] + t ** 3 * pts[3][1]
            z.add(z.poly([(x - .3, y - .3), (x + side * .2, y - 1.3), (x + .3, y - .2)]), Th, base=3, sep=False)
        tx, ty = pts[3]
        z.add(z.ell(tx, ty, .9, .7), Ro, base=4)
    # Körper: Blätter-Hügel
    body = z.ell(cx, base - 3.4 - hop, 6.6, 3.8) | z.ell(cx + sway * .3, base - 6.0 - hop, 5.0, 3.4)
    pid = z.add(body, Gr, base=3, amb=.43, dif=.5)
    # Blatt-Schuppen
    for row, y in enumerate((-7.6, -6.0, -4.4, -2.8)):
        n = 4 + row
        for i in range(n):
            x = -4.4 - row * .6 + i * (8.8 + row * 1.2) / max(1, n - 1) + (.7 if row % 2 else 0) + ((i * 7 + row * 3) % 5 - 2) * .12
            X, Y = cx + x + sway * (.3 - row * .07), base + y - hop
            z.mark(z.poly([(X - 1.1, Y - .5), (X, Y - 1.0), (X + 1.1, Y - .5), (X + .1, Y + .8)]), 1.0, pid)
            z.mark(z.line([(X - 1.1, Y - .3), (X + .1, Y + .9), (X + 1.1, Y - .3)], .45), -1.8, pid)
            z.mark(z.line([(X, Y - .6), (X + .05, Y + .4)], .4), -.8, pid)
    # Dornen auf dem Körper
    for x, y in ((-5.6, -3.2), (5.4, -4.0), (-3.4, -7.6), (3.6, -7.2), (6.2, -1.6)):
        z.add(z.poly([(cx + x - .4, base + y), (cx + x + (.9 if x > 0 else -.9), base + y - 1.0), (cx + x + .4, base + y + .1)]), Th, base=3)
    # Gesicht im Laub
    ex, ey = cx + 1.6 + sway * .3, base - 5.4 - hop
    z.mark(z.ell(ex + .6, ey + .6, 2.8, 2.0), 1.0, pid)
    happy = weak
    if happy:
        for x in (ex - .8, ex + 2.0):
            z.karte(round(z.X(x) - 1.5), round(z.Y(ey) + .5), ["d...d", ".ddd."][:2], {"d": OUT_DK})
        z.glow(z.ell(ex + .7, ey + 2.2, 1.0, .5), "#2a0a18")
        z.glow(z.ell(ex + .7, ey + 2.4, .6, .3), "#e05a9a")
    else:
        zu = mode == "idle" and M.blink(k)
        auge(z, ex - .8, ey, closed=zu, pupil="#1a2a10")
        auge(z, ex + 2.0, ey, closed=zu, pupil="#1a2a10")
        z.glow(z.line([(ex + .1, ey + 2.1), (ex + .7, ey + 2.5), (ex + 1.4, ey + 2.1)], .45), "#0e2a1a")
    for x in (-1.9, 3.2):
        z.glow(z.rect(ex + x, ey + 1.5, ex + x + .8, ey + 1.9), "#ff9ad0", 180)
    # Rose oben: Knospe, beim Wirken leicht offen, in der Schwäche ganz offen
    rx, ry = cx - .6 + sway * .5, base - 10.4 - hop
    stem = z.taper([(cx - .2, base - 8.4 - hop), (rx + .2, ry + 2.4), (rx, ry + 1.4)], .9, .7, 14)
    z.add(stem, Dk, base=3)
    for side in (-1, 1):
        z.add(z.ell(rx + side * 1.8, ry + 2.0, 1.5, .55), Gr, base=4)
    open_ = 1.0 if weak else (.35 if mode == "cast" and k >= 3 else .15 if mode == "attack" and k < 2 else 0)
    if open_ >= 1:
        # offene Blüte: fünf Blätter außen, Kranz innen, goldenes Herz
        for i in range(6):
            a = i / 6 * TAU + osc(k, 6) * .08
            px_, py = rx + math.cos(a) * 2.6, ry - .4 + math.sin(a) * 1.9
            z.add(z.ell(px_, py, 1.8, 1.4), Ro, base=3, amb=.46)
        z.add(z.ell(rx, ry - .4, 2.2, 1.7), Ro, base=4)
        for i in range(4):
            a = i / 4 * TAU + .4
            z.mark(z.ell(rx + math.cos(a) * 1.0, ry - .4 + math.sin(a) * .7, .8, .5), -1.4)
        z.glow(z.circ(rx, ry - .4, .9), "#8a5a10")
        z.glow(z.circ(rx - .1, ry - .5, .6), "#ffd870")
        z.fpx(rx - .4, ry - .9, "#fffad0")
        # Blütenblätter wehen
        for j in range(2):
            q = (k + j * 3) % 6
            z.glow(z.ell(rx + 3 + q * .8, ry - 2 + q * .9, .6, .4), "#ffc0ec", 220)
    else:
        bw = 1.9 + open_ * 1.6
        bud = z.ell(rx, ry, bw, 2.4) | z.poly([(rx - bw * .8, ry - 1.0), (rx - .2, ry - 3.6), (rx + bw * .8, ry - 1.0)])
        p = z.add(bud, Ro, base=3, amb=.45, dif=.5)
        z.mark(z.line([(rx - .2, ry - 3.0), (rx + .4, ry - .4), (rx - .4, ry + 1.4)], .5), -1.8, p)
        z.mark(z.line([(rx - .7, ry - 2.6), (rx - .4, ry), (rx - .9, ry + 1.2)], .5), 1.2, p)
        for side in (-1, 1):
            z.add(z.poly([(rx + side * .4, ry + 2.4), (rx + side * (bw + .3), ry + .6), (rx + side * (bw - .4), ry - 1.4)]), Gr, base=3)
        if open_ > 0:
            z.glow(z.ell(rx + .2, ry - 1.4, .6, .4), "#ffd870", 200)


# ======================================================================= Glut: Glimmbart
def glimmbart(z, mode, k):
    """Stämmiger Drache von der Seite: Schuppen mit Glutfugen, langer Schnauze, Glimm-Bart, Hörner, Fledermaus-Flügel."""
    weak = mode == "weak"
    if weak:
        R = L("#17141c", "#25212c", "#383240", "#4c4552", "#655c68", "#857a84", "#b0a4ac")
        Be = L("#2a2228", "#3e3238", "#58484a", "#76645e", "#98867a")
        Wi = L("#120f16", "#1e1a24", "#2e2834", "#423a46", "#5a5060")
    else:
        R = L("#22080e", "#3e1016", "#64201c", "#8e3222", "#b84c26", "#e0743a", "#ffb060")
        Be = L("#6a2a10", "#a85018", "#e08a28", "#ffbe48", "#ffe08a", "#fff6c8")
        Wi = L("#2a0a14", "#481420", "#6e2228", "#9a3a2e", "#c8603a", "#f09050")
    Ho = L("#2a2020", "#4a3a34", "#7a6a5a", "#b0a088", "#e8dcc0")
    inhale = [0, .3, .6, .9, 1.1, 1.2][k] if mode == "cast" else ([1.2, .4, 0, 0, 0, .1][k] if mode == "attack" else 0)
    step = osc(k, 6) if mode == "move" else 0
    breath = osc(k, 6) * .25 if mode in ("idle", "weak") else 0
    droop = .7 if weak else 0
    cx, base = 7.4, G
    rx, ry = 4.9 + inhale * .3, 3.5 + inhale * .3 + breath * .2
    by = base - 4.9 + droop * .3
    # Schwanz mit Glut-Spitze
    tw = osc(k, 6, 1) * .5
    tail = [(cx - 3.8, by + 1.4), (cx - 5.6, by + 3.4), (cx - 7.0, by + 2.4 + tw), (cx - 7.2, by + .4 + tw)]
    z.add(z.taper(tail, 1.8, .55, 30), R, base=2)
    tx, ty = tail[3]
    if not weak:
        z.glow(z.ell(tx, ty - .6, .6, .9), "#ff7a2c")
        z.glow(z.ell(tx, ty - .4, .35, .5), "#ffd070")
    # Flügel hinter dem Körper
    fl = [0, .5, 1.0, .5, 0, -.3][k] if mode == "move" else (inhale * .5 if not weak else -1.2)
    sx, sy = cx + 1.0, by - 2.6
    tips = [(cx - 1.2, by - 7.4 - fl * 1.6), (cx - 3.6, by - 7.0 - fl * 1.4), (cx - 5.2, by - 4.8 - fl)]
    wing = z.poly([(sx, sy), tips[0], (cx - 2.0, by - 5.4 - fl), tips[1], (cx - 4.0, by - 3.8 - fl * .6), tips[2], (cx - 3.0, by - 2.2)])
    pw = z.add(wing, Wi, base=3, amb=.46)
    for t in tips:
        z.add(z.line([(sx, sy), t], .55), R, base=4, sep=False)
    z.add(z.circ(sx, sy, .8), R, base=3)
    # hinteres Bein
    st = step * .7
    z.add(z.ell(cx - 2.4 - st, base - 1.8, 1.9, 2.0), R, base=2)
    z.add(z.ell(cx - 2.0 - st, base - .5, 2.0, .7), R, base=2)
    # Körper
    pid = z.add(z.ell(cx, by, rx, ry), R, base=3, amb=.43, dif=.5)
    # Rücken-Schuppen mit Glutfugen
    for x, y in ((-3.0, -1.6), (-1.4, -2.6), (.4, -2.9), (2.0, -2.4), (-2.4, .2), (-.6, -.8), (1.2, -1.0), (-3.6, 1.4)):
        X, Y = cx + x, by + y
        z.mark(z.ell(X + .1, Y + .35, 1.0, .45), -1.8, pid)
        z.mark(z.ell(X - .1, Y - .1, .8, .3), 1.3, pid)
        if not weak:
            z.glow(z.rect(X - .6, Y + .55, X + .5, Y + .75), "#ff8a34", 190)
    # Rückenzacken aus Knochen
    for x in (-2.6, -.8, 1.0):
        top = by - ry * math.sqrt(max(0, 1 - (x / rx) ** 2))
        h = 1.1 - abs(x + .4) * .1
        z.add(z.poly([(cx + x - .6, top + .5), (cx + x - .1, top - h), (cx + x + .6, top + .5)]), Ho, base=3)
    # Bauch-Platten
    pb = z.add(z.ell(cx + 1.6, by + 2.0, 3.6 + inhale * .2, 1.5) & z.ell(cx, by, rx, ry), Be, base=2 + (1 if inhale > .6 else 0) - (1 if weak else 0), amb=.5, sep=False)
    for i in range(5):
        x = cx - .8 + i * 1.1
        z.mark(z.line([(x, by + .8), (x - .2, by + 3.4)], .4), -1.3, pb)
    # vorderes Bein mit Krallen
    z.add(z.ell(cx + 2.8 + st, base - 1.7, 1.7, 1.9), R, base=3)
    z.add(z.ell(cx + 3.3 + st, base - .45, 1.9, .65), R, base=3)
    for c in (-.4, .5, 1.4):
        z.fpx(cx + 3.3 + st + c, base - .15, "#e8dcc0", 230)
    # Hals und Kopf
    hx_, hy = cx + 6.2, by - 3.2 + droop
    z.add(z.taper([(cx + 3.0, by - .6), (cx + 4.6, by - 2.0), (hx_ - .6, hy + .8)], 3.0, 2.4, 20), R, base=3)
    head = z.ell(hx_, hy, 2.5, 2.2) | z.poly([(hx_ + .6, hy - 1.6), (hx_ + 4.0, hy - .5), (hx_ + 4.4, hy + .7), (hx_ + 3.8, hy + 1.5), (hx_ + .6, hy + 2.0)])
    ph = z.add(head, R, base=3, amb=.46, dif=.5)
    jaw = .9 if mode == "attack" and k in (1, 2, 3, 4) else (.3 if mode == "cast" and k >= 3 else 0)
    z.mark(z.line([(hx_ + .8, hy + 1.0 + jaw * .4), (hx_ + 4.2, hy + .6 + jaw)], .5), -2.2, ph)
    if jaw:
        z.glow(z.poly([(hx_ + 1.4, hy + 1.0), (hx_ + 4.2, hy + .5), (hx_ + 4.2, hy + .6 + jaw), (hx_ + 1.4, hy + 1.2)]), "#3a0a08")
        z.glow(z.rect(hx_ + 3.0, hy + .5, hx_ + 3.5, hy + .9), "#fff0d0")
    # Stirnwulst und Schnauzen-Licht
    z.mark(z.ell(hx_ + .4, hy - 1.4, 1.6, .5), 1.2, ph)
    z.mark(z.line([(hx_ + 1.2, hy - 1.2), (hx_ + 3.8, hy - .3)], .5), 1.0, ph)
    z.glow(z.rect(hx_ + 3.7, hy - .3, hx_ + 4.2, hy + .1), OUT_DK)
    # Hörner nach hinten
    for x, d, ln in ((-1.2, 0, 1.0), (.2, .3, 1.15)):
        z.add(z.taper([(hx_ + x, hy - 1.6), (hx_ + x - 1.2, hy - 2.8 - d), (hx_ + x - 2.8 * ln, hy - 3.2 - d)], .9, .3, 14), Ho, base=3 - (1 if x < 0 else 0))
    # Auge mit Braue
    if weak:
        z.glow(z.rect(hx_ + .2, hy - .3, hx_ + 1.7, hy + .1), OUT_DK)
        z.glow(z.rect(hx_ + .4, hy - .7, hx_ + 1.5, hy - .4), "#4c4552")
    else:
        zu = mode == "idle" and M.blink(k)
        auge(z, hx_ + .5, hy - .6, closed=zu, white="#ffe08a", pupil="#2a0608")
        z.glow(z.rect(hx_ - .3, hy - 1.5, hx_ + 1.8, hy - 1.1), "#3e1016")
    z.glow(z.rect(hx_ + 1.4, hy + .3, hx_ + 2.2, hy + .7), "#ff8a5a", 140)
    # Glimm-Bart unter dem Kinn
    for i, x in enumerate((1.0, 1.8, 2.6, 3.4)):
        ln = 1.2 + (i % 2) * .7 + osc(k, 6, i) * .2
        col = ("#55494f", "#7a6e74") if weak else ("#e85a1c", "#ffd070")
        z.glow(z.line([(hx_ + x, hy + 1.6), (hx_ + x - .3, hy + 1.6 + ln)], .5), col[0])
        z.fpx(hx_ + x - .3, hy + 1.6 + ln, col[1], 230)
    # Glut im Maul beim Einatmen, Feuer bei der Wirkung (nur der Anfang, den Rest malt das Spiel ins Feld)
    if mode == "cast" and k >= 2:
        z.glow(z.ell(hx_ + 4.4, hy + .6, .5 + inhale * .2, .4), "#ff9a3c", 220)
    if mode == "attack" and k in (1, 2, 3, 4):
        n = [2, 3, 3, 2][k - 1]
        for j in range(n):
            x = hx_ + 4.8 + j * 1.1
            r = .7 + j * .2
            y = hy + .7 + math.sin(j * 1.4 + k) * .25
            z.glow(z.ell(x, y, r, r * .8), "#c83a1a", 220)
            z.glow(z.ell(x - .1, y - .05, r * .65, r * .5), "#ff9a3c", 235)
            z.glow(z.ell(x - .2, y - .1, r * .3, r * .25), "#ffe08a", 240)
    # Rauch in der Schwäche und beim Einatmen
    if weak or mode == "cast":
        for j in range(2):
            q = ((k + j * 3) % 6) / 6
            x, y = hx_ + 3.8 + q * 1.0, hy - .8 - q * 3.6
            z.glow(z.circ(x, y, .5 + q * .6), "#4a4048" if weak else "#5a3a30", int(200 * (1 - q * .6)))


BOSSE = {"amethyst": amethra, "gold": gulp, "tuerkis": nixa, "rosen": rosalind, "glut": glimmbart}
COLOR = {"amethyst": "#a78bff", "gold": "#ffd25a", "tuerkis": "#5fe0c8", "rosen": "#ff8adf", "glut": "#ff9a5a"}
MODES = (("idle", 6, 6), ("move", 6, 8), ("cast", 6, 8), ("attack", 6, 10), ("weak", 6, 5), ("hurt", 2, 8), ("die", 5, 8))


def paint(wid, mode, k):
    z = zz(sum(map(ord, wid)) * 7)
    BOSSE[wid](z, mode, k)
    return z.p.render()


def tint(img, col, k):
    """warm in der Weltfarbe tönen (statt weiß aufzublitzen)"""
    a = np.array(img).astype(np.float32)
    m = a[..., 3] > 0
    c = np.array(F.hx(col), np.float32)
    a[m, :3] = a[m, :3] * (1 - k) + c * k
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def boss_sheet(wid):
    frames, anims = [], {}
    for mode, n, fps in MODES:
        b = len(frames)
        if mode == "hurt":
            base = paint(wid, "idle", 0)
            frames += [tint(M.shift(M.squash(base, .94, 1.04), -2, 0), COLOR[wid], .3), M.shift(base, -1, 0)]
        elif mode == "die":
            frames += M.die_frames(paint(wid, "idle", 1), COLOR[wid], S)
        else:
            frames += [paint(wid, mode, k) for k in range(n)]
        anims[mode] = (list(range(b, b + n)), fps)
    return sheet(frames, W, H, anims)


def add_weltbosse(sheets):
    alt = M.eye
    M.eye = auge
    try:
        for wid in BOSSE:
            sheets["weltboss_" + wid] = boss_sheet(wid)
    finally:
        M.eye = alt


def schreiben():
    """Nur die Welt-Boss-Sheets erzeugen und in assets/sprites.json eintragen (ohne alle Sprites neu zu bauen)."""
    root = os.path.join(os.path.dirname(__file__), "..", "assets")
    sheets = {}
    add_weltbosse(sheets)
    path = os.path.join(root, "sprites.json")
    man = json.load(open(path))
    for name, (img, fw, fh, anims) in sheets.items():
        img.save(os.path.join(root, "sprites", f"{name}.png"))
        man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh, "frames": img.width // fw, "animations": anims}
    json.dump(man, open(path, "w"), indent=2)


if __name__ == "__main__":
    if sys.argv[1:] == ["--schreiben"]:
        schreiben()
        sys.exit()
    M.eye = auge
    show = (("idle", 0), ("idle", 3), ("move", 2), ("cast", 4), ("attack", 2), ("attack", 3), ("weak", 1), ("weak", 4))
    sc = 4
    out = Image.new("RGBA", (len(show) * (W * sc + 8), len(BOSSE) * (H * sc + 8)), (40, 32, 58, 255))
    for j, wid in enumerate(BOSSE):
        for i, (mo, k) in enumerate(show):
            im = paint(wid, mo, k)
            out.alpha_composite(im.resize((W * sc, H * sc), 0), (i * (W * sc + 8), j * (H * sc + 8)))
    out.save(sys.argv[1])
