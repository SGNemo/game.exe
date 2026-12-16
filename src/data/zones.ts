// Zonen (Runde 3): jede Untergrund-Zone hat ein eigenes Erz, einen dauerhaften Sammel-Bonus und ein eigenes Ereignis.
// Reihenfolge wie BIOMES in world/scenery.ts: Wurzelwerk, Lehmgrube, Tropfsteinhöhle, Kristallgrotte, Obsidian-Tiefen, Magmakammer.
import { fmt, pct } from '../format';
import type { UpgradeDef } from './upgrades';

export type ZoneOre = 'bernstein' | 'jade' | 'saphir' | 'rubin' | 'leerkristall' | 'sonnenstein';
export type ZoneEventId = 'spore' | 'quake' | 'spring' | 'crystal' | 'rift' | 'lava';
/** Wofür das Zonen-Erz beim Sammeln dauerhaft gut ist. */
export type ZoneBonus = 'speed' | 'ore' | 'bins' | 'dmg' | 'shards' | 'kern';

export interface ZoneDef {
  name: string;
  ore: ZoneOre;
  oreName: string;
  /** Wert-Faktor wie ORE_VALUE der normalen Adern */
  value: number;
  color: string;
  bonus: ZoneBonus;
  bonusText: string;
  event: ZoneEventId;
}

export const ZONES: ZoneDef[] = [
  { name: 'Wurzelwerk', ore: 'bernstein', oreName: 'Bernstein', value: 3, color: '#ffb347', bonus: 'speed', bonusText: 'Tempo der Krümel', event: 'spore' },
  { name: 'Lehmgrube', ore: 'jade', oreName: 'Jade', value: 4, color: '#5fd38a', bonus: 'ore', bonusText: 'alles Erz', event: 'quake' },
  { name: 'Tropfsteinhöhle', ore: 'saphir', oreName: 'Saphir', value: 6, color: '#5aa0ff', bonus: 'bins', bonusText: 'alle Fächer', event: 'spring' },
  { name: 'Kristallgrotte', ore: 'rubin', oreName: 'Rubin', value: 9, color: '#ff4f6d', bonus: 'dmg', bonusText: 'Schaden', event: 'crystal' },
  { name: 'Obsidian-Tiefen', ore: 'leerkristall', oreName: 'Leerkristall', value: 13, color: '#b98cff', bonus: 'shards', bonusText: 'Pack-Splitter', event: 'rift' },
  { name: 'Magmakammer', ore: 'sonnenstein', oreName: 'Sonnenstein', value: 18, color: '#ffd23f', bonus: 'kern', bonusText: 'Kernsplitter', event: 'lava' },
];
export const ZONE_ORES = ZONES.map(z => z.ore);
export const ZONE_BY_ORE: Record<string, ZoneDef> = Object.fromEntries(ZONES.map(z => [z.ore, z]));

// ---------------- Sammel-Bonus ----------------
/**
 * Zonen-Erz wird für immer gezählt (bleibt auch beim Kernbruch). Jede Stufe braucht ×3 so viele Brocken:
 * 10, 30, 90, 270 ... Jede Stufe gibt +6 %. Wächst nur logarithmisch, also kein Durchgehen (Balancing-Regel).
 */
export const ZONE_STEP_FIRST = 10;
export const ZONE_STEP_GROWTH = 3;
export const ZONE_BONUS_PER_LVL = 0.06;
export function zoneLevel(count: number): number {
  if (count < ZONE_STEP_FIRST) return 0;
  return 1 + Math.floor(Math.log(count / ZONE_STEP_FIRST) / Math.log(ZONE_STEP_GROWTH) + 1e-9);
}
/** Brocken, die für Stufe lvl nötig sind. */
export function zoneNeed(lvl: number): number {
  return lvl <= 0 ? 0 : Math.round(ZONE_STEP_FIRST * Math.pow(ZONE_STEP_GROWTH, lvl - 1));
}
export function zoneBonusText(z: ZoneDef, lvl: number): string {
  return `${z.bonusText} +${pct(ZONE_BONUS_PER_LVL * lvl)}`;
}

