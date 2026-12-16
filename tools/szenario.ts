// Szenario-Check: Balancing schnell an typischen Stellen prüfen, statt jedes Mal bei 0 anzufangen.
// Startet den Bot ab festen Test-Spielständen (src/data/scenarios.ts: Early, Mid, Kern, Late 1/3/10, Endgame),
// spielt von dort ein Stück weiter (parallel) und schreibt eine kurze Übersicht mit Ampel:
// Tempo, Wände (Stillstand), Explosionen (Erz-Rate springt), Offline-Tempo, Gems, Bugs.
//
//   npm run szenario                                  Standard: mid, kern, late1, late3 × 2 Saaten, je 1 h weiter (klug)
//   npm run szenario -- --schnell                     Regressions-Check vor dem Merge (~3 min): mid, late1 × 3 Saaten, 30 min
//   npm run szenario -- --profile=alle --seeds=4 --hours=2 --strats=klug,faul
//   npm run szenario -- --vergleich=origin/develop    alt gegen neu: gleiche Start-Spielstände, alte und neue Regeln
//   npm run szenario -- --bauen --seeds=4             nur Szenarien erspielen (für das Test-Menü F9 → Szenario → Laden)
//
// Die Start-Spielstände werden beim ersten Mal von einem echten Bot-Lauf erspielt (einer je Saat, parallel) und
// zwischengespeichert (tools/szenarien/<Fingerabdruck>/). Ändert sich der Spiel-Code, werden sie neu erspielt.
// Bericht: tools/szenario-report.md (oder --out=datei.md)
import { spawn, execFileSync } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { existsSync, mkdtempSync, writeFileSync, cpSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CACHE, codeHash, buildScenarios, pruneCache, scenarioFile } from './szenario-cache';
import { SCENARIOS, SCENARIO_BY_ID } from '../src/data/scenarios';

const opt = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const flag = (k: string) => process.argv.includes(`--${k}`);
const QUICK = flag('schnell');
const PROFILES = (() => { const v = opt('profile', QUICK ? 'mid,late1' : 'mid,kern,late1,late3'); return v === 'alle' ? SCENARIOS.map(x => x.id) : v.split(','); })();
const SEEDS = Number(opt('seeds', QUICK ? '3' : '2'));
const HOURS = Number(opt('hours', QUICK ? '0.5' : '1'));
const STRATS = opt('strats', 'klug').split(',');
const PAR = Number(opt('par', String(Math.max(1, cpus().length))));
const OUT = opt('out', 'tools/szenario-report.md');
const VS = opt('vergleich', '');
for (const p of PROFILES) if (!SCENARIO_BY_ID[p]) { console.error(`Unbekanntes Szenario ${p}. Möglich: ${SCENARIOS.map(x => x.id).join(', ')}, alle`); process.exit(2); }
const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
const say = (m: string) => process.stderr.write(m + '\n');

// ---------- Ampel (Grenzen hier anpassen; mit dem Balancing-Thread abgestimmt) ----------
export const LIGHTS = {
  /** längster Stillstand (min): bis hier grün, bis gelb gelb, darüber rot */
  wall: [20, 45],
  /** größter Sprung der Erz-Rate in 10 min (×) */
  boom: [30, 300],
  /** Offline-Erz pro Stunde im Verhältnis zur aktiven Rate (1 = gleich viel) */
  offline: [1.0, 1.15],
};
const light = (v: number, [g, y]: number[]) => (v <= g ? '🟢' : v <= y ? '🟡' : '🔴');

interface Run {
  strat: string; seed: number; start: string; hours: number; kernAt: number[]; maxStallMin: number; bugs: string[];
  boom: number; boomAt: number; boomDepth: number; offline: number; gemsPerH: number; dug: number; stucks: unknown[];
  final: { depth: number; best: number; kern: number; lvl: number; pct: number; from: { depth: number; best: number; kern: number; lvl: number; gems: number } };
  speed: number;
}

