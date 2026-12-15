"""Baut preview/runde6.html: animierte Galerie der neuen Sprites aus Runde 6 (Tiefer & lebendiger)."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
man = json.load(open(os.path.join(A, "sprites.json")))
S = man["sprites"]


def cycle(src, names, fps=1):
    key = src + "_" + names[0]
    e = dict(S[src])
    e["animations"] = {n: {"frames": S[src]["animations"][n]["frames"], "fps": fps} for n in names}
    S[key] = e
    return key


SKINS = ["mint", "rosa", "blau", "schoko", "frost", "lava", "schatten", "gold", "neon", "disco", "regenbogen"]
KINDS = ["bohrer", "hammer", "riese", "glieder", "frost", "glueck", "dicker", "jaeger"]
BIOMES = ["moos", "bernstein", "halle", "jade", "geist", "schwefel"]
GROUPS = [
    ("Gem-Skins für alle Krümel-Arten", "Jede Art bekommt die Skin-Farben, ihren eigenen Hut bzw. ihr Werkzeug behält sie, dazu der Skin-Hut. Hier eine Auswahl, im Spiel gibt es alle 20 Arten.",
     [(f"skins_{k}", None) for k in KINDS]),
    ("Dorfleben: Bewohner bei der Arbeit", "Holz hacken, schmieden, Lasten tragen, tanzen, Nachtwache mit Laterne, am Feuer sitzen, verkaufen. Drei Farbvarianten.",
     [("villager_job", [a + v for a in ("chop", "hammer", "carry", "dance", "lantern", "sit", "sell")]) for v in ("", "_b", "_c")]
     + [("ore", ["log", "bucket", "flour", "tool"])]),
    ("Dorfleben: Häuser und Deko", "Holzhütte mit Strohdach und Türmchenhaus mit Zwiebeldach (je Tag und Nacht), Holzplatz, Gemüsebeet, Schwarzes Brett, Maibaum und Wimpelkette.",
     [("house_parts", [f"house_{p}_{st}{d}" for p in ("roof", "mid", "base") for d in ("", "_dark")]) for st in ("g", "h")]
     + [("env", ["woodpile", "garden_patch", "notice_board", "maypole", "bunting"])]),
    ("Monster und Tiergarten", "Monster-Nest (pulsiert, getroffen, leer), Falle (scharf, schnappt zu), Tierfutter, Boss-Krone und vier neue Tiere.",
     [("monster_nest", None), ("trap", None), ("item_food", None), ("boss_crown", None)]
     + [("animal", [a + s for s in ("_idle", "_walk", "_happy")]) for a in ("maulwurf", "motte", "schildkroete", "luchs")]),
    ("Neue Höhlen-Arten", "Moosgrotte, Bernsteinhöhle, Flüsterhalle, Jadegarten, Geisterhöhle und Schwefelquellen: je zwei Rückwände und eine Silhouetten-Ebene davor.",
     [("biome_bg", [f"bg_{b}_1", f"bg_{b}_2"]) for b in BIOMES] + [("biome_mid", [f"mid_{b}" for b in BIOMES])]),
    ("Wunder im Hintergrund", "Selten tauchen hinten in der Höhle große Dinge auf: Riesen-Skelett, versunkenes Schiff, schlafender Drache, Stein-Golem, Weltenbaum-Wurzel und ein Runentor.",
     [("wonder", None)]),
    ("Expedition 2", "Ziele für Expeditionen (Ruinen, Leuchtpilze, Kristalle, altes Forscherlager), Wasser- und Gastaschen mit Pumpe und Lüfter, Basislager mit Zelten und Feuer, Seilbahn-Gondel.",
     [("expedition2", None)]),
]
EXTRA = os.path.join(os.path.dirname(__file__), "gallery_round6_extra.json")
if os.path.exists(EXTRA):
    GROUPS += [tuple(g) for g in json.load(open(EXTRA))]
# Pro Art ein Sammel-Sheet: jede Animation = ein Skin (laufen)
import io
from PIL import Image
VIRT = {}
for k in KINDS:
    fr, an = [], {}
    for sid in SKINS:
        e = S[f"krumel_{k}_skin_{sid}"]
        im = Image.open(os.path.join(A, e["file"])).convert("RGBA")
        fw, fh = e["frameW"], e["frameH"]
        an[sid] = {"frames": [len(fr) + i for i in range(len(e["animations"]["walk"]["frames"]))], "fps": 8}
        fr += [im.crop((i * fw, 0, i * fw + fw, fh)) for i in e["animations"]["walk"]["frames"]]
    out = Image.new("RGBA", (fw * len(fr), fh))
    for i, f in enumerate(fr):
        out.paste(f, (i * fw, 0))
    buf = io.BytesIO(); out.save(buf, "PNG")
    S[f"skins_{k}"] = {"file": f"krumel_{k}_skin_*.png", "frameW": fw, "frameH": fh, "frames": len(fr), "animations": an}
    VIRT[f"skins_{k}"] = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
used = {n for _, _, items in GROUPS for n, _ in items}
imgs = {n: VIRT.get(n) or "data:image/png;base64," + base64.b64encode(open(os.path.join(A, S[n]["file"]), "rb").read()).decode()
        for n in used}
S = {n: S[n] for n in used}
html = open(os.path.join(os.path.dirname(__file__), "gallery_template.html")).read()
html = html.replace("Grafik Runde 2", "Grafik Runde 6").replace("Grafik Runde 5", "Grafik Runde 6").replace(
    "Arbeiter-Krümel, stapelbare Häuser, Höhlen-Hintergründe, Upgrade-Icons, UI-Rahmen und Pack-Effekte",
    "Skins für alle Krümel, Dorfleben, Monster und Tiere, neue Höhlen, Wunder und Expedition")
html = html.replace("/*MAN*/null", json.dumps(S)).replace("/*IMG*/null", json.dumps(imgs)).replace("/*GROUPS*/null", json.dumps(GROUPS))
open(os.path.join(ROOT, "preview", "runde6.html"), "w").write(html)
print("ok", len(html))
