"""Runde 33 (Wunsch der Person: Krümel-Arten "wirklich iconic", nicht alle gleiche Farbe).

Jede Art bekommt eine eigene, klar unterscheidbare Teig-Farbe (Farbkreis + Helligkeit verteilt),
damit man sie auch beim Wuseln im Feld auf einen Blick erkennt. Die Schattierung (5 Töne, Kugel-Licht,
Schuhe) bleibt: die Körper-Töne der Art werden nach Helligkeit auf die neue Farbleiter gelegt.
Dazu je Art ein paar Merkmale (Bienen-Streifen, Glut-Risse, Maulwurf-Nase ...) im selben 16er-Raster
mit dunklem Rand.

Läuft in make_sprites.main() direkt nach Runde 3 (Füße, Klettern, Jäger sind dann da), vor den Skins
(Runde 8), Gesichtern und Ruhe-Animationen: alles danach baut auf den neuen Farben auf.
"""
import colorsys

import make_sprites as M
from make_sprites import rgba, strip
from sprites_round1 import frames_of
from sprites_round7 import hexc, mixc

OUT = rgba("outline")

# Art (Sheet-Name ohne "krumel_") -> (Glanz-Ton, Mitte, Schatten). knabber = "krumel" (Keks bleibt Keks).
COLORS = {
    # Grundarten
    "krumel":   ("#f2c48a", "#c98a4c", "#874f26"),   # Keks (Standard, bleibt warm-braun)
    "bohrer":   ("#a8cdf4", "#5b88c8", "#2f4c86"),   # Jeansblau, graue Bohrspitze
    "saeger":   ("#9ccf6a", "#4f8a34", "#2a5220"),   # Waldgrün
    "sprenger": ("#ff9a82", "#d4413a", "#80202a"),   # Bomben-Rot
    "blitzer":  ("#d4b0ff", "#9a5ee8", "#5a2ea0"),   # Blitz-Violett
    "hammer":   ("#b8815a", "#6c3e26", "#3a1e14"),   # Bitterschoko (goldener Helm)
    "maulwurf": ("#a49aa8", "#6a606e", "#3a3242"),   # Maulwurf-Grau
    "fackler":  ("#ffc07a", "#ee6e26", "#963414"),   # Flammen-Orange
    "sammler":  ("#8ff0d4", "#2db498", "#146a5c"),   # Minz-Türkis
    # Runde 1
    "geist":    ("#f4f0ff", "#c8bcf0", "#8a7cc0"),   # blasses Lavendel
    "frost":    ("#eaf9ff", "#a6e0f8", "#5a9cc8"),   # Eis
    "trommler": ("#ffa6cc", "#e0508c", "#8a2052"),   # Himbeer-Magenta
    "glueck":   ("#c6f48e", "#78d846", "#3a8a26"),   # Kleeblatt-Hellgrün
    "wirbel":   ("#a6f0fa", "#36c4d8", "#18788c"),   # Wirbel-Cyan
    "schatz":   ("#ece0a0", "#c2ac5c", "#786430"),   # Forscher-Khaki
    # Runde 2 (Sonderlinge)
    "riese":    ("#f0a080", "#b4583a", "#682c1c"),   # Terrakotta
    "flitzer":  ("#fff29a", "#f4d238", "#a8861a"),   # Zitronengelb
    "knirps":   ("#ffd2e6", "#f4a2c8", "#b45a86"),   # Zuckerrosa
    "dicker":   ("#ffd8b8", "#f2aa7e", "#b06444"),   # Pfirsich
    "jaeger":   ("#e48a8a", "#a8343e", "#5c1622"),   # Jäger-Weinrot
    # Tiefen-Krümel
    "kristall": ("#d8deff", "#98a6f0", "#5462b4"),   # Kristall-Lavendelblau
    "glut":     ("#7a6260", "#4a3836", "#241818"),   # Holzkohle (Glut-Risse leuchten)
    "lanze":    ("#c8d2e2", "#8a96ac", "#4e5870"),   # Stahl
    "stern":    ("#a6a0ff", "#5a4ad2", "#2c2280"),   # Nacht-Indigo
    "schatten": ("#6a5a90", "#3a2e58", "#1a142c"),   # Schatten
    # Leben & Glück
    "pilz":     ("#fff2da", "#e6cfa4", "#a48a62"),   # Pilz-Creme (roter Hut)
    "imker":    ("#ffd88a", "#f0a828", "#9a6210"),   # Honig (schwarze Streifen)
    "spiegel":  ("#ffffff", "#ccd6ea", "#8492b0"),   # Silber
    "flausch":  ("#ffffff", "#e8eef8", "#a8b4c8"),   # Schnee
}
SKIP = {"glieder"}  # bewusst unheimlich, bleibt wie er ist


def _hsv(c):
    return colorsys.rgb_to_hsv(c[0] / 255, c[1] / 255, c[2] / 255)


