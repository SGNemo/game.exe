// Spielstand: alles, was gespeichert wird. Laufzeit-Objekte (Krümel, Kugeln) stehen in world/.

/** Spielstand und Sicherung je Fassung (die Demo hat eigene). */
export const STAND_KEYS = {
  schlank: { save: 'kruemelbruch-schlank-save', backup: 'kruemelbruch-schlank-backup' },
  gross: { save: 'kruemelbruch-save', backup: 'kruemelbruch-backup' },
} as const;
export type Fassung = keyof typeof STAND_KEYS;
export const FASSUNG: Fassung = SLIM ? 'schlank' : 'gross';
export const SAVE_KEY = DEMO ? 'kruemelbruch-demo-save' : TESTSTAND ? TEST_SAVE_KEY : STAND_KEYS[FASSUNG].save;
export const SAVE_VERSION = 3;
/** Sicherung des letzten Spielstands vor „Neues Spiel“ oder dem Laden eines anderen Stands (fällt beim vollständigen Reset mit weg). */
export const BACKUP_KEY = DEMO ? 'kruemelbruch-demo-backup' : TESTSTAND ? TEST_BACKUP_KEY : STAND_KEYS[FASSUNG].backup;
/** true, wenn beim Laden ein Spielstand mit alter Balance neu gestartet wurde (Karten und Schätze bleiben). */
export let migratedOldBalance = false;

import { FASSUNG_KEY, fixBank, SLIM } from './data/schlank';
import { TEST_BACKUP_KEY, TEST_SAVE_KEY, TESTSTAND } from './data/teststand';
import { fixBoons, mergeRule } from './data/boons';
import { DEMO, fitsDemo } from './data/demo';
import { fixWurm } from './data/wurm';
import { fixKlang } from './data/klang';
import { fixGeode } from './data/geode';
import { fixKarte } from './data/stollenkarte';
import { fixDing } from './data/ortding';
import { fixGast } from './data/gaeste';
import { werkYield } from './data/werkhof';
import { coinTierOf } from './coins';
import type { FieldSave } from './world/field';
import { copiesFor } from './data/levels';
import { newPlayerXp, type PlayerXp } from './data/rewards';
import { newExpedition, type ExpeditionState } from './data/expedition';
import { loadExpRank, newExpRank, type ExpRank } from './data/expquest';
import { loadLook, newLook, type LookState } from './data/cosmetics';
import { checkUnlocks, UNLOCK_VERSION } from './data/unlocks';
import { newKern, newRun, START_ORE, startRun, type KernState, type RunState } from './data/progress';
import { newWelt, type WeltState } from './data/weltfx';
import { newZoo, readZoo, type ZooState } from './data/zoo';
import { readFame, type FameEntry } from './data/fame';
import { newNameSeed } from './data/names';
import { beginRun } from './data/recap';
import { newChal, readChal, type ChalState } from './data/challenges';
import { newDaily, readDaily, type DailyState } from './data/daily';
import { newWinter, readWinter, type WinterState } from './data/winterfest';
import { isWish } from './data/wishwell';
import { loadReise, newReise, type ReiseState } from './data/reisen';
import { newErrands, readErrands, type ErrandState } from './data/errands';
import { newCosmos, readCosmos, type CosmosState } from './data/cosmos';
import type { MeisterState } from './data/endgame';
import { newCurio, readCurio, type CurioState } from './data/curios';
import { newPity, readPity, type PackPity } from './data/packs';
import { readTips } from './data/tutorial';

