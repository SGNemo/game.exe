"""Baut preview/runde8.html: animierte Galerie der neuen Sprites aus Runde 8 (Jeder Lauf anders)."""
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


ICONS8 = ["challenge", "ch_tempo", "ch_nopack", "ch_solo", "ch_dunkel", "ch_hart", "ch_monster", "ch_done", "daily",
          "daily_done", "streak", "auto_up", "wx_rain", "wx_snow", "wx_fog", "wx_star", "wx_sun", "chain", "recap", "fame",
          "portrait"]
GROUPS = [
    ("Herausforderungen und Tagesaufgaben", "Schilder je Herausforderung (Bronze, geschafft in Gold, gesperrt), Tageszettel offen/erledigt/neu, Tages-Truhe und die Serien-Flamme in drei Stärken.",
     [("challenge_badge", None), ("daily_card", None), ("daily_chest", None), ("streak_flame", None)]),
    ("Automatik-Stufen", "Zahnrad-Abzeichen von Bronze bis Diamant (drehend und aus) und der Aufstieg-Effekt.",
     [(cycle("auto_badge", ["idle"], 2), None), ("auto_badge", ["spin_1", "spin_5", "off"]), ("auto_levelup", None)]),
    ("Wetter", "Regentropfen, Spritzer, Schneeflocken, Sternenstaub, Blätter, Dachtropfen, Pfützen mit Ringen, Schneedecke und Schneehauben, Nebelbänder, Regen- und Schneewolken, goldene Wunsch-Sternschnuppe, Schneemann und Schirm.",
     [("weather", None), ("weather_ground", None), ("weather_fog", ["fog_1", "fog_2", "fog_3"]), ("weather_cloud", None),
      ("sky", ["shooting_gold", "wish"]), ("env", ["snowman", "umbrella"]),
      ("house_deco", ["deco_flowerbox_snow", "deco_chime", "deco_rainbarrel"])]),
    ("Ereignis-Ketten", "Geschichten-Truhe, Kettenglied (dreht, bricht), Kombo-Ring, Pfeile zum nächsten Schritt, Ketten-Zähler x2 bis x9, Schritt-Punkte und Höhlen-Effekte.",
     [("story_chest", None), ("chain_fx", None), ("chain_badge", None), ("chain_step", None), ("event_fx", None)]),
    ("Kernbruch-Rückblick", "Symbole für die Rückblick-Zahlen, Rahmen-Kacheln, Samtband, gesprengter Kern und das Kernbruch-Siegel.",
     [("recap_icons", None), ("recap_frame", None), ("recap_ribbon", None), ("recap_core", None), ("recap_seal", None)]),
    ("Ruhmeshalle", "Die Halle im Dorf (Tag und Nacht), Ehren-Medaille, Standbilder, Porträt-Rahmen mit Hintergründen, Namensschilder, Lorbeer und Kacheln für das Fenster.",
     [("ruhmeshalle", None), ("fame_plaque", None), ("fame_statue", None), ("portrait_frame", None), ("portrait_bg", None),
      ("name_plate", None), ("fame_deco", None), ("fame_wall", None)]),
    ("Neue Icons", "Kleine Icons für Leiste und Meldungen, je mit Leuchtrand.",
     [("ui_icons", [n + gl for n in ICONS8 for gl in ("", "_glow")])]),
    ("Mehr Varianten", "Höhlen-Bäume in Rosa und Orange, Gräber mit Moos.",
     [("cave_tree", ["tree_d", "tree_e"]), (cycle("grave", ["grave"], 2), None)]),
    ("Neue Seitenhöhle: Korallengrotte", "Blaue Wasser-Rückwand mit Korallen und Blasen, Seetang und Korallen-Äste davor, dazu eigene Deko.",
     [("biome_bg", ["bg_koralle_1", "bg_koralle_2"]), ("biome_mid", ["mid_koralle"]),
      ("cave_deco", ["coral_pink", "coral_teal", "shell_big", "starfish", "kelp", "clam_pearl", "bubbles"])]),
]
used = {n for _, _, items in GROUPS for n, _ in items}
imgs = {n: "data:image/png;base64," + base64.b64encode(open(os.path.join(A, S[n]["file"]), "rb").read()).decode() for n in used}
S = {n: S[n] for n in used}
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 8").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Herausforderungen, Tagesaufgaben, Automatik-Stufen, Wetter, Ereignis-Ketten, Kernbruch-Rückblick, Ruhmeshalle, Varianten und die Korallengrotte")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
os.makedirs(os.path.join(ROOT, "preview"), exist_ok=True)
open(os.path.join(ROOT, "preview", "runde8.html"), "w").write(html)
print("ok", len(html))
