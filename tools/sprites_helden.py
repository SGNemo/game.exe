"""Runde 38: benannte Helden-Kruemel (Roadmap-Idee der Person), Einzelstuecke mit eigener Geschichte.

  oma    Oma Krume, die Grubenaelteste    - grauer Haarknoten mit Nadel, Strick-Schal, Gehstock-Hacke
  bruno  Bruno Bumms, Sprengmeister a. D. - roter Helm mit Grubenlampe, grosser Rauschebart, Zuendschnur
  pip    Pip Sternschnuppe, Kartenleserin - Fliegerbrille auf der Stirn, wehender Schal, Karte in der Hand
  mo     Mo Moosbart, Hueter des Kerns    - langer Moosbart, Pilz auf dem Kopf, Stab mit Leuchtkristall

Gleicher Stil wie alle Arten (klare Pixel, dunkler Umriss, gleiche Koerpergroesse), Baukasten
Spec/std_anims/build_worker. Eigene Farbnamen mit Praefix hd_ (die Palette ist global).
Im Spiel kommt ein kleines Banner mit Namen dazu (world/game.ts renderHeroes).
Laeuft in make_sprites.main() direkt nach sprites_kruemel37.add_workers7.
"""
import make_sprites as M
from sprites_round1 import put
from sprites_round2 import Spec, S, N, SQ, STR, std_anims, build_worker
from sprites_kruemel37 import blob, _geo

NEW_COLORS = {
    # Oma: warmer, leicht lila Teig
    "hd_oma_hi": "#ecd2d8", "hd_oma": "#c4a0b0", "hd_oma_lo": "#86647a",
    "hd_oma_s_hi": "#fae6ec", "hd_oma_s": "#dcbccc", "hd_oma_s_lo": "#a07e94",
    "hd_hair_hi": "#f0f0f4", "hd_hair": "#b8b8c8", "hd_hair_lo": "#7a7a8e", "hd_pin": "#e8c050",
    "hd_shawl_hi": "#b48ae0", "hd_shawl": "#7a52b0", "hd_shawl_lo": "#4a3078", "hd_wood": "#8a5a32", "hd_wood_hi": "#c08a52",
    # Bruno: kraeftiger Toast-Teig
    "hd_bru_hi": "#e8b07a", "hd_bru": "#b67a48", "hd_bru_lo": "#7a4a2a",
    "hd_bru_s_hi": "#f8d0a0", "hd_bru_s": "#d89a66", "hd_bru_s_lo": "#9a6a44",
    "hd_helm_hi": "#ff8a6a", "hd_helm": "#d0402e", "hd_helm_lo": "#86221a", "hd_lamp": "#fff0a0",
    "hd_beard_hi": "#ffffff", "hd_beard": "#d8d4cc", "hd_beard_lo": "#9a948a", "hd_dyn": "#e0503a", "hd_spark": "#ffd060",
    # Pip: himmelblauer Teig
    "hd_pip_hi": "#bce8ff", "hd_pip": "#72b4e0", "hd_pip_lo": "#3e74a4",
    "hd_pip_s_hi": "#e0f6ff", "hd_pip_s": "#9ad0f0", "hd_pip_s_lo": "#6496c0",
    "hd_gog": "#5a3a24", "hd_glass": "#a0f0ff", "hd_scarf_hi": "#ffe070", "hd_scarf": "#f0a030", "hd_scarf_lo": "#a86418",
    "hd_map": "#f0e0b0", "hd_map_lo": "#b8a070", "hd_star": "#fff4b0",
    # Mo: moosgruener, dunkler Teig
    "hd_mo_hi": "#9ab48a", "hd_mo": "#5e7a52", "hd_mo_lo": "#364a30",
    "hd_mo_s_hi": "#c0dab0", "hd_mo_s": "#86a478", "hd_mo_s_lo": "#587450",
    "hd_mbeard_hi": "#a8e070", "hd_mbeard": "#5ea03a", "hd_mbeard_lo": "#356624",
    "hd_cap": "#e05a4a", "hd_cap_dot": "#fff0e0", "hd_staff": "#6a4426", "hd_cry_hi": "#e0fff0", "hd_cry": "#70e0b0",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({n: (n + "_hi", n, n + "_lo") for n in
                 ["hd_oma", "hd_oma_s", "hd_bru", "hd_bru_s", "hd_pip", "hd_pip_s", "hd_mo", "hd_mo_s"]})


def _free(img, pts, c):
    put(img, [(x, y) for (x, y) in pts if 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] == 0], c)


