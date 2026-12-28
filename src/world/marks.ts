// Runde 15: Zeichen über anklickbaren Orten (nur Optik): goldener Pfeil „hier ist etwas kaufbar“
// und der Hover-Umriss (goldene Ecken), wenn die Maus über einem Ort steht.
import { linePixels } from './pixelfx';

/** Goldener Pfeil nach unten, Spitze bei (x, y). Kein Blinken, das Wippen macht der Aufrufer.
 *  Runde 53 (Stil): `s` > 1 vergrößert die Form, nicht die Pixel (vorher 2–4× so grobe Pixel wie alles andere). */
export function goldArrow(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1) {
  x = Math.round(x); y = Math.round(y);
  if (s > 1) {
    const a = arrowArt(Math.round(s));
    // Spitze an derselben Stelle wie die alte große Fassung (unterste Zeile bei y - s)
    ctx.drawImage(a.c, x - a.cx, y - Math.round(s) - a.tip);
    return;
  }
  const r = (dx: number, dy: number, w: number, h: number) => ctx.fillRect(x + dx, y + dy, w, h);
  ctx.fillStyle = '#1a0f2c';
  // gerade Breiten, genau mittig um x (vorher hing der Pfeil einen halben Pixel nach rechts)
  r(-5, -5, 10, 2); r(-4, -3, 8, 1); r(-3, -2, 6, 1); r(-2, -1, 4, 1);
  ctx.fillStyle = '#ffd166';
  r(-4, -5, 8, 1); r(-3, -4, 6, 1); r(-2, -3, 4, 1); r(-1, -2, 2, 1);
  ctx.fillStyle = '#fff3c8'; r(-4, -5, 2, 1);
}

/** Leiter des großen Pfeils: Licht oben links, Schatten unten rechts (STIL.md: 4–7 Töne, hellster warmes Creme). */
const ARROW_RAMP = ['#fff2c8', '#ffe08a', '#ffd166', '#f0b44a', '#d08a34', '#9a5a2a'];
const ARROW_LINE = '#120c1c';
const arrowCache = new Map<number, { c: HTMLCanvasElement; cx: number; tip: number }>();

/** Form des großen Pfeils als Maske (rein): Schaft mit gerader Breite, Spitze als Dreieck, Mitte zwischen zwei Pixeln. */
export function arrowMask(s: number): { w: number; h: number; on: (x: number, y: number) => boolean } {
  const half = 4 * s + 1, sw = s + 1, sh = 2 * s + 1, head = half; // Schaft halbe Breite, Höhe; Spitze so hoch wie halb breit
  const w = 2 * half, h = sh + head;
  const on = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const d = Math.abs(x - half + 0.5); // Abstand zur Mitte
    if (y < sh) return d < sw;
    return d < half - (y - sh);
  };
  return { w, h, on };
}

function arrowArt(s: number) {
  const hit = arrowCache.get(s);
  if (hit) return hit;
  const m = arrowMask(s), W = m.w + 2, H = m.h + 2;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  for (let y = -1; y <= m.h; y++) for (let x = -1; x <= m.w; x++) {
    const px = x + 1, py = y + 1;
    if (m.on(x, y)) {
      // Licht von oben links: Oberkanten hell, linke Schaftkante warm, Schrägen unten im Schatten, dahinter ein weicher Falz
      const oben = !m.on(x, y - 1), rechts = !m.on(x + 1, y), links = !m.on(x - 1, y), unten = !m.on(x, y + 1);
      const t = x / Math.max(1, m.w - 1);
      let k = t < 0.36 ? 1 : t < 0.66 ? 2 : 3;
      if (oben) k = 0;
      else if (rechts) k = 5;
      else if (links) k = unten ? 4 : 0;
      else if (!m.on(x + 2, y)) k = 4;
      // einzelne Kratzer wie in Messing, unregelmäßig über einen Hash (kein Muster)
      else if ((Math.imul(x + 7, 374761393) ^ Math.imul(y + 3, 668265263)) >>> 0 < 0x0c000000) k++;
      g.fillStyle = ARROW_RAMP[k];
      g.fillRect(px, py, 1, 1);
    } else {
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (m.on(x + dx, y + dy)) { near = true; break; }
      if (near) { g.fillStyle = ARROW_LINE; g.fillRect(px, py, 1, 1); }
    }
  }
  const a = { c, cx: W / 2, tip: H - 1 };
  arrowCache.set(s, a);
  return a;
}

