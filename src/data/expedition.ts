// Expedition in den Untergrund: Seitenstollen hinter Schluchten, Hängebrücken aus knappen Materialien,
// Schatz-Scanner für versteckte Fundstellen und ein Förderkorb (Aufzug) im Hauptschacht.
// Alle Upgrades mit Höchststufe (Balancing-Regel: keine unbegrenzten Multiplikatoren).
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';
import { CAMP_UP } from './camp';

export const EXPEDITION_UPGRADES: UpgradeDef[] = [
  { id: 'seitenstollen', name: 'Seitenstollen', group: 'Expedition', baseCost: 2500, growth: 4, max: 4, unlockOre: 1200,
    effect: l => l ? `Ab der nächsten Ebene: links und rechts je ${wingCols(l) - CHASM_W} Spalten hinter einer Schlucht · Loot dort ${'×' + fmt(wingLoot(l))}` : 'Links und rechts neue Stollen hinter einer Schlucht (Brücke nötig)' },
  { id: 'brueckentrupp', name: 'Brücken-Trupp', group: 'Expedition', baseCost: 4000, growth: 3, max: 6, unlockOre: 2500,
    effect: l => `Hängebrücken ${pct(1 - bridgeCostMult(l))} billiger und ${pct(1 - bridgeTimeMult(l))} schneller gebaut` },
  { id: 'scanner', name: 'Schatz-Scanner', group: 'Expedition', baseCost: 1800, growth: 3, max: 6, unlockOre: 900,
    effect: l => l ? `Scan alle ${Math.round(scanEvery(l))} s, Reichweite ${scanRange(l)} Blöcke · geortete Fundstellen ×${FOUND_MULT}` : 'Ortet versteckte Fundstellen (Zahnräder, Bonus-Erz)' },
  { id: 'foerderkorb', name: 'Förderkorb', group: 'Expedition', baseCost: 3000, growth: 3.2, max: 6, unlockOre: 1500,
    effect: l => l ? `Aufzug im Hauptschacht (Bau: ${LIFT_WOOD} Holz + ${LIFT_COGS} Zahnräder): Krümel fahren ${'×' + fmt(liftMult(l))} so schnell hoch und runter` : 'Ein Aufzug im Hauptschacht, der mit dem Schacht nach unten wächst' },
  // Runde 6: Expedition 2
  { id: 'sicherung', name: 'Pumpen & Lüfter', group: 'Expedition', baseCost: 3500, growth: 3, max: 5, unlockOre: 2500,
    effect: l => `Wasser- und Gastaschen ${pct(1 - secureCostMult(l))} billiger und ${pct(1 - secureTimeMult(l))} schneller gesichert · Belohnung ${'×' + fmt(pocketReward(l))}` },
  { id: 'kartograf', name: 'Expeditions-Karte', group: 'Expedition', baseCost: 5000, growth: 3.5, max: 3, unlockOre: 3000, needDepth: 38,
    effect: l => l ? `${pct(goalChance(l))} Chance je Ebene auf ein Expeditions-Ziel im Seitenstollen (Ruinen, Kristallhöhle …)` : 'Seitenstollen verstecken besondere Ziele: Ruinen, Kristallhöhlen, Pilzgrotten' },
  { id: 'basislager', name: 'Basislager', group: 'Expedition', baseCost: 6000, growth: 3, max: 4, unlockOre: 4000, needDepth: 40,
    effect: l => l ? `Zelte unten im Schacht: Platz für ${pct(campShare(l))} der Dorf-Betten, ${pct(1 - campRest(l))} schneller ausgeschlafen${l === 1 ? ` (Bau: ${CAMP_WOOD} Holz + ${CAMP_COGS} Zahnräder)` : ''}` : 'Zelte unten im Schacht: müde Krümel schlafen gleich dort statt im Dorf' },
  { id: 'seilbahn', name: 'Seilbahn', group: 'Expedition', baseCost: 9000, growth: 3.2, max: 4, unlockOre: 8000, needDepth: 45,
    effect: l => l ? `Gondel zwischen den Stollen (Bau: ${CABLE_WOOD} Holz + ${CABLE_COGS} Zahnräder + ${CABLE_CRYSTAL} Leuchtkristalle): Krümel queren ${'×' + fmt(cableMult(l))} so schnell · Loot in Seitenstollen ${'×' + fmt(cableLoot(l))}` : 'Eine Gondel über dem Feld verbindet die Seitenstollen' },
  { id: 'tiefenscanner', name: 'Tiefen-Scanner', group: 'Expedition', baseCost: 20000, growth: 3.5, max: 4, unlockOre: 15000, needDepth: 55,
    effect: l => l ? `Bau: ${DEEP_CRYSTAL} Leuchtkristalle + ${DEEP_COGS} Zahnräder · ortet Ultra-Punkte alle ${Math.round(deepEvery(l))} s${ultraExtra(l) ? ` · +${ultraExtra(l)} Ultra-Punkt je Ebene` : ''}` : 'Ortet versteckte Ultra-Punkte tief im Feld' },
];

