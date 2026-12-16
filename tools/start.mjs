// Startet das Spiel mit einem Befehl: installiert bei Bedarf alles Nötige und öffnet den Browser.
// Aufruf: `npm start` oder Doppelklick auf Spiel-starten.bat (Windows) / spiel-starten.command (Mac).
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const npm = win ? 'npm.cmd' : 'npm';

const [major] = process.versions.node.split('.').map(Number);
if (major < 20) {
  console.error(`\nNode.js ${process.versions.node} ist zu alt. Bitte Node.js 20 oder neuer von https://nodejs.org installieren.\n`);
  process.exit(1);
}

// Installieren, wenn node_modules fehlt oder package-lock.json neuer ist als die letzte Installation
const marker = join(root, 'node_modules', '.package-lock.json');
const lock = join(root, 'package-lock.json');
const stale = !existsSync(marker) || (existsSync(lock) && statSync(lock).mtimeMs > statSync(marker).mtimeMs);
if (stale) {
  console.log('\nErster Start oder Update: installiere Bausteine (dauert einmalig ca. 1 Minute) ...\n');
  const r = spawnSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: root, stdio: 'inherit', shell: win });
  if (r.status !== 0) {
    console.error('\nInstallation fehlgeschlagen. Ist das Internet an? Fehlertext oben an Claude schicken.\n');
    process.exit(r.status ?? 1);
  }
}

console.log('\nKrümelbruch startet ... Der Browser öffnet sich gleich (http://localhost:5173).');
console.log('Zum Beenden dieses Fenster schließen oder Strg+C drücken.\n');
const vite = spawn(npm, ['run', 'dev', '--', '--open'], { cwd: root, stdio: 'inherit', shell: win });
vite.on('exit', code => process.exit(code ?? 0));
