// Erz-Upgrades. Effekte werden in stats.ts ausgewertet, hier stehen nur Namen, Kosten und Texte.
import { matCost, payMats, type Mat } from './buildmats';
import { fmt, pct } from '../format';
import { BASE_ORE_TIERS, ORE_NAME, VEIN_ORES } from '../world/field';
import { AOE_UPGRADES } from './aoe';
import { MEISTER_UPGRADES } from './meister';
import { OFFLINE_BASE, OFFLINE_PER_NIGHT } from './afk';
import { BUILD_UPGRADES } from './build';
import { EXPEDITION_UPGRADES } from './expedition';
import { CAMP_UPGRADES } from './camp';
import { PLINKO_UPGRADES } from './plinko';
import { PEG_LV_BONUS } from './plinkofun';
import { MONSTER_UPGRADES } from './monsters';
import { REWARD_UPGRADES } from './rewards';
import { ZONE_UPGRADES } from './zones';
import { STORY_UPGRADES } from './stories';
import { ZOO_UPGRADES } from './zoo';
import { PORTAL_UPGRADES } from './portals';
import { FIELD_UP_COLS, FIELD_UP_ROWS } from './fieldsize';
export { fieldColsFor, fieldRowsFor, FIELD_UP_COLS, FIELD_UP_ROWS } from './fieldsize';
import { BLOCK_UPGRADES } from './blocks';
import { AUTO_UPGRADES } from './autoshop';
import { BEDS_PER_FLOOR, buildUnlocked, floorsBuilt, FLOOR_UPGRADE, MAX_FLOORS, VILLAGE_UPGRADES, WERK_UPGRADES, WHEEL_UPGRADES } from './village';
import { kernStats } from './progress';
import type { GameState } from '../state';
import { anyBuyerActive, autoDiscount, groupUnlocked, isUnlocked, MEMORY_COST, memoryLevel } from './unlocks';
import { playerLevel, shopLevel, tierCap } from './shop';
import { activeChallenge } from './challenges';
import { slimUpgrade } from './schlank';


// Runde 9 (Early Game kleiner): Feldgröße und Kugel-Speicher, auch von stats.ts benutzt
// Feldgröße je Ebene und „Größeres Feld“: in data/fieldsize.ts (ohne Importe, auch für Freischaltungen)
/** Meter pro Ebene: wächst langsamer als die Reihen (Start 2 m, ab Ebene 12 dann 12 m), früh also mehr Blöcke je Meter. */
export const layerSpanFor = (layers: number) => Math.min(12, 2 + Math.floor(layers * 0.9));
/** Gratis-Pack für neues Gebiet: eins je so viele Meter (vorher eins je Ebene; kleine Ebenen sind jetzt kürzer). */
export const PACK_METERS = 12;
/** Kugel-Speicher ohne Upgrade (Runde 9: wenige, dafür gewichtige Kugeln) */
export const STORE_BASE = 12;

export type UpgradeGroup = 'Krümel' | 'Dorf' | 'Spezial-Krümel' | 'Feld' | 'Bauen' | 'Nagelbrett' | 'Packs' | 'Offline' | 'Glücksspiel' | 'Monster' | 'Friedhof' | 'Powerups' | 'Tiergarten' | 'Expedition' | 'Werkzeug' | 'Automatik' | 'Automatik-Ausbau';

export interface UpgradeDef {
  id: string;
  name: string;
  group: UpgradeGroup;
  baseCost: number;
  growth: number;
  max?: number;
  /** sichtbar ab so viel insgesamt gesammeltem Erz */
  unlockOre: number;
  /** erst sichtbar, wenn man so tief war (Meter, alle Läufe) */
  needDepth?: number;
  /** nur sichtbar, wenn man diese Karte (Arbeiter-Art) besitzt */
  needCard?: string;
  /** Tiefen-Freischaltung: alle so viele Meter eine Stufe mehr (Standard DEPTH_STEP, 0 = ohne Tiefen-Grenze) */
  depthStep?: number;
  /** Runde 25: so viele Stufen gibt es immer ohne Tiefen-Grenze (sonst FREE_LEVELS); spätere Stufen bleiben wie gehabt */
  freeMin?: number;
  /** Runde 9 Automatik: nur sichtbar mit dieser Freischaltung (data/unlocks.ts UNLOCKS) */
  needUnlock?: string;
  /** nur sichtbar, wenn dieses Upgrade gekauft ist (Ausbau einer Automatik) */
  needUp?: string;
  /** Runde 13: erst sichtbar, wenn das Basislager in diesem Lauf steht */
  needCamp?: boolean;
  /** nur sichtbar, wenn eine Kauf-Automatik läuft (gekauft oder dauerhaft) */
  needAnyAuto?: boolean;
  /** Schalter-Upgrade (0/1) für diese Automatik; verschwindet, wenn sie dauerhaft da ist */
  autoOf?: string;
  /** Wirkung bei Stufe lvl, als kurzer Text */
  effect: (lvl: number) => string;
}

const x = (v: number) => '×' + fmt(v);