/** Schlucht: so viele Spalten breit, am inneren Rand jedes Seitenstollens. */
export const CHASM_W = 2;
/** Spalten je Seite (inkl. Schlucht) */
export const wingCols = (l: number) => (l <= 0 ? 0 : CHASM_W + 3 + 3 * l);
export const wingLoot = (l: number) => 2 + 0.25 * l;
export const WING_HP = 1.3;
export const bridgeCostMult = (l: number) => Math.pow(0.88, l);
export const bridgeTimeMult = (l: number) => Math.pow(0.85, l);
/** Bau-Dauer einer Hängebrücke in s (Grundwert) */
export const BRIDGE_TIME = 14;
/** Kosten einer Hängebrücke je Ebene: Holz immer, ab Ebene 3 auch Zahnräder. */
export function bridgeCost(layer: number, lvl: number): { holz: number; zahnrad: number } {
  const m = bridgeCostMult(lvl);
  return {
    holz: Math.max(2, Math.round((5 + 1.5 * Math.min(layer, 14)) * m)),
    zahnrad: layer >= 3 ? Math.max(1, Math.round((1 + Math.floor(layer / 4)) * m)) : 0,
  };
}

/** Versteckte Fundstellen je Feld (Hauptteil, Seitenstollen bekommen extra). */
export const cachesFor = (cols: number, rows: number) => 1 + Math.floor((cols * rows) / 380);
export const scanEvery = (l: number) => 70 * Math.pow(0.85, l - 1);
export const scanRange = (l: number) => 10 + 4 * l;
/** geortete Fundstellen geben so viel mehr */
export const FOUND_MULT = 3;
/** Zahnräder einer Fundstelle (vor Ortung-Faktor) */
export const cacheCogs = (layer: number) => 1 + Math.floor(layer / 5);

export const LIFT_WOOD = 12;
export const LIFT_COGS = 2;
export const liftMult = (l: number) => 2 + 0.5 * l;

export interface ExpeditionStats {
  wing: number;        // Spalten je Seite inkl. Schlucht (0 = keine)
  wingLoot: number;
  bridgeCostLvl: number;
  bridgeTime: number;
  scanner: number;     // Stufe (0 = aus)
  scanEvery: number;
  scanRange: number;
  lift: number;        // 0 = aus, sonst Tempo-Faktor im Schacht (wenn gebaut)
  camp: number;        // Basislager-Stufe (0 = aus)
  cable: number;       // Seilbahn-Stufe
  goal: number;        // Chance auf ein Expeditions-Ziel je Ebene
  deep: number;        // Tiefen-Scanner-Stufe
  secure: number;      // Pumpen & Lüfter
  /** Runde 13: Basislager-Ausbau, Stufe je Station */
  campLvFire: number;
  campLvCook: number;
  campLvBed: number;
  campLvBench: number;
}

export function expeditionStats(L: (id: string) => number): ExpeditionStats {
  const sc = L('scanner');
  return {
    wing: wingCols(L('seitenstollen')),
    wingLoot: wingLoot(L('seitenstollen')),
    bridgeCostLvl: L('brueckentrupp'),
    bridgeTime: BRIDGE_TIME * bridgeTimeMult(L('brueckentrupp')),
    scanner: sc,
    scanEvery: sc ? scanEvery(sc) : 0,
    scanRange: sc ? scanRange(sc) : 0,
    lift: L('foerderkorb') ? liftMult(L('foerderkorb')) : 0,
    camp: L('basislager'),
    cable: L('seilbahn'),
    goal: goalChance(L('kartograf')),
    deep: L('tiefenscanner'),
    secure: L('sicherung'),
    campLvFire: L(CAMP_UP.fire), campLvCook: L(CAMP_UP.cook), campLvBed: L(CAMP_UP.bed), campLvBench: L(CAMP_UP.bench),
  };
}

/** Lauf-Zustand der Expedition (Kernbruch setzt zurück). */
export interface ExpeditionState {
  liftBuilt: boolean;
  bridges: number;  // gebaute Brücken (Statistik)
  finds: number;    // gefundene Fundstellen
  campBuilt: boolean;  // Basislager steht
  cableBuilt: boolean; // Seilbahn steht
  deepBuilt: boolean;  // Tiefen-Scanner steht
  secured: number;     // gesicherte Wasser-/Gastaschen
}
export const newExpedition = (): ExpeditionState => ({ liftBuilt: false, bridges: 0, finds: 0, campBuilt: false, cableBuilt: false, deepBuilt: false, secured: 0 });

// ---------------- Runde 6: Expedition 2 ----------------
/** Basislager: einmal je Lauf gebaut, Zelte unten im Schacht. */
export const CAMP_WOOD = 20;
export const CAMP_COGS = 3;
/** Plätze im Basislager als Anteil der Dorf-Betten (mindestens 2 Krümel) */
export const campShare = (l: number) => 0.25 * l;
/** Schlaf-Dauer im Basislager (Faktor) */
export const campRest = (l: number) => 1 - 0.08 * l;

