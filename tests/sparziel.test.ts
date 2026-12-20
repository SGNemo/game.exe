// Runde 33: Spar-Ziel (Erz zurücklegen) und wichtige Upgrades markieren
import { describe, expect, it } from 'vitest';
import { buyCheapest, canSpend, goalCost, goalDef, goalReady, isVisible, reservedOre, spendableOre, UPGRADES } from '../src/data/upgrades';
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
    s.saveGoal = u.id;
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
    s.saveGoal = u.id;
    s.ore = goalCost(s); // genau der Ziel-Preis: nichts übrig für andere
    const before = { ...s.upgrades };
    const id = buyCheapest(s);
    if (id) expect(id).toBe(u.id); // höchstens das Ziel selbst
    else expect(s.upgrades).toEqual(before);
  });

  it('wird gespeichert und geladen', () => {
    const s = rich(); s.saveGoal = 'more';
    expect(deserialize(serialize(s))!.saveGoal).toBe('more');
    const t = newState();
    expect(deserialize(serialize(t))!.saveGoal).toBeUndefined();
  });

  it('unbekanntes Ziel zählt nicht', () => {
    const s = rich(); s.ore = 100; s.saveGoal = 'gibtsnicht';
    expect(goalDef(s)).toBeNull();
    expect(spendableOre(s)).toBe(100);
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
