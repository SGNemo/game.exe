/**
 * Runde 31: zählt freistehende kleine Fels-Inseln (ohne Halt an Rand, Boden, Buchten, Schlucht) je Feld
 * und prüft, dass jede Nicht-Fels-Zelle von oben erreichbar bleibt.
 * Aufruf: npx tsx tools/fels-inseln.ts [Felder je Größe]
 */
import * as FM from '../src/world/field';
const { Field } = FM;
const N = Number(process.argv[2] || 300);
const CH = { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008 };
const cfgs = [
  { name: '22x14 / 20 m', cols: 22, rows: 14, depth0: 20, span: 6, caves: 2, tiers: 3, zone: 0.15, wing: 0 },
  { name: '34x22 / 60 m', cols: 34, rows: 22, depth0: 60, span: 12, caves: 3, tiers: 5, zone: 0.3, wing: 0 },
  { name: '40x28 / 120 m', cols: 40, rows: 28, depth0: 120, span: 12, caves: 4, tiers: 7, zone: 0.4, wing: 0 },
  { name: '56x28 Stollen', cols: 56, rows: 28, depth0: 160, span: 12, caves: 4, tiers: 7, zone: 0.4, wing: 9 },
];
for (const c of cfgs) {
  let small = 0, smallCells = 0, solid = 0, cells = 0, unreach = 0, blocks = 0;
  for (let n = 0; n < N; n++) {
    const f = new Field(c.cols, c.rows, 3, c.depth0, { ...CH, veins: 1.6, oreTiers: c.tiers, zoneShare: c.zone, blocks: 1,
      structure: { rock: true, caves: c.caves, trees: 1 }, ...(c.wing ? { wing: c.wing } : {}) } as any, undefined, c.span);
    const W = f.cols, H = f.rows, T = W * H;
    const rock = (i: number) => f.solid[i] && !f.isChasm(i);
    const anch = new Uint8Array(T), q: number[] = [];
    for (let i = 0; i < T; i++) { const x = f.x(i), y = f.y(i);
      if (f.solid[i] && (f.isChasm(i) || f.edge[i] || x === 0 || x === W - 1 || y === H - 1)) { anch[i] = 1; q.push(i); } }
    for (let h = 0; h < q.length; h++) for (const j of f.neighbors(q[h])) if (!anch[j] && rock(j)) { anch[j] = 1; q.push(j); }
    const seen = new Uint8Array(T);
    for (let s = 0; s < T; s++) {
      cells++; if (f.solid[s]) solid++; else if (f.hp[s] > 0) blocks++;
      if (seen[s] || anch[s] || !rock(s)) continue;
      const comp = [s]; seen[s] = 1;
      for (let h = 0; h < comp.length; h++) for (const j of f.neighbors(comp[h])) if (!seen[j] && rock(j)) { seen[j] = 1; comp.push(j); }
      if (comp.length < 6) { small++; smallCells += comp.length; }
    }
    // Erreichbarkeit: von oben (Hauptfeld) und über die Schlucht (Stollen/Areale)
    const ok = new Uint8Array(T), r: number[] = [];
    for (let x = 0; x < W; x++) if (!f.solid[x]) { ok[x] = 1; r.push(x); }
    for (let i = 0; i < T; i++) if (f.isChasm(i)) { ok[i] = 1; r.push(i); }
    for (let h = 0; h < r.length; h++) for (const j of f.neighbors(r[h])) if (!ok[j] && !f.solid[j]) { ok[j] = 1; r.push(j); }
    for (let i = 0; i < T; i++) if (!f.solid[i] && !ok[i] && !f.isLocked(i)) unreach++;
  }
  console.log(`${c.name.padEnd(16)} Mini-Inseln/Feld ${(small / N).toFixed(2)} (${(smallCells / N).toFixed(1)} Zellen)  Fels ${(100 * solid / cells).toFixed(2)} %  Blöcke/Feld ${(blocks / N).toFixed(1)}  unerreichbar ${unreach}`);
}
