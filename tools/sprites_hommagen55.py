"""Sechs Kuriositäten als eigene Krümel-Parodie (Runde 55, Wunsch der Person: Witz erkennbar, aber nicht 1:1).

Schreibt nur die Bilder dieser sechs Animationen im Sheet `curio` neu (gleiche Plätze, sprites.json bleibt gleich):
frageblock = angebissener Lebkuchen mit Zuckerguss-„?“, zischblock = trauriger Moosblock mit Keim und Träne,
fangkugel = Radieschen mit Blättern und Keks-Knopf, mampfkreis = Keks mit Biss, Augen und Füßchen,
atemhelm = umgedrehter Kochtopf mit Sieb-Visier und Schneebesen, gefaehrtenwuerfel = Pappkarton mit gemaltem Herz.

Läuft in make_sprites mit; einzeln: python3 tools/sprites_hommagen55.py [vergleich.png]
"""
import json
import os
import sys

from PIL import Image

K = '#120c1c'
CREAM = '#fff2c8'

# je Bild: Farben und 16 Zeilen; '.' = leer, 'k' = Rand
ART = {
    'frageblock': (dict(b='#a8622e', B='#c47c3c', d='#7e4426', D='#5c3026', c=CREAM, C='#dcbf92', r='#d8505a', R='#ff8a80'), [
        '..kkkkkkkkk.....',
        '.kBBBBBBBBBk.kk.',
        'kBcCcCcCcCBk.kbk',
        'kBCbbbbbbbBbk.k.',
        'kBcbbccccbbBbkk.',
        'kBCbcCddcCbbbbbk',
        'kBcbCdbbbcCbbcdk',
        'kBCbbbbbccdbbCdk',
        'kBcbbbbcCdbbbcdk',
        'kBCbbbbcdbbbbCdk',
        'kBcbbbbddbbbbcdk',
        'kBCbbbbRrbbbbCdk',
        'kBcbbbbrrdbbbcdk',
        'kbCcCcCcCcCcCddk',
        '.kdddddddddddDk.',
        '..kkkkkkkkkkkk..',
    ]),
    'zischblock': (dict(g='#4f9a56', G='#6fbf66', h='#9ad97a', d='#356f4a', D='#27503f', w=CREAM, t='#7fc4e8', b='#7a4a34', y='#ffd06a', f='#ff9a5a', p='#d8788a', e=K), [
        '......kk.kkk....',
        '.....khhkGhk....',
        '......khGGk.....',
        '..kkkkkkdkkkkk..',
        '.khhGhhGdGhhGgk.',
        'khGgGggGGgGggGdk',
        'kGggggggggggggdk',
        'kGgeeeggggeeegdk',
        'khgeweggggewegdk',
        'kGgeeeggggeeegDk',
        'kgpptggkkggppgdk',
        'kGggtgkggkggggDk',
        'kgdgtgggggggdgdk',
        'kbdgggdggdgggdbk',
        '.kbbdbbbdbbdbbk.',
        '..kkkkkkkkkkkk..',
    ]),
    'fangkugel': (dict(r='#c2405a', R='#de6272', h='#f79a94', d='#8c2c50', w=CREAM, c='#e6cfa8', C='#bc9c84', D='#8a6a6a', o='#c98a48', O='#ecbf70', b='#6a3a2a', g='#4f9a56', G='#8fd070', q='#2f6a4a'), [
        '..kkk..kk..kkk..',
        '.kGGgkkGgkkGgqk.',
        '..kgGgkGgkGgqk..',
        '...kkgqGgqgkk...',
        '...kkRkggkRrkk..',
        '..khhRRkkRRrrdk.',
        '.khwhRRRRRrrrrdk',
        '.khhRRkkkkRrrrdk',
        '.kRRRkOOOokrrrdk',
        '.kRwRkObOokrwrdk',
        '.kwwwkOoobkwwCdk',
        '.kwwckooookccwCk',
        '..kwwckkkkccCDk.',
        '...kwwcccCCDkk..',
        '....kkkcCkkk....',
        '.......kDk......',
    ]),
    'mampfkreis': (dict(b='#d29a50', B='#ecbf70', h='#ffdf98', d='#a86c3c', D='#7a4630', s='#4e2a26', S='#74443a', w=CREAM, e=K, r='#8c3044', R='#c25a5a'), [
        '....kkkkkkk.....',
        '..kkhhBBBbbkk...',
        '.khhBBsSbwwebk..',
        '.kBBBBssbweebbk.',
        'kBBSsBbbbbeebkk.',
        'kBBssBbbbbbkk...',
        'kBBBBbbbbkkr....',
        'kBbbbbbkkrR.kk..',
        'kBbSsbbkrRRkhbk.',
        'kbbssbbbkkr.kk..',
        'kbbbbbbbbbkk....',
        'kbbbsSbbbbbbkkk.',
        '.kbbssbbSsbbdk..',
        '.kddbbbbssddDk..',
        '..kkddddddDkk...',
        '...kDDkkDDk.....',
    ]),
    # zweites Bild vom Keks: Mund zu
    'mampfkreis2': (dict(b='#d29a50', B='#ecbf70', h='#ffdf98', d='#a86c3c', D='#7a4630', s='#4e2a26', S='#74443a', w=CREAM, e=K, p='#d8806a'), [
        '....kkkkkkk.....',
        '..kkhhBBBbbkk...',
        '.khhBBsSbwwebk..',
        '.kBBBBssbweebbk.',
        'kBBSsBbbbbeebbdk',
        'kBBssBbbbbbbbbdk',
        'kBBBBbbbbppbbbdk',
        'kBbbbbbbbbbbbkkk',
        'kBbSsbbkkkkkkbdk',
        'kbbssbbbbbbbbbdk',
        'kbbbbbbbbbsSbbdk',
        'kbbbsSbbbbssbdDk',
        '.kbbssbbbbbbdDk.',
        '.kddbbbbbbddDDk.',
        '..kkddddddDkk...',
        '....kDDkkDDk....',
    ]),
    'atemhelm': (dict(n='#3a3450', N='#565072', h='#8a84a8', d='#262038', m='#a8a2c0', M='#d8d0e0', x='#6a6484', r='#d8505a', R='#ff8a80', D='#8c3044', o='#a8622e', O='#d29a50', e='#ffd06a'), [
        '....kkkkkk......',
        '.kkkkhNNnkkkk...',
        'knkNhNNNnnnknk..',
        'kNkNhNNNnnnkNk..',
        '.kkNhNNnnnnkkRk.',
        '..kNNNNnnndkRrRk',
        '.kmMMMMmmmxkrkrk',
        '.kkkkkkkkkkkrkrk',
        '..knekknekdkRkrk',
        '..kNkkNnkkdk.rk.',
        '..kmxmxmxmkkkDk.',
        '..kxmxmxmxk.kOk.',
        '..kmxmxmxmk.kOk.',
        '..kkxmxmxkk.kok.',
        '...knnnndk..kok.',
        '....kkkkk....k..',
    ]),
    'gefaehrtenwuerfel': (dict(b='#b8845a', B='#d2a274', h='#ecc894', d='#8e5e48', D='#6a4240', t='#e6cfa0', T='#c4a47c', p='#e0607e', P='#ff9aa8', q='#a83c60'), [
        '..kkk......kkk..',
        '.khBBkkkkkkBBbk.',
        'khBBbdDDDDdbBBbk',
        '.kkbdkkkkkkdbkk.',
        '.kBBBBBttBBBBBk.',
        '.khBbbbtTbbbbdk.',
        '.kBbppbTtbppbdk.',
        '.khpPPpbbpppqdk.',
        '.kBpPpppppppqdk.',
        '.kBpppppppppqdk.',
        '.kBbppppppqqbdk.',
        '.kBbbpppqqqbbdk.',
        '.kBdbbppqbbbdDk.',
        '.kbbbbbqbbdbbDk.',
        '.kddDddddDdddDk.',
        '..kkkkkkkkkkkk..',
    ]),
}

