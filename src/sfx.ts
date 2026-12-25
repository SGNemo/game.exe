// Kleine, weiche Synth-Sounds per WebAudio (keine Dateien). Gedrosselt, abschaltbar.
import { pauseTracks, startTracks } from './music';
const KEY = 'kruemelbruch-mute';
const KEY_MUSIC = 'kruemelbruch-music';
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let worldBus: GainNode | null = null;
let musicBus: GainNode | null = null;
/** Alle Soundeffekte laufen über diesen Bus: so bleiben sie leiser als die Musik (Wunsch der Person). */
let sfxBus: GainNode | null = null;
const KEY_VOL_MUSIC = 'kb-vol-music';
const KEY_VOL_SFX = 'kb-vol-sfx';
/** Lautstärke 0..1 aus den Einstellungen. Standard: Musik deutlich vor den Effekten. */
/** localStorage gibt es im Test/Bot nicht immer: dann Standardwerte. */
const lsGet = (k: string) => typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null;
const readVol = (k: string, d: number) => { const raw = lsGet(k), v = Number(raw); return raw !== null && isFinite(v) ? Math.max(0, Math.min(1, v)) : d; };
export const VOL_DEF = { music: 0.8, sfx: 0.4 };
let volMusic = readVol(KEY_VOL_MUSIC, VOL_DEF.music);
let volSfx = readVol(KEY_VOL_SFX, VOL_DEF.sfx);
/** Effekte sind grundsätzlich leiser gemischt: bei gleicher Regler-Stellung bleibt die Musik vorn. */
const SFX_MIX = 0.55;
/** Obergrenze der Effekt-Höhen (Hz): weich statt schrill. */
export const SFX_LOWPASS = 5200;
const SFX_COMP_TRIM = 0.38;
let muted = lsGet(KEY) === '1';
let musicOn = lsGet(KEY_MUSIC) !== '0';
const last: Record<string, number> = {};

function ctx(): AudioContext | null {
  if (muted) return null;
  if (!ac) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.18;
    master.connect(ac.destination);
    sfxBus = ac.createGain();
    sfxBus.gain.value = volSfx * SFX_MIX;
    // Runde 12: nichts Schrilles. Ein sanfter Tiefpass nimmt die spitzen Höhen, ein Kompressor fängt Spitzen ab
    // (viele Töne auf einmal werden nicht lauter als die Musik).
    const soft = ac.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = SFX_LOWPASS; soft.Q.value = 0.5;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -26; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    // Der Kompressor hebt leise Töne automatisch an (Aufhol-Verstärkung): das gleicht `SFX_COMP_TRIM` aus,
    // damit einzelne Effekte nicht lauter werden als vorher.
    const trim = ac.createGain();
    trim.gain.value = SFX_COMP_TRIM;
    sfxBus.connect(soft).connect(comp).connect(trim).connect(master);
    worldBus = ac.createGain();
    worldBus.gain.value = 0;
    worldBus.connect(sfxBus);
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

export function isMuted() { return muted; }
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem(KEY, m ? '1' : '0');
  if (m && ac) void ac.suspend();
  if (!m) startMusic();
}
export function isMusicOn() { return musicOn; }
export function setMusic(on: boolean) {
  musicOn = on;
  localStorage.setItem(KEY_MUSIC, on ? '1' : '0');
  if (musicBus && ac) musicBus.gain.setTargetAtTime(on ? musicTarget() : 0, ac.currentTime, 0.5);
  pauseTracks(!on);
  if (on) startMusic();
}

export function getVolumes() { return { music: volMusic, sfx: volSfx }; }
/** Regler in den Einstellungen (0..1), wirkt sofort und wird gespeichert. */
export function setVolumes(v: { music?: number; sfx?: number }) {
  if (v.music !== undefined) { volMusic = Math.max(0, Math.min(1, v.music)); localStorage.setItem(KEY_VOL_MUSIC, String(volMusic)); }
  if (v.sfx !== undefined) { volSfx = Math.max(0, Math.min(1, v.sfx)); localStorage.setItem(KEY_VOL_SFX, String(volSfx)); }
  if (!ac) return;
  if (sfxBus) sfxBus.gain.setTargetAtTime(volSfx * SFX_MIX, ac.currentTime, 0.1);
  if (musicBus && musicOn) musicBus.gain.setTargetAtTime(musicTarget(), ac.currentTime, 0.2);
}

/** Nähe 0..1: rausgezoomt leise Welt + etwas mehr Musik, reingezoomt Welt-Geräusche hörbar. Die Musik bleibt immer gut hörbar. */
let musicLevel = 0.6;
let duckLevel = 1;
const musicTarget = () => musicLevel * volMusic * 1.6 * duckLevel;
/** Runde 43b: Musik beim Spannungsmoment am Glücksspiel sanft leiser (true) und danach wieder normal (false). */
export function duckMusic(on: boolean) {
  const want = on ? 0.45 : 1;
  if (want === duckLevel) return;
  duckLevel = want;
  if (ac && musicBus && musicOn) musicBus.gain.setTargetAtTime(musicTarget(), ac.currentTime, on ? 0.35 : 0.9);
}
let lastClose = -1;
export function setCloseness(c: number) {
  // Leistung (Runde 50): kommt dauernd. Nur bei Änderung weitergeben, sonst sammelt der Ton über Stunden Tausende Regler-Befehle.
  if (!ac || !worldBus || Math.abs(c - lastClose) < 0.01) return;
  lastClose = c;
  worldBus.gain.setTargetAtTime(Math.max(0, Math.min(1, c)) * 0.8, ac.currentTime, 0.3);
  musicLevel = 0.62 - 0.12 * c;
  if (musicBus && musicOn) musicBus.gain.setTargetAtTime(musicTarget(), ac.currentTime, 0.6);
}

// ---------------- Höhlen-Klang: die Höhle färbt die Musik (Hall, Echo, hell/dumpf) ----------------
let caveNodes: { lp: BiquadFilterNode; dry: GainNode; wet: GainNode; echo: GainNode } | null = null;
let caveMood: [number, number, number] = [0.06, 0, 1];

