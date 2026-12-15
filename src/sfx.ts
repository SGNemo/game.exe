// Kleine, weiche Synth-Sounds per WebAudio (keine Dateien). Gedrosselt, abschaltbar.
import { startTracks } from './music';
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
const readVol = (k: string, d: number) => { const v = Number(localStorage.getItem(k)); return localStorage.getItem(k) !== null && isFinite(v) ? Math.max(0, Math.min(1, v)) : d; };
export const VOL_DEF = { music: 0.8, sfx: 0.4 };
let volMusic = readVol(KEY_VOL_MUSIC, VOL_DEF.music);
let volSfx = readVol(KEY_VOL_SFX, VOL_DEF.sfx);
/** Effekte sind grundsätzlich leiser gemischt: bei gleicher Regler-Stellung bleibt die Musik vorn. */
const SFX_MIX = 0.55;
let muted = localStorage.getItem(KEY) === '1';
let musicOn = localStorage.getItem(KEY_MUSIC) !== '0';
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
    sfxBus.connect(master);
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
const musicTarget = () => musicLevel * volMusic * 1.6;
export function setCloseness(c: number) {
  if (!ac || !worldBus) return;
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
  musicBus.connect(lp);
  caveFx(a, lp, master);
  musicBus.gain.setTargetAtTime(musicTarget(), a.currentTime, 2);
  // Knistern wie von einer Platte: nur vereinzelte leise Knackser, kein Dauer-Rauschen.
  // Wunsch der Person (Runde 11): weniger Rauschen, daher standardmäßig aus (Schalter in den Einstellungen).
  const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() < 0.0006 ? (Math.random() * 2 - 1) * 0.35 : 0;
  const crackle = a.createBufferSource();
  crackle.buffer = buf; crackle.loop = true;
  crackleGain = a.createGain(); crackleGain.gain.value = crackleOn ? CRACKLE_MIX : 0;
  const clp = a.createBiquadFilter(); clp.type = 'lowpass'; clp.frequency.value = 2500;
  crackle.connect(clp).connect(crackleGain).connect(musicBus);
  crackle.start();
  musicTimer = 1;
  startTracks(a, musicBus);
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
/** Hauptmenü: die Welt im Hintergrund läuft stumm (Effekte aus), Musik und Umgebung bleiben. Wird nicht gespeichert. */
let hushed = false;
export function hushSfx(on: boolean) { hushed = on; }
function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0) {
  if (hushed) return;
  const a = ctx();
  if (!a || !master) return;
  const out = routeWorld && worldBus ? worldBus : sfxBus!;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol: number, hp = 400) {
  if (hushed) return;
  const a = ctx();
  if (!a || !master) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(routeWorld && worldBus ? worldBus : sfxBus!);
  src.start();
}

/** Geräusch aus der Welt (Krümel, Blöcke): nur hörbar, wenn man nah dran ist. */
export function wsfx(name: Parameters<typeof sfx>[0] | 'pip' | 'dig' | 'yawn', pitch = 1) {
  routeWorld = true;
  try {
    const now = performance.now() / 1000;
    if (name === 'pip') { if (now - (last.pip ?? 0) < 0.12) return; last.pip = now; tone(900 * pitch, 0.07, 'sine', 0.07, 1.6); tone(1350 * pitch, 0.05, 'sine', 0.03, 1.2, 0.05); return; }
    if (name === 'dig') { if (now - (last.dig ?? 0) < 0.09) return; last.dig = now; noise(0.05, 0.12, 900 * pitch); tone(180 * pitch, 0.06, 'triangle', 0.08, 0.6); return; }
    if (name === 'yawn') { if (now - (last.yawn ?? 0) < 0.8) return; last.yawn = now; tone(500 * pitch, 0.5, 'sine', 0.06, 0.6); return; }
    sfx(name, pitch);
  } finally { routeWorld = false; }
}

