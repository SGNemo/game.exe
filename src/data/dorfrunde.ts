// Runde 51 (Kritiker: im Dorf rufen viele kleine Klicks einzeln): die Dorfrunde. Ein Knopf, ein Krümel mit Korb läuft
// durchs Dorf und holt alles ab, was gerade wartet, mit dem vollen Wert „von Hand“. Rein, ohne Welt (Ablauf:
// world/dorfrunde.ts, Knopf: ui/dorfrunde.ts). Nur mit Grafik: Der Bot läuft keine Runde.

/** So viele Sachen müssen warten, damit der Knopf erscheint, und so lange ist nach einer Runde Ruhe. */
export const RUNDE_AB = 3;
export const RUNDE_PAUSE = 600;

export type HaltArt = 'winter' | 'rad' | 'brunnen' | 'dank' | 'reise';
export interface Halt { art: HaltArt; n: number; x: number; /** Bitte, zu der das Geschenk gehört */ id?: number }

/** Lohnt sich jetzt eine Runde? `last` = Spielzeit am Ende der letzten Runde (undefined = noch keine). */
export const rundeReady = (n: number, playSec: number, last: number | undefined) =>
  n >= RUNDE_AB && (last === undefined || playSec - last >= RUNDE_PAUSE || playSec < last);

/** Reihenfolge ohne Hin und Her: vom näheren Ende des Dorfs zum anderen. */
export function rundeWeg(halte: readonly Halt[], from: number): Halt[] {
  const l = [...halte].sort((a, b) => a.x - b.x);
  return l.length > 1 && Math.abs(l[l.length - 1].x - from) < Math.abs(l[0].x - from) ? l.reverse() : l;
}

/** Was die Runde gebracht hat. */
export interface Beute { ore: number; balls: number; packs: number; shards: number; tickets: number; gems: number }
export const leer = (): Beute => ({ ore: 0, balls: 0, packs: 0, shards: 0, tickets: 0, gems: 0 });
export function dazu(b: Beute, vor: Beute, nach: Beute) {
  for (const k of Object.keys(b) as (keyof Beute)[]) b[k] += Math.max(0, nach[k] - vor[k]);
}
const WORT: Record<HaltArt, [string, string]> = {
  winter: ['Päckchen', 'Päckchen'], rad: ['Drehung', 'Drehungen'], brunnen: ['Wunsch', 'Wünsche'],
  dank: ['Geschenk', 'Geschenke'], reise: ['Kiste', 'Kisten'],
};
/** „2 Drehungen, 1 Wunsch, 3 Geschenke“ */
export function rundeText(got: Partial<Record<HaltArt, number>>): string {
  return (Object.keys(WORT) as HaltArt[]).filter(a => got[a]).map(a => `${got[a]} ${WORT[a][got[a] === 1 ? 0 : 1]}`).join(', ');
}