export interface GameState {
  version: number;
  ore: number;
  shards: number;
  packs: number;
  packsOpened: number;
  upgrades: Record<string, number>;
  cards: Record<string, number>;     // Karten-Level (abgeleitet aus cardCopies)
  cardCopies: Record<string, number>; // gesammelte Kopien je Karte (Level-Schwellen 1, 3, 5, 10, 25 ...)
  field: FieldSave | null;
  store: { n: number; value: number; bn?: number; bv?: number }; // gesammelte Kugeln, die noch eingeworfen werden (bn/bv: Willkommens-Kugeln, warten auf den Spieler)
  ultra: number;                      // Ultra-Punkte (selten, im Feld versteckt)
  ultraUps: Record<string, number>;
  relics: Record<string, number>;
  /** Runde 20: Fundstücke, die ein Krümel gerade ins Lager trägt (zählen beim Laden sofort) */
  relicCarry?: string[];
  zoneOre: Record<string, number>;    // gesammeltes Zonen-Erz (für immer, Sammel-Boni)     // Fundstücke: gefundene Kopien (Level über Schwellen)
  totals: { ore: number; blocks: number; layers: number; clicks: number; balls: number; playSec: number; maxDepth: number; shinies: number; drops?: number; fests?: number; festGifts?: number; /** Runde 43: Wände, Wand-Brecher-Schübe, Wände am offenen Kern (nur für Erklär-Karten) */ walls?: number; breaks?: number; kernWalls?: number; /** Schlanke Fassung: geklopfte goldene Risse, Pausen mit weicherem Gestein (nur für data/erfolge.ts) */ risse?: number; pausen?: number };
  oreRate: number;    // Erz pro Sekunde (gleitender Schnitt), für Offline-Fortschritt
  shardRate: number;  // Splitter pro Sekunde
  lastSave: number;   // Date.now()
  buyMode: number;    // 1, 10 oder 0 (=max)
  /** Runde 33/36: Spar-Ziele (Upgrade-Ids, Reihenfolge = Vorrang). Erz und Material dafür sind zurückgelegt (data/upgrades.ts goalList). */
  saveGoals?: string[];
  gamble: { tokens: number; spins: number; jackpots: number; best: number; keys?: number; tickets?: number; scratched?: number; donWins?: number; donBest?: number; donLost?: number; stars?: number; balloons?: number; treasures?: number; streakBest?: number; goldTickets?: number; doubleWins?: number; bonusRounds?: number; diceT?: number; diceN?: number; diceRolls?: number; diceTriples?: number; handNote?: number; pot?: number; goldThrows?: number; mythPacks?: number; ladderBest?: number; /** Runde 50: Krümel-Rennen */ raceT?: number; raceN?: number; raceRuns?: number; raceWins?: number; raceNote?: number; raceGold?: number }; // Glücksautomat (keys: Schlüssel für Tresor-Blöcke)
  /** Block-Arten, die man schon gesehen hat (Hinweis beim ersten Mal, data/blocks.ts) */
  seenBlocks?: Record<string, number>;
  /** Start-Tutorial und Erklär-Tipps: gesehene Tipps (data/tutorial.ts), bleibt für immer */
  tips?: Record<string, number>;
  /** entdeckte Wunder (`id@tiefe`) und Seitenhöhlen (`cave:id`) -> Zeitpunkt; bleibt für immer (world/wonders.ts) */
  wonders?: Record<string, number>;
  /** Runde 8: erlebte Höhlen-Geschichten (id -> Anzahl) und Wetter-Zähler (stars = angeklickter Sternenstaub); bleiben für immer */
  stories?: Record<string, number>;
  wx?: Record<string, number>;
  village: Record<string, number>; // Dorf-Zeitgeber (Bäckerei, Glocke, Zinsen, Kartenladen) in Sekunden
  kern: KernState;  // Kernbruch (Prestige): Kernsplitter und Kern-Baum, bleibt für immer
  /** Weltenbruch (große Reset-Stufe ab 5 Kernbrüchen, data/welt.ts): Urkristalle und Welt-Upgrades, bleibt für immer */
  welt: WeltState;
  run: RunState;    // aktueller Lauf seit dem letzten Kernbruch
  goal: number;     // Ziel-Leiste: Nummer des aktuellen Ziels
  goalAhead: number[]; // Ziele nach s.goal, die schon vorgezogen geschafft sind (weil s.goal noch gesperrt war)
  phaseSeen: number; // höchste Phase, deren Einführung schon gezeigt wurde
  mats: Record<string, number>; // Materialien: holz (Bäume), glibber (Monster); Kernbruch setzt zurück
  monster: MonsterLog; // Monster-Statistik (bleibt für immer)
  xp: PlayerXp;     // Spieler-Level: XP aus dem Abbau, jedes Level-Up gibt Packs (bleibt über Kernbruch)
  crew: Record<string, number[]>; // Krümel-Erfahrung je Art und Platz im Schwarm (bleibt über Kernbruch)
  feats: Record<string, number>;  // erreichte Meilensteine (Blöcke, Tiefe, Ebenen ...): höchste Stufe
  exp: ExpeditionState; // Expedition: Förderkorb gebaut, Brücken, Fundstellen (Kernbruch setzt zurück)
  expRank: ExpRank; // Forscher-Ruf und Rang (bleibt für immer)
  reise: ReiseState; // Runde 49: Forscher-Reisen (data/reisen.ts), laufen über den Kernbruch weiter
  expLog: Record<string, number>; // entdeckte Expeditions-Ziele je Art (Ruinen, Kristallhöhlen …), bleibt für immer
  ach: Record<string, number>;    // freigeschaltete Erfolge: id -> Zeitpunkt (ms); bleibt für immer
  gems: number;                   // Gems aus Erfolgen (für den Gem-Laden); bleiben für immer
  gemsTotal: number;              // je verdiente Gems
  look: LookState;                // gekaufte und angelegte Skins, UI-Themes, Titel
  unlocked: Record<string, number>; // freigeschaltete Funktionen (Packs, Nagelbrett-Ausbau ...), bleibt für immer
  autoOff: Record<string, number>;  // abgeschaltete Lauf-Automatiken (Bautrupp, Pack-Bote ...)
  zoo: ZooState;    // Tiergarten: befreite Tiere (bleibt für immer, auch über den Kernbruch)
  /** Münzstufen (Runde 11): höchste je erreichte Stufe des Erz-Zählers, nur für die Erst-Meldung (bleibt für immer) */
  coinTop?: number;
  unlockVer: number; // Stand der Freischalt-Liste (neue Freischaltungen schalten alte Spielstände still frei)
  /** Runde 26: gefundene Stuben-Krümel (data/stubenkruemel.ts), bleiben für immer */
  stubeKr: string[];
  /** Runde 39: Zielfach am Nagelbrett (data/zielfach.ts): gewähltes Fach (-1 = Mitte) und Treffer-Leiste */
  ziel: { bin: number; n: number };
  /** Runde 48: Zeitgeber der Sonderkugeln (data/sonderkugeln.ts): Laterne, Igel (Sekunden), Anzahl bisher */
  sonder: { lt: number; it: number; n: number };
  /** Runde 38: gefundene Helden-Krümel (data/helden.ts), bleiben für immer */
  helden: string[];
  fullArt: Record<string, number>;  // Runde 37: Full-Art-Karten je Karte (data/fullart.ts), nur Sammeln, bleibt für immer
  fused: Record<string, number>;    // Runde 7: Karten-Fusionen je Karte (Shiny-Sterne, data/fusion.ts), bleibt für immer
  zoneGiga: Record<string, number>; // Runde 7: gefundene Riesenbrocken je Zonen-Erz (Erz-Album), bleibt für immer
  nameSeed: number;  // Runde 8: Zufalls-Samen für Krümel-Namen (data/names.ts), bleibt für immer
  fame: Record<string, FameEntry>; // Runde 8: Ruhmeshalle (data/fame.ts), bleibt für immer
  autoLvl: Record<string, number>; // Runde 8: ausgebaute Automatik-Stufen (über Stufe 1), bleibt für immer
  chal: ChalState;   // schwere Lauf-Themen, früher Lauf-Herausforderungen (aktive Regel, beste Stufen), bleibt für immer
  daily: DailyState; // Dorfkiste und Tauschen am Dorfbrett (früher Tagesaufgaben), bleibt für immer
  winter: WinterState; // Runde 45: Winterfest (Anhänger am Baum, wartende Geschenke), bleibt für immer
  errands: ErrandState; // Runde 18: Bitten der Dorfbewohner und Freundschaft (data/errands.ts), bleibt für immer
  cosmos: CosmosState; // Runde 12: Sternenhimmel (Sternenbilder, Tagesstern, Meilensteine), bleibt für immer
  /** Runde 9: Endgame (Meister-Siegel, Kern-Schichten, Tiefbrett- und Walzen-Zähler), bleibt für immer (data/endgame.ts) */
  meister?: MeisterState;
  curio: CurioState; // Kuriositäten (Easter Eggs, data/curios.ts), bleiben für immer
  /** Runde 10: selbst gewählte Haus-Stile (Hausnummer -> Stil) und festes Biom am Wegweiser; bleibt für immer */
  home?: { styles?: Record<string, number>; biome?: number; wish?: string }; // wish: letzter eigener Wunsch am Wunschbrunnen
  packPity: PackPity; // Runde 10: Packs seit der letzten epischen/legendären Karte (Glückszähler)
  packPromise: string; // Karten-ID, die das nächste Pack sicher enthält (z. B. Jäger beim ersten Monster), sonst ''
}