export const UPGRADES: UpgradeDef[] = [
  // Krümel
  { id: 'more', name: 'Mehr Krümel', group: 'Krümel', baseCost: 10, growth: 1.45, unlockOre: 0, depthStep: 1.5, freeMin: 6,
    effect: l => `+${l} Krümel im Schwarm` },
  { id: 'teeth', name: 'Scharfe Zähnchen', group: 'Krümel', baseCost: 25, growth: 7.5, unlockOre: 5,
    effect: l => `Schaden ${x(Math.pow(1.15, l))}` },
  { id: 'bite', name: 'Schnelle Bisse', group: 'Krümel', baseCost: 60, growth: 3.2, max: 20, unlockOre: 30,
    effect: l => `Biss alle ${fmt(Math.max(0.2, Math.pow(0.92, l)))} s` },
  { id: 'rest', name: 'Kaffee', group: 'Krümel', baseCost: 100, growth: 2.3, max: 10, unlockOre: 60,
    effect: l => `Einnicken und Schlafen ${pct(1 - Math.pow(0.85, l))} kürzer` },
  { id: 'pick', name: 'Spitzhacken', group: 'Krümel', baseCost: 5000, growth: 40, max: 10, unlockOre: 3000,
    effect: l => `Krümel-Schaden ${x(Math.pow(1.3, l))}` },
  { id: 'combo', name: 'Combo-Biss', group: 'Krümel', baseCost: 800, growth: 7, max: 8, unlockOre: 500,
    effect: l => l ? `jeder 5. Biss ${x(2 + l)} Schaden` : 'jeder 5. Biss trifft extra hart' },
  // Dorf: Häuser (Betten) und Gebäude mit Funktion
  { id: 'house', name: 'Haus bauen', group: 'Dorf', baseCost: 300, growth: 2.2, max: 24, unlockOre: 0, depthStep: 4,
    effect: l => `${l} Häuser · ${l * 2} Betten: ausgeschlafene Krümel arbeiten lange durch` },
  { id: 'beds', name: 'Stockbetten', group: 'Dorf', baseCost: 600, growth: 4, max: 4, unlockOre: 300,
    effect: l => `${2 + l} Betten pro Haus` },
  FLOOR_UPGRADE,
  { id: 'campfire', name: 'Lagerfeuer', group: 'Dorf', baseCost: 120, growth: 3, max: 8, unlockOre: 60,
    effect: l => l ? `nach dem Schlafen ${20 + 15 * l} s lang +50 % Tempo` : 'Krümel wärmen sich nach dem Schlafen auf' },
  { id: 'tavern', name: 'Taverne', group: 'Dorf', baseCost: 400, growth: 6.5, max: 10, unlockOre: 200,
    effect: l => l ? `ausgeschlafene Krümel ${x(1 + 0.3 * l)} Schaden` : 'ausgeschlafene Krümel hauen fester zu' },
  { id: 'well', name: 'Brunnen', group: 'Dorf', baseCost: 250, growth: 3, max: 8, unlockOre: 150,
    effect: l => `Krümel ${pct(1 - Math.pow(0.8, l))} schneller ausgeschlafen` },
  { id: 'smithy', name: 'Schmiede', group: 'Dorf', baseCost: 1500, growth: 8, max: 10, unlockOre: 800,
    effect: l => l ? `Schaden ${x(1 + 0.25 * l)}, schafft ${pct(0.3 * l)} härtere Blöcke` : 'schärft Werkzeug: härtere Blöcke abbaubar' },
  { id: 'stall', name: 'Marktstand', group: 'Dorf', baseCost: 900, growth: 7, max: 10, unlockOre: 500,
    effect: l => l ? `alles Erz ${x(1 + 0.2 * l)}` : 'verkauft Erz teurer' },
  ...VILLAGE_UPGRADES,
  ...WHEEL_UPGRADES,
  ...WERK_UPGRADES,
  { id: 'wings', name: 'Flinke Flügel', group: 'Krümel', baseCost: 40, growth: 1.8, max: 15, unlockOre: 20,
    effect: l => `Fluggeschwindigkeit ${x(Math.pow(1.12, l))}` },
  { id: 'critc', name: 'Kritischer Biss', group: 'Krümel', baseCost: 150, growth: 3.5, max: 20, unlockOre: 120,
    effect: l => `${pct(0.02 * l)} Chance auf Volltreffer` },
  { id: 'critm', name: 'Volltreffer-Wucht', group: 'Krümel', baseCost: 400, growth: 3.8, unlockOre: 300,
    effect: l => `Volltreffer machen ${x(2 + 0.5 * l)} Schaden` },
  { id: 'swarm', name: 'Schwarm-Geist', group: 'Krümel', baseCost: 5000, growth: 16, unlockOre: 3000,
    effect: l => `+${pct(0.25 * l)} Schaden bei 100 Krümeln (wächst mit dem Schwarm)` },
  { id: 'brotzeit', name: 'Brotzeitdose', group: 'Krümel', baseCost: 180, growth: 2.2, max: 10, unlockOre: 100,
    effect: l => `Krümel arbeiten ${pct(0.25 * l)} länger, bevor sie müde werden` },
  { id: 'eifer', name: 'Eifer-Funke', group: 'Krümel', baseCost: 350, growth: 2.4, max: 12, unlockOre: 200,
    effect: l => l ? `alle ${fmt(Math.max(3, 20 * Math.pow(0.85, l - 1)))} s packt einen Krümel ${fmt(5 + l)} s lang das Eifer-Fieber (×2,5 Tempo)` : 'ab und zu packt einen Krümel das Eifer-Fieber' },
  { id: 'wut', name: 'Trotzkopf', group: 'Krümel', baseCost: 600, growth: 2.6, max: 10, unlockOre: 350,
    effect: l => l ? `nach "zu hart!" ist ein Krümel 6 s wütend: ${x(1.5 + 0.5 * l)} Schaden` : 'zu harte Blöcke machen Krümel wütend' },
  { id: 'glueckspilz', name: 'Glückspilz', group: 'Krümel', baseCost: 1000, growth: 3, max: 10, unlockOre: 600,
    effect: l => `neue Krümel ${x(1 + 0.5 * l)} so oft Shiny (×3 Schaden)` },
  { id: 'veteran', name: 'Alte Hasen', group: 'Krümel', baseCost: 4000, growth: 3.5, max: 15, unlockOre: 2500,
    effect: l => `Schaden wächst mit abgebauten Blöcken (+${pct(0.04 * l)} je ×10 Blöcke)` },
  { id: 'seile', name: 'Kletterseile', group: 'Krümel', baseCost: 60, growth: 12, max: 3, unlockOre: 25,
    effect: l => l === 0 ? 'Seil-Schächte am Feldrand: Krümel klettern direkt in die oberen Ecken'
      : l === 1 ? 'Seile am linken und rechten Feldrand' : l === 2 ? '4 Kletterseile über das Feld verteilt' : '8 Kletterseile über das Feld verteilt' },
  { id: 'kletterschuh', name: 'Kletterschuhe', group: 'Krümel', baseCost: 150, growth: 2.3, max: 10, unlockOre: 80,
    effect: l => `Krümel klettern ${x(1 + 0.15 * l)} so schnell` },
  // Klicken (Runde 5): keine Klick-Upgrades mehr, Klicken markiert nur noch Blöcke (Markier-Fähnchen unter Bauen)
  { id: 'veins', name: 'Reiche Adern', group: 'Feld', baseCost: 80, growth: 7.5, unlockOre: 50,
    effect: l => `Block-Wert ${x(Math.pow(1.15, l))}` },
  { id: 'oreveins', name: 'Mehr Erzadern', group: 'Feld', baseCost: 40, growth: 2.2, max: 15, unlockOre: 15,
    effect: l => `${x(1 + 0.3 * l)} so viele Erzadern im Feld` },
  { id: 'newore', name: 'Neue Erze', group: 'Feld', baseCost: 150, growth: 9, max: 5, unlockOre: 80,
    effect: l => 'Erze: ' + VEIN_ORES.slice(0, BASE_ORE_TIERS + l).map(o => ORE_NAME[o]).join(', ') },
  { id: 'coinblk', name: 'Münz-Blöcke', group: 'Feld', baseCost: 200, growth: 2, max: 10, unlockOre: 120,
    effect: l => `${pct(0.004 + 0.008 * l)} Münz-Blöcke (Erz sofort, ohne Kugel)` },
  { id: 'goldblk', name: 'Gold-Blöcke', group: 'Feld', baseCost: 300, growth: 1.9, max: 12, unlockOre: 200,
    effect: l => `${pct(0.003 + 0.01 * l)} der Blöcke sind Gold (×10 Wert)` },
  { id: 'bombblk', name: 'Bomben- & Laser-Blöcke', group: 'Feld', baseCost: 900, growth: 2, max: 10, unlockOre: 600,
    effect: l => `${pct(0.003 + 0.01 * l)} Bomben-, ${pct(0.002 + 0.002 * l)} Laser-Blöcke` },
  { id: 'shardblk', name: 'Splitter-Blöcke', group: 'Feld', baseCost: 500, growth: 2.5, max: 5, unlockOre: 400,
    effect: l => `${pct(0.01 * l)} der Blöcke geben 2 Pack-Splitter` },
  { id: 'field', name: 'Größeres Feld', group: 'Feld', baseCost: 400, growth: 2.7, max: 16, unlockOre: 250,
    effect: l => `Feld +${FIELD_UP_COLS * l} Spalten, +${FIELD_UP_ROWS * l} Reihen` },
  // Flächen-Schaden (Beben, Bröckeln, Sternschnuppen, Sprengmeister): siehe data/aoe.ts
  ...AOE_UPGRADES,
  ...MEISTER_UPGRADES, // Runde 39
  // Zonen: Ereignisse und Zonen-Erz (Runde 3)
  ...ZONE_UPGRADES,
  ...STORY_UPGRADES,
  ...BUILD_UPGRADES,
  ...EXPEDITION_UPGRADES,
  ...CAMP_UPGRADES,
  ...PORTAL_UPGRADES,
  ...BLOCK_UPGRADES,
  // Teamwork, Krümel-Level, Powerups: siehe data/rewards.ts
  ...REWARD_UPGRADES,
  { id: 'store', name: 'Kugel-Speicher', group: 'Nagelbrett', baseCost: 120, growth: 2.2, max: 20, unlockOre: 40,
    effect: l => `speichert ${fmt(Math.round(STORE_BASE * Math.pow(1.5, l)))} Kugeln` },
  { id: 'droprate', name: 'Schneller Einwurf', group: 'Nagelbrett', baseCost: 200, growth: 2.3, max: 10, unlockOre: 120,
    effect: l => `${fmt(12 * Math.pow(1.3, l))} Kugeln pro Sekunde` },
  // Spezial-Krümel (erst sichtbar, wenn man die Arbeiter-Art gezogen hat)
  { id: 'bohrtief', name: 'Längerer Bohrer', group: 'Spezial-Krümel', baseCost: 300, growth: 2.6, max: 6, unlockOre: 0, needCard: 'bohr',
    effect: l => `Bohrer bohren ${2 + l} Blöcke tief` },
  { id: 'saegbreit', name: 'Breitere Säge', group: 'Spezial-Krümel', baseCost: 600, growth: 2.8, max: 5, unlockOre: 0, needCard: 'saeger',
    effect: l => `Säger treffen ${1 + l} Blöcke je Seite` },
  { id: 'sprengrad', name: 'Größere Bomben', group: 'Spezial-Krümel', baseCost: 900, growth: 5, max: 2, unlockOre: 0, needCard: 'spreng',
    effect: l => `Bomben treffen ${3 + 2 * l}×${3 + 2 * l} Blöcke` },
  { id: 'blitzzahl', name: 'Kettenblitz', group: 'Spezial-Krümel', baseCost: 1500, growth: 2.7, max: 8, unlockOre: 0, needCard: 'magier',
    effect: l => `${5 + 2 * l} Blitze pro Zauber` },
  { id: 'hammertakt', name: 'Schwerer Hammer', group: 'Spezial-Krümel', baseCost: 3000, growth: 3, max: 6, unlockOre: 0, needCard: 'hammer',
    effect: l => `Riesenschlag alle ${fmt(6 * Math.pow(0.85, l))} s` },
  { id: 'schaufel', name: 'Schaufelhände', group: 'Spezial-Krümel', baseCost: 700, growth: 2.8, max: 8, unlockOre: 0, needCard: 'maulwurf',
    effect: l => `Maulwürfe ${3 + l}× Schaden auf Erde und Stein` },
  { id: 'fackelhell', name: 'Hellere Fackeln', group: 'Spezial-Krümel', baseCost: 500, growth: 2.6, max: 10, unlockOre: 0, needCard: 'fackler',
    effect: l => `Fackel-Licht +${10 * l} % mehr Schaden` },
  { id: 'taschen', name: 'Volle Taschen', group: 'Spezial-Krümel', baseCost: 1200, growth: 3, max: 8, unlockOre: 0, needCard: 'sammler',
    effect: l => `Extra-Kugeln der Sammler ${x(1 + 0.5 * l)} wert` },
  { id: 'gluecksspiel', name: 'Gezinkte Würfel', group: 'Spezial-Krümel', baseCost: 400, growth: 2.5, max: 10, unlockOre: 0, needCard: 'glueck',
    effect: l => `Jackpot-Chance ${x(1 + 0.4 * l)}, weniger Pech` },
  { id: 'wirbelzeit', name: 'Kreisel-Training', group: 'Spezial-Krümel', baseCost: 500, growth: 2.7, max: 8, unlockOre: 0, needCard: 'wirbel',
    effect: l => `Wirbel dreht sich ${fmt(1.2 + 0.3 * l)} s lang${l >= 4 ? ', 5×5 Reichweite' : ''}` },
  { id: 'eiskalt', name: 'Eiskalt', group: 'Spezial-Krümel', baseCost: 1000, growth: 2.8, max: 10, unlockOre: 0, needCard: 'frost',
    effect: l => `gefrorene Blöcke nehmen ${x(2 + 0.4 * l)} Schaden, ${4 + l} s lang` },
  { id: 'spuernase', name: 'Spürnase', group: 'Spezial-Krümel', baseCost: 900, growth: 2.9, max: 8, unlockOre: 0, needCard: 'sucher',
    effect: l => `Schatzsucher ${x(3 + l)} Wert, ${pct(0.25 * l)} mehr Schätze im Feld` },
  { id: 'trommelwirbel', name: 'Große Trommel', group: 'Spezial-Krümel', baseCost: 2000, growth: 3, max: 8, unlockOre: 0, needCard: 'trommler',
    effect: l => `Anfeuern +${50 + 10 * l} % Tempo, Reichweite ${60 + 15 * l}` },
  { id: 'spuk', name: 'Spukhaus', group: 'Spezial-Krümel', baseCost: 5000, growth: 3.2, max: 8, unlockOre: 0, needCard: 'geist',
    effect: l => l ? `Geister beschädigen jeden Block, durch den sie schweben (${pct(0.4 * l)})` : 'Geister beschädigen Blöcke beim Durchschweben' },
  { id: 'riesenkraft', name: 'Riesenkraft', group: 'Spezial-Krümel', baseCost: 1200, growth: 2.8, max: 8, unlockOre: 0, needCard: 'riese',
    effect: l => `Riesen zerbröseln mit ${pct(Math.min(0.9, 0.3 + 0.08 * l))} Chance den Block dahinter mit` },
  { id: 'turbo', name: 'Turbo-Sohlen', group: 'Spezial-Krümel', baseCost: 400, growth: 2.5, max: 10, unlockOre: 0, needCard: 'flitzer',
    effect: l => `Flitzer rennen ${x(2 + 0.15 * l)} so schnell` },
  { id: 'platsch', name: 'Bauchplatscher', group: 'Spezial-Krümel', baseCost: 900, growth: 2.7, max: 8, unlockOre: 0, needCard: 'dicker',
    effect: l => `Dicke platschen alle ${fmt(7 * Math.pow(0.88, l))} s mit ${x(8 + 2 * l)} Schaden auf 3 Blöcke` },
  { id: 'greifarm', name: 'Lange Arme', group: 'Spezial-Krümel', baseCost: 2500, growth: 3, max: 6, unlockOre: 0, needCard: 'glieder',
    effect: l => `der Gliedermann greift ${2 + l} Blöcke auf einmal` },
  // Runde 11: Tiefen-Krümel (Karte erst ab Rekordtiefe, darum auch die Upgrades erst dann)
  { id: 'klangkristall', name: 'Klangkristall', group: 'Spezial-Krümel', baseCost: 50000, growth: 3, max: 8, unlockOre: 0, needCard: 'kristall',
    effect: l => `Resonanz alle ${fmt(6 * Math.pow(0.9, l))} s, ${4 + l} gleiche Blöcke klingen mit ${x(2 + 0.25 * l)}` },
  { id: 'glutkern', name: 'Glutkern', group: 'Spezial-Krümel', baseCost: 2e6, growth: 3, max: 8, unlockOre: 0, needCard: 'glut',
    effect: l => `Glut brennt ${fmt(4 + 0.5 * l)} s mit ${x(0.5 + 0.12 * l)} Schaden je Sekunde, springt zu ${pct(Math.min(0.9, 0.5 + 0.05 * l))} weiter` },
  { id: 'wurfarm', name: 'Wurfarm', group: 'Spezial-Krümel', baseCost: 5e8, growth: 3.2, max: 6, unlockOre: 0, needCard: 'lanze',
    effect: l => `Speer alle ${fmt(6 * Math.pow(0.92, l))} s durch ${5 + l} Blöcke` },
  { id: 'sternbild', name: 'Sternbild', group: 'Spezial-Krümel', baseCost: 2e10, growth: 3.2, max: 8, unlockOre: 0, needCard: 'stern',
    effect: l => `Sternschnuppe alle ${fmt(11 * Math.pow(0.88, l))} s mit ${x(7 + l)} auf 3×3 Blöcke` },
  { id: 'schattensprung', name: 'Schattensprung', group: 'Spezial-Krümel', baseCost: 1e12, growth: 3.5, max: 6, unlockOre: 0, needCard: 'schatten',
    effect: l => `Schattensprung alle ${fmt(8 * Math.pow(0.9, l))} s, Aufprall ${x(6 + 2 * l)} auf das Ziel und seine Nachbarn` },
  // Runde 15: Leben & Glück
  { id: 'sporen', name: 'Sporenregen', group: 'Spezial-Krümel', baseCost: 3e5, growth: 3, max: 8, unlockOre: 0, needCard: 'pilz',
    effect: l => `2 Pilze alle ${fmt(8 * Math.pow(0.9, l))} s, jeder platzt mit ${x(4 + l)}, ${pct(Math.min(0.6, 0.3 + 0.04 * l))} Chance auf einen neuen Pilz` },
  { id: 'bienenstock', name: 'Bienenstock', group: 'Spezial-Krümel', baseCost: 5e7, growth: 3.2, max: 8, unlockOre: 0, needCard: 'imker',
    effect: l => `${2 + Math.floor(l / 2)} Bienen je Imker, Stich ${x(0.5 + 0.06 * l)}` },
  { id: 'spiegelglanz', name: 'Spiegelglanz', group: 'Spezial-Krümel', baseCost: 5e9, growth: 3.5, max: 6, unlockOre: 0, needCard: 'spiegel',
    effect: l => `Spiegeln alle ${fmt(10 * Math.pow(0.9, l))} s, ${x(1 + 0.1 * l)} so stark` },
  // Flausch-Krümel
  { id: 'schneeball', name: 'Schneeballschlacht', group: 'Spezial-Krümel', baseCost: 2e6, growth: 3, max: 6, unlockOre: 0, needCard: 'flausch',
    effect: l => `${2 + Math.floor(l / 3)} Schneebälle alle ${fmt(7 * Math.pow(0.9, l))} s, jeder trifft mit ${x(3 + 0.5 * l)}` },
  // Runde 37: mehr Krümel
  { id: 'stachelrolle', name: 'Stachelrolle', group: 'Spezial-Krümel', baseCost: 8000, growth: 2.8, max: 6, unlockOre: 0, needCard: 'igel',
    effect: l => `Rollen alle ${fmt(6 * Math.pow(0.9, l))} s durch ${3 + Math.floor(l / 2)} Blöcke, je ${x(2 + 0.3 * l)}` },
  { id: 'regenguss', name: 'Regenguss', group: 'Spezial-Krümel', baseCost: 1e5, growth: 3, max: 6, unlockOre: 0, needCard: 'wolke',
    effect: l => `Regen alle ${fmt(7 * Math.pow(0.9, l))} s auf ${3 + Math.floor(l / 3) * 2} Blöcke, je ${x(2 + 0.4 * l)}` },
  { id: 'lichtdocht', name: 'Lichtdocht', group: 'Spezial-Krümel', baseCost: 1e9, growth: 3.2, max: 6, unlockOre: 0, needCard: 'laterne',
    effect: l => `Lichtwelle alle ${fmt(9 * Math.pow(0.9, l))} s, ${x(1.2 + 0.2 * l)} auf alle Blöcke im Umkreis 2` },
  { id: 'felsfaust', name: 'Felsfaust', group: 'Spezial-Krümel', baseCost: 3e11, growth: 3.4, max: 6, unlockOre: 0, needCard: 'golem',
    effect: l => `Stampfer alle ${fmt(10 * Math.pow(0.9, l))} s: ${x(5 + l)} auf 5 Blöcke, die Reihe darunter die Hälfte` },
  // Runde 33: Mythische Krümel
  { id: 'mondlicht', name: 'Mondlicht', group: 'Spezial-Krümel', baseCost: 1e6, growth: 3.2, max: 6, unlockOre: 0, needCard: 'mond',
    effect: l => `Mondregen alle ${fmt(9 * Math.pow(0.9, l))} s mit ${4 + l} Strahlen, jeder ${x(3 + 0.5 * l)}` },
  { id: 'phoenixfeder', name: 'Phönixfeder', group: 'Spezial-Krümel', baseCost: 1e8, growth: 3.2, max: 6, unlockOre: 0, needCard: 'phoenix',
    effect: l => `Feuerschwinge alle ${fmt(10 * Math.pow(0.9, l))} s auf 3×3 Blöcke` },
  { id: 'uhrfeder', name: 'Uhrfeder', group: 'Spezial-Krümel', baseCost: 3e9, growth: 3.4, max: 6, unlockOre: 0, needCard: 'uhrwerk',
    effect: l => `Aufziehen alle ${fmt(12 * Math.pow(0.9, l))} s, Umkreis ${4 + l} Blöcke` },
  // Nagelbrett
  { id: 'boardrows', name: 'Längeres Nagelbrett', group: 'Nagelbrett', baseCost: 250, growth: 3.2, max: 6, unlockOre: 150,
    effect: l => `+${l} Reihen Nägel: jede Kugel trifft mehr Nägel, und jeder Nagel steigt mit seinen Treffern im Level (+${pct(PEG_LV_BONUS)} Kugel-Wert je Level und Treffer)` },
  { id: 'peghit', name: 'Bumper-Nägel', group: 'Nagelbrett', baseCost: 300, growth: 3, max: 10, unlockOre: 200,
    effect: l => `jeder Nagel-Treffer +${pct(0.03 * l)} Kugel-Wert` },
  { id: 'bins', name: 'Bessere Fächer', group: 'Nagelbrett', baseCost: 100, growth: 30, unlockOre: 60,
    effect: l => `alle Fächer ${x(Math.pow(1.3, l))}` },
  { id: 'edge', name: 'Rand-Jackpot', group: 'Nagelbrett', baseCost: 350, growth: 6, unlockOre: 250,
    effect: l => `äußere Fächer ${x(1 + l)}` },
  { id: 'goldpeg', name: 'Gold-Nägel', group: 'Nagelbrett', baseCost: 600, growth: 3, max: 6, unlockOre: 450,
    effect: l => `${l} Gold-Nägel verdoppeln Kugeln` },
  { id: 'splitpeg', name: 'Teiler-Nägel', group: 'Nagelbrett', baseCost: 1200, growth: 3, max: 5, unlockOre: 900,
    effect: l => `${l} Nägel teilen Kugeln in zwei` },
  { id: 'extraball', name: 'Kugel-Regen', group: 'Nagelbrett', baseCost: 800, growth: 3, max: 10, unlockOre: 700,
    effect: l => `${pct(0.05 * l)} Chance auf eine Extra-Kugel` },
  { id: 'shardbin', name: 'Splitter-Fächer', group: 'Nagelbrett', baseCost: 450, growth: 2.2, max: 9, unlockOre: 350,
    effect: l => `★-Fächer geben ${1 + l} Splitter (20 % Chance)` },
  // Packs
  { id: 'packcost', name: 'Pack-Rabatt', group: 'Packs', baseCost: 700, growth: 2.3, max: 10, unlockOre: 500,
    effect: l => `Packs kosten ${pct(Math.pow(0.93, l))} Splitter` },
  { id: 'bigpack', name: 'Dicke Packs', group: 'Packs', baseCost: 5000, growth: 8, max: 2, unlockOre: 3000,
    effect: l => `${3 + l} Karten pro Pack` },
  { id: 'luck', name: 'Glücks-Feder', group: 'Packs', baseCost: 2500, growth: 2.4, max: 10, unlockOre: 2000,
    effect: l => `seltene Karten +${pct(0.15 * l)} häufiger` },
  // Offline
  { id: 'night', name: 'Nachtschicht', group: 'Offline', baseCost: 1000, growth: 2.5, max: 5, unlockOre: 800,
    effect: l => `offline ${pct(OFFLINE_BASE + OFFLINE_PER_NIGHT * l)} Tempo` },
  { id: 'dreams', name: 'Lange Träume', group: 'Offline', baseCost: 1500, growth: 2.6, max: 10, unlockOre: 1200,
    effect: l => `offline bis ${4 + 2 * l} Std` },
  // Plinko-Ausbau (Spezial-Nägel, Spezial-Kugeln, heiße Fächer, Glücksautomat): siehe data/plinko.ts
  ...PLINKO_UPGRADES,
  // Monster und Friedhof: siehe data/monsters.ts
  ...MONSTER_UPGRADES,
  ...ZOO_UPGRADES,
  // Runde 9: Automatik-Schalter (0/1) und Automatik-Ausbau, eigener Reiter: siehe data/autoshop.ts
  ...AUTO_UPGRADES,
];

