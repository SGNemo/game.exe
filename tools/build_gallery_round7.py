"""Baut preview/runde7.html: animierte Galerie der neuen Sprites aus Runde 7 (Glück & Sammeln)."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
S = json.load(open(os.path.join(A, "sprites.json")))["sprites"]


def cycle(src, names, fps=2, last=None):
    """Varianten (fps 0) als langsame Animation zeigen; last = nur die letzten N Frames (die neuen)."""
    key = src + "_" + names[0] + "_v"
    e = dict(S[src])
    e["animations"] = {n: {"frames": S[src]["animations"][n]["frames"][-(last or 99):], "fps": fps} for n in names}
    S[key] = e
    return key


DECO_V = ["mushroom", "mushroom_big", "crystal_small", "crystal_big", "crystal_cluster", "gems_teal", "geode",
          "clay_pot", "lantern", "candle", "stalagmite", "skull"]
GROUPS = [
    ("Shiny-Karten und Fusion", "Glitzerfolie über der Shiny-Karte, Regenbogen-Rand, Sterne und Shiny-Abzeichen. Fusion: drei Karten kreisen, Blitz, neue Shiny-Karte; daneben „Fusion bereit“.",
     [("card_shiny", None), ("card_fusion", None)]),
    ("Sammelalbum", "Kartenplätze (leer, gesperrt, neu, Shiny), das Album zu, offen und beim Blättern, Fotoecken und Sticker.",
     [("album_slot", None), ("album_book", None), ("album_deco", None), ("album_sticker", None)]),
    ("Vitrine und Pokale", "Holz-Vitrine mit wanderndem Glanz, Regalbrett, Glasglocke und Pokale je Erfolgs-Stufe von Bronze bis Diamant.",
     [("vitrine", None), ("vitrine_shelf", None), ("vitrine_dome", None), ("trophy", None)]),
    ("Rubbellose", "Lose in Bronze, Silber, Gold und Holo, Rubbelschicht, Gewinn-Symbole mit Gewinn-Rahmen, Rubbel-Krümel und die Rubbel-Münze.",
     [("scratch_ticket", None), ("scratch_icon", None), ("scratch_cover", None), ("scratch_symbols", None), ("scratch_fx", None), ("scratch_coin", None)]),
    ("Doppelt oder nichts", "Münzwurf (x2 oder gesprungene Seite) und der rote Knopf in allen Zuständen.",
     [("double_coin", None), ("double_button", None)]),
    ("Vorschau und Stufen", "Neue Icons für die Vorschau auf Belohnungen, Stufen-Schilder I bis V und der Goldglanz für Upgrades ab Stufe II.",
     [("ui_icons", [n + g for n in ("next_level", "gift", "mystery", "unlock_soon", "next_pack", "next_shop", "tier2",
                                    "fusion", "album", "scratch", "double", "shiny") for g in ("", "_glow")]),
      ("tier_badge", None), ("tier_glow", None)]),
    ("Mehr Varianten", "Vier neue Bilder je Gesteinsschicht, eine mehr je Block-Art und Deko in neuen Farben und Formen (das Spiel wählt fest per Zufall).",
     [(cycle("block", ["dirt", "loam", "stone", "hardstone", "obsidian", "magma"], 2, 4), None),
      (cycle("block_kind", ["zaeh", "urgestein", "eisen", "panzer", "glut", "tresor"], 2), None),
      (cycle("cave_deco", DECO_V, 2), None)]),
    ("Neue Seitenhöhle: Schatzgrotte", "Rückwand mit eingeschlossenen Münzen, Truhen und Karten, Münzberge und Goldketten davor, dazu eigene Deko.",
     [("biome_bg", ["bg_schatz_1", "bg_schatz_2"]), ("biome_mid", ["mid_schatz"]),
      ("cave_deco", ["coin_pile", "chest_old", "clover_glow", "card_lost", "idol", "coin_garland"])]),
]
used = {n for _, _, items in GROUPS for n, _ in items}
imgs = {n: "data:image/png;base64," + base64.b64encode(open(os.path.join(A, S[n]["file"]), "rb").read()).decode() for n in used}
S = {n: S[n] for n in used}
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 7").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Shiny-Karten, Fusion, Sammelalbum, Vitrine, Rubbellose, Doppelt oder nichts, Vorschau-Icons, Varianten und die Schatzgrotte")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
os.makedirs(os.path.join(ROOT, "preview"), exist_ok=True)
open(os.path.join(ROOT, "preview", "runde7.html"), "w").write(html)
print("ok", len(html))
