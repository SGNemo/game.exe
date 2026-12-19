import { describe, it, expect } from 'vitest';
import { villageNightVeil, VEIL_MAX, bulbBreath, pathFlies, BULB_COLS } from '../src/world/dorfabend';

describe('Dorf abends (Runde 28)', () => {
  it('Schleier: am Tag 0, nachts voll, dazwischen weich steigend', () => {
    expect(villageNightVeil(1)).toBe(0);
    expect(villageNightVeil(0)).toBeCloseTo(VEIL_MAX);
    let last = -1;
    for (let d = 1; d >= 0; d -= 0.05) { const v = villageNightVeil(d); expect(v).toBeGreaterThanOrEqual(last); last = v; }
  });
  it('Lichterkette atmet nur sanft (kein Blinken)', () => {
    for (let t = 0; t < 20; t += 0.37) { const b = bulbBreath(t, 3); expect(b).toBeGreaterThanOrEqual(0.75); expect(b).toBeLessThanOrEqual(1); }
    expect(BULB_COLS.length).toBeGreaterThan(1);
  });
  it('Glühwürmchen über dem Weg nur nachts, fest je Platz', () => {
    expect(pathFlies(-300, 300, 0, 10)).toHaveLength(0);
    const a = pathFlies(-300, 300, 1, 10), b = pathFlies(-300, 300, 1, 10);
    expect(a.length).toBeGreaterThan(3);
    expect(a).toEqual(b);
    for (const [, y, al] of a) { expect(y).toBeLessThan(0); expect(al).toBeLessThanOrEqual(1); }
  });
});
