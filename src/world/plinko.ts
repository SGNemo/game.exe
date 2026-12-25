// Plinko-Ausbau in der Welt: Spezial-Nägel, Spezial-Kugeln, heiße Fächer, wanderndes Jackpot-Fach,
// Kugel-Fieber und der Glücksautomat neben dem Brett.
import { canSpend } from '../data/upgrades';
import { oreTxt } from '../coins';
import { noteMoment } from '../data/recap';
import { isUnlocked } from '../data/unlocks';
import { drawSprite, hasAnim, hasSheet } from '../assets';
import type { Payout } from '../data/luck';
import { ballLook, JACKPOT_KEYS, MAX_TOKENS, prizeFor, prizeFor4, rollReels, rollSym4, slotShards, spinCost, VIER_KERN, VIER_PACKS, wroll, type Prize, type Sym, type Sym4 } from '../data/plinko';
import { meister } from '../data/endgame';
import { EXTRA_LINE_PAY, freeSpinMult, freeSpinsFor, LINES, lineWins, linesFor, rollGrid, scatterHit, sideLinePrize, spinCostMult, type LineWin } from '../data/slots';
import { SLIM } from '../data/schlank';
import { duckMusic, sfx } from '../sfx';
import { POT_SHARE, POT_SLOT_MISS } from '../data/jackpot';
import { currentPackCost } from '../stats';
import type { Game } from './game';
import { BIN_H } from './layout';
import { PlinkoFun } from './plinkofun';
import { SpecialPegs } from './spezialnaegel';
import { Zielfach } from './zielfach';
import { Sonderkugeln } from './sonderkugeln';
import { outlined, LABEL_NEAR } from './label';
import { drawPlate } from './bubble';
import { CoinShower } from './coinshower';
import { drawPixelArc, drawPixelPath, pixelFrame } from './marks';
import { glowPx } from './glow';
import { coinBurst, guestPlays, LEAVE_COINS, mayAutoPlay, slotNearMiss, streakText } from '../data/gamblehand';

export type BallKind = '' | 'gold' | 'bomb' | 'bounce' | 'giant' | 'rainbow' | 'lucky' | 'mini' | 'schatz' | 'komet' | 'laterne' | 'igel' | 'knack';
export interface Ball {
  x: number; y: number; px: number; py: number; vx: number; vy: number;
  value: number; ore: string; kind: BallKind; r: number;
  canSplit: boolean; goldHits: number; bounced: boolean; hits: number;
  bumps: number; luckyHits: number; portals: number; rain: number;
  /** Grundwert beim Einwurf (für den Deckel der Plinko-Multiplikatoren) */
  v0?: number;
  /** Runde 52: so viele Kugeln trägt diese eine (weniger Kugeln, gleicher Wert). Fehlt = 1. */
  wt?: number;
  /** Runde 10 Plinko-Spaß: schon einen Stern getroffen / vom Blitz getroffen / Kometen-Treffer */
  star?: boolean; zap?: boolean; kHits?: number;
  /** Runde 16: Ketten-Glieder (Bits je Kette und Platz), Anzahl, ganze Kette geschafft; Drehkreuz schon gewirbelt */
  chainMask?: number; chainN?: number; chainFull?: boolean; spun?: boolean;
  /** Summe der Nagel-Level aller getroffenen Nägel (Nagel-Level) */
  lvSum?: number;
  /** Willkommens-Regen nach Abwesenheit: Erz zählt als Bonus (nicht in die Erz-Rate) */
  bonus?: boolean;
  /** Runde 48 Laternen-Kugel: angeklickt (heller) und Zuwachs bisher (Anteil des Grundwerts) */
  hell?: boolean; lg?: number;
  /** Runde 54 Knackkugel: Risse (3 = offen) und davon von Hand geklickt */
  riss?: number; rissHand?: number;
}
/** 0 normal, 1 Gold, 2 Teiler, 3 Sprung, 4 Klee, 5 Portal, 6 Kugelregen, 7 Stern, 8 Blitz (Runde 10), 9 Kette, 10 Drehkreuz, 11 Glocke (Runde 16) */
export type PegType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export interface Peg { x: number; y: number; type: PegType; lit: number; /** Farbe des letzten Treffers (nur Anzeige) */ hue?: string; /** Nagel-Level: Schlüssel im Spielstand, Treffer, Level */ key?: string; xp?: number; lv?: number; /** Runde 16: Nummer der Kette (Ketten-Nagel) */ chain?: number }
export const PEG_ANIM = ['normal', 'gold', 'split', 'bumper', 'lucky', 'portal', 'multi', 'star', 'blitz', 'chain', 'spinner', 'bell'] as const;
const PEG_COLOR = ['#ffffff', '#f0d070', '#9ad7e0', '#ff7ad0', '#7dff9a', '#c08aff', '#6fe0ff', '#fff3a0', '#8fd8ff', '#ffb35a', '#7ae8ff', '#ffd166'];
const RAINBOW = ['#ff6b6b', '#ffb36a', '#ffe66a', '#7dff9a', '#6fc8ff', '#c08aff'];
const SYM_COLOR: Record<Sym, string> = { ore: '#a9a6b8', ball: '#ffffff', shard: '#ff8fd0', clover: '#7dff9a', star: '#ffe066', seven: '#ff5f6d' };
/** Leuchtfarbe je Erz für Schweif und Nagel-Blitz (passend zu den Kugel-Sprites). */
export const BALL_COLOR: Record<string, string> = {
  grass: '#7dc86a', dirt: '#c89a6a', loam: '#d8a070', stone: '#b9b4d0', hardstone: '#9a90c0', obsidian: '#9a6cf0', magma: '#ff7a3c',
  coal: '#8a86a0', copper: '#ff9a5a', iron: '#c8d0f0', crystal: '#6ef0ff', gold: '#ffd05a', emerald: '#5aff96', stardust: '#be8cff',
  bernstein: '#ffab3a', jade: '#4fd69a', saphir: '#4f7dff', rubin: '#ff3a5c', leerkristall: '#9a5cff', sonnenstein: '#fff27a',
};
const rnd = Math.random;

export const SLOT_W = 64, SLOT_H = 48;
/** Automat wird doppelt so groß gezeichnet (Wunsch der Person: größer, Text lesbar). Ankerpunkt = rechte untere Ecke. */
export const SLOT_SCALE = 2;
/** Höchstens so viele Kugeln aus einem Kugelregen-Gewinn. */
const BALL_PRIZE_MAX = 160;

interface Spin {
  /** Runde 43c: Kamera ist zum Spannungsmoment schon hingefahren */
  tenseSeen?: boolean;
  reels: Sym[]; stops: number[]; t: number; done: boolean; show: number; paid: boolean; tier: number; label: string; manual: boolean; /** Runde 9: vierte Walze (null = nicht gebaut) */ r4: Sym4 | null;
  /** Runde 11: großer Automat: Feld [Reihe][Walze] (null = kleiner Automat), Gewinnlinien, Freispiel */
  grid: Sym[][] | null; wins: LineWin[]; free: boolean; bonus: boolean;
}
/** Großer Automat (Runde 11): Maße des Gehäuses. */
export const BIG_H = 80;
const CELL = 13;
const LINE_COLOR = ['#e0b458', '#c87aa6', '#7ba6cc', '#86b886', '#cc8850']; // gedeckt (Runde 53: vorher Neon)

export class PlinkoExtras {
  hot: number[] = [];
  private hotT = 0;
  hotFlash = 0;
  jackPos = 0;
  private jackDir = 1;
  fever = 0;
  feverMax = 1;
  feverMult = 1;
  spin: Spin | null = null;
  /** gleitender Schnitt des Kugel-Werts (für Kugelregen-Gewinne) */
  avgBall = 1;
  /** Neuer Lauf (Kernbruch): Durchschnittswert der Kugeln vergessen. */
  resetRun() { this.avgBall = 1; this.fun.reset(); this.spec.reset(); this.freeLeft = 0; }
  /** Runde 10: Sternen-/Blitz-Nägel, Schatz-/Kometen-Kugeln, Fächer-Überraschungen, Serien */
  readonly fun: PlinkoFun;
  /** Runde 16: Ketten-, Dreh- und Glocken-Nägel */
  readonly spec: SpecialPegs;
  /** Runde 39: Zielfach (Klick wählt ein Fach, Treffer-Leiste, Volltreffer) */
  readonly ziel: Zielfach;
  /** Runde 48: Laternen- und Igel-Kugel (world/sonderkugeln.ts) */
  readonly sonder: Sonderkugeln;
  private coinFly: { x: number; y: number; t: number }[] = [];
  /** Runde 43: Münzen springen bei Gewinnen aus dem Automaten; Gewinne hintereinander (nur Anzeige). */
  shower = new CoinShower();
  private streak = 0;
  private lastReels: Sym[] = ['seven', 'seven', 'seven'];
  private lastGrid: Sym[][] = [['star', 'clover', 'ball'], ['seven', 'seven', 'seven'], ['ball', 'shard', 'ore']];
  /** Runde 11: offene Freispiele der Bonus-Runde */
  freeLeft = 0;

