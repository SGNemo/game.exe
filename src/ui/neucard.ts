// Neu-Fenster (Wunsch der Person 21.12., Vorbild „It's Fine“): jede Freischaltung kommt als große Karte in der
// Bildmitte. Links ein Ausschnitt vom Bildschirm (das Neue selbst, mit Pixel-Pfeil), rechts Schild, Titel,
// 2-3 Sätze und der Knopf „Cool!“. Danach leuchtet das Neue an seinem echten Platz noch kurz auf.
// Nur Anzeige: Inhalt kommt aus den Tipps (data/tutorial.ts), die Blasen bleiben fürs Start-Tutorial.
import type { TipDef } from '../data/tutorial';
import { esc } from './modal';
import { zeichen } from './zeichen';

export type Rect = { l: number; t: number; r: number; b: number };

/** Größe des Ausschnitts (CSS-Pixel, wird mit --ui skaliert). */
const PREV_W = 248, PREV_H = 168;
/** Welt-Ausschnitt: so viel Rand rund ums Neue (Anteil der Größe). */
const WORLD_PAD = 0.35;

const TAG: Record<string, string> = { neu: 'Neu freigeschaltet', huerde: 'Neue Hürde' };

/** Pixel-Pfeil (zeigt nach links), 11×9 Pixel, dunkler Rand. */
const ARROW = [
  '...##......',
  '..#o#......',
  '.#oo#######',
  '#ooooooooo#',
  '.#oo#######',
  '..#o#......',
  '...##......',
];

function arrowCanvas(px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const w = ARROW[0].length, h = ARROW.length;
  c.width = w * px; c.height = h * px;
  const g = c.getContext('2d')!;
  ARROW.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = ch === '#' ? '#1a0f2e' : '#ffd25a';
    g.fillRect(x * px, y * px, px, px);
  }));
  // Licht oben auf dem Schaft
  g.fillStyle = '#fff1b8';
  for (let x = 4; x < 10; x++) g.fillRect(x * px, 3 * px, px, Math.max(1, px >> 1));
  return c;
}

export interface CardSource {
  /** Ziel im echten Bild (Bildschirm-Pixel), null = nicht zu sehen */
  rect: Rect | null;
  /** DOM-Ziel (wird als Kopie gezeigt) */
  el: HTMLElement | null;
  /** Ziel liegt in der Spielwelt (Ausschnitt aus der Leinwand) */
  world: boolean;
}

