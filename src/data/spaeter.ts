// Runde 51 (Kritiker-Paket 2, Wunsch der Person: Neues besser verteilen). In Stunde 1 bis 3 kamen alle 5 bis 8 Minuten
// neue Dinge, danach stundenlang kaum etwas. Diese hier kommen darum erst in Lauf 2 bis 8, mitten im Lauf und nicht
// zusammen mit dem Geschenk des Kernbruchs. Rein und ohne Importe (nur Typ), damit alle Regeln sie nutzen können.
// Was ein Spielstand schon hat, bleibt: geprüft wird immer zuerst `s.unlocked`.
import type { GameState } from '../state';

/** kern = so viele Kernbrüche braucht es, tief = dazu diese Tiefe im laufenden Lauf (m). */
export interface SpaeterDef { kern: number; tief: number }
/** Tiefen immer über dem Kern dieses Laufs (Lauf 2 ab 175 m, 3 ab 195, 4 ab 215, 5 ab 235). Der Anfang jedes Laufs geht
 * schnell, die Zeit steckt in den letzten Ebenen: darum liegen die zweiten Dinge je Lauf weit unten. */
export const SPAETER = {
  portal: { kern: 1, tief: 90 },
  gluecksrad: { kern: 1, tief: 140 },
  doppelt: { kern: 1, tief: 168 },
  wunsch: { kern: 2, tief: 140 },
  meister: { kern: 2, tief: 188 },
  vitrine: { kern: 3, tief: 200 },
  denkmal: { kern: 4, tief: 215 },
  // Runde 54: Lauf 6 bis 8 (data/gaeste.ts). Früh im Lauf, damit man den Rest des Laufs etwas davon hat; und nach einem
  // Weltenbruch liegt der Kern wieder bei 140 m, tiefer käme man in diesem Lauf nicht mehr hin.
  kreuz: { kern: 5, tief: 100 },
  knackkugel: { kern: 6, tief: 110 },
  echo: { kern: 7, tief: 120 },
} as const satisfies Record<string, SpaeterDef>;
export type SpaeterId = keyof typeof SPAETER;

/** Ist die Zeit dafür gekommen? Ab dem Lauf danach gilt es immer (niemand verpasst etwas). */
export function spaeterReif(s: GameState, id: SpaeterId): boolean {
  const d = SPAETER[id], n = s.kern?.count || 0;
  return n > d.kern || (n === d.kern && (s.run?.maxDepth || 0) >= d.tief);
}
/** Schon freigeschaltet (auch aus der Zeit vor Runde 51) oder jetzt reif. */
export function spaeterDa(s: GameState, id: SpaeterId): boolean {
  return !!s.unlocked?.[id] || spaeterReif(s, id);
}
/** „in Lauf 2 ab 140 m“ */
export const spaeterText = (id: SpaeterId) => `in Lauf ${SPAETER[id].kern + 1} ab ${SPAETER[id].tief} m`;
/** 0..1: erst zählen die Kernbrüche, im richtigen Lauf dann die Tiefe. */
export function spaeterProg(s: GameState, id: SpaeterId): number {
  if (spaeterReif(s, id)) return 1;
  const d = SPAETER[id], n = s.kern?.count || 0;
  return n < d.kern ? 0.5 * (n / d.kern) : Math.min(1, (s.run?.maxDepth || 0) / d.tief);
}
/** Runde 54: was in Lauf n (1 = erster) unterwegs dazukommt und noch nicht da ist, flachstes zuerst (Kernbruch-Fenster). */
export function unterwegs(s: GameState, lauf: number): SpaeterId[] {
  return (Object.keys(SPAETER) as SpaeterId[]).filter(id => SPAETER[id].kern === lauf - 1 && !s.unlocked?.[id])
    .sort((a, b) => SPAETER[a].tief - SPAETER[b].tief);
}
