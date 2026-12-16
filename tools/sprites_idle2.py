"""Runde 13 Grafik: mehr kleine Ruhe-Animationen (nur Optik).

- Alle krumel*-Sheets (auch Skins/Shiny, aus dem Ruhe-Bild gebaut wie in sprites_round18.py):
  yawn (gähnen und strecken), scratch (am Kopf kratzen, kleines Fragezeichen), shake (Staub abschütteln),
  hum (wippen und summen, Notenköpfchen steigt auf). Das Spiel spielt sie ab und zu statt `idle`
  (Wahl fest per Hash in `fidget` in src/world/game.ts, ohne Zufallszahlen: Bot bleibt gleich).
- villager (12x12): je Stil (_b, _c) stretch, look (umschauen), yawn, wave, hum, sweep (Staub vom Hemd klopfen).
  Das Dorf zeigt sie ab und zu beim Herumstehen (`village.ts`, ebenfalls per Hash).

Läuft nach round18 und vor den Krümel-Gesichtern (die geben yawn ein müdes, hum ein fröhliches Gesicht).
Wird von make_sprites.main() aufgerufen: add_idle2(sheets).
"""
from make_sprites import rgba, strip
from sprites_round1 import blank, frames_of
from sprites_round18 import arm, bbox, fill_of, free, px, shifted, squashed

OUT = rgba("outline")
DUST = [(214, 196, 176, 255), (170, 156, 140, 255)]
NOTE = (255, 226, 160, 255)
QM = (246, 236, 255, 255)


def note(f, x, y, col=NOTE):
    """Kleine Note: Kopf 2x1, Hals 2 hoch."""
    for (dx, dy) in ((0, 2), (1, 2), (1, 1), (1, 0), (2, 0)):
        if 0 <= x + dx < f.width and 0 <= y + dy < f.height and free(f, x + dx, y + dy):
            f.putpixel((x + dx, y + dy), col)


def qmark(f, x, y):
    for (dx, dy) in ((0, 0), (1, 0), (2, 1), (1, 2), (1, 4)):
        if 0 <= x + dx < f.width and 0 <= y + dy < f.height and free(f, x + dx, y + dy):
            f.putpixel((x + dx, y + dy), QM)


