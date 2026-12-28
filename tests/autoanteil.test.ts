import { describe, it, expect } from 'vitest';
import { newState } from '../src/state';
import { buyCheapestIn } from '../src/data/upgrades';

describe('Auto-Kauf mit Anteil', () => {
  it('kauft nur, wenn der Preis im erlaubten Anteil liegt', () => {
    const s = newState();
    s.ore = 1e12;
    const a = { ...s, upgrades: { ...s.upgrades } };
    expect(buyCheapestIn(a, undefined, 1)).not.toBeNull();
    const b = { ...s, ore: 1e-9, upgrades: { ...s.upgrades } };
    expect(buyCheapestIn(b, undefined, 1)).toBeNull();
    const c = { ...s, upgrades: { ...s.upgrades } };
    const before = c.ore;
    const id = buyCheapestIn(c, undefined, 0.5);
    if (id) expect(before - c.ore).toBeLessThanOrEqual(before * 0.5);
  });
});
