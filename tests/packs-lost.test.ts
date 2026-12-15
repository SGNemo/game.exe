// Fehler "Packs sind lost": vor der Freischaltung kamen über Splitter heimlich Packs, aber der Pack-Knopf fehlte
import { describe, expect, it } from 'vitest';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { isUnlocked } = await import('../src/data/unlocks');

describe('Packs vor der Freischaltung', () => {
  it('keine Splitter und keine Splitter-Packs vor der Freischaltung', () => {
    const g = new Game(newState());
    expect(isUnlocked(g.s, 'packs')).toBe(false);
    g.addShards(50, 0, 0);
    expect(g.s.shards).toBe(0);
    g.s.shards = 1e6; // alter Spielstand mit gesammelten Splittern
    for (let i = 0; i < 30; i++) g.update(1 / 30);
    expect(g.s.packs).toBe(0);
  });
  it('nach der Freischaltung werden Splitter wieder zu Packs', () => {
    const g = new Game(newState());
    g.s.unlocked.packs = 1;
    g.s.shards = 1e6;
    for (let i = 0; i < 30; i++) g.update(1 / 30);
    expect(g.s.packs).toBeGreaterThan(0);
  });
});

describe('Ziele mit Packs', async () => {
  const { GOALS } = await import('../src/data/progress');
  const { PACKS_DEPTH } = await import('../src/data/unlocks');
  it('vor dem 20-m-Ziel gibt es weder Pack-Ziele noch Packs oder Splitter als Belohnung', () => {
    const i20 = GOALS.findIndex(g => g.text === `Grabe ${PACKS_DEPTH} m tief`);
    expect(i20).toBeGreaterThan(0);
    for (const g of GOALS.slice(0, i20)) {
      expect(g.text).not.toMatch(/Pack/);
      expect(g.reward.packs ?? 0).toBe(0);
      expect(g.reward.shards ?? 0).toBe(0);
    }
  });
});
