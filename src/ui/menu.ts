// Hauptmenü (Runde 9): gemütliche Pixel-Szene vor dem Spielstart.
// Abend über dem Dorf: Sterne, Mond, Berge in Parallaxe, Lagerfeuer, Krümel, Glühwürmchen und
// ein aufgeschnittener Würfel, in dem Krümel graben. Die Musik startet mit dem ersten Klick.
import { openUpdateWindow } from './updatebox';
import './menu.css';
import { langRow, wireLang } from './langpick';
import { drawSprite, hasAnim, sheets } from '../assets';
import { BACKUP_KEY, loadLocal, SAVE_KEY, STAND_KEYS, type GameState } from '../state';
import { MenuWorld } from './menuworld';
import { openSaveTransfer } from './savexfer';
import { setFassung, SLIM } from '../data/schlank';
import { DEMO, DEMO_DEPTH, DEMO_END_KEY } from '../data/demo';
import { makeCode } from '../savefile';
import { fmtTime } from '../format';
import { fameCount } from '../data/fame';
import { versionText } from '../version';
import { currentTrack, onTrackChange } from '../music';
import { AMB_DEF, AMB_SILENT, getAmbVolume, setAmbience, setAmbVolume } from '../ambsound';
import { getVolumes, isMusicOn, isMuted, setMusic, setMuted, setVolumes, sfx, unlockAudio, VOL_DEF } from '../sfx';
import { FX, FX_LEVELS, setFxLevel, type FxLevel } from '../world/fx';
import { AWAY_FPS, FrameGate, getAwaySave, getFpsCap, getUiSize, setFx, setUiSize, uiScaleFor, uiSizeLabel, UI_SIZE_MAX, UI_SIZE_MIN, UI_SIZE_STEP } from './display';
import { closeModal, isModalOpen, openModal, tidySections } from './modal';
import { openChangelog } from './changelog';
import { glow } from '../world/glow';
import { swingFrame, TOOL_TIERS, toolTier } from '../data/tooltiers';
import { isDesktop, isFullscreen, isSteam, onFullscreen, quitGame, toggleFullscreen } from '../desktop';
import { setZeichen, zeichen } from './zeichen';
import { TESTSTAND, teststandName } from '../data/teststand';
import { meinSpiel, openTeststand, teststandDa } from './teststand';

export type MenuChoice = 'continue' | 'new' | 'fame';

export { BACKUP_KEY };
/** Spielstand-nahe Einstellungen, die ein neues Spiel mit löscht (Ton, Anzeige usw. bleiben). */
const NEW_GAME_KEYS = [SAVE_KEY, 'kb-shop-seen', DEMO_END_KEY];

const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* egal */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* egal */ } },
};

/** Löscht den Spielstand (nicht die Einstellungen) und hebt ihn als Sicherung auf. */
export function startNewGame() {
  const old = store.get(SAVE_KEY);
  if (old) store.set(BACKUP_KEY, old);
  for (const k of NEW_GAME_KEYS) store.del(k);
}

/** Holt die Sicherung zurück (nach versehentlichem „Neues Spiel“). */
export function restoreBackup(): boolean {
  const b = store.get(BACKUP_KEY);
  if (!b) return false;
  store.set(SAVE_KEY, b);
  store.del(BACKUP_KEY);
  return true;
}

// ---------------------------------------------------------------- Szene

interface Walker { sheet: string; x: number; dir: number; speed: number; min: number; max: number; pause: number; t: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; c: string }
interface Dig { col: number; row: number; hp: number; gone: number; k: number }

const ORE_ROW = ['coal', 'copper', 'iron', 'crystal', 'gold', 'emerald'];

class MenuScene {
  private t = 0;
  private S = 4;          // Bildschirm-Pixel je Szenen-Pixel
  private W = 480;
  private H = 270;
  private GY = 160;       // Boden-Linie in Szenen-Pixeln
  private walkers: Walker[] = [];
  private sparks: Spark[] = [];
  private digs: Dig[] = [];
  private shoot = { t: 6, x: 0, y: 0, life: 0 };
  private flies = Array.from({ length: 18 }, (_, i) => ({ s: i * 7.3, ph: hash(i) * 6 }));

  constructor(private cv: HTMLCanvasElement, private fame = false) { this.fit(); }

  fit() {
    const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1;
    this.cv.width = Math.floor(w * dpr);
    this.cv.height = Math.floor(h * dpr);
    // ganzzahlige Pixel-Größe: etwa 270 Szenen-Pixel hoch
    this.S = Math.max(2, Math.round((h * dpr) / 270));
    this.W = Math.ceil(this.cv.width / this.S);
    this.H = Math.ceil(this.cv.height / this.S);
    this.GY = Math.round(this.H * 0.6);
    const mid = this.W * 0.62;
    const kinds = ['krumel', 'krumel', 'krumel_bohrer', 'krumel_sammler', 'krumel_fackler'].filter(k => sheets[k]);
    this.walkers = kinds.map((sheet, i) => ({ sheet, x: mid - 80 + i * 40, dir: i % 2 ? -1 : 1, speed: 9 + hash(i + 3) * 7, min: mid - 150, max: mid + 150, pause: 0, t: hash(i) * 5 }));
    this.digs = [0, 1, 2].map(i => ({ col: 0, row: 0, hp: 1, gone: 0, k: i }));
  }

