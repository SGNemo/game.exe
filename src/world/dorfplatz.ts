/**
 * Runde 36 (Wunsch: kleine Szenen-Plätze zwischen den Häusern, nach dem Prinzip der Fels-Szenen aus PR 374):
 * von Hand gesetzte Pixel-Bilder mit dunklem Umriss, je Biom eine kleine Auswahl. Sie stehen nur auf Deko-Plätzen
 * mit voller Breite zwischen zwei Wohnhäusern (gleiche Breite wie der Platz, nichts verschiebt sich), selten.
 * Rein (ohne DOM), Test `tests/dorfplatz36.test.ts`.
 */

/** Breite eines Deko-Platzes im Dorf (WIDTH.bench usw.): kein Bild darf breiter sein. */
export const PLATZ_W = 26;
/** Umriss-Farbe wie die Fels-Dinge. */
export const PLATZ_OUTLINE = '#1a1226';

export type PlatzId = 'brunnen' | 'markt' | 'holz' | 'kuerbis' | 'schneemann' | 'boot' | 'kristall';

/** Welche Szenen in welchem Biom passen (erste = häufigste). */
export const PLATZ_BY_BIOME: Record<string, PlatzId[]> = {
  tal: ['brunnen', 'markt', 'holz'],
  herbst: ['kuerbis', 'holz', 'markt'],
  winter: ['schneemann', 'holz', 'brunnen'],
  wueste: ['markt', 'brunnen'],
  kueste: ['boot', 'markt'],
  kristall: ['kristall', 'brunnen', 'markt'],
};

/**
 * Zeichen: '.' leer; s/S/d Stein hell/mittel/dunkel; w/W/v Holz; r/R Dach; b/B Wasser; g/G/l Grün; y/Y Licht;
 * A/a Markise gestreift (Farbe je Biom, Streifen je 3 Spalten); u/U Ware (je Biom); j/J Krug; h/H Heu/Holz-Schnitt;
 * p/P Kürbis; n/N Schnee; k/K/q Kristall; m/M Metall; x Karotte; t Auge/Knopf; c/C Schal; z Dachkante (Schnee im Winter); Z nur im Winter (Schnee).
 * Der dunkle Umriss wird automatisch um alles gelegt (`withOutline`).
 */
