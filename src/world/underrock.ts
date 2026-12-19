/**
 * Runde 29 (nur Optik, Wunsch der Person: gemütlich und dunkel): Der feste Fels rund um die Brett-Halle und
 * darunter war eine große, gleichförmig dunkle Fläche. Jetzt liegen dort dezent Gesteins-Schichten, kleine
 * Kristall-Nester mit weichem Schein, ein paar stille Grotten mit Glühwürmchen und Tümpel und feine Kiesel.
 * Alles bleibt dunkel (keine hellen Flächen), wird einmal je Halle in ein Bild gemalt und nach unten hin
 * dunkler. Kein `rnd()`, nichts in `update`. Vergleich: `?unterfels=0`.
 */

/** fester Pseudo-Zufall 0..1 */
function hh(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Wie weit die Deko neben bzw. unter der Halle reicht (Welt-Pixel). */
export const UNDER_SIDE = 760, UNDER_BELOW = 820;
/** Wie stark die Kristall-/Glühwurm-Lichter scheinen (bewusst zart). */
export const UNDER_GLOW = 0.2;

export interface Hole { x: number; y: number; w: number; h: number }
export interface Strata { y: number; amp: number; per: number; ph: number }
export interface Crystal { x: number; y: number; n: number; col: number }
export interface UnderPlan { strata: Strata[]; crystals: Crystal[]; grottos: Hole[] }

/** Platz-Plan (rein, getestet): nichts davon liegt in der Halle selbst (`hall` in Bild-Koordinaten). */
export function planUnder(W: number, H: number, hall: Hole, seed: number): UnderPlan {
  const inHall = (x: number, y: number, m: number) => x > hall.x - m && x < hall.x + hall.w + m && y > hall.y - m && y < hall.y + hall.h + m;
  const strata: Strata[] = [];
  for (let y = 40, k = 0; y < H - 20; k++) {
    strata.push({ y, amp: 3 + hh(seed, k * 3) * 6, per: 90 + hh(seed, k * 3 + 1) * 120, ph: hh(seed, k * 3 + 2) * 6.28 });
    y += 70 + Math.floor(hh(seed + 1, k) * 60);
  }
  const crystals: Crystal[] = [];
  for (let k = 0, tries = 0; crystals.length < Math.round(W * H / 60000) && tries < 400; tries++, k++) {
    const x = 12 + hh(seed + 2, k) * (W - 24), y = 12 + hh(seed + 3, k) * (H - 24);
    if (inHall(x, y, 30)) continue;
    if (crystals.some(c => Math.abs(c.x - x) < 70 && Math.abs(c.y - y) < 50)) continue;
    crystals.push({ x: Math.round(x), y: Math.round(y), n: 3 + Math.floor(hh(seed + 4, k) * 3), col: Math.floor(hh(seed + 5, k) * 3) });
  }
  const grottos: Hole[] = [];
  for (let k = 0, tries = 0; grottos.length < Math.max(3, Math.round(W * H / 450000)) && tries < 300; tries++, k++) {
    const w = 80 + Math.floor(hh(seed + 6, k) * 80), h = 34 + Math.floor(hh(seed + 7, k) * 24);
    const x = 10 + hh(seed + 8, k) * (W - w - 20), y = 10 + hh(seed + 9, k) * (H - h - 30);
    if (inHall(x + w / 2, y + h / 2, Math.max(w, h))) continue;
    if (grottos.some(g => x < g.x + g.w + 60 && x + w + 60 > g.x && y < g.y + g.h + 40 && y + h + 40 > g.y)) continue;
    if (crystals.some(c => c.x > x - 16 && c.x < x + w + 16 && c.y > y - 16 && c.y < y + h + 16)) continue;
    grottos.push({ x: Math.round(x), y: Math.round(y), w, h });
  }
  return { strata, crystals, grottos };
}

const CRYSTAL = [['#4a8a94', '#6fb4bc', '111,180,188'], ['#6a4c92', '#9478c0', '148,120,192'], ['#94703c', '#c8a060', '200,160,96']];

/** Malt den Plan in ein Bild der Größe W×H (Bild-Koordinaten). */
export function paintUnder(W: number, H: number, hall: Hole, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  const p = planUnder(W, H, hall, seed);
  // große, weiche Gesteins-Flecken gegen die gleichförmige Fläche
  for (let k = 0; k < Math.round(W * H / 90000); k++) {
    const bx = hh(seed + 30, k) * W, by = hh(seed + 31, k) * H, r = 60 + hh(seed + 32, k) * 120;
    const rg = x.createRadialGradient(bx, by, 0, bx, by, r);
    rg.addColorStop(0, k % 3 ? 'rgba(52,38,72,0.22)' : 'rgba(64,44,52,0.2)'); rg.addColorStop(1, 'rgba(52,38,72,0)');
    x.fillStyle = rg; x.fillRect(bx - r, by - r, r * 2, r * 2);
  }
  // Schichten: zarte helle Linie, darunter dunkle Fuge, mit Lücken
  for (const s of p.strata) {
    for (let px = 0; px < W; px += 2) {
      if (hh(px >> 3, s.y) < 0.18) continue;
      const y = Math.round(s.y + Math.sin(px / s.per + s.ph) * s.amp + Math.sin(px / 23 + s.ph) * 1.2);
      x.fillStyle = 'rgba(150,120,170,0.13)'; x.fillRect(px, y, 2, 1);
      x.fillStyle = 'rgba(4,2,10,0.35)'; x.fillRect(px, y + 1, 2, 1);
    }
  }
  // Kiesel
  for (let k = 0; k < W * H / 900; k++) {
    const kx = Math.floor(hh(seed + 20, k) * W), ky = Math.floor(hh(seed + 21, k) * H);
    x.fillStyle = hh(seed + 22, k) < 0.5 ? 'rgba(170,140,190,0.12)' : 'rgba(4,2,10,0.3)';
    x.fillRect(kx, ky, 1 + (k % 2), 1);
  }
  // Grotten: dunkler runder Hohlraum, Kante unten hell, Tümpel, Glühwürmchen an der Decke
  for (const g of p.grottos) {
    const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    for (let yy = 0; yy < g.h; yy++) {
      const u = (yy - g.h / 2) / (g.h / 2), half = Math.round((g.w / 2) * Math.sqrt(Math.max(0, 1 - u * u)) * (0.92 + 0.08 * hh(g.x, yy)));
      if (half <= 0) continue;
      x.fillStyle = `rgba(${22 + Math.round(8 * (yy / g.h))},${16 + Math.round(6 * (yy / g.h))},36,0.8)`; x.fillRect(Math.round(cx - half), g.y + yy, half * 2, 1);
      x.fillStyle = yy > g.h * 0.6 ? 'rgba(170,130,150,0.12)' : 'rgba(4,2,10,0.5)';
      x.fillRect(Math.round(cx - half) - 1, g.y + yy, 1, 1); x.fillRect(Math.round(cx + half), g.y + yy, 1, 1);
    }
    // Tümpel
    const pw = Math.round(g.w * 0.45), py = g.y + g.h - 5;
    x.fillStyle = 'rgba(40,60,96,0.55)'; x.fillRect(Math.round(cx - pw / 2), py, pw, 3);
    x.fillStyle = 'rgba(120,150,200,0.18)'; x.fillRect(Math.round(cx - pw / 2) + 1, py, pw - 2, 1);
    // Glühwürmchen: weicher Schein + Pünktchen (Spiegelung im Tümpel)
    const glow = x.createRadialGradient(cx, cy - 2, 2, cx, cy - 2, g.w * 0.7);
    glow.addColorStop(0, `rgba(150,200,140,${UNDER_GLOW})`); glow.addColorStop(1, 'rgba(150,200,140,0)');
    x.globalCompositeOperation = 'lighter'; x.fillStyle = glow;
    x.fillRect(g.x - g.w * 0.3, g.y - g.h, g.w * 1.6, g.h * 3);
    // Rückwand der Grotte: ein paar Felsflecken
    for (let k = 0; k < g.w >> 3; k++) { const bx = g.x + 8 + Math.floor(hh(g.x, k + 50) * (g.w - 16)), by = g.y + 4 + Math.floor(hh(g.y, k + 50) * (g.h - 10)); x.fillStyle = 'rgba(70,56,90,0.35)'; x.fillRect(bx, by, 2 + (k % 3), 1); }
    x.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 6 + (g.w >> 4); k++) {
      const fx = g.x + 6 + Math.floor(hh(g.x + k, g.y) * (g.w - 12)), fy = g.y + 3 + Math.floor(hh(g.y + k, g.x) * g.h * 0.45);
      x.fillStyle = 'rgba(200,236,170,0.55)'; x.fillRect(fx, fy, 1, 1);
      if (fx > cx - pw / 2 && fx < cx + pw / 2) { x.fillStyle = 'rgba(200,236,170,0.18)'; x.fillRect(fx, py + 1, 1, 1); }
    }
  }
  // Kristall-Nester: kleine Prismen mit Licht-Kante, zarter Schein
  for (const cr of p.crystals) {
    const [dark, lite, rgb] = CRYSTAL[cr.col];
    const glow = x.createRadialGradient(cr.x, cr.y, 1, cr.x, cr.y, 40);
    glow.addColorStop(0, `rgba(${rgb},${UNDER_GLOW})`); glow.addColorStop(1, `rgba(${rgb},0)`);
    x.globalCompositeOperation = 'lighter'; x.fillStyle = glow; x.fillRect(cr.x - 40, cr.y - 40, 80, 80);
    x.globalCompositeOperation = 'source-over';
    for (let k = 0; k < cr.n; k++) {
      const ox = cr.x + Math.round((k - (cr.n - 1) / 2) * 3), h = 3 + Math.floor(hh(cr.x + k, cr.y) * 5), lean = k < cr.n / 2 ? -1 : 1;
      x.fillStyle = 'rgba(4,2,10,0.6)'; x.fillRect(ox - 1, cr.y - h, 4, h + 1);
      x.fillStyle = dark; x.fillRect(ox, cr.y - h + 1, 2, h);
      x.fillStyle = lite; x.fillRect(ox + (lean > 0 ? 1 : 0), cr.y - h + 1, 1, Math.max(1, h - 2));
      x.fillRect(ox + (lean > 0 ? 1 : 0), cr.y - h, 1, 1);
    }
  }
  // nach außen und unten dunkler, damit die Deko weich im Fels verschwindet
  x.globalCompositeOperation = 'destination-out';
  const fadeY = x.createLinearGradient(0, 0, 0, H);
  fadeY.addColorStop(0, 'rgba(0,0,0,0)'); fadeY.addColorStop(0.75, 'rgba(0,0,0,0.15)'); fadeY.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = fadeY; x.fillRect(0, 0, W, H);
  const fadeX = x.createLinearGradient(0, 0, W, 0);
  fadeX.addColorStop(0, 'rgba(0,0,0,1)'); fadeX.addColorStop(0.18, 'rgba(0,0,0,0)'); fadeX.addColorStop(0.82, 'rgba(0,0,0,0)'); fadeX.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = fadeX; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  return c;
}