/** Hall (künstlicher Raum aus abklingendem Rauschen) und Echo zwischen Musik-Filter und Ausgang. */
function caveFx(a: AudioContext, lp: BiquadFilterNode, out: AudioNode) {
  const dry = a.createGain(), wet = a.createGain(), echo = a.createGain();
  const rev = a.createConvolver();
  const len = Math.floor(a.sampleRate * 2.6), ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  rev.buffer = ir;
  const del = a.createDelay(1), fb = a.createGain(), dlp = a.createBiquadFilter();
  del.delayTime.value = 0.42; fb.gain.value = 0.38; dlp.type = 'lowpass'; dlp.frequency.value = 1600;
  lp.connect(dry).connect(out);
  lp.connect(rev).connect(wet).connect(out);
  lp.connect(del); del.connect(dlp).connect(fb).connect(del);
  dlp.connect(echo).connect(out);
  caveNodes = { lp, dry, wet, echo };
  applyCaveMood(0.01);
}
function applyCaveMood(tc: number) {
  if (!ac || !caveNodes) return;
  const [w, e, tone] = caveMood, now = ac.currentTime;
  caveNodes.wet.gain.setTargetAtTime(w * 0.5, now, tc);
  caveNodes.dry.gain.setTargetAtTime(1 - w * 0.3, now, tc);
  hallGain?.gain.setTargetAtTime(hallMix(w), now, tc);
  caveNodes.echo.gain.setTargetAtTime(e * 0.3, now, tc);
  caveNodes.lp.frequency.setTargetAtTime(Math.max(900, Math.min(5000, 3200 * tone)), now, tc);
}
/** Höhle in der Bildmitte: [Hall 0..1, Echo 0..1, Helligkeit (1 = normal)]. Wechselt sanft über ein paar Sekunden. */
export function setCaveMood(m: [number, number, number]) {
  if (m[0] === caveMood[0] && m[1] === caveMood[1] && m[2] === caveMood[2]) return;
  caveMood = m;
  applyCaveMood(1.5);
}

// ---------------- Ruhige Lo-Fi-Musik, live erzeugt (mehrere Stücke, nahtlos): music.ts ----------------
let musicTimer = 0;
const KEY_CRACKLE = 'kb-music-crackle';
const CRACKLE_MIX = 0.12;
let crackleOn = typeof localStorage !== 'undefined' && localStorage.getItem(KEY_CRACKLE) === '1';
let crackleGain: GainNode | null = null;
export function isCrackleOn() { return crackleOn; }
/** Plattenknistern unter der Musik an/aus (Standard: aus) */
export function setCrackle(on: boolean) {
  crackleOn = on;
  localStorage.setItem(KEY_CRACKLE, on ? '1' : '0');
  if (crackleGain && ac) crackleGain.gain.setTargetAtTime(on ? CRACKLE_MIX : 0, ac.currentTime, 0.3);
}

function startMusic() {
  const a = ctx();
  if (!a || !master || musicTimer || !musicOn) return;
  musicBus = a.createGain();
  musicBus.gain.value = 0;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  // Erzeugte Stücke laufen durch Tiefpass und Höhlen-Klang; fertige Songs gehen direkt auf den Musik-Bus,
  // sie sind schon abgemischt und sollen im Spiel genauso klingen wie in der Hörprobe.
  caveFx(a, lp, musicBus);
  musicBus.connect(master);
  musicBus.gain.setTargetAtTime(musicTarget(), a.currentTime, 2);
  // Knistern wie von einer Platte: nur vereinzelte leise Knackser, kein Dauer-Rauschen.
  // Wunsch der Person (Runde 11): weniger Rauschen, daher standardmäßig aus (Schalter in den Einstellungen).
  const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() < 0.0006 ? (Math.random() * 2 - 1) * 0.35 : 0;
  const crackle = a.createBufferSource();
  crackle.buffer = buf; crackle.loop = true;
  crackleGain = a.createGain(); crackleGain.gain.value = crackleOn ? CRACKLE_MIX : 0;
  const clp = a.createBiquadFilter(); clp.type = 'lowpass'; clp.frequency.value = 2500;
  crackle.connect(clp).connect(crackleGain).connect(lp);
  crackle.start();
  musicTimer = 1;
  startTracks(a, lp, musicBus);
}

/** Erste Nutzer-Geste: Ton und Musik starten (Browser erlauben vorher keinen Ton). */
/** Für die Umgebungs-Geräusche (ambsound.ts): Audio-Kontext und Ausgang, nur wenn der Ton schon läuft. */
export function audioOut(): { ac: AudioContext; master: GainNode } | null {
  return !muted && ac && master && ac.state === 'running' ? { ac, master } : null;
}

export function unlockAudio() {
  if (ctx()) startMusic();
}

let routeWorld = false;
/**
 * Runde 56: Höhlenhall für den Bruch (nicht für jeden Treffer). Wie viel, bestimmt der Ort (`caveMood`): enge Gänge
 * trocken, große Höhlen weit. Der Hall geht über den Welt-Bus, bleibt also unter Musik und Effekt-Regler.
 */
let hallBus: GainNode | null = null, hallGain: GainNode | null = null, mitHall = false;
export const HALL_MAX = 0.35;
export const hallMix = (nass: number) => Math.min(HALL_MAX, 0.03 + Math.max(0, nass) * 0.5);
function hall(a: AudioContext): GainNode | null {
  if (!hallBus && worldBus) {
    const len = Math.floor(a.sampleRate * 1.1), ir = a.createBuffer(1, len, a.sampleRate), d = ir.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5);
    const rev = a.createConvolver(), lp = a.createBiquadFilter();
    rev.buffer = ir; lp.type = 'lowpass'; lp.frequency.value = 2200;
    hallBus = a.createGain(); hallGain = a.createGain();
    hallGain.gain.value = hallMix(caveMood[0]);
    hallBus.connect(rev).connect(lp).connect(hallGain).connect(worldBus);
  }
  return hallBus;
}
/**
 * Runde 27 (gemütlicher Klang): Dichte-Bremse. Jeder Effekt-Anlass erhöht eine Last, die in ~0,6 s abklingt.
 * Viele Töne kurz hintereinander werden dadurch weicher statt lauter; derselbe Effekt mehrfach hintereinander
 * wird zusätzlich etwas leiser und leicht anders gestimmt (keine Maschinengewehr-Wiederholung).
 */
