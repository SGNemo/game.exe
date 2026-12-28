// Runde 7 "Glück & Sammeln": Rubbellose und "Doppelt oder nichts".
// Hier steht nur Logik ohne Grafik (testbar): Gewinn-Tabelle der Lose, das 3×3-Feld eines Loses,
// Quellen-Regeln und die Regeln für Doppelt oder nichts.
//
// Balancing (Absprache mit dem Balancing-Thread, Runde 7):
// - Lose sind gedeckelt (MAX_TICKETS) und kommen nur langsam: 1 pro Level-Up, selten aus dem Glücksautomaten
//   (Stern-Paar), und aus dem Los-Fach (Jackpot-Fach) höchstens alle losCooldown Sekunden.
// - Ein Los bringt im Schnitt ca. 20 s Einkommen und ~0,06 Packs. Erz-Gewinne sind "Sekunden Einkommen",
//   wachsen also nie schneller als die Wirtschaft.
// - Doppelt oder nichts ist fair (50:50), höchstens DON_MAX_STEPS-mal hintereinander. Erwartungswert = 1,
//   d. h. es ändert nichts an der Wirtschaft, nur an der Spannung.
import type { Prize } from './plinko';

// ---------------- Rubbellose ----------------
export type TicketSym = 'ore' | 'orebig' | 'ball' | 'shard' | 'key' | 'tools' | 'coin' | 'pack' | 'jackpot';
export const TICKET_SYMS: TicketSym[] = ['ore', 'orebig', 'ball', 'shard', 'key', 'tools', 'coin', 'pack', 'jackpot'];

export interface TicketPrizeDef { sym: TicketSym; weight: number; goldWeight: number; prize: Prize | { kind: 'scratchjack' }; name: string }
/**
 * Gewinn-Tabelle: jedes Los gewinnt etwas (Dopamin), große Sachen sind selten.
 * Runde 11 (Person: "Rubbellose wirken noch useless"): Gewinne etwa doppelt so groß, Automaten-Münzen neu
 * (verbindet Lose und Automat), Pack öfter. Dazu Gold-Lose und Doppel-Gewinne (siehe unten).
 * goldWeight = Gewicht auf einem Gold-Los (große Sachen öfter).
 */
export const TICKET_PRIZES: TicketPrizeDef[] = [
  { sym: 'ore', weight: 30, goldWeight: 14, prize: { kind: 'ore', secs: 45 }, name: 'Erz-Häufchen' },
  { sym: 'orebig', weight: 10, goldWeight: 16, prize: { kind: 'ore', secs: 150 }, name: 'Erz-Berg' },
  { sym: 'ball', weight: 16, goldWeight: 12, prize: { kind: 'balls', n: 30 }, name: 'Kugelregen' },
  { sym: 'shard', weight: 13, goldWeight: 14, prize: { kind: 'shards', packFrac: 0.3 }, name: 'Splitter' },
  { sym: 'key', weight: 6, goldWeight: 6, prize: { kind: 'key', n: 1 }, name: 'Tresor-Schlüssel' },
  { sym: 'tools', weight: 7, goldWeight: 6, prize: { kind: 'tools', secs: 45, fever: 0.6 }, name: 'Werkzeug-Fieber' },
  { sym: 'coin', weight: 12, goldWeight: 12, prize: { kind: 'tokens', n: 3 }, name: 'Automaten-Münzen' },
  { sym: 'pack', weight: 4, goldWeight: 10, prize: { kind: 'pack', n: 1 }, name: 'Booster-Pack' },
  { sym: 'jackpot', weight: 1, goldWeight: 4, prize: { kind: 'scratchjack' }, name: 'RUBBEL-JACKPOT' },
];
const T_TOTAL = TICKET_PRIZES.reduce((a, p) => a + p.weight, 0);
const T_GOLD = TICKET_PRIZES.reduce((a, p) => a + p.goldWeight, 0);
/** So oft ist ein Los ein Gold-Los (goldener Rubbel-Belag, Gewinne ×GOLD_TICKET_MULT, große Sachen öfter). */
export const GOLD_TICKET_CHANCE = 0.15;
export const GOLD_TICKET_MULT = 2;
/** Chance auf einen zweiten Drilling auf demselben Los (Gold-Los: höher). */
export const doubleWinChance = (gold: boolean) => gold ? 0.3 : 0.12;
export const SYM_NAME: Record<TicketSym, string> = Object.fromEntries(TICKET_PRIZES.map(p => [p.sym, p.name])) as Record<TicketSym, string>;
/** Rubbel-Jackpot: so viele Sekunden Einkommen + 1 Pack + Schlüssel + Fieber. */
export const SCRATCH_JACK_SECS = 400;
export const SCRATCH_JACK_KEYS = 2;

