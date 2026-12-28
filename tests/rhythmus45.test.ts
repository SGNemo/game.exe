import { describe, expect, it } from 'vitest';
import { EVEN_SHARE, rhythmHp, RISE_FROM, rhythmBest, WELT_SHARE } from '../src/data/rhythm';
import { Field, hpAt } from '../src/world/field';
import { meisterStats, reachStep } from '../src/data/meister';

describe('Runde 45: Härte-Verlauf späterer Läufe', () => {
  it('erster Lauf, Laufstart und alles nahe am Rekord bleiben wie immer', () => {
    for (const d of [0, 50, 120, 300]) expect(rhythmHp(d, 0, hpAt)).toBe(1);
    expect(rhythmHp(RISE_FROM, 200, hpAt)).toBe(1);
    expect(rhythmHp(200 * EVEN_SHARE, 200, hpAt)).toBe(1);
  });
  it('oben zäher, aber die Härte steigt weiter mit jedem Meter', () => {
    for (const best of [142, 175, 240, 320]) {
      expect(rhythmHp(60, best, hpAt)).toBeGreaterThan(3);
      for (let d = 1; d < best + 40; d++) expect(hpAt(d) * rhythmHp(d, best, hpAt)).toBeGreaterThan(hpAt(d - 1) * rhythmHp(d - 1, best, hpAt));
    }
  });
  it('das Feld merkt sich den Rekord beim Speichern', () => {
    const f = new Field(20, 12, 3, 100, { gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0, veins: 0, oreTiers: 1, best: 240 } as any, undefined, 12);
    const sv = JSON.parse(JSON.stringify(f.toSave()));
    const b = new Field(sv.cols, sv.rows, sv.layer, sv.depth0, undefined, sv);
    expect(b.maxHp).toEqual(f.maxHp);
    expect(f.hpOf(100)).toBeGreaterThan(hpAt(100));
  });
});

describe('Runde 45: Tiefen-Käufe', () => {
  it('ohne Kauf ändert sich nichts, mit Stufen mehr Ladungen, Adern und Reichweite', () => {
    const none = meisterStats(() => 0);
    expect([none.dynN, none.rodN, reachStep(0)]).toEqual([1, 1, 1]);
    const m = meisterStats(() => 3);
    expect([m.dynN, m.rodN]).toEqual([4, 4]);
    expect(reachStep(8)).toBeCloseTo(4.2);
  });
});

describe('Rhythmus nach dem Weltenbruch', () => {
  it('richtet sich mindestens nach einem Teil des alten Rekords', () => {
    expect(rhythmBest({ kern: { best: 0 } })).toBe(0);
    expect(rhythmBest({ kern: { best: 0 }, welt: { tief: 300 } })).toBeCloseTo(300 * WELT_SHARE);
    expect(rhythmBest({ kern: { best: 260 }, welt: { tief: 300 } })).toBe(260);
  });
});
