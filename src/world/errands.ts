// Dorfbrett: Bitten der Dorfbewohner (Welt-Teil). Regeln und Zahlen in data/errands.ts und data/daily.ts.
// Hier: einmal pro Sekunde abhaken/verteilen, Geschenke und Dorfkisten auszahlen, Freude zeigen, Sprechblasen malen.
// Läuft nur mit Grafik (nicht im Bot): Bot und Balancing bleiben gleich.
import { oreTxt } from '../coins';
import {
  boardOn, dropErrand, errandOf, errandOreSecs, errandProg, errandText, ERRAND_KINDS, HEART_GEMS, HEART_NAMES, heartRow, heartsOf, ICON, MAX_HEARTS,
  stepErrands, takeErrand, VILLAGE_V, type Errand,
} from '../data/errands';
import { TITLE_BY_ID } from '../data/cosmetics';
import { CRATE_ORE_SECS, CRATE_TICKETS, crateGifts, fillCrate, openCrate, refreshDaily, type CrateGift } from '../data/daily';
import { isUnlocked } from '../data/unlocks';
import { villagerName, WISH_BUILDINGS } from '../data/villagers';
import { sfx } from '../sfx';
import { GROUND_Y } from './field';
import type { Village, Villager } from './village';
import type { VillageLife } from './villagelife';

const HEART_C = '#ff8ac8';

export class Errands {
  private t = 0;
  /** kurze Freude nach einer erfüllten Bitte: Bewohner-Nummer -> Rest-Sekunden (Herz-Blase) */
  private joy = new Map<number, number>();
  constructor(private v: Village, private life: VillageLife) {}
  private get g() { return this.v.game; }

  /** Bitte eines Bewohners (oder undefined) */
  of(p: Villager): Errand | undefined { return p.courier ? undefined : errandOf(this.g.s, p.id); }
  text(e: Errand): string { return errandText(e, e.target ? WISH_BUILDINGS[e.target] : undefined); }
  hearts(p: Villager): number { return p.id === undefined ? 0 : heartsOf(this.g.s.errands, p.id); }
  heartLine(p: Villager): string { const h = this.hearts(p); return `${heartRow(h)} ${HEART_NAMES[h]}`; }

  /** Name des Bittenden (auch wenn er gerade nicht da ist) */
  nameFor(e: Errand): string { return e.v === VILLAGE_V ? 'Das Dorf' : villagerName(this.g.s.nameSeed || 0, e.v); }
  private who(e: Errand): Villager | undefined { return e.v === VILLAGE_V ? undefined : this.v.villagers.find(p => !p.courier && p.id === e.v); }
  /** Dank in Erz: von Hand abgeholt mehr als von selbst */
  oreFor(e: Errand, hand: boolean): number {
    const h = e.v === VILLAGE_V ? 0 : heartsOf(this.g.s.errands, e.v);
    return Math.max(hand ? 80 : 50, (this.g.s.oreRate || 0) * errandOreSecs(h, hand));
  }

  update(dt: number) {
    for (const [k, r] of this.joy) { if (r - dt <= 0) this.joy.delete(k); else this.joy.set(k, r - dt); }
    if (this.g.headless) return;
    this.t += dt;
    if (this.t < 1) return;
    this.t = Math.min(1, this.t - 1);
    const s = this.g.s, board = boardOn(s);
    const all = this.v.villagers.filter(p => !p.courier && p.id !== undefined);
    const awake = all.filter(p => !p.asleep && p.inside <= 0);
    // am Brett dürfen auch Schlafende etwas aushängen, vorher fragt nur, wer wach ist
    const ask = awake.length || !board ? awake : all;
    const fresh = board && refreshDaily(s);
    const evs = stepErrands(s, all.length >= 3 || board ? ask.map(p => p.id!) : [], id => {
      const p = all.find(q => q.id === id), w = p && this.life.wish(p);
      return w?.id ?? null;
    }, String(s.nameSeed || 0), fresh);
    for (const ev of evs) {
      const p = this.who(ev.errand), here = p && !p.asleep && p.inside <= 0;
      if (ev.kind === 'new') {
        if (here && !fresh) this.g.float(p.x, GROUND_Y - 24, `${this.nameFor(ev.errand)} hat eine Bitte`, '#ffe9c8', 6);
      } else if (ev.kind === 'ready') {
        if (here) { this.life.cheer(p, 'Für dich!'); sfx('win', 1.1); }
      } else if (ev.kind === 'late') this.collect(ev.errand, false);
      else if (here) this.g.float(p.x, GROUND_Y - 22, 'Ach, schon gut!', '#c8b8e0', 5);
    }
  }

