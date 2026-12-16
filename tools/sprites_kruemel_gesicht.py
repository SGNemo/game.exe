"""Krümel detaillierter (Runde 12, Thread "Krümel detaillierter zeichnen", nur Optik).

Läuft in make_sprites.main() ganz am Ende (nach sprites_round18), damit es jede Art, jeden Skin und
jedes Shiny-Sheet erwischt, auch künftige Arten, solange sie das übliche Gesicht haben
(zwei 1 Pixel breite dunkle Augen im Körper).

- Gesicht: Bäckchen (leichtes Rosa unter den Augen) in allen Bildern.
- Gefühle je Zustand: Die Animationen bekommen eigene Bilder mit passendem Gesicht.
    freudig     (^ ^, offenes Lachen)  cheer*, dance, jackpot, wave, juggle, snack, kick
    angestrengt (> <, Zähne zusammen)  mine*, attack*, belly, climb, rope
    müde        (halb zu, Augenringe)  tired*, rest, sleep*; neu: walk_tired (auf dem Weg ins Bett)
    erschrocken (große Augen, O-Mund)  fall; neu: flee (Flucht vor Monstern), scared (kurzer Schreck)
- Füße: neuer Laufzyklus walk (6 Bilder: Fuß vor, anheben, aufsetzen, Körper wippt), Schuhsohle hell/dunkel.
- Werkzeug: Arten ohne eigenes Werkzeug am Hut halten beim Abbauen eine kleine Spitzhacke.

Findet ein Bild kein Gesicht (Geist im Phasen-Bild, Schlafen mit geschlossenen Augen, Gliedermann),
bleibt es wie es ist.
"""
import math

from PIL import Image

from make_sprites import rgba, strip
from sprites_round1 import blank, frames_of

OUT = rgba("outline")
WHITE = (255, 255, 255, 255)
MOUTH_RED = (196, 72, 92, 255)
TEETH = (250, 244, 232, 255)
PINK = (255, 120, 150)
SWEAT = (150, 236, 255, 255)

# Gefühl je Animation (alle Varianten _2/_3 inklusive)
EMO = {
    "joy": ["cheer", "cheer_2", "cheer_3", "dance", "jackpot", "wave", "juggle", "snack", "kick", "hum"],
    "strain": ["mine", "mine_2", "mine_3", "attack", "attack_2", "belly", "climb", "rope"],
    "tired": ["tired", "tired_2", "rest", "sleep", "sleep_2", "yawn"],
    "scared": ["fall"],
}
# Arten, die beim Abbauen eine kleine Spitzhacke halten (die anderen haben Werkzeug am Hut oder beißen)
# Runde 16: das Werkzeug zeichnet jetzt das Spiel selbst (Sheet `ktool`, Stufe je Schmiede-Ausbau), darum hier leer
PICK_KINDS = set()
SKIP = {"krumel_glieder"}  # bewusst unheimlich: Gesicht bleibt starr


def base_name(name):
    for suf in ("_shiny",):
        if name.endswith(suf):
            name = name[: -len(suf)]
    if "_skin_" in name:
        name = name.split("_skin_")[0]
    return name


def lum(p):
    return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]


def mixc(a, b, t):
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)


# ---------------------------------------------------------------- Gesicht finden
class Face:
    def __init__(self, f, xl, xr, yt, yb, eyes):
        self.f, self.xl, self.xr, self.yt, self.yb, self.eyes = f, xl, xr, yt, yb, eyes


def is_out(p):
    return p[3] == 255 and abs(p[0] - OUT[0]) + abs(p[1] - OUT[1]) + abs(p[2] - OUT[2]) < 24


