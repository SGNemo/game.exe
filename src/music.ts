// Lo-Fi-Musik: fertige Songs der Person (Dateien in src/songs, Abspielen siehe „Fertige Songs“ unten) und
// live erzeugte Stücke. Die erzeugten: viele Stücke mit eigener
// Tonart, eigenem Tempo und eigenen Instrumenten. Sie laufen endlos und gehen nahtlos ineinander
// über: Das nächste Stück setzt auf einen Taktanfang ein, blendet über einige Takte ein, während das
// alte ohne Schlagzeug ausklingt. Jede Runde variiert (Tonart, Tempo, Akkord-Start, Melodie, Füllungen).
// Runde 10: Die Musik folgt dem Ort (Höhlen-Art, Oberwelt-Biom, Tageszeit, Wetter): Die Stücke und
// Auswahl-Regeln stehen in data/music.ts, world/ambience.ts meldet den Ort über setMusicMood().
import { MOOD_DEFAULT, TRACKS, isSong, moodKey, pickTrack, stillFits, trackOpen, type MusicMood, type MusicProgress, type NoteTrack, type SongTrack } from './data/music';
import { fetchSong } from './songs';
export { TRACKS, type Track } from './data/music';

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = Math.random;
/** Takte pro Stück, bevor das nächste übernimmt (zufällig in diesem Bereich) */
const BARS_MIN = 24, BARS_MAX = 40;
/** so viele Takte überlappen sich zwei Stücke */
const XFADE = 4;
/** so viele Takte vor dem Übergang steht das nächste Stück fest */
const AHEAD_BARS = 4;

