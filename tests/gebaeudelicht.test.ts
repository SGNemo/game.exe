import { describe, it, expect } from 'vitest';
import { isWarm, findWarm, clusters, windowGlow } from '../src/world/bldlight';

describe('Gebäude-Licht (Runde 29)', () => {
  it('erkennt warme Fenster, nicht Holz oder Himmel', () => {
    expect(isWarm(255, 210, 100, 255)).toBe(true);
    expect(isWarm(140, 90, 60, 255)).toBe(false);
    expect(isWarm(120, 140, 255, 255)).toBe(false);
    expect(isWarm(255, 210, 100, 0)).toBe(false);
  });
  it('fasst Fenster-Pixel zu Lichtern zusammen', () => {
    const w = 10, h = 6, d = new Uint8ClampedArray(w * h * 4);
    const put = (x: number, y: number) => { const i = (y * w + x) * 4; d[i] = 255; d[i + 1] = 200; d[i + 2] = 90; d[i + 3] = 255; };
    put(1, 1); put(2, 1); put(1, 2); put(2, 2); put(7, 4); put(8, 4); put(5, 0);
    const c = clusters(findWarm(d, w, h));
    expect(c).toHaveLength(2);
    expect(c.find(q => q[2] === 4)![0]).toBeCloseTo(1.5);
  });
  it('Fensterlicht: am Tag ein Hauch, nachts voll, steigt weich', () => {
    expect(windowGlow(1)).toBeCloseTo(0.12);
    expect(windowGlow(0)).toBeCloseTo(1);
    let last = 0;
    for (let d = 1; d >= 0; d -= 0.05) { const v = windowGlow(d); expect(v).toBeGreaterThanOrEqual(last - 1e-9); last = v; }
  });
});
