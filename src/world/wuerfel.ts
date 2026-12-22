// Runde 40 (Dauerthema Glücksspiel): Würfelbecher am Spieltisch der Spielstube (Welt-Teil).
// Regeln/Zahlen: src/data/wuerfel.ts. Würfe laden sich auf (s.gamble.diceT/diceN); ist der Speicher voll,
// würfelt ein Gast von selbst. Klick auf den Tisch = selbst würfeln. Ohne Grafik (Bot) sofort ausgewertet.
// Optik: eigener Spieltisch (Filz, Holzrand) wird mit der Stube gebacken (`bakeTable`), Becher und Würfel
// je Bild in `render`; alles im 2er-Raster der Stube, dunkler Rand, kein Weiß-Blitz.
import { oreTxt } from '../coins';
import { isUnlocked } from '../data/unlocks';
import { DICE_COLOR, dicePrize, pipGrid, rollDice, WURF_CAP, WURF_MIN, type DicePrize } from '../data/wuerfel';
import { diceSecs, diceStops, gambleAutoOn, guestPlays, HAND_UNTIL_KERN, LEAVE_DICE, mayAutoPlay } from '../data/gamblehand';
import { CoinShower } from './coinshower';
import { goldDice, LADDER, LADDER_UP_MIN, LADDER_WAIT, ladderBonus, POT_DICE_PIP, POT_SHARE, potTime } from '../data/jackpot';
import { duckMusic, sfx } from '../sfx';
import { STUBE_SCALE } from '../data/spielstube';
import { glowPx } from './glow';
import { outlined } from './label';
import type { Game } from './game';

const S = STUBE_SCALE;
/** Tisch: halbe Breite und Höhe der Platte über dem Boden (Sprite-Pixel). */
export const TABLE_HALF = 17;
const TOP_H = 13;
const INK = '#1a1020';
/** Abstand der Tisch-Lampe über der Platte (Welt-Pixel). */
const LAMP_UP = 48;

interface Throw { t: number; dice: [number, number, number]; manual: boolean; prize: DicePrize; paid: boolean; secs: number; stops: [number, number, number]; landed: number; gold?: boolean; looked?: boolean }
/** Münzen je Ergebnis (nur Optik). */
const COINS: Record<DicePrize['kind'], number> = { summe: 3, pasch: 8, strasse: 14, drilling: 28, sechser: 44 };

export class DiceGame {
  /** zuletzt liegende Augen (nur Optik) */
  faces: [number, number, number] = [5, 2, 6];
  private cur: Throw | null = null;
  private glowT = 0;
  /** zuletzt gewürfelt: Name und Farbe, ein paar Sekunden über dem Tisch */
  private res = { t: 0, name: '', col: '', near: '' };
  /** Runde 43: Münzen springen vom Tisch, Würfel mit Treffer leuchten warm (nur Optik). */
  private shower = new CoinShower();
  private hit: boolean[] = [false, false, false];
  /**
   * Runde 43c: Gewinn-Leiter nach einem eigenen Pasch. Weiter = ein Würfel, 4–6 eine Stufe hoch, 1–3 abgerutscht
   * (nur der Leiter-Bonus ist weg, der Pasch bleibt). Nehmen zahlt den Bonus. Nur mit Grafik.
   */
  ladder: { base: number; rung: number; wait: number; roll: number; face: number; x: number; y: number } | null = null;
  private ladderFx = { t: 0, text: '', col: '' };
  constructor(private g: Game) {}

  on() { return isUnlocked(this.g.s, 'rubbel'); }
  stock() { return this.g.s.gamble.diceN || 0; }
  everySec() { return WURF_MIN * 60; }
  /** Sekunden bis zum nächsten Wurf (−1 = voll oder aus). */
  nextIn() { return !this.on() || this.stock() >= WURF_CAP ? -1 : Math.max(0, this.everySec() - (this.g.s.gamble.diceT || 0)); }
  busy() { return !!this.cur; }

