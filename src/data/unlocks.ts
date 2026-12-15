// Freischalten Stück für Stück und "Reset ohne Frust" (Runde 4).
// - Funktionen (Packs, Nagelbrett-Ausbau, Dorf ...) erscheinen nacheinander, nicht alle am Anfang.
//   Einmal freigeschaltet bleibt eine Funktion für immer (auch über Kernbrüche).
// - Nach jedem Kernbruch: eine neue Gratis-Automatik, Erinnerung (Rabatt auf schon einmal gekaufte Stufen)
//   und Rückenwind (am Laufstart stärker, bis zur halben Rekordtiefe).
import type { GameState } from '../state';

// ---------------- Freischaltungen ----------------
export interface UnlockDef {
  id: string;
  name: string;
  /** kurzer Satz für die Meldung "Neu freigeschaltet" */
  text: string;
  when: (s: GameState) => boolean;
}

const has = (r: Record<string, number> | undefined) => !!r && Object.values(r).some(v => v > 0);

export const UNLOCKS: UnlockDef[] = [
  { id: 'dorf', name: 'Dorf', text: 'Baue Häuser: ausgeschlafene Krümel arbeiten länger.',
    when: s => s.totals.ore >= 20 || (s.upgrades.house || 0) > 0 },
  { id: 'brett', name: 'Nagelbrett-Ausbau', text: 'Mach das Nagelbrett länger und die Fächer wertvoller.',
    when: s => s.totals.balls >= 10 },
  { id: 'packs', name: 'Booster-Packs', text: 'Packs bringen Karten: neue Krümel, Nägel und Kräfte. Oben links öffnen!',
    when: s => s.totals.layers >= 1 || s.packsOpened > 0 },
  { id: 'schaetze', name: 'Schätze', text: 'Fundstücke aus den Blöcken landen in deiner Schatzkammer.',
    when: s => s.totals.layers >= 2 || has(s.relics) },
  { id: 'ultra', name: 'Ultra-Punkte', text: 'Seltene Ultra-Punkte kaufen starke dauerhafte Upgrades.',
    when: s => s.ultra > 0 || has(s.ultraUps) },
  { id: 'gamble', name: 'Glücksspiel', text: 'Jackpot-Fach, Glücks-Walzen und Kugel-Fieber.',
    when: s => s.totals.maxDepth >= 20 || s.kern.count > 0 },
  { id: 'offline', name: 'Nachtschicht', text: 'Deine Krümel arbeiten auch, wenn du weg bist. Mach es besser!',
    when: s => s.totals.playSec >= 900 },
  { id: 'expedition', name: 'Expedition', text: 'Schluchten, Seitenstollen hinter Brücken und versteckte Fundstellen mit Zahnrädern.',
    when: s => s.totals.maxDepth >= 30 || s.kern.count > 0 },
];
export const UNLOCK_BY_ID: Record<string, UnlockDef> = Object.fromEntries(UNLOCKS.map(u => [u.id, u]));

/** Welche Upgrade-Gruppe braucht welche Freischaltung. */
export const GROUP_UNLOCK: Record<string, string> = {
  Dorf: 'dorf', Nagelbrett: 'brett', Packs: 'packs', 'Glücksspiel': 'gamble', Offline: 'offline',
  Expedition: 'expedition',
};

export function isUnlocked(s: GameState, id: string): boolean {
  return !!s.unlocked?.[id];
}
export function groupUnlocked(s: GameState, group: string): boolean {
  const id = GROUP_UNLOCK[group];
  return !id || isUnlocked(s, id);
}

/** Prüft alle Freischaltungen und gibt die neu freigeschalteten zurück. */
export function checkUnlocks(s: GameState): UnlockDef[] {
  if (!s.unlocked) s.unlocked = {};
  const out: UnlockDef[] = [];
  for (const u of UNLOCKS) if (!s.unlocked[u.id] && u.when(s)) { s.unlocked[u.id] = 1; out.push(u); }
  return out;
}

