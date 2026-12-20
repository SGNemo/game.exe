// Runde 34: Doppelte verschmelzen beim Öffnen von selbst (kein Klick-Mergen mehr).
import { describe, expect, it } from 'vitest';
import { newState } from '../src/state';
import { openPack } from '../src/ui/packs';
import { FUSE_COST, fusedOf, spareCopies } from '../src/data/fusion';
import type { Game } from '../src/world/game';

function fakeGame(unlocked: boolean) {
  const s = newState();
  s.packs = 200;
  if (unlocked) s.unlocked.fusion = 1;
  return { s, st: { luck: 0, cardsPerPack: 5 }, refreshStats() {} } as unknown as Game;
}

describe('Glanz: Doppelte verschmelzen von selbst', () => {
  it('nach der Freischaltung bleiben nie 3 freie Kopien liegen', () => {
    const g = fakeGame(true);
    let fusions = 0;
    for (let i = 0; i < 150; i++) {
      const r = openPack(g);
      for (const p of r.pulls) {
        if (p.fuse) {
          fusions += p.fuse.n;
          expect(p.fuse.spare).toBe(spareCopies(g.s, p.def.id));
          expect(p.fuse.starsAfter).toBeGreaterThanOrEqual(p.fuse.starsBefore);
        }
        expect(spareCopies(g.s, p.def.id)).toBeLessThan(FUSE_COST);
      }
    }
    expect(fusions).toBeGreaterThan(0);
    expect(Object.values(g.s.fused).reduce((a, b) => a + b, 0)).toBe(fusions);
  });
  it('vor der Freischaltung wird nichts verschmolzen', () => {
    const g = fakeGame(false);
    for (let i = 0; i < 60; i++) for (const p of openPack(g).pulls) { expect(p.fuse).toBeUndefined(); expect(fusedOf(g.s, p.def.id)).toBe(0); }
  });
});
