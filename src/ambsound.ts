// Umgebungs-Geräusche unter der Lo-Fi-Musik: Wind, Grillen und Vögel im Dorf, Feuerknistern,
// Tropfen und Brummen in den Höhlen, Blubbern in der Magmakammer. Alles live erzeugt (keine Dateien),
// eigener Regler „Umgebung“ (kb-vol-amb) und immer leiser gemischt als Musik und Effekte.
// Runde 16: eigene Klänge je Ort: Kristall-Klingeln, plätscherndes Wasser, hohler Höhlen-Atem, Uhrwerk-Ticken,
// im Dorf Schmiede-Hämmern, Mühlen-Knarren, Glockenturm und nachts die Eule. Keine neuen Rausch-Flächen.
import { audioOut } from './sfx';

const KEY_VOL_AMB = 'kb-vol-amb';
export const AMB_DEF = 0.5;
/** Umgebung liegt deutlich unter der Musik (Wunsch der Person: Effekte leiser als Musik). */
const AMB_MIX = 0.32;
/** Runde 27: Obergrenze der Umgebungs-Höhen (Hz) und Stärke des Berg-Brummens (war 0,7: tiefe Höhlen waren ~11 dB lauter als das Dorf). */
export const AMB_LOWPASS = 5000;
export const HUM_GAIN = 0.26;
const readVol = () => { if (typeof localStorage === 'undefined') return AMB_DEF; const v = Number(localStorage.getItem(KEY_VOL_AMB)); return localStorage.getItem(KEY_VOL_AMB) !== null && isFinite(v) ? Math.max(0, Math.min(1, v)) : AMB_DEF; };
let volAmb = readVol();

/** Stärke je Geräusch 0..1 (das Spiel rechnet sie aus Kamera, Tageszeit, Wetter und Höhle aus). */
export interface AmbMix {
  wind: number; crickets: number; birds: number; fire: number; drip: number; hum: number; lava: number; rain: number;
  /** Runde 16 (alle optional, fehlt = still): Kristall-Klingeln, Plätschern, hohler Atem, Uhrwerk, Eule, Schmiede, Mühle, Glocke */
  chime?: number; water?: number; hollow?: number; tick?: number; owl?: number; smith?: number; mill?: number; bell?: number;
  /** Runde 27: leises Gemurmel mit Tassen-Klirren (Spielstube), Frösche (Tiergarten-Gebiet bei Nacht) */
  murmur?: number; frogs?: number;
  /** Runde 48: Klangschalen (Welten nach dem Weltenbruch), Winter-Schellen (Winterfest) */
  glass?: number; jingle?: number;
}
export const AMB_SILENT: AmbMix = { wind: 0, crickets: 0, birds: 0, fire: 0, drip: 0, hum: 0, lava: 0, rain: 0 };
/** Runde 16: alle Geräusch-Namen (für Tests und Messung). */
export const AMB_KEYS = ['wind', 'crickets', 'birds', 'fire', 'drip', 'hum', 'lava', 'rain', 'chime', 'water', 'hollow', 'tick', 'owl', 'smith', 'mill', 'bell', 'murmur', 'frogs', 'glass', 'jingle'] as const;

export function getAmbVolume() { return volAmb; }
export function setAmbVolume(v: number) {
  volAmb = Math.max(0, Math.min(1, v));
  localStorage.setItem(KEY_VOL_AMB, String(volAmb));
  if (nodes) nodes.bus.gain.setTargetAtTime(volAmb * AMB_MIX, nodes.ac.currentTime, 0.1);
}

interface Nodes {
  ac: BaseAudioContext; bus: GainNode; echoIn: GainNode;
  wind: GainNode; windLp: BiquadFilterNode; hum: GainNode; fire: GainNode; rain: GainNode;
  noise: AudioBuffer;
  /** Runde 50: hängt die Geräusche an den Ausgang bzw. nimmt sie ganz weg (dann rechnet der Browser sie nicht mehr). */
  plug: (on: boolean) => void;
}
let nodes: Nodes | null = null;
let fadeTimer: ReturnType<typeof setTimeout> | null = null;

function noiseBuf(ac: BaseAudioContext, sec: number, brown = false): AudioBuffer {
  const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}

function loop(ac: BaseAudioContext, buf: AudioBuffer, out: AudioNode) {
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
  nodes = makeNodes(o.ac, o.master, volAmb * AMB_MIX);
  return nodes;
}

