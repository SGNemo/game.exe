// Runde 34 (Wunsch der Person: Spiel zu passiv): Boni-Wahl bei neuen Ebenen.
// Nach manchen geschafften Ebenen darf man aus 3 Boni einen wählen (nur für diesen Lauf, ein Kernbruch setzt zurück).
// Wer weg ist, verliert nichts: Angebote warten (höchstens BOON_QUEUE), danach wählt das Spiel beim ältesten selbst.
// Rein und testbar; Welt-Teil in world/game.ts (offerBoon/takeBoon), Fenster in ui/boons.ts, Wirkung in stats.ts.

export type BoonRarity = 'normal' | 'selten' | 'besonders';

/** Dauer-Wirkung für den Lauf (je Stufe; Faktoren werden je Stufe multipliziert, Plus-Werte addiert). */
export interface BoonFx {
  dmg?: number; ore?: number; speed?: number; bite?: number; rest?: number; xp?: number; gold?: number;
  crit?: number; luck?: number; offH?: number; extraBall?: number;
}
export interface BoonDef {
  id: string; name: string; text: string; rarity: BoonRarity;
  /** Höchste Stufe; 0 = sofort-Bonus, beliebig oft */
  max: number;
  fx?: BoonFx;
  /** Sofort: Erz wie so viele Sekunden Einkommen, Packs, Kugeln (je × Kugel-Schnitt) */
  now?: { oreSec?: number; packs?: number; balls?: number; coin?: boolean };
  /** nur anbieten, wenn Packs freigeschaltet sind */
  needPacks?: boolean;
  /** Rang für die automatische Wahl (Bot, voller Speicher): höher = lieber */
  rank: number;
  /** Runde 37: stärker, aber mit Haken (die automatische Wahl nimmt sie nie, wenn es etwas anderes gibt) */
  haken?: boolean;
  /** Runde 37: Zonen-Bonus, kommt nur in dieser Zone (Index wie ZONES in data/zones.ts) */
  zone?: number;
}

