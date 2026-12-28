"""Runde 38: neue Kuriositäten (Easter Eggs) fürs Sheet `curio` (16x16, gleicher Stil: klare Pixel, dunkler Rand).

Gemalt ohne Rand, der Umriss kommt automatisch (outline). Innere Linien (Augen, Mund) setzt `k` selbst.
Wird aus sprites_round12.add_round12 aufgerufen (r38_imgs). Neue Kuriosität = Eintrag in ART + SPARK.
Nur eigene Bilder, Anspielungen stehen in src/data/curios.ts im Kommentar.
"""
from sprites_round1 import blank, outline
from sprites_round10 import g

# Farb-Schlüssel wie ICON_KEY (k Umriss, w weiß, y/Y/h Gold, m/M Metall, d/D Holz, g/G Moos, s/S Himmel, t/T Türkis,
# p/P Pink, r/R Rot, o/O Ton, f/F Fackel, c/C Teig, e/E Stein, a/A Hell) plus:
KEYS = {"x": "stone_dk", "n": "obs", "b": "stone_lo", "u": "choco", "l": "sky_hi", "q": "obs_hi", "z": "magma",
        "i": "spark", "j": "deny_hi"}

ART = {
    # Arbeitsmütze (wer zu oft angepikst wird)
    "arbeitsmuetze": [
        "................",
        "................",
        "................",
        "................",
        "......hhhh......",
        "....hhyyyyyy....",
        "...hyyyyyyyyY...",
        "...hyyyYYyyyY...",
        "..hyyyyYyyyyyY..",
        "..yyyyyYyyyyyY..",
        "..yyyyyYyyyyYY..",
        ".YYYYYYYYYYYYYY.",
        "YddddddddddddddY",
        ".DDDDDDDDDDDDDD.",
        "................",
    ],
    # Goldenes Ticket in einer Schokoladentafel
    "goldticket": [
        "................",
        "................",
        "........hhhhh...",
        ".......hyyyyyh..",
        "......hyykykyY..",
        ".....hyyyyyyY...",
        "....uuyykyyY....",
        "...uucuuyYYu....",
        "..uucuuuuuucu...",
        ".uucuuuuuucuuu..",
        ".ukkuucuucuuuu..",
        ".uuuucuucuuuku..",
        "..uucuucuuuuu...",
        "...uuuuuuuuu....",
        "................",
    ],
    # Holzschlitten mit einer kleinen Rose
    "schlitten": [
        "................",
        "................",
        "................",
        "................",
        ".........rr.....",
        "........rRrr....",
        "........rrr.....",
        ".........g......",
        "...dddddddddddd.",
        "..dDdDdDdDdDdDd.",
        "..DDDDDDDDDDDDD.",
        "...m.....m...m..",
        "...m.....m...m..",
        "mmmmmmmmmmmmmmm.",
        ".MMMMMMMMMMMMMm.",
    ],
    # Weißes Kaninchen mit Taschenuhr
    "eilhase": [
        ".....aa.aa......",
        ".....aj.aj......",
        ".....aj.aj......",
        ".....aa.aa......",
        "....aaaaaaa.....",
        "....akaaaka.....",
        "....aaajaaa.....",
        ".....aaaaa......",
        "....rrrrrrr.....",
        "...arrrrrrra....",
        "...arrhhhrra....",
        "....rhyyyhr.....",
        "....ahykyha.....",
        "....aahhha......",
        "....aa...aa.....",
    ],
    # Katze aus Gebäck mit Regenbogen
    "sternkatze": [
        "................",
        "................",
        "................",
        "................",
        "rrrr..jjjjjj....",
        "ffffjjpjppjj.ee.",
        "yyyyjpjppjjjeeee",
        "ggggjjppjpjjekek",
        "ssssjpjjppjjeeee",
        "vvvvjjjjjjjjeppe",
        "......e.e..e.e..",
        "................",
    ],
    # Leuchtnase (Winterfest)
    "leuchtnase": [
        "................",
        ".d.d........d.d.",
        ".dd.d......d.dd.",
        "..dddd....dddd..",
        "....dd....dd....",
        "....cccccccc....",
        "...cccccccccc...",
        "...cckcccckcc...",
        "...cccccccccc...",
        "....cCcccccC....",
        ".....CCrrCC.....",
        ".....CrRjrC.....",
        "......Crrr......",
        "................",
    ],
    # Glücksschwein mit Kleeblatt (Neujahr)
    "gluecksschwein": [
        "................",
        "................",
        "........gg......",
        ".......gGgg.....",
        "...jj..gggG.....",
        "..jjjjjjjgj.jj..",
        ".jjjjjjjjjjjjPj.",
        ".jjkjjjjjjjjjjj.",
        "jjjjjjjjjjjjjjjj",
        "jPPjjjjjjjjjjjj.",
        "jkPkjjjjjjjjjjj.",
        ".jjjjjjjjjjjjP..",
        "..PP..PPPP..PP..",
        "..PP..P..P..PP..",
        "................",
    ],
    # Papierfisch (1. April)
    "papierfisch": [
        "................",
        "................",
        "................",
        "................",
        "......aaaaa.....",
        "....aaAaAaaaa.aa",
        "..aaaAaaAaaaaaaA",
        ".akaaaAaaAaaaAaA",
        "..aaaAaaAaaaaaaA",
        "....aaAaAaaaa.aa",
        "......aaaaa.....",
        "................",
    ],
    # Vierblättriges Kleeblatt mit Goldtöpfchen
    "kleeblatt": [
        "................",
        "...gg.gg........",
        "..ggggggg.......",
        "..gGgggGg.......",
        "...gggggg.......",
        "..gggGggg.......",
        "..ggggggg.......",
        "...gg.Ggg.......",
        "......G...hyh...",
        "......G..hyhyh..",
        "......G..nnnnn..",
        "......G..nqnnn..",
        ".....GG..nqnnn..",
        "..........nnn...",
        "................",
    ],
    # Springender Frosch (Schalttag)
    "schaltfrosch": [
        "................",
        "................",
        "....gg..gg......",
        "...gwkggwkg.....",
        "...gggggggg.....",
        "..ggGGGGGGgg....",
        "..ggggggggggg...",
        "...gggggggggGg..",
        "...GGgggggGGgg..",
        "..GG.GGGGG..GGg.",
        ".GG..........GG.",
        "GG............G.",
        "................",
    ],
    # Großer Kürbis mit freundlichem Gesicht (31. Oktober)
    "grosserkuerbis": [
        "................",
        "................",
        ".......G........",
        "......Gg........",
        "....ooofooo.....",
        "..ooofooofooo...",
        ".oofooooofoooo..",
        ".offkkoofkkoOo..",
        ".offFkoofFkoOo..",
        ".ooffooooffoOo..",
        ".ookFkkkkFkoOo..",
        ".oofkFFFFkooOo..",
        "..OoffooffoOO...",
        "...OOOOOOOOO....",
        "................",
    ],
    # Schwarze Katze (Freitag, der 13.)
    "schwarzekatze": [
        "................",
        "...q...q........",
        "..qq..qq........",
        "..qqqqqq........",
        "..qhqqhq........",
        "..qqqjqq....q...",
        "...qqqq......q..",
        "...qqqqq.....q..",
        "..qqqqqqqqq..q..",
        "..qqqqqqqqqq.q..",
        "..qqqqqqqqqqqq..",
        "..qq.qq..qq.qq..",
        "..qq.qq..qq.qq..",
        "................",
    ],
}


