"""Runde 53 (Paket Mine): Zeichen für „zu hart!“ ohne hartes Quadrat.

Trifft ein Krümel einen Block, der zu hart ist, zeigte das Spiel bisher einen
roten Kachelrahmen mit einem flachen weißen Schloss (`make_lock` in
`make_sprites.py`). Bei vielen Krümeln standen überall rote Quadrate im Feld.
Jetzt: ein kleines Vorhängeschloss in Pixel-Art mit dunklem Rand, Licht und
Schatten, dazu im ersten Moment kurze Abprall-Funken am Bügel. Gleiches Sheet `block_lock`,
16x16, 3 Bilder, Animation `deny` unverändert.

Aufruf: `python3 tools/sprites_schloss53.py --schreiben` erneuert nur
`block_lock.png`. Läuft in `make_sprites.py` nach `sprites_rueckwand53`.
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")

PAL = {
    "k": (42, 12, 22, 255),     # Rand
    "l": (222, 214, 232, 255),  # Bügel hell
    "m": (150, 140, 168, 255),  # Bügel mitte
    "n": (86, 76, 104, 255),    # Bügel dunkel
    "H": (255, 170, 150, 255),  # Körper Glanz
    "h": (222, 92, 100, 255),   # Körper
    "r": (170, 50, 66, 255),    # Körper Schatten
    "d": (104, 26, 44, 255),    # Körper dunkel
    "o": (42, 12, 22, 255),     # Schlüsselloch
}

LOCK = [
    "..kkkkk..",
    ".klmmmnk.",
    ".kl...nk.",
    ".km...nk.",
    "kkkkkkkkk",
    "kHHhhhhrk",
    "kHhhohhrk",
    "khhhohhrk",
    "khhhhhrrk",
    "krrrrrrdk",
    "kkkkkkkkk",
]

# kurze Abprall-Funken neben dem Bügel. Nie an den Kachel-Ecken: bei mehreren
# Blöcken nebeneinander ergeben die Punkte sonst wieder ein Quadrat-Raster.
SPARK = [((3, 4), (2, 3)), ((13, 3), (14, 2)), ((14, 6), (15, 6))]
SPARK_COL = [(255, 150, 130), (220, 80, 96)]


def _lock(alpha=1.0, dy=0):
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    ox, oy = 4, 2 + dy
    for y, row in enumerate(LOCK):
        for x, ch in enumerate(row):
            if ch in PAL:
                r, g, b, a = PAL[ch]
                img.putpixel((ox + x, oy + y), (r, g, b, int(a * alpha)))
    return img


def make_lock53():
    f0 = _lock(1.0, -1)                    # springt kurz hoch
    for (a, b) in SPARK:
        f0.putpixel(a, SPARK_COL[0] + (255,))
        f0.putpixel(b, SPARK_COL[1] + (200,))
    f1 = _lock(1.0, 0)
    f2 = _lock(.55, 0)                     # verblasst
    strip = Image.new("RGBA", (48, 16), (0, 0, 0, 0))
    for i, f in enumerate((f0, f1, f2)):
        strip.paste(f, (i * 16, 0))
    return strip


def add_schloss53(sheets):
    img, fw, fh, anims = sheets["block_lock"]
    img.paste(Image.new("RGBA", img.size, (0, 0, 0, 0)), (0, 0))
    img.paste(make_lock53(), (0, 0))


def write_only():
    with open(os.path.join(ROOT, "sprites.json")) as fh:
        s = json.load(fh)["sprites"]["block_lock"]
    make_lock53().save(os.path.join(ROOT, s["file"]))


if __name__ == "__main__":
    if "--schreiben" in sys.argv:
        write_only()
