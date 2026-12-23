// npm run texte                    Stand der Übersetzung je Datei, tote Schlüssel
// npm run texte -- src/ui/menu.ts  fehlende Texte dieser Dateien (als JSON-Schlüssel zum Übersetzen)
import { readdirSync, readFileSync } from 'node:fs';
import { findTexts, loadDict } from './i18n-core.mjs';

const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.ts') ? [d + '/' + e.name] : []);
const dict = loadDict();
const args = process.argv.slice(2);
/** Sieht das wie ein Anzeige-Text aus (und nicht wie Kennung, CSS, Shader)? */
const isText = k => {
  const p = k.replace(/<[^>]*>|&\w+;|\{\d+\}/g, ' ').trim();
  return /[äöüßÄÖÜ]|\b[A-ZÄÖÜ][a-zäöüß]{2,}|[a-zäöü]{3,} [a-zäöü]{2,}|\b(noch|mit|ab|bis|und|von|alle|je|mehr|gerade|neu|voll|fertig|bald|frei|An)\b/.test(p) && !/[;{]\s*[\w-]+:|gl_|vec\d|^#|^\.|^[a-z]+[A-Z]\w*$|^(Key|Arrow|Escape|Enter|Tab)/.test(p);
};
const words = k => k.replace(/<[^>]*>|\{\d+\}/g, ' ').split(/\s+/).filter(w => /[a-zäöü]{2}/i.test(w)).length;

/** Schlüssel, die schon dran waren (jeder Text zählt einmal). */
const used = new Set(), seen = new Set(), rows = [];
let N = 0, W = 0, D = 0, DW = 0;
for (const f of walk('src')) {
  if (args.length && !args.includes(f)) continue;
  const base = f.split('/').pop();
  if (f.startsWith("src/lang") || f === "src/ui/langpick.ts" || /debug|scenarios|gpulight/.test(f)) continue;
  let n = 0, d = 0; const miss = [];
  for (const { key } of findTexts(f, readFileSync(f, 'utf8'))) {
    const k = base + '|' + key in dict ? base + '|' + key : key;
    if (k in dict) used.add(k); else if (!isText(key)) continue;
    if (seen.has(k)) continue;
    seen.add(k); n++; N++; W += words(key);
    if (k in dict) { d++; D++; DW += words(key); } else miss.push(key);
  }
  if (n) rows.push([f, n, d]);
  if (args.length) console.log(`// ${f}\n` + miss.map(k => JSON.stringify(k)).join('\n'));
}
// index.html und Kennungen, die erst bei der Anzeige über __T() laufen (z. B. Karten-Art)
const html = readFileSync('index.html', 'utf8') + walk('src/data').map(f => readFileSync(f, 'utf8')).join('');
if (!args.length) {
  for (const [f, n, d] of rows.sort((a, b) => (b[1] - b[2]) - (a[1] - a[2])).slice(0, 40)) console.log(`${String(d).padStart(4)} / ${String(n).padEnd(4)} ${f}`);
  console.log(`\nÜbersetzt: ${D} von ${N} Texten (${Math.round(D / N * 100)} %), ${DW} von ${W} Wörtern.`);
  const dead = Object.keys(dict).filter(k => !used.has(k) && !html.includes(k));
  if (dead.length) console.log(`\nTote Schlüssel (deutscher Text hat sich geändert, Schlüssel anpassen):\n` + dead.map(k => '  ' + JSON.stringify(k)).join('\n'));
}
