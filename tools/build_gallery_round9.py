"""Baut preview/runde9.html: animierte Galerie der neuen Sprites aus Runde 9 (Gemütlich, Ruhm und Endgame)."""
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


EG = ["kern_shard", "board2", "infinity", "crown_core", "void_eye", "ascend", "core_heart", "star_forge"]
GROUPS = [
    ("Ruhmeshalle-Ausbau", "Seitenflügel links und rechts, Turm mit goldener Kuppel, Ehren-Banner, Sockel, Lichtkegel und Konfetti.",
     [("fame_wing", None), ("fame_banner", None), ("fame_pedestal", None), ("fame_fx", None)]),
    ("Gemütliche Welt", "Laternen, Lichterketten, Kerzenglas, Blumentöpfe, schlafende Katze, Tasse, Glühwürmchen-Glas, Vögel, Windrad, Pilzlampe, Tiefenschild, Wurzeln und Grasüberhang.",
     [(cycle("cozy", ["flower_pot", "depth_sign", "roots_hang", "grass_lip"], 2), None),
      ("cozy", ["lantern_hang", "string_lights", "candle_jar", "cat_sleep", "mug_steam", "firefly_jar", "birds_wire", "wind_spinner", "mushroom_lamp"])]),
    ("Dorf-Plätze und Licht", "Lagerfeuer, Lichterkette zwischen Pfosten, Teestand, Bank mit Lampe, Feuer mit Sitzen und weiche Licht-Halos.",
     [("cozy_big", None), ("light_glow", None)]),
    ("Krümel-Lager in Höhlen", "Wandlaterne, Zelt, Teekessel, Teppiche, Bücherregal, Hängematte.",
     [(cycle("cave_deco", ["rug"], 2), None), ("cave_deco", ["lantern_wall", "miner_tent", "tea_kettle", "bookshelf", "hammock"])]),
    ("Neue Seitenhöhle: Wurzelstube", "Warmes Erdreich mit Wurzelgeflecht, Wurzelbögen mit Leuchtknollen, runde Tür, Fenster, Honigtopf, Vorratsregal.",
     [("biome_bg", ["bg_stube_1", "bg_stube_2"]), ("biome_mid", ["mid_stube"]),
      ("cave_deco", ["root_lamp", "round_door", "round_window", "honey_pot", "jar_shelf"])]),
    ("Tiefbrett (zweites Nagelbrett)", "Rahmen, Trichter und Pfosten in Glut-Farben, Glocken-, Kern-, Leere- und Stern-Nägel, Fächer, Falltür.",
     [("plinko2_frame", None), ("plinko2_funnel", None), ("plinko2_post", None),
      ("peg", ["bell", "bell_lit", "core", "core_lit", "void", "void_lit", "star", "star_lit"]),
      (cycle("board2_bins", ["trapdoor"], 1), None), ("board2_bins", ["mult", "coin", "ticket", "bell"])]),
    ("Glücksautomat", "Vierte Walze und neue Symbole.",
     [("slot_reel4", None), ("slot_symbols", ["x2", "x3", "crown", "free", "blank"])]),
    ("Endgame-Symbole", "Kernsplitter, Tiefbrett, Unendlich, Kern-Krone, Auge der Leere, Aufstieg, Kern-Herz, Sternschmiede, je mit Leuchtrand.",
     [("endgame_icons", None)]),
    ("Kern-Zonen", "Glutkern (Basaltsäulen, Glut) und die Leere (schwebende Inseln, Sterne), dazu Kristalle, Glutschlot, Riss und Sternsplitter.",
     [("biome_bg", ["bg_kern_1", "bg_kern_2", "bg_leere_1", "bg_leere_2"]), ("biome_mid", ["mid_kern", "mid_leere"]),
      (cycle("cave_deco", ["core_crystal"], 2), None), ("cave_deco", ["core_vent", "void_rift", "void_shard"])]),
]
used = {n for _, _, items in GROUPS for n, _ in items}
imgs = {n: "data:image/png;base64," + base64.b64encode(open(os.path.join(A, S[n]["file"]), "rb").read()).decode() for n in used}
S = {n: S[n] for n in used}
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 9").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Ruhmeshalle-Ausbau, gemütliche Welt mit Licht, die Wurzelstube, das Tiefbrett, Endgame-Symbole und die Kern-Zonen")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
os.makedirs(os.path.join(ROOT, "preview"), exist_ok=True)
open(os.path.join(ROOT, "preview", "runde9.html"), "w").write(html)
print("ok", len(html))
