import { describe, expect, it } from 'vitest';
import { NATURAL_KINDS, materialPixels } from '../src/world/matblend';
import { SIDE_L } from '../src/world/blockblend';

const alpha = (px: Uint8ClampedArray, x: number, y: number) => px[(y * 16 + x) * 4 + 3];

describe('zäh und Eisen als Material im Gestein (Runde 22)', () => {
  it('nur zäh und Eisen', () => {
    expect([...NATURAL_KINDS].sort()).toEqual(['eisen', 'zaeh']);
  });
  it('zäh: Schichten laufen ohne Bruch über die Zellgrenze', () => {
    const a = materialPixels('zaeh', 4, 7, 0), b = materialPixels('zaeh', 5, 7, 0);
    // dunkle Linie (hohe Deckkraft) am rechten Rand von a und am linken Rand von b: meist dieselben Reihen
    let same = 0, lines = 0;
    for (let y = 0; y < 16; y++) {
      const la = alpha(a, 15, y) > 150, lb = alpha(b, 0, y) > 150;
      if (la || lb) lines++;
      if (la === lb) same++;
    }
    expect(lines).toBeGreaterThan(1);
    expect(same).toBeGreaterThanOrEqual(13);
  });
  it('Eisen: Knollen mit Metallglanz, sonst durchscheinendes Gestein', () => {
    const px = materialPixels('eisen', 3, 9, 0);
    let solid = 0, bright = 0;
    for (let p = 0; p < px.length; p += 4) {
      if (px[p + 3] > 240) solid++;
      if (px[p + 3] > 240 && px[p] > 200 && px[p + 2] > 200) bright++;
    }
    expect(solid).toBeGreaterThan(25); // Knollen sichtbar
    expect(solid).toBeLessThan(200); // kein volles Quadrat
    expect(bright).toBeGreaterThan(0);
  });
  it('zu anderen Nachbarn franst das Material aus', () => {
    const open = materialPixels('zaeh', 2, 2, 0), cut = materialPixels('zaeh', 2, 2, SIDE_L);
    expect(alpha(open, 0, 8)).toBeGreaterThan(0);
    expect(alpha(cut, 0, 8)).toBe(0);
    expect(alpha(cut, 15, 8)).toBe(alpha(open, 15, 8));
  });
});
