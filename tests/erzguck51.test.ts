import { describe, expect, it } from 'vitest';
import { PEEK_STEP, peekOk, peekSpot } from '../src/world/orecalm';

describe('Erz-Guck-Kugel (Runde 51)', () => {
  it('sitzt nur auf einem Teil der Erz-Blöcke, dicke Adern immer', () => {
    let n = 0;
    for (let i = 0; i < 3000; i++) { const hh = (i * 2654435761) >>> 0; if (peekOk(1, hh, true)) n++; expect(peekOk(2, hh, true)).toBe(true); expect(peekOk(2, hh, false)).toBe(false); }
    expect(n / 3000).toBeGreaterThan(0.8 / PEEK_STEP);
    expect(n / 3000).toBeLessThan(1.2 / PEEK_STEP);
  });
  it('wechselt die Stelle je Block und bleibt im Block', () => {
    const spots = new Set<string>();
    for (let i = 0; i < 200; i++) { const [x, y] = peekSpot((i * 2654435761) >>> 0); expect(Math.abs(x)).toBeLessThanOrEqual(6); expect(Math.abs(y)).toBeLessThanOrEqual(6); spots.add(`${x},${y}`); }
    expect(spots.size).toBeGreaterThanOrEqual(6);
  });
});