export interface ZoneStats { speed: number; ore: number; bins: number; dmg: number; shards: number; kern: number }
/** `giga` = gefundene Riesenbrocken je Erz (Erz-Album); eine volle Album-Seite zählt wie eine Sammel-Stufe mehr. */
export function zoneStats(counts: Record<string, number> | undefined, mult = 1, giga?: Record<string, number>): ZoneStats {
  const out: ZoneStats = { speed: 1, ore: 1, bins: 1, dmg: 1, shards: 1, kern: 1 };
  for (const z of ZONES) {
    const extra = giga && pageDone(z, counts?.[z.ore] || 0, giga[z.ore] || 0) ? ALBUM_PAGE_BONUS : 0;
    out[z.bonus] += ZONE_BONUS_PER_LVL * mult * (zoneLevel(counts?.[z.ore] || 0) + extra);
  }
  return out;
}

// ---------------- Erz-Album (Runde 7) ----------------
/**
 * Jede Zone hat eine Album-Seite mit Stickern. Sticker kommen von selbst beim Sammeln (erster Fund, Sammel-Stufen,
 * Riesenbrocken). Eine volle Seite zählt für den Sammel-Bonus wie eine Stufe mehr (gedeckelt: eine Stufe je Zone).
 */
export const ALBUM_PAGE_BONUS = 1;
export interface StickerDef {
  id: string;
  name: string;
  /** Was man dafür tun muss */
  need: string;
  /** Sprite: Sheet + Animation (`{ore}` wird ersetzt) */
  sheet: string;
  anim: string;
  /** Schon da? count = gesammelte Brocken, giga = Riesenbrocken */
  has: (count: number, giga: number) => boolean;
  /** Fortschritt 0..1 */
  frac: (count: number, giga: number) => number;
}
const stage = (lvl: number, name: string, sheet: string, anim: string): StickerDef => ({
  id: 'l' + lvl, name, need: `${fmt(zoneNeed(lvl))} Brocken (Sammel-Stufe ${lvl})`, sheet, anim,
  has: c => c >= zoneNeed(lvl), frac: c => Math.min(1, c / zoneNeed(lvl)),
});
export const STICKERS: StickerDef[] = [
  { id: 'first', name: 'Erster Fund', need: 'Den ersten Brocken abbauen', sheet: 'zone_ore', anim: '{ore}_poor',
    has: c => c >= 1, frac: c => Math.min(1, c) },
  stage(1, 'Kleine Sammlung', 'zone_ore', '{ore}'),
  stage(2, 'Volle Tasche', 'zone_ore', '{ore}_rich'),
  { id: 'giga', name: 'Riesenbrocken', need: 'Einen Riesenbrocken finden', sheet: 'zone_ore_giga', anim: '{ore}',
    has: (_c, g) => g >= 1, frac: (_c, g) => Math.min(1, g) },
  stage(3, 'Schatzkiste', 'ore', '{ore}'),
  stage(4, 'Sammler-Stolz', 'zone_ore_giga', '{ore}'),
  { id: 'giga5', name: 'Riesen-Fünf', need: '5 Riesenbrocken finden', sheet: 'zone_ore_giga', anim: '{ore}',
    has: (_c, g) => g >= 5, frac: (_c, g) => Math.min(1, g / 5) },
  stage(5, 'Erz-Meister', 'zone_ore', '{ore}_rich'),
];
export function stickersOf(count: number, giga: number): number {
  return STICKERS.filter(st => st.has(count, giga)).length;
}
export function pageDone(_z: ZoneDef, count: number, giga: number): boolean {
  return stickersOf(count, giga) >= STICKERS.length;
}
/** Album gesamt: Sticker gesammelt / alle. */
export function albumTotal(counts: Record<string, number> | undefined, giga: Record<string, number> | undefined): { have: number; all: number; pages: number } {
  let have = 0, pages = 0;
  for (const z of ZONES) {
    const c = counts?.[z.ore] || 0, g = giga?.[z.ore] || 0;
    have += stickersOf(c, g);
    if (pageDone(z, c, g)) pages++;
  }
  return { have, all: ZONES.length * STICKERS.length, pages };
}

// ---------------- Ereignisse ----------------
export interface ZoneEventDef { id: ZoneEventId; name: string; sub: string; dur: number; color: string; icon: string }
export const ZONE_EVENTS: Record<ZoneEventId, ZoneEventDef> = {
  spore: { id: 'spore', name: 'Sporenflug', sub: 'leuchtende Sporen: Krümel flitzen schneller', dur: 20, color: '#c8ff8a', icon: 'ev_spore' },
  quake: { id: 'quake', name: 'Einsturz!', sub: 'Geröll fällt in die Gänge: leicht abzubauen, viel Loot', dur: 6, color: '#ffcf8a', icon: 'ev_quake' },
  spring: { id: 'spring', name: 'Quelle', sub: 'Wasser weicht den Stein ringsum auf', dur: 18, color: '#8fd3ff', icon: 'ev_spring' },
  crystal: { id: 'crystal', name: 'Kristallregen', sub: 'Kristalle prasseln herab: Erz und Splitter', dur: 14, color: '#d7a6ff', icon: 'ev_crystal' },
  rift: { id: 'rift', name: 'Erzriss', sub: 'ein leuchtender Riss: Blöcke darin ×5 wert', dur: 30, color: '#e0b0ff', icon: 'ev_rift' },
  lava: { id: 'lava', name: 'Lava-Fluss', sub: 'Lava schmilzt Blöcke und erstarrt zu wertvoller Kruste', dur: 16, color: '#ff8a3d', icon: 'ev_lava' },
};

