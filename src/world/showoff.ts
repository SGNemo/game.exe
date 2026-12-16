// Runde 17 (Wunsch der Person): Käufe, die die Welt verändern, zeigt die Kamera kurz (hin, kurz stehen, zurück).
// Hier steht nur, WOHIN sie bei welchem Upgrade fährt. Nur Optik, der Bot ruft das nie auf.
import { BLOCK, GROUND_Y } from './field';
import { FUNCTION_BUILDINGS, MAP_CAT } from '../data/places';
import type { Game } from './game';

type Rect = [number, number, number, number];

/** Schacht oben (Förderkorb, Portal-Bogen, Basislager): etwas Dorf-Boden und die ersten Reihen des Schachts. */
function shaftTop(g: Game, deep = 10): Rect {
  const f = g.field, cx = (f.shaftX0 + f.shaftX1) / 2;
  const half = Math.max(110, (f.shaftX1 - f.shaftX0) * 2.5);
  return [cx - half, GROUND_Y - 64, cx + half, Math.min(f.height, deep * BLOCK)];
}
/** Ganzes Feld in voller Breite (mit Seitenstollen) – für Feldgröße, Seitenstollen und Seilbahn. */
function wholeField(g: Game): Rect {
  const f = g.field;
  return [f.left - 8, GROUND_Y - 20, f.left + f.width + 8, f.height + 8];
}
/** Obere Feld-Ecken mit den Seil-Schächten. */
function topBand(g: Game): Rect {
  const f = g.field;
  return [f.left - 8, GROUND_Y - 30, f.left + f.width + 8, Math.min(f.height, 14 * BLOCK)];
}

/**
 * Wohin die Kamera nach dem Kauf von `id` (vorher Stufe `before`) fährt, oder null (nichts Sichtbares).
 * Liefert eine Funktion, weil sich Feld und Dorf oft erst im nächsten Bild umbauen.
 */
export function worldView(g: Game, id: string, before: number): (() => Rect | null) | null {
  if (MAP_CAT[id]) {
    if (id === 'field' || id === 'seitenstollen' || id === 'seilbahn') return () => wholeField(g);
    if (id === 'seile') return () => topBand(g);
    if (id === 'portal') return () => { const r = shaftTop(g, 6), x = g.portals.gateX; return [Math.min(r[0], x - 90), r[1] - 20, Math.max(r[2], x + 90), r[3]]; };
    return () => shaftTop(g); // Förderkorb, Basislager und sein Ausbau
  }
  // neues Gebäude im Dorf oder ein neues Wohnhaus: dorthin
  if (before === 0 && FUNCTION_BUILDINGS.includes(id)) return () => g.village.placeRect(id);
  if (id === 'house') return () => g.village.placeRect('newhouse');
  return null;
}
