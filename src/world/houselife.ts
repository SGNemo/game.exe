// Runde 15 „Leben & Glück“: Wohnhäuser leben (nur Optik, nichts davon wirkt aufs Spiel).
// Fensterlicht am Abend, Vorhänge, Schatten hinter den Scheiben, Bewohner schauen aus dem Fenster,
// Gärtner gießt, Wäsche weht im Wind, Bewohner auf dem Balkon, Topfpflanzen. Alles nur aus der Zeit und
// einem festen Hash je Haus berechnet (kein Zufall), damit Bot und Balancing gleich bleiben.
import { drawSprite, hasAnim, hasSheet } from '../assets';

/** Eine Fensteröffnung im 32×16-Hausteil (Scheiben ohne Sprossen). */
interface Win { x: number; y: number; w: number; h: number; panes: [number, number, number, number][] }

const STD_BASE: Win[] = [{ x: 7, y: 4, w: 6, h: 5, panes: [[7, 4, 3, 2], [7, 7, 3, 2], [11, 4, 2, 2], [11, 7, 2, 2]] }];
const STD_MID: Win[] = [
  { x: 7, y: 4, w: 5, h: 6, panes: [[7, 4, 2, 2], [7, 7, 2, 3], [10, 4, 2, 2], [10, 7, 2, 3]] },
  { x: 19, y: 4, w: 5, h: 6, panes: [[19, 4, 2, 2], [19, 7, 2, 3], [22, 4, 2, 2], [22, 7, 2, 3]] },
];
/** Fenster je Haus-Stil (aus den Sprites house_parts2 ausgemessen: helle gegen dunkle Fassung). */
export const HOUSE_WINDOWS: Record<string, { base: Win[]; mid: Win[] }> = {
  a: { base: STD_BASE, mid: STD_MID }, b: { base: STD_BASE, mid: STD_MID }, c: { base: STD_BASE, mid: STD_MID },
  d: { base: STD_BASE, mid: STD_MID }, f: { base: STD_BASE, mid: STD_MID }, g: { base: STD_BASE, mid: STD_MID },
  e: { base: [{ x: 10, y: 3, w: 2, h: 2, panes: [[10, 3, 2, 2]] }, { x: 20, y: 3, w: 2, h: 2, panes: [[20, 3, 2, 2]] }], mid: [] },
  h: { base: [], mid: [{ x: 14, y: 4, w: 3, h: 5, panes: [[14, 4, 3, 5]] }] },
};

const CURTAIN = ['#e86a8a', '#6aa8e8', '#8ad06a', '#e8b84a', '#b88ae8'];
const SKIN = ['#e8b878', '#d89a60', '#f0c890'];
const CLOTHES = ['#e86a8a', '#6ab0e8', '#f0e0a0', '#8ad06a', '#ffffff', '#c88ae8'];

function hash(n: number): number {
  let x = (n | 0) * 0x45d9f3b;
  x = ((x >>> 16) ^ x) * 0x45d9f3b;
  return ((x >>> 16) ^ x) >>> 0;
}
const smooth = (a: number) => a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
/** Weiches An/Aus in einem Zyklus: 0..1, mit sanften Flanken (kein Blinken). */
function pulse(t: number, period: number, off: number, on: number, edge: number): number {
  const ph = (((t + off) % period) + period) % period;
  if (ph > on) return 0;
  return smooth(Math.min(ph, on - ph) / edge);
}

export interface HouseView {
  x: number; n: number; style: string; floors: number; tier: number;
  /** Sprite-Fenster sind schon warm (Haus bewohnt bzw. jemand schläft). */
  warm: boolean;
  /** Nacht 0..1, Wind −1..1, Zeit */
  night: number; wind: number; t: number;
  /** Haus-Hash wie in village.drawHouse (Spiegelung der Stockwerke) */
  h: number;
  /** Lage von Balkon/Garten aus drawTier */
  side: number; half: number; top: number;
}

/** Wie viel Licht ein Fenster gerade hat (0..1). Warme Sprites = immer an. */
export function windowLight(v: HouseView, i: number): number {
  if (v.warm) return 1;
  if (v.night < 0.15) return 0;
  const s = hash(v.n * 37 + i * 11 + 5);
  const period = 45 + (s % 60);
  const on = period * (0.3 + 0.45 * v.night);
  return smooth((v.night - 0.15) / 0.35) * pulse(v.t, period, s % 97, on, 2.2);
}

