/**
 * Leistung (Runde 43, Wunsch der Person: Spiel laggt, bessere Herangehensweise beim Erzeugen): große Bilder
 * (Rückwand, Fels-Kulisse) werden bei kleinen Änderungen am selben Feld nicht mehr in einem Bild neu gemalt
 * (200–600 ms Stocker), sondern als Generator in Häppchen von höchstens `SLICE_MS` je Bild. Bis das neue Bild
 * fertig ist, bleibt das alte stehen. `yield` = hier darf unterbrochen werden.
 */
export const SLICE_MS = 4;
/** Anteil eines (langen) Bilds, den ein Neubau höchstens nutzt. */
export const SLICE_SHARE = 0.2;
const LAST = new WeakMap<Job, number>();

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
  if (gap > 0 && gap < 1000) ms = Math.max(ms, gap * SLICE_SHARE);
  for (;;) {
    const r = job.next();
    if (r.done) return { value: r.value };
    if (performance.now() - t0 >= ms) return null;
  }
}

/** Ganz durchlaufen lassen (neues Feld: sofort fertig) und das Ergebnis geben. */
export function runAll<T>(job: Job<T>): T {
  for (;;) { const r = job.next(); if (r.done) return r.value; }
}
