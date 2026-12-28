import { describe, expect, it } from 'vitest';
import { ORE_PAL } from '../src/world/oreforms';
import { isBigOre, SINGLE_MARGIN, singlePixels } from '../src/world/oresingle';

describe('Einzel-Erze (groß und klein)', () => {
  it('nichts reicht bis an die Zell-Kante (kein abgeschnittener Rand)', () => {
    for (const o of Object.keys(ORE_PAL)) for (const big of [false, true]) for (let d = 0; d < 3; d++) for (let v = 0; v < 12; v++) {
      const px = singlePixels(o, d, v * 31 + 7, big)!;
      let solid = 0;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const a = px[(y * 16 + x) * 4 + 3];
        if (x < SINGLE_MARGIN || y < SINGLE_MARGIN || x > 15 - SINGLE_MARGIN || y > 15 - SINGLE_MARGIN) expect(a).toBe(0);
        if (a === 255) solid++;
      }
      expect(solid).toBeGreaterThan(big ? 20 : 4);
    }
  });
  it('reich = immer großer Block, sonst beide Arten', () => {
    let big = 0;
    for (let h = 0; h < 2000; h++) { expect(isBigOre(2, h * 977)).toBe(true); if (isBigOre(1, (h * 2654435761) >>> 0)) big++; }
    expect(big).toBeGreaterThan(500); expect(big).toBeLessThan(1300);
  });
});
