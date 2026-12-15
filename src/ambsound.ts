// Umgebungs-Geräusche unter der Lo-Fi-Musik: Wind, Grillen und Vögel im Dorf, Feuerknistern,
// Tropfen und Brummen in den Höhlen, Blubbern in der Magmakammer. Alles live erzeugt (keine Dateien),
// eigener Regler „Umgebung“ (kb-vol-amb) und immer leiser gemischt als Musik und Effekte.
import { audioOut } from './sfx';

const KEY_VOL_AMB = 'kb-vol-amb';
export const AMB_DEF = 0.5;
/** Umgebung liegt deutlich unter der Musik (Wunsch der Person: Effekte leiser als Musik). */
const AMB_MIX = 0.32;
const readVol = () => { const v = Number(localStorage.getItem(KEY_VOL_AMB)); return localStorage.getItem(KEY_VOL_AMB) !== null && isFinite(v) ? Math.max(0, Math.min(1, v)) : AMB_DEF; };
let volAmb = readVol();

/** Stärke je Geräusch 0..1 (das Spiel rechnet sie aus Kamera, Tageszeit, Wetter und Höhle aus). */
export interface AmbMix { wind: number; crickets: number; birds: number; fire: number; drip: number; hum: number; lava: number; rain: number }
export const AMB_SILENT: AmbMix = { wind: 0, crickets: 0, birds: 0, fire: 0, drip: 0, hum: 0, lava: 0, rain: 0 };

export function getAmbVolume() { return volAmb; }
export function setAmbVolume(v: number) {
  volAmb = Math.max(0, Math.min(1, v));
  localStorage.setItem(KEY_VOL_AMB, String(volAmb));
  if (nodes) nodes.bus.gain.setTargetAtTime(volAmb * AMB_MIX, nodes.ac.currentTime, 0.1);
}

interface Nodes {
  ac: AudioContext; bus: GainNode; echoIn: GainNode;
  wind: GainNode; windLp: BiquadFilterNode; hum: GainNode; fire: GainNode; rain: GainNode;
  noise: AudioBuffer;
}
let nodes: Nodes | null = null;
let fadeTimer: ReturnType<typeof setTimeout> | null = null;

function noiseBuf(ac: AudioContext, sec: number, brown = false): AudioBuffer {
  const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}

function loop(ac: AudioContext, buf: AudioBuffer, out: AudioNode) {
  const s = ac.createBufferSource();
  s.buffer = buf; s.loop = true;
  s.loopStart = Math.random() * buf.duration * 0.5;
  s.connect(out);
  s.start(0, Math.random() * buf.duration);
}

function build(): Nodes | null {
  const o = audioOut();
  if (!o) return null;
  if (nodes && nodes.ac === o.ac) return nodes;
  const ac = o.ac;
  const bus = ac.createGain();
  bus.gain.value = volAmb * AMB_MIX;
  bus.connect(o.master);
  // kurzes Höhlen-Echo für Tropfen
  const echoIn = ac.createGain(), del = ac.createDelay(1), fb = ac.createGain(), elp = ac.createBiquadFilter();
  del.delayTime.value = 0.23; fb.gain.value = 0.42; elp.type = 'lowpass'; elp.frequency.value = 2200;
  echoIn.connect(bus); echoIn.connect(del); del.connect(elp).connect(fb).connect(del); elp.connect(bus);
  const white = noiseBuf(ac, 3), brown = noiseBuf(ac, 4, true);
  // Wind: braunes Rauschen, Tiefpass, die Stärke schwankt langsam (Böen)
  const windLp = ac.createBiquadFilter(); windLp.type = 'lowpass'; windLp.frequency.value = 500; windLp.Q.value = 0.7;
  const wind = ac.createGain(); wind.gain.value = 0;
  windLp.connect(wind).connect(bus); loop(ac, brown, windLp);
  // Brummen tief im Berg
  const humLp = ac.createBiquadFilter(); humLp.type = 'lowpass'; humLp.frequency.value = 110;
  const hum = ac.createGain(); hum.gain.value = 0;
  humLp.connect(hum).connect(bus); loop(ac, brown, humLp);
  // Feuer: leises Rauschen im mittleren Bereich, darauf einzelne Knackser (siehe tick)
  const fireBp = ac.createBiquadFilter(); fireBp.type = 'bandpass'; fireBp.frequency.value = 700; fireBp.Q.value = 0.6;
  const fire = ac.createGain(); fire.gain.value = 0;
  fireBp.connect(fire).connect(bus); loop(ac, white, fireBp);
  // Regen (Runde 11, Wunsch der Person: weniger Rauschen): nur ein tiefes, weiches Rauschen als ferner Regen,
  // darüber einzelne Tropfen (siehe raindrops in setAmbience). Kein helles Weiß-Rauschen mehr.
  const rainHp = ac.createBiquadFilter(); rainHp.type = 'highpass'; rainHp.frequency.value = 180;
  const rainLp = ac.createBiquadFilter(); rainLp.type = 'lowpass'; rainLp.frequency.value = 1100; rainLp.Q.value = 0.5;
  const rain = ac.createGain(); rain.gain.value = 0;
  rainHp.connect(rainLp).connect(rain).connect(bus); loop(ac, brown, rainHp);
  nodes = { ac, bus, echoIn, wind, windLp, hum, fire, rain, noise: white };
  return nodes;
}

