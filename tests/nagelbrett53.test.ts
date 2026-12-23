import { describe, expect, it } from 'vitest';
import { arrowMask } from '../src/world/marks';

describe('Runde 53: großer Goldpfeil im Welt-Raster', () => {
  for (const s of [2, 3, 4]) it(`Größe ${s}: spiegelgleich, Spitze 2 Pixel, wächst mit der Form statt mit den Pixeln`, () => {
    const m = arrowMask(s);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) expect(m.on(x, y)).toBe(m.on(m.w - 1 - x, y));
    const row = (y: number) => Array.from({ length: m.w }, (_, x) => m.on(x, y)).filter(Boolean).length;
    expect(row(m.h - 1)).toBe(2);
    expect(row(m.h - 1 - (m.h - 2 * s - 1) + 1) >= row(0)).toBe(true);
    expect(m.w).toBeGreaterThanOrEqual(8 * s);
  });
});
