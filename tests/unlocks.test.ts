import { describe, expect, it } from 'vitest';
import { doKernbruch, KERN_DEPTH } from '../src/data/progress';
import { buyCheapestIn, isVisible, UPGRADE_BY_ID, upgradeCost } from '../src/data/upgrades';
import { AUTOMATIONS, automationOn, automationsOwned, checkUnlocks, isUnlocked, MEMORY_COST, nextAutomation, tailwind, TAILWIND_MAX, UNLOCKS } from '../src/data/unlocks';
import { deserialize, newState, serialize } from '../src/state';
import { CLICK_RATE, computeStats } from '../src/stats';

describe('Freischalten Stück für Stück', () => {
  it('am Anfang ist nur das Nötigste da', () => {
    const s = newState();
    expect(checkUnlocks(s)).toEqual([]);
    for (const u of UNLOCKS) expect(isUnlocked(s, u.id)).toBe(false);
    // Packs und Nagelbrett-Ausbau sind am Anfang versteckt, Willkommens-Pack wartet aber schon
    s.totals.ore = 1e6;
    expect(isVisible(s, UPGRADE_BY_ID.bins)).toBe(false);
    expect(isVisible(s, UPGRADE_BY_ID.packcost)).toBe(false);
    expect(isVisible(s, UPGRADE_BY_ID.teeth)).toBe(true);
    expect(s.packs).toBe(1);
  });
  it('schaltet nacheinander frei und bleibt über den Kernbruch', () => {
    const s = newState();
    s.totals.balls = 10;
    expect(checkUnlocks(s).map(u => u.id)).toContain('brett');
    s.totals.layers = 1;
    expect(checkUnlocks(s).map(u => u.id)).toContain('packs');
    expect(checkUnlocks(s)).toEqual([]); // nur einmal melden
    s.run.maxDepth = KERN_DEPTH;
    doKernbruch(s);
    expect(isUnlocked(s, 'packs')).toBe(true);
    expect(isUnlocked(s, 'brett')).toBe(true);
  });
  it('alte Spielstände schalten still frei, was schon erreicht ist', () => {
    const s = newState();
    s.totals.layers = 5; s.totals.balls = 500; s.totals.ore = 1e5; s.packsOpened = 4;
    const raw = JSON.parse(serialize(s));
    delete raw.unlocked;
    const back = deserialize(JSON.stringify(raw))!;
    expect(isUnlocked(back, 'packs')).toBe(true);
    expect(isUnlocked(back, 'brett')).toBe(true);
    expect(isUnlocked(back, 'dorf')).toBe(true);
  });
});

describe('Reset ohne Frust', () => {
  it('jeder Kernbruch bringt eine neue Automatik', () => {
    const s = newState();
    expect(automationsOwned(s)).toEqual([]);
    expect(nextAutomation(s)?.id).toBe(AUTOMATIONS[0].id);
    for (let n = 1; n <= 3; n++) {
      s.run.maxDepth = KERN_DEPTH;
      doKernbruch(s);
      expect(automationsOwned(s).length).toBe(n);
    }
    expect(automationOn(s, 'a_dorf')).toBe(true);
    s.autoOff.a_dorf = 1;
    expect(automationOn(s, 'a_dorf')).toBe(false);
    expect(automationOn(s, AUTOMATIONS[5].id)).toBe(false);
  });
  it('Automatik kauft nur in ihren Gruppen', () => {
    const s = newState();
    s.unlocked = { dorf: 1 };
    s.ore = 1e4; s.totals.ore = 1e4;
    const id = buyCheapestIn(s, ['Dorf'])!;
    expect(UPGRADE_BY_ID[id].group).toBe('Dorf');
  });
  it('Erinnerung: Stufen aus früheren Läufen kosten nur ein Viertel', () => {
    const s = newState();
    s.upgrades = { teeth: 4 };
    s.run.maxDepth = KERN_DEPTH;
    doKernbruch(s);
    expect(s.upgrades.teeth || 0).toBe(0);
    expect(s.kern.mem.teeth).toBe(4);
    const t = UPGRADE_BY_ID.teeth;
    expect(upgradeCost(t, 2, 1, 4)).toBe(Math.ceil(upgradeCost(t, 2) * MEMORY_COST));
    expect(upgradeCost(t, 4, 1, 4)).toBe(upgradeCost(t, 4));
  });
  it('Rückenwind: stark am Laufstart, weg ab der halben Rekordtiefe', () => {
    const s = newState();
    expect(tailwind(s)).toBe(1);
    s.run.maxDepth = 160;
    doKernbruch(s);
    expect(tailwind(s)).toBe(TAILWIND_MAX);
    const base = computeStats(s).dmg;
    s.run.maxDepth = 40;
    expect(tailwind(s)).toBeCloseTo(2);
    s.run.maxDepth = 80;
    expect(tailwind(s)).toBe(1);
    expect(computeStats(s).dmg).toBeCloseTo(base / TAILWIND_MAX);
  });
});

describe('Klicken', () => {
  it('am Anfang lohnend, später gedeckelt', () => {
    const s = newState();
    const st0 = computeStats(s);
    expect(st0.clickDmg).toBeGreaterThan(st0.dmg); // ein Klick schlägt härter als ein Biss
    expect(UPGRADE_BY_ID.hammer.max).toBeDefined();
    s.upgrades = { hammer: UPGRADE_BY_ID.hammer.max! };
    expect(computeStats(s).clickDmg).toBeLessThan(3 * Math.pow(1.6, 15));
    expect(CLICK_RATE).toBeLessThanOrEqual(6);
  });
});
