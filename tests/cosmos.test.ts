import { describe, expect, it } from 'vitest';
import {
  CONSTELLATIONS, cosmosBonus, earnStars, litIn, MILESTONES, newCosmos, placeStar, readCosmos, STARDUST_PER_STAR, starSlot, TOTAL_STARS,
} from '../src/data/cosmos';
import { newState } from '../src/state';

const day = (d: number) => new Date(2026, 11, d, 12);

describe('Sternenhimmel', () => {
  it('Sternenbilder sind gültig', () => {
    for (const c of CONSTELLATIONS) {
      for (const [a, b] of c.lines) { expect(a).toBeLessThan(c.pts.length); expect(b).toBeLessThan(c.pts.length); }
      expect(c.bonusText.length).toBeGreaterThan(3);
    }
    expect(TOTAL_STARS).toBe(CONSTELLATIONS.reduce((a, c) => a + c.pts.length, 0));
    expect(starSlot(TOTAL_STARS)).toBeNull();
  });
  it('vor der Freischaltung gibt es keine Sterne', () => {
    const s = newState();
    expect(earnStars(s, day(1))).toEqual([]);
    expect(s.cosmos.pending).toBe(0);
  });
  it('ein Stern pro Tag, keine Strafe für verpasste Tage', () => {
    const s = newState();
    s.totals.maxDepth = 36; // Sternenhimmel ab COSMOS_DEPTH (Runde 17: 36 m)
    const a = earnStars(s, day(1));
    expect(a.map(x => x.src).sort()).toEqual(['meilenstein', 'tag']);
    expect(earnStars(s, day(1))).toEqual([]); // gleicher Tag: nichts
    expect(earnStars(s, day(9)).length).toBe(1); // 8 Tage weg: wieder einer, nichts verloren
    expect(s.cosmos.days).toBe(2);
    expect(s.cosmos.pending).toBe(3);
  });
  it('Meilensteine und Sternenstaub zählen je einmal', () => {
    const s = newState();
    s.totals.maxDepth = 500; s.kern.count = 12; s.xp.lvl = 60;
    s.wx = { stars: STARDUST_PER_STAR * 2 + 3 };
    const got = earnStars(s, day(1));
    expect(got.filter(x => x.src === 'meilenstein').length).toBe(MILESTONES.length);
    expect(got.filter(x => x.src === 'staub').length).toBe(2);
    expect(earnStars(s, day(1))).toEqual([]);
  });
  it('Sterne füllen die Sternenbilder der Reihe nach, volle geben den Bonus', () => {
    const s = newState();
    s.cosmos.pending = CONSTELLATIONS[0].pts.length;
    let last = null;
    while (s.cosmos.pending > 0) last = placeStar(s);
    expect(last?.completed).toBe(true);
    expect(litIn(s.cosmos.placed, 0)).toBe(CONSTELLATIONS[0].pts.length);
    expect(cosmosBonus(s).dmg).toBeCloseTo(0.03);
  });
  it('Bonus ist gedeckelt und klein, Extra-Sterne nach dem letzten Bild', () => {
    const s = newState();
    s.cosmos.placed = TOTAL_STARS; s.cosmos.pending = 2;
    const b = cosmosBonus(s);
    expect(b.dmg).toBeLessThanOrEqual(0.1);
    expect(b.ore).toBeLessThanOrEqual(0.08);
    expect(b.speed).toBeLessThanOrEqual(0.1);
    expect(placeStar(s)?.extra).toBe(true);
    expect(s.cosmos.placed).toBe(TOTAL_STARS);
  });
  it('alte Spielstände laden ohne Sternenhimmel', () => {
    expect(readCosmos(undefined)).toEqual(newCosmos());
    expect(readCosmos({ placed: '4', pending: -2, ms: { d30: 1, x: 0 } }).placed).toBe(4);
  });
});