type Player = NotePlayer | SongPlayer;
interface NotePlayer {
  song?: undefined;
  idx: number;        // Nummer in TRACKS
  tr: NoteTrack;          // abgewandelte Kopie (Tonart, Tempo, Akkord-Start)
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

/** Ein fertiger Song. Er läuft einmal ganz durch und gibt kurz vor seinem Ende weiter. */
interface SongPlayer {
  song: Loaded;
  idx: number;
  out: GainNode;
  src: MediaElementAudioSourceNode;
  startAt: number;    // AudioContext-Zeit des Einsatzes
  started: boolean;
  cut: boolean;       // früher aufhören (Ort gewechselt, „Nächstes Stück“)
  handed: boolean;
  endAt: number;
}

let ac: AudioContext | null = null;
let bus: AudioNode | null = null;
/** Ausgang für fertige Songs (ohne die Filter der erzeugten Stücke) */
let songBus: AudioNode | null = null;
let players: Player[] = [];
let timer = 0;
let current = -1;
let listeners: ((name: string) => void)[] = [];

/** Rückgabe = wieder abmelden */
export function onTrackChange(fn: (name: string) => void): () => void { listeners.push(fn); return () => { listeners = listeners.filter(f => f !== fn); }; }
export function currentTrack(): string { return current >= 0 ? TRACKS[current].name : ''; }

// ---------------- Ort, Stimmung, gehörte Stücke ----------------
const KEY_FOLLOW = 'kb-music-follow';
const KEY_HEARD = 'kb-music-heard';
let mood: MusicMood = { ...MOOD_DEFAULT };
let moodSince = 0;          // seit wann (AudioContext-Zeit) der Ort gleich ist
let moodKeyNow = moodKey(mood);
let recent: number[] = [];
let startedAt = 0;          // Start des aktuellen Stücks
let moodFilt: BiquadFilterNode | null = null;
let newListeners: ((name: string) => void)[] = [];
/** Ort muss so lange gleich bleiben, bevor die Musik früher wechselt (Sekunden) */
const MOOD_HOLD = 14;
/** ein Stück läuft mindestens so lange, bevor der Ort es ablösen darf */
const MIN_PLAY = 40;

const store = (): Storage | null => (typeof localStorage !== 'undefined' ? localStorage : null);
export function isFollowing(): boolean { return musicMode() === 'ort'; }
export function setFollowing(on: boolean) { setMusicMode(on ? 'ort' : 'zufall'); }

// ---------------- Runde 13: Musik-Box (Modus, Lieblingsstücke, gesperrte Stücke, Sonder-Platten) ----------------
/** ort = passend zum Ort, zufall = bunt gemischt, eins = ein gewähltes Stück immer wieder */
export type MusicMode = 'ort' | 'zufall' | 'eins';
const KEY_MODE = 'kb-music-mode';
const KEY_ONE = 'kb-music-one';
const KEY_BAN = 'kb-music-ban';
const KEY_FAV = 'kb-music-fav';
const KEY_RECORDS = 'kb-music-records';
let progress: MusicProgress = { depth: 0, kern: 0 };
/** als Nächstes gewünscht (Musik-Box: ▶) */
let queued = -1;
let recordListeners: ((name: string) => void)[] = [];

export function musicMode(): MusicMode {
  const m = store()?.getItem(KEY_MODE);
  if (m === 'ort' || m === 'zufall' || m === 'eins') return m;
  return store()?.getItem(KEY_FOLLOW) === '0' ? 'zufall' : 'ort';
}
export function setMusicMode(m: MusicMode) {
  store()?.setItem(KEY_MODE, m);
  store()?.setItem(KEY_FOLLOW, m === 'ort' ? '1' : '0');
  if (m === 'eins' && current >= 0 && !oneTrack()) store()?.setItem(KEY_ONE, TRACKS[current].name);
}
/** das Stück für den Modus „eins“ */
export function oneTrack(): string { const n = store()?.getItem(KEY_ONE) ?? ''; return TRACKS.some(t => t.name === n) ? n : ''; }
function nameList(key: string): string[] {
  try { const v = JSON.parse(store()?.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter(n => TRACKS.some(t => t.name === n)) : []; } catch { return []; }
}
function toggleIn(key: string, name: string): boolean {
  const l = nameList(key), i = l.indexOf(name);
  if (i >= 0) l.splice(i, 1); else l.push(name);
  store()?.setItem(key, JSON.stringify(l));
  return i < 0;
}
export function bannedTracks(): string[] { return nameList(KEY_BAN); }
export function favTracks(): string[] { return nameList(KEY_FAV); }
/** Stück sperren/entsperren (kommt dann nie im Wechsel). Gibt true zurück, wenn jetzt gesperrt. */
export function toggleBan(name: string): boolean {
  const on = toggleIn(KEY_BAN, name);
  if (on && favTracks().includes(name)) toggleIn(KEY_FAV, name);
  // läuft das gesperrte Stück gerade, geht es weich weiter
  if (on && current >= 0 && TRACKS[current].name === name && musicMode() !== 'eins') skipTrack();
  return on;
}
export function toggleFav(name: string): boolean {
  const on = toggleIn(KEY_FAV, name);
  if (on && bannedTracks().includes(name)) toggleIn(KEY_BAN, name);
  return on;
}
/** Fortschritt für die Sonder-Platten (aus dem Spielstand, oft gerufen, billig). */
export function setMusicProgress(p: MusicProgress) {
  progress = p;
  const got = nameList(KEY_RECORDS);
  let changed = false;
  for (const t of TRACKS) if (t.need && trackOpen(t, p) && !got.includes(t.name)) {
    got.push(t.name); changed = true;
    for (const fn of recordListeners) fn(t.name);
  }
  if (changed) store()?.setItem(KEY_RECORDS, JSON.stringify(got));
}
/** Meldet, wenn der Fortschritt eine neue Sonder-Platte freischaltet. */
export function onNewRecord(fn: (name: string) => void) { recordListeners.push(fn); }
/** Ist das Stück frei (Sonder-Platten erst mit Fortschritt)? */
export function isTrackOpen(name: string): boolean {
  const t = TRACKS.find(x => x.name === name);
  return !!t && (trackOpen(t, progress) || nameList(KEY_RECORDS).includes(name));
}
/** Stück in der Sammlung: gehört oder als Sonder-Platte freigeschaltet. */
export function isCollected(name: string): boolean {
  const t = TRACKS.find(x => x.name === name);
  return !!t && (heardTracks().includes(name) || (!!t.need && isTrackOpen(name)));
}
/** Musik-Box ▶: dieses Stück als Nächstes, mit weichem Übergang. Im Modus „eins“ wird es das neue Stück. */
export function playTrack(name: string) {
  const i = TRACKS.findIndex(t => t.name === name);
  if (i < 0 || !isTrackOpen(name)) return;
  if (musicMode() === 'eins') store()?.setItem(KEY_ONE, name);
  if (current === i && players.length === 1) return;
  queued = i;
  skipTrack();
}
/** Namen der schon gehörten Stücke */
export function heardTracks(): string[] {
  try { const v = JSON.parse(store()?.getItem(KEY_HEARD) ?? '[]'); return Array.isArray(v) ? v.filter(n => TRACKS.some(t => t.name === n)) : []; } catch { return []; }
}
/** Meldet, wenn ein Stück zum ersten Mal läuft (nicht beim allerersten Stück überhaupt). */
export function onNewTrack(fn: (name: string) => void) { newListeners.push(fn); }
function noteHeard(name: string) {
  const h = heardTracks();
  if (h.includes(name)) return;
  const first = h.length === 0;
  h.push(name);
  store()?.setItem(KEY_HEARD, JSON.stringify(h));
  if (!first) for (const fn of newListeners) fn(name);
}

/** Wo die Kamera gerade ist: Höhle, Biom, Tageszeit, Wetter. Wird oft gerufen, ist billig. */
export function setMusicMood(m: MusicMood) {
  mood = m;
  const k = moodKey(m);
  if (k !== moodKeyNow) { moodKeyNow = k; moodSince = ac ? ac.currentTime : 0; }
  applyShade(2);
}
/** Nachts und bei Unwetter klingt alles etwas weicher und dumpfer, tagsüber offener. */
function applyShade(tc: number) {
  if (!ac || !moodFilt) return;
  const w = mood.place === 'dorf' ? mood.weather : '';
  const storm = w === 'gewitter' || w === 'sturm' ? 0.7 : w === 'nebel' || w === 'regen' ? 0.85 : 1;
  const f = 6000 * (1 - 0.45 * mood.night) * storm;
  moodFilt.frequency.setTargetAtTime(Math.max(1800, f), ac.currentTime, tc);
}
/** Passt das laufende Stück zum Ort? (für die Einstellungen) */
export function fitsMood(): boolean {
  return current >= 0 && stillFits(TRACKS[current], mood, 0.5);
}

function pickNext(): number {
  if (queued >= 0) { const q = queued; queued = -1; if (!isBroken(q)) { recent.push(q); return q; } }
  const mode = musicMode();
  if (mode === 'eins') {
    const one = TRACKS.findIndex(t => t.name === oneTrack());
    if (one >= 0 && isTrackOpen(TRACKS[one].name) && !isBroken(one)) return one;
  }
  const ban = new Set(bannedTracks()), fav = new Set(favTracks());
  let allowed = TRACKS.map((t, i) => isTrackOpen(t.name) && !ban.has(t.name) && !isBroken(i));
  if (!allowed.some(Boolean)) allowed = TRACKS.map((t, i) => isTrackOpen(t.name) && !isBroken(i));
  const i = pickTrack(mood, recent, mode === 'ort', Math.random, { allowed, fav: TRACKS.map(t => fav.has(t.name)) });
  recent.push(i);
  if (recent.length > 12) recent.shift();
  return i;
}

/** Jede Runde etwas anders: Tonart ±2, Tempo ±4 %, Akkordfolge beginnt woanders. */
function vary(tr: NoteTrack): NoteTrack {
  const tp = Math.floor(rnd() * 5) - 2;
  const rot = Math.floor(rnd() * tr.chords.length);
  const chords = tr.chords.map((_, i) => tr.chords[(i + rot) % tr.chords.length].map(n => n + tp));
  return { ...tr, bpm: tr.bpm * (0.96 + rnd() * 0.08), chords, scale: tr.scale.map(n => n + tp) };
}

function newMotif(tr: NoteTrack): number[] {
  const n = tr.lead === 'arp' ? 8 : 6;
  const m: number[] = [];
  let p = Math.floor(rnd() * 4) + 2;
  for (let i = 0; i < n; i++) { p = Math.max(0, Math.min(tr.scale.length - 1, p + Math.floor(rnd() * 5) - 2)); m.push(rnd() < 0.25 ? -1 : p); }
  return m;
}

function announce(idx: number, at: number) {
  current = idx;
  startedAt = at;
  for (const fn of listeners) fn(TRACKS[idx].name);
  noteHeard(TRACKS[idx].name);
}

// ---------------- Fertige Songs ----------------
/** Lautstärke der Songs: die Dateien liegen bei -18 LUFS, die erzeugten Stücke bei etwa -30 dB (tools/klang-messen.mjs). */
export const SONG_GAIN = 0.25;
/** so lange blendet ein Song am Ende bzw. beim frühen Wechsel aus (Sekunden) */
const SONG_FADE = 6;
/** so viele Sekunden vor dem Ende wird das nächste Stück ausgesucht und geladen */
const SONG_AHEAD = 25;
/** ein Song läuft mindestens so lange, bevor der Ort ihn ablösen darf, und der Ort muss so lange gleich bleiben */
const SONG_MIN_PLAY = 75, SONG_MOOD_HOLD = 25;
/** lädt ein Song nicht, wird er so lange ausgelassen */
const BROKEN_MS = 5 * 60_000;
const LOAD_MS = 20_000;
/** läuft noch gar nichts, wartet die Musik höchstens so lange auf einen Song (langsames Internet) */
const FIRST_WAIT_MS = 5000;

interface Loaded { idx: number; el: HTMLAudioElement; url: string; ready: boolean; dead: boolean; since: number }
const broken = new Map<number, number>();
const isBroken = (i: number) => (broken.get(i) ?? 0) > Date.now();
/** ausgesuchtes nächstes Stück; bei Songs wartet es hier, bis die Datei da ist */
let pending = -1;
let loading: Loaded | null = null;

/** Die ganze (gepackte) Datei holen und dann abspielen: so stockt nichts, und es braucht kaum Speicher. */
function loadSong(idx: number): Loaded {
  const l: Loaded = { idx, el: new Audio(), url: '', ready: false, dead: false, since: Date.now() };
  l.el.preload = 'auto';
  const fail = () => { if (!l.dead) { broken.set(idx, Date.now() + BROKEN_MS); dropSong(l); } };
  l.el.addEventListener('canplaythrough', () => { l.ready = true; }, { once: true });
  l.el.addEventListener('error', fail);
  fetchSong((TRACKS[idx] as SongTrack).song, AbortSignal.timeout(LOAD_MS))
    .then(b => { if (l.dead) return; l.url = URL.createObjectURL(b); l.el.src = l.url; l.el.load(); })
    .catch(fail);
  return l;
}
function dropSong(l: Loaded) {
  if (l.dead) return;
  l.dead = true;
  l.el.pause();
  if (l.url) { l.el.removeAttribute('src'); l.el.load(); URL.revokeObjectURL(l.url); }
}

/** Nächstes Stück aussuchen und bereithalten. Gibt seine Nummer zurück, oder -1, solange ein Song noch lädt. */
function readyNext(): number {
  if (queued >= 0) pending = -1; // Wunsch-Stück geht vor
  if (pending >= 0 && isBroken(pending)) pending = -1;
  if (pending < 0) pending = pickNext();
  if (loading && (loading.idx !== pending || loading.dead)) { dropSong(loading); loading = null; }
  if (!isSong(TRACKS[pending])) return pending;
  loading ??= loadSong(pending);
  if (loading.ready) return pending;
  if (!players.length && Date.now() - loading.since > FIRST_WAIT_MS) {
    // noch ganz still: lieber gleich ein erzeugtes Stück, der Song kommt später
    pending = pickTrack(mood, recent, isFollowing(), rnd, { allowed: TRACKS.map(t => !isSong(t) && isTrackOpen(t.name)) });
    return pending;
  }
  return -1;
}

function startNext(idx: number, at: number, fadeIn: number) {
  pending = -1;
  const l = loading;
  loading = null;
  if (l && l.idx === idx && l.ready) startSong(l, at);
  else { if (l) dropSong(l); startPlayer(idx, at, fadeIn); }
}

function startSong(l: Loaded, at: number) {
  const a = ac!;
  const out = a.createGain(), src = a.createMediaElementSource(l.el);
  // Songs haben ihren eigenen Anfang: nur kurz einblenden
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(SONG_GAIN, at + 1.5);
  src.connect(out).connect(songBus!);
  players.push({ song: l, idx: l.idx, out, src, startAt: at, started: false, cut: false, handed: false, endAt: 0 });
  announce(l.idx, at);
}

function stepSong(p: SongPlayer, now: number) {
  const el = p.song.el;
  if (!p.endAt && el.paused && !el.ended && now >= p.startAt - 0.05) {
    p.started = true;
    el.play().catch(() => { if (!p.song.dead && ac?.state === 'running' && !paused) { broken.set(p.idx, Date.now() + BROKEN_MS); p.endAt = ac.currentTime; } });
  }
  const left = p.started ? el.duration - el.currentTime : Infinity;
  if (!p.handed && (p.cut || left < SONG_AHEAD || p.endAt || p.song.dead || el.ended)) {
    const n = readyNext();
    if (n >= 0 && (p.cut || left < SONG_FADE || p.endAt || p.song.dead || el.ended)) {
      p.handed = true;
      const fade = Math.max(0.1, Math.min(SONG_FADE, left || 0));
      const vol = p.out.gain.value;
      p.out.gain.cancelScheduledValues(now);
      p.out.gain.setValueAtTime(vol, now);
      p.out.gain.setTargetAtTime(0, now, fade / 4);
      if (!p.endAt) p.endAt = now + fade;
      startNext(n, now + 0.2, fade * 0.75);
    }
  }
}
function pauseSongs() { for (const p of players) if (p.song && !p.song.el.paused) p.song.el.pause(); }

function startPlayer(idx: number, at: number, fadeIn: number) {
  const a = ac!, tr = vary(TRACKS[idx] as NoteTrack);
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
  players.push({ idx, tr, out, filt, step: 0, next: at, bars: BARS_MIN + Math.floor(rnd() * (BARS_MAX - BARS_MIN + 1)), motif: newMotif(tr), fill: false, handed: false, endAt: 0 });
  announce(idx, at);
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
/** Becken/Hi-Hats (Hochpass-Rauschen) klingen schnell nach Rauschen: deutlich leiser (Runde 11). */
const HAT_MIX = 0.4;
/** Alles andere aus Rauschen (Snare, Besen, Regen, Wellen, Atem) etwas leiser */
const NOISE_MIX = 0.7;
function noise(dest: AudioNode, t: number, dur: number, vol: number, freq: number, type: BiquadFilterType, q = 1) {
  const a = ac!;
  vol *= type === 'highpass' ? HAT_MIX : NOISE_MIX;
  const src = a.createBufferSource(); src.buffer = noiseBuf();
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t, rnd() * 0.5, dur + 0.05);
}
function swell(dest: AudioNode, t: number, dur: number, vol: number) {
  const a = ac!;
  const src = a.createBufferSource(); src.buffer = noiseBuf(); src.loop = true;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t); src.stop(t + dur + 0.05);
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

function chordStab(p: NotePlayer, t: number, chord: number[], len: number) {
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
    case 'organ': // weiche Orgel: Grundton + Oktave, langsamer Einsatz
      chord.forEach(n => { tone(d, t, hz(n), len, 0.032, 'triangle', 0, 0.12); tone(d, t, hz(n + 12), len, 0.012, 'sine', 5, 0.15); });
      break;
    case 'kalimba': // Runde 16: Daumenklavier/Spieluhr: gezupfte Sinus-Töne mit hellem, unharmonischem Glanz
      chord.forEach((n, i) => { tone(d, t + i * 0.09, hz(n + 12), 1.0, 0.04, 'sine', 0, 0.004); tone(d, t + i * 0.09, hz(n + 12) * 4.2, 0.18, 0.005, 'sine', 0, 0.002); });
      break;
    case 'choir': // Chor-Fläche: zwei leicht verstimmte Sinus, sehr langsam
      chord.forEach((n, i) => { tone(d, t + i * 0.08, hz(n), len * 1.1, 0.028, 'sine', -9, 0.6); tone(d, t + i * 0.08, hz(n), len * 1.1, 0.028, 'sine', 9, 0.7); });
      break;
  }
}

/** Flöte: Sinus mit sanftem Vibrato und etwas Atem */
function flute(dest: AudioNode, t: number, f: number, len: number, vol: number) {
  const a = ac!;
  const o = a.createOscillator(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
  o.type = 'sine'; o.frequency.value = f;
  lfo.frequency.value = 4.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.35);
  lfo.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.09);
  g.gain.setValueAtTime(vol, t + len * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(dest);
  o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  noise(dest, t, 0.08, vol * 0.08, f * 2, 'bandpass', 3);
}

function leadNote(p: NotePlayer, t: number, n: number, len: number, vol = 1) {
  const d = p.out;
  const f = hz(n);
  if (p.tr.lead === 'flute') { flute(d, t, f, len, 0.04 * vol); return; }
  if (p.tr.lead === 'bell' || p.tr.pad === 'glass') { tone(d, t, f, 1.4, 0.035 * vol, 'sine', 0, 0.005); tone(d, t, f * 2.01, 0.6, 0.01 * vol, 'sine', 0, 0.005); }
  else if (p.tr.pad === 'keys') tone(d, t, f, len, 0.045 * vol, 'sine', 0, 0.01);
  else if (p.tr.pad === 'kalimba') tone(d, t, f, 0.9, 0.042 * vol, 'sine', 0, 0.004);
  else if (p.tr.pad === 'pluck') tone(d, t, f, 0.7, 0.05 * vol, 'triangle', 0, 0.005);
  else tone(d, t, f, len, 0.04 * vol, 'sine');
}

/** spielt ein Achtel eines Stücks */
function play(p: NotePlayer, t0: number, eighth: number, drums: boolean) {
  const tr = p.tr, d = p.out;
  const bar = Math.floor(p.step / 8), pos = p.step % 8;
  const t = t0 + (p.step % 2 ? eighth * tr.swing : 0);
  const chord = tr.chords[bar % tr.chords.length];
  const section = Math.floor(bar / 8) % 4; // 0 ruhig, 1 voll, 2 voll+Melodie, 3 etwas leiser
  // neuer Durchgang: neues Motiv
  if (pos === 0 && bar % 8 === 0 && bar > 0) p.motif = newMotif(tr);
  if (pos === 0) p.fill = bar % 4 === 3 && rnd() < 0.5;

  // Flächen / Akkorde
  if (tr.pad === 'kalimba') { if (pos === 0 || (pos === 4 && section > 0)) chordStab(p, t, chord, eighth * 4); }
  else if (tr.pad === 'pluck') { if (pos === 0 || pos === 3 || (pos === 6 && section > 0)) chordStab(p, t, chord, eighth * 3); }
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
  } else if ((tr.lead === 'motif' || tr.lead === 'flute') && section >= 1) {
    const m = p.motif[pos % p.motif.length];
    if (m >= 0 && (pos % 2 === 0 || section === 2) && rnd() < (tr.lead === 'flute' ? 0.55 : 0.8)) leadNote(p, t, sc[m], eighth * (tr.lead === 'flute' ? 3 : 2));
  } else if (tr.lead === 'bell') {
    if ((pos === 0 || pos === 3 || pos === 6) && rnd() < (section === 0 ? 0.3 : 0.6)) leadNote(p, t, sc[Math.floor(rnd() * sc.length)], eighth * 4);
  } else if (rnd() < (section === 0 ? 0.08 : 0.18)) leadNote(p, t, sc[Math.floor(rnd() * sc.length)], eighth * 3);

