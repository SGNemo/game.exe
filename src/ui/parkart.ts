// Runde 48 (nur Optik): Landschaft des Tiergarten-Gebiets als echtes Pixel-Bild im selben Raster wie die Tiere.
// Alles hier rechnet in halben Szenen-Pixeln (die Tiere stehen dort mit Maßstab 2). Gemalt wird einmal je Fenstergröße:
// Nachthimmel mit Mond, Hügel mit Baumreihen, Wiese aus Grasbüscheln, Kopfsteinweg, Teich. Das Licht der Laternen steckt
// schon in den Farben (warme Farbleiter statt aufgelegter Scheiben), Dinge und Tiere bekommen dasselbe Licht über `lightMap`.

export interface ParkLight { x: number; y: number; rx: number; ry: number; a: number }
export interface ParkPlan {
  w: number; h: number; hor: number;
  gate: number; path: (y: number) => [number, number];
  pond: { x: number; y: number; rx: number; ry: number };
  lights: ParkLight[];
}

type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const ramp = (...c: string[]) => c.map(hex);

const SKY = ramp('#0d0a24', '#120d2d', '#181137', '#1f1541', '#28194b', '#321e54', '#3e245b', '#4b2b60', '#593362', '#683c62');
const FAR = ramp('#231a48', '#2b2052', '#35285d', '#413168');
const NEAR = ramp('#161a38', '#1b2241', '#22304a', '#2b4052');
const LEAF = ramp('#0b1526', '#10202f', '#162d38', '#1e3b40', '#2a4c48', '#3b604f');
const GRASS = ramp('#111a2c', '#152234', '#1a2c3a', '#21383f', '#2a4644', '#37574a', '#4a6c51', '#658557');
const GRASS_LIT = ramp('#2b2430', '#3d3230', '#514430', '#695a34', '#83723c', '#a08c48', '#bfa95a', '#dcc878');
const STONE = ramp('#1a1630', '#262040', '#352d52', '#463c64', '#5a4e77', '#72658c');
const STONE_LIT = ramp('#3a2530', '#5a3c3a', '#7e5a48', '#a27a58', '#c49a6c', '#e2bd86');
const WATER = ramp('#0f1236', '#141a44', '#1a2453', '#213163', '#2c4275', '#3d5a8a', '#5a7fa6');
const MUD = ramp('#1a1428', '#2a1f34', '#3b2c40', '#51404e');

export function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** weiches Rauschen 0..1 */
export function soft(x: number, y: number, s = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

/** Licht am Boden (0..1) aus allen Laternen, in Stufen mit unruhigem Rand (kein glatter Kreis). */
export function lightAt(p: ParkPlan, x: number, y: number): number {
  let v = 0;
  for (const l of p.lights) {
    const dx = (x - l.x) / l.rx, dy = (y - l.y) / l.ry, d = dx * dx + dy * dy;
    if (d < 1) v += l.a * (1 - d) * (1 - d);
  }
  return Math.min(1, v);
}

class Buf {
  d: Uint8ClampedArray<ArrayBuffer>;
  constructor(public w: number, public h: number) { this.d = new Uint8ClampedArray(w * h * 4); }
  set(x: number, y: number, c: RGB) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    this.d[o] = c[0]; this.d[o + 1] = c[1]; this.d[o + 2] = c[2]; this.d[o + 3] = 255;
  }
  /** Farbe aus kalter und warmer Leiter, je nach Licht in fünf Stufen */
  lit(x: number, y: number, cold: RGB[], warm: RGB[], i: number, l: number) {
    const q = Math.round(l * 5) / 5;
    const n = cold.length - 1, k = Math.max(0, Math.min(n, Math.round(i + q * 1.2)));
    const a = cold[k], b = warm[Math.min(warm.length - 1, k)];
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    this.d[o] = a[0] + (b[0] - a[0]) * q; this.d[o + 1] = a[1] + (b[1] - a[1]) * q; this.d[o + 2] = a[2] + (b[2] - a[2]) * q; this.d[o + 3] = 255;
  }
}

