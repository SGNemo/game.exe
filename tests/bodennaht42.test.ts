import { describe, it, expect } from 'vitest';
import { seamRuns } from '../src/world/deepdetail';
import { BLOCK } from '../src/world/field';

describe('Boden-Naht Runde 42', () => {
  it('ist nie eine gerade Linie über die ganze Zelle', () => {
    let full = 0, tot = 0;
    for (let x = 0; x < 200; x++) {
      const runs = seamRuns(x * BLOCK, 7, 150, 0.34);
      tot++;
      if (runs.length === 1 && runs[0][2] === BLOCK) full++;
      for (const r of runs) { expect(r[0]).toBeGreaterThanOrEqual(x * BLOCK); expect(r[0] + r[2]).toBeLessThanOrEqual(x * BLOCK + BLOCK); expect([0, -1]).toContain(r[1]); }
    }
    expect(full / tot).toBeLessThan(0.2);
  });
  it('ist fest (gleiche Eingabe, gleiches Bild)', () => {
    expect(seamRuns(64, 3, 140)).toEqual(seamRuns(64, 3, 140));
  });
});
