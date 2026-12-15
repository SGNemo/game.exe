// Balancing-Simulation: lässt das echte Spiel ohne Bildschirm laufen und spielt wie ein
// Idle-Spieler, der ab und zu reinschaut (Kugeln einwerfen, Packs öffnen, günstigste Upgrades kaufen,
// Kern-Upgrades kaufen, Kernbruch sobald es sich lohnt).
// Aufruf: npx tsx tools/sim.ts [Stunden=3] [Check-Intervall in s=60]
// Umgebung: LOGEVERY=Sekunden (Zwischenstand), UPS=1 (Upgrade-Stufen mit ausgeben)
const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? '1', setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
for (const k of ['STEP', 'REACH', 'HPG']) if (process.env[k]) (globalThis as any)['SIM_' + k] = Number(process.env[k]);

const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { buyCheapest } = await import('../src/data/upgrades');
const { openOnePack } = await import('../src/ui/packs');
const { fmt, fmtTime } = await import('../src/format');
const P = await import('../src/data/progress');

const hours = Number(process.argv[2] || 3);
const every = Number(process.argv[3] || 60);
const logEvery = Number(process.env.LOGEVERY || 1800);
const DT = 1 / 30;
const s = newState();
const g = new Game(s);
g.viewW = 1280; g.viewH = 800;
const prof = { land: 0, landN: 0, storeV: 0, storeN: 0, maxMult: 0 };
if (process.env.PROF) {
  const land = (g as any).land.bind(g);
  (g as any).land = (b: any) => { const v = b.value, o = s.ore; const r = land(b); const gain = s.ore - o; prof.land += gain; prof.landN++; if (v > 0) prof.maxMult = Math.max(prof.maxMult, gain / v); return r; };
  const sb = (g as any).storeBall.bind(g);
  (g as any).storeBall = (v: number, x: number, y: number) => { prof.storeV += v; prof.storeN++; return sb(v, x, y); };
}
let t = 0, next = 0, lastLayer = -1, lastLog = 0, lastPhase = 0;
const log = (m: string) => console.log(`${fmtTime(t).padEnd(16)} ${m}`);
const dbg = () => `val ${fmt(g.st.valueMult)} oreM ${fmt(g.st.oreMult)} bin ${fmt(g.st.binMult)} dmg ${fmt(g.st.dmg)} relics ${JSON.stringify(s.relics)} cards ${JSON.stringify(s.cards)} vs ${JSON.stringify(g.st.village)}`;
const line = () => `Tiefe ${s.run.maxDepth} m · Erz ${fmt(s.ore)} · Rate ${fmt(s.oreRate)}/s · DPS ${fmt(g.st.dps)} · Krümel ${g.krumel.length} · Packs ${s.packsOpened} · Lv ${s.xp.lvl}`;
const t0 = Date.now();
while (t < hours * 3600) {
  g.update(DT);
  t += DT;
  // aktiver Start: in den ersten 10 Minuten klickt man ab und zu (1 Klick/s)
  if (t < 600 && Math.random() < DT) (g as any).strike(g.field.left + Math.random() * g.field.width, Math.random() * g.field.height, false);
  if (t >= next) {
    next += t < 600 ? 10 : every;
    g.dropAll();
    while (s.packs > 0) openOnePack(g);
    let bought = 0;
    while (bought < 300 && buyCheapest(s)) bought++;
    if (bought) g.refreshStats();
    P.claimGoals(s);
    // Kern-Baum: günstigstes Kern-Upgrade kaufen
    for (;;) {
      let best: any = null, bc = Infinity;
      for (const u of P.KERN_UPS) {
        const l = s.kern.ups[u.id] || 0;
        if (u.max !== undefined && l >= u.max) continue;
        if (u.cost(l) < bc) { bc = u.cost(l); best = u; }
      }
      if (!best || bc > s.kern.shards) break;
      s.kern.shards -= bc; s.kern.ups[best.id] = (s.kern.ups[best.id] || 0) + 1;
      g.refreshStats();
    }
    // Kernbruch, sobald der Kern erreicht ist und es nicht mehr schnell tiefer geht
    if (P.canKernbruch(s) && (s.run.sec > 1800 || P.kernGain(s) > 2 * Math.max(5, s.kern.total))) {
      const got = P.doKernbruch(s);
      g.restartRun();
      log(dbg()); log(`*** KERNBRUCH #${s.kern.count}: +${got} Kernsplitter (gesamt ${s.kern.total}) · Lauf dauerte ${fmtTime(s.totals.playSec - 0)}`);
    }
  }
  const ph = P.phaseOf(s);
  if (ph !== lastPhase) { lastPhase = ph; log(`=== Phase: ${P.PHASES[ph].name}`); }
  if (g.field.layer !== lastLayer) { lastLayer = g.field.layer; log(`Ebene ${g.field.layer + 1} (${g.field.depth0} m) · ${line()}`); }
  if (t - lastLog > logEvery && t > Number(process.env.LOGFROM || 0)) { lastLog = t; if (process.env.PROF) { log(`PROF land ${fmt(prof.land)} (${prof.landN}) store ${fmt(prof.storeV)} (${prof.storeN}) maxMult ${fmt(prof.maxMult)} bins ${JSON.stringify((g as any).bins)} mult ${fmt(g.st.binMult)}`); Object.assign(prof, { land: 0, landN: 0, storeV: 0, storeN: 0, maxMult: 0 }); } log(`-- ${line()}${process.env.UPS ? ' ' + dbg() + ' ' + JSON.stringify(s.upgrades) : ''}`); }
}
log(`Ende: ${line()} · Kernbrüche ${s.kern.count}`);
if (process.env.BUILD) { const f = g.field; const cnt = [0,0,0,0,0]; for (const b of f.build) cnt[b]++; console.log("mats", JSON.stringify(s.mats), "builds", cnt, "fels", f.solid.filter(Boolean).length, "von", f.cols * f.rows, "ups", ["axt","leiterbau","brueckenbau","markieren"].map(u => s.upgrades[u] || 0)); }
console.log(`fertig in ${((Date.now() - t0) / 1000).toFixed(0)} s Rechenzeit`);
