/**
 * Runde 47: die Regel jeder Welt im Feld und die Weltenkraft (Zahlen/Texte: data/weltregel.ts).
 * Amethyst: Klangkristalle (feste Plätze per Hash), Gold: Gold steckt an, Türkis: Ebbe und Flut, Rosen: Ranken,
 * Glut: Schwelbrand (nutzt die Glutnester `game.burning`). Läuft auch ohne Grafik gleich; alle Zeitgeber nehmen den
 * Rest mit. Merkt sich nichts im Spielstand außer dem Laden der Kraft (`s.welt.kraft`).
 */
import { weltArt } from '../data/weltfx';
import { handLate } from '../data/hand';
import { FLUT, flutLevel, GLUT, GOLD, KLANG, kraftN, KRAFT_SEC, kraftReady, RANKE, regelOf, regelPow, stepKraft, WELT_CARD } from '../data/weltregel';
import { trophyPow, weltBossWins } from '../data/weltboss';
import { sfx, type SfxName } from '../sfx';
import { h3 } from './ambience';
import { RectBatch } from './batch';
import { DRUSEN_PAL } from './drusen';
import { BLOCK, type Field } from './field';
import type { Game } from './game';
import { glowPx } from './glow';
import { rasterImage, type WeltId } from './weltlook';

const rnd = Math.random;
/** Pentatonik als Tonhöhen-Faktor (passt immer zur Musik) */
const PENTA = [1, 1.125, 1.25, 1.5, 1.6667, 2];

/** Klangkristall: Nadeln wachsen aus der unteren Ecke des Blocks (14×14). */
const KLANG_ART = [
  ['..............', '.........1....', '........012...', '...1....012...', '..012...0112..', '..012..01112..', '..0112.01122..', '..0112.01122.1', '1.01122011220.', '01011220112012', '01201122112012', '.0120112201123', '.3012233223123', 's33s333s33s33s'],
  ['..............', '....1.........', '...012........', '...012....1...', '..0112...012..', '..01122..012..', '..011220.0112.', '1.0112201.0112', '01.0112012.112', '0120112011.122', '.0120110112.12', '.3012201122123', 's3332233322333', 'ss33s33s333s3s'],
];
/** Ranken in drei Größen: erst Trieb, dann Blätter, dann Blüten (14×14). */
const RANKE_ART = [
  ['..............', '..............', '..............', '..............', '...........G..', '..........gg..', '.........g....', '.........G....', '........g.....', '.......gG.....', '..G...g.......', '...g.gG.......', '....gg........', '...gG.........'],
  ['.........g....', '........gG.g..', '..G.....g.g...', '.ggG...g.g....', '..gg..gG......', '....g.g...gG..', '.....gG..g....', '..gg.g.gg.....', '.gGgg.gG......', '...gg.g.......', '..G..gG..gg...', '...g.g.ggGg...', '....gg.g......', '...gG.........'],
  ['.00......g..00', '0121....gG.012', '1213.G..g.g121', '.33.gg.g.g..3.', '..ggG.gG......', '.....g.g..gG..', '..00..gG.g.00.', '.0121g..gg0121', '.1213gGgG.1213', '..33.g.g...33.', '.G...gG..gg...', '..gg.g.ggGg...', '...Ggg.g..00..', '...gG....0121.'],
];

interface Klang { x: number; y: number; t: number; cell: number }
interface Vine { t: number; hit: number }

export class WeltRegelWelt {
  private field: Field | null = null;
  private klang = new Set<number>();
  private klangCols = 0;
  private waves: Klang[] = [];
  private gild = new Map<number, number>();
  private vines = new Map<number, Vine>();
  private vineT = 0;
  private flutT = -1; // Sekunden seit Beginn der Flut, -1 = Ebbe
  private flutWait = 0;
  private flutBig = false;
  private flutHand = false;
  private soaked = false;
  private wet = 0;
  private batch = new RectBatch();
  private deep = 0;
  /** Runde 48: Stärke jeder Regel (eigene Welt 1+, mit Weltkarte auch in anderen Welten, sonst 0) */
  private pw: Record<string, number> = {};
  private any = false;

  constructor(private g: Game) {}

  private get id(): WeltId | '' { return (weltArt(this.g.s)?.id as WeltId | undefined) ?? ''; }
  private on(rule: WeltId): number { return this.pw[rule] || 0; }
  private syncPow() {
    const s = this.g.s, cur = this.id;
    this.any = false;
    for (const rule in WELT_CARD) {
      // Runde 50: jeder Sieg über den Boss dieser Welt macht ihre Regel etwas stärker (gedeckelt)
      const p = cur ? regelPow(rule, cur, s.cards) * (rule === cur ? trophyPow(weltBossWins(s, rule)) : 1) : 0;
      this.pw[rule] = p;
      if (p > 0) this.any = true;
    }
  }

