import { describe, expect, it } from 'vitest';
import { ANIMALS, BASE_ANIMALS, CARE_PER, caveBaby, doubleCare, friendPoints, keeperWish, newZoo, readZoo, RESCUE_FROM, rollAnimal, rollRescue, viaOf, WISH_KINDS, wishEvery, ZOO_UPGRADES } from '../src/data/zoo';
import { readFileSync } from 'node:fs';

const sprites = JSON.parse(readFileSync(new URL('../assets/sprites.json', import.meta.url), 'utf8')).sprites;
const hasAnimSprite = (sheet: string, anim: string) => !!sprites[sheet]?.animations?.[anim];

describe('Runde 15: Bernstein und Tierbau', () => {
  it('jede Befreiungs-Art hat eigene Tiere, die nicht für 100 % zählen', () => {
    for (const via of ['amber', 'burrow'] as const) {
      const list = ANIMALS.filter(a => a.via === via);
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.some(a => BASE_ANIMALS.includes(a))).toBe(false);
      expect(RESCUE_FROM[via]).toBe(Math.min(...list.map(a => a.from)));
    }
  });
  it('Käfige würfeln nie Bernstein- oder Bau-Tiere, Bernstein nur Bernstein-Tiere', () => {
    let k = 0;
    const r = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 400; i++) {
      expect(viaOf(rollAnimal(150, {}, false, r))).toBe('cage');
      expect(viaOf(rollAnimal(150, {}, false, r, 'amber'))).toBe('amber');
      expect(viaOf(rollAnimal(150, {}, i % 2 === 0, r, 'burrow'))).toBe('burrow');
    }
  });
  it('flach gibt es nur Käfige, tiefer auch Bernstein und Bau', () => {
    expect(rollRescue(70, () => 0)).toBe('cage');
    expect(rollRescue(70, () => 0.99)).toBe('cage');
    expect(rollRescue(RESCUE_FROM.amber, () => 0)).toBe('amber');
    expect(rollRescue(RESCUE_FROM.burrow, () => 0.99)).toBe('burrow');
    expect(rollRescue(120, () => 0.5)).toBe('cage');
  });
});

describe('Runde 15: Wünsche und Gehege-Deko', () => {
  it('erfüllte Wünsche geben Freundschaft (alle CARE_PER)', () => {
    const z = newZoo();
    z.animals.hase = 1;
    const base = friendPoints(z, 'hase');
    z.care.hase = CARE_PER - 1;
    expect(friendPoints(z, 'hase')).toBe(base);
    z.care.hase = CARE_PER * 2;
    expect(friendPoints(z, 'hase')).toBe(base + 2);
  });
  it('alte Spielstände laden ohne Pflege-Felder', () => {
    const z = readZoo({ animals: { hase: 2 } });
    expect(z.care).toEqual({});
    expect(z.wishes).toBe(0);
    expect(readZoo({ care: { hase: 3, quatsch: 2 }, wishes: 7 }).care).toEqual({ hase: 3 });
  });
  it('Deko-Boni sind klein und gedeckelt', () => {
    for (const id of ['spielkiste', 'kletterbaum', 'kuschelhoehle']) {
      const u = ZOO_UPGRADES.find(x => x.id === id)!;
      expect(u.max).toBeLessThanOrEqual(3);
    }
    expect(wishEvery(3)).toBeGreaterThan(25);
    expect(doubleCare(3)).toBeLessThan(1);
    expect(caveBaby(3)).toBeLessThanOrEqual(2);
    expect(keeperWish(99)).toBeLessThanOrEqual(0.8);
    expect(WISH_KINDS.length).toBe(3);
  });
  it('neue Tiere haben Sprites', () => {
    for (const a of ANIMALS.filter(x => x.via)) for (const an of ['_idle', '_walk', '_happy', '_sleep', '_hop']) expect(hasAnimSprite('animal', a.id + an)).toBe(true);
    for (const an of ['amber_block', 'amber_0', 'burrow_block', 'burrow_lip']) expect(hasAnimSprite('rescue', an)).toBe(true);
    for (const an of ['wish_ball', 'wish_brush', 'wish_treat', 'ball']) expect(hasAnimSprite('zoo_care', an)).toBe(true);
    for (const an of ['tree_3', 'cave_3', 'toybox']) expect(hasAnimSprite('zoo_deco', an)).toBe(true);
  });
});
