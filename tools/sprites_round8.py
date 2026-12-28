"""Runde 6 (Grafik "Tiefer & lebendiger").

- krumel_<art>_skin_<id>: Gem-Skin-Kostüme für alle Krümel-Arten (Körperfarben der Art werden
  auf die Skin-Farben umgelegt, dazu Hut/Kostüm und Skin-Details). Diese Sheets sind "lazy":
  das Spiel lädt sie erst, wenn der Skin wirklich getragen wird.
- Weitere Teile siehe add_round8().

Wird von make_sprites.main() nach Runde 7 aufgerufen: add_round8(sheets).
"""
import colorsys
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, strip
from sprites_round1 import blank, frames_of, put, outline, disc
from sprites_round7 import SKIN_COLS, HATS, hexc, mixc, sheet, grid, place
import sprites_round7 as R7

K = "outline"
OUT = rgba(K)


def C(name_or_hex):
    return hexc(name_or_hex) if name_or_hex.startswith("#") else rgba(name_or_hex)


# =========================================================== Gem-Skins für alle Arten
def _lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def _hsv(c):
    return colorsys.rgb_to_hsv(c[0] / 255, c[1] / 255, c[2] / 255)


def body_ramp(img):
    """Hauptfarbe der Art (häufigste Farbe ohne Umriss) und alle Farben, die zum Körper gehören."""
    cnt = {}
    for p in img.getdata():
        if p[3] == 255 and p != OUT:
            cnt[p] = cnt.get(p, 0) + 1
    mid = max(cnt, key=cnt.get)
    h0, s0, v0 = _hsv(mid)
    body = set()
    for c, n in cnt.items():
        h, s, v = _hsv(c)
        dh = min(abs(h - h0), 1 - abs(h - h0))
        if dh < 0.05 and abs(s - s0) < 0.28 and n >= 20:
            body.add(c)
    return mid, body


def skin_map(mid, body, sid):
    hi, md, lo = (hexc(c) for c in SKIN_COLS[sid])
    lm = _lum(mid)
    out = {}
    lums = [_lum(c) for c in body]
    top, bot = max(lums), min(lums)
    for c in body:
        l = _lum(c)
        if l >= lm:
            t = (l - lm) / max(1, top - lm)
            out[c] = mixc(md, hi, min(1, t))
        else:
            t = (lm - l) / max(1, lm - bot)
            out[c] = mixc(md, lo, min(1, t))
    out[mid] = md
    return out


