"""Runde 11: Tiefen-Krümel fuer Mid/Late/Endgame.

Fuenf neue Arbeiter im Koerper-Baukasten aus Runde 2 (Spec/std_anims/build_worker):
Kristall (Resonanz), Glut (Feuer springt ueber), Lanze (Speerwurf), Stern (Sternschnuppe rufen),
Schatten (springt durch die Dunkelheit).

Wird von make_sprites.main() direkt nach Runde 2 aufgerufen (add_workers3), damit die spaeteren
Runden (Fuesse, Seil-Klettern, Gem-Skins) die neuen Arten automatisch mitnehmen.
"""
from make_sprites import rect, rgba
import make_sprites as M
from sprites_round1 import put
from sprites_round2 import Spec, S, N, SQ, STR, std_anims, build_worker

K = "outline"

NEW_COLORS = {
    "kris_hi": "#e2f6ff", "kris": "#9cc8ec", "kris_lo": "#5e7fb8",
    "ember_hi": "#ffc48e", "ember": "#ee8048", "ember_lo": "#a4402c",
    "lance_hi": "#c8d2e0", "lance": "#8c9ab4", "lance_lo": "#56607e",
    "astral_hi": "#d4ccff", "astral": "#8f82ec", "astral_lo": "#5444ae",
    "shade_hi": "#7a6a9c", "shade": "#463a66", "shade_lo": "#281e40",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({
    "kris": ("kris_hi", "kris", "kris_lo"),
    "ember": ("ember_hi", "ember", "ember_lo"),
    "lance": ("lance_hi", "lance", "lance_lo"),
    "astral": ("astral_hi", "astral", "astral_lo"),
    "shade": ("shade_hi", "shade", "shade_lo"),
})


# ---------------------------------------------------------------- Zubehoer je Art
def kristall_extra(img, g, st, layer):
    """Drei Kristall-Zacken auf dem Kopf; beim Klingen leuchten sie und Funken fliegen."""
    if layer != "front":
        return
    t, cx = g["top"], round(g["cx"])
    glow = st.get("glow", 0)
    hi, mid = ("white", "teal_hi") if glow else ("teal_hi", "teal")
    # mittlere Zacke (hoch), zwei kleine daneben
    for (x, h, c) in [(cx - 3, 2, "violet"), (cx, 4, mid), (cx + 3, 2, "violet")]:
        for y in range(1, h + 1):
            put(img, [(x, t - y)], c)
        put(img, [(x - 1, t - 1), (x + 1, t - 1)], K)
        put(img, [(x, t - h - 1)], K)
    put(img, [(cx, t - 3)], hi)
    put(img, [(cx - 3, t - 2), (cx + 3, t - 2)], "violet_hi")
    if glow:
        ph = st.get("ph", 0)
        for (x, y) in [(g["x0"] - 2, t + 1 + ph), (g["x0"] + g["bw"] + 1, t + 2 - ph), (cx - 5, t - 3 + ph), (cx + 5, t - 4)]:
            put(img, [(x, y)], "teal_hi" if (x + ph) % 2 else "white")


def glut_extra(img, g, st, layer):
    """Flamme auf dem Kopf (flackert ueber st['fl']), gluehende Risse im Teig."""
    t, cx, b = g["top"], round(g["cx"]), g["bottom"]
    if layer == "front":
        put(img, [(cx - 2, b - 2), (cx - 1, b - 3)], "torch")
        put(img, [(cx + 2, t + 2)], "torch")
        fl = st.get("fl", 0)
        big = st.get("big", 0)
        shapes = [
            [(0, 1), (-1, 1), (1, 1), (0, 2), (-1, 2), (0, 3), (1, 3) if fl else (-1, 3), (0, 4)],
            [(0, 1), (-1, 1), (1, 1), (0, 2), (1, 2), (0, 3), (1, 4)],
            [(0, 1), (-1, 1), (1, 1), (0, 2), (-1, 2), (-1, 3), (-1, 4)],
        ]
        pts = shapes[fl % 3]
        if big:
            pts = pts + [(-2, 1), (2, 1), (-1, 3), (1, 3), (0, 5), (1, 5), (0, 6)]
        for (dx, dy) in pts:
            put(img, [(cx + dx, t - dy)], "torch_lo" if dy <= 1 else "torch" if dy <= 3 else "torch_hi")
        put(img, [(cx, t - 2)], "torch_hi")
        if big:
            for (x, y) in [(cx - 4, t - 4), (cx + 4, t - 6), (cx + 5, t - 2)]:
                put(img, [(x, y)], "torch_hi")


def lanze_extra(img, g, st, layer):
    """Helm mit Federbusch, langer Speer (hinten aufrecht, beim Wurf waagerecht nach vorn)."""
    t, cx, x0, bw, b = g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"]
    sp = st.get("spear", "up")
    if layer == "back" and sp == "up":
        x = x0 + bw
        for y in range(max(0, t - 5), b + 1):
            put(img, [(x, y)], "wood")
        put(img, [(x, t - 6), (x, t - 7)], "metal_hi")
        put(img, [(x - 1, t - 5), (x + 1, t - 5)], "metal")
        put(img, [(x, max(0, t - 8))], K)
    if layer != "front":
        return
    # Helm
    rect(img, x0 + 1, t - 1, x0 + bw - 2, t, rgba("metal"))
    rect(img, x0 + 2, t - 1, x0 + bw - 3, t - 1, rgba("metal_hi"))
    put(img, [(x0, t), (x0 + bw - 1, t)], K)
    # Federbusch (wippt mit st['ph'])
    ph = st.get("ph", 0)
    put(img, [(cx - 1, t - 2), (cx - 2, t - 3 + ph), (cx - 3, t - 3)], "deny")
    put(img, [(cx, t - 2), (cx - 1, t - 3)], "deny_hi")
    if sp == "aim":      # Speer waagerecht ueber dem Kopf, zurueckgezogen
        y = t + 1
        for x in range(0, img.width - 3):
            put(img, [(x, y)], "wood")
        put(img, [(img.width - 3, y), (img.width - 2, y)], "metal_hi")
        put(img, [(img.width - 1, y)], K)
    elif sp == "throw":  # Speer fliegt gerade los: nur noch die Spitze vorne
        y = t + 3
        for x in range(img.width - 6, img.width - 2):
            put(img, [(x, y)], "wood")
        put(img, [(img.width - 2, y), (img.width - 1, y)], "metal_hi")
        for (x, yy) in [(x0 - 2, y - 1), (x0 - 3, y + 1)]:
            put(img, [(x, yy)], "pale_hi")


def stern_extra(img, g, st, layer):
    """Fuehler mit Stern an der Spitze und ein kleiner Umhang; beim Rufen strahlt der Stern."""
    t, cx, x0, bw, b = g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"]
    if layer == "back":
        # Umhang hinten (Nachthimmel mit Punkten)
        for y in range(t + 3, b + 1):
            put(img, [(x0 - 1, y), (x0 + bw, y)], "violet_dk")
        put(img, [(x0 - 1, t + 5)], "gold_hi")
        return
    call = st.get("call", 0)
    sx = cx + (1 if call else 2)
    top = max(1, t - (5 if call else 4))
    for y in range(top + 1, t):
        put(img, [(sx - (1 if y > t - 2 else 0), y)], "astral_lo")
    c, hi = ("white", "white") if call else ("gold", "gold_hi")
    put(img, [(sx, top), (sx - 1, top), (sx + 1, top), (sx, top - 1), (sx, top + 1)], c)
    put(img, [(sx, top)], hi if call else "gold_hi")
    if call:
        ph = st.get("ph", 0)
        for (dx, dy) in [(-3, 0), (3, 0), (0, -3), (-2, -2 + ph), (2, -2), (-2, 2), (2, 2 - ph)]:
            put(img, [(sx + dx, top + dy)], "gold_hi" if (dx + dy + ph) % 2 else "spark")
    # Sternchen auf dem Bauch
    put(img, [(cx, b - 3), (cx - 1, b - 3), (cx + 1, b - 3), (cx, b - 4), (cx, b - 2)], "gold_lo")
    put(img, [(cx, b - 3)], "gold_hi")


def schatten_extra(img, g, st, layer):
    """Rauchiger Schweif unten, leuchtende violette Augen ueber dem normalen Gesicht."""
    t, cx, x0, bw, b, bh = g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"], g["bh"]
    ph = st.get("ph", 0)
    if layer == "back":
        for i, (dx, dy) in enumerate([(-2, 1), (-3, 2), (-4, 1), (2, 1), (3, 2 - ph), (-1, 2), (1, 2)]):
            put(img, [(cx + dx - ph, b + dy - 1)], "shade" if i % 2 else "shade_lo")
        return
    ey = int(t + bh * .38)
    gap = max(1, round(bw * .2))
    look = st.get("look", 0)
    if not (st.get("blink") or st.get("sleep")):
        for ex in [round(cx - gap) + look, round(cx + gap) + look]:
            put(img, [(ex, ey), (ex, ey + 1)], "violet_hi")
            put(img, [(ex - 1, ey)], "violet")
    if st.get("wisp"):
        for (x, y) in [(x0 - 2, t + 2 + ph), (x0 + bw + 1, t + 1), (cx - 1, t - 2 - ph), (cx + 3, t - 1)]:
            put(img, [(x, y)], "violet" if (x + y) % 2 else "shade_hi")


SPEC_KRISTALL = Spec(16, 16, 10, 10, 14, kristall_extra)
SPEC_GLUT = Spec(16, 16, 10, 10, 14, glut_extra)
SPEC_LANZE = Spec(20, 16, 10, 11, 14, lanze_extra)
SPEC_STERN = Spec(16, 16, 9, 10, 14, stern_extra)
SPEC_SCHATTEN = Spec(16, 16, 10, 10, 13, schatten_extra)


# ---------------------------------------------------------------- Animationen
def kristall_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1, glow=1), S(SQ), N]
    cast = [S(STR, dy=-1, arms="up", glow=1), S(STR, dy=-2, arms="up", glow=1, ph=1, mouth=1),
            S(STR, dy=-2, arms="up", glow=1, mouth=1), S(STR, dy=-1, arms="up", glow=1, ph=1), S(SQ, glow=1)]
    return std_anims(mine, None, {"cast": (cast, 10),
                                  "idle_2": ([N, N, S(glow=1), S(glow=1, ph=1), N, N, S(blink=1), N], 4)})


