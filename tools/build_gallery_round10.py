"""Baut preview/runde9.html: animierte Galerie der neuen Sprites aus Runde 10 (Tiefer, weiter, lebendiger)."""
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


AN = ["reh", "lamm", "eichhorn", "wildschwein", "steinbock", "schneeeule", "kamel", "eidechse", "krabbe", "moewe", "kristallschaf", "glimmerschnecke"]
GROUPS = [
    ("Kern-Gestein je Schicht", "Ab 200 m sieht jede Kern-Schicht anders aus: Glutmantel, Sternenader, Leere, Urfeuer, Weltenherz und Jenseits (je 4 Varianten).",
     [(cycle("block", ["deep_kern", "deep_stern", "deep_leere", "deep_urfeuer", "deep_herz", "deep_jenseits"], 2), None)]),
    ("Neue Endgame-Höhlen", "Sternenader (250 m), Urfeuer (350 m), Weltenherz (400 m), Jenseits (500 m): Rückwände und Mittel-Ebene.",
     [("biome_bg", ["bg_stern_1", "bg_stern_2", "bg_urfeuer_1", "bg_urfeuer_2", "bg_herz_1", "bg_herz_2", "bg_jenseits_1", "bg_jenseits_2"]),
      ("biome_mid", ["mid_stern", "mid_urfeuer", "mid_herz", "mid_jenseits"])]),
    ("Endgame-Deko", "Stern-Geode und -Laterne, Glutblume, Flammensäule, Glutnadel, Herz-Adern, Herzschlag, Prisma, Lichtring, Quallen der Leere, Torbogen.",
     [(cycle("cave_deco", ["star_geode", "heart_root"], 2), None),
      ("cave_deco", ["star_lantern", "ember_flower", "fire_pillar", "core_spire", "heart_vein", "heart_beat", "prism", "halo_ring", "void_jelly", "void_arch"])]),
    ("Neue Seitenhöhle: Uhrwerkhalle", "Alte Maschinenhalle neben den Obsidian-Tiefen: Zahnräder, Pendel, Uhren, Dampfrohr, Messinglampe, Kuckucksuhr.",
     [("biome_bg", ["bg_uhr_1", "bg_uhr_2"]), ("biome_mid", ["mid_uhr"]),
      ("cave_deco", ["gear_big", "gear_small", "pendulum", "clock_face", "steam_pipe", "cog_pile", "brass_lamp", "cuckoo"])]),
    ("Tiere je Oberwelt-Biom", "Tal: Reh, Lamm. Herbst: Eichhörnchen, Wildschwein. Schnee: Steinbock, Schneeeule. Wüste: Kamel, Eidechse. Küste: Krabbe, Möwe. Kristall: Kristallschaf, Glimmerschnecke.",
     [("surface_animal", [a + "_walk" for a in AN]), ("surface_animal", [a + "_idle" for a in AN])]),
    ("Späte Oberwelt-Stufen", "Burgstadt (160 m), Himmelshafen mit Zeppelin (220 m), Sternwarte auf der Felsnadel (300 m).",
     [("surface_late", None), ("sky_zeppelin", None)]),
]
used = {n for _, _, items in GROUPS for n, _ in items}
imgs = {n: "data:image/png;base64," + base64.b64encode(open(os.path.join(A, S[n]["file"]), "rb").read()).decode() for n in used}
S = {n: S[n] for n in used}
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 10").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Kern-Gestein, vier neue Endgame-Höhlen, die Uhrwerkhalle, Tiere je Biom sowie Burg, Zeppelin und Sternwarte")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
os.makedirs(os.path.join(ROOT, "preview"), exist_ok=True)
open(os.path.join(ROOT, "preview", "runde10.html"), "w").write(html)
print("ok", len(html))