  update(dt: number) {
    if (!this.on()) return;
    const G = this.g.s.gamble, every = this.everySec();
    G.diceT = (G.diceT || 0) + dt;
    potTime(this.g.s, dt);
    // Rest mitnehmen (auch bei groben Schritten im Bot); voll = Zeitgeber wartet
    while (G.diceT >= every) {
      if ((G.diceN || 0) >= WURF_CAP) { G.diceT = every; break; }
      G.diceT -= every; G.diceN = (G.diceN || 0) + 1;
    }
    // Runde 43 (Wunsch der Person: lange von Hand mitfiebern): voller Becher wartet auf dich; nur wenn du länger
    // weg bist, würfelt ein Gast. Ab dem HAND_UNTIL_KERN-ten Kernbruch würfeln Stammgäste wieder von selbst.
    const g = this.g;
    if (!this.cur && (G.diceN || 0) >= WURF_CAP && guestPlays(g.s, g.awaySec, g.headless, G.diceN || 0, WURF_CAP, LEAVE_DICE)) this.start(false);
    if (!g.headless && gambleAutoOn(g.s) && !G.handNote) {
      G.handNote = 1;
      g.rewards?.toast({ text: 'Stammgäste in der Spielstube', sub: `Nach ${HAND_UNTIL_KERN} Kernbrüchen drehen und würfeln die Gäste jetzt auch von selbst`, color: '#ffd166', life: 4 });
    }
    if (this.glowT > 0) this.glowT -= dt;
    if (this.res.t > 0) this.res.t -= dt;
    if (!g.headless) this.shower.update(dt);
    const c = this.cur;
    this.updateLadder(dt);
    if (!c) return;
    const before = c.t;
    c.t += dt;
    // Würfel bleiben einer nach dem anderen liegen; nach einem Pasch der ersten zwei dreht der dritte länger (Herzschlag)
    while (c.landed < 3 && c.t >= c.stops[c.landed] * c.secs) { c.landed++; sfx('dieland', 0.9 + c.landed * 0.12); }
    if (c.landed === 2 && c.dice[0] === c.dice[1]) {
      const k0 = Math.floor((before - c.stops[1] * c.secs) / 0.5), k1 = Math.floor((c.t - c.stops[1] * c.secs) / 0.5);
      if (k1 !== k0) sfx('heartbeat', 1 + 0.1 * k1);
      if (!g.headless) duckMusic(true);
      if (!c.looked && c.manual) { c.looked = true; const tb = g.boardHall?.stube?.tableAt?.(); if (tb) g.tenseLook(tb.x, tb.y - 30); }
    }
    if (!c.paid && c.landed >= 3) this.pay(c);
    if (c.t >= c.secs) this.cur = null;
  }

  /** Startet einen Wurf (verbraucht einen gespeicherten). false = keiner da oder es wird gerade gewürfelt. */
  start(manual: boolean, gold = false): boolean {
    const G = this.g.s.gamble;
    if (!this.on() || this.cur || (!gold && (G.diceN || 0) <= 0)) return false;
    if (this.ladder) this.ladderTake();
    // Runde 43b: Goldwurf (mit Gems, über den Jackpot-Topf) braucht keinen gespeicherten Wurf
    if (!gold) G.diceN = (G.diceN || 0) - 1;
    const dice = gold ? goldDice(Math.random) : rollDice(Math.random);
    this.cur = { t: 0, dice, manual, prize: dicePrize(dice), paid: false, secs: diceSecs(dice) + (gold ? 0.6 : 0), stops: diceStops(dice), landed: 0, gold };
    this.hit = [false, false, false];
    if (this.g.headless) { this.pay(this.cur); this.cur = null; }
    else sfx('riser', 0.7);
    return true;
  }

