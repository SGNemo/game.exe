// Kristall-Raum (Weltenbruch, Wunsch der Person 21.12., Antwort 6a; Vorbild „It's Fine“): ein eigener Ort tief im
// Kern. Über einem leuchtenden Raster schweben Pixel-Kisten, je Welt-Upgrade eine. Klick auf eine Kiste öffnet ihre
// Karte (Stufe, Wirkung jetzt → danach, Kosten in Urkristallen, Kaufen). Unten eine Leiste mit allen Boni.
// Optik in Lila/Gold statt Neon-Grün, alles als echte Pixel (Szene klein gemalt, ganzzahlig hochskaliert).
// Nur Anzeige und Kauf; Regeln und Zahlen: data/welt.ts.
import { fmt } from '../format';
import { sfx } from '../sfx';
import { buyWeltUp, WELT_MAX, WELT_UPS, weltCost, weltLevel, weltUpOpen, welt, type WeltUpDef } from '../data/welt';
import { WELT_STEP } from '../data/weltfx';
import type { Game } from '../world/game';
import { esc } from './modal';

const SCENE_H = 210;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const roman = (n: number) => ROMAN[n] ?? String(n);

/** 12×12-Bilder vorn auf den Kisten. # = dunkler Rand, a = Hauptfarbe, b = Licht, c = Schatten. */
const ICONS: Record<string, { px: string[]; a: string; b: string; c: string }> = {
  kraft: { a: '#c9c3d6', b: '#ffffff', c: '#8a6a3a', px: [
    '............', '..#####.....', '.#abbba#....', '#aa###aa#...', '##.#c#.##...', '....#c#.....',
    '.....#c#....', '......#c#...', '.......#c#..', '........#c#.', '.........##.', '............'] },
  glanz: { a: '#ffd25a', b: '#fff1b8', c: '#b8892a', px: [
    '............', '...######...', '..#bbaaaa#..', '.#bbaaaaac#.', '############', '.#aaaaaaac#.',
    '..#aaaaac#..', '...#aaac#...', '....#ac#....', '.....##.....', '............', '............'] },
  tempo: { a: '#8fd3ff', b: '#e6f6ff', c: '#4a7fb0', px: [
    '............', '.......##...', '......#bb#..', '.....#bba#..', '....#bba#...', '...#aaa#....',
    '..#aaa#####.', '.#aaaaaaaa#.', '..####aac#..', '.....#ac#...', '.....#c#....', '.....##.....'] },
  splitter: { a: '#ff8adf', b: '#ffd6f5', c: '#a8429a', px: [
    '.....##.....', '....#bb#....', '....#ba#....', '...#bbaa#...', '...#baac#...', '..#bbaaac#..',
    '..#baaaac#..', '...#aaac#...', '...#aaac#...', '....#ac#....', '....#ac#....', '.....##.....'] },
  vorrat: { a: '#c08a4a', b: '#f0c890', c: '#7a4e22', px: [
    '............', '....####....', '...#c##c#...', '....#bb#....', '..##bbaa##..', '.#bbaaaaac#.',
    '#bbaa##aaac#', '#baa#ff#aac#', '#baaa##aaac#', '.#aaaaaaac#.', '..#ccccccc#.', '...#######..'] },
  quelle: { a: '#a78bff', b: '#e8e0ff', c: '#5b3fb0', px: [
    '.....##.....', '....#bb#....', '...#bbaa#...', '..#bbaaac#..', '.#bbaaaaac#.', '.#baaaaaac#.',
    '#bbaaaaaaac#', '#baaaaaaacc#', '.#aaaaaacc#.', '..#ccccccc#.', '...#######..', '............'] },
};

interface Crate { u: WeltUpDef; x: number; y: number; phase: number; hover: number }

let cur: WeltRaum | null = null;
export const weltRaumOpen = () => !!cur;

