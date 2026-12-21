// Runde 43 (Wunsch der Person: „man hat zu schnell zu viel auf automatisch“, Vorschlag C):
// Kauf-Automatiken (Lauf-Automatiken und Vorarbeiter) kaufen nur noch Kleinkram.
// - nur, wenn man mindestens AUTO_NEED × den Preis hat (die großen Käufe bleiben beim Spieler),
// - nie: neue Gebäude bauen, die Schmiede, Meister-Upgrades, „◆ öffnet“ (schaltet Neues frei)
//   und „★ lohnt“ (die zwei besten Käufe laut Berater, wird in der Welt alle paar Sekunden neu bestimmt).
// Rein, ohne Welt; der Bot nutzt dieselben Regeln über game.automate.
import { buyCheapestIn, UPGRADES, type UpgradeDef } from './upgrades';
import { FUNCTION_BUILDINGS } from './places';
import { MEISTER_UPGRADES } from './meister';
import type { GameState } from '../state';

/** So viel Mal den Preis muss man haben, damit eine Automatik kauft. */
export const AUTO_NEED = 3;
/** Ab so vielen Sekunden ohne neue Tiefe (Wand) kaufen Automatiken auch „★ lohnt“. */
export const AUTO_STAR_STALL = 900;
/** Nie automatisch, auch ausgebaut nicht. */
export const AUTO_NEVER = new Set<string>(['smithy', ...MEISTER_UPGRADES.map(u => u.id)]);
/** Upgrades, die andere freischalten (needUp), sind beim ersten Kauf „◆ öffnet“. */
const PARENTS = new Set(UPGRADES.map(u => u.needUp).filter((x): x is string => !!x));

/** Darf eine Automatik dieses Upgrade kaufen? `star` = aktuelle „★ lohnt“-Auswahl. */
export function autoMayBuy(s: GameState, u: UpgradeDef, star?: ReadonlySet<string>): boolean {
  if (AUTO_NEVER.has(u.id) || u.autoOf) return false;
  const lvl = s.upgrades[u.id] || 0;
  if (lvl === 0 && (FUNCTION_BUILDINGS.includes(u.id) || PARENTS.has(u.id))) return false; // bauen / ◆ öffnet
  if (star?.has(u.id)) return false;
  return true;
}

/** Wie buyCheapestIn, aber mit den Automatik-Regeln. */
export function autoBuyIn(s: GameState, groups: readonly string[] | undefined, share: number, star?: ReadonlySet<string>): string | null {
  return buyCheapestIn(s, groups, share, u => autoMayBuy(s, u, star), AUTO_NEED);
}
