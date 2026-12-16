import { describe, it, expect } from 'vitest';
import { deepStyleOf, DEEP_STYLES, backMotifAt, bigMotifAt, edgePick } from '../src/world/deepdetail';
import { CAVES } from '../src/world/scenery';

describe('Tiefen-Detail (Runde 15)', () => {
  it('jede tiefe Höhle ab 60 m hat einen eigenen Stil, flache keinen', () => {
    for (const c of CAVES) {
      if (c.from >= 60) expect(deepStyleOf(c.id), c.id).not.toBeNull();
      else expect(deepStyleOf(c.id), c.id).toBeNull();
    }
    expect(DEEP_STYLES.length).toBe(11);
  });
  it('Motive sind fest je Ort und nie zwei nebeneinander', () => {
    let n = 0;
    for (let x = 1; x < 2000; x++) {
      expect(backMotifAt(x, 4242)).toBe(backMotifAt(x, 4242));
      if (backMotifAt(x, 4242)) { n++; expect(backMotifAt(x - 1, 4242)).toBe(false); }
    }
    expect(n).toBeGreaterThan(150);
    expect(n).toBeLessThan(450);
    let big = 0;
    for (let i = 0; i < 1000; i++) if (bigMotifAt(i % 40, Math.floor(i / 40), 77)) big++;
    expect(big).toBeGreaterThan(200);
    expect(big).toBeLessThan(480);
  });
  it('Kanten-Wahl liegt im Bereich', () => {
    expect(edgePick(0.9, 0.6, 3)).toBe(-1);
    for (let h = 0; h < 0.6; h += 0.01) { const k = edgePick(h, 0.6, 3); expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThan(3); }
  });
});
