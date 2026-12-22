import { describe, expect, it } from 'vitest';
import { CHUTE_W, chutePixel } from '../src/world/orechute';
import { materialPixels } from '../src/world/matblend';

describe('Runde 49: Rinne und Eisen mit Struktur', () => {
  it('Rinne: Rand geschlossen, Rückwand mit vielen Holztönen, Überstand nur an den Querbalken', () => {
    const tones = new Set<string>();
    for (let y = 0; y < 96; y++) {
      for (let x = 6; x < 6 + CHUTE_W; x++) { const c = chutePixel(x, y, CHUTE_W); expect(c).not.toBe(''); tones.add(c); }
      if (y % 48 >= 5) expect(chutePixel(2, y, CHUTE_W)).toBe('');
      else expect(chutePixel(2, y, CHUTE_W)).not.toBe('');
    }
    expect(tones.size).toBeGreaterThan(7);
  });
  it('Eisen: mehr als fünf Metalltöne je Fläche, gleiche Zelle immer gleich', () => {
    const tones = new Set<string>();
    for (let g = 0; g < 6; g++) { const px = materialPixels('eisen', g, 4, 0); for (let p = 0; p < px.length; p += 4) if (px[p + 3] === 255) tones.add([px[p], px[p + 1], px[p + 2]].join()); }
    expect(tones.size).toBeGreaterThan(6);
    expect(materialPixels('eisen', 2, 4, 0)).toEqual(materialPixels('eisen', 2, 4, 0));
  });
});
