"""Seile raus, Flattern rein, mehr Leben (Thread "Seile und Kruemel-Animationen ueberarbeiten").

- kwings (24x12): kleine Flatter-Fluegel, die das Spiel hinter jeden Kruemel zeichnet, der unter Tage
  durch die Luft muss (statt an Seilen von der Hoehlendecke zu haengen). flap (4, schnell, beim Steigen),
  glide (2, ruhig, beim Sinken und Schweben).
- Alle krumel*-Sheets (auch Skins und Shiny), aus dem Ruhe-Bild gebaut:
  wave (Winken), juggle (mit drei Steinchen jonglieren), snack (Kruemel knabbern), dance (Tanzen),
  kick (Steinchen kicken), hover (schweben: Fuesse baumeln).
- hero: je Held <h>_hop (Freudensprung), <h>_look (umschauen), <h>_dance.
- animal: je Tier <id>_hop (Hopser), <id>_sniff (schnuppern, Kopf runter), <id>_look (umdrehen).
- surface_animal: je Tier <id>_graze (Kopf runter, grasen) und <id>_hop.

Wird von make_sprites.main() am Ende aufgerufen: add_round18(sheets).
"""
import math

from PIL import Image

from make_sprites import rgba, strip
from sprites_round1 import blank, frames_of
from sprites_round7 import hexc, mixc

OUT = rgba("outline")


# ---------------------------------------------------------------- Helfer
def bbox(f):
    bb = f.getbbox()
    return bb if bb else (0, 0, f.width, f.height)


def fill_of(base):
    cnt = {}
    for y in range(base.height):
        for x in range(base.width):
            p = base.getpixel((x, y))
            if p[3] == 255 and p != OUT:
                cnt[p] = cnt.get(p, 0) + 1
    return max(cnt, key=cnt.get) if cnt else rgba("crumb")


def shifted(base, dx=0, dy=0):
    out = blank(*base.size)
    out.paste(base, (dx, dy), base)
    return out