  constructor(private g: Game) { this.fun = new PlinkoFun(g, this); this.spec = new SpecialPegs(g); this.ziel = new Zielfach(g); this.sonder = new Sonderkugeln(g); }

  private get ps() { return this.g.st.plinko; }

  // ---------------- Fächer ----------------
  jackBin() { return this.ps.jackpot ? Math.round(this.jackPos) : -1; }
  isHot(k: number) { return this.hot.includes(k); }
  /** Zusatz-Multiplikator eines Fachs durch heiße Fächer und Fieber. */
  binAdjust(k: number, m: number) {
    // heißes Fach: ×hotMult, auch ein mageres Mittel-Fach wird mindestens so gut wie ein ×1-Fach mal hotMult
    const hot = this.isHot(k);
    if (hot) m = Math.max(m, this.g.st.binMult) * this.ps.hotMult;
    m = this.fun.binAdjust(k, m, this.g.st.binMult, hot);
    m = this.spec.binAdjust(k, m, this.g.st.binMult);
    return m * (this.fever > 0 ? this.feverMult : 1);
  }
  private reshuffleHot() {
    const n = Math.min(this.ps.hotBins, this.g.binCount - 1);
    const pick: number[] = [];
    for (let tries = 0; pick.length < n && tries < 200; tries++) {
      const k = Math.floor(rnd() * this.g.binCount);
      if (!pick.includes(k) && !this.hot.includes(k)) pick.push(k);
    }
    this.hot = pick;
    this.hotFlash = 1;
    for (const k of pick) this.g.ring(this.binX(k), this.g.binTop + BIN_H / 2, '#ff9a3c', 16);
  }
  binX(k: number) { return this.g.boardLeft + (k + 0.5) * this.g.binW; }

  // ---------------- Kugeln ----------------
  /** Würfelt eine Spezial-Kugel (nur wenn die Kugel noch keine Karten-Art hat). */
  special(kind: BallKind, value: number, wt = 1): { kind: BallKind; value: number; r: number; rest?: number } {
    const p = this.ps;
    // Runde 52: Kugel-Schnitt je einzelner Kugel (schwere Kugeln tragen mehrere), sonst würden Kugel-Preise mitwachsen
    // Runde 10: Bonus-Kugeln (Glockenschlag, Kugelschauer, Gold) zahlen ein Vielfaches von avgBall und fließen selbst
    // wieder ein. Ohne Deckel schaukelt sich das hoch (Bot: Erz unendlich). Mit höchstens ×1,5 bleibt avgBall unter 2× Grundwert.
    this.avgBall += (Math.min(value / wt, Math.max(1, this.avgBall) * 1.5) - this.avgBall) * 0.02;
    if (kind) return { kind, value, r: 3.5 };
    // Runde 48: Sonderkugel nach Zeitgeber (ohne Upgrade kein Unterschied, auch nicht bei den Zufallszahlen)
    // Runde 52: die Sonderkugel kommt nach Zeit und trägt nur eine Kugel, der Rest rollt als normale Kugel (`rest`)
    const sk = this.sonder.take(value / wt);
    if (sk) return wt > 1 ? { ...sk, rest: value - value / wt } : sk;
    const r = rnd();
    if (r < p.giantBall) return { kind: 'giant', value: value * 4, r: 6 };
    if (r < p.giantBall + p.rainbowBall) return { kind: 'rainbow', value, r: 3.5 };
    if (r < p.giantBall + p.rainbowBall + p.luckyBall) return { kind: 'lucky', value, r: 3.5 };
    const r2 = rnd();
    if (r2 < p.schatzBall) return { kind: 'schatz', value, r: 4 };
    if (r2 < p.schatzBall + p.kometBall * wt) return { kind: 'komet', value, r: 4 }; // Glut-Fach: so oft wie mit einzelnen Kugeln
    return { kind: '', value, r: 3.5 };
  }

  /** Kugel prallt von einem Nagel ab (nach dem normalen Abprall). */
  pegHit(b: Ball, p: Peg, add: Ball[]) {
    const g = this.g;
    switch (p.type) {
      case 3: // Sprung-Nagel: schleudert hoch
        b.vy = -(140 + rnd() * 70);
        b.vx += (rnd() - 0.5) * 120;
        if (b.bumps < 5) { b.bumps++; b.value *= 1.1; }
        g.ring(p.x, p.y, '#ff7ad0', 8);
        sfx('bumper', 0.9 + b.bumps * 0.1);
        break;
      case 4: // Klee-Nagel: Glückstreffer
        if (b.luckyHits < 2 && rnd() < this.ps.luckyChance) {
          b.luckyHits++;
          b.value *= 5;
          g.float(p.x, p.y - 8, '×5 GLÜCK!', '#7dff9a', 8);
          g.sparkle(p.x, p.y, 8);
          g.ring(p.x, p.y, '#7dff9a', 14);
          sfx('win', 1.4);
        }
        break;
      case 5: // Portal: wieder nach oben, Wert ×1,25
        if (b.portals < 2) {
          b.portals++;
          b.value *= 1.25;
          g.ring(p.x, p.y, '#c08aff', 12);
          g.flash(p.x, p.y, '#c08aff', 10);
          b.x = g.boardLeft + 10 + rnd() * (g.boardRight - g.boardLeft - 20);
          b.y = g.boardTop + 2;
          b.px = b.x; b.py = b.y;
          b.vx = (rnd() - 0.5) * 40; b.vy = 30;
          g.ring(b.x, b.y, '#c08aff', 12);
          g.float(b.x, b.y - 6, 'PORTAL ×1,25', '#c08aff', 6);
          sfx('portal');
        }
        break;
      case 6: // Kugelregen: Mini-Kugeln
        if (b.kind !== 'mini' && b.rain < 2 && rnd() < 0.4) {
          b.rain++;
          add.push({ ...b, kind: 'mini', r: 2.2, value: b.value * 0.35, v0: (b.v0 ?? b.value) * 0.35, vx: -b.vx + (rnd() - 0.5) * 60, vy: -40, canSplit: false, rain: 2, portals: 2 });
          g.chips(p.x, p.y, '#6fe0ff', 4);
        }
        break;
      case 7: case 8: // Runde 10: Stern und Blitz
        this.fun.pegHit(b, p);
        break;
      case 9: case 10: case 11: // Runde 16: Kette, Drehkreuz, Glocke
        this.spec.pegHit(b, p);
        break;
    }
  }

  /** Kugel landet in Fach `bin`. Gibt den Wert-Faktor der Kugel selbst zurück (Regenbogen, Würfel, Jackpot). */
  onLand(b: Ball, bin: number): number {
    const g = this.g;
    let f = 1;
    if (b.kind === 'rainbow') f *= 1 + 0.15 * b.hits;
    if (b.kind === 'lucky') {
      if (rnd() < 0.5) {
        f *= 4;
        g.float(b.x, g.binTop - 18, 'WÜRFEL ×4!', '#ffe066', 10);
        g.confetti(b.x, g.binTop, 14);
        sfx('win', 1.2);
      } else {
        f *= 0.5;
        g.float(b.x, g.binTop - 18, '×½', '#8a86a0', 7);
      }
    }
    if (bin === this.jackBin()) {
      f *= 2;
      g.sparkle(b.x, g.binTop, 5);
      const nt = wroll(this.ps.tokenChance, b.wt ?? 1, rnd()); // Runde 52: schwere Kugel zählt wie mehrere
      if (nt > 0 && this.g.s.gamble.tokens < MAX_TOKENS && this.slotOn()) {
        this.g.s.gamble.tokens = Math.min(MAX_TOKENS, this.g.s.gamble.tokens + nt);
        this.coinFly.push({ x: b.x, y: g.binTop, t: 0 });
        g.float(b.x, g.binTop - 14, '+1 Münze', '#ffe066', 8);
        sfx('coin');
      }
      this.g.luck.jackpotBinHit(b.x, g.binTop, b.wt ?? 1);
    }
    return f * this.fun.onLand(b, bin);
  }

