import { describe, it, expect } from 'vitest';
import { seamProfile, SEAM_GAP, SEAM_UP, SEAM_DOWN } from '../src/world/boardhall';

describe('Saum Feld → Brett-Halle (Runde 30)', () => {
  it('ist unregelmäßig und bleibt im Bild-Rahmen', () => {
    const tops = new Set<number>();
    for (let x = 0; x < 2000; x += 2) {
      const p = seamProfile(x, 500);
      tops.add(p.top);
      expect(p.top).toBeGreaterThanOrEqual(0); expect(p.top).toBeLessThan(SEAM_UP);
      expect(p.bot).toBeLessThan(SEAM_DOWN);
    }
    expect(tops.size).toBeGreaterThan(4);
  });
  it('lässt die Mitte über dem Trichter frei', () => {
    for (let d = 0; d <= SEAM_GAP; d += 2) expect(seamProfile(1000 + d, d)).toEqual({ top: 0, bot: 0 });
  });
});
