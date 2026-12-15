import { describe, expect, it } from 'vitest';
import { BUILD_MATS, hasMats, matCost, payMats } from '../src/data/buildmats';
import { BUILDINGS } from '../src/data/village';
import { newState } from '../src/state';

describe('Baumaterial für Gebäude (Runde 12b)', () => {
  it('jedes Gebäude mit Bauplatz braucht Stein', () => {
    for (const b of BUILDINGS) if (b !== 'lanterns') expect(BUILD_MATS[b]?.stein, b).toBeGreaterThan(0);
  });
  it('Material ohne freigeschaltete Quelle entfällt (nie festhängen)', () => {
    const s = newState();
    s.unlocked = { dorf: 1 };
    expect(matCost(s, 'tavern')).toEqual({ stein: 40 });
    s.mats.stein = 40;
    expect(hasMats(s, 'tavern')).toBe(true);
    payMats(s, 'tavern');
    expect(s.mats.stein).toBe(0);
  });
  it('nur das Bauen kostet Material, Ausbauen nicht', () => {
    const s = newState();
    s.upgrades.campfire = 1;
    expect(matCost(s, 'campfire')).toEqual({});
  });
});