function makeNodes(ac: BaseAudioContext, out: AudioNode, vol: number): Nodes {
  const bus = ac.createGain();
  bus.gain.value = vol;
  // Runde 27: sanfter Tiefpass über allem, damit Grillen, Knistern und Ticken nie spitz klingen
  const soft = ac.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = AMB_LOWPASS; soft.Q.value = 0.5;
  bus.connect(soft).connect(out);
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
  let plugged = true;
  const plug = (on: boolean) => {
    if (on === plugged) return;
    plugged = on;
    if (on) soft.connect(out); else soft.disconnect();
  };
  return { ac, bus, echoIn, wind, windLp, hum, fire, rain, noise: white, plug };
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
  const ac = n.ac;
  n.plug(true);
  plan(n, m, win, ac.currentTime);
  if (fadeTimer) clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => {
    const t = ac.currentTime;
    for (const g of [n.wind, n.hum, n.fire, n.rain]) g.gain.setTargetAtTime(0, t, 0.6);
    // ausgeblendet: ganz abhängen, sonst rechnet der Browser das stille Rauschen stundenlang weiter
    fadeTimer = setTimeout(() => n.plug(false), 5000);
  }, 1200);
}

/**
 * Runde 16, zum Messen: eine Mischung `sec` Sekunden lang in einen (Offline-)Kontext spielen, genau wie im Spiel
 * (viermal je Sekunde geplant), mit Regler 100 %. Gibt nichts zurück; danach `startRendering()`.
 */
export function renderAmbience(ac: BaseAudioContext, out: AudioNode, m: AmbMix, sec: number) {
  const n = makeNodes(ac, out, AMB_MIX);
  for (let t = 0; t < sec; t += 0.25) plan(n, m, 0.25, t);
}

/** Uhrwerk: Ticken im festen Takt (auch über Fenster-Grenzen gleichmäßig). */
const TICK_EVERY = 0.5;