def glut_anims():
    def F(*ds, **kw):
        return S(*ds, **kw)
    a = std_anims([S(STR, dy=-1, fl=1), S(SQ, mouth=1, fl=2, big=1), S(SQ, mouth=1, fl=0, big=1), S(SQ, fl=1), S(fl=2)])
    # Flamme flackert in allen Ruhe-Animationen
    a["idle"] = ([F(fl=0), F(fl=1), F(fl=2), F(fl=1), F(blink=1, fl=0), F(fl=2), F(fl=1), F(look=-1, fl=0),
                  F(look=-1, fl=2), F(fl=1), F(look=1, fl=0), F(look=1, fl=2)], 7)
    a["cast"] = ([F(STR, dy=-1, arms="up", fl=0, big=1), F(STR, dy=-2, arms="up", fl=1, big=1, mouth=1),
                  F(STR, dy=-2, arms="up", fl=2, big=1, mouth=1), F(SQ, fl=1, big=1)], 10)
    return a


def lanze_anims():
    mine = [S(STR, dy=-1, spear="up"), S(SQ, mouth=1, arms="front"), S(SQ, mouth=1, arms="front"), S(spear="up"), N]
    cast = [S(STR, dy=-1, spear="aim", arms="up", ph=1), S(STR, dy=-1, spear="aim", arms="up"),
            S(SQ, dx=1, spear="throw", mouth=1, arms="front"), S(SQ, dx=1, spear="throw", mouth=1), S(SQ, spear="none")]
    a = std_anims(mine, None, {"cast": (cast, 10)})
    a["idle"] = ([N, N, S(ph=1), N, S(blink=1), N, S(look=-1), S(look=-1, ph=1), N, S(look=1), S(look=1), N], 5)
    return a