export const UPGRADE_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

/**
 * Tiefen-Stufen: Upgrades lassen sich nur so weit ausbauen, wie man tief gegraben hat
 * (FREE_LEVELS Stufen sofort, dann eine pro DEPTH_STEP Meter in diesem Lauf). So hängt die Stärke
 * an der Tiefe und die Wirtschaft kann nicht davonlaufen. Tiefer graben schaltet neue Stufen frei.
 */
export const FREE_LEVELS = 3;
export const DEPTH_STEP = Number((globalThis as { SIM_STEP?: number }).SIM_STEP) || 24;
export function levelCap(u: UpgradeDef, depth: number): number {
  const max = u.max ?? Infinity;
  const step = u.depthStep ?? DEPTH_STEP;
  if (step <= 0) return max;
  return Math.min(max, Math.max(u.freeMin ?? 0, FREE_LEVELS + Math.floor(Math.max(0, depth) / step)));
}
/** Ab welcher Tiefe die nächste Stufe frei wird (oder null, wenn die echte Höchststufe erreicht ist). */
export function nextCapDepth(u: UpgradeDef, lvl: number): number | null {
  if (u.max !== undefined && lvl >= u.max) return null;
  const step = u.depthStep ?? DEPTH_STEP;
  if (step <= 0) return null;
  if (lvl + 1 <= (u.freeMin ?? 0)) return 0;
  return Math.max(0, lvl + 1 - FREE_LEVELS) * step;
}
export function capOf(s: GameState, u: UpgradeDef): number {
  const cap = levelCap(u, s.run.maxDepth);
  // Stockwerke: höchstens MAX_FLOORS pro gebautem Haus
  return u.id === 'floors' ? Math.min(cap, MAX_FLOORS * (s.upgrades.house || 0)) : cap;
}
/** Runde 16 (Wunsch der Person): Krümel brauchen Betten. So viele „Mehr Krümel“ gehen ohne Haus (= Krümel fürs Dorf). */
export const FREE_KRUMEL = 8;
/** Betten im Dorf: je Haus 2 + Stockbetten + Haus-Ausbau, dazu Stockwerke. */
export function bedCount(s: GameState): number {
  const L = (id: string) => s.upgrades[id] || 0;
  return L('house') * (2 + L('beds') + 2 * L('houselvl')) + BEDS_PER_FLOOR * floorsBuilt(L);
}
/** Runde 47: Schlafmatten im Schacht. In diesen Tiefen (Rekord in m) kommt je ein Platz dazu, damit die Zeit bis zum Dorf nicht stillsteht. */
export const SLEEP_MATS = [14, 20, 26];
export const sleepMats = (s: GameState) => SLEEP_MATS.filter(d => (s.totals?.maxDepth || 0) >= d).length;
/** Tiefe der nächsten Schlafmatte (0 = alle gefunden). */
export const nextSleepMat = (s: GameState) => SLEEP_MATS[sleepMats(s)] ?? 0;
/** Höchstzahl „Mehr Krümel“: freie Plätze, Schlafmatten und Betten. */
export const krumelBedCap = (s: GameState) => FREE_KRUMEL + sleepMats(s) + bedCount(s);
/** Steht „Mehr Krümel“ gerade an der Betten-Grenze (und nicht an einer anderen)? */
export function bedLimited(s: GameState): boolean {
  const u = UPGRADE_BY_ID.more;
  return !!u && (s.upgrades.more || 0) >= krumelBedCap(s) && hardMax(s, u) === krumelBedCap(s);
}
/** Echte Höchststufe (nicht die weiche Tiefen-Grenze): max des Upgrades, bei Stockwerken je Haus. */
export function hardMax(s: GameState, u: UpgradeDef): number {
  // Ausbau-Stufen (Runde 6): die Höchststufe wächst mit dem Spieler-Level (data/shop.ts)
  let max = Math.min(u.max ?? Infinity, tierCap(s, u.id));
  // Runde 8: Lauf-Herausforderung "Kleiner Trupp" deckelt die normalen Krümel
  if (u.id === 'more') {
    const cap = activeChallenge(s)?.krumelCap; if (cap !== undefined) max = Math.min(max, cap);
    max = Math.min(max, krumelBedCap(s)); // Runde 16: Krümel brauchen Betten
  }
  return u.id === 'floors' ? Math.min(max, MAX_FLOORS * (s.upgrades.house || 0)) : max;
}