  private pay(c: Throw) {
    c.paid = true;
    this.faces = c.dice;
    const g = this.g, s = g.s, G = s.gamble, p = c.prize;
    G.diceRolls = (G.diceRolls || 0) + 1;
    if (p.kind === 'drilling' || p.kind === 'sechser') G.diceTriples = (G.diceTriples || 0) + 1;
    const t = g.boardHall?.stube?.tableAt?.();
    const x = t ? t.x : g.boardRight, y = t ? t.y - 30 : g.boardBottom();
    const rate = Math.max(1, s.oreRate);
    const parts: string[] = [];
    // Runde 43b (wenige, aber große Gewinne): kleine Augen-Würfe gehen in den Jackpot-Topf, Drilling holt den halben,
    // drei Sechsen den ganzen Topf. Nichts geht verloren.
    if (p.kind === 'summe') { const sum = c.dice[0] + c.dice[1] + c.dice[2]; g.pot.add(sum * POT_DICE_PIP); parts.push('in den Jackpot-Topf'); }
    else if (p.kind === 'drilling' || p.kind === 'sechser') { const v = g.pot.pay(POT_SHARE[p.kind], c.gold ? 'Goldwurf' : p.name, x, y); parts.push(`+${oreTxt(v)} aus dem Topf`); }
    else if (p.oreSec) {
      const v = rate * p.oreSec; g.addOre(v, x, y, true); parts.push(`+${oreTxt(v)}`);
      if (p.kind === 'pasch' && c.manual && !g.headless) this.openLadder(v);
    }
    if (p.balls) { const v = Math.max(1, g.px.avgBall); g.rainBalls(p.balls, v * p.balls); parts.push(`${p.balls} Kugeln`); }
    if (p.tickets) { g.luck.addTicket(p.tickets, x, y - 10); parts.push('ein Rubbellos'); }
    if (p.packs) { s.packs += p.packs; g.emit('pack'); parts.push('ein Pack'); }
    if (g.headless) return;
    duckMusic(false);
    const big = p.kind === 'drilling' || p.kind === 'sechser';
    if (big) this.glowT = 3;
    const col = DICE_COLOR[p.kind];
    this.res = { t: 4, name: p.name, col, near: '' };
    // Runde 43: Feier je Ergebnis – Würfel mit Treffer leuchten, Münzen springen vom Tisch, Ton steigt mit dem Wert
    const d = c.dice;
    this.hit = p.kind === 'summe' ? [false, false, false] : p.kind === 'strasse' ? [true, true, true]
      : d.map((v, i) => d.filter((w, j) => j !== i && w === v).length > 0);
    const tb = g.boardHall?.stube?.tableAt?.();
    if (tb) this.shower.burst(tb.x + 4 * S, tb.y - (TOP_H + 2) * S - 6, COINS[p.kind], tb.y - 2, 1.3);
    sfx(p.kind === 'sechser' || p.kind === 'drilling' ? 'legendary' : p.kind === 'strasse' ? 'epic' : p.kind === 'pasch' ? 'win' : 'coin', 1);
    if (p.kind === 'sechser') sfx('holo');
    if (big) g.confetti(x, y - 10, p.kind === 'sechser' ? 70 : 40);
    // Beinahe-Treffer: die ersten zwei gleich, der dritte knapp daneben
    if (d[0] === d[1] && d[2] !== d[0]) { sfx('nearmiss'); this.res.near = 'Fast ein Drilling!'; }
    else if (p.kind === 'summe') this.res.near = 'Münzen in den Topf';
    const first = G.diceRolls === 1;
    if (!c.manual || first || big) {
      g.rewards?.toast({
        text: `Würfelbecher: ${p.name}`,
        sub: first ? `${parts.join(' · ')} · alle ${WURF_MIN} min ein Wurf, Klick auf den Spieltisch würfelt selbst` : `${parts.join(' · ')}${c.manual ? '' : ' · ein Gast hat gewürfelt'}`,
        color: col, life: 3.5,
        // Runde 46: kleine Gast-Würfe nur im Verlauf
        quiet: !c.manual && !first && !big, keep: first || big,
      });
    }
  }

