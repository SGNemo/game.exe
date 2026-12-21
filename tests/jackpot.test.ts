import { describe, expect, it } from 'vitest';
import { goldDice, GOLD_TRIPLE, POT_BASE, POT_CAP, potAdd, potSec, potTake, potTime, POT_PER_MIN } from '../src/data/jackpot';
import { dicePrize } from '../src/data/wuerfel';
import type { GameState } from '../src/state';

const st = (pot?: number) => ({ gamble: { pot } }) as unknown as GameState;

describe('Jackpot-Topf (Runde 43b)', () => {
  it('startet beim Startwert, wächst gedeckelt und fällt nie unter den Start', () => {
    const s = st();
    expect(potSec(s)).toBe(POT_BASE);
    potAdd(s, 100);
    expect(potSec(s)).toBe(POT_BASE + 100);
    potAdd(s, 1e9);
    expect(potSec(s)).toBe(POT_CAP);
    const half = potTake(s, 0.5);
    expect(half).toBe(POT_CAP / 2);
    expect(potSec(s)).toBe(POT_CAP / 2);
    const all = potTake(s, 1);
    expect(all).toBe(POT_CAP / 2);
    expect(potSec(s)).toBe(POT_BASE);
  });
  it('wächst mit der Zeit', () => {
    const s = st();
    potTime(s, 600);
    expect(potSec(s)).toBeCloseTo(POT_BASE + 10 * POT_PER_MIN);
  });
  it('Goldwurf: immer mindestens ein Pasch, nie verloren', () => {
    let seed = 7, triples = 0;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 3000; i++) {
      const d = goldDice(r);
      expect(d[0]).toBe(d[1]);
      for (const v of d) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(6); }
      const k = dicePrize(d).kind;
      expect(['pasch', 'drilling', 'sechser']).toContain(k);
      if (d[2] === d[0]) triples++;
    }
    expect(triples / 3000).toBeGreaterThan(GOLD_TRIPLE - 0.05);
    expect(triples / 3000).toBeLessThan(GOLD_TRIPLE + 0.05);
  });
});

describe('Gewinn-Leiter und Sachpreise (43c)', () => {
  it('Leiter gibt nur Bonus, nie weniger', async () => {
    const { LADDER, ladderBonus } = await import('../src/data/jackpot');
    expect(ladderBonus(100, 0)).toBe(0);
    expect(ladderBonus(100, 1)).toBe(50);
    expect(ladderBonus(100, LADDER.length - 1)).toBe(400);
    expect(ladderBonus(100, 99)).toBe(400);
    for (let i = 1; i < LADDER.length; i++) expect(LADDER[i]).toBeGreaterThan(LADDER[i - 1]);
  });
  it('voller Topf: erst Goldkrümel, dann Mythen-Pack', async () => {
    const { potPrize } = await import('../src/data/jackpot');
    expect(potPrize(false)).toBe('skin');
    expect(potPrize(true)).toBe('myth');
  });
});
