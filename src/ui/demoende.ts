// Ende der Demo bei 45 m (Regeln: data/demo.ts): kurze Fahrt durchs echte Feld, dann eine kleine gemalte Szene:
// ein Trupp geht mit der Laterne über die Hängebrücke ins Dunkle, am Schild „Kern bei 140 m“ vorbei, dahinter stehen
// Tiergarten, Kernbruch und Weltenbruch als Schattenrisse. Danach läuft das Spiel einfach weiter.
// Alles echte Pixel: Szene klein gemalt, ganzzahlig hochskaliert, Figuren aus den Spiel-Sprites (STIL.md).
import { drawSprite, hasAnim } from '../assets';
import { DEMO_DEPTH, DEMO_END_KEY, demoDone } from '../data/demo';
import { KERN_DEPTH } from '../data/progress';
import { ZOO_DEPTH } from '../data/zoo';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { isModalOpen } from './modal';
import { packOpen } from './rewards';

/** Szene in Welt-Pixeln. */
const SW = 1120, SH = 350, FLOOR = 200;
const GAP0 = 214, GAP1 = 372;      // Schlucht
const SIGN_X = 470;
const START_X = 92, STOP_X = 520;  // Weg des Laternen-Krümels
const SPOTS = [650, 790, 922];     // Mitte der drei Schattenrisse
const WALK = 44;                   // Pixel je Sekunde
const OUT = '#120c1c';
/** Zeitplan ab Beginn der Szene (Sekunden). */
const T_GO = 1.2, T_SIGN = T_GO + (STOP_X - START_X) / WALK, T_SHAPES = T_SIGN + 0.6, T_EACH = 1.9, T_END = T_SHAPES + 3 * T_EACH;