export interface MonsterLog {
  seen: number; kills: number; deaths: number; revived: number; bosses: number; nests: number; trapped: number;
  /** Runde 12: besiegte Wächter je Monster-Art; welche Wächter in diesem Lauf (Kernbruch-Zähler k) schon auftraten */
  wardens: Record<string, number>;
  wardenRun?: { k: number; ids: string[] };
  /** Runde 40: besiegte Bosse je Monster-Art (Boss-Abzeichen, bleibt für immer) */
  badges?: Record<string, number>;
  /** Runde 40: schon getroffene Monster-Arten (Erklärung der Eigenart nur einmal) */
  met?: Record<string, number>;
}
export const newMonsterLog = (): MonsterLog => ({ seen: 0, kills: 0, deaths: 0, revived: 0, bosses: 0, nests: 0, trapped: 0, wardens: {} });

export function newState(): GameState {
  const s: GameState = {
    version: SAVE_VERSION,
    ore: START_ORE, // Runde 5: genau genug für den ersten Krümel, sonst nichts
    shards: 0,
    packs: 0, // Packs kommen erst später (Freischaltung "packs")
    packsOpened: 0,
    upgrades: {},
    cards: {},
    cardCopies: {},
    field: null,
    store: { n: 0, value: 0 },
    ultra: 0,
    ultraUps: {},
    relics: {},
    zoneOre: {},
    totals: { ore: 0, blocks: 0, layers: 0, clicks: 0, balls: 0, playSec: 0, maxDepth: 0, shinies: 0 },
    oreRate: 0,
    shardRate: 0,
    lastSave: Date.now(),
    buyMode: 1,
    gamble: { tokens: 0, spins: 0, jackpots: 0, best: 0 },
    village: {},
    kern: newKern(),
    welt: newWelt(),
    run: newRun(),
    goal: 0,
    goalAhead: [],
    phaseSeen: 0,
    mats: {},
    monster: newMonsterLog(),
    xp: newPlayerXp(),
    crew: {},
    feats: {},
    exp: newExpedition(),
    expLog: {},
    expRank: newExpRank(),
    reise: newReise(),
    ach: {},
    gems: 0,
    gemsTotal: 0,
    look: newLook(),
    unlocked: {},
    tips: { bau_v: 1, mid_v: 1 },
    autoOff: {},
    zoo: newZoo(),
    unlockVer: UNLOCK_VERSION,
    packPity: newPity(),
    packPromise: '',
    stubeKr: [],
    ziel: { bin: -1, n: 0 },
    sonder: { lt: 0, it: 0, n: 0 },
    helden: [],
    fused: {},
    fullArt: {},
    zoneGiga: {},
    nameSeed: newNameSeed(),
    fame: {},
    autoLvl: {},
    chal: newChal(),
    daily: newDaily(),
    winter: newWinter(),
    errands: newErrands(),
    cosmos: newCosmos(),
    curio: newCurio(),
  };
  beginRun(s); // Start-Schnappschuss für den Kernbruch-Rückblick
  return s;
}

