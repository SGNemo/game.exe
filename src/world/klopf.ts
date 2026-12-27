// Schlanke Fassung: weiche Stelle. Ab und zu zeigt sich im Gestein ein goldener Riss; ein Klick darauf macht das ganze Gestein
// bis zur nächsten Decke ein Stück weicher (Vorarbeit, Zahlen in data/schlank.ts). Der Handgriff für alle, die an einer Wand davorsitzen.
// Von selbst passiert nichts, es geht auch nichts verloren: die Stelle wartet, bis man sie trifft oder der Block bricht.
import { bankOf, bankOffen, deckenDurch, klopfen, KLOPF_PAUSE, klopfPause, klopfSek, SLIM } from '../data/schlank';
import { sfx } from '../sfx';
import { withOutline } from './dorfplatz';
import { BLOCK, type Field } from './field';
import { glow } from './glow';
import { outlined } from './label';
import { drawPixelRing } from './pixelfx';
import type { Game } from './game';

export const KLOPF_COL = '#ffcf6a';
/** Riss: offene Spalte voller Gold, passt in EINEN Block (Wunsch der Person). o = Gold, g = dunkles Gold, h = hell, w = Kern */
const RISS = withOutline([
  '.......o..',
  '......oh..',
  '......h...',
  '.o...ohg..',
  '..go.hw...',
  '...hhwo...',
  '....whog..',
  '...ohw..o.',
  '...hh.....',
  '..oh......',
  '..g.......',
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

const SPRUNG_SEC = 1.7;
/** Rein: fünf bis sechs gezackte Wege mit Seitenästen vom Treffer weg, 1 bis 2 Blöcke weit, in Schritten von 2 Pixeln, fest je Saat. */
export function goldSprung(saat: number): [number, number][][] {
  const h = (n: number) => { const v = Math.sin(saat * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  const wege: [number, number][][] = [], n = 5 + (h(1) > 0.5 ? 1 : 0), dreh = h(2) * Math.PI;
  for (let k = 0; k < n; k++) {
    const w = dreh + (k + h(10 + k) * 0.5) / n * Math.PI * 2;
    let x = 0, y = 0, z = w;
    const len = 12 + Math.floor(h(20 + k) * 10), weg: [number, number][] = [];
    for (let i = 0; i < len; i++) {
      if (i % 3 === 0) z = w + (i % 6 ? 1 : -1) * (0.25 + h(100 * k + i) * 0.45); // Zickzack um eine feste Richtung, keine Schlangenlinie
      x += Math.cos(z) * 2; y += Math.sin(z) * 2; weg.push([Math.round(x), Math.round(y)]);
    }
    wege.push(weg);
    if (k % 2) { // Seitenast: gleicher Anfang, zweigt nach einem Drittel ab
      const ab = Math.floor(len / 3), ast = weg.slice(0, ab), s = w + (h(40 + k) > 0.5 ? 0.9 : -0.9); let [ax, ay] = weg[ab - 1];
      for (let i = 0; i < 6; i++) { ax += Math.cos(s + (i % 4 < 2 ? 0.4 : -0.4)) * 2; ay += Math.sin(s + (i % 4 < 2 ? 0.4 : -0.4)) * 2; ast.push([Math.round(ax), Math.round(ay)]); }
      wege.push(ast);
    }
  }
  return wege;
}

export class Klopfstelle {
  /** Zelle der Stelle, -1 = gerade keine */
  zelle = -1;
  private t = KLOPF_PAUSE - 60; // die erste kommt bald
  /** nach einer Pause oder einem Fund: so viele kommen direkt hintereinander, die gerade offene Stelle zählt mit */
  private get vorrat() { return this.g.s.run.bank?.risse || 0; }
  private set vorrat(n: number) { if (n > 0 || this.g.s.run.bank?.risse) bankOf(this.g.s).risse = n; }
  private feld: Field | null = null;
  private maus = false;
  constructor(private g: Game) {}

  update(dt: number) {
    if (!SLIM) return;
    const g = this.g, f = g.field;
    if (!this.feld && this.vorrat) this.t = KLOPF_PAUSE; // aus dem Spielstand: die versprochenen warten noch
    if (f !== this.feld) { this.feld = f; this.zelle = -1; }
    if (!bankOffen(g.s) || f.appear < 1) return;
    const pause = klopfPause(g.s.run.bank);
    this.t = Math.min(pause, this.t + dt);
    if (pause === Infinity) { this.zelle = -1; return; }
    if (this.zelle >= 0 && f.isAlive(this.zelle) && !f.isLocked(this.zelle)) return;
    this.zelle = -1;
    if (this.t < pause) return;
    // Wunsch der Person: erst die Erklärung, dann der erste Riss (nur mit Grafik, der Bot liest keine Tipps)
    const tp = g.s.tips;
    if (!g.headless && tp && !tp.m_klopf) { tp.riss_bald = 1; return; }
    this.zelle = this.platz();
    if (tp?.riss_bald === 1 && this.zelle >= 0) { tp.riss_bald = 2; this.hin(); } // nach „Cool!“: Kamera einmal hin
  }
  warten(n: number) { this.vorrat = Math.max(this.vorrat, n); if (n > 0) this.t = klopfPause(this.g.s.run.bank); }
  /** Fund in einer langen Ebene: ein Riss mehr, und er springt sofort auf. */
  schenken() { this.vorrat = Math.min(3, Math.max(this.vorrat, this.zelle >= 0 ? 1 : 0) + 1); this.t = klopfPause(this.g.s.run.bank); }
  /** Kamera zur Stelle (Knopf im Fenster „Während du weg warst“). */
  hin() {
    if (this.zelle < 0) this.zelle = this.platz();
    if (this.zelle < 0) return;
    const [x, y] = this.g.field.center(this.zelle);
    this.g.focusRect([x - 130, y - 75, x + 130, y + 75]);
  }
  /** Gibt es gerade gar keine goldenen Risse (Traum vom Winterschlaf)? */
  ohne() { return klopfPause(this.g.s.run.bank) === Infinity; }
  /** Mitte des zähesten freien Blocks (für Effekte). */
  stelle(): [number, number] | null { const z = this.zelle >= 0 ? this.zelle : this.platz(); return z < 0 ? null : this.g.field.center(z) as [number, number]; }
  /** Nach einer Pause: Kamera zur Blockade, ohne eine neue Stelle zu verschenken. */
  blockade() {
    const z = this.zelle >= 0 ? this.zelle : this.platz();
    if (z < 0) return;
    const [x, y] = this.g.field.center(z);
    this.g.focusRect([x - 130, y - 75, x + 130, y + 75]);
  }
  /** Grenzt an festen Fels oder steht (fast) allein? Dort sähe der Riss aus, als säße er im Fels. */
  private amFels(i: number): boolean {
    const f = this.g.field, x = i % f.cols, y = Math.floor(i / f.cols);
    let stein = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || X >= f.cols || Y < 0 || Y >= f.rows) continue;
      const j = f.at(X, Y);
      if (f.solid[j]) return true;
      if (f.isAlive(j)) stein++;
    }
    return stein < 2;
  }
  /** Der zäheste freie Block, am liebsten dort, wo man gerade hinschaut. */
  private platz(): number {
    const g = this.g, f = g.field;
    let best = -1, wert = -1;
    for (const i of g.exposed()) {
      if (!f.isAlive(i) || f.solid[i] || f.isLocked(i) || f.special[i] || g.fog?.hidden(i)) continue;
      const [x, y] = f.center(i);
      let w = Math.log(1 + f.effHp(i)) + (f.decke(i) >= 0 ? 4 : 0) + (!g.headless && g.inView(x, y, -BLOCK) ? 30 : 0) - Math.abs(x - f.left - f.width / 2) / f.width;
      if (this.amFels(i)) w -= 60; // lieber mitten im grabbaren Gestein als neben festem Fels oder als einzelner Block
      if (w > wert) { wert = w; best = i; }
    }
    return best;
  }
  /** Nach dem Treffer: der goldene Riss springt in die Nachbarblöcke, glüht nach und bröselt (nur Optik). */
  private folge = 0;
  private sprung: { t: number; x: number; y: number; f: unknown; saat: number; stein: boolean; wege: [number, number][][] } | null = null;
  private renderSprung(ctx: CanvasRenderingContext2D) {
    const g = this.g, p = this.sprung;
    if (!p) return;
    const t = g.time - p.t, f = g.field;
    if (p.f !== f || t < 0 || t > SPRUNG_SEC) { this.sprung = null; return; }
    const vor = Math.min(1, t / 0.32), glut = Math.max(0, 1 - Math.max(0, t - 0.32) / (SPRUNG_SEC - 0.32));
    const fest = (x: number, y: number) => { const cx = Math.floor((x - f.left) / BLOCK), cy = Math.floor(y / BLOCK); const i = cx >= 0 && cx < f.cols && cy >= 0 && cy < f.rows ? f.at(cx, cy) : -1; return i >= 0 && f.isAlive(i) && !f.solid[i] && !g.fogAt(x, y); };
    // zwei Durchgänge: erst der dunkle Rand aller Wege, dann das Gold; in der Mitte dick, außen fein
    for (const rand of [true, false]) for (const w of p.wege) {
      const n = Math.ceil(w.length * vor);
      for (let k = 0; k < n; k++) {
        const X = Math.round(p.x + w[k][0]), Y = Math.round(p.y + w[k][1]);
        if (!fest(X, Y)) continue; // Risse gibt es nur im Stein, nie in der Luft
        const kopf = vor < 1 && k >= n - 2;
        ctx.globalAlpha = Math.ceil(glut * 5) / 5;
        const d = k < 2 ? 3 : k < 7 ? 2 : 1;
        if (rand) { ctx.fillStyle = '#2a1630'; ctx.fillRect(X - 1, Y - 1, d + 2, d + 2); continue; }
        ctx.fillStyle = kopf ? '#ffe6a6' : glut > 0.6 ? '#eeb04a' : glut > 0.3 ? '#c4822e' : '#7a4a28'; ctx.fillRect(X, Y, Math.max(2, d), d);
        if (k) ctx.fillRect(Math.round(p.x + (w[k][0] + w[k - 1][0]) / 2), Math.round(p.y + (w[k][1] + w[k - 1][1]) / 2), Math.max(1, d - 1), d); // Lücke zum vorigen Punkt schließen
        if (d > 1 && glut > 0.5) { ctx.fillStyle = '#ffd890'; ctx.fillRect(X, Y, 1, 1); }
      }
    }
    ctx.globalAlpha = 1;
    // der Hammer steht nach dem Schlag noch einen Augenblick im Stein
    if (t < 0.16) { const m = ausRaster(HAMMER[1]), n = 1; ctx.drawImage(m, Math.round(p.x + 3 * n), Math.round(p.y - 6 * n), m.width * n, m.height * n); }
    if (!p.stein && t > 0.3) { // an den Enden platzen Splitter ab
      p.stein = true;
      for (const w of p.wege) { const [ex, ey] = w[w.length - 1]; if (fest(p.x + ex, p.y + ey)) g.push({ k: 'chunk', x: p.x + ex, y: p.y + ey, vx: ex * 1.6, vy: -40 + ey, life: 0.9, max: 1, color: '#d99a3c', size: 3, h: 2, rim: '#2a1630', shine: '#ffcf6a', grav: 420 }); }
    }
  }
  /** Stelle treffen (Klick oder Bot). */
  triff(): boolean {
    if (this.zelle < 0) return false;
    const g = this.g, i = this.zelle;
    klopfen(g.s);
    g.s.totals.risse = (g.s.totals.risse || 0) + 1;
    this.zelle = -1; this.maus = false;
    this.vorrat = Math.max(0, this.vorrat - 1);
    this.t = this.vorrat > 0 ? klopfPause(g.s.run.bank) - 0.8 : 0;
    g.forgetHard();
    if (g.headless) return true;
    const [x, y] = g.field.center(i);
    const ton = this.folge++;
    if (!g.wucht.schlag(x, y, KLOPF_COL, 1, ['klopf', ton])) { g.ring(x, y, KLOPF_COL, BLOCK * 2, true); sfx('klopf', ton); }
    this.sprung = { t: g.time, x, y, f: g.field, saat: i * 31 + ton, stein: false, wege: goldSprung(i * 31 + ton) };
    g.float(x, y - 22, `Weicher! ${klopfSek(g.s.run.bank) > 60 ? 'Zwei Minuten' : 'Eine Minute'} gespart`, KLOPF_COL, 11);
    return true;
  }
  private da(x: number, y: number): boolean {
    if (this.zelle < 0) return false;
    const [cx, cy] = this.g.field.center(this.zelle), r = BLOCK * (this.g.zoom < 2 ? 1.25 : 0.75);
    return Math.abs(x - cx) < r && Math.abs(y - cy) < r;
  }
  click(x: number, y: number): boolean { return this.da(x, y) && this.triff(); }
  hover(x: number, y: number): boolean { return (this.maus = this.da(x, y)); }

  render(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    this.renderSprung(ctx);
    if (this.zelle < 0 || g.fog.hidden(this.zelle)) return;
    const [x, y] = g.field.center(this.zelle);
    if (!g.inView(x, y, 40)) return;
    const b = ausRaster(RISS), n = 1, w = b.width * n, h = b.height * n;
    ctx.drawImage(b, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    // Goldstaub steigt langsam auf
    for (let i = 0; i < 2; i++) {
      const t = (g.time * 0.2 + i * 0.5) % 1;
      ctx.globalAlpha = 0.9 * Math.sin(t * Math.PI); ctx.fillStyle = i % 2 ? '#ffcf6a' : '#d99a3c';
      ctx.fillRect(Math.round(x + (((i * 7) % 13) - 6 + Math.sin(t * 5 + i) * 1.5) * n), Math.round(y - (2 + t * 13) * n), n, n);
    }
    ctx.globalAlpha = 1;
    // Hammer und Ring nur unter der Maus: von allein bleibt die Stelle ein stiller Riss mit warmem Schein
    if (this.maus) {
      const m = ausRaster(HAMMER[g.time % 0.9 < 0.2 ? 1 : 0]);
      ctx.drawImage(m, Math.round(x + 4), Math.round(y - 13));
      ctx.fillStyle = KLOPF_COL; ctx.globalAlpha = 0.9; drawPixelRing(ctx, x, y, 11); ctx.globalAlpha = 1;
    }
    // die ersten Male steht dabei, was zu tun ist, danach nur unter der Maus
    if (!this.maus && deckenDurch(g.s.totals.maxDepth || 0) >= 1) return;
    ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'center';
    outlined(ctx, this.maus ? 'Klopfen!' : 'weiche Stelle', x, y - 17);
  }
  light(c: CanvasRenderingContext2D) {
    const p = this.sprung, alt = p ? this.g.time - p.t : 9;
    if (p && alt < SPRUNG_SEC) glow(c, p.x, p.y, 40 + 30 * Math.min(1, alt / 0.32), '255,196,100', 0.36 * (1 - alt / SPRUNG_SEC));
    if (this.zelle < 0 || this.g.fog.hidden(this.zelle)) return;
    const [x, y] = this.g.field.center(this.zelle);
    if (this.g.inView(x, y, 40)) glow(c, x, y, 24, '255,200,110', 0.2);
  }
}
