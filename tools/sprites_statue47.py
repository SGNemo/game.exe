"""Runde 47: Krümel-Statue am Schacht (Sheet `kstatue`) und die kleinen Statuen vor der Ruhmeshalle (`fame_statue`).

Vorher war die Statue ein 8 Pixel breites Bild in doppelter Größe (grobe Pixel, flache Farben). Jetzt ist sie im
normalen Raster gezeichnet: gewölbter Körper mit Helm und Spitzhacke auf einem gemauerten Sockel mit Relief-Schild.
"""
from mal47 import OUT, Bild, hsh, hx, ramp, streifen

MAT = {
    "stone": ramp("#2b2740", "#3f3a58", "#565073", "#736c90", "#938bab", "#b4abc6", "#d6cee0"),
    "bronze": ramp("#3a1c1e", "#5a2c22", "#7f4326", "#a75f30", "#c98142", "#e3a765", "#f5d39a"),
    "gold": ramp("#54290f", "#824514", "#b06a1c", "#d6922a", "#efb63e", "#fbd768", "#fff0b4"),
}
SOCKEL = ramp("#201b32", "#302a47", "#433c5e", "#575075", "#6d668c", "#8a82a6", "#aaa2c0")
MOOS = ramp("#1f3b30", "#2f5c3f", "#4a8350", "#78ab62")
HOLZ = ramp("#2f1a18", "#4d2c20", "#70432b", "#94603a", "#b98350")


def kruemel(b, cx, fuss, m, art):
    """Krümel als Standbild, `fuss` = y der Sohlen-Unterkante. Rund 24 breit, 22 hoch."""
    r = MAT[m]
    # Füße
    b.blob(cx - 5, fuss - 1.5, 4.2, 2.6, r, e=2.4, spec=False)
    b.blob(cx + 6, fuss - 1.5, 4.2, 2.6, r, e=2.4, amb=.28, spec=False)
    b.rect(cx - 4, fuss - 5, cx + 4, fuss - 4, r[0])
    # Körper
    b.blob(cx, fuss - 11, 10.5, 8.6, r, e=2.3)
    # Bauch-Falte und Kiesel-Kerben wie bei den Krümeln im Spiel
    for x, y, d in ((-7, -7, 1), (-6, -6, 1), (7, -8, 0), (6, -6, 1), (-2, -5, 1), (2, -4, 0), (8, -11, 1), (-8, -10, 2)):
        b.px(cx + x, fuss + y, r[d])
    # Gesicht wie bei den Krümeln im Spiel: hohe Augen mit Glanzpunkt, Bäckchen, kleines Lächeln
    for ex in (-6, 4):
        b.rect(cx + ex, fuss - 13, cx + ex + 1, fuss - 10, r[0])
        b.px(cx + ex, fuss - 13, r[6])
        b.rect(cx + ex, fuss - 9, cx + ex + 1, fuss - 9, r[5 if ex < 0 else 4])
    for x, d in ((-9, 5), (-8, 5), (7, 4), (8, 3)):
        b.px(cx + x, fuss - 8, r[d])
    b.px(cx - 2, fuss - 9, r[1]); b.px(cx + 1, fuss - 9, r[1])
    b.rect(cx - 1, fuss - 8, cx, fuss - 8, r[0]); b.rect(cx - 1, fuss - 7, cx, fuss - 7, r[5])
    # Helm: Wölbung, Krempe mit Schatten darunter, Rippen, runde Grubenlampe in der Mitte
    b.blob(cx, fuss - 17, 8.8, 4.8, r, e=2.2, spec=False)
    for y in (-21, -20, -19, -18):
        b.px(cx - 6, fuss + y, r[6] if y < -19 else r[5]); b.px(cx - 5, fuss + y, r[3])
        b.px(cx + 5, fuss + y, r[4]); b.px(cx + 6, fuss + y, r[1])
    b.rect(cx - 11, fuss - 16, cx + 10, fuss - 15, r[3])
    b.rect(cx - 11, fuss - 16, cx + 2, fuss - 16, r[5]); b.rect(cx + 3, fuss - 16, cx + 10, fuss - 16, r[4])
    b.rect(cx + 5, fuss - 15, cx + 10, fuss - 15, r[2])
    b.rect(cx - 9, fuss - 14, cx + 8, fuss - 14, r[1])
    lampe = [".0000.", "046640", "065530", "045320", ".0000."]
    b.rows(cx - 3, fuss - 21, lampe, {str(i): r[i] for i in range(7)})
    # linke Hand in der Hüfte
    b.blob(cx - 10, fuss - 8, 2.3, 2.6, r, e=2, spec=False); b.px(cx - 11, fuss - 9, r[5])


def hacke(b, x, unten, m):
    """aufgestellte Spitzhacke neben dem Körper"""
    r = MAT[m]
    for y in range(unten - 22, unten + 1):
        b.px(x, y, r[4] if y % 5 else r[2]); b.px(x + 1, y, r[2] if y % 5 else r[1])
    kopf = ["...55544...", ".566544332.", "5643.21.332", "53...21..22", "4....21...1"]
    b.rows(x - 5, unten - 26, kopf, {str(i): r[i] for i in range(7)})


