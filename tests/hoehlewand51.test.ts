import { describe, expect, it } from 'vitest';
import { cavePiece, dripSpots, dripWidth, rootFade, ROOT_FADE, SKY_MIDS, WIDE_SHARE } from '../src/world/hoehlewand';
import { h3 } from '../src/world/ambience';
import { TILE_W } from '../src/world/deepvista';

describe('Runde 51: Rückwand nur Höhle', () => {
  it('Himmels-Silhouetten (Sternbilder, Schwebe-Inseln) fallen ganz weg', () => {
    expect(SKY_MIDS.has('stern')).toBe(true);
    expect(SKY_MIDS.has('leere')).toBe(true);
    expect(cavePiece('stern', { w: 10, h: 10 }, 256)).toBe(false);
    expect(cavePiece('asche', { w: 133, h: 89, bottom: true }, 256)).toBe(false);
  });
  it('Hügel- und Horizontlinien (breit oder durchlaufend) fallen weg, einzelne Dinge bleiben', () => {
    expect(cavePiece('moos', { w: 256, h: 20, side: true, bottom: true }, 256)).toBe(false); // Hügelkette
    expect(cavePiece('geist', { w: 256, h: 12, side: true }, 256)).toBe(false); // Wellenlinie
    expect(cavePiece('schatz', { w: Math.ceil(256 * WIDE_SHARE) + 4, h: 39, bottom: true }, 256)).toBe(false); // flacher Haufen
    expect(cavePiece('koralle', { w: 148, h: 117, bottom: true }, 256)).toBe(true); // Riff bleibt
    expect(cavePiece('stube', { w: 155, h: 87 }, 256)).toBe(true); // Lichterkette oben bleibt
    expect(cavePiece('knochen', { w: 63, h: 49 }, 256)).toBe(true);
  });
  it('Tropfsteine bleiben in der Kachel (keine Nähte) und laufen spitz aus', () => {
    for (let v = 0; v < 4; v++) for (const [x, w, len] of dripSpots(v, 5, TILE_W, 20, 60, 1820, h3)) {
      expect(x - w).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(TILE_W);
      expect(len).toBeGreaterThanOrEqual(20);
      expect(dripWidth(w, len, len - 1)).toBe(1);
      expect(dripWidth(w, len, 0)).toBe(w);
    }
  });
  it('Ansatz blendet weich ein (keine gerade Kante an der Kachel-Grenze)', () => {
    expect(rootFade(0)).toBeLessThan(0.2);
    expect(rootFade(ROOT_FADE)).toBe(1);
  });
});