const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
function noise(x: number, y: number, s: number, cell: number) {
  const gx = Math.floor(x / cell), gy = Math.floor(y / cell), u = smooth(x / cell - gx), v = smooth(y / cell - gy);
  const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Boden- und Deckenlinie der Höhle. */
const floorAt = (x: number) => FLOOR + Math.round((noise(x, 0, 11, 38) - 0.5) * 5 * Math.min(1, Math.min(Math.abs(x - GAP0), Math.abs(x - GAP1)) / 30));
const ceilAt = (x: number) => {
  const zapfen = Math.max(0, noise(x, 0, 23, 13) - 0.55) * 95;
  return Math.round(58 + (noise(x, 0, 21, 90) - 0.5) * 46 + zapfen);
};
/** Seil und Bretter der Hängebrücke hängen in der Mitte durch. */
const sagAt = (x: number) => { const q = (x - GAP0) / (GAP1 - GAP0); return q <= 0 || q >= 1 ? 0 : Math.round(4 * q * (1 - q) * 13); };
const walkY = (x: number) => (x > GAP0 && x < GAP1 ? FLOOR + sagAt(x) : floorAt(x));

/** Höhle: Fels in Brocken (vorn), dunkle Rückwand, Schlucht mit Dunst. Einmal gemalt. */
function paintCave(): HTMLCanvasElement {
  const c = canvas(SW, SH), g = c.getContext('2d')!, img = g.createImageData(SW, SH), d = img.data;
  const rock = ['#1c1626', '#2a2136', '#392d47', '#4a3c59', '#63506f', '#7f6888'].map(rgb);
  const back = ['#0d0817', '#130c20', '#1a112b', '#221737', '#2b1e44'].map(rgb);
  const solid = (x: number, y: number) => {
    if (y < ceilAt(x)) return true;
    const rim = noise(0, y, 31, 17) * 16 + (y - FLOOR) * 0.13; // Schluchtwand läuft nach unten auseinander zusammen
    if (x > GAP0 + rim - 3 && x < GAP1 - rim + 3) return false;
    return y >= floorAt(x);
  };
  /** Brocken (Voronoi): Rand dunkel, oben links hell */
  const chunk = (x: number, y: number, cell: number, s: number) => {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    let a = 1e9, b = 1e9, ax = 0, ay = 0, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const px = (gx + i + 0.15 + 0.7 * hash(gx + i, gy + j, s)) * cell, py = (gy + j + 0.15 + 0.7 * hash(gx + i, gy + j, s + 1)) * cell;
      const e = Math.hypot(x - px, (y - py) * 1.25);
      if (e < a) { b = a; a = e; ax = px; ay = py; id = hash(gx + i, gy + j, s + 2); } else if (e < b) b = e;
    }
    return { edge: b - a, lit: ((ax - x) + (ay - y)) / cell, id };
  };
  for (let x = 0; x < SW; x++) for (let y = 0; y < SH; y++) {
    const o = (y * SW + x) * 4;
    let col: [number, number, number];
    if (solid(x, y)) {
      const k = chunk(x, y, 19, 5);
      const top = !solid(x, y - 1), side = !solid(x - 1, y) || !solid(x + 1, y), under = !solid(x, y + 1);
      const deep = Math.min(1, y > FLOOR ? (y - FLOOR) / 120 : (ceilAt(x) - y) / 60);
      const v = 0.5 + k.lit * 0.34 + (k.id - 0.5) * 0.3 + (hash(x, y, 8) - 0.5) * 0.22 - deep * 0.38 - (k.edge < 1.4 ? 0.34 : 0);
      const n = Math.max(0, Math.min(4, Math.floor(v * 4 + dither(x, y))));
      col = top ? rock[5] : under || side ? rgb(OUT) : rock[n];
      if (!top && !solid(x, y - 2)) col = rock[4];
    } else if (x > GAP0 - 2 && x < GAP1 + 2 && y > FLOOR - 4) {
      // Abgrund: nach unten immer dunkler
      const v = 0.75 - (y - FLOOR) / 95 + (noise(x, y, 41, 26) - 0.5) * 0.8;
      col = back[Math.max(0, Math.min(3, Math.floor(v * 3 + dither(x, y))))];
    } else {
      const k = chunk(x + 7, y, 34, 15);
      const v = 0.42 + k.lit * 0.22 + (k.id - 0.5) * 0.34 - (k.edge < 1.6 ? 0.24 : 0) + (noise(x, y, 17, 60) - 0.5) * 0.5;
      col = back[Math.max(0, Math.min(4, Math.floor(v * 4 + dither(x, y))))];
    }
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // Moos und Kiesel auf dem Boden
  for (let x = 4; x < SW - 4; x++) {
    if (x > GAP0 - 6 && x < GAP1 + 6) continue;
    const y = floorAt(x), r = hash(x, 3, 77);
    if (noise(x, 0, 71, 22) > 0.56) { g.fillStyle = r > 0.5 ? '#4e6a3e' : '#3a5232'; g.fillRect(x, y - (r > 0.72 ? 1 : 0), 1, r > 0.4 ? 2 : 1); }
    if (r > 0.975) { g.fillStyle = OUT; g.fillRect(x - 1, y - 2, 4, 2); g.fillStyle = '#7f6888'; g.fillRect(x, y - 2, 1, 1); g.fillStyle = '#4a3c59'; g.fillRect(x + 1, y - 2, 1, 2); }
  }
  return c;
}

/** Hängebrücke: Pfosten, Seile, Bretter mit Rand. */
function paintBridge(g: CanvasRenderingContext2D) {
  const wood = ['#4a2c1a', '#6b3f24', '#8a5530', '#a8703a'], rope = '#b08a5a', ropeD = '#6e5236';
  for (let x = GAP0 - 5; x < GAP1 + 5; x++) {
    const y = FLOOR + sagAt(x), n = Math.floor((x + 3) / 7), q = (x + 3) % 7;
    if (q === 6) { g.fillStyle = OUT; g.fillRect(x, y, 1, 3); continue; }
    const w = wood[1 + Math.floor(hash(n, 1, 5) * 2)];
    g.fillStyle = OUT; g.fillRect(x, y - 1, 1, 5);
    g.fillStyle = w; g.fillRect(x, y, 1, 3);
    g.fillStyle = wood[3]; g.fillRect(x, y, 1, 1);
    if (q === 0) { g.fillStyle = wood[0]; g.fillRect(x, y + 1, 1, 2); }
  }
  for (let x = GAP0 - 5; x < GAP1 + 5; x++) { // Handlauf mit Schnüren zu den Brettern
    const q = (x - GAP0) / (GAP1 - GAP0), y = FLOOR - 17 + Math.round(Math.max(0, 4 * q * (1 - q)) * 15);
    g.fillStyle = OUT; g.fillRect(x, y - 1, 1, 3);
    g.fillStyle = x % 3 ? rope : ropeD; g.fillRect(x, y, 1, 1);
    if ((x + 1) % 14 === 0) { const b = FLOOR + sagAt(x) - 1; for (let yy = y + 2; yy < b; yy++) { g.fillStyle = yy % 2 ? ropeD : rope; g.fillRect(x, yy, 1, 1); } }
  }
  for (const x of [GAP0 - 9, GAP1 + 4]) {
    g.fillStyle = OUT; g.fillRect(x - 1, FLOOR - 23, 7, 26);
    for (let y = FLOOR - 22; y < FLOOR + 2; y++) for (let i = 0; i < 5; i++) { g.fillStyle = i === 0 ? wood[3] : i === 4 ? wood[0] : hash(i, y >> 1, 9) > 0.7 ? wood[1] : wood[2]; g.fillRect(x + i, y, 1, 1); }
    g.fillStyle = rope; g.fillRect(x, FLOOR - 18, 5, 1); g.fillRect(x, FLOOR - 16, 5, 1);
    g.fillStyle = ropeD; g.fillRect(x, FLOOR - 17, 5, 1);
  }
}

/** Schrift ohne Kantenglättung (Szene wird groß skaliert). */
function pixelText(g: CanvasRenderingContext2D, text: string, cx: number, y: number, color: string) {
  const c = canvas(120, 14), t = c.getContext('2d', { willReadFrequently: true })!;
  t.font = '8px Silkscreen, monospace'; t.textBaseline = 'top'; t.fillStyle = '#fff'; t.fillText(text, 1, 2);
  const w = Math.ceil(t.measureText(text).width), im = t.getImageData(0, 0, 120, 14), [r, gg, b] = rgb(color);
  for (let i = 0; i < im.data.length; i += 4) { const on = im.data[i + 3] > 110; im.data[i] = r; im.data[i + 1] = gg; im.data[i + 2] = b; im.data[i + 3] = on ? 255 : 0; }
  t.putImageData(im, 0, 0);
  g.drawImage(c, Math.round(cx - w / 2) - 1, y);
}

function paintSign(g: CanvasRenderingContext2D) {
  const wood = ['#4a2c1a', '#6b3f24', '#8a5530', '#a8703a'], y0 = floorAt(SIGN_X), w = 64, h = 33, x0 = SIGN_X - w / 2, top = y0 - 52;
  for (const px of [SIGN_X - 20, SIGN_X + 16]) {
    g.fillStyle = OUT; g.fillRect(px - 1, top + 4, 6, 50);
    for (let y = top + 5; y < y0 + 1; y++) for (let i = 0; i < 4; i++) { g.fillStyle = i === 0 ? wood[3] : i === 3 ? wood[0] : wood[hash(i, y >> 2, 3) > 0.6 ? 1 : 2]; g.fillRect(px + i, y, 1, 1); }
  }
  g.fillStyle = OUT; g.fillRect(x0 - 1, top, w + 2, h); g.fillRect(x0, top - 1, w, h + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const plank = Math.floor(y / 11), q = y % 11;
    const grain = noise(x, y * 5 + plank * 40, 9, 14);
    g.fillStyle = q === 10 ? OUT : q === 0 ? wood[3] : q === 9 ? wood[0] : grain > 0.62 ? wood[1] : grain < 0.2 ? '#97612f' : wood[2];
    g.fillRect(x0 + x, top + y, 1, 1);
  }
  g.fillStyle = OUT; for (const [x, y] of [[2, 4], [w - 4, 4], [2, h - 6], [w - 4, h - 6]]) g.fillRect(x0 + x, top + y, 2, 2);
  const label = 'KERN BEI', zahl = `${KERN_DEPTH} m`;
  for (const [t, y] of [[label, top], [zahl, top + 11]] as const) {
    pixelText(g, t, SIGN_X, y + 1, OUT); pixelText(g, t, SIGN_X, y, '#fff2c8');
  }
  // Pfeil nach unten
  g.fillStyle = OUT; g.fillRect(SIGN_X - 5, top + 25, 11, 3); g.fillRect(SIGN_X - 3, top + 28, 7, 2);
  g.fillStyle = '#ffd25a'; for (let i = 0; i < 4; i++) g.fillRect(SIGN_X - 4 + i, top + 25 + i, 9 - 2 * i, 1);
}

/** Form einfarbig dunkel, mit hellerer Kante oben links, damit man sie im Dunst erkennt. */
function silhouette(w: number, h: number, rim: string, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  paint(g);
  const im = g.getImageData(0, 0, w, h), a = im.data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 90;
  const src = new Uint8ClampedArray(a), R = rgb(rim), D = rgb('#0c0716'), M = rgb('#160e26');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (!on(x, y)) { a[o + 3] = 0; continue; }
    const lum = (src[o] + src[o + 1] + src[o + 2]) / 3; // helle Teile des Bilds bleiben ein kleines bisschen heller: Form statt Klecks
    const col = !on(x, y - 1) || (!on(x - 1, y) && !on(x - 1, y - 1)) ? R : lum > 95 ? M : D;
    a[o] = col[0]; a[o + 1] = col[1]; a[o + 2] = col[2]; a[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}
/** Runder Schein in groben Stufen (Bayer), kein weicher Verlauf. */
function dimGlow(r: number, color: string, max: number): HTMLCanvasElement {
  const c = canvas(r * 2, r * 2), g = c.getContext('2d')!, im = g.createImageData(r * 2, r * 2), [cr, cg, cb] = rgb(color);
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const q = 1 - Math.hypot(x - r + 0.5, y - r + 0.5) / r, o = (y * r * 2 + x) * 4;
    if (q <= 0) continue;
    im.data[o] = cr; im.data[o + 1] = cg; im.data[o + 2] = cb;
    im.data[o + 3] = Math.round(255 * max * Math.min(1, Math.floor(q * 1.25 * 7 + dither(x, y)) / 7));
  }
  g.putImageData(im, 0, 0);
  return c;
}
const PLANET = (g: CanvasRenderingContext2D, cx: number, cy: number, r: number, keep: (x: number, y: number) => boolean) => {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const bump = r - 2 + noise(x + 200, y + 200, 91, 8) * 4; // knubbeliger Stein statt Zirkel-Kreis
    if (x * x + y * y > bump * bump || !keep(x, y)) continue;
    g.fillStyle = noise(x + 300, y + 300, 92, 7) - (x + y) / r * 0.12 > 0.6 ? '#a89ab8' : '#403050'; // helle Buckel, siehe silhouette()
    g.fillRect(cx + x, cy + y, 1, 1);
  }
};
/** Riss im Kern: Zickzack von oben nach unten, mit zwei Ästen. */
const CRACK = (() => {
  const p: [number, number][] = [];
  const leg = (x: number, y: number, dx: number, n: number, s: number) => { for (let i = 0; i < n; i++) { p.push([Math.round(x), y + i]); x += dx + (hash(i >> 2, s, 6) - 0.5) * 2.6; } return x; };
  leg(-3, -33, 0.12, 62, 1); leg(1, -10, 1.15, 22, 2); leg(-1, -18, -1.2, 20, 3); leg(2, 6, -0.9, 18, 4);
  return p;
})();