export class NeuCard {
  readonly root: HTMLElement;
  private prev!: HTMLElement;
  private shot: HTMLCanvasElement | null = null;
  private arrow!: HTMLElement;
  open = false;
  onCool: (() => void) | null = null;
  onLook: (() => void) | null = null;

  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'neucard';
    this.root.hidden = true;
    document.body.append(this.root);
  }

  show(t: TipDef, src: CardSource, opts: { look: boolean; taskHtml: string }) {
    this.open = true;
    const tag = TAG[t.kind] ?? 'Neu';
    this.root.className = 'nc-' + t.kind;
    this.root.innerHTML = `
      <div class="nc-dim"></div>
      <div class="nc-frame"><div class="nc-box">
        <div class="nc-prev"><div class="nc-shot"></div></div>
        <div class="nc-body">
          <span class="nc-tag">${esc(tag)}</span>
          <h3>${esc(t.title.replace(/^Neu: /, ''))}</h3>
          <p>${esc(t.text)}</p>
          ${opts.taskHtml}
          <small class="nc-where">Wo: ${esc(t.where)}</small>
          <div class="nc-row">${opts.look ? '<button class="nc-look">Hinsehen</button>' : ''}<button class="nc-cool">Cool!</button></div>
        </div>
      </div></div>`;
    this.prev = this.root.querySelector('.nc-prev')!;
    const shotBox = this.root.querySelector<HTMLElement>('.nc-shot')!;
    this.shot = null;
    if (src.world && src.rect) {
      this.shot = document.createElement('canvas');
      this.shot.className = 'nc-canvas';
      shotBox.append(this.shot);
    } else if (src.el) {
      shotBox.append(cloneFor(src.el));
      shotBox.classList.add('dom');
    } else {
      shotBox.classList.add('empty');
      shotBox.innerHTML = '<span class="nc-star">' + zeichen('funke', 1, 2) + '</span>';
    }
    this.arrow = document.createElement('div');
    this.arrow.className = 'nc-arrow';
    const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
    this.arrow.append(arrowCanvas(Math.max(2, Math.round(3 * ui))));
    if (!shotBox.classList.contains('empty')) this.prev.append(this.arrow);
    this.root.querySelector('.nc-cool')!.addEventListener('click', () => this.onCool?.());
    this.root.querySelector('.nc-look')?.addEventListener('click', () => this.onLook?.());
    this.root.querySelector('.nc-dim')!.addEventListener('click', () => this.onCool?.());
    this.root.hidden = false;
    this.root.classList.remove('pop'); void this.root.offsetWidth; this.root.classList.add('pop');
    requestAnimationFrame(() => this.placeDom(shotBox));
    this.follow(src);
  }

  /** DOM-Kopie in den Ausschnitt einpassen und den Pfeil rechts daneben setzen. */
  private placeDom(box: HTMLElement) {
    if (!box.classList.contains('dom')) return;
    const kid = box.firstElementChild as HTMLElement | null;
    if (!kid) return;
    const pw = this.prev.clientWidth, ph = this.prev.clientHeight;
    const kw = kid.offsetWidth || 1, kh = kid.offsetHeight || 1;
    const sc = Math.min(2, (pw * 0.62) / kw, (ph * 0.8) / kh);
    kid.style.transform = `scale(${sc})`;
    const w = kw * sc, h = kh * sc;
    const x = (pw - w) * 0.38, y = (ph - h) / 2;
    kid.style.left = `${x}px`; kid.style.top = `${y}px`;
    this.arrowAt(x + w + 4, y + h / 2);
  }

  private arrowAt(x: number, y: number) {
    const a = this.arrow;
    const pw = this.prev.clientWidth, ph = this.prev.clientHeight;
    const aw = a.offsetWidth || 33, ah = a.offsetHeight || 21;
    a.style.left = `${Math.round(Math.max(2, Math.min(pw - aw - 2, x)))}px`;
    a.style.top = `${Math.round(Math.max(2, Math.min(ph - ah - 2, y - ah / 2)))}px`;
  }

  /** Jedes Bild: Welt-Ausschnitt live nachmalen (die Kamera kann noch hinfahren). */
  follow(src: CardSource) {
    if (!this.open || !this.shot || !src.rect) return;
    const game = document.getElementById('game') as HTMLCanvasElement | null;
    if (!game || !game.clientWidth) return;
    const k = game.width / game.clientWidth;
    const gr = game.getBoundingClientRect();
    const r = src.rect;
    const pw = this.prev.clientWidth || PREV_W, ph = this.prev.clientHeight || PREV_H;
    // Ausschnitt um das Ziel, im Seitenverhältnis des Vorschau-Fensters
    let w = (r.r - r.l) * (1 + 2 * WORLD_PAD), h = (r.b - r.t) * (1 + 2 * WORLD_PAD);
    if (w / h > pw / ph) h = w * ph / pw; else w = h * pw / ph;
    const fit = Math.min(1, game.clientWidth / w, game.clientHeight / h); // nie größer als das Bild selbst
    w *= fit; h *= fit;
    const cx = (r.l + r.r) / 2 - gr.left, cy = (r.t + r.b) / 2 - gr.top;
    let sx = cx - w / 2, sy = cy - h / 2;
    sx = Math.max(0, Math.min(game.clientWidth - w, sx));
    sy = Math.max(0, Math.min(game.clientHeight - h, sy));
    const c = this.shot;
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, pw, ph);
    g.drawImage(game, sx * k, sy * k, w * k, h * k, 0, 0, pw, ph);
    // Pfeil rechts neben das Ziel
    const s = pw / w;
    this.arrowAt((r.r - gr.left - sx) * s + 4, (cy - sy) * s);
  }

  /** Haken der ersten Aufgabe setzen, wenn sie erledigt ist. */
  taskDone() { this.root.querySelector('.ttask')?.classList.add('done'); }

  hide() {
    this.open = false;
    this.root.hidden = true;
    this.root.innerHTML = '';
    this.shot = null;
  }
}

/** Kopie eines HUD-Teils ohne Ids (sonst fänden andere Teile die Kopie statt des echten Knopfs). */
const LAYOUT_PROPS = ['display', 'flex-direction', 'align-items', 'justify-content', 'gap', 'padding', 'line-height',
  'font-size', 'letter-spacing', 'white-space', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height'];
function cloneFor(el: HTMLElement): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  const strip = (n: Element) => { n.removeAttribute('id'); n.removeAttribute('data-tip'); n.removeAttribute('hidden'); };
  strip(c); c.querySelectorAll('*').forEach(strip);
  // Leinwände (Münz-Icons usw.) mit Inhalt übernehmen
  const src = el.querySelectorAll('canvas'), dst = c.querySelectorAll('canvas');
  dst.forEach((d, i) => { const s = src[i]; if (!s) return; d.width = s.width; d.height = s.height; d.getContext('2d')?.drawImage(s, 0, 0); });
  // Runde 47: Regeln, die am Eltern-Element hängen (z. B. #uparea button), fehlen der Kopie: Aufbau übernehmen,
  // sonst rutschte die Beschriftung der Bereichs-Knöpfe halb aus dem Bild.
  const srcAll = [el, ...el.querySelectorAll<HTMLElement>('*')], dstAll = [c, ...c.querySelectorAll<HTMLElement>('*')];
  dstAll.forEach((d, i) => {
    const s = srcAll[i]; if (!s) return;
    const k = getComputedStyle(s);
    for (const p of LAYOUT_PROPS) d.style.setProperty(p, k.getPropertyValue(p));
  });
  const cs = getComputedStyle(el);
  c.classList.add('nc-clone');
  c.style.width = `${el.offsetWidth}px`;
  c.style.height = `${el.offsetHeight}px`;
  c.style.background = cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'var(--panel, #1a1030)' : cs.backgroundColor;
  c.style.color = cs.color;
  c.style.font = cs.font;
  c.setAttribute('aria-hidden', 'true');
  c.tabIndex = -1;
  return c;
}
