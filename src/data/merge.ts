// Krümel-Bündel (Wunsch der Person, 0.10.x): Laufen zu viele Krümel herum, schließen sie sich zusammen.
// Ein Bündel zählt mehrere Krümel (Gewicht), Stärke bleibt gleich: Schaden × Gewicht, Betten/Lager zählen das Gewicht.
// Rein und getestet; das Spiel benutzt es in syncKrumel (world/game.ts).

/** So viele Krümel sollen höchstens sichtbar herumlaufen (ungefähr: je Art kann ein Rest-Bündel dazukommen). */
export const MERGE_GOAL = 48;
/** Erst zurück auf kleinere Bündel, wenn es deutlich weniger geworden sind (kein Hin und Her). */
export const MERGE_BACK = 0.8;
/** Bündel-Größen: 2 in 1, 3 in 1 … dann größere Sprünge. */
export const MERGE_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 300, 500, 1000];

/** Wie viele Krümel ein Bündel zählt, bei `total` Krümeln. `prev` = bisherige Größe (für die Rückkehr-Schwelle). */
export function mergeSize(total: number, prev = 1): number {
  const last = MERGE_STEPS[MERGE_STEPS.length - 1];
  const fit = MERGE_STEPS.find(s => total / s <= MERGE_GOAL) ?? last;
  if (fit >= prev) return fit;
  // kleiner würde passen: nur so weit zurück, dass danach Luft bis zur Grenze bleibt
  const back = MERGE_STEPS.find(s => s >= fit && total / s <= MERGE_GOAL * MERGE_BACK) ?? prev;
  return Math.min(prev, back);
}

/** Verteilt n Krümel einer Art auf Bündel (höchstens `size` je Bündel), ganze Zahlen, Summe = n. Größte zuerst. */
export function splitWeights(n: number, size: number): number[] {
  if (n <= 0) return [];
  const bodies = Math.ceil(n / Math.max(1, size));
  const base = Math.floor(n / bodies), extra = n - base * bodies;
  const out: number[] = [];
  for (let i = 0; i < bodies; i++) out.push(base + (i < extra ? 1 : 0));
  return out;
}

/** Farbe des Bündel-Rings je Größe (nur Optik). */
export function mergeColor(w: number): string {
  return w >= 100 ? '#ff7ae0' : w >= 20 ? '#ffd36a' : w >= 5 ? '#7af0ff' : w >= 3 ? '#9aff8a' : '#e8d8c8';
}
