import { describe, it, expect } from 'vitest';
import { paintChasm, paintVeil, chasmCenter } from '../src/world/chasmart';
import { chasmProfile } from '../src/world/field';

const B = 16;
describe('Schlucht-Optik (Runde 22)', () => {
  const rows = 30, prof = chasmProfile(rows, 99, 8), cx = (y: number) => 12 + prof[y];
  const a = paintChasm(cx, rows, B, 5);
  const px = (x: number, y: number) => (y * a.w + x) * 4;

  it('malt die Schlucht-Zellen deckend, nur an Reihen-Sprüngen läuft der Hang schräg (höchstens eine halbe Zelle)', () => {
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const row = Math.floor(y / B), cell = Math.floor(x / B) + a.x0, c0 = cx(row);
      const al = a.data[px(x, y) + 3];
      const nb = [row - 1, row + 1].filter(r => r >= 0 && r < rows).map(cx);
      const shifted = nb.some(c => c !== c0);
      const u = cell < c0 ? c0 * B - (x + a.x0 * B) : cell > c0 + 1 ? (x + a.x0 * B) - (c0 + 2) * B : 0;
      if (cell === c0 || cell === c0 + 1) {
        if (!shifted) expect(al).toBe(255);
        continue;
      }
      if (!al) continue;
      expect(cell === c0 - 1 || cell === c0 + 2).toBe(true);
      expect(shifted).toBe(true);
      expect(u).toBeLessThan(B / 2 + 2);
    }
  });

  it('Abgrund springt an Reihengrenzen nicht versetzt', () => {
    const edge = (y: number) => { for (let x = 0; x < a.w; x++) { const o = px(x, y); if (a.data[o + 3] && a.data[o] + a.data[o + 1] + a.data[o + 2] < 60) return x; } return -1; };
    for (let r = 1; r < rows; r++) expect(Math.abs(edge(r * B) - edge(r * B - 1))).toBeLessThan(4);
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

  it('Runde 32: neben ausgegrabenen Höhlen keine Treppen und keine geraden Stücke', () => {
    for (const sd of [99, 7, 1234]) {
      const pr = chasmProfile(rows, sd, 8), c = (y: number) => 12 + pr[y];
      const o = paintChasm(c, rows, B, sd, () => true);
      const first = (y: number, dark: boolean) => {
        for (let x = 0; x < o.w; x++) { const q = (y * o.w + x) * 4; if (o.data[q + 3] && (!dark || o.data[q] + o.data[q + 1] + o.data[q + 2] < 60)) return x; }
        return -1;
      };
      let run = 0, longest = 0;
      for (let y = 1; y < o.h; y++) {
        // Abgrund und Felsrand springen von Pixelzeile zu Pixelzeile höchstens wenig (vorher bis 7 bzw. 10 px, gerade bis 39 px)
        expect(Math.abs(first(y, true) - first(y - 1, true))).toBeLessThan(6);
        expect(Math.abs(first(y, false) - first(y - 1, false))).toBeLessThan(5);
        run = first(y, false) === first(y - 1, false) ? run + 1 : 0;
        longest = Math.max(longest, run);
      }
      // keine lange senkrechte Gerade am äußeren Rand
      expect(longest).toBeLessThan(B);
    }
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
