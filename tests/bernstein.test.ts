import { describe, it, expect } from 'vitest';
import { amberPlan } from '../src/world/arealdetail';

describe('Bernstein-Areal (Rückwand-Details)', () => {
  const inside = (x: number, y: number) => x >= 0 && x < 200 && y >= 0 && y < 400;
  it('ist fest je Saat und liegt ganz in der Höhle', () => {
    const a = amberPlan(1000, 400, inside, 42), b = amberPlan(1000, 400, inside, 42);
    expect(a).toEqual(b);
    expect(a.drops.length).toBeGreaterThan(10);
    expect(a.bands.length).toBeGreaterThan(5);
    for (const d of a.drops) {
      expect(inside(d.x - d.rx - 2, d.y - d.ry - 2) && inside(d.x + d.rx + 2, d.y + d.ry + 2)).toBe(true);
    }
    expect(a.drops.some(d => d.inner > 0)).toBe(true);
  });
  it('malt nichts ohne Bernstein', () => {
    expect(amberPlan(1000, 400, () => false, 1).drops.length).toBe(0);
  });
});
