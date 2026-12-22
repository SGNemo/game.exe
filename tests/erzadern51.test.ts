import { describe, expect, it } from 'vitest';
import { aderAt, faintLook, ROCK_SEED } from '../src/world/orecalm';
import { faintPixels } from '../src/world/oresingle';

describe('Erz-Adern bei viel Erz (Runde 51b)', () => {
  it('nur ein Teil der Fläche liegt in Adern', () => {
    for (const seed of [0, ROCK_SEED]) {
      let n = 0, t = 0;
      for (let y = 0; y < 300; y++) for (let x = -30; x < 30; x++) { t++; if (aderAt(x, y, seed)) n++; }
      expect(n / t).toBeGreaterThan(0.15);
      expect(n / t).toBeLessThan(0.4);
    }
  });
  it('Adern hängen zusammen (meist ein Nachbar ebenfalls Ader)', () => {
    let a = 0, nb = 0;
    for (let y = 1; y < 200; y++) for (let x = -20; x < 20; x++) {
      if (!aderAt(x, y)) continue;
      a++;
      if (aderAt(x + 1, y) || aderAt(x - 1, y) || aderAt(x, y + 1) || aderAt(x, y - 1)) nb++;
    }
    expect(nb / a).toBeGreaterThan(0.9);
  });
  it('zart nur außerhalb der Adern und nur bei viel Erz', () => {
    expect(faintLook(1, 123456, 0.5, true)).toBeNull();
    expect(faintLook(1, 123456, 0.05, false)).toBeNull();
    let z = 0;
    for (let h = 0; h < 2000; h++) if (faintLook(h % 3, h * 2654435761 >>> 0, 0.5, false) !== null) z++;
    expect(z).toBeGreaterThan(1900);
  });
  it('zarte Körner sitzen nie in der Mitte und haben kein Weiß', () => {
    for (let v = 0; v < 48; v++) for (const g of [0, 1, 2]) {
      const px = faintPixels('leerkristall', g, v * 53 + 11)!;
      let solid = 0;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const o = (y * 16 + x) * 4;
        if (!px[o + 3]) continue;
        expect(px[o] === 255 && px[o + 1] === 255 && px[o + 2] === 255).toBe(false);
        if (px[o + 3] === 255) { solid++; expect(x >= 7 && x <= 8 && y >= 7 && y <= 8).toBe(false); }
      }
      expect(solid).toBeLessThanOrEqual(10);
    }
  });
});
