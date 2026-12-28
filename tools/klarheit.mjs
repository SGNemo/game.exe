// Klarheits-Check (Wunsch der Person: „zu hektisch, viel passiert ohne Klarheit und Impact“).
// Spielt feste Test-Spielstände im Browser mit angehaltener Uhr (jedes Bild = 16 ms Spielzeit, egal wie schnell der PC ist)
// und festem Zufall. Je Stand und Ort: 4 Bilder im Abstand von 1 s und Zahlen. Dazu Bilder direkt vor und nach drei
// Handgriffen (kaufen, Kugeln einwerfen, Block markieren): sieht man, dass etwas passiert ist?
// Zwei Läufe mit demselben Build weichen etwa 10 % ab, bei Teilchen und Blitzen auch mehr: kleinere Unterschiede sagen nichts.
// Die Zahlen allein urteilen nicht (ein ruhiges Bild kann trotzdem zu voll sein). Deshalb entsteht der Ordner
// `blind/`: gemischte Bildserien ohne Namen, samt Auftrag für einen Agenten, der die Änderung nicht kennt.
//
//   npm run build && npm run klarheit -- --out=<ordner>
//   npm run klarheit -- --alt=<alter build> --dist=dist --out=<ordner>     (alt gegen neu)
//   Optionen: --stand=early-1,mid-1,late1-1,late3-1  --orte=dorf,feld,brett  --ohne-aktionen  --film (dazu 3 s Film als 30 Einzelbilder je Serie)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, extname, resolve, normalize } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const OUT = resolve(arg('out', 'tools/klarheit')), ALT = arg('alt', '');
const STAENDE = arg('stand', 'early-1,mid-1,late1-1,late3-1').split(',');
const ORTE = arg('orte', 'dorf,feld,brett').split(',');
const TASTE = { dorf: '1', feld: '2', brett: '3' };
const FILM = process.argv.includes('--film');
const AKTIONEN = !process.argv.includes('--ohne-aktionen');
const BAUTEN = [...(ALT ? [['alt', resolve(ALT)]] : []), ['neu', resolve(arg('dist', 'dist'))]];
for (const [, d] of BAUTEN) if (!existsSync(join(d, 'index.html'))) { console.error('Kein Build in ' + d + ' (erst npm run build)'); process.exit(2); }
for (const o of ORTE) if (!TASTE[o]) { console.error('Unbekannter Ort ' + o); process.exit(2); }
mkdirSync(join(OUT, 'bilder'), { recursive: true });
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const serve = dir => new Promise(ok => {
  const srv = createServer((q, r) => {
    let p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    if (p === '/') p = '/index.html';
    try { const b = readFileSync(join(dir, p)); r.writeHead(200, { 'content-type': TYP[extname(p)] ?? 'application/octet-stream' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  });
  srv.listen(0, '127.0.0.1', () => ok(srv));
});
const lies = n => { const p = /\.json(\.gz)?$/.test(n) ? n : `tools/staende/${n}.json.gz`; const o = JSON.parse(p.endsWith('.gz') ? gunzipSync(readFileSync(p)).toString() : readFileSync(p, 'utf8')); return o.save ?? o; };
const JETZT = Date.parse('2026-11-04T12:00:00Z'); // fester Mittwochmittag, ohne Winterfest
const zeilen = [], fehler = [];

/** Läuft im Browser: ein kleines Bild der Spielfläche merken bzw. mit dem gemerkten vergleichen (Anteil deutlich anderer Pixel in %). */
const vergleich = merken => {
  const W = 480, H = 270, c = (window.__kl ??= Object.assign(document.createElement('canvas'), { width: W, height: H }));
  const x = c.getContext('2d', { willReadFrequently: true });
  x.clearRect(0, 0, W, H);
  for (const id of ['game', 'fx']) { const q = document.getElementById(id); if (q?.width) x.drawImage(q, 0, 0, W, H); }
  const a = x.getImageData(0, 0, W, H).data, b = window.__klAlt;
  let n = 0, hell = 0;
  if (b) for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++;
    if (a[i] + a[i + 1] + a[i + 2] > 690 && b[i] + b[i + 1] + b[i + 2] <= 690) hell++; // plötzlich fast weiß = Blitz
  }
  if (merken) window.__klAlt = a;
  return { bewegt: n / (W * H) * 100, blitz: hell / (W * H) * 100 };
};
/** Läuft im Browser: was steht gerade an Texten, Meldungen und Kästen im Bild? */
const zaehle = () => {
  const g = window.game, v = g.view, drin = (x, y) => x > v.x0 && x < v.x1 && y > v.y0 && y < v.y1;
  const st = document.getElementById('stage').getBoundingClientRect(), frei = g.freeArea?.();
  const sichtbar = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? !!e.offsetParent;
  const knoepfe = [...document.querySelectorAll('#stage button')].filter(sichtbar);
  // verdeckte Fläche: Raster über die Bühne, zählt Punkte unter HUD-Kästen
  const kaesten = [...document.querySelectorAll('#hud, #topright, #camctl, #layerbar, #drop, #actdock > *, #lane > *, #side')].filter(sichtbar).map(e => e.getBoundingClientRect());
  let zu = 0, alle = 0;
  for (let y = st.top + 10; y < st.bottom; y += 20) for (let x = st.left + 10; x < st.right; x += 20) { alle++; if (kaesten.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom)) zu++; }
  return {
    texte: g.floaters.filter(f => f.life > 0.15 && drin(f.x, f.y)).length + (g.splash ? 1 : 0),
    meldungen: [...document.querySelectorAll('#lane > *')].filter(sichtbar).length,
    knoepfe: knoepfe.length, verdeckt: zu / alle * 100,
    teilchen: g.parts.filter(p => drin(p.x, p.y)).length, frei: frei ? Math.round((frei.x1 - frei.x0) / g.viewW * 100) : 100,
  };
};
const mittel = l => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const rund = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(1)]));

