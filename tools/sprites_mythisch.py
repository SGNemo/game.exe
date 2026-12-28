"""Runde 33: Mythische Kruemel (neue Seltenheit ueber Legendaer, Wunsch der Person).

Drei Spezial-Kruemel, die deutlich herausstechen, aber im selben Stil bleiben (klare Pixel,
dunkler Umriss, gleiche Koerpergroesse wie die anderen Arten):
  mond     - Mond-Kruemel: blasser Mondteig, Mondsichel auf dem Kopf, schwebt beim Laufen (mwalk)
  phoenix  - Phoenix-Kruemel: Glutteig, Flammenkamm, Flammenfluegel, die beim Laufen schlagen (mwalk)
  uhrwerk  - Uhrwerk-Kruemel: Messingteig mit Zahnrad am Bauch, Aufziehschluessel, der sich beim Laufen dreht (mwalk)

Glanz-Fassung: eigene hellere Teig-Leiter (kein Perlweiss), dazu die ueblichen Glitzer-Pixel.
Gleicher Koerper-Baukasten wie Runde 2/11/15 (Spec/std_anims/build_worker). Laeuft in make_sprites.main()
direkt nach sprites_flausch.add_workers5, damit Fuesse, Fluegel, Skins, Ruhe-Animationen und Gesichter
die Arten automatisch mitnehmen. Die Arten stehen nicht in sprites_kruemel_ikon.COLORS (eigene Farben hier).
"""
import make_sprites as M
from sprites_round1 import put
from sprites_round2 import Spec, S, N, SQ, STR, std_anims, build_worker

K = "outline"

NEW_COLORS = {
    # Mond
    "my_moon_hi": "#e4e9ff", "my_moon": "#a9b5ea", "my_moon_lo": "#6872b6",
    "my_moon_s_hi": "#f4f6ff", "my_moon_s": "#c8d0f6", "my_moon_s_lo": "#8a94d0",
    "my_luna_hi": "#fff6c8", "my_luna": "#f2d77a", "my_luna_lo": "#b8963e",
    # Phoenix
    "my_phx_hi": "#ffc27a", "my_phx": "#f06a32", "my_phx_lo": "#a43a20",
    "my_phx_s_hi": "#ffdca0", "my_phx_s": "#ff8e50", "my_phx_s_lo": "#c4502c",
    "my_flame_hi": "#fff0a0", "my_flame": "#ffc040", "my_flame_lo": "#ff7a2a", "my_flame_dk": "#c43a26",
    # Uhrwerk
    "my_brass_hi": "#ffe3a2", "my_brass": "#d2a24a", "my_brass_lo": "#8c6226",
    "my_brass_s_hi": "#fff0c8", "my_brass_s": "#e8c070", "my_brass_s_lo": "#a87c38",
    "my_steel_hi": "#e2e8f0", "my_steel": "#9aa6b8", "my_steel_lo": "#5e6878",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({
    "my_moon": ("my_moon_hi", "my_moon", "my_moon_lo"), "my_moon_s": ("my_moon_s_hi", "my_moon_s", "my_moon_s_lo"),
    "my_phx": ("my_phx_hi", "my_phx", "my_phx_lo"), "my_phx_s": ("my_phx_s_hi", "my_phx_s", "my_phx_s_lo"),
    "my_brass": ("my_brass_hi", "my_brass", "my_brass_lo"), "my_brass_s": ("my_brass_s_hi", "my_brass_s", "my_brass_s_lo"),
})


def _geo(g):
    return g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"], g["bh"]


# ---------------------------------------------------------------- Mond
def mond_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer == "back":
        # schwebend: kleine Sternchen-Spur unter dem Koerper
        if st.get("float"):
            ph = st.get("ph", 0)
            for (x, y, c) in [(cx - 2 + ph, b + 2, "my_moon_hi"), (cx + 2 - ph, b + 3, "my_luna_hi")]:
                put(img, [(x, y)], c)
        return
    # Mondsichel auf dem Kopf (nach rechts offen), mit Umriss
    sx, sy = cx - 2, t - 5 - st.get("lift", 0)
    put(img, [(sx + 1, sy), (sx + 2, sy), (sx, sy + 1), (sx + 3, sy + 1), (sx - 1, sy + 2), (sx + 2, sy + 2),
              (sx - 1, sy + 3), (sx + 2, sy + 3), (sx, sy + 4), (sx + 3, sy + 4), (sx + 1, sy + 5), (sx + 2, sy + 5)], K)
    put(img, [(sx + 1, sy + 1), (sx + 2, sy + 1)], "my_luna_hi")
    put(img, [(sx, sy + 2), (sx + 1, sy + 2), (sx, sy + 3), (sx + 1, sy + 3)], "my_luna")
    put(img, [(sx + 1, sy + 4), (sx + 2, sy + 4)], "my_luna_lo")
    # zwei kleine Sterne im Teig (Muster), heller Glanz-Pixel
    put(img, [(x0 + 2, b - 2), (x0 + bw - 3, b - 4)], "my_luna_hi")  # Runde 42: Stern nicht mehr aufs Auge
    put(img, [(x0 + bw - 4, b - 1)], "my_moon_hi")
    if st.get("glow"):
        for (x, y) in [(sx - 3, sy + 1), (sx + 5, sy), (sx + 6, sy + 4), (sx - 3, sy + 5)]:
            put(img, [(x, y)], "my_luna_hi" if (x + y) % 2 else "my_moon_hi")


SPEC_MOND = Spec(20, 18, 10, 10, 15, mond_extra)


def mond_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ, arms="up"), S(STR, dy=-1, arms="up", glow=1), S(STR, dy=-2, arms="up", glow=1, lift=1, mouth=1),
            S(STR, dy=-1, glow=1), S(SQ)]
    # eigene Lauf-Animation: schwebt ohne Schritte, wiegt sich sanft auf und ab
    mwalk = [S(dy=-2, float=1), S(dy=-3, float=1, ph=1), S(dy=-3, float=1, look=1), S(dy=-2, float=1, ph=1, look=1)]
    return std_anims(mine, None, {"cast": (cast, 10), "mwalk": (mwalk, 6)})


