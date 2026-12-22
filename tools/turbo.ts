// Turbo-Simulation: der schnelle Balancing-Check. Startet den Bot (tools/bot.ts) ohne Optik mit groben Zeitschritten
// für mehrere Spielweisen und Startwerte gleichzeitig (ein Prozess je CPU-Kern) und schreibt einen kurzen Bericht:
// Zeit bis Spieler-Level, Tiefen, Kern und Kernbruch, wann was freigeschaltet wird, Wände (Stillstände) und Bugs.
//
// Aufruf:  npm run turbo                         (Standard: klug, billig, faul, oft · 2 Läufe je Spielweise · bis 1. Kernbruch, höchstens 8 h)
//          npm run turbo -- --hours=20 --seeds=3 --strats=klug,faul --weiter   (--weiter: nach dem Kernbruch weiterspielen)
//          npm run turbo -- --dt=0.0333           (feine Schritte wie der alte Bot, zum Vergleichen)
//          npm run turbo -- --start=late1 --hours=3   (ab Test-Szenario statt bei 0, siehe npm run szenario)
//          npm run turbo -- --vergleich=origin/develop --strats=klug --seeds=6   (alt gegen neu mit Urteil „echt oder Zufall“)
// Bericht: tools/turbo-report.md (oder --out=datei.md)
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { altBaum, baueBot, laufe, probeEnv } from './laeufe';
import { vergleichTabelle, type Messung } from './statistik';

const opt = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const flag = (k: string) => process.argv.includes(`--${k}`);
const HOURS = Number(opt('hours', '8'));
const SEEDS = Number(opt('seeds', '2'));
const DT = opt('dt', '0.2');
const STRATS = opt('strats', 'klug,billig,faul,oft').split(',');
const OUT = opt('out', 'tools/turbo-report.md');
const PAR = Number(opt('par', String(Math.max(1, cpus().length))));
const STOP = !flag('weiter');
// --start=mid (Test-Szenario, src/data/scenarios.ts): alle Läufe starten dort statt bei 0, jeder mit dem Szenario seiner Saat
const START = opt('start', '');
if (START) { // Start-Spielstände vorher einmal erspielen (sonst täten es mehrere Läufe derselben Saat gleichzeitig)
  const { buildScenarios, festSaaten } = await import('./szenario-cache');
  const [id, sd] = START.split(':');
  const fehlt = (sd ? [Number(sd)] : Array.from({ length: SEEDS }, (_, i) => i + 1)).filter(x => !festSaaten(id).includes(x)); // die anderen liegen fertig in tools/staende/
  if (fehlt.length) await buildScenarios([id], fehlt, { log: m => process.stderr.write(m + '\n') });
}

interface Res {
  strat: string; seed: number; hours: number;
  depthAt: Record<string, number>; pctAt: Record<string, number>; kernAt: number[];
  lvlAt: Record<string, number>; unlockAt: Record<string, number>;
  stucks: { at: number; min: number; depth: number; hint: string; best: string }[];
  maxStallMin: number; bugs: string[]; final: any; speed: number; fp: string;
}

const jobs = STRATS.flatMap(st => Array.from({ length: SEEDS }, (_, i) => ({ st, seed: i + 1 })));
const VS = opt('vergleich', ''), PROBE = opt('probe', ''); // --probe=HPZ=1.15: Bot-Schalter nur für die neue Seite
const t0 = Date.now();
process.stderr.write(`Turbo${START ? ` ab Szenario ${START}` : ''}: ${jobs.length} Läufe (${STRATS.join(', ')} × ${SEEDS}), ${HOURS} h${STOP ? ' oder bis 1. Kernbruch' : ''}, Schritt ${DT} s, ${PAR} parallel\n`);

const auftraege = jobs.map(j => ({
  name: `${j.st} #${j.seed}`,
  args: [`--strat=${j.st}`, `--hours=${HOURS}`, `--seed=${j.seed}`, `--dt=${DT}`, ...(STOP ? ['--stopkern'] : []), ...(START ? [`--start=${START.includes(':') ? START : `${START}:${j.seed}`}`] : [])],
}));
const log = (m: string) => process.stderr.write(m + '\n');
let altRes: (Res | undefined)[] | null = null, neuRes: (Res | undefined)[], fails: string[];
const baum = VS ? altBaum(VS) : null;
try {
  const par = baum ? Math.max(1, Math.ceil(PAR / 2)) : PAR;
  const [neu, alt] = await Promise.all([
    laufe<Res>(await baueBot(), auftraege, { par, label: baum ? 'neu' : '', env: probeEnv(PROBE), log }),
    baum ? laufe<Res>(await baueBot(baum.root), auftraege, { root: baum.root, par, label: 'alt', log }) : null,
  ]);
  neuRes = neu.res; altRes = alt?.res ?? null; fails = [...neu.fails, ...(alt?.fails ?? []).map(x => 'alt ' + x)];
} finally { baum?.weg(); }
const results = neuRes.filter((r): r is Res => !!r);

