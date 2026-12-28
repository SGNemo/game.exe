"""Runde 49: Gem-Skins des Grund-Krümels bekommen ihre Körperfarbe zurück.

Seit der neuen Teig-Farbe (0.10.215) fand `skin_sheet` (sprites_round7) die alten Teig-Töne nicht mehr: jeder gekaufte
Skin war nur noch ein normaler Krümel mit Hut. Hier werden die Teig-Töne der fertigen Bilder (nach Gesichtern und
Ruhe-Bildern) auf die Farbleiter des Skins gelegt. Gesicht, Hut, Werkzeug und Umriss bleiben.
"""
from mal47 import OUT, hx, hsh

TEIG = ["#f2dcc9", "#f2c48a", "#dfaa6e", "#dca569", "#d19659", "#c98a4c"]
RAND = {hx(c) for c in ("#6c3f23", "#613922", "#5a2e16")}
# Leiter je Skin passend zu TEIG: Glanz, hell, mittel, mittel, Übergang, Schatten
SKINS = {
    "mint": ("#effff6", "#b4f8d6", "#7fe6b4", "#76dcaa", "#55c291", "#3aa27a"),
    "rosa": ("#fff2f8", "#ffc8e2", "#ff9fce", "#f593c4", "#de76ae", "#c25c98"),
    "blau": ("#e6ecff", "#a8baff", "#7a94fa", "#718aee", "#566cd4", "#4252b4"),
    "schoko": ("#c89468", "#96623c", "#744628", "#6e4226", "#59331c", "#462614"),
    "frost": ("#ffffff", "#e8faff", "#c2ecfa", "#b6e4f4", "#96cce4", "#78b2d0"),
    "lava": ("#fff0b0", "#ffb45a", "#ff7a34", "#f46c2e", "#d24a24", "#aa301c"),
    "schatten": ("#7a689c", "#54427a", "#3c2c5e", "#372858", "#2c1f48", "#221638"),
    "gold": ("#fffbe0", "#ffeb8c", "#fbd052", "#f4c648", "#dca630", "#ba821e"),
    "neon": ("#fbe4ff", "#ecaaff", "#d078fa", "#c66cf0", "#a64cd6", "#8234b2"),
    "disco": ("#fff0fa", "#ffb8e2", "#fa84ca", "#f07ac0", "#d05aa8", "#ac4090"),
}
BUNT = [("#ffd0cc", "#ffa49c", "#f87c78", "#ee726e", "#da5c5c", "#be484c"), ("#ffe4c4", "#ffc890", "#fbaa5e", "#f2a054", "#dc8640", "#bc6c30"),
        ("#fff8cc", "#fdee94", "#f4d85e", "#eacc54", "#d2b040", "#b09030"), ("#dcffd0", "#b2f49e", "#86de76", "#7cd46c", "#60ba56", "#4a9c46"),
        ("#d4f2ff", "#a0defc", "#6ec2f2", "#64b8e8", "#4a9ad0", "#3a7eb2"), ("#ece0ff", "#ceb8ff", "#ae92f6", "#a488ec", "#886cd2", "#6e54b4")]


def add_skins49(sheets):
    von = {hx(c): i for i, c in enumerate(TEIG)}
    for sid in list(SKINS) + ["regenbogen"]:
        name = "krumel_skin_" + sid
        if name not in sheets:
            continue
        img, fw, fh, anims = sheets[name]
        img = img.convert("RGBA")
        q, p = img.copy().load(), img.load()
        leiter = [tuple(hx(c) for c in r) for r in (BUNT if sid == "regenbogen" else [SKINS[sid]])]
        for y in range(img.height):
            for x in range(img.width):
                i = von.get(q[x, y])
                fx = x % fw
                if i is not None:
                    p[x, y] = leiter[(y // 2) % len(leiter)][i]
                    if sid == "schoko" and 0 < i < 5 and hsh(fx // 2, y // 2, 3) < .10 and (fx + y) % 2:
                        p[x, y] = hx("#2e170c")
                    if sid == "disco" and 0 < i < 5 and (fx % 4, y % 4) in ((1, 1), (3, 3)):
                        p[x, y] = hx("#c8f0ff" if y % 8 < 4 else "#fff2b0")
                elif q[x, y] in RAND and y < fh - 4:   # dunkler Teig-Rand am Körper, nicht die Schuhe
                    d = leiter[(y // 2) % len(leiter)][5]
                    p[x, y] = tuple(int(c * .74) for c in d[:3]) + (255,)
                elif sid == "schatten" and q[x, y] == OUT and 0 < fx < fw - 1 and 0 < y < fh - 1:
                    if q[x - 1, y] in von and q[x + 1, y] in von:   # Augen leuchten im Dunkeln
                        p[x, y] = hx("#ecc4ff" if q[x, y - 1] in von else "#b88af0")
        sheets[name] = (img, fw, fh, anims)
