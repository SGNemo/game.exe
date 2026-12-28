"""Runde 42 (Wunsch der Person: nichts soll billig, glatt oder nach KI aussehen; Detail nie verlieren):
Sprites, die als große glatte Flächen auffielen, bekommen Volumen und Struktur im normalen Pixel-Raster.

- sky_cloud: Wolken aus mehreren Bäuschen statt einem flachen Streifen. Jeder Bausch ist von oben links
  beleuchtet (4 Töne), vordere Bäusche setzen sich mit einer dunkleren Kante vom hinteren ab, die Unterseite
  ist flach und dunkler. Gleiche Bildgröße (64x24), gleiche Namen, ähnlicher Umriss wie vorher.
"""
import math

from PIL import Image

from make_sprites import strip

CLEAR = (0, 0, 0, 0)


def hexc(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


# Farbleitern dunkel -> hell (Tag: rosa-lila, Nacht: tiefes Blau-Lila wie bisher)
CLOUD_DAY = ["#7a5e9c", "#9a7ab8", "#bc96cc", "#d8b0e0", "#ecc8e8", "#ffe0f0"]
CLOUD_NIGHT = ["#221a3e", "#2a2048", "#342a5a", "#3e3168", "#52447e", "#6a5a9a"]

# Bäusche je Variante: (Mitte x, Mitte y, Radius); spätere liegen vorn
CLOUD_PUFFS = [
    # 1: lang und flach, kleine Buckel
    [(14, 17, 4.2), (22, 15, 5.5), (31, 13, 6.5), (41, 14, 5.8), (50, 16, 4.6), (27, 18, 4.5), (37, 18, 5), (46, 18, 4)],
    # 2: breiter Haufen mit hohem Mittelbausch
    [(12, 17, 4.5), (20, 14, 6), (30, 10, 7.8), (40, 12, 6.8), (49, 15, 5.2), (55, 18, 3.5), (24, 18, 5.2), (35, 17, 6), (45, 18, 4.8)],
    # 3: kleine Wolke
    [(20, 16, 4.5), (28, 13, 6), (37, 14, 5.2), (44, 17, 3.8), (25, 18, 4.2), (34, 18, 4.6)],
]
CLOUD_BASE = 20  # flache Unterkante


def cloud42(v, day):
    W, H = 64, 24
    ramp = [hexc(c) for c in (CLOUD_DAY if day else CLOUD_NIGHT)]
    puffs = CLOUD_PUFFS[v]
    owner = [[-1] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if y > CLOUD_BASE:
                continue
            for k, (cx, cy, r) in enumerate(puffs):
                dx, dy = (x + .5 - cx) / (r * 1.25), (y + .5 - cy) / r  # Bäusche etwas breiter als hoch
                if dx * dx + dy * dy <= 1:
                    owner[y][x] = k
    img = Image.new("RGBA", (W, H), CLEAR)
    px = img.load()
    for y in range(H):
        for x in range(W):
            k = owner[y][x]
            if k < 0:
                continue
            cx, cy, r = puffs[k]
            nx, ny = (x + .5 - cx) / (r * 1.25), (y + .5 - cy) / r
            # Licht von oben links + etwas Wölbung (Mitte heller als Rand)
            lit = -0.45 * nx - 0.9 * ny + 0.35 * (1 - math.sqrt(min(1, nx * nx + ny * ny)))
            t = 2.2 + lit * 2.6
            # Unterseite: flach und dunkel, zur Kante hin noch dunkler
            if y >= CLOUD_BASE - 2:
                t = min(t, 1.6 - (y - (CLOUD_BASE - 2)) * 0.6)
            # Bausch-Grenzen weich: der hintere Bausch wird über dem vorderen dunkler (Schatten),
            # die Oberkante des vorderen hell (Licht) - keine dunklen Risse quer durch die Wolke
            below = owner[y + 1][x] if y + 1 < H else -1
            above = owner[y - 1][x] if y > 0 else -1
            if below > k:
                t -= 1.1
            if 0 <= above < k:
                t += 0.8
            # Rand oben hell (Sonnenkante), Rand unten dunkel
            if above < 0 and ny < 0:
                t += 0.9
            if below < 0:
                t = min(t, 0.4)
            px[x, y] = ramp[max(0, min(len(ramp) - 1, int(t)))]
    return img


def replace_frames(sheets, name, parts):
    """Ersetzt die Bilder einzelner Animationen eines Sheets (erstes Bild der Animation) durch neue gleich große."""
    img, fw, fh, anims = sheets[name]
    cols = max(1, img.width // fw)
    for anim, part in parts.items():
        a = anims[anim]
        f = (a["frames"] if isinstance(a, dict) else a[0])[0]
        x, y = (f % cols) * fw, (f // cols) * fh
        img.paste(Image.new("RGBA", (fw, fh), CLEAR), (x, y))
        img.paste(part, (x, y), part)


def add_detail42(sheets):
    frames, anims = [], {}
    for day in (False, True):
        for v in range(3):
            anims[f"{'day' if day else 'night'}_{v + 1}"] = {"frames": [len(frames)], "fps": 1}
            frames.append(cloud42(v, day))
    sheets["sky_cloud"] = (strip(frames), 64, 24, anims)
    import sprites_spielstube as S
    replace_frames(sheets, "stube", {"sofa": S.place(sofa42()), "armchair": S.place(armchair42()),
                                     "piano": S.place(piano42()), "neon": S.place(neon42())})
    # Runde 42b: Burg/Sternwarte (Oberwelt spät) und Vitrine
    img, fw, fh, anims = sheets["surface_late"]
    sheets["surface_late"] = (strip([castle42(f) for f in range(4)] + [observatory42(f) for f in range(4)]), fw, fh, anims)
    img, fw, fh, anims = sheets["vitrine"]
    sheets["vitrine"] = (strip([vitrine42(f) for f in range(6)] + [vitrine42(0, empty=True)]), fw, fh, anims)
    img, fw, fh, anims = sheets["slot_machine"]
    sheets["slot_machine"] = (strip(slot42()), fw, fh, anims)
    replace_frames(sheets, "zoo_props", {"hay": hay42(), "trough": trough42(), "pond": pond42()})


# ---------------------------------------------------------------- Spielstube: Möbel mit Polster-Volumen
def _stube_helpers():
    from sprites_round9 import C
    from sprites_round1 import blank, outline

    def px(img, x, y, c, a=255):
        if 0 <= x < img.width and 0 <= y < img.height:
            img.putpixel((x, y), C(c, a) if isinstance(c, str) else c)

    def pill(img, x, y, w, h, ramp, round_=1, light=0.0):
        """Polster-Kissen: Ecken abgerundet, oben/links Licht, unten/rechts Schatten (Farbleiter dunkel -> hell)."""
        n = len(ramp)
        for yy in range(h):
            for xx in range(w):
                cut = round_ and ((xx in (0, w - 1)) and (yy in (0, h - 1)))
                if cut:
                    continue
                v = yy / max(1, h - 1)
                u = xx / max(1, w - 1)
                t = (n - 1) * (0.95 - 0.75 * v - 0.2 * u) + light
                if yy == 0:
                    t = n - 1
                elif yy == h - 1:
                    t = 0
                elif xx == 0:
                    t += 0.6
                elif xx == w - 1:
                    t -= 0.8
                px(img, x + xx, y + yy, ramp[max(0, min(n - 1, round(t)))])

    return px, pill, blank, outline


def sofa42():
    px, pill, blank, outline = _stube_helpers()
    V = ["violet_dk", "violet_lo", "violet", "violet_hi"]
    w, h = 40, 20
    img = blank(w, h)
    # drei Rücken-Kissen mit Knopf-Steppung
    for x0, cw in ((4, 11), (15, 10), (25, 11)):
        pill(img, x0, 2, cw, 10, V)
        for (bx, by) in ((x0 + cw // 2, 5), (x0 + 2, 8), (x0 + cw - 3, 8)):
            px(img, bx, by, "violet_dk")
            px(img, bx, by - 1, "violet_hi")
    # Armlehnen als Rollen (Schnecke vorn)
    for x0 in (0, w - 7):
        pill(img, x0, 5, 7, 11, V, light=0.3)
        for (dx, dy) in ((2, 7), (3, 7), (4, 8), (4, 9), (3, 10), (2, 9), (3, 9)):
            px(img, x0 + dx, dy, "violet_lo")
        px(img, x0 + 3, 8, "violet_hi")
    # Sitzkissen (oben hell, Vorderkante dunkler) mit Biese
    for x0, cw in ((7, 13), (20, 13)):
        pill(img, x0, 11, cw, 5, V, light=0.4)
        for xx in range(x0 + 1, x0 + cw - 1):
            px(img, xx, 13, "violet_lo")
    # Sockel: dunkle Zarge mit heller Biese, Holzfüße gedrechselt
    for xx in range(1, w - 1):
        px(img, xx, 16, "violet_lo")
        px(img, xx, 17, "violet_dk")
    for xx in range(2, w - 2, 3):
        px(img, xx, 16, "violet")
    for x0 in (3, w - 5):
        px(img, x0, 18, "choco_hi"); px(img, x0 + 1, 18, "choco")
        px(img, x0, 19, "choco"); px(img, x0 + 1, 19, "choco_lo")
    # goldenes Zierkissen mit Quasten
    pill(img, 8, 6, 7, 6, ["gold_dk", "gold_lo", "gold", "gold_hi"])
    px(img, 11, 8, "gold_lo"); px(img, 10, 9, "gold_lo"); px(img, 12, 9, "gold_lo")
    for (qx, qy) in ((8, 6), (14, 6), (8, 11), (14, 11)):
        px(img, qx, qy, "pink")
    return outline(img)


def armchair42():
    px, pill, blank, outline = _stube_helpers()
    T = ["teal_dk", "teal_lo", "teal", "teal_hi"]
    w, h = 22, 22
    img = blank(w, h)
    # hohe Lehne mit Knopf-Steppung in Rauten
    pill(img, 3, 1, w - 6, 12, T)
    for (bx, by) in ((6, 5), (10, 5), (14, 5), (8, 8), (12, 8)):
        px(img, bx, by, "teal_dk")
        px(img, bx - 1, by - 1, "teal_hi")
    # Häkeldecke über der Lehne (Spitzen-Rand)
    for x in range(5, w - 5):
        px(img, x, 2, "pale_hi" if x % 3 else "pink_hi")
        px(img, x, 3, "pale" if x % 2 else "pale_hi")
    for x in range(6, w - 5, 2):
        px(img, x, 4, "pale_lo")
    # Armlehnen-Rollen
    for x0 in (0, w - 5):
        pill(img, x0, 7, 5, 10, T, light=0.3)
        px(img, x0 + 2, 9, "teal_lo"); px(img, x0 + 2, 10, "teal_hi")
    # Sitzkissen
    pill(img, 5, 12, w - 10, 5, T, light=0.4)
    for xx in range(6, w - 6):
        px(img, xx, 14, "teal_lo" if xx % 2 else "teal")
    # Zarge + Füße
    for xx in range(1, w - 1):
        px(img, xx, 17, "teal_lo"); px(img, xx, 18, "teal_dk")
    for xx in range(2, w - 2, 3):
        px(img, xx, 17, "teal")
    for x0 in (2, w - 4):
        for yy in (19, 20, 21):
            px(img, x0, yy, "choco_hi" if yy == 19 else "choco")
            px(img, x0 + 1, yy, "choco_lo")
    return outline(img)


def piano42():
    import random as _r
    px, pill, blank, outline = _stube_helpers()
    rng = _r.Random(4242)
    w, h = 36, 30
    img = blank(w, h)

    def wood(x, y, ww, hh, base="choco", lo="choco_lo", hi="choco_hi"):
        for yy in range(y, y + hh):
            for xx in range(x, x + ww):
                px(img, xx, yy, base)
        # Maserung: kurze dunkle Striche entlang der Bretter
        for _ in range(max(1, ww * hh // 45)):
            yy = rng.randrange(y + 1, y + hh)
            xx = rng.randrange(x, x + ww)
            for k in range(rng.randrange(4, 9)):
                if xx + k < x + ww:
                    px(img, xx + k, yy, lo)
        for xx in range(x, x + ww):
            px(img, xx, y, hi)

    # Deckel mit Kante und Schatten darunter
    wood(0, 0, w, 3)
    for xx in range(0, w):
        px(img, xx, 2, "choco_lo")
    # Gehäuse oben
    wood(1, 3, w - 2, 16)
    for yy in range(3, 19):
        px(img, 1, yy, "choco_hi"); px(img, w - 2, yy, "choco_lo")
    # drei vertiefte Füllungen (oben/links Schatten, unten/rechts Licht)
    for cx in (6, w // 2, w - 7):
        x0, y0, pw, ph = cx - 3, 8, 7, 8
        for yy in range(y0, y0 + ph):
            for xx in range(x0, x0 + pw):
                px(img, xx, yy, "choco_lo")
        for xx in range(x0, x0 + pw):
            px(img, xx, y0, "outline"); px(img, xx, y0 + ph - 1, "choco_hi")
        for yy in range(y0, y0 + ph):
            px(img, x0, yy, "outline"); px(img, x0 + pw - 1, yy, "choco_hi")
        px(img, cx, y0 + ph // 2, "gold")  # kleine Rosette
    # Kerzenhalter in Messing an den Seiten
    for x0 in (3, w - 4):
        px(img, x0, 5, "gold_hi"); px(img, x0, 6, "gold_lo")
        px(img, x0, 4, "pale_hi")
    # Notenblatt mit Notenlinien und Noten
    for yy in range(3, 8):
        for xx in range(w // 2 - 5, w // 2 + 5):
            px(img, xx, yy, "pale_hi" if yy > 3 else "pale")
    for xx in range(w // 2 - 4, w // 2 + 4):
        px(img, xx, 5, "pale_lo")
    for (nx, ny) in ((-3, 4), (-1, 6), (1, 4), (3, 5)):
        px(img, w // 2 + nx, ny, "outline")
    # Tastenklappe + Tasten (weiße mit Fugen, schwarze in 2er/3er-Gruppen)
    for xx in range(1, w - 1):
        px(img, xx, 19, "choco_lo")
    for xx in range(1, w - 1):
        px(img, xx, 20, "white"); px(img, xx, 21, "white"); px(img, xx, 22, "pale")
    for xx in range(2, w - 1, 2):
        px(img, xx, 21, "pale_lo"); px(img, xx, 22, "pale_lo")
    for i, xx in enumerate(range(3, w - 2, 2)):
        if i % 7 in (2, 6):
            continue
        px(img, xx, 20, "outline"); px(img, xx, 21, "obs_lo")
    for xx in range(1, w - 1):
        px(img, xx, 23, "choco_lo")
    # Kniebrett mit Füllung, Pedale, Füße
    wood(1, 24, w - 2, 4)
    for xx in range(4, w - 4):
        px(img, xx, 25, "choco_lo")
    for xx in (w // 2 - 3, w // 2, w // 2 + 3):
        px(img, xx, 27, "gold_hi"); px(img, xx + 1, 27, "gold_lo")
    for x0 in (1, w - 4):
        for yy in (28, 29):
            px(img, x0, yy, "choco_hi" if yy == 28 else "choco")
            px(img, x0 + 1, yy, "choco"); px(img, x0 + 2, yy, "choco_lo")
    return outline(img)


def neon42():
    """Leuchtschild: Röhren mit hellem Kern auf dunkler Tafel mit Metallrand und Schrauben."""
    px, pill, blank, outline = _stube_helpers()
    w, h = 44, 14
    img = blank(w, h)
    for yy in range(h):
        for xx in range(w):
            px(img, xx, yy, "obs_lo" if yy % 4 == 1 else "outline")  # dunkle Tafel mit feinen Rillen
    for xx in range(w):
        px(img, xx, 0, "metal"); px(img, xx, h - 1, "metal_lo")
    for yy in range(h):
        px(img, 0, yy, "metal"); px(img, w - 1, yy, "metal_lo")
    for (sx, sy) in ((2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)):
        px(img, sx, sy, "metal_hi")
    heart = [".#.#.", "#####", "#####", ".###.", "..#.."]
    club = ["..#..", ".###.", "#####", "#.#.#", "..#.."]
    diamond = ["..#..", ".###.", "#####", ".###.", "..#.."]
    spade = ["..#..", ".###.", "#####", "#####", "..#.."]
    for k, (shape, col) in enumerate(((heart, "pink"), (club, "moss"), (diamond, "gold"), (spade, "teal"))):
        ox, oy = 5 + k * 9 + (1 if k > 1 else 0), 4
        cells = {(x, y) for y, row in enumerate(shape) for x, ch in enumerate(row) if ch == "#"}
        for (x, y) in cells:
            inner = all((x + dx, y + dy) in cells for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            px(img, ox + x, oy + y, col + "_hi" if inner else col)
        # schwacher Schein der Röhre auf der Tafel
        for (x, y) in cells:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in cells and 0 <= oy + y + dy < h - 1:
                    px(img, ox + x + dx, oy + y + dy, col + "_lo" if col != "moss" else "moss_dk")
    return img


# ---------------------------------------------------------------- Tiergarten im Dorf: Heu, Krippe, Teich
def hay42():
    px, pill, blank, outline = _stube_helpers()
    img = blank(32, 24)
    x0, y0, w, h = 6, 12, 20, 11
    G = [hexc("#7a5a22"), hexc("#a8802a"), hexc("#c8a040"), hexc("#e8c868")]  # Stroh wie vorher
    pill(img, x0, y0, w, h, G, light=0.2)
    # Halme: kurze waagerechte Striche in hell und dunkel, versetzt je Reihe (gepresstes Stroh)
    for yy in range(y0 + 1, y0 + h - 1):
        for xx in range(x0 + 1, x0 + w - 1):
            k = (xx * 7 + yy * 13) % 11
            if k == 0:
                px(img, xx, yy, G[3]); px(img, xx + 1, yy, G[3])
            elif k == 5:
                px(img, xx, yy, G[1]); px(img, xx + 1, yy, G[1])
    # zwei Schnüre
    for bx in (x0 + 5, x0 + w - 6):
        for yy in range(y0, y0 + h):
            px(img, bx, yy, "choco_lo" if yy % 3 else "choco")
    # lose Halme oben und an den Seiten
    for (sx, sy) in ((x0 + 2, y0 - 1), (x0 + 3, y0 - 2), (x0 + 9, y0 - 1), (x0 + 13, y0 - 2), (x0 + 14, y0 - 1), (x0 + 18, y0 - 1)):
        px(img, sx, sy, G[3])
    px(img, x0 - 1, y0 + 6, G[2]); px(img, x0 + w, y0 + 4, G[1])
    return outline(img)


def trough42():
    px, pill, blank, outline = _stube_helpers()
    img = blank(32, 24)
    x0, y0, w, h = 6, 16, 20, 7
    # Futter oben drauf: Heu-Bett, Möhren, Äpfel, Salat
    for xx in range(x0 + 1, x0 + w - 1):
        px(img, xx, y0 - 1, "gold" if xx % 3 else "gold_lo")
    for (fx, col, hi) in ((x0 + 3, "pink_lo", "pink"), (x0 + 8, "moss", "moss_hi"), (x0 + 12, "pink_lo", "pink"), (x0 + 16, "moss", "moss_hi")):
        px(img, fx, y0 - 2, hi); px(img, fx + 1, y0 - 2, col); px(img, fx, y0 - 1, col); px(img, fx + 1, y0 - 1, col)
    for fx in (x0 + 5, x0 + 14):  # Möhren schräg mit grünem Kraut
        px(img, fx, y0 - 1, "roof_hi"); px(img, fx + 1, y0 - 2, "roof_hi"); px(img, fx + 2, y0 - 3, "moss_hi")
    # Holz-Trog aus Brettern mit Eisenbändern
    for yy in range(h):
        for xx in range(w):
            c = "toast" if yy in (1, 2) else "toast_lo" if yy in (4, 5) else "toast"
            if yy == 0:
                c = "toast_hi"
            if yy == 3:
                c = "choco_lo"  # Fuge zwischen den Brettern
            if yy == h - 1:
                c = "choco"
            px(img, x0 + xx, y0 + yy, c)
    for xx in range(x0, x0 + w, 5):
        px(img, xx + 2, y0 + 1, "toast_lo")  # Maserung
    for bx in (x0 + 2, x0 + w - 3):
        for yy in range(y0, y0 + h - 1):
            px(img, bx, yy, "metal_lo")
        px(img, bx, y0 + 1, "metal")
    # Füße
    for bx in (x0 + 1, x0 + w - 2):
        px(img, bx, y0 + h, "choco")
    return outline(img)


def pond42():
    px, pill, blank, outline = _stube_helpers()
    img = blank(32, 24)
    cx, cy, rx, ry = 16, 19, 14, 4.2
    import math as _m
    for yy in range(12, 24):
        for xx in range(32):
            d = ((xx + .5 - cx) / rx) ** 2 + ((yy + .5 - cy) / ry) ** 2
            if d > 1:
                continue
            if d > 0.62:  # Steinrand, einzelne Steine
                k = int((_m.atan2(yy + .5 - cy, (xx + .5 - cx) * ry / rx) + _m.pi) / (2 * _m.pi) * 14)
                c = (hexc("#7a6a58"), hexc("#5a4a3c"), hexc("#8a7a66"))[k % 3]
                if d > 0.9:
                    c = hexc("#4a3a2e") if yy > cy else c
                px(img, xx, yy, c)
            else:  # Wasser: am Rand dunkler, in der Mitte heller
                c = hexc("#2e6496") if d > 0.4 or yy < cy - 2 else hexc("#3a7ab0")
                px(img, xx, yy, c)
    # Licht auf dem Wasser, kleine Welle
    for xx in (11, 12, 13, 19, 20):
        px(img, xx, cy - 1 if xx < 15 else cy + 1, hexc("#9ad8ff"))
    # Seerosenblatt mit Blüte, Schilf am Rand
    for (lx, ly) in ((21, 18), (22, 18), (23, 18), (22, 19), (21, 19)):
        px(img, lx, ly, "moss")
    px(img, 23, 19, "moss_lo"); px(img, 22, 17, "pink_hi"); px(img, 21, 17, "pink")
    for (rx_, ry_, c) in ((4, 14, "moss_hi"), (4, 15, "moss"), (5, 13, "moss_hi"), (5, 14, "moss"), (5, 15, "moss_lo"), (3, 15, "moss_lo")):
        px(img, rx_, ry_, c)
    px(img, 5, 12, "choco")  # Rohrkolben
    return outline(img)


# ---------------------------------------------------------------- Glücksautomat am Brett: Gehäuse mit Volumen
def slot42():
    """Wie make_slot_machine (gleiche Fenster, Schacht, Hebel, Bilder), aber gewölbtes Gehäuse mit Zierleisten."""
    from make_sprites import rgba
    from sprites_round1 import blank, put, disc
    from make_sprites import rect
    W, H = 64, 48
    K = rgba("outline")

    def base(bulbs, win=False):
        img = blank(W, H)
        # Gehäuse: links Licht, Mitte Verlauf nach unten dunkler, rechts Schatten
        rect(img, 2, 6, 54, 47, K)
        for y in range(7, 47):
            c = "violet" if y < 12 else "violet_lo" if y < 42 else "violet_dk"
            rect(img, 3, y, 53, y, rgba(c))
        rect(img, 3, 7, 3, 46, rgba("violet_hi"))
        rect(img, 4, 7, 5, 46, rgba("violet"))
        rect(img, 51, 7, 51, 46, rgba("violet_lo"))
        rect(img, 52, 7, 53, 46, rgba("violet_dk"))
        # Seiten-Rillen
        for x in (4, 52):
            for y in range(14, 40, 2):
                put(img, [(x, y)], "violet_dk" if x == 4 else "outline")
        # Kopf mit Lichterkette und Glanz
        rect(img, 0, 0, 56, 8, K)
        head = ("pink_lo", "pink", "pink_hi") if not win else ("gold_lo", "gold", "gold_hi")
        rect(img, 1, 1, 55, 7, rgba(head[0]))
        rect(img, 1, 1, 55, 1, rgba(head[1]))
        rect(img, 1, 6, 55, 6, rgba("pink_dk" if not win else "gold_dk"))
        put(img, [(2, 1), (3, 1), (4, 1)], head[2])
        for i, x in enumerate(range(3, 55, 4)):
            on = (i + bulbs) % 3 == 0 or win
            put(img, [(x, 4), (x + 1, 4)], "gold_hi" if on else "pink_dk")
            put(img, [(x, 3)], "white" if on else "pink_dk")
        rect(img, 3, 8, 53, 8, rgba("violet_dk"))  # Schatten unter dem Kopf
        # Zierrahmen um die Fenster (Chrom oben, dunkel unten, Nieten)
        rect(img, 6, 11, 50, 30, rgba("violet_dk"))
        rect(img, 6, 11, 50, 11, rgba("metal_hi"))
        rect(img, 6, 12, 6, 30, rgba("metal"))
        rect(img, 50, 12, 50, 30, rgba("metal_lo"))
        rect(img, 6, 30, 50, 30, rgba("metal_lo"))
        for (nx, ny) in ((7, 12), (49, 12), (7, 29), (49, 29)):
            put(img, [(nx, ny)], "gold_hi")
        # Fenster (Code zeichnet Symbole hinein, Mitte x=15/29/43, y=21)
        for cx in (15, 29, 43):
            rect(img, cx - 7, 13, cx + 6, 28, K)
            rect(img, cx - 6, 14, cx + 5, 27, rgba("paper_lo"))
            rect(img, cx - 6, 14, cx + 5, 14, rgba("night"))
            rect(img, cx - 6, 27, cx + 5, 27, rgba("night"))
            put(img, [(cx - 6, 15), (cx - 6, 26), (cx + 5, 15), (cx + 5, 26)], "pale_lo")  # Walzen-Wölbung
        rect(img, 7, 20, 49, 21, rgba("gold_lo")) if win else None
        put(img, [(6, 20), (6, 21), (50, 20), (50, 21)], "gold_hi" if win else "pink")
        # Münzschlitz mit Messing-Blende
        rect(img, 24, 31, 32, 32, K)
        rect(img, 25, 31, 31, 31, rgba("gold"))
        put(img, [(25, 31)], "gold_hi")
        rect(img, 27, 32, 29, 32, rgba("night"))
        # Münz-Ablage
        rect(img, 8, 33, 48, 41, K)
        rect(img, 9, 34, 47, 40, rgba("night"))
        rect(img, 9, 40, 47, 40, rgba("metal_lo"))
        rect(img, 9, 34, 47, 34, rgba("obs_lo"))
        if win:
            for x in range(11, 46, 5):
                put(img, [(x, 39), (x + 1, 39), (x + 1, 38)], "gold")
                put(img, [(x, 38)], "gold_hi")
        # Sockel-Leiste
        rect(img, 3, 43, 53, 43, rgba("violet"))
        for x in range(6, 52, 6):
            put(img, [(x, 44), (x + 1, 44)], "gold_lo")
        # Hebel rechts: Halterung, Chrom-Stange, Kugel mit Glanz
        rect(img, 55, 20, 58, 30, K)
        rect(img, 56, 21, 57, 29, rgba("metal"))
        put(img, [(56, 21), (56, 22)], "metal_hi")
        rect(img, 57, 22, 57, 29, rgba("metal_lo"))
        ky = 8 if not win else 14
        rect(img, 59, ky, 60, 25, K)
        disc(img, 60, ky - 1, 3, "outline")
        disc(img, 60, ky - 1, 2.2, "pink" if not win else "gold")
        put(img, [(61, ky), (60, ky + 1)], "pink_lo" if not win else "gold_lo")
        put(img, [(59, ky - 2)], "white")
        # Füße aus Messing
        rect(img, 4, 46, 10, 47, K)
        rect(img, 46, 46, 52, 47, K)
        rect(img, 5, 46, 9, 46, rgba("gold_lo"))
        rect(img, 47, 46, 51, 46, rgba("gold_lo"))
        return img
    return [base(0), base(1), base(0), base(1), base(2), base(0, True), base(1, True)]


# ---------------------------------------------------------------- Oberwelt spät: Burg und Sternwarte
# Gleiche Formen und Lagen wie sprites_round13.castle/observatory (Silhouette in der Ferne, dunkel),
# dazu Mauerwerk, Licht- und Schattenseite, Dachschindeln, Fallgitter, Weg, Büsche, Kuppel-Rippen.
def _late_helpers():
    import sprites_round13 as R
    from make_sprites import rect
    from sprites_round9 import C, px, star4
    from sprites_round1 import blank, outline
    return R, rect, C, px, star4, blank, outline


def _bricks(img, x0, y0, x1, y1, seed=0):
    """Mauerwerk auf der Silhouette: Lagerfugen alle 3 Reihen, versetzte Stoßfugen, einzelne helle Steine."""
    R, rect, C, px, star4, blank, outline = _late_helpers()
    import random as _r
    rng = _r.Random(seed)
    for y in range(y0, y1 + 1):
        row = (y - y0) // 3
        for x in range(x0, x1 + 1):
            if img.getpixel((x, y)) != C(R.SIL):
                continue
            if (y - y0) % 3 == 2:
                px(img, x, y, "#322750")
            elif (x + row * 3 + seed) % 6 == 0 and (y - y0) % 3 == 1:
                px(img, x, y, "#322750")
            elif rng.random() < 0.05:
                px(img, x, y, "#443868")


def _tower42(img, x0, x1, top, roof_c, f, wins=2, seed=0):
    R, rect, C, px, star4, blank, outline = _late_helpers()
    LH = R.LH
    rect(img, x0, top, x1, LH - 1, C(R.SIL))
    _bricks(img, x0 + 1, top + 2, x1 - 1, LH - 1, seed)
    rect(img, x0, top, x0, LH - 1, C(R.SIL_HI))
    if x1 - x0 >= 6:
        rect(img, x0 + 1, top, x0 + 1, LH - 1, C("#443868"))
        rect(img, x1 - 1, top, x1 - 1, LH - 1, C("#30264e"))
    rect(img, x1, top, x1, LH - 1, C(R.SIL_LO))
    # Wehrgang unter dem Dach: Kragsteine
    rect(img, x0 - 1, top, x1 + 1, top, C(R.SIL_HI))
    for x in range(x0, x1 + 1, 2):
        px(img, x, top + 1, R.SIL_LO)
    # Spitzdach mit Schindel-Reihen, rechte Hälfte im Schatten
    w = x1 - x0
    dark = {"#7a3456": "#5a2442", "#52223e": "#3e1830", "#336473": "#244a56"}.get(roof_c, roof_c)
    for k in range(w // 2 + 2):
        y = top - 1 - k
        a, b = x0 - 1 + k, x1 + 1 - k
        if a > b:
            break
        mid = (a + b) // 2
        for x in range(a, b + 1):
            c = roof_c if x <= mid else dark
            if k % 2 == 1 and (x + k) % 3 == 0:
                c = dark if x <= mid else "#2a1430"  # Schindel-Kanten
            px(img, x, y, c)
        px(img, a, y, "#a24a6c" if roof_c != "#336473" else "#4a8a9a")
    peak = (x0 + x1) // 2, top - 1 - (w // 2 + 1)
    R._line(img, peak[0], peak[1], peak[0], peak[1] - 5, "metal")
    px(img, peak[0], peak[1] - 6, "gold_hi")
    wave = [0, 1, 1, 0][f]
    rect(img, peak[0] + 1, peak[1] - 5, peak[0] + 4, peak[1] - 4 + wave, C("gold"))
    px(img, peak[0] + 1, peak[1] - 5, "gold_hi")
    px(img, peak[0] + 4, peak[1] - 4 - wave, "gold_lo")
    import random as _r
    rng = _r.Random(seed)
    for i in range(wins):
        y = top + 4 + i * 8
        if y > LH - 6:
            break
        on = (f + i + seed) % 4 != 0 or rng.random() < .5
        cx = (x0 + x1) // 2
        rect(img, cx, y, cx, y + 2, C(R.WIN[(i + f) % 3] if on else R.SIL_LO))
        px(img, cx, y - 1, R.SIL_LO)          # Bogen über dem Fenster
        px(img, cx, y + 3, R.SIL_HI)          # Sims
        if w >= 8:
            px(img, cx - 1, y, R.SIL_LO); px(img, cx + 1, y, R.SIL_LO)


def castle42(f):
    R, rect, C, px, star4, blank, outline = _late_helpers()
    import math as _m
    LW, LH = R.LW, R.LH
    img = blank(LW, LH)
    for x in range(LW):   # Hügel mit Grasbüscheln
        h = 10 + round(6 * _m.sin(x / LW * _m.pi))
        rect(img, x, LH - h, x, LH - 1, C("#241a3c"))
        px(img, x, LH - h, "#30254f")
        if x % 5 == 2:
            px(img, x, LH - h - 1, "#30254f")
        if x % 7 == 3:
            px(img, x, LH - h + 3, "#1c1430")
    # Mauer mit Zinnen (Zinnen mit Schattenseite)
    rect(img, 14, 46, 82, LH - 9, C(R.SIL))
    _bricks(img, 15, 48, 81, LH - 10, 7)
    rect(img, 14, 46, 82, 46, C(R.SIL_HI))
    rect(img, 14, 47, 82, 47, C("#30264e"))
    for x in range(14, 83, 4):
        rect(img, x, 43, x + 1, 45, C(R.SIL))
        px(img, x, 43, R.SIL_HI); px(img, x + 1, 44, R.SIL_LO); px(img, x + 1, 45, R.SIL_LO)
    # Tor mit Bogensteinen, Fallgitter und warmem Licht dahinter
    for y in range(58, LH - 9):
        hw = 4 if y > 60 else round(_m.sqrt(max(0, 16 - (60 - y) ** 2)))
        rect(img, 48 - hw, y, 48 + hw, y, C("#1a1230"))
        px(img, 48 - hw - 1, y, R.SIL_HI)
    for y in range(64, LH - 9):
        rect(img, 46, y, 50, y, C("#3a2430"))
    px(img, 48, LH - 10, "#5a3a2a")
    for x in range(45, 52, 2):
        for y in range(59, LH - 11):
            if img.getpixel((x, y)) != (0, 0, 0, 0):
                px(img, x, y, "brass_lo")
    for y in range(60, LH - 11, 3):
        rect(img, 45, y, 51, y, C("brass_dk"))
    rect(img, 44, 62, 52, 62, C("brass_lo"))
    # Weg vom Tor den Hügel hinab
    for k, y in enumerate(range(LH - 9, LH)):
        rect(img, 46 - k // 2, y, 50 + k // 2, y, C("#2e2440"))
        if k % 2 == 0:
            px(img, 47 + (k % 3), y, "#3a2e50")
    # Türme
    _tower42(img, 8, 18, 30, "#7a3456", f, wins=4, seed=1)
    _tower42(img, 78, 88, 32, "#7a3456", f, wins=4, seed=2)
    _tower42(img, 40, 56, 14, "#52223e", f, wins=4, seed=3)
    _tower42(img, 26, 32, 36, "#336473", f, wins=1, seed=4)
    _tower42(img, 64, 70, 38, "#336473", f, wins=1, seed=5)
    # Mauerfenster mit Bogen
    for x in range(20, 80, 9):
        if abs(x - 48) < 8:
            continue
        on = (x + f * 3) % 4 != 0
        rect(img, x, 51, x + 1, 53, C(R.WIN[x % 3] if on else R.SIL_LO))
        rect(img, x, 50, x + 1, 50, C(R.SIL_LO))
        rect(img, x, 54, x + 1, 54, C(R.SIL_HI))
    # Büsche am Hügel
    for bx in (4, 22, 60, 90):
        by = LH - 10 - round(6 * _m.sin(bx / LW * _m.pi)) + 1
        for (dx, dy, c) in ((0, 0, "#1e3a3a"), (1, 0, "#1e3a3a"), (2, 0, "#16302e"), (1, -1, "#2a4a48"), (0, -1, "#2a4a48"), (2, -1, "#1e3a3a")):
            px(img, bx + dx, by + dy, c)
    outline(img)
    return img


def observatory42(f):
    R, rect, C, px, star4, blank, outline = _late_helpers()
    import math as _m
    LW, LH = R.LW, R.LH
    img = blank(LW, LH)
    for x in range(LW):   # Felsnadel mit Kanten und Rissen
        h = 8 + round(16 * max(0, 1 - abs(x - 48) / 34) ** 1.4)
        rect(img, x, LH - h, x, LH - 1, C("#241a3c"))
        px(img, x, LH - h, "#30254f")
        if x < 48 and x % 4 == 1:
            px(img, x, LH - h + 1, "#2c2148")
        if x % 9 == 4:
            rect(img, x, LH - h + 3, x, LH - h + 5, C("#1a1230"))
    for (lx, ly, ln) in ((20, LH - 9, 6), (58, LH - 13, 7), (70, LH - 8, 5)):  # Felsbänder
        rect(img, lx, ly, lx + ln, ly, C("#30254f"))
        rect(img, lx, ly + 1, lx + ln, ly + 1, C("#1c1430"))
    # Turm mit Mauerwerk, Licht links, Schatten rechts
    rect(img, 36, 34, 60, LH - 20, C(R.SIL))
    _bricks(img, 37, 35, 59, LH - 20, 11)
    rect(img, 36, 34, 36, LH - 20, C(R.SIL_HI)); rect(img, 37, 34, 37, LH - 20, C("#443868"))
    rect(img, 59, 34, 59, LH - 20, C("#30264e")); rect(img, 60, 34, 60, LH - 20, C(R.SIL_LO))
    rect(img, 35, 34, 61, 34, C(R.SIL_HI)); rect(img, 35, 35, 61, 35, C(R.SIL_LO))  # Gesims
    # Kuppel: Licht links, Schatten rechts, Rippen, heller Rand
    for y in range(14):
        hw = round(_m.sqrt(max(0, 196 - y * y)))
        for x in range(48 - hw, 48 + hw + 1):
            u = (x - 48) / 14
            c = "#8fb0e8" if y >= 10 else "#6a8fd0" if u < -0.35 else "#5a7fc0" if u < 0.4 else "#46669e"
            if y < 10 and x in (48 - round(hw * .6), 48 + round(hw * .6), 48 - round(hw * .25), 48 + round(hw * .25)):
                c = "#3e5a8e" if u > 0 else "#5a7fc0"
            px(img, x, 33 - y, c)
        px(img, 48 - hw, 33 - y, "#8fb0e8")
    px(img, 48, 19, "brass_hi")
    # Spalt + Teleskop
    ang = [-.95, -.85, -.75, -.85][f]
    rect(img, 47, 20, 49, 33, C("#1a1230"))
    px(img, 48, 21, "#2e2448")
    x1, y1 = 48 + _m.cos(ang) * 16, 26 + _m.sin(ang) * 16
    R._line(img, 48, 26, round(x1), round(y1), "brass")
    R._line(img, 48, 27, round(x1), round(y1) + 1, "brass_lo")
    px(img, round(x1), round(y1), "brass_hi")
    # Fenster mit Bogen, Tür unten
    for i, y in enumerate((40, 48)):
        rect(img, 47, y, 49, y + 3, C(R.WIN[(i + f) % 3]))
        rect(img, 47, y - 1, 49, y - 1, C(R.SIL_LO)); rect(img, 46, y + 4, 50, y + 4, C(R.SIL_HI))
        px(img, 48, y + 1, R.WIN[(i + f + 1) % 3])
    rect(img, 46, LH - 25, 50, LH - 21, C("#2a1a26"))
    rect(img, 46, LH - 26, 50, LH - 26, C(R.SIL_LO))
    px(img, 49, LH - 23, "brass")
    outline(img)
    for (x, y, k) in ((14, 10, 0), (80, 6, 1), (70, 20, 2), (24, 24, 3)):
        if (f + k) % 4 != 0:
            star4(img, x, y, 1 + (f + k) % 2, C("star_hi"), "white")
    return img


# ---------------------------------------------------------------- Vitrine (Erfolge-Fenster)
def vitrine42(f, empty=False):
    """Wie sprites_round9.vitrine (gleiche Maße, Glas, Böden, wandernder Glanz), aber mit Kranz-Profil,
    Holzmaserung, Füllungen im Sockel, Schatten unter den Böden, Scharnieren und Messing-Griff."""
    import sprites_round9 as R9
    from make_sprites import rect
    from sprites_round9 import C, px, blend
    from sprites_round1 import blank
    W, H = 48, 64
    img = blank(W, H)
    wh, wm, wl = (C(c) for c in R9.WOOD)
    wd = C("#3e2416")
    OUT = R9.OUT
    rect(img, 2, 2, W - 3, H - 1, OUT)
    rect(img, 3, 3, W - 4, H - 2, wm)
    # Maserung im Rahmen: lange, leicht wellige dunkle Linien
    for x, off in ((4, 0), (W - 5, 7)):
        for y in range(8, H - 10):
            if (y + off) % 14 < 4:
                px(img, x + ((y + off) % 14 == 3), y, wl)
    rect(img, 3, 3, 3, H - 2, wh)
    rect(img, W - 4, 4, W - 4, H - 2, wl)
    # Kranz oben mit Stufen-Profil
    rect(img, 1, 1, W - 2, 6, OUT)
    rect(img, 2, 2, W - 3, 2, wh)
    rect(img, 2, 3, W - 3, 3, wm)
    rect(img, 2, 4, W - 3, 4, wl)
    rect(img, 3, 5, W - 4, 5, wd)
    for x in range(4, W - 4, 3):
        px(img, x, 3, wh)  # Zahnfries
    px(img, W // 2 - 1, 2, "gold_hi"); px(img, W // 2, 2, "gold")  # kleine Messing-Rosette
    # Sockel mit zwei Füllungen
    rect(img, 4, H - 8, W - 5, H - 3, wl)
    rect(img, 4, H - 8, W - 5, H - 8, wm)
    for x0 in (6, W // 2 + 1):
        x1 = x0 + W // 2 - 8
        rect(img, x0, H - 6, x1, H - 4, wd)
        rect(img, x0, H - 6, x1, H - 6, OUT)
        rect(img, x0 + 1, H - 4, x1, H - 4, wm)
        px(img, (x0 + x1) // 2, H - 5, "gold_lo")
    rect(img, 3, H - 2, 5, H - 1, wd); rect(img, W - 6, H - 2, W - 4, H - 1, wd)  # Füße
    # Glas-Fenster
    rect(img, 6, 7, W - 7, H - 9, OUT)
    for y in range(8, H - 9):
        for x in range(7, W - 7):
            base = "#2a2048" if not empty else "#221a3a"
            if x <= 8 or y <= 9:
                base = "#1e1636" if not empty else "#1a1430"  # Schatten des Rahmens auf der Rückwand
            img.putpixel((x, y), C(base))
    for sy in (24, 40):   # Böden mit Kante und Schatten darunter
        rect(img, 7, sy, W - 8, sy + 1, wl); rect(img, 7, sy, W - 8, sy, wh)
        rect(img, 7, sy + 2, W - 8, sy + 2, C("#1a1430"))
        px(img, 7, sy + 1, wd)
    if not empty:   # Licht von oben (Lämpchen unter dem Kranz)
        for y in range(8, 23):
            for x in range(12, W - 12):
                if (x + y) % 3 == 0 and y < 12 + (x % 5):
                    blend(img, x, y, C("gold_hi"), 50)
        px(img, W // 2 - 1, 8, "gold_hi"); px(img, W // 2, 8, "gold_hi")
    # Glanzstreifen wandert über das Glas
    pos = -10 + f * 14
    for y in range(8, H - 9):
        for x in range(7, W - 7):
            d = x - (pos + (H - y) * .35)
            if 0 <= d < 2 or 4 <= d < 5:
                blend(img, x, y, C("white"), 70 if not empty else 40)
    # Scharniere links, Messing-Griff rechts
    for hy in (12, H - 14):
        px(img, 5, hy, R9.BRASS[0]); px(img, 5, hy + 1, R9.BRASS[2])
    px(img, W - 9, H // 2 - 1, R9.BRASS[0]); px(img, W - 9, H // 2, R9.BRASS[1]); px(img, W - 9, H // 2 + 1, R9.BRASS[2])
    return img
