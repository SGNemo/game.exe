import { describe, expect, it } from 'vitest';
import { AWAY_PLAY_SEC, coinBurst, diceSecs, diceStops, gambleAutoOn, HAND_UNTIL_KERN, mayAutoPlay, slotNearMiss, streakText } from '../src/data/gamblehand';
import type { GameState } from '../src/state';

const st = (kern: number) => ({ kern: { count: kern } }) as unknown as GameState;

describe('Glücksspiel von Hand (Runde 43)', () => {
  it('lange nur von Hand, spät automatisch, Bot immer', () => {
    expect(mayAutoPlay(st(0), 0, false)).toBe(false);
    expect(mayAutoPlay(st(HAND_UNTIL_KERN - 1), 30, false)).toBe(false);
    expect(mayAutoPlay(st(0), AWAY_PLAY_SEC, false)).toBe(true);
    expect(mayAutoPlay(st(HAND_UNTIL_KERN), 0, false)).toBe(true);
    expect(mayAutoPlay(st(0), 0, true)).toBe(true);
    expect(gambleAutoOn(st(1))).toBe(false);
  });
  it('Beinahe-Treffer und Münzregen', () => {
    expect(slotNearMiss(['kirsche', 'kirsche', 'stern'], 1)).toBe(true);
    expect(slotNearMiss(['kirsche', 'kirsche', 'kirsche'], 2)).toBe(false);
    expect(slotNearMiss(['kirsche', 'stern', 'stern'], 0)).toBe(false);
    expect(coinBurst(0)).toBe(0);
    for (let t = 1; t < 4; t++) expect(coinBurst(t + 1)).toBeGreaterThan(coinBurst(t));
    expect(streakText(1)).toBe('');
    expect(streakText(3)).toContain('3');
  });
  it('Würfel: nach einem Pasch der ersten zwei dreht der dritte länger', () => {
    const a = diceStops([4, 4, 2]), b = diceStops([4, 2, 2]);
    expect(a[2] - a[1]).toBeGreaterThan(b[2] - b[1]);
    expect(diceSecs([4, 4, 2])).toBeGreaterThan(diceSecs([4, 2, 2]));
    for (const s of [a, b]) { expect(s[0]).toBeLessThan(s[1]); expect(s[1]).toBeLessThan(s[2]); expect(s[2]).toBeLessThan(1); }
  });
});
