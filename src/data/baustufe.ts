/**
 * Runde 52b (Wunsch der Person: „die Häuser sollen sich richtig upgraden, gesamt anders aussehen … ein bisschen wie
 * Clash of Clans, nur nicht so extrem“): jedes Gebäude mit Ausbau-Stufen hat drei Bild-Stufen.
 *   I   = kleinere, schlichte Fassung (Sheet `env_detail` bzw. `env_wide`, 48x40),
 *   II  = große Fassung mit Steinsockel (`env_grand`, 64x56, das frühere Standard-Bild),
 *   III = Pracht-Fassung (`env_pracht`, 64x72): Türmchen, Laternenpfahl, großes Ding, das zeigt, was es tut.
 * Nur Optik, rein (ohne DOM), Test `tests/baustufe52.test.ts`. Bilder aus `tools/sprites_pracht52.py`.
 */

/** Gebäude, die mit ihrer Stufe das Aussehen wechseln (alle haben eine Fassung in jedem der drei Sheets). */
export const BAU_STUFEN = [
  'storehouse', 'bakery', 'belltower', 'library', 'windmill', 'bank', 'cardshop', 'observatory', 'greenhouse',
  'wishwell', 'townhall',
] as const;

/** Anteil der Höchststufe, ab dem Stufe II bzw. III gezeigt wird. */
export const STUFE_II = 0.35;
export const STUFE_III = 0.75;

/** Bild-Stufe 1–3 aus Stufe und Höchststufe. Stufe 1 bleibt immer I, die Höchststufe ist immer III. */
export function bauStufe(lvl: number, max: number): 1 | 2 | 3 {
  if (max <= 1) return lvl >= 1 ? 3 : 1;
  if (lvl >= Math.max(2, Math.ceil(max * STUFE_III))) return 3;
  if (lvl >= Math.max(2, Math.ceil(max * STUFE_II))) return 2;
  return 1;
}

/** Ab welcher Stufe die nächste Bild-Stufe kommt (für die Vorschau), oder 0 wenn schon III. */
export function naechsteBauStufe(lvl: number, max: number): number {
  const now = bauStufe(lvl, max);
  if (now === 3) return 0;
  for (let l = lvl + 1; l <= max; l++) if (bauStufe(l, max) > now) return l;
  return 0;
}

export const STUFE_NAME = ['', 'I', 'II', 'III'] as const;