# ---------------------------------------------------------------- Phoenix
def _wing(img, x, y, side, up):
    """Flammenfluegel neben dem Koerper (side -1 links, 1 rechts), up = Fluegel oben."""
    pts = [(0, 0), (1, 0), (1, -1), (2, -1), (2, -2), (3, -2)] if up else [(0, 0), (1, 0), (1, 1), (2, 1), (2, 2), (3, 1)]
    fill = [(0, 0), (1, 0), (1, -1), (2, -1)] if up else [(0, 0), (1, 0), (1, 1), (2, 1)]
    tip = [(2, -2), (3, -2)] if up else [(2, 2), (3, 1)]
    ring = set()
    for (dx, dy) in pts:
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                ring.add((dx + ox, dy + oy))
    put(img, [(x + side * dx, y + dy) for (dx, dy) in ring - set(pts)], K)
    put(img, [(x + side * dx, y + dy) for (dx, dy) in fill], "my_flame_lo")
    put(img, [(x + side * dx, y + dy) for (dx, dy) in tip], "my_flame")
    put(img, [(x + side * 1, y + (-1 if up else 1))], "my_flame_hi")


def phoenix_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    ph = st.get("ph", 0)
    if layer == "back":
        wy = int(t + bh * .5)
        up = st.get("wing", 0)
        _wing(img, x0 - 1, wy, -1, up)
        _wing(img, x0 + bw, wy, 1, up)
        # Schweiffeder hinten links unten
        put(img, [(x0 - 1, b - 1), (x0 - 2, b), (x0 - 1, b + 1)], K)
        put(img, [(x0, b - 1), (x0 - 1, b)], "my_flame_lo")
        return
    # Flammenkamm: drei Zacken, mittlere am hoechsten, flackern mit ph
    crest = [(cx - 2, t - 1), (cx - 2, t - 2), (cx, t - 1), (cx, t - 2), (cx, t - 3), (cx + 2, t - 1), (cx + 2, t - 2 - ph)]
    for (x, y) in crest:
        for (ox, oy) in ((-1, 0), (1, 0), (0, -1)):
            p = (x + ox, y + oy)
            if p not in crest and 0 <= p[1]:
                put(img, [p], K)
    put(img, crest, "my_flame")
    put(img, [(cx, t - 3), (cx - 2, t - 2)], "my_flame_hi")
    put(img, [(cx + 2, t - 1), (cx - 2, t - 1), (cx, t - 1)], "my_flame_lo")
    # Glutfleck am Bauch
    put(img, [(cx - 1, b - 2), (cx, b - 2)], "my_flame_hi")
    put(img, [(cx - 1, b - 1), (cx, b - 1), (cx + 1, b - 2)], "my_flame")


SPEC_PHOENIX = Spec(20, 18, 10, 10, 15, phoenix_extra)


def phoenix_anims():
    mine = [S(STR, dy=-1, wing=1), S(SQ, mouth=1), S(SQ, mouth=1, ph=1), S(SQ), N]
    cast = [S(SQ, wing=0), S(STR, dy=-1, wing=1, arms="up"), S(STR, dy=-2, wing=1, arms="up", mouth=1, ph=1),
            S(STR, dy=-1, wing=0, ph=1), S(SQ)]
    # eigene Lauf-Animation: Flammenfluegel schlagen bei jedem Schritt
    mwalk = [S(dy=-1, feet=[-2, -1, 2, 3], wing=1), S(dy=-2, look=1, feet=[-3, -2, 4], wing=0, ph=1),
             S(SQ, dy=-1, feet=[-1, 0, 1, 2], wing=1), S(dy=-2, look=1, feet=[-3, -2, 4], wing=0, ph=1)]
    a = std_anims(mine, None, {"cast": (cast, 10), "mwalk": (mwalk, 10)})
    a["idle"] = ([N, S(ph=1), N, S(ph=1), S(blink=1), N, S(look=-1, ph=1), S(look=-1), N, S(look=1, ph=1), S(look=1), N], 5)
    return a