def stern_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(STR, dy=-1, arms="up", call=1), S(STR, dy=-2, arms="up", call=1, ph=1, mouth=1),
            S(STR, dy=-2, arms="up", call=1, mouth=1), S(STR, dy=-1, arms="up", call=1, ph=1), S(SQ)]
    return std_anims(mine, None, {"cast": (cast, 8),
                                  "idle_2": ([N, N, S(look=-1), S(look=-1, dy=-1), S(look=-1), N, S(blink=1), N], 3)})


def schatten_anims():
    walk = [S(dy=-1, wisp=1), S(dy=-2, look=1, ph=1), S(dy=-1, wisp=1, ph=1), S(dy=-2, look=1)]
    mine = [S(STR, dy=-1), S(SQ, mouth=1, wisp=1), S(SQ, mouth=1, ph=1), S(SQ), N]
    cast = [S(SQ, wisp=1), S(SQ, sx=.3, sy=-.4, wisp=1, ph=1), S(STR, dy=-3, wisp=1), S(STR, dy=-2, wisp=1, ph=1), S(SQ)]
    a = std_anims(mine, walk, {"cast": (cast, 12)})
    a["idle"] = ([N, S(ph=1), N, S(ph=1), S(blink=1), N, S(look=-1, ph=1), S(look=-1), N, S(look=1, ph=1), S(look=1), N], 4)
    return a


NEW_WORKERS3 = {
    # name: (spec, teig, anims, rarity, faehigkeit)
    "kristall": (SPEC_KRISTALL, "kris", kristall_anims, "rare", "Resonanz: ein Klang trifft gleiche Bloecke in der Naehe."),
    "glut": (SPEC_GLUT, "ember", glut_anims, "rare", "Setzt Bloecke in Glut, das Feuer springt beim Zerbrechen weiter."),
    "lanze": (SPEC_LANZE, "lance", lanze_anims, "epic", "Wirft einen Speer quer durch eine ganze Reihe Bloecke."),
    "stern": (SPEC_STERN, "astral", stern_anims, "epic", "Ruft Sternschnuppen, die in 3x3 Bloecke einschlagen."),
    "schatten": (SPEC_SCHATTEN, "shade", schatten_anims, "legendary", "Springt durch die Dunkelheit zu fernen Bloecken."),
}


def add_workers3(sheets):
    for w, (spec, body, anim_fn, rarity, ability) in NEW_WORKERS3.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, "pearl" if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
    M.WORKERS.update({w: (body, "none", r, a) for w, (spec, body, _, r, a) in NEW_WORKERS3.items()})
