// Plinko-Ausbau: Spezial-Nägel, Spezial-Kugeln, wechselnde Fächer und der Glücksautomat.
// Hier stehen Upgrades, ausgerechnete Werte und die Walzen-Logik (ohne Grafik, damit testbar).
import { fmt, pct } from '../format';
import type { GameState } from '../state';
import { stubeBonus } from './stubenkruemel';
import type { UpgradeDef } from './upgrades';
import { losChance, losCooldown } from './luck';
import { autoDropEvery } from './autoshop';
import { bellCount, bellPause, BELL_MULT, BELL_RING, chainCount, CHAIN_FULL, CHAIN_LEN, CHAIN_STEP, spinnerCount, SPIN_MULT } from './spezialnaegel';
import { binEventEvery, blitzPegs, blitzTargets, BLITZ_CHARGE, BLITZ_MULT, GOLD_MULT, kometChance, schatzChance, starPegs, STAR_MULT } from './plinkofun';
import { zielBurst, zielMult, zielNeed, ZIEL_MAX } from './zielfach';
import { IGEL_MAX, igelEvery, igelWalk, LATERNE_MAX, laterneCap, laterneEvery, laterneStep } from './sonderkugeln';

const x = (v: number) => '×' + fmt(v);

export const PLINKO_UPGRADES: UpgradeDef[] = [
  // Auto-Einwurf (Kugel-Trichter): seit Runde 9 im Automatik-Reiter, siehe data/autoshop.ts
  // Kugel-Quelle: passive Kugeln, die von selbst ins Brett rollen (auch wenn gerade nichts abgebaut wird)
  { id: 'quelle', name: 'Kugel-Quelle', group: 'Nagelbrett', baseCost: 40, growth: 2.3, max: 12, unlockOre: 30, depthStep: 6,
    effect: l => `alle ${fmt(springEvery(l))} s rollt eine Gratis-Kugel ins Brett` },
  { id: 'quellgold', name: 'Goldene Quelle', group: 'Nagelbrett', baseCost: 400, growth: 2.6, max: 10, unlockOre: 250, depthStep: 12,
    effect: l => `Gratis-Kugeln sind ${x(springValue(l))} so viel wert` },
  // Wechselnde Fächer
  { id: 'hotbin', name: 'Heiße Fächer', group: 'Nagelbrett', baseCost: 600, growth: 2.4, max: 12, unlockOre: 300,
    effect: l => `${hotBinCount(l) === 1 ? '1 Fach brennt' : hotBinCount(l) + ' Fächer brennen'} (${x(hotBinMult(l))}), wechseln alle ${fmt(hotBinEvery(l))} s` },
  // Spezial-Nägel
  { id: 'bumperpeg', name: 'Sprung-Nägel', group: 'Nagelbrett', baseCost: 900, growth: 2.2, max: 10, unlockOre: 500,
    effect: l => `${2 * l} Nägel schleudern Kugeln hoch (+10 % Wert je Sprung)` },
  { id: 'luckypeg', name: 'Klee-Nägel', group: 'Nagelbrett', baseCost: 3500, growth: 2.3, max: 10, unlockOre: 2000,
    effect: l => `${l} Nägel: ${pct(luckyPegChance(l))} Chance auf ×5` },
  { id: 'multipeg', name: 'Kugelregen-Nägel', group: 'Nagelbrett', baseCost: 8000, growth: 2.4, max: 8, unlockOre: 4000,
    effect: l => `${l} Nägel lassen Mini-Kugeln regnen` },
  { id: 'portalpeg', name: 'Portal-Nägel', group: 'Nagelbrett', baseCost: 15000, growth: 2.8, max: 5, unlockOre: 6000,
    effect: l => `${l} Portale werfen Kugeln wieder nach oben (×1,25)` },
  // Spezial-Kugeln
  { id: 'giantball', name: 'Riesen-Kugeln', group: 'Nagelbrett', baseCost: 2000, growth: 2.2, max: 10, unlockOre: 1200,
    effect: l => `${pct(0.02 * l)} der Kugeln sind riesig (×4 Wert)` },
  { id: 'rainbowball', name: 'Regenbogen-Kugeln', group: 'Nagelbrett', baseCost: 4500, growth: 2.3, max: 10, unlockOre: 2500,
    effect: l => `${pct(0.02 * l)} Regenbogen-Kugeln: +15 % Wert pro Nagel` },
  { id: 'luckyball', name: 'Würfel-Kugeln', group: 'Nagelbrett', baseCost: 1500, growth: 2.2, max: 10, unlockOre: 800,
    effect: l => `${pct(0.03 * l)} Würfel-Kugeln: Münzwurf ×4 oder ×½` },
  // Runde 10 (Plinko-Spaß): seltene, aber kräftige Nägel und Kugeln, siehe data/plinkofun.ts
  { id: 'schatzball', name: 'Schatz-Kugeln', group: 'Nagelbrett', baseCost: 5000, growth: 2.4, max: 6, unlockOre: 2500,
    effect: l => `${pct(schatzChance(l))} Schatz-Kugeln: öffnen sich im Fach (Erz, Münze, Splitter, Los ...)` },
  { id: 'sternpeg', name: 'Sternen-Nägel', group: 'Nagelbrett', baseCost: 60000, growth: 2.6, max: 5, unlockOre: 30000,
    effect: l => `${starPegs(l)} Nägel gehen ab und zu als Stern auf: Treffer ×${STAR_MULT}` },
  { id: 'kometball', name: 'Kometen-Kugeln', group: 'Nagelbrett', baseCost: 120000, growth: 2.6, max: 5, unlockOre: 60000,
    effect: l => `${pct(kometChance(l))} Kometen: +20 % je Nagel, das Fach glüht danach` },
  { id: 'blitzpeg', name: 'Blitz-Nägel', group: 'Nagelbrett', baseCost: 250000, growth: 2.7, max: 5, unlockOre: 120000,
    effect: l => `${blitzPegs(l)} Nägel laden sich auf: nach ${BLITZ_CHARGE} Treffern Blitz auf ${blitzTargets(l)} Kugeln (×${fmt(BLITZ_MULT)})` },
  // Runde 16 (Feste & Klang): Ketten-, Dreh- und Glocken-Nägel, siehe data/spezialnaegel.ts
  { id: 'kettenpeg', name: 'Ketten-Nägel', group: 'Nagelbrett', baseCost: 300000, growth: 2.7, max: 4, unlockOre: 150000,
    effect: l => `${chainCount(l)} ${chainCount(l) === 1 ? 'Kette' : 'Ketten'} aus ${CHAIN_LEN} Nägeln: je Glied ${x(CHAIN_STEP)}, ganze Kette noch ${x(CHAIN_FULL)}` },
  { id: 'drehpeg', name: 'Drehkreuze', group: 'Nagelbrett', baseCost: 600000, growth: 2.7, max: 4, unlockOre: 300000,
    effect: l => `${spinnerCount(l)} ${spinnerCount(l) === 1 ? 'Drehkreuz wirbelt' : 'Drehkreuze wirbeln'} Kugeln zur Seite (einmal ${x(SPIN_MULT)})` },
  { id: 'glockpeg', name: 'Glocken-Nägel', group: 'Nagelbrett', baseCost: 1200000, growth: 2.8, max: 4, unlockOre: 600000,
    effect: l => `${bellCount(l)} ${bellCount(l) === 1 ? 'Glocke läutet' : 'Glocken läuten'} das Fach darunter golden (${x(BELL_MULT)}, ${BELL_RING} s, Pause ${fmt(bellPause(l))} s)` },
  // Runde 39: Zielfach (Klick auf ein Fach), siehe data/zielfach.ts
  { id: 'zielfach', name: 'Zielfach', group: 'Nagelbrett', baseCost: 40000, growth: 2.6, max: ZIEL_MAX, unlockOre: 20000,
    effect: l => `Klick auf ein Fach = Ziel: Kugeln dort ${x(zielMult(l))}, alle ${zielNeed(l)} Treffer Volltreffer (${zielBurst(l)} Kugelwerte)` },
  // Runde 48: seltene Sonderkugeln, siehe data/sonderkugeln.ts
  { id: 'laternekugel', name: 'Laternen-Kugel', group: 'Nagelbrett', baseCost: 2500000, growth: 3, max: LATERNE_MAX, unlockOre: 1200000,
    effect: l => `alle ${laterneEvery(l)} s schwebt eine Laterne durchs Brett: +${pct(laterneStep(l))} Wert je Nagel (bis ${x(1 + laterneCap(l))}), Klick = doppelt` },
  { id: 'igelkugel', name: 'Igel-Kugel', group: 'Nagelbrett', baseCost: 6000000, growth: 3, max: IGEL_MAX, unlockOre: 3000000,
    effect: l => `alle ${igelEvery(l)} s hüpft ein Igel ins Brett und läuft danach ${igelWalk(l)} Fächer weit, sammelt dort ein (Klick = 2 weiter)` },
  // Glücksspiel
  { id: 'binevent', name: 'Fächer-Überraschung', group: 'Glücksspiel', baseCost: 20000, growth: 2.5, max: 6, unlockOre: 10000,
    effect: l => `etwa alle ${fmt(binEventEvery(l))} s: Goldfach (×${GOLD_MULT}), ?-Fach, Glücks-Ballon oder Kugelschauer` },
  { id: 'jackpot', name: 'Jackpot-Fach', group: 'Glücksspiel', baseCost: 2500, growth: 2.5, max: 15, unlockOre: 1500,
    effect: l => `wanderndes Fach gibt ${pct(tokenChance(l))} Chance auf eine Automaten-Münze` },
  { id: 'slotluck', name: 'Glücks-Walzen', group: 'Glücksspiel', baseCost: 5000, growth: 2.6, max: 10, unlockOre: 3000,
    effect: l => `Drillinge ${pct(nudge(l) / nudge(0))} so oft` },
  { id: 'fever', name: 'Kugel-Fieber', group: 'Glücksspiel', baseCost: 6000, growth: 2.5, max: 10, unlockOre: 3000,
    effect: l => `Fieber dauert ${fmt(feverDur(l))} s (alle Fächer ×2)` },
  { id: 'slotpay', name: 'Fette Gewinne', group: 'Glücksspiel', baseCost: 9000, growth: 2.7, max: 10, unlockOre: 5000,
    effect: l => `Automaten-Gewinne ${x(Math.pow(1.3, l))}` },
  // Runde 11: großer Automat (3 Reihen, Gewinnlinien, Bonus-Runde). Zahlen und Regeln in data/slots.ts.
  { id: 'slotbau', name: 'Automat-Ausbau', group: 'Glücksspiel', baseCost: 40000, growth: 4.5, max: 4, unlockOre: 20000, needDepth: 30,
    effect: l => ['1 Gewinnlinie', 'großer Automat: 3 Reihen, 3 Gewinnlinien', '5 Gewinnlinien (2 schräge)', '5 Linien · 3 Sterne = 4 Freispiele ×2', '5 Linien · 3 Sterne = 6 Freispiele ×3'][Math.min(l, 4)] },
  // Runde 7: Rubbellose aus dem Jackpot-Fach (gedeckelt über eine Pause, damit keine Los-Flut entsteht)
  { id: 'losfach', name: 'Los-Fach', group: 'Glücksspiel', baseCost: 15000, growth: 2.8, max: 8, unlockOre: 8000, needDepth: 36,
    effect: l => l ? `Jackpot-Fach: ${pct(losChance(l))} Chance auf ein Rubbellos (höchstens alle ${fmt(losCooldown(l) / 60)} min)` : 'das Jackpot-Fach wirft ab und zu ein Rubbellos aus' },
];

