/**
 * Runde 36 (Hintergrund-Bewertung: ab ~90 m bestand das Feld fast nur noch aus Gold, Bomben und Splittern):
 * Die Ding-Sonderblöcke (Gold, Bombe, Splitter, Laser, Münze) dürfen zusammen nur noch einen Teil des Felds
 * füllen. Bis SPECIAL_KNEE gilt die Chance wie gekauft, darüber nähert sich der Anteil weich SPECIAL_CAP.
 * Was weniger oft vorkommt, wirkt dafür stärker (specialBoost), so bleiben Erz, Splitter, XP und
 * Bomben-Schaden im Schnitt gleich (Tempo unverändert). Rein, ohne Importe.
 */
export const SPECIAL_KNEE = 0.06;
export const SPECIAL_CAP = 0.12;
/** Die Arten, die zusammen gedeckelt werden (Schätze/Ultra/Tiere bleiben, wie sie sind). */
export const CAPPED_SPECIALS = ['gold', 'bomb', 'shard', 'laser', 'coin'] as const;
export type CappedSpecial = (typeof CAPPED_SPECIALS)[number];

/** Sichtbarer Anteil aus der gekauften Summe der Chancen. */
export function cappedShare(raw: number): number {
  if (!(raw > SPECIAL_KNEE)) return Math.max(0, raw || 0);
  const room = SPECIAL_CAP - SPECIAL_KNEE;
  return SPECIAL_KNEE + room * (1 - Math.exp(-(raw - SPECIAL_KNEE) / room));
}
/** Faktor auf jede einzelne Chance (≤ 1). */
export function specialScale(raw: number): number { return raw > 0 ? cappedShare(raw) / raw : 1; }
/** Wie viel stärker ein einzelner Sonderblock wirkt (≥ 1), = 1 / specialScale. */
export function specialBoost(raw: number): number { return 1 / specialScale(raw); }
/** Multiplikator „×base“ (Gold ×10, Münze ×12, XP ×2) so verstärken, dass der Zuwachs im Schnitt gleich bleibt. */
export function boosted(base: number, m: number): number { return 1 + (base - 1) * m; }
/** Nester wachsen mit, wenn gedeckelt wird: weniger, dafür größere Gruppen statt Raster (Faktor 1..2). */
export function nestGrow(raw: number): number { return 2 - specialScale(raw); }
/** Summe der gedeckelten Chancen. */
export function rawSpecialSum(c: Record<CappedSpecial, number>): number {
  let r = 0;
  for (const k of CAPPED_SPECIALS) r += c[k] || 0;
  return r;
}
