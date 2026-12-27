// Test-Szenarien (Balancing): feste Spielstände an typischen Stellen des Spiels, damit Tests nicht jedes Mal
// bei 0 anfangen. Erzeugt werden sie von einem echten Bot-Lauf (tools/bot.ts --saveat=…), der an jeder Stelle
// den Spielstand speichert. Die Saat bestimmt den Lauf: gleiche Saat = gleicher Spielverlauf (kontrollierter Zufall),
// mehrere Saaten = Streuung. Dauer je Saat (Bot klug, 1 CPU): early bis late3 ~2 min, late10 ~30 min, end ~35 min. Zwischenspeicher und Werkzeuge: tools/szenario.ts (npm run szenario).
import type { GameState } from '../state';
import { canKernbruch } from './progress';

export interface Scenario {
  id: string;
  name: string;
  /** so viele Kernbrüche müssen geschehen sein */
  kern: number;
  /** Tiefe im aktuellen Lauf (m); 0 = bereit für den Kernbruch */
  depth: number;
  /** Bot-Spielzeit-Obergrenze bis hierhin (h), danach gilt das Szenario als „nicht erreicht“ */
  maxHours: number;
  /**
   * Runde 47: so viele Weltenbrüche müssen geschehen sein (Standard 0). Der Bot bricht die Welt sonst nie, deshalb
   * kommt dieses Szenario aus einem eigenen Lauf ab „late3“ mit --welt (tools/szenario-cache.ts); `kern` zählt dann nicht.
   */
  welt?: number;
}

export const SCENARIOS: Scenario[] = [
  { id: 'early', name: 'Early 20 m', kern: 0, depth: 20, maxHours: 2 },
  { id: 'mid', name: 'Mid 60 m', kern: 0, depth: 60, maxHours: 6 },
  { id: 'kern', name: 'Vor dem 1. Kernbruch', kern: 0, depth: 0, maxHours: 10 },
  { id: 'late1', name: '1 Kernbruch, 60 m', kern: 1, depth: 60, maxHours: 12 },
  { id: 'late2', name: '2 Kernbrüche, 60 m (Lauf 3)', kern: 2, depth: 60, maxHours: 14 },
  { id: 'late3', name: '3 Kernbrüche, 100 m', kern: 3, depth: 100, maxHours: 16 },
  { id: 'late10', name: '10 Kernbrüche, 120 m', kern: 10, depth: 120, maxHours: 20 },
  { id: 'end', name: 'Endgame 200 m (Kern-Schichten)', kern: 0, depth: 200, maxHours: 22 },
  { id: 'welt1', name: 'Nach dem 1. Weltenbruch, 60 m', kern: 0, depth: 60, maxHours: 14, welt: 1 },
];
/**
 * Teststellen des Hauptspiels (schlanke Fassung) für das Fenster „Teststand laden“ (data/teststand.ts). Eigene Ids, damit sie
 * nicht mit den Szenarien des großen Spiels verwechselt werden; erspielt mit `npm run teststaende`.
 */
export const SLIM_SCENARIOS: Scenario[] = [
  { id: 'slim-early', name: 'Early', kern: 0, depth: 17, maxHours: 2 },
  { id: 'slim-mid', name: 'Mid', kern: 0, depth: 48, maxHours: 6 },
  { id: 'slim-kern', name: 'Kurz vor dem 1. Kernbruch', kern: 0, depth: 0, maxHours: 10 },
  { id: 'slim-late', name: 'Late', kern: 2, depth: 60, maxHours: 14 },
  { id: 'slim-end', name: 'Endgame', kern: 4, depth: 60, maxHours: 20 },
];
export const SCENARIO_BY_ID: Record<string, Scenario> = Object.fromEntries([...SCENARIOS, ...SLIM_SCENARIOS].map(x => [x.id, x]));

/** Ist der Spielstand an der Stelle des Szenarios? (Endgame: ab 10 Kernbrüchen im Lauf auf 200 m, egal wie viele genau) */
export function scenarioReached(s: GameState, sc: Scenario): boolean {
  if ((s.welt?.n || 0) !== (sc.welt || 0)) return false;
  if (sc.welt) return s.run.maxDepth >= sc.depth;
  if (sc.id === 'end') return s.kern.count >= 10 && s.run.maxDepth >= sc.depth;
  if (s.kern.count !== sc.kern) return false;
  return sc.depth > 0 ? s.run.maxDepth >= sc.depth : canKernbruch(s);
}

/** Ist die Stelle schon vorbei (z. B. zu früh Kernbruch)? Dann kommt dieser Lauf nicht mehr dorthin. */
export function scenarioPassed(s: GameState, sc: Scenario): boolean {
  if ((s.welt?.n || 0) > (sc.welt || 0)) return true;
  return !sc.welt && sc.id !== 'end' && s.kern.count > sc.kern;
}

/** „mid“, „mid:3“ (Saat 3) → Szenario + Saat */
export function parseScenario(spec: string): { sc: Scenario; seed: number } | null {
  const [id, sd] = spec.split(':');
  const sc = SCENARIO_BY_ID[id];
  if (!sc) return null;
  return { sc, seed: Math.max(1, Math.floor(Number(sd) || 1)) };
}
