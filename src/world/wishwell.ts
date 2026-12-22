// Runde 47: Wunschbrunnen im Dorf. Regeln und Zahlen: data/wishwell.ts. Hier: aufladen, wünschen, auszahlen, zeichnen.
import { oreTxt } from '../coins';
import { packCost } from '../data/cards';
import { TOWN_SPEED } from '../data/village';
import { GOLD_WISH, idleWish, WISH_CAP, wishMin, WISHES, wishPrize, type WishKind, type WishPrize } from '../data/wishwell';
import { isUnlocked } from '../data/unlocks';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { GROUND_Y } from './field';
import type { Game } from './game';
import { glow } from './glow';
import type { InfoButton } from './village';

const rnd = Math.random;
/** Münze fliegt so lange, dann steigt der Wunsch auf (s). */
const COIN_T = 1.1, RISE_T = 1.8;

export class WishWell {
  /** laufender Wunsch: Zeit, Art, selbst gewünscht, golden */
  private fx: { t: number; k: WishKind; manual: boolean; gold: boolean; text: string } | null = null;
  constructor(private g: Game) {}

  private get T() { return this.g.s.village; }
  private L(id: string) { return this.g.s.upgrades[id] || 0; }
  /** Ein Wunsch läuft noch. */
  get busy() { return !!this.fx; }
  built() { return this.L('wishwell') > 0; }
  stock() { return this.T.wishN || 0; }
  everySec() { return wishMin(this.L('wishwell')) * 60 / (1 + TOWN_SPEED * this.L('townhall')); }
  /** Sekunden bis zum nächsten Wunsch (−1 = Brunnen voll). */
  nextIn() { return this.stock() >= WISH_CAP ? -1 : Math.max(0, this.everySec() - (this.T.wish || 0)); }

  update(dt: number) {
    if (!this.built()) return;
    const T = this.T, every = this.everySec();
    if (!T.wishInit) { T.wishInit = 1; T.wishN = Math.max(1, T.wishN || 0); } // frisch gebaut: gleich ein Wunsch
    T.wish = (T.wish || 0) + dt;
    while (T.wish >= every) {
      T.wish -= every;
      // voll und niemand klickt: ein Bewohner wünscht, der neue Wunsch rückt nach
      if ((T.wishN || 0) >= WISH_CAP) this.make(idleWish(this.g.s.home?.wish, T.wishes || 0), false);
      T.wishN = Math.min(WISH_CAP, (T.wishN || 0) + 1);
    }
    const f = this.fx;
    if (!f) return;
    const before = f.t;
    f.t += dt;
    if (before < COIN_T && f.t >= COIN_T) this.g.runde.zaehl(() => this.pay());
    if (f.t >= COIN_T + RISE_T) this.fx = null;
  }

  /** Wunsch einlösen. false = keiner da oder es läuft noch einer. */
  make(k: WishKind, manual: boolean): boolean {
    const T = this.T;
    if (!this.built() || (T.wishN || 0) <= 0) return false;
    if (this.fx) { if (manual || this.fx.t < COIN_T) return false; this.fx = null; }
    T.wishN = (T.wishN || 0) - 1;
    T.wishes = (T.wishes || 0) + 1;
    if (manual) { (this.g.s.home ??= {}).wish = k; sfx('coin', 1.1); }
    this.fx = { t: 0, k, manual, gold: rnd() < GOLD_WISH, text: '' };
    if (this.g.headless) { this.pay(); this.fx = null; }
    return true;
  }

