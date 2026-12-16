// Runde 8: Ereignis-Ketten („Höhlen-Geschichten“) und Dorf-Wetter. Nur Zahlen und Texte, die Welt-Teile stehen in
// world/stories.ts und world/weather.ts. Alle Wirkungen sind zeitlich begrenzt oder gedeckelt (Balancing-Regel).
import { pct } from '../format';
import type { ZoneEventId } from './zones';
import type { UpgradeDef } from './upgrades';

// ---------------- Ereignis-Ketten ----------------
export interface StoryDef {
  id: string;
  name: string;
  /** Ereignisse der Reihe nach; das erste löst die Geschichte aus */
  steps: ZoneEventId[];
  /** Erzähl-Text zu jedem Folge-Schritt (steps[1], steps[2], ...) */
  texts: string[];
  /** erst ab dieser Zone (Index in ZONES), damit keine Lava im Wurzelwerk fließt */
  minZone: number;
  color: string;
  /** erst ab dieser Tiefe (m, Mitte der Ebene): Geschichten für Mitte und Endgame */
  minDepth?: number;
  /** goldene Truhe am Ende: sicheres Rubbellos und mehr Splitter */
  gold?: boolean;
}

export const STORIES: StoryDef[] = [
  { id: 'pilzdecke', name: 'Die bröckelnde Pilzdecke', steps: ['spore', 'quake', 'spore'], minZone: 1, color: '#c8ff8a',
    texts: ['Die Pilze wachsen in die Ritzen: die Decke bröckelt!', 'Aus dem Geröll steigen frische Sporen auf'] },
  { id: 'quelle', name: 'Die verschüttete Quelle', steps: ['quake', 'spring', 'spore'], minZone: 2, color: '#8fd3ff',
    texts: ['Das Geröll gibt eine Quelle frei', 'Feuchte Luft: überall sprießen Leuchtpilze'] },
  { id: 'funkelgrotte', name: 'Die Funkelgrotte', steps: ['spring', 'crystal', 'quake'], minZone: 3, color: '#d7a6ff',
    texts: ['Das Wasser spült Kristalle aus der Decke', 'Die Decke ist hohl: alles stürzt ein!'] },
  { id: 'kristallherz', name: 'Das Kristallherz', steps: ['crystal', 'rift', 'crystal'], minZone: 4, color: '#e0b0ff',
    texts: ['Die Kristalle zeigen auf einen leuchtenden Riss', 'Der Riss bricht auf: das Kristallherz regnet herab'] },
  { id: 'dampfkessel', name: 'Der Dampfkessel', steps: ['lava', 'spring', 'rift'], minZone: 5, color: '#ff8a3d',
    texts: ['Wasser trifft auf Lava: zischend steigt Dampf auf', 'Der Dampf sprengt einen Erzriss frei'] },
  { id: 'tiefenbeben', name: 'Das Tiefenbeben', steps: ['rift', 'quake', 'lava'], minZone: 5, color: '#ffd23f',
    texts: ['Der Riss lässt den Berg beben', 'Aus der Tiefe quillt Lava nach'] },
  // Runde 11: mehr Geschichten für die Mitte und tief unten (4 Kapitel, goldene Truhe)
  { id: 'irrlichter', name: 'Die Irrlichter', steps: ['spore', 'spring', 'crystal'], minZone: 3, minDepth: 45, color: '#a8ffe0',
    texts: ['Die Lichter tanzen zum Wasser hinunter', 'Wo sie ins Wasser tauchen, wachsen Kristalle'] },
  { id: 'zwergenschmiede', name: 'Die vergessene Schmiede', steps: ['crystal', 'quake', 'rift', 'crystal'], minZone: 4, minDepth: 85, color: '#ffc66a', gold: true,
    texts: ['Hammerschläge im Stein? Die Wand bricht auf!', 'Dahinter glüht eine alte Erzader', 'Die Schmiede ist wach: frische Kristalle!'] },
  { id: 'feuerkristall', name: 'Der Feuerkristall', steps: ['lava', 'crystal', 'rift'], minZone: 5, minDepth: 150, color: '#ff6a4a',
    texts: ['Die Lava kühlt ab und funkelt', 'Ein Kristall voller Feuer sprengt den Fels'] },
  { id: 'erwachen', name: 'Das Erwachen der Tiefe', steps: ['quake', 'rift', 'lava', 'crystal'], minZone: 5, minDepth: 200, color: '#ff6a8a', gold: true,
    texts: ['Etwas Großes dreht sich im Schlaf um', 'Es atmet aus: heiße Lava steigt auf', 'Es schläft wieder ein und hinterlässt Kristalle'] },
  { id: 'sternenkern', name: 'Der Sternenkern', steps: ['crystal', 'spring', 'lava', 'rift'], minZone: 5, minDepth: 240, color: '#fff2a0', gold: true,
    texts: ['Die Kristalle spiegeln ein fernes Sternenlicht', 'Glühend heiß: hier ist ein Stern eingeschlagen', 'Der Stern bricht auf und zeigt sein Herz'] },
];
export const STORY_BY_ID: Record<string, StoryDef> = Object.fromEntries(STORIES.map(d => [d.id, d]));

