import { describe, expect, it } from 'vitest';
import { BLOCK_KINDS, BLOCK_KIND_IDS, openKinds } from '../src/data/blocks';
import { prizeFor, JACKPOT_KEYS } from '../src/data/plinko';
import { isVisible, UPGRADES } from '../src/data/upgrades';
import { Field, rockWobble, type SpecialChances } from '../src/world/field';
import { newState } from '../src/state';

const chances = (extra: Partial<SpecialChances> = {}): SpecialChances => ({
  gold: 0.01, bomb: 0.01, shard: 0.01, laser: 0.005, coin: 0.01, treasure: 0.004, giga: 0.01,
  veins: 6, oreTiers: 5, zoneShare: 0, blocks: 3, structure: { rock: true, caves: 3, trees: 1 }, ...extra,
});

/** Breitensuche von oben durch alles, was nicht Fels/gesperrt ist. */
function reachable(f: Field): boolean[] {
  const seen = new Array(f.cols * f.rows).fill(false);
  const wall = (i: number) => f.solid[i] || f.kindLocked(i);
  const q: number[] = [];
  for (let x = 0; x < f.cols; x++) if (!wall(x)) { seen[x] = true; q.push(x); }
  for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && !wall(j)) { seen[j] = true; q.push(j); }
  return seen;
}

describe('Block-Arten', () => {
  it('kommen ab ihrer Tiefe vor, zäh = mehr HP, gesperrt = zählt nicht', () => {
    const counts: Record<string, number> = {};
    for (let n = 0; n < 6; n++) {
      const f = new Field(40, 24, 3, 90, chances(), undefined, 24);
      f.setOpenKinds(new Set());
      for (let i = 0; i < f.special.length; i++) {
        const k = f.kindOf(i);
        if (!k) continue;
        counts[k] = (counts[k] || 0) + 1;
        expect(f.rowDepth(f.y(i))).toBeGreaterThanOrEqual(BLOCK_KINDS[k].minDepth);
        if (BLOCK_KINDS[k].need) { expect(f.kindLocked(i)).toBe(true); expect(f.counts(i)).toBe(false); expect(f.damage(i, 1e99)).toBe(false); }
        // Krümel empfinden zähe Blöcke wie normale (sie bleiben dran)
        expect(f.effHp(i)).toBeLessThan(f.maxHp[i] + 1e-9);
      }
    }
    for (const k of BLOCK_KIND_IDS) if (k !== 'tresor') expect(counts[k] || 0).toBeGreaterThan(0);
  });

  it('Werkzeug kaufen öffnet die Blöcke und sie zählen wieder', () => {
    const f = new Field(40, 24, 2, 50, chances(), undefined, 24);
    f.setOpenKinds(new Set());
    const before = f.alive;
    const changed = f.setOpenKinds(openKinds({ tool_eisen: 1, tool_panzer: 1, tool_glut: 1 }, 1, false));
    expect(changed).toBe(true);
    expect(f.alive).toBeGreaterThanOrEqual(before);
    for (let i = 0; i < f.special.length; i++) expect(f.kindLocked(i)).toBe(false);
    expect(openKinds({}, 0, true).size).toBe(BLOCK_KIND_IDS.length); // Werkzeug-Fieber öffnet alles
    expect(openKinds({}, 0, false).has('tresor')).toBe(false);
    expect(openKinds({}, 2, false).has('tresor')).toBe(true);
  });

  it('nichts liegt hinter gesperrten Blöcken eingeschlossen (kein Hardstuck)', () => {
    for (let n = 0; n < 10; n++) {
      const f = new Field(48, 28, 2, 60 + n * 10, chances({ blocks: 6 }), undefined, 24);
      f.setOpenKinds(new Set());
      const seen = reachable(f);
      for (let i = 0; i < seen.length; i++) if (!f.solid[i] && !f.kindLocked(i)) expect(seen[i]).toBe(true);
    }
  });

  it('gesperrte Blöcke liegen nie ganz in Fels (nach dem Werkzeug-Kauf erreichbar)', () => {
    for (let n = 0; n < 30; n++) {
      const f = new Field(48, 28, 2, 40 + n * 5, chances({ blocks: 8 }), undefined, 24);
      f.setOpenKinds(new Set());
      const seen = reachable(f);
      for (let i = 0; i < seen.length; i++) {
        if (f.solid[i] || !f.kindLocked(i) || f.pocketLock[i]) continue;
        expect(f.neighbors(i).some(j => seen[j])).toBe(true);
      }
    }
  });

  it('Sicherheitsnetz: eingeschlossene Blöcke werden zu Fels und halten die Ebene nicht auf', () => {
    const f = new Field(20, 12, 1, 10, chances({ blocks: 0, structure: undefined, giga: 0 }), undefined, 24);
    const c = f.at(10, 8);
    for (const j of f.neighbors(c)) f.solid[j] = true;
    expect(f.sealUnreachable()).toBe(1);
    expect(f.solid[c]).toBe(true);
    expect(f.counts(c) && !f.solid[c]).toBe(false);
  });

  it('Sicherheitsnetz: die letzten Blöcke stürzen ein, dann ist die Ebene geschafft', () => {
    const f = new Field(20, 12, 1, 10, chances({ blocks: 0, structure: undefined, giga: 0 }), undefined, 24);
    expect(f.alive).toBeGreaterThan(0);
    expect(f.collapseRest()).toBeGreaterThan(0);
    expect(f.alive).toBe(0);
  });
});

