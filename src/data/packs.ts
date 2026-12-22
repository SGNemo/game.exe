// Pack-Sorten und Kartenziehen (ohne DOM, testbar).
import { CARDS, cardOpen, rollCard, type CardDef, type Rarity } from './cards';

export const RANK: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
/** Chance je Karte auf eine Holo-Karte (zählt doppelt). */
export const HOLO_CHANCE = 0.04;

export type PackKind = 'normal' | 'moon' | 'gold' | 'holo' | 'regen';
export const PACK_KINDS: Record<PackKind, { name: string; chance: number; extraCards: number; minRarity: Rarity; color: string; anim: string }> = {
  normal: { name: 'Booster-Pack', chance: 0, extraCards: 0, minRarity: 'common', color: '181,107,255', anim: '' },
  moon: { name: 'Mond-Pack', chance: 0.12, extraCards: 1, minRarity: 'common', color: '90,162,255', anim: '_moon' },
  gold: { name: 'Gold-Pack', chance: 0.05, extraCards: 1, minRarity: 'rare', color: '255,208,77', anim: '_gold' },
  holo: { name: 'Holo-Pack', chance: 0.012, extraCards: 2, minRarity: 'epic', color: '63,240,220', anim: '_holo' },
  // Runde 10: Jackpot. Sehr selten, mind. eine legendäre Karte; Optik = Holo-Pack mit wanderndem Regenbogen
  regen: { name: 'Regenbogen-Pack', chance: 0.003, extraCards: 2, minRarity: 'legendary', color: '255,110,220', anim: '_regen' },
};
/** Reihenfolge von selten nach häufig (für Würfeln und Anzeigen). */
export const SPECIAL_KINDS = ['regen', 'holo', 'gold', 'moon'] as const;

/** Würfelt die Pack-Sorte. Glück macht besondere Packs etwas häufiger. */
export function rollPackKind(luck: number, rnd: () => number = Math.random): PackKind {
  const r = rnd();
  const m = 1 + luck;
  let acc = 0;
  for (const k of SPECIAL_KINDS) {
    acc += PACK_KINDS[k].chance * m;
    if (r < acc) return k;
  }
  return 'normal';
}

/** Zieht die Karten eines Packs (ohne Spielstand anzufassen). */
export function rollPackCards(kind: PackKind, n: number, luck: number, rnd: () => number = Math.random, depth = Infinity, welt = 0): { def: CardDef; holo: boolean }[] {
  const pk = PACK_KINDS[kind];
  const out: { def: CardDef; holo: boolean }[] = [];
  for (let i = 0; i < n + pk.extraCards; i++) {
    let def = rollCard(luck, rnd, depth, welt);
    // Sonderpacks: die letzte Karte hat mindestens die garantierte Seltenheit
    if (i === n + pk.extraCards - 1 && RANK[def.rarity] < RANK[pk.minRarity] && !out.some(o => RANK[o.def.rarity] >= RANK[pk.minRarity])) {
      const pool = CARDS.filter(c => RANK[c.rarity] >= RANK[pk.minRarity] && cardOpen(c, depth, welt));
      def = pool[Math.floor(rnd() * pool.length)];
    }
    out.push({ def, holo: rnd() < HOLO_CHANCE * (kind === 'holo' || kind === 'regen' ? 4 : 1) });
  }
  return out;
}


// ---------------------------------------------------------------- Runde 10: Glückszähler und Pack-Geschenke
/** Nach so vielen Packs ohne epische (bzw. legendäre) Karte ist die nächste sicher dabei. */
export const PITY_EPIC = 10;
export const PITY_LEG = 50;

export interface PackPity { epic: number; leg: number }
export const newPity = (): PackPity => ({ epic: 0, leg: 0 });
export function readPity(d: unknown): PackPity {
  const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  return { epic: n(o.epic), leg: n(o.leg) };
}

/** Welche Seltenheit ist diesmal sicher? (vor dem Würfeln aufrufen) */
export function pityDue(p: PackPity): Rarity | null {
  if (p.leg + 1 >= PITY_LEG) return 'legendary';
  if (p.epic + 1 >= PITY_EPIC) return 'epic';
  return null;
}

/** Setzt die sichere Karte ein (ersetzt die schwächste Karte), falls das Pack sie nicht schon hat. */
export function applyPity(cards: { def: CardDef; holo: boolean }[], due: Rarity | null, rnd: () => number = Math.random, keep = '', depth = Infinity, welt = 0): boolean {
  if (!due || !cards.length || cards.some(c => RANK[c.def.rarity] >= RANK[due])) return false;
  const pool = CARDS.filter(c => c.rarity === due && cardOpen(c, depth, welt));
  let low = -1;
  cards.forEach((c, i) => { if (c.def.id !== keep && (low < 0 || RANK[c.def.rarity] < RANK[cards[low].def.rarity])) low = i; });
  if (low < 0) return false;
  cards[low] = { def: pool[Math.floor(rnd() * pool.length)], holo: cards[low].holo };
  return true;
}

/** Zähler nach dem Öffnen weiterschalten. */
export function stepPity(p: PackPity, best: number) {
  p.epic = best >= RANK.epic ? 0 : p.epic + 1;
  p.leg = best >= RANK.legendary ? 0 : p.leg + 1;
}

/** Sammel-Geschenke: das n-te geöffnete Pack ist mindestens diese Sorte. */
export const PACK_GIFTS: { every: number; kind: PackKind }[] = [
  { every: 500, kind: 'regen' },
  { every: 100, kind: 'holo' },
  { every: 25, kind: 'gold' },
  { every: 10, kind: 'moon' },
];
export function giftFor(n: number): PackKind | null {
  if (n <= 0) return null;
  for (const g of PACK_GIFTS) if (n % g.every === 0) return g.kind;
  return null;
}
/** Nächstes Geschenk ab dem Pack nach `opened` (für die Anzeige). */
export function nextGift(opened: number): { at: number; kind: PackKind; left: number } {
  for (let n = opened + 1; ; n++) {
    const k = giftFor(n);
    if (k) return { at: n, kind: k, left: n - opened };
  }
}
/** Nächstes Geschenk einer bestimmten Sorte. */
export function nextGiftOf(opened: number, kind: PackKind): number {
  const g = PACK_GIFTS.find(x => x.kind === kind)!;
  for (let n = (Math.floor(opened / g.every) + 1) * g.every; ; n += g.every) if (giftFor(n) === kind) return n - opened;
}
/** Die bessere von zwei Pack-Sorten. */
export function betterKind(a: PackKind, b: PackKind | null): PackKind {
  if (!b) return a;
  const order: PackKind[] = ['normal', 'moon', 'gold', 'holo', 'regen'];
  return order.indexOf(b) > order.indexOf(a) ? b : a;
}