export const PLATZ_ART: Record<PlatzId, string[]> = {
  brunnen: [
    '.......zzzzzzzz.......',
    '.....RRrrrrrrrrRR.....',
    '...RRrrrrrrrrrrrrRR...',
    '..RRRRRRRRRRRRRRRRRR..',
    '....vW..........Wv....',
    '....vW....m.....Wv....',
    '....vW....m.....Wv....',
    '....vW...MmM....Wv....',
    '....vW...WwW....Wv....',
    '....vW...vWv....Wv....',
    '...ssssssssssssssss...',
    '..sBbbbbbbBbbbbbbbbS..',
    '..sSSsSSsSSsSSsSSsSd..',
    '..ssSSdSSdSSdSSdSSSd..',
    '..sSSdSSdSSdSSdSSSdd..',
    '..sSsSSsSSsSSsSSsSSd..',
    '..dddddddddddddddddd..',
  ],
  markt: [
    '....AAAAAAAAAAAAAA....',
    '..AAAAAAAAAAAAAAAAAA..',
    '.AAAAAAAAAAAAAAAAAAAA.',
    'aaaaaaaaaaaaaaaaaaaaaa',
    'a.a.a.a.a.a.a.a.a.a.a.',
    '.W..................W.',
    '.W..................W.',
    '.W.uUu...jJ...uUu...W.',
    '.WuuuuU.jjjJ.uuuuU..W.',
    'wwwwwwwwwwwwwwwwwwwwww',
    'WWWWWWWWWWWWWWWWWWWWWW',
    'WvWWWWvWWWWWvWWWWWvWWW',
    'WWWWWWWWWWWWWWWWWWWWWW',
    'vvvvvvvvvvvvvvvvvvvvvv',
  ],
  holz: [
    '..ZZZZZZZZZZZZ..........',
    '..vWWvvWWvvWWv..........',
    '..WhHWWhHWWhHW..........',
    '..WHhWWHhWWHhW..........',
    '..vWWvvWWvvWWv..........',
    'vWWvvWWvvWWvvWWv...MM...',
    'WhHWWhHWWhHWWhHW...MMw..',
    'WHhWWHhWWHhWWHhW.....w..',
    'vWWvvWWvvWWvvWWv..hhhhw.',
    'vWWvvWWvvWWvvWWv..WWWWv.',
    'WhHWWhHWWhHWWhHW..WvWWv.',
    'WHhWWHhWWHhWWHhW..WWvWv.',
    'vWWvvWWvvWWvvWWv..WWWWv.',
  ],
  kuerbis: [
    '..........G.............',
    '.hhhhhhhh.G.............',
    'hHhhHhhHhhG.............',
    'hhhhhhhhhPpP......G.....',
    'hHhhHhhHPpppP.....G.....',
    'hhhhhhhhPyppP...ppppP...',
    'hHhhHhhHPpypP..ppyppyP..',
    'hhhhhhhhPpppP.pppppppPP.',
    'HHHHHHHHPpPpP.ppypyypPP.',
    '.........PPP..PppppppP..',
    '...............PPPPPP...',
  ],
  schneemann: [
    '.....MMMMM..............',
    '.....MMMMM..............',
    '....MMMMMMM.............',
    '.....nnnnn..............',
    '....nntnntn.............',
    '....nnnxxxn.............',
    '.....nnnnN..............',
    '...ccCcCcCcc............',
    '..nnnnncnnnnN...........',
    '..nnnntnnnnnN..w........',
    '.nnnnnnnnnnnNN.wnnnnnnn.',
    '.nnnnntnnnnnNN.wcCcCcCcw',
    '.nnnnnnnnnnNNN..wWWWWWw.',
    '..nnnnnnnnNNN...v.....v.',
    '...NNNNNNNNN...vvvvvvvvv',
  ],
  boot: [
    '......vvvvvvvvvv........',
    '....vvWWWWWWWWWWvv......',
    '..vWWWWvWWWWvWWWWWWv....',
    '.vWWWWWvWWWWvWWWWWWWv...',
    'vwwwwwwwwwwwwwwwwwwwwv..',
    '...W.W.......W.W........',
    '...W.W.......W.W.....wW.',
    '..W...W.....W...W...wmmW',
    '..W...W.fff.W...W...wWWv',
    '.W.....WwwwW.....W..wmmv',
    '.W.....WWWWW.....W...wv.',
  ],
  kristall: [
    '...........K..........',
    '..........KkK.........',
    '..........Kkq....K....',
    '......K...Kkq...Kq....',
    '.....Kkq..KkqK..Kq....',
    '.....Kkq.KKkqq.Kkq....',
    '......kqKkkkqqKkq.....',
    '......Kkkkkkkqqkq.....',
    '...ssssssssssssssss...',
    '..sbbBbbbbbbbbbbBbbS..',
    '..sSSsSSsSSsSSsSSsSd..',
    '..sSSdSSdSSdSSdSSSdd..',
    '..dddddddddddddddddd..',
  ],
};

const FIX: Record<string, string> = {
  s: '#8a84a0', S: '#625c7a', d: '#433e58',
  w: '#b07a4a', W: '#8a5a34', v: '#5e3a22',
  r: '#a8484a', R: '#7a3038',
  b: '#3a6ab0', B: '#7ab0e8',
  g: '#4a8a4a', G: '#2e5a3e', l: '#7ac06a',
  y: '#ffd36a', Y: '#fff0b0',
  j: '#c87850', J: '#8a4a30',
  h: '#d8b860', H: '#a8883a',
  p: '#e08a2a', P: '#a85a1a',
  n: '#e8f0ff', N: '#a8b4d8',
  k: '#4ee0d0', K: '#c8fff6', q: '#2a8a9a',
  m: '#9a9ab0', M: '#4a4a60',
  x: '#ff7a2a', t: '#2a2236', c: '#d84a5a', C: '#a03040',
  f: '#9ab8d0',
};

