import { describe, expect, it } from 'vitest';
import { bigField, plannedCells, PORTAL_MIN_CELLS, PORTAL_UPGRADES, portalCount, portalTime } from '../src/data/portals';
import { UNLOCK_BY_ID } from '../src/data/unlocks';
import { UNLOCK_TIPS } from '../src/data/tutorial';
import { UPGRADE_BY_ID } from '../src/data/upgrades';
import type { GameState } from '../src/state';

const st = (layers: number, field = 0, portal = 0, kern = 1) => ({ run: { layers, maxDepth: 90 }, kern: { count: kern }, upgrades: { field, portal } }) as unknown as GameState;

describe('Krümel-Portale', () => {
  it('kommen erst bei großem Feld', () => {
    const u = UNLOCK_BY_ID.portal;
    expect(u).toBeTruthy();
    expect(u.when(st(0))).toBe(false);
    expect(u.when(st(5))).toBe(false);   // 25 × 16 Zellen: noch klein
    expect(u.when(st(13))).toBe(true);   // volle Größe 48 × 28
    expect(u.when(st(13, 0, 0, 0))).toBe(false); // Runde 51: noch nicht im ersten Lauf
    expect(u.when(st(0, 0, 1))).toBe(true); // schon gekauft = bleibt frei
    expect(plannedCells(st(13))).toBeGreaterThanOrEqual(PORTAL_MIN_CELLS);
    expect(bigField(10, 6)).toBe(false);
    expect(bigField(48, 28)).toBe(true);
  });
  it('Upgrade hängt an der Freischaltung, hat eine Höchststufe und einen Tipp', () => {
    const def = UPGRADE_BY_ID.portal;
    expect(def).toBe(PORTAL_UPGRADES[0]);
    expect(def.needUnlock).toBe('portal');
    expect(def.max).toBeGreaterThan(0);
    expect(UNLOCK_TIPS.some(t => t.id === 'portal')).toBe(true);
  });
  it('mehr Stufen = mehr Ringe, schnellere Sprünge', () => {
    expect(portalCount(0)).toBe(0);
    for (let l = 1; l < 5; l++) {
      expect(portalCount(l + 1)).toBeGreaterThan(portalCount(l));
      expect(portalTime(l + 1)).toBeLessThan(portalTime(l));
      expect(portalTime(l)).toBeGreaterThan(0.3);
    }
  });
});
