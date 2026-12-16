import { describe, it, expect } from 'vitest';
import { FACIES, faciesList, faciesStrength, veinPixels, inclusionAt, veinColor } from '../src/world/rockvariety';

describe('Abwechslungsreicher Untergrund (Runde 17, nur Optik)', () => {
  it('jedes Gestein hat 3-4 Provinz-Arten, Kern-Schichten teilen eine Liste', () => {
    for (const r of ['dirt', 'loam', 'stone', 'hardstone', 'obsidian', 'magma']) {
      const l = faciesList(r);
      expect(l.length, r).toBeGreaterThanOrEqual(3);
      expect(l.length, r).toBeLessThanOrEqual(4);
      for (const f of l) { expect(f.a).toBeGreaterThan(0); expect(f.a).toBeLessThan(0.4); }
    }
    expect(faciesList('deep_kern')).toBe(FACIES.deep);
  });
  it('Provinzen: fest je Ort, gruppiert und weder überall noch nirgends', () => {
    let any = 0, full = 0, n = 0, jumps = 0;
    for (let X = -60; X < 60; X++) for (let Y = 0; Y < 200; Y++) {
      n++;
      let best = 0;
      for (let k = 0; k < 4; k++) best = Math.max(best, faciesStrength(X, Y, k));
      expect(faciesStrength(X, Y, 1)).toBe(faciesStrength(X, Y, 1));
      if (best > 0) any++;
      if (best >= 1) full++;
      // weich: von Block zu Block springt die Stärke nie von 0 auf voll
      if (Math.abs(faciesStrength(X, Y, 0) - faciesStrength(X + 1, Y, 0)) > 0.9) jumps++;
    }
    expect(any / n).toBeGreaterThan(0.35);
    expect(any / n).toBeLessThan(0.9);
    expect(full / n).toBeGreaterThan(0.05);
    expect(jumps / n).toBeLessThan(0.002);
  });
  it('Adern bleiben im Feld und sind fest je Saat', () => {
    const a = veinPixels(123, 30, 20, 0.8), b = veinPixels(123, 30, 20, 0.8);
    expect([...a.keys()]).toEqual([...b.keys()]);
    expect(a.size).toBeGreaterThan(10);
    for (const [ci, pts] of a) {
      expect(ci).toBeGreaterThanOrEqual(0);
      expect(ci).toBeLessThan(30 * 20);
      for (const p of pts) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThan(256); }
    }
    expect(veinColor('deep_kern')).toMatch(/^rgba/);
  });
  it('Einschlüsse sind selten (~4 %)', () => {
    let n = 0;
    for (let h = 0; h < 10000; h++) if (inclusionAt('stone', h * 2654435761 >>> 0)) n++;
    expect(n).toBeGreaterThan(250);
    expect(n).toBeLessThan(600);
  });
});
