// Runde 38 (Roadmap-Idee der Person): benannte Helden-Krümel.
// Wenige Einzelstücke mit eigenem Namen, kleiner Geschichte und einer Fähigkeit, die keine andere Art hat.
// Sie kommen nicht aus Packs: jeder wartet in einer bestimmten Tiefe (manche erst nach Kernbrüchen) und schließt sich
// beim ersten Graben dorthin an – mit großem Fund-Moment. Fest nach Tiefe (kein Zufall), einmal gefunden bleiben sie
// für immer (auch über den Kernbruch), immer genau einer je Held. Rein und getestet (tests/helden.test.ts).
// Welt: world/game.ts (Arten `oma`/`bruno`/`pip`/`mo`, Fähigkeiten `kennerblick`/`grosserRums`/`kettenschlag`/`tiefenruf`,
// Namensschild `renderHeroes`), Fund-Fenster ui/helden.ts, Sprites tools/sprites_helden.py.
import type { GameState } from '../state';
import { SLIM, ZURUECK } from './schlank';

export type HeldId = 'oma' | 'bruno' | 'pip' | 'mo';

export interface Held {
  id: HeldId;
  /** eigener Name (statt Zufallsname) */
  name: string;
  /** Beiname */
  title: string;
  /** Sprite-Sheet */
  sheet: string;
  /** Farbe für Schrift, Schild und Licht */
  color: string;
  /** ab dieser Rekordtiefe im Lauf wartet er */
  depth: number;
  /** so viele Kernbrüche braucht es vorher */
  kern: number;
  /** kleine Geschichte (2–3 kurze Sätze) */
  story: string;
  /** Name und Satz der Fähigkeit */
  skill: string;
  skillText: string;
  /** Sätze, die er beim Graben ab und zu sagt (nur Optik) */
  says: string[];
  /** Fähigkeit alle so viele Sekunden (beim Graben) */
  every: number;
  /** Stärke des Helden selbst (wie KIND_MULT) */
  mult: number;
}

export const HELDEN: Held[] = [
  {
    id: 'oma', name: 'Oma Krume', title: 'die Grubenälteste', sheet: 'krumel_held_oma', color: '#e8c8f0', depth: 65, kern: 0,
    story: 'Sie hat schon gegraben, als das Dorf noch ein Zelt war. Seitdem kennt sie jeden Stein beim Vornamen. Jetzt will sie nur noch eins: dem Schwarm zeigen, wo das gute Zeug liegt.',
    skill: 'Kennerblick', skillText: 'klopft den wertvollsten Erz-Block in der Nähe auf, sehr kräftig',
    says: ['Da, Kindchen!', 'Früher war mehr Erz.', 'Schön gründlich!', 'Ich riech Silber.'],
    every: 12, mult: 4,
  },
  {
    id: 'bruno', name: 'Bruno Bumms', title: 'Sprengmeister außer Dienst', sheet: 'krumel_held_bruno', color: '#ff9a5a', depth: 115, kern: 0,
    story: 'Eigentlich ist er in Rente. Aber wer einmal einen ganzen Stollen mit einem Knall geöffnet hat, hört das Kribbeln nie ganz auf. Er sagt, er zündet nur noch kleine Sachen.',
    skill: 'Großer Rums', skillText: 'legt eine Ladung, die alle Blöcke im großen Kreis trifft',
    says: ['Deckung!', 'Nur ein kleiner!', 'Ohren zu!', 'Hach, wie früher.'],
    every: 16, mult: 4,
  },
  {
    id: 'pip', name: 'Pip Sternschnuppe', title: 'die Kartenleserin', sheet: 'krumel_held_pip', color: '#8ad8ff', depth: 90, kern: 1,
    story: 'Pip fiel als Kind in einen Schacht und kam erst drei Tage später wieder heraus, mit einer Karte, die niemand lesen kann. Seitdem folgt sie den Linien im Stein.',
    skill: 'Kettenschlag', skillText: 'schlägt eine Kette durch bis zu acht verbundene Blöcke',
    says: ['Hier lang!', 'Die Linie geht weiter!', 'Steht auf der Karte.', 'Huii!'],
    every: 14, mult: 5,
  },
  {
    id: 'mo', name: 'Mo Moosbart', title: 'Hüter des Kerns', sheet: 'krumel_held_mo', color: '#9ae07a', depth: 160, kern: 3,
    story: 'Niemand weiß, wie alt Mo ist. Er saß schon unten, als der erste Kern brach, und hat gewartet, bis jemand tief genug kommt. Er spricht wenig, aber der Stein hört ihm zu.',
    skill: 'Tiefenruf', skillText: 'ruft in den Stein: eine ganze Säule Blöcke unter ihm bricht auf',
    says: ['Hmm.', 'Tiefer.', 'Der Stein schläft nicht.', 'Gut so.'],
    every: 20, mult: 6,
  },
];

// im Hauptspiel liegt der Kern flacher, und alle Helden kommen erst nach dem 1. Kernbruch
if (SLIM) for (const h of HELDEN) { h.kern = ZURUECK[h.id].kern; h.depth = ZURUECK[h.id].tief; }

export const HELD_BY_ID: Record<string, Held> = Object.fromEntries(HELDEN.map(h => [h.id, h]));
export const HELD_IDS = HELDEN.map(h => h.id);

/** Gefundene Helden (Liste der Ids). */
export function heldenFound(s: GameState): string[] {
  return s.helden ?? [];
}

/** Wer in dieser Lauf-Tiefe als Nächstes wartet (oder null). Höchstens einer je neuer Tiefe, der flachste zuerst. */
export function heldDue(found: string[], depth: number, kerns: number): Held | null {
  let best: Held | null = null;
  for (const h of HELDEN) {
    if (found.includes(h.id) || depth < h.depth || kerns < h.kern) continue;
    if (!best || h.depth < best.depth) best = h;
  }
  return best;
}

/** Der nächste noch fehlende Held (für eine kleine Vorschau). */
export function nextHeld(found: string[], kerns: number): Held | null {
  const open = HELDEN.filter(h => !found.includes(h.id));
  open.sort((a, b) => (a.kern - b.kern) || (a.depth - b.depth));
  return open.find(h => h.kern <= kerns) ?? open[0] ?? null;
}

/** Pip: Kette verbundener Blöcke ab `start` (Breitensuche über Nachbarn, `ok` prüft Zelle). Rein, getestet. */
export function chainCells(start: number, max: number, neigh: (i: number) => readonly number[], ok: (i: number) => boolean): number[] {
  const out = [start], seen = new Set([start]);
  for (let q = 0; q < out.length && out.length < max; q++) {
    for (const j of neigh(out[q])) {
      if (seen.has(j)) continue;
      seen.add(j);
      if (!ok(j)) continue;
      out.push(j);
      if (out.length >= max) break;
    }
  }
  return out;
}
