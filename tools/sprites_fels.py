"""Runde 12 Grafik: Gestein und Erze je Zone neu gezeichnet (nur Optik).

- Gestein (Sheet `block`): dirt, loam, stone, hardstone, obsidian, magma mit je 16 Varianten (vorher 14 einfache),
  Kern-Gestein `deep_<schicht>` mit je 8 (vorher 4). Gemalt für den randlosen Fels (src/world/rockart.ts): eine
  klare Grundfarbe, weiche Flecken statt Rauschen, Merkmale nur im Inneren (der Rand wird im Spiel durch die
  Grundfarbe ersetzt), keine Kachel-Fase mehr.
- Erze sitzen im Gestein drumherum: neues Sheet `ore_rock` (16x16, mehrere Reihen) mit `<erz>[_poor|_rich]@<gestein>`
  je 3 Varianten (fps 0) für alle Adern-Erze und Zonen-Erze auf allen 12 Gesteinen. Das Spiel nimmt es zuerst
  (src/world/game.ts, `oreHost`). Die alten Namen im Sheet `block`/`zone_ore` bekommen die Fassung auf ihrem
  Stamm-Gestein (für Icons, Hauptmenü, Rückfall).
- Erz-Formen je Art: Klumpen (Kohle, Kupfer mit Grünspan, Eisen mit Rost, Gold mit Glanz, Bernstein, Jade),
  Kristalle (Kristall, Smaragd, Saphir, Rubin, Leerkristall), Funkeln (Sternenstaub, Sonnenstein).

Wird von make_sprites.main() als letztes aufgerufen: add_fels(sheets).
"""
import math
import os
import random

import numpy as np
from PIL import Image

from wpaint import hx

N = 16
DENS = ("_poor", "", "_rich")

# Grundfarben je Gestein: (tief, dunkel, Grund, hell, Glanz). Aus der Spiel-Palette abgeleitet.
ROCKS = {
    "dirt": ("#33232e", "#5a4148", "#7a5c56", "#94736a", "#b08e80"),
    "loam": ("#33223a", "#563d57", "#745470", "#8c6a86", "#a8849e"),
    "stone": ("#241e38", "#3d3457", "#544a72", "#6a6090", "#8a80ae"),
    "hardstone": ("#141020", "#262036", "#3a3252", "#4e466c", "#6e6690"),
    "obsidian": ("#0e0a18", "#1a1230", "#2a1d44", "#3c2b5e", "#5e4890"),
    "magma": ("#160a12", "#2a1020", "#3e1a2e", "#55263c", "#6e3248"),
    "deep_kern": ("#1e0610", "#30101a", "#461626", "#5e2032", "#7a2e42"),
    "deep_stern": ("#0a0820", "#141236", "#1e1c48", "#2c2a64", "#3e3c84"),
    "deep_leere": ("#07041a", "#0e0828", "#170d38", "#221650", "#34226e"),
    "deep_urfeuer": ("#160308", "#2c060e", "#440a14", "#5e121e", "#7c1c28"),
    "deep_herz": ("#180514", "#2c0c26", "#421238", "#5a1a4c", "#782864"),
    "deep_jenseits": ("#06121c", "#0c2232", "#133046", "#1c4260", "#285a80"),
}
BASE_ROCKS = ["dirt", "loam", "stone", "hardstone", "obsidian", "magma"]
DEEP_ROCKS = [k for k in ROCKS if k.startswith("deep_")]

# Erze: (hell, mittel, dunkel, Schatten), Form
ORES = {
    "coal": (("#8a86a0", "#3a3448", "#1c1626", "#0a0810"), "lump"),
    "copper": (("#ffc59a", "#ff8a4c", "#c4503a", "#5a2026"), "lump"),
    "iron": (("#f4e6dc", "#c7aa9a", "#8a6a64", "#3a2628"), "lump"),
    "crystal": (("#d8fffa", "#3ff0dc", "#1aa0b0", "#0c4252"), "prism"),
    "gold": (("#fff6b8", "#ffd04d", "#d08a2a", "#5a3012"), "lump"),
    "emerald": (("#c8ffc0", "#5cf07a", "#2b9c55", "#0c3e24"), "gem"),
    "stardust": (("#f4dcff", "#bd6bff", "#7d3cd0", "#2a1258"), "spark"),
    "bernstein": (("#ffe8a8", "#ffab3a", "#b8641e", "#4e2008"), "amber"),
    "jade": (("#d4ffe2", "#4fd69a", "#1f8a6a", "#0a342a"), "pebble"),
    "saphir": (("#d4e4ff", "#4f7dff", "#2a3db8", "#0e1650"), "gem"),
    "rubin": (("#ffd0d6", "#ff3a5c", "#a81c42", "#420818"), "prism"),
    "leerkristall": (("#f0e0ff", "#9a5cff", "#3a1888", "#0c0424"), "void"),
    "sonnenstein": (("#ffffff", "#fff27a", "#ffa02a", "#7a3a0c"), "sun"),
}
VEIN = ["coal", "copper", "iron", "crystal", "gold", "emerald", "stardust"]
ZONE = ["bernstein", "jade", "saphir", "rubin", "leerkristall", "sonnenstein"]
HOME = {"coal": "dirt", "copper": "loam", "iron": "stone", "crystal": "stone", "gold": "hardstone",
        "emerald": "hardstone", "stardust": "obsidian", "bernstein": "dirt", "jade": "loam", "saphir": "stone",
        "rubin": "hardstone", "leerkristall": "obsidian", "sonnenstein": "magma"}
