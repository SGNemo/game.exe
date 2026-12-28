/**
 * Runde 25 (Wunsch der Person: Glücksspiel-Raum unten gemütlich machen, nur Optik): die Brett-Halle wird zur
 * Spielstube. Holzvertäfelung und Teppich, Los-Bude mit Glücks-Krümel (Klick = Rubbellose öffnen), Sofa, Sessel,
 * Klavier mit Musikant (Klick = Musik-Box), Plakate, Leuchtschild und Lichterketten. Mit dem Glücksspiel-Fortschritt
 * kommen mehr Gäste. Eigene Musik läuft, solange man in die Halle schaut (`inHall` → Stimmung `stube`).
 *
 * Kein `rnd()`, nichts in `update`: alles aus Lage, Hash und Zeit (Bot unverändert). Statisches wird über
 * `bake` in den Bild-Zwischenspeicher der Brett-Halle gemalt, je Bild kommen nur Krümel, Lichter und Noten dazu.
 * Vergleich ohne Stube: `?stube=0` bzw. `game.boardHall.stube.on = false` (dann `game.boardHall.reset()`).
 */
import { RACE_H } from './rennen';
import { drawSprite, hasAnim, sheets } from '../assets';
import { stubeGuests, stubeLayout, STUBE_SCALE, STUBE_W, type Placed } from '../data/spielstube';
import { STUBE_BY_ID, STUBEN_KRUEMEL } from '../data/stubenkruemel';
import { TABLE_HALF } from './wuerfel';
import { isUnlocked } from '../data/unlocks';
import { FC } from './fc';
import { glowPx } from './glow';
import { FX } from './fx';
import { outlined, LABEL_NEAR } from './label';
import type { Game } from './game';
import { hallHash, POST_IN, type HallBox } from './boardhall';

/** Runde 44: so weit ragt der gemauerte Sockel neben der Stütze nach außen in den Fels. */
const PIER_OUT = 20;

