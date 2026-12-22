import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  steinPlan, holzPlan, steinWidth, holzWidth, treeState, barrowTrip, pingPong, NICHES, SLICE_W, MAX_SLICES, MAX_TREES, treePeriod,
} from '../src/data/werkplatz';

describe('Werkplätze am Dorfrand (Runde 52)', () => {
  it('der Platz wächst mit jeder Werk-Stufe und bleibt begrenzt', () => {
    let sw = 0, hw = 0;
    for (let l = 1; l <= 10; l++) {
      expect(steinWidth(l)).toBeGreaterThanOrEqual(sw);
      expect(holzWidth(l)).toBeGreaterThan(hw);
      sw = steinWidth(l); hw = holzWidth(l);
      expect(steinPlan(l).slices).toBeLessThanOrEqual(MAX_SLICES);
      expect(holzPlan(l).trees).toBeLessThanOrEqual(MAX_TREES);
    }
    expect(steinWidth(10)).toBeGreaterThan(steinWidth(1) * 2);
    expect(holzPlan(10).trees).toBeGreaterThan(holzPlan(1).trees * 2);
  });

  it('Steinhauer stehen nur an Nischen, die in der Wand liegen', () => {
    for (let l = 1; l <= 10; l++) {
      const p = steinPlan(l);
      expect(p.hauer).toBeGreaterThanOrEqual(1);
      expect(p.hauer).toBeLessThanOrEqual(p.niches.length);
      for (const n of p.niches) expect(n + 8).toBeLessThanOrEqual(p.slices * SLICE_W);
    }
  });

  it('Nischen im Spiel und im Bild-Generator stimmen überein', () => {
    const py = readFileSync('tools/sprites_werkplatz.py', 'utf8');
    const m = py.match(/^NICHES = \[([^\]]+)\]/m);
    expect(m).toBeTruthy();
    expect(m![1].split(',').map(Number)).toEqual(NICHES);
  });

  it('Bäume werden gefällt, weggetragen und wachsen nach', () => {
    const seen = new Set<string>();
    let carried = false;
    const P = treePeriod(3);
    for (let t = 0; t < P; t += 0.25) {
      const st = treeState(3, t, 80);
      seen.add(st.stage);
      if (st.carrier?.loaded) carried = true;
      if (st.carrier) expect(st.carrier.pos).toBeGreaterThanOrEqual(0), expect(st.carrier.pos).toBeLessThanOrEqual(1);
    }
    for (const s of ['tree', 'chop', 'log', 'stump', 'sap1', 'sap2', 'sap3']) expect(seen.has(s)).toBe(true);
    expect(carried).toBe(true);
    // gleiche Zeit = gleiches Bild (nur aus der Zeit, kein Zufall)
    expect(treeState(5, 123.4, 60)).toEqual(treeState(5, 123.4, 60));
    // angehaltenes Werk: alle Bäume stehen, niemand trägt
    expect(treeState(3, 50, 80, false)).toEqual({ stage: 'tree', carrier: null });
  });

  it('Schubkarre und Lore pendeln zwischen 0 und 1', () => {
    for (let t = -5; t < 60; t += 0.37) {
      const b = barrowTrip(t, 90);
      expect(b.pos).toBeGreaterThanOrEqual(0); expect(b.pos).toBeLessThanOrEqual(1);
      const c = pingPong(t, 30, 0.3);
      expect(c.pos).toBeGreaterThanOrEqual(0); expect(c.pos).toBeLessThanOrEqual(1);
    }
  });
});