for (const [bau, dir] of BAUTEN) {
  const srv = await serve(dir), url = `http://kruemel.test:${srv.address().port}/?intro=0&winterfest=0`;
  // eigener Name statt localhost: dort zeigt das Spiel das Test-Menü, und „spielt selbst“ würde mitkaufen
  const br = await chromium.launch({ args: ['--host-resolver-rules=MAP kruemel.test 127.0.0.1', '--no-proxy-server'] });
  await Promise.all(STAENDE.map(async stand => {
    const name = stand.replace(/.*[/\\]/, '').replace(/\.json(\.gz)?$/, '');
    const s = lies(stand); s.lastSave = JETZT;
    const ctx = await br.newContext({ viewport: { width: 2560, height: 1440 } }), pg = await ctx.newPage();
    pg.setDefaultTimeout(120000);
    pg.on('pageerror', e => fehler.push(`${bau} ${name}: ${e.message}`));
    pg.on('console', m => { if (m.type() === 'error' && m.text().includes('[Krümelbruch]')) fehler.push(`${bau} ${name}: ${m.text().slice(0, 200)}`); });
    await pg.addInitScript(sv => {
      let z = 4242;
      Math.random = () => { z = (z + 0x6D2B79F5) >>> 0; let t = z; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      window.__saat = n => { z = n; };
      for (const [k, v] of Object.entries({ 'kb-spiel': 'gross', 'kruemelbruch-save': sv, 'kb-seen-version': '99.0.0', 'kb-tips': '0', 'kb-cinema': '0', 'kb-boon-auto': '1', 'kb-vol-music': '0' })) localStorage.setItem(k, v);
    }, JSON.stringify(s));
    await pg.clock.install({ time: JETZT });
    await pg.goto(url);
    await pg.waitForSelector('[data-a="continue"]');
    // Uhr schon vor dem Spielstart anhalten: sonst spielt es je nach Tempo des PCs verschieden weit vor, und die Zahlen schwanken stark
    await pg.clock.pauseAt(await pg.evaluate(() => Date.now()) + 1000);
    await pg.click('[data-a="continue"]');
    // window.game ist zuerst die Leinwand mit id="game", deshalb render prüfen
    for (const bis = performance.now() + 60000; !await pg.evaluate(() => !!window.game?.render);) { if (performance.now() > bis) throw new Error('Spiel startet nicht'); await pg.clock.runFor(16); await new Promise(r => setTimeout(r, 20)); }
    await pg.evaluate(() => window.__saat(4242));
    // Ab hier läuft die Zeit nur noch auf Befehl. Gezeichnet wird nur, was auch angesehen wird (sonst dauert es ewig).
    await pg.evaluate(() => {
      const g = window.game, echt = g.render.bind(g);
      let malen = true;
      g.render = c => { if (malen) echt(c); };
      window.__malen = an => { malen = an; };
    });
    /** ms Spielzeit weiter; davon nur die letzten Bilder wirklich malen */
    const weiter = async ms => {
      const nah = ms > 100 ? 64 : Math.min(ms, 32);
      if (ms > nah) { await pg.evaluate(() => window.__malen(false)); await pg.clock.runFor(ms - nah); }
      await pg.evaluate(() => window.__malen(true)); await pg.clock.runFor(nah);
    };
    const zu = async () => { for (let i = 0; i < 4 && await pg.evaluate(() => !document.getElementById('overlay')?.hidden || !!document.querySelector('.modal.open, #modal.open')); i++) { await pg.keyboard.press('Escape'); await weiter(300); } };
    const bild = async d => { const f = `${bau}-${name}-${d}.png`; await pg.screenshot({ path: join(OUT, 'bilder', f), animations: 'disabled' }); return f; };
    await weiter(500); await zu();
    for (const ort of ORTE) {
      await pg.evaluate(() => window.__saat(777));
      await pg.keyboard.press(TASTE[ort]);
      for (let i = 0; i < 6; i++) await weiter(1000); // Kamera ankommen lassen, große Bilder entstehen in Häppchen
      await zu();
      const bilder = [], z = [];
      for (let i = 0; i < 4; i++) {
        await weiter(900); await pg.evaluate(vergleich, true); await weiter(64);
        z.push({ ...await pg.evaluate(vergleich, true), ...await pg.evaluate(zaehle) });
        bilder.push(await bild(`${ort}-${i + 1}`));
      }
      if (FILM) for (let i = 0; i < 30; i++) { await weiter(100); await bild(`${ort}-film-${String(i).padStart(2, '0')}`); }
      zeilen.push({ bau, stand: name, ort, art: 'serie', bilder, ...rund(Object.fromEntries(Object.keys(z[0]).map(k => [k, mittel(z.map(q => q[k]))]))) });
    }
    if (AKTIONEN) for (const [akt, ort] of [['kaufen', 'feld'], ['einwerfen', 'brett'], ['markieren', 'feld']]) {
      await pg.keyboard.press(TASTE[ort]); for (let i = 0; i < 4; i++) await weiter(1000);
      await zu();
      const da = await pg.evaluate(a => {
        const g = window.game;
        if (a === 'kaufen') { g.s.ore = Math.max(g.s.ore, 1e6) * 100; return true; } // nur zum Zeigen: genug Erz da
        if (a === 'einwerfen') { if (g.s.store.n < 20) { g.s.store.n += 20; g.s.store.value += 20 * Math.max(1, g.s.oreRate); } return true; }
        return true;
      }, akt);
      await weiter(500);
      // Grundrauschen: wie viel ändert sich ohne Zutun in derselben Zeit?
      await pg.evaluate(vergleich, true); await weiter(250); const ruhe = (await pg.evaluate(vergleich, true)).bewegt;
      const bilder = [await bild(`${akt}-vorher`)];
      let ging = da;
      if (akt === 'kaufen') ging = await pg.evaluate(() => { const b = [...document.querySelectorAll('#upgrades .up[aria-disabled="false"]')].find(e => e.offsetParent); b?.click(); return !!b; });
      else if (akt === 'einwerfen') ging = await pg.evaluate(() => { const b = document.getElementById('drop'); b.click(); return !b.hidden; });
      else {
        const p = await pg.evaluate(() => { const g = window.game, f = g.field, fr = g.freeArea?.() ?? { x0: 0, x1: g.viewW, y0: 0, y1: g.viewH }, mx = (fr.x0 + fr.x1) / 2, my = (fr.y0 + fr.y1) / 2; let best = null, bd = 1e9; for (let i = 0; i < f.hp.length; i++) if (f.hp[i] > 0 && !f.solid[i] && !g.fog.hidden(i)) { const b = f.width / f.cols, [x, y] = g.toScreen(f.left + (f.x(i) + 0.5) * b, (f.y(i) + 0.5) * b), d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = { x: x + g.viewX, y }; } } return best; });
        const marken = () => pg.evaluate(() => window.game.field.marks.join());
        const vor = await marken();
        if (p) await pg.mouse.click(p.x, p.y, { button: 'right' });
        await weiter(32); ging = await marken() !== vor;
      }
      await weiter(250); const nach = (await pg.evaluate(vergleich, true)).bewegt;
      bilder.push(await bild(`${akt}-gleich`)); await weiter(600); bilder.push(await bild(`${akt}-danach`));
      zeilen.push({ bau, stand: name, ort, art: akt, bilder, ging, ohne: +ruhe.toFixed(1), mit: +nach.toFixed(1) });
    }
    await ctx.close();
    console.log(`${bau} ${name} fertig`);
  }));
  await br.close(); srv.close();
}

