// Basislager-Ausbau (Runde 13 „Tiefe & Wege“): Das Basislager unten im Schacht wächst zu einer kleinen
// Lagerhöhle im Erdreich. Vier Stationen mit je drei Stufen, gebaut mit Erz + Material aus dem Untergrund
// (vor allem Stein, dazu Glibber, Zahnräder, selten Leuchtkristalle; wenig Holz, weil Brücken es brauchen).
// Kleine, spürbare Boni nur für Krümel, die im Basislager schlafen (bzw. für Bauten der Expedition).
// Alles mit Höchststufe, keine unbegrenzten Multiplikatoren. Rein (ohne Welt), damit es getestet werden kann.
import { pct } from '../format';
import type { Mat } from './buildmats';
import type { UpgradeDef } from './upgrades';

export type CampStation = 'fire' | 'cook' | 'bed' | 'bench';
/** Upgrade-id je Station */
export const CAMP_UP: Record<CampStation, string> = { fire: 'lager_feuer', cook: 'lager_koch', bed: 'lager_betten', bench: 'lager_werkbank' };
export const CAMP_STATIONS: CampStation[] = ['fire', 'cook', 'bed', 'bench'];
export const CAMP_MAX = 3;

/** Lagerfeuer: aufgewärmt (×1,5 Tempo) so viele Sekunden nach dem Aufwachen im Lager */
export const campWarm = (l: number) => (l <= 0 ? 0 : 15 + 10 * l);
/** Kochstelle: satt = so viel mehr Ausdauer nach dem Aufwachen im Lager */
export const campFood = (l: number) => 1 + 0.08 * l;
/** Schlafplätze: zusätzliche Plätze (Anteil der Dorf-Betten) und schneller ausgeschlafen */
export const campBedShare = (l: number) => 0.1 * l;
export const campBedRest = (l: number) => 1 - 0.05 * l;
/** Werkbank: Brücken, Pumpen und Lüfter schneller gebaut (Zeit-Faktor) */
export const campBench = (l: number) => 1 - 0.06 * l;

/** Material je Stufe (Index = jetzige Stufe, also 0 = Bau der ersten Stufe). */
export const CAMP_MATS: Record<string, Partial<Record<Mat, number>>[]> = {
  lager_feuer: [{ stein: 20 }, { stein: 45, glibber: 4 }, { stein: 90, glibber: 10, kristall: 1 }],
  lager_koch: [{ stein: 30, glibber: 3 }, { stein: 60, glibber: 8 }, { stein: 120, glibber: 15, zahnrad: 4 }],
  lager_betten: [{ stein: 25, holz: 3 }, { stein: 50, holz: 6 }, { stein: 100, holz: 10, zahnrad: 3 }],
  lager_werkbank: [{ stein: 25, zahnrad: 3 }, { stein: 50, zahnrad: 6 }, { stein: 100, zahnrad: 10, kristall: 1 }],
};

const base = { group: 'Expedition' as const, growth: 2.6, max: CAMP_MAX, unlockOre: 6000, needDepth: 42, needUp: 'basislager', needCamp: true };
export const CAMP_UPGRADES: UpgradeDef[] = [
  { ...base, id: 'lager_feuer', name: 'Lagerfeuer', baseCost: 7000,
    effect: l => l ? `Wer im Basislager aufwacht, ist ${campWarm(l)} s aufgewärmt (schneller unterwegs)` : 'Ein richtiges Feuer im Basislager: aufgewärmt in den Tag' },
  { ...base, id: 'lager_koch', name: 'Kochstelle', baseCost: 9000,
    effect: l => l ? `Eintopf im Basislager: ${pct(campFood(l) - 1)} mehr Ausdauer nach dem Aufwachen` : 'Ein Topf überm Feuer: satte Krümel halten länger durch' },
  { ...base, id: 'lager_betten', name: 'Schlafplätze', baseCost: 8000,
    effect: l => l ? `+${pct(campBedShare(l))} der Dorf-Betten als Plätze im Basislager, ${pct(1 - campBedRest(l))} schneller ausgeschlafen` : 'Mehr Betten im Basislager' },
  { ...base, id: 'lager_werkbank', name: 'Werkbank', baseCost: 10000,
    effect: l => l ? `Brücken, Pumpen und Lüfter ${pct(1 - campBench(l))} schneller gebaut` : 'Werkzeug gleich unten: Bauen geht schneller' },
];

/** Gesamt-Ausbau des Lagers (0..12), für die Größe der Lagerhöhle */
export const campTotal = (lv: (id: string) => number) => CAMP_STATIONS.reduce((a, st) => a + Math.min(CAMP_MAX, lv(CAMP_UP[st])), 0);
