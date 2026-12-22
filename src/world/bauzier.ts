/**
 * Runde 52 (Wunsch der Person: „manche Upgrades könnten die Gebäude dann auch visuell upgraden“): kleine Dinge vor
 * einem Gebäude, die mit seiner Stufe mehr werden und zeigen, was das Upgrade bringt. Lager = Kisten und Fässer
 * (Kugel-Speicher), Schatzkammer = Goldhaufen (Zinsen), Bäckerei = Brotkörbe, Bibliothek = Bücherstapel,
 * Windmühle = Mehlsäcke, Gewächshaus = Blumentöpfe, Kartenladen = Pack-Kisten. Nur Optik, fest aus der Stufe
 * (kein Zufall). Rein (ohne DOM), Test `tests/bauzier52.test.ts`; gezeichnet in `village.drawZier`.
 */
import { withOutline } from './dorfplatz';

/** Zeichen der Bilder: Holz w/W/v, Metall m/M, Gold y/Y/n, Brot b/B/k, Papier p, Buchfarben r/g/u/l, Sack s/S/c, Grün G/J/h, Blüten f/F, Ton t/T, Karten a/A. */
export const ZIER_COLOR: Record<string, string> = {
  W: '#a06a44', w: '#74482f', v: '#4a2c1e',
  m: '#c0c4d0', M: '#7a7e90',
  Y: '#ffe49a', y: '#e8b040', n: '#9a6a20',
  B: '#f0c070', b: '#c88a40', k: '#8a5226',
  p: '#efe4c8',
  r: '#c0506a', g: '#4f9e70', u: '#4c8cb8', l: '#9a7ae0',
  s: '#e8dcc4', S: '#c4b494', c: '#8f8066',
  G: '#8cc056', J: '#c8f08a', h: '#4a7a34',
  f: '#f070b0', F: '#ffd0e8',
  t: '#c0704a', T: '#8a4a32',
  a: '#b07ae8', A: '#e2c8ff',
};
export const ZIER_OUTLINE = '#1a1226';

export type ZierId = 'kiste' | 'fass' | 'gold' | 'goldgross' | 'brot' | 'buecher' | 'sack' | 'topf' | 'packkiste';

/** Bilder ohne Umriss, unterste Zeile = Boden. */
export const ZIER_ART: Record<ZierId, string[]> = {
  kiste: [
    'WWWWWWW',
    'wvWwWvw',
    'wWvwvWw',
    'wWwvwWw',
    'wvWwWvw',
    'vvvvvvv',
  ],
  fass: [
    '.WWWW.',
    'MmMMmM',
    'wWWwWw',
    'wWwWWw',
    'MmMMmM',
    '.vvvv.',
  ],
  gold: [
    '..Y..',
    '.YyY.',
    'YyynY',
    'ynyyn',
  ],
  goldgross: [
    '...Y...',
    '..YyY..',
    '.YyYnY.',
    'YyynyyY',
    'yyYynyn',
    'nynnyyn',
  ],
  brot: [
    '.BbBbB.',
    'kBbBbBk',
    'wWwWwWw',
    '.wvwvw.',
  ],
  buecher: [
    '.uuuu.',
    'rrrrrp',
    '.gggg.',
    'llllpl',
    'rrrrr.',
  ],
  sack: [
    '..c..',
    '.sSs.',
    'sssSs',
    'sSsss',
    'SssSS',
    '.ScS.',
  ],
  topf: [
    'F.f.',
    'fGJf',
    '.hG.',
    'tttt',
    'tTTt',
    '.TT.',
  ],
  packkiste: [
    '.aAaA.',
    'aAaAa.',
    'WWWWWW',
    'wvWWvw',
    'wWwwWw',
    'vvvvvv',
  ],
};

export interface ZierPlan {
  /** Bilder je Stelle, Reihenfolge = rechts außen zuerst. */
  items: ZierId[];
  /** wie viele höchstens (bei voller Stufe). */
  max: number;
  /** obendrauf statt daneben ab diesem Stück (Kisten stapeln sich). */
  stackFrom?: number;
}

/** Welche Gebäude Dinge vor sich stellen (nur die, wo es zur Wirkung passt). */
export const ZIER: Record<string, ZierPlan> = {
  storehouse: { items: ['kiste', 'fass', 'kiste', 'kiste'], max: 4, stackFrom: 3 },
  bank: { items: ['gold', 'goldgross', 'gold'], max: 3 },
  bakery: { items: ['brot', 'brot'], max: 2 },
  library: { items: ['buecher', 'buecher', 'buecher'], max: 3, stackFrom: 2 },
  windmill: { items: ['sack', 'sack', 'sack'], max: 3 },
  greenhouse: { items: ['topf', 'topf', 'topf'], max: 3 },
  cardshop: { items: ['packkiste', 'packkiste'], max: 2 },
};

/** Wie viele Dinge bei Stufe `lvl` von `maxLvl` stehen: erst ab Stufe 2, volle Zahl bei voller Stufe. */
export function zierCount(kind: string, lvl: number, maxLvl: number): number {
  const z = ZIER[kind];
  if (!z || lvl < 2 || maxLvl < 2) return 0;
  return Math.max(1, Math.min(z.max, Math.floor((lvl - 1) * z.max / (maxLvl - 1))));
}

/** Ein fertiges Bild (mit Umriss). */
export function zierArt(id: ZierId): string[] {
  return withOutline(ZIER_ART[id]);
}

/**
 * Lage der Dinge: x relativ zur rechten Platzkante (nach links), y = Höhe über dem Boden. Gestapelte Dinge
 * liegen auf dem vorigen (gleiches x, oben drauf).
 */
export function zierPlaces(kind: string, n: number): { id: ZierId; dx: number; dy: number }[] {
  const z = ZIER[kind];
  if (!z) return [];
  const out: { id: ZierId; dx: number; dy: number }[] = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    const id = z.items[i % z.items.length];
    const w = zierArt(id)[0].length;
    if (z.stackFrom !== undefined && i >= z.stackFrom && out.length) {
      const base = out[i - z.stackFrom];
      const bh = zierArt(base.id).length - 1;
      out.push({ id, dx: base.dx, dy: base.dy + bh });
      continue;
    }
    out.push({ id, dx: x + Math.floor(w / 2), dy: 0 });
    x += w + 1;
  }
  return out;
}