  /** Klick auf einen Bewohner mit Geschenk: annehmen (true = Klick verbraucht). */
  click(p: Villager): boolean {
    const e = this.of(p);
    return e?.ready !== undefined && this.collect(e, true);
  }

  /** Geschenk annehmen: Erz, Freundschaft und ein Platz mehr in der Dorfkiste. */
  collect(e: Errand, hand: boolean): boolean {
    const s = this.g.s, ore = this.oreFor(e, hand), got = takeErrand(s, e);
    if (!got) return false;
    const p = this.who(e), name = this.nameFor(e), up = got.after > got.before;
    const x = p ? p.x : (this.g.field.shaftX0 + this.g.field.shaftX1) / 2;
    this.g.addOre(ore, x, GROUND_Y - 20, true);
    const parts = [oreTxt(ore)];
    if (up) {
      parts.push(`Freundschaft ${heartRow(got.after)}`);
      if (isUnlocked(s, 'erfolge')) { s.gems = (s.gems || 0) + HEART_GEMS; s.gemsTotal = (s.gemsTotal || 0) + HEART_GEMS; parts.push(`+${HEART_GEMS} Gems`); }
      if (got.after >= MAX_HEARTS && isUnlocked(s, 'packs')) { s.packs += 1; this.g.emitPack(); parts.push('1 Booster-Pack'); }
    }
    if (p) {
      this.life.cheer(p, up ? `Danke! ${heartRow(got.after)}` : 'Danke dir!');
      this.hearts3(p.x, up ? 6 : 3);
      this.joy.set(e.v, 6);
    }
    if (hand) {
      if (p) this.g.sparkle(p.x, GROUND_Y - 14, up ? 14 : 8);
      sfx(up ? 'relic' : 'coin', 1.1);
    }
    // ein kleiner Dank geht still in den Verlauf, ein neues Herz darf man sehen
    this.g.rewards.toast({ text: up ? `${name} mag dich!` : `${name} sagt danke`, sub: parts.join(' · '), color: HEART_C, icon: 'feat', quiet: !up });
    if (boardOn(s)) {
      const c = fillCrate(s);
      if (c === 'full') this.g.rewards.toast({ text: 'Dorfkiste ist voll!', sub: 'Am Dorfbrett öffnen: 1 von 3 aussuchen', color: '#ffe066', icon: 'feat' });
      else if (c === 'over') this.crate(crateGifts(s).includes('pack') ? 'pack' : 'ore', false);
    }
    return true;
  }

  /** Was eine Wahl in der Dorfkiste wert ist (Text) */
  crateText(c: CrateGift): string {
    return c === 'ore' ? oreTxt(Math.max(100, (this.g.s.oreRate || 0) * CRATE_ORE_SECS)) : c === 'pack' ? '1 Booster-Pack' : `${CRATE_TICKETS} Rubbellose`;
  }
  /** Dorfkiste öffnen (hand = selbst ausgesucht, sonst öffnet das Dorf eine überzählige). */
  crate(c: CrateGift, hand: boolean): boolean {
    const s = this.g.s, txt = this.crateText(c), got = openCrate(s, hand);
    if (!got) return false;
    const [x, y] = this.g.toWorld(this.g.viewW / 2, this.g.viewH / 2);
    if (c === 'ore') this.g.addOre(Math.max(100, (s.oreRate || 0) * CRATE_ORE_SECS), x, y, true);
    else if (c === 'pack') { s.packs += 1; this.g.emitPack(); }
    else this.g.luck.addTicket(CRATE_TICKETS);
    const parts = [txt];
    if (got.gems) parts.push(`+${got.gems} Gems`);
    for (const t of got.titles) parts.push(`neuer Titel: ${TITLE_BY_ID[t]?.name ?? t}`);
    this.g.rewards.toast({ text: 'Dorfkiste geöffnet', sub: parts.join(' · '), color: '#ffe066', icon: 'feat', quiet: !hand && !got.titles.length });
    if (hand) { this.g.confetti(x, y, 40); sfx('epic'); }
    return true;
  }

