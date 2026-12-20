"""Runde 37: mehr Kruemel (Wunsch der Person), ueber die Seltenheiten verteilt.

  igel     (gewoehnlich, 15 m)  - Stacheln auf Ruecken/Kopf, rollt sich beim Zaubern zur Stachelkugel
  wolke    (selten, 35 m)       - kleine Regenwolke ueber dem Kopf, beim Zaubern fallen Tropfen
  laterne  (episch, 130 m)      - traegt eine Laterne, hebt sie beim Zaubern hoch
  golem    (legendaer, 250 m)   - Steinteig mit Moos, Rissen und Steinplatte auf der Stirn, stampft

Gleicher Stil wie alle Arten (klare Pixel, dunkler Umriss, gleiche Koerpergroesse), gleicher Baukasten
(Spec/std_anims/build_worker). Eigene Farbnamen mit Praefix k37_ (die Palette ist global: gleiche Namen
wuerden fremde Sheets veraendern). Glanz-Fassung = eigene hellere Teig-Leiter + Glitzer.
Laeuft in make_sprites.main() direkt nach sprites_mythisch.add_workers6.
"""
import make_sprites as M
from sprites_round1 import put
from sprites_round2 import Spec, S, N, SQ, STR, std_anims, build_worker

K = "outline"

NEW_COLORS = {
    "k37_igel_hi": "#c49a6c", "k37_igel": "#8e6a46", "k37_igel_lo": "#5a3e28",
    "k37_igel_s_hi": "#e0bc8c", "k37_igel_s": "#b08a5e", "k37_igel_s_lo": "#7a583a",
    "k37_spike": "#4a3222", "k37_spike_tip": "#e8d8b8",
    "k37_wolke_hi": "#d4e6f6", "k37_wolke": "#8fb4d8", "k37_wolke_lo": "#55789e",
    "k37_wolke_s_hi": "#eaf4fc", "k37_wolke_s": "#b4d0ea", "k37_wolke_s_lo": "#7898bc",
    "k37_cloud_hi": "#ffffff", "k37_cloud": "#dce6f0", "k37_cloud_lo": "#9aaac0", "k37_drop": "#6ab0f0",
    "k37_lat_hi": "#7cc4ac", "k37_lat": "#3e8a76", "k37_lat_lo": "#24564a",
    "k37_lat_s_hi": "#a8e0cc", "k37_lat_s": "#64ac96", "k37_lat_s_lo": "#3c7464",
    "k37_lamp_hi": "#fff2b0", "k37_lamp": "#ffc850", "k37_lamp_frame": "#6a4a2a",
    "k37_golem_hi": "#a8b098", "k37_golem": "#747e68", "k37_golem_lo": "#474f40",
    "k37_golem_s_hi": "#c8d0b8", "k37_golem_s": "#98a288", "k37_golem_s_lo": "#646e58",
    "k37_moss_hi": "#9ad25a", "k37_moss": "#5a9a34", "k37_crack": "#30352a",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({n: (n + "_hi", n, n + "_lo") for n in
                 ["k37_igel", "k37_igel_s", "k37_wolke", "k37_wolke_s", "k37_lat", "k37_lat_s", "k37_golem", "k37_golem_s"]})


def _geo(g):
    return g["top"], round(g["cx"]), g["x0"], g["bw"], g["bottom"], g["bh"]


def blob(img, pts, fill):
    """Pixel setzen und ringsum (4er-Nachbarn) dunkel umranden."""
    pts = set(pts)
    ring = {(x + dx, y + dy) for (x, y) in pts for (dx, dy) in ((1, 0), (-1, 0), (0, 1), (0, -1))} - pts
    put(img, [p for p in ring if 0 <= p[0] < img.width and 0 <= p[1] < img.height and img.getpixel(p)[3] == 0], K)
    if isinstance(fill, dict):
        for c, ps in fill.items():
            put(img, ps, c)
    else:
        put(img, list(pts), fill)


# ---------------------------------------------------------------- Igel
def igel_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer != "back":
        # Stachel-Spitzen hell, kleine Nase
        if not st.get("ball"):
            nx = cx + 1 + st.get("look", 0)
            put(img, [(nx, int(t + bh * .38) + 2)], K)
        return
    ball = st.get("ball")
    # Stacheln: Zacken auf Kopf und Ruecken (bei der Kugel ringsum)
    tips = [(cx - 4, t), (cx - 2, t - 2), (cx, t - 2), (cx + 2, t - 2), (cx + 4, t), (x0 - 1, t + 2), (x0 + bw, t + 2)]
    if ball:
        tips += [(x0 - 2, t + 5), (x0 + bw + 1, t + 5), (x0 - 1, b - 1), (x0 + bw, b - 1)]
    body = []
    for (x, y) in tips:
        body += [(x, y), (x, y + 1)]
    blob(img, body, {"k37_spike": body, "k37_spike_tip": tips})


SPEC_IGEL = Spec(18, 16, 10, 10, 14, igel_extra)


def igel_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ), S(SQ, ball=1, blink=1, sx=.1, sy=-.1), S(SQ, ball=1, blink=1, dx=1, sx=.1, sy=-.1),
            S(SQ, ball=1, blink=1, dx=2, sx=.1, sy=-.1), S(STR, dy=-1, mouth=1)]
    return std_anims(mine, None, {"cast": (cast, 10)})


