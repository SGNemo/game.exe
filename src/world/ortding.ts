/**
 * Runde 51: das eigene Ding jeder Gegend der Stollenkarte im Feld (Zahlen/Texte: data/ortding.ts).
 * Goldkäfer, Monster-Eier, Sporenpilze, Runen-Truhe, Pulverfässer, Kristallblumen, Teekessel, Riesenwurzel.
 * Läuft ohne Grafik gleich weiter (der Bot misst es mit); ohne Stollenkarte passiert nichts, auch kein Zufallswurf.
 * Ob eine Zelle weg ist, liest es aus dem Feld, darum überlebt alles Speichern und Laden (`s.run.ding`).
 */
import { drawSprite } from '../assets';
import { BLUME, blumeDmg, DING, FASS, GELEGE, groesse, KAEFER, newDing, PILZ, RUNEN, shiftDing, TEE, WURZEL, wurzelHolz, wurzelSchritt, type DingState } from '../data/ortding';
import { ORT_BY_ID, type OrtId } from '../data/stollenkarte';
import { monstersAt } from '../data/monsters';
import { oreTxt } from '../coins';
import { sfx } from '../sfx';
import { h3 } from './ambience';
import { BLOCK, type Field } from './field';
import type { Game } from './game';
import { glow } from './glow';
import { outlined } from './label';
import { drawPixelLine, drawPixelRing } from './pixelfx';
import { wurzelBild } from './wurzelart';

const rnd = Math.random;
const LICHT: Record<OrtId, string> = { gold: '255,206,100', nest: '176,160,216', pilz: '255,176,110', schatz: '255,184,96', pulver: '255,140,80', kristall: '132,224,160', rast: '255,170,96', holz: '150,200,110' };

interface Kaefer { i: number; from: [number, number]; t: number }
interface Boden { i: number; t: number }
interface Blume { i: number; t: number; hand: boolean }
interface Strahl { x: number; y: number; x2: number; y2: number; t: number }
interface Lunte { t: number; start: number; done: boolean[]; hand: boolean }
interface Wo { x: number; y: number; r: number; k: number; text: string }

export class OrtDing {
  private field: Field | null = null;
  private st: DingState | null = null;
  private kaefer: Kaefer[] = [];
  private pilze: Boden[] = [];
  private blumen: Blume[] = [];
  private strahlen: Strahl[] = [];
  private ketten: number[][] = [];
  private lunten = new Map<number, Lunte>();
  /** Sekunden Rest der Wirkung (Sporen, Tee) */
  private boost = 0;
  private seekT = 0;
  private herd = -1;
  private truheT = 0;
  private wuchs = 1;
  private bild: { key: string; x: number; y: number; cv: HTMLCanvasElement } | null = null;
  private over: Wo | null = null;
  /** freigelegte Zellen, die auch ohne Weg vom Schacht zu sehen sind (Nebel) */
  tunnel: number[] = [];

  constructor(private g: Game) {}

  get id(): OrtId | '' { return this.st?.id ?? ''; }
  /** Lauf-Tempo der Krümel (Sporen, Tee) */
  get speedMult(): number { return this.boost > 0 ? (this.st?.id === 'pilz' ? PILZ.speed : TEE.speed) : 1; }

  // ------------------------------------------------------------------ Ablauf
  update(dt: number) {
    const g = this.g, f = g.field, ort = g.ort;
    if (!ort) { if (this.st) this.leer(); this.field = f; return; }
    if (f !== this.field) { this.field = f; this.leer(); }
    if (f.appear < 1 || g.clearT >= 0) return;
    if (!this.st) this.start(ort.id);
    const d = this.st!;
    if (d.cols !== f.cols) { shiftDing(d, f.cols); this.zellenNeu(); }
    this.boost = Math.max(0, this.boost - dt);
    this.seekT -= dt;
    for (const s of this.strahlen) s.t += dt;
    if (this.strahlen.length) this.strahlen = this.strahlen.filter(s => s.t < 0.7);
    switch (d.id) {
      case 'gold': this.stepKaefer(dt); break;
      case 'nest': this.stepEier(); break;
      case 'pilz': this.stepPilze(dt); break;
      case 'schatz': this.stepRunen(dt); break;
      case 'pulver': this.stepFass(dt); break;
      case 'kristall': this.stepBlumen(dt); break;
      case 'rast': this.stepTee(dt); break;
      case 'holz': this.stepWurzel(dt); break;
    }
  }
  /** neue Ebene: eine Truhe, die noch steht, öffnen die Krümel im Gehen */
  private leer() {
    if (this.st?.id === 'schatz' && this.st.z === 1 && this.g.s.run.ding === this.st) this.oeffne(false); // nicht nach einem Kernbruch
    this.st = null;
    this.kaefer = []; this.pilze = []; this.blumen = []; this.strahlen = []; this.ketten = []; this.lunten.clear();
    this.boost = 0; this.herd = -1; this.truheT = 0; this.wuchs = 1; this.bild = null; this.over = null; this.tunnel = []; this.seekT = 0;
  }
  private start(id: OrtId) {
    const g = this.g, f = g.field, run = g.s.run;
    if (run.ding && run.ding.id === id && run.ding.l === f.layer) this.st = run.ding;
    else { this.st = run.ding = newDing(id, f.layer, f.cols); this.setze(); }
    if (this.st.cols !== f.cols) shiftDing(this.st, f.cols);
    this.zellenNeu();
    const tips = (g.s.tips ??= {});
    if (g.headless || tips[`ort_${id}`]) return;
    tips[`ort_${id}`] = 1;
    g.rewards.toast({ text: `${ORT_BY_ID[id].name}: ${DING[id].name}`, sub: DING[id].text, color: ORT_BY_ID[id].color, life: 9 });
  }
  /** abgeleitete Listen aus dem Stand */
  private zellenNeu() {
    const d = this.st!, f = this.g.field;
    this.kaefer = []; this.pilze = []; this.blumen = []; this.herd = -1; this.bild = null;
    if (d.id === 'pulver') {
      this.ketten = []; this.lunten.clear();
      d.c.forEach((_, k) => { const n = k % FASS.n === 0 ? this.ketten.push([]) : this.ketten.length; this.ketten[n - 1].push(k); });
    }
    this.tunnel = d.id === 'holz' && !this.g.headless ? d.c.map((_, k) => this.cell(k)).filter(i => i >= 0 && f.isOpen(i)) : [];
  }
  private cell(k: number): number { const p = this.st!.c[k]; return p ? this.g.field.at(p[0], p[1]) : -1; }
  private weg(i: number): boolean { const f = this.g.field; return !f.isAlive(i) || f.solid[i]; }
  /** 1 bis 6 je nach Feldgröße */
  private get gr(): number { return groesse(this.g.field.peak); }
  private get kaeferMax(): number { return Math.round(KAEFER.max * this.gr); }
  private salz(): number { const f = this.g.field; return (f.seed ^ (f.layer * 173)) & 0xffff; }

