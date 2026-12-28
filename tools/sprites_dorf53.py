"""Runde 53 (Stil vereinheitlichen, Paket 2 „Dorf und Tiergarten“): nur Optik, gleiche Namen, Größen und Bildzahl.

- `ruhig`: grelle Gebäude ruhiger (Kartenladen türkis, Bäckerei rosa, Wunschbrunnen weiß, weißer Turm = Haus-Stil h),
  über feste Farb-Tabellen je Gebäude; das Detail bleibt Pixel für Pixel gleich. Der weiße Turm bekommt dazu
  Mauerwerk statt glatter Fläche.
- `zoo_rand`: dunkler Rand um Hintergrund-Bild, Zaun, Tor und Schild des Tiergartens; Wunsch-Bläschen in Creme statt Weiß.
- `spot`: Vogelscheuche am Hochbeet (`garden_patch`) und Maibaum (`maypole`) im Sheet `env_spot` neu gemalt.
- `kurios`: zwei Fundstücke im Sheet `curio` als eigene Parodie (`frageblock` = goldener Honigkeks-Block mit „?“,
  `fangkugel` = rot-helle Pilzkugel mit Band und Keks-Knopf) statt fast 1:1-Kopien.

Läuft in `make_sprites.py` ganz am Schluss. Ohne Argument erneuert es nur die eigenen Sheets in assets/.
Mit Bild-Pfad als Argument: Vergleich alt/neu.
"""
import math
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from mal47 import Bild, OUT, hsh, hx, ramp  # noqa: E402

ROT = (18, 12, 28, 255)   # #120c1c
CREME = '#fff2c8'

# ------------------------------------------------------------------ Hilfen


def frames_of(sheets, name, anim):
    img, fw, fh, anims = sheets[name]
    a = anims.get(anim)
    if not a:
        return []
    fr = a['frames'] if isinstance(a, dict) else a[0]
    return [(img, fw, fh, f) for f in sorted(set(fr))]


