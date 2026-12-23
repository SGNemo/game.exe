// Runde 15: Glücksrad im Dorf. Ein großes Rad mit acht Feldern; alle paar Minuten lädt sich eine Drehung auf.
// Ist der Speicher voll, dreht ein Bewohner von selbst (nichts geht verloren, auch beim Weggehen).
// Wer reinschaut, kann selbst drehen und dem Rad im großen Fenster zusehen. Gewinne sind klein und sofort
// (Erz als Sekunden-Einkommen, Bonus-Erz) oder kurz (Kuchen-Rausch), nie ein Dauer-Multiplikator.
// Rein (ohne Welt), damit es getestet werden kann. Zahlen: erster Vorschlag, Feinschliff macht das Balancing.

export type WheelKind =
  | 'ore' | 'orebig' | 'rain' | 'shards' | 'key' | 'rush'
  | 'coins' | 'again' | 'jackpot' | 'double' | 'pack';

export interface WheelSeg { kind: WheelKind; name: string; color: string; face: string; dark: string }

// Runde 53 (Stil, Wunsch der Person: nichts Bonbonhaftes): Felder in ruhigen, satten Tönen (`face`, Rand `dark`),
// damit die Bilder darauf gut zu sehen sind. `color` bleibt die helle Schriftfarbe für Meldungen und Ergebnis.
export const SEG_LOOK: Record<WheelKind, { name: string; color: string; face: string; dark: string }> = {
  ore: { name: 'Erz', color: '#e0a040', face: '#a8702e', dark: '#62401e' },
  orebig: { name: 'Erz-Haufen', color: '#ff9a5a', face: '#a84e34', dark: '#622c20' },
  rain: { name: 'Kugel-Regen', color: '#8cc0ec', face: '#36639a', dark: '#203c64' },
  shards: { name: 'Splitter', color: '#f294c4', face: '#8e4474', dark: '#542646' },
  key: { name: 'Schlüssel', color: '#c8b4f0', face: '#45367a', dark: '#271e4c' },
  rush: { name: 'Kuchen-Rausch', color: '#8cd07a', face: '#3a7844', dark: '#204a2a' },
  coins: { name: 'Automaten-Münzen', color: '#c8e07a', face: '#62742e', dark: '#3a461e' },
  again: { name: 'Nochmal!', color: '#62ccb4', face: '#553668', dark: '#311d40' },
  jackpot: { name: 'JACKPOT', color: '#ffd166', face: '#b8842e', dark: '#704a1c' },
  double: { name: '×2', color: '#ff8a94', face: '#92303e', dark: '#561a26' },
  pack: { name: 'Pack', color: '#9fdce8', face: '#2c5a66', dark: '#18363e' },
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