function plan(n: Nodes, m: AmbMix, win: number, now: number) {
  const r = Math.random;
  // Böen: der Wind atmet langsam
  const gust = 0.6 + 0.4 * Math.sin(now * 0.31) * Math.sin(now * 0.17 + 1);
  n.wind.gain.setTargetAtTime(m.wind * 0.55 * gust, now, 0.8);
  n.windLp.frequency.setTargetAtTime(300 + 500 * gust, now, 1);
  n.hum.gain.setTargetAtTime(m.hum * HUM_GAIN, now, 1.2);
  n.fire.gain.setTargetAtTime(m.fire * 0.05, now, 0.5);
  n.rain.gain.setTargetAtTime(m.rain * 0.22, now, 1.5);
  // Einzel-Geräusche: Erwartungswert je Sekunde × Fenster
  const ev = (perSec: number) => r() < perSec * win;
  const at = () => now + 0.05 + r() * win;
  if (m.fire > 0.02) for (let k = 0; k < 3; k++) if (ev(m.fire * 5)) crack(n, at(), 0.16 * m.fire * (0.4 + r()));
  if (m.rain > 0.02) {
    // Tropfen: bei Regen etwa 18 je Sekunde, bei Gewitter mehr
    const k = m.rain * 18 * win;
    const cnt = Math.floor(k) + (r() < k - Math.floor(k) ? 1 : 0);
    for (let i = 0; i < cnt; i++) raindrop(n, at(), 0.035 * Math.min(1.2, m.rain) * (0.4 + r() * 0.8));
  }
  if (m.drip > 0.02 && ev(m.drip * 0.9)) {
    const f = 700 + r() * 800;
    blip(n, at(), f, f * (1.8 + r() * 0.6), 0.08 + r() * 0.04, 0.15 * m.drip * (0.6 + r() * 0.5), 'sine', n.echoIn);
  }
  if (m.crickets > 0.02 && ev(m.crickets * 1.1)) {
    // Grille: drei schnelle hohe Pulse
    const t0 = at(), f = 3600 + r() * 500;
    for (let k = 0; k < 3; k++) blip(n, t0 + k * 0.055, f, f * 0.98, 0.035, 0.05 * m.crickets, 'triangle');
  }
  if (m.birds > 0.02 && ev(m.birds * 0.25)) {
    // Vogel: zwei, drei kurze Pfiffe nach oben
    const t0 = at(), f = 2200 + r() * 1400, k = 2 + Math.floor(r() * 2);
    for (let i = 0; i < k; i++) blip(n, t0 + i * 0.13, f * (1 + i * 0.08), f * 1.35, 0.09, 0.05 * m.birds);
  }
  if (m.lava > 0.02 && ev(m.lava * 1.4)) {
    const f = 70 + r() * 60;
    blip(n, at(), f, f * 1.8, 0.16, 0.22 * m.lava);
  }
  // ---- Runde 16: eigene Klänge je Ort ----
  const chime = m.chime ?? 0, water = m.water ?? 0, hollow = m.hollow ?? 0, tick = m.tick ?? 0;
  const owl = m.owl ?? 0, smith = m.smith ?? 0, mill = m.mill ?? 0, bell = m.bell ?? 0;
  if (chime > 0.02 && ev(chime * 0.35)) {
    // Kristall: ein bis drei helle Glöckchen aus der Pentatonik, mit Höhlen-Echo
    const t0 = at(), k = 1 + Math.floor(r() * r() * 3), base = CHIME[Math.floor(r() * CHIME.length)];
    for (let i = 0; i < k; i++) {
      const f = base * (i === 0 ? 1 : CHIME_STEP[Math.floor(r() * CHIME_STEP.length)]);
      bell1(n, t0 + i * (0.11 + r() * 0.08), f, 1.3, 0.04 * chime * (1 - i * 0.25), n.echoIn);
    }
  }
  if (water > 0.02) {
    // Plätschern: viele winzige, gedämpfte Blubber-Töne, die kurz nach oben gleiten (kein Rauschen)
    const k = water * 7 * win;
    const cnt = Math.floor(k) + (r() < k - Math.floor(k) ? 1 : 0);
    for (let i = 0; i < cnt; i++) {
      const f = 380 + r() * 700;
      blip(n, at(), f, f * (1.25 + r() * 0.5), 0.03 + r() * 0.035, 0.035 * water * (0.5 + r() * 0.5));
    }
  }
  if (hollow > 0.02 && ev(hollow * 0.07)) {
    // Höhlen-Atem: ein tiefer, hohler Ton schwillt langsam an und ab (zwei leicht verstimmte Sinus)
    const t0 = at(), f = 150 + r() * 120, dur = 3.5 + r() * 2;
    for (const d of [-4, 4]) swellTone(n, t0, f, f * (0.94 + r() * 0.1), dur, 0.03 * hollow, d);
  }
  if (tick > 0.02) {
    // Uhrwerk: tick … tack, leise und gleichmäßig
    for (let k = Math.ceil(now / TICK_EVERY); k * TICK_EVERY < now + win; k++) {
      const hi = k % 2 === 0;
      blip(n, k * TICK_EVERY + 0.05, hi ? 1900 : 1500, hi ? 1750 : 1380, 0.018, 0.04 * tick, 'triangle');
    }
  }
  if (owl > 0.02 && ev(owl * 0.05)) {
    // Eule: „hu – huuu“
    const t0 = at(), f = 330 + r() * 40;
    hoot(n, t0, f, 0.22, 0.032 * owl);
    hoot(n, t0 + 0.42, f * 0.97, 0.6, 0.035 * owl);
  }
  if (smith > 0.02 && ev(smith * 0.25)) {
    // Schmiede: zwei, drei Hammerschläge auf Metall (Klang mit unharmonischen Obertönen, kurz)
    const t0 = at(), k = 2 + Math.floor(r() * 2), f = 1500 + r() * 300;
    for (let i = 0; i < k; i++) {
      const tt = t0 + i * (0.32 + r() * 0.06), v = 0.05 * smith * (i === k - 1 ? 0.6 : 1);
      blip(n, tt, f, f * 0.995, 0.22, v);
      blip(n, tt, f * 2.76, f * 2.75, 0.12, v * 0.35);
    }
  }
  if (mill > 0.02 && ev(mill * 0.12)) {
    // Mühle: tiefes, hölzernes Knarren
    const t0 = at(), f = 150 + r() * 50;
    blip(n, t0, f, f * 0.78, 0.45 + r() * 0.25, 0.04 * mill, 'triangle');
  }
  const murmur = m.murmur ?? 0, frogs = m.frogs ?? 0;
  if (murmur > 0.02 && ev(murmur * 1.6)) {
    // Gemurmel: zwei, drei tiefe, weiche Silben (wie Stimmen hinter einer Tür), kein Rauschen
    const t0 = at(), k = 2 + Math.floor(r() * 2), f = 150 + r() * 110;
    for (let i = 0; i < k; i++) {
      const ff = f * (0.9 + r() * 0.25);
      blip(n, t0 + i * (0.14 + r() * 0.08), ff, ff * (0.85 + r() * 0.3), 0.12 + r() * 0.08, 0.05 * murmur * (0.5 + r() * 0.5), 'triangle', n.echoIn);
    }
  }
  if (murmur > 0.02 && ev(murmur * 0.12)) {
    // Tasse oder Münze klirrt leise auf dem Tisch
    const f = 1175 + r() * 400;
    bell1(n, at(), f, 0.5, 0.012 * murmur, n.bus);
  }
  if (frogs > 0.02 && ev(frogs * 0.35)) {
    // Frosch am Teich: zwei, drei kurze, tiefe „Quaks“
    const t0 = at(), k = 2 + Math.floor(r() * 2), f = 190 + r() * 80;
    for (let i = 0; i < k; i++) blip(n, t0 + i * 0.16, f * 1.15, f * 0.85, 0.09, 0.07 * frogs, 'triangle');
  }
  // ---- Runde 48: Welten und Winterfest ----
  const glass = m.glass ?? 0, jingle = m.jingle ?? 0;
  if (glass > 0.02 && ev(glass * 0.09)) {
    // Klangschale: ein tiefer, langer Ton aus der Pentatonik schwillt an und klingt aus, darüber ein leiser Oberton
    const t0 = at(), f = BOWL[Math.floor(r() * BOWL.length)], dur = 4 + r() * 2.5;
    for (const d of [-3, 3]) swellTone(n, t0, f, f * 0.998, dur, 0.022 * glass, d);
    swellTone(n, t0 + 0.3, f * 2.01, f * 2.0, dur * 0.7, 0.006 * glass, 0);
  }
  if (jingle > 0.02 && ev(jingle * 0.06)) {
    // Schlitten in der Ferne: vier, fünf winzige Schellen, gedämpft, nie im Takt
    const t0 = at(), k = 4 + Math.floor(r() * 2), f = 1568 + r() * 200;
    for (let i = 0; i < k; i++) bell1(n, t0 + i * (0.07 + r() * 0.05), f * (i % 2 ? 1.125 : 1), 0.35, 0.007 * jingle * (1 - i * 0.12), n.echoIn);
  }
  if (bell > 0.02 && ev(bell * 0.012)) {
    // Glockenturm in der Ferne: drei ruhige Schläge
    const t0 = at(), f = 392 + r() * 40;
    for (let i = 0; i < 3; i++) bell1(n, t0 + i * 1.5, f, 3.2, 0.045 * bell, n.bus, true);
  }
}