/** Spielt alle Läufe ab den Szenarien mit dem Bot aus `root` (für den Vergleich: alter Code). */
async function runAll(root: string, label: string, par = PAR): Promise<{ runs: Run[]; fails: string[] }> {
  const jobs = PROFILES.flatMap(p => seeds.flatMap(sd => STRATS.map(st => ({ p, sd, st }))));
  const runs: Run[] = [], fails: string[] = [];
  const queue = [...jobs];
  const t0 = Date.now();
  say(`${label}: ${jobs.length} Läufe (${PROFILES.join(', ')} × ${SEEDS} Saaten × ${STRATS.join(', ')}), je ${HOURS} h, ${par} parallel`);
  await Promise.all(Array.from({ length: Math.min(par, jobs.length) }, async () => {
    for (let j = queue.shift(); j; j = queue.shift()) {
      const job = j;
      await new Promise<void>(done => {
        const file = scenarioFile(job.p, job.sd, HASH);
        const args = ['--import', 'tsx', join(root, 'tools', 'bot.ts'), `--strat=${job.st}`, `--hours=${HOURS}`, `--seed=${job.sd}`, '--dt=0.2', '--json', `--start=${file}`];
        const pr = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '', err = '';
        pr.stdout.on('data', d => (out += d));
        pr.stderr.on('data', d => (err += d));
        pr.on('close', code => {
          const line = out.split('\n').find(l => l.startsWith('BOTJSON '));
          if (line) runs.push({ ...JSON.parse(line.slice(8)), start: job.p });
          else fails.push(`${job.p}#${job.sd} ${job.st}: Exit ${code} ${err.split('\n').slice(0, 4).join(' | ')}`);
          say(`  ${label}: ${job.p} #${job.sd} ${job.st} fertig (${runs.length + fails.length}/${jobs.length}, ${Math.round((Date.now() - t0) / 1000)} s)`);
          done();
        });
      });
    }
  }));
  return { runs, fails };
}

const median = (xs: number[]) => { const a = xs.filter(x => isFinite(x)).sort((x, y) => x - y); if (!a.length) return NaN; const m = (a.length - 1) / 2; return (a[Math.floor(m)] + a[Math.ceil(m)]) / 2; };
const maxOf = (xs: number[]) => Math.max(...xs);
const f1 = (v: number) => (isFinite(v) ? (Math.abs(v) >= 100 ? Math.round(v).toString() : v.toFixed(1)) : '–');
const fx = (v: number) => (v >= 1e4 ? v.toExponential(0) : f1(v));

interface Row { id: string; strat: string; n: number; dm: number; dmLo: number; dmHi: number; kern: number; lvl: number; pct: number; wall: number; boom: number; boomDepth: number; offline: number; gems: number; bugs: number; stuck: boolean }
function summarize(runs: Run[]): Row[] {
  const rows: Row[] = [];
  for (const id of PROFILES) for (const st of STRATS) {
    const rs = runs.filter(r => r.start === id && r.strat === st);
    if (!rs.length) continue;
    // Tempo: gegrabene Meter pro Stunde über alle Läufe (ein Kernbruch fängt bei 0 an, die Meter zählen weiter)
    const dm = rs.map(r => r.dug);
    // Runde 15: Explosion als Median der Saaten (der schlimmste Lauf allein sprang zufällig zwischen Grün und Rot)
    const byBoom = [...rs].sort((a, b) => a.boom - b.boom), mid = byBoom[Math.floor((byBoom.length - 1) / 2)];
    rows.push({
      id, strat: st, n: rs.length,
      dm: median(dm) / HOURS, dmLo: Math.min(...dm) / HOURS, dmHi: Math.max(...dm) / HOURS,
      kern: median(rs.map(r => r.final.kern - r.final.from.kern)),
      lvl: median(rs.map(r => r.final.lvl - r.final.from.lvl)),
      pct: median(rs.map(r => r.final.pct)),
      wall: maxOf(rs.map(r => r.maxStallMin)),
      boom: mid.boom, boomDepth: mid.boomDepth,
      offline: maxOf(rs.map(r => r.offline)),
      gems: median(rs.map(r => r.gemsPerH)),
      bugs: rs.reduce((a, r) => a + r.bugs.length, 0),
      // Runde 19: „fest“ erst, wenn auch die Wand rot ist (im 30-min-Schnelltest steht ein Lauf an einer weichen Wand sonst zufällig auf 0 m)
      stuck: rs.some(r => r.final.depth <= r.final.from.depth && r.final.kern === r.final.from.kern && r.maxStallMin >= LIGHTS.wall[1]),
    });
  }
  return rows;
}

