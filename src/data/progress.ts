// Fortschritt: Phasen (Early / Mid / Late), Ziel-Leiste und Kernbruch (erstes Prestige) mit Kern-Baum.
import { SLIM, slimKern, traumErfuellen, WECKEN } from './schlank';
import { oreTxt } from '../coins';
import { DEMO, DEMO_DEPTH } from './demo';
import { fmt, pct } from '../format';
import type { GameState } from '../state';
import { newExpedition } from './expedition';
import { rankPerks } from './expquest';
import { zoneStats } from './zones';
import { earnAutomation, nextAutomation, autoKernMult, autoPackBonus, PACKS_DEPTH, rememberRun } from './unlocks';
import { beginRun, finishRun, type Moment, type Recap, type RunSnap } from './recap';
import { hardKernMult, startChallengeRun } from './challenges';
import { echoShare, sealKernMult } from './endgame';
import { monKernMult } from './denkmal';
import { upgradeLockReasonId } from './lockinfo';
import { capOf, krumelBedCap, nextCapDepth, UPGRADE_BY_ID } from './upgrades';
import { isUnlocked } from './unlocks';
import { UNLOCK_NEED } from './preview';
import { EXP_START_WOOD } from './build';
import { matsFrac, missingMatsText } from './buildmats';
import { kernsHere, weltFx } from './weltfx';

// ---------------- Phasen ----------------
/** Ab dieser Tiefe beginnt das Mid Game (Hartstein, erste Gesteinsgrenze). */
export const MID_DEPTH = 40;
/** Ab dieser Tiefe ist der Kern erreicht: Kernbruch wird möglich. */
export const KERN_DEPTH = 140;

export type Phase = 0 | 1 | 2;
export interface PhaseDef { name: string; short: string; color: string; intro: string[] }
export const PHASES: PhaseDef[] = [
  {
    name: 'Frühe Stollen', short: 'Early', color: '#9fe3a0',
    intro: [],
  },
  {
    name: 'Tiefe Schächte', short: 'Mid', color: '#8fd3ff',
    intro: [
      'Ab hier wird das Gestein zu Hartstein. Gesteinsgrenzen sind deutlich härter: Schmiede, Spitzhacken und Spezial-Krümel helfen durch.',
      'Klicken wird zur Nebensache. Jetzt zählen Dorf, Plinko-Taktik und starke Karten.',
      DEMO ? `Die Demo geht bis ${DEMO_DEPTH} m. Im vollen Spiel wartet der Kern in ${KERN_DEPTH} m Tiefe.` : `Ziel: den Kern in ${KERN_DEPTH} m Tiefe erreichen.`,
    ],
  },
  {
    name: 'Kernzeit', short: 'Late', color: '#ff9a5a',
    intro: [
      'Der Kern ist gebrochen! Jeder neue Lauf geht schneller und tiefer.',
      'Kernsplitter kaufen dauerhafte Kern-Upgrades: mehr Kraft, Startbonus und Automatik.',
      'Jeder zweite Kernbruch bringt eine neue Gratis-Automatik. Upgrades, die du schon kanntest, kosten nur die Hälfte, und Rückenwind hilft dir am Anfang.',
      'Je tiefer du vor dem nächsten Kernbruch gräbst, desto mehr Kernsplitter gibt es.',
    ],
  },
];

export function phaseOf(s: GameState): Phase {
  if (s.kern.count > 0) return 2;
  if (s.run.maxDepth >= MID_DEPTH) return 1;
  return 0;
}