def sockel(b, cx, boden, m):
    """gemauerter Sockel, 16 hoch: zwei Stufen, Block mit Relief-Schild, Gesims; Moos und Risse"""
    q = SOCKEL
    b.quader(cx - 16, boden - 2, cx + 15, boden, q, base=2, seed=3, tex=.14)
    b.quader(cx - 14, boden - 4, cx + 13, boden - 3, q, base=3, seed=5, tex=.14)
    b.quader(cx - 12, boden - 13, cx + 11, boden - 5, q, base=3, seed=11, tex=.16)
    b.quader(cx - 14, boden - 16, cx + 13, boden - 14, q, base=4, seed=9, tex=.12)
    b.rect(cx - 12, boden - 13, cx + 11, boden - 13, q[1])
    # Fugen in Stufen und Gesims, Riss im Block
    for x in (-8, 1, 9):
        b.px(cx + x, boden - 1, q[0]); b.px(cx + x, boden, q[0]); b.px(cx + x - 3, boden - 3, q[1])
    for x, y in ((-10, -12), (-10, -11), (-9, -10), (-9, -9), (-10, -8), (10, -7), (9, -6)):
        b.px(cx + x, boden + y, q[1])
    # Schild mit Rahmen: gekreuzte Hacken als Relief
    g = MAT["gold" if m == "gold" else "bronze"]
    b.rect(cx - 7, boden - 12, cx + 6, boden - 6, g[0])
    b.rect(cx - 6, boden - 11, cx + 5, boden - 7, g[2])
    b.rect(cx - 7, boden - 12, cx + 5, boden - 12, g[4]); b.rect(cx - 7, boden - 12, cx - 7, boden - 7, g[4])
    b.rows(cx - 3, boden - 11, ["5....5", ".55.5.", "..55..", ".51.5.", "5....5"], {"5": g[5], "1": g[1]})
    for x in (-6, 5):
        b.px(cx + x, boden - 11, g[5]); b.px(cx + x, boden - 7, g[1])
    # Moos wächst links aus den Stufen
    for x, y, t in ((-16, -2, 1), (-15, -3, 2), (-15, -2, 2), (-14, -3, 3), (-13, -3, 1), (-14, -5, 2), (-13, -5, 3), (-12, -5, 1),
                    (-13, -6, 2), (12, -5, 1), (13, -5, 2), (13, -3, 1), (-14, -16, 2), (-13, -16, 3), (-12, -15, 1), (-14, -15, 1), (-13, -14, 1)):
        b.px(cx + x, boden + y, MOOS[t])


def altern(b, m, y0, y1):
    """Material-Spuren: Stein bekommt Flechten, Bronze grüne Patina in den Schatten, Gold bleibt blank"""
    if m == "gold":
        return
    r = MAT[m]
    pat = ramp("#2c5a52", "#458070") if m == "bronze" else ramp("#46603f", "#6a8455")
    for y in range(y0, y1):
        for x in range(b.w):
            c = b.p[x, y] if b.has(x, y) else None
            if 24 <= y <= 32 and 14 <= x <= 29 and b.w > 20:
                continue                           # Gesicht bleibt frei
            if c in (r[2], r[3]) and hsh(x // 2, y // 2, 31) > (.80 if m == "bronze" else .90) and hsh(x, y, 7) > .3:
                b.px(x, y, pat[1] if c == r[3] else pat[0])


def statue(m):
    b = Bild(48, 56)
    boden = 55
    k = Bild(48, 56)
    kruemel(k, 22, boden - 16, m, 0)
    hacke(k, 35, boden - 17, m)
    r = MAT[m]
    k.blob(34, boden - 25, 2.8, 2.6, r, e=2, spec=False); k.px(33, boden - 26, r[5])   # Faust am Stiel
    altern(k, m, 0, 40)
    k.umriss()
    s = Bild(48, 56)
    sockel(s, 24, boden, m)
    s.umriss()
    b.drauf(s, 0, 0); b.drauf(k, 0, 0)
    return b.im


def klein(m, glanz=None):
    """16x24 vor der Ruhmeshalle: derselbe Krümel in klein, von Hand gesetzt"""
    r = MAT[m]
    b = Bild(16, 24)
    pal = {str(i): r[i] for i in range(7)}
    b.rows(2, 5, ["...45543..",
                  "..4566432.",
                  ".445644332",
                  "4555555443",
                  ".311111112",
                  "4406440632",
                  "4404440432",
                  "3444114322",
                  ".34411321.",
                  "..322221..",
                  ".443..332."], pal)
    b.rows(11, 3, ["456.", "3.45", "..32", "..42", "..32", "..42", ".331", "..42", "..32", "..42", "..32", "..42", "..31"], pal)
    altern(b, m, 0, 16)
    b.umriss()
    q = SOCKEL
    s = Bild(16, 24)
    s.quader(1, 21, 14, 22, q, base=3, seed=4, tex=.15)
    s.quader(3, 18, 12, 20, q, base=3, seed=8, tex=.2)
    s.rect(2, 16, 13, 17, q[4]); s.rect(2, 16, 11, 16, q[6]); s.rect(11, 17, 13, 17, q[3])
    g = MAT["gold" if m == "gold" else "bronze"]
    s.rect(6, 19, 9, 19, g[4]); s.px(6, 19, g[5])
    s.px(1, 21, MOOS[2]); s.px(2, 21, MOOS[3]); s.px(3, 20, MOOS[1])
    s.umriss()
    s.drauf(b, 0, 0)
    if glanz is not None:
        x, y = ((4, 9), (6, 6), (9, 8), (11, 12))[glanz]
        if s.has(x, y) and s.p[x, y] != OUT:
            s.px(x, y, r[6])
    return s.im


def add_statue47(sheets):
    fr = [statue(m) for m in MAT]
    sheets["kstatue"] = (streifen(fr), 48, 56, {m: {"frames": [i], "fps": 1} for i, m in enumerate(MAT)})
    _, fw, fh, anims = sheets["fame_statue"]
    sheets["fame_statue"] = (streifen([klein("stone"), klein("bronze")] + [klein("gold", f) for f in range(4)]), fw, fh, anims)
