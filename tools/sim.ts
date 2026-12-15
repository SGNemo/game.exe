// Balancing-Simulation: lässt das echte Spiel ohne Bildschirm laufen und spielt wie ein
// Idle-Spieler, der ab und zu reinschaut (Kugeln einwerfen, Packs öffnen, günstigste Upgrades kaufen,
// Kern-Upgrades kaufen, Kernbruch sobald es sich lohnt).
// Aufruf: npx tsx tools/sim.ts [Stunden=3] [Check-Intervall in s=60]
// Umgebung: LOGEVERY=Sekunden (Zwischenstand), UPS=1 (Upgrade-Stufen mit ausgeben),
// SAVE=datei.json (Spielstand am Ende schreiben: zum Testen später Spielstände im Browser, Schlüssel kruemelbruch-save)
const mem: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? '1', setItem: (k: string, v: string) => { mem[k] = v; } };
(globalThis as any).window = globalThis;
for (const k of ['STEP', 'REACH', 'HPG', 'LAYERHP', 'OVERCAP']) if (process.env[k]) (globalThis as any)['SIM_' + k] = Number(process.env[k]);
if (process.env.HPZ) (globalThis as any).SIM_HPZ = process.env.HPZ;

const { newState } = await import('../src/state');
const { Game } = await import('../src/world/game');
const { buyCheapest, UPGRADES, capOf, hardMax, isVisible, upgradeCost, levelCost, costMult, memOf } = await import('../src/data/upgrades');
const { hpAt } = await import('../src/world/field');
const { computeStats } = await import('../src/stats');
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
// Kluger Spieler: Kleinkram (< 2 % des Erzes) kauft er nebenbei, sonst das Upgrade mit dem besten
// Zuwachs an Schaden × Erz-Wert pro Erz. So verteilt die Simulation Erz nicht auf 80 Upgrades gleichzeitig.
function power(st: any) { return Math.log(Math.max(1e-9, st.dps)) + Math.log(Math.max(1e-9, st.valueMult * st.oreMult * st.binMult)); }
function buySmart(): boolean {
  const m = costMult(s);
  const base = power(g.st);
  let best: any = null, bs = 0, bc = 0, cheap: any = null, cc = Infinity;
  for (const u of UPGRADES) {
    if (!isVisible(s, u)) continue;
    const lvl = s.upgrades[u.id] || 0;
    if (lvl >= hardMax(s, u)) continue;
    const c = levelCost(u, lvl, m, capOf(s, u), memOf(s, u));
    if (c > s.ore) continue;
    if (c < cc) { cc = c; cheap = u; }
    s.upgrades[u.id] = lvl + 1;
    const gain = power(computeStats(s)) - base;
    s.upgrades[u.id] = lvl;
    const sc = gain / c;
    if (gain > 1e-6 && sc > bs) { bs = sc; best = u; bc = c; }
  }
  let pick = null, pc = 0;
  if (cheap && cc < 0.02 * s.ore) { pick = cheap; pc = cc; }
  else if (best) { pick = best; pc = bc; }
  if (!pick) return false;
  s.ore -= pc; s.upgrades[pick.id] = (s.upgrades[pick.id] || 0) + 1;
  g.st = computeStats(s);
  return true;
}
const hitProf: Record<string, number> = {};
if (process.env.HITPROF) {
  const F = g.field.constructor.prototype; const dmgOrig = F.damage;
  F.damage = function (i: number, d: number) {
    const st = (new Error().stack || '').split('\n').slice(2, 5).map(l => (l.match(/at (?:Game\.|AoeFx\.|\w+\.)?([\w.<>]+)/) || [])[1]).join('<');
    const real = Math.min(d, Math.max(0, this.hp[this.anchor(i)]));
    hitProf[st] = (hitProf[st] || 0) + real;
    return dmgOrig.call(this, i, d);
  };
}
let runStart = 0, kernSeen = false;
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
    if (process.env.DUMB) while (bought < 300 && buyCheapest(s)) bought++;
    else while (bought < 300 && buySmart()) bought++;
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
      if (process.env.STOPAT && s.kern.count >= Number(process.env.STOPAT)) break;
      if (!process.env.QUIET) log(dbg()); log(`*** KERNBRUCH #${s.kern.count}: +${got} Kernsplitter (gesamt ${s.kern.total}) · Lauf dauerte ${fmtTime(t - runStart)}`);
      runStart = t; kernSeen = false;
    }
  }
  if (!kernSeen && P.canKernbruch(s)) { kernSeen = true; log(`>>> Kern erreicht (${P.KERN_DEPTH} m) nach ${fmtTime(t - runStart)} im Lauf`); }
  const ph = P.phaseOf(s);
  if (ph !== lastPhase) { lastPhase = ph; log(`=== Phase: ${P.PHASES[ph].name}`); }
  if (g.field.layer !== lastLayer) {
    lastLayer = g.field.layer; log(`Ebene ${g.field.layer + 1} (${g.field.depth0} m) · ${line()}`);
    if (process.env.HITPROF) { const tot = Object.values(hitProf).reduce((a, b) => a + b, 0); log('   HIT dps ' + fmt(g.st.dps) + ' dmg ' + fmt(g.st.dmg) + ' ' + Object.entries(hitProf).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${(100 * v / tot).toFixed(0)}% ${fmt(v)}`).join(' | ')); for (const k in hitProf) delete hitProf[k]; }
    if (process.env.DIAG) {
      const vis = UPGRADES.filter(u => isVisible(s, u));
      const capped = vis.filter(u => (s.upgrades[u.id] || 0) >= capOf(s, u)).map(u => u.id);
      const m = costMult(s);
      const open = vis.filter(u => (s.upgrades[u.id] || 0) < capOf(s, u)).map(u => `${u.id}:${fmt(upgradeCost(u, s.upgrades[u.id] || 0, m))}`).slice(0, 6);
      if (process.env.UPS) log("   UPS " + JSON.stringify(s.upgrades) + " cards " + JSON.stringify(s.cards)); log(`   DIAG hp ${fmt(hpAt(g.field.depth0))} · dmg ${fmt(g.st.dmg)} · bisse ${fmt(hpAt(g.field.depth0) / g.st.dmg)} · reach ${fmt(g.st.hardReach)} · rows ${g.field.rows} · val ${fmt(g.st.valueMult)} oreM ${fmt(g.st.oreMult)} bin ${fmt(g.st.binMult)} n ${fmt(g.field.cols*g.field.rows)} · gedeckelt ${capped.length}/${vis.length} · offen ${open.join(' ')}`);
    }
  }
  if (t - lastLog > logEvery && t > Number(process.env.LOGFROM || 0)) { lastLog = t; if (process.env.PROF) { log(`PROF land ${fmt(prof.land)} (${prof.landN}) store ${fmt(prof.storeV)} (${prof.storeN}) maxMult ${fmt(prof.maxMult)} bins ${JSON.stringify((g as any).bins)} mult ${fmt(g.st.binMult)}`); Object.assign(prof, { land: 0, landN: 0, storeV: 0, storeN: 0, maxMult: 0 }); } log(`-- ${line()}${process.env.UPS ? ' ' + dbg() + ' ' + JSON.stringify(s.upgrades) : ''}`); }
}
if (process.env.SAVE) { const { serialize } = await import('../src/state'); const { writeFileSync } = await import('node:fs'); g.saveField(); writeFileSync(process.env.SAVE, serialize(s)); }
log(`Ende: ${line()} · Kernbrüche ${s.kern.count}`);
if (process.env.BUILD) { const f = g.field; const cnt = [0,0,0,0,0]; for (const b of f.build) cnt[b]++; console.log("mats", JSON.stringify(s.mats), "builds", cnt, "fels", f.solid.filter(Boolean).length, "von", f.cols * f.rows, "ups", ["axt","leiterbau","brueckenbau","markieren"].map(u => s.upgrades[u] || 0)); }
console.log(`fertig in ${((Date.now() - t0) / 1000).toFixed(0)} s Rechenzeit`);
