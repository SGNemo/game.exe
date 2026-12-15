// Zwischenspeicher der Test-Szenarien (src/data/scenarios.ts). Ein Szenario-Spielstand gehört immer zu genau
// diesem Spiel-Code: der Ordner heißt nach einem Fingerabdruck aller Dateien unter src/ (+ Bot). Ändert jemand
// Zahlen oder Code, entsteht ein neuer Ordner und die Szenarien werden beim nächsten Mal frisch erspielt.
// Erzeugen: ein Bot-Lauf je Saat speichert unterwegs alle Szenarien (tools/bot.ts --saveat=alle --savedir=…).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawn } from 'node:child_process';

export const ROOT = new URL('..', import.meta.url).pathname;
export const CACHE = join(ROOT, 'tools', 'szenarien');

function walk(dir: string, out: string[]) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|json)$/.test(n) && !n.includes('menudemo')) out.push(p);
  }
}

/** Fingerabdruck des Spiel-Codes (alles unter src/ ohne Schau-Spielstand, dazu der Bot). */
export function codeHash(root = ROOT): string {
  const files: string[] = [];
  walk(join(root, 'src'), files);
  files.push(join(root, 'tools', 'bot.ts'));
  files.sort();
  const h = createHash('sha1');
  for (const f of files) { h.update(relative(root, f)); h.update(readFileSync(f)); }
  return h.digest('hex').slice(0, 10);
}

export function scenarioDir(hash = codeHash()) { return join(CACHE, hash); }
export function scenarioFile(id: string, seed: number, hash = codeHash()) { return join(scenarioDir(hash), `${id}-${seed}.json`); }

/** Alte Zwischenspeicher aufräumen (die neuesten `keep` bleiben). */
export function pruneCache(keep = 4) {
  if (!existsSync(CACHE)) return;
  const dirs = readdirSync(CACHE).map(n => join(CACHE, n)).filter(p => statSync(p).isDirectory()).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  for (const d of dirs.slice(keep)) rmSync(d, { recursive: true, force: true });
}

/**
 * Erspielt fehlende Szenarien: ein Bot-Lauf je Saat (parallel), der alle gewünschten Stellen nacheinander speichert.
 * `root` = Ordner mit dem Spiel-Code (für den Vergleich alt gegen neu ein anderer Arbeitsbaum).
 */
export async function buildScenarios(ids: string[], seeds: number[], opts: { root?: string; hash?: string; strat?: string; par?: number; log?: (m: string) => void } = {}): Promise<void> {
  const root = opts.root ?? ROOT, hash = opts.hash ?? codeHash(root);
  const dir = join(CACHE, hash);
  mkdirSync(dir, { recursive: true });
  const { SCENARIO_BY_ID } = await import('../src/data/scenarios');
  const todo = seeds.filter(sd => ids.some(id => !existsSync(join(dir, `${id}-${sd}.json`)) && !existsSync(join(dir, `${id}-${sd}.miss`))));
  if (!todo.length) return;
  const hours = Math.max(...ids.map(id => SCENARIO_BY_ID[id]?.maxHours ?? 10));
  const par = opts.par ?? 4;
  const queue = [...todo];
  const t0 = Date.now();
  opts.log?.(`Szenarien erspielen: ${ids.join(', ')} · Saaten ${todo.join(', ')} · bis ${hours} h Spielzeit (einmalig, danach zwischengespeichert)`);
  await Promise.all(Array.from({ length: Math.min(par, queue.length) }, async () => {
    for (let sd = queue.shift(); sd !== undefined; sd = queue.shift()) {
      await new Promise<void>(done => {
        const args = ['--import', 'tsx', join(root, 'tools', 'bot.ts'), `--strat=${opts.strat ?? 'klug'}`, `--hours=${hours}`, `--seed=${sd}`, '--dt=0.2', '--quiet', `--saveat=${ids.join(',')}`, `--savedir=${dir}`, '--stopsaved'];
        const p = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] });
        let err = '';
        p.stderr.on('data', d => (err += d));
        p.on('close', code => {
          if (code) opts.log?.(`  Saat ${sd}: Fehler ${code} ${err.split('\n').slice(0, 3).join(' | ')}`);
          // nicht erreichte Szenarien merken (sonst würde jeder Aufruf neu spielen)
          for (const id of ids) { const f = join(dir, `${id}-${sd}.json`); if (!existsSync(f)) writeFileSync(join(dir, `${id}-${sd}.miss`), 'nicht erreicht\n'); }
          opts.log?.(`  Saat ${sd} fertig (${Math.round((Date.now() - t0) / 1000)} s)`);
          if (root === ROOT) writeIndex(hash);
          done();
        });
      });
    }
  }));
}

/** Liste der fertigen Szenario-Spielstände für das Test-Menü im Browser (lädt sie über den Entwicklungsserver). */
export function writeIndex(hash = codeHash()) {
  const dir = scenarioDir(hash);
  if (!existsSync(dir)) return;
  const files = readdirSync(dir).filter(n => n.endsWith('.json'));
  writeFileSync(join(CACHE, 'index.json'), JSON.stringify({ hash, files, at: new Date().toISOString() }, null, 1));
}