  /** Was ein eigener Wunsch gerade bringt, als kurzer Text. */
  label(k: WishKind): string { return this.text(wishPrize(k, this.L('wishwell'), true)); }
  private shardsOf(frac: number) { const s = this.g.s; return Math.max(1, Math.round(packCost(s.packsOpened + s.packs, this.g.st.packDiscount) * frac)); }
  private oreOf(sec: number) { return Math.max(50, Math.max(1, this.g.s.oreRate) * sec); }
  private text(p: WishPrize): string {
    if (p.oreSec) return `+${oreTxt(this.oreOf(p.oreSec))}`;
    if (p.balls) return `${fmt(p.balls)} Kugeln`;
    if (p.packFrac) return oreTxt(this.shardsOf(p.packFrac), 'Splitter');
    return `${fmt(p.rushSec || 0)} s doppeltes Tempo`;
  }

  private pay() {
    const f = this.fx, g = this.g;
    if (!f) return;
    const p = wishPrize(f.k, this.L('wishwell'), f.manual, f.gold), x = this.x(), y = GROUND_Y - 20;
    f.text = this.text(p);
    if (p.oreSec) g.addOre(this.oreOf(p.oreSec), x, y, true);
    if (p.balls) g.rainBalls(p.balls, Math.max(1, g.px.avgBall) * p.balls);
    // Anteil am Pack-Preis wie angezeigt: die Splitter-Boni sind hier herausgerechnet (nur die Zeit bremst)
    if (p.packFrac) g.addShards(this.shardsOf(p.packFrac) / Math.max(1e-9, g.st.shardMult * g.rewards.shardMult()), x, y);
    if (p.rushSec) g.village.rush(Math.max(p.rushSec, g.village.rushT));
    if (g.headless) return;
    const def = WISHES.find(w => w.id === f.k)!;
    g.village.burst(x, -16, f.gold ? 30 : f.manual ? 16 : 6);
    g.float(x, GROUND_Y - 46, f.gold ? `Goldener Wunsch! ${f.text}` : f.text, f.gold ? '#ffd166' : def.color, f.gold ? 10 : f.manual ? 9 : 7);
    if (f.manual) sfx(f.gold ? 'legendary' : 'chime', 1.1);
  }

  private x() { return this.g.village.props.find(p => p.kind === 'wishwell')?.x ?? 0; }

  /** Zeilen und Knöpfe für die Info-Blase. */
  info(): { lines: string[]; buttons: InfoButton[] } {
    const n = this.stock();
    const lines = [n > 0 ? `${n === 1 ? 'Ein Wunsch ist' : `${n} Wünsche sind`} bereit. Was wünschst du dir?` : 'Der Brunnen sammelt gerade Mondlicht.'];
    const last = WISHES.find(w => w.id === this.g.s.home?.wish);
    if (n <= 0) lines.push(last ? `Bist du weg, wünscht ein Bewohner ${last.name} (halb so viel).` : 'Bist du weg, wünscht ein Bewohner (halb so viel).');
    const buttons: InfoButton[] = n > 0 && !this.fx ? WISHES.filter(w => w.id !== 'splitter' || isUnlocked(this.g.s, 'packs'))
      .map(w => ({ label: this.label(w.id), act: () => { this.make(w.id, true); } })) : [];
    return { lines, buttons };
  }

