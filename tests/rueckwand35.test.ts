import { describe, it, expect } from 'vitest';
import { clusterCut, clusterNoise, findPieces, inCluster, planStamps, STAMP_CELL_W, STAMP_CELL_H } from '../src/world/bgclusters';
import { planDrips } from '../src/world/backwall';

describe('Rückwand ohne Tapeten-Takt (Runde 35)', () => {
  it('Gruppen-Rauschen ist fest, weich und trifft den gewünschten Anteil', () => {
    expect(clusterNoise(3.5, 7, 4, 9)).toBe(clusterNoise(3.5, 7, 4, 9));
    // Nachbarn ähnlich (weich), nicht Zufall je Ort
    let jump = 0;
    for (let x = 0; x < 400; x++) jump = Math.max(jump, Math.abs(clusterNoise(x / 4, 5, 4, 3) - clusterNoise((x + 1) / 4, 5, 4, 3)));
    expect(jump).toBeLessThan(0.2);
    for (const share of [0.2, 0.4, 0.6]) {
      let n = 0;
      for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) if (inCluster(x, y, 3, share, 11)) n++;
      expect(Math.abs(n / 14400 - share)).toBeLessThan(0.1);
    }
    expect(clusterCut(0.1)).toBeGreaterThan(clusterCut(0.5));
  });

  it('Silhouetten stehen in Gruppen mit Lücken, nicht im festen Takt', () => {
    const sizes: [number, number][] = [[60, 45], [50, 45], [25, 5]];
    const a = planStamps(0, 0, 6000, 3000, sizes, 537);
    expect(a).toEqual(planStamps(0, 0, 6000, 3000, sizes, 537));
    const cells = (6000 / STAMP_CELL_W) * (3000 / STAMP_CELL_H);
    // weniger als früher (eine Kachel 256x192 mit ~1,65 Teilen)
    expect(a.length / ((6000 * 3000) / (256 * 192))).toBeLessThan(1.4);
    expect(a.length).toBeGreaterThan(cells * 0.1);
    // Gruppen: ein besetzter Platz hat öfter besetzte Nachbarn als bei gleichmäßiger Verteilung
    const set = new Set(a.map(s => `${Math.floor(s.x / STAMP_CELL_W)},${Math.floor(s.y / STAMP_CELL_H)}`));
    let near = 0;
    for (const k of set) { const [x, y] = k.split(',').map(Number); if (set.has(`${x + 1},${y}`) || set.has(`${x - 1},${y}`) || set.has(`${x},${y + 1}`) || set.has(`${x},${y - 1}`)) near++; }
    const p = set.size / cells, uniform = 1 - (1 - p) ** 4;
    expect(near / set.size).toBeGreaterThan(uniform + 0.15);
    // Lage im Platz verwackelt
    const xs = new Set(a.map(s => ((s.x % STAMP_CELL_W) + STAMP_CELL_W) % STAMP_CELL_W));
    expect(xs.size).toBeGreaterThan(20);
  });

  it('Teile einer Kachel werden einzeln gefunden, nahe zusammengefasst', () => {
    const w = 40, h = 20, al = new Uint8Array(w * h);
    const box = (x0: number, y0: number, bw: number, bh: number) => { for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) al[y * w + x] = 200; };
    box(1, 1, 5, 5); box(8, 2, 3, 3); box(28, 10, 6, 6);
    const p = findPieces(al, w, h, 4);
    expect(p.length).toBe(2);
    expect(p).toContainEqual([1, 1, 10, 5]);
    expect(p).toContainEqual([28, 10, 6, 6]);
  });

  it('Tropfsteine in Haufen statt durchgehender Reihen', () => {
    const a = planDrips(3000, 600, 7), old = planDrips(3000, 600, 7, false);
    expect(a.length).toBeGreaterThan(5);
    expect(a.length).toBeLessThan(old.length);
  });
});
