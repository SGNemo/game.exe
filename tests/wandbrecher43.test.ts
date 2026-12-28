import { describe, expect, it } from 'vitest';
import { adaptFrom, adaptMult, ADAPT_FROM, ADAPT_MAX } from '../src/data/breaker';

describe('Runde 43: Wand-Brecher misst die Wand', () => {
  it('frühe Stufen und kleine Wände bleiben bei der festen Stufe', () => {
    expect(adaptMult(1, 2, 500)).toBe(2);
    expect(adaptMult(ADAPT_FROM, 5, 1.5)).toBe(5);
    expect(adaptMult(ADAPT_FROM, 5, 0)).toBe(5);
  });
  it('große Wände bekommen einen passenden, runden, gedeckelten Schub', () => {
    expect(adaptMult(ADAPT_FROM, 5, 65)).toBe(200);
    expect(adaptMult(4, 8, 7)).toBe(20);
    expect(adaptMult(4, 8, 1e9)).toBe(ADAPT_MAX);
  });
  it('Runde 45: nach dem 1. Kernbruch schon ab der 2. Stufe', () => {
    expect(adaptMult(2, 3, 65, adaptFrom(0))).toBe(3);
    expect(adaptMult(2, 3, 65, adaptFrom(1))).toBe(200);
  });
});
