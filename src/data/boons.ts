// Runde 34 (Wunsch der Person: Spiel zu passiv): Boni-Wahl bei neuen Ebenen.
// Nach manchen geschafften Ebenen darf man aus 3 Boni einen wählen (nur für diesen Lauf, ein Kernbruch setzt zurück).
// Wer weg ist, verliert nichts: Angebote warten (höchstens BOON_QUEUE), danach wählt das Spiel beim ältesten selbst.
// Rein und testbar; Welt-Teil in world/game.ts (offerBoon/takeBoon), Fenster in ui/boons.ts, Wirkung in stats.ts.

import { CHALLENGES, type ChalState } from './challenges';
export type BoonRarity = 'normal' | 'selten' | 'besonders' | 'wende';

/** Dauer-Wirkung für den Lauf (je Stufe; Faktoren werden je Stufe multipliziert, Plus-Werte addiert). */
export interface BoonFx {
  dmg?: number; ore?: number; speed?: number; bite?: number; rest?: number; xp?: number; gold?: number;
  crit?: number; luck?: number; offH?: number; extraBall?: number;
  // Runde 46 (Kritiker-Paket 2: Boni sichtbar machen): Wendepunkte, die das Spiel sichtbar ändern
  /** Chance je abgebautem Block, dass er explodiert (3×3, kann weitere zünden) */
  chain?: number;
  /** so viele Kugeln je Block statt einer (Wert wird geteilt) */
  split?: number;
  /** Monster kommen so viel öfter, Beute ×loot */
  monster?: number; loot?: number;
  /** so viele dicke Adern des besten Erzes in jeder neuen Ebene */
  veins?: number;
  /** Blitze je Minute in den härtesten freien Block */
  storm?: number;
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
  // Runde 46 (Kritiker-Paket 2): weniger Wahlen, dafür größere Schritte (vorher 4-8 % je Wahl, das ging im Erz-Wachstum unter)
  { id: 'hacke', name: 'Scharfe Hacken', text: 'Krümel graben 12 % stärker.', rarity: 'normal', max: 3, fx: { dmg: 1.12 }, rank: 9 },
  { id: 'glanz', name: 'Glänzendes Erz', text: 'Alles Erz ist 12 % mehr wert.', rarity: 'normal', max: 3, fx: { ore: 1.12 }, rank: 5 },
  { id: 'fuesse', name: 'Flinke Füße', text: 'Krümel laufen 12 % schneller.', rarity: 'normal', max: 3, fx: { speed: 1.12 }, rank: 6 },
  { id: 'brotzeit', name: 'Brotzeit-Korb', text: 'Pausen und Schlaf sind 18 % kürzer.', rarity: 'normal', max: 2, fx: { rest: 0.82 }, rank: 5 },
  { id: 'erzregen', name: 'Erz-Regen', text: 'Sofort Erz wie 10 Minuten Einkommen.', rarity: 'normal', max: 0, now: { oreSec: 600 }, rank: 2 },
  { id: 'kugelregen', name: 'Kugel-Regen', text: 'Sofort 100 Kugeln in den Trichter.', rarity: 'normal', max: 0, now: { balls: 100 }, rank: 2 },
  { id: 'funken', name: 'Funkenflug', text: '+7 % Chance auf Volltreffer.', rarity: 'selten', max: 2, fx: { crit: 0.07 }, rank: 7 },
  { id: 'takt', name: 'Schneller Takt', text: 'Krümel hauen 10 % schneller zu.', rarity: 'selten', max: 2, fx: { bite: 0.9 }, rank: 8 },
  { id: 'lehrling', name: 'Fleißige Lehrlinge', text: '60 % mehr Erfahrung für dein Level.', rarity: 'selten', max: 2, fx: { xp: 1.6 }, rank: 3 },
  { id: 'schatz', name: 'Schatzkarte', text: 'Gold- und Schatzblöcke doppelt so oft.', rarity: 'selten', max: 2, fx: { gold: 2 }, rank: 2 },
  { id: 'pack', name: 'Booster-Fund', text: 'Sofort zwei Booster-Packs.', rarity: 'selten', max: 0, now: { packs: 2 }, needPacks: true, rank: 3 },
  { id: 'traum', name: 'Lange Träume', text: 'Während du weg bist, zählen 3 Stunden mehr.', rarity: 'selten', max: 2, fx: { offH: 3 }, rank: 1 },
  { id: 'riese', name: 'Riesenschritt', text: 'Krümel 30 % stärker, aber 15 % langsamer.', rarity: 'besonders', max: 1, fx: { dmg: 1.3, speed: 0.85 }, rank: 10 },
  { id: 'muenze', name: 'Münzwurf', text: 'Kopf: zwei zufällige Boni. Zahl: einer.', rarity: 'besonders', max: 0, now: { coin: true }, rank: 4 },
  { id: 'klee', name: 'Glücksklee', text: 'Seltene Karten kommen deutlich öfter aus Packs.', rarity: 'besonders', max: 1, fx: { luck: 0.35 }, needPacks: true, rank: 3 },
  { id: 'zwilling', name: 'Zwillingskugeln', text: '+25 % Chance, dass eine Kugel doppelt fällt.', rarity: 'besonders', max: 1, fx: { extraBall: 0.25 }, rank: 4 },
  // Runde 37: Boni mit Haken (spannende Entscheidung, Plus und Minus etwa gleich groß)
  { id: 'wackel', name: 'Wilde Hacken', text: 'Krümel graben 40 % stärker, aber ihre Pausen dauern 45 % länger.', rarity: 'besonders', max: 1, fx: { dmg: 1.4, rest: 1.45 }, haken: true, rank: 0 },
  { id: 'goldrausch', name: 'Goldrausch', text: 'Goldblöcke und Schätze dreimal so oft, aber Krümel graben 12 % schwächer.', rarity: 'besonders', max: 1, fx: { gold: 3, dmg: 0.88 }, haken: true, rank: 0 },
  { id: 'hetze', name: 'Hetzjagd', text: 'Krümel laufen 30 % schneller, aber hauen 12 % langsamer zu.', rarity: 'besonders', max: 1, fx: { speed: 1.3, bite: 1.12 }, haken: true, rank: 0 },
  { id: 'nachtwache', name: 'Nachtwache', text: 'Während du weg bist, zählen 5 Stunden mehr, aber Pausen dauern 20 % länger.', rarity: 'besonders', max: 1, fx: { offH: 5, rest: 1.2 }, haken: true, rank: 0 },
  // Runde 37: Zonen-Boni, passend zur Zone, in der du gerade gräbst
  { id: 'wurzelpfad', name: 'Wurzelpfade', text: 'Krümel kennen Abkürzungen durchs Wurzelwerk: 10 % schneller.', rarity: 'selten', max: 1, fx: { speed: 1.1 }, zone: 0, rank: 6 },
  { id: 'lehmkrug', name: 'Lehmkrüge', text: 'Jade und alles andere Erz ist 10 % mehr wert.', rarity: 'selten', max: 1, fx: { ore: 1.1 }, zone: 1, rank: 5 },
  { id: 'tropfquelle', name: 'Tropfquelle', text: 'Frisches Quellwasser: Pausen sind 15 % kürzer.', rarity: 'selten', max: 1, fx: { rest: 0.85 }, zone: 2, rank: 5 },
  { id: 'kristallklang', name: 'Kristallklang', text: '+6 % Chance auf Volltreffer, der Kristall singt mit.', rarity: 'selten', max: 1, fx: { crit: 0.06 }, zone: 3, rank: 7 },
  { id: 'obsidian', name: 'Obsidian-Klingen', text: 'Scharfe Klingen aus Obsidian: Krümel graben 10 % stärker.', rarity: 'selten', max: 1, fx: { dmg: 1.1 }, zone: 4, rank: 9 },
  { id: 'glutherz', name: 'Glutherz', text: 'Die Hitze treibt an: Krümel hauen 8 % schneller zu.', rarity: 'selten', max: 1, fx: { bite: 0.92 }, zone: 5, rank: 8 },
  // Runde 46: Wendepunkte. Jede Wahl bietet einen an (solange es noch einen gibt); sie ändern sichtbar, wie der Lauf aussieht.
  { id: 'kette', name: 'Kettenreaktion', text: 'Jeder Block kann explodieren (12 %) und Nachbarn mitreißen. Krümel graben 15 % schwächer.', rarity: 'wende', max: 1, fx: { chain: 0.12, dmg: 0.85 }, rank: 8 },
  { id: 'kugelflut', name: 'Kugelflut', text: 'Doppelt so viele Kugeln auf dem Nagelbrett, zusammen 10 % mehr Erz.', rarity: 'wende', max: 1, fx: { split: 2, ore: 1.1 }, rank: 5 },
  { id: 'monsterlauf', name: 'Monster-Lauf', text: 'Dreimal so viele Monster mit dreifacher Beute. Krümel laufen 8 % langsamer.', rarity: 'wende', max: 1, fx: { monster: 3, loot: 3, speed: 0.92 }, rank: 3 },
  { id: 'goldadern', name: 'Goldadern', text: 'Jede neue Ebene bekommt 3 dicke Adern des besten Erzes.', rarity: 'wende', max: 1, fx: { veins: 3 }, rank: 6 },
  { id: 'gewitter', name: 'Gewitter', text: 'Alle 12 Sekunden schlägt ein Blitz in den härtesten freien Block. Krümel graben 8 % schwächer.', rarity: 'wende', max: 1, fx: { storm: 5, dmg: 0.92 }, rank: 7 },
];
export const BOON_BY_ID: Record<string, BoonDef> = Object.fromEntries(BOONS.map(b => [b.id, b]));
export const RARITY_WEIGHT: Record<BoonRarity, number> = { normal: 6, selten: 3, besonders: 1.2, wende: 1 };
export const RARITY_NAME: Record<BoonRarity, string> = { normal: 'Gewöhnlich', selten: 'Selten', besonders: 'Besonders', wende: 'Wendepunkt' };

