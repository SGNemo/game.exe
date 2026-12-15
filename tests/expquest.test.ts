import { describe, expect, it } from 'vitest';
import { GOALS, goalReward } from '../src/data/expedition';
import { MAX_RANK, RANKS, type Quest, loadExpRank, newExpRank, progressQuests, questKinds, rankOf, rankPerks, rollQuest } from '../src/data/expquest';

const ctx = { depth: 200, wing: true, scanner: true, goals: true };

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
    expect(p.slots).toBe(3);
    expect(p.goalMats).toBeLessThanOrEqual(1.5);
    expect(rankPerks(0).startMats).toBeNull();
  });
  it('neue Ziele haben Belohnungen', () => {
    for (const g of GOALS) expect(Object.keys(goalReward(g.id, 10)).length).toBeGreaterThan(0);
  });
});

describe('Aufträge', () => {
  it('nur machbare Aufträge', () => {
    expect(questKinds({ depth: 5, wing: false, scanner: false, goals: false })).toEqual([]);
    const k = questKinds({ depth: 30, wing: true, scanner: false, goals: false }).map(q => q.kind);
    expect(k).not.toContain('found');
    expect(k).not.toContain('goal');
    expect(questKinds({ depth: 50, wing: true, scanner: true, goals: true }).some(q => q.arg === 'bohrturm')).toBe(false);
  });
  it('keine doppelten Aufträge, wachsen gedeckelt', () => {
    const taken: Quest[] = [];
    for (let i = 0; i < 3; i++) { const q = rollQuest(ctx, 0, taken)!; taken.push(q); }
    const keys = taken.map(q => q.kind + (q.arg || ''));
    expect(new Set(keys).size).toBe(3);
    const big = rollQuest(ctx, 10000, [], () => 0.99)!;
    expect(big.need).toBeLessThanOrEqual(15);
    expect(big.ruf).toBeGreaterThan(0);
  });
  it('Fortschritt und Abschluss', () => {
    const e = newExpRank();
    e.quests.push({ kind: 'finds', need: 2, have: 0, ruf: 5, reward: {} }, { kind: 'goal', arg: 'pilz', need: 1, have: 0, ruf: 9, reward: {} });
    expect(progressQuests(e, 'goal', 'ruine')).toEqual([]);
    expect(progressQuests(e, 'finds')).toEqual([]);
    const done = progressQuests(e, 'finds');
    expect(done.length).toBe(1);
    expect(e.quests.length).toBe(1);
    expect(progressQuests(e, 'goal', 'pilz').length).toBe(1);
  });
  it('Laden fängt Unsinn ab', () => {
    expect(loadExpRank(undefined)).toEqual(newExpRank());
    const e = loadExpRank({ ruf: '12', quests: [{ kind: 'finds', need: 3, have: 1, ruf: 4 }, { need: 0 }], done: 2.7 });
    expect(e.ruf).toBe(12);
    expect(e.quests.length).toBe(1);
    expect(e.done).toBe(2);
  });
});
