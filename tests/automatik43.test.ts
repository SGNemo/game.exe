import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { AUTO_NEED, autoBuyIn, autoMayBuy } from '../src/data/autobuy';
import { UPGRADE_BY_ID } from '../src/data/upgrades';
import { MEISTER_UPGRADES } from '../src/data/meister';

describe('Runde 43: Automatik kauft nur Kleinkram', () => {
  it('nie Gebäude bauen, Schmiede, Meister, Schalter oder ★', () => {
    const s = newState();
    expect(autoMayBuy(s, UPGRADE_BY_ID.smithy)).toBe(false);
    expect(autoMayBuy(s, UPGRADE_BY_ID.tavern)).toBe(false);
    s.upgrades.tavern = 1;
    expect(autoMayBuy(s, UPGRADE_BY_ID.tavern)).toBe(true);
    for (const u of MEISTER_UPGRADES) expect(autoMayBuy(s, u)).toBe(false);
    expect(autoMayBuy(s, UPGRADE_BY_ID.au_kruemel)).toBe(false);
    expect(autoMayBuy(s, UPGRADE_BY_ID.teeth)).toBe(true);
    expect(autoMayBuy(s, UPGRADE_BY_ID.teeth, new Set(['teeth']))).toBe(false);
  });
  it('kauft erst mit dem Dreifachen des Preises', () => {
    const s = newState();
    const before = { ...s.upgrades };
    s.ore = 0; s.totals.ore = 1e6;
    expect(autoBuyIn(s, undefined, 1)).toBeNull();
    s.ore = 1e6;
    const id = autoBuyIn(s, undefined, 1)!;
    expect(id).toBeTruthy();
    expect(s.upgrades[id]).toBe((before[id] || 0) + 1);
    expect(AUTO_NEED).toBe(3);
  });
});
