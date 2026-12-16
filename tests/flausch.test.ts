import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, DEEP_KINDS, WORKERS } from '../src/data/cards';
import { UPGRADES } from '../src/data/upgrades';
import { newState } from '../src/state';
import { computeStats } from '../src/stats';
import { MIRRORABLE, SNOW_SPLASH } from '../src/data/lifekinds';

describe('Flausch-Krümel (flauschiger Schnee-Krümel)', () => {
  it('kommt als Tiefen-Karte nach dem Pilz und vor der Glut', () => {
    expect(WORKERS.flausch.sheet).toBe('krumel_flausch');
    expect(CARD_BY_ID.flausch.minDepth).toBe(DEEP_KINDS.flausch);
    expect(DEEP_KINDS.flausch).toBeGreaterThan(DEEP_KINDS.pilz);
    expect(DEEP_KINDS.flausch).toBeLessThan(DEEP_KINDS.glut);
  });
  it('Schneeballschlacht ist gedeckelt und wirkt spürbar', () => {
    const s = newState();
    s.cards.flausch = 1;
    const a = computeStats(s);
    expect(a.flausch).toBe(1);
    const u = UPGRADES.find(x => x.id === 'schneeball')!;
    expect(u.needCard).toBe('flausch');
    expect(u.max).toBeLessThanOrEqual(8);
    s.upgrades.schneeball = u.max!;
    const b = computeStats(s);
    expect(b.snowEvery).toBeLessThan(a.snowEvery);
    expect(b.snowN).toBeGreaterThan(a.snowN);
    expect(b.snowN).toBeLessThanOrEqual(4);
    expect(b.snowMult).toBeGreaterThan(a.snowMult);
    expect(SNOW_SPLASH).toBeLessThan(0.5);
  });
  it('der Spiegel kann Schneebälle nachmachen', () => {
    expect(MIRRORABLE as readonly string[]).toContain('flausch');
  });
});
