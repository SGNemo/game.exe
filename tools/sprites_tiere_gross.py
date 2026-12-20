"""Runde 25 (Wunsch der Person: Tiere größer und schöner, runderes Bild): alle Tiergarten-Tiere neu gemalt.

Je Tier ein Sheet `tier_<id>` (40x36, Füße unten mittig, schauen nach rechts) mit denselben Animationen wie
im alten Sheet `animal`: idle, walk, happy, sleep, hop, sniff, look. Gemalt mit `wpaint.Pic` (Teile mit
Farbleiter, Licht von oben links, Umriss automatisch): runde Körper, großer Kopf, große Augen mit Glanz,
rosa Bäckchen. Das Spiel nimmt `tier_<id>` vor dem alten Bild (`drawAnimal` in src/world/zoo.ts).

Neues Tier = Eintrag in SPECIES (Bauplan + Farben). Vorschau: python3 tools/sprites_tiere_gross.py
"""
import math
import zlib

import numpy as np
from PIL import Image

from wpaint import Pic, hx

W, H = 40, 36
G = 34  # Boden: Füße enden über dieser Zeile, darunter Platz für den Umriss
OUT_LINE = "#120a18"  # Runde 30 (Wunsch der Person): schwarzer Rand ringsum wie bei den Krümeln
EYE = "#1a1022"


