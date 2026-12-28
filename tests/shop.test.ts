import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { hardMax, isVisible, UPGRADE_BY_ID, UPGRADES } from '../src/data/upgrades';
import { newAtLevel, SHOP_LEVEL, SHOP_TIERS, tierCap } from '../src/data/shop';
import { shopNews } from '../src/data/shopnews';

describe('Laden Stück für Stück (Runde 6)', () => {
  it('kennt nur echte Upgrades und sinnvolle Ausbau-Stufen', () => {
    for (const id of Object.keys(SHOP_LEVEL)) expect(UPGRADE_BY_ID[id], id).toBeTruthy();
    for (const [id, t] of Object.entries(SHOP_TIERS)) {
      const u = UPGRADE_BY_ID[id];
      expect(u, id).toBeTruthy();
      for (let i = 1; i < t.length; i++) {
        expect(t[i][0], id).toBeGreaterThan(t[i - 1][0]);
        expect(t[i][1], id).toBeGreaterThan(t[i - 1][1]);
      }
      expect(t[t.length - 1][0], id).toBe(u.max);
      expect(t[0][1], id).toBeGreaterThanOrEqual(SHOP_LEVEL[id] ?? 1);
    }
  });
  it('zeigt am Anfang nur wenige Upgrades, mit dem Level mehr', () => {
    const s = newState();
    s.totals.ore = 1e9;
    for (const k of ['brett', 'feld', 'dorf', 'bauen', 'packs', 'monster', 'powerups']) s.unlocked[k] = 1;
    const count = () => UPGRADES.filter(u => isVisible(s, u)).length;
    const lv1 = count();
    s.xp.lvl = 10;
    const lv10 = count();
    s.xp.lvl = 30;
    const lv30 = count();
    expect(lv1).toBeLessThan(25);
    expect(lv10).toBeGreaterThan(lv1);
    expect(lv30).toBeGreaterThan(lv10);
  });
  it('gekaufte Upgrades bleiben sichtbar (alte Spielstände)', () => {
    const s = newState();
    s.totals.ore = 1e9;
    s.upgrades.pick = 2;
    expect(isVisible(s, UPGRADE_BY_ID.pick)).toBe(true);
  });
  it('Ausbau-Stufen heben die Höchststufe mit dem Level', () => {
    const s = newState();
    expect(tierCap(s, 'bite')).toBe(3);
    expect(hardMax(s, UPGRADE_BY_ID.bite)).toBe(3);
    s.xp.lvl = 5;
    expect(hardMax(s, UPGRADE_BY_ID.bite)).toBe(6);
    s.xp.lvl = 99;
    expect(hardMax(s, UPGRADE_BY_ID.bite)).toBe(20);
    // Runde 16: „Mehr Krümel“ hat keine Ausbau-Stufe, aber Krümel brauchen Betten
    expect(hardMax(s, UPGRADE_BY_ID.more)).toBe(8);
    s.upgrades.house = 3;
    expect(hardMax(s, UPGRADE_BY_ID.more)).toBe(14);
    s.totals.maxDepth = 20; // Runde 47: zwei Schlafmatten (14 und 20 m)
    expect(hardMax(s, UPGRADE_BY_ID.more)).toBe(16);
  });
  it('meldet beim Level-Up, was neu im Laden ist', () => {
    const n = newAtLevel(5);
    expect(n.tiers.some(t => t.id === 'bite' && t.tier === 2)).toBe(true);
    const s = newState();
    s.totals.ore = 1e9; s.xp.lvl = 5;
    expect(shopNews(s, 5)).toContain('Schnelle Bisse II');
  });
});
