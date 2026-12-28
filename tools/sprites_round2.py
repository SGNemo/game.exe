"""Iterationsrunde 2: neue Arbeiter-Formen, Klettern/Sitzen/Strecken fuer alle,
modulare Haeuser, Tiefen-Biome, Upgrade-Icons, Pixel-UI, Rarity-Rahmen, Helden,
Relikt-Icons, Pack-Riss und Effekte.

Wird von make_sprites.main() nach Runde 1 aufgerufen: add_round2(sheets).
"""
import math
import random
from PIL import Image

import make_sprites as M
from make_sprites import CLEAR, rgba, rect, from_grid, strip, halo
from sprites_round1 import blank, frames_of, append, recolor, put, disc, outline, alpha_mul

NEW_COLORS = {
    # neue Teige
    "giant_hi": "#d8b48c", "giant": "#a98260", "giant_lo": "#6f5240",
    "dash_hi": "#ffd9a0", "dash": "#f2a85e", "dash_lo": "#b56a3a",
    "tiny_hi": "#ffe6c8", "tiny": "#e8b98e", "tiny_lo": "#aa7a58",
    "chub_hi": "#f5c9a0", "chub": "#d89a70", "chub_lo": "#9a6248",
    "limb_hi": "#e8dcc0", "limb": "#c2b291", "limb_lo": "#857760",
    "dragon_hi": "#b8ffb0", "dragon": "#5cc070", "dragon_lo": "#2b7a4a",
    # Rarity
    "unc_hi": "#c8ffb8", "unc": "#6fd860", "unc_lo": "#2f8a45",
    # Biome
    "lava_hi": "#fff0a0", "lava": "#ff8a2c", "lava_lo": "#c23a2a",
    "deep": "#120b1e",
}
for k, v in NEW_COLORS.items():
    M.PALETTE.setdefault(k, v)
M.BODIES.update({
    "giant": ("giant_hi", "giant", "giant_lo"),
    "dash": ("dash_hi", "dash", "dash_lo"),
    "tiny": ("tiny_hi", "tiny", "tiny_lo"),
    "chub": ("chub_hi", "chub", "chub_lo"),
    "limb": ("limb_hi", "limb", "limb_lo"),
    "gold": ("gold_hi", "gold", "gold_lo"),
    "violet": ("violet_hi", "violet", "violet_lo"),
    "metal": ("metal_hi", "metal", "metal_lo"),
    "dragon": ("dragon_hi", "dragon", "dragon_lo"),
})
K = "outline"


def mix(c1, c2, t):
    a, b = rgba(c1), rgba(c2)
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)


def wput(img, x, y, c):
    """Setzt einen Pixel mit Umbruch (fuer kachelbare Bilder)."""
    img.putpixel((x % img.width, y % img.height), rgba(c) if isinstance(c, str) else c)


# =========================================================== Arbeiter-Koerper
class Spec:
    def __init__(self, fw, fh, bw, bh, bottom, extra=None, eyes="dot", feet_c=K):
        self.fw, self.fh, self.bw, self.bh, self.bottom = fw, fh, bw, bh, bottom
        self.extra, self.eyes, self.feet_c = extra, eyes, feet_c


def blob_layer(spec, body, st):
    """Koerper als weiche Keksform; st: sx/sy (Stauchen), dx/dy, arms."""
    hi, mid, lo = M.BODIES[body]
    W, H = spec.fw, spec.fh
    lay = blank(W, H)
    bw = max(4, round(spec.bw * (1 + st.get("sx", 0))))
    bh = max(4, round(spec.bh * (1 + st.get("sy", 0))))
    bottom = spec.bottom + st.get("dy", 0)
    x0 = (W - bw) // 2 + st.get("dx", 0)
    top = bottom - bh + 1
    cx, cy = x0 + (bw - 1) / 2, top + (bh - 1) / 2
    rx, ry = bw / 2, bh / 2
    for y in range(top, bottom + 1):
        for x in range(x0, x0 + bw):
            nx, ny = (x - cx) / rx, (y - cy) / ry
            if abs(nx) ** 2.2 + abs(ny) ** 2.2 <= 1.0 and 0 <= x < W and 0 <= y < H:
                # Runde 30: fuenf Toene (Glanz, hell, mittel, Schatten, tief) statt drei
                lay.putpixel((x, y), M.body_tones(body)[M.tone_at(nx, ny)])
    g = dict(x0=x0, top=top, bottom=bottom, bw=bw, bh=bh, cx=cx, cy=cy)
    # Aermchen (Koerperfarbe, bekommen den gemeinsamen Umriss)
    arms = st.get("arms")
    ax_l, ax_r = x0 - 1, x0 + bw
    ay = int(top + bh * .55)
    nubs = []
    if arms == "up":
        nubs = [(x0, top - 1), (x0 + bw - 2, top - 1)]
    elif arms == "climb_a":
        nubs = [(ax_r - 1, top), (ax_r - 1, ay + 1)]
    elif arms == "climb_b":
        nubs = [(ax_r - 1, top + 2), (ax_r - 1, ay - 1)]
    elif arms == "side":
        nubs = [(ax_l - 1, ay), (ax_r, ay)]
    elif arms == "front":
        nubs = [(ax_r - 1, ay + 1)]
    for (x, y) in nubs:
        rect(lay, max(0, x), max(0, y), min(W - 1, x + 1), min(H - 1, y + 1), rgba(mid))
    outline(lay)
    return lay, g


def face(img, spec, g, st):
    bw, top, bh, cx = g["bw"], g["top"], g["bh"], g["cx"]
    look = st.get("look", 0)
    ey = int(top + bh * .38)
    gap = max(1, round(bw * .2))
    exs = [round(cx - gap) + look, round(cx + gap) + look]
    closed = st.get("blink") or st.get("sleep")
    for ex in exs:
        if spec.eyes == "human":  # Glieder: zu menschliche Augen
            if closed:
                put(img, [(ex - 1, ey + 1), (ex, ey + 1)], K)
            else:
                put(img, [(ex - 1, ey), (ex, ey), (ex - 1, ey + 1), (ex, ey + 1)], "white")
                put(img, [(ex - 1 + (look > 0), ey + 1)], K)
        elif closed:
            put(img, [(ex - 1, ey + 1), (ex, ey + 1)], K)
        else:
            put(img, [(ex, ey), (ex, ey + 1)], K)
    my = ey + 3 if bh > 6 else ey + 2
    mx = round(cx) + look - 1
    lo = M.BODIES[st["body"]][2]
    if st.get("mouth"):
        put(img, [(mx, my), (mx + 1, my), (mx, my + 1), (mx + 1, my + 1)], K)
    elif spec.eyes == "human":
        put(img, [(mx - 1, my), (mx + 2, my)], K)
        put(img, [(mx, my), (mx + 1, my)], "white")
    else:
        put(img, [(mx, my), (mx + 1, my)], lo)
    if st.get("brow"):
        put(img, [(exs[0] - 1, ey - 2), (exs[0], ey - 1), (exs[1] + 1, ey - 2), (exs[1], ey - 1)], K)


def feet_px(img, g, st, c):
    f = st.get("feet")
    if f is None:
        return
    y = g["bottom"] + 1
    if y >= img.height:
        y = img.height - 1
    for dx in f:
        put(img, [(round(g["cx"]) + dx, y)], c)


def zz_px(img):
    put(img, [(img.width - 4, 1), (img.width - 3, 1), (img.width - 3, 2), (img.width - 4, 3), (img.width - 3, 3),
              (img.width - 2, 0)], "white")


def sweat_px(img, g):
    x = g["x0"] + g["bw"]
    put(img, [(x, g["top"] + 2)], "teal_hi")
    put(img, [(x, g["top"] + 3), (x - 1, g["top"] + 3)], "teal")


def sparkle_px(img, i):
    W, H = img.size
    for (x, y) in [(1 + (i * 5) % 3, 4 + (i * 7) % (H - 6)), (W - 3 + (i * 3) % 2, 2 + (i * 5) % (H - 4))]:
        if img.getpixel((x, y))[3] == 0:
            img.putpixel((x, y), rgba("spark"))


def render(spec, body, st):
    st = dict(st, body=body)
    img = blank(spec.fw, spec.fh)
    lay, g = blob_layer(spec, body, st)
    if spec.extra:
        spec.extra(img, g, st, "back")
    img.alpha_composite(lay)
    face(img, spec, g, st)
    feet_px(img, g, st, spec.feet_c)
    if spec.extra:
        spec.extra(img, g, st, "front")
    if st.get("zz"):
        zz_px(img)
    if st.get("sweat"):
        sweat_px(img, g)
    return img


# Zustaende (st) fuer die Standard-Animationen
N = {}
SQ = {"sx": .15, "sy": -.2}
STR = {"sx": -.1, "sy": .12}


def S(*ds, **kw):
    out = {}
    for d in ds:
        out.update(d)
    out.update(kw)
    return out


def std_anims(mine, walk=None, extra=None):
    walk = walk or [S(dy=-1, feet=[-2, -1, 2, 3]), S(dy=-2, look=1, feet=[-3, -2, 4], step=1),
                    S(SQ, dy=-1, feet=[-1, 0, 1, 2]), S(dy=-2, look=1, feet=[-3, -2, 4], step=1)]
    a = {
        "idle": ([N, N, N, N, S(blink=1), N, N, S(look=-1), S(look=-1), N, N, S(look=1), S(look=1), N], 5),
        "walk": (walk, 10),
        "hop": ([S(SQ), S(STR, dy=-1), S(dy=-3), S(dy=-3), S(STR, dy=-1), S(SQ)], 12),
        "mine": (mine, 12),
        "cheer": ([S(SQ), S(STR, dy=-2, mouth=1, arms="up"), S(STR, dy=-2, mouth=1, arms="up"), S(dy=-3),
                   S(SQ), N], 10),
        "fall": ([S(STR, dy=-1, mouth=1, look=1, arms="up")], 1),
        "sleep": ([S(SQ, sleep=1, zz=1), S(SQ, sleep=1, zz=1), S(SQ, sleep=1), S(SQ, sleep=1)], 2),
        "look": ([S(look=-1), S(look=-1), N, S(look=1), S(look=1), N], 3),
        "tired": ([S(blink=1, mouth=1, sweat=1), S(blink=1, mouth=1, sweat=1), S(blink=1)], 4),
        "rest": ([S(SQ, sleep=1), S(SQ, sleep=1), S(sleep=1), S(sleep=1)], 3),
        "climb": ([S(arms="climb_a", dy=0, feet=[1]), S(arms="climb_b", dy=-1, feet=[0]),
                   S(arms="climb_a", dy=-2, feet=[1]), S(arms="climb_b", dy=-1, feet=[0])], 8),
        "sit": ([S(SQ, feet=[-3, 3]), S(SQ, feet=[-3, 3], dx=-1), S(SQ, feet=[-3, 3]), S(SQ, feet=[-3, 3], dx=1),
                 S(SQ, feet=[-3, 3], blink=1), S(SQ, feet=[-3, 3], look=1)], 3),
        "stretch": ([N, S(STR, dy=-1, arms="up"), S(STR, dy=-2, arms="up", sleep=1, mouth=1),
                     S(STR, dy=-2, arms="up", sleep=1, mouth=1), S(SQ, blink=1), N], 5),
    }
    if extra:
        a.update(extra)
    return a


def build_worker(spec, body, anims, shiny=False):
    frames, keys, out = [], {}, {}
    for name, (states, fps) in anims.items():
        idx = []
        for st in states:
            k = repr(sorted(st.items()))
            if k not in keys:
                keys[k] = len(frames)
                frames.append(render(spec, body, st))
            idx.append(keys[k])
        out[name] = {"frames": idx, "fps": fps}
    if shiny:
        for i, f in enumerate(frames):
            sparkle_px(f, i)
    return strip(frames), out


# ---------------------------------------------------------------- Zubehoer je Art
def riese_extra(img, g, st, layer):
    # Grubenhelm mit Lampe + grosser Holzhammer
    if layer == "front":
        t, cx = g["top"], round(g["cx"])
        rect(img, cx - 6, t - 2, cx + 5, t, rgba(K))
        rect(img, cx - 5, t - 3, cx + 4, t - 1, rgba(K))
        rect(img, cx - 5, t - 2, cx + 4, t - 1, rgba("gold"))
        rect(img, cx - 4, t - 2, cx - 2, t - 2, rgba("gold_hi"))
        put(img, [(cx - 1, t - 3), (cx, t - 3)], "torch_hi")
        put(img, [(cx - 1, t - 4), (cx, t - 4)], K)
    m = st.get("mallet")
    if m and layer == ("back" if m == "up" else "front"):
        cx, t, b = round(g["cx"]), g["top"], g["bottom"]
        if m == "up":   # ueber dem Kopf
            hx, hy = cx + 4, max(1, t - 7)
            rect(img, cx + 1, hy + 3, cx + 2, t, rgba("wood"))
            rect(img, hx - 6, hy - 1, hx + 1, hy + 3, rgba(K))
            rect(img, hx - 5, hy, hx, hy + 2, rgba("wood"))
            rect(img, hx - 5, hy, hx, hy, rgba("toast_hi"))
        else:           # vorne am Boden, mit Staub
            hx = min(img.width - 5, g["x0"] + g["bw"])
            rect(img, g["x0"] + g["bw"] - 4, b - 4, hx, b - 3, rgba("wood"))
            rect(img, hx - 1, b - 6, hx + 4, b + 1 if b + 1 < img.height else b, rgba(K))
            rect(img, hx, b - 5, hx + 3, b, rgba("wood"))
            rect(img, hx, b - 5, hx + 3, b - 5, rgba("toast_hi"))
            for (x, y) in [(hx - 2, b), (hx + 5, b - 1), (hx + 6, b - 3), (hx - 3, b - 2)]:
                put(img, [(x, y)], "pale_hi")


