// Runde 34 (Wunsch der Person: „Steine sind oft hart zu bekommen“): Steinbruch und Sägewerk im Dorf.
// Beide erzeugen von selbst Baumaterial (Stein bzw. Holz), auch wenn man weg ist. Rein (ohne Importe außer Typen),
// damit Dorf, Offline-Rechnung, Bot und Tests dieselben Zahlen nutzen.
import type { GameState } from '../state';

/** Ab dieser Rekordtiefe kann man den Steinbruch bauen (≈ Ebene 11–12, Stein wird dort knapp). */
export const STEINBRUCH_DEPTH = 60;
/** Ab dieser Rekordtiefe das Sägewerk (≈ Ebene 13), und erst wenn der Steinbruch steht. */
export const SAEGEWERK_DEPTH = 75;

/** Stein je Minute auf Stufe l (0 = nicht gebaut). Stufe 1: 3/min, Stufe 5: ~19/min, Stufe 10: ~42/min. */
export const steinRate = (l: number) => (l > 0 ? Math.round(3 * Math.pow(l, 1.15) * 10) / 10 : 0);
/** Holz je Minute auf Stufe l. Stufe 1: 2/min, Stufe 5: ~13/min, Stufe 10: ~28/min. */
export const holzRate = (l: number) => (l > 0 ? Math.round(2 * Math.pow(l, 1.15) * 10) / 10 : 0);

/** Steinmetz (im Steinbruch): Stein beim Abbau so viel öfter je Stufe. */
export const SPRENG_STEP = 0.5;
/** Förster (im Sägewerk): Baumstümpfe treiben je Stufe so viel schneller wieder aus. */
export const FOERSTER_STEP = 0.15;
export const sprengMult = (l: number) => 1 + SPRENG_STEP * l;
export const foersterMult = (l: number) => Math.max(0.3, 1 - FOERSTER_STEP * l);

const lv = (s: GameState, id: string) => s.upgrades?.[id] || 0;
/** Läuft das Werk gerade? (gebaut und nicht angehalten; Merker in s.village: 1 = angehalten) */
export const werkOn = (s: GameState, id: 'steinbruch' | 'saegewerk') => lv(s, id) > 0 && !s.village?.[id + 'Off'];

/** Stein und Holz je Sekunde, die gerade erzeugt werden. */
export function werkRates(s: GameState): { stein: number; holz: number } {
  return {
    stein: werkOn(s, 'steinbruch') ? steinRate(lv(s, 'steinbruch')) / 60 : 0,
    holz: werkOn(s, 'saegewerk') ? holzRate(lv(s, 'saegewerk')) / 60 : 0,
  };
}

/** Was in `sec` Sekunden zusammenkommt (ganze Stücke). `eff` = Offline-Tempo. */
export function werkYield(s: GameState, sec: number, eff = 1): { stein: number; holz: number } {
  const r = werkRates(s);
  return { stein: Math.floor(r.stein * sec * eff), holz: Math.floor(r.holz * sec * eff) };
}