// ---------- Bericht ----------
const h = (sec?: number) => (sec === undefined ? '–' : sec < 3600 ? `${Math.round(sec / 60)} min` : `${(sec / 3600).toFixed(1)} h`);
const median = (xs: (number | undefined)[]) => { const a = xs.filter((x): x is number => x !== undefined).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : undefined; };
/** Median über alle Läufe; "(1/2)" wenn nicht jeder Lauf es geschafft hat */
const cell = (rs: Res[], f: (r: Res) => number | undefined) => {
  const v = rs.map(f), ok = v.filter(x => x !== undefined).length;
  if (!ok) return '–';
  return h(median(v)) + (ok < rs.length ? ` (${ok}/${rs.length})` : '');
};
const by = (st: string) => results.filter(r => r.strat === st);
const L: string[] = [];
const wall = Math.round((Date.now() - t0) / 1000);
const simH = results.reduce((a, r) => a + (r.final?.t || 0), 0) / 3600;
L.push('# Turbo-Bericht', '', `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${results.length} Läufe · ${simH.toFixed(1)} h Spielzeit in ${wall} s gerechnet (${Math.round(simH * 3600 / Math.max(1, wall))}× Echtzeit insgesamt, je Lauf ca. ${median(results.map(r => r.speed))}×) · Schritt ${DT} s · Werte: Median`, '');

if (altRes) { // Runde 47: alt gegen neu, Zeit bis zu den Meilensteinen
  const std = (sec?: number) => (sec === undefined ? undefined : sec / 60);
  const mess: Messung[] = [10, 20, 40, 60, 80, 100, 140].map(d => ({ id: 'd' + d, name: `Zeit bis ${d} m`, art: 'faktor' as const, einheit: 'min' }));
  mess.push({ id: 'kern', name: 'Zeit bis zum 1. Kernbruch', art: 'faktor', einheit: 'min' }, { id: 'wall', name: 'Längste Wand', art: 'faktor', plus: 1, einheit: 'min' }, { id: 'pct', name: 'Fortschritt am Ende', art: 'zahl', einheit: '%' });
  const werte = (r: Res) => ({ ...Object.fromEntries([10, 20, 40, 60, 80, 100, 140].map(d => ['d' + d, std(r.depthAt[d]) || undefined])), kern: std(r.kernAt[0]), wall: r.maxStallMin, pct: r.final?.pct as number });
  const paare = jobs.flatMap((j, n) => { const a = altRes![n], b = neuRes[n]; return a && b ? [{ st: j.st, alt: werte(a), neu: werte(b), gleich: !!b.fp && a.fp === b.fp }] : []; });
  L.push(`## Alt (${VS}) gegen neu${PROBE ? ` (Probe: ${PROBE})` : ''}`, '', `**${paare.filter(p => p.gleich).length} von ${paare.length} Läufen enden genau gleich.**`, '');
  L.push(...vergleichTabelle([...STRATS.map(st => ({ name: st, paare: paare.filter(p => p.st === st) })), ...(STRATS.length > 1 ? [{ name: '**Alles zusammen**', paare }] : [])], mess), '');
}
L.push('## Meilensteine', '');
const LV = [3, 5, 8, 10, 15];
const DEP = [10, 20, 40, 80, 140];
L.push(`| Spielweise | ${LV.map(l => 'Lv ' + l).join(' | ')} | ${DEP.map(d => d + ' m').join(' | ')} | 1. Kernbruch | Ende % | längste Wand |`);
L.push('|' + '---|'.repeat(1 + LV.length + DEP.length + 3));
for (const st of STRATS) {
  const rs = by(st);
  if (!rs.length) { L.push(`| ${st} | (kein Ergebnis) |`); continue; }
  L.push(`| ${st} | ${LV.map(l => cell(rs, r => r.lvlAt?.[l])).join(' | ')} | ${DEP.map(d => cell(rs, r => r.depthAt[d])).join(' | ')} | ${cell(rs, r => r.kernAt[0])} | ${median(rs.map(r => r.final?.pct))} % | ${Math.round(Math.max(...rs.map(r => r.maxStallMin)))} min |`);
}
L.push('', '„(1/2)“: nur 1 von 2 Läufen kam in der Zeit so weit. „längste Wand“: längste Zeit ohne neue Tiefe.', '');