export function hotBinCount(l: number) { return l <= 0 ? 0 : 1 + Math.floor(l / 4); }
export function hotBinMult(l: number) { return l <= 0 ? 1 : 3 + 0.5 * (l - 1); }
export function hotBinEvery(l: number) { return Math.max(6, 14 - 0.5 * l); }
export function luckyPegChance(l: number) { return Math.min(0.2, 0.06 + 0.01 * l); }
export function tokenChance(l: number) { return l <= 0 ? 0 : Math.min(0.5, 0.06 + 0.02 * l); }
export function nudge(l: number) { return 0.18 + 0.04 * l; }
export function feverDur(l: number) { return 10 + 3 * l; }

export interface PlinkoStats {
  hotBins: number; hotMult: number; hotEvery: number;
  bumperPegs: number; luckyPegs: number; luckyChance: number; multiPegs: number; portalPegs: number;
  giantBall: number; rainbowBall: number; luckyBall: number;
  jackpot: boolean; tokenChance: number; jackpotSpeed: number;
  slotLuck: number; feverDur: number; slotPay: number; slotBuild: number;
  /** Los-Fach (Runde 7): Stufe */
  losfach: number;
  /** Runde 10 Plinko-Spaß: Stufen (Zahlen in data/plinkofun.ts) */
  starPegs: number; blitzPegs: number; blitzLvl: number; schatzBall: number; kometBall: number; binEvent: number;
  /** Runde 16: Ketten, Drehkreuze, Glocken (Anzahl) und Glocken-Stufe */
  chainPegs: number; spinPegs: number; bellPegs: number; bellLvl: number;
  /** Kugel-Trichter: alle so viele Sekunden automatisch einwerfen (0 = aus, Knopf nötig) */
  autoDrop: number;
  /** Kugel-Quelle: alle so viele Sekunden eine Gratis-Kugel */
  springEvery: number;
  /** Kugel-Quelle: Wert einer Gratis-Kugel in „Blöcken“ der aktuellen Tiefe */
  springValue: number;
}

