import { describe, expect, it } from 'vitest';
import { DEPTH_SHADE, Seams, matBase, openDistance, seamMap } from '../src/world/rockart';
import { CAMP_EVERY, CAMP_KINDS, campAt, ceilingDetail, floorDetail } from '../src/world/cavelife';

describe('Höhlen-Optik Runde 11: Fels ohne Kachel-Gitter', () => {
  it('seamMap ersetzt nur den Rand (1 px oben/links, 2 px unten/rechts)', () => {
    const changed = [...Array(16).keys()].filter(v => seamMap(v, 16) !== v);
    expect(changed).toEqual([0, 14, 15]);
    for (const v of changed) { const m = seamMap(v, 16); expect(m).toBeGreaterThan(0); expect(m).toBeLessThan(14); }
  });
  it('Fugen-Art: Dichte-Endung zählt nicht als andere Gesteinsart', () => {
    expect(matBase('coal_rich')).toBe('coal');
    expect(matBase('coal_poor')).toBe('coal');
    expect(matBase('stone')).toBe('stone');
  });
  it('Seams merkt sich nur das aktuelle Bild', () => {
    const s = new Seams();
    s.begin(4); s.note(0, 'stone'); s.note(1, 'stone_rich');
    const calls: number[][] = [];
    const ctx = { fillStyle: '', fillRect: (...a: number[]) => calls.push(a), rect: (...a: number[]) => calls.push(a), beginPath: () => {}, fill: () => {} } as unknown as CanvasRenderingContext2D;
    s.draw(ctx, 2, 2, 0, 16);
    expect(calls.length).toBe(1); // nur die Fuge zwischen 0 und 1
    s.begin(4); calls.length = 0;
    s.draw(ctx, 2, 2, 0, 16);
    expect(calls.length).toBe(0);
  });
  it('openDistance: Abstand zum nächsten Gang, gedeckelt', () => {
    // 5x1: offen | Fels Fels Fels Fels
    const g = { cols: 5, rows: 1, isAlive: (i: number) => i > 0 };
    expect([...openDistance(g, 4)]).toEqual([0, 1, 2, 3, 4]);
    const solid = { cols: 3, rows: 3, isAlive: () => true };
    expect([...openDistance(solid, 4)].every(v => v === 4)).toBe(true);
    expect(DEPTH_SHADE[1]).toBe(0); // Kanten bleiben hell
  });
});

describe('Höhlen-Optik Runde 11: Lager und Kanten-Details', () => {
  it('Lager nur auf 2x2 freiem Platz mit Boden, selten', () => {
    const rows = 40;
    const free = (x: number, y: number) => y % 4 !== 3 && x >= 0; // Böden in jeder 4. Reihe
    let n = 0, spots = 0;
    for (let d = 0; d < 30; d++) for (let x = 0; x < 60; x++) for (let y = 0; y < rows; y++) {
      if (y % 4 === 2) spots++;
      const k = campAt(x, y, d * 1000, free, rows);
      if (!k) continue;
      n++;
      expect(CAMP_KINDS.some(c => c.id === k)).toBe(true);
      expect(free(x, y) && free(x + 1, y) && free(x, y - 1) && free(x + 1, y - 1)).toBe(true);
      expect(free(x, y + 1)).toBe(false);
      expect(campAt(x + 1, y, d * 1000, free, rows)).toBeNull(); // nie zwei nebeneinander
    }
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan((spots / CAMP_EVERY) * 1.6);
    for (let x = 0; x < 50; x++) expect(campAt(x, 5, 3, () => false, 40)).toBeNull();
  });
  it('Kanten-Details: oben Graslippe und Wurzeln, tiefer Tropfsteine', () => {
    expect(ceilingDetail(0.1, 2)).toBe('lip');
    expect(ceilingDetail(0.1, 15)).toBe('roots');
    expect(ceilingDetail(0.05, 80)).toBe('drip');
    expect(ceilingDetail(0.3, 80)).toBe('stal');
    expect(ceilingDetail(0.9, 80)).toBeNull();
    expect(floorDetail(0.5, 10)).toBeNull();
    expect(floorDetail(0.5, 50)).toBe('glow');
  });
});
