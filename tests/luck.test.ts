import { describe, expect, it } from 'vitest';
import { DON_CHANCE, donEligible, gridWinner, losCooldown, MAX_TICKETS, rollTicketPrize, scalePayout, TICKET_PRIZES, ticketGrid, TICKET_SYMS } from '../src/data/luck';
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
  });
  it('Los-Fach hat eine Pause zwischen zwei Losen', () => {
    expect(losCooldown(0)).toBe(Infinity);
    expect(losCooldown(8)).toBeGreaterThanOrEqual(180);
  });
  it('Stern-Paar am Automaten gibt ein Rubbellos', () => {
    expect(prizeFor(['star', 'star', 'ore']).prize.kind).toBe('ticket');
  });
  it('Freischaltung: Lose ab 38 m, Doppelt oder nichts ab 60 m', () => {
    const s = newState();
    s.totals.maxDepth = 37;
    expect(UNLOCK_BY_ID.rubbel.when(s)).toBe(false);
    s.totals.maxDepth = 38;
    expect(UNLOCK_BY_ID.rubbel.when(s)).toBe(true);
    expect(UNLOCK_BY_ID.doppelt.when(s)).toBe(false);
    s.totals.maxDepth = 60;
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