  /** Fester Teil: Spieltisch mit Filz und Holzrand (Leinwand-Koordinaten, Boden `fy`). */
  bakeTable(x: CanvasRenderingContext2D, cx: number, fy: number) {
    const px = (sx: number, sy: number, w: number, h: number, c: string) => { x.fillStyle = c; x.fillRect(cx + sx * S, fy - sy * S, w * S, h * S); };
    const H = TABLE_HALF;
    // Runde 44 (Detail-Runde): Holz mit Maserung, gedrechselte Beine mit Ring, Filz mit Licht, Lampe mit Rippen.
    const grain = (i: number) => ((i * 37 + 11) % 7 === 0) || ((i * 13 + 5) % 11 === 0); // fest, ohne Takt
    // Beine (gedrechselt) mit Ring und Fußleiste
    for (const lx of [-H + 2, H - 4]) {
      px(lx - 1, TOP_H - 2, 4, TOP_H - 2, INK);
      px(lx, TOP_H - 3, 2, TOP_H - 4, '#5e3a22');
      px(lx, TOP_H - 3, 1, TOP_H - 4, '#8a5a34');
      px(lx + 1, TOP_H - 3, 1, 1, '#3a2214');                    // Schatten unter der Zarge
      px(lx, 8, 2, 1, '#b07a44'); px(lx + 1, 8, 1, 1, '#8a5a34'); px(lx, 7, 2, 1, '#3a2214'); // gedrechselter Ring
      px(lx - 1, 5, 4, 1, '#3a2214');                              // Fußleiste unten
    }
    px(-H + 3, 4, 2 * H - 6, 2, INK); px(-H + 4, 4, 2 * H - 8, 1, '#4a2c1a');
    for (let k = -H + 5; k < H - 5; k++) if (grain(k)) px(k, 4, 2, 1, '#5e3a22'); // Fußleiste mit Licht-Flecken
    // Platte: Umriss, Zarge, Holzrand, Filz
    px(-H - 1, TOP_H + 2, 2 * H + 2, 6, INK);
    px(-H, TOP_H - 1, 2 * H, 2, '#4a2c1a');               // Zarge vorn
    px(-H, TOP_H - 1, 2 * H, 1, '#5e3a22');
    for (let k = -H + 1; k < H - 1; k++) if (grain(k + 3)) px(k, TOP_H - 2, 3, 1, '#553420'); // Maserung
    px(-H, TOP_H - 1, 1, 2, '#6a4428'); px(H - 2, TOP_H - 1, 2, 2, '#3a2214');                // Ecken: Licht links, Schatten rechts
    for (let k = -H + 3; k < H - 2; k += 6) { px(k, TOP_H - 2, 2, 1, '#8a6a3a'); px(k, TOP_H - 2, 1, 1, '#c8a060'); } // Messing-Nieten
    px(-H, TOP_H + 1, 2 * H, 2, '#8a5a34');                // Holzrand oben
    px(-H, TOP_H + 1, 2 * H, 1, '#b07a44');
    for (let k = -H + 1; k < H - 1; k++) if (grain(k)) px(k, TOP_H, 2, 1, '#7a4c2c'); // Maserung am Rand
    px(-H, TOP_H, 2, 1, '#9a6a3c'); px(H - 2, TOP_H, 2, 1, '#6a4428');
    px(-H + 2, TOP_H + 1, 2 * H - 4, 1, '#3a7a56');        // Filz (von vorn ein Streifen)
    px(-H + 2, TOP_H + 1, 2, 1, '#2f6a4a'); px(H - 4, TOP_H + 1, 2, 1, '#2f6a4a');
    px(-6, TOP_H + 1, 10, 1, '#46886a'); px(-3, TOP_H + 1, 4, 1, '#52967a'); // Lampenlicht auf dem Filz
    // Spieltisch-Lampe: grüner Schirm an einem Messing-Arm, der an der Wand hängt
    const ly = fy - (TOP_H + 2) * S - LAMP_UP;
    const q = (sx: number, sy: number, w: number, h: number, col: string) => { x.fillStyle = col; x.fillRect(cx + sx * S, ly - sy * S, w * S, h * S); };
    q(-3, 12, 6, 4, INK); q(-2, 11, 4, 2, '#8a6a3a'); q(-2, 11, 4, 1, '#c8a060'); q(1, 10, 1, 1, '#5e4628'); // Wandplatte
    q(-1, 9, 2, 4, INK); q(0, 8, 1, 3, '#c8a060');                               // Arm
    q(-4, 5, 8, 1, INK); q(-6, 4, 12, 4, INK);
    q(-3, 4, 6, 1, '#3a7a56'); q(-3, 4, 2, 1, '#5aaa7a');                         // Kappe mit Glanz
    q(-5, 3, 10, 2, '#2f6a4a'); q(-5, 3, 3, 2, '#4a9a6a'); q(-4, 3, 1, 1, '#6ab88a'); q(3, 3, 2, 2, '#1f4a34');
    q(-1, 3, 1, 2, '#28583e'); q(2, 3, 1, 2, '#22503a');                          // Rippen im Schirm
    q(-5, 1, 10, 1, '#c8a060'); q(-5, 1, 2, 1, '#e0c080'); q(3, 1, 2, 1, '#8a6a3a'); // Messing-Rand
    q(-2, 0, 4, 1, '#ffe0a0'); q(-1, 0, 2, 1, '#fff0c8');
    // Schatten unter dem Tisch
    x.fillStyle = 'rgba(10,6,16,0.35)'; x.fillRect(cx - (H + 1) * S, fy - 1 * S, (2 * H + 2) * S, S);
  }