def find_face(f):
    W, H = f.size
    px = f.load()
    seen = set()
    comps = []
    for y in range(H):
        for x in range(W):
            if (x, y) in seen or not is_out(px[x, y]):
                continue
            stack, comp = [(x, y)], []
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and is_out(px[nx, ny]):
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if len(comp) > 3:
                continue
            xs = {c[0] for c in comp}
            ys = [c[1] for c in comp]
            if len(xs) != 1:
                continue
            # rundum Körper (kein Rand, nichts Durchsichtiges in der 8er-Nachbarschaft)
            ok = True
            for cx, cy in comp:
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if (nx, ny) in comp:
                            continue
                        if not (0 <= nx < W and 0 <= ny < H):
                            ok = False
                            continue
                        q = px[nx, ny]
                        if q[3] < 255 or (is_out(q) and (dx == 0 or dy == 0)):
                            ok = False
            if ok:
                comps.append((xs.pop(), min(ys), max(ys), comp))
    best = None
    for i, a in enumerate(comps):
        for b in comps[i + 1:]:
            l, r = (a, b) if a[0] < b[0] else (b, a)
            if not (3 <= r[0] - l[0] <= 9):
                continue
            if abs(l[1] - r[1]) > 0 or abs(l[2] - r[2]) > 0:
                continue
            if best is None or l[1] < best[2]:
                best = (l[0], r[0], l[1], l[2], l[3] + r[3])
    if not best:
        return None
    return Face(f, best[0], best[1], best[2], best[3], set(best[4]))


def fill_near(f, x, y, skip=()):
    cnt = {}
    for dx in (-1, 0, 1, -2, 2):
        for dy in (-1, 0, 1):
            nx, ny = x + dx, y + dy
            if (nx, ny) in skip or not (0 <= nx < f.width and 0 <= ny < f.height):
                continue
            q = f.getpixel((nx, ny))
            if q[3] == 255 and not is_out(q):
                cnt[q] = cnt.get(q, 0) + 1 + (dx == 0)
    return max(cnt, key=cnt.get) if cnt else None


def body_at(f, x, y, allow=()):
    if not (0 <= x < f.width and 0 <= y < f.height):
        return False
    if (x, y) in allow:
        return True
    q = f.getpixel((x, y))
    return q[3] == 255 and not is_out(q)


def mouth_pixels(face):
    """Mund: dunkle Pixel 1-2 Zeilen unter den Augen in der Mitte."""
    f = face.f
    cx = (face.xl + face.xr) / 2
    res = set()
    ref = fill_near(f, int(cx), face.yb, face.eyes)
    if ref is None:
        return res
    for y in (face.yb + 1, face.yb + 2):
        for x in range(math.floor(cx) - 1, math.ceil(cx) + 2):
            if not (face.xl < x < face.xr) or not (0 <= y < f.height):
                continue
            q = f.getpixel((x, y))
            if q[3] == 255 and (is_out(q) or lum(q) < lum(ref) - 28) and sat_close(q, ref):
                res.add((x, y))
    return res


def sat_close(q, ref):
    """gleiche Farbfamilie wie der Körper (also Mund, kein Abzeichen wie der Stern)."""
    if is_out(q):
        return True
    tot_q = sum(q[:3]) or 1
    tot_r = sum(ref[:3]) or 1
    return sum(abs(q[i] / tot_q - ref[i] / tot_r) for i in range(3)) < 0.18


def erase(face, pts):
    f = face.f
    skip = set(pts) | face.eyes
    for (x, y) in pts:
        c = fill_near(f, x, y, skip)
        if c:
            f.putpixel((x, y), c)


def put(face, x, y, c, allow=()):
    if body_at(face.f, x, y, allow):
        face.f.putpixel((x, y), c)


# ---------------------------------------------------------------- Gefühle
def blush_and_shine(f, face):
    """Bäckchen (alle Bilder mit Gesicht)."""
    for x in (face.xl - 1, face.xr + 1):
        y = face.yb + 1
        if body_at(f, x, y) and body_at(f, x, y - 1):
            q = f.getpixel((x, y))
            f.putpixel((x, y), mixc(q, PINK, 0.38))