interface Shape { art: HTMLCanvasElement; glow: HTMLCanvasElement; x: number; y: number; front?: (g: CanvasRenderingContext2D, x: number, y: number) => void }
function makeShapes(): Shape[] {
  const zoo = silhouette(150, 74, '#5f8a6a', g => {
    drawSprite(g, 'park', 'barn', 0, 44, 44);
    drawSprite(g, 'park', 'gate', 0, 104, 44);
    drawSprite(g, 'tier_weltenhirsch', 'weltenhirsch_idle', 0, 128, 57, { flip: true });
    drawSprite(g, 'tier_panda', 'panda_idle', 0, 84, 57);
  });
  const kern = silhouette(96, 90, '#a8623a', g => {
    PLANET(g, 48, 42, 36, () => true);
    g.fillStyle = '#403050';
    for (let x = 4; x < 92; x++) { const h = Math.round((13 + noise(x, 0, 51, 9) * 7) * smooth((44 - Math.abs(x - 48)) / 20)); g.fillRect(x, 90 - h, 1, h); } // Geröll, auf dem er liegt
  });
  const welt = silhouette(120, 100, '#8a6ac8', g => {
    PLANET(g, 46, 40, 30, (x, y) => x + Math.round(noise(0, y, 61, 6) * 7) < -1);                 // linke Hälfte
    PLANET(g, 60, 34, 30, (x, y) => x + Math.round(noise(0, y, 61, 6) * 7) > 5 && y < 9 - x * 0.2); // rechte obere Hälfte
    PLANET(g, 66, 50, 30, (x, y) => x > 9 + noise(0, y, 62, 5) * 6 && y > 13 - x * 0.2 + noise(x, 0, 63, 5) * 5 && y < 25);                                   // herausgebrochenes Stück
    drawSprite(g, 'weltboss_amethyst', 'idle', 0, 60, 78);                                           // davor der Wächter der Welt
  });
  const kernGlow = (g: CanvasRenderingContext2D, x: number, y: number) => {
    for (const [cx, cy] of CRACK) { if (cx * cx + cy * cy > 34 * 34) continue; g.fillStyle = '#8a3a1c'; g.fillRect(x + 48 + cx - 1, y + 42 + cy, 3, 1); }
    for (const [cx, cy] of CRACK) { if (cx * cx + cy * cy > 33 * 33) continue; g.fillStyle = cy % 5 ? '#e08a42' : '#ffc27a'; g.fillRect(x + 48 + cx, y + 42 + cy, 1, 1); }
  };
  return [
    { art: zoo, glow: dimGlow(92, '#3f7a5a', 0.5), x: SPOTS[0], y: FLOOR - 70 },
    { art: kern, glow: dimGlow(88, '#b0562a', 0.5), x: SPOTS[1], y: FLOOR - 84, front: kernGlow },
    { art: welt, glow: dimGlow(96, '#6a48b8', 0.55), x: SPOTS[2], y: FLOOR - 96 },
  ];
}