def squashed(base, fy, fx=1.0):
    """Körper an den Füßen verankert stauchen/strecken (fy < 1 = flacher)."""
    x0, y0, x1, y1 = bbox(base)
    body = base.crop((x0, y0, x1, y1))
    w = max(1, round((x1 - x0) * fx))
    h = max(1, round((y1 - y0) * fy))
    body = body.resize((w, h), Image.NEAREST)
    out = blank(*base.size)
    cx = (x0 + x1) // 2
    out.paste(body, (cx - w // 2, y1 - h), body)
    return out


def px(img, x, y, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def free(img, x, y):
    return 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] == 0


def arm(out, sx, sy, hx, hy, fill, over=False):
    """Arm in Körperfarbe von der Schulter zur Hand, außen mit Umriss (wie beim Seil-Klettern)."""
    n = max(1, abs(sx - hx), abs(sy - hy))
    pts = [(round(sx + (hx - sx) * k / n), round(sy + (hy - sy) * k / n)) for k in range(n + 1)]
    for (ax, ay) in pts:
        if over or free(out, ax, ay) or (ax, ay) == pts[-1]:
            px(out, ax, ay, fill)
    for (ax, ay) in pts:
        for (ox, oy) in ((1, 0), (-1, 0), (0, -1), (0, 1)):
            if free(out, ax + ox, ay + oy):
                px(out, ax + ox, ay + oy, OUT)


def pebble(out, x, y, col, ring=True):
    if not ring:
        if not free(out, x, y):
            return  # hinter dem Körper: verdeckt
        px(out, x, y, col)
        if free(out, x, y + 1):
            px(out, x, y + 1, mixc(col, (0, 0, 0, 255), 0.45))
        return
    px(out, x, y, col)
    for (ox, oy) in ((1, 0), (-1, 0), (0, -1), (0, 1)):
        if free(out, x + ox, y + oy):
            px(out, x + ox, y + oy, OUT)


# ---------------------------------------------------------------- Flügel
W_KEY = None


def _wing(rows):
    """Linker Flügel als Raster; w = Fläche, h = Glanz, k = Umriss."""
    key = {"w": hexc("#f6ecff", 235), "h": hexc("#ffffff", 250), "v": hexc("#d8c4ff", 225), "k": hexc("#4a3a78", 235)}
    w = max(len(r) for r in rows)
    img = blank(w, len(rows))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in key:
                img.putpixel((x, y), key[ch])
    return img


WING_POSES = {
    # Spitze hoch
    "up": ["kk......",
           "khk.....",
           "khwk....",
           ".kwwk...",
           ".kwwvk..",
           "..kwvvk.",
           "...kkkkk"],
    # waagerecht
    "mid": ["........",
            "kkkk....",
            "khhwkk..",
            "kwwwvvkk",
            ".kwwvvvk",
            "..kkkkkk",
            "........"],
    # Spitze runter
    "down": ["........",
             "........",
             "....kkkk",
             "..kkvvvk",
             "kkwwvvk.",
             "khhwkk..",
             "kkkk...."],
    # Gleiten: weit gespreizt, leicht hoch
    "glide": ["kkk.....",
              "khhkk...",
              "kwwwvkk.",
              ".kwwvvvk",
              "..kkkwvk",
              ".....kkk",
              "........"],
}


def wing_frame(pose, lift=0):
    img = blank(24, 12)
    lw = _wing(WING_POSES[pose])
    rw = lw.transpose(Image.FLIP_LEFT_RIGHT)
    y = 3 + lift
    img.paste(lw, (12 - 2 - lw.width, y), lw)
    img.paste(rw, (12 + 2, y), rw)
    return img


def add_wings(sheets):
    frames = [wing_frame("up"), wing_frame("mid"), wing_frame("down", 1), wing_frame("mid"),
              wing_frame("glide"), wing_frame("glide", 1)]
    anims = {"flap": {"frames": [0, 1, 2, 3], "fps": 14}, "glide": {"frames": [4, 4, 5, 5], "fps": 3}}
    sheets["kwings"] = (strip(frames), 24, 12, anims)


# ---------------------------------------------------------------- Krümel-Idles
PEBBLES = [hexc("#ffd04d"), hexc("#3ff0dc"), hexc("#ff4fb4")]
COOKIE = (hexc("#e0a860"), hexc("#a8703f"))


def krumel_idles(base, fw, fh):
    fill = fill_of(base)
    x0, y0, x1, y1 = bbox(base)
    cx = (x0 + x1) // 2
    bh = y1 - y0
    sh_y = y0 + max(2, bh // 2)          # Schulterhöhe
    out = {}

    # Winken: rechter Arm hoch, Hand wedelt
    wave = []
    for k, (hx, hy) in enumerate(((x1 + 1, y0), (x1 + 2, y0 + 1), (x1 + 1, y0), (x1 + 2, y0 + 1))):
        f = shifted(base, 0, 0 if k % 2 else -0)
        arm(f, x1 - 1, sh_y, min(fw - 1, hx), max(0, hy), fill)
        wave.append(f)
    out["wave"] = (wave, [0, 1, 2, 3, 0, 1, 2, 3], 7)

    # Jonglieren: drei Steinchen kreisen über dem Kopf, Hände oben neben dem Körper
    jug = []
    for k in range(6):
        f = shifted(base, 0, 1 if k % 3 == 0 else 0)
        bx0, by0, bx1, by1 = bbox(f)
        arm(f, bx0 + 1, sh_y + 1, max(0, bx0 - 1), sh_y - 2, fill)
        arm(f, bx1 - 2, sh_y + 1, min(fw - 1, bx1), sh_y - 2, fill)
        for j, col in enumerate(PEBBLES):
            a = (k / 6 + j / 3) * math.tau
            px_ = cx + round(math.cos(a) * 5)
            py_ = round(y0 + 1 - math.sin(a) * 3.5)
            pebble(f, px_, max(0, py_), col, ring=False)
        jug.append(f)
    out["juggle"] = (jug, list(range(6)), 8)

    # Knabbern: Keks an den Mund, Biss, kauen
    sn = []
    my = y0 + max(3, round(bh * 0.55))
    hand_x = min(fw - 2, x1)
    steps = [(my + 3, 2), (my, 2), (my, 1), (my, 1), (my + 3, 1), (my + 3, 0)]
    for k, (cy, size) in enumerate(steps):
        f = squashed(base, 0.92) if k in (3, 4) else shifted(base)
        arm(f, x1 - 2, sh_y + 2, hand_x, cy, fill)
        if size:
            ox = hand_x - 1 - (1 if k in (1, 2) else 0)
            for yy in range(-1, size + 1):
                for xx in range(-1, size + 1):
                    if free(f, ox + xx, cy - yy):
                        px(f, ox + xx, cy - yy, OUT)
            for yy in range(size):
                for xx in range(size):
                    px(f, ox + xx, cy - yy, COOKIE[(xx + yy) % 2])
        if k == 2:
            px(f, hand_x - 2, cy + 3, COOKIE[0])   # Krümel fällt
        if k == 3:
            px(f, hand_x - 1, min(fh - 2, cy + 5), COOKIE[1])
        sn.append(f)
    out["snack"] = (sn, [0, 1, 2, 3, 2, 3, 4, 5], 5)

    # Tanzen: hin und her wiegen, Arme abwechselnd hoch
    dn = []
    for k, (dx, fy) in enumerate(((-1, 1.0), (0, 0.88), (1, 1.0), (0, 1.06))):
        f = squashed(base, fy) if fy != 1.0 else shifted(base, dx, 0)
        bx0, by0, bx1, by1 = bbox(f)
        if k == 0:
            arm(f, bx0 + 1, sh_y, max(0, bx0 - 2), max(0, by0 - 1), fill)
        elif k == 2:
            arm(f, bx1 - 2, sh_y, min(fw - 1, bx1 + 1), max(0, by0 - 1), fill)
        else:
            arm(f, bx0 + 1, sh_y + 1, max(0, bx0 - 1), sh_y - 1, fill)
            arm(f, bx1 - 2, sh_y + 1, min(fw - 1, bx1), sh_y - 1, fill)
        dn.append(f)
    out["dance"] = (dn, [0, 1, 2, 3], 6)

    # Steinchen kicken: Ausholen, Kick, Steinchen fliegt weg
    kc = []
    pb = hexc("#d6cfee")
    for k in range(5):
        f = shifted(base, -1 if k == 1 else 0, 0)
        sx = min(fw - 3, x1 + 1 + max(0, k - 1) * 2)
        sy = y1 - 1 - (0 if k < 2 else [0, 2, 3, 2][min(3, k - 1)])
        if k >= 1:
            pebble(f, min(fw - 2, sx), sy, pb)
        if k == 2:
            px(f, x1 - 1, y1 - 2, fill)  # Fuß vor
            px(f, x1, y1 - 2, OUT)
        kc.append(f)
    out["kick"] = (kc, [0, 1, 2, 3, 4, 0], 8)

    # Schweben (unter Flügeln): Körper leicht hoch, Füße baumeln
    hv = []
    for k in range(4):
        f = shifted(base, 0, -1 if k in (1, 2) else 0)
        # Füße einen Pixel tiefer und etwas schräg = baumeln
        bx0, by0, bx1, by1 = bbox(f)
        for xx in range(bx0, bx1):
            p = f.getpixel((xx, by1 - 1))
            if p[3] and (xx + k) % 3 == 0 and free(f, xx, by1) and by1 < fh:
                px(f, xx, by1, p)
        hv.append(f)
    out["hover"] = (hv, [0, 1, 2, 3], 5)
    return out


def add_krumel_idles(sheets):
    for name in list(sheets):
        if not name.startswith("krumel"):
            continue
        img, fw, fh, anims = sheets[name]
        if "idle" not in anims:
            continue
        frames = frames_of(img, fw)
        base = frames[anims["idle"]["frames"][0]]
        new = krumel_idles(base, fw, fh)
        anims = dict(anims)
        allf = list(frames)
        for a, (fr, order, fps) in new.items():
            b = len(allf)
            allf += fr
            anims[a] = {"frames": [b + i for i in order], "fps": fps}
        sheets[name] = (strip(allf), fw, fh, anims)


# ---------------------------------------------------------------- Helden
def add_hero_idles(sheets):
    if "hero" not in sheets:
        return
    img, fw, fh, anims = sheets["hero"]
    frames = list(frames_of(img, fw))
    anims = dict(anims)
    heroes = sorted({a.split("_")[0] for a in anims})
    for h in heroes:
        if h + "_idle" not in anims:
            continue
        base = frames[anims[h + "_idle"]["frames"][0]]
        b = len(frames)
        # Freudensprung: ducken, hoch, höher, landen
        hop = [squashed(base, 0.85, 1.1), shifted(base, 0, -2), shifted(base, 0, -3), squashed(base, 0.9, 1.05)]
        # Umschauen: nach rechts, kurz zurück, nach links (gespiegelt)
        flipb = base.transpose(Image.FLIP_LEFT_RIGHT)
        look = [base, flipb]
        # Tanzen: wiegen
        dance = [shifted(base, -1, 0), squashed(base, 0.9), shifted(base, 1, 0), squashed(base, 1.08)]
        frames += hop + look + dance
        anims[h + "_hop"] = {"frames": [b, b + 1, b + 2, b + 2, b + 1, b + 3], "fps": 9}
        anims[h + "_look"] = {"frames": [b + 4, b + 4, b + 4, b + 5, b + 5, b + 5, b + 4, b + 4], "fps": 2}
        anims[h + "_dance"] = {"frames": [b + 6, b + 7, b + 8, b + 9], "fps": 6}
    sheets["hero"] = (strip(frames), fw, fh, anims)


# ---------------------------------------------------------------- Tiere
def head_down(base, front=0.4, dy=1):
    """Vorderes Stück (Kopf, schaut nach rechts) ein paar Pixel nach unten: schnuppern/grasen."""
    x0, y0, x1, y1 = bbox(base)
    cut = x1 - max(2, round((x1 - x0) * front))
    out = blank(*base.size)
    back = base.crop((0, 0, cut, base.height))
    out.paste(back, (0, 0), back)
    head = base.crop((cut, 0, base.width, y1 - 2))  # Beine/Füße bleiben stehen
    legs = base.crop((cut, y1 - 2, base.width, base.height))
    out.paste(legs, (cut, y1 - 2), legs)
    out.paste(head, (cut, dy), head)
    return out


def add_animal_idles(sheets):
    if "animal" in sheets:
        img, fw, fh, anims = sheets["animal"]
        frames = list(frames_of(img, fw))
        anims = dict(anims)
        ids = sorted({a.rsplit("_", 1)[0] for a in anims if a.endswith("_idle")})
        for aid in ids:
            base = frames[anims[aid + "_idle"]["frames"][0]]
            b = len(frames)
            frames += [squashed(base, 0.85, 1.1), shifted(base, 0, -2), shifted(base, 0, -3),
                       head_down(base, 0.4, 1), head_down(base, 0.4, 2),
                       base.transpose(Image.FLIP_LEFT_RIGHT)]
            anims[aid + "_hop"] = {"frames": [b, b + 1, b + 2, b + 1, b], "fps": 10}
            anims[aid + "_sniff"] = {"frames": [b + 3, b + 4, b + 3, b + 4, b + 3, b + 4, b + 3], "fps": 6}
            anims[aid + "_look"] = {"frames": [b + 5, b + 5, b + 5, b + 5], "fps": 2}
        sheets["animal"] = (strip(frames), fw, fh, anims)
    if "surface_animal" in sheets:
        img, fw, fh, anims = sheets["surface_animal"]
        frames = list(frames_of(img, fw))
        anims = dict(anims)
        ids = sorted({a.rsplit("_", 1)[0] for a in anims if a.endswith("_idle")})
        for aid in ids:
            base = frames[anims[aid + "_idle"]["frames"][0]]
            b = len(frames)
            frames += [head_down(base, 0.35, 2), head_down(base, 0.35, 3),
                       squashed(base, 0.88, 1.08), shifted(base, 0, -2), shifted(base, 0, -3)]
            anims[aid + "_graze"] = {"frames": [b, b + 1, b + 1, b, b + 1, b + 1, b], "fps": 3}
            anims[aid + "_hop"] = {"frames": [b + 2, b + 3, b + 4, b + 3, b + 2], "fps": 10}
        sheets["surface_animal"] = (strip(frames), fw, fh, anims)


def add_round18(sheets):
    add_wings(sheets)
    add_krumel_idles(sheets)
    add_hero_idles(sheets)
    add_animal_idles(sheets)
