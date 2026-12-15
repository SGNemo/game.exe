"""Runde 11 (Polish): neue ferne Bergkette für das Lila Tal (`mountains`) und die Schneeberge (`mountains_winter`).

Die alten Berge hatten Licht/Schatten je Pixel-Spalte: das gab harte senkrechte Kanten und Schachbrett-Streifen.
Jetzt ist jeder Gipfel ein eigener Berg mit Grat: links vom Grat die Lichtseite (Mond/Sonne von links), rechts die
Schattenseite, dazu Rinnen und Felsbänder, eine Schneekappe mit zackigem Rand und eine dunstigere zweite Reihe dahinter.
Kachelbar (480x128, unten bündig), ersetzt nur das Bild `far`; `near` bleibt.

Wird von make_sprites.main() nach den Oberwelt-Sprites aufgerufen: add_berge(sheets).
"""
import math
import random

from PIL import Image

W, H = 480, 128


def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def peaks(seed, n, hmin, hmax, wmin, wmax):
    rng = random.Random(seed)
    out, x = [], rng.uniform(0, 30)
    step = W / n
    for i in range(n):
        cx = (i * step + rng.uniform(-step * .3, step * .3) + x) % W
        h = rng.uniform(hmin, hmax)
        out.append(dict(cx=cx, h=h, wl=rng.uniform(wmin, wmax), wr=rng.uniform(wmin, wmax), seed=rng.randrange(1 << 30)))
    return out


def draw_peak(img, owner, pk, cols, snow_line, layer):
    """Ein Berg: Profil mit Zacken, Grat, Licht- und Schattenseite, Rinnen, Schneekappe. Kachelbar (zeichnet 3x versetzt)."""
    base, lit, dark, gully, snow_lit, snow_dk = cols
    rng = random.Random(pk["seed"])
    top = H - pk["h"]
    # zackige Kante: Zufallsweg je Pixel
    jag = {}
    v = 0.0
    span = int(max(pk["wl"], pk["wr"]) * 1.6) + 2
    for d in range(-span, span + 1):
        v += rng.uniform(-1.1, 1.1)
        v *= 0.93
        jag[d] = v
    # Grat: wandert beim Abstieg etwas zur Seite
    ridge = {}
    rx = 0.0
    lean = rng.uniform(0.25, 0.5)
    for y in range(int(top), H + 1):
        rx += rng.uniform(-0.6, 0.6)
        rx = max(-3, min(3, rx))
        ridge[y] = rx + (y - top) * lean
    # Rinnen: schräge Linien auf beiden Seiten
    gullies = [(rng.uniform(-0.45, 0.35), rng.uniform(0.15, 0.45), rng.uniform(0.15, 0.35)) for _ in range(6)]
    cap = snow_line + rng.uniform(-4, 6)
    for d in range(-span, span + 1):
        w = pk["wl"] if d < 0 else pk["wr"]
        prof = pk["h"] * (1 - (abs(d) / w) ** 0.95) if abs(d) < w * 1.6 else -1
        if prof <= 0:
            continue
        prof += jag[d] * (1 + abs(d) / w)
        ytop = int(round(H - prof))
        for shift in (-W, 0, W):
            x = int(round(pk["cx"])) + d + shift
            if not 0 <= x < W:
                continue
            for y in range(max(0, ytop), H):
                r = ridge.get(y, 0)
                side_lit = d < r
                depth = (y - ytop)
                hf = (y - top) / max(1, pk["h"])        # 0 oben, 1 unten
                c = lit if side_lit else base
                # Kante zur Lichtseite heller, Schattenseite unten dunkler
                if side_lit and depth < 2:
                    c = mix(lit, snow_dk, 0.35)
                if not side_lit and d - r < 1.5:
                    c = dark                                  # scharfe Gratlinie
                elif side_lit and hf > 0.35 and (d - r) > -2.5 and (d - r) < -1:
                    c = mix(lit, base, 0.4)                   # weicher Übergang am Grat unten
                # Rinnen: kurze Furchen, die vom Grat aus schräg den Hang hinunterlaufen
                for (gx, g0, glen) in gullies:
                    along = (y - top) / max(1, pk["h"]) - g0
                    if 0 < along < glen:
                        slope = -(w / max(1, pk["h"])) * 0.55 if gx < 0 else (w / max(1, pk["h"])) * 0.55
                        gxx = gx * w + slope * along * pk["h"]
                        if abs(d - gxx) < 0.6:
                            c = gully if side_lit else dark
                        elif side_lit and abs(d - gxx - 1) < 0.6:
                            c = mix(lit, snow_dk, 0.25)
                # Schneekappe mit zackigem Rand
                sl = top + cap + jag.get(d, 0) * 2.2 + (abs(d) * 0.18)
                if y < sl:
                    c = snow_lit if side_lit else snow_dk
                    if side_lit and depth < 1:
                        c = mix(snow_lit, (255, 255, 255), 0.4)
                img.putpixel((x, y), c + (255,))
                owner[x][y] = layer


