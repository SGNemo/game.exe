// Block-Arten (Runde 5): Blöcke, die lange dauern, und Blöcke, die erst ein Werkzeug brauchen.
// Alle Zahlen für diese Blöcke stehen hier (Balancing darf sie frei ändern).
//
// Idee dahinter:
// - Normale Blöcke: werden mit der Tiefe härter (hpAt in world/field.ts). Ist ein Block mehr als
//   hardReach Bisse entfernt, sagt der Krümel „zu hart!“ und sucht sich etwas anderes.
// - Zähe Blöcke (zaeh, urgestein): sehr viele HP, aber die Krümel bleiben trotzdem dran (reachDiv):
//   mehrere Krümel hauen lange auf einen Brocken ein, bis er mit viel Loot zerbricht.
// - Gesperrte Blöcke (eisen, panzer, glut): sind mit keiner Stärke zu knacken, bis man das passende
//   Werkzeug-Upgrade gekauft hat. Bis dahin sind sie Hindernisse und zählen nicht für „Ebene geschafft“.
// - Tresor: braucht einen Schlüssel aus dem Glücksautomaten. Wird beim Knacken verbraucht.
import type { UpgradeDef } from './upgrades';

export type BlockKind = 'zaeh' | 'urgestein' | 'eisen' | 'panzer' | 'glut' | 'tresor';

export interface BlockKindDef {
  id: BlockKind;
  name: string;
  /** HP-Faktor gegenüber einem normalen Block derselben Tiefe */
  hp: number;
  /** Loot-Faktor */
  value: number;
  /** So viel „zäher“ darf der Block sein, ohne dass Krümel aufgeben (1 = wie normal) */
  reachDiv: number;
  /** ab dieser Tiefe (m) */
  minDepth: number;
  /** bis zu dieser Tiefe (m), danach seltener (halbe Menge) */
  fadeDepth?: number;
  /** Zellen pro 100 Zellen (erwartet) */
  per100: number;
  /** Nest-Größe min..max (Zellen) */
  cluster: [number, number];
  /** braucht dieses Upgrade (id) oder einen Schlüssel ('key') */
  need?: string;
  color: string;
  /** kurzer Text für Hinweise */
  hint: string;
}

export const BLOCK_KINDS: Record<BlockKind, BlockKindDef> = {
  zaeh: { id: 'zaeh', name: 'Zäher Brocken', hp: 6, value: 5, reachDiv: 6, minDepth: 6, per100: 1.4, cluster: [4, 10], color: '#8a7a9a',
    hint: 'dauert lange, gibt viel Erz' },
  urgestein: { id: 'urgestein', name: 'Urgestein', hp: 30, value: 25, reachDiv: 30, minDepth: 40, per100: 0.35, cluster: [2, 5], color: '#c0a070',
    hint: 'uralt und sehr hart: Krümel brauchen ewig, dafür riesige Beute' },
  eisen: { id: 'eisen', name: 'Eisenfels', hp: 2, value: 4, reachDiv: 2, minDepth: 15, per100: 1.0, cluster: [3, 8], need: 'tool_eisen', color: '#9aa4b4',
    hint: 'braucht Stahlspitzen' },
  panzer: { id: 'panzer', name: 'Kristallpanzer', hp: 2.5, value: 8, reachDiv: 2.5, minDepth: 40, per100: 0.8, cluster: [3, 8], need: 'tool_panzer', color: '#8a7cff',
    hint: 'braucht einen Diamantbohrer' },
  glut: { id: 'glut', name: 'Glutkern', hp: 3, value: 12, reachDiv: 3, minDepth: 80, per100: 0.7, cluster: [3, 8], need: 'tool_glut', color: '#ff7a3c',
    hint: 'braucht einen Kühlmantel' },
  tresor: { id: 'tresor', name: 'Tresor', hp: 1.5, value: 6, reachDiv: 1.5, minDepth: 42, per100: 0.12, cluster: [1, 1], need: 'key', color: '#e0b060',
    hint: 'braucht einen Schlüssel aus dem Glücksautomaten' },
};
export const BLOCK_KIND_IDS = Object.keys(BLOCK_KINDS) as BlockKind[];
export function isBlockKind(sp: string): sp is BlockKind { return sp !== '' && sp in BLOCK_KINDS; }

/** Tresor-Beute: so viele Sekunden Einkommen als Sofort-Erz, plus ein Booster-Pack. */
export const TRESOR_SECS = 60;

/** Werkzeug-Upgrades: je eine Stufe, sichtbar ab der Tiefe des Blocks. */
export const BLOCK_UPGRADES: UpgradeDef[] = [
  { id: 'tool_eisen', name: 'Stahlspitzen', group: 'Werkzeug', baseCost: 1500, growth: 2, max: 1, unlockOre: 0, needDepth: 15, depthStep: 0,
    effect: l => l ? 'Krümel knacken Eisenfels' : 'Krümel können Eisenfels knacken (×4 Erz)' },
  { id: 'tool_panzer', name: 'Diamantbohrer', group: 'Werkzeug', baseCost: 60000, growth: 2, max: 1, unlockOre: 0, needDepth: 40, depthStep: 0,
    effect: l => l ? 'Krümel knacken Kristallpanzer' : 'Krümel können Kristallpanzer knacken (×8 Erz)' },
  { id: 'tool_glut', name: 'Kühlmantel', group: 'Werkzeug', baseCost: 5e6, growth: 2, max: 1, unlockOre: 0, needDepth: 80, depthStep: 0,
    effect: l => l ? 'Krümel knacken Glutkerne' : 'Krümel können Glutkerne knacken (×12 Erz)' },
];

/** Welche gesperrten Arten sind gerade offen? (Werkzeug gekauft, Schlüssel da oder Werkzeug-Fieber) */
export function openKinds(upgrades: Record<string, number>, keys: number, toolFever: boolean): Set<BlockKind> {
  const out = new Set<BlockKind>();
  for (const k of BLOCK_KIND_IDS) {
    const need = BLOCK_KINDS[k].need;
    if (!need || toolFever || (need === 'key' ? keys > 0 : (upgrades[need] || 0) > 0)) out.add(k);
  }
  return out;
}

/** Runde 11c (Wunsch der Person): gewöhnliche Block-Arten in größeren Vorkommen, gleiche Menge (weniger, aber größere Nester). */
/** Erwartete Nest-Anzahl für ein Feld: Zellen × per100 / mittlere Nest-Größe (Tiefe außerhalb des Bereichs zählt halb). */
export function nestCount(def: BlockKindDef, cells: number, rnd: () => number = Math.random): number {
  const avg = (def.cluster[0] + def.cluster[1]) / 2;
  const exp = (cells * def.per100) / 100 / avg;
  return Math.floor(exp) + (rnd() < exp - Math.floor(exp) ? 1 : 0);
}
