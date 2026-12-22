// Runde 14: Denkmäler – Endgame-Ziele für Grinder nach dem Tiefen Kern.
// Acht Denkmäler auf dem Denkmal-Platz im Dorf. Jedes wächst in sechs Stufen (Bronze bis Sternen)
// mit einer langen Kennzahl über alle Läufe (Rekordtiefe, Kernbrüche, Tiefbrett-Kugeln ...).
// - Jede Stufe gibt einmal Kernsplitter und Gems und dauerhaft +MON_KERN Kernsplitter (gedeckelt: 48 Stufen).
// - Nach der Sternen-Stufe gibt es endlos „Glanz“: jedes weitere Vielfache des Ziels = ein Glanz-Stern (nur Gems).
// - Meister-Rang = Zahl aller Stufen; bestimmte Ränge geben Titel (nicht kaufbar).
// Rein (keine Welt, kein DOM): getestet in tests/denkmal.test.ts.
import type { GameState } from '../state';
import { meister } from './endgame';
import { SPAETER, spaeterDa } from './spaeter';

export interface MonTier { name: string; color: string; glow: number }
/** Die sechs Stufen. glow = Stärke des sanften Leuchtens im Dorf (0 = keins). */
export const MON_TIERS: MonTier[] = [
  { name: 'Bronze', color: '#d08a50', glow: 0 },
  { name: 'Silber', color: '#c8d4e0', glow: 0 },
  { name: 'Gold', color: '#ffd04d', glow: 0.25 },
  { name: 'Platin', color: '#7af0e0', glow: 0.35 },
  { name: 'Diamant', color: '#b8a0ff', glow: 0.45 },
  { name: 'Sternen', color: '#8a8ae8', glow: 0.6 },
];
/** Einmalige Belohnung je Stufe (Index = Stufe 0..5). */
export const MON_SHARDS = [2, 4, 7, 12, 20, 35];
export const MON_GEMS = [5, 10, 15, 25, 40, 60];
/** Dauerhaft mehr Kernsplitter je erreichter Stufe (48 Stufen = +48 %). */
export const MON_KERN = 0.01;
/** Glanz nach der Sternen-Stufe: jedes weitere Ziel × GLANZ_STEP gibt einen Glanz-Stern. */
export const GLANZ_STEP = 1.5;
export const GLANZ_GEMS = 8;
/** Höchstens so viele Glanz-Sterne je Denkmal (Anzeige und Gems; danach zählt nur noch die Zahl). */
export const GLANZ_MAX = 99;

export interface MonumentDef {
  id: string;
  name: string;
  /** Was gezählt wird (kurz) */
  what: string;
  /** Ziele je Stufe. less = kleiner ist besser (z. B. Zeit). */
  goals: number[];
  less?: boolean;
  /** Akzentfarbe (Anzeige) */
  color: string;
  get: (s: GameState) => number;
  /** Anzeige eines Werts (Standard: Zahl) */
  show?: (v: number) => string;
}

const recDepth = (s: GameState) => Math.max(s.totals?.maxDepth || 0, s.kern?.best || 0, s.run?.maxDepth || 0);
const copies = (s: GameState) => Object.values(s.cardCopies || {}).reduce((a, b) => a + (b || 0), 0);
const mins = (sec: number) => `${Math.round(sec / 60)} min`;

/**
 * Balancing (Bot klug, 3 Saaten, 12 h ab dem 3. Kernbruch): pro Stunde ~20.000 Blöcke, ~110 Packs, ~40 Monster,
 * ~1.000 Karten-Kopien, ein Kernbruch alle ~3,5 h. Beim Freischalten (~10 h) sind 1-3 Stufen sofort da,
 * Gold nach ~30-60 h, Sternen ist ein Ziel für Grinder jenseits von 100 %.
 */