  // ---------------- Glücksautomat ----------------
  /** Lage im ungestreckten Zeichen-Raum (vor SLOT_SCALE). */
  private basePos(): [number, number] { return [this.g.boardLeft - 16 - SLOT_W / 2, this.g.binTop - 6]; }
  private anchor(): [number, number] { const [x, y] = this.basePos(); return [x + SLOT_W / 2, y + SLOT_H / 2]; }
  private scaled(x: number, y: number): [number, number] { const [ax, ay] = this.anchor(); return [ax + (x - ax) * SLOT_SCALE, ay + (y - ay) * SLOT_SCALE]; }
  private baseBox(): { cx: number; cy: number; h: number } {
    const [x, y] = this.basePos();
    if (!this.build) return { cx: x, cy: y, h: SLOT_H };
    return { cx: x, cy: y + SLOT_H / 2 - BIG_H / 2, h: BIG_H };
  }
  /** Mitte des kleinen Automaten in der Welt. */
  slotPos(): [number, number] { const [x, y] = this.basePos(); return this.scaled(x, y); }
  /** Runde 11: Ausbau-Stufe des Automaten (0 = klein). */
  get build() { return this.ps.slotBuild || 0; }
  /** Mitte und Höhe des Gehäuses (der große Automat wächst nach oben, unten bleibt gleich). */
  slotBox(): { cx: number; cy: number; h: number; w: number } {
    const b = this.baseBox(), [cx, cy] = this.scaled(b.cx, b.cy);
    return { cx, cy, h: b.h * SLOT_SCALE, w: SLOT_W * SLOT_SCALE };
  }
  /** Runde 5: der Automat steht erst nach der Freischaltung "Glücksspiel" neben dem Brett. */
  /** Eine Automaten-Münze, die zum Automaten fliegt. false, wenn der Automat fehlt oder voll ist. */
  addCoin(x: number, y: number): boolean {
    const gs = this.g.s.gamble;
    if (!this.slotOn() || gs.tokens >= MAX_TOKENS) return false;
    gs.tokens++;
    this.coinFly.push({ x, y, t: 0 });
    sfx('coin');
    return true;
  }
  slotOn(): boolean { return isUnlocked(this.g.s, 'gamble'); }
  /** Klick in Welt-Koordinaten. true, wenn der Automat getroffen wurde. */
  /** Runde 45: was der letzte erfolgreiche Klick getroffen hat (Zielfach oder Automat). */
  lastHit: 'ziel' | 'slot' | null = null;
  click(wx: number, wy: number): boolean {
    this.lastHit = 'ziel';
    if (this.g.gaeste.clickBall(wx, wy) || this.sonder.click(wx, wy) || this.ziel.click(wx, wy)) return true;
    this.lastHit = null;
    if (!this.slotOn()) return false;
    const { cx: sx, cy: sy, h, w } = this.slotBox();
    if (Math.abs(wx - sx) > w / 2 + 6 || Math.abs(wy - sy) > h / 2 + 24) return false;
    this.lastHit = 'slot';
    if (this.spin && !this.spin.done || this.freeLeft > 0) return true;
    const s = this.g.s;
    if (s.gamble.tokens > 0) { s.gamble.tokens--; this.startSpin(true); return true; }
    const cost = this.spinCost();
    if (s.ore < cost || !canSpend(s, cost)) {
      // Runde 33: Erz fürs Spar-Ziel bleibt liegen
      this.g.float(sx, sy - h / 2 - 14, s.ore < cost ? `braucht ${oreTxt(cost)}` : 'Erz ist fürs Spar-Ziel', '#ff8a8a', 9);
      return true;
    }
    s.ore -= cost;
    this.startSpin(true);
    return true;
  }
  spinCost() { return Math.ceil(spinCost(this.g.s.oreRate) * spinCostMult(this.build)); }
  /** Runde 9: vierte Walze (Kern-Upgrade). */
  reel4On(): boolean { return (this.g.s.kern?.ups?.k_reel4 || 0) > 0; }
  private lastR4: Sym4 = 'crown';

  private startSpin(manual: boolean, free = false) {
    const grid = this.build ? rollGrid(this.ps.slotLuck) : null;
    const reels = grid ? grid[1] : rollReels(this.ps.slotLuck);
    // Spannung: wenn die ersten zwei gleich sind, dreht die dritte Walze länger (großer Automat: auf irgendeiner Linie)
    const tense = grid
      ? LINES.slice(0, linesFor(this.build)).some(l => grid[l.rows[0]][0] === grid[l.rows[1]][1]) || (grid.flat().filter(x => x === 'star').length >= 2 && freeSpinsFor(this.build) > 0)
      : reels[0] === reels[1];
    const stops = [0.8, 1.3, tense ? 2.6 : 1.8];
    // Runde 9: vierte Walze dreht als letzte (bei einem Drilling extra lang: Krone = Vierling?)
    const r4 = this.reel4On() ? rollSym4() : null;
    if (r4) stops.push(stops[2] + (reels[0] === reels[1] && reels[1] === reels[2] ? 1.6 : 0.7));
    this.spin = { reels, stops, t: 0, done: false, show: 0, paid: false, tier: 0, label: '', manual, r4, grid, wins: [], free, bonus: false };
    if (!free) this.g.s.gamble.spins++;
    sfx('click', 1.4);
  }

  /** Rechnet einen zählbaren Gewinn aus (für Doppelt oder nichts), null = nicht zählbar. */
  toPayout(prize: Prize, mulIn?: number): Payout | null {
    const g = this.g, s = g.s, mul = mulIn ?? this.ps.slotPay;
    switch (prize.kind) {
      case 'ore': return { ore: this.oreFor(prize.secs, mul) };
      // Kugelregen: mehr Kugeln statt teurerer Kugeln. Prämien-Kugeln laufen über den Kugel-Schnitt (avgBall);
      // wären sie mehr wert als der Schnitt, schaukelt sich das hoch (Runde 11: Erz-Explosion im Bot).
      case 'balls': return { balls: { n: Math.min(BALL_PRIZE_MAX, Math.round(prize.n * Math.min(4, mul))), v: Math.max(1, this.avgBall) } };
      case 'shards': return { shards: Math.max(1, Math.round(slotShards(currentPackCost(s, g.st), prize.packFrac, mul))) };
      case 'pack': return { packs: prize.n };
      // Schlanke Fassung: im Feld gibt es keine Tresore, ein Schlüssel wäre eine Niete
      case 'key': return SLIM ? this.toPayout({ kind: 'shards', packFrac: 0.12 * prize.n }, mul) : { keys: prize.n };
      default: return null;
    }
  }
  oreFor(secs: number, mul = this.ps.slotPay) { return Math.max(this.g.s.oreRate, 2, this.avgBall / 2) * secs * mul; }
  /** Zahlt einen zählbaren Gewinn aus, gibt den Text zurück. */
  applyPayout(p: Payout, at?: [number, number]): string {
    const g = this.g, s = g.s;
    const [x, y] = at ?? this.slotPos();
    const out: string[] = [];
    if (p.ore) { g.addOre(p.ore, x, y, true); out.push(`+${oreTxt(p.ore)}`); }
    if (p.balls && p.balls.n > 0) { g.addToDrop(p.balls.n, p.balls.v); out.push(`Kugelregen: ${p.balls.n} Kugeln`); }
    if (p.shards) { g.addShards(p.shards, x, y); out.push(`+${oreTxt(p.shards, 'Splitter')}`); }
    if (p.packs) { s.packs += p.packs; g.emitPack(); out.push(`+${p.packs} Booster-${p.packs > 1 ? 'Packs' : 'Pack'}`); }
    if (p.keys) {
      s.gamble.keys = (s.gamble.keys || 0) + p.keys;
      g.blocks?.sync();
      out.push(p.keys === 1 ? '+1 Schlüssel für einen Tresor' : `+${p.keys} Schlüssel`);
    }
    return out.join(' · ') || 'nichts';
  }

