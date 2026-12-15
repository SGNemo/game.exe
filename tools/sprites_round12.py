"""Kuriositäten (Easter Eggs): kleine 16x16-Icons, eigene Pixel-Art im Spielstil (nur Anspielungen, keine Kopien).

Sheet `curio`: je Kuriosität eine Animation gleichen Namens wie die id in src/data/curios.ts
(2 Frames: normal und mit kurzem Glitzern). Neue Kuriosität = Eintrag in CURIO_ART (oder Funktion) hier.

Wird von make_sprites.main() nach Runde 9 aufgerufen: add_round12(sheets).
"""
from PIL import Image

from sprites_round1 import blank, disc, outline
from sprites_round7 import sheet
from sprites_round9 import px, star4
from sprites_round10 import g

# Zusatz-Farben zum ICON_KEY (k Umriss, w weiß, y/Y/h Gold, m/M Metall, d/D Holz, g/G Moos, s/S Himmel, t/T Türkis,
# p/P Pink, r/R Rot, o/O Ton, f/F Fackel, c/C Teig, e/E Stein, a/A Hell)
EXTRA = {"x": "stone_dk", "n": "obs", "b": "stone_lo"}

CURIO_ART = {
    "frageblock": [
        "kkkkkkkkkkkkkkkk",
        "khhhhhhhhhhhhhyk",
        "khkyyyyyyyyyykYk",
        "khyyyykkkkyyyyYk",
        "khyyykwwwwkyyyYk",
        "khyyykwkkwwkyyYk",
        "khyyyykyykwkyyYk",
        "khyyyyyykwkyyyYk",
        "khyyyyykwkyyyyYk",
        "khyyyyykwkyyyyYk",
        "khyyyyyykyyyyyYk",
        "khyyyyykwkyyyyYk",
        "khyyyyykkkyyyyYk",
        "khkyyyyyyyyyykYk",
        "kYYYYYYYYYYYYYYk",
        "kkkkkkkkkkkkkkkk",
    ],
    "holzschwert": [
        "............kkk.",
        "...........kaAk.",
        "..........kaAk..",
        ".........kaAk...",
        "........kaAk....",
        ".......kaAk.....",
        "......kaAk......",
        ".....kaAk.......",
        "..kk.kAk........",
        "..kdkAk.........",
        "...kdk..........",
        "..kdkdk.........",
        ".kDk.kdk........",
        "kDk...kk........",
        "kk..............",
        "................",
    ],
    "zischblock": [
        "kkkkkkkkkkkkkkkk",
        "kgggGgggggGggggk",
        "kgGgggggGgggggGk",
        "kggggGgggggGgggk",
        "kgkkkggggggkkkgk",
        "kgkkkgGgggGkkkgk",
        "kggggggggggggggk",
        "kgGggggggggggGgk",
        "kgggggkkkkgggggk",
        "kggggkkggkkggggk",
        "kgggGkgggGkgGggk",
        "kggggggggggggggk",
        "kGgggGgggggGgggk",
        "kgggggggGgggggGk",
        "kGGGGGGGGGGGGGGk",
        "kkkkkkkkkkkkkkkk",
    ],
    "handtuch": [
        "................",
        "................",
        "................",
        "..kkkkkkkkkkkk..",
        ".kssssssssssssk.",
        ".kswswswswswssk.",
        ".kssssssssssssk.",
        ".kSSSSSSSSSSSSk.",
        "..kkkkkkkkkkkk..",
        ".kssssssssssssk.",
        ".kssssssssssssk.",
        ".kwwwwwwwwwwwwk.",
        ".kssssssssssssk.",
        ".kSSSSSSSSSSSSk.",
        "..kkkkkkkkkkkk..",
        "................",
    ],
    "kruemelibur": [
        ".......kk.......",
        "......kyyk......",
        ".......kk.......",
        "......kddk......",
        "......kddk......",
        "...kkkkyykkkk...",
        "...kyhhhhhhyk...",
        "...kkkkmmkkkk...",
        "......kwmk......",
        "......kwmk......",
        "......kwmk......",
        "...kkkkwmkkkk...",
        "..keeeekkEEEEk..",
        ".keeeEeeeeeEEEk.",
        "keEeeeeEeeeeEEEk",
        "kkkkkkkkkkkkkkkk",
    ],
    "leuchtstab": [
        ".......kk.......",
        "......kwgk......",
        "......kwgk......",
        "......kwgk......",
        "......kwgk......",
        "......kwgk......",
        "......kwgk......",
        "......kwgk......",
        "......kwgk......",
        ".....kkmmkk.....",
        ".....kmMmMk.....",
        "......kmmk......",
        "......krMk......",
        "......kmmk......",
        "......kMMk......",
        ".......kk.......",
    ],
    "muecke": [
        "................",
        ".....kkkkk......",
        "....kFffffk.....",
        "...kFFfffffk....",
        "..kFfffkffffk...",
        "..kfffkkkfffOk..",
        ".kffkfkkkfkffOk.",
        ".kffkkkkkkkffOk.",
        ".kfffkkkkkfffOk.",
        ".kfffkfkfkffOOk.",
        "..kfffffffffOk..",
        "..kOffffffOOk...",
        "...kOOOOOOOk....",
        "....kkkkkkk.....",
        "................",
        "................",
    ],
    "ring": [
        "................",
        "................",
        "................",
        ".....kkkkkk.....",
        "....khhyyyyk....",
        "...khkkkkkkyk...",
        "..khk......kYk..",
        "..kyk......kYk..",
        "..kyk......kYk..",
        "..kyk......kYk..",
        "...kyk....kYk...",
        "....kyYYYYYk....",
        ".....kkkkkk.....",
        "................",
        "................",
        "................",
    ],
    "zeitkondensator": [
        "kkkkkkkkkkkkkkkk",
        "kmmmmmmmmmmmmmMk",
        "kmkkkkkkkkkkkkMk",
        "kmkwkxxxxxxkwkMk",
        "kmkxtkxxxxktxkMk",
        "kmkxxtkxxktxxkMk",
        "kmkxxxtkktxxxkMk",
        "kmkxxxxttxxxxkMk",
        "kmkxxxxttxxxxkMk",
        "kmkxxxxttxxxxkMk",
        "kmkxxxxttxxxxkMk",
        "kmkxxxxwwxxxxkMk",
        "kmkkkkkkkkkkkkMk",
        "kmmmmmmrmmrmmmMk",
        "kMMMMMMMMMMMMMMk",
        "kkkkkkkkkkkkkkkk",
    ],
    "goetze": [
        ".....kkkkkk.....",
        "....khhhhhyk....",
        "...khkkhhkkyk...",
        "...khwkhhwkyk...",
        "...khhhhhhhyk...",
        "....khkkkkyk....",
        ".....khhhyk.....",
        "...kkkhhhykkk...",
        "..khhkhhhykyYk..",
        "..khk.khhyk.kYk.",
        "..kk..khhyk..kk.",
        "......khkyk.....",
        "......khkyk.....",
        ".....kkkkkkk....",
        "....keeeeeEEk...",
        "....kkkkkkkkk...",
    ],
    "kuchen": [
        ".......kk.......",
        ".......kfk......",
        "......kFk.......",
        ".......kk.......",
        ".......kwk......",
        ".......kpk......",
        "...kkkkkpkkkk...",
        "..kwwwwwwwwwwk..",
        "..kwpwwpwwwpwk..",
        "..kpwppwpppwpk..",
        "..kccccccccCCk..",
        "..kpppppppppPk..",
        "..kccccccccCCk..",
        "..kCCCCCCCCCCk..",
        "..kkkkkkkkkkkk..",
        "................",
    ],
    "zeitkabine": [
        ".......kk.......",
        "......kFFk......",
        ".....kkkkkk.....",
        "....kSSSSSSk....",
        "...kSssssssSk...",
        "...kSwkswksSk...",
        "...kSwkswksSk...",
        "...kSkksskkSk...",
        "...kSssssssSk...",
        "...kSskssksSk...",
        "...kSskssksSk...",
        "...kSssssssSk...",
        "...kSskssksSk...",
        "...kSskssksSk...",
        "...kSssssssSk...",
        "..kkkkkkkkkkkk..",
    ],
}

