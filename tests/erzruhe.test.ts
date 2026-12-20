import { describe, expect, it } from 'vitest';
import { BIG_NORMAL, bigChance, calmLevel, glowOk, glowStep, oreCalmMap, singleLook, specialAlpha, SPECIAL_ALPHA } from '../src/world/orecalm';

describe('Erz-Ruhe bei viel Erz (Runde 35)', () => {
  it('wenig Erz: alles wie bisher', () => {
    expect(calmLevel(0.05)).toBe(0);
    expect(bigChance(0.05)).toBe(BIG_NORMAL);
    expect(glowStep(0.05)).toBe(1);
    for (let h = 0; h < 500; h++) {
      const hh = (h * 2654435761) >>> 0;
      expect(singleLook('gold', 'kupfer', 1, hh, 0.05)).toEqual({ big: ((hh >>> 9) % 100) / 100 < BIG_NORMAL, dens: 1 });
      expect(glowOk('gold', 'kupfer', hh, 0.05)).toBe(true);
    }
  });

  it('viel Erz: nur das Leit-Erz groß und leuchtend, andere kleine Körner', () => {
    let big = 0, glow = 0;
    for (let h = 0; h < 2000; h++) {
      const hh = (h * 2654435761) >>> 0;
      expect(singleLook('gold', 'kupfer', 2, hh, 0.4)).toEqual({ big: false, dens: 0 });
      expect(glowOk('gold', 'kupfer', hh, 0.4)).toBe(false);
      if (singleLook('kupfer', 'kupfer', 1, hh, 0.4).big) big++;
      if (glowOk('kupfer', 'kupfer', hh, 0.4)) glow++;
    }
    expect(big / 2000).toBeLessThan(0.2);
    expect(glow / 2000).toBeLessThan(0.35);
  });

  it('Leit-Erz = häufigstes Erz im Umkreis, Anteil zählt Erz und Sonderblöcke', () => {
    const cols = 12, rows = 6;
    const ore = (i: number) => (i % 3 === 0 ? 'kupfer' : i % 7 === 0 ? 'gold' : '');
    const m = oreCalmMap(cols, rows, ore, () => true, i => (i === 1 ? 'gold' : ''));
    expect(m.lead[7]).toBe('kupfer');
    expect(m.lead[2]).toBe('');
    const n = Array.from({ length: cols * rows }, (_, i) => i).filter(i => ore(i) || i === 1).length;
    expect(m.share).toBeCloseTo(n / (cols * rows));
  });
  it('häufige Ding-Sonderblöcke: nur das Leit-Ding bleibt klar, seltene immer', () => {
    const cols = 12, rows = 6;
    const sp = (i: number) => (i % 3 === 0 ? 'bomb' : i === 7 ? 'gold' : i === 8 ? 'treasure' : '');
    const m = oreCalmMap(cols, rows, () => '', () => true, sp);
    expect(m.leadSp[7]).toBe('bomb');
    expect(m.leadSp[8]).toBe('');
    expect(specialAlpha('gold', m.leadSp[7], 0.5)).toBeCloseTo(SPECIAL_ALPHA);
    expect(specialAlpha('bomb', m.leadSp[0], 0.5)).toBe(1);
    expect(specialAlpha('treasure', m.leadSp[8], 0.5)).toBe(1);
    expect(specialAlpha('gold', 'bomb', 0.05)).toBe(1);
  });
});