  pay(prize: Prize, mulIn?: number, at?: [number, number]): string {
    const g = this.g, s = g.s, mul = mulIn ?? this.ps.slotPay;
    const [x, y] = at ?? this.slotPos();
    const oreFor = (secs: number) => this.oreFor(secs, mul);
    const pp = this.toPayout(prize, mul);
    if (pp) return this.applyPayout(pp, [x, y]);
    switch (prize.kind) {
      case 'none': return 'knapp daneben';
      case 'fever': {
        this.startFever(this.ps.feverDur * prize.frac, prize.mult);
        return `Kugel-Fieber ${Math.round(this.fever)} s`;
      }
      case 'tools': {
        g.blocks?.toolFever(prize.secs * mul);
        this.startFever(this.ps.feverDur * prize.fever, 2);
        if (SLIM) return `Kugel-Fieber ${Math.round(this.fever)} s`; // keine gesperrten Blöcke im Feld
        return `Werkzeug-Fieber ${Math.round(prize.secs * mul)} s: alles knackbar!`;
      }
      case 'vein': {
        const n = g.blocks?.luckyVein(Math.round(prize.size * Math.min(2, mul)));
        const v = oreFor(prize.secs);
        g.addOre(v, x, y, true);
        return n ? `Glücksader: ${n} dicke Erz-Blöcke · +${oreTxt(v)}` : `+${oreTxt(v)}`;
      }
      case 'jackpot': {
        s.packs += 1;
        s.gamble.jackpots++;
        if (!SLIM) s.gamble.keys = (s.gamble.keys || 0) + JACKPOT_KEYS;
        g.blocks?.sync();
        g.emitPack();
        // Runde 43b: 777 leert den Jackpot-Topf (mindestens so viel wie früher)
        const v0 = oreFor(180), potV = g.pot.value();
        let v = v0;
        if (potV > v0) v = g.pot.pay(POT_SHARE.jackpot, 'Jackpot 777', x, y);
        else g.addOre(v0, x, y, true);
        this.startFever(this.ps.feverDur, 3);
        noteMoment(s, 'jackpot', 'Jackpot 777!', 35, '#ff5f6d');
        g.banner = { text: 'JACKPOT 777!', sub: `+1 Booster-Pack · ${SLIM ? '' : `+${JACKPOT_KEYS} Schlüssel · `}+${oreTxt(v)} · Fieber ×3`, life: 4, color: '#ff5f6d', keep: true };
        return 'JACKPOT!';
      }
      case 'tokens': {
        // Runde 11: Münzen fliegen zum Automaten und drehen dort von selbst
        if (!this.slotOn()) return this.pay({ kind: 'shards', packFrac: 0.2 }, mul, at);
        const want = Math.max(1, Math.round(prize.n * Math.min(2, mul)));
        let got = 0;
        for (let i = 0; i < want; i++) if (this.addCoin(x + (i - want / 2) * 6, y)) got++;
        return got ? `+${got} Automaten-${got === 1 ? 'Münze' : 'Münzen'}` : 'Automat ist voll';
      }
      case 'ticket': {
        // Rubbellos (Runde 7); vor der Freischaltung wie früher Splitter
        if (!g.luck.ticketsOn()) return this.pay({ kind: 'shards', packFrac: 0.25 }, mul, at);
        g.luck.addTicket(prize.n, x, y);
        return prize.n === 1 ? '+1 Rubbellos' : `+${prize.n} Rubbellose`;
      }
    }
    return '';
  }

  /** Runde 9: Vierling (Drilling + Krone): Packs, Kernsplitter, Schriftzug. Der Drillings-Gewinn selbst kommt ×VIER_MULT dazu. */
  private payVier(sym: Sym): string {
    const g = this.g, s = g.s, m = meister(s);
    m.vier++;
    s.packs += VIER_PACKS;
    g.emitPack();
    const kern = s.kern.count > 0 ? VIER_KERN : 0;
    if (kern) { s.kern.shards += kern; s.kern.total += kern; }
    noteMoment(s, 'vier', 'Vierling!', 40, '#ffe066');
    const sub = `+${VIER_PACKS} Booster-Pack${kern ? ` · +${kern} Kernsplitter` : ''} · Drillings-Gewinn ×4`;
    g.banner = { text: sym === 'seven' ? 'MEGA-JACKPOT 7777!' : 'VIERLING!', sub, life: 4, color: '#ffe066', keep: true };
    return 'VIERLING';
  }

  startFever(secs: number, mult: number) {
    this.fever = Math.max(this.fever, secs);
    this.feverMax = Math.max(this.fever, 1);
    this.feverMult = Math.max(this.fever > 0 && this.feverMult > 1 ? this.feverMult : 1, mult);
    const g = this.g;
    g.ring(0, (g.boardTop + g.binTop) / 2, '#ff9a3c', (g.boardRight - g.boardLeft) / 2);
  }

  // ---------------- Hauptschleife ----------------
  update(dt: number) {
    const p = this.ps, g = this.g, s = g.s;
    // heiße Fächer wechseln
    if (p.hotBins > 0) {
      this.hotT -= dt;
      if (this.hotT <= 0 || this.hot.length === 0 || this.hot.some(k => k >= g.binCount)) {
        this.hotT = p.hotEvery;
        this.reshuffleHot();
      }
    } else this.hot = [];
    this.hotFlash = Math.max(0, this.hotFlash - dt * 2);
    // Jackpot-Fach wandert hin und her
    if (p.jackpot) {
      this.jackPos += this.jackDir * p.jackpotSpeed * dt;
      if (this.jackPos > g.binCount - 1) { this.jackPos = g.binCount - 1; this.jackDir = -1; }
      if (this.jackPos < 0) { this.jackPos = 0; this.jackDir = 1; }
    }
    this.fun.update(dt);
    this.spec.update(dt);
    this.ziel.update(dt);
    this.sonder.update(dt);
    // Fieber
    if (this.fever > 0) { this.fever = Math.max(0, this.fever - dt); if (this.fever === 0) this.feverMult = 1; }
    // Münzen fliegen zum Automaten
    for (const c of this.coinFly) c.t += dt * 1.6;
    this.coinFly = this.coinFly.filter(c => c.t < 1);
    // Automat: Freispiele laufen von selbst. Münzen (Runde 43, Wunsch der Person): lange nur von Hand, ein Gast dreht
    // sie erst, wenn du länger weg bist; spät im Spiel (data/gamblehand.ts) wieder von selbst. Bot: immer sofort.
    if (!this.spin && this.freeLeft > 0 && this.slotOn()) { this.freeLeft--; this.startSpin(false, true); }
    else if (!this.spin && s.gamble.tokens > 0 && this.slotOn() && guestPlays(s, g.awaySec, g.headless, s.gamble.tokens, MAX_TOKENS, LEAVE_COINS)) { s.gamble.tokens--; this.startSpin(false); }
    if (!g.headless) this.shower.update(dt);
    const sp = this.spin;
    if (sp) {
      const before = sp.t;
      sp.t += dt;
      for (let i = 0; i < sp.stops.length; i++) if (before < sp.stops[i] && sp.t >= sp.stops[i]) sfx('tick', 0.6 + i * 0.25);
      // Runde 43: Spannung hörbar machen – die letzte Walze dreht länger, dazu Herzschlag
      if (!g.headless && sp.stops.length >= 3 && sp.stops[2] - sp.stops[1] > 1 && sp.t > sp.stops[1] && !sp.done) {
        const k0 = Math.floor((before - sp.stops[1]) / 0.55), k1 = Math.floor((sp.t - sp.stops[1]) / 0.55);
        if (k1 !== k0 || before <= sp.stops[1]) sfx('heartbeat', 1 + 0.08 * Math.max(0, k1));
        if (!sp.tenseSeen) {
          sp.tenseSeen = true;
          if (sp.manual) { const b = this.slotBox(); g.tenseLook(b.cx, b.cy); }
        }
        duckMusic(true);
      }
      if (!sp.done && sp.t > 0.1 && Math.floor(sp.t * 14) !== Math.floor(before * 14)) sfx('tick', 1.6);
      if (!sp.done && sp.t >= sp.stops[sp.stops.length - 1]) {
        sp.done = true;
        if (!g.headless) duckMusic(false);
        this.lastReels = sp.reels;
        if (sp.grid) { this.lastGrid = sp.grid; sp.wins = lineWins(sp.grid, linesFor(this.build)); }
        // großer Automat: die beste Gewinnlinie zahlt voll (mit Bonus-Walze), die anderen weiter unten
        const best = sp.grid ? sp.wins[0] : null;
        const lineReels = best ? best.syms : sp.reels;
        let { prize, tier } = prizeFor(lineReels) as { prize: Prize; tier: number };
        let mul = this.ps.slotPay * (sp.free ? freeSpinMult(this.build) : 1), vier = false, extra = '';
        if (sp.r4) {
          // Runde 9: Bonus-Walze
          this.lastR4 = sp.r4;
          const r = prizeFor4(lineReels, sp.r4);
          prize = r.prize; tier = r.tier; mul *= r.mul; vier = r.vier;
          if (r.free && s.gamble.tokens < MAX_TOKENS) { s.gamble.tokens++; extra = ' · Freispiel!'; }
          else if (r.mul > 1 && !vier && tier > 0) extra = ` · ×${r.mul}`;
        }
        sp.tier = tier;
        // Runde 7: selbst gedrehte, zählbare Gewinne -> Doppelt oder nichts anbieten
        // Doppelt oder nichts gibt es nur noch bei Rubbellosen (Wunsch der Person: viel zu oft)
        sp.label = this.pay(prize, mul) + extra;
        if (vier) sp.label = this.payVier(lineReels[0]) + ' · ' + sp.label;
        // Runde 11: weitere Gewinnlinien zahlen die Hälfte, Sterne starten die Bonus-Runde
        if (sp.grid) {
          const side = sp.wins.filter(w => !w.full);
          for (const w of side) this.pay(sideLinePrize(w.prize), mul * EXTRA_LINE_PAY);
          if (side.length) sp.label += ` · +${side.length} ${side.length === 1 ? 'Linie' : 'Linien'}`;
          for (const w of side) tier = Math.max(tier, Math.min(w.tier, 2));
          if (scatterHit(sp.grid, this.build, sp.free)) {
            const n = freeSpinsFor(this.build);
            this.freeLeft += n;
            sp.bonus = true;
            tier = Math.max(tier, 2);
            s.gamble.bonusRounds = (s.gamble.bonusRounds || 0) + 1;
            noteMoment(s, 'bonusrunde', 'Bonus-Runde!', 25, '#ffe066');
            g.banner = { text: 'BONUS-RUNDE!', sub: `3 Sterne: ${n} Freispiele, jeder Gewinn ×${freeSpinMult(this.build)}`, life: 3.2, color: '#ffe066', keep: true };
          }
        }
        s.gamble.best = Math.max(s.gamble.best, Math.min(3, tier));
        const [x, y] = this.slotPos();
        if (tier === 4) { sfx('legendary'); sfx('holo'); g.shake = Math.max(g.shake, 10); g.confetti(x, y - 20, 120); g.boom(x, y - 10, 40, 1.4); }
        else if (tier === 3) { sfx('legendary'); g.shake = Math.max(g.shake, 8); g.confetti(x, y - 20, 80); g.boom(x, y - 10, 30, 1.2); }
        else if (tier === 2) { sfx('epic'); g.shake = Math.max(g.shake, 4); g.confetti(x, y - 20, 40); }
        else if (tier === 1) { sfx('win'); g.sparkle(x, y - 10, 12); }
        if (vier) { /* Schriftzug kommt aus payVier */ }
        else if (sp.bonus) { /* Schriftzug kommt aus der Bonus-Runde */ }
        else if (tier >= 2 && prize.kind !== 'jackpot' && (best ? best.tier >= 2 : true)) g.banner = { text: 'DRILLING!', sub: sp.label, life: 2.6, color: SYM_COLOR[lineReels[0]] };
        g.float(x, this.slotBox().cy - this.slotBox().h / 2 - 16, sp.label, tier >= 2 ? '#ffe066' : tier === 1 ? '#f6e6b0' : '#b8b0d0', tier >= 2 ? 12 : 9);
        // Runde 43: Münzregen aus der Schale, Beinahe-Treffer, Glückssträhne (nur Optik)
        this.streak = tier > 0 ? this.streak + 1 : 0;
        // Runde 43b: Nieten füllen den Jackpot-Topf (nichts geht verloren)
        if (tier === 0 && !sp.free) g.pot.add(POT_SLOT_MISS);
        if (!g.headless) {
          const box = this.slotBox(), fl = g.boardHall?.box().floor;
          const n = coinBurst(Math.min(4, tier + (sp.bonus || vier ? 1 : 0)));
          if (n) this.shower.burst(box.cx, box.cy + box.h * 0.3, n, (fl ?? box.cy + box.h / 2 + 20) - 4);
          if (slotNearMiss(lineReels, tier)) { sfx('nearmiss'); g.float(x, this.slotBox().cy - this.slotBox().h / 2 - 30, 'Knapp am Drilling vorbei!', '#ffb070', 12); }
          const st = streakText(this.streak);
          if (st) g.float(x, this.slotBox().cy - this.slotBox().h / 2 - 44, st, '#ffd166', 10);
        }
      }
      if (sp.done) {
        sp.show += dt;
        if (sp.show > (sp.tier >= 2 ? 1.6 : 0.7)) this.spin = null;
      }
    }
  }