const hash = (a: number, b = 0) => {
  let h = (Math.imul(a | 0, 2246822519) ^ Math.imul(b | 0, 3266489917)) | 0;
  h = Math.imul(h ^ (h >>> 15), 668265263);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

/** Sprite-Mitte für ein Teil, das unten mittig im 48x40-Rahmen sitzt und auf dem Boden `fy` steht. */
const FH = 40;
const S = STUBE_SCALE;
const BULBS = ['#ff8fd0', '#ffd36a', '#7df0e0', '#c99bff', '#ffb070'];
const GUEST_SHEETS = ['krumel_trommler', 'krumel_flausch', 'krumel_knirps', 'krumel_dicker'];

export class Spielstube {
  on = true;
  /** Möbel in Welt-Koordinaten (x = Mitte), Boden-Höhe `fy`; gesetzt beim Backen. */
  items: Placed[] = [];
  fy = 0;
  /** Runde 26: zuletzt eingezogener Stuben-Krümel (glänzt kurz), gesetzt von `game.findStubeKruemel`. */
  fresh = '';
  private freshT = -1;
  /** Wo die Stuben-Krümel gerade stehen (für Klick/Hover), je Bild neu. */
  private spots: { id: string; x: number; y: number }[] = [];
  private wall: { x: number; y: number; id: string }[] = [];
  /** Runde 43b: Platz des Jackpot-Topfs an der Wand (Mitte unten), gesetzt beim Backen. */
  private potSpot: { x: number; y: number } | null = null;
  private garlands: [number, number, number, number, number][] = [];

  constructor(private g: Game) {
    if (typeof location !== 'undefined' && /[?&]stube=0/.test(location.search)) this.on = false;
  }

  private at(id: string) { return this.items.find(p => p.id === id); }
  /** Runde 40: wo der Spieltisch steht (für Schwebe-Texte des Würfelbechers). */
  tableAt(): { x: number; y: number } | null { const t = this.at('table'); return t ? { x: t.x, y: this.fy } : null; }

  /** Kamera schaut gerade in die Halle (für die Musik). */
  inHall(x: number, y: number): boolean {
    if (!this.on || !this.items.length) return false;
    const b = this.g.boardHall.box();
    return x > b.L && x < b.R && y > b.top + 20 && y < b.floor + 40;
  }

  /**
   * Runde 44: kleine Messing-Laterne an jeder Stütze (über der Täfelung), mit warmem Schein. Nach den Stützen
   * gebacken; Pixel-Bild mit dunklem Rand.
   */
  bakeEnds(x: CanvasRenderingContext2D, b: HallBox, ox: number) {
    if (!this.on || !sheets.stube) return;
    const fy = b.floor - b.top - 3, y = fy - 52 - 26;
    const ART = [
      '..ooo..',
      '..obo..',
      '.ooooo.',
      'obbbbbo',
      'oyLLLyo',
      'oyLWLyo',
      'oyLLLyo',
      'obbbbbo',
      '.ooooo.',
    ];
    const COL: Record<string, string> = { o: '#140b18', b: '#a8743a', y: '#6a4a24', L: '#ffc46a', W: '#fff0c8' };
    for (const side of [0, 1]) {
      const px = side === 0 ? b.L - ox + POST_IN + 9 : b.R - ox - POST_IN - 15;
      // Haken-Arm an der Stütze
      const ax = side === 0 ? b.L - ox + POST_IN + 4 : b.R - ox - POST_IN - 12;
      x.fillStyle = '#140b18'; x.fillRect(ax - 1, y - 4, 10, 3);
      x.fillStyle = '#6a5040'; x.fillRect(ax, y - 3, 8, 1);
      const g2 = x.createRadialGradient(px + 3.5, y + 5, 1, px + 3.5, y + 5, 30);
      g2.addColorStop(0, 'rgba(255,170,90,0.26)'); g2.addColorStop(1, 'rgba(255,170,90,0)');
      x.fillStyle = g2; x.fillRect(px - 28, y - 24, 64, 60);
      ART.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) { const c = COL[row[rx]]; if (c) { x.fillStyle = c; x.fillRect(px + rx, y - 2 + ry, 1, 1); } } });
    }
  }

  /**
   * Runde 44: gemauerter Sockel zwischen Felswand und Stütze (y0 … y1), damit die Stube an beiden Enden
   * sauber abschließt. Steine mit dunkler Fuge, Licht oben links, nach außen dunkler; fest aus der Lage.
   */
  private paintPier(x: CanvasRenderingContext2D, pl: number, pr: number, y0: number, y1: number) {
    const PAL = ['#3a2c3e', '#45344a', '#4e3c50', '#3f3044'];
    for (const side of [0, 1]) {
      let row = 0;
      for (let y = y1; y > y0; row++) {
        const h = 6 + (hallHash(row, side * 13 + 3) > 0.6 ? 1 : 0);
        const top = Math.max(y0, y - h);
        // gerade gemauerte Säule hinter der Stütze, außen etwas breiter (deckt die unruhige Felskante)
        const a = side === 0 ? pl - PIER_OUT : pr - 2;
        const e = side === 0 ? pl + 2 : pr + PIER_OUT;
        let sx = a - (row % 2) * 5;
        for (let n = 0; sx < e; n++) {
          const w = 9 + Math.floor(hallHash(row * 7 + n, side * 29 + 11) * 6);
          const bx = Math.max(a, sx), bw = Math.min(e, sx + w) - bx;
          if (bw > 1) {
            const c = PAL[Math.floor(hallHash(row * 5 + n, side + 41) * PAL.length)];
            x.fillStyle = '#140b18'; x.fillRect(bx, top, bw, y - top);
            x.fillStyle = c; x.fillRect(bx + 1, top + 1, bw - 2, y - top - 2);
            x.fillStyle = 'rgba(255,214,170,0.14)'; x.fillRect(bx + 1, top + 1, bw - 2, 1); x.fillRect(bx + 1, top + 1, 1, y - top - 2);
            x.fillStyle = 'rgba(8,4,14,0.35)'; x.fillRect(bx + 1, y - 2, bw - 2, 1);
            if (hallHash(row * 3 + n, side + 77) > 0.7) { x.fillStyle = 'rgba(8,4,14,0.4)'; x.fillRect(bx + 2 + (n % 3), top + 3, 2, 1); }
            // Moos-Tupfen an manchen Steinen
            if (hallHash(row * 11 + n, side + 5) > 0.86) { x.fillStyle = '#3d5a34'; x.fillRect(bx + 2, top + 1, 3, 1); x.fillStyle = '#5a7a44'; x.fillRect(bx + 3, top + 1, 1, 1); }
          }
          sx += w;
        }
        y = top;
      }
      // Abschluss oben: Deckstein-Kante
      const a = side === 0 ? pl - PIER_OUT : pr - 2, e = side === 0 ? pl + 2 : pr + PIER_OUT;
      x.fillStyle = '#140b18'; x.fillRect(a, y0 - 1, e - a, 3);
      x.fillStyle = '#5a4860'; x.fillRect(a + 1, y0, e - a - 2, 1);
      // nach außen in den Fels verschatten
      const g2 = x.createLinearGradient(side === 0 ? a : e, 0, side === 0 ? a + 10 : e - 10, 0);
      g2.addColorStop(0, 'rgba(6,3,12,0.6)'); g2.addColorStop(1, 'rgba(6,3,12,0)');
      x.fillStyle = g2; x.fillRect(side === 0 ? a : e - 10, y0 - 1, 10, y1 - y0 + 1);
    }
  }

  /**
   * Statische Teile in die Hallen-Leinwand: Vertäfelung, Teppich, Plakate, Regal, Schild, Möbel.
   * `ox/oy` = Welt-Ursprung der Leinwand, `wl/wr` = Wand-Kanten je 4-px-Reihe (Leinwand-Koordinaten).
   */
  bake(x: CanvasRenderingContext2D, b: HallBox, ox: number, oy: number, wl: number[], wr: number[]) {
    this.items = []; this.wall = []; this.garlands = [];
    if (!this.on || !sheets.stube) return;
    const g = this.g, hH = b.floor - b.top, fy = hH - 3; // Leinwand-y des Bodens
    this.fy = b.floor - 3;
    // Boden-Grenzen dort, wo Möbel stehen (die Wand rundet sich unten nach innen)
    const rowsFrom = Math.max(0, Math.floor((hH - 84) / 4));
    let iL = -1e9, iR = 1e9;
    for (let k = rowsFrom; k < wl.length; k++) { iL = Math.max(iL, wl[k]); iR = Math.min(iR, wr[k]); }
    const px = g.px as unknown as { slotBox?: () => { cx: number; w: number }; slotOn?: () => boolean };
    const slotL = px.slotBox && px.slotOn?.() ? px.slotBox().cx - px.slotBox().w / 2 : g.boardLeft;
    const leftEnd = Math.min(slotL, g.boardLeft) - ox;
    this.items = stubeLayout(iL + 4, iR - 4, g.boardRight - ox, leftEnd).map(p => ({ id: p.id, x: p.x + ox }));
    const wallAt = (y: number) => { const k = Math.max(0, Math.min(wl.length - 1, Math.floor(y / 4))); return [wl[k], wr[k]]; };

    // Holzvertäfelung unten an der Rückwand (zwischen den Wänden), oben eine Leiste
    const panelH = 52;
    // Runde 44 (Wunsch der Person: links/rechts unten durchgehend): Täfelung endet sauber an den Stützen,
    // zwischen Stütze und Felswand gemauerte Steine statt ausgefranster Holzkante
    const pl = b.L - ox + POST_IN, pr = b.R - ox - POST_IN;
    this.paintPier(x, pl, pr, fy - panelH - 6, fy);
    for (let y = fy - panelH; y < fy; y += 1) {
      const [l0, r0] = wallAt(y);
      const l = Math.max(l0, pl), r = Math.min(r0, pr);
      x.fillStyle = y === fy - panelH ? '#8a5a34' : y === fy - panelH + 1 ? '#3a2214' : (y - (fy - panelH)) % 17 === 16 ? '#4a2c1a' : '#5e3a22';
      x.fillRect(l, y, r - l, 1);
    }
    for (let px2 = Math.ceil(iL / 20) * 20; px2 < iR; px2 += 20) {
      x.fillStyle = '#3e2416'; x.fillRect(px2, fy - panelH + 2, 1, panelH - 2);
      x.fillStyle = '#7a4c2c'; x.fillRect(px2 + 1, fy - panelH + 2, 1, panelH - 2);
    }
    // warme Wand darüber: sanfter Schein, damit es wie ein Zimmer wirkt
    {
      const rg = x.createLinearGradient(0, fy - panelH - 60, 0, fy - panelH);
      rg.addColorStop(0, 'rgba(120,64,40,0)');
      rg.addColorStop(1, 'rgba(120,64,40,0.28)');
      x.fillStyle = rg;
      for (let y = fy - panelH - 60; y < fy - panelH; y += 4) { const [l, r] = wallAt(y); x.fillRect(l, y, r - l, 4); }
    }
    // Teppich über den ganzen Boden
    const put = (id: string, cx: number, bottom: number) => drawSprite(x, 'stube', id, 0, cx, bottom - FH * S / 2, { frame: 0, scale: S });
    // Boden-Kante durchgehend bis unter die Stützen, Teppich von Stütze zu Stütze
    x.fillStyle = '#1a0f2c'; x.fillRect(pl - 9, fy - 1, pr - pl + 18, 4);
    x.fillStyle = '#2a1f3a'; x.fillRect(pl - 8, fy, pr - pl + 16, 3);
    x.fillStyle = '#4a3a5e'; x.fillRect(pl - 8, fy, pr - pl + 16, 1);
    x.save(); x.beginPath(); x.rect(pl, fy - 4 * S, pr - pl, 4 * S); x.clip();
    for (let rx = pl; rx < pr; rx += 32 * S) put('rug', rx + 16 * S, fy);
    x.restore();
    // Wand: Leuchtschild über der Los-Bude, Regal über dem Sofa, Plakate weiter oben
    const F = b.floor - 3;
    const kiosk = this.at('kiosk'), sofa = this.at('sofa'), piano = this.at('piano');
    if (kiosk) this.wall.push({ id: 'neon', x: kiosk.x + 10, y: F - 104 });
    if (sofa) this.wall.push({ id: 'shelf', x: sofa.x, y: F - 96 });
    const py = F - 150;
    const [, wR] = wallAt(py - b.top - 44);
    const r0 = g.boardRight + 40, r1 = wR + ox - 30;
    const posters = ['poster_777', 'poster_karte', 'poster_klee'];
    const n = Math.max(0, Math.min(3, Math.floor((r1 - r0) / 70)));
    // Runde 43b: die Mitte der Plakat-Reihe bleibt frei für den Jackpot-Topf (Glas auf einem Wandbrett)
    const mid = (r0 + r1) / 2;
    this.potSpot = n > 0 ? { x: Math.round(mid), y: py } : null;
    for (let k = 0; k < n; k++) {
      const px = r0 + 18 + (r1 - r0 - 36) * (n === 1 ? 0.5 : k / (n - 1));
      if (Math.abs(px - mid) < 40) continue;
      this.wall.push({ id: posters[k], x: px, y: py - (k % 2) * 16 });
    }
    // Runde 50: links an der Wand über dem Klavier hängt die Rennbahn (Krümel-Rennen); passt sie, fällt das Würfel-Plakat weg
    let race = false;
    if (g.race.shown()) {
      const pl0 = b.L - ox + POST_IN;
      let bot = fy - 100;
      // nicht in die Lichterketten: lieber etwas tiefer hängen
      const minTop = 78;
      if (bot - RACE_H - 10 < minTop) bot = Math.min(fy - 86, minTop + RACE_H + 10);
      let l = pl0 + 8, r = leftEnd - 12;
      for (let y = bot - RACE_H - 12; y <= bot + 12; y += 4) { const [l0, r0] = wallAt(y); l = Math.max(l, l0 + 6); r = Math.min(r, r0 - 6); }
      if (bot - RACE_H - 10 >= minTop) race = g.race.bake(x, l, r, bot, ox, b.top);
    } else g.race.box = null;
    if (!race && piano && !this.items.some(p => p.id === 'piano' && p.x > g.boardRight)) this.wall.push({ id: 'poster_wuerfel', x: piano.x, y: F - 110 });
    for (const w of this.wall) {
      // Wandteile nur, wenn sie ganz vor der Rückwand hängen
      const half = (w.id === 'neon' ? 22 : w.id === 'shelf' ? 18 : 9) * S, hgt = (w.id === 'neon' ? 14 : w.id === 'shelf' ? 18 : 22) * S;
      const [l, r] = wallAt(w.y - b.top - hgt);
      const [l2, r2] = wallAt(w.y - b.top);
      if (w.x - ox - half < Math.max(l, l2) + 2 || w.x - ox + half > Math.min(r, r2) - 2) { w.id = ''; continue; }
      if (w.id === 'neon') { x.fillStyle = '#2a2030'; for (const dx of [-32, 30]) x.fillRect(w.x - ox + dx, w.y - oy - hgt - 14, 2, 14); }
      put(w.id, w.x - ox, w.y - oy);
    }
    this.wall = this.wall.filter(w => w.id);
    // Möbel (Los-Bude ohne Theke: die malt `render` über den Verkäufer). Runde 40: statt Kaffeetisch der Spieltisch
    // mit Würfelbecher (src/world/wuerfel.ts), Filz und Holzrand werden hier mitgebacken.
    for (const p of this.items) {
      if (p.id === 'table') this.g.dice.bakeTable(x, p.x - ox, fy);
      else put(p.id, p.x - ox, fy);
    }

    // Lichterketten: je Seite zwei Bögen zwischen Decke und Brett-Ecke
    const ceil = b.top + 14, bl = g.boardLeft, br = g.boardRight;
    const lx0 = iL + ox + 30, rx1 = iR + ox - 30;
    if (bl - lx0 > 60) { this.garlands.push([lx0, ceil + 8, bl - 14, ceil + 4, 26]); this.garlands.push([lx0 + 20, ceil + 40, bl - 20, ceil + 34, 18]); }
    if (rx1 - br > 60) { this.garlands.push([br + 14, ceil + 4, rx1, ceil + 8, 26]); this.garlands.push([br + 20, ceil + 34, rx1 - 20, ceil + 40, 18]); }
    for (const [x0, y0, x1, y1, sag] of this.garlands) {
      x.fillStyle = 'rgba(30,20,40,0.9)';
      for (let t = 0; t <= 1; t += 1 / Math.max(8, (x1 - x0) / 2)) {
        const wx = x0 + (x1 - x0) * t, wy = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
        x.fillRect(Math.round(wx - ox), Math.round(wy - oy), 1, 1);
      }
      // Runde 31: jedes Ende hängt an einer Schnur von der Decke mit Haken (nichts endet in der Luft)
      for (const [ex, ey] of [[x0, y0], [x1, y1]]) {
        const hx = Math.round(ex - ox), hy = Math.round(ey - oy);
        x.fillStyle = 'rgba(30,20,40,0.95)'; x.fillRect(hx, 0, 1, hy);
        x.fillStyle = '#1a1020'; x.fillRect(hx - 1, hy - 1, 3, 3);
        x.fillStyle = '#9a8460'; x.fillRect(hx, hy - 1, 1, 2);
      }
    }
  }

  /** Was je Bild dazukommt: Krümel, Theke, Lose, Lichter, Dampf, Noten. Nach der Halle, vor dem Brett. */
  private gCache: ({ bulbs: HTMLCanvasElement; glow: HTMLCanvasElement; x: number; y: number; key: string } | null)[] = [];
  /** Birnen einer Kette (alpha 1) in `b`, Schein in `gctx` (additiv), Ursprung (ox, oy). */
  private paintGarland(b: CanvasRenderingContext2D, gctx: CanvasRenderingContext2D, k: number, a: number, ox: number, oy: number) {
    const [x0, y0, x1, y1, sag] = this.garlands[k];
    const n = Math.max(3, Math.floor((x1 - x0) / 10));
    for (let i = 1; i < n; i++) {
      const u = i / n, wx = Math.round(x0 + (x1 - x0) * u) - ox, wy = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag) + 1 - oy;
      b.globalAlpha = a;
      b.fillStyle = BULBS[(i + k * 2) % BULBS.length]; b.fillRect(wx - 1, wy, 2, 2);
      b.fillStyle = '#fff6e0'; b.fillRect(wx - 1, wy, 1, 1);
      b.globalAlpha = 1;
      glowPx(gctx, wx, wy + 1, 7, i % 3 === 0 ? 'pink' : 'warm', 0.35 * a);
    }
  }
  private garlandCache(k: number) {
    if (typeof document === 'undefined' || !sheets.light_glow) return null;
    const [x0, y0, x1, y1, sag] = this.garlands[k];
    const key = `${x0}|${y0}|${x1}|${y1}|${sag}|${FX.glow}`;
    const old = this.gCache[k];
    if (old && old.key === key) return old;
    const x = Math.floor(Math.min(x0, x1)) - 10, y = Math.floor(Math.min(y0, y1)) - 10;
    const w = Math.ceil(Math.abs(x1 - x0)) + 20, h = Math.ceil(Math.abs(y1 - y0) + sag) + 22;
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const bulbs = mk(), glow = mk();
    const bc = bulbs.getContext('2d')!, gc = glow.getContext('2d')!;
    bc.imageSmoothingEnabled = false; gc.imageSmoothingEnabled = false;
    this.paintGarland(bc, gc, k, 1, x, y);
    return (this.gCache[k] = { bulbs, glow, x, y, key });
  }

  render(ctx: CanvasRenderingContext2D) {
    if (!this.on || !this.items.length) return;
    const g = this.g, t = g.time, fy = this.fy, s = g.s;
    const lights = g.ambience.lights;
    const ticketsOn = isUnlocked(s, 'rubbel');
    const guests = stubeGuests([ticketsOn, isUnlocked(s, 'doppelt'), (s.upgrades.slotbau || 0) > 0, (s.kern?.count || 0) > 0, isUnlocked(s, 'gluecksrad')]);

    // Lichterketten: ruhige Birnen, nur ganz langsames Atmen (kein Blinken).
    // Leistung (Runde 25): je Kette Birnen und Schein einmal als Bild, je Bild nur 2 Aufrufe statt ~3 je Birne.
    for (const [k, gl] of this.garlands.entries()) {
      const [x0, y0, x1, y1, sag] = gl;
      if (!g.inView((x0 + x1) / 2, y0 + sag, (x1 - x0) / 2 + 20)) continue;
      const a = 0.85 + 0.15 * Math.sin(t * 0.6 + k);
      const c = this.garlandCache(k);
      if (c) {
        ctx.globalAlpha = a; ctx.drawImage(c.bulbs, c.x, c.y);
        const op = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(c.glow, c.x, c.y);
        ctx.globalCompositeOperation = op; ctx.globalAlpha = 1;
      } else this.paintGarland(ctx, ctx, k, a, 0, 0);
      const n = Math.max(3, Math.floor((x1 - x0) / 10));
      for (let i = 3; i < n; i += 3) {
        const u = i / n;
        lights.push([Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag) + 1, 34]);
      }
    }
    // Leuchtschild: sanft
    for (const w of this.wall) if (w.id === 'neon') {
      for (let k = 0; k < 4; k++) glowPx(ctx, w.x - 30 + k * 20, w.y - 14, 18, (['pink', 'moss', 'warm', 'cool'] as const)[k], 0.5 + 0.1 * Math.sin(t * 0.5 + k));
      lights.push([w.x, w.y - 14, 90]);
    }
    // Stehlampe
    const lamp = this.at('floorlamp');
    if (lamp) { glowPx(ctx, lamp.x, fy - 66, 34, 'warm', 0.75); lights.push([lamp.x, fy - 60, 120]); }

    // Los-Bude: Glücks-Krümel hinter der Theke, Lose auf der Theke
    const kiosk = this.at('kiosk');
    if (kiosk) {
      if (ticketsOn) {
        const sh = sheets.krumel_glueck ? 'krumel_glueck' : 'krumel';
        const wave = (t % 14) < 1.6;
        drawSprite(ctx, sh, wave && hasAnim(sh, 'wave') ? 'wave' : 'idle', t * 0.7, kiosk.x + 8, fy - 44, { scale: S });
      }
      drawSprite(ctx, 'stube', 'kiosk_front', 0, kiosk.x, fy - FH * S / 2, { frame: 0, scale: S });
      const n = s.gamble.tickets || 0;
      if (ticketsOn) {
        for (let i = 0; i < Math.min(n, 6); i++) {
          const tx = kiosk.x - 28 + i * 5, ty = fy - 30 - (i % 2) * 2;
          ctx.fillStyle = i % 3 === 0 ? '#ffd36a' : '#f2e6d0'; ctx.fillRect(tx, ty, 5, 4);
          ctx.fillStyle = '#ff4fb4'; ctx.fillRect(tx + 2, ty + 1, 1, 2);
        }
        if (n > 0) {
          ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center';
          ctx.fillStyle = '#7dffd0';
          outlined(ctx, n === 1 ? '1 Los' : `${n} Lose`, kiosk.x, fy - 86 + Math.round(Math.sin(t * 1.5)));
          ctx.textAlign = 'left';
        }
      }
      glowPx(ctx, kiosk.x, fy - 50, 40, 'warm', 0.45);
      lights.push([kiosk.x, fy - 46, 110]);
    }

    // Klavier mit Musikant und Noten
    const piano = this.at('piano');
    if (piano) {
      const pw = STUBE_W.piano * S;
      const sh = sheets.krumel_trommler ? 'krumel_trommler' : 'krumel';
      const side = piano.x > g.boardRight ? 1 : -1;
      drawSprite(ctx, sh, hasAnim(sh, 'hum') ? 'hum' : 'idle', t, piano.x + side * (pw / 2 + 14), fy - 16, { flip: side > 0, scale: S });
      for (let k = 0; k < 3; k++) {
        const p = (t * 0.3 + k / 3) % 1, nx = piano.x + Math.sin(p * 6 + k) * 10 + (k - 1) * 12, ny = fy - 64 - p * 60;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
        ctx.fillStyle = k === 1 ? '#7df0e0' : '#ffd36a';
        const qx = Math.round(nx), qy = Math.round(ny);
        ctx.fillRect(qx, qy, 3, 3); ctx.fillRect(qx + 2, qy - 6, 1, 6); ctx.fillRect(qx + 3, qy - 6, 2, 1);
        ctx.globalAlpha = 1;
      }
      const cx = piano.x - pw / 2 + 8;
      ctx.fillStyle = '#f2e6d0'; ctx.fillRect(cx, fy - 68, 3, 8);
      ctx.fillStyle = '#ffd36a'; ctx.fillRect(cx, fy - 72 + Math.round(Math.sin(t * 2) * 0.5), 3, 3);
      glowPx(ctx, cx + 1, fy - 70, 16, 'warm', 0.6);
      lights.push([cx, fy - 70, 60]);
    }

    // Gäste auf Sofa und Sessel; Katze, wenn der Sessel frei ist
    const sofa = this.at('sofa'), arm = this.at('armchair'), table = this.at('table');
    const seats: [number, number, boolean][] = [];
    if (sofa) { seats.push([sofa.x - 18, fy - 30, false]); seats.push([sofa.x + 18, fy - 30, true]); }
    if (arm) seats.push([arm.x, fy - 32, true]);
    if (sofa) seats.push([sofa.x, fy - 30, false]);
    for (let i = 0; i < Math.min(guests, seats.length); i++) {
      const [sx, sy, flip] = seats[i], sh = sheets[GUEST_SHEETS[i]] ? GUEST_SHEETS[i] : 'krumel';
      const ph = (t * 0.05 + hash(i, 7)) % 1;
      const an = ph < 0.55 ? 'sit' : ph < 0.7 ? 'snack' : ph < 0.85 ? 'hum' : 'sleep';
      drawSprite(ctx, sh, hasAnim(sh, an) ? an : 'sit', t + i, sx, sy, { flip, scale: S });
    }
    if (arm && guests < 3 && hasAnim('cozy', 'cat_sleep')) drawSprite(ctx, 'cozy', 'cat_sleep', t, arm.x, fy - 30, { scale: S });
    // Runde 40: Würfelbecher und Würfel auf dem Spieltisch
    if (table) {
      if (g.inView(table.x, fy - 50, 90)) g.dice.render(ctx, table.x, fy, t);
      lights.push([table.x, fy - 50, 90]);
    }
    // Runde 43b: Jackpot-Topf auf einem Wandbrett über dem Sessel (sonst rechts neben dem Spieltisch)
    if (table && g.dice.on()) {
      const hb = g.boardHall.box();
      g.pot.pos = this.potSpot ?? { x: Math.min(arm ? arm.x : table.x + 70, hb.R - 40), y: fy - 150 };
      g.pot.render(ctx, t);
    } else g.pot.pos = null;
    // Licht der Sitzecke
    if (sofa) lights.push([sofa.x, fy - 28, 90]);
    this.renderResidents(ctx, t, ticketsOn);
    g.race.render(ctx, t);
  }

  /**
   * Runde 26: Stuben-Krümel. Gefundene stehen vor den Möbeln (Lampe, Tisch, Pflanze, Klavier) und machen
   * ruhig ihre Späße; an der Wand hängt eine Tafel mit allen sechs Plätzen (fehlende = „?“).
   */
  private renderResidents(ctx: CanvasRenderingContext2D, t: number, ticketsOn: boolean) {
    this.spots = [];
    if (!ticketsOn) return;
    const g = this.g, fy = this.fy, found = g.s.stubeKr ?? [];
    if (this.fresh && this.freshT < 0) this.freshT = t;
    if (this.freshT >= 0 && t - this.freshT > 90) { this.fresh = ''; this.freshT = -1; }
    // Stellplätze vor den Möbeln (nicht vor Bude/Sofa/Sessel, dort sitzen schon welche)
    const free = this.items.filter(p => p.id === 'floorlamp' || p.id === 'table' || p.id === 'plant' || p.id === 'piano')
      .sort((a, b) => Math.abs(a.x - g.boardRight) - Math.abs(b.x - g.boardRight));
    const xs: number[] = [];
    for (const p of free) xs.push(p.id === 'table' ? p.x - (TABLE_HALF + 4) * S : p.id === 'piano' ? p.x - (p.x > g.boardRight ? 1 : -1) * 18 : p.x);
    const table = this.at('table');
    if (table) { xs.push(table.x + (TABLE_HALF + 4) * S); } // Runde 51: neben dem Tisch, nicht davor (Nahansicht)
    const kiosk = this.at('kiosk');
    if (kiosk) xs.push(kiosk.x - 26);
    let n = 0;
    for (const k of STUBEN_KRUEMEL) {
      if (!found.includes(k.id) || n >= xs.length) continue;
      const x = xs[n++], sh = sheets[k.sheet] ? k.sheet : 'krumel';
      const ph = (t * 0.04 + hash(n, 31)) % 1;
      const an = ph < 0.6 ? 'idle' : ph < 0.72 ? 'wave' : ph < 0.84 ? 'hum' : ph < 0.92 ? 'dance' : 'juggle';
      const y = fy - 16;
      if (!g.inView(x, y, 40)) { this.spots.push({ id: k.id, x, y }); continue; }
      if (k.id === this.fresh) {
        glowPx(ctx, x, y - 4, 30, 'warm', 0.5 + 0.15 * Math.sin(t * 1.2));
        ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd36a';
        outlined(ctx, 'NEU', x, y - 26 + Math.round(Math.sin(t * 1.5)));
        ctx.textAlign = 'left';
      }
      drawSprite(ctx, sh, hasAnim(sh, an) ? an : 'idle', t + n, x, y, { flip: hash(n, 5) < 0.5, scale: S });
      this.spots.push({ id: k.id, x, y });
    }
    // Tafel an der Wand über Tisch/Sessel
    const arm = this.at('armchair');
    if (!table || !arm) return;
    const cx = Math.round((table.x + arm.x) / 2), ty = fy - 118, cw = 16, w = STUBEN_KRUEMEL.length * cw + 8;
    if (!g.inView(cx, ty, w)) return;
    const x0 = cx - w / 2;
    ctx.fillStyle = '#2a1810'; ctx.fillRect(x0 - 2, ty - 2, w + 4, 28);
    ctx.fillStyle = '#5e3a22'; ctx.fillRect(x0, ty, w, 24);
    ctx.fillStyle = '#3a2214'; ctx.fillRect(x0 + 2, ty + 2, w - 4, 20);
    STUBEN_KRUEMEL.forEach((k, j) => {
      const fx = x0 + 4 + j * cw, has = found.includes(k.id);
      ctx.fillStyle = has ? '#4a2c1a' : '#2e1c12'; ctx.fillRect(fx + 1, ty + 4, cw - 2, 16);
      if (has) drawSprite(ctx, sheets[k.sheet] ? k.sheet : 'krumel', 'idle', 0, fx + cw / 2, ty + 12, { frame: 0 });
      else { ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#8a6a5a'; ctx.fillText('?', fx + cw / 2, ty + 16); }
    });
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#f2e6d0';
    outlined(ctx, `Stuben-Krümel ${found.length}/${STUBEN_KRUEMEL.length}`, cx, ty - 6, 1.6, LABEL_NEAR);
    ctx.textAlign = 'left';
  }

  /** Runde 26: Klick auf einen Stuben-Krümel zeigt Name und Wirkung. */
  private resident(x: number, y: number) {
    return this.spots.find(p => Math.abs(x - p.x) <= 12 && Math.abs(y - p.y) <= 18) ?? null;
  }

  /** Klick in der Stube: Los-Bude öffnet die Rubbellose, Klavier die Musik-Box. */
  click(x: number, y: number): boolean {
    const hit = this.hit(x, y);
    if (hit === 'kiosk') { this.g.onScratch?.(); return true; }
    if (hit === 'piano') { this.g.onJukebox?.(); return true; }
    if (hit === 'dice') { this.g.dice.click(x, y); return true; }
    if (hit === 'pot') { this.g.pot.click(); return true; }
    if (hit === 'race') { this.g.race.click(x, y); return true; }
    const r = this.resident(x, y), k = r && STUBE_BY_ID[r.id];
    if (r && k) { this.g.float(r.x, r.y - 26, `${k.name}: ${k.text}`, FC.mult, 8); return true; }
    return false;
  }

  hit(x: number, y: number): 'kiosk' | 'piano' | 'kruemel' | 'dice' | 'pot' | 'race' | null {
    if (!this.on) return null;
    if (this.g.race.hit(x, y)) return 'race';
    if (this.resident(x, y)) return 'kruemel';
    if (this.g.dice.on() && this.g.pot.hit(x, y)) return 'pot';
    if (this.g.dice.ladderHit(x, y)) return 'dice';
    const table = this.at('table');
    if (table && this.g.dice.on() && Math.abs(x - table.x) <= (TABLE_HALF + 1) * S && y <= this.fy + 2 && y >= this.fy - 60) return 'dice';
    for (const p of this.items) {
      if (p.id !== 'kiosk' && p.id !== 'piano') continue;
      if (p.id === 'kiosk' && !isUnlocked(this.g.s, 'rubbel')) continue;
      const w = STUBE_W[p.id] * S;
      if (Math.abs(x - p.x) <= w / 2 + 2 && y <= this.fy + 2 && y >= this.fy - 84) return p.id;
    }
    return null;
  }
}