def ramp(c, n=5, spread=1.0):
    """Farbleiter dunkel -> hell: Schatten Richtung kühles Lila, Licht Richtung warmes Creme."""
    base = hx(c)
    dark, light = (46, 30, 72), (255, 248, 228)
    out = []
    for i in range(n):
        k = (i - (n // 2)) / (n // 2) * spread
        t, f = (dark, -k * 0.5) if k < 0 else (light, k * 0.4)
        out.append(tuple(round(base[j] + (t[j] - base[j]) * f) for j in range(3)))
    return out


def shift(c, f):
    r, g, b = hx(c)
    if f < 0:
        return "#%02x%02x%02x" % (round(r * (1 + f)), round(g * (1 + f)), round(b * (1 + f)))
    return "#%02x%02x%02x" % (round(r + (255 - r) * f), round(g + (255 - g) * f), round(b + (255 - b) * f))


# ------------------------------------------------------------------ Posen
POSES = {
    "idle": ([dict(), dict(breath=1), dict(eyes="blink")], [0, 0, 1, 1, 0, 2], 3),
    "walk": ([dict(step=0, bob=0), dict(step=1, bob=-1), dict(step=2, bob=0), dict(step=3, bob=-1)], [0, 1, 2, 3], 8),
    "happy": ([dict(eyes="happy", bob=-2, tail=1, step=1), dict(eyes="happy", bob=0, tail=1)], [0, 1], 4),
    "sleep": ([dict(lie=1, eyes="closed"), dict(lie=1, eyes="closed", breath=1)], [0, 0, 1, 1], 2),
    "hop": ([dict(crouch=1), dict(bob=-4, step=1, tail=1), dict(bob=-1)], [0, 1, 2], 6),
    "sniff": ([dict(head=(1, 2), eyes="blink"), dict(head=(1, 3), nose=1)], [0, 1], 4),
    "look": ([dict(eyes="look"), dict(eyes="look", head=(-1, 0))], [0, 1], 2),
}
ANIMS = list(POSES)


def pose(p, **kw):
    d = dict(step=-1, bob=0, eyes="open", tail=0, lie=0, breath=0, crouch=0, head=(0, 0), nose=0)
    d.update(p)
    d.update(kw)
    return d


def legs_off(step):
    """x-Versatz der Beine (vorne nah, vorne fern, hinten nah, hinten fern) je Lauf-Bild."""
    if step < 0:
        return (0, 0, 0, 0)
    return [(1.5, -1.5, -1.5, 1.5), (0.5, -0.5, -0.5, 0.5), (-1.5, 1.5, 1.5, -1.5), (-0.5, 0.5, 0.5, -0.5)][step % 4]


# ------------------------------------------------------------------ Babys
BABY = 0.72  # Baby-Bild = so groß wie das erwachsene Tier, Kopf und Augen bleiben groß
# Runde 30 (Wunsch der Person: gleiches Pixel-Raster wie Krümel, kein Stilbruch): die Baupläne rechnen
# weiter in 40x36, gemalt wird aber verkleinert in echten Spiel-Pixeln (Tier ~26 px, Krümel 16 px).
ADULT = 0.66


class ScaledPic(Pic):
    """Malt denselben Bauplan verkleinert (Mitte unten bleibt stehen). Augen und Punkte bleiben pixelgenau."""
    baby = False

    def __init__(self, w, h, s=ADULT, **kw):
        super().__init__(w, h, **kw)
        self.s = s
        yy, xx = np.mgrid[0:h, 0:w]
        self.X = (xx + 0.5 - 20) / s + 20
        self.Y = (yy + 0.5 - G) / s + G

    def mapxy(self, x, y):
        return (x - 20) * self.s + 20, (y - G) * self.s + G

    def poly(self, pts):
        return super().poly([self.mapxy(x, y) for x, y in pts])

    def rect(self, x0, y0, x1, y1):
        m = super().rect(x0, y0, x1, y1)
        if not m.any():  # kleine Flecken (Muster) nicht verlieren
            cx, cy = self.mapxy((x0 + x1) / 2, (y0 + y1) / 2)
            m = prect(self, int(cx), int(cy), int(cx) + 1, int(cy) + 1)
        return m

    def dot(self, x, y, color, a=255):
        cx, cy = self.mapxy(x + 0.5, y + 0.5)
        self.over.append((prect(self, int(cx), int(cy), int(cx) + 1, int(cy) + 1), hx(color), a))


class BabyPic(ScaledPic):
    baby = True

    def __init__(self, w, h, s=ADULT * BABY, **kw):
        super().__init__(w, h, s=s, **kw)


def prect(P, x0, y0, x1, y1):
    """Rechteck in echten Bild-Pixeln (auch beim Baby unverkleinert)."""
    m = np.zeros((P.h, P.w), bool)
    m[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = True
    return m


# ------------------------------------------------------------------ Gesicht
def eyes(P, pts, kind, big=False):
    """pts = [(x, y)] obere linke Ecke je Auge (nahes Auge zuletzt)."""
    if isinstance(P, ScaledPic):
        # Augen in echten Pixeln: Baby groß mit Glanz (niedlich), erwachsen 2 Pixel hoch wie bei den Krümeln
        hgt = (2 if len(pts) > 1 else 3) if P.baby else 2
        for x, y in pts:
            mx, my = P.mapxy(x, y)
            x, y = int(round(mx)), int(round(my)) - (0 if hgt == 2 else 1)
            if kind in ("open", "look"):
                P.glow(prect(P, x, y, x + 2, y + hgt), EYE)
                lx = x + (1 if kind == "look" else 0)
                P.over.append((prect(P, lx, y, lx + 1, y + 1), (255, 255, 255), 255))
                if hgt == 3:
                    P.over.append((prect(P, x + 1, y + 2, x + 2, y + 3), hx("#5a4a7a"), 255))
            elif kind == "blink":
                P.glow(prect(P, x, y + 1, x + 2, y + 2), EYE)
            else:
                yy = (0, 1, 1, 0) if kind == "happy" else (1, 2, 2, 1)
                yy = tuple(1 - v for v in yy) if kind == "happy" else yy
                for dx, dy in zip((-1, 0, 1, 2), yy):
                    P.glow(prect(P, x + dx, y + dy, x + dx + 1, y + dy + 1), EYE)
        return
    for i, (x, y) in enumerate(pts):
        x, y = int(round(x)), int(round(y))
        if kind == "open" or kind == "look":
            hgt = 3 if big else 2
            P.glow(P.rect(x, y, x + 2, y + hgt), EYE)
            sx = x if kind == "open" else x + 1
            if kind == "look":
                P.glow(P.rect(x, y, x + 1, y + hgt), EYE)
            P.dot(sx + (0 if kind == "open" else -1) if kind == "look" else sx, y, "#ffffff")
            if big:
                P.dot(x + 1, y + 2, "#5a4a7a")
        elif kind == "blink":
            P.glow(P.rect(x, y + 1, x + 2, y + 2), EYE)
        elif kind == "happy":
            P.dot(x - 1, y + 1, EYE); P.dot(x, y, EYE); P.dot(x + 1, y, EYE); P.dot(x + 2, y + 1, EYE)
        elif kind == "closed":
            P.dot(x - 1, y + 1, EYE); P.dot(x, y + 2, EYE); P.dot(x + 1, y + 2, EYE); P.dot(x + 2, y + 1, EYE)


def blush(P, x, y, w=2):
    if isinstance(P, ScaledPic):
        mx, my = P.mapxy(x, y)
        P.glow(prect(P, int(mx), int(my) + 1, int(mx) + 2, int(my) + 2), "#ff7aa0", 170)
        return
    P.glow(P.rect(int(x), int(y), int(x) + w, int(y) + 1), "#ff7aa0", 150)


# ------------------------------------------------------------------ Bauplan: Vierbeiner
def quad(P, sp, q):
    c = sp["col"]
    B, D, A = c[0], c[1], c[2]
    belly = sp.get("belly")
    bob = q["bob"] + (2 if q["crouch"] else 0)
    lie = q["lie"]
    bx, by = sp.get("bx", 18), sp.get("by", 25)
    brx, bry = sp.get("brx", 8), sp.get("bry", 5.5)
    leg = sp.get("leg", 4)
    if lie:
        by = G - bry + 0.5
        brx += 1
    else:
        by = G - leg - bry + 2 + bob
    bry2 = bry + (0.5 if q["breath"] else 0)
    hx_, hy_ = sp.get("hx", bx + brx - 1), sp.get("hy", -6)
    hr = sp.get("hr", 6)
    hdx, hdy = q["head"]
    hcx = hx_ + hdx + (1 if lie else 0)
    hcy = by + hy_ + hdy + (4 if lie else 0) - (q["tail"] * 0.5)
    rb, rd, ra = ramp(B), ramp(D), ramp(A)
    far = [shift(B, -0.22)]
    # Schwanz
    tail = sp.get("tail", "puff")
    tx, ty = bx - brx + 1, by - bry * 0.4 - q["tail"] * 1.5
    if tail == "puff":
        P.add(P.circ(tx - 1, ty, 2.6), ramp(sp.get("tailcol", shift(B, 0.35))))
    elif tail == "bushy":
        tc = sp.get("tailcol", B)
        P.add(P.taper([(tx + 1, ty + 1), (tx - 5, ty - 1), (tx - 6, ty - 6 - q["tail"] * 2)], 5, 3.5), ramp(tc))
        if sp.get("tailtip"):
            P.add(P.circ(tx - 6, ty - 6.5 - q["tail"] * 2, 2), ramp(sp["tailtip"]), sep=False)
    elif tail == "curl":
        tc = sp.get("tailcol", B)
        P.add(P.taper([(tx + 1, ty + 2), (tx - 6, ty), (tx - 5, ty - 10), (tx - 1, ty - 8)], 5.5, 3.5, steps=60), ramp(tc))
    elif tail == "thin":
        P.add(P.taper([(tx + 1, ty + 1), (tx - 4, ty + 2), (tx - 7, ty - 2 - q["tail"] * 2)], 1.6, 1.2), ramp(sp.get("tailcol", shift(B, -0.1))))
    elif tail == "long":
        P.add(P.taper([(tx + 2, ty + 1), (tx - 4, ty + 3), (tx - 8, ty + 2 - q["tail"] * 2)], 4, 1.6), ramp(B))
    elif tail == "ring":
        m = P.taper([(tx + 1, ty + 1), (tx - 4, ty), (tx - 7, ty - 4 - q["tail"] * 2)], 4.5, 3.2)
        pid = P.add(m, ramp(B))
        for k in range(3):
            P.mark(P.ell(tx - 2 - k * 2, ty - k * 1.5 - q["tail"], 0.8, 4) & m, -2, pid)
    elif tail == "horse":
        P.add(P.taper([(tx + 1, ty), (tx - 3, ty + 1), (tx - 4, ty + 7 - q["tail"] * 3)], 3.5, 2.2), ramp(sp.get("tailcol", A)))
    elif tail == "stub":
        P.add(P.circ(tx, ty + 1, 1.8), ramp(B))
    elif tail == "dragon":
        P.add(P.taper([(tx + 2, ty + 2), (tx - 5, ty + 4), (tx - 8, ty - 1 - q["tail"] * 2)], 4, 1.4), ramp(B))
        P.add(P.poly([(tx - 9, ty - 4 - q["tail"] * 2), (tx - 6, ty - 1 - q["tail"] * 2), (tx - 10, ty - q["tail"] * 2)]), ramp(A))
    # Flügel hinten (Drache)
    if sp.get("wings"):
        flap = -3 if q["step"] in (1, 3) or q["bob"] < -1 else 0
        P.add(P.poly([(bx - 2, by - bry + 1), (bx - 6, by - bry - 7 + flap), (bx - 1, by - bry - 5 + flap), (bx + 3, by - bry - 7 + flap), (bx + 3, by - bry + 1)]), ramp(A), base=1)
    # Beine
    lo = legs_off(q["step"])
    lt = sp.get("legw", 1.7)
    fx, bkx = bx + brx - 3, bx - brx + 3

    def legm(x, top):
        return P.ell(x, (top + G) / 2, lt, (G - top) / 2 + 0.2)
    if not lie:
        top = by + bry * 0.3
        leg_c = sp.get("legcol", B)
        if sp.get("legs", 4) >= 4:
            P.add(legm(fx + 1.5 + lo[1], top), ramp(shift(leg_c, -0.25)), base=1)
            P.add(legm(bkx + 1.5 + lo[3], top), ramp(shift(leg_c, -0.25)), base=1)
    # Körper
    body = P.ell(bx, by, brx, bry2)
    pid = P.add(body, rb, grad=0.3)
    if sp.get("fur", True):
        fur_marks(P, body, pid, by - bry2)
    if belly:
        bm = P.ell(bx + 1, by + bry * 0.45, brx * 0.7, bry * 0.5) & body
        P.add(tuft_edge(bm), ramp(belly), rim=False, sep=False, base=2)
    if sp.get("body_fx"):
        sp["body_fx"](P, bx, by, brx, bry2, q, pid)
    if not lie:
        leg_c = sp.get("legcol", B)
        P.add(legm(fx + lo[0], top), ramp(leg_c), sep=True)
        P.add(legm(bkx + lo[2], top), ramp(leg_c), sep=True)
        if sp.get("paws"):
            P.add(P.ell(fx + lo[0], G - 0.8, lt + 0.3, 1), ramp(sp["paws"]), sep=False)
            P.add(P.ell(bkx + lo[2], G - 0.8, lt + 0.3, 1), ramp(sp["paws"]), sep=False)
        # Zehen: kleine Kerbe vorn an jedem nahen Fuß
        for x in (fx + lo[0], bkx + lo[2]):
            mx = int(round(P.mapxy(x, G)[0])) if isinstance(P, ScaledPic) else int(round(x))
            P.mark(prect(P, mx, G - 1, mx + 1, G), -2)
    else:
        P.add(P.ell(hcx + 2, G - 1, 3, 1.4), ramp(sp.get("legcol", B)))
    # Ohr hinten
    ear = sp.get("ear", "round")
    es = sp.get("earsize", 1.0)

    def ear_mask(dx, back):
        x0 = hcx + dx
        y0 = hcy - hr + 1
        if ear == "long":
            droop = 2 if lie else 0
            return P.taper([(x0, y0 + 1), (x0 - 1 - droop * 2, y0 - 5 * es + droop), (x0 - 2 - droop * 3, y0 - 9 * es + droop * 2)], 3, 2.4)
        if ear == "point" or ear == "tuft":
            return P.poly([(x0 - 2.5, y0 + 2), (x0 - 0.5, y0 - 5 * es), (x0 + 2.5, y0 + 1)])
        if ear == "round":
            return P.circ(x0, y0, 2.3 * es)
        if ear == "small":
            return P.circ(x0, y0 + 1, 1.5 * es)
        if ear == "horse":
            return P.poly([(x0 - 1.5, y0 + 2), (x0, y0 - 4 * es), (x0 + 1.5, y0 + 2)])
        return None
    if ear != "none":
        m = ear_mask(-hr * 0.55, True)
        if m is not None:
            P.add(m, ramp(shift(sp.get("earcol", B), -0.18)))
    # Kopf
    hrx, hry = sp.get("hrx", hr), sp.get("hry", hr - 0.5)
    headm = P.ell(hcx, hcy, hrx, hry)
    if sp.get("fur", True) and sp.get("fluff", True) and not lie:
        # Fell-Büschel an der Wange hinten unten (zackige Silhouette statt glattem Kreis)
        for k in range(3):
            ax, ay = hcx - hrx * 0.55 + k * 1.6, hcy + hry * 0.75
            headm |= P.poly([(ax - 1.2, ay - 1.5), (ax - 0.6 - (k == 0), ay + 1.6), (ax + 1.2, ay - 1)])
    hpid = P.add(headm, rb, grad=0.25)
    if sp.get("fur", True):
        fur_marks(P, P.ell(hcx, hcy, hrx, hry), hpid, 0)
    snout = sp.get("snout", 0)
    if snout:
        P.add(P.ell(hcx + hrx - 1 + snout * 0.3, hcy + 1.5, snout, 2.2), ramp(sp.get("snoutcol", B)), sep=False, rim=True)
    if sp.get("head_fx"):
        sp["head_fx"](P, hcx, hcy, hrx, hry, q, hpid)
    if ear != "none":
        m = ear_mask(hr * 0.15, False)
        if m is not None:
            P.add(m, ramp(sp.get("earcol", B)))
            if ear in ("long", "point", "tuft") and sp.get("earin"):
                x0, y0 = hcx + hr * 0.15, hcy - hr + 1
                inner = P.poly([(x0 - 1, y0 + 1), (x0 - 0.3, y0 - 3 * es), (x0 + 1, y0 + 1)]) if ear != "long" else ear_mask(hr * 0.15, False) & P.ell(x0 - 1, y0 - 4 * es, 0.9, 4)
                P.glow(inner, sp["earin"], 230)
            if ear == "tuft":
                x0, y0 = hcx + hr * 0.15, hcy - hr + 1
                P.glow(P.rect(int(x0 - 1), int(y0 - 5 * es - 2), int(x0), int(y0 - 5 * es)), sp.get("tuftcol", A))
    # Gesicht
    ex = hcx + hrx * 0.25
    ey = hcy - 1.5
    kind = q["eyes"]
    eyes(P, [(ex, ey)], kind, big=sp.get("bigeye", True))
    if not sp.get("noblush"):
        blush(P, ex - 0.5, ey + 3, 2)
    nose_x = hcx + hrx - 1 + (snout * 1.2 if snout else 0)
    nose_y = hcy + (0.5 if snout else 0.5) - (1 if q["nose"] else 0)
    P.glow(P.rect(int(nose_x), int(nose_y), int(nose_x) + 2, int(nose_y) + 1), sp.get("nose", "#3a2030"))
    if kind == "happy" or sp.get("smile"):
        P.dot(nose_x - 1, nose_y + 2, "#3a2030")
        P.dot(nose_x, nose_y + 2, "#ff7a9a")


# ------------------------------------------------------------------ Bauplan: Vogel / Flieger
def bird(P, sp, q):
    B, D, A = sp["col"]
    bob = q["bob"]
    fly = sp.get("fly", 0)
    by = (G - 9 if not q["lie"] else G - 7) + bob - fly + (1 if q["crouch"] else 0)
    bx = 20
    r = sp.get("r", 8)
    flap = q["step"] in (1, 3) or q["bob"] < -1
    if sp.get("feet", True) and not q["lie"] and not fly:
        lo = legs_off(q["step"])
        for dx in (-2.5 + lo[0] * 0.5, 2.5 + lo[1] * 0.5):
            P.add(P.rect(bx + dx - 0.5, by + r - 2, bx + dx + 1, G), ramp("#e0a040"), sep=False, rim=False)
            P.add(P.rect(bx + dx - 1.5, G - 1, bx + dx + 2, G), ramp("#e0a040"), sep=False, rim=False)
    # Feuer-Schweif (Phönix, Runde 29): drei lange Federn nach hinten, Spitzen heller
    if sp.get("plume"):
        sw = 1 if q["step"] in (1, 3) else 0
        for k, (ex, ey, col) in enumerate(((-17, -1 - sw, "#c8382a"), (-17, 4, "#ff6a4a"), (-14, 8 + sw, "#ff9a3a"))):
            P.add(P.taper([(bx - r + 3, by + 2), (bx - r - 3, by + 3 + k), (bx + ex, by + ey)], 3.0, 2.6), ramp(col), grad=0.2)
            P.add(P.circ(bx + ex, by + ey, 1.6), ramp("#ffd84a"), sep=True)
            P.dot(bx + ex, by + ey, "#c8382a")
    # Flügel hinten
    wy = by - (4 if flap else 0)
    if sp.get("kind") == "bug":
        wc = sp.get("wing", A)
        P.add(P.ell(bx - 3, wy - 6, 6, 4), ramp(wc), base=3, sep=False)
        P.add(P.ell(bx - 5, by - 1, 5, 3), ramp(wc), base=3, sep=False)
    pid = P.add(P.ell(bx, by, r, r - 0.5 + (0.5 if q["breath"] else 0)), ramp(B), grad=0.3)
    if sp.get("belly"):
        P.add(P.ell(bx + 1, by + 2, r * 0.6, r * 0.55) & P.ell(bx, by, r, r), ramp(sp["belly"]), rim=False, sep=False, base=2)
    if sp.get("body_fx"):
        sp["body_fx"](P, bx, by, r, r, q, pid)
    if sp.get("kind") != "bug":
        if flap:
            P.add(P.poly([(bx - 3, by - 1), (bx - 10, by - 8), (bx - 7, by + 1), (bx - 2, by + 3)]), ramp(D))
        else:
            P.add(P.ell(bx - 3, by + 1, 4, r * 0.55), ramp(D))
    else:
        wc = sp.get("wing", A)
        P.add(P.ell(bx + 1, wy - 7, 5, 3.5), ramp(wc), base=3, sep=False)
    # Ohren-Federn / Kamm
    if sp.get("tufts"):
        P.add(P.poly([(bx - 5, by - r + 3), (bx - 6, by - r - 2), (bx - 2, by - r + 1)]), ramp(D))
        P.add(P.poly([(bx + 5, by - r + 3), (bx + 6, by - r - 2), (bx + 2, by - r + 1)]), ramp(D))
    if sp.get("crest") and sp.get("plume"):
        # Flammen-Kamm: drei geschwungene Federn nach hinten oben
        for k, (dx, tx, ty) in enumerate(((1, -2, -6), (-1, -5, -5), (-3, -7, -2.5))):
            P.add(P.taper([(bx + dx, by - r + 2), (bx + dx - 1, by - r - 2), (bx + tx, by - r + ty)], 2.2, 1.2), ramp(sp["crest"] if k != 1 else "#ff8a3a"), sep=True)
    elif sp.get("crest"):
        for k, dx in enumerate((-2, 0, 2)):
            P.add(P.ell(bx + dx, by - r - 1 - (k % 2) * 1.5, 1.3, 2.5), ramp(sp["crest"]), sep=False)
    if sp.get("antenna"):
        P.glow(P.line([(bx + 4, by - r + 2), (bx + 7, by - r - 3)], 1), D)
        P.glow(P.line([(bx + 2, by - r + 2), (bx + 3, by - r - 4)], 1), D)
        P.dot(bx + 7, by - r - 4, A); P.dot(bx + 3, by - r - 5, A)
    # Gesicht
    big = sp.get("owl")
    kind = q["eyes"]
    if big:
        P.add(P.circ(bx - 2.5, by - 2, 3), ramp(A), rim=False, sep=False, base=3)
        P.add(P.circ(bx + 3.5, by - 2, 3), ramp(A), rim=False, sep=False, base=3)
        eyes(P, [(bx - 3.5, by - 3), (bx + 2.5, by - 3)], kind, big=True)
        P.add(P.poly([(bx, by), (bx + 2, by), (bx + 1, by + 2.5)]), ramp("#e8a040"), sep=False)
    else:
        ex = bx + r * 0.3
        eyes(P, [(ex, by - 3)], kind, big=True)
        blush(P, ex - 0.5, by, 2)
        if sp.get("beak", True):
            P.add(P.poly([(bx + r - 1.5, by - 2), (bx + r + 3, by - 0.5), (bx + r - 1.5, by + 1)]), ramp(sp.get("beakcol", "#f0b040")), sep=False)


# ------------------------------------------------------------------ Bauplan: Insekt (schwebt)
def bug(P, sp, q):
    B, D, A = sp["col"]
    bx = 19
    by = 18 + q["bob"] + (6 if q["lie"] else 0) + (1 if q["crouch"] else 0)
    flap = q["step"] in (1, 3) or q["bob"] < -1
    wc = sp["wing"]
    if sp.get("moth"):
        # Lichtmotte: runder, flauschiger Hinterleib mit leuchtender Spitze, zwei große
        # Flügel nach oben (Schlag: hinterer Flügel klappt runter), Pelzkragen, Federfühler
        up = 0 if flap else 1
        wc2 = shift(wc, -0.15)
        # hinterer Flügel (dunkler), beim Schlag nach hinten unten
        if flap:
            back = P.poly([(bx - 1, by - 2), (bx - 12, by + 1), (bx - 13, by + 5), (bx - 7, by + 5), (bx - 1, by + 1)])
        else:
            back = P.poly([(bx - 1, by - 2), (bx - 9, by - 13), (bx - 13, by - 11), (bx - 12, by - 5), (bx - 4, by + 1)])
        P.add(back, ramp(wc2), base=2, grad=0.2)
        # Leuchtende Hinterleib-Spitze und flauschiger Hinterleib
        tail_x, tail_y = bx - 5, by + 2
        P.glow(P.circ(tail_x - 2, tail_y, 4.2) & ~P.circ(tail_x - 2, tail_y, 2.4), A, 70)
        P.add(P.ell(bx - 2, by + 1, 5.5, 3.6 + (0.4 if q["breath"] else 0)), ramp(shift(D, 0.5)), grad=0.3)
        for k in range(3):
            P.mark(P.rect(bx - 5 + k * 2, 0, bx - 4 + k * 2, H) & P.ell(bx - 2, by + 1, 5.5, 4), -1)
        P.add(P.circ(tail_x - 2, tail_y, 2.4), ramp(A), rim=False, base=3)
        P.glow(P.circ(tail_x - 2.5, tail_y - 0.5, 1.0), "#fffbe0")
        # vorderer großer Flügel: abgerundetes Dreieck nach oben, heller Rand, Augenfleck
        if flap:
            fw = [(bx + 1, by - 1), (bx - 4, by - 15), (bx - 10, by - 15), (bx - 11, by - 10), (bx - 6, by - 3), (bx - 1, by + 1)]
        else:
            fw = [(bx + 1, by - 1), (bx - 2, by - 14), (bx - 7, by - 16), (bx - 10, by - 12), (bx - 7, by - 4), (bx - 1, by + 1)]
        wm = P.poly(fw)
        wid = P.add(wm, ramp(wc), base=3, grad=0.25)
        P.mark(wm & ~P.poly([(x * 0.82 + (bx) * 0.18, y * 0.82 + (by - 1) * 0.18) for x, y in fw]), 1, wid)
        ex_, ey_ = (bx - 6, by - 10) if flap else (bx - 5, by - 10)
        P.glow(P.circ(ex_, ey_, 2.0), A)
        P.glow(P.circ(ex_, ey_, 0.9), shift(D, -0.35))
        P.glow(P.line([(bx - 1, by - 2), (ex_ + 1, ey_ + 2)], 1), shift(wc, -0.28), 160)
        # Pelzkragen und Kopf
        hx_, hy_ = bx + 5 + q["head"][0], by - 2 + q["head"][1]
        ruff = P.ell(hx_ - 3.5, hy_ + 1, 3.2, 3.8)
        P.add(ruff, ramp("#ffe9a8"), base=3)
        for dy in (-1, 2):
            P.mark(P.rect(int(hx_ - 6), int(hy_ + dy), int(hx_ - 5), int(hy_ + dy) + 1) & ruff, -1)
        P.add(P.circ(hx_, hy_, 4), ramp(B))
        # Federfühler: zwei kleine Federblätter nach hinten oben
        for dx, k in ((-1.5, 0.75), (1.5, 1.0)):
            fx, fy = hx_ + dx, hy_ - 3
            ac = shift(D, -0.25)
            tip = (fx + 3 * k, fy - 7 * k)
            P.glow(P.line([(fx, fy), (fx + 0.8, fy - 3.5 * k), tip], 1), ac)
            for t in (0.45, 0.7, 0.9):
                px_ = fx + (tip[0] - fx) * t; py_ = fy + (tip[1] - fy) * t
                P.dot(int(px_) - 1, int(py_), ac)
        eyes(P, [(hx_ + 0.5, hy_ - 1.5)], q["eyes"], big=True)
        blush(P, hx_, hy_ + 1.5, 2)
        return
    # Libelle: langer Hinterleib, vier Flügel oben
    wy = -2 if flap else 0
    for dx, ry in ((-3, 2.0), (3, 1.8)):
        P.glow(P.ell(bx + dx - 1, by - 5 + wy, 5.5, ry), wc, 170)
        P.glow(P.ell(bx + dx - 1, by - 5 + wy, 5.5, ry) & ~P.ell(bx + dx - 1, by - 5 + wy, 4.6, ry - 0.8), shift(wc, -0.35), 200)
    tail = P.taper([(bx - 2, by), (bx - 8, by + 1), (bx - 15, by - 1 + (1 if q["step"] in (1, 3) else 0))], 3.4, 1.6)
    tp = P.add(tail, ramp(B))
    for k in range(4):
        P.mark(P.rect(bx - 5 - k * 3, 0, bx - 4 - k * 3, H) & tail, -1, tp)
    P.add(P.ell(bx + 1, by, 3.5, 3 + (0.4 if q["breath"] else 0)), ramp(D))
    hx_, hy_ = bx + 5 + q["head"][0], by - 0.5 + q["head"][1]
    P.add(P.circ(hx_, hy_, 3.4), ramp(B))
    P.add(P.circ(hx_ + 1, hy_ - 1.5, 2.2), ramp(A), sep=False)
    eyes(P, [(hx_ + 0.5, hy_ - 2)], q["eyes"], big=False)
    blush(P, hx_, hy_ + 1.5, 2)


# ------------------------------------------------------------------ Bauplan: Frosch / Echse / Kröte
def frog(P, sp, q):
    B, D, A = sp["col"]
    bob = q["bob"]
    lie = q["lie"]
    long = sp.get("long", 0)
    bx = 19 - long * 0.3
    bry = 5 if not lie else 4.2
    by = G - bry - (2 if not lie and not long else 1) + bob + (1 if q["crouch"] else 0)
    brx = sp.get("brx", 8) + long
    lo = legs_off(q["step"])
    if sp.get("tail"):
        P.add(P.taper([(bx - brx + 2, by + 1), (bx - brx - 4, by + 2), (bx - brx - 8, by - 1 - q["tail"] * 2)], 4, 1.4), ramp(B))
    if not lie:
        P.add(P.ell(bx - brx + 3 + lo[3], G - 1.5, 3, 1.6), ramp(shift(B, -0.25)), base=1)
    pid = P.add(P.ell(bx, by + (0.5 if q["breath"] else 0), brx, bry + (0.5 if q["breath"] else 0)), ramp(B), grad=0.3)
    if sp.get("belly"):
        P.add(P.ell(bx + 1, by + 2.5, brx * 0.7, 2.5) & P.ell(bx, by, brx, bry), ramp(sp["belly"]), rim=False, sep=False, base=2)
    if sp.get("body_fx"):
        sp["body_fx"](P, bx, by, brx, bry, q, pid)
    if not lie:
        P.add(P.ell(bx + brx - 3 + lo[0], G - 1.3, 2.4, 1.4), ramp(B))
        P.add(P.ell(bx - brx + 4 + lo[2], G - 1.5, 3, 1.8), ramp(B))
    # Kopf: bei Fröschen Teil des Körpers, Augen oben drauf
    hx_ = bx + brx - 3 + q["head"][0]
    hy_ = by - 1 + q["head"][1]
    P.add(P.ell(hx_, hy_, 5, 4), ramp(B), sep=False)
    if sp.get("gills"):
        for k in range(3):
            P.add(P.ell(hx_ - 4, hy_ - 4 + k * 2.5, 2.2, 0.9), ramp(A), sep=False)
    kind = q["eyes"]
    if sp.get("bump", True):
        P.add(P.circ(hx_ + 1, hy_ - 4, 2.6), ramp(B), sep=False)
        eyes(P, [(hx_ + 0.5, hy_ - 5)], kind, big=True)
    else:
        eyes(P, [(hx_ + 1, hy_ - 2.5)], kind, big=True)
    blush(P, hx_, hy_ + 0.5, 2)
    P.glow(P.rect(int(hx_ + 1), int(hy_ + 2), int(hx_ + 4), int(hy_ + 3)), shift(B, -0.5))


# ------------------------------------------------------------------ Bauplan: Schildkröte
def turtle(P, sp, q):
    B, D, A = sp["col"]
    lie = q["lie"]
    bob = q["bob"] + (1 if q["crouch"] else 0)
    by = G - 6 + bob + (1 if lie else 0)
    bx = 18
    lo = legs_off(q["step"])
    hx_ = bx + 9 + q["head"][0] - (3 if lie else 0)
    hy_ = by - 1 + q["head"][1] + (2 if lie else 0)
    P.add(P.ell(hx_, hy_, 4, 3.5), ramp(sp["skin"]))
    if not lie:
        for dx, o in ((-6, lo[2]), (5, lo[0])):
            P.add(P.ell(bx + dx + o, G - 1.5, 2.2, 2), ramp(sp["skin"]))
    pid = P.add(P.ell(bx, by, 10, 7) & P.rect(0, 0, W, by + 2), ramp(B), grad=0.2)
    P.add(P.rect(bx - 10, by + 1, bx + 10, by + 3) & P.ell(bx, by + 1, 10.5, 3), ramp(D), sep=False)
    for cx, cy in ((bx - 4, by - 3), (bx + 3, by - 3), (bx - 0.5, by - 6)):
        P.mark(P.circ(cx, cy, 2.2), 1, pid)
        P.mark(P.circ(cx, cy, 2.6) & ~P.circ(cx, cy, 2.0), -1, pid)
    if sp.get("shroom"):
        P.add(P.rect(bx + 1, by - 10, bx + 2.5, by - 6), ramp("#f0e8d8"), sep=False)
        P.add(P.ell(bx + 1.7, by - 10, 3.5, 2.2) & P.rect(0, 0, W, by - 9.5), ramp(A))
        P.dot(bx, by - 11, "#ffffff"); P.dot(bx + 3, by - 11, "#ffffff")
    eyes(P, [(hx_ + 0.5, hy_ - 1.5)], q["eyes"], big=True)
    blush(P, hx_, hy_ + 1, 2)
    P.dot(hx_ + 2.5, hy_ + 1.5, "#2a3020")


# ------------------------------------------------------------------ Bauplan: Qualle / Wal (schweben)
def jelly(P, sp, q):
    B, D, A = sp["col"]
    by = 15 + q["bob"] + (3 if q["lie"] else 0) + (1 if q["breath"] else 0)
    bx = 20
    wave = q["step"] if q["step"] >= 0 else 0
    for k in range(5):
        x = bx - 6 + k * 3
        P.add(P.taper([(x, by + 3), (x + (1 if (k + wave) % 2 else -1), by + 8), (x, by + 13)], 1.6, 1.0), ramp(D), sep=False, base=3)
    P.add(P.ell(bx, by, 9, 7.5) & P.rect(0, 0, W, by + 3), ramp(B), grad=0.25, base=2)
    P.add(P.ell(bx, by + 3, 9, 1.4), ramp(D), sep=False)
    P.glow(P.ell(bx - 3, by - 4, 2, 1.5), "#ffffff", 120)
    eyes(P, [(bx - 3, by - 1), (bx + 2, by - 1)], q["eyes"], big=True)
    blush(P, bx - 4, by + 1, 2); blush(P, bx + 3, by + 1, 2)


def whale(P, sp, q):
    B, D, A = sp["col"]
    by = 22 + q["bob"] + (2 if q["lie"] else 0)
    bx = 19
    fl = 2 if q["step"] in (1, 3) else 0
    P.add(P.poly([(bx - 9, by), (bx - 15, by - 5 - fl), (bx - 13, by + 1), (bx - 15, by + 5 + fl)]), ramp(D))
    P.add(P.ell(bx, by, 12, 7 + (0.5 if q["breath"] else 0)), ramp(B), grad=0.3)
    P.add(P.ell(bx + 2, by + 4, 9, 3) & P.ell(bx, by, 12, 7), ramp(A), rim=False, sep=False, base=2)
    for k in range(4):
        P.glow(P.rect(bx - 2 + k * 3, by + 3, bx - 1 + k * 3, by + 6), shift(A, -0.2))
    P.add(P.ell(bx - 1 + fl * 0.3, by + 4, 3.5, 1.8), ramp(D))
    eyes(P, [(bx + 6, by - 1)], q["eyes"], big=True)
    blush(P, bx + 6, by + 2, 2)
    if not q["lie"]:
        # kleine Fontäne
        for k, (dx, dy) in enumerate(((0, -9), (-1, -11), (1, -11), (0, -13))):
            P.glow(P.rect(bx + 4 + dx, by + dy - (1 if q["step"] in (1, 3) else 0), bx + 5 + dx, by + dy + 1), "#c8f0ff", 210)


# ------------------------------------------------------------------ Muster (Extras)
def spikes(col):
    def fx(P, bx, by, brx, bry, q, pid):
        for k in range(7):
            x = bx - brx + 2 + k * 2.2
            P.add(P.poly([(x - 1.6, by - bry + 2.5), (x - 0.5, by - bry - 2.2 - (k % 2)), (x + 1.4, by - bry + 2.5)]), ramp(col), sep=False)
    return fx


def panda_body(P, bx, by, brx, bry, q, pid):
    P.add(P.ell(bx + brx * 0.3, by - 0.5, brx * 0.42, bry + 1) & P.ell(bx, by, brx, bry), ramp("#3a3448"), sep=False, rim=False, base=2)


def panda_head(P, hx_, hy_, hrx, hry, q, pid):
    P.add(P.ell(hx_ + hrx * 0.3 + 0.5, hy_ - 0.5, 2.2, 2.6), ramp("#3a3448"), sep=False, rim=False, base=2)


def mask_head(P, hx_, hy_, hrx, hry, q, pid):
    P.add(P.ell(hx_ + 0.5, hy_ - 1, hrx, 1.8) & P.ell(hx_, hy_, hrx, hry), ramp("#4a4458"), sep=False, rim=False, base=2)


def light_face(col):
    def fx(P, hx_, hy_, hrx, hry, q, pid):
        P.add(P.ell(hx_ + hrx * 0.45, hy_ - 0.5, hrx * 0.6, hry * 0.6) & P.ell(hx_, hy_, hrx, hry), ramp(col), sep=False, rim=False, base=2)
    return fx


def stripe_head(P, hx_, hy_, hrx, hry, q, pid):
    P.add(P.ell(hx_ + 1, hy_ - 1, hrx + 0.5, 1.4) & P.ell(hx_, hy_, hrx, hry), ramp("#f4f0e8"), sep=False, rim=False, base=3)


def dots(col, n=5, glow=False):
    def fx(P, bx, by, brx, bry, q, pid):
        pts = [(-0.5, -0.4), (0.2, -0.6), (0.5, 0.1), (-0.2, 0.2), (0.0, -0.1), (-0.6, 0.1)][:n]
        for u, v in pts:
            m = P.rect(int(bx + u * brx), int(by + v * bry), int(bx + u * brx) + 1, int(by + v * bry) + 1)
            P.glow(m, col, 255 if glow else 200)
    return fx


def crystal_back(P, bx, by, brx, bry, q, pid):
    P.add(P.poly([(bx - 2, by - bry + 1.5), (bx, by - bry - 5), (bx + 2, by - bry + 1.5)]), ramp("#9af0ff"), sep=True)
    P.add(P.poly([(bx + 2, by - bry + 2), (bx + 3.5, by - bry - 2), (bx + 4.5, by - bry + 2)]), ramp("#c8a8ff"))


def antlers(P, hx_, hy_, hrx, hry, q, pid):
    for dx in (-2, 1):
        x = hx_ + dx
        P.glow(P.line([(x, hy_ - hry + 1), (x - 1, hy_ - hry - 5), (x - 3, hy_ - hry - 7)], 1), "#9a6a4a")
        P.glow(P.line([(x - 1, hy_ - hry - 3), (x + 1, hy_ - hry - 6)], 1), "#9a6a4a")
        P.glow(P.rect(int(x - 4), int(hy_ - hry - 8), int(x - 2), int(hy_ - hry - 7)), "#7aff9a")
        P.glow(P.rect(int(x + 1), int(hy_ - hry - 7), int(x + 2), int(hy_ - hry - 6)), "#7aff9a")


def horns(P, hx_, hy_, hrx, hry, q, pid):
    P.add(P.poly([(hx_ - 3, hy_ - hry + 1.5), (hx_ - 5, hy_ - hry - 3), (hx_ - 1, hy_ - hry + 0.5)]), ramp("#ffe0a0"))
    P.add(P.poly([(hx_ + 0, hy_ - hry + 1), (hx_ - 1, hy_ - hry - 4), (hx_ + 2, hy_ - hry + 0.5)]), ramp("#ffe0a0"))


def star_mane(P, hx_, hy_, hrx, hry, q, pid):
    for k in range(4):
        P.add(P.circ(hx_ - hrx + 1 - k * 0.6, hy_ - 2 + k * 2.2, 1.9), ramp("#ffd166"), sep=False)
    P.dot(hx_ - 1, hy_ - hry - 1, "#fff8c0")


def cheeks(col):
    def fx(P, hx_, hy_, hrx, hry, q, pid):
        P.add(P.ell(hx_ + hrx * 0.3, hy_ + hry * 0.45, hrx * 0.75, hry * 0.45) & P.ell(hx_, hy_, hrx, hry), ramp(col), rim=False, sep=False, base=2)
    return fx


def badger_face(P, hx_, hy_, hrx, hry, q, pid):
    """Dachs: weißes Gesicht, zwei breite schwarze Streifen über die Augen nach hinten."""
    head = P.ell(hx_, hy_, hrx, hry)
    P.add(head, ramp("#f4f0e8"), sep=False, rim=False, base=2, grad=0.2)
    for dy in (-1.2,):
        P.add(P.taper([(hx_ + hrx - 1, hy_ + dy + 0.6), (hx_, hy_ + dy - 0.3), (hx_ - hrx, hy_ + dy - 1.8)], 2.2, 3.2) & head, ramp("#2e2a3a"), sep=False, rim=False, base=2)
    P.add(P.ell(hx_ - 0.5, hy_ - hry + 0.8, hrx * 0.45, 1.1) & head, ramp("#f8f6f0"), sep=False, rim=False, base=3)


def both(*fns):
    def fx(*a):
        for f in fns:
            f(*a)
    return fx


def mole_paws(P, bx, by, brx, bry, q, pid):
    pass


# ------------------------------------------------------------------ Runde 29: erkennbarere Tiere
# Wunsch der Person: viele Tiere sahen nicht nach Tieren aus (Schildkröte, Fisch/Wal ...). Eigene Baupläne
# mit typischer Silhouette: Panzer mit Platten, Wal mit Fluke, Echse mit gespreizten Beinen, Libelle mit
# Facettenaugen und vier Flügeln. Weiter rund und süß (große Augen, Bäckchen).
def hexm(P, cx, cy, r, sq=0.8):
    return P.poly([(cx + r * math.cos(a), cy + r * sq * math.sin(a)) for a in [k * math.pi / 3 for k in range(6)]])


def turtle2(P, sp, q):
    B, D, A = sp["col"]
    skin = sp["skin"]
    lie = q["lie"]
    bob = q["bob"] + (1 if q["crouch"] else 0)
    bx = 17
    by = G - 4 + bob + (1 if lie else 0)          # Unterkante des Panzers
    lo = legs_off(q["step"])
    rs, rk, rd = ramp(skin), ramp(shift(skin, -0.22)), ramp(D)
    # Schwänzchen und Beine hinten (fern)
    P.add(P.poly([(bx - 9, by - 1), (bx - 14, by + 1), (bx - 9, by + 1.5)]), rs)
    if not lie:
        P.add(P.ell(bx - 4 + lo[3], G - 2.2, 2.2, 2.8), rk, base=1)
        P.add(P.ell(bx + 9 + lo[1], G - 2.2, 2.2, 2.8), rk, base=1)
    # Hals + Kopf (eingezogen im Schlaf)
    if lie:
        hx_, hy_ = bx + 12.5 + q["head"][0], by - 2 + q["head"][1]
        P.add(P.ell(hx_, hy_, 3.2, 2.6), rs)
    else:
        hx_, hy_ = bx + 14.5 + q["head"][0] * 0.6, by - 6 + q["head"][1] - q["tail"]
        P.add(P.taper([(bx + 7, by - 2), (bx + 11, by - 3), (hx_ - 1.5, hy_ + 0.5)], 4.2, 3.6), rs, grad=0.25)
        P.add(P.ell(hx_, hy_, 4.3, 3.4), rs, grad=0.25)
        P.mark(P.ell(hx_ - 3.5, hy_ + 3.5, 2.5, 1.2), -1)
    # Panzer: hohe Kuppel mit Platten
    dome = P.ell(bx, by, 11, 9.5) & P.rect(0, 0, W, by + 0.5)
    pid = P.add(dome, ramp(B), grad=0.3)
    for cx, cy, r in ((bx - 5.5, by - 6, 3.4), (bx + 0.5, by - 7.2, 3.6), (bx + 6, by - 5.5, 3.2),
                      (bx - 8.5, by - 1.8, 2.8), (bx - 2.5, by - 2.2, 3.0), (bx + 3.5, by - 2.2, 3.0), (bx + 8.6, by - 1.6, 2.6)):
        P.mark(hexm(P, cx, cy, r) & dome, 1, pid)
        P.mark((hexm(P, cx, cy, r + 0.9) & ~hexm(P, cx, cy, r)) & dome, -1, pid)
    # Randplatten (heller Saum mit Kerben)
    rim = P.ell(bx, by - 0.2, 11.8, 3.2) & ~P.ell(bx, by - 2.2, 10.4, 2.6) & P.rect(0, by - 2.8, W, by + 2.5)
    rid = P.add(rim, ramp(A), base=2, grad=0.2)
    for k in range(-5, 6):
        P.mark(P.rect(bx + k * 2.1, by - 3, bx + k * 2.1 + 0.9, by + 3) & rim, -1, rid)
    # Beine vorne (nah) mit Krallen
    if not lie:
        for x in (bx - 6 + lo[2], bx + 7 + lo[0]):
            P.add(P.ell(x, G - 2.2, 2.5, 3.0), rs, grad=0.2)
            for t in (-1.4, 0, 1.4):
                P.dot(x + t, G - 0.5, shift(skin, 0.45))
    if sp.get("shroom"):
        P.add(P.rect(bx + 1, by - 13, bx + 2.5, by - 8.5), ramp("#f0e8d8"), sep=False)
        P.add(P.ell(bx + 1.7, by - 13, 3.5, 2.2) & P.rect(0, 0, W, by - 12.5), ramp(sp.get("cap", "#e0a0ff")))
        P.dot(bx, by - 14, "#ffffff"); P.dot(bx + 3, by - 14, "#ffffff")
        for mx, my in ((bx - 6, by - 8), (bx - 3, by - 9), (bx + 5, by - 8)):
            P.dot(mx, my, "#a8e07a"); P.dot(mx + 1, my, "#7ac05a")
    eyes(P, [(hx_ + 0.3, hy_ - 1.8)], q["eyes"], big=True)
    blush(P, hx_ - 0.5, hy_ + 1, 2)
    P.glow(P.rect(int(hx_ + 2), int(hy_ + 1.5), int(hx_ + 4), int(hy_ + 2.5)), shift(skin, -0.6))


def whale2(P, sp, q):
    B, D, A = sp["col"]
    by = 21 + q["bob"] + (2 if q["lie"] else 0) + (0.5 if q["breath"] else 0)
    bx = 21
    fl = 2 if q["step"] in (1, 3) or q["tail"] else 0
    # Schwanzflosse (Fluke) hinten oben, zwei Lappen
    tx, ty = bx - 15, by - 5 - fl
    P.add(P.poly([(tx + 1.5, ty + 1.5), (tx - 5, ty - 3), (tx - 3.5, ty + 1), (tx - 1, ty + 2.5)]), ramp(D))
    P.add(P.poly([(tx + 1.5, ty + 1.5), (tx + 1, ty - 5.5), (tx + 3.5, ty - 2), (tx + 3, ty + 2)]), ramp(shift(D, 0.12)))
    # Körper: dicker runder Kopf, Rücken läuft zum Schwanz schmal zu
    body = P.taper([(bx + 4, by), (bx - 5, by + 0.5), (bx - 11, by - 1), (tx + 1.5, ty + 1.5)], 13.5, 3.5, steps=60)
    body |= P.ell(bx + 3, by, 10, 7)
    pid = P.add(body, ramp(B), grad=0.3)
    # heller Bauch mit Furchen (Kehlfalten)
    belly = P.ell(bx + 3, by + 4.5, 9.5, 3.2) & body
    bid = P.add(belly, ramp(A), rim=False, sep=False, base=2)
    for k in range(3):
        P.mark(P.rect(0, by + 3.5 + k * 1.6, W, by + 4.1 + k * 1.6) & P.rect(bx - 5, 0, bx + 12, H) & belly, -1, bid)
    # Maul-Linie
    P.glow(P.line([(bx + 12, by + 1.5), (bx + 9, by + 2.5), (bx + 5, by + 2.5)], 1), shift(D, -0.3))
    # Brustflosse
    P.add(P.taper([(bx + 1, by + 3), (bx - 2, by + 6 + fl * 0.5), (bx - 5, by + 8 + fl)], 3.6, 1.8), ramp(D))
    # Pünktchen auf dem Rücken (Sterne)
    for dx, dy in ((-4, -4), (-1, -5.5), (2, -5.5)):
        P.dot(bx + dx, by + dy, shift(B, 0.5))
    eyes(P, [(bx + 7, by - 1.5)], q["eyes"], big=True)
    blush(P, bx + 7, by + 1.5, 2)
    if not q["lie"]:
        up = 1 if q["step"] in (1, 3) else 0
        for dx, dy in ((0, -9), (-1, -11), (1, -11), (-2, -12), (2, -12)):
            P.glow(P.rect(bx + 6 + dx, by + dy - up, bx + 7 + dx, by + dy + 1 - up), "#c8f0ff", 210)


def lizard(P, sp, q):
    B, D, A = sp["col"]
    lie = q["lie"]
    bob = q["bob"] + (1 if q["crouch"] else 0)
    bx = 17
    bry = 3.6
    by = G - bry - (2.2 if not lie else 0.2) + bob + (0.3 if q["breath"] else 0)
    lo = legs_off(q["step"])
    rb, rd = ramp(B), ramp(shift(B, -0.25))
    # Schwanz (beim Axolotl mit Flossensaum)
    tw = -q["tail"] * 2 - (1 if q["step"] in (1, 3) else 0)
    tpath = [(bx - 5, by + 0.5), (bx - 11, by + 2), (bx - 16, by + 0.5 + tw), (bx - 18, by - 2 + tw)]
    if sp.get("fin"):
        P.add(P.taper(tpath, 7.5, 2.2, steps=60), ramp(sp["fin"]), base=3, grad=0.15)
    P.add(P.taper(tpath, 5, 1.0, steps=60), rb, grad=0.25)

    def leg(x, near):
        r = rb if near else rd
        knee = (x + 1.5, by - 0.5 + (0 if near else 0.5))
        foot = (x + 2.2, G - 1.2)
        P.add(P.taper([(x, by + 1), knee, foot], 2.6, 2.0), r, base=None if near else 1)
        for t in (-1.2, 0.3, 1.8):
            if sp.get("pads"):
                P.add(P.circ(foot[0] + t, G - 1, 0.9), ramp(sp["pads"]), sep=False, base=3)
            else:
                P.dot(foot[0] + t, G - 1, shift(B, 0.35))
    if not lie:
        leg(bx - 4 + lo[3], False)
        leg(bx + 4 + lo[1], False)
    pid = P.add(P.ell(bx, by, 8, bry), rb, grad=0.3)
    if sp.get("belly"):
        P.add(P.ell(bx + 1, by + 2, 7, 1.8) & P.ell(bx, by, 8, bry), ramp(sp["belly"]), rim=False, sep=False, base=2)
    if sp.get("body_fx"):
        sp["body_fx"](P, bx, by, 8, bry, q, pid)
    if sp.get("fin"):
        P.add(P.ell(bx - 1, by - bry + 0.3, 6.5, 1.3) & ~P.ell(bx, by, 8, bry), ramp(sp["fin"]), base=3, sep=False)
    if not lie:
        leg(bx - 6 + lo[2], True)
        leg(bx + 3 + lo[0], True)
    # Kopf: breit und rund (Axolotl) bzw. mit spitzer Schnauze (Gecko)
    hx_, hy_ = bx + 9 + q["head"][0], by - 1.5 + q["head"][1] + (1 if lie else 0)
    hrx = 4.8 if sp.get("gills") else 4.4
    if sp.get("gills"):
        # Kiemen-Wedel hinter dem Kopf: drei dünne Stiele mit Fransen und dickem Ende
        gc = sp.get("gillcol", A)
        for k, (ex, ey) in enumerate(((1, -9), (-4.5, -8), (-8.5, -4.5))):
            a = (hx_ - 1.5, hy_ - 2 + k * 0.7)
            c = (hx_ + ex, hy_ + ey)
            P.add(P.taper([a, ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 0.5), c], 1.4, 2.4), ramp(gc), grad=0.2)
            n = max(abs(c[0] - a[0]), abs(c[1] - a[1]))
            for t in (0.45, 0.7):
                x_, y_ = a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t
                P.dot(x_ + (1.2 if k == 0 else 0.6), y_ - (0 if k == 0 else 1.2), shift(gc, 0.35))
    P.add(P.ell(hx_, hy_, hrx, 3.8), rb, grad=0.25)
    if not sp.get("gills"):
        P.add(P.ell(hx_ + 3, hy_ + 0.8, 2.4, 2.4), rb, sep=False)
    eyes(P, [(hx_ + 0.5, hy_ - 2)], q["eyes"], big=True)
    blush(P, hx_ - 0.5, hy_ + 1, 2)
    # Lächeln
    sm = shift(B, -0.55)
    if sp.get("gills"):
        P.glow(P.line([(hx_ + 1.5, hy_ + 1.5), (hx_ + 2.5, hy_ + 2.5), (hx_ + 4, hy_ + 1.5)], 1), sm)
    else:
        P.glow(P.line([(hx_ + 1.5, hy_ + 2), (hx_ + 5, hy_ + 1.5)], 1), sm)


def dragonfly(P, sp, q):
    B, D, A = sp["col"]
    bx = 22
    by = 19 + q["bob"] + (6 if q["lie"] else 0) + (1 if q["crouch"] else 0)
    flap = q["step"] in (1, 3) or q["bob"] < -1
    wc = sp["wing"]
    rw, rw2 = ramp(wc), ramp(shift(wc, -0.18))
    # Flügel: zwei Paare, schmal und lang, fern dunkler
    if q["lie"]:
        wings = [((bx - 1, by - 1), (bx - 8, by - 3), (bx - 15, by - 3)), ((bx, by - 1), (bx - 7, by - 1.5), (bx - 14, by - 0.5))]
    elif flap:
        wings = [((bx - 1, by - 1), (bx - 5, by - 7), (bx - 9, by - 13)), ((bx + 1, by - 1), (bx + 2, by - 7), (bx + 2, by - 13))]
    else:
        wings = [((bx - 1, by - 1), (bx - 7, by - 6), (bx - 13, by - 9)), ((bx + 1, by - 1), (bx - 1, by - 7), (bx - 3, by - 13))]
    for (a, b, c) in wings:
        P.add(P.taper([(a[0] - 1.5, a[1]), (b[0] - 1.5, b[1] + 0.5), (c[0] - 1.5, c[1] + 1)], 3.0, 2.4), rw2, base=3, grad=0.2)
    # Hinterleib: lang, schmal, mit Ringen
    ab = P.taper([(bx - 2, by), (bx - 9, by + 0.5), (bx - 18, by + (1 if q["step"] in (1, 3) else 0))], 3.0, 1.8, steps=50)
    aid = P.add(ab, ramp(B), grad=0.25)
    for k in range(5):
        P.mark(P.rect(bx - 5 - k * 2.6, 0, bx - 4.2 - k * 2.6, H) & ab, -1, aid)
    P.add(P.ell(bx - 18, by + (1 if q["step"] in (1, 3) else 0), 1.2, 1.2), ramp(D), sep=False)
    # Brust und Beinchen
    if not q["lie"]:
        for dx in (-1, 1, 3):
            P.glow(P.line([(bx + dx * 0.6, by + 2), (bx + dx, by + 5)], 1), shift(D, -0.3))
    P.add(P.ell(bx + 0.5, by, 3.4, 3.0 + (0.3 if q["breath"] else 0)), ramp(D), grad=0.3)
    # nahe Flügel vorn, mit Ader
    for (a, b, c) in wings:
        m = P.taper([a, b, c], 3.0, 2.4)
        wid = P.add(m, rw, base=3, grad=0.2)
        P.mark(P.taper([a, b, c], 1.0, 0.8) & m, -1, wid)
        P.dot(c[0], c[1] + 0.5, shift(A, -0.1))
    # Kopf mit großen Facettenaugen
    hx_, hy_ = bx + 5 + q["head"][0], by - 0.5 + q["head"][1]
    P.add(P.circ(hx_, hy_ + 0.5, 3.0), ramp(B))
    P.add(P.ell(hx_ + 0.5, hy_ - 1.2, 3.2, 2.8), ramp(A), sep=False, grad=0.35)
    P.glow(P.rect(int(hx_ - 1), int(hy_ - 3), int(hx_), int(hy_ - 2)), "#ffffff", 200)
    eyes(P, [(hx_ + 0.5, hy_ - 2)], q["eyes"], big=False)
    blush(P, hx_ + 0.5, hy_ + 1.5, 2)


def pig_snout(P, hx_, hy_, hrx, hry, q, pid):
    sx, sy = hx_ + hrx - 0.2, hy_ + 1
    P.add(P.ell(sx, sy, 1.9, 2.5), ramp("#ffb0a0"), sep=True, grad=0.2)
    P.dot(sx + 0.6, sy - 1.2, "#8a2a2a"); P.dot(sx + 0.6, sy + 0.6, "#8a2a2a")


def whiskers(col):
    def fx(P, hx_, hy_, hrx, hry, q, pid):
        x = hx_ + hrx + 1
        for dy in (-0.5, 1.5):
            P.glow(P.line([(x, hy_ + dy + 1), (x + 3, hy_ + dy)], 1), col, 180)
    return fx


def mole_hands(P, bx, by, brx, bry, q, pid):
    x = bx + brx - 1
    P.add(P.ell(x + 1, by + bry - 2, 2.8, 2.2), ramp("#ffb0c0"), sep=True)
    for t in (-1.5, 0, 1.5):
        P.dot(x + 3.5, by + bry - 2 + t, "#fff0f4")


def curly_tail(P, bx, by, brx, bry, q, pid):
    cx, cy = bx - brx - 0.5, by - bry * 0.5 - q["tail"]
    P.add(P.ell(cx, cy, 2.2, 2.2, hole=0.25) & ~P.rect(cx, cy, cx + 3, cy + 3), ramp("#ff9a80"), sep=False)


# ------------------------------------------------------------------ Tiere
SPECIES = {
    "hase": (quad, dict(col=("#d8c8b0", "#8a7a68", "#ff9ad0"), belly="#f4ece0", ear="long", earsize=1.0, earin="#ff9ab8", tail="puff", tailcol="#ffffff", hr=5.8, hy=-6, brx=7.5, bry=5.5, leg=3.5, snout=0)),
    "igel": (quad, dict(col=("#c89a78", "#4a3a2a", "#ffd8b0"), body_fx=spikes("#6a4a32"), ear="small", tail="none", hr=5, hy=-3, hx=25, brx=8.5, bry=5.5, leg=2.5, snout=2.2, snoutcol="#e8c8a0", nose="#2a1a20")),
    "maus": (quad, dict(col=("#b8b0c8", "#6a6278", "#ffb0c8"), belly="#e8e4f0", ear="round", earsize=1.3, tail="thin", tailcol="#ffb0c8", hr=5, hy=-4, brx=6.5, bry=4.8, leg=2.5, snout=1.6, nose="#ff7aa0")),
    "frosch": (frog, dict(col=("#7ad07a", "#3a8a4a", "#fff27a"), belly="#d8f8a8", body_fx=dots("#3a8a4a", 4))),
    "fuchs": (quad, dict(col=("#ff9a4a", "#b0582a", "#fff0d8"), belly="#fff0d8", ear="point", earin="#fff0d8", earsize=1.1, tail="bushy", tailtip="#fff4e0", hr=5.5, hy=-5, brx=8, bry=4.8, leg=4.5, snout=2.4, snoutcol="#fff0d8", legcol="#5a3020", head_fx=cheeks("#fff0d8"))),
    "kauz": (bird, dict(col=("#9a8ac8", "#5a4a8a", "#ffe36a"), belly="#c8bce8", owl=True, tufts=True, r=8.5, body_fx=dots("#5a4a8a", 4))),
    "otter": (quad, dict(col=("#8a6448", "#4a3424", "#d8c0a0"), belly="#e0cca8", ear="small", tail="long", hr=5, hy=-3, brx=9, bry=4.5, leg=2.5, snout=2, snoutcol="#e0cca8", head_fx=cheeks("#e0cca8"))),
    "kroete": (frog, dict(col=("#7ae8ff", "#3a8ab0", "#ffffff"), belly="#d8f8ff", body_fx=crystal_back, brx=8.5)),
    "panda": (quad, dict(col=("#f8f4ff", "#2a2438", "#9aff9a"), ear="round", earcol="#2a2438", earsize=1.2, tail="stub", hr=6.5, hy=-5, brx=9, bry=6.5, leg=3, legcol="#2a2438", body_fx=panda_body, head_fx=panda_head, noblush=False, smile=True)),
    "axolotl": (frog, dict(col=("#ff9ad0", "#b0508a", "#c89aff"), belly="#ffd0ea", tail=True, gills=True, long=2, bump=False)),
    "drache": (quad, dict(fur=False, col=("#ff7a4a", "#9a2a1a", "#ffd166"), belly="#ffd88a", ear="none", wings=True, tail="dragon", head_fx=horns, hr=6, hy=-5, brx=8.5, bry=5.5, leg=3.5, snout=2.4, legcol="#d8582a", body_fx=dots("#ffd166", 3))),
    "fohlen": (quad, dict(fluff=False, col=("#e8e0ff", "#8a7ac8", "#ffd166"), ear="horse", tail="horse", tailcol="#ffd166", head_fx=star_mane, hr=5, hy=-7, brx=8.5, bry=5, leg=7, legw=1.4, snout=2.6, legcol="#d8d0f8", paws="#8a7ac8")),
    "maulwurf": (quad, dict(col=("#5a5068", "#2e2836", "#ff9ab0"), ear="none", tail="stub", hr=5.5, hy=-3, brx=9, bry=6, leg=2, snout=2, snoutcol="#ff9ab0", nose="#ff6a90", paws="#ffb0c0", head_fx=light_face("#8a8098"))),
    "motte": (bug, dict(col=("#fbf4e6", "#a89070", "#ffe36a"), wing="#ddd0f2", moth=True)),
    "schildkroete": (turtle, dict(col=("#6ab05a", "#3a6a3a", "#e0a0ff"), skin="#a8d890", shroom=True)),
    "luchs": (quad, dict(col=("#b8ccff", "#6a6ab0", "#7ae8ff"), belly="#e8f0ff", ear="tuft", earin="#e8f0ff", tuftcol="#7ae8ff", earsize=1.1, tail="stub", hr=5.8, hy=-5, brx=8.5, bry=5, leg=5, snout=1.4, head_fx=cheeks("#e8f0ff"), body_fx=dots("#6a6ab0", 4))),
    "glutferkel": (quad, dict(col=("#ffa07a", "#a8402a", "#ffe36a"), ear="point", earsize=0.7, tail="thin", tailcol="#ff8a5a", hr=5.8, hy=-3, brx=9, bry=6, leg=2.5, snout=1.6, snoutcol="#ff8a7a", nose="#a8402a", body_fx=dots("#ffe36a", 4, True))),
    "sternkatze": (quad, dict(col=("#3a3a7a", "#1e1a48", "#ffd25a"), ear="point", earin="#7a6ab8", tail="thin", tailcol="#3a3a7a", hr=5.8, hy=-5, brx=8, bry=4.8, leg=4.5, snout=0, nose="#ff9ad0", body_fx=dots("#ffd25a", 5, True), head_fx=lambda P, x, y, rx, ry, q, pid: P.dot(x - 2, y - ry + 1, "#ffd25a"))),
    "leerqualle": (jelly, dict(col=("#c8a8ff", "#6a4ab0", "#f0e8ff"))),
    "phoenix": (bird, dict(col=("#ff6a4a", "#b02a2a", "#ffd27a"), belly="#ffd27a", crest="#ffc04a", r=7.5)),
    "weltenhirsch": (quad, dict(fluff=False, col=("#e8c0d8", "#9a5a8a", "#7aff9a"), belly="#fff0f8", ear="point", earsize=0.8, tail="puff", head_fx=antlers, hr=5, hy=-7, brx=8.5, bry=5, leg=7, legw=1.4, snout=2.2, legcol="#c89ab8", body_fx=dots("#ffffff", 4))),
    "himmelswal": (whale, dict(col=("#9ad8ff", "#3a6aa8", "#ffffff"))),
    "dachs": (quad, dict(col=("#a8a4b8", "#2e2a3a", "#f4f0e8"), ear="small", tail="stub", head_fx=both(light_face("#f4f0e8"), stripe_head), hr=5.5, hy=-3, brx=9, bry=5.5, leg=2.5, snout=2.4, snoutcol="#f4f0e8", legcol="#2e2a3a")),
    "eichhorn": (quad, dict(col=("#e07a40", "#8a3a1a", "#ffe0b0"), belly="#ffe8c8", ear="tuft", earsize=0.9, tuftcol="#8a3a1a", tail="curl", tailcol="#e88a4a", hr=5, hy=-6, brx=6.5, bry=5, leg=3, snout=1.2)),
    "waschbaer": (quad, dict(col=("#a8a6b8", "#3a3448", "#ffd25a"), ear="point", earsize=0.8, earin="#f4f0e8", tail="ring", hr=5.8, hy=-4, brx=8.5, bry=5.5, leg=3, snout=1.8, snoutcol="#f4f0e8", head_fx=mask_head, legcol="#3a3448")),
    "libelle": (bug, dict(col=("#ffb04a", "#a0581a", "#7ae8ff"), wing="#c8f4ff")),
    "gecko": (frog, dict(col=("#5ad0a0", "#1e7a5a", "#ffd25a"), belly="#b8f0d0", tail=True, long=2, bump=False, body_fx=dots("#ffd25a", 4))),
}

# Runde 29: neue Baupläne / Merkmale (Wunsch der Person: Tiere sofort erkennbar)
def moon_mark(P, x, y, rx, ry, q, pid):
    """Runde 41: kleiner Mond auf der Stirn."""
    for dx, dy in ((-1, 0), (0, -1), (1, -1), (-1, 1)):
        P.dot(x + dx - 1, y - ry + 2 + dy, "#ffe9a0")


SPECIES.update({
    # Runde 41: seltene Tiere aus Sternenkäfigen
    "mondhase": (quad, dict(col=("#e0e8ff", "#7a86c0", "#ffe9a0"), belly="#f8f8ff", ear="long", earsize=1.05, earin="#c8b8ff", tail="puff", tailcol="#ffffff", hr=5.8, hy=-6, brx=7.5, bry=5.5, leg=3.5, snout=0, head_fx=moon_mark, body_fx=dots("#ffe9a0", 5, True))),
    "nebelfuchs": (quad, dict(col=("#b8a0e8", "#5a4890", "#f4ecff"), belly="#f4ecff", ear="point", earin="#f4ecff", earsize=1.15, tail="bushy", tailtip="#ffffff", hr=5.5, hy=-5, brx=8, bry=4.8, leg=4.5, snout=2.4, snoutcol="#f4ecff", legcol="#4a3a78", head_fx=cheeks("#f4ecff"), body_fx=dots("#e8dcff", 4))),
    "goldeule": (bird, dict(col=("#ffd27a", "#a8742a", "#fff4c8"), belly="#fff0c0", owl=True, tufts=True, r=8.5, body_fx=dots("#a8742a", 4))),
    "schildkroete": (turtle2, dict(col=("#6a9a4a", "#3a5a32", "#c8b070"), skin="#9ad080", shroom=True)),
    "himmelswal": (whale2, dict(col=("#7ab8f0", "#3a5aa0", "#e8f4ff"))),
    "axolotl": (lizard, dict(col=("#ffa8d8", "#b0508a", "#ff5aa0"), belly="#ffd8ee", gills=True, gillcol="#d8407e", fin="#ffd0ec")),
    "gecko": (lizard, dict(col=("#5ad0a0", "#1e7a5a", "#ffd25a"), belly="#c8f4d8", pads="#b8f8d8", body_fx=dots("#ffd25a", 5))),
    "dachs": (quad, dict(col=("#9a96a8", "#3a3448", "#f4f0e8"), belly="#3a3448", ear="small", earcol="#f4f0e8", earsize=1.2, tail="stub", head_fx=badger_face, hr=5.4, hry=4.6, hy=-2.5, brx=9.5, bry=5.5, leg=2.6, snout=2.6, snoutcol="#f4f0e8", nose="#1a1420", legcol="#2e2a3a", paws="#1e1a28", body_fx=dots("#b8b4c4", 5))),
    "phoenix": (bird, dict(col=("#ff6a4a", "#b02a2a", "#ffd27a"), belly="#ffd27a", crest="#ffc04a", r=7.5, plume=True)),
    "libelle": (dragonfly, dict(col=("#4ac0e8", "#2a5a9a", "#7affc8"), wing="#d8f4ff")),
    "glutferkel": (quad, dict(fluff=False, col=("#ffa890", "#b04a3a", "#ffe36a"), ear="point", earsize=0.75, earin="#ffd0c0", tail="none", hr=5.8, hy=-3, brx=9, bry=6, leg=2.8, snout=0, nose="#ffa890", paws="#7a3a30", head_fx=pig_snout, body_fx=both(dots("#ffe36a", 4, True), curly_tail))),
    "otter": (quad, dict(col=("#8a6448", "#4a3424", "#d8c0a0"), belly="#e8d4b0", ear="small", earsize=1.1, tail="long", hr=5.4, hy=-3.5, brx=9, bry=5, leg=3.2, snout=2.2, snoutcol="#eadcc0", nose="#2a1a18", paws="#4a3424", head_fx=both(cheeks("#e0cca8"), whiskers("#fff4e0")))),
    "maulwurf": (quad, dict(col=("#5a5068", "#2e2836", "#ff9ab0"), ear="none", tail="stub", hr=5.5, hy=-3, brx=9, bry=6, leg=2, snout=2, snoutcol="#ff9ab0", nose="#ff6a90", paws="#ffb0c0", head_fx=both(light_face("#8a8098"), whiskers("#d8d0e0")), body_fx=mole_hands)),
})


def baby_spec(fn, sp):
    """Baby-Bauplan: großer Kopf, kurze Beine, kleiner Körper (nur Vierbeiner, die anderen sind schon rund)."""
    if fn is not quad:
        return sp
    b = dict(sp)
    hr = sp.get("hr", 6)
    b["hr"] = hr * 1.22
    if "hrx" in sp: b["hrx"] = sp["hrx"] * 1.22
    if "hry" in sp: b["hry"] = sp["hry"] * 1.22
    b["leg"] = max(2, sp.get("leg", 4) * 0.7)
    b["brx"] = sp.get("brx", 8) * 0.88
    b["hy"] = sp.get("hy", -6) - 1
    if "hx" in sp: b["hx"] = sp["hx"] - 1
    b["earsize"] = sp.get("earsize", 1.0) * 0.9
    return b


# ------------------------------------------------------------------ Runde 29b: Pixel-Details statt glatter Flächen
# Wunsch der Person: Tiere sollen klar nach Pixel-Art aussehen, mit mehr Details, nicht nur rund.
_YY, _XX = np.mgrid[0:H, 0:W]


def fur_marks(P, body, pid, top):
    """Fell: kurze schräge Striche unten/hinten dunkler, Glanz-Sprenkel oben heller (echtes Pixel-Raster)."""
    inner = body.copy()
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        inner &= np.roll(np.roll(body, dy, 0), dx, 1)
    rows = np.where(body.any(axis=1))[0]
    if not len(rows):
        return
    top, h = rows[0], max(1, rows[-1] - rows[0])
    rel = (_YY - top) / h
    strokes = ((_XX + _YY * 2) % 5 == 0) & ((_XX * 3 + _YY) % 7 < 3) & (rel > 0.45)
    P.mark(inner & strokes, -1, pid)
    speck = ((_XX * 2 + _YY) % 6 == 0) & ((_XX + _YY * 3) % 5 < 2) & (rel < 0.4) & (rel > 0.12)
    P.mark(inner & speck, 1, pid)


def tuft_edge(m):
    """Obere Kante einer Fläche (Bauch, Brust) als Fell-Zacken statt glatter Linie."""
    top = m & ~np.roll(m, 1, 0)
    return m & ~(top & (_XX % 2 == 0))


def selout(img):
    """Pixel-Art-Umriss: oben/links nur dunkle Fassung der Farbe innen, unten/rechts dunkler Umriss."""
    a = np.array(img).astype(np.int32)
    ol = np.array(hx(OUT_LINE))
    is_ol = (a[..., 3] > 0) & (np.abs(a[..., :3] - ol).sum(-1) < 6)
    fill = (a[..., 3] > 0) & ~is_ol
    out = a.copy()
    for dy, dx in ((1, 0), (0, 1), (1, 1)):  # Nachbar unten / rechts ist Fläche = Umriss oben/links
        nb_fill = np.roll(np.roll(fill, -dy, 0), -dx, 1)
        nb_col = np.roll(np.roll(a, -dy, 0), -dx, 1)
        sel = is_ol & nb_fill & (out[..., :3] == ol).all(-1)
        out[sel, :3] = (nb_col[sel, :3] * 0.42 + ol * 0.58).astype(np.int32)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), "RGBA")