  update(dt: number) {
    this.t += dt;
    for (const w of this.walkers) {
      w.t += dt;
      if (w.pause > 0) { w.pause -= dt; continue; }
      w.x += w.dir * w.speed * dt;
      if (w.x < w.min || w.x > w.max) { w.dir *= -1; w.x = Math.max(w.min, Math.min(w.max, w.x)); }
      if (hash(Math.floor(w.t * 2) + w.speed) < 0.004) w.pause = 1.5 + hash(w.t) * 2.5;
    }
    for (const d of this.digs) {
      if (d.gone > 0) { d.gone -= dt; continue; }
      d.hp -= dt * (0.18 + d.k * 0.04);
      if (d.hp <= 0) { d.hp = 1; d.gone = 2.5; this.burst(d.k); }
    }
    for (const p of this.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }
    this.sparks = this.sparks.filter(p => p.life > 0);
    this.shoot.t -= dt;
    if (this.shoot.t <= 0 && this.shoot.life <= 0) {
      this.shoot = { t: 7 + Math.random() * 9, x: this.W * (0.3 + Math.random() * 0.6), y: this.H * (0.05 + Math.random() * 0.15), life: 1 };
    }
    if (this.shoot.life > 0) this.shoot.life -= dt * 1.4;
  }

  private digPos(k: number) {
    const mid = Math.floor(this.W * 0.62 / 16) * 16;
    const cols = [mid - 96, mid + 16, mid + 112];
    const rows = [this.GY + 64, this.GY + 48, this.GY + 80];
    return { x: cols[k], y: rows[k] };
  }

  private burst(k: number) {
    const { x, y } = this.digPos(k);
    const c = ['#ffd166', '#5ae0ff', '#ff6ad5', '#8fe3a8'][Math.floor(Math.random() * 4)];
    for (let i = 0; i < 14; i++) this.sparks.push({ x: x + 8, y: y + 8, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 60, life: 0.6 + Math.random() * 0.6, c });
  }

