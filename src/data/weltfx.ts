// Weltenbruch (Wunsch der Person 21.12., Vorbild „It's Fine“ / Toxicity): Stand und Wirkung der Welt-Upgrades.
// Ohne Importe (progress.ts und stats.ts lesen hier mit, ohne Kreis). Regeln, Kosten, Ablauf: data/welt.ts.

export interface WeltState {
  /** Weltenbrüche bisher */
  n: number;
  /** Kernbruch-Zahl beim letzten Weltenbruch: „Kernbrüche in dieser Welt“ = kern.count - base */
  base: number;
  /** Urkristalle zum Ausgeben und insgesamt bekommen */
  kristall: number;
  total: number;
  /** Stufen der Welt-Upgrades */
  ups: Record<string, number>;
  /** meiste Kernbrüche in einer Welt (für die Anzeige) */
  bestKerns: number;
}
export const newWelt = (): WeltState => ({ n: 0, base: 0, kristall: 0, total: 0, ups: {}, bestKerns: 0 });

/** Kernbrüche seit dem letzten Weltenbruch (Kern-Tiefe, Tiefer Kern, Weltenbruch-Bedingung). */
export function kernsHere(s: { kern?: { count: number }; welt?: WeltState }): number {
  return Math.max(0, (s.kern?.count || 0) - (s.welt?.base || 0));
}

/** Wirkung je Stufe (klein, wie in It's Fine: 20 %, 10 % …). */
export const WELT_STEP = {
  urkraft: 0.25, // Schaden
  urglanz: 0.2, // Erz
  urtempo: 0.08, // Lauftempo der Krümel
  ursplitter: 0.25, // Kernsplitter
  urvorrat: 10, // Kernsplitter zum Start einer neuen Welt
  urquelle: 0.3, // Urkristalle
};

export interface WeltFx { dmg: number; ore: number; speed: number; shards: number; startShards: number; kristall: number }
export function weltFx(s: { welt?: WeltState }): WeltFx {
  const L = (id: keyof typeof WELT_STEP) => s.welt?.ups?.[id] || 0;
  return {
    dmg: 1 + WELT_STEP.urkraft * L('urkraft'),
    ore: 1 + WELT_STEP.urglanz * L('urglanz'),
    speed: 1 + WELT_STEP.urtempo * L('urtempo'),
    shards: 1 + WELT_STEP.ursplitter * L('ursplitter'),
    startShards: WELT_STEP.urvorrat * L('urvorrat'),
    kristall: 1 + WELT_STEP.urquelle * L('urquelle'),
  };
}