/** Kosten-Faktor für alle Erz-Upgrades (Kern-Rabatt). */
/** Preis-Faktor: Kern-Baum, und mit Upgrade auch der Rabatt der zuständigen Automatik (Runde 8). */
export function costMult(s: GameState, u?: UpgradeDef): number {
  return kernStats(s).costMult * (u ? autoDiscount(s, u.group) * levelPrice(s, u) : 1);
}
/**
 * Runde 9 (Wunsch der Person: "immer noch zu viele Upgrades am Anfang"): Im ersten Lauf kostet ein Upgrade mehr,
 * je später es im Laden erscheint (×SHOP_PRICE_GROWTH je Spieler-Level). Vorher waren späte Upgrades beim
 * Erscheinen spottbillig, und man kaufte nach einem Level-Up zwanzig Stück in einer Minute.
 * Nach dem ersten Kernbruch fällt der Aufschlag weg (Kern-Läufe sind fein abgestimmt und sollen flott starten).
 */
export const SHOP_PRICE_GROWTH = 1.5;
export function levelPrice(s: GameState, u: UpgradeDef): number {
  if ((s.kern?.count || 0) > 0) return 1;
  return Math.pow(SHOP_PRICE_GROWTH, Math.max(0, shopLevel(u.id) - 1));
}

