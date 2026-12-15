import { describe, expect, it } from 'vitest';
import { deathChance, graveTime, maxMonsters, MONSTER_DEPTH, MONSTER_UPGRADES, MONSTERS, monstersAt, monsterStats, spawnChance } from '../src/data/monsters';
import { buildUnlocked } from '../src/data/village';
import { deserialize, newState, serialize } from '../src/state';
import { startRun } from '../src/data/progress';
import { computeStats } from '../src/stats';

describe('Monster', () => {
  it('kein Monster im Early Game', () => {
    for (let d = 0; d < MONSTER_DEPTH; d++) { expect(maxMonsters(d)).toBe(0); expect(spawnChance(d)).toBe(0); }
  });
  it('in jeder Tiefe ab dem Start gibt es eine passende Art', () => {
    for (let d = MONSTER_DEPTH; d < 400; d += 3) expect(monstersAt(d).length).toBeGreaterThan(0);
  });
  it('höchstens 8 gleichzeitig, Spawn-Chance gedeckelt', () => {
    expect(maxMonsters(10000)).toBe(8);
    expect(spawnChance(10000)).toBeLessThanOrEqual(0.012);
  });
  it('Arten haben eindeutige IDs', () => {
    expect(new Set(MONSTERS.map(m => m.id)).size).toBe(MONSTERS.length);
  });
  it('höchstens 20 % des Schwarms im Grab, Engel und Jäger senken das Risiko', () => {
    expect(deathChance(0, false, 0.2)).toBe(0);
    expect(deathChance(0.5, false, 0)).toBeLessThan(deathChance(0, false, 0));
    expect(deathChance(0, true, 0)).toBeLessThan(deathChance(0, false, 0));
  });
  it('Grab-Zeit sinkt mit dem Friedhof-Upgrade, bleibt aber positiv', () => {
    expect(graveTime(0)).toBe(45);
    expect(graveTime(10)).toBeGreaterThan(5);
    expect(graveTime(10)).toBeLessThan(graveTime(1));
  });
  it('alle Monster-Upgrades haben eine Höchststufe', () => {
    for (const u of MONSTER_UPGRADES) expect(u.max).toBeGreaterThan(0);
  });
});

describe('Friedhof und Baupläne', () => {
  it('Monster-Upgrades erst nach dem ersten Monster, Friedhof erst nach dem ersten Todesfall', () => {
    const s = newState();
    expect(buildUnlocked('jaegerheuer', s)).toBe(false);
    expect(buildUnlocked('friedhof', s)).toBe(false);
    s.monster.seen = 1;
    expect(buildUnlocked('jaegerheuer', s)).toBe(true);
    expect(buildUnlocked('friedhof', s)).toBe(false);
    s.monster.deaths = 1;
    expect(buildUnlocked('friedhof', s)).toBe(true);
  });
  it('Jäger kommen aus Upgrade und Karte', () => {
    const s = newState();
    s.upgrades.jaegerheuer = 2;
    s.cards.jaeger = 1;
    expect(computeStats(s).jaeger).toBe(3);
    expect(monsterStats(id => (id === 'schwert' ? 2 : 0), () => 0).swordMult).toBe(2);
  });
});

describe('Spielstand', () => {
  it('Glibber und Monster-Statistik werden gespeichert, Kernbruch leert Material', () => {
    const s = newState();
    s.mats.glibber = 5;
    s.monster.kills = 3;
    const b = deserialize(serialize(s))!;
    expect(b.mats.glibber).toBe(5);
    expect(b.monster.kills).toBe(3);
    startRun(b);
    expect(b.mats.glibber ?? 0).toBe(0);
    expect(b.monster.kills).toBe(3);
  });
  it('alte Spielstände ohne Monster laden', () => {
    const raw = JSON.parse(serialize(newState()));
    delete raw.mats; delete raw.monster;
    const b = deserialize(JSON.stringify(raw))!;
    expect(b.mats).toEqual({});
    expect(b.monster.deaths).toBe(0);
  });
});
