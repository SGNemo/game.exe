import { describe, expect, it } from 'vitest';
import { doveState, FLOWER_MAX, keeperPos, VISIT } from '../src/world/placelife';

describe('Orts-Leben (Runde 13, nur Optik)', () => {
  it('Tauben sitzen meistens auf dem Dach und kommen immer zurück', () => {
    for (let i = 0; i < 4; i++) {
      let roof = 0, n = 0;
      for (let t = 0; t < 2000; t += 0.5) { n++; if (doveState(t, i).ph === 'roof') roof++; }
      expect(roof / n).toBeGreaterThan(0.6);
      // Flug nach unten endet am Boden, Flug nach oben beginnt dort
      for (let t = 0; t < 400; t += 0.25) {
        const d = doveState(t, i);
        expect(d.u).toBeGreaterThanOrEqual(0);
        expect(d.u).toBeLessThanOrEqual(1);
      }
    }
  });
  it('Tierpfleger bleibt zwischen Heu und Krippe und trägt nur auf dem Hinweg', () => {
    for (let t = -20; t < 100; t += 0.3) {
      const k = keeperPos(t);
      expect(k.f).toBeGreaterThanOrEqual(0);
      expect(k.f).toBeLessThanOrEqual(1);
      if (k.carry) expect(k.dir).toBe(1);
    }
  });
  it('Besucher und Blumen sind gedeckelt', () => {
    for (const v of Object.values(VISIT)) { expect(v.max).toBeLessThanOrEqual(4); expect(v.every).toBeGreaterThan(5); }
    expect(FLOWER_MAX).toBeLessThanOrEqual(10);
  });
});