  update(dt: number) {
    const g = this.g, w = g.s.welt;
    if (!(w?.n > 0)) return;
    const f = g.field, id = this.id;
    if (f !== this.field) {
      this.field = f;
      this.waves = []; this.gild.clear(); this.vines.clear(); this.klang.clear(); this.klangCols = 0;
    }
    this.syncPow();
    if (f.appear < 1 || !id) return;
    if (stepKraft(w, dt, g.headless, g.st.kraftRate)) this.kraft(false);
    if (this.on('amethyst')) this.stepKlang(dt);
    if (this.on('tuerkis')) this.stepFlut(dt);
    if (this.on('rosen')) this.stepVines(dt);
  }

  /** Weltenkraft auslösen (Klick oder von selbst). */
  kraft(byHand = true): boolean {
    const g = this.g, w = g.s.welt, id = this.id, R = regelOf(id);
    if (!R || !kraftReady(w) || g.field.appear < 1) return false;
    w.kraft = Math.max(0, w.kraft - KRAFT_SEC);
    if (byHand || w.kraft >= KRAFT_SEC) w.kraft = 0;
    if (id === 'amethyst') {
      const f = g.field, all = [...this.klang].filter(i => f.isMinable(i)).sort(() => rnd() - 0.5);
      // von Hand: erst die Kristalle im Bild, dann freier Fels im Bild; sonst irgendwo im Feld
      const want = kraftN(KLANG.kraft, byHand, handLate(g.s.kern.count)), list = (byHand ? all.filter(i => this.inSight(i)) : all).slice(0, want);
      if (list.length < want) list.push(...this.free(want - list.length, byHand));
      list.forEach((i, n) => this.ringAt(i, -Math.min(0.3, 5 / list.length) * n));
    } else if (id === 'gold') for (const i of this.free(kraftN(GOLD.kraft, byHand, handLate(g.s.kern.count)), byHand)) this.toGold(i, 0);
    else if (id === 'tuerkis') { this.flutT = 0; this.flutBig = true; this.flutHand = byHand; this.soaked = false; }
    else if (id === 'rosen') for (const i of this.free(kraftN(RANKE.kraft, byHand, handLate(g.s.kern.count)), byHand)) this.vines.set(i, { t: 0, hit: 0 });
    else if (id === 'glut') for (const i of this.free(kraftN(GLUT.kraft, byHand, handLate(g.s.kern.count)), byHand)) g.ignite(i, g.st.dmg * GLUT.kraftPower, null);
    if (!g.headless) {
      const col = weltArt(g.s)!.color;
      const ks = g.krumel.filter(k => k.y > 0);
      const k = ks[Math.floor(rnd() * ks.length)];
      if (k) { g.float(k.x, k.y - 20, `${R.kraft}!`, col, 9); g.ring(k.x, k.y, col, 26); }
      if (byHand) sfx(`kraft_${id}` as SfxName);
    }
    return true;
  }

  // ---------------- Runde 50: Wirkungen des Welt-Bosses (world/weltboss.ts) ----------------
  /** gewöhnlicher, freier Block ohne Sonderart */
  isPlain(i: number): boolean { return this.plain(i); }
  /** Block wird zu Gold (steckt wie üblich an). */
  gildAt(i: number): boolean { if (!this.plain(i)) return false; this.toGold(i, 1); return true; }
  /** Ranke auf einem Block (gräbt mit, doppelt Erz). */
  vineAt(i: number): boolean {
    if (!this.plain(i) || this.vines.has(i)) return false;
    this.vines.set(i, { t: 0, hit: 0 });
    return true;
  }
  /** Klangkristalle im Umkreis r (Zellen) um (cx, cy) klingen mit; gibt die Zahl zurück. */
  ringNear(cx: number, cy: number, r: number): number {
    const f = this.g.field;
    let n = 0;
    for (const i of this.klang) {
      if (!f.isAlive(i) || Math.abs(f.x(i) - cx) > r || Math.abs(f.y(i) - cy) > r) continue;
      this.ringAt(i, -0.15 * n++);
      if (n >= 6) break;
    }
    return n;
  }

