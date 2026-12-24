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
/** Riss: o = Gold, g = dunkles Gold, h = hell, k = Loch */
const STERN = withOutline([
  '..o............',
  '..go.......o...',
  '...go.....og...',
  '....gh...og....',
  '....oh..hg.....',
  '.....hhoh...ogo',
  '......hkhhhhg..',
  'og..hhkkho.....',
  '.ghhg.hkh......',
  '.....oh.hg.....',
  '....og...ho....',
  '....g....og....',
  '...og.....g....',
  '..........o....',
]);
const FARBE: Record<string, string> = { o: '#d99a3c', g: '#8a5a2a', h: '#ffdf94', k: '#2a1420' };
let bild: HTMLCanvasElement | null = null;
function stern(): HTMLCanvasElement {
  if (bild) return bild;
  bild = document.createElement('canvas'); bild.width = Math.max(...STERN.map(r => r.length)); bild.height = STERN.length;
  const c = bild.getContext('2d')!;
  STERN.forEach((r, y) => [...r].forEach((z, x) => { if (z === '.' || z === ' ') return; c.fillStyle = FARBE[z] ?? '#140a18'; c.fillRect(x, y, 1, 1); }));
  return bild;
}

export class Klopfstelle {
  /** Zelle der Stelle, -1 = gerade keine */
  zelle = -1;
  private t = KLOPF_PAUSE - 60; // die erste kommt bald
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
    this.zelle = -1; this.t = 0; this.maus = false;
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
    const b = stern(), n = this.gross(), w = b.width * n, h = b.height * n;
    ctx.drawImage(b, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    ctx.fillStyle = KLOPF_COL;
    ctx.globalAlpha = this.maus ? 0.95 : 0.35 + 0.2 * Math.sin(g.time * 1.6);
    drawPixelRing(ctx, x, y, (this.maus ? 13 : 11) * n);
    ctx.globalAlpha = 1;
    // die ersten Male steht dabei, was zu tun ist, danach nur unter der Maus
    if (!this.maus && deckenDurch(g.s.totals.maxDepth || 0) >= 2) return;
    ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'center';
    outlined(ctx, this.maus ? 'Klopfen!' : 'weiche Stelle', x, y - 5 - 13 * n);
  }
  light(c: CanvasRenderingContext2D) {
    if (this.zelle < 0 || this.g.fog.hidden(this.zelle)) return;
    const [x, y] = this.g.field.center(this.zelle);
    if (this.g.inView(x, y, 40)) glow(c, x, y, 34, '255,200,110', 0.24);
  }
}
