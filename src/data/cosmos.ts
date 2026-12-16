// Runde 12 "Cozy & Himmel": Sternenhimmel über dem Dorf (Wunsch der Person: „Über dem Himmel kann noch
// Universum sein; dort könnten mithilfe von Sternenbildern (tägliches Einloggen) Boosts/Unlocks/Sammlungen
// entstehen“).
//
// Regeln:
// - Sterne verdient man auf drei Wegen: einer pro Spieltag (Ortszeit), einer je Meilenstein (Tiefe,
//   Kernbrüche, Spieler-Level) und einer je STARDUST_PER_STAR angeklicktem Sternenstaub.
// - Keine Serie: verpasste Tage sind egal, nichts geht verloren, nichts wird bestraft.
// - Ein verdienter Stern wartet kurz am Himmel (anklicken = sofort setzen), sonst setzt er sich nach
//   AUTO_PLACE Sekunden von selbst. Sterne füllen die Sternenbilder der Reihe nach.
// - Ein volles Sternenbild gibt einen kleinen, festen Dauer-Bonus (gedeckelt, keine Multiplikator-Kette)
//   und ein Booster-Pack. Alles bleibt für immer (auch über den Kernbruch).
//
// Rein (ohne DOM), damit es testbar ist. Welt: world/cosmos.ts, Fenster: ui/cosmos.ts.
import type { GameState } from '../state';

export interface ConstellationDef {
  id: string;
  name: string;
  /** Sterne in Raster-Einheiten (etwa 0..12 × 0..8) */
  pts: [number, number][];
  /** Linien zwischen Sternen (Index-Paare) */
  lines: [number, number][];
  /** Bonus, wenn das Sternenbild voll ist */
  bonus: Partial<CosmosBonus>;
  /** Kurzer Text zum Bonus */
  bonusText: string;
}

export interface CosmosBonus { dmg: number; ore: number; speed: number; xp: number; offlineH: number }

const ring = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [i, (i + 1) % n] as [number, number]);
const chain = (n: number): [number, number][] => Array.from({ length: n - 1 }, (_, i) => [i, i + 1] as [number, number]);

export const CONSTELLATIONS: ConstellationDef[] = [
  { id: 'kruemel', name: 'Der kleine Krümel', pts: [[2, 1], [5, 0], [8, 1.5], [7, 5], [3, 5.5]], lines: ring(5),
    bonus: { dmg: 0.03 }, bonusText: '+3 % Krümel-Kraft' },
  { id: 'hacke', name: 'Die Spitzhacke', pts: [[0, 3], [2, 1], [5, 0], [8, 1], [10, 3], [5, 7]], lines: [...chain(5), [2, 5]],
    bonus: { speed: 0.04 }, bonusText: '+4 % Lauftempo' },
  { id: 'kugel', name: 'Die Kugel', pts: [[5, 0], [3, 2], [6, 3.2], [3.5, 5], [6.5, 6.2], [5, 8]], lines: chain(6),
    bonus: { ore: 0.03 }, bonusText: '+3 % Erz' },
  { id: 'laterne', name: 'Die Laterne', pts: [[5, 0], [3, 2], [7, 2], [2, 5], [8, 5], [3, 8], [7, 8]],
    lines: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6]],
    bonus: { offlineH: 0.5 }, bonusText: '+0,5 h Offline-Zeit' },
  { id: 'katze', name: 'Die Katze', pts: [[1, 0], [3, 2], [6, 2], [8, 0], [8.5, 5], [4.5, 7.5], [0.5, 5]], lines: ring(7),
    bonus: { xp: 0.05 }, bonusText: '+5 % Spieler-XP' },
  { id: 'wuerfel', name: 'Der Würfel', pts: [[0, 3], [5, 3], [5, 8], [0, 8], [3, 0], [8, 0], [8, 5], [3, 5]],
    lines: [...ring(4), [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]],
    bonus: { dmg: 0.03 }, bonusText: '+3 % Krümel-Kraft' },
  { id: 'krone', name: 'Die Krone', pts: [[0, 6], [0, 1], [2.5, 3.5], [5, 0], [7.5, 3.5], [10, 1], [10, 6], [5, 6]], lines: ring(8),
    bonus: { ore: 0.03 }, bonusText: '+3 % Erz' },
  { id: 'drache', name: 'Der Drache', pts: [[0, 5], [1.5, 3], [3.5, 3.5], [5, 6], [7, 6.5], [9, 5], [10, 2.5], [8.5, 0.5], [11.5, 1]],
    lines: [...chain(8), [6, 8]],
    bonus: { speed: 0.04, dmg: 0.02 }, bonusText: '+4 % Lauftempo, +2 % Krümel-Kraft' },
];
export const CONST_BY_ID: Record<string, ConstellationDef> = Object.fromEntries(CONSTELLATIONS.map(c => [c.id, c]));
export const TOTAL_STARS = CONSTELLATIONS.reduce((a, c) => a + c.pts.length, 0);

