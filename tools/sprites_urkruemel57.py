"""Schlanke Fassung: der Ur-Krümel (Sheet `urkruemel`, 72x56). Ein uralter, riesiger Krümel mit Schlafmütze unter einer Flickendecke.
Animationen: schlaf (4 Bilder, atmet), blinzel (2), wach (2).
Vorschau: python3 tools/sprites_urkruemel57.py <bild.png>, `--schreiben` erneuert nur dieses Sheet.
"""
import json
import os
import sys

from PIL import Image

from mal47 import OUT, Bild, hsh, ramp, streifen

W, H = 72, 56
KEKS = ramp("#4a2a1c", "#6e4024", "#96602f", "#bc8240", "#d9a558", "#ecc47a", "#f8dda2")
SCHOKO = ramp("#24121a", "#3c1f22", "#5a3028", "#7c4836")
MUETZE = ramp("#24163e", "#38235c", "#523680", "#7050a2", "#9470c2", "#b894dc")
WOLLE = ramp("#8c7a90", "#b8a4a8", "#dcc8bc", "#f4e6d0")
FLICK = [ramp("#3a1c30", "#5e2c40", "#883e4c", "#ac5a58", "#ca7c68"), ramp("#16303a", "#1f4a50", "#2d6a66", "#458a7a", "#6aa890"),
         ramp("#4a3016", "#74501f", "#a0742c", "#c4983e", "#dcb860")]
GLUT = ("#c8682a", "#f0a040", "#ffd878")


