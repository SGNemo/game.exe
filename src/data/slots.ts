// Runde 11: Ausbau des Glücksautomaten (Wunsch der Person: "1×3er Walze zu wenig und unwichtig, mehr Fokus,
// nicht von Anfang an frei"). Rein und testbar, die Welt-Seite steht in src/world/plinko.ts.
//
// Stufen (Upgrade "Automat-Ausbau", erst ab Spieler-Level SHOP_LEVEL und Tiefe):
//   1: großer Automat mit drei Reihen, 3 Gewinnlinien
//   2: + 2 schräge Linien = 5 Gewinnlinien
//   3: Bonus-Runde: 3 Sterne irgendwo = Freispiele mit doppeltem Gewinn
//   4: mehr Freispiele, dreifacher Gewinn
//
// Balancing: Die beste Linie zahlt voll, jede weitere Gewinnlinie nur EXTRA_LINE_PAY. Ein Dreh von Hand
// kostet mit mehr Linien etwas mehr (spinCostMult). Freispiele bringen keine neuen Freispiele.
import { prizeFor, rollReels, type Prize, type Sym } from './plinko';

/** Feld des großen Automaten: grid[Reihe][Walze], Reihe 0 = oben, 1 = Mitte, 2 = unten. */
export type SlotGrid = Sym[][];

/** Gewinnlinien als Reihe je Walze. */
export const LINES: { name: string; rows: [number, number, number] }[] = [
  { name: 'Mitte', rows: [1, 1, 1] },
  { name: 'Oben', rows: [0, 0, 0] },
  { name: 'Unten', rows: [2, 2, 2] },
  { name: 'Schräg runter', rows: [0, 1, 2] },
  { name: 'Schräg hoch', rows: [2, 1, 0] },
];
export const SLOT_BUILD_MAX = 4;
/** So viele Gewinnlinien je Ausbau-Stufe. */
export const linesFor = (l: number) => l <= 0 ? 1 : l === 1 ? 3 : 5;
/** Weitere Gewinnlinien (nicht die beste) zahlen nur diesen Anteil. */
export const EXTRA_LINE_PAY = 0.35;
/** Ein Dreh von Hand kostet mit mehr Linien mehr. */
export const spinCostMult = (l: number) => 1 + 0.25 * (linesFor(l) - 1);
/** Bonus-Runde ab Stufe 3: so viele Sterne irgendwo im Feld lösen sie aus. */
export const SCATTER_NEED = 3;
export const freeSpinsFor = (l: number) => l >= 4 ? 6 : l >= 3 ? 4 : 0;
export const freeSpinMult = (l: number) => l >= 4 ? 3 : 2;

/** Drei Reihen, jede wie die alte Walzen-Reihe (gleiche Glücks-Walzen-Regel). */
export function rollGrid(luck: number, r: () => number = Math.random): SlotGrid {
  const rows = [rollReels(luck, r), rollReels(luck, r), rollReels(luck, r)];
  return rows.map(x => [...x]);
}
export function lineSyms(grid: SlotGrid, line: number): Sym[] {
  const rows = LINES[line].rows;
  return [grid[rows[0]][0], grid[rows[1]][1], grid[rows[2]][2]];
}

export interface LineWin { line: number; syms: Sym[]; prize: Prize; tier: number; full: boolean }
/**
 * Alle Gewinnlinien mit Gewinn, beste zuerst (höchste Stufe, bei Gleichstand die mittlere Linie).
 * Die erste zahlt voll (full), alle weiteren nur EXTRA_LINE_PAY.
 */
export function lineWins(grid: SlotGrid, nLines: number): LineWin[] {
  const out: LineWin[] = [];
  for (let i = 0; i < Math.min(nLines, LINES.length); i++) {
    const syms = lineSyms(grid, i);
    const { prize, tier } = prizeFor(syms);
    if (tier > 0) out.push({ line: i, syms, prize, tier, full: false });
  }
  out.sort((a, b) => b.tier - a.tier || a.line - b.line);
  if (out.length) out[0].full = true;
  return out;
}

/** Wie oft ein Symbol im ganzen Feld steht. */
export function countSym(grid: SlotGrid, sym: Sym): number {
  let n = 0;
  for (const row of grid) for (const s of row) if (s === sym) n++;
  return n;
}

/** Löst das Feld eine Bonus-Runde aus? (nur ab Stufe 3, nicht während Freispielen) */
export function scatterHit(grid: SlotGrid, build: number, inFree: boolean): boolean {
  return !inFree && freeSpinsFor(build) > 0 && countSym(grid, 'star') >= SCATTER_NEED;
}

/** Welcher Zusatz-Gewinn auf einer Nebenlinie ausgezahlt wird (Packs und Lose werden zu Splittern). */
export function sideLinePrize(p: Prize): Prize {
  if (p.kind === 'pack') return { kind: 'shards', packFrac: 0.5 };
  // keine Los-Flut: Lose gibt es nur auf der besten Linie
  if (p.kind === 'ticket') return { kind: 'shards', packFrac: 0.1 };
  return p;
}