// ---------------- Kernbruch ----------------
export interface KernState {
  count: number; shards: number; total: number; best: number; ups: Record<string, number>;
  /** Erinnerung: höchste Upgrade-Stufe aus früheren Läufen (diese Stufen kosten danach weniger) */
  mem: Record<string, number>;
  /** Runde 8: Bestwerte über alle Läufe (Rückblick zeigt "Neuer Rekord!") */
  rec?: Partial<Record<string, number>>;
  /** Runde 8: Lauf-Chronik, die letzten Rückblicke */
  hist?: Recap[];
  /** Runde 17: Areale des letzten Laufs (der nächste Lauf würfelt andere) */
  lastAreas?: string[];
  /** Runde 43: Lauf-Thema des letzten Laufs (kommt im nächsten nicht wieder) */
  lastTheme?: string;
  /** Runde 45: verdiente Automatiken (je Kernbruch eine, für immer) und die gewählte nächste */
  autos?: string[]; autoWish?: string;
  /** Schlanke Fassung: Geschenke des Ur-Krümels (data/schlank.ts) */
  ur?: string[];
  /** Schlanke Fassung: erfüllte Träume, und ob das Fest dafür schon war */
  traum?: string[]; traumFest?: boolean;
  /** Schlanke Fassung: erfüllte Mischungen aus zwei Träumen (nach dem Ende) */
  misch?: string[];
  /** Schlanke Fassung: der Ur-Krümel ist wach, Zahlen der ganzen Reise; fest = das Kuchenfest war schon (world/urfest.ts) */
  ende?: { sec: number; depth: number; blocks: number; balls: number; ore: number; fest?: number };
}
export interface RunState {
  maxDepth: number; ore: number; sec: number; layers: number;
  /** Runde 8: Zähler beim Laufstart, Krümel-Erfahrung beim Laufstart, beste Momente (für den Rückblick) */
  t0?: RunSnap; crew0?: Record<string, number[]>; moments?: Moment[];
  /** Nagel-Level (Plinko): Treffer je Nagel, Schlüssel "Reihe:Spalte". Kernbruch setzt zurück. */
  pegXp?: Record<string, number>;
  /** Runde 17: Areal-Arten links/rechts hinter den Schluchten in diesem Lauf (data/areale.ts) */
  areas?: [string, string];
  /** Schlanke Fassung: Werkbank dieses Laufs (data/schlank.ts) */
  bank?: import('./schlank').BankState;
  /** Schlanke Fassung: der Lauf wartet nach dem Kernbruch noch auf „Lauf starten“ (übersteht Neuladen) */
  wartet?: boolean;
  /** Runde 34: Boni-Wahl bei neuen Ebenen (data/boons.ts), nur für diesen Lauf */
  boon?: import('./boons').BoonState;
  /** Runde 48: Grabwurm (data/wurm.ts) und Stollenkarte (data/stollenkarte.ts), nur für diesen Lauf */
  wurm?: import('./wurm').WurmState;
  karte?: import('./stollenkarte').KarteState;
  /** Runde 51: das eigene Ding der Gegend in dieser Ebene (data/ortding.ts) */
  ding?: import('./ortding').DingState;
  /** Runde 54: Schatzkreuz, Knackkugel, Echo (data/gaeste.ts) */
  gast?: import('./gaeste').GastState;
  /** Runde 49: Herzschlag und Klangsteine (data/klang.ts) */
  klang?: import('./klang').KlangState;
  /** Runde 49: Riesen-Geoden dieses Laufs (data/geode.ts) */
  geode?: import('./geode').GeodeState;
  /** Runde 51: Etappen der aktuellen Ebene (25/50/75 %) */
  etappe?: import('./etappen').EtappenState;
}

export function newKern(): KernState { return { count: 0, shards: 0, total: 0, best: 0, ups: {}, mem: {} }; }
export function newRun(): RunState { return { maxDepth: 0, ore: 0, sec: 0, layers: 0 }; }

