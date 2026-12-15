// Test-Szenarien (Balancing): feste Spielstände an typischen Stellen des Spiels, damit Tests nicht jedes Mal
// bei 0 anfangen. Erzeugt werden sie von einem echten Bot-Lauf (tools/bot.ts --saveat=…), der an jeder Stelle
// den Spielstand speichert. Die Saat bestimmt den Lauf: gleiche Saat = gleicher Spielverlauf (kontrollierter Zufall),
// mehrere Saaten = Streuung. Zwischenspeicher und Werkzeuge: tools/szenario.ts (npm run szenario).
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
}

export const SCENARIOS: Scenario[] = [
  { id: 'early', name: 'Early 20 m', kern: 0, depth: 20, maxHours: 2 },
  { id: 'mid', name: 'Mid 60 m', kern: 0, depth: 60, maxHours: 6 },
  { id: 'kern', name: 'Vor dem 1. Kernbruch', kern: 0, depth: 0, maxHours: 10 },
  { id: 'late1', name: '1 Kernbruch, 60 m', kern: 1, depth: 60, maxHours: 12 },
  { id: 'late3', name: '3 Kernbrüche, 100 m', kern: 3, depth: 100, maxHours: 16 },
  { id: 'late10', name: '10 Kernbrüche, 120 m', kern: 10, depth: 120, maxHours: 30 },
  { id: 'end', name: 'Endgame 250 m', kern: 0, depth: 250, maxHours: 40 },
];
export const SCENARIO_BY_ID: Record<string, Scenario> = Object.fromEntries(SCENARIOS.map(x => [x.id, x]));

/** Ist der Spielstand an der Stelle des Szenarios? (Endgame: Rekordtiefe zählt, egal wie viele Kernbrüche) */
export function scenarioReached(s: GameState, sc: Scenario): boolean {
  if (sc.id === 'end') return Math.max(s.run.maxDepth, s.kern.best) >= sc.depth;
  if (s.kern.count !== sc.kern) return false;
  return sc.depth > 0 ? s.run.maxDepth >= sc.depth : canKernbruch(s);
}

/** „mid“, „mid:3“ (Saat 3) → Szenario + Saat */
export function parseScenario(spec: string): { sc: Scenario; seed: number } | null {
  const [id, sd] = spec.split(':');
  const sc = SCENARIO_BY_ID[id];
  if (!sc) return null;
  return { sc, seed: Math.max(1, Math.floor(Number(sd) || 1)) };
}
