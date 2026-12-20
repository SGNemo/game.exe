import { describe, expect, it } from 'vitest';
import { CURIO_DATES, CURIO_MAIN, CURIOS, dateCurios, dayMatches, newCurio } from '../src/data/curios';
import sprites from '../assets/sprites.json';

describe('Kuriositäten Runde 38', () => {
  it('jede Kuriosität hat ein Bild im Sheet curio', () => {
    const an = (sprites as { sprites: Record<string, { animations: Record<string, unknown> }> }).sprites.curio.animations;
    for (const d of CURIOS) expect(an[d.id], d.id).toBeTruthy();
  });

  it('Kalender-Funde zählen extra, Klick-Funde haben eine Art', () => {
    expect(CURIO_MAIN.length + CURIO_DATES.length).toBe(CURIOS.length);
    for (const d of CURIO_DATES) expect(d.days?.length, d.id).toBeGreaterThan(0);
    for (const d of CURIOS.filter(q => q.where === 'click')) expect(d.poke, d.id).toBeTruthy();
    expect(new Set(CURIOS.map(d => d.id)).size).toBe(CURIOS.length);
  });

  it('Tage passen', () => {
    expect(dayMatches(['12-24'], new Date(2026, 11, 24))).toBe(true);
    expect(dayMatches(['12-24'], new Date(2026, 11, 23))).toBe(false);
    expect(dayMatches(['fr13'], new Date(2026, 1, 13))).toBe(true); // Freitag, 13.2.2026
    expect(dayMatches(['fr13'], new Date(2026, 0, 13))).toBe(false); // Dienstag
    expect(dayMatches(['02-29'], new Date(2028, 1, 29))).toBe(true);
  });

  it('Kalender-Fund erst ab Mid und nur einmal', () => {
    const c = newCurio();
    const xmas = new Date(2026, 11, 20);
    expect(dateCurios(c, 10, xmas)).toEqual([]);
    expect(dateCurios(c, 60, xmas).map(d => d.id)).toEqual(['leuchtnase']);
    c.found.leuchtnase = 1;
    expect(dateCurios(c, 60, xmas)).toEqual([]);
    expect(dateCurios(c, 60, new Date(2026, 6, 7))).toEqual([]);
  });
});
