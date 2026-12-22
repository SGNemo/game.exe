// Szenario-Check: Balancing schnell an typischen Stellen prüfen, statt jedes Mal bei 0 anzufangen.
// Startet den Bot ab festen Test-Spielständen (src/data/scenarios.ts: Early, Mid, Kern, Late 1/3/10, Endgame),
// spielt von dort ein Stück weiter (parallel) und schreibt eine kurze Übersicht mit Ampel:
// Tempo, Wände (Stillstand), Explosionen (Erz-Rate springt), Offline-Tempo, Gems, Bugs.
//
//   npm run szenario                                  Standard: mid, kern, late1, late3 × 2 Saaten, je 1 h weiter (klug)
//   npm run szenario -- --schnell                     Regressions-Check vor dem Merge (~2 min): mid, late1 × 6 Saaten, 30 min
//   npm run szenario -- --profile=alle --seeds=4 --hours=2 --strats=klug,faul
//   npm run szenario -- --vergleich=origin/develop    alt gegen neu: gleiche Start-Spielstände, alte und neue Regeln,
//                                                     mit Urteil „echt oder Zufall“ je Messwert (tools/statistik.ts)
//   npm run szenario -- --vergleich=HEAD --probe=HPZ=1.15   nur eine Zahl ausprobieren, ohne den Code zu ändern (Bot-Schalter)
//   npm run bot:gleich -- --vergleich=origin/develop  Beweis „nichts am Spiel geändert“: jeder Lauf muss genau gleich enden
//   npm run szenario -- --bauen --seeds=4             nur Szenarien erspielen (für das Test-Menü F9 → Szenario → Laden)
//
// Die Start-Spielstände liegen fertig im Repo (tools/staende/, Runde 47). Mehr Saaten als Spielstände: die Spielstände
// werden reihum genommen, der Zufall danach ist jedes Mal ein anderer. --frisch erspielt sie mit dem aktuellen (beim
// Vergleich: dem alten) Code neu (Zwischenspeicher tools/szenarien/<Fingerabdruck>/). Feste Stände erneuern, z. B. nach
// großen Balancing-Runden: npm run szenario -- --bauen --fest --profile=alle --seeds=4
// Bericht: tools/szenario-report.md (oder --out=datei.md)
import { cpus } from 'node:os';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CACHE, codeHash, buildScenarios, festDatei, festInfo, festSaaten, pruneCache, scenarioFile, schreibeFest } from './szenario-cache';
import { altBaum, baueBot, laufe, probeEnv } from './laeufe';
import { vergleichTabelle, type Messung } from './statistik';
import { SCENARIOS, SCENARIO_BY_ID } from '../src/data/scenarios';

const opt = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const flag = (k: string) => process.argv.includes(`--${k}`);
const QUICK = flag('schnell');
const GLEICH = flag('gleich'); // Beweis-Modus: Exit 1, sobald ein Lauf anders endet
const PROFILES = (() => { const v = opt('profile', GLEICH ? 'mid,late1,late3,welt1' : QUICK ? 'mid,late1' : 'mid,kern,late1,late3'); return v === 'alle' ? SCENARIOS.map(x => x.id) : v.split(','); })();
const SEEDS = Number(opt('seeds', GLEICH ? '2' : QUICK ? '6' : flag('bauen') ? '4' : opt('vergleich', '') ? '6' : '2'));
const HOURS = Number(opt('hours', QUICK || GLEICH ? '0.5' : '1'));
const STRATS = opt('strats', 'klug').split(',');
const PAR = Number(opt('par', String(Math.max(1, cpus().length))));
const OUT = opt('out', 'tools/szenario-report.md');
const VS = opt('vergleich', GLEICH ? 'origin/develop' : '');
const PROBE = opt('probe', '');
const FRISCH = flag('frisch') || flag('bauen');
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
  speed: number; fp: string; sd: number;
}

/** Start-Spielstand für Szenario und Saat: fester Stand aus dem Repo (reihum), mit --frisch der erspielte. */
function startDatei(p: string, sd: number): string {
  const fest = FRISCH ? [] : festSaaten(p);
  return fest.length ? festDatei(p, fest[(sd - 1) % fest.length]) : scenarioFile(p, sd, HASH);
}

