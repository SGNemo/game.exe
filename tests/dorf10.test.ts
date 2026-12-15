import { describe, expect, it } from 'vitest';
import { BUILD_REQ, BUILDINGS, HOUSE_STYLE_NAMES, HOUSE_STYLES, HOUSE_TIERS, SLOTS, villageStats, wishRoll } from '../src/data/village';
import { biomeChoices, surfaceBiome, SURFACE_BIOMES } from '../src/data/surface';
import { UPGRADE_BY_ID } from '../src/data/upgrades';
import { SHOP_LEVEL } from '../src/data/shop';
import { readHome } from '../src/state';

const lv = (m: Record<string, number>) => (id: string) => m[id] || 0;

describe('Dorf Runde 10', () => {
  it('neue Gebäude haben Upgrade, Bauplan, Laden-Level und Bauplatz', () => {
    for (const id of ['greenhouse', 'wishwell', 'townhall']) {
      expect(BUILDINGS).toContain(id);
      expect(SLOTS).toContain(id);
      expect(UPGRADE_BY_ID[id]?.max, id).toBeGreaterThan(0);
      expect(BUILD_REQ[id], id).toBeTruthy();
      expect(SHOP_LEVEL[id], id).toBeGreaterThanOrEqual(13);
    }
  });
  it('Häuser ausbauen hat eine Stufe je Namen', () => {
    expect(UPGRADE_BY_ID.houselvl.max).toBe(HOUSE_TIERS.length - 1);
    expect(HOUSE_STYLE_NAMES.length).toBe(HOUSE_STYLES.length);
  });
  it('Rathaus macht Dorf-Zeitgeber schneller, ohne Rathaus bleibt alles wie vorher', () => {
    const base = villageStats(lv({ bakery: 1, bank: 1, cardshop: 1, belltower: 1 }));
    expect(base.bankEvery).toBe(60);
    const th = villageStats(lv({ bakery: 1, bank: 1, cardshop: 1, belltower: 1, townhall: 5 }));
    expect(th.rushEvery).toBeCloseTo(base.rushEvery / 1.4);
    expect(th.bankEvery).toBeCloseTo(60 / 1.4);
    expect(th.packEveryMin).toBeCloseTo(base.packEveryMin / 1.4);
  });
  it('Gewächshaus: Feste stärker und öfter, aber gedeckelt', () => {
    const v = villageStats(lv({ greenhouse: UPGRADE_BY_ID.greenhouse.max! }));
    expect(v.festPower).toBeLessThanOrEqual(1.3 + 1e-9);
    expect(v.festGapMult).toBeGreaterThanOrEqual(0.75);
  });
  it('Wunschbrunnen: meist Erz, selten ein Pack', () => {
    const n = 1000, c: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const k = wishRoll(i / n, 3).kind; c[k] = (c[k] || 0) + 1; }
    expect(c.pack).toBe(50);
    expect(c.ore).toBeGreaterThan(500);
    expect(villageStats(lv({ wishwell: 1 })).wishEveryMin).toBe(20);
    expect(villageStats(lv({})).wishEveryMin).toBe(0);
  });
  it('Biom wählen: nur besuchte Biome, sonst weiterziehen', () => {
    expect(biomeChoices({ kern: { count: 0 } } as never)).toEqual([0]);
    expect(biomeChoices({ kern: { count: 2 } } as never)).toEqual([0, 1, 2]);
    expect(biomeChoices({ kern: { count: 40 } } as never).length).toBe(SURFACE_BIOMES.length);
    expect(surfaceBiome({ kern: { count: 3 } } as never).id).toBe(SURFACE_BIOMES[3].id);
    expect(surfaceBiome({ kern: { count: 3 }, home: { biome: 1 } } as never).id).toBe(SURFACE_BIOMES[1].id);
    expect(surfaceBiome({ kern: { count: 1 }, home: { biome: 4 } } as never).id).toBe(SURFACE_BIOMES[1].id); // noch nicht besucht
  });
  it('Haus-Stile und Biom werden sicher eingelesen', () => {
    expect(readHome(null)).toEqual({});
    expect(readHome({ styles: { 0: 3, 1: 99, 2: 'x' }, biome: 2 })).toEqual({ styles: { 0: 3 }, biome: 2 });
  });
});
