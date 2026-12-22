import { describe, expect, it } from 'vitest';
import { CRACK_STAGES, CRACK_VARIANTS, crackKind, crackPixels } from '../src/world/blockcrack';

describe('Risse je Block (Runde 51)', () => {
  it('bleiben im Block und wachsen mit dem Schaden', () => {
    for (let v = 0; v < CRACK_VARIANTS; v++) {
      let prev = new Set<number>();
      for (let s = 0; s < CRACK_STAGES; s++) {
        const px = crackPixels(v, s);
        for (const p of px) { expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThan(16); expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThan(16); }
        const core = new Set(px.filter(p => p.tone === 0).map(p => p.y * 16 + p.x));
        for (const k of prev) expect(core.has(k)).toBe(true);
        expect(core.size).toBeGreaterThanOrEqual(prev.size);
        prev = core;
      }
    }
  });
  it('erste Stufe ist nur ein kleiner Abplatzer', () => {
    for (let v = 0; v < CRACK_VARIANTS; v++) expect(crackPixels(v, 0).filter(p => p.tone === 0).length).toBeLessThanOrEqual(4);
  });
  it('sehen verschieden aus und mischen mehrere Arten', () => {
    const sig = new Set<string>();
    for (let v = 0; v < CRACK_VARIANTS; v++) sig.add(crackPixels(v, 3).map(p => `${p.x},${p.y},${p.tone}`).sort().join(';'));
    expect(sig.size).toBe(CRACK_VARIANTS);
    const kinds = new Set(Array.from({ length: CRACK_VARIANTS }, (_, v) => crackKind(v)));
    expect(kinds.size).toBe(4);
  });
});