# ---------------------------------------------------------------- Oma Krume
def oma_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer == "back":
        # Gehstock-Hacke an der Seite (beim Zaubern hochgehalten)
        up = st.get("raise")
        sx = x0 + bw + (0 if up else 1)
        if up:
            stick = [(sx + 1, y) for y in range(t - 3, t + 5)]
            head = [(sx, t - 3), (sx + 2, t - 3), (sx - 1, t - 2)]
        else:
            stick = [(sx, y) for y in range(t + 2, b + 1)]
            head = [(sx - 1, t + 2), (sx + 1, t + 2), (sx + 2, t + 3)]
        blob(img, stick + head, {"hd_wood": stick, "hd_wood_hi": stick[:2], "hd_hair_lo": head})
        if st.get("shine"):
            _free(img, [(sx - 1, t - 5), (sx + 3, t - 4), (sx + 1, t - 6)], "hd_pin")
        return
    # Haarknoten oben mit goldener Nadel
    bun = [(cx - 1, t - 1), (cx, t - 1), (cx + 1, t - 1), (cx - 1, t - 2), (cx, t - 2), (cx + 1, t - 2), (cx, t - 3)]
    hair = [(x, t) for x in range(cx - 3, cx + 4)]
    blob(img, bun + hair, {"hd_hair": bun + hair, "hd_hair_hi": [(cx - 1, t - 2), (cx, t - 3), (cx - 2, t)], "hd_hair_lo": [(cx + 1, t - 1), (cx + 3, t)]})
    put(img, [(cx + 2, t - 3), (cx + 3, t - 4)], "hd_pin")
    # Strick-Schal um die Schultern (Zopfmuster)
    sy = int(t + bh * .62)
    shawl = [(x, sy) for x in range(x0, x0 + bw)] + [(x, sy + 1) for x in range(x0 + 1, x0 + bw - 1)] + [(x0 + 2, sy + 2), (x0 + 3, sy + 2)]
    put(img, shawl, "hd_shawl")
    put(img, [(x, sy) for x in range(x0, x0 + bw, 2)], "hd_shawl_hi")
    put(img, [(x0 + 3, sy + 2), (x0 + bw - 2, sy + 1)], "hd_shawl_lo")


SPEC_OMA = Spec(18, 16, 10, 10, 14, oma_extra)


def oma_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ), S(STR, dy=-1, raise_=1), S(STR, dy=-1, raise_=1, shine=1, mouth=1), S(STR, dy=-1, raise_=1, shine=1), S(SQ)]
    for s in cast:
        if s.pop("raise_", None):
            s["raise"] = 1
    a = std_anims(mine, None, {"cast": (cast, 8)})
    return a