  render() {
    const c = this.cv.getContext('2d')!;
    const { W, H, GY, t } = this;
    c.setTransform(this.S, 0, 0, this.S, 0, 0);
    c.imageSmoothingEnabled = false;
    // Himmel in Stufen: oben tiefes Lila, am Horizont ein warmer Abend-Schimmer
    const bands = 14;
    const top = [14, 8, 32], mid = [44, 24, 78], low = [128, 62, 108];
    for (let i = 0; i < bands; i++) {
      const f = i / (bands - 1);
      const a = f < 0.65 ? top : mid, b = f < 0.65 ? mid : low, tt = f < 0.65 ? f / 0.65 : (f - 0.65) / 0.35;
      c.fillStyle = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * tt)).join(',')})`;
      c.fillRect(0, Math.floor((GY * i) / bands), W, Math.ceil(GY / bands) + 1);
    }
    // Sterne
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(hash(i) * W), y = Math.floor(hash(i + 500) * GY * 0.75);
      const tw = 0.5 + 0.5 * Math.sin(t * (0.8 + hash(i + 9) * 2) + i);
      c.fillStyle = `rgba(255,${230 + Math.floor(hash(i + 3) * 25)},255,${(0.25 + 0.75 * tw) * (1 - y / GY)})`;
      c.fillRect(x, y, 1, 1);
      if (hash(i + 77) > 0.94 && tw > 0.8) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
    }
    // Sternschnuppe
    if (this.shoot.life > 0) {
      const p = 1 - this.shoot.life, sx = this.shoot.x - p * 60, sy = this.shoot.y + p * 25;
      for (let k = 0; k < 10; k++) { c.fillStyle = `rgba(255,240,210,${(1 - k / 10) * this.shoot.life})`; c.fillRect(Math.round(sx + k * 2.4), Math.round(sy - k), 2, 1); }
    }
    // Mond mit Schein
    const mx = Math.round(W * 0.86), my = Math.round(GY * 0.2);
    glow(c, mx, my, 46, '200,190,255', 0.45);
    this.disc(c, mx, my, 11, '#f4e9cf');
    this.disc(c, mx + 4, my - 3, 3, '#ddcfae');
    this.disc(c, mx - 4, my + 4, 2, '#ddcfae');
    this.disc(c, mx + 1, my + 6, 1, '#ddcfae');
    // Wolken ziehen langsam
    for (let i = 0; i < 4; i++) {
      const cw = 50 + hash(i + 40) * 40;
      const x = ((hash(i + 20) * W + t * (2 + i)) % (W + cw * 2)) - cw;
      this.cloud(c, Math.round(x), Math.round(GY * (0.12 + i * 0.1)), cw, i);
    }
    // Berge (Parallaxe) und Dorf-Hügel
    this.strip(c, 'mountains', 'far', GY - 18, t * 1.5, 0.85);
    this.strip(c, 'mountains', 'near', GY - 2, t * 3.5, 1);
    this.strip(c, 'village', 'day', GY + 4, t * 6, 1);
    // Boden: Gras, dann der aufgeschnittene Würfel
    this.underground(c);
    // Dorfplatz vorne: Häuser, Bäume, Laterne, Lagerfeuer
    const base = this.W * 0.62;
    this.env(c, 'tree', base - 170, 0);
    this.env(c, 'house_a', base - 125, 1);
    this.env(c, 'tavern', base - 70, 2);
    this.env(c, 'lamp', base - 30, 3);
    this.env(c, 'bench', base + 26, 4);
    this.env(c, 'house_b', base + 70, 5);
    this.env(c, 'tree_blossom', base + 115, 6);
    if (!this.fame) this.env(c, 'well', base + 150, 7);
    this.env(c, 'tree_round', base + 190, 8);
    // Wer schon Helden hat, sieht die Ruhmeshalle am Dorfrand
    if (this.fame && hasAnim('ruhmeshalle', 'idle')) {
      drawSprite(c, 'ruhmeshalle', 'idle', t, Math.round(base + 152), GY - 20);
      glow(c, base + 152, GY - 18, 34, '255,215,120', 0.3 + 0.08 * Math.sin(t * 1.5));
    }
    // Fenster-Licht und Laterne
    for (const [dx, r] of [[-125, 26], [-70, 30], [70, 26]] as const) glow(c, base + dx, GY - 12, r, '255,190,110', 0.35 + 0.05 * Math.sin(t * 2 + dx));
    glow(c, base - 30, GY - 24, 30, '255,210,130', 0.55);
    // Lagerfeuer
    const fx = Math.round(base - 2), fy = GY - 8;
    glow(c, fx, fy - 2, 44 + Math.sin(t * 7) * 3, '255,140,60', 0.6 + 0.08 * Math.sin(t * 11));
    if (hasAnim('bin_fire', 'burn')) drawSprite(c, 'bin_fire', 'burn', t, fx, fy);
    else { c.fillStyle = '#ff9a3c'; c.fillRect(fx - 3, fy - 6, 6, 6); }
    c.fillStyle = '#4a2c1a'; c.fillRect(fx - 7, GY - 2, 14, 2);
    if (Math.random() < 0.25) this.sparks.push({ x: fx + (Math.random() - 0.5) * 6, y: fy - 6, vx: (Math.random() - 0.5) * 8, vy: -20 - Math.random() * 20, life: 0.8 + Math.random(), c: '#ffb050' });
    // schlafender Krümel am Feuer
    drawSprite(c, 'krumel', 'sleep', t, fx + 18, GY - 8);
    if (hasAnim('zzz', 'float')) drawSprite(c, 'zzz', 'float', t, fx + 24, GY - 20);
    // Krümel spazieren über den Platz
    for (const w of this.walkers) {
      const anim = w.pause > 0 ? (hash(Math.floor(w.x)) > 0.5 ? 'look' : 'idle') : 'walk';
      drawSprite(c, w.sheet, anim, w.t, Math.round(w.x), GY - 8, { flip: w.dir < 0 });
    }
    // Funken, Erz-Splitter
    for (const p of this.sparks) { c.globalAlpha = Math.min(1, p.life * 2); c.fillStyle = p.c; c.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
    c.globalAlpha = 1;
    // Glühwürmchen
    for (const f of this.flies) {
      const x = (hash(f.s) * W + Math.sin(t * 0.3 + f.ph) * 30 + W) % W;
      const y = GY - 10 - hash(f.s + 1) * 60 + Math.sin(t * 0.7 + f.ph * 2) * 8;
      const a = 0.5 + 0.5 * Math.sin(t * 1.6 + f.ph * 3);
      glow(c, x, y, 6, '190,255,140', 0.5 * a);
      c.fillStyle = `rgba(220,255,170,${0.4 + 0.6 * a})`;
      c.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // weiche Vignette (links dunkler, damit das Menü gut lesbar ist)
    const g = c.createLinearGradient(0, 0, W * 0.5, 0);
    g.addColorStop(0, 'rgba(8,4,16,0.55)'); g.addColorStop(1, 'rgba(8,4,16,0)');
    c.fillStyle = g; c.fillRect(0, 0, W * 0.5, H);
  }

  private underground(c: CanvasRenderingContext2D) {
    const { W, H, GY, t } = this;
    const cols = Math.ceil(W / 16) + 1;
    for (let cx = 0; cx < cols; cx++) drawSprite(c, 'block', 'grass', 0, cx * 16 + 8, GY + 8);
    const holes = new Map<string, Dig>();
    for (const d of this.digs) { const p = this.digPos(d.k); holes.set(`${p.x},${p.y}`, d); }
    for (let y = GY + 16; y < H + 16; y += 16) {
      const depth = (y - GY) / 16;
      const rock = depth < 2 ? 'dirt' : depth < 4 ? 'loam' : depth < 6 ? 'stone' : 'hardstone';
      for (let cx = 0; cx < cols; cx++) {
        const x = cx * 16;
        const n = hash(cx * 31 + depth * 7);
        const ore = n > 0.86 ? ORE_ROW[Math.floor(hash(cx + depth * 13) * Math.min(ORE_ROW.length, 2 + depth))] : '';
        const key = `${x},${y}`;
        const d = holes.get(key);
        // Höhle um die Grabe-Stellen: dunkle Wand statt Block
        const cave = [...holes.keys()].some(k => { const [hx, hy] = k.split(',').map(Number); return hy === y && (x === hx - 16 || x === hx - 32); });
        if (cave) { this.caveCell(c, rock, x, y); continue; }
        const anim = ore && hasAnim('block', ore) ? ore : rock;
        if (d) {
          if (d.gone > 0) {
            this.caveCell(c, rock, x, y);
            if (d.gone < 0.6) drawSprite(c, 'block', anim, 0, x + 8, y + 8, { alpha: 1 - d.gone / 0.6 });
          } else {
            drawSprite(c, 'block', anim, 0, x + 8, y + 8);
            if (hasAnim('block_crack', 'crack')) drawSprite(c, 'block_crack', 'crack', 0, x + 8, y + 8, { frame: Math.floor((1 - d.hp) * 4) });
          }
        } else drawSprite(c, 'block', anim, 0, x + 8, y + 8);
      }
    }
    // Grabende Krümel in ihren Höhlen, mit Fackel
    for (const d of this.digs) {
      const p = this.digPos(d.k);
      const mining = d.gone <= 0;
      drawSprite(c, d.k === 1 ? 'krumel_bohrer' : 'krumel', mining ? 'mine' : 'cheer', t + d.k, p.x - 8, p.y + 8);
      drawSprite(c, 'torch', 'burn', t + d.k * 0.3, p.x - 26, p.y + 4);
      glow(c, p.x - 26, p.y + 2, 26, '255,170,90', 0.55 + 0.1 * Math.sin(t * 9 + d.k));
    }
    // nach unten dunkler werden
    const g = c.createLinearGradient(0, GY + 16, 0, H);
    g.addColorStop(0, 'rgba(6,3,12,0.3)'); g.addColorStop(1, 'rgba(6,3,12,0.85)');
    c.fillStyle = g; c.fillRect(0, GY + 16, W, H - GY - 16);
  }

  /** Ausgegrabene Stelle: dunkle Höhlenwand, damit man die Gänge vom Gestein unterscheidet. */
  private caveCell(c: CanvasRenderingContext2D, rock: string, x: number, y: number) {
    c.fillStyle = '#120a1c';
    c.fillRect(x, y, 16, 16);
    drawSprite(c, 'cave_wall', hasAnim('cave_wall', rock) ? rock : 'dirt', 0, x + 8, y + 8, { alpha: 0.35 });
  }

  private env(c: CanvasRenderingContext2D, anim: string, x: number, i: number) {
    if (!hasAnim('env', anim)) return;
    drawSprite(c, 'env', anim, this.t + i, Math.round(x), this.GY - 16);
  }

  private strip(c: CanvasRenderingContext2D, sheet: string, anim: string, bottom: number, off: number, alpha: number) {
    const sh = sheets[sheet];
    if (!sh || !sh.animations[anim]) return;
    const w = sh.frameW, h = sh.frameH;
    const start = -((off % w) + w) % w;
    for (let x = start; x < this.W + w; x += w) drawSprite(c, sheet, anim, this.t, Math.round(x + w / 2), Math.round(bottom - h / 2), { alpha });
  }

  private disc(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) { const dx = Math.round(Math.sqrt(r * r - dy * dy)); c.fillRect(x - dx, y + dy, dx * 2 + 1, 1); }
  }

  private cloud(c: CanvasRenderingContext2D, x: number, y: number, w: number, i: number) {
    c.fillStyle = 'rgba(70,40,110,0.45)';
    c.fillRect(x, y, w, 5);
    c.fillRect(x + w * 0.15, y - 3, w * 0.5, 3);
    c.fillRect(x + w * 0.45, y - 6, w * 0.3, 3 + (i % 2));
    c.fillStyle = 'rgba(150,100,170,0.25)';
    c.fillRect(x + w * 0.15, y - 3, w * 0.5, 1);
  }
}

// ---------------------------------------------------------------- Menü (DOM)

const esc = (t: string) => t.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]!));

/** Der Spielstand der anderen Fassung in einer Zeile, leer = keiner da. */
function andererStand(): string {
  try {
    const d = JSON.parse(store.get(STAND_KEYS[SLIM ? 'gross' : 'schlank'].save) || 'null');
    return d?.totals ? `Level ${Number(d.xp?.lvl) || 1}, ${Math.floor(Number(d.totals.maxDepth) || 0)} m tief` : '';
  } catch { return ''; }
}

function saveCard(s: GameState): string {
  const bits = [
    `Level ${s.xp?.lvl ?? 1}`,
    `${s.totals.maxDepth} m tief`,
    `${fmtTime(s.totals.playSec)} gespielt`,
  ];
  if (s.kern?.count) bits.push(`${s.kern.count}× Kernbruch`);
  const ago = Date.now() - (s.lastSave || Date.now());
  const away = ago > 60_000 ? `Zuletzt vor ${fmtTime(ago / 1000)}` : 'Gerade eben gespielt';
  return `<div class="mm-save"><b>${TESTSTAND ? `Teststand: ${teststandName()}` : 'Dein Dorf'}</b><span>${bits.map(esc).join(' · ')}</span><small>${esc(away)}</small></div>`;
}

function applyUi() {
  document.documentElement.style.setProperty('--ui', String(uiScaleFor(innerWidth, innerHeight, getUiSize())));
}

function menuSettings() {
  const p = openModal(`
    <h2>Einstellungen</h2>
    <p>Alles Weitere (Grafik, Kino-Modus, Spielstand-Code) findest du im Spiel unter ${zeichen('zahnrad')}.</p>${langRow()}
    <h3>Ton</h3>
    <div class="row"><button id="m-mute">${isMuted() ? 'Ton ist aus: einschalten' : 'Ton ist an: ausschalten'}</button><button id="m-music">${isMusicOn() ? 'Musik ist an: ausschalten' : 'Musik ist aus: einschalten'}</button></div>
    <p>Lautstärke Musik</p>
    <div class="slider"><input type="range" id="m-volm" min="0" max="100" step="5" value="${Math.round(getVolumes().music * 100)}" aria-label="Lautstärke Musik"><b id="m-volmv">${Math.round(getVolumes().music * 100)} %</b></div>
    <p>Lautstärke Effekte</p>
    <div class="slider"><input type="range" id="m-vols" min="0" max="100" step="5" value="${Math.round(getVolumes().sfx * 100)}" aria-label="Lautstärke Effekte"><b id="m-volsv">${Math.round(getVolumes().sfx * 100)} %</b><button id="m-vol0">Standard</button></div>
    <p>Lautstärke Umgebung (Wind, Grillen, Feuer, Höhle)</p>
    <div class="slider"><input type="range" id="m-vola" min="0" max="100" step="5" value="${Math.round(getAmbVolume() * 100)}" aria-label="Lautstärke Umgebung"><b id="m-volav">${Math.round(getAmbVolume() * 100)} %</b></div>
    <h3>Anzeige</h3>
    <p>UI-Größe</p>
    <div class="slider"><input type="range" id="m-ui" min="${UI_SIZE_MIN}" max="${UI_SIZE_MAX}" step="${UI_SIZE_STEP}" value="${getUiSize()}" aria-label="UI-Größe"><b id="m-uiv">${uiSizeLabel(innerWidth, innerHeight, getUiSize())}</b><button id="m-ui0">Automatisch</button></div>
    <p>Effekte: Leuchten, Partikel und Bildwackeln</p>
    <div class="row seg" id="m-fx">${FX_LEVELS.map(o => `<button data-v="${o.v}" title="${o.hint}" class="${o.v === FX.level ? 'on' : ''}">${o.label}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="primary" id="m-ok">Fertig</button></div>`);
  tidySections(p);
  wireLang(p);
  const okRow = p.querySelector('#m-ok')?.parentElement; if (okRow) p.appendChild(okRow); // Fertig unter die Kästen
  const $ = <T extends HTMLElement>(id: string) => p.querySelector<T>('#' + id)!;
  $('m-mute').addEventListener('click', () => { setMuted(!isMuted()); $('m-mute').textContent = isMuted() ? 'Ton ist aus: einschalten' : 'Ton ist an: ausschalten'; });
  $('m-music').addEventListener('click', () => { setMusic(!isMusicOn()); $('m-music').textContent = isMusicOn() ? 'Musik ist an: ausschalten' : 'Musik ist aus: einschalten'; });
  const vm = $<HTMLInputElement>('m-volm'), vs = $<HTMLInputElement>('m-vols');
  const vol = () => { setVolumes({ music: Number(vm.value) / 100, sfx: Number(vs.value) / 100 }); $('m-volmv').textContent = vm.value + ' %'; $('m-volsv').textContent = vs.value + ' %'; };
  vm.addEventListener('input', vol); vs.addEventListener('input', vol);
  $('m-vol0').addEventListener('click', () => { vm.value = String(VOL_DEF.music * 100); vs.value = String(VOL_DEF.sfx * 100); vol(); });
  const va = $<HTMLInputElement>('m-vola');
  const amb = () => { setAmbVolume(Number(va.value) / 100); $('m-volav').textContent = va.value + ' %'; };
  va.addEventListener('input', amb);
  $('m-vol0').addEventListener('click', () => { va.value = String(AMB_DEF * 100); amb(); });
  const ui = $<HTMLInputElement>('m-ui');
  const setUi = (v: number) => { ui.value = String(v); setUiSize(v); $('m-uiv').textContent = uiSizeLabel(innerWidth, innerHeight, v); applyUi(); };
  ui.addEventListener('input', () => { $('m-uiv').textContent = uiSizeLabel(innerWidth, innerHeight, Number(ui.value)); });
  ui.addEventListener('change', () => setUi(Number(ui.value)));
  $('m-ui0').addEventListener('click', () => setUi(0));
  $('m-fx').addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]');
    if (!b) return;
    for (const x of $('m-fx').querySelectorAll('button')) x.classList.toggle('on', x === b);
    setFxLevel(b.dataset.v as FxLevel); setFx(FX.level);
  });
  $('m-ok').addEventListener('click', closeModal);
}

