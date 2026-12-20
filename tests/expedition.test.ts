import { describe, expect, it } from 'vitest';
import { BRIDGE, Field, type SpecialChances } from '../src/world/field';
import { bridgeCost, cachesFor, EXPEDITION_UPGRADES, expeditionStats, wingCols } from '../src/data/expedition';
import { deserialize, newState, serialize } from '../src/state';
import { computeStats } from '../src/stats';
import { startRun } from '../src/data/progress';

const W = 6;
const chances = (wing = W, caches = 3): SpecialChances => ({
  gold: 0.01, bomb: 0.01, shard: 0.01, laser: 0, coin: 0.01, treasure: 0.01, giga: 0.02, veins: 1.6, oreTiers: 3,
  structure: { rock: true, caves: 4, trees: 2 }, wing, wingLoot: 2.5, caches,
});

/** Zellen des Hauptfeldes, die vom Schacht/oben aus ohne Brücke erreichbar sind (über Nicht-Fels). */
function mainReach(f: Field): Set<number> {
  const seen = new Set<number>(), q: number[] = [];
  for (let x = 0; x < f.cols; x++) if (f.side(x, 0) === 0 && !f.solid[x]) { seen.add(x); q.push(x); }
  for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen.has(j) && !f.solid[j] && f.sideOf(j) === 0) { seen.add(j); q.push(j); }
  return seen;
}