  /** Bitte ablehnen: keine Strafe, der Bewohner nimmt es gelassen. */
  decline(p: Villager) {
    if (p.id === undefined || !dropErrand(this.g.s, p.id)) return;
    this.g.float(p.x, GROUND_Y - 22, 'Kein Problem!', '#ffe9c8', 6);
  }

  /** Herzchen steigen auf */
  private hearts3(x: number, n: number) {
    for (let k = 0; k < n; k++) this.v.parts.push({ x: x + (k - n / 2) * 2, y: -14, vx: (k - n / 2) * 3, vy: -14 - (k % 3) * 5, life: 1.6, max: 1.6, kind: 'heart', c: HEART_C });
  }

  /** Karte: Zeilen zur Bitte und Freundschaft */
  cardLines(p: Villager): string[] {
    const out: string[] = [];
    const e = this.of(p);
    if (e?.ready !== undefined) out.push('Hält ein Geschenk für dich bereit!');
    else if (e) {
      const prog = e.goal > 1 ? ` (${Math.min(e.goal, Math.floor(errandProg(this.g.s, e)))} / ${e.goal})` : '';
      out.push(`Bitte: ${this.text(e)}${prog}`);
      out.push(`Dank: ${oreTxt(this.oreFor(e, true))}`);
    }
    out.push(`Freundschaft: ${this.heartLine(p)}`);
    return out;
  }

  /**
   * Sprechblasen über Bewohnern mit Bitte (Bild der Bitte + kleiner Balken) und Herz-Blase nach dem Dank.
   * Kein Blinken: die Blase schwebt nur sanft.
   */
  draw(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const s = this.g.s, t = this.g.time;
    if (!s.errands.list.length && !this.joy.size) return;
    for (const p of this.v.villagers) {
      if (p.courier || p.id === undefined || p.inside > 0 || p.x < x0 - 12 || p.x > x1 + 12) continue;
      const e = errandOf(s, p.id), joy = this.joy.get(p.id);
      if (!e && !joy) continue;
      const lift = this.life.lift(p);
      const x = Math.round(p.x), y = -30 - lift + Math.round(Math.sin(t * 1.6 + p.id) * 1);
      if (e) {
        if (e.ready !== undefined) { bubble(ctx, x, y, ICON.gift, p.asleep ? 0.55 : 1, -1); continue; }
        const f = e.goal > 0 ? Math.min(1, errandProg(s, e) / e.goal) : 0;
        bubble(ctx, x, y, ERRAND_KINDS[e.kind].icon, p.asleep ? 0.55 : 1, f);
      } else if (joy) bubble(ctx, x, y - Math.round((6 - joy) * 1.5), ICON.heart, Math.min(1, joy / 1.5), -1);
    }
  }
}

/** Bild einer Bitte (oder das Geschenk) für das Dorfbrett-Fenster. */
export function errandCanvas(e: Errand, k = 3): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 15; c.height = 14;
  c.style.width = 15 * k + 'px'; c.style.height = 14 * k + 'px';
  bubble(c.getContext('2d')!, 7, 1, e.ready !== undefined ? ICON.gift : ERRAND_KINDS[e.kind].icon, 1, -1);
  return c;
}