  /** Vor dem Brunnen gezeichnet, Boden = y 0: Münze, Leuchten im Wasser, aufsteigender Wunsch, Münz-Blase bei „bereit“. */
  draw(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    if (!this.built()) return;
    const x = Math.round(this.x()), t = this.g.time, f = this.fx;
    if (x < x0 - 30 || x > x1 + 30) return;
    const n = this.stock();
    if (n > 0 || f) {
      // Mondlicht steigt ruhig aus dem Wasser
      glow(ctx, x, -11, 15, '140,215,255', 0.3 + 0.06 * Math.sin(t * 0.9));
      for (let i = 0; i < 5; i++) {
        const q = (t * 0.16 + i * 0.2) % 1;
        ctx.globalAlpha = 0.75 * Math.sin(q * Math.PI); ctx.fillStyle = i % 2 ? '#c8f0ff' : '#8ad0ff';
        ctx.fillRect(x - 6 + ((i * 5) % 13), Math.round(-11 - q * 17), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (n > 0 && !f) {
      const wp = this.g.village.props.find(p => p.kind === 'wishwell'); // Runde 52b: Höhe je Bild-Stufe
      const y = (wp ? this.g.village.topY(wp) + 6 : -50) + Math.round(Math.sin(t * 1.4));
      ctx.fillStyle = '#1d1530'; ctx.fillRect(x - 7, y - 1, 15, 12); ctx.fillRect(x - 1, y + 11, 3, 1); ctx.fillRect(x, y + 12, 1, 1);
      ctx.fillStyle = '#8ad0ff'; ctx.fillRect(x - 6, y, 13, 10); ctx.fillRect(x, y + 10, 1, 1);
      ctx.fillStyle = '#16244a'; ctx.fillRect(x - 5, y + 1, 11, 8);
      coin(ctx, x, y + 5);
    }
    if (!f) return;
    if (f.t < COIN_T) {
      const q = f.t / COIN_T, side = f.manual ? -1 : 1;
      coin(ctx, Math.round(x + side * 34 * (1 - q)), Math.round(-8 - Math.sin(q * Math.PI) * 38 - 3 * q));
    } else {
      const q = Math.min(1, (f.t - COIN_T) / RISE_T), y = Math.round(-14 - 26 * (1 - (1 - q) ** 2));
      const a = Math.min(1, (1 - q) * 4);
      glow(ctx, x, y, f.gold ? 26 : 18, f.gold ? '255,214,110' : '160,220,255', 0.55 * a);
      ctx.globalAlpha = a;
      icon(ctx, f.k, x, y);
      ctx.globalAlpha = 1;
    }
  }
}

const rows = (ctx: CanvasRenderingContext2D, art: string[], pal: Record<string, string>, x: number, y: number) =>
  art.forEach((r, j) => [...r].forEach((c, i) => { if (pal[c]) { ctx.fillStyle = pal[c]; ctx.fillRect(x - (r.length >> 1) + i, y - (art.length >> 1) + j, 1, 1); } }));
const COIN = ['.kkkk.', 'kbccak', 'kcaabk', 'kcaabk', 'kbbaak', '.kkkk.'];
const coin = (ctx: CanvasRenderingContext2D, x: number, y: number) => rows(ctx, COIN, { k: '#5a3410', a: '#d8922c', b: '#ffcf4d', c: '#fff0a8' }, x, y);
const ICONS: Record<WishKind, string[]> = {
  erz: ['...kkkk...', '..kccbbk..', '.kcbbbbak.', 'kcbbkbbbak', 'kbbbbbkaak', 'kbbkbbbaak', '.kaaaaaak.', '..kkkkkk..'],
  kugeln: ['..kkkk....', '.kccbbk...', 'kccbbbak..', 'kcbbbbakk.', 'kbbbbaakbk', '.kbbaakbbk', '..kkkkbbak', '......kkk.'],
  splitter: ['....kk....', '...kcbk...', '...kcbk...', '.kkcbbkk..', 'kcbkbakcbk', 'kcbkbakbak', '.kbkbakak.', '..kkkkkk..'],
  tempo: ['.....kkk..', '....kcbk..', '...kcbk...', '..kcbbkkk.', '..kkkbbak.', '....kbak..', '...kbak...', '...kkk....'],
};
const SHADE: Record<WishKind, [string, string, string]> = {
  erz: ['#a8661e', '#e8ac3c', '#fff0a8'], kugeln: ['#2c62b4', '#62b4f0', '#d4f2ff'], splitter: ['#a03a86', '#f07cc4', '#ffd6f0'], tempo: ['#c8782a', '#ffcf5a', '#fff4c0'],
};
function icon(ctx: CanvasRenderingContext2D, k: WishKind, x: number, y: number) {
  const [a, b, c] = SHADE[k];
  rows(ctx, ICONS[k], { k: '#1d1226', a, b, c }, x, y);
}
