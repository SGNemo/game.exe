// Baumaterial für Gebäude (Wunsch der Person, Runde 12): Gebäude baut man nicht nur mit Erz, sondern mit
// Material aus dem Untergrund. Stein (Bruchstein) fällt beim Abbau, Holz aus Bäumen, Glibber von Monstern,
// Zahnräder und Leuchtkristalle aus der Expedition. Nur das Bauen (Stufe 0 -> 1) braucht Material,
// das Ausbauen kostet weiter nur Erz (Ausnahme: Basislager-Ausbau, siehe data/camp.ts).
// Nie festhängen: Ein Material zählt nur, wenn seine Quelle schon freigeschaltet ist, sonst entfällt es.
// Die Mengen sind ein erster Vorschlag; Feinschliff macht das Balancing.
import type { GameState } from '../state';
import { isUnlocked } from './unlocks';
import { CAMP_MATS } from './camp';

export type Mat = 'stein' | 'holz' | 'glibber' | 'zahnrad' | 'kristall';
export const MAT_NAME: Record<Mat, string> = { stein: 'Stein', holz: 'Holz', glibber: 'Glibber', zahnrad: 'Zahnräder', kristall: 'Leuchtkristalle' };
/** Ab welcher Freischaltung es das Material gibt (Stein: sobald es das Dorf gibt). */
const MAT_UNLOCK: Record<Mat, string> = { stein: 'dorf', holz: 'bauen', glibber: 'monster', zahnrad: 'expedition', kristall: 'expedition' };

/** Chance je abgebautem Block auf 1 Stein (nach der Dorf-Freischaltung). */
export const STONE_CHANCE = 0.12;

/** Material zum Bauen je Gebäude. */
export const BUILD_MATS: Record<string, Partial<Record<Mat, number>>> = {
  campfire: { stein: 12 },
  well: { stein: 25 },
  tavern: { stein: 40, holz: 10 },
  stall: { stein: 50, holz: 15 },
  bakery: { stein: 80, holz: 25 },
  smithy: { stein: 80, holz: 20, glibber: 5 }, // Runde 26: war 120/30, Ziel „Baue die Schmiede“ hing oft 30–60 min
  storehouse: { stein: 100, holz: 50 },
  belltower: { stein: 180, holz: 40 },
  library: { stein: 150, holz: 80 },
  windmill: { stein: 200, holz: 100 },
  bank: { stein: 350, glibber: 30 },
  cardshop: { stein: 300, holz: 100 },
  observatory: { stein: 450, kristall: 2 },
  greenhouse: { stein: 300, holz: 150 },
  wishwell: { stein: 550, glibber: 50, kristall: 3 },
  townhall: { stein: 900, holz: 250, zahnrad: 20 },
  gluecksrad: { stein: 400, holz: 120 },
  // Runde 34: die Werke selbst sind billig (sie sollen ja gegen Stein-Mangel helfen)
  steinbruch: { stein: 15 },
  saegewerk: { stein: 30 },
};

/** Was das Upgrade auf der nächsten Stufe an Material kostet (leer = nichts). */
export function matCost(s: GameState, id: string, lvl = s.upgrades[id] || 0): Partial<Record<Mat, number>> {
  // Runde 13: Basislager-Ausbau braucht Material auf jeder Stufe
  const need = CAMP_MATS[id] ? CAMP_MATS[id][lvl] : lvl > 0 ? undefined : BUILD_MATS[id];
  if (!need) return {};
  const out: Partial<Record<Mat, number>> = {};
  for (const [m, n] of Object.entries(need) as [Mat, number][]) if (n > 0 && isUnlocked(s, MAT_UNLOCK[m])) out[m] = n;
  return out;
}

export function hasMats(s: GameState, id: string): boolean {
  for (const [m, n] of Object.entries(matCost(s, id)) as [Mat, number][]) if ((s.mats[m] || 0) < n) return false;
  return true;
}

/** Zieht das Material ab (vorher hasMats prüfen). */
export function payMats(s: GameState, id: string) {
  for (const [m, n] of Object.entries(matCost(s, id)) as [Mat, number][]) s.mats[m] = (s.mats[m] || 0) - n;
}

/** Woher es das Material gibt (für Ziele und Hinweise). */
export const MAT_SOURCE: Record<Mat, string> = {
  stein: 'Abbau', holz: 'Bäume', glibber: 'Monster', zahnrad: 'Expedition', kristall: 'Expedition',
};

/** Was zum Bauen noch fehlt, z. B. „40 Stein (Abbau) · 5 Glibber (Monster)“ (null = alles da). */
export function missingMatsText(s: GameState, id: string): string | null {
  const miss = (Object.entries(matCost(s, id)) as [Mat, number][])
    .map(([m, n]) => [m, n - Math.floor(s.mats[m] || 0)] as const).filter(([, d]) => d > 0);
  return miss.length ? miss.map(([m, d]) => `${d} ${MAT_NAME[m]} (${MAT_SOURCE[m]})`).join(' · ') : null;
}

/** Anteil des Materials, das schon da ist (0..1; 1 = alles da oder nichts nötig). */
export function matsFrac(s: GameState, id: string): number {
  let have = 0, need = 0;
  for (const [m, n] of Object.entries(matCost(s, id)) as [Mat, number][]) { need += n; have += Math.min(n, s.mats[m] || 0); }
  return need ? have / need : 1;
}

/** Kurzer Text, z. B. „12 Stein · 10 Holz“ (leer = kein Material nötig). */
export function matText(s: GameState, id: string): string {
  return (Object.entries(matCost(s, id)) as [Mat, number][]).map(([m, n]) => `${n} ${MAT_NAME[m]}`).join(' · ');
}