export function serialize(s: GameState): string {
  return JSON.stringify(SLIM ? { ...s, fassung: 'schlank' } : s); // Kennzeichen, damit „Übertragen“ den Stand in die richtige Fassung legt
}

/** Zu welcher Fassung gehört ein roher Spielstand? Ohne Kennzeichen (vor 0.10.426) verrät ihn die Werkbank. */
export function fassungVon(raw: unknown): Fassung {
  const d = raw as { fassung?: unknown; run?: { bank?: unknown }; kern?: { ur?: unknown; traum?: unknown } } | null;
  return d?.fassung === 'schlank' || d?.run?.bank || d?.kern?.ur || d?.kern?.traum ? 'schlank' : 'gross';
}

/** Liest einen Spielstand; fehlende Felder (ältere Versionen) werden mit Standardwerten ergänzt. */
export function deserialize(raw: string): GameState | null {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    const base = newState();
    const s: GameState = { ...base, ...data, totals: { ...base.totals, ...(data.totals || {}) } };
    s.upgrades = { ...(data.upgrades || {}) };
    s.cards = { ...(data.cards || {}) };
    s.cardCopies = { ...(data.cardCopies || {}) };
    // alte Spielstände: Level kam direkt aus Kopien -> Kopien so setzen, dass das Level erhalten bleibt
    for (const [id, lvl] of Object.entries(s.cards)) if (!(id in s.cardCopies)) s.cardCopies[id] = copiesFor(lvl);
    s.ultraUps = { ...(data.ultraUps || {}) };
    s.relics = { ...(data.relics || {}) };
    // Runde 20: unterwegs getragene Fundstücke gehen nie verloren: beim Laden sofort gutschreiben
    if (Array.isArray(data.relicCarry)) for (const id of data.relicCarry) if (typeof id === 'string') s.relics[id] = (s.relics[id] || 0) + 1;
    s.relicCarry = [];
    // Runde 36: mehrere Ziele; alte Stände hatten ein einzelnes `saveGoal`
    s.saveGoals = Array.isArray(data.saveGoals) ? data.saveGoals.filter((x: unknown) => typeof x === 'string').slice(0, 3) : typeof data.saveGoal === 'string' ? [data.saveGoal] : [];
    delete (s as { saveGoal?: unknown }).saveGoal;
    s.zoneOre = { ...(data.zoneOre || {}) };
    s.ziel = { bin: Number.isFinite(data.ziel?.bin) ? Math.floor(data.ziel.bin) : -1, n: Number.isFinite(data.ziel?.n) ? Math.max(0, Math.floor(data.ziel.n)) : 0 };
    { const d = data.sonder, num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0); s.sonder = { lt: num(d?.lt), it: num(d?.it), n: Math.floor(num(d?.n)) }; }
    s.stubeKr = Array.isArray(data.stubeKr) ? data.stubeKr.filter((x: unknown) => typeof x === 'string') : [];
    s.helden = Array.isArray(data.helden) ? [...new Set(data.helden.filter((x: unknown) => typeof x === 'string'))] as string[] : [];
    s.fused = {};
    for (const [k, v] of Object.entries(data.fused || {})) if (Number(v) > 0) s.fused[k] = Math.floor(Number(v));
    s.fullArt = {};
    for (const [k, v] of Object.entries(data.fullArt || {})) if (Number(v) > 0) s.fullArt[k] = Math.floor(Number(v));
    s.zoneGiga = {};
    for (const [k, v] of Object.entries(data.zoneGiga || {})) if (Number(v) > 0) s.zoneGiga[k] = Number(v);
    const g = data.gamble || {};
    s.gamble = { tokens: Number(g.tokens) || 0, spins: Number(g.spins) || 0, jackpots: Number(g.jackpots) || 0, best: Number(g.best) || 0, keys: Number(g.keys) || 0, tickets: Number(g.tickets) || 0, scratched: Number(g.scratched) || 0, donWins: Number(g.donWins) || 0, donBest: Number(g.donBest) || 0, donLost: Number(g.donLost) || 0, stars: Number(g.stars) || 0, balloons: Number(g.balloons) || 0, treasures: Number(g.treasures) || 0, streakBest: Number(g.streakBest) || 0, goldTickets: Number(g.goldTickets) || 0, doubleWins: Number(g.doubleWins) || 0, bonusRounds: Number(g.bonusRounds) || 0, diceT: Number(g.diceT) || 0, diceN: Number(g.diceN) || 0, diceRolls: Number(g.diceRolls) || 0, diceTriples: Number(g.diceTriples) || 0, handNote: Number(g.handNote) || 0, pot: Number(g.pot) || 0, goldThrows: Number(g.goldThrows) || 0, mythPacks: Number(g.mythPacks) || 0, ladderBest: Number(g.ladderBest) || 0 };
    // Runde 50: Krümel-Rennen (nur Felder, die schon etwas zählen, damit alte Stände Zeichen für Zeichen gleich bleiben)
    for (const k of ['raceT', 'raceN', 'raceRuns', 'raceWins', 'raceNote', 'raceGold'] as const) if (Number(g[k])) s.gamble[k] = Number(g[k]);
    s.village = { ...(data.village || {}) };
    s.mats = { ...(data.mats || {}) };
    s.xp = { ...newPlayerXp(), ...(data.xp || {}) };
    s.crew = {};
    for (const [k, v] of Object.entries(data.crew || {})) if (Array.isArray(v)) s.crew[k] = v.map(Number).filter(n => n >= 0);
    s.feats = { ...(data.feats || {}) };
    s.exp = { ...newExpedition(), ...(data.exp || {}) };
    s.expRank = loadExpRank(data.expRank);
    s.reise = loadReise(data.reise);
    s.expLog = {};
    for (const [k, v] of Object.entries(data.expLog || {})) if (Number(v) > 0) s.expLog[k] = Number(v);
    s.ach = {};
    for (const [k, v] of Object.entries(data.ach || {})) if (Number(v) > 0) s.ach[k] = Number(v);
    s.look = loadLook(data.look);
    s.autoOff = { ...(data.autoOff || {}) };
    s.autoLvl = {};
    for (const [k, v] of Object.entries(data.autoLvl || {})) if (Number(v) > 0) s.autoLvl[k] = Math.floor(Number(v));
    s.fame = readFame(data.fame);
    if (!(Number(data.nameSeed) >= 0)) s.nameSeed = newNameSeed();
    s.unlocked = { ...(data.unlocked || {}) };
    s.zoo = readZoo(data.zoo);
    s.chal = readChal(data.chal);
    s.daily = readDaily(data.daily);
    s.winter = readWinter(data.winter);
    s.errands = readErrands(data.errands);
    s.cosmos = readCosmos(data.cosmos);
    s.curio = readCurio(data.curio);
    s.home = readHome(data.home);
    const k = data.kern || {};
    s.kern = { ...newKern(), ...k, ups: { ...(k.ups || {}) }, mem: { ...(k.mem || {}) } };
    const w = data.welt || {};
    s.welt = { ...newWelt(), ...w, ups: { ...(w.ups || {}) }, done: { ...(w.done || {}) }, snap: { ...(w.snap || {}) } }; // Weltenbruch: alte Stände haben noch keinen
    // Runde 9: Kugel-Trichter ist jetzt Schalter (0/1) + „Trichter-Takt“; alte Stufen 2..6 wandern in den Takt
    for (const m of [s.upgrades, s.kern.mem]) {
      const l = Number(m.trichter) || 0;
      if (l > 1) { m.trichter = 1; m.trichter_takt = Math.max(Number(m.trichter_takt) || 0, l - 1); }
    }
    s.run = { ...newRun(), ...(data.run || {}) };
    s.run.boon = fixBoons(s.run.boon); // Runde 34: Boni-Wahl (alte Stände ohne)
    s.run.boon = mergeRule(s.run.boon, s.chal); // Runde 47: laufende Herausforderung wird das Thema des Laufs
    if (!s.run.boon) delete s.run.boon;
    s.run.wurm = fixWurm(s.run.wurm); if (!s.run.wurm) delete s.run.wurm; // Runde 48
    s.run.klang = fixKlang(s.run.klang); if (!s.run.klang) delete s.run.klang; // Runde 49
    s.run.geode = fixGeode(s.run.geode); if (!s.run.geode) delete s.run.geode;
    s.run.karte = fixKarte(s.run.karte); if (!s.run.karte) delete s.run.karte;
    s.run.ding = fixDing(s.run.ding); if (!s.run.ding) delete s.run.ding;
    s.run.gast = fixGast(s.run.gast); if (!s.run.gast) delete s.run.gast; // Runde 54
    s.run.bank = fixBank(s.run.bank); if (!s.run.bank) delete s.run.bank; // schlanke Fassung
    if (!s.run.t0) beginRun(s); // älterer Spielstand: Rückblick zählt ab jetzt
    for (const key of ['goal', 'phaseSeen'] as const) if (typeof s[key] !== 'number' || !isFinite(s[key])) s[key] = 0;
    s.goalAhead = Array.isArray(data.goalAhead) ? data.goalAhead.filter((n: unknown) => typeof n === 'number' && n > s.goal) : [];
    s.monster = { ...newMonsterLog(), ...(data.monster || {}) };
    if (!s.monster.wardens || typeof s.monster.wardens !== 'object') s.monster.wardens = {};
    if (s.monster.badges && typeof s.monster.badges !== 'object') delete s.monster.badges;
    if (s.monster.met && typeof s.monster.met !== 'object') delete s.monster.met;
    // Runde 40: besiegte Wächter von früher zählen als Boss-Abzeichen
    if (!s.monster.badges && Object.keys(s.monster.wardens).length) s.monster.badges = { ...s.monster.wardens };
    const wr = s.monster.wardenRun;
    if (wr && (typeof wr.k !== 'number' || !Array.isArray(wr.ids))) delete s.monster.wardenRun;
    s.store = { n: Number(data.store?.n) || 0, value: Number(data.store?.value) || 0 };
    if (!data.field || typeof data.field !== 'object') s.field = null;
    for (const k of ['ore', 'shards', 'packs', 'packsOpened', 'oreRate', 'shardRate', 'lastSave', 'ultra', 'gems', 'gemsTotal'] as const) {
      if (typeof s[k] !== 'number' || !isFinite(s[k])) s[k] = base[k];
    }
    if ((Number(data.version) || 0) < 3) {
      // neue Balance (Runde 1): der Lauf startet neu, Karten, Fundstücke, Ultra-Punkte und Packs bleiben
      startRun(s);
      s.goal = 0; s.goalAhead = [];
      migratedOldBalance = true;
    }
    // ältere Spielstände: was schon erreicht ist, still freischalten (keine Meldungs-Flut)
    if (!data.unlocked || (Number(data.unlockVer) || 0) < UNLOCK_VERSION) checkUnlocks(s);
    s.unlockVer = UNLOCK_VERSION;
    s.tips = readTips(data.tips, s); // alter Spielstand: kein Start-Tutorial, schon Bekanntes gilt als gesehen
    if (typeof s.packPromise !== 'string') s.packPromise = '';
    // Münzstufen: alter Spielstand = was er schon hat, gilt als bekannt (keine Meldung beim Laden)
    if (typeof data.coinTop !== 'number' || !isFinite(data.coinTop)) s.coinTop = coinTierOf(s.ore);
    s.packPity = readPity(data.packPity);
    s.version = SAVE_VERSION;
    return s;
  } catch {
    return null;
  }
}