export function openWeltRaum(game: Game, onClose?: () => void) {
  if (cur) return;
  cur = new WeltRaum(game, onClose);
}

class WeltRaum {
  private root: HTMLElement;
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private W = 480; private H = SCENE_H; private scale = 2;
  private crates: Crate[] = [];
  private sel: Crate | null = null;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private stars: { x: number; y: number; p: number; c: string }[] = [];
  private dust: { x: number; y: number; v: number; p: number }[] = [];
  private iris = 0;
  private closing = -1;

  constructor(private game: Game, private onClose?: () => void) {
    this.root = document.createElement('div');
    this.root.id = 'weltraum';
    this.root.innerHTML = `
      <canvas class="wr-cv"></canvas>
      <div class="wr-top"><div class="wr-lvl"><b>Weltenbruch ${roman(welt(game.s).n)}</b><span class="wr-gems"></span></div>
        <button class="wr-back">◀ Zurück</button>
        <div class="wr-kris"><i class="wr-k"></i><b></b><small>Urkristalle</small></div></div>
      <div class="wr-card" hidden></div>
      <div class="wr-bar"></div>`;
    document.body.append(this.root);
    this.cv = this.root.querySelector('.wr-cv')!;
    this.g = this.cv.getContext('2d')!;
    game.parkOpen = true; // Welt nicht malen, solange der Raum offen ist
    this.root.querySelector('.wr-back')!.addEventListener('click', () => this.close());
    this.cv.addEventListener('pointermove', e => this.hover(e));
    this.cv.addEventListener('click', e => this.click(e));
    addEventListener('keydown', this.onKey);
    addEventListener('resize', this.fit);
    this.fit();
    this.seed();
    this.renderHud();
    sfx('ultra', 0.7);
    this.raf = requestAnimationFrame(this.frame);
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (this.sel) { this.select(null); return; }
    this.close();
  };

  private fit = () => {
    this.scale = Math.max(1, Math.round(innerHeight / SCENE_H));
    this.W = Math.ceil(innerWidth / this.scale);
    this.H = Math.ceil(innerHeight / this.scale);
    this.cv.width = this.W; this.cv.height = this.H;
    this.cv.style.width = `${this.W * this.scale}px`;
    this.cv.style.height = `${this.H * this.scale}px`;
    this.root.style.setProperty('--wr', String(this.scale));
    this.layout();
  };

  /** Kisten in einem flachen Bogen über dem Raster (4 bzw. 6). */
  private layout() {
    const ups = WELT_UPS;
    const n = ups.length;
    const span = Math.min(this.W - 80, 64 * n);
    const old = new Map(this.crates.map(c => [c.u.id, c]));
    this.crates = ups.map((u, i) => {
      const k = n === 1 ? 0.5 : i / (n - 1);
      const x = Math.round(this.W / 2 - span / 2 + k * span);
      const arc = Math.pow(k - 0.5, 2) * 4; // Mitte etwas vorn (tiefer)
      const y = Math.round(this.H * 0.56 - arc * 14);
      return { u, x, y, phase: old.get(u.id)?.phase ?? i * 1.7, hover: old.get(u.id)?.hover ?? 0 };
    });
  }

  private seed() {
    let a = 12345;
    const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    this.stars = Array.from({ length: 140 }, () => ({ x: r(), y: r() * 0.5, p: r() * 6.28, c: r() < 0.2 ? '#ffd25a' : r() < 0.5 ? '#b9a9ff' : '#ffffff' }));
    this.dust = Array.from({ length: 40 }, () => ({ x: r(), y: r(), v: 0.01 + r() * 0.02, p: r() * 6.28 }));
  }

