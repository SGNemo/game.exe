// Dorf: neue Gebäude mit eigener Funktion und ihre Upgrades.
// Die Zahlen sind ein erster Vorschlag; Feinschliff macht das Balancing.
import { fmt, pct } from '../format';
import type { GameState } from '../state';
import type { UpgradeDef } from './upgrades';
import { GOLD_STEPS, radCap, radMin, SEG_LOOK } from './wheel';
import { foersterMult, holzRate, SAEGEWERK_DEPTH, sprengMult, steinRate, STEINBRUCH_DEPTH } from './werkhof';

const x = (v: number) => '×' + fmt(v);

/** Ausbaustufen der Häuser (Upgrade „Häuser ausbauen“); Runde 10: zwei neue Stufen, jede sieht man am Haus. */
export const HOUSE_TIERS = ['Hütten', 'Häuschen mit Dachboden', 'Fachwerkhäuser', 'Villen', 'Herrenhäuser', 'Schlösschen'];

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
  { id: 'houselvl', name: 'Häuser ausbauen', group: 'Dorf', baseCost: 2000, growth: 7, max: HOUSE_TIERS.length - 1, unlockOre: 1200,
    effect: l => `${HOUSE_TIERS[l]}: +${2 * l} Betten je Haus, Schlaf ${pct(1 - Math.pow(0.9, l))} kürzer` },
  { id: 'library', name: 'Bibliothek', group: 'Dorf', baseCost: 3000, growth: 3.2, max: 10, unlockOre: 1800,
    effect: l => `Fundstücke ${x(1 + 0.25 * l)} häufiger` },
  { id: 'windmill', name: 'Windmühle', group: 'Dorf', baseCost: 5000, growth: 7, max: 8, unlockOre: 3500,
    effect: l => `+${pct(0.01 * l)} Erz je Haus im Dorf` },
  { id: 'bank', name: 'Schatzkammer', group: 'Dorf', baseCost: 12000, growth: 4, max: 8, unlockOre: 8000,
    effect: l => `alle 60 s Zinsen: ${pct(0.01 * l)} deines Erzes (höchstens ${fmt(30 * l)} s Ertrag)` },
  { id: 'cardshop', name: 'Kartenladen', group: 'Dorf', baseCost: 20000, growth: 4.5, max: 8, unlockOre: 15000,
    effect: l => `alle ${fmt(cardshopMin(l))} min ein Gratis-Pack` },
  { id: 'observatory', name: 'Sternwarte', group: 'Dorf', baseCost: 40000, growth: 5, max: 6, unlockOre: 30000,
    effect: l => `Shiny-Krümel ${x(1 + 0.5 * l)} häufiger` },
  // Runde 10: späte Anlaufstellen, das Dorf wächst weiter
  { id: 'greenhouse', name: 'Gewächshaus', group: 'Dorf', baseCost: 15000, growth: 4.5, max: 6, unlockOre: 10000,
    effect: l => `Dorffeste ${pct(GH_POWER * l)} stärker und ${pct(1 - ghGap(l))} öfter` },
  { id: 'wishwell', name: 'Wunschbrunnen', group: 'Dorf', baseCost: 30000, growth: 4.5, max: 8, unlockOre: 20000,
    effect: l => `alle ${fmt(wishMin(l))} min ein Münzwurf: Erz, Kugel-Regen, Splitter oder ein Pack` },
  { id: 'townhall', name: 'Rathaus', group: 'Dorf', baseCost: 80000, growth: 5, max: 5, unlockOre: 50000,
    effect: l => `Bäckerei, Glocke, Zinsen, Kartenladen, Brunnen und Glücksrad ${pct(TOWN_SPEED * l)} schneller` },
  // Runde 15: Glücksrad (Mid). Stufe = schneller aufladen und größere Gewinne; zwei kleine Upgrades im Gebäude.
  { id: 'gluecksrad', name: 'Glücksrad', group: 'Dorf', baseCost: 20000, growth: 4.5, max: 8, unlockOre: 15000,
    effect: l => `alle ${fmt(radMin(l))} min eine Drehung · Gewinne wachsen mit der Stufe` },
  // Runde 34 (Wunsch der Person: Stein ist schwer zu bekommen): Werke, die von selbst Baumaterial machen
  { id: 'steinbruch', name: 'Steinbruch', group: 'Dorf', baseCost: 30000, growth: 3, max: 10, unlockOre: 20000,
    effect: l => `${fmt(steinRate(l))} Stein pro Minute, auch wenn du weg bist` },
  { id: 'saegewerk', name: 'Sägewerk', group: 'Dorf', baseCost: 40000, growth: 3, max: 10, unlockOre: 25000,
    effect: l => `${fmt(holzRate(l))} Holz pro Minute, auch wenn du weg bist` },
];

