import { describe, expect, it } from 'vitest';
import { REST_EVERY, REST_KINDS, h3, restAt, signRows } from '../src/world/ambience';

describe('Atmosphäre: Rastplätze und Tiefen-Schilder', () => {
  it('fester Zufall bleibt gleich und in 0..1', () => {
    for (let i = 0; i < 100; i++) {
      const v = h3(i, i * 3, 7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(h3(i, i * 3, 7)).toBe(v);
    }
  });

  it('Rastplätze nur in freien Zellen mit Boden, nie in der obersten Reihe, nicht zu viele', () => {
    const cols = 40, rows = 30;
    // Höhle: alles frei außer einem Boden-Streifen jede 5. Reihe
    const free = (x: number, y: number) => x >= 0 && x < cols && y >= 0 && y < rows && y % 5 !== 4;
    let n = 0, floors = 0;
    const ids = new Set(REST_KINDS.map(k => k.id));
    for (let d = 0; d < 20; d++) for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (free(x, y) && (y === rows - 1 || !free(x, y + 1))) floors++;
      const k = restAt(x, y, d * 1000 + y, free, rows);
      if (!k) continue;
      n++;
      expect(ids.has(k)).toBe(true);
      expect(y).toBeGreaterThan(0);
      expect(free(x, y)).toBe(true);
      const def = REST_KINDS.find(r => r.id === k)!;
      if (def.hang) expect(free(x, y - 1)).toBe(false);
      else expect(y === rows - 1 || !free(x, y + 1)).toBe(true);
    }
    expect(n).toBeGreaterThan(0);
    // ungefähr jede REST_EVERY-te Bodenzelle (Laternen hängen zusätzlich an der Decke)
    expect(n).toBeLessThan((floors / REST_EVERY) * 3);
  });

  it('in festem Gestein gibt es keine Rastplätze', () => {
    for (let x = 0; x < 50; x++) for (let y = 0; y < 50; y++) expect(restAt(x, y, 77, () => false, 50)).toBeNull();
  });

  it('Schilder hängen alle 5 m, je Meter nur einmal', () => {
    // 8 Reihen über 4 m ab 18 m: Meter 18,18,19,19,20,20,21,21
    const s = signRows(8, y => 18 + Math.floor(y / 2));
    expect(s).toEqual([[4, 20]]);
    const t = signRows(20, y => y);
    expect(t.map(([, d]) => d)).toEqual([5, 10, 15]);
  });
});
