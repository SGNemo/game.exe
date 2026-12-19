"""Krümel runder und sauberer (Runde 28 "Glanz für Freunde", nur Optik), seit Runde 29 auch
Monster, Bosse, Helden, Bewohner, Fundstücke und Deko (Listen FIGURES/THINGS unten).

Läuft in make_sprites.main() ganz am Ende über alle Krümel-Sheets (jede Art, Shiny, jeder Skin,
dazu Werkzeug `ktool` und Flügel `kwings`). Die Bilder werden in doppelter Auflösung abgelegt
(Manifest-Feld `res: 2`), das Spiel zeichnet sie in derselben Größe wie vorher, aber mit halb so
großen Pixeln (wie die Tiere aus Runde 25). Frame-Nummern und Animationen bleiben gleich.

Je Bild:
1. Der dicke dunkle Außen-Umriss wird abgenommen (mit der Farbe innen aufgefüllt).
2. Hochskalieren mit Scale2x: Treppen an Rundungen werden zu Schrägen, Ecken werden rund.
3. Neuer Umriss, halb so dick, leicht in der Farbe des Körpers (weicher, gemütlicher).
4. Offene Augen bekommen ein kleines Glanzlicht (lebendiger Blick).
5. Ein sanfter Lichtsaum oben am Körper (Licht von oben, wie bei den Tieren).
"""
import numpy as np
from PIL import Image

RES = 2
OUTLINE = np.array([18, 12, 28], dtype=np.float32)  # Palette "outline"
SHINE = np.array([255, 247, 232], dtype=np.uint8)  # Glanzlicht im Auge
OUT_MIX = 0.14  # Anteil Körperfarbe im neuen Umriss
RIM = 0.16  # Lichtsaum oben (Anteil Richtung warmes Creme)
RIM_COL = np.array([255, 240, 214], dtype=np.float32)
DARK = 52  # Helligkeit, ab der ein Randpixel als Umriss gilt


def lum(a):
    return 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]


# Runde 29 (Wunsch der Person: mehr Grafiken runder): weitere Figuren und Dinge, die man oft sieht.
# Gebäude/Häuser bleiben eckig (Fenster würden zu runden Klecksen), UI-Icons auch (ungerade Maßstäbe).
FIGURES = ("hero", "villager", "villager_job")  # mit Glanzlicht in den Augen
THINGS = ("relic", "loot", "env_small", "env_tree", "camp", "cozy_big", "grave", "grave_fresh", "friedhof_props",
          "jukebox", "item_food", "story_chest", "zoo_props")


def wants(name):
    return (name.startswith("krumel") or name in ("ktool", "kwings") or name in FIGURES or name in THINGS
            or name.startswith("monster_") or name.startswith("boss_"))


def eyes_for(name):
    return name.startswith("krumel") or name in FIGURES


def nb(a, dy, dx, fill=0):
    """Nachbar-Werte je Bild (Rand = fill). a hat Form (N, H, W, ...)."""
    out = np.full_like(a, fill)
    H, W = a.shape[1], a.shape[2]
    ys, yd = (slice(0, H - dy), slice(dy, H)) if dy >= 0 else (slice(-dy, H), slice(0, H + dy))
    xs, xd = (slice(0, W - dx), slice(dx, W)) if dx >= 0 else (slice(-dx, W), slice(0, W + dx))
    # out[y, x] = a[y + dy, x + dx]
    out[:, ys, xs] = a[:, yd, xd]
    return out


def strip_outline(fr):
    """Dunkle Pixel am Außenrand durch die Farbe des Nachbarn innen ersetzen."""
    m = fr[..., 3] > 0
    L = lum(fr.astype(np.float32))
    outside = np.zeros_like(m)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        outside |= ~nb(m, dy, dx, False)
    edge = m & outside & (L < DARK)
    res = fr.copy()
    done = ~edge
    # zweimal nach innen suchen (Ecken bekommen die Farbe über den Nachbarn)
    for _ in range(2):
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            src = nb(res, dy, dx)
            ok = nb(done & m, dy, dx, False) & ~done
            res[ok] = src[ok]
            done = done | ok
    return res, edge, m


