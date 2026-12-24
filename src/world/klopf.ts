// Schlanke Fassung: weiche Stelle. Ab und zu zeigt sich im Gestein ein goldener Riss; ein Klick darauf macht das ganze Gestein
// bis zur nächsten Decke ein Stück weicher (Vorarbeit, Zahlen in data/schlank.ts). Der Handgriff für alle, die an einer Wand davorsitzen.
// Von selbst passiert nichts, es geht auch nichts verloren: die Stelle wartet, bis man sie trifft oder der Block bricht.
import { bankOffen, deckenDurch, klopfen, KLOPF_PAUSE, klopfPause, klopfSek, SLIM } from '../data/schlank';
import { sfx } from '../sfx';
import { withOutline } from './dorfplatz';
import { BLOCK, type Field } from './field';
import { glow } from './glow';
import { outlined } from './label';
import { drawPixelRing } from './pixelfx';
import type { Game } from './game';

export const KLOPF_COL = '#ffcf6a';
/** Riss: offene Spalte voller Gold. o = Gold, g = dunkles Gold, h = hell, w = Kern */
const RISS = withOutline([
  '............o...',
  '...........oh...',
  '...........h....',
  '..........oh....',
  '.........oh.....',
  '.........hho....',
  '..........hw....',
  '.o.......ohw....',
  '..go.....hwh....',
  '...gho..ohwo....',
  '.....hhohwh.....',
  '......ohwwo.....',
  '.......hwh......',
  '......ohwhog....',
  '......hwh..hoo..',
  '.....ohwo....go.',
  '.....hwh........',
  '......hho.......',
  '.......hh.......',
  '......oh........',
  '.....go.........',
  '.....g..........',
]);
/** Kleiner Hammer, erhoben und beim Klopfen: s = Stahl, l = Licht, d = Schatten, b/c = Stiel */
const HAMMER = [withOutline([
  '..lls......',
  '.lsssd.....',
  'lsssdd.....',
  '.ssdd.b....',
  '..dd.bcb...',
  '......bcb..',
  '.......bcb.',
  '........bc.',
]), withOutline([
  '.lss........',
  '.lsd........',
  '.ssdbbbbbbb.',
  '.ssdccccccc.',
  '.ssd........',
  '.sdd........',
])];
const FARBE: Record<string, string> = { o: '#d99a3c', g: '#8a5a2a', h: '#ffcf6a', w: '#fff2c8', s: '#8f8aa8', l: '#d6d0e0', d: '#5a5474', b: '#a8713f', c: '#7a4a2c' };
const bilder = new Map<string[], HTMLCanvasElement>();
function ausRaster(r: string[]): HTMLCanvasElement {
  let b = bilder.get(r);
  if (b) return b;
  b = document.createElement('canvas'); b.width = Math.max(...r.map(z => z.length)); b.height = r.length;
  const c = b.getContext('2d')!;
  r.forEach((z, y) => [...z].forEach((v, x) => { if (v === '.' || v === ' ') return; c.fillStyle = FARBE[v] ?? '#120c1c'; c.fillRect(x, y, 1, 1); }));
  bilder.set(r, b);
  return b;
}

export class Klopfstelle {
  /** Zelle der Stelle, -1 = gerade keine */
  zelle = -1;
  private t = KLOPF_PAUSE - 60; // die erste kommt bald
  /** nach einer Pause: so viele kommen direkt hintereinander */
  private vorrat = 0;
  private feld: Field | null = null;
  private maus = false;
  constructor(private g: Game) {}