  private frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    if (this.closing >= 0) {
      this.closing += dt;
      if (this.closing > 0.35) { this.finish(); return; }
    } else this.iris = Math.min(1, this.iris + dt * 2.2);
    for (const c of this.crates) c.hover += ((c === this.sel || c === this.hot ? 1 : 0) - c.hover) * Math.min(1, dt * 10);
    this.draw();
    this.placeCard();
    this.raf = requestAnimationFrame(this.frame);
  };

  private hot: Crate | null = null;

  private draw() {
    const g = this.g, W = this.W, H = this.H, t = this.t;
    g.imageSmoothingEnabled = false;
    // Hintergrund: tiefes Lila nach unten dunkler
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#12082a'); bg.addColorStop(0.5, '#1d0d3a'); bg.addColorStop(1, '#090414');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // Sterne (sanft, kein Blinken)
    for (const s of this.stars) {
      g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 0.6 + s.p);
      g.fillStyle = s.c;
      g.fillRect(Math.floor(s.x * W), Math.floor(s.y * H), 1, 1);
    }
    g.globalAlpha = 1;
    // Kern-Leuchten am Horizont
    const hz = Math.round(H * 0.44);
    const glow = g.createRadialGradient(W / 2, hz, 4, W / 2, hz, W * 0.45);
    glow.addColorStop(0, 'rgba(255,190,90,.28)'); glow.addColorStop(0.4, 'rgba(160,90,220,.14)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    this.drawGrid(hz);
    // Kristall-Staub steigt langsam auf
    for (const d of this.dust) {
      const y = ((d.y - t * d.v) % 1 + 1) % 1;
      g.globalAlpha = 0.25 + 0.2 * Math.sin(t + d.p);
      g.fillStyle = '#ffd25a';
      g.fillRect(Math.floor(d.x * W + Math.sin(t * 0.5 + d.p) * 3), Math.floor(y * H), 1, 1);
    }
    g.globalAlpha = 1;
    // Kisten (hinten zuerst)
    const order = [...this.crates].sort((a, b) => a.y - b.y);
    for (const c of order) this.drawCrate(c);
    // Iris beim Ein- und Ausblenden
    const k = this.closing >= 0 ? 1 - this.closing / 0.35 : this.iris;
    if (k < 1) {
      g.fillStyle = '#05020c';
      const r = Math.max(0, k) * Math.hypot(W, H) * 0.6;
      g.beginPath(); g.rect(0, 0, W, H); g.arc(W / 2, H * 0.5, r, 0, Math.PI * 2, true); g.fill();
    }
  }

  /** Raster in Fluchtpunkt-Sicht, je Pixel gesetzt (keine glatten Linien). */
  private drawGrid(hz: number) {
    const g = this.g, W = this.W, H = this.H;
    const vx = W / 2;
    // waagerechte Linien: dichter zum Horizont, wandern langsam heran
    const scroll = (this.t * 0.12) % 1;
    for (let i = 0; i < 14; i++) {
      const k = (i + scroll) / 14;
      const y = Math.round(hz + Math.pow(k, 2.2) * (H - hz));
      if (y <= hz) continue;
      g.globalAlpha = 0.12 + 0.5 * k;
      g.fillStyle = i % 4 === 0 ? '#c99a3a' : '#5d33a0';
      g.fillRect(0, y, W, 1);
    }
    // Strahlen zum Fluchtpunkt
    for (let j = -12; j <= 12; j++) {
      const xb = vx + j * (W / 11);
      for (let y = hz + 1; y < H; y++) {
        const k = (y - hz) / (H - hz);
        const x = Math.round(vx + (xb - vx) * k);
        if (x < 0 || x >= W) continue;
        g.globalAlpha = 0.1 + 0.45 * k;
        g.fillStyle = j === 0 ? '#c99a3a' : '#5d33a0';
        g.fillRect(x, y, 1, 1);
      }
    }
    g.globalAlpha = 1;
  }

  private drawCrate(c: Crate) {
    const g = this.g;
    const s = this.game.s;
    const open = weltUpOpen(s, c.u);
    const lvl = weltLevel(s, c.u.id);
    const bob = Math.round(Math.sin(this.t * 1.3 + c.phase) * 2 - c.hover * 3);
    const w = 30, h = 26, d = 6; // Front, Tiefe nach oben rechts
    const x = c.x - w / 2, y = c.y - h + bob;
    // Schatten auf dem Raster
    g.globalAlpha = 0.35 - c.hover * 0.1;
    g.fillStyle = '#000';
    g.fillRect(c.x - 14, c.y + 10, 28, 2); g.fillRect(c.x - 11, c.y + 9, 22, 1); g.fillRect(c.x - 11, c.y + 12, 22, 1);
    g.globalAlpha = 1;
    const can = open && lvl < WELT_MAX && welt(s).kristall >= weltCost(lvl);
    const pal = !open ? { edge: '#2a2040', front: '#1e1532', top: '#2a1f44', side: '#170f28', trim: '#3a2d55', lit: '#4a3d68' }
      : { edge: '#0b0616', front: '#3b2566', top: '#55358f', side: '#2a1748', trim: '#c99a3a', lit: '#ffd25a' };
    // Oberseite und Seite (schräg)
    for (let i = 0; i < d; i++) {
      g.fillStyle = pal.top; g.fillRect(x + i + 1, y - i - 1, w, 1);
      g.fillStyle = pal.side; g.fillRect(x + w + i, y - i, 1, h);
    }
    g.fillStyle = pal.edge;
    g.fillRect(x + d, y - d - 1, w + 1, 1); // obere Kante
    for (let i = 0; i <= d; i++) { g.fillRect(x + i, y - i, 1, 1); g.fillRect(x + w + i, y - i, 1, 1); g.fillRect(x + w + i, y + h - i, 1, 1); }
    g.fillRect(x + w + d, y - d, 1, h);
    // Front
    g.fillStyle = pal.edge; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = pal.front; g.fillRect(x, y, w, h);
    // Bretter mit Fugen und Maserung (fest je Kiste, keine glatte Fläche)
    const seed = c.u.id.length * 7 + c.u.icon.charCodeAt(0);
    for (let py = 2; py < h - 2; py++) {
      const plank = Math.floor((py - 2) / 6);
      if ((py - 2) % 6 === 5) { g.fillStyle = pal.side; g.fillRect(x + 2, y + py, w - 4, 1); continue; }
      if (plank % 2) { g.fillStyle = open ? '#432a72' : '#221838'; g.fillRect(x + 2, y + py, w - 4, 1); }
      for (let px = 3; px < w - 3; px++) {
        const hsh = (px * 73 + py * 151 + seed * 31) % 97;
        if (hsh < 4) { g.fillStyle = open ? '#2f1c52' : '#170f28'; g.fillRect(x + px, y + py, hsh < 2 ? 2 : 1, 1); }
        else if (hsh === 50) { g.fillStyle = open ? '#6a48a8' : '#2e2448'; g.fillRect(x + px, y + py, 1, 1); }
      }
    }
    // Oberseite: Bretter-Fugen
    g.fillStyle = pal.side;
    for (let i = 1; i < d; i += 2) g.fillRect(x + i + 4, y - i - 1, 1, 1), g.fillRect(x + i + 14, y - i - 1, 1, 1), g.fillRect(x + i + 24, y - i - 1, 1, 1);
    // Beschläge (Gold) und Bretter
    g.fillStyle = pal.trim;
    g.fillRect(x, y, w, 2); g.fillRect(x, y + h - 2, w, 2); g.fillRect(x, y, 2, h); g.fillRect(x + w - 2, y, 2, h);
    g.fillStyle = pal.lit; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h);
    g.fillStyle = pal.trim; for (let i = 0; i < d; i++) g.fillRect(x + w + i, y - i, 1, 2);
    // Ecknieten
    g.fillStyle = open ? '#fff1b8' : '#5a4d78';
    for (const [px, py] of [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]]) g.fillRect(x + px, y + py, 1, 1);
    // Bild vorn (gesperrt: Schloss)
    const ic = ICONS[c.u.icon];
    if (open && ic) {
      const ox = x + (w - 12) / 2, oy = y + (h - 12) / 2;
      ic.px.forEach((row, ry) => [...row].forEach((ch, rx) => {
        if (ch === '.') return;
        g.fillStyle = ch === '#' ? '#0b0616' : ch === 'a' ? ic.a : ch === 'b' ? ic.b : ch === 'c' ? ic.c : '#0b0616';
        g.fillRect(ox + rx, oy + ry, 1, 1);
      }));
    } else if (!open) {
      const ox = Math.round(x + w / 2 - 3), oy = Math.round(y + h / 2 - 4);
      g.fillStyle = '#5a4d78'; g.fillRect(ox + 1, oy, 4, 1); g.fillRect(ox, oy + 1, 1, 3); g.fillRect(ox + 5, oy + 1, 1, 3);
      g.fillRect(ox - 1, oy + 4, 8, 5); g.fillStyle = '#1e1532'; g.fillRect(ox + 2, oy + 6, 2, 2);
    }
    // Kaufbar: warmer Schein und kleiner Funke oben
    if (can) {
      g.globalAlpha = 0.18 + 0.1 * Math.sin(this.t * 2 + c.phase);
      g.fillStyle = '#ffd25a';
      g.fillRect(x - 3, y - 3, w + 6, 1); g.fillRect(x - 3, y + h + 2, w + 6, 1);
      g.fillRect(x - 3, y - 3, 1, h + 6); g.fillRect(x + w + 2, y - 3, 1, h + 6);
      g.globalAlpha = 1;
    }
    // Stufen-Punkte unter der Kiste
    if (open) for (let i = 0; i < WELT_MAX; i++) {
      g.fillStyle = i < lvl ? '#ffd25a' : '#3b2566';
      g.fillRect(c.x - WELT_MAX * 2 + i * 4, c.y + 5 + bob, 3, 2);
    }
  }

  private toScene(e: MouseEvent) {
    const r = this.cv.getBoundingClientRect();
    return [(e.clientX - r.left) / this.scale, (e.clientY - r.top) / this.scale];
  }
  private crateAt(e: MouseEvent): Crate | null {
    const [mx, my] = this.toScene(e);
    let best: Crate | null = null;
    for (const c of this.crates) if (mx > c.x - 18 && mx < c.x + 22 && my > c.y - 36 && my < c.y + 10) best = c;
    return best;
  }
  private hover(e: MouseEvent) {
    const c = this.crateAt(e);
    if (c !== this.hot) { this.hot = c; this.cv.style.cursor = c ? 'pointer' : 'default'; }
  }
  private click(e: MouseEvent) {
    const c = this.crateAt(e);
    this.select(c === this.sel ? null : c);
    if (c) sfx('tab');
  }

  private select(c: Crate | null) {
    this.sel = c;
    const card = this.root.querySelector<HTMLElement>('.wr-card')!;
    if (!c) { card.hidden = true; return; }
    this.renderCard();
    card.hidden = false;
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  }

  private renderCard() {
    const c = this.sel, card = this.root.querySelector<HTMLElement>('.wr-card')!;
    if (!c) return;
    const s = this.game.s, u = c.u;
    const open = weltUpOpen(s, u), l = weltLevel(s, u.id), max = l >= WELT_MAX;
    const cost = weltCost(l), have = welt(s).kristall;
    card.innerHTML = open ? `
      <div class="wr-ch"><canvas class="wr-ic"></canvas><div><b>${esc(u.name)}</b><small>Stufe ${l} / ${WELT_MAX}</small></div></div>
      <p>${esc(u.desc)}</p>
      <div class="wr-bonus">${l ? esc(u.text(l)) : 'Noch nichts'}${max ? '' : ` <span>→</span> ${esc(u.text(l + 1))}`}</div>
      ${max ? '<div class="wr-max">Ganz ausgebaut</div>' : `<div class="wr-cost">Kosten <i class="wr-k"></i> <b>${fmt(cost)}</b></div>
      <button class="wr-buy" ${have < cost ? 'disabled' : ''}>${have < cost ? `Fehlt: ${fmt(cost - have)}` : 'Kaufen'}</button>`}`
      : `<div class="wr-ch"><div><b>Verschlossen</b><small>ab dem ${u.needN}. Weltenbruch</small></div></div>
      <p>Diese Kiste öffnet sich mit dem nächsten Weltenbruch.</p>`;
    const ic = card.querySelector<HTMLCanvasElement>('.wr-ic');
    if (ic) paintIcon(ic, u.icon);
    card.querySelector('.wr-buy')?.addEventListener('click', () => {
      if (!buyWeltUp(s, u.id)) return;
      sfx('relic', 1.2);
      this.game.refreshStats();
      c.hover = 2; // kleiner Hüpfer
      this.renderCard();
      this.renderHud();
    });
  }

  /** Karte über der gewählten Kiste halten. */
  private placeCard() {
    const c = this.sel;
    if (!c) return;
    const card = this.root.querySelector<HTMLElement>('.wr-card')!;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    // neben die Kiste (rechts, sonst links), mittig zur Kiste; nie unter die Leiste
    const right = (c.x + 26) * this.scale, left = (c.x - 22) * this.scale - cw;
    let x = right + cw < innerWidth - 8 ? right : left;
    x = Math.max(8, Math.min(innerWidth - cw - 8, x));
    const bar = this.root.querySelector<HTMLElement>('.wr-bar')!.offsetTop;
    let y = (c.y - 14) * this.scale - ch / 2;
    y = Math.max(70, Math.min(bar - ch - 10, y));
    card.style.left = `${Math.round(x)}px`; card.style.top = `${Math.round(y)}px`;
  }

  private renderHud() {
    const s = this.game.s, w = welt(s);
    this.root.querySelector('.wr-kris b')!.textContent = fmt(w.kristall);
    this.root.querySelector('.wr-gems')!.innerHTML = Array.from({ length: Math.min(10, w.n) }, () => '<i class="wr-k"></i>').join('');
    const bar = this.root.querySelector<HTMLElement>('.wr-bar')!;
    const val = (u: WeltUpDef) => {
      const l = weltLevel(s, u.id), st = WELT_STEP[u.id];
      return u.id === 'urvorrat' ? `+${st * l}` : `+${Math.round(st * l * 100)} %`;
    };
    const short: Record<string, string> = { urkraft: 'Krümel-Kraft', urglanz: 'Erz', urtempo: 'Lauftempo', ursplitter: 'Kernsplitter', urvorrat: 'Start-Splitter', urquelle: 'Urkristalle' };
    bar.innerHTML = WELT_UPS.filter(u => weltUpOpen(s, u)).map(u => `<div><b>${val(u)}</b><small>${short[u.id] ?? esc(u.name)}</small></div>`).join('');
  }

  private close() {
    if (this.closing >= 0) return;
    this.select(null);
    this.closing = 0;
  }

  private finish() {
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.onKey);
    removeEventListener('resize', this.fit);
    this.root.remove();
    this.game.parkOpen = false;
    cur = null;
    this.onClose?.();
  }
}

function paintIcon(c: HTMLCanvasElement, id: string) {
  const ic = ICONS[id];
  if (!ic) return;
  c.width = 12; c.height = 12;
  const g = c.getContext('2d')!;
  ic.px.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = ch === '#' ? '#0b0616' : ch === 'a' ? ic.a : ch === 'b' ? ic.b : ic.c;
    g.fillRect(x, y, 1, 1);
  }));
}