/** Runde 34: kleine Upgrades in Steinbruch und Sägewerk (Gruppe Bauen, wandern ins Werk, sobald es steht). */
export const WERK_UPGRADES: UpgradeDef[] = [
  { id: 'steinmetz', name: 'Steinmetz', group: 'Bauen', baseCost: 60000, growth: 4, max: 4, unlockOre: 40000,
    effect: l => `Stein beim Abbau ${x(sprengMult(l))} so oft` },
  { id: 'foerster', name: 'Förster', group: 'Bauen', baseCost: 80000, growth: 4, max: 4, unlockOre: 50000,
    effect: l => `Bäume wachsen ${pct(1 - foersterMult(l))} schneller nach` },
];


/** Runde 15: kleine Upgrades im Glücksrad (Gruppe Glücksspiel, stehen im Gebäude). */
export const WHEEL_UPGRADES: UpgradeDef[] = [
  { id: 'radspeicher', name: 'Dreh-Speicher', group: 'Glücksspiel', baseCost: 40000, growth: 5, max: 4, unlockOre: 30000,
    effect: l => `bis zu ${radCap(l)} Drehungen aufheben, dann dreht ein Bewohner` },
  { id: 'radgold', name: 'Goldene Felder', group: 'Glücksspiel', baseCost: 60000, growth: 6, max: GOLD_STEPS.length, unlockOre: 40000,
    effect: l => l ? `neue Felder: ${GOLD_STEPS.slice(0, l).map(g => SEG_LOOK[g[1]].name).join(', ')}` : 'ein einfaches Feld wird besser' },
];

/** Gewächshaus: Fest-Schub stärker (nur der Bonus-Anteil) und kürzere Pausen zwischen Festen. */
export const GH_POWER = 0.05;
export const ghGap = (l: number) => 1 - 0.04 * l;
/** Wunschbrunnen: Minuten zwischen zwei Münzwürfen. */
export const wishMin = (l: number) => Math.max(8, 20 - 1.5 * (l - 1));
/** Rathaus: alle Dorf-Zeitgeber so viel schneller je Stufe. */
export const TOWN_SPEED = 0.08;

/** Was der Wunschbrunnen bringt: r = Zufall 0..1. Erz in Sekunden Erz-Rate (Bonus), Kugeln in Sekunden Erz-Rate Wert. */
export type Wish = { kind: 'ore'; sec: number } | { kind: 'rain'; balls: number; sec: number } | { kind: 'shards'; n: number } | { kind: 'pack' };
export function wishRoll(r: number, l: number): Wish {
  if (r < 0.05) return { kind: 'pack' };
  if (r < 0.2) return { kind: 'shards', n: 2 + Math.floor(l / 2) };
  if (r < 0.45) return { kind: 'rain', balls: 20 + 3 * l, sec: 30 + 5 * l };
  return { kind: 'ore', sec: 30 + 6 * l };
}

export const bakeryEvery = (l: number) => 120 * Math.pow(0.9, Math.max(0, l - 1));
export const bakeryDur = (l: number) => 8 + 2 * l;
export const bellEvery = (l: number) => 60 * Math.pow(0.9, Math.max(0, l - 1));
export const bellMult = (l: number) => 1.5 + 0.25 * l;
export const cardshopMin = (l: number) => Math.max(8, 30 - 2 * (l - 1));

/** Alle Gebäude mit Funktion (Stufe > 0 = steht im Dorf). */
export const BUILDINGS = ['campfire', 'tavern', 'well', 'smithy', 'stall', 'lanterns', 'storehouse', 'bakery', 'belltower', 'library', 'windmill', 'bank', 'cardshop', 'observatory', 'greenhouse', 'wishwell', 'townhall', 'gluecksrad', 'steinbruch', 'saegewerk'];