TEIL3_CRATE = [
    "kkkkkkkkkkkk",
    "kddddddddDDk",
    "kDDDDDDDDDDk",
    "kddoooooddDk",
    "kddddddoddDk",
    "kDDDDDDoDDDk",
    "kddoooooddDk",
    "kddddddoddDk",
    "kDDDDDDoDDDk",
    "kddoooooddDk",
    "kddddddddDDk",
    "kkkkkkkkkkkk",
]


def art(rows):
    assert all(len(r) <= 16 for r in rows) and len(rows) <= 16, rows
    img = blank(16, 16)
    a = g(rows, **EXTRA)
    img.alpha_composite(a, ((16 - a.width) // 2, 16 - a.height))
    return img


def teil3():
    img = blank(16, 16)
    img.alpha_composite(g(TEIL3_CRATE, **EXTRA), (0, 4))
    # Brecheisen lehnt rechts an der Kiste
    for y in range(3, 16):
        px(img, 13, y, "outline"); px(img, 14, y, "deny" if y > 4 else "deny_hi"); px(img, 15, y, "outline")
    for (x, y, c) in ((12, 2, "outline"), (13, 2, "deny_hi"), (14, 2, "outline"), (12, 3, "deny"), (11, 3, "outline"), (11, 4, "outline")):
        px(img, x, y, c)
    return img


def zweikugeln():
    img = blank(16, 16)
    disc(img, 4.5, 10.5, 3.6, "deny")
    disc(img, 11.5, 10.5, 3.6, "sky")
    img = outline(img)
    for (x, y, c) in ((3, 8, "deny_hi"), (4, 8, "white"), (3, 9, "deny_hi"), (10, 8, "sky_hi"), (11, 8, "white"), (10, 9, "sky_hi"),
                      (6, 12, "roof"), (5, 13, "roof"), (13, 12, "sky_lo"), (12, 13, "sky_lo")):
        px(img, x, y, c)
    return img


def twinkle(img, sx, sy):
    out = img.copy()
    star4(out, sx, sy, 2, "spark")
    return out


SPARK_AT = {"frageblock": (12, 3), "holzschwert": (12, 2), "zischblock": (3, 2), "handtuch": (12, 4), "kruemelibur": (10, 6),
            "leuchtstab": (9, 2), "muecke": (5, 3), "ring": (5, 5), "zeitkondensator": (8, 7), "goetze": (6, 2), "kuchen": (8, 1),
            "zeitkabine": (8, 1), "teil3": (3, 6), "zweikugeln": (8, 7)}


def add_round12(sheets):
    imgs = {k: art(v) for k, v in CURIO_ART.items()}
    imgs["teil3"] = teil3()
    imgs["zweikugeln"] = zweikugeln()
    fr, an = [], {}
    for name, img in imgs.items():
        a = len(fr)
        alt = twinkle(img, *SPARK_AT[name])
        if name == "zeitkondensator":  # Röhren blitzen
            alt = img.copy()
            for y in range(3, 12):
                for x in range(3, 13):
                    if img.getpixel((x, y))[:3] == g(["t"]).getpixel((0, 0))[:3]:
                        px(alt, x, y, "white")
        if name == "zeitkabine":  # Lämpchen blinkt
            alt = img.copy()
            px(alt, 7, 1, "white"); px(alt, 8, 1, "white")
        if name == "leuchtstab":  # Klinge flackert heller
            alt = img.copy()
            for y in range(1, 9):
                px(alt, 8, y, "moss_hi")
        fr += [img, alt]
        an[name] = ([a, a, a, a + 1], 4)
    sheets["curio"] = sheet(fr, 16, 16, an)
