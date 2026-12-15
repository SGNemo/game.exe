"""Baut preview/runde11.html: Galerie Grafik Runde 11 (Nur Optik)."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
S = json.load(open(os.path.join(A, "sprites.json")))["sprites"]


def cycle(src, names, fps=2, last=None):
    """Varianten (fps 0) als langsame Animation zeigen; last = nur die letzten N Frames (die neuen)."""
    key = src + "_" + names[0] + "_v"
    e = dict(S[src])
    e["animations"] = {n: {"frames": S[src]["animations"][n]["frames"][-(last or 99):], "fps": fps} for n in names}
    e["file"] = S[src]["file"]
    S[key] = e
    return key


PK = ["kupfer", "bronze", "holz", "silber", "eisen", "zinn", "gold", "rotgold", "messing", "smaragd", "saphir", "rubin", "amethyst", "kristall", "sternen", "regenbogen", "nebel"]
GROUPS = [
    ("Nagel-Arten je Level", "Lv 1 Nieten, Lv 2 Schrauben und Mutter, Lv 3 gefasste Knöpfe mit Rahmen, Lv 4 Edelsteine mit Schein, Lv 5 lebendige Kristalle, Sterne, Regenbogen und Nebel. Welche Art ein Nagel wird, ist zufällig.",
     [("peg_kind", PK[:9]), ("peg_kind", PK[9:]), ("peg_kind", [k + "_lit" for k in PK])]),
    ("Plinko-Spaß", "Blitz-Nagel, Schatz-Kugel, Kometen-Kugel (normal und heiß), Glücks-Ballon in fünf Farben, Münzstapel über dem Goldfach, Geschenk über dem ?-Fach.",
     [("peg", ["blitz", "blitz_lit", "star", "star_lit"]), ("ball", ["schatz", "komet", "komet_hot"]),
      ("balloon", ["rot", "blau", "gelb", "gruen", "lila"]), ("bin_bonus", ["gold", "mystery"])]),
    ("Neue Icons", "Automatik-Zahnrad und eigene Icons für Sternen-Nägel, Blitz-Nägel, Schatz- und Kometen-Kugeln und die Fächer-Überraschung.",
     [("ui_icons", ["gear", "up_sternpeg", "up_blitzpeg", "up_schatzball", "up_kometball", "up_binevent"]),
      ("ui_icons", ["gear_glow", "up_sternpeg_glow", "up_blitzpeg_glow", "up_schatzball_glow", "up_kometball_glow", "up_binevent_glow"])]),
    ("Regenbogen-Pack", "Eigenes Regenbogen-Bild statt Farbfilter: zu, glänzend, Riss und offen.",
     [("pack", ["closed_regen", "shine_regen", "tearline_regen", "opening_regen", "open_regen"])]),
]
used = {n for _, _, items in GROUPS for n, _ in items}
imgs = {n: "data:image/png;base64," + base64.b64encode(open(os.path.join(A, S[n]["file"]), "rb").read()).decode() for n in used}
S = {n: S[n] for n in used}
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 11").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Nagel-Arten je Level, Plinko-Spaß-Sprites, neue Icons und das Regenbogen-Pack")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
os.makedirs(os.path.join(ROOT, "preview"), exist_ok=True)
open(os.path.join(ROOT, "preview", "runde11.html"), "w").write(html)
print("ok", len(html))
