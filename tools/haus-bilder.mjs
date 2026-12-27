// Runde 50: Bilder vom Blick in die Wohnhäuser.  npm run build && node tools/haus-bilder.mjs --out=<ordner> [--haus=0,2 --stil=0,4 --zeit=tag,nacht]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIST = resolve(arg('dist', 'dist')), OUT = resolve(arg('out', 'haus-bilder'));
const W = Number(arg('w', 1600)), H = Number(arg('h', 900));
const ALL = { tag: 0.7, abend: 0.89, nacht: 0.2, morgen: 0.47 };
const TIMES = Object.entries(ALL).filter(([k]) => arg('zeit', '') === '' || arg('zeit', '').split(',').includes(k));
const HAUS = arg('haus', '0').split(',').map(Number), STIL = arg('stil', '').split(',').filter(Boolean).map(Number);
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const save = JSON.parse(readFileSync(arg('stand', 'src/data/menudemo.json'), 'utf8')); save.lastSave = Date.now();
const version = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8')).version;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.addInitScript(([sv, ver]) => {
  localStorage.clear(); localStorage.setItem('kb-spiel', 'gross'); localStorage.setItem('kruemelbruch-save', sv); localStorage.setItem('kb-seen-version', ver);
  localStorage.setItem('kb-tips', '0'); localStorage.setItem('kb-cinema', '0'); localStorage.setItem('kb-cam-tour', '0'); localStorage.setItem('kb-boon-auto', '1');
}, [JSON.stringify(save), version]);
page.on('pageerror', e => console.error('Seitenfehler:', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/?intro=0&debug${arg('q', '') ? '&' + arg('q', '') : ''}`);
await page.click('[data-a="continue"]', { timeout: 30000 });
await page.waitForFunction(() => !!window.game, null, { timeout: 30000 });
await page.waitForTimeout(2000);
for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
await page.addStyleTag({ content: '#debugpanel,.tip,#lane{display:none!important}' });
console.log(await page.evaluate(() => JSON.stringify(window.game.village.props.filter(p => p.kind.startsWith('house_')).map(p => [p.n, p.kind, p.floors, p.tier]))));
for (const n of HAUS) for (const st of (STIL.length ? STIL : [-1])) {
  if (st >= 0) await page.evaluate(([n, st]) => window.game.village.setStyle(n, st), [n, st]);
  await page.waitForTimeout(300);
  for (const [name, p] of TIMES) {
    await page.evaluate(p => { const g = window.game; g.timeScale = 1e-6; g.time = ((p - 0.36 + 2) % 1) * 600 + 600 * 7; }, p);
    await page.evaluate(() => { for (const b of document.querySelectorAll('.modal.open .close, .modal:not(.hidden) .close')) b.click(); });
    await page.evaluate(n => window.game.onHouseView(n), n);
    await page.waitForTimeout(1600);
    await page.screenshot({ path: join(OUT, `haus${n}_stil${st}_${name}.png`) });
    console.log('bild', n, st, name);
    await page.evaluate(() => document.querySelector('.hb-close')?.click());
    await page.waitForTimeout(900);
  }
}
await browser.close(); server.close();
