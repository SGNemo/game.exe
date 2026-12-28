import { describe, expect, it } from 'vitest';
import { AWAY_PLAY_SEC, coinBurst, FULL_AWAY_SEC, guestPlays, LEAVE_COINS, LEAVE_DICE, diceSecs, diceStops, gambleAutoOn, HAND_UNTIL_KERN, mayAutoPlay, slotNearMiss, streakText } from '../src/data/gamblehand';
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
  it('Runde 46: Gast erst nach 15 min oder bei vollem Vorrat, lässt die letzten liegen', () => {
    expect(AWAY_PLAY_SEC).toBeGreaterThanOrEqual(600);
    // kurz weg: nichts
    expect(guestPlays(st(0), 300, false, 10, 25, LEAVE_COINS)).toBe(false);
    // lange weg: spielt, aber nicht die letzten
    expect(guestPlays(st(0), AWAY_PLAY_SEC, false, 10, 25, LEAVE_COINS)).toBe(true);
    expect(guestPlays(st(0), AWAY_PLAY_SEC, false, LEAVE_COINS, 25, LEAVE_COINS)).toBe(false);
    // voller Vorrat: schon nach kurzer Zeit, aber nicht, solange du da bist
    expect(guestPlays(st(0), FULL_AWAY_SEC, false, 25, 25, LEAVE_COINS)).toBe(true);
    expect(guestPlays(st(0), 10, false, 25, 25, LEAVE_COINS)).toBe(false);
    expect(guestPlays(st(0), FULL_AWAY_SEC, false, 24, 25, LEAVE_COINS)).toBe(false);
    // Würfelbecher (3): voll = ein Wurf, zwei bleiben
    expect(guestPlays(st(0), FULL_AWAY_SEC, false, 3, 3, LEAVE_DICE)).toBe(true);
    expect(guestPlays(st(0), AWAY_PLAY_SEC, false, 2, 3, LEAVE_DICE)).toBe(false);
    // Bot und Stammgäste: alles, aber nie ohne Vorrat
    expect(guestPlays(st(0), 0, true, 1, 25, LEAVE_COINS)).toBe(true);
    expect(guestPlays(st(HAND_UNTIL_KERN), 0, false, 1, 25, LEAVE_COINS)).toBe(true);
    expect(guestPlays(st(0), 0, true, 0, 25, LEAVE_COINS)).toBe(false);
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
