// Krümel-Portale (Runde 13 „Tiefe & Wege“, Wunsch der Person: bei großem Feld sollen Krümel nicht ewig laufen/fliegen).
// - Freischaltung erst, wenn das Feld groß ist (PORTAL_MIN_CELLS Zellen im Hauptfeld).
// - Upgrade „Krümel-Portale“: ein Steinbogen im Schacht (Dorf-Seite) und schwebende Ringe im Feld.
//   Krümel springen von Ring zu Ring (oder vom Schacht-Bogen in einen Ring und zurück), wenn das kürzer ist als laufen.
// - Wirkt nur im großen Feld: nach einem Kernbruch ist das Feld wieder klein, dann ruhen die Portale, bis es wieder groß ist.
// Rein (ohne Welt), damit es getestet werden kann. Welt-Teil: world/portals.ts.
import { fmt } from '../format';
import type { GameState } from '../state';
import { fieldColsFor, fieldRowsFor, FIELD_UP_COLS, FIELD_UP_ROWS } from './fieldsize';
import type { UpgradeDef } from './upgrades';

/** Ab so vielen Zellen im Hauptfeld gilt es als „groß“ (z. B. 36 × 25). Freischaltung und Wirkung hängen daran. */
export const PORTAL_MIN_CELLS = 900;
/** Mindestabstand zweier Portale (und zum Schacht) in Zellen (Manhattan). */
export const PORTAL_GAP = 9;
/** Wegkosten eines Sprungs in Zellen: nur weite Wege lohnen sich. */
export const PORTAL_HOP = 14;
/** Feld-Portale je Stufe (dazu immer der Bogen im Schacht). */
export const portalCount = (l: number) => (l <= 0 ? 0 : l);
/** Dauer eines Sprungs in Sekunden (rein, verschwinden, auftauchen). */
export const portalTime = (l: number) => (l <= 0 ? 0 : 1.4 * Math.pow(0.9, l - 1));
/** Aufbau eines neuen Rings in Sekunden (nur Optik und Wartezeit, bis er benutzt wird). */
export const PORTAL_BUILD = 2.5;

/** Zellen im Hauptfeld, wie sie dieser Lauf gerade hätte (ohne Seitenstollen). */
export function plannedCells(s: GameState): number {
  const layers = s.run?.layers || 0, f = s.upgrades?.field || 0;
  return (fieldColsFor(layers) + FIELD_UP_COLS * f) * (fieldRowsFor(layers) + FIELD_UP_ROWS * f);
}
/** Ist ein Feld mit cols × rows (Hauptfeld) groß genug für Portale? */
export const bigField = (cols: number, rows: number) => cols * rows >= PORTAL_MIN_CELLS;

export const PORTAL_UPGRADES: UpgradeDef[] = [
  { id: 'portal', name: 'Krümel-Portale', group: 'Bauen', baseCost: 1e6, growth: 10, max: 5, unlockOre: 0, needUnlock: 'portal',
    effect: l => l
      ? `Bogen im Schacht + ${portalCount(l)} Ringe im großen Feld · Sprung ${fmt(portalTime(l))} s`
      : 'Leuchtende Portale: Krümel springen durchs große Feld' },
];
