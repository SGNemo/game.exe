// Runde 28: Dorf abends und nachts gemütlicher (nur Optik, rein + Test tests/dorfabend.test.ts).
// Schleier über dem Dorf, ruhige Lichterkette, Lichtpfützen der Laternen, Glühwürmchen über dem Weg.

/** Höhe (Welt-Pixel über dem Boden), bis zu der der Nacht-Schleier über dem Dorf reicht; darüber bleibt der Himmel unverändert. */
export const VEIL_H = 130;
/** Stärke des Schleiers ganz in der Nacht (0..1, zusätzlich zur normalen Dunkelheit). */
export const VEIL_MAX = 0.8;

/** Wie stark der kühle Nacht-Schleier über dem Dorf liegt (day = Tageslicht 0..1). Weich, am Tag 0. */
export function villageNightVeil(day: number): number {
  const n = Math.max(0, Math.min(1, 1 - day));
  return VEIL_MAX * n * n * (3 - 2 * n);
}

/** Ruhige, warme Farben der Lichterkette (kein Farbwechsel, kein Blinken). */
export const BULB_COLS = ['#ffcf7a', '#ffb08a', '#f5d7a0', '#e8a8c8'];

/** Sanftes Atmen eines Birnchens (0.75..1), langsam und je Birne versetzt. */
export function bulbBreath(t: number, i: number): number {
  return 0.875 + 0.125 * Math.sin(t * 0.6 + i * 1.7);
}

/** Glühwürmchen über dem Dorfweg nachts: feste Plätze je `FLY_GAP` Pixel (aus x per Hash), Anzahl wächst mit der Nacht. */
export const FLY_GAP = 34;
export function pathFlies(x0: number, x1: number, night: number, t: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  if (night < 0.25) return out;
  const vis = (night - 0.25) / 0.75;
  for (let gx = Math.floor(x0 / FLY_GAP) * FLY_GAP; gx < x1; gx += FLY_GAP) {
    const h = hash(gx);
    if (h > vis * 0.8) continue; // nicht über jedem Platz eins
    const p = h * 40;
    const x = gx + FLY_GAP * 0.5 + Math.sin(t * 0.35 + p) * 12 + Math.sin(t * 0.9 + p * 2) * 3;
    const y = -6 - hash(gx + 7) * 16 + Math.sin(t * 0.6 + p) * 4;
    const a = vis * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.3 + p * 3))); // langsames An- und Abschwellen
    if (a > 0.04) out.push([x, y, a]);
  }
  return out;
}

function hash(n: number): number {
  let h = Math.imul(n | 0, 0x9e3779b1) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return ((h >>> 0) % 10007) / 10007;
}
