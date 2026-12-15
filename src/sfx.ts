// Kleine, weiche Synth-Sounds per WebAudio (keine Dateien). Gedrosselt, abschaltbar.
const KEY = 'kruemelbruch-mute';
const KEY_MUSIC = 'kruemelbruch-music';
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let worldBus: GainNode | null = null;
let musicBus: GainNode | null = null;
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
    worldBus = ac.createGain();
    worldBus.gain.value = 0;
    worldBus.connect(master);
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
  if (musicBus && ac) musicBus.gain.setTargetAtTime(on ? musicLevel : 0, ac.currentTime, 0.5);
  if (on) startMusic();
}

/** Nähe 0..1: rausgezoomt leise Welt + mehr Musik (kinoartig), reingezoomt Welt-Geräusche hörbar. */
let musicLevel = 0.5;
export function setCloseness(c: number) {
  if (!ac || !worldBus) return;
  worldBus.gain.setTargetAtTime(Math.max(0, Math.min(1, c)), ac.currentTime, 0.3);
  musicLevel = 0.55 - 0.3 * c;
  if (musicBus && musicOn) musicBus.gain.setTargetAtTime(musicLevel, ac.currentTime, 0.6);
}

// ---------------- Ruhige Lo-Fi-Musik, live erzeugt ----------------
let musicTimer = 0;
let step = 0;
let nextTime = 0;
const BPM = 72;
// Fmaj7 - Em7 - Dm7 - Cmaj7 (je 2 Takte), weich und entspannt
const CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76];
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function startMusic() {
  const a = ctx();
  if (!a || !master || musicTimer || !musicOn) return;
  musicBus = a.createGain();
  musicBus.gain.value = 0;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  musicBus.connect(lp).connect(master);
  musicBus.gain.setTargetAtTime(musicLevel, a.currentTime, 2);
  // Knistern wie von einer Platte
  const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() < 0.0015 ? (Math.random() * 2 - 1) * 0.6 : (Math.random() * 2 - 1) * 0.015;
  const crackle = a.createBufferSource();
  crackle.buffer = buf; crackle.loop = true;
  const cg = a.createGain(); cg.gain.value = 0.25;
  crackle.connect(cg).connect(musicBus);
  crackle.start();
  nextTime = a.currentTime + 0.2;
  musicTimer = window.setInterval(schedule, 100);
}

function mtone(t: number, f: number, dur: number, vol: number, type: OscillatorType = 'sine', detune = 0) {
  const a = ac!;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(musicBus!);
  o.start(t); o.stop(t + dur + 0.05);
}
function mnoise(t: number, dur: number, vol: number, freq: number, type: BiquadFilterType) {
  const a = ac!;
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(musicBus!);
  src.start(t);
}

function schedule() {
  if (!ac || !musicBus) return;
  if (ac.state !== 'running') { nextTime = ac.currentTime + 0.1; return; }
  const eighth = 60 / BPM / 2;
  while (nextTime < ac.currentTime + 0.3) {
    const t = nextTime + (step % 2 ? eighth * 0.12 : 0); // leichter Swing
    const bar = Math.floor(step / 8), pos = step % 8;
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
    if (pos === 0) {
      chord.forEach((n, i) => { mtone(t + i * 0.025, hz(n), eighth * 7, 0.05, 'triangle', -6); mtone(t + i * 0.025, hz(n), eighth * 7, 0.035, 'sine', 7); });
      mtone(t, hz(chord[0] - 12), eighth * 6, 0.12, 'sine');
    }
    if (pos === 5 && bar % 2 === 1) mtone(t, hz(chord[0] - 5), eighth * 2, 0.08, 'sine');
    if (pos === 0 || pos === 5) { mtone(t, 90, 0.25, 0.22, 'sine'); }
    if (pos === 2 || pos === 6) mnoise(t, 0.18, 0.12, 1800, 'bandpass');
    if (pos % 2 === 1 || Math.random() < 0.3) mnoise(t, 0.04, 0.05, 7000, 'highpass');
    if (Math.random() < 0.18) mtone(t, hz(SCALE[Math.floor(Math.random() * SCALE.length)]), eighth * 3, 0.04, 'sine');
    nextTime += eighth;
    step++;
  }
}

/** Erste Nutzer-Geste: Ton und Musik starten (Browser erlauben vorher keinen Ton). */
export function unlockAudio() {
  if (ctx()) startMusic();
}

let routeWorld = false;
function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0) {
  const a = ctx();
  if (!a || !master) return;
  const out = routeWorld && worldBus ? worldBus : master;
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
  src.connect(f).connect(g).connect(routeWorld && worldBus ? worldBus : master);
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
export function sfx(name: 'tick' | 'break' | 'boom' | 'laser' | 'giga' | 'ultra' | 'relic' | 'tear' | 'card' | 'epic' | 'legendary' | 'bin' | 'click' | 'bumper' | 'win' | 'portal' | 'coin' | 'riser' | 'heartbeat' | 'holo', pitch = 1) {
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
  f.connect(g).connect(master);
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
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

/** Musik kurz leiser machen, damit ein großer Moment Platz hat. */
function duck(sec: number) {
  if (!ac || !musicBus || !musicOn) return;
  musicBus.gain.setTargetAtTime(0.05, ac.currentTime, 0.08);
  musicBus.gain.setTargetAtTime(musicLevel, ac.currentTime + sec, 0.8);
}

export type PackSound = 'land' | 'rip' | 'ripdone' | 'fly' | 'common' | 'rare' | 'epic' | 'legendary' | 'tease';

export function packSfx(name: PackSound, pitch = 1) {
  const now = performance.now() / 1000;
  const gap = name === 'rip' ? 0.035 : name === 'fly' ? 0.05 : 0.02;
  if (now - (last['pk_' + name] ?? 0) < gap) return;
  last['pk_' + name] = now;
  const p = pitch * (0.97 + Math.random() * 0.06);
  switch (name) {
    case 'land': tone(110, 0.25, 'sine', 0.35, 0.5); noise(0.08, 0.15, 500); break;
    case 'rip': sweep(0.07, 0.35, 1500 * p, 3200 * p, 0, 0.9); break;
    case 'ripdone': sweep(0.35, 0.5, 800, 5000, 0, 0.7); tone(180, 0.3, 'triangle', 0.25, 2.5); noise(0.2, 0.2, 2500); break;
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
