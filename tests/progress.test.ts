import { describe, expect, it } from 'vitest';
import { canKernbruch, claimGoals, currentGoal, doKernbruch, GOALS, goalAt, goalLock, KERN_DEPTH, KERN_UPS, kernGain, kernStats, MID_DEPTH, phaseOf, START_ORE } from '../src/data/progress';
import { relicLevel } from '../src/data/treasure';
import { buyCheapest, costMult, UPGRADES, upgradeCost } from '../src/data/upgrades';
import { deserialize, newState, serialize } from '../src/state';
import { computeStats, PAUSE_DMG } from '../src/stats';
import { hpAt, valueAt } from '../src/world/field';

describe('Phasen', () => {
  it('Early -> Mid über die Tiefe, Late nach dem ersten Kernbruch', () => {
    const s = newState();
    expect(phaseOf(s)).toBe(0);
    s.run.maxDepth = MID_DEPTH;
    expect(phaseOf(s)).toBe(1);
    s.kern.count = 1;
    expect(phaseOf(s)).toBe(2);
  });
});

describe('Kernbruch', () => {
  it('erst ab dem Kern, tiefer gibt mehr, aber nicht explosiv', () => {
    const s = newState();
    s.run.maxDepth = KERN_DEPTH - 1;
    expect(canKernbruch(s)).toBe(false);
    expect(kernGain(s)).toBe(0);
    s.run.maxDepth = KERN_DEPTH;
    const a = kernGain(s);
    s.run.maxDepth = KERN_DEPTH + 60;
    const b = kernGain(s);
    s.run.maxDepth = KERN_DEPTH + 400;
    const c = kernGain(s);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeLessThan(1000);
  });
  it('setzt den Lauf zurück, Karten und Schätze bleiben', () => {
    const s = newState();
    s.ore = 1e9; s.upgrades = { teeth: 5, house: 3 }; s.cards = { bohr: 2 }; s.relics = { zahn: 3 }; s.ultra = 4;
    s.village = { bank: 10 }; s.run.maxDepth = 150; s.shards = 7; s.packs = 1;
    const got = doKernbruch(s);
    expect(got).toBeGreaterThan(0);
    expect(s.kern.count).toBe(1);
    expect(s.kern.shards).toBe(got);
    expect(s.ore).toBe(START_ORE); // Runde 5: immer genug für den ersten Krümel
    expect(s.upgrades).toEqual({});
    expect(s.village).toEqual({});
    expect(s.field).toBeNull();
    expect(s.run.maxDepth).toBe(0);
    expect(s.cards).toEqual({ bohr: 2 });
    expect(s.relics).toEqual({ zahn: 3 });
    expect(s.ultra).toBe(4);
    expect(s.shards).toBe(7);
    expect(s.packs).toBe(3);
  });
  it('Kern-Upgrades wirken und haben steigende Kosten', () => {
    const s = newState();
    for (const u of KERN_UPS) expect(u.cost(1)).toBeGreaterThanOrEqual(u.cost(0));
    s.kern.ups = { k_power: 2, k_cheap: 3, k_start: 1 };
    const ks = kernStats(s);
    expect(ks.dmgMult).toBeCloseTo(2.56);
    expect(costMult(s)).toBeCloseTo(0.729);
    expect(computeStats(s).dmg).toBeCloseTo(2.56 * PAUSE_DMG);
    doKernbruch(Object.assign(s, { run: { ...s.run, maxDepth: 150 } }));
    expect(s.ore).toBe(1000);
    expect(s.upgrades.more).toBe(5);
  });
});

