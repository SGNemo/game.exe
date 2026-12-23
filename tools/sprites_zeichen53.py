"""Runde 53 (Paket 5 "Icons und Zeichen", Wunsch der Person: Stil überall gleich):
`zeichen` (9x9): Pixel-Zeichen statt Schriftzeichen in Fenstern (Stern, Herz, Note, Schloss, Schließen-Kreuz,
    Haken, Funke, Splitter, Zahnrad, Mond, Raute, Geschenk, Verbot, Pfeile). Gleiche Größe wie die Pixel der Schrift
    (im Spiel 2 x UI-Faktor), dunkler Rand, Licht oben links.
`rad_zeichen` (24x24): Felder des Glücksrads ohne Los-Bild (Nochmal, x2, Kuchen-Rausch), vorher 2-fach grob im Code,
    dazu größere Münzen und Schlüssel (die Los-Bilder sind im Rad zu klein).
`ultra_icons` (26x26): Bilder der Karten im Ultra-Laden (Maßstab Stollenkarte `karte_icon`).
Ausführen: `python3 tools/sprites_zeichen53.py --schreiben` erneuert nur diese drei Sheets.
"""
import math

from mal47 import OUT, Bild, hsh, ramp, streifen

GOLD = ramp("#4a240c", "#84491a", "#bc7c22", "#e4ae38", "#f8d666", "#fff4bc")
HOLZ = ramp("#24120e", "#462416", "#6c3c20", "#94582e", "#ba7c42", "#d8a468")
STEIN = ramp("#1c1a2c", "#322e48", "#4c4866", "#6c6886", "#908ca6", "#b8b4c8")
METALL = ramp("#2a2636", "#4c4860", "#74728c", "#a09eb4", "#ccccd8", "#eeeef4")
LILA = ramp("#22123e", "#40206a", "#663a9a", "#925cc8", "#bc8eea", "#e6ccfc")
ROT = ramp("#380e18", "#661a22", "#9a2c2c", "#c84a38", "#e87a50", "#fcb482")
ROSA = ramp("#3a1230", "#6a2048", "#a83a6a", "#d8628e", "#f294b4", "#ffd0de")
GRUEN = ramp("#0e2a1c", "#1a4a2a", "#2e7a3a", "#4ea84a", "#84d064", "#c8f09a")
CREME = ramp("#3a2a38", "#6a5a6a", "#9a8c96", "#c8bcc0", "#e8dccc", "#fff2c8")
BLAU = ramp("#141e3a", "#22346a", "#3a5a9a", "#5a8ccc", "#8cc0ec", "#d0ecff")
ORANGE = ramp("#3a1408", "#6e2810", "#a8481c", "#dc7030", "#ff9a5a", "#ffd0a0")
TUERKIS = ramp("#0c2a2c", "#124c4c", "#1c7670", "#32a092", "#62ccb4", "#b0f0dc")
ULTRA = ramp("#0c2236", "#14405a", "#1f6a86", "#3aa0b4", "#72d0dc", "#b6f0ff")
PAPIER = ramp("#4a3220", "#80603c", "#b08c5a", "#d4b47e", "#eed8a6", "#fcf0cc")