/** Kernsplitter für einen Kernbruch: ab dem Kern, jeder Meter tiefer gibt spürbar mehr. */
export function kernGain(s: GameState): number {
  const d = s.run.maxDepth;
  if (d < kernDepth(s)) return 0;
  // wächst mit der Tiefe quadratisch (nicht exponentiell), damit Kernsplitter nicht explodieren
  const base = 5 * Math.pow((d - 100) / 40, 2) + Math.max(0, Math.log10(Math.max(1, s.run.ore)) - 8);
  return Math.floor(base * kernStats(s).gainMult * zoneStats(s.zoneOre, 1, s.zoneGiga).kern * autoKernMult(s) * sealKernMult(s) * monKernMult(s) * hardKernMult(s));
}
/**
 * Ab welcher Tiefe der Kern brechbar ist. Balancing Runde 6: jeder Kernbruch schiebt den Kern 10 m tiefer
 * (höchstens 30-mal). Vorher gab es nach dem ersten Kernbruch alle 30 Minuten einen neuen (Bot: 7 in 8 h),
 * jetzt muss jeder Lauf ein Stück tiefer kommen.
 */
export const KERN_STEP = Number((globalThis as Record<string, unknown>).SIM_KSTEP) || 15;
/**
 * Runde 43 (Wunsch der Person: Kernbruch ging ab ~160 m in jedem Lauf): nach einem Bruch liegt der Kern immer
 * mindestens `KERN_GAP` m unter der bisher tiefsten Stelle (`s.kern.best`, gesetzt beim Bruch), nie flacher als die alte Regel.
 * Weltenbruch: zählt nur Kernbrüche dieser Welt (`kernsHere`), `best` steht nach dem Weltenbruch auf 0.
 * Runde 44 (Wunsch der Person: Lauf 2 etwas bremsen): nach dem 1. Kernbruch `KERN_GAP_FIRST` (35 m), klug brauchte für
 * Lauf 2 nur ~32 min. 35 m für jeden Lauf machte ab Lauf 3 Wände von 1,5-2 h bei 210-250 m.
 */
export const KERN_GAP = Number((globalThis as Record<string, unknown>).SIM_KGAP) || 20;
export const KERN_GAP_FIRST = 35;
export function kernDepth(s: GameState): number {
  const n = kernsHere(s), base = KERN_DEPTH + (SLIM ? 6 : KERN_STEP) * Math.min(n, 30);
  return n > 0 ? Math.max(base, (s.kern?.best || 0) + (SLIM ? 8 : n === 1 ? KERN_GAP_FIRST : KERN_GAP)) : base;
}
export function canKernbruch(s: GameState): boolean { return s.run.maxDepth >= kernDepth(s); }

