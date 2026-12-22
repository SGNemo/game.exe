// Erfolge (Achievements): bleiben für immer (auch über Kernbruch) und geben Gems.
// Gems kauft man im Gem-Laden: Krümel-Skins, UI-Themes und Titel (data/cosmetics.ts).
// Ein Erfolg = eine Kennzahl aus dem Spielstand + ein Ziel. Stufen-Reihen (I, II, III ...) erzeugt series().
import { oreTxt } from '../coins';
import { wardensBeaten } from './monsters';
import type { GameState } from '../state';
import { CARDS, CORE_CARDS } from './cards';
import { SETS, setOwned } from './sets';
import { RELICS } from './treasure';
import { BUILDINGS } from './village';
import { krumelLevel } from './rewards';
import { fmt } from '../format';
import { shinyCards, shinySets, totalStars } from './fusion';
import { albumTotal } from './zones';
import { STORIES } from './stories';
import { CURIO_MAIN, dateCount, mainCount } from './curios';
import { WONDERS, wonderGolds, wonderKinds } from './wonders';

export type AchCat = 'abbau' | 'tiefe' | 'kruemel' | 'plinko' | 'glueck' | 'packs' | 'dorf' | 'monster' | 'kern' | 'spieler' | 'geheim';

/** Kategorien in Anzeige-Reihenfolge, mit Icon (ui_icons) und Farbe. */
export const ACH_CATS: { id: AchCat; name: string; icon: string; color: string }[] = [
  { id: 'abbau', name: 'Abbau', icon: 'block', color: '#c9a27a' },
  { id: 'tiefe', name: 'Tiefe', icon: 'depth', color: '#7aa8ff' },
  { id: 'kruemel', name: 'Krümel', icon: 'krumel', color: '#ffd166' },
  { id: 'plinko', name: 'Plinko', icon: 'plinko', color: '#5ae0ff' },
  { id: 'glueck', name: 'Glück', icon: 'gamble', color: '#8af07a' },
  { id: 'packs', name: 'Packs & Karten', icon: 'pack', color: '#c77dff' },
  { id: 'dorf', name: 'Dorf', icon: 'village', color: '#ffb36a' },
  { id: 'monster', name: 'Monster', icon: 'monster', color: '#ff7a7a' },
  { id: 'kern', name: 'Kern', icon: 'core', color: '#ff6ad5' },
  { id: 'spieler', name: 'Spieler', icon: 'level', color: '#7aff9a' },
  { id: 'geheim', name: 'Geheim', icon: 'special', color: '#e8f0ff' },
];

/** Stufen: Farbe und Gems. Höhere Stufe = größerer Freischalt-Moment. 0.10.x: etwas weniger Gems (vorher 5/10/20/40/75), der Laden war zu schnell leer. */
export const TIERS = [
  { name: 'Bronze', color: '#d08a50', gems: 4 },
  { name: 'Silber', color: '#c8d4e0', gems: 8 },
  { name: 'Gold', color: '#ffd04d', gems: 15 },
  { name: 'Platin', color: '#7af0e0', gems: 30 },
  { name: 'Diamant', color: '#b8a0ff', gems: 60 },
] as const;
export type Tier = 0 | 1 | 2 | 3 | 4;

/** Was ein Erfolg zum Prüfen bekommt: Spielstand plus ein paar Laufzeit-Werte. */
export interface AchCtx {
  s: GameState;
  /** Krümel im Schwarm gerade (Laufzeit); ohne Spiel geschätzt */
  krumel?: number;
  /** Uhrzeit (für Geheim-Erfolge) */
  now?: Date;
}

export interface AchDef {
  id: string;
  cat: AchCat;
  name: string;
  desc: string;
  tier: Tier;
  goal: number;
  get: (c: AchCtx) => number;
  /** Geheim: Name und Text erst nach dem Freischalten sichtbar */
  secret?: boolean;
  /** Anzeige des Fortschritts (Standard: Zahl) */
  show?: (v: number) => string;
}

export const achGems = (a: AchDef) => TIERS[a.tier].gems;

