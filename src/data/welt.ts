// Weltenbruch (Wunsch der Person 21.12., Antworten 1a/2b/3a; Vorbild „It's Fine“, Toxicity-Level):
// Eine große Reset-Stufe über dem Kernbruch. Ab WELT_NEED Kernbrüchen in dieser Welt darf man statt eines
// Kernbruchs die ganze Welt brechen: Kern-Baum, Kernsplitter, Erinnerung und Rekord-Kern fangen von vorn an
// (die Kern-Tiefe auch), dafür gibt es Urkristalle. Mit ihnen kauft man im Kristall-Raum kleine Dauer-Upgrades,
// erst 4, ab dem 2. Weltenbruch 6; jede Stufe kostet ×10 (1 → 10 → 100 …).
// Was bleibt: alles, was auch ein Kernbruch behält (Karten, Funde, Ultra, Erfolge, Level, Freischaltungen,
// Automatiken, Sammlungen) und die Welt-Upgrades selbst. Rein und testbar; Fenster/Raum: ui/weltraum.ts.
import type { GameState } from '../state';
import { SLIM } from './schlank';
import { canKernbruch, doKernbruch, startRun } from './progress';
import { claimWeltZiele, syncWelt } from './weltziele';
import { kernsHere, newWelt, WELT_STEP, weltFx, type WeltState } from './weltfx';

export { kernsHere, newWelt, weltFx, type WeltState };

/** So viele Kernbrüche in einer Welt, bevor ein Weltenbruch geht (Mid Game). */
export const WELT_NEED = 5;
/** Urkristalle beim kleinsten Weltenbruch und Zuwachs je weiterem Kernbruch in derselben Welt. */
export const WELT_BASE = 3;
export const WELT_GROW = 1.5;
/** Höchste Stufe je Welt-Upgrade (Kosten ×10: Stufe 8 = 10 Mio Urkristalle, praktisch offen). */
export const WELT_MAX = 8;

export interface WeltUpDef {
  id: keyof typeof WELT_STEP; name: string; icon: string;
  /** ab so vielen Weltenbrüchen im Raum */
  needN: number;
  /** ein Satz, was es tut */
  desc: string;
  text: (l: number) => string;
}
const pc = (v: number) => `${Math.round(v * 100)} %`;
export const WELT_UPS: WeltUpDef[] = [
  { id: 'urkraft', name: 'Urkraft', icon: 'kraft', needN: 1, desc: 'Alle Krümel graben stärker, in jeder Welt.', text: l => `Krümel graben +${pc(WELT_STEP.urkraft * l)} stärker` },
  { id: 'urglanz', name: 'Urglanz', icon: 'glanz', needN: 1, desc: 'Jeder Block bringt mehr Erz.', text: l => `alles Erz +${pc(WELT_STEP.urglanz * l)}` },
  { id: 'urtempo', name: 'Flinke Welt', icon: 'tempo', needN: 1, desc: 'Krümel laufen schneller zu ihren Blöcken.', text: l => `Krümel laufen +${pc(WELT_STEP.urtempo * l)} schneller` },
  { id: 'ursplitter', name: 'Splitterquelle', icon: 'splitter', needN: 1, desc: 'Jeder Kernbruch bringt mehr Kernsplitter.', text: l => `Kernsplitter +${pc(WELT_STEP.ursplitter * l)}` },
  { id: 'urvorrat', name: 'Splittervorrat', icon: 'vorrat', needN: 2, desc: 'Eine neue Welt beginnt nicht ganz bei null.', text: l => `jede neue Welt startet mit ${WELT_STEP.urvorrat * l} Kernsplittern` },
  { id: 'urquelle', name: 'Kristallquelle', icon: 'quelle', needN: 2, desc: 'Jeder Weltenbruch bringt mehr Urkristalle.', text: l => `Urkristalle +${pc(WELT_STEP.urquelle * l)}` },
];
export const WELT_UP_BY_ID: Record<string, WeltUpDef> = Object.fromEntries(WELT_UPS.map(u => [u.id, u]));