  update(dt: number) {
    if (!SLIM) return;
    const g = this.g, f = g.field;
    if (f !== this.feld) { this.feld = f; this.zelle = -1; }
    if (!bankOffen(g.s) || f.appear < 1) return;
    const pause = klopfPause(g.s.run.bank);
    this.t = Math.min(pause, this.t + dt);
    if (pause === Infinity) { this.zelle = -1; return; }
    if (this.zelle >= 0 && f.isAlive(this.zelle) && !f.isLocked(this.zelle)) return;
    this.zelle = -1;
    if (this.t >= pause) this.zelle = this.platz();
  }
  warten(n: number) { this.vorrat = Math.max(this.vorrat, n); if (n > 0) this.t = klopfPause(this.g.s.run.bank); }
  /** Kamera zur Stelle (Knopf im Fenster „Während du weg warst“). */
  hin() {
    if (this.zelle < 0) this.zelle = this.platz();
    if (this.zelle < 0) return;
    const [x, y] = this.g.field.center(this.zelle);
    this.g.focusRect([x - 130, y - 75, x + 130, y + 75]);
  }
  /** Der zäheste freie Block, am liebsten dort, wo man gerade hinschaut. */
  private platz(): number {
    const g = this.g, f = g.field;
    let best = -1, wert = -1;
    for (const i of g.exposed()) {
      if (!f.isAlive(i) || f.solid[i] || f.isLocked(i) || f.special[i] || g.fog?.hidden(i)) continue;
      const [x, y] = f.center(i);
      const w = Math.log(1 + f.effHp(i)) + (f.decke(i) >= 0 ? 4 : 0) + (!g.headless && g.inView(x, y, -BLOCK) ? 30 : 0) - Math.abs(x - f.left - f.width / 2) / f.width;
      if (w > wert) { wert = w; best = i; }
    }
    return best;
  }
  /** Stelle treffen (Klick oder Bot). */
  triff(): boolean {
    if (this.zelle < 0) return false;
    const g = this.g, i = this.zelle;
    klopfen(g.s);
    this.zelle = -1; this.maus = false;
    this.vorrat = Math.max(0, this.vorrat - 1);
    this.t = this.vorrat > 0 ? klopfPause(g.s.run.bank) - 0.8 : 0;
    g.forgetHard();
    if (g.headless) return true;
    const [x, y] = g.field.center(i);
    if (!g.wucht.schlag(x, y, KLOPF_COL, 2)) { g.ring(x, y, KLOPF_COL, BLOCK * 2, true); sfx('wucht'); }
    g.float(x, y - 22, `Weicher! ${klopfSek(g.s.run.bank) > 60 ? 'Zwei Minuten' : 'Eine Minute'} gespart`, KLOPF_COL, 11);
    return true;
  }
  private da(x: number, y: number): boolean {
    if (this.zelle < 0) return false;
    const [cx, cy] = this.g.field.center(this.zelle), r = BLOCK * 0.75 * this.gross();
    return Math.abs(x - cx) < r && Math.abs(y - cy) < r;
  }
  click(x: number, y: number): boolean { return this.da(x, y) && this.triff(); }
  hover(x: number, y: number): boolean { return (this.maus = this.da(x, y)); }

  /** Weit weg doppelt so groß, sonst findet man sie nicht. */
  private gross() { return this.g.zoom < 2 ? 2 : 1; }
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    if (this.zelle < 0 || g.fog.hidden(this.zelle)) return;
    const [x, y] = g.field.center(this.zelle);
    if (!g.inView(x, y, 40)) return;
    const b = ausRaster(RISS), n = this.gross(), w = b.width * n, h = b.height * n;
    ctx.drawImage(b, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    // Goldstaub steigt langsam auf
    for (let i = 0; i < 4; i++) {
      const t = (g.time * 0.35 + i * 0.27) % 1;
      ctx.globalAlpha = 0.9 * Math.sin(t * Math.PI); ctx.fillStyle = i % 2 ? '#ffcf6a' : '#d99a3c';
      ctx.fillRect(Math.round(x + (((i * 7) % 13) - 6 + Math.sin(t * 5 + i) * 1.5) * n), Math.round(y - (2 + t * 13) * n), n, n);
    }
    ctx.globalAlpha = 1;
    // der Hammer klopft zweimal und ruht dann: hier darf man selbst ran
    const t = (g.time % 2.4) / 2.4, zu = this.maus || (t > 0.1 && t < 0.18) || (t > 0.3 && t < 0.38), m = ausRaster(HAMMER[zu ? 1 : 0]);
    ctx.drawImage(m, Math.round(x + (zu ? 3 : 5) * n), Math.round(y - (zu ? 6 : 15) * n), m.width * n, m.height * n);
    if (this.maus) { ctx.fillStyle = KLOPF_COL; ctx.globalAlpha = 0.9; drawPixelRing(ctx, x, y, 13 * n); ctx.globalAlpha = 1; }
    // die ersten Male steht dabei, was zu tun ist, danach nur unter der Maus
    if (!this.maus && deckenDurch(g.s.totals.maxDepth || 0) >= 2) return;
    ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'center';
    outlined(ctx, this.maus ? 'Klopfen!' : 'weiche Stelle', x, y - 5 - 16 * n);
  }
  light(c: CanvasRenderingContext2D) {
    if (this.zelle < 0 || this.g.fog.hidden(this.zelle)) return;
    const [x, y] = this.g.field.center(this.zelle);
    if (this.g.inView(x, y, 40)) glow(c, x, y, 34, '255,200,110', 0.24);
  }
}
