import { describe, it, expect } from 'vitest';
import { HELDEN, heldDue, chainCells, nextHeld } from '../src/data/helden';
import { WORKERS } from '../src/data/cards';

describe('Runde 38: Helden-Krümel', () => {
  it('jeder Held hat Namen, Geschichte, Fähigkeit, Sätze und ein Sheet', () => {
    expect(new Set(HELDEN.map(h => h.id)).size).toBe(HELDEN.length);
    for (const h of HELDEN) {
      expect(h.name && h.title && h.story && h.skill && h.skillText).toBeTruthy();
      expect(h.says.length).toBeGreaterThan(1);
      expect(WORKERS[h.id]?.sheet).toBe(h.sheet);
    }
  });
  it('kommen über Mid bis Late verteilt, nie im Early', () => {
    expect(heldDue([], 60, 0)).toBeNull();
    expect(heldDue([], 70, 0)?.id).toBe('oma');
    expect(heldDue(['oma'], 200, 0)?.id).toBe('bruno');
    expect(heldDue(['oma', 'bruno'], 200, 0)).toBeNull();
    expect(heldDue(['oma', 'bruno'], 95, 1)?.id).toBe('pip');
    expect(heldDue(['oma', 'bruno', 'pip'], 200, 2)).toBeNull();
    expect(heldDue(['oma', 'bruno', 'pip'], 200, 3)?.id).toBe('mo');
    expect(heldDue(HELDEN.map(h => h.id), 999, 99)).toBeNull();
  });
  it('höchstens einer je neuer Tiefe, der flachste zuerst', () => {
    expect(heldDue([], 300, 5)?.id).toBe('oma');
    expect(nextHeld([], 0)?.id).toBe('oma');
  });
  it('Kette folgt verbundenen Zellen und bleibt begrenzt', () => {
    // 1×10-Reihe: 0-1-2-…; Zelle 4 ist gesperrt
    const neigh = (i: number) => [i - 1, i + 1].filter(j => j >= 0 && j < 10);
    expect(chainCells(0, 8, neigh, j => j !== 4)).toEqual([0, 1, 2, 3]);
    expect(chainCells(5, 3, neigh, () => true).length).toBe(3);
  });
});