def scale2x(fr):
    """Scale2x/EPX je Bild, Farben exakt verglichen (durchsichtig zählt als Farbe)."""
    k = np.ascontiguousarray(fr).view(np.uint32)[..., 0]
    k = np.where(fr[..., 3] > 0, k, 0)
    A, B, C, D = nb(k, -1, 0), nb(k, 0, 1), nb(k, 0, -1), nb(k, 1, 0)  # oben, rechts, links, unten
    N, H, W = k.shape
    out = np.zeros((N, H * 2, W * 2, 4), dtype=np.uint8)

    def pick(cond, other_dy, other_dx):
        src = nb(fr, other_dy, other_dx)
        return np.where(cond[..., None], src, fr)

    e0 = pick((C == A) & (C != D) & (A != B), -1, 0)
    e1 = pick((A == B) & (A != C) & (B != D), 0, 1)
    e2 = pick((D == C) & (D != B) & (C != A), 0, -1)
    e3 = pick((B == D) & (B != A) & (D != C), 1, 0)
    out[:, 0::2, 0::2] = e0
    out[:, 0::2, 1::2] = e1
    out[:, 1::2, 0::2] = e2
    out[:, 1::2, 1::2] = e3
    out[out[..., 3] == 0] = 0
    return out


def eye_spots(fr, m):
    """Offene Augen: 1 breit, 2-3 hoch, dunkel, ganz im Körper, mit Partner auf gleicher Höhe."""
    L = lum(fr.astype(np.float32))
    d = (L < 60) & m
    inner = m.copy()
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        inner &= nb(m, dy, dx, False)
    up, dn, dn2, dn3 = nb(d, -1, 0, False), nb(d, 1, 0, False), nb(d, 2, 0, False), nb(d, 3, 0, False)
    lf, rt = nb(d, 0, -1, False), nb(d, 0, 1, False)
    lf2, rt2 = nb(d, 1, -1, False), nb(d, 1, 1, False)
    top = d & inner & dn & nb(inner, 1, 0, False) & ~up & ~(dn2 & dn3) & ~lf & ~rt & ~lf2 & ~rt2
    # Partner: weitere Augen-Spitze 2..7 Pixel daneben in derselben Zeile
    right = np.zeros_like(top)
    left = np.zeros_like(top)
    for s in range(2, 8):
        right |= nb(top, 0, s, False)
        left |= nb(top, 0, -s, False)
    return top & (right | left), right


def rim_light(big, m2):
    """Sanfter Lichtsaum: Pixel direkt unter der Oberkante (innen) etwas heller."""
    above = nb(m2, -1, 0, False)
    above2 = nb(m2, -2, 0, False)
    # zweite Reihe unter dem Umriss: Pixel darüber ist Umriss-Reihe, darüber leer
    rim = m2 & above & ~above2
    f = big.astype(np.float32)
    f[rim, :3] = f[rim, :3] * (1 - RIM) + RIM_COL * RIM
    return np.clip(f + 0.5, 0, 255).astype(np.uint8)


def thin_outline(big):
    """Doppelt dicken Umriss (nach dem Hochskalieren) auf ein Pixel bringen: die innere Reihe
    bekommt die Farbe des Körpers dahinter. Innere Trennlinien (zwischen Körper und Füßen) werden
    dabei ebenfalls dünn, Augen und Münder bleiben (die liegen nicht am leeren Rand)."""
    m = big[..., 3] > 0
    dark = m & (lum(big.astype(np.float32)) < DARK)
    res = big.copy()
    edge = np.zeros_like(m)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        edge |= ~nb(m, dy, dx, False)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        outw = ~nb(m, -dy, -dx, False)  # dahinter (außen) leer
        d1 = nb(dark, dy, dx, False)  # innen daneben auch dunkel
        body2 = nb(m & ~dark, 2 * dy, 2 * dx, False)  # dahinter wieder Körper
        hit = dark & outw & d1 & body2
        n, y, x = np.nonzero(hit)
        y1, x1, y2, x2 = y + dy, x + dx, y + 2 * dy, x + 2 * dx
        res[n, y1, x1] = big[n, y2, x2]
    # Lücken schließen: wo der Rand zum Leeren jetzt hell wäre, bleibt der alte Umriss
    ring = m & edge
    back = ring & dark & (lum(res.astype(np.float32)) >= DARK)
    res[back] = big[back]
    return res


