"""Runde 8 (Grafik "Jeder Lauf anders").

Herausforderungs- und Tagesaufgaben-Icons, Wetter (Regen, Schnee, Nebel, Sternschnuppen, Pfützen/Schneedecke),
Ereignis-Ketten-Effekte, Kernbruch-Rückblick, Ruhmeshalle (Gebäude, Porträt-Rahmen, Namensschilder, Ehrentafel),
Automatik-Stufen, weitere Varianten und eine neue Seitenhöhle "Korallengrotte".
Dateinamen und Maße stehen in assets/README.md (Abschnitt Runde 8).

Wird von make_sprites.main() nach Runde 7 aufgerufen: add_round10(sheets).
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import rgba, strip, rect, halo
from sprites_round1 import blank, frames_of, put, outline, disc, append
from sprites_round7 import sheet, grid
from sprites_round2 import mix, wput, biome_base, ICON_KEY
from sprites_round4 import mid_blank, shade, col_shape, MW, MH
from sprites_round9 import C, px, blend, hue, star4, hue_shift, icon_img, OUT

NEW_COLORS = {
    "cor_hi": "#ffc2cf", "cor": "#ff6f8e", "cor_lo": "#b03c66", "cor_dk": "#4e1838",
    "sea_hi": "#a8f2ff", "sea": "#33b4d4", "sea_lo": "#1a6390", "sea_dk": "#0c2748",
    "rain": "#8fb8ff", "rain_hi": "#d8e8ff", "snow_lo": "#b8c4e8", "fog": "#d8d0f0",
    "bronze_hi": "#f6c08e", "bronze": "#c87a44", "bronze_lo": "#7a4422",
    "marble_hi": "#fbf6ff", "marble": "#dcd2ee", "marble_lo": "#a497c4",
    "velvet": "#8a1e46", "velvet_hi": "#c83a6a", "velvet_lo": "#4e0e28",
}
for _k, _v in NEW_COLORS.items():
    M.PALETTE.setdefault(_k, _v)

# Stufen-Farben (Bronze, Silber, Gold, Lila, Diamant)
TIERS = [("bronze_hi", "bronze", "bronze_lo"), ("#ffffff", "#c8cce0", "#7a80a0"), ("gold_hi", "gold", "gold_lo"),
         ("violet_hi", "violet", "violet_lo"), ("teal_hi", "#7ff6ff", "teal_lo")]


def frame_box(W, H):
    return blank(W, H)


def center(dst, src, dy=0):
    dst.alpha_composite(src, ((dst.width - src.width) // 2, (dst.height - src.height) // 2 + dy))
    return dst


def bottom(dst, src, dx=0):
    dst.alpha_composite(src, ((dst.width - src.width) // 2 + dx, dst.height - src.height))
    return dst


def gkey(**extra):
    k = {ch: C(v) if isinstance(v, str) else v for ch, v in ICON_KEY.items()}
    k.update({ch: C(v) for ch, v in extra.items()})
    return k


def g(rows, **extra):
    wd = max(len(r) for r in rows)
    return grid([r.ljust(wd, ".") for r in rows], gkey(**extra))


# =========================================================== UI-Icons (12x12, je auch _glow)
R8_ICONS = {
    # Herausforderung: rote Fahne
    "challenge": ["kk.......", "kdkkkkk..", "kdrRrrrk.", "kdrrRrrrk", "kdrrrrrk.", "kdkkkkk..", "kd.......",
                  "kd.......", "kd.......", "kD.......", "kk......."],
    # Tempo: Sanduhr
    "ch_tempo": ["kkkkkkkkk", "kDdddddDk", ".kyyyyyk.", "..kyyyk..", "...kyk...", "...kyk...", "..keyek..",
                 ".keeyeek.", ".keyyyek.", "kDdddddDk", "kkkkkkkkk"],
    # Ohne Packs: Pack mit rotem Strich
    "ch_nopack": ["kkkkkkkkr", "kvVvVvvrr", "kkkkkkrrk", "kvvvvrrvk", "kvvyrrvvk", "kvyrrhvvk", "kvrryvvvk",
                  "krrvvvvvk", "rrVvVvVvk", "rkkkkkkkk"],
    # Allein: ein Krümel
    "ch_solo": ["..kkkkk..", ".kccccck.", "kcccccccк".replace("к", "k"), "kckccckck", "kccccccck", "kcccccccк".replace("к", "k"),
                "kccCCCcck", ".kcccccк.".replace("к", "k"), "..kkkkk.."],
    # Dunkel: Mond
    "ch_dunkel": ["...kkkk..", "..kyyk...", ".kyyk....", "kyyk...h.", "kyyk.....", "kyyk.....", "kyyyk..h.",
                  ".kyyykkk.", "..kkyyyk.", "....kkk.."],
    # Hart: Schädel
    "ch_hart": ["..kkkkk..", ".kaaaaak.", "kaaaaaaak", "kakkakkak", "kakkakkak", "kaaakaaak", ".kaaaaak.",
                "..kakak..", "..kkkkk.."],
    # Monster: Schleim
    "ch_monster": ["...kkk...", ".kkgggkk.", "kgggggggk", "kgwkgkwgk", "kgwkgkwgk", "kgggggggk", "kgGgggGgk",
                   "kGgGgGgGk", "kkkkkkkkk"],
    # geschafft: Medaille mit Haken
    "ch_done": [".kk...kk.", ".kpk.kpk.", "..kpkpk..", "..kkkkk..", ".kyyyyyk.", "kyyyyyGyk", "kyyyyGyyk",
                "kyGyGyyyk", "kyyGyyyyk", ".kYYYYYk.", "..kkkkk.."],
    # Tagesaufgabe: Kalender
    "daily": [".k.....k.", "kkkkkkkkk", "krrrrrrrk", "kkkkkkkkk", "kwwwwwwwk", "kwkwkwkwk", "kwwwwwwwk",
              "kwkwkwyyk", "kwwwwwyyk", "kkkkkkkkk"],
    # Tagesaufgabe erledigt
    "daily_done": [".k.....k.", "kkkkkkkkk", "kgggggggk", "kkkkkkkkk", "kwwwwwwgk", "kwwwwwggk", "kgwwwggwk",
                   "kggwggwwk", "kwgggwwwk", "kkkkkkkkk"],
    # Serie: Flamme
    "streak": ["...k.....", "..kfk....", "..kfk.k..", ".kfFfkfk.", ".kfFFfffk", "kfFyyFffk", "kfFyhyFfk",
               "kfFyyyFfk", ".kfFFFfk.", "..kkkkk.."],
    # Automatik-Stufe hoch: Zahnrad mit Pfeil
    "auto_up": ["...kk.k..", ".k.kmkyk.", "kmkkmkyyk", ".kmmmkyyy", "kmmkkkkyk", "kmk...kyk", "kmmk..kyk",
                ".kmmkkmk.", "kmk.kmkmk", "kk..kk.k."],
    # Wetter
    "wx_rain": ["..kkkk...", ".kwwwwkk.", "kwwwwwwwk", "kwwwwwwwk", ".kkkkkkk.", "..s..s...", ".s..s..s.",
                ".S.s..S..", "..S..s...", "....S...."],
    "wx_snow": ["....k....", ".k.kwk.k.", "..kwwwk..", ".kkwkwkk.", "kwwkwkwwk", ".kkwkwkk.", "..kwwwk..",
                ".k.kwk.k.", "....k...."],
    "wx_fog": ["..kkkkk..", ".kaaaaak.", "kkkkkkkkk", "kaaaaaaak", "kkkkkkkkk", ".kaaaaaak", ".kkkkkkkk",
               "kaaaaak..", "kkkkkkk.."],
    "wx_star": ["......kk.", ".....khhk", "....khyhk", "...kyhyk.", "..kyyk...", ".kYyk....", "kYYk.....",
                "kYk......", "kk......."],
    "wx_sun": ["....k....", ".k..k..k.", "..kkkkk..", "..kyyyk..", "kkkyhyykk", "..kyyyk..", "..kkkkk..",
               ".k..k..k.", "....k...."],
    # Ereignis-Kette: zwei Kettenglieder
    "chain": [".kkkk....", "kmMMmk...", "kMk.kMk..", "kmk.kmkk.", ".kmkkmMmk", "..kkmk.kMk", "...kMk.kmk",
              "....kmMMk.", ".....kkkk."],
    # Kernbruch-Rückblick: Schriftrolle
    "recap": [".kkkkkkk.", "kaAaaaaak", ".kkaaaaak", "..kaeeeak", "..kaaaaak", "..kaeeeak", "..kaaaaak",
              "..kaeeakk", "..kaaaaAk", "...kkkkk."],
    # Ruhmeshalle: Lorbeerkranz
    "fame": ["..g...g..", ".gk...kg.", "gk.....kg", "gk.....kg", "gk.....kg", ".gk...kg.", "..gk.kg..",
             "...kyk...", "..kyhyk..", "...kyk..."],
    # Porträt
    "portrait": ["kkkkkkkkk", "kyyyyyyyk", "kysssssyk", "kysckcsyk", "kyscccsyk", "kyccCccyk", "kycccccyk",
                 "kyyyyyyyk", "kkkkkkkkk"],
}
R8_GLOW = {"challenge": "deny_hi", "ch_tempo": "gold_hi", "ch_nopack": "deny_hi", "ch_solo": "crumb_hi",
           "ch_dunkel": "violet_hi", "ch_hart": "pale_hi", "ch_monster": "moss_hi", "ch_done": "gold_hi",
           "daily": "sky_hi", "daily_done": "moss_hi", "streak": "torch_hi", "auto_up": "gold_hi",
           "wx_rain": "sky_hi", "wx_snow": "white", "wx_fog": "pearl", "wx_star": "gold_hi", "wx_sun": "gold_hi",
           "chain": "metal_hi", "recap": "gold_hi", "fame": "gold_hi", "portrait": "gold_hi"}


def auto_up_icon():
    """Zahnrad mit goldenem Pfeil nach oben (Automatik-Stufe hoch)."""
    gimg = blank(12, 12)
    gimg.alpha_composite(gear(("metal_hi", "metal", "metal_lo"), .2, R=4.4, teeth=7, size=10), (0, 2))
    arrow = g(["..k..", ".kyk.", "kyhyk", "kkykk", ".kyk.", ".kyk.", ".kkk."])
    gimg.alpha_composite(arrow, (7, 0))
    gimg = gimg.crop(gimg.getbbox())
    img = blank(12, 12)
    img.alpha_composite(gimg, ((12 - gimg.width) // 2, (12 - gimg.height) // 2))
    return img, gimg


def add_r8_icons(sheets):
    fr, rel = [], {}
    anims = sheets["ui_icons"][3]
    for name, rows in R8_ICONS.items():
        assert name not in anims, name
        if name == "auto_up":
            img, gimg = auto_up_icon()
        else:
            img, gimg = icon_img(rows)
        rel[name] = ([len(fr)], 1)
        fr.append(img)
        gl = halo(gimg, R8_GLOW[name], .7, 1)
        im2 = blank(12, 12)
        im2.alpha_composite(gl, ((12 - gl.width) // 2, (12 - gl.height) // 2))
        rel[name + "_glow"] = ([len(fr)], 1)
        fr.append(im2)
    append(sheets, "ui_icons", fr, rel)


# =========================================================== Herausforderungen & Tagesaufgaben (größer)
def badge_shield(col, f=0):
    """24x24 Wappenschild in Stufen-Farbe, f = Glanz-Position."""
    hi, md, lo = col
    img = blank(24, 24)
    for y in range(2, 22):
        w = 9 if y < 13 else max(1, 9 - (y - 12))
        for x in range(12 - w, 12 + w):
            c = hi if x < 12 - w + 2 else lo if x > 12 + w - 3 else md
            img.putpixel((x, y), C(c))
    for x in range(3, 21):
        px(img, x, 2, hi)
    # Glanzstreifen
    if f >= 0:
        for k in range(-2, 2):
            for y in range(2, 22):
                x = f * 4 - 4 + k + (22 - y) // 3
                if 0 <= x < 24 and img.getpixel((x, y))[3]:
                    blend(img, x, y, "white", 120 - abs(k) * 40)
    outline(img)
    return img


def ch_badge(symbol_rows, col, f=-1):
    img = badge_shield(col, f)
    s = g(symbol_rows)
    return center(img, s, -1)


CH_SYMBOLS = {   # Symbole auf dem Herausforderungs-Schild
    "tempo": R8_ICONS["ch_tempo"], "nopack": R8_ICONS["ch_nopack"], "solo": R8_ICONS["ch_solo"],
    "dunkel": R8_ICONS["ch_dunkel"], "hart": R8_ICONS["ch_hart"], "monster": R8_ICONS["ch_monster"],
    "flag": R8_ICONS["challenge"], "chain": R8_ICONS["chain"],
}


def add_challenge(sheets):
    fr, an = [], {}
    for name, rows in CH_SYMBOLS.items():
        an[name] = ([len(fr)], 1)
        fr.append(ch_badge(rows, TIERS[0]))
    # geschafft: Gold mit wanderndem Glanz
    an["done"] = (range(len(fr), len(fr) + 6), 8)
    fr += [ch_badge(R8_ICONS["ch_done"], TIERS[2], f) for f in range(6)]
    an["locked"] = ([len(fr)], 1)
    lk = badge_shield(("stone_hi", "stone", "stone_lo"), -1)
    center(lk, g(["..kkkk..", ".kmMMmk.", ".kk..kk.", ".kk..kk.", "kkkkkkkk", "kyyyyyyk", "kyyYkyyk", "kyyykyyk",
                  "kYYYYYYk", "kkkkkkkk"]), 0)
    fr.append(lk)
    sheets["challenge_badge"] = sheet(fr, 24, 24, an)


def daily_card(state, f=0):
    """32x40 Tagesaufgaben-Zettel: open (Papier), done (grüner Stempel), new (4, leuchtender Rand)."""
    W, H = 32, 40
    img = blank(W, H)
    rect(img, 2, 3, W - 3, H - 2, OUT)
    rect(img, 3, 4, W - 4, H - 3, C("pale_hi"))
    for y in range(4, H - 3):
        px(img, W - 4, y, "pale")
    for y in range(13, H - 6, 5):   # Linien
        for x in range(6, W - 6):
            px(img, x, y, "pale" if x % 2 else "pale_hi")
    # Klammer oben
    rect(img, 11, 1, 20, 5, OUT); rect(img, 12, 2, 19, 4, C("metal")); rect(img, 13, 2, 18, 2, C("metal_hi"))
    # Kästchen links
    for i, y in enumerate((10, 15, 20, 25)):
        rect(img, 5, y, 8, y + 3, OUT); rect(img, 6, y + 1, 7, y + 2, C("white"))
    if state == "done":
        for (x, y) in ((6, 11), (7, 12), (8, 10), (9, 9)):
            px(img, x, y, "moss_lo")
        stamp = blank(20, 20)
        disc(stamp, 10, 10, 9, "moss_lo"); disc(stamp, 10, 10, 7.6, "pale_hi"); disc(stamp, 10, 10, 6.4, "moss")
        s = g(["......k", ".....kw", "k...kwk", "wk.kwk.", ".kwwk..", "..kk..."], w="white")
        center(stamp, s)
        st = stamp.rotate(-14, resample=Image.NEAREST)
        for y in range(st.height):
            for x in range(st.width):
                p = st.getpixel((x, y))
                if p[3]:
                    blend(img, 10 + x, 18 + y, p, 215)
    if state == "new":
        a = (90, 160, 230, 160)[f]
        for x in range(1, W - 1):
            px(img, x, 2, "gold_hi", a); px(img, x, H - 1, "gold_hi", a)
        for y in range(2, H):
            px(img, 1, y, "gold_hi", a); px(img, W - 2, y, "gold_hi", a)
        star4(img, 26, 7, (1, 2, 3, 2)[f], C("gold_hi"), C("white"))
    return img


CHEST = {"d": "#a86e43", "D": "#6d4429"}


def daily_chest(kind, f=0):
    """24x24 Tages-Truhe: closed (4, wippt), open (6, Deckel auf mit Strahlen)."""
    img = blank(24, 24)
    lift = (0, 1, 0, 0)[f % 4] if kind == "closed" else 0
    y0 = 9 - lift
    body = g(["kkkkkkkkkkkkkkkk", "kddddddddddddddk", "kdDDDDDkkDDDDDdk", "kddddddkykdddddk", "kddddddkykdddddk",
              "kdDDDDDkkDDDDDdk", "kddddddddddddddk", "kkkkkkkkkkkkkkkk"], **CHEST)
    for x in (1, 14):
        for y in range(1, 7):
            body.putpixel((x, y), C("gold_lo"))
    if kind == "open":
        k = min(f, 3)
        for i in range(7):   # Strahlen
            ang = -math.pi / 2 + (i - 3) * .32
            for r in range(3, 4 + k * 3):
                x = 12 + round(math.cos(ang) * r)
                y = 12 + round(math.sin(ang) * r)
                px(img, x, y, "gold_hi", 200 - r * 12)
        lid = g(["..kkkkkkkkkkkk..", ".kddddddddddddk.", "kkkkkkkkkkkkkkkk"], **CHEST)
        img.alpha_composite(lid, (4, 11 - min(f, 3) * 2))
        rect(img, 5, 13, 18, 14, C("gold_hi"))
        img.alpha_composite(body, (4, 14))
        if f >= 2:
            star4(img, 6 + (f * 5) % 12, 5 + (f * 3) % 5, 2, C("gold_hi"), C("white"))
    else:
        lid = g(["..kkkkkkkkkkkk..", ".kddddddddddddk.", "kddddddddddddddk", "kkkkkkkkkkkkkkkk"], **CHEST)
        img.alpha_composite(lid, (4, y0))
        img.alpha_composite(body, (4, y0 + 4))
        if f == 2:
            star4(img, 18, y0 + 2, 2, C("gold_hi"), C("white"))
    return img


def streak_flame(n, f):
    """16x16 Serien-Flamme, n = Stärke 0..2 (klein, mittel, groß/blau)."""
    img = blank(16, 16)
    cols = [("clay_lo", "torch", "torch_hi"), ("torch_lo", "torch", "gold_hi"), ("sky_lo", "sky", "sky_hi")][n]
    h = 8 + n * 2
    rng = random.Random(f * 7 + n)
    for y in range(16 - h, 16):
        t = (y - (16 - h)) / h
        w = max(1, round((2 + n) * math.sin(t * math.pi * .85) + .3))
        sway = round(math.sin(f * 1.6 + y * .5) * (1 - t))
        for x in range(8 - w + sway, 8 + w + sway):
            d = abs(x - 8 - sway) / max(1, w)
            c = cols[2] if d < .35 and t > .35 else cols[1] if d < .75 else cols[0]
            img.putpixel((x, y - 1), C(c))
    outline(img)
    if rng.random() < .7:
        px(img, 8 + rng.randrange(-3, 4), 16 - h - 2 - rng.randrange(2), cols[2], 200)
    return img


def add_daily(sheets):
    fr, an = [], {}
    an["open"] = ([0], 1); fr.append(daily_card("open"))
    an["done"] = ([1], 1); fr.append(daily_card("done"))
    an["new"] = (range(2, 6), 6); fr += [daily_card("new", f) for f in range(4)]
    sheets["daily_card"] = sheet(fr, 32, 40, an)
    fr, an = [], {}
    an["closed"] = (range(0, 4), 4); fr += [daily_chest("closed", f) for f in range(4)]
    an["open"] = (range(4, 10), 10); fr += [daily_chest("open", f) for f in range(6)]
    sheets["daily_chest"] = sheet(fr, 24, 24, an)
    fr, an = [], {}
    for n, name in enumerate(("small", "mid", "big")):
        an[name] = (range(len(fr), len(fr) + 4), 8)
        fr += [streak_flame(n, f) for f in range(4)]
    sheets["streak_flame"] = sheet(fr, 16, 16, an)


# =========================================================== Automatik-Stufen
def gear(col, ang, R=5.2, teeth=8, size=12, hub="outline"):
    hi, md, lo = col
    img = blank(size, size)
    c = size / 2
    for y in range(size):
        for x in range(size):
            dx, dy = x + .5 - c, y + .5 - c
            r = math.hypot(dx, dy)
            a = math.atan2(dy, dx) - ang
            tooth = math.cos(a * teeth) > .25
            if r <= R - 1.2 or (tooth and r <= R):
                col_ = hi if dx + dy < -2 else lo if dx + dy > 2.5 else md
                img.putpixel((x, y), C(col_))
    disc(img, c, c, 1.6, hub)
    outline(img)
    return img


def auto_badge(tier, f=0):
    col = TIERS[tier]
    if tier == 4:
        img = gear(col, f * .2)
        # Diamant: Regenbogen-Schimmer
        for y in range(12):
            for x in range(12):
                p = img.getpixel((x, y))
                if p[3] and p[:3] != OUT[:3]:
                    blend(img, x, y, hue((x + y) / 16 + f / 6, .5, 1), 110)
        return img
    return gear(col, f * .2)


def add_auto(sheets):
    fr, an = [], {}
    an["idle"] = (range(0, 5), 0)
    fr += [auto_badge(t) for t in range(5)]
    for t in range(5):
        an[f"tier_{t + 1}"] = ([t], 1)
    an["spin_1"] = (range(len(fr), len(fr) + 4), 8)
    fr += [auto_badge(0, f) for f in range(4)]
    an["spin_5"] = (range(len(fr), len(fr) + 6), 8)
    fr += [auto_badge(4, f) for f in range(6)]
    an["off"] = ([len(fr)], 1)
    fr.append(gear(("stone_hi", "stone", "stone_lo"), 0))
    sheets["auto_badge"] = sheet(fr, 12, 12, an)
    # großer Stufen-Aufstieg 32x32: Zahnrad wird größer, Strahlen
    fr2 = []
    for f in range(8):
        img = blank(32, 32)
        tier = min(4, f // 2 + 1) if f < 8 else 4
        R = 9 + (f % 2)
        gimg = gear(TIERS[min(4, 1 + f // 3)], f * .25, R=R, teeth=10, size=24)
        for i in range(12):
            ang = i * math.pi / 6 + f * .1
            for r in range(13, 13 + f):
                px(img, 16 + round(math.cos(ang) * r), 16 + round(math.sin(ang) * r), "gold_hi", max(0, 220 - (r - 13) * 30))
        center(img, gimg)
        if f >= 4:
            star4(img, 6 + f, 6, 2, C("gold_hi"), C("white"))
            star4(img, 26 - f, 25, 1, C("gold_hi"), C("white"))
        fr2.append(img)
    sheets["auto_levelup"] = sheet(fr2, 32, 32, {"burst": (range(8), 12)})


# =========================================================== Wetter
def rain_drop(v):
    img = blank(8, 8)
    ln = (5, 6, 4)[v]
    for i in range(ln):
        px(img, 5 - i // 2, 1 + i, "rain_hi" if i == ln - 1 else "rain", 120 + i * 25)
    return img


def rain_splash(f):
    img = blank(8, 8)
    pts = [[(3, 6), (4, 6)], [(2, 5), (5, 5), (3, 6), (4, 6)], [(1, 4), (6, 4), (2, 6), (5, 6)], [(0, 5), (7, 5)]][f]
    for (x, y) in pts:
        px(img, x, y, "rain_hi", 230 - f * 50)
    return img


def snow_flake(v):
    img = blank(8, 8)
    if v == 0:
        px(img, 3, 3, "white"); px(img, 4, 3, "white"); px(img, 3, 4, "white"); px(img, 4, 4, "snow_lo")
    elif v == 1:
        for (x, y) in ((3, 2), (2, 3), (3, 3), (4, 3), (3, 4)):
            px(img, x, y, "white" if (x, y) == (3, 3) else "snow_lo")
    else:
        for (x, y) in ((3, 1), (3, 5), (1, 3), (5, 3), (2, 2), (4, 4), (2, 4), (4, 2), (3, 3)):
            px(img, x, y, "white", 230)
    return img


def big_flake(f):
    """8x8 große Schneeflocke, dreht sich sanft (4 Frames)."""
    img = blank(8, 8)
    diag = f % 2 == 1
    arms = ((0, -3), (0, 3), (-3, 0), (3, 0)) if not diag else ((-2, -2), (2, 2), (-2, 2), (2, -2))
    for (dx, dy) in arms:
        for k in (1, 2, 3):
            px(img, 3 + round(dx * k / 3), 3 + round(dy * k / 3), "white" if k < 3 else "sky_hi")
    side = ((-1, -1), (1, 1), (-1, 1), (1, -1)) if not diag else ((0, -1), (0, 1), (-1, 0), (1, 0))
    for (dx, dy) in side:
        px(img, 3 + dx, 3 + dy, "snow_lo", 200)
    px(img, 3, 3, "white")
    if f == 2:
        px(img, 3, 3, "sky_hi")
    return img


def stardust(f):
    """8x8 leuchtender Sternenstaub-Brocken am Boden (warmes Gelb #ffe38a), funkelt."""
    img = blank(8, 8)
    for (x, y, c) in ((2, 5, "#ffe38a"), (3, 5, "#ffe38a"), (4, 5, "#ffd04d"), (5, 5, "#d08a2a"), (3, 4, "#fff3c8"),
                      (4, 4, "#ffe38a"), (2, 6, "#d08a2a"), (3, 6, "#ffd04d"), (4, 6, "#d08a2a"), (5, 6, "#a8642a")):
        px(img, x, y, c)
    for (x, y) in ((1, 6), (6, 6), (1, 5), (6, 5), (2, 4), (5, 4), (3, 3), (4, 3), (2, 7), (3, 7), (4, 7), (5, 7)):
        px(img, x, y, "#ffe38a", 70)
    sp = [(3, 2), (6, 3), (1, 3), (5, 2)][f]
    star4(img, sp[0], sp[1], 1, C("#ffe38a", 230), C("white"))
    return img


def leaf(v, f):
    img = blank(8, 8)
    cols = [("leaf", "leaf_lo"), ("clay", "clay_lo"), ("gold", "gold_lo")][v]
    rows = [[".aa.", "aaab", ".bb."], ["a...", "aab.", ".abb"], [".a..", "aab.", "aabb", ".b.."], ["..a.", ".aab", "aab.", "b..."]][f]
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != ".":
                px(img, 2 + x, 2 + y, cols[0] if ch == "a" else cols[1])
    return img


def add_weather_small(sheets):
    fr, an = [], {}
    for v in range(3):
        an[f"rain_{'abc'[v]}"] = ([len(fr)], 1)
        fr.append(rain_drop(v))
    an["rain"] = ([0, 1, 2], 0)
    an["splash"] = (range(len(fr), len(fr) + 4), 12)
    fr += [rain_splash(f) for f in range(4)]
    s0 = len(fr)
    for v in range(3):
        an[f"snow_{'abc'[v]}"] = ([len(fr)], 1)
        fr.append(snow_flake(v))
    an["flakes"] = ([s0, s0 + 1, s0 + 2], 0)
    an["snow"] = (range(len(fr), len(fr) + 4), 4)
    fr += [big_flake(f) for f in range(4)]
    an["stardust"] = (range(len(fr), len(fr) + 4), 6)
    fr += [stardust(f) for f in range(4)]
    for v, nm in enumerate(("leaf_green", "leaf_red", "leaf_gold")):
        an[nm] = (range(len(fr), len(fr) + 4), 6)
        fr += [leaf(v, f) for f in range(4)]
    # Tropfen am Dachrand: wächst und fällt
    an["drip"] = (range(len(fr), len(fr) + 5), 6)
    for f in range(5):
        img = blank(8, 8)
        if f < 3:
            for k in range(f + 1):
                px(img, 3, k, "rain", 160 + k * 30)
        else:
            px(img, 3, 0, "rain", 120); px(img, 3, 2 + f, "rain_hi"); px(img, 3, 1 + f, "rain", 150)
        fr.append(img)
    sheets["weather"] = sheet(fr, 8, 8, an)


def puddle(v, f=-1):
    W, H = 32, 8
    img = blank(W, H)
    rng = random.Random(500 + v)
    w = (12, 9, 14)[v]
    cx = 16 + rng.randrange(-2, 3)
    for y in range(3, 7):
        ww = w - abs(y - 4.5) * 3
        for x in range(int(cx - ww), int(cx + ww)):
            c = "sea_lo" if y > 4 else "sea"
            px(img, x, y, c, 210)
    for x in range(int(cx - w + 3), int(cx - w + 7)):
        px(img, x, 4, "rain_hi", 200)   # Glanz
    if f >= 0:
        r = 2 + f * 2
        for x in range(int(cx - r), int(cx + r) + 1):
            for y in (4, 5):
                if abs(((x - cx) / max(1, r)) ** 2 + ((y - 4.5) / 1.2) ** 2 - 1) < .5:
                    px(img, x, y, "rain_hi", 230 - f * 50)
    return img


def snow_ground(v):
    W, H = 32, 8
    img = blank(W, H)
    rng = random.Random(600 + v)
    ph = rng.random() * 6
    for x in range(W):
        h = 3 + round(math.sin(x / 32 * TAU * (1 + v % 2) + ph) * 1.2 + (rng.random() < .15))
        for y in range(H - h, H):
            c = "white" if y == H - h else "snow_lo" if y >= H - 1 else "snow"
            px(img, x, y, c)
    for i in range(3):
        px(img, rng.randrange(W), H - 2, "sky_hi")
    return img


TAU = 6.28318


def snowcap(v):
    """32x8 Schneehaube für ein Dach (sitzt oben auf einem 32er-Gebäude)."""
    W, H = 32, 8
    img = blank(W, H)
    rng = random.Random(700 + v)
    x0, x1 = 4 + v, 27 - (v == 2)
    for x in range(x0, x1 + 1):
        top = 3 + round(math.sin(x * .7 + v) * .6)
        for y in range(top, 6):
            px(img, x, y, "white" if y == top else "snow")
        if rng.random() < .3:   # Zapfen
            for k in range(rng.randrange(1, 3)):
                px(img, x, 6 + k, "sky_hi", 220 - k * 60)
    outline(img)
    return img


def fog_band(v):
    W, H = 128, 32
    img = blank(W, H)
    rng = random.Random(800 + v)
    ph = [rng.random() * TAU for _ in range(3)]
    for y in range(H):
        for x in range(W):
            t = x / W * TAU
            d = (math.sin(t * 2 + ph[0]) * .5 + math.sin(t * 3 + ph[1]) * .3 + math.sin(t * 5 + ph[2]) * .2)
            cy = H / 2 + d * 6
            r = 1 - abs(y - cy) / (9 + d * 3)
            if r <= 0:
                continue
            # geordnetes Raster statt glatter Alpha (Pixel-Look)
            lvl = int(r * 4)
            if lvl >= 3 or (lvl == 2 and (x + y) % 2 == 0) or (lvl == 1 and (x % 2 == 0 and y % 2 == 0)) \
                    or (lvl == 0 and r > .1 and (x + y * 2) % 4 == 0):
                img.putpixel((x, y), C("fog", 150 + lvl * 25))
    return img


def rain_cloud(v, snow=False):
    W, H = 64, 24
    img = blank(W, H)
    rng = random.Random(900 + v + snow * 10)
    body, hi, lo = ("smoke", "dusk_lo", "night") if not snow else ("dusk", "dusk_hi", "dusk_lo")
    blobs = [(rng.randrange(10, 54), rng.randrange(9, 13), rng.randrange(6, 10)) for _ in range(6)]
    for (x, y, r) in blobs:
        disc(img, x, y, r, body)
    for (x, y, r) in blobs:
        disc(img, x - 1, y - 2, r * .6, hi)
    for x in range(W):
        for y in range(H - 6, H):
            if img.getpixel((x, y))[3]:
                img.putpixel((x, y), C(lo))
    outline(img)
    return img


def shooting_gold(f):
    """24x24 große goldene Sternschnuppe (Wunsch-Stern), fliegt von rechts oben nach links unten."""
    img = blank(24, 24)
    hx, hy = 21 - f * 3, 2 + f * 3
    for i in range(10):
        x, y = hx + i, hy - i
        a = 240 - i * 24
        if 0 <= x < 24 and 0 <= y < 24:
            px(img, x, y, hue(.12 + i * .07, .5, 1) if i > 2 else C("gold_hi"), max(0, a))
            if i < 6:
                px(img, x, y + 1, "gold", max(0, a - 60))
    if 0 <= hx < 24:
        star4(img, hx, hy, 2 if f % 2 else 3, C("gold_hi"), C("white"))
    return img


def wish_sparkle(f):
    img = blank(24, 24)
    for i in range(8):
        ang = i * math.pi / 4
        r = 2 + f * 2
        px(img, 12 + round(math.cos(ang) * r), 12 + round(math.sin(ang) * r), "gold_hi", 255 - f * 50)
    star4(img, 12, 12, max(0, 3 - f), C("gold_hi"), C("white"))
    return img


def snowman():
    img = blank(32, 32)
    disc(img, 16, 26, 5, "white"); disc(img, 16, 18.5, 3.6, "white"); disc(img, 16, 13, 2.6, "white")
    for (x, y) in ((17, 25), (18, 27), (17, 18), (19, 19)):
        px(img, x, y, "snow_lo")
    outline(img)
    px(img, 15, 12, "outline"); px(img, 17, 12, "outline")
    px(img, 16, 13, "clay"); px(img, 17, 13, "clay")      # Rüben-Nase
    rect(img, 13, 8, 19, 9, OUT); rect(img, 14, 5, 18, 8, OUT); rect(img, 15, 6, 17, 7, C("night"))   # Hut
    rect(img, 13, 16, 19, 16, C("deny"))      # Schal
    px(img, 18, 17, "deny"); px(img, 18, 18, "deny")
    for (x, y) in ((16, 18), (16, 20), (16, 24)):
        px(img, x, y, "outline")
    put(img, [(11, 17), (10, 16), (9, 15), (21, 17), (22, 16), (23, 15)], "wood")
    return img


def umbrella_stand():
    """Kleiner Schirm-Ständer vor einem Haus (Regen-Deko)."""
    img = blank(32, 32)
    for x in range(10, 23):
        top = 20 + round(((x - 16) / 6.5) ** 2 * 4)
        for y in range(top, 25):
            px(img, x, y, "deny" if (x // 3) % 2 else "pink")
    for x in range(10, 23, 3):
        px(img, x, 25, "deny_hi")
    outline(img)
    for y in range(24, 31):
        px(img, 16, y, "wood_lo")
    px(img, 15, 31, "wood_lo"); px(img, 16, 19, "outline")
    return img


def add_weather(sheets):
    add_weather_small(sheets)
    fr, an = [], {}
    for v in range(3):
        an[f"puddle_{'abc'[v]}"] = ([len(fr)], 1)
        fr.append(puddle(v))
    an["puddle"] = ([0, 1, 2], 0)
    an["ripple"] = (range(len(fr), len(fr) + 4), 8)
    fr += [puddle(1, f) for f in range(4)]
    s0 = len(fr)
    for v in range(3):
        an[f"snow_{'abc'[v]}"] = ([len(fr)], 1)
        fr.append(snow_ground(v))
    an["snow"] = ([s0, s0 + 1, s0 + 2], 0)
    c0 = len(fr)
    for v in range(3):
        an[f"snowcap_{'abc'[v]}"] = ([len(fr)], 1)
        fr.append(snowcap(v))
    an["snowcap"] = ([c0, c0 + 1, c0 + 2], 0)
    sheets["weather_ground"] = sheet(fr, 32, 8, an)
    sheets["weather_fog"] = sheet([fog_band(v) for v in range(3)], 128, 32,
                                  {"fog_1": ([0], 1), "fog_2": ([1], 1), "fog_3": ([2], 1), "fog": ([0, 1, 2], 0)})
    sheets["weather_cloud"] = sheet([rain_cloud(0), rain_cloud(1), rain_cloud(2), rain_cloud(0, True), rain_cloud(1, True)],
                                    64, 24, {"rain_1": ([0], 1), "rain_2": ([1], 1), "rain_3": ([2], 1),
                                             "snow_1": ([3], 1), "snow_2": ([4], 1)})
    append(sheets, "sky", [shooting_gold(f) for f in range(8)] + [wish_sparkle(f) for f in range(4)],
           {"shooting_gold": (range(8), 14), "wish": (range(8, 12), 10)})
    append(sheets, "env", [snowman(), umbrella_stand()], {"snowman": ([0], 1), "umbrella": ([1], 1)})


# =========================================================== Ereignis-Ketten
FONT2 = {
    "0": ["kkk", "k.k", "k.k", "k.k", "kkk"], "1": [".k.", "kk.", ".k.", ".k.", "kkk"],
    "2": ["kkk", "..k", "kkk", "k..", "kkk"], "3": ["kkk", "..k", ".kk", "..k", "kkk"],
    "4": ["k.k", "k.k", "kkk", "..k", "..k"], "5": ["kkk", "k..", "kkk", "..k", "kkk"],
    "6": ["kkk", "k..", "kkk", "k.k", "kkk"], "7": ["kkk", "..k", ".k.", ".k.", ".k."],
    "8": ["kkk", "k.k", "kkk", "k.k", "kkk"], "9": ["kkk", "k.k", "kkk", "..k", "kkk"],
    "x": ["...", "k.k", ".k.", "k.k", "..."], "+": ["...", ".k.", "kkk", ".k.", "..."],
}


def text2(img, s, x, y, c, shadow=None):
    for ch in s:
        gl = FONT2[ch]
        for yy, row in enumerate(gl):
            for xx, v in enumerate(row):
                if v == "k":
                    if shadow:
                        px(img, x + xx + 1, y + yy + 1, shadow)
                    px(img, x + xx, y + yy, c)
        x += len(gl[0]) + 1
    return x


def text2_w(s):
    return sum(len(FONT2[ch][0]) + 1 for ch in s) - 1


def link_img(ang, col=("metal_hi", "metal", "metal_lo"), size=16):
    """Kettenglied (Oval-Ring), ang = Drehung um die senkrechte Achse (0..pi)."""
    img = blank(size, size)
    sx = abs(math.cos(ang))
    c = size / 2
    for y in range(size):
        for x in range(size):
            dx, dy = (x + .5 - c) / max(.25, sx * 4.2), (y + .5 - c) / 6.2
            r = math.hypot(dx, dy)
            if .62 <= r <= 1.0 or (sx < .35 and abs(x + .5 - c) < 1.2 and abs(y + .5 - c) < 6.2):
                cc = col[0] if dy < -.3 else col[2] if dy > .4 else col[1]
                img.putpixel((x, y), C(cc))
    outline(img)
    return img


CHAIN_COLS = [("metal_hi", "metal", "metal_lo"), ("bronze_hi", "bronze", "bronze_lo"), ("gold_hi", "gold", "gold_lo"),
              ("violet_hi", "violet", "violet_lo"), ("pink_hi", "pink", "pink_lo")]


def add_chain(sheets):
    # chain_fx 32x32: spin (6, Glied dreht), snap (6, Glied bricht mit Funken), ring (8, Kombo-Ring), next (6, Pfeil)
    fr, an = [], {}
    an["spin"] = (range(0, 6), 10)
    for f in range(6):
        fr.append(center(blank(32, 32), link_img(f * math.pi / 6, CHAIN_COLS[2])))
    an["snap"] = (range(len(fr), len(fr) + 6), 12)
    base = link_img(0, CHAIN_COLS[2])
    for f in range(6):
        img = blank(32, 32)
        left = base.crop((0, 0, 8, 16)); right = base.crop((8, 0, 16, 16))
        img.alpha_composite(left, (8 - f * 2, 8 + f // 2))
        img.alpha_composite(right, (16 + f * 2, 8 - f // 2))
        for i in range(8):
            ang = i * math.pi / 4 + .3
            r = 2 + f * 2.5
            if f > 0:
                px(img, 16 + round(math.cos(ang) * r), 16 + round(math.sin(ang) * r), "gold_hi" if i % 2 else "white",
                   255 - f * 38)
        fr.append(img)
    an["ring"] = (range(len(fr), len(fr) + 8), 12)
    for f in range(8):
        img = blank(32, 32)
        r = 4 + f * 1.6
        n = 28
        for i in range(n):
            ang = i * TAU / n + f * .2
            col = hue(i / n + f / 8, .5, 1, max(0, 255 - f * 28))
            px(img, 16 + round(math.cos(ang) * r), 16 + round(math.sin(ang) * r), col)
        fr.append(img)
    an["next"] = (range(len(fr), len(fr) + 6), 10)
    arrow = g(["kk.....", "kyk....", "kyyk...", "kyhyk..", "kyyyyk.", "kyhyk..", "kyyk...", "kyk....", "kk....."])
    for f in range(6):
        img = blank(32, 32)
        dx = (0, 1, 2, 3, 2, 1)[f]
        for k in range(3):
            a = halo(arrow, "gold_hi", .3 + .2 * ((f + k) % 3), 1)
            img.alpha_composite(a, (4 + k * 8 + dx, 11))
        fr.append(img)
    sheets["chain_fx"] = sheet(fr, 32, 32, an)
    # chain_badge 20x11: x2..x9 in Farben, die mit der Kettenlänge aufsteigen
    fr, an = [], {}
    for n in range(2, 10):
        img = blank(20, 11)
        col = CHAIN_COLS[min(4, n - 2)] if n < 7 else None
        rect(img, 1, 0, 18, 10, OUT); rect(img, 0, 1, 19, 9, OUT)
        for y in range(1, 10):
            for x in range(1, 19):
                if col:
                    img.putpixel((x, y), C(col[0] if y <= 2 else col[2] if y >= 8 else col[1]))
                else:
                    img.putpixel((x, y), hue((x + y) / 22 + n * .1, .5, 1))
        s = "x" + str(n)
        text2(img, s, (20 - text2_w(s)) // 2, 3, C("outline"))
        an[f"x{n}"] = ([len(fr)], 1)
        fr.append(img)
    sheets["chain_badge"] = sheet(fr, 20, 11, an)
    # chain_step 10x10: empty, done, active (4)
    fr, an = [], {}
    e = blank(10, 10); disc(e, 5, 5, 4, "outline"); disc(e, 5, 5, 3, "night")
    d = link_img(0, CHAIN_COLS[2], 10)
    fr += [e, d]
    an["empty"] = ([0], 1); an["done"] = ([1], 1)
    an["active"] = (range(2, 6), 8)
    for f in range(4):
        img = blank(10, 10)
        disc(img, 5, 5, 4, "outline"); disc(img, 5, 5, 3, "gold_lo")
        disc(img, 5, 5, (1.2, 2, 2.8, 2)[f], "gold_hi")
        fr.append(img)
    sheets["chain_step"] = sheet(fr, 10, 10, an)


# =========================================================== Kernbruch-Rückblick
def recap_icon(name):
    """16x16 Symbol für den Rückblick (Bestellung: depth, time, ore, blocks, boss, pack, jackpot, record, hero)."""
    img = blank(16, 16)
    rows = {
        "depth": ["...kkkk...", "...kmmk...", "...kmmk...", "...kmmk...", "kkkkmmkkkk", ".kyyyyyyk.", "..kyyyyk..",
                  "...kyyk...", "....kk....", "kkkkkkkkkk", "keEeEeEeEk", "kkkkkkkkkk"],
        "time": ["...kkkk...", ".kkwwwwkk.", ".kwwwkwwk.", "kwwwwkwwwk", "kwwwwkwwwk", "kwwwwkkkwk", "kwwwwwwwwk",
                 ".kwwwwwwk.", ".kkwwwwkk.", "...kkkk..."],
        "ore": ["....kk....", "...kttk...", "..kthttk..", ".kttttTTk.", "kthttTTTTk", ".kTTTTTTk.", "..kTTTTk..",
                "...kTTk...", "....kk...."],
        "blocks": ["kkkkkkkkk.", "keEEkeEEk.", "kEEEkEEEk.", "kkkkkkkkk.", "keEEkdDDk.", "kEEEkDDDk.", "kkkkkkkkkk",
                   "..keEEkeEEk", "..kEEEkEEEk", "..kkkkkkkkk"],
        "boss": ["k.k.k.k.k.", "kykykykyk.", "kyyyyyyyk.", "kkkkkkkkk.", "kpppppppk.", "kpwkpwkpk.", "kpppppppk.",
                 "kppkkkppk.", "kPPPPPPPk.", "kkkkkkkkk."],
        "pack": R8_PACK,
        "jackpot": ["kkkkkkkkkkk", "kffffffffFk", "kkkkkkkkkkk", "kwkwkkwkwkk", "kyhkkyhkkyk", "kykkkykkkyk",
                    "kwkwkkwkwkk", "kkkkkkkkkkk", "kffffffffFk", "kkkkkkkkkkk"],
        "record": ["kkk...kkk", "kyk...kyk", "kykkkkkyk", ".kyyhyyk.", "..kyyyk..", "...kyk...", "...kyk...",
                   "..kkkkk..", ".kYYYYYk.", ".kkkkkkk."],
        "hero": ["...kkk...", "..khyhk..", ".kkkkkkk.", ".kcccccк.".replace("к", "k"), "kckcckcck"[:9], "kcccccccк".replace("к", "k"),
                 ".kcCCCck.", "kpkkkkkpk", "kppppppk.", "kPpppPk.."],
    }[name]
    s = g(rows)
    center(img, s)
    out = halo(s, {"depth": "gold_hi", "time": "sky_hi", "ore": "teal_hi", "blocks": "stone_hi", "boss": "pink_hi",
                   "pack": "violet_hi", "jackpot": "torch_hi", "record": "gold_hi", "hero": "crumb_hi"}[name], .55, 1)
    img = blank(16, 16)
    center(img, out)
    return img


R8_PACK = ["kkkkkkkk", "kvVvVvvk", "kkkkkkkk", "kvvvvvvk", "kvvyyvvk", "kvyhhyvk", "kvvyyvvk", "kvvvvvvk",
           "kVvVvVvk", "kkkkkkkk"]
RECAP_ICONS = ("depth", "time", "ore", "blocks", "boss", "pack", "jackpot", "record", "hero")


def recap_frame_tiles():
    """9 Kacheln 16x16: dunkles Violett, Goldkante, Risse wie im Kern."""
    tiles = {}
    rng = random.Random(1001)

    def base():
        img = Image.new("RGBA", (16, 16), C("obs_lo"))
        for i in range(5):
            px(img, rng.randrange(16), rng.randrange(16), "obs")
        return img
    for name in ("tl", "top", "tr", "left", "mid", "right", "bl", "bottom", "br"):
        img = base()
        top = name in ("tl", "top", "tr"); bot = name in ("bl", "bottom", "br")
        lef = name in ("tl", "left", "bl"); rig = name in ("tr", "right", "br")
        if top:
            rect(img, 0, 0, 15, 0, OUT); rect(img, 0, 1, 15, 2, C("gold")); rect(img, 0, 1, 15, 1, C("gold_hi"))
            rect(img, 0, 3, 15, 3, C("gold_dk"))
        if bot:
            rect(img, 0, 15, 15, 15, OUT); rect(img, 0, 13, 15, 14, C("gold_lo")); rect(img, 0, 12, 15, 12, C("gold_dk"))
        if lef:
            rect(img, 0, 0, 0, 15, OUT); rect(img, 1, 0, 2, 15, C("gold")); rect(img, 1, 0, 1, 15, C("gold_hi"))
            rect(img, 3, 0, 3, 15, C("gold_dk"))
        if rig:
            rect(img, 15, 0, 15, 15, OUT); rect(img, 13, 0, 14, 15, C("gold_lo")); rect(img, 12, 0, 12, 15, C("gold_dk"))
        if name in ("tl", "tr", "bl", "br"):   # Ecke mit Kern-Edelstein
            cx = 3 if lef else 12
            cy = 3 if top else 12
            disc(img, cx + .5, cy + .5, 3.2, "outline"); disc(img, cx + .5, cy + .5, 2.4, "violet")
            px(img, cx - 1, cy - 1, "violet_hi"); px(img, cx, cy, "pink_hi")
        if name == "mid":
            x, y = 3, 2
            for k in range(6):   # zarter Riss
                px(img, x, y, "violet_dk")
                x += rng.choice((1, 1, 2)); y += rng.choice((1, 2))
        tiles[name] = img
    return tiles


def recap_ribbon(f=0):
    W, H = 96, 20
    img = blank(W, H)
    # Band-Enden (geschwungen)
    for side in (0, 1):
        for y in range(5, 18):
            for x in range(0, 14):
                xx = x if side == 0 else W - 1 - x
                if (y - 5) >= abs(x - 6) * .4 and not (x < 4 and 9 <= y <= 13 and x < abs(y - 11) + 1 and False):
                    notch = x < 4 and abs(y - 11) < 4 - x
                    if not notch:
                        img.putpixel((xx, y), C("velvet_lo" if y > 14 else "velvet"))
    for y in range(2, 16):
        for x in range(10, W - 10):
            c = "velvet_hi" if y <= 4 else "velvet_lo" if y >= 14 else "velvet"
            img.putpixel((x, y), C(c))
    for x in range(10, W - 10):
        px(img, x, 3, "gold"); px(img, x, 14, "gold_lo")
    outline(img)
    # Glanz läuft
    gx = -10 + f * 16
    for y in range(3, 15):
        for k in range(3):
            x = gx + k + (15 - y) // 2
            if 10 <= x < W - 10:
                blend(img, x, y, "white", 90 - k * 25)
    return img


def recap_core(f):
    """48x48: gesprengter Kern, Splitter kreisen, Licht pulsiert."""
    img = blank(48, 48)
    pulse = (0, 1, 2, 1, 0, 1, 2, 1)[f]
    for r in range(14 + pulse, 8, -1):   # Leuchten
        a = int(70 * (1 - (r - 8) / 7))
        for i in range(int(r * 6)):
            ang = i / (r * 6) * TAU
            px(img, 24 + round(math.cos(ang) * r), 24 + round(math.sin(ang) * r), "pink_hi", a)
    disc(img, 24, 24, 8, "outline"); disc(img, 24, 24, 7, "violet"); disc(img, 22.5, 22.5, 4.5, "violet_hi")
    disc(img, 24, 24, 2.5 + pulse * .5, "white")
    rng = random.Random(77)
    for k in range(4):   # Risse
        ang = k * TAU / 4 + .4
        for r in range(2, 8):
            px(img, 24 + round(math.cos(ang) * r), 24 + round(math.sin(ang) * r), "outline")
    for i in range(7):   # Splitter
        ang = i * TAU / 7 + f * TAU / 32
        r = 16 + (i % 3) * 2
        x, y = 24 + math.cos(ang) * r, 24 + math.sin(ang) * r
        sz = 1 + i % 2
        for dy in range(-sz, sz + 1):
            for dx in range(-sz, sz + 1):
                if abs(dx) + abs(dy) <= sz:
                    px(img, round(x) + dx, round(y) + dy, "violet_hi" if dx + dy < 0 else "violet_lo")
        px(img, round(x) - 1, round(y) - 1, "white")
    star4(img, 8 + (f * 5) % 32, 8 + (f * 3) % 30, 2, C("pink_hi"), C("white"))
    return img


def recap_seal(f):
    """32x32 Kernbruch-Siegel (Wachs mit Kern-Symbol), Glanz."""
    img = blank(32, 32)
    rng = random.Random(55)
    for i in range(24):   # gewellter Rand
        ang = i * TAU / 24
        r = 13 + (i % 2)
        disc(img, 16 + math.cos(ang) * (r - 2), 16 + math.sin(ang) * (r - 2), 2.4, "velvet")
    disc(img, 16, 16, 12, "velvet")
    disc(img, 16, 16, 9, "velvet_lo"); disc(img, 16, 16, 8, "velvet")
    core = g(["..kkk..", ".kvhvk.", "kvhvvvk", "kvvwvvk", "kvvvvVk", ".kvVVk.", "..kkk.."])
    center(img, core)
    outline(img)
    for y in range(32):
        for k in range(2):
            x = f * 8 - 6 + k + (31 - y) // 2
            if 0 <= x < 32 and img.getpixel((x, y))[3] and img.getpixel((x, y))[:3] != OUT[:3]:
                blend(img, x, y, "white", 80)
    return img


def add_recap(sheets):
    fr, an = [], {}
    for name in RECAP_ICONS:
        an[name] = ([len(fr)], 0)
        fr.append(recap_icon(name))
    sheets["recap_icons"] = sheet(fr, 16, 16, an)
    t = recap_frame_tiles()
    names = list(t)
    sheets["recap_frame"] = sheet([t[n] for n in names], 16, 16, {n: ([i], 1) for i, n in enumerate(names)})
    sheets["recap_ribbon"] = sheet([recap_ribbon(f) for f in range(8)], 96, 20,
                                   {"ribbon": ([0], 1), "shine": (range(8), 10)})
    sheets["recap_core"] = sheet([recap_core(f) for f in range(8)], 48, 48, {"spin": (range(8), 8)})
    sheets["recap_seal"] = sheet([recap_seal(f) for f in range(5)], 32, 32, {"idle": ([0], 1), "shine": (range(5), 8)})


# =========================================================== Ruhmeshalle
def ruhmeshalle(f):
    """48x40 Dorf-Gebäude: kleine Marmor-Halle mit Säulen, goldenem Krümel-Standbild, zwei Fackeln."""
    W, H = 48, 40
    img = blank(W, H)
    # Stufen
    rect(img, 3, 36, 44, 39, OUT); rect(img, 4, 37, 43, 38, C("marble_lo")); rect(img, 4, 37, 43, 37, C("marble"))
    rect(img, 6, 33, 41, 36, OUT); rect(img, 7, 34, 40, 35, C("marble")); rect(img, 7, 34, 40, 34, C("marble_hi"))
    # Innenraum (dunkel, warm)
    rect(img, 9, 15, 38, 33, C("velvet_lo"))
    for y in range(16, 33, 3):
        for x in range(10, 38, 4):
            px(img, x + (y // 3) % 2 * 2, y, "velvet")
    # Säulen
    for cx in (9, 17, 30, 38):
        rect(img, cx - 2, 14, cx + 2, 33, OUT)
        rect(img, cx - 1, 15, cx + 1, 32, C("marble"))
        for y in range(15, 33):
            px(img, cx - 1, y, "marble_hi"); px(img, cx + 1, y, "marble_lo")
        rect(img, cx - 3, 13, cx + 3, 14, OUT); rect(img, cx - 2, 13, cx + 2, 13, C("marble_hi"))
    # Gebälk + Giebel
    rect(img, 4, 10, 43, 13, OUT); rect(img, 5, 11, 42, 12, C("marble")); rect(img, 5, 11, 42, 11, C("marble_hi"))
    for i in range(9):
        y = 9 - i
        x0, x1 = 5 + i * 2, 42 - i * 2
        if x1 <= x0:
            break
        rect(img, x0 - 1, y, x1 + 1, y, OUT)
        if i < 8:
            rect(img, x0 + 1, y, x1 - 1, y, C("marble" if i % 2 else "marble_hi"))
    # Lorbeer im Giebel
    for (x, y) in ((20, 6), (21, 5), (22, 5), (26, 5), (25, 5), (27, 6), (21, 7), (26, 7)):
        px(img, x, y, "moss_lo")
    px(img, 23, 7, "gold"); px(img, 24, 7, "gold"); px(img, 23, 6, "gold_hi")
    # Standbild (goldener Krümel auf Sockel)
    rect(img, 20, 29, 27, 33, OUT); rect(img, 21, 30, 26, 32, C("marble")); rect(img, 21, 30, 26, 30, C("marble_hi"))
    statue = g(["..kkkk..", ".kyyyyk.", "kyhyyyyk", "kykyykyk", "kyyyyyyk", "kyyYYyyk", ".kyyyyk.", "kyk..kyk",
                "kk....kk"])
    img.alpha_composite(statue, (20, 20))
    if f % 4 == 1:
        star4(img, 22, 21, 1, C("gold_hi"), C("white"))
    # Fackeln an den äußeren Säulen
    for cx in (5, 42):
        rect(img, cx, 22, cx, 26, C("wood"))
        fl = [("torch", "torch_hi"), ("torch_lo", "torch"), ("torch", "gold_hi"), ("torch_lo", "torch_hi")][f % 4]
        px(img, cx, 21, fl[0]); px(img, cx, 20, fl[1]); px(img, cx + (1 if f % 2 else -1), 19, fl[0], 200)
        px(img, cx, 19 - (f % 2), "torch_hi", 160)
    # Teppich
    for y in range(33, 40):
        for x in range(22, 26):
            if img.getpixel((x, y))[:3] != OUT[:3] or y in (34, 35, 37, 38):
                px(img, x, y, "velvet" if x in (22, 25) else "velvet_hi")
    return img


def ruhmeshalle_dark(img):
    """Nacht/noch nicht gebaut: dunkler, bläulich, ohne Fackelschein."""
    out = img.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, gg, b, a = p[x, y]
            if a:
                p[x, y] = (int(r * .42), int(gg * .42), int(b * .55 + 12), a)
    return out


def fame_plaque(f):
    """16x16 Ehrentafel: goldene Medaille mit Lorbeer, Glanz wandert."""
    img = blank(16, 16)
    # Bänder
    for (x, y) in ((5, 0), (6, 1), (6, 2), (7, 3), (10, 0), (9, 1), (9, 2), (8, 3)):
        px(img, x, y, "velvet_hi" if x < 8 else "sky")
    for (x, y) in ((4, 0), (5, 1), (5, 2), (11, 0), (10, 1), (10, 2)):
        px(img, x, y, "velvet" if x < 8 else "sky_lo")
    disc(img, 8, 9.5, 6, "gold"); disc(img, 7.3, 8.8, 4, "gold_hi"); disc(img, 8, 9.5, 3.6, "gold")
    for (x, y) in ((4, 9), (4, 11), (5, 12), (12, 9), (12, 11), (11, 12)):
        px(img, x, y, "moss_lo")
    s = g(["..k..", ".kyk.", "kyhyk", ".kyk.", "..k.."], y="gold_lo", h="gold_hi")
    img.alpha_composite(s, (6, 7))
    outline(img)
    if f > 0:
        for k in range(2):
            for y in range(3, 16):
                x = f * 4 - 4 + k + (15 - y) // 3
                if 0 <= x < 16 and img.getpixel((x, y))[3] and img.getpixel((x, y))[:3] != OUT[:3]:
                    blend(img, x, y, "white", 110)
    return img


PORTRAIT = {"wood": ("#c08a5a", "#8a5a36", "#5a3620"), "silver": ("#ffffff", "#c8cce0", "#7a80a0"),
            "gold": ("gold_hi", "gold", "gold_lo"), "legend": None}


def portrait_frame(kind, f=0):
    """24x28 Bilderrahmen (Mitte durchsichtig, 16x20 Innenfläche ab x=4, y=4)."""
    W, H = 24, 28
    img = blank(W, H)
    for y in range(H):
        for x in range(W):
            inner = 4 <= x < W - 4 and 4 <= y < H - 4
            if inner:
                continue
            d = min(x, y, W - 1 - x, H - 1 - y)
            if kind == "legend":
                c = hue((x + y) / 30 + f / 6, .45 if d == 1 else .6, 1 if d <= 1 else .85)
            else:
                hi, md, lo = PORTRAIT[kind]
                c = C(hi if d == 1 else lo if d == 3 else md)
            img.putpixel((x, y), c)
    rect(img, 0, 0, W - 1, 0, OUT); rect(img, 0, H - 1, W - 1, H - 1, OUT)
    rect(img, 0, 0, 0, H - 1, OUT); rect(img, W - 1, 0, W - 1, H - 1, OUT)
    rect(img, 3, 3, W - 4, 3, OUT); rect(img, 3, H - 4, W - 4, H - 4, OUT)
    rect(img, 3, 3, 3, H - 4, OUT); rect(img, W - 4, 3, W - 4, H - 4, OUT)
    # Eck-Rosetten
    for (x, y) in ((1, 1), (W - 3, 1), (1, H - 3), (W - 3, H - 3)):
        px(img, x, y, "white" if kind != "wood" else "#e0b080"); px(img, x + 1, y + 1, "outline")
    if kind in ("gold", "legend"):   # Krönchen oben
        cr = g(["k.k.k", "kykyk", "kyyyk", "kkkkk"])
        img.alpha_composite(cr, ((W - 5) // 2, 0))
    if kind == "legend":
        star4(img, (3 + f * 5) % W, (2 + f * 9) % H, 2, C("gold_hi"), C("white"))
    return img


def portrait_bg(v):
    """16x20 Hintergrund für das Krümel-Porträt (Studio-Verlauf)."""
    img = blank(16, 20)
    cols = [("sky_lo", "sky_dk" if False else "night"), ("violet_lo", "violet_dk"), ("moss_lo", "moss_dk"),
            ("clay_lo", "clay_dk"), ("velvet", "velvet_lo"), ("teal_lo", "teal_dk")][v]
    for y in range(20):
        for x in range(16):
            t = y / 19
            c = cols[0] if t < .45 else cols[1] if t > .7 else (cols[0] if (x + y) % 2 else cols[1])
            img.putpixel((x, y), C(c))
    disc(img, 8, 8, 6, cols[0])   # Licht hinter dem Kopf
    for x in range(16):
        px(img, x, 19, "outline", 120)
    return img


def name_plate(kind, f=0):
    """48x10 Namensschild unter einem Porträt (Text kommt im Code)."""
    W, H = 48, 10
    img = blank(W, H)
    if kind == "legend":
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                img.putpixel((x, y), hue(x / 48 + f / 6, .35, 1))
    else:
        hi, md, lo = {"wood": ("#c08a5a", "#8a5a36", "#5a3620"), "brass": ("bronze_hi", "bronze", "bronze_lo"),
                      "silver": ("#ffffff", "#c8cce0", "#7a80a0"), "gold": ("gold_hi", "gold", "gold_lo")}[kind]
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                img.putpixel((x, y), C(hi if y == 1 else lo if y == H - 2 else md))
    rect(img, 1, 0, W - 2, 0, OUT); rect(img, 1, H - 1, W - 2, H - 1, OUT)
    rect(img, 0, 1, 0, H - 2, OUT); rect(img, W - 1, 1, W - 1, H - 2, OUT)
    for x in (3, W - 4):   # Schrauben
        px(img, x, 4, "outline"); px(img, x, 5, "metal_lo")
    # Schrift-Fläche etwas dunkler
    for y in range(3, H - 3):
        for x in range(6, W - 6):
            blend(img, x, y, "outline", 35)
    return img


def fame_laurel(kind):
    """24x12 Lorbeerkranz / Band / Sterne über einem Porträt."""
    img = blank(24, 12)
    if kind == "laurel":
        for side in (-1, 1):
            for i in range(8):
                ang = math.pi / 2 + side * (.35 + i * .3)
                x = 12 + math.cos(ang) * 10
                y = 1 + math.sin(ang) * 9
                xi, yi = round(x), round(y)
                px(img, xi, yi, "moss_lo")
                # Blatt zeigt nach außen/oben
                px(img, xi + (1 if math.cos(ang) > 0 else -1), yi - 1, "moss" if i % 2 else "moss_hi")
                px(img, xi, yi - 1, "moss")
        px(img, 11, 10, "gold"); px(img, 12, 10, "gold"); px(img, 11, 11, "gold_lo"); px(img, 12, 11, "gold_lo")
        outline(img)
    elif kind == "ribbon":
        for x in range(2, 22):
            y = 5 + round(math.sin(x / 3) * 1.2)
            for k in range(3):
                px(img, x, y + k, "velvet_hi" if k == 0 else "velvet")
        for (x, y) in ((1, 8), (0, 9), (22, 8), (23, 9)):
            px(img, x, y, "velvet_lo")
        outline(img)
    else:   # stars
        for i, x in enumerate((5, 12, 19)):
            star4(img, x, 6 - (i == 1) * 2, 3 if i == 1 else 2, C("gold"), C("gold_hi"))
        outline(img)
    return img


def fame_wall(kind):
    """32x32 Kacheln für das Ruhmeshallen-Fenster: wall (Tapete), floor (Parkett), carpet (roter Läufer)."""
    img = Image.new("RGBA", (32, 32), C("velvet_lo"))
    if kind == "wall":
        for y in range(32):
            for x in range(32):
                if x % 8 == 0:
                    img.putpixel((x, y), C("velvet"))
                if (x % 8 == 4) and (y % 8 in (2, 3, 4)) or (x % 8 in (3, 5) and y % 8 == 3):
                    img.putpixel((x, y), C("gold_lo"))
    elif kind == "floor":
        for y in range(32):
            for x in range(32):
                plank = (y // 4 + (x // 16)) % 2
                c = "#8a5a36" if plank else "#7a4e30"
                if y % 4 == 0 or (x + (y // 4) * 6) % 16 == 0:
                    c = "#5a3620"
                img.putpixel((x, y), C(c))
    else:
        for y in range(32):
            for x in range(32):
                c = "velvet"
                if x in (2, 29):
                    c = "gold"
                elif x in (1, 30):
                    c = "gold_lo"
                elif x in (0, 31):
                    c = "outline"
                elif (x + y) % 8 == 0 and 5 < x < 27:
                    c = "velvet_hi"
                img.putpixel((x, y), C(c))
    return img


def fame_statue(kind, f=0):
    """16x24 Krümel-Standbild auf Sockel: stone, bronze, gold (4, Glitzern)."""
    img = blank(16, 24)
    col = {"stone": ("stone_hi", "stone", "stone_lo"), "bronze": ("bronze_hi", "bronze", "bronze_lo"),
           "gold": ("gold_hi", "gold", "gold_lo")}[kind]
    rect(img, 2, 18, 13, 23, OUT); rect(img, 3, 19, 12, 22, C("marble")); rect(img, 3, 19, 12, 19, C("marble_hi"))
    rect(img, 3, 22, 12, 22, C("marble_lo"))
    body = g(["..kkkk..", ".kaaaak.", "kaaaaaak", "kakaakak", "kaaaaaak", "kaaAAaak", ".kaaaak.", "kak..kak",
              "kk....kk"], a=col[1], A=col[2])
    body.putpixel((2, 2), C(col[0])); body.putpixel((2, 1), C(col[0]))
    img.alpha_composite(body, (4, 9))
    # Spitzhacke in der Hand
    for (x, y) in ((12, 8), (13, 9), (12, 10), (11, 11), (10, 12)):
        px(img, x, y, "metal" if y < 10 else "wood")
    px(img, 14, 8, "metal"); px(img, 11, 8, "metal")
    if kind == "gold" and f:
        star4(img, (5, 10, 7, 12)[f % 4], (10, 13, 16, 11)[f % 4], 1 + f % 2, C("gold_hi"), C("white"))
    return img


def add_fame(sheets):
    fr = [ruhmeshalle(f) for f in range(4)]
    sheets["ruhmeshalle"] = sheet(fr + [ruhmeshalle_dark(fr[0])], 48, 40,
                                  {"idle": (range(4), 6), "dark": ([4], 1)})
    sheets["fame_plaque"] = sheet([fame_plaque(f) for f in range(6)], 16, 16,
                                  {"idle": (range(6), 8), "still": ([0], 1)})
    fr, an = [], {}
    for k in ("wood", "silver", "gold"):
        an[k] = ([len(fr)], 1)
        fr.append(portrait_frame(k))
    an["legend"] = (range(len(fr), len(fr) + 6), 8)
    fr += [portrait_frame("legend", f) for f in range(6)]
    sheets["portrait_frame"] = sheet(fr, 24, 28, an)
    bgs = [portrait_bg(v) for v in range(6)]
    an = {f"bg_{'abcdef'[v]}": ([v], 1) for v in range(6)}
    an["bg"] = (range(6), 0)
    sheets["portrait_bg"] = sheet(bgs, 16, 20, an)
    fr, an = [], {}
    for k in ("wood", "brass", "silver", "gold"):
        an[k] = ([len(fr)], 1)
        fr.append(name_plate(k))
    an["legend"] = (range(len(fr), len(fr) + 6), 8)
    fr += [name_plate("legend", f) for f in range(6)]
    sheets["name_plate"] = sheet(fr, 48, 10, an)
    sheets["fame_deco"] = sheet([fame_laurel(k) for k in ("laurel", "ribbon", "stars")], 24, 12,
                                {"laurel": ([0], 1), "ribbon": ([1], 1), "stars": ([2], 1)})
    sheets["fame_wall"] = sheet([fame_wall(k) for k in ("wall", "floor", "carpet")], 32, 32,
                                {"wall": ([0], 1), "floor": ([1], 1), "carpet": ([2], 1)})
    fr = [fame_statue("stone"), fame_statue("bronze")] + [fame_statue("gold", f) for f in range(4)]
    sheets["fame_statue"] = sheet(fr, 16, 24, {"stone": ([0], 1), "bronze": ([1], 1), "gold": (range(2, 6), 6)})


def story_chest(kind, f):
    """16x16 Truhe am Ende einer Höhlen-Geschichte: closed (4, leises Funkeln), open (6, Deckel auf, Licht strömt)."""
    img = blank(16, 16)
    body = g(["kkkkkkkkkkkk", "kddddddddddk", "kDDDDkkDDDDk", "kddddyyddddk", "kDDDDkkDDDDk", "kddddddddddk",
              "kkkkkkkkkkkk"], **CHEST)
    for y in range(1, 6):
        body.putpixel((1, y), C("gold_lo")); body.putpixel((10, y), C("gold_lo"))
    if kind == "closed":
        lid = g(["..kkkkkkkk..", ".kddddddddk.", "kddddddddddk", "kkkkkkkkkkkk"], **CHEST)
        img.alpha_composite(lid, (2, 5)); img.alpha_composite(body, (2, 9))
        sp = [(4, 6), (11, 7), (7, 5), (12, 10)][f]
        if f != 3:
            star4(img, sp[0], sp[1], 1, C("gold_hi", 220), C("white"))
    else:
        k = min(f, 3)
        for i in range(5):   # Licht strömt nach oben
            ang = -math.pi / 2 + (i - 2) * .3
            for r in range(1, 2 + k * 2):
                px(img, 8 + round(math.cos(ang) * r), 8 + round(math.sin(ang) * r), "gold_hi", max(0, 220 - r * 25))
        lid = g(["..kkkkkkkk..", ".kddddddddk.", "kkkkkkkkkkkk"], **CHEST)
        img.alpha_composite(lid, (2, 6 - min(f, 3) * 2))
        rect(img, 3, 8, 12, 8, C("gold_hi"))
        img.alpha_composite(body, (2, 9))
        if f >= 3:
            star4(img, (4, 12, 6)[f - 3], (3, 4, 1)[f - 3], 1, C("gold_hi"), C("white"))
    return img


def add_story_chest(sheets):
    fr = [story_chest("closed", f) for f in range(4)] + [story_chest("open", f) for f in range(6)]
    sheets["story_chest"] = sheet(fr, 16, 16, {"closed": (range(4), 4), "open": (range(4, 10), 10),
                                               "opened": ([9], 1)})


# =========================================================== Ereignis-Effekte (Wetter in der Höhle)
def add_event_fx(sheets):
    """event_fx 16x16: drop_cave (Tropfen fällt von der Decke, 6), steam (6), glimmer (6, Glück-Funkeln)."""
    fr, an = [], {}
    an["drop_cave"] = (range(0, 6), 10)
    for f in range(6):
        img = blank(16, 16)
        y = (0, 0, 2, 6, 10, 14)[f]
        if f < 2:
            px(img, 8, 0, "sea", 180 + f * 40)
            if f == 1:
                px(img, 8, 1, "sea_hi")
        elif f < 5:
            px(img, 8, y, "sea_hi"); px(img, 8, y - 1, "sea", 160)
        else:
            for (x, yy) in ((6, 14), (10, 14), (7, 13), (9, 13)):
                px(img, x, yy, "sea_hi", 200)
        fr.append(img)
    an["steam"] = (range(len(fr), len(fr) + 6), 8)
    for f in range(6):
        img = blank(16, 16)
        for k in range(3):
            y = 14 - f * 2 - k * 4
            if 0 <= y < 16:
                disc(img, 8 + math.sin(f + k) * 2, y, 1.5 + k * .5 + f * .2, "fog", max(0, 170 - f * 25))
        fr.append(img)
    an["glimmer"] = (range(len(fr), len(fr) + 6), 10)
    for f in range(6):
        img = blank(16, 16)
        rng = random.Random(f)
        for k in range(3):
            star4(img, rng.randrange(3, 13), rng.randrange(3, 13), rng.randrange(1, 3), C("gold_hi"), C("white"))
        fr.append(img)
    sheets["event_fx"] = sheet(fr, 16, 16, an)


# =========================================================== Varianten
def add_variants(sheets):
    # Höhlen-Bäume: zwei weitere Farben, die Varianten-Gruppe "tree" wählt per Hash
    img, fw, fh, anims = sheets["cave_tree"]
    frames = frames_of(img, fw)
    anims = dict(anims)
    for name, src, dh in (("tree_d", "tree_c", .55), ("tree_e", "tree_b", .3)):
        a = anims[src]
        start = len(frames)
        frames += [hue_shift(frames[i], dh) for i in a["frames"]]
        anims[name] = {"frames": list(range(start, start + len(a["frames"]))), "fps": a["fps"]}
    sheets["cave_tree"] = (strip(frames), fw, fh, anims)
    # Gräber: Schnee- und Moos-Varianten in der Zufalls-Gruppe
    img, fw, fh, anims = sheets["grave"]
    frames = frames_of(img, fw)
    anims = dict(anims)
    new = []
    for nm in ("cross", "round", "plank"):
        base = frames[anims[nm]["frames"][0]].copy()
        bb = base.getbbox()
        if not bb:
            continue
        mossy = base.copy()
        for x in range(bb[0], bb[2]):   # Moos oben drauf
            for y in range(bb[1], bb[3]):
                if mossy.getpixel((x, y))[3]:
                    if (x + y) % 3 == 0 and y < bb[1] + 4:
                        mossy.putpixel((x, y), C("moss_lo"))
                    break
        new.append(mossy)
    if new:
        start = len(frames)
        anims["grave"] = {"frames": list(anims["grave"]["frames"]) + list(range(start, start + len(new))), "fps": 0}
        sheets["grave"] = (strip(frames + new), fw, fh, anims)
    # Haus-Deko: Wetter-passende Varianten
    fr = [snow_flowerbox()] + [wind_chime(f) for f in range(4)] + [rain_barrel()]
    append(sheets, "house_deco", fr, {"deco_flowerbox_snow": ([0], 1), "deco_chime": (range(1, 5), 6),
                                      "deco_rainbarrel": ([5], 1)})


def snow_flowerbox():
    img = blank(16, 16)
    rect(img, 3, 11, 12, 14, OUT); rect(img, 4, 12, 11, 13, C("#8a5a36"))
    for x in range(3, 13):
        px(img, x, 10, "white"); px(img, x, 9, "snow" if x % 3 else "white")
    outline(img)
    return img


def wind_chime(f):
    img = blank(16, 16)
    rect(img, 4, 2, 11, 2, C("wood"))
    for i, x in enumerate((5, 8, 11)):
        sw = round(math.sin(f * 1.5 + i) * 1)
        ln = 4 + i % 2 * 2
        for y in range(3, 3 + ln):
            px(img, x + (sw if y > 4 else 0), y, "metal_lo")
        px(img, x + sw, 3 + ln, "metal_hi"); px(img, x + sw, 4 + ln, "metal")
    return img


def rain_barrel():
    img = blank(16, 16)
    rect(img, 4, 6, 11, 15, OUT); rect(img, 5, 7, 10, 14, C("#8a5a36"))
    rect(img, 5, 9, 10, 9, C("metal_lo")); rect(img, 5, 12, 10, 12, C("metal_lo"))
    rect(img, 5, 6, 10, 6, C("sea")); px(img, 6, 6, "sea_hi")
    return img


# =========================================================== Korallengrotte (Seitenhöhle)
def bg_koralle(v):
    rng = random.Random(331 + v)
    img = Image.new("RGBA", (64, 64), mix("sea_dk", "deep", .45))
    ph = [rng.random() * 6.28 for _ in range(3)]
    for y in range(64):   # sanfte Wasser-Schlieren (periodisch)
        for x in range(64):
            w = math.sin(x / 64 * TAU * 2 + ph[0] + math.sin(y / 64 * TAU + ph[1])) + math.sin(y / 64 * TAU * 3 + ph[2]) * .6
            if w > 1.0 and (x + y) % 2 == 0:
                img.putpixel((x, y), mix("sea_lo", "deep", .55))
    for i in range(3 + v):   # Korallen-Fächer (verschiedene Größen)
        x, y = rng.randrange(64), rng.randrange(64)
        col = mix("cor_lo", "deep", .5) if i % 2 else mix("sea", "deep", .6)
        ln = rng.randrange(3, 7)

        def br(x0, y0, ang, n, d):
            for k in range(n):
                wput(img, round(x0 + math.cos(ang) * k), round(y0 - math.sin(ang) * k), col)
            if d < 2:
                ex, ey = x0 + math.cos(ang) * n, y0 - math.sin(ang) * n
                br(ex, ey, ang + .5, max(2, n - 2), d + 1)
                br(ex, ey, ang - .5, max(2, n - 2), d + 1)
        br(x, y, math.pi / 2, ln, 0)
    for i in range(14):   # Blasen
        x, y = rng.randrange(64), rng.randrange(64)
        wput(img, x, y, mix("sea_hi", "deep", .55))
        if i % 3 == 0:
            wput(img, x + 1, y - 1, mix("sea_hi", "deep", .65))
    for i in range(6):   # Muschelpunkte
        wput(img, rng.randrange(64), rng.randrange(64), mix("cor_hi", "deep", .6))
    return img


def mid_koralle(seed):
    img, rng = mid_blank(), random.Random(seed)
    for i in range(9):   # Seetang vom Boden
        x = rng.randrange(MW)
        ln = rng.randrange(40, 120)
        ph = rng.random() * 6
        for k in range(ln):
            y = MH - 1 - k
            xx = x + round(math.sin(k / 9 + ph) * 3)
            c = shade("moss_lo", 170) if k % 7 else shade("moss", 160)
            wput(img, xx, y, c); wput(img, xx + 1, y, shade("moss_dk", 190))
            if k % 11 == 5:
                wput(img, xx + 2, y, shade("moss_lo", 150)); wput(img, xx + 3, y - 1, shade("moss_lo", 130))
    for i in range(10):   # Korallen-Äste
        x = rng.randrange(MW)
        h = rng.randrange(36, 90)
        col = ("cor_lo", "cor_dk") if i % 2 else ("sea_lo", "sea_dk")

        def branch(x0, y0, ang, ln, d):
            for k in range(ln):
                xx = round(x0 + math.cos(ang) * k)
                yy = round(y0 - math.sin(ang) * k)
                wput(img, xx, yy, shade(col[0], 190)); wput(img, xx + 1, yy, shade(col[1], 200))
            if d < 3:
                ex, ey = x0 + math.cos(ang) * ln, y0 - math.sin(ang) * ln
                branch(ex, ey, ang + .45, int(ln * .7), d + 1)
                branch(ex, ey, ang - .45, int(ln * .7), d + 1)
        branch(x, MH - 1, math.pi / 2, h // 3, 0)
    for i in range(6):   # Tropfsteine
        x = rng.randrange(MW)
        ln = rng.randrange(14, 40)
        w0 = rng.randrange(2, 4)
        col_shape(img, x, 0, ln, lambda t: round(w0 * (1 - t) ** 1.2), shade("sea_dk", 160), shade("night", 190),
                  shade("sea_lo", 110))
    for i in range(30):   # Blasen
        x, y = rng.randrange(MW), rng.randrange(10, MH - 20)
        wput(img, x, y, shade("sea_hi", 110))
        if i % 4 == 0:
            for (dx, dy) in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                wput(img, x + dx, y + dy, shade("sea_hi", 80))
            wput(img, x, y, (0, 0, 0, 0))
    return img


def deco_coral(col, seed):
    img = blank(16, 16)
    rng = random.Random(seed)
    hi, md, lo = col

    def br(x, y, ang, ln, d):
        for k in range(ln):
            xx = round(x + math.cos(ang) * k); yy = round(y - math.sin(ang) * k)
            px(img, xx, yy, md if k < ln - 1 else hi)
        if d < 2:
            ex, ey = x + math.cos(ang) * (ln - 1), y - math.sin(ang) * (ln - 1)
            br(ex, ey, ang + .5 + rng.random() * .2, max(2, ln - 1), d + 1)
            br(ex, ey, ang - .5 - rng.random() * .2, max(2, ln - 1), d + 1)
    br(8, 15, math.pi / 2, 6, 0)
    for x in range(6, 11):
        px(img, x, 15, lo)
    outline(img)
    return img


def deco_shell():
    img = blank(16, 16)
    for y in range(9, 16):
        w = (y - 8) if y < 13 else 5 - (y - 13) * 2 + 2
        for x in range(8 - w, 8 + w):
            c = "cor_hi" if (x - 8) % 3 == 0 else "pale_hi"
            px(img, x, y, c)
    px(img, 7, 15, "cor_lo"); px(img, 8, 15, "cor_lo")
    outline(img)
    return img


def deco_starfish():
    img = blank(16, 16)
    for i in range(5):
        ang = -math.pi / 2 + i * TAU / 5
        for r in range(5):
            px(img, 8 + round(math.cos(ang) * r), 11 + round(math.sin(ang) * r * .7), "clay" if r < 4 else "clay_hi")
    disc(img, 8, 11, 1.8, "clay")
    px(img, 8, 11, "clay_hi")
    outline(img)
    return img


def deco_kelp(f):
    img = blank(16, 16)
    for s, x0 in enumerate((6, 10)):
        for y in range(4 + s * 3, 16):
            x = x0 + round(math.sin(y / 3 + f * 1.4 + s) * 1.2)
            px(img, x, y, "moss" if y % 3 else "moss_hi")
            px(img, x + 1, y, "moss_lo")
    return img


def deco_clam(f):
    img = blank(16, 16)
    open_ = (0, 1, 2, 1)[f]
    rect(img, 3, 12, 12, 14, C("sea_lo")); rect(img, 4, 12, 11, 12, C("sea"))
    lid_y = 11 - open_ * 2
    rect(img, 3, lid_y - 1, 12, lid_y, C("sea")); rect(img, 4, lid_y - 1, 11, lid_y - 1, C("sea_hi"))
    if open_:
        rect(img, 4, lid_y + 1, 11, 11, C("cor_dk"))
        disc(img, 8, 11.2, 1.6, "pearl_hi"); px(img, 7, 10, "white")
    outline(img)
    if open_ == 2:
        star4(img, 12, 6, 1, C("pearl_hi"), C("white"))
    return img


def deco_bubbles(f):
    img = blank(16, 16)
    for k, (x, ph) in enumerate(((5, 0), (9, 2), (11, 4))):
        y = 14 - ((f * 3 + ph * 2) % 14)
        r = 1 + (k == 1)
        if r == 1:
            px(img, x, y, "sea_hi", 200)
        else:
            for (dx, dy) in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                px(img, x + dx, y + dy, "sea_hi", 190)
            px(img, x - 1, y - 1, "white", 150)
    return img


KORALLE_DECO = {
    "coral_pink": lambda: [deco_coral(("cor_hi", "cor", "cor_lo"), 1), deco_coral(("cor_hi", "cor", "cor_lo"), 2)],
    "coral_teal": lambda: [deco_coral(("sea_hi", "sea", "sea_lo"), 3), deco_coral(("violet_hi", "violet", "violet_lo"), 4)],
    "shell_big": lambda: [deco_shell()],
    "starfish": lambda: [deco_starfish()],
    "kelp": lambda: [deco_kelp(f) for f in range(4)],
    "clam_pearl": lambda: [deco_clam(f) for f in range(4)],
    "bubbles": lambda: [deco_bubbles(f) for f in range(5)],
}
KORALLE_FPS = {"coral_pink": 0, "coral_teal": 0, "kelp": 4, "clam_pearl": 2, "bubbles": 6}


def add_koralle_biome(sheets):
    append(sheets, "biome_bg", [bg_koralle(1), bg_koralle(2)], {"bg_koralle_1": ([0], 1), "bg_koralle_2": ([1], 1)})
    append(sheets, "biome_mid", [mid_koralle(511)], {"mid_koralle": ([0], 1)})
    fr, rel = [], {}
    for name, fn in KORALLE_DECO.items():
        assert name not in sheets["cave_deco"][3], name
        imgs = fn()
        rel[name] = (list(range(len(fr), len(fr) + len(imgs))), KORALLE_FPS.get(name, 1))
        fr.extend(imgs)
    append(sheets, "cave_deco", fr, rel)


# =========================================================== Einstieg
def add_round10(sheets):
    add_r8_icons(sheets)
    add_challenge(sheets)
    add_daily(sheets)
    add_auto(sheets)
    add_weather(sheets)
    add_chain(sheets)
    add_recap(sheets)
    add_fame(sheets)
    add_event_fx(sheets)
    add_story_chest(sheets)
    add_variants(sheets)
    add_koralle_biome(sheets)
