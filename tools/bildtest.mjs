// Bild-Test vor jedem Merge (Runde 47): spielt den fertigen Build im Browser und bricht ab, sobald beim Zeichnen
// oder in der Logik ein Fehler fällt. Läuft mit beiden Licht-Wegen, denn der Grafikkarten-Weg ist ohne Grafikkarte
// sonst ausgeschaltet (?gpulicht=1 erzwingt ihn). Hauptmenü → Weiterspielen → scrollen, ziehen, Bereiche wechseln.
// Runde 48 dazu: Himmel (Linien und harte Kanten quer durchs Bild, je Wetter an mehreren Stellen mit krummer Kamera-Lage
// und mehreren Zoomstufen) und Hintergrund-Lichter (dürfen nie auf Fels oder im Nebel leuchten).
// Runde 49 dazu: Lichter häufen sich bei stehender Zeit nicht an und gehen beim Scrollen nicht an und aus.
//
//   npm run build && npm run bildtest [-- --stand=a.json,b.json --dauer=20 --dist=dist --bilder=<ordner> --licht=schoen]
// BROWSER_PFAD=<datei>: anderer Browser als der von Playwright (auf GitHub: das vorhandene Chrome)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import { join, extname, resolve, basename, normalize } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const DIST = resolve(arg('dist', 'dist')), SECS = Number(arg('dauer', 20)), OUT = arg('bilder', '');
const STAENDE = arg('stand', 'src/data/menudemo-schlank.json,src/data/menudemo.json,tools/staende/end-2.json.gz').split(',');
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
const br = await chromium.launch({ executablePath: process.env.BROWSER_PFAD || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let schlecht = 0;
/** Spielstand als .json oder gepackter Test-Stand aus tools/staende/. */
const lies = p => { const o = JSON.parse(p.endsWith('.gz') ? gunzipSync(readFileSync(p)).toString() : readFileSync(p, 'utf8')); return o.save ?? o; };

/** Läuft im Browser, alles in einem Rutsch (das Spiel steht dabei still). Gibt Fehler-Texte zurück. */
function scrollPruefung() {
  const g = window.game, cv = document.querySelector('#stage canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
  const aus = new Set(), k = cv.width / parseFloat(cv.style.width), alt = [g.camX, g.camY, g.zoom, g.weather.id];
  const mal = (x, y, z) => { g.camX = x; g.camY = y; g.zoom = z; g.render(ctx); };
  const mitte = a => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
  // 1. Himmel: Helligkeit je Bildzeile (Median, damit Sterne und Flocken nicht zählen) muss weich laufen
  const W = 160, X0 = Math.round((g.viewX + 40) * k), breit = Math.round(Math.min(900, cv.width / k - g.viewX - 80) * k);
  for (const wetter of ['klar', 'schnee', 'regen', 'gewitter', 'nebel']) {
    g.weather.set(wetter, true); g.weather.k = 1;
    for (const [y, z] of [[-402.2, 2.9], [-468.35, 2.13], [-520.6, 1.71], [-611.7, 1.37], [-730.15, 1.9]]) {
      mal(3.4, y, z);
      const h = Math.round(cv.height * 0.55), d = ctx.getImageData(X0, 0, breit, h).data, zeilen = [];
      for (let r = 0; r < h; r++) {
        const w = [];
        for (let i = 0; i < W; i++) { const o = (r * breit + Math.floor((i + 0.5) * breit / W)) * 4; w.push(d[o] + d[o + 1] + d[o + 2]); }
        zeilen.push(mitte(w));
      }
      // höher als Berge und Dächer, die dürfen harte Kanten haben. Sprung: vier Zeilen darüber gegen vier darunter; Linie: Zeile heller/dunkler als beide Seiten
      const M = (a, b) => { let s = 0; for (let r = a; r < b; r++) s += zeilen[r]; return s / (b - a); };
      let max = 0, wo = 0;
      for (let r = 8; r < h - 9; r++) {
        const o = M(r - 5, r - 1), u = M(r + 2, r + 6), n = Math.max(zeilen[r], zeilen[r + 1]);
        const v = Math.max(Math.abs(o - u), n - Math.max(o, u));
        if (v > max) { max = v; wo = r; }
      }
      window.himmelWerte = (window.himmelWerte ?? []); window.himmelWerte.push(`${wetter} ${y} ${z}: ${max.toFixed(1)} @${wo}`);
      // selten und bisher nicht nachstellbar (25.12., Zeile 80): Bild und Zustand festhalten, damit man die Ursache sieht
      if (max > 15 && !window.himmelBild) window.himmelBild = [cv.toDataURL(), JSON.stringify({ wetter, y, z, wo, zeit: g.time, tag: g.sky.day, aufloesung: k, nebel: g.cosmos.nebA, all: g.cosmos.deepA, komet: g.cosmos.comet, schnuppe: g.sky.shoot, biom: g.surface.biome?.id, zeilen: zeilen.slice(Math.max(0, wo - 12), wo + 12) })];
      if (max > 15) aus.add(`Himmel (${wetter}): Linie oder harte Kante quer durchs Bild, Zeile ${wo}, Kamera ${y}, Zoom ${z}, Sprung ${max.toFixed(1)}`);
    }
  }
  g.weather.set(alt[3], true);
  // 2. Lichter der fernen Kulisse liegen hinter dem Fels: nie auf festem Fels oder im Nebel
  const f = g.field, B = f.width / f.cols, dv = g.deepVista;
  let gesehen = 0, alte = 0;
  for (let y = 40; y < f.height; y += 71.3) {
    g.time += 0.01; mal(-20.6, y, 1.9);
    // nur Lichter aus genau diesem Bild: ältere bleiben in der Liste stehen, das Spiel zeichnet sie aber nicht mehr
    if (dv.litT !== g.time) { alte += dv.lits.length; continue; }
    for (const l of dv.lits) {
      gesehen++;
      let frei = false;
      const c = Math.floor((l.x - f.left) / B - 0.5), r = Math.floor(l.y / B - 0.5);
      for (const [a, b] of [[c, r], [c + 1, r], [c, r + 1], [c + 1, r + 1]]) if (a >= 0 && b >= 0 && a < f.cols && b < f.rows && f.isOpen(f.at(a, b)) && !g.fogAt(f.left + (a + 0.5) * B, (b + 0.5) * B)) frei = true;
      if (!frei) aus.add('Hintergrund-Licht leuchtet auf Fels oder im Nebel (wandert beim Scrollen)');
    }
  }
  // 3. Runde 49: steht die Spielzeit still (Fenster offen, Kernbruch), darf kein Bild mehr Lichter haben als das davor
  const zahl = () => [dv.lits.length, g.ambience.lights.length, g.scenery.colLights.length, g.scenery.lights.length].join('/');
  for (const y of [f.height * 0.3, f.height * 0.8]) {
    // Bei einer frischen Ebene entsteht die Rückwand in Häppchen; ist sie fertig, wechseln die Kulissen-Lichter einmal.
    // Erst dieses Ende abwarten (5 gleiche Bilder). Was sich wirklich anhäuft, wird nie ruhig und fällt unten auf.
    for (let n = 0, ruhig = 0, vor = ''; n < 200 && ruhig < 5; n++) {
      mal(-20.6, y, 1.9); const jetzt = zahl();
      ruhig = jetzt === vor && !g.scenery.wall.job ? ruhig + 1 : 0; vor = jetzt;
    }
    mal(-20.6, y, 1.9); const eins = zahl();
    mal(-20.6, y, 1.9); mal(-20.6, y, 1.9);
    if (zahl() !== eins) aus.add(`Lichter häufen sich bei stehender Zeit (${eins} wird ${zahl()})`);
  }
  // 4. Runde 49: beim Scrollen geht kein Licht an oder aus, das in beiden Bildern mitten im Ausschnitt liegt
  const lichter = () => {
    const v = g.view, m = 40, l = [...g.ambience.lights, ...g.scenery.colLights].map(q => Array.isArray(q) ? q : [q.x, q.y]);
    return { v: [v.x0 + m, v.y0 + m, v.x1 - m, v.y1 - m], l: new Set(l.map(q => Math.round(q[0]) + ',' + Math.round(q[1]))) };
  };
  let paare = 0;
  for (let y = 30; y < f.height + 120; y += 97.4) {
    mal(10.4, y, 2.1); const a = lichter();
    mal(28.4, y + 21, 2.1); const b = lichter();
    const v = [Math.max(a.v[0], b.v[0]), Math.max(a.v[1], b.v[1]), Math.min(a.v[2], b.v[2]), Math.min(a.v[3], b.v[3])];
    for (const [von, nach] of [[a, b], [b, a]]) for (const p of von.l) {
      const [x, yy] = p.split(',').map(Number);
      if (x < v[0] || yy < v[1] || x > v[2] || yy > v[3]) continue;
      paare++;
      if (!nach.l.has(p)) aus.add(`Licht geht beim Scrollen an oder aus (bei ${p}, Kamera ${y.toFixed(1)})`);
    }
  }
  window.himmelWerte?.push('Licht-Paare ' + paare);
  window.himmelWerte?.push('Lichter ' + gesehen + ', alte ' + alte + ', Feld ab ' + g.field.depth0);
  [g.camX, g.camY, g.zoom] = alt;
  return [...aus];
}
for (const stand of STAENDE) for (const licht of arg('licht', 'schoen,einfach').split(',')) {
  const start = Date.now();
  const save = lies(stand); save.lastSave = Date.now(); // ohne Weg-Zeit, sonst liegt ein Fenster über dem Spiel
  const pg = await br.newPage({ viewport: { width: 1600, height: 950 } });
  const fehler = new Map();
  const note = t => fehler.set(t, (fehler.get(t) ?? 0) + 1);
  let netz = false;
  pg.on('pageerror', e => note((e.stack ?? e.message).split('\n').slice(0, 5).join('\n   ')));
  pg.on('console', m => { if (m.type() === 'error' && m.text().includes('[Krümelbruch]') && !(netz && m.text().includes('NETZTEST'))) note(m.text()); });
  await pg.addInitScript(([sv, schlank]) => {
    if (sessionStorage.getItem('bt')) return; sessionStorage.setItem('bt', '1');
    localStorage.setItem('kb-spiel', schlank ? 'schlank' : 'gross');
    localStorage.setItem(schlank ? 'kruemelbruch-schlank-save' : 'kruemelbruch-save', sv); localStorage.setItem('kb-seen-version', '99.0.0'); localStorage.setItem('kb-tips', '0');
  }, [JSON.stringify(save), save.fassung === 'schlank' || !!save.run?.bank]); // Stand der schlanken Fassung hat eine Werkbank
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
  await zu();
  for (const t of await pg.evaluate(scrollPruefung)) note(t);
  const him = await pg.evaluate(() => window.himmelBild);
  if (him) {
    const ziel = join(OUT || tmpdir(), `himmel-${basename(stand, '.json')}-${licht}.png`);
    writeFileSync(ziel, Buffer.from(him[0].split(',')[1], 'base64'));
    note(`Himmel-Bild: ${ziel}, Zustand ${him[1]}`);
  }
  if (process.argv.includes('--werte')) console.log((await pg.evaluate(() => window.himmelWerte)).join('\n'));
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
  console.log(`${fehler.size ? '✗' : '✓'} ${basename(stand)} · Licht ${licht} · ${Math.round((Date.now() - start) / 1000)} s`);
  for (const [t, n] of fehler) { schlecht++; console.log(`  ${n}× ${t}`); }
  await pg.close();
}
await br.close(); srv.close();
process.exit(schlecht ? 1 : 0);
