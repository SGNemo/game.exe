// Test-Werkzeug (nur lokal bzw. mit ?debug in der Adresse, Taste F9): Zeitraffer und Sprung zu einer Spielphase.
// Spielt im Zeitraffer optional wie der Bot „klug“ (bestes Upgrade pro Erz, Packs öffnen, Kernbruch).
// Zahlen und Spiel-Logik bleiben unverändert: es werden nur mehr bzw. gröbere Schritte von game.update gerechnet.
import * as P from '../data/progress';
import { fmtTime } from '../format';
import { DEMO } from '../data/demo';
import { autoPlay } from '../world/autoplay';
import { SCENARIOS, SCENARIO_BY_ID, scenarioPassed, scenarioReached } from '../data/scenarios';
import { deserialize } from '../state';
import { applyFremd, applyImport } from './savexfer';
import { isSteam } from '../desktop';
import { SLIM } from '../data/schlank';
import type { Game } from '../world/game';

export { autoPlay };

const SPEEDS = [1, 10, 60, 300, 1000];
type Goal = { label: string; done: (g: Game) => boolean; until?: number; kern?: (g: Game) => boolean };

export class DebugPanel {
  speed = 1;
  auto = true;
  goal: Goal | null = null;
  private info: HTMLElement;
  private simT = 0;
  private autoT = 0;
  private rate = 0;

  constructor(private g: Game, private lock?: () => void) {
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
    // Test-Szenarien (Balancing): fertigen Spielstand laden (lokal, von „npm run szenario“ erspielt) oder hier erspielen
    const r5 = row('Szenario');
    const sel = document.createElement('select');
    sel.style.cssText = 'font:15px monospace';
    for (const sc of SCENARIOS) sel.appendChild(new Option(sc.name, sc.id));
    const seed = document.createElement('input');
    seed.type = 'number'; seed.min = '1'; seed.value = '1'; seed.title = 'Saat (gleiche Saat = gleicher Spielstand)';
    seed.style.cssText = 'width:48px;font:15px monospace';
    r5.append(sel, seed);
    const msg = document.createElement('div');
    msg.style.cssText = 'color:#ffcf8a;font-size:14px';
    r5.appendChild(btn('Laden', () => { void this.loadScenario(sel.value, Number(seed.value) || 1, m => { msg.textContent = m; }); }));
    r5.appendChild(btn('Zufall', () => { seed.value = String(1 + Math.floor(Math.random() * 4)); void this.loadScenario(sel.value, Number(seed.value), m => { msg.textContent = m; }); }));
    r5.appendChild(btn('Erspielen', () => {
      const sc = SCENARIO_BY_ID[sel.value];
      if (sc.welt) { msg.textContent = 'Geht nur über „Laden“ (der Bot bricht die Welt nicht von selbst)'; return; }
      this.jump({ label: sc.name, done: g => scenarioReached(g.s, sc) || scenarioPassed(g.s, sc), kern: g => sc.id === 'end' || g.s.kern.count < sc.kern });
    }));
    r5.appendChild(msg);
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

  /** Szenario-Spielstand aus dem lokalen Zwischenspeicher (tools/szenarien, nur mit npm run dev/start) laden. */
  async loadScenario(id: string, seed: number, say: (m: string) => void) {
    try {
      const idx = await (await fetch('/tools/szenarien/index.json', { cache: 'no-store' })).json() as { hash: string; files: string[] };
      const name = `${id}-${seed}.json`;
      if (!idx.files.includes(name)) { say(`${name} fehlt: erst „npm run szenario -- --bauen --seeds=${Math.max(4, seed)}“ oder „Erspielen“`); return; }
      const text = await (await fetch(`/tools/szenarien/${idx.hash}/${name}`, { cache: 'no-store' })).text(), st = deserialize(text);
      if (!st) { say('Spielstand lässt sich nicht laden'); return; }
      say('lade …');
      if (SLIM) applyFremd(JSON.parse(text), 'gross', this.lock); // die Test-Spielstände gehören zum großen Spiel
      else applyImport(st, this.lock);
    } catch {
      say('Nur lokal: erst „npm run szenario -- --bauen“, sonst „Erspielen“');
    }
  }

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
      if (this.auto && this.autoT >= 10) { this.autoT = 0; autoPlay(g, { kern: this.goal?.kern ? this.goal.kern(g) : true }); }
      if (this.goal?.done(g)) { this.goal = null; this.speed = 1; g.headless = false; break; }
    }
    this.simT += done;
    this.rate += (done / Math.max(1e-3, dt) - this.rate) * 0.1;
    const s = g.s;
    this.info.textContent = `${this.goal ? 'Springe ' + this.goal.label + ' · ' : ''}${Math.round(this.rate)}× · Spielzeit ${fmtTime(s.totals.playSec)} · ${s.run.maxDepth} m · Lv ${s.xp.lvl} · Kernbrüche ${s.kern.count}`;
    return true;
  }
}

declare const __TESTFASSUNG__: boolean | undefined;
/** Test-Tempo: an in jedem Entwicklungs-Bau (Website, Desktop aus develop), aus in Demo, Steam und bei einem Release (vite.config.ts). */
export const testFassung = () => !DEMO && !isSteam() && typeof __TESTFASSUNG__ !== 'undefined' && __TESTFASSUNG__;
/** Test-Menü nur lokal (localhost) oder mit ?debug in der Adresse. */
export function debugAllowed(): boolean {
  if (DEMO) return false; // nie in der Demo, auch nicht mit ?debug
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || new URLSearchParams(location.search).has('debug');
}
