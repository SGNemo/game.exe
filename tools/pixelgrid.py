# Hand-Komposition der Fels-Motive als ASCII (Ausgabe für src/world/motifart.ts) + Vorschau
import sys, json
from PIL import Image
class G:
    def __init__(s, w, h): s.w, s.h = w, h; s.a = [['.'] * w for _ in range(h)]
    def p(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h: s.a[y][x] = c
    def g(s, x, y): return s.a[y][x] if 0 <= x < s.w and 0 <= y < s.h else '.'
    def r(s, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w): s.p(xx, yy, c)
    def l(s, x0, y0, x1, y1, c):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for k in range(n + 1): s.p(round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n), c)
    def d(s, cx, cy, rx, ry, c, f=None):
        for y in range(-ry - 1, ry + 2):
            for x in range(-rx - 1, rx + 2):
                if (x / (rx + .5)) ** 2 + (y / (ry + .5)) ** 2 <= 1:
                    s.p(cx + x, cy + y, f(x, y) if f else c)
    def rows(s, x, y, lines):
        for j, ln in enumerate(lines):
            for i, ch in enumerate(ln):
                if ch != ' ': s.p(x + i, y + j, ch)
    def out(s, diag=False, ch='O', keep='O'):
        add = []
        for y in range(s.h):
            for x in range(s.w):
                if s.a[y][x] != '.': continue
                nb = [(1,0),(-1,0),(0,1),(0,-1)] + ([(1,1),(-1,1),(1,-1),(-1,-1)] if diag else [])
                if any(s.g(x+dx, y+dy) not in '.' + keep for dx, dy in nb): add.append((x, y))
        for x, y in add: s.a[y][x] = ch
    def lines(s):
        a = [''.join(r) for r in s.a]
        while a and set(a[-1]) == {'.'}: a.pop()
        while a and set(a[0]) == {'.'}: a.pop(0)
        L = min(len(r) - len(r.lstrip('.')) for r in a if r.strip('.'))
        R = max(len(r.rstrip('.')) for r in a)
        return [r[L:R] for r in a]