def emo_joy(face):
    f = face.f
    m = mouth_pixels(face)
    erase(face, face.eyes | m)
    for x, d in ((face.xl, 1), (face.xr, -1)):
        if not body_at(f, x - 2 * d, face.yb):
            x += d  # zu nah am Rand: Bogen ein Stück nach innen
        put(face, x - 1, face.yb, OUT)
        put(face, x, face.yb - 1, OUT)
        put(face, x + 1, face.yb, OUT)
    c0 = math.floor((face.xl + face.xr) / 2)
    c1 = c0 + 1 if (face.xr - face.xl) % 2 else c0
    my = face.yb + 2 if body_at(f, c0, face.yb + 3) else face.yb + 1
    pts = [(c0 - 1, my, OUT), (c1 + 1, my, OUT)] + [(x, my, MOUTH_RED) for x in range(c0, c1 + 1)] \
        + [(x, my + 1, OUT) for x in range(c0, c1 + 1)]
    if all(body_at(f, x, y, m | face.eyes) for x, y, _ in pts):
        for x, y, c in pts:
            f.putpixel((x, y), c)


def emo_strain(face, sweat=False):
    """zusammengekniffene Augen (Strich mit schrägem Lid) und Zähne zusammenbeißen."""
    f = face.f
    m = mouth_pixels(face)
    erase(face, face.eyes | m)
    yb = face.yb
    for x, d in ((face.xl, 1), (face.xr, -1)):
        put(face, x, yb, OUT)
        put(face, x + d, yb, OUT)
        put(face, x - d, yb - 1, OUT) if body_at(f, x - 2 * d, yb - 1) else None
    my = yb + 2 if body_at(f, (face.xl + face.xr) // 2, yb + 2) else yb + 1
    c0 = math.floor((face.xl + face.xr) / 2)
    c1 = c0 + 1 if (face.xr - face.xl) % 2 else c0
    pts = [(c0 - 1, my, OUT)] + [(x, my, TEETH) for x in range(c0, c1 + 1)] + [(c1 + 1, my, OUT)]
    if all(body_at(f, x, y, m) for x, y, _ in pts):
        for x, y, c in pts:
            f.putpixel((x, y), c)
    if sweat:
        bb = f.getbbox()
        if bb:
            sx, sy = bb[2], face.yt - 2
            for (x, y) in ((sx, sy), (sx, sy + 1)):
                if 0 <= x < f.width and 0 <= y < f.height and f.getpixel((x, y))[3] == 0:
                    f.putpixel((x, y), SWEAT)


def emo_tired(face):
    f = face.f
    m = mouth_pixels(face)
    erase(face, face.eyes)
    for x, d in ((face.xl, -1), (face.xr, 1)):
        put(face, x, face.yb, OUT)
        put(face, x + d, face.yb, OUT)
        q = f.getpixel((x, face.yb + 1)) if body_at(f, x, face.yb + 1) else None
        if q and (x, face.yb + 1) not in m:
            f.putpixel((x, face.yb + 1), mixc(q, (90, 70, 140), 0.35))
    if m:
        erase(face, m)
        my = min(y for _, y in m)
        xs = sorted(x for x, _ in m)
        put(face, xs[0], my, OUT, m)


def emo_scared(face):
    f = face.f
    m = mouth_pixels(face)
    erase(face, face.eyes | m)
    for x in (face.xl, face.xr):
        put(face, x, face.yt - 1, WHITE)
        put(face, x, face.yt, OUT)
        put(face, x, face.yb if face.yb != face.yt else face.yt + 1, OUT)
        side = -1 if x == face.xl else 1
        put(face, x + side, face.yt, WHITE)
    my = face.yb + 1
    c0 = math.floor((face.xl + face.xr) / 2)
    c1 = c0 + 1 if (face.xr - face.xl) % 2 else c0
    for x in range(c0, c1 + 1):
        put(face, x, my, OUT, m)
        put(face, x, my + 1, OUT, m)


def emote(frame, emo):
    f = frame.copy()
    face = find_face(f)
    if not face:
        return f
    if emo == "joy":
        emo_joy(face)
    elif emo == "strain":
        emo_strain(face)
    elif emo == "strain_sweat":
        emo_strain(face, True)
    elif emo == "tired":
        emo_tired(face)
    elif emo == "scared":
        emo_scared(face)
    blush_and_shine(f, face)
    return f


def detail(frame):
    f = frame.copy()
    face = find_face(f)
    if face:
        blush_and_shine(f, face)
    return f


# ---------------------------------------------------------------- Füße / Laufen
def split_feet(base):
    """Füße = die zwei Teile in den untersten 2 Zeilen unter dem Körper."""
    W, H = base.size
    rows = [y for y in range(H) if any(base.getpixel((x, y))[3] for x in range(W))]
    if not rows or rows[-1] != H - 1:
        return None
    # Spalten der letzten Zeile in zwei Gruppen
    xs = [x for x in range(W) if base.getpixel((x, H - 1))[3]]
    groups = []
    for x in xs:
        if groups and x - groups[-1][-1] <= 1:
            groups[-1].append(x)
        else:
            groups.append([x])
    if len(groups) != 2:
        return None
    feet_h = 2
    body = base.copy()
    feet = []
    for g in groups:
        x0, x1 = g[0] - 1, g[-1] + 1
        im = blank(W, H)
        for y in range(H - feet_h, H):
            for x in range(max(0, x0), min(W, x1 + 1)):
                p = base.getpixel((x, y))
                if p[3]:
                    # Pixel zwischen den Füßen in Zeile H-2 gehört zum Körper (Unterkante)
                    im.putpixel((x, y), p)
        feet.append(im)
    for y in range(H - feet_h, H):
        for x in range(W):
            if any(fi.getpixel((x, y))[3] for fi in feet):
                body.putpixel((x, y), (0, 0, 0, 0))
    return body, feet


def shoe_shine(foot):
    """heller Pixel vorn auf dem Schuh."""
    bb = foot.getbbox()
    if not bb:
        return foot
    f = foot.copy()
    y = bb[1]
    for x in range(bb[0], bb[2]):
        p = f.getpixel((x, y))
        if p[3] and not is_out(p):
            f.putpixel((x, y), mixc(p, (255, 255, 255), 0.35))
            break
    return f


def walk_cycle(base):
    sp = split_feet(base)
    if not sp:
        return None
    body, (fl, fr) = sp
    fl, fr = shoe_shine(fl), shoe_shine(fr)
    W, H = base.size
    out = []
    # 6 Bilder: (dx linker Fuß, Hub links, dx rechter Fuß, Hub rechts, Körper-Wippen)
    steps = [(-1, 0, 1, 0, 0), (0, -1, 0, 0, -1), (1, -1, -1, 0, -1),
             (1, 0, -1, 0, 0), (0, 0, 0, -1, -1), (-1, 0, 1, -1, -1)]
    for dl, ul, dr, ur, bob in steps:
        f = blank(W, H)
        f.alpha_composite(shifted(fl, dl, ul))
        f.alpha_composite(shifted(fr, dr, ur))
        b = shifted(body, 0, bob)
        f.alpha_composite(b)
        if bob:
            # Beinchen unter dem angehobenen Körper, damit nichts schwebt
            bb = body.getbbox()
            for foot, dx, up in ((fl, dl, ul), (fr, dr, ur)):
                fb = foot.getbbox()
                if not fb:
                    continue
                lx = (fb[0] + fb[2]) // 2 + dx
                ly = fb[1] + up - 1
                if 0 <= ly < H and f.getpixel((lx, ly))[3] == 0:
                    f.putpixel((lx, ly), OUT)
        out.append(f)
    return out


def shifted(im, dx, dy):
    out = blank(*im.size)
    out.paste(im, (dx, dy), im)
    return out


# ---------------------------------------------------------------- Spitzhacke
PICK_UP = ["..kk.", ".kmmk", "kd.mk", "d...k", "d....", ]
PICK_DN = ["k....", "mk...", "mmkdd", "k..dd", "....."]


def pick_img(rows):
    cols = {"k": OUT, "m": rgba("metal"), "d": rgba("wood")}
    im = blank(len(rows[0]), len(rows))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in cols:
                im.putpixel((x, y), cols[ch])
    return im


def hold_pick(frame, up):
    """Spitzhacke links (die Arten schauen beim Abbauen nach links; das Spiel spiegelt)."""
    f = frame.copy()
    bb = f.getbbox()
    if not bb:
        return f
    pk = pick_img(PICK_UP if up else PICK_DN)
    mid = (bb[1] + bb[3]) // 2
    x = max(0, bb[0] - 3)
    y = mid - (5 if up else 1)
    tmp = blank(*f.size)
    tmp.paste(pk, (x, y), pk)
    tmp.alpha_composite(f)
    return tmp


# ---------------------------------------------------------------- Sheets
def process(name, img, fw, fh, anims):
    frames = [detail(fr) for fr in frames_of(img, fw)]
    raw = frames_of(img, fw)
    anims = {k: dict(v) for k, v in anims.items()}
    cache = {}

    def emo_frame(i, emo):
        key = (i, emo)
        if key not in cache:
            cache[key] = len(frames)
            frames.append(emote(raw[i], emo))
        return cache[key]

    for emo, names in EMO.items():
        for a in names:
            if a not in anims:
                continue
            fr = anims[a]["frames"]
            new = []
            for j, i in enumerate(fr):
                e = emo
                if emo == "strain" and a.startswith("mine") and j == len(fr) - 1:
                    e = "strain_sweat"
                new.append(emo_frame(i, e))
            anims[a]["frames"] = new
    # Schreck: kurzer Hopser mit großen Augen; Flucht: Lauf-Bilder mit Schreck-Gesicht
    if "idle" in anims:
        i0 = anims["idle"]["frames"][0]
        hop = anims.get("hop", {"frames": [i0]})["frames"]
        anims["scared"] = {"frames": [emo_frame(i0, "scared")] + [emo_frame(i, "scared") for i in hop[:3]] + [emo_frame(i0, "scared")] * 2,
                           "fps": 10}
    bn = base_name(name)
    # neuer Laufzyklus aus dem Ruhe-Bild
    if "idle" in anims and bn not in ("krumel_geist",):
        base = raw[anims["idle"]["frames"][0]]
        cyc = walk_cycle(base)
        if cyc:
            b = len(frames)
            frames += [detail(c) for c in cyc]
            walk = list(range(b, b + 6))
            anims["walk"] = {"frames": walk, "fps": 12}
            anims["walk_3"] = {"frames": walk, "fps": 15}  # eilig
            t = len(frames)
            frames += [emote(c, "tired") for c in cyc]
            anims["walk_tired"] = {"frames": list(range(t, t + 6)), "fps": 7}
            s = len(frames)
            frames += [emote(c, "scared") for c in cyc]
            anims["flee"] = {"frames": list(range(s, s + 6)), "fps": 16}
    if "flee" not in anims and "walk" in anims:
        anims["flee"] = {"frames": [emo_frame(i, "scared") for i in anims["walk"]["frames"]], "fps": 14}
    if "walk_tired" not in anims and "walk" in anims:
        anims["walk_tired"] = {"frames": [emo_frame(i, "tired") for i in anims["walk"]["frames"]], "fps": 6}
    # Spitzhacke beim Abbauen
    if bn in PICK_KINDS:
        for a in ("mine", "mine_2", "mine_3"):
            if a not in anims:
                continue
            fr = anims[a]["frames"]
            new = []
            for j, i in enumerate(fr):
                up = j < len(fr) // 2
                frames.append(hold_pick(frames[i], up))
                new.append(len(frames) - 1)
            anims[a]["frames"] = new
    return strip(frames), fw, fh, anims


def add_gesichter(sheets):
    for name in list(sheets):
        if not name.startswith("krumel") or base_name(name) in SKIP:
            continue
        img, fw, fh, anims = sheets[name]
        if "idle" not in anims:
            continue
        sheets[name] = process(name, img, fw, fh, anims)
