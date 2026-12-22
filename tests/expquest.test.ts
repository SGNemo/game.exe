import { describe, expect, it } from 'vitest';
import { GOALS, goalReward } from '../src/data/expedition';
import { MAX_RANK, RANKS, loadExpRank, rankOf, rankPerks } from '../src/data/expquest';

describe('Forscher-Rang', () => {
  it('Ränge steigen streng', () => {
    for (let i = 1; i < RANKS.length; i++) expect(RANKS[i].ruf).toBeGreaterThan(RANKS[i - 1].ruf);
    expect(rankOf(0)).toBe(0);
    expect(rankOf(RANKS[3].ruf)).toBe(3);
    expect(rankOf(1e9)).toBe(MAX_RANK);
  });
  it('Vorteile sind gedeckelt', () => {
    const p = rankPerks(1e12);
    expect(p.goalChance).toBeLessThanOrEqual(0.2);
    expect(p.goalMats).toBeLessThanOrEqual(1.5);
    expect(rankPerks(0).startMats).toBeNull();
  });
  it('neue Ziele haben Belohnungen', () => {
    for (const g of GOALS) expect(Object.keys(goalReward(g.id, 10)).length).toBeGreaterThan(0);
  });
});

describe('alte Spielstände', () => {
  it('offene Aufträge von früher werden anteilig als Ruf gutgeschrieben', () => {
    const e = loadExpRank({ ruf: 100, done: 4, quests: [{ kind: 'finds', need: 4, have: 3, ruf: 20 }, { kind: 'goal', need: 1, have: 0, ruf: 9 }, null, { need: 'x' }] });
    expect(e).toEqual({ ruf: 115, done: 4 });
  });
  it('kaputte Werte', () => {
    expect(loadExpRank(null)).toEqual({ ruf: 0, done: 0 });
    expect(loadExpRank({ ruf: 'x', done: -3, quests: 5 })).toEqual({ ruf: 0, done: 0 });
  });
});
