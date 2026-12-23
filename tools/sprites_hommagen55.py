"""Sechs Kuriositäten als eigene Krümel-Parodie (Runde 55, Wunsch der Person: Witz erkennbar, aber nicht 1:1).

Schreibt nur die Bilder dieser sechs Animationen im Sheet `curio` neu (gleiche Plätze, sprites.json bleibt gleich):
nah am Vorbild mit je einem kleinen Krümel-Witz (Person 23.12.: „muss iconic sein“):
frageblock = goldener ?-Block mit abgebissener Ecke, zischblock = grüner Block, der weint, fangkugel = rot-weiße Kugel mit
Keks-Knopf und Augen im Spalt, mampfkreis = Keks mit Biss, atemhelm = schwarzer Helm mit Bäckermütze und Nudelholz-Griff,
gefaehrtenwuerfel = grauer Herz-Würfel mit einer angebissenen Keks-Ecke.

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
    'frageblock': (dict(y='#e8a838', Y='#ffcb58', h='#ffe9a0', d='#b8742c', D='#7e4a26', w=CREAM, s='#7a3f22', n='#5a2e22', c='#c98a48'), [
        '.kkkkkkkkkkkkkk.',
        'khhhhhhhhhhhhYdk',
        'khnYYYYYYYYYYndk',
        'khYYYwwwwwYYyydk',
        'khYYwwssswwyyydk',
        'khYYwwsyywwsyydk',
        'khYYyssyywwsyydk',
        'khYyyyywwwssyydk',
        'khYyyyywwssyyydk',
        'khYyyyyysskkkydk',
        'khYyyyywwykyckkk',
        'khYyyyywwskkkk..',
        'khnyyyyysskyk.kk',
        'khyyyyyyyydkk.kc',
        'kdddddddddDk..kk',
        '.kkkkkkkkkk.....',
    ]),
    'zischblock': (dict(g='#58b04c', G='#74c95e', h='#a4e47e', d='#3f8a44', D='#2c6640', w=CREAM, t='#8fd4f0', p='#e08a96', e=K), [
        'kkkkkkkkkkkkkkkk',
        'khhGhhhGhhGhhhGk',
        'khGGgGGdGGgGGgdk',
        'kGgGGdGGgGhGgGdk',
        'khGeeegGGgeeeGdk',
        'kGgewedGgdewegDk',
        'khGeeeGggGeeeGdk',
        'kGdGgGeeeegGdgdk',
        'khpptGeeeeGgppDk',
        'kGgtteeeeeegGgdk',
        'khGttGeeeeGdGgdk',
        'kGdtggeggeggdGDk',
        'khGgGdeGgeGgGgdk',
        'kGgdGgGdGgdGgdDk',
        'kddDdddDddDdddDk',
        'kkkkkkkkkkkkkkkk',
    ]),
    'fangkugel': (dict(r='#cc3c44', R='#e85a54', h='#ff9a86', d='#94283e', w=CREAM, c='#e6d8bc', C='#bca89c', D='#8a7680', o='#c98a48', O='#f0c678', b='#6a3a2a', y='#ffe07a'), [
        '.....kkkkkk.....',
        '...kkRRRRrrkk...',
        '..kRRhhRRrrrrk..',
        '.kRRhhRRRrrrrdk.',
        '.kRhhRRRRrrrrdk.',
        'kRRhRRRRRrrrrddk',
        'kRRRRRkkkkrrrddk',
        'kRRRRkOOOokrrddk',
        'kkkkkkObOokkkkkk',
        'kkykykOoobkkkkkk',
        'kwwwwkkookkcccCk',
        '.kwwwcckkccccCk.',
        '.kcwwwcccccCCDk.',
        '..kccccccCCCDk..',
        '...kkCCCCCDkk...',
        '.....kkkkkk.....',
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
    'atemhelm': (dict(n='#2e2a44', N='#464062', h='#8a84ac', d='#1e1a30', m='#8c86a4', M='#d0c8dc', x='#5c5674', r='#f0505a', R='#ffb0a4', o='#a8622e', O='#d29a50', w=CREAM, c='#dcc8a8', e='#6e3a4c'), [
        '...kkkkkk....kk.',
        '..kwwwwwck..kRrk',
        '..kwcwcwck..kRrk',
        '...kwwwck...kRrk',
        '..kkkkkkkk..kRrk',
        '.khhNNNNnnk.kRrk',
        '.khNNNNnnnk.kRrk',
        '.kNkkkNkkkk.kRrk',
        '.kNkehkkehk.kRrk',
        'kNNkkkMkkkdkkRrk',
        'kNNnkMMmknddkkkk',
        'kNNkMkMkmknddkOk',
        'kNnkmkmkxknddkok',
        'kNnnkkkkkknnddkk',
        'kkddddkkddddddk.',
        '..kkkk..kkkkkk..',
    ]),
    'gefaehrtenwuerfel': (dict(g='#8a84a0', G='#aaa4bc', h='#d4cede', d='#625c7c', D='#453f5c', w='#f0e6ec', p='#f0609a', P='#ffb0cc', q='#b03a74', c='#d29a50', C='#a86c3c', s='#5a2e22'), [
        'kkkkkkkkkkkkkkkk',
        'khhhGkGGGgkhhGgk',
        'khGGgkpppqkhGggk',
        'khGgdkGggdkGgcck',
        'kGgdkkkkkkkkcskk',
        'kkkkkwwwwwwkkkck',
        'kGpkwPpwwppwkkkk',
        'kGpkwpPpppqwkpdk',
        'kGpkwpppppqwkpdk',
        'kgpkwwpppqwwkpdk',
        'kkkkkwwpqwwkkkkk',
        'khhGkkkwwkkkhhGk',
        'khGGgkkkkkkhGggk',
        'khGgdkpppqkGggdk',
        'kGgddkgddDkgdddk',
        'kkkkkkkkkkkkkkkk',
    ]),
}

# Stelle für das ruhige Glitzern im zweiten Bild
SPARK = {'frageblock': (2, 4), 'zischblock': (2, 3), 'fangkugel': (4, 4), 'atemhelm': (3, 6), 'gefaehrtenwuerfel': (2, 2)}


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