def clean_stairs(big, ring):
    """Treppen-Umriss sauber machen: Eck-Pixel einer Treppe (Umriss oben und links, schräg
    dazwischen leer, unten und rechts Körper) wird Körper. So bleibt eine 1 Pixel breite Schräge."""
    m = big[..., 3] > 0
    L = lum(big.astype(np.float32))
    edge8 = np.zeros_like(m)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                edge8 |= ~nb(m, dy, dx, False)
    dark = m & edge8 & (L < DARK)
    body = m & (L >= DARK)
    res = big.copy()
    taken = np.zeros_like(dark)
    for (ay, ax), (by, bx) in (((-1, 0), (0, -1)), ((-1, 0), (0, 1)), ((1, 0), (0, -1)), ((1, 0), (0, 1))):
        hit = (dark & ~taken & nb(dark, ay, ax, False) & nb(dark, by, bx, False)
               & ~nb(m, ay + by, ax + bx, True)
               & nb(body, -ay, -ax, False) & nb(body, -by, -bx, False))
        n, y, x = np.nonzero(hit)
        res[n, y, x] = big[n, y - ay, x - ax]
        taken |= hit
    return res


def round_frames(fr, eyes_on=True):
    """fr: (N, H, W, 4) uint8 -> (N, 2H, 2W, 4)."""
    m = fr[..., 3] > 0
    big = thin_outline(scale2x(fr))
    m2 = big[..., 3] > 0
    outside = np.zeros_like(m2)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        outside |= ~nb(m2, dy, dx, False)
    ring = m2 & outside
    big = clean_stairs(big, ring)
    big = rim_light(big, m2 & ~ring)
    # Umriss-Pixel leicht in der Farbe des Körpers daneben (weicher, nicht reines Schwarz)
    L = lum(big.astype(np.float32))
    inner_col = np.zeros(big.shape[:3] + (3,), dtype=np.float32)
    cnt = np.zeros(big.shape[:3], dtype=np.float32)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        nbc = nb(big, dy, dx).astype(np.float32)
        ok = (nbc[..., 3] > 0) & (lum(nbc) >= DARK)
        inner_col += nbc[..., :3] * ok[..., None]
        cnt += ok
    darkring = ring & (L < DARK) & (cnt > 0)
    mixc = OUTLINE * (1 - OUT_MIX) + (inner_col / np.maximum(cnt, 1)[..., None]) * OUT_MIX
    big[darkring, :3] = np.clip(mixc[darkring] + 0.5, 0, 255).astype(np.uint8)
    # Glanzlicht in offenen Augen
    eyes, toward = eye_spots(fr, m)
    if not eyes_on:
        eyes = eyes & False
    n, y, x = np.nonzero(eyes)
    if len(n):
        col = big[n, y * 2 + 1, x * 2].copy()  # Augenfarbe
        side = np.where(toward[n, y, x], 2, -1)  # zur Gesichtsmitte hin eine Spalte breiter (ovales Auge)
        X = x * 2 + side
        big[n, y * 2 + 1, X] = col
        big[n, y * 2 + 2, X] = col
        # Glanzlicht oben auf der Seite zur Mitte
        big[n, y * 2, x * 2 + np.where(toward[n, y, x], 1, 0)] = col
        big[n, y * 2 + 1, x * 2 + np.where(toward[n, y, x], 1, 0), :3] = SHINE
    return big


def round_sheet(img, fw, fh, eyes_on=True):
    a = np.asarray(img.convert("RGBA"), dtype=np.uint8)
    rows, cols = a.shape[0] // fh, a.shape[1] // fw
    a = a[: rows * fh, : cols * fw]
    fr = a.reshape(rows, fh, cols, fw, 4).transpose(0, 2, 1, 3, 4).reshape(rows * cols, fh, fw, 4)
    big = round_frames(np.ascontiguousarray(fr), eyes_on)
    out = big.reshape(rows, cols, fh * RES, fw * RES, 4).transpose(0, 2, 1, 3, 4).reshape(rows * fh * RES, cols * fw * RES, 4)
    return Image.fromarray(np.ascontiguousarray(out), "RGBA")


def add_rund(sheets, res_map):
    for name in list(sheets):
        if not wants(name):
            continue
        img, fw, fh, anims = sheets[name]
        sheets[name] = (round_sheet(img, fw, fh, eyes_for(name)), fw, fh, anims)
        res_map[name] = RES