export interface KernUpDef {
  id: string; name: string; max?: number; cost: (l: number) => number; effect: (l: number) => string;
  /** Runde 9 (Endgame): Stufe 2 des Kern-Baums ("Tiefer Kern"), erst ab so vielen Kernbrüchen kaufbar */
  needKern?: number;
  /** braucht zuerst dieses Kern-Upgrade */
  needUp?: string;
}
const x = (v: number) => '×' + fmt(v);
export const KERN_UPS: KernUpDef[] = [
  { id: 'k_power', name: 'Kern-Kraft', cost: l => Math.ceil(3 * Math.pow(1.7, l)), effect: l => `Schaden ${x(Math.pow(1.6, l))}` },
  { id: 'k_value', name: 'Kern-Glanz', cost: l => Math.ceil(3 * Math.pow(1.7, l)), effect: l => `alles Erz ${x(Math.pow(1.5, l))}` },
  { id: 'k_start', name: 'Frühstart', max: 8, cost: l => Math.ceil(2 * Math.pow(2, l)), effect: l => `jeder Lauf startet mit ${oreTxt(kernStartOre(l))} und ${5 * l} Krümeln` },
  { id: 'k_cheap', name: 'Kern-Rabatt', max: 10, cost: l => Math.ceil(4 * Math.pow(1.8, l)), effect: l => `Erz-Upgrades kosten ${pct(Math.pow(0.9, l))}` },
  { id: 'k_reach', name: 'Kern-Härte', max: 10, cost: l => Math.ceil(5 * Math.pow(1.9, l)), effect: l => `Krümel schaffen ${x(1 + 0.5 * l)} härtere Blöcke` },
  { id: 'k_shards', name: 'Kern-Splitter', max: 5, cost: l => Math.ceil(6 * Math.pow(2, l)), effect: l => `Pack-Splitter ${x(1 + 0.5 * l)}` },
  { id: 'k_buyer', name: 'Vorarbeiter', max: 5, cost: l => Math.ceil(10 * Math.pow(2.5, l)), effect: l => l ? `kauft alle ${autoBuyEvery(l)} s das günstigste Upgrade` : 'kauft Upgrades automatisch' },
  { id: 'k_packs', name: 'Kern-Packs', max: 2, cost: l => Math.ceil(8 * Math.pow(2.2, l)), effect: l => `+${l} Pack pro geschaffter Ebene` },
  { id: 'k_gain', name: 'Tiefensinn', max: 10, cost: l => Math.ceil(12 * Math.pow(2, l)), effect: l => `Kernsplitter ${x(1 + 0.25 * l)}` },
  // Runde 9: Tiefer Kern (Stufe 2) – Endgame, alles gedeckelt
  { id: 'k_echo', name: 'Tiefen-Echo', max: 6, needKern: 3, cost: l => Math.ceil(15 * Math.pow(1.9, l)),
    effect: l => `Rückenwind reicht bis ${Math.round(100 * echoShare(l))} % der Rekordtiefe` },
  { id: 'k_board2', name: 'Tiefbrett', max: 1, needKern: 3, cost: () => 40,
    effect: () => 'das Mittel-Fach wird zur Falltür: Kugeln fallen in ein zweites Brett mit Glocken und Preis-Fächern' },
  { id: 'k_trap', name: 'Breite Falltür', max: 2, needKern: 4, needUp: 'k_board2', cost: l => Math.ceil(60 * Math.pow(2.5, l)),
    effect: l => `${1 + 2 * l} Mittel-Fächer fallen ins Tiefbrett` },
  { id: 'k_bell', name: 'Glockengießer', max: 5, needKern: 4, needUp: 'k_board2', cost: l => Math.ceil(25 * Math.pow(2, l)),
    effect: l => `Glockenschlag schon nach ${chimeNeed(l)} Treffern, Goldregen mit ${chimeBalls(l)} Kugeln` },
  { id: 'k_reel4', name: 'Vierte Walze', max: 1, needKern: 5, cost: () => 90,
    effect: () => 'der Glücksautomat bekommt eine Bonus-Walze: ×2, ×3, Freispiel und die Krone (Joker, Vierling!)' },
];
/** Tiefen-Echo: Anteil der Rekordtiefe, bis zu dem Rückenwind hilft (Stufe 0 = 50 %). */
export { echoShare };
/** Tiefbrett: Treffer im Glocken-Fach bis zum Glockenschlag, Kugeln im Goldregen. */
export function chimeNeed(l: number) { return 40 - 5 * Math.min(5, l); }
export function chimeBalls(l: number) { return 20 + 4 * Math.min(5, l); }
/** Kann man dieses Kern-Upgrade schon kaufen (Kernbrüche, Vorgänger)? */
export function kernUpOpen(s: GameState, u: KernUpDef): boolean {
  if (!slimKern(u.id)) return false;
  if (u.needKern && kernsHere(s) < u.needKern) return false;
  if (u.needUp && !(s.kern?.ups?.[u.needUp] > 0)) return false;
  return true;
}
export const KERN_BY_ID: Record<string, KernUpDef> = Object.fromEntries(KERN_UPS.map(k => [k.id, k]));

export function kernStartOre(l: number) { return l <= 0 ? 0 : 100 * Math.pow(10, l); }
/** Kauft das günstigste Kern-Upgrade, wenn genug Kernsplitter da sind (Kern-Gärtner). */
export function buyCheapestKern(s: GameState): string | null {
  let best: KernUpDef | null = null, bc = Infinity;
  for (const u of KERN_UPS) {
    const l = s.kern.ups[u.id] || 0;
    if (u.max !== undefined && l >= u.max) continue;
    if (!kernUpOpen(s, u)) continue;
    const c = u.cost(l);
    if (c < bc) { bc = c; best = u; }
  }
  if (!best || bc > s.kern.shards) return null;
  s.kern.shards -= bc;
  s.kern.ups[best.id] = (s.kern.ups[best.id] || 0) + 1;
  return best.id;
}
export function autoBuyEvery(l: number) { return Math.max(2, 12 - 2 * l); }