// ---------------- Automatik je Lauf ----------------
export interface AutomationDef {
  id: string;
  name: string;
  text: string;
  /** Upgrade-Gruppen, die diese Automatik selbst kauft (leer = Sonderfunktion) */
  groups: string[];
}
/** Nach dem n-ten Kernbruch kommt AUTOMATIONS[n-1] dazu (für immer, abschaltbar). */
export const AUTOMATIONS: AutomationDef[] = [
  { id: 'a_dorf', name: 'Bautrupp', text: 'baut Häuser und Dorf-Gebäude von selbst', groups: ['Dorf'] },
  { id: 'a_kruemel', name: 'Krümel-Werber', text: 'kauft Krümel-Upgrades von selbst', groups: ['Krümel', 'Spezial-Krümel'] },
  { id: 'a_brett', name: 'Brett-Meister', text: 'baut das Nagelbrett von selbst aus', groups: ['Nagelbrett', 'Glücksspiel'] },
  { id: 'a_packs', name: 'Pack-Bote', text: 'öffnet Packs von selbst', groups: [] },
  { id: 'a_feld', name: 'Feld-Planer', text: 'kauft Feld-, Bau-, Klick- und Expeditions-Upgrades von selbst', groups: ['Feld', 'Bauen', 'Klicken', 'Expedition'] },
  { id: 'a_wache', name: 'Monster-Wache', text: 'kauft Monster-, Friedhof- und Powerup-Upgrades von selbst', groups: ['Monster', 'Friedhof', 'Powerups'] },
  { id: 'a_verwalter', name: 'Verwalter', text: 'kauft Pack- und Offline-Upgrades von selbst', groups: ['Packs', 'Offline'] },
  { id: 'a_kern', name: 'Kern-Gärtner', text: 'kauft Kern-Upgrades von selbst', groups: [] },
];
/** Wie oft (Sekunden) jede Automatik etwas kauft. */
export const AUTOMATION_EVERY = 1.5;

/** Freigeschaltete Automatiken (unabhängig davon, ob abgeschaltet). */
export function automationsOwned(s: GameState): AutomationDef[] {
  return AUTOMATIONS.slice(0, Math.min(AUTOMATIONS.length, s.kern.count));
}
export function automationOn(s: GameState, id: string): boolean {
  const i = AUTOMATIONS.findIndex(a => a.id === id);
  return i >= 0 && i < s.kern.count && !s.autoOff?.[id];
}
/** Was der nächste Kernbruch an neuer Automatik bringt (oder null, wenn alle da sind). */
export function nextAutomation(s: GameState): AutomationDef | null {
  return AUTOMATIONS[s.kern.count] ?? null;
}

// ---------------- Erinnerung ----------------
/** Stufen unter dem bisherigen Rekord (aus früheren Läufen) kosten nur so viel. */
export const MEMORY_COST = 0.25;
export function memoryLevel(s: GameState, id: string): number {
  return s.kern?.mem?.[id] || 0;
}
/** Merkt sich vor dem Kernbruch die höchsten Upgrade-Stufen. */
export function rememberRun(s: GameState) {
  if (!s.kern.mem) s.kern.mem = {};
  for (const [id, l] of Object.entries(s.upgrades)) if (l > (s.kern.mem[id] || 0)) s.kern.mem[id] = l;
}

// ---------------- Rückenwind ----------------
export const TAILWIND_MAX = 3;
/** Bis zu welcher Tiefe Rückenwind hilft (halbe Rekordtiefe). */
export function tailwindDepth(s: GameState): number {
  return s.kern.count > 0 ? Math.floor(s.kern.best * 0.5) : 0;
}
/** Schaden- und Erz-Faktor am Laufstart: ×3, sinkt linear bis zur halben Rekordtiefe auf ×1. */
export function tailwind(s: GameState): number {
  const d = tailwindDepth(s);
  if (d <= 0) return 1;
  const left = Math.max(0, 1 - s.run.maxDepth / d);
  return 1 + (TAILWIND_MAX - 1) * left;
}