/** Kosten der Stufe lvl+1. Stufen unter memLvl (Erinnerung an frühere Läufe) kosten nur MEMORY_COST. */
export function upgradeCost(u: UpgradeDef, lvl: number, mult = 1, memLvl = 0): number {
  return Math.ceil(u.baseCost * Math.pow(u.growth, lvl) * mult * (lvl < memLvl ? MEMORY_COST : 1));
}
/** Erinnerungs-Stufe eines Upgrades (aus früheren Läufen). */
export function memOf(s: GameState, u: UpgradeDef): number {
  return memoryLevel(s, u.id);
}

/**
 * Weiche Tiefen-Grenze (Balancing Runde 3): über der Tiefen-Stufe kann man weiter kaufen, aber jede Stufe
 * darüber kostet ×OVERCAP extra. So gibt es nie eine harte Wand, an der man nichts mehr kaufen kann,
 * und tieferes Graben bleibt trotzdem der günstige Weg.
 */
export const OVERCAP = Number((globalThis as { SIM_OVERCAP?: number }).SIM_OVERCAP) || 1000;
export function levelCost(u: UpgradeDef, lvl: number, mult = 1, cap = Infinity, memLvl = 0): number {
  const c = upgradeCost(u, lvl, mult, memLvl);
  // Runde 5: über der Tiefen-Grenze kostet die erste Stufe ×OVERCAP, jede weitere zusätzlich ×Preis-Wachstum²
  // (Wachstum quadriert = halbe Wirkung pro Erz). So gibt es nie eine harte Wand (Bot: Wand bei 99 m),
  // aber das viele Erz im Mid Game kauft auch nicht alles weit über die Grenze (vorher Schaden ×20.000 in 6 Min).
  if (lvl < cap) return c;
  return c * OVERCAP * Math.pow(u.growth, 2 * (lvl - cap));
}
/** Liegt Stufe lvl über der Tiefen-Grenze? */
export function isOverCap(lvl: number, cap: number) { return lvl >= cap; }