export interface KernStats {
  dmgMult: number; oreMult: number; costMult: number; reachMult: number;
  startOre: number; startKrumel: number; shardMult: number; autoBuyEvery: number; packsPerLayer: number; gainMult: number;
}
export function kernStats(s: GameState): KernStats {
  const K = (id: string) => s.kern?.ups[id] || 0;
  const W = weltFx(s); // Weltenbruch: kleine Dauer-Boni aus dem Kristall-Raum
  return {
    dmgMult: Math.pow(1.6, K('k_power')) * W.dmg,
    oreMult: Math.pow(1.5, K('k_value')) * W.ore,
    costMult: Math.pow(0.9, K('k_cheap')),
    reachMult: 1 + 0.5 * K('k_reach'),
    startOre: kernStartOre(K('k_start')),
    startKrumel: 5 * K('k_start'),
    shardMult: 1 + 0.5 * K('k_shards'),
    autoBuyEvery: K('k_buyer') ? autoBuyEvery(K('k_buyer')) : 0,
    packsPerLayer: Math.min(2, K('k_packs')), // Runde 7: max 2 (alte Spielstände hatten bis 5)
    gainMult: (1 + 0.25 * K('k_gain')) * W.shards,
  };
}

/** Kernbruch: Erz, Erz-Upgrades, Dorf und Feld starten neu. Karten, Fundstücke, Ultra-Punkte, Splitter und Packs bleiben. */
export const TIEFBRETT_KERN = 3;
export function doKernbruch(s: GameState, opts: { deep?: { kind: string; slot: number } } = {}): number {
  const gain = kernGain(s);
  if (gain <= 0) return 0;
  // Runde 8: Rückblick vor dem Zurücksetzen (landet in s.kern.hist)
  const auto = nextAutomation(s);
  finishRun(s, gain, { deep: opts.deep, auto: auto?.name });
  s.kern.count++;
  earnAutomation(s, auto);
  // Runde 48: der 3. Kernbruch schenkt das Tiefbrett (vorher 40 Splitter, viele Läufe 4 hatten deshalb nichts Neues)
  if (!SLIM && kernsHere(s) >= TIEFBRETT_KERN && !s.kern.ups.k_board2) s.kern.ups.k_board2 = 1;
  s.kern.shards += gain;
  s.kern.total += gain;
  s.kern.best = Math.max(s.kern.best, s.run.maxDepth);
  rememberRun(s);
  if (SLIM) {
    traumErfuellen(s);
    const t = s.totals;
    if (s.kern.count >= WECKEN) s.kern.ende ??= { sec: t.playSec, depth: s.kern.best, blocks: t.blocks, balls: t.balls, ore: t.ore };
  }
  s.packs += 2 + autoPackBonus(s); // kleines Geschenk zum Neustart (Pack-Bote ab Stufe 2: mehr)
  startRun(s);
  return gain;
}

/** Setzt alles zurück, was zu einem Lauf gehört, und gibt den Kern-Startbonus. */
/** Startgeld (Runde 5): genau ein Krümel ("Mehr Krümel" kostet 10), auch nach jedem Kernbruch mindestens das. */
export const START_ORE = 10;

export function startRun(s: GameState) {
  const ks = kernStats(s);
  s.ore = Math.max(START_ORE, ks.startOre);
  s.upgrades = ks.startKrumel ? { more: ks.startKrumel } : {};
  s.field = null;
  s.store = { n: 0, value: 0 };
  s.oreRate = 0;
  s.run = newRun();
  s.village = {};
  // Holz-Grundstock für Hängebrücken, sobald die Expedition frei ist (sonst hängt man ohne Holz fest)
  s.mats = isUnlocked(s, 'expedition') ? { holz: EXP_START_WOOD } : {};
  // Forscher-Rang „Kristallkundler“: kleiner Material-Grundstock für jeden Lauf
  const sm = isUnlocked(s, 'expedition') ? rankPerks(s.expRank?.ruf || 0).startMats : null;
  if (sm) { s.mats.kristall = sm.kristall; s.mats.zahnrad = sm.zahnrad; }
  s.exp = newExpedition();
  beginRun(s);
  startChallengeRun(s); // Runde 47: nur noch vorgemerkte Regeln (alte Stände, Bot)
}

