import { describe, it, expect } from 'vitest';
import { paintChasm, paintVeil, chasmCenter } from '../src/world/chasmart';
import { chasmProfile } from '../src/world/field';

const B = 16;
describe('Schlucht-Optik (Runde 22)', () => {
  const rows = 30, prof = chasmProfile(rows, 99, 8), cx = (y: number) => 12 + prof[y];
  const a = paintChasm(cx, rows, B, 5);
  const px = (x: number, y: number) => (y * a.w + x) * 4;

  it('malt in den Schlucht-Zellen alles deckend, daneben nur kleine Felskeile an Reihen-Sprüngen', () => {
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const row = Math.floor(y / B), cell = Math.floor(x / B) + a.x0, c0 = cx(row);
      const al = a.data[px(x, y) + 3];
      if (cell === c0 || cell === c0 + 1) { expect(al).toBe(255); continue; }
      if (!al) continue;
      // Keil nur direkt neben der Schlucht und nur, wo die Nachbarreihe versetzt ist, höchstens 11 px tief
      expect(cell === c0 - 1 || cell === c0 + 2).toBe(true);
      const nb = [row - 1, row + 1].filter(r => r >= 0 && r < rows).map(cx);
      expect(nb.some(c => c !== c0)).toBe(true);
      const u = cell === c0 - 1 ? c0 * B - (x + a.x0 * B) : (x + a.x0 * B) - (c0 + 2) * B;
      expect(u).toBeLessThan(11.5);
    }
  });

  it('der Abgrund reißt nie ab: jede Pixelzeile hat tiefe Pixel', () => {
    for (let y = 0; y < a.h; y++) {
      let dark = 0;
      for (let x = 0; x < a.w; x++) { const o = px(x, y); if (a.data[o + 3] && a.data[o] + a.data[o + 1] + a.data[o + 2] < 60) dark++; }
      expect(dark).toBeGreaterThan(0);
    }
  });

  it('Mittellinie verläuft weich zwischen den Reihen', () => {
    for (let y = 1; y < rows * B; y++) expect(Math.abs(chasmCenter(cx, rows, B, y) - chasmCenter(cx, rows, B, y - 1))).toBeLessThan(2);
  });

  it('neben offener Höhle bleibt nur ein schmaler Felsrand, der Abgrund bleibt ganz', () => {
    const o = paintChasm(cx, rows, B, 5, (x, y) => x === cx(y) + 2 && y >= 10 && y < 20);
    let clear = 0;
    for (let y = 12 * B; y < 18 * B; y++) {
      const c0 = cx(Math.floor(y / B)), right = (c0 + 2 - o.x0) * B - 1;
      if (o.data[(y * o.w + right) * 4 + 3] === 0) clear++; // äußerster Pixel zur Höhle meist durchsichtig
      let dark = 0;
      for (let x = 0; x < o.w; x++) { const q = (y * o.w + x) * 4; if (o.data[q + 3] && o.data[q] + o.data[q + 1] + o.data[q + 2] < 60) dark++; }
      expect(dark).toBeGreaterThan(0);
    }
    expect(clear).toBeGreaterThan(6 * B * 0.5);
    // weiter weg von der Höhle (linke Seite, andere Reihen) unverändert
    for (let y = 0; y < 8 * B; y++) for (let x = 0; x < o.w; x++) expect(o.data[(y * o.w + x) * 4 + 3]).toBe(a.data[(y * a.w + x) * 4 + 3]);
  });

  it('gleiche Saat = gleiches Bild', () => {
    expect(paintChasm(cx, rows, B, 5).data).toEqual(a.data);
  });

  it('Areal-Schleier nur im Areal, dunkler an der Wand', () => {
    const v = paintVeil(10, 10, 4, [200, 100, 50], 3, x => x < 6, (u) => u);
    for (let y = 0; y < v.h; y++) for (let x = 24; x < v.w; x++) expect(v.data[(y * v.w + x) * 4 + 3]).toBe(0);
    const near = v.data[(20 * v.w + 1) * 4 + 3], far = v.data[(20 * v.w + 18) * 4 + 3];
    expect(near).toBeGreaterThan(far);
  });
});
