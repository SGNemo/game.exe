// Runde 43b (Kritiker-Runde, Wunsch der Person: wenige, aber große Gewinne, sichtbarer Jackpot, nichts verlieren,
// mit Gems spielen): Jackpot-Topf in der Spielstube. Regeln/Zahlen rein in src/data/jackpot.ts.
// Der Topf hängt als Glas auf einem Wandbrett über dem Sessel (sonst neben dem Spieltisch), füllt sich sichtbar
// mit Münzen. Automat-Jackpot und drei Sechsen leeren ihn, ein Drilling holt die Hälfte. Klick aufs Glas:
// Goldwurf mit Gems (zweimal klicken, damit nichts aus Versehen weggeht). Optik nur mit Grafik, im 2er-Raster
// der Stube, dunkler Rand, kein Weiß.
import { oreTxt } from '../coins';
import { GOLD_COST, POT_BASE, POT_CAP, potAdd, potPrize, potSec, potTake } from '../data/jackpot';
import { owns } from '../data/cosmetics';
import { STUBE_SCALE } from '../data/spielstube';
import { noteMoment } from '../data/recap';
import { sfx } from '../sfx';
import { CoinShower } from './coinshower';
import { glowPx } from './glow';
import { outlined, LABEL_NEAR } from './label';
import { SLIM } from '../data/schlank';
import type { Game } from './game';

const S = STUBE_SCALE;
const INK = '#1a1020';
/** Glas in Sprite-Pixeln (×S): Breite, Höhe ohne Deckel. */
const JW = 14, JH = 17;

export class JackpotPot {
  private shower = new CoinShower();
  /** Füllstand, der sichtbar nachläuft (0..1). */
  private shown = -1;
  private bump = 0;
  private askT = 0;
  private winT = 0;
  /** Angezeigter Wert: steigt zügig, fällt nur langsam (Einkommen schwankt), nach Auszahlung sofort. */
  private disp = -1;
  /** Lage des Glases (Mitte unten, Welt), je Bild aus der Stube gesetzt. */
  pos: { x: number; y: number } | null = null;
  constructor(private g: Game) {}

  /** Topf in Erz (Sekunden × aktuelles Einkommen, wie die Automaten-Gewinne). */
  value(sec = potSec(this.g.s)) { return this.g.px.oreFor(sec, 1); }

  /** Sekunden in den Topf; mit Grafik fliegt eine Münze sichtbar hinein. */
  add(sec: number) {
    potAdd(this.g.s, sec);
    if (!this.g.headless && sec >= 5) this.bump = 0.5;
  }

  /** Zahlt einen Anteil aus (Bonus-Erz), mit großer Feier. Gibt das Erz zurück. */
  pay(share: number, why: string, x?: number, y?: number): number {
    const g = this.g, s = g.s;
    const sec = potTake(s, share);
    const v = this.value(sec);
    const p = this.pos;
    g.addOre(v, x ?? p?.x ?? g.boardRight, y ?? (p ? p.y - 20 : g.boardBottom()), true);
    if (g.headless) return v;
    this.winT = 3;
    this.shown = Math.min(this.shown, 0.2);
    this.disp = -1;
    const full = share >= 1;
    if (p) this.shower.burst(p.x, p.y - JH * S, full ? 60 : 34, g.boardHall.box().floor - 4, 0.8);
    sfx('legendary', 1); sfx('holo', 1);
    g.confetti(p?.x ?? 0, (p?.y ?? 0) - 30, full ? 90 : 50);
    noteMoment(s, 'jackpot', full ? 'Jackpot-Topf geleert!' : 'Halber Jackpot-Topf!', full ? 38 : 30, '#ffd166');
    // Runde 43c: der volle Topf hat dazu einen Sachpreis (nur mit Grafik, Bot unverändert)
    let extra = '';
    if (full) {
      if (SLIM) { // kein Gem-Laden, also auch kein Aussehen, das man dort anlegen müsste
        s.packs += 1; g.emitPack();
        extra = ' · Extra-Pack!';
      } else if (potPrize(owns(s, 'skin:gold')) === 'skin') {
        s.look.owned.push('skin:gold');
        extra = ' · Goldkrümel-Aussehen frei!';
        g.rewards?.toast({ text: 'Goldkrümel gewonnen!', sub: 'Neues Aussehen für deine Krümel: im Gem-Laden anlegen', color: '#ffd04d', life: 5 });
      } else {
        s.packs += 1; s.gamble.mythPacks = (s.gamble.mythPacks || 0) + 1;
        g.emitPack();
        extra = ' · Mythen-Pack!';
        g.rewards?.toast({ text: 'Mythen-Pack gewonnen!', sub: 'Regenbogen-Pack, ab 50 m Rekordtiefe mit einer mythischen Karte', color: '#ff6edc', life: 5 });
      }
    }
    g.banner = { text: full ? 'JACKPOT-TOPF!' : 'HALBER TOPF!', sub: `${why} · +${oreTxt(v)}${extra}`, life: 4, color: '#ffd166', keep: true };
    return v;
  }