/** Spielt einen Sound, höchstens alle `gap` Sekunden pro Name. */
export function sfx(name: 'tick' | 'break' | 'boom' | 'laser' | 'giga' | 'ultra' | 'relic' | 'tear' | 'card' | 'epic' | 'legendary' | 'bin' | 'click' | 'bumper' | 'win' | 'portal' | 'coin' | 'riser' | 'heartbeat' | 'holo' | 'pop' | 'bell' | 'chime', pitch = 1) {
  const now = performance.now() / 1000;
  const gap = name === 'tick' ? 0.05 : name === 'break' || name === 'bin' ? 0.07 : 0.02;
  if (now - (last[name] ?? 0) < gap) return;
  last[name] = now;
  const p = pitch * (0.95 + Math.random() * 0.1);
  switch (name) {
    case 'tick': tone(1400 * p, 0.04, 'triangle', 0.08); break;
    case 'click': tone(520 * p, 0.06, 'square', 0.06, 0.6); break;
    case 'break': tone(300 * p, 0.09, 'triangle', 0.12, 0.5); noise(0.06, 0.08, 1200); break;
    case 'bin': tone(660 * p, 0.12, 'sine', 0.12); tone(990 * p, 0.12, 'sine', 0.06, 1, 0.04); break;
    case 'boom': noise(0.35, 0.5, 80); tone(90, 0.3, 'sine', 0.4, 0.4); break;
    case 'laser': tone(1800, 0.35, 'sawtooth', 0.07, 0.15); tone(900, 0.35, 'square', 0.04, 0.2); break;
    case 'giga': noise(0.4, 0.4, 60); tone(70, 0.45, 'sine', 0.5, 0.5); tone(440, 0.3, 'triangle', 0.12, 2, 0.05); break;
    case 'ultra': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'sine', 0.14, 1, i * 0.07)); break;
    case 'relic': [659, 831, 988].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 1, i * 0.08)); break;
    case 'tear': noise(0.25, 0.35, 900); tone(200, 0.3, 'triangle', 0.2, 3); break;
    case 'card': tone(700 * p, 0.12, 'triangle', 0.12, 1.5); break;
    case 'epic': [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.4, 'sine', 0.13, 1, i * 0.06)); break;
    case 'riser': tone(300 * p, 0.35, 'sawtooth', 0.05, 2.2); tone(600 * p, 0.35, 'sine', 0.06, 2); break;
    case 'heartbeat': tone(70 * p, 0.12, 'sine', 0.45, 0.7); tone(62 * p, 0.14, 'sine', 0.35, 0.7, 0.16); break;
    case 'holo': [1047, 1319, 1568, 2093, 1568, 2637].forEach((f, i) => tone(f * p, 0.18, 'sine', 0.08, 1, i * 0.045)); break;
    case 'pop': noise(0.12, 0.05, 2600); tone(1500 * p, 0.12, 'sine', 0.035, 0.45); break;
    // Runde 9: Glocken im Tiefbrett (Ton nach Spalte) und der große Glockenschlag
    case 'bell': tone(880 * p, 0.6, 'sine', 0.05); tone(880 * 2.76 * p, 0.25, 'sine', 0.015); break;
    case 'chime': [523, 659, 784, 1047].forEach((f, i) => { tone(f, 1.1, 'sine', 0.09, 1, i * 0.12); tone(f * 2.76, 0.4, 'sine', 0.02, 1, i * 0.12); }); break;
    case 'bumper': tone(420 * p, 0.1, 'square', 0.05, 2.2); break;
    case 'win': [784, 988, 1175].forEach((f, i) => tone(f * p, 0.18, 'square', 0.06, 1, i * 0.05)); break;
    case 'portal': tone(300, 0.3, 'sine', 0.1, 4); tone(1200, 0.25, 'triangle', 0.04, 0.3); break;
    case 'coin': tone(1318, 0.06, 'square', 0.06); tone(1760, 0.18, 'square', 0.06, 1, 0.06); break;
    case 'legendary': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.6, 'triangle', 0.13, 1, i * 0.07)); noise(0.5, 0.15, 3000); break;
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
  g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.4, dur * 0.25));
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
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.2);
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

export type PackSound = 'land' | 'rip' | 'ripdone' | 'fly' | 'common' | 'rare' | 'epic' | 'legendary' | 'tease';

/** Pack-Sorte für eigene Reiß-Sounds (normal = Papier, moon = weich und luftig, gold = knisternde Folie, holo = glitzerndes Plastik). */
export type PackTearKind = 'normal' | 'moon' | 'gold' | 'holo';