/**
 * Reihenfolge im Dorf: von innen (am Schacht) nach außen, abwechselnd links und rechts.
 * Häuser stehen zwischen den Gebäuden; gebaute Dinge rücken zusammen, das Dorf wächst nach außen.
 */
export const SLOTS = [
  'house', 'campfire', 'house', 'tavern', 'house', 'well', 'house', 'bakery', 'house', 'smithy',
  'house', 'stall', 'house', 'storehouse', 'house', 'belltower', 'house', 'library', 'house', 'windmill',
  'house', 'bank', 'house', 'cardshop', 'house', 'gluecksrad', 'observatory', 'house', 'greenhouse', 'house', 'wishwell', 'steinbruch',
  'house', 'townhall', 'saegewerk', 'house', 'house', 'house', 'house', 'house', 'house', 'house', 'house',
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
  /** Runde 10: Bank-Takt (s), Wunschbrunnen (min), Fest-Stärke (×Bonus-Anteil) und Fest-Pausen (×) */
  bankEvery: number;
  wishEveryMin: number;
  festPower: number;
  festGapMult: number;
}

export function villageStats(L: (id: string) => number): VillageStats {
  const tm = 1 + TOWN_SPEED * L('townhall');
  return {
    bedsPerHouse: 2 * L('houselvl'),
    sleepMult: Math.pow(0.9, L('houselvl')),
    treasureMult: 1 + 0.25 * L('library'),
    storeMult: 1 + 0.5 * L('storehouse'),
    offlineH: L('storehouse'),
    oreMult: 1 + 0.01 * L('windmill') * L('house'),
    shinyMult: 1 + 0.5 * L('observatory'),
    torchBonus: 0.03 * L('lanterns'),
    rushEvery: L('bakery') ? bakeryEvery(L('bakery')) / tm : 0, rushDur: bakeryDur(L('bakery')),
    bellEvery: L('belltower') ? bellEvery(L('belltower')) / tm : 0, bellMult: bellMult(L('belltower')),
    bankPct: 0.01 * L('bank'), bankCapSec: 30 * L('bank'),
    packEveryMin: L('cardshop') ? cardshopMin(L('cardshop')) / tm : 0,
    bankEvery: 60 / tm,
    wishEveryMin: L('wishwell') ? wishMin(L('wishwell')) / tm : 0,
    festPower: 1 + GH_POWER * L('greenhouse'),
    festGapMult: ghGap(L('greenhouse')),
  };
}

// ---------------- Häuser: Stil und Stockwerke ----------------
/**
 * Haus-Stile (Sprites aus house_parts): a, b, c Ziegel-Laden, d Fachwerk, e Pilzhaus, f Steinhaus,
 * g Holzhütte mit Strohdach, h Türmchenhaus mit Zwiebeldach (Runde 6).
 */
export const HOUSE_STYLES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
/** Runde 10: Namen der Stile für die Wahl per Klick. */
export const HOUSE_STYLE_NAMES = ['Giebelhaus', 'Stadthaus', 'Ziegelhaus', 'Fachwerkhaus', 'Pilzhaus', 'Steinhaus', 'Holzhütte', 'Türmchenhaus'];
/** So viele Stockwerke kann ein Haus zusätzlich zum Erdgeschoss bekommen. */
export const MAX_FLOORS = 4;
/** Betten pro Stockwerk. */
export const BEDS_PER_FLOOR = 2;

