import { describe, expect, it } from 'vitest';
import { deserialize, newState, serialize } from '../src/state';
import { krumelName } from '../src/data/names';
import {
  addFame, cleanNick, displayName, FAME_BONUS_MAX, FAME_LOG_MAX, fameDig, fameDmg, fameKey, fameName, favOre, hallStage, honoredInRun, renameFame,
} from '../src/data/fame';
import { computeStats } from '../src/stats';

describe('Runde 9: Ruhmeshalle ausgebaut', () => {
  it('Umbenennen: eigener Name überall, leer = alter Name, Unsinn wird entfernt', () => {
    const s = newState();
    addFame(s, 'normal', 3, 'meister', 20);
    expect(renameFame(s, 'normal', 3, '  Sir <b>Krümel</b>  ')).toBe(true);
    expect(displayName(s, 'normal', 3)).toBe('Sir bKrümelb');
    expect(fameName(s, s.fame[fameKey('normal', 3)])).toBe('Sir bKrümelb der Meister');
    expect(cleanNick('x'.repeat(40)).length).toBeLessThanOrEqual(18);
    renameFame(s, 'normal', 3, '');
    expect(displayName(s, 'normal', 3)).toBe(krumelName(s.nameSeed, 'normal', 3));
    expect(renameFame(s, 'normal', 9, 'Niemand')).toBe(false);
  });

  it('Lebenslauf: Taten je Lauf, Blöcke, Tiefe, Lieblings-Erz – und bleibt beim Speichern', () => {
    const s = newState();
    addFame(s, 'jaeger', 1, 'boss', 10);
    s.kern.count = 2;
    addFame(s, 'jaeger', 1, 'boss', 12);
    addFame(s, 'jaeger', 1, 'meister', 20);
    addFame(s, 'jaeger', 1, 'meister', 21); // nur einmal
    const e = s.fame[fameKey('jaeger', 1)];
    expect(e.log!.map(d => [d.run, d.why])).toEqual([[1, 'boss'], [3, 'boss'], [3, 'meister']]);
    fameDig(e, 'coal', 12.5, 22); fameDig(e, 'jade', 30, 22); fameDig(e, 'jade', 31, 22);
    expect(e.blocks).toBe(3);
    expect(e.deep).toBe(31);
    expect(e.lvl).toBe(22);
    expect(favOre(e)).toBe('jade');
    expect(honoredInRun(s, 3)[0].why).toEqual(['boss', 'meister']);
    expect(honoredInRun(s, 2)).toEqual([]);
    renameFame(s, 'jaeger', 1, 'Pfeil');
    const back = deserialize(serialize(s))!;
    const b = back.fame[fameKey('jaeger', 1)];
    expect(b.nick).toBe('Pfeil');
    expect(b.blocks).toBe(3);
    expect(favOre(b)).toBe('jade');
    expect(b.log!.length).toBe(3);
    for (let i = 0; i < 30; i++) addFame(s, 'jaeger', 1, 'held');
    expect(e.log!.length).toBe(FAME_LOG_MAX);
  });

  it('Ruhm-Bonus ist klein und gedeckelt, Halle wächst mit Einträgen', () => {
    const s = newState();
    expect(fameDmg(s)).toBe(1);
    expect(hallStage(s)).toBe(0);
    const base = computeStats(s).dmg;
    for (let i = 0; i < 5; i++) addFame(s, 'normal', i, 'held');
    expect(fameDmg(s)).toBeCloseTo(1.05);
    expect(computeStats(s).dmg / base).toBeCloseTo(1.05);
    expect(hallStage(s)).toBe(1);
    for (let i = 5; i < 40; i++) addFame(s, 'normal', i, 'held');
    expect(fameDmg(s)).toBeCloseTo(1 + FAME_BONUS_MAX);
    expect(hallStage(s)).toBe(3);
  });
});