/** Mond: Mitte in halben Pixeln */
export const moonAt = (p: { w: number; hor: number }): [number, number] => [Math.round(p.w * 0.78), Math.round(p.hor * 0.42)];

function paintSky(b: Buf, p: ParkPlan) {
  const n = SKY.length - 1, [mx, my] = moonAt(p);
  for (let y = 0; y < p.hor; y++) for (let x = 0; x < p.w; x++) {
    // Farbbänder mit wolkigem Rand statt glattem Verlauf
    const v = (y / p.hor) * n + (soft(x / 14, y / 3, 5) - 0.5) * 1.3;
    const m = Math.hypot(x - mx, (y - my) * 1.1);
    const halo = m < 26 ? (26 - m) / 26 * 2.4 : 0;
    b.set(x, y, SKY[Math.max(0, Math.min(n, Math.round(v + halo)))]);
  }
  // Milchstraße aus Einzelsternen
  for (let i = 0; i < p.w * 1.1; i++) {
    const x = Math.floor(hash(i, 1, 3) * p.w), y = Math.floor(hash(i, 2, 3) * p.hor * 0.8);
    const band = Math.abs(y - (p.hor * 0.55 - x * 0.16)) < 7;
    if (!band && hash(i, 3, 3) > 0.45) continue;
    const s = hash(i, 4, 3);
    b.set(x, y, s > 0.93 ? [226, 214, 255] : s > 0.7 ? [150, 130, 200] : [92, 76, 148]);
  }
  // Mond mit Kratern, links unten im Schatten
  const M = ramp('#6d6296', '#9a8cbc', '#c4b6d6', '#e4d8e6', '#f6eee6');
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
    const d = (x * x + y * y) / 62;
    if (d > 1) continue;
    let v = 3.3 - (x + y) * 0.1 - d * 0.9;
    for (const [cx, cy, r] of [[-2, 2, 2.4], [3, -2, 1.7], [2, 4, 1.5], [-4, -3, 1.4]]) { const q = Math.hypot(x - cx, y - cy); if (q < r) v -= 1.2; else if (q < r + 0.8) v += 0.5; }
    b.set(mx + x, my + y, M[Math.max(0, Math.min(4, Math.round(v)))]);
  }
}

function paintHills(b: Buf, p: ParkPlan) {
  const ridge = (x: number, s: number, amp: number) => (soft(x / 34, s, 11) - 0.3) * amp + soft(x / 9, s, 12) * amp * 0.22;
  for (let x = 0; x < p.w; x++) {
    const y1 = Math.round(p.hor - 12 - ridge(x, 1, 24)), y2 = Math.round(p.hor - 4 - ridge(x, 7, 13));
    const s1 = ridge(x + 2, 1, 24) - ridge(x - 2, 1, 24), s2 = ridge(x + 2, 7, 13) - ridge(x - 2, 7, 13);
    for (let y = y1; y < p.hor; y++) {
      const k = y - y1;
      const v = (k === 0 ? 3 : 2 - k / 9) + (s1 < 0 ? 0.7 : -0.4) + (soft((x + k) / 4, k / 3, 14) - 0.5) * 1.8;
      b.set(x, y, FAR[Math.max(0, Math.min(3, Math.round(v)))]);
    }
    for (let y = y2; y < p.hor; y++) {
      const k = y - y2;
      const v = (k === 0 ? 3 : 1.8 - k / 7) + (s2 < 0 ? 0.6 : -0.3) + (soft(x / 3, y / 2, 15) - 0.5) * 2;
      b.set(x, y, NEAR[Math.max(0, Math.min(3, Math.round(v)))]);
    }
  }
}

