import { describe, expect, it } from 'vitest';
import { PLATZ_ART, PLATZ_GAP, PLATZ_BY_BIOME, PLATZ_W, platzArt, platzColor, platzFor, withOutline } from '../src/world/dorfplatz';
import { SURFACE_BIOMES } from '../src/data/surface';

const hash = (n: number) => { let x = (n | 0) * 0x45d9f3b; x = ((x >>> 16) ^ x) * 0x45d9f3b; return ((x >>> 16) ^ x) >>> 0; };

describe('Dorf-Plätze (Runde 36)', () => {
  it('jedes Biom hat Szenen, jede Szene gibt es', () => {
    for (const b of SURFACE_BIOMES) expect(PLATZ_BY_BIOME[b.id]?.length).toBeGreaterThan(0);
    for (const ids of Object.values(PLATZ_BY_BIOME)) for (const id of ids) expect(PLATZ_ART[id]).toBeTruthy();
  });
  it('Bilder sind rechteckig, passen mit Umriss in den Platz und stehen auf dem Boden', () => {
    for (const b of SURFACE_BIOMES) for (const id of Object.keys(PLATZ_ART) as (keyof typeof PLATZ_ART)[]) {
      const art = platzArt(id, b.id);
      const w = art[0].length;
      for (const r of art) expect(r.length).toBe(w);
      expect(w).toBeLessThanOrEqual(PLATZ_W);
      expect(/[^.O]/.test(art[art.length - 1])).toBe(true);
      for (const r of art) for (let x = 0; x < r.length; x++) if (r[x] !== '.' && r[x] !== 'O') expect(platzColor(r[x], x, b.id), `${id} ${r[x]}`).toBeTruthy();
    }
  });
  it('Umriss liegt nur um Gefülltes', () => {
    expect(withOutline(['.a.'])).toEqual(['..O..', '.OaO.']);
  });
  it('selten, mit Abstand, nie beim ersten Haus', () => {
    let last = -99, n = 0;
    expect(platzFor(0, 'tal', hash)).toBeNull();
    for (let i = 0; i < 400; i++) {
      const p = platzFor(i, 'tal', hash, last);
      if (p) { expect(i - last).toBeGreaterThanOrEqual(PLATZ_GAP); last = i; n++; }
    }
    expect(n).toBeGreaterThan(40);
    expect(n).toBeLessThan(100);
  });
});
