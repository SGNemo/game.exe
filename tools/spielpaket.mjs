// Legt nach dem Build das kleine Update-Paket für die Desktop-Version ab (läuft in `npm run build`, siehe desktop/spielpaket.cjs):
// - dist/<geheimer Pfad>/  stand.json + Paket: so liefert es die Website heute mit aus.
// - dist-ablage/           nur dieses Paket und die Abschiedsseite (desktop/umzug.html). Soll das Spiel von der Website
//                          verschwinden, zeigt wrangler.jsonc auf diesen Ordner statt auf dist.
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { pack, sha512 } = createRequire(import.meta.url)('../desktop/spielpaket.cjs');
const ablage = JSON.parse(readFileSync(join(root, 'desktop/ablage.json'), 'utf8'));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const pfad = new URL(ablage.adresse).pathname.replaceAll('/', '');
const dist = join(root, 'dist'), nur = join(root, 'dist-ablage');
const MAX = 25 * 1024 * 1024; // größte Datei, die Cloudflare annimmt

const names = readdirSync(dist, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => join(e.parentPath, e.name).slice(dist.length + 1).replaceAll('\\', '/'))
  .filter((n) => n !== '_headers' && n !== 'README.md' && !n.startsWith(pfad + '/')
    && !n.startsWith('songs/')).sort(); // Songs sind zu groß fürs Paket und liegen einzeln daneben (src/songs/index.ts)
const buf = pack(names.map((name) => ({ name, data: readFileSync(join(dist, name)) })));
if (buf.length > MAX) throw new Error(`Update-Paket zu groß für Cloudflare: ${buf.length} Bytes`);

const datei = `spiel-${version}.bin`;
const out = join(dist, pfad);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
writeFileSync(join(out, datei), buf);
writeFileSync(join(out, 'stand.json'), JSON.stringify({ version, huelle: ablage.huelle, datei, sha512: sha512(buf), weiter: ablage.weiter, seite: ablage.seite }) + '\n');

rmSync(nur, { recursive: true, force: true });
mkdirSync(nur);
cpSync(out, join(nur, pfad), { recursive: true });
cpSync(join(dist, 'songs'), join(nur, 'songs'), { recursive: true });
cpSync(join(root, 'desktop/umzug.html'), join(nur, 'index.html'));
writeFileSync(join(nur, '_headers'), '/*\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex\n\n/songs/*\n  Access-Control-Allow-Origin: *\n');
console.log(`Update-Paket ${version}: ${names.length} Dateien, ${(buf.length / 1048576).toFixed(1)} MB`);
