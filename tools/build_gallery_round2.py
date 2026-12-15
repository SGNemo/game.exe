"""Baut preview/runde2.html: animierte Galerie aller neuen Sprites aus Runde 2."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
man = json.load(open(os.path.join(A, "sprites.json")))
GROUPS = [
    ("Neue Arbeiter", "Riese, Flitzer, Knirps, Dicker und der unheimliche Glieder-Krümel, jeweils normal und shiny.",
     [("krumel_riese", None), ("krumel_flitzer", None), ("krumel_knirps", None), ("krumel_dicker", None),
      ("krumel_glieder", None), ("krumel_glieder_shiny", ["idle", "walk"])]),
    ("Klettern, Sitzen, Strecken für alle", "Jeder alte Krümel kann jetzt an Wänden hochklettern, sich hinsetzen und sich strecken.",
     [(n, ["climb", "sit", "stretch"]) for n in ["krumel", "krumel_bohrer", "krumel_sprenger", "krumel_hammer", "krumel_geist", "krumel_fackler_shiny"]]
     + [("rope", None), ("rope_top", None)]),
    ("Legendäre Dorf-Helden", "Laufen im Dorf herum und geben Boni.", [("hero", None)]),
    ("Häuser zum Stapeln", "Erdgeschoss, beliebig viele Stockwerke, Dach. Sechs Stile, jeweils mit leuchtenden und dunklen Fenstern.",
     [("__houses__", None), ("house_deco", None), ("env", ["build_scaffold"])]),
    ("Untergrund je Tiefe", "Hintergründe für Erde, Lehm, Tropfsteinhöhle, Kristallgrotte, Obsidian und Lava, dazu neue Höhlen-Deko.",
     [("biome_bg", None), ("cave_deco", ["worm", "roots_hang", "clay_pot", "fossil_fish", "stalagmite", "geode", "crystal_cluster", "obsidian_shard", "purple_vent", "mushroom_glow", "bones_pile", "moss_patch", "drip", "lava_pool", "ember_vent"])]),
    ("Plinko und Effekte", "Kugel-Automat für den Auto-Einwurf und eine Druckwelle für Flächenschaden.",
     [("ball_dropper", None), ("fx_shockwave", None)]),
    ("Relikte und Seltenheit", "Zwölf neue Relikte, fünf Seltenheits-Rahmen von gewöhnlich bis legendär, Level-Plaketten.",
     [("__relics__", None), ("badge", None), ("card_frame", None)]),
    ("Upgrade-Icons und Pixel-UI", "Ein Icon pro Upgrade-Art (auch mit Leuchten), pixelige Rahmen, Knöpfe und Balken.",
     [("ui_icons", None), ("ui_small", None), ("ui_frame", None), ("ui_bar", None)]),
    ("Pack aufreißen", "Riss mit Funken, Lasche, Aufleuchten je Seltenheit, Konfetti und Karten-Dreher.",
     [("pack", ["tearline", "flap", "tearline_gold", "tearline_holo", "tearline_moon"]), ("fx_burst", None), ("confetti", None), ("card_flip", None)]),
]
imgs = {}
for name, e in man["sprites"].items():
    imgs[name] = "data:image/png;base64," + base64.b64encode(open(os.path.join(A, e["file"]), "rb").read()).decode()
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("/*MAN*/null", json.dumps(man["sprites"])).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
open(os.path.join(ROOT, "preview", "runde2.html"), "w").write(html)
print("ok", len(html))
