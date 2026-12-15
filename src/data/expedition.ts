// Expedition in den Untergrund: Seitenstollen hinter Schluchten, Hängebrücken aus knappen Materialien,
// Schatz-Scanner für versteckte Fundstellen und ein Förderkorb (Aufzug) im Hauptschacht.
// Alle Upgrades mit Höchststufe (Balancing-Regel: keine unbegrenzten Multiplikatoren).
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';

export const EXPEDITION_UPGRADES: UpgradeDef[] = [
  { id: 'seitenstollen', name: 'Seitenstollen', group: 'Expedition', baseCost: 2500, growth: 4, max: 4, unlockOre: 1200,
    effect: l => l ? `Ab der nächsten Ebene: links und rechts je ${wingCols(l) - CHASM_W} Spalten hinter einer Schlucht · Loot dort ${'×' + fmt(wingLoot(l))}` : 'Links und rechts neue Stollen hinter einer Schlucht (Brücke nötig)' },
  { id: 'brueckentrupp', name: 'Brücken-Trupp', group: 'Expedition', baseCost: 4000, growth: 3, max: 6, unlockOre: 2500,
    effect: l => `Hängebrücken ${pct(1 - bridgeCostMult(l))} billiger und ${pct(1 - bridgeTimeMult(l))} schneller gebaut` },
  { id: 'scanner', name: 'Schatz-Scanner', group: 'Expedition', baseCost: 1800, growth: 3, max: 6, unlockOre: 900,
    effect: l => l ? `Scan alle ${Math.round(scanEvery(l))} s, Reichweite ${scanRange(l)} Blöcke · geortete Fundstellen ×${FOUND_MULT}` : 'Ortet versteckte Fundstellen (Zahnräder, Bonus-Erz)' },
  { id: 'foerderkorb', name: 'Förderkorb', group: 'Expedition', baseCost: 3000, growth: 3.2, max: 6, unlockOre: 1500,
    effect: l => l ? `Aufzug im Hauptschacht (Bau: ${LIFT_WOOD} Holz + ${LIFT_COGS} Zahnräder): Krümel fahren ${'×' + fmt(liftMult(l))} so schnell hoch und runter` : 'Ein Aufzug im Hauptschacht, der mit dem Schacht nach unten wächst' },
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
  };
}

/** Lauf-Zustand der Expedition (Kernbruch setzt zurück). */
export interface ExpeditionState {
  liftBuilt: boolean;
  bridges: number;  // gebaute Brücken (Statistik)
  finds: number;    // gefundene Fundstellen
}
export const newExpedition = (): ExpeditionState => ({ liftBuilt: false, bridges: 0, finds: 0 });
