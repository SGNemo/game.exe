import { describe, expect, it } from 'vitest';
import { pileSlots, PILE_MAX, throwTime } from '../src/world/orechute';

describe('Erz-Rutsche', () => {
  it('Wurfzeit wächst mit dem Abstand und bleibt begrenzt', () => {
    expect(throwTime(0)).toBeCloseTo(0.35);
    expect(throwTime(200)).toBeGreaterThan(throwTime(50));
    expect(throwTime(-200)).toBe(throwTime(200));
    expect(throwTime(5000)).toBeLessThanOrEqual(1.3);
  });
  it('Kugel-Haufen: so viele Plätze wie Kugeln, unten breiter als oben, ohne doppelte Plätze', () => {
    for (let n = 0; n <= PILE_MAX; n++) expect(pileSlots(n)).toHaveLength(n);
    const all = pileSlots(PILE_MAX);
    expect(new Set(all.map(([x, r]) => `${x}|${r}`)).size).toBe(PILE_MAX);
    const width = (r: number) => all.filter(s => s[1] === r).length;
    expect(width(0)).toBeGreaterThan(width(1));
    expect(width(1)).toBeGreaterThan(width(2));
  });
});