  update(dt: number) {
    if (this.g.headless) return;
    this.shower.update(dt);
    if (this.bump > 0) this.bump -= dt;
    if (this.askT > 0) this.askT -= dt;
    if (this.winT > 0) this.winT -= dt;
    const want = (potSec(this.g.s) - POT_BASE) / (POT_CAP - POT_BASE);
    this.shown = this.shown < 0 ? want : this.shown + (want - this.shown) * Math.min(1, dt * 1.5);
    const v = this.value();
    this.disp = this.disp < 0 ? v : this.disp + (v - this.disp) * Math.min(1, dt * (v > this.disp ? 2 : 0.03));
  }

  /** Trifft (x, y) das Glas? */
  hit(x: number, y: number): boolean {
    const p = this.pos;
    return !!p && Math.abs(x - p.x) <= (JW / 2 + 3) * S && y <= p.y + 2 && y >= p.y - (JH + 6) * S;
  }

  /** Klick aufs Glas: erst Info + Frage, zweiter Klick = Goldwurf für Gems. */
  click() {
    const g = this.g, s = g.s, p = this.pos;
    if (!p) return;
    const ty = p.y - (JH + 14) * S;
    if (!SLIM && this.askT > 0 && s.gems >= GOLD_COST && !g.dice.busy()) {
      this.askT = 0;
      s.gems -= GOLD_COST;
      s.gamble.goldThrows = (s.gamble.goldThrows || 0) + 1;
      g.dice.start(true, true);
      return;
    }
    if (SLIM) { g.float(p.x, ty, `Topf: ${oreTxt(this.value())} · 777 am Automaten leert ihn`, '#ffd166', 8); return; } // keine Gems
    if (g.dice.busy()) { g.float(p.x, ty, 'Erst den Wurf abwarten', '#e0c8a0', 8); return; }
    if (s.gems < GOLD_COST) {
      g.float(p.x, ty, `Topf: ${oreTxt(this.value())} · Goldwurf: ${GOLD_COST} Gems`, '#ffd166', 8);
      return;
    }
    this.askT = 4;
    sfx('click', 1.2);
  }

