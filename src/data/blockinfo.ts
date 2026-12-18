// Erster Eindruck (Wunsch der Person): Klick (oder Rechtsklick) auf einen Block sagt kurz, was das für ein Block ist.
// Rein (ohne DOM), damit es testbar ist. Anzeige: game.mark in world/game.ts (Schwebe-Text am Block).
import { BLOCK_KINDS, isBlockKind } from './blocks';
import { ZONE_BY_ORE } from './zones';

const ROCK_NAME: Record<string, string> = {
  grass: 'Grasnarbe', dirt: 'Erde', loam: 'Lehm', stone: 'Stein', hardstone: 'Hartgestein', obsidian: 'Obsidian', magma: 'Magma-Gestein',
};
const VEIN_NAME: Record<string, string> = {
  coal: 'Kohle', copper: 'Kupfer', iron: 'Eisen-Erz', crystal: 'Kristall', gold: 'Gold-Erz', emerald: 'Smaragd', stardust: 'Sternenstaub',
};
/** Sonderblöcke (Kuriositäten bleiben geheim, die zeigen nur ihr Gestein). */
const SPECIAL_NAME: Record<string, string> = {
  gold: 'Goldklumpen', bomb: 'Bombe', shard: 'Pack-Splitter', laser: 'Laser-Block', coin: 'Münzen', treasure: 'Schatz',
  ultra: 'Ultra-Block', tree: 'Baum: gibt Holz', cage: 'Käfig mit Tier', amber: 'Tier im Bernstein', burrow: 'Tierbau',
  rubble: 'Geröll', crust: 'Kruste',
};

/** Name des Blocks: Sonderart vor Erz vor Gestein. `oreValue` > 1 hängt den Erz-Wert an („Kupfer · Erz ×2“). */
export function blockLabel(ore: string, special: string, oreValue = 1): string {
  if (special && isBlockKind(special)) return BLOCK_KINDS[special].name;
  const sp = special ? SPECIAL_NAME[special] : '';
  if (sp) return sp;
  const name = ROCK_NAME[ore] ?? VEIN_NAME[ore] ?? ZONE_BY_ORE[ore as keyof typeof ZONE_BY_ORE]?.oreName ?? 'Gestein';
  return ROCK_NAME[ore] || oreValue <= 1 ? name : `${name} · Erz ×${Math.round(oreValue * 10) / 10}`;
}
