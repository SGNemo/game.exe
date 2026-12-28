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
import { drawAnimal, idleVariant, type Pet } from '../world/zoo';
import { isModalOpen } from './modal';
import { glowDisc, lightMap, paintPark, type ParkLight, type ParkPlan } from './parkart';
import { openZooAlbum } from './zoo';
import { drawZeichen, setZeichen, zeichen } from './zeichen';

/** Ziel-Höhe der Szene in Pixeln (die Szene wird ganzzahlig hochskaliert). */
const SCENE_H = 270;
/** Tiere, die schweben statt laufen (Höhe über dem Boden). */
const FLY: Record<string, number> = { motte: 12, libelle: 14, leerqualle: 16, himmelswal: 20, phoenix: 0 };
/** Bildhöhe der Sheets auf der Wiese (Boden = unterste Reihe) */
const SHEET_H: Record<string, number> = { park: 60, park_small: 16, zoo_props: 24, zoo_deco: 40, env_tree: 48, env_small: 32, flora: 16 };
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
  /** Runde 48: Licht der Laternen für Dinge und Tiere (halbe Szenen-Pixel) und Ebene, auf der die Tiere gemalt werden */
  private lm: HTMLCanvasElement | null = null;
  private layer = document.createElement('canvas');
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
        <div class="zp-btns"><button class="px-btn zp-album">Sammlung</button><button class="px-btn zp-close">Zurück ${zeichen('kreuz')}</button></div>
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
    for (let i = 0; i < 3; i++) this.clouds.push({ x: Math.random() * this.bw, y: 2 + Math.random() * 18, w: 30 + Math.random() * 40, v: 2 + Math.random() * 3 });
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
  private get barn() { return { x: Math.round(this.bw * 0.13), y: this.hor + 40, w: 96, h: 60 }; }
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
    // Glühwürmchen
    const want = 16;
    while (this.bugs.length < want) this.bugs.push({ x: Math.random() * this.bw, y: this.hor + 10 + Math.random() * (this.bh - this.hor - 20), a: Math.random() * 6, c: ['#ffd0f0', '#fff2a0', '#a8e0ff', '#ffb0a0'][Math.floor(Math.random() * 4)] });
    if (this.bugs.length > want) this.bugs.length = want;
    for (const b of this.bugs) { b.a += dt * 0.6; b.x += Math.cos(b.a * 0.7) * 10 * dt; b.y += Math.sin(b.a * 1.3) * 6 * dt; if (b.x < 0) b.x = this.bw; if (b.x > this.bw) b.x = 0; }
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
      const bt = left > 0 ? `Streichel-Glück: Erz +${pct(this.g.st.zoo.petBuff)} · noch ${Math.ceil(left)} s` : 'Streicheln = kurz mehr Erz';
      if (this.buffEl.dataset.t !== bt) { this.buffEl.dataset.t = bt; setZeichen(this.buffEl as HTMLElement, 'herz', bt); }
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
      if (after > before) this.text(w.x, top - 15, `Freundschaft Stufe ${after}: ${animalBonusText(z, w.id)} für immer!`, '#ffd166');
      else this.text(w.x, top - 15, `Pflege ${(z.care[w.id] % CARE_PER) || CARE_PER}/${CARE_PER} bis mehr Bonus · Erz +${pct(this.g.st.zoo.petBuff)} kurz`, '#ffd166');
    } else {
      const ready = p.ready <= 0;
      this.g.zoo.pet(p);
      // Runde 30 (Wunsch der Person): was das Tier für immer bringt, und was Streicheln kurz bringt
      this.text(w.x, top - 6, `${a.name} · gibt dir ${animalBonusText(this.g.s.zoo, w.id)}`, '#ff9ad0');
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

  /** Runde 48: Landschaft im Raster der Tiere, einmal je Fenstergröße gemalt; Licht steckt schon drin. */
  private plan(): ParkPlan {
    const h = (n: number) => n / 2, bw = this.bw, bh = this.bh, hor = this.hor, p = this.pond, b = this.barn, gate = this.gate;
    const lights: ParkLight[] = this.lamps.map(([x, y]) => ({ x: h(x), y: h(y), rx: 24, ry: 10, a: 0.95 }));
    lights.push({ x: h(b.x + b.w / 2), y: h(b.y + 6), rx: 34, ry: 11, a: 0.8 }, { x: h(gate), y: h(hor + 14), rx: 30, ry: 9, a: 0.8 });
    return {
      w: Math.ceil(bw / 2), h: Math.ceil(bh / 2), hor: Math.round(h(hor)), gate: h(gate), lights,
      path: y => { const k = (y * 2 - hor) / (bh - hor); return [h(gate + Math.sin(k * 3.2) * bw * 0.06 - k * bw * 0.04), h(9 + k * 20)]; },
      pond: { x: h(p.x), y: h(p.y), rx: h(p.rx), ry: h(p.ry) },
    };
  }
  private get gate() { return Math.round(this.bw * 0.26) * 2; }

  private bake() {
    const plan = this.plan(), bg = paintPark(plan);
    const heads: ParkLight[] = this.lamps.map(([x, y]) => ({ x: x / 2, y: y / 2 - 14, rx: 24, ry: 24, a: 0.85 }));
    const b = this.barn;
    heads.push({ x: (b.x + b.w / 2) / 2, y: b.y / 2 - 14, rx: 40, ry: 34, a: 0.55 }, { x: this.gate / 2, y: this.hor / 2 - 8, rx: 34, ry: 28, a: 0.7 });
    this.lm = lightMap(plan, heads);
    const cv = document.createElement('canvas');
    cv.width = plan.w; cv.height = plan.h;
    const c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    this.paintThings(c);
    this.shade(c, plan.w, plan.h);
    bg.getContext('2d')!.drawImage(cv, 0, 0);
    this.bg = bg;
  }

  /** Nacht und Laternenlicht auf alles legen, was auf dieser Ebene gemalt ist (Umrisse bleiben dunkel). */
  private shade(c: CanvasRenderingContext2D, w: number, h: number) {
    if (!this.lm) return;
    c.globalCompositeOperation = 'source-atop';
    c.drawImage(this.lm, 0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  }

  private draw() {
    const c = this.ctx, bw = this.bw, bh = this.bh, t = this.t;
    this.tctx.clearRect(0, 0, this.tcv.width, this.tcv.height);
    const key = `${bw}x${bh}|${this.g.st.zoo.cave}|${this.g.st.zoo.tree}|${this.g.st.zoo.toys}`;
    if (key !== this.bgKey || !this.bg) { this.bgKey = key; this.bake(); this.layer.width = bw; this.layer.height = bh; }
    c.imageSmoothingEnabled = false;
    c.drawImage(this.bg!, 0, 0, this.bg!.width * 2, this.bg!.height * 2);
    this.sky(c);
    { this.tctx.font = `${Math.round(8 * this.k)}px Silkscreen, monospace`; this.tctx.textAlign = 'center'; this.tctx.fillStyle = '#3a1f2c'; this.tctx.fillText('TIERGARTEN', Math.round(this.gate * this.k), Math.round((this.hor + 14 - 48) * this.k), 66 * this.k); }
    this.drawPond(c, t);
    // Tiere nach Tiefe sortiert auf eine eigene Ebene, damit Nacht und Laternenlicht nur sie treffen
    const list = [...this.walkers].sort((a, b) => a.y - b.y);
    for (const w of list) this.drawShadow(c, w);
    const l = this.layer.getContext('2d')!;
    l.imageSmoothingEnabled = false;
    l.clearRect(0, 0, bw, bh);
    this.drawFood(l);
    const k = this.keeper;
    let keeperDrawn = !k;
    for (const w of list) {
      if (!keeperDrawn && k && k.y < w.y) { this.drawKeeper(l, t); keeperDrawn = true; }
      this.drawWalker(l, w, t);
    }
    if (!keeperDrawn) this.drawKeeper(l, t);
    this.shade(l, bw, bh);
    this.lights(c, t);
    c.drawImage(this.layer, 0, 0);
    this.sparks(c, t);
    for (const w of list) this.drawOver(c, w, t);
    this.drawFx(c);
  }

  /** Leben am Himmel: funkelnde Sterne und ziehende Wolken (Bilder wie über dem Dorf) */
  private sky(c: CanvasRenderingContext2D) {
    const r = rng(7), hor = this.hor;
    for (let i = 0; i < 26; i++) {
      const x = Math.round(r() * this.bw / 2) * 2, y = Math.round(r() * hor * 0.28) * 2, sp = 0.5 + r() * 0.7;
      c.fillStyle = `rgba(236,226,255,${0.35 + 0.35 * Math.sin(this.t * sp + i)})`;
      c.fillRect(x, y, 2, 2);
      if (i % 6 === 0) { c.fillStyle = 'rgba(190,176,240,0.28)'; c.fillRect(x - 2, y, 6, 2); c.fillRect(x, y - 2, 2, 6); }
    }
    this.clouds.forEach((cl, i) => drawSprite(c, 'sky_cloud', `night_${i % 3 + 1}`, 0, Math.round(cl.x / 2) * 2, Math.round(cl.y / 2) * 2 + 12, { scale: 2, alpha: 0.55 }));
  }

  private disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      if (hw > 0) c.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 1);
    }
  }

  /** Alles, was fest auf der Wiese steht: Sprites wie im Dorf, nach Tiefe sortiert (halbe Szenen-Pixel, x = Mitte, y = Boden). */
  private paintThings(c: CanvasRenderingContext2D) {
    const bw = this.bw, bh = this.bh, hor = this.hor, b = this.barn, p = this.pond, gate = this.gate, st = this.g.st.zoo;
    const things: [number, () => void][] = [];
    const put = (sheet: string, anim: string, x: number, y: number, w: number, flip = false) => {
      if (!hasAnim(sheet, anim)) return;
      const X = Math.round(x / 2), Y = Math.round(y / 2);
      things.push([Y, () => {
        // weicher Boden-Schatten aus Pixel-Reihen
        c.fillStyle = 'rgba(10,8,30,0.42)';
        c.fillRect(X - Math.round(w * 0.42), Y - 1, Math.round(w * 0.84), 2); c.fillRect(X - Math.round(w * 0.32), Y + 1, Math.round(w * 0.64), 1);
        const fh = SHEET_H[sheet];
        drawSprite(c, sheet, anim, 0, X, Y - fh / 2, { flip });
      }]);
    };
    // Zaun
    const fy = hor + 12;
    for (let x = 24; x < bw + 24; x += 48) for (const s of [-1, 1]) { const X = gate + s * (x + 22); if (X > -30 && X < bw + 30) put('park_small', 'fence', X, fy, 0); }
    // Schnur der Lichterkette
    things.push([Math.round(fy / 2) + 0.1, () => {
      c.fillStyle = '#1a1230';
      for (const s of [-1, 1]) for (let q = 0; q < bw / 2; q++) { const n = 1 + q / 4; c.fillRect(Math.round(gate / 2 + s * (21 + q + 4)), Math.round((hor - 14) / 2 + Math.sin((n % 6) / 6 * Math.PI) * 3) - 1, 1, 1); }
    }]);
    put('park', 'gate', gate, hor + 16, 0);
    put('park', 'barn', b.x + b.w / 2, b.y + 4, 56);
    put('zoo_props', 'hay', b.x + b.w + 34, b.y + 4, 24);
    put('zoo_props', 'hay', b.x + b.w + 62, b.y + 14, 24, true);
    put('env_small', 'barrel', b.x - 14, b.y + 10, 14);
    // Bäume
    put('env_tree', 'tree_round_1', bw * 0.95, hor + 38, 30);
    put('env_tree', 'tree_0', bw * 0.845, hor + 18, 26);
    put('env_tree', 'tree_2', bw * 0.36, hor + 20, 26);
    put('env_tree', 'tree_blossom_2', bw * 0.665, hor + 24, 28);
    put('env_tree', 'tree_round_0', bw * 0.03, hor + 50, 30);
    put('env_small', 'bench', p.x + 10, p.y - p.ry - 8, 24);
    // Futterstelle
    const [fx, fy2] = this.feedSpot;
    put('zoo_props', 'trough', fx, fy2 + 6, 22);
    put('park_small', 'bowls', fx + 62, fy2 + 8, 24);
    put('park_small', 'sack', fx - 50, fy2 + 4, 14);
    this.beds.forEach(([x, y], i) => put('park_small', `bed_${i % 3}`, x, y + 6, 24));
    // Deko-Upgrades
    if (st.cave > 0) put('zoo_deco', `cave_${Math.min(3, st.cave)}`, this.den.x, this.den.y + 12, 30);
    if (st.tree > 0) put('zoo_deco', `tree_${Math.min(3, st.tree)}`, bw * 0.93, hor + 96, 18);
    if (st.toys > 0) put('zoo_deco', 'toybox', bw * 0.27, bh - 34, 20);
    // Schilf und Stauden am Teich, Kleinkram im Gras
    for (const [dx, dy, a] of [[-0.98, -0.25, 'reeds'], [-1.02, 0.2, 'reeds'], [0.98, 0.2, 'tuft_tall'], [-0.7, 0.86, 'flower_blue'], [0.55, -0.95, 'tuft_tall']] as [number, number, string][]) put('flora', a, p.x + dx * p.rx, p.y + dy * p.ry + 10, 0);
    for (const [x, y, a] of [[0.05, 0.86, 'bush'], [0.965, 0.93, 'bush'], [0.44, 0.93, 'flower_pink'], [0.185, 0.97, 'shroom_red'], [0.56, 0.965, 'clover_patch'], [0.9, 0.6, 'flower_gold'], [0.37, 0.6, 'rock'], [0.8, 0.95, 'rock']] as [number, number, string][]) put('flora', a, bw * x, bh * y, 0);
    for (const [lx, ly] of this.lamps) put('env_small', 'lamp', lx, ly, 8);
    things.sort((a, z) => a[0] - z[0]);
    for (const [, f] of things) f();
  }

  /** Leben im Teich: Glitzer-Striche, Ringe und Seerosen (das Wasser selbst liegt im Bild) */
  private drawPond(c: CanvasRenderingContext2D, t: number) {
    const p = this.pond, e = (n: number) => Math.round(n / 2) * 2;
    for (let i = 0; i < 12; i++) {
      const ph = (t * 0.16 + i * 0.37) % 1, n = Math.floor(t * 0.16 + i * 0.37);
      const a = ((i * 37 + n * 61) % 100) / 100, b = ((i * 53 + n * 29) % 100) / 100;
      const y = e(p.y + (b - 0.5) * p.ry * 1.5), hw = p.rx * 0.8 * Math.sqrt(Math.max(0, 1 - ((y - p.y) / p.ry) ** 2));
      c.fillStyle = `rgba(168,176,232,${0.34 * Math.sin(ph * Math.PI)})`;
      c.fillRect(e(p.x + (a * 2 - 1) * hw) - 4, y, 6 + (i % 3) * 2, 2);
    }
    // Ring, wo ein Fisch schnappt: vier Bögen aus Pixeln
    const ph = (t * 0.3) % 1, rx = 3 + ph * 16, ry = 1 + ph * 6, qx = e(p.x + p.rx * 0.2), qy = e(p.y + 2);
    c.fillStyle = `rgba(170,180,235,${0.4 * (1 - ph)})`;
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; if (i % 5 === 4) continue; c.fillRect(e(qx + Math.cos(a) * rx), e(qy + Math.sin(a) * ry), 2, 2); }
    for (const [dx, dy, f] of [[0.42, 0.3, 1], [-0.28, 0.42, 0], [0.56, -0.3, 0], [-0.52, -0.1, 1]]) {
      const x = e(p.x + dx * p.rx + Math.sin(t * 0.5 + dx * 9)), y = e(p.y + dy * p.ry);
      const px = (a: number, b: number, w: number, col: string) => { c.fillStyle = col; c.fillRect(x + a * 2, y + b * 2, w * 2, 2); };
      px(-3, 0, 7, '#0d1c30'); px(-2, 1, 5, '#0d1c30'); px(-2, -1, 5, '#2f5e50'); px(-3, 0, 6, '#24493f'); px(-1, -1, 2, '#4a8062'); px(1, 0, 1, '#0d1c30');
      if (f) { px(-1, -2, 3, '#9a5a88'); px(0, -3, 1, '#d892b4'); px(0, -2, 1, '#e8cc7c'); }
    }
  }

  private drawFood(c: CanvasRenderingContext2D) {
    const z = this.g.s.zoo, b = this.barn;
    if (z.food <= 0) return;
    const x = b.x + b.w / 2 - 4, y = b.y + 18;
    const cols = ['#ff5a7a', '#e0a070', '#7ad07a'];
    for (let k = 0; k < Math.min(9, z.food); k++) { c.fillStyle = cols[k % 3]; c.fillRect(Math.round(x - 10 + k * 2.3), y - 8 - (k % 2), 2, 2); }
  }

  /** Schatten im Gras: drei Pixel-Reihen */
  private drawShadow(c: CanvasRenderingContext2D, w: Walker) {
    const r = Math.round((ANIMAL_BY_ID[w.id].shape === 'big' ? 9 : 7) * (w.baby ? 0.6 : 1) * (FLY[w.id] ? 0.7 : 1)), x = Math.round(w.x / 2) * 2, y = Math.round(w.y / 2) * 2;
    c.fillStyle = 'rgba(8,8,28,0.4)';
    c.fillRect(x - r * 2 + 2, y - 2, r * 4 - 4, 2); c.fillRect(x - r * 2, y, r * 4, 2); c.fillRect(x - r * 2 + 4, y + 2, r * 4 - 8, 2);
  }

  private drawWalker(c: CanvasRenderingContext2D, w: Walker, t: number) {
    const a = ANIMAL_BY_ID[w.id];
    const p = this.realPet(w);
    const sleep = (p?.sleep ?? 0) > 0.5;
    const happy = w.hearts > 0 || (!!w.pet && !!p && (p.love > 0 || p.eat > 0));
    const fly = FLY[w.id] ?? 0;
    const s = w.baby ? 0.6 : 1;
    const bob = fly && !sleep ? Math.sin(t * 2 + w.phase) * 2 : 0;
    const fy = w.y - (sleep ? Math.min(fly, 4) : fly) + bob;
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
    c.fillStyle = 'rgba(8,8,28,0.5)'; c.fillRect(x - 8, y, 16, 2); c.fillRect(x - 10, y - 2, 20, 2);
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
      // Runde 53: Herzen als Pixel-Zeichen statt Schriftzeichen (Silkscreen hat kein ♥)
      if (lvl) { const sc = Math.max(1, Math.round(this.k / 2)), step = 8 * sc, x0 = Math.round(w.x * this.k - ((lvl - 1) * step) / 2);
        for (let i = 0; i < lvl; i++) drawZeichen(this.tctx, 'herz', x0 + i * step, Math.round((y - 1) * this.k), sc); }
      else this.txt('·', w.x, y + 1, '#ff9ad0', 3);
      // Runde 30 (Wunsch der Person): was das Tier für immer bringt
      if (!w.baby) this.txt(`gibt dir ${animalBonusText(this.g.s.zoo, w.id)}`, w.x, y + 6, '#ffd166', 3, 1, 'rgba(20,10,34,0.85)');
      if (p?.wish && w.pet) this.txt(WISH_NAME[p.wish], w.x, w.y + 8, '#ffe0f0', 3, 1, 'rgba(20,10,34,0.75)');
    }
  }

  /** Weicher Schein in Pixeln (Radius in halben Szenen-Pixeln) */
  private glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) {
    const g = glowDisc(r, col);
    c.globalAlpha = a;
    c.drawImage(g, Math.round(x / 2 - r) * 2, Math.round(y / 2 - r) * 2, g.width * 2, g.height * 2);
    c.globalAlpha = 1;
  }

  /** Schein der Lampen hinter den Tieren (das Licht am Boden steckt schon im Bild) */
  private lights(c: CanvasRenderingContext2D, t: number) {
    c.globalCompositeOperation = 'lighter';
    for (const [lx, ly] of this.lamps) this.glow(c, lx, ly - 52, 20, '255,176,96', 0.3 + 0.03 * Math.sin(t * 1.3 + lx));
    const b = this.barn, m = b.x + b.w / 2;
    this.glow(c, m, b.y - 88, 13, '255,176,96', 0.34);
    for (const s of [-1, 1]) { this.glow(c, m + s * 36, b.y - 30, 11, '255,176,96', 0.32); this.glow(c, this.gate + s * 37, this.hor - 20, 13, '255,176,96', 0.34); }
    // Lichterkette: hängt in Bögen am Zaun, die Birnchen atmen ruhig
    const cols = ['255,140,170', '255,206,110', '150,200,255', '180,240,150'];
    for (const s of [-1, 1]) for (let n = 1; ; n++) {
      const x = this.gate + s * (42 + n * 8);
      if (x < 0 || x > this.bw) break;
      if (x > b.x - 20 && x < b.x + b.w + 20) continue;
      const y = this.hor - 14 + Math.round(Math.sin((n % 6) / 6 * Math.PI) * 3) * 2, col = cols[n % 4], a = 0.8 + 0.2 * Math.sin(t * 0.9 + n * 1.7);
      this.glow(c, x, y, 3, col, 0.3 * a);
      c.fillStyle = `rgba(${col},${0.85 * a})`; c.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 2, 2);
    }
    if (this.keeper) { const k = this.keeper; this.glow(c, k.x + (k.carry ? 0 : k.dir * 6), k.y - 10, 13, '255,180,100', 0.3); }
    for (const w of this.walkers) { const gl = NIGHT_GLOW[w.id]; if (gl) this.glow(c, w.x, w.y - (FLY[w.id] ?? 0) - 10, 11, gl, 0.26); }
    c.globalCompositeOperation = 'source-over';
  }

  /** Glühwürmchen: kleine Lichter vor allem anderen */
  private sparks(c: CanvasRenderingContext2D, t: number) {
    c.globalCompositeOperation = 'lighter';
    for (const b of this.bugs) {
      const a = 0.5 + 0.5 * Math.sin(t * 1.4 + b.a * 3);
      this.glow(c, b.x, b.y, 4, '190,240,110', 0.5 * a);
      c.fillStyle = `rgba(226,250,160,${0.85 * a})`; c.fillRect(Math.round(b.x / 2) * 2, Math.round(b.y / 2) * 2, 2, 2);
    }
    c.globalCompositeOperation = 'source-over';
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

