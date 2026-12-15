// Welche Upgrades sind „potent“? Für einen Spielstand (alle Upgrades auf ihrer Tiefen-Stufe bei Tiefe D)
// wird je Upgrade gemessen: Zuwachs von Schaden × Erz-Wert pro Stufe und Elastizität
// e = ln(Zuwachs pro Stufe) / ln(Preis-Wachstum). e nahe 1 = Upgrade bezahlt sich praktisch selbst (Schneeball).
// Aufruf: npx tsx tools/elasticity.ts [Tiefe=80]
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { computeStats } = await import('../src/stats');
const U = await import('../src/data/upgrades');
const { dmgScore, valueScore } = await import('../src/data/advisor');
const D = Number(process.argv[2] || 80);
const s = newState();
s.run.maxDepth = D; s.totals.maxDepth = D; s.totals.ore = 1e30;
for (const k of Object.keys(s.unlocked || {})) s.unlocked[k] = 1;
(s as any).unlocked = new Proxy(s.unlocked || {}, { get: () => 1 });
for (const u of U.UPGRADES) s.upgrades[u.id] = Math.min(U.hardMax(s, u), U.capOf(s, u));
const base = computeStats(s);
const rows: { id: string; group: string; lvl: number; dmg: number; val: number; e: number; growth: number }[] = [];
for (const u of U.UPGRADES) {
  const l = s.upgrades[u.id] || 0;
  if (l >= U.hardMax(s, u)) continue;
  s.upgrades[u.id] = l + 1;
  const st = computeStats(s);
  s.upgrades[u.id] = l;
  const dmg = dmgScore(st) / dmgScore(base), val = valueScore(st) / valueScore(base);
  const gain = dmg * val;
  rows.push({ id: u.id, group: u.group, lvl: l, dmg, val, e: Math.log(Math.max(1, gain)) / Math.log(u.growth), growth: u.growth });
}
rows.sort((a, b) => b.e - a.e);
let sumD = 0, sumV = 0;
for (const r of rows) { sumD += Math.log(Math.max(1, r.dmg)); sumV += Math.log(Math.max(1, r.val)); }
console.log(`Tiefe ${D} m, Stufe je Upgrade = Tiefen-Grenze. Alle Upgrades +1 Stufe: Schaden ×${Math.exp(sumD).toPrecision(3)}, Wert ×${Math.exp(sumV).toPrecision(3)}`);
console.log('Upgrade'.padEnd(16), 'Gruppe'.padEnd(15), 'Stufe', 'Schaden', 'Wert  ', 'Preis×', 'Elastizität');
for (const r of rows.filter(r => r.e > 0.005)) console.log(r.id.padEnd(16), r.group.padEnd(15), String(r.lvl).padStart(5), r.dmg.toFixed(3).padStart(7), r.val.toFixed(3).padStart(6), r.growth.toFixed(1).padStart(6), r.e.toFixed(3).padStart(8));