def flitzer_extra(img, g, st, layer):
    if layer != "front":
        return
    t, x0, bw = g["top"], g["x0"], g["bw"]
    y = t + 2
    rect(img, x0, y, x0 + bw - 1, y + 1, rgba("deny"))
    rect(img, x0 + 1, y, x0 + bw - 2, y, rgba("deny_hi"))
    # flatternde Bandenden nach hinten (links)
    wav = st.get("step", 0)
    put(img, [(x0 - 1, y), (x0 - 2, y + wav), (x0 - 3, y + 1 - wav)], "deny")
    # Laufschuhe
    f = st.get("feet")
    if f is not None:
        yb = min(img.height - 1, g["bottom"] + 1)
        for dx in f:
            put(img, [(round(g["cx"]) + dx, yb)], "sky")
    if st.get("dust"):
        for (dx, dy) in [(-2, 0), (-4, -1), (-5, 1)]:
            put(img, [(x0 + dx, g["bottom"] + dy)], "pale_lo")


def knirps_extra(img, g, st, layer):
    if layer != "front":
        return
    t, cx = g["top"], round(g["cx"])
    # Spross auf dem Kopf (frech)
    put(img, [(cx, t - 1), (cx, t - 2)], "moss_lo")
    put(img, [(cx - 1, t - 3), (cx + 1, t - 3), (cx + 2, t - 4)], "moss")
    if st.get("tongue"):
        put(img, [(cx, g["top"] + 5)], "pink")


def dicker_extra(img, g, st, layer):
    if layer != "front":
        return
    # Bauchnabel + Hosentraeger
    cx, b = round(g["cx"]), g["bottom"]
    put(img, [(cx, b - 3)], M.BODIES["chub"][2])
    put(img, [(cx - 3, b - 4), (cx - 2, b - 5), (cx - 1, b - 5)], M.BODIES["chub"][0])  # Bauch-Glanz
    if st.get("dust"):
        for (x, y) in [(g["x0"] - 1, b), (g["x0"] - 2, b - 1), (g["x0"] + g["bw"], b), (g["x0"] + g["bw"] + 1, b - 1)]:
            put(img, [(x, y)], "pale_hi")


def glieder_extra(img, g, st, layer):
    """Duenne, zu lange menschliche Arme und Beine."""
    if layer != "back":
        return
    cx, b, x0, bw = round(g["cx"]), g["bottom"], g["x0"], g["bw"]
    skin, skin_lo = rgba("limb"), rgba("limb_lo")

    def line(p, q, c):
        (x1, y1), (x2, y2) = p, q
        n = max(abs(x2 - x1), abs(y2 - y1), 1)
        for i in range(n + 1):
            x, y = round(x1 + (x2 - x1) * i / n), round(y1 + (y2 - y1) * i / n)
            if 0 <= x < img.width and 0 <= y < img.height:
                img.putpixel((x, y), c)

    pose = st.get("pose", "stand")
    hip_l, hip_r = (cx - 2, b), (cx + 1, b)
    floor = img.height - 1
    legs = {
        "stand": [((cx - 3, b + 8), (cx - 3, floor)), ((cx + 2, b + 8), (cx + 2, floor))],
        "step_a": [((cx - 5, b + 7), (cx - 4, floor)), ((cx + 3, b + 6), (cx + 5, floor))],
        "step_b": [((cx - 1, b + 8), (cx - 2, floor)), ((cx, b + 8), (cx + 1, floor))],
        "step_c": [((cx - 2, b + 6), (cx - 6, floor)), ((cx + 4, b + 7), (cx + 2, floor))],
        "sit": [((cx - 6, b + 3), (cx - 6, floor)), ((cx + 5, b + 3), (cx + 5, floor))],
        "climb": [((cx + 4, b + 4), (cx + 5, b + 9)), ((cx - 1, b + 7), (cx + 4, floor - 1))],
        "air": [((cx - 4, b + 5), (cx - 6, b + 9)), ((cx + 3, b + 5), (cx + 5, b + 9))],
    }[pose]
    for hip, (knee, foot) in zip((hip_l, hip_r), legs):
        line(hip, knee, skin)
        line(knee, foot, skin_lo)
        put(img, [(foot[0] + (1 if foot[0] >= cx else -1), foot[1])], "limb_lo")
    sh_y = g["top"] + g["bh"] // 2
    sl, sr = (x0, sh_y), (x0 + bw - 1, sh_y)
    arms = {
        "hang": [((x0 - 2, sh_y + 5), (x0 - 2, sh_y + 10)), ((x0 + bw + 1, sh_y + 5), (x0 + bw + 1, sh_y + 10))],
        "reach": [((x0 - 2, sh_y + 6), (x0 - 1, sh_y + 11)), ((x0 + bw + 4, sh_y + 3), (x0 + bw + 6, floor - 1))],
        "grab": [((x0 - 2, sh_y + 6), (x0 - 1, sh_y + 11)), ((x0 + bw + 3, sh_y + 5), (x0 + bw + 2, floor - 1))],
        "up": [((x0 - 3, sh_y - 4), (x0 - 2, 0)), ((x0 + bw + 2, sh_y - 4), (x0 + bw + 1, 0))],
        "climb_a": [((x0 + bw + 2, sh_y - 3), (x0 + bw + 2, 1)), ((x0 + bw + 2, sh_y + 3), (x0 + bw + 2, sh_y + 7))],
        "climb_b": [((x0 + bw + 2, sh_y - 2), (x0 + bw + 2, sh_y + 2)), ((x0 + bw + 2, sh_y - 5), (x0 + bw + 2, 0))],
        "swing_a": [((x0 - 3, sh_y + 5), (x0 - 4, sh_y + 11)), ((x0 + bw + 1, sh_y + 6), (x0 + bw + 3, sh_y + 11))],
        "swing_b": [((x0 - 1, sh_y + 6), (x0, sh_y + 12)), ((x0 + bw + 2, sh_y + 5), (x0 + bw + 4, sh_y + 10))],
        "knees": [((x0 - 3, sh_y + 4), (cx - 5, b + 3)), ((x0 + bw + 2, sh_y + 4), (cx + 4, b + 3))],
    }[st.get("limbs", "hang")]
    for sh, (el, hand) in zip((sl, sr), arms):
        line(sh, el, skin)
        line(el, hand, skin_lo)
        # Hand: drei Fingerchen
        hx, hy = hand
        put(img, [(hx, hy + 1)], "limb_lo")
        put(img, [(hx + (1 if hx > cx else -1), hy + 1)], "limb")


SPEC_RIESE = Spec(24, 24, 17, 14, 22, riese_extra, feet_c=K)
SPEC_FLITZER = Spec(16, 16, 9, 11, 14, flitzer_extra)
SPEC_KNIRPS = Spec(16, 16, 8, 7, 14, knirps_extra)
SPEC_DICKER = Spec(20, 16, 18, 12, 14, dicker_extra)
SPEC_GLIEDER = Spec(16, 28, 11, 10, 13, glieder_extra, eyes="human")


def riese_anims():
    mine = [S(STR, dy=-1, arms="up", mallet="up", brow=1), S(STR, dy=-1, arms="up", mallet="up", brow=1),
            S(STR, dy=-2, arms="up", mallet="up", brow=1, mouth=1),
            S(SQ, mallet="down", mouth=1, brow=1), S(SQ, mallet="down", mouth=1, brow=1), S(SQ, mallet="down"), N]
    walk = [S(dy=0, feet=[-6, -5, 5, 6]), S(dy=-1, feet=[-7, -6, 6], look=1), S(SQ, dy=0, feet=[-4, -3, 3, 4]),
            S(dy=-1, feet=[-6, 6, 7], look=1)]
    return std_anims(mine, walk, {"mine_2": ([S(arms="side", mallet="up"), S(STR, dy=-2, arms="up", mallet="up"),
                                              S(SQ, mallet="down", mouth=1), S(SQ, mallet="down", mouth=1), N], 8)})


def flitzer_anims():
    walk = [S(dx=1, dy=-1, feet=[-2, 3], dust=1), S(dx=1, dy=-2, feet=[-3, 2], step=1, look=1),
            S(dx=1, SQ=0, dy=-1, feet=[-1, 2], dust=1), S(dx=1, dy=-2, feet=[0, 3], step=1, look=1)]
    walk = [{k: v for k, v in w.items() if k != "SQ"} for w in walk]
    mine = [S(STR, dy=-1, look=1), S(SQ, mouth=1, arms="front"), S(STR, dy=-1, look=1), S(SQ, mouth=1, arms="front"),
            S(STR, dy=-1, look=1), S(SQ, mouth=1, arms="front"), N]
    return std_anims(mine, walk, {"run": ([S(dx=2, dy=-2, feet=[-3, 3], dust=1, step=1),
                                           S(dx=2, dy=-1, feet=[-1, 1], dust=1)], 16)})


def knirps_anims():
    mine = [S(STR, dy=-2), S(dy=-3), S(SQ, mouth=1), S(SQ, mouth=1), N]
    return std_anims(mine, None, {"tease": ([S(tongue=1, look=-1), S(tongue=1, look=-1), S(tongue=1, look=1),
                                             S(tongue=1, look=1), N, S(SQ), S(dy=-2), S(SQ)], 8)})


def dicker_anims():
    mine = [S(STR, dy=-2), S(dy=-4, mouth=1), S(dy=-4, mouth=1), S(sx=.3, sy=-.35, dust=1, mouth=1),
            S(sx=.3, sy=-.35, dust=1), S(SQ), N]
    walk = [S(feet=[-6, -5, 5, 6]), S(dy=-1, feet=[-7, 4, 5], sx=-.05), S(SQ, feet=[-5, -4, 4, 5]),
            S(dy=-1, feet=[-5, -4, 7], sx=-.05)]
    return std_anims(mine, walk, {"belly": ([S(sx=.1, sy=-.1), S(sx=.05, sy=-.05), N, S(sx=.05, sy=-.05)], 6)})


def glieder_anims():
    def G(pose="stand", limbs="hang", **kw):
        return S(kw, pose=pose, limbs=limbs)
    a = {
        "idle": ([G(), G(), G(blink=1), G(), G(look=-1), G(look=-1), G(), G(look=1), G(look=1), G(limbs="swing_a")], 4),
        "walk": ([G("step_a", "swing_a"), G("step_b", "hang", dy=-1), G("step_c", "swing_b"), G("step_b", "hang", dy=-1)], 7),
        "hop": ([G("sit", "knees"), G("stand", "up", dy=-1), G("air", "up", dy=-3), G("air", "up", dy=-3),
                 G("stand", "up"), G("sit", "knees")], 10),
        "mine": ([G(limbs="reach"), G(limbs="reach"), G(limbs="grab", mouth=1), G(limbs="grab", mouth=1), G()], 8),
        "cheer": ([G(limbs="up", mouth=1), G("step_b", "up", dy=-1, mouth=1), G(limbs="up", mouth=1), G()], 6),
        "fall": ([G("air", "up", mouth=1)], 1),
        "sleep": ([G("sit", "knees", sleep=1, zz=1), G("sit", "knees", sleep=1, zz=1), G("sit", "knees", sleep=1),
                   G("sit", "knees", sleep=1)], 2),
        "look": ([G(look=-1), G(look=-1), G(), G(look=1), G(look=1), G()], 3),
        "tired": ([G(blink=1, mouth=1, sweat=1), G(blink=1, mouth=1, sweat=1), G(blink=1)], 4),
        "rest": ([G("sit", "knees", sleep=1), G("sit", "knees", sleep=1), G("sit", "knees", sleep=1, dy=1)], 3),
        "climb": ([G("climb", "climb_a"), G("climb", "climb_b", dy=-1), G("climb", "climb_a", dy=-2),
                   G("climb", "climb_b", dy=-1)], 6),
        "sit": ([G("sit", "knees"), G("sit", "knees"), G("sit", "knees", look=1), G("sit", "knees", look=1),
                 G("sit", "knees", blink=1), G("sit", "knees")], 3),
        "stretch": ([G(), G(limbs="up", dy=-1), G(limbs="up", dy=-2, sleep=1, mouth=1), G(limbs="up", dy=-2, sleep=1, mouth=1),
                     G(blink=1), G()], 5),
        "stare": ([G(), G(), G(), G(), G(), G(), G(), G(look=1), G(look=1), G(look=1), G(look=1), G()], 2),
    }
    return a


NEW_WORKERS2 = {
    # name: (spec, teig, anims, rarity, faehigkeit)
    "riese": (SPEC_RIESE, "giant", riese_anims, "epic", "Gross und langsam: holt weit aus, ein Schlag trifft 3x3 Bloecke."),
    "flitzer": (SPEC_FLITZER, "dash", flitzer_anims, "common", "Rennt doppelt so schnell zum naechsten Block."),
    "knirps": (SPEC_KNIRPS, "tiny", knirps_anims, "common", "Winzig: passt durch enge Spalten und klettert flink."),
    "dicker": (SPEC_DICKER, "chub", dicker_anims, "rare", "Bauchplatscher: stampft und erschuettert die Bloecke rundum."),
    "glieder": (SPEC_GLIEDER, "limb", glieder_anims, "legendary", "Lange Arme und Beine: greift Bloecke aus der Ferne und klettert ueberall."),
}


