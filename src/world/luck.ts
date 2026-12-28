// Runde 7 "Glück & Sammeln" in der Welt: Rubbellose (Vorrat, Öffnen, Auszahlen) und "Doppelt oder nichts"
// (ein Angebot zur Zeit, nach Glücksautomat, Rubbellos oder Kugel-Fieber). Die Fenster dazu: src/ui/luck.ts.
// Regeln und Zahlen: src/data/luck.ts.
import { oreTxt } from '../coins';
import {
  DON_GAP, DON_MAX_STEPS, DON_OFFER_CHANCE, DON_TIMEOUT, donEligible, donFlip, doubleWinChance, GOLD_TICKET_CHANCE, GOLD_TICKET_MULT, gridWinner, losChance, losCooldown, MAX_TICKETS, rollTicketPrize,
  scalePayout, SCRATCH_JACK_KEYS, SCRATCH_JACK_SECS, ticketGrid, type Payout, type TicketPrizeDef, type TicketSym,
} from '../data/luck';
import type { Prize } from '../data/plinko';
import { stubeBonus } from '../data/stubenkruemel';
import { isUnlocked } from '../data/unlocks';
import { sfx } from '../sfx';
import type { Game } from './game';

export type DonSrc = 'slot' | 'ticket' | 'fieber';
export interface DonOffer {
  payout: Payout;
  /** wie oft schon verdoppelt (0 = Grundgewinn) */
  step: number;
  src: DonSrc;
  /** Sekunden seit dem Angebot (für den Countdown) */
  t: number;
  at: [number, number];
  /** Münzwurf läuft: t = Sekunden, win = Ergebnis (steht schon fest) */
  flip: { t: number; win: boolean } | null;
  /** Ende: 'lost' zeigt kurz "Weg!", 'taken' kurz "Gewonnen" */
  end: { kind: 'lost' | 'taken'; t: number; label: string } | null;
}
export interface OpenTicket {
  def: TicketPrizeDef; cells: TicketSym[]; claimed: boolean; label: string;
  /** Runde 11: Gold-Los (Gewinne ×GOLD_TICKET_MULT) und zweiter Drilling auf demselben Los */
  gold: boolean; def2: TicketPrizeDef | null;
}

/** So lange dreht sich die Münze. */
export const FLIP_SECS = 0.9;
const END_SECS = 1.6;

export class LuckSystem {
  offer: DonOffer | null = null;
  /** Runde 14: ein Fenster ist offen -> Angebot wartet unsichtbar (Zeit läuft nicht), statt über dem Fenster zu liegen. */
  hold = false;
  ticket: OpenTicket | null = null;
  /** Kugel-Fieber-Topf: der Fieber-Bonus sammelt sich hier und wird am Ende ausgezahlt (Doppelt oder nichts) */
  pot = 0;
  private losT = Infinity;
  private feverWas = false;

  constructor(private g: Game) {}

  ticketsOn() { return isUnlocked(this.g.s, 'rubbel'); }
  donOn() { return isUnlocked(this.g.s, 'doppelt'); }
  /** Zeit seit dem letzten Angebot (Spielzeit). */
  private donT = DON_GAP;
  /** Selten anbieten: Pause DON_GAP, dann nur mit DON_OFFER_CHANCE. */
  private donRoll() {
    if (!this.donOn() || this.offer || this.donT < DON_GAP) return false;
    if (Math.random() >= DON_OFFER_CHANCE) return false;
    this.donT = 0;
    return true;
  }
  get tickets() { return this.g.s.gamble.tickets || 0; }

  private center(): [number, number] {
    const g = this.g;
    return g.toWorld(g.viewW / 2, g.viewH / 2);
  }

  // ---------------- Rubbellose ----------------
  addTicket(n = 1, x?: number, y?: number) {
    if (!this.ticketsOn() || n <= 0) return;
    const gs = this.g.s.gamble;
    const before = gs.tickets || 0;
    gs.tickets = Math.min(MAX_TICKETS, before + n);
    if (gs.tickets === before) return;
    const [cx, cy] = x !== undefined && y !== undefined ? [x, y] : this.center();
    this.g.float(cx, cy - 12, gs.tickets - before > 1 ? `+${gs.tickets - before} Rubbellose` : '+1 Rubbellos', '#7dffd0', 8);
    sfx('coin', 1.3);
  }
  /** Spieler-Level-Up: ein Los dazu. */
  onLevelUp() { this.addTicket(1); }
  /** Treffer im Jackpot-Fach: mit dem Los-Fach ab und zu ein Los (mit Pause dazwischen). */
  jackpotBinHit(x: number, y: number, wt = 1) {
    const l = this.g.st.plinko.losfach;
    if (!l || !this.ticketsOn() || this.losT < losCooldown(l) / stubeBonus(this.g.s.stubeKr ?? [], 'los')) return;
    // Runde 52: eine schwere Kugel zählt wie `wt` Kugeln (höchstens ein Los, die Pause bleibt)
    if (Math.random() < Math.min(1, losChance(l) * stubeBonus(this.g.s.stubeKr ?? [], 'los') * wt)) { this.losT = 0; this.addTicket(1, x, y - 6); }
  }