/** Ab dieser Rekordtiefe (oder nach dem ersten Kernbruch) ist der Sternenhimmel offen. */
export const COSMOS_DEPTH = 36; // Runde 17 „Takt“: vorher 30 m
/** So viele angeklickte Sternenstaub-Funken (Wetter „Sternennacht“) ergeben einen Stern. */
export const STARDUST_PER_STAR = 20;
/** Ein verdienter Stern setzt sich nach so vielen Sekunden von selbst (anklicken geht sofort). */
export const AUTO_PLACE = 45;

export interface Milestone { id: string; text: string; ok: (s: GameState) => boolean }
const best = (s: GameState) => Math.max(s.totals?.maxDepth || 0, s.kern?.best || 0);
export const MILESTONES: Milestone[] = [
  ...[30, 50, 75, 100, 130, 160, 200, 250, 300, 400].map(m => ({ id: 'd' + m, text: `${m} m tief`, ok: (s: GameState) => best(s) >= m })),
  ...[1, 2, 3, 5, 8, 12].map(n => ({ id: 'k' + n, text: n === 1 ? 'erster Kernbruch' : `${n} Kernbrüche`, ok: (s: GameState) => (s.kern?.count || 0) >= n })),
  ...[15, 25, 35, 50].map(l => ({ id: 'l' + l, text: `Spieler-Level ${l}`, ok: (s: GameState) => (s.xp?.lvl ?? 1) >= l })),
];

export interface CosmosState {
  /** gesetzte Sterne insgesamt (füllen die Sternenbilder der Reihe nach) */
  placed: number;
  /** verdiente, noch nicht gesetzte Sterne */
  pending: number;
  /** letzter Tag mit Tagesstern (JJJJ-MM-TT, Ortszeit) */
  day: string;
  /** Tage mit Tagesstern (zählt nur hoch, keine Serie) */
  days: number;
  /** erreichte Meilensteine (id -> 1) */
  ms: Record<string, number>;
  /** Sternenstaub, der schon in Sterne umgewandelt wurde */
  dust: number;
  /** Sterne nach dem letzten Sternenbild (gaben je ein Geschenk) */
  extra: number;
}
export const newCosmos = (): CosmosState => ({ placed: 0, pending: 0, day: '', days: 0, ms: {}, dust: 0, extra: 0 });

export function readCosmos(d: unknown): CosmosState {
  const x = (d && typeof d === 'object' ? d : {}) as Partial<CosmosState>;
  const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
  const ms: Record<string, number> = {};
  for (const [k, v] of Object.entries(x.ms || {})) if (Number(v) > 0) ms[k] = 1;
  return { placed: n(x.placed), pending: Math.min(n(x.pending), 99), day: typeof x.day === 'string' ? x.day : '', days: n(x.days), ms, dust: n(x.dust), extra: n(x.extra) };
}

