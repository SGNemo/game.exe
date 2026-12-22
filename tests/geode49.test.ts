import { describe, expect, it } from 'vitest';
import { artFor, fixGeode, fixKnolle, GEODE_AB, GEODE_ARTEN, GEODE_H, GEODE_LAYERS, GEODE_SEC, GEODE_W, geodeCells, geodeDue, herzOf, KRISTALLE, lohn, selfOrder } from '../src/data/geode';
import { Field } from '../src/world/field';

const chances = { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008, veins: 1.6, oreTiers: 5, zoneShare: 0.3, blocks: 1, structure: { rock: true, caves: 3, trees: 1 } };
const feld = () => new Field(36, 22, 9, 80, chances as never, undefined, 12);

describe('Runde 49: Riesen-Geode', () => {
  it('kommt ab der Tiefe, dann mit Abstand', () => {
    expect(geodeDue(undefined, GEODE_AB - 1, 1e6, 99)).toBe(false);
    expect(geodeDue(undefined, GEODE_AB, 0, 0)).toBe(true);
    const g = { n: 1, at: 1000, layer: 5, herz: 0, own: 0 };
    expect(geodeDue(g, 90, 1000 + GEODE_SEC - 1, 20)).toBe(false);
    expect(geodeDue(g, 90, 1000 + GEODE_SEC, 5 + GEODE_LAYERS - 1)).toBe(false);
    expect(geodeDue(g, 90, 1000 + GEODE_SEC, 5 + GEODE_LAYERS)).toBe(true);
    expect(new Set([0, 1, 2, 3].map(artFor)).size).toBe(4);
  });
  it('Form passt in ihr Bild, Herz und Reihenfolge sind fest', () => {
    const c = geodeCells(0, 0);
    expect(new Set(c.map(String)).size).toBe(c.length);
    expect(c.every(([x, y]) => x >= 0 && x < GEODE_W && y >= 0 && y < GEODE_H)).toBe(true);
    const n = new Array(KRISTALLE).fill(0);
    for (let s = 0; s < 3000; s++) { n[herzOf(s)]++; expect([...selfOrder(s)].sort()).toEqual([0, 1, 2, 3, 4, 5]); }
    for (const q of n) expect(q).toBeGreaterThan(380);
    let treffer = 0;
    for (let s = 0; s < 3000; s++) if (selfOrder(s).slice(0, 3).includes(herzOf(s))) treffer++;
    expect(treffer / 3000).toBeGreaterThan(0.44); expect(treffer / 3000).toBeLessThan(0.56);
    for (const a of GEODE_ARTEN) { const s = 7, h = lohn({ art: a.id, seed: s }, herzOf(s)); expect(Object.keys(h).length).toBeGreaterThan(0); expect(h.oreSec ?? 0).toBeLessThanOrEqual(60); }
  });
  it('findet fast immer Platz, ist gesperrt bis halb frei und bricht dann am Stück', () => {
    let ok = 0;
    for (let n = 0; n < 40; n++) {
      const f = feld(), alive = f.alive;
      if (!f.plantGeode('amethyst')) continue;
      ok++;
      const cells = f.knolleCells();
      expect(f.alive).toBeGreaterThanOrEqual(alive);
      expect(cells.every(i => f.isAlive(i) && !f.solid[i] && !f.vein[i] && !f.special[i] && !f.inShaft(f.x(i)))).toBe(true);
      expect(f.forms[f.knolleForm].cells.length).toBe(cells.length);
      // alles andere abbauen: spätestens dann ist sie frei (nie festhängen)
      for (let i = 0; i < f.hp.length; i++) if (f.isAlive(i) && !f.solid[i] && !cells.includes(i)) f.kill(i);
      expect(f.isLocked(cells[0])).toBe(false);
      expect(f.damage(cells[5], 1)).toBe(false);
      expect(f.damage(cells[5], 1e30)).toBe(true);
    }
    expect(ok).toBeGreaterThan(34);
  });
  it('bleibt beim Speichern und Wachsen am Platz', () => {
    let f = feld();
    while (!f.plantGeode('rosen')) f = feld();
    const g = new Field(f.cols, f.rows, f.layer, f.depth0, chances as never, JSON.parse(JSON.stringify(f.toSave())), f.span);
    expect(g.knolle).toMatchObject({ x: f.knolle!.x, y: f.knolle!.y, art: 'rosen' });
    expect(g.forms[g.knolleForm].cells.length).toBe(f.knolleCells().length);
    const [wx, wy] = g.center(g.knolleCells()[0]);
    g.resize(g.cols + 6, g.rows + 2, chances as never);
    expect(g.center(g.knolleCells()[0])).toEqual([wx, wy]);
    expect(g.knolleCells().every(i => g.hp[i] > 0 && !g.vein[i])).toBe(true);
    expect(g.forms[g.knolleForm].cells.length).toBe(g.knolleCells().length);
  });
  it('kaputte Stände schaden nicht', () => {
    expect(fixGeode(3)).toBeUndefined(); expect(fixGeode({ n: NaN })!.n).toBe(0);
    expect(fixKnolle({ x: 30, y: 2 }, 36, 22)).toBeUndefined(); expect(fixKnolle(null, 36, 22)).toBeUndefined();
    expect(fixKnolle({ x: 2, y: 2, art: 'x', picks: [1, 1, 9, 'a'] }, 36, 22)).toMatchObject({ art: 'citrin', picks: [1] });
  });
});
