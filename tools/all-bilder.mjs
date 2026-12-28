// All-Bilder (Runde 36): fotografiert das Sternen-All über der Oberwelt in mehreren Höhen und mit wenigen/allen Sternen.
// npm run build && node tools/all-bilder.mjs --out=<ordner> [--dist=dist] [--placed=12,56]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIST = resolve(arg('dist', 'dist')), OUT = resolve(arg('out', 'all-bilder'));
const W = Number(arg('w', 1600)), H = Number(arg('h', 900));
const PLACED = arg('placed', '12,56').split(',').map(Number);
// Ansichten: Name, Kamera-Mitte y (Welt), Zoom
const VIEWS = [['a_uebergang', -500, 3], ['b_nebel', -800, 3], ['c_oben', -1100, 3], ['d_nah_oben', -1300, 5], ['e_nah_mitte', -1000, 5], ['f_weit', -900, 1.4]];
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const version = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8')).version;
const browser = await chromium.launch();
for (const placed of PLACED) {
  const save = JSON.parse(readFileSync('src/data/menudemo.json', 'utf8')); save.lastSave = Date.now();
  save.cosmos.placed = placed; delete save.cosmos.lit;
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.addInitScript(([sv, ver]) => {
    localStorage.clear(); localStorage.setItem('kb-spiel', 'gross'); localStorage.setItem('kruemelbruch-save', sv); localStorage.setItem('kb-seen-version', ver);
    localStorage.setItem('kb-tips', '0'); localStorage.setItem('kb-cinema', '0'); localStorage.setItem('kb-cam-tour', '0');
  }, [JSON.stringify(save), version]);
  page.on('pageerror', e => console.error('Seitenfehler:', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?intro=0&oberwelt=5&biom=0`);
  await page.click('[data-a="continue"]', { timeout: 30000 });
  await page.waitForFunction(() => !!window.game, null, { timeout: 30000 });
  await page.waitForTimeout(2000);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  await page.addStyleTag({ content: '#hud,#topright,#camctl,#drop,#side,#panel,#lane,#debugpanel,#overlay,.tip{display:none!important}' });
  await page.evaluate(() => window.game.weather?.set?.('klar'));
  for (const [name, y, z] of VIEWS) {
    await page.mouse.move(100 + Math.random() * 50, 100); // gilt als Eingabe: kein Kino-/Abwesenheits-Modus
    await page.evaluate(([y, z]) => { const g = window.game; g.timeScale = 1; g.zoomTo(0, y, z); }, [y, z]);
    await page.waitForTimeout(2500);
    const open = await page.evaluate(() => [...document.querySelectorAll('.modal,.overlay,[class*=modal]')].filter(e => e.offsetParent && getComputedStyle(e).display !== 'none').map(e => e.id || e.className).join(','));
    if (open) console.log('offen:', open);
    await page.evaluate(() => { const g = window.game; g.time = ((0.2 - 0.36 + 2) % 1) * 600 + 600 * 7; });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, `sterne${placed}_${name}.png`) });
    console.log('bild', placed, name, await page.evaluate(() => [Math.round(window.game.camY), window.game.zoom.toFixed(2), window.game.ambience.darkA?.toFixed(2), window.game.sky.day?.toFixed(2), window.game.time.toFixed(1)].join(' ')));
  }
  await page.close();
}
await browser.close(); server.close();
