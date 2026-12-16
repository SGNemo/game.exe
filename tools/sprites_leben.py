"""Runde 15 "Leben & Glueck": drei neue Krumel-Arten fuer Mid/Late.

Pilz (pflanzt Pilze, die wachsen und platzen), Imker (Bienen knabbern Bloecke an),
Spiegel (macht die Faehigkeit einer anderen Art nach).

Gleicher Koerper-Baukasten wie Runde 2/11 (Spec/std_anims/build_worker). Wird von make_sprites.main()
direkt nach sprites_round15.add_workers3 aufgerufen, damit Fuesse, Fluegel, Skins, Ruhe-Animationen
und Gesichter der spaeteren Runden die neuen Arten automatisch mitnehmen.
"""
import make_sprites as M
from sprites_round1 import put
from sprites_round2 import Spec, S, N, SQ, STR, std_anims, build_worker

K = "outline"

NEW_COLORS = {
    "mush_hi": "#ecd6b4", "mush": "#c9a57c", "mush_lo": "#8c6a4a",
    "cap_hi": "#f08070", "cap": "#d8584a", "cap_lo": "#94302c",
    "honey_hi": "#ffe49a", "honey": "#f2c04a", "honey_lo": "#b8822c",
    "mirror_hi": "#f6f9ff", "mirror": "#c4d0e8", "mirror_lo": "#7f8db4",
    "veil": "#e8ecf4",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({
    "mush": ("mush_hi", "mush", "mush_lo"),
    "honey": ("honey_hi", "honey", "honey_lo"),
    "mirror": ("mirror_hi", "mirror", "mirror_lo"),
})


# ---------------------------------------------------------------- Zubehoer je Art
def pilz_extra(img, g, st, layer):
    """Roter Pilzhut mit weissen Punkten als Muetze; beim Zaubern steigen Sporen auf."""
    if layer != "front":
        return
    t, cx, x0, bw = g["top"], round(g["cx"]), g["x0"], g["bw"]
    big = st.get("grow", 0)
    # Hut: 3 Reihen, unten breiter als der Kopf
    rows = [(t - 3 - big, 2 + big), (t - 2 - big, 4 + big), (t - 1 - big, 5 + big), (t - big, 6 + big)]
    for (y, w) in rows:
        put(img, [(x, y) for x in range(cx - w, cx + w)], "cap")
        put(img, [(cx - w - 1, y), (cx + w, y)], K)
    put(img, [(x, rows[0][0] - 1) for x in range(cx - 2 - big, cx + 2 + big)], K)
    put(img, [(x, t + 1 - big) for x in range(cx - 6 - big, cx + 6 + big)], K)
    put(img, [(cx - 1, rows[0][0]), (cx - 3, rows[1][0])], "cap_hi")
    put(img, [(x, rows[3][0]) for x in range(cx - 5 - big, cx + 5 + big, 3)], "cap_lo")
    # Punkte
    put(img, [(cx - 3, rows[2][0]), (cx + 2, rows[1][0]), (cx, rows[0][0] + (1 if big else 0)), (cx + 4, rows[3][0] - 1)], "white")
    if st.get("spore"):
        ph = st.get("ph", 0)
        for (x, y) in [(x0 - 2, t - 1 + ph), (x0 + bw + 1, t - 3), (cx - 5, t - 6 - ph), (cx + 4, t - 7 + ph), (cx, t - 8)]:
            put(img, [(x, y)], "gold_hi" if (x + y + ph) % 2 else "moss_hi")


def imker_extra(img, g, st, layer):
    """Imker-Hut mit breiter Krempe und Schleier, eine Biene summt ums Krumel (beim Zaubern drei)."""
    t, cx, x0, bw, b = g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"]
    ph = st.get("ph", 0)
    if layer == "back":
        # Schleier faellt hinten bis zur Schulter
        for y in range(t + 1, t + 5):
            put(img, [(x0 - 1, y), (x0 + bw, y)], "veil")
        return
    # Krempe + Hutkrone
    put(img, [(x, t) for x in range(x0 - 2, x0 + bw + 2)], "veil")
    put(img, [(x0 - 3, t), (x0 + bw + 2, t)], K)
    put(img, [(x, t + 1) for x in range(x0 - 2, x0 + bw + 2)], K)
    for y in (t - 1, t - 2, t - 3):
        put(img, [(x, y) for x in range(cx - 3, cx + 3)], "veil" if y != t - 1 else "honey_lo")
        put(img, [(cx - 4, y), (cx + 3, y)], K)
    put(img, [(x, t - 4) for x in range(cx - 3, cx + 3)], K)

    def bee(x, y):
        put(img, [(x, y), (x + 2, y)], "honey")
        put(img, [(x + 1, y)], K)
        put(img, [(x, y + 1), (x + 1, y + 1), (x + 2, y + 1)], K)
        put(img, [(x + 1, y - 1)], "white")

    if st.get("swarm"):
        for (x, y) in [(x0 - 4, t + 2 + ph), (x0 + bw + 1, t - 1 - ph), (cx - 1, t - 7 + ph)]:
            bee(x, y)
    elif st.get("bee", 1):
        bee(x0 + bw + 1, t + 2 + ph)
    # Streifen auf dem Bauch (Honig-Latz)
    put(img, [(x, b - 3) for x in range(cx - 2, cx + 2)], "honey_lo")


def spiegel_extra(img, g, st, layer):
    """Glanzstreifen im Silberteig und ein Handspiegel; beim Zaubern hoch gehalten und hell."""
    if layer != "front":
        return
    t, cx, x0, bw, b, bh = g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"], g["bh"]
    ph = st.get("ph", 0)
    # Glanzstreifen schraeg ueber die linke Seite
    for d in range(3):
        put(img, [(x0 + 1 + d, b - 3 - d)], "mirror_hi")
    up = st.get("raise", 0)
    lit = st.get("lit", 0)
    mx = x0 + bw + (0 if up else 1)
    my = t - 3 if up else int(t + bh * .45)
    glass = "white" if lit else "teal_hi"
    # Rahmen (Gold) 3x4 mit Griff
    for (x, y) in [(mx, my), (mx + 1, my), (mx + 2, my), (mx, my + 3), (mx + 1, my + 3), (mx + 2, my + 3),
                   (mx - 1, my + 1), (mx - 1, my + 2), (mx + 3, my + 1), (mx + 3, my + 2)]:
        put(img, [(x, y)], "gold")
    put(img, [(mx, my + 1), (mx + 1, my + 1), (mx + 2, my + 1), (mx, my + 2), (mx + 1, my + 2), (mx + 2, my + 2)], glass)
    put(img, [(mx, my + 1)], "white")
    put(img, [(mx + 1, my + 4), (mx + 1, my + 5)], "gold_lo")
    if lit:
        for (x, y) in [(mx + 1, my - 2 - ph), (mx - 3, my + 1), (mx + 5, my + 2 - ph), (mx + 4, my - 1)]:
            put(img, [(x, y)], "spark" if (x + ph) % 2 else "white")


SPEC_PILZ = Spec(16, 16, 10, 9, 14, pilz_extra)
SPEC_IMKER = Spec(18, 16, 10, 10, 14, imker_extra)
SPEC_SPIEGEL = Spec(18, 16, 10, 10, 14, spiegel_extra)


# ---------------------------------------------------------------- Animationen
def pilz_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ, arms="up"), S(STR, dy=-1, arms="up", spore=1), S(STR, dy=-2, arms="up", spore=1, ph=1, grow=1, mouth=1),
            S(STR, dy=-1, arms="up", spore=1, grow=1), S(SQ, spore=1, ph=1)]
    a = std_anims(mine, None, {"cast": (cast, 9),
                               "idle_2": ([N, N, S(grow=1), S(grow=1, spore=1), S(grow=1, spore=1, ph=1), S(grow=1), N, S(blink=1)], 4)})
    return a


