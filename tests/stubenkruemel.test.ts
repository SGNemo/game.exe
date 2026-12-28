import { describe, expect, it } from 'vitest';
import { STUBEN_KRUEMEL, stubeBonus, stubeDue } from '../src/data/stubenkruemel';
import { computePlinkoStats } from '../src/data/plinko';
import { deserialize, newState, serialize } from '../src/state';

describe('Stuben-Krümel (Runde 26)', () => {
  it('kommen der Tiefe nach und erst mit Rubbellosen', () => {
    expect(stubeDue([], false, 500)).toBeNull();
    expect(stubeDue([], true, 39)).toBeNull();
    expect(stubeDue([], true, 40)?.id).toBe('losfee');
    expect(stubeDue(['losfee'], true, 60)?.id).toBe('muenzmaus');
    expect(stubeDue(STUBEN_KRUEMEL.map(k => k.id), true, 999)).toBeNull();
    const depths = STUBEN_KRUEMEL.map(k => k.depth);
    expect([...depths].sort((a, b) => a - b)).toEqual(depths);
  });
  it('Boni sind klein und jede Art nur einmal', () => {
    expect(new Set(STUBEN_KRUEMEL.map(k => k.bonus)).size).toBe(STUBEN_KRUEMEL.length);
    for (const k of STUBEN_KRUEMEL) {
      expect(stubeBonus([], k.bonus)).toBe(k.bonus === 'gold' ? 0 : 1);
      const v = stubeBonus([k.id], k.bonus);
      if (k.bonus === 'gold') expect(v).toBeLessThanOrEqual(0.1);
      else { expect(v).toBeGreaterThan(1); expect(v).toBeLessThanOrEqual(1.25); }
    }
  });
  it('wirken auf die Plinko-Werte', () => {
    const s = newState();
    s.upgrades.jackpot = 2; s.upgrades.fever = 2; s.upgrades.slotpay = 1;
    const a = computePlinkoStats(s);
    s.stubeKr = ['muenzmaus', 'gloeckner', 'kassenwart'];
    const b = computePlinkoStats(s);
    expect(b.tokenChance).toBeGreaterThan(a.tokenChance);
    expect(b.feverDur).toBeGreaterThan(a.feverDur);
    expect(b.slotPay).toBeGreaterThan(a.slotPay);
  });
  it('bleiben im Spielstand', () => {
    const s = newState();
    s.stubeKr = ['losfee'];
    expect(deserialize(serialize(s))?.stubeKr).toEqual(['losfee']);
    const old = JSON.parse(serialize(newState())); delete old.stubeKr;
    expect(deserialize(JSON.stringify(old))?.stubeKr).toEqual([]);
  });
});