  /** Glas, Brett, Füllstand, Schrift; danach Münzen. */
  render(ctx: CanvasRenderingContext2D, t: number) {
    const p = this.pos;
    if (!p || !this.g.inView(p.x, p.y - 30, 80)) { this.shower.render(ctx); return; }
    const x0 = Math.round(p.x - (JW / 2) * S), yb = Math.round(p.y);
    const px = (sx: number, sy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x0 + sx * S, yb - (sy + h) * S, w * S, h * S); };
    const full = Math.max(0, Math.min(1, this.shown));
    // warmer Schein, stärker, je voller der Topf (sanft atmend, kein Blinken)
    glowPx(ctx, p.x, yb - (JH / 2) * S, 30 + full * 30, 'warm', 0.25 + full * 0.4 + (this.winT > 0 ? 0.3 : 0) + 0.05 * Math.sin(t * 1.2));
    this.g.ambience.lights.push([p.x, yb - (JH / 2) * S, 60 + full * 60]);
    // Wandbrett mit zwei Winkeln
    px(-3, -2, JW + 6, 3, INK); px(-2, -1, JW + 4, 1, '#8a5a34'); px(-2, -2, JW + 4, 1, '#5e3a22');
    px(0, -6, 2, 4, INK); px(JW - 2, -6, 2, 4, INK); px(0, -5, 1, 3, '#5e3a22'); px(JW - 1, -5, 1, 3, '#5e3a22');
    // Runde 51 (Nahansicht): bauchiges Glas mit Schultern und Hals, Glasrand, liegende Münzen mit Rand und Licht,
    // Messing-Schild vorn, Deckel mit Wulst. Gleiches Raster (STUBE_SCALE), dunkler Rand, kein Weiß.
    const inside = (c: number, r: number) => {
      if (r < 0 || r > JH - 2) return false;
      if (r === 0) return c >= 2 && c <= JW - 3;           // runder Boden
      if (r <= JH - 6) return c >= 1 && c <= JW - 2;       // Bauch
      if (r <= JH - 4) return c >= 2 && c <= JW - 3;       // Schultern
      return c >= 3 && c <= JW - 4;                        // Hals
    };
    // Umriss: jede Zelle neben dem Inneren
    for (let r = -1; r <= JH - 1; r++) for (let c = -1; c <= JW; c++) {
      if (inside(c, r)) continue;
      if (inside(c - 1, r) || inside(c + 1, r) || inside(c, r - 1) || inside(c, r + 1)) px(c, r, 1, 1, INK);
    }
    const rows = Math.round(2 + full * (JH - 7));
    for (let r = 0; r <= JH - 2; r++) for (let c = 0; c < JW; c++) {
      if (!inside(c, r)) continue;
      const edge = !inside(c - 1, r) || !inside(c + 1, r) || !inside(c, r - 1) || !inside(c, r + 1);
      let col: string;
      if (r < rows) {
        // gestapelte Münzen auf der Kante: je Münze 3 Zellen (Fuge, Licht, Körper), Reihen versetzt; oben liegen sie flach
        // Münzen als Stapel: helle Scheiben-Reihen (Licht links, Schatten rechts), dazwischen dunkle Fugen mit Lücken
        const dim = c >= JW - 4, lite = c <= 3;
        if (r === rows - 1) col = (c * 7 + r * 3) % 5 === 0 ? '#ffe7a8' : '#ffd166';
        else if (r % 2 === 0) col = dim ? '#c8902a' : lite ? '#ffd98a' : '#e6b044';
        else col = (c + r * 3) % 5 === 0 ? '#5a3410' : dim ? '#8a5a1c' : '#b07a24';
      } else col = (c + r) % 5 === 0 && r > rows + 1 ? '#34304e' : '#2a2640';
      if (edge) col = r < rows ? '#8a5a20' : '#4a4466'; // Glaswand: etwas heller (Dicke des Glases)
      px(c, r, 1, 1, col);
    }
    if (this.bump > 0) px(5 + Math.round(Math.sin(t * 9)), Math.min(JH - 4, rows + Math.round(this.bump * 6)), 2, 2, '#ffd166');
    // Glanz am Glas (hell-lila, kein Weiß): langer Streifen links, kurzer an der Schulter rechts
    px(2, 2, 1, JH - 8, '#8f88b8'); px(3, JH - 6, 1, 1, '#8f88b8'); px(JW - 3, JH - 5, 1, 1, '#6a6490');
    // Hals-Wulst und Deckel mit Knauf
    px(2, JH - 1, JW - 4, 2, INK); px(3, JH - 1, JW - 6, 1, '#4a4466');
    px(1, JH + 1, JW - 2, 3, INK); px(2, JH + 1, JW - 4, 2, '#8a5a2a'); px(2, JH + 2, JW - 4, 1, '#b07a3a'); px(3, JH + 2, 2, 1, '#d89a4a');
    px(JW / 2 - 2, JH + 4, 4, 2, INK); px(JW / 2 - 1, JH + 4, 2, 1, '#ffd166'); px(JW / 2 - 1, JH + 5, 1, 1, '#ffe7a8');
    // Schrift: Name über dem Glas, Wert darunter (zwischen Brett und Tafel); bei Frage die Bestätigung
    ctx.textAlign = 'center';
    ctx.font = '6px Silkscreen, monospace'; ctx.fillStyle = '#ffd166';
    outlined(ctx, this.askT > 0 ? `Goldwurf: ${GOLD_COST} Gems? Nochmal klicken` : 'Jackpot-Topf', p.x, yb - (JH + 9) * S, 1.6, this.askT > 0 ? Infinity : LABEL_NEAR);
    ctx.font = '7px Silkscreen, monospace'; ctx.fillStyle = this.winT > 0 ? '#ffb070' : '#ffe29a';
    outlined(ctx, oreTxt(this.disp > 0 ? this.disp : this.value()), p.x, yb + 14 + Math.round(Math.sin(t * 1.4)), 1.6, this.winT > 0 ? Infinity : LABEL_NEAR);
    ctx.textAlign = 'left';
    this.shower.render(ctx);
  }
}
