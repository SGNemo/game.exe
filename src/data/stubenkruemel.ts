// Runde 26 (Wunsch der Person: findbare Krümel unten, die unten verbessern): Stuben-Krümel.
// Ab der Rubbellos-Freischaltung taucht beim Graben in bestimmten Tiefen je ein verirrter Krümel auf, zieht in die
// Spielstube und hilft dort ein kleines bisschen beim Glücksspiel. Fest nach Tiefe (kein Zufall), einmal gefunden
// bleibt er für immer (auch über den Kernbruch). Rein und getestet (tests/stubenkruemel.test.ts).
// Welt/Optik: src/world/spielstube.ts. Wirkung: computePlinkoStats (Münzen, Fieber, Automat), world/luck.ts (Lose,
// Gold-Lose), world/game.ts pegLevelHit (Nagel-Level).
import type { GameState } from '../state';

export type StubeBonus = 'los' | 'muenze' | 'fieber' | 'nagel' | 'kasse' | 'gold';

export interface StubenKruemel {
  id: string;
  name: string;
  /** Sprite-Sheet der Krümel-Art (Aussehen) */
  sheet: string;
  /** ab dieser Rekordtiefe (dieses Laufs) taucht er beim Graben auf */
  depth: number;
  bonus: StubeBonus;
  /** Wirkung: Faktor (bzw. bei `gold` zusätzliche Chance) */
  value: number;
  /** kurzer Satz für Meldung und Info */
  text: string;
}

export const STUBEN_KRUEMEL: StubenKruemel[] = [
  { id: 'losfee', name: 'Losfee', sheet: 'krumel_stern', depth: 40, bonus: 'los', value: 1.25, text: 'das Los-Fach gibt öfter Lose' },
  { id: 'muenzmaus', name: 'Münzmaus', sheet: 'krumel_schatz', depth: 55, bonus: 'muenze', value: 1.2, text: 'mehr Automaten-Münzen' },
  { id: 'gloeckner', name: 'Glöckner', sheet: 'krumel_wirbel', depth: 75, bonus: 'fieber', value: 1.15, text: 'Kugel-Fieber dauert länger' },
  { id: 'nagelputzer', name: 'Nagelputzer', sheet: 'krumel_hammer', depth: 100, bonus: 'nagel', value: 1.2, text: 'Nägel steigen schneller auf' },
  { id: 'kassenwart', name: 'Kassenwart', sheet: 'krumel_sammler', depth: 130, bonus: 'kasse', value: 1.08, text: 'der Glücksautomat zahlt mehr' },
  { id: 'kartengeber', name: 'Kartengeber', sheet: 'krumel_spiegel', depth: 170, bonus: 'gold', value: 0.05, text: 'mehr Gold-Lose' },
];

export const STUBE_BY_ID: Record<string, StubenKruemel> = Object.fromEntries(STUBEN_KRUEMEL.map(k => [k.id, k]));

/** Gefundene Stuben-Krümel (Liste der Ids). */
export function stubeFound(s: GameState): string[] {
  return s.stubeKr ?? [];
}

/** Wer beim Graben in dieser Tiefe als Nächstes auftaucht (oder null). Nur einer je Block, der flachste zuerst. */
export function stubeDue(found: string[], unlocked: boolean, depth: number): StubenKruemel | null {
  if (!unlocked) return null;
  for (const k of STUBEN_KRUEMEL) if (!found.includes(k.id) && depth >= k.depth) return k;
  return null;
}

/** Wirkung einer Bonus-Art (1 bzw. 0 bei `gold`, wenn der Krümel noch fehlt). */
export function stubeBonus(found: string[], b: StubeBonus): number {
  const k = STUBEN_KRUEMEL.find(x => x.bonus === b);
  const has = !!k && found.includes(k.id);
  if (b === 'gold') return has ? k!.value : 0;
  return has ? k!.value : 1;
}