// ---------------- Ziel-Leiste ----------------
export interface GoalDef {
  text: string;
  /** Fortschritt 0..1 */
  prog: (s: GameState) => number;
  reward: { packs?: number; shards?: number; oreSec?: number };
  /** Warum das Ziel noch nicht machbar ist (null = machbar). Solange gesperrt, kommt erst ein späteres Ziel dran. */
  lock?: (s: GameState) => string | null;
  /** Was noch fehlt, obwohl das Ziel machbar ist (z. B. Baumaterial); steht statt der Belohnung im HUD. */
  need?: (s: GameState) => string | null;
  /** So tief muss man dafür (Demo: tiefer als ihr Ende bleibt gesperrt). */
  tief?: number;
}
const lvl = (s: GameState, id: string) => s.upgrades[id] || 0;
const frac = (v: number, goal: number) => Math.min(1, v / goal);
/** Ziel braucht ein Upgrade aus dem Laden: gesperrt, solange es dort noch nicht steht. */
const needUp = (id: string) => (s: GameState) => upgradeLockReasonId(s, id);
/** Gebäude-Ziel: zeigt, welches Baumaterial noch fehlt und woher es kommt. */
const needMats = (id: string) => (s: GameState) => {
  if (lvl(s, id)) return null;
  const miss = missingMatsText(s, id);
  return miss ? `Fehlt: ${miss}` : null;
};
/** Ziel braucht eine Freischaltung (z. B. Packs). */
const needUnlock = (id: string, name: string) => (s: GameState) =>
  isUnlocked(s, id) || s.kern?.count > 0 ? null : `${name} kommt ${UNLOCK_NEED[id]?.(s).text ?? 'bald'}`;
/**
 * Erster Eindruck: „Habe n Krümel“ erst, wenn die n-te Stufe von „Mehr Krümel“ normal kostet. Vorher (Tiefen-Grenze)
 * kostete sie ×OVERCAP (▲) – Neulinge sahen das Ziel und einen riesigen Preis. So kommt erst ein späteres Ziel dran.
 */
const needKrumel = (n: number) => (s: GameState) => {
  const u = UPGRADE_BY_ID.more;
  if (capOf(s, u) >= n) return null;
  const d = nextCapDepth(u, n - 1);
  return d === null ? null : `mehr Krümel ab ${fmt(d)} m Tiefe`;
};
/**
 * Runde 47 (Erster Eindruck): „Habe 15 Krümel“ stand ~30 min unerreichbar in der Leiste, weil ohne Haus nur 8 Betten
 * frei sind und Häuser erst mit dem Dorf kommen. Erst zeigen, wenn genug Betten da sind (sonst kommt ein späteres Ziel).
 */
const needBeds = (n: number) => (s: GameState) =>
  lvl(s, 'more') >= n ? null : krumelBedCap(s) >= n || s.kern?.count > 0 ? needKrumel(n)(s) : 'braucht Betten: erst Häuser im Dorf';
const depthGoal = (m: number, packs = 1): GoalDef => ({ text: `Grabe ${m} m tief`, prog: s => frac(s.run.maxDepth, m), reward: { packs }, tief: m });

/** Feste Ziele, in Reihenfolge. Danach geht es mit Tiefen-Zielen weiter. */
/** Runde 55: so lange wartet das Ziel „Klick ins Feld“ auf einen Klick, dann geht es ohne weiter. */
export const CLICK_GOAL_SEC = 150;