// ---------------- Kennzahlen ----------------
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + (b || 0), 0);
const count = (o: Record<string, number>) => Object.values(o).filter(v => v > 0).length;
const up = (s: GameState, id: string) => s.upgrades[id] || 0;
const krumelCount = (c: AchCtx) => c.krumel ?? up(c.s, 'more') + 3;
const kinds = (s: GameState) => 1 + CARDS.filter(c => c.kind === 'Krümel-Art' && (s.cards[c.id] || 0) > 0).length;
const cardsOf = (s: GameState, r: string) => CARDS.filter(c => c.rarity === r && (s.cards[c.id] || 0) > 0).length;
const setsDone = (s: GameState) => SETS.filter(st => setOwned(st, s.cards) === st.cards.length).length;
const bestKrumel = (s: GameState) => {
  let best = 0;
  for (const arr of Object.values(s.crew)) for (const xp of arr) if (xp > best) best = xp;
  return best > 0 ? krumelLevel(best) : 0;
};
const buildings = (s: GameState) => BUILDINGS.filter(b => up(s, b) > 0).length;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/**
 * Stufen-Reihe: gleiche Kennzahl, steigende Ziele. Die Stufe (Bronze..Diamant) wächst über die Reihe.
 * names: ein Name je Ziel, oder ein Name, an den I, II, III ... gehängt wird.
 */
function series(id: string, cat: AchCat, names: string[] | string, desc: (g: number) => string, get: AchDef['get'], goals: number[], o: { minTier?: number; show?: (v: number) => string } = {}): AchDef[] {
  const minT = o.minTier ?? 0;
  return goals.map((goal, i) => ({
    id: `${id}_${i + 1}`,
    cat,
    name: Array.isArray(names) ? names[i] ?? `${names[names.length - 1]} ${ROMAN[i]}` : `${names} ${ROMAN[i]}`,
    desc: desc(goal),
    tier: Math.min(4, minT + Math.floor((i * (5 - minT)) / goals.length)) as Tier,
    goal,
    get,
    show: o.show,
  }));
}
const one = (id: string, cat: AchCat, name: string, desc: string, tier: Tier, get: AchDef['get'], goal = 1, secret = false): AchDef => ({ id, cat, name, desc, tier, goal, get, secret });
const m = (v: number) => `${v} m`;
const dur = (sec: number) => sec >= 3600 ? `${Math.floor(sec / 3600)} Std` : `${Math.floor(sec / 60)} Min`;