export function loadLocal(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const s = raw ? deserialize(raw) : null;
    if (DEMO && s && !fitsDemo(s)) { localStorage.setItem('kruemelbruch-demo-fremd', raw!); return null; } // nicht in der Demo spielbar, aber aufheben
    return s;
  } catch {
    return null;
  }
}

/** Speichert; `at` = ab wann die Abwesenheit zählt (Standard jetzt; bei verstecktem Tab der Moment des Weggehens). */
export function saveLocal(s: GameState, at = Date.now()): void {
  s.lastSave = at;
  try {
    localStorage.setItem(SAVE_KEY, serialize(s));
  } catch {
    /* Speicher nicht verfügbar: Spiel läuft trotzdem */
  }
}

export function exportSave(s: GameState): string {
  return btoa(unescape(encodeURIComponent(serialize(s))));
}

export function importSave(code: string): GameState | null {
  try {
    return deserialize(decodeURIComponent(escape(atob(code.trim()))));
  } catch {
    return null;
  }
}

export interface OfflineResult {
  seconds: number;    // tatsächlich gewertete Zeit
  away: number;       // echte Abwesenheit
  ore: number;
  shards: number;
  giftPacks: number;
  /** Runde 6: Willkommens-Kugelregen aufs Nagelbrett (Anzahl und Gesamtwert, kommt zum Erz dazu) */
  rainBalls: number;
  rainValue: number;
  /** Runde 34: was Steinbruch und Sägewerk in der Zeit gemacht haben */
  stein: number;
  holz: number;
}

