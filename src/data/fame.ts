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
  /** Runde 9: eigener Name (umbenannt in der Ruhmeshalle), sonst der feste Name aus data/names.ts */
  nick?: string;
  /** Runde 9 Lebenslauf: Blöcke seit der Aufnahme, tiefster Abbau (m), Erz-Arten (Lieblings-Erz), Taten */
  blocks?: number;
  deep?: number;
  fav?: Record<string, number>;
  log?: FameDeed[];
}
/** Eine Tat im Lebenslauf: in welchem Lauf (Kernbruch-Nummer + 1), welcher Grund. */
export interface FameDeed { run: number; why: FameWhy; at: number }
/** So viele Taten merkt sich ein Lebenslauf (die neuesten). */
export const FAME_LOG_MAX = 12;
/** Längster eigener Name. */
export const NICK_MAX = 18;

/** Runde 9: Ruhm-Bonus „Vorbilder“: je geehrtem Krümel +1 % Schaden für alle, höchstens +10 % (gedeckelt). */
export const FAME_BONUS_EACH = 0.01;
export const FAME_BONUS_MAX = 0.1;
export function fameDmg(s: GameState): number { return 1 + Math.min(FAME_BONUS_MAX, FAME_BONUS_EACH * fameCount(s)); }

/** Ausbaustufe der Halle im Dorf: 0 = Grundbau, 1 = linker Flügel (ab 4), 2 = rechter Flügel (ab 8), 3 = Turm (ab 12). */
export const HALL_STAGES = [4, 8, 12];
export function hallStage(s: GameState): number { const n = fameCount(s); return HALL_STAGES.filter(v => n >= v).length; }
/** Statuen vor der Halle: die besten drei (ab 1 Eintrag), Material nach Rang. */
export const STATUE_MATS = ['gold', 'bronze', 'stone'] as const;
export type StatueMat = typeof STATUE_MATS[number];

export const fameKey = (kind: string, slot: number) => `${kind}#${slot}`;

/** Nimmt einen Krümel auf oder ergänzt einen Grund. true = neuer Grund (für eine Meldung). */
export function addFame(s: GameState, kind: string, slot: number, why: FameWhy, lvl = 0): boolean {
  if (!s.fame) s.fame = {};
  const k = fameKey(kind, slot);
  const e = s.fame[k] ||= { kind, slot, why: {}, at: Date.now(), lvl };
  e.lvl = Math.max(e.lvl, lvl);
  const had = (e.why[why] || 0) > 0;
  if (had && ONCE.has(why)) return false;
  // Level-Gründe und "Der Erste" gibt es nur einmal; Boss, Held, Kernbrecher zählen hoch
  e.why[why] = ONCE.has(why) ? 1 : (e.why[why] || 0) + 1;
  // Runde 9: Lebenslauf – jede Tat mit Lauf-Nummer
  const log = (e.log ||= []);
  log.push({ run: (s.kern?.count || 0) + 1, why, at: Date.now() });
  if (log.length > FAME_LOG_MAX) log.splice(0, log.length - FAME_LOG_MAX);
  return !had;
}

/** Runde 9: ein geehrter Krümel hat einen Block abgebaut (für den Lebenslauf). */
export function fameDig(e: FameEntry, ore: string, depth: number, lvl: number) {
  e.blocks = (e.blocks || 0) + 1;
  if (depth > (e.deep || 0)) e.deep = Math.floor(depth);
  if (lvl > e.lvl) e.lvl = lvl;
  const f = (e.fav ||= {});
  f[ore] = (f[ore] || 0) + 1;
}
/** Häufigstes Erz im Lebenslauf (oder ''). */
export function favOre(e: FameEntry): string {
  let best = '', n = 0;
  for (const [k, v] of Object.entries(e.fav || {})) if (v > n) { n = v; best = k; }
  return best;
}

/** Eigenen Namen setzen; leer = wieder der feste Name. Nur Buchstaben, Zahlen, Leer- und Bindestrich. */
export function renameFame(s: GameState, kind: string, slot: number, nick: string): boolean {
  const e = s.fame?.[fameKey(kind, slot)];
  if (!e) return false;
  const clean = cleanNick(nick);
  if (clean) e.nick = clean; else delete e.nick;
  return true;
}
export function cleanNick(nick: string): string {
  return String(nick || '').replace(/[^\p{L}\p{N} \-']/gu, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);
}
/** Name eines Krümels: eigener Name aus der Ruhmeshalle, sonst der feste. */
export function displayName(s: GameState, kind: string, slot: number): string {
  return s.fame?.[fameKey(kind, slot)]?.nick || krumelName(s.nameSeed, kind, slot);
}
/** Neu geehrt (oder neuer Grund) in diesem Lauf: für die Ehrungs-Szene im Rückblick. */
export function honoredInRun(s: GameState, run: number): { e: FameEntry; why: FameWhy[] }[] {
  const out: { e: FameEntry; why: FameWhy[] }[] = [];
  for (const e of fameList(s)) {
    const why = [...new Set((e.log || []).filter(d => d.run === run).map(d => d.why))];
    if (why.length) out.push({ e, why });
  }
  return out;
}

export function fameCount(s: GameState): number { return s.fame ? Object.keys(s.fame).length : 0; }

/** Name mit Beinamen, z. B. "Bröselbert der Tapfere". */
export function fameName(s: GameState, e: FameEntry): string {
  const best = TITLE_ORDER.find(w => (e.why[w] || 0) > 0);
  const n = e.nick || krumelName(s.nameSeed, e.kind, e.slot);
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
    const e: FameEntry = { kind: v.kind, slot: Math.floor(Number(v.slot)), why, at: Number(v.at) || Date.now(), lvl: Number(v.lvl) || 0 };
    if (typeof v.nick === 'string' && cleanNick(v.nick)) e.nick = cleanNick(v.nick);
    if (Number(v.blocks) > 0) e.blocks = Math.floor(Number(v.blocks));
    if (Number(v.deep) > 0) e.deep = Math.floor(Number(v.deep));
    if (v.fav && typeof v.fav === 'object') {
      const fav: Record<string, number> = {};
      for (const [o, c] of Object.entries(v.fav)) if (Number(c) > 0) fav[o] = Math.floor(Number(c));
      e.fav = fav;
    }
    if (Array.isArray(v.log)) {
      e.log = v.log.filter((d: any) => d && (d.why in FAME_REASONS) && Number(d.run) > 0)
        .map((d: any) => ({ run: Math.floor(Number(d.run)), why: d.why as FameWhy, at: Number(d.at) || 0 })).slice(-FAME_LOG_MAX);
    }
    out[k] = e;
  }
  return out;
}
