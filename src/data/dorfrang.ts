/**
 * Runde 39 (Dauerwunsch der Person: Fortschritt Early -> Late im Dorf sichtbar): Dorf-Rang 0-5.
 * Aus Häusern, Gebäuden, Kernbrüchen und Rekordtiefe des Laufs. Nur Optik: Weg, Deko-Dichte,
 * Wegleuchten, Blumen, Hühner. Rein, ohne Zufall.
 */
export interface DorfInput { houses: number; buildings: number; kern: number; depth: number }

export interface DorfStufe { at: number; name: string; text: string }
export const DORF_RANG: DorfStufe[] = [
  { at: 0, name: 'Trampelpfad', text: 'Ein schmaler Pfad im Gras.' },
  { at: 4, name: 'Kiesweg', text: 'Ein Kiesweg führt durchs Dorf, die ersten Hühner picken.' },
  { at: 10, name: 'Pflaster', text: 'Das Dorf bekommt Pflastersteine.' },
  { at: 18, name: 'Wegleuchten', text: 'Kleine Leuchten säumen den Weg, die Plätze füllen sich.' },
  { at: 28, name: 'Blumenwege', text: 'Blumen wachsen am Weg, im Pflaster liegen Mosaik-Steine.' },
  { at: 40, name: 'Schmuckstück', text: 'Das Dorf ist ein Schmuckstück: Leuchten an jeder Ecke.' },
];

/** Punkte für den Dorf-Rang. Kernbrüche zählen viel, damit spätere Läufe nicht wieder ganz schlicht beginnen. */
export function dorfScore(i: DorfInput): number {
  return Math.max(0, i.houses) + 1.5 * Math.max(0, i.buildings) + 4 * Math.min(5, Math.max(0, i.kern)) + Math.max(0, i.depth) / 15;
}

export function dorfRang(i: DorfInput): number {
  const p = dorfScore(i);
  let r = 0;
  for (let k = 1; k < DORF_RANG.length; k++) if (p >= DORF_RANG[k].at) r = k;
  return r;
}

/** Anteil der kleinen Deko-Plätze (Fass, Kiste, Bank, Zaun, Schild), die schon stehen. */
export const DECO_SHOW = [0.35, 0.6, 0.85, 1, 1, 1];
/** Kleinkram, der mit dem Rang dazukommt (Bäume und Laternen stehen immer). */
export const RANK_DECO = new Set(['barrel', 'crate', 'bench', 'fence', 'sign']);
export function decoShown(rank: number, h01: number): boolean {
  return h01 < DECO_SHOW[Math.max(0, Math.min(DECO_SHOW.length - 1, rank))];
}

/** Dorf-Plätze (Brunnen, Marktstand …) erst ab diesem Rang. */
export const PLATZ_RANK = 3;

/** Wegleuchte an jeder n-ten Grenze zwischen zwei Häusern/Gebäuden (0 = keine). */
export function lampEvery(rank: number): number {
  return rank >= 5 ? 2 : rank >= 4 ? 3 : rank >= 3 ? 4 : 0;
}

/** Anteil Blumentupfer am Wegrand. */
export const FLOWER_SHARE = [0, 0, 0.06, 0.12, 0.24, 0.34];

/** Wie viele Hühner im Dorf picken. */
export function henCount(rank: number): number {
  return Math.max(0, Math.min(4, rank));
}

/** Weg-Art: 0 Pfad, 1 Kies, 2 Pflaster, 3 Pflaster mit Mosaik. */
export function pathKind(rank: number): number {
  return rank <= 0 ? 0 : rank === 1 ? 1 : rank >= 4 ? 3 : 2;
}
