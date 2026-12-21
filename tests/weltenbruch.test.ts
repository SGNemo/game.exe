import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { kernDepth, KERN_DEPTH, kernStats } from '../src/data/progress';
import { buyWeltUp, canWeltenbruch, doWeltenbruch, kernsHere, WELT_NEED, WELT_UPS, weltCost, weltGain, weltGainNext, weltUpOpen } from '../src/data/welt';
import { computeStats as stats } from '../src/stats';

function atKern(count: number) {
  const s = newState();
  s.kern.count = count;
  s.kern.shards = 50; s.kern.ups = { k_power: 3 }; s.kern.mem = { more: 5 }; s.kern.best = 300;
  s.run.maxDepth = kernDepth(s) + 10;
  return s;
}

describe('Weltenbruch (Vorbild It\'s Fine)', () => {
  it('geht erst ab 5 Kernbrüchen und am offenen Kern', () => {
    expect(canWeltenbruch(atKern(WELT_NEED - 1))).toBe(false);
    const s = atKern(WELT_NEED);
    expect(canWeltenbruch(s)).toBe(true);
    s.run.maxDepth = 10;
    expect(canWeltenbruch(s)).toBe(false);
  });
  it('mehr Kernbrüche in einer Welt = mehr Urkristalle', () => {
    expect(weltGain(atKern(4))).toBe(0);
    expect(weltGain(atKern(5))).toBe(3);
    expect(weltGain(atKern(8))).toBeGreaterThan(weltGain(atKern(6)));
    expect(weltGainNext(atKern(5))).toBeGreaterThan(weltGain(atKern(5)));
  });
  it('setzt den Kern zurück, behält die Welt', () => {
    const s = atKern(6);
    const got = doWeltenbruch(s);
    expect(got).toBeGreaterThan(0);
    expect(s.welt.n).toBe(1);
    expect(s.welt.kristall).toBe(got);
    expect(s.kern.ups).toEqual({});
    expect(s.kern.mem).toEqual({});
    expect(s.kern.best).toBe(0);
    expect(s.kern.shards).toBe(0);
    expect(s.kern.count).toBe(7); // Gesamtzahl bleibt (Automatiken)
    expect(kernsHere(s)).toBe(0);
    expect(kernDepth(s)).toBe(KERN_DEPTH); // Kern wieder flach
  });
  it('Raum: erst 4 Kisten, ab dem 2. Weltenbruch 6; Kosten ×10', () => {
    const s = atKern(5);
    doWeltenbruch(s);
    expect(WELT_UPS.filter(u => weltUpOpen(s, u)).length).toBe(4);
    s.welt.n = 2;
    expect(WELT_UPS.filter(u => weltUpOpen(s, u)).length).toBe(6);
    expect([0, 1, 2].map(weltCost)).toEqual([1, 10, 100]);
    s.welt.kristall = 11;
    expect(buyWeltUp(s, 'urkraft')).toBe(true);
    expect(buyWeltUp(s, 'urkraft')).toBe(true);
    expect(s.welt.kristall).toBe(0);
    expect(buyWeltUp(s, 'urkraft')).toBe(false);
  });
  it('Welt-Upgrades wirken', () => {
    const s = newState();
    const d0 = kernStats(s).dmgMult, v0 = stats(s).speed;
    s.welt.ups = { urkraft: 2, urtempo: 1 };
    expect(kernStats(s).dmgMult).toBeCloseTo(d0 * 1.5);
    expect(stats(s).speed).toBeCloseTo(v0 * 1.08);
  });
});