let evMul = 1, load = 0, loadT = 0;
const nameLoad: Record<string, number> = {}, nameT: Record<string, number> = {};
export const DENSITY_FREE = 3, REPEAT_SOFT = 0.12, REPEAT_MIN = 0.55;
/** Lautstärke-Faktor für einen neuen Anlass (rein, für Tests): `l` = Gesamt-Last, `n` = Last desselben Effekts. */
export function densityMul(l: number, n: number) {
  const crowd = l > DENSITY_FREE ? 1 / Math.sqrt(1 + (l - DENSITY_FREE) / DENSITY_FREE) : 1;
  return crowd * Math.max(REPEAT_MIN, 1 / (1 + n * REPEAT_SOFT));
}
/** Last abklingen lassen, Faktor setzen und Rückgabe = leichte Verstimmung bei Wiederholung (±). */
function begin(name: string, weight = 1) {
  const now = performance.now() / 1000;
  load *= Math.exp(-(now - loadT) / 0.6); loadT = now;
  const nl = (nameLoad[name] ?? 0) * Math.exp(-(now - (nameT[name] ?? 0)) / 0.8);
  evMul = densityMul(load, nl);
  load += weight; nameLoad[name] = nl + 1; nameT[name] = now;
  return 1 + (Math.random() - 0.5) * Math.min(0.08, 0.02 + nl * 0.015);
}
/** Hauptmenü: die Welt im Hintergrund läuft stumm (Effekte aus), Musik und Umgebung bleiben. Wird nicht gespeichert. */
let hushed = false;
export function hushSfx(on: boolean) { hushed = on; }
/**
 * Runde 47: Töne ganz aus (Balancing-Bot). Die Töne ziehen Zufallszahlen, aber nur, wenn seit dem letzten Ton genug
 * echte Zeit vergangen ist: dadurch lief derselbe Bot-Lauf mit gleicher Saat jedes Mal anders, je nach Rechnertempo.
 */
let noSfx = false;
export function disableSfx() { noSfx = true; }
function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0) {
  if (hushed) return;
  const a = ctx();
  if (!a || !master) return;
  const out = routeWorld && worldBus ? worldBus : sfxBus!;
  const t0 = a.currentTime + delay;
  vol *= evMul;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out);
  if (mitHall) { const b = hall(a); if (b) g.connect(b); }
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Ein gemeinsamer Rausch-Puffer (1 s) statt bei jedem Ton einen neuen zu bauen. */
let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(a: AudioContext) {
  if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
  const len = a.sampleRate, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return (noiseBuf = buf);
}

/** Kurzes Rauschen, das schnell abklingt. Filter: highpass (Standard), lowpass (dumpf) oder bandpass (Klacken). */
function noise(dur: number, vol: number, freq = 400, type: BiquadFilterType = 'highpass', delay = 0, q = 0.8) {
  if (hushed) return;
  const a = ctx();
  if (!a || !master) return;
  const t0 = a.currentTime + delay;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a);
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  if (type === 'bandpass') f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(Math.max(0.0002, vol * evMul), t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(routeWorld && worldBus ? worldBus : sfxBus!);
  if (mitHall) { const b = hall(a); if (b) g.connect(b); }
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.02);
}

/** Weicher Zupf-Ton (wie Holz-Xylofon): Sinus + leiser Oberton, sanfter Einsatz. */
function pluck(freq: number, dur: number, vol: number, delay = 0) {
  tone(freq, dur, 'sine', vol, 1, delay);
  tone(freq * 2, dur * 0.45, 'triangle', vol * 0.22, 1, delay);
  tone(freq * 4.01, dur * 0.18, 'sine', vol * 0.06, 1, delay);
}

/** Pentatonik (C-Dur ohne F und H): passt immer zur Musik und zu sich selbst, egal welche Töne zusammenkommen. */
export const PENTA = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
/** Ton der Pentatonik für einen Index (wird in den Bereich geklemmt). */
export const penta = (i: number) => PENTA[Math.max(0, Math.min(PENTA.length - 1, Math.round(i)))];
let lastNote = -1;
/** Zufälliger Ton aus einem Bereich der Pentatonik, nie zweimal hintereinander derselbe. */
function randNote(lo: number, hi: number) {
  let i = lo + Math.floor(Math.random() * (hi - lo + 1));
  if (i === lastNote) i = i < hi ? i + 1 : lo;
  lastNote = i;
  return PENTA[i];
}

/** Woraus ein Block ist: bestimmt den Abbau-Klang. */
export type Mat = 'soft' | 'stone' | 'glass' | 'magma' | 'metal' | 'gem' | 'wood';
const MAT_OF: Record<string, Mat> = {
  grass: 'soft', dirt: 'soft', loam: 'soft', stone: 'stone', hardstone: 'stone', obsidian: 'glass', magma: 'magma',
  coal: 'stone', copper: 'metal', iron: 'metal', crystal: 'gem', gold: 'metal', emerald: 'gem', stardust: 'gem',
};
/** Klang-Art eines Gesteins oder Erzes (Zonen-Erze klingen wie Edelsteine, Bäume wie Holz). */
export function matOf(ore: string | undefined, special?: string | null): Mat {
  if (special === 'tree') return 'wood';
  if (!ore) return 'stone';
  return MAT_OF[ore] ?? 'gem';
}

/** Tiefer Anteil beim Bruch (Hz) je Material; Glas und Kristall bleiben hell. */
export const TIEF_HZ: Partial<Record<Mat, number>> = { soft: 82, stone: 74, magma: 62, metal: 88, wood: 96 };
function bruchSchichten(m: Mat, v: number) {
  const hz = TIEF_HZ[m];
  if (hz) tone(hz * (0.96 + Math.random() * 0.08), 0.13, 'sine', (m === 'metal' ? 0.07 : 0.09) * v, 0.7, 0.012);
  // Rieseln: ein paar Krümel oder Steinchen fallen nach, nie zweimal im selben Takt
  if (m === 'soft') noise(0.18, 0.035 * v, 1100, 'bandpass', 0.07, 1);
  else if (m === 'stone') for (let k = 0, t = 0.08; k < 2 + (Math.random() < 0.5 ? 1 : 0); k++, t += 0.05 + Math.random() * 0.06) noise(0.03, (0.034 - k * 0.008) * v, 1500 + Math.random() * 700, 'bandpass', t, 2.5);
}

/** Runde 56: je mehr Risse, desto höher der Klick, höchstens drei Halbtöne: man hört, dass der Block gleich bricht. */
export const rissTon = (riss: number) => Math.pow(2, Math.max(0, Math.min(1, riss)) * 3 / 12);