/** Geschichten, die nach diesem Ereignis in dieser Zone beginnen können. */
export function storiesFor(ev: ZoneEventId, zone: number, depth = Infinity, rnd = Math.random()): StoryDef[] {
  const ok = STORIES.filter(d => d.steps[0] === ev && zone >= d.minZone && depth >= (d.minDepth ?? 0));
  // tief unten haben die neuen Tiefen-Geschichten Vorrang (die alten kommen trotzdem noch vor)
  const deep = ok.filter(d => d.minDepth && depth - d.minDepth < 120);
  return deep.length && rnd < 0.6 ? deep : ok;
}
/** Goldene Truhe: so viele Splitter mehr */
export const GOLD_CHEST_SHARDS = 3;
/** Chance, dass nach einem Ereignis eine Geschichte beginnt (Upgrade „Höhlen-Geschichten“). Gedeckelt. */
export function storyChance(lvl: number): number { return Math.min(0.6, 0.25 + 0.07 * lvl); }
/** Pause zwischen zwei Kapiteln (Sekunden). */
export const STORY_PAUSE = 4;
/** Truhe am Ende: so viele Sekunden Erz-Rate (je Kapitel mehr). Bonus-Erz, zählt nicht in die Rate. */
export function storyOreSec(steps: number): number { return 30 + 10 * steps; }
export function storyShards(steps: number): number { return 1 + steps; }

export const STORY_UPGRADES: UpgradeDef[] = [
  { id: 'geschichten', name: 'Höhlen-Geschichten', group: 'Feld', baseCost: 4000, growth: 3.2, max: 5, unlockOre: 3000, needDepth: 30,
    effect: l => `${pct(storyChance(l))} Chance, dass ein Ereignis eine Geschichte startet` },
];

// ---------------- Wetter im Dorf ----------------
export type WeatherId = 'klar' | 'regen' | 'schnee' | 'nebel' | 'sterne' | 'regenbogen' | 'sturm' | 'gewitter';
export interface WeatherDef {
  id: WeatherId;
  name: string;
  /** Meldung beim Beginn (leer = keine) */
  sub: string;
  color: string;
  /** Dauer in Sekunden: [min, max] */
  dur: [number, number];
  /** Gewicht am Tag / in der Nacht (0 = nie) */
  day: number;
  night: number;
  /** leichte Wirkung, solange das Wetter voll da ist */
  ore?: number;
  dmg?: number;
  /** Zonen-Ereignisse kommen so viel schneller */
  events?: number;
  /** Grund-Wind 0..1 (Rauch, Blätter, Fähnchen, Regen und Schnee wehen schräg) */
  wind?: number;
}