def _lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def body_colors(img, keep=frozenset(), pearl=False):
    """Hauptfarbe (häufigste ohne Umriss, untere Hälfte jedes Bilds) und alle Körper-Töne derselben Farbe.
    keep = Farben, die nicht zum Teig gehören (Hut/Werkzeug: stehen in normaler und Glanz-Fassung gleich)."""
    cnt = {}
    for p in img.getdata():
        if p[3] == 255 and p != OUT:
            cnt[p] = cnt.get(p, 0) + 1
    low = {}
    W, H = img.size
    px = img.load()
    for y in range(H // 2, H):
        for x in range(W):
            p = px[x, y]
            if p[3] == 255 and p != OUT:
                low[p] = low.get(p, 0) + 1
    mid = max(low, key=low.get)
    h0, s0, v0 = _hsv(mid)
    body = set()
    for c, n in cnt.items():
        if c in keep:
            continue
        h, s, v = _hsv(c)
        dh = min(abs(h - h0), 1 - abs(h - h0))
        # graue Teige: Farbton zählt kaum, dann nur Sättigung nah dran
        same = (dh < 0.06 or (s0 < .12 and s < .16) or (s0 < .3 and s < .1)) and abs(s - s0) < 0.3
        if pearl and s < .12 and v > .8:
            same = True  # Perlmutt-Glanz der alten Glanz-Fassung (fast weiß)
        if same and n >= 12:
            body.add(c)
    body.add(mid)
    return mid, body


def ramp_map(mid, body, cols):
    hi, md, lo = (hexc(c) for c in cols)
    lm = _lum(mid)
    lums = [_lum(c) for c in body]
    top, bot = max(lums), min(lums)
    out = {}
    for c in body:
        l = _lum(c)
        if l >= lm:
            t = (l - lm) / max(1, top - lm)
            n = mixc(md, hi, min(1, t))
        else:
            t = (lm - l) / max(1, lm - bot)
            # tiefster Schatten geht leicht Richtung Umriss, wie im Original
            n = mixc(md, lo, min(1, t)) if t <= .8 else mixc(lo, OUT, (t - .8) * 1.6)
        out[c] = n[:3] + (c[3],)
    out[mid] = md[:3] + (255,)
    return out


def recolor(sheet, cols, keep=frozenset(), pearl=False):
    img, fw, fh, anims = sheet
    mid, body = body_colors(img, keep, pearl)
    cmap = ramp_map(mid, body, cols)
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            p = px[x, y]
            if p[3] and (p[0], p[1], p[2], 255) in cmap:
                n = cmap[(p[0], p[1], p[2], 255)]
                px[x, y] = n[:3] + (p[3],)
    return (out, fw, fh, anims), cmap


# ---------------------------------------------------------------- Merkmale je Art
def _body_box(f, cmap_vals):
    """Rechteck der Körper-Pixel (neue Teig-Farben) in einem Bild."""
    W, H = f.size
    px = f.load()
    pts = [(x, y) for y in range(H) for x in range(W) if px[x, y][3] and px[x, y][:3] in cmap_vals]
    if not pts:
        return None
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys), set(pts)


def mark(sheet, cmap, fn):
    img, fw, fh, anims = sheet
    vals = {c[:3] for c in cmap.values()}
    frames = []
    for f in frames_of(img, fw):
        g = f.copy()
        bb = _body_box(g, vals)
        if bb:
            fn(g, bb)
        frames.append(g)
    return (strip(frames), fw, fh, anims)