/** Pixel-Rahmen (1 px, innen x..x+w-1, y..y+h-1) statt `strokeRect`; ein Pfad, damit keine Haarlinien an den Ecken entstehen. */
export function pixelFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  ctx.beginPath();
  ctx.rect(x, y, w, 1);
  if (h > 1) ctx.rect(x, y + h - 1, w, 1);
  if (h > 2) { ctx.rect(x, y + 1, 1, h - 2); if (w > 1) ctx.rect(x + w - 1, y + 1, 1, h - 2); }
  ctx.fill();
}

/** Pixel eines Linienzugs ohne doppelte (rein), sonst wären die Knicke bei halber Deckkraft heller. */
export function polyPixels(pts: [number, number][]): [number, number][] {
  const out: [number, number][] = [], seen = new Set<string>();
  for (let i = 1; i < pts.length; i++) for (const q of linePixels(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])) {
    const key = q[0] + ',' + q[1];
    if (!seen.has(key)) { seen.add(key); out.push(q); }
  }
  return out;
}
/** Linienzug aus Pixeln; `rand` zeichnet statt der Linie ihren 1-Pixel-Saum mit. Farbe vorher setzen. */
export function drawPixelPath(ctx: CanvasRenderingContext2D, pts: [number, number][], rand = false) {
  ctx.beginPath();
  for (const [x, y] of polyPixels(pts)) {
    if (rand) { ctx.rect(x - 1, y, 3, 1); ctx.rect(x, y - 1, 1, 3); } else ctx.rect(x, y, 1, 1);
  }
  ctx.fill();
}

/** Bogen aus Pixeln um einen Nagel (Mitte zwischen vier Pixeln wie die 6×6-Nägel), im Uhrzeigersinn von a0 nach a1. */
export function drawPixelArc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, a0: number, a1: number) {
  const x0 = Math.round(cx), y0 = Math.round(cy), TAU = Math.PI * 2, span = a1 - a0;
  if (span <= 0) return;
  ctx.beginPath();
  for (let y = -r; y < r; y++) for (let x = -r; x < r; x++) {
    const mx = x + 0.5, my = y + 0.5, d = Math.hypot(mx, my);
    if (d > r || d <= r - 1) continue;
    if (span < TAU && ((Math.atan2(my, mx) - a0) % TAU + TAU) % TAU > span) continue;
    ctx.rect(x0 + x, y0 + y, 1, 1);
  }
  ctx.fill();
}

/** Kleine Pixel-Scheibe (Radius r, Kanten abgeschnitten) statt `arc` + `fill`; Farbe vorher setzen. */
export function pixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const x0 = Math.round(cx), y0 = Math.round(cy), R = Math.max(1, Math.round(r));
  ctx.beginPath();
  for (let dy = -R; dy < R; dy++) {
    const yy = dy + 0.5, hw = Math.round(Math.sqrt(Math.max(0, R * R - yy * yy)));
    if (hw > 0) ctx.rect(x0 - hw, y0 + dy, 2 * hw, 1);
  }
  ctx.fill();
}

