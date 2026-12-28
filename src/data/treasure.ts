// Fundstücke (aus vergrabenen Schatz-Blöcken) und Ultra-Upgrades (mit Ultra-Punkten).
// Fundstücke haben eine Seltenheit und steigen mit jeder weiteren Kopie im Level (gleiche Schwellen wie Karten).
import { fmt, pct } from '../format';
import type { Rarity } from './cards';
import { levelFor } from './levels';

export interface RelicDef { id: string; name: string; rarity: Rarity; effect: (lvl: number) => string; icon: string }

export const RELICS: RelicDef[] = [
  { id: 'zahn', name: 'Glänzender Zahn', rarity: 'common', effect: n => `Schaden +${pct(0.1 * n)}`, icon: 'crystal' },
  { id: 'muenze', name: 'Alte Münze', rarity: 'common', effect: n => `Erz +${pct(0.1 * n)}`, icon: 'copper' },
  { id: 'feder', name: 'Flinke Feder', rarity: 'common', effect: n => `Tempo der Krümel +${pct(0.05 * n)}`, icon: 'stone' },
  { id: 'kleeblatt', name: 'Steinklee', rarity: 'rare', effect: n => `Volltreffer +${pct(0.01 * n)}`, icon: 'stardust' },
  { id: 'nagel', name: 'Kupfernagel', rarity: 'rare', effect: n => `alle Fächer +${pct(0.08 * n)}`, icon: 'copper' },
  { id: 'kompass', name: 'Splitter-Kompass', rarity: 'rare', effect: n => `Pack-Splitter +${pct(0.1 * n)}`, icon: 'shard' },
  { id: 'laterne', name: 'Grubenlaterne', rarity: 'rare', effect: n => `Fackel-Licht +${pct(0.05 * n)} Schaden`, icon: 'gold' },
  { id: 'sanduhr', name: 'Sternen-Sanduhr', rarity: 'epic', effect: n => `Offline-Zeit +${n} h`, icon: 'stardust' },
  { id: 'wuerfel', name: 'Gezinkter Würfel', rarity: 'epic', effect: n => `seltene Karten +${pct(0.08 * n)} häufiger`, icon: 'crystal' },
  { id: 'auge', name: 'Schatzauge', rarity: 'epic', effect: n => `Fundstücke im Feld +${pct(0.1 * n)}`, icon: 'gold' },
  { id: 'krone', name: 'Krümelkrone', rarity: 'legendary', effect: n => `Shiny-Chance ×${(1 + 0.25 * n).toFixed(2).replace('.', ',')}`, icon: 'gold' },
  { id: 'herz', name: 'Herz des Berges', rarity: 'legendary', effect: n => `Erz und Schaden +${pct(0.15 * n)}`, icon: 'stardust' },
];
export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(RELICS.map(r => [r.id, r]));

/** Gewichte der Seltenheiten beim Fund. */
export const RELIC_WEIGHT: Record<Rarity, number> = { common: 60, rare: 28, epic: 10, legendary: 2, mythic: 0 };

/** Würfelt ein Fundstück: erst Seltenheit (Glück hilft), dann eines aus der Gruppe. */
export function rollRelic(luck = 0, rnd: () => number = Math.random): RelicDef {
  const w: [Rarity, number][] = [
    ['common', RELIC_WEIGHT.common],
    ['rare', RELIC_WEIGHT.rare * (1 + luck)],
    ['epic', RELIC_WEIGHT.epic * (1 + 2 * luck)],
    ['legendary', RELIC_WEIGHT.legendary * (1 + 3 * luck)],
  ];
  let r = rnd() * w.reduce((a, [, v]) => a + v, 0);
  let rar: Rarity = 'common';
  for (const [k, v] of w) if ((r -= v) < 0) { rar = k; break; }
  const pool = RELICS.filter(x => x.rarity === rar);
  return pool[Math.floor(rnd() * pool.length)];
}

/** Level eines Fundstücks aus der Anzahl gefundener Kopien (s.relics speichert Kopien). */
export function relicLevel(relics: Record<string, number>, id: string): number {
  return levelFor(relics[id] || 0);
}

export interface UltraDef { id: string; name: string; effect: (l: number) => string; cost: (l: number) => number; max?: number }

export const ULTRAS: UltraDef[] = [
  { id: 'u_dmg', name: 'Ultra-Kraft', effect: l => `Schaden ×${fmt(1.5 ** l)}`, cost: l => (1 + l) * (1 + l) },
  { id: 'u_val', name: 'Ultra-Glanz', effect: l => `Erz ×${fmt(1.5 ** l)}`, cost: l => (1 + l) * (1 + l) },
  { id: 'u_shiny', name: 'Shiny-Magnet', effect: l => `Shiny-Chance ${pct(0.01 * 2 ** l)}`, cost: l => 2 + l, max: 5 },
  { id: 'u_pack', name: 'Ultra-Packs', effect: l => `+${l} Karte pro Pack`, cost: l => 3 + 2 * l, max: 3 },
];
