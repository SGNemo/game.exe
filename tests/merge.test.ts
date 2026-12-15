import { describe, expect, it } from 'vitest';
import { MERGE_GOAL, MERGE_STEPS, mergeSize, splitWeights } from '../src/data/merge';

describe('Krümel-Bündel', () => {
  it('bis zur Grenze läuft jeder Krümel einzeln', () => {
    for (let n = 0; n <= MERGE_GOAL; n++) expect(mergeSize(n)).toBe(1);
  });
  it('darüber erst 2 in 1, dann mehr', () => {
    expect(mergeSize(MERGE_GOAL + 1)).toBe(2);
    expect(mergeSize(MERGE_GOAL * 2 + 1)).toBe(3);
    expect(mergeSize(MERGE_GOAL * 100)).toBe(100);
  });
  it('sichtbare Anzahl bleibt nahe der Grenze', () => {
    for (let n = 1; n < 50000; n = Math.ceil(n * 1.07)) expect(n / mergeSize(n)).toBeLessThanOrEqual(MERGE_GOAL);
  });
  it('kein Hin und Her an der Grenze', () => {
    const s = mergeSize(MERGE_GOAL + 1);
    expect(mergeSize(MERGE_GOAL, s)).toBe(s);          // knapp darunter: bleibt gebündelt
    expect(mergeSize(Math.floor(MERGE_GOAL * 0.7), s)).toBe(1); // deutlich weniger: wieder einzeln
  });
  it('Gewichte sind ganze Zahlen und zählen genau alle Krümel', () => {
    for (const size of MERGE_STEPS) for (const n of [1, 2, 3, 7, 13, 48, 49, 100, 777]) {
      const w = splitWeights(n, size);
      expect(w.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.max(...w)).toBeLessThanOrEqual(size);
      expect(Math.max(...w) - Math.min(...w)).toBeLessThanOrEqual(1);
      expect(w.every(Number.isInteger)).toBe(true);
    }
    expect(splitWeights(0, 5)).toEqual([]);
  });
});
