import { describe, expect, it } from 'vitest';
import { newBreaker, stepBreaker, BREAKER_WAIT, BREAKER_STEPS } from '../src/data/breaker';
import { breakerLine, breakerState, clock, kernPayoffText } from '../src/data/wall';

describe('Wände erklären (Runde 43, Vorbild It\'s Fine)', () => {
  it('keine Wand = kein Brecher-Stand', () => {
    expect(breakerState(newBreaker(), 10)).toBeNull();
  });
  it('Brecher lädt: Restzeit und Faktor stimmen mit stepBreaker überein', () => {
    const b = newBreaker();
    let stall = 0;
    for (let i = 0; i < 400; i++) { stall += 1; stepBreaker(b, 1, stall); }
    const st = breakerState(b, stall)!;
    expect(st.charging).toBe(true);
    expect(st.mult).toBe(BREAKER_STEPS[0].mult);
    expect(st.left).toBeCloseTo(BREAKER_STEPS[0].charge - (400 - BREAKER_WAIT + 1), 5);
    // bis zum Schub weiterlaufen
    let fired = false;
    for (let i = 0; i < 1000 && !fired; i++) { stall += 1; fired = stepBreaker(b, 1, stall); }
    expect(fired).toBe(true);
    const on = breakerState(b, stall)!;
    expect(on.active).toBe(true);
    expect(breakerLine(on)).toContain('wirkt');
  });
  it('Texte', () => {
    expect(clock(65)).toBe('1:05');
    expect(kernPayoffText({ gain: 10, dmg: 2.56, ore: 1.5 }, '10 Kernsplitter')).toContain('×2,6');
    expect(kernPayoffText({ gain: 1, dmg: 1, ore: 1 }, '1 Kernsplitter')).toContain('Rückenwind');
  });
});
