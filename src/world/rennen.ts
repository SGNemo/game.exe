// Runde 50 (Wunsch der Person: neues Glücksspiel für die Spielstube): Krümel-Rennen (Welt-Teil).
// Regeln/Zahlen rein in src/data/rennen.ts. Eine kleine Jahrmarkt-Rennbahn hängt an der linken Wand über dem Klavier.
// Läufe laden sich auf (s.gamble.raceT/raceN). Klick auf eine Bahn = Tipp auf diesen Krümel, dann Startlampen,
// Lauf, Ziel. Man verliert nie etwas: Sieg = Quote × Gewinn, Zweiter = halber, sonst kleiner Trost + Jackpot-Topf.
// Ohne freien Lauf: Goldlauf für Gems (zweimal klicken), zahlt doppelt. Ein Gast tippt nur, wenn du weg bist.
// Nur mit Grafik (ohne Grafik ist alles aus → Bot unverändert). Optik: Rahmen/Bahnen einmal mit der Stube gebacken
// (`bake`), Läufer/Lampen/Schrift je Bild (`render`); 1-px-Raster wie das Nagelbrett daneben, dunkler Rand, kein Weiß.
import { oreTxt } from '../coins';
import { isUnlocked } from '../data/unlocks';
import { guestPlays } from '../data/gamblehand';
import {
  finishTimes, LEAVE_RACE, pickOrder, RACE_AFTER, RACE_CAP, RACE_DEPTH, RACE_GEMS, RACE_MIN, RACE_ODDS,
  RACE_READY, RACE_SECS, racePrize, RUNNERS, runnerPath, shuffleOdds, posAt,
} from '../data/rennen';
import { duckMusic, sfx } from '../sfx';
import { drawSprite, hasAnim } from '../assets';
import { CoinShower } from './coinshower';
import { glowPx } from './glow';
import { outlined, LABEL_NEAR } from './label';
import type { Game } from './game';

const INK = '#1a1020';
/** Maße der Rennbahn (Welt-Pixel). */
const FRAME = 4, HEAD = 15, LANE = 16, RAIL = 6;
const LANES = RUNNERS.length;
export const RACE_H = FRAME * 2 + HEAD + LANE * LANES + RAIL;
const PLATE = 22, FINISH = 6;
const MIN_W = 150, MAX_W = 236;
/** Nahansicht im Lauf: so breit ist der Ausschnitt um die Läufer mindestens (Welt-Pixel), und so lange nach dem letzten Zieleinlauf bleibt sie nah. */
export const FOLLOW_W = 120, FOLLOW_TAIL = 0.6;

interface Race {
  t: number; bet: number; manual: boolean; gold: boolean; order: number[]; times: number[]; paths: number[][];
  photo: boolean; paid: boolean; looked: boolean; beat: number; end: number;
}

export class RaceGame {
  /** Lage der Bahn in der Welt (null = kein Platz in dieser Halle). */
  box: { x0: number; x1: number; top: number; bot: number } | null = null;
  /** Quoten je Läufer für den nächsten Lauf. */
  odds: number[] = [...RACE_ODDS];
  /** Quoten erst mischen, wenn die Bahn läuft (ohne Grafik nie ein Zufallswurf: der Bot bleibt gleich). */
  private mixed = false;
  private cur: Race | null = null;
  /** Ergebnis-Zeile über der Bahn. */
  private res = { t: 0, text: '', sub: '', col: '' };
  /** Goldlauf-Frage: Bahn und Restzeit. */
  private ask = { lane: -1, t: 0 };
  private shower = new CoinShower();
  constructor(private g: Game) {}

