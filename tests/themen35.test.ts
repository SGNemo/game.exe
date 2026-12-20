import { describe, expect, it } from 'vitest';
import { ALL_CAVES } from '../src/world/scenery';
import { AREA_DENS, FAMILY_TOPS, THEME_FAMILY, areaDensity, themeIndex } from '../src/world/decotheme';
import { BIOME_HOUSE_STYLES, HOUSE_STYLES, houseStyleIn } from '../src/data/village';
import { TOP_W } from '../src/world/rocktops';

describe('Runde 35: kuratierte Themen', () => {
  it('jedes Deko-Thema hat eine Familie', () => {
    for (const c of ALL_CAVES) for (const t of c.themes) expect(THEME_FAMILY[t.name], `${c.name}: ${t.name}`).toBeDefined();
  });
  it('Familien nennen nur echte Dinge auf dem Fels', () => {
    for (const list of Object.values(FAMILY_TOPS)) for (const id of list) expect(TOP_W).toHaveProperty(id);
  });
  it('Leit-Thema überwiegt, Nachbarn teilen meist ihr Thema', () => {
    let main = 0, same = 0, n = 0;
    for (let d = 0; d < 400; d++) for (let x = 0; x < 120; x++) {
      const k = themeIndex(3, x, d, 5);
      expect(k).toBe(themeIndex(3, x, d, 5));
      expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThan(3);
      if (x > 0 && k === themeIndex(3, x - 1, d, 5)) same++;
      n++;
    }
    for (let d = 7; d < 400; d += 14) { const c = [0, 0, 0]; for (let x = 0; x < 120; x++) c[themeIndex(3, x, d, 5)]++; main += Math.max(...c) / 120; }
    expect(same / n).toBeGreaterThan(0.85);
    expect(main / Math.ceil(400 / 14)).toBeGreaterThan(0.65);
  });
  it('Dichte kommt aus der Liste', () => {
    const ds = new Set(AREA_DENS.map(a => a[0]));
    for (let x = 0; x < 50; x++) expect(ds.has(areaDensity(x, 33))).toBe(true);
  });
  it('Haus-Stile je Biom: nur aus der Auswahl, nie zwei gleiche nebeneinander', () => {
    for (const [b, set] of Object.entries(BIOME_HOUSE_STYLES)) {
      for (const st of set) expect(st).toBeLessThan(HOUSE_STYLES.length);
      expect(houseStyleIn(0, b)).toBe(set[0]);
      for (let i = 0; i < 60; i++) {
        expect(set).toContain(houseStyleIn(i, b));
        if (i >= 2) expect(houseStyleIn(i, b)).not.toBe(houseStyleIn(i - 2, b));
      }
    }
  });
});
