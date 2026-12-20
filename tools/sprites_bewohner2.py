"""Runde 31 „Lieblose Grafiken, zweite Liste“ (nur Optik, Wunsch der Person: klare Pixel-Art mit dunklem Rand,
süß und cozy, sofort zu erkennen).

Dorf-Bewohner (Sheets `villager` und `villager_job`, 12×12) neu: runder Kopf mit Haaren, zwei Augen, Bäckchen, Hemd mit
Licht und Schatten, Arme, Hose und Schuhe, dunkler Umriss. Alle Posen werden aus einer Figur mit Pose-Werten gebaut
(Arme, Beine, Augen, Mund, Ding in der Hand). Gleiche Namen, gleiche Bildzahl, Füße unten wie vorher.
Läuft in make_sprites.main() nach sprites_dorfdeko2 (also nach sprites_idle2, das die Ruhe-Posen angelegt hat).
"""
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from pixelgrid import G  # noqa: E402

BASE = {
    'O': '#1a1222', 's': '#f2cca4', 'S': '#d49a78', 'k': '#e88aa0', 'e': '#2a1a26',
    'v': '#3e3450', 'V': '#2a2238', 'z': '#5a4030', 'Z': '#3a281e',
    'W': '#a06a44', 'w': '#74482f', 'M': '#c0c4d0', 'm': '#7a7e90', 'Y': '#ffe49a', 'y': '#e8b040',
    'B': '#efe4c8', 'b': '#b0a080', 'n': '#c89a5a', 'N': '#8a6234', 'L': '#f0d070', 'P': '#7a4a9a',
}
STYLES = {
    '': {'H': '#7a4a2e', 'h': '#56321e', 'C': '#78b0f0', 'c': '#4a7ad0', 'd': '#2e4e98'},
    'b': {'H': '#e8b860', 'h': '#b8843a', 'C': '#e090b8', 'c': '#b85a8a', 'd': '#823a62'},
    'c': {'H': '#3a2c3c', 'h': '#221824', 'C': '#78d098', 'c': '#3a9a62', 'd': '#22663e'},
}


def fig(st, legs=0, bob=0, eyes='open', mouth=None, arm='down', back='down', sit=False, hat=None):
    """Bewohner nach rechts schauend. legs: 0 stehen, 1/3 Schritt, 2 Mitte. arm/back: Pose des vorderen/hinteren Arms."""
    g = G(12, 12)
    dy = bob + (2 if sit else 0)
    # hinterer Arm (dunkler)
    if back == 'down':
        g.r(3, 6 + dy, 1, 3, 'd'); g.p(3, 9 + dy, 'S')
    elif back == 'up':
        g.r(3, 3 + dy, 1, 3, 'd'); g.p(3, 2 + dy, 'S')
    elif back == 'out':
        g.p(3, 6 + dy, 'd'); g.p(2, 7 + dy, 'd'); g.p(1, 7 + dy, 'S')
    # Beine/Füße
    if sit:
        g.r(5, 9 + bob + 1, 4, 1, 'v'); g.r(8, 10 + bob + 1, 1, 1, 'V') if False else None
        g.r(9, 10, 1, 1, 'z'); g.r(5, 10, 4, 1, 'v'); g.p(9, 10, 'z'); g.p(10, 10, 'z')
    else:
        lx = {0: (4, 6), 1: (3, 7), 2: (4, 6), 3: (5, 5)}[legs]
        up = {0: (0, 0), 1: (0, 0), 2: (0, 1), 3: (1, 0)}[legs]
        g.r(lx[0], 10 + bob, 2, 1 - up[0], 'v'); g.r(lx[1], 10 + bob, 2, 1 - up[1], 'V')
        if legs == 3:
            g.r(4, 10 + bob, 2, 1, 'v'); g.r(6, 10 + bob, 2, 1, 'V')
        g.r(lx[0], 11 + bob - up[0], 2, 1, 'z'); g.r(lx[1], 11 + bob - up[1], 2, 1, 'Z')
        if legs == 3:
            g.r(4, 11 + bob, 2, 1, 'z'); g.r(6, 11 + bob, 2, 1, 'Z')
    # Körper
    g.r(4, 6 + dy, 4, 4, 'c'); g.r(4, 6 + dy, 1, 4, 'C'); g.r(7, 7 + dy, 1, 3, 'd'); g.r(5, 6 + dy, 2, 1, 'C')
    g.r(4, 9 + dy, 4, 1, 'd'); g.p(5, 9 + dy, 'n')  # Gürtel mit Schnalle
    # Kopf
    hy = 1 + dy
    g.r(4, hy, 4, 1, 'H'); g.r(3, hy + 1, 6, 4, 's'); g.r(4, hy + 5, 4, 1, 's')
    g.r(3, hy + 1, 6, 1, 'H'); g.r(3, hy + 2, 2, 1, 'H'); g.r(3, hy + 3, 1, 2, 'h'); g.p(5, hy, 'H'); g.p(8, hy + 2, 'h')
    g.p(4, hy + 2, 'h'); g.p(3, hy + 5, '.')
    g.p(4, hy + 4, 'S'); g.p(5, hy + 5, 'S')
    if hat == 'watch':
        g.r(3, hy - 1, 6, 2, 'P'); g.r(2, hy + 1, 8, 1, 'P'); g.p(7, hy - 1, 'L')
    elif hat == 'band':
        g.r(3, hy + 1, 6, 1, 'k')
    # Augen
    ex = {'open': (5, 7), 'left': (4, 6), 'right': (6, 8), 'closed': None, 'happy': None}[eyes] if eyes in ('open', 'left', 'right', 'closed', 'happy') else (5, 7)
    if ex:
        g.p(ex[0], hy + 3, 'e'); g.p(ex[1], hy + 3, 'e')
    else:
        g.p(5, hy + 3, 'S'); g.p(7, hy + 3, 'S')
        if eyes == 'happy':
            g.p(5, hy + 2, 'e'); g.p(7, hy + 2, 'e')
    g.p(8, hy + 4, 'k')
    if mouth == 'open':
        g.p(7, hy + 5, 'e')
    elif mouth == 'big':
        g.p(7, hy + 4, 'e'); g.p(7, hy + 5, 'e'); g.p(6, hy + 5, 'k')
    elif mouth == 'o':
        g.p(7, hy + 5, 'k')
    # vorderer Arm
    if arm == 'down':
        g.r(8, 6 + dy, 1, 3, 'c'); g.p(8, 9 + dy, 's')
    elif arm == 'forward':
        g.r(8, 7 + dy, 2, 1, 'c'); g.p(10, 7 + dy, 's')
    elif arm == 'up':
        g.r(8, 3 + dy, 1, 3, 'c'); g.p(8, 2 + dy, 's')
    elif arm == 'wave1':
        g.p(8, 6 + dy, 'c'); g.p(9, 5 + dy, 'c'); g.p(9, 4 + dy, 'c'); g.p(9, 3 + dy, 's')
    elif arm == 'wave2':
        g.p(8, 6 + dy, 'c'); g.p(9, 5 + dy, 'c'); g.p(10, 4 + dy, 'c'); g.p(10, 3 + dy, 's')
    elif arm == 'mouth':
        g.p(8, 7 + dy, 'c'); g.p(8, 6 + dy, 'c'); g.p(8, 5 + dy, 's')
    elif arm == 'raise':  # Werkzeug über dem Kopf
        g.p(8, 6 + dy, 'c'); g.p(8, 5 + dy, 'c'); g.p(9, 4 + dy, 's')
    elif arm == 'low':  # Werkzeug unten vorne
        g.p(8, 7 + dy, 'c'); g.p(9, 8 + dy, 'c'); g.p(10, 8 + dy, 's')
    return g


