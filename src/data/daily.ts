// Dorfkiste am Dorfbrett (Runde 47, früher „Tagesaufgaben“ mit eigener Liste; die Bitten stehen jetzt alle in
// data/errands.ts). Jede CRATE_NEED-te erfüllte Bitte füllt eine Kiste, beim Öffnen wählt man 1 von 3 Dingen.
// Die erste Kiste an einem Tag gibt Gems dazu, und ein neuer Tag hängt das Brett sofort voll. Verpasste Tage sind
// egal: keine Serie, keine Strafe. Wartet schon CRATE_MAX, öffnet das Dorf die nächste selbst.
//
// Balancing: Erz sind "Sekunden Einkommen", höchstens CRATE_GEMS Gems pro Tag aus Kisten.
import type { GameState } from '../state';

export type CrateGift = 'ore' | 'pack' | 'ticket';
export interface DailyState {
  /** Tag, für den das Brett zuletzt aufgefüllt wurde (JJJJ-MM-TT, Ortszeit) */
  day: string;
  /** heute schon getauscht? */
  swapped: number;
  /** heute schon eine Kiste geöffnet? (die erste gibt Gems) */
  chest: number;
  /** Tage mit mindestens einer Kiste (zählt nur hoch, keine Serie) */
  fullDays: number;
  /** insgesamt geschaffte Bitten (früher Tagesaufgaben, zählt für die Erfolge weiter) */
  doneTotal: number;
  /** Bitten in der angefangenen Kiste */
  part: number;
  /** volle Kisten, die aufs Öffnen warten */
  crates: number;
}
export const newDaily = (): DailyState => ({ day: '', swapped: 0, chest: 0, fullDays: 0, doneTotal: 0, part: 0, crates: 0 });

/** so viele Bitten füllen eine Kiste; so viele Kisten warten höchstens */
export const CRATE_NEED = 5, CRATE_MAX = 2;
/** Inhalt: Sekunden Erz-Einkommen, Rubbellose; Gems nur in der ersten Kiste des Tages */
export const CRATE_ORE_SECS = 300, CRATE_TICKETS = 2, CRATE_GEMS = 15;
/** Nach dem freien Tausch am Tag kostet jeder weitere Tausch Gems (Gem-Senke, kein Vorteil beim Erz). */
export const SWAP_GEMS = 15;

export function readDaily(d: unknown): DailyState {
  const x = (d && typeof d === 'object' ? d : {}) as Partial<DailyState> & { tasks?: unknown };
  const n = (v: unknown) => Math.max(0, Math.floor(Number(v)) || 0);
  const out: DailyState = { day: typeof x.day === 'string' ? x.day : '', swapped: n(x.swapped), chest: n(x.chest), fullDays: n(x.fullDays), doneTotal: n(x.doneTotal), part: Math.min(CRATE_NEED - 1, n(x.part)), crates: Math.min(CRATE_MAX, n(x.crates)) };
  // alte Stände (vor Runde 47): heute geschaffte Tagesaufgaben liegen schon in der ersten Kiste
  if (Array.isArray(x.tasks) && x.part === undefined && !out.chest) out.part = x.tasks.filter(t => t && Number(t.done) > 0).length % CRATE_NEED;
  return out;
}

/** Tages-Schlüssel in Ortszeit. */
export function dayKey(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Neuer Tag? Freier Tausch und Tages-Gems sind wieder da; der Aufrufer hängt das Brett voll. */
export function refreshDaily(s: GameState, now: Date = new Date()): boolean {
  const day = dayKey(now);
  if (s.daily.day === day) return false;
  s.daily.day = day;
  s.daily.swapped = 0;
  s.daily.chest = 0;
  return true;
}

/** Darf man tauschen (frei oder für Gems)? */
export const canSwap = (s: GameState) => !s.daily.swapped || (s.gems || 0) >= SWAP_GEMS;
/** Bezahlt einen Tausch (der erste am Tag ist frei). */
export function paySwap(s: GameState): boolean {
  if (!canSwap(s)) return false;
  if (s.daily.swapped) s.gems -= SWAP_GEMS;
  s.daily.swapped = 1;
  return true;
}

/** Eine Bitte ist erfüllt: Kiste füllen. 'full' = Kiste wartet, 'over' = zu viele warten, das Dorf öffnet sie selbst. */
export function fillCrate(s: GameState): 'part' | 'full' | 'over' {
  const d = s.daily;
  d.doneTotal++;
  if (++d.part < CRATE_NEED) return 'part';
  d.part = 0;
  if (d.crates >= CRATE_MAX) return 'over';
  d.crates++;
  return 'full';
}

/** Was in der Kiste zur Wahl steht (Packs und Lose erst, wenn freigeschaltet). */
export function crateGifts(s: GameState): CrateGift[] {
  const out: CrateGift[] = ['ore'];
  if (s.unlocked?.packs) out.push('pack');
  if (s.unlocked?.rubbel) out.push('ticket');
  return out;
}

/** Kiste öffnen: Gems (nur die erste am Tag) und neue Titel. Den gewählten Inhalt zahlt der Aufrufer aus. */
export function openCrate(s: GameState, waiting = true): { gems: number; titles: string[] } | null {
  const d = s.daily;
  if (waiting) { if (d.crates <= 0) return null; d.crates--; }
  if (d.chest) return { gems: 0, titles: [] };
  d.chest = 1;
  d.fullDays++;
  const gems = s.unlocked?.erfolge ? CRATE_GEMS : 0;
  if (gems) { s.gems = (s.gems || 0) + gems; s.gemsTotal = (s.gemsTotal || 0) + gems; }
  const titles: string[] = [];
  for (const t of DAILY_TITLES) {
    const key = 'title:' + t.id;
    if (d.fullDays >= t.need && !s.look.owned.includes(key)) { s.look.owned.push(key); titles.push(t.id); }
  }
  return { gems, titles };
}

/** Titel (nicht kaufbar): Tage mit einer Dorfkiste. */
export const DAILY_TITLES: { id: string; need: number; text: string }[] = [
  { id: 'fleissbiene', need: 7, text: 'an 7 Tagen eine Dorfkiste geöffnet (muss keine Serie sein)' },
];
