// Lo-Fi-Musik, live erzeugt (keine Dateien, keine Lizenzfragen): mehrere Stücke mit eigener
// Tonart, eigenem Tempo und eigenen Instrumenten. Sie laufen endlos und gehen nahtlos ineinander
// über: Das nächste Stück setzt auf einen Taktanfang ein, blendet über einige Takte ein, während das
// alte ohne Schlagzeug ausklingt. Jede Runde variiert (Melodie, Schlagzeug, Füllungen).

export interface Track {
  name: string;
  bpm: number;
  /** ein Akkord pro Takt (MIDI-Noten, tiefste zuerst) */
  chords: number[][];
  /** Tonleiter für Melodie und Arpeggios */
  scale: number[];
  /** Klangfarbe der Flächen und Melodie */
  pad: 'warm' | 'keys' | 'bell' | 'pluck' | 'glass';
  lead: 'sparse' | 'arp' | 'motif' | 'bell';
  drums: 'boom' | 'soft' | 'shuffle' | 'brush' | 'half';
  swing: number;
  /** Höhen-Filter in Hz: tiefer = dumpfer */
  tone: number;
  rain?: boolean;
}

// Akkorde: C4 = 60
export const TRACKS: Track[] = [
  { name: 'Krümel-Kaffee', bpm: 72, chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],
    scale: [60, 62, 64, 67, 69, 72, 74, 76], pad: 'warm', lead: 'sparse', drums: 'boom', swing: 0.12, tone: 1800 },
  { name: 'Stollen-Regen', bpm: 68, chords: [[57, 60, 64, 67, 71], [53, 57, 60, 64], [48, 52, 55, 59, 62], [55, 59, 62, 64]],
    scale: [57, 60, 62, 64, 67, 69, 72, 76], pad: 'keys', lead: 'motif', drums: 'soft', swing: 0.15, tone: 1500, rain: true },
  { name: 'Fackelschein', bpm: 80, chords: [[50, 53, 57, 60, 64], [55, 59, 64, 65], [48, 52, 55, 59, 62], [57, 61, 64, 67, 70]],
    scale: [62, 64, 65, 67, 69, 72, 74, 77], pad: 'keys', lead: 'arp', drums: 'shuffle', swing: 0.18, tone: 2000 },
  { name: 'Kristallhöhle', bpm: 64, chords: [[51, 55, 58, 62], [48, 51, 55, 58], [44, 48, 51, 55], [46, 50, 53, 55]],
    scale: [63, 65, 67, 70, 72, 75, 77, 79], pad: 'glass', lead: 'bell', drums: 'half', swing: 0.08, tone: 2400 },
  { name: 'Dorfabend', bpm: 76, chords: [[55, 59, 62, 66], [59, 62, 66, 69], [48, 52, 55, 59], [48, 51, 55, 57]],
    scale: [62, 64, 66, 67, 69, 71, 74, 76], pad: 'pluck', lead: 'motif', drums: 'brush', swing: 0.14, tone: 1700 },
  { name: 'Tiefe Schächte', bpm: 70, chords: [[52, 55, 59, 62, 66], [48, 52, 55, 59], [45, 48, 52, 55, 59], [47, 51, 54, 57]],
    scale: [59, 62, 64, 66, 67, 71, 74, 76], pad: 'warm', lead: 'sparse', drums: 'half', swing: 0.1, tone: 1300 },
  { name: 'Sternenstaub', bpm: 74, chords: [[53, 57, 60, 64, 67], [55, 58, 62, 65], [50, 53, 57, 60], [52, 55, 58, 62]],
    scale: [60, 62, 65, 67, 69, 72, 74, 77], pad: 'glass', lead: 'arp', drums: 'soft', swing: 0.12, tone: 2200 },
];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = Math.random;
/** Takte pro Stück, bevor das nächste übernimmt (zufällig in diesem Bereich) */
const BARS_MIN = 24, BARS_MAX = 40;
/** so viele Takte überlappen sich zwei Stücke */
const XFADE = 4;

