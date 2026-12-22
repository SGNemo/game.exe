// Spielfortschritt in Prozent („100 %“): woran man misst, wie weit man im Spiel ist.
// Genutzt von der Fortschritts-Anzeige und vom Balancing-Bot (Spielzeit bis 25/50/75/100 %).
// Neue Spielbereiche (Tiergarten, Expedition, Achievements ...) hängen hier einfach einen Teil an.
import { MAX_RANK, RANKS, rankOf } from './expquest';
import type { GameState } from '../state';
import { CORE_CARDS } from './cards';
import { levelFor } from './levels';
import { KERN_UPS } from './progress';
import { RELICS } from './treasure';
import { BASE_ANIMALS, friendLevel, friendPoints } from './zoo';
import { ACHIEVEMENTS } from './achievements';
import { GOALS } from './expedition';
import { SEALS } from './endgame';

export interface CompletionPart {
  id: string;
  name: string;
  /** Gewicht im Gesamtwert */
  weight: number;
  /** Fortschritt 0..1 */
  prog: (s: GameState) => number;
  /** kurze Beschreibung des Ziels für die Anzeige */
  goal: string;
}

/** Ziele für 100 % (Balancing: so gewählt, dass der Bot ca. 20 bis 30 Stunden braucht). */
export const COMPLETE = {
  depth: 600,       // Rekordtiefe in Metern
  kern: 12,         // Kernbrüche
  cardLevel: 8,     // jede Karte auf Level 8 (100 Kopien)
  relicLevel: 6,    // jedes Fundstück auf Level 6
  playerLevel: 60,  // Spieler-Level
  animalLevel: 3,   // jedes Tier im Tiergarten auf Freundschaft 3 (6 befreit)
  achShare: 0.8,    // 80 % aller Erfolge
  goals: 3,         // jedes Expeditions-Ziel 3-mal entdeckt
};

const clamp01 = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/** Kern-Upgrades mit Höchststufe (die offenen zählen nicht, sonst gäbe es nie 100 %). */
const CAPPED_KERN = KERN_UPS.filter(k => k.max !== undefined);

export const COMPLETION_PARTS: CompletionPart[] = [
  { id: 'depth', name: 'Tiefe', weight: 1, goal: `${COMPLETE.depth} m tief graben`, prog: s => clamp01(Math.max(s.totals.maxDepth, s.kern.best) / COMPLETE.depth) },
  { id: 'kern', name: 'Kernbrüche', weight: 1, goal: `${COMPLETE.kern} Kernbrüche`, prog: s => clamp01(s.kern.count / COMPLETE.kern) },
  { id: 'kerntree', name: 'Kern-Baum', weight: 1, goal: 'alle begrenzten Kern-Upgrades voll',
    prog: s => clamp01(CAPPED_KERN.reduce((a, k) => a + Math.min(k.max!, s.kern.ups[k.id] || 0), 0) / CAPPED_KERN.reduce((a, k) => a + k.max!, 0)) },
  { id: 'cards', name: 'Karten', weight: 1, goal: `alle ${CORE_CARDS.length} Karten auf Level ${COMPLETE.cardLevel}`,
    prog: s => avg(CORE_CARDS.map(c => clamp01(levelFor(s.cardCopies[c.id] || 0) / COMPLETE.cardLevel))) },
  { id: 'relics', name: 'Fundstücke', weight: 1, goal: `alle ${RELICS.length} Fundstücke auf Level ${COMPLETE.relicLevel}`,
    prog: s => avg(RELICS.map(r => clamp01(levelFor(s.relics[r.id] || 0) / COMPLETE.relicLevel))) },
  { id: 'zoo', name: 'Tiergarten', weight: 1, goal: `alle ${BASE_ANIMALS.length} Tiere auf Freundschaft ${COMPLETE.animalLevel}`,
    prog: s => avg(BASE_ANIMALS.map(a => clamp01(friendLevel(friendPoints(s.zoo, a.id)) / COMPLETE.animalLevel))) },
  { id: 'ach', name: 'Erfolge', weight: 1, goal: `${Math.round(COMPLETE.achShare * 100)} % der Erfolge`,
    prog: s => clamp01(Object.keys(s.ach || {}).length / (ACHIEVEMENTS.length * COMPLETE.achShare)) },
  { id: 'expedition', name: 'Expedition', weight: 0.75, goal: `alle ${GOALS.length} Expeditions-Ziele je ${COMPLETE.goals}-mal entdeckt und Forscher-Rang „${RANKS[MAX_RANK].name}“`,
    prog: s => 0.6 * avg(GOALS.map(g => clamp01((s.expLog?.[g.id] || 0) / COMPLETE.goals))) + 0.4 * clamp01(rankOf(s.expRank?.ruf || 0) / MAX_RANK) },
  { id: 'meister', name: 'Meister-Siegel', weight: 1, goal: `alle ${SEALS.length} Meister-Siegel`,
    prog: s => clamp01(Object.keys(s.meister?.seals || {}).length / SEALS.length) },
  { id: 'level', name: 'Spieler-Level', weight: 1, goal: `Level ${COMPLETE.playerLevel}`, prog: s => clamp01((s.xp?.lvl ?? 1) / COMPLETE.playerLevel) },
];

/** Gesamt-Fortschritt 0..1 */
export function completion(s: GameState): number {
  let w = 0, v = 0;
  for (const p of COMPLETION_PARTS) { w += p.weight; v += p.weight * p.prog(s); }
  return w ? v / w : 0;
}
/** Einzelteile für Anzeige und Bot */
export function completionParts(s: GameState): { id: string; name: string; goal: string; prog: number }[] {
  return COMPLETION_PARTS.map(p => ({ id: p.id, name: p.name, goal: p.goal, prog: p.prog(s) }));
}