export function computePlinkoStats(s: GameState): PlinkoStats {
  const L = (id: string) => s.upgrades[id] || 0;
  const kr = s.stubeKr ?? []; // Runde 26: Stuben-Krümel
  return {
    hotBins: hotBinCount(L('hotbin')), hotMult: hotBinMult(L('hotbin')), hotEvery: hotBinEvery(L('hotbin')),
    bumperPegs: 2 * L('bumperpeg'), luckyPegs: L('luckypeg'), luckyChance: luckyPegChance(L('luckypeg')),
    multiPegs: L('multipeg'), portalPegs: L('portalpeg'),
    giantBall: 0.02 * L('giantball'), rainbowBall: 0.02 * L('rainbowball'), luckyBall: 0.03 * L('luckyball'),
    jackpot: L('jackpot') > 0, tokenChance: Math.min(0.6, tokenChance(L('jackpot')) * stubeBonus(kr, 'muenze')), jackpotSpeed: 0.7,
    slotLuck: nudge(L('slotluck')), feverDur: feverDur(L('fever')) * stubeBonus(kr, 'fieber'), slotPay: Math.pow(1.3, L('slotpay')) * stubeBonus(kr, 'kasse'), slotBuild: L('slotbau'), losfach: L('losfach'),
    starPegs: starPegs(L('sternpeg')), blitzPegs: blitzPegs(L('blitzpeg')), blitzLvl: L('blitzpeg'),
    schatzBall: schatzChance(L('schatzball')), kometBall: kometChance(L('kometball')), binEvent: L('binevent'),
    chainPegs: chainCount(L('kettenpeg')), spinPegs: spinnerCount(L('drehpeg')), bellPegs: bellCount(L('glockpeg')), bellLvl: L('glockpeg'),
    autoDrop: L('trichter') && !s.autoOff?.trichter ? autoDropEvery(1 + L('trichter_takt')) : 0,
    springEvery: springEvery(L('quelle')),
    springValue: springValue(L('quellgold')),
  };
}

