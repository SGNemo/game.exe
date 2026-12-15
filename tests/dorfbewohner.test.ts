import { describe, expect, it } from 'vitest';
import { currentWish, persona, villagerLine, villagerName, VILLAGER_NAMES, WISH_BUILDINGS } from '../src/data/villagers';

describe('Dorfbewohner (Runde 12)', () => {
  it('Namen sind fest je Spielstand und ohne Doppelte', () => {
    for (const seed of [0, 1, 12345, 987654321]) {
      const names = VILLAGER_NAMES.map((_, i) => villagerName(seed, i));
      expect(new Set(names).size).toBe(VILLAGER_NAMES.length);
      expect(villagerName(seed, 3)).toBe(villagerName(seed, 3));
    }
    expect(villagerName(1, VILLAGER_NAMES.length)).toMatch(/ 2$/);
  });
  it('Wesen, Freund und Wunsch', () => {
    const p = persona(42, 5);
    expect(p.friend).not.toBe(5);
    expect(p.wishOrder.length).toBe(Object.keys(WISH_BUILDINGS).length);
    const w = currentWish(p, () => false);
    expect(w.id).toBe(p.wishOrder[0]);
    expect(currentWish(p, () => true).id).toBeNull();
    expect(villagerLine(p, 0, 'baecker').length).toBeGreaterThan(3);
  });
  it('Sätze bleiben kurz', () => {
    for (let id = 0; id < 30; id++) for (let k = 0; k < 6; k++) expect(villagerLine(persona(7, id), k, 'holz').length).toBeLessThanOrEqual(40);
  });
});
