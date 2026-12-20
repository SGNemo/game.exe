// Runde 33: Spar-Ziel (Erz zurücklegen) und wichtige Upgrades markieren
import { describe, expect, it } from 'vitest';
import { buyCheapest, canSpend, freeMat, goalBudget, goalCost, goalDef, goalList, goalReady, hasMatsFor, isVisible, MAX_GOALS, nextLevelCost, reservedOre, spendableOre, UPGRADES, UPGRADE_BY_ID } from '../src/data/upgrades';
import { UNLOCKS } from '../src/data/unlocks';
import { matCost } from '../src/data/buildmats';
import { deserialize, newState, serialize } from '../src/state';
import { etaText, goalEta, keyMarks, TOP_PICKS } from '../src/data/savegoal';

function rich() {
  const s = newState();
  s.totals.ore = 1e9;
  return s;
}

describe('Spar-Ziel', () => {
  it('ohne Ziel ist alles ausgebbar', () => {
    const s = rich(); s.ore = 500;
    expect(reservedOre(s)).toBe(0);
    expect(spendableOre(s)).toBe(500);
    expect(canSpend(s, 500)).toBe(true);
  });

  it('legt Erz bis zum Preis zurück und schützt es vor anderen Käufen', () => {
    const s = rich();
    const u = UPGRADES.find(x => isVisible(s, x) && !x.autoOf && x.id === 'more') ?? UPGRADES.find(x => isVisible(s, x) && !x.autoOf)!;
    s.saveGoals = [u.id];
    expect(goalDef(s)?.id).toBe(u.id);
    const c = goalCost(s);
    s.ore = c / 2;
    expect(reservedOre(s)).toBeCloseTo(c / 2);
    expect(spendableOre(s)).toBe(0);
    expect(canSpend(s, 1)).toBe(false);
    expect(canSpend(s, c / 2, u.id)).toBe(true);
    s.ore = c + 100;
    expect(spendableOre(s)).toBeCloseTo(100);
    expect(goalReady(s)).toBe(true);
  });

  it('Auto-Kauf (Vorarbeiter) bricht das Ziel nicht an', () => {
    const s = rich();
    const vis = UPGRADES.filter(x => isVisible(s, x) && !x.autoOf);
    const u = vis[vis.length - 1];
    s.saveGoals = [u.id];
    s.ore = goalCost(s); // genau der Ziel-Preis: nichts übrig für andere
    const before = { ...s.upgrades };
    const id = buyCheapest(s);
    if (id) expect(id).toBe(u.id); // höchstens das Ziel selbst
    else expect(s.upgrades).toEqual(before);
  });

  it('wird gespeichert und geladen', () => {
    const s = rich(); s.saveGoals = ['more', 'speed'];
    expect(deserialize(serialize(s))!.saveGoals).toEqual(['more', 'speed']);
    const t = newState();
    expect(deserialize(serialize(t))!.saveGoals).toEqual([]);
    // alter Spielstand mit einem einzelnen Ziel (Runde 33)
    const old = JSON.parse(serialize(t)); old.saveGoal = 'more'; delete old.saveGoals;
    expect(deserialize(JSON.stringify(old))!.saveGoals).toEqual(['more']);
  });

  it('unbekanntes Ziel zählt nicht', () => {
    const s = rich(); s.ore = 100; s.saveGoals = ['gibtsnicht'];
    expect(goalDef(s)).toBeNull();
    expect(spendableOre(s)).toBe(100);
  });
});

describe('mehrere Spar-Ziele (Runde 36)', () => {
  it('Ziele bekommen ihr Erz der Reihe nach', () => {
    const s = rich();
    const [a, b] = UPGRADES.filter(x => isVisible(s, x) && !x.autoOf);
    s.saveGoals = [a.id, b.id];
    const ca = nextLevelCost(s, a), cb = nextLevelCost(s, b);
    s.ore = ca + cb / 2;
    expect(goalList(s).map(u => u.id)).toEqual([a.id, b.id]);
    expect(goalBudget(s, a.id)).toBeCloseTo(s.ore); // erstes Ziel darf alles
    expect(goalBudget(s, b.id)).toBeCloseTo(cb / 2); // zweites nur, was nach dem ersten übrig ist
    expect(spendableOre(s)).toBe(0);
    expect(reservedOre(s)).toBeCloseTo(s.ore);
  });
  it('höchstens MAX_GOALS beim Laden', () => {
    const s = rich(); s.saveGoals = ['a', 'b', 'c', 'd', 'e'];
    expect(deserialize(serialize(s))!.saveGoals!.length).toBe(MAX_GOALS);
  });
  it('Material für ein Ziel wird zurückgelegt', () => {
    const s = rich();
    for (const u of UNLOCKS) s.unlocked[u.id] = 1 as never;
    s.xp.lvl = 99; s.run.maxDepth = 500;
    const id = Object.keys(UPGRADE_BY_ID).find(k => (matCost(s, k).stein ?? 0) > 0 && isVisible(s, UPGRADE_BY_ID[k]))!;
    expect(id).toBeTruthy();
    const need = matCost(s, id).stein!;
    s.mats.stein = need + 3;
    expect(freeMat(s, 'stein')).toBe(need + 3);
    s.saveGoals = [id];
    expect(freeMat(s, 'stein')).toBe(3);
    expect(hasMatsFor(s, id)).toBe(true);
    const other = Object.keys(UPGRADE_BY_ID).find(k => k !== id && (matCost(s, k).stein ?? 0) > 3 && isVisible(s, UPGRADE_BY_ID[k]));
    if (other) expect(hasMatsFor(s, other)).toBe(false);
  });
});

describe('wichtige Upgrades', () => {
  it('höchstens TOP_PICKS „lohnt sich“', () => {
    const s = rich(); s.ore = 1e6;
    const m = keyMarks(s);
    expect(m.top.size).toBeLessThanOrEqual(TOP_PICKS);
  });
  it('Spar-Dauer als Text', () => {
    expect(etaText(goalEta(0, 1))).toBe('bereit');
    expect(etaText(goalEta(90, 1))).toBe('~2 min');
    expect(etaText(goalEta(100, 0))).toBe('');
    expect(etaText(5400)).toBe('~1,5 h');
  });
});
