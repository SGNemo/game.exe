// Münzstufen (Runde 11, Wunsch der Person): große Erz-Zahlen springen alle 1 Mio wieder auf 1, mit eigenem Icon
// und eigener Farbe: Erz → Bronze → Silber → Gold → Platin → Edelsteine → Kristall → Sterne → Kosmos.
// NUR Anzeige: das Erz im Spielstand bleibt eine einzige Zahl (Wirtschaft und alte Spielstände bleiben gleich).
// 1 Bronze = 1 Mio Erz, 1 Silber = 1 Mio Bronze usw.
import { fmt } from './format';

export interface CoinTier {
  name: string;
  /** Hauptfarbe (Text, Glanz) */
  color: string;
  /** Form des Pixel-Icons (ui/coinart.ts) */
  shape: 'ore' | 'coin' | 'gem' | 'crystal' | 'star' | 'orb';
  /** 4 Töne fürs Icon: Umriss, dunkel, mittel, hell */
  pal: [string, string, string, string];
}

/** Faktor zwischen zwei Stufen. */
export const COIN_STEP = 1e6;

export const COIN_TIERS: CoinTier[] = [
  { name: 'Erz', color: '#ffd166', shape: 'ore', pal: ['#1a1024', '#6a5a7a', '#9a8aa8', '#ffd166'] },
  { name: 'Bronze', color: '#e09a5a', shape: 'coin', pal: ['#2a1408', '#7a4418', '#c0743a', '#f4b47a'] },
  { name: 'Silber', color: '#d8e2f0', shape: 'coin', pal: ['#161a24', '#5e6a7e', '#a8b4c8', '#f4f8ff'] },
  { name: 'Gold', color: '#ffd34d', shape: 'coin', pal: ['#2a1a04', '#a8700c', '#f0b828', '#fff0a0'] },
  { name: 'Platin', color: '#a8f0ff', shape: 'coin', pal: ['#0c1a24', '#4a8aa0', '#9ad8ec', '#ffffff'] },
  { name: 'Smaragd', color: '#5af08a', shape: 'gem', pal: ['#04200e', '#14803a', '#3ad06a', '#c0ffd4'] },
  { name: 'Rubin', color: '#ff5a74', shape: 'gem', pal: ['#280410', '#a01430', '#ec3a5a', '#ffc0cc'] },
  { name: 'Saphir', color: '#5a9aff', shape: 'gem', pal: ['#060e2a', '#1a3aa8', '#3a7af0', '#c0d8ff'] },
  { name: 'Amethyst', color: '#c77dff', shape: 'gem', pal: ['#18062a', '#6a24a8', '#a85af0', '#ecd0ff'] },
  { name: 'Kristall', color: '#7ef0ff', shape: 'crystal', pal: ['#061e24', '#2a90a8', '#6ae0f4', '#ffffff'] },
  { name: 'Sternen', color: '#fff3a8', shape: 'star', pal: ['#2a2008', '#c0a020', '#ffe060', '#ffffff'] },
  { name: 'Kosmos', color: '#ff8af0', shape: 'orb', pal: ['#14062a', '#5a2aa8', '#e05ae0', '#a0fff4'] },
];

const LOG_STEP = Math.log10(COIN_STEP);

/** Münzstufen in der Anzeige an? (Einstellungen → Anzeige; Standard: an) */
let enabled = true;
try { enabled = typeof localStorage === 'undefined' || localStorage.getItem('kb-coins') !== '0'; } catch { /* egal */ }
export function coinsEnabled(): boolean { return enabled; }
export function setCoinsEnabled(on: boolean) {
  enabled = on;
  try { localStorage.setItem('kb-coins', on ? '1' : '0'); } catch { /* egal */ }
}

/** Stufe einer Erz-Menge (0 = normales Erz). Ignoriert die Einstellung. */
export function coinTierOf(n: number): number {
  if (!(n >= COIN_STEP)) return 0; // auch NaN
  if (!isFinite(n)) return COIN_TIERS.length - 1;
  // kleines Plus gegen Rundungsfehler (1e12 soll sicher Silber sein)
  return Math.min(COIN_TIERS.length - 1, Math.floor(Math.log10(n) / LOG_STEP + 1e-9));
}

/** Stufe und Wert in dieser Stufe, so wie die Anzeige es zeigt (Einstellung beachtet). */
export function coinSplit(n: number): { t: number; v: number } {
  if (!enabled || n < 0) return { t: 0, v: n };
  const t = coinTierOf(n);
  return { t, v: t ? n / Math.pow(COIN_STEP, t) : n };
}

/** Nur die Zahl in ihrer Stufe, z. B. 4,06e17 → "406K" (Stufe Silber). Icon/Farbe kommen extra. */
export function fmtCoin(n: number): string {
  return fmt(coinSplit(n).v);
}

/**
 * Erz als Text für Stellen ohne Icon: "406K Silber-Erz" (unter 1 Mio wie bisher "406K Erz").
 * word = was dahinter steht ("Erz", "Erz-Wert").
 */
export function oreTxt(n: number, word = 'Erz'): string {
  const { t, v } = coinSplit(n);
  return t ? `${fmt(v)} ${COIN_TIERS[t].name}-${word}` : `${fmt(v)} ${word}`;
}

/** Name der Stufe einer Erz-Menge ("Erz", "Bronze", …). */
export function coinName(n: number): string {
  return COIN_TIERS[coinSplit(n).t].name;
}
