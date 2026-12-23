import { describe, expect, it } from 'vitest';
import { BALL_RATE_MAX, ballLoad, ballLook, ballRate, wroll } from '../src/data/plinko';

describe('Weniger Kugeln, mehr Wirkung (Runde 52)', () => {
  it('höchstens BALL_RATE_MAX neue Kugeln je Sekunde, das Einwurf-Tempo bleibt', () => {
    for (const rate of [1, 6, 12, 75, 165]) {
      expect(ballRate(rate)).toBeLessThanOrEqual(BALL_RATE_MAX);
      expect(ballRate(rate) * ballLoad(rate)).toBeGreaterThanOrEqual(rate - 1e-9);
    }
    expect(ballLoad(5)).toBe(1);
    expect(ballLoad(75)).toBe(13);
  });
  it('schwere Kugel würfelt wie mehrere (gleicher Erwartungswert)', () => {
    const N = 20000;
    for (const [p, wt] of [[0.2, 1], [0.2, 4], [0.05, 13], [0.7, 3]]) {
      let sum = 0;
      for (let k = 0; k < N; k++) sum += wroll(p, wt, (k + 0.5) / N);
      expect(sum / N).toBeCloseTo(p * wt, 2);
    }
    expect(wroll(0.2, 1, 0.1)).toBe(1);
    expect(wroll(0.2, 1, 0.3)).toBe(0);
  });
  it('schwere Kugeln sehen etwas größer aus', () => {
    expect(ballLook()).toBe(1);
    expect(ballLook(4)).toBeGreaterThan(1);
    expect(ballLook(13)).toBeGreaterThan(ballLook(4));
  });
});
