"""Runde 15: Glücksrad im Dorf (Stand mit Lämpchen-Ring, Wimpel-Kette, Bühne mit Streifen).

Nur Optik. Sheet `gluecksrad` (56x56, Boden = unterste Reihe, Mitte x 28):
- `stand` (4 Bilder, 3 fps): Lämpchen im Ring werden reihum sanft heller (kein Blinken), Wimpel wehen leicht.
Das Rad selbst (Radius 15, Mitte bei x 28 / y 22) und der Zeiger malt das Spiel Pixel für Pixel
(src/world/wheel.ts), damit es sich sauber drehen kann. Der Ring hier lässt innen Platz dafür.

Wird von make_sprites.main() am Ende aufgerufen: add_gluecksrad(sheets).
"""
import math

import make_sprites as M
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round9 import C

W, H = 56, 56
CX, CY = 28.0, 22.0  # Radmitte (zwischen den Pixeln 27 und 28)
R_IN, R_OUT = 15.0, 17.6
FLAGS = ["pink", "teal", "gold", "violet", "moss", "clay"]


def put(img, x, y, c, a=255):
    if 0 <= x < W and 0 <= y < H:
        img.putpixel((x, y), C(c, a))


def rect(img, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            put(img, x, y, c)


def frame(f):
    img = blank(W, H)
    # Pfosten links und rechts mit goldener Kappe
    for px in (3, 52):
        rect(img, px, 11, px + 1, 50, "toast")
        put(img, px, 11, "toast_hi"); put(img, px + 1, 50, "toast_lo")
        for y in range(12, 50, 6):
            put(img, px + 1, y, "toast_lo")
        rect(img, px - 1, 9, px + 2, 10, "gold")
        put(img, px - 1, 9, "gold_hi")
    # Wimpel-Kette (hängt durch, liegt hinter dem Rad)
    pts = []
    for x in range(4, 53):
        t = (x - 4) / 48.0
        y = 12 + 6 * math.sin(t * math.pi)
        pts.append((x, int(round(y))))
        put(img, x, int(round(y)), "pale_lo")
    for i, x in enumerate(range(6, 51, 5)):
        y = pts[x - 4][1] + 1
        sway = 1 if (f + i) % 4 in (1, 2) else 0
        col = FLAGS[i % len(FLAGS)]
        for r in range(4):
            for c in range(3 - r if r < 3 else 1):
                put(img, x + c + (sway if r >= 2 else 0), y + r, col if c else col + "_hi")
    # Achse hinter dem Rad, unten sichtbar
    rect(img, 26, 22, 29, 42, "metal_lo")
    rect(img, 26, 22, 26, 42, "metal")
    # Ring mit Lämpchen (Gold, innen dunkler Rand)
    for y in range(H):
        for x in range(W):
            d = math.hypot(x + 0.5 - CX, y + 0.5 - CY)
            if R_IN <= d < R_OUT:
                hi = (x + 0.5 - CX) + (y + 0.5 - CY) < -6
                c = "gold_lo" if d < R_IN + 0.8 else ("gold_hi" if hi else "gold")
                if d > R_OUT - 0.7:
                    c = "gold_dk"
                put(img, x, y, c)
    n = 12
    for i in range(n):
        a = i / n * math.tau
        bx = int(math.floor(CX + math.sin(a) * 16.3))
        by = int(math.floor(CY - math.cos(a) * 16.3))
        # reihum heller: weicher Verlauf über vier Bilder
        k = (i - f * 3) % n
        c = "white" if k in (0, 6) else "torch_hi" if k in (1, 11, 5, 7) else "torch"
        bx2 = bx if math.sin(a) >= 0 else bx - 1
        by2 = by if math.cos(a) <= 0 else by - 1
        for dx in (0, 1):
            for dy in (0, 1):
                put(img, bx2 + dx, by2 + dy, c if (dx, dy) == (0, 0) or c != "white" else "torch_hi")
    # Pult unter dem Rad: dunkles Holz, goldene Kante, Lämpchen-Leiste (Lämpchen malt das Spiel)
    rect(img, 15, 40, 40, 49, "choco")
    rect(img, 15, 40, 40, 40, "gold")
    put(img, 15, 40, "gold_hi")
    rect(img, 16, 41, 39, 43, "choco_hi")
    rect(img, 17, 45, 38, 48, "night")
    rect(img, 40, 41, 40, 49, "choco_lo")
    # kleiner Stern vorne am Pult
    for dx, dy in ((0, -1), (-1, 0), (0, 0), (1, 0), (0, 1)):
        put(img, 28 + dx, 42 + dy, "gold_hi" if (dx, dy) == (0, 0) else "gold")
    # Bühne mit Zirkus-Streifen
    rect(img, 5, 50, 50, 50, "toast_hi")
    rect(img, 5, 51, 50, 55, "pale_hi")
    for x in range(5, 51):
        if (x // 3) % 2:
            rect(img, x, 51, x, 55, "pink")
    rect(img, 5, 55, 50, 55, "pink_lo")
    for x in range(6, 50, 4):
        put(img, x, 50, "toast")
    outline(img)
    return img


def add_gluecksrad(sheets):
    frames = [frame(f) for f in range(4)]
    sheets["gluecksrad"] = sheet(frames, W, H, {"stand": (range(4), 3)})


if __name__ == "__main__":
    # Vorschau: python3 tools/sprites_gluecksrad.py -> /tmp/gluecksrad.png (8-fach)
    s = {}
    add_gluecksrad(s)
    img = s["gluecksrad"][0]
    img.resize((img.width * 8, img.height * 8), M.Image.NEAREST).save("/tmp/gluecksrad.png")
