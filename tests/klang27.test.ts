import { describe, expect, it } from 'vitest';
import { densityMul, DENSITY_FREE, REPEAT_MIN, SFX_LOWPASS } from '../src/sfx';
import { AMB_LOWPASS, HUM_GAIN } from '../src/ambsound';

describe('Klang gemütlich (Runde 27)', () => {
  it('einzelne Töne bleiben unverändert', () => {
    expect(densityMul(0, 0)).toBe(1);
    expect(densityMul(DENSITY_FREE, 0)).toBe(1);
  });
  it('viele Töne werden leiser, nie stumm', () => {
    expect(densityMul(DENSITY_FREE * 3, 0)).toBeLessThan(0.75);
    expect(densityMul(60, 50)).toBeGreaterThan(0.1);
  });
  it('Wiederholung desselben Tons wird weicher, mit Untergrenze', () => {
    expect(densityMul(0, 3)).toBeLessThan(densityMul(0, 1));
    expect(densityMul(0, 100)).toBe(REPEAT_MIN);
  });
  it('keine schrillen Höhen', () => {
    expect(SFX_LOWPASS).toBeLessThanOrEqual(5500);
    expect(AMB_LOWPASS).toBeLessThanOrEqual(5500);
    expect(HUM_GAIN).toBeLessThan(0.7);
  });
});

describe('Eigene Umgebung Spielstube/Tiergarten (Runde 27)', async () => {
  const amb = await import('../src/world/ambience');
  const snd = await import('../src/ambsound');
  it('Klang-Liste stimmt mit dem Ton überein', () => {
    expect([...amb.MIX_KEYS]).toEqual([...snd.AMB_KEYS]);
  });
  it('Überblenden ist weich und vollständig', () => {
    const a = { ...snd.AMB_SILENT, wind: 1 };
    const half = amb.blendMix(a, amb.PARK_MIX, 0.5);
    expect(half.wind).toBeCloseTo((1 + amb.PARK_MIX.wind) / 2);
    expect(amb.blendMix(a, amb.HALL_MIX, 1).murmur).toBe(1);
    expect(amb.PLACE_FADE).toBeLessThan(2);
  });
});