/** Ein kurzer Ton mit Hüllkurve (Tropfen, Grille, Vogel, Blubbern). */
function blip(n: Nodes, at: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', out: AudioNode = n.bus) {
  const o = n.ac.createOscillator(), g = n.ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.012, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at); o.stop(at + dur + 0.02);
}

/** Knackser im Feuer: ein Schnipsel Rauschen durch einen hellen Filter. */
function crack(n: Nodes, at: number, vol: number) {
  const s = n.ac.createBufferSource(), f = n.ac.createBiquadFilter(), g = n.ac.createGain();
  s.buffer = n.noise;
  f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 2600; f.Q.value = 1.2;
  const d = 0.015 + Math.random() * 0.04;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  s.connect(f).connect(g).connect(n.bus);
  s.start(at, Math.random() * 2, d + 0.01);
}

/** Ein Regentropfen: meist ein leises Tippen, manchmal ein heller „Plink“ in einer Pfütze, selten ein Plopp aufs Dach. */
function raindrop(n: Nodes, at: number, vol: number) {
  const r = Math.random();
  if (r < 0.62) {
    // Tippen auf Blätter und Steine: ganz kurzes, gefiltertes Knistern
    const s = n.ac.createBufferSource(), f = n.ac.createBiquadFilter(), g = n.ac.createGain();
    s.buffer = n.noise;
    f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 2200; f.Q.value = 2.5;
    const d = 0.006 + Math.random() * 0.012;
    g.gain.setValueAtTime(vol * 0.9, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + d);
    s.connect(f).connect(g).connect(n.bus);
    s.start(at, Math.random() * 2, d + 0.01);
  } else if (r < 0.95) {
    // Plink: Wassertropfen, Tonhöhe steigt kurz an
    const f = 1300 + Math.random() * 1500;
    blip(n, at, f, f * 1.7, 0.035 + Math.random() * 0.02, vol * 0.5);
  } else {
    // Plopp: dicker Tropfen vom Dach
    const f = 420 + Math.random() * 260;
    blip(n, at, f, f * 1.9, 0.07, vol * 0.9);
  }
}

/**
 * Vom Spiel etwa viermal pro Sekunde gerufen: setzt die Dauer-Geräusche und plant die kleinen
 * Einzel-Geräusche für die nächsten `win` Sekunden. Kommt länger nichts (Tab weg, Menü), blendet alles aus.
 */