function confirmNew(save: GameState, go: () => void) {
  const p = openModal(`
    <h2>Neues Spiel beginnen?</h2>
    ${SLIM ? `<p>Dein jetziges Dorf (Level ${save.xp?.lvl ?? 1}, ${save.totals.maxDepth} m tief, ${esc(fmtTime(save.totals.playSec))} Spielzeit) mit allen Karten, Werkzeugen und Geschenken wird ersetzt.</p>` : `<p>Dein jetziges Dorf (Level ${save.xp?.lvl ?? 1}, ${save.totals.maxDepth} m tief, ${esc(fmtTime(save.totals.playSec))} Spielzeit) mit Karten, Erfolgen und Ruhmeshalle wird ersetzt.</p>`}
    <p>Keine Sorge: Das Spiel hebt den alten Stand als <b>Sicherung</b> auf. Im Hauptmenü kannst du ihn zurückholen, solange du kein weiteres neues Spiel startest. Einstellungen bleiben.</p>
    <div class="row" style="margin-top:8px"><button id="nc-code">Spielstand-Code kopieren</button><span id="nc-msg" style="color:var(--ok)"></span></div>
    <div class="row" style="margin-top:14px"><button class="primary" id="nc-no">Lieber weiterspielen</button><button class="danger" id="nc-yes">Ja, neu anfangen</button></div>`, true);
  p.querySelector('#nc-code')!.addEventListener('click', async () => {
    const code = makeCode(save);
    const msg = p.querySelector('#nc-msg')!;
    try { await navigator.clipboard.writeText(code); msg.textContent = 'Kopiert!'; } catch { msg.textContent = 'Kopieren ging nicht, nutze die Sicherung.'; }
  });
  p.querySelector('#nc-no')!.addEventListener('click', closeModal);
  p.querySelector('#nc-yes')!.addEventListener('click', () => { closeModal(); startNewGame(); go(); });
}

