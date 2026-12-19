import { describe, it, expect } from 'vitest';
import { planUnder } from '../src/world/underrock';

describe('Fels unter der Brett-Halle (Runde 29)', () => {
  const hall = { x: 760, y: 0, w: 900, h: 420 };
  const p = planUnder(2420, 1240, hall, 0x5eed);
  it('legt Schichten, Kristalle und Grotten an', () => {
    expect(p.strata.length).toBeGreaterThan(5);
    expect(p.crystals.length).toBeGreaterThan(10);
    expect(p.grottos.length).toBeGreaterThanOrEqual(2);
  });
  it('nichts liegt in der Halle', () => {
    for (const c of p.crystals) expect(c.x > hall.x - 30 && c.x < hall.x + hall.w + 30 && c.y < hall.h + 30).toBe(false);
    for (const g of p.grottos) expect(g.x < hall.x + hall.w && g.x + g.w > hall.x && g.y < hall.h).toBe(false);
  });
  it('ist fest (gleiche Saat = gleicher Plan)', () => {
    expect(planUnder(2420, 1240, hall, 0x5eed)).toEqual(p);
  });
});
