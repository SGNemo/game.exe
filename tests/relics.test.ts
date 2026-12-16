import { describe, expect, it } from 'vitest';
import { embedPixels, placeRelics, relicPixels, RELIC_IDS, kindWeight, layoutFor, mulberry } from '../src/world/relics';

describe('Mehrblock-Funde (Runde 20)', () => {
  const base = (seed: number, depth0: number, ok: (i: number) => boolean = () => true) => ({
    cols: 40, rows: 24, seed, depth0, depthOf: (y: number) => depth0 + Math.floor(y / 3), ok,
  });
  it('liegen nur auf erlaubten Zellen, 2-6 Blöcke, berühren sich nicht', () => {
    for (let s = 1; s < 40; s++) {
      const ok = (i: number) => (i * 7 + s) % 11 !== 0;
      const list = placeRelics(base(s, (s * 13) % 300, ok));
      expect(list.length).toBeGreaterThan(0);
      const owner = new Map<number, number>();
      list.forEach((r, k) => {
        expect(r.cells.length).toBeGreaterThanOrEqual(2);
        expect(r.cells.length).toBeLessThanOrEqual(6);
        for (const i of r.cells) { expect(ok(i)).toBe(true); owner.set(i, k); }
      });
      for (const [i, k] of owner) for (const d of [-1, 1, -40, 40, -41, -39, 39, 41]) {
        const j = owner.get(i + d);
        if (j !== undefined && Math.abs(((i + d) % 40) - (i % 40)) <= 1) expect(j).toBe(k);
      }
    }
  });
  it('fest aus der Saat', () => {
    expect(placeRelics(base(7, 20))).toEqual(placeRelics(base(7, 20)));
  });
  it('jede Tiefe hat Arten, jede Art malt nur in ihren Zellen', () => {
    for (let d = 0; d < 600; d += 5) expect(RELIC_IDS.some(k => kindWeight(k, d) > 0)).toBe(true);
    for (const kind of RELIC_IDS) for (let v = 0; v < 5; v++) {
      const lay = layoutFor(kind, mulberry(v + 3));
      const cols = 20, cells = lay.map(([x, y]) => (2 + y) * cols + 2 + x);
      const w = Math.max(...lay.map(c => c[0])) + 1, h = Math.max(...lay.map(c => c[1])) + 1;
      const { W, H, px } = relicPixels({ kind, cells, x0: 2, y0: 2, w, h, v }, cols);
      const own = new Set(lay.map(([x, y]) => `${x},${y}`));
      let filled = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!px[(y * W + x) * 4 + 3]) continue;
        expect(own.has(`${Math.floor(x / 16)},${Math.floor(y / 16)}`)).toBe(true);
        filled++;
      }
      expect(filled).toBeGreaterThan(30);
    }
  });
});

describe('Funde in der Rückwand eingebettet (Runde 21)', () => {
  it('Fund sitzt in einer Steinplatte: Fund bleibt sichtbar, Platte drumherum, Ecken frei, wenige Funde je Feld', () => {
    const cols = 40, rows = 28;
    const list = placeRelics({ cols, rows, seed: 5, depth0: 100, depthOf: y => 100 + y, ok: () => true });
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(5);
    const r = list[0];
    const raw = relicPixels(r, cols);
    const P = 9, e = embedPixels(raw.px, raw.W, raw.H, r.v, P);
    expect(e.W).toBe(raw.W + 2 * P);
    let body = 0, slab = 0;
    for (let y = 0; y < raw.H; y++) for (let x = 0; x < raw.W; x++) if (raw.px[(y * raw.W + x) * 4 + 3] === 255) {
      body++;
      expect(e.px[((y + P) * e.W + x + P) * 4 + 3]).toBe(255);
    }
    for (let k = 0; k < e.W * e.H; k++) if (e.px[k * 4 + 3] > 0 && e.px[k * 4 + 3] < 255) slab++;
    expect(slab).toBeGreaterThan(body * 0.5);
    expect(e.px[3]).toBe(0);
    expect(embedPixels(raw.px, raw.W, raw.H, r.v, P).px).toEqual(e.px);
  });
});
