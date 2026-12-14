// Kleine, weiche Synth-Sounds per WebAudio (keine Dateien). Gedrosselt, abschaltbar.
const KEY = 'kruemelbruch-mute';
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem(KEY) === '1';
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
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

export function isMuted() { return muted; }
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem(KEY, m ? '1' : '0');
  if (m && ac) void ac.suspend();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0) {
  const a = ctx();
  if (!a || !master) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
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
  src.connect(f).connect(g).connect(master);
  src.start();
}

/** Spielt einen Sound, höchstens alle `gap` Sekunden pro Name. */
export function sfx(name: 'tick' | 'break' | 'boom' | 'laser' | 'giga' | 'ultra' | 'relic' | 'tear' | 'card' | 'epic' | 'legendary' | 'bin' | 'click', pitch = 1) {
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
    case 'legendary': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.6, 'triangle', 0.13, 1, i * 0.07)); noise(0.5, 0.15, 3000); break;
  }
}
