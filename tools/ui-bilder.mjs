// UI-Bilder (Runde 25): lädt einen Spielstand und fotografiert HUD, Leiste und alle wichtigen Fenster.
//   npm run build && node tools/ui-bilder.mjs --out=<ordner> [--w=2560 --h=1440] [--stand=src/data/menudemo.json] [--dist=dist]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DIST = resolve(arg('dist', 'dist')), OUT = resolve(arg('out', 'ui-bilder'));
const W = Number(arg('w', 2560)), H = Number(arg('h', 1440));
const STAND = arg('stand', 'src/data/menudemo.json');
const ONLY = arg('nur', '');
const SCROLL = Number(arg('scroll', 0)); // Fenster vor dem Bild so weit nach unten scrollen (px)
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/?intro=0`;
const roh = readFileSync(STAND);
const save = JSON.parse((STAND.endsWith('.gz') ? gunzipSync(roh) : roh).toString('utf8')); save.lastSave = Date.now();
const version = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8')).version;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.addInitScript(([sv, ver]) => {
  if (sessionStorage.getItem('kb-ui')) return; sessionStorage.setItem('kb-ui', '1');
  localStorage.clear(); localStorage.setItem('kb-spiel', 'gross'); localStorage.setItem('kruemelbruch-save', sv); localStorage.setItem('kb-seen-version', ver);
  localStorage.setItem('kb-tips', '0');
  localStorage.setItem('kb-boon-auto', '1'); // Boni und Themen von selbst wählen, sonst liegt deren Fenster über allen Bildern
  localStorage.setItem('kb-cinema', '0'); localStorage.setItem('kb-cam-tour', '0');
}, [JSON.stringify(save), version]);
page.on('pageerror', e => console.error('Seitenfehler:', e.message));
await page.goto(url);
await page.click('[data-a="continue"]', { timeout: 30000 });
await page.waitForFunction(() => !!window.game, null, { timeout: 30000 });
await page.waitForTimeout(2500);
const esc = async () => {
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  // Rubbellos-Bühne geht nicht mit Escape zu
  await page.evaluate(() => { const b = [...document.querySelectorAll('.sc-card button')].pop(); b?.click(); });
};
await esc();
await page.evaluate(() => { const d = document.querySelector('#debug, .debugpanel, #debugpanel'); if (d) d.style.display = 'none'; });
const shot = async (name) => { if (ONLY && !ONLY.split(',').includes(name)) return; if (SCROLL) await page.evaluate(y => { const p = document.getElementById('panel'); if (p) p.scrollTop = y; }, SCROLL); await page.waitForTimeout(700); await page.screenshot({ path: join(OUT, name + '.png') }); console.log('bild', name); };
const click = async (sel) => { const el = await page.$(sel); if (!el) { console.log('fehlt', sel); return false; } await el.click({ force: true }).catch(() => el.evaluate(e => e.click())); return true; };
await shot('00_start');
// Reiter der Leiste, je Bereich (Dorf / Mine / Plinko)
await page.evaluate(() => localStorage.setItem('kb-up-follow', '0'));
const areas = await page.$$eval('#uparea button', bs => bs.map((b, i) => (b.hidden ? -1 : i)).filter(i => i >= 0));
for (const a of areas.length ? areas : [-1]) {
  if (a >= 0) await page.evaluate(i => document.querySelectorAll('#uparea button')[i].click(), a);
  await page.waitForTimeout(200);
  const tabs = await page.$$eval('#uptabs button', bs => bs.map((b, i) => (b.offsetParent ? i : -1)).filter(i => i >= 0));
  for (const i of tabs.length ? tabs : [-1]) {
    if (i >= 0) await page.evaluate(i => document.querySelectorAll('#uptabs button')[i]?.click(), i);
    await shot(`01_reiter_${a}_${i}`);
  }
}
for (const [n, sel] of [['02_packs', '#btn-packs'], ['03_schaetze', '#btn-treasure'], ['04_ultra', '#btn-ultra'], ['05_kern', '#btn-kern'], ['06_einstellungen', '#btn-settings'], ['07_album', '#btn-album'], ['08_erfolge', '#btn-ach'], ['09_tages', '#btn-daily'], ['10_hilfe', '#btn-help'], ['11_lose', '#btn-rubbel'], ['14_verlauf', '#btn-log'], ['15_himmel', '#skybtn']]) {
  if (await click(sel)) { await shot(n); await esc(); }
}
// Gebäude-Blase im Dorf
await page.click('[data-view="village"]').catch(() => {});
await page.waitForTimeout(1500);
await page.evaluate(() => { const g = window.game; const p = g.village.props.find(q => q.kind === 'bakery') ?? g.village.props.find(q => q.kind !== 'shaft' && !q.kind.startsWith('house_') && g.village.info(q)); if (p) g.onBrowse(p); });
await shot('13_gebaeude');
await esc();
// Glücksrad und Musik-Box (über die Welt-Haken)
await page.evaluate(() => window.game.onWheel?.());
await shot('16_gluecksrad'); await esc();
await click('#btn-settings'); await page.waitForTimeout(300);
if (await click('#jukebox')) { await shot('17_musikbox'); }
await esc();
await page.evaluate(() => window.game.rewards?.toast?.({ title: 'Test-Meldung', text: 'So sieht eine Meldung aus', icon: 'ore' }));
await shot('12_meldung');
await browser.close(); server.close();