interface Player {
  tr: Track;
  out: GainNode;
  filt: BiquadFilterNode;
  step: number;       // Achtel seit Start
  next: number;       // Zeit des nächsten Achtels
  bars: number;       // geplante Länge in Takten
  motif: number[];    // Melodie-Motiv (Stufen der Tonleiter), wechselt je Durchgang
  fill: boolean;
  handed: boolean;    // Nachfolger schon gestartet
  endAt: number;      // ab hier stoppen (0 = läuft)
}

let ac: AudioContext | null = null;
let bus: GainNode | null = null;
let players: Player[] = [];
let timer = 0;
let order: number[] = [];
let current = -1;
let listeners: ((name: string) => void)[] = [];

export function onTrackChange(fn: (name: string) => void) { listeners.push(fn); }
export function currentTrack(): string { return current >= 0 ? TRACKS[current].name : ''; }

function pickNext(): number {
  // gemischte Reihenfolge, nie zweimal dasselbe hintereinander
  if (!order.length) {
    order = TRACKS.map((_, i) => i).sort(() => rnd() - 0.5);
    if (order[0] === current && order.length > 1) order.push(order.shift()!);
  }
  return order.shift()!;
}

function newMotif(tr: Track): number[] {
  const n = tr.lead === 'arp' ? 8 : 6;
  const m: number[] = [];
  let p = Math.floor(rnd() * 4) + 2;
  for (let i = 0; i < n; i++) { p = Math.max(0, Math.min(tr.scale.length - 1, p + Math.floor(rnd() * 5) - 2)); m.push(rnd() < 0.25 ? -1 : p); }
  return m;
}

function startPlayer(idx: number, at: number, fadeIn: number) {
  const a = ac!, tr = TRACKS[idx];
  const out = a.createGain();
  const filt = a.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = tr.tone;
  out.connect(filt).connect(bus!);
  if (fadeIn > 0) {
    out.gain.setValueAtTime(0.0001, at);
    out.gain.exponentialRampToValueAtTime(1, at + fadeIn);
    // Einstieg leicht gedämpft, öffnet sich dann (wie ein DJ-Filter)
    filt.frequency.setValueAtTime(tr.tone * 0.35, at);
    filt.frequency.exponentialRampToValueAtTime(tr.tone, at + fadeIn * 1.2);
  } else out.gain.value = 1;
  current = idx;
  players.push({ tr, out, filt, step: 0, next: at, bars: BARS_MIN + Math.floor(rnd() * (BARS_MAX - BARS_MIN + 1)), motif: newMotif(tr), fill: false, handed: false, endAt: 0 });
  for (const fn of listeners) fn(tr.name);
}

// ---------------- Instrumente ----------------
function tone(dest: AudioNode, t: number, f: number, dur: number, vol: number, type: OscillatorType = 'sine', detune = 0, attack = 0.03) {
  const a = ac!;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
}
const noiseBufs: AudioBuffer[] = [];
function noiseBuf(): AudioBuffer {
  if (!noiseBufs.length) {
    const a = ac!, len = a.sampleRate;
    const b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
    noiseBufs.push(b);
  }
  return noiseBufs[0];
}
function noise(dest: AudioNode, t: number, dur: number, vol: number, freq: number, type: BiquadFilterType, q = 1) {
  const a = ac!;
  const src = a.createBufferSource(); src.buffer = noiseBuf();
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t, rnd() * 0.5, dur + 0.05);
}
function kick(dest: AudioNode, t: number, vol: number) {
  const a = ac!;
  const o = a.createOscillator(), g = a.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.connect(g).connect(dest);
  o.start(t); o.stop(t + 0.32);
}

function chordStab(p: Player, t: number, chord: number[], len: number) {
  const d = p.out;
  switch (p.tr.pad) {
    case 'warm':
      chord.forEach((n, i) => { tone(d, t + i * 0.025, hz(n), len, 0.05, 'triangle', -6); tone(d, t + i * 0.025, hz(n), len, 0.035, 'sine', 7); });
      break;
    case 'keys': // E-Piano-artig: weicher Anschlag, kurzer Glanz
      chord.forEach((n, i) => { tone(d, t + i * 0.018, hz(n), len * 0.8, 0.055, 'sine', 0, 0.01); tone(d, t + i * 0.018, hz(n + 12), 0.35, 0.012, 'triangle', 4, 0.005); });
      break;
    case 'glass':
      chord.forEach((n, i) => { tone(d, t + i * 0.06, hz(n), len, 0.035, 'sine', 3, 0.25); tone(d, t + i * 0.06, hz(n + 12), len * 0.7, 0.015, 'sine', -3, 0.3); });
      break;
    case 'pluck': // Gitarren-Zupfer: gebrochener Akkord
      chord.forEach((n, i) => tone(d, t + i * 0.07, hz(n), 1.1, 0.06, 'triangle', 0, 0.005));
      break;
    case 'bell':
      chord.forEach((n, i) => tone(d, t + i * 0.03, hz(n + 12), 1.6, 0.03, 'sine', 0, 0.005));
      break;
  }
}