def paint(id_, q, baby=False):
    fn, sp = SPECIES[id_]
    seed = zlib.crc32(id_.encode()) & 0xffff
    if baby:
        P = BabyPic(W, H, seed=seed, outline=OUT_LINE)
        fn(P, baby_spec(fn, sp), q)
        return P.render()
    P = ScaledPic(W, H, seed=seed, outline=OUT_LINE)
    fn(P, sp, q)
    return P.render()


def build(id_):
    frames, anims = [], {}
    for baby in (False, True):
        for name in ANIMS:
            poses, order, fps = POSES[name]
            base = len(frames)
            for p in poses:
                frames.append(paint(id_, pose(p), baby))
            anims[f"{id_}_{'baby_' if baby else ''}{name}"] = {"frames": [base + i for i in order], "fps": fps}
    img = Image.new("RGBA", (W * len(frames), H), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        img.paste(f, (i * W, 0))
    return img, anims


def add_tiere_gross(sheets):
    for id_ in SPECIES:
        img, anims = build(id_)
        sheets[f"tier_{id_}"] = (img, W, H, anims)


if __name__ == "__main__":
    import sys
    ids = sys.argv[1:] or list(SPECIES)
    rows = []
    for id_ in ids:
        img, anims = build(id_)
        rows.append(img)
    w = max(r.width for r in rows)
    out = Image.new("RGBA", (w, H * len(rows)), (86, 128, 80, 255))
    for i, r in enumerate(rows):
        out.paste(r, (0, i * H), r)
    out.resize((out.width * 4, out.height * 4), Image.NEAREST).save("/tmp/claude-0/z/tiere_preview.png")
    # nur Ruhebilder, groß
    one = Image.new("RGBA", (W * len(ids), H), (86, 128, 80, 255))
    for i, r in enumerate(rows):
        f = r.crop((0, 0, W, H)); one.paste(f, (i * W, 0), f)
    babies = Image.new("RGBA", (W * 2 * len(ids), H), (86, 128, 80, 255))
    nb = len(rows[0].getbbox() and []) or 18
    for i, r in enumerate(rows):
        f = r.crop((0, 0, W, H)); babies.paste(f, (i * 2 * W, 0), f)
        f = r.crop((18 * W, 0, 19 * W, H)); babies.paste(f, (i * 2 * W + W - 8, 0), f)
    babies.resize((babies.width * 4, babies.height * 4), Image.NEAREST).save("/tmp/claude-0/z/tiere_babys.png")
    one.resize((one.width * 4, one.height * 4), Image.NEAREST).save("/tmp/claude-0/z/tiere_idle.png")
