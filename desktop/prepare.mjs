// Kopiert das fertig gebaute Browser-Spiel (../dist) nach ./app und übernimmt die Versionsnummer.
// Vorher im Hauptordner `npm run build` ausführen.
import { cpSync, existsSync, rmSync, readFileSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const app = new URL('./app/', import.meta.url);
if (!existsSync(new URL('index.html', dist))) {
  console.error('../dist/index.html fehlt. Erst im Hauptordner "npm run build" ausführen.');
  process.exit(1);
}
rmSync(app, { recursive: true, force: true });
cpSync(dist, app, { recursive: true });
rmSync(new URL('_headers', app), { force: true }); // nur für Cloudflare
const { adresse } = JSON.parse(readFileSync(new URL('./ablage.json', import.meta.url), 'utf8'));
rmSync(new URL('.' + new URL(adresse).pathname, app), { recursive: true, force: true }); // Update-Paket für die Website
rmSync(new URL('README.md', app), { force: true }); // Sprite-Übersicht, im Spiel unnötig

const root = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const pkgUrl = new URL('./package.json', import.meta.url);
const pkg = JSON.parse(readFileSync(pkgUrl, 'utf8'));
if (pkg.version !== root.version) {
  pkg.version = root.version;
  writeFileSync(pkgUrl, JSON.stringify(pkg, null, 2) + '\n');
}
console.log(`Spiel ${root.version} nach desktop/app kopiert.`);