/** Weggehen belohnen (Runde 6): ab so vielen Sekunden Abwesenheit regnet es Kugeln aufs Nagelbrett. */
export const RAIN_MIN_SEC = 300;
/** Eine Regen-Kugel je so viele Sekunden weg, höchstens RAIN_MAX Kugeln. */
export const RAIN_EVERY = 30, RAIN_MAX = 240;
/** Der Regen ist zusätzlich so viel wert wie dieser Anteil des Offline-Erzes (das Nagelbrett vervielfacht ihn noch). */
export const RAIN_SHARE = 0.15;

/** Offline-Fortschritt: Erz und Splitter nach letztem Tempo, gekappt und mit Effizienz. */
export function computeOffline(s: GameState, now: number, capHours: number, efficiency: number): OfflineResult {
  const away = Math.max(0, (now - s.lastSave) / 1000);
  const seconds = Math.min(away, capHours * 3600);
  return {
    away,
    seconds,
    ore: s.oreRate * seconds * efficiency,
    shards: s.shardRate * seconds * efficiency,
    giftPacks: Math.min(3, Math.floor(seconds / 3600)),
    rainBalls: seconds >= RAIN_MIN_SEC ? Math.min(RAIN_MAX, Math.floor(seconds / RAIN_EVERY)) : 0,
    rainValue: seconds >= RAIN_MIN_SEC ? s.oreRate * seconds * efficiency * RAIN_SHARE : 0,
    ...werkYield(s, seconds, efficiency),
  };
}

