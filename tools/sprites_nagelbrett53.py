"""Runde 53, Paket 3 (Stil vereinheitlichen, nur Optik): Nagelbrett.

- peg_kind: Regenbogen- und Nebel-Nägel bekommen den dunklen 1-px-Rand wie alle anderen Nagel-Arten
  (STIL.md: Dinge haben ringsum einen dunklen Rand #120c1c). Form und Farben bleiben, nur der Rand kommt dazu.

Läuft in make_sprites.py ganz am Ende. Allein: `python3 tools/sprites_nagelbrett53.py --schreiben`
schreibt nur assets/sprites/peg_kind.png neu (Größe und sprites.json bleiben gleich).
"""
import json
import os
import sys

from PIL import Image

RAND = (18, 12, 28, 255)  # #120c1c
OHNE_RAND = ("regenbogen", "regenbogen_lit", "nebel", "nebel_lit")


def _rand_dazu(img, fw, fh, frame):
    """Dunkler Rand um alle deckenden Pixel eines Bilds (4er-Nachbarn), nur wo es noch keinen gibt."""
    x0 = frame * fw
    px = img.load()
    deckt = lambda x, y: 0 <= x < fw and 0 <= y < fh and px[x0 + x, y][3] >= 100
    dunkel = lambda p: p[3] >= 100 and p[0] + p[1] + p[2] < 160
    # schon umrandet? (wichtig, damit ein zweiter Lauf nichts verdickt)
    rand = [(x, y) for y in range(fh) for x in range(fw) if deckt(x, y)
            and any(not deckt(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    if rand and sum(dunkel(px[x0 + x, y]) for x, y in rand) / len(rand) > 0.6:
        return 0
    neu = [(x, y) for y in range(fh) for x in range(fw) if not deckt(x, y)
           and any(deckt(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for x, y in neu:
        px[x0 + x, y] = RAND
    return len(neu)


def peg_rand(img, fw, fh, anims):
    n = 0
    frames = sorted({f for a in OHNE_RAND if a in anims for f in anims[a]["frames"]})
    for f in frames:
        n += _rand_dazu(img, fw, fh, f)
    return n


def add_nagelbrett53(sheets):
    if "peg_kind" in sheets:
        img, fw, fh, anims = sheets["peg_kind"]
        peg_rand(img, fw, fh, anims)


if __name__ == "__main__":
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    e = json.load(open(os.path.join(root, "sprites.json")))["sprites"]["peg_kind"]
    path = os.path.join(root, e["file"])
    img = Image.open(path).convert("RGBA")
    n = peg_rand(img, e["frameW"], e["frameH"], e["animations"])
    print(f"peg_kind: {n} Rand-Pixel dazu")
    if "--schreiben" in sys.argv:
        img.save(path)
