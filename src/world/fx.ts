// Regler „Effekte“ (wenig / normal / viel): steuert Leuchten, Partikel und Bildwackeln.
// Reine Anzeige. Gespeichert wird in src/ui/display.ts (kb-fx), hier stehen nur die Faktoren.
export type FxLevel = 'low' | 'normal' | 'high';
export const FX_LEVELS: { v: FxLevel; label: string; hint: string }[] = [
  { v: 'low', label: 'Wenig', hint: 'ruhiges Bild: schwaches Leuchten, wenige Partikel, kein Wackeln' },
  { v: 'normal', label: 'Normal', hint: 'so ist das Spiel gedacht (wackelt nur bei großen Momenten)' },
  { v: 'high', label: 'Viel', hint: 'mehr Leuchten, mehr Partikel, kräftiges Wackeln' },
];
const TABLE: Record<FxLevel, { glow: number; count: number; cap: number; shake: number; shakeMin: number }> = {
  low: { glow: 0.55, count: 0.4, cap: 500, shake: 0, shakeMin: 99 },
  normal: { glow: 1, count: 1, cap: 1400, shake: 0.45, shakeMin: 6 },
  high: { glow: 1.3, count: 1.6, cap: 2200, shake: 1.2, shakeMin: 0 },
};
/** Aktuelle Faktoren: glow = Stärke aller Lichtflecken, count = Menge je Effekt, cap = höchste Partikel-Zahl, shake = Bildwackeln, shakeMin = kleinere Stöße wackeln gar nicht (Wunsch der Person: kein Dauerwackeln). */
export const FX = { level: 'normal' as FxLevel, ...TABLE.normal };
export function setFxLevel(level: FxLevel) { Object.assign(FX, TABLE[level] ?? TABLE.normal, { level: TABLE[level] ? level : 'normal' }); }
/** Anzahl für einen Effekt nach dem Regler (mindestens 1, wenn vorher mindestens 1). */
export function fxN(n: number): number { return n <= 0 ? 0 : Math.max(1, Math.round(n * FX.count)); }
