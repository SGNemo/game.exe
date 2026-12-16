"""Baut preview/runde3.html: animierte Galerie aller neuen Sprites aus Runde 3."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
man = json.load(open(os.path.join(A, "sprites.json")))
GROUPS = [
    ("Füße für alle Arbeiter", "Jeder Krümel steht jetzt auf zwei kleinen Schuhen, beim Laufen trippeln sie gegenläufig.",
     [(n, ["idle", "walk", "mine", "cheer"]) for n in ["krumel", "krumel_bohrer", "krumel_riese", "krumel_dicker",
                                                          "krumel_flitzer", "krumel_knirps", "krumel_sammler_shiny"]]),
    ("Holz und Bauen", "Höhlenbäume zum Fällen, Baumstumpf, Holzscheit, Leiter, Brücke, Glibber-Trampolin und Markier-Fähnchen.",
     [("cave_tree", None), ("wood", None), ("build", None), ("mark", None)]),
    ("Unabbaubarer Fels", "Sehr dunkle, kantige Platten ohne Risse und Erze, nahtlos kachelbar, für enge Gänge im Feld.",
     [("bedrock", ["rock_a", "rock_b", "rock_c", "rock_d"])]),
    ("Monster", "Cozy statt gruselig: Glibber, Lehmwurm, Fledermaus, Kristallkrabbe, Steinkäfer und Lava-Schnecke.",
     [("monster_" + k, None) for k in ["schleim", "wurm", "fledermaus", "krabbe", "kaefer", "schnecke"]]
     + [("item_glibber", None)]),
    ("Jäger-Krümel", "Angriffs-Krümel mit Helm und Holzschwert, normal und shiny.",
     [("krumel_jaeger", ["idle", "walk", "attack", "attack_2", "climb", "sit"]), ("krumel_jaeger_shiny", ["idle", "attack"])]),
    ("Friedhof", "Grabsteine, frisches Grab, Zaun, Tor, Laterne, Trauerweide und ein Krümel-Geist mit Heiligenschein.",
     [("grave", ["cross", "round", "plank", "shroom"]), ("grave_fresh", None), ("friedhof_props", None), ("ghost_krumel", None)]),
    ("XP, Powerups und Loot", "XP-Kugel, sechs Powerups in Blasen, Einsammel-Puff, Rang-Abzeichen, Loot-Symbole über Blöcken, Glanz für Blöcke mit Inhalt, Level-Up-Effekt.",
     [("xp", None), ("powerup", None), ("rank_badge", ["bronze", "silver", "gold", "diamond", "rainbow"]), ("loot", None),
      ("loot_glint", None), ("fx_levelup", None)]),
    ("Zonen-Erze", "Ein eigenes Erz je Zone (arm, normal, reich, Giga) und als Item.",
     [("zone_ore", None), ("zone_ore_giga", None),
      ("ore", ["bernstein", "jade", "saphir", "rubin", "leerkristall", "sonnenstein"])]),
    ("Zonen-Ereignisse", "Einsturz, Kristallregen, Lava-Fluss, Basalt-Kruste, Sporen, Quelle, Erzriss.",
     [("fx_rubble", None), ("fx_crystal_rain", None), ("lava_flow", None), ("fx_event", ["rubble", "lava_cool", "spore", "spring", "rift"])]),
    ("Neue Icons", "Für Upgrades, Ereignisse und die neuen Bereiche.",
     [("ui_icons", ["wood", "ladder", "bridge", "trampoline", "mark", "axe", "friedhof", "monster", "xp", "powerup",
                    "ev_quake", "ev_crystal", "ev_lava", "ev_spore", "ev_spring", "ev_rift", "zone_ore",
                    "mark_glow", "monster_glow", "ev_rift_glow"])]),
]
imgs = {}
for name, e in man["sprites"].items():
    imgs[name] = "data:image/png;base64," + base64.b64encode(open(os.path.join(A, e["file"]), "rb").read()).decode()
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 3").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Arbeiter-Krümel mit Füßen, Höhlenbäume, Leitern, Monster, Friedhof, Powerups, XP und Zonen-Erze")
html = html.replace("/*MAN*/null", json.dumps(man["sprites"])).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
open(os.path.join(ROOT, "preview", "runde3.html"), "w").write(html)
print("ok", len(html))
