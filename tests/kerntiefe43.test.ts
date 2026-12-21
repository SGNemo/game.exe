import { describe, expect, it } from 'vitest';
import { KERN_DEPTH, KERN_GAP, KERN_GAP_FIRST, KERN_STEP, canKernbruch, doKernbruch, kernDepth } from '../src/data/progress';
import { newState } from '../src/state';

describe('Kern wandert unter die Rekordtiefe (Runde 43)', () => {
  it('erster Kern bleibt bei 140 m', () => {
    const s = newState();
    expect(kernDepth(s)).toBe(KERN_DEPTH);
  });
  it('nach einem Bruch liegt der Kern unter der tiefsten Stelle', () => {
    const s = newState();
    s.run.maxDepth = 171;
    doKernbruch(s);
    expect(kernDepth(s)).toBe(171 + KERN_GAP_FIRST); // Runde 44: nach dem 1. Bruch tiefer
    s.run.maxDepth = 165;
    expect(canKernbruch(s)).toBe(false);
  });
  it('ab dem 2. Bruch wieder der normale Abstand', () => {
    const s = newState();
    s.kern.count = 2; s.kern.best = 200;
    expect(kernDepth(s)).toBe(200 + KERN_GAP);
  });
  it('nie flacher als die alte Regel', () => {
    const s = newState();
    s.kern.count = 4; s.kern.best = 150;
    expect(kernDepth(s)).toBe(KERN_DEPTH + 4 * KERN_STEP);
  });
});
