// Runde 8 "Jeder Lauf anders": tägliche Mini-Aufgaben.
// Jeden Tag (Ortszeit) gibt es 3 kleine, chillige Ziele, die beim normalen Spielen von selbst passieren
// (Blöcke brechen, Kugeln rollen lassen, ein paar Minuten spielen ...). Geschafft = Belohnung sofort,
// alle drei = Tages-Truhe. Verpasste Tage sind egal: es gibt keine Serie, die reißen kann, und keine Strafe.
// Einmal pro Tag darf man eine Aufgabe tauschen.
//
// Balancing: höchstens 3 Aufgaben + 1 Truhe pro Tag. Erz-Belohnungen sind "Sekunden Einkommen" (wachsen nie
// schneller als die Wirtschaft), Packs höchstens 2 pro Tag, Gems höchstens 25 pro Tag.
import type { GameState } from '../state';

export type DailyKind = 'blocks' | 'balls' | 'layers' | 'ore' | 'play' | 'marks' | 'kills' | 'pets' | 'scratch' | 'packs';
export type DailyRewardKind = 'ore' | 'pack' | 'ticket' | 'gems';

export interface DailyTask { kind: DailyKind; base: number; goal: number; reward: DailyRewardKind; done: number }
export interface DailyState {
  /** Tag der aktuellen Aufgaben (JJJJ-MM-TT, Ortszeit) */
  day: string;
  tasks: DailyTask[];
  /** heute schon getauscht? */
  swapped: number;
  /** Truhe für alle drei heute geöffnet? */
  chest: number;
  /** Tage, an denen alle drei geschafft wurden (zählt nur hoch, keine Serie) */
  fullDays: number;
  /** insgesamt geschaffte Aufgaben */
  doneTotal: number;
}
export const newDaily = (): DailyState => ({ day: '', tasks: [], swapped: 0, chest: 0, fullDays: 0, doneTotal: 0 });

const KINDS: DailyKind[] = ['blocks', 'balls', 'layers', 'ore', 'play', 'marks', 'kills', 'pets', 'scratch', 'packs'];
export function readDaily(d: unknown): DailyState {
  const x = (d && typeof d === 'object' ? d : {}) as Partial<DailyState>;
  const tasks: DailyTask[] = [];
  for (const t of Array.isArray(x.tasks) ? x.tasks : []) {
    if (!t || !KINDS.includes(t.kind)) continue;
    tasks.push({ kind: t.kind, base: Number(t.base) || 0, goal: Math.max(1, Number(t.goal) || 1), reward: (['ore', 'pack', 'ticket', 'gems'] as const).includes(t.reward) ? t.reward : 'ore', done: Number(t.done) || 0 });
  }
  return { day: typeof x.day === 'string' ? x.day : '', tasks: tasks.slice(0, 3), swapped: Number(x.swapped) || 0, chest: Number(x.chest) || 0, fullDays: Number(x.fullDays) || 0, doneTotal: Number(x.doneTotal) || 0 };
}

/** Tages-Schlüssel in Ortszeit (neue Aufgaben um Mitternacht). */
export function dayKey(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Zähler, an denen der Fortschritt gemessen wird (Fortschritt = Zähler jetzt − Zähler beim Verteilen). */
export function metric(s: GameState, k: DailyKind): number {
  switch (k) {
    case 'blocks': return s.totals.blocks || 0;
    case 'balls': return s.totals.balls || 0;
    case 'layers': return s.totals.layers || 0;
    case 'ore': return s.totals.ore || 0;
    case 'play': return s.totals.playSec || 0;
    case 'marks': return s.totals.clicks || 0;
    case 'kills': return s.monster?.kills || 0;
    case 'pets': return s.zoo?.pets || 0;
    case 'scratch': return s.gamble?.scratched || 0;
    case 'packs': return s.packsOpened || 0;
  }
}

/** So viele Sekunden Spielzeit soll eine Aufgabe mit Tempo-Ziel ungefähr brauchen. */
export const DAILY_SECS = 900;
/** Erz-Belohnung = so viele Sekunden Einkommen (Aufgabe / Truhe). */
export const DAILY_ORE_SECS = 180, CHEST_ORE_SECS = 600;
export const DAILY_GEMS = 5, CHEST_GEMS = 10;

const nice = (v: number) => {
  if (v < 10) return Math.max(1, Math.round(v));
  const p = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / p) * p;
};
/** Tempo-Ziel: bisheriger Schnitt pro Spielsekunde × DAILY_SECS, mit Untergrenze. */
function paced(s: GameState, k: DailyKind, min: number): number {
  const sec = Math.max(600, s.totals.playSec || 0);
  return Math.max(min, nice((metric(s, k) / sec) * DAILY_SECS));
}

