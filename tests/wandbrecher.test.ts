import { describe, it, expect } from 'vitest';
import { newBreaker, stepBreaker, breakerMult, BREAKER_WAIT, BREAKER_CHARGE, BREAKER_SEC, BREAKER_MULT, BREAKER_STEPS, BREAKER_CALM } from '../src/data/breaker';

describe('Wand-Brecher', () => {
  it('lädt nur bei Stillstand und löst nach der Ladezeit aus', () => {
    const b = newBreaker();
    expect(stepBreaker(b, 100, BREAKER_WAIT - 1)).toBe(false);
    expect(b.charge).toBe(0);
    let fired = 0;
    for (let t = 0; t < BREAKER_CHARGE; t += 1) if (stepBreaker(b, 1, BREAKER_WAIT + t)) fired++;
    expect(fired).toBe(1);
    expect(breakerMult(b)).toBe(BREAKER_MULT);
  });
  it('Schub läuft ab, neuer Rekord setzt die Ladung zurück', () => {
    const b = newBreaker();
    b.boost = BREAKER_SEC;
    stepBreaker(b, BREAKER_SEC, 9999);
    expect(breakerMult(b)).toBe(1);
    b.charge = 500;
    stepBreaker(b, 1, 0);
    expect(b.charge).toBe(0);
  });
});

describe('Wand-Brecher wächst mit der Wand (Runde 32)', () => {
  const fire = (b: ReturnType<typeof newBreaker>) => {
    for (let t = 0; t < BREAKER_CHARGE + 1000; t += 1) if (stepBreaker(b, 1, BREAKER_WAIT + 10)) return true;
    return false;
  };
  it('jeder weitere Schub an derselben Wand ist stärker und länger', () => {
    const b = newBreaker();
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) {
      expect(fire(b)).toBe(true);
      seen.push(b.mult);
      expect(b.boost).toBe(BREAKER_STEPS[Math.min(i, BREAKER_STEPS.length - 1)].sec);
      stepBreaker(b, b.boost, BREAKER_WAIT + 10); // Schub läuft ab
    }
    expect(seen).toEqual([2, 3, 5, 8, 8, 8]);
  });
  it('nach einer Weile ohne Wand beginnt er wieder bei Stufe 1', () => {
    const b = newBreaker();
    fire(b); stepBreaker(b, b.boost, BREAKER_WAIT + 10);
    fire(b); stepBreaker(b, b.boost, BREAKER_WAIT + 10);
    expect(b.lvl).toBe(2);
    stepBreaker(b, BREAKER_CALM / 2, 0);
    expect(b.lvl).toBe(2); // kurze Pause: Stufe bleibt
    stepBreaker(b, BREAKER_CALM, 0);
    expect(b.lvl).toBe(0);
    fire(b);
    expect(b.mult).toBe(BREAKER_STEPS[0].mult);
  });
  it('an einer Dauer-Wand kommt die stärkste Stufe nach höchstens 45 Minuten', () => {
    const b = newBreaker();
    let t = 0;
    while (b.mult < 8 && t < 7200) { stepBreaker(b, 1, t); t += 1; }
    expect(b.mult).toBe(8);
    expect(t).toBeLessThanOrEqual(45 * 60);
  });
});
