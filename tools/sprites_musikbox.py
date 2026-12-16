"""Runde 13: Musik-Box im Dorf (Jukebox mit Bogen, Neon-Röhren und Schallplatte).

Nur Optik. Sheet `jukebox` (32x40, Boden = unterste Reihe, Mitte x 16):
- `play` (8 Bilder, 8 fps): Platte dreht sich (Glanz und Etikett wandern), Blasen steigen in den Seitenröhren,
  der Neon-Bogen wechselt ganz langsam die Farbe (sanft, kein Blinken).
- `off` (1 Bild): Musik aus, Neon gedimmt, Platte steht.
Die schwebenden Noten zeichnet das Spiel (Partikel-Art `note` im Dorf).

Wird von make_sprites.main() am Ende aufgerufen: add_musikbox(sheets).
"""
import math

import make_sprites as M
from sprites_round1 import blank, outline
from sprites_round7 import sheet
from sprites_round9 import C

W, H = 32, 40
CX = 15.5  # Mitte zwischen Pixel 15 und 16
ARCH_Y = 13
ARCH_R = 11.4

# Neon-Farben für den Bogen (laufen langsam durch)
NEON = ["pink", "pink_hi", "gold_hi", "gold", "teal_hi", "teal", "violet_hi", "violet"]


def put(img, x, y, c, a=255):
    if 0 <= x < W and 0 <= y < H:
        img.putpixel((x, y), C(c, a))


def half_w(y):
    """halbe Breite des Gehäuses in Zeile y (Bogen oben, gerade Seiten, breiter Sockel)."""
    if y < 2:
        return -1
    if y < ARCH_Y:
        d = ARCH_Y - y
        return math.sqrt(max(0.0, ARCH_R * ARCH_R - d * d))
    if y >= 36:
        return 12.4
    return ARCH_R


def inside(x, y, shrink=0.0):
    hw = half_w(y) - shrink
    return hw > 0 and abs(x + 0.5 - (CX + 0.5)) <= hw


def frame(f, on=True):
    img = blank(W, H)
    # Gehäuse aus Holz: links hell, rechts dunkel, Sockel dunkler
    for y in range(H):
        for x in range(W):
            if not inside(x, y):
                continue
            rel = (x - CX) / ARCH_R
            c = "toast_hi" if rel < -0.6 else "toast" if rel < 0.55 else "toast_lo"
            if y >= 36:
                c = "choco" if rel < 0.6 else "choco_lo"
            put(img, x, y, c)
    # Kante des Sockels
    for x in range(W):
        if inside(x, 36):
            put(img, x, 36, "choco_hi")

    # Neon-Bogen: Ring knapp innerhalb des Gehäuses
    shift = f // 2 if on else 0
    for y in range(2, ARCH_Y + 2):
        for x in range(W):
            d = math.hypot(x - CX, (y - ARCH_Y) * 1.0)
            if 8.6 <= d <= 10.2 and y <= ARCH_Y + 1:
                ang = math.atan2(ARCH_Y - y, x - CX)  # 0 rechts .. pi links
                seg = int((ang / math.pi) * 6 + shift) % len(NEON)
                col = NEON[seg] if on else "stone"
                put(img, x, y, col, 255 if on else 200)
    # Glasfenster mit der Platte
    for y in range(8, 23):
        for x in range(8, 24):
            if inside(x, y, 3.6) and y >= 6:
                put(img, x, y, "violet_dk" if on else "paper")
    # Platte (Kreis r 5.4) mit Rillen
    pcx, pcy = 15.5, 15.5
    for y in range(9, 23):
        for x in range(9, 23):
            d = math.hypot(x - pcx, y - pcy)
            if d <= 5.7:
                c = "outline" if d > 5.0 else "obs_hi" if (3.7 < d <= 4.3 or 2.5 < d <= 2.9) else "obs_lo"
                put(img, x, y, c)
            if d <= 1.9:
                put(img, x, y, "pink" if on else "pink_lo")
    # Glanz (kurzer Bogen) und Etikett-Punkt drehen sich mit
    a = (f / 8.0) * 2 * math.pi if on else 0.6
    for y in range(9, 23):
        for x in range(9, 23):
            d = math.hypot(x - pcx, y - pcy)
            if 3.0 < d <= 5.0:
                da = (math.atan2(y - pcy, x - pcx) - a + math.pi) % (2 * math.pi) - math.pi
                if abs(da) < 0.32:
                    put(img, x, y, "stone_hi" if d > 4 else "stone")
    lx, ly = pcx + math.cos(a + math.pi) * 1.1, pcy + math.sin(a + math.pi) * 1.1
    put(img, int(round(lx)), int(round(ly)), "white")
    # Tonarm von rechts oben
    for i in range(5):
        put(img, 21 - i // 2, 9 + i, "metal_hi" if i < 2 else "metal")
    put(img, 21, 9, "metal_lo")
    # Glas-Spiegelung (zwei Pixel oben links)
    put(img, 10, 10, "white", 110); put(img, 11, 9, "white", 110)

    # Wahl-Tasten unter dem Fenster
    keys = ["gold", "teal", "pink", "gold", "violet", "moss"]
    for i, k in enumerate(keys):
        x = 10 + i * 2
        put(img, x, 24, k if on else "stone")
        put(img, x, 25, "toast_lo")
    # Lautsprecher-Gitter
    for y in range(27, 35):
        for x in range(9, 23):
            put(img, x, y, "choco_lo" if x % 2 else "toast_lo")
    for x in range(9, 23):
        put(img, x, 27, "choco")
    # Seiten-Röhren mit aufsteigenden Blasen
    for tx in (6, 25):
        for y in range(12, 35):
            put(img, tx, y, ("teal" if on else "stone_lo"))
        if on:
            for k in range(3):
                by = 34 - ((f * 2 + k * 8 + (tx % 3) * 3) % 22)
                put(img, tx, by, "teal_hi")
    # Füße
    for x in (5, 26):
        put(img, x, 39, "outline")
    outline(img)
    return img


def add_musikbox(sheets):
    frames = [frame(f, True) for f in range(8)] + [frame(0, False)]
    sheets["jukebox"] = sheet(frames, W, H, {"play": (range(8), 8), "off": ([8], 0)})


if __name__ == "__main__":
    # Vorschau: python3 tools/sprites_musikbox.py -> /tmp/jukebox.png (8-fach)
    s = {}
    add_musikbox(s)
    img = s["jukebox"][0]
    img.resize((img.width * 8, img.height * 8), M.Image.NEAREST).save("/tmp/jukebox.png")
