import { describe, expect, it } from 'vitest';
import { DECO_SHOW, DORF_RANG, decoShown, dorfRang, dorfScore, FLOWER_SHARE, henCount, lampEvery, pathKind } from '../src/data/dorfrang';

describe('Dorf-Rang (Runde 39)', () => {
  it('beginnt schlicht und wächst mit Häusern, Gebäuden, Kernbrüchen und Tiefe', () => {
    expect(dorfRang({ houses: 1, buildings: 0, kern: 0, depth: 5 })).toBe(0);
    const mid = dorfRang({ houses: 6, buildings: 4, kern: 0, depth: 40 });
    const late = dorfRang({ houses: 15, buildings: 14, kern: 3, depth: 150 });
    expect(mid).toBeGreaterThan(0);
    expect(late).toBe(DORF_RANG.length - 1);
    expect(dorfScore({ houses: 2, buildings: 0, kern: 0, depth: 0 })).toBeLessThan(dorfScore({ houses: 3, buildings: 0, kern: 0, depth: 0 }));
  });
  it('nach einem Kernbruch nicht wieder ganz am Anfang', () => {
    expect(dorfRang({ houses: 0, buildings: 0, kern: 1, depth: 0 })).toBeGreaterThanOrEqual(1);
  });
  it('alles wird mit dem Rang mehr, nie weniger', () => {
    for (let r = 1; r < DORF_RANG.length; r++) {
      expect(DORF_RANG[r].at).toBeGreaterThan(DORF_RANG[r - 1].at);
      expect(DECO_SHOW[r]).toBeGreaterThanOrEqual(DECO_SHOW[r - 1]);
      expect(FLOWER_SHARE[r]).toBeGreaterThanOrEqual(FLOWER_SHARE[r - 1]);
      expect(henCount(r)).toBeGreaterThanOrEqual(henCount(r - 1));
      expect(pathKind(r)).toBeGreaterThanOrEqual(pathKind(r - 1));
      const a = lampEvery(r - 1), b = lampEvery(r);
      if (a) expect(b).toBeGreaterThan(0), expect(b).toBeLessThanOrEqual(a);
    }
    expect(decoShown(0, 0.9)).toBe(false);
    expect(decoShown(5, 0.99)).toBe(true);
  });
});