export const WEATHER: Record<WeatherId, WeatherDef> = {
  klar: { id: 'klar', name: 'Klarer Himmel', sub: '', color: '#bfe6ff', dur: [150, 300], day: 4, night: 3 },
  regen: { id: 'regen', name: 'Regen', sub: 'der Regen spült Erz frei: Erz +5 %', color: '#8fb8ff', dur: [120, 240], day: 3, night: 2, ore: 1.05, wind: 0.3 },
  schnee: { id: 'schnee', name: 'Schnee', sub: 'frische kalte Luft: Schaden +5 %', color: '#ffffff', dur: [150, 270], day: 1, night: 2, dmg: 1.05, wind: 0.28 },
  nebel: { id: 'nebel', name: 'Nebel', sub: 'geheimnisvoll: Zonen-Ereignisse kommen öfter', color: '#c9bfe0', dur: [100, 200], day: 1, night: 2, events: 1.25, wind: 0.06 },
  sterne: { id: 'sterne', name: 'Sternschnuppen-Nacht', sub: 'Sternenstaub fällt ins Dorf: anklicken lohnt sich', color: '#ffe38a', dur: [90, 180], day: 0, night: 3 },
  regenbogen: { id: 'regenbogen', name: 'Regenbogen!', sub: 'nach dem Regen: Erz +10 %', color: '#ff9ad0', dur: [45, 75], day: 0, night: 0, ore: 1.1 },
  sturm: { id: 'sturm', name: 'Sturm', sub: 'der Wind rüttelt am Berg: Zonen-Ereignisse kommen öfter', color: '#a9c4e8', dur: [90, 170], day: 1, night: 1, events: 1.15, wind: 0.9 },
  gewitter: { id: 'gewitter', name: 'Gewitter', sub: 'Blitze schlagen ein und bringen Blitz-Erz', color: '#e6dcff', dur: [90, 160], day: 1, night: 1, wind: 0.55 },
};
/** Wind bei ruhigem Wetter (je nach Wetter etwas mehr, siehe WeatherDef.wind) */
export const WIND_CALM = 0.18;
/** Gewitter: alle so viele Sekunden ein Blitz */
export const LIGHTNING_EVERY: [number, number] = [9, 22];
/** Blitz-Erz: so viele Sekunden Erz-Rate je Einschlag (Bonus-Erz, klein) */
export const LIGHTNING_ORE_SEC = 1.5;
/** Chance auf einen Regenbogen, wenn Regen am Tag aufhört. */
export const RAINBOW_CHANCE = 0.5;
/** Sternenstaub: alle so viele Sekunden eine Sternschnuppe, die im Dorf landet */
export const STAR_EVERY: [number, number] = [5, 10];
/** Sternenstaub liegt so lange, dann sammelt er sich selbst ein */
export const STAR_LIFE = 8;
/** Wert eines Sternenstaubs: Sekunden Erz-Rate; angeklickt ×STAR_CLICK */
export const STAR_ORE_SEC = 3;
export const STAR_CLICK = 3;
/** Ein- und Ausblenden des Wetters (Sekunden) */
export const WEATHER_FADE = 8;

/** Wählt das nächste Wetter. rnd: 0..1, night: ob es gerade Nacht ist. Wechselt nie zweimal zum selben Wetter. */
export function nextWeather(prev: WeatherId, night: boolean, rnd: number): WeatherId {
  const opts = (Object.values(WEATHER) as WeatherDef[]).filter(w => w.id !== prev && (night ? w.night : w.day) > 0);
  const sum = opts.reduce((a, w) => a + (night ? w.night : w.day), 0);
  let r = rnd * sum;
  for (const w of opts) { r -= night ? w.night : w.day; if (r < 0) return w.id; }
  return opts[opts.length - 1].id;
}
