import { describe, expect, it } from 'vitest';
import { ausgestellt, ausstellungBonus, istSchau, stelleAus, THEMA_OF, THEMEN } from '../src/data/ausstellung';
import { CURIOS, newCurio, curioDmg } from '../src/data/curios';
import { newState } from '../src/state';

const mit = (n: number) => { const c = newCurio(); CURIOS.slice(0, n).forEach((d, i) => { c.found[d.id] = 1000 + i; }); return c; };
describe('Kuriositäten-Ausstellung', () => {
  it('jede Kuriosität hat ein Thema', () => {
    for (const d of CURIOS) expect(THEMEN[THEMA_OF[d.id]], d.id).toBeTruthy();
    expect(Object.keys(THEMA_OF).sort()).toEqual(CURIOS.map(d => d.id).sort());
  });
  it('Plätze wachsen mit den Funden und füllen sich von selbst', () => {
    expect([0, 1, 3, 4, 8, 9, 30].map(n => ausgestellt(mit(n)).length)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it('mehr Funde wirken stärker, auch über den 16. hinaus', () => {
    const sum = (n: number) => { const b = ausstellungBonus(mit(n)); return Object.values(b).reduce((a, x) => a + x, 0); };
    expect(sum(10)).toBeGreaterThan(sum(9));
    expect(sum(25)).toBeGreaterThan(sum(20));
  });
  it('ausstellen: tauscht Plätze, nimmt nur Gefundenes', () => {
    const c = mit(9), alt = ausgestellt(c);
    expect(stelleAus(c, alt[0], 2)).toBe(true);
    expect(ausgestellt(c)).toEqual([alt[2], alt[1], alt[0]]);
    expect(stelleAus(c, CURIOS[8].id, 1)).toBe(true);
    expect(ausgestellt(c)[1]).toBe(CURIOS[8].id);
    expect(stelleAus(c, CURIOS[20].id, 0)).toBe(false);
  });
  it('Themen-Schau, Bonus gedeckelt', () => {
    const c = mit(CURIOS.length), k = CURIOS.filter(d => THEMA_OF[d.id] === 'erz').slice(0, 3);
    k.forEach((d, i) => stelleAus(c, d.id, i));
    expect(istSchau(ausgestellt(c))).toBe(true);
    expect(ausstellungBonus(c).erz).toBeLessThan(0.3);
  });
  it('der alte Schaden-Bonus bleibt', () => {
    const s = newState(); s.curio = mit(16);
    expect(curioDmg(s)).toBeCloseTo(1.08);
  });
});