# ------------------------------------------------------------------ kleine Zeichen (9x9)
def z(zeilen, r, extra=None):
    """Zeichen-Karte 7x7 mitten im 9x9-Bild; Ziffern = Ton der Leiter r, Buchstaben aus extra; Rand automatisch"""
    b = Bild(9, 9)
    pal = {str(i): c for i, c in enumerate(r)}
    pal.update(extra or {})
    h = len(zeilen)
    b.rows(1, 1 + (7 - h) // 2, zeilen, pal)
    b.umriss()
    return b.im


STERN = ["...5...", "..554..", "5554443", ".54443.", "..443..", ".43.32.", ".3...2."]


def zeichen():
    k = {}
    k["stern"] = z(STERN, GOLD)
    k["stern_leer"] = z([r.replace("5", "3").replace("4", "2").replace("3", "2").replace("2", "1") if False else r for r in STERN],
                        [STEIN[0], STEIN[1], STEIN[2], STEIN[2], STEIN[3], STEIN[3]])
    k["herz"] = z([".55.44.", "5554443", "5544443", ".44433.", "..433..", "...3..."], ROSA,
                  {"w": ROSA[5]})
    k["note"] = z(["....55.", "....545", "....4.3", "....4..", ".554...", "5543...", ".43...."], BLAU)
    k["schloss"] = z(["..mmm..", ".m...m.", ".m...n.", "5554443", "554o443", "5544433", ".44332."], GOLD,
                     {"m": METALL[4], "n": METALL[2], "o": OUT})
    k["kreuz"] = z(["55...43", ".55.43.", "..543..", "..443..", ".44.32.", "43...22"], CREME)
    k["haken"] = z(["......5", ".....54", "5...54.", "55.54..", ".5543..", "..43..."], GRUEN)
    k["funke"] = z(["...5...", "...5...", "..545..", "5554433", "..443..", "...3...", "...3..."], CREME)
    k["splitter"] = z(["...5..", "..554.", ".5543.", "55443.", ".4432.", "..32..", "...2.."], ORANGE)
    k["zahnrad"] = z(["...5...", ".55443.", ".5...3.", "55...32", ".4...3.", ".44332.", "...3..."], METALL)
    k["mond"] = z(["..554..", ".554...", "554....", "554....", "5543...", ".54433.", "..433.."], GOLD)
    k["raute"] = z(["...5...", "..554..", ".55443.", "5544433", ".44433.", "..433..", "...3..."], GOLD)
    k["geschenk"] = z([".g...g.", "..g.g..", "5554443", "gggGggg", "554G433", "544G333", "443G322"], ROT,
                      {"g": GOLD[4], "G": GOLD[3]})
    k["verbot"] = z(["..544..", ".5...3.", "5...4.3", "5..4..3", "5.4...3", ".4...3.", "..433.."], ROT)
    k["pfeil_r"] = z(["5......", "554....", "55544..", "5554443", "55433..", "543....", "3......"], CREME)
    k["pfeil_l"] = z([r[::-1] for r in ["3......", "433....", "44433..", "5444433", "55433..", "543....", "3......"]], CREME)
    return k


# ------------------------------------------------------------------ Glücksrad-Felder (24x24)
def nochmal():
    """runder Pfeil: Ring mit Lücke oben rechts und Pfeilspitze"""
    b = Bild(24, 24)
    cx, cy = 11.5, 12.5
    for y in range(24):
        for x in range(24):
            dx, dy = x + .5 - cx, y + .5 - cy
            d = math.hypot(dx, dy)
            a = (math.degrees(math.atan2(dx, -dy)) + 360) % 360   # 0 = oben, im Uhrzeigersinn
            if 4.4 <= d <= 8.2 and not (20 < a < 70):
                lit = -(dx * .55 + dy * .75) / max(1, d)            # Licht oben links
                rim = (d - 4.4) / 3.8                                # außen heller
                v = 2.6 + lit * 1.6 + (rim - .5) * .9
                if hsh(x, y, 4) > .9:
                    v -= .6
                b.px(x, y, TUERKIS[max(1, min(5, round(v)))])
    # Pfeilspitze am Ende (bei ~62 Grad) zeigt im Uhrzeigersinn weiter
    tip = ["3.....", "43....", "5433..", "55443.", "555443", "55443.", "5433..", "43....", "3....."]
    b.rows(12, 2, tip, {str(i): c for i, c in enumerate(TUERKIS)})
    b.umriss()
    return b.im


def doppelt():
    """x2 in warmem Creme, dicke Pixel-Ziffern mit Licht"""
    b = Bild(24, 24)
    x_ = ["55...44", "555.444", ".55444.", "..544..", ".44433.", "444.333", "44...33"]
    zw = ["..5554..", ".554444.", "554..443", ".....443", "...4443.", "..4443..", ".443....", "44433332", "44433332"]
    pal = {str(i): c for i, c in enumerate(CREME)}
    b.rows(2, 10, x_, pal)
    b.rows(11, 6, zw, {str(i): c for i, c in enumerate(GOLD)})
    b.umriss()
    return b.im


def kuchen():
    """Kuchenstück mit Sahne, Füllung und Kirsche"""
    b = Bild(24, 24)
    for y in range(9, 20):                       # Teig mit Licht von links
        for x in range(4, 21):
            t = (x - 4) / 16
            i = 4 if t < .2 else 3 if t < .7 else 2
            if y >= 18:
                i -= 1
            if hsh(x, y, 3) > .88:
                i -= 1
            b.px(x, y, PAPIER[max(0, i)])
    for x in range(4, 21):                       # Füllung (Marmelade)
        b.px(x, 13, ROT[3 if x < 12 else 2]); b.px(x, 14, ROT[2 if x < 16 else 1])
    for x in range(3, 22):                       # Sahne oben, tropft an der Kante
        b.px(x, 8, CREME[5 if x < 10 else 4]); b.px(x, 9, CREME[4 if x < 14 else 3])
        if x % 4 == 1:
            b.px(x, 10, CREME[3]); b.px(x, 11, CREME[2])
    for x in range(5, 20):
        b.px(x, 7, CREME[5 if x < 12 else 4])
    b.blob(12.5, 4.5, 2.6, 2.6, ROT)              # Kirsche
    b.px(13, 1, GRUEN[3]); b.px(14, 0, GRUEN[4])
    for x in range(4, 21):                        # Teller
        b.px(x, 20, STEIN[4] if x < 12 else STEIN[3])
    b.umriss()
    return b.im


def muenzen():
    """Automaten-Münzen: kleiner Stapel und eine große Münze vorn mit geprägtem Stern"""
    b = Bild(24, 24)
    for i, y in enumerate((20, 17, 14)):          # Stapel rechts: Münzen von der Seite, dunkle Fuge dazwischen
        for x in range(13, 23):
            t = (x - 13) / 9
            b.px(x, y, GOLD[5 if t < .2 else 4 if t < .6 else 3])
            b.px(x, y + 1, GOLD[3 if t < .5 else 2])
            b.px(x, y + 2, GOLD[1] if (x + i) % 2 else GOLD[2])   # Riffelung
    b.umriss()
    b.blob(9.5, 11.5, 7.4, 7.4, GOLD)             # große Münze vorn
    for yy in range(3, 21):
        for xx in range(1, 19):
            d = math.hypot(xx - 9.5, yy - 11.5)
            if 5.2 <= d < 6.1:                    # geprägter Ring: oben links Schatten, unten rechts Licht
                b.px(xx, yy, GOLD[2] if xx + yy < 21 else GOLD[5])
    star = ["...1...", "...41..", "1144411", ".14441.", "..141..", ".14.41.", ".1...1."]
    b.rows(6, 8, star, {"1": GOLD[1], "4": GOLD[5]})
    b.px(5, 6, GOLD[5]); b.px(6, 5, GOLD[5])      # Glanz oben links
    b.umriss()
    return b.im


def schluessel():
    """großer goldener Schlüssel, schräg, mit Ring und Bart"""
    b = Bild(24, 24)
    b.blob(7.5, 7.5, 5.6, 5.6, GOLD)              # Ring
    for yy in range(3, 13):                       # Loch im Ring
        for xx in range(3, 13):
            d = math.hypot(xx - 7.5, yy - 7.5)
            if d < 2.3:
                b.p[xx, yy] = (0, 0, 0, 0)
            elif d < 3.2:
                b.px(xx, yy, GOLD[2] if xx + yy < 15 else GOLD[4])
    for k in range(0, 11):                        # Schaft schräg nach rechts unten, zwei Pixel dick
        x, y = 11 + k, 11 + k
        b.px(x, y, GOLD[4]); b.px(x + 1, y, GOLD[3]); b.px(x, y + 1, GOLD[2])
    for x, y in ((17, 16), (18, 15), (18, 16), (20, 18), (21, 17), (21, 18)):   # Bart quer zum Schaft
        b.px(x, y, GOLD[3])
    b.px(4, 4, GOLD[5]); b.px(5, 3, GOLD[5]); b.px(3, 5, GOLD[5])
    b.umriss()
    return b.im


# ------------------------------------------------------------------ Ultra-Laden (26x26)
def funkeln(b, pts, r=ULTRA):
    for x, y in pts:
        b.px(x, y, r[5]); b.px(x - 1, y, r[4]); b.px(x + 1, y, r[4]); b.px(x, y - 1, r[4]); b.px(x, y + 1, r[4])


def u_dmg():
    """Ultra-Kraft: Spitzhacke mit leuchtender Klinge"""
    b = Bild(26, 26)
    for i in range(17):                           # Stiel schräg
        x, y = 6 + i, 22 - i
        if 7 <= y <= 22:
            b.px(x, y, HOLZ[4 if i % 5 else 3]); b.px(x + 1, y, HOLZ[2]); b.px(x, y + 1, HOLZ[1])
    for i in range(-8, 9):                        # gebogene Klinge
        x = 15 + i
        y = 7 + round((i / 8) ** 2 * 5) - (1 if abs(i) < 2 else 0)
        t = (i + 8) / 16
        top = ULTRA[5] if t < .35 else ULTRA[4]
        b.px(x, y - 1, top); b.px(x, y, ULTRA[3] if t < .6 else ULTRA[2]); b.px(x, y + 1, ULTRA[1])
        if abs(i) > 6:
            b.px(x, y + 2, ULTRA[1])
    b.quader(14, 5, 17, 9, METALL, base=3, seed=4)  # Kopf-Hülse
    b.umriss()
    funkeln(b, [(4, 6), (22, 3), (21, 17)])
    return b.im


def u_val():
    """Ultra-Glanz: geschliffener Edelstein mit Facetten"""
    b = Bild(26, 26)
    top, mid, bot, cx = 6, 11, 22, 12.5
    for y in range(top, bot + 1):
        half = 4 + (y - top) * 1.3 if y <= mid else 10.5 * (bot - y) / (bot - mid)
        for x in range(int(cx - half), int(cx + half) + 1):
            dx = x + .5 - cx
            if y <= mid:                             # Krone: drei Facetten
                i = 5 if dx < -half * .4 else 4 if dx < half * .35 else 3
                if y == mid:
                    i -= 2
            else:                                    # Pavillon: Facetten laufen zur Spitze
                i = 4 if dx < -2 else 3 if dx < 2 else 2
                if (x * 3 + y) % 7 == 0:
                    i -= 1
            b.px(x, y, ULTRA[max(0, i)])
    for x in range(int(cx - 2), int(cx + 3)):
        b.px(x, top, ULTRA[5])
    b.umriss()
    funkeln(b, [(5, 5), (21, 9), (19, 20)])
    return b.im


def u_shiny():
    """Shiny-Magnet: Hufeisen-Magnet zieht rosa Glitzer an"""
    b = Bild(26, 26)
    cx, cy = 12.5, 11.5
    for y in range(26):
        for x in range(26):
            dx, dy = x + .5 - cx, y + .5 - cy
            d = math.hypot(dx, dy)
            if 4 <= d <= 8.6 and (dy < 0 or abs(dx) >= 4):
                if dy > 0 and y > 19:
                    continue
                lit = -(dx * .55 + dy * .7) / max(1, d)
                v = 2.8 + lit * 1.8 + (hsh(x, y, 2) > .9) * -.7
                b.px(x, y, ROT[max(1, min(5, round(v)))])
    for y in range(17, 21):                        # Polschuhe aus Metall
        for x in list(range(4, 9)) + list(range(17, 22)):
            b.px(x, y, METALL[4 if x in (4, 17) or y == 17 else 3 if x < 8 or 17 < x < 21 else 2])
    b.umriss()
    funkeln(b, [(12, 21), (8, 24), (17, 23)], ROSA)
    return b.im


def u_pack():
    """Ultra-Packs: Karten-Pack mit türkisem Plus"""
    b = Bild(26, 26)
    b.quader(5, 3, 18, 22, LILA, base=3, seed=6)
    for x in range(5, 19):                         # Folien-Zacken oben/unten
        if x % 2:
            b.px(x, 2, LILA[4]); b.px(x, 23, LILA[1])
    for y in range(8, 12):                         # Band
        for x in range(6, 18):
            b.px(x, y, GOLD[4 if y == 8 else 3 if x < 13 else 2])
    b.blob(11.5, 16, 3.2, 3.2, LILA, spec=False)
    b.px(11, 15, LILA[5])
    b.umriss()
    plus = ["..55..", "..54..", "555443", "554433", "..43..", "..32.."]
    pb = Bild(26, 26)
    pb.rows(17, 15, plus, {str(i): c for i, c in enumerate(ULTRA)})
    pb.umriss()
    b.drauf(pb, 0, 0)
    funkeln(b, [(22, 4)])
    return b.im


def sheet(bilder, w, h):
    return (streifen(list(bilder.values())), w, h, {k: {"frames": [i], "fps": 0} for i, k in enumerate(bilder)})


def add_zeichen53(sheets):
    sheets["zeichen"] = sheet(zeichen(), 9, 9)
    sheets["rad_zeichen"] = sheet({"again": nochmal(), "double": doppelt(), "rush": kuchen(), "coins": muenzen(), "key": schluessel()}, 24, 24)
    sheets["ultra_icons"] = sheet({"u_dmg": u_dmg(), "u_val": u_val(), "u_shiny": u_shiny(), "u_pack": u_pack()}, 26, 26)


if __name__ == "__main__":
    import json
    import os
    import sys
    sh = {}
    add_zeichen53(sh)
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    if "--schreiben" in sys.argv:
        path = os.path.join(root, "sprites.json")
        man = json.load(open(path))
        for name, (img, fw, fh, anims) in sh.items():
            img.save(os.path.join(root, "sprites", f"{name}.png"))
            man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh,
                                    "frames": img.width // fw, "animations": anims}
        with open(path, "w") as f:
            json.dump(man, f, indent=2)
            f.write("\n")
    else:
        out = sys.argv[1] if len(sys.argv) > 1 else "/tmp/zeichen53.png"
        from PIL import Image
        ims = [v[0] for v in sh.values()]
        W = max(i.width for i in ims)
        H = sum(i.height + 2 for i in ims)
        c = Image.new("RGBA", (W, H), (30, 22, 46, 255))
        y = 0
        for i in ims:
            c.alpha_composite(i, (0, y)); y += i.height + 2
        c.resize((W * 6, H * 6), Image.NEAREST).save(out)
