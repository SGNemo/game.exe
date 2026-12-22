// Runde 16: Aufbauten beim Dorffest (nur Optik): Wimpelbogen über dem Feuer, Musikant mit Trommel,
// je Fest ein eigener Stand (Kürbisse, Torte, Hau-den-Krümel, Lampions, Fernrohr, Kern-Kristall) und das Festgeschenk am Ballon.
// Alles aus der Zeit berechnet, kein Zufall: ändert nichts am Spiel und am Bot. ctx steht auf Bodenhöhe (y = 0 = Boden).
import type { FestDef } from '../data/villagelife';

/** Plätze relativ zum Feuer: Musikant links, Stand rechts, Geschenk schwebt leicht rechts über dem Feuer. */
export const FEST_SPOT = { music: -25, side: 28, gift: 9, pole: 20 };

const PENNANT = ['#ff8ad8', '#ffd36a', '#8af0ff', '#b98aff', '#8fe3a8', '#ff9a6a'];

/** fester Pseudo-Zufall 0..1 aus einer Zahl */
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

function px(ctx: CanvasRenderingContext2D, c: string, x: number, y: number, w = 1, h = 1) {
  ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Durchhang des Wimpelbogens an Stelle q (0..1). */
const sag = (q: number) => Math.round(Math.sin(q * Math.PI) * 5);

export function drawFestDeco(ctx: CanvasRenderingContext2D, def: FestDef, x: number, t: number, night: boolean) {
  x = Math.round(x);
  const P = FEST_SPOT.pole;
  // zwei Fahnenstangen mit Wimpelbogen über dem Feuer (Punschabend: dort steht der Baum)
  const tree = def.deco === 'punsch';
  if (!tree) for (const sx of [-P, P]) {
    px(ctx, '#3a2618', x + sx, -26, 1, 26);
    px(ctx, '#6a4a2a', x + sx - 1, -27, 3, 1);
    px(ctx, def.color, x + sx, -29, 1, 2);
  }
  const top = -25, n = 2 * P;
  if (!tree) for (let i = 0; i <= n; i++) px(ctx, 'rgba(40,24,50,0.9)', x - P + i, top + sag(i / n));
  if (!tree) for (let k = 0; k < 7; k++) {
    const q = (k + 0.5) / 7, wx = x - P + Math.round(q * n), wy = top + sag(q) + 1;
    if (def.deco === 'lantern') {
      // Lampions statt Wimpel: rund, warm, schaukeln sanft
      const sw = Math.round(Math.sin(t * 1.6 + k) * 0.6);
      px(ctx, '#3a2618', wx, wy, 1, 2);
      px(ctx, PENNANT[k % PENNANT.length], wx - 1 + sw, wy + 2, 3, 4);
      px(ctx, '#fff2c0', wx + sw, wy + 3, 1, 2);
      continue;
    }
    const fl = Math.round(Math.sin(t * 4 + k * 1.7) * 0.6);
    px(ctx, PENNANT[k % PENNANT.length], wx - 1, wy, 3, 1);
    px(ctx, PENNANT[k % PENNANT.length], wx - 0.5 + fl * 0.5, wy + 1, 2, 1);
    px(ctx, PENNANT[k % PENNANT.length], wx + fl * 0.5, wy + 2, 1, 1);
  }
  // Trommel neben dem Musikanten (bei jedem Fest)
  const dx = x + FEST_SPOT.music + 6, beat = Math.sin(t * 7) > 0.6 ? 1 : 0;
  px(ctx, '#8a2a2a', dx - 3, -5, 6, 5);
  px(ctx, '#c84a3a', dx - 3, -5, 6, 1);
  px(ctx, '#f0e6d0', dx - 3, -6, 6, 1);
  px(ctx, '#ffd36a', dx - 3, -3, 1, 1); px(ctx, '#ffd36a', dx - 1, -2, 1, 1); px(ctx, '#ffd36a', dx + 1, -3, 1, 1);
  px(ctx, '#c8a070', dx - 1, -8 + beat, 1, 2);

  const sx = x + FEST_SPOT.side;
  switch (def.deco) {
    case 'punsch': return; // die Bude steht schon neben dem Baum (world/winterfest.ts)
    case 'pumpkin': table(ctx, sx, '#c8a050'); pumpkins(ctx, sx); break;
    case 'cake': table(ctx, sx, '#ffb0d8'); cake(ctx, sx, t); break;
    case 'lukas': lukas(ctx, sx, t); break;
    case 'scope': scope(ctx, sx, t); break;
    case 'core': core(ctx, sx, t); break;
    case 'lantern': table(ctx, sx, '#6ab8d8'); lanternStand(ctx, sx); break;
    default: table(ctx, sx, '#e8c890'); mugs(ctx, sx, t); break;
  }
  if (night && def.deco !== 'lantern') {
    // nachts hängt an jeder Stange eine kleine Laterne
    for (const s of [-P, P]) { px(ctx, '#3a2618', x + s + 1, -24, 1, 2); px(ctx, '#ffd36a', x + s + 1, -22, 2, 2); }
  }
}

/** Kleiner Stand: Tischplatte mit Tuch, zwei Beine. */
function table(ctx: CanvasRenderingContext2D, x: number, cloth: string) {
  px(ctx, '#4a3020', x - 5, -4, 1, 4); px(ctx, '#4a3020', x + 4, -4, 1, 4);
  px(ctx, '#6a4a2a', x - 6, -5, 12, 1);
  px(ctx, cloth, x - 6, -4, 12, 1);
  for (let i = -6; i < 6; i += 2) px(ctx, cloth, x + i, -3);
}

function mugs(ctx: CanvasRenderingContext2D, x: number, t: number) {
  for (const o of [-4, -1, 2]) {
    px(ctx, '#c8a070', x + o, -8, 2, 3); px(ctx, '#fff6e0', x + o, -9, 2, 1);
    px(ctx, '#c8a070', x + o + 2, -7);
  }
  // Dampf aus der mittleren Tasse
  const s = (t * 0.8) % 1;
  px(ctx, `rgba(255,255,255,${0.35 * (1 - s)})`, x - 1 + Math.round(Math.sin(t * 2)), -11 - Math.round(s * 4));
}

function pumpkins(ctx: CanvasRenderingContext2D, x: number) {
  // Äpfel auf dem Tisch, Kürbisse und Heuballen daneben
  for (const o of [-4, -2, 0, 2]) px(ctx, o % 4 === 0 ? '#e84a3a' : '#8fd04a', x + o, -6, 2, 1);
  for (const [o, w, h] of [[8, 5, 4], [12, 4, 3], [-11, 4, 3]] as const) {
    px(ctx, '#ff9a3a', x + o - Math.floor(w / 2), -h, w, h);
    px(ctx, '#d8702a', x + o, -h, 1, h);
    px(ctx, '#3e7a3a', x + o, -h - 1);
  }
  px(ctx, '#d8b860', x + 5, -3, 5, 3); px(ctx, '#b89840', x + 5, -2, 5, 1);
}

function cake(ctx: CanvasRenderingContext2D, x: number, t: number) {
  px(ctx, '#fff0f6', x - 4, -8, 8, 3); px(ctx, '#ff9ad0', x - 4, -6, 8, 1);
  px(ctx, '#fff0f6', x - 3, -10, 6, 2); px(ctx, '#ff9ad0', x - 3, -9, 6, 1);
  px(ctx, '#fff0f6', x - 2, -12, 4, 2);
  px(ctx, '#e84a5a', x - 1, -13, 1, 1); px(ctx, '#e84a5a', x + 1, -13, 1, 1);
  // Kerzen mit ruhiger Flamme
  for (const o of [-1, 1]) {
    px(ctx, '#8af0ff', x + o, -15, 1, 2);
    px(ctx, Math.sin(t * 3 + o) > 0 ? '#ffd36a' : '#ffb03a', x + o, -16);
  }
}

/** Hau den Krümel: Stange mit Skala, ein Puck saust hoch, oben eine Glocke. */
function lukas(ctx: CanvasRenderingContext2D, x: number, t: number) {
  const H = 30;
  px(ctx, '#5a3e2a', x - 3, -3, 7, 3); px(ctx, '#ff7a5a', x - 2, -3, 5, 1);
  px(ctx, '#e8dcc8', x, -H, 2, H - 3);
  for (let k = 0; k < 5; k++) px(ctx, k > 3 ? '#ff5a4a' : k > 1 ? '#ffd36a' : '#8fe3a8', x - 1, -6 - k * 5, 1, 1);
  const per = 2.6, cyc = Math.floor(t / per), ph = (t % per) / per;
  const goal = 0.45 + hash(cyc) * 0.55;
  const up = ph < 0.25 ? ph / 0.25 : ph < 0.4 ? 1 : Math.max(0, 1 - (ph - 0.4) / 0.35);
  const h = Math.round(goal * up * (H - 7));
  px(ctx, '#3a2a4a', x, -6 - h, 2, 2);
  const hit = goal > 0.93 && ph > 0.22 && ph < 0.6;
  px(ctx, hit ? '#fff2a0' : '#d8a83a', x - 1, -H - 3, 4, 3);
  px(ctx, '#8a6a2a', x, -H, 2, 1);
  if (hit) { px(ctx, 'rgba(255,240,160,0.7)', x - 3, -H - 3); px(ctx, 'rgba(255,240,160,0.7)', x + 4, -H - 3); px(ctx, 'rgba(255,240,160,0.7)', x + 0.5, -H - 6, 1, 2); }
}

function scope(ctx: CanvasRenderingContext2D, x: number, t: number) {
  // Dreibein und Rohr schräg nach oben, darüber ein paar ruhige Sterne
  px(ctx, '#5a3e2a', x - 3, -4, 1, 4); px(ctx, '#5a3e2a', x + 2, -4, 1, 4); px(ctx, '#5a3e2a', x, -5, 1, 5);
  for (let k = 0; k < 6; k++) px(ctx, k < 2 ? '#c8b0ff' : '#8a7ab0', x - 1 - k, -6 - k, 2, 2);
  px(ctx, '#ffd36a', x - 7, -12, 2, 1);
  for (let k = 0; k < 3; k++) {
    const a = 0.4 + 0.4 * Math.sin(t * 0.9 + k * 2.1);
    px(ctx, `rgba(230,220,255,${a.toFixed(2)})`, x - 14 - k * 6, -26 - (k % 2) * 5);
  }
}

/** Kernbruch-Feier: leuchtender Kern-Kristall auf einem Sockel, sanft schimmernd. */
function core(ctx: CanvasRenderingContext2D, x: number, t: number) {
  px(ctx, '#4a3a5a', x - 4, -4, 9, 4); px(ctx, '#6a5a7a', x - 4, -4, 9, 1);
  px(ctx, '#3a2a4a', x - 2, -7, 5, 3);
  const bob = Math.round(Math.sin(t * 1.2) * 1);
  const y = -15 + bob;
  px(ctx, '#ff9a3a', x - 2, y + 2, 5, 3);
  px(ctx, '#ffd36a', x - 1, y, 3, 6);
  px(ctx, '#ffe9a0', x, y - 1, 1, 8);
  px(ctx, '#fffbe8', x, y + 1, 1, 2);
  const a = 0.25 + 0.15 * Math.sin(t * 1.5);
  px(ctx, `rgba(255,220,140,${a.toFixed(2)})`, x - 4, y - 1, 9, 8);
}

function lanternStand(ctx: CanvasRenderingContext2D, x: number) {
  for (const [o, c] of [[-4, '#ff8ad8'], [-1, '#ffd36a'], [2, '#8af0ff']] as const) {
    px(ctx, c, x + o, -8, 2, 3); px(ctx, '#3a2618', x + o, -9, 2, 1);
  }
}

/** Festgeschenk am Ballon (y = Unterkante der Schachtel, relativ zum Boden). */
export function drawFestGift(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, t: number) {
  x = Math.round(x); y = Math.round(y);
  const sw = Math.round(Math.sin(t * 1.1) * 1);
  // Ballon
  px(ctx, color, x - 2 + sw, y - 17, 5, 6);
  px(ctx, color, x - 1 + sw, y - 18, 3, 1);
  px(ctx, color, x - 1 + sw, y - 11, 3, 1);
  px(ctx, 'rgba(255,255,255,0.7)', x - 1 + sw, y - 16, 1, 2);
  px(ctx, 'rgba(30,16,40,0.5)', x + 2 + sw, y - 14, 1, 3);
  // Schnur
  for (let k = 0; k < 6; k++) px(ctx, '#e8dcc8', x + (k < 3 ? sw : 0), y - 10 + k);
  // Schachtel mit Schleife
  px(ctx, '#ffd36a', x - 3, y - 4, 7, 4);
  px(ctx, '#c88a2a', x - 3, y - 1, 7, 1);
  px(ctx, '#e84a8a', x, y - 4, 1, 4);
  px(ctx, '#e84a8a', x - 3, y - 3, 7, 1);
  px(ctx, '#e84a8a', x - 1, y - 5, 1, 1); px(ctx, '#e84a8a', x + 1, y - 5, 1, 1);
}

/** Lichter fürs Dunkel: Lampions, Kerzen, Kern-Kristall, Glocke. */
export function festLights(def: FestDef, x: number, out: [number, number, number][]) {
  const P = FEST_SPOT.pole, sx = x + FEST_SPOT.side;
  if (def.deco === 'lantern') for (let k = 0; k < 7; k++) { const q = (k + 0.5) / 7; out.push([x - P + q * 2 * P, -25 + sag(q) + 5, 12]); }
  else out.push([x - P + 1, -22, 8], [x + P + 1, -22, 8]);
  if (def.deco === 'cake') out.push([sx, -15, 10]);
  if (def.deco === 'core') out.push([sx, -12, 34]);
  if (def.deco === 'lukas') out.push([sx, -32, 8]);
}