describe('Natürlicher Zufall', () => {
  it('Sonderblöcke liegen in Nestern, Menge bleibt etwa gleich', () => {
    let coins = 0, withNb = 0, fields = 20;
    const c = chances({ blocks: 0, structure: undefined, coin: 0.02 });
    for (let n = 0; n < fields; n++) {
      const f = new Field(40, 24, 0, 0, c, undefined, 24);
      for (let i = 0; i < f.special.length; i++) if (f.special[i] === 'coin') {
        coins++;
        if (f.neighbors(i).some(j => f.special[j] === 'coin')) withNb++;
      }
    }
    const exp = fields * 40 * 24 * 0.02;
    expect(coins).toBeGreaterThan(exp * 0.6);
    expect(coins).toBeLessThan(exp * 1.3);
    expect(withNb / coins).toBeGreaterThan(0.6); // einzeln gewürfelt wären es nur ~8 %
  });

  it('gleiche Erze liegen beieinander', () => {
    let cells = 0, same = 0;
    for (let n = 0; n < 10; n++) {
      const f = new Field(40, 24, 2, 40, chances({ blocks: 0, structure: undefined, giga: 0 }), undefined, 24);
      for (let i = 0; i < f.vein.length; i++) if (f.vein[i]) {
        cells++;
        if (f.neighbors(i).some(j => f.vein[j] === f.vein[i])) same++;
      }
    }
    expect(cells).toBeGreaterThan(0);
    expect(same / cells).toBeGreaterThan(0.8);
  });

  it('Gesteins-Übergang wackelt nur ein paar Meter', () => {
    for (let x = 0; x < 60; x++) for (let y = 0; y < 30; y++) expect(Math.abs(rockWobble(x, y, 1234))).toBeLessThanOrEqual(4);
    const f = new Field(40, 24, 0, 0, chances({ blocks: 0 }), undefined, 24);
    const g = new Field(f.cols, f.rows, f.layer, f.depth0, undefined, f.toSave());
    for (let i = 0; i < f.vein.length; i += 7) expect(g.ore(i)).toBe(f.ore(i)); // Optik bleibt nach dem Laden gleich
  });
});

describe('Glücksautomat mit Sinn', () => {
  it('7-Paar gibt einen Schlüssel, 777 Jackpot mit Schlüsseln, Klee Werkzeug-Fieber, Erz eine Glücksader', () => {
    expect(prizeFor(['seven', 'seven', 'ore']).prize).toEqual({ kind: 'key', n: 1 });
    expect(prizeFor(['seven', 'seven', 'seven']).prize.kind).toBe('jackpot');
    expect(JACKPOT_KEYS).toBeGreaterThan(0);
    expect(prizeFor(['clover', 'ball', 'clover']).prize.kind).toBe('tools');
    expect(prizeFor(['ore', 'ore', 'ore']).prize.kind).toBe('vein');
  });
  it('Glücksader macht Gestein zu dicker Ader', () => {
    for (let n = 0; n < 60; n++) {
    const f = new Field(20, 12, 0, 0, chances({ blocks: 0, structure: undefined, veins: 0, gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0 }), undefined, 12);
    // eine Zelle aus reinem Gestein nehmen: liegt an (5, 5) zufällig schon Erz, wäre der Vergleich sinnlos (selten rot)
    const start = Array.from({ length: f.cols * f.rows }, (_, i) => i).find(i => f.isAlive(i) && !f.solid[i] && !f.special[i] && !f.vein[i] && f.link[i] < 0)!;
    const v0 = f.value(start);
    expect(f.paintLucky(start, 6, 'gold')).toBeGreaterThan(0);
    expect(f.vein[start]).toBe('gold');
    expect(f.value(start)).toBeGreaterThan(v0 * 5);
    }
  });
  it('Werkzeug-Upgrades erst ab ihrer Tiefe sichtbar', () => {
    const s = newState();
    s.totals.ore = 1e30;
    const u = UPGRADES.find(x => x.id === 'tool_eisen')!;
    s.run.maxDepth = 5;
    expect(isVisible(s, u)).toBe(false);
    s.run.maxDepth = 20;
    expect(isVisible(s, u)).toBe(true);
  });
});

describe('Feld mit Seitenstollen', () => {
  it('wird beim Vergrößern nicht endlos breiter', () => {
    const f = new Field(40, 16, 2, 50, chances({ blocks: 0, wing: 6, wingLoot: 2 }), undefined, 24);
    const cols = f.cols;
    expect(f.wing.wl).toBeGreaterThan(0);
    for (let n = 0; n < 5; n++) f.resize(f.cols + 6, 28, chances({ blocks: 0 }));
    expect(f.cols).toBe(cols);
    expect(f.rows).toBe(28);
  });
});
