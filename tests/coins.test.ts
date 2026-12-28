import { describe, expect, it } from 'vitest';
import { fmt, TIER_NAMES } from '../src/format';
import { COIN_STEP, COIN_TIERS, coinSplit, coinTierOf, fmtCoin, oreTxt } from '../src/coins';

describe('Münzstufen', () => {
  it('unter 1 Mio bleibt alles normales Erz', () => {
    expect(coinTierOf(0)).toBe(0);
    expect(coinTierOf(999_999)).toBe(0);
    expect(oreTxt(1234)).toBe('1,23K Erz');
  });
  it('alle 1 Mio eine Stufe höher, wieder ab 1', () => {
    expect(coinTierOf(1e6)).toBe(1);
    expect(coinTierOf(1e12)).toBe(2);
    expect(coinTierOf(1e18)).toBe(3);
    expect(fmtCoin(1e6)).toBe('1');
    expect(fmtCoin(4.06e17)).toBe('406K');
    expect(oreTxt(2.5e12)).toBe('2,5 Silber-Erz');
    expect(oreTxt(1.5e6, 'Erz-Wert')).toBe('1,5 Bronze-Erz-Wert');
  });
  it('Grenzen ohne Rundungsfehler', () => {
    for (let t = 1; t < COIN_TIERS.length; t++) {
      const n = Math.pow(COIN_STEP, t);
      expect(coinTierOf(n)).toBe(t);
      expect(coinTierOf(n * 0.999999)).toBe(t - 1);
      expect(fmtCoin(n * 0.999999)).not.toMatch(/^1000K|^1000000/);
    }
  });
  it('riesige Zahlen bleiben in der letzten Stufe und zeigen etwas Lesbares', () => {
    const t = coinSplit(1e200).t;
    expect(t).toBe(COIN_TIERS.length - 1);
    expect(fmtCoin(1e200)).not.toMatch(/\de\d/);
    // Runde 48: Endgame-Packpreise (1e105) ohne e-Schreibweise, Stufen gestapelt
    expect(fmt(4.31e105)).toBe('4,31K Rubin-Kosmos');
    expect(fmt(1e300)).not.toMatch(/\de\d/);
    expect(fmt(3.29e63)).toBe('3,29K Sternen');
    expect(COIN_TIERS.map(c => c.name)).toEqual(TIER_NAMES);
    expect(coinTierOf(Infinity)).toBe(COIN_TIERS.length - 1);
    expect(coinTierOf(NaN)).toBe(0);
  });
});
