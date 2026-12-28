import { describe, expect, it } from 'vitest';
import { lavaStufe, N, O, paintLavaCell, randAbstand, S, W } from '../src/world/lavaart';

describe('Lava als eine Masse (Runde 52)', () => {
  it('lässt zwischen Nachbarn keine Lücke', () => {
    const d = new Uint8ClampedArray(16 * 16 * 4);
    paintLavaCell(d, 16, 0, 0, 48, 80, 255, 3, 'lava');
    for (let i = 3; i < d.length; i += 4) expect(d[i]).toBe(255);
  });
  it('hat außen einen dunklen Rand und runde Ecken', () => {
    expect(lavaStufe(0, 0, randAbstand(0, 0, 0), 0)).toBe(-1);
    expect(randAbstand(8, 0, O | S | W)).toBeLessThan(1);
    expect(randAbstand(8, 0, N | O | S | W)).toBeGreaterThan(5);
    expect(lavaStufe(5, 5, 1.55, 0)).toBeLessThanOrEqual(0);
  });
});