export const GOALS: GoalDef[] = [
  // Runde 5: die ersten Ziele führen ins Spiel ein (ein Schritt nach dem anderen)
  { text: 'Hol deinen ersten Krümel', prog: s => frac(lvl(s, 'more'), 1), reward: { oreSec: 12 } },
  // Runde 55: wer nie ins Feld klickt (Tutorial nur weitergeklickt), blieb hier hängen und bekam bis zu 40 min
  // kein weiteres Ziel. Nach CLICK_GOAL_SEC Spielzeit gilt es als geschafft (die Krümel graben ja trotzdem).
  { text: 'Klick ins Feld: markiere einen Block', prog: s => (s.totals.playSec || 0) >= CLICK_GOAL_SEC ? 1 : frac(s.totals.clicks, 1), reward: { oreSec: 15 } },
  { text: 'Habe 3 Krümel', prog: s => frac(lvl(s, 'more'), 3), reward: { oreSec: 20 } },
  { text: 'Lass 20 Kugeln durchs Nagelbrett rollen', prog: s => frac(s.totals.balls, 20), reward: { oreSec: 30 } },
  { text: 'Schaffe die erste Ebene', prog: s => frac(s.totals.layers, 1), reward: { oreSec: 45 } },
  { text: 'Habe 6 Krümel', prog: s => frac(lvl(s, 'more'), 6), reward: { oreSec: 45 }, lock: needKrumel(6) },
  // Runde 6: Spieler-Level schaltet den Laden Stück für Stück frei, das Dorf kommt später
  { text: 'Erreiche Spieler-Level 3', prog: s => frac(s.xp?.lvl ?? 1, 3), reward: { oreSec: 60 } },
  // Pack-Ziele erst ab 20 m (Pack-Freischaltung): vorher gab es hier ein Pack, das man nicht öffnen konnte,
  // und "Öffne 2 Packs" hing fest. Die Plätze 0..11 bleiben gleich lang, damit alte Spielstände passen.
  { text: 'Schaffe 5 Ebenen', prog: s => frac(s.totals.layers, 5), reward: { oreSec: 60 } },
  { text: 'Baue ein Haus', prog: s => frac(lvl(s, 'house'), 1), reward: { oreSec: 60 }, lock: needUp('house') },
  { text: 'Habe 15 Krümel', prog: s => frac(lvl(s, 'more'), 15), reward: { oreSec: 90 }, lock: needBeds(15) },
  depthGoal(PACKS_DEPTH),
  { text: 'Öffne 2 Packs', prog: s => frac(s.packsOpened, 2), reward: { oreSec: 60 }, lock: needUnlock('packs', 'Booster-Packs') },
  { text: 'Kaufe Bessere Fächer', prog: s => frac(lvl(s, 'bins'), 1), reward: { oreSec: 60 }, lock: needUp('bins') },
  { text: 'Baue 3 Häuser', prog: s => frac(lvl(s, 'house'), 3), reward: { packs: 1 }, lock: needUp('house') },
  { text: 'Schaffe 7 Ebenen', prog: s => frac(s.totals.layers, 7), reward: { packs: 1 } },
  depthGoal(MID_DEPTH, 2),
  { text: 'Öffne 10 Packs', prog: s => frac(s.packsOpened, 10), reward: { shards: 25 }, lock: needUnlock('packs', 'Booster-Packs') },
  depthGoal(DEMO ? DEMO_DEPTH : 60), // Demo: letztes Tiefen-Ziel
  { text: 'Baue die Schmiede', prog: s => lvl(s, 'smithy') ? 1 : 0.95 * matsFrac(s, 'smithy'), reward: { oreSec: 120 }, lock: needUp('smithy'), need: needMats('smithy') },
  { text: 'Finde ein Fundstück', prog: s => frac(Object.values(s.relics).reduce((a, b) => a + b, 0), 1), reward: { packs: 1 }, lock: needUnlock('schaetze', 'Schätze') },
  depthGoal(80, 2),
  { text: 'Kaufe 3 Spitzhacken', prog: s => frac(lvl(s, 'pick'), 3), reward: { oreSec: 300 }, lock: needUp('pick') },
  depthGoal(100),
  { text: 'Öffne 25 Packs', prog: s => frac(s.packsOpened, 25), reward: { packs: 2 }, lock: needUnlock('packs', 'Booster-Packs') },
  depthGoal(120),
  depthGoal(KERN_DEPTH, 3),
  { text: 'Kernbruch!', prog: s => frac(s.kern.count, 1), reward: { packs: 3 }, tief: KERN_DEPTH },
];