def stripes(col):
    """Zwei dunkle Querstreifen über den unteren Bauch (Biene)."""
    c = hexc(col)

    def fn(g, bb):
        x0, y0, x1, y1, pts = bb
        h = y1 - y0 + 1
        if h < 6:
            return
        px = g.load()
        for yy in (y0 + h * 5 // 10, y0 + h * 8 // 10):
            for x in range(x0, x1 + 1):
                if (x, yy) in pts:
                    px[x, yy] = c
    return fn


def cracks(hot, warm):
    """Glühende Risse im Holzkohle-Körper (Glut)."""
    H1, H2 = hexc(hot), hexc(warm)

    def fn(g, bb):
        x0, y0, x1, y1, pts = bb
        px = g.load()
        w, h = x1 - x0 + 1, y1 - y0 + 1
        if h < 5:
            return
        cx = (x0 + x1) // 2
        # Riss links unten (zickzack) und rechts mittig, Augenhöhe frei lassen
        path = [(x0 + 1, y0 + h * 6 // 10), (x0 + 2, y0 + h * 7 // 10), (x0 + 2, y0 + h * 8 // 10), (x0 + 3, y0 + h * 9 // 10),
                (x1 - 1, y0 + h * 5 // 10), (x1 - 2, y0 + h * 6 // 10), (cx + 1, y1 - 1), (cx, y1 - 1)]
        for i, p in enumerate(path):
            if p in pts:
                px[p] = H1 if i % 3 == 0 else H2
    return fn


def nose(col):
    """Rosa Maulwurf-Nase vorn (Blickrichtung rechts), knapp unter Augenhöhe."""
    c = hexc(col)
    hi = mixc(c, (255, 255, 255, 255), .45)

    def fn(g, bb):
        x0, y0, x1, y1, pts = bb
        h = y1 - y0 + 1
        if h < 6:
            return
        y = y0 + h * 6 // 10
        px = g.load()
        for x in range(x1, x0, -1):
            if (x, y) in pts:
                px[x, y] = c
                if (x, y - 1) in pts:
                    px[x, y - 1] = hi
                break
    return fn


def belly(col):
    """Heller Bauch-Fleck (Sammler-Latz, Flausch-Bauch …): zwei Zeilen unten Mitte."""
    c = hexc(col)

    def fn(g, bb):
        x0, y0, x1, y1, pts = bb
        h = y1 - y0 + 1
        if h < 6:
            return
        cx = (x0 + x1) / 2
        px = g.load()
        for yy, half in ((y1 - 2, 1.5), (y1 - 1, 1)):
            for x in range(round(cx - half), round(cx + half) + 1):
                if (x, yy) in pts and (x - 1, yy) in pts and (x + 1, yy) in pts:
                    px[x, yy] = c
    return fn


def spots(col):
    """Ein paar Tupfen (Glück: Glitzerpunkte; Knirps: Sommersprossen)."""
    c = hexc(col)

    def fn(g, bb):
        x0, y0, x1, y1, pts = bb
        h = y1 - y0 + 1
        if h < 6:
            return
        px = g.load()
        for (fx, fy) in ((.22, .78), (.78, .72), (.5, .9)):
            p = (round(x0 + fx * (x1 - x0)), round(y0 + fy * (y1 - y0)))
            if p in pts:
                px[p] = c
    return fn


MARKS = {
    "krumel": spots("#5a2e16"),  # Schoko-Stückchen: der Keks
    "dicker": belly("#fff0e2"),
    "imker": stripes("#3a2414"),
    "glut": cracks("#ffd070", "#ff7a2a"),
    "maulwurf": nose("#ff8fb0"),
    "sammler": belly("#d8fff0"),
    "glueck": spots("#fff6a0"),
    "stern": spots("#fff2b0"),
    "trommler": belly("#ffd6e8"),
}


def shiny_cols(cols):
    """Glanz-Fassung derselben Farbe: heller und mit mehr Glanz, aber klar die Art (früher wurden alle perlweiß)."""
    hi, md, lo = (hexc(c) for c in cols)
    W = (255, 255, 255, 255)
    h = mixc(hi, W, .12)
    m = mixc(md, hi, .15)
    l = mixc(lo, md, .1)
    return tuple("#%02x%02x%02x" % c[:3] for c in (h, m, l))


def glint(sheet, cmap):
    """Ein weißer Glanzpunkt oben links im Körper, der je Bild ein Stück wandert (Shiny)."""
    vals = {c[:3] for c in cmap.values()}
    img, fw, fh, anims = sheet
    frames = []
    for n, f in enumerate(frames_of(img, fw)):
        g = f.copy()
        bb = _body_box(g, vals)
        if bb:
            x0, y0, x1, y1, pts = bb
            px = g.load()
            cand = sorted(pts, key=lambda p: (p[0] - x0) + (p[1] - y0))[:6]
            if cand:
                p = cand[(n * 2) % len(cand)]
                px[p] = (255, 255, 255, px[p][3])
        frames.append(g)
    return (strip(frames), fw, fh, anims)


def _counts(img):
    c = {}
    for p in img.getdata():
        if p[3] == 255 and p != OUT:
            c[p] = c.get(p, 0) + 1
    return c


def _common(a, b):
    """Farben, die in beiden Fassungen etwa gleich oft vorkommen: Hut, Werkzeug, Augen.
    Der Teig unterscheidet sich (Glanz = Perlmutt), auch wenn ein Ton wie Weiß zufällig in beiden steht."""
    ca, cb = _counts(a), _counts(b)
    return frozenset(c for c in ca.keys() & cb.keys() if max(ca[c], cb[c]) < 2.5 * min(ca[c], cb[c]))


def add_ikon(sheets):
    orig = {n: sh[0] for n, sh in sheets.items() if n.startswith("krumel")}
    for name in list(sheets):
        if not name.startswith("krumel") or "_skin_" in name:
            continue
        shiny = name.endswith("_shiny")
        base = name[:-len("_shiny")] if shiny else name
        kind = "krumel" if base == "krumel" else base[len("krumel_"):]
        if kind in SKIP or kind not in COLORS:
            continue
        cols = shiny_cols(COLORS[kind]) if shiny else COLORS[kind]
        other = orig.get(base if shiny else base + "_shiny")
        sheet, cmap = recolor(sheets[name], cols, _common(orig[name], other) if other else frozenset(), pearl=shiny)
        if shiny:
            sheet = glint(sheet, cmap)
        if kind in MARKS:
            sheet = mark(sheet, cmap, MARKS[kind])
        sheets[name] = sheet
