// "Neu im Laden" beim Level-Up (Runde 6): welche Upgrades und Ausbau-Stufen mit diesem Level dazukommen.
// Eigene Datei, damit data/shop.ts ohne die Upgrade-Liste auskommt (keine Import-Schleife).
import type { GameState } from '../state';
import { newAtLevel, roman } from './shop';
import { isVisible, UPGRADE_BY_ID } from './upgrades';

/** Namen der Upgrades, die mit Level lvl neu im Laden stehen (nur aus schon freigeschalteten Bereichen). */
export function shopNews(s: GameState, lvl: number): string[] {
  const { fresh, tiers } = newAtLevel(lvl);
  const out: string[] = [];
  for (const id of fresh) {
    const u = UPGRADE_BY_ID[id];
    if (u && isVisible(s, u)) out.push(u.name);
  }
  for (const { id, tier } of tiers) {
    const u = UPGRADE_BY_ID[id];
    if (u && isVisible(s, u)) out.push(`${u.name} ${roman(tier)}`);
  }
  return out;
}
