import { describe, expect, it } from 'vitest';
import { pace, paceU, startDelay, PACE_SPREAD, START_SPREAD } from '../src/data/stagger';

describe('Krümel nicht im Gleichschritt (Runde 38)', () => {
  const phases = Array.from({ length: 20000 }, (_, i) => (i + 0.5) / 2000); // wie rnd() * 10
  it('Lauf-Tempo streut, die Laufzeit bleibt im Mittel gleich', () => {
    const inv = phases.reduce((a, p) => a + 1 / pace(p), 0) / phases.length;
    expect(Math.abs(inv - 1)).toBeLessThan(0.005);
    const ps = phases.map(pace);
    expect(Math.min(...ps)).toBeGreaterThan(1 / (1 + PACE_SPREAD) - 1e-9);
    expect(Math.max(...ps)).toBeLessThan(1 / (1 - PACE_SPREAD) + 1e-9);
    expect(Math.max(...ps) - Math.min(...ps)).toBeGreaterThan(0.2);
  });
  it('Streuung gleichmäßig, Start-Wartezeit kurz und verteilt', () => {
    const u = phases.map(paceU);
    expect(Math.abs(u.reduce((a, b) => a + b, 0) / u.length)).toBeLessThan(0.01);
    const d = phases.map(startDelay);
    expect(Math.min(...d)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...d)).toBeLessThanOrEqual(START_SPREAD);
    expect(Math.abs(d.reduce((a, b) => a + b, 0) / d.length - START_SPREAD / 2)).toBeLessThan(0.02);
  });
  it('kein Zufall: gleiche Phase, gleicher Wert', () => {
    expect(pace(3.21)).toBe(pace(3.21));
    expect(startDelay(3.21)).toBe(startDelay(3.21));
  });
});
