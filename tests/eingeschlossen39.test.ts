import { describe, it, expect } from 'vitest';
import { Field } from '../src/world/field';

/** Runde 39b (Wand bei 56 m): nach dem Erzeugen liegt kein Block mehr ganz in Fels eingeschlossen.
 *  Früher machte erst das Sicherheitsnetz nach 30 min Stillstand solche Blöcke zu Fels. */
describe('Eingeschlossene Blöcke', () => {
  it('große Felder haben nach dem Erzeugen nichts Unerreichbares mehr', () => {
    for (let n = 0; n < 30; n++) {
      const f = new Field(84, 31, 10, 56, { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008,
        veins: 1.6, oreTiers: 7, zoneShare: 0.4, blocks: 1, structure: { rock: true, caves: 6, trees: 1 }, ...(n % 2 ? { wing: 11 } : {}) } as any, undefined, 12);
      expect(f.sealUnreachable()).toBe(0);
    }
  });
});

describe('Unerreichbare Blöcke im Seitenstollen (Runde 41)', () => {
  it('nach der Brücke zählt kein Block mehr, an den Krümel nicht herankommen', () => {
    for (let n = 0; n < 20; n++) {
      const f = new Field(84, 31, 10, 56, { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008,
        veins: 1.6, oreTiers: 7, zoneShare: 0.4, blocks: 1, structure: { rock: true, caves: 6, trees: 1 }, wing: 11 } as any, undefined, 12);
      f.openBridge(0, 1); f.openBridge(1, 1);
      const W = f.cols, N = W * f.rows, seen = new Uint8Array(N), q: number[] = [];
      const pass = (i: number) => !f.solid[i] && !f.kindLocked(i);
      for (let x = 0; x < W; x++) if (pass(x)) { seen[x] = 1; q.push(x); }
      for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && pass(j)) { seen[j] = 1; q.push(j); }
      for (let i = 0; i < N; i++) if (f.hp[i] > 0 && !f.solid[i] && f.counts(i) && !(f.wing.goal?.cells || []).includes(i)) expect(seen[i]).toBe(1);
      expect(f.sealStuck()).toBe(0);
    }
  });
});

describe('Eingeklemmter Riesenbrocken (Runde 49)', () => {
  it('wird versiegelt und hält die Ebene nicht offen', () => {
    const f = new Field(40, 20, 10, 56, { gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0, veins: 0, oreTiers: 1, zoneShare: 0, blocks: 0 } as any, undefined, 12);
    const giga = [f.at(5, 8), f.at(6, 8), f.at(5, 9), f.at(6, 9)];
    for (let y = 7; y <= 10; y++) for (let x = 4; x <= 7; x++) { const i = f.at(x, y); if (!giga.includes(i)) f.solid[i] = true; }
    for (const c of giga) f.link[c] = giga[0];
    f.countAlive();
    const before = f.alive;
    expect(f.sealStuck()).toBe(4);
    expect(before - f.alive).toBe(4);
    for (const c of giga) { expect(f.solid[c]).toBe(true); expect(f.link[c]).toBe(-1); }
    expect(f.sealStuck()).toBe(0);
  });
});

describe('Expeditions-Ziel ganz in Fels (Runde 42)', () => {
  it('bekommt einen Gang statt die Ebene offen zu halten', () => {
    let tested = 0;
    for (let n = 0; n < 10 && tested < 4; n++) {
      const f = new Field(84, 31, 10, 56, { gold: 0, bomb: 0, shard: 0, laser: 0, coin: 0, treasure: 0, giga: 0,
        veins: 1.6, oreTiers: 7, zoneShare: 0.4, blocks: 0, structure: { rock: true, caves: 6, trees: 1 }, wing: 11 } as any, undefined, 12);
      f.openBridge(0, 1); f.openBridge(1, 1);
      const W = f.cols;
      let c = -1;
      for (let y = 8; y < f.rows - 8 && c < 0; y++) for (let x = W - 12; x < W - 6; x++) { const i = f.at(x, y); if (f.sideOf(i) === 1 && f.hp[i] > 0 && !f.solid[i]) { c = i; break; } }
      if (c < 0) continue;
      const cx = f.x(c), cy = f.y(c);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = f.at(cx + dx, cy + dy); if (j >= 0 && j !== c && !f.isChasm(j)) f.solid[j] = true; }
      f.link[c] = -1; f.special[c] = ''; f.maxHp[c] = 100; f.hp[c] = 100;
      (f.wing as any).goal = { kind: 'test', cells: [c] };
      f.sealStuck(); f.sealStuck();
      const N = W * f.rows, seen = new Uint8Array(N), q: number[] = [];
      const pass = (i: number) => !f.solid[i] && !f.kindLocked(i);
      for (let x = 0; x < W; x++) if (pass(x)) { seen[x] = 1; q.push(x); }
      for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!seen[j] && pass(j)) { seen[j] = 1; q.push(j); }
      expect(f.solid[c]).toBe(false);
      expect(f.hp[c]).toBeGreaterThan(0);
      expect(seen[c]).toBe(1);
      tested++;
    }
    expect(tested).toBeGreaterThan(0);
  });
});

describe('Lava-Kruste und Geröll in Seitenstollen ohne Brücke (Runde 45)', () => {
  it('der laufende Zähler bleibt gleich der echten Zahl', () => {
    const f = new Field(84, 31, 10, 56, { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008,
      veins: 1.6, oreTiers: 7, zoneShare: 0.4, blocks: 1, structure: { rock: true, caves: 6, trees: 1 }, wing: 11 } as any, undefined, 12);
    const find = (wing: boolean) => { for (let i = 0; i < f.hp.length; i++) if ((Math.abs(f.sideOf(i)) === 1) === wing && f.isMinable(i) && !f.solid[i] && f.link[i] < 0 && !f.isLocked(i) && f.formOf(i) < 0 && !f.build[i]) return i; return -1; };
    for (const wing of [true, false]) {
      const i = find(wing);
      expect(i).toBeGreaterThanOrEqual(0);
      f.kill(i);
      const before = f.alive;
      expect(f.revive(i, 5, 'crust')).toBe(true);
      expect(f.alive).toBe(before + (wing ? 0 : 1));
      const run = f.alive; f.countAlive();
      expect(f.alive).toBe(run);
    }
  });
});
