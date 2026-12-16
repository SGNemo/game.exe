import { describe, expect, it } from 'vitest';
import { SHROOM_DEPTH, SHROOM_EVERY, SHROOM_KINDS, SWARM_EVERY, arealLightAt, shroomLightAt, swarmAt } from '../src/world/snug';

function grid(rows: string[]) {
  const free = (x: number, y: number) => y >= 0 && y < rows.length && x >= 0 && x < rows[0].length && rows[y][x] === '.';
  const rock = (x: number, y: number) => y >= 0 && y < rows.length && x >= 0 && x < rows[0].length && rows[y][x] === '#';
  return { free, rock };
}

describe('Untergrund noch gemütlicher (Runde 18, nur Optik)', () => {
  const room = grid([
    '########',
    '#......#',
    '#......#',
    '########',
  ]);

  it('Pilzlichter nur auf Böden, erst ab der Mindesttiefe, selten und fest je Ort', () => {
    let n = 0, cells = 0;
    for (let d = 0; d < 600; d++) for (let y = 1; y <= 2; y++) for (let x = 1; x <= 6; x++) {
      const m = 10 + (d % 100);
      const k = shroomLightAt(x, y, d * 1000 + y, m, room.free, room.rock);
      if (y === 1) expect(k).toBe(-1); // kein Boden darunter
      if (k >= 0) { n++; expect(k).toBeLessThan(SHROOM_KINDS.length); }
      if (y === 2) cells++;
      expect(shroomLightAt(x, y, d * 1000 + y, m, room.free, room.rock)).toBe(k);
      expect(shroomLightAt(x, y, d * 1000 + y, SHROOM_DEPTH - 1, room.free, room.rock)).toBe(-1);
    }
    const share = n / cells;
    expect(share).toBeGreaterThan(0.5 / SHROOM_EVERY);
    expect(share).toBeLessThan(1.6 / SHROOM_EVERY);
  });

  it('Glühwürmchen-Schwärme nur an einem Teil der Rinnsale', () => {
    let n = 0;
    for (let s = 0; s < 2000; s++) if (swarmAt(s)) n++;
    expect(n / 2000).toBeGreaterThan(0.6 / SWARM_EVERY);
    expect(n / 2000).toBeLessThan(1.4 / SWARM_EVERY);
  });

  it('Areal-Lichterkette hängt nur unter der Felslinie, jede zweite Zelle eine Birne', () => {
    const a = grid([
      '########',
      '#......#',
      '#......#',
    ]);
    for (let x = 1; x <= 6; x++) {
      const b = arealLightAt(x, 1, a.free, a.rock);
      if (x % 2 === 0) { expect(b).toBeGreaterThanOrEqual(0); expect(b).toBeLessThan(4); } else expect(b).toBe(-1);
      expect(arealLightAt(x, 2, a.free, a.rock)).toBe(-1);
    }
  });
});