/**
 * Kugel-Quelle: läuft immer (auch ohne Upgrade), damit das Spiel nie ganz stillsteht.
 * Eine Gratis-Kugel ist so viel wert wie ein Block der aktuellen Tiefe (mal springValue).
 * Steht der Fortschritt still, sprudelt sie schneller (STALL_BOOST), damit auch der
 * unaufmerksamste Spieler wieder an Erz für das nächste Upgrade kommt.
 */
export const springEvery = (l: number) => 6 * Math.pow(0.82, l);
export const springValue = (l: number) => 1 + 0.5 * l;
export const SPRING_STALL_SEC = 90;
export const SPRING_STALL_BOOST = 4;

/**
 * Runde 9 (Wunsch der Person: "60 Kugeln am Anfang zu viel, 1 Kugel mehr Impact"): so viele abgebaute Blöcke
 * ergeben zusammen EINE Kugel mit ihrem gemeinsamen Wert. Weniger Kugeln, jede zählt mehr.
 */
export const BALL_BUNDLE = 3;

/**
 * Runde 52 (Wunsch der Person: Brett im Late zu voll, „weniger Kugeln mit mehr Impact, viel langsamer hochskalieren“):
 * höchstens so viele Kugeln je Sekunde rollen neu aufs Brett. Kommt mehr, trägt eine Kugel mehrere (Gewicht `wt`),
 * der Wert bleibt gleich. Mid kommen ~3 je Sekunde (unverändert), spät waren es 25 und mehr.
 */