def out(g):
    g.out()
    return g


def to_img(g, st):
    pal = dict(BASE)
    pal.update(STYLES[st])
    im = Image.new('RGBA', (12, 12), (0, 0, 0, 0))
    px = im.load()
    for y in range(12):
        for x in range(12):
            ch = g.a[y][x]
            if ch != '.':
                h = pal[ch]
                px[x, y] = tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    return im


# ---- Dinge in der Hand (nach dem Umriss, damit sie dünn bleiben, mit eigenem kleinen Rand)
def axe(g, up, dy=0):
    if up:
        g.l(9, 4 + dy, 10, 1 + dy, 'W'); g.r(10, 0 + dy, 2, 2, 'M'); g.p(11, 1 + dy, 'm')
    else:
        g.l(10, 8 + dy, 11, 5 + dy, 'W'); g.r(10, 9 + dy, 2, 2, 'M') if False else None
        g.p(11, 9, 'M'); g.p(10, 9, 'm')
    g.r(9, 11, 3, 1, 'w'); g.p(9, 10, 'W'); g.p(10, 10, 'W')


def hammer(g, up, spark):
    g.r(9, 10, 3, 2, 'm'); g.r(9, 10, 3, 1, 'M')  # Amboss
    if up:
        g.l(9, 4, 10, 2, 'W'); g.r(9, 1, 3, 1, 'M')
    else:
        g.l(10, 8, 10, 6, 'W'); g.r(9, 9, 3, 1, 'M')
    if spark:
        g.p(8, 8, 'Y'); g.p(11, 8, 'y')


def broom(g, ph):
    x = 10 + (1 if ph in (1, 2) else 0)
    g.l(8, 6, x - 1, 10, 'W'); g.r(x - 2, 10, 3, 2, 'y'); g.p(x - 1, 11, 'n')
    if ph in (2, 3):
        g.p(x + 1, 9, 'b')
    if ph == 3:
        g.p(x + 1, 7, 'b')


