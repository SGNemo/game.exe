import { describe, it, expect } from 'vitest';
import { Field } from '../src/world/field';

/** Runde 41: Nach dem Verbreitern des Felds liegt im Hauptschacht (mittlere 5 Spalten) nie Fels. */
describe('Hauptschacht nach dem Verbreitern', () => {
  it('bleibt frei, auch wenn eine ungerade Zahl Spalten dazukommt', () => {
    const ch = { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008,
      veins: 1.6, oreTiers: 4, zoneShare: 0.2, blocks: 1, structure: { rock: true, caves: 3, trees: 1 } } as any;
    for (let n = 0; n < 60; n++) {
      const c0 = 23 + (n % 6);
      const f = new Field(c0, 16, 2, 20, ch, undefined, 8);
      f.resize(c0 + 1 + (n % 3), 20, ch);
      const mid = Math.floor(f.cols / 2);
      for (let y = 0; y < f.rows; y++) for (let x = mid - 2; x <= mid + 2; x++) expect(f.solid[f.at(x, y)]).toBe(false);
      expect(f.sealUnreachable()).toBe(0);
    }
  });
});
