"""Krümel-Portale (Runde 13 "Tiefe & Wege", Thread "Teleporter für große Felder bauen").

Sheet `portal` (32x32):
- ring (8 Bilder): schwebender Steinring mit vier Leucht-Runen, innen ein langsam drehender Lila-Wirbel.
  Die Helligkeit bleibt in allen Bildern gleich (kein Blinken), nur der Wirbel dreht sich.
- gate (8 Bilder): Steinbogen für den Schacht (Dorf-Seite), gleicher Wirbel.
- off (1 Bild): Ring ohne Wirbel (Portal baut sich gerade auf).

Wird von make_sprites.main() aufgerufen: add_portal(sheets).
"""
import math
from sprites_round1 import blank
from sprites_round7 import hexc, sheet

FW, FH, N = 32, 32, 8

OUTLINE = hexc("#1e1828")
STONE_D = hexc("#3e3450")
STONE = hexc("#5c5070")
STONE_L = hexc("#7e7294")
STONE_HI = hexc("#a296b4")
MOSS = hexc("#4e7a5a")
RUNE = hexc("#8af2e2")
RUNE_D = hexc("#3aa8a0")
SWIRL = [hexc("#2a1e52"), hexc("#46308a"), hexc("#6a4ab8"), hexc("#9a7ae8"), hexc("#c8b4ff"), hexc("#efe6ff")]


def swirl_px(dx, dy, rad, ph):
    """Farbe des Wirbels an (dx, dy) relativ zur Mitte, innerer Radius rad, Drehung ph (0..1)."""
    r = math.hypot(dx, dy) / rad
    a = math.atan2(dy, dx)
    # zwei Spiralarme, die sich nach innen eindrehen; die Mitte ist hell
    v = math.sin(2 * a + r * 5.5 - ph * 2 * math.pi)
    lvl = 2.2 + 1.6 * v * (1 - r * 0.4) + (1 - r) * 2.4
    lvl -= r * r * 1.6  # zum Rand hin dunkler (Tiefe)
    i = max(0, min(len(SWIRL) - 1, int(round(lvl))))
    return SWIRL[i]


def ring_frame(ph, with_swirl=True):
    img = blank(FW, FH)
    cx, cy = 15.5, 15.5
    ro, ri = 12.6, 8.4
    for y in range(FH):
        for x in range(FW):
            dx, dy = x - cx, y - cy
            d = math.hypot(dx, dy)
            if d < ri - 0.2:
                if with_swirl:
                    img.putpixel((x, y), swirl_px(dx, dy, ri, ph))
            elif d <= ro:
                # Steinband: Licht oben links, Schatten unten rechts, Fugen alle 45 Grad
                a = math.degrees(math.atan2(dy, dx)) % 360
                lit = -(dx + dy) / (d or 1)
                c = STONE_L if lit > 0.45 else STONE if lit > -0.35 else STONE_D
                if d > ro - 1.0 or d < ri + 0.8:
                    c = OUTLINE
                elif abs((a + 22.5) % 45 - 22.5) < 3.2:
                    c = STONE_D  # Fuge zwischen den Steinen
                elif lit > 0.8 and d > ro - 2.2:
                    c = STONE_HI
                img.putpixel((x, y), c)
    # vier Runen oben/unten/links/rechts (fest, ruhiges Leuchten)
    for (rx, ry) in ((15, 4), (15, 26), (4, 15), (26, 15)):
        for (px, py, c) in ((0, 0, RUNE), (1, 0, RUNE_D), (0, 1, RUNE_D), (1, 1, RUNE), (0, -1, RUNE_D), (1, 2, RUNE_D)):
            X, Y = rx + px, ry + py
            if 0 <= X < FW and 0 <= Y < FH and img.getpixel((X, Y))[3]:
                img.putpixel((X, Y), c)
    # ein wenig Moos unten auf dem Ring
    for (mx, my) in ((11, 27), (12, 27), (13, 28), (19, 27), (20, 27)):
        if img.getpixel((mx, my))[3]:
            img.putpixel((mx, my), MOSS)
    return img


def gate_frame(ph):
    """Steinbogen: zwei Pfeiler, runder Bogen oben, Wirbel innen, Schwelle unten."""
    img = blank(FW, FH)
    cx, top = 15.5, 13.0
    ri, ro = 9.0, 13.0
    for y in range(FH):
        for x in range(FW):
            dx = x - cx
            if y <= top:
                d = math.hypot(dx, y - top)
                inside = d < ri
                band = ri <= d <= ro
            else:
                inside = abs(dx) < ri
                band = ri <= abs(dx) <= ro
            if y >= FH - 3:
                # Schwelle
                if abs(dx) <= ro + 1:
                    img.putpixel((x, y), OUTLINE if y == FH - 1 or abs(dx) > ro else (STONE_L if y == FH - 3 else STONE))
                continue
            if inside:
                img.putpixel((x, y), swirl_px(dx * 1.0, (y - 17) * 0.8, ri + 1, ph))
            elif band:
                edge = (abs(dx) > ro - 1 if y > top else math.hypot(dx, y - top) > ro - 1) or \
                       (abs(dx) < ri + 1 if y > top else math.hypot(dx, y - top) < ri + 1)
                c = OUTLINE if edge else (STONE_L if dx < 0 else STONE)
                if not edge and y > top and (y % 5 == 0):
                    c = STONE_D  # Steinfugen in den Pfeilern
                img.putpixel((x, y), c)
    # Schlussstein mit Rune oben und je eine Rune an den Pfeilern
    for (rx, ry) in ((15, 1), (4, 18), (26, 18)):
        for (px, py, c) in ((0, 0, RUNE), (1, 0, RUNE_D), (0, 1, RUNE_D), (1, 1, RUNE)):
            X, Y = rx + px, ry + py
            if img.getpixel((X, Y))[3]:
                img.putpixel((X, Y), c)
    return img


def add_portal(sheets):
    frames = [ring_frame(i / N) for i in range(N)] + [gate_frame(i / N) for i in range(N)] + [ring_frame(0, False)]
    sheets["portal"] = sheet(frames, FW, FH, {
        "ring": (range(0, N), 6),
        "gate": (range(N, 2 * N), 6),
        "off": ([2 * N], 0),
    })