# ---------------------------------------------------------------- Bruno Bumms
def bruno_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer == "back":
        if st.get("dyn"):
            # Dynamitstange mit Zuendschnur und Funken, hochgehalten
            dx = x0 + bw + 1
            stick = [(dx, t - 1), (dx + 1, t - 1), (dx, t), (dx + 1, t), (dx, t + 1), (dx + 1, t + 1), (dx, t + 2), (dx + 1, t + 2)]
            blob(img, stick + [(dx + 1, t - 2)], {"hd_dyn": stick, "hd_helm_hi": stick[:1], "hd_beard_lo": [(dx + 1, t - 2)]})
            ph = st.get("ph", 0)
            _free(img, [(dx + 2 + ph % 2, t - 3), (dx + 1, t - 4 - ph % 2)], "hd_spark")
        return
    # Rauschebart unter den Augen (ueber Mund und Kinn, mit Strahnen)
    by = int(t + bh * .58)
    beard = [(x, y) for y in range(by, b) for x in range(x0 + 1, x0 + bw - 1)] + [(cx - 1, b), (cx, b), (cx + 1, b)]
    put(img, beard, "hd_beard")
    put(img, [(x, by) for x in range(x0 + 1, x0 + bw - 1, 2)], "hd_beard_hi")
    put(img, [(x0 + 2, b - 1), (cx, b - 2), (x0 + bw - 3, b - 1)], "hd_beard_lo")
    _free(img, [(cx - 2, b + 1), (cx - 1, b + 1), (cx, b + 1), (cx + 1, b + 1), (cx + 2, b + 1)], "outline")
    # roter Helm mit Grubenlampe
    helm = [(x, t) for x in range(x0 - 1, x0 + bw + 1)] + [(x, t - 1) for x in range(x0, x0 + bw)] + [(x, t - 2) for x in range(x0 + 2, x0 + bw - 2)]
    blob(img, helm, {"hd_helm": helm, "hd_helm_hi": [(x, t - 2) for x in range(x0 + 2, x0 + bw - 2)], "hd_helm_lo": [(x0 - 1, t), (x0 + bw, t)]})
    put(img, [(cx, t - 1), (cx + 1, t - 1)], "hd_lamp")


SPEC_BRUNO = Spec(18, 16, 10, 10, 14, bruno_extra)


def bruno_anims():
    mine = [S(STR, dy=-1), S(SQ), S(SQ), S(SQ), N]
    cast = [S(SQ), S(STR, dy=-1, dyn=1), S(STR, dy=-1, dyn=1, ph=1, arms="up"), S(STR, dy=-1, dyn=1, ph=2, arms="up"), S(SQ, sx=.1, sy=-.1)]
    return std_anims(mine, None, {"cast": (cast, 9)})


# ---------------------------------------------------------------- Pip Sternschnuppe
def pip_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    ph = st.get("ph", 0)
    if layer == "back":
        # wehender Schal nach hinten (links), Enden flattern
        sy = int(t + bh * .62)
        tail = [(x0 - 1, sy), (x0 - 2, sy), (x0 - 3, sy + (ph % 2)), (x0 - 4, sy + 1), (x0 - 2, sy + 1), (x0 - 3, sy + 1 + (ph % 2))]
        blob(img, tail, {"hd_scarf": tail, "hd_scarf_hi": tail[:2], "hd_scarf_lo": tail[-2:]})
        return
    sy = int(t + bh * .62)
    put(img, [(x, sy) for x in range(x0, x0 + bw)], "hd_scarf")
    put(img, [(x, sy) for x in range(x0, x0 + bw, 3)], "hd_scarf_hi")
    # Fliegerbrille auf der Stirn
    gy = t
    put(img, [(x, gy) for x in range(x0 - 1, x0 + bw + 1)], "hd_gog")
    for gx in (cx - 3, cx + 1):
        lens = [(gx, gy - 1), (gx + 1, gy - 1), (gx, gy), (gx + 1, gy)]
        blob(img, lens, {"hd_gog": lens[:2], "hd_glass": lens[2:]})
    # Karte (gerollt) in der Hand; beim Zaubern offen hochgehalten mit Stern
    if st.get("map"):
        mx, my = x0 + bw, t - 3
        sheet = [(mx + dx, my + dy) for dx in range(3) for dy in range(4)]
        blob(img, sheet, {"hd_map": sheet, "hd_map_lo": [(mx, my + 1), (mx + 2, my + 2), (mx + 1, my + 3)]})
        if st.get("star"):
            _free(img, [(mx + 1, my - 2), (mx, my - 3 + ph % 2), (mx + 2, my - 3 + ph % 2), (mx + 3, my - 1)], "hd_star")
    else:
        mx, my = x0 + bw, int(t + bh * .5)
        roll = [(mx, my), (mx, my + 1), (mx, my + 2)]
        blob(img, roll, {"hd_map": roll, "hd_map_lo": roll[-1:]})