# ---------------------------------------------------------------- Alte Arbeiter: Klettern, Sitzen, Strecken
def main_color(f):
    cnt = {}
    for y in range(8, 16):
        for x in range(16):
            p = f.getpixel((x, y))
            if p[3] == 255 and p != rgba(K):
                cnt[p] = cnt.get(p, 0) + 1
    return max(cnt, key=cnt.get) if cnt else rgba("crumb")


def paw(f, x, y, c):
    for (px, py) in [(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)]:
        if 0 <= px < 16 and 0 <= py < 16:
            f.putpixel((px, py), c)
    for (px, py) in [(x - 1, y), (x - 1, y + 1), (x + 2, y), (x + 2, y + 1), (x, y - 1), (x + 1, y - 1), (x, y + 2), (x + 1, y + 2)]:
        if 0 <= px < 16 and 0 <= py < 16 and f.getpixel((px, py))[3] == 0:
            f.putpixel((px, py), rgba(K))


def shift_img(f, dx, dy):
    out = blank(16, 16)
    out.alpha_composite(f, (dx, dy)) if dx >= 0 and dy >= 0 else out.paste(f, (dx, dy), f)
    return out


def old_worker_extras(img):
    f = frames_of(img, 16)
    c = main_color(f[0])
    new = []
    # climb: an der rechten Wand hoch (Code spiegelt fuer links)
    for n, (dy, a) in enumerate([(0, 0), (-1, 1), (-2, 0), (-1, 1)]):
        fr = shift_img(M.lean(f[3 if a else 0], 1, 16), 0, dy)
        paw(fr, 13, 6 if a == 0 else 9, c)
        paw(fr, 13, 11 if a == 0 else 4, c)
        new.append(fr)
    # sit: gestaucht, Fuesschen vorne, wippt
    for n in range(6):
        base = f[22] if n == 4 else f[2]
        fr = M.lean(base, [0, -1, 0, 1, 0, 0][n], 12)
        if n == 5:
            fr = M.lean(f[2], 0, 12)
        for x in (3, 4, 11, 12):
            fr.putpixel((x, 15), rgba(K))
        put(fr, [(4, 14), (11, 14)], c)
        new.append(fr)
    # stretch: Aermchen hoch, gaehnen
    for n, src in enumerate([0, 3, 20, 20, 2, 0]):
        fr = f[src].copy()
        if n in (1, 2, 3):
            bt = next((y for y in range(16) for x in range(16) if fr.getpixel((x, y)) == c), 6)
            paw(fr, 1, max(1, bt), c)
            paw(fr, 13, max(1, bt), c)
        new.append(fr)
    rel = {"climb": ([0, 1, 2, 3], 8), "sit": ([4, 5, 6, 7, 8, 9], 3), "stretch": ([10, 11, 12, 13, 14, 15], 5)}
    return new, rel