export const BOONS: BoonDef[] = [
  { id: 'hacke', name: 'Scharfe Hacken', text: 'Krümel graben 5 % stärker.', rarity: 'normal', max: 3, fx: { dmg: 1.05 }, rank: 9 },
  { id: 'glanz', name: 'Glänzendes Erz', text: 'Alles Erz ist 5 % mehr wert.', rarity: 'normal', max: 3, fx: { ore: 1.05 }, rank: 5 },
  { id: 'fuesse', name: 'Flinke Füße', text: 'Krümel laufen 5 % schneller.', rarity: 'normal', max: 3, fx: { speed: 1.05 }, rank: 6 },
  { id: 'brotzeit', name: 'Brotzeit-Korb', text: 'Pausen und Schlaf sind 8 % kürzer.', rarity: 'normal', max: 2, fx: { rest: 0.92 }, rank: 5 },
  { id: 'erzregen', name: 'Erz-Regen', text: 'Sofort Erz wie 4 Minuten Einkommen.', rarity: 'normal', max: 0, now: { oreSec: 240 }, rank: 2 },
  { id: 'kugelregen', name: 'Kugel-Regen', text: 'Sofort 40 Kugeln in den Trichter.', rarity: 'normal', max: 0, now: { balls: 40 }, rank: 2 },
  { id: 'funken', name: 'Funkenflug', text: '+3 % Chance auf Volltreffer.', rarity: 'selten', max: 2, fx: { crit: 0.03 }, rank: 7 },
  { id: 'takt', name: 'Schneller Takt', text: 'Krümel hauen 4 % schneller zu.', rarity: 'selten', max: 2, fx: { bite: 0.96 }, rank: 8 },
  { id: 'lehrling', name: 'Fleißige Lehrlinge', text: '25 % mehr Erfahrung für dein Level.', rarity: 'selten', max: 2, fx: { xp: 1.25 }, rank: 3 },
  { id: 'schatz', name: 'Schatzkarte', text: 'Gold- und Schatzblöcke 50 % öfter.', rarity: 'selten', max: 2, fx: { gold: 1.5 }, rank: 2 },
  { id: 'pack', name: 'Booster-Fund', text: 'Sofort ein Booster-Pack.', rarity: 'selten', max: 0, now: { packs: 1 }, needPacks: true, rank: 3 },
  { id: 'traum', name: 'Lange Träume', text: 'Während du weg bist, zählen 2 Stunden mehr.', rarity: 'selten', max: 2, fx: { offH: 2 }, rank: 1 },
  { id: 'riese', name: 'Riesenschritt', text: 'Krümel 15 % stärker, aber 8 % langsamer.', rarity: 'besonders', max: 1, fx: { dmg: 1.15, speed: 0.92 }, rank: 10 },
  { id: 'muenze', name: 'Münzwurf', text: 'Kopf: zwei zufällige Boni. Zahl: einer.', rarity: 'besonders', max: 0, now: { coin: true }, rank: 4 },
  { id: 'klee', name: 'Glücksklee', text: 'Seltene Karten kommen öfter aus Packs.', rarity: 'besonders', max: 1, fx: { luck: 0.2 }, needPacks: true, rank: 3 },
  { id: 'zwilling', name: 'Zwillingskugeln', text: '+10 % Chance, dass eine Kugel doppelt fällt.', rarity: 'besonders', max: 1, fx: { extraBall: 0.1 }, rank: 4 },
  // Runde 37: Boni mit Haken (spannende Entscheidung, Plus und Minus etwa gleich groß)
  { id: 'wackel', name: 'Wilde Hacken', text: 'Krümel graben 18 % stärker, aber ihre Pausen dauern 20 % länger.', rarity: 'besonders', max: 1, fx: { dmg: 1.18, rest: 1.2 }, haken: true, rank: 0 },
  { id: 'goldrausch', name: 'Goldrausch', text: 'Goldblöcke und Schätze doppelt so oft, aber Krümel graben 5 % schwächer.', rarity: 'besonders', max: 1, fx: { gold: 2, dmg: 0.95 }, haken: true, rank: 0 },
  { id: 'hetze', name: 'Hetzjagd', text: 'Krümel laufen 15 % schneller, aber hauen 6 % langsamer zu.', rarity: 'besonders', max: 1, fx: { speed: 1.15, bite: 1.06 }, haken: true, rank: 0 },
  { id: 'nachtwache', name: 'Nachtwache', text: 'Während du weg bist, zählen 3 Stunden mehr, aber Pausen dauern 10 % länger.', rarity: 'besonders', max: 1, fx: { offH: 3, rest: 1.1 }, haken: true, rank: 0 },
  // Runde 37: Zonen-Boni, passend zur Zone, in der du gerade gräbst
  { id: 'wurzelpfad', name: 'Wurzelpfade', text: 'Krümel kennen Abkürzungen durchs Wurzelwerk: 5 % schneller.', rarity: 'selten', max: 1, fx: { speed: 1.05 }, zone: 0, rank: 6 },
  { id: 'lehmkrug', name: 'Lehmkrüge', text: 'Jade und alles andere Erz ist 5 % mehr wert.', rarity: 'selten', max: 1, fx: { ore: 1.05 }, zone: 1, rank: 5 },
  { id: 'tropfquelle', name: 'Tropfquelle', text: 'Frisches Quellwasser: Pausen sind 8 % kürzer.', rarity: 'selten', max: 1, fx: { rest: 0.92 }, zone: 2, rank: 5 },
  { id: 'kristallklang', name: 'Kristallklang', text: '+3 % Chance auf Volltreffer, der Kristall singt mit.', rarity: 'selten', max: 1, fx: { crit: 0.03 }, zone: 3, rank: 7 },
  { id: 'obsidian', name: 'Obsidian-Klingen', text: 'Scharfe Klingen aus Obsidian: Krümel graben 5 % stärker.', rarity: 'selten', max: 1, fx: { dmg: 1.05 }, zone: 4, rank: 9 },
  { id: 'glutherz', name: 'Glutherz', text: 'Die Hitze treibt an: Krümel hauen 4 % schneller zu.', rarity: 'selten', max: 1, fx: { bite: 0.96 }, zone: 5, rank: 8 },
];
export const BOON_BY_ID: Record<string, BoonDef> = Object.fromEntries(BOONS.map(b => [b.id, b]));
export const RARITY_WEIGHT: Record<BoonRarity, number> = { normal: 6, selten: 3, besonders: 1.2 };
export const RARITY_NAME: Record<BoonRarity, string> = { normal: 'Gewöhnlich', selten: 'Selten', besonders: 'Besonders' };

