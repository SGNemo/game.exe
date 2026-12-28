"""Runde 54 (STIL.md): Sporen (fx_event/spore) als Flaum-Sporen mit Rand, Eis (fx_frost/ice) als Reif statt Glas-Kästchen.
Gleiche Namen, Größe und Bildzahl. Nur diese Bilder neu schreiben: python3 tools/sprites_welten54.py --schreiben"""
import json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")

SPORE_PAL = {
    "o": (18, 12, 28, 255), "d": (52, 96, 62, 255), "m": (92, 148, 84, 255), "h": (158, 200, 116, 255), "c": (226, 236, 170, 255),
    "f": (176, 206, 150, 190), "s": (112, 140, 104, 170),
}
# Schirmchen wie bei einer Pusteblume: Flaum oben, Stiel, runder Samen
SPORE = [
    ["f..f..f", ".f.f.f.", "..fcf..", "...s...", "...s...", "..ooo..", ".ohmmo.", ".ommdo.", ".omddo.", "..ooo.."],
    [".f..f..f", "..f.f.f.", "...fcf..", "...s....", "...s....", "..ooo...", ".ohmmo..", ".ommdo..", ".omddo..", "..ooo..."],
    ["f..f..f", ".f.f.f.", "..fcf..", "...s...", "...s...", "..ooo..", ".ohhmo.", ".ohmdo.", ".ommdo.", "..ooo.."],
    ["f..f..f.", ".f.f.f..", "..fcf...", "....s...", "....s...", "...ooo..", "..ohmmo.", "..ommdo.", "..omddo.", "...ooo.."],
]

RIM = [(196, 226, 238), (146, 190, 218), (98, 142, 188)]      # hell, mittel, dunkel
# Dicke des Reifs je Spalte an der Oberkante (Zapfen) und je Zeile an den Seiten
OBEN = [4, 3, 3, 2, 2, 4, 5, 3, 2, 1, 2, 3, 6, 4, 3, 4]
LINKS = [4, 4, 3, 2, 2, 1, 1, 0, 0, 1, 1, 0, 0, 1, 2, 3]
RECHTS = [4, 3, 3, 2, 1, 1, 0, 0, 1, 2, 1, 0, 0, 0, 1, 2]
UNTEN = [3, 2, 1, 1, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 2]
BLUME = [[(5, 9), (7, 9), (6, 8), (6, 10), (6, 9)], [(10, 11), (12, 11), (11, 10), (11, 12), (11, 11)], [(8, 6), (10, 6), (9, 5), (9, 7), (9, 6)]]


def spore(f):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    dy = [0, -1, -2, -1][f]
    for y, row in enumerate(SPORE[f]):
        for x, ch in enumerate(row):
            if ch in SPORE_PAL:
                im.putpixel((4 + x, 5 + dy + y), SPORE_PAL[ch])
    return im


def reif(f):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            tief = min(y - OBEN[x], x - LINKS[y], 15 - x - RECHTS[y], 15 - y - UNTEN[x])
            if tief < 0:
                c = RIM[0] if tief <= -3 or (y == 0 and (x * 5) % 7 < 4) else RIM[1] if tief == -2 or (x * 3 + y * 5) % 4 == 0 else RIM[2]
                im.putpixel((x, y), c + (235,))
            elif (x * 7 + y * 11) % 23 == 0:
                im.putpixel((x, y), RIM[1] + (110,))       # einzelne Eiskörner auf dem Stein
    for (x, y) in BLUME[f][:4]:
        im.putpixel((x, y), RIM[1] + (200,))
    im.putpixel(BLUME[f][4], RIM[0] + (235,))
    return im


def setze(img, erstes, bilder):
    for n, b in enumerate(bilder):
        img.paste(b, ((erstes + n) * 16, 0))


def add_welten54(sheets):
    img, _, _, anims = sheets["fx_event"]
    a = anims["spore"]
    setze(img, (a["frames"] if isinstance(a, dict) else a[0])[0], [spore(f) for f in range(4)])
    setze(sheets["fx_frost"][0], 0, [reif(f) for f in range(3)])


def write_only():
    with open(os.path.join(ROOT, "sprites.json")) as fh:
        s = json.load(fh)["sprites"]
    for name, anim, bilder in (("fx_event", "spore", [spore(f) for f in range(4)]), ("fx_frost", "ice", [reif(f) for f in range(3)])):
        p = os.path.join(ROOT, s[name]["file"])
        img = Image.open(p).convert("RGBA")
        setze(img, s[name]["animations"][anim]["frames"][0], bilder)
        img.save(p)


if __name__ == "__main__" and "--schreiben" in sys.argv:
    write_only()
