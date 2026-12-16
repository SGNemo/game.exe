"""Runde 16: Werkzeug der Kruemel in Stufen (Holz, Stein, Eisen, Gold, Kristall, Glut, Stern).

Sheet `ktool` (20x20): je Stufe eine Animation mit 5 Bildern (fps 0 = feste Posen), vom
ausgeholten Schwung (Bild 0, Stiel hinter dem Kopf) bis zum Aufschlag (Bild 4, Kopf vorne unten).
Die Hand sitzt in jedem Bild fest auf PIVOT; das Spiel zeichnet das Bild so, dass PIVOT an der
Hand des Kruemels liegt, und spiegelt es mit der Blickrichtung. Gezeichnet ist es nach links schauend.

Rein geometrisch (Stiel + gebogener Kopf je Winkel), danach Licht und Umriss: so sehen alle Posen
gleich sauber aus. Deterministisch.
"""
import math
from PIL import Image

FW = FH = 20
PIVOT = (12, 12)
# Winkel des Stiels (Bildschirm-Grad, y nach unten), von ausgeholt (hinter dem Kopf) bis Aufschlag (vorne unten)
POSES = [-68, -100, -132, -165, 158]

OUT = (26, 14, 30, 255)


def hx(c, a=255):
    c = c.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


# name: (Stiel hell, Stiel, Kopf hell, Kopf, Kopf dunkel, Stiel-Laenge, Kopf-Halbbreite, Extra)
TIERS = {
    "holz": ("#c89a64", "#8c6038", "#e0bc84", "#b48850", "#7a5430", 6, 3, None),
    "stein": ("#c89a64", "#8c6038", "#d4d4dc", "#9a9aa8", "#62626e", 6, 4, None),
    "eisen": ("#b88a58", "#6e4a2c", "#f0f6ff", "#aab8cc", "#6a7890", 7, 4, None),
    "gold": ("#8c6038", "#5a3a22", "#fff4b0", "#f2c04a", "#b8822c", 7, 4, "band"),
    "kristall": ("#e0e6f4", "#8a94b0", "#eaffff", "#6ae4ff", "#2a8ab8", 7, 5, "glint"),
    "glut": ("#8a7480", "#4a3a48", "#ffe27a", "#ff7a2a", "#b0281a", 7, 5, "ember"),
    "stern": ("#c8b0f0", "#7a5ab8", "#ffffff", "#e6d2ff", "#9a6ae0", 8, 5, "star"),
}
TIER_ORDER = list(TIERS)


def pose(tier, ang):
    hi_s, st, hi_h, hd, lo_h, L, W, extra = TIERS[tier]
    a = math.radians(ang)
    d = (math.cos(a), math.sin(a))
    n = (-d[1], d[0])
    px = {}  # (x, y) -> Farbe

    def put(x, y, c):
        x, y = int(round(x)), int(round(y))
        assert 0 <= x < FW and 0 <= y < FH, (tier, ang, x, y)
        px[(x, y)] = c

    # Stiel: Linie von der Hand bis kurz vor den Kopf, Licht auf der oberen Seite
    steps = L * 3
    for i in range(steps + 1):
        s = L * i / steps
        put(PIVOT[0] + d[0] * s, PIVOT[1] + d[1] * s, hx(st))
    for i in range(steps):
        s = L * i / steps
        if s < 1.5:
            continue
        x, y = PIVOT[0] + d[0] * s, PIVOT[1] + d[1] * s
        if extra == "band" and abs(s - L * 0.55) < 0.6:
            put(x, y, hx("#f2c04a"))
    # Kopf: quer zum Stiel, Spitzen leicht zur Hand gebogen, Mitte 2 dick
    ex, ey = PIVOT[0] + d[0] * L, PIVOT[1] + d[1] * L
    head = []
    for i in range(-W * 3, W * 3 + 1):
        o = i / 3
        bend = (abs(o) / W) ** 2 * 1.6
        x, y = ex + n[0] * o - d[0] * bend, ey + n[1] * o - d[1] * bend
        head.append((x, y, o))
    for x, y, o in head:
        put(x, y, hx(hd))
    for x, y, o in head:
        if abs(o) <= W - 1.2:  # dicker Kopf, nur Spitzen duenn
            put(x + d[0], y + d[1], hx(hd))
    # Licht: Kopf-Pixel mit kleinerem y (oben) heller, untere Kante dunkel
    hp = [(int(round(x)), int(round(y))) for x, y, _ in head] + \
         [(int(round(x + d[0])), int(round(y + d[1]))) for x, y, o in head if abs(o) <= W - 1.2]
    hp = sorted(set(hp))
    for (x, y) in hp:
        if (x, y - 1) not in hp:
            px[(x, y)] = hx(hi_h)
        elif (x, y + 1) not in hp:
            px[(x, y)] = hx(lo_h)
    # Spitzen
    for o in (-W, W):
        x, y = ex + n[0] * o - d[0] * 1.6, ey + n[1] * o - d[1] * 1.6
        tip = (int(round(x)), int(round(y)))
        px[tip] = hx(lo_h) if extra != "glint" else hx("#ffffff")
    if extra == "ember":
        px[(int(round(ex)), int(round(ey)))] = hx("#fff6c0")
    if extra == "star":
        cx, cy = int(round(ex)), int(round(ey))
        px[(cx, cy)] = hx("#ffffff")
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (cx + dx, cy + dy) in px:
                px[(cx + dx, cy + dy)] = hx("#fff0a8")
    # Stiel-Licht (eine Seite)
    for i in range(1, steps):
        s = L * i / steps
        x, y = int(round(PIVOT[0] + d[0] * s)), int(round(PIVOT[1] + d[1] * s))
        if (x, y) in px and px[(x, y)] == hx(st) and (x, y - 1) not in px and s < L - 1:
            px[(x, y)] = hx(hi_s)
    im = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
    for (x, y), c in px.items():
        im.putpixel((x, y), c)
    # Umriss (4er-Nachbarn)
    o = im.copy()
    for y in range(FH):
        for x in range(FW):
            if im.getpixel((x, y))[3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < FW and 0 <= yy < FH and im.getpixel((xx, yy))[3]:
                    o.putpixel((x, y), OUT)
                    break
    # die Hand verdeckt den Stiel-Anfang: dort kein Umriss nach hinten
    return o


def add_werkzeug(sheets):
    frames, anims = [], {}
    for tier in TIER_ORDER:
        b = len(frames)
        for ang in POSES:
            frames.append(pose(tier, ang))
        anims[tier] = {"frames": list(range(b, b + len(POSES))), "fps": 0}
    img = Image.new("RGBA", (FW * len(frames), FH), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        img.paste(f, (i * FW, 0))
    sheets["ktool"] = (img, FW, FH, anims)


if __name__ == "__main__":
    s = {}
    add_werkzeug(s)
    img = s["ktool"][0]
    img.resize((img.width * 8, img.height * 8), Image.NEAREST).save("/tmp/ktool_preview.png")
