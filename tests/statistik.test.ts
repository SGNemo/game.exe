import { describe, expect, it } from 'vitest';
import { tGrenze, tWert2p, vergleiche, vergleichTabelle } from '../tools/statistik';

/** Fester Zufall für den Test (Normalverteilung). */
function wuerfel(saat: number) {
  let s = saat >>> 0;
  const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}

describe('Echt oder Zufall (Bot-Vergleich)', () => {
  it('t-Verteilung stimmt mit der Tabelle überein', () => {
    expect(tWert2p(2.571, 5)).toBeCloseTo(0.05, 3);
    expect(tWert2p(4.032, 5)).toBeCloseTo(0.01, 3);
    expect(tGrenze(0.05, 11)).toBeCloseTo(2.201, 2);
    expect(tWert2p(0, 5)).toBeCloseTo(1, 6);
  });

  it('gleiche Läufe: sicher keine Wirkung, zu wenige Paare: kein Urteil', () => {
    expect(vergleiche([[5, 5], [7, 7]], { art: 'faktor' }, true).urteil).toBe('gleich');
    expect(vergleiche([[5, 9], [7, 12]], { art: 'faktor' }).urteil).toBe('zuwenig');
    expect(vergleiche([[1, 1], [2, 2], [3, 3], [4, 4]], { art: 'zahl' }).urteil).toBe('zufall');
    expect(vergleiche([[undefined, 1], [2, undefined]], { art: 'zahl' }).n).toBe(0);
  });

  it('klarer Unterschied wird erkannt, in Prozent und mit Bereich', () => {
    const v = vergleiche([[10, 12.1], [20, 23.8], [15, 18.2], [12, 14.3], [30, 36.5], [18, 21.4]], { art: 'faktor' });
    expect(v.urteil).toBe('echt');
    expect(v.diff).toBeCloseTo(0.2, 1);
    expect(v.von).toBeGreaterThan(0.1);
    expect(v.bis).toBeLessThan(0.3);
  });

  it('reiner Zufall wird selten für echt gehalten, eine echte Wirkung meist gefunden', () => {
    const n = wuerfel(7);
    let falsch = 0, falsch5 = 0, gefunden = 0;
    const N = 2000;
    for (let k = 0; k < N; k++) {
      const paar = (f: number) => Array.from({ length: 12 }, () => { const start = 10 * Math.exp(0.3 * n()); return [start * Math.exp(0.15 * n()), start * f * Math.exp(0.15 * n())] as const; });
      const a = vergleiche(paar(1), { art: 'faktor' });
      if (a.p < 0.01) falsch++;
      if (a.p < 0.05) falsch5++;
      if (vergleiche(paar(1.25), { art: 'faktor' }).p < 0.05) gefunden++;
    }
    expect(falsch / N).toBeLessThan(0.02);
    expect(falsch5 / N).toBeGreaterThan(0.03);
    expect(falsch5 / N).toBeLessThan(0.07);
    expect(gefunden / N).toBeGreaterThan(0.8);
  });

  it('Tabelle: eine Zeile je Messwert, gleiche Läufe als gleich', () => {
    const paare = [1, 2, 3, 4].map(x => ({ alt: { a: x }, neu: { a: x }, gleich: true }));
    const L = vergleichTabelle([{ name: 'Mid', paare }], [{ id: 'a', name: 'Tempo', art: 'zahl' }, { id: 'fehlt', name: 'Fehlt', art: 'zahl' }]);
    expect(L).toHaveLength(3);
    expect(L[2]).toContain('genau gleich');
  });
});
