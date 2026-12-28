import { describe, it, expect } from 'vitest';
import { Field, ISLAND_MIN } from '../src/world/field';

/** Runde 31: keine winzigen frei schwebenden Fels-Inseln mehr, alles bleibt erreichbar */
describe('Fels-Inseln', () => {
  it('kleine Fels-Stücke hängen an Wand, Boden oder Schlucht', () => {
    for (let n = 0; n < 40; n++) {
      const f = new Field(40, 28, 3, 120, { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008,
        veins: 1.6, oreTiers: 7, zoneShare: 0.4, blocks: 1, structure: { rock: true, caves: 4, trees: 1 }, ...(n % 2 ? { wing: 9 } : {}) } as any, undefined, 12);
      const W = f.cols, H = f.rows, T = W * H;
      const rock = (i: number) => f.solid[i] && !f.isChasm(i);
      const anch = new Uint8Array(T), q: number[] = [];
      for (let i = 0; i < T; i++) { const x = f.x(i), y = f.y(i);
        if (f.solid[i] && (f.isChasm(i) || f.edge[i] || x === 0 || x === W - 1 || y === H - 1)) { anch[i] = 1; q.push(i); } }
      for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!anch[j] && rock(j)) { anch[j] = 1; q.push(j); }
      const seen = new Uint8Array(T);
      for (let s = 0; s < T; s++) {
        if (seen[s] || anch[s] || !rock(s)) continue;
        const comp = [s]; seen[s] = 1;
        for (let h = 0; h < comp.length; h++) for (const j of f.neighbors(comp[h])) if (!seen[j] && rock(j)) { seen[j] = 1; comp.push(j); }
        expect(comp.length).toBeGreaterThanOrEqual(ISLAND_MIN);
      }
      const ok = new Uint8Array(T), r: number[] = [];
      for (let x = 0; x < W; x++) if (!f.solid[x]) { ok[x] = 1; r.push(x); }
      for (let i = 0; i < T; i++) if (f.isChasm(i)) { ok[i] = 1; r.push(i); }
      for (let h = 0; h < r.length; h++) for (const j of f.neighbors(r[h])) if (!ok[j] && !f.solid[j]) { ok[j] = 1; r.push(j); }
      for (let i = 0; i < T; i++) if (!f.solid[i] && !f.isLocked(i)) expect(ok[i]).toBe(1);
      const mid = Math.floor(W / 2);
      for (let y = 0; y < H; y++) for (let x = mid - 2; x <= mid + 2; x++) expect(f.solid[f.at(x, y)] && !f.edge[f.at(x, y)]).toBe(false);
    }
  });
});