const store = {
  get seen() { try { return localStorage.getItem(DEMO_END_KEY) === '1'; } catch { return false; } },
  done() { try { localStorage.setItem(DEMO_END_KEY, '1'); } catch { /* egal */ } },
};

export class DemoEnde {
  private root = document.createElement('div');
  private cv = document.createElement('canvas');
  private g = this.cv.getContext('2d')!;
  private cave = paintCave();
  private shapes = makeShapes();
  private dark = canvas(1, 1);
  private light = this.lightMask(74);
  private small = this.lightMask(46);
  private warm = dimGlow(60, '#ff9a4a', 0.16);
  private T = 0;
  private last = performance.now();
  private open = true;
  private scale = 1;
  private oy = 0;
  private labels: HTMLElement[];
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') { e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation();
    if (this.T < T_END) this.skip(); else this.close();
  };
  private readonly onSize = () => this.fit();

  constructor(private game: Game, short = false) {
    const r = this.root;
    r.id = 'demoende';
    r.setAttribute('role', 'dialog');
    r.setAttribute('aria-label', 'Ende der Demo');
    r.innerHTML = `
      <div class="de-lab"><b>Tiergarten</b><small>ab ${ZOO_DEPTH} m: Tiere retten und pflegen</small></div>
      <div class="de-lab"><b>Kernbruch</b><small>ab ${KERN_DEPTH} m: Neustart mit viel mehr Kraft</small></div>
      <div class="de-lab"><b>Weltenbruch</b><small>später: neue Welten mit eigenen Wächtern</small></div>
      <button class="de-skip">Überspringen ▸</button>
      <div class="de-box px-box">
        <h2>${DEMO_DEPTH} m geschafft!</h2>
        <p>Hier endet die Demo. Im vollen Spiel geht es tiefer, und dein Dorf kommt mit.</p>
        <p class="de-wish">Gefällt dir Krümelbruch? Dann setz es bei Steam auf deine Wunschliste.</p>
        <button class="primary de-go">Weiterspielen</button>
        <small>Dorf und Mine laufen weiter, so lange du magst.</small>
      </div>`;
    r.prepend(this.cv);
    this.labels = [...r.querySelectorAll<HTMLElement>('.de-lab')];
    r.querySelector('.de-skip')!.addEventListener('click', () => this.skip());
    r.querySelector('.de-go')!.addEventListener('click', () => this.close());
    const g = this.cave.getContext('2d')!;
    paintBridge(g);
    paintSign(g);
    for (const x of [40, 172]) drawSprite(g, 'env_small', 'lamp', 0, x, floorAt(x) - 15);
    drawSprite(g, 'env_small', 'barrel', 0, 64, floorAt(64) - 15);
    drawSprite(g, 'env_small', 'crate', 0, 142, floorAt(142) - 15);
    document.body.appendChild(r);
    addEventListener('resize', this.onSize);
    addEventListener('keydown', this.onKey, true);
    this.fit();
    if (short || matchMedia('(prefers-reduced-motion: reduce)').matches) this.T = T_END;
    this.frame(performance.now());
    requestAnimationFrame(() => r.classList.add('on'));
    // erst wenn die Szene ganz zu sehen ist, muss die Welt dahinter nicht mehr gemalt werden (sie läuft weiter)
    setTimeout(() => { if (this.open) this.game.parkOpen = true; }, 900);
  }

  /** Lichtkreis zum Ausstanzen der Dunkelheit, grobe Stufen. */
  private lightMask(r: number) { return dimGlow(r, '#000000', 1); }

  private fit() {
    this.scale = Math.max(1, Math.round(innerHeight / 270));
    while (innerWidth / this.scale > SW) this.scale++;
    this.cv.width = Math.ceil(innerWidth / this.scale);
    this.cv.height = Math.min(SH, Math.ceil(innerHeight / this.scale));
    this.dark.width = this.cv.width; this.dark.height = this.cv.height;
    this.cv.style.width = `${this.cv.width * this.scale}px`;
    this.cv.style.height = `${this.cv.height * this.scale}px`;
    this.g.imageSmoothingEnabled = false;
    this.oy = Math.max(0, Math.min(SH - this.cv.height, Math.round(FLOOR - this.cv.height * 0.56)));
  }

  private walkX(T: number, lag: number) { return Math.min(STOP_X, START_X + Math.max(0, T - T_GO) * WALK) - lag; }

  /** Linke Bildkante: folgt dem Trupp, fährt dann an den Schattenrissen entlang. */
  private camX(T: number): number {
    const W = this.cv.width, follow = this.walkX(T, 0) - W * 0.42;
    const end = 779 - W / 2; // Mitte zwischen linkem und rechtem Rand der drei Risse (passt auch auf 1280×720)
    return Math.max(0, Math.min(SW - W, follow + (end - follow) * smooth((T - T_SIGN) / (T_END - T_SIGN))));
  }

  private frame = (now: number) => {
    if (!this.open) return;
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.T += dt;
    const { g } = this, T = this.T, W = this.cv.width, H = this.cv.height, cx = Math.round(this.camX(T)), oy = this.oy;
    g.drawImage(this.cave, cx, oy, W, H, 0, 0, W, H);
    const crew: [string, number][] = [['krumel_laterne', 0], ['krumel', 21], ['krumel_bohrer', 41]];
    const going = T > T_GO && T < T_SIGN;
    for (const [sheet, lag] of crew) {
      const x = this.walkX(T, lag), name = hasAnim(sheet, 'walk') ? sheet : 'krumel';
      drawSprite(g, name, going ? 'walk' : T > T_END - 1.5 && T < T_END + 1.2 ? 'cheer' : 'idle', T + lag * 0.07, x - cx, walkY(x) - 8 - oy + 1);
    }
    // Dunkelheit mit ausgestanzten Lichtern (nur feste Laternen und die Laterne des Trupps)
    const d = this.dark.getContext('2d')!;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.fillStyle = 'rgba(7,4,14,.8)';
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    const lx = Math.round(this.walkX(T, 0)), ly = Math.round(walkY(lx)) - 8;
    const lit: [number, number, HTMLCanvasElement][] = [[40, FLOOR - 22, this.light], [172, FLOOR - 22, this.light], [lx, ly, this.light], [SIGN_X, FLOOR - 34, this.small]];
    for (const [x, y, m] of lit) d.drawImage(m, x - cx - m.width / 2, y - oy - m.height / 2);
    g.drawImage(this.dark, 0, 0);
    for (const [x, y] of lit.slice(0, 3)) g.drawImage(this.warm, x - cx - 60, y - oy - 60);
    // Schattenrisse tauchen nacheinander langsam auf
    const f = innerWidth / W * (W * this.scale / innerWidth);
    this.shapes.forEach((s, i) => {
      const q = smooth((T - T_SHAPES - i * T_EACH) / 1.5), x = Math.round(s.x - s.art.width / 2) - cx, y = s.y - oy;
      const lab = this.labels[i];
      lab.style.opacity = String(q);
      lab.style.transform = `translate(-50%, -100%) translate(${Math.round((s.x - cx) * f)}px, ${Math.round((FLOOR - 104 - oy) * f)}px)`;
      if (q <= 0) return;
      g.globalAlpha = Math.round(q * 12) / 12;
      g.drawImage(s.glow, s.x - cx - s.glow.width / 2, FLOOR - 46 - oy - s.glow.height / 2);
      // Boden bleibt vor dem Schein: der Riss steht auf der Bodenlinie
      g.drawImage(s.art, x, y);
      s.front?.(g, x, y);
      g.globalAlpha = 1;
    });
    this.root.classList.toggle('end', T >= T_END);
  };

  private skip() { this.T = Math.max(this.T, T_END); sfx('click'); }

  close() {
    if (!this.open) return;
    this.game.parkOpen = false;
    store.done();
    removeEventListener('resize', this.onSize);
    removeEventListener('keydown', this.onKey, true);
    sfx('close');
    this.root.classList.remove('on');
    setTimeout(() => { this.open = false; this.root.remove(); current = null; }, 700);
  }
}