/** Wie viele Stufen man sich mit `ore` leisten kann (höchstens `want`, 0 = so viele wie möglich) und was sie kosten. cap = Tiefen-Stufe (weich), max = echte Höchststufe. */
export function bulkCost(u: UpgradeDef, lvl: number, ore: number, want: number, mult = 1, cap = Infinity, memLvl = 0, max = u.max ?? Infinity): { n: number; cost: number } {
  let n = 0;
  let cost = 0;
  const limit = want > 0 ? want : 1000;
  while (n < limit && lvl + n < max) {
    const c = levelCost(u, lvl + n, mult, cap, memLvl);
    if (want === 0 && cost + c > ore) break;
    cost += c;
    n++;
  }
  return { n, cost };
}

/** Sichtbar in der Upgrade-Leiste? */
export function isVisible(s: GameState, u: UpgradeDef): boolean {
  if (!slimUpgrade(u.id)) return false;
  return (!u.needCard || (s.cards[u.needCard] || 0) > 0) && (s.totals.ore >= u.unlockOre || (s.upgrades[u.id] || 0) > 0) && (!u.needDepth || (s.run?.maxDepth || 0) >= u.needDepth || (s.upgrades[u.id] || 0) > 0) && buildUnlocked(u.id, s)
    && groupUnlocked(s, u.group)
    && autoVisible(s, u)
    && (playerLevel(s) >= shopLevel(u.id) || (s.upgrades[u.id] || 0) > 0);
}

