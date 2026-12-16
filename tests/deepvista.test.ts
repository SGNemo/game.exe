import { describe, expect, it } from 'vitest';
import { BREAK_CHARGE, BREAK_END, BREAK_PEAK, breakWhite, islandSpots, kernRow, TILE_H, TILE_W, tileVariant, VARIANTS, VISTA_STYLES, vistaStyleOf } from '../src/world/deepvista';
import { CAVES } from '../src/world/scenery';

describe('Ferne Kulisse der tiefsten Höhlen', () => {
  it('Aschefeld, Urfeuer und Leere haben eine Kulisse, flache Höhlen nicht', () => {
    for (const id of VISTA_STYLES) {
      expect(CAVES.some(c => c.id === id)).toBe(true);
      expect(vistaStyleOf(id)).toBe(id);
    }
    expect(vistaStyleOf('dirt')).toBeNull();
    expect(vistaStyleOf('eis')).toBeNull();
  });

  it('Kachel-Variante ist fest je Ort und im Bereich', () => {
    for (const st of VISTA_STYLES) for (let x = -5; x < 5; x++) for (let y = -5; y < 5; y++) {
      const v = tileVariant(st, x, y);
      expect(v).toBe(tileVariant(st, x, y));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(VARIANTS);
    }
  });

  it('schwebende Inseln bleiben ganz in ihrer Kachel (keine Nähte)', () => {
    for (let v = 0; v < VARIANTS; v++) for (const [x, y, w] of islandSpots(v)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(TILE_W);
      expect(y - 10).toBeGreaterThanOrEqual(0); // Kristalle oben
      expect(y + Math.round(w * 0.6) + 20).toBeLessThanOrEqual(TILE_H); // Steinchen unten
    }
  });
});

describe('Kern-Naht und Kernbruch-Moment', () => {
  it('findet die Zeile der Kern-Tiefe nur im passenden Feld', () => {
    expect(kernRow(130, 20, 40, 140)).toBe(20);
    expect(kernRow(140, 20, 40, 140)).toBe(0);
    expect(kernRow(100, 20, 40, 140)).toBe(-1);
    expect(kernRow(160, 20, 40, 140)).toBe(-1);
  });

  it('Überblendung steigt und fällt weich, ist am Höhepunkt ganz hell', () => {
    expect(breakWhite(0)).toBe(0);
    expect(breakWhite(BREAK_CHARGE)).toBe(0);
    expect(breakWhite(BREAK_PEAK)).toBeCloseTo(1, 5);
    expect(breakWhite(BREAK_END)).toBe(0);
    // keine Sprünge: zwischen zwei Bildern (1/60 s) ändert sich die Helligkeit nur wenig
    let prev = 0;
    for (let t = 0; t <= BREAK_END; t += 1 / 60) { const w = breakWhite(t); expect(Math.abs(w - prev)).toBeLessThan(0.07); prev = w; }
  });
});
