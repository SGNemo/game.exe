import { describe, it, expect } from 'vitest';
import { planSide, gritAt, SIDE_CHUNK, SIDE_MARGIN } from '../src/world/underrock';
import { sideFog, FOG_FAR, SIDE_DIM } from '../src/world/fog';

describe('Fels-Kulisse neben dem Feld (Runde 43)', () => {
  it('Deko bleibt mit Rand in der Kachel und überlappt nicht', () => {
    let total = 0, quiet = 0;
    for (let ci = -6; ci < 6; ci++) for (let cj = -4; cj < 6; cj++) {
      const p = planSide(ci, cj, 0x5eed);
      total += p.crystals.length;
      if (p.crystals.length <= 1 && !p.grottos.length) quiet++;
      for (const c of p.crystals) {
        expect(c.x).toBeGreaterThanOrEqual(SIDE_MARGIN); expect(c.x).toBeLessThanOrEqual(SIDE_CHUNK - SIDE_MARGIN);
        expect(c.y).toBeGreaterThanOrEqual(SIDE_MARGIN); expect(c.y).toBeLessThanOrEqual(SIDE_CHUNK - SIDE_MARGIN);
      }
      for (const g of p.grottos) {
        expect(g.x).toBeGreaterThanOrEqual(SIDE_MARGIN - 1); expect(g.x + g.w).toBeLessThanOrEqual(SIDE_CHUNK - SIDE_MARGIN + 1);
        for (const c of p.crystals) expect(c.x > g.x - 24 && c.x < g.x + g.w + 24 && c.y > g.y - 24 && c.y < g.y + g.h + 30).toBe(false);
      }
    }
    // abwechslungsreich: mal ruhig, im Schnitt ein paar Kristalle je Kachel
    expect(quiet).toBeGreaterThan(5);
    expect(total / 120).toBeGreaterThan(1.5);
  });
  it('gleiche Kachel = gleicher Plan, Kleinkram hängt nur an der Welt-Zelle', () => {
    expect(planSide(3, -2, 7)).toEqual(planSide(3, -2, 7));
    expect(gritAt(10, 20, 1)).toEqual(gritAt(10, 20, 1));
    let n = 0;
    for (let i = 0; i < 2000; i++) if (gritAt(i, i * 3, 0x5eed).kind) n++;
    expect(n / 2000).toBeGreaterThan(0.08); expect(n / 2000).toBeLessThan(0.25);
  });
  it('Nebel neben dem Feld: oben dunkel, Mitte gedämpft, unten klar', () => {
    expect(sideFog(0, 40)).toBeGreaterThan(0.75);
    expect(sideFog(0, 40)).toBeLessThanOrEqual(FOG_FAR);
    expect(sideFog(20, 40)).toBeCloseTo(SIDE_DIM, 5);
    expect(sideFog(39, 40)).toBeLessThan(0.05);
  });
});
