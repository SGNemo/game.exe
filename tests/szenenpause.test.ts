import { describe, expect, it } from 'vitest';
import { AREAL_SCENES, SCENE_SLOTS, SCENES, sceneX, TOP_W, type Top } from '../src/world/rocktops';

describe('Krümel nutzen Fels-Szenen in Pausen (Runde 36)', () => {
  it('jede Szene hat Plätze im Bild, mit Abstand zueinander', () => {
    for (const v of [...Object.values(SCENES).flatMap(l => l!), ...Object.values(AREAL_SCENES)]) {
      const id = v.id, w = TOP_W[id] * 16, slots = SCENE_SLOTS[id];
      expect(slots?.length, id).toBeGreaterThan(0);
      for (const s of slots!) {
        expect(s.x).toBeGreaterThanOrEqual(4); expect(s.x).toBeLessThan(w - 4);
        expect(s.face).toBeGreaterThanOrEqual(0); expect(s.face).toBeLessThan(w);
        expect(s.face).not.toBe(s.x);
      }
      const xs = slots!.map(s => s.x).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], id).toBeGreaterThanOrEqual(6);
    }
  });
  it('gespiegelte Szenen spiegeln auch die Plätze', () => {
    const t: Top = { id: 'esse', x: 3, y: 5, w: TOP_W.esse, stil: 'magma', flip: false };
    const L = 100;
    expect(sceneX(t, 10, L)).toBe(110);
    expect(sceneX({ ...t, flip: true }, 10, L)).toBe(100 + TOP_W.esse * 16 - 11);
  });
});