# ---------------------------------------------------------------- Seil
def make_rope():
    r = blank(3, 16)
    for y in range(16):
        put(r, [(1, y)], "toast" if (y // 2) % 2 else "toast_hi")
        put(r, [(0 if y % 4 < 2 else 2, y)], "toast_lo")
    top = blank(8, 8)
    rect(top, 2, 2, 5, 7, rgba(K)); rect(top, 3, 3, 4, 7, rgba("metal"))
    put(top, [(3, 3)], "metal_hi")
    rect(top, 1, 0, 6, 2, rgba(K)); rect(top, 2, 1, 5, 1, rgba("metal_lo"))
    put(top, [(4, 5), (4, 6), (3, 7)], "toast")
    return r, top


# =========================================================== Helden (legendaere Dorf-Arbeiter)
HERO_HATS = {
    "koenig": ([".k.k.k.k.k..", "kgkgkgkgkgk.", "kgggrgggggk.", "kgGgggggGGk.", "kkkkkkkkkkk."],
               {"k": K, "g": "gold", "G": "gold_lo", "r": "pink"}),
    "hexe": ([".......kk...", "......kvk...", ".....kvvk...", "....kvvvk...", "...kvvvvvk..", "..kvVpVVvvk.",
              "kkkkkkkkkkkk"], {"k": K, "v": "violet_lo", "V": "violet_dk", "p": "gold"}),
    "ritter": (["....rr......", "...rRrr.....", "...kkkkk....", "..kmmmmmk...", ".kmhmmmmlk..", ".kkkkkkkkk..",
                ".kmkmkmlk..."], {"k": K, "m": "metal", "h": "metal_hi", "l": "metal_lo", "r": "deny", "R": "deny_hi"}),
}
HERO_BODY = {"koenig": "gold", "hexe": "violet", "ritter": "metal"}


def hero_frame(hero, st, i):
    if hero == "drache":
        return dragon_frame(st, i)
    spec = Spec(16, 16, 12, 10, 15, None)
    img = render(spec, HERO_BODY[hero], st)
    rows, key = HERO_HATS[hero]
    hat = from_grid(rows, key)
    top = M.frame_top(img)
    img.alpha_composite(hat, (2 + (st.get("dx", 0)), max(0, top - hat.height + 2)), (0, max(0, hat.height - 2 - top)))
    if hero == "koenig":  # Umhang
        for y in range(top + 5, 16):
            put(img, [(1, y), (14, y)] if img.getpixel((1, y))[3] == 0 else [], "deny")
    if hero == "hexe" and st.get("cast"):
        for (x, y) in [(14, 4), (15, 6), (13, 2)]:
            put(img, [(x, y)], "violet_hi")
    aura(img, i)
    return img


DRAGON = [
    "......kk........",
    ".....kgGk..kk...",
    "....kgggGkkwwk..",
    "...kggkggGkwwk..",
    "...kggggggGkk...",
    "..kkgggggggk....",
    ".kwkkggyyggGk...",
    "kwwwkgyyyygGk...",
    ".kwkggyyyyggGk.k",
    "..kgggyyyygggGkg",
    "..kgggggggggGGk.",
    "...kkgkkkkgkkk..",
]


def dragon_frame(st, i):
    img = blank(16, 16)
    rows = [r for r in DRAGON]
    if st.get("wing"):
        rows[1] = ".....kgGk.kwwk.."
        rows[2] = "....kgggGkwwwk.."
        rows[3] = "...kggkggGkwk..."
    d = from_grid(rows, {"k": K, "g": "dragon", "G": "dragon_lo", "w": "dragon_hi", "y": "gold_hi"})
    if st.get("blink"):
        d.putpixel((6, 3), rgba("dragon"))
    dy = st.get("dy", 0)
    img.alpha_composite(d, (0, 4 + dy) if 4 + dy >= 0 else (0, 0))
    if st.get("feet"):
        put(img, [(4, 15), (10, 15)] if st["feet"] == 1 else [(5, 15), (9, 15)], K)
    if st.get("sleep"):
        put(img, [(6, 7 + dy)], "dragon_lo")
        zz_px(img)
    if st.get("puff"):
        for (x, y) in [(0, 9), (1, 8)]:
            put(img, [(x, y + dy)], "torch")
    aura(img, i)
    return img


def aura(img, i):
    W, H = img.size
    pts = [(1, 3), (14, 2), (0, 10), (15, 12), (8, 0), (3, 14)]
    for j, (x, y) in enumerate(pts):
        if (j + i) % 3 == 0 and img.getpixel((x, y))[3] == 0:
            img.putpixel((x, y), rgba("gold_hi" if j % 2 else "spark"))


def make_heroes():
    frames, anims, keys = [], {}, {}
    W = lambda **k: S(k)
    seqs = {
        "walk": ([S(dy=-1, feet=[-2, -1, 2, 3]), S(dy=-2, look=1, feet=[-3, 4]), S(SQ, dy=-1, feet=[-1, 0, 1, 2]),
                  S(dy=-2, look=1, feet=[-3, 4])], 8),
        "idle": ([N, N, S(blink=1), N, S(look=1), S(look=1), N, S(SQ), N], 4),
        "sit": ([S(SQ, feet=[-3, 3]), S(SQ, feet=[-3, 3], dx=-1), S(SQ, feet=[-3, 3]), S(SQ, feet=[-3, 3], dx=1)], 3),
        "sleep": ([S(SQ, sleep=1, zz=1), S(SQ, sleep=1)], 2),
        "wave": ([S(arms="up", mouth=1), S(arms="side", mouth=1), S(arms="up", mouth=1), N], 6),
    }
    dseq = {
        "walk": ([S(dy=-1, feet=1, wing=0), S(dy=-2, feet=2, wing=1), S(dy=-1, feet=1, wing=0), S(dy=0, feet=2, wing=1)], 8),
        "idle": ([N, N, S(blink=1), N, S(wing=1), N, S(puff=1), N], 4),
        "sit": ([S(dy=1), S(dy=1, wing=1), S(dy=1), S(dy=1, blink=1)], 3),
        "sleep": ([S(dy=1, sleep=1), S(dy=2, sleep=1)], 2),
        "wave": ([S(wing=1, dy=-2), S(dy=-1), S(wing=1, dy=-2), N], 6),
    }
    for hero in ("koenig", "hexe", "ritter", "drache"):
        for a, (sts, fps) in (dseq if hero == "drache" else seqs).items():
            idx = []
            for n, st in enumerate(sts):
                frames.append(hero_frame(hero, st, n))
                idx.append(len(frames) - 1)
            anims[f"{hero}_{a}"] = {"frames": idx, "fps": fps}
    return strip(frames), anims


# =========================================================== Modulare Haeuser 32x16
HOUSE_STYLES = {
    # wall, wall_hi, wall_lo, roof-rampe, Fensterform
    "a": ("wall", "wall_hi", "wall_lo", "roof", "square"),
    "b": ("wall", "wall_hi", "wall_lo", "roof2", "square"),
    "c": ("brick", "brick_hi", "brick_lo", "roof2", "shop"),
    "d": ("plaster", "white", "plaster_lo", "roof", "timber"),
    "e": ("pale", "pale_hi", "pale_lo", "mush", "round"),
    "f": ("stone", "stone_hi", "stone_lo", "slate", "arch"),
}


def window(img, x, y, lit, form="square"):
    glow, glow_hi = ("torch", "torch_hi") if lit else ("night", "wall_lo")
    if form == "round":
        rect(img, x + 1, y, x + 5, y + 6, rgba(K)); rect(img, x, y + 1, x + 6, y + 5, rgba(K))
        rect(img, x + 1, y + 1, x + 5, y + 5, rgba(glow)); rect(img, x + 2, y + 2, x + 2, y + 2, rgba(glow_hi))
        rect(img, x + 3, y + 1, x + 3, y + 5, rgba("wood"))
        return
    if form == "arch":
        rect(img, x, y, x + 6, y + 6, rgba(K))
        rect(img, x + 1, y + 1, x + 5, y + 5, rgba(glow))
        put(img, [(x + 1, y + 1), (x + 5, y + 1)], K)
        put(img, [(x + 2, y + 2)], glow_hi)
        rect(img, x + 1, y + 4, x + 5, y + 4, rgba("stone_lo"))
        return
    rect(img, x, y, x + 6, y + 6, rgba(K))
    rect(img, x + 1, y + 1, x + 5, y + 5, rgba(glow))
    rect(img, x + 1, y + 1, x + 2, y + 2, rgba(glow_hi))
    rect(img, x + 3, y + 1, x + 3, y + 5, rgba("wood")); rect(img, x + 1, y + 3, x + 5, y + 3, rgba("wood"))
    if lit and form == "square":
        rect(img, x, y + 7, x + 6, y + 7, rgba("wood"))


def wall_block(img, st, y0, y1):
    wall, whi, wlo, _, form = HOUSE_STYLES[st]
    if st == "e":  # Pilzstiel: schmaler
        rect(img, 6, y0, 25, y1, rgba(K)); rect(img, 7, y0, 24, y1, rgba(wall))
        rect(img, 7, y0, 7, y1, rgba(whi)); rect(img, 23, y0, 24, y1, rgba(wlo))
        for y in range(y0 + 2, y1, 4):
            put(img, [(10 + (y * 7) % 11, y), (11 + (y * 7) % 11, y)], wlo)
        return
    rect(img, 3, y0, 28, y1, rgba(K)); rect(img, 4, y0, 27, y1, rgba(wall))
    rect(img, 4, y0, 4, y1, rgba(whi))
    if st in ("a", "b"):
        for y in range(y0 + 2, y1 + 1, 3):
            rect(img, 5, y, 27, y, rgba(wlo))
    elif st == "c":  # Ziegel
        for y in range(y0, y1 + 1):
            if y % 3 == 2:
                rect(img, 5, y, 27, y, rgba(wlo))
            else:
                for x in range(5 + (4 if (y // 3) % 2 else 0), 28, 8):
                    put(img, [(x, y)], wlo)
    elif st == "d":  # Fachwerk
        for x in (4, 15, 16, 27):
            rect(img, x, y0, x, y1, rgba("wood"))
    elif st == "f":  # Steinquader
        rng = random.Random(y0 * 7 + 3)
        for y in range(y0, y1 + 1):
            if y % 4 == 3:
                rect(img, 5, y, 27, y, rgba(wlo))
            elif y % 4 == 0:
                for x in range(5 + rng.randint(0, 3), 28, 7):
                    put(img, [(x, y), (x, y + 1), (x, y + 2)], wlo)


def house_base(st, lit):
    img = blank(32, 16)
    wall_block(img, st, 0, 15)
    form = HOUSE_STYLES[st][4]
    if st == "e":
        rect(img, 13, 6, 19, 15, rgba(K)); rect(img, 14, 7, 18, 15, rgba("wood"))
        put(img, [(13, 6), (19, 6)], CLEAR if False else "pale")
        rect(img, 14, 6, 18, 6, rgba(K)); put(img, [(17, 11)], "gold")
        window(img, 8, 3, lit, "round") if False else None
        return img
    # Tuer
    dx = 18
    rect(img, dx, 5, dx + 6, 15, rgba(K)); rect(img, dx + 1, 6, dx + 5, 15, rgba("wood"))
    rect(img, dx + 3, 6, dx + 3, 15, rgba("wood_lo")); put(img, [(dx + 4, 11)], "gold")
    if form == "arch":
        put(img, [(dx + 1, 6), (dx + 5, 6)], K)
    window(img, 7, 4, lit, "square" if form in ("shop", "timber") else form)
    if form == "shop":  # Markise ueber Fenster + Tuer
        for x in range(3, 29):
            rect(img, x, 0, x, 1, rgba("roof2_hi") if (x // 2) % 2 else rgba("pearl"))
        rect(img, 3, 2, 28, 2, rgba(K))
    rect(img, 3, 15, 28, 15, rgba("stone_lo"))  # Sockel
    return img


def house_mid(st, lit):
    img = blank(32, 16)
    wall_block(img, st, 0, 15)
    form = HOUSE_STYLES[st][4]
    if st == "e":
        window(img, 12, 4, lit, "round")
        return img
    window(img, 7, 4, lit, "square" if form in ("shop", "timber") else form)
    window(img, 18, 4, lit, "square" if form in ("shop", "timber") else form)
    if st == "d":
        for i in range(6):
            put(img, [(5 + i, 15 - i * 2), (26 - i, 15 - i * 2)], "wood")
    rect(img, 3, 15, 28, 15, rgba(K)); rect(img, 4, 15, 27, 15, rgba("wood"))  # Stockwerkbalken
    return img


def house_roof(st, lit):
    img = blank(32, 16)
    ramp = HOUSE_STYLES[st][3]
    if ramp == "mush":  # Pilzkappe
        for y in range(16):
            w = int(4 + 12 * math.sqrt(min(1, (y + 2) / 14)))
            rect(img, 16 - w, y, 15 + w, y, rgba(K))
            if y < 15 and w > 4:
                rect(img, 17 - w, y, 14 + w, y, rgba("roof_hi" if y < 4 else "roof" if y < 11 else "roof_lo"))
        for (x, y, r) in [(9, 8, 1.6), (20, 6, 2.1), (14, 3, 1.2), (25, 11, 1.2), (5, 12, 1)]:
            disc(img, x, y, r, "white")
        rect(img, 2, 15, 29, 15, rgba(K))
        return img
    hi, mid, lo = {"roof": ("roof_hi", "roof", "roof_lo"), "roof2": ("roof2_hi", "roof2", "roof2_lo"),
                   "slate": ("stone", "stone_lo", "stone_dk")}[ramp]
    for i, y in enumerate(range(1, 16)):
        w = 3 + i
        x0, x1 = max(1, 16 - w), min(30, 15 + w)
        rect(img, x0, y, x1, y, rgba(K))
        if x1 - x0 > 2 and y < 15:
            rect(img, x0 + 1, y, x1 - 1, y, rgba(mid if i % 2 else hi if i % 4 == 0 else lo))
    # Kamin
    rect(img, 21, 2, 24, 9, rgba(K)); rect(img, 22, 3, 23, 9, rgba("stone_lo"))
    if lit:
        put(img, [(22, 2), (23, 2)], "torch_lo")
    if st == "c":  # Laden: Schild am Giebel
        rect(img, 12, 8, 19, 12, rgba(K)); rect(img, 13, 9, 18, 11, rgba("wood"))
        put(img, [(14, 10), (16, 10)], "gold_hi")
    elif st in ("a", "b", "d"):  # Dachluke
        rect(img, 13, 8, 17, 12, rgba(K)); rect(img, 14, 9, 16, 11, rgba("torch" if lit else "night"))
    elif st == "f":  # Laterne am Giebel
        put(img, [(15, 7), (16, 7)], K); rect(img, 15, 8, 16, 10, rgba("torch_hi" if lit else "night"))
    return img


def make_house_parts():
    frames, anims = [], {}
    for st in HOUSE_STYLES:
        for part, fn in (("base", house_base), ("mid", house_mid), ("roof", house_roof)):
            for d in (False, True):
                nm = f"house_{part}_{st}" + ("_dark" if d else "")
                anims[nm] = {"frames": [len(frames)], "fps": 1}
                frames.append(fn(st, not d))
    return strip(frames), anims


def make_house_deco():
    names = ["deco_flowerbox", "deco_laundry", "deco_sign", "deco_cat", "deco_cat_2", "lock_sign",
             "deco_antenna", "deco_birdhouse", "deco_lantern", "deco_pumpkin", "deco_mailbox", "deco_ivy"]
    fr = {n: blank(16, 16) for n in names}
    F = fr["deco_flowerbox"]
    rect(F, 1, 11, 14, 15, rgba(K)); rect(F, 2, 12, 13, 14, rgba("wood")); rect(F, 2, 12, 13, 12, rgba("toast"))
    for i, x in enumerate(range(2, 14, 2)):
        put(F, [(x, 10), (x, 9)], "moss_lo")
        put(F, [(x, 8), (x + 1, 9)], ["pink", "gold", "sky_hi", "blossom_hi", "pink_hi", "gold_hi"][i])
    L = fr["deco_laundry"]
    for x in range(16):
        put(L, [(x, 3 + abs(x - 8) // 4)], "pale_lo")
    for (x, w, h, c) in [(2, 3, 5, "sky"), (7, 3, 4, "pink"), (11, 3, 6, "gold")]:
        y = 4 + abs(x + 1 - 8) // 4
        rect(L, x, y, x + w - 1, y + h - 1, rgba(K)); rect(L, x, y, x + w - 2, y + h - 2, rgba(c))
    G = fr["deco_sign"]
    rect(G, 7, 8, 8, 15, rgba("wood_lo")); rect(G, 2, 3, 13, 9, rgba(K)); rect(G, 3, 4, 12, 8, rgba("wood"))
    put(G, [(4, 6), (5, 6), (7, 6), (8, 6), (10, 6), (11, 6)], "torch_hi")
    for n, nm in enumerate(("deco_cat", "deco_cat_2")):
        C = fr[nm]
        cat = from_grid([
            "k...k.......",
            "kk.kk.......",
            "kwkwk.......",
            "kkkkk.....k.",
            ".kkkkkkk..k.",
            ".kkkkkkkkkk.",
            ".kkkkkkkk...",
            ".k.k..k.k...",
        ] if n == 0 else [
            "k...k.......",
            "kk.kk.......",
            "kkkkk.......",
            "kkkkk.......",
            ".kkkkkkk.kk.",
            ".kkkkkkkkk..",
            ".kkkkkkkk...",
            ".k.k..k.k...",
        ], {"k": "night", "w": "moss_hi"})
        outline(cat, K)
        C.alpha_composite(cat, (2, 8))
    S_ = fr["lock_sign"]
    rect(S_, 7, 10, 8, 15, rgba("wood_lo"))
    rect(S_, 2, 2, 13, 11, rgba(K)); rect(S_, 3, 3, 12, 10, rgba("wood"))
    rect(S_, 6, 6, 9, 9, rgba("gold")); put(S_, [(6, 4), (9, 4), (6, 5), (9, 5), (7, 3), (8, 3)], "metal")
    put(S_, [(7, 7), (8, 7)], K); put(S_, [(6, 6)], "gold_hi")
    A = fr["deco_antenna"]
    rect(A, 7, 4, 7, 15, rgba("metal_lo"))
    for y, w in ((5, 5), (8, 4), (11, 3)):
        rect(A, 7 - w, y, 7 + w, y, rgba("metal"))
    put(A, [(7, 2), (7, 3)], "deny"); put(A, [(7, 1)], "deny_hi")
    B = fr["deco_birdhouse"]
    rect(B, 7, 10, 8, 15, rgba("wood_lo"))
    rect(B, 4, 4, 11, 10, rgba(K)); rect(B, 5, 5, 10, 9, rgba("sky"))
    for i in range(4):
        rect(B, 3 + i, 4 - i, 12 - i, 4 - i, rgba("roof"))
    disc(B, 7.5, 7.5, 1.2, K)
    put(B, [(10, 3)], "gold")
    T = fr["deco_lantern"]
    rect(T, 3, 1, 12, 1, rgba("wood"))
    rect(T, 10, 2, 10, 4, rgba("metal_lo"))
    rect(T, 8, 5, 12, 11, rgba(K)); rect(T, 9, 6, 11, 10, rgba("torch")); put(T, [(10, 7)], "torch_hi")
    P = fr["deco_pumpkin"]
    disc(P, 8, 11, 4.5, K); disc(P, 8, 11, 3.6, "clay")
    put(P, [(6, 9), (6, 10), (10, 9), (10, 10)], "clay_lo")
    put(P, [(8, 6), (8, 5), (9, 5)], "moss_lo"); put(P, [(5, 9)], "clay_hi")
    MB = fr["deco_mailbox"]
    rect(MB, 7, 9, 8, 15, rgba("wood_lo"))
    rect(MB, 3, 4, 12, 9, rgba(K)); rect(MB, 4, 5, 11, 8, rgba("sky_lo")); rect(MB, 4, 5, 11, 5, rgba("sky"))
    rect(MB, 12, 2, 12, 5, rgba(K)); put(MB, [(13, 2), (13, 3)], "deny")
    I = fr["deco_ivy"]
    rng = random.Random(4)
    for x in (3, 9, 13):
        for y in range(0, 16):
            if rng.random() < .8:
                put(I, [(x + (y // 3) % 2, y)], "leaf")
            if y % 3 == 0:
                put(I, [(x - 1, y), (x + 2, y)], "leaf_hi")
    anims = {n: {"frames": [i], "fps": 1} for i, n in enumerate(names) if n != "deco_cat_2"}
    anims["deco_cat"] = {"frames": [3, 3, 3, 4, 4, 3, 3, 3, 3, 4], "fps": 4}
    return strip([fr[n] for n in names]), anims


def build_scaffold():
    img = blank(32, 32)
    for x in (3, 15, 27):
        rect(img, x, 4, x + 1, 31, rgba("wood"))
        rect(img, x, 4, x, 31, rgba("toast"))
    for y in (9, 20, 30):
        rect(img, 1, y, 30, y + 1, rgba(K)); rect(img, 2, y, 29, y, rgba("toast_hi"))
    for i in range(10):
        put(img, [(4 + i, 19 - i), (16 + i, 19 - i)], "wood_lo")
    # Plane mit Warnstreifen
    rect(img, 6, 11, 25, 19, rgba(K)); rect(img, 7, 12, 24, 18, rgba("violet_lo"))
    for x in range(7, 25):
        for y in (12, 18):
            put(img, [(x, y)], "gold" if (x // 2) % 2 else "outline")
    put(img, [(15, 14), (16, 14), (15, 15), (16, 15)], "violet_hi")
    # Ziegelstapel + Eimer
    for (x, y) in [(20, 27), (23, 27), (21, 25)]:
        rect(img, x, y, x + 2, y + 1, rgba("brick"))
    rect(img, 6, 26, 9, 29, rgba(K)); rect(img, 7, 27, 8, 29, rgba("metal"))
    return img


# =========================================================== Tiefen-Biome 64x64 (kachelbar)
BIOME = {
    "dirt": ("dirt_dk", "dirt_lo", "wood_lo"),
    "loam": ("loam_dk", "loam_lo", "loam"),
    "stone": ("stone_dk", "stone_lo", "stone"),
    "hardstone": ("night", "stone_dk", "teal_dk"),
    "obsidian": ("obs_lo", "obs", "violet_dk"),
    "magma": ("magma_lo", "magma", "lava_lo"),
}


def biome_base(layer, seed):
    base, mid, acc = BIOME[layer]
    img = Image.new("RGBA", (64, 64), mix(base, "deep", .35))
    rng = random.Random(seed)
    # weiches Rauschen (periodisch)
    ph = [rng.random() * 6.28 for _ in range(4)]
    for y in range(64):
        for x in range(64):
            v = (math.sin(x / 64 * 6.283 * 2 + ph[0]) + math.sin(y / 64 * 6.283 * 3 + ph[1])
                 + math.sin((x + y) / 64 * 6.283 * 2 + ph[2]) * .7)
            if v > 1.1 and (x * 3 + y) % 2 == 0:
                img.putpixel((x, y), mix(mid, "deep", .4))
    return img, rng


def bg_dirt(v):
    img, rng = biome_base("dirt", 11 + v)
    for r in range(4 + v):  # Wurzelgeflecht, kachelbar
        x, y = rng.randrange(64), rng.randrange(64)
        dx = rng.choice((-1, 1))
        for i in range(50 + rng.randrange(40)):
            wput(img, x, y, mix("wood_lo", "deep", .25))
            if i % 4 == 0:
                wput(img, x + 1, y, mix("wood_lo", "deep", .45))
            y += 1
            if rng.random() < .45:
                x += dx
            if rng.random() < .12:
                dx = -dx
            if rng.random() < .05:  # Nebenwurzel
                xx, yy = x, y
                for j in range(10):
                    wput(img, xx, yy, mix("wood_lo", "deep", .5))
                    xx += dx * -1; yy += 1 if j % 2 else 0
    for i in range(8):
        wput(img, rng.randrange(64), rng.randrange(64), mix("dirt", "deep", .3))
    return img


def bg_loam(v):
    img, rng = biome_base("loam", 21 + v)
    for band in range(5):
        y0 = band * 13 + rng.randrange(4)
        ph = rng.random() * 6.28
        for x in range(64):
            y = y0 + round(2 * math.sin(x / 64 * 6.283 * (1 + band % 2) + ph))
            wput(img, x, y, mix("loam_lo", "deep", .3))
            if (x + band) % 3:
                wput(img, x, y + 1, mix("loam_dk", "deep", .2))
    if v == 2:  # Fossil (Fischgraete)
        cx, cy = 30, 32
        for x in range(cx - 8, cx + 8):
            wput(img, x, cy, mix("pearl_lo", "deep", .45))
        for x in range(cx - 6, cx + 6, 2):
            for d in (1, 2):
                wput(img, x, cy - d, mix("pearl_lo", "deep", .5)); wput(img, x, cy + d, mix("pearl_lo", "deep", .5))
        for d in range(3):
            wput(img, cx + 8 + d, cy - d, mix("pearl_lo", "deep", .45)); wput(img, cx + 8 + d, cy + d, mix("pearl_lo", "deep", .45))
    else:
        for i in range(6):
            x, y = rng.randrange(64), rng.randrange(64)
            for d in range(3):
                wput(img, x + d, y, mix("loam", "deep", .4))
    return img


def bg_stone(v):
    img, rng = biome_base("stone", 31 + v)
    col = mix("stone_lo", "deep", .35)
    col2 = mix("stone", "deep", .55)
    for i in range(5 + v):
        x = rng.randrange(64)
        ln = rng.randrange(8, 20)
        for y in range(ln):  # Stalaktit von oben
            w = max(0, round(3 * (1 - y / ln)))
            for dx in range(-w, w + 1):
                wput(img, x + dx, y, col)
            wput(img, x - w, y, col2)
        x = rng.randrange(64)
        ln = rng.randrange(6, 16)
        for y in range(ln):  # Stalagmit von unten
            w = max(0, round(3 * (1 - y / ln)))
            for dx in range(-w, w + 1):
                wput(img, x + dx, 63 - y, col)
            wput(img, x - w, 63 - y, col2)
    for i in range(4):
        wput(img, rng.randrange(64), rng.randrange(20, 44), mix("teal_lo", "deep", .5))
    return img


def bg_hardstone(v):
    img, rng = biome_base("hardstone", 41 + v)
    for i in range(5 + v):
        x, y = rng.randrange(64), rng.randrange(64)
        for j in range(rng.randrange(2, 5)):
            h = rng.randrange(6, 14)
            ox = x + j * 4 - 6
            tilt = rng.choice((-1, 0, 1))
            for k in range(h):
                w = 2 if k < h - 3 else 1 if k < h - 1 else 0
                xx = ox + (tilt * k) // 4
                for dx in range(-w, w + 1):
                    c = mix("teal_lo", "deep", .55) if dx < 0 else mix("teal_dk", "deep", .1) if dx == 0 else mix("teal_dk", "deep", .45)
                    wput(img, xx + dx, y - k, c)
            wput(img, ox + (tilt * (h - 1)) // 4, y - h, mix("teal_hi", "deep", .55))
    for i in range(10):
        wput(img, rng.randrange(64), rng.randrange(64), mix("teal", "deep", .6))
    return img


def bg_obsidian(v):
    img, rng = biome_base("obsidian", 51 + v)
    for i in range(6 + v):
        x = rng.randrange(64)
        w = rng.randrange(3, 6)
        y0 = rng.randrange(64)
        h = rng.randrange(24, 60)
        for k in range(h):
            for dx in range(w):
                c = mix("violet_dk", "deep", .15) if dx == 0 else mix("obs_hi", "deep", .45) if dx == 1 else mix("obs", "deep", .3)
                wput(img, x + dx, y0 + k, c)
        for dx in range(w):  # Spitze
            wput(img, x + dx, y0 - 1 - abs(dx - w // 2), mix("violet", "deep", .55))
    return img


def bg_magma(v, frame=0):
    img, rng = biome_base("magma", 61 + v)
    for i in range(8):
        x, y = rng.randrange(64), rng.randrange(64)
        for d in range(rng.randrange(3, 7)):
            wput(img, x + d, y + (d % 2), mix("lava_lo", "deep", .55))
    # Lavafall (fliesst nach unten, Periode 16)
    fx = 20 if v == 1 else 42
    for y in range(64):
        for dx in range(-3, 4):
            t = ((y - frame * 4) % 16)
            c = "lava_hi" if (dx in (-1, 0) and t < 3) else "lava" if abs(dx) < 2 else "lava_lo"
            if abs(dx) == 3 and (y + frame) % 3:
                continue
            wput(img, fx + dx + round(math.sin(y / 64 * 6.283) * 1.4), y, mix(c, "magma_lo", .15 if abs(dx) < 3 else .5))
    for (dx, dy) in [(-5, 0), (5, 1), (-6, 3), (6, 4)]:
        wput(img, fx + dx, (frame * 16 + dy * 9) % 64, mix("torch", "deep", .3))
    return img


def make_biome_bg():
    frames, anims = [], {}
    fns = {"dirt": bg_dirt, "loam": bg_loam, "stone": bg_stone, "hardstone": bg_hardstone, "obsidian": bg_obsidian}
    for layer in ("dirt", "loam", "stone", "hardstone", "obsidian"):
        for v in (1, 2):
            anims[f"bg_{layer}_{v}"] = {"frames": [len(frames)], "fps": 1}
            frames.append(fns[layer](v))
    for v in (1, 2):
        anims[f"bg_magma_{v}"] = {"frames": list(range(len(frames), len(frames) + 4)), "fps": 6}
        frames += [bg_magma(v, f) for f in range(4)]
    return strip(frames), anims


# ---------------------------------------------------------------- neue Hoehlen-Deko 16x16
def make_cave_deco2():
    still = ["worm", "roots_hang", "clay_pot", "fossil_fish", "stalagmite", "geode", "crystal_cluster",
             "obsidian_shard", "purple_vent", "mushroom_glow", "bones_pile", "moss_patch"]
    fr = {n: blank(16, 16) for n in still}
    W_ = fr["worm"]
    for i, (x, y) in enumerate([(3, 12), (4, 11), (5, 11), (6, 12), (7, 13), (8, 13), (9, 12), (10, 11), (11, 11)]):
        put(W_, [(x, y), (x, y + 1)], "pink_lo" if i % 2 else "pink")
    put(W_, [(12, 11), (12, 12)], "pink_hi"); put(W_, [(12, 11)], K)
    outline(W_)
    R = fr["roots_hang"]
    for (x, ln) in [(3, 10), (7, 14), (11, 8), (13, 5)]:
        xx = x
        for y in range(ln):
            put(R, [(xx, y)], "wood" if y < ln - 2 else "wood_lo")
            if y % 3 == 2:
                xx += 1 if (x + y) % 2 else -1
    P = fr["clay_pot"]
    disc(P, 8, 11, 4.4, K); disc(P, 8, 11, 3.5, "clay_lo"); rect(P, 6, 5, 10, 7, rgba(K)); rect(P, 7, 6, 9, 7, rgba("clay_lo"))
    put(P, [(6, 10), (6, 11)], "clay"); put(P, [(5, 12), (11, 12)], "clay_dk")
    rect(P, 5, 12, 11, 12, rgba("gold_lo"))
    Fi = fr["fossil_fish"]
    for x in range(3, 12):
        put(Fi, [(x, 8)], "pearl")
    for x in range(4, 11, 2):
        put(Fi, [(x, 6), (x, 7), (x, 9), (x, 10)], "pearl_lo")
    put(Fi, [(12, 7), (13, 6), (12, 9), (13, 10)], "pearl"); put(Fi, [(2, 8), (1, 7), (1, 9)], "pearl"); put(Fi, [(3, 7)], K)
    Sg = fr["stalagmite"]
    for (x, ln) in [(4, 7), (8, 12), (12, 5)]:
        for y in range(ln):
            w = max(0, 2 - y * 3 // ln)
            rect(Sg, x - w, 15 - y, x + w, 15 - y, rgba("stone_lo"))
            put(Sg, [(x - w, 15 - y)], "stone")
    put(Sg, [(8, 3)], "teal_hi")
    Ge = fr["geode"]
    disc(Ge, 8, 9, 5.5, K); disc(Ge, 8, 9, 4.6, "stone"); disc(Ge, 8, 9, 3.4, "violet_lo"); disc(Ge, 8, 9, 2, "violet")
    put(Ge, [(7, 8), (9, 10)], "violet_hi"); put(Ge, [(6, 7)], "white")
    Cc = fr["crystal_cluster"]
    for (x, h, c) in [(4, 6, "teal"), (7, 10, "teal"), (10, 7, "sky"), (12, 4, "teal")]:
        for y in range(h):
            w = 1 if y < h - 2 else 0
            rect(Cc, x - w, 15 - y, x + w, 15 - y, rgba(c))
            put(Cc, [(x + w, 15 - y)], c + "_lo")
        put(Cc, [(x, 15 - h)], c + "_hi")
    outline(Cc)
    Ob = fr["obsidian_shard"]
    for (x, h) in [(6, 11), (10, 7)]:
        for y in range(h):
            w = 2 if y < h - 4 else 1 if y < h - 1 else 0
            rect(Ob, x - w, 15 - y, x + w, 15 - y, rgba("obs"))
            put(Ob, [(x - w, 15 - y)], "violet_lo")
        put(Ob, [(x, 15 - h + 1)], "violet_hi")
    outline(Ob)
    Pv = fr["purple_vent"]
    rect(Pv, 4, 13, 11, 15, rgba(K)); rect(Pv, 5, 13, 10, 15, rgba("obs_hi")); rect(Pv, 7, 13, 8, 13, rgba("violet"))
    for (x, y, a) in [(7, 10, 200), (8, 7, 140), (7, 4, 90), (9, 2, 50)]:
        disc(Pv, x, y, 1.4, "violet_hi", a)
    Mg = fr["mushroom_glow"]
    for (x, h, r) in [(5, 4, 2.6), (10, 7, 3.3)]:
        rect(Mg, x, 15 - h, x, 15, rgba("pale"))
        disc(Mg, x, 15 - h, r, "teal")
        put(Mg, [(x - 1, 15 - h - 1)], "teal_hi")
        rect(Mg, x - int(r), 15 - h + 1, x + int(r), 15 - h + 1, rgba("teal_lo"))
    Bp = fr["bones_pile"]
    for (x, y, d) in [(3, 13, 1), (6, 12, -1), (9, 14, 1)]:
        for i in range(5):
            put(Bp, [(x + i, y + (i * d) // 3)], "pearl")
        put(Bp, [(x - 1, y), (x + 5, y + d)], "white")
    disc(Bp, 12, 12, 2.2, "pearl"); put(Bp, [(11, 12), (13, 12)], K)
    outline(Bp)
    Mp = fr["moss_patch"]
    for x in range(1, 15):
        h = 1 + (x * 7) % 3
        rect(Mp, x, 16 - h, x, 15, rgba("moss_lo" if x % 2 else "moss_dk"))
    put(Mp, [(4, 13), (9, 12), (12, 13)], "moss_hi")
    frames = [fr[n] for n in still]
    anims = {n: {"frames": [i], "fps": 1} for i, n in enumerate(still)}
    # animiert: drip, lava_pool, ember_vent
    for nm in ("drip", "lava_pool", "ember_vent"):
        fs = []
        for f in range(4):
            im = blank(16, 16)
            if nm == "drip":
                rect(im, 6, 0, 9, 1, rgba("stone_lo")); put(im, [(7, 2), (8, 2)], "stone_lo")
                if f < 3:
                    put(im, [(7, 3 + f * 4), (7, 4 + f * 4)], "teal_hi")
                else:
                    put(im, [(5, 14), (9, 14), (6, 13), (8, 13)], "teal_hi")
                rect(im, 4, 15, 11, 15, rgba("teal_lo"))
            elif nm == "lava_pool":
                rect(im, 1, 11, 14, 15, rgba(K)); rect(im, 2, 12, 13, 15, rgba("lava_lo"))
                for x in range(2, 14):
                    if (x + f) % 4 == 0:
                        put(im, [(x, 12)], "lava_hi")
                    elif (x + f) % 4 == 1:
                        put(im, [(x, 12), (x, 13)], "lava")
                disc(im, 5 + f * 2 % 8, 11 - (f % 2), 1, "lava")
                put(im, [(9, 9 - f)], "torch_hi") if f < 3 else None
            else:
                rect(im, 5, 13, 10, 15, rgba(K)); rect(im, 6, 14, 9, 15, rgba("magma")); put(im, [(7, 13), (8, 13)], "lava")
                for j, (x0, sp) in enumerate([(7, 3), (8, 2), (6, 4)]):
                    y = 12 - ((f * sp + j * 5) % 12)
                    put(im, [(x0 + (y + j) % 3 - 1, y)], "torch_hi" if y > 6 else "lava_lo")
            fs.append(im)
        anims[nm] = {"frames": list(range(len(frames), len(frames) + 4)), "fps": 6 if nm == "drip" else 8}
        frames += fs
    return frames, anims


# =========================================================== Plinko-Automat, Druckwelle
def ball_dropper(f, mode):
    img = blank(32, 32)
    # Trichter
    for y in range(4, 18):
        w = max(3, 14 - (y - 4))
        rect(img, 16 - w, y, 15 + w, y, rgba(K))
        rect(img, 17 - w, y, 14 + w, y, rgba("metal" if y % 3 else "metal_lo"))
        put(img, [(17 - w, y)], "metal_hi")
    rect(img, 1, 2, 30, 5, rgba(K)); rect(img, 2, 3, 29, 4, rgba("violet_lo")); rect(img, 2, 3, 29, 3, rgba("violet"))
    # Kugeln im Trichter
    for (x, y) in [(10, 6), (14, 7), (19, 6), (22, 7), (16, 9)]:
        disc(img, x, y, 1.7, "stone_hi")
        put(img, [(x - 1, y - 1)], "white")
    # Ausgabe-Roehre
    rect(img, 13, 18, 18, 25, rgba(K)); rect(img, 14, 18, 17, 25, rgba("metal_lo"))
    rect(img, 12, 25, 19, 27, rgba(K)); rect(img, 13, 25, 18, 26, rgba("metal"))
    # Lampe
    lit = (mode == "idle" and f % 2 == 0) or mode == "drop"
    rect(img, 22, 19, 26, 23, rgba(K)); rect(img, 23, 20, 25, 22, rgba("moss" if lit else "moss_dk"))
    if lit:
        put(img, [(23, 20)], "moss_hi")
    if mode == "drop":
        y = [19, 22, 26, 30][f]
        disc(img, 15.5, y, 2.2, K); disc(img, 15.5, y, 1.6, "gold")
        put(img, [(15, y - 1)], "gold_hi")
        if f == 3:
            for (x, yy) in [(11, 28), (20, 28), (10, 30), (21, 30)]:
                put(img, [(x, yy)], "spark")
    return img


def shockwave(f):
    img = blank(48, 48)
    r = [5, 10, 15, 19, 22][f]
    th = [3, 3, 2, 2, 1][f]
    a = [255, 230, 190, 130, 70][f]
    for y in range(48):
        for x in range(48):
            d = math.hypot(x - 23.5, y - 23.5)
            if r - th <= d <= r:
                c = rgba("white" if d > r - 1 else "teal_hi")
                img.putpixel((x, y), c[:3] + (a,))
            elif f == 0 and d < r - th:
                img.putpixel((x, y), rgba("white"))
    # Bruchstuecke
    for k in range(8):
        ang = k * math.pi / 4 + .3
        x, y = 23.5 + math.cos(ang) * (r + 2), 23.5 + math.sin(ang) * (r + 2)
        if 0 <= x < 48 and 0 <= y < 48 and f < 4:
            img.putpixel((int(x), int(y)), rgba("stone_hi")[:3] + (a,))
    return img


# =========================================================== Relikt-Icons (12x12 + Glow)
RELIC2 = {
    "zahn": ([".kkkkkkkk...", "kwwwwwwwwk..", "kwhwwwwwwk..", "kwwwwwwwwk..", ".kwwwwwwk...", ".kwwkkwwk...",
              ".kwk..kwk...", "..k....k....", "............", "............", "............", "............"],
             {"k": K, "w": "pearl_hi", "h": "white"}, "pearl"),
    "muenze": (["...kkkkk....", "..kgggggk...", ".kgGkkkGgk..", "kgGgkggGggk.", "kgGgkkkGggk.", "kgGgggkGggk.",
                "kgGkkkkGggk.", ".kgGGGGggk..", "..kgggggk...", "...kkkkk....", "............", "............"],
               {"k": K, "g": "gold", "G": "gold_lo"}, "gold"),
    "feder": (["........kk..", ".......kwk..", "......kwsk..", ".....kwssk..", "....kwssk...", "...kwssk....",
               "..kwssk.....", "..kssk......", ".kkkk.......", ".k..........", "k...........", "............"],
              {"k": K, "w": "white", "s": "sky"}, "sky_hi"),
    "kleeblatt": (["..kk..kk....", ".kggkkggk...", ".kgGgggGk...", "..kggggk....", ".kggggggk...", "kggGkkGggk..",
                   "kgGk..kGgk..", ".kk.kk.kk...", "....kdk.....", ".....kdk....", "......kk....", "............"],
                  {"k": K, "g": "moss", "G": "moss_lo", "d": "moss_dk"}, "moss_hi"),
    "nagel": (["..kkkkkkk...", "..kmmmmmk...", "...kkmkk....", "....kmk.....", "....kmk.....", "....kmk.....",
               "....kmk.....", "....kmk.....", "....kmk.....", ".....k......", "............", "............"],
              {"k": K, "m": "metal"}, "metal_hi"),
    "kompass": (["...kkkkk....", "..kmmmmmk...", ".kmwwdwwmk..", "kmwwwdwwwmk.", "kmwwwdwwwmk.", "kmwwwkwwwmk.",
                 "kmwwwswwwmk.", "kmwwwswwwmk.", ".kmwwswwmk..", "..kmmmmmk...", "...kkkkk....", "............"],
                {"k": K, "m": "gold_lo", "w": "pale_hi", "d": "deny", "s": "sky"}, "gold"),
    "laterne": (["....kkk.....", "....k.k.....", "...kkkkk....", "..kmmmmmk...", "..kfFFffk...", "..kfFffFk...",
                 "..kffFffk...", "..kfffffk...", "..kmmmmmk...", "...kkkkk....", "............", "............"],
                {"k": K, "m": "metal", "f": "torch", "F": "torch_hi"}, "torch"),
    "sanduhr": ([".kkkkkkkk...", ".kwwwwwwk...", "..kssssk....", "...kssk.....", "....kk......", "...k.sk.....",
                 "..k..s.k....", ".kssssssk...", ".kwwwwwwk...", ".kkkkkkkk...", "............", "............"],
                {"k": K, "w": "wood", "s": "gold_hi"}, "gold_hi"),
    "wuerfel": (["kkkkkkkkk...", "kwwwwwwwk...", "kwkwwwkwk...", "kwwwwwwwk...", "kwwwkwwwk...", "kwwwwwwwk...",
                 "kwkwwwkwk...", "kwwwwwwwk...", "kkkkkkkkk...", "............", "............", "............"],
                {"k": K, "w": "white"}, "pink_hi"),
    "krone": (["k...k...k...", "kk.kgk.kk...", "kgkgggkgk...", "kgggggggk...", "kgrgggbgk...", "kgggggggk...",
               "kGGGGGGGk...", "kkkkkkkkk...", "............", "............", "............", "............"],
              {"k": K, "g": "gold", "G": "gold_lo", "r": "deny", "b": "sky"}, "gold"),
    "herz": ([".kk...kk....", "kppk.kppk...", "kpwpkpppk...", "kpppppppk...", "kpppppppk...", ".kpppppk....",
              "..kpppk.....", "...kpk......", "....k.......", "............", "............", "............"],
             {"k": K, "p": "pink", "w": "white"}, "pink_hi"),
    "auge": (["............", "...kkkkk....", ".kkwwwwwkk..", "kwwwvvvwwwk.", "kwwvkkkvwwk.", "kwwvkwkvwwk.",
              "kwwwvvvwwwk.", ".kkwwwwwkk..", "...kkkkk....", "............", "............", "............"],
             {"k": K, "w": "white", "v": "violet"}, "violet_hi"),
}


def relic_icons():
    frames, names = [], []
    for name, (rows, key, glow) in RELIC2.items():
        icon = from_grid(rows, key)
        # Inhalt mittig setzen
        bb = icon.getbbox()
        icon = icon.crop(bb)
        cen = blank(12, 12)
        cen.alpha_composite(icon, ((12 - icon.width) // 2, (12 - icon.height) // 2))
        frames.append(halo(cen, glow, .8, 2))
        names.append(name)
    return frames, names


# =========================================================== Rarity
RARITY5 = {
    "common": ("metal_hi", "metal", "metal_lo"),
    "uncommon": ("unc_hi", "unc", "unc_lo"),
    "rare": ("sky_hi", "sky", "sky_lo"),
    "epic": ("violet_hi", "violet", "violet_lo"),
    "legendary": ("gold_hi", "gold", "gold_lo"),
}


def rarity_frame(r, f=0):
    """20x20-Rahmen fuer Relikt-Icons (16x16 passen mittig rein, Versatz 2,2)."""
    hi, mid, lo = RARITY5[r]
    img = blank(20, 20)
    rect(img, 1, 0, 18, 19, rgba(K)); rect(img, 0, 1, 19, 18, rgba(K))
    rect(img, 1, 1, 18, 18, rgba(mid))
    rect(img, 1, 1, 18, 1, rgba(hi)); rect(img, 1, 1, 1, 18, rgba(hi))
    rect(img, 2, 18, 18, 18, rgba(lo)); rect(img, 18, 2, 18, 18, rgba(lo))
    rect(img, 2, 2, 17, 17, rgba(K))
    rect(img, 3, 3, 16, 16, mix("night", mid, .18))
    for y in range(3, 17):
        for x in range(3, 17):
            if (x + y) % 4 == 0:
                img.putpixel((x, y), mix("night", mid, .3))
    order = list(RARITY5)
    lvl = order.index(r)
    # Ecknieten je Stufe
    if lvl >= 1:
        for (x, y) in [(1, 1), (18, 1), (1, 18), (18, 18)]:
            put(img, [(x, y)], "white")
    if lvl >= 3:
        for (x, y) in [(9, 0), (10, 0), (9, 19), (10, 19), (0, 9), (0, 10), (19, 9), (19, 10)]:
            put(img, [(x, y)], hi)
    if r == "legendary":  # wandernder Glanz
        for i in range(20):
            p = (i + f * 5) % 76
            pts = [(p, 0)] if p < 19 else [(19, p - 19)] if p < 38 else [(19 - (p - 38), 19)] if p < 57 else [(0, 19 - (p - 57))]
            for (x, y) in pts:
                if i < 4:
                    put(img, [(min(19, x), min(19, y))], "white" if i < 2 else "gold_hi")
    return img


def make_rarity():
    frames, anims = [], {}
    for r in RARITY5:
        n = 4 if r == "legendary" else 1
        anims[r] = {"frames": list(range(len(frames), len(frames) + n)), "fps": 6 if n > 1 else 1}
        frames += [rarity_frame(r, f) for f in range(n)]
    return strip(frames), anims


def badge(r):
    """12x8 Level-Plakette; Zahl schreibt der Code darauf."""
    hi, mid, lo = RARITY5[r]
    img = blank(14, 8)
    rect(img, 1, 0, 12, 7, rgba(K)); rect(img, 0, 1, 13, 6, rgba(K))
    rect(img, 1, 1, 12, 6, rgba(lo)); rect(img, 1, 1, 12, 1, rgba(mid)); put(img, [(1, 1)], hi)
    return img


def make_card_uncommon():
    M.RARITY.setdefault("uncommon", RARITY5["uncommon"])
    return M.card("uncommon")


# =========================================================== Upgrade-Icons 12x12
ICON_KEY = {"k": K, "w": "white", "y": "gold", "Y": "gold_lo", "h": "gold_hi", "t": "teal", "T": "teal_lo",
            "v": "violet", "V": "violet_lo", "p": "pink", "P": "pink_lo", "m": "metal", "M": "metal_lo",
            "g": "moss", "G": "moss_lo", "c": "crumb", "C": "crumb_lo", "d": "wood", "D": "wood_lo",
            "r": "deny", "s": "sky", "S": "sky_lo", "f": "torch", "F": "torch_hi", "o": "clay", "e": "stone_hi", "R": "deny_hi", "O": "clay_lo", "A": "pale",
            "E": "stone", "a": "pale_hi"}
ICONS = {
    "speed": ["....kkk...", "...kyyk...", "..kyyk....", ".kyyykkk..", "kyyyyyyk..", "kkkyyyk...", "..kyyk....",
              ".kyyk.....", ".kyk......", ".kk......."],
    "power": ["..kkkkkk..", ".kmmmmmMk.", ".kmmmmmMk.", ".kkkkkkkk.", "....kdk...", "....kdk...", "....kdk...",
              "....kdk...", "....kDk...", "....kkk..."],
    "aoe": ["..kkkkkk..", ".kp....pk.", "kp.kkkk.pk", "kp.kyyk.pk", "kp.kyyk.pk", "kp.kkkk.pk", ".kp....pk.",
            "..kkkkkk..", "..........", ".........."],
    "crit": ["....k.....", "...kyk....", "kkkkykkkk.", "kyyyhyyyk.", ".kyyhyyk..", "..kyyyk...", ".kyykyyk..",
             ".kyk.kyk..", ".kk...kk..", ".........."],
    "luck": [".kk..kk...", "kggkkggk..", "kgGggGgk..", ".kggggk...", "kggggggk..", "kgGkkGgk..", ".kk.kGk...",
             ".....kGk..", "......kk..", ".........."],
    "worker": ["...kkkk...", ".kkccccck.", "kcckccckCk", "kccccccCCk", "kccc..ccCk", "kcccccccCk", ".kCCCCCCk.",
               "..kkkkkk..", "..........", ".........."],
    "capacity": ["....kk....", "...kppk...", "..kppppk..", ".kppppppk.", "kkkkkkkkkk", ".kvvvvvvk.", ".kvfkvvvk.",
                 ".kvvkdkvk.", ".kvvkdkvk.", ".kkkkkkkk."],
    "sleep": ["...kkk....", "..kssk..k.", ".kssk..kwk", ".kssk...k.", ".kssk.....", ".ksssk...k", "..kssskkk.",
              "...kkkkk..", "..........", ".........."],
    "light": ["....kk....", "...kFfk...", "...kfFk...", "...kffk...", "....kk....", "....kdk...", "....kdk...",
              "....kdk...", "....kDk...", "....kkk..."],
    "depth": ["...kkkk...", "..kmmmmk..", "..kmMmmk..", "...kmmk...", "...kmMk...", "....kk....", "..k....k..",
              "..kk..kk..", "...kkkk...", "....kk...."],
    "ore": ["...kkkk...", "..kttttk..", ".kwtttTTk.", "ktttttTTTk", ".kttTTTTk.", "..kTTTTk..", "...kTTk...",
            "....kk....", "..........", ".........."],
    "coin": ["..kkkkk...", ".kyyyyyk..", "kyYkkkYyk.", "kyYkyyYyk.", "kyYkkkYyk.", "kyYyykYyk.", "kyYkkkYyk.",
             ".kyyyyyk..", "..kkkkk...", ".........."],
    "ball": ["...kkkk...", "..keeeek..", ".keweeeEk.", ".keeeeeEk.", ".keeeeEEk.", ".kEeeEEEk.", "..kEEEEk..",
             "...kkkk...", "..........", ".........."],
    "peg": ["..........", "...kkkk...", "..kmmmmk..", "..kmwmMk..", "..kmmMMk..", "...kkkk...", "..........",
            ".kk....kk.", ".kfk..kfk.", "..k....k.."],
    "auto": ["...kkkk...", "..kmmmmk..", ".km.kk.mk.", "kmmkkkkmmk", "km.kyyk.mk", "km.kyyk.mk", "kmmkkkkmmk",
             ".km.kk.mk.", "..kmmmmk..", "...kkkk..."],
    "pack": ["kkkkkkkkk.", "kmmmmmmmk.", "kvvvvvvvk.", "kvVvhvvVk.", "kvvhyhvvk.", "kvVvhvvVk.", "kvvvvvvvk.",
             "kmmmmmmmk.", "kkkkkkkkk.", ".........."],
    "card": [".kkkkkkk..", ".ksssssk..", ".kskkksk..", ".ksk.ksk..", ".kskkksk..", ".ksssssk..", ".kaaaaak..",
             ".kaaaaak..", ".kkkkkkk..", ".........."],
    "relic": ["..........", "..kkkkkk..", ".koooooOk.", "kkkkkkkkkk", "kooOkyoOok", "kooOkkoOok", "kooooooOok",
              "kkkkkkkkkk", "..........", ".........."],
    "climb": ["kdk..kdk..", "kdkkkkdk..", "kdddddddk.", "kdkkkkdk..", "kdk..kdk..", "kdkkkkdk..", "kdddddddk.",
              "kdkkkkdk..", "kdk..kdk..", "kkk..kkk.."],
    "wood": ["..........", ".kkkkkkk..", "kdddddddkk", "kdddddddkC", "kDDDDDDDkc", "kdddddddkC", ".kkkkkkk..",
             "..........", "..........", ".........."],
    "sword": [".......kk.", "......kwk.", ".....kwmk.", "....kwmk..", ".k.kwmk...", ".kkkmk....", "..kyk.....",
              ".kykkk....", "kyk.......", "kk........"],
    "grave": ["...kkkk...", "..kEEEEk..", ".kEeEEEEk.", ".kEEkEEEk.", ".kEkkkEEk.", ".kEEkEEEk.", ".kEEkEEEk.",
              ".kEEEEEEk.", "kgGgggGggk", "kkkkkkkkkk"],
    "core": ["....kk....", "...kpwk...", "..kppppk..", ".kpppPPPk.", "kpppPPPPPk", ".kpPPPPPk.", "..kPPPPk..",
             "...kPPk...", "....kk....", ".........."],
    "time": ["kkkkkkkk..", "kddddddk..", ".kyyyyk...", "..kyyk....", "...kk.....", "..k.yk....", ".k..y.k...",
             "kyyyyyyk..", "kddddddk..", "kkkkkkkk.."],
    "magnet": ["kkk..kkk..", "kwk..kwk..", "krk..krk..", "krk..krk..", "krkkkkrk..", "krrrrrrk..", ".krrrrk...",
               "..kkkk....", "..........", ".........."],
    "xp": ["....k.....", "...kgk....", "..kgggk...", ".kgggggk..", "kkkgggkkk.", "..kgggk...", "..kgggk...",
           "..kGGGk...", "..kkkkk...", ".........."],
    "plinko": ["k.k.k.k.k.", "..........", ".k.k.k.k..", "..........", "k.k.k.k.k.", "..........", "kykpktksk.",
               "kkkkkkkkk.", "..........", ".........."],
    "village": ["..kk......", ".kppk.kk..", "kppppkvvk.", "kkkkkkvvvk", ".kfkk.kkkk", ".kkdk.kfk.", ".kkdk.kdk.",
                "kkkkkkkkkk", "..........", ".........."],
    "set": ["kkk.kkk...", "kpk.ksk...", "kkk.kkk...", "..........", "kkk.kkk...", "kyk.kgk...", "kkk.kkk...",
            "........k.", ".......kyk", "........k."],
    "level": ["....k.....", "...kyk....", "..kyhyk...", ".kyyhyyk..", "kkkyyykkk.", "..kyyyk...", "..kkkkk...",
              "..kyyyk...", "..kkkkk...", ".........."],
}
ICON_GLOW = {"crit": "gold_hi", "luck": "moss_hi", "core": "pink_hi", "ore": "teal_hi", "relic": "gold",
             "level": "gold_hi", "xp": "moss_hi", "speed": "gold_hi", "magnet": "deny_hi"}

# Namen, die der UI-Thread nutzt (ui_icons); vorhandene werden wiederverwendet
ICONS.update({
    "krumel": ICONS["worker"],
    "damage": ["k.........", "kwk.......", ".kwk......", "..kwk.....", "...kwk.k..", "....kwkmk.", ".....kmk..",
               "....kmkdk.", "......kDk.", ".......kk."],
    "sleep": ["..k.k.....", "...k.k....", "..........", "kkkkkkk...", "kaaaaakkk.", "kaDDDakak.", "kaDDDakak.",
              "kaaaaakk..", ".kaaak....", "..kkk....."],
    "house": ICONS["capacity"],
    "building": ["k.........", "kkkkk.....", "krrrrk....", "krrrk.....", "kkkk......", "k.........",
                 "kkkkkkkkk.", "kvvvvvvvk.", "kvfvvdvvk.", "kkkkkkkkk."],
    "click": ["..kk......", ".kwwk.....", ".kwwk.....", ".kwwkkkk..", ".kwwkwwkk.", "kkwwwwwwk.", "kwkwwwwwk.",
              "kwwwwwwwk.", ".kwwwwwk..", "..kkkkk..."],
    "field": ["kk..kk..kk", "k........k", "..kkkkkk..", "..kEEEEk..", "k.kEeEEk.k", "k.kEEEEk.k", "..kEEEEk..",
              "..kkkkkk..", "k........k", "kk..kk..kk"],
    "block": ["kkkkkkkkkk", "keeeeeeeEk", "keppeeeeEk", "kepeeeeeEk", "keeeEeeeEk", "keeeeepeEk", "keeeeppeEk",
              "kEEEEEEEEk", "kkkkkkkkkk", ".........."],
    "special": [".k.....k..", "kyk...kkk.", ".k..kkcccck", "...kcckcck", "..kccccccCk", "..kccc..cCk", "..kcccccCCk",
                "...kCCCCk.", "....kkkk..", ".........."],
    "store": ["...kkk....", "..kdddk...", "...kkk....", "..kaaak...", ".kaaaaak..", "kaaeaaaak.", "kaeeeaaak.",
              "kaaeaaaAk.", ".kaaaaAk..", "..kkkkk..."],
    "drop": ["...kkkk...", "..keeeek..", "..keweEk..", "..kEEEEk..", "...kkkk...", "....kk....", "..kkggkk..",
             "...kggk...", "....kk....", ".........."],
    "bin": ["k........k", "kk......kk", "kyk....kyk", "kyyk..kyyk", "kyyykkyyyk", "kyyyyyyyyk", "kYYYYYYYYk",
            "kkkkkkkkkk", "..........", ".........."],
    "offline": ["...kkkk...", "..kssk....", ".kssk.....", ".kssk..k..", ".kssk.kwk.", ".ksssk.k..", "..kssskkk.",
                "...kkkkk..", "..........", ".........."],
    "gamble": ICONS["wuerfel"] if "wuerfel" in ICONS else ["kkkkkkkkk.", "kwwwwwwwk.", "kwkwwwkwk.", "kwwwwwwwk.",
                                                          "kwwwkwwwk.", "kwwwwwwwk.", "kwkwwwkwk.", "kwwwwwwwk.", "kkkkkkkkk.", ".........."],
    "slot": ["RRR.RRR.RRR", "..r...r...r", ".r...r...r.", ".r...r...r.", ".r...r...r.", "...........",
             "kkkkkkkkkkk", "kyyyyyyyyyk", "kkkkkkkkkkk"],
})
ICONS["ball"] = ["...kkkk...", "..kppyyk..", ".kpwpyyyk.", ".kpppyyyk.", ".ktttsssk.", ".kTttsssk.", "..kTTSSk..",
                 "...kkkk...", "..........", ".........."]
ICON_GLOW.update({"special": "gold_hi", "gamble": "pink_hi", "slot": "deny_hi", "damage": "white"})


def make_icons():
    frames, anims = [], {}
    for name, rows in ICONS.items():
        wd = max(len(r) for r in rows)
        g = from_grid([r.ljust(wd, ".") for r in rows], ICON_KEY)
        bb = g.getbbox()
        g = g.crop(bb)
        img = blank(12, 12)
        img.alpha_composite(g, ((12 - g.width) // 2, (12 - g.height) // 2))
        anims[name] = {"frames": [len(frames)], "fps": 1}
        frames.append(img)
    # Leucht-Varianten (fuer "leistbar"/"neu")
    for name, rows in ICONS.items():
        f = frames[anims[name]["frames"][0]]
        bb = f.getbbox()
        inner = f.crop(bb)
        gl = halo(inner, ICON_GLOW.get(name, "white"), .7, 1)
        img = blank(12, 12)
        img.alpha_composite(gl, ((12 - gl.width) // 2, (12 - gl.height) // 2))
        anims[name + "_glow"] = {"frames": [len(frames)], "fps": 1}
        frames.append(img)
    return strip(frames), anims


# =========================================================== Pixel-UI (9-Slice)
def ui_box(kind):
    """24x24, 9-Slice mit Rand 6 (Ecken 6x6, Mitte kachelbar)."""
    img = blank(24, 24)
    body = {"panel": "paper", "panel_inset": "paper_lo", "button": "violet_lo", "button_hover": "violet",
            "button_press": "violet_dk", "button_off": "stone_dk", "tab": "paper_lo", "tab_on": "paper",
            "tooltip": "night", "button_gold": "gold_lo", "header": "violet_dk"}[kind]
    hi = {"panel": "obs_hi", "panel_inset": "outline", "button": "violet", "button_hover": "violet_hi",
          "button_press": "violet_lo", "button_off": "stone_lo", "tab": "obs", "tab_on": "violet_lo",
          "tooltip": "teal_lo", "button_gold": "gold", "header": "violet_lo"}[kind]
    lo = {"panel": "paper_lo", "panel_inset": "paper", "button": "violet_dk", "button_hover": "violet_lo",
          "button_press": "violet_lo", "button_off": "night", "tab": "night", "tab_on": "paper_lo",
          "tooltip": "outline", "button_gold": "gold_dk", "header": "night"}[kind]
    K_ = rgba(K)
    # abgeschraegte Ecken
    rect(img, 1, 0, 22, 23, K_); rect(img, 0, 1, 23, 22, K_)
    rect(img, 1, 1, 22, 22, rgba(body))
    if kind == "button_press":
        rect(img, 1, 1, 22, 2, rgba(lo)); rect(img, 1, 1, 2, 22, rgba(lo))
    elif kind == "panel_inset":
        rect(img, 1, 1, 22, 1, rgba(hi)); rect(img, 1, 1, 1, 22, rgba(hi))
        rect(img, 2, 22, 22, 22, rgba(lo)); rect(img, 22, 2, 22, 22, rgba(lo))
    else:
        rect(img, 1, 1, 22, 1, rgba(hi)); rect(img, 1, 1, 1, 22, rgba(hi))
        rect(img, 2, 22, 22, 22, rgba(lo)); rect(img, 22, 2, 22, 22, rgba(lo))
        if kind.startswith("button"):
            rect(img, 2, 21, 21, 21, rgba(lo))
    if kind in ("panel", "tooltip", "header"):  # Nieten / Neon-Kante
        for (x, y) in [(3, 3), (20, 3), (3, 20), (20, 20)]:
            put(img, [(x, y)], "teal_lo" if kind == "tooltip" else "obs_hi")
    if kind == "tab_on":
        rect(img, 2, 1, 21, 1, rgba("teal")); rect(img, 3, 2, 20, 2, rgba("teal_lo"))
    if kind == "tab":  # unten offen
        rect(img, 1, 22, 22, 23, rgba(K))
    return img


def ui_bar(kind):
    """24x8, 9-Slice mit Rand 3."""
    img = blank(24, 8)
    rect(img, 1, 0, 22, 7, rgba(K)); rect(img, 0, 1, 23, 6, rgba(K))
    if kind == "bar_bg":
        rect(img, 1, 1, 22, 6, rgba("night")); rect(img, 1, 1, 22, 1, rgba("outline"))
        return img
    ramp = {"bar_fill": ("teal_hi", "teal", "teal_lo"), "bar_gold": ("gold_hi", "gold", "gold_lo"),
            "bar_pink": ("pink_hi", "pink", "pink_lo"), "bar_green": ("moss_hi", "moss", "moss_lo")}[kind]
    rect(img, 1, 1, 22, 6, rgba(ramp[1])); rect(img, 1, 1, 22, 2, rgba(ramp[0])); rect(img, 1, 5, 22, 6, rgba(ramp[2]))
    for x in range(3, 22, 4):
        put(img, [(x, 3), (x + 1, 4)], ramp[0])
    return img


def ui_small():
    """12x12-Kleinteile: Haken, Kreuz, Pfeile, Schloss, Plus, Punkt, Stern, Pin."""
    names = ["check", "cross", "arrow_up", "arrow_down", "arrow_right", "lock", "plus", "dot", "star", "new"]
    key = dict(ICON_KEY)
    g = {
        "check": ["........k.", ".......kgk", "......kgk.", "k....kgk..", "kgk.kgk...", ".kgkgk....", "..kgk.....", "...k......"],
        "cross": ["kk....kk", "krk..krk", ".krkkrk.", "..krrk..", "..krrk..", ".krkkrk.", "krk..krk", "kk....kk"],
        "arrow_up": ["...kk...", "..kwwk..", ".kwwwwk.", "kkkwwkkk", "..kwwk..", "..kwwk..", "..kkkk.."],
        "arrow_down": ["..kkkk..", "..kwwk..", "..kwwk..", "kkkwwkkk", ".kwwwwk.", "..kwwk..", "...kk..."],
        "arrow_right": ["...kk..", "...kwk.", "kkkkwwk", "kwwwwwk", "kkkkwwk", "...kwk.", "...kk.."],
        "lock": ["..kkkk..", ".kmkkmk.", ".kk..kk.", "kkkkkkkk", "kyyyyyYk", "kyyykyYk", "kyyykyYk", "kYYYYYYk", "kkkkkkkk"],
        "plus": ["..kkk..", "..kgk..", "kkkgkkk", "kgggggk", "kkkgkkk", "..kgk..", "..kkk.."],
        "dot": [".kkk.", "kppPk", "kpPPk", ".kkk."],
        "star": ["...k....", "..kyk...", "kkkykkk.", "kyyhyyk.", ".kyyyk..", ".kykyk..", "kk...kk."],
        "new": ["kkkkkkkkk", "kpppppppk", "kpwpwpwpk", "kpppppppk", "kkkkkkkkk"],
    }
    frames, anims = [], {}
    for n in names:
        im = from_grid(g[n], key)
        img = blank(12, 12)
        img.alpha_composite(im, ((12 - im.width) // 2, (12 - im.height) // 2))
        anims[n] = {"frames": [len(frames)], "fps": 1}
        frames.append(img)
    return strip(frames), anims


# =========================================================== Pack-Riss + Effekte
def pack_tearline(base, f):
    img = base.copy()
    n = 6
    p = int(3 + (25 * (f + 1)) / n)  # Riss laeuft von links nach rechts
    for x in range(3, p):
        img.putpixel((x, 6), rgba(K))
        if x % 2:
            img.putpixel((x, 7), rgba("gold_hi"))
    for (dx, dy, c) in [(0, -1, "white"), (1, -2, "spark"), (-1, -2, "gold_hi"), (2, 0, "spark"), (0, -3, "gold"),
                        (3, -1, "white"), (-2, 0, "gold")]:
        x, y = p + dx + (f % 2), 6 + dy - (f % 3 == 0)
        if 0 <= x < 32 and 0 <= y < 44:
            img.putpixel((x, y), rgba(c))
    return img


def pack_flap(base):
    img = blank(32, 44)
    top = base.crop((0, 0, 32, 7))
    img.alpha_composite(top, (0, 0))
    for x in range(2, 30):
        if x % 3 == 0:
            img.putpixel((x, 6), CLEAR)
    return img


def add_pack_tear(sheets):
    from sprites_round1 import PACK_RECOLOR
    img, fw, fh, anims = sheets["pack"]
    fr = frames_of(img, fw)
    closed = fr[anims["closed"]["frames"][0]]
    new = [pack_tearline(closed, f) for f in range(6)] + [pack_flap(closed)]
    rel = {"tearline": (list(range(6)), 14), "flap": ([6], 1)}
    for v, mp in PACK_RECOLOR.items():
        base = len(new)
        new += [recolor(f, mp) for f in new[:7]]
        rel[f"tearline_{v}"] = ([base + i for i in range(6)], 14)
        rel[f"flap_{v}"] = ([base + 6], 1)
    append(sheets, "pack", new, rel)


BURST = {"common": ("metal_hi", "metal"), "uncommon": ("unc_hi", "unc"), "rare": ("sky_hi", "sky"),
         "epic": ("violet_hi", "violet"), "legendary": ("gold_hi", "gold")}


def burst(r, f):
    """48x48: Aufleucht-Ring + Strahlen; mehr Strahlen je Seltenheit."""
    hi, mid = BURST[r]
    lvl = list(BURST).index(r)
    img = blank(48, 48)
    rad = [4, 9, 14, 18, 21, 23][f]
    a = [255, 255, 220, 170, 110, 50][f]
    nray = 4 + lvl * 2
    for y in range(48):
        for x in range(48):
            dx, dy = x - 23.5, y - 23.5
            d = math.hypot(dx, dy)
            if rad - 2 <= d <= rad:
                img.putpixel((x, y), rgba(hi if d > rad - 1 else mid)[:3] + (a,))
            elif d < rad - 2:
                ang = math.atan2(dy, dx)
                s = (ang / (2 * math.pi) * nray + f * .15) % 1
                if s < .12 + lvl * .02 and d > 3:
                    img.putpixel((x, y), rgba(mid)[:3] + (a // 2,))
            if d < max(0, 5 - f) :
                img.putpixel((x, y), rgba("white")[:3] + (a,))
    if lvl >= 3:  # Funken
        rng = random.Random(lvl * 10 + f)
        for i in range(6 + lvl * 3):
            ang = rng.random() * 6.28
            rr = rad + rng.randrange(-2, 4)
            x, y = int(23.5 + math.cos(ang) * rr), int(23.5 + math.sin(ang) * rr)
            if 0 <= x < 48 and 0 <= y < 48:
                img.putpixel((x, y), rgba("white" if i % 2 else hi))
    return img


def make_bursts():
    frames, anims = [], {}
    for r in BURST:
        anims[r] = {"frames": list(range(len(frames), len(frames) + 6)), "fps": 16}
        frames += [burst(r, f) for f in range(6)]
    return strip(frames), anims


def make_confetti():
    cols = ["pink", "gold", "teal", "violet_hi", "moss", "sky", "white", "clay"]
    frames, anims = [], {}
    for c in cols:
        idx = []
        for f in range(4):
            img = blank(4, 4)
            shape = [[(0, 1), (1, 1), (2, 1), (3, 1), (0, 2), (1, 2), (2, 2), (3, 2)],
                     [(1, 0), (2, 1), (1, 2), (2, 3), (1, 1), (2, 2)],
                     [(1, 0), (2, 0), (1, 1), (2, 1), (1, 2), (2, 2), (1, 3), (2, 3)],
                     [(2, 0), (1, 1), (2, 2), (1, 3), (1, 2), (2, 1)]][f]
            put(img, shape, c)
            put(img, shape[:1], c + "_hi" if c + "_hi" in M.PALETTE else "white")
            idx.append(len(frames))
            frames.append(img)
        anims[c.replace("_hi", "")] = {"frames": idx, "fps": 10}
    return strip(frames), anims


def card_flip():
    """40x56: Rueckseite dreht sich weg (4 Frames); danach Vorderseite im Code."""
    back = M.card_back()
    frames = []
    for w in (40, 26, 12, 2):
        img = blank(40, 56)
        sq = back.resize((w, 56), Image.NEAREST)
        img.alpha_composite(sq, ((40 - w) // 2, 0))
        frames.append(img)
    # und die Vorderseite (leer, Rahmen) wieder aufklappen: Code nimmt card_frame in umgekehrter Breite
    flash = blank(40, 56)
    rect(flash, 18, 0, 21, 55, rgba("white"))
    frames.append(flash)
    return strip(frames), {"flip": {"frames": [0, 1, 2, 3, 4], "fps": 18}}


# =========================================================== Einbau
def add_round2(sheets):
    workers = {}
    # neue Arbeiter
    for w, (spec, body, anim_fn, rarity, ability) in NEW_WORKERS2.items():
        for shiny in (False, True):
            img, anims = build_worker(spec, "pearl" if shiny else body, anim_fn(), shiny=shiny)
            sheets[f"krumel_{w}" + ("_shiny" if shiny else "")] = (img, spec.fw, spec.fh, anims)
        workers[w] = {"sprite": f"krumel_{w}", "rarity": rarity, "ability": ability}
    M.WORKERS.update({w: (body, "none", r, a) for w, (spec, body, _, r, a) in NEW_WORKERS2.items()})
    # alle alten 16x16-Arbeiter: climb, sit, stretch
    for name in list(sheets):
        if name.startswith("krumel") and name.split("_shiny")[0] not in [f"krumel_{w}" for w in NEW_WORKERS2]:
            if sheets[name][1] == 16 and sheets[name][2] == 16:
                new, rel = old_worker_extras(sheets[name][0])
                append(sheets, name, new, rel)
    rope, rope_top = make_rope()
    sheets["rope"] = (rope, 3, 16, {"rope": {"frames": [0], "fps": 1}})
    sheets["rope_top"] = (rope_top, 8, 8, {"top": {"frames": [0], "fps": 1}})
    sheets["hero"] = (*[make_heroes()[0]], 16, 16, make_heroes()[1])
    # Dorf
    hp = make_house_parts()
    sheets["house_parts"] = (hp[0], 32, 16, hp[1])
    hd = make_house_deco()
    sheets["house_deco"] = (hd[0], 16, 16, hd[1])
    append(sheets, "env", [build_scaffold()], {"build_scaffold": ([0], 1)})
    # Untergrund
    bb = make_biome_bg()
    sheets["biome_bg"] = (bb[0], 64, 64, bb[1])
    cf, ca = make_cave_deco2()
    append(sheets, "cave_deco", cf, {n: (d["frames"], d["fps"]) for n, d in ca.items()})
    # Plinko + AoE
    sheets["ball_dropper"] = (strip([ball_dropper(f, "idle") for f in range(2)] + [ball_dropper(f, "drop") for f in range(4)]),
                              32, 32, {"idle": {"frames": [0, 1], "fps": 2}, "drop": {"frames": [2, 3, 4, 5], "fps": 12}})
    sheets["fx_shockwave"] = (strip([shockwave(f) for f in range(5)]), 48, 48, {"wave": {"frames": [0, 1, 2, 3, 4], "fps": 16}})
    # Relikte + Rarity
    rf, rn = relic_icons()
    append(sheets, "relic", rf, {n: ([i], 1) for i, n in enumerate(rn)})
    rr = make_rarity()
    sheets["rarity_frame"] = (rr[0], 20, 20, rr[1])
    sheets["badge"] = (strip([badge(r) for r in RARITY5]), 14, 8, {r: {"frames": [i], "fps": 1} for i, r in enumerate(RARITY5)})
    append(sheets, "card_frame", [make_card_uncommon()], {"uncommon": ([0], 1)})
    # UI
    ic = make_icons()
    sheets["ui_icons"] = (ic[0], 12, 12, ic[1])
    boxes = ["panel", "panel_inset", "button", "button_hover", "button_press", "button_off", "button_gold",
             "tab", "tab_on", "tooltip", "header"]
    sheets["ui_frame"] = (strip([ui_box(b) for b in boxes]), 24, 24, {b: {"frames": [i], "fps": 1} for i, b in enumerate(boxes)})
    bars = ["bar_bg", "bar_fill", "bar_gold", "bar_pink", "bar_green"]
    sheets["ui_bar"] = (strip([ui_bar(b) for b in bars]), 24, 8, {b: {"frames": [i], "fps": 1} for i, b in enumerate(bars)})
    us = ui_small()
    sheets["ui_small"] = (us[0], 12, 12, us[1])
    # Packs
    add_pack_tear(sheets)
    bu = make_bursts()
    sheets["fx_burst"] = (bu[0], 48, 48, bu[1])
    co = make_confetti()
    sheets["confetti"] = (co[0], 4, 4, co[1])
    cf2 = card_flip()
    sheets["card_flip"] = (cf2[0], 40, 56, cf2[1])
    return workers