/** Runde 9: Automatik-Schalter und -Ausbau Stück für Stück (eigene Freischaltung, Schalter vorher gekauft, nicht schon dauerhaft). */
function autoVisible(s: GameState, u: UpgradeDef): boolean {
  if (u.needUnlock && !isUnlocked(s, u.needUnlock)) return false;
  if (u.needUp && !(s.upgrades[u.needUp] || 0)) return false;
  if (u.needCamp && !s.exp?.campBuilt && !(s.upgrades[u.id] || 0)) return false;
  if (u.needAnyAuto && !anyBuyerActive(s)) return false;
  // Runde 45: Kauf-Schalter gibt es nur im ersten Lauf, danach bringt jeder Kernbruch eine Automatik für immer
  if (u.autoOf && u.autoOf !== 'trichter' && !(s.upgrades[u.id] || 0) && (s.kern?.count || 0) > 0) return false;
  return true;
}

/** Kauft die günstigste sichtbare Stufe, wenn genug Erz da ist (Vorarbeiter, Simulation). Gibt die ID zurück. */
export function buyCheapest(s: GameState, share = 1): string | null {
  return buyCheapestIn(s, undefined, share);
}
/** Wie buyCheapest, aber nur in diesen Gruppen (Lauf-Automatiken). Ohne Gruppen: alle. */
/** Wunsch der Person: Auto-Käufe nutzen nur diesen Anteil des Erzes (Rest bleibt für eigene Käufe). */
/** Runde 43: `ok` filtert Upgrades aus (Automatik-Regeln in data/autobuy.ts), `need` = so viel Mal den Preis muss man haben. */
export function buyCheapestIn(s: GameState, groups?: readonly string[], share = 1, ok?: (u: UpgradeDef) => boolean, need = 1): string | null {
  let best: UpgradeDef | null = null, bc = Infinity;
  for (const u of UPGRADES) {
    if (groups && !groups.includes(u.group)) continue;
    if (ok && !ok(u)) continue;
    if (!isVisible(s, u)) continue;
    const lvl = s.upgrades[u.id] || 0;
    if (lvl >= hardMax(s, u)) continue;
    if (!hasMatsFor(s, u.id)) continue; // Runde 12: Gebäude brauchen Baumaterial (Runde 36: ohne das der Spar-Ziele)
    const c = levelCost(u, lvl, costMult(s, u), capOf(s, u), memOf(s, u));
    if (c < bc) { bc = c; best = u; }
  }
  // Runde 33 (Wunsch der Person): Erz fürs Spar-Ziel ist zurückgelegt, Auto-Käufe brechen es nicht an
  if (!best || bc * need > goalBudget(s, best.id) * share) return null;
  payMats(s, best.id);
  s.ore -= bc;
  s.upgrades[best.id] = (s.upgrades[best.id] || 0) + 1;
  return best.id;
}

