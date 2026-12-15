// Runde 8: Kernbruch-Rückblick. Jeder Lauf merkt sich am Start einen Schnappschuss der Zähler (s.run.t0)
// und die Krümel-Erfahrung (s.run.crew0); unterwegs sammelt er "beste Momente" (s.run.moments).
// Beim Kernbruch entsteht daraus ein Rückblick (Recap) mit Rekorden, der in der Lauf-Chronik (s.kern.hist) landet.
import type { GameState } from '../state';
import { addFame, type FameWhy } from './fame';
import { CHALLENGE_BY_ID } from './challenges';

export interface RunSnap {
  blocks: number; kills: number; bosses: number; packs: number; jackpots: number; shinies: number;
  xpLvl: number; animals: number; ach: number; cards: number;
}
export interface Moment { icon: string; text: string; score: number; sec: number; color?: string }

export function snapRun(s: GameState): RunSnap {
  return {
    blocks: s.totals?.blocks || 0,
    kills: s.monster?.kills || 0,
    bosses: s.monster?.bosses || 0,
    packs: s.packsOpened || 0,
    jackpots: s.gamble?.jackpots || 0,
    shinies: s.totals?.shinies || 0,
    xpLvl: s.xp?.lvl || 1,
    animals: s.zoo?.freed || 0,
    ach: s.ach ? Object.keys(s.ach).length : 0,
    cards: s.cards ? Object.values(s.cards).filter(v => v > 0).length : 0,
  };
}
const copyCrew = (c: Record<string, number[]>) => Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [k, v.slice()]));

/** Setzt den Start-Schnappschuss für den neuen Lauf (nach startRun und beim ersten Spielstart). */
export function beginRun(s: GameState) {
  s.run.t0 = snapRun(s);
  s.run.crew0 = copyCrew(s.crew);
  s.run.moments = [];
}

/** Höchstens so viele Momente je Lauf (die besten bleiben). */
export const MAX_MOMENTS = 6;
/** Merkt sich einen besonderen Moment im Lauf; gleiche Texte zählen hoch ("×2"). */
export function noteMoment(s: GameState, icon: string, text: string, score: number, color?: string) {
  const r = s.run;
  if (!r) return;
  const list = (r.moments ||= []);
  const same = list.find(m => m.text === text || m.text.startsWith(text + ' ×'));
  if (same) {
    const n = (Number(same.text.match(/ ×(\d+)$/)?.[1]) || 1) + 1;
    same.text = `${text} ×${n}`;
    same.score += score * 0.3;
    return;
  }
  list.push({ icon, text, score, sec: Math.round(r.sec || 0), color });
  list.sort((a, b) => b.score - a.score);
  if (list.length > MAX_MOMENTS) list.length = MAX_MOMENTS;
}

export interface RecapHero { kind: string; slot: number; xp: number }
export interface Recap {
  n: number;          // Nummer des Kernbruchs
  at: number;         // Zeitpunkt (ms)
  depth: number; sec: number; ore: number; layers: number;
  blocks: number; kills: number; bosses: number; packs: number; jackpots: number; shinies: number;
  levels: number; animals: number; ach: number; cards: number;
  shards: number;     // Kernsplitter aus diesem Kernbruch
  hero?: RecapHero;   // Krümel mit der meisten Erfahrung im Lauf
  deep?: { kind: string; slot: number }; // tiefster Krümel beim Kernbruch
  moments: Moment[];
  records: RecordId[];
  auto?: string;      // neue Automatik (Name)
  chal?: string;      // Lauf-Herausforderung (Name), falls es eine gab
}

export type RecordId = 'depth' | 'fastest' | 'ore' | 'blocks' | 'bosses';
export const RECORDS: Record<RecordId, { name: string; better: (a: number, b: number) => boolean; of: (r: Recap) => number }> = {
  depth: { name: 'Tiefster Lauf', better: (a, b) => a > b, of: r => r.depth },
  fastest: { name: 'Schnellster Lauf', better: (a, b) => a < b, of: r => r.sec },
  ore: { name: 'Meistes Erz', better: (a, b) => a > b, of: r => r.ore },
  blocks: { name: 'Meiste Blöcke', better: (a, b) => a > b, of: r => r.blocks },
  bosses: { name: 'Meiste Bosse', better: (a, b) => a > b, of: r => r.bosses },
};
/** Lauf-Chronik: so viele Läufe bleiben gespeichert. */
export const HIST_MAX = 30;

/** Wer im Lauf am meisten Erfahrung gesammelt hat. */
export function runHero(s: GameState): RecapHero | undefined {
  const c0 = s.run.crew0 || {};
  let best: RecapHero | undefined;
  for (const [kind, arr] of Object.entries(s.crew || {})) {
    arr.forEach((xp, slot) => {
      const d = xp - (c0[kind]?.[slot] || 0);
      if (d > 0 && (!best || d > best.xp)) best = { kind, slot, xp: Math.round(d) };
    });
  }
  return best;
}

/**
 * Baut den Rückblick des laufenden Laufs (vor dem Zurücksetzen), trägt Rekorde und Chronik ein
 * und nimmt den Helden (und den Kernbrecher) in die Ruhmeshalle auf. Ruft doKernbruch auf.
 */
export function finishRun(s: GameState, shards: number, opts: { deep?: { kind: string; slot: number }; auto?: string } = {}): Recap {
  const t0 = s.run.t0 || snapRun(s);
  const now = snapRun(s);
  const d = (k: keyof RunSnap) => Math.max(0, now[k] - t0[k]);
  const chalId = s.chal?.cur;
  const chalName = chalId ? CHALLENGE_BY_ID[chalId]?.name ?? chalId : undefined;
  const r: Recap = {
    n: s.kern.count + 1,
    at: Date.now(),
    depth: s.run.maxDepth, sec: Math.round(s.run.sec), ore: s.run.ore, layers: s.run.layers,
    blocks: d('blocks'), kills: d('kills'), bosses: d('bosses'), packs: d('packs'), jackpots: d('jackpots'), shinies: d('shinies'),
    levels: d('xpLvl'), animals: d('animals'), ach: d('ach'), cards: d('cards'),
    shards,
    hero: runHero(s),
    deep: opts.deep,
    moments: (s.run.moments || []).slice(),
    records: [],
    auto: opts.auto,
    chal: chalName,
  };
  // Rekorde: gegen alle bisherigen Läufe der Chronik bzw. die gespeicherten Bestwerte
  const rec = (s.kern.rec ||= {});
  for (const id of Object.keys(RECORDS) as RecordId[]) {
    const def = RECORDS[id], v = def.of(r);
    if (id === 'bosses' && v <= 0) continue;
    const old = rec[id];
    if (old === undefined || def.better(v, old)) {
      if (old !== undefined) r.records.push(id);
      rec[id] = v;
    }
  }
  const hist = (s.kern.hist ||= []);
  hist.push(r);
  if (hist.length > HIST_MAX) hist.splice(0, hist.length - HIST_MAX);
  const fame = (w: FameWhy, k?: { kind: string; slot: number }) => { if (k) addFame(s, k.kind, k.slot, w); };
  fame('held', r.hero);
  fame('kernbrecher', r.deep);
  return r;
}

export function fmtDur(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(x).padStart(2, '0')} s`;
  return `${x} s`;
}
/** Kurz für Kacheln: "1 h 05", "50 min", "42 s". */
export function fmtShort(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')}`;
  if (m > 0) return `${m} min`;
  return `${Math.floor(sec)} s`;
}
