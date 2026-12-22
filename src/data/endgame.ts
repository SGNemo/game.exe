// Runde 9: Endgame für Grinder (nach mehreren Kernbrüchen). Alles hier greift erst spät:
// - Meister-Siegel: lange Ziele über viele Läufe (Rekordtiefe, Kernbrüche, Tiefbrett, Vierling ...).
//   Jedes Siegel gibt einmalig Kernsplitter und dauerhaft +SEAL_KERN Kernsplitter beim Kernbruch (gedeckelt durch die feste Liste).
// - Kern-Schichten: benannte Tiefen ab 200 m, beim ersten Erreichen ein großer Schriftzug.
// - Zähler für Tiefbrett und Vierte Walze (world/deepboard.ts, world/plinko.ts).
// Balancing: Siegel-Bonus wirkt nur auf Kernsplitter (also erst nach dem Kernbruch), Early/Mid bleiben unverändert.
import type { GameState } from '../state';
import { CHAL_TIERS } from './challenges';
import type { DenkmalState } from './denkmal';
import { SPAETER, spaeterDa } from './spaeter';

/** Tiefen-Echo (Kern-Upgrade k_echo): Anteil der Rekordtiefe, bis zu dem Rückenwind hilft (Stufe 0 = ein Drittel, Runde 43; vorher 50 %). */
export function echoShare(l: number) { return 1 / 3 + 0.05 * Math.min(6, l); }

export interface MeisterState {
  /** erreichte Siegel: id -> Zeitpunkt (ms) */
  seals: Record<string, number>;
  /** Tiefbrett: Kugeln, Glocken-Treffer, Glockenschläge */
  deep: { balls: number; bells: number; chimes: number };
  /** Vierlinge an der vierten Walze */
  vier: number;
  /** höchste je erreichte Kern-Schicht (Index + 1, 0 = keine) */
  strata: number;
  /** schnellster Lauf bis zur Kern-Tiefe (Sekunden, 0 = noch keiner) */
  fastRun: number;
  /** Runde 14: Denkmäler (data/denkmal.ts) */
  mon?: DenkmalState;
}
export function newMeister(): MeisterState {
  return { seals: {}, deep: { balls: 0, bells: 0, chimes: 0 }, vier: 0, strata: 0, fastRun: 0 };
}
/** Liest/ergänzt den Endgame-Stand (alte Spielstände haben ihn nicht). */
export function meister(s: GameState): MeisterState {
  const m = (s.meister ??= newMeister());
  m.seals ??= {};
  m.deep ??= { balls: 0, bells: 0, chimes: 0 };
  m.vier ??= 0;
  m.strata ??= 0;
  m.fastRun ??= 0;
  return m;
}

// ---------------- Kern-Schichten ----------------
export interface StratumDef { depth: number; name: string; color: string; text: string }
/** Benannte Tiefen unterhalb der Magmakammer. Nur Anzeige und Siegel, keine neuen Block-Regeln. */
export const STRATA: StratumDef[] = [
  { depth: 200, name: 'Glutmantel', color: '#ff7a3c', text: 'Die Wände glühen. Hier beginnt der tiefe Kern.' },
  { depth: 250, name: 'Sternenader', color: '#ffd25a', text: 'Funkelnde Adern ziehen sich durch den Fels wie ein Nachthimmel.' },
  { depth: 300, name: 'Die Leere', color: '#b98cff', text: 'Hier unten ist es still. Nur die Krümel klopfen.' },
  { depth: 350, name: 'Urfeuer', color: '#ff5f6d', text: 'Das älteste Feuer der Welt brennt unter euren Füßen.' },
  { depth: 400, name: 'Weltenherz', color: '#ff9ad8', text: 'Ihr hört es schlagen. Ganz langsam.' },
  { depth: 500, name: 'Jenseits', color: '#8ae8ff', text: 'Weiter ist noch nie ein Krümel gekommen.' },
];
/** Kern-Schicht in dieser Tiefe (null über 200 m). */
export function stratumAt(depth: number): StratumDef | null {
  let out: StratumDef | null = null;
  for (const st of STRATA) if (depth >= st.depth) out = st;
  return out;
}
/** Neue Kern-Schicht erreicht? Gibt sie einmal zurück (für den Schriftzug). */
export function checkStrata(s: GameState): StratumDef | null {
  const m = meister(s);
  const d = s.run.maxDepth;
  let i = m.strata;
  while (i < STRATA.length && d >= STRATA[i].depth) i++;
  if (i === m.strata) return null;
  m.strata = i;
  return STRATA[i - 1];
}