  /** Becher, Würfel, Wurf-Anzeige je Bild. `cx`/`fy` in Welt-Koordinaten. */
  render(ctx: CanvasRenderingContext2D, cx: number, fy: number, t: number) {
    const top = fy - (TOP_H + 2) * S; // Oberkante der Platte (Würfel stehen darauf)
    // warmes Lampenlicht auf den Filz (auch ohne Würfel)
    glowPx(ctx, cx, top - LAMP_UP + 2, 34, 'warm', 0.55);
    if (!this.on()) return;
    const c = this.cur;
    const k = c ? c.t / c.secs : 1;
    // Becher: links auf dem Tisch; beim Wurf hoch, schütteln, dann kippen
    let bx = cx - 12 * S, by = top, tilt = 0;
    if (!c && this.stock() > 0 && !mayAutoPlay(this.g.s, 0, this.g.headless) && Math.floor(t * 1.2) % 3 === 0) bx += (Math.floor(t * 8) % 2 ? 1 : 0) * S;
    if (c && k < 0.3) { by -= Math.round(Math.min(1, k / 0.1) * 6) * S; bx += (Math.floor(c.t * 16) % 2 ? 1 : -1) * S; }
    else if (c && k < 0.45) { by -= 4 * S; tilt = 1; }
    this.drawCup(ctx, bx, by, tilt);
    // Würfel rechts vom Becher: rollen (wechselnde Augen, kleine Sprünge), bleiben einer nach dem anderen liegen
    const show = !c || k >= 0.3;
    const lit = this.res.t > 0 && (!c || c.paid);
    if (show) for (let i = 0; i < 3; i++) {
      const rolling = !!c && i >= c.landed;
      const slow = rolling && c!.landed === 2; // der letzte, wenn es spannend ist: langsamer
      const f = rolling ? 1 + (Math.floor(c!.t * (slow ? 6 : 14) + i * 3) % 6) : (c ? c.dice[i] : this.faces[i]);
      const hop = rolling ? Math.round(Math.abs(Math.sin(c!.t * (slow ? 9 : 18) + i)) * 2) * S : 0;
      const dx = cx - 6 * S + i * 8 * S + (rolling ? (Math.floor(c!.t * 10 + i) % 2) * S : 0);
      if (lit && this.hit[i]) glowPx(ctx, dx + 3 * S, top - 4 * S, 16, 'warm', 0.45 + 0.15 * Math.sin(t * 3));
      this.drawDie(ctx, dx, top - hop, f, (lit && this.hit[i]) || !!c?.gold);
    }
    this.shower.render(ctx);
    // Würfe warten auf dich: der Becher wackelt sacht (lange nur von Hand)
    // Drilling: warmer Schein (sanft, kein Blitz)
    if (this.glowT > 0) glowPx(ctx, cx + 4 * S, top - 8, 30, 'warm', Math.min(0.6, this.glowT * 0.3));
    // gespeicherte Würfe als Chips an der Zarge
    const n = this.stock();
    for (let i = 0; i < WURF_CAP; i++) {
      const lx = cx - (WURF_CAP - 1) * 3 + i * 6, ly = fy - (TOP_H - 1) * S + 1;
      ctx.fillStyle = INK; ctx.fillRect(lx - 2, ly - 1, 4, 4);
      ctx.fillStyle = i < n ? '#ffd166' : '#4a3a4a'; ctx.fillRect(lx - 1, ly, 2, 2);
    }
    // über dem Tisch: erst das Ergebnis (ein paar Sekunden), sonst die gespeicherten Würfe
    const label = this.res.t > 0 ? this.res.name : n > 0 && !c ? (n === 1 ? '1 Wurf' : `${n} Würfe`) : '';
    if (label) {
      const big = this.res.t > 0;
      ctx.font = `${big ? 7 : 6}px Silkscreen, monospace`; ctx.textAlign = 'center'; ctx.fillStyle = big ? this.res.col : '#ffd36a';
      ctx.globalAlpha = big ? Math.min(1, this.res.t) : 1;
      outlined(ctx, label, cx, top - 26 + (big ? -Math.round((4 - this.res.t) * 2) : Math.round(Math.sin(t * 1.5))));
      if (big && this.res.near) {
        ctx.font = '6px Silkscreen, monospace'; ctx.fillStyle = '#ffb070';
        outlined(ctx, this.res.near, cx, top - 14 + (big ? -Math.round((4 - this.res.t) * 2) : 0));
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    this.renderLadder(ctx, t);
  }

  /** Lederbecher (Sprite-Pixel 8 breit oben, 6 unten, 9 hoch), unten mittig bei (x, bottom). tilt = gekippt. */
  private drawCup(ctx: CanvasRenderingContext2D, x: number, bottom: number, tilt: number) {
    const p = (sx: number, sy: number, w: number, h: number, col: string) => { ctx.fillStyle = col; ctx.fillRect(x + sx * S, bottom - sy * S, w * S, h * S); };
    if (tilt) {
      // gekippt: liegt quer, Öffnung (dunkel) nach rechts
      p(-4, 7, 9, 7, INK);
      p(-4, 6, 7, 5, '#7a3a2a'); p(-4, 6, 7, 1, '#a05a3a'); p(-4, 2, 7, 1, '#5a2a1e');
      p(3, 6, 1, 5, '#c8a060'); p(4, 5, 1, 3, '#2a1210');
      return;
    }
    // Umriss (oben breiter, unten schmaler)
    p(-4, 10, 8, 7, INK); p(-3, 4, 6, 4, INK);
    // Lippe oben (Messing) mit Öffnung, Leder mit Licht links
    p(-3, 9, 6, 1, '#e0c080'); p(-2, 9, 4, 1, '#2a1210');
    p(-3, 8, 6, 1, '#c8a060');
    p(-3, 7, 6, 3, '#7a3a2a'); p(-2, 4, 4, 3, '#7a3a2a');
    p(-3, 7, 1, 3, '#a05a3a'); p(-2, 4, 1, 3, '#a05a3a');
    p(2, 7, 1, 3, '#5a2a1e'); p(1, 4, 1, 3, '#5a2a1e');
    // Naht und kleiner Stern; Runde 51 (Nahansicht): Mittelton im Leder, Steppstiche, Fuß-Band
    p(-2, 7, 1, 3, '#8e4632'); p(-1, 4, 1, 3, '#8e4632');
    p(-2, 5, 4, 1, '#c8a060'); p(-2, 5, 1, 1, '#e0c080'); p(1, 5, 1, 1, '#a07a40');
    p(-1, 8, 1, 1, '#5a2a1e'); p(1, 8, 1, 1, '#5a2a1e');
    p(0, 7, 1, 1, '#f0d890');
  }

  /** Würfel 7x7 (Sprite-Pixel) mit dunklem Rand, unten links bei (x, bottom). Augen auf 1/3/5, Licht oben links. */
  private drawDie(ctx: CanvasRenderingContext2D, x: number, bottom: number, face: number, lit = false) {
    const y0 = bottom - 7 * S;
    ctx.fillStyle = lit ? '#c8902a' : INK; ctx.fillRect(x - S, y0 - S, 9 * S, 8 * S);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x, y0, 7 * S, 7 * S);
    ctx.fillStyle = '#f6eed8'; ctx.fillRect(x, y0, 6 * S, S); ctx.fillRect(x, y0, S, 6 * S);
    ctx.fillStyle = '#c0ae90'; ctx.fillRect(x + 6 * S, y0 + S, S, 6 * S); ctx.fillRect(x + S, y0 + 6 * S, 6 * S, S);
    // Runde 51 (Nahansicht): weicher Mittelton zur Schattenseite (Elfenbein statt flacher Fläche)
    ctx.fillStyle = '#ddcfb0'; ctx.fillRect(x + 4 * S, y0 + 5 * S, 2 * S, S); ctx.fillRect(x + 5 * S, y0 + 3 * S, S, 2 * S);
    // abgerundete Ecken
    ctx.fillStyle = lit ? '#c8902a' : INK; for (const [ex, ey] of [[0, 0], [6, 0], [0, 6], [6, 6]]) ctx.fillRect(x + ex * S, y0 + ey * S, S, S);
    const g = pipGrid(face);
    ctx.fillStyle = face === 1 ? '#b0303e' : '#2a1a30';
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) if (g[r * 3 + q]) ctx.fillRect(x + (1 + q * 2) * S, y0 + (1 + r * 2) * S, S, S);
  }

