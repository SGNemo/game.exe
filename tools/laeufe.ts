// Gemeinsames Werkzeug für szenario.ts und turbo.ts (Runde 47): viele Bot-Läufe parallel starten und alten Code
// in einem eigenen Arbeitsbaum danebenstellen. Der Bot wird einmal je Code-Stand zu einer Datei gebaut (spart je Lauf
// das erneute Übersetzen aller Quelldateien); klappt das nicht, läuft er wie früher direkt über tsx.
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './szenario-cache';

/** Baut tools/bot.ts aus `root` zu einer Datei. Gibt die node-Argumente zum Starten zurück und räumt am Ende auf. */
export async function baueBot(root = ROOT): Promise<string[]> {
  const out = join(root, 'tools', `bot.gebaut-${process.pid}.mjs`); // im Ordner tools/, damit Pfade relativ zum Projekt stimmen
  try {
    const { build } = await import('esbuild');
    await build({ entryPoints: [join(root, 'tools', 'bot.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node20', packages: 'external', outfile: out, logLevel: 'silent' });
    process.on('exit', () => rmSync(out, { force: true }));
    return [out];
  } catch {
    rmSync(out, { force: true });
    return ['--import', 'tsx', join(root, 'tools', 'bot.ts')];
  }
}

export interface Auftrag { name: string; args: string[] }

/** Führt alle Aufträge aus (höchstens `par` gleichzeitig). Ergebnis in der Reihenfolge der Aufträge, bei Fehlern undefined. */
export async function laufe<T>(bot: string[], jobs: Auftrag[], o: { root?: string; par: number; label?: string; env?: Record<string, string>; log?: (m: string) => void }): Promise<{ res: (T | undefined)[]; fails: string[] }> {
  const res: (T | undefined)[] = jobs.map(() => undefined), fails: string[] = [];
  const t0 = Date.now(), lab = o.label ? o.label + ': ' : '';
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(o.par, jobs.length) }, async () => {
    while (next < jobs.length) {
      const n = next++, j = jobs[n];
      await new Promise<void>(fertig => {
        const p = spawn(process.execPath, [...bot, ...j.args, '--json'], { cwd: o.root ?? ROOT, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...o.env } });
        let out = '', err = '';
        p.stdout.on('data', d => (out += d));
        p.stderr.on('data', d => (err += d));
        p.on('close', code => {
          const line = out.split('\n').find(l => l.startsWith('BOTJSON '));
          if (line) res[n] = JSON.parse(line.slice(8)) as T;
          else fails.push(`${j.name}: Exit ${code} ${err.split('\n').slice(0, 5).join(' | ')}`);
          o.log?.(`  ${lab}${j.name} fertig (${++done}/${jobs.length}, ${Math.round((Date.now() - t0) / 1000)} s)`);
          fertig();
        });
      });
    }
  }));
  return { res, fails };
}

/**
 * Alter Code in einem eigenen Arbeitsbaum. Die Mess-Werkzeuge (Bot, Szenarien) kommen vom neuen Stand, damit beide
 * Seiten gleich messen. `weg()` räumt wieder auf.
 */
export function altBaum(ref: string): { root: string; weg: () => void } {
  const root = mkdtempSync(join(tmpdir(), 'kb-alt-'));
  execFileSync('git', ['worktree', 'add', '--detach', root, ref], { cwd: ROOT, stdio: 'ignore' });
  for (const f of ['tools/bot.ts', 'tools/szenario-cache.ts', 'src/data/scenarios.ts', 'src/world/autoplay.ts']) if (existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(root, f));
  // ältere Stände hatten versehentlich einen node_modules-Link im Repo: vorher weg damit
  rmSync(join(root, 'node_modules'), { force: true });
  symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'));
  return { root, weg: () => { try { execFileSync('git', ['worktree', 'remove', '--force', root], { cwd: ROOT, stdio: 'ignore' }); } catch { rmSync(root, { recursive: true, force: true }); } } };
}

/** `--probe=HPZ=1.1,OREEXP=0.6` → Umgebung nur für die neue Seite (Bot-Schalter STEP, OVERCAP, HPZ …; `;` trennt, wenn der Wert selbst Kommas hat). */
export function probeEnv(v: string): Record<string, string> {
  return Object.fromEntries(v.split(v.includes(';') ? ';' : /,(?=[A-Z]+=)/).filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }));
}