  // Regen
  // Regen im Stück: keine Rausch-Fläche mehr, nur ein paar leise Tropfen (Runde 11)
  if (tr.rain && rnd() < 0.3) tone(d, t + rnd() * eighth, hz(84 + Math.floor(rnd() * 10)), 0.06, 0.006, 'sine', 0, 0.003);
  // Meereswellen: alle zwei Takte ein langes, weiches Rauschen
  if (tr.waves && pos === 0 && bar % 2 === 0) swell(d, t, eighth * 14, 0.016);
  // Schnee, Sterne, Kristall: ab und zu ein hohes Glöckchen obendrauf
  const w = mood.place === 'dorf' ? mood.weather : '';
  if ((w === 'schnee' || w === 'sterne' || w === 'regenbogen') && (pos === 2 || pos === 6) && rnd() < 0.12)
    tone(d, t, hz(sc[Math.floor(rnd() * sc.length)] + 12), 1.2, 0.012, 'sine', 0, 0.005);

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
      if (pos % 2 === 0 || rnd() < 0.4) noise(d, t, 0.1, 0.02, 3000, 'bandpass', 0.8);
      break;
    case 'none': // fast ohne Schlagzeug: nur ein leises Klicken hin und wieder
      if (pos === 0 && bar % 2 === 0 && section >= 1) kick(d, t, 0.08);
      if (pos === 4 && rnd() < 0.3) noise(d, t, 0.02, 0.015, 9000, 'highpass');
      break;
    case 'half':
      if (pos === 0 && bar % 2 === 0) kick(d, t, 0.2);
      if (pos === 4 && bar % 2 === 1) noise(d, t, 0.3, 0.1, 1400, 'bandpass');
      if (pos % 2 === 1) noise(d, t, 0.03, 0.025, 8000, 'highpass');
      break;
  }
  if (lastBars) noise(d, t + eighth / 2, 0.05, 0.04, 6000, 'highpass');
}