/** Spielt alle Läufe ab den Szenarien mit dem Bot aus `root` (für den Vergleich: alter Code). */
async function runAll(root: string, label: string, par = PAR, env?: Record<string, string>): Promise<{ runs: Run[]; fails: string[] }> {
  const jobs = PROFILES.flatMap(p => seeds.flatMap(sd => STRATS.map(st => ({ p, sd, st })))).filter(j => existsSync(startDatei(j.p, j.sd)));
  say(`${label}: ${jobs.length} Läufe (${PROFILES.join(', ')} × ${SEEDS} Saaten × ${STRATS.join(', ')}), je ${HOURS} h, ${par} parallel`);
  const { res, fails } = await laufe<Run>(await baueBot(root), jobs.map(j => ({
    name: `${j.p} #${j.sd} ${j.st}`,
    args: [`--strat=${j.st}`, `--hours=${HOURS}`, `--seed=${j.sd}`, '--dt=0.2', '--full', `--start=${startDatei(j.p, j.sd)}`, ...(SCENARIO_BY_ID[j.p].welt ? ['--welt'] : [])],
  })), { root, par, label, env, log: say });
  return { runs: res.flatMap((r, n) => (r ? [{ ...r, start: jobs[n].p, sd: jobs[n].sd }] : [])), fails };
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

/** Messwerte für alt gegen neu. */
const MESSUNGEN: Messung[] = [
  { id: 'tempo', name: 'Tempo', art: 'faktor', plus: 1, einheit: 'm/h' },
  { id: 'kern', name: 'Kernbrüche', art: 'zahl' },
  { id: 'wall', name: 'Längste Wand', art: 'faktor', plus: 1, einheit: 'min' },
  { id: 'boom', name: 'Erz-Sprung in 10 min', art: 'faktor', einheit: '×' },
  { id: 'offline', name: 'Offline-Tempo', art: 'faktor', plus: 0.01 },
  { id: 'gems', name: 'Gems/h', art: 'faktor', plus: 1 },
];
const werte = (r: Run): Record<string, number | undefined> => ({
  tempo: r.dug / HOURS, kern: r.final.kern - r.final.from.kern, wall: r.maxStallMin, boom: Math.max(1, r.boom), offline: r.offline, gems: Math.max(0, r.gemsPerH),
});

/** Alt gegen neu: Läufe mit gleichem Start, gleicher Spielweise und Saat gehören zusammen. */
function compare(neu: Run[], alt: Run[]): { L: string[]; gleich: number; paare: number } {
  const paare = neu.flatMap(n => { const a = alt.find(x => x.start === n.start && x.sd === n.sd && x.strat === n.strat); return a ? [{ n, a, alt: werte(a), neu: werte(n), gleich: !!n.fp && n.fp === a.fp }] : []; });
  const gleich = paare.filter(p => p.gleich).length;
  const gruppen = PROFILES.flatMap(id => STRATS.map(st => ({ name: SCENARIO_BY_ID[id].name + (STRATS.length > 1 ? ` (${st})` : ''), paare: paare.filter(p => p.n.start === id && p.n.strat === st) })));
  const L = [`**${gleich} von ${paare.length} Läufen enden genau gleich** (gleicher Spielstand bis aufs letzte Zeichen).${gleich === paare.length && gleich ? ' Die Änderung hat auf diese Läufe keinen Einfluss.' : ''}`, ''];
  L.push(...vergleichTabelle(gruppen.length > 1 ? [...gruppen, { name: '**Alles zusammen**', paare }] : gruppen, MESSUNGEN));
  L.push('', 'Verglichen wird Lauf für Lauf mit gleichem Start und gleicher Saat. „Echt“ = so ein Unterschied käme durch reinen Zufall in weniger als 1 von 100 Tests heraus, „wahrscheinlich“ = in weniger als 5 von 100. „Kann Zufall sein“ heißt nicht „gleich“: im Bereich in Klammern kann der wahre Unterschied noch liegen. Zu breit? Mehr Saaten (`--seeds=12`) machen ihn schmaler. Bei vielen Zeilen ist ein einzelnes „wahrscheinlich“ oft noch Zufall, dann zählt vor allem „Alles zusammen“.');
  return { L, gleich, paare: paare.length };
}

// ---------- Ablauf ----------
const t0 = Date.now();
let HASH = codeHash();
let altRoot = '';
const baum = VS ? altBaum(VS) : null; // alter Code, gleiche Mess-Werkzeuge, gleiche Start-Spielstände
if (baum) {
  altRoot = baum.root;
  HASH = codeHash(altRoot);
  say(`Vergleich: alt = ${VS} (${altRoot}), neu = Arbeitsstand${PROBE ? ` mit ${PROBE}` : ''}`);
}
try {
  const bauen = PROFILES.filter(p => FRISCH || !festSaaten(p).length); // alle anderen liegen fertig in tools/staende/
  if (bauen.length) await buildScenarios(bauen, seeds, { root: altRoot || ROOT, hash: HASH, par: PAR, log: say });
  pruneCache();
  if (flag('bauen')) {
    if (flag('fest')) say(`Feste Start-Spielstände erneuert: ${schreibeFest(PROFILES, seeds, HASH).join(', ')}`);
    say(`Fertig: Szenarien in ${join(CACHE, HASH)} (im Browser: Test-Menü F9 → Szenario → Laden)`);
    process.exit(0);
  }
  const missing = PROFILES.flatMap(p => seeds.filter(sd => !existsSync(startDatei(p, sd))).map(sd => `${p}-${sd}`));
  if (missing.length) say(`Nicht erreicht (Bot kam nicht dorthin): ${missing.join(', ')}`);
  // alt und neu gleichzeitig (je die Hälfte der Kerne)
  const half = Math.max(1, Math.ceil(PAR / 2));
  const [neu, alt] = await Promise.all([runAll(ROOT, 'neu', altRoot ? half : PAR, probeEnv(PROBE)), altRoot ? runAll(altRoot, 'alt', half) : Promise.resolve(null)]);
  const rowsN = summarize(neu.runs);
  const L: string[] = [];
  L.push(`# Szenario-Check (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`);
  L.push('');
  L.push(`Je Start ${SEEDS} Saaten, ${HOURS} h weitergespielt (${STRATS.join(', ')}), Schritt 0,2 s. Rechenzeit ${Math.round((Date.now() - t0) / 1000)} s. Start-Spielstände ${FRISCH ? `frisch erspielt (${HASH})` : `aus dem Repo (Spiel-Stand v${festInfo()?.version ?? '?'} vom ${festInfo()?.at ?? '?'})`}.`);
  L.push('Tempo = gegrabene Meter pro Stunde (Median, in Klammern kleinster–größter Lauf; nach einem Kernbruch zählt der neue Lauf weiter). Wand = längster Stillstand. Explosion = größter Sprung der Erz-Rate in 10 Minuten (geglättet, Median der Saaten; nach einem Kernbruch erst ab 10 m über der alten Rekordtiefe). Offline = Erz pro Stunde weg im Verhältnis zu aktiv (über 100 % lohnt Weggehen mehr als Spielen). Ampel-Grenzen oben in tools/szenario.ts.');
  L.push('');
  if (alt) {
    const v = compare(neu.runs, alt.runs);
    L.push(`## Alt (${VS}) gegen neu${PROBE ? ` (Probe: ${PROBE})` : ''}`, '', ...v.L, '');
    if (alt.fails.length) L.push(`Alt mit Fehlern: ${alt.fails.join(' · ')}`, '');
    if (GLEICH) {
      const ok = v.gleich === v.paare && v.paare > 0 && !neu.fails.length && !alt.fails.length;
      L.push(ok ? '**Beweis: 🟢 alle Läufe genau gleich.**' : `**Beweis: 🔴 ${v.paare - v.gleich} von ${v.paare} Läufen enden anders.**`, '');
      if (!ok) process.exitCode = 1;
    }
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
  if (red && flag('streng')) process.exitCode = 1;
} finally {
  baum?.weg();
}
