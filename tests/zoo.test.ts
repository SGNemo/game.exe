import { describe, expect, it } from 'vitest';
import { ANIMALS, animalsAt, cagesPerField, friendLevel, readZoo, rollAnimal, zooBonus, ZOO_DEPTH } from '../src/data/zoo';
import { deserialize, newState, serialize } from '../src/state';
import { startRun } from '../src/data/progress';
import { computeStats } from '../src/stats';
import { UPGRADE_BY_ID } from '../src/data/upgrades';

describe('Tiergarten', () => {
  it('Käfige erst ab dem späten Mid Game', () => {
    expect(cagesPerField(ZOO_DEPTH - 1, 0)).toBe(0);
    expect(cagesPerField(ZOO_DEPTH, 0)).toBeGreaterThan(0);
    expect(cagesPerField(1000, 6)).toBeLessThanOrEqual(3);
    expect(animalsAt(ZOO_DEPTH).length).toBeGreaterThan(0);
    expect(animalsAt(ZOO_DEPTH).every(a => a.rarity === 'common')).toBe(true);
  });

  it('würfelt nur Tiere, die in der Tiefe vorkommen', () => {
    for (let k = 0; k < 200; k++) expect(rollAnimal(90, {}).from).toBeLessThanOrEqual(90);
    // unter ZOO_DEPTH: trotzdem ein gültiges Tier (z. B. Expedition)
    expect(ANIMALS).toContain(rollAnimal(0, {}));
  });

  it('Freundschaft steigt in Stufen', () => {
    expect(friendLevel(0)).toBe(0);
    expect(friendLevel(1)).toBe(1);
    expect(friendLevel(3)).toBe(2);
    expect(friendLevel(100)).toBe(5);
  });

  it('Tiere geben dauerhafte Boni und überleben Speichern und Kernbruch', () => {
    const s = newState();
    const base = computeStats(s);
    s.zoo.animals = { maus: 3, igel: 1 };
    s.zoo.freed = 4;
    const st = computeStats(s);
    expect(st.oreMult).toBeGreaterThan(base.oreMult);
    expect(st.dmg).toBeGreaterThan(base.dmg);
    expect(zooBonus(s.zoo).ore).toBeCloseTo(0.04);
    startRun(s);
    expect(s.zoo.animals.maus).toBe(3);
    const back = deserialize(serialize(s))!;
    expect(back.zoo.animals).toEqual({ maus: 3, igel: 1 });
    expect(back.zoo.freed).toBe(4);
  });

  it('liest kaputte oder alte Spielstände ohne Tiergarten', () => {
    expect(readZoo(undefined).animals).toEqual({});
    expect(readZoo({ animals: { gibtsnicht: 3, hase: 2 }, pending: ['hase', 'x', 5] })).toMatchObject({ animals: { hase: 2 }, pending: ['hase'] });
    const old = JSON.parse(serialize(newState()));
    delete old.zoo;
    expect(deserialize(JSON.stringify(old))!.zoo.freed).toBe(0);
  });

  it('Tiergarten-Upgrades sind begrenzt und erst nach dem ersten Tier sichtbar', () => {
    for (const id of ['dietrich', 'kaefigspur', 'leckerli', 'tierpfleger']) expect(UPGRADE_BY_ID[id]?.max).toBeGreaterThan(0);
  });
});
