import { describe, expect, it } from 'vitest';
import { muerbAnteil, muerbStufe, spaltHier, spaltTiefe, teilPixel, TEILE } from '../src/world/muerb';
import { HUEGEL_H, HUEGEL_MIN, HUEGEL_PAL, HUEGEL_W, huegelPixel } from '../src/world/vorhuegel';

describe('Schlanke Fassung: mürbes Gestein', () => {
  it('ohne Vorarbeit ist nichts gesprungen, danach nur mehr, nie weniger', () => {
    const zahl = (r: number) => { let n = 0; for (let x = 0; x < 40; x++) for (let y = 0; y < 40; y++) if (muerbStufe(r, x, y) >= 0) n++; return n / 1600; };
    expect(muerbAnteil(1)).toBe(0); expect(zahl(0.9)).toBe(0);
    for (let x = 0; x < 20; x++) for (let r = 0, a = -1; r < 9; r += 0.5) { const n = muerbStufe(r, x, 7); expect(n).toBeGreaterThanOrEqual(a); a = n; }
    expect(zahl(5) - zahl(2)).toBeGreaterThan(0.25); // eine lange Pause sieht man deutlich
    expect(zahl(30)).toBeGreaterThan(0.7);
    expect([1, 2, 5, 9].map(spaltTiefe)).toEqual([0, 1, 3, 4]);
    for (let x = 0; x < 60; x++) if (spaltHier(x, 4)) expect(spaltHier(x + 1, 4) && spaltHier(x + 2, 4)).toBe(false);
  });
  it('Bruchstücke haben einen dunklen Rand und sind verschieden', () => {
    for (const art of ['unten', 'oben'] as const) {
      const alle = Array.from({ length: TEILE }, (_, v) => teilPixel(art, v));
      for (const p of alle) expect(p.includes(1)).toBe(true);
      expect(new Set(alle.map(p => p.join(''))).size).toBe(TEILE);
    }
  });
  it('der Waldhügel deckt die gerade Kante unter den Bergen überall ab', () => {
    const p = huegelPixel();
    for (let x = 0; x < HUEGEL_W; x++) for (let y = 0; y < HUEGEL_MIN - 2; y++) expect(p[(HUEGEL_H - 1 - y) * HUEGEL_W + x]).toBeGreaterThan(0);
    expect(Math.max(...p)).toBeLessThan(HUEGEL_PAL.length);
  });
});
