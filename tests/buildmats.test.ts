import { describe, expect, it } from 'vitest';
import { BUILD_MATS, hasMats, matCost, matsFrac, missingMatsText, payMats } from '../src/data/buildmats';
import { GOALS } from '../src/data/progress';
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

describe('Schmiede-Ziel zeigt fehlendes Material (Runde 26)', () => {
  it('sagt, was fehlt und woher es kommt, und füllt den Balken mit dem Material', () => {
    const s = newState();
    s.unlocked = { dorf: 1, bauen: 1, monster: 1 };
    s.mats.stein = 30; s.mats.holz = 20;
    expect(missingMatsText(s, 'smithy')).toBe('50 Stein (Abbau) · 5 Glibber (Monster)');
    expect(matsFrac(s, 'smithy')).toBeCloseTo(50 / 105);
    const g = GOALS.find(x => x.text === 'Baue die Schmiede')!;
    expect(g.need?.(s)).toBe('Fehlt: 50 Stein (Abbau) · 5 Glibber (Monster)');
    s.mats.stein = 80; s.mats.glibber = 5;
    expect(g.need?.(s)).toBeNull();
    s.upgrades.smithy = 1;
    expect(g.prog(s)).toBe(1);
  });
});
