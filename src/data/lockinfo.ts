// Warum ist etwas noch gesperrt? (Wunsch der Person: das Spiel sagt immer, was noch fehlt.)
// Rein: liest nur den Spielstand. Wird von der Ziel-Leiste benutzt (Ziele kommen erst, wenn sie machbar sind).
import type { GameState } from '../state';
import { UPGRADE_BY_ID, isVisible, type UpgradeDef } from './upgrades';
import { GROUP_UNLOCK, UNLOCKS, isUnlocked } from './unlocks';
import { chalLocksGroup } from './challenges';
import { UNLOCK_NEED } from './preview';
import { BUILD_REQ } from './village';
import { playerLevel, shopLevel } from './shop';
import { fmt } from '../format';

/**
 * Kurzer Satz, warum das Upgrade noch nicht im Laden steht, z. B. „Dorf kommt mit Level 5 und 8 Krümel (hast 6)“.
 * null = es steht schon im Laden (oder wurde schon gekauft).
 */
export function upgradeLockReason(s: GameState, u: UpgradeDef): string | null {
  if (isVisible(s, u) || (s.upgrades[u.id] || 0) > 0) return null;
  const gid = GROUP_UNLOCK[u.group];
  if (s.chal && chalLocksGroup(s, u.group)) return `${u.name} ist in dieser Lauf-Herausforderung gesperrt`;
  if (gid && !isUnlocked(s, gid)) {
    const def = UNLOCKS.find(x => x.id === gid);
    const need = UNLOCK_NEED[gid]?.(s).text;
    return `${def?.name ?? u.group} kommt ${need ?? 'bald'}`;
  }
  const miss: string[] = [];
  if (playerLevel(s) < shopLevel(u.id)) miss.push(`ab Level ${shopLevel(u.id)}`);
  const req = BUILD_REQ[u.id];
  if (req && !req.ok(s)) miss.push(`braucht ${req.text}`);
  if (u.needDepth && (s.run?.maxDepth || 0) < u.needDepth) miss.push(`ab ${u.needDepth} m Tiefe`);
  if (s.totals.ore < u.unlockOre) miss.push(`wenn du insgesamt ${fmt(u.unlockOre)} Erz gesammelt hast`);
  if (u.needCard && !(s.cards[u.needCard] || 0)) miss.push('braucht erst die passende Karte');
  return `${u.name}: ${miss.length ? miss.join(', ') : 'noch nicht verfügbar'}`;
}

/** Wie upgradeLockReason, aber über die Upgrade-Id. */
export function upgradeLockReasonId(s: GameState, id: string): string | null {
  const u = UPGRADE_BY_ID[id];
  return u ? upgradeLockReason(s, u) : null;
}
