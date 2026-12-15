// Runde 8: Ruhmeshalle. Besondere Krümel (hohes Level, Boss besiegt, Held eines Laufs ...) bekommen hier
// einen Ehrenplatz. Der Eintrag bleibt für immer (auch über den Kernbruch), der Name kommt aus data/names.ts.
import type { GameState } from '../state';
import { krumelName } from './names';

export type FameWhy = 'erster' | 'meister' | 'grossmeister' | 'legende' | 'boss' | 'held' | 'kernbrecher';
export interface FameReason { name: string; text: string; title: string; color: string; icon: string }
export const FAME_REASONS: Record<FameWhy, FameReason> = {
  erster: { name: 'Der Erste', text: 'dein allererster Krümel', title: 'der Erste', color: '#ffe08a', icon: 'hero' },
  meister: { name: 'Meister', text: 'hat Level 20 erreicht', title: 'der Meister', color: '#ffd166', icon: 'record' },
  grossmeister: { name: 'Großmeister', text: 'hat Level 35 erreicht', title: 'der Große', color: '#8ae8ff', icon: 'record' },
  legende: { name: 'Legende', text: 'hat Level 50 erreicht', title: 'die Legende', color: '#ff8af0', icon: 'record' },
  boss: { name: 'Bosstöter', text: 'hat einen Boss besiegt', title: 'der Tapfere', color: '#ff7a7a', icon: 'boss' },
  held: { name: 'Held des Laufs', text: 'hat in einem Lauf am meisten geschafft', title: 'der Fleißige', color: '#9fe3a0', icon: 'hero' },
  kernbrecher: { name: 'Kernbrecher', text: 'war beim Kernbruch der Tiefste', title: 'der Tiefe', color: '#ff9a5a', icon: 'depth' },
};
/** Reihenfolge für Titel: der seltenste Grund gibt den Beinamen. */
const TITLE_ORDER: FameWhy[] = ['legende', 'boss', 'grossmeister', 'kernbrecher', 'meister', 'held', 'erster'];
/** Diese Gründe gibt es je Krümel nur einmal (die anderen zählen hoch). */
const ONCE = new Set<FameWhy>(['erster', 'meister', 'grossmeister', 'legende']);
/** Ab diesem Krümel-Level gibt es einen Ruhmeshallen-Platz (Ränge aus data/rewards.ts). */
export const FAME_LEVELS: [number, FameWhy][] = [[20, 'meister'], [35, 'grossmeister'], [50, 'legende']];

export interface FameEntry {
  kind: string;
  slot: number;
  /** Grund -> wie oft (Boss, Held zählen hoch) */
  why: Partial<Record<FameWhy, number>>;
  /** wann zuerst aufgenommen (ms) */
  at: number;
  /** höchstes bekanntes Level */
  lvl: number;
}

export const fameKey = (kind: string, slot: number) => `${kind}#${slot}`;

/** Nimmt einen Krümel auf oder ergänzt einen Grund. true = neuer Grund (für eine Meldung). */
export function addFame(s: GameState, kind: string, slot: number, why: FameWhy, lvl = 0): boolean {
  if (!s.fame) s.fame = {};
  const k = fameKey(kind, slot);
  const e = s.fame[k] ||= { kind, slot, why: {}, at: Date.now(), lvl };
  e.lvl = Math.max(e.lvl, lvl);
  const had = (e.why[why] || 0) > 0;
  // Level-Gründe und "Der Erste" gibt es nur einmal; Boss, Held, Kernbrecher zählen hoch
  e.why[why] = ONCE.has(why) ? 1 : (e.why[why] || 0) + 1;
  return !had;
}

export function fameCount(s: GameState): number { return s.fame ? Object.keys(s.fame).length : 0; }

/** Name mit Beinamen, z. B. "Bröselbert der Tapfere". */
export function fameName(s: GameState, e: FameEntry): string {
  const best = TITLE_ORDER.find(w => (e.why[w] || 0) > 0);
  const n = krumelName(s.nameSeed, e.kind, e.slot);
  return best ? `${n} ${FAME_REASONS[best].title}` : n;
}

/** Sortiert: meiste Gründe, dann höchstes Level, dann ältester. */
export function fameList(s: GameState): FameEntry[] {
  const score = (e: FameEntry) => Object.values(e.why).reduce((a, b) => a + (b || 0), 0);
  return Object.values(s.fame || {}).sort((a, b) => score(b) - score(a) || b.lvl - a.lvl || a.at - b.at);
}

export function readFame(raw: unknown): Record<string, FameEntry> {
  const out: Record<string, FameEntry> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, any>)) {
    if (!v || typeof v.kind !== 'string' || !(Number(v.slot) >= 0)) continue;
    const why: Partial<Record<FameWhy, number>> = {};
    for (const w of Object.keys(FAME_REASONS) as FameWhy[]) if (Number(v.why?.[w]) > 0) why[w] = Math.floor(Number(v.why[w]));
    out[k] = { kind: v.kind, slot: Math.floor(Number(v.slot)), why, at: Number(v.at) || Date.now(), lvl: Number(v.lvl) || 0 };
  }
  return out;
}
