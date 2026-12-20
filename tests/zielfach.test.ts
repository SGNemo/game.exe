import { describe, expect, it } from 'vitest';
import { ZIEL_BURST_MAX, ZIEL_MAX, zielBin, zielBurst, zielBurstOre, zielHit, zielMult, zielNeed } from '../src/data/zielfach';
import { UPGRADES } from '../src/data/upgrades';
import { SHOP_LEVEL } from '../src/data/shop';

describe('Zielfach (Runde 39)', () => {
  it('ohne Wahl ist das Ziel die Mitte, sonst im Brett', () => {
    expect(zielBin(-1, 9)).toBe(4);
    expect(zielBin(20, 9)).toBe(8);
    expect(zielBin(2, 9)).toBe(2);
    expect(zielBin(NaN, 7)).toBe(3);
  });
  it('Leiste füllt sich und gibt einen Volltreffer', () => {
    let n = 0, full = 0;
    for (let k = 0; k < zielNeed(3) * 2; k++) { const r = zielHit(n, 3); n = r.n; if (r.full) full++; }
    expect(full).toBe(2);
    expect(n).toBe(0);
  });
  it('alles begrenzt', () => {
    expect(zielMult(0)).toBe(1);
    expect(zielMult(99)).toBeCloseTo(zielMult(ZIEL_MAX));
    expect(zielMult(ZIEL_MAX)).toBeLessThanOrEqual(1.5 + 1e-9);
    expect(zielBurst(99)).toBeLessThanOrEqual(ZIEL_BURST_MAX);
    expect(zielNeed(99)).toBeGreaterThanOrEqual(8);
    expect(zielBurstOre(3, Infinity, 2)).toBe(0);
    expect(zielBurstOre(1, 10, 2)).toBe(zielBurst(1) * 10 * 2);
  });
  it('Upgrade steht im Laden und ist begrenzt', () => {
    const u = UPGRADES.find(d => d.id === 'zielfach');
    expect(u?.max).toBe(ZIEL_MAX);
    expect(SHOP_LEVEL.zielfach).toBeGreaterThan(0);
  });
});
