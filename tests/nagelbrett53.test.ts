import { describe, expect, it } from 'vitest';
import { arrowMask, polyPixels, shadeHex } from '../src/world/marks';
import { BALL_COLOR, PlinkoExtras, type Ball } from '../src/world/plinko';
import { TRAILS } from '../src/data/cosmetics';

describe('Runde 53: großer Goldpfeil im Welt-Raster', () => {
  for (const s of [2, 3, 4]) it(`Größe ${s}: spiegelgleich, Spitze 2 Pixel, wächst mit der Form statt mit den Pixeln`, () => {
    const m = arrowMask(s);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) expect(m.on(x, y)).toBe(m.on(m.w - 1 - x, y));
    const row = (y: number) => Array.from({ length: m.w }, (_, x) => m.on(x, y)).filter(Boolean).length;
    expect(row(m.h - 1)).toBe(2);
    expect(row(m.h - 1 - (m.h - 2 * s - 1) + 1) >= row(0)).toBe(true);
    expect(m.w).toBeGreaterThanOrEqual(8 * s);
  });
});

describe('Runde 53: Linienzug und Schweif-Töne', () => {
  it('Knicke zählen nur einmal', () => {
    const p = polyPixels([[0, 0], [5, 0], [5, 5], [0, 0]]);
    expect(new Set(p.map(q => q.join())).size).toBe(p.length);
  });
  it('dunklere Töne bleiben volle Farben', () => {
    expect(shadeHex('#5aff96', 0.5)).toBe('#2d804b');
    for (const t of TRAILS) for (const c of t.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    for (const c of Object.values(BALL_COLOR)) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it('jede Kugel hat überall auf dem Brett eine Schweif-Farbe (Regenbogen links der Mitte gab undefined)', () => {
    const kinds = [undefined, 'gold', 'rainbow', 'giant', 'lucky', 'mini', 'bomb', 'bounce', 'schatz', 'laterne', 'igel', 'komet'];
    for (const kind of kinds) for (let x = -400; x <= 400; x += 7.3) for (const t of [0, 0.4, 9.7]) {
      const c = PlinkoExtras.prototype.trailColor.call({} as PlinkoExtras, { kind, x, ore: 'gibtsnicht' } as unknown as Ball, t);
      expect(shadeHex(c, 0.5)).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