# Leuchtende Gesteins-Risse
GLOW = {
    "magma": ("#ff6a2a", "#ffb04a", "#ffe8a0"),
    "deep_kern": ("#ff5a3a", "#ff9a3c", "#ffe6a8"),
    "deep_urfeuer": ("#ff3a2a", "#ff8a4a", "#ffe0a0"),
    "deep_herz": ("#c83a8a", "#ff6ab4", "#ffd0ec"),
    "deep_stern": ("#8a7a3a", "#ffe27a", "#fff8d0"),
    "deep_leere": ("#5a3aa8", "#a888ff", "#e8dcff"),
    "deep_jenseits": ("#2a7aa0", "#6ad8ff", "#e8fbff"),
}


class Tile:
    def __init__(self, ramp, seed):
        self.ramp = [hx(c) for c in ramp]
        self.rng = random.Random(seed)
        self.lv = np.full((N, N), 2, np.int32)
        self.col = {}            # (x, y) -> Farbe (über allem)

    def put(self, x, y, c, edge=1):
        x, y = int(round(x)), int(round(y))
        if edge <= x < N - edge and edge <= y < N - edge:
            self.col[(x, y)] = hx(c) if isinstance(c, str) else c

    def lvl(self, x, y, l, edge=1):
        x, y = int(round(x)), int(round(y))
        if edge <= x < N - edge and edge <= y < N - edge:
            self.lv[y, x] = l

    def img(self):
        a = np.zeros((N, N, 4), np.uint8)
        r = np.array(self.ramp, np.uint8)
        a[..., :3] = r[np.clip(self.lv, 0, len(self.ramp) - 1)]
        a[..., 3] = 255
        for (x, y), c in self.col.items():
            a[y, x, :3] = c
        return Image.fromarray(a, "RGBA")


def blobs(rng, n, sig=(1.6, 3.4)):
    """Weiches Fleckenfeld 16x16 (Summe von Gauß-Flecken, + und -)."""
    yy, xx = np.mgrid[0:N, 0:N] + .5
    f = np.zeros((N, N))
    for _ in range(n):
        cx, cy, s = rng.uniform(1, 15), rng.uniform(1, 15), rng.uniform(*sig)
        f += rng.choice((-1, 1)) * rng.uniform(.6, 1) * np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * s * s))
    return f


def mottle(t, lo=.14, hi=.12, n=7, sig=(1.6, 3.4), grain=.03):
    """Grundfläche: Grund (2) bleibt die häufigste Stufe, dunkle/helle Flecken weich gruppiert."""
    f = blobs(t.rng, n, sig) + np.array([[t.rng.uniform(-.35, .35) for _ in range(N)] for _ in range(N)])
    flat = np.sort(f.ravel())
    q_lo, q_hi = flat[int(len(flat) * lo)], flat[int(len(flat) * (1 - hi)) - 1]
    t.lv[f <= q_lo] = 1
    t.lv[f >= q_hi] = 3
    for _ in range(int(N * N * grain)):   # vereinzelte Körner
        x, y = t.rng.randrange(1, N - 1), t.rng.randrange(1, N - 1)
        t.lv[y, x] = t.rng.choice((1, 3))


def pebble(t, x, y, w, h, base=2):
    """Kiesel: Licht oben links, Schatten unten rechts, sitzt im Fels."""
    for j in range(h):
        for i in range(w):
            if (i in (0, w - 1)) and (j in (0, h - 1)) and w > 2 and h > 2:
                continue
            t.lvl(x + i, y + j, base + 1 if (i == 0 or j == 0) and not (i == w - 1 or j == h - 1) else base)
    t.lvl(x + 1, y + 1 if h > 2 else y, base + 2) if w > 2 else None
    for i in range(1, w + 1):
        t.lvl(x + i, y + h, 0)
    t.lvl(x + w, y + h - 1, 0)


def walk(t, x, y, n, dx=1, dy=0, turn=.3):
    pts = []
    for _ in range(n):
        pts.append((x, y))
        if t.rng.random() < turn:
            if dx:
                y += t.rng.choice((-1, 1))
            else:
                x += t.rng.choice((-1, 1))
        x += dx; y += dy
        if not (1 <= x < N - 1 and 1 <= y < N - 1):
            break
    return pts