/** So viele Angebote warten höchstens; ein weiteres lässt das Spiel beim ältesten selbst wählen. */
export const BOON_QUEUE = 3;
/** Wahl aus so vielen Boni */
export const BOON_CHOICES = 3;

export interface BoonState { have: Record<string, number>; offers: string[][]; n: number; auto?: number }
export const newBoons = (): BoonState => ({ have: {}, offers: [], n: 0 });

/** Ältere oder kaputte Stände reparieren. */
export function fixBoons(b: unknown): BoonState | undefined {
  if (!b || typeof b !== 'object') return undefined;
  const o = b as Partial<BoonState>;
  const have: Record<string, number> = {};
  for (const [k, v] of Object.entries(o.have || {})) if (BOON_BY_ID[k] && Number(v) > 0) have[k] = Math.min(Math.floor(Number(v)), BOON_BY_ID[k].max || 0);
  const offers = Array.isArray(o.offers) ? o.offers.filter(a => Array.isArray(a)).map(a => a.filter(id => BOON_BY_ID[id])).filter(a => a.length).slice(0, BOON_QUEUE) : [];
  return { have, offers, n: Math.max(0, Number(o.n) || 0), auto: Math.max(0, Number(o.auto) || 0) };
}

/**
 * Takt: nach der 3., 5., 7. und 9. geschafften Ebene, ab der 10. nach jeder (die späten Ebenen dauern viel länger).
 * Bis zum ersten Kernbruch (Ebene ~18) sind das etwa 13 Wahlen.
 */
export function boonDue(layersDone: number): boolean {
  if (layersDone < 3) return false;
  return layersDone >= 10 || layersDone % 2 === 1;
}

/** Darf dieser Bonus noch kommen? */
export function boonOpen(b: BoonDef, have: Record<string, number>, packsOn: boolean, zone = -1): boolean {
  if (b.needPacks && !packsOn) return false;
  if (b.zone !== undefined && b.zone !== zone) return false;
  return b.max === 0 || (have[b.id] || 0) < b.max;
}