# ---------------------------------------------------------------- Wolke
def wolke_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer != "front":
        return
    lift = st.get("lift", 0)
    cy = t - 3 - lift
    hi = [(cx - 2, cy - 1), (cx - 1, cy - 1), (cx + 1, cy - 2), (cx + 2, cy - 2)]
    mid = [(x, cy) for x in range(cx - 3, cx + 4)] + [(cx - 2, cy - 1), (cx + 3, cy - 1), (cx, cy - 1), (cx + 1, cy - 1), (cx + 2, cy - 1)]
    lo = [(x, cy + 1) for x in range(cx - 3, cx + 4)]
    pts = set(hi + mid + lo)
    blob(img, pts, {"k37_cloud": mid, "k37_cloud_hi": hi, "k37_cloud_lo": lo})
    if st.get("rain"):
        ph = st.get("ph", 0)
        for dx in (-3, -1, 1, 3):
            y = cy + 3 + ((dx + ph) % 3)
            put(img, [(cx + dx, y)], "k37_drop")


SPEC_WOLKE = Spec(18, 16, 10, 10, 14, wolke_extra)


def wolke_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ, lift=1), S(STR, dy=-1, arms="up", rain=1, lift=1), S(STR, dy=-1, arms="up", rain=1, ph=1, lift=1, mouth=1),
            S(STR, dy=-1, rain=1, ph=2, lift=1), S(SQ)]
    a = std_anims(mine, None, {"cast": (cast, 10)})
    a["idle"] = ([N, N, S(lift=1), S(lift=1), N, S(blink=1), N, S(look=-1), S(look=-1, lift=1), N, S(look=1), S(look=1, lift=1)], 4)
    return a


# ---------------------------------------------------------------- Laterne
def laterne_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer != "front":
        return
    # Zipfelmuetze (dunkelgruen) mit Bommel
    cap = [(cx - 3, t), (cx - 2, t), (cx - 1, t), (cx, t), (cx + 1, t), (cx + 2, t), (cx - 2, t - 1), (cx - 1, t - 1), (cx, t - 1),
           (cx + 1, t - 1), (cx, t - 2), (cx + 1, t - 2), (cx + 2, t - 3)]
    blob(img, cap, {"k37_lat_lo": cap, "k37_lamp": [(cx + 2, t - 3)]})
    # Laterne: an der Seite (oder hochgehalten)
    up = st.get("raise")
    lx, ly = (cx + 4, t - 4) if up else (x0 + bw, int(t + bh * .5))
    frame = [(lx, ly), (lx + 1, ly), (lx + 2, ly), (lx, ly + 1), (lx + 2, ly + 1), (lx, ly + 2), (lx + 2, ly + 2), (lx, ly + 3), (lx + 1, ly + 3), (lx + 2, ly + 3)]
    glass = [(lx + 1, ly + 1), (lx + 1, ly + 2)]
    blob(img, frame + glass + [(lx + 1, ly - 1)], {"k37_lamp_frame": frame + [(lx + 1, ly - 1)], "k37_lamp_hi": glass[:1], "k37_lamp": glass[1:]})
    if st.get("shine"):
        for (x, y) in [(lx - 2, ly), (lx + 4, ly + 1), (lx + 1, ly - 3), (lx - 1, ly + 4), (lx + 4, ly - 2)]:
            if 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] == 0:
                put(img, [(x, y)], "k37_lamp_hi" if (x + y) % 2 else "k37_lamp")


