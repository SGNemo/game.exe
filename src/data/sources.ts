// Runde 33 (Wunsch der Person: „mehr Infos, woher was kommt“): je Rohstoff ein kurzer Satz, woher er kommt
// und wofür man ihn braucht. Gezeigt beim Drüberfahren im HUD (ui/hudtip.ts) und im Nachschlagen (Knopf „?“).
// Rein (ohne DOM), damit es testbar ist. Texte kurz halten (Test: höchstens 70 Zeichen je Satz).
import type { GameState } from '../state';
import { isUnlocked } from './unlocks';

export interface ResourceSource {
  id: string;
  name: string;
  /** Woher kommt es? */
  from: string;
  /** Wofür braucht man es? */
  use: string;
  /** Schon bekannt? Sonst steht es nicht im Nachschlagen. */
  known: (s: GameState) => boolean;
}

const mat = (s: GameState, k: keyof GameState['mats']) => (s.mats?.[k] || 0) > 0;

export const RESOURCE_SOURCES: ResourceSource[] = [
  { id: 'erz', name: 'Erz', from: 'Kugeln fallen durchs Nagelbrett und werden zu Erz.',
    use: 'Damit kaufst du Krümel und Upgrades.', known: () => true },
  { id: 'kugel', name: 'Kugeln', from: 'Jeder abgebaute Block wird zu einer Kugel.',
    use: 'Wirf sie ins Nagelbrett: je tiefer das Fach, desto mehr Erz.', known: () => true },
  { id: 'xp', name: 'Erfahrung', from: 'Fällt beim Abbauen als kleine Kugeln.',
    use: 'Jedes Spieler-Level gibt ein Pack und Neues im Laden.', known: () => true },
  { id: 'splitter', name: 'Pack-Splitter', from: 'Splitter-Blöcke, Randfächer am Brett, Glücksrad, Truhen.',
    use: 'Ist der Balken voll, bekommst du ein Pack.', known: s => isUnlocked(s, 'packs') },
  { id: 'stein', name: 'Stein', from: 'Beim Abbau, ab 60 m auch aus dem Steinbruch im Dorf.',
    use: 'Zum Bauen von Gebäuden und dem Basislager.', known: s => mat(s, 'stein') || isUnlocked(s, 'dorf') },
  { id: 'holz', name: 'Holz', from: 'Bäume im Feld, ab 75 m auch aus dem Sägewerk im Dorf.',
    use: 'Für Brücken, Leitern und Gebäude.', known: s => mat(s, 'holz') || isUnlocked(s, 'bauen') },
  { id: 'glibber', name: 'Glibber', from: 'Besiegte Monster lassen ihn fallen.',
    use: 'Für Gebäude und das Basislager.', known: s => mat(s, 'glibber') || isUnlocked(s, 'monster') },
  { id: 'zahnrad', name: 'Zahnräder', from: 'Schatz-Kisten in den Seitenstollen.',
    use: 'Für Gebäude und das Basislager.', known: s => mat(s, 'zahnrad') || isUnlocked(s, 'expedition') },
  { id: 'kristall', name: 'Leuchtkristalle', from: 'Tiefe Kisten ab 60 m und Kristallhöhlen.',
    use: 'Selten: für große Ausbauten.', known: s => mat(s, 'kristall') },
  { id: 'gems', name: 'Gems', from: 'Erfolge, Tagesaufgaben und Herzen der Bewohner.',
    use: 'Im Gem-Laden: Skins, Farben, Titel.', known: s => (s.gems || 0) > 0 || isUnlocked(s, 'erfolge') },
  { id: 'ultra', name: 'Ultra-Punkte', from: 'Seltene Ultra-Blöcke tief im Feld.',
    use: 'Starke Upgrades, die für immer bleiben.', known: s => (s.ultra || 0) > 0 || isUnlocked(s, 'ultra') },
  { id: 'kernsplitter', name: 'Kernsplitter', from: 'Gibt es beim Kernbruch, mehr bei größerer Tiefe.',
    use: 'Für den Kern-Baum: macht jeden neuen Lauf stärker.', known: s => (s.kern?.count || 0) > 0 },
];
export const SOURCE_BY_ID: Record<string, ResourceSource> = Object.fromEntries(RESOURCE_SOURCES.map(r => [r.id, r]));

/** Text fürs HUD-Schild: zwei Zeilen „Woher …“ / „Wofür …“. */
export function sourceLines(id: string): [string, string[]] | null {
  const r = SOURCE_BY_ID[id];
  return r ? [r.name, [r.from, r.use]] : null;
}