/** Seilbahn zwischen den Seitenstollen: einmal je Lauf gebaut, spannt sich über jede neue Ebene. */
export const CABLE_WOOD = 16;
export const CABLE_COGS = 4;
export const CABLE_CRYSTAL = 2;
export const cableMult = (l: number) => 1.6 + 0.4 * l;
export const cableLoot = (l: number) => 1 + 0.1 * l;

/** Tiefen-Scanner: ortet Ultra-Punkte. */
export const DEEP_CRYSTAL = 3;
export const DEEP_COGS = 4;
export const deepEvery = (l: number) => 90 * Math.pow(0.85, l - 1);
export const ultraExtra = (l: number) => (l >= 4 ? 2 : l >= 3 ? 1 : 0);

/** Expeditions-Ziele im Seitenstollen */
export const goalChance = (l: number) => (l <= 0 ? 0 : Math.min(0.9, 0.3 + 0.2 * l));
export interface GoalDef { id: string; name: string; minDepth: number; weight: number; color: string; text: string }
export const GOALS: GoalDef[] = [
  { id: 'pilz', name: 'Pilzgrotte', minDepth: 0, weight: 1, color: '#ff9ad0', text: 'Riesige Leuchtpilze: viel Holz' },
  { id: 'ruine', name: 'Alte Ruine', minDepth: 0, weight: 1, color: '#e0c890', text: 'Mauern aus alter Zeit: ein Booster-Pack und Zahnräder' },
  { id: 'kristall', name: 'Kristallhöhle', minDepth: 0, weight: 1.4, color: '#8af0ff', text: 'Leuchtkristalle für Seilbahn und Tiefen-Scanner' },
  { id: 'lager', name: 'Verlassenes Lager', minDepth: 80, weight: 0.6, color: '#ffd166', text: 'Kisten alter Forscher: ein Ultra-Punkt' },
  // Expedition 3
  { id: 'grotte', name: 'Unterwasser-Grotte', minDepth: 100, weight: 0.6, color: '#5ad0e0', text: 'Perlen im stillen Wasser: zwei Booster-Packs' },
  { id: 'bohrturm', name: 'Alter Bohrturm', minDepth: 140, weight: 0.5, color: '#d08a50', text: 'Rostiges Bohrwerk: Kisten voller Zahnräder und Leuchtkristalle' },
];
export const GOAL_BY_ID: Record<string, GoalDef> = Object.fromEntries(GOALS.map(g => [g.id, g]));
/** Zufälliges Ziel für diese Tiefe (wenig Leuchtkristalle = Kristallhöhle wahrscheinlicher). */
export function pickGoal(depth: number, crystals: number, r = Math.random()): string {
  const list = GOALS.filter(g => depth >= g.minDepth);
  const w = list.map(g => g.weight * (g.id === 'kristall' && crystals < CABLE_CRYSTAL + DEEP_CRYSTAL ? 1.6 : 1));
  let pick = r * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < list.length; k++) { pick -= w[k]; if (pick <= 0) return list[k].id; }
  return list[0].id;
}
/** Belohnung eines Ziels (ohne Erz, das kommt dazu) */
export function goalReward(id: string, layer: number): { holz?: number; zahnrad?: number; kristall?: number; packs?: number; ultra?: number } {
  switch (id) {
    case 'pilz': return { holz: 12 + 2 * Math.min(layer, 20) };
    case 'ruine': return { packs: 1, zahnrad: 2 + Math.floor(layer / 4) };
    case 'kristall': return { kristall: 2 + Math.floor(layer / 6) };
    case 'lager': return { ultra: 1, kristall: 1 };
    case 'grotte': return { packs: 2, holz: 8 };
    case 'bohrturm': return { zahnrad: 6 + Math.floor(layer / 3), kristall: 3 };
  }
  return {};
}

/** Wasser- und Gastaschen: erst sichern (Pumpe/Lüfter), dann abbaubar und reich. */
export const WATER_DEPTH = 20;
export const GAS_DEPTH = 50;
export const secureCostMult = (l: number) => Math.pow(0.88, l);
export const secureTimeMult = (l: number) => Math.pow(0.85, l);
export const SECURE_TIME = 10;
export const pocketReward = (l: number) => 1 + 0.3 * l;
export function pocketCost(kind: 'wasser' | 'gas', layer: number, lvl: number): { holz: number; zahnrad: number } {
  const m = secureCostMult(lvl);
  return kind === 'wasser'
    ? { holz: Math.max(2, Math.round((4 + Math.floor(Math.min(layer, 20) / 2)) * m)), zahnrad: 0 }
    : { holz: Math.max(1, Math.round(3 * m)), zahnrad: Math.max(1, Math.round((1 + Math.floor(layer / 6)) * m)) };
}
/** Wie viele Taschen ein neues Feld bekommt */
export function pocketsFor(depth: number, cells: number, r = Math.random): { wasser: number; gas: number } {
  const big = cells > 700 ? 1 : 0;
  return {
    wasser: depth >= WATER_DEPTH ? (r() < 0.7 ? 1 : 0) + big : 0,
    gas: depth >= GAS_DEPTH ? (r() < 0.55 ? 1 : 0) + (big && r() < 0.5 ? 1 : 0) : 0,
  };
}