/** Runde 16: Kristall-Töne (pentatonisch, damit es zur Musik passt) und Sprünge für die Folge-Glöckchen. */
const CHIME = [1047, 1175, 1319, 1568, 1760];
/** Runde 48: Klangschalen tief und ruhig (C-Pentatonik). */
const BOWL = [196, 220, 262, 294, 330];
const CHIME_STEP = [1.125, 1.25, 1.5, 0.75];

/** Glocke/Glöckchen: Grundton + leiser, leicht unharmonischer Oberton, lange ausklingend. */
function bell1(n: Nodes, at: number, f: number, dur: number, vol: number, out: AudioNode, deep = false) {
  blip(n, at, f, f * 0.999, dur, vol, 'sine', out);
  blip(n, at, f * (deep ? 2.4 : 2.76), f * (deep ? 2.39 : 2.75), dur * 0.45, vol * 0.25, 'sine', out);
  if (deep) blip(n, at, f * 0.5, f * 0.5, dur * 1.2, vol * 0.5, 'sine', out);
}

/** Ein langsam an- und abschwellender Ton (Höhlen-Atem). */
function swellTone(n: Nodes, at: number, f0: number, f1: number, dur: number, vol: number, detune: number) {
  const o = n.ac.createOscillator(), g = n.ac.createGain();
  o.type = 'sine'; o.detune.value = detune;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.linearRampToValueAtTime(f1, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + dur * 0.45);
  g.gain.linearRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(n.echoIn);
  o.start(at); o.stop(at + dur + 0.05);
}

/** Eulenruf: weicher Ton mit sanftem Ein- und Ausklang, sinkt am Ende etwas. */
function hoot(n: Nodes, at: number, f: number, dur: number, vol: number) {
  const o = n.ac.createOscillator(), g = n.ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f * 1.03, at);
  o.frequency.linearRampToValueAtTime(f, at + dur * 0.3);
  o.frequency.linearRampToValueAtTime(f * 0.92, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + dur * 0.25);
  g.gain.linearRampToValueAtTime(vol * 0.7, at + dur * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(n.echoIn);
  o.start(at); o.stop(at + dur + 0.05);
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
  const v = 0.38 * (0.35 + 0.65 * near);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(v, at + 0.25 + (1 - near) * 0.3); // weich anrollen statt Knall
  let tt = at + 0.3;
  for (let k = 0; k < 3; k++) { tt += 0.25 + r() * 0.4; g.gain.exponentialRampToValueAtTime(v * (0.35 + r() * 0.5), tt); }
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(lp).connect(g).connect(n.bus);
  s.start(at, r() * 2); s.stop(at + dur + 0.1);
  if (near > 0.6) crack(n, at, 0.18 * near);
}
