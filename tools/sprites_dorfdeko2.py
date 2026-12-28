"""Runde 31 „Lieblose Grafiken, zweite Liste“ (nur Optik, Wunsch der Person: jede Grafik mit Liebe, sofort zu erkennen,
klare Pixel-Art mit dunklem Rand, gemütlich und dunkel).

Kleinkram an den Häusern (Sheet `house_deco`, 16×16) von Hand neu gesetzt: Blumenkasten, Wäscheleine, Schild, Katze,
Schloss-Schild, Antenne, Vogelhaus, Laterne, Kürbis, Briefkasten, Efeu, Windspiel, Regentonne. Gleiche Namen, gleiche
Bildzahl, gleiche Lage im Bild (das Spiel setzt die Bilder an feste Stellen am Haus).
Läuft in make_sprites.main() nach sprites_hoehlendeko.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402
from sprites_hoehlendeko import to_img, ramp_fill  # noqa: E402


def flowerbox(v=0, snow=False):
    g = G(16, 16)
    # Kasten aus Brettern
    g.r(2, 12, 12, 4, 'w'); g.r(2, 12, 12, 1, 'W'); g.r(2, 14, 12, 1, 'v'); g.p(4, 13, 'v'); g.p(10, 13, 'v')
    g.r(1, 12, 1, 3, 'v'); g.r(14, 12, 1, 3, 'v')
    if snow:
        g.r(2, 10, 12, 2, 'm'); g.r(3, 10, 10, 1, 'e'); g.p(5, 9, 'm'); g.p(10, 9, 'm'); g.p(2, 12, 'm'); g.p(13, 12, 'm')
    else:
        g.r(3, 11, 10, 1, 'h')
        for (x, c, top) in ((4, 'p', 8), (7, 'Y', 9), (10, 't', 8), (12, 'p', 10)):
            g.p(x, top + 1, 'g'); g.p(x, top + 2, 'g')
            g.p(x, top, 'y' if c != 'Y' else 'n'); g.p(x - 1, top, c); g.p(x + 1, top, c); g.p(x, top - 1, c)
        g.p(6, 10, 'G'); g.p(9, 10, 'G'); g.p(3, 10, 'g')
    g.out()
    return g


def laundry(v=0):
    g = G(16, 16)
    # Leine mit leichtem Durchhang
    for x in range(16):
        g.p(x, 3 + (1 if 4 <= x <= 11 else 0), 'c')
    # Hemd (blau)
    g.r(2, 5, 4, 5, 'T'); g.r(1, 5, 1, 2, 'T'); g.r(6, 5, 1, 2, 'T'); g.r(2, 5, 4, 1, 't'); g.p(3, 6, 'u'); g.p(4, 7, 'u')
    # Socke (rosa)
    g.r(8, 5, 2, 4, 'p'); g.r(8, 8, 3, 1, 'p'); g.p(8, 5, 'B'); g.p(9, 5, 'B'); g.p(9, 7, 'P')
    # Handtuch (gelb, gestreift)
    g.r(12, 5, 3, 6, 'y'); g.r(12, 7, 3, 1, 'n'); g.r(12, 5, 1, 6, 'Y')
    for x in (3, 4, 8, 9, 12, 14):
        g.p(x, 4 if x < 4 or x > 11 else 4, 'W')
    g.out()
    for x in range(16):
        if g.g(x, 3 + (1 if 4 <= x <= 11 else 0)) in '.O':
            g.p(x, 3 + (1 if 4 <= x <= 11 else 0), 'c')
    return g


def sign(v=0):
    g = G(16, 16)
    g.r(7, 9, 2, 7, 'w'); g.r(7, 9, 1, 7, 'W')
    g.r(3, 4, 10, 6, 'W'); g.r(3, 6, 10, 1, 'w'); g.r(3, 8, 10, 1, 'w'); g.r(3, 4, 10, 1, 'R'); g.p(3, 4, '.'); g.p(12, 4, '.')
    # Herz-Schnitzerei
    g.p(6, 6, 'y'); g.p(7, 7, 'y'); g.p(8, 6, 'y'); g.p(7, 6, 'Y'); g.p(9, 5, 'y'); g.p(5, 5, 'y')
    g.p(4, 9, 'v'); g.p(11, 9, 'v')
    g.out()
    return g


def cat(fi):
    """Sitzende Katze auf dem Dach, der Schwanz wedelt, ab und zu blinzelt sie."""
    g = G(16, 16)
    body, hi = 'k', 'E'
    # Körper (sitzt, Blick nach links)
    g.d(8, 13, 3, 2, body)
    g.r(5, 14, 7, 2, body)
    g.d(5, 10, 2, 2, body)
    g.p(3, 8, body); g.p(4, 9, body); g.p(6, 8, body); g.p(6, 9, body)  # Ohren
    g.p(4, 8, 'p'); g.p(6, 9, 'k')
    g.p(7, 12, hi); g.p(8, 12, hi); g.p(4, 10, hi)
    blink = fi in (3, 4, 9)
    if blink:
        g.p(4, 10, 'k'); g.p(6, 10, 'k')
    else:
        g.p(4, 10, 'Z'); g.p(6, 10, 'Z')
    g.p(5, 11, 'p')
    # Schwanz: Bogen nach rechts, Spitze wandert
    tip = [(13, 10), (14, 11), (13, 11), (12, 10)][fi % 4]
    g.l(11, 14, 12, 13, body); g.l(12, 13, tip[0], tip[1] + 1, body); g.p(tip[0], tip[1], body)
    g.out()
    g.r(0, 15, 16, 1, '.')
    g.r(4, 15, 8, 1, body); g.p(4, 15, 'O'); g.p(11, 15, 'O')
    return g


def lock_sign(v=0):
    g = G(16, 16)
    g.r(7, 11, 2, 5, 'w'); g.r(7, 11, 1, 5, 'W')
    g.r(3, 3, 10, 9, 'w'); g.r(3, 3, 10, 1, 'W'); g.r(3, 3, 1, 9, 'W'); g.r(3, 7, 10, 1, 'v')
    # Schloss
    g.r(6, 7, 4, 4, 'y'); g.r(6, 7, 4, 1, 'Y'); g.p(9, 10, 'n'); g.p(7, 8, 'O'); g.p(7, 9, 'v'); g.p(8, 8, 'O')
    g.p(6, 5, 'M'); g.p(6, 6, 'M'); g.p(9, 5, 'M'); g.p(9, 6, 'M'); g.r(7, 4, 2, 1, 'm')
    g.out()
    return g


def antenna(v=0):
    g = G(16, 16)
    g.r(7, 3, 1, 13, 'M'); g.r(7, 3, 1, 13, 'm') if False else None
    for (y, w) in ((5, 5), (8, 4), (11, 3)):
        g.r(7 - w, y, 2 * w + 1, 1, 'M'); g.p(7 - w, y, 'm'); g.p(7 + w, y, 'k')
    g.r(7, 3, 1, 13, 'm'); g.r(8, 4, 1, 12, 'k')
    g.p(7, 2, 'P'); g.p(7, 1, 'p')
    g.out()
    return g


def birdhouse(v=0):
    g = G(16, 16)
    g.r(7, 11, 2, 5, 'w'); g.r(7, 11, 1, 5, 'W')
    g.r(5, 5, 6, 6, 'W'); g.r(10, 5, 1, 6, 'w'); g.r(5, 10, 6, 1, 'w')
    ramp_fill(g, [(3, 6), (8, 1), (13, 6)], 'R', 'r', 'd')
    g.d(8, 7, 1, 1, 'O'); g.p(7, 6, 'O'); g.r(7, 9, 3, 1, 'v'); g.p(10, 9, 'W')
    # Vögelchen auf dem Dach
    g.p(11, 2, 'T'); g.p(12, 2, 't'); g.p(12, 1, 'T'); g.p(13, 1, 'y')
    g.out()
    return g


def lantern(v=0):
    g = G(16, 16)
    # Halter aus der Wand
    g.r(3, 2, 8, 1, 'k'); g.p(3, 3, 'k'); g.p(4, 3, 'k'); g.r(9, 3, 1, 1, 'M')
    # Laterne
    g.r(8, 4, 3, 1, 'k'); g.r(7, 5, 5, 1, 'M')
    g.r(7, 6, 5, 4, 'k'); g.r(8, 6, 3, 4, 'y'); g.r(8, 6, 2, 2, 'Y'); g.p(9, 8, 'Y')
    g.r(7, 10, 5, 1, 'M'); g.p(9, 11, 'k')
    g.out()
    return g


def pumpkin(v=0):
    g = G(16, 16)
    g.d(8, 11, 4, 3, 'f', lambda x, y: 'F' if x < -1 and y < 0 else 'x' if x > 2 or y > 2 else 'f')
    for x in (6, 10):
        for y in range(9, 14):
            g.p(x, y, 'x')
    g.p(5, 9, 'F'); g.p(8, 9, 'F')
    g.r(8, 6, 1, 2, 'h'); g.p(9, 6, 'g'); g.p(10, 6, 'G'); g.p(10, 7, 'g')
    g.out()
    return g


def mailbox(v=0):
    g = G(16, 16)
    g.r(7, 9, 2, 7, 'w'); g.r(7, 9, 1, 7, 'W')
    g.r(4, 4, 9, 5, 'T'); g.r(5, 3, 7, 1, 'T'); g.r(5, 3, 7, 1, 't'); g.r(4, 4, 9, 1, 't'); g.r(4, 8, 9, 1, 'u')
    g.r(4, 5, 1, 3, 'u'); g.r(5, 6, 3, 1, 'u')
    g.r(13, 2, 1, 5, 'k'); g.r(12, 1, 2, 2, 'P'); g.p(12, 1, 'p')
    g.out()
    return g


def ivy(v=0):
    g = G(16, 16)
    stems = [(5, 0, 14), (12, 3, 11)]
    for (x, y0, y1) in stems:
        for y in range(y0, y1 + 1):
            xx = x + (1 if (y // 4) % 2 else 0)
            g.p(xx, y, 'h')
            if y % 4 == 2:
                sd = -1 if (y // 4 + x) % 2 else 1
                g.p(xx + sd, y, 'g'); g.p(xx + sd * 2, y, 'g'); g.p(xx + sd, y - 1, 'G'); g.p(xx + sd * 2, y - 1, 'g')
    g.out(ch='H')
    return g


def chime(fi):
    """Windspiel: Holzleiste, vier Röhrchen schwingen leicht, in der Mitte die Klöppel-Scheibe."""
    g = G(16, 16)
    g.r(4, 2, 9, 1, 'W'); g.r(4, 3, 9, 1, 'w'); g.p(8, 1, 'k'); g.p(8, 0, 'k')
    sw = [0, 1, 0, -1][fi]
    for n, (x, L) in enumerate(((5, 5), (7, 7), (9, 6), (11, 4))):
        d = sw if n % 2 == 0 else -sw
        for y in range(4, 4 + L):
            xx = x + (d if y > 6 else 0)
            g.p(xx, y, 'm' if y < 4 + L - 1 else 'M')
    g.p(8, 7, 'k'); g.r(7 + sw, 8, 3, 1, 'y'); g.p(8 + sw, 9, 'n')
    g.out()
    return g


def rainbarrel(v=0):
    g = G(16, 16)
    g.r(5, 7, 6, 9, 'w'); g.r(5, 7, 2, 9, 'W'); g.r(10, 8, 1, 8, 'v')
    for y in (9, 13):
        g.r(5, y, 6, 1, 'M'); g.p(5, y, 'm')
    g.r(5, 7, 6, 1, 'T'); g.r(6, 7, 3, 1, 't')
    # Rinne von oben
    g.r(9, 3, 2, 3, 'M'); g.p(9, 3, 'm'); g.p(10, 6, 't')
    g.out()
    return g


DRAW = {
    'deco_flowerbox': lambda f: flowerbox(),
    'deco_flowerbox_snow': lambda f: flowerbox(snow=True),
    'deco_laundry': laundry,
    'deco_sign': sign,
    'deco_cat': cat,
    'lock_sign': lock_sign,
    'deco_antenna': antenna,
    'deco_birdhouse': birdhouse,
    'deco_lantern': lantern,
    'deco_pumpkin': pumpkin,
    'deco_mailbox': mailbox,
    'deco_ivy': ivy,
    'deco_chime': chime,
    'deco_rainbarrel': rainbarrel,
}


def frames(kind, n):
    return [to_img(DRAW[kind](k)) for k in range(n)]


def add_dorfdeko2(sheets):
    if 'house_deco' not in sheets:
        return
    img, fw, fh, anims = sheets['house_deco']
    img = img.copy()
    cols = img.width // fw
    for kind in DRAW:
        a = anims.get(kind)
        if not a:
            continue
        new = frames(kind, len(a['frames']))
        for k, f in enumerate(a['frames']):
            x, y = (f % cols) * fw, (f // cols) * fh
            img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
            img.paste(new[k], (x, y), new[k])
    sheets['house_deco'] = (img, fw, fh, anims)
    add_surface2(sheets)


# ---------------------------------------------------------------- Boden-Deko der Oberwelt (surface_deco, je Biom 1..5/6)
from sprites_hoehlendeko import prism, tuft as _tuft, RAMPS  # noqa: E402


def _recolor(g, m):
    for row in g.a:
        for i, ch in enumerate(row):
            row[i] = m.get(ch, ch)
    return g


def s_flower(petal='a', center='y', tall=6):
    g = G(16, 16)
    x, top = 8, 15 - tall
    g.r(x, top + 2, 1, 15 - top - 1, 'g'); g.p(x - 1, 13, 'G'); g.p(x - 2, 12, 'g'); g.p(x + 1, 12, 'g')
    for (dx, dy) in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        g.p(x + dx, top + dy, petal)
    g.p(x - 1, top - 1, 'A'); g.p(x, top, center)
    g.out()
    return g


def s_mushroom(spots=True):
    g = G(16, 16)
    g.r(7, 11, 2, 5, 'b'); g.p(7, 11, 'B'); g.p(8, 14, 'c')
    g.d(8, 10, 3, 1, 'a', lambda x, y: 'A' if y < 0 and x < 0 else 'a' if y < 1 else 'q')
    g.r(5, 11, 7, 1, 'q')
    if spots:
        g.p(6, 9, 'B'); g.p(9, 9, 'B'); g.p(8, 10, 'B')
    g.out()
    return g


def s_stone(cap=None, gem=False):
    g = G(16, 16)
    g.d(8, 14, 3, 1, 'a', lambda x, y: 'A' if y < 0 and x < 1 else 'a' if x < 2 else 'q')
    g.r(5, 15, 7, 1, 'q'); g.p(6, 13, 'A')
    if cap:
        g.r(6, 12, 5, 1, 'e'); g.p(7, 12, 'B'); g.p(5, 13, 'e')
    if gem:
        g.p(10, 13, 't'); g.p(10, 12, 'z')
    g.d(12, 15, 1, 0, 'q', lambda x, y: 'a' if x < 0 else 'q')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(5, 15, 9, 1, 'q'); g.p(6, 15, 'a')
    return g


def s_leaves():
    g = G(16, 16)
    g.d(8, 14, 4, 1, 'f', lambda x, y: 'F' if (x + y) % 3 == 0 else 'x' if (x * 7 + y) % 4 == 0 else 'f')
    g.p(6, 12, 'y'); g.p(9, 12, 'x'); g.p(8, 11, 'f'); g.p(11, 13, 'n')
    g.out()
    return g


def s_sunflower():
    g = G(16, 16)
    g.r(8, 9, 1, 7, 'g'); g.p(7, 12, 'G'); g.p(6, 11, 'g'); g.p(9, 13, 'g'); g.p(10, 12, 'G')
    for (dx, dy) in ((-1, -1), (0, -2), (1, -1), (-2, 0), (2, 0), (-1, 1), (0, 2), (1, 1)):
        g.p(8 + dx, 7 + dy, 'Y' if dy < 0 else 'y')
    g.p(8, 7, 'w'); g.p(7, 7, 'v'); g.p(9, 7, 'v'); g.p(8, 6, 'W'); g.p(8, 8, 'v')
    g.out()
    return g


def s_snowdrift():
    g = G(16, 16)
    g.d(8, 15, 5, 2, 'm', lambda x, y: 'e' if y < -1 else 'm' if x < 3 else 'E')
    g.p(6, 13, 'B'); g.p(7, 13, 'e')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(3, 15, 11, 1, 'E'); g.r(4, 15, 4, 1, 'm')
    return g


def s_fir():
    g = G(16, 16)
    g.r(8, 13, 1, 3, 'w')
    for (y, w) in ((7, 1), (9, 2), (11, 3), (12, 4)):
        g.r(8 - w, y, 2 * w + 1, 1, 'h'); g.r(8 - w, y, w, 1, 'g')
    g.p(8, 6, 'g'); g.p(7, 9, 'e'); g.p(6, 11, 'e'); g.p(9, 7, 'e'); g.p(10, 11, 'm'); g.p(5, 12, 'e')
    g.out()
    return g


def s_cactus():
    g = G(16, 16)
    g.r(7, 6, 3, 10, 'g'); g.r(7, 6, 1, 10, 'G'); g.r(9, 7, 1, 9, 'h')
    g.r(4, 9, 3, 1, 'g'); g.r(4, 7, 1, 3, 'g'); g.p(4, 7, 'G')
    g.r(10, 11, 2, 1, 'g'); g.r(11, 8, 1, 4, 'h'); g.p(11, 8, 'g')
    g.p(8, 5, 'p'); g.p(7, 5, 'P'); g.p(9, 5, 'P')
    g.out()
    return g


def s_shrub():
    g = G(16, 16)
    for (x0, y0, x1, y1) in ((8, 15, 5, 10), (8, 15, 11, 9), (8, 15, 8, 8), (7, 13, 4, 12), (9, 12, 12, 12)):
        g.l(x0, y0, x1, y1, 'w')
    g.p(8, 7, 'Y'); g.p(8, 6, 'y'); g.p(11, 8, 'y'); g.p(5, 9, 'n')
    g.out()
    return g


def s_bone():
    g = G(16, 16)
    g.r(5, 14, 6, 1, 'B'); g.r(5, 15, 6, 1, 'b')
    for x in (4, 11):
        g.p(x, 13, 'B'); g.p(x, 14, 'b'); g.p(x + (1 if x < 8 else -1) * 0, 15, 'c')
        g.p(x + (-1 if x < 8 else 1), 14, 'B'); g.p(x + (-1 if x < 8 else 1), 15, 'b')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(3, 15, 10, 1, 'b'); g.p(3, 15, 'O'); g.p(12, 15, 'O')
    return g


def s_shell():
    g = G(16, 16)
    for k in range(-3, 4):
        h = 4 - abs(k) // 2
        for y in range(h):
            g.p(8 + k, 15 - y, 'p' if (k + 3) % 2 else 'B')
    g.r(7, 15, 3, 1, 'P')
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(4, 15, 9, 1, 'P'); g.p(4, 15, 'O'); g.p(12, 15, 'O')
    return g


def s_starfish():
    g = G(16, 16)
    for (x, y) in ((8, 10), (8, 11), (8, 12), (5, 12), (6, 12), (7, 13), (9, 13), (10, 12), (11, 12), (8, 13), (7, 14), (6, 15),
                   (9, 14), (10, 15), (7, 12), (9, 12), (8, 14)):
        g.p(x, y, 'f')
    for (x, y) in ((8, 10), (5, 12), (8, 12)):
        g.p(x, y, 'F')
    for (x, y) in ((9, 14), (10, 15), (11, 12)):
        g.p(x, y, 'x')
    g.out()
    return g


def s_crystals():
    g = G(16, 16)
    prism(g, 8, 15, 8, 3, 0); prism(g, 5, 15, 5, 2, -1); prism(g, 11, 15, 4, 2, 1)
    g.out()
    g.r(0, 15, 16, 1, '.'); g.r(4, 15, 9, 1, 'q')
    return g


def surface(name):
    T = {'G': 'J', 'g': 'j', 'h': 'H'}  # Wiesen-Grün wie das Dorf
    D = {'G': '#c0b060', 'g': '#9a8a44', 'h': '#5e5230'}
    tal = {1: (lambda: _recolor(s_flower(), T), 'lila'), 2: (lambda: _recolor(s_flower(), T), 'pink'),
           3: (lambda: _recolor(_tuft(0), T), 'lila'), 4: (lambda: s_mushroom(), 'rot'), 5: (lambda: s_stone(), 'stein'),
           6: (lambda: _recolor(s_flower(), T), 'blau')}
    herbst = {1: (s_leaves, 'lila'), 2: (lambda: pumpkin(), 'lila'), 3: (lambda: s_mushroom(False), 'orange'),
              4: (lambda: _recolor(_tuft(0), {'G': 'y', 'g': 'n', 'h': 'w'}), 'lila'), 5: (s_sunflower, 'lila'),
              6: (lambda: s_stone(), 'stein')}
    winter = {1: (s_snowdrift, 'lila'), 2: (lambda: _recolor(s_flower(), {'g': 'T', 'G': 't'}), 'eis'),
              3: (lambda: s_stone(cap=True), 'stein'), 4: (s_fir, 'lila'),
              5: (lambda: _recolor(_tuft(0), {'G': 'e', 'g': 'm', 'h': 'E'}), 'lila')}
    wueste = {1: (s_cactus, 'lila'), 2: (s_shrub, 'lila'), 3: (lambda: _recolor(_tuft(0), {'G': 'y', 'g': 'n', 'h': 'w'}), 'lila'),
              4: (s_bone, 'lila'), 5: (lambda: s_stone(), 'rot')}
    kueste = {1: (s_shell, 'lila'), 2: (s_starfish, 'lila'), 3: (lambda: _recolor(_tuft(0), T), 'lila'),
              4: (lambda: s_stone(), 'blau'), 5: (lambda: _recolor(s_flower('e', 'y'), T), 'eis')}
    kristall = {1: (s_crystals, 'teal'), 2: (s_crystals, 'lila'), 3: (lambda: s_mushroom(False), 'teal'),
                4: (lambda: s_stone(gem=True), 'obsidian'), 5: (lambda: _recolor(_tuft(0), {'G': 'A', 'g': 'a', 'h': 'q'}), 'lila')}
    biome, n = name.rsplit('_', 1)
    tab = {'tal': tal, 'herbst': herbst, 'winter': winter, 'wueste': wueste, 'kueste': kueste, 'kristall': kristall}.get(biome)
    if not tab or int(n) not in tab:
        return None
    fn, ramp = tab[int(n)]
    return to_img(fn(), ramp)


def add_surface2(sheets):
    if 'surface_deco' not in sheets:
        return
    img, fw, fh, anims = sheets['surface_deco']
    img = img.copy()
    cols = img.width // fw
    for kind, a in anims.items():
        im = surface(kind)
        if im is None:
            continue
        for f in a['frames']:
            x, y = (f % cols) * fw, (f // cols) * fh
            img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
            img.paste(im, (x, y), im)
    sheets['surface_deco'] = (img, fw, fh, anims)
