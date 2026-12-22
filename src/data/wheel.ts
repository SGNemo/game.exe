// Runde 15: Glücksrad im Dorf. Ein großes Rad mit acht Feldern; alle paar Minuten lädt sich eine Drehung auf.
// Ist der Speicher voll, dreht ein Bewohner von selbst (nichts geht verloren, auch beim Weggehen).
// Wer reinschaut, kann selbst drehen und dem Rad im großen Fenster zusehen. Gewinne sind klein und sofort
// (Erz als Sekunden-Einkommen, Bonus-Erz) oder kurz (Kuchen-Rausch), nie ein Dauer-Multiplikator.
// Rein (ohne Welt), damit es getestet werden kann. Zahlen: erster Vorschlag, Feinschliff macht das Balancing.

export type WheelKind =
  | 'ore' | 'orebig' | 'rain' | 'shards' | 'key' | 'rush'
  | 'coins' | 'again' | 'jackpot' | 'double' | 'pack';

export interface WheelSeg { kind: WheelKind; name: string; color: string; dark: string }

export const SEG_LOOK: Record<WheelKind, { name: string; color: string; dark: string }> = {
  ore: { name: 'Erz', color: '#e0a040', dark: '#a86e2a' },
  orebig: { name: 'Erz-Haufen', color: '#ff8a4c', dark: '#c4503a' },
  rain: { name: 'Kugel-Regen', color: '#6ab8ff', dark: '#3a78c0' },
  shards: { name: 'Splitter', color: '#ff8fd0', dark: '#c0508a' },
  key: { name: 'Schlüssel', color: '#b9a7e8', dark: '#7a68b0' },
  rush: { name: 'Kuchen-Rausch', color: '#7ae07a', dark: '#3a9c4a' },
  coins: { name: 'Automaten-Münzen', color: '#c8f07a', dark: '#7aa040' },
  again: { name: 'Nochmal!', color: '#4fd0c0', dark: '#2a8a80' },
  jackpot: { name: 'JACKPOT', color: '#ffd166', dark: '#c89a38' },
  double: { name: '×2', color: '#ff5f6d', dark: '#b0303e' },
  pack: { name: 'Pack', color: '#9a8aff', dark: '#5a4ac0' },
};

/** Grundrad: acht Felder, Nachbarn haben nie dieselbe Farbe. */
const BASE: WheelKind[] = ['ore', 'rain', 'ore', 'shards', 'orebig', 'key', 'rain', 'rush'];
/** Upgrade „Goldene Felder“: jede Stufe tauscht ein einfaches Feld gegen ein besseres (Feld-Nummer, neue Art). */
export const GOLD_STEPS: [number, WheelKind][] = [[2, 'coins'], [6, 'again'], [0, 'jackpot'], [3, 'double'], [1, 'pack']];

/** Die acht Felder des Rads bei Stufe `gold` der Goldenen Felder. */
export function wheelSegments(gold: number): WheelSeg[] {
  const k = BASE.slice();
  for (let i = 0; i < Math.min(gold, GOLD_STEPS.length); i++) k[GOLD_STEPS[i][0]] = GOLD_STEPS[i][1];
  return k.map(kind => ({ kind, ...SEG_LOOK[kind] }));
}

/** Minuten, bis sich eine Drehung auflädt (Stufe des Glücksrads). */
export const radMin = (l: number) => Math.max(7, 14 - Math.max(0, l - 1));
/** So viele Drehungen passen in den Speicher. Ist er voll, dreht ein Bewohner selbst. */
export const radCap = (speicher: number) => 2 + speicher;

/** Was ein Feld bringt (vor ×2). Erz in Sekunden Erz-Einkommen, Kugeln zum Kugel-Schnitt. */
export interface WheelPrize { oreSec?: number; balls?: number; shards?: number; keys?: number; rushSec?: number; coins?: number; packs?: number; again?: boolean; double?: boolean }
export function wheelPrize(kind: WheelKind, l: number): WheelPrize {
  const L = Math.max(1, l);
  switch (kind) {
    case 'ore': return { oreSec: 30 + 4 * L };
    case 'orebig': return { oreSec: 70 + 6 * L };
    case 'rain': return { balls: 15 + 3 * L };
    case 'shards': return { shards: 2 + Math.floor(L / 2) };
    case 'key': return { keys: L >= 5 ? 2 : 1 };
    case 'rush': return { rushSec: 15 + 2 * L };
    case 'coins': return { coins: 2 + Math.floor(L / 3) };
    case 'again': return { again: true };
    case 'double': return { double: true };
    case 'pack': return { packs: 1 };
    case 'jackpot': return { packs: 1, oreSec: 120 + 10 * L, balls: 30 };
  }
}
/** ×2 auf einen Gewinn (Nochmal und ×2 selbst bleiben, wie sie sind). */
export function doublePrize(p: WheelPrize): WheelPrize {
  const o: WheelPrize = { ...p };
  for (const k of ['oreSec', 'balls', 'shards', 'keys', 'rushSec', 'coins', 'packs'] as const) if (o[k]) o[k] = o[k]! * 2;
  return o;
}

/** Winkel (Bogenmaß, 0 = oben, im Uhrzeigersinn), unter dem der Zeiger oben auf Feld i zeigt (Feldmitte). */
export function segAngle(i: number, n = 8): number { return -(i + 0.5) * (Math.PI * 2 / n); }
/** Welches Feld zeigt bei Drehwinkel a nach oben? */
export function segAt(a: number, n = 8): number {
  const step = Math.PI * 2 / n;
  const r = ((-a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(r / step) % n;
}

/** Dauer einer Drehung in Sekunden (die Spannung am Ende gehört dazu). */
export const SPIN_SECS = 4.2;
/** weitere Drehungen am selben Halt der Dorfrunde */
export const QUICK_SECS = 1.6;
/** Erwartete Bonus-Erz-Sekunden je Drehung (für Test und Balancing, ohne Packs/Schlüssel). */
export function expectedOreSec(gold: number, l: number): number {
  const segs = wheelSegments(gold);
  let sum = 0;
  for (const s of segs) {
    const p = wheelPrize(s.kind, l);
    sum += (p.oreSec ?? 0);
  }
  return sum / segs.length;
}
