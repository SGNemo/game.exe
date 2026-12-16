import { describe, expect, it } from 'vitest';
import { BOSS_DEPTH, BOSS_NAME, MONSTERS, monsterStats, NEST_DEPTH, nestsPerField, trapMax } from '../src/data/monsters';
import { ANIMALS, FEED_PER, friendLevel, friendPoints, HELPERS, helperEvery, newZoo, readZoo, SHINY_POINTS, zooBonus } from '../src/data/zoo';

describe('Runde 6: Bosse, Nester, Fallen', () => {
  it('jede Monster-Art hat einen Boss-Namen', () => {
    for (const m of MONSTERS) expect(BOSS_NAME[m.id]).toBeTruthy();
    expect(BOSS_DEPTH).toBeGreaterThan(8);
  });
  it('Nester erst ab ihrer Tiefe und höchstens 2 je Feld', () => {
    expect(nestsPerField(NEST_DEPTH - 1)).toBe(0);
    expect(nestsPerField(NEST_DEPTH)).toBeGreaterThan(0);
    expect(nestsPerField(5000)).toBeLessThanOrEqual(2);
  });
  it('Fallen nur mit Upgrade', () => {
    expect(trapMax(0)).toBe(0);
    expect(trapMax(1)).toBe(2);
    const st = monsterStats(id => (id === 'fallenbau' ? 3 : 0), () => 0);
    expect(st.trapMax).toBe(4);
    expect(st.lootMult).toBe(1);
  });
});

describe('Runde 6: Tiergarten-Freundschaft', () => {
  it('ohne befreites Tier zählt nichts', () => {
    const z = newZoo();
    z.fed.hase = 100; z.babies.hase = 2;
    expect(friendPoints(z, 'hase')).toBe(0);
  });
  it('Füttern, Babys und Shiny geben Punkte', () => {
    const z = newZoo();
    z.animals.hase = 1;
    expect(friendPoints(z, 'hase')).toBe(1);
    z.fed.hase = FEED_PER * 2;
    z.babies.hase = 1;
    z.shiny.hase = 1;
    expect(friendPoints(z, 'hase')).toBe(1 + 2 + 1 + (SHINY_POINTS - 1));
    expect(zooBonus(z).speed).toBeCloseTo(0.02 * friendLevel(friendPoints(z, 'hase')));
  });
  it('alte Spielstände bekommen leere Futter-/Baby-/Shiny-Listen', () => {
    const z = readZoo({ animals: { hase: 2 }, freed: 2, pets: 1, pending: [] });
    expect(z.food).toBe(0);
    expect(z.fed).toEqual({});
    expect(z.babies).toEqual({});
    expect(z.shiny).toEqual({});
    const z2 = readZoo({ animals: { hase: 1 }, food: 7, fed: { hase: 3, quatsch: 9 }, shiny: { igel: 1 } });
    expect(z2.food).toBe(7);
    expect(z2.fed).toEqual({ hase: 3 });
    expect(z2.shiny).toEqual({ igel: 1 });
  });
  it('Helfer sind echte Tiere und werden mit Freundschaft schneller', () => {
    for (const h of HELPERS) {
      expect(ANIMALS.some(a => a.id === h.id)).toBe(true);
      expect(helperEvery(h, 5, 0)).toBeLessThan(helperEvery(h, 1, 0));
      expect(helperEvery(h, 1, 6)).toBeLessThan(helperEvery(h, 1, 0));
    }
  });
});
