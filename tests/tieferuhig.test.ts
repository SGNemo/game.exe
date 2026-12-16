import { describe, expect, it } from 'vitest';
import { CALM_DEPTH, glowsAt } from '../src/world/game';
import { soften } from '../src/world/blockblend';

describe('ruhige Tiefe (Runde 22, zweite Bewertung)', () => {
  it('oben leuchtet alles wie bisher, in der Tiefe nur ein Teil des Erzes im Fels', () => {
    let top = 0, deepOpen = 0, deepBuried = 0, deepRich = 0;
    for (let h = 0; h < 4000; h++) {
      const hh = (h * 2654435761) >>> 0;
      if (glowsAt(false, false, false, hh, 1)) top++;
      if (glowsAt(true, true, false, hh, 1)) deepOpen++;
      if (glowsAt(true, false, false, hh, 1)) deepBuried++;
      if (glowsAt(true, false, true, hh, 1)) deepRich++;
    }
    expect(top).toBe(4000);
    expect(deepOpen).toBe(4000);
    expect(deepBuried / 4000).toBeGreaterThan(0.15);
    expect(deepBuried / 4000).toBeLessThan(0.35);
    expect(deepRich).toBeGreaterThan(deepBuried);
    expect(CALM_DEPTH).toBeGreaterThan(60);
  });
  it('Gestein (nur jeder n-te Block) leuchtet in der Tiefe seltener', () => {
    let top = 0, deep = 0;
    for (let h = 0; h < 6000; h++) {
      const hh = (h * 2654435761) >>> 0;
      if (glowsAt(false, true, false, hh, 3)) top++;
      if (glowsAt(true, true, false, hh, 3)) deep++;
    }
    expect(deep).toBeLessThan(top * 0.7);
    expect(deep).toBeGreaterThan(0);
  });
  it('weichzeichnen: ein einzelner heller Block wird kein Quadrat, Summe bleibt ungefähr', () => {
    const cols = 5, rows = 5, v = new Float32Array(25);
    v[12] = 1;
    const s = soften(v, cols, rows);
    expect(s[12]).toBeCloseTo(0.25);
    expect(s[11]).toBeCloseTo(0.125);
    expect(s[6]).toBeCloseTo(1 / 16);
    expect(s[0]).toBe(0);
    const flat = soften(new Float32Array(25).fill(0.3), cols, rows);
    for (const x of flat) expect(x).toBeCloseTo(0.3);
  });
});