function table(rows: Row[]): string[] {
  const L: string[] = [];
  L.push('| Start | Spielweise | Tempo (m/h) | Kernbrüche | Level + | 100 % | Wand (min) | Explosion (×/10 min) | Offline | Gems/h | Bugs |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    L.push(`| ${SCENARIO_BY_ID[r.id].name} | ${r.strat} | ${r.stuck ? '🔴 ' : ''}${f1(r.dm)}${r.n > 1 && r.dmHi > r.dmLo ? ` (${f1(r.dmLo)}–${f1(r.dmHi)})` : ''} | ${f1(r.kern)} | ${f1(r.lvl)} | ${f1(r.pct)} % | ${light(r.wall, LIGHTS.wall)} ${f1(r.wall)} | ${light(r.boom, LIGHTS.boom)} ${fx(r.boom)}${r.boom > LIGHTS.boom[0] ? ` (bei ${r.boomDepth} m)` : ''} | ${light(r.offline, LIGHTS.offline)} ${Math.round(r.offline * 100)} % | ${f1(r.gems)} | ${r.bugs ? '🔴 ' + r.bugs : '🟢 0'} |`);
  }
  return L;
}

function compare(neu: Row[], alt: Row[]): string[] {
  const L: string[] = [];
  const d = (a: number, b: number, inv = false) => {
    if (!isFinite(a) || !isFinite(b)) return '–';
    const r = b === 0 ? (a === 0 ? 0 : Infinity) : (a - b) / Math.abs(b);
    const s = `${r >= 0 ? '+' : ''}${Math.round(r * 100)} %`;
    return Math.abs(r) < 0.25 ? s : `**${s}**${(r > 0) !== inv ? ' ⬆' : ' ⬇'}`;
  };
  L.push('| Start | Spielweise | Tempo alt → neu | Kernbrüche | Wand (min) | Explosion | Offline | Gems/h |');
  L.push('|---|---|---|---|---|---|---|---|');
  for (const n of neu) {
    const a = alt.find(x => x.id === n.id && x.strat === n.strat);
    if (!a) continue;
    L.push(`| ${SCENARIO_BY_ID[n.id].name} | ${n.strat} | ${f1(a.dm)} → ${f1(n.dm)} (${d(n.dm, a.dm)}) | ${f1(a.kern)} → ${f1(n.kern)} | ${f1(a.wall)} → ${f1(n.wall)} ${light(n.wall, LIGHTS.wall)} | ${fx(a.boom)} → ${fx(n.boom)} ${light(n.boom, LIGHTS.boom)} | ${Math.round(a.offline * 100)} → ${Math.round(n.offline * 100)} % | ${f1(a.gems)} → ${f1(n.gems)} |`);
  }
  return L;
}