/** Baumreihe am Waldrand: Tannen und runde Kronen, von hinten nach vorn, mit Licht vom Mond (rechts oben) */
function paintWood(b: Buf, p: ParkPlan) {
  for (let row = 0; row < 2; row++) for (let i = 0; i * 7 < p.w + 10; i++) {
    const x = Math.round(i * 7 + hash(i, row, 21) * 6 - 4), base = p.hor + 2 - (1 - row) * 5;
    if (hash(i, row, 22) < 0.12) continue;
    const s = 8 + hash(i, row, 23) * 7 + row * 1.5, dim = row ? 0 : -1;
    if (hash(i, row, 24) < 0.45) {
      const H = Math.round(s * 1.7);
      for (let k = 0; k < H; k++) {
        const t = k / H, tier = k % 5, hw = Math.max(0, t * s * 0.42 + (tier - 2) * 0.55);
        for (let q = -Math.round(hw); q <= Math.round(hw); q++) {
          const v = 2 + (q > hw * 0.2 ? 1 : 0) - (tier === 4 ? 1.4 : 0) + (tier < 2 ? 0.6 : 0) + (hash(x + q, k, 25) - 0.5) * 1.5 + dim;
          b.set(x + q, base - H + k, LEAF[Math.max(0, Math.min(5, Math.round(v)))]);
        }
      }
    } else {
      const R = s * 0.62;
      for (const [ox, oy, r] of [[-R * 0.6, 0, R * 0.75], [R * 0.6, 0.5, R * 0.75], [0, -R * 0.55, R]]) for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
        const X = Math.round(x + ox + dx), Y = Math.round(base - R - 2 + oy + dy);
        const h = hash(X >> 1, Y >> 1, 26), d = (dx * dx + dy * dy) / (r * r) + (h - 0.5) * 0.3;
        if (d > 1) continue;
        b.set(X, Y, LEAF[Math.max(0, Math.min(5, Math.round(2 + dx / r - dy / r * 1.5 + (h - 0.5) * 2 + dim)))]);
      }
      for (let k = 0; k < 4; k++) b.set(x, base - k, LEAF[0]);
    }
  }
}

function paintMeadow(b: Buf, p: ParkPlan) {
  const H = p.h - p.hor;
  for (let y = p.hor; y < p.h; y++) {
    const k = (y - p.hor) / H, st = 1 + k * 2.2;
    for (let x = 0; x < p.w; x++) {
      const patch = soft(x / (11 * st), (y - p.hor) / (3.6 * st), 31), fine = hash(x, y, 32);
      const i = 1.1 + patch * 2.6 + (fine > 0.86 ? 1 : fine < 0.14 ? -1 : 0) - (y < p.hor + 3 ? 1 : 0);
      b.lit(x, y, GRASS, GRASS_LIT, i, lightAt(p, x, y) * (0.8 + patch * 0.4));
    }
  }
  // Weg: Kopfsteine, vorne größer
  for (let y = p.hor + 2; y < p.h; y++) {
    const [cx, hw] = p.path(y), v = Math.log(y - p.hor + 7) * 7.5;
    for (let x = Math.floor(cx - hw - 3); x <= cx + hw + 3; x++) {
      const u = (x - cx) / hw * 2.6, edge = Math.abs(x + 0.5 - cx) / hw + (soft(x / 2.5, y / 2.5, 33) - 0.5) * 0.42;
      if (edge > 1) continue;
      let d1 = 9, d2 = 9, id = 0, ox = 0, oy = 0;
      const ui = Math.floor(u), vi = Math.floor(v);
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
        const gx = ui + a, gy = vi + c;
        const px = gx + 0.5 + (hash(gx, gy, 34) - 0.5) * 0.6 + (gy & 1) * 0.5, py = gy + 0.5 + (hash(gx, gy, 35) - 0.5) * 0.4;
        const d = Math.hypot(u - px, (v - py) * 1.1);
        if (d < d1) { d2 = d1; d1 = d; id = hash(gx, gy, 36); ox = u - px; oy = v - py; } else if (d < d2) d2 = d;
      }
      const l = lightAt(p, x, y);
      let i = 2.7 + (id - 0.5) * 1.6 - (ox + oy) * 1.7;
      if (d2 - d1 < 0.16) i = 0;
      else if (hash(x, y, 37) > 0.93) i -= 1;
      if (i <= 0.4 && hash(x, y, 38) > 0.62) b.lit(x, y, GRASS, GRASS_LIT, 3, l);
      else b.lit(x, y, STONE, STONE_LIT, i, l);
    }
  }
  // Grasbüschel: Halme mit dunklem Fuß und heller Spitze, nach vorn höher
  const tufts = Math.round(p.w * H / 26);
  const list: [number, number, number][] = [];
  for (let i = 0; i < tufts; i++) { const y = p.hor + 4 + Math.floor(hash(i, 5, 41) * (H - 4)); list.push([Math.floor(hash(i, 4, 41) * p.w), y, i]); }
  list.sort((a, c) => a[1] - c[1]);
  for (const [x, y, i] of list) {
    const [cx, hw] = p.path(y);
    if (Math.abs(x - cx) < hw - 1) continue;
    const k = (y - p.hor) / H, l = lightAt(p, x, y), n = 2 + Math.floor(hash(i, 6, 41) * (2 + k * 2)), hell = soft(x / 20, y / 9, 31) * 1.5;
    for (let q = 0; q < n; q++) {
      const hh = 1 + Math.round((0.6 + k * 2.4) * (0.5 + hash(i, q, 42)));
      const lean = q - (n - 1) / 2;
      for (let j = 0; j <= hh; j++) b.lit(x + q + (j > 1 ? Math.sign(lean) : 0), y - j, GRASS, GRASS_LIT, 1.6 + hell + (j / Math.max(1, hh)) * 2.8, l);
    }
    // Blumen: kleine Blüten mit Stiel, nachts gedämpft
    if (hash(i, 7, 41) < 0.065 + k * 0.03) {
      const f = ([['#8a4a78', '#c87aa2'], ['#7a6448', '#c8a868'], ['#5a5296', '#9088c8'], ['#7c7694', '#beb6d0']] as const)[Math.floor(hash(i, 8, 41) * 4)].map(hex);
      const top = y - 2 - Math.round(k * 2);
      b.lit(x, top + 1, GRASS, GRASS_LIT, 4, l);
      b.set(x, top, f[1]); b.set(x - 1, top, f[0]); b.set(x + 1, top, f[0]); if (k > 0.35) { b.set(x, top - 1, f[1]); b.set(x, top + 1, f[0]); b.set(x, top, hex('#e8cc7c')); }
    }
  }
}

