import { describe, expect, it } from 'vitest';
import { DON_CHANCE, donEligible, doubleWinChance, GOLD_TICKET_CHANCE, gridWinner, gridWinners, losCooldown, MAX_TICKETS, rollTicketPrize, scalePayout, TICKET_PRIZES, ticketGrid, TICKET_SYMS } from '../src/data/luck';
import { prizeFor } from '../src/data/plinko';
import { UNLOCK_BY_ID } from '../src/data/unlocks';
import { newState } from '../src/state';

describe('Rubbellose', () => {
  it('Feld: Gewinn-Symbol genau dreimal, alle anderen höchstens zweimal', () => {
    for (const win of TICKET_SYMS) for (let k = 0; k < 50; k++) {
      const g = ticketGrid(win);
      expect(g).toHaveLength(9);
      expect(g.filter(s => s === win)).toHaveLength(3);
      for (const s of TICKET_SYMS) if (s !== win) expect(g.filter(x => x === s).length).toBeLessThanOrEqual(2);
      expect(gridWinner(g)).toBe(win);
    }
  });
  it('Packs aus Losen bleiben selten (keine Pack-Flut)', () => {
    const total = TICKET_PRIZES.reduce((a, p) => a + p.weight, 0);
    const packs = TICKET_PRIZES.filter(p => p.sym === 'pack' || p.sym === 'jackpot').reduce((a, p) => a + p.weight, 0);
    expect(packs / total).toBeLessThan(0.06);
    let n = 0;
    for (let i = 0; i < 2000; i++) if (rollTicketPrize().sym === 'jackpot') n++;
    expect(n).toBeLessThan(60);
    expect(MAX_TICKETS).toBeLessThanOrEqual(20);
    // Runde 11: mit Gold-Losen im Schnitt höchstens ~0,08 Packs je Los
    const gTotal = TICKET_PRIZES.reduce((a, p) => a + p.goldWeight, 0);
    const gPacks = TICKET_PRIZES.filter(p => p.sym === 'pack' || p.sym === 'jackpot').reduce((a, p) => a + p.goldWeight, 0);
    const per = (1 - GOLD_TICKET_CHANCE) * (packs / total) * (1 + doubleWinChance(false)) + GOLD_TICKET_CHANCE * (gPacks / gTotal) * (1 + doubleWinChance(true));
    expect(per).toBeLessThan(0.08);
  });
  it('Gold-Lose und Doppel-Gewinn: zwei Drillinge auf einem Los', () => {
    const cells = ticketGrid('ore', Math.random, 'pack');
    expect(cells.length).toBe(9);
    expect(gridWinners(cells).sort()).toEqual(['ore', 'pack']);
    for (let i = 0; i < 200; i++) expect(gridWinners(ticketGrid('ball')).length).toBe(1);
  });
  it('Los-Fach hat eine Pause zwischen zwei Losen', () => {
    expect(losCooldown(0)).toBe(Infinity);
    expect(losCooldown(8)).toBeGreaterThanOrEqual(180);
  });
  it('Stern-Paar am Automaten gibt ein Rubbellos', () => {
    expect(prizeFor(['star', 'star', 'ore']).prize.kind).toBe('ticket');
  });
  it('Freischaltung: Lose ab 66 m, Doppelt oder nichts erst im 2. Lauf (Runde 51)', () => {
    const s = newState();
    s.totals.maxDepth = 65;
    expect(UNLOCK_BY_ID.rubbel.when(s)).toBe(false);
    s.totals.maxDepth = 66;
    expect(UNLOCK_BY_ID.rubbel.when(s)).toBe(true);
    expect(UNLOCK_BY_ID.doppelt.when(s)).toBe(false);
    s.kern.count = 1;
    expect(UNLOCK_BY_ID.doppelt.when(s)).toBe(false);
    s.run.maxDepth = 168;
    expect(UNLOCK_BY_ID.doppelt.when(s)).toBe(true);
  });
});

describe('Doppelt oder nichts', () => {
  it('ist fair (Erwartungswert 1) und verdoppelt alle Teile', () => {
    expect(DON_CHANCE * 2).toBeCloseTo(1);
    const p = scalePayout({ ore: 10, shards: 3, packs: 1, keys: 1, balls: { n: 5, v: 2 } }, 4);
    expect(p).toEqual({ ore: 40, shards: 12, packs: 4, keys: 4, balls: { n: 20, v: 2 } });
  });
  it('nur zählbare Gewinne', () => {
    expect(donEligible({ kind: 'ore', secs: 5 })).toBe(true);
    expect(donEligible({ kind: 'jackpot' })).toBe(false);
    expect(donEligible({ kind: 'tools', secs: 5, fever: 1 })).toBe(false);
  });
});