/** Fensteröffnungen eines Hauses in Welt-Pixeln relativ zum Boden (y < 0). */
export function windowsOf(v: HouseView): Win[] {
  const W = HOUSE_WINDOWS[v.style] ?? HOUSE_WINDOWS.a, out: Win[] = [];
  const add = (list: Win[], top: number, flip: boolean) => {
    for (const w of list) {
      const x = flip ? 32 - w.x - w.w : w.x;
      out.push({
        x: v.x - 16 + x, y: top + w.y, w: w.w, h: w.h,
        panes: w.panes.map(([px, py, pw, ph]) => [v.x - 16 + (flip ? 32 - px - pw : px), top + py, pw, ph]),
      });
    }
  };
  add(W.base, -16, false);
  for (let k = 0; k < v.floors; k++) add(W.mid, -32 - 16 * k, ((v.h >>> k) & 1) > 0);
  return out;
}

/** Fenster: Licht, Vorhang-Saum, Schatten hinter der Scheibe, tagsüber schaut ab und zu jemand heraus. */
export function drawWindows(ctx: CanvasRenderingContext2D, v: HouseView) {
  const wins = windowsOf(v);
  if (!wins.length) return;
  const curtain = CURTAIN[v.h % CURTAIN.length];
  for (let i = 0; i < wins.length; i++) {
    const w = wins[i], L = windowLight(v, i);
    if (L <= 0.02) continue;
    if (!v.warm) { // eigenes Licht über der dunklen Scheibe
      ctx.globalAlpha = L;
      ctx.fillStyle = '#ffc967';
      for (const [px, py, pw, ph] of w.panes) ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = '#fff2c2'; ctx.fillRect(w.panes[0][0], w.panes[0][1], 1, 1);
    }
    // Vorhang-Saum oben und ein Vorhang-Streifen am Rand
    ctx.globalAlpha = L * 0.9;
    ctx.fillStyle = curtain;
    ctx.fillRect(w.x, w.y, w.w, 1);
    if (w.w >= 5) { ctx.fillRect(w.x, w.y + 1, 1, 2); ctx.fillRect(w.x + w.w - 1, w.y + 1, 1, 2); }
    // Schatten, der langsam hinter der Scheibe vorbeigeht
    const s = hash(v.n * 53 + i * 7);
    const per = 22 + (s % 26), ph = (((v.t + (s % 41)) % per) + per) % per;
    if (w.w >= 3 && ph < 3.5) {
      const u = ph / 3.5, dir = (s & 1) ? 1 : -1;
      const sx = Math.round(w.x - 2 + (dir > 0 ? u : 1 - u) * (w.w + 2));
      ctx.save();
      ctx.beginPath(); ctx.rect(w.x, w.y + 1, w.w, w.h - 1); ctx.clip();
      ctx.globalAlpha = L * 0.55;
      ctx.fillStyle = '#3a2238';
      ctx.fillRect(sx, w.y + 2, 2, w.h); ctx.fillRect(sx - 1 + (dir > 0 ? 1 : 0), w.y + 3, 3, w.h);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  // tagsüber (und am Abend bei Licht): ein Bewohner schaut kurz aus einem Fenster und winkt
  const day = 1 - v.night;
  if (day < 0.3 && !v.warm) return;
  const per = 16 + (v.h % 17), cyc = Math.floor((v.t + (v.h % 13)) / per), ph = (v.t + (v.h % 13)) - cyc * per;
  if (ph > 5.5) return;
  const big = wins.filter(w => w.w >= 5);
  if (!big.length) return;
  const w = big[hash(cyc * 7 + v.n) % big.length];
  const up = smooth(Math.min(ph, 5.5 - ph) / 0.7);
  const hx = w.x + Math.floor(w.w / 2) - 1, hy = Math.round(w.y + w.h - up * 3);
  ctx.save();
  ctx.beginPath(); ctx.rect(w.x, w.y, w.w, w.h); ctx.clip();
  ctx.fillStyle = SKIN[hash(cyc + v.n) % SKIN.length];
  ctx.fillRect(hx, hy, 3, 3);
  ctx.fillStyle = '#3a2440'; ctx.fillRect(hx, hy, 3, 1); // Haare
  if (up > 0.8) { ctx.fillStyle = '#2a1a30'; ctx.fillRect(hx, hy + 1, 1, 1); ctx.fillRect(hx + 2, hy + 1, 1, 1); }
  ctx.restore();
  // Winken: kleine Hand neben dem Fenster, wiegt langsam hin und her
  if (up > 0.9 && ph > 1.2 && ph < 4.3) {
    ctx.fillStyle = SKIN[hash(cyc + v.n) % SKIN.length];
    const wv = Math.sin(v.t * 6) > 0 ? 0 : 1;
    ctx.fillRect(w.x + w.w, w.y + 1 + wv, 1, 2);
  }
}

/** Vor dem Haus: Topfpflanze (ab Stufe 1), Wäscheleine im Wind (ab Stufe 2), Gärtner (ab Stufe 3), Balkon-Besuch (ab Stufe 4). */
export function drawYardLife(ctx: CanvasRenderingContext2D, v: HouseView) {
  const { x, tier, side } = v;
  const other = -side;
  if (tier >= 1) { // Topfpflanze neben der Tür, eine von drei Arten
    const px = Math.round(x + other * 12), kind = v.h % 3;
    ctx.fillStyle = '#8a4a32'; ctx.fillRect(px - 1, -2, 3, 2);
    ctx.fillStyle = '#b06a44'; ctx.fillRect(px - 1, -2, 3, 1);
    ctx.fillStyle = '#3e8a4e';
    if (kind === 0) { ctx.fillRect(px, -5, 1, 3); ctx.fillRect(px - 1, -4, 3, 1); ctx.fillStyle = '#ff8ad8'; ctx.fillRect(px, -6, 1, 1); }
    else if (kind === 1) { ctx.fillRect(px - 1, -4, 3, 2); ctx.fillStyle = '#5ab04a'; ctx.fillRect(px, -5, 1, 1); }
    else { ctx.fillRect(px, -7, 1, 5); ctx.fillStyle = '#ffd36a'; ctx.fillRect(px - 1, -8, 3, 1); ctx.fillRect(px, -9, 1, 1); }
  }
  if (tier >= 2 && v.h % 3 !== 2) drawLaundry(ctx, v);
  if (tier >= 3) drawGardener(ctx, v);
  if (tier >= 4 && v.floors >= 1) drawBalcony(ctx, v);
}

function drawLaundry(ctx: CanvasRenderingContext2D, v: HouseView) {
  const s = (v.h >>> 3) & 1 ? 1 : -1, x0 = Math.round(v.x + s * 15), x1 = Math.round(v.x + s * 26), y = -15;
  ctx.fillStyle = '#5a3e2a'; ctx.fillRect(x1, y - 1, 1, 16); ctx.fillRect(x1 - 1, y - 1, 3, 1); // Pfosten
  ctx.fillStyle = '#c8b8d8';
  const lo = Math.min(x0, x1), hi = Math.max(x0, x1), mid = (lo + hi) / 2;
  // Leine hängt in der Mitte 1 Pixel durch: drei Stücke statt je Pixel ein Rechteck (Leistung)
  let run = lo;
  for (let xx = lo; xx <= hi + 1; xx++) {
    const dy = (k: number) => (Math.abs(k - mid) < 3 ? 1 : 0);
    if (xx > hi || dy(xx) !== dy(run)) { ctx.fillRect(run, y + dy(run), xx - run, 1); run = xx; }
  }
  const wind = v.wind, aw = Math.abs(wind);
  for (let k = 0; k < 3; k++) {
    const cx = Math.round(x0 + s * (2 + k * 3.2)) - (s < 0 ? 2 : 0);
    const hang = y + (Math.abs(cx + 1 - mid) < 3 ? 2 : 1);
    const sway = Math.sin(v.t * (1.4 + aw * 2.5) + k * 1.7 + v.x) * (0.5 + aw) + wind * 1.5;
    const c = CLOTHES[(v.h + k * 3) % CLOTHES.length];
    const hh = 3 + ((v.h >>> (k + 4)) & 1);
    ctx.fillStyle = c;
    ctx.fillRect(cx, hang, 3, 1);
    ctx.fillRect(cx + Math.round(sway * 0.4), hang + 1, 3, hh - 2);
    ctx.fillRect(cx + Math.round(sway * 0.8), hang + hh - 1, 3, 1);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.25; ctx.fillRect(cx, hang, 1, 1); ctx.globalAlpha = 1;
  }
}

function drawGardener(ctx: CanvasRenderingContext2D, v: HouseView) {
  if (v.night > 0.6) return;
  const per = 34 + (v.h % 23), ph = (((v.t + (v.h % 19)) % per) + per) % per, dur = 12;
  if (ph > dur) return;
  const fade = smooth(Math.min(ph, dur - ph) / 0.8);
  // geht von der Tür zum Beet, gießt, geht zurück
  const bed = ((v.h >>> 5) & 1 ? 1 : -1) * 10;
  const walk = ph < 3 ? ph / 3 : ph > dur - 3 ? (dur - ph) / 3 : 1;
  const gx = v.x + bed * walk, moving = ph < 3 || ph > dur - 3;
  const dir = ph < 3 ? Math.sign(bed) : ph > dur - 3 ? -Math.sign(bed) : Math.sign(bed);
  const variant = ['', '_b', '_c'][v.h % 3];
  if (hasSheet('villager') && hasAnim('villager', 'idle' + variant)) {
    drawSprite(ctx, 'villager', (moving ? 'walk' : 'idle') + variant, v.t, gx, -6, { flip: dir < 0, alpha: fade });
  } else {
    ctx.globalAlpha = fade; ctx.fillStyle = '#8a6ac8'; ctx.fillRect(gx - 2, -6, 5, 5); ctx.fillStyle = '#ffd8b0'; ctx.fillRect(gx - 1, -9, 3, 3); ctx.globalAlpha = 1;
  }
  // Gießkanne und Tropfen
  ctx.globalAlpha = fade;
  const cx = Math.round(gx + dir * 4);
  ctx.fillStyle = '#7a8ab0'; ctx.fillRect(cx - 1, -5, 3, 2); ctx.fillRect(cx + dir * 2, -6, 1, 1);
  if (!moving) {
    ctx.fillStyle = '#8ad0ff';
    for (let k = 0; k < 3; k++) {
      const d = ((v.t * 1.8 + k / 3) % 1);
      ctx.fillRect(Math.round(cx + dir * (3 + d)), Math.round(-5 + d * 5), 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}

function drawBalcony(ctx: CanvasRenderingContext2D, v: HouseView) {
  const per = 40 + (v.h % 29), ph = (((v.t + (v.h % 23) + 9) % per) + per) % per, dur = 9;
  if (ph > dur) return;
  const fade = smooth(Math.min(ph, dur - ph) / 1);
  const eave = v.top + 16, by = eave + 12, bx = v.side > 0 ? v.x - v.half - 5 : v.x + v.half - 1;
  const variant = ['_b', '_c', ''][v.h % 3];
  const anim = (ph > 2 && ph < 6 ? 'wave' : 'idle') + variant;
  if (hasSheet('villager') && hasAnim('villager', anim)) drawSprite(ctx, 'villager', anim, v.t, bx + 3, by - 6 + 1, { alpha: fade, flip: v.side > 0 });
  // Geländer vor dem Bewohner nachzeichnen
  ctx.fillStyle = '#d0b8a8';
  ctx.fillRect(bx, by - 4, 7, 1);
  for (let k = 0; k < 7; k += 2) ctx.fillRect(bx + k, by - 3, 1, 3);
  // Tasse Tee mit Dampf am Abend
  if (v.night > 0.3) {
    ctx.globalAlpha = fade * 0.5;
    ctx.fillStyle = '#e0d8f0';
    const d = (v.t * 0.7) % 1;
    ctx.fillRect(bx + 5, Math.round(by - 6 - d * 4), 1, 1);
    ctx.globalAlpha = 1;
  }
}

/** Abend-Licht für die Licht-Ebene: wie hell ist ein Haus insgesamt (0..1). */
export function houseGlow(v: HouseView): number {
  const n = windowsOf(v).length;
  if (!n) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += windowLight(v, i);
  return sum / n;
}