function leadNote(p: Player, t: number, n: number, len: number, vol = 1) {
  const d = p.out;
  const f = hz(n);
  if (p.tr.lead === 'bell' || p.tr.pad === 'glass') { tone(d, t, f, 1.4, 0.035 * vol, 'sine', 0, 0.005); tone(d, t, f * 2.01, 0.6, 0.01 * vol, 'sine', 0, 0.005); }
  else if (p.tr.pad === 'keys') tone(d, t, f, len, 0.045 * vol, 'sine', 0, 0.01);
  else if (p.tr.pad === 'pluck') tone(d, t, f, 0.7, 0.05 * vol, 'triangle', 0, 0.005);
  else tone(d, t, f, len, 0.04 * vol, 'sine');
}

/** spielt ein Achtel eines Stücks */
function play(p: Player, t0: number, eighth: number, drums: boolean) {
  const tr = p.tr, d = p.out;
  const bar = Math.floor(p.step / 8), pos = p.step % 8;
  const t = t0 + (p.step % 2 ? eighth * tr.swing : 0);
  const chord = tr.chords[bar % tr.chords.length];
  const section = Math.floor(bar / 8) % 4; // 0 ruhig, 1 voll, 2 voll+Melodie, 3 etwas leiser
  // neuer Durchgang: neues Motiv
  if (pos === 0 && bar % 8 === 0 && bar > 0) p.motif = newMotif(tr);
  if (pos === 0) p.fill = bar % 4 === 3 && rnd() < 0.5;

  // Flächen / Akkorde
  if (tr.pad === 'pluck') { if (pos === 0 || pos === 3 || (pos === 6 && section > 0)) chordStab(p, t, chord, eighth * 3); }
  else if (tr.pad === 'keys') { if (pos === 0 || (pos === 5 && section !== 0)) chordStab(p, t, chord, eighth * (pos === 0 ? 5 : 3)); }
  else if (pos === 0) chordStab(p, t, chord, eighth * 7.5);

  // Bass
  const root = chord[0] - 12;
  if (pos === 0) tone(d, t, hz(root), eighth * 5, 0.12, 'sine');
  if (pos === 5 && bar % 2 === 1) tone(d, t, hz(root + 7), eighth * 2, 0.08, 'sine');
  if (pos === 6 && section >= 1 && rnd() < 0.4) tone(d, t, hz(root + (rnd() < 0.5 ? 12 : 10)), eighth, 0.06, 'sine');

  // Melodie
  const sc = tr.scale;
  if (tr.lead === 'arp' && section >= 1) {
    if (pos % 2 === 0 || section === 2) leadNote(p, t, chord[(pos + bar) % chord.length] + 12, eighth * 1.5, 0.6);
  } else if (tr.lead === 'motif' && section >= 1) {
    const m = p.motif[pos % p.motif.length];
    if (m >= 0 && (pos % 2 === 0 || section === 2) && rnd() < 0.8) leadNote(p, t, sc[m], eighth * 2);
  } else if (tr.lead === 'bell') {
    if ((pos === 0 || pos === 3 || pos === 6) && rnd() < (section === 0 ? 0.3 : 0.6)) leadNote(p, t, sc[Math.floor(rnd() * sc.length)], eighth * 4);
  } else if (rnd() < (section === 0 ? 0.08 : 0.18)) leadNote(p, t, sc[Math.floor(rnd() * sc.length)], eighth * 3);

  // Regen
  if (tr.rain && pos === 0) noise(d, t, eighth * 8.2, 0.025, 3500, 'bandpass', 0.4);

  if (!drums) return;
  // Schlagzeug
  const lastBars = p.fill && pos >= 6;
  switch (tr.drums) {
    case 'boom':
      if (pos === 0 || pos === 5) kick(d, t, 0.22);
      if (pos === 2 || pos === 6) noise(d, t, 0.18, 0.12, 1800, 'bandpass');
      if (pos % 2 === 1 || rnd() < 0.3) noise(d, t, 0.04, 0.05, 7000, 'highpass');
      break;
    case 'soft':
      if (pos === 0 || (pos === 5 && rnd() < 0.6)) kick(d, t, 0.16);
      if (pos === 4) noise(d, t, 0.22, 0.07, 1500, 'bandpass');
      if (pos % 2 === 0) noise(d, t, 0.03, 0.03, 8000, 'highpass');
      break;
    case 'shuffle':
      if (pos === 0 || pos === 3 || (pos === 6 && rnd() < 0.5)) kick(d, t, 0.2);
      if (pos === 2 || pos === 6) noise(d, t, 0.16, 0.11, 2000, 'bandpass');
      noise(d, t, 0.035, pos % 2 ? 0.03 : 0.05, 7500, 'highpass');
      break;
    case 'brush':
      if (pos === 0 || pos === 4) kick(d, t, 0.13);
      noise(d, t, 0.12, 0.035, 4000, 'bandpass', 0.5);
      break;
    case 'half':
      if (pos === 0 && bar % 2 === 0) kick(d, t, 0.2);
      if (pos === 4 && bar % 2 === 1) noise(d, t, 0.3, 0.1, 1400, 'bandpass');
      if (pos % 2 === 1) noise(d, t, 0.03, 0.025, 8000, 'highpass');
      break;
  }
  if (lastBars) noise(d, t + eighth / 2, 0.05, 0.04, 6000, 'highpass');
}

