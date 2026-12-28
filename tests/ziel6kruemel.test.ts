import { describe, expect, it } from 'vitest';
import { GOALS } from '../src/data/progress';
import { levelCap, nextCapDepth, UPGRADE_BY_ID } from '../src/data/upgrades';
import { newState } from '../src/state';

describe('Ziel „Habe 6 Krümel“', () => {
  const g = GOALS.find(x => x.text === 'Habe 6 Krümel')!;
  const more = UPGRADE_BY_ID.more;
  it('6 Krümel gibt es ab Start ohne ▲-Preis (Runde 25, erster Eindruck)', () => {
    const s = newState();
    s.run.maxDepth = 0;
    expect(levelCap(more, 0)).toBe(6);
    expect(nextCapDepth(more, 5)).toBe(0);
    expect(g.lock?.(s) ?? null).toBeNull();
  });
  it('ab der 7. Stufe bleibt die Tiefen-Grenze wie bisher', () => {
    expect(levelCap(more, 2)).toBe(6);
    expect(levelCap(more, 6)).toBe(7);
    expect(nextCapDepth(more, 6)).toBe(6);
  });
});