/** Runde 50: Musik in den Einstellungen aus = auch keine stummen Töne mehr erzeugen. */
export function pauseTracks(on: boolean) { paused = on; if (on) pauseSongs(); }
let paused = false;

function schedule() {
  const a = ac;
  if (!a || !bus) return;
  if (a.state !== 'running' || paused) { for (const p of players) if (!p.song) p.next = a.currentTime + 0.1; pauseSongs(); return; }
  const horizon = a.currentTime + 0.35;
  moodSwitch(a.currentTime);
  if (!players.length) { const n = readyNext(); if (n >= 0) startNext(n, a.currentTime + 0.2, 4); }
  for (const p of [...players]) {
    if (p.song) {
      stepSong(p, a.currentTime);
      if (p.handed && a.currentTime > p.endAt + 0.5) {
        dropSong(p.song); p.src.disconnect(); p.out.disconnect();
        players.splice(players.indexOf(p), 1);
      }
      continue;
    }
    const eighth = 60 / p.tr.bpm / 2;
    // Runde 50: war der Zeitgeber lange gebremst (verdecktes Fenster, langer Ruckler), nicht alle verpassten Töne auf einmal nachholen
    if (p.next < a.currentTime - 0.25) p.next = a.currentTime + 0.05;
    while (p.next < horizon && (!p.endAt || p.next < p.endAt)) {
      const bar = Math.floor(p.step / 8);
      // Übergang: einige Takte vor Schluss setzt das nächste Stück auf einen Taktanfang ein
      // (schon etwas früher aussuchen, damit ein fertiger Song geladen ist; lädt er noch, spielt dieses Stück weiter)
      const next = !p.handed && p.step % 8 === 0 && bar >= p.bars - XFADE - AHEAD_BARS ? readyNext() : -1;
      if (next >= 0 && bar >= p.bars - XFADE) {
        p.handed = true;
        const fade = XFADE * 8 * eighth;
        startNext(next, p.next, fade * 0.75);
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

/**
 * Ort gewechselt und das laufende Stück passt gar nicht mehr (z. B. vom Dorf in die Magmakammer)?
 * Dann kommt der Übergang früher, aber immer weich über ein paar Takte.
 */
function moodSwitch(now: number) {
  if (!isFollowing() || players.length !== 1 || current < 0) return;
  const p = players[0];
  if (now - moodSince < (p.song ? SONG_MOOD_HOLD : MOOD_HOLD) || now - startedAt < (p.song ? SONG_MIN_PLAY : MIN_PLAY)) return;
  if (p.handed || (p.song && p.cut)) return;
  if (stillFits(TRACKS[current], mood, 0.4)) return;
  if (p.song) { p.cut = true; return; }
  const bar = Math.floor(p.step / 8);
  p.bars = Math.min(p.bars, bar + 2 + XFADE);
}

/** startet die Musik auf dem Bus (einmalig) */
export function startTracks(a: AudioContext, dest: AudioNode, songDest: AudioNode) {
  if (timer) return;
  ac = a;
  songBus = songDest;
  // Stimmungs-Filter zwischen den Stücken und dem Musik-Bus
  moodFilt = a.createBiquadFilter();
  moodFilt.type = 'lowpass';
  moodFilt.frequency.value = 6000;
  moodFilt.connect(dest);
  bus = moodFilt;
  moodSince = a.currentTime;
  applyShade(0.01);
  readyNext();
  timer = window.setInterval(schedule, 100);
}

/** sofort (aber weich) zum nächsten Stück wechseln */
export function skipTrack() {
  const a = ac;
  if (!a || !players.length) return;
  const p = players[players.length - 1];
  if (p.song) { p.cut = true; return; }
  const bar = Math.floor(p.step / 8);
  p.bars = Math.min(p.bars, bar + 1 + XFADE);
}

/**
 * Runde 16, nur zum Messen der Lautstärke (tools/klang-messen.mjs): ein Stück `sec` Sekunden lang
 * in einen Offline-Kontext spielen, ohne Übergang und ohne Zeitgeber. Danach `startRendering()`.
 */
export function renderTrack(a: BaseAudioContext, dest: AudioNode, idx: number, sec: number) {
  const keepAc = ac, keepBus = bus, keepPlayers = players, keepCur = current;
  ac = a as AudioContext; bus = dest; players = [];
  startPlayer(idx, 0.05, 0);
  const p = players[0] as NotePlayer;
  const eighth = 60 / p.tr.bpm / 2;
  while (p.next < sec) { play(p, p.next, eighth, true); p.next += eighth; p.step++; }
  ac = keepAc; bus = keepBus; players = keepPlayers; current = keepCur;
}