  /** Feste Plätze im frischen Feld (Eier, Runen, Fässer, Wurzel) */
  private setze() {
    const g = this.g, f = g.field, d = this.st!, s = this.salz(), mid = Math.floor(f.cols / 2);
    const add = (i: number) => { d.c.push([f.x(i), f.y(i)]); d.d.push(0); };
    const plaetze = () => {
      const out: { i: number; w: number }[] = [];
      for (let i = 0; i < f.hp.length; i++) if (f.y(i) > 1 && f.sideOf(i) === 0 && Math.abs(f.x(i) - mid) > 2 && g.regel.isPlain(i)) out.push({ i, w: h3(f.x(i), f.y(i), s + 7) });
      return out.sort((a, b) => a.w - b.w).map(q => q.i);
    };
    const weit = (i: number, min: number) => d.c.every(([x, y]) => Math.abs(x - f.x(i)) + Math.abs(y - f.y(i)) >= min);
    if (d.id === 'nest' || d.id === 'schatz') {
      const n = d.id === 'nest' ? Math.min(GELEGE.most, Math.round(GELEGE.n * Math.sqrt(this.gr))) : RUNEN.n, all = plaetze();
      for (const min of [9, 6, 3]) for (const i of all) if (d.c.length < n && weit(i, min)) add(i);
    } else if (d.id === 'pulver') {
      const all = plaetze();
      for (const i of all) {
        if (d.c.length >= Math.min(FASS.most, Math.round(FASS.chains * this.gr)) * FASS.n) break;
        if (!weit(i, 7)) continue;
        // Kette in eine Richtung, zwei bis vier Spalten Abstand, leicht auf und ab
        const dir = f.x(i) < mid ? 1 : -1, kette = [i];
        while (kette.length < FASS.n) {
          const [x, y] = [f.x(kette[kette.length - 1]), f.y(kette[kette.length - 1])], next: number[] = [];
          for (let dx = 2; dx <= 4; dx++) for (let dy = -2; dy <= 2; dy++) { const j = f.at(x + dx * dir, y + dy); if (j >= 0 && f.y(j) > 1 && f.sideOf(j) === 0 && g.regel.isPlain(j)) next.push(j); }
          if (!next.length) break;
          kette.push(next[Math.floor(h3(x, y, s + 9) * next.length)]);
        }
        if (kette.length === FASS.n) kette.forEach(add);
      }
    } else if (d.id === 'holz') {
      // Anfang oben an der Feldkante, ein Stück neben dem Schacht
      const starts: number[] = [];
      for (let x = 0; x < f.cols; x++) { const a = Math.abs(x - mid), i = f.at(x, 0); if (a >= 4 && a <= 12 && f.sideOf(i) === 0 && !f.solid[i] && !f.isLocked(i) && !f.solid[f.at(x, 1)]) starts.push(i); }
      if (starts.length) add(starts[Math.floor(h3(1, 2, s) * starts.length)]);
    }
  }

  // ------------------------------------------------------------------ Helfer
  /** Einen Block ganz brechen (wie der Grabwurm). true = es ging. */
  private brich(i: number, zeigen = true): boolean {
    const g = this.g, f = g.field;
    if (i < 0 || !f.isMinable(i) || f !== this.field || g.clearT >= 0) return false;
    g.hit(i, f.hp[f.anchor(i)] * 1e3);
    if (f.isAlive(i)) return false;
    if (zeigen && !g.headless && this.tunnel.length < 400) this.tunnel.push(i);
    return true;
  }
  private sieht(i: number): boolean { const g = this.g; return !g.headless && i >= 0 && !g.fog.hidden(i) && g.onScreen(...g.field.center(i)); }
  /** offene Zelle mit Boden und Platz darüber, nahe den Krümeln, nicht im Schacht. Nur für das Bild. */
  private bodenPlatz(meiden: number[], wild: number): number {
    const g = this.g, f = g.field;
    let kx = 0, ky = 0, n = 0, best = -1, bd = Infinity;
    for (const k of g.krumel) if (k.y > 0 && k.y < f.height) { kx += k.x; ky += k.y; n++; }
    if (n) { kx /= n; ky /= n; }
    for (let i = f.cols; i < f.hp.length; i++) {
      if (!f.isOpen(i) || f.isOpen(i + f.cols) || f.sideOf(i) !== 0 || f.isEntry(f.x(i)) || g.fog.hidden(i)) continue;
      if (meiden.some(m => m >= 0 && Math.abs(f.x(m) - f.x(i)) < 4 && Math.abs(f.y(m) - f.y(i)) < 3)) continue;
      // ein paar Schritte neben dem Gedränge, sonst sieht man es vor lauter Krümeln nicht
      const [x, y] = f.center(i), q = Math.abs(Math.hypot(x - kx, y - ky) - 90) + h3(f.x(i), f.y(i), wild) * 90
        + (f.isOpen(i - f.cols) ? 0 : 400) + (g.portals.cells.includes(i) || g.wurm.home === i ? 800 : 0); // Notlösung, wenn sonst nichts frei ist
      if (q < bd) { bd = q; best = i; }
    }
    return best;
  }
  private stehtNoch(i: number): boolean { const f = this.g.field; return i >= 0 && f.isOpen(i) && !(i + f.cols < f.hp.length && f.isOpen(i + f.cols)); }

