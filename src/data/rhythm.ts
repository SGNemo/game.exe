// Runde 45 (Kritiker-Paket „Rhythmus ab Lauf 3“, von der Person gewählt): ab dem 3. Lauf rannte man in ~10 min bis
// 140 m und wartete dann über eine Stunde an den letzten Ebenen. Gemerkte Kraft (Karten, Kern-Baum) macht oben alles
// zu Butter, unten wächst die Härte schneller als sie. Deshalb verteilt dieser Faktor die Härte in späteren Läufen um:
// oben etwas zäher (Buckel zwischen RISE_FROM und EVEN_AT), ab EVEN_AT dafür sanfter steigend. Rein, ohne Welt.

/** Ab so vielen Kernbrüchen wirkt es (2 = ab dem 3. Lauf). */
export const RHYTHM_KERNS = 2;
/** Bis hier bleibt der Laufstart leicht. */
export const RISE_FROM = 15;
/** Größter Buckel liegt hier. */
export const PEAK_AT = 110;
/** Hier ist die Härte wie immer, darunter wächst sie sanfter. */
export const EVEN_AT = 180;
const env = (globalThis as { SIM_RH?: string }).SIM_RH?.split(',').map(Number);
/** Höhe des Buckels als Faktor. */
export const PEAK_MULT = env?.[0] ?? 100;
/** Je Meter unter EVEN_AT so viel weniger Härte-Wachstum (Faktor < 1). */
export const DEEP_EASE = env?.[1] ?? 0.985;

/** Härte-Faktor in `depth` m nach `kerns` Kernbrüchen. */
export function rhythmHp(depth: number, kerns: number): number {
  if (kerns < RHYTHM_KERNS || depth <= RISE_FROM) return 1;
  if (depth >= EVEN_AT) return Math.pow(DEEP_EASE, depth - EVEN_AT);
  const t = depth < PEAK_AT ? (depth - RISE_FROM) / (PEAK_AT - RISE_FROM) : (EVEN_AT - depth) / (EVEN_AT - PEAK_AT);
  return Math.pow(PEAK_MULT, t * t * (3 - 2 * t));
}
