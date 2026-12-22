// Runde 45 (Wunsch der Person: die Zeit nach dem Weltenbruch soll länger tragen). Was es nur nach einem Weltenbruch gibt:
// 1. Urkristall-Drusen: seltene Blöcke im Feld, geben Urstaub; URSTAUB davon wachsen zu einem Urkristall.
// 2. Welt-Ziele: vier Ziele je Welt (Runenwand in der Kristallgrotte). Jedes gibt sofort Urkristalle, alle vier
//    zusammen ein Weltsiegel (für immer mehr Urkristalle je Weltenbruch). Von Welt zu Welt etwas schwerer.
// Rein und testbar. Der Bot bricht nie eine Welt, für ihn ändert sich nichts. Welt-Teil: world/drusen.ts.
import type { GameState } from '../state';
import { kernsHere, weltArt } from './weltfx';

/** So viel Urstaub wächst zu einem Urkristall. */
export const URSTAUB = 10;
/** Drusen ab dieser Tiefe; Chance je neuem Feld, ab DRUSE_TWO m eine zweite Chance. */
export const DRUSE_DEPTH = 60;
export const DRUSE_CHANCE = 0.55;
export const DRUSE_TWO = 200;

/** Wie viele Drusen stecken in einem frischen Feld, dessen Boden auf `depth` m liegt? */
export function rollDrusen(s: Pick<GameState, 'welt'>, depth: number, rnd: () => number): number {
  if (!(s.welt?.n > 0) || depth < DRUSE_DEPTH) return 0;
  return (rnd() < DRUSE_CHANCE ? 1 : 0) + (depth >= DRUSE_TWO && rnd() < DRUSE_CHANCE ? 1 : 0);
}
/** Urstaub einer Druse: tiefer = mehr. */
export const druseStaub = (s: Pick<GameState, 'welt'>, depth: number) =>
  (1 + Math.floor(Math.max(0, depth) / 100)) * (weltArt(s)?.staub ?? 1);

/** Druse gefunden: Urstaub dazu, volle Portionen werden zu Urkristallen. */
export function takeDruse(s: GameState, depth: number): { staub: number; kristall: number } {
  const w = s.welt, staub = druseStaub(s, depth);
  w.drusen++; w.drusenAll++;
  w.staub += staub;
  const kristall = Math.floor(w.staub / URSTAUB);
  w.staub -= kristall * URSTAUB;
  w.kristall += kristall; w.total += kristall;
  return { staub, kristall };
}

export interface WeltZiel { id: string; rune: 'hacke' | 'druse' | 'kern' | 'monster' | 'pack' | 'nest' | 'krone'; text: string; goal: number; have: number; reward: number; done: boolean }

/** Zähler, die nie zurückgesetzt werden: je Welt zählt der Zuwachs seit dem Start der Welt. */
const COUNTERS: Record<string, (s: GameState) => number> = {
  kills: s => s.monster?.kills || 0,
  packs: s => s.packsOpened || 0,
  nests: s => s.monster?.nests || 0,
  bosses: s => s.monster?.bosses || 0,
};
/** Das vierte Ziel wechselt von Welt zu Welt. */
const WECHSEL: { id: string; rune: WeltZiel['rune']; goal: number; text: (n: number) => string }[] = [
  { id: 'kills', rune: 'monster', goal: 250, text: n => `Besiege ${n} Monster` },
  { id: 'packs', rune: 'pack', goal: 200, text: n => `Öffne ${n} Packs` },
  { id: 'nests', rune: 'nest', goal: 20, text: n => `Räume ${n} Monsternester aus` },
  { id: 'bosses', rune: 'krone', goal: 6, text: n => `Besiege ${n} Bosse` },
];

/** Neue Welt: Zählerstände merken (auch für Stände, deren Weltenbruch vor diesem Update war). */
export function syncWelt(s: GameState) {
  const w = s.welt;
  if (!w || w.n <= 0 || w.snapN === w.n) return;
  w.snapN = w.n;
  w.done = {};
  w.drusen = 0;
  w.snap = Object.fromEntries(Object.entries(COUNTERS).map(([k, f]) => [k, f(s)]));
}

export function weltZiele(s: GameState): WeltZiel[] {
  const w = s.welt, n = w?.n || 0;
  if (n <= 0) return [];
  const fresh = w.snapN === n;
  const rew = (base: number) => Math.round(base * (1 + 0.25 * (n - 1)));
  const c = WECHSEL[(n - 1) % WECHSEL.length];
  const cg = Math.round(c.goal * (1 + 0.1 * Math.min(10, n - 1)));
  const tief = Math.min(340, 250 + 10 * (n - 1));
  const kerne = Math.min(8, 6 + Math.floor((n - 1) / 3));
  const drusen = Math.min(60, 25 + 5 * (n - 1));
  const list: Omit<WeltZiel, 'done'>[] = [
    { id: 'drusen', rune: 'druse', text: `Finde ${drusen} Urkristall-Drusen`, goal: drusen, have: fresh ? w.drusen : 0, reward: rew(2) },
    { id: 'tiefe', rune: 'hacke', text: `Grabe bis ${tief} m`, goal: tief, have: Math.max(s.kern?.best || 0, s.run?.maxDepth || 0), reward: rew(3) },
    { id: 'wechsel', rune: c.rune, text: c.text(cg), goal: cg, have: fresh ? COUNTERS[c.id](s) - (w.snap[c.id] || 0) : 0, reward: rew(2) },
    { id: 'kerne', rune: 'kern', text: `Schaffe ${kerne} Kernbrüche`, goal: kerne, have: kernsHere(s), reward: rew(3) },
  ];
  return list.map(z => ({ ...z, have: Math.max(0, Math.min(z.goal, Math.floor(z.have))), done: fresh && !!w.done[z.id] }));
}

/** Geschaffte Ziele auszahlen (von selbst, nichts abzuholen). `siegel` = damit sind alle vier dieser Welt geschafft. */
export function claimWeltZiele(s: GameState): { ziele: WeltZiel[]; siegel: boolean } {
  syncWelt(s);
  const w = s.welt, all = weltZiele(s);
  const ziele = all.filter(z => !z.done && z.have >= z.goal);
  for (const z of ziele) { w.done[z.id] = 1; w.kristall += z.reward; w.total += z.reward; }
  const siegel = ziele.length > 0 && all.every(z => w.done[z.id]);
  if (siegel) w.seals++;
  return { ziele, siegel };
}
