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
      for (let i = 0; i < N; i++) if (f.hp[i] > 0 && !f.solid[i] && f.counts(i) && f.link[i] < 0 && !(f.wing.goal?.cells || []).includes(i)) expect(seen[i]).toBe(1);
      expect(f.sealStuck()).toBe(0);
    }
  });
});