/** Ein Biss (klein) oder Bruch (groß) in einem Material. */
function matSound(m: Mat, big: boolean, p: number) {
  // Runde 27: jeder Biss etwas anders (Tonhöhe und Stärke), damit langes Graben nicht hämmert
  p *= begin(big ? 'mat_big' : 'mat', big ? 0.6 : 0.35);
  // Runde 56: der Bruch hat jetzt drei Schichten (Knacks, tiefer Anteil, Rieseln), die sich die alte Lautstärke teilen
  const v = (big ? 0.58 : 0.6) * (0.8 + Math.random() * 0.3);
  if (big) bruchSchichten(m, v);
  switch (m) {
    case 'soft': // Erde: dumpfes Pochen, krümelig
      noise(big ? 0.14 : 0.07, 0.2 * v, 650 * p, 'lowpass');
      tone((big ? 130 : 170) * p, big ? 0.12 : 0.06, 'sine', 0.14 * v, 0.6);
      if (big) noise(0.08, 0.05, 1400 * p, 'bandpass', 0.04, 1.2);
      break;
    case 'stone': // Stein: trockenes Klacken
      noise(big ? 0.09 : 0.045, 0.16 * v, 1700 * p, 'bandpass', 0, 1.6);
      tone((big ? 240 : 300) * p, big ? 0.09 : 0.05, 'triangle', 0.1 * v, 0.55);
      if (big) noise(0.12, 0.06, 700 * p, 'lowpass', 0.03);
      break;
    case 'glass': // Obsidian: glasiges Knacken mit hellem Nachklang
      noise(big ? 0.06 : 0.035, 0.12 * v, 2600 * p, 'bandpass', 0, 2.5);
      tone((big ? 1568 : 2093) * p, big ? 0.3 : 0.1, 'sine', 0.04 * v);
      if (big) tone(1047 * p, 0.25, 'sine', 0.035, 1, 0.03);
      break;
    case 'magma': // Magma: tiefes Blubbern, kurzes Zischen
      tone((big ? 85 : 110) * p, big ? 0.22 : 0.1, 'sine', 0.18 * v, 0.7);
      noise(big ? 0.2 : 0.08, 0.06 * v, 900 * p, 'lowpass');
      if (big) tone(140 * p, 0.1, 'sine', 0.08, 1.6, 0.08);
      break;
    case 'metal': // Erz-Metall: kleines „Kling“
      noise(0.03, 0.1 * v, 2200 * p, 'bandpass', 0, 2);
      tone((big ? 880 : 1175) * p, big ? 0.22 : 0.08, 'triangle', 0.05 * v);
      tone((big ? 880 : 1175) * 2.4 * p, big ? 0.12 : 0.05, 'sine', 0.018 * v);
      break;
    case 'gem': // Kristall/Edelstein: ein Ton aus der Pentatonik
      noise(0.03, 0.07 * v, 2400 * p, 'bandpass', 0, 2.5);
      if (big) { const f = randNote(7, 13); pluck(f, 0.5, 0.06); pluck(f * 1.5, 0.35, 0.025, 0.06); }
      else pluck(randNote(8, 13), 0.16, 0.03);
      break;
    case 'wood': // Baum: hohles Klopfen
      tone((big ? 190 : 240) * p, big ? 0.14 : 0.07, 'triangle', 0.14 * v, 0.8);
      noise(big ? 0.1 : 0.05, 0.08 * v, 900 * p, 'bandpass', 0, 1.2);
      break;
  }
}

/** Geräusch aus der Welt (Krümel, Blöcke): nur hörbar, wenn man nah dran ist. `mat` = Gestein für dig/break. */
export function wsfx(name: SfxName | 'pip' | 'dig' | 'yawn', pitch = 1, mat?: Mat, riss = 0) {
  if (noSfx) return;
  routeWorld = true;
  try {
    const now = performance.now() / 1000;
    if (name === 'pip') { if (now - (last.pip ?? 0) < 0.12) return; last.pip = now; tone(900 * pitch, 0.07, 'sine', 0.06, 1.6); tone(1350 * pitch, 0.05, 'sine', 0.025, 1.2, 0.05); return; }
    if (name === 'dig') { if (now - (last.dig ?? 0) < 0.09) return; last.dig = now; matSound(mat ?? 'stone', false, pitch * rissTon(riss)); return; }
    if (name === 'break' && mat) { if (now - (last.break ?? 0) < 0.07) return; last.break = now; mitHall = true; try { matSound(mat, true, pitch); } finally { mitHall = false; } return; }
    if (name === 'yawn') { if (now - (last.yawn ?? 0) < 0.8) return; last.yawn = now; tone(500 * pitch, 0.5, 'sine', 0.05, 0.6); return; }
    sfx(name, pitch);
  } finally { routeWorld = false; }
}

/** Kauf-Serie: schnelle Käufe hintereinander steigen Ton für Ton die Tonleiter hoch (bis 6 Stufen). */
let buyStep = 0, buyT = 0;

export type SfxName = 'tick' | 'break' | 'boom' | 'laser' | 'giga' | 'ultra' | 'relic' | 'tear' | 'card' | 'epic' | 'legendary' | 'bin' | 'click' | 'bumper' | 'win' | 'portal' | 'coin' | 'riser' | 'heartbeat' | 'holo' | 'pop' | 'bell' | 'chime'
  // Runde 12: eigene Töne für Kauf, Level-Up, Nagel-Treffer und Fenster
  | 'buy' | 'buymax' | 'deny' | 'toggle' | 'levelup' | 'peg' | 'open' | 'close' | 'tab'
  // Runde 15: Upgrade-Meilenstein (Stern/Krone) und „Neues Upgrade freigeschaltet“
  | 'milestone' | 'unlock'
  // Runde 54: großer Treffer / wichtiger Kauf (tief, weich)
  | 'wucht'
  // Schlanke Fassung: weiche Stelle getroffen, Werkzeug eingespannt / abgelegt, Steindecke bricht
  | 'klopf' | 'einspann' | 'passt' | 'ablegen' | 'deckenbruch' | 'broeckeln'
  // Runde 19: Tier streicheln (weiches Schnurren + zwei helle Töne)
  | 'pet'
  // Runde 43: Glücksspiel unten – Beinahe-Treffer (zwei fallende Töne) und Würfel auf Filz (dumpfes Klacken)
  | 'nearmiss' | 'dieland'
  // Runde 48: leise Klänge der Welt-Regeln (Klangkristall, Gold steckt an, Flut, Ranke, Glut springt über) und Weltenkraft je Welt
  | 'klang' | 'gild' | 'flut' | 'ranke' | 'glimm'
  | 'kraft_amethyst' | 'kraft_gold' | 'kraft_tuerkis' | 'kraft_rosen' | 'kraft_glut';