  /** gewöhnlicher Block im Hauptfeld, mit Grafik nur, wo man auch hinsehen kann */
  private frei(i: number): boolean { const g = this.g; return g.regel.isPlain(i) && g.field.sideOf(i) === 0 && (g.headless || !g.fog.hidden(i)); }

  // ------------------------------------------------------------------ Goldgang
  private stepKaefer(dt: number) {
    const g = this.g, f = g.field, d = this.st!;
    const kn = Math.min(KAEFER.most, Math.round(KAEFER.n * this.gr));
    while (d.n < this.kaeferMax && this.kaefer.length < kn) {
      const i = this.kaeferZiel(-1);
      if (i < 0) return;
      const [x, y] = f.center(i);
      this.kaefer.push({ i, from: [x + (x < 0 ? -70 : 70), y - 50], t: -this.kaefer.length * KAEFER.every / kn });
    }
    for (const k of this.kaefer) {
      k.t += dt;
      if (this.weg(k.i)) { this.fliege(k, k.t % KAEFER.every); continue; }
      if (k.t >= KAEFER.every) { const rest = k.t - KAEFER.every; this.vergolde(k.i); d.n++; this.fliege(k, rest); }
    }
    if (d.n >= this.kaeferMax) this.kaefer = [];
  }
  private kaeferZiel(von: number): number {
    const g = this.g, f = g.field, all = g.exposed().filter(i => this.frei(i) && !this.kaefer.some(k => k.i === i));
    const nah = von < 0 ? [] : all.filter(i => Math.abs(f.x(i) - f.x(von)) + Math.abs(f.y(i) - f.y(von)) < 10);
    const list = nah.length ? nah : all;
    return list.length ? list[Math.floor(rnd() * list.length)] : -1;
  }
  private fliege(k: Kaefer, t: number) {
    const i = this.kaeferZiel(k.i);
    k.from = this.g.field.center(k.i);
    // bricht der Block unter ihm weg, macht er woanders mit dem Rest der Zeit weiter
    k.t = Math.min(t, KAEFER.every - KAEFER.fly - 1);
    if (k.t > KAEFER.fly && !this.g.headless) k.t = 0;
    if (i >= 0) k.i = i;
  }
  private vergolde(i: number): boolean {
    const g = this.g, f = g.field;
    if (!g.regel.isPlain(i)) return false;
    f.special[i] = 'gold'; f.vein[i] = ''; f.flash[i] = 0.5;
    if (this.sieht(i)) { const [x, y] = f.center(i); g.sparkle(x, y, 6); sfx('gild'); }
    return true;
  }

  // ------------------------------------------------------------------ Monsternest
  private stepEier() {
    const g = this.g, d = this.st!;
    for (let k = 0; k < d.c.length; k++) if (!d.d[k] && this.weg(this.cell(k))) this.schluepfe(k, false);
    if (d.z || !d.c.length || d.d.some(q => !q)) return;
    d.z = 1;
    const n = GELEGE.glibber, [x, y] = g.field.center(this.cell(d.c.length - 1));
    g.s.mats.glibber = (g.s.mats.glibber || 0) + n;
    if (g.headless) return;
    g.rewards.toast({ text: 'Alle Gelege geräumt!', sub: `+${n} Glibber`, color: ORT_BY_ID.nest.color });
    g.sparkle(x, y, 10);
  }
  private schluepfe(k: number, hand: boolean) {
    const g = this.g, f = g.field, d = this.st!, i = this.cell(k), types = monstersAt(f.depth(i));
    d.d[k] = 1;
    if (!types.length || !f.isOpen(i) || g.monsters.list.length >= GELEGE.maxMonsters) return;
    g.monsters.spawn(types[Math.floor(rnd() * types.length)], i, false, true);
    if (hand) { const m = g.monsters.list[g.monsters.list.length - 1]; m.stun = GELEGE.stun; m.hp *= GELEGE.hp; }
    const [x, y] = f.center(i);
    g.chips(x, y, '#d8ccf2', 6); g.chips(x, y, '#5f4a8a', 5);
  }

