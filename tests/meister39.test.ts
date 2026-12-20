// Runde 39: Zündschnur, Wünschelrute, Kugel-Glocke
import { describe, expect, it } from 'vitest';
import { bellBalls, bellEvery, dynDpsUnits, dynEvery, dynMult, dynR, MEISTER_UPGRADES, meisterOreShare, meisterStats, rodEvery, rodSize } from '../src/data/meister';
import { UPGRADE_BY_ID } from '../src/data/upgrades';
import { SHOP_LEVEL } from '../src/data/shop';
import { computeStats } from '../src/stats';
import { newState } from '../src/state';

describe('Meister-Upgrades (Runde 39)', () => {
  it('stehen im Laden, haben Höchststufe und Tiefe', () => {
    for (const u of MEISTER_UPGRADES) {
      expect(UPGRADE_BY_ID[u.id]).toBe(u);
      expect(u.max).toBeGreaterThan(0);
      expect(u.needDepth).toBeGreaterThanOrEqual(50);
      expect(SHOP_LEVEL[u.id]).toBeGreaterThan(0);
      expect(u.effect(0).length).toBeGreaterThan(5);
      expect(u.effect(u.max!).length).toBeGreaterThan(5);
    }
  });
  it('ohne Kauf aus, mit Stufen schneller und stärker', () => {
    expect(dynEvery(0)).toBe(0); expect(rodEvery(0)).toBe(0); expect(bellEvery(0)).toBe(0);
    for (let l = 1; l < 6; l++) {
      expect(dynEvery(l + 1)).toBeLessThan(dynEvery(l));
      expect(dynMult(l + 1)).toBeGreaterThan(dynMult(l));
      expect(rodSize(l + 1)).toBeGreaterThan(rodSize(l));
      expect(bellBalls(l + 1)).toBeGreaterThan(bellBalls(l));
    }
    expect(dynR(3)).toBe(1); expect(dynR(4)).toBe(2);
    expect(bellEvery(5)).toBeGreaterThan(60);
  });
  it('ohne Kauf ändern Stats und Berater nichts', () => {
    const s = newState();
    const st = computeStats(s);
    expect(st.meister.dynEvery).toBe(0);
    expect(dynDpsUnits(st.meister)).toBe(0);
    expect(meisterOreShare(st.meister, 2)).toBe(0);
  });
  it('Berater-Schätzung bleibt gedeckelt', () => {
    const m = meisterStats(id => (id === 'zuendschnur' ? 6 : 5));
    expect(dynDpsUnits(m)).toBeGreaterThan(0);
    expect(meisterOreShare(m, 0.1)).toBeLessThanOrEqual(0.3);
  });
});
