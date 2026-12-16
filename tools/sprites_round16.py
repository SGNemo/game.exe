"""Runde 11 Grafik "Nur Optik": echte Sprites fuer Dinge, die bisher im Code gezeichnet wurden.

- peg_kind (10x10): Nagel-Arten je Nagel-Level (PEG_KINDS in src/data/plinkofun.ts). Jede Stufe hat ihre
  eigene Form: Lv 1 Nieten (Kupfer/Bronze/Holz), Lv 2 Schrauben/Muttern (Silber/Eisen/Zinn),
  Lv 3 gefasste Knoepfe mit Rahmen (Gold/Rotgold/Messing), Lv 4 geschliffene Edelsteine mit Schein,
  Lv 5 lebendige Kristalle/Sterne/Regenbogen/Nebel. Je Art <id> (Animation) und <id>_lit (Treffer).
- peg: blitz / blitz_lit (Blitz-Nagel, Typ 8).
- ball: schatz (Schatz-Kugel), komet / komet_hot (Kometen-Kugel, ab 3 Treffern heiss).
- balloon (16x32): Gluecks-Ballon in 5 Farben, schaukelt.
- bin_bonus (16x16): gold (Muenzstapel ueber dem Goldfach), mystery (?-Geschenk ueber dem ?-Fach).
- ui_icons: gear und eigene Upgrade-Icons up_sternpeg, up_blitzpeg, up_schatzball, up_kometball, up_binevent
  (je auch _glow).
- pack: *_regen (Regenbogen-Pack als echtes Sprite statt Farbfilter).
"""
import colorsys
import math

from PIL import Image

from make_sprites import strip, halo
from sprites_round1 import blank, frames_of, append
from sprites_round7 import sheet


# ---------------------------------------------------------------- Farb-Helfer
def hx(c, a=255):
    c = c.lstrip("#")
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), a)


def mixc(a, b, t):
    a, b = hx(a) if isinstance(a, str) else a, hx(b) if isinstance(b, str) else b
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3)) + (255,)


def P(img, x, y, c, a=255):
    if 0 <= x < img.width and 0 <= y < img.height:
        col = hx(c, a) if isinstance(c, str) else (c[:3] + (a,))
        if a < 255:
            base = Image.new("RGBA", (1, 1), img.getpixel((x, y)))
            base.alpha_composite(Image.new("RGBA", (1, 1), col))
            col = base.getpixel((0, 0))
        img.putpixel((x, y), col)


def ramp(hi, md, lo):
    return {"h": hi, "m": md, "l": lo}


OUTL = "#120c1c"


def shaded_disc(img, cx, cy, r, hi, md, lo, spec="#ffffff", outline=True):
    """Runde Pixel-Scheibe: Licht oben links, Schatten unten rechts, 1 px Umriss."""
    inside = set()
    for y in range(img.height):
        for x in range(img.width):
            dx, dy = x + .5 - cx, y + .5 - cy
            if dx * dx + dy * dy <= r * r:
                inside.add((x, y))
                l = (-dx - dy) / (r * 1.4)
                P(img, x, y, hi if l > .35 else lo if l < -.3 else md)
    if outline:
        for (x, y) in list(inside):
            for (ax, ay) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + ax, y + ay) not in inside and 0 <= x + ax < img.width and 0 <= y + ay < img.height:
                    if img.getpixel((x + ax, y + ay))[3] == 0:
                        P(img, x + ax, y + ay, OUTL)
    if spec:
        P(img, int(cx - r * .45), int(cy - r * .5), spec)
    return inside


def glow_ring(img, col, r0, r1, a=70, cx=5, cy=5):
    """Weicher Schein hinter dem Nagel (nur in leere Pixel)."""
    for y in range(img.height):
        for x in range(img.width):
            d = math.hypot(x + .5 - cx, y + .5 - cy)
            if r0 <= d <= r1 and img.getpixel((x, y))[3] == 0:
                P(img, x, y, col, int(.6 * a * (1 - (d - r0) / (r1 - r0 + .01)) + 10))


