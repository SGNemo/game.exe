// „Warum geht's nicht weiter?“: erkennt Stillstand und schlägt in einfachen Worten vor, was hilft.
// Reine Logik (testbar, auch vom Balancing-Bot genutzt). Anzeige: src/ui/hint.ts.
import { oreTxt } from '../coins';
import type { GameState } from '../state';
import type { Stats } from '../stats';
import { fmt } from '../format';
import { bestUpgrade, rankUpgrades, dmgScore, reachScore, totalScore } from './advisor';
import { canKernbruch, kernGain } from './progress';
import { canSpend } from './upgrades';
import { bankOf, traeumt, deckenDurch, pauseZaehlt, rissSatz, SLIM } from './schlank';
import { breakerLine, kernPayoff, kernPayoffText, type BreakerState } from './wall';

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
  /** Wand-Brecher (Runde 43, It's-Fine-Wände): lädt er, wirkt er? */
  breaker?: BreakerState | null;
}

export type HintKind = 'packs' | 'kern' | 'hard' | 'store' | 'slow' | 'spare';
export interface Hint { kind: HintKind; text: string; upgrade?: string; /** zweite Zeile: Wand-Brecher */ sub?: string }

/** Ab so vielen Sekunden ohne Fortschritt zeigt das Spiel einen Tipp. */
export const HINT_AFTER_SEC = 150;

/** Liefert einen Tipp, wenn es gerade nicht weitergeht (sonst null). */
export function stuckHint(s: GameState, st: Stats, info: StallInfo, force = false): Hint | null {
  if (!force && info.stallSec < HINT_AFTER_SEC && info.sinceBreak < HINT_AFTER_SEC / 2) return null;
  const h = baseHint(s, st, info);
  if (h && SLIM && h.kind !== 'kern') h.sub = rissSatz(bankOf(s), deckenDurch(s.run.maxDepth)) + (traeumt(s.run.bank, 'winter') ? '' : ' Ein Klick auf einen goldenen Riss im Gestein spart Zeit.') + (pauseZaehlt(s) ? ' Auch eine Pause hilft: Ist das Spiel zu, bröckelt es weiter.' : '');
  if (h && info.breaker) h.sub = (h.kind === 'kern' ? 'Oder warten: ' : '') + breakerLine(info.breaker);
  return h;
}

function baseHint(s: GameState, st: Stats, info: StallInfo): Hint | null {
  if (canKernbruch(s) && kernGain(s) > 0 && info.stallSec > HINT_AFTER_SEC * 2) {
    const p = kernPayoff(s);
    const shards = oreTxt(kernGain(s), 'Kernsplitter');
    return { kind: 'kern', text: p ? kernPayoffText(p, shards) : `Am Kern! Kernbruch = Neustart mit ${shards} für dauerhafte Upgrades.` };
  }
  if (st.krumel <= 0) { // Runde 5: Start ohne Krümel
    return { kind: 'slow', upgrade: 'more', text: 'Noch kein Krümel: kauf „Mehr Krümel“.' };
  }
  if (s.packs > 0) {
    return { kind: 'packs', text: `${s.packs} ${s.packs === 1 ? 'Pack' : 'Packs'} zu. Öffnen macht die Krümel stärker!` };
  }
  const hard = info.hardShare >= 0.5 || info.sinceBreak > 60;
  const metric = hard ? (x: Stats) => dmgScore(x) * reachScore(x) : totalScore;
  const now = bestUpgrade(s, metric, true);
  // zum Sparen: das billigste Upgrade, das spürbar hilft (nicht das teuerste mit dem besten Verhältnis)
  const later = now ?? rankUpgrades(s, metric).filter(a => a.gain >= 0.02).sort((a, b) => a.cost - b.cost)[0] ?? bestUpgrade(s, metric, false);
  const why = hard ? 'Die Blöcke hier sind zu hart für deine Krümel.' : 'Es geht gerade nur langsam voran.';
  if (now) return { kind: hard ? 'hard' : 'slow', upgrade: now.u.id, text: `${why} Kauf „${now.u.name}“, das hilft jetzt am meisten.` };
  if (info.store >= info.storeCap && st.plinko.autoDrop <= 0) {
    return { kind: 'store', text: 'Kugel-Speicher voll: „Kugeln einwerfen“ drücken.' };
  }
  if (later && info.store > 0 && st.plinko.autoDrop <= 0) {
    return { kind: 'store', upgrade: later.u.id, text: `Wirf deine ${fmt(info.store)} Kugeln ein: das Erz reicht für „${later.u.name}“.` };
  }
  if (later) {
    return { kind: hard ? 'hard' : 'slow', upgrade: later.u.id,
      text: `${why} Spar auf „${later.u.name}“ (noch ${oreTxt(Math.max(0, later.cost - s.ore))}).` };
  }
  return { kind: hard ? 'hard' : 'slow', text: `${why} Einfach weiterlaufen lassen: Gratis-Kugeln und Level-Packs helfen.` };
}

/**
 * Runde 55 (erste zwei Stunden): Neulinge kaufen oft lange nichts, obwohl das Erz reicht, oder lassen Packs liegen.
 * Dann geht es zwar weiter (kein Stillstand), aber viel langsamer als nötig. Nach so vielen Sekunden ohne Kauf
 * bzw. mit ungeöffneten Packs zeigt der Tipp-Kasten, was jetzt hilft.
 */
export const SPARE_AFTER_SEC = 90;
export const PACKS_AFTER_SEC = 120;
/** Erst ab so viel Spielzeit (das Start-Tutorial führt vorher selbst). */
export const SPARE_FROM_SEC = 180;

export function spareHint(s: GameState, sinceBuy: number, packsWait: number): Hint | null {
  if ((s.totals?.playSec || 0) < SPARE_FROM_SEC) return null;
  if (s.packs > 0 && packsWait >= PACKS_AFTER_SEC) {
    return { kind: 'packs', text: `${s.packs} ${s.packs === 1 ? 'Pack wartet' : 'Packs warten'} auf dich: öffnen macht die Krümel stärker!` };
  }
  if (sinceBuy < SPARE_AFTER_SEC) return null;
  const now = bestUpgrade(s, totalScore, true);
  if (!now || !canSpend(s, now.cost, now.u.id)) return null;
  return { kind: 'spare', upgrade: now.u.id, text: `Dein Erz reicht für „${now.u.name}“. Das hilft jetzt am meisten.` };
}

/** Überschrift des Tipp-Kastens je Art. */
export function hintTitle(h: Hint): string {
  if (h.kind === 'spare') return 'Tipp: Erz übrig';
  if (h.kind === 'packs') return 'Tipp: Packs warten';
  return 'Tipp: Warum geht\'s nicht weiter?';
}