# ---------------------------------------------------------------- Uhrwerk
KEY_POSES = {  # Schluessel-Griff (zwei Ringe) je Drehstellung, relativ zum Schaft-Ende
    0: [(1, -1), (2, -1), (1, 1), (2, 1)],     # waagerecht
    1: [(1, -2), (2, -1), (0, 1), (1, 2)],     # schraeg
    2: [(1, -2), (1, -1), (1, 1), (1, 2)],     # senkrecht (von der Seite schmal)
    3: [(0, -2), (1, -1), (1, 2), (2, 1)],     # schraeg andersrum
}


def uhrwerk_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer == "back":
        return
    if True:
        # Aufziehschluessel rechts im Ruecken: Schaft steckt im Koerper, Griff dreht sich (key 0..3)
        ky = int(t + bh * .45)
        sx = x0 + bw - 1
        put(img, [(sx, ky), (sx + 1, ky)], "my_steel")
        put(img, [(sx + 1, ky - 1), (sx + 1, ky + 1)], K)
        hx = sx + 2
        grip = [(hx, ky)] + [(hx + dx, ky + dy) for (dx, dy) in KEY_POSES[st.get("key", 0)]]
        for (x, y) in grip:
            for (ox, oy) in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                p = (x + ox, y + oy)
                if p not in grip:
                    put(img, [p], K)
        put(img, grip, "my_steel_hi")
        put(img, [grip[0]], "my_steel")
    # Zahnrad am Bauch (3x3 mit Zaehnen), Mitte dunkel
    gx, gy = cx - 1, b - 3
    put(img, [(gx, gy - 1), (gx - 1, gy), (gx + 1, gy), (gx, gy + 1)], "my_brass_hi")
    put(img, [(gx - 1, gy - 1), (gx + 1, gy - 1), (gx - 1, gy + 1), (gx + 1, gy + 1)], "my_brass_lo")
    put(img, [(gx, gy)], K)
    # Nieten oben und Glanz-Pixel
    put(img, [(x0 + 1, t + 3), (x0 + bw - 2, t + 3)], "my_brass_lo")
    put(img, [(x0 + 2, t + 2)], "my_brass_hi")
    # Stirnplatte mit Schraube
    put(img, [(cx, t), (cx - 1, t)], "my_steel")
    put(img, [(cx, t - 1), (cx - 1, t - 1), (cx - 2, t), (cx + 1, t)], K)
    if st.get("tick"):
        for (x, y) in [(x0 - 2, t + 1), (x0 + bw + 4, t - 2), (cx + 4, t - 3)]:
            put(img, [(x, y)], "my_brass_hi")


SPEC_UHRWERK = Spec(20, 18, 10, 10, 15, uhrwerk_extra)


def uhrwerk_anims():
    mine = [S(STR, dy=-1, key=1), S(SQ, mouth=1, key=2), S(SQ, mouth=1, key=3), S(SQ), N]
    cast = [S(SQ, key=0), S(STR, dy=-1, arms="up", key=1, tick=1), S(STR, dy=-2, arms="up", key=2, tick=1, mouth=1),
            S(STR, dy=-1, key=3, tick=1), S(SQ)]
    # eigene Lauf-Animation: steife Trippelschritte, der Schluessel dreht sich mit
    mwalk = [S(dy=-1, feet=[-2, -1, 2, 3], key=0), S(dy=-1, feet=[-3, -2, 3], key=1),
             S(dy=-1, feet=[-2, -1, 2, 3], key=2), S(dy=-1, feet=[-2, 3, 4], key=3)]
    a = std_anims(mine, None, {"cast": (cast, 10), "mwalk": (mwalk, 8)})
    a["idle"] = ([S(key=k % 4) for k in range(8)] + [S(blink=1, key=0), N, S(look=-1), S(look=1)], 4)
    return a


NEW_WORKERS6 = {
    # Art: (Spec, Teig, Glanz-Teig, Animationen, Ability)
    "mond": (SPEC_MOND, "my_moon", "my_moon_s", mond_anims, "Mondregen: sanfte Strahlen auf mehrere Bloecke ringsum."),
    "phoenix": (SPEC_PHOENIX, "my_phx", "my_phx_s", phoenix_anims, "Macht nie Pause, Flammenfluegel setzen 3x3 Bloecke in Brand."),
    "uhrwerk": (SPEC_UHRWERK, "my_brass", "my_brass_s", uhrwerk_anims, "Zieht sich auf und macht Kruemel in der Naehe schneller."),
}


def add_workers6(sheets):
    for w, (spec, body, sbody, anim_fn, ability) in NEW_WORKERS6.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, sbody if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
    M.WORKERS.update({w: (body, "none", "mythic", a) for w, (spec, body, _, __, a) in NEW_WORKERS6.items()})
