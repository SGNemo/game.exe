// Runde 49: jede Welt hat auch oben ihr eigenes Aussehen (nur Optik).
import { describe, expect, it } from 'vitest';
import { WELT_ARTEN } from '../src/data/weltfx';
import { paintGross, paintHaus, paintKulisse, GROSS_N, KULISSE_H, KULISSE_W } from '../src/world/weltkulisse';
import { kulisseFarben, laubRegel, OBEN } from '../src/world/weltoben';
import type { WeltId } from '../src/world/weltlook';

const IDS = WELT_ARTEN.map(a => a.id as WeltId);

/** Anteil gemalter Pixel, die nicht mit dem Boden (unterste Zeile) verbunden sind. */
function schwebend(px: Uint8Array, w: number, h: number, wrap: boolean): number {
  const seen = new Uint8Array(px.length), st: number[] = [];
  for (let x = 0; x < w; x++) for (const y of [h - 1, h - 2]) if (px[y * w + x]) st.push(y * w + x);
  while (st.length) {
    const i = st.pop()!;
    if (seen[i] || !px[i]) continue;
    seen[i] = 1;
    const x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      let X = x + dx; const Y = y + dy;
      if (wrap) X = (X + w) % w;
      if (X >= 0 && X < w && Y >= 0 && Y < h) st.push(Y * w + X);
    }
  }
  let all = 0, lose = 0;
  px.forEach((v, i) => { if (v) { all++; if (!seen[i]) lose++; } });
  return lose / Math.max(1, all);
}

describe('Welten oben', () => {
  it('jede Welt-Art hat Himmel, Farben und einen Satz für die Meldung', () => {
    for (const id of IDS) {
      expect(OBEN[id], id).toBeTruthy();
      expect(OBEN[id].ramp).toHaveLength(11);
      expect(OBEN[id].text.length).toBeGreaterThan(20);
      expect(laubRegel(id, 'tree_round')).toBeTruthy();
      expect(laubRegel(id, 'tree')).toBeNull(); // eine Baumart bleibt beim Biom
    }
  });
  it('Wahrzeichen sind hoch genug, lassen Himmel frei und schweben nicht', () => {
    for (const id of IDS) {
      const k = paintKulisse(id), filled = k.px.reduce((a, v) => a + (v ? 1 : 0), 0) / k.px.length;
      expect(filled, id).toBeGreaterThan(0.1);
      expect(filled, id).toBeLessThan(0.6);
      expect(k.px.findIndex(v => v > 0) / KULISSE_W, id).toBeLessThan(KULISSE_H * 0.3);
      expect(schwebend(k.px, k.w, k.h, true), id).toBeLessThan(0.005);
      expect(paintKulisse(id).px, id).toEqual(k.px); // fest, ohne Zufall
    }
  });
  it('nachts sind die Wahrzeichen dunkler als am Tag', () => {
    const lum = (c: number[]) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    for (const id of IDS) {
      const t = kulisseFarben(id, false), n = kulisseFarben(id, true);
      for (let i = 0; i < 11; i++) expect(lum(n[i]), id + i).toBeLessThan(lum(t[i]));
      expect(Math.max(...t.map(lum)), id).toBeLessThan(240); // keine grellen Flächen
    }
  });
  it('Dinge am Boden stehen auf der untersten Zeile und haben einen dunklen Rand', () => {
    for (const id of IDS) for (let v = 0; v < GROSS_N; v++) for (const p of [paintGross(id, v), paintHaus(id, v)]) {
      expect(p.px.slice((p.h - 1) * p.w).some(x => x > 0), id + v).toBe(true);
      expect(p.px.includes(12), id + v).toBe(true);
      expect(schwebend(p.px, p.w, p.h, false), id + v).toBeLessThan(0.02);
    }
  });
});
