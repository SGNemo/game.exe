// Bild-Test vor jedem Merge (Runde 47): spielt den fertigen Build im Browser und bricht ab, sobald beim Zeichnen
// oder in der Logik ein Fehler fällt. Läuft mit beiden Licht-Wegen, denn der Grafikkarten-Weg ist ohne Grafikkarte
// sonst ausgeschaltet (?gpulicht=1 erzwingt ihn). Hauptmenü → Weiterspielen → scrollen, ziehen, Bereiche wechseln.
//
//   npm run build && npm run bildtest [-- --stand=a.json,b.json --dauer=20 --dist=dist --bilder=<ordner>]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, resolve, basename, normalize } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const DIST = resolve(arg('dist', 'dist')), SECS = Number(arg('dauer', 20)), OUT = arg('bilder', '');
const STAENDE = arg('stand', 'src/data/menudemo.json').split(',');
if (!existsSync(join(DIST, 'index.html'))) { console.error('Kein Build in ' + DIST + ' (erst npm run build)'); process.exit(2); }
if (OUT) mkdirSync(OUT, { recursive: true });
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => {
  let p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  if (p === '/') p = '/index.html';
  try { const b = readFileSync(join(DIST, p)); r.writeHead(200, { 'content-type': TYP[extname(p)] ?? 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let schlecht = 0;
for (const stand of STAENDE) for (const licht of ['schoen', 'einfach']) {
  const save = JSON.parse(readFileSync(stand, 'utf8')); save.lastSave = Date.now(); // ohne Weg-Zeit, sonst liegt ein Fenster über dem Spiel
  const pg = await br.newPage({ viewport: { width: 1600, height: 950 } });
  const fehler = new Map();
  const note = t => fehler.set(t, (fehler.get(t) ?? 0) + 1);
  let netz = false;
  pg.on('pageerror', e => note((e.stack ?? e.message).split('\n').slice(0, 5).join('\n   ')));
  pg.on('console', m => { if (m.type() === 'error' && m.text().includes('[Krümelbruch]') && !(netz && m.text().includes('NETZTEST'))) note(m.text()); });
  await pg.addInitScript(sv => {
    if (sessionStorage.getItem('bt')) return; sessionStorage.setItem('bt', '1');
    localStorage.setItem('kruemelbruch-save', sv); localStorage.setItem('kb-seen-version', '99.0.0'); localStorage.setItem('kb-tips', '0');
  }, JSON.stringify(save));
  await pg.goto(url + (licht === 'schoen' ? '?gpulicht=1' : ''));
  await pg.click('[data-a="continue"]', { timeout: 60000 });
  await pg.waitForFunction(() => !!window.game, null, { timeout: 60000 });
  await pg.waitForTimeout(1500);
  const zu = async () => { for (let k = 0; k < 4 && await pg.evaluate(() => document.querySelector('#modal')?.classList.contains('open') || !!document.querySelector('#panel .close')?.offsetParent); k++) { await pg.keyboard.press('Escape'); await pg.waitForTimeout(150); } };
  await zu();
  await pg.mouse.move(1000, 500);
  const kam = new Set();
  const t0 = Date.now();
  for (let i = 1; i <= 12 || Date.now() - t0 < SECS * 1000; i++) {
    await pg.mouse.wheel(0, i % 8 < 4 ? 300 : -300);
    if (i % 5 === 0) { await pg.mouse.down(); await pg.mouse.move(800 + (i % 3) * 200, 250 + (i % 4) * 150); await pg.mouse.up(); await pg.mouse.move(1000, 500); }
    if (i % 6 === 0) await pg.keyboard.press(String(1 + (i / 6) % 3)); // Dorf, Feld, Brett
    await pg.waitForTimeout(400);
    if (i % 4 === 0) await zu();
    kam.add(await pg.evaluate(() => Math.round(window.game.camY / 50) + '/' + window.game.zoom.toFixed(1)));
  }
  if (kam.size < 2) note('Kamera hat sich kaum bewegt, Scrollen kam nicht an');
  const aktiv = await pg.evaluate(() => !!window.dev?.gpu?.active);
  if (licht === 'schoen' && !aktiv) note('Grafikkarten-Licht war nicht an, der Weg wurde nicht geprüft');
  // Sicherheitsnetz: ein künstlicher Fehler mitten im Bild darf keine Verschiebung zurücklassen und das Bild nicht anhalten
  netz = true;
  const nach = await pg.evaluate(async () => {
    const g = window.game, w = g.water, alt = w.render, ctx = document.querySelector('#stage canvas').getContext('2d');
    let bilder = 0, wurf = 0; const r = g.render.bind(g);
    w.render = () => { if (wurf < 2) { wurf++; throw new Error('NETZTEST'); } w.render = alt; };
    await new Promise(res => { const bis = performance.now() + 15000; g.render = c => { r(c); if (wurf >= 2 && ++bilder >= 3 || performance.now() > bis) res(); }; });
    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    delete g.render;
    const m = ctx.getTransform();
    const soll = ctx.canvas.width / parseFloat(ctx.canvas.style.width); // Auflösung kann sich von selbst ändern
    return { bilder, wurf, ok: Math.abs(m.a - soll) < 0.02 && m.e === 0 && m.f === 0, a: m.a, soll, e: m.e, f: m.f };
  });
  if (nach.wurf < 2 || nach.bilder < 3) note('Sicherheitsnetz: nach einem Fehler läuft das Bild nicht weiter ' + JSON.stringify(nach));
  if (!nach.ok) note('Sicherheitsnetz: nach einem Fehler bleibt die Zeichenfläche verschoben ' + JSON.stringify(nach));
  if (OUT) for (const [taste, ort] of [['1', 'dorf'], ['2', 'feld'], ['3', 'brett']]) {
    await zu(); await pg.keyboard.press(taste); await pg.waitForTimeout(2500);
    await pg.screenshot({ path: join(OUT, `${basename(stand, '.json')}-${licht}-${ort}.png`) });
  }
  console.log(`${fehler.size ? '✗' : '✓'} ${basename(stand)} · Licht ${licht}`);
  for (const [t, n] of fehler) { schlecht++; console.log(`  ${n}× ${t}`); }
  await pg.close();
}
await br.close(); srv.close();
process.exit(schlecht ? 1 : 0);
