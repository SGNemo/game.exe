import { describe, expect, it } from 'vitest';
import {
  finishTimes, pickOrder, posAt, raceExpect, raceOffline, racePrize, raceProbs, RACE_CAP, RACE_MIN, RACE_ODDS,
  RUNNERS, runnerPath, shuffleOdds,
} from '../src/data/rennen';

function rng(seed: number) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; }; }

describe('Krümel-Rennen (Runde 50)', () => {
  it('fair: jede Quote hat dieselbe Sieg-Erwartung', () => {
    const o = [...RACE_ODDS], p = raceProbs(o);
    const ev = o.map((q, i) => q * p[i]);
    for (const v of ev) expect(v).toBeCloseTo(ev[0], 9);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });

  it('man verliert nie etwas, Sieg bringt am meisten', () => {
    for (const q of RACE_ODDS) {
      const w = racePrize(1, q), s = racePrize(2, q), l = racePrize(4, q);
      expect(l.units).toBeGreaterThan(0);
      expect(w.units).toBeGreaterThan(s.units);
      expect(s.units).toBeGreaterThan(l.units);
      expect(racePrize(1, q, true).units).toBe(w.units * 2);
    }
    expect(racePrize(1, Math.max(...RACE_ODDS)).tickets).toBeGreaterThan(0);
    expect(racePrize(1, Math.min(...RACE_ODDS)).tickets).toBe(0);
  });

  it('Erwartung je Lauf ist für alle Bahnen ähnlich und spürbar', () => {
    const e = RACE_ODDS.map((_, i) => raceExpect(RACE_ODDS, i));
    for (const v of e) { expect(v).toBeGreaterThan(0.8); expect(v).toBeLessThan(1.3); }
    expect(Math.max(...e) / Math.min(...e)).toBeLessThan(1.25);
  });

  it('Reihenfolge folgt den Chancen', () => {
    const r = rng(7), wins = [0, 0, 0, 0], n = 20000;
    for (let k = 0; k < n; k++) {
      const o = pickOrder(RACE_ODDS, r);
      expect([...o].sort().join()).toBe('0,1,2,3');
      wins[o[0]]++;
    }
    const p = raceProbs(RACE_ODDS);
    wins.forEach((w, i) => expect(Math.abs(w / n - p[i])).toBeLessThan(0.02));
  });

  it('Ziel-Zeiten passen zur Reihenfolge, Wege laufen vorwärts', () => {
    const r = rng(3);
    for (let k = 0; k < 200; k++) {
      const order = pickOrder(RACE_ODDS, r), { times } = finishTimes(order, r);
      for (let j = 1; j < order.length; j++) expect(times[order[j]]).toBeGreaterThan(times[order[j - 1]]);
      const path = runnerPath(r, 7, k % 2 === 0);
      let last = -1;
      for (let t = 0; t <= times[order[0]] + 0.01; t += 0.05) { const p = posAt(path, times[order[0]], t); expect(p).toBeGreaterThanOrEqual(last - 1e-9); last = p; }
      expect(posAt(path, 5, 5)).toBe(1);
    }
  });

  it('Quoten werden nur neu verteilt, Läufer haben Sprites', () => {
    const o = shuffleOdds(rng(1));
    expect([...o].sort((a, b) => a - b)).toEqual([...RACE_ODDS].sort((a, b) => a - b));
    expect(RUNNERS.length).toBe(RACE_ODDS.length);
  });

  it('offline: höchstens RACE_CAP Läufe, Rest bleibt', () => {
    const e = RACE_MIN * 60;
    expect(raceOffline(0, 0, e * 1.5)).toEqual({ raceT: e * 0.5, raceN: 1 });
    expect(raceOffline(0, 0, e * 10).raceN).toBe(RACE_CAP);
    expect(raceOffline(0, RACE_CAP, e * 10).raceT).toBe(e);
  });
});
