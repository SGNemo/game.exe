import { describe, expect, it } from 'vitest';
import { CaveMap, bleedMap, caveMix, pocketSquash, POCKET_FROM } from '../src/world/cavemix';
import { CAVES } from '../src/world/scenery';
import { duneFade, rowShift, TILE_H, TILE_W, VISTA_STYLES } from '../src/world/deepvista';

describe('Runde 22: weicher Höhlen-Hintergrund', () => {
  it('Seitenhöhlen-Grenzen sind keine langen geraden Linien', () => {
    // in keiner Spalte gibt es über 12 m eine senkrechte Grenze zwischen zwei Seitenhöhlen an derselben Stelle
    let longest = 0;
    for (let x = -40; x < 40; x += 0.25) {
      let run = 0;
      for (let d = 60; d < 300; d += 0.25) {
        const a = caveMix(x, d), b = caveMix(x + 0.25, d);
        const edge = a !== b && a >= CAVES.length && b >= CAVES.length;
        run = edge ? run + 0.25 : 0;
        longest = Math.max(longest, run);
      }
    }
    expect(longest).toBeLessThan(3);
  });

  it('Taschen werden in hohen Feldern gestaucht, nie gestreckt', () => {
    expect(pocketSquash(0.2)).toBe(1);
    expect(pocketSquash(3)).toBeGreaterThan(3);
    expect(pocketSquash(100)).toBeLessThanOrEqual(6);
    for (let x = -10; x < 10; x++) expect(caveMix(x, POCKET_FROM - 1, false, 4)).toBeLessThan(CAVES.length);
  });

  it('Farbübergang liegt nur an Grenzen und wird nach außen schwächer', () => {
    const f = { cols: 40, rows: 30, depth0: 160, span: 12, side: () => 0 };
    const m = new CaveMap().sync(f);
    const { other, near } = bleedMap(m);
    let edges = 0;
    for (let i = 0; i < other.length; i++) {
      if (other[i] < 0) { expect(near[i]).toBe(0); continue; }
      expect(other[i]).not.toBe(m.data[i]);
      expect(near[i]).toBeGreaterThan(0);
      expect(near[i]).toBeLessThanOrEqual(1);
      if (near[i] > 0.85) edges++;
    }
    expect(edges).toBeGreaterThan(0);
  });

  it('Asche-Dünen verblassen nach unten bis 0 (keine Kante zwischen Kachel-Reihen)', () => {
    for (const top of [70, 90, 104]) {
      expect(duneFade(top, top)).toBe(1);
      expect(duneFade(TILE_H, top)).toBeCloseTo(0, 5);
      let prev = 1;
      for (let y = top; y <= TILE_H; y++) { const a = duneFade(y, top); expect(a).toBeLessThanOrEqual(prev + 1e-9); prev = a; }
    }
  });

  it('Kachel-Reihen sind seitlich versetzt, fest je Reihe', () => {
    for (const st of VISTA_STYLES) {
      const set = new Set<number>();
      for (let ty = -6; ty < 6; ty++) {
        const s = rowShift(st, ty);
        expect(s).toBe(rowShift(st, ty));
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThan(TILE_W);
        set.add(s);
      }
      expect(set.size).toBeGreaterThan(6);
    }
  });
});