/** So viele Angebote warten höchstens; ein weiteres lässt das Spiel beim ältesten selbst wählen. */
export const BOON_QUEUE = 3;
/** Wahl aus so vielen Boni */
export const BOON_CHOICES = 3;

export interface BoonState {
  have: Record<string, number>; offers: string[][]; n: number; auto?: number;
  /** Runde 43: Lauf-Thema (ab dem 1. Kernbruch) und die angebotenen Themen, solange noch nicht gewählt */
  theme?: string; themeOffer?: string[];
  /** Runde 46: Stand von Erz/Blöcken beim Nehmen (Id -> [Erz, Blöcke]); daraus zeigt die Karte, was der Bonus gebracht hat */
  mark?: Record<string, [number, number]>;
  /** Runde 46: Zähler je Wirkung (chain/split/monster/veins/storm) und Sofort-Gewinne je Id */
  cnt?: Record<string, number>;
}
export const newBoons = (): BoonState => ({ have: {}, offers: [], n: 0 });

/** Ältere oder kaputte Stände reparieren. */
export function fixBoons(b: unknown): BoonState | undefined {
  if (!b || typeof b !== 'object') return undefined;
  const o = b as Partial<BoonState>;
  const have: Record<string, number> = {};
  for (const [k, v] of Object.entries(o.have || {})) if (BOON_BY_ID[k] && Number(v) > 0) have[k] = Math.min(Math.floor(Number(v)), BOON_BY_ID[k].max || 0);
  const offers = Array.isArray(o.offers) ? o.offers.filter(a => Array.isArray(a)).map(a => a.filter(id => BOON_BY_ID[id])).filter(a => a.length).slice(0, BOON_QUEUE) : [];
  const out: BoonState = { have, offers, n: Math.max(0, Number(o.n) || 0), auto: Math.max(0, Number(o.auto) || 0) };
  if (typeof o.theme === 'string' && THEME_BY_ID[o.theme]) out.theme = o.theme;
  const num = (v: unknown) => Math.max(0, Number(v) || 0);
  if (o.mark && typeof o.mark === 'object') {
    const m: Record<string, [number, number]> = {};
    for (const [k, v] of Object.entries(o.mark)) if (Array.isArray(v) && (BOON_BY_ID[k] || THEME_BY_ID[k])) m[k] = [num(v[0]), num(v[1])];
    out.mark = m;
  }
  if (o.cnt && typeof o.cnt === 'object') {
    const c: Record<string, number> = {};
    for (const [k, v] of Object.entries(o.cnt)) if (num(v) > 0) c[k] = num(v);
    out.cnt = c;
  }
  if (!out.theme && Array.isArray(o.themeOffer)) {
    const t = o.themeOffer.filter(id => THEME_BY_ID[id] && !THEME_BY_ID[id].rule);
    if (t.length) out.themeOffer = t;
  }
  return out;
}

