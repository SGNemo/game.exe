import { describe, expect, it } from 'vitest';
import { AREAL_SCENES, isScene, planTops, SCENE_NEAR, SCENE_PAD, SCENES, TOP_W } from '../src/world/rocktops';
import { AREALE } from '../src/data/areale';
import { TOP_ART } from '../src/world/topart';
import type { Family } from '../src/world/decotheme';

// lange flache Felsbänke: genug Platz für Szenen
function mask(cols: number, rows: number) {
  const m = new Uint8Array(cols * rows);
  for (let y = 4; y < rows; y += 5) for (let x = 0; x < cols; x++) if (x % 23 !== 0) m[y * cols + x] = 1;
  return m;
}

describe('Szenen-Vorlagen (Runde 36)', () => {
  it('jede Szene hat ein gemaltes Bild in voller Breite', () => {
    const all = [...Object.values(SCENES).flatMap(v => v!), ...Object.values(AREAL_SCENES)];
    expect(all.length).toBeGreaterThanOrEqual(20);
    for (const v of all) {
      const art = TOP_ART[v.id];
      expect(art, v.id).toBeTruthy();
      expect(art[0].length).toBe(TOP_W[v.id] * 16);
    }
  });
  it('jede Areal-Art hat ihre Szene, im Areal geht sie vor', () => {
    for (const a of AREALE) expect(AREAL_SCENES[a.cave], a.id).toBeTruthy();
    const cols = 120, rows = 60, m = mask(cols, rows);
    const tops = planTops(m, cols, rows, 0, 0, () => 'erde', () => 'wohnlich', () => 'koralle');
    const sc = tops.filter(t => isScene(t.id));
    expect(sc.length).toBeGreaterThan(3);
    expect(sc.every(t => t.id === 'perlenbank')).toBe(true);
  });
  it('nur im Bereich ihrer Familie, mit Rand frei und großem Abstand', () => {
    const cols = 120, rows = 60, m = mask(cols, rows);
    let n = 0;
    for (const fam of ['wohnlich', 'knochen', 'glanz', 'wild', 'glut', 'still'] as Family[]) {
      for (let s = 0; s < 4; s++) {
        const tops = planTops(m, cols, rows, s * 300, s * 200, () => 'erde', () => fam);
        const sc = tops.filter(t => isScene(t.id));
        if (fam === 'still') expect(sc.length).toBe(0);
        for (const t of sc) {
          expect(SCENES[fam]!.map(d => d.id)).toContain(t.id);
          // Oberseite reicht links und rechts über die Szene hinaus
          let a = t.x, b = t.x + t.w - 1;
          while (a > 0 && m[t.y * cols + a - 1] && !m[(t.y - 1) * cols + a - 1]) a--;
          while (b < cols - 1 && m[t.y * cols + b + 1] && !m[(t.y - 1) * cols + b + 1]) b++;
          expect(b - a + 1).toBeGreaterThanOrEqual(t.w + SCENE_PAD);
        }
        for (const p of sc) for (const q of sc) if (p !== q && p.id === q.id) expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y) * 2)).toBeGreaterThanOrEqual(SCENE_NEAR);
        n += sc.length;
      }
    }
    expect(n).toBeGreaterThan(3);
  });
  it('ohne Themen (Vergleich alt) keine Szenen', () => {
    const cols = 120, rows = 60, m = mask(cols, rows);
    expect(planTops(m, cols, rows, 0, 0, () => 'erde').some(t => isScene(t.id))).toBe(false);
  });
});