/** Zieht bis zu n verschiedene Boni nach Seltenheit. Ein Dauer-Bonus ist immer dabei, solange es einen gibt. */
export function rollBoons(have: Record<string, number>, packsOn: boolean, rand: () => number, n = BOON_CHOICES, zone = -1): string[] {
  const pool = BOONS.filter(b => boonOpen(b, have, packsOn, zone));
  const out: string[] = [];
  const take = (list: BoonDef[]) => {
    let sum = 0;
    for (const b of list) sum += RARITY_WEIGHT[b.rarity];
    let r = rand() * sum;
    for (const b of list) { r -= RARITY_WEIGHT[b.rarity]; if (r <= 0) return b; }
    return list[list.length - 1];
  };
  const lasting = pool.filter(b => b.max > 0);
  if (lasting.length) { const b = take(lasting); out.push(b.id); }
  while (out.length < n) {
    const rest = pool.filter(b => !out.includes(b.id));
    if (!rest.length) break;
    out.push(take(rest).id);
  }
  // Reihenfolge mischen, damit der sichere Dauer-Bonus nicht immer links steht
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Automatische Wahl (Bot, voller Speicher, Schalter): höchster Rang; Boni mit Haken nur, wenn nichts anderes da ist. */
export function bestBoon(ids: string[]): string {
  let best = ids[0], r = -Infinity;
  for (const id of ids) {
    const d = BOON_BY_ID[id];
    if (!d) continue;
    const v = d.haken ? d.rank - 100 : d.rank;
    if (v > r) { r = v; best = id; }
  }
  return best;
}

// Runde 36: Boni-Sets. Wer alle Boni eines Sets im Lauf hat, bekommt etwas dazu.
// Wunsch Koordinator: Tempo darf nicht steigen -> Set-Boni wirken nicht auf Graben/Laufen/Erz,
// sondern auf Auswahl, Weg-Zeit, Glück bei Packs und Sofort-Boni.
export interface BoonSetFx { choices?: number; offH?: number; luck?: number; nowMult?: number }
export interface BoonSet { id: string; name: string; ids: string[]; text: string; fx: BoonSetFx }
export const BOON_SETS: BoonSet[] = [
  { id: 'bergmann', name: 'Bergmann', ids: ['hacke', 'takt', 'funken'], text: 'Jede Wahl zeigt 4 Karten statt 3.', fx: { choices: 1 } },
  { id: 'wanderer', name: 'Wanderer', ids: ['fuesse', 'brotzeit', 'traum'], text: 'Während du weg bist, zählen 2 Stunden mehr.', fx: { offH: 2 } },
  { id: 'glueckskind', name: 'Glückskind', ids: ['klee', 'schatz', 'zwilling'], text: 'Seltene Karten kommen noch öfter aus Packs.', fx: { luck: 0.1 } },
  { id: 'haendler', name: 'Händler', ids: ['glanz', 'lehrling', 'schatz'], text: 'Sofort-Boni (Erz, Kugeln, Packs) zählen doppelt.', fx: { nowMult: 2 } },
];
/** Sets, zu denen dieser Bonus gehört. */
export const setsOf = (id: string): BoonSet[] => BOON_SETS.filter(t => t.ids.includes(id));
/** Wie viele Teile des Sets sind im Lauf da? */
export const setCount = (t: BoonSet, have: Record<string, number> | undefined): number => t.ids.filter(id => (have?.[id] || 0) > 0).length;
export const setDone = (t: BoonSet, have: Record<string, number> | undefined): boolean => setCount(t, have) >= t.ids.length;

export interface BoonStats { dmg: number; ore: number; speed: number; bite: number; rest: number; xp: number; gold: number; crit: number; luck: number; offH: number; extraBall: number; choices: number; nowMult: number }
export const NO_BOONS: BoonStats = { dmg: 1, ore: 1, speed: 1, bite: 1, rest: 1, xp: 1, gold: 1, crit: 0, luck: 0, offH: 0, extraBall: 0, choices: BOON_CHOICES, nowMult: 1 };
const MULTS = ['dmg', 'ore', 'speed', 'bite', 'rest', 'xp', 'gold'] as const;
const ADDS = ['crit', 'luck', 'offH', 'extraBall'] as const;

/** Alle Lauf-Boni zusammengerechnet. */
export function boonStats(have: Record<string, number> | undefined): BoonStats {
  const st = { ...NO_BOONS };
  if (!have) return st;
  for (const [id, n] of Object.entries(have)) {
    const fx = BOON_BY_ID[id]?.fx;
    if (!fx || !(n > 0)) continue;
    for (const k of MULTS) if (fx[k] !== undefined) st[k] *= Math.pow(fx[k]!, n);
    for (const k of ADDS) if (fx[k] !== undefined) st[k] += fx[k]! * n;
  }
  for (const t of BOON_SETS) {
    if (!setDone(t, have)) continue;
    st.choices += t.fx.choices ?? 0;
    st.offH += t.fx.offH ?? 0;
    st.luck += t.fx.luck ?? 0;
    st.nowMult *= t.fx.nowMult ?? 1;
  }
  return st;
}

/** Stufe als Text („II/III“) für Karten und Liste. */
export function boonLevelTxt(b: BoonDef, n: number): string {
  if (b.max <= 1) return '';
  const R = ['', 'I', 'II', 'III', 'IV', 'V'];
  return `${R[n] ?? n}/${R[b.max] ?? b.max}`;
}
