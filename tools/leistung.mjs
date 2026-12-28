// Leistungs-Messung (Runde 14): lädt einen Test-Spielstand im echten Spiel (Chromium über Playwright) auf 2560x1440
// und misst je Kamera-Ansicht, wie lange ein Bild braucht (Spiel-Logik `game.update` und Zeichnen `game.render` getrennt),
// Bilder pro Sekunde, Speicher und die teuersten Funktionen (CPU-Profil).
//
//   npm run build -- --minify false   (oder fertiges dist/)
//   node tools/leistung.mjs --stand=tools/szenarien/<hash>/end-1.json [--sek=8] [--profil] [--dist=dist] [--out=bericht.json]
//
// Grafik steht auf „scharf“ (keine automatische Auflösungs-Senkung), damit vorher/nachher gleich gemessen wird.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright'); // vorinstalliert oder per npm i -D playwright
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = k => process.argv.includes(`--${k}`);
const DIST = resolve(arg('dist', 'dist'));
const STAND = arg('stand');
const SEK = Number(arg('sek', 8));
const W = Number(arg('w', 2560)), H = Number(arg('h', 1440));
if (!STAND || !existsSync(STAND)) { console.error('--stand=<spielstand.json> fehlt'); process.exit(1); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(DIST, p);
  if (!f.startsWith(DIST) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/${arg("frage") ? "?" + arg("frage") : ""}`; // --frage=winterfest=0

const save = JSON.parse(readFileSync(STAND, 'utf8'));
save.lastSave = Date.now() - Number(arg('pause', 0)) * 3600e3; // sonst kein Offline-Fortschritt; --pause=3: drei Stunden weg gewesen
const version = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8')).version;

// --gpu: Canvas über SwiftShader im GPU-Prozess (näher an einem echten PC: Zeichnen läuft nicht im Haupt-Thread)
// --rechnen: Zeichnen auf den Bildschirm überspringen (kleine Zwischenspeicher-Bilder werden echt gemalt). Ohne
// Grafikkarte frisst reine Füllfläche fast die ganze Zeit; so bleibt nur, was auch ein echter PC im Haupt-Thread
// rechnen muss, das Spiel läuft fast mit 60 Bildern/s und Ruckler (--ruckler=N --grenze=16) sind echt.
const ARGS = flag('gpu') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-accelerated-2d-canvas'] : [];
const browser = await chromium.launch({ args: [...ARGS, '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.addInitScript(ohne => {
  // Zeichen-Aufrufe zählen (je Bild): unabhängig von Rechner und Grafikkarte
  const P = CanvasRenderingContext2D.prototype; const c = window.__calls = { n: 0 };
  for (const k of ['drawImage', 'fillRect', 'fillText', 'strokeText', 'fill', 'stroke', 'strokeRect', 'clearRect', 'putImageData']) {
    const o = P[k]; P[k] = function (...a) {
      c.n++;
      if (c.who && c.n % 7 === 0) { // wer zeichnet so viel? (Stichprobe: Aufrufer-Kette)
        const st = (new Error().stack || '').split('\n').slice(2, 6).map(l => (l.trim().match(/^at (?:new )?([^ ]+)/) || [])[1] || '?').filter(f => !/^(Object|CanvasRenderingContext2D)\./.test(f));
        const key = st.slice(0, 3).join(' < ');
        c.who[key] = (c.who[key] || 0) + 7;
      }
      // --rechnen: große Leinwände (Bildschirm) nicht wirklich malen, siehe unten
      if (ohne && (this.canvas.isConnected || this.canvas.width * this.canvas.height > 2e6)) return;
      return o.apply(this, a);
    };
  }
}, flag('rechnen'));
await page.addInitScript(([sv, ver, schlank]) => {
  if (sessionStorage.getItem('kb-perf')) return;
  sessionStorage.setItem('kb-perf', '1');
  localStorage.clear();
  localStorage.setItem(schlank ? 'kruemelbruch-schlank-save' : 'kruemelbruch-save', sv);
  for (const k of ['kb-spiel', 'kb-fassung']) localStorage.setItem(k, schlank ? 'schlank' : 'gross'); // zweiter Name: Builds vor 0.10.426
  localStorage.setItem('kb-seen-version', ver);
  localStorage.setItem('kb-tips', '0');
  localStorage.setItem('kb-gfx', '"sharp"');
  localStorage.setItem('kb-cinema', '0');
  localStorage.setItem('kb-fps', '0'); localStorage.setItem('kb-away-save', 'false'); // ohne Bildraten-Bremse messen
}, [JSON.stringify(save), version, flag('schlank')]); // --schlank: Spielstand der schlanken Fassung
page.on('pageerror', e => console.error('Seitenfehler:', e.message));
page.on('console', m => { const t = m.text(); if (t.startsWith('[perf]')) console.log(t); }); // eigene Ausgaben aus --js
await page.goto(url);
await page.click('[data-a="continue"]', { timeout: 30000 });
await page.waitForFunction(() => !!window.game, null, { timeout: 30000 });
await page.waitForTimeout(1500);
// offene Fenster (Was ist neu, Willkommen) schließen
for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }

// Messung einbauen
await page.evaluate(() => {
  const g = window.game;
  const m = window.__perf = { up: [], re: [], fr: [], dc: [], on: false };
  const ou = g.update.bind(g), or = g.render.bind(g);
  let upAcc = 0;
  g.update = dt => { const t = performance.now(); ou(dt); upAcc += performance.now() - t; };
  g.render = ctx => {
    const t = performance.now(); or(ctx); const r = performance.now() - t;
    if (m.on) { m.up.push(upAcc); m.re.push(r); m.dc.push(window.__calls.n); }
    window.__calls.n = 0;
    upAcc = 0;
  };
  let last = performance.now();
  const tick = t => { if (m.on) m.fr.push(t - last); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});

// --zeit=0..1: Tageszeit setzen (0.2 = tiefe Nacht, 0.7 = Tag, 0.9 = Abend), z. B. um den Nachthimmel zu messen
if (arg('zeit')) await page.evaluate(z => { const g = window.game; const ph = ((g.time / 600 + 0.36) % 1 + 1) % 1; g.time += ((z - ph) % 1 + 1) % 1 * 600; }, Number(arg('zeit')));
// --js=<code>: eigener Code nach dem Laden (z. B. --js="g => g.scenery.calmOn = false" zum Vergleich ohne einen Effekt)
if (arg('js')) await page.evaluate(fn => { new Function('return ' + fn)()(window.game); }, arg('js'));
if (flag('keys')) await page.evaluate(() => { const pc = window.game.village.pathCache; const o = pc.draw.bind(pc); window.__keys = new Set(); pc.draw = (c, a, b, key, f) => { window.__keys.add(key); return o(c, a, b, key, f); }; });
// --dauer=N: N Minuten im Zeitraffer (--tempo, Standard ×10, mit Grafik) spielen und Speicher/Mengen beobachten (lange Sitzungen)
if (arg('dauer')) {
  const min = Number(arg('dauer')), tempo = Number(arg('tempo', 10));
  await page.evaluate(t => { const d = window.dev.debug; d.speed = t; d.auto = true; }, tempo);
  console.log(`Dauerlauf ${min} min × ${tempo}`);
  for (let k = 0; k <= min * 2; k++) {
    const r = await page.evaluate(() => {
      window.gc?.();
      const g = window.game;
      return { spielMin: Math.round(g.time / 60), heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), parts: g.parts.length, floaters: g.floaters.length, balls: g.balls.length, krumel: g.krumel.length, kacheln: g.fieldCache?.tiles?.size, dom: document.getElementsByTagName('*').length, tiefe: g.s.run.maxDepth, kb: g.s.kern.count };
    });
    console.log(JSON.stringify(r));
    if (k < min * 2) await page.waitForTimeout(30000);
  }
  await browser.close(); server.close(); process.exit(0);
}
// --ruckler=N: N Minuten normal spielen (--tempo, Standard ×1, „spielt selbst“) und lange Bilder (Ruckler) finden.
// Alle Methoden der Spiel-Teile (game.*, game.*.*) werden gemessen; bei einem Bild über --grenze ms (Standard 40)
// steht in der Ausgabe, welche Funktionen darin so lange brauchten. Am Ende: Verteilung der Bild-Zeiten.
// --muell=N: N Sekunden spielen und zeigen, wer am meisten kurzlebigen Speicher anlegt (Müll = Pausen fürs Aufräumen).
if (arg('muell')) {
  const sec = Number(arg('muell'));
  await page.evaluate(() => { const d = window.dev.debug; d.speed = 1; d.auto = true; window.__n = 0; const f = () => { window.__n++; requestAnimationFrame(f); }; f(); });
  await page.waitForTimeout(5000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const n0 = await page.evaluate(() => window.__n);
  await page.waitForTimeout(sec * 1000);
  const n = await page.evaluate(() => window.__n) - n0;
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const self = new Map(); let all = 0;
  const walk = (nd, up) => {
    const key = `${nd.callFrame.functionName || '(ohne Namen)'}:${nd.callFrame.lineNumber + 1} < ${up}`;
    self.set(key, (self.get(key) || 0) + nd.selfSize); all += nd.selfSize;
    for (const c of nd.children) walk(c, `${nd.callFrame.functionName || '(ohne)'}:${nd.callFrame.lineNumber + 1}`);
  };
  walk(profile.head, '');
  console.log(`Müll: ${(all / 1048576).toFixed(1)} MB in ${sec} s, ${n} Bilder = ${(all / 1024 / n).toFixed(0)} KB je Bild`);
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log(`${(v / 1024 / n).toFixed(1).padStart(8)} KB/Bild  ${k}`);
  await browser.close(); server.close(); process.exit(0);
}
if (arg('ruckler')) {
  const min = Number(arg('ruckler')), tempo = Number(arg('tempo', 1)), lim = Number(arg('grenze', 40));
  await page.evaluate(([t, lim]) => {
    const d = window.dev.debug; d.speed = t; d.auto = true;
    const g = window.game, acc = new Map(); let depth = 0;
    const big = new Map(); const R = window.__rk = { spikes: [], frames: [], acc, big };
    const seen = new Set(), hot = [];
    setInterval(() => { for (const r of hot) r(); }, 1000);
    const wrapObj = (o, name) => {
      if (!o || typeof o !== 'object' || seen.has(o) || o === window || o instanceof Node || ArrayBuffer.isView(o) || Array.isArray(o)) return;
      seen.add(o);
      let proto = Object.getPrototypeOf(o);
      const keys = new Set(Object.keys(o));
      while (proto && proto !== Object.prototype) { for (const k of Object.getOwnPropertyNames(proto)) keys.add(k); proto = Object.getPrototypeOf(proto); }
      for (const k of keys) {
        if (k === 'constructor' || (o === g && (k === 'update' || k === 'render'))) continue;
        const dsc = Object.getOwnPropertyDescriptor(o, k) || (() => { let p = Object.getPrototypeOf(o); while (p) { const x = Object.getOwnPropertyDescriptor(p, k); if (x) return x; p = Object.getPrototypeOf(p); } })();
        if (!dsc || dsc.get || dsc.set || typeof dsc.value !== 'function') continue;
        const f = dsc.value, label = `${name}.${k}`;
        const own = Object.prototype.hasOwnProperty.call(o, k);
        let n = 0;
        const w = function (...a) { if (++n > 400) { if (own) o[k] = f; else delete o[k]; } const t0 = performance.now(); try { return f.apply(this, a); } finally { const dt = performance.now() - t0; if (dt > 0.5) acc.set(label, (acc.get(label) || 0) + dt); if (dt > 4) { const b = big.get(label) || [0, 0, 0]; b[0]++; b[1] += dt; b[2] = Math.max(b[2], dt); big.set(label, b); } } };
        hot.push(() => { n = 0; });
        try { o[k] = w; } catch { }
      }
    };
    wrapObj(g, 'g');
    for (const k of Object.keys(g)) { const v = g[k]; if (v && typeof v === 'object') { wrapObj(v, k); for (const k2 of Object.keys(v)) { const w = v[k2]; if (w && typeof w === 'object' && !Array.isArray(w)) wrapObj(w, `${k}.${k2}`); } } }
    const ou = g.update.bind(g), or = g.render.bind(g);
    let up = 0;
    g.update = dt => { const t0 = performance.now(); ou(dt); up += performance.now() - t0; };
    g.render = ctx => {
      const t0 = performance.now(); or(ctx); const re = performance.now() - t0, tot = re + up;
      R.frames.push(tot);
      if (tot > lim) R.spikes.push({ t: Math.round(g.time), up: +up.toFixed(1), re: +re.toFixed(1), top: [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(1)}`) });
      acc.clear(); up = 0;
    };
  }, [tempo, lim]);
  if (arg('blick')) await page.evaluate(fn => new Function('return ' + fn)()(window.game), arg('blick'));
  console.log(`Ruckler-Suche ${min} min × ${tempo}, Grenze ${lim} ms`);
  for (let k = 0; k < min * 4; k++) {
    await page.waitForTimeout(15000);
    const r = await page.evaluate(() => { const R = window.__rk, s = R.spikes; R.spikes = []; const g = window.game; return { s, n: R.frames.length, tiefe: g.s.run.maxDepth, feld: g.field.depth0 }; });
    if (!flag('still')) for (const x of r.s) console.log(`  ${x.up + x.re} ms (update ${x.up}, render ${x.re}) @${x.t}s: ${x.top.join(' | ')}`);
    console.log(`[${(k + 1) * 15}s] Bilder ${r.n}, Tiefe ${r.tiefe}, Feld ab ${r.feld}`);
  }
  if (flag('einzeln')) console.log((await page.evaluate(() => [...window.__rk.big.entries()].sort((a, b) => b[1][1] - a[1][1]).slice(0, 40).map(([k, [n, t, m]]) => `${k}: ${n}× über 4 ms, zusammen ${t.toFixed(0)} ms, max ${m.toFixed(0)} ms`))).join('\n'));
  const fr = await page.evaluate(() => window.__rk.frames);
  const s = [...fr].sort((a, b) => a - b), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1);
  console.log(`Bild-Zeit (update+render) p50 ${q(0.5)} p95 ${q(0.95)} p99 ${q(0.99)} max ${q(1)} ms | über 16 ms: ${s.filter(x => x > 16.7).length}, über 33 ms: ${s.filter(x => x > 33).length}, über 50: ${s.filter(x => x > 50).length}, über 100: ${s.filter(x => x > 100).length} von ${s.length}`);
  await browser.close(); server.close(); process.exit(0);
}
const cdp = await page.context().newCDPSession(page);
const VIEWS_ONLY = arg('nur');
const views0 = [
  ['Start-Ansicht', 'g => {}'],
  ['Feld nah', "g => g.focus('field')"],
  ['Dorf', "g => g.focus('village')"],
  ['Nagelbrett', "g => g.focus('board')"],
  ['Alles (rausgezoomt)', 'g => g.showAll()'],
  ['Kino', 'g => g.setCinema(true)'],
];
const views = VIEWS_ONLY ? views0.filter(v => VIEWS_ONLY.split(',').some(n => v[0].startsWith(n))) : views0;
const stat = a => { const s = [...a].sort((x, y) => x - y); const q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0; const avg = s.reduce((x, y) => x + y, 0) / (s.length || 1); return { avg: +avg.toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +q(1).toFixed(2) }; };
const out = { version, stand: STAND, size: `${W}x${H}`, views: [] };
if (flag('profil')) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
for (const [name, fn] of views) {
  await page.evaluate(fn => { const g = window.game; if (g.cinema?.active) g.setCinema(false); new Function('return ' + fn)()(g); }, fn);
  await page.waitForTimeout(2500); // Kamera fährt hin
  await page.evaluate(() => { const m = window.__perf; m.up = []; m.re = []; m.fr = []; m.dc = []; m.on = true; });
  if (flag('profil')) await cdp.send('Profiler.start');
  if (flag('wer')) await page.evaluate(() => { window.__calls.who = {}; });
  await page.waitForTimeout(SEK * 1000);
  const prof = flag('profil') ? (await cdp.send('Profiler.stop')).profile : null;
  const r = await page.evaluate(() => {
    const m = window.__perf; m.on = false;
    const g = window.game;
    const who = window.__calls.who; window.__calls.who = null;
    return { who, up: m.up, re: m.re, fr: m.fr, dc: m.dc, heap: performance.memory ? performance.memory.usedJSHeapSize : 0,
      n: { krumel: g.krumel.length, crew: g.crewSize(), parts: g.parts.length, floaters: g.floaters.length, balls: g.balls?.length ?? 0, monsters: g.monsters?.list?.length ?? g.monsters?.mons?.length ?? -1, kacheln: g.fieldCache?.painted ?? -1, zoom: +g.zoom.toFixed(2) } };
  });
  const row = { name, fps: +(1000 / stat(r.fr).avg).toFixed(1), frame: stat(r.fr), update: stat(r.up), render: stat(r.re), calls: stat(r.dc).avg, heapMB: +(r.heap / 1048576).toFixed(1), n: r.n };
  if (prof) row.top = flag('inkl') ? topTotal(prof, 60) : topSelf(prof, 25);
  if (prof && arg('cpuprofile')) writeFileSync(arg('cpuprofile').replace('.json', `-${out.views.length}.json`), JSON.stringify(prof));
  out.views.push(row);
  console.log(`${name.padEnd(20)} fps ${String(row.fps).padStart(5)} | update ${row.update.avg} ms (p95 ${row.update.p95}) | render ${row.render.avg} ms (p95 ${row.render.p95}) | ${Math.round(row.calls)} Zeichen-Aufrufe | Heap ${row.heapMB} MB | ${JSON.stringify(r.n)}`);
  if (r.who) { const tot = r.fr.length || 1; for (const [k, v] of Object.entries(r.who).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`    ${String(Math.round(v / tot)).padStart(6)} je Bild  ${k}`); }
  if (prof) for (const t of row.top.slice(0, flag('inkl') ? 60 : 15)) console.log(`    ${t.pct.toFixed(1).padStart(5)} %  ${t.fn}  ${t.at}`);
}
if (flag('zellen')) console.log(await page.evaluate(() => { const f = window.game.field; let sp = {}, fl = 0, alive = 0, giga = 0; for (let i = 0; i < f.hp.length; i++) { if (f.hp[i] <= 0) continue; alive++; if (f.special[i]) sp[f.special[i]] = (sp[f.special[i]] || 0) + 1; if (f.flash[i] > 0) fl++; if (f.link[i] >= 0) giga++; } return JSON.stringify({ alive, fl, giga, sp, cols: f.cols, rows: f.rows }); }));
if (flag('keys')) console.log(await page.evaluate(() => [...window.__keys].slice(0, 20)));
if (flag('why')) console.log(JSON.stringify(await page.evaluate(() => Object.entries(globalThis.__fcWhy || {}).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => [(+k).toString(2), v]))));
if (arg('shot')) await page.screenshot({ path: arg('shot') });
if (arg('out')) writeFileSync(arg('out'), JSON.stringify(out, null, 1));
await browser.close();
server.close();

