import { describe, expect, it } from 'vitest';
import { CHALK_ALPHA, chalkAlpha, planCells, plansFor } from '../src/world/digplans';

const r = () => 0.5;
describe('Grab-Vorhaben', () => {
  it('Tunnel läuft vom Krümel weg in einer Reihe', () => {
    const c = planCells('tunnel', 10, 5, 1, 0, 40, 20, r);
    expect(c.length).toBeGreaterThanOrEqual(5);
    expect(c.every(i => Math.floor(i / 40) === 5)).toBe(true);
    expect(c[1] % 40).toBe(9); // Krümel steht rechts, also nach links
  });
  it('Schacht geht nach unten, Treppe schräg, Höhle ist rund und beginnt am Block', () => {
    const s = planCells('schacht', 10, 5, 0, -1, 40, 20, r);
    expect(s.every(i => i % 40 === 10)).toBe(true);
    expect(Math.floor(s[1] / 40)).toBe(6);
    const t = planCells('treppe', 10, 5, -1, 0, 40, 20, r);
    expect(new Set(t.map(i => Math.floor(i / 40))).size).toBeGreaterThan(3);
    const h = planCells('hoehle', 10, 5, -1, 0, 40, 20, r);
    expect(h[0]).toBe(5 * 40 + 10);
    expect(h.length).toBeGreaterThan(6);
  });
  it('bleibt im Feld', () => {
    for (const k of ['tunnel', 'schacht', 'treppe', 'hoehle'] as const) for (const i of planCells(k, 0, 19, 1, 0, 40, 20, Math.random)) expect(i).toBeLessThan(800);
  });
  it('Arten mit Vorlieben', () => {
    expect(plansFor('bohr')).toContain('schacht');
    expect(plansFor('geist')).toEqual([]);
  });
});

describe('Kreide-Kante', () => {
  it('blendet weich ein und aus, nie über der Grund-Deckkraft', () => {
    expect(chalkAlpha(0, 90)).toBe(0);
    expect(chalkAlpha(5, 60)).toBe(CHALK_ALPHA);
    expect(chalkAlpha(80, 10)).toBeLessThan(CHALK_ALPHA);
    expect(chalkAlpha(90, 0)).toBe(0);
    for (let t = 0; t <= 90; t += 0.5) expect(chalkAlpha(t, 90 - t)).toBeLessThanOrEqual(CHALK_ALPHA);
  });
});
