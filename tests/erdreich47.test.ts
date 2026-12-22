import { describe, expect, it } from 'vitest';
import { EARTH_MAX, EARTH_MIN, earthPixels } from '../src/world/earthart';

const W = 384, TOP = 64;
const p = earthPixels(W, TOP);

describe('Erdreich unter dem Dorf (Runde 47)', () => {
  it('ist bis unter die Feld-Oberkante lückenlos und franst danach aus', () => {
    expect(p.length).toBe(W * (TOP + EARTH_MAX));
    for (let i = 0; i < W * (TOP + EARTH_MIN); i++) expect(p[i]).toBeGreaterThanOrEqual(0);
    const depth = Array.from({ length: W }, (_, x) => { let y = TOP; while (y < TOP + EARTH_MAX && p[y * W + x] >= 0) y++; return y; });
    expect(new Set(depth).size).toBeGreaterThan(3);
  });
  it('läuft waagerecht um: am Rand nicht mehr Sprünge als innen', () => {
    const diff = (a: number, b: number) => { let n = 0; for (let y = 0; y < TOP; y++) if (p[y * W + a] !== p[y * W + b]) n++; return n; };
    const inner = Array.from({ length: W - 1 }, (_, x) => diff(x, x + 1));
    expect(diff(W - 1, 0)).toBeLessThanOrEqual(Math.max(...inner));
  });
  it('kommt immer gleich heraus', () => { expect(earthPixels(W, TOP)).toEqual(p); });
});
