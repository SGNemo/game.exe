// „Warum geht's nicht weiter?“: erkennt Stillstand und schlägt in einfachen Worten vor, was hilft.
// Reine Logik (testbar, auch vom Balancing-Bot genutzt). Anzeige: src/ui/hint.ts.
import { oreTxt } from '../coins';
import type { GameState } from '../state';
import type { Stats } from '../stats';
import { fmt } from '../format';
import { bestUpgrade, rankUpgrades, dmgScore, reachScore, totalScore } from './advisor';
import { canKernbruch, kernGain } from './progress';

/** Was das Spiel gerade über den Stillstand weiß (kommt aus der Game-Laufzeit). */
export interface StallInfo {
  /** Sekunden ohne neuen Tiefenrekord in diesem Lauf */
  stallSec: number;
  /** Sekunden seit dem letzten abgebauten Block */
  sinceBreak: number;
  /** Anteil der freiliegenden Blöcke, die für einen normalen Krümel zu hart sind (0..1) */
  hardShare: number;
  /** gesammelte Kugeln im Speicher und Speichergröße */
  store: number;
  storeCap: number;
}

export type HintKind = 'packs' | 'kern' | 'hard' | 'store' | 'slow';
export interface Hint { kind: HintKind; text: string; upgrade?: string }

/** Ab so vielen Sekunden ohne Fortschritt zeigt das Spiel einen Tipp. */
export const HINT_AFTER_SEC = 150;

/** Liefert einen Tipp, wenn es gerade nicht weitergeht (sonst null). */
export function stuckHint(s: GameState, st: Stats, info: StallInfo, force = false): Hint | null {
  if (!force && info.stallSec < HINT_AFTER_SEC && info.sinceBreak < HINT_AFTER_SEC / 2) return null;
  if (canKernbruch(s) && kernGain(s) > 0 && info.stallSec > HINT_AFTER_SEC * 2) {
    return { kind: 'kern', text: `Du bist am Kern! Ein Kernbruch fängt den Lauf neu an, gibt dir aber ${oreTxt(kernGain(s), 'Kernsplitter')} für dauerhafte Upgrades. Danach geht alles viel schneller.` };
  }
  if (st.krumel <= 0) { // Runde 5: Start ohne Krümel
    return { kind: 'slow', upgrade: 'more', text: 'Du hast noch keinen Krümel. Kauf „Mehr Krümel“ im Krümel-Reiter, dann wird gegraben.' };
  }
  if (s.packs > 0) {
    return { kind: 'packs', text: `Du hast ${s.packs} ${s.packs === 1 ? 'Pack' : 'Packs'}, die noch zu ${s.packs === 1 ? 'ist' : 'sind'}. Neue Karten machen deine Krümel stärker: öffne sie!` };
  }
  const hard = info.hardShare >= 0.5 || info.sinceBreak > 60;
  const metric = hard ? (x: Stats) => dmgScore(x) * reachScore(x) : totalScore;
  const now = bestUpgrade(s, metric, true);
  // zum Sparen: das billigste Upgrade, das spürbar hilft (nicht das teuerste mit dem besten Verhältnis)
  const later = now ?? rankUpgrades(s, metric).filter(a => a.gain >= 0.02).sort((a, b) => a.cost - b.cost)[0] ?? bestUpgrade(s, metric, false);
  const why = hard ? 'Die Blöcke hier sind zu hart für deine Krümel.' : 'Es geht gerade nur langsam voran.';
  if (now) return { kind: hard ? 'hard' : 'slow', upgrade: now.u.id, text: `${why} Kauf „${now.u.name}“, das hilft jetzt am meisten.` };
  if (info.store >= info.storeCap && st.plinko.autoDrop <= 0) {
    return { kind: 'store', text: 'Dein Kugel-Speicher ist voll. Drück „Kugeln einwerfen“. Später gibt es den Kugel-Trichter, dann geht das von selbst.' };
  }
  if (later && info.store > 0 && st.plinko.autoDrop <= 0) {
    return { kind: 'store', upgrade: later.u.id, text: `Wirf deine ${fmt(info.store)} gesammelten Kugeln ein („Kugeln einwerfen“): das Erz brauchst du für „${later.u.name}“.` };
  }
  if (later) {
    return { kind: hard ? 'hard' : 'slow', upgrade: later.u.id,
      text: `${why} Spar auf „${later.u.name}“ (noch ${oreTxt(Math.max(0, later.cost - s.ore))}). Die Kugel-Quelle wirft dir dabei Gratis-Kugeln ins Brett.` };
  }
  return { kind: hard ? 'hard' : 'slow', text: `${why} Lass die Krümel einfach weiterarbeiten: Gratis-Kugeln aus der Kugel-Quelle bringen Erz, und Packs aus Level-Ups bringen neue Karten.` };
}