interface KindDef { text: (n: number) => string; ok: (s: GameState) => boolean; goal: (s: GameState) => number }
const on = (s: GameState, id: string) => !!s.unlocked?.[id];
export const DAILY_KINDS: Record<DailyKind, KindDef> = {
  blocks: { text: n => `Brich ${fmtN(n)} Blöcke`, ok: () => true, goal: s => paced(s, 'blocks', 100) },
  balls: { text: n => `Lass ${fmtN(n)} Kugeln durchs Nagelbrett rollen`, ok: () => true, goal: s => paced(s, 'balls', 100) },
  layers: { text: n => n === 1 ? 'Schaffe eine Ebene' : `Schaffe ${n} Ebenen`, ok: () => true, goal: s => Math.min(4, paced(s, 'layers', 1)) },
  ore: { text: n => `Verdiene ${fmtN(n)} Erz`, ok: () => true, goal: s => nice(Math.max(500, (s.oreRate || 0) * DAILY_SECS)) },
  play: { text: n => `Lass das Spiel ${Math.round(n / 60)} Minuten laufen`, ok: () => true, goal: () => 20 * 60 },
  marks: { text: n => `Markiere ${n} Blöcke mit einem Klick`, ok: () => true, goal: () => 5 },
  kills: { text: n => `Deine Jäger besiegen ${fmtN(n)} Monster`, ok: s => on(s, 'monster') && (s.monster?.kills || 0) >= 5, goal: s => Math.min(30, paced(s, 'kills', 2)) },
  pets: { text: n => `Streichle ${n} Tiere im Tiergarten`, ok: s => (s.zoo?.freed || 0) > 0, goal: () => 3 },
  scratch: { text: n => n === 1 ? 'Rubbel ein Los frei' : `Rubbel ${n} Lose frei`, ok: s => on(s, 'rubbel') && (s.gamble?.tickets || 0) >= 1, goal: s => Math.min(2, s.gamble?.tickets || 1) },
  packs: { text: n => n === 1 ? 'Öffne ein Booster-Pack' : `Öffne ${n} Booster-Packs`, ok: s => on(s, 'packs') && (s.packs || 0) >= 1, goal: s => Math.min(2, s.packs || 1) },
};
function fmtN(n: number): string {
  if (n < 10000) return String(n);
  const u = ['K', 'M', 'B', 'T'];
  let i = -1, v = n;
  while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; }
  return (v >= 100 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, '')) + u[i];
}
export function taskText(t: DailyTask): string {
  return DAILY_KINDS[t.kind].text(t.goal);
}
export function taskProg(s: GameState, t: DailyTask): number {
  return Math.max(0, Math.min(t.goal, metric(s, t.kind) - t.base));
}

