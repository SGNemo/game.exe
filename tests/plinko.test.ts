import { describe, expect, it } from 'vitest';
import { computePlinkoStats, PLINKO_UPGRADES, prizeFor, rollReels, spinCost, SYMS } from '../src/data/plinko';
import { UPGRADE_BY_ID } from '../src/data/upgrades';
import { deserialize, newState, serialize } from '../src/state';

describe('Plinko-Ausbau', () => {
  it('alle Plinko-Upgrades sind registriert und haben eine Höchststufe', () => {
    for (const u of PLINKO_UPGRADES) {
      expect(UPGRADE_BY_ID[u.id]).toBe(u);
      expect(u.max).toBeGreaterThan(0);
      expect(u.effect(1).length).toBeGreaterThan(3);
    }
  });
  it('ohne Upgrades gibt es keine Spezial-Nägel, -Kugeln oder heißen Fächer', () => {
    const p = computePlinkoStats(newState());
    expect(p.hotBins + p.bumperPegs + p.luckyPegs + p.portalPegs + p.multiPegs).toBe(0);
    expect(p.giantBall + p.rainbowBall + p.luckyBall).toBe(0);
    expect(p.jackpot).toBe(false);
  });
  it('Upgrades schalten Wirkungen frei', () => {
    const s = newState();
    s.upgrades.hotbin = 4; s.upgrades.jackpot = 1; s.upgrades.bumperpeg = 2;
    const p = computePlinkoStats(s);
    expect(p.hotBins).toBe(2);
    expect(p.hotMult).toBeGreaterThan(3);
    expect(p.jackpot).toBe(true);
    expect(p.bumperPegs).toBe(4);
  });
  it('Automat: Drilling, Paar und Niete', () => {
    expect(prizeFor(['seven', 'seven', 'seven']).tier).toBe(3);
    expect(prizeFor(['star', 'star', 'star']).prize.kind).toBe('pack');
    expect(prizeFor(['ore', 'ball', 'ore']).tier).toBe(1);
    expect(prizeFor(['ore', 'ball', 'shard']).tier).toBe(0);
    for (const a of SYMS) for (const b of SYMS) for (const c of SYMS) expect(prizeFor([a, b, c]).prize).toBeTruthy();
  });
  it('Gewinnchancen fühlen sich gut an, Jackpot bleibt selten', () => {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const N = 200000;
    const tiers = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) tiers[prizeFor(rollReels(0.18, r)).tier]++;
    const win = (N - tiers[0]) / N;
    expect(win).toBeGreaterThan(0.35);   // oft ein kleiner Gewinn
    expect(win).toBeLessThan(0.75);
    expect(tiers[2] / N).toBeGreaterThan(0.02);
    expect(tiers[3] / N).toBeLessThan(0.006); // Jackpot: seltener als 1 zu 170
    expect(tiers[3]).toBeGreaterThan(0);
  });
  it('Dreh kostet Erz nach Einkommen', () => {
    expect(spinCost(0)).toBe(25);
    expect(spinCost(100)).toBe(1500);
  });
  it('Münzen überstehen Speichern und Laden, alte Stände bekommen Standardwerte', () => {
    const s = newState();
    s.gamble.tokens = 3; s.gamble.jackpots = 1;
    const back = deserialize(serialize(s))!;
    expect(back.gamble.tokens).toBe(3);
    expect(back.gamble.jackpots).toBe(1);
    const old = deserialize(JSON.stringify({ ore: 5 }))!;
    expect(old.gamble.tokens).toBe(0);
  });
});
