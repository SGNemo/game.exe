// Dorf-Bilder (Runde 28): Dorf am Abend/Nacht.  node tools/dorf-bilder.mjs --out=<ordner> [--x=0 --y=-40 --z=3]
// und auf Wunsch in mehreren Biomen.  npm run build && node tools/himmel-bilder.mjs --out=<ordner> [--biome=0,3] [--stufe=5] [--dist=dist]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIST = resolve(arg('dist', 'dist')), OUT = resolve(arg('out', 'himmel-bilder'));
const W = Number(arg('w', 1600)), H = Number(arg('h', 900));
const ZY = Number(arg('y', -40)), ZOOM = Number(arg('z', 3)); const ZX = Number(arg('x', 0));
const BIOME = arg('biome', '0').split(',').map(Number), STUFE = Number(arg('stufe', 5));
// Stellen im Tag (0..1, siehe world/sky.ts dayPhase)
const ALL = { '0_tag': 0.7, '1_abend': 0.89, '2_daemmerung': 0.93, '3_nacht': 0.2 };
const TIMES = Object.fromEntries(Object.entries(ALL).filter(([k]) => arg('zeit', '') === '' || arg('zeit', '').split(',').some(z => k.includes(z))));
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const save = JSON.parse(readFileSync('src/data/menudemo.json', 'utf8')); save.lastSave = Date.now();
const version = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8')).version;
const browser = await chromium.launch();
for (const bi of BIOME) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.addInitScript(([sv, ver]) => {
    localStorage.clear(); localStorage.setItem('kb-spiel', 'gross'); localStorage.setItem('kruemelbruch-save', sv); localStorage.setItem('kb-seen-version', ver);
    localStorage.setItem('kb-tips', '0'); localStorage.setItem('kb-cinema', '0'); localStorage.setItem('kb-cam-tour', '0');
  }, [JSON.stringify(save), version]);
  page.on('pageerror', e => console.error('Seitenfehler:', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?intro=0&oberwelt=${STUFE}&biom=${bi}${arg('q', '') ? '&' + arg('q', '') : ''}`);
  await page.click('[data-a="continue"]', { timeout: 30000 });
  await page.waitForFunction(() => !!window.game, null, { timeout: 30000 });
  await page.waitForTimeout(2000);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  await page.addStyleTag({ content: '#hud,#topright,#camctl,#drop,#side,#panel,#lane,#debugpanel,.tip{display:none!important}' });
  await page.evaluate(([Z_Y, Z, ZX_, SEL_]) => { const g = window.game; g.weather?.set?.('klar'); if (SEL_) g.village.picked = { kind: SEL_ }; g.zoomTo(ZX_, -64 - Z_Y, Z); }, [ZY, ZOOM, ZX, arg('waehle', '')]);
  await page.waitForTimeout(2500);
  for (const [name, p] of Object.entries(TIMES)) {
    await page.evaluate(p => { const g = window.game; g.timeScale = 1e-6; g.time = ((p - 0.36 + 2) % 1) * 600 + 600 * 7; }, p);
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(OUT, `dorf${bi}_x${ZX}_${name}.png`) });
    console.log('bild', bi, name);
  }
  await page.close();
}
await browser.close(); server.close();