def far_range(pal, seed, snow_line=22):
    sky, base, lit, snow = (hexc(c) for c in pal)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    owner = [[-1] * H for _ in range(W)]
    # hintere, dunstige Reihe
    haze = 0.38
    back = (mix(base, sky, haze), mix(lit, sky, haze), mix(base, sky, haze * 0.8), mix(base, sky, haze * 0.9),
            mix(snow, sky, haze * 0.6), mix(mix(snow, base, 0.45), sky, haze))
    for pk in peaks(seed, 5, 72, 112, 44, 76):
        draw_peak(img, owner, pk, back, snow_line + 4, 0)
    # vordere Reihe, kräftiger
    front = (base, lit, mix(base, (0, 0, 0), 0.25), mix(base, lit, 0.45), snow, mix(snow, base, 0.5))
    for pk in sorted(peaks(seed + 7, 4, 44, 80, 40, 70), key=lambda p: p["h"]):
        draw_peak(img, owner, pk, front, snow_line, 1)
    # Fuß: alles unten bündig füllen (keine Lücken zwischen den Bergen)
    for x in range(W):
        for y in range(H - 18, H):
            if img.getpixel((x, y))[3] == 0:
                img.putpixel((x, y), base + (255,))
    return img


PALS = {
    # Himmel-Mischfarbe, Grundfarbe, Lichtseite, Schnee
    "mountains": ("#4a3f7a", "#1f1836", "#3a2f62", "#6f66a0"),
    "mountains_winter": ("#5a6aa0", "#222a48", "#3a4672", "#9aa6d6"),
}


def add_berge(sheets):
    for name, pal in PALS.items():
        if name not in sheets:
            continue
        img, fw, fh, anims = sheets[name]
        fi = anims["far"]["frames"][0] if isinstance(anims["far"], dict) else anims["far"][0][0]
        far = far_range(pal, 11 if name == "mountains" else 23, 22 if name == "mountains" else 34)
        img = img.copy()
        img.paste(Image.new("RGBA", (fw, fh), (0, 0, 0, 0)), (fi * fw, 0))
        img.paste(far, (fi * fw, 0))
        sheets[name] = (img, fw, fh, anims)


if __name__ == "__main__":
    out = Image.new("RGBA", (W * 2, H * 2), (70, 60, 110, 255))
    for i, (name, pal) in enumerate(PALS.items()):
        bg = Image.new("RGBA", (W * 2, H), hexc(pal[0]) + (255,))
        f = far_range(pal, 11 if i == 0 else 23, 22 if i == 0 else 34)
        bg.alpha_composite(f, (0, 0)); bg.alpha_composite(f, (W, 0))
        out.paste(bg, (0, i * H))
    out.resize((out.width * 2, out.height * 2), Image.NEAREST).save("/tmp/berge.png")
