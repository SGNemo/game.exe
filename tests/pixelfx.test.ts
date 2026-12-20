import { describe, it, expect } from 'vitest';
import { ringPixels, linePixels, pulseSpan } from '../src/world/pixelfx';

describe('Pixel-Effekte (Runde 31)', () => {
  it('Ring liegt auf ganzen Pixeln im Radius', () => {
    for (const r of [3, 10, 30]) {
      const px = ringPixels(r);
      expect(px.length).toBeGreaterThan(4);
      for (const [x, y] of px) {
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
        expect(Math.abs(Math.hypot(x, y) - r)).toBeLessThan(1);
      }
    }
  });
  it('gepunkteter Ring hat weniger Pixel', () => {
    expect(ringPixels(40, 3).length).toBeLessThan(ringPixels(40).length / 2);
  });
  it('Linie verbindet Anfang und Ende ohne Lücken', () => {
    const px = linePixels(0, 0, 13, -7);
    expect(px[0]).toEqual([0, 0]);
    expect(px[px.length - 1]).toEqual([13, -7]);
    for (let i = 1; i < px.length; i++) expect(Math.max(Math.abs(px[i][0] - px[i - 1][0]), Math.abs(px[i][1] - px[i - 1][1]))).toBe(1);
  });
  it('Funke wandert von Anfang bis Ziel und ist kurz', () => {
    expect(pulseSpan(0, 300, 14)).toEqual([0, 0]);
    const [a, b] = pulseSpan(0.5, 300, 14);
    expect((b - a) * 300).toBeLessThanOrEqual(14.001);
    expect(pulseSpan(1, 300, 14)[1]).toBe(1);
  });
});
