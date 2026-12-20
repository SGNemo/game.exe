import { describe, it, expect } from 'vitest';
import { findBackground, raggedCut, SIDE_L, SIDE_R, SIDE_U, SIDE_D } from '../src/world/blockblend';
import { edgeShift, mixOwner, MIX_AMP } from '../src/world/rockvariety';

const rgb = (r: number, g: number, b: number) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;

describe('Blöcke ohne Kachel-Raster (Runde 22, nur Optik)', () => {
  it('findet den Stein-Hintergrund eines Ding-Bildes, das Ding selbst bleibt', () => {
    const W = 16, px = new Uint32Array(W * W);
    const base = rgb(61, 52, 87), speck = rgb(42, 35, 64), shadow = rgb(18, 12, 28), gold = rgb(255, 208, 90);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      px[y * W + x] = x === 15 || y === 15 ? shadow : (x * 7 + y * 3) % 5 === 0 ? speck : base;
    }
    // Ding: 4×4 Gold mit dunklem Kern (dunkelste Randfarbe darf drin vorkommen)
    for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) px[y * W + x] = gold;
    px[7 * W + 7] = shadow;
    const bg = findBackground(px, W, 0, W, W);
    expect(bg[0]).toBe(1);
    expect(bg[15 * W + 15]).toBe(1);
    expect(bg[3 * W + 3]).toBe(1);
    for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) expect(bg[y * W + x], `${x},${y}`).toBe(0);
  });

  it('Franse nur an markierten Seiten, Mitte bleibt immer', () => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) expect(raggedCut(x, y, 0, 5)).toBe(false);
    const all = SIDE_L | SIDE_R | SIDE_U | SIDE_D;
    for (let y = 5; y < 11; y++) for (let x = 5; x < 11; x++) expect(raggedCut(x, y, all, 5)).toBe(false);
    for (let y = 0; y < 16; y++) expect(raggedCut(0, y, SIDE_L, 9)).toBe(true);
    for (let y = 0; y < 16; y++) expect(raggedCut(15, y, SIDE_L, 9)).toBe(false);
  });

  it('Gesteinsgrenze: weich gewellt und in beiden Zellen dieselbe Linie', () => {
    let maxStep = 0, moved = 0;
    for (let p = 0; p < 400; p++) {
      const a = edgeShift(3, p, true), b = edgeShift(3, p + 1, true);
      expect(Math.abs(a)).toBeLessThanOrEqual(MIX_AMP);
      maxStep = Math.max(maxStep, Math.abs(a - b));
      if (a) moved++;
    }
    expect(maxStep).toBeLessThanOrEqual(2);
    expect(moved).toBeGreaterThan(100);
    // Zelle (X, Y) links, (X+1, Y) rechts, verschiedene Gesteine: jede Welt-Spalte gehört genau einer Seite
    const X = 2, Y = 7;
    for (let py = 0; py < 16; py++) {
      const owner: string[] = [];
      for (let px = 0; px < 16; px++) owner.push(mixOwner(px, py, X, Y, false, true, false, false) === 2 ? 'R' : 'L');
      for (let px = 0; px < 16; px++) owner.push(mixOwner(px, py, X + 1, Y, true, false, false, false) === 1 ? 'L' : 'R');
      const s = owner.join('');
      expect(s, s).toMatch(/^L+R+$/);
    }
  });
});

import { openEdgeCut, SIDE_L as L30, SIDE_U as U30 } from '../src/world/blockblend';
describe('Runde 30: Kanten zum offenen Raum', () => {
  it('ohne offene Seite bleibt alles, an offener Ecke rund, Kante nur flach angeknabbert', () => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) expect(openEdgeCut(x, y, 0, 5)).toBe(false);
    expect(openEdgeCut(0, 0, L30 | U30, 5)).toBe(true);
    expect(openEdgeCut(0, 0, L30, 5) && openEdgeCut(0, 1, L30, 5) && openEdgeCut(0, 2, L30, 5) && openEdgeCut(0, 3, L30, 5)).toBe(false);
    for (let y = 0; y < 16; y++) for (let x = 3; x < 16; x++) expect(openEdgeCut(x, y, L30, 5)).toBe(false);
    expect(openEdgeCut(8, 8, L30 | U30, 5)).toBe(false);
  });
});
