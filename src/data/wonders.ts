// Wunder im Hintergrund der Höhlen (Liste und reine Regeln). Welt-Teil: world/wonders.ts, Galerie: ui/wonders.ts.
// Ein Wunder liegt fest an einer Tiefe (gleich in jedem Lauf). Jeder Platz zahlt nur einmal für immer (s.wonders),
// darum bleibt die Wirkung auf die Wirtschaft klein. Selten ist ein Platz golden: mehr Belohnung, glitzert.
import type { GameState } from '../state';

export interface WonderDef {
  id: string; name: string; sub: string;
  /** Tiefenbereich (m), in dem es vorkommen kann */
  from: number; to?: number;
  /** leuchtende Stellen (Pixel im 160×96-Bild): x, y, Farbe, Radius */
  lights: [number, number, string, number][];
  /** Farbe in Meldung und Galerie */
  color: string;
}

export const WONDERS: WonderDef[] = [
  { id: 'skelett', name: 'Riesen-Skelett', sub: 'Ein uraltes Wesen, größer als das ganze Dorf', from: 0, color: '#ffd27a', lights: [[29, 58, '255,220,150', 9]] },
  { id: 'wurzel', name: 'Weltenbaum-Wurzel', sub: 'Irgendwo ganz oben steht ein riesiger Baum', from: 0, to: 110, color: '#7aff9a', lights: [[64, 40, '150,255,230', 7], [90, 62, '150,255,230', 7], [56, 82, '150,255,230', 6]] },
  { id: 'schiff', name: 'Versunkenes Schiff', sub: 'Wie kommt ein Schiff so tief unter die Erde?', from: 15, color: '#8fd3ff', lights: [[51, 58, '150,220,255', 7], [73, 56, '150,220,255', 7], [116, 53, '150,220,255', 7]] },
  { id: 'golem', name: 'Schlafender Golem', sub: 'Er schnarcht ganz leise im Stein', from: 30, color: '#78e8d8', lights: [[72, 20, '120,255,240', 6], [87, 20, '120,255,240', 6], [80, 45, '120,255,240', 5]] },
  { id: 'tor', name: 'Uraltes Tor', sub: 'Runen leuchten. Wohin führt es?', from: 45, color: '#c890ff', lights: [[80, 50, '200,120,255', 18], [44, 40, '200,120,255', 6], [116, 40, '200,120,255', 6]] },
  { id: 'drache', name: 'Schlafender Drache', sub: 'Pssst … nicht wecken!', from: 60, color: '#ff9a5a', lights: [[12, 76, '255,140,60', 7], [100, 70, '255,200,120', 8]] },
  // Runde 11: mehr Wunder für Mitte und Endgame
  { id: 'pilzwald', name: 'Riesen-Pilzwald', sub: 'Pilze so groß wie Häuser, und sie leuchten', from: 40, to: 170, color: '#ff8ad8', lights: [[38, 30, '255,140,220', 10], [96, 18, '140,255,230', 12], [134, 44, '255,200,120', 8]] },
  { id: 'wal', name: 'Kristall-Wal', sub: 'Er schwimmt durch den Stein, ganz langsam', from: 70, color: '#7ad8ff', lights: [[36, 44, '140,220,255', 8], [80, 50, '140,220,255', 10], [124, 40, '200,240,255', 6]] },
  { id: 'stadt', name: 'Versunkene Zwergenstadt', sub: 'In ein paar Fenstern brennt noch Licht …', from: 90, color: '#ffc66a', lights: [[40, 54, '255,200,110', 5], [78, 30, '255,200,110', 5], [112, 60, '255,200,110', 5], [134, 40, '255,200,110', 4]] },
  { id: 'uhrwerk', name: 'Riesen-Uhrwerk', sub: 'Tick … tack … Was zählt es?', from: 120, color: '#ffd04d', lights: [[54, 50, '255,210,120', 8], [112, 40, '255,210,120', 7]] },
  { id: 'stern', name: 'Gefallener Stern', sub: 'Er ist noch warm und summt leise', from: 150, color: '#fff2a0', lights: [[80, 56, '255,245,180', 20], [80, 56, '255,255,255', 7]] },
  { id: 'schildkroete', name: 'Ur-Schildkröte', sub: 'Auf ihrem Panzer wächst ein kleiner Wald', from: 190, color: '#9ae07a', lights: [[84, 22, '255,220,140', 5], [60, 30, '170,255,150', 5]] },
  { id: 'waechter', name: 'Steinernes Auge', sub: 'Ein Auge aus Stein. Es hat dich gesehen.', from: 230, color: '#ff6a8a', lights: [[80, 46, '255,90,130', 14], [80, 46, '255,220,230', 4]] },
];
export const WONDER_BY_ID: Record<string, WonderDef> = Object.fromEntries(WONDERS.map(w => [w.id, w]));

/** Goldene Wunder: Chance je Platz (ab Platz 4), Belohnung ×GOLD_MULT, dazu Pack-Splitter und ein Rubbellos. */
export const WONDER_GOLD_CHANCE = 12;
export const WONDER_GOLD_MULT = 4;
export const WONDER_GOLD_SHARDS = 4;

/** Dauer-Bonus: jede entdeckte Wunder-Art lässt die Krümel etwas schneller laufen (sie wollen mehr sehen). Gedeckelt. */
export const WONDER_SPEED = 0.01;
export const WONDER_SPEED_MAX = 0.13;

/** Entdeckte Wunder-Arten (ohne Seitenhöhlen-Einträge `cave:` und Gold-Marken `gold:`). */
export function wonderKinds(s: Pick<GameState, 'wonders'>): Set<string> {
  const out = new Set<string>();
  for (const k of Object.keys(s.wonders || {})) {
    if (k.startsWith('cave:') || k.startsWith('gold:')) continue;
    const id = k.split('@')[0];
    if (WONDER_BY_ID[id]) out.add(id);
  }
  return out;
}
/** Goldene Wunder, die schon gefunden wurden (Arten). */
export function wonderGolds(s: Pick<GameState, 'wonders'>): Set<string> {
  const out = new Set<string>();
  for (const k of Object.keys(s.wonders || {})) if (k.startsWith('gold:')) out.add(k.slice(5).split('@')[0]);
  return out;
}
export const wonderSpeed = (s: Pick<GameState, 'wonders'>) => 1 + Math.min(WONDER_SPEED_MAX, WONDER_SPEED * wonderKinds(s).size);
