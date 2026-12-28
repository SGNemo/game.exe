import { describe, expect, it } from 'vitest';
import { CALM, CALM_FULL, CALM_START, calmFor, calmRows } from '../src/world/deepcalm';
import { ALL_CAVES } from '../src/world/scenery';

describe('Tiefe gemütlich (Runde 28)', () => {
  it('oben nichts, ab der Tiefe weich ansteigend', () => {
    expect(calmFor('urfeuer', 20)).toEqual({ sat: 0, dim: 0 });
    expect(calmFor('urfeuer', CALM_START)).toEqual({ sat: 0, dim: 0 });
    const mid = calmFor('urfeuer', (CALM_START + CALM_FULL) / 2), full = calmFor('urfeuer', CALM_FULL + 50);
    expect(mid.sat).toBeGreaterThan(0);
    expect(mid.sat).toBeLessThan(full.sat);
    expect(full).toEqual(CALM.urfeuer);
  });

  it('jede Höhlen-Art ab der Eishöhle hat eine Stimmung, nie mehr als 60 %', () => {
    for (const c of ALL_CAVES) {
      const v = calmFor(c.id, 400);
      expect(v.sat).toBeGreaterThan(0);
      expect(v.sat).toBeLessThanOrEqual(0.6);
      expect(v.dim).toBeLessThanOrEqual(0.6);
    }
  });

  it('Reihen-Werte laufen weich über einen Zonen-Wechsel', () => {
    // obere Hälfte Asche (leise), untere Urfeuer (stark), 40 Reihen, 4 Teile je Reihe
    const map = { w: 10, h: 160, sub: (_x: number, y: number) => (y < 80 ? 0 : 1) };
    const { sat } = calmRows(map, 40, () => 300, ci => (ci === 0 ? 'asche' : 'urfeuer'));
    for (let r = 1; r < 40; r++) expect(Math.abs(sat[r] - sat[r - 1])).toBeLessThan(0.06);
    expect(sat[39]).toBeGreaterThan(sat[0]);
  });
});