  // ---------------- Zeichnen ----------------
  pegAnim(p: Peg, bonus: boolean): string {
    if (p.type === 0) return bonus ? (p.lit > 0.3 ? 'bonus_lit' : 'bonus') : p.lit > 0.3 ? 'lit' : 'normal';
    const base = PEG_ANIM[p.type];
    if (!hasAnim('peg', base)) return p.lit > 0.3 ? 'lit' : 'normal'; // Stern/Blitz: Zeichnung kommt aus fun.render
    return p.lit > 0.3 && hasAnim('peg', base + '_lit') ? base + '_lit' : base;
  }
  /** Eigener Glanz für Spezial-Nägel, solange es keine Grafik gibt. */
  pegGlow(ctx: CanvasRenderingContext2D, p: Peg, t: number) {
    if (p.type < 3) return;
    const col = PEG_COLOR[p.type];
    if (p.type === 5) {
      // Runde 53 (Stil): kreisender Bogen aus Pixeln statt glatter Linie
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.7;
      drawPixelArc(ctx, p.x, p.y, 6, t * 2, t * 2 + Math.PI * 1.3);
      ctx.globalAlpha = 1;
    } else if (!hasAnim('peg', PEG_ANIM[p.type])) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3 + p.x);
      ctx.fillStyle = col;
      ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
      ctx.globalAlpha = 1;
    }
  }

  ballDraw(b: Ball, t: number): { anim: string; scale: number; tint?: string } {
    if (b.kind === 'giant') return { anim: 'giant', scale: hasAnim('ball', 'giant') ? 1.7 : 1.7, tint: hasAnim('ball', 'giant') ? undefined : '#ffb36a' };
    if (b.kind === 'rainbow') return { anim: 'rainbow', scale: 1, tint: hasAnim('ball', 'rainbow') ? undefined : RAINBOW[Math.floor(t * 8) % RAINBOW.length] };
    if (b.kind === 'lucky') return { anim: 'lucky', scale: 1, tint: hasAnim('ball', 'lucky') ? undefined : '#f4f0ff' };
    if (b.kind === 'mini') return { anim: b.ore, scale: 0.6, tint: '#6fe0ff' };
    if (b.kind === 'laterne') return { anim: 'gold', scale: 1, tint: '#ffc86a' };
    if (b.kind === 'knack') return { anim: 'gold', scale: 1.4, tint: '#a898a8' };
    if (b.kind === 'igel') return { anim: b.ore, scale: 1.15, tint: '#b0845a' };
    if (b.kind === 'schatz') return { anim: hasAnim('ball', 'schatz') ? 'schatz' : 'gold', scale: 1.15, tint: hasAnim('ball', 'schatz') ? undefined : Math.floor(t * 5) % 2 ? '#ffd25a' : '#fff2b0' };
    if (b.kind === 'komet') return { anim: hasAnim('ball', 'komet') ? ((b.kHits || 0) >= 3 && hasAnim('ball', 'komet_hot') ? 'komet_hot' : 'komet') : b.ore, scale: 1.15, tint: hasAnim('ball', 'komet') ? undefined : (b.kHits || 0) >= 3 ? '#ffe066' : '#ff7a3c' };
    return { anim: b.kind || b.ore, scale: b.kind ? 1 : ballLook(b.wt) };
  }
  /** Farbe von Schweif und Nagel-Blitz: Spezial-Kugeln haben ihre eigene, sonst die des Erzes. */
  trailColor(b: Ball, t: number): string {
    switch (b.kind) {
      case 'gold': return '#f0d070';
      case 'rainbow': return RAINBOW[((Math.floor(t * 4 + b.x * 0.05) % RAINBOW.length) + RAINBOW.length) % RAINBOW.length]; // links der Mitte ist x negativ
      case 'giant': return '#ffb36a';
      case 'lucky': return '#e8a8ff';
      case 'mini': return '#6fe0ff';
      case 'bomb': return '#ff7a3c';
      case 'bounce': return '#7dff9a';
      case 'schatz': return '#ffd25a';
      case 'laterne': return '#ffc86a';
      case 'igel': return '#b0845a';
      case 'knack': return (b.riss ?? 0) >= 3 ? '#ffc850' : '#8c7a90';
      case 'komet': return (b.kHits || 0) >= 3 ? '#ffe066' : '#ff6a2a';
      default: return BALL_COLOR[b.ore] ?? '#d8d0f0';
    }
  }

  /** Flammen über heißen Fächern, Krone über dem Jackpot-Fach. */
  renderBins(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g;
    this.fun.render(ctx, t);
    this.spec.render(ctx, t);
    this.ziel.render(ctx, t);
    this.sonder.render(ctx, t);
    for (const k of this.hot) {
      const x = this.binX(k), y = g.binTop;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(0, y + BIN_H, 0, y - 18);
      gr.addColorStop(0, `rgba(255,120,40,${0.5 + 0.08 * Math.sin(t * 2 + k)})`);
      gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - g.binW / 2 + 1, y - 18, g.binW - 2, BIN_H + 18);
      ctx.globalCompositeOperation = 'source-over';
      if (hasSheet('bin_fire')) drawSprite(ctx, 'bin_fire', 'burn', t + k, x, y - 8);
      else for (let i = 0; i < 3; i++) {
        const fx = x + (i - 1) * 4, h = 5 + 3 * Math.abs(Math.sin(t * 11 + i * 2 + k));
        ctx.fillStyle = i === 1 ? '#ffe066' : '#ff7a3c';
        ctx.fillRect(Math.round(fx - 1), Math.round(y - h), 2, Math.round(h));
      }
    }
    const jb = this.jackBin();
    if (jb >= 0) {
      const x = g.boardLeft + (this.jackPos + 0.5) * g.binW, y = g.binTop;
      // Runde 53 (Stil): Pixel-Rahmen, atmet langsam statt zu flackern
      ctx.fillStyle = '#ffe066';
      ctx.globalAlpha = 0.75 + 0.15 * Math.sin(t * 2);
      pixelFrame(ctx, Math.round(x - g.binW / 2) + 1, y, g.binW - 2, BIN_H);
      ctx.globalAlpha = 1;
      if (hasSheet('bin_jackpot')) drawSprite(ctx, 'bin_jackpot', 'glow', t, x, y - 9);
      else {
        ctx.fillStyle = '#ffe066';
        const cy = Math.round(y - 9 + Math.sin(t * 4) * 1.5), cx = Math.round(x);
        ctx.fillRect(cx - 4, cy, 9, 3);
        ctx.fillRect(cx - 4, cy - 3, 1, 3); ctx.fillRect(cx, cy - 4, 1, 4); ctx.fillRect(cx + 4, cy - 3, 1, 3);
        ctx.fillStyle = '#ff5f6d';
        ctx.fillRect(cx, cy + 1, 1, 1);
      }
    }
  }

  /** Fieber: Rahmen glüht orange, Anzeige über dem Brett. */
  renderFever(ctx: CanvasRenderingContext2D, t: number) {
    if (this.fever <= 0) return;
    const g = this.g;
    const L = g.boardLeft, R = g.boardRight, T = g.boardTop - 4, B = g.binTop + BIN_H + 4;
    const a = 0.65 + 0.12 * Math.sin(t * 2); // Runde 53: atmet, statt zu flackern
    ctx.fillStyle = `rgba(255,140,40,${a})`;
    ctx.fillRect(L - 5, T, R - L + 10, 2);
    ctx.fillRect(L - 5, B, R - L + 10, 2);
    ctx.fillRect(L - 5, T, 2, B - T);
    ctx.fillRect(R + 3, T, 2, B - T);
    ctx.font = '8px Silkscreen, monospace';
    // Anzeige rechts neben dem Trichter (der Trichter sitzt in der Mitte)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffb36a';
    outlined(ctx, `FIEBER ×${this.feverMult}  ${Math.ceil(this.fever)} s`, 54, T - 16);
    ctx.fillRect(54, T - 10, Math.round(84 * (this.fever / this.feverMax)), 1);
    // Runde 7: Fieber-Topf (Bonus wird am Ende ausgezahlt, Doppelt oder nichts)
    const pot = g.luck.pot;
    if (pot > 0) {
      ctx.fillStyle = '#ffe066';
      outlined(ctx, `TOPF ${oreTxt(pot)}`, 54, T - 26);
    }
  }

  renderSlot(ctx: CanvasRenderingContext2D, t: number) {
    if (!this.slotOn()) return;
    const [ax, ay] = this.anchor();
    ctx.save();
    ctx.translate(ax, ay); ctx.scale(SLOT_SCALE, SLOT_SCALE); ctx.translate(-ax, -ay);
    this.renderSlotBody(ctx, t);
    ctx.restore();
    // fliegende Münzen (Welt-Koordinaten)
    const { cx, cy, h } = this.slotBox();
    // Runde 43: Münzen warten auf dich (lange nur von Hand): sanfter warmer Schein und ein Hinweis
    const gs = this.g.s.gamble;
    if (gs.tokens > 0 && !this.spin && !mayAutoPlay(this.g.s, 0, this.g.headless)) {
      glowPx(ctx, cx, cy, 46, 'warm', 0.35 + 0.12 * Math.sin(t * 1.6));
      ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36a';
      outlined(ctx, 'Klick: drehen!', cx, cy - h / 2 - 20 + Math.round(Math.sin(t * 2) * 1.5));
      ctx.textAlign = 'left';
    }
    this.shower.render(ctx);
    for (const c of this.coinFly) {
      const e = c.t * c.t;
      const x = c.x + (cx - c.x) * e, y = c.y + (cy - c.y) * e - Math.sin(c.t * Math.PI) * 30;
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
    }
  }

  private renderSlotBody(ctx: CanvasRenderingContext2D, t: number) {
    const [cx, cy] = this.basePos();
    const sp = this.spin;
    const x0 = Math.round(cx - SLOT_W / 2), y0 = Math.round(cy - SLOT_H / 2);
    const s = this.g.s;
    if (this.build) this.renderBig(ctx, t);
    else {
      const win = sp?.done && sp.tier > 0;
      if (hasSheet('slot_machine')) {
        drawSprite(ctx, 'slot_machine', win ? 'win' : sp ? 'spin' : 'idle', t, cx, cy);
      } else {
        ctx.fillStyle = '#2a1a44';
        ctx.fillRect(x0, y0, SLOT_W, SLOT_H);
        ctx.fillStyle = '#4a2f78';
        ctx.fillRect(x0, y0, SLOT_W, 3);
        ctx.fillRect(x0, y0 + SLOT_H - 3, SLOT_W, 3);
        // Lämpchen
        for (let i = 0; i < 8; i++) {
          const on = sp ? (Math.floor(t * 12) + i) % 2 === 0 : (Math.floor(t * 2) + i) % 4 === 0;
          ctx.fillStyle = on ? (win ? '#ffe066' : '#ff5ad8') : '#5c3f88';
          ctx.fillRect(x0 + 4 + i * 7.5, y0 + 1, 2, 1);
        }
        // Hebel
        const pull = sp && sp.t < 0.4 ? 8 : 0;
        ctx.fillStyle = '#8a7fa8';
        ctx.fillRect(x0 + SLOT_W + 1, y0 + 10 + pull, 2, 16 - pull);
        ctx.fillStyle = '#ff5f6d';
        ctx.fillRect(x0 + SLOT_W, y0 + 7 + pull, 4, 4);
      }
      // Walzen
      // mit Grafik: Symbolfenster mittig bei x 15/29/43, y 21 (relativ zur Ecke des Frames)
      const art = hasSheet('slot_machine');
      const rw = art ? 13 : 14, rh = art ? 15 : 16, gap = art ? 1 : 4;
      const rx0 = art ? x0 + 15 - Math.floor(rw / 2) : Math.round(cx - (3 * rw + 2 * gap) / 2), ry = art ? y0 + 21 : Math.round(cy - 6);
      for (let i = 0; i < 3; i++) {
        const rx = rx0 + i * (rw + gap);
        if (!art) {
          ctx.fillStyle = '#efe8ff';
          ctx.fillRect(rx, ry - rh / 2, rw, rh);
        }
        let sym: Sym, off = 0;
        if (sp && sp.t < sp.stops[i]) {
          const v = sp.t * 16 + i * 2.3;
          sym = SYMS_ORDER[Math.floor(v) % SYMS_ORDER.length];
          off = (v % 1) * rh - rh / 2;
        } else sym = sp ? sp.reels[i] : this.lastReels[i];
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry - rh / 2, rw, rh);
        ctx.clip();
        this.drawSym(ctx, sym, rx + rw / 2, ry + off, t);
        ctx.restore();
        if (win && sp && (sp.reels[i] === sp.reels[(i + 1) % 3] || sp.reels[i] === sp.reels[(i + 2) % 3])) {
          ctx.fillStyle = '#ffd166';
          pixelFrame(ctx, rx - 1, ry - rh / 2 - 1, rw + 2, rh + 2);
        }
      }
      if (this.reel4On()) this.renderReel4(ctx, t, x0 - 24, y0, art ? rh : 16); // links am Automaten (rechts sitzt der Hebel, dahinter das Brett)
      // Münzen und Preis
      ctx.font = '6px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = s.gamble.tokens > 0 ? '#ffe066' : '#c9c0e0';
      slotText(ctx, s.gamble.tokens > 0 ? s.gamble.tokens === 1 ? '1 Münze' : `${s.gamble.tokens} Münzen` : `Dreh: ${oreTxt(this.spinCost())}`, cx - (art ? 3 : 0), y0 + (art ? 37 : SLOT_H - 9), art ? 37 : SLOT_W - 8, 5);
    }
    ctx.fillStyle = '#ff9ad8';
    ctx.font = '5px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    outlined(ctx, this.build ? 'GROSSER AUTOMAT' : 'GLÜCKSAUTOMAT', cx, cy + SLOT_H / 2 - this.baseBox().h - 6, undefined, LABEL_NEAR);
    if (SLIM) return; // keine Tresore und keine gesperrten Blöcke
    // Schlüssel (für Tresore) und Werkzeug-Fieber: wofür der Automat gut ist
    const keys = s.gamble.keys || 0, tool = this.g.blocks?.toolT ?? 0;
    ctx.fillStyle = keys ? '#e0b060' : '#c8c0e0';
    // Runde 53b: beide Zeilen auf einem Holzschild unter dem Automaten (vorher lagen sie quer über Teppich und Fels)
    drawPlate(ctx, cx, y0 + SLOT_H + 9.5, SLOT_W - 2, 13);
    ctx.fillStyle = keys ? '#ffd27a' : '#d8cce8';
    slotText(ctx, keys === 1 ? '1 Schlüssel' : `${keys} Schlüssel`, cx, y0 + SLOT_H + 6.5, SLOT_W - 10, 5, 1.15);
    if (tool > 0) { ctx.fillStyle = '#7dff9a'; slotText(ctx, `Werkzeug ${Math.ceil(tool)} s`, cx, y0 + SLOT_H + 12.5, SLOT_W - 10, 5, 1.15); }
    else { ctx.fillStyle = '#c4b8dc'; slotText(ctx, 'Klee = Werkzeug', cx, y0 + SLOT_H + 12.5, SLOT_W - 10, 5, 1.15); }
  }

  /**
   * Runde 11: großer Automat (Automat-Ausbau). Im Code gezeichnet im Stil des Sprites: pinke Lichterleiste,
   * lila Gehäuse, 3×3-Fenster mit Gewinnlinien-Markern links/rechts, Hebel rechts, Preis-Feld unten.
   */
  private renderBig(ctx: CanvasRenderingContext2D, t: number) {
    const { cx, cy } = this.baseBox();
    const sp = this.spin, s = this.g.s;
    const x0 = Math.round(cx - SLOT_W / 2), y0 = Math.round(cy - BIG_H / 2);
    const W = SLOT_W - 6, win = !!(sp?.done && sp.tier > 0);
    const freeOn = this.freeLeft > 0 || !!sp?.free;
    // Runde 47: Gehäuse, Walzen, Lichterleiste und Hebel als gemaltes Bild; der alte Code bleibt als Rückfall
    const art = hasSheet('slot_gross'), turning = !!sp && !sp.done;
    if (art) {
      drawSprite(ctx, 'slot_gross', win ? 'win' : freeOn ? 'frei' : turning ? 'spin' : 'idle', t, x0 + 32, y0 + BIG_H / 2);
      drawSprite(ctx, 'slot_hebel', sp && sp.t < 0.4 ? 'unten' : 'oben', 0, x0 + 67, y0 + 32);
    } else this.bigCase(ctx, t, x0, y0, W, win, freeOn);
    // Fenster 3×3
    const wx = Math.round(cx - 1 - (3 * CELL + 2) / 2), wy = y0 + 13;
    if (!art) { ctx.fillStyle = '#120a1e'; ctx.fillRect(wx - 2, wy - 2, 3 * CELL + 6, 3 * CELL + 6); }
    const n = linesFor(this.build);
    for (let c = 0; c < 3; c++) {
      const rx = wx + c * (CELL + 1);
      if (!art) {
        ctx.fillStyle = '#efe8ff'; ctx.fillRect(rx, wy, CELL, 3 * CELL + 2);
        ctx.fillStyle = '#d8d0f0'; ctx.fillRect(rx, wy + CELL, CELL, 1); ctx.fillRect(rx, wy + 2 * CELL + 1, CELL, 1);
      }
      ctx.save();
      ctx.beginPath(); ctx.rect(rx, wy, CELL, 3 * CELL + 2); ctx.clip();
      if (sp && !sp.done && sp.t < sp.stops[c]) {
        const v = sp.t * 16 + c * 2.3, off = (v % 1) * (CELL + 0.5);
        for (let r = -1; r < 3; r++) {
          const sym = SYMS_ORDER[(Math.floor(v) + 8 - r) % SYMS_ORDER.length];
          this.drawSym(ctx, sym, rx + CELL / 2, wy + CELL / 2 + r * (CELL + 0.5) + off, t);
        }
      } else {
        const grid = sp?.grid ?? this.lastGrid;
        for (let r = 0; r < 3; r++) this.drawSym(ctx, grid[r][c], rx + CELL / 2, wy + CELL / 2 + r * (CELL + 0.5) + 0.5, t);
      }
      ctx.restore();
    }
    // Linien-Marker links und rechts (nur gebaute Linien leuchten)
    const rowY = (r: number) => wy + CELL / 2 + r * (CELL + 0.5) + 0.5;
    for (let i = 0; i < LINES.length; i++) {
      const L = LINES[i], on = i < n;
      const still = !!sp?.done && sp.wins.length > 0 && !sp.wins.some(w => w.line === i); // beim Gewinn leuchten nur Gewinner
      ctx.fillStyle = !on ? '#4a2a80' : still ? '#6a4a96' : LINE_COLOR[i];
      const ly = Math.round(rowY(L.rows[0])) - 1 + (i >= 3 ? (i === 3 ? -4 : 4) : 0);
      const ry = Math.round(rowY(L.rows[2])) - 1 + (i >= 3 ? (i === 3 ? 4 : -4) : 0);
      ctx.fillRect(wx - 5, ly, 2, 2);
      ctx.fillRect(wx + 3 * CELL + 5, ry, 2, 2);
    }
    // Gewinnlinien leuchten ruhig (Runde 47: kein Blinken mehr)
    if (sp?.done && sp.wins.length) {
      // Runde 53 (Stil): Linien aus Pixeln mit dunklem Saum, vom Marker links bis zum Marker rechts.
      // Nur die beste Linie wird gezeigt (wins[0]), weitere Gewinne zeigen ihre Marker am Rand
      const best = sp.wins.slice(0, 1);
      for (const w of best) {
        const L = LINES[w.line], off = w.line === 3 ? -4 : w.line === 4 ? 4 : 0; // schräge Linien haben eigene Marker
        const pts: [number, number][] = [[wx - 3, rowY(L.rows[0]) + off]];
        for (let c = 0; c < 3; c++) pts.push([wx + c * (CELL + 1) + CELL / 2, rowY(L.rows[c])]);
        pts.push([wx + 3 * CELL + 4, rowY(L.rows[2]) - off]);
        ctx.fillStyle = '#120c1c'; drawPixelPath(ctx, pts, true);
        ctx.fillStyle = LINE_COLOR[w.line]; drawPixelPath(ctx, pts);
      }
      for (const w of best) {
        const L = LINES[w.line];
        ctx.fillStyle = LINE_COLOR[w.line];
        for (let c = 0; c < 3; c++) {
          const same = w.syms[c] === w.syms[(c + 1) % 3] || w.syms[c] === w.syms[(c + 2) % 3];
          if (same) pixelFrame(ctx, wx + c * (CELL + 1) - 1, rowY(L.rows[c]) - CELL / 2 - 1, CELL + 2, CELL + 2);
        }
      }
      // Symbole noch einmal obenauf: die Linie verbindet sie von hinten und streicht sie nicht durch
      const grid = sp.grid ?? this.lastGrid;
      for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) this.drawSym(ctx, grid[r][c], wx + c * (CELL + 1) + CELL / 2, rowY(r), t);
    }
    // Sterne der Bonus-Runde leuchten
    if (sp?.done && sp.bonus && sp.grid) {
      ctx.fillStyle = '#e0b458';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (sp.grid[r][c] === 'star') pixelFrame(ctx, wx + c * (CELL + 1) - 2, rowY(r) - CELL / 2 - 2, CELL + 4, CELL + 4);
    }
    // Bonus-Walze links am Gehäuse, auf Höhe der Mitte
    if (this.reel4On()) this.renderReel4(ctx, t, x0 - 24, Math.round(rowY(1)) - 21, 14);
    // Preis-Feld
    const py = y0 + BIG_H - 14;
    if (!art) { ctx.fillStyle = '#120a1e'; ctx.fillRect(x0 + 6, py, W - 8, 10); }
    ctx.font = '6px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const txt = freeOn ? `${this.freeLeft + (sp?.free && !sp.done ? 1 : 0)} FREI · ×${freeSpinMult(this.build)}`
      : s.gamble.tokens > 0 ? s.gamble.tokens === 1 ? '1 Münze' : `${s.gamble.tokens} Münzen` : `Dreh: ${oreTxt(this.spinCost())}`;
    ctx.fillStyle = freeOn ? '#ffe066' : s.gamble.tokens > 0 ? '#ffe066' : '#c9c0e0';
    slotText(ctx, txt, cx - (art ? 1 : -1), py + (art ? 4 : 5), W - 10, 5);
    ctx.fillStyle = '#c9b0f0';
    slotText(ctx, `${n} ${n === 1 ? 'LINIE' : 'LINIEN'}`, cx - (art ? 1 : -1), wy + 3 * CELL + (art ? 8.5 : 7), art ? 30 : W - 10, 4.5);
  }

  /** Altes, im Code gezeichnetes Gehäuse (nur wenn das Bild `slot_gross` fehlt). */
  private bigCase(ctx: CanvasRenderingContext2D, t: number, x0: number, y0: number, W: number, win: boolean, freeOn: boolean) {
    const sp = this.spin;
    ctx.fillStyle = '#1a1026'; ctx.fillRect(x0 + 1, y0 + 8, W + 2, BIG_H - 8);
    ctx.fillStyle = freeOn ? '#8a4fd0' : '#7040b8'; ctx.fillRect(x0 + 2, y0 + 9, W, BIG_H - 10);
    ctx.fillStyle = '#a070e8'; ctx.fillRect(x0 + 2, y0 + 9, 2, BIG_H - 10);
    ctx.fillStyle = '#4a2a80'; ctx.fillRect(x0 + W - 1, y0 + 9, 2, BIG_H - 10);
    // Lichterleiste oben
    ctx.fillStyle = '#1a1026'; ctx.fillRect(x0, y0, W + 4, 9);
    ctx.fillStyle = freeOn ? '#ffb347' : '#d0408a'; ctx.fillRect(x0 + 1, y0 + 1, W + 2, 7);
    ctx.fillStyle = freeOn ? '#ffe066' : '#ff70b0'; ctx.fillRect(x0 + 1, y0 + 1, W + 2, 1);
    for (let i = 0; i < 12; i++) {
      const on = sp && !sp.done ? (Math.floor(t * 12) + i) % 2 === 0 : win || freeOn ? (Math.floor(t * 8) + i) % 3 === 0 : (Math.floor(t * 2) + i) % 4 === 0;
      ctx.fillStyle = on ? (win || freeOn ? '#fff6c0' : '#ffe0a0') : '#7a1a50';
      ctx.fillRect(x0 + 3 + i * 5, y0 + 3, 2, 2);
    }
    // Hebel
    const pull = sp && sp.t < 0.4 ? 8 : 0, lx = x0 + W + 4;
    ctx.fillStyle = '#1a1026'; ctx.fillRect(lx, y0 + 40, 4, 14);
    ctx.fillStyle = '#9a90c0'; ctx.fillRect(lx + 1, y0 + 41, 2, 12);
    ctx.fillStyle = '#9a90c0'; ctx.fillRect(lx + 4, y0 + 12 + pull, 2, 30 - pull);
    ctx.fillStyle = '#ff5ab0'; ctx.fillRect(lx + 3, y0 + 8 + pull, 5, 5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(lx + 4, y0 + 9 + pull, 1, 1);
  }

  /** Runde 9: vierte Walze als Anbau rechts neben dem Hebel (Sprite slot_reel4, sonst gezeichnet). */
  private renderReel4(ctx: CanvasRenderingContext2D, t: number, bx: number, y0: number, rh: number) {
    const sp = this.spin;
    const w = 22, cx = bx + w / 2, wy = y0 + 21;
    const win = !!(sp?.done && sp.r4 && sp.r4 !== 'blank' && sp.tier > 0);
    if (hasSheet('slot_reel4')) drawSprite(ctx, 'slot_reel4', win ? 'win' : sp && !sp.done ? 'spin' : 'idle', t, cx, y0 + SLOT_H / 2);
    else {
      ctx.fillStyle = '#2a1a44'; ctx.fillRect(bx, y0 + 6, w, SLOT_H - 12);
      ctx.fillStyle = win ? '#ffe066' : '#6a3fa8'; ctx.fillRect(bx, y0 + 6, w, 2); ctx.fillRect(bx, y0 + SLOT_H - 8, w, 2);
      ctx.fillStyle = '#efe8ff'; ctx.fillRect(cx - 7, wy - rh / 2, 14, rh);
    }
    // mit Grafik: Fenster innen 12x14 (Symbole 12x12)
    const ww = hasSheet('slot_reel4') ? 12 : 14, wh = hasSheet('slot_reel4') ? 14 : rh;
    rh = wh;
    let sym: Sym4 = this.lastR4, off = 0;
    const stop = sp?.stops[3];
    if (sp && sp.r4 && stop !== undefined && sp.t < stop) {
      const v = sp.t * 18 + 1.7;
      sym = SYMS4_ORDER[Math.floor(v) % SYMS4_ORDER.length];
      off = (v % 1) * rh - rh / 2;
    } else if (sp?.r4) sym = sp.r4;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - ww / 2, wy - rh / 2, ww, rh);
    ctx.clip();
    this.drawSym4(ctx, sym, cx, wy + off, t);
    ctx.restore();
    if (win) { ctx.fillStyle = '#ffe066'; pixelFrame(ctx, cx - ww / 2 - 1, wy - rh / 2 - 1, ww + 2, rh + 2); }
  }
  private drawSym4(ctx: CanvasRenderingContext2D, sym: Sym4, x: number, y: number, t: number) {
    if (hasAnim('slot_symbols', sym)) { drawSprite(ctx, 'slot_symbols', sym, t, x, y, { smooth: true }); return; }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '7px Silkscreen, monospace';
    switch (sym) {
      case 'blank': ctx.fillStyle = '#b8b0cc'; ctx.fillRect(x - 3, y, 6, 1); break;
      case 'x2': ctx.fillStyle = '#5adcff'; ctx.fillText('×2', x, y); break;
      case 'x3': ctx.fillStyle = '#ff5ad8'; ctx.fillText('×3', x, y); break;
      case 'free': ctx.fillStyle = '#7dff9a'; ctx.font = '5px Silkscreen, monospace'; ctx.fillText('FREI', x, y); break;
      case 'crown':
        ctx.fillStyle = '#ffd25a';
        ctx.fillRect(x - 4, y, 9, 3);
        ctx.fillRect(x - 4, y - 3, 1, 3); ctx.fillRect(x, y - 4, 1, 4); ctx.fillRect(x + 4, y - 3, 1, 3);
        ctx.fillStyle = '#ff5f6d'; ctx.fillRect(x, y + 1, 1, 1);
        break;
    }
  }

  private drawSym(ctx: CanvasRenderingContext2D, sym: Sym, x: number, y: number, t: number) {
    if (hasSheet('slot_symbols')) { drawSprite(ctx, 'slot_symbols', sym, t, x, y, { smooth: true }); return; }
    ctx.fillStyle = SYM_COLOR[sym];
    ctx.strokeStyle = '#2a1a44';
    switch (sym) {
      case 'ore': ctx.fillRect(x - 4, y - 3, 8, 6); ctx.fillStyle = '#6a6680'; ctx.fillRect(x - 1, y - 1, 2, 2); break;
      case 'ball': ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
      case 'shard': ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.fill(); break;
      case 'clover': for (const [dx, dy] of [[-2, -1], [2, -1], [0, 2]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy - 1, 2.4, 0, Math.PI * 2); ctx.fill(); } break;
      case 'star':
      case 'seven':
        ctx.font = sym === 'seven' ? '11px Silkscreen, monospace' : '13px Silkscreen, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sym === 'seven' ? '7' : '*', x, y + (sym === 'star' ? 2 : 0));
        break;
    }
  }

  /** Lichtpunkte für die Dunkelheit. */
  lights(): [number, number, number, number][] {
    const [x, y] = this.slotPos();
    const out: [number, number, number, number][] = this.slotOn() ? [[x, y, 70, this.spin ? 1 : 0.7]] : [];
    for (const k of this.hot) out.push([this.binX(k), this.g.binTop, 40, 0.9]);
    this.fun.lights(out);
    this.spec.lights(out);
    this.ziel.lights(out);
    this.sonder.lights(out);
    return out;
  }
}

/** Text im Automaten: lesbar mit Umriss, schrumpft, wenn er nicht ins Feld passt (Schrift in Automaten-Pixeln). */
function slotText(ctx: CanvasRenderingContext2D, txt: string, x: number, y: number, maxW: number, px: number, grow = LABEL_NEAR) {
  ctx.font = `${px}px Silkscreen, monospace`;
  const w = ctx.measureText(txt).width;
  if (w > maxW) ctx.font = `${Math.max(3, px * maxW / w).toFixed(2)}px Silkscreen, monospace`;
  outlined(ctx, txt, x, y, 0.9, grow);
}

const SYMS_ORDER: Sym[] = ['seven', 'ore', 'clover', 'ball', 'star', 'shard', 'ore', 'ball'];
const SYMS4_ORDER: Sym4[] = ['blank', 'x2', 'crown', 'blank', 'x3', 'free', 'blank', 'x2'];