  /** Nimmt ein Los aus dem Vorrat und legt das Feld fest (der Gewinn steht schon vorher fest). */
  openTicket(): OpenTicket | null {
    const gs = this.g.s.gamble;
    if (this.ticket && !this.ticket.claimed) return this.ticket;
    if ((gs.tickets || 0) <= 0) return null;
    gs.tickets = (gs.tickets || 0) - 1;
    const gold = Math.random() < GOLD_TICKET_CHANCE + stubeBonus(this.g.s.stubeKr ?? [], 'gold');
    const def = rollTicketPrize(Math.random, gold);
    // zweiter Drilling: ein anderes Symbol, nie zweimal Jackpot
    let def2: TicketPrizeDef | null = null;
    if (def.sym !== 'jackpot' && Math.random() < doubleWinChance(gold)) {
      for (let i = 0; i < 8 && !def2; i++) { const d = rollTicketPrize(Math.random, gold); if (d.sym !== def.sym && d.sym !== 'jackpot') def2 = d; }
    }
    this.ticket = { def, cells: ticketGrid(def.sym, Math.random, def2?.sym), claimed: false, label: '', gold, def2 };
    return this.ticket;
  }

  /** Los fertig aufgerubbelt: auszahlen oder Doppelt oder nichts anbieten. Gibt den Gewinn-Text zurück. */
  claimTicket(allowDon = true): string {
    const tk = this.ticket;
    if (!tk || tk.claimed) return tk?.label ?? '';
    tk.claimed = true;
    const g = this.g, gs = g.s.gamble;
    gs.scratched = (gs.scratched || 0) + 1;
    const at = this.center();
    const win = gridWinner(tk.cells) ?? tk.def.sym;
    if (tk.def.prize.kind === 'scratchjack') {
      const ore = g.px.oreFor(SCRATCH_JACK_SECS, 1);
      g.px.applyPayout({ ore, packs: 1, keys: SCRATCH_JACK_KEYS }, at);
      g.px.startFever(g.st.plinko.feverDur, 3);
      g.banner = { text: 'RUBBEL-JACKPOT!', sub: `+${oreTxt(ore)} · +1 Booster-Pack · +${SCRATCH_JACK_KEYS} Schlüssel · Fieber ×3`, life: 3.6, color: '#ff5f6d' };
      g.confetti(at[0], at[1], 90);
      g.shake = Math.max(g.shake, 8);
      sfx('legendary');
      tk.label = 'RUBBEL-JACKPOT!';
      return tk.label;
    }
    const prize = tk.def.prize as Prize;
    const mul = tk.gold ? GOLD_TICKET_MULT : 1;
    // zweiter Drilling wird immer sofort ausgezahlt (Doppelt oder nichts nur für den ersten)
    const second = tk.def2 ? g.px.pay(tk.def2.prize as Prize, mul, [at[0], at[1] + 10]) : '';
    if (tk.def2) { gs.doubleWins = (gs.doubleWins || 0) + 1; g.confetti(at[0], at[1], 30); }
    if (tk.gold) gs.goldTickets = (gs.goldTickets || 0) + 1;
    const pp = allowDon && donEligible(prize) && this.donRoll() ? g.px.toPayout(prize, mul) : null;
    if (pp) {
      this.offerDon(pp, 'ticket', at);
      tk.label = describePayout(pp);
    } else {
      tk.label = g.px.pay(prize, mul, at);
      sfx(win === 'pack' || tk.def2 || tk.gold ? 'epic' : 'win');
      g.sparkle(at[0], at[1], tk.gold ? 30 : 14);
    }
    if (second) tk.label += ` · ${second}`;
    return tk.label;
  }

  /** Bot und "Alle aufdecken": ein Los sofort öffnen und auszahlen (ohne Doppelt oder nichts). */
  quickTicket(): string | null {
    if (!this.openTicket()) return null;
    return this.claimTicket(false);
  }

  // ---------------- Kugel-Fieber-Topf ----------------
  /**
   * Teil eines Fach-Gewinns, der sofort ausgezahlt wird. Nach der Freischaltung von Doppelt oder nichts
   * landet der Fieber-Bonus im Topf; am Ende des Fiebers kommt der Topf als Angebot.
   */
  feverCut(gain: number): number {
    const px = this.g.px;
    if (!this.donOn() || px.fever <= 0 || px.feverMult <= 1) return gain;
    const bonus = gain * (1 - 1 / px.feverMult);
    this.pot += bonus;
    return gain - bonus;
  }

