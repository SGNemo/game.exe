/**
 * Leistung (Runde 43, Wunsch der Person: Spiel laggt, bessere Herangehensweise beim Erzeugen): große Bilder
 * (Rückwand, Fels-Kulisse) werden bei kleinen Änderungen am selben Feld nicht mehr in einem Bild neu gemalt
 * (200–600 ms Stocker), sondern als Generator in Häppchen von höchstens `SLICE_MS` je Bild. Bis das neue Bild
 * fertig ist, bleibt das alte stehen. `yield` = hier darf unterbrochen werden.
 */
export const SLICE_MS = 4;
/** Anteil eines (langen) Bilds, den ein Neubau höchstens nutzt. */
export const SLICE_SHARE = 0.2;
/**
 * Obergrenze je Job und Bild (Runde 47): ein einzelnes langes Bild gab sonst allen Jobs gleich viel Zeit
 * (450 ms → bis zu 135 ms), der erste Ruckler machte also den nächsten.
 */
export const SLICE_MAX = 12;
const LAST = new WeakMap<Job, number>();
/**
 * Gemeinsames Budget je Bild: Bei einer neuen Ebene laufen bis zu vier Jobs gleichzeitig (Rückwand, Fels-Kulisse,
 * Halle, Fels darum). Jeder für sich nahm bis zu 20 % eines langen Bilds, zusammen also fast das Doppelte.
 * `usedMs` zählt, was die Jobs in diesem Bild schon verbraucht haben; `beginSliceFrame` setzt es zurück.
 */
export const SLICE_TOTAL = 1.5;
let usedMs = 0;
export function beginSliceFrame() { usedMs = 0; }

export type Job<T = unknown> = Generator<unknown, T, unknown>;

/** Läuft weiter, bis `ms` verbraucht sind. true = fertig. */
export function runSlice(job: Job, ms = SLICE_MS): boolean {
  return sliceStep(job, ms) !== null;
}

/** Wie `runSlice`, gibt aber das Ergebnis des Jobs zurück, sobald er fertig ist (sonst null). */
export function sliceValue<T>(job: Job<T>, ms = SLICE_MS): T | null {
  return sliceStep(job, ms)?.value ?? null;
}

function sliceStep<T>(job: Job<T>, ms: number): { value: T } | null {
  const t0 = performance.now();
  // langsamer Rechner (lange Bilder): etwas mehr je Bild, sonst dauert der Neubau dort sehr lange
  const gap = t0 - LAST.get(job)!;
  LAST.set(job, t0);
  if (gap > 0 && gap < 1000) ms = Math.max(ms, Math.min(SLICE_MAX, gap * SLICE_SHARE));
  // was andere Jobs in diesem Bild schon verbraucht haben, zählt mit (mindestens ein Schritt, damit jeder vorankommt)
  ms = Math.min(ms, ms * SLICE_TOTAL - usedMs);
  for (;;) {
    const r = job.next();
    const spent = performance.now() - t0;
    if (r.done || spent >= ms) { usedMs += spent; return r.done ? { value: r.value } : null; }
  }
}

/** Ganz durchlaufen lassen (neues Feld: sofort fertig) und das Ergebnis geben. */
export function runAll<T>(job: Job<T>): T {
  for (;;) { const r = job.next(); if (r.done) return r.value; }
}
