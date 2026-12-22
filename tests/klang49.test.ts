import { describe, expect, it } from 'vitest';
import { BEAT_MIN, BEAT_SEC, beatSec, fixKlang, inReach, KLANG_AB, KLANG_CAP, KLANG_REACH, klangCap, klangCells, klangOpen, selfShape, steine } from '../src/data/klang';
import { kernDepth } from '../src/data/progress';
import { newState } from '../src/state';

describe('Runde 49: der Kern schlägt', () => {
  it('beginnt kurz vor dem Kern, Steine kommen nach und nach', () => {
    const s = newState();
    expect(klangOpen(s)).toBe(false);
    s.run.maxDepth = kernDepth(s) - KLANG_AB;
    expect(klangOpen(s)).toBe(true);
    expect([KLANG_AB + 1, KLANG_AB, 20, 9, 0].map(steine)).toEqual([0, 2, 3, 4, 4]);
    expect(beatSec(KLANG_AB)).toBe(BEAT_SEC); expect(beatSec(0)).toBe(BEAT_MIN);
  });
  it('Linie, Dreieck und Viereck treffen, was dazwischen liegt', () => {
    const all = () => true;
    // seit Runde 51 ist die Linie eine drei Blöcke breite Bahn
    const li = klangCells([[2, 2], [6, 2]], 99, all);
    expect(li.filter(c => c[1] === 2).map(c => c[0]).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(li.map(c => c[1]))).toEqual(new Set([1, 2, 3]));
    const dr = klangCells([[0, 0], [6, 0], [0, 6]], 99, all);
    expect(dr.some(c => c[0] === 2 && c[1] === 2)).toBe(true);
    expect(dr.some(c => c[0] === 5 && c[1] === 5)).toBe(false);
    // Reihenfolge der Klicks ist egal (keine Sanduhr)
    const a = klangCells([[0, 0], [4, 0], [4, 4], [0, 4]], 99, all), b = klangCells([[0, 0], [4, 4], [4, 0], [0, 4]], 99, all);
    expect(a.length).toBe(25); expect(b).toEqual(a);
    expect(klangCells([[1, 1]], 9, all)).toEqual([]);
  });
  it('ist gedeckelt, von selbst enger', () => {
    for (const n of [2, 3, 4]) {
      expect(klangCap(n, false)).toBe(KLANG_CAP[n]); expect(klangCap(n, true)).toBeLessThan(KLANG_CAP[n]);
      expect(klangCells([[0, 0], [9, 0], [9, 5], [0, 5]].slice(0, n) as [number, number][], KLANG_CAP[n], () => true).length).toBeLessThanOrEqual(KLANG_CAP[n]);
      for (const beat of [0, 1]) { const p = selfShape(n, beat); expect(p.length).toBe(n); p.forEach((q, i) => expect(inReach(p.slice(0, i), q)).toBe(true)); }
    }
    expect(inReach([[0, 0]], [KLANG_REACH + 1, 0])).toBe(false); expect(inReach([[0, 0]], [0, 0])).toBe(false);
  });
  it('kaputte Stände schaden nicht', () => {
    expect(fixKlang(null)).toBeUndefined();
    expect(fixKlang({ t: NaN, beats: -4 })!.t).toBe(0);
  });
});
