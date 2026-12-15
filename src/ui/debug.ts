// Test-Werkzeug (nur lokal bzw. mit ?debug in der Adresse, Taste F9): Zeitraffer und Sprung zu einer Spielphase.
// Spielt im Zeitraffer optional wie der Bot „klug“ (bestes Upgrade pro Erz, Packs öffnen, Kernbruch).
// Zahlen und Spiel-Logik bleiben unverändert: es werden nur mehr bzw. gröbere Schritte von game.update gerechnet.
import { payMats } from '../data/buildmats';
import { rankUpgrades, nextCost, totalScore } from '../data/advisor';
import { UPGRADE_BY_ID } from '../data/upgrades';
import { isUnlocked, AUTOMATIONS, autoUpCost, buyAutoLevel } from '../data/unlocks';
import { fuseAll } from '../data/fusion';
import { ULTRAS } from '../data/treasure';
import * as P from '../data/progress';
import { fmtTime } from '../format';
import { openOnePack } from './packs';
import type { Game } from '../world/game';

const SPEEDS = [1, 10, 60, 300, 1000];
type Goal = { label: string; done: (g: Game) => boolean; until?: number };

/** Ein Schritt „klug spielen“ (wie tools/bot.ts --strat=klug, vereinfacht). */
export function autoPlay(g: Game) {
  const s = g.s;
  g.markActive(); // wie der Bot: Reinschauen zählt als Eingabe (sonst trödeln die Krümel)
  // Einstiegs-Ziel „Klick ins Feld“ einmal erfüllen (sonst bleibt die Ziel-Kette dort stehen)
  if (s.totals.clicks === 0) { const ex = g.exposed(); if (ex.length) { g.build.toggleMark(ex[0]); s.totals.clicks++; } }
  P.claimGoals(s);
  g.dropAll();
  while (g.luck.quickTicket() !== null) { /* Lose aufrubbeln */ }
  if (g.luck.offer && !g.luck.offer.end && !g.luck.offer.flip) g.luck.take();
  for (let n = 0; s.packs > 0 && n < 50; n++) openOnePack(g);
  if (isUnlocked(s, 'fusion')) fuseAll(s);
  for (let n = 0; n < 200; n++) {
    const r = rankUpgrades(s, totalScore);
    const pick = r.find(a => a.gain > 0 && a.cost <= s.ore) ?? r.filter(a => a.cost <= s.ore * 0.02).sort((a, b) => a.cost - b.cost)[0];
    if (!pick) break;
    const u = UPGRADE_BY_ID[pick.u.id], c = nextCost(s, u);
    if (!isFinite(c) || c > s.ore) break;
    payMats(s, u.id);
    s.ore -= c;
    s.upgrades[u.id] = (s.upgrades[u.id] || 0) + 1;
    g.refreshStats();
  }
  for (let n = 0; n < 100; n++) {
    const u = ULTRAS.filter(x => x.max === undefined || (s.ultraUps[x.id] || 0) < x.max).sort((a, b) => a.cost(s.ultraUps[a.id] || 0) - b.cost(s.ultraUps[b.id] || 0))[0];
    if (!u || u.cost(s.ultraUps[u.id] || 0) > s.ultra) break;
    s.ultra -= u.cost(s.ultraUps[u.id] || 0); s.ultraUps[u.id] = (s.ultraUps[u.id] || 0) + 1;
  }
  for (let n = 0; n < 100; n++) {
    const k = P.KERN_UPS.filter(x => (x.max === undefined || (s.kern.ups[x.id] || 0) < x.max) && P.kernUpOpen(s, x)).sort((a, b) => a.cost(s.kern.ups[a.id] || 0) - b.cost(s.kern.ups[b.id] || 0))[0];
    let ac = Infinity, aid = '';
    for (const a of AUTOMATIONS) { const c = autoUpCost(s, a.id); if (c < ac) { ac = c; aid = a.id; } }
    const kc = k ? k.cost(s.kern.ups[k.id] || 0) : Infinity;
    if (ac < kc && ac <= s.kern.shards) { buyAutoLevel(s, aid); continue; }
    if (!k || kc > s.kern.shards) break;
    s.kern.shards -= kc; s.kern.ups[k.id] = (s.kern.ups[k.id] || 0) + 1;
  }
  g.refreshStats();
  if (P.canKernbruch(s) && (s.run.sec > 1800 || P.kernGain(s) > 2 * Math.max(5, s.kern.total))) {
    if (P.doKernbruch(s) > 0) g.restartRun();
  }
}

export class DebugPanel {
  speed = 1;
  auto = true;
  goal: Goal | null = null;
  private info: HTMLElement;
  private simT = 0;
  private autoT = 0;
  private rate = 0;