/** Mindestabstand je Sound (s): sonst stapeln sich gleiche Töne zu Lärm. */
const GAP: Partial<Record<SfxName, number>> = { pet: 0.1, tick: 0.07, break: 0.07, bin: 0.06, peg: 0.06, tab: 0.06, open: 0.12, close: 0.12, buy: 0.04, coin: 0.06, win: 0.12, relic: 0.15, click: 0.04, bumper: 0.06, pop: 0.05, heartbeat: 0.25, epic: 0.3, legendary: 0.5, boom: 0.15, giga: 0.2, wucht: 0.5, klang: 0.14, gild: 0.12, flut: 4, ranke: 1.2, glimm: 0.5 };
/** Große Momente zählen doppelt für die Dichte-Bremse (danach klingen kleine Töne kurz weicher). */
const BIG = new Set<string>(['legendary', 'epic', 'levelup', 'giga', 'boom', 'wucht', 'deckenbruch', 'ultra', 'chime', 'holo', 'kraft_amethyst', 'kraft_gold', 'kraft_tuerkis', 'kraft_rosen', 'kraft_glut']);

/** Spielt einen Sound, höchstens alle `gap` Sekunden pro Name. Für Nagel-Treffer und Fächer ist `pitch` ein Ton-Index (siehe unten). */
export function sfx(name: SfxName, pitch = 1) {
  if (noSfx) return;
  const now = performance.now() / 1000;
  const gap = GAP[name] ?? 0.02;
  if (now - (last[name] ?? 0) < gap) return;
  last[name] = now;
  const vary = begin(name, BIG.has(name) ? 2 : 1);
  // sehr hohe Tonlagen (pitch > 1,4) nur noch halb so steil: hell, aber nie schrill. bin/peg nutzen pitch als Ton-Index.
  const soft = name === 'bin' || name === 'peg' ? pitch : pitch > 1.4 ? 1.4 + (pitch - 1.4) * 0.5 : pitch;
  const p = soft * (0.97 + Math.random() * 0.06) * vary;
  switch (name) {
    case 'tick': tone(1050 * p, 0.04, 'sine', 0.05); tone(2100 * p, 0.02, 'sine', 0.008); break;
    case 'click': tone(560 * p, 0.05, 'triangle', 0.07, 0.7); noise(0.02, 0.04, 2000 * p, 'bandpass', 0, 2); break;
    case 'break': tone(300 * p, 0.09, 'triangle', 0.12, 0.5); noise(0.06, 0.07, 1200); break;
    // Plinko-Fach: Ton aus der Pentatonik, je höher der Faktor (pitch 0.8..2.3), desto höher
    case 'bin': {
      const f = penta(4 + (pitch - 0.8) * 5 + Math.random() * 1.5);
      pluck(f, 0.22, 0.09); if (pitch > 1.6) pluck(f * 1.5, 0.3, 0.04, 0.05);
      break;
    }
    // Nagel-Treffer: sehr leises Glöckchen, Ton aus der Lage des Nagels (pitch = Index)
    case 'peg': pluck(penta(5 + (Math.round(pitch) % 9)), 0.09, 0.022); break;
    case 'boom': noise(0.35, 0.26, 420, 'lowpass'); tone(90, 0.3, 'sine', 0.24, 0.4); break;
    case 'laser': tone(1100, 0.3, 'sine', 0.045, 0.3); tone(550, 0.3, 'sine', 0.035, 0.3); break;
    case 'giga': noise(0.4, 0.24, 360, 'lowpass'); tone(70, 0.45, 'sine', 0.3, 0.5); tone(440, 0.3, 'sine', 0.07, 2, 0.05); break;
    case 'ultra': [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.07, i * 0.07, 0.6)); break;
    case 'relic': [659, 784, 988].forEach((f, i) => pluck(f, 0.35, 0.09, i * 0.08)); break;
    case 'tear': noise(0.25, 0.18, 1000, 'bandpass', 0, 0.9); tone(200, 0.3, 'triangle', 0.12, 2.4); break;
    case 'card': pluck(700 * p, 0.16, 0.1); break;
    case 'epic': [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.45, 'sine', 0.085, 1, i * 0.07)); break;
    case 'riser': tone(300 * p, 0.35, 'triangle', 0.05, 2.2); tone(600 * p, 0.35, 'sine', 0.05, 2); break;
    case 'heartbeat': tone(70 * p, 0.14, 'sine', 0.28, 0.7); tone(62 * p, 0.16, 'sine', 0.2, 0.7, 0.16); break;
    case 'holo': [784, 1047, 1319, 1568, 1319, 2093].forEach((f, i) => tone(f * p, 0.18, 'sine', 0.045, 1, i * 0.05)); break;
    case 'pop': noise(0.08, 0.04, 2400, 'bandpass', 0, 1.5); tone(1300 * p, 0.1, 'sine', 0.035, 0.5); break;
    // Runde 9: Glocken im Tiefbrett (Ton nach Spalte) und der große Glockenschlag
    case 'bell': tone(880 * p, 0.6, 'sine', 0.05); tone(880 * 2.76 * p, 0.25, 'sine', 0.012); break;
    case 'chime': [523, 659, 784, 1047].forEach((f, i) => { tone(f, 1.1, 'sine', 0.08, 1, i * 0.12); tone(f * 2.76, 0.4, 'sine', 0.015, 1, i * 0.12); }); break;
    // Sprung-Nagel: weiches „Boing“ statt Rechteck-Piepen
    case 'bumper': tone(330 * p, 0.14, 'sine', 0.07, 2); tone(660 * p, 0.08, 'triangle', 0.02, 1.6); break;
    case 'win': [784, 988, 1175].forEach((f, i) => pluck(f * p, 0.25, 0.07, i * 0.06)); break;
    case 'portal': tone(300, 0.3, 'sine', 0.09, 4); tone(1200, 0.25, 'sine', 0.03, 0.3); break;
    // Münz-Klang: zwei helle Töne, aber rund (Sinus/Dreieck statt Rechteck)
    case 'nearmiss': pluck(784 * p, 0.22, 0.06); pluck(587 * p, 0.3, 0.06, 0.13); tone(196, 0.25, 'sine', 0.05, 0.9, 0.13); break;
    case 'dieland': tone(240 * p, 0.05, 'triangle', 0.07, 0.6); noise(0.03, 0.04, 1400 * p, 'bandpass', 0, 1.2); break;
    case 'coin': tone(1319 * p, 0.07, 'triangle', 0.05); bell(1760 * p, 0.04, 0.06, 0.35); break;
    case 'legendary': duck(1.4); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.7, 'sine', 0.085, 1, i * 0.08)); pad([262, 330, 392], 1.2, 0.02, 0.05); break;
    // ---------- Runde 12 ----------
    case 'buy': {
      // Kauf: kleiner Zupfer + Münz-Glitzer. Schnelle Käufe hintereinander steigen die Tonleiter hoch.
      buyStep = now - buyT < 1.4 ? Math.min(6, buyStep + 1) : 0;
      buyT = now;
      const f = penta(5 + buyStep) * pitch;
      pluck(f, 0.2, 0.1);
      pluck(f * 1.5, 0.16, 0.035, 0.05);
      noise(0.04, 0.018, 3600, 'bandpass', 0.03, 2);
      break;
    }
    case 'buymax': // volle Stufe: kleiner Dur-Akkord nacheinander, darunter ein warmer Ton
      [523, 659, 784, 1047].forEach((f, i) => pluck(f * pitch, 0.45, 0.08, i * 0.06));
      tone(262 * pitch, 0.5, 'sine', 0.06, 1, 0.02);
      break;
    // Runde 15: Meilenstein: zwei Glöckchen hoch, pitch hebt sich mit dem Rang (Krone am hellsten); leiser als levelup
    case 'milestone':
      [659, 784, 1047].forEach((f, i) => bell(f * pitch, 0.055, i * 0.09, 0.7));
      pad([330, 392, 523].map(f => f * pitch), 0.9, 0.014, 0.04);
      break;
    // Runde 15: etwas Neues ist freigeschaltet: kurzer, heller Aufwärts-Zupfer
    case 'pet': // Schnurren (tiefes, gefiltertes Rauschen) und zwei ruhige Töne aus der Pentatonik, leiser als 'card'
      noise(0.32, 0.03, 260, 'lowpass', 0, 1.2);
      pluck(784 * p, 0.14, 0.04, 0.02); if (pitch >= 1) pluck(1047 * p, 0.18, 0.035, 0.1); break;
    case 'wucht': // ein Ton je großem Moment: ersetzt Knall und Giga-Ton, die gleich danach kämen (leiser als beide)
      last.giga = last.boom = now;
      noise(0.3, 0.14, 300, 'lowpass'); tone(92 * pitch, 0.45, 'sine', 0.25, 0.55); tone(196 * pitch, 0.3, 'triangle', 0.035, 0.75, 0.02); break;
    case 'klopf': { // Hammer auf Stein, dann springt der Riss (drei Knackser, die kleiner werden) und Gold klingt nach; pitch = Ton-Index
      const n = Math.round(pitch) % 5;
      noise(0.035, 0.15, 900, 'bandpass', 0, 1.4); tone(150, 0.13, 'triangle', 0.19, 0.55); tone(74, 0.2, 'sine', 0.18, 0.7, 0.01);
      for (let k = 0; k < 3; k++) noise(0.03, 0.075 - k * 0.018, 1500 + k * 350, 'bandpass', 0.07 + k * 0.055, 2);
      noise(0.28, 0.022, 700, 'lowpass', 0.16);
      pluck(penta(3 + n), 0.3, 0.052, 0.14); pluck(penta(5 + n), 0.4, 0.042, 0.23); break;
    }
    case 'einspann': // Holz auf Holz, zwei Klicks der Schraubzwinge, fest
      tone(190 * p, 0.09, 'triangle', 0.1, 0.6); noise(0.03, 0.05, 700, 'bandpass', 0, 1.2);
      noise(0.018, 0.045, 1800, 'bandpass', 0.1, 3); noise(0.018, 0.05, 2100, 'bandpass', 0.17, 3);
      tone(120 * p, 0.12, 'triangle', 0.09, 0.7, 0.24); break;
    case 'passt': // das richtige Werkzeug: derselbe Griff, dazu ein warmer Zweiklang, pitch färbt ihn je Sorte
      [392, 587, 784].forEach((f, i) => pluck(f * pitch, 0.4, 0.034, 0.26 + i * 0.05)); break;
    case 'ablegen': noise(0.018, 0.04, 1500, 'bandpass', 0, 3); tone(170 * p, 0.08, 'triangle', 0.07, 0.7, 0.06); break;
    case 'deckenbruch': { // tiefer Bruch, das Knacken läuft davon, Geröll rieselt, dann öffnet sich ein ruhiger Akkord
      last.wucht = last.giga = last.boom = now; duck(1.6);
      noise(0.45, 0.13, 260, 'lowpass'); tone(64, 0.7, 'sine', 0.2, 0.6); tone(128, 0.3, 'triangle', 0.05, 0.6);
      for (let k = 0, t = 0.12; k < 9; k++, t += 0.075 + k * 0.012) { noise(0.03, 0.06 * (1 - k * 0.09), 800 + (k % 3) * 420, 'bandpass', t, 1.6); if (k % 3 === 0) tone(110 - k * 4, 0.12, 'triangle', 0.045, 0.6, t); }
      noise(0.9, 0.028, 520, 'lowpass', 0.5);
      [262, 392, 523, 659].forEach((f, i) => pluck(f, 0.7, 0.032, 1.45 + i * 0.09)); pad([131, 196, 262], 1.8, 0.012, 1.4); break;
    }
    case 'broeckeln': // nach einer Pause: tiefes Grollen, dann rieselt es (leiser als der Decken-Bruch, ohne Akkord)
      noise(0.5, 0.07, 220, 'lowpass'); tone(62, 0.6, 'sine', 0.1, 0.7);
      for (let k = 0, t = 0.2; k < 11; k++, t += 0.09 + k * 0.018) noise(0.03, 0.04 * (1 - k * 0.07), 700 + (k % 4) * 330, 'bandpass', t, 1.6);
      noise(1.1, 0.018, 480, 'lowpass', 0.6); break;
    case 'unlock': [784, 988, 1319].forEach((f, i) => pluck(f, 0.18, 0.05, i * 0.05)); break;
    case 'deny': tone(196, 0.08, 'triangle', 0.08, 0.85); tone(165, 0.1, 'triangle', 0.07, 0.85, 0.09); break;
    case 'toggle': tone(pitch >= 1 ? 660 : 440, 0.06, 'triangle', 0.06, pitch >= 1 ? 1.3 : 0.75); break;
    case 'levelup': {
      // Level-Up: Glocken die Pentatonik hoch, warme Fläche darunter, Musik macht kurz Platz
      duck(1.6);
      [523, 587, 659, 784, 1047].forEach((f, i) => bell(f * pitch, 0.07, i * 0.08, 0.9));
      pad([262, 330, 392], 1.4, 0.022, 0.05);
      [1319, 1568, 2093].forEach((f, i) => tone(f, 0.25, 'sine', 0.025, 1, 0.45 + i * 0.07));
      break;
    }
    // Fenster und Reiter: kaum hörbar, nur ein weiches „Wusch“
    case 'open': noise(0.12, 0.05, 900, 'bandpass', 0, 0.7); tone(520 * p, 0.08, 'sine', 0.03, 1.25); break;
    case 'close': noise(0.1, 0.04, 700, 'bandpass', 0, 0.7); tone(560 * p, 0.08, 'sine', 0.025, 0.8); break;
    case 'tab': tone(880 * p, 0.04, 'sine', 0.03, 1.1); break;
    // ---- Runde 48: Welt-Regeln. Alles tief und weich, kurz, aus der Pentatonik, leiser als 'bell' früher ----
    case 'klang': { // Klangkristall: eine kleine Klangschale (Grundton + leiser, unharmonischer Oberton)
      const f = 392 * pitch;
      tone(f, 0.9, 'sine', 0.035); tone(f * 2.01, 0.5, 'sine', 0.009); tone(f * 0.5, 0.7, 'sine', 0.012);
      break;
    }
    case 'gild': pluck(1047 * p, 0.14, 0.028); tone(1568 * p, 0.12, 'sine', 0.008, 1, 0.04); break; // Gold steckt an: winziges „Kling“
    case 'flut': // Flut steigt: tiefes, langsames Anschwellen und zwei weiche Wellen-Töne
      pad([131, 196, 262], 3.2, 0.012, 0);
      tone(196, 1.4, 'sine', 0.03, 1.12, 0.3); tone(262, 1.6, 'sine', 0.02, 1.08, 1.1);
      break;
    case 'ranke': pluck(330 * p, 0.22, 0.03); pluck(440 * p, 0.2, 0.018, 0.09); break; // Ranke treibt aus: hölzernes Zupfen
    case 'glimm': tone(150 * p, 0.12, 'sine', 0.03, 0.8); noise(0.08, 0.012, 900, 'bandpass', 0.02, 1.5); break; // Glut springt über
    // Weltenkraft: je Welt ein eigener ruhiger Moment, Musik macht kurz Platz
    case 'kraft_amethyst':
      duck(1.2); [262, 330, 392, 523].forEach((f, i) => bell(f, 0.04, i * 0.18, 1.6)); pad([131, 196], 2, 0.012, 0.1); break;
    case 'kraft_gold':
      duck(1.2); [523, 659, 784, 1047].forEach((f, i) => pluck(f, 0.35, 0.05, i * 0.09)); pad([262, 330, 392], 1.4, 0.014, 0.05); break;
    case 'kraft_tuerkis':
      duck(1.4); pad([98, 147, 196], 2.6, 0.016, 0); [392, 440, 523].forEach((f, i) => tone(f, 0.8, 'sine', 0.03, 1.05, 0.4 + i * 0.3)); break;
    case 'kraft_rosen':
      duck(1.2); [392, 440, 523, 587, 659].forEach((f, i) => pluck(f, 0.3, 0.045, i * 0.11)); pad([196, 262], 1.6, 0.012, 0.05); break;
    case 'kraft_glut':
      duck(1.2); tone(98, 1.2, 'sine', 0.06, 0.9); pad([131, 196, 247], 1.8, 0.016, 0.05); [294, 392].forEach((f, i) => bell(f, 0.035, 0.3 + i * 0.25, 1.2)); break;
  }
}