def ur(pose, atem=0):
    b = Bild(W, H)
    dy = atem                      # Bauch hebt sich
    cx, cy, rx, ry = 35, 32 - dy * .5, 27, 19 + dy * .5
    # Ohr-Knubbel wie bei allen Krümeln
    b.blob(13, 19 - dy, 5, 5, KEKS[:6], spec=False)
    b.blob(cx, cy, rx, ry, KEKS, e=2.5)
    # abgebrochener Rand: kleine Kerben, sonst wirkt er wie ein Ball
    for x, y, w, h in ((8, 27, 2, 3), (60, 38, 3, 3), (9, 41, 3, 2), (30, 12 - dy, 3, 1), (61, 26, 2, 2)):
        for j in range(h):
            for i in range(w):
                if b.has(x + i, y + j): b.p[x + i, y + j] = (0, 0, 0, 0)
    # Keks-Körnung, nie im Gesicht
    for y in range(H):
        for x in range(W):
            if not b.has(x, y) or (22 < x < 50 and 24 < y < 41): continue
            k = hsh(x // 2 * 3 + x, y, 7)
            c = b.p[x, y]
            i = min(range(7), key=lambda q: abs(c[0] - KEKS[q][0]))
            if k < .10: b.px(x, y, KEKS[max(0, i - 1)])
            elif k > .94: b.px(x, y, KEKS[min(6, i + 1)])
    # Schokostücke
    for x, y, r in ((17, 27, 3), (54, 29, 3), (20, 38, 2), (51, 21, 2), (25, 18, 2)):
        yy = y - dy // 2
        b.blob(x, yy, r + .6, r, SCHOKO, spec=False)
        b.px(x - 1, yy - r + 1, SCHOKO[3]); b.px(x - r + 1, yy + r, KEKS[1]); b.px(x, yy + r, KEKS[1])
    # uralte Glut in den Rissen
    hell = 0 if pose == "schlaf" else 1
    for i, (x, y) in enumerate(((57, 33), (56, 34), (56, 35), (55, 36), (54, 36), (53, 37), (14, 33), (15, 34), (15, 35), (16, 36))):
        b.px(x, y, GLUT[min(2, hell + (1 if i % 3 == 1 else 0))]); b.px(x, y - 1, KEKS[1])
    # Gesicht
    d = SCHOKO[0]
    ey = 30 - dy // 2
    if pose == "schlaf":
        for x in (25, 42):
            for i, yy in enumerate((0, 1, 2, 2, 1, 0)): b.px(x + i, ey + yy, d)
        b.rect(34, ey + 5, 37, ey + 7, d); b.rect(35, ey + 6, 36, ey + 7, "#7a3038")
    elif pose == "blinzel":
        for i, yy in enumerate((0, 1, 2, 2, 1, 0)): b.px(25 + i, ey + yy, d)
        b.rect(42, ey, 47, ey, d); b.rect(43, ey + 1, 46, ey + 3, d); b.px(43, ey + 1, "#f8dda2")
        b.rect(33, ey + 6, 38, ey + 6, d)
    else:
        for x in (25, 42):
            b.rect(x + 1, ey - 3, x + 4, ey + 3, d); b.rect(x, ey - 2, x + 5, ey + 2, d)
            b.rect(x + 1, ey - 2, x + 2, ey - 1, "#fff0c8"); b.px(x + 4, ey + 1, "#8a5a48")
        b.rect(32, ey + 4, 39, ey + 4, d); b.rect(33, ey + 5, 38, ey + 7, d); b.rect(34, ey + 8, 37, ey + 8, d); b.rect(34, ey + 6, 37, ey + 7, "#c25a5a")
    for x in (21, 48):
        for i in range(4): b.px(x + i, ey + 5, "#d8805c"); b.px(x + i, ey + 6, "#e49470" if i % 2 else "#d8805c")
    # Schlafmütze
    ty = -dy
    m = Bild(W, H)
    for y in range(0, 12):
        l, r = 37 - y * 13 // 11, 41 + y * 13 // 11
        for x in range(l, r + 1):
            t = (x - l) / max(1, r - l)
            i = 4 - int(t * 3.6) + (1 if (x + y * 2) % 9 == 0 else 0)
            if (y + x // 3) % 6 < 2: i -= 1
            m.px(x, y + 4 + ty, MUETZE[max(0, min(5, i))])
    for i in range(15):               # Zipfel fällt nach rechts
        yy = 4 + ty + (i * i) // 14
        for k in range(max(2, 6 - i // 3)): m.px(41 + i, yy + k, MUETZE[max(0, 4 - k)])
    m.blob(57.5, 20 + ty, 3.4, 3.4, WOLLE)
    for x in range(22, 55):           # Wollrand
        for k in range(4):
            yy = 15 + ty + k + (1 if x < 25 or x > 51 else 0)
            v = 3 - k + (1 if hsh(x // 2, k, 3) > .7 else 0) - (1 if x % 3 == 0 else 0) - (1 if x > 46 else 0)
            m.px(x, yy, WOLLE[max(0, min(3, v))])
    m.umriss()
    b.drauf(m, 0, 0)
    b.umriss()
    # Flickendecke (wach: sie rutscht herunter)
    q = Bild(W, H)
    top = {"schlaf": 41 - dy, "blinzel": 43, "wach": 48}[pose]
    for y in range(top, 55):
        rand = 4 - min(3, (y - top))
        for x in range(4 + rand, 68 - rand):
            wel = int(1.6 * abs(((x + 5) % 18) / 9 - 1))
            if y < top + wel: continue
            cxq, cyq = (x + 3) // 10, (y - top) // 7
            f = FLICK[(cxq + cyq * 2) % 3]
            i = 3 - (1 if x > 48 else 0) - (1 if y > 51 else 0) + (1 if y <= top + wel + 1 else 0)
            fx, fy = (x + 3) % 10, (y - top) % 7
            if fx == 0 or fy == 0 and y > top + 2: i = 0
            elif (fx in (1, 9) or fy in (1, 6)) and (x + y) % 2 == 0: i += 1
            elif (cxq + cyq) % 2 and fx in (4, 6) and fy in (3, 5): i += 1
            elif hsh(x, y, 5) < .08: i -= 1
            q.px(x, y, f[max(0, min(4, i))])
    q.umriss()
    b.drauf(q, 0, 0)
    if pose == "wach":                # Pfoten halten die Decke
        for x in (14, 55):
            p = Bild(W, H); p.blob(x, 47, 4.5, 3.6, KEKS); p.px(x - 1, 49, KEKS[1]); p.px(x + 1, 49, KEKS[1]); p.umriss(); b.drauf(p, 0, 0)
    return b.im


def add_urkruemel57(sheets):
    fr = [ur("schlaf", a) for a in (0, 1, 2, 1)] + [ur("blinzel", 0), ur("blinzel", 1)] + [ur("wach", a) for a in (0, 1)]
    sheets["urkruemel"] = (streifen(fr), W, H, {"schlaf": {"frames": [0, 1, 2, 3], "fps": 2}, "blinzel": {"frames": [4, 5], "fps": 1}, "wach": {"frames": [6, 7], "fps": 2}})


if __name__ == "__main__":
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
    sh = {}
    add_urkruemel57(sh)
    if "--schreiben" in sys.argv:
        path = os.path.join(root, "sprites.json")
        man = json.load(open(path))
        for name, (img, fw, fh, anims) in sh.items():
            img.save(os.path.join(root, "sprites", f"{name}.png"))
            man["sprites"][name] = {"file": f"sprites/{name}.png", "frameW": fw, "frameH": fh, "frames": img.width // fw, "animations": anims}
        with open(path, "w") as f:
            json.dump(man, f, indent=2); f.write("\n")
    else:
        img = sh["urkruemel"][0]
        c = Image.new("RGBA", (72 * 3, 56), (40, 28, 56, 255))
        for i, k in enumerate((0, 4, 6)): c.alpha_composite(img.crop((k * 72, 0, k * 72 + 72, 56)), (i * 72, 0))
        c.resize((72 * 3 * 6, 56 * 6), 0).save(sys.argv[1])
