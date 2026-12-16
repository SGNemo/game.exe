import { describe, expect, it } from 'vitest';
import { milestones, msCrossed, msNext, msProgress, msRank, isCrown, placeGlanz, OPEN_STEPS } from '../src/data/upmilestones';
import { UPGRADES } from '../src/data/upgrades';

describe('Upgrade-Meilensteine', () => {
  it('begrenzte Upgrades: Drittel, zwei Drittel, Krone', () => {
    expect(milestones(12)).toEqual([4, 8, 12]);
    expect(milestones(3)).toEqual([1, 2, 3]);
    expect(milestones(2)).toEqual([2]);
    expect(milestones(1)).toEqual([1]);
    expect(milestones(undefined)).toEqual(OPEN_STEPS);
  });
  it('Rang, nächster Schritt, Fortschritt', () => {
    expect(msRank(0, 12)).toBe(0);
    expect(msRank(8, 12)).toBe(2);
    expect(isCrown(msRank(12, 12), 12)).toBe(true);
    expect(isCrown(3, undefined)).toBe(false);
    expect(msNext(5, 12)).toEqual({ from: 4, to: 8 });
    expect(msNext(12, 12)).toBeNull();
    expect(msProgress(6, 12)).toBeCloseTo(0.5);
    expect(msRank(30, undefined)).toBe(2);
  });
  it('Kauf über mehrere Meilensteine meldet alle', () => {
    expect(msCrossed(9, 26, undefined)).toEqual([10, 25]);
    expect(msCrossed(10, 11, undefined)).toEqual([]);
  });
  it('jedes Upgrade hat steigende Meilensteine', () => {
    for (const u of UPGRADES) {
      const m = milestones(u.max);
      expect(m.length).toBeGreaterThan(0);
      for (let i = 1; i < m.length; i++) expect(m[i]).toBeGreaterThan(m[i - 1]);
      if (u.max !== undefined) expect(m[m.length - 1]).toBe(u.max);
    }
  });
  it('Glanz eines Ortes 0..5', () => {
    expect(placeGlanz([])).toBe(0);
    expect(placeGlanz([{ lvl: 0, max: 10 }])).toBe(0);
    expect(placeGlanz([{ lvl: 10, max: 10 }])).toBe(5);
    expect(placeGlanz([{ lvl: 100, max: undefined }, { lvl: 0, max: 9 }])).toBeGreaterThanOrEqual(2);
  });
});