/**
 * Sekunden bis zum nächsten Ereignis (Zufall dazu kommt in der Welt). Seit 0.10.16 seltener (vorher 150 s),
 * dafür dauern sie länger (EVENT_DUR_BASE) und haben eine Seltenheit.
 */
export function eventEvery(lvl: number): number { return 240 * Math.pow(0.88, lvl); }
/** Grund-Dauer aller Ereignisse ×1,4 (Wunsch der Person: seltener, dafür länger). */
export const EVENT_DUR_BASE = 1.4;

// ---------------- Seltenheit der Ereignisse ----------------
export type EventRarity = 'normal' | 'selten' | 'episch' | 'legendaer';
export interface EventRarityDef { id: EventRarity; name: string; color: string; chance: number; dur: number; power: number }
/**
 * Jedes Ereignis würfelt eine Seltenheit. Seltenere dauern länger und wirken etwas stärker.
 * Im Schnitt (Gewichte × Dauer × Wirkung) ≈ ×1,15; zusammen mit ×1,4 Dauer und ×1/1,6 Häufigkeit bleibt die
 * Ereignis-Wirkung je Stunde etwa gleich wie vorher (Balancing).
 */
export const EVENT_RARITIES: EventRarityDef[] = [
  { id: 'normal', name: '', color: '', chance: 0.7, dur: 1, power: 1 },
  { id: 'selten', name: 'Selten', color: '#5aa0ff', chance: 0.22, dur: 1.3, power: 1.15 },
  { id: 'episch', name: 'Episch', color: '#c77dff', chance: 0.07, dur: 1.7, power: 1.35 },
  { id: 'legendaer', name: 'Legendär', color: '#ffd04d', chance: 0.01, dur: 2.2, power: 1.6 },
];
export const RARITY_BY_ID = Object.fromEntries(EVENT_RARITIES.map(r => [r.id, r])) as Record<EventRarity, EventRarityDef>;
/** Seltenheit würfeln (r: 0..1). `luck` > 1 verschiebt etwas zu den seltenen (Höhlen-Geschichten, letzte Kapitel). */
export function rollEventRarity(r: number, luck = 1): EventRarityDef {
  let rest = 1 - r;
  for (let i = EVENT_RARITIES.length - 1; i >= 1; i--) {
    const d = EVENT_RARITIES[i];
    rest -= d.chance * luck;
    if (rest < 0) return d;
  }
  return EVENT_RARITIES[0];
}
/** Dauer-Faktor der Ereignisse. */
export function eventDur(lvl: number): number { return 1 + 0.15 * lvl; }
/** Wie stark die Ereignisse wirken (Wert/Schaden). */
export function eventPower(lvl: number): number { return 1 + 0.25 * lvl; }

export const ZONE_UPGRADES: UpgradeDef[] = [
  { id: 'hoehlenkunde', name: 'Höhlenkunde', group: 'Feld', baseCost: 600, growth: 2.6, max: 10, unlockOre: 400,
    effect: l => `Zonen-Ereignisse etwa alle ${fmt(eventEvery(l))} s` },
  { id: 'ereignisdauer', name: 'Lange Ereignisse', group: 'Feld', baseCost: 1500, growth: 3, max: 8, unlockOre: 1200,
    effect: l => `Ereignisse dauern ${pct(eventDur(l))}, wirken ${pct(eventPower(l))}` },
  { id: 'zonenerz', name: 'Zonen-Spürsinn', group: 'Feld', baseCost: 900, growth: 2.8, max: 10, unlockOre: 700,
    effect: l => `${pct(zoneOreShare(l))} der Erzadern sind Zonen-Erz` },
];
/** Anteil der Erzadern, die aus dem Zonen-Erz der Tiefe bestehen. */
export function zoneOreShare(lvl: number): number { return 0.12 + 0.03 * lvl; }