SPEC_LATERNE = Spec(18, 16, 10, 10, 14, laterne_extra)


def laterne_anims():
    mine = [S(STR, dy=-1), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ), S(STR, dy=-1, raise_=1), S(STR, dy=-1, arms="up", raise_=1, shine=1, mouth=1),
            S(STR, dy=-1, raise_=1, shine=1), S(SQ)]
    for s in cast:
        if s.pop("raise_", None):
            s["raise"] = 1
    return std_anims(mine, None, {"cast": (cast, 9)})


# ---------------------------------------------------------------- Golem
def golem_extra(img, g, st, layer):
    t, cx, x0, bw, b, bh = _geo(g)
    if layer != "front":
        return
    # Moos-Polster auf dem Kopf (ueber den Umriss hinaus), Steinplatte auf der Stirn, Risse
    moss = [(cx - 3, t), (cx - 2, t), (cx - 2, t - 1), (cx - 1, t - 1), (cx, t - 1), (cx + 1, t), (cx + 2, t - 1), (cx + 3, t)]
    blob(img, moss, {"k37_moss": moss, "k37_moss_hi": [(cx - 2, t - 1), (cx, t - 1), (cx + 2, t - 1)]})
    put(img, [(x0 + 1, int(t + bh * .6)), (x0 + 2, int(t + bh * .6) + 1), (x0 + bw - 2, b - 2), (x0 + bw - 3, b - 1)], "k37_crack")
    # Steinfaeuste (Schultern) seitlich
    for sx in (x0 - 2, x0 + bw):
        y = int(t + bh * .55) - st.get("fist", 0)
        fist = [(sx, y), (sx + 1, y), (sx, y + 1), (sx + 1, y + 1)]
        blob(img, fist, {"k37_golem_lo": fist, "k37_golem_hi": fist[:1]})
    if st.get("dust"):
        for (x, y) in [(x0 - 3, b + 1), (x0 + bw + 2, b + 1), (x0 - 1, b), (x0 + bw, b)]:
            if 0 <= x < img.width and 0 <= y < img.height and img.getpixel((x, y))[3] == 0:
                put(img, [(x, y)], "k37_golem_hi")


SPEC_GOLEM = Spec(18, 16, 10, 10, 14, golem_extra)


def golem_anims():
    mine = [S(STR, dy=-1, fist=2), S(SQ, mouth=1), S(SQ, mouth=1), S(SQ), N]
    cast = [S(SQ), S(STR, dy=-2, arms="up", fist=3), S(STR, dy=-2, arms="up", fist=3, brow=1),
            S(SQ, sx=.2, sy=-.25, dust=1, mouth=1), S(SQ, dust=1)]
    return std_anims(mine, None, {"cast": (cast, 9)})


NEW_WORKERS7 = {
    # Art: (Spec, Teig, Glanz-Teig, Animationen, Seltenheit, Faehigkeit)
    "igel": (SPEC_IGEL, "k37_igel", "k37_igel_s", igel_anims, "common", "Rollt sich ein und kugelt durch ein paar Bloecke."),
    "wolke": (SPEC_WOLKE, "k37_wolke", "k37_wolke_s", wolke_anims, "rare", "Laesst es auf eine Reihe Bloecke regnen."),
    "laterne": (SPEC_LATERNE, "k37_lat", "k37_lat_s", laterne_anims, "epic", "Warme Lichtwelle auf alle Bloecke ringsum."),
    "golem": (SPEC_GOLEM, "k37_golem", "k37_golem_s", golem_anims, "legendary", "Stampft auf und erschuettert zwei Reihen."),
}


def add_workers7(sheets):
    for w, (spec, body, sbody, anim_fn, rarity, ability) in NEW_WORKERS7.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, sbody if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
    M.WORKERS.update({w: (v[1], "none", v[4], v[5]) for w, v in NEW_WORKERS7.items()})