/**
 * Zeigt das Hauptmenü und wartet, bis der Spieler etwas wählt.
 * „new“ heißt: Spielstand ist schon gelöscht (Sicherung liegt in BACKUP_KEY).
 */
/** Titel-Wort mit einzelnen Buchstaben: sie fallen beim Öffnen nacheinander herein und wippen danach sanft. */
function titleWord(w: string, delay = 0, extra = ''): string {
  return `<span class="mm-word">${[...w].map((ch, i) => `<i style="--d:${(delay + i) * 0.07}s;--b:${-((delay + i) * 0.27) % 3.2}s">${esc(ch)}</i>`).join('')}${extra}</span>`;
}

/** Kleiner Krümel am Titel (aktuelle Spiel-Sprites): klopft auf den letzten Buchstaben, Bröckchen rieseln herunter. */
/**
 * Krümel am Titel (Runde 18): hackt am „h“ und wechselt sanft (Ausblenden, kein Blinken) zwischen den Arten,
 * die es gibt: normaler Krümel mit der Hacke der aktuellen Schmiede-Stufe, dann Pilz, Imker und Spiegel.
 * Mit eigenem Spielstand nur Arten, die man schon hat (kein Verraten), ohne Spielstand alle und alle Hacken reihum.
 */
const MASCOT_KINDS: [kind: string, sheet: string][] = [['normal', 'krumel'], ['pilz', 'krumel_pilz'], ['imker', 'krumel_imker'], ['spiegel', 'krumel_spiegel'], ['flausch', 'krumel_flausch']];
const MASCOT_TURN = 7;
class Mascot {
  private t = 0;
  private bits: { x: number; y: number; vy: number; vx: number; c: string; life: number }[] = [];
  private hitT = 0;
  private sinceHit = 1;
  private kinds: [string, string][];
  private tier: number;
  constructor(private cv: HTMLCanvasElement, save: GameState | null) {
    cv.width = 32; cv.height = 28;
    this.kinds = MASCOT_KINDS.filter(([k, sh]) => sheets[sh] && (k === 'normal' || !save || (save.crew[k]?.length ?? 0) > 0));
    this.tier = save ? toolTier(id => save.upgrades[id] || 0) : -1;
  }
  private now(): { sheet: string; tier: number; alpha: number } {
    const n = Math.floor(this.t / MASCOT_TURN), f = this.t % MASCOT_TURN;
    const [, sheet] = this.kinds[n % this.kinds.length] ?? MASCOT_KINDS[0];
    // ohne Spielstand: jede Runde des normalen Krümels eine bessere Hacke
    const tier = this.tier >= 0 ? this.tier : Math.floor(n / Math.max(1, this.kinds.length)) % TOOL_TIERS.length;
    const alpha = this.kinds.length < 2 ? 1 : Math.min(1, f / 0.5, (MASCOT_TURN - f) / 0.5);
    return { sheet, tier, alpha: Math.max(0, alpha) };
  }
  update(dt: number) {
    this.t += dt;
    this.sinceHit += dt;
    const c = this.cv.getContext('2d');
    if (!c || !sheets.krumel) return;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 32, 28);
    const { sheet, tier, alpha } = this.now();
    const tool = sheet === 'krumel' ? TOOL_TIERS[tier] : null;
    // alle ~0,9 s ein Schlag: ein paar Bröckchen (beim Krümel in den Farben seiner Hacke) fallen vom Buchstaben
    if ((this.hitT -= dt) <= 0) {
      this.hitT = 0.9;
      this.sinceHit = 0;
      const cols = tool ? [...tool.sparks, '#c9894a'] : ['#ffd166', '#c9894a', '#ff9ad8'];
      if (alpha > 0.5) for (let i = 0; i < 3; i++) this.bits.push({ x: 3 + Math.random() * 3, y: 16, vx: -6 - Math.random() * 10, vy: -12 - Math.random() * 10, c: cols[i % cols.length], life: 1.2 });
    }
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 60 * dt; b.life -= dt; }
    this.bits = this.bits.filter(b => b.life > 0 && b.y < 28);
    for (const b of this.bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = b.c; c.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    c.globalAlpha = 1;
    // Krümel schaut zum „h“ und hackt mit der Hacke wie im Spiel: ausgeholt hinter dem Körper, beim Aufschlag vorne
    const frame = swingFrame(this.sinceHit);
    const drawTool = (front: boolean) => {
      if (!tool || !hasAnim('ktool', tool.id) || (frame >= 3) !== front) return;
      drawSprite(c, 'ktool', tool.id, 0, 10, 19, { alpha, frame });
    };
    drawTool(false);
    const anim = hasAnim(sheet, 'mine') ? 'mine' : 'idle';
    drawSprite(c, sheet, anim, this.t, 18, 18, { alpha });
    drawTool(true);
  }
}

