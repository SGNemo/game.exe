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

import { BIOME_LOOKS, BIOME_WEATHER, SURFACE_BIOMES as SB, recolorPixel, weatherLook } from '../src/data/surface';
describe('Dorf je Biom', () => {
  it('jedes Biom hat einen Look, das Tal bleibt original', () => {
    for (const b of SB) expect(BIOME_LOOKS[b.id]).toBeDefined();
    expect(recolorPixel(BIOME_LOOKS.tal.tree, 0x2a, 0x5f, 0x5c)).toBeNull();
  });
  it('Laub wird im Herbst orange, Umriss und Stamm bleiben', () => {
    const o = recolorPixel(BIOME_LOOKS.herbst.tree, 0x3f, 0x8a, 0x7a)!;
    expect(o[0]).toBeGreaterThan(o[2]);
    expect(recolorPixel(BIOME_LOOKS.herbst.tree, 0x12, 0x0c, 0x1c)).toBeNull();
    expect(recolorPixel(BIOME_LOOKS.herbst.tree, 0x5a, 0x3a, 0x2c)).toBeNull();
  });
  it('rote und türkise Dächer werden getauscht, Gold-Dach nicht', () => {
    expect(recolorPixel(BIOME_LOOKS.kueste.roof, 0x7a, 0x34, 0x56)).not.toBeNull();
    expect(recolorPixel(BIOME_LOOKS.wueste.roof, 0x33, 0x64, 0x73)).not.toBeNull();
    expect(recolorPixel(BIOME_LOOKS.wueste.roof, 0xff, 0xd0, 0x4d)).toBeNull();
  });
  it('Biom-Wetter: nur Name/Aussehen, nur bekannte Wetter', () => {
    expect(weatherLook('wueste', 'sturm').name).toBe('Sandsturm');
    expect(weatherLook('tal', 'sturm')).toEqual({});
    const ids = ['klar', 'regen', 'schnee', 'nebel', 'sterne', 'regenbogen', 'sturm', 'gewitter'];
    for (const m of Object.values(BIOME_WEATHER)) for (const id of Object.keys(m)) expect(ids).toContain(id);
  });
});

import { BIOME_ANIMALS, animalCount } from '../src/data/surface';
import { deepRock } from '../src/world/scenery';
describe('Runde 10 Grafik: Tiere, späte Stufen, Kern-Gestein', () => {
  const S = (sprites as { sprites: Record<string, { animations: Record<string, unknown> }> }).sprites;
  it('jedes Biom hat Tiere mit Lauf- und Steh-Animation', () => {
    for (const b of SURFACE_BIOMES) {
      expect(BIOME_ANIMALS[b.id]?.length, b.id).toBeGreaterThan(0);
      for (const a of BIOME_ANIMALS[b.id]) {
        expect(S.surface_animal.animations[a + '_walk'], a).toBeTruthy();
        expect(S.surface_animal.animations[a + '_idle'], a).toBeTruthy();
      }
    }
    expect(animalCount(0)).toBe(0);
    expect(animalCount(99)).toBe(6);
  });
  it('späte Stufen: Burg, Zeppelin, Sternwarte', () => {
    expect(SURFACE_STAGES.map(s => s.name)).toEqual(expect.arrayContaining(['Burgstadt', 'Himmelshafen', 'Sternwarte']));
    expect(S.surface_late.animations.castle).toBeTruthy();
    expect(S.surface_late.animations.observatory).toBeTruthy();
    expect(S.sky_zeppelin.animations.zeppelin).toBeTruthy();
    expect(surfaceStage(st(170))).toBe(6);
    expect(surfaceStage(st(300))).toBe(8);
  });
  it('Kern-Gestein je Schicht hat Sprites', () => {
    expect(deepRock(199)).toBeNull();
    for (const d of [200, 260, 310, 360, 410, 520]) expect(S.block.animations[deepRock(d)!], String(d)).toBeTruthy();
  });
});
