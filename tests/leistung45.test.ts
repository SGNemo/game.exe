import { describe, expect, it } from 'vitest';
import { CaveMap, caveMix, bleedMap, BLEED_R, SUB, pocketSquash } from '../src/world/cavemix';
import { CAVES, SIDE_CAVES } from '../src/world/scenery';
import { keepSide, planSide, SIDE_CHUNK } from '../src/world/underrock';

/** Runde 45: schnellere Fassungen müssen genau dasselbe liefern wie die einfache Rechnung. */
const feld = (i: number) => ({
  cols: 60 - i, rows: 30 - (i % 3), depth0: 90 + i * 17, span: 6 + (i % 4),
  side: (x: number) => (x < 12 ? -1 : x > 46 ? 1 : 0),
  arealCave: (x: number) => (x < 6 ? SIDE_CAVES[i % SIDE_CAVES.length].id : ''),
});

describe('Höhlen-Karte', () => {
  it('ist gleich wie caveMix je Teil, auch wenn dieselbe Karte weiter benutzt wird', () => {
    const m = new CaveMap();
    for (let i = 0; i < 5; i++) {
      const f = feld(i);
      m.sync(f);
      const per = f.span / f.rows, vs = pocketSquash(1 / per);
      let falsch = 0;
      for (let sy = 0; sy < f.rows * SUB; sy++) for (let sx = 0; sx < f.cols * SUB; sx++) {
        const x = Math.floor(sx / SUB), id = f.arealCave(x);
        const soll = id ? CAVES.length + SIDE_CAVES.findIndex(c => c.id === id)
          : caveMix((sx + 0.5) / SUB - f.cols / 2, f.depth0 + ((sy + 0.5) / SUB) * per, f.side(x) !== 0, vs);
        if (m.data[sy * m.w + sx] !== soll) falsch++;
      }
      expect(falsch).toBe(0);
    }
  });

  it('Farbsaum findet den nächsten anderen Nachbarn', () => {
    const m = new CaveMap();
    m.sync(feld(1));
    const { other, near } = bleedMap(m);
    let falsch = 0;
    for (let y = 0; y < m.h; y += 3) for (let x = 0; x < m.w; x++) {
      const i = y * m.w + x;
      let best = Infinity;
      for (let yy = Math.max(0, y - BLEED_R); yy <= Math.min(m.h - 1, y + BLEED_R); yy++)
        for (let xx = Math.max(0, x - BLEED_R); xx <= Math.min(m.w - 1, x + BLEED_R); xx++)
          if (m.data[yy * m.w + xx] !== m.data[i]) best = Math.min(best, Math.hypot(xx - x, yy - y));
      const soll = best <= BLEED_R ? 1 - (best - 0.5) / (BLEED_R + 0.5) : 0;
      if (Math.abs(near[i] - soll) > 1e-5 || (other[i] >= 0) !== (best <= BLEED_R)) falsch++;
    }
    expect(falsch).toBe(0);
  });
});

describe('Fels-Kachel neben dem Feld', () => {
  it('Schlüssel ändert sich genau dann, wenn Deko wegfällt', () => {
    let geprueft = 0;
    for (let i = 0; i < 40; i++) {
      const alle = keepSide(planSide(i, 2, 0x5eed), () => false), p = planSide(i, 2, 0x5eed);
      const keine = keepSide(p, () => true);
      expect(p.crystals.length + p.grottos.length).toBe(0);
      expect(keepSide(planSide(i, 2, 0x5eed), (x, y) => x > SIDE_CHUNK + 40 && y > 0)).toBe(alle);
      if (alle.length > 1) { expect(keine).not.toBe(alle); geprueft++; }
    }
    expect(geprueft).toBeGreaterThan(10);
  });
});
