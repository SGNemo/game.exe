/**
 * Runde 38 (Wunsch der Person: alle Krümel rennen und bauen gleichzeitig, verwirrend): Krümel laufen nicht mehr im
 * Gleichschritt. Rein und ohne Zufall, nur aus `k.phase` (beim Anlegen zufällig 0–10), damit der Bot gleich bleibt.
 *
 * - Eigenes Lauf-Tempo je Krümel: `pace = 1 / (1 + PACE_SPREAD * u)` mit u gleichverteilt in [-1, 1]. Die Laufzeit
 *   ist proportional zu 1 / pace, deren Mittel genau 1 ist: im Schnitt so schnell wie vorher.
 * - Versetzter Start nach einer neuen Ebene: jeder Krümel wartet `startDelay` (0 bis START_SPREAD s), bevor er sich
 *   seinen Block sucht, statt dass alle im selben Bild losrennen.
 */
export const PACE_SPREAD = 0.14;
export const START_SPREAD = 1.4;

const frac = (v: number) => v - Math.floor(v);

/** Gleichverteilter Wert in [-1, 1) aus der Phase (feste Streuung, kein Zufall). */
export function paceU(phase: number): number {
  return frac(phase * 7.31 + 0.137) * 2 - 1;
}

/** Lauf-Faktor eines Krümels (etwa 0,88–1,16, Laufzeit im Mittel unverändert). */
export function pace(phase: number): number {
  return 1 / (1 + PACE_SPREAD * paceU(phase));
}

/** Wartezeit nach einer neuen Ebene, bevor der Krümel losläuft (s). */
export function startDelay(phase: number): number {
  return START_SPREAD * frac(phase * 3.71 + 0.41);
}
