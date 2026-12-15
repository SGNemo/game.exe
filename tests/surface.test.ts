import { describe, expect, it } from 'vitest';
import { SURFACE_BIOMES, SURFACE_STAGES, stageAlpha, surfaceBiome, surfaceLevel, surfaceStage } from '../src/data/surface';
import sprites from '../assets/sprites.json';

const st = (depth: number, kern = 0) => ({ run: { maxDepth: depth }, kern: { count: kern } }) as never;

describe('Oberwelt-Stufen (Runde 10)', () => {
  it('startet schlicht und wächst mit der Rekordtiefe', () => {
    expect(surfaceStage(st(0))).toBe(0);
    expect(surfaceStage(st(6))).toBe(1);
    expect(surfaceStage(st(39))).toBe(2);
    expect(surfaceStage(st(40))).toBe(3);
    expect(surfaceStage(st(500))).toBe(SURFACE_STAGES.length - 1);
  });
  it('blendet weich ein und nie rückwärts mit mehr Tiefe', () => {
    let last = -1;
    for (let d = 0; d <= 140; d += 0.5) { const l = surfaceLevel(st(d)); expect(l).toBeGreaterThanOrEqual(last); last = l; }
    expect(stageAlpha(surfaceLevel(st(38)), 3)).toBeGreaterThan(0);
    expect(stageAlpha(surfaceLevel(st(38)), 3)).toBeLessThan(1);
  });
  it('nach einem Umzug ist die Lichtung schon eingerichtet', () => {
    expect(surfaceStage(st(0, 1))).toBe(1);
    expect(surfaceStage(st(0, 4))).toBe(2);
  });
});

describe('Oberwelt-Biome (Runde 10)', () => {
  it('wechseln mit jedem Kernbruch und fangen danach von vorn an', () => {
    expect(surfaceBiome(st(0, 0)).id).toBe('tal');
    expect(surfaceBiome(st(0, 1)).id).toBe('herbst');
    expect(surfaceBiome(st(0, SURFACE_BIOMES.length)).id).toBe('tal');
  });
  it('haben alle Sprites (Berge, ferne Siedlung, Bodendeko)', () => {
    const S = (sprites as { sprites: Record<string, { animations: Record<string, unknown> }> }).sprites;
    for (const b of SURFACE_BIOMES) {
      expect(S[b.sheet]?.animations.far, b.id).toBeTruthy();
      expect(S[b.sheet]?.animations.near, b.id).toBeTruthy();
      expect(S.skyline.animations['mid_' + b.id], b.id).toBeTruthy();
      expect(S.surface_deco.animations[b.id + '_1'], b.id).toBeTruthy();
    }
    expect(S.sky_extra.animations.balloon).toBeTruthy();
    expect(S.sky_extra.animations.lantern).toBeTruthy();
  });
});