# ------------------------------------------------------------------ Gestein
def rock(kind, v, plain=False):
    if v >= EXTRA_FROM.get(kind, 99) and not plain:
        return rock_extra(kind, v)
    t = Tile(ROCKS[kind], 9000 + hash_s(kind) * 97 + v * 13 + (500 if plain else 0))
    rng = t.rng
    feat = v % 8
    if kind == "dirt":
        mottle(t, .16, .1, 8, (1.4, 3))
        if plain:
            return t.img()
        for _ in range(rng.randint(1, 3)):
            pebble(t, rng.randint(2, 11), rng.randint(2, 11), rng.randint(2, 3), 2)
        if feat in (1, 5):       # Wurzelfaser
            pts = walk(t, rng.randint(2, 5), rng.randint(3, 12), 10, 1, 0, .45)
            for (x, y) in pts:
                t.put(x, y, "#3a2418"); t.put(x, y - 1, "#8c6448")
        if feat == 3:            # Samen / Steinchen hell
            for _ in range(3):
                t.put(rng.randint(3, 12), rng.randint(3, 12), "#c8a888")
        if feat == 6:            # Würmchen-Gang
            pts = walk(t, rng.randint(3, 6), rng.randint(4, 11), 7, 1, 0, .6)
            for (x, y) in pts:
                t.lvl(x, y, 0)
    elif kind == "loam":
        mottle(t, .12, .1, 6, (2, 4))
        if plain:
            return t.img()
        # sanft gewellte Schichtlinien
        for k in range(rng.randint(1, 2)):
            y0 = rng.randint(4, 11)
            ph = rng.uniform(0, 6)
            for x in range(1, N - 1):
                y = y0 + round(math.sin(x / 4 + ph) * 1.2)
                t.lvl(x, y, 1); t.lvl(x, y - 1, 3)
        if feat == 2:            # kleine Ammonit-Schnecke
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for a in range(14):
                r = .6 + a * .16
                t.put(cx + math.cos(a * .8) * r, cy + math.sin(a * .8) * r, "#c8a8b8" if a % 3 else "#6a4a64")
        if feat in (4, 7):
            pebble(t, rng.randint(2, 11), rng.randint(2, 11), 3, 2)
    elif kind == "stone":
        mottle(t, .14, .12, 7, (1.2, 2.8), .1)
        if plain:
            return t.img()
        if feat in (0, 3, 6):    # Riss mit hellem Rand
            pts = walk(t, rng.randint(2, 6), rng.randint(2, 6), 9, 1, 1, .4)
            for (x, y) in pts:
                t.lvl(x, y, 0); t.lvl(x - 1, y, 3)
        if feat in (1, 4):       # Kalk-Tupfen
            for _ in range(rng.randint(2, 4)):
                t.put(rng.randint(2, 13), rng.randint(2, 13), "#a8a0c8")
        if feat in (2, 5, 7):
            pebble(t, rng.randint(2, 11), rng.randint(2, 11), rng.randint(2, 4), rng.randint(2, 3))
    elif kind == "hardstone":
        mottle(t, .12, .1, 6, (1.4, 3), .05)
        if plain:
            return t.img()
        # kantige Bruchflächen
        for _ in range(rng.randint(1, 2)):
            x0, y0 = rng.randint(2, 9), rng.randint(2, 9)
            L = rng.randint(4, 7)
            for i in range(L):
                t.lvl(x0 + i, y0 + i // 2, 3)
                t.lvl(x0 + i, y0 + i // 2 + 1, 1)
        if feat in (1, 4, 6):    # violetter Glanzpunkt
            x, y = rng.randint(3, 12), rng.randint(3, 12)
            t.put(x, y, "#b08aff"); t.put(x + 1, y + 1, "#4a3270")
        if feat in (2, 7):       # Quarz-Äderchen
            for (x, y) in walk(t, 1, rng.randint(3, 12), 14, 1, 0, .35):
                t.put(x, y, "#5e5682")
    elif kind == "obsidian":
        mottle(t, .1, .08, 5, (2.4, 4.4), .02)
        if plain:
            return t.img()
        # Glas-Glanz: schräge Streifen und Muschelbruch-Bögen
        o = rng.randint(-4, 4)
        for i in range(3, 13):
            if rng.random() < .8:
                t.lvl(i, i + o, 3)
        if feat % 2:
            cx, cy, r = rng.randint(5, 10), rng.randint(5, 10), rng.uniform(2.5, 4)
            for a in range(10):
                ang = -2.6 + a * .26
                t.lvl(cx + math.cos(ang) * r, cy + math.sin(ang) * r, 4 if a in (4, 5) else 3)
        if feat in (2, 5):
            t.put(rng.randint(3, 12), rng.randint(3, 12), "#c8a8ff")
    elif kind == "magma":
        mottle(t, .16, .1, 7, (1.4, 3), .06)
        if plain:
            return t.img()
        if feat in (0, 3, 6):
            crack(t, GLOW["magma"])
        elif feat in (1, 4):   # erkaltete Kruste: dunkle Spalten
            for (x, y) in walk(t, rng.randint(2, 5), rng.randint(3, 12), 8, 1, 0, .5):
                t.lvl(x, y, 0); t.lvl(x, y - 1, 3)
        if feat in (2, 5):
            for _ in range(2):
                t.put(rng.randint(3, 12), rng.randint(3, 12), "#ffb04a")
    else:
        deep(t, kind, feat, plain)
    return t.img()


# Runde 40 (Dauerthema Varianten): weitere Muster je Gestein, ab dieser Variante (Basis 16 -> 24, Kern 8 -> 12)
EXTRA_FROM = {**{k: 16 for k in BASE_ROCKS}, **{k: 8 for k in DEEP_ROCKS}}
EXTRA_N = {**{k: 8 for k in BASE_ROCKS}, **{k: 4 for k in DEEP_ROCKS}}


def rock_extra(kind, v):
    """Neue Merkmale: wenige klare Pixel, nur innen, Grundfarbe bleibt die häufigste."""
    t = Tile(ROCKS[kind], 31000 + hash_s(kind) * 101 + v * 17)
    rng = t.rng
    k = v - EXTRA_FROM[kind]
    if kind == "dirt":
        mottle(t, .16, .1, 8, (1.4, 3))
        if k in (0, 4):          # Knöchelchen
            x, y = rng.randint(4, 9), rng.randint(5, 10)
            for i in range(4):
                t.put(x + i, y, "#d8c4a8")
            for dx, dy in ((-1, -1), (-1, 1), (4, -1), (4, 1)):
                t.put(x + dx, y + dy, "#d8c4a8")
            for i in range(4):
                t.put(x + i, y + 1, "#7a5c4a")
        elif k in (1, 5):        # Wurzelknoten mit Härchen
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
                t.put(cx + dx, cy + dy, "#4a2e20")
            for dx, dy in ((-1, -1), (2, -1), (-1, 2), (2, 2), (3, 0)):
                t.put(cx + dx, cy + dy, "#8c6448")
        elif k in (2, 6):        # Kiesnest
            cx, cy = rng.randint(4, 10), rng.randint(4, 10)
            for _ in range(4):
                pebble(t, cx + rng.randint(-2, 2), cy + rng.randint(-2, 2), 2, 2)
        else:                    # Krümel-Spur: helle Körnchen in einer Reihe
            y = rng.randint(4, 11)
            for x in range(3, 13, 2):
                t.lvl(x, y + rng.choice((0, 0, 1)), 3)
    elif kind == "loam":
        mottle(t, .12, .1, 6, (2, 4))
        if k in (0, 4):          # Blatt-Abdruck
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for i in range(-3, 4):
                t.lvl(cx + i, cy + i // 2, 1)
                w = 2 - abs(i) // 2
                for j in range(1, w + 1):
                    t.lvl(cx + i, cy + i // 2 - j, 3); t.lvl(cx + i, cy + i // 2 + j, 3)
        elif k in (1, 5):        # Tonlinse (heller Fleck mit dunklem Rand unten)
            cx, cy = rng.randint(4, 10), rng.randint(5, 10)
            for x in range(cx, cx + 5):
                t.lvl(x, cy, 3); t.lvl(x, cy + 1, 1)
            t.lvl(cx + 1, cy - 1, 3); t.lvl(cx + 3, cy - 1, 3)
        elif k in (2, 6):        # Schneckenhaus klein
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for a in range(9):
                r = .4 + a * .18
                t.put(cx + math.cos(a * .9) * r, cy + math.sin(a * .9) * r, "#c8a8b8" if a % 2 else "#6a4a64")
        else:                    # doppelte Schichtlinie, eng
            y0 = rng.randint(5, 10)
            for x in range(1, N - 1):
                y = y0 + round(math.sin(x / 3) * .8)
                t.lvl(x, y, 1); t.lvl(x, y + 2, 1); t.lvl(x, y + 1, 3)
    elif kind == "stone":
        mottle(t, .14, .12, 7, (1.2, 2.8), .1)
        if k in (0, 4):          # Quarzband schräg
            o = rng.randint(-3, 3)
            for i in range(2, 14):
                if rng.random() < .85:
                    t.put(i, i + o, "#9890c0")
                    t.lvl(i + 1, i + o, 1)
        elif k in (1, 5):        # Druse: kleiner Hohlraum mit Kristallspitzen
            cx, cy = rng.randint(5, 9), rng.randint(5, 9)
            for dx in range(3):
                for dy in range(2):
                    t.lvl(cx + dx, cy + dy, 0)
            t.put(cx + 1, cy, "#c8c0f0"); t.put(cx, cy + 1, "#8a80ae")
            t.lvl(cx - 1, cy, 3); t.lvl(cx + 3, cy + 1, 3)
        elif k in (2, 6):        # Bruch-Kante mit Absatz
            y = rng.randint(5, 10)
            for x in range(2, 8):
                t.lvl(x, y, 3); t.lvl(x, y + 1, 1)
            for x in range(8, 14):
                t.lvl(x, y + 1, 3); t.lvl(x, y + 2, 1)
        else:                    # Flechten-Tupfen
            for _ in range(rng.randint(3, 5)):
                t.put(rng.randint(2, 13), rng.randint(2, 13), "#6e7aa0")
    elif kind == "hardstone":
        mottle(t, .12, .1, 6, (1.4, 3), .05)
        if k in (0, 4):          # Kreuzbruch
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for i in range(-3, 4):
                t.lvl(cx + i, cy, 1); t.lvl(cx, cy + i, 1)
            t.lvl(cx + 1, cy - 1, 3)
        elif k in (1, 5):        # Granat-Korn
            x, y = rng.randint(4, 11), rng.randint(4, 11)
            t.put(x, y, "#8a3a5a"); t.put(x + 1, y, "#c45a7a"); t.put(x, y + 1, "#4a1a30")
        elif k in (2, 6):        # Bänderung (Stücke, nicht über die ganze Breite)
            for y in (rng.randint(3, 6), rng.randint(9, 12)):
                x0 = rng.randint(1, 5)
                for x in range(x0, x0 + rng.randint(6, 9)):
                    if rng.random() < .8:
                        t.lvl(x, y, 3)
        else:                    # Glimmer-Schuppen
            for _ in range(3):
                x, y = rng.randint(3, 12), rng.randint(3, 12)
                t.put(x, y, "#8a82b0"); t.put(x + 1, y, "#5e5682")
    elif kind == "obsidian":
        mottle(t, .1, .08, 5, (2.4, 4.4), .02)
        if k in (0, 4):          # Fließbänder
            ph, x0 = rng.uniform(0, 6), rng.randint(1, 4)
            for x in range(x0, x0 + rng.randint(7, 10)):
                t.lvl(x, 6 + round(math.sin(x / 3 + ph)), 3)
                t.lvl(x, 10 + round(math.sin(x / 3 + ph + 1)), 1)
        elif k in (1, 5):        # Schneeflocken-Obsidian: helle Flecken
            for _ in range(rng.randint(2, 3)):
                x, y = rng.randint(3, 11), rng.randint(3, 11)
                for dx, dy in ((0, 0), (1, 0), (0, 1)):
                    t.put(x + dx, y + dy, "#5a4a7a")
        elif k in (2, 6):        # Splitterkante hell
            x0, y0 = rng.randint(3, 7), rng.randint(9, 12)
            for i in range(6):
                t.lvl(x0 + i, y0 - i, 4 if i in (2, 3) else 3)
        else:                    # Regenbogen-Schimmer, dezent
            x, y = rng.randint(4, 10), rng.randint(4, 10)
            for i, c in enumerate(("#6a4aa0", "#4a5aa0", "#4a7a9a")):
                t.put(x + i, y + i, c)
    elif kind == "magma":
        mottle(t, .16, .1, 7, (1.4, 3), .06)
        if k in (0, 4):          # Gasblasen
            for _ in range(rng.randint(3, 5)):
                x, y = rng.randint(3, 12), rng.randint(3, 12)
                t.lvl(x, y, 0); t.lvl(x, y - 1, 3)
        elif k in (1, 5):        # Glutkorn im Inneren
            x, y = rng.randint(4, 11), rng.randint(4, 11)
            t.put(x, y, GLOW["magma"][1]); t.put(x + 1, y, GLOW["magma"][0]); t.put(x, y + 1, GLOW["magma"][0])
        elif k in (2, 6):        # Stricklava: kurze Bögen
            for r0 in (rng.randint(4, 6), rng.randint(9, 11)):
                x0 = rng.randint(2, 5)
                for x in range(x0, x0 + rng.randint(5, 8)):
                    t.lvl(x, r0 + (1 if (x // 2) % 2 else 0), 3)
        else:                    # Ascheflecken
            for _ in range(3):
                t.put(rng.randint(3, 12), rng.randint(3, 12), "#6a4a52")
    else:
        mottle(t, .14, .1, 7, (1.4, 3.2), .05)
        g = GLOW[kind]
        if k == 0:               # Ader aus Punkten
            for (x, y) in walk(t, 2, rng.randint(4, 11), 12, 1, 0, .5)[::2]:
                t.lvl(x, y, 3)
        elif k == 1:             # kleiner Glimmer
            t.put(rng.randint(4, 11), rng.randint(4, 11), g[1])
        elif k == 2:             # Hohlraum
            cx, cy = rng.randint(5, 9), rng.randint(5, 9)
            for dx in range(3):
                t.lvl(cx + dx, cy, 0); t.lvl(cx + dx, cy - 1, 3)
        else:                    # kurze gewellte Linse (nie über die ganze Breite, sonst Reihen-Muster)
            x0, y0 = rng.randint(2, 6), rng.randint(5, 10)
            for x in range(x0, x0 + rng.randint(5, 8)):
                y = y0 + round(math.sin(x / 2.5))
                t.lvl(x, y, 3); t.lvl(x, y + 1, 1)
    return t.img()


def pore(t, glow):
    """Glühende Pore: kleines dunkles Loch, Glut innen, ein heller Punkt."""
    rng = t.rng
    x, y = rng.randint(4, 10), rng.randint(4, 10)
    for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)):
        t.lvl(x + dx, y + dy, 0)
    t.put(x, y + 1, glow[0]); t.put(x + 1, y + 1, glow[1]); t.put(x + 1, y, glow[0])
    t.lvl(x - 1, y - 1, 3); t.lvl(x, y - 1, 3)


def hairline(t, glow):
    """Haarriss: kurz, nur dunkle Glut, mit Lücken (kaum sichtbar, bricht die Wiederholung)."""
    rng = t.rng
    dx, dy = rng.choice(((1, 0), (1, 1), (0, 1), (1, -1)))
    x, y = rng.randint(3, 8), rng.randint(4 if dy >= 0 else 8, 9 if dy >= 0 else 12)
    for i in range(rng.randint(4, 6)):
        if i != 2:
            t.put(x, y, glow[0])
        x += dx; y += dy
        if rng.random() < .3:
            y += rng.choice((-1, 1)) if dx else 0


def knot(t, glow):
    """Pochknoten: kleines Glut-Knötchen mit 2-3 kurzen Härchen in verschiedene Richtungen."""
    rng = t.rng
    x, y = rng.randint(5, 9), rng.randint(5, 9)
    t.put(x, y, glow[1]); t.put(x + 1, y, glow[0]); t.put(x, y + 1, glow[0])
    dirs = [(-1, -1), (2, -1), (-1, 2), (2, 1), (0, -2)]
    rng.shuffle(dirs)
    for ddx, ddy in dirs[:rng.randint(2, 3)]:
        sx = 1 if ddx > 0 else (-1 if ddx < 0 else 0); sy = 1 if ddy > 0 else (-1 if ddy < 0 else 0)
        for k in range(1, rng.randint(2, 4)):
            t.put(x + sx * k + (1 if ddx > 1 else 0), y + sy * k, glow[0])


def crack(t, glow, n=1):
    """Glühende Risse (nur innen), die sich verzweigen."""
    rng = t.rng
    for _ in range(n):
        x, y = rng.randint(2, 6), rng.randint(3, 12)
        pts = walk(t, x, y, rng.randint(7, 12), 1, 0, .5)
        for i, (px_, py_) in enumerate(pts):
            t.put(px_, py_, glow[1] if i % 4 else glow[2])
            t.put(px_, py_ + 1, glow[0])
        if len(pts) > 4 and rng.random() < .6:
            bx, by = pts[len(pts) // 2]
            for (px_, py_) in walk(t, bx, by, 4, 0, 1, .4):
                t.put(px_, py_, glow[0])


FABRIC = os.environ.get("FABRIC", "1") != "0"


def deep_fabric(t, kind, feat):
    """Runde 42: eigenes Gefüge je Kern-Gestein statt nur gleichmäßiger Sprenkel (Grund bleibt häufigste Stufe,
    nur innen, nie über die volle Breite: sonst Reihen-Muster im randlosen Fels)."""
    rng = t.rng
    if kind in ("deep_kern", "deep_urfeuer"):
        # Runde 43: gepresste Schichtfugen als gerade, leicht schräge Stücke mit Lücken (Sinus-Wellen sahen wie
        # Würmer aus), nur auf jeder zweiten Variante
        if feat % 2:
            y0, x0, L = rng.randint(4, 11), rng.randint(1, 5), rng.randint(5, 9)
            step = rng.choice((0, 0, 1, -1))
            for i in range(L):
                if rng.random() < .15:
                    continue
                y = y0 + (step if i >= L // 2 else 0)
                t.lvl(x0 + i, y, 1); t.lvl(x0 + i, y - 1, 3)
        if kind == "deep_urfeuer" and feat in (2, 6):   # Basalt-Zelle: kleine Fünfeck-Fuge
            cx, cy, r = rng.randint(5, 10), rng.randint(5, 10), rng.uniform(2.2, 3.2)
            for a in range(16):
                ang = a / 16 * math.tau
                t.lvl(cx + math.cos(ang) * r, cy + math.sin(ang) * r * .8, 1)
            t.lvl(cx - 1, cy - 1, 3)
    elif kind == "deep_stern":
        # körnig: kleine Kiesel-Klumpen in Gruppen
        cx, cy = rng.randint(4, 10), rng.randint(4, 10)
        for _ in range(rng.randint(2, 3)):
            pebble(t, cx + rng.randint(-3, 3), cy + rng.randint(-3, 3), 2, 2)
    elif kind == "deep_leere":
        # weiche Schwebe-Linse: dunkle Mulde mit heller Unterkante
        cx, cy, w = rng.randint(4, 9), rng.randint(4, 10), rng.randint(4, 6)
        for i in range(w):
            d = 1 if 0 < i < w - 1 else 0
            t.lvl(cx + i, cy, 1); t.lvl(cx + i, cy + d, 1); t.lvl(cx + i, cy + d + 1, 3)
    elif kind == "deep_herz":
        # Fasern: kurze schräge Stränge, nur jede zweite Variante (Runde 43: weniger Strich-Muster)
        if feat % 2:
            x, y = rng.randint(2, 8), rng.randint(3, 9)
            for i in range(rng.randint(3, 5)):
                t.lvl(x + i, y + i // 2, 3)
    elif kind == "deep_jenseits":
        # Muschelbruch-Bogen wie Glas
        cx, cy, r = rng.randint(5, 10), rng.randint(6, 10), rng.uniform(2.5, 3.8)
        for a in range(9):
            ang = -2.7 + a * .3
            t.lvl(cx + math.cos(ang) * r, cy + math.sin(ang) * r, 3)
            t.lvl(cx + math.cos(ang) * (r + 1), cy + math.sin(ang) * (r + 1), 1)


def deep(t, kind, feat, plain):
    rng = t.rng
    mottle(t, .14, .1, 7, (1.4, 3.2), .05)
    if plain:
        return
    if FABRIC:
        deep_fabric(t, kind, feat)
    g = GLOW[kind]
    if kind == "deep_kern":
        # Runde 43: weniger gleiche Glut-Haken, dafür verschiedene Arten (Riss, Pore, Haarriss, Glutkorn, nichts)
        if feat == 0:
            crack(t, g)
        elif feat == 3:
            pore(t, g)
        elif feat == 5:
            hairline(t, g)
        elif feat in (1, 6):
            t.put(rng.randint(3, 12), rng.randint(3, 12), g[2])
    elif kind == "deep_stern":
        for (x, y) in walk(t, 1, rng.randint(3, 12), 14, 1, 0, .6)[::3]:
            t.put(x, y, "#3c3a80")
        for _ in range(feat % 3):
            x, y = rng.randint(3, 12), rng.randint(3, 12)
            t.put(x, y, g[1])
        if feat % 3 == 0:
            x, y = rng.randint(4, 11), rng.randint(4, 11)
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                t.put(x + dx, y + dy, g[2] if (dx, dy) == (0, 0) else g[1])
    elif kind == "deep_leere":
        for _ in range(3):
            t.put(rng.randint(2, 13), rng.randint(2, 13), rng.choice((g[1], g[2], "#6a5ab8")))
        if feat >= 4:
            cx, cy = rng.randint(5, 10), rng.randint(5, 10)
            for k in range(12):
                a, r = k * .7, k * .32
                t.lvl(cx + math.cos(a) * r, cy + math.sin(a) * r, 3)
    elif kind == "deep_urfeuer":
        if feat in (1, 5):       # Glutzunge, mal lang, mal kurz
            x = rng.randint(3, 12)
            y = 13
            for k in range(rng.randint(3, 8) if feat == 1 else rng.randint(2, 4)):
                t.put(x, y, g[1] if k < 2 else g[0])
                y -= 1
                x += rng.choice((-1, 0, 0, 1))
            t.put(x, y, g[2] if feat == 1 else g[1])
        elif feat == 3:
            pore(t, g)
        elif feat == 7:
            hairline(t, g)
    elif kind == "deep_herz":
        # Runde 43 (Person: "Würmer" zu viel und zu oft): statt zwei gleicher Wellen-Linien auf jeder zweiten
        # Variante je Variante eine andere Form: Ader mit Ast (dunkel, nur Kern hell), Pochknoten, Haarader, Korn
        if feat == 0:
            dx, dy = rng.choice(((1, 0), (0, 1), (1, 0)))
            pts = walk(t, rng.randint(2, 5) if dx else rng.randint(4, 11), rng.randint(4, 11) if dx else 2,
                       rng.randint(7, 11), dx, dy, .35)
            for i, (x, y) in enumerate(pts):
                t.put(x, y, g[1] if len(pts) // 3 <= i <= len(pts) // 2 else g[0])
            if len(pts) > 5:
                bx, by = pts[len(pts) // 2]
                for (x, y) in walk(t, bx, by, rng.randint(2, 4), dy, dx, .5)[1:]:
                    t.put(x, y, g[0])
        elif feat == 4:
            knot(t, g)
        elif feat == 6:
            hairline(t, g)
        elif feat == 3:
            t.put(rng.randint(3, 12), rng.randint(3, 12), g[2])
    elif kind == "deep_jenseits":
        o = rng.randint(-3, 3)
        for i in range(3, 13):
            t.lvl(i, i + o, 3)
            if i % 3 == 0:
                t.put(i + 1, i + o, g[0])
        t.put(rng.randint(3, 12), rng.randint(3, 12), g[2])
        rb = ["#ff6a8a", "#ffd04d", "#5cf07a", "#3ff0dc", "#4f7dff", "#bd6bff"]
        t.put(rng.randint(3, 12), rng.randint(3, 12), rb[feat % 6])


def hash_s(s):
    return sum((i + 1) * ord(c) for i, c in enumerate(s)) % 9973


# ------------------------------------------------------------------ Erze
def ore(name, dens, host, v, drop=0):
    t = Tile(ROCKS[host], 0)
    base = rock(host, v + 40, plain=True)
    arr = np.array(base)
    t2 = Tile(ROCKS[host], 777 + hash_s(name + dens + host) * 31 + v * 7)
    rng = t2.rng
    (hi, md, lo, dk), form = ORES[name]
    d = DENS.index(dens)
    # Ader-Richtung: Brocken liegen grob auf einer Linie, nicht auf einem Haufen
    ang = rng.uniform(0, math.pi)
    cx, cy = rng.uniform(6.5, 9.5), rng.uniform(6.5, 9.5)
    count = (3, 5, 7)[d] + rng.randint(0, 1) - drop
    spots = []
    for k in range(count):
        s = (k - (count - 1) / 2) * (3.0 if d < 2 else 2.3)
        x = cx + math.cos(ang) * s + rng.uniform(-1.6, 1.6)
        y = cy + math.sin(ang) * s + rng.uniform(-1.6, 1.6)
        size = rng.choice(((1, 2, 2), (2, 2, 3, 3), (2, 3, 3, 4))[d])
        spots.append((max(2.5, min(12.5, x)), max(2.5, min(12.5, y)), size))
    out = {}

    def P(x, y, c):
        x, y = int(round(x)), int(round(y))
        if 2 <= x < N - 2 and 2 <= y < N - 2:
            out[(x, y)] = hx(c)

    if d == 2 and form not in ("spark", "sun"):   # reiche Ader: feine Linie, die die Brocken verbindet
        for k in range(len(spots) - 1):
            (x0, y0, _), (x1, y1, _) = spots[k], spots[k + 1]
            n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
            for i in range(n + 1):
                P(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, lo)
    for (x, y, s) in spots:
        shape(P, form, x, y, s, (hi, md, lo, dk), rng)
    if d == 2:
        for _ in range(2):
            x, y, _ = rng.choice(spots)
            P(x + rng.choice((-1, 0)), y - 1, hi)
    # leichter Schimmer im Gestein rund um das Erz, damit die Ader auch von weitem auffällt.
    # Danach muss die Grundfarbe des Gesteins innen die häufigste bleiben (randloser Fels nimmt sie für den Rand),
    # sonst ohne Schimmer.
    plain_arr = arr.copy()
    halo(arr, out, md)
    if not base_wins(arr, out, host):
        arr = plain_arr
        if not base_wins(arr, out, host) and count > 2:
            return ore(name, dens, host, v, drop + 1)   # zu dicht: ein Brocken weniger
    for (x, y), c in out.items():
        arr[y, x, :3] = c
    return Image.fromarray(arr, "RGBA")


def base_wins(arr, out, host):
    a = arr.copy()
    for (x, y), c in out.items():
        a[y, x, :3] = c
    inner = a[2:14, 2:14, :3].reshape(-1, 3)
    vals, cnt = np.unique(inner, axis=0, return_counts=True)
    return tuple(vals[cnt.argmax()]) == hx(ROCKS[host][2])


def halo(arr, out, md):
    tint = np.array(hx(md), np.float32)
    for (x, y) in list(out):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if q not in out and 1 <= q[0] < N - 1 and 1 <= q[1] < N - 1:
                    k = (.2, .28, .34)[(q[0] + q[1]) % 3]
                    arr[q[1], q[0], :3] = (plain(arr, q) * (1 - k) + tint * k).astype(np.uint8)


def plain(arr, q):
    return arr[q[1], q[0], :3].astype(np.float32)


def blob(P, x, y, rx, ry, c, glint=None):
    """Gerundeter Brocken: Licht oben links, Schatten unten rechts, dunkle Kante unten/rechts (sitzt im Fels)."""
    hi, md, lo, dk = c
    pts = set()
    for j in range(-3, 4):
        for i in range(-3, 4):
            if (i / max(rx, .5)) ** 2 + (j / max(ry, .5)) ** 2 <= 1.05:
                pts.add((i, j))
    for (i, j) in pts:
        k = (i / max(rx, .5) + j / max(ry, .5)) / 2
        P(x + i, y + j, hi if k < -.35 else lo if k > .3 else md)
    for (i, j) in pts:
        for (a, b) in ((i + 1, j), (i, j + 1)):
            if (a, b) not in pts:
                P(x + a, y + b, dk)
    if glint:
        P(x - round(rx * .5), y - round(ry * .5), glint)


def shape(P, form, x, y, s, c, rng):
    hi, md, lo, dk = c
    x, y = int(round(x)), int(round(y))
    if form in ("lump", "amber", "pebble"):
        if s == 1:
            P(x, y, md); P(x + 1, y, lo); P(x, y + 1, lo); P(x + 1, y + 1, dk)
            return
        rx, ry = s * .55 + rng.uniform(0, .3), s * .45 + rng.uniform(0, .3)
        blob(P, x, y, rx, ry, c, "#ffffff" if (c[1] == "#ffd04d" or form == "pebble") and s >= 3 else None)
        if form == "amber" and s >= 3:
            P(x, y, lo)                                   # dunkler Einschluss im Bernstein
        if c[1] == "#ff8a4c" and rng.random() < .6:      # Kupfer: Grünspan
            P(x + 1, y - 1, "#5ad0a0")
        if c[1] == "#c7aa9a" and rng.random() < .6:      # Eisen: Rost
            P(x - 1, y + 1, "#b0502a")
        if c[1] == "#3a3448" and s >= 3:                 # Kohle: matter Glanz
            P(x - 1, y - 1, "#a8a4bc")
    elif form == "prism":
        h = s + 2
        tilt = rng.choice((-1, 0, 0, 1))
        for k in range(h):
            xx = x + (tilt * k) // 3
            P(xx, y - k, hi if k >= h - 1 else md)
            P(xx + 1, y - k, lo if k < h - 1 else hi)
            P(xx + 2, y - k, dk)
        P(x, y + 1, dk); P(x + 1, y + 1, dk)
        P(x + (tilt * h) // 3, y - h, hi)
        if s >= 3:   # Nachbar-Spitze
            for k in range(h - 2):
                P(x - 1, y - k + 1, md if k < h - 3 else hi)
            P(x - 2, y + 1, dk); P(x - 1, y + 2, dk)
    elif form == "gem":
        if s == 1:
            P(x, y, md); P(x, y - 1, hi); P(x + 1, y, lo); P(x + 1, y + 1, dk)
            return
        r = s * .6
        blob(P, x, y, r + .2, r, c)
        P(x, y - round(r) + 1, hi); P(x - 1, y, hi)
        P(x, y, "#ffffff" if s >= 3 else hi)
    elif form == "void":
        blob(P, x, y, s * .55 + .3, s * .55 + .3, c)
        P(x, y, dk); P(x + 1, y, dk) if s >= 3 else None
        P(x - 1, y - 1, hi)
    elif form == "spark":
        P(x, y, "#ffffff" if s >= 3 else hi)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            P(x + dx, y + dy, md)
        if s >= 3:
            for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
                P(x + dx, y + dy, lo)
        if s == 4:
            for dx, dy in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
                P(x + dx, y + dy, lo)
    elif form == "sun":
        blob(P, x, y, s * .5 + .3, s * .5 + .3, c)
        P(x, y, "#ffffff")
        if s >= 3:
            for dx, dy in ((-2, -2), (2, -2), (-2, 2)):
                P(x + dx, y + dy, hi)


# ------------------------------------------------------------------ Sheets
def frames_of(img, fw, fh):
    cols = img.width // fw
    rows = img.height // fh
    return [img.crop(((i % cols) * fw, (i // cols) * fh, (i % cols) * fw + fw, (i // cols) * fh + fh)) for i in range(cols * rows)]


def rebuild(sheet, replace):
    """Sheet neu packen: Animationen aus `replace` (Name -> Bilder, fps 0) ersetzen, ungenutzte Bilder fallen weg."""
    img, fw, fh, anims = sheet
    old = frames_of(img, fw, fh)
    frames, out = [], {}
    for name, a in anims.items():
        if name in replace:
            continue
        idx = []
        for fi in a["frames"]:
            frames.append(old[fi]); idx.append(len(frames) - 1)
        out[name] = {"frames": idx, "fps": a["fps"]}
    for name, imgs in replace.items():
        out[name] = {"frames": list(range(len(frames), len(frames) + len(imgs))), "fps": 0}
        frames += imgs
    # gleiche Bilder nur einmal speichern
    uniq, remap, seen = [], {}, {}
    for i, f in enumerate(frames):
        key = f.tobytes()
        if key not in seen:
            seen[key] = len(uniq); uniq.append(f)
        remap[i] = seen[key]
    for a in out.values():
        a["frames"] = [remap[i] for i in a["frames"]]
    strip = Image.new("RGBA", (fw * len(uniq), fh), (0, 0, 0, 0))
    for i, f in enumerate(uniq):
        strip.paste(f, (i * fw, 0))
    return (strip, fw, fh, out)


def grid(frames, anims, cols=64):
    rows = (len(frames) + cols - 1) // cols
    img = Image.new("RGBA", (N * cols, N * rows), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        img.paste(f, ((i % cols) * N, (i // cols) * N))
    return (img, N, N, anims)


def add_fels(sheets):
    rep = {}
    for k in BASE_ROCKS:
        rep[k] = [rock(k, v) for v in range(16 + EXTRA_N[k])]
    for k in DEEP_ROCKS:
        rep[k] = [rock(k, v) for v in range(8 + EXTRA_N[k])]
    for o in VEIN:
        for d in DENS:
            rep[o + d] = [ore(o, d, HOME[o], v) for v in range(4)]
    sheets["block"] = rebuild(sheets["block"], rep)
    zrep = {o + d: [ore(o, d, HOME[o], v) for v in range(4)] for o in ZONE for d in DENS}
    sheets["zone_ore"] = rebuild(sheets["zone_ore"], zrep)
    frames, anims = [], {}
    for o in VEIN + ZONE:
        for d in DENS:
            for host in BASE_ROCKS + DEEP_ROCKS:
                anims[f"{o}{d}@{host}"] = {"frames": list(range(len(frames), len(frames) + 3)), "fps": 0}
                fr = [ore(o, d, host, v) for v in range(3)]
                for im in fr:   # randloser Fels nimmt die häufigste Innenfarbe für den Rand: muss das Gestein sein
                    inner = np.array(im)[2:14, 2:14, :3].reshape(-1, 3)
                    vals, cnt = np.unique(inner, axis=0, return_counts=True)
                    assert tuple(vals[cnt.argmax()]) == hx(ROCKS[host][2]), (o, d, host)
                frames += fr
    sheets["ore_rock"] = grid(frames, anims)