// ---------- Ablauf ----------
const t0 = Date.now();
let HASH = codeHash();
let altRoot = '';
if (VS) {
  // Alter Code in einem eigenen Arbeitsbaum; die Mess-Werkzeuge (Bot, Szenarien) kommen vom neuen Stand,
  // damit beide gleich messen. Start-Spielstände: vom alten Code erspielt, beide spielen ab denselben Ständen.
  altRoot = mkdtempSync(join(tmpdir(), 'kb-alt-'));
  execFileSync('git', ['worktree', 'add', '--detach', altRoot, VS], { cwd: ROOT, stdio: 'ignore' });
  for (const f of ['tools/bot.ts', 'tools/szenario-cache.ts', 'src/data/scenarios.ts', 'src/world/autoplay.ts']) if (existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(altRoot, f));
  // ältere Stände hatten versehentlich einen node_modules-Link im Repo: vorher weg damit
  rmSync(join(altRoot, 'node_modules'), { force: true });
  symlinkSync(join(ROOT, 'node_modules'), join(altRoot, 'node_modules'));
  HASH = codeHash(altRoot);
  say(`Vergleich: alt = ${VS} (${altRoot}), neu = Arbeitsstand`);
}
try {
  await buildScenarios(PROFILES, seeds, { root: altRoot || ROOT, hash: HASH, par: PAR, log: say });
  pruneCache();
  if (flag('bauen')) {
    say(`Fertig: Szenarien in ${join(CACHE, HASH)} (im Browser: Test-Menü F9 → Szenario → Laden)`);
    process.exit(0);
  }
  const missing = PROFILES.flatMap(p => seeds.filter(sd => !existsSync(scenarioFile(p, sd, HASH))).map(sd => `${p}-${sd}`));
  if (missing.length) say(`Nicht erreicht (Bot kam nicht dorthin): ${missing.join(', ')}`);
  // alt und neu gleichzeitig (je die Hälfte der Kerne)
  const half = Math.max(1, Math.ceil(PAR / 2));
  const [neu, alt] = await Promise.all([runAll(ROOT, 'neu', altRoot ? half : PAR), altRoot ? runAll(altRoot, 'alt', half) : Promise.resolve(null)]);
  const rowsN = summarize(neu.runs);
  const L: string[] = [];
  L.push(`# Szenario-Check (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`);
  L.push('');
  L.push(`Je Start ${SEEDS} Saaten, ${HOURS} h weitergespielt (${STRATS.join(', ')}), Schritt 0,2 s. Rechenzeit ${Math.round((Date.now() - t0) / 1000)} s. Start-Spielstände ${HASH}.`);
  L.push('Tempo = gegrabene Meter pro Stunde (Median, in Klammern kleinster–größter Lauf; nach einem Kernbruch zählt der neue Lauf weiter). Wand = längster Stillstand. Explosion = größter Sprung der Erz-Rate in 10 Minuten (geglättet, Median der Saaten; nach einem Kernbruch erst ab 10 m über der alten Rekordtiefe). Offline = Erz pro Stunde weg im Verhältnis zu aktiv (über 100 % lohnt Weggehen mehr als Spielen). Ampel-Grenzen oben in tools/szenario.ts.');
  L.push('');
  if (alt) {
    L.push(`## Alt (${VS}) gegen neu`);
    L.push('');
    L.push(...compare(rowsN, summarize(alt.runs)));
    L.push('');
    L.push('Fett = mehr als 25 % Unterschied. Der Bot ist nicht ganz gleich bei gleicher Saat: kleinere Unterschiede sind meist Zufall, für sichere Aussagen `--seeds=4` oder mehr.');
    L.push('');
  }
  L.push(alt ? '## Neu im Einzelnen' : '## Übersicht');
  L.push('');
  L.push(...table(rowsN));
  const bugs = neu.runs.flatMap(r => r.bugs.map(b => `${r.start}#${r.seed} ${r.strat}: ${b}`)).concat(neu.fails);
  if (bugs.length || missing.length) {
    L.push('');
    L.push('## Bugs und Auffälliges');
    L.push('');
    for (const b of bugs.slice(0, 30)) L.push(`- ${b}`);
    if (missing.length) L.push(`- Szenario nicht erreicht: ${missing.join(', ')}`);
  }
  const red = rowsN.some(r => r.stuck || r.bugs || light(r.wall, LIGHTS.wall) === '🔴' || light(r.boom, LIGHTS.boom) === '🔴' || light(r.offline, LIGHTS.offline) === '🔴') || neu.fails.length > 0;
  L.push('');
  L.push(red ? '**Ergebnis: 🔴 mindestens eine rote Ampel – bitte ansehen.**' : '**Ergebnis: 🟢 keine rote Ampel.**');
  writeFileSync(OUT, L.join('\n') + '\n');
  console.log(L.join('\n'));
  say(`\nBericht: ${OUT}`);
  process.exitCode = red && flag('streng') ? 1 : 0;
} finally {
  if (altRoot) {
    try { execFileSync('git', ['worktree', 'remove', '--force', altRoot], { cwd: ROOT, stdio: 'ignore' }); } catch { rmSync(altRoot, { recursive: true, force: true }); }
  }
}
