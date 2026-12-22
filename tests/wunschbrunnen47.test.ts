import { describe, expect, it } from 'vitest';
import { deserialize, newState, serialize } from '../src/state';
import { idleWish, isWish, WISH_IDLE, WISHES, wishMin, wishPrize } from '../src/data/wishwell';

describe('Wunschbrunnen (Runde 47)', () => {
  it('selbst wünschen bringt mehr, Gold geht nur nach oben, Erz bleibt klein', () => {
    for (const w of WISHES) for (const l of [1, 5, 8]) {
      const val = (m: boolean, g = false) => Object.values(wishPrize(w.id, l, m, g))[0] as number;
      expect(val(true)).toBeGreaterThan(0);
      expect(val(false)).toBeLessThanOrEqual(val(true) * WISH_IDLE + 1);
      expect(val(true, true)).toBeGreaterThan(val(true));
    }
    // höchstens ~ein Drittel des Einkommens, wenn man jeden Wunsch von Hand holt
    for (const l of [1, 5, 8]) expect(wishPrize('erz', l, true).oreSec! / (wishMin(l) * 60)).toBeLessThan(0.5);
  });
  it('Bewohner wünschen den letzten eigenen Wunsch', () => {
    expect(idleWish('kugeln', 3)).toBe('kugeln');
    expect(isWish(idleWish('quatsch', 3))).toBe(true);
    const s = newState();
    s.home = { wish: 'splitter' };
    expect(deserialize(serialize(s))!.home!.wish).toBe('splitter');
  });
});