/** Farben, die je Biom wechseln: Markise (A hell, a dunkel, Streifen e), Ware (u/U), Dachkante z. */
const BIOME_PAL: Record<string, Record<string, string>> = {
  tal: { A: '#c84a6a', a: '#8a3050', e: '#f0e6d8', u: '#e84a4a', U: '#a82a3a', z: '#7a3038' },
  herbst: { A: '#d0803a', a: '#8a4a2a', e: '#f0e0c0', u: '#e8a030', U: '#a8601a', z: '#5e3a22' },
  winter: { A: '#4a7ad0', a: '#2a4a8a', e: '#e8f0ff', u: '#c84a4a', U: '#8a2a3a', z: '#e8f0ff' },
  wueste: { A: '#d8603a', a: '#8a3a2a', e: '#f0d8a0', u: '#f0a030', U: '#b8701a', z: '#7a3038' },
  kueste: { A: '#3a8ab0', a: '#24506a', e: '#e8f0f0', u: '#9ab8d0', U: '#5a7a90', z: '#7a3038' },
  kristall: { A: '#6a4ab0', a: '#3e2a70', e: '#c8fff6', u: '#4ee0d0', U: '#2a8a9a', z: '#3e2a70' },
};

/** Farbe eines Zeichens an Spalte x (Markise gestreift, je 3 Spalten). */
export function platzColor(ch: string, x: number, biome: string): string | null {
  if (ch === '.') return null;
  const bp = BIOME_PAL[biome] ?? BIOME_PAL.tal;
  if (ch === 'A') return Math.floor(x / 3) % 2 ? bp.e : bp.A;
  if (ch === 'a') return Math.floor(x / 3) % 2 ? FIX.N : bp.a;
  if (ch === 'z' && biome === 'winter') return FIX.n;
  return bp[ch] ?? FIX[ch] ?? null;
}

/** Bild mit Umriss: jedes leere Feld neben einem gefüllten (4 Nachbarn) wird 'O'. Ein Feld Rand rundherum, unten nicht. */
export function withOutline(art: string[]): string[] {
  const h = art.length, w = Math.max(...art.map(r => r.length));
  const at = (x: number, y: number) => (y >= 0 && y < h && x >= 0 && x < w ? (art[y][x] ?? '.') : '.');
  const out: string[] = [];
  for (let y = -1; y < h; y++) {
    let row = '';
    for (let x = -1; x <= w; x++) {
      const c = at(x, y);
      if (c !== '.') { row += c; continue; }
      const near = at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.';
      row += near ? 'O' : '.';
    }
    out.push(row);
  }
  return out;
}

/** Fertiges Bild einer Szene (mit Umriss), unterste Zeile = Boden. 'Z' = Schnee nur im Winter, sonst leer. */
export function platzArt(id: PlatzId, biome = 'tal'): string[] {
  const art = PLATZ_ART[id].map(r => (biome === 'winter' ? r.replace(/Z/g, 'n') : r.replace(/Z/g, '.')));
  return withOutline(art);
}

/** Mindestabstand in Häusern zwischen zwei Plätzen. */
export const PLATZ_GAP = 4;

/**
 * Steht auf dem Deko-Platz vor Haus Nummer `houseN` eine Szene? Erst ab dem zweiten Haus, mindestens `PLATZ_GAP`
 * Häuser nach dem letzten Platz (`last`), dann jeder zweite passende Platz (fest per Hash); `count` = Plätze davor. Gibt die Szene oder null.
 */
export function platzFor(houseN: number, biome: string | undefined, hash: (n: number) => number, last = -99, count = 0): PlatzId | null {
  if (houseN < 1 || houseN - last < PLATZ_GAP) return null;
  if (hash(houseN * 13 + 5) % 2) return null;
  // der Reihe nach, damit jedes Biom seine typische Szene zuerst zeigt und sich nichts doppelt, solange es Auswahl gibt
  const list = PLATZ_BY_BIOME[biome ?? 'tal'] ?? PLATZ_BY_BIOME.tal;
  return list[count % list.length];
}
