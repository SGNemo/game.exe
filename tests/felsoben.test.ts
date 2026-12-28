import { describe, expect, it } from 'vitest';
import { planTops, TOP_W, topsFor } from '../src/world/rocktops';

function mask(cols: number, rows: number, seed: number) {
  const m = new Uint8Array(cols * rows);
  // flache Felsbänke in jeder 4. Reihe, unterbrochen
  for (let y = 3; y < rows; y += 4) for (let x = 0; x < cols; x++) if (((x * 7 + y * 3 + seed) % 11) > 1) m[y * cols + x] = 1;
  return m;
}

describe('Dinge oben auf dem Fels', () => {
  it('stehen nur auf Oberseiten, nie überlappend, gleiche Art nicht nah', () => {
    for (let s = 0; s < 6; s++) {
      const cols = 40, rows = 30, m = mask(cols, rows, s);
      const tops = planTops(m, cols, rows, s * 50, s * 30, () => 'stein');
      expect(tops.length).toBeGreaterThan(3);
      for (const t of tops) {
        expect(t.w).toBe(TOP_W[t.id]);
        for (let k = 0; k < t.w; k++) {
          expect(m[t.y * cols + t.x + k]).toBe(1);
          expect(m[(t.y - 1) * cols + t.x + k]).toBe(0);
        }
      }
      for (const a of tops) for (const b of tops) if (a !== b) {
        if (a.id === b.id) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(14);
        if (a.y === b.y) expect(a.x + a.w <= b.x || b.x + b.w <= a.x).toBe(true);
      }
    }
  });
  it('fest je Ort', () => {
    const m = mask(30, 20, 1);
    expect(planTops(m, 30, 20, 5, 9, () => 'lehm')).toEqual(planTops(m, 30, 20, 5, 9, () => 'lehm'));
  });
  it('jeder Stil hat Dinge, darunter das große Skelett', () => {
    for (const st of ['erde', 'lehm', 'stein', 'see', 'kristall', 'eis', 'jade', 'obsidian', 'riss', 'magma', 'asche', 'kern', 'leere'] as const) {
      expect(topsFor(st)).toContain('skelett');
    }
  });
});