export function showMainMenu(save: GameState | null): Promise<MenuChoice> {
  applyUi();
  const root = document.createElement('div');
  root.id = 'mainmenu';
  const cv = document.createElement('canvas');
  cv.className = 'mm-bg';
  cv.setAttribute('aria-hidden', 'true');
  root.appendChild(cv);
  const hasBackup = !!store.get(BACKUP_KEY);
  const fame = save ? fameCount(save) : 0;
  const anderer = DEMO ? '' : andererStand();
  const ui = document.createElement('div');
  ui.className = 'mm-ui';
  ui.innerHTML = `
    <h1 class="mm-title" aria-label="Krümelbruch">${titleWord('Krümel')}${titleWord('bruch', 6, '<canvas class="mm-mascot" aria-hidden="true"></canvas>')}</h1>
    <p class="mm-sub">Ein gemütliches Idle-Spiel unter dem Dorf</p>${SLIM || DEMO ? '' : '<p class="mm-demo">Großes Spiel · alte Fassung</p>'}${DEMO ? `<p class="mm-demo">Demo · bis ${DEMO_DEPTH} m Tiefe</p>` : ''}
    <nav class="mm-box" aria-label="Hauptmenü">
      ${save ? saveCard(save) : SLIM && anderer && !TESTSTAND ? `<div class="mm-save"><b>Krümelbruch ist neu</b><span>Weniger Kram, mehr eigene Entscheidungen, ein klares Ziel. Es beginnt von vorn.</span><small>Dein großes Spiel (${esc(anderer)}) ist noch da: Knopf ganz unten.</small></div>` : ''}
      <button class="primary mm-main" data-a="continue">${save ? 'Weiterspielen' : 'Spiel starten'}</button>
      ${save ? '<button data-a="new">Neues Spiel</button>' : ''}
      ${save && fame && !SLIM ? `<button data-a="fame">Ruhmeshalle <em>${fame}</em></button>` : ''}
      <div class="mm-more">
        <button data-a="settings">Einstellungen</button>
        <button data-a="news">Was ist neu?</button>
        ${TESTSTAND ? '' : '<button data-a="xfer" title="Spielstand übertragen (Datei oder Code)">Übertragen</button>'}
        <button data-a="full">${isFullscreen() ? 'Fenster' : 'Vollbild'}</button>
        ${isSteam() || DEMO ? '' : '<button data-a="upd" class="mm-wide">Nach Updates suchen</button>'}
      </div>
      ${TESTSTAND ? '<button data-a="meins">Zu meinem Spiel</button>' : ''}
      ${teststandDa() ? '<button data-a="teststand" class="mm-small">Early / Mid / Late testen</button>' : ''}
      ${DEMO || TESTSTAND ? '' : `<button data-a="fassung" class="mm-small">${SLIM ? 'Großes Spiel (alte Fassung)' : 'Zum neuen Krümelbruch'}${anderer ? ` <em>${esc(anderer)}</em>` : ''}</button>`}
      ${hasBackup ? '<button data-a="restore" class="mm-small">Alten Spielstand zurückholen</button>' : ''}
      ${isDesktop() ? '<button data-a="quit" class="mm-small">Beenden</button>' : ''}
    </nav>`;
  const foot = document.createElement('div');
  foot.className = 'mm-foot';
  foot.innerHTML = `<span class="mm-ver">${esc(versionText())}</span><span class="mm-track" id="mm-track">${zeichen('note')} Klick irgendwo, dann spielt die Musik</span>`;
  root.appendChild(ui);
  root.appendChild(foot);
  const fullBtn = ui.querySelector<HTMLButtonElement>('button[data-a="full"]')!;
  const offFs = onFullscreen(on => { fullBtn.textContent = on ? 'Fenster' : 'Vollbild'; });
  const mascot = new Mascot(ui.querySelector<HTMLCanvasElement>('.mm-mascot')!, save);
  document.body.appendChild(root);
  document.body.classList.add('inmenu');

  // Polish: Hintergrund = die echte Spielwelt (eigenes Dorf oder Schau-Dorf). Bis sie bereit ist (oder falls sie nicht
  // startet), zeigt das gezeichnete Bild von Runde 9 die Szene.
  const scene = new MenuScene(cv, fame > 0);
  let world: MenuWorld | null = null;
  const menuW = () => ui.getBoundingClientRect().right + 24;
  let alive = true, last = performance.now(), ambT = 0;
  const gate = new FrameGate(), cap = getFpsCap(), awaySave = getAwaySave();
  const frame = (now: number) => {
    if (!alive) return;
    requestAnimationFrame(frame);
    // Leistung: gleiche Bildraten-Bremse wie im Spiel
    if (!gate.pass(now, awaySave && !document.hasFocus() ? Math.min(cap || AWAY_FPS, AWAY_FPS) : cap)) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    mascot.update(dt);
    if (world) {
      world.update(dt);
      world.render();
    } else {
      scene.update(dt);
      scene.render();
      // leise Nacht-Geräusche am Lagerfeuer (Wind, Grillen, Knistern); mit der Spielwelt mischt die Welt selbst
      if ((ambT -= dt) <= 0) { ambT = 0.25; setAmbience({ ...AMB_SILENT, wind: 0.3, crickets: 0.7, fire: 0.45, owl: 0.4 }); }
    }
  };
  requestAnimationFrame(frame);
  // eigene Kopie des Spielstands: die Welt im Menü darf ihn verändern, gespeichert wird davon nichts
  void MenuWorld.create(save ? loadLocal() : null).then(w => {
    if (!w || !alive) return;
    world = w;
    root.insertBefore(w.root, cv.nextSibling);
    w.fit(menuW());
    requestAnimationFrame(() => { w.root.classList.add('on'); setTimeout(() => { if (world) cv.hidden = true; }, 1300); });
  });
  // Wunsch der Person: Menü bei jeder Fenstergröße ganz sichtbar (Browser-Leiste nimmt Höhe weg) -> passend verkleinern
  const fitUi = () => {
    const want = uiScaleFor(innerWidth, innerHeight, getUiSize());
    ui.style.zoom = '1';
    const natural = ui.getBoundingClientRect().height;
    const room = innerHeight - 2 * 24 - 28; // oben/unten Rand + Fußzeile
    ui.style.zoom = String(natural > 0 ? Math.max(0.5, Math.min(want, room / natural)) : want);
  };
  fitUi();
  void document.fonts?.ready.then(() => { if (alive) { fitUi(); world?.fit(menuW()); } });
  const onResize = () => { scene.fit(); applyUi(); fitUi(); world?.fit(menuW()); };
  addEventListener('resize', onResize);

  // Musik startet schon im Menü, sobald der Browser Ton erlaubt (erster Klick oder Taste)
  const track = foot.querySelector<HTMLElement>('#mm-track')!;
  const showTrack = (name = currentTrack()) => { if (name) setZeichen(track, 'note', ' ' + name); };
  const offTrack = onTrackChange(n => { if (alive) showTrack(n); });
  const wake = () => {
    unlockAudio();
    if (!isMusicOn() || isMuted()) setZeichen(track, 'note', isMuted() ? ' Ton ist aus' : ' Musik ist aus');
    else setTimeout(() => showTrack(), 300);
  };
  root.addEventListener('pointerdown', wake);
  // Desktop-Version: Ton ist ohne Klick erlaubt, die Musik startet gleich im Menü
  if (isDesktop()) wake();

  return new Promise(resolve => {
    let leaving = false;
    const done = (c: MenuChoice) => {
      if (!alive || leaving) return;
      leaving = true;
      removeEventListener('resize', onResize);
      removeEventListener('keydown', onKey);
      offFs();
      offTrack();
      unlockAudio();
      // Übergang: Knöpfe gleiten weg, die Kamera fährt ins Bild hinein, dann blendet das Menü ins Spiel über
      root.classList.add('go');
      world?.diveIn();
      setTimeout(() => {
        alive = false;
        root.classList.add('out');
        document.body.classList.remove('inmenu');
        setTimeout(() => {
          root.remove();
          // Runde 50: die Menü-Welt ist ein ganzes zweites Spiel mit großen Leinwänden, sie darf nicht im Speicher bleiben
          world = null; cv.width = cv.height = 0;
        }, 700);
        resolve(c);
      }, world && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 650 : 0);
    };
    const act = (a: string) => {
      sfx('click');
      if (a === 'fassung') { setFassung(!SLIM); location.replace(location.pathname); return; }
      if (a === 'teststand') { openTeststand(); return; }
      if (a === 'meins') { meinSpiel(); return; }
      if (a === 'continue') done(save ? 'continue' : 'new');
      else if (a === 'new' && save) confirmNew(save, () => done('new'));
      else if (a === 'fame') done('fame');
      else if (a === 'settings') menuSettings();
      else if (a === 'xfer') openSaveTransfer({ current: () => save });
      else if (a === 'news') openChangelog();
      else if (a === 'upd') openUpdateWindow();
      else if (a === 'full') toggleFullscreen();
      else if (a === 'quit') quitGame();
      else if (a === 'restore') {
        const p = openModal(`<h2>Alten Spielstand zurückholen?</h2><p>Das Spiel lädt die Sicherung von vor deinem letzten „Neues Spiel“ oder dem letzten Laden eines Spielstands. ${save ? 'Dein jetziger Spielstand wird dabei ersetzt.' : ''}</p>
          <div class="row" style="margin-top:14px"><button id="rb-no">Abbrechen</button><button class="primary" id="rb-yes">Zurückholen</button></div>`);
        p.querySelector('#rb-no')!.addEventListener('click', closeModal);
        p.querySelector('#rb-yes')!.addEventListener('click', () => { if (restoreBackup()) location.reload(); });
      }
    };
    ui.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-a]');
      if (b) act(b.dataset.a!);
    });
    const onKey = (e: KeyboardEvent) => {
      if (isModalOpen() || leaving) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act('continue'); }
    };
    addEventListener('keydown', onKey);
    ui.querySelector<HTMLButtonElement>('.mm-main')?.focus({ preventScroll: true });
  });
}