export function packSfx(name: PackSound, pitch = 1, kind: PackTearKind = 'normal') {
  const now = performance.now() / 1000;
  const gap = name === 'rip' ? 0.035 : name === 'fly' ? 0.05 : 0.02;
  if (now - (last['pk_' + name] ?? 0) < gap) return;
  last['pk_' + name] = now;
  const p = pitch * (0.97 + Math.random() * 0.06);
  switch (name) {
    case 'land': tone(110, 0.25, 'sine', 0.35, 0.5); noise(0.08, 0.15, 500); break;
    case 'rip':
      if (kind === 'moon') {
        // weiches Seidenpapier, ab und zu ein leises Glöckchen
        sweep(0.1, 0.24, 700 * p, 1700 * p, 0, 0.7);
        if (Math.random() < 0.35) bell(2093 * p, 0.018, 0.02, 0.6);
      } else if (kind === 'gold') {
        // Metallfolie: drei kurze, helle Knister-Stöße
        for (let i = 0; i < 3; i++) sweep(0.03, 0.2, 3800 * p, 6200 * p, i * 0.018, 6);
        tone(3100 * p, 0.04, 'square', 0.012, 1.2);
      } else if (kind === 'holo') {
        // glattes Plastik mit Glitzer
        sweep(0.06, 0.28, 2400 * p, 7000 * p, 0, 1.3);
        tone(1800 + Math.random() * 2400, 0.09, 'sine', 0.025, 1.5);
      } else sweep(0.07, 0.35, 1500 * p, 3200 * p, 0, 0.9);
      break;
    case 'ripdone':
      if (kind === 'moon') {
        sweep(0.5, 0.4, 500, 3000, 0, 0.6); noise(0.15, 0.12, 1500);
        [659, 988, 1319].forEach((f, i) => bell(f, 0.04, 0.05 + i * 0.08, 1));
      } else if (kind === 'gold') {
        sweep(0.3, 0.42, 2500, 8000, 0, 4); noise(0.15, 0.2, 4000);
        tone(180, 0.3, 'triangle', 0.22, 2.5); bell(1568, 0.05, 0.08, 0.9);
      } else if (kind === 'holo') {
        sweep(0.4, 0.42, 1200, 9000, 0, 1); tone(180, 0.3, 'triangle', 0.2, 2.5);
        for (let i = 0; i < 6; i++) tone(1400 + i * 420, 0.1, 'sine', 0.025, 1.3, 0.05 + i * 0.05);
      } else { sweep(0.35, 0.5, 800, 5000, 0, 0.7); tone(180, 0.3, 'triangle', 0.25, 2.5); noise(0.2, 0.2, 2500); }
      break;
    case 'fly': sweep(0.18, 0.12, 600 * p, 2400 * p, 0, 2); break;
    case 'tease': tone(880 * p, 0.08, 'sine', 0.05, 1.3); break;
    case 'common':
      tone(660 * p, 0.12, 'triangle', 0.12, 1.4);
      break;
    case 'rare':
      tone(700 * p, 0.12, 'triangle', 0.12, 1.4);
      bell(1175 * p, 0.12, 0.05); bell(1568 * p, 0.09, 0.14);
      sweep(0.3, 0.08, 3000, 9000, 0.05, 3);
      break;
    case 'epic':
      duck(1.5);
      tone(80, 0.4, 'sine', 0.45, 0.5); noise(0.15, 0.2, 200);
      [587, 740, 880, 1175, 1480].forEach((f, i) => bell(f * p, 0.11, 0.05 + i * 0.07, 0.9));
      pad([294, 370, 440], 1.4, 0.035, 0.05);
      sweep(0.6, 0.12, 2000, 12000, 0.1, 2);
      break;
    case 'legendary':
      duck(4);
      // Wumms
      tone(55, 0.9, 'sine', 0.6, 0.4); noise(0.4, 0.35, 60);
      // Chor-Fläche C-Dur, groß und warm
      pad([131, 262, 330, 392, 523], 3.2, 0.05, 0.05);
      // Glocken-Arpeggio über zwei Oktaven
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 0.12, 0.1 + i * 0.09, 1.4));
      // Fanfare
      [[784, 0.85], [988, 1.0], [1175, 1.15], [1568, 1.35]].forEach(([f, d]) => { tone(f, 0.5, 'square', 0.05, 1, d); tone(f / 2, 0.5, 'triangle', 0.08, 1, d); });
      // Glitzer-Regen
      for (let i = 0; i < 14; i++) tone(2000 + Math.random() * 3000, 0.12, 'sine', 0.04, 1, 0.4 + i * 0.12);
      sweep(1.6, 0.14, 1500, 14000, 0.2, 1.2);
      break;
  }
}
