// Flächen-Schaden (AoE): Upgrades, die viele Blöcke auf einmal treffen. Passend zum größeren Feld.
// Alle mit Höchststufe (Regel Balancing: keine unbegrenzten Multiplikatoren).
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';

export const AOE_UPGRADES: UpgradeDef[] = [
  { id: 'beben', name: 'Beben-Biss', group: 'Feld', baseCost: 350, growth: 2.3, max: 10, unlockOre: 200,
    effect: l => `${pct(quakeChance(l))} der Bisse lassen den Boden beben: ${quakeR(l) * 2 + 1}×${quakeR(l) * 2 + 1} Blöcke nehmen ${pct(0.6)} Schaden` },
  { id: 'broeckeln', name: 'Bröckel-Kette', group: 'Feld', baseCost: 900, growth: 2.4, max: 10, unlockOre: 600,
    effect: l => `bricht ein Block, bröckeln die Nachbarn: ${pct(crumbleChance(l))} Chance je Nachbar auf ${pct(0.35)} ihrer Härte` },
  { id: 'meteor', name: 'Sternschnuppen', group: 'Feld', baseCost: 2500, growth: 2.5, max: 10, unlockOre: 1500,
    effect: l => l ? `alle ${fmt(meteorEvery(l))} s schlägt eine Sternschnuppe ein (Radius ${meteorR(l)})` : 'Sternschnuppen schlagen ins Feld ein' },
  { id: 'sprengmeister', name: 'Sprengmeister', group: 'Feld', baseCost: 1500, growth: 4, max: 3, unlockOre: 900,
    effect: l => `Bomben-Blöcke treffen ${bombR(l) * 2 + 1}×${bombR(l) * 2 + 1} Blöcke` },
];

export const quakeChance = (l: number) => (l ? 0.03 + 0.017 * l : 0);
export const quakeR = (l: number) => (l >= 6 ? 2 : 1);
export const crumbleChance = (l: number) => 0.06 * l;
export const meteorEvery = (l: number) => 40 * Math.pow(0.85, Math.max(0, l - 1));
export const meteorR = (l: number) => 1 + Math.floor(l / 4);
export const bombR = (l: number) => 1 + l;

export interface AoeStats {
  quakeChance: number; quakeR: number;
  crumble: number;
  meteorEvery: number; meteorR: number;
  bombR: number;
}

export function aoeStats(L: (id: string) => number): AoeStats {
  return {
    quakeChance: quakeChance(L('beben')), quakeR: quakeR(L('beben')),
    crumble: crumbleChance(L('broeckeln')),
    meteorEvery: L('meteor') ? meteorEvery(L('meteor')) : 0, meteorR: meteorR(L('meteor')),
    bombR: bombR(L('sprengmeister')),
  };
}
