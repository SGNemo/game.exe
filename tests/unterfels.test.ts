import { describe, it, expect } from 'vitest';
import { planUnder, crystalArt } from '../src/world/underrock';

describe('Fels unter der Brett-Halle (Runde 29)', () => {
  const hall = { x: 760, y: 0, w: 900, h: 420 };
  const p = planUnder(2420, 1240, hall, 0x5eed);
  it('legt Schichten, Kristalle und Grotten an', () => {
    expect(p.strata.length).toBeGreaterThan(5);
    expect(p.crystals.length).toBeGreaterThan(10);
    expect(p.grottos.length).toBeGreaterThanOrEqual(2);
  });
  it('nichts liegt in der Halle', () => {
    for (const c of p.crystals) expect(c.x > hall.x - 30 && c.x < hall.x + hall.w + 30 && c.y < hall.h + 30).toBe(false);
    for (const g of p.grottos) expect(g.x < hall.x + hall.w && g.x + g.w > hall.x && g.y < hall.h).toBe(false);
  });
  it('ist fest (gleiche Saat = gleicher Plan)', () => {
    expect(planUnder(2420, 1240, hall, 0x5eed)).toEqual(p);
  });
});

describe('Kristall-Fundorte (Runde 30)', () => {
  const p = planUnder(2420, 1240, { x: 760, y: 0, w: 900, h: 420 }, 0x5eed);
  it('hat mehrere Arten und Farben', () => {
    expect(new Set(p.crystals.map(c => c.kind)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(p.crystals.map(c => c.col)).size).toBeGreaterThanOrEqual(3);
  });
  it('jedes Bild hat Kristall-Pixel und einen dunklen Umriss rundherum', () => {
    for (const c of p.crystals) {
      const a = crystalArt(c);
      let crystal = 0;
      for (let y = 1; y < a.h - 1; y++) for (let x = 1; x < a.w - 1; x++) {
        const v = a.px[y * a.w + x];
        if (v >= 5 && v <= 8) crystal++;
        if (v > 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(a.px[(y + dy) * a.w + x + dx]).not.toBe(0);
      }
      expect(crystal).toBeGreaterThan(8);
    }
  });
});

describe('Fels-Platten und Fach-Zahlen (Runde 31)', () => {
  it('Platten haben Fugen, Licht-Kanten und Schatten, und zwei Ausschnitte passen nahtlos', async () => {
    const { slabCodes } = await import('../src/world/underrock');
    const a = slabCodes(300, 200, 34, 7);
    const kinds = new Set(Array.from(a, v => v & 3));
    expect(kinds).toEqual(new Set([0, 1, 2, 3]));
    const b = slabCodes(100, 100, 34, 7, 120, 60);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) expect(b[y * 100 + x]).toBe(a[(y + 60) * 300 + x + 120]);
  });
  it('Fach-Zahlen sind kurz', async () => {
    const { binLabel } = await import('../src/world/boardart');
    expect(binLabel(5.5)).toBe('×5,5');
    expect(binLabel(149)).toBe('×149');
    expect(binLabel(1110)).toBe('×1,1K');
    expect(binLabel(16200)).toBe('×16K');
    expect(binLabel(2.5e6)).toBe('×2,5M');
  });
});
