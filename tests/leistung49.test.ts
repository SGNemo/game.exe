import { describe, expect, it } from 'vitest';
import { noiseRow, paintUnexplored, unexploredLayers, vnoise } from '../src/world/chasmart';

describe('Leistung Runde 49: dunkle Seitenstollen in einem Durchgang', () => {
  it('Rauschen je Zeile gibt genau dieselben Werte wie je Pixel', () => {
    const row = new Float64Array(120);
    for (const y of [0, 3.4, 17.9]) { noiseRow(row, 7, y, 42); row.forEach((v, x) => expect(v).toBe(vnoise(x / 7, y, 42))); }
  });
  it('die drei Ebenen sind da, gespiegelt sitzt die Außenwand rechts', () => {
    const W = 80, H = 60, l = unexploredLayers(W, H, () => 60, 9), f = unexploredLayers(W, H, () => 60, 9, true);
    expect(l.length).toBe(3);
    expect(paintUnexplored(W, H, () => 60, 9, 'b')).toEqual(l[2]);
    const at = (d: Uint8ClampedArray, x: number) => d[(30 * W + x) * 4 + 3];
    expect(at(l[0], 30)).toBeGreaterThan(100);
    expect(at(l[0], 75)).toBe(0);
    for (let x = 0; x < W; x++) expect(at(f[0], W - 1 - x)).toBe(at(l[0], x));
  });
});
