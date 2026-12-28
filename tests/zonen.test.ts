import { describe, expect, it } from 'vitest';
import { eventEvery, ZONE_EVENTS, ZONES, zoneLevel, zoneNeed, zoneStats } from '../src/data/zones';
import { Field, hpAt, HP_ZONE_DEPTH, ORE_VALUE, zoneOreAt } from '../src/world/field';
import { BIOMES } from '../src/world/scenery';
import { bulkCost, levelCost, OVERCAP, UPGRADE_BY_ID } from '../src/data/upgrades';
import { newState, deserialize, serialize } from '../src/state';
import { startRun } from '../src/data/progress';

describe('Zonen-Erz', () => {
  it('gibt es für jede Zone, passend zu den Biomen, mit Wert', () => {
    expect(ZONES.length).toBe(BIOMES.length);
    ZONES.forEach((z, i) => expect(z.name).toBe(BIOMES[i].name));
    for (const z of ZONES) expect(ORE_VALUE[z.ore]).toBeGreaterThan(1);
    expect(zoneOreAt(0)).toBe('bernstein');
    expect(zoneOreAt(100)).toBe('leerkristall');
    expect(zoneOreAt(500)).toBe('sonnenstein');
  });
  it('Sammel-Stufen: 10, 30, 90 … und nur logarithmisch', () => {
    expect(zoneLevel(9)).toBe(0);
    expect(zoneLevel(10)).toBe(1);
    expect(zoneLevel(29)).toBe(1);
    expect(zoneLevel(30)).toBe(2);
    expect(zoneLevel(90)).toBe(3);
    expect(zoneNeed(3)).toBe(90);
    for (let l = 1; l < 12; l++) expect(zoneLevel(zoneNeed(l))).toBe(l);
    const st = zoneStats({ jade: 90, rubin: 10 });
    expect(st.ore).toBeCloseTo(1.18);
    expect(st.dmg).toBeCloseTo(1.06);
    expect(st.speed).toBe(1);
    // eine Million Brocken: trotzdem nur + gut 1/2
    expect(zoneStats({ jade: 1e6 }).ore).toBeLessThan(1.7);
  });
  it('bleibt beim Kernbruch und beim Speichern erhalten', () => {
    const s = newState();
    s.zoneOre = { saphir: 42 };
    startRun(s);
    expect(s.zoneOre.saphir).toBe(42);
    expect(deserialize(serialize(s))!.zoneOre.saphir).toBe(42);
  });
});

describe('Zonen-Ereignisse', () => {
  it('jede Zone hat ein Ereignis, alle verschieden', () => {
    const ids = ZONES.map(z => z.event);
    expect(new Set(ids).size).toBe(ZONES.length);
    for (const id of ids) expect(ZONE_EVENTS[id].dur).toBeGreaterThan(0);
    expect(eventEvery(10)).toBeLessThan(eventEvery(0));
    for (const id of ['hoehlenkunde', 'ereignisdauer', 'zonenerz']) expect(UPGRADE_BY_ID[id].max).toBeGreaterThan(0);
  });
  it('Geröll: offene Zelle wird wieder ein Block', () => {
    const f = new Field(6, 6, 0, 0);
    const i = f.at(2, 3);
    expect(f.revive(i, 5, 'rubble')).toBe(false); // lebt noch
    f.kill(i);
    const alive = f.alive;
    expect(f.revive(i, 5, 'rubble')).toBe(true);
    expect(f.alive).toBe(alive + 1);
    expect(f.special[i]).toBe('rubble');
    expect(f.hp[i]).toBe(5);
  });
});

describe('Balancing Runde 3', () => {
  it('Härte steigt stetig, ohne Sprünge (Runde 9: Early steiler; Runde 39b: 40-80 m sanfter, 80-130 m steiler; Runde 51: 40-66 m noch sanfter)', () => {
    for (let d = 1; d < 300; d++) expect(hpAt(d)).toBeGreaterThan(hpAt(d - 1));
    // keine Sprünge an den Zonen-Grenzen
    for (const z of HP_ZONE_DEPTH.slice(1)) expect(hpAt(z) / hpAt(z - 1)).toBeLessThan(1.6);
    const g = (d: number) => hpAt(d + 1) / hpAt(d);
    expect(g(3)).toBeGreaterThan(g(50));
    // Runde 39b: 40-80 m flacher (Wand bei 56 m), dafür 80-130 m steiler; ab 130 m ~×1,4 gegenüber vorher
    const old = 2 * Math.pow(1.14, 10) * Math.pow(1.16, 14) * Math.pow(1.18, 16) * Math.pow(1.22, 40);
    expect(hpAt(66) / (2 * Math.pow(1.14, 10) * Math.pow(1.16, 14) * Math.pow(1.18, 16) * Math.pow(1.22, 26))).toBeLessThan(0.5);
    // Runde 51: 40-66 m leichter, dafür 66-80 m steil; am Ende (130 m) bleibt alles gleich
    expect(hpAt(80) / old).toBeLessThan(0.6);
    expect(g(50)).toBeLessThan(g(73));
    expect(hpAt(130) / (old * Math.pow(1.19, 50))).toBeGreaterThan(1.3);
    expect(hpAt(130) / (old * Math.pow(1.19, 50))).toBeLessThan(1.55);
    expect(g(50)).toBeLessThan(1.16);
  });
  it('Ebenen-Meter hängen nicht an der Feldgröße', () => {
    const f = new Field(10, 48, 3, 51, undefined, undefined, 24);
    expect(f.span).toBe(24);
    expect(f.depth(0)).toBe(51);
    expect(f.rowDepth(47)).toBe(51 + 23);
    const g = new Field(10, 48, 3, 51, undefined, f.toSave());
    expect(g.span).toBe(24);
  });
  it('Tiefen-Grenze: darüber ×OVERCAP, jede weitere Stufe zusätzlich ×Wachstum² (nie harte Wand)', () => {
    const u = UPGRADE_BY_ID.teeth;
    expect(levelCost(u, 4, 1, 5)).toBe(levelCost(u, 4, 1, Infinity));
    expect(levelCost(u, 5, 1, 5) / levelCost(u, 5, 1, Infinity)).toBeCloseTo(OVERCAP, 3);
    expect(levelCost(u, 6, 1, 5) / levelCost(u, 6, 1, Infinity)).toBeCloseTo(OVERCAP * u.growth * u.growth, 3);
    expect(isFinite(levelCost(u, 9, 1, 5))).toBe(true);
    const max = UPGRADE_BY_ID.bite; // echte Höchststufe bleibt hart
    expect(bulkCost(max, max.max!, Infinity, 1, 1, 0).n).toBe(0);
  });
});
