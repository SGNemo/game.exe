import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, DEEP_KINDS, WORKERS } from '../src/data/cards';
import { SET_OF } from '../src/data/sets';
import { UPGRADES } from '../src/data/upgrades';
import { newState } from '../src/state';
import { computeStats } from '../src/stats';
import { MIRRORABLE } from '../src/data/lifekinds';

const NEW = ['pilz', 'imker', 'spiegel'];

describe('Leben & Glück (Runde 15): Pilz, Imker, Spiegel', () => {
  it('kommen Stück für Stück im Mid/Late: erst Pilz, dann Imker, dann Spiegel', () => {
    expect(DEEP_KINDS.pilz).toBeGreaterThanOrEqual(40);
    expect(DEEP_KINDS.pilz).toBeLessThan(DEEP_KINDS.imker);
    expect(DEEP_KINDS.imker).toBeLessThan(DEEP_KINDS.spiegel);
    expect(DEEP_KINDS.spiegel).toBeGreaterThan(140); // erst nach dem ersten Kernbruch erreichbar
    for (const id of NEW) {
      expect(WORKERS[id].sheet).toBe(`krumel_${id}`);
      expect(CARD_BY_ID[id].minDepth).toBe(DEEP_KINDS[id]);
      expect(SET_OF[id].id).toBe('gluecksbringer');
    }
  });

  it('Upgrades sind gedeckelt und wirken spürbar', () => {
    const s = newState();
    for (const id of NEW) s.cards[id] = 1;
    const a = computeStats(s);
    for (const id of ['sporen', 'bienenstock', 'spiegelglanz']) {
      const u = UPGRADES.find(x => x.id === id)!;
      expect(u.max).toBeGreaterThan(0);
      expect(u.max).toBeLessThanOrEqual(8);
      s.upgrades[id] = u.max!;
    }
    const b = computeStats(s);
    expect(b.pilzEvery).toBeLessThan(a.pilzEvery);
    expect(b.pilzMult).toBeGreaterThan(a.pilzMult);
    expect(b.pilzChain).toBeLessThanOrEqual(0.6);
    expect(b.beeN).toBeGreaterThan(a.beeN);
    expect(b.beeN).toBeLessThanOrEqual(6);
    expect(b.mirrorEvery).toBeLessThan(a.mirrorEvery);
    expect(b.mirrorMult).toBeLessThanOrEqual(1.6);
  });

  it('Spiegel macht keine Spiegel nach (keine Endlos-Kette)', () => {
    const m: readonly string[] = MIRRORABLE;
    expect(m).not.toContain('spiegel');
    expect(m).not.toContain('imker');
  });
});
