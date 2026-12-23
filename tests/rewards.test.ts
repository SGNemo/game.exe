import { describe, expect, it } from 'vitest';
import {
  addXp, krumelLevel, krumelXpFor, KRUMEL_MAX_LVL, levelPacks, newPlayerXp, POWERS, powerValue, puDur, puEvery, rankOf,
  REWARD_UPGRADES, rewardStats, xpNeed,
} from '../src/data/rewards';
import { TRACKS } from '../src/music';
import { isSong } from '../src/data/music';
import { UPGRADE_BY_ID } from '../src/data/upgrades';

describe('Spieler-Level', () => {
  it('XP-Bedarf steigt mit jedem Level', () => {
    for (let l = 1; l < 60; l++) expect(xpNeed(l + 1)).toBeGreaterThan(xpNeed(l));
  });
  it('mehrere Level-Ups auf einmal werden alle gemeldet', () => {
    const p = newPlayerXp();
    const ups = addXp(p, xpNeed(1) + xpNeed(2) + 5);
    expect(ups).toEqual([2, 3]);
    expect(p.lvl).toBe(3);
    expect(p.xp).toBeCloseTo(5);
  });
  it('jedes Level gibt mindestens ein Pack, runde Level mehr', () => {
    expect(levelPacks(2)).toBe(1);
    expect(levelPacks(5)).toBe(2);
    expect(levelPacks(10)).toBe(3);
  });
});

describe('Krümel-Level', () => {
  it('Level und XP-Schwellen passen zusammen', () => {
    expect(krumelLevel(0)).toBe(1);
    for (let l = 2; l < KRUMEL_MAX_LVL; l++) {
      expect(krumelLevel(krumelXpFor(l))).toBe(l);
      expect(krumelLevel(krumelXpFor(l) - 0.01)).toBe(l - 1);
    }
    expect(krumelLevel(1e30)).toBe(KRUMEL_MAX_LVL);
  });
  it('Ränge kommen der Reihe nach', () => {
    expect(rankOf(4)).toBe(-1);
    expect(rankOf(5)).toBe(0);
    expect(rankOf(60)).toBe(4);
  });
});

describe('Powerups', () => {
  it('jede Sorte wirkt auch voll ausgebaut nur einen Teil der Zeit', () => {
    const maxL = (id: string) => UPGRADE_BY_ID[id].max!;
    const dur = puDur(maxL('pudauer')), every = puEvery(maxL('puoft'));
    const total = POWERS.reduce((a, p) => a + p.weight, 0);
    for (const p of POWERS) expect((dur / every) * (p.weight / total)).toBeLessThan(0.3);
  });
  it('Wirkungen sind sinnvoll', () => {
    for (const p of POWERS) expect(powerValue(p.id, 1)).toBeGreaterThan(0);
    expect(powerValue('ore', 1)).toBe(2);
  });
  it('alle Belohnungs-Upgrades haben eine Höchststufe und sind registriert', () => {
    for (const u of REWARD_UPGRADES) { expect(u.max).toBeGreaterThan(0); expect(UPGRADE_BY_ID[u.id]).toBe(u); }
    const st = rewardStats(() => 0);
    expect(st.puEvery).toBeGreaterThan(30);
    expect(st.team).toBeGreaterThan(0);
  });
});

describe('Musik', () => {
  it('mehrere Stücke mit gültigen Akkorden', () => {
    expect(TRACKS.length).toBeGreaterThanOrEqual(5);
    for (const t of TRACKS) {
      if (isSong(t)) continue;
      expect(t.chords.length).toBeGreaterThan(0);
      expect(t.bpm).toBeGreaterThan(50);
      for (const c of t.chords) for (const n of c) expect(n).toBeGreaterThan(30);
    }
    expect(new Set(TRACKS.map(t => t.name)).size).toBe(TRACKS.length);
  });
});