/** Spielstände der Fassungen (großes Spiel, schlanke Fassung, Demo), je mit Sicherung. */
const STAND = /^kruemelbruch-((demo|schlank)-)?(save|backup|fremd)$/;
/** Liegt hier noch ein Spielstand einer anderen Fassung? Dann bleiben die gemeinsamen Einstellungen beim Reset stehen. */
export function andereFassung(store: Pick<Storage, 'length' | 'key'> = localStorage): boolean {
  for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && STAND.test(k) && k !== SAVE_KEY && k !== BACKUP_KEY) return true; }
  return false;
}
/**
 * Vollständiger Reset dieser Fassung: Spielstand und Sicherung. Einstellungen und gesehene Hinweise teilen sich die Fassungen;
 * sie gehen nur mit, wenn keine andere Fassung hier noch einen Spielstand hat. Fremde Spielstände bleiben immer liegen.
 */
export function wipeAll(store: Pick<Storage, 'length' | 'key' | 'removeItem'> = localStorage) {
  const keys: string[] = [], teilen = andereFassung(store);
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (!k) continue;
    if (k === SAVE_KEY || k === BACKUP_KEY) keys.push(k);
    else if (!teilen && k !== FASSUNG_KEY && (k.startsWith('kruemelbruch') || k.startsWith('kb-'))) keys.push(k);
  }
  for (const k of keys) { try { store.removeItem(k); } catch { /* egal */ } }
  return keys.length;
}

/** Runde 10: Haus-Stile und Biom-Wahl sicher einlesen. */
export function readHome(d: unknown): GameState['home'] {
  const out: NonNullable<GameState['home']> = {};
  if (!d || typeof d !== 'object') return out;
  const h = d as { styles?: Record<string, unknown>; biome?: unknown; wish?: unknown };
  if (h.styles && typeof h.styles === 'object') {
    out.styles = {};
    for (const [k, v] of Object.entries(h.styles)) if (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < 8) out.styles[k] = Number(v);
  }
  if (Number.isInteger(h.biome) && (h.biome as number) >= 0) out.biome = h.biome as number;
  if (isWish(h.wish)) out.wish = h.wish;
  return out;
}