export const BALL_RATE_MAX = Number((globalThis as { SIM_BALLRATE?: number }).SIM_BALLRATE) || 5;
/** Wie viele Kugel-Einheiten eine neue Kugel höchstens trägt: so viele, dass das Einwurf-Tempo erhalten bleibt. */
export const ballLoad = (dropRate: number) => Math.max(1, Math.ceil(dropRate / BALL_RATE_MAX - 1e-9));
/** Neue Kugeln je Sekunde beim Einwerfen. */
export const ballRate = (dropRate: number) => Math.min(dropRate, BALL_RATE_MAX);
/**
 * Zufall je Kugel bei schweren Kugeln: zählt wie `wt` einzelne Würfe mit Chance `p` (gleicher Erwartungswert),
 * mit nur einer Zufallszahl `r`. Gibt die Zahl der Treffer zurück.
 */
export function wroll(p: number, wt: number, r: number): number {
  const e = Math.max(0, p) * Math.max(1, wt);
  const n = Math.floor(e);
  return n + (r < e - n ? 1 : 0);
}
/** Wie groß eine schwere Kugel aussieht (nur Bild, die Physik bleibt gleich). */
export const ballLook = (wt = 1) => wt >= 6 ? 1.3 : wt >= 3 ? 1.15 : 1;

/** Kugel-Trichter: Abstand zwischen zwei automatischen Einwürfen. */
export { autoDropEvery };

// ---------------- Glücksautomat ----------------
export type Sym = 'ore' | 'ball' | 'shard' | 'clover' | 'star' | 'seven';
export const SYMS: Sym[] = ['ore', 'ball', 'shard', 'clover', 'star', 'seven'];
const WEIGHT: Record<Sym, number> = { ore: 30, ball: 24, shard: 18, clover: 14, star: 9, seven: 5 };
const TOTAL_W = SYMS.reduce((a, k) => a + WEIGHT[k], 0);

export function rollSym(r: () => number = Math.random): Sym {
  let v = r() * TOTAL_W;
  for (const k of SYMS) { v -= WEIGHT[k]; if (v < 0) return k; }
  return 'ore';
}

/** Drei Walzen. Die zweite folgt der ersten öfter, die dritte „rutscht nach“ (Glücks-Walzen). */
export function rollReels(luck: number, r: () => number = Math.random): [Sym, Sym, Sym] {
  const a = rollSym(r);
  const b = r() < 0.22 ? a : rollSym(r);
  const c = a === b && r() < luck ? a : rollSym(r);
  return [a, b, c];
}

export type Prize =
  | { kind: 'none' }
  | { kind: 'ore'; secs: number }
  | { kind: 'balls'; n: number }
  | { kind: 'shards'; packFrac: number }
  | { kind: 'fever'; frac: number; mult: number }
  | { kind: 'pack'; n: number }
  | { kind: 'jackpot' }
  /** Schlüssel für Tresor-Blöcke im Feld (gibt es nur hier) */
  | { kind: 'key'; n: number }
  /** Werkzeug-Fieber: alle gesperrten Blöcke (Eisenfels, Kristallpanzer, Glutkern, Tresor) kurz offen, dazu Kugel-Fieber */
  | { kind: 'tools'; secs: number; fever: number }
  /** Glücksader: dicke Ader des besten Erzes erscheint im Feld, dazu etwas Sofort-Erz */
  | { kind: 'vein'; size: number; secs: number }
  /** Rubbellos (Runde 7, nach der Freischaltung; vorher Splitter) */
  | { kind: 'ticket'; n: number }
  /** Automaten-Münzen (Runde 11, aus Rubbellosen) */
  | { kind: 'tokens'; n: number };

/** Schlüssel beim Jackpot (777) */
export const JACKPOT_KEYS = 3;

/**
 * Was die Walzen auszahlen: Drilling = groß, Paar (zwei gleiche irgendwo) = klein.
 * Runde 5: Der Automat ist die einzige Quelle für Schlüssel (Tresore) und Werkzeug-Fieber (gesperrte Blöcke)
 * und malt Glücksadern ins Feld. So hat er einen festen Platz im Abbau.
 */
