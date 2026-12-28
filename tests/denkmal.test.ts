// Runde 14: Denkmäler (Endgame-Ziele nach dem Tiefen Kern).
import { describe, expect, it } from 'vitest';
import { SPAETER } from '../src/data/spaeter';
import { newState, serialize, deserialize } from '../src/state';
import {
  claimMonuments, denkmal, DENKMAL_KERN, glanzFor, GLANZ_STEP, MON_STAGES, MON_TIERS, MONUMENT_BY_ID, MONUMENTS,
  monKernMult, monProgress, nextGoal, rankOfStages, stagesDone, tierFor,
} from '../src/data/denkmal';
import { meister } from '../src/data/endgame';
import { TITLE_BY_ID } from '../src/data/cosmetics';
import { UNLOCK_BY_ID } from '../src/data/unlocks';
import { UNLOCK_TIPS } from '../src/data/tutorial';

describe('Denkmäler', () => {
  it('jedes Denkmal hat 6 Ziele in sinnvoller Reihenfolge', () => {
    for (const m of MONUMENTS) {
      expect(m.goals.length, m.id).toBe(MON_TIERS.length);
      for (let i = 1; i < m.goals.length; i++) {
        if (m.less) expect(m.goals[i], m.id).toBeLessThan(m.goals[i - 1]);
        else expect(m.goals[i], m.id).toBeGreaterThan(m.goals[i - 1]);
      }
    }
    expect(MON_STAGES).toBe(48);
  });
  it('Stufen und Glanz aus Werten', () => {
    const t = MONUMENT_BY_ID.tiefe, b = MONUMENT_BY_ID.blitz;
    expect(tierFor(t, 0)).toBe(0);
    expect(tierFor(t, 300)).toBe(2);
    expect(tierFor(t, 9999)).toBe(6);
    expect(tierFor(b, 0)).toBe(0); // noch kein Lauf gemessen
    expect(tierFor(b, 3000)).toBe(0);
    expect(tierFor(b, 2000)).toBe(2);
    expect(glanzFor(t, 700)).toBe(0);
    expect(glanzFor(t, 700 * GLANZ_STEP)).toBe(1);
    expect(glanzFor(t, 700 * GLANZ_STEP ** 3)).toBe(3);
    expect(glanzFor(b, 1)).toBe(0);
    expect(nextGoal(b, 6, 0)).toBeNull();
    expect(nextGoal(t, 6, 0)?.glanz).toBe(true);
    expect(monProgress(t, 125, 0, 0)).toBeCloseTo(0.5);
  });
  it('gibt vor dem 4. Kernbruch nichts, danach Belohnungen genau einmal', () => {
    const s = newState();
    s.totals.maxDepth = 320;
    expect(claimMonuments(s)).toEqual([]);
    s.kern.count = DENKMAL_KERN;
    expect(claimMonuments(s)).toEqual([]); // Runde 51: erst tief im 5. Lauf
    s.run.maxDepth = SPAETER.denkmal.tief;
    const shards0 = s.kern.shards, gems0 = s.gems;
    const g = claimMonuments(s);
    expect(g.filter(x => x.def.id === 'tiefe').map(x => x.tier)).toEqual([1, 2]);
    expect(s.kern.shards).toBeGreaterThan(shards0);
    expect(s.gems).toBeGreaterThan(gems0);
    expect(claimMonuments(s)).toEqual([]);
    expect(stagesDone(s)).toBe(2);
    expect(monKernMult(s)).toBeCloseTo(1.02);
  });
  it('Glanz-Sterne nach Sternen, Titel über den Rang', () => {
    const s = newState();
    s.kern.count = 60;
    s.totals.maxDepth = 700 * GLANZ_STEP * GLANZ_STEP;
    s.totals.blocks = 1e9; s.packsOpened = 1e6; s.monster.kills = 1e7;
    meister(s).deep.balls = 1e8; meister(s).fastRun = 600;
    s.cardCopies = { a: 1e6 };
    const g = claimMonuments(s);
    expect(stagesDone(s)).toBe(48);
    expect(g.filter(x => x.def.id === 'tiefe' && x.glanz).length).toBe(2);
    expect(denkmal(s).glanz.blitz || 0).toBe(0);
    expect(rankOfStages(48).name).toBe('Sternenmeister');
    for (const id of ['denkmalbauer', 'hueter', 'sternenmeister']) {
      expect(TITLE_BY_ID[id], id).toBeTruthy();
      expect(s.look.owned).toContain('title:' + id);
    }
  });
  it('Freischaltung mit Tipp, Spielstand bleibt erhalten', () => {
    expect(UNLOCK_BY_ID.denkmal).toBeTruthy();
    expect(UNLOCK_TIPS.some(t => t.id === 'denkmal')).toBe(true);
    const s = newState();
    s.kern.count = 5; s.totals.maxDepth = 260;
    claimMonuments(s);
    const back = deserialize(serialize(s));
    expect(back?.meister?.mon?.tier.tiefe).toBe(1);
  });
});
