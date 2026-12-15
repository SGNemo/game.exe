"""Baut preview/runde5.html: animierte Galerie der neuen Sprites aus Runde 5 (Grafik nach Fable)."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
man = json.load(open(os.path.join(A, "sprites.json")))
S = man["sprites"]

# Varianten (fps 0 = Zufall je Block) in der Galerie langsam durchblättern
def cycle(src, names, fps=2):
    key = src + "_varianten"
    e = dict(S[src])
    e["animations"] = {n: {"frames": S[src]["animations"][n]["frames"], "fps": fps} for n in names}
    S[key] = e
    return key

LAYERS = ["grass", "dirt", "loam", "stone", "hardstone", "obsidian", "magma"]
ORES = ["coal", "copper", "iron", "crystal", "gold", "emerald", "stardust", "shard"]
blk = cycle("block", LAYERS + ORES + [o + "_rich" for o in ORES])
zone = cycle("zone_ore", [n for n in S["zone_ore"]["animations"] if "_" not in n])
kinds = cycle("block_kind", ["zaeh", "urgestein", "eisen", "panzer", "glut", "tresor"])
ANIMALS = ["hase", "igel", "maus", "frosch", "fuchs", "kauz", "otter", "kroete", "panda", "axolotl", "drache", "fohlen"]
SKINS = ["mint", "rosa", "blau", "schoko", "frost", "lava", "schatten", "gold", "neon", "disco", "regenbogen"]

GROUPS = [
    ("Klettern am Seil", "Am Seil greifen die Krümel jetzt Hand über Hand nach oben (rope) und hängen in Pausen mit beiden Händen dran (rope_idle). Gilt für alle Krümel-Arten.",
     [(n, ["rope", "rope_idle"]) for n in ["krumel", "krumel_hammer", "krumel_bohrer", "krumel_riese", "krumel_knirps",
                                           "krumel_dicker", "krumel_flitzer", "krumel_jaeger", "krumel_glieder", "krumel_shiny"]]),
    ("Mehr Block-Varianten", "Jede Erdschicht hat jetzt 10 statt 6 Bilder (Blumen, Pilze, Quarz, Ammonit, Geode, Glut-Taschen ...), jedes Erz 4 und jedes Zonen-Erz 3. Im Spiel bekommt jeder Block zufällig eins davon.",
     [(blk, None), (zone, None)]),
    ("Neue Block-Arten", "Zäher Brocken, Urgestein mit Runen, Eisenfels, Kristallpanzer, Glutkern und Tresor, dazu Kette mit Schloss für gesperrte Blöcke und ein Schlüssel für den Glücksautomaten.",
     [(kinds, None), ("block_kind", ["lock"]), ("slot_symbols", ["key"])]),
    ("Tiergarten-Tiere", "Alle 12 Tiere mit Stehen, Laufen und Freuen (Augen zu, Herzchen).",
     [("animal", [a + s for s in ("_idle", "_walk", "_happy")]) for a in ANIMALS]),
    ("Käfige und Tiergarten", "Käfig im Gestein, Käfig mit Schloss (rüttelt), Zaun, Tor, Schild, Teich, Futterkrippe, Heuballen und Herz.",
     [("cage", None), ("zoo_props", None), ("zoo_heart", None)]),
    ("Expedition", "Abgrund mit Felskante, Hängebrücke, Gerüst im Bau, Nebel über unerforschten Stollen, geortete Fundstelle, Scanner-Welle, Förderkorb mit Umlenkrad und Zahnrad.",
     [("expedition", None), ("chasm", None)]),
    ("Gem-Skins", "Echte Skins statt Einfärben: neue Farben plus Hut oder Kostüm (Minzblatt, Schleife, Mütze, Sahnehaube, Eiskrone, Flammenhaar, Kapuze, Krone, Antenne, Discokugel, Regenbogen).",
     [("krumel_skin_" + s, ["idle", "walk", "mine", "cheer", "rope"]) for s in SKINS]),
]
imgs = {}
for name, e in S.items():
    imgs[name] = "data:image/png;base64," + base64.b64encode(open(os.path.join(A, e["file"]), "rb").read()).decode()
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 5").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Seil-Klettern, Block-Varianten, neue Block-Arten, Tiergarten-Tiere, Expedition und Gem-Skins")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
open(os.path.join(ROOT, "preview", "runde5.html"), "w").write(html)
print("ok", len(html))
