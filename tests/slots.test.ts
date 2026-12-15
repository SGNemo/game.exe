import { describe, expect, it } from 'vitest';
import { nudge, prizeFor } from '../src/data/plinko';
import { countSym, EXTRA_LINE_PAY, freeSpinsFor, LINES, lineWins, linesFor, rollGrid, scatterHit, sideLinePrize, spinCostMult, type SlotGrid } from '../src/data/slots';

describe('Großer Automat', () => {
  it('Linien je Ausbau-Stufe', () => {
    expect(linesFor(0)).toBe(1);
    expect(linesFor(1)).toBe(3);
    expect(linesFor(2)).toBe(5);
    expect(linesFor(4)).toBe(LINES.length);
    expect(spinCostMult(0)).toBe(1);
    expect(spinCostMult(2)).toBeGreaterThan(spinCostMult(1));
  });
  it('beste Linie zahlt voll, Mitte zuerst bei Gleichstand', () => {
    const g: SlotGrid = [['ball', 'ball', 'ore'], ['ore', 'ore', 'shard'], ['seven', 'seven', 'seven']];
    const w = lineWins(g, 3);
    expect(w[0].line).toBe(2); // 777 unten ist der beste Gewinn
    expect(w[0].full).toBe(true);
    expect(w.filter(x => x.full)).toHaveLength(1);
    expect(lineWins(g, 1).map(x => x.line)).toEqual([0]);
    expect(lineWins(g, 1)[0].prize).toEqual(prizeFor(['ore', 'ore', 'shard']).prize);
  });
  it('Bonus-Runde nur ab Stufe 3 und nicht in Freispielen', () => {
    const g: SlotGrid = [['star', 'ore', 'ball'], ['ore', 'star', 'ball'], ['ball', 'ore', 'star']];
    expect(countSym(g, 'star')).toBe(3);
    expect(scatterHit(g, 2, false)).toBe(false);
    expect(scatterHit(g, 3, false)).toBe(true);
    expect(scatterHit(g, 3, true)).toBe(false);
    expect(freeSpinsFor(4)).toBeGreaterThan(freeSpinsFor(3));
  });
  it('Nebenlinien geben keine ganzen Packs', () => {
    expect(sideLinePrize({ kind: 'pack', n: 1 }).kind).toBe('shards');
    expect(sideLinePrize({ kind: 'ticket', n: 1 }).kind).toBe('shards');
    expect(EXTRA_LINE_PAY).toBeLessThanOrEqual(0.5);
  });
  it('Wert je Dreh wächst gedeckelt (5 Linien unter 3× einer Linie)', () => {
    // grober Wert: Stufe 0 = 1 Punkt, Paar 1, Drilling 4
    let one = 0, five = 0, bonus = 0;
    let seed = 7;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const N = 20000;
    for (let i = 0; i < N; i++) {
      const g = rollGrid(nudge(5), r);
      const v = (t: number) => (t >= 2 ? 4 : t);
      one += lineWins(g, 1).reduce((a, w) => a + v(w.tier) * (w.full ? 1 : EXTRA_LINE_PAY), 0);
      five += lineWins(g, 5).reduce((a, w) => a + v(w.tier) * (w.full ? 1 : EXTRA_LINE_PAY), 0);
      if (scatterHit(g, 3, false)) bonus++;
    }
    expect(five / one).toBeLessThan(3);
    expect(bonus / N).toBeLessThan(0.08);
  });
});
