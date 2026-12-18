import { describe, expect, it } from 'vitest';
import { GOALS } from '../src/data/progress';
import { levelCap, UPGRADE_BY_ID } from '../src/data/upgrades';
import { newState } from '../src/state';

describe('Ziel „Habe 6 Krümel“', () => {
  const g = GOALS.find(x => x.text === 'Habe 6 Krümel')!;
  it('ist gesperrt, solange die 6. Stufe noch über der Tiefen-Grenze liegt (▲-Preis)', () => {
    const s = newState();
    s.run.maxDepth = 2;
    expect(levelCap(UPGRADE_BY_ID.more, 2)).toBeLessThan(6);
    expect(g.lock?.(s)).toMatch(/m Tiefe/);
    s.run.maxDepth = 5;
    expect(levelCap(UPGRADE_BY_ID.more, 5)).toBeGreaterThanOrEqual(6);
    expect(g.lock?.(s)).toBeNull();
  });
});