def mondrakete():
    """Mond mit einer kleinen Rakete im Auge."""
    rows = [
        "................",
        "..........r.....",
        "....aaaa.rmm....",
        "..aaaaaaarmmm...",
        ".aaAaaaammmM....",
        ".aaaaaaamMMk....",
        "aaAAaaakkkaa....",
        "aaAAaaaakaaa....",
        "aaaaaaaaaaaa....",
        "aaaaaaaaakaa....",
        ".aaaAaakkaaa....",
        ".aaaaaaaaaaA....",
        "..aaaaaaaaA.....",
        "....aaaaAA......",
        "................",
    ]
    return paint(rows, dx=2)


def paint(rows, dx=None):
    a = g(rows, **KEYS)
    img = blank(16, 16)
    img.alpha_composite(a, ((16 - a.width) // 2 if dx is None else dx, 16 - a.height))
    return outline(img)


# Wo das kleine Glitzern sitzt (x, y)
SPARK = {"arbeitsmuetze": (11, 5), "goldticket": (12, 3), "schlitten": (10, 4), "eilhase": (10, 11), "sternkatze": (2, 4),
         "leuchtnase": (9, 11), "gluecksschwein": (10, 3), "papierfisch": (13, 5), "kleeblatt": (12, 9),
         "schaltfrosch": (5, 3), "grosserkuerbis": (9, 5), "schwarzekatze": (4, 4), "mondrakete": (11, 2)}


def r38_imgs():
    imgs = {k: paint(v) for k, v in ART.items()}
    imgs["mondrakete"] = mondrakete()
    return imgs
