// Fundstücke (aus vergrabenen Schatz-Blöcken) und Ultra-Upgrades (mit Ultra-Punkten).
import { pct } from '../format';

export interface RelicDef { id: string; name: string; effect: (n: number) => string; icon: string }

export const RELICS: RelicDef[] = [
  { id: 'zahn', name: 'Glänzender Zahn', effect: n => `Schaden +${pct(0.1 * n)}`, icon: 'crystal' },
  { id: 'muenze', name: 'Alte Münze', effect: n => `Erz +${pct(0.1 * n)}`, icon: 'copper' },
  { id: 'feder', name: 'Flinke Feder', effect: n => `Tempo der Krümel +${pct(0.05 * n)}`, icon: 'stone' },
  { id: 'kleeblatt', name: 'Steinklee', effect: n => `Volltreffer +${pct(0.01 * n)}`, icon: 'stardust' },
  { id: 'nagel', name: 'Kupfernagel', effect: n => `alle Fächer +${pct(0.08 * n)}`, icon: 'copper' },
  { id: 'kompass', name: 'Splitter-Kompass', effect: n => `Pack-Splitter +${pct(0.1 * n)}`, icon: 'shard' },
];
export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(RELICS.map(r => [r.id, r]));

export interface UltraDef { id: string; name: string; effect: (l: number) => string; cost: (l: number) => number; max?: number }

export const ULTRAS: UltraDef[] = [
  { id: 'u_dmg', name: 'Ultra-Kraft', effect: l => `Schaden ×${2 ** l}`, cost: l => 1 + l },
  { id: 'u_val', name: 'Ultra-Glanz', effect: l => `Erz ×${2 ** l}`, cost: l => 1 + l },
  { id: 'u_shiny', name: 'Shiny-Magnet', effect: l => `Shiny-Chance ${pct(0.01 * 2 ** l)}`, cost: l => 2 + l, max: 5 },
  { id: 'u_pack', name: 'Ultra-Packs', effect: l => `+${l} Karte pro Pack`, cost: l => 3 + 2 * l, max: 3 },
];
