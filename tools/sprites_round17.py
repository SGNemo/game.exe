"""Monster und Tiergarten fuer Mid und Late (Thread "Monster und Tiergarten fuer Mid und Late ausbauen").

- monster_<id> (16x14) fuer die sechs Monster der Kern-Schichten: glutkobold, sternwicht, leerling,
  salamander, pochling, irrlicht. Animationen wie die alten Monster: idle (4), move (4), hurt (1), die (4).
- animal: sechs neue Tiere der Kern-Schichten (glutferkel, sternkatze, leerqualle, phoenix, weltenhirsch,
  himmelswal) mit <id>_idle/_walk/_happy; dazu fuer ALLE Tiere <id>_sleep (Augen zu) fuer die Nacht.

Wird von make_sprites.main() am Ende aufgerufen: add_round17(sheets).
"""
from make_sprites import rgba
from sprites_round1 import blank, append, alpha_mul
import sprites_round7 as R7
from sprites_round7 import grid, place, hexc, mixc, sheet

OUT = R7.OUT

# =========================================================== Tiere der Kern-Schichten
DEEP_ANIMALS = {
    "glutferkel": ("#ff9a6a", "#a8402a", "#ffe36a"),
    "sternkatze": ("#3a3a7a", "#1e1a48", "#ffd25a"),
    "leerqualle": ("#c8a8ff", "#6a4ab0", "#f0e8ff"),
    "phoenix": ("#ff6a4a", "#b02a2a", "#ffd27a"),
    "weltenhirsch": ("#e8c0d8", "#9a5a8a", "#7aff9a"),
    "himmelswal": ("#9ad8ff", "#3a6aa8", "#ffffff"),
}
DEEP_SHAPES = {
    "glutferkel": [
        ".........kk..kk..",
        "...kkkkkkbbkkbbk.",
        "..kbbabbbbbbbbbbk",
        ".kbbbbbbabbbbbebk",
        "kkbbabbbbbbbbbnnk",
        "kakbbbbbbbbbbbnnk",
        ".kbbdbbbbbbdbbbk.",
        ".kbbbbwwwwwbbbbk.",
        "..kbbbbbbbbbbbk..",
        "..kdk.kdk.kdk.kdk",
        "..kdk.kdk.kdk.kdk",
    ],
    "sternkatze": [
        "..............k..k.",
        ".............kbk.kbk",
        ".............kbbkbbk",
        ".............kbbbbbk",
        ".............kbbbebk",
        "ka...........kbbbbnk",
        "kak.kkkkkkkkkbbbbbk.",
        ".kakbbbbbbbbbbbbbk..",
        "..kbbybbbbbybbbbbk..",
        "..kbbbbbbybbbbbbk...",
        "..kbbbbbbbbbbybbk...",
        "..kbk.kbk..kbk.kbk..",
        "..kdk.kdk..kdk.kdk..",
    ],
    "leerqualle": [
        "....kkkkk....",
        "..kkbbbbbkk..",
        ".kbbwwbbbbbk.",
        "kbbwbbbbbbbbk",
        "kbbbbebbebbbk",
        "kbbbbbbbbbbbk",
        "kdddddddddddk",
        ".kdkdkdkdkdk.",
        ".kak.kak.kak.",
        "..a..a.a..a..",
        ".a...a.a...a.",
        "..a..a.a..a..",
        "...a.....a...",
    ],
    "phoenix": [
        ".....a.a......",
        "......aa......",
        "....kkkkk.....",
        "...kbbbbbk....",
        "..kbbbbebbk...",
        "..kbbbbbbyyk..",
        "..kbbbbbbbk...",
        ".kddbbbbbbbk..",
        "kaddbbwwwbbk..",
        "kaadbwwwwbbk..",
        ".kkdbbwwbbk...",
        "...kbbbbbk....",
        "....kyk.kyk...",
    ],
    "weltenhirsch": [
        "...............a.a..",
        "..............akaka.",
        "...............kak..",
        "..............kbbk..",
        ".............kbbbbk.",
        ".............kbbebbk",
        ".............kbbbbnk",
        ".kk.........kbbbbk..",
        "kbk.kkkkkkkkbbbwk...",
        ".kbbbbbbbbbbbbbwk...",
        "..kbbwbbbwbbbbbk....",
        "..kbbbbbwbbbbbbk....",
        "..kbbbbbbbbbbbbk....",
        "..kbk.kbk..kbk.kbk..",
        "..kbk.kbk..kbk.kbk..",
        "..kdk.kdk..kdk.kdk..",
    ],
    "himmelswal": [
        "..........kkkkkkk...",
        "kk.....kkkbbbbbbbkk.",
        "kak..kkbbbbbbbbbbbbk",
        ".kakkbbbbbbbbbbebbbk",
        "..kabbbbbbbbbbbbbbbk",
        ".kakbbbbbbbbbbbbbbnk",
        "kak.kwwwwwwwwwwwwwk.",
        "kk...kwwkwwkwwkwwk..",
        "......kkkkkkkkkkk...",
        "........kbk.........",
        "........kk..........",
    ],
}


