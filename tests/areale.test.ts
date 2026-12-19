import { describe, expect, it } from 'vitest';
import { AREALE, AREAL_BY_ID, pickAreale } from '../src/data/areale';
import { Field, type SpecialChances } from '../src/world/field';
import { reachOk } from '../src/world/expgen';
import { SIDE_CAVES } from '../src/world/scenery';
import { GOAL_BY_ID } from '../src/data/expedition';

// Runde 17 (Wunsch der Person): eigene Areale hinter den Schluchten, je Lauf neu, nur über die Mitte betretbar.
const chances = (areas: [string, string], goal?: string): SpecialChances => ({
  gold: 0.01, bomb: 0.01, shard: 0.01, laser: 0, coin: 0.01, treasure: 0.01, giga: 0.02, veins: 1.6, oreTiers: 3,
  structure: { rock: true, caves: 4, trees: 2 }, wing: 8, wingLoot: 2.5, caches: 3, areas, goal, blocks: 1,
});

/** von oben erreichbar, ohne über die Schlucht zu gehen */
function fromTop(f: Field): Uint8Array {
  const seen = new Uint8Array(f.hp.length), q: number[] = [];
  for (let x = 0; x < f.cols; x++) if (!f.solid[x]) { seen[x] = 1; q.push(x); }
  for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && !f.solid[j]) { seen[j] = 1; q.push(j); }
  return seen;
}

describe('Areale hinter den Schluchten', () => {
  it('Daten: Höhlen-Art und Ziel gibt es, Wahl ist verschieden und wechselt je Lauf', () => {
    for (const a of AREALE) {
      expect(SIDE_CAVES.some(c => c.id === a.cave)).toBe(true);
      if (a.goal) expect(GOAL_BY_ID[a.goal]).toBeTruthy();
    }
    for (let n = 0; n < 200; n++) {
      const last = pickAreale(Math.random);
      expect(last[0]).not.toBe(last[1]);
      const next = pickAreale(Math.random, last);
      expect(next.some(id => !last.includes(id))).toBe(true);
    }
  });

  it('abgeschlossen: Felslinie oben/unten, Außenwand, nur über die Schlucht erreichbar, kein Hardstuck', () => {
    for (let n = 0; n < 40; n++) {
      const ids = AREALE.map(a => a.id);
      const ar: [string, string] = [ids[n % ids.length], ids[(n + 3) % ids.length]];
      const f = new Field(48 + 16, 20 + (n % 3) * 4, 2, 40, chances(ar, n % 2 ? 'ruine' : undefined));
      expect(f.wing.ar).toEqual(ar);
      const top = fromTop(f);
      for (let i = 0; i < f.hp.length; i++) {
        const sd = f.sideOf(i), x = f.x(i), y = f.y(i);
        if (Math.abs(sd) !== 1) continue;
        if (y === 0 || y === f.rows - 1) expect(f.solid[i]).toBe(true);
        if (x === 0 || x === f.cols - 1) expect(f.solid[i]).toBe(true);
        // von oben kommt man nie ins Areal
        expect(top[i]).toBe(0);
      }
      // Hauptfeld von oben ganz erreichbar, Areale über die Brücke
      for (let i = 0; i < f.hp.length; i++) if (f.sideOf(i) === 0 && !f.solid[i] && !f.isLocked(i)) expect(top[i]).toBe(1);
      expect(reachOk(f, new Set())).toBe(true);
      expect(f.arealCave(1, 5)).toBe(AREAL_BY_ID[ar[0]].cave);
      expect(f.arealCave(f.cols - 2, 5)).toBe(AREAL_BY_ID[ar[1]].cave);
      expect(f.arealCave(Math.floor(f.cols / 2), 5)).toBe('');
    }
  });

  it('wächst das Feld nach unten, wandert die Felslinie mit', () => {
    const f = new Field(48 + 16, 20, 2, 40, chances(['schatz', 'uhr']));
    f.resize(f.cols, 26, chances(['schatz', 'uhr']));
    for (let x = 0; x < f.cols; x++) {
      // Seite in der untersten Reihe prüfen: die Schlucht ist je Reihe versetzt, Reihe 19 kann dort schon Hauptfeld sein
      // (sonst fiel der Test in ~5 % der Läufe zufällig durch)
      const sd = f.side(x, 25);
      if (Math.abs(sd) !== 1 || x === 0 || x === f.cols - 1) continue;
      const i = f.at(x, 25);
      expect(f.solid[i]).toBe(true);
    }
    expect(reachOk(f, new Set())).toBe(true);
  });

  it('alte Spielstände ohne Areale bleiben wie sie sind', () => {
    const f = new Field(48 + 16, 20, 2, 40, chances(['moos', 'jade']));
    const save = f.toSave();
    const g = new Field(f.cols, f.rows, 2, 40, undefined, { ...save, exp: { ...save.exp!, ar: undefined } });
    expect(g.wing.ar).toBeUndefined();
    expect(g.arealCave(1, 5)).toBe('');
    const h = new Field(f.cols, f.rows, 2, 40, undefined, save);
    expect(h.wing.ar).toEqual(['moos', 'jade']);
  });
});