/** Höchstens so viele ungeöffnete Lose. Weitere verfallen nicht, sie werden nur nicht mehr gezählt. */
export const MAX_TICKETS = 12;

export function rollTicketPrize(r: () => number = Math.random, gold = false): TicketPrizeDef {
  let v = r() * (gold ? T_GOLD : T_TOTAL);
  for (const p of TICKET_PRIZES) { v -= gold ? p.goldWeight : p.weight; if (v < 0) return p; }
  return TICKET_PRIZES[0];
}

/**
 * Das 3×3-Feld eines Loses: das Gewinn-Symbol steht genau dreimal drin, jedes andere höchstens zweimal.
 * So gibt es immer genau einen Gewinn, aber oft "fast" einen zweiten (Spannung beim Rubbeln).
 */
export function ticketGrid(win: TicketSym, r: () => number = Math.random, win2?: TicketSym): TicketSym[] {
  const others = TICKET_SYMS.filter(s => s !== win && s !== win2);
  const cells: TicketSym[] = [win, win, win];
  if (win2 && win2 !== win) cells.push(win2, win2, win2);
  const count: Partial<Record<TicketSym, number>> = {};
  while (cells.length < 9) {
    // seltene Symbole als Köder etwas öfter zeigen (Beinahe-Jackpot)
    const s = others[Math.floor(r() * others.length)];
    if ((count[s] || 0) >= 2) continue;
    count[s] = (count[s] || 0) + 1;
    cells.push(s);
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return cells;
}

/** Alle Symbole, die dreimal vorkommen. */
export function gridWinners(cells: TicketSym[]): TicketSym[] {
  const c: Partial<Record<TicketSym, number>> = {};
  for (const s of cells) c[s] = (c[s] || 0) + 1;
  return TICKET_SYMS.filter(s => (c[s] || 0) >= 3);
}

/** Das Symbol, das dreimal vorkommt (oder null). */
export function gridWinner(cells: TicketSym[]): TicketSym | null {
  const c: Partial<Record<TicketSym, number>> = {};
  for (const s of cells) c[s] = (c[s] || 0) + 1;
  return (Object.keys(c) as TicketSym[]).find(s => c[s]! >= 3) ?? null;
}

/** Los-Fach: Abstand in Sekunden, den das Jackpot-Fach mindestens zwischen zwei Losen lässt. */
export const losCooldown = (l: number) => l <= 0 ? Infinity : Math.max(180, 540 - 45 * l);
/** Los-Fach: Chance je Treffer im Jackpot-Fach (nach Ablauf der Pause). */
export const losChance = (l: number) => l <= 0 ? 0 : Math.min(0.5, 0.1 + 0.05 * l);

// ---------------- Doppelt oder nichts ----------------
/** Chance, dass "Doppelt!" klappt. Fair: Erwartungswert bleibt gleich. */
export const DON_CHANCE = 0.5;
/** So oft hintereinander darf man verdoppeln (×2, ×4, ×8). */
export const DON_MAX_STEPS = 3;
/** Nach so vielen Sekunden ohne Antwort wird der Gewinn einfach genommen (Idle-Spieler verlieren nie etwas). */
export const DON_TIMEOUT = 12;
/** Wunsch der Person (viel zu oft): nur noch bei Rubbellosen, mit dieser Chance und höchstens einmal je DON_GAP Sekunden. */
export const DON_OFFER_CHANCE = 0.25;
export const DON_GAP = 300;

/** Zählbarer Gewinn, den man verdoppeln kann. */
export interface Payout { ore?: number; balls?: { n: number; v: number }; shards?: number; packs?: number; keys?: number }

export function scalePayout(p: Payout, f: number): Payout {
  return {
    ore: p.ore !== undefined ? p.ore * f : undefined,
    balls: p.balls ? { n: Math.round(p.balls.n * f), v: p.balls.v } : undefined,
    shards: p.shards !== undefined ? p.shards * f : undefined,
    packs: p.packs !== undefined ? Math.round(p.packs * f) : undefined,
    keys: p.keys !== undefined ? Math.round(p.keys * f) : undefined,
  };
}

/** Welche Gewinne man verdoppeln kann (zählbar und klar). Fieber, Adern und Jackpots nicht. */
export function donEligible(p: Prize | { kind: string }): boolean {
  return p.kind === 'ore' || p.kind === 'balls' || p.kind === 'shards' || p.kind === 'pack' || p.kind === 'key';
}

/** Ein Münzwurf: true = verdoppelt. */
export function donFlip(r: () => number = Math.random): boolean {
  return r() < DON_CHANCE;
}
