import { describe, expect, it } from 'vitest';
import { BOONS, BOON_BY_ID, bestBoon, boonDue, boonOpen, boonStats, fixBoons, rollBoons } from '../src/data/boons';

let seed = 1;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('Boni-Wahl', () => {
  it('Takt: ab Ebene 3 jede zweite, ab Ebene 10 jede', () => {
    const due = Array.from({ length: 20 }, (_, i) => i + 1).filter(boonDue);
    expect(due).toEqual([3, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  });
  it('zieht drei verschiedene, mindestens ein Dauer-Bonus', () => {
    for (let n = 0; n < 200; n++) {
      const ids = rollBoons({}, true, rand);
      expect(ids.length).toBe(3);
      expect(new Set(ids).size).toBe(3);
      expect(ids.some(id => BOON_BY_ID[id].max > 0)).toBe(true);
    }
  });
  it('volle Boni kommen nicht mehr, Pack-Boni erst mit Packs', () => {
    const have = Object.fromEntries(BOONS.filter(b => b.max > 0).map(b => [b.id, b.max]));
    for (let n = 0; n < 50; n++) {
      const ids = rollBoons(have, false, rand);
      for (const id of ids) { expect(BOON_BY_ID[id].max).toBe(0); expect(BOON_BY_ID[id].needPacks).toBeFalsy(); }
      expect(ids.length).toBeGreaterThan(0);
    }
    expect(boonOpen(BOON_BY_ID.klee, {}, false)).toBe(false);
  });
  it('Wirkung ist gedeckelt (alles voll höchstens ~×2 Schaden)', () => {
    const have = Object.fromEntries(BOONS.filter(b => b.max > 0).map(b => [b.id, b.max]));
    const st = boonStats(have);
    expect(st.dmg).toBeLessThan(2.0);
    expect(st.ore).toBeLessThan(1.5);
    expect(st.crit).toBeLessThanOrEqual(0.12);
    expect(boonStats(undefined).dmg).toBe(1);
  });
  it('automatische Wahl nimmt den höchsten Rang', () => {
    expect(bestBoon(['erzregen', 'hacke', 'traum'])).toBe('hacke');
    expect(bestBoon(['glanz', 'riese'])).toBe('riese');
  });
  it('alte und kaputte Stände', () => {
    expect(fixBoons(undefined)).toBeUndefined();
    const f = fixBoons({ have: { hacke: 9, quatsch: 2 }, offers: [['hacke', 'nix'], 'x', [], ['glanz'], ['fuesse'], ['takt']] })!;
    expect(f.have).toEqual({ hacke: 3 });
    expect(f.offers.length).toBe(3);
    expect(f.offers[0]).toEqual(['hacke']);
  });
});