/** Uferlinie: 1 = Rand, mit kleinen Buchten */
const shore = (p: ParkPlan, x: number, y: number) => {
  const dx = (x + 0.5 - p.pond.x) / p.pond.rx, dy = (y + 0.5 - p.pond.y) / p.pond.ry, a = Math.atan2(dy, dx);
  return Math.hypot(dx, dy) + Math.sin(a * 3 + 1) * 0.035 + Math.sin(a * 7) * 0.02;
};

function paintPond(b: Buf, p: ParkPlan) {
  const o = p.pond, [mx] = moonAt(p);
  for (let y = Math.floor(o.y - o.ry - 4); y <= o.y + o.ry + 4; y++) for (let x = Math.floor(o.x - o.rx - 5); x <= o.x + o.rx + 5; x++) {
    const d = shore(p, x, y);
    if (d > 1.12) continue;
    const l = lightAt(p, x, y);
    if (d > 1.0) { b.lit(x, y, MUD, STONE_LIT, 1.4 + (hash(x, y, 51) - 0.4) * 2 + (y > o.y ? 0.6 : -0.4), l * 0.7); continue; }
    if (d > 0.94) { b.set(x, y, y < o.y ? MUD[0] : WATER[3]); continue; }
    // Wasser: waagerechte Wellen-Striche, hinten spiegelt sich der Himmel, vorne tief
    const t = (y - (o.y - o.ry)) / (2 * o.ry), wave = soft(x / 9, y * 0.9, 52), str = hash(Math.floor(x / 4 + hash(y, 0, 54) * 4), y, 53);
    let i = 3.4 - t * 2.4 + (wave - 0.5) * 2.2 + (str > 0.86 ? 1 : 0) - (d > 0.84 && y < o.y ? 1.6 : 0);
    // Mond als gebrochene Bahn
    const mr = Math.abs(x - Math.max(o.x - o.rx * 0.6, Math.min(o.x + o.rx * 0.6, mx)));
    if (mr < 2 + t * 6 && (y & 1 ? hash(x >> 2, y, 55) > 0.42 : hash(x >> 1, y, 55) > 0.78)) i += 2.4 - mr * 0.22;
    const c = WATER[Math.max(0, Math.min(6, Math.round(i)))];
    // Laternen spiegeln sich warm
    const q = str > 0.45 ? Math.round(l * 4) / 4 * 0.5 : 0;
    b.set(x, y, [c[0] + (226 - c[0]) * q, c[1] + (150 - c[1]) * q, c[2] + (92 - c[2]) * q]);
  }
  // Ufersteine, einzeln mit Licht und Moos
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2 + (hash(i, 1, 56) - 0.5) * 0.16, r = 1.5 + hash(i, 2, 56) * 2.3;
    if (hash(i, 3, 56) < 0.16) continue;
    const cx = o.x + Math.cos(a) * (o.rx + 2), cy = o.y + Math.sin(a) * (o.ry + 2);
    for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r * 1.3) - 1; dx <= r * 1.3 + 1; dx++) {
      const d = (dx * dx) / (r * r * 1.7) + (dy * dy) / (r * r * 0.7), X = Math.round(cx + dx), Y = Math.round(cy + dy);
      if (d > 1.5) continue;
      if (d > 1) { b.set(X, Y, STONE[0]); continue; }
      const l = lightAt(p, X, Y), h = hash(X, Y, 57);
      if (dy < -r * 0.2 && h > 0.72) b.lit(X, Y, GRASS, GRASS_LIT, 5, l);
      else b.lit(X, Y, STONE, STONE_LIT, 3 - dy / r * 1.4 - dx / r * 0.8 + (h - 0.5), l);
    }
  }
}