  // ------------------------------------------------------------------ Pilzwald
  private stepPilze(dt: number) {
    const g = this.g;
    while (this.pilze.length < PILZ.n) this.pilze.push({ i: -1, t: PILZ.grow * (0.2 + this.pilze.length / PILZ.n) });
    const suchen = !g.headless && this.seekT <= 0;
    if (suchen) this.seekT = 1.2;
    for (const p of this.pilze) {
      p.t += dt;
      if (suchen && !this.stehtNoch(p.i)) p.i = this.bodenPlatz(this.pilze.map(q => q.i), Math.floor(g.time) & 255);
      if (p.t >= PILZ.grow) this.platze(p, p.t - PILZ.grow, false);
    }
  }
  private platze(p: Boden, rest: number, hand: boolean) {
    const g = this.g, i = p.i;
    this.boost = Math.min(PILZ.cap, Math.max(0, this.boost) + (hand ? PILZ.hand : PILZ.dur));
    p.t = rest; p.i = -1; this.seekT = Math.min(this.seekT, 0.8);
    if (!this.sieht(i)) return;
    const [x, y] = g.field.center(i);
    for (const c of ['#ffc874', '#e88452', '#ffdcb4']) g.chips(x, y - 8, c, 7);
    g.ring(x, y - 6, '#f8b07c', hand ? 40 : 28);
    if (hand) g.float(x, y - 24, 'Flinke Krümel!', '#ffc874', 8);
    sfx('pop', 0.7);
  }

  // ------------------------------------------------------------------ Schatzkammer
  private stepRunen(dt: number) {
    const g = this.g, f = g.field, d = this.st!;
    for (let k = 0; k < Math.min(RUNEN.n, d.c.length) && d.z === 0; k++) {
      const i = this.cell(k);
      if (d.d[k] || !this.weg(i)) continue;
      d.d[k] = 1;
      const n = d.d.filter(q => q).length, [x, y] = f.center(i);
      if (!g.headless) {
        g.sparkle(x, y, 8); g.ring(x, y, '#ffb84a', 18);
        g.float(x, y - 14, `Rune ${n} von ${d.c.length}`, '#ffd27a', 9);
        if (g.onScreen(x, y)) sfx('klang', 1 + n * 0.125);
      }
      if (n < d.c.length) continue;
      // die Truhe taucht dort auf, wo die letzte Rune war, und steht auf dem nächsten Boden
      let b = i;
      while (f.isOpen(b) && f.isOpen(b + f.cols) && b + f.cols < f.hp.length) b += f.cols;
      d.z = 1; d.c.push([f.x(b), f.y(b)]); d.d.push(1);
      this.truheT = 0;
      if (!g.headless) g.rewards.toast({ text: 'Die Runen-Truhe ist da!', sub: 'Klick sie an, sonst öffnen sie die Krümel.', color: '#ffb84a' });
    }
    this.truheT += dt;
    if (d.z !== 1) return;
    const c = d.c[d.c.length - 1], i = f.at(c[0], c[1]);
    if (!g.headless && f.isOpen(i) && f.isOpen(i + f.cols) && i + f.cols < f.hp.length) c[1]++;
    if (g.headless || this.truheT >= RUNEN.wait) this.oeffne(false);
  }
  private oeffne(hand: boolean) {
    const g = this.g, d = this.st!, f = this.field === g.field ? g.field : null, i = this.cell(d.c.length - 1);
    d.z = 2; this.truheT = 0;
    const v = g.px.oreFor(RUNEN.sec * (hand ? RUNEN.hand : 1), 1), [x, y] = f && i >= 0 ? f.center(i) : [0, 40];
    g.addOre(v, x, y, true);
    if (g.headless) return;
    g.sparkle(x, y - 4, 16);
    for (const c of ['#ffe68c', '#d99a2e']) g.chips(x, y - 8, c, 8);
    g.float(x, y - 26, `Truhe: +${oreTxt(v)}`, '#ffe08a', 10);
    if (g.onScreen(x, y)) sfx(hand ? 'win' : 'coin');
  }