export const MONUMENTS: MonumentDef[] = [
  { id: 'tiefe', name: 'Tiefen-Obelisk', what: 'Rekordtiefe', color: '#8fd3ff', goals: [250, 300, 375, 450, 550, 700],
    get: recDepth, show: v => `${Math.floor(v)} m` },
  { id: 'kern', name: 'Kern-Kugel', what: 'Kernbrüche', color: '#ff6ad5', goals: [6, 10, 15, 22, 32, 50],
    get: s => s.kern?.count || 0 },
  { id: 'glocke', name: 'Glockenstuhl', what: 'Kugeln im Tiefbrett', color: '#ffd25a', goals: [1e3, 5e3, 2e4, 6e4, 1.5e5, 4e5],
    get: s => meister(s).deep.balls },
  { id: 'bloecke', name: 'Hacken-Denkmal', what: 'abgebaute Blöcke (alle Läufe)', color: '#5ae0ff', goals: [3e5, 5e5, 1e6, 2e6, 4e6, 8e6],
    get: s => s.totals?.blocks || 0 },
  { id: 'packs', name: 'Pack-Turm', what: 'geöffnete Packs', color: '#c77dff', goals: [1200, 2500, 5000, 10000, 20000, 40000],
    get: s => s.packsOpened || 0 },
  { id: 'monster', name: 'Jäger-Trophäe', what: 'besiegte Monster', color: '#ff7a7a', goals: [800, 1500, 3000, 6000, 12000, 25000],
    get: s => s.monster?.kills || 0 },
  { id: 'blitz', name: 'Sanduhr', what: 'schnellster Lauf bis zum Kern (ab dem 3. Kernbruch)', color: '#ffe08a', less: true,
    goals: [2700, 2100, 1650, 1320, 1080, 900], get: s => meister(s).fastRun || 0, show: v => (v > 0 ? mins(v) : '—') },
  { id: 'sammler', name: 'Sammler-Krone', what: 'gesammelte Karten-Kopien', color: '#ff9a5a', goals: [8000, 15000, 30000, 60000, 120000, 250000],
    get: copies },
];
export const MONUMENT_BY_ID: Record<string, MonumentDef> = Object.fromEntries(MONUMENTS.map(m => [m.id, m]));
export const MON_STAGES = MONUMENTS.length * MON_TIERS.length;

/** Ab wann es die Denkmäler gibt: einen Kernbruch nach dem Tiefen Kern (4. Kernbruch). */
export const DENKMAL_KERN = SPAETER.denkmal.kern;
export function denkmalOn(s: GameState): boolean { return spaeterDa(s, 'denkmal'); }

export interface DenkmalState {
  /** erreichte Stufe je Denkmal (0 = noch keine, 1 = Bronze … 6 = Sternen) */
  tier: Record<string, number>;
  /** Glanz-Sterne je Denkmal (nach Sternen) */
  glanz: Record<string, number>;
  /** Zeitpunkt der letzten neuen Stufe (ms), für das Leuchten im Dorf */
  last: Record<string, number>;
}
export function denkmal(s: GameState): DenkmalState {
  const m = meister(s);
  const d = (m.mon ??= { tier: {}, glanz: {}, last: {} });
  d.tier ??= {}; d.glanz ??= {}; d.last ??= {};
  return d;
}

/** Wie gut ist ein Wert für dieses Denkmal? Erreichte Stufe 0..6 (rein, für Test und Anzeige). */
export function tierFor(def: MonumentDef, v: number): number {
  let t = 0;
  for (const g of def.goals) {
    const ok = def.less ? v > 0 && v <= g : v >= g;
    if (!ok) break;
    t++;
  }
  return t;
}
/** Glanz-Sterne für einen Wert (nur „mehr ist besser“, ab der Sternen-Stufe). */
export function glanzFor(def: MonumentDef, v: number): number {
  if (def.less) return 0;
  const top = def.goals[def.goals.length - 1];
  if (v < top * GLANZ_STEP) return 0;
  return Math.min(GLANZ_MAX, Math.floor(Math.log(v / top) / Math.log(GLANZ_STEP) + 1e-9));
}
/** Nächstes Ziel (oder null, wenn alle Stufen da sind; dann ggf. der nächste Glanz). */
export function nextGoal(def: MonumentDef, tier: number, glanz: number): { goal: number; glanz: boolean } | null {
  if (tier < def.goals.length) return { goal: def.goals[tier], glanz: false };
  if (def.less || glanz >= GLANZ_MAX) return null;
  return { goal: def.goals[def.goals.length - 1] * Math.pow(GLANZ_STEP, glanz + 1), glanz: true };
}
/** Fortschritt 0..1 zum nächsten Ziel. */
export function monProgress(def: MonumentDef, v: number, tier: number, glanz: number): number {
  const n = nextGoal(def, tier, glanz);
  if (!n) return 1;
  if (def.less) {
    if (v <= 0) return 0;
    const prev = tier > 0 ? def.goals[tier - 1] : n.goal * 2;
    return Math.max(0, Math.min(1, (prev - v) / Math.max(1, prev - n.goal)));
  }
  return Math.max(0, Math.min(1, v / n.goal));
}