describe('Ziel-Leiste', () => {
  it('gibt Belohnungen und geht endlos weiter', () => {
    const s = newState();
    expect(claimGoals(s)).toHaveLength(0);
    s.upgrades.more = 3;
    const packs = s.packs;
    const done = claimGoals(s);
    expect(done[0].text).toBe(GOALS[0].text);
    expect(s.goal).toBe(1);
    expect(s.ore).toBeGreaterThan(0);
    expect(s.packs).toBe(packs);
    for (let i = GOALS.length; i < GOALS.length + 10; i++) expect(goalAt(i).text.length).toBeGreaterThan(0);
  });
  it('ein Ziel, das noch nicht geht, wartet und sagt warum (Baue ein Haus vor dem Dorf)', () => {
    const s = newState();
    const house = GOALS.findIndex(g => g.text === 'Baue ein Haus');
    s.goal = house;
    s.xp.lvl = 3; s.upgrades.more = 15; // 15 Krümel, aber Level zu klein fürs Dorf
    const lock = goalLock(s, GOALS[house]);
    expect(lock).toMatch(/Dorf kommt mit Level 5/);
    // stattdessen kommt das nächste machbare Ziel dran und kann vorgezogen werden
    expect(currentGoal(s)).toBe(house + 1);
    const done = claimGoals(s);
    expect(done.map(g => g.text)).toContain('Habe 15 Krümel');
    expect(s.goal).toBe(house); // das Haus-Ziel bleibt offen
    expect(s.goalAhead).toContain(house + 1);
    // Dorf frei, Haus gebaut: Haus-Ziel zählt, das vorgezogene wird übersprungen
    s.unlocked.dorf = 1; s.upgrades.house = 1;
    claimGoals(s);
    expect(s.goal).toBeGreaterThan(house + 1);
    expect(s.goalAhead).not.toContain(house + 1);
  });
  it('Runde 47: „Habe 15 Krümel“ wartet, bis es genug Betten gibt', () => {
    const s = newState();
    const g = GOALS.findIndex(x => x.text === 'Habe 15 Krümel');
    s.goal = g; s.upgrades.more = 8; s.run.maxDepth = 30; s.totals.maxDepth = 30;
    expect(goalLock(s, GOALS[g])).toMatch(/Betten/);
    expect(currentGoal(s)).toBeGreaterThan(g);
    s.upgrades.house = 4; // 8 Betten dazu
    expect(goalLock(s, GOALS[g])).toBeNull();
  });
  it('jedes Ziel mit Sperre ist nach dem Kernbruch machbar', () => {
    const s = newState();
    s.kern.count = 1;
    for (const k of Object.keys(s.unlocked || {})) s.unlocked[k] = 1;
    for (const id of ['dorf', 'brett', 'packs', 'schaetze', 'feld']) s.unlocked[id] = 1;
    s.xp.lvl = 30; s.totals.ore = 1e30; s.run.maxDepth = 200; s.totals.maxDepth = 200;
    for (const g of GOALS) if (g.lock) expect(goalLock(s, g), g.text).toBeNull();
  });
});

describe('Balancing-Leitplanken', () => {
  it('Tiefe wird schneller härter als wertvoller', () => {
    for (const d of [10, 50, 100, 200]) expect(hpAt(d + 10) / hpAt(d)).toBeGreaterThan(valueAt(d + 10) / valueAt(d));
  });
  it('unbegrenzte Multiplikator-Upgrades bleiben im Budget', () => {
    // Elastizität ln(Wirkung)/ln(Kostenwachstum) der wichtigsten unbegrenzten Multiplikatoren
    const e = (mult: number, id: string) => Math.log(mult) / Math.log(UPGRADES.find(u => u.id === id)!.growth);
    const sum = e(1.15, 'teeth') + e(1.15, 'veins') + e(1.3, 'bins');
    expect(sum).toBeLessThan(0.6);
  });
  it('Fundstücke wirken mit abnehmendem Ertrag (Level über Kopien-Schwellen)', () => {
    expect(relicLevel({}, 'zahn')).toBe(0);
    expect(relicLevel({ zahn: 1 }, 'zahn')).toBe(1);
    expect(relicLevel({ zahn: 100 }, 'zahn')).toBeLessThan(10);
  });
  it('Vorarbeiter kauft das günstigste Upgrade', () => {
    const s = newState();
    s.ore = 12;
    expect(buyCheapest(s)).toBe('more');
    expect(s.ore).toBe(12 - upgradeCost(UPGRADES.find(u => u.id === 'more')!, 0));
  });
  it('alte Spielstände starten mit neuer Balance neu, Karten bleiben', () => {
    const old = newState() as unknown as Record<string, unknown>;
    old.version = 2; old.ore = 1e40; old.upgrades = { teeth: 90 }; old.cards = { bohr: 3 };
    delete old.kern; delete old.run;
    const s = deserialize(JSON.stringify(old))!;
    expect(s.ore).toBe(START_ORE);
    expect(s.upgrades).toEqual({});
    expect(s.cards).toEqual({ bohr: 3 });
    expect(s.kern.count).toBe(0);
    const again = deserialize(serialize(s))!;
    expect(again.kern).toEqual(s.kern);
  });
});
