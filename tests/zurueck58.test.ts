// Aus dem großen Spiel zurück ins Hauptspiel: Kuriositäten, Helden, Sternenhimmel, Grabwurm (alles nach dem 1. Kernbruch).
import { beforeAll, describe, expect, it } from 'vitest';
(globalThis as Record<string, unknown>).SIM_SCHLANK = 1;
type M<T extends string> = T extends string ? any : never;
let S: M<'s'>, C: M<'c'>, H: M<'h'>, W: M<'w'>, K: M<'k'>, U: M<'u'>, St: M<'st'>, P: M<'p'>;
beforeAll(async () => {
  St = await import('../src/state'); S = await import('../src/data/schlank'); C = await import('../src/data/curios'); H = await import('../src/data/helden');
  W = await import('../src/data/wurm'); K = await import('../src/data/cosmos'); U = await import('../src/data/unlocks'); P = await import('../src/data/progress');
});
const stand = (kern: number, tief: number) => { const s = St.newState(); s.kern.count = kern; s.run.maxDepth = tief; s.totals.maxDepth = Math.max(tief, kern ? 140 : 0); return s; };

describe('Zurück ins Hauptspiel', () => {
  it('im ersten Lauf wirkt nichts davon, auch ganz unten nicht', () => {
    const s = stand(0, 145);
    U.checkUnlocks(s);
    expect(s.unlocked.sterne || s.unlocked.grabwurm).toBeFalsy();
    expect(K.earnStars(s)).toEqual([]);
    expect(W.wurmOpen(s)).toBe(false);
    expect(H.heldDue([], 145, 0)).toBeNull();
    expect(C.curiosDa(s)).toBe(false);
    s.xp.lvl = 40;
    expect(C.dueMilestone(s)).toBeNull();
  });
  it('kommt nacheinander: Sterne in Lauf 2, Grabwurm in Lauf 3', () => {
    const a = stand(1, 10); U.checkUnlocks(a);
    expect(a.unlocked.sterne).toBeFalsy();
    a.run.maxDepth = 30; U.checkUnlocks(a);
    expect(a.unlocked.sterne).toBeTruthy(); expect(a.unlocked.grabwurm).toBeFalsy();
    const b = stand(2, 30); U.checkUnlocks(b);
    expect(b.unlocked.grabwurm).toBeTruthy(); expect(W.wurmOpen(b)).toBe(true);
  });
  it('alle Helden und Kuriositäten sind über dem Kern ihres Laufs erreichbar', () => {
    for (const h of H.HELDEN) expect(h.depth).toBeLessThan(P.kernDepth(stand(h.kern, 0)));
    for (const h of H.HELDEN) expect(h.kern).toBeGreaterThan(0);
    for (const c of C.CURIOS) {
      expect(c.minDepth ?? c.at ?? 0).toBeLessThan(155);
      expect(['portal', 'camp']).not.toContain(c.where);
      if (c.after) expect(C.CURIO_BY_ID[c.after], c.id).toBeTruthy();
    }
    expect(S.neuInLauf(stand(1, 0), 2).length).toBe(3);
    expect(S.neuInLauf(stand(4, 0), 5)).toEqual([]);
  });
  it('der Wurm frisst Happen statt Material, und nie mehr als er mag', () => {
    const w = W.newWurm(), mats = {};
    expect(W.canFeed(w, mats, 'stein')).toBe(false);
    w.happen = 2;
    expect(W.feed(w, mats, 'glibber')).toBe(true);
    expect([W.meals(w), w.happen, W.wurmArt(w)]).toEqual([1, 1, 'glibber']);
    expect(W.fixWurm(JSON.parse(JSON.stringify(w))).happen).toBe(1);
    w.happen = 9;
    for (let n = 0; n < 9; n++) W.feed(w, mats, 'stein');
    expect(W.meals(w)).toBe(W.WURM_MEALS);
    const v = W.newWurm(); v.happen = 1;
    expect(W.stepSelfFeed(v, mats, W.WURM_SELF_SEC + 1)).toBeTruthy();
  });
});
