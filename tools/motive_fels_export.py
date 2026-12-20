import sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
import motive_fels as motifs
o = ['/**', ' * Runde 30 „Lieblose Grafiken neu zeichnen“ (nur Optik, Wunsch der Person: jede Grafik mit Liebe, sofort erkennbar,',
     ' * klare Pixel-Art mit dunklem Rand). Von Hand gesetzte Pixel-Bilder der Fels-Motive (ersetzen die alten Strich-Zeichnungen',
     ' * in `paintMotif`). Je Motiv eine oder mehrere Varianten; `v` des Motivs wählt Variante und Spiegelung.',
     ' *', ' * Zeichen: `.` frei · `O` Umriss (dunkelster Stein) · `1`–`4` Stein dunkel→Licht · `a` Akzent des Stils, `A` hell, `q` dunkel',
     ' * · `B b c` Knochen hell/mittel/dunkel · `W w v` Holz · `Y y` warmes Licht · `G g` Moos · `m M` Eisen · `P p` Ocker-Farbe',
     ' * · `n N u` Messing · `s` Kiesel.', ' */',
     '', '/** Bilder je Motiv (Varianten), Zeilen von oben nach unten. */',
     'export const MOTIF_ART: Record<string, string[][]> = {']
for k, vs in motifs.M.items():
    o.append(f'  {k}: [')
    for g in vs:
        o.append('    [')
        for ln in g.lines(): o.append(f"      '{ln}',")
        o.append('    ],')
    o.append('  ],')
o.append('};')
o.append('')
o.append('/** Lichter je Motiv und Variante: [x, y, Radius, Stärke, warm] in Bild-Pixeln (vor dem Zuschneiden: siehe `MOTIF_ART_OFF`). */')
o.append('export const MOTIF_ART_LIGHT: Record<string, ([number, number, number, number, boolean?] | null)[]> = {')
for k, ls in motifs.LIGHTS.items():
    o.append(f'  {k}: [' + ', '.join('null' if l is None else '[' + ', '.join(str(v).lower() for v in l) + ']' for l in ls) + '],')
o.append('};')
o.append('')
o.append('/** Wie weit das Bild beim Zuschneiden nach links/oben gewandert ist (für Lichter): [dx, dy] je Variante. */')
o.append('export const MOTIF_ART_OFF: Record<string, [number, number][]> = {')
for k, vs in motifs.M.items():
    offs = []
    for g in vs:
        a = [''.join(r) for r in g.a]
        top = next(j for j, r in enumerate(a) if set(r) != {'.'})
        L = min(len(r) - len(r.lstrip('.')) for r in a if r.strip('.'))
        offs.append(f'[{L}, {top}]')
    o.append(f'  {k}: [' + ', '.join(offs) + '],')
o.append('};')
open(sys.argv[1] if len(sys.argv) > 1 else __import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'src', 'world', 'motifart.ts'), 'w').write('\n'.join(o) + '\n')
