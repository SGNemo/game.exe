// Langzeit-Messung (Runde 50, Leistung): spielt das fertige Spiel im Browser viele Spielstunden am Stück, mit Bild,
// Ansichts-Wechseln, Ebenen, Kernbrüchen und Weltenbrüchen, und schreibt je Spielstunde, was wächst:
// Heap, Leinwände (Anzahl und Megapixel), DOM-Knoten, Horcher, Prozess-Speicher, Spielstand, Rechen- und Zeichenzeit.
//
//   npx vite build --minify false && node tools/langzeit.mjs --stand=<spielstand.json> [--stunden=12] [--dist=dist]
//   [--sek=5] Spielsekunden je Bild · [--schlank] Stand der schlanken Fassung · [--fenster] öffnet zwischendurch Fenster · [--snap] Heap-Abzug am Anfang und Ende
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createWriteStream } from 'node:fs';
import { join, extname, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = k => process.argv.includes(`--${k}`);
const DIST = resolve(arg('dist', 'dist')), STAND = arg('stand'), H = Number(arg('stunden', 12));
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
const save = JSON.parse(readFileSync(STAND, 'utf8'));
save.lastSave = Date.now();
const version = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8')).version;
const browser = await chromium.launch({ args: ['--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
// Jede Leinwand merkt sich, wer sie angelegt hat (Auswertung: welche Stelle sammelt Leinwände an?)
await page.addInitScript(() => {
  const o = document.createElement.bind(document);
  document.createElement = (t, ...a) => {
    const e = o(t, ...a);
    if (t === 'canvas') e.__by = (new Error().stack || '').split('\n').slice(2, 7).map(l => (l.trim().match(/^at (?:new )?([^ ]+)/) || [])[1] || '?').join(' < ');
    return e;
  };
});
// Große Leinwände nicht wirklich malen (ohne Grafikkarte frisst das fast die ganze Zeit), kleine Zwischenspeicher schon.
// clearRect bleibt echt: sonst sammelt der Browser alle save/translate-Befehle endlos (falsches Leck, ~100 MB je Spielstunde)
if (!flag('malen')) await page.addInitScript(() => {
  const P = CanvasRenderingContext2D.prototype;
  for (const k of ['drawImage', 'fillRect', 'fillText', 'strokeText', 'fill', 'stroke', 'strokeRect', 'putImageData']) {
    const o = P[k]; P[k] = function (...a) { if (this.canvas.isConnected || this.canvas.width * this.canvas.height > 2e6) return; return o.apply(this, a); };
  }
});
await page.addInitScript(([sv, ver, mute, schlank]) => {
  if (sessionStorage.getItem('kb-lang')) return;
  sessionStorage.setItem('kb-lang', '1');
  localStorage.clear();
  const o = { [schlank ? 'kruemelbruch-schlank-save' : 'kruemelbruch-save']: sv, 'kb-spiel': schlank ? 'schlank' : 'gross', 'kb-fassung': schlank ? 'schlank' : 'gross', 'kb-seen-version': ver, 'kb-tips': '0', 'kb-gfx': '"sharp"', 'kb-cinema': '0', 'kb-fps': '0', 'kb-away-save': 'false', 'kb-boon-auto': 'true', ...(mute ? { [mute]: '1' } : {}) };
  for (const k in o) localStorage.setItem(k, o[k]);
}, [JSON.stringify(save), version, flag('ton') ? '' : 'kruemelbruch-mute', flag('schlank')]);
let errors = 0;
const err = m => { if (++errors <= 8) console.error('Fehler:', m); };
page.on('pageerror', e => err(e.message));
page.on('console', m => { if (m.type() === 'error') err(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/${arg('frage') ? '?' + arg('frage') : ''}`);
await page.click('[data-a="continue"]', { timeout: 60000 });
await page.waitForFunction(() => !!window.game, null, { timeout: 60000 });
await page.waitForTimeout(2000);
for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }

const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
await page.evaluate(([sek, fenster]) => {
  const g = window.game, L = window.__lang = { t: 0, up: 0, re: [], n: 0, layers: 0, weltN: 0 };
  const or = g.render.bind(g);
  const views = ['village', 'field', 'board', 'field'];
  let autoT = 0, viewT = 0, v = 0, win = 0;
  const FENSTER = ['btn-packs', 'btn-treasure', 'btn-ultra', 'btn-boon', 'btn-kern', 'btn-settings', 'btn-log', 'btn-karte'].filter(id => document.getElementById(id));
  // Vor jedem Bild so viele Spielsekunden rechnen, dass Stunden in Minuten vergehen
  g.render = ctx => {
    const a = performance.now();
    for (let t = 0; t < sek; t += 1 / 25) g.update(1 / 25);
    const b = performance.now();
    L.up += b - a; L.n += sek; L.t += sek; autoT += sek; viewT += sek;
    if (autoT >= 10) { autoT = 0; window.dev.autoPlay(g, { kern: true, welt: true }); }
    if (viewT >= 120) {
      viewT = 0; g.focus(views[v++ % views.length]);
      if (fenster && FENSTER.length) {
        const c = document.querySelector('#panel .close'); if (c) c.click();
        else document.getElementById(FENSTER[win++ % FENSTER.length])?.click();
      }
    }
    const c = performance.now();
    or(ctx);
    L.re.push(performance.now() - c);
  };
}, [Number(arg('sek', 5)), flag('fenster')]);

async function snap(name) {
  const w = createWriteStream(name);
  const on = e => w.write(e.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
  await new Promise(r => w.end(r));
  console.log('  Heap-Abzug', name);
}
const count = async (proto, fn) => {
  const p = await cdp.send('Runtime.evaluate', { expression: proto });
  const q = await cdp.send('Runtime.queryObjects', { prototypeObjectId: p.result.objectId, objectGroup: 'lz' });
  const r = await cdp.send('Runtime.callFunctionOn', { objectId: q.objects.objectId, functionDeclaration: fn, returnByValue: true });
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'lz' });
  return r.result.value;
};
const bs = await browser.newBrowserCDPSession();
// Speicher des eigenen Seiten-Prozesses (nicht der größte aller laufenden Browser)
const rss = async () => { const { processInfo } = await bs.send('SystemInfo.getProcessInfo'); let m = 0; for (const p of processInfo) if (p.type === 'renderer') { try { m = Math.max(m, Number(readFileSync(`/proc/${p.id}/statm`, 'utf8').split(' ')[1]) * 4096 / 1048576); } catch { /* kein Linux */ } } return m; };
// --profil=SEK: CPU-Profil über SEK echte Sekunden, dann Schluss (was frisst im Zeitraffer die Zeit?)
if (arg('profil')) {
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
  await page.waitForTimeout(Number(arg('profil')) * 1000);
  const { profile: p } = await cdp.send('Profiler.stop');
  const self = new Map(); p.samples.forEach((id, i) => self.set(id, (self.get(id) || 0) + p.timeDeltas[i]));
  const all = [...self.values()].reduce((a, b) => a + b, 0), by = new Map();
  for (const n of p.nodes) { const k = `${n.callFrame.functionName || '(anonym)'}:${n.callFrame.lineNumber + 1}`; by.set(k, (by.get(k) || 0) + (self.get(n.id) || 0)); }
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${(100 * v / all).toFixed(1).padStart(5)} %  ${k}`);
  await browser.close(); server.close(); process.exit(0);
}
// --speicher: woraus der Speicher des Seiten-Prozesses besteht (malloc, Leinwände, Schrift, JavaScript …)
async function dump() {
  const ev = [], on = e => ev.push(...e.value);
  bs.on('Tracing.dataCollected', on);
  await bs.send('Tracing.start', { traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } });
  await bs.send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' });
  const done = new Promise(r => bs.once('Tracing.tracingComplete', r));
  await bs.send('Tracing.end'); await done; bs.off('Tracing.dataCollected', on);
  const { processInfo } = await bs.send('SystemInfo.getProcessInfo');
  const out = [];
  for (const e of ev) {
    const a = e.args?.dumps?.allocators; if (!a || processInfo.find(p => p.id === e.pid)?.type !== 'renderer') continue;
    for (const [k, v] of Object.entries(a)) { const z = v.attrs?.effective_size ?? v.attrs?.size; if (z && k.split('/').length <= 3) out.push([k, parseInt(z.value, 16) / 1048576]); }
  }
  return Object.fromEntries(out);
}
let saveOld = null, dumpOld = null, firstSizes = null;
for (let h = 0; ; h++) {
  await page.waitForFunction(x => window.__lang.t >= x, h * 3600, { timeout: 0, polling: 1000 });
  await cdp.send('HeapProfiler.collectGarbage');
  const cv = await count('HTMLCanvasElement.prototype', 'function(){let n=0,p=0;for(const c of this){n++;p+=c.width*c.height}return [n,+(p/1e6).toFixed(1)]}');
  const wer = await count('HTMLCanvasElement.prototype', 'function(){const m={};for(const c of this){const k=c.__by||"?";const e=m[k]=m[k]||[0,0];e[0]++;e[1]+=c.width*c.height/1e6}return Object.entries(m).sort((a,b)=>b[1][0]-a[1][0]).slice(0,8).map(([k,v])=>v[0]+"x "+v[1].toFixed(1)+" MP "+k)}');
  const au = await count('AudioNode.prototype', 'function(){return this.length}');
  const met = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const r = await page.evaluate(() => {
    const g = window.game, L = window.__lang, s = [...L.re].sort((a, b) => a - b);
    const parts = {}; let ls = 0;
    for (const [k, v] of Object.entries(g.s)) { parts[k] = JSON.stringify(v)?.length ?? 0; if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k2, v2] of Object.entries(v)) parts[k + '.' + k2] = JSON.stringify(v2)?.length ?? 0; }
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls += k.length + localStorage.getItem(k).length; }
    const lists = {};
    const see = (o, p, d) => { for (const [k, v] of Object.entries(o)) { if (!v || typeof v !== 'object') continue; const q = p + k; if (Array.isArray(v)) lists[q] = v.length; else if (v instanceof Map || v instanceof Set) lists[q] = v.size; else if (d > 0 && !ArrayBuffer.isView(v) && !(v instanceof Node) && v !== g && v !== g.s) see(v, q + '.', d - 1); } };
    see(g, '', 2);
    const out = { up: L.up / Math.max(1, L.n), med: s[s.length >> 1] ?? 0, p99: s[Math.floor(s.length * 0.99)] ?? 0, m: g.s.run.maxDepth, kb: g.s.kern.count, w: g.s.welt?.n ?? 0, lvl: g.s.xp.lvl, save: JSON.stringify(g.s).length, ls, parts, lists, heap: performance.memory.usedJSHeapSize };
    L.up = 0; L.n = 0; L.re = [];
    return out;
  });
  console.log(`${String(h).padStart(3)} h | Heap ${(r.heap / 1048576).toFixed(1)} MB | Prozess ${(await rss()).toFixed(0)} MB | Leinwände ${cv[0]} (${cv[1]} MP) | DOM ${met.Nodes} | Horcher ${met.JSEventListeners} | Ton ${au} | Stand ${(r.save / 1024).toFixed(0)} KB, localStorage ${(r.ls / 1024).toFixed(0)} KB | Logik ${r.up.toFixed(1)} ms/s | Bild ${r.med.toFixed(1)}, p99 ${r.p99.toFixed(1)} ms | ${r.m} m, KB ${r.kb}, Welt ${r.w}, Lv ${r.lvl}`);
  const grow = (a, b, min) => Object.entries(b).map(([k, v]) => [k, v - (a[k] ?? 0), v]).filter(x => x[1] > min).sort((x, y) => y[1] - x[1]).slice(0, 7).map(x => `${x[0]} +${x[1]} (${x[2]})`).join(', ');
  if (saveOld) console.log('      Stand: ' + grow(saveOld, r.parts, 400) + '\n      Listen: ' + grow(firstSizes, r.lists, 60)); else { saveOld = r.parts; firstSizes = r.lists; }
  for (const w of wer) console.log('      Leinwand: ' + w);
  if (flag('speicher')) {
    const d = await dump(); dumpOld ??= d;
    console.log('      Speicher (MB, in Klammern seit Beginn): ' + Object.entries(d).filter(([k, v]) => v > 8 || Math.abs(v - (dumpOld[k] ?? 0)) > 4).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => `${k} ${v.toFixed(0)} (${(v - (dumpOld[k] ?? 0)).toFixed(0)})`).join(', '));
  }
  if (flag('snap') && (h === 1 || h === H)) await snap(`${arg('out', '/tmp')}/langzeit-${h}h.heapsnapshot`);
  if (h >= H) break;
}
if (errors) console.log(`${errors} Fehler`);
await browser.close(); server.close();
process.exit(errors ? 1 : 0);