def note(g, ph):
    x, y = 9 + (ph % 2), 1 - (ph // 2)
    if ph:
        g.p(x, y + 1, 'L'); g.p(x, y, 'L'); g.p(x + 1, y, 'L'); g.p(x - 1, y + 2, 'L')


def lamp(g, ph, dy=0):
    g.p(10, 6 + dy, 'm'); g.r(10, 7 + dy, 2, 2, 'Y' if ph % 2 else 'y'); g.p(10, 9 + dy, 'm')


def box(g, dy=0):
    g.r(3, -1 + dy + 1, 6, 1, 'W') if False else None
    g.r(2, 0 + dy, 8, 1, 'W'); g.r(2, 1 + dy, 8, 1, 'w'); g.p(5, 0 + dy, 'n')


def counter(g, ph):
    g.r(0, 9, 12, 3, 'w'); g.r(0, 9, 12, 1, 'W'); g.r(0, 11, 12, 1, 'N')
    g.p(2, 8, 'k'); g.p(3, 8, 'y'); g.p(10, 8, 'L' if ph else 'y'); g.p(1, 8, 'C')


def villager_frames(anim, st):
    F = []
    def add(g, extra=None, *a):
        g = out(g)
        if extra:
            extra(g, *a)
        F.append(to_img(g, st))
    if anim == 'idle':
        for k in range(5):
            add(fig(st, bob=0, eyes='closed' if k == 4 else 'open'))
    elif anim == 'walk':
        for k, (lg, bb) in enumerate(((1, -1), (2, 0), (3, -1), (2, 0))):
            add(fig(st, legs=lg, bob=bb, arm='down' if k % 2 else 'forward'))
    elif anim == 'stretch':
        P = [('down', 'down', 'open', None), ('wave1', 'out', 'open', None), ('up', 'up', 'closed', 'open'),
             ('up', 'up', 'closed', 'big'), ('wave1', 'out', 'open', None), ('down', 'down', 'open', None)]
        for (a, b, e, m) in P:
            add(fig(st, arm=a, back=b, eyes=e, mouth=m, bob=-1 if a == 'up' else 0))
    elif anim == 'look':
        for e in ('open', 'open', 'left', 'left', 'open', 'right', 'right', 'open'):
            add(fig(st, eyes=e))
    elif anim == 'yawn':
        for (e, m, a) in (('open', None, 'down'), ('open', 'open', 'down'), ('closed', 'big', 'mouth'), ('closed', 'big', 'mouth'),
                          ('closed', 'open', 'down'), ('open', None, 'down')):
            add(fig(st, eyes=e, mouth=m, arm=a))
    elif anim == 'wave':
        for k in range(4):
            add(fig(st, arm='wave1' if k % 2 == 0 else 'wave2', eyes='happy', mouth='open'))
    elif anim == 'hum':
        for k in range(4):
            add(fig(st, mouth='o' if k else None, eyes='happy' if k else 'open', bob=-1 if k == 2 else 0), note, k)
    elif anim == 'sweep':
        for k in range(6):
            add(fig(st, arm='low', back='down', legs=0), broom, k % 4)
    elif anim == 'chop':
        for k in range(4):
            up = k < 2
            add(fig(st, arm='raise' if up else 'low'), axe, up)
            if not up and k == 3:
                F[-1].putpixel((8, 9), (230, 200, 150, 255))
    elif anim == 'hammer':
        for k in range(4):
            up = k in (0, 1)
            add(fig(st, arm='raise' if up else 'low'), hammer, up, k == 2)
    elif anim == 'carry':
        for k, (lg, bb) in enumerate(((1, 0), (2, 1), (3, 0), (2, 1))):
            add(fig(st, legs=lg, bob=bb + 1, arm='up', back='up'), box, bb)
    elif anim == 'dance':
        P = [('up', 'down', 0), ('down', 'up', -1), ('wave1', 'out', 0), ('down', 'up', -1)]
        for (a, b, bb) in P:
            add(fig(st, arm=a, back=b, bob=bb, eyes='happy', mouth='open', legs=1 if bb else 0))
    elif anim == 'lantern':
        for k, (lg, bb) in enumerate(((1, -1), (2, 0), (3, -1), (2, 0))):
            add(fig(st, legs=lg, bob=bb, arm='forward', hat='watch'), lamp, k, bb)
    elif anim == 'sit':
        for k in range(2):
            add(fig(st, sit=True, eyes='closed' if k else 'happy'))
    elif anim == 'sell':
        for k in range(2):
            add(fig(st, arm='wave1' if k else 'forward', eyes='happy', mouth='open'), counter, k)
    return F


def add_bewohner2(sheets):
    for sheet in ('villager', 'villager_job'):
        if sheet not in sheets:
            continue
        img, fw, fh, anims = sheets[sheet]
        img = img.copy()
        cols = img.width // fw
        for name, a in anims.items():
            base, _, sfx = name.partition('_')
            st = sfx if sfx in ('b', 'c') else ''
            if sfx and sfx not in ('b', 'c'):
                base = name
            fr = villager_frames(base, st)
            if not fr:
                continue
            for k, f in enumerate(a['frames']):
                im = fr[k % len(fr)]
                x, y = (f % cols) * fw, (f // cols) * fh
                img.paste((0, 0, 0, 0), (x, y, x + fw, y + fh))
                img.paste(im, (x, y), im)
        sheets[sheet] = (img, fw, fh, anims)