// ---------- Zahlen ----------
const EICH = 'tools/klarheit-eichung.json';
const eich = existsSync(EICH) ? JSON.parse(readFileSync(EICH, 'utf8')) : null;
const reihen = (a, b) => STAENDE.findIndex(s => s.includes(a.stand)) - STAENDE.findIndex(s => s.includes(b.stand)) || a.ort.localeCompare(b.ort) || a.bau.localeCompare(b.bau);
const serien = zeilen.filter(z => z.art === 'serie').sort(reihen), akte = zeilen.filter(z => z.art !== 'serie').sort(reihen);
const urteil = z => !eich?.grenzen ? '–' : Object.entries(eich.grenzen).filter(([k, g]) => z[k] > g).map(([k]) => k).join(', ') || 'ok';
let md = `# Klarheits-Check\n\n${eich?.grenzen ? '' : 'Noch nicht geeicht: Die Person hat noch keine Bildserien bewertet, die Zahlen sind nur zum Vergleichen da.\n\n'}`
  + '| Stand | Ort | Build | bewegt % | Blitz % | Texte | Meldungen | Knöpfe | verdeckt % | Teilchen | über Grenze |\n|---|---|---|---|---|---|---|---|---|---|---|\n'
  + serien.map(z => `| ${z.stand} | ${z.ort} | ${z.bau} | ${z.bewegt} | ${z.blitz} | ${z.texte} | ${z.meldungen} | ${z.knoepfe} | ${z.verdeckt} | ${z.teilchen} | ${urteil(z)} |`).join('\n')
  + (!akte.length ? '' : '\n\n## Handgriffe\n\nVeränderung in der Spielwelt (ohne Leisten und Knöpfe) in 1/4 s. „mit“ sollte über „ohne“ liegen, sonst geht der Handgriff unter.\n\n| Stand | Handgriff | Build | ohne % | mit % |\n|---|---|---|---|---|\n'
  + akte.map(z => `| ${z.stand} | ${z.art} | ${z.bau} | ${z.ohne} | ${z.ging ? z.mit : 'ging nicht'} |`).join('\n'))
  + (fehler.length ? '\n\n## Fehler\n\n' + [...new Set(fehler)].map(f => '- ' + f).join('\n') : '') + '\n';
