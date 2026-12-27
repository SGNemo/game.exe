// npm run teststaende: Teststände Early/Mid/Late für die Knöpfe in der Testfassung neu erspielen (src/data/teststaende/, ~2 min).
// Ein Bot spielt das Hauptspiel („aktiv“) und speichert an jeder Stelle aus SLIM_SCENARIOS (src/data/scenarios.ts).
// Nicht jeder Lauf hält kurz vor dem 1. Kernbruch an: fehlt eine Stelle, nimmt das Skript die nächste Saat.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const IDS = ['slim-early', 'slim-mid', 'slim-kern', 'slim-late', 'slim-end'];
for (const saat of process.argv[2] ? [process.argv[2]] : [3, 1, 2, 4, 5, 6]) {
  const dir = mkdtempSync(join(tmpdir(), 'teststaende-'));
  spawnSync(process.execPath, ['--import', 'tsx', 'tools/bot.ts', '--strat=aktiv', '--hours=20', `--seed=${saat}`, '--dt=0.1', '--quiet', '--full', `--saveat=${IDS}`, `--savedir=${dir}`, '--stopsaved'],
    { env: { ...process.env, SCHLANK: '1' }, stdio: ['ignore', 'ignore', 'inherit'] });
  const datei = id => join(dir, `${id}-${saat}.json`);
  const fehlt = IDS.filter(id => !existsSync(datei(id)));
  if (fehlt.length) { console.log(`Saat ${saat}: ${fehlt.join(', ')} fehlt`); continue; }
  for (const id of IDS) copyFileSync(datei(id), `src/data/teststaende/${id}.json`);
  console.log(`Fertig (Saat ${saat}). Jetzt npm test und die Texte in src/data/teststand.ts prüfen.`);
  process.exit(0);
}
process.exit(1);
