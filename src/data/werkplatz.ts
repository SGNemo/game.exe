// Runde 52 (Wunsch der Person: Steinbruch und Sägewerk ganz außen ans Dorf, dort soll man arbeiten sehen,
// und der Platz wächst mit jeder Werk-Stufe): Plan der beiden Werkplätze. Rein und nur Optik: alles aus der
// Werk-Stufe und der Spielzeit, kein Zufall, keine Wirkung auf Stein/Holz (die bleiben in werkhof.ts).

/** Breite einer Scheibe der Steinbruch-Wand (Sheet `werk_fels`, siehe tools/sprites_werkplatz.py). */
export const SLICE_W = 16;
export const MAX_SLICES = 12;
/** Mitte der Abbau-Nischen in der Wand, Pixel vom Gebäude aus (gleich wie `NICHES` im Generator). */
export const NICHES = [20, 58, 98, 140, 180];
export const NICHE_HALF = 8;
/** Lücken zwischen den Nischen: dort stehen Stapel und Laternen. */
export const GAPS = [39, 78, 119, 160];

/** Sägewerk: so viel Platz bleibt am Gebäude für Stapel und Sägebock, dann folgt der Wald. */
export const HOLZ_LAGER = 40;
export const TREE_GAP = 13;
export const MAX_TREES = 12;
/** Schritt eines Trägers in Pixeln je Sekunde. */
export const CARRY_SPEED = 16;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface SteinPlan { slices: number; niches: number[]; hauer: number; piles: number; barrow: boolean; cart: boolean; lamps: number[] }
export interface HolzPlan { trees: number; piles: number; sawhorse: boolean; lamps: number[] }

/** Steinbruch auf Stufe l: Wand-Länge, Steinhauer, Stapel, Schubkarre, Lore, Laternen. */
export function steinPlan(l: number): SteinPlan {
  const slices = clamp(1 + l, 2, MAX_SLICES);
  const niches = NICHES.filter(c => c + NICHE_HALF <= slices * SLICE_W);
  const gaps = GAPS.filter(c => c + 6 <= slices * SLICE_W);
  return {
    slices,
    niches,
    hauer: Math.min(niches.length, 1 + Math.floor(l / 2)),
    piles: clamp(1 + Math.floor(l / 3), 1, 4),
    barrow: l >= 2 && niches.length > 0,
    cart: l >= 4,
    lamps: l >= 3 ? gaps.filter((_, i) => i % 2 === 1) : [],
  };
}
/** Breite des Steinbruch-Platzes neben dem Gebäude (Wand + auslaufendes Ende). */
export const steinWidth = (l: number) => (steinPlan(l).slices + 1) * SLICE_W;

/** Sägewerk auf Stufe l: Zahl der Bäume (jede Stufe einer mehr), Stapel, Sägebock, Laternen. */
export function holzPlan(l: number): HolzPlan {
  const trees = clamp(2 + l, 3, MAX_TREES);
  return {
    trees,
    piles: clamp(1 + Math.floor(l / 3), 1, 4),
    sawhorse: l >= 2,
    lamps: l >= 3 ? [HOLZ_LAGER - 4, ...(l >= 7 ? [HOLZ_LAGER + TREE_GAP * Math.floor(trees / 2) + 6] : [])] : [],
  };
}
export const holzWidth = (l: number) => HOLZ_LAGER + holzPlan(l).trees * TREE_GAP + 12;

/** fester Zufall 0..1 */
export function h01(a: number, b = 0): number {
  let v = Math.imul((a | 0) ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35);
  v ^= v >>> 15; v = Math.imul(v, 0x2c1b3c6d); v ^= v >>> 12;
  return (v >>> 0) / 4294967296;
}

/** Wie lange ein Baum vom Fällen bis zum nächsten Fällen braucht. */
export const treePeriod = (i: number) => 60 + 24 * h01(i, 1);
/** Abschnitte des Kreislaufs (Anteile der Periode): steht bis CHOP, wird gefällt bis FELL, Setzling ab SPROUT. */
export const CHOP = 0.4, FELL = 0.52, SPROUT = 0.8;

export type TreeStage = 'tree' | 'chop' | 'log' | 'stump' | 'sap1' | 'sap2' | 'sap3';
export interface TreeState {
  stage: TreeStage;
  /** Träger: Lage zwischen Stapel (0) und Baum (1) und ob er trägt; null = keiner unterwegs */
  carrier: { pos: number; loaded: boolean } | null;
}

/**
 * Zustand von Baum i zur Zeit t. `dist` = Weg vom Holzstapel zum Baum in Pixeln. Nach dem Fällen läuft ein
 * Träger hin, hebt den Stamm auf (dann bleibt der Stumpf) und trägt ihn zum Stapel; später treibt ein Setzling aus.
 * Steht das Werk (`on` = false), stehen alle Bäume und niemand arbeitet.
 */
export function treeState(i: number, t: number, dist: number, on = true): TreeState {
  if (!on) return { stage: 'tree', carrier: null };
  const P = treePeriod(i);
  const u = (((t + h01(i, 2) * P) % P) + P) % P / P;
  if (u < CHOP) return { stage: 'tree', carrier: null };
  if (u < FELL) return { stage: 'chop', carrier: null };
  const since = (u - FELL) * P, walk = dist / CARRY_SPEED;
  if (since < walk) return { stage: 'log', carrier: { pos: since / walk, loaded: false } };
  if (since < walk * 2) return { stage: 'stump', carrier: { pos: 1 - (since - walk) / walk, loaded: true } };
  if (u < SPROUT) return { stage: 'stump', carrier: null };
  const g = (u - SPROUT) / (1 - SPROUT);
  return { stage: g < 0.33 ? 'sap1' : g < 0.66 ? 'sap2' : 'sap3', carrier: null };
}

/** Hin und her zwischen 0 und 1 in `period` Sekunden; `dir` = 1 auf dem Hinweg. */
export function pingPong(t: number, period: number, phase = 0): { pos: number; dir: number } {
  const u = (((t / period + phase) % 1) + 1) % 1;
  return u < 0.5 ? { pos: u * 2, dir: 1 } : { pos: 2 - u * 2, dir: -1 };
}

/**
 * Schubkarre im Steinbruch: fährt leer vom Stapel zur Nische, lädt kurz, fährt voll zurück.
 * pos 0 = Stapel, 1 = Nische. `dist` in Pixeln.
 */
export function barrowTrip(t: number, dist: number): { pos: number; loaded: boolean; moving: boolean } {
  const walk = Math.max(1, dist / CARRY_SPEED), load = 2.5, rest = 1.5, P = walk * 2 + load + rest;
  const s = ((t % P) + P) % P;
  if (s < walk) return { pos: s / walk, loaded: false, moving: true };
  if (s < walk + load) return { pos: 1, loaded: true, moving: false };
  if (s < walk * 2 + load) return { pos: 1 - (s - walk - load) / walk, loaded: true, moving: true };
  return { pos: 0, loaded: false, moving: false };
}
