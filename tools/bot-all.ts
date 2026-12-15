// Lässt alle Bot-Spielweisen (tools/bot.ts) parallel laufen und schreibt einen Bericht:
// Spielzeit bis zu Tiefen, Kernbrüchen und 25/50/75/100 %, Stillstände (Hardstuck) und Bugs.
// Aufruf: npx tsx tools/bot-all.ts [Stunden=30] [Seeds=2] [--strats=klug,faul] [--out=tools/bot-report.md] [--dt=0.2 = Turbo-Schritte]
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';

const pos = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = (k: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const HOURS = Number(pos[0] || 30);
const SEEDS = Number(pos[1] || 2);
const STRATS = (opt('strats') || 'klug,billig,zufall,geizig,faul,ahnungslos,nurkruemel,nurplinko,klicker,nopacks,pendler,oft,feierabend').split(',');
const OUT = opt('out') || 'tools/bot-report.md';
const PAR = Number(opt('par') || Math.max(1, cpus().length));

interface Res {
  strat: string; seed: number; hours: number;
  depthAt: Record<string, number>; pctAt: Record<string, number>; kernAt: number[];
  stucks: { at: number; min: number; depth: number; layer: number; hardShare: number; hint: string; best: string }[];
  maxStallMin: number; bugs: string[]; final: any; speed: number; activeAt?: Record<string, number>; active?: number;
}

const jobs = STRATS.flatMap(st => Array.from({ length: SEEDS }, (_, i) => ({ st, seed: i + 1 })));
const results: Res[] = [];
const fails: string[] = [];
const t0 = Date.now();

function run(job: { st: string; seed: number }): Promise<void> {
  return new Promise(done => {
    const p = spawn('npx', ['tsx', 'tools/bot.ts', `--strat=${job.st}`, `--hours=${HOURS}`, `--seed=${job.seed}`, '--json', ...(opt('dt') ? [`--dt=${opt('dt')}`] : [])], { stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
    let out = '', err = '';
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (err += d));
    p.on('close', code => {
      const line = out.split('\n').find(l => l.startsWith('BOTJSON '));
      if (line) results.push(JSON.parse(line.slice(8)));
      else fails.push(`${job.st}#${job.seed}: Exit ${code} ${err.split('\n').slice(0, 5).join(' | ')}`);
      process.stderr.write(`fertig: ${job.st} #${job.seed} (${results.length + fails.length}/${jobs.length}, ${Math.round((Date.now() - t0) / 1000)} s)\n`);
      done();
    });
  });
}

const queue = [...jobs];
await Promise.all(Array.from({ length: Math.min(PAR, jobs.length) }, async () => { for (let j = queue.shift(); j; j = queue.shift()) await run(j); }));

// ---------- Bericht ----------
const h = (sec?: number) => (sec === undefined ? '–' : sec < 3600 ? `${Math.round(sec / 60)} min` : `${(sec / 3600).toFixed(1)} h`);
const median = (xs: number[]) => { const a = xs.filter(x => x !== undefined).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : undefined; };
const by = (st: string) => results.filter(r => r.strat === st);
const L: string[] = [];
L.push(`# Bot-Bericht`, '', `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${HOURS} h Spielzeit je Lauf · ${SEEDS} Läufe je Spielweise · Werte: Median`, '');
L.push('| Spielweise | 40 m | 140 m (Kern) | 1. Kernbruch | davon aktiv | 25 % | 50 % | 75 % | 100 % | Ende % | Kernbrüche | längster Stillstand | Hardstuck | Bugs |');
L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const st of STRATS) {
  const rs = by(st);
  if (!rs.length) { L.push(`| ${st} | (kein Ergebnis) |||||||||||| |`); continue; }
  const m = (f: (r: Res) => number | undefined) => median(rs.map(f) as number[]);
  const pctAt = (p: number) => { const v = rs.map(r => r.pctAt[p]); return v.some(x => x === undefined) ? (v.every(x => x === undefined) ? '–' : `${h(median(v as number[]))} (${v.filter(x => x !== undefined).length}/${rs.length})`) : h(median(v)); };
  L.push(`| ${st} | ${h(m(r => r.depthAt[40]))} | ${h(m(r => r.depthAt[140]))} | ${h(m(r => r.kernAt[0]))} | ${h(m(r => r.activeAt?.k1))} | ${pctAt(25)} | ${pctAt(50)} | ${pctAt(75)} | ${pctAt(100)} | ${m(r => r.final.pct)} % | ${m(r => r.final.kern)} | ${Math.round(Math.max(...rs.map(r => r.maxStallMin)))} min | ${rs.reduce((a, r) => a + r.stucks.length, 0)} | ${rs.reduce((a, r) => a + r.bugs.length, 0)} |`);
}
L.push('', '„(2/3)“ heißt: nur 2 von 3 Läufen haben die Stufe in der Zeit erreicht.', '');
const allStuck = results.flatMap(r => r.stucks.map(s => ({ ...s, who: `${r.strat}#${r.seed}` })));
if (allStuck.length) {
  L.push('## Stillstände (Hardstuck)', '');
  for (const s of allStuck.slice(0, 40)) L.push(`- **${s.who}** nach ${h(s.at)}: ${s.min} min ohne neue Tiefe bei ${s.depth} m (Ebene ${s.layer + 1}), ${Math.round(s.hardShare * 100)} % zu hart, bestes Upgrade ${s.best}. Tipp: „${s.hint}“`);
  L.push('');
}
const allBugs = results.flatMap(r => r.bugs.map(b => `${r.strat}#${r.seed}: ${b}`)).concat(fails);
L.push('## Bugs', '', ...(allBugs.length ? allBugs.map(b => `- ${b}`) : ['- keine gefunden']), '');
L.push('## Fortschritt am Ende (Teile in %)', '', '| Lauf | Tiefe | Kernbrüche | Kern-Baum | Karten | Fundstücke | Tiergarten | Erfolge | Level | gesamt |', '|---|---|---|---|---|---|---|---|---|---|');
for (const r of results.sort((a, b) => a.strat.localeCompare(b.strat) || a.seed - b.seed)) {
  const p = r.final.parts || {};
  L.push(`| ${r.strat}#${r.seed} | ${p.depth} | ${p.kern} | ${p.kerntree} | ${p.cards} | ${p.relics} | ${p.zoo} | ${p.ach} | ${p.level} | ${r.final.pct} (${h(r.final.t)}) |`);
}
L.push('', `Rechenzeit ${Math.round((Date.now() - t0) / 1000)} s, Bot läuft ca. ${median(results.map(r => r.speed))}× schneller als echt.`);
writeFileSync(OUT, L.join('\n') + '\n');
console.log(L.join('\n'));