export function prizeFor(reels: Sym[]): { prize: Prize; tier: 0 | 1 | 2 | 3 } {
  const [a, b, c] = reels;
  if (a === b && b === c) {
    switch (a) {
      case 'ore': return { prize: { kind: 'vein', size: 12, secs: 45 }, tier: 2 };
      case 'ball': return { prize: { kind: 'balls', n: 40 }, tier: 2 };
      case 'shard': return { prize: { kind: 'shards', packFrac: 0.6 }, tier: 2 };
      case 'clover': return { prize: { kind: 'tools', secs: 90, fever: 1 }, tier: 2 };
      case 'star': return { prize: { kind: 'pack', n: 1 }, tier: 2 };
      case 'seven': return { prize: { kind: 'jackpot' }, tier: 3 };
    }
  }
  const pair = a === b || a === c ? a : b === c ? b : null;
  if (!pair) return { prize: { kind: 'none' }, tier: 0 };
  switch (pair) {
    case 'ore': return { prize: { kind: 'vein', size: 4, secs: 8 }, tier: 1 };
    case 'ball': return { prize: { kind: 'balls', n: 10 }, tier: 1 };
    case 'shard': return { prize: { kind: 'shards', packFrac: 0.12 }, tier: 1 };
    case 'clover': return { prize: { kind: 'tools', secs: 25, fever: 0.4 }, tier: 1 };
    case 'star': return { prize: { kind: 'ticket', n: 1 }, tier: 1 };
    case 'seven': return { prize: { kind: 'key', n: 1 }, tier: 1 };
  }
}

/** Ein Dreh ohne Münze kostet so viel Erz (ca. 15 s Einkommen, mindestens 25). */
export function spinCost(oreRate: number) { return Math.max(25, Math.ceil(oreRate * 15)); }
export const MAX_TOKENS = 25;

/**
 * Splitter-Gewinn am Glücksautomaten. Balancing Runde 5: nicht mehr ein fester Anteil eines Packs
 * (sonst gab der Automat im Mid Game Hunderte Packs, Bot: 512 Packs bis zum Kern), sondern Preis^0,75:
 * am Anfang fast wie vorher, später ein immer kleinerer Teil eines Packs.
 */
export function slotShards(packCost: number, packFrac: number, mul: number): number {
  return packFrac * Math.min(mul, 3) * Math.pow(10, 0.25) * Math.pow(Math.max(1, packCost), 0.75);
}

// ---------------- Runde 9: Vierte Walze (Endgame, Kern-Upgrade „Vierte Walze“) ----------------
/** Bonus-Walze rechts am Automaten: leer, ×2, ×3, Freispiel oder Krone (Joker). */
export type Sym4 = 'blank' | 'x2' | 'x3' | 'free' | 'crown';
export const SYMS4: Sym4[] = ['blank', 'x2', 'x3', 'free', 'crown'];
const WEIGHT4: Record<Sym4, number> = { blank: 58, x2: 24, x3: 8, free: 7, crown: 3 };
const TOTAL_W4 = SYMS4.reduce((a, k) => a + WEIGHT4[k], 0);
export function rollSym4(r: () => number = Math.random): Sym4 {
  let v = r() * TOTAL_W4;
  for (const k of SYMS4) { v -= WEIGHT4[k]; if (v < 0) return k; }
  return 'blank';
}
/** Vierling: Gewinn wie der Drilling, mal so viel, dazu Packs und Kernsplitter. */
export const VIER_MULT = 4;
export const VIER_PACKS = 1;
export const VIER_KERN = 2;
export interface Spin4 { prize: Prize; tier: 0 | 1 | 2 | 3 | 4; mul: number; free: boolean; vier: boolean }
/**
 * Was drei Walzen plus Bonus-Walze auszahlen. Die Krone ist ein Joker: Paar + Krone = Drilling,
 * Drilling + Krone = Vierling (Stufe 4). ×2/×3 vervielfachen zählbare Gewinne (Packs nicht), Freispiel gibt eine Münze.
 */
export function prizeFor4(reels: Sym[], r4: Sym4): Spin4 {
  const base = prizeFor(reels);
  const [a, b, c] = reels;
  const triple = a === b && b === c;
  if (r4 === 'crown') {
    if (triple) return { prize: base.prize, tier: 4, mul: VIER_MULT, free: false, vier: true };
    const pair = a === b || a === c ? a : b === c ? b : null;
    if (pair) { const up = prizeFor([pair, pair, pair]); return { prize: up.prize, tier: up.tier, mul: 1, free: false, vier: false }; }
    return { prize: base.prize, tier: base.tier, mul: 2, free: false, vier: false };
  }
  const mul = r4 === 'x2' ? 2 : r4 === 'x3' ? 3 : 1;
  return { prize: base.prize, tier: base.tier, mul: base.tier > 0 ? mul : 1, free: r4 === 'free', vier: false };
}