  // ------------------------------------------------------------------ Pulverkammer
  private stepFass(dt: number) {
    const g = this.g, f = g.field, d = this.st!;
    this.ketten.forEach((kette, n) => {
      const l = this.lunten.get(n);
      if (!l) {
        // nach dem Laden sind schon gesprengte Fässer erledigt; bricht sonst eins weg, zündet es die Kette
        const k = kette.findIndex(q => !d.d[q] && this.weg(this.cell(q)));
        if (k >= 0) this.zuende(n, k, false);
        return;
      }
      l.t += dt;
      for (let k = 0; k < kette.length; k++) {
        if (l.done[k] || l.t < Math.abs(k - l.start) * FASS.gap) continue;
        l.done[k] = true;
        if (d.d[kette[k]]) continue;
        d.d[kette[k]] = 1;
        const i = this.cell(kette[k]), x = f.x(i), y = f.y(i);
        const [cx, cy] = f.center(i);
        g.boom(cx, cy, l.hand ? 36 : 24, 0.8);
        this.brich(i);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && Math.hypot(dx, dy) < (l.hand ? 2.5 : 1.5) && x + dx >= 0 && x + dx < f.cols && f.sideOf(f.at(x + dx, y + dy)) === 0) this.brich(f.at(x + dx, y + dy));
      }
    });
  }
  private zuende(n: number, k: number, hand: boolean) {
    const kette = this.ketten[n];
    this.lunten.set(n, { t: 0, start: k, done: kette.map(q => !!this.st!.d[q]), hand });
    if (this.sieht(this.cell(kette[k]))) sfx('glimm');
  }

  // ------------------------------------------------------------------ Kristallgarten
  private stepBlumen(dt: number) {
    const g = this.g, f = g.field, d = this.st!;
    d.t += dt;
    if (d.t >= BLUME.every / this.gr) {
      d.t -= BLUME.every / this.gr;
      if (d.n < BLUME.max * this.gr) {
        const all = g.exposed().filter(i => this.frei(i) && !this.blumen.some(b => b.i === i));
        // nicht auf die weichsten Blöcke, die brechen gleich weg
        all.sort((a, b) => f.hp[b] - f.hp[a]);
        if (all.length) { d.n++; this.blumen.push({ i: all[Math.floor(rnd() * Math.ceil(all.length / 1.5))], t: 0, hand: false }); }
      }
    }
    for (const b of [...this.blumen]) {
      if (g.field !== f || g.clearT >= 0) return;
      b.t += dt;
      if (this.weg(b.i)) {
        this.blumen = this.blumen.filter(q => q !== b);
        if (b.t < BLUME.grow) { // zu früh abgebaut: kommt später woanders wieder
          d.n--;
          if (this.sieht(b.i)) { const [x, y] = f.center(b.i); g.chips(x, y, '#66c88c', 5); }
        } else this.strahle(b);
      } else if (b.t >= BLUME.burst) { this.blumen = this.blumen.filter(q => q !== b); this.strahle(b); }
    }
  }
  private strahle(b: Blume) {
    const g = this.g, f = g.field, x = f.x(b.i), y = f.y(b.i), [cx, cy] = f.center(b.i), len = b.hand ? BLUME.hand : BLUME.len;
    const dmg = b.hand ? 0 : blumeDmg(g.st.dps, this.gr);
    if (b.hand) this.brich(b.i, false); else g.hit(b.i, dmg);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let n = 0, q = 0;
      for (q = 1; q <= BLUME.reach && n < len; q++) {
        const i = f.at(x + dx * q, y + dy * q);
        if (i < 0 || f.solid[i] || f.sideOf(i) !== 0) break;
        if (f.isAlive(i)) {
          if (!f.isMinable(i)) break;
          if (b.hand) { if (!this.brich(i)) break; } else g.hit(i, dmg);
        }
        n++;
        if (g.field !== f || g.clearT >= 0) return;
      }
      if (!g.headless) this.strahlen.push({ x: cx, y: cy, x2: cx + dx * (q - 0.5) * BLOCK, y2: cy + dy * (q - 0.5) * BLOCK, t: 0 });
    }
    if (!this.sieht(b.i)) return;
    for (const c of ['#a4eeb4', '#3a9a6c']) g.chips(cx, cy, c, 7);
    sfx('klang', 1.25);
  }

  // ------------------------------------------------------------------ Ruhige Höhle
  private stepTee(dt: number) {
    const g = this.g, d = this.st!;
    if (this.boost <= 0) d.t += dt;
    if (!g.headless && this.seekT <= 0) { this.seekT = 1.2; if (!this.stehtNoch(this.herd)) this.herd = this.bodenPlatz([], 3); }
    if (d.t >= TEE.every) { d.t -= TEE.every; this.schenke(false); }
  }
  private schenke(hand: boolean) {
    const g = this.g;
    this.boost = TEE.dur;
    for (const k of g.krumel) { k.energy += TEE.energy; if (k.mode === 'work' && k.rest > 0.3 && !k.playing) k.rest = 0.3; }
    if (!this.sieht(this.herd)) return;
    const [x, y] = g.field.center(this.herd);
    g.float(x, y - 28, hand ? 'Tee für alle!' : 'Der Kessel pfeift', '#ffcf9a', 8);
    g.ring(x, y - 6, '#f0a860', 30);
    sfx('chime');
  }

  // ------------------------------------------------------------------ Wurzelwald
  private stepWurzel(dt: number) {
    const d = this.st!;
    this.wuchs = Math.min(1, this.wuchs + dt * 1.6);
    if (d.z < 0) return; // ausgewachsen
    d.z = Math.max(0, d.z - dt); // Pause bis zum nächsten Klick
    d.t += dt;
    const every = WURZEL.every / Math.sqrt(this.gr);
    if (d.t >= every) { d.t -= every; this.wachse(); }
  }
  private wachse(): boolean {
    const g = this.g, f = g.field, d = this.st!;
    if (!d.c.length || d.z < 0) return false;
    const frei = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && y < f.rows && !f.solid[i] && f.sideOf(i) === 0 && (f.isOpen(i) || f.isMinable(i)) && !f.isGiga(i); };
    // durch schon offene Zellen wächst sie im selben Zug weiter
    for (let k = 0; k < 4; k++) {
      const next = d.n < Math.min(WURZEL.most, WURZEL.max * this.gr) && d.c.length < WURZEL.len ? wurzelSchritt(d.c, frei, h3(d.c.length, 5, this.salz())) : null;
      const [lx, ly] = d.c[d.c.length - 1], tip = f.at(lx, ly);
      if (!next) {
        d.z = -1; this.wuchs = 1; this.bild = null;
        this.holz(wurzelHolz(d.n, g.st.build.woodPerTree, true), tip);
        return false;
      }
      d.c.push(next); d.d.push(0);
      this.wuchs = 0;
      const i = f.at(next[0], next[1]);
      if (f.isAlive(i)) {
        const ok = this.brich(i);
        if (g.field !== f) return true;
        if (!ok) { d.c.pop(); d.d.pop(); d.z = -1; return false; }
        d.n++;
        this.holz(wurzelHolz(d.n, g.st.build.woodPerTree), i);
        if (this.sieht(i)) sfx('ranke');
        return true;
      }
      if (!g.headless) this.tunnel.push(i);
    }
    return true;
  }
  private holz(n: number, i: number) {
    const g = this.g;
    if (!n) return;
    g.s.mats.holz = (g.s.mats.holz || 0) + n;
    if (!this.sieht(i)) return;
    const [x, y] = g.field.center(i);
    g.float(x, y - 14, `+${n} Holz`, '#e0b070', 8);
  }

  // ------------------------------------------------------------------ Klick und Maus
  /** Was liegt unter der Maus und wartet auf einen Klick? */
  private wo(x: number, y: number): Wo | null {
    const g = this.g, f = g.field, d = this.st;
    if (!d || f !== this.field || f.appear < 1 || g.clearT >= 0) return null;
    let best: Wo | null = null, bd = Infinity;
    const probe = (i: number, k: number, text: string, r = 10, oy = 0) => {
      if (i < 0 || g.fog.hidden(i)) return;
      const [cx, cy] = f.center(i), q = Math.max(Math.abs(cx - x), Math.abs(cy + oy - y));
      if (q <= r && q < bd) { bd = q; best = { x: cx, y: cy + oy, r, k, text }; }
    };
    if (d.id === 'gold') this.kaefer.forEach((k, n) => { if (k.t >= KAEFER.ready) probe(k.i, n, 'Klick: gleich vergolden'); });
    else if (d.id === 'nest') d.c.forEach((_, k) => { const i = this.cell(k); if (!d.d[k] && f.exposed[i]) probe(i, k, 'Klick: aufbrechen'); });
    else if (d.id === 'pilz') this.pilze.forEach((p, n) => { if (p.t >= PILZ.grow * PILZ.ripe) probe(p.i, n, 'Klick: Sporen verteilen', 14, -7); });
    else if (d.id === 'schatz') { if (d.z === 1) probe(this.cell(d.c.length - 1), 0, 'Klick: Truhe öffnen', 15, -7); }
    else if (d.id === 'pulver') this.ketten.forEach((kette, n) => { if (!this.lunten.has(n)) kette.forEach((q, k) => { const i = this.cell(q); if (!d.d[q] && f.exposed[i]) probe(i, n * 10 + k, 'Klick: Lunte anzünden'); }); });
    else if (d.id === 'kristall') this.blumen.forEach((b, n) => { if (b.t >= BLUME.grow) probe(b.i, n, 'Klick: Strahlen auslösen'); });
    else if (d.id === 'rast') { if (this.boost <= 0 && d.t >= TEE.every * TEE.ready) probe(this.herd, 0, 'Klick: Tee einschenken', 15, -7); }
    else if (d.id === 'holz' && d.z === 0 && d.c.length) probe(this.cell(d.c.length - 1), 0, 'Klick: wachsen lassen', 13);
    return best;
  }
  hover(x: number, y: number): boolean { return !!(this.over = this.wo(x, y)); }
  click(x: number, y: number): boolean {
    const w = this.wo(x, y), g = this.g, f = g.field, d = this.st;
    if (!w || !d) return false;
    this.over = null;
    if (d.id === 'gold') {
      const k = this.kaefer[w.k], i = k.i;
      this.vergolde(i);
      let n = 0;
      for (const j of [...f.neighbors(i)]) if (n < KAEFER.hand && this.vergolde(j)) n++;
      d.n++;
      const [cx, cy] = f.center(i);
      g.float(cx, cy - 14, n ? `${n + 1}× vergoldet` : 'Vergoldet', '#ffe08a', 9);
      this.fliege(k, 0);
      if (d.n >= this.kaeferMax) this.kaefer = [];
    } else if (d.id === 'nest') { if (this.brich(this.cell(w.k)) && this.field === g.field) this.schluepfe(w.k, true); }
    else if (d.id === 'pilz') this.platze(this.pilze[w.k], 0, true);
    else if (d.id === 'schatz') this.oeffne(true);
    else if (d.id === 'pulver') this.zuende(Math.floor(w.k / 10), w.k % 10, true);
    else if (d.id === 'kristall') { const b = this.blumen[w.k]; b.hand = true; this.blumen = this.blumen.filter(q => q !== b); this.strahle(b); }
    else if (d.id === 'rast') { d.t = 0; this.schenke(true); }
    else if (d.id === 'holz') { d.z = WURZEL.pause; for (let n = 0; n < WURZEL.hand && this.field === g.field && d.z >= 0 && this.wachse(); n++); }
    return true;
  }

  // ------------------------------------------------------------------ Bild
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, d = this.st, t = g.time;
    if (!d || f !== this.field) return;
    this.leuchte();
    const da = (i: number) => i >= 0 && g.inView(...f.center(i), 30);
    /** steht auf dem Boden der Zelle i (Bild 32×32, unterste Zeile = Boden) */
    const steht = (name: string, i: number, frame?: number, o = {}) => { const [x, y] = f.center(i); drawSprite(ctx, 'ortding', name, t, x, y - 8, frame === undefined ? o : { frame, ...o }); };
    switch (d.id) {
      case 'nest': d.c.forEach((_, k) => {
        const i = this.cell(k);
        if (d.d[k] || !da(i) || !f.isAlive(i)) return;
        const [x, y] = f.center(i), regt = f.hp[i] < f.maxHp[i] || Math.sin(t * 0.9 + k * 2) > 0.7;
        drawSprite(ctx, 'ortding', 'gelege', 0, x, y, { frame: regt ? 1 : 0 });
      }); break;
      case 'schatz':
        for (let k = 0; k < Math.min(RUNEN.n, d.c.length); k++) { const i = this.cell(k); if (!d.d[k] && da(i) && f.isAlive(i)) drawSprite(ctx, 'ortding', 'rune', 0, ...f.center(i), { frame: k % 3 }); }
        if (d.z && d.c.length > RUNEN.n - 1) { const i = this.cell(d.c.length - 1); if (da(i) && (d.z === 1 || this.truheT < 6)) steht('truhe', i, d.z - 1); }
        break;
      case 'pulver': this.renderFass(ctx, da); break;
      case 'holz': this.renderWurzel(ctx); break;
      case 'pilz': for (const p of this.pilze) if (da(p.i)) { const q = p.t / PILZ.grow; steht('pilz', p.i, q < 0.35 ? 0 : q < PILZ.ripe ? 1 : 2); } break;
      case 'kristall': for (const b of this.blumen) if (da(b.i)) { const q = b.t / BLUME.grow; drawSprite(ctx, 'ortding', 'blume', 0, ...f.center(b.i), { frame: q < 0.35 ? 0 : q < 1 ? 1 : 2 }); } break;
    }
  }
  /** Dinge, auf die man klicken kann, liegen nie im Dunkeln */
  private leuchte() {
    const g = this.g, f = g.field, d = this.st!, L = g.ambience.lights;
    const an = (i: number, r: number, oy = 0) => { if (i < 0 || g.fog.hidden(i)) return; const [x, y] = f.center(i); if (g.inView(x, y, r)) L.push([x, y + oy, r]); };
    if (d.id === 'gold') for (const k of this.kaefer) { if (k.t > 0) an(k.i, 34); }
    if (d.id === 'nest' || d.id === 'pulver' || (d.id === 'schatz' && !d.z)) d.c.forEach((_, k) => { if (!d.d[k]) an(this.cell(k), 32); });
    if (d.id === 'schatz' && d.z === 1) an(this.cell(d.c.length - 1), 56, -6);
    if (d.id === 'pilz') for (const p of this.pilze) an(p.i, 44, -6);
    if (d.id === 'rast') an(this.herd, 72);
    if (d.id === 'kristall') for (const b of this.blumen) an(b.i, 34);
    if (d.id === 'holz' && d.c.length) for (let k = d.c.length - 1; k >= 0; k -= 4) an(this.cell(k), k === d.c.length - 1 ? 44 : 36);
    const o = this.over;
    if (o) for (const x of [-44, 0, 44]) L.push([o.x + x, o.y - o.r - 9, 40]);
  }
  private renderFass(ctx: CanvasRenderingContext2D, da: (i: number) => boolean) {
    const g = this.g, f = g.field, d = this.st!;
    this.ketten.forEach((kette, n) => {
      const l = this.lunten.get(n);
      for (let k = 0; k < kette.length - 1; k++) {
        const a = this.cell(kette[k]), b = this.cell(kette[k + 1]);
        if ((!da(a) && !da(b)) || (d.d[kette[k]] && d.d[kette[k + 1]])) continue;
        const [x1, y1] = f.center(a), [x2, y2] = f.center(b), my = Math.max(y1, y2) + 4, mx = (x1 + x2) / 2;
        // wie weit ist dieses Stück schon abgebrannt (0..1), und von welcher Seite?
        let q = 0, links = true;
        if (l) { links = k >= l.start; q = Math.max(0, Math.min(1, l.t / FASS.gap - (links ? k - l.start : l.start - k - 1))); }
        else if (d.d[kette[k]] || d.d[kette[k + 1]]) continue;
        if (q >= 1) continue;
        const von = links ? q : 0, bis = links ? 1 : 1 - q;
        const stueck = (col: string, oy: number, size: number) => {
          ctx.fillStyle = col;
          drawPixelLine(ctx, x1, y1 + oy, mx, my + oy, Math.min(1, von * 2), Math.min(1, bis * 2), size);
          drawPixelLine(ctx, mx, my + oy, x2, y2 + oy, Math.max(0, von * 2 - 1), Math.max(0, bis * 2 - 1), size);
        };
        stueck('#120c1c', 0, 3); stueck('#a8866e', 0, 1);
        if (!l || q <= 0) continue;
        const p = links ? q : 1 - q, sx = Math.round(p < 0.5 ? x1 + (mx - x1) * p * 2 : mx + (x2 - mx) * (p * 2 - 1)), sy = Math.round(p < 0.5 ? y1 + (my - y1) * p * 2 : my + (y2 - my) * (p * 2 - 1));
        ctx.fillStyle = '#ff9a4a'; ctx.fillRect(sx - 2, sy, 5, 1); ctx.fillRect(sx, sy - 2, 1, 5);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }
      kette.forEach((q, k) => { const i = this.cell(q); if (!d.d[q] && da(i) && f.isAlive(i)) drawSprite(ctx, 'ortding', 'fass', 0, ...f.center(i), { frame: l && !l.done[k] && l.t > (Math.abs(k - l.start) - 0.5) * FASS.gap ? 1 : 0 }); });
    });
  }
  private renderWurzel(ctx: CanvasRenderingContext2D) {
    const d = this.st!, f = this.g.field;
    if (!d.c.length || typeof document === 'undefined') return;
    const q = Math.ceil(this.wuchs * 4) / 4, key = `${d.c.length}|${q}|${d.z < 0}`;
    if (this.bild?.key !== key) {
      const b = wurzelBild(d.c, this.salz() % 97, Math.max(0.25, q), d.z < 0), cv = this.bild?.cv ?? document.createElement('canvas');
      cv.width = b.w; cv.height = b.h;
      const c = cv.getContext('2d')!;
      b.px.forEach((col, i) => { if (col) { c.fillStyle = col; c.fillRect(i % b.w, Math.floor(i / b.w), 1, 1); } });
      this.bild = { key, x: b.x, y: b.y, cv };
    }
    const b = this.bild!, sy = Math.max(0, -b.y); // nicht über die Feld-Oberkante hinaus
    ctx.drawImage(b.cv, 0, sy, b.cv.width, b.cv.height - sy, Math.round(f.left) + b.x, b.y + sy, b.cv.width, b.cv.height - sy);
  }
  /** über den Krümeln: Käfer, Strahlen, Sporen und der Hinweis unter der Maus */
  renderFront(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, d = this.st, t = g.time;
    if (!d || f !== this.field) return;
    for (const k of this.kaefer) {
      if (k.t < 0 || g.fog.hidden(k.i)) continue;
      const [x, y] = f.center(k.i), q = Math.min(1, k.t / KAEFER.fly);
      if (!g.inView(x, y, 90)) continue;
      if (q < 1) {
        const e = q * q * (3 - 2 * q), fx = k.from[0] + (x - k.from[0]) * e, fy = k.from[1] + (y - k.from[1]) * e - Math.sin(q * Math.PI) * 16;
        drawSprite(ctx, 'ortding', 'kaefer_flug', t, Math.round(fx), Math.round(fy));
      } else {
        // putzt den Block: kleine Goldpunkte, kurz vor dem Vergolden mehr
        const p = k.t / KAEFER.every, wackel = Math.round(Math.sin(t * 2.2 + k.i) * 2);
        ctx.fillStyle = '#ffe08a';
        for (let n = 0; n < Math.floor(p * 7); n++) { const a = h3(n, k.i, 5) * 13 - 6, b = h3(n, k.i, 6) * 13 - 6; if (Math.sin(t * 1.5 + n) > -0.3) ctx.fillRect(Math.round(x + a), Math.round(y + b), 1, 1); }
        drawSprite(ctx, 'ortding', 'kaefer', t, Math.round(x) + wackel, Math.round(y) - 1);
      }
    }
    // der Kessel steht vor den Krümeln, sonst verschwindet er im Gedränge
    if (d.id === 'rast' && this.herd >= 0 && !g.fog.hidden(this.herd)) {
      const [x, y] = f.center(this.herd);
      if (g.inView(x, y, 90)) drawSprite(ctx, 'ortding', this.boost > 0 || d.t >= TEE.every * TEE.ready ? 'kessel_voll' : 'kessel', t, x, y - 8);
    }
    for (const s of this.strahlen) {
      const q = s.t / 0.7, hin = Math.min(1, q * 4);
      if (!g.inView((s.x + s.x2) / 2, (s.y + s.y2) / 2, 100)) continue;
      ctx.globalAlpha = Math.ceil((1 - q) * 4) / 4 * 0.8;
      ctx.fillStyle = '#1f6a50'; drawPixelLine(ctx, s.x, s.y, s.x2, s.y2, 0, hin, 5);
      ctx.fillStyle = '#66c88c'; drawPixelLine(ctx, s.x, s.y, s.x2, s.y2, 0, hin, 3);
      ctx.fillStyle = '#d2f8d8'; drawPixelLine(ctx, s.x, s.y, s.x2, s.y2, 0, hin, 1);
      ctx.globalAlpha = 1;
    }
    if (this.boost > 0 && g.zoom >= 0.9) {
      // Sporen bzw. Teedampf um jeden Krümel
      const spore = d.id === 'pilz';
      ctx.globalAlpha = Math.min(1, this.boost) * 0.85;
      for (const k of g.krumel) {
        if (k.y < 0 || k.mode !== 'work' || !g.inView(k.x, k.y, 12)) continue;
        for (let n = 0; n < 3; n++) {
          const p = (t * 0.7 + n / 3 + k.phase) % 1;
          ctx.fillStyle = spore ? (n ? '#ffc874' : '#e88452') : '#d8cbd6';
          ctx.fillRect(Math.round(k.x + Math.sin(p * 6 + n * 2) * (spore ? 7 : 2) + (spore ? 0 : 1)), Math.round(k.y - (spore ? 2 + n * 4 : 11) - p * 8), 1, spore ? 1 : 2);
        }
      }
      ctx.globalAlpha = 1;
    }
    const o = this.over;
    if (!o) return;
    ctx.fillStyle = '#ffe6b0';
    ctx.globalAlpha = 0.9; drawPixelRing(ctx, o.x, o.y, o.r + 3); ctx.globalAlpha = 1;
    ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'center';
    outlined(ctx, o.text, o.x, o.y - o.r - 7);
  }
  /** Licht: sanfter Schein, bei Runen und Gelegen auch durch den Nebel, damit man weiß, wo es hingeht. */
  light(c: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, d = this.st, t = g.time;
    if (!d || f !== this.field) return;
    const rgb = LICHT[d.id];
    const an = (i: number, r: number, a: number, oy = 0) => { if (i < 0) return; const [x, y] = f.center(i); if (g.inView(x, y + oy, r)) glow(c, x, y + oy, r, rgb, a); };
    if (d.id === 'gold') for (const k of this.kaefer) { if (k.t > KAEFER.fly && !g.fog.hidden(k.i)) an(k.i, 20, 0.12 + 0.2 * k.t / KAEFER.every); }
    if (d.id === 'nest' || d.id === 'schatz') d.c.forEach((_, k) => { if (!d.d[k]) an(this.cell(k), 28, 0.28 + 0.05 * Math.sin(t * 0.9 + k * 2)); });
    if (d.id === 'schatz' && d.z === 1) an(this.cell(d.c.length - 1), 44, 0.3, -6);
    if (d.id === 'pilz') for (const p of this.pilze) if (p.t > PILZ.grow * PILZ.ripe) an(p.i, 30, 0.2, -8);
    if (d.id === 'rast') an(this.herd, 56, 0.34 + Math.sin(t * 7) * 0.02, 0);
    if (d.id === 'kristall') for (const b of this.blumen) an(b.i, 26, 0.1 + 0.2 * Math.min(1, b.t / BLUME.grow));
    if (d.id === 'pulver') this.lunten.forEach((l, n) => { const e = this.ketten[n]; if (l.t < e.length * FASS.gap) e.forEach((q, k) => { if (!d.d[q] && l.t > (Math.abs(k - l.start) - 1) * FASS.gap) an(this.cell(q), 24, 0.25); }); });
    if (d.id === 'holz' && d.c.length && d.z < 0) an(this.cell(d.c.length - 1), 26, 0.2);
  }
}
