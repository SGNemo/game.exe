// Dorf: neue Gebäude mit eigener Funktion und ihre Upgrades.
// Die Zahlen sind ein erster Vorschlag; Feinschliff macht das Balancing.
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';

const x = (v: number) => '×' + fmt(v);

/** Upgrades der neuen Dorf-Gebäude (Reiter Dorf). Stufe 1 = Gebäude bauen, jede weitere = ausbauen. */
export const VILLAGE_UPGRADES: UpgradeDef[] = [
  { id: 'lanterns', name: 'Laternenweg', group: 'Dorf', baseCost: 400, growth: 2.5, max: 10, unlockOre: 250,
    effect: l => `${l} Lichterkette${l === 1 ? "" : "n"} im Dorf · Fackel-Bonus im Feld +${pct(0.03 * l)}` },
  { id: 'storehouse', name: 'Lager', group: 'Dorf', baseCost: 700, growth: 3, max: 10, unlockOre: 400,
    effect: l => `Kugel-Speicher ${x(1 + 0.5 * l)} · offline +${l} Std` },
  { id: 'bakery', name: 'Bäckerei', group: 'Dorf', baseCost: 1200, growth: 3.3, max: 10, unlockOre: 700,
    effect: l => `Kuchen-Rausch alle ${fmt(bakeryEvery(l))} s: ${fmt(bakeryDur(l))} s doppeltes Tempo` },
  { id: 'belltower', name: 'Glockenturm', group: 'Dorf', baseCost: 2500, growth: 3.5, max: 8, unlockOre: 1500,
    effect: l => `Weckruf alle ${fmt(bellEvery(l))} s: alle wach, 6 s ${x(bellMult(l))} Schaden` },
  { id: 'houselvl', name: 'Häuser ausbauen', group: 'Dorf', baseCost: 2000, growth: 7, max: 3, unlockOre: 1200,
    effect: l => `${['Hütten', 'Häuschen mit Dachboden', 'Fachwerkhäuser', 'Villen'][l]}: +${2 * l} Betten je Haus, Schlaf ${pct(1 - Math.pow(0.9, l))} kürzer` },
  { id: 'library', name: 'Bibliothek', group: 'Dorf', baseCost: 3000, growth: 3.2, max: 10, unlockOre: 1800,
    effect: l => `Fundstücke ${x(1 + 0.25 * l)} häufiger` },
  { id: 'windmill', name: 'Windmühle', group: 'Dorf', baseCost: 5000, growth: 3.6, max: 8, unlockOre: 3500,
    effect: l => `+${pct(0.01 * l)} Erz je Haus im Dorf` },
  { id: 'bank', name: 'Schatzkammer', group: 'Dorf', baseCost: 12000, growth: 4, max: 8, unlockOre: 8000,
    effect: l => `alle 60 s Zinsen: ${pct(0.01 * l)} deines Erzes (höchstens ${fmt(30 * l)} s Ertrag)` },
  { id: 'cardshop', name: 'Kartenladen', group: 'Dorf', baseCost: 20000, growth: 4.5, max: 8, unlockOre: 15000,
    effect: l => `alle ${fmt(cardshopMin(l))} min ein Gratis-Pack` },
  { id: 'observatory', name: 'Sternwarte', group: 'Dorf', baseCost: 40000, growth: 5, max: 6, unlockOre: 30000,
    effect: l => `Shiny-Krümel ${x(1 + 0.5 * l)} häufiger` },
];

export const bakeryEvery = (l: number) => 120 * Math.pow(0.9, Math.max(0, l - 1));
export const bakeryDur = (l: number) => 8 + 2 * l;
export const bellEvery = (l: number) => 60 * Math.pow(0.9, Math.max(0, l - 1));
export const bellMult = (l: number) => 1.5 + 0.25 * l;
export const cardshopMin = (l: number) => Math.max(8, 30 - 2 * (l - 1));

/** Alle Gebäude mit Funktion (Stufe > 0 = steht im Dorf). */
export const BUILDINGS = ['campfire', 'tavern', 'well', 'smithy', 'stall', 'lanterns', 'storehouse', 'bakery', 'belltower', 'library', 'windmill', 'bank', 'cardshop', 'observatory'];

/**
 * Reihenfolge im Dorf: von innen (am Schacht) nach außen, abwechselnd links und rechts.
 * Häuser stehen zwischen den Gebäuden; gebaute Dinge rücken zusammen, das Dorf wächst nach außen.
 */
export const SLOTS = [
  'house', 'campfire', 'house', 'tavern', 'house', 'well', 'house', 'bakery', 'house', 'smithy',
  'house', 'stall', 'house', 'storehouse', 'house', 'belltower', 'house', 'library', 'house', 'windmill',
  'house', 'bank', 'house', 'cardshop', 'house', 'observatory', 'house', 'house', 'house', 'house',
  'house', 'house', 'house', 'house', 'house', 'house', 'house', 'house',
];
/** Laternenweg ist kein eigenes Haus, sondern Lichterketten zwischen den Häusern. */
export const NO_SLOT = new Set(['lanterns']);

/** Dorf-Werte, die in computeStats eingerechnet werden. */
export interface VillageStats {
  bedsPerHouse: number;
  sleepMult: number;
  treasureMult: number;
  storeMult: number;
  offlineH: number;
  oreMult: number;
  shinyMult: number;
  torchBonus: number;
  rushEvery: number; rushDur: number;
  bellEvery: number; bellMult: number;
  bankPct: number; bankCapSec: number;
  packEveryMin: number;
}

export function villageStats(L: (id: string) => number): VillageStats {
  return {
    bedsPerHouse: 2 * L('houselvl'),
    sleepMult: Math.pow(0.9, L('houselvl')),
    treasureMult: 1 + 0.25 * L('library'),
    storeMult: 1 + 0.5 * L('storehouse'),
    offlineH: L('storehouse'),
    oreMult: 1 + 0.01 * L('windmill') * L('house'),
    shinyMult: 1 + 0.5 * L('observatory'),
    torchBonus: 0.03 * L('lanterns'),
    rushEvery: L('bakery') ? bakeryEvery(L('bakery')) : 0, rushDur: bakeryDur(L('bakery')),
    bellEvery: L('belltower') ? bellEvery(L('belltower')) : 0, bellMult: bellMult(L('belltower')),
    bankPct: 0.01 * L('bank'), bankCapSec: 30 * L('bank'),
    packEveryMin: L('cardshop') ? cardshopMin(L('cardshop')) : 0,
  };
}
