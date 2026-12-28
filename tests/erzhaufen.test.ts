import { describe, expect, it } from 'vitest';
import { lumpPixels } from '../src/world/orejoin';
import { M_L, M_R } from '../src/world/oreforms';

const N = 16;
const a = (px: Uint8ClampedArray, x: number, y: number) => px[(y * N + x) * 4 + 3];

describe('Erz-Haufen (verbundene Erze, Runde 30)', () => {
  const left = lumpPixels('gold', 1, M_R, 4, 7, 30)!;
  const right = lumpPixels('gold', 1, M_L, 5, 7, 30)!;

  it('läuft über die gemeinsame Kante weiter (nahtlos)', () => {
    let both = 0;
    for (let y = 0; y < N; y++) {
      const l = a(left, N - 1, y) === 255, r = a(right, 0, y) === 255;
      expect(l).toBe(r);
      if (l) both++;
    }
    expect(both).toBeGreaterThan(3);
  });

  it('an freien Seiten nur Rand, kein Erz bis an die Kante', () => {
    for (let y = 0; y < N; y++) {
      const o = (y * N) * 4;
      if (left[o + 3] === 255) expect(left[o] + left[o + 1] + left[o + 2]).toBeLessThan(150);
    }
  });

  it('ist fest je Zelle (gleiche Eingabe, gleiches Bild)', () => {
    expect(Array.from(lumpPixels('gold', 1, M_R, 4, 7, 30)!)).toEqual(Array.from(left));
  });
});
