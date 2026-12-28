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
  /** tiefster Kern aller Welten in m: hält den Laufstart auch in einer neuen Welt zäh (data/rhythm.ts) */
  tief?: number;
  /** Runde 45: Urstaub aus Drusen (URSTAUB = 1 Urkristall), Drusen in dieser Welt und insgesamt */
  staub: number;
  drusen: number;
  drusenAll: number;
  /** Runde 45: geschaffte Ziele dieser Welt und Zählerstände beim Start der Welt (snapN = für welche Welt) */
  done: Record<string, number>;
  snap: Record<string, number>;
  snapN: number;
  /** Welten, in denen alle Ziele geschafft wurden (Weltsiegel) */
  seals: number;
  /** Runde 47: Laden der Weltenkraft in Sekunden (data/weltregel.ts) */
  kraft: number;
  /** Runde 50: Welt-Boss in diesem Lauf (data/weltboss.ts), Siege je Welt-Art, Welten mit erstem Sieg */
  wb?: { k: number; n: number; beaten: boolean; hp: number };
  wbWins?: Record<string, number>;
  wbFirst?: number[];
}
export const newWelt = (): WeltState => ({
  n: 0, base: 0, kristall: 0, total: 0, ups: {}, bestKerns: 0,
  staub: 0, drusen: 0, drusenAll: 0, done: {}, snap: {}, snapN: 0, seals: 0, kraft: 0,
});

/** Runde 45: jede neue Welt nach einem Weltenbruch hat eine eigene Art (Farbe der Drusen, ein spürbarer Vorteil). */
export interface WeltArt { id: string; name: string; color: string; perk: string; dmg?: number; ore?: number; speed?: number; shards?: number; staub?: number }
export const WELT_ARTEN: WeltArt[] = [
  { id: 'amethyst', name: 'Amethystwelt', color: '#a78bff', perk: 'Drusen geben doppelt so viel Urstaub', staub: 2 },
  { id: 'gold', name: 'Goldwelt', color: '#ffd25a', perk: 'alles Erz +30 %', ore: 1.3 },
  { id: 'tuerkis', name: 'Türkiswelt', color: '#5fe0c8', perk: 'Krümel laufen 15 % schneller', speed: 1.15 },
  { id: 'rosen', name: 'Rosenwelt', color: '#ff8adf', perk: 'Kernbrüche bringen 30 % mehr Kernsplitter', shards: 1.3 },
  { id: 'glut', name: 'Glutwelt', color: '#ff9a5a', perk: 'Krümel graben 30 % stärker', dmg: 1.3 },
];
/** Art der aktuellen Welt (null = noch kein Weltenbruch). Reihenfolge fest, danach von vorn. */
export const weltArt = (s: { welt?: WeltState }): WeltArt | null => {
  const n = s.welt?.n || 0;
  return n > 0 ? WELT_ARTEN[(n - 1) % WELT_ARTEN.length] : null;
};
/** Jedes Weltsiegel gibt so viel mehr Urkristalle beim Weltenbruch, höchstens SEAL_MAX zählen. */
export const SEAL_BONUS = 0.1;
export const SEAL_MAX = 10;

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
  const A = weltArt(s);
  const L = (id: keyof typeof WELT_STEP) => s.welt?.ups?.[id] || 0;
  return {
    dmg: (1 + WELT_STEP.urkraft * L('urkraft')) * (A?.dmg ?? 1),
    ore: (1 + WELT_STEP.urglanz * L('urglanz')) * (A?.ore ?? 1),
    speed: (1 + WELT_STEP.urtempo * L('urtempo')) * (A?.speed ?? 1),
    shards: (1 + WELT_STEP.ursplitter * L('ursplitter')) * (A?.shards ?? 1),
    startShards: WELT_STEP.urvorrat * L('urvorrat'),
    kristall: 1 + WELT_STEP.urquelle * L('urquelle') + SEAL_BONUS * Math.min(SEAL_MAX, s.welt?.seals || 0),
  };
}