let current: DemoEnde | null = null;
/** Ende noch einmal ansehen (Klick auf die Zeile „Volles Spiel“) oder zum ersten Mal zeigen. */
export function openDemoEnde(game: Game, short = false) { current ??= new DemoEnde(game, short); }

/** Wartet auf die 45 m und zeigt das Ende einmal: nicht über Packs oder Fenstern und nicht, wenn gerade niemand da ist. */
export function initDemoEnde(game: Game) {
  let tour = 0;
  const free = () => !isModalOpen() && !packOpen() && !document.hidden && !game.parkOpen && !game.intro?.active && !document.getElementById('mainmenu');
  setInterval(() => {
    if (current || store.seen || !demoDone(game.s)) { tour = 0; return; }
    if (!free() || game.afkT > 20) return;
    if (!tour) {
      tour = performance.now();
      const f = game.field;
      game.banner = { text: `${DEMO_DEPTH} m erreicht!`, sub: 'Da drüben ist noch etwas …', life: 3, color: '#ffd25a' };
      sfx('relic');
      game.showOff(() => [f.left, f.height - 130, f.left + f.width, f.height + 10], 4);
    } else if (performance.now() - tour > 3400) openDemoEnde(game);
  }, 400);
  // Zeile „Demo · Volles Spiel“ unter dem Ziel: Klick zeigt das Ende noch einmal
  document.addEventListener('click', e => {
    if (demoDone(game.s) && store.seen && (e.target as HTMLElement).closest?.('#peek .pk-un')) openDemoEnde(game, true);
  });
}
