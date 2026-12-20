// Runde 25 (Wunsch der Person): Der Tiergarten bekommt ein eigenes, großes Gebiet.
// Klick in den Tiergarten im Dorf -> die Kamera zoomt hinein, dann öffnet sich eine weite Wiese mit Teich,
// Stall, Bäumen und Hügeln. Alle Tiere laufen dort frei herum (groß, neu gemalt: Sheets `tier_<id>`).
// Klick auf ein Tier = streicheln bzw. Wunsch erfüllen (dieselbe Logik wie im Dorf, `game.zoo`).
// Nur Optik: Bewegung und Plätze hier rechnen mit Math.random, nichts davon wird gespeichert.
import { drawSprite, hasAnim } from '../assets';
import { CARE_PER, zooBonusText, animalBonusText, ANIMAL_BY_ID, ANIMALS, friendLevel, friendPoints, NIGHT_GLOW, RARITY_COLOR, type AnimalDef } from '../data/zoo';
import { WISH_NAME } from '../data/zoo';
import { fmt, pct } from '../format';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { GROUND_Y } from '../world/field';
import { dayPhase, daylight } from '../world/sky';
import { drawAnimal, idleVariant, type Pet } from '../world/zoo';
import { isModalOpen } from './modal';
import { openZooAlbum } from './zoo';

/** Ziel-Höhe der Szene in Pixeln (die Szene wird ganzzahlig hochskaliert). */
const SCENE_H = 270;
/** Tiere, die schweben statt laufen (Höhe über dem Boden). */
const FLY: Record<string, number> = { motte: 12, libelle: 14, leerqualle: 16, himmelswal: 20, phoenix: 0 };
/** Zusätzliche Tiere aus der Sammlung (nur Optik, Klick streichelt das „echte“ Tier dieser Art). */
const EXTRA_MAX = 18;

interface Walker {
  id: string; pet: Pet | null; baby: boolean; shiny: boolean;
  x: number; y: number; tx: number; ty: number; wait: number; dir: number; speed: number; phase: number;
  hearts: number;
  /** Runde 28: frisst gerade an der Futterstelle (s), Schlafplatz-Nummer (-1 = keiner), Ziel */
  eat: number; bed: number; goal: '' | 'eat' | 'bed';
}
/** Runde 28: Tierpfleger auf der Wiese (nur Optik). */
interface Keeper { x: number; y: number; tx: number; ty: number; dir: number; step: number; wait: number; carry: boolean; target: Walker | null; walking: boolean }
interface Fx { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'heart' | 'text' | 'spark'; text?: string; color?: string }

let open: ZooPark | null = null;

export function openZooPark(game: Game) {
  if (open || !game.zoo.pets.length) { if (!game.zoo.pets.length) openZooAlbum(game); return; }
  open = new ZooPark(game);
}