def krumel_idles2(base, fw, fh):
    fill = fill_of(base)
    x0, y0, x1, y1 = bbox(base)
    cx = (x0 + x1) // 2
    bh = y1 - y0
    sh_y = y0 + max(2, bh // 2)
    out = {}

    # Gähnen: tief einatmen (strecken, Arme hoch), halten, zusammensacken
    yw = []
    for k, (fy, arms) in enumerate(((1.0, 0), (1.06, 1), (1.12, 2), (1.12, 2), (0.94, 0), (1.0, 0))):
        f = squashed(base, fy, 1.0 if fy >= 1 else 1.06)
        bx0, by0, bx1, by1 = bbox(f)
        if arms:
            up = 2 if arms == 2 else 0
            arm(f, bx0 + 1, sh_y, max(0, bx0 - 1), max(0, by0 - up), fill)
            arm(f, bx1 - 2, sh_y, min(fw - 1, bx1), max(0, by0 - up), fill)
        yw.append(f)
    out["yawn"] = (yw, [0, 1, 2, 3, 3, 3, 4, 5, 0, 0], 5)

    # Kopf kratzen: Hand an den Kopf, hin und her, Fragezeichen
    sc = []
    for k in range(4):
        f = shifted(base, -1 if k % 2 == 0 else 0, 0)
        bx0, by0, bx1, by1 = bbox(f)
        hy = by0 + (0 if k % 2 == 0 else 1)
        arm(f, bx1 - 2, sh_y + 1, min(fw - 1, bx1), hy, fill)
        if k >= 2:
            qmark(f, min(fw - 3, bx1 - 1), max(0, by0 - 6 + (k == 3)))
        sc.append(f)
    out["scratch"] = (sc, [0, 1, 0, 1, 2, 3, 2, 3], 6)

    # Staub abschütteln: schnell links-rechts, Staub fliegt seitlich weg
    sk = []
    for k, dx in enumerate((-1, 1, -1, 1, 0)):
        f = shifted(base, dx, 0)
        bx0, by0, bx1, by1 = bbox(f)
        for j in range(2):
            sx = (bx0 - 1 - j) if (k + j) % 2 == 0 else min(fw - 1, bx1 + j)
            sy = by0 + 2 + j * 3 + (k % 2)
            if 0 <= sx < fw and 0 <= sy < fh and free(f, sx, sy):
                f.putpixel((sx, sy), DUST[j])
        sk.append(f)
    out["shake"] = (sk, [0, 1, 2, 3, 0, 1, 2, 3, 4, 4], 12)

    # Summen: sanft wippen, Note steigt rechts über dem Kopf auf
    hm = []
    for k in range(6):
        f = squashed(base, 0.94) if k in (1, 4) else shifted(base, 0, 0)
        bx0, by0, bx1, by1 = bbox(f)
        ny = max(0, y0 - 3 - k // 2)
        if y0 - 3 - k // 2 >= 0:
            note(f, min(fw - 3, x1 - 1 + (k % 3 == 2)), ny)
        hm.append(f)
    out["hum"] = (hm, list(range(6)), 5)
    return out


def add_krumel_idles2(sheets):
    for name in list(sheets):
        if not name.startswith("krumel"):
            continue
        img, fw, fh, anims = sheets[name]
        if "idle" not in anims:
            continue
        frames = frames_of(img, fw)
        base = frames[anims["idle"]["frames"][0]]
        new = krumel_idles2(base, fw, fh)
        anims = dict(anims)
        allf = list(frames)
        for a, (fr, order, fps) in new.items():
            b = len(allf)
            allf += fr
            anims[a] = {"frames": [b + i for i in order], "fps": fps}
        sheets[name] = (strip(allf), fw, fh, anims)


# ---------------------------------------------------------------- Dorfbewohner (12x12)
SKIN = rgba("skin")
SKIN_LO = rgba("skin_lo")


def v_arm(f, sx, sy, hx, hy, col):
    """Dünner Arm (1 px) mit Hand in Hautfarbe; nur auf freie Pixel."""
    n = max(1, abs(sx - hx), abs(sy - hy))
    for i in range(n + 1):
        x, y = round(sx + (hx - sx) * i / n), round(sy + (hy - sy) * i / n)
        if 0 <= x < f.width and 0 <= y < f.height and (free(f, x, y) or i == n):
            f.putpixel((x, y), SKIN if i == n else col)


EYES = [(6, 4), (8, 4)]  # Augen im Ruhe-Bild (villager() in sprites_round1.py, bob 0)


def villager_idles(base, blink, shirt):
    ey = EYES
    x0, y0, x1, y1 = bbox(base)
    sh = y0 + 6              # Schulter
    res = {}

    def closed(f, dy=0):
        for (x, y) in ey:
            if f.getpixel((x, y + dy)) == OUT:
                f.putpixel((x, y + dy), SKIN)
                f.putpixel((x, y + dy + 1), SKIN_LO)
        return f

    # Strecken: Arme hoch, Körper 1 px höher, Augen zu
    st = []
    for k in range(4):
        f = shifted(base, 0, -1 if k in (1, 2) else 0)
        if k in (1, 2):
            v_arm(f, x0, sh - 1, x0 - 1, y0 - (1 if k == 2 else 0), shirt)
            v_arm(f, x1 - 1, sh - 1, x1, y0 - (1 if k == 2 else 0), shirt)
            closed(f, -1)
        st.append(f)
    res["stretch"] = (st, [0, 1, 2, 2, 1, 3], 4)

    # Umschauen: kurz über die Schulter nach hinten schauen
    from PIL import ImageOps
    lk = [base.copy(), ImageOps.mirror(base)]
    res["look"] = (lk + [blink], [0, 0, 1, 1, 1, 0, 2, 0], 3)

    # Gähnen: Augen zu, Mund auf, kurz größer werden
    yw = []
    for k in range(3):
        f = shifted(base, 0, -1 if k == 2 else 0)
        if k:
            dy = -1 if k == 2 else 0
            closed(f, dy)
            f.putpixel((7, 6 + dy), OUT)
            if k == 2:
                f.putpixel((7, 7 + dy), OUT)
        yw.append(f)
    res["yawn"] = (yw, [0, 1, 2, 2, 1, 0], 3)

    # Winken
    wv = []
    for k in range(2):
        f = base.copy()
        v_arm(f, x1 - 1, sh, x1 + (1 if k else 0), y0 + 1, shirt)
        wv.append(f)
    res["wave"] = (wv, [0, 1, 0, 1], 5)

    # Summen: wippen, Note steigt auf
    hm = []
    for k in range(4):
        f = shifted(base, 0, 1 if k % 2 else 0)
        if k >= 1:
            note(f, 9, max(0, 3 - k))
        hm.append(f)
    res["hum"] = (hm, [0, 1, 2, 3], 3)

    # Staub vom Hemd klopfen: Hand auf den Bauch, Stäubchen
    sw = []
    for k in range(3):
        f = base.copy()
        v_arm(f, x1 - 1, sh, x1 - 2, sh + 2 - (k % 2), shirt)
        if k:
            for (dx, dy) in ((1, 1), (2, 0)) if k == 1 else ((2, 2), (3, 1)):
                if 0 <= x1 + dx < 12 and free(f, x1 + dx, sh + dy):
                    f.putpixel((x1 + dx, sh + dy), DUST[0])
        sw.append(f)
    res["sweep"] = (sw, [0, 1, 2, 1, 2, 0], 5)
    return res


def add_villager_idles(sheets):
    if "villager" not in sheets:
        return
    img, fw, fh, anims = sheets["villager"]
    frames = frames_of(img, fw)
    allf = list(frames)
    anims = dict(anims)
    for st in ("", "_b", "_c"):
        idle = anims.get("idle" + st)
        if not idle:
            continue
        base = frames[idle["frames"][0]]
        blink = frames[idle["frames"][-1]]
        shirt = fill_of(base.crop((0, 7, 12, 10)))
        for a, (fr, order, fps) in villager_idles(base, blink, shirt).items():
            b = len(allf)
            allf += fr
            anims[a + st] = {"frames": [b + i for i in order], "fps": fps}
    sheets["villager"] = (strip(allf), fw, fh, anims)


def add_idle2(sheets):
    add_krumel_idles2(sheets)
    add_villager_idles(sheets)
