// Runde 9: Endgame (Meister-Siegel, Kern-Schichten, Tiefer Kern) und vierte Walze.
import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { checkStrata, claimSeals, meister, sealCount, sealKernMult, SEALS, STRATA, stratumAt } from '../src/data/endgame';
import { buyCheapestKern, chimeBalls, chimeNeed, echoShare, KERN_BY_ID, KERN_UPS, kernUpOpen } from '../src/data/progress';
import { tailwindDepth } from '../src/data/unlocks';
import { prizeFor4, rollSym4, SYMS4 } from '../src/data/plinko';
import { DEEP_BINS } from '../src/data/endgame';

describe('Tiefer Kern (Kern-Baum Stufe 2)', () => {
  it('ist erst nach genug Kernbrüchen und mit Vorgänger kaufbar', () => {
    const s = newState();
    const board = KERN_BY_ID.k_board2, trap = KERN_BY_ID.k_trap, reel = KERN_BY_ID.k_reel4;
    expect(kernUpOpen(s, board)).toBe(false);
    s.kern.count = 3;
    expect(kernUpOpen(s, board)).toBe(true);
    expect(kernUpOpen(s, reel)).toBe(false);
    s.kern.count = 5;
    expect(kernUpOpen(s, trap)).toBe(false); // braucht erst das Tiefbrett
    s.kern.ups.k_board2 = 1;
    expect(kernUpOpen(s, trap)).toBe(true);
    expect(kernUpOpen(s, reel)).toBe(true);
  });
  it('Kern-Gärtner kauft nichts Gesperrtes', () => {
    const s = newState();
    s.kern.shards = 1e6;
    for (let i = 0; i < 200; i++) buyCheapestKern(s);
    for (const u of KERN_UPS) if (u.needKern) expect(s.kern.ups[u.id] || 0, u.id).toBe(0);
  });
  it('alle Stufe-2-Upgrades sind gedeckelt', () => {
    for (const u of KERN_UPS) if (u.needKern) expect(u.max, u.id).toBeGreaterThan(0);
  });
  it('Tiefen-Echo verlängert den Rückenwind (Runde 43: ab einem Drittel, höchstens ~63 %)', () => {
    const s = newState();
    s.kern.count = 4; s.kern.best = 300;
    expect(tailwindDepth(s)).toBe(100);
    s.kern.ups.k_echo = 6;
    expect(tailwindDepth(s)).toBe(190);
    expect(echoShare(99)).toBeCloseTo(1 / 3 + 0.3);
  });
  it('Glockengießer: weniger Treffer, mehr Goldregen', () => {
    expect(chimeNeed(0)).toBeGreaterThan(chimeNeed(5));
    expect(chimeNeed(5)).toBeGreaterThan(0);
    expect(chimeBalls(5)).toBeGreaterThan(chimeBalls(0));
  });
});

describe('Meister-Siegel und Kern-Schichten', () => {
  it('gibt es erst ab dem 2. Kernbruch, jedes nur einmal', () => {
    const s = newState();
    s.kern.count = 1; s.totals.maxDepth = 260;
    expect(claimSeals(s)).toEqual([]);
    s.kern.count = 3;
    const got = claimSeals(s).map(d => d.id);
    expect(got).toContain('tief200');
    expect(got).toContain('tief250');
    expect(got).toContain('kern3');
    expect(got).not.toContain('tief300');
    const shards = s.kern.shards;
    expect(shards).toBeGreaterThan(0);
    expect(claimSeals(s)).toEqual([]);
    expect(s.kern.shards).toBe(shards);
    expect(sealKernMult(s)).toBeCloseTo(1 + 0.03 * sealCount(s));
  });
  it('Siegel-Bonus bleibt gedeckelt (alle Siegel höchstens ×2)', () => {
    expect(1 + 0.03 * SEALS.length).toBeLessThanOrEqual(2);
    expect(new Set(SEALS.map(d => d.id)).size).toBe(SEALS.length);
  });
  it('Kern-Schichten melden sich einmal', () => {
    const s = newState();
    expect(stratumAt(150)).toBeNull();
    expect(stratumAt(320)?.name).toBe('Die Leere');
    s.run.maxDepth = 210;
    expect(checkStrata(s)?.name).toBe(STRATA[0].name);
    expect(checkStrata(s)).toBeNull();
    s.run.maxDepth = 260;
    expect(checkStrata(s)?.name).toBe(STRATA[1].name);
    expect(meister(s).strata).toBe(2);
  });
});

describe('Vierte Walze', () => {
  it('Krone ist Joker: Paar wird Drilling, Drilling wird Vierling', () => {
    expect(prizeFor4(['ball', 'ball', 'ore'], 'crown').tier).toBe(2);
    const v = prizeFor4(['star', 'star', 'star'], 'crown');
    expect(v.tier).toBe(4);
    expect(v.vier).toBe(true);
    expect(prizeFor4(['seven', 'seven', 'seven'], 'crown').prize.kind).toBe('jackpot');
  });
  it('×2/×3 nur bei Gewinn, Freispiel immer', () => {
    expect(prizeFor4(['ore', 'ball', 'shard'], 'x3').mul).toBe(1);
    expect(prizeFor4(['ore', 'ore', 'shard'], 'x3').mul).toBe(3);
    expect(prizeFor4(['ore', 'ball', 'shard'], 'free').free).toBe(true);
    expect(prizeFor4(['ore', 'ball', 'shard'], 'blank').tier).toBe(0);
  });
  it('Bonus-Walze: meistens leer, Krone selten', () => {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n: Record<string, number> = Object.fromEntries(SYMS4.map(k => [k, 0]));
    for (let i = 0; i < 20000; i++) n[rollSym4(r)]++;
    expect(n.blank / 20000).toBeGreaterThan(0.5);
    expect(n.crown / 20000).toBeLessThan(0.05);
    expect(n.crown).toBeGreaterThan(0);
  });
});

describe('Tiefbrett', () => {
  it('7 Preis-Fächer, kleine Multiplikatoren, Glocke in der Mitte', () => {
    expect(DEEP_BINS.length).toBe(7);
    expect(DEEP_BINS[3].kind).toBe('bell');
    for (const b of DEEP_BINS) expect(b.m).toBeLessThanOrEqual(3);
  });
});
