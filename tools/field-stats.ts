/**
 * Feld-Statistik (Runde 11, Map-Design): erzeugt viele Felder und misst Erz-Zellen, Erz-Wert,
 * Sonderblöcke, Fels und Höhlen. So bleibt die Erz-Menge gleich, wenn die Feld-Erzeugung sich ändert.
 * Aufruf: npx tsx tools/field-stats.ts [Felder je Tiefe]
 */
import * as FM from '../src/world/field';
const { Field, ORE_VALUE, DENSITY_VALUE, valueAt } = FM;
// Runde 11d: neue Felder sind ab EDGE_MIN_COLS um EDGE_PAD breiter (wie game.fieldCols)
const pad = (c: number) => ((FM as any).EDGE_PAD && c + 2 >= (FM as any).EDGE_MIN_COLS ? (FM as any).EDGE_PAD : 0);

const N = Number(process.argv[2] || 400);
// Grund-Chancen wie im Spiel ohne Upgrades (aus stats.ts), über STATS=alt die Werte vor Runde 11c
const CH = process.env.STATS === 'alt' ? { gold: 0.003, bomb: 0.003, shard: 0, laser: 0.002, coin: 0.004, treasure: 0.0005, giga: 0.012 } : { gold: 0.0015, bomb: 0.0015, shard: 0, laser: 0.001, coin: 0.002, treasure: 0.0005, giga: 0.008 };
const ONLY = process.argv[3]; const cfgs0 = [
  { name: 'Start 10x6 / 0 m', cols: 10, rows: 6, depth0: 0, span: 2, rock: false, caves: 0, tiers: 2, zone: 0 },
  { name: '22x14 / 20 m', cols: 22, rows: 14, depth0: 20, span: 6, rock: true, caves: 2, tiers: 3, zone: 0.15 },
  { name: '34x22 / 60 m', cols: 34, rows: 22, depth0: 60, span: 12, rock: true, caves: 3, tiers: 5, zone: 0.3 },
  { name: '40x28 / 120 m', cols: 40, rows: 28, depth0: 120, span: 12, rock: true, caves: 4, tiers: 7, zone: 0.4 },
];
const cfgs = ONLY ? cfgs0.slice(0, Number(ONLY)) : cfgs0;
for (const c of cfgs) {
  let fcells = 0, fn = 0, fopen = 0, nblk = 0, lootSum = 0, tot = 0, plain = 0, ore = 0, val = 0, sp = 0, solid = 0, cave = 0, cells = 0, rich = 0, poor = 0, blocks = 0;
  for (let n = 0; n < N; n++) {
    const f = new Field(c.cols + pad(c.cols), c.rows, 3, c.depth0, {
      ...CH,
      veins: 1.6, oreTiers: c.tiers, zoneShare: c.zone, blocks: 1, structure: { rock: c.rock, caves: c.caves, trees: 1 },
    }, undefined, c.span);
    for (const fm of f.forms) { fn++; fcells += fm.cells.length; if (fm.open) fopen++; }
    for (let i = 0; i < f.cols * f.rows; i++) {
      cells++;
      if (f.solid[i]) { solid++; continue; }
      if (f.hp[i] <= 0) { cave++; continue; }
      nblk++; lootSum += f.value(i) / valueAt(f.depth(i));
      if (f.anchor(i) === i || f.link[i] < 0) tot += f.value(i) / valueAt(f.depth(i)) / (f.link[i] >= 0 ? 1 : 1);
      if (!f.special[i] && !f.vein[i] && f.link[i] < 0) plain++;
      if (f.special[i]) { sp++; if (f.kindOf(i)) blocks++; }
      const v = f.vein[i];
      if (v && !f.special[i]) { ore++; val += ORE_VALUE[v] * DENSITY_VALUE[f.density[i]]; if (f.density[i] === 2) rich++; if (f.density[i] === 0) poor++; }
    }
  }
  const p = (x: number) => (100 * x / cells).toFixed(2).padStart(6) + ' %';
  console.log(`${c.name.padEnd(18)} Blöcke/Feld ${(nblk / N).toFixed(1)}  Loot/Feld ${(lootSum / N).toFixed(1)}  Loot/Zelle ${(tot / cells).toFixed(3)}  normal ${p(plain)}  Erz ${p(ore)}  Wert/Zelle ${(val / cells).toFixed(3)}  reich ${p(rich)} arm ${p(poor)}  Sonder ${p(sp)} (Arten ${p(blocks)})  Fels ${p(solid)}  Höhle ${p(cave)}  Formen/Feld ${(fn / N).toFixed(1)} (Ø ${(fcells / Math.max(1, fn)).toFixed(1)} Blöcke, ${(100 * fcells / Math.max(1, ore)).toFixed(0)} % vom Erz, frei ${(100 * fopen / Math.max(1, fn)).toFixed(0)} %)`);
}
