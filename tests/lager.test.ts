import { describe, expect, it } from 'vitest';
import { CAMP_MATS, CAMP_MAX, CAMP_STATIONS, CAMP_UP, CAMP_UPGRADES, campBedRest, campBedShare, campBench, campFood, campWarm } from '../src/data/camp';
import { hasMats, matCost, payMats } from '../src/data/buildmats';
import { isVisible, UPGRADE_BY_ID } from '../src/data/upgrades';
import { computeStats } from '../src/stats';
import { tabForProp, placeOf } from '../src/data/places';
import { newState } from '../src/state';

const ready = () => {
  const s = newState();
  s.unlocked = { dorf: 1, bauen: 1, monster: 1, expedition: 1 };
  s.totals.ore = 1e9; s.totals.maxDepth = 60; s.run.maxDepth = 60;
  s.xp = { ...(s.xp || {}), lvl: 99 } as typeof s.xp;
  s.upgrades.basislager = 1;
  return s;
};

describe('Basislager-Ausbau (Runde 13)', () => {
  it('vier Stationen, je drei Stufen, alle mit Höchststufe', () => {
    expect(CAMP_UPGRADES.length).toBe(4);
    for (const st of CAMP_STATIONS) {
      const u = UPGRADE_BY_ID[CAMP_UP[st]];
      expect(u, st).toBeTruthy();
      expect(u.max).toBe(CAMP_MAX);
      expect(CAMP_MATS[u.id].length).toBe(CAMP_MAX);
    }
  });
  it('erst sichtbar, wenn das Basislager steht', () => {
    const s = ready();
    const u = UPGRADE_BY_ID.lager_feuer;
    expect(isVisible(s, u)).toBe(false);
    s.exp.campBuilt = true;
    expect(isVisible(s, u)).toBe(true);
  });
  it('jede Stufe kostet Material, vor allem Stein; Quelle gesperrt = entfällt', () => {
    const s = ready();
    for (const id of Object.values(CAMP_UP)) for (let l = 0; l < CAMP_MAX; l++) {
      expect(CAMP_MATS[id][l].stein, id + l).toBeGreaterThan(0);
      s.upgrades[id] = l;
      expect(Object.keys(matCost(s, id)).length).toBeGreaterThan(0);
    }
    s.upgrades.lager_feuer = 1;
    s.unlocked.monster = 0;
    expect(matCost(s, 'lager_feuer')).toEqual({ stein: 45 }); // kein Glibber ohne Monster
    s.mats.stein = 45;
    expect(hasMats(s, 'lager_feuer')).toBe(true);
    payMats(s, 'lager_feuer');
    expect(s.mats.stein).toBe(0);
    s.upgrades.lager_feuer = CAMP_MAX;
    expect(matCost(s, 'lager_feuer')).toEqual({});
  });
  it('Boni sind klein und gedeckelt', () => {
    expect(campWarm(CAMP_MAX)).toBeLessThanOrEqual(45);
    expect(campFood(CAMP_MAX)).toBeLessThanOrEqual(1.25);
    expect(campBedShare(CAMP_MAX)).toBeLessThanOrEqual(0.31);
    expect(campBedRest(CAMP_MAX)).toBeGreaterThanOrEqual(0.85);
    expect(campBench(CAMP_MAX)).toBeGreaterThanOrEqual(0.8);
  });
  it('Werte landen in den Expeditions-Werten', () => {
    const s = ready();
    s.upgrades.lager_koch = 2; s.upgrades.lager_werkbank = 3;
    const ex = computeStats(s).expedition;
    expect(ex.campLvCook).toBe(2);
    expect(ex.campLvBench).toBe(3);
    expect(ex.campLvFire).toBe(0);
  });
  it('Klick aufs Lager öffnet Bauen → Basislager', () => {
    expect(tabForProp('camp')).toEqual({ tab: 'welt', cat: 'Basislager' });
    expect(placeOf(UPGRADE_BY_ID.lager_feuer, () => false)).toEqual({ tab: 'welt', cat: 'Basislager' });
  });
});
