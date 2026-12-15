// Expedition 2 (Runde 6): Basislager, Seilbahn, Ziele im Seitenstollen, Tiefen-Scanner, Wasser-/Gastaschen
import { describe, expect, it } from 'vitest';
import { Field, type SpecialChances } from '../src/world/field';
import { reachOk } from '../src/world/expgen';
import { EXPEDITION_UPGRADES, GOALS, goalReward, pickGoal, pocketCost, pocketsFor, ultraExtra } from '../src/data/expedition';

const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { newState, serialize, deserialize } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { CAMP_HOUSE } = await import('../src/world/expedition2');

const W = 8;
const chances = (extra: Partial<SpecialChances> = {}): SpecialChances => ({
  gold: 0.01, bomb: 0.01, shard: 0.01, laser: 0, coin: 0.01, treasure: 0.01, giga: 0.03, veins: 1.6, oreTiers: 3,
  structure: { rock: true, caves: 4, trees: 2 }, wing: W, wingLoot: 2.5, caches: 2, blocks: 1, ...extra,
});

describe('Expedition 2: Feld', () => {
  it('Ziel liegt im Seitenstollen, nie in der Schlucht', () => {
    for (let n = 0; n < 30; n++) {
      const f = new Field(16 + 2 * W, n % 2 ? 8 : 24, 3, 60, chances({ goal: 'kristall' }));
      const g = f.wing.goal!;
      expect(g).toBeTruthy();
      expect(g.cells.length).toBe(g.total);
      for (const c of g.cells) {
        expect(Math.abs(f.side(f.x(c)))).toBe(1);
        expect(f.solid[c]).toBe(false);
        expect(f.link[c]).toBe(-1);
        expect(f.isAlive(c)).toBe(true);
        expect(f.vein[c]).toBe('crystal');
      }
    }
  });

  it('Taschen sind gesperrt, zählen nicht und schneiden nichts ab; gesichert zählen sie mit', () => {
    let seen = 0;
    for (let n = 0; n < 30; n++) {
      const f = new Field(40 + 2 * W, 24, 3, 60, chances({ pockets: { wasser: 2, gas: 1 } }));
      const ps = f.wing.pockets || [];
      seen += ps.length;
      const lock = new Set(ps.flatMap(p => p.cells));
      expect(reachOk(f, lock)).toBe(true);
      for (const p of ps) for (const c of p.cells) {
        expect(f.isLocked(c)).toBe(true);
        expect(f.side(f.x(c))).toBe(0);
        expect(f.damage(c, Infinity)).toBe(false);
      }
      if (ps.length) {
        const before = f.alive;
        f.securePocket(ps[0]);
        expect(f.alive).toBe(before + ps[0].cells.filter(c => f.isAlive(c)).length);
        expect(f.isLocked(ps[0].cells[0])).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(30);
  });

  it('Speichern und Laden behält Ziel und Taschen', () => {
    const f = new Field(40 + 2 * W, 24, 3, 60, chances({ goal: 'ruine', pockets: { wasser: 1, gas: 1 } }));
    const sv = JSON.parse(JSON.stringify(f.toSave()));
    const g = new Field(sv.cols, sv.rows, sv.layer, sv.depth0, undefined, sv);
    expect(g.wing.goal).toEqual(f.wing.goal);
    expect(g.wing.pockets).toEqual(f.wing.pockets);
    for (const p of g.wing.pockets || []) expect(g.isLocked(p.cells[0])).toBe(true);
    expect(g.alive).toBe(f.alive);
  });

  it('Extra-Ultra-Punkte kommen dazu', () => {
    const count = (extra: number) => { let n = 0; for (let k = 0; k < 20; k++) n += new Field(30, 20, 3, 60, { ...chances({ wing: 0 }), ultraExtra: extra }).special.filter(s => s === 'ultra').length; return n; };
    expect(count(2)).toBeGreaterThan(count(0));
    expect(ultraExtra(1)).toBe(0);
    expect(ultraExtra(4)).toBe(2);
  });
});

describe('Expedition 2: Zahlen', () => {
  it('neue Upgrades haben alle eine Höchststufe', () => {
    for (const id of ['sicherung', 'kartograf', 'basislager', 'seilbahn', 'tiefenscanner']) {
      const u = EXPEDITION_UPGRADES.find(x => x.id === id)!;
      expect(u.max).toBeGreaterThan(0);
      for (let l = 0; l <= u.max!; l++) expect(u.effect(l).length).toBeGreaterThan(5);
    }
  });
  it('Ziele: Lager erst tief, Kristallhöhle häufiger ohne Kristalle', () => {
    for (let i = 0; i < 200; i++) expect(pickGoal(40, 0)).not.toBe('lager');
    let a = 0, b = 0;
    for (let i = 0; i < 2000; i++) { if (pickGoal(90, 0) === 'kristall') a++; if (pickGoal(90, 99) === 'kristall') b++; }
    expect(a).toBeGreaterThan(b);
    for (const g of GOALS) expect(Object.keys(goalReward(g.id, 5)).length).toBeGreaterThan(0);
  });
  it('Taschen erst ab ihrer Tiefe, Sichern wird billiger', () => {
    expect(pocketsFor(10, 500)).toEqual({ wasser: 0, gas: 0 });
    expect(pocketsFor(30, 500, () => 0).gas).toBe(0);
    expect(pocketsFor(60, 500, () => 0).gas).toBe(1);
    expect(pocketCost('wasser', 6, 3).holz).toBeLessThan(pocketCost('wasser', 6, 0).holz);
    expect(pocketCost('gas', 6, 0).zahnrad).toBeGreaterThan(0);
  });
});

describe('Expedition 2: im Spiel', () => {
  function game(ups: Record<string, number>, mats: Record<string, number>) {
    const s = newState();
    s.unlocked.expedition = 1;
    s.unlocked.ultra = 1;
    s.upgrades = { ...s.upgrades, more: 10, house: 2, ...ups };
    s.mats = { ...mats };
    const g = new Game(s);
    g.viewW = 1280; g.viewH = 720;
    g.refreshStats();
    g.field.appear = 1;
    return g;
  }

  it('Basislager, Seilbahn und Tiefen-Scanner bauen sich mit genug Material', () => {
    const g = game({ basislager: 1, tiefenscanner: 1 }, { holz: 30, zahnrad: 10, kristall: 5 });
    g.expedition.update(0.1);
    expect(g.s.exp.campBuilt).toBe(true);
    expect(g.s.exp.deepBuilt).toBe(true);
    expect(g.s.mats.holz).toBe(10);
    expect(g.s.mats.kristall).toBe(2);
  });

  it('ohne Material wird nichts gebaut', () => {
    const g = game({ basislager: 2 }, { holz: 5 });
    g.expedition.update(0.1);
    expect(g.s.exp.campBuilt).toBe(false);
    expect(g.s.mats.holz).toBe(5);
  });

  it('müde Krümel im Feld gehen ins Basislager und wachen unten auf', () => {
    const g = game({ basislager: 4 }, { holz: 30, zahnrad: 10 });
    g.expedition.update(0.1);
    const f = g.field;
    // offenen Weg durch den Schacht nach unten graben
    const cx = Math.floor(f.cols / 2);
    for (let y = 0; y < 3; y++) { const i = f.at(cx, y); if (f.isAlive(i)) { f.damage(i, Infinity); f.kill(i); } }
    const k = g.krumel[0];
    k.x = f.left + cx * 16 + 8; k.y = 2 * 16 + 8;
    expect(g.expedition.plus.toCamp(k)).toBe(true);
    expect(k.mode).toBe('tobed');
    expect(k.house).toBe(CAMP_HOUSE);
    const last = k.path[k.path.length - 1];
    expect(last).toBeLessThan(0); // endet oben im Schacht, nicht im Dorf
    expect(last).toBeGreaterThan(-20);
    g.expedition.plus.wakeCamp(k);
    expect(k.y).toBeLessThan(0);
    expect(k.y).toBeGreaterThan(-20);
  });

  it('ganzes Ziel abgebaut gibt Belohnung und zählt für immer', () => {
    const g = game({}, {});
    const f = g.field;
    const cells = [f.at(1, 5), f.at(2, 5)];
    f.wing.goal = { kind: 'kristall', side: -1, cells: [...cells], total: 2, done: false };
    for (const c of cells) g.expedition.plus.onBreak(c, 0, 0);
    expect(f.wing.goal.done).toBe(true);
    expect(g.s.expLog.kristall).toBe(1);
    expect(g.s.mats.kristall).toBeGreaterThan(0);
    const back = deserialize(serialize(g.s));
    expect(back!.expLog.kristall).toBe(1);
  });
});
