import { describe, expect, it } from 'vitest';
import { aoAlpha, AO_MAX, AO_R, caveSoft, fadeIn, FADE_MS, mainCave, maskAt, planDrips, reliefAt, reliefStep, wandTon } from '../src/world/backwall';

/** Kleine Höhlen-Karte zum Prüfen: ein Rechteck aus Art 1 in Art 0. */
function rectMap(w: number, h: number, x0: number, y0: number, x1: number, y1: number) {
  return { w, h, sub: (x: number, y: number) => (x >= x0 && x < x1 && y >= y0 && y < y1 ? 1 : 0) };
}

describe('Höhlen-Rückwand (Runde 22)', () => {
  it('Runde 54: neue Rückwand blendet weich ein, vorher zeigt sie die größte Höhle', () => {
    expect(fadeIn(0)).toBe(0);
    expect(fadeIn(FADE_MS)).toBe(1);
    for (let t = 0; t < FADE_MS; t += 16) expect(fadeIn(t + 16) - fadeIn(t)).toBeLessThan(0.05);
    expect(mainCave(rectMap(20, 20, 0, 0, 5, 5))).toBe(0);
    expect(mainCave(rectMap(20, 20, 0, 0, 18, 18))).toBe(1);
  });

  it('Relief liegt zwischen 0 und 1 und ist fest je Saat', () => {
    for (let i = 0; i < 200; i++) {
      const v = reliefAt(i * 37, i * 11, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(reliefAt(i * 37, i * 11, 5)).toBe(v);
    }
  });

  it('Runde 52: Licht läuft in den Schatten am Fels aus, ohne harte Kante', () => {
    for (const relief of [-0.12, -0.06, 0, 0.1]) {
      expect(wandTon(relief, 0)).toBeCloseTo(relief, 6);
      let vor = wandTon(relief, 0);
      for (let ao = 0; ao <= AO_MAX; ao += 0.005) {
        const v = wandTon(relief, ao);
        expect(v - vor).toBeGreaterThanOrEqual(-1e-9);
        expect(v - vor).toBeLessThan(0.01);
        vor = v;
      }
      expect(wandTon(relief, AO_MAX)).toBeCloseTo(AO_MAX, 6);
    }
  });

  it('Relief-Stufen bleiben 0..4 und nutzen hell und dunkel', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) {
      const s = reliefStep(i / 400, i, i >> 2);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(4);
      seen.add(s);
    }
    expect(seen.has(0) && seen.has(4)).toBe(true);
  });

  it('Schatten am Fels wird mit dem Abstand schwächer und endet', () => {
    expect(aoAlpha(0)).toBeCloseTo(AO_MAX);
    let prev = Infinity;
    for (let d = 0; d <= AO_R; d += 0.25) { const a = aoAlpha(d); expect(a).toBeLessThanOrEqual(prev); prev = a; }
    expect(aoAlpha(AO_R)).toBe(0);
  });

  it('Taschen-Maske: innen voll, außen leer, Rand weich statt Treppe', () => {
    const m = rectMap(40, 40, 10, 10, 30, 30), soft = caveSoft(m, 1);
    expect(maskAt(soft, 40, 40, 80, 80, 1)).toBe(1);       // Mitte (Teil 20)
    expect(maskAt(soft, 40, 40, 4, 4, 1)).toBe(0);         // weit draußen
    // über die Grenze bei Teil 10 (Welt-Pixel 40) gibt es Zwischenwerte
    const vals = new Set<number>();
    for (let y = 40; y < 120; y += 2) for (let x = 28; x < 52; x++) vals.add(Math.round(maskAt(soft, 40, 40, x, y, 1) * 10));
    expect(vals.size).toBeGreaterThan(4);
  });

  it('Tropfsteine liegen im Feld, in Gruppen, fest je Saat', () => {
    const a = planDrips(1536, 544, 7), b = planDrips(1536, 544, 7);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(5);
    for (const d of a) { expect(d.x).toBeGreaterThanOrEqual(0); expect(d.x).toBeLessThan(1536); expect(d.len).toBeGreaterThan(0); }
    expect(a.some(d => d.up)).toBe(true);
    expect(a.some(d => !d.up)).toBe(true);
  });
});
