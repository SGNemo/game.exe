// Runde 15 „Leben & Glück“: drei neue Krümel-Arten mit sichtbarer Fähigkeit.
// - Pilz-Krümel pflanzen Pilze an freie Block-Seiten. Die Pilze wachsen sichtbar und platzen dann
//   (Schaden auf den Block und seine Nachbarn); mit etwas Glück keimt nebenan ein neuer Pilz.
// - Imker-Krümel haben Bienen, die zu Blöcken in der Nähe fliegen und sie anknabbern.
// - Spiegel-Krümel machen die Fähigkeit einer anderen Art im Schwarm nach.
// - Flausch-Krümel (flauschiger Schnee-Krümel) werfen Schneebälle im Bogen auf Blöcke in der Nähe.
// Zahlen in stats.ts (pilz*, bee*, mirror*), alle Upgrades mit Höchststufe.
// Spiel-Logik läuft auch ohne Grafik (Bot); Zeitgeber nehmen den Rest mit (stimmt auch bei dt = 0,2 s).
import { FX } from './fx';
import { BLOCK } from './field';
import { wsfx } from '../sfx';
import { KIND_NAME, type Game, type KKind, type Krumel } from './game';
import { BEE_EVERY, BEE_R, BEE_REACH, BEE_SPEED, BEE_STINGS, MAX_BEES, MAX_SHROOMS, MAX_SNOWBALLS, MIRRORABLE, PLANT_N, SHROOM_GENS, SNOW_FLIGHT, SNOW_GAP, SNOW_R, SNOW_SPLASH } from '../data/lifekinds';

const rnd = Math.random;
/** Pilz-Sorten (nur Optik, fest per Zelle): Fliegenpilz, Steinpilz, Glückspilz (leuchtet golden). */
const SHROOM_LOOK = [
  { cap: '#d8584a', hi: '#f08070', lo: '#94302c', dot: '#fff4e0' },
  { cap: '#a8703c', hi: '#d09858', lo: '#6a4424', dot: '' },
  { cap: '#f2c04a', hi: '#ffe08a', lo: '#b8822c', dot: '#fff8d8' },
];

export interface Shroom { i: number; t: number; max: number; p: number; sx: number; sy: number; gen: number; look: number }
/** Schneeball im Flug: wartet `wait` s, fliegt dann in `max` s im Bogen von (x0,y0) zum Block i. */
export interface Snowball { o: Krumel; x0: number; y0: number; i: number; t: number; max: number; wait: number; p: number; spin: number }
export interface Bee { o: Krumel; x: number; y: number; i: number; t: number; n: number; ph: number }