def brighten(img, t=.45):
    out = img.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = p[x, y]
            if a > 200 and (r, g, b) != hx(OUTL)[:3]:
                p[x, y] = (int(r + (255 - r) * t), int(g + (255 - g) * t), int(b + (255 - b) * t), a)
    return out


# ---------------------------------------------------------------- Nagel-Arten (10x10, Mitte 5,5)
C = 5.0


def peg_rivet(hi, md, lo, dot):
    """Lv 1: Niete mit Mittelpunkt."""
    img = blank(10, 10)
    shaded_disc(img, C, C, 3.0, hi, md, lo)
    P(img, 5, 5, dot); P(img, 4, 4, hi)
    return img


def peg_bronze():
    img = blank(10, 10)
    shaded_disc(img, C, C, 3.0, "#e8b070", "#c8874a", "#7a4a20")
    for (x, y) in ((4, 3), (5, 3), (6, 4), (6, 5), (5, 6), (4, 6), (3, 5), (3, 4)):
        P(img, x, y, "#9a6030")
    P(img, 4, 4, "#ffe0b0")
    return img


def peg_wood():
    img = blank(10, 10)
    shaded_disc(img, C, C, 3.0, "#e0b888", "#c89a68", "#6a4a2a", spec=None)
    for x in range(3, 7):
        P(img, x, 4, "#9a7048")
    for x in range(4, 7):
        P(img, x, 6, "#9a7048")
    P(img, 5, 5, "#6a4a2a")
    return img


def peg_silver():
    img = blank(10, 10)
    shaded_disc(img, C, C, 3.1, "#ffffff", "#d0d8ea", "#7a86a0", spec=None)
    P(img, 3, 3, "#ffffff"); P(img, 4, 3, "#ffffff"); P(img, 3, 4, "#ffffff")
    P(img, 6, 6, "#5a6680")
    return img


def peg_iron():
    """Schraube mit Kreuzschlitz."""
    img = blank(10, 10)
    shaded_disc(img, C, C, 3.1, "#c8d4e8", "#8a9ab4", "#4a5670", spec=None)
    for d in (-1, 0, 1):
        P(img, 5 + d, 5, "#2a3048")
        P(img, 5, 5 + d, "#2a3048")
    P(img, 3, 3, "#e8f0ff")
    return img


def peg_zinn():
    """Sechskant-Mutter mit Loch."""
    img = blank(10, 10)
    rows = ["..kkkk..", ".kHHmmk.", "kHmmmmlk", "kHmkkmlk", "kmmkkmlk", "kmmmmllk", ".kmllll.", "..kkkk.."]
    key = {"k": OUTL, "H": "#f0f0e0", "m": "#c8c8b4", "l": "#7a7a6a"}
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in key:
                P(img, x + 1, y + 1, key[ch])
    P(img, 4, 4, "#3a3a30"); P(img, 5, 4, "#3a3a30"); P(img, 4, 5, "#3a3a30"); P(img, 5, 5, "#5a5a4a")
    return img


def peg_framed(hi, md, lo, ring_hi, ring_lo, style):
    """Lv 3: Knopf in einer Fassung (Rahmen)."""
    img = blank(10, 10)
    # Fassung: Ring r 4.3 mit Umriss
    shaded_disc(img, C, C, 4.1, ring_hi, ring_hi, ring_lo, spec=None)
    # Rille zwischen Fassung und Knopf
    for y in range(10):
        for x in range(10):
            d = math.hypot(x + .5 - C, y + .5 - C)
            if 2.6 < d <= 3.1:
                P(img, x, y, "#3a2410")
    shaded_disc(img, C, C, 2.6, hi, md, lo, outline=False, spec=None)
    P(img, 4, 4, "#ffffff")
    if style == "beads":
        for (x, y) in ((5, 1), (8, 5), (4, 8), (1, 4)):
            P(img, x, y, "#ffffff")
    elif style == "teeth":
        for (x, y) in ((2, 2), (7, 2), (7, 7), (2, 7)):
            P(img, x, y, ring_lo)
    else:
        P(img, 2, 3, "#ffffff"); P(img, 3, 2, "#ffffff")
    return img