function mix(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Die sechs alten Stile, nie zwei gleiche nebeneinander (Nachbarn im Dorf sind i-2 und i+2). */
function baseStyle(i: number): number {
  const n = 6;
  let st = mix(i, 77) % n;
  if (i >= 2 && st === baseStyle(i - 2)) st = (st + 1 + (mix(i, 5) % (n - 1))) % n;
  return st;
}

/**
 * Stil von Haus i: zufällig, aber nie zwei gleiche nebeneinander.
 * Runde 6: etwa jedes vierte Haus (nicht die ersten beiden) wird eine Holzhütte oder ein Türmchenhaus;
 * die übrigen Häuser behalten ihren alten Stil.
 */
export function houseStyle(i: number): number {
  const b = baseStyle(i);
  if (i < 2 || mix(i, 91) % 4) return b;
  let st = 6 + (mix(i, 13) % 2);
  if (st === houseStyle(i - 2)) st = 13 - st;
  return st;
}

/**
 * Runde 35 (Wunsch der Person: kontrollierte Zufälligkeit statt „alles gemischt“): je Biom eine kleine, passende
 * Auswahl an Haus-Stilen (Indizes in `HOUSE_STYLES`). Selbst gewählte Stile bleiben (siehe `village.styleOf`).
 * 0 Giebel, 1 Stadt, 2 Ziegel, 3 Fachwerk, 4 Pilz, 5 Stein, 6 Holzhütte, 7 Türmchen.
 */
export const BIOME_HOUSE_STYLES: Record<string, number[]> = {
  tal: [0, 3, 6, 4],
  herbst: [3, 6, 4, 0],
  winter: [6, 5, 0],
  wueste: [5, 2, 7],
  kueste: [1, 0, 7, 5],
  kristall: [7, 4, 1],
};

/** Stil von Haus i im Biom: aus der Biom-Auswahl, nie zwei gleiche nebeneinander (Nachbarn i-2, i+2). */
export function houseStyleIn(i: number, biome: string | undefined): number {
  const set = biome ? BIOME_HOUSE_STYLES[biome] : undefined;
  if (!set || set.length < 2) return houseStyle(i);
  // das erste Haus immer im Leit-Stil, danach gewichtet (Leit-Stil öfter)
  const w = set.map((_, k) => (k === 0 ? 3 : k === set.length - 1 ? 1 : 2));
  const pickAt = (j: number): number => {
    let p = mix(j, 141) % w.reduce((a, b) => a + b, 0);
    let k = 0; while (p >= w[k]) p -= w[k++];
    return k;
  };
  if (i < 0) return set[0];
  let k = i === 0 ? 0 : pickAt(i);
  if (i >= 2 && set[k] === houseStyleIn(i - 2, biome)) k = (k + 1 + (mix(i, 142) % (set.length - 1))) % set.length;
  return set[k];
}

/**
 * Verteilt `floors` Stockwerke auf `houses` Häuser: grob reihum, aber mit Zufall pro Haus,
 * damit die Dachlinie abwechslungsreich ist (Unterschied meist 1-2 Stockwerke).
 * Das k-te Stockwerk von Haus i kommt an die Reihe bei k + Zufall(i, k) * 1.5.
 */
export function houseFloors(houses: number, floors: number): number[] {
  const out = new Array(houses).fill(0);
  if (houses <= 0 || floors <= 0) return out;
  const order: [number, number][] = [];
  for (let i = 0; i < houses; i++) for (let k = 0; k < MAX_FLOORS; k++) order.push([k + ((mix(i, k + 1) % 1000) / 1000) * 1.5, i]);
  order.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (let n = 0; n < Math.min(floors, order.length); n++) out[order[n][1]]++;
  return out;
}

/** Wie viele Stockwerke wirklich stehen (mehr geht erst mit mehr Häusern). */
export function floorsBuilt(L: (id: string) => number): number {
  return Math.min(L('floors'), MAX_FLOORS * L('house'));
}

/** Upgrade „Stockwerk aufsetzen“: jedes Haus wächst in die Höhe, jedes Stockwerk = mehr Betten. */
export const FLOOR_UPGRADE: UpgradeDef = {
  id: 'floors', name: 'Stockwerk aufsetzen', group: 'Dorf', baseCost: 300, growth: 1.5, max: MAX_FLOORS * 24, unlockOre: 0, depthStep: 1,
  effect: l => `${l} Stockwerk${l === 1 ? '' : 'e'} im Dorf · +${BEDS_PER_FLOOR * l} Betten (bis ${MAX_FLOORS} pro Haus)`,
};

// ---------------- Baupläne: Gebäude müssen erst freigeschaltet werden ----------------
export interface BuildReq { text: string; ok: (s: GameState) => boolean }
const lv = (s: GameState, id: string) => s.upgrades[id] || 0;
const depth = (s: GameState) => s.run?.maxDepth || 0;
/** Runde 34: Rekordtiefe über alle Läufe (Werke bleiben nach dem Kernbruch gleich früh baubar). */
const maxDepth = (s: GameState) => s.totals?.maxDepth || 0;
const relics = (s: GameState) => Object.values(s.relics || {}).reduce((a, b) => a + b, 0);

/**
 * Bedingungen, bevor ein Gebäude im Dorf gebaut werden kann. Vorher steht dort nur ein Bauplatz mit Schloss.
 * Reihenfolge grob: erst Häuser und Lagerfeuer, dann Tiefe, Funde und Packs.
 */
export const BUILD_REQ: Record<string, BuildReq> = {
  floors: { text: '2 Häuser', ok: s => lv(s, 'house') >= 2 },
  campfire: { text: '2 Häuser', ok: s => lv(s, 'house') >= 2 },
  well: { text: '8 m tief graben', ok: s => depth(s) >= 8 },
  tavern: { text: 'Lagerfeuer und 4 Häuser', ok: s => lv(s, 'campfire') >= 1 && lv(s, 'house') >= 4 },
  beds: { text: 'Taverne', ok: s => lv(s, 'tavern') >= 1 },
  lanterns: { text: 'Lagerfeuer Stufe 2', ok: s => lv(s, 'campfire') >= 2 },
  stall: { text: 'erste Ebene geschafft', ok: s => (s.run?.layers || 0) >= 1 },
  bakery: { text: 'Taverne und 6 Häuser', ok: s => lv(s, 'tavern') >= 1 && lv(s, 'house') >= 6 },
  smithy: { text: '20 m tief graben', ok: s => depth(s) >= 20 },
  storehouse: { text: '1000 Kugeln eingeworfen', ok: s => (s.totals.balls || 0) >= 1000 },
  houselvl: { text: '8 Stockwerke', ok: s => lv(s, 'floors') >= 8 },
  belltower: { text: '10 Häuser', ok: s => lv(s, 'house') >= 10 },
  library: { text: 'ein Fundstück gefunden', ok: s => relics(s) >= 1 },
  windmill: { text: 'Bäckerei und 12 Häuser', ok: s => lv(s, 'bakery') >= 1 && lv(s, 'house') >= 12 },
  bank: { text: '40 m tief graben', ok: s => depth(s) >= 40 },
  cardshop: { text: '10 Packs geöffnet', ok: s => (s.packsOpened || 0) >= 10 },
  observatory: { text: 'einen Shiny-Krümel gesehen', ok: s => (s.totals.shinies || 0) >= 1 },
  greenhouse: { text: '3 Dorffeste gefeiert', ok: s => (s.village.fests || 0) >= 3 },
  wishwell: { text: 'Brunnen Stufe 4 und 60 m tief', ok: s => lv(s, 'well') >= 4 && depth(s) >= 60 },
  townhall: { text: '18 Häuser und Glockenturm', ok: s => lv(s, 'house') >= 18 && lv(s, 'belltower') >= 1 },
  gluecksrad: { text: '50 m tief und Taverne Stufe 3', ok: s => depth(s) >= 50 && lv(s, 'tavern') >= 3 },
  radspeicher: { text: 'Glücksrad', ok: s => lv(s, 'gluecksrad') >= 1 },
  radgold: { text: 'Glücksrad', ok: s => lv(s, 'gluecksrad') >= 1 },
  steinbruch: { text: `${STEINBRUCH_DEPTH} m tief graben`, ok: s => depth(s) >= STEINBRUCH_DEPTH || maxDepth(s) >= STEINBRUCH_DEPTH },
  saegewerk: { text: `Steinbruch und ${SAEGEWERK_DEPTH} m tief`, ok: s => lv(s, 'steinbruch') >= 1 && (depth(s) >= SAEGEWERK_DEPTH || maxDepth(s) >= SAEGEWERK_DEPTH) },
  steinmetz: { text: 'Steinbruch', ok: s => lv(s, 'steinbruch') >= 1 },
  foerster: { text: 'Sägewerk', ok: s => lv(s, 'saegewerk') >= 1 },
};

/** Darf dieses Upgrade/Gebäude schon gekauft werden? (ohne Bauplan-Regel immer ja; Gekauftes bleibt) */
export function buildUnlocked(id: string, s: GameState): boolean {
  const r = BUILD_REQ[id];
  return !r || lv(s, id) > 0 || r.ok(s);
}