def kind_skin(base_sheet, sid):
    img, fw, fh, anims = base_sheet
    mid, body = body_ramp(img)
    cmap = skin_map(mid, body, sid)
    md = hexc(SKIN_COLS[sid][1])
    hat_rows, hat_key = HATS[sid]
    hat = grid(hat_rows, {k: rgba(v) for k, v in hat_key.items()})
    rain = [hexc(c) for c in ("#ff7a7a", "#ffb05a", "#ffe86a", "#8af07a", "#6ac8ff", "#b08aff")]
    frames = []
    for f in frames_of(img, fw):
        g = f.copy()
        px = g.load()
        mids = set()
        for y in range(g.height):
            for x in range(g.width):
                p = px[x, y]
                if p[3] and p in cmap:
                    px[x, y] = cmap[p]
                    if p == mid:
                        mids.add((x, y))
        if sid == "regenbogen":
            for (x, y) in mids:
                px[x, y] = rain[(y // 2) % len(rain)]
        if sid == "schoko":
            pts = sorted(mids)
            for i in range(0, len(pts), 23):
                px[pts[i]] = hexc("#2a140a")
        if sid in ("gold", "disco", "frost", "neon"):
            # ein Glitzerpunkt, der mit dem Frame wandert
            pts = sorted(mids)
            if pts:
                px[pts[(len(frames) * 7) % len(pts)]] = rgba("white")
        if sid == "schatten":
            for y in range(1, g.height - 1):
                for x in range(1, g.width - 1):
                    if px[x, y] == OUT and px[x - 1, y] in cmap.values() and px[x + 1, y] in cmap.values() \
                            and px[x, y - 1] in cmap.values():
                        px[x, y] = rgba("violet_hi")
        bb = g.getbbox()
        if bb:
            top = bb[1]
            row = [x for x in range(g.width) if px[x, top][3]]
            cx = (row[0] + row[-1]) // 2 if row else g.width // 2
            hx = cx - hat.width // 2 + (0 if hat.width % 2 else 1)
            hy = max(0, top - hat.height + 1)
            g.alpha_composite(hat, (max(0, min(g.width - hat.width, hx)), hy))
        frames.append(g)
    return (strip(frames), fw, fh, anims)


def add_kind_skins(sheets):
    kinds = [n for n in sheets if n.startswith("krumel_") and not n.endswith("_shiny")
             and "_skin_" not in n and n not in ("krumel_geist",)
             and not n.startswith("krumel_held_")]  # Runde 38: Helden tragen keine Skins
    for kname in kinds:
        for sid in SKIN_COLS:
            name = f"{kname}_skin_{sid}"
            sheets[name] = kind_skin(sheets[kname], sid)
            M.LAZY.add(name)




# =========================================================== Dorfleben (Bestellung "Dorfleben einbauen")
from sprites_round1 import villager
from make_sprites import rect


def _px(img, pts, c):
    for (x, y) in pts:
        if 0 <= x < img.width and 0 <= y < img.height:
            img.putpixel((x, y), C(c) if isinstance(c, str) else c)


def _hand(img, x, y):
    _px(img, [(x, y)], "skin")


def axe(img, ang, x0, y0):
    """Axt am Griffende (x0,y0), ang: 0 = nach oben, 1 = schräg vorne, 2 = vorne unten."""
    if ang == 0:
        handle = [(x0, y0), (x0, y0 - 1), (x0, y0 - 2), (x0, y0 - 3)]
        head = [(x0 + 1, y0 - 3), (x0 + 1, y0 - 4), (x0 - 1, y0 - 4)]
    elif ang == 1:
        handle = [(x0, y0), (x0 + 1, y0 - 1), (x0 + 2, y0 - 2)]
        head = [(x0 + 3, y0 - 2), (x0 + 3, y0 - 3), (x0 + 2, y0 - 3)]
    else:
        handle = [(x0, y0), (x0 + 1, y0), (x0 + 2, y0 + 1)]
        head = [(x0 + 3, y0 + 1), (x0 + 3, y0 + 2), (x0 + 2, y0 + 2)]
    _px(img, handle, "wood")
    _px(img, head, "metal_hi")


def job_frames(st):
    out = {}
    # Holz hacken: Klotz rechts unten, Axt hoch -> runter -> Späne
    fr = []
    for i, ang in enumerate((0, 1, 2, 2)):
        im = villager(st, 0, bob=0 if ang < 2 else 1)
        _px(im, [(9, 10), (10, 10), (11, 10), (9, 11), (10, 11), (11, 11)], "wood_lo")
        _px(im, [(9, 9), (10, 9), (11, 9)], "toast_hi")
        _hand(im, 8, 7 if ang < 2 else 8)
        axe(im, ang, 8, 6 if ang == 0 else 7 if ang == 1 else 8)
        if i == 3:
            _px(im, [(11, 7), (9, 6), (11, 5)], "toast_hi")
        fr.append(im)
    out["chop"] = (fr, 8)
    # Hämmern am Amboss
    fr = []
    for i in range(4):
        up = i in (0, 1)
        im = villager(st, 0)
        _px(im, [(9, 9), (10, 9), (11, 9), (10, 10), (9, 11), (10, 11), (11, 11)], "metal_lo")
        _px(im, [(9, 9), (10, 9)], "metal")
        _hand(im, 8, 7)
        if up:
            _px(im, [(8, 6), (9, 5)], "wood"); _px(im, [(9, 4), (10, 4), (10, 5)], "metal_hi")
        else:
            _px(im, [(9, 7)], "wood"); _px(im, [(10, 7), (10, 8), (11, 8)], "metal_hi")
            if i == 2:
                _px(im, [(11, 6), (9, 7)], "torch_hi"); _px(im, [(11, 10)], "torch")
        fr.append(im)
    out["hammer"] = (fr, 8)
    # Tragen: Last über dem Kopf, läuft
    fr = []
    for i, step in enumerate((1, 2, 3, 2)):
        im = villager(st, step, bob=-1 if step in (1, 3) else 0)
        y = 0 if step in (1, 3) else 1
        top = blank(12, 12)
        rect(top, 2, y, 9, y + 1, C("wood")); rect(top, 2, y, 9, y, C("toast_hi"))
        _px(top, [(2, y + 1), (9, y + 1)], "wood_lo")
        im2 = blank(12, 12)
        sh = villager(st, step, bob=(-1 if step in (1, 3) else 0) + 2)
        im2.alpha_composite(sh)
        _px(im2, [(2, y + 2), (9, y + 2)], "skin")
        im2.alpha_composite(top)
        fr.append(im2)
    out["carry"] = (fr, 8)
    # Tanzen: hüpfen, Arme hoch, drehen
    fr = []
    for i in range(4):
        im = villager(st, (0, 1, 2, 3)[i], bob=(0, -1, 0, -1)[i])
        if i in (1, 3):
            _px(im, [(2, 5 - (i == 1)), (9, 5 - (i == 3))], "skin")
        if i >= 2:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        fr.append(im)
    out["dance"] = (fr, 6)
    # Nachtwächter mit Laterne
    fr = []
    for i, step in enumerate((1, 2, 3, 2)):
        im = villager(st, step, bob=-1 if step in (1, 3) else 0)
        sw = (0, 1, 0, -1)[i]
        lx = 10 + (1 if sw > 0 else 0)
        _hand(im, 9, 7)
        _px(im, [(lx, 7)], "outline")
        _px(im, [(lx, 8), (lx, 9)], "torch_hi" if i % 2 == 0 else "torch")
        _px(im, [(lx - 1, 8), (lx - 1, 9)], "torch")
        _px(im, [(lx, 10)], "outline")
        # Zipfelmütze
        _px(im, [(4, 0 + (step in (1, 3)) * 0), (3, 1)], "violet_lo")
        fr.append(im)
    out["lantern"] = (fr, 6)
    # Am Feuer sitzen
    fr = []
    for i in range(2):
        im = blank(12, 12)
        v = villager(st, 2, blink=i == 1)
        body = v.crop((0, 0, 12, 10))
        im.alpha_composite(body, (0, 2))
        _px(im, [(4, 11), (5, 11), (6, 11), (7, 11), (8, 11), (9, 11)], "outline")
        _px(im, [(9, 10)], "outline")
        _hand(im, 9, 9)
        fr.append(im)
    out["sit"] = (fr, 2)
    # Verkaufen: hinter dem Tresen, winkt
    fr = []
    for i in range(2):
        im = villager(st, 0)
        rect(im, 0, 8, 11, 11, C("outline")); rect(im, 0, 9, 11, 11, C("wood"))
        rect(im, 0, 9, 11, 9, C("toast_hi"))
        _px(im, [(2, 10), (6, 10), (10, 10)], "wood_lo")
        _px(im, [(9, 8), (10, 8)], "pink"); _px(im, [(1, 8)], "gold")
        _px(im, [(9, 4 if i == 0 else 3), (9, 5)], "skin")
        _px(im, [(10, 3 if i == 0 else 4)], "skin")
        fr.append(im)
    out["sell"] = (fr, 2)
    return out


def add_villager_jobs(sheets):
    frames, anims = [], {}
    for st in ("", "_b", "_c"):
        for name, (fr, fps) in job_frames(st).items():
            anims[name + st] = ([len(frames) + i for i in range(len(fr))], fps)
            frames += fr
    sheets["villager_job"] = sheet(frames, 12, 12, anims)


def carry_items():
    L = blank(8, 8)
    rect(L, 1, 3, 6, 5, OUT); rect(L, 1, 4, 5, 4, C("wood")); rect(L, 2, 3, 5, 3, OUT)
    rect(L, 1, 3, 6, 5, OUT); rect(L, 2, 4, 5, 4, C("wood")); _px(L, [(6, 4)], "toast_hi"); _px(L, [(6, 3), (6, 5)], "outline")
    rect(L, 2, 3, 5, 3, OUT); rect(L, 2, 5, 5, 5, OUT)
    L = blank(8, 8)
    for y in (3, 4, 5):
        for x in range(1, 7):
            L.putpixel((x, y), C("wood") if y == 4 else C("wood_lo"))
    _px(L, [(x, 2) for x in range(1, 7)] + [(x, 6) for x in range(1, 7)] + [(0, 3), (0, 4), (0, 5)], "outline")
    _px(L, [(6, 3), (6, 5)], "toast"); _px(L, [(6, 4)], "toast_hi"); _px(L, [(7, 3), (7, 4), (7, 5)], "outline")
    _px(L, [(3, 4)], "toast")
    B = blank(8, 8)
    rect(B, 1, 2, 6, 7, OUT); rect(B, 2, 3, 5, 6, C("metal")); rect(B, 2, 3, 2, 6, C("metal_hi"))
    rect(B, 2, 3, 5, 3, C("sky_hi")); _px(B, [(3, 3)], "white")
    _px(B, [(2, 0), (3, 0), (4, 0), (5, 0), (1, 1), (6, 1)], "metal_lo")
    rect(B, 2, 5, 5, 5, C("metal_lo"))
    F = blank(8, 8)
    rect(F, 1, 2, 6, 7, OUT); rect(F, 2, 3, 5, 6, C("pale_hi")); rect(F, 5, 3, 5, 6, C("pale"))
    _px(F, [(2, 1), (5, 1)], "outline"); _px(F, [(3, 1), (4, 1)], "pale_lo"); _px(F, [(3, 2), (4, 2)], "pale_lo")
    _px(F, [(3, 4), (4, 4), (3, 5)], "gold_lo")
    T = blank(8, 8)
    _px(T, [(1, 7), (2, 6), (3, 5), (4, 4)], "wood")
    _px(T, [(2, 1), (3, 1), (4, 2), (5, 2), (5, 3), (6, 4), (6, 5), (3, 2), (4, 3)], "metal_hi")
    _px(T, [(6, 6), (1, 2)], "metal_lo")
    return [L, B, F, T]


def add_carry(sheets):
    from sprites_round1 import append
    append(sheets, "ore", carry_items(), {"log": ([0], 1), "bucket": ([1], 1), "flour": ([2], 1), "tool": ([3], 1)})


# ---- Haus-Stile g (Holzhütte, Strohdach) und h (Türmchenhaus, Zwiebeldach)
def _hut_wall(img, y0, y1):
    rect(img, 4, y0, 27, y1, OUT); rect(img, 5, y0, 26, y1, C("wood"))
    for y in range(y0, y1 + 1):
        if y % 3 == 0:
            rect(img, 5, y, 26, y, C("wood_lo"))
        elif y % 3 == 1:
            _px(img, [(5, y), (26, y)], "toast")
    rect(img, 5, y0, 5, y1, C("toast"))


def _tower_wall(img, y0, y1):
    rect(img, 9, y0, 22, y1, OUT); rect(img, 10, y0, 21, y1, C("plaster"))
    rect(img, 10, y0, 10, y1, C("white")); rect(img, 20, y0, 21, y1, C("plaster_lo"))
    for y in range(y0 + 1, y1, 5):
        _px(img, [(12 + (y * 3) % 7, y)], "plaster_lo")


def _win(img, x, y, lit, w=5, h=5):
    rect(img, x, y, x + w - 1, y + h - 1, OUT)
    rect(img, x + 1, y + 1, x + w - 2, y + h - 2, C("torch" if lit else "night"))
    _px(img, [(x + 1, y + 1)], "torch_hi" if lit else "wall_lo")
    rect(img, x + w // 2, y + 1, x + w // 2, y + h - 2, C("wood_lo"))


def house_g(part, lit):
    img = blank(32, 16)
    if part == "roof":
        # Strohdach: flach-rund, fransig
        for i, y in enumerate(range(2, 16)):
            w = min(15, 5 + i * 1.4)
            x0, x1 = int(16 - w), int(15 + w)
            rect(img, x0, y, x1, y, OUT)
            if y < 15 and x1 - x0 > 2:
                rect(img, x0 + 1, y, x1 - 1, y, C("gold" if i % 3 else "gold_hi"))
                for x in range(x0 + 2, x1 - 1, 3):
                    _px(img, [(x + (y % 2), y)], "gold_lo")
        for x in range(1, 31, 2):
            _px(img, [(x, 15)], "gold_lo")
        _px(img, [(15, 1), (16, 1)], "outline")
        if lit:
            rect(img, 13, 8, 18, 12, OUT); rect(img, 14, 9, 17, 11, C("torch"))
        return img
    _hut_wall(img, 0, 15)
    if part == "base":
        rect(img, 17, 5, 23, 15, OUT); rect(img, 18, 6, 22, 15, C("wood_lo"))
        _px(img, [(21, 11)], "gold")
        _win(img, 8, 5, lit, 6, 5)
        rect(img, 4, 15, 27, 15, C("stone_lo"))
        _px(img, [(26, 13), (25, 14), (26, 14)], "moss")  # Grasbüschel
    else:
        _win(img, 8, 4, lit, 6, 5); _win(img, 18, 4, lit, 6, 5)
        rect(img, 4, 15, 27, 15, OUT)
    return img


def house_h(part, lit):
    img = blank(32, 16)
    if part == "roof":
        # Zwiebeldach + Spitze
        prof = [1, 2, 3, 4, 5, 6, 6, 7, 7, 7, 6, 6, 5, 4]
        for i, w in enumerate(prof):
            y = 1 + i
            rect(img, 16 - w - 1, y, 15 + w + 1, y, OUT)
            rect(img, 16 - w, y, 15 + w, y, C("teal" if i % 4 else "teal_hi"))
            _px(img, [(15 + w, y)], "teal_lo")
            if 3 < i < 12:
                _px(img, [(16 - w + 1, y)], "teal_hi")
        rect(img, 9, 15, 22, 15, OUT); rect(img, 10, 14, 21, 14, C("gold_lo"))
        _px(img, [(15, 0), (16, 0)], "gold_hi")
        if lit:
            _px(img, [(15, 8), (16, 8), (15, 9), (16, 9)], "torch_hi")
        return img
    _tower_wall(img, 0, 15)
    if part == "base":
        rect(img, 13, 6, 18, 15, OUT); rect(img, 14, 7, 17, 15, C("wood"))
        _px(img, [(14, 6), (17, 6)], "plaster"); _px(img, [(16, 11)], "gold")
        rect(img, 9, 15, 22, 15, C("stone_lo"))
    else:
        # rundes Fenster
        rect(img, 13, 4, 18, 9, OUT); rect(img, 14, 5, 17, 8, C("torch" if lit else "night"))
        _px(img, [(13, 4), (18, 4), (13, 9), (18, 9)], CLEAR)
        _px(img, [(14, 5)], "torch_hi" if lit else "wall_lo")
        rect(img, 9, 15, 22, 15, OUT)
        _px(img, [(9, 12), (22, 12)], "outline")
    return img


def add_house_styles(sheets):
    from sprites_round1 import append
    fr, rel = [], {}
    for st, fn in (("g", house_g), ("h", house_h)):
        for part in ("base", "mid", "roof"):
            for d in (False, True):
                rel[f"house_{part}_{st}" + ("_dark" if d else "")] = ([len(fr)], 1)
                fr.append(fn(part, not d))
    append(sheets, "house_parts", fr, rel)


# ---- Dorf-Deko (env, 32x32, Boden unten bündig)
def woodpile():
    img = blank(32, 32)
    # Stapel Scheite links (Stirnseiten sichtbar)
    for row in range(3):
        for i in range(4 - row):
            cx = 4 + i * 4 + row * 2
            cy = 28 - row * 4
            disc(img, cx, cy, 2.6, "outline")
            disc(img, cx, cy, 1.8, "toast")
            _px(img, [(cx - 1, cy - 1)], "toast_hi"); _px(img, [(cx, cy)], "wood")
    # Hackklotz mit Axt
    rect(img, 21, 25, 28, 31, OUT); rect(img, 22, 26, 27, 31, C("wood")); rect(img, 22, 25, 27, 25, C("toast_hi"))
    _px(img, [(24, 26), (25, 28)], "wood_lo")
    _px(img, [(24, 24), (25, 23), (26, 22), (27, 21)], "wood")
    _px(img, [(22, 24), (23, 24), (23, 23)], "metal_hi")
    _px(img, [(29, 31), (30, 31), (19, 31)], "toast")
    return img


def garden_patch():
    img = blank(32, 32)
    rect(img, 1, 27, 30, 31, OUT); rect(img, 2, 28, 29, 31, C("dirt")); rect(img, 2, 28, 29, 28, C("dirt_hi"))
    for x in range(3, 29, 4):
        _px(img, [(x, 30), (x + 1, 30)], "dirt_lo")
    # Kürbisse
    for cx, r in ((7, 3), (19, 2.4)):
        disc(img, cx, 27 - r, r + 1, "outline"); disc(img, cx, 27 - r, r, "torch")
        _px(img, [(cx, int(27 - r * 2) + 1), (cx, int(27 - r * 2))], "moss_lo")
        _px(img, [(cx - 1, int(27 - r))], "torch_hi")
    # Salat / Möhrengrün
    for x in (12, 14, 25, 27):
        _px(img, [(x, 27), (x, 26), (x - 1, 25), (x + 1, 25)], "moss")
        _px(img, [(x, 25)], "moss_hi")
    _px(img, [(29, 22), (29, 23), (29, 24), (29, 25), (29, 26)], "wood")
    _px(img, [(28, 22), (30, 22), (29, 21)], "pink")
    return img


def maypole(f):
    img = blank(32, 32)
    rect(img, 15, 3, 16, 31, C("pale_hi")); _px(img, [(16, y) for y in range(3, 32)], "pale")
    disc(img, 15.5, 3, 3, "moss_lo"); disc(img, 15.5, 3, 2, "moss")
    _px(img, [(14, 2), (17, 4), (16, 1)], "pink"); _px(img, [(13, 4)], "gold_hi")
    cols = ["pink", "gold_hi", "sky", "mint", "violet_hi", "torch"]
    for i, c in enumerate(cols):
        side = -1 if i % 2 else 1
        length = 8 + (i % 3) * 3
        for k in range(length):
            x = 16 + side * (1 + k * 0.9)
            y = 5 + k * 1.6 + math.sin((k + f * 2 + i) * 0.9) * 0.8
            if 0 <= x < 32 and y < 31:
                _px(img, [(int(x), int(y))], c)
    rect(img, 12, 30, 19, 31, OUT); rect(img, 13, 30, 18, 30, C("wood"))
    return img


def bunting(f):
    img = blank(32, 32)
    cols = ["pink", "gold_hi", "sky", "mint", "violet_hi"]
    for x in range(32):
        y = 6 + int(4 * math.sin(math.pi * x / 31))
        _px(img, [(x, y)], "pale_lo")
    for i, x0 in enumerate(range(1, 30, 5)):
        y = 6 + int(4 * math.sin(math.pi * (x0 + 1) / 31)) + 1
        sw = (f + i) % 2
        c = cols[i % len(cols)]
        rect(img, x0, y, x0 + 3, y, C(c))
        rect(img, x0 + sw, y + 1, x0 + 2 + sw, y + 1, C(c))
        _px(img, [(x0 + 1 + sw, y + 2)], c)
        _px(img, [(x0, y)], "white")
    return img


def notice_board():
    img = blank(32, 32)
    for x in (8, 23):
        rect(img, x, 14, x + 1, 31, OUT); _px(img, [(x, y) for y in range(15, 31)], "wood")
    rect(img, 5, 9, 26, 24, OUT); rect(img, 6, 10, 25, 23, C("wood_lo")); rect(img, 6, 10, 25, 10, C("wood"))
    rect(img, 4, 7, 27, 8, OUT); rect(img, 5, 7, 26, 7, C("roof"))
    for (x, y, w, h, c) in ((8, 12, 5, 6, "pale_hi"), (15, 13, 6, 4, "pearl_hi"), (21, 12, 3, 7, "pale"), (10, 19, 7, 3, "pink_hi")):
        rect(img, x, y, x + w - 1, y + h - 1, C(c))
        _px(img, [(x + w // 2, y)], "deny_hi")
        for yy in range(y + 2, y + h - 1, 2):
            rect(img, x + 1, yy, x + w - 2, yy, C("pale_lo"))
    return img


def add_village_deco(sheets):
    from sprites_round1 import append
    fr = [woodpile(), garden_patch(), notice_board()] + [maypole(f) for f in range(4)] + [bunting(f) for f in range(2)]
    append(sheets, "env", fr, {"woodpile": ([0], 1), "garden_patch": ([1], 1), "notice_board": ([2], 1),
                               "maypole": ([3, 4, 5, 6], 4), "bunting": ([7, 8], 3)})


# =========================================================== Monster & Tiergarten 2 (Bestellung "Monster und Tiergarten erweitern")
NEW_ANIMALS = {
    "maulwurf": ("#6a5a5c", "#3a3034", "#ff9ab8"),
    "motte": ("#f4ecd8", "#b8a888", "#ffe36a"),
    "schildkroete": ("#a8c890", "#4a7a3a", "#ff6a6a"),
    "luchs": ("#c0c4f4", "#7a70c0", "#9ae8ff"),
}
NEW_SHAPES = {
    "maulwurf": [
        "......kkkkkk......",
        "....kkbbbbbbkk....",
        "...kbbbbbbbbbbk...",
        "..kbbbbbbbbbbebk..",
        ".kbbbbbbbbbbbbbbak",
        ".kbbbbbbbbbbbbbaak",
        "kdbbbbbbbbbbbbbbk.",
        "kddbbbbwwwwwbbbk..",
        ".kdbbbbbbbbbbbk...",
        "..kaak.....kaak...",
        "..kaaak....kaaak..",
    ],
    "motte": [
        "...........k.k...",
        "............kk...",
        ".kkkk......kbbk..",
        "kbbbbk....kbbebk.",
        "kbabbbk..kbbbbk..",
        "kbaabbbkkbbbbk...",
        ".kbbbbbbbbbbk....",
        "..kbbbbdbbbbbk...",
        ".kbbbbkdkbbabbk..",
        "kbbabk.kdkbaabbk.",
        ".kkkk...k.kkkkk..",
        ".......k.k.......",
        ".......k.k.......",
    ],
    "schildkroete": [
        "......kak..........",
        ".....kaaak.........",
        ".....kkwkk.........",
        "...kkkgggkkk.......",
        "..kgdgddgdgdk......",
        ".kddgddgddgddk.kkk.",
        "kgddddddddddddkbbbk",
        "kddgdddgddddgdkbebk",
        "kkkkkkkkkkkkkkkbbbk",
        ".kbbk.....kbbk.kkk.",
        ".kbbk.....kbbk.....",
    ],
    "luchs": [
        "..............c..c.",
        ".............kck.kck",
        ".............kbbkbbk",
        ".............kbbbbbk",
        ".............kbbbebk",
        ".kk..........kbbbbnk",
        "kak.kkkkkkkkkbbbbwk.",
        "kak.kbbbbbbbbbbbbwk.",
        ".kakbbdbbbdbbbbbbk..",
        "..kbbbbbbbbbbbbbbk..",
        "..kbbbwwwwwwbbbbk...",
        "..kbk.kbk..kbk.kbk..",
        "..kdk.kdk..kdk.kdk..",
    ],
}


def add_new_animals(sheets):
    from sprites_round1 import append
    R7.ANIMALS.update(NEW_ANIMALS)
    R7.SHAPES.update(NEW_SHAPES)
    fr, rel = [], {}
    for aid in NEW_ANIMALS:
        idle, walk, happy = R7.animal_frames(aid)
        b = len(fr)
        fr += idle + walk + happy
        rel[aid + "_idle"] = ([b, b + 1, b, b + 2, b, b + 3], 3)
        rel[aid + "_walk"] = ([b + 4, b + 5, b + 6, b + 7], 8)
        rel[aid + "_happy"] = ([b + 8, b + 9], 4)
    append(sheets, "animal", fr, rel)


def nest(f, mode):
    W, H = 24, 16
    img = blank(W, H)
    # Zweig-Schale
    rng = random.Random(7)
    pul = [0, 1, 0, -1][f % 4] if mode == "idle" else 0
    if mode != "empty":
        # Eier
        for i, (ex, c) in enumerate(((8, "mint"), (12, "violet_hi"), (16, "mint"))):
            r = 2.6 + (0.4 if (i == 1 and pul > 0) else 0)
            ey = 8 - (1 if i == 1 else 0)
            disc(img, ex, ey, r + 1, "outline")
            disc(img, ex, ey, r, c)
            _px(img, [(ex - 1, ey - 1)], "white")
            if i == 1 and mode == "hurt":
                _px(img, [(ex, ey - 1), (ex + 1, ey), (ex, ey + 1)], "outline")
            _px(img, [(ex + 1, ey + 1)], "moss_lo" if c == "mint" else "violet")
    for y in range(9, 16):
        w = 11 - abs(y - 12) * (1 if y > 12 else 0) - (0 if y > 10 else 1)
        rect(img, 12 - w, y, 11 + w, y, OUT)
        if y < 15:
            rect(img, 13 - w, y, 10 + w, y, C("wood"))
    for i in range(26):
        x = rng.randint(2, 21); y = rng.randint(9, 14)
        if img.getpixel((x, y)) == C("wood"):
            _px(img, [(x, y)], rng.choice(["wood_lo", "toast", "toast_hi"]))
    # Glibber-Tropfen
    glow = "moss_hi" if (mode == "idle" and f % 2 == 0) else "moss"
    _px(img, [(5, 10), (6, 11), (18, 10), (17, 11), (11, 14)], glow)
    if mode == "empty":
        _px(img, [(9, 8), (10, 8), (14, 7), (15, 8)], "mint")   # Eierschalen
        _px(img, [(9, 7), (14, 6)], "outline")
    if mode == "hurt" and f == 0:
        px = img.load()
        for y in range(H):
            for x in range(W):
                if px[x, y][3] and px[x, y] != OUT and (x + y) % 2 == 0:
                    px[x, y] = C("white")
    return img


def trap(mode, f):
    img = blank(16, 16)
    # Holzrahmen am Boden
    rect(img, 1, 12, 14, 15, OUT); rect(img, 2, 13, 13, 14, C("wood")); rect(img, 2, 13, 13, 13, C("toast"))
    _px(img, [(4, 14), (11, 14)], "wood_lo")
    if mode == "set":
        # Bügel offen, Glibber-Köder
        rect(img, 1, 11, 1, 12, OUT); rect(img, 14, 11, 14, 12, OUT)
        _px(img, [(x, 11) for x in range(2, 14)], "metal_lo")
        disc(img, 7.5, 10.5, 2.6, "outline"); disc(img, 7.5, 10.5, 1.8, "moss")
        _px(img, [(7, 9)], "moss_hi" if f == 0 else "white")
        _px(img, [(9, 10)], "moss_hi" if f == 1 else "moss")
        for x in (3, 5, 10, 12):
            _px(img, [(x, 10)], "metal_hi")
    else:
        # zuschnappen: Bügel klappt hoch
        h = (4, 8, 9)[f]
        for side in (0, 1):
            x0 = 2 if side == 0 else 13
            for k in range(h):
                x = x0 + (1 if side == 0 else -1) * (k // 2 if f else k)
                y = 12 - k
                _px(img, [(x, y)], "metal_hi" if k == h - 1 else "metal")
        if f >= 1:
            _px(img, [(7, 3), (8, 3), (6, 4), (9, 4)], "metal_hi")
            _px(img, [(3, 2), (12, 2), (7, 1)], "white")
        if f == 2:
            _px(img, [(1, 6), (14, 6)], "gold_hi")
    return img


def food(kind):
    img = blank(8, 8)
    if kind == "beere":
        for (x, y) in ((2, 4), (5, 4), (3.5, 2)):
            disc(img, x + .5, y + .5, 1.9, "outline")
        for (x, y) in ((2, 4), (5, 4), (3.5, 2)):
            disc(img, x + .5, y + .5, 1.2, "pink")
        _px(img, [(2, 4), (5, 4), (3, 2)], "pink_hi")
        _px(img, [(4, 0), (5, 0)], "moss")
    elif kind == "pilz":
        rect(img, 1, 1, 6, 4, OUT); rect(img, 2, 2, 5, 3, C("deny_hi")); _px(img, [(1, 1), (6, 1)], CLEAR)
        _px(img, [(2, 1), (3, 1), (4, 1), (5, 1)], "outline")
        _px(img, [(3, 2), (5, 3)], "white")
        rect(img, 3, 5, 4, 7, OUT); _px(img, [(3, 5), (3, 6), (4, 5), (4, 6)], "pale_hi")
        _px(img, [(2, 7), (5, 7)], "outline")
    else:
        disc(img, 3.5, 4.5, 3.4, "outline"); disc(img, 3.5, 4.5, 2.6, "moss")
        _px(img, [(2, 3), (4, 2), (5, 5)], "moss_hi"); _px(img, [(3, 6), (1, 5)], "moss_lo")
        _px(img, [(5, 3)], "gold_hi")
    return img


def boss_crown(f):
    img = blank(10, 6)
    rect(img, 0, 2, 9, 5, OUT)
    rect(img, 1, 3, 8, 4, C("gold"))
    for x in (1, 4, 5, 8):
        _px(img, [(x, 1), (x, 2)], "gold_hi" if x in (1, 8) else "gold")
    _px(img, [(0, 0), (1, 0), (2, 1), (3, 1), (4, 0), (5, 0), (6, 1), (7, 1), (8, 0), (9, 0), (0, 1), (9, 1)], "outline")
    rect(img, 1, 4, 8, 4, C("gold_lo"))
    _px(img, [(2, 3)], "deny_hi"); _px(img, [(5, 3)], "teal_hi"); _px(img, [(7, 3)], "violet_hi")
    _px(img, [(1, 1) if f == 0 else (8, 1)], "white")
    return img


def add_monster2(sheets):
    nf = [nest(f, "idle") for f in range(4)] + [nest(f, "hurt") for f in range(2)] + [nest(0, "empty")]
    sheets["monster_nest"] = sheet(nf, 24, 16, {"idle": ([0, 1, 2, 3], 4), "hurt": ([4, 5], 10), "empty": ([6], 1)})
    tf = [trap("set", 0), trap("set", 1)] + [trap("snap", f) for f in range(3)]
    sheets["trap"] = sheet(tf, 16, 16, {"set": ([0, 1], 2), "snap": ([2, 3, 4], 12)})
    sheets["item_food"] = sheet([food(k) for k in ("beere", "pilz", "moos")], 8, 8,
                                {"beere": ([0], 1), "pilz": ([1], 1), "moos": ([2], 1)})
    sheets["boss_crown"] = sheet([boss_crown(0), boss_crown(1)], 10, 6, {"idle": ([0, 1], 3)})
    add_new_animals(sheets)


# =========================================================== Höhlen lebendiger (Bestellung "Höhlen lebendiger machen")
from sprites_round2 import mix, wput, biome_base, BIOME
import sprites_round4 as R4
from sprites_round4 import mid_blank, shade, col_shape, MW, MH

CAVE_COLORS = {
    "mossy_hi": "#b8f08a", "mossy": "#5aa84a", "mossy_lo": "#2a5a34", "mossy_dk": "#12261c",
    "amber_hi": "#ffe0a0", "amber": "#ffa83a", "amber_lo": "#a8581a", "amber_dk": "#3a1c10",
    "hall_hi": "#b8c4dc", "hall": "#6a7894", "hall_lo": "#3a4460", "hall_dk": "#1a1e30",
    "jade_hi": "#c8ffd8", "jade": "#3ac88a", "jade_lo": "#1a7a5a", "jade_dk": "#0c2a24",
    "ghost_hi": "#f0f8ff", "ghost": "#a8c8f0", "ghost_lo": "#5a6aa0", "ghost_dk": "#1a1c3a",
    "sulf_hi": "#f8ff8a", "sulf": "#c8d83a", "sulf_lo": "#6a7a2a", "sulf_dk": "#22281a",
}
for _k, _v in CAVE_COLORS.items():
    M.PALETTE.setdefault(_k, _v)
BIOME.update({
    "moos": ("mossy_dk", "mossy_lo", "mossy"),
    "bernstein": ("amber_dk", "amber_lo", "amber"),
    "halle": ("hall_dk", "hall_lo", "hall"),
    "jade": ("jade_dk", "jade_lo", "jade"),
    "geist": ("ghost_dk", "ghost_lo", "ghost"),
    "schwefel": ("sulf_dk", "sulf_lo", "sulf"),
})
TAU = 6.28318


def bg_moos(v):
    img, rng = biome_base("moos", 211 + v)
    for i in range(7 + v * 2):   # weiche Moos-Polster
        x, y = rng.randrange(64), rng.randrange(64)
        r = rng.randrange(3, 7)
        for dy in range(-r, r + 1):
            for dx in range(-r - 2, r + 3):
                if (dx / (r + 2)) ** 2 + (dy / r) ** 2 <= 1:
                    wput(img, x + dx, y + dy, mix("mossy_lo", "deep", .45 if dy > -r // 2 else .3))
        wput(img, x - 1, y - r + 1, mix("mossy", "deep", .4))
    for i in range(14):
        x, y = rng.randrange(64), rng.randrange(64)
        for k in range(rng.randrange(2, 6)):   # Fäden
            wput(img, x, y + k, mix("mossy", "deep", .55))
    return img


def bg_bernstein(v):
    img, rng = biome_base("bernstein", 221 + v)
    for i in range(4 + v):
        x, y = rng.randrange(64), rng.randrange(64)
        rx, ry = rng.randrange(4, 8), rng.randrange(3, 6)
        for dy in range(-ry, ry + 1):
            for dx in range(-rx, rx + 1):
                if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1:
                    wput(img, x + dx, y + dy, mix("amber_lo", "deep", .3))
        wput(img, x - rx // 2, y - ry // 2, mix("amber_hi", "deep", .35))
        # eingeschlossenes Insekt: kleiner dunkler Körper mit Flügeln
        if i % 2 == 0:
            for (dx, dy) in ((0, 0), (1, 0), (2, 0), (1, -1), (1, 1)):
                wput(img, x + dx, y + dy, mix("amber_dk", "deep", .1))
            wput(img, x, y - 1, mix("amber", "deep", .2)); wput(img, x + 2, y - 1, mix("amber", "deep", .2))
    for i in range(10):
        wput(img, rng.randrange(64), rng.randrange(64), mix("amber", "deep", .45))
    return img


def bg_halle(v):
    img, rng = biome_base("halle", 231 + v)
    c, hi, lo = mix("hall_lo", "deep", .35), mix("hall", "deep", .5), mix("hall_dk", "deep", .1)
    # behauene Mauersteine
    for row in range(8):
        y = row * 8
        off = (row % 2) * 8
        for x in range(64):
            wput(img, x, y, lo)
        for x in range(off, 64 + off, 16):
            for k in range(8):
                wput(img, x, y + k, lo)
            wput(img, x + 1, y + 1, hi)
            wput(img, x + 2, y + 1, c)
    if v == 2:   # Säulenrest + Rune
        for y in range(64):
            for d in range(6):
                wput(img, 26 + d, y, hi if d == 0 else lo if d == 5 else c)
        for (dx, dy) in ((0, 0), (1, 1), (2, 2), (2, 0), (0, 2)):
            wput(img, 28 + dx, 30 + dy, mix("ghost", "deep", .35))
    return img


def bg_jade(v):
    img, rng = biome_base("jade", 241 + v)
    for i in range(4 + v):   # Adern
        x, y = rng.randrange(64), rng.randrange(64)
        dx = rng.choice((-1, 1))
        for k in range(30 + rng.randrange(30)):
            wput(img, x, y, mix("jade", "deep", .45))
            if k % 5 == 0:
                wput(img, x + 1, y, mix("jade_hi", "deep", .55))
            x += dx if rng.random() < .6 else 0
            y += 1 if rng.random() < .7 else 0
            if rng.random() < .08:
                dx = -dx
    for i in range(8):
        wput(img, rng.randrange(64), rng.randrange(64), mix("jade_hi", "deep", .4))
    return img


def bg_geist(v):
    img, rng = biome_base("geist", 251 + v)
    for band in range(4):   # Nebel-Schwaden
        y0 = band * 16 + rng.randrange(5)
        ph = rng.random() * TAU
        for x in range(64):
            y = y0 + round(2.5 * math.sin(x / 64 * TAU + ph))
            for k in range(3):
                if (x + k + band) % 3:
                    wput(img, x, y + k, mix("ghost_lo", "deep", .35 + k * .12))
    for i in range(6 + v * 2):
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix("ghost_hi", "deep", .5))
    return img


def bg_schwefel(v):
    img, rng = biome_base("schwefel", 261 + v)
    for i in range(6 + v * 2):   # gelbe Krusten
        x, y = rng.randrange(64), rng.randrange(64)
        for k in range(rng.randrange(4, 10)):
            wput(img, x + k, y + (k % 3 == 0), mix("sulf_lo", "deep", .25))
            if k % 2 == 0:
                wput(img, x + k, y - 1, mix("sulf", "deep", .45))
    for i in range(5):   # Bläschen-Löcher
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix("sulf_dk", "deep", .0)); wput(img, x + 1, y, mix("sulf_hi", "deep", .55))
    return img


NEW_BG8 = {"moos": bg_moos, "bernstein": bg_bernstein, "halle": bg_halle, "jade": bg_jade, "geist": bg_geist,
           "schwefel": bg_schwefel}


def mid_moos(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(14):   # hängende Moos-Vorhänge
        x = rng.randrange(MW)
        ln = rng.randrange(20, 90)
        w = rng.randrange(3, 8)
        for dx in range(-w, w + 1):
            l2 = int(ln * (1 - abs(dx) / (w + 1)) * (0.7 + 0.3 * rng.random()))
            for y in range(l2):
                c = shade("mossy_lo", 170) if dx < w else shade("mossy_dk", 200)
                wput(img, x + dx, y, c)
            wput(img, x + dx, l2, shade("mossy", 140))
    for x in range(MW):   # Moos-Hügel am Boden
        h = round(10 + 6 * math.sin(x / MW * TAU * 3) + 4 * math.sin(x / MW * TAU * 7 + 1))
        for dy in range(h):
            wput(img, x, MH - 1 - dy, shade("mossy", 140) if dy == h - 1 else shade("mossy_lo", 180))
    return img


def mid_bernstein(seed):
    img = R4.mid_drips(seed, "amber_lo", "amber_dk", "amber", glow="amber_hi")
    rng = random.Random(seed + 3)
    for i in range(10):   # Bernstein-Tropfen in der Luft
        x, y = rng.randrange(MW), rng.randrange(20, MH - 30)
        wput(img, x, y, shade("amber", 160)); wput(img, x, y + 1, shade("amber_lo", 180))
        wput(img, x - 1, y, shade("amber_hi", 120))
    return img


def mid_halle(seed):
    img, rng = mid_blank(), random.Random(seed)
    b, e, hi = shade("hall_lo", 190), shade("hall_dk", 220), shade("hall", 140)
    for x0 in (20, 108, 196):
        x0 += rng.randrange(-6, 7)
        broken = rng.randrange(0, 70) if x0 > 100 else 0
        for y in range(broken, MH):   # Säule mit Kanneluren
            for d in range(14):
                c = hi if d == 0 else e if d >= 12 else (e if d % 4 == 3 else b)
                wput(img, x0 + d, y, c)
        for d in range(-3, 17):   # Kapitell / Sockel
            for k in range(4):
                if not broken:
                    wput(img, x0 + d, 6 + k, hi if k == 0 else b)
                wput(img, x0 + d, MH - 5 + k, hi if k == 0 else b)
        if broken:   # abgebrochene Kante
            for d in range(14):
                wput(img, x0 + d, broken + (d * 7) % 5, hi)
    return img


def mid_jade(seed):
    return R4.mid_crystals(seed, "jade_lo", "jade_dk", "jade", "jade_hi")


def mid_geist(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(10):   # blasse Tropfsteine
        x = rng.randrange(MW)
        ln = rng.randrange(20, 80)
        w0 = rng.randrange(2, 5)
        col_shape(img, x, 0, ln, lambda t: round(w0 * (1 - t) ** 1.2), shade("ghost_lo", 120), shade("ghost_dk", 170),
                  shade("ghost", 90))
    for band in range(5):   # Schleier-Bänder
        y0 = 40 + band * 28
        ph = rng.random() * TAU
        for x in range(MW):
            y = y0 + round(5 * math.sin(x / MW * TAU * 2 + ph))
            if (x // 3 + band) % 4:
                wput(img, x, y, shade("ghost", 60)); wput(img, x, y + 1, shade("ghost_hi", 40))
    return img


def mid_schwefel(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(6):   # Schlote mit gelber Krone
        x = 20 + i * 42 + rng.randrange(-10, 11)
        h = rng.randrange(20, 70)
        w0 = rng.randrange(4, 8)
        col_shape(img, x, MH - h, MH, lambda t: round(w0 * (0.55 + 0.45 * t)), shade("sulf_dk", 200), shade("deep" if False else "sulf_dk", 230),
                  shade("sulf_lo", 160))
        for dx in range(-w0 + 2, w0 - 1):
            wput(img, x + dx, MH - h, shade("sulf", 200)); wput(img, x + dx, MH - h + 1, shade("sulf_lo", 200))
        wput(img, x, MH - h - 1, shade("sulf_hi", 200))
        for k in range(rng.randrange(3, 6)):   # Dampf
            wput(img, x + (k % 2), MH - h - 4 - k * 5, shade("sulf_hi", 70))
    return img


MID8 = {"moos": lambda: mid_moos(401), "bernstein": lambda: mid_bernstein(402), "halle": lambda: mid_halle(403),
        "jade": lambda: mid_jade(404), "geist": lambda: mid_geist(405), "schwefel": lambda: mid_schwefel(406)}


def add_biomes8(sheets):
    from sprites_round1 import append
    fr, rel = [], {}
    for name, fn in NEW_BG8.items():
        for v in (1, 2):
            rel[f"bg_{name}_{v}"] = ([len(fr)], 1)
            fr.append(fn(v))
    append(sheets, "biome_bg", fr, rel)
    fr, rel = [], {}
    for name, fn in MID8.items():
        rel[f"mid_{name}"] = ([len(fr)], 1)
        fr.append(fn())
    append(sheets, "biome_mid", fr, rel)


# ---- Hintergrund-Wunder 160x96 (gedämpft, Mittelpunkt = Bildmitte)
WW, WH = 160, 96


class Mask:
    def __init__(self):
        self.m = {}   # (x,y) -> Farbname (Füllung)

    def ell(self, cx, cy, rx, ry, c, keep=False):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if rx > 0 and ry > 0 and ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                    if not (keep and (x, y) in self.m):
                        self.m[(x, y)] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.m[(x, y)] = c

    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            n = len(pts)
            for i in range(n):
                (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
                if (y1 <= y + .5 < y2) or (y2 <= y + .5 < y1):
                    xs.append(x1 + (y + .5 - y1) * (x2 - x1) / (y2 - y1))
            xs.sort()
            for a, b in zip(xs[::2], xs[1::2]):
                for x in range(int(round(a)), int(round(b))):
                    self.m[(x, y)] = c

    def line(self, x0, y0, x1, y1, w, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / n
            self.ell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w, w, c)

    def erase(self, pts):
        for p in pts:
            self.m.pop(p, None)

    def render(self, ramps, dim=.42):
        """ramps: Farbname -> (hi, mid, lo). Licht von links oben, Umriss sehr dunkel."""
        img = Image.new("RGBA", (WW, WH), CLEAR)
        m = self.m
        for (x, y), c in m.items():
            if not (0 <= x < WW and 0 <= y < WH):
                continue
            hi, md, lo = ramps[c]
            edge = any((x + dx, y + dy) not in m for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge:
                col = mix("outline", "deep", .5)
            elif any(m.get(q) != c for q in ((x - 1, y - 1), (x, y - 2), (x - 2, y), (x - 1, y - 2))):
                col = mix(hi, "deep", dim)
            elif any(q not in m for q in ((x + 2, y), (x, y + 2), (x + 1, y + 1), (x + 3, y + 1))):
                col = mix(lo, "deep", dim)
            elif (x + y) % 2 and any(q not in m for q in ((x + 4, y), (x, y + 4))):
                col = mix(lo, "deep", dim)
            else:
                col = mix(md, "deep", dim)
            img.putpixel((x, y), col)
        return img


def glowpx(img, pts, c, a=255):
    for (x, y) in pts:
        if 0 <= x < WW and 0 <= y < WH:
            r, g, b, _ = rgba(c)
            img.putpixel((x, y), (r, g, b, a))


BONE = ("bone_hi", "bone", "bone_lo")
STONE = ("stone_hi", "stone", "stone_lo")


def wonder_skelett(f):
    mk = Mask()
    # Schädel links, liegend
    mk.ell(30, 62, 17, 13, "b")
    mk.poly([(16, 64), (48, 60), (52, 74), (20, 76)], "b")   # Kiefer
    mk.erase([(x, y) for x in range(20, 50) for y in range(70, 72) if x % 4])
    # Wirbelsäule
    for i in range(14):
        x = 52 + i * 7
        y = 60 + round(3 * math.sin(i / 3))
        mk.ell(x, y, 3, 3, "b")
    # Rippen
    for i in range(8):
        x = 62 + i * 9
        y = 60 + round(3 * math.sin((i * 9 / 7 + 1) / 3))
        h = 22 - abs(i - 3) * 2
        for k in range(h):
            xx = x + round(6 * math.sin(k / h * 3.1))
            mk.ell(xx, y - 3 - k, 1.4, 1.2, "b")
            if k < h // 3:
                mk.ell(xx - 1, y + 3 + k, 1.2, 1.2, "b")
    # Beinknochen
    mk.line(140, 62, 150, 84, 2.2, "b"); mk.line(132, 64, 128, 86, 2.2, "b")
    mk.ell(150, 86, 4, 2, "b"); mk.ell(128, 87, 4, 2, "b")
    img = mk.render({"b": BONE}, .5)
    # Augenhöhle (leer, ganz schwach leuchtend)
    for (x, y) in [(28, 58), (29, 58), (28, 59), (29, 59), (27, 59), (30, 59), (28, 60), (29, 60)]:
        img.putpixel((x, y), mix("outline", "deep", .4))
    glowpx(img, [(29, 59)], "teal", 140 if f == 0 else 200)
    # Boden-Haufen
    for x in range(8, 156):
        h = round(3 + 2 * math.sin(x / 9))
        for dy in range(h):
            if img.getpixel((x, WH - 1 - dy))[3] == 0:
                img.putpixel((x, WH - 1 - dy), mix("stone_lo", "deep", .55))
    return img


def wonder_schiff(f):
    mk = Mask()
    # schiefer Rumpf
    mk.poly([(18, 50), (146, 40), (136, 74), (34, 84)], "w")
    mk.poly([(118, 42), (150, 30), (146, 42)], "w")   # Bug
    # Deckaufbau hinten
    mk.poly([(22, 40), (52, 37), (54, 50), (22, 52)], "w")
    # Mast gebrochen
    mk.line(84, 46, 80, 12, 2, "m")
    mk.poly([(77, 12), (84, 8), (82, 14)], "m")
    # Segelfetzen
    mk.poly([(82, 16), (104, 20), (100, 30), (92, 26), (82, 32)], "s")
    img = mk.render({"w": ("wood", "wood", "wood_lo"), "m": ("wood", "wood_lo", "wood_lo"),
                     "s": ("pale_hi", "pale", "pale_lo")}, .5)
    # Plankenfugen
    for k in range(5):
        for x in range(24, 140):
            y = round(54 + k * 6 - (x - 24) * 0.08 + (x - 24) * k * 0.004)
            if img.getpixel((x, y))[3] and (x + k * 3) % 13:
                img.putpixel((x, y), mix("wood_lo", "deep", .65))
    # Bullaugen, schwach glimmend
    for i, x in enumerate((50, 72, 94, 116)):
        y = round(60 - (x - 24) * 0.08)
        for (dx, dy) in ((0, 0), (1, 0), (0, 1), (1, 1)):
            glowpx(img, [(x + dx, y + dy)], "lake" if (i + f) % 3 else "lake_hi", 150)
    # Seegras / Sand
    for x in range(10, 152, 5):
        h = 4 + (x * 7) % 9
        for k in range(h):
            if img.getpixel((x + (k // 3) % 2, WH - 1 - k))[3] == 0:
                img.putpixel((x + (k // 3) % 2, WH - 1 - k), mix("moss_lo", "deep", .55))
    return img


def wonder_drache(f):
    br = (0, 1, 2, 1)[f]
    mk = Mask()
    mk.ell(80, 66 - br * .5, 40, 22 + br * .5, "d")            # Körper
    mk.ell(52, 52 - br * .5, 18, 12, "d", keep=True)             # Flügel-Buckel
    mk.poly([(40, 46), (64, 30), (74, 44)], "w")                 # gefalteter Flügel
    # Schwanz rund um den Körper
    for i in range(40):
        t = i / 40
        x = 120 + 18 * math.cos(t * 3.2) - 0
        y = 70 + 18 * math.sin(t * 3.2)
        mk.ell(x - t * 70, y + 4 - t * 2, 6 * (1 - t) + 2, 5 * (1 - t) + 2, "d")
    # Kopf ruht vorne
    mk.ell(30, 76, 14, 9, "d")
    mk.poly([(18, 72), (6, 78), (18, 84)], "d")
    mk.poly([(36, 67), (44, 58), (42, 70)], "h")                 # Horn
    # Rückenzacken
    for i in range(7):
        x = 64 + i * 9
        y = 44 + abs(i - 3) * 1.5 - br * .5
        mk.poly([(x - 3, y + 2), (x, y - 5), (x + 3, y + 2)], "h")
    mk.ell(84, 80 - br * .5, 30, 6, "b", keep=False)              # heller Bauch
    img = mk.render({"d": ("dragon_hi", "dragon", "dragon_lo"), "w": ("dragon", "dragon_lo", "dragon_lo"),
                     "h": ("bone_hi", "bone", "bone_lo"), "b": ("gold_hi", "gold", "gold_lo")}, .5)
    for y in range(72, 88, 3):                                      # Bauch-Schuppen
        for x in range(56, 114, 4):
            if img.getpixel((x, y))[3] and img.getpixel((x, y)) == mix("gold", "deep", .5):
                img.putpixel((x, y), mix("gold_lo", "deep", .5))
    rng = random.Random(3)
    for i in range(70):                                             # Schuppen-Punkte
        x, y = rng.randrange(44, 120), rng.randrange(46, 72)
        if img.getpixel((x, y)) == mix("dragon", "deep", .5):
            img.putpixel((x, y), mix("dragon_lo", "deep", .5))
    # geschlossenes Auge + Atem-Rauch
    for x in range(26, 31):
        img.putpixel((x, 73), mix("outline", "deep", .3))
    if f in (1, 2):
        for k in range(f + 1):
            glowpx(img, [(4 - k, 76 - k * 3), (5 - k, 75 - k * 3)], "smoke", 90)
    # Glut unter den Schuppen (atmet)
    for (x, y) in ((70, 78), (90, 80), (104, 74), (80, 70)):
        glowpx(img, [(x, y)], "torch", 120 + br * 45)
    return img


def wonder_golem(f):
    mk = Mask()
    mk.rect(56, 30, 104, 74, "s")            # Rumpf
    mk.rect(66, 10, 94, 32, "s")             # Kopf
    mk.rect(40, 34, 56, 70, "s"); mk.rect(104, 34, 120, 70, "s")     # Arme
    mk.rect(36, 66, 58, 80, "s"); mk.rect(102, 66, 124, 80, "s")     # Fäuste auf den Knien
    mk.rect(50, 74, 76, 95, "s"); mk.rect(84, 74, 110, 95, "s")      # Beine
    img = mk.render({"s": STONE}, .45)
    # Fugen
    for y in (52, 74):
        for x in range(57, 104):
            if img.getpixel((x, y))[3]:
                img.putpixel((x, y), mix("stone_dk", "deep", .4))
    # Moos oben
    rng = random.Random(9)
    for x in range(40, 121):
        for y in range(8, 96):
            if img.getpixel((x, y))[3] and (y == 0 or img.getpixel((x, y - 1))[3] == 0):
                for k in range(rng.randrange(1, 4)):
                    if img.getpixel((x, y + k))[3]:
                        img.putpixel((x, y + k), mix("mossy" if k == 0 else "mossy_lo", "deep", .45))
                break
    # Augen glimmen
    a = 170 if f == 0 else 230
    glowpx(img, [(72, 20), (73, 20), (86, 20), (87, 20)], "teal_hi", a)
    glowpx(img, [(80, 44), (79, 45), (81, 45), (80, 46)], "teal", a - 60)   # Rune auf der Brust
    return img


def wonder_wurzel(f):
    mk = Mask()
    rng = random.Random(21)
    # dicker Stamm von oben, teilt sich in Wurzeln
    for i in range(60):
        t = i / 60
        mk.ell(80 + 6 * math.sin(t * 3), t * 50, 20 - t * 6, 3, "r")
    for k in range(6):
        ang = -0.9 + k * 0.36
        x, y, w = 80.0, 48.0, 9 - abs(k - 2.5)
        for s in range(46):
            x += math.sin(ang) * 1.6
            y += math.cos(ang) * 1.0
            ang += (rng.random() - .5) * .12
            mk.ell(x, y, max(1, w * (1 - s / 50)), max(1, w * (1 - s / 50)), "r")
    img = mk.render({"r": ("wood", "wood_lo", "choco_lo")}, .45)
    # Rinden-Rillen
    for x in range(60, 100, 5):
        for y in range(0, 44):
            if img.getpixel((x + (y // 9) % 2, y))[3]:
                img.putpixel((x + (y // 9) % 2, y), mix("choco_lo", "deep", .5))
    # Leuchtknospen (pulsieren)
    buds = [(64, 30), (96, 22), (40, 72), (120, 78), (76, 60), (104, 62), (52, 88), (140, 90)]
    for i, (x, y) in enumerate(buds):
        on = (i + f) % 3 != 0
        glowpx(img, [(x, y)], "mint_hi" if on else "mint", 230 if on else 150)
        glowpx(img, [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)], "mint", 90 if on else 50)
    return img


def wonder_tor(f):
    mk = Mask()
    mk.rect(34, 20, 54, 95, "s"); mk.rect(106, 20, 126, 95, "s")    # Pfeiler
    for i in range(30):   # Bogen
        t = i / 29 * math.pi
        mk.ell(80 - 36 * math.cos(t), 22 - 16 * math.sin(t), 9, 7, "s")
    mk.rect(28, 90, 60, 95, "s"); mk.rect(100, 90, 132, 95, "s")
    mk.erase([(x, y) for x in range(120, 127) for y in range(14, 34) if x + y > 140])   # abgebrochene Ecke
    img = mk.render({"s": ("hall_hi", "hall", "hall_lo")}, .45)
    for y in range(24, 92, 8):   # Steinfugen
        for x in list(range(35, 54)) + list(range(107, 126)):
            if img.getpixel((x, y))[3]:
                img.putpixel((x, y), mix("hall_dk", "deep", .4))
    # Runen leuchten abwechselnd
    runes = [[(0, 0), (0, 1), (0, 2), (1, 1)], [(0, 0), (1, 1), (2, 2), (2, 0)], [(1, 0), (0, 1), (1, 2), (2, 1)],
             [(0, 0), (1, 0), (1, 1), (1, 2)]]
    for i, y in enumerate(range(32, 84, 13)):
        for (px_, side) in ((42, 0), (114, 1)):
            on = (i + side + f) % 2 == 0
            glowpx(img, [(px_ + dx, y + dy) for (dx, dy) in runes[(i + side) % 4]], "violet_hi" if on else "violet",
                   230 if on else 120)
    # schwaches Leuchten im Tor
    for y in range(30, 95, 3):
        for x in range(60 + (y % 6), 100, 6):
            glowpx(img, [(x, y)], "violet", 40 + f * 20)
    return img


def add_wonders(sheets):
    frames, anims = [], {}
    for name, fn, n, fps in (("skelett", wonder_skelett, 2, 1), ("schiff", wonder_schiff, 3, 1),
                             ("drache", wonder_drache, 4, 1), ("golem", wonder_golem, 2, 1),
                             ("wurzel", wonder_wurzel, 3, 1), ("tor", wonder_tor, 2, 1)):
        anims["wonder_" + name] = ([len(frames) + i for i in range(n)], fps)
        frames += [fn(i) for i in range(n)]
    sheets["wonder"] = sheet(frames, WW, WH, anims)


# =========================================================== Expedition 2 (Bestellung "Expedition 2 ausbauen")
# Ein Sheet = eine Framegröße: alles 16x16, kleinere Dinge sitzen mittig im Frame.
def center16(img):
    out = blank(16, 16)
    out.alpha_composite(img, ((16 - img.width) // 2, (16 - img.height) // 2))
    return out


def goal_ruine(v):
    img = blank(16, 16)
    a = 200
    st = [C("hall_hi")[:3] + (a,), C("hall")[:3] + (a,), C("hall_lo")[:3] + (a,)]
    if v == 0:   # Mauerstück
        for row, (x0, x1) in enumerate(((2, 13), (1, 9), (4, 14))):
            y = 5 + row * 3
            for x in range(x0, x1 + 1):
                for k in range(3):
                    img.putpixel((x, y + k), st[2] if k == 2 or x in (x0, x1) else st[1])
            for x in range(x0 + 3, x1, 5):
                img.putpixel((x, y), st[2]); img.putpixel((x, y + 1), st[2])
            img.putpixel((x0 + 1, y), st[0])
    elif v == 1:   # Säulenrest
        for y in range(4, 15):
            for x in range(5, 11):
                img.putpixel((x, y), st[0] if x == 5 else st[2] if x == 10 else st[2] if x == 8 else st[1])
        for x in range(4, 12):
            img.putpixel((x, 14), st[2])
            img.putpixel((x, 4 + (x % 3 == 0)), st[0])
    else:   # Runenplatte
        for y in range(3, 14):
            for x in range(3, 13):
                img.putpixel((x, y), st[2] if x in (3, 12) or y in (3, 13) else st[1])
        for (x, y) in ((6, 6), (7, 7), (8, 8), (9, 6), (6, 9), (7, 10), (9, 10)):
            img.putpixel((x, y), C("violet_hi"))
    return img


def goal_pilz(v):
    img = blank(16, 16)
    spots = [((4, 11, 2.6), (10, 9, 3.2)), ((7, 10, 3.4), (12, 12, 2)), ((3, 12, 2), (8, 11, 2.4), (12, 10, 2.8))][v]
    for (x, y, r) in spots:
        for yy in range(int(y), 16):
            _px(img, [(int(x), yy)], "pale_hi")
        disc(img, x, y - 1, r + .8, "outline")
        disc(img, x, y - 1, r, "shroom")
        _px(img, [(int(x - r / 2), int(y - 1 - r / 2))], "shroom_hi")
        _px(img, [(int(x + 1), int(y - 1))], "pink_hi")
        for yy in range(int(y + r - 1), 16):
            _px(img, [(int(x), yy)], "pale_hi")
    return img


def goal_kristall(f):
    img = blank(16, 16)
    for (x, h, w) in ((4, 8, 1), (8, 12, 2), (12, 7, 1)):
        for k in range(h):
            ww = w if k < h - 2 else 0
            for dx in range(-ww - 1, ww + 2):
                c = "outline" if abs(dx) == ww + 1 else ("teal_hi" if dx < 0 else "teal" if dx == 0 else "teal_lo")
                _px(img, [(x + dx, 15 - k)], c)
        _px(img, [(x, 15 - h)], "outline")
    sh = [(8, 6 + f * 2), (4, 10 + (f % 2)), (12, 12 - (f % 3))]
    for p in sh:
        _px(img, [p], "white")
    return img


def goal_lager(v):
    img = blank(16, 16)
    if v == 0:   # Kiste
        rect(img, 2, 6, 13, 15, OUT); rect(img, 3, 7, 12, 14, C("wood"))
        rect(img, 3, 7, 12, 7, C("toast_hi")); rect(img, 3, 10, 12, 10, C("wood_lo"))
        _px(img, [(3 + i, 7 + i * 7 // 9) for i in range(10)], "wood_lo")
        _px(img, [(7, 11), (8, 11)], "gold")
    else:   # Fass
        rect(img, 4, 4, 11, 15, OUT); rect(img, 5, 5, 10, 14, C("wood"))
        _px(img, [(3, y) for y in range(6, 14)] + [(12, y) for y in range(6, 14)], "outline")
        rect(img, 4, 6, 11, 13, C("wood")); _px(img, [(4, y) for y in range(6, 14)], "toast")
        for y in (6, 12):
            rect(img, 4, y, 11, y, C("metal_lo"))
        _px(img, [(9, y) for y in range(5, 15)], "wood_lo")
        rect(img, 5, 4, 10, 4, C("toast_hi"))
    return img


def pocket(kind, f):
    img = blank(16, 16)
    hi, md, lo = (("sky_hi", "sky", "sky_lo") if kind == "water" else ("mint_hi", "moss", "moss_lo"))
    wob = [0, .5, 0, -.5][f] if kind == "gas" else 0
    disc(img, 8, 8.5, 6.4 + wob, "outline")
    disc(img, 8, 8.5, 5.6 + wob, lo)
    disc(img, 7.4, 8, 4.4 + wob, md)
    _px(img, [(5, 5), (6, 5), (5, 6)], hi)
    if kind == "water":
        for i, (x, y0) in enumerate(((7, 12), (10, 11), (9, 13))):
            y = y0 - ((f + i * 2) % 4) * 2
            if 3 <= y <= 13:
                _px(img, [(x, y)], "white")
        _px(img, [(4, 9 + (f % 2)), (12, 9 + ((f + 1) % 2))], "sky_lo")
    else:
        for i in range(3):
            a = (f / 4 + i / 3) * TAU
            _px(img, [(int(8 + 3 * math.cos(a)), int(9 + 2.5 * math.sin(a)))], hi)
        _px(img, [(8, 2 - (f % 2) + 1)], "mint_hi")
    return img


def pump(f):
    img = blank(12, 10)
    rect(img, 4, 3, 7, 9, OUT); rect(img, 5, 4, 6, 9, C("wood"))
    rect(img, 2, 8, 9, 9, OUT); rect(img, 3, 8, 8, 8, C("wood_lo"))
    _px(img, [(7, 5), (8, 5), (9, 6)], "metal")             # Ausguss
    if f in (1, 2):
        _px(img, [(9, 7)], "sky_hi")
    ang = [-2, 0, 2, 0][f]
    for k in range(6):   # Schwengel
        _px(img, [(5 - k, 3 + (ang * k) // 4)], "wood" if k < 5 else "toast_hi")
    _px(img, [(5, 2), (6, 2)], "outline")
    return img


def vent(f):
    img = blank(12, 10)
    rect(img, 1, 0, 10, 9, OUT); rect(img, 2, 1, 9, 8, C("metal_lo"))
    cx, cy = 5.5, 4.5
    for i in range(4):
        a = (i / 4 + f / 16) * TAU
        for r in (1, 2, 3):
            _px(img, [(int(round(cx + r * math.cos(a))), int(round(cy + r * math.sin(a))))], "metal_hi")
    _px(img, [(5, 4), (6, 4), (5, 5), (6, 5)], "outline")
    return img


def camp_tent(v):
    img = blank(16, 12)
    hi, md, lo = (("sky_hi", "sky", "sky_lo") if v == 0 else ("clay_hi", "clay", "clay_lo"))
    for y in range(1, 12):
        w = int(y * 0.75)
        rect(img, 8 - w - 1, y, 7 + w + 1, y, OUT)
        if w:
            rect(img, 8 - w, y, 7 + w, y, C(md))
            _px(img, [(8 - w, y)], hi); _px(img, [(7 + w, y)], lo)
    for y in range(5, 12):   # Eingang
        _px(img, [(7, y), (8, y)], "outline")
        if y > 7:
            _px(img, [(6, y), (9, y)], "outline" if y == 11 else "night")
    _px(img, [(7, 0), (8, 0)], "wood")
    return img


def camp_fire(f):
    img = blank(8, 8)
    _px(img, [(0, 7), (1, 6), (6, 6), (7, 7)], "wood")
    _px(img, [(1, 7), (2, 7), (5, 7), (6, 7)], "wood_lo")
    hs = [(3, 4, 3), (4, 3, 4), (3, 4, 4), (4, 4, 3)][f]   # Flammenhöhe links, mitte, rechts
    for i, h in enumerate(hs):
        x = 2 + i + (1 if i == 2 else 0) - (0)
        x = (2, 3, 5)[i] if i != 1 else 4
        for k in range(h):
            _px(img, [(x if k < h - 1 else x + (f + i) % 2 - (i == 2), 6 - k)], "torch_hi" if k < 1 else "torch" if k < h - 1 else "deny_hi")
    _px(img, [(3, 6), (4, 6)], "white")
    _px(img, [((1 + f * 2) % 7, 0)], "ember")
    return img


def cable_car(f):
    img = blank(14, 12)
    sw = f
    _px(img, [(6, 0), (7, 0)], "metal_hi")                   # Rolle am Seil
    _px(img, [(6 + sw, 1), (6 + sw, 2), (7 + sw, 3)], "metal")
    rect(img, 1 + sw, 4, 12 + sw, 11, OUT)
    rect(img, 2 + sw, 5, 11 + sw, 10, C("deny_hi"))
    rect(img, 2 + sw, 5, 11 + sw, 5, C("pink_hi"))
    rect(img, 3 + sw, 6, 10 + sw, 8, C("torch"))             # Fenster, warm beleuchtet
    _px(img, [(6 + sw, 6), (6 + sw, 7), (6 + sw, 8)], "outline")
    _px(img, [(3 + sw, 6)], "torch_hi")
    rect(img, 2 + sw, 10, 11 + sw, 10, C("pink_lo"))
    return img


def add_expedition2(sheets):
    fr, an = [], {}

    def add(name, frames, fps):
        an[name] = ([len(fr) + i for i in range(len(frames))], fps)
        fr.extend(center16(f) if f.size != (16, 16) else f for f in frames)

    add("goal_ruine", [goal_ruine(v) for v in range(3)], 0)
    add("goal_pilz", [goal_pilz(v) for v in range(3)], 0)
    add("goal_kristall", [goal_kristall(f) for f in range(4)], 5)
    add("goal_lager", [goal_lager(v) for v in range(2)], 0)
    add("pocket_water", [pocket("water", f) for f in range(4)], 5)
    add("pocket_gas", [pocket("gas", f) for f in range(4)], 4)
    add("pump", [pump(f) for f in range(4)], 6)
    add("vent", [vent(f) for f in range(4)], 10)
    add("camp_tent", [camp_tent(v) for v in range(2)], 0)
    add("camp_fire", [camp_fire(f) for f in range(4)], 8)
    add("cable_car", [cable_car(f) for f in range(2)], 2)
    sheets["expedition2"] = sheet(fr, 16, 16, an)


def add_round8(sheets):
    add_kind_skins(sheets)
    add_villager_jobs(sheets)
    add_carry(sheets)
    add_house_styles(sheets)
    add_village_deco(sheets)
    add_monster2(sheets)
    add_biomes8(sheets)
    add_wonders(sheets)
    add_expedition2(sheets)
