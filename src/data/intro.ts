// Runde 20: Intro beim ersten Start (Anzeige ui/intro.ts, Bühne world/intro.ts). Rein, damit testbar.
import type { GameState } from '../state';
import { UPGRADE_BY_ID, upgradeCost } from './upgrades';

/** Den ersten Krümel geben (kostet das Start-Erz wie ein Kauf) und den ersten Tutorial-Schritt abhaken. */
export function grantFirstKrumel(s: GameState) {
  s.tips = s.tips || {};
  s.tips.intro = 1;
  if (!(s.upgrades.more > 0)) {
    const def = UPGRADE_BY_ID.more;
    s.ore = Math.max(0, s.ore - upgradeCost(def, 0));
    s.upgrades.more = 1;
  }
  s.tips.start_kruemel = 1;
}
