// Diagnose: welche Blöcke halten eine Ebene auf? Aufruf: npx tsx tools/diag_field.ts spielstand.json
const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? '1', setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
const { readFileSync } = await import('node:fs');
const { deserialize } = await import('../src/state');
const { Game } = await import('../src/world/game');
const s = deserialize(readFileSync(process.argv[2], 'utf8'))!;
const g = new Game(s);
for (let n = 0; n < 30 * 20; n++) g.update(1 / 30);
const f = g.field;
console.log('Ebene', f.layer, 'depth0', f.depth0, 'alive', f.alive, 'cols', f.cols, 'rows', f.rows, 'open', [...f.openKinds].join(','));
const reach = g.st.dmg * g.st.critMult * g.st.hardReach;
const out: string[] = [];
for (let i = 0; i < f.hp.length; i++) if (f.hp[i] > 0 && !f.solid[i] && f.counts(i)) out.push(`${f.x(i)},${f.y(i)} sp=${f.special[i]} eff=${f.effHp(i).toExponential(2)} exp=${f.exposed[i]}`);
console.log('reach~', reach.toExponential(2), 'zählende Blöcke:', out.length);
console.log(out.slice(0, 25).join('\n'));
if (process.env.AROUND) {
  const [cx, cy] = process.env.AROUND.split(',').map(Number);
  for (let y = Math.max(0, cy - 5); y <= Math.min(f.rows - 1, cy + 5); y++) {
    let line = '';
    for (let x = Math.max(0, cx - 12); x <= Math.min(f.cols - 1, cx + 12); x++) {
      const i = y * f.cols + x;
      line += f.solid[i] ? '#' : f.hp[i] <= 0 ? '.' : f.isLocked(i) ? 'L' : f.special[i] ? f.special[i][0] : (f.maxHp[f.anchor(i)] > reach ? 'H' : 'o');
    }
    console.log(String(y).padStart(2), line);
  }
}