  // ---------------- Doppelt oder nichts ----------------
  offerDon(payout: Payout, src: DonSrc, at: [number, number]) {
    if (this.offer) { this.g.px.applyPayout(payout, at); return; }
    this.offer = { payout, step: 0, src, t: 0, at, flip: null, end: null };
    sfx('coin', 0.9);
  }
  /** Aktueller Gewinn des Angebots (mit allen Verdopplungen). */
  current(): Payout | null {
    const o = this.offer;
    return o ? scalePayout(o.payout, Math.pow(2, o.step)) : null;
  }
  canDouble(): boolean {
    const o = this.offer;
    return !!o && !o.flip && !o.end && o.step < DON_MAX_STEPS;
  }
  /** "Nehmen": Gewinn auszahlen. */
  take() {
    const o = this.offer;
    if (!o || o.flip || o.end) return;
    const p = this.current()!;
    const label = this.g.px.applyPayout(p, o.at);
    const gs = this.g.s.gamble;
    gs.donBest = Math.max(gs.donBest || 0, o.step);
    o.end = { kind: 'taken', t: 0, label };
    if (o.step > 0) { sfx('epic'); this.g.confetti(o.at[0], o.at[1], 20 + 20 * o.step); }
    else sfx('win');
  }
  /** "Doppelt!": Münzwurf starten (Ergebnis steht sofort fest, die Münze dreht nur noch). */
  double() {
    const o = this.offer;
    if (!o || !this.canDouble()) return;
    o.flip = { t: 0, win: donFlip() };
    sfx('click', 1.6);
  }

  // ---------------- Schleife ----------------
  update(dt: number) {
    const g = this.g, px = g.px;
    this.losT += dt;
    this.donT += dt;
    // Fieber vorbei -> Topf anbieten
    const fev = px.fever > 0;
    if (this.feverWas && !fev && this.pot > 0) {
      const [x, y] = [0, (g.boardTop + g.binTop) / 2];
      const pot = this.pot;
      this.pot = 0;
      g.addOre(pot, x, y, true); // Doppelt oder nichts nur noch bei Rubbellosen
    }
    this.feverWas = fev;
    const o = this.offer;
    if (!o) return;
    if (o.end) {
      o.end.t += dt;
      if (o.end.t >= END_SECS) this.offer = null;
      return;
    }
    if (o.flip) {
      o.flip.t += dt;
      if (Math.floor(o.flip.t * 10) !== Math.floor((o.flip.t - dt) * 10)) sfx('tick', 1.2 + o.flip.t);
      if (o.flip.t >= FLIP_SECS) {
        const gs = g.s.gamble;
        if (o.flip.win) {
          o.step++;
          o.flip = null;
          o.t = 0;
          gs.donWins = (gs.donWins || 0) + 1;
          sfx('epic', 1 + 0.1 * o.step);
          g.sparkle(o.at[0], o.at[1], 16);
          g.float(o.at[0], o.at[1] - 16, `VERDOPPELT! ×${Math.pow(2, o.step)}`, '#7dff9a', 10);
          // ganz oben angekommen: automatisch nehmen
          if (o.step >= DON_MAX_STEPS) this.take();
        } else {
          gs.donLost = (gs.donLost || 0) + 1;
          o.flip = null;
          o.end = { kind: 'lost', t: 0, label: 'Weg!' };
          sfx('tick', 0.5);
          g.float(o.at[0], o.at[1] - 16, 'Weg! Nächstes Mal …', '#ff8a8a', 9);
        }
      }
      return;
    }
    // ohne Antwort einfach nehmen: wer nichts tut, verliert nie etwas
    if (this.hold) return;
    o.t += dt;
    if (o.t >= DON_TIMEOUT) this.take();
  }

  /** Neuer Lauf (Kernbruch): offenes Angebot auszahlen, Topf leeren. */
  resetRun() {
    if (this.offer && !this.offer.end && !this.offer.flip) this.take();
    this.offer = null;
    this.pot = 0;
  }
}

/** Kurzer Text für einen zählbaren Gewinn (ohne ihn auszuzahlen). */
export function describePayout(p: Payout): string {
  const out: string[] = [];
  if (p.ore) out.push(`${oreTxt(p.ore)}`);
  if (p.balls && p.balls.n > 0) out.push(`${p.balls.n} Kugeln`);
  if (p.shards) out.push(`${oreTxt(p.shards, 'Splitter')}`);
  if (p.packs) out.push(`${p.packs} Booster-${p.packs > 1 ? 'Packs' : 'Pack'}`);
  if (p.keys) out.push(`${p.keys} Schlüssel`);
  return out.join(' · ') || 'nichts';
}
