import { describe, expect, it } from 'vitest';
import { Field, ORE_VALUE, DENSITY_VALUE, VEIN_RICH, oreAt, type SpecialChances } from '../src/world/field';
import { BLOCK_KINDS } from '../src/data/blocks';
import { bandTint, geoFor, lensAt, strataY } from '../src/world/geology';

const CH: SpecialChances = { gold: 0.01, bomb: 0.01, shard: 0.008, laser: 0.004, coin: 0.02, treasure: 0.003, giga: 0.004, veins: 2.56, oreTiers: 5, zoneShare: 0.3, blocks: 1, structure: { rock: true, caves: 3, trees: 1 } };

describe('Geologie (Runde 11)', () => {
  it('ist rein: gleiche Saat = gleiche Schichten, Linsen und Helligkeit', () => {
    const a = geoFor(777), b = geoFor(777);
    expect(a).toEqual(b);
    for (let x = -20; x < 20; x++) for (let y = 0; y < 30; y++) {
      expect(strataY(a, x, y)).toBe(strataY(b, x, y));
      expect(lensAt(a, x, y)).toBe(lensAt(b, x, y));
      const t = bandTint(a, x, y, 777);
      expect(t).toBeGreaterThanOrEqual(-0.17);
      expect(t).toBeLessThanOrEqual(0.14);
    }
  });

  it('Gestein bleibt nah an der Zone (Übergang höchstens ein paar Meter versetzt)', () => {
    for (let s = 0; s < 30; s++) {
      const f = new Field(30, 20, 3, 30, CH, undefined, 12);
      const order = ['dirt', 'loam', 'stone', 'hardstone', 'obsidian', 'magma'];
      for (let i = 0; i < f.cols * f.rows; i++) {
        const want = order.indexOf(oreAt(f.depth(i)));
        expect(Math.abs(order.indexOf(f.rock(i)) - want)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('jede abbaubare Zelle bleibt von oben erreichbar', () => {
    for (let s = 0; s < 60; s++) {
      const f = new Field(34, 22, 5, 60, CH, undefined, 12);
      const N = f.cols * f.rows, seen = new Uint8Array(N), q: number[] = [];
      const lock = (i: number) => { const k = f.kindOf(i); return !!k && !!BLOCK_KINDS[k].need; };
      const wall = (i: number) => f.solid[i] || lock(i);
      for (let x = 0; x < f.cols; x++) if (!wall(x)) { seen[x] = 1; q.push(x); }
      for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && !wall(j)) { seen[j] = 1; q.push(j); }
      for (let i = 0; i < N; i++) if (!f.solid[i] && !lock(i)) expect(seen[i]).toBe(1);
    }
  });

  it('Erz-Wert je Zelle liegt im alten Bereich', () => {
    let val = 0, cells = 0;
    for (let s = 0; s < 400; s++) {
      const f = new Field(22, 14, 3, 20, { ...CH, oreTiers: 3, zoneShare: 0.15 }, undefined, 6);
      for (let i = 0; i < f.cols * f.rows; i++) {
        cells++;
        if (f.solid[i] || f.hp[i] <= 0 || f.special[i]) continue;
        const v = f.vein[i];
        if (v) val += ORE_VALUE[v] * DENSITY_VALUE[f.density[i]];
      }
    }
    // Runde 11c: weniger Adern (VEIN_SHARE), dafür reicher (VEIN_RICH): Ader-Wert inkl. Reichtum wie vorher 0,353 oder etwas weniger
    expect((val * VEIN_RICH) / cells).toBeGreaterThan(0.29);
    expect((val * VEIN_RICH) / cells).toBeLessThan(0.36);
  });

  it('Vergrößern öffnet nie Fels mit unendlichen HP (Hänger aus dem Turbo-Bot)', () => {
    for (let s = 0; s < 80; s++) {
      const f = new Field(16, 10, 3, 20, CH, undefined, 6);
      for (const [c, r] of [[19, 12], [22, 14], [28, 18], [34, 22]]) {
        f.resize(c, r, CH);
        for (let i = 0; i < f.cols * f.rows; i++) if (!f.solid[i] && f.hp[i] > 0) expect(Number.isFinite(f.hp[i])).toBe(true);
      }
    }
  });
});
