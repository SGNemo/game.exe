"""Baut preview/index.html: eine animierte Stilprobe mit allen Sprites (eingebettet)."""
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
A = os.path.join(ROOT, "assets")
man = json.load(open(os.path.join(A, "sprites.json")))
pal = json.load(open(os.path.join(A, "palette.json")))
imgs = {}
for name, e in man["sprites"].items():
    imgs[name] = "data:image/png;base64," + base64.b64encode(open(os.path.join(A, e["file"]), "rb").read()).decode()
tpl = open(os.path.join(os.path.dirname(__file__), "preview_template.html")).read()
html = tpl.replace("/*MANIFEST*/null", json.dumps(man)).replace("/*IMAGES*/null", json.dumps(imgs)).replace("/*PALETTE*/null", json.dumps(pal))
open(os.path.join(ROOT, "preview", "index.html"), "w").write(html)
print("ok", len(html))