// ---------------- Meister-Siegel ----------------
export interface SealDef {
  id: string;
  name: string;
  /** Was zu tun ist */
  text: string;
  /** Sprite in endgame_icons */
  icon: string;
  /** [aktuell, Ziel] */
  prog: (s: GameState) => [number, number];
  /** einmalige Belohnung in Kernsplittern */
  shards: number;
}
/** Jedes Siegel: dauerhaft so viel mehr Kernsplitter (24 Siegel = ×1,72). */
export const SEAL_KERN = 0.03;
/** Ab so vielen Kernbrüchen erscheinen die Siegel (vorher zählen sie still nicht). */
export const MEISTER_KERN = SPAETER.meister.kern;

const recDepth = (s: GameState) => Math.max(s.totals.maxDepth || 0, s.kern?.best || 0, s.run?.maxDepth || 0);
const chalStages = (s: GameState) => Object.values(s.chal?.best || {}).reduce((a, b) => a + (b || 0), 0);
const depthSeal = (st: StratumDef, shards: number): SealDef => ({
  id: 'tief' + st.depth, name: st.name, text: `Erreiche ${st.depth} m Tiefe`, icon: 'ascend', shards,
  prog: s => [recDepth(s), st.depth],
});
const kernSeal = (n: number, name: string, shards: number): SealDef => ({
  id: 'kern' + n, name, text: `${n} Kernbrüche`, icon: 'kern_shard', shards, prog: s => [s.kern?.count || 0, n],
});

export const SEALS: SealDef[] = [
  depthSeal(STRATA[0], 10), depthSeal(STRATA[1], 15), depthSeal(STRATA[2], 25), depthSeal(STRATA[3], 35), depthSeal(STRATA[4], 50), depthSeal(STRATA[5], 80),
  { id: 'tief600', name: 'Bodenlos', text: 'Erreiche 600 m Tiefe', icon: 'void_eye', shards: 120, prog: s => [recDepth(s), 600] },
  kernSeal(3, 'Kernbrecher', 5), kernSeal(5, 'Kernkenner', 10), kernSeal(8, 'Kernmeister', 20), kernSeal(12, 'Kernlegende', 35),
  kernSeal(20, 'Kernsammler', 60), kernSeal(30, 'Herz des Kerns', 100),
  { id: 'tb500', name: 'Glockenspiel', text: '500 Kugeln im Tiefbrett', icon: 'board2', shards: 8, prog: s => [meister(s).deep.balls, 500] },
  { id: 'tb10k', name: 'Glockenturm', text: '10.000 Kugeln im Tiefbrett', icon: 'board2', shards: 25, prog: s => [meister(s).deep.balls, 10000] },
  { id: 'chime10', name: 'Glockenschläger', text: '10 Glockenschläge', icon: 'star_forge', shards: 12, prog: s => [meister(s).deep.chimes, 10] },
  { id: 'chime100', name: 'Großes Geläut', text: '100 Glockenschläge', icon: 'star_forge', shards: 40, prog: s => [meister(s).deep.chimes, 100] },
  { id: 'vier1', name: 'Vierling', text: 'Ein Vierling an der vierten Walze', icon: 'crown_core', shards: 10, prog: s => [meister(s).vier, 1] },
  { id: 'vier10', name: 'Glückskrone', text: '10 Vierlinge', icon: 'crown_core', shards: 40, prog: s => [meister(s).vier, 10] },
  { id: 'chal8', name: 'Mutig', text: `8 Stufen mit schweren Lauf-Themen (bei ${CHAL_TIERS.join('/')} m)`, icon: 'core_heart', shards: 15, prog: s => [chalStages(s), 8] },
  { id: 'chal20', name: 'Unerschrocken', text: '20 Stufen mit schweren Lauf-Themen', icon: 'core_heart', shards: 45, prog: s => [chalStages(s), 20] },
  { id: 'blitz', name: 'Blitzlauf', text: 'Erreiche den Kern in unter 45 Minuten (ab dem 3. Kernbruch)', icon: 'infinity', shards: 25,
    prog: s => { const f = meister(s).fastRun; return [f > 0 && f <= 2700 ? 1 : 0, 1]; } },
  { id: 'lvl75', name: 'Alter Hase', text: 'Spieler-Level 75', icon: 'core_heart', shards: 20, prog: s => [s.xp?.lvl ?? 1, 75] },
  { id: 'lvl100', name: 'Urgestein', text: 'Spieler-Level 100', icon: 'core_heart', shards: 60, prog: s => [s.xp?.lvl ?? 1, 100] },
];
export const SEAL_BY_ID: Record<string, SealDef> = Object.fromEntries(SEALS.map(d => [d.id, d]));

