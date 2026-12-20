import { describe, expect, it } from 'vitest';
import { boosted, cappedShare, nestGrow, specialBoost, specialScale, SPECIAL_CAP, SPECIAL_KNEE } from '../src/data/specialcap';
import { Field } from '../src/world/field';

describe('Sonderblock-Deckel (Runde 36)', () => {
  it('unter der Schwelle unverändert, darüber nie über dem Deckel', () => {
    expect(cappedShare(0.03)).toBeCloseTo(0.03);
    expect(specialBoost(SPECIAL_KNEE)).toBeCloseTo(1);
    for (const r of [0.1, 0.2, 0.4, 0.6, 2]) {
      expect(cappedShare(r)).toBeLessThan(SPECIAL_CAP);
      expect(cappedShare(r)).toBeGreaterThan(SPECIAL_KNEE);
    }
  });
  it('Wirkung im Schnitt gleich: Anteil × Zuwachs bleibt', () => {
    for (const r of [0.08, 0.25, 0.54]) {
      const m = specialBoost(r), s = specialScale(r);
      expect(s * m).toBeCloseTo(1);
      // Gold ×10: Zuwachs je Zelle gleich
      expect(r * s * (boosted(10, m) - 1)).toBeCloseTo(r * 9);
      expect(nestGrow(r)).toBeGreaterThanOrEqual(1);
      expect(nestGrow(r)).toBeLessThanOrEqual(2);
    }
  });
  it('spätes Feld: höchstens ~12 % Ding-Sonderblöcke statt über 40 %', () => {
    const ch = { gold: 0.17, bomb: 0.16, shard: 0.1, laser: 0.02, coin: 0.08, treasure: 0.001, giga: 0.008, veins: 1.6, oreTiers: 5 };
    let sp = 0, cells = 0, boost = 0;
    for (let n = 0; n < 20; n++) {
      const f = new Field(34, 22, 3, 100, ch, undefined, 12);
      boost = f.spBoost;
      for (let i = 0; i < f.cols * f.rows; i++) { cells++; if (['gold', 'bomb', 'shard', 'laser', 'coin'].includes(f.special[i])) sp++; }
    }
    expect(sp / cells).toBeLessThan(0.14);
    expect(sp / cells).toBeGreaterThan(0.07);
    expect(boost).toBeGreaterThan(3);
  });
});