def add_deep_animals(sheets):
    R7.ANIMALS.update(DEEP_ANIMALS)
    R7.SHAPES.update(DEEP_SHAPES)
    fr, rel = [], {}
    for aid in DEEP_ANIMALS:
        idle, walk, happy = R7.animal_frames(aid)
        b = len(fr)
        fr += idle + walk + happy
        rel[aid + "_idle"] = ([b, b + 1, b, b + 2, b, b + 3], 3)
        rel[aid + "_walk"] = ([b + 4, b + 5, b + 6, b + 7], 8)
        rel[aid + "_happy"] = ([b + 8, b + 9], 4)
    append(sheets, "animal", fr, rel)


def add_sleep(sheets):
    """<id>_sleep fuer jedes Tier: das Blinzel-Bild (Augen zu) aus der idle-Animation."""
    img, fw, fh, anims = sheets["animal"]
    anims = dict(anims)
    for name, a in list(anims.items()):
        if name.endswith("_idle") and len(a["frames"]) >= 4:
            anims[name[:-5] + "_sleep"] = {"frames": [a["frames"][3]], "fps": 1}
    sheets["animal"] = (img, fw, fh, anims)


# =========================================================== Monster der Kern-Schichten
DEEP_MONSTERS = {
    "glutkobold": ("#ff7a3c", "#8a2a1a", "#ffe36a"),
    "sternwicht": ("#ffd25a", "#6a5ab0", "#ffffff"),
    "leerling": ("#5a3a9a", "#1a0e3a", "#e0c8ff"),
    "salamander": ("#ff5f6d", "#8a1a2a", "#ffd27a"),
    "pochling": ("#ff9ad8", "#9a3a6a", "#ffe0f0"),
    "irrlicht": ("#8ae8ff", "#3a6a9a", "#ffffff"),
}
MON_SHAPES = {
    "glutkobold": [
        "......a.........",
        ".....aaa..a.....",
        "....kaaak.......",
        "...kbbbbbk......",
        "..kbbbbbbbk.....",
        "..kbwpbwpbk.....",
        "..kbbbbbbbk.....",
        "..kbbddddbk.....",
        "...kbbbbbk......",
        "..kbbbbbbbk.....",
        ".kbkbbbbbkbk....",
        "..kkbbbbbkk.....",
        "...kdk.kdk......",
        "...kk...kk......",
    ],
    "sternwicht": [
        ".......k........",
        "......kak.......",
        ".....kaaak......",
        "kkkkkkbbbkkkkkk.",
        ".kaabbbbbbbbaak.",
        "..kabwpbwpbbak..",
        "...kbbbbbbbbk...",
        "...kbbbddbbbk...",
        "..kbbbkkkbbbk...",
        "..kbbk...kbbk...",
        ".kbk.......kbk..",
        ".kk.........kk..",
    ],
    "leerling": [
        "....kkkkkkk.....",
        "...kbbbbbbbk....",
        "..kbbbbbbbbbk...",
        ".kbbaabbbaabbk..",
        ".kbbaabbbaabbk..",
        ".kbbbbbbbbbbbk..",
        ".kbbbbbbbbbbbk..",
        ".kbbbbdddbbbbk..",
        ".kbbbbbbbbbbbk..",
        ".kbdbbbdbbbdbk..",
        ".kbkdbkbkbdkbk..",
        ".kk.kk.k.kk.kk..",
    ],
    "salamander": [
        "..........kkkk..",
        ".........kbbbbk.",
        ".........kbbpbbk",
        "kk.kkkkkkbbbbbbk",
        "kakbbabbbabbbbk.",
        ".kbbbbbbbbbbbk..",
        "..kdbbbdbbbdk...",
        "..kdk.kdk.kdk...",
        "..kk..kk..kk....",
    ],
    "pochling": [
        "..kkk....kkk....",
        ".kbbbk..kbbbk...",
        "kbbabbkkbbbbbk..",
        "kbaabbbbbbbbbk..",
        "kbbbbbbbbbbbbk..",
        "kbbwpbbbbwpbbk..",
        ".kbbbbbddbbbk...",
        "..kbbbbbbbbk....",
        "...kbbbbbbk.....",
        "....kbbbbk......",
        "...kdkkkkdk.....",
        "...kk....kk.....",
    ],
    "irrlicht": [
        ".......a........",
        "......aaa.......",
        ".....kaaak......",
        "....kbbbbbk.....",
        "...kbwwwwwbk....",
        "..kbwwpwpwwbk...",
        "..kbwwwwwwwbk...",
        "..kbbwwwwwbbk...",
        "...kbbbbbbbk....",
        "....kbdbdbk.....",
        ".....kbkbk......",
        "......k.k.......",
    ],
}
FLY = {"sternwicht", "irrlicht"}


