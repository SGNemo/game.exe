import { describe, expect, it } from 'vitest';
import { bisGeschenk, geschenkeOffen, geschenkWahl, GESCHENK_JE, nimmGeschenk } from '../src/data/erfolgsgeschenk';
import { LOOK_BY_ID } from '../src/data/cosmetics';
import { deserialize, newState, serialize } from '../src/state';

const mit = (n: number) => { const s = newState(); for (let i = 0; i < n; i++) s.ach['x' + i] = 1; return s; };
describe('Erfolgs-Geschenke', () => {
  it('eins je 20 Erfolge, auch rückwirkend', () => {
    expect([19, 20, 45].map(n => geschenkeOffen(mit(n)))).toEqual([0, 1, 2]);
    expect(bisGeschenk(mit(15))).toBe(GESCHENK_JE - 15);
  });
  it('drei verschiedene Dinge, würfelt nicht neu; genommen gehört es einem', () => {
    const s = mit(40), w = geschenkWahl(s);
    expect(new Set(w).size).toBe(3);
    expect(geschenkWahl(deserialize(serialize(s))!)).toEqual(w);
    expect(nimmGeschenk(s, 'skin:none')).toBe(false);
    expect(nimmGeschenk(s, w[1])).toBe(true);
    expect(s.look.owned).toContain(w[1]);
    expect(geschenkWahl(s)).not.toContain(w[1]);
    expect(geschenkeOffen(deserialize(serialize(s))!)).toBe(1);
    expect(nimmGeschenk(s, 'gems')).toBe(false);
  });
  it('wer alles hat, bekommt Gems', () => {
    const s = mit(20); s.look.owned = Object.keys(LOOK_BY_ID);
    expect(geschenkWahl(s)).toEqual([]);
    expect(nimmGeschenk(s, 'gems')).toBe(true);
    expect(s.gems).toBeGreaterThan(0);
  });
});
