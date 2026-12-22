import { describe, expect, it } from 'vitest';
import { VEIL_FULL, VEIL_TOP, veilAt } from '../src/world/weather';
import { viewShare } from '../src/world/deepvista';

describe('Himmel ohne Linien, Lichter hinter dem Fels (Runde 48)', () => {
  it('Wetter läuft nach oben weich aus und endet vor dem All', () => {
    expect(veilAt(0)).toBe(1);
    expect(veilAt(VEIL_FULL)).toBe(1);
    expect(veilAt(VEIL_TOP)).toBe(0);
    expect(veilAt(VEIL_TOP + 100)).toBe(0);
    for (let up = 0; up < VEIL_TOP; up += 5) {
      const d = veilAt(up) - veilAt(up + 5);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(0.05); // kein Sprung = keine Kante
    }
  });
  it('Kulissen-Licht: im Fels aus, in der offenen Höhle voll, dazwischen ohne Sprung', () => {
    expect(viewShare(0.3, 0.7, 0, 0, 0, 0)).toBe(0);
    expect(viewShare(0.3, 0.7, 1, 1, 1, 1)).toBeCloseTo(1);
    expect(viewShare(0, 0, 0, 1, 1, 1)).toBe(0); // mitten auf einer Fels-Zelle
    let alt = viewShare(0, 0, 0, 1, 0, 1);
    for (let x = 0.05; x <= 1; x += 0.05) { const v = viewShare(x, 0, 0, 1, 0, 1); expect(v - alt).toBeLessThan(0.11); alt = v; }
  });
});