function schedule() {
  const a = ac;
  if (!a || !bus) return;
  if (a.state !== 'running') { for (const p of players) p.next = a.currentTime + 0.1; return; }
  const horizon = a.currentTime + 0.35;
  for (const p of [...players]) {
    const eighth = 60 / p.tr.bpm / 2;
    while (p.next < horizon && (!p.endAt || p.next < p.endAt)) {
      const bar = Math.floor(p.step / 8);
      // Übergang: einige Takte vor Schluss setzt das nächste Stück auf einen Taktanfang ein
      if (!p.handed && p.step % 8 === 0 && bar === p.bars - XFADE) {
        p.handed = true;
        const fade = XFADE * 8 * eighth;
        startPlayer(pickNext(), p.next, fade * 0.75);
        p.out.gain.setValueAtTime(1, p.next);
        p.out.gain.exponentialRampToValueAtTime(0.0001, p.next + fade);
        p.filt.frequency.setValueAtTime(p.tr.tone, p.next);
        p.filt.frequency.exponentialRampToValueAtTime(p.tr.tone * 0.3, p.next + fade);
        p.endAt = p.next + fade;
      }
      const me = players.indexOf(p);
      const newest = me === players.length - 1;
      // Schlagzeug: das ausklingende Stück spielt keins mehr, das neue erst nach 2 Takten
      const drums = !p.handed && (!newest || players.length === 1 || bar >= 2);
      play(p, p.next, eighth, drums);
      p.next += eighth;
      p.step++;
    }
    if (p.endAt && a.currentTime > p.endAt + 0.5) {
      p.out.disconnect();
      players.splice(players.indexOf(p), 1);
    }
  }
}

/** startet die Musik auf dem Bus (einmalig) */
export function startTracks(a: AudioContext, dest: GainNode) {
  if (timer) return;
  ac = a;
  bus = dest;
  startPlayer(pickNext(), a.currentTime + 0.2, 4);
  timer = window.setInterval(schedule, 100);
}

/** sofort (aber weich) zum nächsten Stück wechseln */
export function skipTrack() {
  const a = ac;
  if (!a || !players.length) return;
  const p = players[players.length - 1];
  const bar = Math.floor(p.step / 8);
  p.bars = Math.min(p.bars, bar + 1 + XFADE);
}
