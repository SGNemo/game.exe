"""Flausch-Kruemel: flauschiger, runder Schnee-Kruemel (eigene Art, Wunsch der Person).

Weisser Fellteig mit Flausch-Zotteln, Stirnlocke und gestricktem Schal. Wirft Schneebaelle
(Animation cast: Schneeball ueber dem Kopf). Gleicher Koerper-Baukasten wie Runde 2/11/15
(Spec/std_anims/build_worker). Laeuft in make_sprites.main() direkt nach sprites_leben.add_workers4,
damit Fuesse, Fluegel, Skins, Ruhe-Animationen und Gesichter die Art automatisch mitnehmen.
"""
import make_sprites as M
from sprites_round1 import put
from sprites_round2 import Spec, S, N, SQ, STR, std_anims, build_worker

K = "outline"

NEW_COLORS = {
    "fluff_hi": "#ffffff", "fluff": "#e6eef8", "fluff_lo": "#a9b8d4",
    "scarf_hi": "#7fd0e8", "scarf": "#3f9ec4", "scarf_lo": "#25628a",
    "tongue": "#f28aa8",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({"fluff": ("fluff_hi", "fluff", "fluff_lo")})


def flausch_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"], g["bh"]
    ph = st.get("ph", 0)
    if layer == "back":
        # Flausch-Zotteln stehen seitlich und oben aus dem Umriss heraus
        for (x, y) in [(x0 - 1, t + 2 + ph), (x0 - 2, t + 3 + ph), (x0 + bw, t + 2), (x0 + bw + 1, t + 3),
                       (x0 - 1, b - 2), (x0 + bw, b - 3 + ph), (cx - 4, t - 1), (cx + 3, t - 1)]:
            put(img, [(x, y)], "fluff_lo")
        for (x, y) in [(x0 - 3, t + 3 + ph), (x0 + bw + 2, t + 3), (x0 - 2, b - 2), (x0 + bw + 1, b - 3 + ph), (cx - 4, t - 2), (cx + 3, t - 2)]:
            put(img, [(x, y)], K)
        return
    # Stirnlocke: kleine geschwungene Zottel oben auf dem Kopf
    put(img, [(cx - 1, t - 1), (cx, t - 2), (cx + 1, t - 2), (cx + 1, t - 3)], "fluff_hi")
    put(img, [(cx - 2, t - 1), (cx - 1, t - 2), (cx, t - 3), (cx + 2, t - 2), (cx + 2, t - 3), (cx + 1, t - 4), (cx, t - 1 - 0)], K)
    put(img, [(cx, t - 1)], "fluff_hi")
    # Fell-Strukturen im Teig (heller Glanz oben links, Zotteln unten)
    put(img, [(x0 + 1, t + 2), (x0 + 2, t + 1)], "fluff_hi")
    put(img, [(x0 + 2, b), (x0 + bw - 3, b), (cx, b)], "fluff_lo")
    # Schal (gestrickt, Streifen) knapp ueber dem Bauch, ein Ende haengt seitlich
    sy = b - 2
    for x in range(x0, x0 + bw):
        put(img, [(x, sy)], "scarf_hi" if (x + ph) % 3 == 0 else "scarf")
        put(img, [(x, sy + 1)], "scarf_lo" if (x % 2) else "scarf")
    put(img, [(x0 - 1, sy), (x0 - 1, sy + 1), (x0 + bw, sy), (x0 + bw, sy + 1)], K)
    ex = x0 + bw - 3
    put(img, [(ex + 2, sy + 1), (ex + 2, sy + 2 + (1 if ph else 0))], "scarf")
    put(img, [(ex + 3, sy + 1), (ex + 3, sy + 2), (ex + 2, sy + 3 + (1 if ph else 0))], K)
    # Zunge beim Jubeln (frech heraus)
    if st.get("tongue"):
        mx = cx - 1 + st.get("look", 0)
        my = int(t + bh * .38) + (3 if bh > 6 else 2)
        put(img, [(mx, my + 2), (mx + 1, my + 2)], "tongue")
        put(img, [(mx + 1, my + 3)], "tongue")
    # Schneeball ueber dem Kopf (Zaubern = Werfen)
    if st.get("ball"):
        bx = cx - 2 + (5 if st.get("lift", 0) else 0)
        by = max(0, t - 5 - st.get("lift", 0))
        for (x, y) in [(bx + 1, by), (bx + 2, by), (bx, by + 1), (bx + 3, by + 1), (bx, by + 2), (bx + 3, by + 2), (bx + 1, by + 3), (bx + 2, by + 3)]:
            put(img, [(x, y)], K)
        put(img, [(bx + 1, by + 1), (bx + 2, by + 1), (bx + 1, by + 2), (bx + 2, by + 2)], "fluff")
        put(img, [(bx + 1, by + 1)], "white")
    if st.get("flake"):
        for (x, y) in [(x0 - 3, t - 1 + ph), (x0 + bw + 2, t - 2 - ph), (cx + 5, t - 5 + ph), (cx - 6, t - 4)]:
            put(img, [(x, y)], "white" if (x + y + ph) % 2 else "scarf_hi")


SPEC_FLAUSCH = Spec(20, 18, 13, 10, 16, flausch_extra)


def flausch_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1, ph=1), S(SQ), N]
    cast = [S(SQ, arms="up", ball=1), S(STR, dy=-1, arms="up", ball=1, lift=1), S(STR, dy=-2, arms="up", ball=1, lift=2, mouth=1),
            S(STR, dy=-1, flake=1, mouth=1), S(SQ, flake=1, ph=1)]
    a = std_anims(mine, None, {
        "cast": (cast, 10),
        "idle_2": ([N, S(ph=1), N, S(SQ), S(SQ, ph=1), S(STR, dy=-1), N, S(blink=1)], 4),
    })
    # Jubeln mit herausgestreckter Zunge
    a["cheer"] = ([S(SQ), S(STR, dy=-2, mouth=1, arms="up", tongue=1), S(STR, dy=-2, mouth=1, arms="up", tongue=1, ph=1), S(dy=-3, tongue=1),
                   S(SQ), N], 10)
    # Fell wippt in der Ruhe leicht
    a["idle"] = ([N, N, S(ph=1), N, S(blink=1), N, S(look=-1), S(look=-1, ph=1), N, S(look=1), S(look=1, ph=1), N], 5)
    return a


NEW_WORKERS5 = {
    "flausch": (SPEC_FLAUSCH, "fluff", flausch_anims, "rare", "Wirft Schneebaelle im Bogen auf Bloecke in der Naehe."),
}


def add_workers5(sheets):
    for w, (spec, body, anim_fn, rarity, ability) in NEW_WORKERS5.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, "pearl" if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
    M.WORKERS.update({w: (body, "none", r, a) for w, (spec, body, _, r, a) in NEW_WORKERS5.items()})