/** Goldene Ecken um einen Ort (Welt-Pixel). Atmet ganz sanft, blinkt nicht. */
export function hoverFrame(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: number) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const L = Math.max(3, Math.min(6, Math.round(Math.min(x1 - x0, y1 - y0) / 5)));
  const a = 0.8 + 0.15 * Math.sin(t * 2);
  const corners = (dx: number, dy: number) => {
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      const px = cx + dx, py = cy + dy;
      ctx.fillRect(sx > 0 ? px : px - L + 1, py, L, 1);
      ctx.fillRect(px, sy > 0 ? py : py - L + 1, 1, L);
    }
  };
  ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#1a0f2c'; corners(1, 1);
  ctx.globalAlpha = a; ctx.fillStyle = '#ffd166'; corners(0, 0);
  ctx.globalAlpha = 1;
}

/** Runde 29: Auswahlrahmen um ein angeklicktes Gebäude: durchgehende dünne Linie mit Kerben-Ecken (Pixel, keine runden Ecken),
 *  warmer Bodenschein darunter und ein kleiner Pfeil oben. Atmet langsam, blinkt nicht. */
export function selectFrame(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: number) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const a = 0.78 + 0.12 * Math.sin(t * 1.6);
  // weicher Schein am Boden (Ellipse aus Streifen, damit es pixelig bleibt)
  const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2 + 4;
  for (let k = 0; k < 4; k++) {
    ctx.globalAlpha = 0.09 * a * (4 - k) / 4;
    ctx.fillStyle = '#ffc46b';
    const w = Math.round(hw * (1 - k * 0.18));
    ctx.fillRect(Math.round(cx - w), y1 - 1 + k, w * 2, 1);
  }
  const edges = (dx: number, dy: number) => {
    // Kanten mit 1 Pixel Kerbe an jeder Ecke
    ctx.fillRect(x0 + 2 + dx, y0 + dy, x1 - x0 - 3, 1);
    ctx.fillRect(x0 + 2 + dx, y1 + dy, x1 - x0 - 3, 1);
    ctx.fillRect(x0 + dx, y0 + 2 + dy, 1, y1 - y0 - 3);
    ctx.fillRect(x1 + dx, y0 + 2 + dy, 1, y1 - y0 - 3);
    ctx.fillRect(x0 + 1 + dx, y0 + 1 + dy, 1, 1); ctx.fillRect(x1 - 1 + dx, y0 + 1 + dy, 1, 1);
    ctx.fillRect(x0 + 1 + dx, y1 - 1 + dy, 1, 1); ctx.fillRect(x1 - 1 + dx, y1 - 1 + dy, 1, 1);
  };
  ctx.globalAlpha = 0.7 * a; ctx.fillStyle = '#1a0f2c'; edges(1, 1);
  ctx.globalAlpha = 0.9 * a; ctx.fillStyle = '#ffd166'; edges(0, 0);
  // hellere Eck-Winkel
  ctx.globalAlpha = a; ctx.fillStyle = '#ffe9b0';
  const L = Math.max(3, Math.min(6, Math.round((x1 - x0) / 6)));
  ctx.fillRect(x0 + 2, y0, L, 1); ctx.fillRect(x0, y0 + 2, 1, L);
  ctx.fillRect(x1 - 1 - L, y0, L, 1); ctx.fillRect(x1, y0 + 2, 1, L);
  ctx.fillRect(x0 + 2, y1, L, 1); ctx.fillRect(x0, y1 - 1 - L, 1, L);
  ctx.fillRect(x1 - 1 - L, y1, L, 1); ctx.fillRect(x1, y1 - 1 - L, 1, L);
  ctx.globalAlpha = 1;
}

/** Farbe mal Helligkeit (#rrggbb), gemerkt: kräftiger dunkler Ton statt durchsichtig. */
const shadeCache = new Map<string, string>();
export function shadeHex(col: string, f: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(col)) return col; // andere Schreibweise: unverändert, nie abstürzen
  const key = col + f;
  let v = shadeCache.get(key);
  if (!v) {
    const n = parseInt(col.slice(1), 16), c = (k: number) => Math.round(((n >> k) & 255) * f).toString(16).padStart(2, '0');
    shadeCache.set(key, v = '#' + c(16) + c(8) + c(0));
  }
  return v;
}
