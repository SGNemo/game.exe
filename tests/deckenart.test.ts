import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DECKEN_PAL, deckenPixel } from '../src/world/deckenart';
import { TRAEUME, UR_GESCHENKE, WERKZEUGE } from '../src/data/schlank';

describe('Steindecken und Werkbank-Bilder', () => {
  it('jede Sorte: feste Saat, volles Bild, dunkle Kante oben und unten, genug Farbstufen', () => {
    for (const t of ['wucht', 'knall', 'klang'] as const) {
      const a = deckenPixel(t, 320, 32, 77);
      expect(a).toEqual(deckenPixel(t, 320, 32, 77));
      expect(a).not.toEqual(deckenPixel(t, 320, 32, 78));
      expect(Math.max(...a)).toBeLessThan(DECKEN_PAL[t].length);
      expect(new Set(a).size).toBeGreaterThanOrEqual(8);
      for (let x = 0; x < 320; x++) { expect(a[x]).toBe(0); expect(a[31 * 320 + x]).toBe(0); }
    }
  });
  it('auch mit krummen Saaten und einer einzelnen Reihe', () => { for (const s of [-5, 0, 2 ** 31 - 1]) expect(deckenPixel('klang', 48, 16, s).length).toBe(768); });
  it('jedes Werkzeug jedes Geschenk und jeder Traum hat ein Bild', () => {
    const an = JSON.parse(readFileSync('assets/sprites.json', 'utf8')).sprites.werkzeug.animations;
    for (const w of WERKZEUGE) expect(an[w.id], w.id).toBeTruthy();
    for (const t of TRAEUME) expect(an['traum_' + t.id], t.id).toBeTruthy();
    for (const g of UR_GESCHENKE) expect(an['ur_' + g.id], g.id).toBeTruthy();
  });
});