/** Blase 13×11 mit goldenem Rand, Bild in der Mitte, Fortschritts-Balken unten (f < 0 = ohne). */
function bubble(ctx: CanvasRenderingContext2D, x: number, y: number, icon: number, a: number, f: number) {
  ctx.globalAlpha = a;
  // Rand und Spitze
  ctx.fillStyle = '#1d1530';
  ctx.fillRect(x - 7, y - 1, 15, 12); ctx.fillRect(x - 1, y + 11, 3, 1); ctx.fillRect(x, y + 12, 1, 1);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x - 6, y, 13, 10); ctx.fillRect(x, y + 10, 1, 1);
  ctx.fillStyle = '#fff6e4';
  ctx.fillRect(x - 5, y + 1, 11, 8);
  const P = (dx: number, dy: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x + dx, y + 2 + dy, 1, 1); };
  const R = (pts: number[][], c: string) => { for (const [dx, dy] of pts) P(dx, dy, c); };
  switch (icon) {
    case ICON.stone: R([[-1, 1], [0, 1], [1, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3]], '#8a7a9a'); R([[-1, 2], [0, 1]], '#b8a8c8'); break;
    case ICON.ball: R([[-1, 0], [0, 0], [1, 0], [-2, 1], [2, 1], [-2, 2], [2, 2], [-2, 3], [2, 3], [-1, 4], [0, 4], [1, 4]], '#3a7ad0'); R([[-1, 1], [0, 1], [1, 1], [-1, 2], [0, 2], [1, 2], [-1, 3], [0, 3], [1, 3]], '#6ad0ff'); P(-1, 1, '#ffffff'); break;
    case ICON.coin: R([[-1, 0], [0, 0], [1, 0], [-2, 1], [2, 1], [-2, 2], [2, 2], [-2, 3], [2, 3], [-1, 4], [0, 4], [1, 4]], '#c07a1a'); R([[-1, 1], [0, 1], [1, 1], [-1, 2], [1, 2], [-1, 3], [0, 3], [1, 3]], '#ffd04d'); P(0, 2, '#fff3a8'); break;
    case ICON.pick: R([[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-3, 1], [3, 1]], '#9aa8c0'); R([[0, 1], [0, 2], [0, 3], [0, 4]], '#a0622a'); break;
    case ICON.sword: R([[2, 0], [1, 1], [0, 2]], '#d8e0f0'); R([[-1, 2], [0, 3], [1, 3]], '#c8a050'); P(-1, 4, '#8a5a2a'); break;
    case ICON.paw: R([[-2, 0], [0, -0], [2, 0]], '#a0602a'); R([[-1, 2], [0, 2], [1, 2], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3], [-1, 4], [0, 4], [1, 4]], '#a0602a'); break;
    case ICON.cage: R([[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-2, 4], [-1, 4], [0, 4], [1, 4], [2, 4], [-2, 1], [-2, 2], [-2, 3], [0, 1], [0, 3], [2, 1], [2, 2], [2, 3]], '#7a6a5a'); P(0, 2, '#ff9a4a'); break;
    case ICON.pack: R([[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-2, 4], [-1, 4], [0, 4], [1, 4], [2, 4], [-2, 1], [-2, 2], [-2, 3], [2, 1], [2, 2], [2, 3]], '#b05ad0'); R([[-1, 1], [0, 1], [1, 1], [-1, 2], [1, 2], [-1, 3], [0, 3], [1, 3]], '#e8a8ff'); P(0, 2, '#ffe066'); break;
    case ICON.house: R([[0, 0], [-1, 1], [1, 1], [-2, 2], [2, 2]], '#c04a3a'); R([[-1, 2], [0, 1], [1, 2], [0, 2]], '#e06a4a'); R([[-2, 3], [-1, 3], [1, 3], [2, 3], [-2, 4], [-1, 4], [1, 4], [2, 4]], '#e8c890'); R([[0, 3], [0, 4]], '#6a4a2a'); break;
    case ICON.ticket: R([[-3, 1], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [-3, 4], [-2, 4], [-1, 4], [0, 4], [1, 4], [2, 4], [3, 4], [-3, 2], [3, 3]], '#2a8a7a'); R([[-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3]], '#7dffd0'); P(0, 2, '#ffd04d'); P(0, 3, '#ffd04d'); break;
    case ICON.gift: R([[-1, -1], [1, -1], [-2, 0], [0, 0], [2, 0]], '#ffb02a'); R([[-3, 1], [-2, 1], [-1, 1], [1, 1], [2, 1], [3, 1]], '#ff7a9a'); R([[-3, 2], [-2, 2], [-1, 2], [1, 2], [2, 2], [3, 2], [-3, 3], [-2, 3], [-1, 3], [1, 3], [2, 3], [3, 3], [-3, 4], [-2, 4], [-1, 4], [1, 4], [2, 4], [3, 4]], '#c0406a'); R([[0, 1], [0, 2], [0, 3], [0, 4]], '#ffd04d'); break;
    case ICON.heart: R([[-2, 0], [-1, 0], [1, 0], [2, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [1, 2], [0, 3]], HEART_C); P(-1, 0, '#ffd0e8'); break;
  }
  if (f >= 0) {
    ctx.fillStyle = '#d8c8a8'; ctx.fillRect(x - 4, y + 7, 9, 1);
    ctx.fillStyle = '#5ac87a'; ctx.fillRect(x - 4, y + 7, Math.round(9 * f), 1);
  }
  ctx.globalAlpha = 1;
}