export function welt(s: GameState): WeltState {
  if (!s.welt) s.welt = newWelt();
  return s.welt;
}
/** Stufe kostet 10^Stufe Urkristalle (1, 10, 100 …), wie in It's Fine (5, 50, 500). */
export const weltCost = (l: number) => Math.pow(10, l);
export const weltLevel = (s: GameState, id: string) => s.welt?.ups?.[id] || 0;
/** Steht dieses Upgrade schon im Raum? */
export const weltUpOpen = (s: GameState, u: WeltUpDef) => (s.welt?.n || 0) >= u.needN;
/** Gibt es den Raum schon (nach dem ersten Weltenbruch)? */
export const weltRoomOpen = (s: GameState) => (s.welt?.n || 0) >= 1;

/** Urkristalle für einen Weltenbruch jetzt (0 = geht noch nicht). */
export function weltGain(s: GameState): number {
  const k = kernsHere(s);
  if (k < WELT_NEED) return 0;
  return Math.floor(WELT_BASE * Math.pow(WELT_GROW, k - WELT_NEED) * weltFx(s).kristall);
}
/** Urkristalle, wenn man noch einen Kernbruch wartet (für die Vorschau „noch einer = …“). */
export function weltGainNext(s: GameState): number {
  const k = Math.max(WELT_NEED, kernsHere(s) + 1);
  return Math.floor(WELT_BASE * Math.pow(WELT_GROW, k - WELT_NEED) * weltFx(s).kristall);
}
/** Darf man jetzt die Welt brechen? Wie beim Kernbruch muss der Kern offen sein. */
export function canWeltenbruch(s: GameState): boolean {
  return !SLIM && kernsHere(s) >= WELT_NEED && canKernbruch(s);
}
/** Wie viele Kernbrüche fehlen noch bis zum Weltenbruch? */
export const kernsToWelt = (s: GameState) => Math.max(0, WELT_NEED - kernsHere(s));

/**
 * Weltenbruch: erst ein normaler Kernbruch (Rückblick, Ruhmeshalle, neuer Lauf), danach fängt der Kern von vorn
 * an. Gibt die Urkristalle zurück (0 = ging nicht).
 */
export function doWeltenbruch(s: GameState, opts: { deep?: { kind: string; slot: number } } = {}): number {
  if (!canWeltenbruch(s)) return 0;
  const gain = weltGain(s);
  const here = kernsHere(s);
  claimWeltZiele(s); // was in der alten Welt geschafft ist, zahlt noch aus
  if (doKernbruch(s, opts) <= 0) return 0;
  const w = welt(s);
  w.n++;
  w.base = s.kern.count;
  w.kristall += gain;
  w.total += gain;
  w.bestKerns = Math.max(w.bestKerns, here + 1);
  // Kern fängt von vorn an: Baum, Splitter, Erinnerung, Rekord-Kern (= kein Rückenwind, Kern wieder flach)
  const k = s.kern;
  k.shards = weltFx(s).startShards;
  k.ups = {};
  k.mem = {};
  w.tief = Math.max(w.tief || 0, k.best);
  k.best = 0;
  syncWelt(s); // Runde 45: Welt-Ziele beginnen neu
  startRun(s); // neu starten, damit der Lauf ohne die alten Kern-Startboni beginnt
  return gain;
}

/** Kauft eine Stufe im Kristall-Raum. */
export function buyWeltUp(s: GameState, id: string): boolean {
  const u = WELT_UP_BY_ID[id];
  if (!u || !weltUpOpen(s, u)) return false;
  const w = welt(s), l = w.ups[id] || 0;
  if (l >= WELT_MAX) return false;
  const c = weltCost(l);
  if (w.kristall < c) return false;
  w.kristall -= c;
  w.ups[id] = l + 1;
  return true;
}
