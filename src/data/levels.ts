// Kopien-Schwellen: Karten und Fundstücke steigen im Level, wenn genug Kopien gesammelt sind.
// Wunsch der Person: Level-Schwellen 1, 3, 5, 10, 25 ... Kopien.
export const COPY_STEPS = [1, 3, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
export const MAX_LEVEL = COPY_STEPS.length;

/** Level zu einer Kopien-Anzahl (0 = noch nicht gefunden). */
export function levelFor(copies: number): number {
  let l = 0;
  while (l < MAX_LEVEL && copies >= COPY_STEPS[l]) l++;
  return l;
}

/** Kopien, die für ein Level nötig sind (Level 0 = 0). */
export function copiesFor(level: number): number {
  if (level <= 0) return 0;
  return COPY_STEPS[Math.min(level, MAX_LEVEL) - 1];
}

/** Fortschritt zum nächsten Level: bisher, nötig, Anteil 0..1. Bei Max-Level ist next = 0. */
export function levelProgress(copies: number): { level: number; have: number; next: number; frac: number } {
  const level = levelFor(copies);
  if (level >= MAX_LEVEL) return { level, have: copies, next: 0, frac: 1 };
  const lo = copiesFor(level), hi = COPY_STEPS[level];
  return { level, have: copies, next: hi, frac: (copies - lo) / (hi - lo) };
}