// ---------------- Spar-Ziele (Runde 33/36, Wunsch der Person) ----------------
// Bis zu MAX_GOALS Upgrades lassen sich anpinnen, in einer Reihenfolge. Erz bis zum Preis ihrer nächsten Stufe
// und das Baumaterial dafür (Stein, Holz …) sind zurückgelegt: andere Käufe (von Hand, Vorarbeiter,
// Lauf-Automatiken, Glücksautomat, Klebefallen) dürfen nur den Rest ausgeben. Ein Ziel darf alles nehmen, was
// nicht für die Ziele vor ihm zurückgelegt ist. Ohne Ziel ändert sich nichts (der Bot setzt nie eins).

/** So viele Spar-Ziele gleichzeitig. */
export const MAX_GOALS = 3;

/** Die angepinnten Upgrades in ihrer Reihenfolge, nur die mit einer nächsten Stufe. */
export function goalList(s: GameState): UpgradeDef[] {
  const out: UpgradeDef[] = [];
  for (const id of s.saveGoals ?? []) {
    const u = UPGRADE_BY_ID[id];
    if (u && isVisible(s, u) && (s.upgrades[id] || 0) < hardMax(s, u) && !out.includes(u)) out.push(u);
  }
  return out;
}
/** Erstes Spar-Ziel (oder null). */
export function goalDef(s: GameState): UpgradeDef | null { return goalList(s)[0] ?? null; }
/** Preis der nächsten Stufe eines Upgrades. */
export function nextLevelCost(s: GameState, u: UpgradeDef): number {
  return levelCost(u, s.upgrades[u.id] || 0, costMult(s, u), capOf(s, u), memOf(s, u));
}
/** Preis der nächsten Stufe des ersten Spar-Ziels (Infinity ohne Ziel). */
export function goalCost(s: GameState): number {
  const u = goalDef(s);
  return u ? nextLevelCost(s, u) : Infinity;
}
/** Stelle des Upgrades in der Ziel-Liste (alle gültigen Ziele zählen, sonst -1). */
function goalIndex(s: GameState, id?: string): number {
  return id === undefined ? -1 : goalList(s).findIndex(u => u.id === id);
}
/** Erz, das für die Ziele vor Stelle `upto` (bzw. alle, -1) zurückgelegt ist (ohne Deckel durch s.ore). */
function heldFor(s: GameState, upto: number): number {
  const l = goalList(s), n = upto < 0 ? l.length : upto;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += nextLevelCost(s, l[i]);
  return sum;
}
/** So viel Erz ist gerade für alle Spar-Ziele zurückgelegt. */
export function reservedOre(s: GameState): number {
  return Math.max(0, Math.min(s.ore, heldFor(s, -1)));
}
/** So viel Erz darf für dieses Upgrade ausgegeben werden (Ziel: alles außer den Zielen davor; sonst nur der Rest). */
export function goalBudget(s: GameState, id?: string): number {
  return Math.max(0, s.ore - heldFor(s, goalIndex(s, id)));
}
/** So viel Erz darf für alles andere ausgegeben werden. */
export function spendableOre(s: GameState): number { return goalBudget(s); }
/** Darf ein Kauf über `cost` Erz für dieses Upgrade (id) gerade passieren, ohne ein Spar-Ziel anzubrechen? */
export function canSpend(s: GameState, cost: number, id?: string): boolean {
  return cost <= goalBudget(s, id);
}
/** Für die Ziele vor Stelle `upto` (bzw. alle) zurückgelegtes Material. */
export function heldMats(s: GameState, upto = -1): Partial<Record<Mat, number>> {
  const l = goalList(s), n = upto < 0 ? l.length : upto;
  const out: Partial<Record<Mat, number>> = {};
  for (let i = 0; i < n; i++) for (const [m, k] of Object.entries(matCost(s, l[i].id)) as [Mat, number][]) out[m] = (out[m] || 0) + k;
  return out;
}
/** So viel von einem Material darf frei ausgegeben werden (ohne das für Spar-Ziele zurückgelegte). */
export function freeMat(s: GameState, m: Mat): number {
  return Math.max(0, (s.mats[m] || 0) - (heldMats(s)[m] || 0));
}
/** Wie hasMats, aber Material der Spar-Ziele (davor) bleibt liegen. */
export function hasMatsFor(s: GameState, id: string): boolean {
  const need = matCost(s, id) as Partial<Record<Mat, number>>;
  const keys = Object.keys(need) as Mat[];
  if (!keys.length) return true;
  const held = heldMats(s, goalIndex(s, id));
  for (const m of keys) if ((s.mats[m] || 0) - (held[m] || 0) < (need[m] || 0)) return false;
  return true;
}
/** Ist dieses Ziel erreicht (genug Erz und Material, ohne die Ziele davor anzubrechen)? */
export function goalReadyFor(s: GameState, u: UpgradeDef): boolean {
  return nextLevelCost(s, u) <= goalBudget(s, u.id) && hasMatsFor(s, u.id);
}
/** Ist das erste Spar-Ziel erreicht? */
export function goalReady(s: GameState): boolean {
  const u = goalDef(s);
  return !!u && goalReadyFor(s, u);
}