export function paintPark(p: ParkPlan): HTMLCanvasElement {
  const b = new Buf(p.w, p.h);
  paintSky(b, p); paintHills(b, p); paintWood(b, p); paintMeadow(b, p); paintPond(b, p);
  const cv = document.createElement('canvas');
  cv.width = p.w; cv.height = p.h;
  cv.getContext('2d')!.putImageData(new ImageData(b.d, p.w, p.h), 0, 0);
  return cv;
}

/** Nacht und Licht für Dinge und Tiere als ein Schleier. Mitte in Höhe der Laterne, mit dem Boden zusammen. */
export function lightMap(p: ParkPlan, heads: ParkLight[]): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = p.w; cv.height = p.h;
  const im = new ImageData(p.w, p.h), q = { ...p, lights: heads };
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const o = (y * p.w + x) * 4;
    // im Dunkeln lila Nacht, im Licht weniger davon und ein Hauch Orange
    const l = Math.round(lightAt(q, x, y) * 6) / 6;
    im.data[o] = 34 + 221 * l; im.data[o + 1] = 20 + 140 * l; im.data[o + 2] = 84 - 10 * l;
    im.data[o + 3] = 92 - 62 * l;
  }
  cv.getContext('2d')!.putImageData(im, 0, 0);
  return cv;
}

const glows = new Map<string, HTMLCanvasElement>();
/** Weicher Schein in Pixeln: Ringe in feinen Stufen, zum Rand hin aus. Einmal je Farbe und Größe gemalt. */
export function glowDisc(r: number, col: string): HTMLCanvasElement {
  const key = r + '|' + col;
  let cv = glows.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = r * 2 + 1;
  const c = cv.getContext('2d')!, im = c.createImageData(cv.width, cv.width), k = col.split(',').map(Number);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y) / (r + 0.5);
    if (d >= 1) continue;
    const o = ((y + r) * cv.width + x + r) * 4;
    im.data[o] = k[0]; im.data[o + 1] = k[1]; im.data[o + 2] = k[2];
    im.data[o + 3] = Math.round(Math.ceil((1 - d) * (1 - d) * 12) / 12 * 255);
  }
  c.putImageData(im, 0, 0);
  glows.set(key, cv);
  return cv;
}