// Gesamtzeit je Funktion (mit allem, was sie aufruft), für --inkl
function topTotal(p, n) {
  const self = new Map();
  for (let i = 0; i < p.samples.length; i++) self.set(p.samples[i], (self.get(p.samples[i]) || 0) + (p.timeDeltas[i] || 0));
  const byId = new Map(p.nodes.map(x => [x.id, x]));
  const total = [...self.values()].reduce((a, b) => a + b, 0) || 1;
  const inc = new Map();
  const walk = (id, stack) => {
    const node = byId.get(id), cf = node.callFrame;
    const key = `${cf.functionName || '(anonym)'}|${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
    let t = self.get(id) || 0;
    const first = !stack.has(key);
    stack.add(key);
    for (const c of node.children || []) t += walk(c, stack);
    if (first) { stack.delete(key); inc.set(key, (inc.get(key) || 0) + t); }
    return t;
  };
  walk(p.nodes[0].id, new Set());
  return [...inc.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => { const [fn, at] = k.split('|'); return { fn, at, pct: (100 * t) / total }; });
}
function topSelf(p, n) {
  const dt = new Map(); // Knoten -> Zeit
  const ids = p.samples; const deltas = p.timeDeltas;
  for (let i = 0; i < ids.length; i++) dt.set(ids[i], (dt.get(ids[i]) || 0) + (deltas[i] || 0));
  const total = [...dt.values()].reduce((a, b) => a + b, 0) || 1;
  const agg = new Map();
  for (const node of p.nodes) {
    const t = dt.get(node.id) || 0; if (!t) continue;
    const cf = node.callFrame;
    const key = `${cf.functionName || '(anonym)'}|${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
    agg.set(key, (agg.get(key) || 0) + t);
  }
  return [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => { const [fn, at] = k.split('|'); return { fn, at, pct: (100 * t) / total }; });
}