  private openLadder(base: number) {
    const tb = this.g.boardHall?.stube?.tableAt?.();
    if (!tb) return;
    this.ladder = { base, rung: 0, wait: LADDER_WAIT, roll: 0, face: 1, x: tb.x, y: tb.y };
    if (!this.g.s.gamble.ladderBest) this.g.rewards?.toast({ text: 'Gewinn-Leiter', sub: 'Weiter: bei 4 bis 6 eine Stufe höher. Abrutschen kostet nur den Bonus, dein Pasch bleibt. Nehmen zahlt aus.', color: '#ffd166', life: 6 });
  }
  private updateLadder(dt: number) {
    if (this.ladderFx.t > 0) this.ladderFx.t -= dt;
    const L = this.ladder;
    if (!L) return;
    if (L.roll > 0) {
      L.roll -= dt;
      if (L.roll <= 0) {
        if (L.face >= LADDER_UP_MIN) {
          L.rung++; L.wait = LADDER_WAIT;
          sfx('win', 1 + L.rung * 0.12);
          if (L.rung >= LADDER.length - 1) this.ladderTake();
        } else {
          sfx('nearmiss');
          this.ladderFx = { t: 2.5, text: 'Abgerutscht! Dein Pasch bleibt', col: '#ffb070' };
          this.ladder = null;
          duckMusic(false);
        }
      }
      return;
    }
    L.wait -= dt;
    if (L.wait <= 0) this.ladderTake();
  }
  private ladderTake() {
    const L = this.ladder, g = this.g;
    if (!L) return;
    this.ladder = null;
    duckMusic(false);
    const bonus = ladderBonus(L.base, L.rung);
    if (bonus <= 0) return;
    g.addOre(bonus, L.x, L.y - 40, true);
    const G = g.s.gamble;
    G.ladderBest = Math.max(G.ladderBest || 0, L.rung);
    this.shower.burst(L.x, L.y - (TOP_H + 2) * S - 6, 6 + L.rung * 8, L.y - 2, 1.2);
    sfx(L.rung >= 3 ? 'epic' : 'win', 1.1);
    this.ladderFx = { t: 3, text: `Leiter ×${String(LADDER[L.rung]).replace('.', ',')}: +${oreTxt(bonus)}`, col: '#ffd166' };
  }
  /** Knöpfe der Leiter: Nehmen links, Weiter rechts (Welt-Koordinaten). */
  private ladderBoxes(): { take: number[]; up: number[]; row: number[] } | null {
    const L = this.ladder;
    if (!L) return null;
    // unter dem Boden der Stube (dunkler Fels, dort überdeckt nichts die Knöpfe)
    const y = L.y + 8, rowW = LADDER.length * 21;
    const x0 = L.x - rowW / 2;
    return { row: [x0, y, rowW, 11], take: [x0 - 42, y, 38, 11], up: [x0 + rowW + 4, y, 38, 11] };
  }
  ladderHit(x: number, y: number): 'take' | 'up' | null {
    const b = this.ladderBoxes();
    if (!b) return null;
    const inb = (r: number[]) => x >= r[0] - 2 && x <= r[0] + r[2] + 2 && y >= r[1] - 3 && y <= r[1] + r[3] + 3;
    return inb(b.take) ? 'take' : inb(b.up) ? 'up' : null;
  }
  private ladderClick(x: number, y: number): boolean {
    const L = this.ladder;
    if (!L) return false;
    const h = this.ladderHit(x, y);
    if (L.roll > 0) return true;
    if (h === 'take') this.ladderTake();
    else if (h === 'up') { L.roll = 0.9; L.face = 1 + Math.min(5, Math.floor(Math.random() * 6)); sfx('riser', 0.9); duckMusic(true); }
    return true;
  }
  private renderLadder(ctx: CanvasRenderingContext2D, t: number) {
    const L = this.ladder, b = this.ladderBoxes();
    if (this.ladderFx.t > 0 && !L) {
      const tb = this.g.boardHall?.stube?.tableAt?.();
      if (tb) {
        ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = this.ladderFx.col;
        ctx.globalAlpha = Math.min(1, this.ladderFx.t);
        outlined(ctx, this.ladderFx.text, tb.x, tb.y + 16 - Math.round((3 - this.ladderFx.t) * 2));
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
    }
    if (!L || !b) return;
    const box = (r: number[], fill: string, edge = INK) => {
      ctx.fillStyle = edge; ctx.fillRect(r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2);
      ctx.fillStyle = fill; ctx.fillRect(r[0], r[1], r[2], r[3]);
    };
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center';
    // Stufen: erreichte golden, aktuelle hell mit warmem Schein, kommende dunkel
    for (let i = 0; i < LADDER.length; i++) {
      const r = [b.row[0] + i * 21, b.row[1], 19, 11];
      const cur = i === L.rung, done = i < L.rung;
      if (cur) glowPx(ctx, r[0] + 9, r[1] + 5, 14, 'warm', 0.5 + 0.1 * Math.sin(t * 2));
      box(r, cur ? '#ffd166' : done ? '#8a6a2a' : '#2e2238', cur ? '#c8902a' : INK);
      ctx.fillStyle = cur ? '#1a1020' : done ? '#f2e2b0' : '#b8a0c8';
      ctx.fillText(`×${String(LADDER[i]).replace('.', ',')}`, r[0] + 10, r[1] + 9);
    }
    // Nehmen (sicher) und Weiter (Würfel)
    box(b.take, '#2a4a3a', '#1a1020');
    ctx.fillStyle = '#9dffc8'; ctx.fillText('Nehmen', b.take[0] + b.take[2] / 2, b.take[1] + 9);
    if (L.roll > 0) {
      const f = 1 + (Math.floor(L.roll * 12) % 6);
      this.drawDie(ctx, b.up[0] + b.up[2] / 2 - 3 * S, b.up[1] + 13, L.roll < 0.25 ? L.face : f, true);
    } else {
      box(b.up, '#4a3220', '#c8902a');
      ctx.fillStyle = '#ffd166'; ctx.fillText('Weiter', b.up[0] + b.up[2] / 2, b.up[1] + 9);
    }
    // Wartezeit als feine Leiste unter der Reihe
    const w = Math.round(b.row[2] * Math.max(0, L.wait) / LADDER_WAIT);
    ctx.fillStyle = '#c8902a'; ctx.fillRect(b.row[0], b.row[1] + 13, w, 1);
    ctx.textAlign = 'left';
  }

  /** Klick auf den Tisch: würfeln oder sagen, wann der nächste Wurf kommt. */
  click(x: number, y: number) {
    if (this.ladderClick(x, y)) return;
    if (this.start(true)) return;
    if (this.cur) return;
    const sec = this.nextIn();
    const txt = sec < 0 ? 'Würfelbecher' : `Nächster Wurf in ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    this.g.float(x, y - 20, txt, '#e0c8a0', 8);
  }
}