def imker_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1, ph=1), S(SQ), N]
    a = std_anims(mine, None, {
        "cast": ([S(arms="up", swarm=1), S(STR, dy=-1, arms="up", swarm=1, ph=1, mouth=1), S(STR, dy=-2, arms="up", swarm=1, mouth=1),
                  S(STR, dy=-1, arms="up", swarm=1, ph=1), S(SQ, bee=0)], 10),
        "idle_2": ([N, S(ph=1), N, S(look=1), S(look=1, ph=1), S(look=1), N, S(blink=1)], 5),
    })
    # Biene summt auch in der Ruhe auf und ab
    a["idle"] = ([N, S(ph=1), N, S(ph=1), S(blink=1), N, S(look=-1, ph=1), S(look=-1), N, S(look=1, ph=1), S(look=1), N], 6)
    return a


def spiegel_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(arms="up", raise_=1), S(STR, dy=-1, arms="up", raise_=1, lit=1), S(STR, dy=-2, arms="up", raise_=1, lit=1, ph=1, mouth=1),
            S(STR, dy=-1, arms="up", raise_=1, lit=1), S(SQ)]
    # Python-Schluesselwort umgehen: raise_ -> raise
    cast = [{("raise" if k == "raise_" else k): v for k, v in st.items()} for st in cast]
    return std_anims(mine, None, {"cast": (cast, 9),
                                  "idle_2": ([N, N, S(look=1), S(look=1, lit=1), S(look=1, lit=1, ph=1), S(look=1), N, S(blink=1)], 4)})


NEW_WORKERS4 = {
    # name: (spec, teig, anims, rarity, faehigkeit)
    "pilz": (SPEC_PILZ, "mush", pilz_anims, "rare", "Pflanzt Pilze an die Wand, die wachsen und platzen."),
    "imker": (SPEC_IMKER, "honey", imker_anims, "epic", "Bienen schwaermen aus und knabbern Bloecke an."),
    "spiegel": (SPEC_SPIEGEL, "mirror", spiegel_anims, "legendary", "Macht die Faehigkeit eines anderen Krumels nach."),
}


def add_workers4(sheets):
    for w, (spec, body, anim_fn, rarity, ability) in NEW_WORKERS4.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, "pearl" if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
    M.WORKERS.update({w: (body, "none", r, a) for w, (spec, body, _, r, a) in NEW_WORKERS4.items()})