/** Kleiner Zufall aus einem Text (gleicher Tag = gleiche Aufgaben, auch nach Neuladen). */
function seeded(str: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Welche Belohnungen schon gehen (Lose und Gems erst, wenn freigeschaltet). */
export function rewardPool(s: GameState): DailyRewardKind[] {
  const out: DailyRewardKind[] = ['ore'];
  if (on(s, 'packs')) out.push('pack');
  if (on(s, 'rubbel')) out.push('ticket');
  if (on(s, 'erfolge')) out.push('gems');
  return out;
}

function makeTask(s: GameState, kind: DailyKind, reward: DailyRewardKind): DailyTask {
  return { kind, base: metric(s, kind), goal: DAILY_KINDS[kind].goal(s), reward, done: 0 };
}

/** Verteilt neue Aufgaben für den Tag (3 verschiedene Arten, höchstens ein Pack als Belohnung). */
export function rollDaily(s: GameState, day: string, salt = ''): DailyTask[] {
  const r = seeded(day + salt + (s.totals.blocks % 97));
  const kinds = KINDS.filter(k => DAILY_KINDS[k].ok(s));
  const pick: DailyKind[] = [];
  while (pick.length < 3 && kinds.length) pick.push(kinds.splice(Math.floor(r() * kinds.length), 1)[0]);
  const pool = rewardPool(s);
  let packs = 0;
  return pick.map(k => {
    let rw = pool[Math.floor(r() * pool.length)];
    if (rw === 'pack' && packs++ >= 1) rw = 'ore';
    return makeTask(s, k, rw);
  });
}

/** Neuer Tag? Dann neue Aufgaben. Gibt true zurück, wenn neu verteilt wurde. Alte, offene Aufgaben verfallen still. */
export function refreshDaily(s: GameState, now: Date = new Date()): boolean {
  const day = dayKey(now);
  if (s.daily.day === day && s.daily.tasks.length) return false;
  s.daily.day = day;
  s.daily.tasks = rollDaily(s, day);
  s.daily.swapped = 0;
  s.daily.chest = 0;
  return true;
}

/** Eine offene Aufgabe gegen eine andere tauschen (einmal pro Tag). */
/** 0.10.x: Nach dem freien Tausch kostet jeder weitere Tausch Gems (Gem-Senke, kein Vorteil beim Erz). */
export const SWAP_GEMS = 15;
export function swapTask(s: GameState, i: number, pay = false): boolean {
  const d = s.daily, t = d.tasks[i];
  if (!t || t.done || (d.swapped && (!pay || (s.gems || 0) < SWAP_GEMS))) return false;
  const paid = !!d.swapped;
  const used = new Set(d.tasks.map(x => x.kind));
  const r = seeded(d.day + 'swap' + i + s.totals.blocks);
  const kinds = KINDS.filter(k => !used.has(k) && DAILY_KINDS[k].ok(s));
  if (!kinds.length) return false;
  const k = kinds[Math.floor(r() * kinds.length)];
  d.tasks[i] = makeTask(s, k, t.reward);
  if (paid) s.gems -= SWAP_GEMS;
  d.swapped = 1;
  return true;
}

export interface DailyEvent { kind: 'task' | 'chest'; text: string; reward: DailyRewardKind[] }
/** Hakt geschaffte Aufgaben ab. Die Belohnung zahlt der Aufrufer aus (braucht das Spiel für Lose/Packs). */
export function checkDaily(s: GameState): DailyEvent[] {
  const d = s.daily, out: DailyEvent[] = [];
  for (const t of d.tasks) {
    if (t.done || taskProg(s, t) < t.goal) continue;
    t.done = 1;
    d.doneTotal++;
    out.push({ kind: 'task', text: taskText(t), reward: [t.reward] });
  }
  if (!d.chest && d.tasks.length === 3 && d.tasks.every(t => t.done)) {
    d.chest = 1;
    d.fullDays++;
    const pool = rewardPool(s);
    const rw: DailyRewardKind[] = pool.includes('pack') ? ['pack'] : ['ore'];
    if (pool.includes('gems')) rw.push('gems');
    if (pool.includes('ticket')) rw.push('ticket');
    out.push({ kind: 'chest', text: 'Tages-Truhe', reward: rw });
  }
  return out;
}

/** Titel für die Tagesaufgaben (nicht kaufbar): Tage mit allen drei Aufgaben. */
export const DAILY_TITLES: { id: string; need: number; text: string }[] = [
  { id: 'fleissbiene', need: 7, text: 'an 7 Tagen alle Tagesaufgaben geschafft (muss keine Serie sein)' },
];