L.push('## Freischaltungen (wann sie kommen)', '');
const ids = [...new Set(results.flatMap(r => Object.keys(r.unlockAt || {})))];
ids.sort((a, b) => (median(results.map(r => r.unlockAt?.[a])) ?? 1e12) - (median(results.map(r => r.unlockAt?.[b])) ?? 1e12));
L.push(`| Freischaltung | ${STRATS.join(' | ')} |`, '|' + '---|'.repeat(1 + STRATS.length));
for (const id of ids) L.push(`| ${id} | ${STRATS.map(st => cell(by(st), r => r.unlockAt?.[id])).join(' | ')} |`);
L.push('');

// Runde 17 „Takt“: Wie gleichmäßig kommen neue Dinge? Lücken zwischen zwei Freischaltungen (Median je Spielweise)
// und wie viele in jedem Zeitabschnitt kommen. Ziel: ruhiges Early, nie stundenlang nichts Neues.
L.push('## Takt (neue Dinge je Zeitabschnitt)', '');
const BUCKETS = [0, 600, 1800, 3600, 7200, 10800, 14400, 18000, 21600, 28800];
const bname = (i: number) => `${h(BUCKETS[i])}–${h(BUCKETS[i + 1])}`;
L.push(`| Spielweise | ${BUCKETS.slice(0, -1).map((_, i) => bname(i)).join(' | ')} | größte Lücke |`, '|' + '---|'.repeat(BUCKETS.length + 1));
for (const st of STRATS) {
  const rs = by(st);
  if (!rs.length) continue;
  const times = ids.map(id => median(rs.map(r => r.unlockAt?.[id]))).filter((x): x is number => x !== undefined).sort((a, b) => a - b);
  const counts = BUCKETS.slice(0, -1).map((b, i) => times.filter(x => x >= b && x < BUCKETS[i + 1]).length);
  const kern = median(rs.map(r => r.kernAt[0]));
  const pts = [0, ...times, ...(kern ? [kern] : [])].sort((a, b) => a - b);
  let gap = 0, gapAt = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i] - pts[i - 1] > gap) { gap = pts[i] - pts[i - 1]; gapAt = pts[i - 1]; }
  L.push(`| ${st} | ${counts.join(' | ')} | ${h(gap)} ab ${h(gapAt)} |`);
}
L.push('', 'Tiefe nach Spielzeit (Median):', '');
const DD = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140];
L.push(`| Spielweise | ${DD.map(d => d + ' m').join(' | ')} |`, '|' + '---|'.repeat(DD.length + 1));
for (const st of STRATS) { const rs = by(st); if (rs.length) L.push(`| ${st} | ${DD.map(d => cell(rs, r => r.depthAt[d])).join(' | ')} |`); }
L.push('');

if (results.some(r => r.kernAt.length > 1)) { // mit --weiter: alle Kernbrüche je Lauf (Lauf 2, 3 …; ab dem 5. ist der Weltenbruch möglich)
  const nK = Math.max(...results.map(r => r.kernAt.length));
  L.push('## Kernbrüche je Lauf (Zeitpunkt, Dauer des Laufs davor)', '', `| Lauf | ${Array.from({ length: nK }, (_, i) => `${i + 1}. KB`).join(' | ')} |`, '|' + '---|'.repeat(nK + 1));
  for (const r of results) L.push(`| ${r.strat}#${r.seed} | ${Array.from({ length: nK }, (_, i) => r.kernAt[i] === undefined ? '–' : `${h(r.kernAt[i])}${i ? ` (+${h(r.kernAt[i] - r.kernAt[i - 1])})` : ''}`).join(' | ')} |`);
  L.push('');
}
writeFileSync(OUT.replace(/\.md$/, '') + '.json', JSON.stringify(results));
const stucks = results.flatMap(r => r.stucks.map(s => ({ ...s, who: `${r.strat}#${r.seed}` })));
L.push('## Wände (Stillstand ≥ 30 min)', '', ...(stucks.length ? stucks.slice(0, 30).map(s => `- **${s.who}** nach ${h(s.at)}: ${s.min} min fest bei ${s.depth} m, bestes Upgrade ${s.best}. Tipp: „${s.hint}“`) : ['- keine']), '');
const bugs = results.flatMap(r => r.bugs.map(b => `${r.strat}#${r.seed}: ${b}`)).concat(fails);
L.push('## Bugs', '', ...(bugs.length ? bugs.map(b => `- ${b}`) : ['- keine gefunden']), '');
writeFileSync(OUT, L.join('\n') + '\n');
console.log(L.join('\n'));
