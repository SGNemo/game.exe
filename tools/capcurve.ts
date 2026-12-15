// Stärke bei voll ausgebauten Upgrades (bis zur Tiefen-Grenze) je Tiefe vs. Block-Härte.
// Aufruf: npx tsx tools/capcurve.ts   (Env HPZ wie beim Bot)
const env = process.env;
if (env.HPZ) (globalThis as any).SIM_HPZ = env.HPZ;
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
(globalThis as any).window = globalThis;
const { newState } = await import('../src/state');
const { computeStats } = await import('../src/stats');
const U = await import('../src/data/upgrades');
const { hpAt } = await import('../src/world/field');
const { reachScore, dmgScore } = await import('../src/data/advisor');
for (let D = 0; D <= 160; D += 8) {
  const s = newState();
  s.run.maxDepth = D; s.totals.maxDepth = D;
  (s as any).unlocked = new Proxy(s.unlocked || {}, { get: () => 1 });
  let cost = 0;
  for (const u of U.UPGRADES) {
    const n = Math.min(U.hardMax(s, u), U.capOf(s, u));
    s.upgrades[u.id] = n;
    for (let l = 0; l < n; l++) cost += U.upgradeCost(u, l);
  }
  const st = computeStats(s);
  const hp = hpAt(D);
  console.log(`${String(D).padStart(4)} m  HP ${hp.toExponential(2)}  Biss ${st.dmg.toExponential(2)}  Bisse ${(hp / st.dmg).toFixed(0).padStart(7)}  Grenze ${(reachScore(st) / st.dmg).toFixed(0).padStart(5)}  dps ${dmgScore(st).toExponential(2)}  Kosten ${cost.toExponential(2)}`);
}
