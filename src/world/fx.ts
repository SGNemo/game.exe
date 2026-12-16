// Regler „Effekte“ (wenig / normal / viel): steuert Leuchten, Partikel und Bildwackeln.
// Reine Anzeige. Gespeichert wird in src/ui/display.ts (kb-fx), hier stehen nur die Faktoren.
export type FxLevel = 'low' | 'normal' | 'high';
export const FX_LEVELS: { v: FxLevel; label: string; hint: string }[] = [
  { v: 'low', label: 'Wenig', hint: 'ruhiges Bild: schwaches Leuchten, wenige Partikel, fast kein Wackeln' },
  { v: 'normal', label: 'Normal', hint: 'so ist das Spiel gedacht' },
  { v: 'high', label: 'Viel', hint: 'mehr Leuchten, mehr Partikel, kräftiges Wackeln' },
];
const TABLE: Record<FxLevel, { glow: number; count: number; cap: number; shake: number }> = {
  low: { glow: 0.55, count: 0.4, cap: 500, shake: 0.2 },
  normal: { glow: 1, count: 1, cap: 1400, shake: 1 },
  high: { glow: 1.3, count: 1.6, cap: 2200, shake: 1.5 },
};
/** Aktuelle Faktoren: glow = Stärke aller Lichtflecken, count = Menge je Effekt, cap = höchste Partikel-Zahl, shake = Bildwackeln. */
export const FX = { level: 'normal' as FxLevel, ...TABLE.normal };
export function setFxLevel(level: FxLevel) { Object.assign(FX, TABLE[level] ?? TABLE.normal, { level: TABLE[level] ? level : 'normal' }); }
/** Anzahl für einen Effekt nach dem Regler (mindestens 1, wenn vorher mindestens 1). */
export function fxN(n: number): number { return n <= 0 ? 0 : Math.max(1, Math.round(n * FX.count)); }
