// Runde 49: Erfolgs-Geschenke. Erfolge gaben nur Gems, die still mitliefen. Jetzt gibt es für je GESCHENK_JE Erfolge ein
// Geschenk zum Aussuchen: eins von drei Dingen aus dem Gem-Laden, geschenkt. Rein: getestet in tests/erfolgsgeschenk49.test.ts.
import type { GameState } from '../state';
import { CHEST_POOL, LOOK_BY_ID, owns } from './cosmetics';

export const GESCHENK_JE = 20;
/** Trostpreis je fehlender Auswahl, wenn man schon fast alles hat. */
export const GESCHENK_GEMS = 40;
/** Kein Geschenk ist teurer als das (die ganz großen Dinge bleiben Spar-Ziele). */
export const GESCHENK_MAX = 300;

export const geschenkeOffen = (s: GameState) => Math.max(0, Math.floor(Object.keys(s.ach || {}).length / GESCHENK_JE) - (s.look.gifts || 0));
export const bisGeschenk = (s: GameState) => GESCHENK_JE - Object.keys(s.ach || {}).length % GESCHENK_JE;

/** Drei Vorschläge, fest je Geschenk-Nummer (neu laden würfelt nicht neu). Weniger als drei = Rest sind Gems. */
export function geschenkWahl(s: GameState): string[] {
  const nr = s.look.gifts || 0;
  const pool = Object.keys(LOOK_BY_ID).filter(k => !owns(s, k) && ((LOOK_BY_ID[k].cost > 0 && LOOK_BY_ID[k].cost <= GESCHENK_MAX) || CHEST_POOL.includes(k)));
  const wert = (k: string) => { let h = nr * 7919 + 17; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619) >>> 0; return h; };
  pool.sort((a, b) => wert(a) - wert(b));
  // möglichst drei verschiedene Arten
  const out: string[] = [], arten = new Set<string>();
  for (const k of pool) { const a = k.split(':')[0]; if (out.length < 3 && !arten.has(a)) { out.push(k); arten.add(a); } }
  for (const k of pool) if (out.length < 3 && !out.includes(k)) out.push(k);
  return out;
}

/** Geschenk nehmen: key aus der Auswahl oder 'gems' (nur wenn weniger als drei Dinge übrig sind). */
export function nimmGeschenk(s: GameState, key: string): boolean {
  if (geschenkeOffen(s) <= 0) return false;
  const wahl = geschenkWahl(s);
  if (key === 'gems') { if (wahl.length >= 3) return false; s.gems += GESCHENK_GEMS; s.gemsTotal = (s.gemsTotal || 0) + GESCHENK_GEMS; }
  else if (wahl.includes(key)) s.look.owned.push(key);
  else return false;
  s.look.gifts = (s.look.gifts || 0) + 1;
  return true;
}