def map_frame(img, fw, fh, f, table, texture=None):
    cols = img.width // fw
    ox, oy = (f % cols) * fw, (f // cols) * fh
    p = img.load()
    n = 0
    for y in range(fh):
        for x in range(fw):
            c = p[ox + x, oy + y]
            if c[3] == 0:
                continue
            key = '#%02x%02x%02x' % c[:3]
            if key in table:
                new = table[key]
                if texture:
                    new = texture(x, y, key, new) or new
                p[ox + x, oy + y] = hx(new, c[3])
                n += 1
    return n


# ------------------------------------------------------------------ ruhigere Farben

# Kartenladen: Türkis gedämpft (Holzverschalung bleibt), lila Dach etwas weniger grell
CARD = {
    '#3ff0dc': '#3f8f88', '#1aa0b0': '#27626a', '#c4fff8': '#86b8aa',
    '#bd6bff': '#9c6ad0', '#ecc4ff': '#c6a8d8',
}
# Bäckerei: Bonbon-Rosa wird warmer Rosen-Putz, Weiß wird Creme
BAKE = {
    '#ffc6ec': '#cc929a', '#f6ecff': '#e6d4c0', '#ff4fb4': '#c8587a',
}
# Wunschbrunnen: weiße Steine werden heller Lila-Stein
WELL = {
    '#dcd2ee': '#9a8eae', '#a497c4': '#6c6088', '#fbf6ff': '#bcb0c8',
}
# Weißer Turm (Haus-Stil h): Mauerwerk aus ruhigem Lila-Stein
TOWER = {
    '#e6ccff': '#a693b8', '#f6ecff': '#c4b6d0', '#a98ad6': '#77678f',
}


def tower_tex(x, y, key, new):
    """Mauerwerk: Fugen alle 4 Zeilen, versetzte Stoßfugen, ein paar helle/dunkle Steine."""
    if key != '#e6ccff':
        return None
    row = y // 4
    if y % 4 == 3:
        return '#86769c'
    if (x + (row % 2) * 4) % 8 == 0:
        return '#86769c'
    r = hsh(x // 8 + row * 7, row, 53)
    if r < .18:
        return '#9886ac'
    if r > .86:
        return '#b4a4c4'
    if hsh(x, y, 9) < .05:
        return '#8a7aa0'
    return None


def bake_tex(x, y, key, new):
    """Putz mit etwas Körnung statt glatter Fläche."""
    if key != '#ffc6ec':
        return None
    r = hsh(x, y, 31)
    return '#bc848e' if r < .10 else '#d8a2a6' if r > .93 else None


def ruhig(sheets):
    n = 0
    for sh in ('env', 'env_detail', 'env_grand', 'env_pracht', 'env_wide'):
        if sh not in sheets:
            continue
        for anim, table, tex in (('cardshop', CARD, None), ('cardshop_dark', CARD, None),
                                 ('bakery', BAKE, bake_tex), ('bakery_dark', BAKE, bake_tex),
                                 ('wishwell', WELL, None)):
            for (img, fw, fh, f) in frames_of(sheets, sh, anim):
                n += map_frame(img, fw, fh, f, table, tex)
    for sh in ('house_parts2', 'house_parts'):
        if sh not in sheets:
            continue
        for part in ('base', 'mid', 'roof'):
            for suf in ('', '_dark'):
                for (img, fw, fh, f) in frames_of(sheets, sh, 'house_%s_h%s' % (part, suf)):
                    n += map_frame(img, fw, fh, f, TOWER, tower_tex)
    return n


# ------------------------------------------------------------------ Tiergarten: Rand

def outline_frame(img, fw, fh, f, keep_bottom=False):
    cols = img.width // fw
    ox, oy = (f % cols) * fw, (f // cols) * fh
    p = img.load()
    q = img.crop((ox, oy, ox + fw, oy + fh)).load()
    for y in range(fh):
        for x in range(fw):
            if q[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, b = x + dx, y + dy
                if 0 <= a < fw and 0 <= b < fh and q[a, b][3] > 200:
                    c = q[a, b]
                    if c[0] + c[1] + c[2] < 120:
                        continue            # schon dunkel genug, kein doppelter Rand
                    if keep_bottom and dy == -1 and b == fh - 1:
                        continue
                    p[ox + x, oy + y] = ROT
                    break


def zoo_rand(sheets):
    if 'zoo_bg' in sheets:
        img, fw, fh, anims = sheets['zoo_bg']
        for f in range(img.width // fw):
            outline_frame(img, fw, fh, f)
    for anim in ('fence', 'gate', 'sign'):
        for (img, fw, fh, f) in frames_of(sheets, 'zoo_props', anim):
            outline_frame(img, fw, fh, f)
    if 'zoo_care' in sheets:
        img, fw, fh, anims = sheets['zoo_care']
        for a in anims:
            if not a.startswith('wish_'):
                continue
            for (im, w, h, f) in frames_of(sheets, 'zoo_care', a):
                cols = im.width // w
                p = im.load()
                for y in range(h):
                    for x in range(w):
                        c = p[(f % cols) * w + x, y]
                        if c[3] and min(c[:3]) > 225:
                            p[(f % cols) * w + x, y] = hx('#ecdcb8' if y > 1 else CREME, c[3])


# ------------------------------------------------------------------ Vogelscheuche und Maibaum (32x48)

SW, SH, SCX, SG = 32, 48, 16, 47
HOLZ = ramp('#2e1a16', '#4a2c20', '#6a4028', '#8a5a34', '#a8743e', '#c69458')
ERDE = ramp('#1e1218', '#2e1c1c', '#422a22', '#5a3a2a')
STROH = ramp('#5a3c1a', '#8a6428', '#b48a34', '#d6ae4a', '#f0d27a')
JUTE = ramp('#4a3424', '#6e5034', '#92704a', '#b49064', '#cfae80')
HEMD = ramp('#1c2440', '#2a3a62', '#3c5488', '#5674aa', '#7c96c4')
FLICK = ramp('#5a1e2a', '#8a2e3a', '#b24a4a', '#d2705a')
HUT = ramp('#24161a', '#3c2622', '#58382a', '#74503a', '#906a4a')
KOHL = ramp('#173a24', '#22553a', '#2f7448', '#4a945a', '#78b872')
KUERB = ramp('#5a2410', '#8a3c14', '#c0601e', '#e08a2e', '#f4b45a')
STEIN = ramp('#2a2236', '#3e344e', '#564a66', '#706480', '#8c809a')
GRAS = ramp('#1a3a26', '#285a34', '#3a7a40', '#5a9a4a')
BAND = [ramp('#5a1a2a', '#922a3e', '#c4485a', '#e2727a'), ramp('#5a4a1a', '#8a7228', '#c4a03a', '#e8c860'),
        ramp('#1a3a4a', '#28607a', '#3a86a8', '#6ab0cc'), ramp('#3a1a5a', '#5a2a86', '#7a44b0', '#a070d0')]
BLUME = ['#e2727a', '#f0d27a', '#9cc8e8', '#e8a8d8', '#fff2c8']


def plank_bed(b, x0, x1, y0, y1):
    """Hochbeet aus Brettern mit Maserung und Nägeln, Erde oben."""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            band = (y - y0) // 3
            t = 3 if (y - y0) % 3 == 0 else 2
            if (y - y0) % 3 == 2:
                t = 1
            if hsh(x // 3, band, 7) < .25 and (y - y0) % 3 == 1:
                t = 2 if t == 3 else 1          # Maserung
            if x in (x0, x1):
                t = max(1, t - 1)
            b.px(x, y, HOLZ[t + 1 if x < x0 + 2 else t])
    for x in (x0 + 1, x1 - 1):
        for y in range(y0 + 1, y1, 3):
            b.px(x, y, '#c8c0b8')
    for x in range(x0 + 1, x1):
        b.px(x, y0 - 1, ERDE[2 if hsh(x, 1) < .5 else 3])
        b.px(x, y0, ERDE[1])


def scarecrow(f):
    b = Bild(SW, SH)
    sway = [0, 1, 0, -1][f]
    sx = 11
    # Pfahl und Querholz
    for y in range(SG - 30, SG - 6):
        b.px(sx, y, HOLZ[3]); b.px(sx + 1, y, HOLZ[2])
    # Hemd (Körper)
    for y in range(SG - 26, SG - 15):
        for x in range(sx - 4, sx + 6):
            t = 3 if x < sx else 2
            if x == sx - 4:
                t = 4
            if x == sx + 5:
                t = 1
            if (y - (SG - 26)) % 4 == 3 and hsh(x, y, 3) < .5:
                t = max(0, t - 1)               # Falten
            b.px(x, y, HEMD[t])
    # Flicken und Knöpfe, Gürtelstrick
    for (x, y) in ((sx + 2, SG - 23), (sx + 3, SG - 23), (sx + 2, SG - 22), (sx + 3, SG - 22)):
        b.px(x, y, FLICK[2 if y == SG - 23 else 1])
    b.px(sx + 2, SG - 22, FLICK[3])
    for y in (SG - 24, SG - 21):
        b.px(sx, y, JUTE[4])
    for x in range(sx - 4, sx + 6):
        b.px(x, SG - 17, STROH[2] if x % 2 else STROH[1])
    # Arme mit Stroh-Händen (wippen)
    for x in range(sx - 10, sx + 12):
        if sx - 4 <= x <= sx + 5:
            continue
        ay = SG - 25 + (sway if x < sx else -sway) * (abs(x - sx) > 7)
        b.px(x, ay, HEMD[3] if x < sx else HEMD[2]); b.px(x, ay + 1, HEMD[1])
    for d, xx in ((-1, sx - 11), (1, sx + 12)):
        ay = SG - 25 + (sway if d < 0 else -sway)
        b.px(xx, ay - 1, STROH[3]); b.px(xx, ay, STROH[4]); b.px(xx + d, ay, STROH[2]); b.px(xx, ay + 1, STROH[2]); b.px(xx + d, ay + 2, STROH[1])
    # Stroh unten aus dem Hemd
    for x in range(sx - 4, sx + 6, 2):
        b.px(x, SG - 15, STROH[3]); b.px(x + (1 if x < sx else 0), SG - 14, STROH[2])
    # Kopf: Jutesack mit Nähten und Knopfaugen
    b.blob(sx + .5, SG - 30.5, 4.2, 3.8, JUTE, e=2.2)
    for x in range(sx - 2, sx + 4):
        b.px(x, SG - 28, JUTE[1] if x % 2 else JUTE[0])      # genähter Mund
    b.px(sx - 1, SG - 31, '#120c1c'); b.px(sx + 2, SG - 31, '#120c1c')
    b.px(sx - 1, SG - 32, JUTE[4]); b.px(sx + 2, SG - 32, JUTE[4])
    for x in range(sx - 3, sx + 5):
        b.px(x, SG - 26, STROH[3] if x % 2 else STROH[2])     # Stroh-Kragen
    # Schlapphut mit Band
    for x in range(sx - 6, sx + 8):
        b.px(x, SG - 34, HUT[2] if x < sx + 4 else HUT[1])
    b.px(sx - 6, SG - 33, HUT[1]); b.px(sx + 7, SG - 35, HUT[2])
    for y in range(SG - 38, SG - 34):
        for x in range(sx - 3, sx + 5):
            b.px(x, y, HUT[3] if x < sx else HUT[2])
    for x in range(sx - 3, sx + 5):
        b.px(x, SG - 35, FLICK[1])
    b.px(sx - 2, SG - 38, HUT[4]); b.px(sx - 1, SG - 38, HUT[4])
    b.px(sx + 4, SG - 36, STROH[3])                           # Halm am Hut
    # Beet mit Kohl, Möhren, Kürbis
    plank_bed(b, 2, 29, SG - 5, SG)
    for cx in (5, 13, 21):
        b.blob(cx + .5, SG - 7.5, 2.6, 2.2, KOHL, e=1.8)
        b.px(cx, SG - 9, KOHL[4])
    for cx in (9, 17):
        b.px(cx, SG - 7, '#e08a2e'); b.px(cx, SG - 8, GRAS[2]); b.px(cx - 1, SG - 9, GRAS[3]); b.px(cx + 1, SG - 9, GRAS[2])
    b.blob(26, SG - 7.5, 2.8, 2.2, KUERB, e=1.8)
    b.px(26, SG - 10, GRAS[1]); b.px(25, SG - 8, KUERB[1])
    # Gießkanne steht rechts auf dem Beetrand (nur Bild, Wasser-Grau-Blau)
    can = ramp('#22304a', '#34486a', '#4a6a90', '#7898b8')
    for y in range(SG - 12, SG - 8):
        for x in range(27, 31):
            b.px(x, y, can[3 if x == 27 else 2 if y < SG - 10 else 1])
    b.px(26, SG - 11, can[2]); b.px(25, SG - 12, can[2]); b.px(24, SG - 12, can[3])
    b.px(28, SG - 13, can[1]); b.px(29, SG - 13, can[1])
    b.umriss()
    # Krähe landet kurz (nach dem Umriss, eigener Umriss)
    if f == 3:
        c = Bild(SW, SH)
        cx, cy = sx + 8, SG - 28
        for (x, y, k) in ((0, 0, 1), (1, 0, 2), (2, -1, 2), (3, -1, 1), (1, 1, 1), (2, 1, 0), (-1, 0, 0), (0, -1, 2)):
            c.px(cx + x, cy + y, ramp('#141020', '#241c34', '#3a2e50')[k])
        c.px(cx + 4, cy - 1, '#d6a03a'); c.px(cx + 2, cy - 2, '#120c1c')
        c.umriss()
        b.drauf(c, 0, 0)
    return b.im


def maypole(f):
    b = Bild(SW, SH)
    top, x0 = 8, SCX - 1
    # Mast (3 breit, Holz mit Licht links)
    for y in range(top, SG - 2):
        b.px(x0, y, HOLZ[4]); b.px(x0 + 1, y, HOLZ[3]); b.px(x0 + 2, y, HOLZ[2])
        if hsh(y, 2) < .15:
            b.px(x0 + 1, y, HOLZ[2])
    # Spiralbänder (zwei Farben, laufen schräg um den Mast)
    for y in range(top + 6, SG - 4):
        k = (y + f) % 8
        if k < 3:
            r = BAND[0] if (y // 8) % 2 == 0 else BAND[2]
            b.px(x0 + k, y, r[3 - k])
        elif k == 4:
            b.px(x0 + 2, y, BAND[1][1])
    # Kranz oben: grüner Ring mit Blüten
    for k in range(28):

        a = k / 28 * math.pi * 2
        x = SCX + round(math.cos(a) * 8)
        y = top + 4 + round(math.sin(a) * 2)
        b.px(x, y, GRAS[3] if math.sin(a) < 0 else GRAS[2])
        b.px(x, y + 1, GRAS[1])
        if k % 4 == 0:
            b.px(x, y - 1 if math.sin(a) < 0 else y, BLUME[(k // 4) % len(BLUME)])
    # Bänder hängen vom Kranz und wehen (Takt je Bild)
    for i, (bx, r) in enumerate(((SCX - 7, BAND[0]), (SCX - 3, BAND[1]), (SCX + 4, BAND[2]), (SCX + 8, BAND[3]))):
        for j in range(9 + (i % 2) * 3):
            wave = [0, 1, 1, 0][(j // 3 + f + i) % 4] * (1 if bx > SCX else -1)
            b.px(bx + wave + (j // 4) * (1 if bx > SCX else -1), top + 6 + j, r[3 if j < 2 else 2 if j < 7 else 1])
    # Spitze: kleiner Holzknauf mit Goldkugel
    b.blob(SCX + .5, top - 2.5, 2.2, 2.2, ramp('#5a3a10', '#8a6418', '#c49a2a', '#e8c450', '#fff2c8'))
    # Steinsockel und Gras
    for y in range(SG - 3, SG + 1):
        for x in range(SCX - 5, SCX + 7):
            t = 3 if y == SG - 3 else 2 if x < SCX + 4 else 1
            if (x + (y % 2) * 2) % 5 == 0 and y > SG - 3:
                t = 0
            b.px(x, y, STEIN[t])
    for x, c in ((SCX - 7, BLUME[0]), (SCX - 6, None), (SCX + 8, BLUME[1]), (SCX + 9, None)):
        b.px(x, SG, GRAS[1]); b.px(x, SG - 1, GRAS[2])
        if c:
            b.px(x, SG - 2, c)
    b.umriss()
    return b.im


def spot(sheets):
    if 'env_spot' not in sheets:
        return
    img, fw, fh, anims = sheets['env_spot']
    for anim, fn in (('garden_patch', scarecrow), ('maypole', maypole)):
        for i, (im, w, h, f) in enumerate(frames_of(sheets, 'env_spot', anim)):
            cols = im.width // w
            ox = (f % cols) * w
            im.paste(Image.new('RGBA', (w, h), (0, 0, 0, 0)), (ox, 0))
            im.alpha_composite(fn(i), (ox, 0))


# ------------------------------------------------------------------ Kuriositäten (16x16)

KEKS = ramp('#4a2a18', '#6e3e20', '#94582c', '#b8773c', '#d49a58', '#ecc080')
SCHOKO = ramp('#1e0e10', '#3a1c1a', '#5a2e24')
PILZ = ramp('#4a0e1a', '#7a1a26', '#a82a30', '#cc4a3e', '#e2705a')
CREMEL = ramp('#7a6a5a', '#a8967a', '#cfbe9a', '#ecdcb8', '#fff2c8')


GOLDL = ramp('#6a3c14', '#96601c', '#c48a2a', '#e2b040', '#f4cf6c', '#fff2c8')


def keksblock():
    """Hommage Fragezeichen-Block: goldener Block mit Nieten und hellem „?“. Eigener Dreh: es ist ein Honigkeks
    mit angebissener Ecke, Krümeln und einem Schokotropfen als Punkt."""
    b = Bild(16, 16)
    for y in range(1, 15):
        for x in range(1, 15):
            t = 4 if x == 1 or y == 1 else 1 if x == 14 or y == 14 else 3
            if t == 3 and x + y > 19:
                t = 2                                   # Schatten unten rechts
            if t == 3 and hsh(x, y, 8) < .10:
                t = 2                                   # Poren im Teig
            b.px(x, y, GOLDL[t])
    for (x, y) in ((3, 3), (3, 12), (12, 12)):          # Nieten (die vierte Ecke ist abgebissen)
        b.px(x, y, GOLDL[0]); b.px(x - 1, y - 1, GOLDL[5])
    q = ['.xxxx.', 'xx..xx', '....xx', '...xx.', '..xx..']
    pts = [(5 + i, 3 + j) for j, r in enumerate(q) for i, ch in enumerate(r) if ch == 'x']
    for (x, y) in pts:                                  # Schlagschatten, dann Zeichen
        b.px(x + 1, y + 1, GOLDL[0])
    for (x, y) in pts:
        b.px(x, y, CREMEL[4] if y < 6 else CREMEL[3])
    for (x, y, c) in ((7, 10, SCHOKO[2]), (8, 10, SCHOKO[1]), (7, 11, SCHOKO[1]), (8, 11, SCHOKO[0])):
        b.px(x, y, c)                                   # Punkt = Schokotropfen
    for (x, y) in ((14, 1), (13, 1), (12, 1), (14, 2), (13, 2), (14, 3), (14, 4)):
        b.p[x, y] = (0, 0, 0, 0)                        # Biss
    for (x, y) in ((11, 1), (12, 2), (12, 3), (13, 3), (13, 4)):
        b.px(x, y, GOLDL[1])                            # Bruchkante
    b.umriss()
    b.px(14, 1, GOLDL[3])                               # Krümel fliegt davon
    return b.im


def pilzkugel():
    """Hommage Fangkugel: oben rot, unten hell, dunkles Band mit Knopf. Eigener Dreh: oben eine Fliegenpilz-Kappe
    mit Tupfen, das Band aus Leder, der Knopf ein kleiner Messing-Keks."""
    b = Bild(16, 16)
    b.blob(8, 8, 6.9, 6.9, PILZ, e=2.0, spec=False)
    kugel = [(x, y) for y in range(16) for x in range(16) if b.has(x, y)]
    for (x, y) in kugel:
        if y >= 9:                                      # helle Unterseite mit Lamellen
            t = 3 if x < 7 else 2
            if y >= 13 or x >= 13:
                t = 1
            elif x % 3 == 0:
                t -= 1
            b.px(x, y, CREMEL[t])
        if y in (8, 9):                                 # Lederband
            b.px(x, y, '#5a3422' if y == 8 else '#2e1a16')
    for (x, y, gross) in ((4, 4, 1), (9, 2, 1), (11, 5, 1), (2, 7, 0), (7, 5, 0)):
        b.px(x, y, CREMEL[4])
        if gross:
            b.px(x + 1, y, CREMEL[3]); b.px(x, y + 1, CREMEL[3]); b.px(x + 1, y + 1, CREMEL[2])
    for y in range(7, 11):                              # Messing-Keks als Knopf
        for x in range(6, 10):
            ecke = x in (6, 9) and y in (7, 10)
            b.px(x, y, '#120c1c' if ecke else GOLDL[4 if x + y < 15 else 3 if x + y < 17 else 2])
    b.px(7, 8, GOLDL[5]); b.px(8, 9, SCHOKO[1])
    for x in (7, 8):
        b.px(x, 6, '#120c1c'); b.px(x, 11, '#120c1c')
    for y in (8, 9):
        b.px(5, y, '#120c1c'); b.px(10, y, '#120c1c')
    b.umriss()
    return b.im


def twinkle(img, x, y):
    a = img.copy()
    p = a.load()
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        if 0 <= x + dx < 16 and 0 <= y + dy < 16:
            p[x + dx, y + dy] = hx(CREME if (dx, dy) == (0, 0) else '#e8c860')
    return a


def kurios(sheets):
    if 'curio' not in sheets:
        return
    for anim, fn, sp in (('frageblock', keksblock, (2, 2)), ('fangkugel', pilzkugel, (4, 4))):
        fr = frames_of(sheets, 'curio', anim)
        if not fr:
            continue
        pic = fn()
        for i, (im, w, h, f) in enumerate(fr):
            cols = im.width // w
            ox = (f % cols) * w
            im.paste(Image.new('RGBA', (w, h), (0, 0, 0, 0)), (ox, 0))
            im.alpha_composite(pic if i == 0 else twinkle(pic, *sp), (ox, 0))


def add_dorf53(sheets):
    ruhig(sheets)
    zoo_rand(sheets)
    spot(sheets)
    kurios(sheets)


MINE = ('env', 'env_detail', 'env_grand', 'env_pracht', 'env_wide', 'house_parts2', 'house_parts', 'zoo_bg',
        'zoo_props', 'zoo_care', 'env_spot', 'curio')


def _load():
    root = os.path.join(os.path.dirname(__file__), '..', 'assets')
    man = json.load(open(os.path.join(root, 'sprites.json')))
    sheets = {}
    for k in MINE:
        e = man['sprites'].get(k)
        if e:
            sheets[k] = (Image.open(os.path.join(root, e['file'])).convert('RGBA'), e['frameW'], e['frameH'], e['animations'])
    return root, man, sheets


if __name__ == '__main__':
    root, man, sheets = _load()
    if len(sys.argv) > 1:
        old = {k: v[0].copy() for k, v in sheets.items()}
        add_dorf53(sheets)
        rows = []
        for k, anims in (('env_grand', ['cardshop', 'bakery', 'wishwell']), ('env_pracht', ['cardshop', 'bakery', 'wishwell']),
                         ('house_parts2', ['house_roof_h', 'house_mid_h', 'house_base_h']), ('env_spot', ['garden_patch', 'maypole']),
                         ('curio', ['frageblock', 'fangkugel'])):
            img, fw, fh, an = sheets[k]
            cols = img.width // fw
            for a in anims:
                f = an[a]['frames'][-1]
                box = ((f % cols) * fw, 0, (f % cols + 1) * fw, fh)
                rows.append((old[k].crop(box), img.crop(box)))
        W = sum(max(a.width, 16) * 2 + 8 for a, _ in rows)
        H = max(a.height for a, _ in rows)
        o = Image.new('RGBA', (W, H * 2 + 4), (40, 30, 55, 255))
        x = 0
        for a, n in rows:
            o.alpha_composite(a, (x, H - a.height)); o.alpha_composite(n, (x, 2 * H + 4 - n.height)); x += a.width * 2 + 8
        o.resize((o.width * 3, o.height * 3), Image.NEAREST).save(sys.argv[1])
    else:
        add_dorf53(sheets)
        for k, (img, fw, fh, an) in sheets.items():
            img.save(os.path.join(root, man['sprites'][k]['file']))
