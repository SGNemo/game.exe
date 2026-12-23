// Runde 16: Lautstärke von Musik-Stücken und Umgebungs-Klängen messen (offline, ohne Lautsprecher).
// Start: node tools/klang-messen.mjs [--sek=40] [--nur=musik|songs|umgebung]   (startet selbst einen Vite-Server auf Port 5179)
// Ausgabe: RMS (Durchschnitt) und lautestes 0,4-s-Fenster in dBFS je Stück bzw. je Ort.
// Regel der Person: Umgebung leiser als Musik, nichts lauter als bisher.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // vorinstalliert oder per npm i -D playwright

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const SEK = Number(arg('sek') ?? 40);
const NUR = arg('nur') ?? ''; // musik | songs | umgebung
const PORT = 5179;

const vite = spawn('node_modules/.bin/vite', ['--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((ok, bad) => {
  const t = setTimeout(() => bad(new Error('Vite startet nicht')), 30000);
  vite.stdout.on('data', d => { if (String(d).includes('Local')) { clearTimeout(t); ok(); } });
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { vite.kill(); process.exit(1); });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(`http://localhost:${PORT}/package.json`).catch(() => {});
  page.setDefaultTimeout(0);
  const out = await page.evaluate(async ({ SEK, NUR }) => {
    // fester Zufall, damit alt und neu vergleichbar sind
    let seed = 12345;
    Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const db = v => (20 * Math.log10(Math.max(1e-9, v))).toFixed(1);
    async function measure(fill, sec) {
      const ac = new OfflineAudioContext(1, 22050 * sec, 22050);
      fill(ac, ac.destination);
      const d = (await ac.startRendering()).getChannelData(0);
      let sum = 0, win = 0, max = 0, peak = 0;
      const W = 22050 * 0.4;
      for (let i = 0; i < d.length; i++) {
        const v = d[i] * d[i]; sum += v; win += v; peak = Math.max(peak, Math.abs(d[i]));
        if ((i + 1) % W === 0) { max = Math.max(max, Math.sqrt(win / W)); win = 0; }
      }
      return { rms: Math.sqrt(sum / d.length), max, peak };
    }
    const mus = await import('/src/music.ts'), data = await import('/src/data/music.ts'), songs = await import('/src/songs/index.ts'), amb = await import('/src/ambsound.ts');
    const tracks = [];
    for (let i = NUR === 'songs' ? data.TRACKS.findIndex(data.isSong) : 0; i < (NUR === 'umgebung' ? 0 : data.TRACKS.length); i++) {
      seed = 777 + i;
      // fertige Songs: Datei entpacken und mit der Spiel-Lautstärke abspielen
      const song = data.isSong(data.TRACKS[i]);
      const buf = song && await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await (await fetch(songs.songUrl(data.TRACKS[i].song))).arrayBuffer());
      const r = await measure((ac, dst) => {
        if (!song) return mus.renderTrack(ac, dst, i, 130);
        const src = ac.createBufferSource(), g = ac.createGain();
        src.buffer = buf; g.gain.value = mus.SONG_GAIN; src.connect(g).connect(dst); src.start();
      }, 130);
      tracks.push({ name: data.TRACKS[i].name, neu: !!data.TRACKS[i].need, rms: db(r.rms), max: db(r.max), peak: db(r.peak) });
    }
    const S = amb.AMB_SILENT;
    const SCENES = {
      'Dorf Tag': [{ wind: 0.5, birds: 1 }, { smith: 0.8, mill: 0.5, bell: 0.6 }],
      'Dorf Nacht': [{ wind: 0.5, crickets: 1, fire: 0.3 }, { owl: 1 }],
      'Lagerfeuer': [{ wind: 0.4, crickets: 1, fire: 1 }, { owl: 1 }],
      'Tropfsteinhöhle': [{ drip: 1, hum: 0.45 }, { water: 0.45 }],
      'Glühwurm-See': [{ drip: 1, hum: 0.5 }, { water: 1 }],
      'Kristallgrotte': [{ drip: 0.45, hum: 0.6 }, { chime: 1 }],
      'Eishöhle': [{ drip: 0.45, hum: 0.75 }, { chime: 0.9 }],
      'Flüsterhalle': [{ drip: 0.45, hum: 0.45 }, { hollow: 1 }],
      'Uhrwerkhalle': [{ drip: 0.45, hum: 0.9 }, { tick: 1 }],
      'Die Leere': [{ drip: 0.45, hum: 1 }, { chime: 0.5, hollow: 0.8 }],
      'Magmakammer': [{ hum: 1, lava: 1 }, {}],
      'Spielstube': [{ fire: 0.9, drip: 0.15, hum: 0.35 }, { murmur: 1 }],
      'Tiergarten-Gebiet': [{ wind: 0.35, crickets: 1 }, { water: 0.7, owl: 0.8, frogs: 0.8 }],
      // Runde 48: Welten (Höhle + Welt-Klang, ungefähr wie WELT_MIX × WELT_AMB) und Winterfest im Dorf
      'Amethystwelt': [{ drip: 0.6, hum: 0.6 }, { glass: 0.55, chime: 0.25, hollow: 0.2 }],
      'Goldwelt': [{ drip: 0.6, hum: 0.6 }, { glass: 0.25, chime: 0.17, fire: 0.2 }],
      'Türkiswelt (Flut)': [{ drip: 0.6, hum: 0.6 }, { water: 0.95, drip: 0.65 }],
      'Rosenwelt': [{ drip: 0.6, hum: 0.6 }, { crickets: 0.25, water: 0.14, owl: 0.11 }],
      'Glutwelt': [{ drip: 0.6, hum: 0.6 }, { fire: 0.33, lava: 0.25, hollow: 0.17 }],
      'Winterfest Nacht': [{ wind: 0.5, crickets: 0, fire: 0.3, owl: 1 }, { jingle: 0.7 }],
    };
    const scenes = [];
    for (const [name, [old, add]] of Object.entries(NUR === 'musik' ? {} : SCENES)) {
      seed = 4242; const a = await measure((ac, dst) => amb.renderAmbience(ac, dst, { ...S, ...old }, SEK), SEK);
      seed = 4242; const b = await measure((ac, dst) => amb.renderAmbience(ac, dst, { ...S, ...old, ...add }, SEK), SEK);
      seed = 4242; const c = await measure((ac, dst) => amb.renderAmbience(ac, dst, { ...S, ...add }, SEK), SEK);
      scenes.push({ name, nurRms: db(c.rms), nurPeak: db(c.peak), alt: db(a.rms), neu: db(b.rms), altMax: db(a.max), neuMax: db(b.max), altPeak: db(a.peak), neuPeak: db(b.peak) });
    }
    return { tracks, scenes };
  }, { SEK, NUR });
  console.log('\nMusik (130 s je Stück, dBFS)  RMS / lautestes Fenster / Spitze');
  for (const t of out.tracks) console.log(`${t.neu ? '*' : ' '} ${t.name.padEnd(20)} ${t.rms.padStart(6)} ${t.max.padStart(6)} ${t.peak.padStart(6)}`);
  console.log(`\nUmgebung (${SEK} s, Regler 100 %, dBFS)  RMS alt -> neu | lautestes Fenster alt -> neu | Spitze alt -> neu | nur die neuen Klänge RMS/Spitze`);
  console.log('  (Spitzen schwanken etwas, weil der Zufall der alten Geräusche anders verteilt wird)');
  for (const s of out.scenes) console.log(`  ${s.name.padEnd(16)} ${s.alt.padStart(6)} -> ${s.neu.padStart(6)} | ${s.altMax.padStart(6)} -> ${s.neuMax.padStart(6)} | ${s.altPeak.padStart(6)} -> ${s.neuPeak.padStart(6)} | ${s.nurRms.padStart(6)} / ${s.nurPeak.padStart(6)}`);
} finally {
  await browser.close();
  vite.kill();
}
