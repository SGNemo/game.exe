// Runde 28: Tierbabys wachsen heran (nur Optik, Freundschaft bleibt gleich).
import { describe, expect, it } from 'vitest';
import { babiesLeft, friendPoints, GROW_SEC, growProgress, newZoo, readZoo, stepGrow } from '../src/data/zoo';

describe('Tierbabys wachsen', () => {
  it('ein Baby wird nach GROW_SEC erwachsen, Freundschaft bleibt', () => {
    const z = newZoo();
    z.animals.hase = 2; z.babies.hase = 2;
    const before = friendPoints(z, 'hase');
    expect(stepGrow(z, GROW_SEC / 2)).toEqual([]);
    expect(growProgress(z, 'hase')).toBeCloseTo(0.5);
    for (let t = 0; t < GROW_SEC; t += 0.2) stepGrow(z, 0.2);
    expect(z.grown.hase).toBe(1);
    expect(babiesLeft(z, 'hase')).toBe(1);
    expect(friendPoints(z, 'hase')).toBe(before);
  });
  it('ohne Babys keine Wachs-Zeit, alte Spielstände laden', () => {
    const z = readZoo({ animals: { fuchs: 1 }, babies: { fuchs: 1 }, grown: { fuchs: 1 } });
    expect(babiesLeft(z, 'fuchs')).toBe(0);
    expect(stepGrow(z, 9999)).toEqual([]);
    expect(z.growT.fuchs).toBeUndefined();
    const old = readZoo({ animals: { maus: 1 }, babies: { maus: 1 } });
    expect(old.grown).toEqual({});
  });
});