  /** Von Hand ausgelöst wirkt die Kraft möglichst dort, wo man hinschaut (im Bild, nicht im Nebel). */
  private inSight(i: number): boolean {
    const g = this.g, [x, y] = g.field.center(i), v = g.view;
    return !g.headless && !g.fog.hidden(i) && x > v.x0 && x < v.x1 && y > v.y0 && y < v.y1;
  }
  /** Zufällige freie, gewöhnliche Blöcke. */
  private free(n: number, seen = false): number[] {
    const f = this.g.field;
    let all = this.g.exposed().filter(i => this.plain(i));
    if (seen) { const vis = all.filter(i => this.inSight(i)); if (vis.length >= n) all = vis; }
    const out: number[] = [];
    while (out.length < n && all.length) out.push(all.splice(Math.floor(rnd() * all.length), 1)[0]);
    return out.filter(i => f.isAlive(i));
  }
  private plain(i: number): boolean {
    const f = this.g.field;
    return i >= 0 && f.isMinable(i) && !f.special[i] && !f.isGiga(i) && f.link[i] < 0 && f.formOf(i) < 0;
  }

  /** Ein Block ist gebrochen (aus game.breakBlock). `special` = seine Sonderart vorher. */
  onBreak(i: number, special: string) {
    const g = this.g;
    if (!this.any || this.deep > 4) return;
    this.deep++;
    try {
      const f = g.field;
      if (this.on('amethyst') && this.klang.delete(i)) this.ringAt(i, 0);
      if (this.on('gold') && special === 'gold') {
        const gen = this.gild.get(i) ?? 0;
        this.gild.delete(i);
        const ch = Math.min(0.6, GOLD.chance * this.on('gold'));
        if (gen < GOLD.gen) for (const j of f.neighbors(i)) if (this.plain(j) && rnd() < ch) this.toGold(j, gen + 1);
      }
      if (this.on('rosen') && this.vines.delete(i) && !g.headless) {
        const [x, y] = f.center(i), pal = DRUSEN_PAL.rosen;
        g.chips(x, y, pal[1], 5); g.chips(x, y, pal[0], 3);
      }
      if (this.on('glut') && rnd() < GLUT.chance * this.on('glut')) {
        const nb = f.neighbors(i).filter(j => f.isMinable(j) && !g.burning.has(j));
        if (nb.length) {
          const j = nb[Math.floor(rnd() * nb.length)];
          g.ignite(j, g.st.dmg * GLUT.power, null);
          if (this.inSight(j)) sfx('glimm', 0.9 + (j % 5) * 0.06);
        }
      }
    } finally { this.deep--; }
  }
  /** Erz-Faktor eines Blocks, vor onBreak gefragt. */
  valueMult(i: number): number { return this.vines.size && this.vines.has(i) ? RANKE.mult : 1; }
  /** Runde 48: Höhe der Flut 0 … 1 (nur Ton/Optik). */
  get flutQ(): number { return this.flutT >= 0 && this.on('tuerkis') ? flutLevel(this.flutT) * (this.flutBig ? 1 : FLUT.high) : 0; }
  /** Lauf-Tempo der Krümel (Flut). */
  get speedMult(): number { return this.flutT >= 0 && this.on('tuerkis') ? 1 + (FLUT.speed - 1) * flutLevel(this.flutT) : 1; }

  // ---------------- Gold ----------------
  private toGold(i: number, gen: number) {
    const g = this.g, f = g.field;
    f.special[i] = 'gold'; f.vein[i] = ''; f.flash[i] = 0.5;
    this.gild.set(i, gen);
    if (g.headless) return;
    const [x, y] = f.center(i);
    g.sparkle(x, y, 5);
    if (g.onScreen(x, y)) sfx('gild', 0.9 + gen * 0.12);
  }

