import { describe, expect, it } from 'vitest';
import { frameAt } from '../src/assets';

describe('frameAt', () => {
  it('liefert auch bei negativer Zeit ein gültiges Bild (sonst blinken Gebäude links vom Schacht)', () => {
    for (let t = -50; t < 50; t += 0.37) {
      const f = frameAt(t, 2, 4);
      expect(Number.isInteger(f)).toBe(true);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(4);
    }
  });
  it('zählt bei positiver Zeit normal weiter', () => {
    expect([0, 0.5, 1, 1.5, 2].map(t => frameAt(t, 2, 4))).toEqual([0, 1, 2, 3, 0]);
  });
});