export const cosmosOpen = (s: GameState) => best(s) >= COSMOS_DEPTH || (s.kern?.count || 0) > 0;

/** Tages-Schlüssel in Ortszeit. */
export function starDay(now: Date = new Date()): string {
  const p = (v: number) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export type StarSource = 'tag' | 'meilenstein' | 'staub';
export interface StarGain { src: StarSource; text: string }

/** Prüft, ob neue Sterne verdient sind, und legt sie auf `pending`. */
export function earnStars(s: GameState, now: Date = new Date()): StarGain[] {
  if (!s.cosmos) s.cosmos = newCosmos();
  const c = s.cosmos, out: StarGain[] = [];
  if (!cosmosOpen(s)) return out;
  const day = starDay(now);
  if (c.day !== day) { c.day = day; c.days++; out.push({ src: 'tag', text: 'Stern des Tages' }); }
  for (const m of MILESTONES) if (!c.ms[m.id] && m.ok(s)) { c.ms[m.id] = 1; out.push({ src: 'meilenstein', text: m.text }); }
  const dust = s.wx?.stars || 0;
  while (dust - c.dust >= STARDUST_PER_STAR) { c.dust += STARDUST_PER_STAR; out.push({ src: 'staub', text: `${STARDUST_PER_STAR} × Sternenstaub` }); }
  c.pending = Math.min(99, c.pending + out.length);
  return out;
}

/** Wo steht Stern Nummer `n` (0-basiert)? Sternenbild-Index und Stern darin; null = alle voll. */
export function starSlot(n: number): { ci: number; si: number } | null {
  let k = n;
  for (let ci = 0; ci < CONSTELLATIONS.length; ci++) {
    const len = CONSTELLATIONS[ci].pts.length;
    if (k < len) return { ci, si: k };
    k -= len;
  }
  return null;
}

/** Wie viele Sterne hat Sternenbild ci schon? */
export function litIn(placed: number, ci: number): number {
  let before = 0;
  for (let i = 0; i < ci; i++) before += CONSTELLATIONS[i].pts.length;
  return Math.max(0, Math.min(CONSTELLATIONS[ci].pts.length, placed - before));
}
export const isComplete = (placed: number, ci: number) => litIn(placed, ci) >= CONSTELLATIONS[ci].pts.length;
export const completedCount = (placed: number) => CONSTELLATIONS.filter((_, i) => isComplete(placed, i)).length;

export interface PlaceResult { ci: number; si: number; completed: boolean; extra: boolean }
/** Setzt einen wartenden Stern. Nach dem letzten Sternenbild zählt er als Extra-Stern (Geschenk). */
export function placeStar(s: GameState): PlaceResult | null {
  const c = s.cosmos;
  if (!c || c.pending <= 0) return null;
  c.pending--;
  const slot = starSlot(c.placed);
  if (!slot) { c.extra++; return { ci: -1, si: -1, completed: false, extra: true }; }
  c.placed++;
  return { ...slot, completed: isComplete(c.placed, slot.ci), extra: false };
}

/** Dauer-Bonus aller vollen Sternenbilder (klein und gedeckelt: höchstens die Summe der Liste). */
export function cosmosBonus(s: Pick<GameState, 'cosmos'>): CosmosBonus {
  const b: CosmosBonus = { dmg: 0, ore: 0, speed: 0, xp: 0, offlineH: 0 };
  const placed = s.cosmos?.placed || 0;
  CONSTELLATIONS.forEach((c, i) => {
    if (!isComplete(placed, i)) return;
    for (const k of Object.keys(c.bonus) as (keyof CosmosBonus)[]) b[k] += c.bonus[k] || 0;
  });
  return b;
}

/** Nächster offener Meilenstein (für das Fenster). */
export function nextMilestone(s: GameState): Milestone | null {
  return MILESTONES.find(m => !s.cosmos?.ms[m.id]) ?? null;
}