describe('Expedition: Seitenstollen und Schluchten', () => {
  it('Schlucht trennt die Stollen ab, Stollen zählen erst mit Brücke', () => {
    for (let n = 0; n < 20; n++) {
      const f = new Field(40 + 2 * W, 24, 2, 40, chances());
      // Runde 11d: links und rechts verschieden breit, zusammen gleich
      expect(f.wing.wl + f.wing.wr).toBe(2 * W);
      expect(f.mainCols).toBe(40);
      for (let i = 0; i < f.hp.length; i++) {
        if (f.isChasm(i)) { expect(f.solid[i]).toBe(true); expect(f.link[i]).toBe(-1); }
      }
      // Hauptfeld bleibt komplett erreichbar
      const reach = mainReach(f);
      for (let i = 0; i < f.hp.length; i++) if (f.sideOf(i) === 0 && !f.solid[i]) expect(reach.has(i)).toBe(true);
      // gezählt wird nur das Hauptfeld
      const mainAlive = f.hp.filter((h, i) => h > 0 && !f.solid[i] && f.sideOf(i) === 0).length;
      expect(f.alive).toBe(mainAlive);
      // je Seite ein Schatz
      expect(f.special.filter((s, i) => s === 'treasure' && f.sideOf(i) !== 0).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('Brücke öffnet den Stollen und lässt ihn mitzählen', () => {
    const f = new Field(40 + 2 * W, 24, 2, 40, chances());
    const before = f.alive;
    const wingAlive = f.hp.filter((h, i) => h > 0 && !f.solid[i] && f.sideOf(i) === -1).length;
    f.openBridge(0, 3);
    expect(f.wing.open[0]).toBe(true);
    for (const x of [f.chasmX(0, 3), f.chasmX(0, 3) + 1]) {
      const i = f.at(x, 3);
      expect(f.isOpen(i)).toBe(true);
      expect(f.build[i]).toBe(BRIDGE);
    }
    // Runde 41: Teile, die von der Brücke aus nicht erreichbar sind, werden beim Öffnen zu Fels (sealStuck)
    const wingNow = f.hp.filter((h, i) => h > 0 && !f.solid[i] && f.sideOf(i) === -1).length;
    expect(wingNow).toBeLessThanOrEqual(wingAlive);
    expect(wingNow).toBeGreaterThan(0);
    expect(f.alive).toBe(before + wingNow);
  });

  it('Block im verschlossenen Stollen ändert die Ebenen-Zählung nicht', () => {
    const f = new Field(40 + 2 * W, 24, 2, 40, chances(W, 0));
    const before = f.alive;
    const i = f.hp.findIndex((h, j) => h > 0 && !f.solid[j] && f.sideOf(j) === 1 && f.link[j] < 0);
    f.damage(i, Infinity);
    f.kill(i);
    expect(f.alive).toBe(before);
  });

  it('Stollen geben mehr Loot und sind etwas härter', () => {
    const f = new Field(40 + 2 * W, 24, 2, 40, { ...chances(), veins: 0, giga: 0 });
    const y = 1;
    const m = f.at(20, y), w = f.at(1, y);
    if (!f.vein[m] && !f.vein[w]) {
      expect(f.value(w)).toBeCloseTo(f.value(m) * 2.5);
      expect(f.maxHp[w]).toBeGreaterThan(f.maxHp[m]);
    }
  });

  it('Speichern und Laden behält Stollen, Brücken und Fundstellen', () => {
    const f = new Field(40 + 2 * W, 24, 2, 40, chances());
    f.openBridge(1, 4);
    const sv = JSON.parse(JSON.stringify(f.toSave()));
    const g = new Field(sv.cols, sv.rows, sv.layer, sv.depth0, undefined, sv);
    expect(g.wing.wl).toBe(f.wing.wl);
    expect(g.wing.wr).toBe(f.wing.wr);
    expect(g.wing.open).toEqual([false, true]);
    expect(g.wing.caches).toEqual(f.wing.caches);
    expect(g.alive).toBe(f.alive);
    expect(g.isChasm(g.at(g.wing.wl - 1, 0))).toBe(true);
  });

  it('Vergrößern hält die Schlucht an derselben Stelle (mit Stollen wächst nur die Tiefe)', () => {
    const f = new Field(40 + 2 * W, 24, 2, 40, chances());
    const chasmBefore: [number, number][] = [];
    for (let i = 0; i < f.hp.length; i++) if (f.isChasm(i) && f.y(i) === 0) chasmBefore.push([f.x(i), f.y(i)]);
    f.resize(46 + 2 * W, 27, chances());
    expect(f.mainCols).toBe(40);
    const after: number[] = [];
    for (let i = 0; i < f.hp.length; i++) if (f.isChasm(i) && f.y(i) === 0) after.push(f.x(i));
    expect(f.rows).toBe(27);
    expect(after).toEqual(chasmBefore.map(([x]) => x));
    for (let i = 0; i < f.hp.length; i++) if (f.isChasm(i)) expect(f.solid[i]).toBe(true);
  });

  it('Fundstellen liegen im Hauptfeld und in den Stollen', () => {
    const f = new Field(40 + 2 * W, 24, 2, 40, chances(W, 3));
    const sides = f.wing.caches.map(c => f.sideOf(c));
    expect(sides.filter(s => s === 0).length).toBe(3);
    expect(sides.filter(s => s === -1).length).toBe(2);
    expect(sides.filter(s => s === 1).length).toBe(2);
    for (const c of f.wing.caches) { expect(f.solid[c]).toBe(false); expect(f.hp[c]).toBeGreaterThan(0); }
  });
});

describe('Expedition: Zahlen und Spielstand', () => {
  it('Upgrades haben alle eine Höchststufe', () => {
    for (const u of EXPEDITION_UPGRADES) { expect(u.max).toBeGreaterThan(0); expect(u.group).toBe('Expedition'); }
  });
  it('Brücken werden tiefer teurer, ab Ebene 3 mit Zahnrädern', () => {
    expect(bridgeCost(0, 0).zahnrad).toBe(0);
    expect(bridgeCost(3, 0).zahnrad).toBeGreaterThan(0);
    expect(bridgeCost(10, 0).holz).toBeGreaterThan(bridgeCost(1, 0).holz);
    expect(bridgeCost(10, 6).holz).toBeLessThan(bridgeCost(10, 0).holz);
    expect(cachesFor(48, 28)).toBeGreaterThanOrEqual(3);
  });
  it('Stats und Spielstand', () => {
    const s = newState();
    expect(computeStats(s).expedition.wing).toBe(0);
    s.upgrades.seitenstollen = 2;
    s.upgrades.foerderkorb = 1;
    const st = expeditionStats(l => s.upgrades[l] || 0);
    expect(st.wing).toBe(wingCols(2));
    expect(st.lift).toBeGreaterThan(1);
    s.exp.liftBuilt = true; s.mats.zahnrad = 4;
    const t = deserialize(serialize(s))!;
    expect(t.exp.liftBuilt).toBe(true);
    expect(t.mats.zahnrad).toBe(4);
    startRun(t);
    expect(t.exp.liftBuilt).toBe(false);
    expect(t.mats.zahnrad).toBeUndefined();
    // alter Spielstand ohne exp
    const old = JSON.parse(serialize(s)); delete old.exp;
    expect(deserialize(JSON.stringify(old))!.exp.liftBuilt).toBe(false);
  });
});