export function meisterOn(s: GameState): boolean { return spaeterDa(s, 'meister'); }
export function sealCount(s: GameState): number { return Object.keys(s.meister?.seals || {}).filter(id => SEAL_BY_ID[id]).length; }
/** Kernsplitter-Faktor aus den Siegeln. */
export function sealKernMult(s: GameState): number { return 1 + SEAL_KERN * sealCount(s); }

/** Merkt sich den schnellsten Lauf bis zur Kern-Tiefe (zählt ab dem 3. Kernbruch, vorher ist Rückenwind schwach). */
export function noteKernReached(s: GameState) {
  if ((s.kern?.count || 0) < 3) return;
  const m = meister(s), t = s.run.sec;
  if (t > 0 && (!m.fastRun || t < m.fastRun)) m.fastRun = t;
}

/** Hakt neue Siegel ab, gibt die Kernsplitter und gibt die neuen Siegel zurück. */
export function claimSeals(s: GameState): SealDef[] {
  if (!meisterOn(s)) return [];
  const m = meister(s), out: SealDef[] = [];
  for (const d of SEALS) {
    if (m.seals[d.id]) continue;
    const [cur, goal] = d.prog(s);
    if (cur < goal) continue;
    m.seals[d.id] = Date.now();
    s.kern.shards += d.shards;
    s.kern.total += d.shards;
    out.push(d);
  }
  return out;
}

// ---------------- Tiefbrett (Regeln; Welt in world/deepboard.ts) ----------------
export type DeepBinKind = 'mult' | 'coin' | 'ticket' | 'bell';
export interface DeepBin { kind: DeepBinKind; m: number }
/** Die sieben Preis-Fächer von links nach rechts. */
export const DEEP_BINS: DeepBin[] = [
  { kind: 'mult', m: 1.5 }, { kind: 'coin', m: 1 }, { kind: 'mult', m: 2 }, { kind: 'bell', m: 3 },
  { kind: 'mult', m: 2 }, { kind: 'ticket', m: 1 }, { kind: 'mult', m: 1.5 },
];
/** Glocken-Nagel: so viel mehr Wert je Treffer, höchstens so viele Treffer. */
export const BELL_MULT = 1.06;
export const BELL_MAX = 5;
/** Pausen (Sekunden) für Münzen und Lose aus dem Tiefbrett, und deren Chance pro Kugel. */
export const COIN_EVERY = 15, COIN_CHANCE = 0.25;
export const TICKET_EVERY = 90, TICKET_CHANCE = 0.2;