/** Kleiner Zufall mit Saat (für die feste Landschaft). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixHex(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

class ZooPark {
  private root: HTMLDivElement;
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  /** Schrift in voller Auflösung über der Pixel-Szene (sonst unleserlich klein). */
  private tcv: HTMLCanvasElement;
  private tctx: CanvasRenderingContext2D;
  private bw = 480; private bh = SCENE_H; private k = 4;
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  private bgNight: HTMLCanvasElement | null = null;
  private bgNightKey = '';
  private walkers: Walker[] = [];
  private fx: Fx[] = [];
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private hover: Walker | null = null;
  private closing = false;
  private back: { x: number; y: number; z: number };
  private stats: HTMLElement;
  private bonusEl: HTMLElement;
  private buffEl: HTMLElement;
  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !isModalOpen()) { e.stopPropagation(); this.close(); } };
  private onResize = () => this.fit();
  private bugs: { x: number; y: number; a: number; c: string }[] = [];
  private clouds: { x: number; y: number; w: number; v: number }[] = [];
  private keeper: Keeper | null = null;

  constructor(private g: Game) {
    const gx = g.zoo.gardenX();
    const anyG = g as unknown as { camX: number; camY: number; userZoom: number };
    this.back = { x: anyG.camX, y: anyG.camY, z: anyG.userZoom };
    // Kamera zoomt in den Tiergarten, dann blendet das Gebiet ein
    g.zoomTo(gx, GROUND_Y - 14, 8);
    sfx('card', 1.3);
    const root = this.root = document.createElement('div');
    root.className = 'zoopark';
    root.innerHTML = `
      <canvas class="zp-cv"></canvas><canvas class="zp-tx"></canvas>
      <div class="zp-top">
        <div class="zp-title"><b>Tiergarten</b><span class="zp-bonus"></span><span class="zp-buff"></span><span class="zp-stats"></span></div>
        <div class="zp-btns"><button class="px-btn zp-album">Sammlung</button><button class="px-btn zp-close">Zurück ✕</button></div>
      </div>
      <div class="zp-hint">Tier anklicken = streicheln · Bläschen = Wunsch erfüllen · Sammlung zeigt, was Tiere bringen</div>`;
    this.cv = root.querySelector('.zp-cv')!;
    this.ctx = this.cv.getContext('2d')!;
    this.tcv = root.querySelector('.zp-tx')!;
    this.tctx = this.tcv.getContext('2d')!;
    this.stats = root.querySelector('.zp-stats')!;
    this.bonusEl = root.querySelector('.zp-bonus')!;
    this.buffEl = root.querySelector('.zp-buff')!;
    root.querySelector('.zp-close')!.addEventListener('click', () => this.close());
    root.querySelector('.zp-album')!.addEventListener('click', () => openZooAlbum(g));
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerdown', e => this.click(e));
    document.body.appendChild(root);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('resize', this.onResize);
    this.fit();
    this.populate();
    g.zoo.onGrow = id => this.grow(id);
    { const b = this.barn; this.keeper = { x: b.x + b.w + 14, y: b.y + 14, tx: b.x + b.w + 14, ty: b.y + 14, dir: 1, step: 0, wait: 1, carry: false, target: null, walking: false }; }
    for (let i = 0; i < 3; i++) this.clouds.push({ x: Math.random() * this.bw, y: 12 + Math.random() * this.bh * 0.18, w: 30 + Math.random() * 40, v: 2 + Math.random() * 3 });
    setTimeout(() => {
      if (this.closing) return;
      root.classList.add('on');
      g.parkOpen = true;
    }, 520);
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.g.parkOpen = false;
    this.g.zoo.onGrow = undefined;
    this.root.classList.remove('on');
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('resize', this.onResize);
    this.g.zoomTo(this.back.x, this.back.y, Math.max(1, this.back.z));
    sfx('card', 0.9);
    setTimeout(() => { cancelAnimationFrame(this.raf); this.root.remove(); open = null; }, 380);
  }

  // ------------------------------------------------------------ Aufbau
  private fit() {
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth * dpr, H = window.innerHeight * dpr;
    this.k = Math.max(2, Math.round(H / SCENE_H));
    this.bw = Math.ceil(W / this.k);
    this.bh = Math.ceil(H / this.k);
    this.cv.width = this.bw; this.cv.height = this.bh;
    this.cv.style.width = `${(this.bw * this.k) / dpr}px`;
    this.cv.style.height = `${(this.bh * this.k) / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.tcv.width = this.bw * this.k; this.tcv.height = this.bh * this.k;
    this.tcv.style.width = this.cv.style.width; this.tcv.style.height = this.cv.style.height;
    this.bgKey = '';
    for (const w of this.walkers) { const [x, y] = this.spot(); if (!this.walkable(w.x, w.y)) { w.x = x; w.y = y; } w.tx = w.x; w.ty = w.y; }
  }

  /** Horizont (Wiese beginnt) und Teich. */
  private get hor() { return Math.round(this.bh * 0.42); }
  private get pond() { return { x: this.bw * 0.73, y: this.bh * 0.66, rx: Math.max(34, this.bw * 0.11), ry: Math.max(14, this.bh * 0.075) }; }
  private get barn() { return { x: Math.round(this.bw * 0.13), y: this.hor + 30, w: 64, h: 40 }; }
  private get den() { return { x: Math.round(this.bw * 0.43), y: this.hor + 26 }; }

  private walkable(x: number, y: number): boolean {
    if (x < 14 || x > this.bw - 14 || y < this.hor + 22 || y > this.bh - 10) return false;
    const p = this.pond;
    if (((x - p.x) / (p.rx + 10)) ** 2 + ((y - p.y) / (p.ry + 6)) ** 2 < 1) return false;
    const b = this.barn;
    if (x > b.x - 6 && x < b.x + b.w + 6 && y < b.y + 6) return false;
    return true;
  }

  private spot(): [number, number] {
    for (let i = 0; i < 40; i++) {
      const x = 14 + Math.random() * (this.bw - 28), y = this.hor + 22 + Math.random() * (this.bh - this.hor - 32);
      if (this.walkable(x, y)) return [x, y];
    }
    return [this.bw / 2, this.bh - 30];
  }

  private populate() {
    const z = this.g.s.zoo;
    const add = (id: string, pet: Pet | null, baby: boolean, shiny: boolean) => {
      const [x, y] = this.spot();
      this.walkers.push({ id, pet, baby, shiny, x, y, tx: x, ty: y, wait: Math.random() * 3, dir: Math.random() < 0.5 ? -1 : 1, speed: 0, phase: Math.random() * 10, hearts: 0, eat: 0, bed: -1, goal: '' });
    };
    for (const p of this.g.zoo.pets) add(p.id, p, p.baby, p.shiny);
    // mehr Tiere aus der Sammlung, damit das große Gebiet belebt ist
    let extra = 0;
    for (const a of ANIMALS) {
      const have = (z.animals[a.id] || 0) - this.walkers.filter(w => w.id === a.id && !w.baby).length;
      for (let i = 0; i < Math.min(2, have) && extra < EXTRA_MAX; i++, extra++) add(a.id, null, false, false);
    }
  }

  // ------------------------------------------------------------ Ablauf
  private realPet(w: Walker): Pet | undefined { return w.pet ?? this.g.zoo.pets.find(p => p.id === w.id && !p.baby); }

  private update(dt: number) {
    this.t += dt;
    const sleepFor = (w: Walker) => (this.realPet(w)?.sleep ?? 0) > 0.5;
    for (const w of this.walkers) {
      const p = this.realPet(w);
      const busy = (p && w.pet && (p.love > 0 || p.eat > 0)) || w.hearts > 0;
      w.hearts = Math.max(0, w.hearts - dt);
      const sleeping = sleepFor(w);
      if (sleeping && w.bed < 0 && !(FLY[w.id] ?? 0)) {
        // Runde 28: zum Schlafplatz kuscheln (Babys zu Mama)
        const used = new Set(this.walkers.map(o => o.bed));
        const bi = w.baby ? -1 : this.beds.findIndex((_, i) => !used.has(i));
        if (bi >= 0) { w.bed = bi; w.goal = 'bed'; [w.tx, w.ty] = this.beds[bi]; w.wait = 0; }
      }
      if (!sleeping && w.bed >= 0) { w.bed = -1; w.goal = ''; }
      if ((sleeping && w.goal !== 'bed') || busy) { w.speed = 0; continue; }
      if (w.eat > 0) { w.eat -= dt; w.speed = 0; continue; }
      if (w.wait > 0) { w.wait -= dt; w.speed = 0; continue; }
      const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
      if (d < 1.5 && w.goal === 'bed') { w.goal = ''; w.speed = 0; continue; }
      if (d < 1.5 && w.goal === 'eat') { w.goal = ''; w.eat = 3 + Math.random() * 3; w.dir = this.feedSpot[0] > w.x ? 1 : -1; continue; }
      if (d < 1.5) {
        w.wait = 1 + Math.random() * 4;
        let nx: number, ny: number;
        const mom = w.baby ? this.walkers.find(o => o.id === w.id && !o.baby) : null;
        if (mom) { nx = mom.x - mom.dir * 14 + (Math.random() - 0.5) * 8; ny = mom.y + 3 + Math.random() * 4; if (!this.walkable(nx, ny)) [nx, ny] = this.spot(); w.wait = 0.3 + Math.random(); }
        else if (Math.random() < 0.12 && !(FLY[w.id] ?? 0)) { const [fx, fy] = this.feedSpot; nx = fx + (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 8); ny = fy + 2 + Math.random() * 4; if (!this.walkable(nx, ny)) [nx, ny] = this.spot(); else w.goal = 'eat'; }
        else if (Math.random() < 0.2) { const pd = this.pond; nx = pd.x - pd.rx - 12 + Math.random() * 6; ny = pd.y + (Math.random() - 0.5) * pd.ry; if (!this.walkable(nx, ny)) [nx, ny] = this.spot(); }
        else {
          // eher kurze Wege in der Nähe (sieht ruhiger aus als quer über die Wiese)
          nx = w.x + (Math.random() - 0.5) * 140; ny = w.y + (Math.random() - 0.5) * 50;
          if (!this.walkable(nx, ny)) [nx, ny] = this.spot();
        }
        w.tx = nx; w.ty = ny;
        continue;
      }
      const a = ANIMAL_BY_ID[w.id];
      const sp = (a.shape === 'big' ? 22 : a.shape === 'shell' ? 9 : a.shape === 'round' ? 15 : 18) * (w.baby ? 1.2 : 1);
      const step = Math.min(d, sp * dt);
      const nx = w.x + (dx / d) * step, ny = w.y + (dy / d) * step;
      if (!this.walkable(nx, ny)) { w.tx = w.x; w.ty = w.y; continue; }
      w.x = nx; w.y = ny; w.speed = sp;
      if (Math.abs(dx) > 0.5) w.dir = dx > 0 ? 1 : -1;
    }
    this.updateKeeper(dt);
    for (const f of this.fx) {
      f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.kind === 'heart') f.vy += 6 * dt;
    }
    this.fx = this.fx.filter(f => f.life > 0);
    for (const c of this.clouds) { c.x += c.v * dt; if (c.x - c.w > this.bw) c.x = -c.w; }
    // Schmetterlinge (Tag) und Glühwürmchen (Nacht)
    const night = this.night();
    const want = night > 0.5 ? 16 : 6;
    while (this.bugs.length < want) this.bugs.push({ x: Math.random() * this.bw, y: this.hor + 10 + Math.random() * (this.bh - this.hor - 20), a: Math.random() * 6, c: ['#ffd0f0', '#fff2a0', '#a8e0ff', '#ffb0a0'][Math.floor(Math.random() * 4)] });
    if (this.bugs.length > want) this.bugs.length = want;
    for (const b of this.bugs) { b.a += dt * (night > 0.5 ? 0.6 : 1.4); b.x += Math.cos(b.a * 0.7) * 10 * dt; b.y += Math.sin(b.a * 1.3) * 6 * dt; if (b.x < 0) b.x = this.bw; if (b.x > this.bw) b.x = 0; }
    // Kopfzeile
    if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) {
      const z = this.g.s.zoo;
      const species = ANIMALS.filter(a => z.animals[a.id]).length;
      const tiere = Object.values(z.animals).reduce((a, b) => a + b, 0);
      const babies = Object.values(z.babies).reduce((a, b) => a + b, 0);
      this.stats.textContent = `${species} Arten · ${tiere} Tiere · ${babies} Babys · Futter ${fmt(z.food)}`;
      // Runde 38 (Wunsch der Person): klar ablesbar, was die Tiere bringen
      const zb = zooBonusText(z);
      this.bonusEl.textContent = zb ? `Für immer: ${zb}` : 'Jedes Tier gibt dir für immer einen Bonus';
      const left = this.g.zoo.buff;
      this.buffEl.textContent = left > 0 ? `♥ Streichel-Glück: Erz +${pct(this.g.st.zoo.petBuff)} · noch ${Math.ceil(left)} s` : '♥ Streicheln = kurz mehr Erz';
      this.buffEl.classList.toggle('on', left > 0);
    }
  }

  /** Futterstelle: Krippe vor dem Stall. */
  private get feedSpot(): [number, number] { const b = this.barn; return [b.x + b.w / 2 - 4, b.y + 18]; }

  /** Runde 28: Schlafplätze (Strohnester mit Decke) an Stall, Höhle und Bäumen. */
  private get beds(): [number, number][] {
    const b = this.barn, d = this.den, bw = this.bw, bh = this.bh, hor = this.hor;
    const all: [number, number][] = [[b.x - 2, b.y + 22], [b.x + 12, b.y + 34], [d.x + 30, d.y + 8], [d.x - 30, d.y + 10],
      [Math.round(bw * 0.9), hor + 32], [Math.round(bw * 0.33) + 14, hor + 24], [Math.round(bw * 0.07), bh - 26], [Math.round(bw * 0.62), bh - 22]];
    return all.filter(([x, y]) => this.walkable(x, y));
  }

  /** Runde 28: Tierpfleger-Runde: Heu holen, Krippe füllen, ein Tier streicheln, nach den Laternen schauen. */
  private updateKeeper(dt: number) {
    const k = this.keeper;
    if (!k) return;
    if (k.wait > 0) { k.wait -= dt; k.walking = false; if (k.target && k.wait > 0 && Math.random() < dt * 2) this.fx.push({ kind: 'heart', x: k.target.x + (Math.random() - 0.5) * 8, y: k.target.y - 16, vx: 0, vy: -10, life: 1, max: 1, color: '#ff9ad0' }); return; }
    const dx = k.tx - k.x, dy = k.ty - k.y, d = Math.hypot(dx, dy);
    if (d > 1.5) {
      const st = Math.min(d, 15 * dt);
      k.x += dx / d * st; k.y += dy / d * st; k.walking = true;
      if (Math.abs(dx) > 0.5) k.dir = dx > 0 ? 1 : -1;
      return;
    }
    // angekommen: Schritt ausführen, nächstes Ziel wählen
    const b = this.barn, [fx, fy] = this.feedSpot;
    if (k.step === 0) { k.carry = true; k.wait = 1.2; k.step = 1; [k.tx, k.ty] = [fx + 16, fy + 4]; }
    else if (k.step === 1) {
      k.carry = false; k.wait = 1.8; k.step = 2; k.dir = -1;
      for (let i = 0; i < 5; i++) this.fx.push({ kind: 'spark', x: fx + (Math.random() - 0.5) * 16, y: fy - 6, vx: (Math.random() - 0.5) * 6, vy: -6, life: 0.8, max: 0.8, color: '#f0d070' });
      const pick = this.walkers.filter(w => !(FLY[w.id] ?? 0) && w.bed < 0 && w.eat <= 0);
      k.target = pick.length ? pick[Math.floor(Math.random() * pick.length)] : null;
      if (k.target) [k.tx, k.ty] = [k.target.x - 12, k.target.y + 1];
      else k.step = 3;
    } else if (k.step === 2) {
      if (k.target) { k.target.hearts = Math.max(k.target.hearts, 1.6); k.dir = k.target.x > k.x ? 1 : -1; }
      k.wait = 1.8; k.step = 3;
      const ls = this.lamps, l = ls[Math.floor(Math.random() * ls.length)];
      [k.tx, k.ty] = this.walkable(l[0] - 8, l[1] + 2) ? [l[0] - 8, l[1] + 2] : this.spot();
    } else {
      k.target = null; k.wait = 2 + Math.random() * 2; k.step = 0;
      [k.tx, k.ty] = [b.x + b.w + 14, b.y + 14];
    }
  }

  /** Runde 28: ein Baby ist groß geworden: hier im Gebiet sichtbar feiern. */
  private grow(id: string) {
    const w = this.walkers.find(o => o.id === id && o.baby);
    if (!w) return;
    w.baby = false; w.hearts = 2.5;
    for (let k = 0; k < 10; k++) this.fx.push({ kind: 'heart', x: w.x + (Math.random() - 0.5) * 18, y: w.y - 14, vx: (Math.random() - 0.5) * 12, vy: -16 - Math.random() * 14, life: 1.6, max: 1.6, color: k < 3 ? '#ff4a8a' : '#ffb8d8' });
    for (let k = 0; k < 12; k++) this.fx.push({ kind: 'spark', x: w.x + (Math.random() - 0.5) * 24, y: w.y - 10 - Math.random() * 14, vx: (Math.random() - 0.5) * 8, vy: -8, life: 1, max: 1, color: '#ffe8a0' });
    this.text(w.x, w.y - 34, 'Groß geworden!', '#ffd8a8');
  }

  /** Größe eines Babys im Gebiet: das älteste wächst sichtbar mit. */

  /** Runde 26 (Wunsch der Person: gemütlich, Nacht-Look): immer Abend bis Nacht, nie heller Tag. */
  private night(): number { return 0.82 + 0.18 * (1 - daylight(dayPhase(this.g.time))); }

  /** Laternen am Weg, am Teich und am Stall (x, y = Fuß des Pfahls). */
  private get lamps(): [number, number][] {
    const bw = this.bw, bh = this.bh, hor = this.hor, gate = Math.round(bw * 0.52), p = this.pond, b = this.barn;
    const along = (k: number, side: number): [number, number] => {
      const y = hor + 4 + k * (bh - hor - 4);
      const cx = gate + Math.sin(k * 3.2) * bw * 0.06 - k * bw * 0.04;
      return [Math.round(cx + side * (5 + k * 16 + 7)), Math.round(y)];
    };
    return [along(0.3, -1), along(0.62, 1), along(0.88, -1), [Math.round(p.x + p.rx + 8), Math.round(p.y - 2)], [b.x + b.w + 30, b.y + 10]];
  }

  // ------------------------------------------------------------ Eingabe
  private toScene(e: PointerEvent): [number, number] {
    const r = this.cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * this.bw, ((e.clientY - r.top) / r.height) * this.bh];
  }

  private hit(x: number, y: number): Walker | null {
    let best: Walker | null = null;
    for (const w of this.walkers) {
      const fy = w.y - (FLY[w.id] ?? 0) - (w.baby ? 0 : 0);
      const s = w.baby ? 0.6 : 1;
      if (Math.abs(x - w.x) < 13 * s && y < fy + 3 && y > fy - 26 * s) {
        if (!best || w.y > best.y) best = w;
      }
    }
    return best;
  }

  private move(e: PointerEvent) {
    const [x, y] = this.toScene(e);
    this.hover = this.hit(x, y);
    this.cv.style.cursor = this.hover ? 'pointer' : 'default';
  }

  private click(e: PointerEvent) {
    const [x, y] = this.toScene(e);
    const w = this.hit(x, y);
    this.g.noteInput();
    if (!w) return;
    const p = this.realPet(w);
    if (!p) return;
    const a = ANIMAL_BY_ID[w.id];
    const top = w.y - (FLY[w.id] ?? 0) - 24 * (w.baby ? 0.6 : 1);
    if (p.wish) {
      const kind = p.wish, z = this.g.s.zoo;
      const before = friendLevel(friendPoints(z, w.id));
      this.g.zoo.fulfil(p);
      this.text(w.x, top - 6, `Wunsch erfüllt: ${kind === 'ball' ? 'Ball!' : kind === 'brush' ? 'Bürsten!' : 'Leckerli!'}`, '#ff9ad0');
      // Runde 38: zeigen, wohin die Pflege führt (mehr Freundschaft = mehr Bonus für immer)
      const after = friendLevel(friendPoints(z, w.id));
      if (after > before) this.text(w.x, top - 15, `Freundschaft ♥${after}: ${animalBonusText(z, w.id)} für immer!`, '#ffd166');
      else this.text(w.x, top - 15, `Pflege ${(z.care[w.id] % CARE_PER) || CARE_PER}/${CARE_PER} bis mehr Bonus · Erz +${pct(this.g.st.zoo.petBuff)} kurz`, '#ffd166');
    } else {
      const ready = p.ready <= 0;
      this.g.zoo.pet(p);
      // Runde 30 (Wunsch der Person): was das Tier für immer bringt, und was Streicheln kurz bringt
      this.text(w.x, top - 6, `♥ ${a.name} · gibt dir ${animalBonusText(this.g.s.zoo, w.id)}`, '#ff9ad0');
      if (ready) this.text(w.x, top - 15, `Streicheln: Erz +${pct(this.g.st.zoo.petBuff)} kurz`, '#ffd166');
    }
    w.hearts = 1.3; w.wait = Math.max(w.wait, 1.3);
    for (let k = 0; k < 7; k++) this.fx.push({ kind: 'heart', x: w.x + (Math.random() - 0.5) * 14, y: top + 4, vx: (Math.random() - 0.5) * 10, vy: -16 - Math.random() * 14, life: 1.3, max: 1.3, color: k < 2 ? '#ff4a8a' : '#ff9ad0' });
  }

  private text(x: number, y: number, text: string, color: string) {
    this.fx.push({ kind: 'text', x, y, vx: 0, vy: -9, life: 1.6, max: 1.6, text, color });
  }

  // ------------------------------------------------------------ Zeichnen
  /** Text auf der Schrift-Ebene (x, y in Szenen-Pixeln, Mitte/Grundlinie). size = Größe in Szenen-Pixeln. */
  private txt(text: string, x: number, y: number, color: string, size = 3.4, alpha = 1, box?: string) {
    const c = this.tctx, k = this.k;
    c.globalAlpha = alpha;
    c.font = `${Math.round(size * k)}px Silkscreen, monospace`;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    // Runde 30: längere Texte (Tier-Bonus) bleiben am Bildrand ganz im Bild
    const tw = c.measureText(text).width, cw = c.canvas.width, pad = k * 3;
    const X = Math.round(Math.max(tw / 2 + pad, Math.min(cw - tw / 2 - pad, x * k))), Y = Math.round(y * k);
    if (box) {
      const w = tw, h = size * k;
      c.fillStyle = box; c.fillRect(Math.round(X - w / 2 - k * 2), Math.round(Y - h - k), Math.round(w + k * 4), Math.round(h + k * 2.4));
    }
    c.fillStyle = '#1a0e24'; c.fillText(text, X + Math.max(1, Math.round(k / 2)), Y + Math.max(1, Math.round(k / 2)));
    c.fillStyle = color; c.fillText(text, X, Y);
    c.globalAlpha = 1;
  }

  private draw() {
    const c = this.ctx, bw = this.bw, bh = this.bh, t = this.t;
    this.tctx.clearRect(0, 0, this.tcv.width, this.tcv.height);
    const night = this.night();
    this.sky(c, night);
    const key = `${bw}x${bh}|${this.g.st.zoo.cave}|${this.g.st.zoo.tree}|${this.g.st.zoo.toys}`;
    if (key !== this.bgKey || !this.bg) { this.bgKey = key; this.bg = this.paintBg(); }
    // Nacht-Tönung der Landschaft (Lila, wie im Spiel), einmal je Stufe in die Kopie gemalt
    const nk = Math.round(night * 20);
    if (!this.bgNight || this.bgNightKey !== key + '|' + nk) {
      this.bgNightKey = key + '|' + nk;
      const cv = this.bgNight ?? document.createElement('canvas');
      cv.width = bw; cv.height = bh;
      const nc = cv.getContext('2d')!;
      nc.clearRect(0, 0, bw, bh);
      nc.drawImage(this.bg, 0, 0);
      nc.globalCompositeOperation = 'multiply';
      nc.fillStyle = mixHex('#ffffff', '#4a4088', nk / 20);
      nc.fillRect(0, 0, bw, bh);
      nc.globalCompositeOperation = 'destination-in';
      nc.drawImage(this.bg, 0, 0);
      this.bgNight = cv;
    }
    c.drawImage(this.bgNight, 0, 0);
    { const gate = Math.round(bw * 0.52), fy = this.hor + 6; this.tctx.font = `${Math.round(2.6 * this.k)}px Silkscreen, monospace`; this.tctx.textAlign = 'center'; this.tctx.fillStyle = mixHex('#5a3420', '#2a1a20', night); this.tctx.fillText('TIERGARTEN', Math.round(gate * this.k), Math.round((fy - 24.6) * this.k)); }
    this.drawPond(c, t);
    this.drawFood(c);
    // Tiere nach Tiefe sortiert
    const list = [...this.walkers].sort((a, b) => a.y - b.y);
    this.groundLight(c, night);
    const k = this.keeper;
    let keeperDrawn = !k;
    for (const w of list) {
      if (!keeperDrawn && k && k.y < w.y) { this.drawKeeper(c, t); keeperDrawn = true; }
      this.drawWalker(c, w, t, night);
    }
    if (!keeperDrawn) this.drawKeeper(c, t);
    this.drawBugs(c, t, night);
    // Nacht: Tiere leicht abdunkeln (bleiben gut erkennbar), dann Lichter
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = mixHex('#ffffff', '#a89cd8', night);
    c.fillRect(0, 0, bw, bh);
    c.globalCompositeOperation = 'source-over';
    this.lights(c, t, night);
    for (const w of list) this.drawOver(c, w, t);
    this.drawFx(c);
  }

  private sky(c: CanvasRenderingContext2D, night: number) {
    const hor = this.hor;
    const top = mixHex('#7ab8ec', '#0e0a28', night), low = mixHex('#d8eef0', '#4a2e62', night);
    const gr = c.createLinearGradient(0, 0, 0, hor);
    gr.addColorStop(0, top); gr.addColorStop(1, low);
    c.fillStyle = gr;
    c.fillRect(0, 0, this.bw, hor + 2);
    // Sonne bzw. Mond
    if (night < 0.6) { c.fillStyle = `rgba(255,236,170,${0.9 * (1 - night)})`; this.disc(c, this.bw * 0.82, hor * 0.3, 10); c.fillStyle = `rgba(255,250,220,${1 - night})`; this.disc(c, this.bw * 0.82, hor * 0.3, 7); }
    if (night > 0.3) {
      c.fillStyle = `rgba(200,190,255,${0.08 * night})`; this.disc(c, this.bw * 0.2, hor * 0.28, 22);
      c.fillStyle = `rgba(200,190,255,${0.1 * night})`; this.disc(c, this.bw * 0.2, hor * 0.28, 13);
      c.fillStyle = `rgba(240,236,255,${night})`; this.disc(c, this.bw * 0.2, hor * 0.28, 7);
      c.fillStyle = top; this.disc(c, this.bw * 0.2 + 3, hor * 0.28 - 2, 6);
      const r = rng(7);
      for (let i = 0; i < 70; i++) { const x = r() * this.bw, y = r() * hor * 0.9, tw = 0.5 + 0.5 * Math.sin(this.t * (1 + r()) + i); c.fillStyle = `rgba(255,255,255,${night * 0.8 * tw})`; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
    }
    // Wolken
    for (const cl of this.clouds) {
      c.fillStyle = night > 0.5 ? `rgba(90,70,140,${0.5 * night})` : `rgba(255,255,255,${0.75 - night * 0.55})`;
      for (let k = 0; k < 4; k++) this.disc(c, cl.x + k * cl.w / 4 - cl.w / 2, cl.y + (k % 2 ? -2 : 1), cl.w / 6 + (k === 1 || k === 2 ? 3 : 0));
      c.fillRect(Math.round(cl.x - cl.w / 2), Math.round(cl.y), Math.round(cl.w), 4);
    }
  }

  private disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      if (hw > 0) c.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1);
    }
  }

  private ellipse(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
      const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      if (hw > 0) c.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1);
    }
  }

  /** Feste Landschaft: Hügel, Bäume, Zaun, Wiese, Weg, Stall, Deko. Einmal je Größe gemalt. */
  private paintBg(): HTMLCanvasElement {
    const bw = this.bw, bh = this.bh, hor = this.hor;
    const cv = document.createElement('canvas');
    cv.width = bw; cv.height = bh;
    const c = cv.getContext('2d')!;
    const r = rng(1234);
    // ferne Hügel (zwei Reihen)
    const hills = (base: number, amp: number, col: string, seed: number) => {
      const rr = rng(seed);
      const ph = [rr() * 6, rr() * 6, rr() * 6];
      c.fillStyle = col;
      for (let x = 0; x < bw; x++) {
        const h = Math.sin(x / 47 + ph[0]) * amp + Math.sin(x / 19 + ph[1]) * amp * 0.35 + Math.sin(x / 113 + ph[2]) * amp * 0.8;
        const y = Math.round(base - h);
        c.fillRect(x, y, 1, bh - y);
      }
    };
    hills(hor - 26, 10, '#9cc2c0', 3);
    hills(hor - 10, 7, '#78a87a', 9);
    // Baumreihe auf dem Hügel
    for (let x = 4; x < bw; x += 9 + Math.floor(r() * 10)) {
      const y = hor - 8 - Math.round(r() * 5), rad = 4 + r() * 3;
      c.fillStyle = '#4a7a52'; this.disc(c, x, y, rad);
      c.fillStyle = '#5e9060'; this.disc(c, x - 1, y - 1, rad - 1.5);
    }
    // Wiese mit Verlauf nach vorn
    const gr = c.createLinearGradient(0, hor, 0, bh);
    gr.addColorStop(0, '#5f9a4e'); gr.addColorStop(1, '#7cbc58');
    c.fillStyle = gr;
    c.fillRect(0, hor, bw, bh - hor);
    // weiche Mähstreifen
    for (let y = hor + 4; y < bh; y += 10 + Math.round((y - hor) / 12)) {
      c.fillStyle = 'rgba(255,255,220,0.05)';
      c.fillRect(0, y, bw, 2 + Math.round((y - hor) / 40));
    }
    // Weg vom Tor nach vorn
    const gate = Math.round(bw * 0.52);
    for (let y = hor + 4; y < bh; y++) {
      const k = (y - hor) / (bh - hor);
      const cx = gate + Math.sin(k * 3.2) * bw * 0.06 - k * bw * 0.04;
      const hw = 5 + k * 16;
      c.fillStyle = '#c8b080'; c.fillRect(Math.round(cx - hw), y, Math.round(hw * 2), 1);
      c.fillStyle = '#b09868'; c.fillRect(Math.round(cx - hw), y, 1, 1); c.fillRect(Math.round(cx + hw), y, 1, 1);
      if (r() < 0.25) { c.fillStyle = '#e0cc9c'; c.fillRect(Math.round(cx - hw + r() * hw * 2), y, 1, 1); }
    }
    // Grasbüschel und Blumen
    for (let i = 0; i < bw * 1.6; i++) {
      const x = Math.round(r() * bw), y = Math.round(hor + 6 + r() * (bh - hor - 6));
      const near = (y - hor) / (bh - hor);
      c.fillStyle = r() < 0.5 ? '#4a8a40' : '#96d070';
      c.fillRect(x, y, 1, 1 + Math.round(near * 2));
      c.fillRect(x + 1, y + 1, 1, 1 + Math.round(near));
      if (r() < 0.12) {
        c.fillStyle = ['#ffe36a', '#ff9ad0', '#ffffff', '#c89aff', '#ff7a6a'][Math.floor(r() * 5)];
        c.fillRect(x + 2, y - 1, 2, 2);
        c.fillStyle = '#ffffff'; if (near > 0.5) c.fillRect(x + 2, y - 1, 1, 1);
      }
    }
    // Zaun mit Tor
    const fy = hor + 6;
    for (let x = 2; x < bw; x += 12) {
      if (Math.abs(x - gate) < 16) continue;
      c.fillStyle = '#7a5434'; c.fillRect(x, fy - 9, 3, 12);
      c.fillStyle = '#a87a50'; c.fillRect(x, fy - 10, 3, 1); c.fillRect(x, fy - 9, 1, 11);
    }
    for (const ry of [fy - 7, fy - 2]) {
      for (let x = 0; x < bw; x++) {
        if (Math.abs(x - gate) < 15) continue;
        c.fillStyle = '#9a6c44'; c.fillRect(x, ry, 1, 2);
        c.fillStyle = '#c8986a'; c.fillRect(x, ry, 1, 1);
      }
    }
    // Torbogen
    c.fillStyle = '#6a4228'; c.fillRect(gate - 16, fy - 26, 4, 30); c.fillRect(gate + 12, fy - 26, 4, 30);
    c.fillStyle = '#9a6c44'; c.fillRect(gate - 16, fy - 26, 1, 30); c.fillRect(gate + 12, fy - 26, 1, 30);
    c.fillStyle = '#8a5a34'; c.fillRect(gate - 20, fy - 30, 40, 7);
    c.fillStyle = '#c89a68'; c.fillRect(gate - 20, fy - 30, 40, 1);
    c.fillStyle = '#e8d8b0'; c.fillRect(gate - 17, fy - 28, 34, 4);
    // Ranken mit Blüten am Bogen
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 3 ? '#5aa050' : '#ff9ad0'; c.fillRect(gate - 16 + (i % 2) * 2 + Math.floor(i / 3), fy - 20 + i * 2, 2, 2); c.fillRect(gate + 12 + ((i + 1) % 2) * 2, fy - 20 + i * 2, 2, 2); }
    // Stall
    this.paintBarn(c);
    // Bäume
    this.paintTree(c, Math.round(bw * 0.94), hor + 20, 1.1, 21);
    this.paintTree(c, Math.round(bw * 0.33), hor + 12, 0.75, 22);
    this.paintTree(c, Math.round(bw * 0.025), bh - 18, 1.5, 23);
    // Heu und Krippe beim Stall
    const b = this.barn;
    this.hay(c, b.x + b.w + 8, b.y + 4);
    this.hay(c, b.x + b.w + 20, b.y + 7);
    this.trough(c, b.x + b.w / 2 - 4, b.y + 18);
    // Runde 28: Futterstelle mit Näpfen und Futtersack, Schlafplätze
    { const [fx, fy] = this.feedSpot;
      for (const [dx, col] of [[-20, '#e07a5a'], [18, '#7ab8e0'], [26, '#e0b0e0']] as [number, string][]) {
        c.fillStyle = '#3a2a2a'; this.ellipse(c, fx + dx, fy + 1, 4, 1.6);
        c.fillStyle = col; this.ellipse(c, fx + dx, fy, 4, 1.4);
        c.fillStyle = '#d8b070'; c.fillRect(fx + dx - 2, fy - 1, 4, 1);
      }
      c.fillStyle = '#9a7a50'; c.fillRect(fx - 32, fy - 9, 7, 9); c.fillStyle = '#b89a6a'; c.fillRect(fx - 32, fy - 9, 7, 1); c.fillRect(fx - 31, fy - 11, 5, 2);
      c.fillStyle = '#e8c050'; c.fillRect(fx - 30, fy - 12, 3, 1); }
    for (const [x, y] of this.beds) this.paintBed(c, x, y, r);
    // Deko-Upgrades
    const st = this.g.st.zoo;
    if (st.cave > 0) this.paintDen(c, st.cave);
    if (st.tree > 0) this.paintClimb(c, st.tree);
    if (st.toys > 0) this.paintToys(c);
    // Steine am Teich
    const p = this.pond;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + r() * 0.3;
      const x = p.x + Math.cos(a) * (p.rx + 3), y = p.y + Math.sin(a) * (p.ry + 2);
      c.fillStyle = '#8a8a96'; this.ellipse(c, x, y + 1, 3 + r() * 2, 2);
      c.fillStyle = '#b8b8c4'; c.fillRect(Math.round(x - 1), Math.round(y - 0.5), 2, 1);
    }
    // Laternenpfähle (Licht kommt in lights)
    for (const [lx, ly] of this.lamps) {
      c.fillStyle = '#3a2a2a'; c.fillRect(lx - 1, ly - 22, 2, 22); c.fillRect(lx - 2, ly - 1, 4, 1);
      c.fillStyle = '#5a4436'; c.fillRect(lx - 1, ly - 22, 1, 21);
      c.fillStyle = '#2a1e22'; c.fillRect(lx - 3, ly - 28, 6, 1); c.fillRect(lx - 2, ly - 29, 4, 1);
      c.fillStyle = '#3a2a2a'; c.fillRect(lx - 3, ly - 27, 1, 5); c.fillRect(lx + 2, ly - 27, 1, 5); c.fillRect(lx - 3, ly - 22, 6, 1);
    }
    // Schilf links am Teich
    for (let i = 0; i < 7; i++) {
      const x = Math.round(p.x - p.rx + 2 + i * 2), y = Math.round(p.y - 2 + (i % 3));
      c.fillStyle = '#4a7a3a'; c.fillRect(x, y - 10 - (i % 3) * 2, 1, 11 + (i % 3) * 2);
      if (i % 2 === 0) { c.fillStyle = '#7a5234'; c.fillRect(x, y - 13 - (i % 3) * 2, 1, 4); }
    }
    return cv;
  }

  private paintBarn(c: CanvasRenderingContext2D) {
    const b = this.barn, x = b.x, y = b.y;
    // Wand
    c.fillStyle = '#a84a3a'; c.fillRect(x, y - 26, b.w, 26);
    for (let i = 0; i < b.w; i += 4) { c.fillStyle = '#93402f'; c.fillRect(x + i, y - 26, 1, 26); }
    c.fillStyle = '#c86a50'; c.fillRect(x, y - 26, b.w, 1);
    // Dach
    for (let i = 0; i < 16; i++) { c.fillStyle = i < 2 ? '#e8d8c0' : i % 4 === 0 ? '#5a3a30' : '#6a4638'; c.fillRect(x - 5 + i, y - 27 - i, b.w + 10 - i * 2, 1); }
    // Tor mit weißem Kreuz
    const dx = x + b.w / 2 - 10;
    c.fillStyle = '#5a2a20'; c.fillRect(dx, y - 18, 20, 18);
    c.fillStyle = '#f0e8d8'; c.fillRect(dx, y - 18, 20, 1); c.fillRect(dx, y - 18, 1, 18); c.fillRect(dx + 19, y - 18, 1, 18); c.fillRect(dx + 9, y - 18, 2, 18);
    for (let i = 0; i < 9; i++) { c.fillRect(dx + 1 + i, y - 17 + i * 2, 1, 1); c.fillRect(dx + 18 - i, y - 17 + i * 2, 1, 1); }
    // Seitenfenster (leuchten nachts, Licht in lights)
    for (const wx of [x + 5, x + b.w - 13]) { c.fillStyle = '#3a2018'; c.fillRect(wx, y - 20, 8, 7); c.fillStyle = '#f0e8d8'; c.fillRect(wx, y - 21, 8, 1); }
    // Fenster oben
    c.fillStyle = '#3a2018'; c.fillRect(x + b.w / 2 - 4, y - 35, 8, 6);
    c.fillStyle = '#ffd88a'; c.fillRect(x + b.w / 2 - 3, y - 34, 6, 4);
    c.fillStyle = '#f0e8d8'; c.fillRect(x + b.w / 2 - 4, y - 36, 8, 1);
    // Schatten am Boden
    c.fillStyle = 'rgba(20,40,20,0.25)'; c.fillRect(x - 2, y, b.w + 6, 2);
  }

  private paintTree(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number) {
    const r = rng(seed);
    c.fillStyle = 'rgba(20,40,20,0.25)'; this.ellipse(c, x + 2, y, 16 * s, 4 * s);
    c.fillStyle = '#6a4a30'; c.fillRect(Math.round(x - 3 * s), Math.round(y - 20 * s), Math.round(6 * s), Math.round(20 * s));
    c.fillStyle = '#8a6440'; c.fillRect(Math.round(x - 3 * s), Math.round(y - 20 * s), Math.max(1, Math.round(2 * s)), Math.round(20 * s));
    const blobs: [number, number, number][] = [];
    for (let i = 0; i < 9; i++) blobs.push([x + (r() - 0.5) * 30 * s, y - 28 * s - r() * 20 * s, (7 + r() * 6) * s]);
    for (const [bx, by, br] of blobs) { c.fillStyle = '#3a6a3a'; this.disc(c, bx, by, br); }
    for (const [bx, by, br] of blobs) { c.fillStyle = '#4e8a48'; this.disc(c, bx - 1, by - 1, br - 1.5); }
    for (const [bx, by, br] of blobs) { c.fillStyle = '#6aa858'; this.disc(c, bx - br * 0.35, by - br * 0.4, br * 0.45); }
    for (let i = 0; i < 6 * s; i++) { c.fillStyle = r() < 0.5 ? '#ff9ad0' : '#ffe36a'; const [bx, by, br] = blobs[Math.floor(r() * blobs.length)]; c.fillRect(Math.round(bx + (r() - 0.5) * br), Math.round(by + (r() - 0.5) * br), 2, 2); }
  }

  /** Runde 28: Strohnest mit Kissen und Decke. */
  private paintBed(c: CanvasRenderingContext2D, x: number, y: number, r: () => number) {
    c.fillStyle = '#6a4a20'; this.ellipse(c, x, y + 1, 12, 4);
    c.fillStyle = '#b8902a'; this.ellipse(c, x, y, 11, 3.5);
    c.fillStyle = '#d8b040'; this.ellipse(c, x - 1, y - 1, 8, 2);
    for (let i = 0; i < 8; i++) { c.fillStyle = r() < 0.5 ? '#f0d070' : '#8a6420'; c.fillRect(Math.round(x - 11 + r() * 22), Math.round(y - 3 + r() * 5), 2, 1); }
    const cols = [['#7a5aa8', '#a88ad8'], ['#a85a7a', '#e08ab0'], ['#4a7a9a', '#7ab0d0']][Math.floor(r() * 3)];
    c.fillStyle = cols[0]; c.fillRect(x + 1, y - 2, 9, 4);
    c.fillStyle = cols[1]; for (let i = 0; i < 9; i += 3) c.fillRect(x + 1 + i, y - 2, 1, 4); c.fillRect(x + 1, y, 9, 1);
    c.fillStyle = '#f0e8f0'; c.fillRect(x - 9, y - 3, 5, 3); c.fillStyle = '#c8c0d8'; c.fillRect(x - 9, y - 1, 5, 1);
  }

  private hay(c: CanvasRenderingContext2D, x: number, y: number) {
    c.fillStyle = '#b8902a'; c.fillRect(x - 7, y - 9, 14, 9);
    c.fillStyle = '#e8c050'; c.fillRect(x - 7, y - 9, 14, 2); c.fillRect(x - 7, y - 9, 1, 9);
    c.fillStyle = '#8a6420'; c.fillRect(x - 7, y - 5, 14, 1); c.fillRect(x + 6, y - 9, 1, 9);
    c.fillStyle = '#f8e08a'; c.fillRect(x - 4, y - 10, 2, 1); c.fillRect(x + 2, y - 10, 1, 1);
  }

  private trough(c: CanvasRenderingContext2D, x: number, y: number) {
    c.fillStyle = '#6a4228'; c.fillRect(x - 12, y - 6, 24, 6); c.fillRect(x - 11, y, 2, 3); c.fillRect(x + 9, y, 2, 3);
    c.fillStyle = '#9a6c44'; c.fillRect(x - 12, y - 6, 24, 1);
  }

  private paintDen(c: CanvasRenderingContext2D, lv: number) {
    const d = this.den, s = 0.8 + Math.min(3, lv) * 0.15;
    c.fillStyle = '#7a6a5a'; this.ellipse(c, d.x, d.y, 20 * s, 12 * s);
    c.fillStyle = '#9a8a76'; this.ellipse(c, d.x - 2, d.y - 2, 17 * s, 10 * s);
    c.fillStyle = '#5aa050'; this.ellipse(c, d.x - 3, d.y - 9 * s, 14 * s, 4 * s);
    c.fillStyle = '#7ac060'; this.ellipse(c, d.x - 5, d.y - 10 * s, 9 * s, 2.5 * s);
    c.fillStyle = '#2a1e1a'; this.ellipse(c, d.x + 2, d.y + 2, 7 * s, 6 * s);
    c.fillStyle = '#3a2a22'; c.fillRect(Math.round(d.x - 5 * s), Math.round(d.y + 7 * s), Math.round(14 * s), 2);
    if (lv >= 3) { c.fillStyle = '#ffd88a'; c.fillRect(d.x + 10, d.y - 6, 2, 3); }
  }

  private paintClimb(c: CanvasRenderingContext2D, lv: number) {
    const x = Math.round(this.bw * 0.6), y = this.hor + 34;
    c.fillStyle = '#6a4a30'; c.fillRect(x - 2, y - 40, 5, 40);
    c.fillStyle = '#8a6440'; c.fillRect(x - 2, y - 40, 2, 40);
    for (let i = 0; i < Math.min(3, lv); i++) {
      const py = y - 12 - i * 11, side = i % 2 ? 1 : -1;
      c.fillStyle = '#a87a50'; c.fillRect(x + (side < 0 ? -14 : 2), py, 14, 3);
      c.fillStyle = '#c89a68'; c.fillRect(x + (side < 0 ? -14 : 2), py, 14, 1);
      c.fillStyle = '#d8c8a0'; for (let k = 0; k < 7; k++) c.fillRect(x + (side < 0 ? -13 : 3) + k * 2, py + 3, 1, 1);
    }
    c.fillStyle = '#4e8a48'; this.disc(c, x, y - 44, 9); c.fillStyle = '#6aa858'; this.disc(c, x - 2, y - 46, 5);
  }

  private paintToys(c: CanvasRenderingContext2D) {
    const x = Math.round(this.bw * 0.27), y = this.bh - 34;
    c.fillStyle = '#8a5a34'; c.fillRect(x - 9, y - 9, 18, 9);
    c.fillStyle = '#c89a68'; c.fillRect(x - 9, y - 9, 18, 1); c.fillRect(x - 10, y - 11, 20, 2);
    c.fillStyle = '#ff6a6a'; this.disc(c, x - 3, y - 12, 3); c.fillStyle = '#6ac8ff'; this.disc(c, x + 4, y - 12, 2.5);
    c.fillStyle = '#ff5a5a'; this.disc(c, x + 16, y - 3, 3.5); c.fillStyle = '#ffffff'; c.fillRect(x + 13, y - 4, 7, 1);
  }

  private drawPond(c: CanvasRenderingContext2D, t: number) {
    const p = this.pond, night = this.night();
    c.fillStyle = mixHex('#3a6a8a', '#1a1a3a', night); this.ellipse(c, p.x, p.y, p.rx + 1, p.ry + 1);
    c.fillStyle = mixHex('#5a9ac8', '#1e2450', night); this.ellipse(c, p.x, p.y, p.rx - 1, p.ry - 1);
    c.fillStyle = mixHex('#7ab8e0', '#262e60', night); this.ellipse(c, p.x - 3, p.y - 2, p.rx * 0.7, p.ry * 0.55);
    // Glitzern
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.4 + i * 0.37) % 1;
      const x = p.x - p.rx * 0.6 + ((i * 37) % 100) / 100 * p.rx * 1.2, y = p.y - p.ry * 0.5 + ((i * 53) % 100) / 100 * p.ry;
      c.fillStyle = `rgba(220,215,255,${(0.6 - 0.35 * night) * Math.sin(ph * Math.PI)})`;
      c.fillRect(Math.round(x), Math.round(y), 3, 1);
    }
    // Seerosen
    for (const [dx, dy] of [[0.35, 0.2], [-0.2, 0.35], [0.5, -0.25]]) {
      const x = p.x + dx * p.rx + Math.sin(t * 0.5 + dx * 9) * 1, y = p.y + dy * p.ry;
      c.fillStyle = mixHex('#4a9a4a', '#2a4a3a', night); this.ellipse(c, x, y, 4, 2);
      c.fillStyle = mixHex('#6ac060', '#3a6a4a', night); c.fillRect(Math.round(x - 2), Math.round(y - 1), 3, 1);
      if (dx > 0.3) { c.fillStyle = '#ffb0d8'; c.fillRect(Math.round(x), Math.round(y - 2), 2, 2); c.fillStyle = '#fff0f8'; c.fillRect(Math.round(x), Math.round(y - 2), 1, 1); }
    }
    // Ringe
    const ph = (t * 0.35) % 1;
    c.strokeStyle = `rgba(200,200,255,${0.3 * (1 - ph)})`;
    c.lineWidth = 1;
    c.beginPath(); c.ellipse(Math.round(p.x + p.rx * 0.2) + 0.5, Math.round(p.y) + 0.5, 2 + ph * 10, 1 + ph * 4, 0, 0, Math.PI * 2); c.stroke();
  }

  private drawFood(c: CanvasRenderingContext2D) {
    const z = this.g.s.zoo, b = this.barn;
    if (z.food <= 0) return;
    const x = b.x + b.w / 2 - 4, y = b.y + 18;
    const cols = ['#ff5a7a', '#e0a070', '#7ad07a'];
    for (let k = 0; k < Math.min(9, z.food); k++) { c.fillStyle = cols[k % 3]; c.fillRect(Math.round(x - 10 + k * 2.3), y - 8 - (k % 2), 2, 2); }
  }

  private drawWalker(c: CanvasRenderingContext2D, w: Walker, t: number, night: number) {
    const a = ANIMAL_BY_ID[w.id];
    const p = this.realPet(w);
    const sleep = (p?.sleep ?? 0) > 0.5;
    const happy = w.hearts > 0 || (!!w.pet && !!p && (p.love > 0 || p.eat > 0));
    const fly = FLY[w.id] ?? 0;
    const s = w.baby ? 0.6 : 1;
    const bob = fly && !sleep ? Math.sin(t * 2 + w.phase) * 2 : 0;
    const fy = w.y - (sleep ? Math.min(fly, 4) : fly) + bob;
    // Schatten
    c.fillStyle = 'rgba(20,40,20,0.3)';
    this.ellipse(c, w.x, w.y + 1, (a.shape === 'big' ? 10 : 7) * s * (fly ? 0.7 : 1), 2 * s);
    const glowC = NIGHT_GLOW[w.id];
    if (glowC && night > 0.3) { c.fillStyle = `rgba(${glowC},${0.18 * night})`; this.disc(c, w.x, fy - 10 * s, 16 * s); }
    const anim = sleep ? '_sleep' : happy ? '_happy' : w.speed > 0 ? '_walk' : w.eat > 0 ? '_sniff' : idleVariant(w.id, t + w.phase);
    const sheet = 'tier_' + w.id;
    const babyAnim = w.id + '_baby' + anim;
    if (w.baby && hasAnim(sheet, babyAnim)) {
      // eigene Baby-Bilder: pixelgenau in Originalgröße (schon klein gemalt)
      // pixelgenau (Maßstab 1), sonst verzerren die Pixel (Wunsch der Person: klare Pixel-Art)
      drawSprite(c, sheet, babyAnim, t + w.phase, Math.round(w.x), Math.round(fy) - 36, { flip: w.dir < 0, scale: 2, tint: w.shiny ? '#ffc838' : undefined });
    } else if (hasAnim(sheet, w.id + anim)) {
      // Runde 30: Maßstab 2 wie Tierpfleger und Krümel im Gebiet (gleiches Pixel-Raster)
      drawSprite(c, sheet, w.id + anim, t + w.phase, Math.round(w.x), Math.round(fy) - 36, { flip: w.dir < 0, scale: 2, tint: w.shiny ? '#ffc838' : undefined });
    } else drawAnimal(c, a, w.x, fy, t + w.phase, w.dir, happy ? 1 : 0, 1.6 * s, { sleep, moving: w.speed > 0, shiny: w.shiny });
    if (w.shiny && Math.sin(t * 5 + w.phase * 3) > 0.9) this.fx.push({ kind: 'spark', x: w.x + (Math.random() - 0.5) * 16, y: fy - 6 - Math.random() * 12, vx: 0, vy: -4, life: 0.6, max: 0.6, color: '#fff2a0' });
  }

  /** Runde 28: Tierpfleger mit Laterne (bzw. Heu). */
  private drawKeeper(c: CanvasRenderingContext2D, t: number) {
    const k = this.keeper!;
    const x = Math.round(k.x), y = Math.round(k.y);
    c.fillStyle = 'rgba(20,40,20,0.3)'; this.ellipse(c, x, y + 1, 6, 1.5);
    const anim = k.carry ? 'carry_b' : k.walking ? 'walk_b' : k.target && k.wait > 0 ? 'idle_b' : 'lantern_b';
    const sheet = anim === 'carry_b' || anim === 'lantern_b' ? 'villager_job' : 'villager';
    if (hasAnim(sheet, anim)) drawSprite(c, sheet, anim, t, x, y - 12, { flip: k.dir < 0, scale: 2 });
    else { c.fillStyle = '#7a5a3a'; c.fillRect(x - 3, y - 18, 6, 18); }
    if (k.carry) { c.fillStyle = '#c8a040'; c.fillRect(x - 5, y - 27, 10, 4); c.fillStyle = '#f0d070'; c.fillRect(x - 4, y - 28, 8, 1); }
    else if (anim === 'walk_b' || anim === 'idle_b') {
      // Laterne in der Hand
      const lx = x + k.dir * 6, ly = y - 9 + (k.walking ? Math.round(Math.sin(t * 8)) : 0);
      c.fillStyle = '#3a2a2a'; c.fillRect(lx - 2, ly - 4, 4, 1); c.fillRect(lx, ly - 6, 1, 2);
      c.fillStyle = '#ffd890'; c.fillRect(lx - 1, ly - 3, 3, 3);
    }
  }

  /** Über allem (auch über der Nacht): Wunsch-Bläschen, Schlaf-Zzz, Name beim Drüberfahren. */
  private drawOver(c: CanvasRenderingContext2D, w: Walker, t: number) {
    const p = this.realPet(w);
    const s = w.baby ? 0.6 : 1;
    const fly = FLY[w.id] ?? 0;
    const top = Math.round(w.y - fly - 24 * s);
    if (p && p.sleep > 0.5) {
      const ph = (t * 0.5 + w.phase) % 1;
      this.txt('z', w.x + 6 + ph * 6, top + 4 - ph * 12, '#e8e0ff', ph < 0.5 ? 2.6 : 3.6, 0.8 * (1 - ph));
    }
    if (p && w.pet && p.wish) {
      const by = top - 8 + Math.round(Math.sin(t * 3 + w.phase) * 1.5), bx = Math.round(w.x);
      c.fillStyle = '#2a1a3a'; c.fillRect(bx - 7, by - 7, 14, 12); c.fillRect(bx - 1, by + 5, 3, 2);
      c.fillStyle = '#fff8f0'; c.fillRect(bx - 6, by - 6, 12, 10); c.fillRect(bx, by + 4, 1, 2);
      if (p.wish === 'ball') { c.fillStyle = '#ff5a5a'; this.disc(c, bx, by - 1, 3.5); c.fillStyle = '#ffffff'; c.fillRect(bx - 3, by - 1, 7, 1); }
      else if (p.wish === 'brush') { c.fillStyle = '#9a6a40'; c.fillRect(bx - 4, by - 2, 8, 3); c.fillStyle = '#e8d8b8'; for (let k = 0; k < 4; k++) c.fillRect(bx - 4 + k * 2, by + 1, 1, 2); }
      else { c.fillStyle = '#e8c890'; c.fillRect(bx - 4, by - 2, 8, 3); this.disc(c, bx - 4, by - 1, 2); this.disc(c, bx + 4, by - 1, 2); }
    }
    if (this.hover === w && w.hearts <= 0) {
      const a: AnimalDef = ANIMAL_BY_ID[w.id];
      const lvl = friendLevel(friendPoints(this.g.s.zoo, w.id));
      const name = `${a.name}${w.baby ? ' (Baby)' : ''}`;
      const y = top - (p?.wish && w.pet ? 16 : 6);
      this.txt(name, w.x, y - 4, RARITY_COLOR[a.rarity], 3.4, 1, 'rgba(20,10,34,0.85)');
      this.txt('♥'.repeat(lvl) || '·', w.x, y + 1, '#ff9ad0', 3);
      // Runde 30 (Wunsch der Person): was das Tier für immer bringt
      if (!w.baby) this.txt(`gibt dir ${animalBonusText(this.g.s.zoo, w.id)}`, w.x, y + 6, '#ffd166', 3, 1, 'rgba(20,10,34,0.85)');
      if (p?.wish && w.pet) this.txt(WISH_NAME[p.wish], w.x, w.y + 8, '#ffe0f0', 3, 1, 'rgba(20,10,34,0.75)');
    }
  }

  private drawBugs(c: CanvasRenderingContext2D, t: number, night: number) {
    for (const b of this.bugs) {
      if (night > 0.5) continue;
      const flap = Math.sin(t * 14 + b.a * 5) > 0;
      c.fillStyle = b.c;
      c.fillRect(Math.round(b.x) - 1, Math.round(b.y), 1, flap ? 2 : 1);
      c.fillRect(Math.round(b.x) + 1, Math.round(b.y), 1, flap ? 2 : 1);
      c.fillStyle = '#3a2a3a'; c.fillRect(Math.round(b.x), Math.round(b.y), 1, 2);
    }
  }

  private lights(c: CanvasRenderingContext2D, t: number, night: number) {
    const op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    // Glühwürmchen
    for (const b of this.bugs) {
      const a = 0.5 + 0.5 * Math.sin(t * 2 + b.a * 3);
      c.fillStyle = `rgba(200,255,120,${0.12 * a * night})`; this.disc(c, b.x, b.y, 4);
      c.fillStyle = `rgba(230,255,170,${0.9 * a * night})`; c.fillRect(Math.round(b.x), Math.round(b.y), 1, 1);
    }
    // Laternen: Glas + Schein
    for (const [lx, ly] of this.lamps) {
      const fl = 0.92 + 0.08 * Math.sin(t * 3 + lx);
      c.fillStyle = `rgba(255,170,90,${0.07 * night * fl})`; this.disc(c, lx, ly - 25, 20);
      c.fillStyle = `rgba(255,200,120,${0.12 * night * fl})`; this.disc(c, lx, ly - 25, 10);
      c.fillStyle = `rgba(255,226,150,${night})`; c.fillRect(lx - 2, ly - 27, 4, 5);
      c.fillStyle = `rgba(255,250,220,${night})`; c.fillRect(lx - 1, ly - 26, 2, 2);
    }
    // Lichterkette am Zaun (durchhängend zwischen den Pfosten)
    { const fy0 = this.hor + 6, gate0 = Math.round(this.bw * 0.52), cols = ['255,140,170', '255,214,110', '150,210,255', '190,255,150'];
      for (let x = 2, n = 0; x < this.bw; x += 4, n++) {
        if (Math.abs(x - gate0) < 18) continue;
        const sag = Math.sin(((x - 2) % 12) / 12 * Math.PI) * 2;
        const y = Math.round(fy0 - 9 + sag), col = cols[n % 4];
        const tw = 0.75 + 0.25 * Math.sin(t * 1.5 + n * 1.7);
        c.fillStyle = `rgba(${col},${0.16 * night * tw})`; this.disc(c, x, y + 1, 2.5);
        c.fillStyle = `rgba(${col},${0.95 * night * tw})`; c.fillRect(x, y + 1, 1, 1);
      } }
    // Stallfenster, Laternen am Tor
    const b = this.barn, gate = Math.round(this.bw * 0.52), fy = this.hor + 6;
    const warm = (x: number, y: number, r: number, a: number) => {
      c.fillStyle = `rgba(255,190,110,${a * 0.08 * night})`; this.disc(c, x, y, r);
      c.fillStyle = `rgba(255,210,140,${a * 0.14 * night})`; this.disc(c, x, y, r * 0.55);
    };
    warm(b.x + b.w / 2, b.y - 32, 18, 1);
    warm(gate - 14, fy - 30, 16, 1);
    warm(gate + 14, fy - 30, 16, 1);
    c.fillStyle = `rgba(255,230,160,${night})`;
    c.fillRect(gate - 15, fy - 33, 2, 3); c.fillRect(gate + 13, fy - 33, 2, 3);
    c.fillRect(b.x + b.w / 2 - 3, b.y - 34, 6, 4);
    for (const wx of [b.x + 5, b.x + b.w - 13]) {
      c.fillStyle = `rgba(255,190,110,${0.1 * night})`; this.disc(c, wx + 4, b.y - 17, 9);
      c.fillStyle = `rgba(255,214,140,${night})`; c.fillRect(wx + 1, b.y - 19, 6, 5);
      c.fillStyle = `rgba(120,60,40,${night})`; c.fillRect(wx + 4, b.y - 19, 1, 5); c.fillRect(wx + 1, b.y - 17, 6, 1);
    }
    // Laterne des Tierpflegers
    if (this.keeper) {
      const k = this.keeper, lx = k.x + (k.carry ? 0 : k.dir * 6), ly = k.y - 10;
      c.fillStyle = `rgba(255,180,100,${0.08 * night})`; this.disc(c, lx, ly, 16);
      c.fillStyle = `rgba(255,205,130,${0.12 * night})`; this.disc(c, lx, ly, 7);
    }
    // Leucht-Tiere
    for (const w of this.walkers) {
      const gl = NIGHT_GLOW[w.id];
      if (!gl) continue;
      const fy2 = w.y - (FLY[w.id] ?? 0) - 10;
      c.fillStyle = `rgba(${gl},${0.12 * night})`; this.disc(c, w.x, fy2, 14);
    }
    c.globalCompositeOperation = op;
  }

  /** Warme Lichtflecken auf der Wiese unter den Laternen und vor dem Stall (unter den Tieren). */
  private groundLight(c: CanvasRenderingContext2D, night: number) {
    const op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    const pool = (x: number, y: number, rx: number, ry: number) => {
      c.fillStyle = `rgba(255,170,90,${0.06 * night})`; this.ellipse(c, x, y, rx, ry);
      c.fillStyle = `rgba(255,190,110,${0.07 * night})`; this.ellipse(c, x, y, rx * 0.6, ry * 0.6);
    };
    for (const [lx, ly] of this.lamps) pool(lx, ly + 1, 22, 8);
    const b = this.barn; pool(b.x + b.w / 2, b.y + 4, 30, 9);
    // Mond im Teich
    const p = this.pond;
    c.fillStyle = `rgba(220,215,255,${0.25 * night})`; this.ellipse(c, p.x - p.rx * 0.35, p.y + 1, 5, 1.5);
    c.fillStyle = `rgba(220,215,255,${0.12 * night})`; this.ellipse(c, p.x - p.rx * 0.35, p.y + 4, 3, 1);
    c.globalCompositeOperation = op;
  }

  private drawFx(c: CanvasRenderingContext2D) {
    for (const f of this.fx) {
      const a = Math.min(1, f.life / (f.max * 0.4));
      c.globalAlpha = a;
      if (f.kind === 'heart') {
        const x = Math.round(f.x), y = Math.round(f.y);
        c.fillStyle = f.color!;
        c.fillRect(x - 2, y - 1, 2, 2); c.fillRect(x, y - 1, 2, 2); c.fillRect(x - 1, y + 1, 2, 1);
      } else if (f.kind === 'spark') {
        c.fillStyle = f.color!; c.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
      } else {
        this.txt(f.text!, f.x, f.y, f.color!, 4.2, a);
      }
    }
    c.globalAlpha = 1;
  }
}

/** Für Tests im Browser: `game.onZooPark()` öffnet, Esc schließt. */
export const zooParkOpen = () => !!open;

