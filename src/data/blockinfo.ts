// Erster Eindruck (Wunsch der Person): Klick (oder Rechtsklick) auf einen Block sagt kurz, was das für ein Block ist.
// Rein (ohne DOM), damit es testbar ist. Anzeige: game.mark in world/game.ts (Schwebe-Text am Block).
import { BLOCK_KINDS, isBlockKind } from './blocks';
import { ZONE_BY_ORE } from './zones';
import type { GameState } from '../state';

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
  rubble: 'Geröll', crust: 'Kruste', urdruse: 'Urkristall-Druse',
};

/**
 * Runde 33 (Wunsch der Person: „welcher Block was macht“): ein Satz je Sonderblock. Kommt beim ersten Sehen
 * als Meldung, beim Klick auf den Block und im Nachschlagen (Knopf „?“). Kuriositäten bleiben geheim.
 */
export const SPECIAL_HELP: Record<string, string> = {
  gold: 'Bringt zehnmal so viel Erz.',
  bomb: 'Explodiert und reißt die Blöcke drumherum mit.',
  shard: 'Gibt 2 Pack-Splitter. Volle Splitter = ein Pack.',
  laser: 'Schießt einen Strahl durch seine Reihe und Spalte.',
  coin: 'Münzregen: sofort ein Haufen Erz.',
  treasure: 'Ein Fundstück! Ein Krümel trägt es ins Lager: Bonus für immer.',
  ultra: 'Gibt einen Ultra-Punkt für starke Dauer-Upgrades.',
  tree: 'Gibt Holz statt Erz. Holz brauchst du zum Bauen.',
  cage: 'Ein Tier! Krümel knacken das Schloss, dann zieht es in den Tiergarten.',
  amber: 'Ein Tier im Harz. Die Krümel klopfen es frei.',
  burrow: 'Ein Tierbau. Mit Tierfutter kommt das Tier schneller heraus.',
  rubble: 'Lockeres Geröll: dreimal so viel Erz.',
  crust: 'Harte Kruste: fünfmal so viel Erz.',
  urdruse: 'Nur nach einem Weltenbruch. Gibt Urstaub für Urkristalle.',
};
/** Gesperrte Erz-Ader (Erz-Form ab 4 Blöcken): eigener Eintrag „form“ in s.seenBlocks. */
export const FORM_INFO = { name: 'Erz-Ader', help: 'Erst rundherum freigraben, dann bricht sie am Stück.', color: '#ffd27a' };
/** Farbe der Meldung je Sonderblock. */
export const SPECIAL_COLOR: Record<string, string> = {
  gold: '#f0d070', bomb: '#ff7a5a', shard: '#b48cff', laser: '#ff7ae0', coin: '#ffd85a', treasure: '#ffcf6a', ultra: '#7af0ff',
  tree: '#8fd06a', cage: '#ffe08a', amber: '#ffb04a', burrow: '#c8a070', rubble: '#c0a890', crust: '#d89060', urdruse: '#c9b8ff',
};
export const specialName = (sp: string) => (SPECIAL_NAME[sp] ?? sp).replace(/:.*$/, '');

/** Name des Blocks: Sonderart vor Erz vor Gestein. `oreValue` > 1 hängt den Erz-Wert an („Kupfer · Erz ×2“). */
export function blockLabel(ore: string, special: string, oreValue = 1): string {
  if (special && isBlockKind(special)) return BLOCK_KINDS[special].name;
  const sp = special ? SPECIAL_NAME[special] : '';
  if (sp) return sp;
  const name = ROCK_NAME[ore] ?? VEIN_NAME[ore] ?? ZONE_BY_ORE[ore as keyof typeof ZONE_BY_ORE]?.oreName ?? 'Gestein';
  return ROCK_NAME[ore] || oreValue <= 1 ? name : `${name} · Erz ×${Math.round(oreValue * 10) / 10}`;
}

/** Runde 33: kurzer Satz, was der Block macht (leer = normaler Block). Gesperrte Arten sagen es selbst (blocks.hint). */
export function blockHelp(special: string, formClosed = false): string {
  if (special && isBlockKind(special)) return BLOCK_KINDS[special].hint;
  if (special && SPECIAL_HELP[special]) return SPECIAL_HELP[special];
  return formClosed ? FORM_INFO.help : '';
}

export interface BlockLexEntry { key: string; name: string; help: string; color: string; seen: boolean }
/** Runde 33: alle Block-Arten fürs Nachschlagen; noch nicht gesehene nur als „???“. */
export function blockLexicon(s: GameState): BlockLexEntry[] {
  const sb = s.seenBlocks ?? {};
  const out: BlockLexEntry[] = Object.keys(SPECIAL_HELP).map(k => ({ key: 'sp_' + k, name: specialName(k), help: SPECIAL_HELP[k], color: SPECIAL_COLOR[k] ?? '#ffe066', seen: !!sb['sp_' + k] }));
  out.push({ key: 'form', name: FORM_INFO.name, help: FORM_INFO.help, color: FORM_INFO.color, seen: !!sb.form });
  for (const [k, d] of Object.entries(BLOCK_KINDS)) out.push({ key: k, name: d.name, help: d.hint, color: d.color, seen: !!sb[k] });
  return out;
}
