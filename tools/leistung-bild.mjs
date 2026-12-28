// Bild-Vergleich für Leistungs-Umbauten (Runde 14): zeichnet denselben Spielstand mit zwei Builds bei angehaltener
// Spielzeit, fester Kamera und festem Zufall und vergleicht die Bildschirmfotos Pixel für Pixel.
// So lässt sich prüfen, dass schnelleres Zeichnen gleich aussieht.
//
//   node tools/leistung-bild.mjs --alt=<dist-alt> --neu=<dist-neu> --stand=<spielstand.json> [--out=<ordner>] [--frage='nebel=0'] [--nur=feld,tief-nah]
// Für Fels, Rückwand und Schluchten: halb abgebautes Feld als Spielstand und --frage='nebel=0' (sonst verdeckt der Nebel alles).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const W = Number(arg('w', 2560)), H = Number(arg('h', 1440));
const OUT = resolve(arg('out', 'tools/leistung-bild'));
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function serve(dir) {
  const D = resolve(dir);
  const s = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = join(D, p);
    if (!f.startsWith(D) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise(r => s.listen(0, () => r(s)));
}
const save = JSON.parse(readFileSync(arg('stand'), 'utf8'));
save.lastSave = Date.now();

// Ansichten: [Name, Kamera-Funktion, Spielzeit]
const NUR = arg('nur', '');
const VIEWS = [
  ['start-tag', 'home', 200], ['start-nacht', 'home', 10],
  ['feld', 'field', 200], ['dorf-tag', 'village', 200], ['dorf-nacht', 'village', 10], ['brett', 'board', 200],
  ['schacht-nah', 'shaft', 200], ['tief-nah', 'deep', 200], ['himmel', 'sky', 10],
].filter(v => !NUR || NUR.split(',').includes(v[0]));

async function shoot(dir, label) {
  const server = await serve(dir);
  const version = JSON.parse(readFileSync(join(dir, 'version.json'), 'utf8')).version;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.addInitScript(([sv, ver]) => {
    // fester Zufall
    let seed = 12345;
    window.__reseed = s => { seed = s >>> 0; };
    // Hauptmenü verbraucht je nach Bildrate unterschiedlich viel Zufall: beim Klick auf „Weiterspielen“ neu säen
    document.addEventListener('click', e => { if (e.target?.closest?.('[data-a="continue"]')) seed = 4242; }, true);
    Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // Bilder der Spielschleife einzeln freigeben: `__frames` = wie viele noch laufen dürfen (null = unbegrenzt)
    const raf = window.requestAnimationFrame.bind(window), wait = [];
    window.__frames = null;
    const pump = cb => raf(t => { if (window.__frames === null) cb(t); else if (window.__frames > 0) { window.__frames--; cb(t); } else wait.push(cb); });
    window.requestAnimationFrame = pump;
    window.__go = n => { window.__frames = n; for (const cb of wait.splice(0)) pump(cb); };
    // Spiel anhalten, sobald es da ist: keine Logik, Zeichnen nur auf Wunsch
    let G = null;
    Object.defineProperty(window, 'game', { configurable: true, get: () => G, set: g => {
      if (G === g) return; G = g;
      g.update = () => {};
      const r = g.render.bind(g);
      g.render = ctx => { window.__ctx = ctx; if (window.__fix) { window.__fix(); window.__frames = 0; } if (window.__allow) r(ctx); };
    } });
    if (sessionStorage.getItem('kb-perf')) return;
    sessionStorage.setItem('kb-perf', '1');
    localStorage.clear();
    localStorage.setItem('kb-spiel', 'gross'); localStorage.setItem('kruemelbruch-save', sv);
    localStorage.setItem('kb-seen-version', ver);
    localStorage.setItem('kb-tips', '0');
    localStorage.setItem('kb-gfx', '"sharp"'); // JSON, sonst greift die automatische Auflösung
    localStorage.setItem('kb-cinema', '0');
    localStorage.setItem('kb-fps', '0'); localStorage.setItem('kb-away-save', 'false');
  }, [JSON.stringify(save), version]);
  await page.goto(`http://127.0.0.1:${server.address().port}/${arg('frage') ? '?' + arg('frage') : ''}`);
  await page.click('[data-a="continue"]', { timeout: 30000 });
  await page.waitForFunction(() => !!window.game && !!window.__ctx, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  // HUD und Meldungen ausblenden: nur die Spielwelt vergleichen
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important } body > *:not(#stage) { visibility: hidden !important } #stage > *:not(canvas) { visibility: hidden !important }' });
  const files = [];
  for (const pass of [0, 1]) for (const [name, cam, time] of VIEWS) { // 1. Durchgang wärmt Zwischenspeicher und lädt Bilder
    await page.evaluate(([cam, time]) => {
      const g = window.game, f = g.field;
      const fix = tt => { g.time = tt; g.frameMs = 0; g.lastFrameAt = 0; g.fxLean = false; g.shake = 0; };
      const set = (x, y, z) => { g.camGoal = null; g.camX = x; g.camY = y; g.userZoom = z; g.zoom = g.fitZoom() * z; };
      const goal = fn => { fn(); const c = g.camGoal; set(c.x, c.y, c.z); };
      if (cam === 'home') goal(() => g.showAll());
      else if (cam === 'field' || cam === 'village' || cam === 'board') goal(() => g.focus(cam));
      else if (cam === 'shaft') set((f.shaftX0 + f.shaftX1) / 2, -40, 6);
      else if (cam === 'deep') set(f.left + f.width / 2, f.height * 0.6, 4);
      else if (cam === 'sky') goal(() => g.lookSky());
      // Vorlauf: weich nachziehende Zustände (Licht, Stimmung) sollen in beiden Builds gleich eingeschwungen sein
      window.__fix = null; window.__frames = 0; // Schleife steht, der Vorlauf läuft von Hand
      window.__allow = true;
      g.lastRenderT = time - 2;
      for (let k = 0; k <= 90; k++) { fix(time - (90 - k) / 60); window.__reseed(777 + k); g.render(window.__ctx); }
      // das gezeigte Bild malt die echte Spielschleife genau einmal, samt Licht (auch über die Grafikkarte), dann steht alles
      window.__fix = () => { fix(time); window.__reseed(999); };
      window.__go(99);
    }, [cam, time]);
    await page.waitForFunction(() => window.__frames === 0, null, { timeout: 60000, polling: 50 });
    await page.waitForTimeout(pass ? 300 : 600);
    if (!pass) continue;
    const p = join(OUT, `${label}-${name}.png`);
    await page.screenshot({ path: p });
    files.push(p);
  }
  await browser.close(); server.close();
  return files;
}

const A = await shoot(arg('alt'), 'alt');
const N = await shoot(arg('neu'), 'neu');
// Vergleich im Browser (PNG lesen ohne Zusatz-Paket)
const browser = await chromium.launch();
const page = await browser.newPage();
let worst = 0;
for (let i = 0; i < A.length; i++) {
  const r = await page.evaluate(async ([a, b]) => {
    const load = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = src; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data;
    x.clearRect(0, 0, c.width, c.height); x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
    let diff = 0, big = 0, sum = 0;
    const out = x.createImageData(c.width, c.height);
    for (let p = 0; p < da.length; p += 4) {
      const d = Math.max(Math.abs(da[p] - db[p]), Math.abs(da[p + 1] - db[p + 1]), Math.abs(da[p + 2] - db[p + 2]));
      if (d > 0) diff++;
      if (d > 24) big++;
      sum += d;
      out.data[p] = d > 24 ? 255 : d * 8; out.data[p + 1] = 0; out.data[p + 2] = 0; out.data[p + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    return { diff, big, n: da.length / 4, mean: sum / (da.length / 4), png: c.toDataURL('image/png') };
  }, ['data:image/png;base64,' + readFileSync(A[i]).toString('base64'), 'data:image/png;base64,' + readFileSync(N[i]).toString('base64')]);
  writeFileSync(A[i].replace('alt-', 'diff-'), Buffer.from(r.png.split(',')[1], 'base64'));
  const pct = (100 * r.diff) / r.n, pbig = (100 * r.big) / r.n;
  worst = Math.max(worst, pbig);
  console.log(`${VIEWS[i][0].padEnd(12)} anders: ${pct.toFixed(3)} % der Pixel, deutlich (>24/255): ${pbig.toFixed(3)} %, mittlere Abweichung ${r.mean.toFixed(3)}`);
}
await browser.close();
console.log(`Bilder in ${OUT}`);
