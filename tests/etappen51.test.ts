import { describe, expect, it } from 'vitest';
import { ETAPPEN, ETAPPE_AB, ETAPPE_MAX, etappenLohn, hatEtappen, stepEtappen } from '../src/data/etappen';
import { BREAKER_KERN, BREAKER_STEPS, breakerWait, newBreaker, stepBreaker } from '../src/data/breaker';
import { breakerState } from '../src/data/wall';

describe('Etappen großer Ebenen (Runde 51)', () => {
  it('nur in der Tiefe', () => {
    expect(hatEtappen(0)).toBe(false);
    expect(hatEtappen(ETAPPE_AB)).toBe(true);
  });
  it('jede Marke zahlt einmal, neue Ebene fängt neu an', () => {
    const e = { l: -1, n: 0, t: 0 };
    let hits = 0;
    for (let i = 0; i <= 100; i++) if (stepEtappen(e, 7, i / 100, 1) > 0) hits++;
    expect(hits).toBe(ETAPPEN.length);
    expect(stepEtappen(e, 7, 0.5, 1)).toBe(0);
    stepEtappen(e, 8, 0, 1);
    expect(e).toEqual({ l: 8, n: 0, t: 0 });
  });
  it('alter Stand mitten in der Ebene: schon Geschafftes zahlt nicht nach', () => {
    const e = { l: -1, n: 0, t: 0 };
    expect(stepEtappen(e, 3, 0.6, 1)).toBe(0);
    expect(e.n).toBe(2);
  });
  it('Lohn wächst mit der Zeit und ist gedeckelt', () => {
    expect(etappenLohn(100)).toBeCloseTo(10);
    expect(etappenLohn(1e6)).toBe(ETAPPE_MAX);
  });
});

describe('Wand-Brecher nach dem 1. Kernbruch (Runde 51)', () => {
  const secs = (kerns: number) => { const b = newBreaker(); let t = 0; while (!stepBreaker(b, 1, ++t, kerns)); return { t, b }; };
  it('kommt früher und wirkt kürzer, im ersten Lauf wie immer', () => {
    expect(secs(0).b.boost).toBe(BREAKER_STEPS[0].sec);
    const k = secs(1);
    expect(k.t).toBeLessThan(secs(0).t / 2);
    expect(k.b.boost).toBeCloseTo(BREAKER_STEPS[0].sec * BREAKER_KERN.sec);
  });
  it('die Anzeige nennt dieselbe Restzeit', () => {
    const b = newBreaker();
    expect(breakerState(b, breakerWait(1) - 1, 1)).toBeNull();
    const st = breakerState(b, breakerWait(1), 1)!;
    expect(st.left).toBeCloseTo(BREAKER_STEPS[0].charge * BREAKER_KERN.charge);
    expect(st.adapt).toBe(true);
  });
});