// ---------------- Pack-Öffnen: gestaffeltes Sounddesign ----------------
// gewöhnlich = kurzer Zupfer, selten = Glöckchen, episch = Arpeggio + Wumms, legendär = Fanfare mit Chor-Fläche.

/** Weiche Fläche (mehrere verstimmte Sägezähne durch einen sich öffnenden Tiefpass). */
function pad(freqs: number[], dur: number, vol: number, delay = 0) {
  const a = ctx();
  if (!a || !master) return;
  const t0 = a.currentTime + delay;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(300, t0);
  f.frequency.exponentialRampToValueAtTime(4200, t0 + dur * 0.4);
  f.frequency.exponentialRampToValueAtTime(800, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * evMul), t0 + Math.min(0.4, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  f.connect(g).connect(sfxBus!);
  for (const fr of freqs) for (const det of [-9, 0, 8]) {
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = fr;
    o.detune.value = det;
    o.connect(f);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
}

/** Glocke: Grundton + unharmonischer Oberton, lang ausklingend. */
function bell(freq: number, vol: number, delay = 0, dur = 1.2) {
  tone(freq, dur, 'sine', vol, 1, delay);
  tone(freq * 2.76, dur * 0.5, 'sine', vol * 0.35, 1, delay);
  tone(freq * 5.4, dur * 0.25, 'sine', vol * 0.15, 1, delay);
}

/** Rauschen mit Bandpass, das von f0 nach f1 gleitet (Reißen, Woosh). */
function sweep(dur: number, vol: number, f0: number, f1: number, delay = 0, q = 1.5) {
  const a = ctx();
  if (!a || !master) return;
  const t0 = a.currentTime + delay;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * evMul), t0 + dur * 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(sfxBus!);
  src.start(t0);
}

/** Musik kurz leiser machen, damit ein großer Moment Platz hat. */
function duck(sec: number) {
  if (!ac || !musicBus || !musicOn) return;
  musicBus.gain.setTargetAtTime(musicTarget() * 0.25, ac.currentTime, 0.08);
  musicBus.gain.setTargetAtTime(musicTarget(), ac.currentTime + sec, 0.8);
}

export type PackSound = 'land' | 'rip' | 'ripdone' | 'fly' | 'common' | 'rare' | 'epic' | 'legendary' | 'tease' | 'swell' | 'hush' | 'sparkle' | 'page';

/** Pack-Sorte für eigene Reiß-Sounds (normal = Papier, moon = weich und luftig, gold = knisternde Folie, holo = glitzerndes Plastik). */
export type PackTearKind = 'normal' | 'moon' | 'gold' | 'holo';

export function packSfx(name: PackSound, pitch = 1, kind: PackTearKind = 'normal') {
  if (noSfx) return;
  const now = performance.now() / 1000;
  const gap = name === 'rip' ? 0.035 : name === 'fly' ? 0.05 : name === 'sparkle' || name === 'page' ? 0.12 : 0.02;
  if (now - (last['pk_' + name] ?? 0) < gap) return;
  last['pk_' + name] = now;
  const p = pitch * (0.97 + Math.random() * 0.06) * begin('pk_' + name, name === 'legendary' || name === 'epic' ? 2 : 0.5);
  switch (name) {
    case 'land': tone(110, 0.25, 'sine', 0.26, 0.5); noise(0.08, 0.1, 500, 'lowpass'); break;
    case 'rip':
      if (kind === 'moon') {
        // weiches Seidenpapier, ab und zu ein leises Glöckchen
        sweep(0.1, 0.24, 700 * p, 1700 * p, 0, 0.7);
        if (Math.random() < 0.35) bell(2093 * p, 0.018, 0.02, 0.6);
      } else if (kind === 'gold') {
        // Metallfolie: drei kurze, helle Knister-Stöße
        for (let i = 0; i < 3; i++) sweep(0.03, 0.14, 3000 * p, 4800 * p, i * 0.018, 3);
        tone(2600 * p, 0.04, 'sine', 0.012, 1.2);
      } else if (kind === 'holo') {
        // glattes Plastik mit Glitzer
        sweep(0.06, 0.2, 2000 * p, 4800 * p, 0, 1.3);
        tone(1800 + Math.random() * 2400, 0.09, 'sine', 0.025, 1.5);
      } else sweep(0.07, 0.35, 1500 * p, 3200 * p, 0, 0.9);
      break;
    case 'ripdone':
      if (kind === 'moon') {
        sweep(0.5, 0.3, 500, 3000, 0, 0.6); noise(0.15, 0.08, 1500, 'bandpass', 0, 0.8);
        [659, 988, 1319].forEach((f, i) => bell(f, 0.04, 0.05 + i * 0.08, 1));
      } else if (kind === 'gold') {
        sweep(0.3, 0.3, 2000, 5000, 0, 2); noise(0.15, 0.12, 3000, 'bandpass', 0, 0.8);
        tone(180, 0.3, 'triangle', 0.22, 2.5); bell(1568, 0.05, 0.08, 0.9);
      } else if (kind === 'holo') {
        sweep(0.4, 0.3, 1000, 5000, 0, 1); tone(180, 0.3, 'triangle', 0.2, 2.5);
        for (let i = 0; i < 6; i++) tone(1400 + i * 420, 0.1, 'sine', 0.025, 1.3, 0.05 + i * 0.05);
      } else { sweep(0.35, 0.36, 800, 4200, 0, 0.7); tone(180, 0.3, 'triangle', 0.18, 2.2); noise(0.2, 0.12, 2000, 'bandpass', 0, 0.8); }
      break;
    case 'fly': sweep(0.18, 0.12, 600 * p, 2400 * p, 0, 2); break;
    case 'tease': tone(880 * p, 0.08, 'sine', 0.05, 1.3); break;
    // Runde 13: Spannung vor seltenen Karten. pitch = Länge in Sekunden (anschwellendes Rauschen + leiser Ton, der mitsteigt)
    case 'swell': {
      const d = Math.max(0.4, pitch);
      sweep(d, 0.07, 300, 4200, 0, 1.6);
      tone(220, d, 'sine', 0.035, 2);
      tone(330, d, 'triangle', 0.02, 2, d * 0.35);
      break;
    }
    // Atem anhalten: kurz alles leiser, ein tiefer, weicher Ton (kurz vor legendär)
    case 'hush': duck(2.2); tone(98, 0.5, 'sine', 0.12, 0.9); break;
    // Nachglitzern: einige hohe Glöckchen aus der Pentatonik, verteilt
    case 'sparkle':
      for (let i = 0; i < 6; i++) bell([1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)] * p, 0.016, i * 0.14 + Math.random() * 0.08, 0.7);
      break;
    // Album: weiches Umblättern
    case 'page': sweep(0.14, 0.05, 900 * p, 2600 * p, 0, 0.8); break;
    case 'common':
      tone(660 * p, 0.12, 'triangle', 0.12, 1.4);
      break;
    case 'rare':
      tone(700 * p, 0.12, 'triangle', 0.12, 1.4);
      bell(1175 * p, 0.12, 0.05); bell(1568 * p, 0.09, 0.14);
      sweep(0.3, 0.06, 2400, 5000, 0.05, 2);
      break;
    case 'epic':
      duck(1.5);
      tone(80, 0.4, 'sine', 0.32, 0.5); noise(0.15, 0.14, 400, 'lowpass');
      [587, 740, 880, 1175, 1480].forEach((f, i) => bell(f * p, 0.11, 0.05 + i * 0.07, 0.9));
      pad([294, 370, 440], 1.4, 0.035, 0.05);
      sweep(0.6, 0.09, 1600, 5000, 0.1, 1.5);
      break;
    case 'legendary':
      duck(4);
      // Wumms
      tone(55, 0.9, 'sine', 0.42, 0.4); noise(0.4, 0.22, 300, 'lowpass');
      // Chor-Fläche C-Dur, groß und warm
      pad([131, 262, 330, 392, 523], 3.2, 0.05, 0.05);
      // Glocken-Arpeggio über zwei Oktaven
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 0.12, 0.1 + i * 0.09, 1.4));
      // Fanfare
      [[784, 0.85], [988, 1.0], [1175, 1.15], [1568, 1.35]].forEach(([f, d]) => { tone(f, 0.55, 'triangle', 0.04, 1, d); tone(f / 2, 0.55, 'sine', 0.08, 1, d); });
      // Glitzer-Regen
      for (let i = 0; i < 10; i++) tone(penta(9 + Math.floor(Math.random() * 5)) * 2, 0.16, 'sine', 0.025, 1, 0.4 + i * 0.15);
      sweep(1.6, 0.1, 1200, 5000, 0.2, 1.2);
      break;
  }
}