# Stelle für das ruhige Glitzern im zweiten Bild
SPARK = {'frageblock': (3, 4), 'zischblock': (3, 5), 'fangkugel': (3, 6), 'atemhelm': (4, 3), 'gefaehrtenwuerfel': (4, 8)}


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def paint(name):
    pal, rows = ART[name]
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), (name, [len(r) for r in rows])
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c != '.':
                img.putpixel((x, y), rgb(K if c == 'k' else pal[c]))
    return img


def frames(name):
    a = paint(name)
    if name == 'mampfkreis':
        return a, paint('mampfkreis2')
    b = a.copy()
    x, y = SPARK[name]
    for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)):
        if b.getpixel((x + dx, y + dy)) != rgb(K) and b.getpixel((x + dx, y + dy))[3]:
            b.putpixel((x + dx, y + dy), rgb(CREAM))
    return a, b


def add_hommagen55(sheets):
    """Aufruf aus make_sprites.main(), nach sprites_dorf53."""
    if 'curio' not in sheets:
        return
    img, an = sheets['curio'][0], sheets['curio'][3]
    for n in ART:
        if n in an:
            for i, pic in zip(sorted(set(an[n]['frames'])), frames(n)):
                img.paste(pic, (i * 16, 0))


def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
    man = json.load(open(os.path.join(root, 'sprites.json')))['sprites']['curio']
    path = os.path.join(root, man['file'])
    sheet = Image.open(path).convert('RGBA')
    names = [n for n in ART if n != 'mampfkreis2']
    old, new = [], []
    for n in names:
        fr = man['animations'][n]['frames']
        for i, img in zip(sorted(set(fr)), frames(n)):
            old.append(sheet.crop((i * 16, 0, i * 16 + 16, 16)))
            new.append(img)
            sheet.paste(img, (i * 16, 0))
    if len(sys.argv) > 1:
        o = Image.new('RGBA', (len(old) * 20 + 4, 42), (40, 30, 55, 255))
        for i, (a, b) in enumerate(zip(old, new)):
            o.alpha_composite(a, (4 + i * 20, 3)); o.alpha_composite(b, (4 + i * 20, 23))
        o.resize((o.width * 8, o.height * 8), Image.NEAREST).save(sys.argv[1])
    else:
        sheet.save(path)


if __name__ == '__main__':
    main()
