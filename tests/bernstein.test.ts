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

import { arealPlan, itemArt, AREAL_DETAIL_KINDS } from '../src/world/arealdetail';
describe('Areal-Arten (Rückwand-Details)', () => {
  const inside = (x: number, y: number) => x >= 0 && x < 300 && y >= 0 && y < 400;
  it.each(AREAL_DETAIL_KINDS)('%s: fester Plan, Dinge mit Umriss', kind => {
    const a = arealPlan(kind, 1000, 400, inside, 7);
    expect(a).toEqual(arealPlan(kind, 1000, 400, inside, 7));
    expect(a.items.length).toBeGreaterThan(5);
    for (const it of a.items) expect(inside(it.x - it.s - 4, it.y - it.s - 4) && inside(it.x + it.s + 4, it.y + it.s + 4)).toBe(true);
    // Nester statt Raster: Dinge liegen in Gruppen (mittlerer Abstand zum nächsten Nachbarn klein)
    const nn = a.items.map(p => Math.min(...a.items.filter(q => q !== p).map(q => Math.hypot(p.x - q.x, p.y - q.y))));
    expect(nn.filter(d => d < 18).length / nn.length).toBeGreaterThan(0.5);
    for (let v = 0; v < 3; v++) for (const s of [3, 6]) {
      const art = itemArt(kind, v, s, 0.3);
      const vals = [...art.values()];
      expect(vals.filter(c => c > 0).length).toBeGreaterThan(3);
      expect(vals).toContain(0);
      for (const k of art.keys()) { const dx = Math.floor(k / 256) - 64, dy = (k % 256) - 64; expect(Math.max(Math.abs(dx), Math.abs(dy))).toBeLessThanOrEqual(s * 2 + 3); }
    }
  });
});
