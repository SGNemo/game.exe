/**
 * Runde 49: Riesen-Geode (Regeln und Zahlen, rein; Ablauf und Bild: world/geode.ts, Feld-Teil: Field.knolle).
 * Ab GEODE_AB Metern steckt ab und zu eine große Knolle im Fels. Sie lässt sich wie eine Erz-Form erst abbauen, wenn sie
 * weit genug freigegraben ist, und bricht dann am Stück auf. Innen stehen sechs Kristalle, drei davon darf man nehmen.
 * Einer ist der Herzkristall: Er glimmt doppelt. Alles fest aus der Saat des Felds, kein Zufallswurf.
 */
export const GEODE_AB = 72;
/** Mindestens so viel Spielzeit und so viele Ebenen liegen zwischen zwei Geoden eines Laufs. */
export const GEODE_SEC = 600, GEODE_LAYERS = 2;
export const KRISTALLE = 6, WAHL = 3;
/** So lange wartet eine offene Geode auf Klicks, danach nehmen die Krümel die ersten besten (alle SELF_STEP s einen). */
export const SELF_SEC = 120, SELF_STEP = 1.4;
/** Ebene geschafft, Geode noch offen: So lange wartet die nächste Ebene auf deine Klicks, wenn du gerade da bist. */
export const GNADE_SEC = 15;
export const GEODE_W = 9, GEODE_H = 7;
/** halbe Breite je Reihe */
const HALB = [2, 3, 4, 4, 4, 3, 2];

export type GeodeArt = 'citrin' | 'tuerkis' | 'amethyst' | 'rosen';
export const GEODE_ARTEN: { id: GeodeArt; name: string; color: string; rgb: string }[] = [
  { id: 'citrin', name: 'Citrin', color: '#f0b448', rgb: '240,170,70' },
  { id: 'tuerkis', name: 'Türkis', color: '#66d0ba', rgb: '90,205,180' },
  { id: 'amethyst', name: 'Amethyst', color: '#ac84e6', rgb: '165,125,230' },
  { id: 'rosen', name: 'Rosenquarz', color: '#e58cac', rgb: '229,135,172' },
];
export const geodeArt = (id: string) => GEODE_ARTEN.find(a => a.id === id) ?? GEODE_ARTEN[0];

/** Im Feld gespeichert: linke obere Ecke, Art, Saat, offen seit t Sekunden, genommene Kristalle. */
export interface Knolle { x: number; y: number; art: GeodeArt; seed: number; auf?: boolean; t?: number; picks: number[] }
/** Je Lauf: wie viele schon da waren, wann die letzte kam, wie viele Herzen, selbst genommene Kristalle. */
export interface GeodeState { n: number; at: number; layer: number; herz: number; own: number }

export function geodeCells(x: number, y: number): [number, number][] {
  const out: [number, number][] = [];
  HALB.forEach((h, r) => { for (let d = -h; d <= h; d++) out.push([x + 4 + d, y + r]); });
  return out;
}
/** Fester Wert 0..1 aus Saat und Nummer */
export function geodeHash(seed: number, k: number): number {
  let h = Math.imul((seed | 0) ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(k + 17, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Kommt in dieser Ebene eine Geode? bottom = Tiefe der untersten Reihe */
export function geodeDue(g: GeodeState | undefined, bottom: number, playSec: number, layer: number): boolean {
  if (bottom < GEODE_AB) return false;
  return !g || g.n === 0 || (playSec - g.at >= GEODE_SEC && layer - g.layer >= GEODE_LAYERS);
}
/** Arten wechseln sich ab, die erste ist immer golden. */
export const artFor = (n: number): GeodeArt => GEODE_ARTEN[n % GEODE_ARTEN.length].id;
export const herzOf = (seed: number) => Math.floor(geodeHash(seed, 1) * KRISTALLE);
/** Reihenfolge, in der Krümel die Kristalle nehmen (sie kennen das Herz nicht). */
export function selfOrder(seed: number): number[] {
  return Array.from({ length: KRISTALLE }, (_, i) => i).sort((a, b) => geodeHash(seed, 40 + a) - geodeHash(seed, 40 + b));
}

export interface KristallLohn { oreSec?: number; balls?: number; packFrac?: number; stein?: number; los?: number }
/**
 * Was Kristall i bringt: Herz nach Art der Geode, die anderen bunt gemischt. Runde 51 (Kritiker: Klicks lohnten sich
 * kaum): Selbst genommen (`hand`) ist es rund dreimal so viel; was die Krümel nehmen, bleibt klein wie vorher.
 */
export function lohn(k: Pick<Knolle, 'art' | 'seed'>, i: number, hand = false): KristallLohn {
  if (hand) {
    if (i === herzOf(k.seed)) {
      switch (k.art) {
        case 'citrin': return { oreSec: 180 };
        case 'tuerkis': return { balls: 42 };
        case 'amethyst': return { packFrac: 1 };
        case 'rosen': return { los: 2, oreSec: 30 };
      }
    }
    const q = geodeHash(k.seed, 10 + i);
    return q < 0.45 ? { oreSec: 30 } : q < 0.75 ? { balls: 9 } : { stein: 25 };
  }
  if (i === herzOf(k.seed)) {
    switch (k.art) {
      case 'citrin': return { oreSec: 60 };
      case 'tuerkis': return { balls: 14 };
      case 'amethyst': return { packFrac: 0.3 };
      case 'rosen': return { los: 1, oreSec: 15 };
    }
  }
  const h = geodeHash(k.seed, 10 + i);
  return h < 0.45 ? { oreSec: 10 } : h < 0.75 ? { balls: 3 } : { stein: 8 };
}

const num = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0;
export function fixGeode(g: unknown): GeodeState | undefined {
  if (!g || typeof g !== 'object') return undefined;
  const o = g as Partial<GeodeState>;
  return { n: Math.floor(num(o.n, 1e6)), at: num(o.at, 1e12), layer: Math.floor(num(o.layer, 1e9)), herz: Math.floor(num(o.herz, 1e6)), own: Math.floor(num(o.own, 1e7)) };
}
/** Geode aus dem Spielstand prüfen (passt sie nicht ins Feld, fällt sie weg). */
export function fixKnolle(k: unknown, cols: number, rows: number): Knolle | undefined {
  if (!k || typeof k !== 'object') return undefined;
  const o = k as Partial<Knolle>;
  if (!Number.isInteger(o.x) || !Number.isInteger(o.y) || o.x! < 0 || o.y! < 0 || o.x! + GEODE_W > cols || o.y! + GEODE_H > rows) return undefined;
  const picks = Array.isArray(o.picks) ? [...new Set(o.picks)].filter(p => Number.isInteger(p) && p >= 0 && p < KRISTALLE).slice(0, WAHL) : [];
  return { x: o.x!, y: o.y!, art: geodeArt(String(o.art)).id, seed: Math.floor(num(o.seed, 1e9)), auf: !!o.auf || undefined, t: num(o.t, 1e6), picks };
}