def _shift_legs(im, d):
    """Unterste zwei Zeilen: vordere Hälfte vor, hintere zurück (Laufen)."""
    W, H = im.size
    out = blank(W, H)
    top = im.crop((0, 0, W, H - 2))
    out.paste(top, (0, 0), top)
    leg = im.crop((0, H - 2, W, H))
    half = W // 2
    back, front = leg.crop((0, 0, half, 2)), leg.crop((half, 0, W, 2))
    out.paste(back, (-d, H - 2), back)
    out.paste(front, (half + d, H - 2), front)
    return out


def monster_frames(mid):
    b, d, a = (hexc(c) for c in DEEP_MONSTERS[mid])
    key = {"k": OUT, "b": b, "d": d, "a": a, "w": mixc(b, (255, 255, 255, 255), 0.6), "p": hexc("#1a1226"),
           "e": (255, 255, 255, 255)}
    base = grid(MON_SHAPES[mid], key)
    fly = mid in FLY
    W, H = 16, 14

    def fr(dy=0, legs=0, flicker=0):
        im = base
        if legs and not fly:
            im = _shift_legs(im, legs)
        f = place(im, W, H, 0, dy)
        if flicker:  # Flamme/Leuchten oben flackert: Akzent-Pixel tauschen mit hell
            px = f.load()
            for y in range(H):
                for x in range(W):
                    if px[x, y] == key["a"] and (x + y + flicker) % 3 == 0:
                        px[x, y] = (255, 255, 255, 255)
        return f

    idle = [fr(0, 0, 1), fr(-1 if fly else 0, 0, 2), fr(-1 if fly else 0, 0, 3), fr(0, 0, 4)]
    move = [fr(0, 1, 1), fr(-1, 0, 2), fr(0, -1, 3), fr(-1, 0, 4)]
    hurt = fr()
    px = hurt.load()
    for y in range(H):
        for x in range(W):
            if px[x, y][3] and px[x, y] != OUT and (x + y) % 2 == 0:
                px[x, y] = (255, 255, 255, 255)
    die = []
    for i in range(4):
        f = alpha_mul(fr(i), 1 - i * 0.22)
        for j in range(i + 1):
            x, y = (3 + j * 4) % 16, max(0, 5 - i - j % 2)
            f.putpixel((x, y), (255, 255, 255, 255))
        die.append(f)
    return idle + move + [hurt] + die


def add_deep_monsters(sheets):
    for mid in DEEP_MONSTERS:
        frames = monster_frames(mid)
        sheets["monster_" + mid] = sheet(frames, 16, 14, {
            "idle": ([0, 1, 2, 3], 5), "move": ([4, 5, 6, 7], 8), "hurt": ([8], 1), "die": ([9, 10, 11, 12], 8)})


def add_round17(sheets):
    add_deep_animals(sheets)
    add_sleep(sheets)
    add_deep_monsters(sheets)
