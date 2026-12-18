import { describe, it, expect } from 'vitest';
import { newBreaker, stepBreaker, breakerMult, BREAKER_WAIT, BREAKER_CHARGE, BREAKER_SEC, BREAKER_MULT } from '../src/data/breaker';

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