  constructor(private g: Game) {
    const el = document.createElement('div');
    el.id = 'debugpanel';
    el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;background:rgba(20,12,30,.92);color:#e8dcff;font:16px monospace;padding:8px 10px;border:2px solid #8a5cff;max-width:440px;';
    const btn = (label: string, on: () => void) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'margin:2px;font:15px monospace;cursor:pointer'; b.onclick = e => { e.stopPropagation(); on(); }; return b; };
    const row = (title: string) => { const r = document.createElement('div'); r.innerHTML = `<b>${title}</b> `; el.appendChild(r); return r; };
    el.innerHTML = '<div style="color:#ffcf5a"><b>TEST-MENÜ</b> (F9 aus/an)</div>';
    const r1 = row('Tempo');
    for (const sp of SPEEDS) r1.appendChild(btn(`×${sp}`, () => { this.speed = sp; this.goal = null; }));
    const r2 = row('');
    const cb = document.createElement('label');
    cb.innerHTML = '<input type="checkbox" checked> spielt selbst (kauft wie der Bot „klug“)';
    cb.querySelector('input')!.onchange = e => { this.auto = (e.target as HTMLInputElement).checked; };
    r2.appendChild(cb);
    const r3 = row('Springen');
    const t0 = () => g.s.totals.playSec;
    r3.appendChild(btn('+10 min', () => { const u = t0() + 600; this.jump({ label: '+10 min', until: u, done: () => t0() >= u }); }));
    r3.appendChild(btn('+1 h', () => { const u = t0() + 3600; this.jump({ label: '+1 h', until: u, done: () => t0() >= u }); }));
    r3.appendChild(btn('Mitte (40 m)', () => this.jump({ label: 'bis 40 m', done: g => g.s.run.maxDepth >= P.MID_DEPTH || g.s.kern.count > 0 })));
    r3.appendChild(btn('Kern', () => this.jump({ label: 'bis Kern', done: g => P.canKernbruch(g.s) })));
    r3.appendChild(btn('nach Kernbruch', () => { const k = g.s.kern.count + 1; this.jump({ label: `bis Kernbruch ${k}`, done: g => g.s.kern.count >= k }); }));
    r3.appendChild(btn('Stopp', () => { this.goal = null; this.speed = 1; }));
    // Runde 10: Oberwelt-Stufen und -Biome ansehen (nur Anzeige, Spielstand bleibt)
    const r4 = row('Oberwelt');
    const sf = g.surface;
    r4.appendChild(btn('Stufe +', () => { sf.force.level = ((Math.floor(sf.level) + 1) % 6); }));
    r4.appendChild(btn('Biom +', () => { sf.force.biome = ((sf.force.biome ?? g.s.kern.count) + 1) % 6; }));
    r4.appendChild(btn('echt', () => { sf.force = {}; }));
    this.info = document.createElement('div');
    el.appendChild(this.info);
    document.body.appendChild(el);
    window.addEventListener('keydown', e => { if (e.key === 'F9') { e.preventDefault(); el.hidden = !el.hidden; } });
  }

  jump(goal: Goal) { this.goal = goal; }

  /** Ersetzt die normale Simulation dieses Bildes, wenn Zeitraffer oder Sprung läuft. Gibt false zurück, wenn nicht. */
  run(dt: number): boolean {
    const g = this.g;
    if (this.speed === 1 && !this.goal) { g.headless = false; return false; }
    const start = performance.now();
    const fast = !!this.goal || this.speed >= 60;
    g.headless = fast; // im schnellen Zeitraffer keine Partikel/Schwebe-Texte (spart Rechenzeit)
    const step = fast ? 0.2 : 1 / 60;
    let want = this.goal ? Infinity : dt * this.speed, done = 0;
    while (want > 1e-9 && performance.now() - start < 30) {
      const d = Math.min(step, want);
      g.update(d);
      want -= d; done += d;
      this.autoT += d;
      if (this.auto && this.autoT >= 10) { this.autoT = 0; autoPlay(g); }
      if (this.goal?.done(g)) { this.goal = null; this.speed = 1; g.headless = false; break; }
    }
    this.simT += done;
    this.rate += (done / Math.max(1e-3, dt) - this.rate) * 0.1;
    const s = g.s;
    this.info.textContent = `${this.goal ? 'Springe ' + this.goal.label + ' · ' : ''}${Math.round(this.rate)}× · Spielzeit ${fmtTime(s.totals.playSec)} · ${s.run.maxDepth} m · Lv ${s.xp.lvl} · Kernbrüche ${s.kern.count}`;
    return true;
  }
}

/** Test-Menü nur lokal (localhost) oder mit ?debug in der Adresse. */
export function debugAllowed(): boolean {
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || new URLSearchParams(location.search).has('debug');
}