export function setAmbience(m: AmbMix, win = 0.25) {
  const n = build();
  if (!n) return;
  const ac = n.ac, now = ac.currentTime;
  const r = Math.random;
  // Böen: der Wind atmet langsam
  const gust = 0.6 + 0.4 * Math.sin(now * 0.31) * Math.sin(now * 0.17 + 1);
  n.wind.gain.setTargetAtTime(m.wind * 0.55 * gust, now, 0.8);
  n.windLp.frequency.setTargetAtTime(300 + 500 * gust, now, 1);
  n.hum.gain.setTargetAtTime(m.hum * 0.7, now, 1.2);
  n.fire.gain.setTargetAtTime(m.fire * 0.05, now, 0.5);
  n.rain.gain.setTargetAtTime(m.rain * 0.22, now, 1.5);
  // Einzel-Geräusche: Erwartungswert je Sekunde × Fenster
  const ev = (perSec: number) => r() < perSec * win;
  const at = () => now + 0.05 + r() * win;
  if (m.fire > 0.02) for (let k = 0; k < 3; k++) if (ev(m.fire * 5)) crack(n, at(), 0.25 * m.fire * (0.4 + r()));
  if (m.rain > 0.02) {
    // Tropfen: bei Regen etwa 18 je Sekunde, bei Gewitter mehr
    const k = m.rain * 18 * win;
    const cnt = Math.floor(k) + (r() < k - Math.floor(k) ? 1 : 0);
    for (let i = 0; i < cnt; i++) raindrop(n, at(), 0.035 * Math.min(1.2, m.rain) * (0.4 + r() * 0.8));
  }
  if (m.drip > 0.02 && ev(m.drip * 0.9)) {
    const f = 900 + r() * 900;
    blip(n, at(), f, f * 2.2, 0.09, 0.22 * m.drip, 'sine', n.echoIn);
  }
  if (m.crickets > 0.02 && ev(m.crickets * 1.1)) {
    // Grille: drei schnelle hohe Pulse
    const t0 = at(), f = 4200 + r() * 600;
    for (let k = 0; k < 3; k++) blip(n, t0 + k * 0.055, f, f * 0.98, 0.035, 0.05 * m.crickets, 'triangle');
  }
  if (m.birds > 0.02 && ev(m.birds * 0.25)) {
    // Vogel: zwei, drei kurze Pfiffe nach oben
    const t0 = at(), f = 2200 + r() * 1400, k = 2 + Math.floor(r() * 2);
    for (let i = 0; i < k; i++) blip(n, t0 + i * 0.13, f * (1 + i * 0.08), f * 1.35, 0.09, 0.05 * m.birds);
  }
  if (m.lava > 0.02 && ev(m.lava * 1.4)) {
    const f = 70 + r() * 60;
    blip(n, at(), f, f * 1.8, 0.16, 0.35 * m.lava);
  }
  if (fadeTimer) clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => {
    const t = ac.currentTime;
    for (const g of [n.wind, n.hum, n.fire, n.rain]) g.gain.setTargetAtTime(0, t, 0.6);
  }, 1200);
}

/**
 * Donner nach einem Blitz: erst ein heller Knall (nur wenn nah), dann tiefes Grollen, das langsam ausrollt.
 * near 0..1 (1 = Blitz direkt im Bild), delay = Sekunden bis der Donner ankommt. Läuft über den Umgebungs-Regler.
 */
export function thunder(near: number, delay = 0) {
  const n = build();
  if (!n || near <= 0.02) return;
  const ac = n.ac, at = ac.currentTime + 0.05 + delay, r = Math.random;
  const dur = 2.4 + r() * 1.6;
  // tiefes Grollen: Rauschen durch einen sehr tiefen Filter, die Lautstärke rumpelt ein paar Mal
  const s = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = n.noise; s.loop = true;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(240 + near * 200, at); lp.frequency.exponentialRampToValueAtTime(70, at + dur);
  lp.Q.value = 0.8;
  const v = 0.55 * (0.35 + 0.65 * near);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(v, at + 0.08 + (1 - near) * 0.3);
  let tt = at + 0.3;
  for (let k = 0; k < 3; k++) { tt += 0.25 + r() * 0.4; g.gain.exponentialRampToValueAtTime(v * (0.35 + r() * 0.5), tt); }
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(lp).connect(g).connect(n.bus);
  s.start(at, r() * 2); s.stop(at + dur + 0.1);
  if (near > 0.6) crack(n, at, 0.5 * near);
}