  // ---------------- Amethyst ----------------
  private isKlang(i: number): boolean {
    const f = this.g.field;
    return h3(i % f.cols, Math.floor(i / f.cols), (f.seed ^ (f.layer * 131)) & 0xffff) < KLANG.share * this.on('amethyst') && this.plain(i);
  }
  private ringAt(i: number, t: number) {
    const [x, y] = this.g.field.center(i);
    this.waves.push({ x, y, t, cell: i });
  }
  private stepKlang(dt: number) {
    const g = this.g, f = g.field;
    // neue Reihen (Feld wächst nach unten) bekommen auch Kristalle
    if (f.hp.length > this.klangCols) {
      for (let i = this.klangCols; i < f.hp.length; i++) if (this.isKlang(i)) this.klang.add(i);
      this.klangCols = f.hp.length;
    }
    const due: Klang[] = [];
    for (const w of this.waves) { const was = w.t; w.t += dt; if (was < 0.25 && w.t >= 0.25) due.push(w); }
    this.waves = this.waves.filter(w => w.t < 0.9);
    for (const w of due) {
      if (!g.headless && g.onScreen(w.x, w.y)) sfx('klang', PENTA[w.cell % PENTA.length]);
      const cx = f.x(w.cell), cy = f.y(w.cell), R = KLANG.r;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dy * dy > R * R + 1) continue;
        const j = f.at(cx + dx, cy + dy);
        if (j < 0 || !f.isAlive(j) || g.field !== f) continue;
        g.hit(j, g.st.dmg * KLANG.dmg * (this.klang.has(j) ? KLANG.echo : 1));
      }
    }
  }

  // ---------------- Türkis ----------------
  private stepFlut(dt: number) {
    const g = this.g, f = g.field;
    if (this.wet > 0) this.wet -= dt;
    if (this.flutT < 0) {
      const every = FLUT.every / this.on('tuerkis');
      this.flutWait += dt;
      if (this.flutWait < every) return;
      this.flutWait -= every;
      this.flutT = 0; this.flutBig = false; this.soaked = false;
      if (!g.headless && g.camY > 4) sfx('flut');
    }
    this.flutT += dt;
    if (!this.soaked && this.flutT >= FLUT.rise) {
      this.soaked = true; this.wet = 14;
      const top = f.rows * (1 - (this.flutBig ? 1 : FLUT.high)), soft = this.flutBig ? (this.flutHand ? FLUT.kraftHand : FLUT.kraftSoft) : FLUT.soft;
      const seen = new Set<number>();
      for (const i of [...g.exposed()]) {
        if (f.y(i) < top || !f.isMinable(i)) continue;
        const a = f.anchor(i), fid = f.formOf(a), key = fid >= 0 ? -1 - fid : a;
        if (seen.has(key)) continue;
        seen.add(key);
        // ein Anteil der Rest-Härte: nasser Stein bricht nie von allein, aber leichter
        const hp = fid >= 0 ? f.forms[fid].cells.reduce((s, c) => s + Math.max(0, f.hp[c]), 0) : f.hp[a];
        g.hit(a, hp * soft);
      }
    }
    if (this.flutT >= FLUT.rise + FLUT.hold + FLUT.fall) this.flutT = -1;
  }
  /** Oberkante des Wassers in Welt-Pixeln (null = Ebbe). */
  private waterY(): number | null {
    if (this.flutT < 0) return null;
    const q = flutLevel(this.flutT) * (this.flutBig ? 1 : FLUT.high);
    return q <= 0.01 ? null : this.g.field.height * (1 - q);
  }

  // ---------------- Rosen ----------------
  private stepVines(dt: number) {
    const g = this.g, f = g.field;
    const p = this.on('rosen'), every = RANKE.every / p, max = Math.max(1, Math.round(RANKE.max * p));
    this.vineT += dt;
    while (this.vineT >= every) {
      this.vineT -= every;
      if (this.vines.size >= max) continue;
      // lieber an einer Ranke weiterwachsen, sonst irgendwo neu austreiben
      const next: number[] = [];
      if (rnd() < 0.75) for (const i of this.vines.keys()) for (const j of f.neighbors(i)) if (f.exposed[j] && this.plain(j) && !this.vines.has(j)) next.push(j);
      const i = next.length ? next[Math.floor(rnd() * next.length)] : this.free(1)[0];
      if (i !== undefined && !this.vines.has(i)) {
        this.vines.set(i, { t: 0, hit: 0 });
        if (this.inSight(i)) sfx('ranke', PENTA[i % PENTA.length]);
      }
    }
    for (const [i, v] of this.vines) { // Löschen beim Durchlaufen ist bei Map erlaubt
      if (g.field !== f) return;
      if (!f.isAlive(i)) { this.vines.delete(i); continue; }
      v.t += dt; v.hit += dt;
      const n = Math.floor(v.hit);
      if (n > 0) { v.hit -= n; g.hit(i, g.st.dmg * RANKE.dmg * n); }
      if (v.t > RANKE.life) this.vines.delete(i);
    }
  }

  // ---------------- Bilder ----------------
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time;
    if (!this.any || g.headless || f !== this.field) return;
    if (this.on('amethyst')) {
      for (const i of this.klang) {
        if (!(f.hp[i] > 0) || g.fog.hidden(i)) continue;
        const [x, y] = f.center(i);
        if (!g.onScreen(x, y)) continue;
        const pa = ctx.globalAlpha;
        ctx.globalAlpha = f.exposed[i] ? 1 : 0.55;
        ctx.drawImage(rasterImage('amethyst', 'klang' + (i & 1), KLANG_ART[i & 1]), x - 8, y - 8);
        ctx.globalAlpha = pa;
        if (f.exposed[i] && g.zoom >= 0.9) glowPx(ctx, x, y, 11, 'void', 0.18);
      }
      for (const w of this.waves) {
        if (w.t < 0 || !g.onScreen(w.x, w.y)) continue;
        // Schallwelle: Pixel-Ringe laufen nach außen und verblassen
        const q = w.t / 0.9;
        for (const [d, a] of [[0, 0.7], [7, 0.35]]) {
          const r = Math.round(q * (KLANG.r + 0.5) * BLOCK) - d;
          if (r <= 2) continue;
          const n = Math.max(12, Math.round(r * 2.4)), col = `rgba(196,178,255,${(a * Math.ceil((1 - q) * 5) / 5).toFixed(2)})`;
          for (let k = 0; k < n; k++) if (k % 5 < 3) this.batch.add(col, Math.round(w.x + Math.cos(k / n * 6.2832) * r), Math.round(w.y + Math.sin(k / n * 6.2832) * r), 2, 2);
        }
      }
    }
    if (this.on('rosen')) {
      for (const [i, v] of this.vines) {
        if (g.fog.hidden(i) || !f.isAlive(i)) continue;
        const [x, y] = f.center(i);
        if (!g.onScreen(x, y)) continue;
        const st = v.t < 1.5 ? 0 : v.t < 4 ? 1 : 2;
        const img = rasterImage('rosen', 'ranke' + st, RANKE_ART[st]);
        if (i & 1) { ctx.save(); ctx.translate(x + 8, y - 8); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); ctx.restore(); }
        else ctx.drawImage(img, x - 8, y - 8);
      }
    }
    if (this.on('tuerkis')) this.renderWater(ctx, t);
    this.batch.flush(ctx);
  }

  private renderWater(ctx: CanvasRenderingContext2D, t: number) {
    const g = this.g, f = g.field, v = g.view, y0 = this.waterY();
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(0, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1) return;
    const open = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i] && !g.fog.hidden(i); };
    if (y0 !== null) {
      // Wasser-Flächen überlappen sich nie: ein einziger Pfad statt RectBatch (dessen Überlappungs-Prüfung kostet hier viel)
      const top = Math.floor(y0 / BLOCK), body = new Path2D(), foam = new Path2D();
      for (let y = Math.max(r0, top); y <= r1; y++) {
        const T = y * BLOCK, surf = y === top;
        // je Reihe zusammenhängende offene Stücke: ruhiges, dunkles Türkis, tiefer etwas dichter
        for (let x = c0; x <= c1; x++) {
          if (!open(x, y)) continue;
          let e = x;
          while (e < c1 && open(e + 1, y)) e++;
          const X = Math.round(f.left + x * BLOCK), W = (e - x + 1) * BLOCK;
          if (!surf) body.rect(X, T, W, BLOCK);
          else for (let px = 0; px < W; px += 4) {
            const yy = Math.round(y0 + Math.sin((X + px) * 0.09 + t * 1.6) * 1.4);
            const h = T + BLOCK - yy;
            if (h <= 0) continue;
            body.rect(X + px, yy, 4, h);
            foam.rect(X + px, yy, 4, 1);
          }
          // Luftblasen steigen auf
          for (let q = x; q <= e; q++) {
            const h = h3(q, y, 611);
            if (h > 0.2) continue;
            const by = T + BLOCK - ((t * (6 + h * 30) + h * 400) % BLOCK);
            if (by > y0 + 3) this.batch.add('rgba(170,240,226,0.45)', Math.round(f.left + q * BLOCK + 3 + h * 50 + Math.sin(t * 2 + q) * 1.5), Math.round(by), h < 0.07 ? 2 : 1, h < 0.07 ? 2 : 1);
          }
          x = e;
        }
      }
      ctx.fillStyle = 'rgba(22,96,104,0.34)'; ctx.fill(body);
      ctx.fillStyle = 'rgba(122,220,206,0.55)'; ctx.fill(foam);
    }
    // nach der Flut tropft es noch von den nassen Blöcken
    if (this.wet > 0 && g.zoom >= 0.9) for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) {
      if (h3(x, y, 612) > 0.3 || !open(x, y)) continue;
      const u = f.at(x, y - 1);
      if (u < 0 || !f.isAlive(u)) continue;
      const q = (t * 0.8 + h3(x, y, 613) * 3) % 1.6;
      if (q < 1) this.batch.add('rgba(122,220,206,0.7)', Math.round(f.left + x * BLOCK + 3 + h3(x, y, 614) * 10), Math.round(y * BLOCK + q * q * 14), 1, 2);
    }
  }
}
