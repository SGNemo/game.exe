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


# ---------------- Runde 10: neue Kuriositäten und Fortsetzungen ----------------
CURIO_ART_R10 = {
    "rastfeuer": [
        ".......kk.......",
        "......kaAk......",
        "......kaAk......",
        "......kaAk......",
        "......kaAk......",
        ".....kkaAkk.....",
        "....kmmkkmmk....",
        "......kdk.......",
        "..k...kdk..k....",
        ".kfk.kfdFk.kfk..",
        ".kFfkfFdfFkfFk..",
        "kfFFffFkFfffFfk.",
        "kffFFfffffFFffk.",
        "kkeeekkeekkeeekk",
        "keEeeEeeEeeEeEek",
        "kkkkkkkkkkkkkkkk",
    ],
    "viererstein": [
        ".w..w....w...w..",
        "...w...w....w...",
        "................",
        "kkkkkkkkkkkkk",
        "kwtkwtkwtkwtk",
        "kttkttkttkttk",
        "ktTktTktTktTk",
        "kkkkkkkkkkkkk",
    ],
    "monolith": [
        ".....kkkkkk.....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        ".....kvnnnxk....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        ".....knnnnxk....",
        "..kkkknnnnxkkk..",
        ".keEeknnnnxkeEk.",
        "kkkkkkkkkkkkkkkk",
    ],
    "mondrad": [
        "..........kk....",
        ".....kk..kFkk...",
        "....kkkk.kkkk...",
        ".....kk...kk....",
        "....kkkkkkkk....",
        "...kkkk..k......",
        "..kkk.kkkkk.kk..",
        ".k...k....k..k..",
        "k.....k..k....k.",
        "k.....k..k....k.",
        ".k...k....k..k..",
        "..kkk......kk...",
    ],
    "planwagen": [
        "....kkkkkkk.....",
        "..kkaaaaaaakk...",
        ".kaAaaAaaaAak...",
        ".kaAaaAaaaAaak..",
        "kaaAaaAaaaAaaak.",
        "kAAAAAAAAAAAAAk.",
        "kkkkkkkkkkkkkkk.",
        "kdddddddddddddkk",
        "kDDDDDDDDDDDDDk.",
        ".kkkk.....kkkk..",
        "kmMmmk...kmMmmk.",
        "kMkkMk...kMkkMk.",
        ".kmmk.....kmmk..",
    ],
    "seehand": [
        ".......kk.......",
        "......kaAk......",
        "......kaAk......",
        "......kaAk......",
        "......kaAk......",
        "....kkkaAkkk....",
        "....kyyyyyyk....",
        ".....kkhykk.....",
        ".....kttttk.....",
        "....ktttttTk....",
        "....kttTtTtk....",
        ".....ktttTk.....",
        ".....ktttTk.....",
        ".ksssksssTksssk.",
        "ksSssssSsssssSsk",
        "kkkkkkkkkkkkkkkk",
    ],
    "atemhelm": [
        ".............kk.",
        "....kkkkkk..kRk.",
        "...knnnnnnk.kRk.",
        "..knnxnnnnnkkrk.",
        "..knnnnnnnnkkrk.",
        ".knnkkkknnnnkrk.",
        ".knkMMkkMMknkrk.",
        ".knkkkxxkkknkrk.",
        "..knnkmmknnkkrk.",
        ".knnkmMMmknnkrk.",
        "knnnkmmmmknnnkk.",
        "knnkkkkkkkknnk..",
        "kkkk......kkkk..",
    ],
    "schicksalsglut": [
        ".....kkkkkk.....",
        "....kyyhhyyk....",
        "...kyk....kyk...",
        "...khk....kyk...",
        "...kyk....kYk...",
        "....kyyYYyyk....",
        ".....kkkkkk.....",
        "..k.fk..kf..k...",
        ".kfkFfkkfFkfk...",
        "kfFfFFffFFfFfk..",
        "kFFrFFrrFFrFFk..",
        "krRrrRrrRrrRrk..",
        "kkkkkkkkkkkkkk..",
    ],
}


def fangkugel():
    img = blank(16, 16)
    disc(img, 7.5, 9.5, 6.0, "deny")
    for y in range(10, 16):
        for x in range(16):
            if img.getpixel((x, y))[3]:
                px(img, x, y, "pale_hi")
    img = outline(img)
    for x in range(1, 15):
        if img.getpixel((x, 9))[3]:
            px(img, x, 9, "outline")
    for (x, y, c) in ((6, 8, "outline"), (7, 8, "outline"), (8, 8, "outline"), (9, 8, "outline"),
                      (6, 10, "outline"), (7, 10, "outline"), (8, 10, "outline"), (9, 10, "outline"),
                      (5, 9, "outline"), (10, 9, "outline"), (6, 9, "white"), (7, 9, "white"), (8, 9, "white"), (9, 9, "pale"),
                      (4, 6, "deny_hi"), (5, 5, "white"), (4, 5, "deny_hi")):
        px(img, x, y, c)
    return img


def mampfkreis(open_mouth):
    img = blank(16, 16)
    disc(img, 7.5, 8.5, 6.0, "gold")
    if open_mouth:  # Mund nach rechts: Keil ausschneiden
        for y in range(16):
            for x in range(16):
                dx, dy = x - 7.5, y - 8.5
                if dx > 0 and abs(dy) < dx * 0.75:
                    img.putpixel((x, y), (0, 0, 0, 0))
    img = outline(img)
    px(img, 7, 5, "outline")
    px(img, 4, 6, "gold_hi"); px(img, 5, 5, "gold_hi")
    return img


def teil3b():
    img = teil3()
    # frischer Zettel vorne drauf
    for y in range(8, 13):
        for x in range(3, 9):
            px(img, x, y, "pale_hi" if (x + y) % 5 else "pale")
    for x in range(3, 9):
        px(img, x, 7, "outline"); px(img, x, 13, "outline")
    for y in range(7, 14):
        px(img, 2, y, "outline"); px(img, 9, y, "outline")
    for (x, y) in ((4, 9), (5, 9), (6, 9), (4, 11), (5, 11), (7, 11)):
        px(img, x, y, "stone")
    return img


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
            "zeitkabine": (8, 1), "teil3": (3, 6), "zweikugeln": (8, 7),
            "rastfeuer": (7, 1), "fangkugel": (5, 5), "viererstein": (6, 9), "monolith": (8, 3), "mondrad": (11, 2),
            "planwagen": (6, 4), "seehand": (7, 1), "atemhelm": (13, 1), "schicksalsglut": (8, 2), "teil3b": (3, 6)}


def add_round12(sheets):
    imgs = {k: art(v) for k, v in CURIO_ART.items()}
    imgs["teil3"] = teil3()
    imgs["zweikugeln"] = zweikugeln()
    imgs.update({k: art(v) for k, v in CURIO_ART_R10.items()})
    imgs["fangkugel"] = fangkugel()
    imgs["teil3b"] = teil3b()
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
    # Gefräßiger Kreis: Mund auf, zu (eigener Takt)
    a = len(fr)
    fr += [mampfkreis(True), mampfkreis(False)]
    an["mampfkreis"] = ([a, a + 1], 6)
    sheets["curio"] = sheet(fr, 16, 16, an)
