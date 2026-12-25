// Runde 27: Soundeffekte offline messen (ohne Lautsprecher), alter Stand gegen neuen.
// Start: node tools/klang-effekte.mjs [--alt=origin/develop]   (startet selbst einen Vite-Server auf Port 5178)
// Spielt typische Szenen (Graben, Nagelbrett, Kauf-Serie, Meldungen, Pack) mit festem Zufall und gibt
// RMS, lautestes 0,4-s-Fenster und Spitze in dBFS aus. Regel: Effekte nie lauter als bisher, Spitzen weicher.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const ALT = arg('alt') ?? 'origin/develop';
const PORT = 5178;
const ALT_FILE = 'src/sfx_altmessung.ts';
writeFileSync(ALT_FILE, execSync(`git show ${ALT}:src/sfx.ts`));

const vite = spawn('node_modules/.bin/vite', ['--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
const stop = () => { vite.kill(); rmSync(ALT_FILE, { force: true }); };
await new Promise((ok, bad) => {
  const t = setTimeout(() => bad(new Error('Vite startet nicht')), 30000);
  vite.stdout.on('data', d => { if (String(d).includes('Local')) { clearTimeout(t); ok(); } });
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(1); });
const browser = await chromium.launch();
try {
  const res = {};
  for (const which of ['alt', 'neu']) {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/package.json`).catch(() => {});
    page.setDefaultTimeout(0);
    res[which] = await page.evaluate(async ({ file }) => {
      const SR = 22050, SEC = 12;
      let seed = 1, fakeT = 0;
      Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      performance.now = () => fakeT * 1000 + 100000;
      const out = {};
      const SCENES = {
        'Graben (Stein)': (S, t) => { if (t % 0.11 < 0.05) S.wsfx('dig', 1, 'stone'); if (t % 0.9 < 0.05) S.wsfx('break', 1, 'stone'); },
        'Graben (Kristall)': (S, t) => { if (t % 0.11 < 0.05) S.wsfx('dig', 1, 'gem'); if (t % 0.9 < 0.05) S.wsfx('break', 1, 'gem'); },
        'Nagelbrett': (S, t, i) => { S.sfx('peg', i % 9); if (i % 7 === 0) S.sfx('bin', 0.8 + (i % 5) * 0.35); if (i % 23 === 0) S.sfx('bumper'); },
        'Kauf-Serie': (S, t, i) => { if (i % 6 === 0) S.sfx('buy'); if (i % 60 === 0) S.sfx('buymax'); },
        'Meldungen': (S, t, i) => { if (i % 9 === 0) S.sfx('coin', 1.3); if (i % 17 === 0) S.sfx('win', 1.2); if (i % 31 === 0) S.sfx('relic', 2); if (i % 47 === 0) S.sfx('tick'); },
        'Großer Moment': (S, t, i) => { if (i === 2) S.sfx('legendary'); if (i === 60) S.sfx('levelup'); if (i === 120) S.sfx('giga'); if (i === 160) S.sfx('boom'); },
        // Runde 48: Welt-Regeln (alt: bell/coin/chime, neu: eigene leise Töne). N = neuer Code.
        'Klangkristalle': (S, t, i, N) => { if (i % 5 === 0) S.sfx(N ? 'klang' : 'bell', [1, 1.125, 1.25, 1.5, 1.6667, 2][i % 6] * (N ? 1 : 0.75)); },
        'Gold steckt an': (S, t, i, N) => { if (i % 4 === 0) S.sfx(N ? 'gild' : 'coin', 0.9 + (i % 3) * 0.12); },
        'Weltenkraft': (S, t, i, N) => { if (i === 4) S.sfx(N ? 'kraft_amethyst' : 'chime'); if (i === 70) S.sfx(N ? 'kraft_glut' : 'chime'); if (i === 140) S.sfx(N ? 'kraft_tuerkis' : 'chime'); },
        // Schlanke Fassung: weiche Stelle, Werkzeug, Steindecke (alt: wucht/milestone)
        'Goldriss': (S, t, i, N) => { if (i % 30 === 2) S.sfx(N ? 'klopf' : 'wucht', N ? i / 30 | 0 : 0.85); },
        'Werkzeug passt': (S, t, i, N) => { if (i % 30 === 2) { if (N) S.sfx('passt'); S.sfx(N ? 'einspann' : 'milestone'); } },
        'Steindecke bricht': (S, t, i, N) => { if (i === 2 || i === 100) S.sfx(N ? 'deckenbruch' : 'wucht', N ? 1 : 0.85); },
        'Pack legendär': (S, t, i) => { if (i < 12) S.packSfx('rip', 1, 'gold'); if (i === 14) S.packSfx('ripdone', 1, 'gold'); if (i === 30) S.packSfx('swell', 1.5); if (i === 60) S.packSfx('legendary'); if (i === 100) S.packSfx('sparkle'); },
      };
      for (const [name, fn] of Object.entries(SCENES)) {
        seed = 4242; fakeT = 0;
        class Fake extends OfflineAudioContext {
          constructor() { super(1, SR * SEC, SR); }
          get currentTime() { return fakeT; }
          get state() { return 'running'; }
          resume() { return Promise.resolve(); }
        }
        window.AudioContext = Fake;
        const url = `/${file}?v=${Object.keys(out).length}`;
        const S = await import(url).catch(() => new Promise(ok => setTimeout(ok, 1500)).then(() => import(url + 'b')));
        S.sfx('tab');
        S.setCloseness(1);
        let i = 0;
        for (fakeT = 0.05; fakeT < SEC - 2; fakeT += 0.05, i++) fn(S, fakeT, i, file === 'src/sfx.ts');
        // den Kontext über den Bus finden: der erste Ton hat ihn gebaut
        const ac = S.audioOut().ac;
        const d = (await OfflineAudioContext.prototype.startRendering.call(ac)).getChannelData(0);
        let sum = 0, win = 0, max = 0, peak = 0; const W = SR * 0.4;
        for (let k = 0; k < d.length; k++) {
          const v = d[k] * d[k]; sum += v; win += v; peak = Math.max(peak, Math.abs(d[k]));
          if ((k + 1) % W === 0) { max = Math.max(max, Math.sqrt(win / W)); win = 0; }
        }
        const db = v => 20 * Math.log10(Math.max(1e-9, v));
        out[name] = { rms: db(Math.sqrt(sum / d.length)), max: db(max), peak: db(peak) };
      }
      return out;
    }, { file: which === 'alt' ? ALT_FILE : 'src/sfx.ts' });
    await page.close();
  }
  const f = v => v.toFixed(1).padStart(6);
  console.log(`\nSoundeffekte (Regler Standard, dBFS)   RMS alt -> neu | lautestes Fenster alt -> neu | Spitze alt -> neu   (alt = ${ALT})`);
  for (const k of Object.keys(res.neu)) {
    const a = res.alt[k], b = res.neu[k];
    console.log(`  ${k.padEnd(18)} ${f(a.rms)} -> ${f(b.rms)} | ${f(a.max)} -> ${f(b.max)} | ${f(a.peak)} -> ${f(b.peak)}`);
  }
} finally {
  await browser.close();
  stop();
}
