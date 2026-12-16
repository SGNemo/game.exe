"""Runde 16 „Feste & Klang“: neue Spezial-Nägel fürs Nagelbrett (Sheet 'peg', 6x6).

- chain / chain_lit: Ketten-Nagel (Kupfer-Ring mit Glied in der Mitte)
- spinner / spinner_lit: Nabe des Drehkreuzes (die Arme malt das Spiel, sie drehen sich)
Die Glocke (bell / bell_lit) gibt es schon aus Runde 9.
Wird von make_sprites.main() am Ende aufgerufen: add_spezialnaegel(sheets).
"""
from sprites_round1 import blank, append

def _hex(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


KEY = {
    "k": _hex("#1a0f2c"),
    "c": _hex("#c0702a"), "C": _hex("#ffb35a"), "d": _hex("#6e3a14"), "w": _hex("#fff3c8"),
    "s": _hex("#2f8aa8"), "S": _hex("#7ae8ff"), "t": _hex("#164a60"), "W": _hex("#ffffff"),
}

PEGS = {
    "chain": [".kkkk.", "kCccdk", "kc.kck", "kckcdk", "kdcddk", ".kkkk."],
    "chain_lit": [".kkkk.", "kwCCck", "kC.kCk", "kCkCck", "kcCcck", ".kkkk."],
    "spinner": [".kkkk.", "kSSssk", "kSWtsk", "kstSsk", "ksstsk", ".kkkk."],
    "spinner_lit": [".kkkk.", "kWWSSk", "kWWSSk", "kSSWSk", "kSSSsk", ".kkkk."],
}


def _peg(rows):
    img = blank(6, 6)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in KEY:
                img.putpixel((x, y), KEY[ch])
    return img


def add_spezialnaegel(sheets):
    names = list(PEGS)
    append(sheets, "peg", [_peg(PEGS[n]) for n in names], {n: ([i], 1) for i, n in enumerate(names)})