/**
 * Takt (Runde 46, Kritiker: lieber wenige, spürbare Wahlen): nach der 3. geschafften Ebene, dann jede 4. (3, 7, 11, 15, 19 …).
 * Bis zum ersten Kernbruch (Ebene ~18) sind das 4 Wahlen (vorher etwa 13).
 */
export const BOON_EVERY = 4;
export function boonDue(layersDone: number): boolean {
  return layersDone >= 3 && (layersDone - 3) % BOON_EVERY === 0;
}

/** Darf dieser Bonus noch kommen? */
export function boonOpen(b: BoonDef, have: Record<string, number>, packsOn: boolean, zone = -1): boolean {
  if (b.needPacks && !packsOn) return false;
  if (b.zone !== undefined && b.zone !== zone) return false;
  return b.max === 0 || (have[b.id] || 0) < b.max;
}

/**
 * Zieht bis zu n verschiedene Boni nach Seltenheit. Ein Wendepunkt ist immer dabei, solange es noch einen gibt,
 * dazu ein Dauer-Bonus; die übrigen Plätze kommen aus den normalen Boni.
 */
export function rollBoons(have: Record<string, number>, packsOn: boolean, rand: () => number, n = BOON_CHOICES, zone = -1, fav?: string[]): string[] {
  const all = BOONS.filter(b => boonOpen(b, have, packsOn, zone));
  const turns = all.filter(b => b.rarity === 'wende');
  const pool = all.filter(b => b.rarity !== 'wende');
  const out: string[] = [];
  const w = (b: BoonDef) => RARITY_WEIGHT[b.rarity] * (fav?.includes(b.id) ? THEME_FAV_WEIGHT : 1);
  const take = (list: BoonDef[]) => {
    let sum = 0;
    for (const b of list) sum += w(b);
    let r = rand() * sum;
    for (const b of list) { r -= w(b); if (r <= 0) return b; }
    return list[list.length - 1];
  };
  if (turns.length && n > 1) out.push(take(turns).id);
  const lasting = pool.filter(b => b.max > 0);
  if (lasting.length && out.length < n) { const b = take(lasting); out.push(b.id); }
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

export interface BoonStats {
  dmg: number; ore: number; speed: number; bite: number; rest: number; xp: number; gold: number; crit: number; luck: number; offH: number; extraBall: number; choices: number; nowMult: number;
  /** Runde 46: Wendepunkte */
  chain: number; split: number; monster: number; loot: number; veins: number; storm: number;
}
export const NO_BOONS: BoonStats = { dmg: 1, ore: 1, speed: 1, bite: 1, rest: 1, xp: 1, gold: 1, crit: 0, luck: 0, offH: 0, extraBall: 0, choices: BOON_CHOICES, nowMult: 1, chain: 0, split: 1, monster: 1, loot: 1, veins: 0, storm: 0 };
const MULTS = ['dmg', 'ore', 'speed', 'bite', 'rest', 'xp', 'gold', 'monster', 'loot'] as const;
const ADDS = ['crit', 'luck', 'offH', 'extraBall', 'chain', 'veins', 'storm'] as const;
/** Kettenreaktion gedeckelt, sonst sprengt sich ein Feld von selbst leer */
export const CHAIN_MAX = 0.2;
/** höchstens so viele Ketten-Explosionen warten gleichzeitig */
export const CHAIN_PENDING = 6;
/** Schaden einer Ketten-Explosion je Feld (× Krümel-Schaden; Bombe = 20) */
export const CHAIN_DMG = 10;
/** Schaden eines Blitzes (× Krümel-Schaden) */
export const STORM_DMG = 25;
/** Zellen je Goldader */
export const VEIN_SIZE = 7;

/** Alle Lauf-Boni zusammengerechnet. */
export function boonStats(have: Record<string, number> | undefined, theme?: string): BoonStats {
  const st = { ...NO_BOONS };
  const tfx = theme ? THEME_BY_ID[theme]?.fx : undefined;
  if (tfx) {
    for (const k of MULTS) if (tfx[k] !== undefined) st[k] *= tfx[k]!;
    for (const k of ADDS) if (tfx[k] !== undefined) st[k] += tfx[k]!;
    if (tfx.split) st.split = Math.max(st.split, tfx.split);
  }
  if (!have) { st.chain = Math.min(CHAIN_MAX, st.chain); return st; }
  for (const [id, n] of Object.entries(have)) {
    const fx = BOON_BY_ID[id]?.fx;
    if (!fx || !(n > 0)) continue;
    for (const k of MULTS) if (fx[k] !== undefined) st[k] *= Math.pow(fx[k]!, n);
    for (const k of ADDS) if (fx[k] !== undefined) st[k] += fx[k]! * n;
    if (fx.split) st.split = Math.max(st.split, fx.split);
  }
  st.chain = Math.min(CHAIN_MAX, st.chain);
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

// ---------------- Runde 43: Lauf-Themen ----------------
// Kritiker-Liste (freigegeben von der Person): Lauf 2+ fühlte sich gleich an. Ab dem 1. Kernbruch wählt man
// zu Beginn jedes Laufs aus 3 Themen eins. Ein Thema hat ein Plus und ein Minus (Tempo etwa gleich) und
// lässt passende Boni öfter kommen. Das letzte Thema kommt im nächsten Lauf nicht wieder.
export interface RunTheme {
  id: string; name: string; text: string; fx: BoonFx; boons: string[]; color: string;
  /** Bild = Bonus-Bild mit dieser Id */
  icon: string;
  /** automatische Wahl (Bot, Schalter, Warteschlange): höher = lieber */
  rank: number;
  /** Runde 47: schweres Thema = Regel aus data/challenges.ts (früher Lauf-Herausforderung) */
  rule?: string;
}
export const RUN_THEMES: RunTheme[] = [
  // Runde 46 (Kritiker-Paket 2): Plus und Minus deutlich größer, dazu meist etwas, das man sieht
  { id: 'erzrausch', name: 'Erz-Rausch', text: 'Alles Erz ist 30 % mehr wert und jede Ebene hat eine dicke Erzader, aber Krümel graben 20 % schwächer.', fx: { ore: 1.3, veins: 1, dmg: 0.8 }, boons: ['glanz', 'schatz', 'lehmkrug', 'goldrausch', 'erzregen', 'goldadern'], color: '#ffd36a', icon: 'glanz', rank: 3 },
  { id: 'funkenregen', name: 'Funkenregen', text: '+10 % Volltreffer und manche Blöcke explodieren, aber Krümel hauen 12 % langsamer zu.', fx: { crit: 0.1, chain: 0.05, bite: 1.12 }, boons: ['funken', 'takt', 'kristallklang', 'hacke', 'kette'], color: '#ffb347', icon: 'funken', rank: 4 },
  { id: 'glueckstag', name: 'Glückstag', text: 'Seltene Karten viel öfter und 15 % doppelte Kugeln, aber Krümel graben 12 % schwächer.', fx: { luck: 0.3, extraBall: 0.15, dmg: 0.88 }, boons: ['klee', 'zwilling', 'muenze', 'pack', 'kugelregen', 'kugelflut'], color: '#8fd16a', icon: 'klee', rank: 2 },
  { id: 'wanderjahr', name: 'Wanderjahr', text: 'Krümel laufen 25 % schneller, aber ihre Pausen dauern 20 % länger.', fx: { speed: 1.25, rest: 1.2 }, boons: ['fuesse', 'brotzeit', 'hetze', 'wurzelpfad'], color: '#7ad7ff', icon: 'fuesse', rank: 5 },
  { id: 'riesenlauf', name: 'Riesen-Lauf', text: 'Krümel graben 25 % stärker, aber laufen 20 % langsamer.', fx: { dmg: 1.25, speed: 0.8 }, boons: ['hacke', 'riese', 'wackel', 'obsidian'], color: '#e0903a', icon: 'riese', rank: 6 },
  { id: 'traumzeit', name: 'Traumzeit', text: 'Während du weg bist, zählen 4 Stunden mehr, aber Krümel graben 8 % schwächer.', fx: { offH: 4, dmg: 0.92 }, boons: ['traum', 'nachtwache', 'brotzeit', 'tropfquelle'], color: '#c58aff', icon: 'traum', rank: 1 },
  { id: 'sturmzeit', name: 'Sturmzeit', text: 'Alle 20 Sekunden schlägt ein Blitz in den härtesten Block, aber Krümel laufen 10 % langsamer.', fx: { storm: 3, speed: 0.9 }, boons: ['gewitter', 'takt', 'funken', 'glutherz'], color: '#9ad0ff', icon: 'gewitter', rank: 3.5 },
  { id: 'jagdzeit', name: 'Jagdzeit', text: 'Doppelt so viele Monster mit doppelter Beute, aber Pausen dauern 10 % länger.', fx: { monster: 2, loot: 2, rest: 1.1 }, boons: ['monsterlauf', 'hacke', 'riese', 'schatz'], color: '#ff8a7a', icon: 'monsterlauf', rank: 1.5 },
];
/** Runde 47: schwere Themen. Die Regel wirkt über s.chal.cur, hier nur Lieblings-Boni und Aussehen. Die automatische Wahl nimmt sie nie. */
const HARD_BOONS: Record<string, string[]> = {
  trupp: ['hacke', 'riese', 'takt', 'fuesse', 'kette'],
  stein: ['hacke', 'riese', 'funken', 'takt', 'gewitter', 'kette'],
  mager: ['glanz', 'schatz', 'goldrausch', 'erzregen', 'goldadern'],
  brett: ['zwilling', 'kugelregen', 'glanz', 'kugelflut'],
  zelt: ['brotzeit', 'fuesse', 'wurzelpfad', 'takt'],
  hand: ['schatz', 'pack', 'klee', 'glanz'],
};
export const HARD_COLOR = '#ff8a4a';
export const hardId = (rule: string) => 'schwer_' + rule;
export const HARD_THEMES: RunTheme[] = CHALLENGES.map(c => ({
  id: hardId(c.id), name: c.name, text: c.rule, fx: {}, boons: HARD_BOONS[c.id] ?? [], color: HARD_COLOR, icon: 'hacke', rank: -1, rule: c.id,
}));
export const THEME_BY_ID: Record<string, RunTheme> = Object.fromEntries([...RUN_THEMES, ...HARD_THEMES].map(t => [t.id, t]));
/** So viel öfter kommen die Boni des Themas */
export const THEME_FAV_WEIGHT = 2.5;
/** So viele Themen stehen zur Wahl */
export const THEME_CHOICES = 3;

/** Ab dem 1. Kernbruch bekommt jeder Lauf ein Thema. */
export const themeDue = (kernCount: number, b: BoonState | undefined): boolean => kernCount >= 1 && !b?.theme && !b?.themeOffer;

/** Zieht n verschiedene Themen, nie das vom letzten Lauf. */
export function rollThemes(last: string | undefined, rand: () => number, n = THEME_CHOICES): string[] {
  const pool = RUN_THEMES.map(t => t.id).filter(id => id !== last);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}

/**
 * Runde 47: alte Spielstände umziehen. Eine laufende Herausforderung wird das Thema dieses Laufs; lief schon ein normales
 * Thema, gelten beide bis zum nächsten Kernbruch weiter (nichts geht verloren).
 */
export function mergeRule(b: BoonState | undefined, chal: ChalState): BoonState | undefined {
  const own = b?.theme ? THEME_BY_ID[b.theme]?.rule : undefined;
  if (own && chal.cur !== own) chal.cur = own;
  if (!chal.cur || b?.theme) return b;
  const out = b ?? newBoons();
  delete out.themeOffer;
  out.theme = hardId(chal.cur);
  return out;
}

/** Automatische Wahl: höchster Rang. */
export function bestTheme(ids: string[]): string {
  let best = ids[0], r = -Infinity;
  for (const id of ids) { const t = THEME_BY_ID[id]; if (t && t.rank > r) { r = t.rank; best = id; } }
  return best;
}

// ---------------- Runde 46: Was hat der Bonus gebracht? ----------------
// Kritiker: „Auf der Karte steht danach, was der Bonus gebracht hat.“ Grobe, ehrliche Schätzung aus dem Stand beim Nehmen.
export interface BoonGain { kind: 'ore' | 'blocks' | 'count'; v: number; what?: string }
/** Wie stark wirkt eine Wirkung aufs Graben-Tempo (grob: Schaden, Takt, Volltreffer, Laufen, Pausen)? */
export function tempoFactor(fx: BoonFx): number {
  return (fx.dmg ?? 1) / (fx.bite ?? 1) * (1 + (fx.crit ?? 0)) * Math.pow(fx.speed ?? 1, 0.5) * Math.pow(fx.rest ?? 1, -0.3);
}
const COUNTS: [keyof BoonFx, string, string][] = [
  ['chain', 'chain', 'Explosionen'], ['split', 'split', 'Kugeln mehr'], ['monster', 'monster', 'Monster besiegt'], ['veins', 'veins', 'Erzadern'], ['storm', 'storm', 'Blitze'],
];
/** Zeilen „hat gebracht“ für einen Bonus oder ein Thema (id), mit dem Erz/Blöcke-Stand jetzt. */
export function boonGains(id: string, b: BoonState | undefined, oreNow: number, blocksNow: number): BoonGain[] {
  const d = BOON_BY_ID[id], t = THEME_BY_ID[id];
  const out: BoonGain[] = [];
  const cnt = b?.cnt ?? {};
  if (d?.now) {
    if (cnt['now:' + id]) out.push(d.now.balls ? { kind: 'count', v: cnt['now:' + id], what: 'Kugeln' } : d.now.packs ? { kind: 'count', v: cnt['now:' + id], what: 'Packs' } : { kind: 'ore', v: cnt['now:' + id] });
    return out;
  }
  const fx = d?.fx ?? t?.fx;
  if (!fx) return out;
  const n = d ? Math.max(1, b?.have[id] ?? 1) : 1;
  const m = b?.mark?.[id];
  // Blöcke aus Ketten-Explosionen und Blitzen zählen anteilig dazu (Bonus und Thema können dieselbe Wirkung haben)
  const all = boonStats(b?.have, b?.theme);
  const extra = (fx.chain ? (cnt.chainBlocks ?? 0) * Math.min(1, fx.chain * n / Math.max(1e-9, all.chain)) : 0)
    + (fx.storm ? (cnt.stormBlocks ?? 0) * Math.min(1, fx.storm * n / Math.max(1e-9, all.storm)) : 0);
  if (m) {
    const ore = Math.pow(fx.ore ?? 1, n), tf = Math.pow(tempoFactor(fx), n);
    const dOre = Math.max(0, oreNow - m[0]), dBl = Math.max(0, blocksNow - m[1]);
    if (ore !== 1 && dOre > 0) out.push({ kind: 'ore', v: dOre * (1 - 1 / ore) });
    const v = Math.round((Math.abs(tf - 1) > 0.005 && dBl > 0 ? dBl * (1 - 1 / tf) : 0) + extra);
    if (v) out.push({ kind: 'blocks', v });
  } else if (extra >= 1) out.push({ kind: 'blocks', v: Math.round(extra) });
  for (const [k, key, what] of COUNTS) if (fx[k] && cnt[key]) out.push({ kind: 'count', v: cnt[key], what });
  return out;
}
