import { describe, expect, it } from 'vitest';
import { MONSTERS } from '../src/data/monsters';
import { BADGE_MAX, QUIRK, QUIRK_TEXT, RAGE_AT, REEL_AT, badgeCount, badgeHunt, badgeLoot, bossPhase, phaseSpeed, quirkOf } from '../src/data/monsterfight';

describe('Runde 40: Monster und Bosse', () => {
  it('jede Monster-Art hat eine Eigenart mit Erklärung', () => {
    for (const m of MONSTERS) {
      expect(QUIRK[m.id], m.id).toBeTruthy();
      expect(QUIRK_TEXT[quirkOf(m.id)].length).toBeGreaterThan(5);
    }
  });
  it('Boss-Phasen kommen in der richtigen Reihenfolge', () => {
    expect(bossPhase(1)).toBe('calm');
    expect(bossPhase(RAGE_AT)).toBe('rage');
    expect(bossPhase(REEL_AT)).toBe('reel');
    expect(bossPhase(0.01)).toBe('reel');
    expect(phaseSpeed('rage')).toBeGreaterThan(1);
    expect(phaseSpeed('reel')).toBeLessThan(1);
  });
  it('Boss-Abzeichen zählen je Art und sind gedeckelt', () => {
    expect(badgeCount(undefined)).toBe(0);
    expect(badgeCount({ schleim: 3, wurm: 1, krabbe: 0 })).toBe(2);
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['x' + i, 1]));
    expect(badgeCount(many)).toBe(BADGE_MAX);
    expect(badgeHunt(99)).toBe(badgeHunt(BADGE_MAX));
    expect(badgeHunt(BADGE_MAX)).toBeLessThanOrEqual(1.8);
    expect(badgeLoot(BADGE_MAX)).toBeLessThanOrEqual(1.7);
  });
});