SPEC_PIP = Spec(18, 16, 10, 10, 14, pip_extra)


def pip_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1, ph=1), S(SQ), N]
    cast = [S(SQ, ph=1), S(STR, dy=-1, map=1), S(STR, dy=-2, map=1, star=1, mouth=1, arms="up"), S(STR, dy=-1, map=1, star=1, ph=1), S(SQ)]
    a = std_anims(mine, None, {"cast": (cast, 9)})
    return a


# ---------------------------------------------------------------- Mo Moosbart
def mo_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer == "back":
        # Stab mit Leuchtkristall
        up = st.get("raise")
        sx = x0 - 2
        top = t - (4 if up else 2)
        staff = [(sx, y) for y in range(top + 2, b + 1)]
        cry = [(sx, top), (sx - 1, top + 1), (sx, top + 1), (sx + 1, top + 1)]
        blob(img, staff + cry, {"hd_staff": staff, "hd_cry": cry, "hd_cry_hi": cry[:1]})
        if st.get("shine"):
            _free(img, [(sx - 2, top - 1), (sx + 2, top - 1), (sx, top - 2), (sx - 2, top + 2), (sx + 2, top + 2)], "hd_cry")
        return
    # langer Moosbart bis unter den Koerper
    by = int(t + bh * .6)
    beard = [(x, y) for y in range(by, b) for x in range(x0 + 2, x0 + bw - 2)] + [(cx - 1, b), (cx, b), (cx, b + 1)]
    put(img, beard, "hd_mbeard")
    put(img, [(x, by) for x in range(x0 + 2, x0 + bw - 2, 2)], "hd_mbeard_hi")
    put(img, [(cx - 2, b - 1), (cx + 1, b - 2), (cx, b + 1)], "hd_mbeard_lo")
    _free(img, [(cx - 1, b + 1), (cx + 1, b + 1), (cx, b + 2)], "outline")
    # kleiner roter Pilz auf dem Kopf
    cap = [(cx, t - 1), (cx + 1, t - 1), (cx + 2, t - 1), (cx + 1, t - 2), (cx + 1, t)]
    blob(img, cap, {"hd_cap": cap[:4], "hd_mo_hi": [(cx + 1, t)]})
    put(img, [(cx + 1, t - 2), (cx, t - 1)], "hd_cap_dot")


SPEC_MO = Spec(18, 16, 10, 10, 14, mo_extra)


def mo_anims():
    mine = [S(STR, dy=-1), S(SQ), S(SQ), S(SQ), N]
    cast = [S(SQ), S(STR, dy=-1, raise_=1), S(STR, dy=-1, raise_=1, shine=1, arms="up"), S(STR, dy=-1, raise_=1, shine=1), S(SQ, sx=.1, sy=-.1)]
    for s in cast:
        if s.pop("raise_", None):
            s["raise"] = 1
    return std_anims(mine, None, {"cast": (cast, 7)})


NEW_HEROES = {
    # Held: (Spec, Teig, Glanz-Teig, Animationen)
    "oma": (SPEC_OMA, "hd_oma", "hd_oma_s", oma_anims),
    "bruno": (SPEC_BRUNO, "hd_bru", "hd_bru_s", bruno_anims),
    "pip": (SPEC_PIP, "hd_pip", "hd_pip_s", pip_anims),
    "mo": (SPEC_MO, "hd_mo", "hd_mo_s", mo_anims),
}


def add_heroes(sheets):
    for w, (spec, body, sbody, anim_fn) in NEW_HEROES.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, sbody if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_held_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
