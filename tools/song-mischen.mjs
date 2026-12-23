// Fertige Songs der Person fürs Spiel abmischen: Lo-Fi über Wärme, weiche Höhen, Sättigung und leichtes Leiern
// (Wunsch der Person: wenig Rauschen, kein Knistern), Stille an Anfang und Ende weg, alle gleich laut, klein gepackt.
// Start: node tools/song-mischen.mjs --ein=<ordner mit .wav> --out=src/songs [--staerke=pur|leicht|mittel|stark] [--nur=Village Dawn] [--art=webm|wav|mp3]
// `pur` = Song klingt schon richtig: nur Stille weg, Lautheit angleichen, packen.
// Braucht ffmpeg. Die WAV-Originale gehören nicht ins (öffentliche) Repo.
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const EIN = arg('ein'), OUT = arg('out', 'src/songs'), NUR = arg('nur', ''), ART = arg('art', 'webm');
/** Ziel-Lautheit der Dateien; leiser macht erst das Spiel (SONG_GAIN in src/music.ts). */
const LUFS = -18;
/** tempo = Band läuft langsamer (auch tiefer), hoehen = Tiefpass Hz, bass/praesenz in dB, druck = Sättigung, wow/flutter = Leiern */
const STAERKE = {
  pur: null,
  leicht: { tempo: 0.98, hoehen: 9000, bass: -2, praesenz: -1.5, druck: 1.3, schwelle: 0.16, wow: 0.12, flutter: 0.01 },
  mittel: { tempo: 0.96, hoehen: 5600, bass: -3, praesenz: -3, druck: 1.8, schwelle: 0.125, wow: 0.22, flutter: 0.02 },
  stark: { tempo: 0.93, hoehen: 3600, bass: -4, praesenz: -4, druck: 2.6, schwelle: 0.1, wow: 0.38, flutter: 0.035 },
};
const S = STAERKE[arg('staerke', 'mittel')];
if (!EIN || S === undefined) { console.error('Aufruf: node tools/song-mischen.mjs --ein=<ordner> --out=<ordner> [--staerke=pur|leicht|mittel|stark]'); process.exit(1); }

const STILLE = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05';
const KETTE = [
  STILLE, 'areverse', STILLE, 'afade=t=in:d=0.6', 'areverse', 'afade=t=in:d=0.04',
  ...(S ? [
  `asetrate=48000*${S.tempo}`, 'aresample=48000',
  'highpass=f=32', `bass=g=${S.bass}:f=85:w=0.8`, 'equalizer=f=260:t=o:w=1.4:g=1.5', `equalizer=f=3000:t=o:w=1.6:g=${S.praesenz}`,
  `acompressor=threshold=${S.schwelle}:ratio=2:attack=30:release=350:knee=6:makeup=1`,
  `volume=${S.druck}`, 'asoftclip=type=tanh:oversample=4', `volume=${1 / S.druck}`,
  `lowpass=f=${S.hoehen}:p=2`, `lowpass=f=${Math.round(S.hoehen * 1.5)}:p=1`,
  `vibrato=f=0.55:d=${S.wow}`, `vibrato=f=6.3:d=${S.flutter}`,
  ] : ['highpass=f=20']),
].join(',');
const PACKEN = { webm: ['-c:a', 'libopus', '-b:a', '96k'], mp3: ['-c:a', 'libmp3lame', '-b:a', '192k'], wav: ['-c:a', 'pcm_s16le'] }[ART];

const tmp = mkdtempSync(path.join(tmpdir(), 'song-'));
mkdirSync(OUT, { recursive: true });
const FF = ['-hide_banner', '-nostats', '-y'];
async function mische(datei) {
  const name = path.basename(datei, '.wav'), roh = path.join(tmp, name + '.wav');
  const ziel = path.join(OUT, name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.' + ART);
  await run('ffmpeg', [...FF, '-i', path.join(EIN, datei), '-map', '0:a', '-map_metadata', '-1', '-af', KETTE, '-ar', '48000', '-c:a', 'pcm_s24le', roh]);
  const mess = async f => {
    const { stderr } = await run('ffmpeg', [...FF, '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1 << 26 });
    const ende = stderr.slice(stderr.lastIndexOf('Summary:'));
    return { lufs: Number(/I:\s+(-?[\d.]+)/.exec(ende)[1]), spitze: Number(/Peak:\s+(-?[\d.]+)/.exec(ende)[1]) };
  };
  const vor = await mess(roh);
  await run('ffmpeg', [...FF, '-i', roh, '-af', `volume=${(LUFS - vor.lufs).toFixed(2)}dB`, ...PACKEN, '-map_metadata', '-1', '-fflags', '+bitexact', ziel]);
  const nach = await mess(ziel);
  console.log(`${path.basename(ziel)}: ${nach.lufs} LUFS, Spitze ${nach.spitze} dB`);
}
try {
  const alle = readdirSync(EIN).filter(f => f.endsWith('.wav') && (!NUR || path.basename(f, '.wav') === NUR));
  const schlange = [...alle];
  await Promise.all(Array.from({ length: 3 }, async () => { while (schlange.length) await mische(schlange.shift()); }));
} finally { rmSync(tmp, { recursive: true, force: true }); }