const h2 = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export class LifeKinds {
  shrooms: Shroom[] = [];
  bees: Bee[] = [];
  /** zuletzt gespiegelte Art je Spiegel-Krümel (für die Anzeige über dem Kopf) */
  mirrored = new Map<Krumel, { kind: KKind; t: number }>();
  snowballs: Snowball[] = [];
  /** Zähler für den Bot/Tests: wie oft jede Fähigkeit wirkte */
  count = { plants: 0, pops: 0, early: 0, sprouts: 0, stings: 0, mirrors: 0, snowballs: 0 };

  constructor(private g: Game) {}

  clear() { this.shrooms = []; for (const b of this.bees) b.i = -1; this.mirrored.clear(); this.snowballs = []; }

  // ---------------- Pilz ----------------
  /** Freie Seite eines Blocks (dort wächst der Pilz), oder null. */
  private openSide(i: number): [number, number] | null {
    const f = this.g.field, x0 = f.x(i), y0 = f.y(i);
    const openAt = (j: number) => j >= 0 && !f.solid[j] && (f.hp[j] <= 0 || !f.built(j));
    // lieber oben (Pilz steht aufrecht), sonst seitlich (Baumpilz), zuletzt hängend
    const order: [number, number][] = rnd() < 0.6 ? [[0, -1], [-1, 0], [1, 0], [0, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dy] of order) if (openAt(f.at(x0 + dx, y0 + dy))) return [dx, dy];
    return null;
  }
  private canHost(i: number, k: Krumel | null) {
    const f = this.g.field;
    return f.isAlive(i) && !f.isLocked(i) && !f.solid[i] && !!f.exposed[i] && (!k || !this.g.tooHard(i, k)) && !this.shrooms.some(s => s.i === i);
  }
  /** Pilz-Krümel: pflanzt einen Pilz an seinen Block oder einen Nachbarn. */
  plant(k: Krumel) {
    const g = this.g, f = g.field, t = k.target;
    if (t < 0 || !f.isAlive(t) || this.shrooms.length >= MAX_SHROOMS) return;
    // Sporen fliegen 1-3 Blöcke weit, am liebsten an einen Block, an dem gerade niemand gräbt
    // (sonst ist er weg, bevor der Pilz reif ist)
    const x0 = f.x(t), y0 = f.y(t), free: number[] = [], busy: number[] = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || j === t || !this.canHost(j, k)) continue;
      (g.claims[j] ? busy : free).push(j);
    }
    const cand = free.length ? free : busy.length ? busy : this.canHost(t, k) ? [t] : [];
    if (!cand.length) return;
    // zwei Pilze je Wurf (gut zu sehen), Schaden je Pilz
    for (let n = 0; n < PLANT_N && cand.length && this.shrooms.length < MAX_SHROOMS; n++) {
      const i = cand.splice(Math.floor(rnd() * cand.length), 1)[0];
      if (!this.sprout(i, g.power(k) * g.st.pilzMult, 0)) continue;
      k.cast = 0.6;
      const [cx, cy] = f.center(i);
      if (!g.headless) {
        this.spores(cx, cy, 4);
        g.bolts.push({ x1: k.x, y1: k.y - 8, x2: cx, y2: cy, life: 0.3, color: '216,244,176', straight: true, w: 1 });
        if (n === 0 && rnd() < 0.3) g.float(cx, cy - 12, 'PFLANZ!', '#c8f0a0', 6);
      }
    }
  }
  private sprout(i: number, p: number, gen: number) {
    const side = this.openSide(i);
    if (!side) return false;
    const look = h2(i, this.g.field.layer) < 0.15 ? 2 : h2(i + 7, gen) < 0.45 ? 1 : 0;
    const max = this.g.st.pilzGrow * (0.85 + rnd() * 0.3);
    this.shrooms.push({ i, t: max, max, p, sx: side[0], sy: side[1], gen, look });
    if (gen > 0) this.count.sprouts++; else this.count.plants++;
    return true;
  }
  private updateShrooms(dt: number) {
    const g = this.g, f = g.field;
    if (!this.shrooms.length) return;
    const pop: Shroom[] = [], early: Shroom[] = [];
    this.shrooms = this.shrooms.filter(s => {
      if (!f.isAlive(s.i)) { early.push(s); return false; } // Block weg: Pilz platzt früh (halbe Kraft auf die Nachbarn)
      s.t -= dt;
      if (s.t > 0) return true;
      pop.push(s);
      return false;
    });
    for (const s of pop) this.burst(s);
    for (const s of early) this.burstEarly(s);
  }
  private burst(s: Shroom) {
    const g = this.g, f = g.field, st = g.st;
    const [cx, cy] = f.center(s.i);
    const nb = f.neighbors(s.i);
    g.hit(s.i, s.p);
    for (const j of nb) g.hit(j, s.p * 0.5);
    this.count.pops++;
    // Glück: nebenan keimt ein neuer Pilz (etwas schwächer)
    if (s.gen < SHROOM_GENS && this.shrooms.length < MAX_SHROOMS && rnd() < st.pilzChain) {
      const cand = [s.i, ...nb].filter(j => this.canHost(j, null));
      if (cand.length) this.sprout(cand[Math.floor(rnd() * cand.length)], s.p * 0.8, s.gen + 1);
    }
    if (g.headless) return;
    const [ox, oy] = this.anchorPx(s);
    this.spores(ox, oy, s.look === 2 ? 14 : 9);
    g.ring(ox, oy, s.look === 2 ? '#ffe08a' : '#c8f0a0', 14);
    if (rnd() < 0.35) g.float(cx, cy - 12, s.look === 2 ? 'GLÜCK!' : 'PUFF!', s.look === 2 ? '#ffe08a' : '#d8f4b0', 7);
    if (g.onScreen(cx, cy)) wsfx('pip', 1.9 + rnd() * 0.3);
  }
  private burstEarly(s: Shroom) {
    const g = this.g, f = g.field;
    for (const j of f.neighbors(s.i)) g.hit(j, s.p * (0.5 + 0.5 * Math.min(1, 1 - s.t / s.max)));
    this.count.early++;
    if (g.headless) return;
    const [ox, oy] = this.anchorPx(s);
    this.spores(ox, oy, 5);
  }
  /** Sporen: kleine, langsam steigende Punkte (grün/gold). */
  private spores(x: number, y: number, n: number) {
    const g = this.g;
    for (let m = 0; m < n && g.parts.length < FX.cap; m++) {
      g.parts.push({ k: 'dot', x: x + (rnd() - 0.5) * 8, y: y + (rnd() - 0.5) * 6, vx: (rnd() - 0.5) * 18, vy: -8 - rnd() * 14, life: 0.9, max: 0.9,
        color: rnd() < 0.5 ? '#d8f4b0' : '#ffe08a', size: 1, grav: -4 });
    }
  }
  /** Fuß des Pilzes in Weltkoordinaten (Mitte der freien Seite). */
  private anchorPx(s: Shroom): [number, number] {
    const [cx, cy] = this.g.field.center(s.i);
    return [cx + s.sx * BLOCK / 2, cy + s.sy * BLOCK / 2];
  }

  /** Pilze zeichnen: wachsen in Stufen, kurz vor dem Platzen schwellen sie sanft an (kein Blinken). */
  renderShrooms(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    for (const s of this.shrooms) {
      const [ax, ay] = this.anchorPx(s);
      if (!g.onScreen(ax, ay)) continue;
      const q = Math.min(1, 1 - s.t / s.max);
      const L = SHROOM_LOOK[s.look];
      const swell = q > 0.8 ? (q - 0.8) * 5 : 0;
      // Runde 16: größer und gut sichtbar (Hut-Radius 3..8 px, dicker Stiel)
      const r = 3 + Math.floor(q * 4) + (swell > 0.5 ? 1 : 0);
      const x = Math.round(ax), y = Math.round(ay);
      const off = (Math.floor(h2(s.i, 3) * 5) - 2) * (s.sy !== 0 ? 1 : 0); // nicht immer genau mittig
      const OUT = '#2a1626';
      if (s.sy !== 0) {
        // aufrecht (oben) oder hängend (unten): Stiel + Hut
        const d = -s.sy, stem = 3 + Math.floor(q * 4);
        const bx = x + off, sy0 = d < 0 ? y - stem : y;
        ctx.fillStyle = OUT;
        ctx.fillRect(bx - 2, sy0, 5, stem);
        ctx.fillStyle = '#f0e6d0';
        ctx.fillRect(bx - 1, sy0, 3, stem);
        ctx.fillStyle = '#c8b89c';
        ctx.fillRect(bx + 1, sy0, 1, stem);
        const hy = d < 0 ? y - stem - 1 : y + stem;
        const rows = Math.ceil(r / 2) + 1;
        for (let row = 0; row <= rows; row++) {
          const w = row === rows ? r - row - 1 : r - Math.floor(row * row / rows);
          const yy = d < 0 ? hy - row : hy + row;
          ctx.fillStyle = OUT;
          ctx.fillRect(bx - w - 1, yy - (row === rows ? d : 0), 2 * w + 3, row === rows ? 2 : 1);
        }
        for (let row = 0; row < rows; row++) {
          const w = r - Math.floor(row * row / rows);
          const yy = d < 0 ? hy - row : hy + row;
          ctx.fillStyle = row === 0 ? L.lo : row === rows - 1 ? L.hi : L.cap;
          ctx.fillRect(bx - w, yy, 2 * w + 1, 1);
          if (row > 0 && w > 1) { ctx.fillStyle = L.hi; ctx.fillRect(bx - w + 1, yy, 1, 1); }
        }
        if (L.dot) {
          ctx.fillStyle = L.dot;
          const r1 = d < 0 ? hy - 1 : hy + 1, r2 = d < 0 ? hy - 2 : hy + 2;
          ctx.fillRect(bx - 1, r2, 2, 1);
          if (r >= 4) { ctx.fillRect(bx - r + 2, r1, 1, 1); ctx.fillRect(bx + r - 2, r1, 1, 1); }
          if (r >= 6) { ctx.fillRect(bx + 2, r2, 1, 1); ctx.fillRect(bx - 4, r2, 1, 1); }
        }
      } else {
        // seitlich: Baumpilz (zwei Halbscheiben übereinander, die aus der Wand wachsen)
        const dir = s.sx, oy = Math.floor((h2(s.i, 5) - 0.5) * 6);
        for (const [rr, yo] of [[r, 0], [Math.max(2, r - 3), r - 1]] as [number, number][]) {
          for (let col = 0; col <= rr; col++) {
            const h = Math.max(1, Math.round((rr - col) * 0.7) + 1);
            const xx = x + dir * col, top = y + oy + yo - Math.floor(h / 2);
            ctx.fillStyle = OUT;
            ctx.fillRect(xx, top - 1, 1, h + 2);
            ctx.fillStyle = col === rr ? L.hi : L.cap;
            ctx.fillRect(xx, top, 1, h);
            ctx.fillStyle = L.lo;
            if (h > 2) ctx.fillRect(xx, top + h - 1, 1, 1);
            ctx.fillStyle = L.hi;
            if (h > 2 && col < rr) ctx.fillRect(xx, top, 1, 1);
          }
          ctx.fillStyle = OUT;
          ctx.fillRect(x + dir * (rr + 1), y + oy + yo - 1, 1, 2);
        }
        if (L.dot && r >= 3) { ctx.fillStyle = L.dot; ctx.fillRect(x + dir * 2, y + oy, 1, 1); if (r >= 5) ctx.fillRect(x + dir * 4, y + oy, 1, 1); }
      }
      if (s.look === 2) g.ambience.lights.push([ax, ay - s.sy * 4, 10 + 8 * q]);
      // reif: sanfter Sporen-Schimmer
      if (swell > 0 && rnd() < 0.1 * swell) this.spores(ax, ay, 1);
    }
  }

  // ---------------- Imker ----------------
  private syncBees() {
    const g = this.g;
    const imkers = g.krumel.filter(k => k.kind === 'imker');
    const set = new Set(imkers);
    this.bees = this.bees.filter(b => set.has(b.o));
    const want = g.st.beeN;
    for (const k of imkers) {
      let n = 0;
      for (const b of this.bees) if (b.o === k) n++;
      while (n < want && this.bees.length < MAX_BEES) { this.bees.push({ o: k, x: k.x, y: k.y - 8, i: -1, t: BEE_EVERY * rnd(), n: 0, ph: rnd() * 6.28 }); n++; }
      while (n > want) { const j = this.bees.findIndex(b => b.o === k); this.bees.splice(j, 1); n--; }
    }
  }
  private beeTarget(b: Bee): number {
    const g = this.g, f = g.field, o = b.o, t = o.target;
    if (t < 0 || !f.isAlive(t)) return -1;
    const x0 = f.x(t), y0 = f.y(t);
    for (let n = 0; n < 8; n++) {
      const j = f.at(x0 + Math.round((rnd() - 0.5) * 2 * BEE_R), y0 + Math.round((rnd() - 0.5) * 2 * BEE_R));
      if (j >= 0 && f.isAlive(j) && f.exposed[j] && !f.isLocked(j) && !g.tooHard(j, o)) return j;
    }
    return t;
  }
  private updateBees(dt: number) {
    const g = this.g, f = g.field, st = g.st;
    this.syncBees();
    for (const b of this.bees) {
      const o = b.o;
      let busy = o.mode === 'work' && o.target >= 0 && f.isAlive(o.target) && o.y > 0;
      if (busy && !o.mining) { const [tx, ty] = f.center(o.target); busy = Math.hypot(tx - o.x, ty - o.y) < BEE_REACH; } // fliegen schon voraus
      b.ph += dt * 9;
      if (!busy) b.i = -1;
      else if (b.i < 0 || !f.isAlive(b.i)) { b.i = this.beeTarget(b); b.n = 0; }
      let gx: number, gy: number;
      if (b.i >= 0) { const c = f.center(b.i); gx = c[0] + Math.cos(b.ph * 0.7) * 5; gy = c[1] + Math.sin(b.ph * 0.9) * 4; }
      else { gx = o.x + Math.cos(b.ph * 0.4) * 9; gy = o.y - 10 + Math.sin(b.ph * 0.6) * 4; }
      const dx = gx - b.x, dy = gy - b.y, d = Math.hypot(dx, dy), step = BEE_SPEED * dt;
      if (d <= step || d > 400) { b.x = gx; b.y = gy; } else { b.x += dx / d * step; b.y += dy / d * step; }
      if (b.i < 0 || d > 10) continue;
      b.t -= dt;
      while (b.t <= 0 && b.i >= 0) {
        b.t += BEE_EVERY * (0.85 + rnd() * 0.3);
        g.hitter = o;
        g.hit(b.i, g.power(o) * st.beeMult);
        g.hitter = null;
        this.count.stings++;
        if (!g.headless && rnd() < 0.5) g.chips(b.x, b.y, '#f2c04a', 1);
        if (++b.n >= BEE_STINGS || !f.isAlive(b.i)) { b.i = -1; b.n = 0; }
      }
    }
  }
  /** Bienen zeichnen: gelb-schwarzer Körper, flatternde Flügel (2 Bilder). */
  renderBees(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    for (const b of this.bees) {
      if (b.o.mode === 'sleep' || b.o.mode === 'dead' || (b.o.tpT && b.o.tpT > 0)) continue;
      if (!g.onScreen(b.x, b.y)) continue;
      const x = Math.round(b.x), y = Math.round(b.y + Math.sin(b.ph * 1.7) * 0.8);
      const wing = Math.floor(b.ph * 1.5) % 2;
      // Runde 16: größer (11×7) und mit kleinem warmem Schein, damit man sie in dunklen Höhlen sieht
      const f = Math.sin(b.ph * 0.7) > 0 ? -1 : 1; // schaut grob in Flugrichtung
      ctx.fillStyle = '#2a1626';
      ctx.fillRect(x - 4, y - 7 + wing, 4, 4 - wing);
      ctx.fillRect(x + 1, y - 7 + wing, 4, 4 - wing);
      ctx.fillStyle = 'rgba(236,246,255,0.92)';
      ctx.fillRect(x - 3, y - 6 + wing, 2, 2 - wing);
      ctx.fillRect(x + 2, y - 6 + wing, 2, 2 - wing);
      // Körper mit Umriss
      ctx.fillStyle = '#2a1626';
      ctx.fillRect(x - 3, y - 3, 7, 1);
      ctx.fillRect(x - 4, y - 2, 9, 4);
      ctx.fillRect(x - 3, y + 2, 7, 1);
      ctx.fillRect(x - f * 5, y - 1, 1, 1); // Stachel hinten
      ctx.fillStyle = '#ffd23a';
      ctx.fillRect(x - 3, y - 2, 7, 4);
      ctx.fillStyle = '#e09a1a';
      ctx.fillRect(x - 3, y + 1, 7, 1);
      ctx.fillStyle = '#2a1626';
      ctx.fillRect(x - f, y - 2, 1, 4);
      ctx.fillRect(x - f * 3, y - 2, 1, 4);
      ctx.fillRect(x + f * 2, y - 1, 1, 1); // Auge
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(x + f * 1, y - 2, 1, 1);
      if (g.zoom > 1.2) g.ambience.lights.push([x, y, 7]);
    }
  }

  // ---------------- Spiegel ----------------
  /** Spiegel-Krümel: macht die Fähigkeit einer zufälligen anderen Art im Schwarm nach. */
  mirror(k: Krumel) {
    const g = this.g, f = g.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const kinds = [...new Set(g.krumel.filter(o => o !== k && (MIRRORABLE as readonly string[]).includes(o.kind)).map(o => o.kind))];
    const [cx, cy] = f.center(t);
    k.cast = 0.6;
    this.count.mirrors++;
    // ohne Vorbild: glänzender Spiegel-Biss
    const kind = kinds.length ? kinds[Math.floor(rnd() * kinds.length)] : null;
    const was = g.mirrorBoost;
    g.mirrorBoost = g.st.mirrorMult;
    try {
      if (!kind || !g.castAs(k, kind)) {
        g.hitter = k;
        g.hit(t, g.power(k) * 6);
        for (const j of f.neighbors(t)) if (!g.tooHard(j, k)) g.hit(j, g.power(k) * 2);
        g.hitter = null;
      }
    } finally { g.mirrorBoost = was; }
    if (g.headless) return;
    if (kind) this.mirrored.set(k, { kind, t: 1.6 });
    g.ring(k.x, k.y - 6, '#e8f0ff', 12);
    g.ring(k.x, k.y - 6, '#9ab0e0', 20);
    g.sparkle(k.x, k.y - 8, 5);
    g.float(k.x, k.y - 16, kind ? `Spiegel: ${KIND_NAME[kind]}!` : 'SPIEGEL!', '#e8f0ff', 6);
    if (g.onScreen(cx, cy)) wsfx('pip', 2.4);
  }
  /** Kleiner Glanz-Rahmen über Spiegel-Krümeln, solange die gespiegelte Art angezeigt wird. */
  private updateMirror(dt: number) {
    for (const [k, m] of this.mirrored) { m.t -= dt; if (m.t <= 0) this.mirrored.delete(k); }
  }


  // ---------------- Flausch ----------------
  /** Flausch-Krümel: wirft eine Salve Schneebälle auf freie Blöcke rund um seinen Block (lieber auf solche, an denen niemand gräbt). */
  snow(k: Krumel) {
    const g = this.g, f = g.field, t = k.target;
    if (t < 0 || !f.isAlive(t)) return;
    const x0 = f.x(t), y0 = f.y(t), free: number[] = [], busy: number[] = [];
    for (let dy = -SNOW_R; dy <= SNOW_R; dy++) for (let dx = -SNOW_R; dx <= SNOW_R; dx++) {
      const j = f.at(x0 + dx, y0 + dy);
      if (j < 0 || j === t || !f.isAlive(j) || f.solid[j] || !f.exposed[j] || f.isLocked(j) || g.tooHard(j, k)) continue;
      (g.claims[j] ? busy : free).push(j);
    }
    const cand = free.length ? free : busy.length ? busy : [t];
    const p = g.power(k) * g.st.snowMult;
    k.cast = 0.6;
    for (let n = 0; n < g.st.snowN && this.snowballs.length < MAX_SNOWBALLS; n++) {
      const i = cand.length > 1 ? cand.splice(Math.floor(rnd() * cand.length), 1)[0] : cand[0];
      const [cx, cy] = f.center(i);
      const max = SNOW_FLIGHT * (0.8 + Math.min(1, Math.hypot(cx - k.x, cy - k.y) / 80) * 0.5);
      this.snowballs.push({ o: k, x0: k.x, y0: k.y - 8, i, t: max, max, wait: n * SNOW_GAP, p, spin: rnd() * 6 });
    }
    if (g.headless) return;
    if (rnd() < 0.25) g.float(k.x, k.y - 16, rnd() < 0.5 ? 'Schneeball!' : 'Flausch!', '#e6f4ff', 6);
    if (g.onScreen(k.x, k.y)) wsfx('pip', 1.8);
  }
  /** Wo der Schneeball gerade ist (Bogen nach oben, Höhe je nach Weite). */
  private snowPos(b: Snowball): [number, number] {
    const [tx, ty] = this.g.field.center(b.i);
    const q = Math.min(1, Math.max(0, 1 - b.t / b.max));
    const lift = 18 + Math.min(40, Math.abs(tx - b.x0) * 0.35);
    return [b.x0 + (tx - b.x0) * q, b.y0 + (ty - b.y0) * q - Math.sin(q * Math.PI) * lift];
  }
  private updateSnow(dt: number) {
    const g = this.g, f = g.field;
    for (const b of this.snowballs) {
      if (b.wait > 0) { b.wait -= dt; if (b.wait > 0) continue; b.t += b.wait; b.wait = 0; } // Rest mitnehmen
      else b.t -= dt;
      b.spin += dt * 10;
      if (b.t > 0) continue;
      this.count.snowballs++;
      if (!f.isAlive(b.i)) continue; // schon weg: Schneeball fliegt ins Leere
      const [cx, cy] = f.center(b.i);
      g.hitter = b.o;
      g.hit(b.i, b.p);
      for (const j of f.neighbors(b.i)) if (f.isAlive(j) && !g.tooHard(j, b.o)) g.hit(j, b.p * SNOW_SPLASH);
      g.hitter = null;
      if (g.headless) continue;
      g.chips(cx, cy, '#f4f8ff', 4);
      for (let n = 0; n < 5; n++) g.parts.length < FX.cap && g.parts.push({ k: 'dot', x: cx + (rnd() - 0.5) * 8, y: cy + (rnd() - 0.5) * 6, vx: (rnd() - 0.5) * 50, vy: -20 - rnd() * 30, life: 0.6, max: 0.6, color: rnd() < 0.6 ? '#ffffff' : '#bcd8f4', size: 1.5, grav: 60 });
      if (rnd() < 0.12) g.float(cx, cy - 10, 'Platsch!', '#e6f4ff', 6);
    }
    this.snowballs = this.snowballs.filter(b => b.wait > 0 || b.t > 0);
  }
  /** Schneebälle zeichnen: runde Kugel mit Umriss, Lichtpunkt und kleiner Schnee-Spur. */
  renderSnow(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    for (const b of this.snowballs) {
      if (b.wait > 0) continue;
      const [x0, y0] = this.snowPos(b);
      if (!g.onScreen(x0, y0) || g.fogAt(x0, y0)) continue;
      const x = Math.round(x0), y = Math.round(y0);
      ctx.fillStyle = '#2a2240';
      ctx.fillRect(x - 2, y - 3, 5, 7);
      ctx.fillRect(x - 3, y - 2, 7, 5);
      ctx.fillStyle = '#e6eef8';
      ctx.fillRect(x - 1, y - 2, 3, 5);
      ctx.fillRect(x - 2, y - 1, 5, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 2, 2, 2);
      ctx.fillStyle = '#a9bcdc';
      const s = Math.floor(b.spin) % 4; // dreht sich: dunkler Fleck wandert
      ctx.fillRect(x + (s === 1 ? 1 : s === 2 ? 0 : -1), y + (s === 3 ? 0 : 1), 1, 1);
      if (rnd() < 0.3) g.parts.length < FX.cap && g.parts.push({ k: 'dot', x: x0, y: y0, vx: (rnd() - 0.5) * 6, vy: 4, life: 0.35, max: 0.35, color: '#eef6ff', size: 1, grav: 0 });
    }
  }

  update(dt: number) {
    this.updateShrooms(dt);
    this.updateBees(dt);
    if (this.mirrored.size) this.updateMirror(dt);
    if (this.snowballs.length) this.updateSnow(dt);
  }
}
