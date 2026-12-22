// Runde 39 (Dauerthema der Person: mehr Upgrades, die man spürt und sieht): drei Upgrades fürs Mid/Late,
// jedes mit eigenem kleinen Auftritt im Spiel. Alle mit Höchststufe (Balancing-Regel), Zahlen rein und getestet.
//  - Zündschnur (Feld, ab 55 m): ein Krümel legt Dynamit an den härtesten freien Block, die Lunte brennt sichtbar ab.
//  - Wünschelrute (Feld, ab 75 m): ab und zu schlägt die Rute aus, ein Stück Gestein wird zur dicken Ader.
//  - Kugel-Glocke (Nagelbrett, ab 95 m): die Glocke am Trichter läutet, ein Schwall Kugeln wartet dort.
import { fmt } from '../format';
import type { UpgradeDef } from './upgrades';

/** Ab welcher Rekordtiefe (Meter) die Upgrades im Laden stehen. */
export const ZUENDSCHNUR_DEPTH = 62;
export const WUENSCHEL_DEPTH = 75;
export const GLOCKE_DEPTH = 95;
// Runde 45 (Paket „Rhythmus ab Lauf 3“: mehr mittelgroße Käufe für die Zeit ab 180 m)
export const GESTEIN_DEPTH = 165;
export const DOPPELLUNTE_DEPTH = 185;
export const ADERNETZ_DEPTH = 205;
/** Gesteinskunde: Krümel schaffen so viel härtere Blöcke. */
export const reachStep = (l: number) => 1 + 0.4 * l;

/** Sekunden, die die Lunte brennt, bevor es knallt (nur Zeit, kein Zufall). */
export const FUSE_SEC = 2.5;

/** Dynamit: alle so viele Sekunden eine Ladung (0 = aus). */
export const dynEvery = (l: number) => (l ? 55 * Math.pow(0.88, l - 1) : 0);
/** Dynamit: Schaden je Block als Vielfaches des Krümel-Schadens. */
export const dynMult = (l: number) => 20 + 8 * l;
/** Dynamit: Radius (1 = 3×3, 2 = 5×5 ab Stufe 4). */
export const dynR = (l: number) => (l >= 4 ? 2 : 1);

/** Wünschelrute: alle so viele Sekunden eine Ader (0 = aus). */
export const rodEvery = (l: number) => (l ? 150 * Math.pow(0.88, l - 1) : 0);
/** Wünschelrute: so viele Blöcke werden zur Ader. */
export const rodSize = (l: number) => 3 + l;

/** Kugel-Glocke: alle so viele Sekunden ein Schwall (0 = aus). */
export const bellEvery = (l: number) => (l ? 120 * Math.pow(0.9, l - 1) : 0);
/** Kugel-Glocke: so viele Kugeln je Schwall (jede so viel wert wie eine normale Kugel im Schnitt). */
export const bellBalls = (l: number) => 3 + 2 * l;

export const MEISTER_UPGRADES: UpgradeDef[] = [
  { id: 'zuendschnur', name: 'Zündschnur', group: 'Feld', baseCost: 3e8, growth: 4, max: 6, unlockOre: 0, needDepth: ZUENDSCHNUR_DEPTH, depthStep: 0,
    effect: l => l ? `alle ${fmt(dynEvery(l))} s Dynamit am härtesten freien Block: ${dynR(l) * 2 + 1}×${dynR(l) * 2 + 1} Blöcke, je ×${fmt(dynMult(l))} Schaden`
      : 'Ein Krümel legt Dynamit an den härtesten Block' },
  { id: 'wuenschelrute', name: 'Wünschelrute', group: 'Feld', baseCost: 2e9, growth: 4.5, max: 5, unlockOre: 0, needDepth: WUENSCHEL_DEPTH, depthStep: 0,
    effect: l => l ? `alle ${fmt(rodEvery(l))} s werden ${rodSize(l)} Blöcke zu einer dicken Ader des besten Erzes`
      : 'Die Rute findet dicke Erz-Adern im Gestein' },
  { id: 'kugelglocke', name: 'Kugel-Glocke', group: 'Nagelbrett', baseCost: 5e10, growth: 5, max: 5, unlockOre: 0, needDepth: GLOCKE_DEPTH, depthStep: 0,
    effect: l => l ? `alle ${fmt(bellEvery(l))} s läutet die Glocke: ${bellBalls(l)} Kugeln warten im Trichter`
      : 'Eine Glocke am Trichter schüttet Kugeln aus' },
  { id: 'gesteinskunde', name: 'Gesteinskunde', group: 'Feld', baseCost: 3e17, growth: 5, max: 8, unlockOre: 0, needDepth: GESTEIN_DEPTH, depthStep: 0,
    effect: l => l ? `Krümel schaffen ×${fmt(reachStep(l))} härtere Blöcke` : 'Krümel lernen, tiefes Gestein zu knacken' },
  { id: 'doppellunte', name: 'Doppelte Lunte', group: 'Feld', baseCost: 3e18, growth: 9, max: 3, unlockOre: 0, needDepth: DOPPELLUNTE_DEPTH, depthStep: 0, needUp: 'zuendschnur',
    effect: l => l ? `Die Zündschnur zündet ${1 + l} Ladungen auf einmal` : 'Mehrere Dynamit-Ladungen auf einmal' },
  { id: 'adernetz', name: 'Adern-Netz', group: 'Feld', baseCost: 1e19, growth: 9, max: 3, unlockOre: 0, needDepth: ADERNETZ_DEPTH, depthStep: 0, needUp: 'wuenschelrute',
    effect: l => l ? `Die Wünschelrute findet ${1 + l} Adern auf einmal` : 'Die Wünschelrute findet mehrere Adern auf einmal' },
];

export interface MeisterStats {
  dynEvery: number; dynMult: number; dynR: number; dynN: number;
  rodEvery: number; rodSize: number; rodN: number;
  reach: number;
  bellEvery: number; bellBalls: number;
}

export function meisterStats(L: (id: string) => number): MeisterStats {
  const d = L('zuendschnur'), r = L('wuenschelrute'), b = L('kugelglocke');
  return {
    dynEvery: dynEvery(d), dynMult: dynMult(d), dynR: dynR(d), dynN: 1 + L('doppellunte'),
    rodEvery: rodEvery(r), rodSize: rodSize(r), rodN: 1 + L('adernetz'),
    reach: reachStep(L('gesteinskunde')),
    bellEvery: bellEvery(b), bellBalls: bellBalls(b),
  };
}

/** Grobe Schätzung für den Berater: zusätzlicher Schaden je Sekunde als Vielfaches von st.dmg (rund die Hälfte der Fläche trifft). */
export function dynDpsUnits(m: MeisterStats): number {
  if (!m.dynEvery) return 0;
  const cells = (m.dynR * 2 + 1) ** 2;
  return (m.dynMult * cells * 0.5 * m.dynN) / m.dynEvery;
}

/**
 * Grobe Schätzung für den Berater: Zuschlag aufs Erz (Anteil). Ader: rodSize reiche Blöcke statt normaler,
 * Glocke: Kugeln je Sekunde im Verhältnis zu ballsPerSec. Gedeckelt, damit der Berater nicht übertreibt.
 */
export function meisterOreShare(m: MeisterStats, ballsPerSec: number): number {
  const rod = m.rodEvery ? Math.min(0.15, (m.rodSize * m.rodN * 0.6) / m.rodEvery) : 0;
  const bell = m.bellEvery ? Math.min(0.15, m.bellBalls / m.bellEvery / Math.max(0.5, ballsPerSec)) : 0;
  return rod + bell;
}
