import { describe, expect, it } from 'vitest';
import { BUILD_REQ, buildUnlocked, floorsBuilt, houseFloors, houseStyle, MAX_FLOORS } from '../src/data/village';
import { aoeStats } from '../src/data/aoe';
import { autoDropEvery } from '../src/data/plinko';
import { BIOMES, CAVES, biomeAt, biomeIndex, caveAt, caveIndex, decoAt } from '../src/world/scenery';
import { newState } from '../src/state';

describe('Häuser', () => {
  it('verteilt Stockwerke reihum mit etwas Zufall', () => {
    const f = houseFloors(6, 9);
    expect(f.reduce((a, b) => a + b, 0)).toBe(9);
    expect(Math.max(...f) - Math.min(...f)).toBeLessThanOrEqual(2);
    expect(Math.max(...f)).toBeLessThanOrEqual(MAX_FLOORS);
    expect(houseFloors(3, 100).every(n => n === MAX_FLOORS)).toBe(true);
  });
  it('Stockwerke brauchen Häuser', () => {
    const L = (u: Record<string, number>) => (id: string) => u[id] || 0;
    expect(floorsBuilt(L({ house: 2, floors: 20 }))).toBe(2 * MAX_FLOORS);
    expect(floorsBuilt(L({ house: 5, floors: 3 }))).toBe(3);
  });
  it('nie zwei gleiche Stile direkt nebeneinander', () => {
    for (let i = 2; i < 40; i++) expect(houseStyle(i)).not.toBe(houseStyle(i - 2));
  });
});

describe('Baupläne', () => {
  it('Gebäude sind erst gesperrt und werden durch Fortschritt frei', () => {
    const s = newState();
    expect(buildUnlocked('tavern', s)).toBe(false);
    expect(buildUnlocked('smithy', s)).toBe(false);
    s.upgrades.house = 4; s.upgrades.campfire = 1;
    expect(buildUnlocked('tavern', s)).toBe(true);
    s.run.maxDepth = 25;
    expect(buildUnlocked('smithy', s)).toBe(true);
    expect(buildUnlocked('more', s)).toBe(true); // ohne Bauplan-Regel
    for (const r of Object.values(BUILD_REQ)) expect(r.text.length).toBeGreaterThan(0);
  });
  it('schon Gebautes bleibt nutzbar', () => {
    const s = newState();
    s.upgrades.bank = 2;
    expect(buildUnlocked('bank', s)).toBe(true);
  });
});

describe('Szenerie', () => {
  it('Biome folgen der Tiefe', () => {
    expect(biomeAt(0).name).toBe('Wurzelwerk');
    expect(biomeAt(200).name).toBe('Magmakammer');
    for (let d = 1; d < 300; d++) expect(biomeIndex(d)).toBeGreaterThanOrEqual(biomeIndex(d - 1));
  });
  it('12 Höhlen-Arten (+6 Kern-Schichten ab 200 m): zwei je Zone, passend zum Gestein, ganz unten im Wechsel', () => {
    expect(CAVES.length).toBe(18);
    expect(BIOMES.length).toBe(6);
    expect(new Set(CAVES.map(c => c.name)).size).toBe(18);
    for (const b of BIOMES) expect(CAVES.filter(c => c.rock === b.rock).length).toBe(b.rock === 'magma' ? 8 : 2);
    // die Höhlen-Art gehört immer zur Zone der Tiefe (Gestein und Zonen-Erz bleiben, nur die Optik wechselt)
    for (let d = 0; d < 700; d++) expect(caveAt(d).rock).toBe(biomeAt(d).rock);
    for (let d = 1; d < 130; d++) expect(caveIndex(d)).toBeGreaterThanOrEqual(caveIndex(d - 1));
    expect(new Set(Array.from({ length: 130 }, (_, d) => caveIndex(d))).size).toBe(10);
    expect(caveAt(0).name).toBe('Wurzelwerk');
    expect(caveAt(6).name).toBe('Pilzgarten');
    expect(caveAt(140).name).toBe('Magmakammer');
    expect(caveAt(180).name).toBe('Aschefeld');
    expect(caveAt(195).name).toBe('Aschefeld');
    // Runde 9: Kern-Schichten
    expect(caveAt(220).name).toBe('Glutmantel');
    expect(caveAt(310).name).toBe('Die Leere');
    // Runde 10: jede Kern-Schicht hat ihre eigene Höhle
    expect(caveAt(260).name).toBe('Sternenader');
    expect(caveAt(360).name).toBe('Urfeuer');
    expect(caveAt(410).name).toBe('Weltenherz');
    expect(caveAt(510).name).toBe('Jenseits');
    expect(caveAt(560).name).toBe('Die Leere');
    expect(caveAt(610).name).toBe('Jenseits');
  });
  it('Deko sitzt nur an Decke, Boden oder Wand und ist fest', () => {
    const solid = (_x: number, y: number) => y === 5 || y === 0;
    let n = 0;
    for (let x = 0; x < 40; x++) for (let y = 1; y < 5; y++) {
      const d = decoAt(40, 6, 20, x, y, solid);
      expect(d).toEqual(decoAt(40, 6, 20, x, y, solid));
      if (!d) continue;
      n++;
      if (d.mount === 'floor') expect(y).toBe(4);
      if (d.mount === 'hang') expect(y).toBe(1);
    }
    expect(n).toBeGreaterThan(0);
    // mitten im freien Raum (nichts drum herum) gibt es keine Deko
    expect(decoAt(40, 40, 0, 20, 20, () => false)).toBeNull();
  });
});

describe('AoE und Trichter', () => {
  it('Werte sind begrenzt', () => {
    const a = aoeStats(() => 10);
    expect(a.quakeChance).toBeLessThan(0.25);
    expect(a.crumble).toBeLessThanOrEqual(0.6);
    expect(a.meteorEvery).toBeGreaterThan(5);
    expect(aoeStats(() => 0).meteorEvery).toBe(0);
    expect(aoeStats(() => 0).bombR).toBe(1);
  });
  it('Trichter wird schneller', () => {
    for (let l = 2; l <= 6; l++) expect(autoDropEvery(l)).toBeGreaterThan(autoDropEvery(l - 1));
  });
});