/** Ziel Nr. i: erst die festen, dann endlos weitere (Kernbrüche und neue Rekordtiefen). */
export function goalAt(i: number): GoalDef {
  if (i < GOALS.length) return GOALS[i];
  const n = i - GOALS.length;
  if (n % 2 === 0) {
    const k = 2 + n / 2;
    return { text: `${k}. Kernbruch`, prog: s => frac(s.kern.count, k), reward: { packs: 3 }, tief: KERN_DEPTH };
  }
  const m = KERN_DEPTH + 20 * (Math.floor(n / 2) + 1);
  return depthGoal(m, 2);
}

export function goalRewardText(g: GoalDef, oreRate: number): string {
  const r = g.reward, out: string[] = [];
  if (r.packs) out.push(`${r.packs} ${r.packs === 1 ? 'Pack' : 'Packs'}`);
  if (r.shards) out.push(`${r.shards} Splitter`);
  if (r.oreSec) out.push(`${oreTxt(goalOre(r.oreSec, oreRate))}`);
  return out.join(' + ');
}
export function goalOre(sec: number, oreRate: number) { return Math.max(25 * sec / 30, oreRate * sec); }

/** So viele Ziele schaut die Leiste voraus, wenn das aktuelle noch gesperrt ist. */
const GOAL_LOOKAHEAD = 8;

/** Warum Ziel g gerade nicht machbar ist (null = machbar). */
export function goalLock(s: GameState, g: GoalDef): string | null {
  if (DEMO && (g.tief || 0) > DEMO_DEPTH) return 'kommt im vollen Spiel';
  return g.lock?.(s) ?? null;
}

/**
 * Nummer des Ziels, das die Leiste gerade zeigt: das erste machbare ab s.goal (gesperrte warten und kommen
 * zurück, sobald sie gehen). Ist in den nächsten Zielen keins machbar, bleibt es bei s.goal (mit Grund).
 */
export function currentGoal(s: GameState): number {
  const ahead = s.goalAhead || [];
  for (let i = s.goal; i < s.goal + GOAL_LOOKAHEAD; i++) {
    if (ahead.includes(i)) continue;
    if (!goalLock(s, goalAt(i))) return i;
  }
  return s.goal;
}

/** Hakt geschaffte Ziele ab (höchstens 3 auf einmal) und gibt die Belohnungen. Gibt die geschafften Ziele zurück. */
export function claimGoals(s: GameState): GoalDef[] {
  if (SLIM) return []; // schlanke Fassung: ein einziges Ziel (Steindecken), siehe data/schlank.ts
  const done: GoalDef[] = [];
  if (!Array.isArray(s.goalAhead)) s.goalAhead = [];
  while (done.length < 3) {
    const i = currentGoal(s), g = goalAt(i);
    if (goalLock(s, g) || g.prog(s) < 1) break;
    const r = g.reward;
    if (r.packs) s.packs += r.packs;
    if (r.shards) s.shards += r.shards;
    if (r.oreSec) { const v = goalOre(r.oreSec, s.oreRate); s.ore += v; s.totals.ore += v; s.run.ore += v; }
    done.push(g);
    if (i === s.goal) {
      s.goal++;
      // vorgezogene Ziele, die schon geschafft sind, überspringen
      for (let k = s.goalAhead.indexOf(s.goal); k >= 0; k = s.goalAhead.indexOf(s.goal)) { s.goalAhead.splice(k, 1); s.goal++; }
    } else s.goalAhead.push(i);
  }
  return done;
}
