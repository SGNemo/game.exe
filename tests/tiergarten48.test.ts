// Runde 48: Bilder des Tiergarten-Gebiets sind da, das Licht ist an der Laterne am stärksten und wird nach außen schwächer.
import { describe, expect, it } from 'vitest';
import sprites from '../assets/sprites.json';
import { hash, lightAt, soft, type ParkPlan } from '../src/ui/parkart';

type Sheet = { frameW: number; frameH: number; animations: Record<string, unknown> };
const sh = (sprites as unknown as { sprites: Record<string, Sheet> }).sprites;

describe('Tiergarten-Gebiet (Runde 48)', () => {
  it('hat alle Bilder', () => {
    expect(Object.keys(sh.park.animations)).toEqual(expect.arrayContaining(['barn', 'gate']));
    expect(Object.keys(sh.park_small.animations)).toEqual(expect.arrayContaining(['fence', 'bed_0', 'bed_1', 'bed_2', 'bowls', 'sack']));
  });
  it('Licht fällt von der Laterne nach außen ab', () => {
    const p = { lights: [{ x: 50, y: 50, rx: 30, ry: 20, a: 0.8 }] } as unknown as ParkPlan;
    const v = [0, 10, 20, 29].map(d => lightAt(p, 50 + d, 50));
    for (let i = 1; i < v.length; i++) expect(v[i]).toBeLessThan(v[i - 1]);
    expect(lightAt(p, 200, 50)).toBe(0);
  });
  it('malt immer gleich (fester Zufall)', () => {
    expect(hash(3, 7, 1)).toBe(hash(3, 7, 1));
    expect(soft(1.3, 2.6, 4)).toBeGreaterThanOrEqual(0);
    expect(soft(1.3, 2.6, 4)).toBeLessThanOrEqual(1);
  });
});