writeFileSync(join(OUT, 'bericht.md'), md);
writeFileSync(join(OUT, 'werte.json'), JSON.stringify(zeilen, null, 1));

// ---------- Blindes Urteil: gemischte Reihenfolge, Schlüssel liegt außerhalb des Ordners ----------
const blind = join(OUT, 'blind'); rmSync(blind, { recursive: true, force: true }); mkdirSync(blind);
const alle = zeilen.filter(z => z.art === 'serie' || z.ging);
const gruppen = [...new Set(alle.map(z => `${z.stand}/${z.ort}/${z.art}`))].sort(() => Math.random() - 0.5);
const schluessel = {}; let auftrag = `# Auftrag: Bilder eines Pixel-Spiels bewerten

Du kennst die Änderung nicht, um die es geht. Suche nicht danach und lies keine anderen Dateien, nur die Bilder in diesem Ordner.
Der Spieler sagt: „Mir ist es zu hektisch, viel passiert ohne Klarheit und Impact.“ Das Spiel soll gemütlich sein.

Sieh dir jede Bildserie in der Reihenfolge ihrer Nummern an und antworte je Serie in höchstens drei Sätzen:
- **Szene** (4 Bilder, je 1 s später): Was fällt zuerst auf? Findet man in 2 Sekunden, was wichtig ist? Was stört oder verdeckt etwas? Urteil: klar / geht so / zu voll.
- **Handgriff** (vorher, sofort danach, kurz danach): Was hat sich verändert? Hätte man es ohne Suchen gemerkt? Urteil: deutlich / schwach / nicht zu sehen.
- Gibt es A und B: welche Fassung ist klarer, und woran liegt es? „Kein Unterschied“ ist eine gültige Antwort.

`;
gruppen.forEach((k, n) => {
  const nr = String(n + 1).padStart(2, '0'), teile = alle.filter(z => `${z.stand}/${z.ort}/${z.art}` === k).sort(() => Math.random() - 0.5);
  auftrag += `## Serie ${nr} (${teile[0].art === 'serie' ? 'Szene' : 'Handgriff'})\n`;
  teile.forEach((z, i) => {
    const ab = teile.length > 1 ? 'AB'[i] : '';
    schluessel[nr + ab] = `${z.bau} ${k}`;
    auftrag += `${ab ? ab + ': ' : ''}${z.bilder.map((b, j) => { const f = `${nr}${ab}-${j + 1}.png`; copyFileSync(join(OUT, 'bilder', b), join(blind, f)); return f; }).join(', ')}\n`;
  });
  auftrag += '\n';
});
writeFileSync(join(blind, 'auftrag.md'), auftrag);
writeFileSync(join(OUT, 'schluessel.json'), JSON.stringify(schluessel, null, 1));
console.log('\n' + md + `\nBericht: ${join(OUT, 'bericht.md')}\nBlindes Urteil: einen frischen Agenten nur ${join(blind, 'auftrag.md')} bearbeiten lassen, danach mit schluessel.json auflösen.`);
process.exit(fehler.length ? 1 : 0);
