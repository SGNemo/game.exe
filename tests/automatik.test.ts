import { describe, expect, it } from 'vitest';
import { newState, serialize, deserialize } from '../src/state';
import { AUTO_UPGRADES, autoDropEvery } from '../src/data/autoshop';
import { UPGRADE_BY_ID, isVisible } from '../src/data/upgrades';
import { autoEvery, autoLevel, automationOn, automationsActive, autoUpCost, AUTOMATIONS } from '../src/data/unlocks';
import { computePlinkoStats } from '../src/data/plinko';
import { SHOP_LEVEL } from '../src/data/shop';

function at(lvl: number) {
  const s = newState();
  s.xp.lvl = lvl;
  s.totals.ore = 1e12;
  s.run.maxDepth = 200; // Runde 43: Schalter brauchen auch Lauf-Tiefe
  for (const id of ['brett', 'packs', 'dorf', 'bauen', 'monster', 'offline', 'feld']) s.unlocked[id] = 1;
  return s;
}

describe('Automatik im Laden (Runde 9)', () => {
  it('Schalter sind 0/1, Ausbau ist gedeckelt, alle haben ein Laden-Level', () => {
    for (const u of AUTO_UPGRADES) {
      expect(u.max).toBeDefined();
      if (u.group === 'Automatik') expect(u.max).toBe(1);
      expect(SHOP_LEVEL[u.id]).toBeGreaterThan(1);
    }
  });
  it('kommen Stück für Stück über das Level', () => {
    const vis = (l: number) => AUTO_UPGRADES.filter(u => u.group === 'Automatik' && isVisible(at(l), u)).length;
    expect(vis(6)).toBe(0);
    expect(vis(7)).toBe(1);
    expect(vis(10)).toBeGreaterThan(vis(7));
    expect(vis(15)).toBe(AUTO_UPGRADES.filter(u => u.group === 'Automatik').length);
  });
  it('Ausbau erst mit Schalter, Schalter verschwindet wenn dauerhaft', () => {
    const s = at(15);
    expect(isVisible(s, UPGRADE_BY_ID.trichter_takt)).toBe(false);
    s.upgrades.trichter = 1;
    expect(isVisible(s, UPGRADE_BY_ID.trichter_takt)).toBe(true);
    expect(isVisible(s, UPGRADE_BY_ID.auto_takt)).toBe(false);
    s.upgrades.au_kruemel = 1;
    expect(isVisible(s, UPGRADE_BY_ID.auto_takt)).toBe(true);
    // Runde 45: Kauf-Schalter nur im ersten Lauf, danach bringt jeder Kernbruch eine Automatik für immer
    expect(isVisible(s, UPGRADE_BY_ID.au_dorf)).toBe(true);
    s.kern.count = 1;
    expect(isVisible(s, UPGRADE_BY_ID.au_dorf)).toBe(false);
    expect(isVisible(s, UPGRADE_BY_ID.au_brett)).toBe(false);
    s.upgrades.trichter = 0;
    expect(isVisible(s, UPGRADE_BY_ID.trichter)).toBe(true);
  });
  it('gekaufte Automatik läuft, ist abschaltbar, hat keine Kern-Stufen', () => {
    const s = at(15);
    expect(automationOn(s, 'a_kruemel')).toBe(false);
    s.upgrades.au_kruemel = 1;
    expect(automationOn(s, 'a_kruemel')).toBe(true);
    expect(autoLevel(s, 'a_kruemel')).toBe(1);
    expect(autoUpCost(s, 'a_kruemel')).toBe(Infinity);
    expect(automationsActive(s).map(a => a.id)).toEqual(['a_kruemel']);
    s.autoOff.a_kruemel = 1;
    expect(automationOn(s, 'a_kruemel')).toBe(false);
    const e0 = autoEvery(s, 'a_kruemel');
    s.upgrades.auto_takt = 4;
    expect(autoEvery(s, 'a_kruemel')).toBeLessThan(e0);
    expect(autoEvery(s, 'a_kruemel')).toBeGreaterThan(0.5);
    // jede Lauf-Automatik außer dem Kern-Gärtner hat einen Schalter
    expect(AUTOMATIONS.filter(a => a.id !== 'a_kern').every(a => AUTO_UPGRADES.some(u => u.autoOf === a.id))).toBe(true);
  });
  it('Runde 43: Kauf-Schalter brauchen Tiefe im aktuellen Lauf', () => {
    const s = at(15);
    s.run.maxDepth = 0;
    expect(isVisible(s, UPGRADE_BY_ID.trichter)).toBe(true);
    expect(isVisible(s, UPGRADE_BY_ID.au_kruemel)).toBe(false);
    s.run.maxDepth = 30;
    expect(isVisible(s, UPGRADE_BY_ID.au_kruemel)).toBe(true);
    expect(isVisible(s, UPGRADE_BY_ID.au_verwalter)).toBe(false);
    s.run.maxDepth = 115;
    expect(isVisible(s, UPGRADE_BY_ID.au_verwalter)).toBe(true);
  });
  it('Trichter: Schalter + Takt, abschaltbar; alte Spielstände werden aufgeteilt', () => {
    const s = at(15);
    s.upgrades.trichter = 1;
    expect(computePlinkoStats(s).autoDrop).toBe(autoDropEvery(1));
    s.upgrades.trichter_takt = 5;
    expect(computePlinkoStats(s).autoDrop).toBe(autoDropEvery(6));
    s.autoOff.trichter = 1;
    expect(computePlinkoStats(s).autoDrop).toBe(0);
    const old = newState();
    old.upgrades.trichter = 4;
    const back = deserialize(serialize(old));
    expect(back?.upgrades.trichter).toBe(1);
    expect(back?.upgrades.trichter_takt).toBe(3);
  });
});