export const ACHIEVEMENTS: AchDef[] = [
  // ---- Abbau ----
  ...series('blocks', 'abbau', ['Erster Bissen', 'Bröselbande', 'Steinbeißer', 'Bergverputzer', 'Würfelfresser', 'Weltenverspeiser'],
    g => `Baue ${fmt(g)} Blöcke ab`, c => c.s.totals.blocks, [100, 1000, 10000, 100000, 1e6, 1e7]),
  ...series('layers', 'abbau', ['Durchgebrochen', 'Stockwerk für Stockwerk', 'Schichtarbeit', 'Lagenleger', 'Schichtende', 'Ebenen-Ewigkeit'],
    g => `Schaffe ${fmt(g)} Ebenen`, c => c.s.totals.layers, [1, 5, 20, 50, 100, 250]),
  ...series('ore', 'abbau', ['Erste Krümel Erz', 'Säckchen voll', 'Erz-Händler', 'Erz-Baron', 'Erz-Drache', 'Erz-Universum'],
    g => `Verdiene insgesamt ${oreTxt(g)}`, c => c.s.totals.ore, [1000, 1e5, 1e7, 1e9, 1e12, 1e15]),
  ...series('clicks', 'abbau', ['Anstupser', 'Fähnchen-Fan', 'Wegweiser', 'Bauleiter'],
    g => `Markiere ${fmt(g)} Blöcke`, c => c.s.totals.clicks, [10, 100, 500, 2000]),

  // ---- Tiefe ----
  ...series('depth', 'tiefe', ['Kellerkind', 'Maulwurf-Ehren', 'Tiefe Schächte', 'Dunkelgräber', 'Kernnah', 'Unterwelt', 'Abgrund', 'Bodenlos'],
    g => `Erreiche ${g} m Tiefe`, c => c.s.totals.maxDepth, [10, 25, 40, 80, 140, 200, 300, 500], { show: m }),

  // ---- Krümel ----
  ...series('crew', 'kruemel', ['Kleine Truppe', 'Schwarm', 'Großfamilie', 'Krümel-Armee', 'Krümel-Lawine'],
    g => `Habe ${g} Krümel gleichzeitig`, krumelCount, [5, 15, 30, 60, 100]),
  ...series('kinds', 'kruemel', ['Bunte Mischung', 'Vielfalt', 'Sammelsurium', 'Krümel-Zoo', 'Alle Sorten'],
    g => `Habe ${g} verschiedene Krümel-Arten`, c => kinds(c.s), [2, 5, 10, 15, 20]),
  ...series('klvl', 'kruemel', ['Lehrling', 'Geselle', 'Meister', 'Veteran', 'Legende', 'Krümel-Gott'],
    g => `Bring einen Krümel auf Level ${g}`, c => bestKrumel(c.s), [5, 10, 20, 35, 50, 60]),
  ...series('shiny', 'kruemel', ['Glitzer!', 'Funkelbande', 'Shiny-Jäger', 'Shiny-Sammler'],
    g => `Finde ${g} Shiny-Krümel`, c => c.s.totals.shinies, [1, 5, 20, 50], { minTier: 1 }),

  // ---- Plinko ----
  ...series('balls', 'plinko', ['Erster Wurf', 'Kugelregen', 'Kugelsturm', 'Kugel-Lawine', 'Kugelmeer', 'Kugeluniversum'],
    g => `Lass ${fmt(g)} Kugeln durchs Nagelbrett rollen`, c => c.s.totals.balls, [100, 1000, 10000, 100000, 1e6, 1e7]),
  ...series('rows', 'plinko', 'Nagel-Architekt', g => `Baue das Nagelbrett auf ${g} Ausbaustufen`, c => up(c.s, 'boardrows'), [1, 5, 10]),
  ...series('bins', 'plinko', 'Fächer-Feinschliff', g => `Verbessere die Fächer ${g}-mal`, c => up(c.s, 'bins'), [1, 10, 25]),

  // ---- Glück ----
  ...series('spins', 'glueck', ['Einarmiger Bandit', 'Stammgast', 'Walzen-Fan', 'Automaten-Flüsterer', 'Glücksritter'],
    g => `Dreh ${fmt(g)}-mal am Glücksautomaten`, c => c.s.gamble.spins, [1, 25, 100, 500, 2000]),
  ...series('jackpot', 'glueck', ['JACKPOT!', 'Glückssträhne', 'Jackpot-König'],
    g => `Knacke ${g} Jackpot${g > 1 ? 's' : ''}`, c => c.s.gamble.jackpots, [1, 5, 25], { minTier: 2 }),
  // Runde 10: Plinko-Spaß
  ...series('stern', 'glueck', ['Sternschnuppe', 'Sternenfänger', 'Sternenregen'],
    g => `Triff ${g}-mal einen leuchtenden Sternen-Nagel`, c => c.s.gamble.stars || 0, [1, 25, 150], { minTier: 1 }),
  ...series('ballon', 'glueck', ['Peng!', 'Ballon-Jäger', 'Luftikus'],
    g => `Lass ${g} Glücks-Ballon${g > 1 ? 's' : ''} platzen`, c => c.s.gamble.balloons || 0, [1, 10, 50], { minTier: 1 }),
  ...series('rubbel', 'glueck', ['Rubbel-Neuling', 'Rubbel-Fan', 'Rubbel-Profi', 'Rubbel-König'],
    g => `Rubbel ${fmt(g)} Los${g > 1 ? 'e' : ''} frei`, c => c.s.gamble.scratched || 0, [1, 25, 100, 400]),
  ...series('doppelt', 'glueck', ['Mutig!', 'Zocker', 'Hasardeur'],
    g => `Gewinne ${g}-mal bei Doppelt oder nichts`, c => c.s.gamble.donWins || 0, [1, 10, 50], { minTier: 1 }),
  ...series('ultra', 'glueck', ['Ultra!', 'Ultra-Sammler', 'Ultra-Jäger', 'Ultra-Legende'],
    g => `Kaufe ${g} Stufen im Ultra-Laden`, c => sum(c.s.ultraUps), [1, 5, 15, 30], { minTier: 1 }),

  // ---- Packs & Karten ----
  ...series('packs', 'packs', ['Raschel raschel', 'Pack-Fan', 'Pack-Süchtig', 'Pack-Profi', 'Pack-Legende', 'Pack-Universum'],
    g => `Öffne ${fmt(g)} Packs`, c => c.s.packsOpened, [1, 10, 50, 200, 500, 1000]),
  ...series('cards', 'packs', ['Sammelalbum', 'Halbes Album', 'Dickes Album', 'Fast komplett', 'Alle Karten!'],
    g => `Besitze ${g} verschiedene Karten`, c => count(c.s.cards), [5, 12, 20, 30, CORE_CARDS.length]),
  ...series('epic', 'packs', 'Episch!', g => `Besitze ${g} epische Karte${g > 1 ? 'n' : ''}`, c => cardsOf(c.s, 'epic'), [1, 5, 10], { minTier: 1 }),
  ...series('legend', 'packs', ['Legendär!', 'Legenden-Trio', 'Ruhmeshalle'], g => `Besitze ${g} legendäre Karte${g > 1 ? 'n' : ''}`, c => cardsOf(c.s, 'legendary'), [1, 3, 6], { minTier: 2 }),
  ...series('sets', 'packs', ['Set komplett', 'Set-Sammler', 'Set-Meister'], g => `Vervollständige ${g} Karten-Set${g > 1 ? 's' : ''}`, c => setsDone(c.s), [1, 3, SETS.length], { minTier: 1 }),
  ...series('cardlvl', 'packs', 'Aufgelevelt', g => `Bring eine Karte auf Level ${g}`, c => Math.max(0, ...Object.values(c.s.cards)), [3, 5, 8, 10]),
  // Runde 7: Karten-Fusion und Erz-Album
  ...series('fuse', 'packs', ['Erste Fusion', 'Glitzer-Regal', 'Shiny-Galerie', 'Alles glänzt'], g => `Besitze ${g} Shiny-Karte${g > 1 ? 'n' : ''}`, c => shinyCards(c.s.fused), [1, 10, 25, CORE_CARDS.length], { minTier: 1 }),
  ...series('stars', 'packs', 'Sternenstaub', g => `Sammle ${g} Shiny-Sterne`, c => totalStars(c.s.fused), [10, 50, 120]),
  ...series('shinyset', 'packs', ['Glänzendes Set', 'Glanz-Kollektion'], g => `Mach ${g} Karten-Set${g > 1 ? 's' : ''} ganz zu Shinys`, c => shinySets(c.s.fused), [1, 4], { minTier: 2 }),
  ...series('sticker', 'abbau', ['Sticker-Fan', 'Klebe-Profi', 'Sticker-Sammler', 'Album-Held'], g => `Sammle ${g} Sticker im Erz-Album`, c => albumTotal(c.s.zoneOre, c.s.zoneGiga).have, [3, 12, 30, 48]),
  ...series('pages', 'abbau', ['Seite voll!', 'Halbes Album', 'Album komplett'], g => `Fülle ${g} Seite${g > 1 ? 'n' : ''} im Erz-Album`, c => albumTotal(c.s.zoneOre, c.s.zoneGiga).pages, [1, 3, 6], { minTier: 1 }),
  // Runde 8: Höhlen-Geschichten und Wetter
  ...series('story', 'abbau', ['Es war einmal …', 'Geschichten-Erzähler', 'Höhlen-Chronist', 'Sagen-Sammler'], g => `Erlebe ${g} Höhlen-Geschichte${g > 1 ? 'n' : ''} bis zur Truhe`, c => Object.values(c.s.stories || {}).reduce((a, b) => a + b, 0), [1, 10, 40, 100]),
  ...series('storyall', 'abbau', ['Neue Kapitel', 'Alle Geschichten'], g => `Erlebe ${g} verschiedene Höhlen-Geschichten`, c => count(c.s.stories || {}), [3, STORIES.length], { minTier: 1 }),
  // Runde 11: Wunder-Galerie
  ...series('wonder', 'abbau', ['Staunen', 'Wunder-Wanderer', 'Wunder-Kenner', 'Alle Wunder!'], g => `Entdecke ${g} verschiedene Wunder in den Höhlen`, c => wonderKinds(c.s).size, [1, 4, 8, WONDERS.length]),
  ...series('storydeep', 'abbau', ['Tiefe Sagen', 'Sagen der Tiefe'], g => `Erlebe ${g} goldene Höhlen-Geschichten`, c => STORIES.filter(d => d.gold).reduce((a, d) => a + (c.s.stories?.[d.id] || 0), 0), [1, 10], { minTier: 1 }),
  // Runde 16: Dorffeste und Festgeschenke (zählen über alle Läufe)
  ...series('fests', 'dorf', ['Festgast', 'Festfreund', 'Festkönig'], g => `Feiere ${g} Dorffeste`, c => c.s.totals.fests || 0, [1, 12, 50]),
  ...series('festgift', 'dorf', ['Ballonfänger', 'Geschenkejäger'], g => `Fange ${g} Festgeschenke am Ballon`, c => c.s.totals.festGifts || 0, [1, 15]),
  ...series('stardust', 'dorf', ['Sternenfänger', 'Wunschkind', 'Sternenhüter'], g => `Klicke ${g}× auf Sternenstaub im Dorf`, c => c.s.wx?.stars || 0, [1, 15, 60]),
  ...series('relics', 'packs', ['Schatzsucher', 'Museum', 'Alle Schätze'], g => `Finde ${g} verschiedene Fundstücke`, c => count(c.s.relics), [1, 6, RELICS.length], { minTier: 1 }),

  // ---- Dorf ----
  ...series('house', 'dorf', ['Dach überm Kopf', 'Nachbarschaft', 'Siedlung', 'Kleinstadt'], g => `Baue ${g} Häuser (in einem Lauf)`, c => up(c.s, 'house'), [1, 5, 10, 20]),
  ...series('build', 'dorf', ['Bauherr', 'Dorfplaner', 'Baumeister', 'Stadtplaner'], g => `Habe ${g} verschiedene Gebäude (in einem Lauf)`, c => buildings(c.s), [1, 4, 8, BUILDINGS.length]),
  ...series('floors', 'dorf', ['Aufgestockt', 'Hochhaus-Fan', 'Wolkenkratzer'], g => `Setze ${g} Stockwerke auf`, c => up(c.s, 'floors'), [1, 10, 40]),

  // ---- Monster ----
  one('mon_seen', 'monster', 'Was war das?!', 'Begegne deinem ersten Monster', 0, c => c.s.monster.seen),
  ...series('kills', 'monster', ['Mutig!', 'Monster-Schreck', 'Monster-Jäger', 'Glibber-Ernte', 'Schrecken der Tiefe'],
    g => `Besiege ${fmt(g)} Monster`, c => c.s.monster.kills, [1, 25, 100, 500, 2000]),
  ...series('revive', 'monster', ['Zweite Chance', 'Krümel-Doktor', 'Wiederbeleber'], g => `Hol ${g} Krümel vom Friedhof zurück`, c => c.s.monster.revived, [1, 25, 100]),
  ...series('boss', 'monster', ['Kronenjäger', 'Boss-Bezwinger', 'Königsmacher'], g => `Besiege ${g} Boss-Monster`, c => c.s.monster.bosses || 0, [1, 5, 25], { minTier: 1 }),
  ...series('warden', 'monster', ['Wächter-Bezwinger', 'Schichten-Held', 'Hüter der Hüter'], g => `Besiege ${g} verschiedene Wächter der Kern-Schichten`, c => wardensBeaten(c.s), [1, 3, 6], { minTier: 1 }),
  ...series('nest', 'monster', ['Nesträumer', 'Höhlen-Putzer', 'Brutkasten-Schreck'], g => `Zerstöre ${g} Monster-Nester`, c => c.s.monster.nests || 0, [1, 10, 50]),
  ...series('trap', 'monster', ['Klebrige Sache', 'Fallensteller', 'Glibber-Ingenieur'], g => `Fang ${g} Monster mit Fallen`, c => c.s.monster.trapped || 0, [1, 25, 200]),
  // Tiergarten (Runde 6)
  ...series('zoo_fed', 'dorf', ['Futterkrippe', 'Tierfreund', 'Zoo-Koch'], g => `Füttere ${g}-mal ein Tier`, c => Object.values(c.s.zoo?.fed || {}).reduce((a, b) => a + b, 0), [1, 50, 500]),
  ...series('zoo_baby', 'dorf', ['Nachwuchs!', 'Kinderstube', 'Großfamilie'], g => `Bekomme ${g} Tierbabys`, c => Object.values(c.s.zoo?.babies || {}).reduce((a, b) => a + b, 0), [1, 5, 20], { minTier: 1 }),
  ...series('zoo_help', 'dorf', ['Tierische Hilfe', 'Fleißige Pfoten', 'Zoo-Belegschaft'], g => `Tiere helfen ${g}-mal mit`, c => c.s.zoo?.helped || 0, [1, 50, 500]),
  one('curio_1', 'geheim', 'Moment mal …', 'Finde eine Kuriosität', 1, c => Object.keys(c.s.curio?.found || {}).length, 1, true),
  one('curio_2', 'geheim', 'Kenn ich doch irgendwoher', 'Finde 5 Kuriositäten', 2, c => Object.keys(c.s.curio?.found || {}).length, 5, true),
  one('curio_3', 'geheim', 'Kurator des Kuriosen', `Finde alle ${CURIO_MAIN.length} Kuriositäten`, 4, c => mainCount(c.s), CURIO_MAIN.length, true),
  // Runde 38: Kalender-Funde (nur an bestimmten Tagen)
  one('curio_kal', 'geheim', 'Rot im Kalender', 'Finde eine Kuriosität, die nur an einem besonderen Tag kommt', 1, c => dateCount(c.s), 1, true),
  one('wonder_gold', 'geheim', 'Alles Gold, was glänzt', 'Lege ein goldenes Wunder frei', 3, c => wonderGolds(c.s).size, 1, true),
  one('zoo_shiny', 'geheim', 'Es glitzert!', 'Finde ein goldenes Shiny-Tier', 3, c => Object.values(c.s.zoo?.shiny || {}).reduce((a, b) => a + b, 0), 1, true),

  // ---- Kern ----
  ...series('kern', 'kern', ['KERNBRUCH!', 'Kern-Kenner', 'Kern-Profi', 'Kern-Meister', 'Kern-Legende'],
    g => `Mach ${g} Kernbrüche`, c => c.s.kern.count, [1, 3, 10, 25, 50], { minTier: 2 }),
  ...series('kshards', 'kern', 'Kernsplitter-Sammler', g => `Sammle insgesamt ${fmt(g)} Kernsplitter`, c => c.s.kern.total, [10, 100, 1000, 10000], { minTier: 1 }),
  // Schwere Lauf-Themen (früher Herausforderungen) und Bitten vom Dorfbrett (früher Tagesaufgaben)
  ...series('chal', 'kern', ['Regel-Probe', 'Herausforderer', 'Regel-Meister', 'Unbeugsam'],
    g => `Schaffe ${g} Stufe${g > 1 ? 'n' : ''} mit schweren Lauf-Themen`, c => Object.values(c.s.chal?.best || {}).reduce((a, b) => a + b, 0), [1, 6, 18, 30], { minTier: 1 }),
  ...series('daily', 'spieler', ['Tagwerk', 'Fleißig', 'Gewohnheitstier', 'Alltagsheld'],
    g => `Erfülle ${g} Bitte${g > 1 ? 'n' : ''} vom Dorfbrett`, c => c.s.daily?.doneTotal || 0, [1, 15, 60, 200]),

  // ---- Spieler ----
  ...series('plvl', 'spieler', ['Neuling', 'Auf dem Weg', 'Erfahren', 'Profi', 'Experte', 'Großmeister', 'Krümelkönig'],
    g => `Erreiche Spieler-Level ${g}`, c => c.s.xp.lvl, [5, 10, 20, 35, 50, 75, 100]),
  ...series('time', 'spieler', ['Kurz reingeschaut', 'Gemütlich', 'Feierabend-Gräber', 'Stammspieler', 'Treue Seele', 'Krümel-Veteran'],
    g => `Spiele insgesamt ${dur(g)}`, c => c.s.totals.playSec, [600, 3600, 5 * 3600, 10 * 3600, 30 * 3600, 100 * 3600], { show: dur }),
  ...series('goals', 'spieler', 'Zielstrebig', g => `Schaffe ${g} Ziele der Ziel-Leiste`, c => c.s.goal, [5, 15, 30]),

  // ---- Geheim ----
  one('sec_night', 'geheim', 'Nachteule', 'Spiele zwischen 0 und 4 Uhr nachts', 1, c => { const h = (c.now ?? new Date()).getHours(); return h < 4 ? 1 : 0; }, 1, true),
  one('sec_early', 'geheim', 'Frühaufsteher', 'Spiele zwischen 5 und 7 Uhr morgens', 1, c => { const h = (c.now ?? new Date()).getHours(); return h >= 5 && h < 7 ? 1 : 0; }, 1, true),
  one('sec_weekend', 'geheim', 'Wochenend-Gräber', 'Spiele am Wochenende', 0, c => { const d = (c.now ?? new Date()).getDay(); return d === 0 || d === 6 ? 1 : 0; }, 1, true),
  one('sec_style', 'geheim', 'Neuer Look', 'Ändere den Look im Gem-Laden', 1, c => (c.s.look.theme !== 'standard' || c.s.look.skin !== 'none' || c.s.look.title !== '' || c.s.look.trail !== 'none' || c.s.look.back !== 'none' || c.s.look.glow !== 'none') ? 1 : 0, 1, true),
  one('sec_fashion', 'geheim', 'Modebewusst', 'Besitze 8 Dinge aus dem Gem-Laden', 2, c => c.s.look.owned.length, 8, true),
  one('sec_rich', 'geheim', 'Gem-Drache', 'Habe 500 Gems auf einmal', 3, c => c.s.gems, 500, true),
  one('sec_meta', 'geheim', 'Erfolgs-Sammler', 'Schalte 50 Erfolge frei', 3, c => Object.keys(c.s.ach).length, 50, true),
  one('sec_meta2', 'geheim', 'Erfolgs-Jäger', 'Schalte 100 Erfolge frei', 4, c => Object.keys(c.s.ach).length, 100, true),
];