  /** Freigeschaltet (Rubbellose da und Rekord ab RACE_DEPTH oder schon ein Kernbruch); nie ohne Grafik. */
  on() {
    const s = this.g.s;
    return !this.g.headless && isUnlocked(s, 'rubbel') && ((s.totals?.maxDepth || 0) >= RACE_DEPTH || (s.kern?.count || 0) > 0);
  }
  /** Für den Bild-Schlüssel der Halle: Bahn malen ja/nein. */
  shown() { return this.on(); }
  stock() { return this.g.s.gamble.raceN || 0; }
  busy() { return !!this.cur; }
  /**
   * Nahansicht während des Laufs (nur Kamera): Welt-Rechteck um die Läufer, wandert mit ihnen über die Bahn.
   * Vor dem Startschuss und sobald alle im Ziel sind null (dann zeigt die Nahansicht die ganze Bahn mit Schrift).
   */
  follow(): [number, number, number, number] | null {
    const b = this.box, c = this.cur;
    if (!b || !c) return null;
    const rt = c.t - RACE_READY;
    if (rt < 0 || rt > Math.max(...c.times) + FOLLOW_TAIL) return null;
    const sx = b.x0 + FRAME + PLATE, ex = b.x1 - FRAME - FINISH;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < LANES; k++) {
      const x = sx + 9 + posAt(c.paths[k], c.times[k], rt) * (ex - sx - 18);
      lo = Math.min(lo, x); hi = Math.max(hi, x);
    }
    const w = Math.min(b.x1 - b.x0 + 16, Math.max(FOLLOW_W, hi - lo + 44));
    let x0 = (lo + hi) / 2 - w / 2;
    x0 = Math.max(b.x0 - 8, Math.min(b.x1 + 8 - w, x0));
    return [x0, b.top - 4, x0 + w, b.bot + 4];
  }
  /** Sekunden bis zum nächsten Lauf (−1 = voll oder aus). */
  nextIn() { return !this.on() || this.stock() >= RACE_CAP ? -1 : Math.max(0, RACE_MIN * 60 - (this.g.s.gamble.raceT || 0)); }

  update(dt: number) {
    if (!this.on()) return;
    if (!this.mixed) { this.mixed = true; this.odds = shuffleOdds(Math.random); }
    const g = this.g, G = g.s.gamble, every = RACE_MIN * 60;
    G.raceT = (G.raceT || 0) + dt;
    while (G.raceT >= every) {
      if ((G.raceN || 0) >= RACE_CAP) { G.raceT = every; break; }
      G.raceT -= every; G.raceN = (G.raceN || 0) + 1;
    }
    if (this.box && !G.raceNote) {
      G.raceNote = 1;
      g.rewards?.toast({ text: 'Neu in der Spielstube: Krümel-Rennen', sub: `Alle ${RACE_MIN} min ein Lauf. Klick auf eine Bahn tippt auf den Krümel, gewinnen kann man immer etwas`, color: '#ffb070', life: 5, keep: true });
    }
    // ein Gast tippt nur, wenn du länger weg bist (wie beim Würfelbecher)
    if (this.box && !this.cur && (G.raceN || 0) >= RACE_CAP && guestPlays(g.s, g.awaySec, g.headless, G.raceN || 0, RACE_CAP, LEAVE_RACE)) {
      this.start(Math.floor(Math.random() * LANES), false);
    }
    if (this.res.t > 0) this.res.t -= dt;
    if (this.ask.t > 0) this.ask.t -= dt;
    this.shower.update(dt);
    const c = this.cur;
    if (!c) return;
    const before = c.t;
    c.t += dt;
    // Startlampen: drei Töne, dann die Glocke
    for (const k of [0.3, 0.75, 1.2]) if (before < k && c.t >= k) sfx('tick', 0.9 + k * 0.2);
    if (before < RACE_READY && c.t >= RACE_READY) sfx('bell', 1.1);
    const rt = c.t - RACE_READY, win = c.times[c.order[0]];
    // Fotofinish: Herzschlag, Musik leiser, Kamera fährt heran (nur bei eigenem Tipp)
    if (c.photo && c.manual && rt > win - 1.6 && rt < win) {
      const k = Math.floor((rt - win) / 0.45);
      if (k !== c.beat) { c.beat = k; sfx('heartbeat', 1 + 0.08 * (k + 4)); }
      duckMusic(true);
      if (!c.looked && this.box) { c.looked = true; g.tenseLook(this.box.x1 - 30, (this.box.top + this.box.bot) / 2, 2.6); }
    }
    if (!c.paid && rt >= c.times[c.bet] + 0.05) this.pay(c);
    if (c.t >= c.end) { this.cur = null; this.odds = shuffleOdds(Math.random); }
  }

  /** Startet einen Lauf mit Tipp auf `lane`. Gold = für Gems ohne freien Lauf. */
  start(lane: number, manual: boolean, gold = false): boolean {
    const G = this.g.s.gamble;
    if (!this.on() || !this.box || this.cur || (!gold && (G.raceN || 0) <= 0)) return false;
    if (!gold) G.raceN = (G.raceN || 0) - 1;
    const r = Math.random, order = pickOrder(this.odds, r), ft = finishTimes(order, r);
    // Spannung: manchmal kommt der Sieger von hinten, ein anderer startet stark und fällt zurück
    const comeback = r() < 0.45;
    const paths = RUNNERS.map((_, i) => runnerPath(r, 7, comeback && i === order[0]));
    const last = Math.max(...ft.times);
    this.cur = { t: 0, bet: lane, manual, gold, order, times: ft.times, paths, photo: ft.photo, paid: false, looked: false, beat: -99, end: RACE_READY + last + RACE_AFTER };
    this.res.t = 0;
    sfx('riser', 0.8);
    // selbst getippt: die Bahn kommt groß ins Bild und die Kamera läuft mit (nur Kamera)
    if (manual && !this.g.headless && this.g.nah.cur !== 'race') this.g.nah.open('race');
    return true;
  }

  /** Spiel wird geschlossen: ein laufendes Rennen zählt sofort (sonst wären Lauf bzw. Gems des Goldlaufs weg). */
  settle() {
    const c = this.cur;
    if (c && !c.paid) this.pay(c);
  }

  private pay(c: Race) {
    c.paid = true;
    const g = this.g, s = g.s, G = s.gamble, b = this.box;
    const place = c.order.indexOf(c.bet) + 1, odds = this.odds[c.bet];
    const p = racePrize(place, odds, c.gold);
    G.raceRuns = (G.raceRuns || 0) + 1;
    if (place === 1) G.raceWins = (G.raceWins || 0) + 1;
    const x = b ? b.x1 - 20 : g.boardLeft, y = b ? b.top + 10 : g.boardBottom();
    const v = Math.max(1, s.oreRate) * RACE_SECS * p.units;
    g.addOre(v, x, y, true);
    const parts = [`+${oreTxt(v)}`];
    if (p.tickets) { g.luck.addTicket(p.tickets, x, y); parts.push('ein Rubbellos'); }
    if (p.pot) { g.pot.add(p.pot); parts.push('etwas in den Jackpot-Topf'); }
    duckMusic(false);
    const name = RUNNERS[c.bet].name;
    const col = place === 1 ? (p.tickets ? '#ff8fd0' : '#ffd166') : place === 2 ? '#c8d0ff' : '#e0c8a0';
    const head = place === 1 ? `${name} gewinnt!` : `${name} wird ${place}.`;
    this.res = { t: RACE_AFTER + 0.5, text: c.photo && place <= 2 ? `Fotofinish! ${head}` : head, sub: parts.join(' · '), col };
    if (place === 1 && b) this.shower.burst(b.x1 - 14, b.top + FRAME + HEAD + 6, p.tickets ? 30 : 16 + odds * 2, b.bot + 6, 1.4);
    sfx(place === 1 ? (p.tickets ? 'legendary' : 'win') : place === 2 ? 'nearmiss' : 'coin', 1);
    if (place === 1 && p.tickets) g.confetti(x, y, 40);
    const first = G.raceRuns === 1;
    g.rewards?.toast({
      text: `Krümel-Rennen: ${c.gold ? 'Goldlauf · ' : ''}${p.name}`,
      sub: `${head} · ${parts.join(' · ')}${c.manual ? '' : ' · ein Gast hat getippt'}`,
      color: col, life: 3.5,
      quiet: !c.manual && place > 1, keep: first || (place === 1 && odds >= 4),
    });
  }

  /** Welche Bahn liegt bei (x, y)? −1 = keine. */
  laneAt(x: number, y: number): number {
    const b = this.box;
    if (!b || x < b.x0 || x > b.x1 || y < b.top || y > b.bot) return -1;
    const k = Math.floor((y - (b.top + FRAME + HEAD)) / LANE);
    return Math.max(0, Math.min(LANES - 1, k));
  }
  hit(x: number, y: number) { return this.on() && this.laneAt(x, y) >= 0; }

  /** Klick auf die Bahn: tippen (oder Goldlauf fragen). */
  click(x: number, y: number) {
    const g = this.g, s = g.s, b = this.box, lane = this.laneAt(x, y);
    if (!b || lane < 0) return;
    const fy = b.top - 6;
    if (this.cur) { g.float(x, fy, 'Läuft gerade, Daumen drücken!', '#e0c8a0', 8); return; }
    if (this.stock() > 0) { this.start(lane, true); return; }
    // kein freier Lauf: Goldlauf für Gems, zweiter Klick auf dieselbe Bahn
    if (this.ask.t > 0 && this.ask.lane === lane && s.gems >= RACE_GEMS) {
      s.gems -= RACE_GEMS; this.ask.t = 0;
      s.gamble.raceGold = (s.gamble.raceGold || 0) + 1;
      this.start(lane, true, true);
      return;
    }
    const mins = Math.ceil(this.nextIn() / 60);
    if (s.gems < RACE_GEMS) { g.float(x, fy, `Nächster Lauf in ${mins} min · Goldlauf: ${RACE_GEMS} Gems`, '#ffd166', 8); return; }
    this.ask = { lane, t: 4 };
    g.float(x, fy, `Goldlauf auf ${RUNNERS[lane].name} für ${RACE_GEMS} Gems? Nochmal klicken`, '#ffd166', 8);
    sfx('click', 1.2);
  }

  /**
   * Platz suchen und Rahmen, Bahnen, Startbox und Ziel in die Hallen-Leinwand malen.
   * `l/r` = freie Wand zwischen Felswand und Klavier/Automat (Leinwand-Koordinaten), `bot` = Unterkante (Leinwand).
   * Gibt false zurück, wenn kein Platz ist.
   */
  bake(x: CanvasRenderingContext2D, l: number, r: number, bot: number, ox: number, oy: number): boolean {
    this.box = null;
    if (!this.on()) return false;
    let w = Math.floor(r - l);
    if (w < MIN_W) return false;
    w = Math.min(MAX_W, w);
    const x0 = Math.round((l + r) / 2 - w / 2), x1 = x0 + w, y1 = Math.round(bot), y0 = y1 - RACE_H;
    this.box = { x0: x0 + ox, x1: x1 + ox, top: y0 + oy, bot: y1 + oy };
    const f = (px: number, py: number, pw: number, ph: number, c: string) => { x.fillStyle = c; x.fillRect(px, py, pw, ph); };
    const grain = (i: number) => ((i * 37 + 11) % 7 === 0) || ((i * 13 + 5) % 11 === 0);
    // Winkel unter der Bahn (an die Wand geschraubt)
    for (const bx of [x0 + 14, x1 - 18]) {
      f(bx - 1, y1 - 1, 6, 12, INK); f(bx, y1, 4, 2, '#4a4048'); f(bx, y1 + 2, 2, 8, '#4a4048'); f(bx, y1 + 2, 1, 8, '#6a5e66');
      for (let k = 0; k < 6; k++) f(bx + 2 + Math.floor(k * 0.4), y1 + 2 + k, 1, 1, '#4a4048');
      f(bx + 1, y1 + 8, 1, 1, '#8a7e86');
    }
    // weicher Schatten auf der Wand
    x.fillStyle = 'rgba(10,4,16,0.35)'; x.fillRect(x0 + 3, y0 + 3, w, RACE_H);
    // Rahmen: dunkler Rand, Holz mit Maserung, Licht oben links, Schatten unten rechts
    f(x0 - 1, y0 - 1, w + 2, RACE_H + 2, INK);
    f(x0, y0, w, RACE_H, '#5e3a22');
    for (let i = 0; i < w; i++) { if (grain(i)) f(x0 + i, y0 + 1, 2, 1, '#7a4c2c'); if (grain(i + 5)) f(x0 + i, y1 - 2, 3, 1, '#4a2c1a'); }
    f(x0, y0, w, 1, '#b07a44'); f(x0, y0, 1, RACE_H, '#8a5a34'); f(x1 - 1, y0, 1, RACE_H, '#3a2214'); f(x0, y1 - 1, w, 1, '#3a2214');
    // Schild-Brett oben (Schrift kommt je Bild dazu), mit Messing-Nieten
    const hy = y0 + FRAME;
    f(x0 + FRAME - 1, hy - 1, w - 2 * FRAME + 2, HEAD, INK);
    f(x0 + FRAME, hy, w - 2 * FRAME, HEAD - 2, '#3a2214');
    f(x0 + FRAME, hy, w - 2 * FRAME, 1, '#4a2c1a');
    for (let i = 0; i < w - 2 * FRAME; i++) if (grain(i + 2)) f(x0 + FRAME + i, hy + 3 + (i % 3 === 0 ? 5 : 0), 3, 1, '#442818');
    for (const nx of [x0 + FRAME + 3, x1 - FRAME - 4]) { f(nx, hy + 2, 2, 2, '#8a6a3a'); f(nx, hy + 2, 1, 1, '#e0c080'); f(nx, hy + HEAD - 6, 2, 2, '#8a6a3a'); f(nx, hy + HEAD - 6, 1, 1, '#c8a060'); }
    // Fassungen der drei Startlampen rechts im Schild
    for (let k = 0; k < 3; k++) { const lx = x1 - FRAME - 34 + k * 8; f(lx - 1, hy + 3, 7, 7, INK); f(lx, hy + 4, 5, 5, '#2a1a24'); f(lx, hy + 4, 5, 1, '#4a3a44'); }
    // Bahnen: Filz in zwei Tönen, Kreidestriche, Startbox mit Quoten-Täfelchen, Ziel kariert
    const ly = hy + HEAD - 1, sx = x0 + FRAME + PLATE, ex = x1 - FRAME - FINISH;
    for (let k = 0; k < LANES; k++) {
      const top = ly + k * LANE;
      f(x0 + FRAME, top, w - 2 * FRAME, LANE, k % 2 ? '#2e1c3c' : '#352246');
      // Filz-Fasern (fest, ohne Takt)
      for (let i = 0; i < w - 2 * FRAME; i += 1) {
        const hsh = (i * 7349 + k * 911) % 23;
        if (hsh === 0) f(x0 + FRAME + i, top + 2 + (i % 7), 1, 1, k % 2 ? '#3a2648' : '#40294f');
        if (hsh === 5) f(x0 + FRAME + i, top + 4 + (i % 5), 1, 1, '#24162e');
      }
      // Bodenlinie, auf der die Läufer stehen: etwas heller (Licht von oben)
      f(sx, top + LANE - 3, ex - sx, 1, '#4a3458');
      // gestrichelte Trennlinie
      if (k > 0) for (let i = sx; i < ex; i += 6) f(i, top, 3, 1, '#5e4a6c');
      // Meter-Marken alle Viertel
      for (let q = 1; q < 4; q++) { const mx = Math.round(sx + (ex - sx) * q / 4); f(mx, top + LANE - 4, 1, 3, '#6a5478'); }
      // Startbox: Holz-Täfelchen (Quote je Bild darüber) mit Farbpunkt des Läufers
      const pl = x0 + FRAME;
      f(pl, top, PLATE, LANE, '#4a2c1a'); f(pl, top, PLATE, 1, '#6a4428'); f(pl + PLATE - 1, top, 1, LANE, INK);
      f(pl + 2, top + 2, PLATE - 5, LANE - 4, '#2a1810'); f(pl + 2, top + 2, PLATE - 5, 1, '#3a2214');
      f(pl + 3, top + 5, 5, 5, INK); f(pl + 4, top + 6, 3, 3, RUNNERS[k].col); f(pl + 4, top + 6, 1, 1, '#fff0d8');
      // Startgatter
      f(sx, top + 1, 1, LANE - 2, '#8a6a3a'); f(sx + 1, top + 1, 1, LANE - 2, '#3a2214');
    }
    // Ziel: Schachbrett (dunkel / Elfenbein), daneben Pfosten
    for (let yy = ly; yy < ly + LANE * LANES; yy += 2) for (let xx = 0; xx < FINISH - 2; xx += 2) f(ex + 1 + xx, yy, 2, 2, ((yy - ly) / 2 + xx / 2) % 2 ? INK : '#cbb894');
    f(ex, ly, 1, LANE * LANES, INK); f(x1 - FRAME - 1, ly, 1, LANE * LANES, INK);
    // Unterleiste: Holz mit Messing-Schrauben
    const ry = ly + LANE * LANES;
    f(x0 + FRAME - 1, ry, w - 2 * FRAME + 2, 1, INK);
    f(x0 + FRAME, ry + 1, w - 2 * FRAME, RAIL - 2, '#4a2c1a'); f(x0 + FRAME, ry + 1, w - 2 * FRAME, 1, '#6a4428');
    for (let bx = x0 + 10; bx < x1 - 8; bx += 24) { f(bx, ry + 2, 2, 2, '#8a6a3a'); f(bx, ry + 2, 1, 1, '#e0c080'); }
    // zwei kleine Messing-Lampen auf dem Rahmen, die auf die Bahn leuchten
    for (const lx of [x0 + Math.round(w * 0.3), x0 + Math.round(w * 0.7)]) {
      f(lx - 1, y0 - 6, 3, 6, INK); f(lx, y0 - 5, 1, 5, '#8a6a3a');
      f(lx - 5, y0 - 10, 11, 5, INK); f(lx - 4, y0 - 9, 9, 3, '#8a6a3a'); f(lx - 4, y0 - 9, 3, 1, '#e0c080'); f(lx + 2, y0 - 8, 2, 2, '#5e4628');
      f(lx - 3, y0 - 6, 7, 1, '#ffd890');
    }
    return true;
  }

  /** Läufer, Lampen, Schrift, Münzen (je Bild). */
  render(ctx: CanvasRenderingContext2D, t: number) {
    const b = this.box;
    if (!b || !this.on()) return;
    const g = this.g, cx = (b.x0 + b.x1) / 2, w = b.x1 - b.x0;
    // Licht der Rahmen-Lampen (sanft, ruhig)
    const lights = g.ambience.lights;
    lights.push([b.x0 + w * 0.3, b.top + 14, 70]); lights.push([b.x0 + w * 0.7, b.top + 14, 70]);
    if (!g.inView(cx, (b.top + b.bot) / 2, w / 2 + 40)) { this.shower.render(ctx); return; }
    for (const lx of [b.x0 + w * 0.3, b.x0 + w * 0.7]) glowPx(ctx, lx, b.top + 8, 26, 'warm', 0.3);
    const c = this.cur, hy = b.top + FRAME, ly = hy + HEAD - 1, sx = b.x0 + FRAME + PLATE, ex = b.x1 - FRAME - FINISH;
    const waiting = !c && this.stock() > 0;
    // Schild
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd890';
    outlined(ctx, 'KRÜMEL-RENNEN', b.x0 + FRAME + 8, hy + 9);
    // Startlampen: rot, gelb, grün nacheinander (gedämpfte Farben, kein Weiß)
    const lit = c ? (c.t >= RACE_READY ? 3 : c.t >= 1.2 ? 3 : c.t >= 0.75 ? 2 : c.t >= 0.3 ? 1 : 0) : 0;
    const LAMP = ['#e05a4a', '#f0b040', '#5ad08a'];
    for (let k = 0; k < 3; k++) {
      const lx = b.x1 - FRAME - 34 + k * 8;
      const on = c && c.t < RACE_READY + 1.5 ? k < lit : waiting && k === 2 && Math.sin(t * 1.4) > 0.2;
      if (!on) continue;
      ctx.fillStyle = LAMP[k]; ctx.fillRect(lx, hy + 4, 5, 5);
      ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(lx + 1, hy + 5, 1, 1);
      glowPx(ctx, lx + 2, hy + 6, 12, k === 2 ? 'moss' : 'warm', 0.45);
    }
    // Quoten und Läufer
    ctx.font = '6px Silkscreen, monospace';
    const rt = c ? c.t - RACE_READY : -1;
    for (let k = 0; k < LANES; k++) {
      const top = ly + k * LANE, run = RUNNERS[k];
      const mine = c ? c.bet === k : this.ask.t > 0 && this.ask.lane === k;
      if (mine) { ctx.fillStyle = c?.gold || this.ask.t > 0 ? 'rgba(255,200,90,0.16)' : 'rgba(255,190,120,0.13)'; ctx.fillRect(sx + 1, top + 1, ex - sx - 1, LANE - 1); }
      ctx.textAlign = 'center'; ctx.fillStyle = mine ? '#ffd166' : '#e0c8a0';
      ctx.fillText(`×${this.odds[k]}`, b.x0 + FRAME + 15, top + 11);
      // Tipp-Fähnchen am Täfelchen
      if (mine) {
        // goldener Rahmen um das Täfelchen und ein Fähnchen
        const px0 = b.x0 + FRAME + 1, pw = PLATE - 3;
        ctx.fillStyle = '#ffd166'; ctx.fillRect(px0, top + 1, pw, 1); ctx.fillRect(px0, top + LANE - 2, pw, 1); ctx.fillRect(px0, top + 1, 1, LANE - 2); ctx.fillRect(px0 + pw - 1, top + 1, 1, LANE - 2);
        ctx.fillStyle = INK; ctx.fillRect(sx - 3, top - 4, 1, 9); ctx.fillStyle = '#ffd166'; ctx.fillRect(sx - 2, top - 4, 5, 3); ctx.fillStyle = '#c08a30'; ctx.fillRect(sx - 2, top - 2, 5, 1);
      }
      // Läufer
      let pos = 0, an = 'idle';
      if (c && rt > 0) {
        pos = posAt(c.paths[k], c.times[k], rt);
        an = pos >= 1 ? (c.order[0] === k ? 'cheer' : 'idle') : 'walk';
        if (pos >= 1 && c.order[0] === k && rt - c.times[k] > 1.5) an = 'dance';
      } else if (waiting) an = (Math.floor(t * 0.4 + k * 0.7) % 4 === 0) ? 'cheer' : 'idle';
      const rx = Math.round(sx + 9 + pos * (ex - sx - 18)), ry = top + LANE - 3;
      const sh = run.sheet, anim = hasAnim(sh, an) ? an : 'idle';
      // Schatten unter dem Läufer
      ctx.fillStyle = 'rgba(10,4,16,0.45)'; ctx.fillRect(rx - 4, ry - 1, 8, 1);
      drawSprite(ctx, sh, anim, t * (an === 'walk' ? 1.6 : 1) + k * 0.37, rx, ry - 8, { flip: false });
      // Name läuft hinter dem Läufer her (nur im Lauf, wenn Platz ist)
      if (c && rt > 0 && pos < 1) {
        const nw = ctx.measureText(run.name).width;
        if (rx - 9 - nw > sx + 2) {
          ctx.textAlign = 'right'; ctx.fillStyle = mine ? '#ffd166' : '#a08cb0';
          ctx.fillText(run.name, rx - 9, top + 11);
        }
      }
    }
    // Hinweis über der Bahn
    ctx.textAlign = 'center';
    if (this.res.t > 0) {
      ctx.fillStyle = this.res.col; outlined(ctx, this.res.text, cx, b.top - 24);
      ctx.fillStyle = '#e0c8a0'; outlined(ctx, this.res.sub, cx, b.top - 15, 1.6, LABEL_NEAR);
    } else if (c && c.t < RACE_READY) {
      ctx.fillStyle = '#ffd890'; outlined(ctx, `Tipp: ${RUNNERS[c.bet].name} ×${this.odds[c.bet]}${c.gold ? ' · Goldlauf' : ''}`, cx, b.top - 24);
    } else if (waiting) {
      glowPx(ctx, cx, b.top - 20, 40, 'warm', 0.28 + 0.06 * Math.sin(t * 1.2));
      ctx.fillStyle = '#ffd166'; outlined(ctx, 'Klick: tipp auf einen Krümel!', cx, b.top - 24 + Math.round(Math.sin(t * 1.5)));
      if (this.stock() > 1) { ctx.fillStyle = '#e0c8a0'; outlined(ctx, `${this.stock()} Läufe warten`, cx, b.top - 15, 1.6, LABEL_NEAR); }
    } else if (!c && this.nextIn() >= 0) {
      ctx.fillStyle = '#b8a090'; outlined(ctx, `Nächster Lauf in ${Math.ceil(this.nextIn() / 60)} min`, cx, b.top - 15, 1.6, LABEL_NEAR);
    }
    ctx.textAlign = 'left';
    this.shower.render(ctx);
  }
}
