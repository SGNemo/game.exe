"""Runde 42 (Detail-Runde, nur Optik): drei neue kleine Ruhe-Animationen für alle krumel*-Sheets.

- peek  (umschauen): Augen wandern ein Pixel nach links, zurück, nach rechts.
- nod   (einnicken): Augen fallen langsam zu, ein kleines "z" steigt auf, dann schreckt der Krümel hoch.
- sneeze (niesen):   Augen kneifen, kurz Luft holen, Hatschi nach vorn mit kleinem Staubwölkchen.

Läuft nach den Gesichtern (sprites_kruemel_gesicht), arbeitet auf dem fertigen Ruhe-Bild (mit Bäckchen)
und ändert nur Augen/Mund-Pixel im normalen Raster plus ein paar Pixel Effekt. Findet ein Sheet kein
Gesicht (Geist, Schatten, Gliedermann), bekommt es die Animationen ohne Gesichts-Änderung nicht:
dann fehlen sie, und das Spiel nimmt eine der alten (fidget prüft, ob das Sheet die Animation hat).
"""
from make_sprites import strip
from sprites_round1 import frames_of
from sprites_round18 import bbox, free, shifted
import sprites_kruemel_gesicht as G

Z = (214, 206, 255, 255)
PUFF = [(236, 228, 214, 255), (196, 186, 172, 255)]


def _face(f):
    face = G.find_face(f)
    return face


def look(f, dx):
    """Augen um dx verschieben (nur wenn dort Körper ist)."""
    f = f.copy()
    face = _face(f)
    if not face:
        return None
    new = [(x + dx, y) for (x, y) in face.eyes]
    if not all(G.body_at(f, x, y, face.eyes) for x, y in new):
        return None
    G.erase(face, face.eyes)
    for x, y in new:
        f.putpixel((x, y), G.OUT)
    return f


def lids(f, mode):
    """mode 'half' = obere Augen-Zeile weg (schläfrig), 'shut' = Strich, 'squint' = > < geknif."""
    f = f.copy()
    face = _face(f)
    if not face:
        return None
    G.erase(face, face.eyes)
    yb = face.yb
    for x, d in ((face.xl, 1), (face.xr, -1)):
        if mode == "half":
            G.put(face, x, yb, G.OUT)
        elif mode == "shut":
            G.put(face, x, yb, G.OUT)
            G.put(face, x - d, yb, G.OUT)
        else:  # squint: schräger Strich, außen hochgezogen (zusammengekniffen)
            G.put(face, x - d, yb - 1, G.OUT)
            G.put(face, x, yb, G.OUT)
            G.put(face, x + d, yb, G.OUT)
    return f, face


ZBIG = ((0, 0), (1, 0), (2, 0), (3, 0), (2, 1), (1, 2), (0, 3), (1, 3), (2, 3), (3, 3))  # 4x4-z
ZSMALL = ((0, 0), (1, 0), (2, 0), (1, 1), (0, 2), (1, 2), (2, 2))  # 3x3, wenn kein Platz


def zspot(f, cands, pts):
    """erster Platz, an dem das z ganz frei steht."""
    for x, y in cands:
        if all(0 <= x + dx < f.width and 0 <= y + dy < f.height and free(f, x + dx, y + dy) for dx, dy in pts):
            return x, y
    return None


def zz(f, at, pts):
    for dx, dy in pts:
        f.putpixel((at[0] + dx, at[1] + dy), Z)


def puff(f, x, y, step):
    pts = [((0, 0), 0), ((-1, -1), 1), ((-1, 1), 1)] if step == 0 else [((-1, 0), 0), ((-2, -1), 0), ((-3, 0), 1), ((-2, 1), 1)]
    for (dx, dy), c in pts:
        if 0 <= x + dx < f.width and 0 <= y + dy < f.height and free(f, x + dx, y + dy):
            f.putpixel((x + dx, y + dy), PUFF[c])


def idles42(base, fw, fh):
    out = {}
    x0, y0, x1, y1 = bbox(base)

    # Umschauen
    l, r = look(base, -1), look(base, 1)
    if l and r:
        out["peek"] = ([base, l, r], [0, 1, 1, 1, 0, 0, 2, 2, 2, 0], 4)

    # Einnicken: halb zu, zu (z steigt), hochschrecken
    h, s = lids(base, "half"), lids(base, "shut")
    if h and s:
        half, shut = h[0], s[0]
        z1, z2 = shut.copy(), shut.copy()
        fy = s[1].yt
        W = base.width
        done = False
        for pts, n in ((ZBIG, 4), (ZSMALL, 3)):
            for cand in ([(x1 - 1, y0 - n - 1), (x1 + 1, y0 - n + 1)], [(W - n, fy - 4), (W - n, fy - 6)],
                         [(0, fy - 4), (0, fy - 6)]):
                p1, p2 = zspot(z1, cand[:1] + cand, pts), zspot(z2, cand[1:] + cand, pts)
                if p1 and p2 and p1 != p2:
                    zz(z1, p1, pts)
                    zz(z2, p2, pts)
                    done = True
                    break
            if done:
                break
        wake = shifted(base, 0, -1)
        out["nod"] = ([base, half, z1, z2, wake], [0, 1, 1, 2, 2, 3, 3, 2, 3, 4, 0, 0], 4)

    # Niesen: Augen kneifen und Luft holen (hoch), Hatschi nach vorn (links) mit Wölkchen
    q = lids(base, "squint")
    if q:
        sq, face = q
        inhale = shifted(sq, 0, -1)
        my = face.yb + 1
        a1 = shifted(sq, -1, 0)
        puff(a1, face.xl - 3, my, 0)
        a2 = sq.copy()
        puff(a2, face.xl - 3, my, 1)
        out["sneeze"] = ([base, sq, inhale, a1, a2], [0, 1, 2, 2, 3, 4, 4, 0, 0], 7)
    return out


def add_idles42(sheets):
    for name in list(sheets):
        if not name.startswith("krumel"):
            continue
        img, fw, fh, anims = sheets[name]
        if "idle" not in anims:
            continue
        frames = frames_of(img, fw)
        base = frames[anims["idle"]["frames"][0]]
        new = idles42(base, fw, fh)
        if not new:
            continue
        anims = {k: dict(v) for k, v in anims.items()}
        for an, (frs, order, fps) in new.items():
            b = len(frames)
            frames += frs
            anims[an] = {"frames": [b + i for i in order], "fps": fps}
        sheets[name] = (strip(frames), fw, fh, anims)