export const ACH_BY_ID: Record<string, AchDef> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));
export const TOTAL_GEMS = ACHIEVEMENTS.reduce((a, b) => a + achGems(b), 0);

/** Prüft alle noch offenen Erfolge; schaltet erreichte frei (s.ach, s.gems) und gibt sie zurück. */
export function checkAchievements(c: AchCtx, nowMs = Date.now()): AchDef[] {
  const s = c.s;
  const out: AchDef[] = [];
  // zweimal: Meta-Erfolge (z. B. "50 Erfolge") sehen die eben freigeschalteten gleich mit
  for (let pass = 0; pass < 2; pass++) {
    for (const a of ACHIEVEMENTS) {
      if (s.ach[a.id]) continue;
      let v = 0;
      try { v = a.get(c); } catch { v = 0; }
      if (!(v >= a.goal)) continue;
      s.ach[a.id] = nowMs;
      const gems = achGems(a);
      s.gems += gems;
      s.gemsTotal += gems;
      out.push(a);
    }
  }
  return out;
}

/** Fortschritt 0..1 eines Erfolgs */
export function achProgress(a: AchDef, c: AchCtx): number {
  let v = 0;
  try { v = a.get(c); } catch { v = 0; }
  return Math.max(0, Math.min(1, v / a.goal));
}

/** Die offenen Erfolge, die am nächsten dran sind (für "Fast geschafft"). */
export function nearest(c: AchCtx, n = 3): { a: AchDef; p: number }[] {
  return ACHIEVEMENTS.filter(a => !c.s.ach[a.id] && !a.secret)
    .map(a => ({ a, p: achProgress(a, c) }))
    .filter(x => x.p > 0)
    .sort((x, y) => y.p - x.p)
    .slice(0, n);
}