/** Meister-Rang = Summe aller Stufen. */
export function stagesDone(s: GameState): number {
  const t = s.meister?.mon?.tier || {};
  return MONUMENTS.reduce((a, m) => a + Math.min(MON_TIERS.length, t[m.id] || 0), 0);
}
export function glanzTotal(s: GameState): number {
  const g = s.meister?.mon?.glanz || {};
  return MONUMENTS.reduce((a, m) => a + (g[m.id] || 0), 0);
}
/** Kernsplitter-Faktor aus den Denkmal-Stufen. */
export function monKernMult(s: GameState): number { return 1 + MON_KERN * stagesDone(s); }

/** Ränge (Titel) nach Zahl der Stufen. Titel mit id gibt es dazu im Gem-Laden als verdienten Titel. */
export const MON_RANKS: { need: number; name: string; title?: string }[] = [
  { need: 0, name: 'Grundstein' },
  { need: 4, name: 'Steinmetz' },
  { need: 10, name: 'Denkmalbauer', title: 'denkmalbauer' },
  { need: 18, name: 'Bildhauer' },
  { need: 26, name: 'Hüter der Tiefe', title: 'hueter' },
  { need: 34, name: 'Großmeister' },
  { need: 42, name: 'Legende des Kerns' },
  { need: 48, name: 'Sternenmeister', title: 'sternenmeister' },
];
export function rankOfStages(n: number) {
  let i = 0;
  while (i + 1 < MON_RANKS.length && n >= MON_RANKS[i + 1].need) i++;
  return { i, ...MON_RANKS[i], next: MON_RANKS[i + 1] };
}

export interface MonGain { def: MonumentDef; tier: number; glanz: boolean; shards: number; gems: number; title?: string }

/** Prüft alle Denkmäler, gibt Belohnungen und gibt neue Stufen und Glanz-Sterne zurück. */
export function claimMonuments(s: GameState, now = Date.now()): MonGain[] {
  if (!denkmalOn(s)) return [];
  const d = denkmal(s), out: MonGain[] = [];
  const rank0 = rankOfStages(stagesDone(s)).i;
  for (const def of MONUMENTS) {
    const v = def.get(s);
    const have = d.tier[def.id] || 0, want = tierFor(def, v);
    for (let t = have; t < want; t++) {
      const g: MonGain = { def, tier: t + 1, glanz: false, shards: MON_SHARDS[t], gems: MON_GEMS[t] };
      s.kern.shards += g.shards; s.kern.total += g.shards;
      s.gems = (s.gems || 0) + g.gems; s.gemsTotal = (s.gemsTotal || 0) + g.gems;
      out.push(g);
    }
    if (want > have) { d.tier[def.id] = want; d.last[def.id] = now; }
    if ((d.tier[def.id] || 0) >= MON_TIERS.length) {
      const gl = d.glanz[def.id] || 0, gw = glanzFor(def, v);
      for (let k = gl; k < gw; k++) {
        s.gems = (s.gems || 0) + GLANZ_GEMS; s.gemsTotal = (s.gemsTotal || 0) + GLANZ_GEMS;
        out.push({ def, tier: MON_TIERS.length, glanz: true, shards: 0, gems: GLANZ_GEMS });
      }
      if (gw > gl) { d.glanz[def.id] = gw; d.last[def.id] = now; }
    }
  }
  // Ränge mit Titel (verdiente Titel, nicht kaufbar)
  const n = stagesDone(s), rank = rankOfStages(n);
  for (const r of MON_RANKS) {
    const key = 'title:' + r.title;
    if (r.title && n >= r.need && s.look && !s.look.owned.includes(key)) s.look.owned.push(key);
  }
  if (rank.i > rank0 && out.length) out[out.length - 1].title = rank.name;
  return out;
}
