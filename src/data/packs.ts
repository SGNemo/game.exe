// Pack-Sorten und Kartenziehen (ohne DOM, testbar).
import { CARDS, rollCard, type CardDef, type Rarity } from './cards';

export const RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
/** Chance je Karte auf eine Holo-Karte (zählt doppelt). */
export const HOLO_CHANCE = 0.04;

export type PackKind = 'normal' | 'moon' | 'gold' | 'holo';
export const PACK_KINDS: Record<PackKind, { name: string; chance: number; extraCards: number; minRarity: Rarity; color: string; anim: string }> = {
  normal: { name: 'Booster-Pack', chance: 0, extraCards: 0, minRarity: 'common', color: '181,107,255', anim: '' },
  moon: { name: 'Mond-Pack', chance: 0.12, extraCards: 1, minRarity: 'common', color: '90,162,255', anim: '_moon' },
  gold: { name: 'Gold-Pack', chance: 0.05, extraCards: 1, minRarity: 'rare', color: '255,208,77', anim: '_gold' },
  holo: { name: 'Holo-Pack', chance: 0.012, extraCards: 2, minRarity: 'epic', color: '63,240,220', anim: '_holo' },
};

/** Würfelt die Pack-Sorte. Glück macht besondere Packs etwas häufiger. */
export function rollPackKind(luck: number, rnd: () => number = Math.random): PackKind {
  const r = rnd();
  const m = 1 + luck;
  let acc = 0;
  for (const k of ['holo', 'gold', 'moon'] as const) {
    acc += PACK_KINDS[k].chance * m;
    if (r < acc) return k;
  }
  return 'normal';
}

/** Zieht die Karten eines Packs (ohne Spielstand anzufassen). */
export function rollPackCards(kind: PackKind, n: number, luck: number, rnd: () => number = Math.random): { def: CardDef; holo: boolean }[] {
  const pk = PACK_KINDS[kind];
  const out: { def: CardDef; holo: boolean }[] = [];
  for (let i = 0; i < n + pk.extraCards; i++) {
    let def = rollCard(luck, rnd);
    // Sonderpacks: die letzte Karte hat mindestens die garantierte Seltenheit
    if (i === n + pk.extraCards - 1 && RANK[def.rarity] < RANK[pk.minRarity] && !out.some(o => RANK[o.def.rarity] >= RANK[pk.minRarity])) {
      const pool = CARDS.filter(c => RANK[c.rarity] >= RANK[pk.minRarity]);
      def = pool[Math.floor(rnd() * pool.length)];
    }
    out.push({ def, holo: rnd() < HOLO_CHANCE * (kind === 'holo' ? 4 : 1) });
  }
  return out;
}