GEM_SHAPES = {
    # Smaragd: Treppenschliff (Achteck, laenglich)
    "smaragd": ["..kkkkk...", ".kHHhhmk..", "kHhhhmmmk.", "kHhmmmmlk.", "khmmmmllk.", "kmmmmllLk.", ".kmllLLk..", "..kkkkk..."],
    # Saphir: runder Brillant
    "saphir": ["...kkkk...", "..kHhhmk..", ".kHhHmmmk.", "kHhhmmmmlk", "kmhmmmmllk", "kmmmmlllLk", ".kmmllLLk.", "..kkkkkk.."],
    # Rubin: Herz
    "rubin": [".kk..kk..", "kHhk.kmk.", "kHhhkmmlk", "khhmmmmlk", ".kmmmmlk.", "..kmmlk..", "...kLk...", "....k...."],
    # Amethyst: Kristall-Spitze
    "amethyst": ["...kk....", "..kHhk...", "..kHmk.k.", ".kHhmlkhk", ".khmmlkmk", "kHhmmlkml", "khmmmllLk", ".kkkkkkk."],
}


def peg_gem(name, hi, md, lo, glow, f):
    img = blank(10, 10)
    glow_ring(img, glow, 3.2, 5.2, 80)
    rows = GEM_SHAPES[name]
    key = {"k": OUTL, "H": "#ffffff", "h": hi, "m": md, "l": lo, "L": mixc(lo, "#000000", .35)}
    oy = (10 - len(rows)) // 2
    ox = 1 if name != "rubin" else 1
    pts = []
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in key:
                P(img, x + ox, y + oy, key[ch])
                if ch in "hm":
                    pts.append((x + ox, y + oy))
    # Glanz wandert ueber die Facetten
    if pts:
        pts.sort(key=lambda p: p[0] + p[1])
        k = pts[min(len(pts) - 1, (f * len(pts)) // 4)]
        P(img, k[0], k[1], "#ffffff")
    return img


def peg_crystal(f):
    """Lv 5 Kristall: heller Rhombus mit kreisendem Funkeln."""
    img = blank(10, 10)
    glow_ring(img, "#8af4ff", 2.8, 5.4, 100)
    rows = ["....k....", "...kHk...", "..kHhmk..", ".kHhhmmk.", "kHhhmmmlk", ".khmmmlk.", "..kmmlk..", "...klk...", "....k...."]
    key = {"k": OUTL, "H": "#ffffff", "h": "#d8fcff", "m": "#8af4ff", "l": "#3a9ab8"}
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in key:
                P(img, x + 1, y + 1, key[ch])
    sp = [(1, 1), (8, 1), (8, 8), (1, 8)][f % 4]
    P(img, *sp, "#ffffff")
    for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        P(img, sp[0] + dx, sp[1] + dy, "#c8faff", 160)
    return img


def peg_star(f):
    """Lv 5 Sternen-Nagel: kleiner Stern, pulsiert."""
    img = blank(10, 10)
    glow_ring(img, "#fff3a0", 2.5, 4.6 + (f % 2) * .8, 90 + 30 * (f % 2))
    rows = ["....k....", "...kHk...", "kkkkhkkkk", "kHhhhhmlk", ".khhmmlk.", "..khmmk..", ".khmkmlk.", ".kmk.klk.", ".kk...kk."]
    key = {"k": OUTL, "H": "#ffffff", "h": "#fff8c8", "m": "#ffe066", "l": "#c89a2a"}
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in key:
                P(img, x + 1, y + 1, key[ch])
    if f in (1, 2):
        P(img, 5, 4, "#ffffff")
    return img


RAIN = ["#ff6b6b", "#ffb36a", "#ffe66a", "#7dff9a", "#6fc8ff", "#c08aff"]


def peg_rainbow(f):
    """Lv 5 Regenbogen: Kugel mit wandernden Farbstreifen."""
    img = blank(10, 10)
    glow_ring(img, RAIN[f % 6], 3.4, 5.2, 90)
    ins = shaded_disc(img, C, C, 3.4, "#ffffff", "#ffffff", "#ffffff", spec=None)
    for (x, y) in ins:
        band = int((x + y + f) // 1.5) % 6
        c = RAIN[band]
        l = (-(x + .5 - C) - (y + .5 - C)) / 4.8
        P(img, x, y, mixc(c, "#ffffff", .35) if l > .35 else mixc(c, "#000000", .25) if l < -.3 else hx(c))
    P(img, 3, 3, "#ffffff")
    return img


def peg_nebula(f):
    """Lv 5 Nebel: lila Kugel mit kreisendem Wirbel."""
    img = blank(10, 10)
    glow_ring(img, "#e08aff", 3.4, 5.3, 85)
    ins = shaded_disc(img, C, C, 3.4, "#f0b8ff", "#b05ae0", "#5a2a8a", spec=None)
    a0 = f * math.pi / 3
    for i in range(7):
        a = a0 + i * .55
        rr = .6 + i * .38
        x, y = int(C + math.cos(a) * rr), int(C + math.sin(a) * rr)
        if (x, y) in ins:
            P(img, x, y, "#ffffff" if i < 2 else "#ffc8f0")
    return img


# Reihenfolge = PEG_KINDS in src/data/plinkofun.ts (id = Name klein)
def peg_kinds():
    still = {
        "kupfer": peg_rivet("#ffc090", "#e08a50", "#8a4a28", "#6a3018"),
        "bronze": peg_bronze(),
        "holz": peg_wood(),
        "silber": peg_silver(),
        "eisen": peg_iron(),
        "zinn": peg_zinn(),
        "gold": peg_framed("#fff2b0", "#ffd25a", "#c8901a", "#fff2b0", "#b0801a", "plain"),
        "rotgold": peg_framed("#ffd8c8", "#ffa080", "#c06040", "#ffe0d0", "#b06a40", "beads"),
        "messing": peg_framed("#fff0b0", "#e8c060", "#a07a20", "#f0d890", "#8a6a20", "teeth"),
    }
    gems = {"smaragd": ("#b8ffd0", "#4cff8c", "#1a9a4a", "#4cff8c"),
            "saphir": ("#c8d8ff", "#5a8cff", "#2a3ea8", "#5a8cff"),
            "rubin": ("#ffc8d0", "#ff4a6a", "#a81a3a", "#ff4a6a"),
            "amethyst": ("#ecd0ff", "#c07aff", "#6a2ab0", "#c07aff")}
    anim = {}
    for n, img in still.items():
        anim[n] = ([img], 1)
    for n, (hi, md, lo, gl) in gems.items():
        anim[n] = ([peg_gem(n, hi, md, lo, gl, f) for f in range(4)], 3)
    anim["kristall"] = ([peg_crystal(f) for f in range(4)], 4)
    anim["sternen"] = ([peg_star(f) for f in range(4)], 4)
    anim["regenbogen"] = ([peg_rainbow(f) for f in range(6)], 8)
    anim["nebel"] = ([peg_nebula(f) for f in range(6)], 6)
    fr, an = [], {}
    for n, (frames, fps) in anim.items():
        an[n] = (range(len(fr), len(fr) + len(frames)), fps)
        fr += frames
        lit = brighten(frames[0], .3)
        glow_ring(lit, "#ffffff", 3.6, 5.4, 90)
        an[n + "_lit"] = ([len(fr)], 1)
        fr.append(lit)
    return sheet(fr, 10, 10, an)


# ---------------------------------------------------------------- Blitz-Nagel (6x6)
def peg_blitz(lit):
    img = blank(6, 6)
    shaded_disc(img, 3, 3, 2.4, "#d8f4ff", "#5ab8ff" if not lit else "#a8e4ff", "#2a5aa8", spec=None, outline=False)
    for (x, y) in ((0, 1), (0, 2), (0, 3), (0, 4), (5, 1), (5, 2), (5, 3), (5, 4), (1, 0), (2, 0), (3, 0), (4, 0),
                   (1, 5), (2, 5), (3, 5), (4, 5)):
        if img.getpixel((x, y))[3] == 0:
            P(img, x, y, OUTL)
    bolt = "#fff6a0" if not lit else "#ffffff"
    for (x, y) in ((3, 1), (2, 2), (3, 2), (2, 3), (3, 3), (2, 4)):
        P(img, x, y, bolt)
    return img


# ---------------------------------------------------------------- Kugeln (8x8)
def ball_schatz(f):
    img = blank(8, 8)
    ins = shaded_disc(img, 4, 4, 3.4, "#fff2b0", "#ffc83a", "#a86a10", spec=None)
    # Schatz-Band mit rotem Edelstein
    for x in range(1, 7):
        if (x, 4) in ins:
            P(img, x, 4, "#8a4a10")
    P(img, 4, 4, "#ff4a6a"); P(img, 3, 4, "#ff8a9a"); P(img, 4, 3, "#ffc8d0")
    sp = [(2, 2), (5, 2), (5, 5), (2, 5)][f]
    P(img, sp[0], sp[1], "#ffffff")
    return img


def ball_komet(f, hot):
    img = blank(8, 8)
    hi, md, lo = ("#ffffff", "#fff0a0", "#ffb030") if hot else ("#ffe08a", "#ff7a3c", "#b02a10")
    ins = shaded_disc(img, 4, 4, 3.3, hi, md, lo, spec=None)
    # glimmende Risse, flackern
    cr = [((2, 4), (3, 5), (5, 3)), ((3, 3), (4, 5), (5, 4)), ((2, 3), (4, 4), (5, 5)), ((3, 4), (4, 3), (5, 5))][f]
    for (x, y) in cr:
        if (x, y) in ins:
            P(img, x, y, "#ffffff" if hot else "#ffe066")
    # kleine Flammenzungen am Rand
    fl = [(1, 1), (6, 1), (0, 4), (7, 3)][f]
    P(img, fl[0], fl[1], "#ffd060" if hot else "#ff9a3c", 200)
    return img


# ---------------------------------------------------------------- Ballon (16x32, Koerper-Mitte bei 8,16)
BALLOONS = {"rot": ("#ffb0c0", "#ff6b8a", "#b02a4a"), "blau": ("#c8ecff", "#7dc8ff", "#2a6ab0"),
            "gelb": ("#fff6c0", "#ffe066", "#b08a1a"), "gruen": ("#d8ffc8", "#9dff8a", "#3a9a3a"),
            "lila": ("#f0d0ff", "#d08aff", "#7a3ab0")}


def balloon(cols, f):
    hi, md, lo = cols
    img = blank(16, 32)
    sq = (0, 1, 0, -1)[f]
    cx, cy = 8, 16
    ins = set()
    for y in range(32):
        for x in range(16):
            dx, dy = (x + .5 - cx) / (6.6 - sq * .3), (y + .5 - cy) / (7.4 + sq * .3)
            if dy < 0:
                dy *= .92
            if dx * dx + dy * dy <= 1:
                ins.add((x, y))
                l = -dx * .7 - dy * .7
                P(img, x, y, hi if l > .45 else lo if l < -.35 else md)
    for (x, y) in list(ins):
        for (ax, ay) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + ax, y + ay) not in ins and img.getpixel((x + ax, y + ay))[3] == 0:
                P(img, x + ax, y + ay, OUTL)
    bot = max(y for (_, y) in ins)
    # Knoten
    P(img, 7, bot + 1, lo); P(img, 8, bot + 1, lo); P(img, 8, bot + 2, md)
    # Glanzpunkt
    P(img, 5, 11, "#ffffff"); P(img, 5, 12, "#ffffff"); P(img, 6, 11, "#ffffff")
    # Fragezeichen
    q = ["kkk", "..k", ".k.", "...", ".k."]
    for y, r in enumerate(q):
        for x, ch in enumerate(r):
            if ch == "k":
                P(img, 8 + x - 1, 13 + y, "#2a1a44")
    # Schnur schlaengelt
    for k in range(bot + 3, 32):
        sx = 8 + round(math.sin((k + f * 2) * .8) * .8)
        P(img, sx, k, "#d8d0f0")
    return img


# ---------------------------------------------------------------- Fach-Ueberraschungen (16x16)
def bin_gold(f):
    """Muenzstapel: zwei Tuerme und eine liegende Muenze obenauf, Funkeln wandert."""
    img = blank(16, 16)
    dy = (0, -1, -1, 0)[f]

    def coin(x, y):
        # flache Muenze 6x3 von der Seite
        for xx in range(x + 1, x + 5):
            P(img, xx, y - 1, OUTL); P(img, xx, y + 2, OUTL)
        P(img, x, y, OUTL); P(img, x, y + 1, OUTL); P(img, x + 5, y, OUTL); P(img, x + 5, y + 1, OUTL)
        for xx in range(x + 1, x + 5):
            P(img, xx, y, "#fff2b0" if xx == x + 1 else "#ffd25a")
            P(img, xx, y + 1, "#c8901a")
    for k in range(3):
        coin(2, 12 - k * 2 + dy)
    for k in range(2):
        coin(8, 12 - k * 2 + dy)
    coin(5, 6 + dy)
    sp = [(4, 3), (12, 6), (13, 11), (1, 7)][f]
    P(img, *sp, "#ffffff")
    for (ax, ay) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        P(img, sp[0] + ax, sp[1] + ay, "#ffe066", 170)
    return img


def bin_mystery(f):
    img = blank(16, 16)
    dy = (0, -1, -1, 0)[f]
    # Geschenk-Box mit Schleife
    for y in range(6, 14):
        for x in range(3, 13):
            edge = x in (3, 12) or y in (6, 13)
            P(img, x, y + dy, OUTL if edge else ("#d8a8ff" if x < 6 else "#a060e0" if x < 11 else "#6a2ab0"))
    for y in range(7, 13):
        P(img, 7, y + dy, "#ffe066"); P(img, 8, y + dy, "#c8a030")
    for x in range(4, 12):
        P(img, x, 9 + dy, "#ffe066")
    for (x, y) in ((5, 4), (6, 5), (9, 5), (10, 4), (6, 4), (9, 4)):
        P(img, x, y + dy, "#ffe066")
    P(img, 7, 5 + dy, OUTL); P(img, 8, 5 + dy, OUTL)
    if f in (1, 2):
        P(img, 13, 3, "#ffffff"); P(img, 2, 5, "#f0d0ff")
    return img


# ---------------------------------------------------------------- UI-Icons (12x12)
def icon_frame(draw):
    img = blank(12, 12)
    draw(img)
    g = img.crop(img.getbbox())
    out = blank(12, 12)
    out.alpha_composite(g, ((12 - g.width) // 2, (12 - g.height) // 2))
    return out, g


def ic_gear(img):
    for y in range(12):
        for x in range(12):
            dx, dy = x + .5 - 6, y + .5 - 6
            d, a = math.hypot(dx, dy), math.atan2(dy, dx)
            tooth = math.cos(a * 8) > .3
            if d <= (5.2 if tooth else 4.0):
                P(img, x, y, OUTL if d > (4.4 if tooth else 3.3) else ("#e0d8f0" if dx + dy < -1 else "#9a90b8" if dx + dy < 2 else "#6a6088"))
            if d <= 1.6:
                P(img, x, y, OUTL)


def ic_star_peg(img):
    pk = peg_star(0)
    img.alpha_composite(pk.resize((10, 10)), (1, 1))


def ic_blitz(img):
    for y in range(12):
        for x in range(12):
            d = math.hypot(x + .5 - 6, y + .5 - 6)
            if d <= 5:
                P(img, x, y, OUTL if d > 4.1 else "#5ab8ff" if x + y > 11 else "#a8e4ff")
    for (x, y) in ((6, 2), (5, 3), (6, 3), (4, 4), (5, 4), (4, 5), (5, 5), (6, 5), (7, 5), (6, 6), (7, 6), (6, 7), (5, 8), (5, 9)):
        P(img, x, y, "#fff6a0")


def big_ball(draw_small):
    def d(img):
        small = draw_small(0)
        img.alpha_composite(small.resize((12, 12), Image.NEAREST), (0, 0))
    return d


def ic_balloon(img):
    b = balloon(BALLOONS["rot"], 0).crop((1, 8, 15, 32))
    b = b.resize((7, 12), Image.NEAREST)
    img.alpha_composite(b, (0, 0))
    b2 = balloon(BALLOONS["blau"], 1).crop((1, 8, 15, 32)).resize((7, 12), Image.NEAREST)
    img.alpha_composite(b2, (5, 0))


ICONS = {"gear": (ic_gear, "#e0d8f0"), "up_sternpeg": (ic_star_peg, "#fff3a0"), "up_blitzpeg": (ic_blitz, "#8fd8ff"),
         "up_schatzball": (big_ball(ball_schatz), "#ffd25a"),
         "up_kometball": (big_ball(lambda f: ball_komet(f, False)), "#ff7a3c"),
         "up_binevent": (ic_balloon, "#ff8ab0")}


def add_icons(sheets):
    anims = sheets["ui_icons"][3]
    fr, rel = [], {}
    for name, (draw, glow) in ICONS.items():
        assert name not in anims, name
        img, g = icon_frame(draw)
        rel[name] = ([len(fr)], 1)
        fr.append(img)
        gl = halo(g, "white", .7, 1)
        # Leuchtfarbe einfaerben
        r, gg, b, _ = hx(glow)
        p = gl.load()
        for y in range(gl.height):
            for x in range(gl.width):
                if 0 < p[x, y][3] < 255:
                    p[x, y] = (r, gg, b, p[x, y][3])
        im2 = blank(12, 12)
        im2.alpha_composite(gl, ((12 - gl.width) // 2, (12 - gl.height) // 2))
        rel[name + "_glow"] = ([len(fr)], 1)
        fr.append(im2)
    append(sheets, "ui_icons", fr, rel)


# ---------------------------------------------------------------- Regenbogen-Pack
def rainbowize(img, shift):
    """Holo-Pack in Regenbogen-Streifen umfaerben: Helligkeit bleibt, Farbton laeuft diagonal."""
    out = img.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = p[x, y]
            if a < 10:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < .2 or v < .25:
                continue
            h2 = ((x + y) / 64.0 + shift) % 1
            r2, g2, b2 = colorsys.hsv_to_rgb(h2, min(1, s * 1.1 + .15), v)
            p[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
    return out


def add_regen_pack(sheets):
    img, fw, fh, anims = sheets["pack"]
    frames = frames_of(img, fw)
    new, rel = [], {}
    for name, a in list(anims.items()):
        if not name.endswith("_holo"):
            continue
        base = name[:-5] + "_regen"
        idx = []
        for i, fi in enumerate(a["frames"]):
            idx.append(len(new))
            new.append(rainbowize(frames[fi], i / max(1, len(a["frames"]))))
        rel[base] = (idx, a["fps"])
    append(sheets, "pack", new, rel)


# ---------------------------------------------------------------- Einstieg
def add_round16(sheets):
    sheets["peg_kind"] = peg_kinds()
    append(sheets, "peg", [peg_blitz(False), peg_blitz(True)], {"blitz": ([0], 1), "blitz_lit": ([1], 1)})
    append(sheets, "ball", [ball_schatz(f) for f in range(4)] + [ball_komet(f, False) for f in range(4)]
           + [ball_komet(f, True) for f in range(4)],
           {"schatz": (range(0, 4), 6), "komet": (range(4, 8), 10), "komet_hot": (range(8, 12), 12)})
    fr, an = [], {}
    for n, cols in BALLOONS.items():
        an[n] = (range(len(fr), len(fr) + 4), 3)
        fr += [balloon(cols, f) for f in range(4)]
    sheets["balloon"] = sheet(fr, 16, 32, an)
    sheets["bin_bonus"] = sheet([bin_gold(f) for f in range(4)] + [bin_mystery(f) for f in range(4)], 16, 16,
                                {"gold": (range(0, 4), 5), "mystery": (range(4, 8), 5)})
    add_icons(sheets)
    add_regen_pack(sheets)


if __name__ == "__main__":
    # Vorschau ohne das ganze Spiel: nur die neuen Sheets
    sh = {}
    sh["peg_kind"] = peg_kinds()
    fr = [b for n, c in BALLOONS.items() for b in [balloon(c, 0)]]
    sc = 8
    img = sh["peg_kind"][0]
    img.resize((img.width * sc, img.height * sc), Image.NEAREST).save("/tmp/peg_kind.png")
    s2 = strip(fr + [bin_gold(0), bin_mystery(0)] if False else fr)
    s2.resize((s2.width * sc, s2.height * sc), Image.NEAREST).save("/tmp/balloon.png")
