import { describe, expect, it } from 'vitest';
import { reliefShade, RELIEF_SHADE, RELIEF_LIGHT } from '../src/world/backwall';

describe('Runde 25: ruhige Rückwand', () => {
  it('Relief ist ein weicher Verlauf ohne Sprünge und bleibt in den alten Grenzen', () => {
    let prev = reliefShade(0);
    for (let i = 1; i <= 1000; i++) {
      const v = reliefShade(i / 1000);
      expect(v).toBeLessThanOrEqual(RELIEF_SHADE[0] + 1e-9);
      expect(v).toBeGreaterThanOrEqual(-RELIEF_LIGHT - 1e-9);
      // kein Treppen-Sprung zwischen Nachbarwerten (vorher Stufen mit Raster-Dither)
      expect(Math.abs(v - prev)).toBeLessThan(0.01);
      // dunkel → hell: nie wieder dunkler
      expect(v).toBeLessThanOrEqual(prev + 1e-9);
      prev = v;
    }
  });
});
