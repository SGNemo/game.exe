// Runde 52 (Wunsch der Person): Werkplätze von Steinbruch (ganz links) und Sägewerk (ganz rechts) im Dorf.
// Nur Optik: alles aus Werk-Stufe, Spielzeit und festem Zufall (data/werkplatz.ts), nichts in update(), kein rnd().
// Gezeichnet nur, wenn der Platz im Bild ist (Prop-Schleife in renderEnv), sonst kostet er nichts.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { werkOn } from '../data/werkhof';
import { barrowTrip, h01, HOLZ_LAGER, holzPlan, pingPong, SLICE_W, steinPlan, TREE_GAP, treeState } from '../data/werkplatz';
import { daylight, dayPhase } from './sky';

/** was der Werkplatz vom Dorf braucht */
export interface WerkHost {
  time: number;
  level(id: string): number;
  state: Parameters<typeof werkOn>[0];
  /** Farbtausch je Biom: Gebäude-Stein und Dorfbäume */
  pal(part: 'building' | 'tree'): string | undefined;
}

const VARIANTS = ['', '_b', '_c'];
const worker = (ctx: CanvasRenderingContext2D, anim: string, i: number, t: number, x: number, flip: boolean) => {
  const v = VARIANTS[Math.floor(h01(i, 9) * 3)];
  const job = hasAnim('villager_job', anim + v) ? 'villager_job' : 'villager';
  const a = hasAnim(job, anim + v) ? anim + v : hasAnim(job, anim) ? anim : 'idle' + v;
  drawSprite(ctx, job, a, t + h01(i, 4) * 3, Math.round(x), -6, { flip });
};
const item = (ctx: CanvasRenderingContext2D, anim: string, x: number, o: { flip?: boolean; pal?: string } = {}) =>
  drawSprite(ctx, 'werkplatz', anim, 0, Math.round(x), -16, o);

/** Lampen an, sobald es dämmert (gleiche Schwelle wie die Fenster der Gebäude). */
const lampsLit = (t: number) => 1 - daylight(dayPhase(t)) > 0.25;

/** Steinstaub/Holzspäne bei jedem Schlag: ein paar Pixel steigen auf und vergehen (kein Weiß, kein Blinken). */
function chips(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, seed: number, cols: string[]) {
  const beat = (t * 2 + h01(seed, 3)) % 1; // zwei Schläge je Sekunde, passt zur Hammer-/Axt-Animation (4 Bilder, 8 fps)
  if (beat > 0.6) return;
  ctx.globalAlpha = 0.85 * (1 - beat / 0.6);
  for (let k = 0; k < 4; k++) {
    const dx = Math.round((h01(seed, 10 + k) - 0.5) * 6 + (h01(seed, 20 + k) - 0.5) * beat * 10);
    const dy = Math.round(-beat * (4 + 6 * h01(seed, 30 + k)) + beat * beat * 6);
    ctx.fillStyle = cols[k % cols.length];
    ctx.fillRect(x + dx, y + dy, 1, 1);
  }
  ctx.globalAlpha = 1;
}

export class Werkplatz {
  constructor(private h: WerkHost) {}

  ready() { return hasSheet('werkplatz') && hasSheet('werk_fels'); }

  /**
   * Steinbruch-Platz: `inner` = Welt-x der Kante am Gebäude, der Platz liegt links davon.
   * Wand aus Scheiben (je Stufe eine mehr), Steinhauer an Rohblöcken vor den Nischen, Stapel, Schubkarre, Lore, Laternen.
   */
  drawStein(ctx: CanvasRenderingContext2D, inner: number) {
    const H = this.h, t = H.time, l = H.level('steinbruch'), on = werkOn(H.state, 'steinbruch');
    const plan = steinPlan(l);
    const X = (d: number) => inner - d; // d = Pixel vom Gebäude nach außen
    // Wand
    for (let k = 0; k < plan.slices; k++) drawSprite(ctx, 'werk_fels', 'f' + k, 0, X(SLICE_W * k + SLICE_W / 2), -28);
    drawSprite(ctx, 'werk_fels', 'e' + plan.slices, 0, X(SLICE_W * plan.slices + SLICE_W / 2), -28);
    const lit = on && lampsLit(t);
    // Schienen und Lore (ab Stufe 4): vom Stapel bis zum Ende der Wand
    const r0 = 30, r1 = SLICE_W * plan.slices - 6;
    if (plan.cart) {
      for (let d = r0 - 16; d < r1 + 16; d += 32) item(ctx, 'rail', X(d + 16));
    }
    // Stapel in den Lücken zwischen den Nischen (der erste wächst mit der Stufe)
    item(ctx, 'pile_' + plan.piles, X(39));
    if (plan.piles >= 3 && plan.slices * SLICE_W > 90) item(ctx, 'pile_' + (plan.piles - 1), X(119), { flip: true });
    // Laternen
    for (const d of plan.lamps) item(ctx, lit ? 'lamp_on' : 'lamp_off', X(d), { flip: true });
    if (plan.cart) {
      const c = on ? pingPong(t, 26 + l, 0.3) : { pos: 0.1, dir: 1 };
      const d = r0 + 10 + (r1 - r0 - 20) * c.pos;
      item(ctx, c.dir > 0 && on ? 'cart_empty' : 'cart', X(d));
    }
    // Steinhauer an den Nischen: Rohblock, Hauer rechts davon (zur Mitte des Dorfs), schlägt nach links
    plan.niches.forEach((n, i) => {
      if (i >= plan.hauer) return;
      const bx = X(n);
      item(ctx, 'rough', bx);
      if (on) {
        worker(ctx, 'hammer', i, t, bx + 11, true);
        chips(ctx, Math.round(bx + 3), -9, t + h01(i, 4) * 3, i, ['#cdbb9c', '#8f7c63', '#7a6f9c']);
      } else worker(ctx, 'sit', i, t, bx + 11, true);
    });
    // Schubkarre: holt Blöcke an der hintersten besetzten Nische und bringt sie zum Stapel
    if (plan.barrow) {
      const far = plan.niches[plan.hauer - 1] - 16, d0 = 48;
      const dist = Math.max(8, far - d0);
      const tr = on ? barrowTrip(t + 3.1, dist) : { pos: 0, loaded: false, moving: false };
      const d = d0 + dist * tr.pos, out = tr.moving && !tr.loaded; // nach außen = nach links
      const bx = X(d);
      item(ctx, tr.loaded ? 'barrow' : 'barrow_empty', bx, { flip: !out });
      worker(ctx, tr.moving ? 'walk' : 'idle', 7, t, bx + (out ? 13 : -13), out);
    }
  }

  /**
   * Sägewerk-Platz: `inner` = Welt-x der Kante am Gebäude, der Platz liegt rechts davon.
   * Holzstapel, Sägebock, dann ein Wald (je Stufe ein Baum mehr), in dem gefällt, getragen und neu gepflanzt wird.
   */
  drawHolz(ctx: CanvasRenderingContext2D, inner: number) {
    const H = this.h, t = H.time, l = H.level('saegewerk'), on = werkOn(H.state, 'saegewerk');
    const plan = holzPlan(l), tpal = H.pal('tree');
    const X = (d: number) => inner + d;
    const lit = on && lampsLit(t);
    const pileX = X(14);
    // Bäume (hinten), dann alles davor
    const carriers: [number, number, boolean][] = [];
    for (let i = 0; i < plan.trees; i++) {
      const tx = Math.round(X(HOLZ_LAGER + 8 + i * TREE_GAP + (h01(i, 5) - 0.5) * 4));
      const st = treeState(i, t, tx - pileX, on);
      const v = Math.floor(h01(i, 6) * 3), flip = h01(i, 7) < 0.5;
      if (st.stage === 'tree' || st.stage === 'chop') {
        const shake = st.stage === 'chop' && ((t * 8) | 0) % 4 === 1 ? 1 : 0;
        if (hasAnim('env_tree', 'tree_' + v)) drawSprite(ctx, 'env_tree', 'tree_' + v, t + h01(i) * 7, tx + shake, -24, { flip, pal: tpal });
        else item(ctx, 'sapling_3', tx, { pal: tpal });
      } else if (st.stage === 'log') { item(ctx, 'stump', tx); item(ctx, 'log', tx + 6); }
      else if (st.stage === 'stump') item(ctx, h01(i, 8) < 0.3 ? 'stump_axe' : 'stump', tx);
      else item(ctx, st.stage === 'sap1' ? 'sapling_1' : st.stage === 'sap2' ? 'sapling_2' : 'sapling_3', tx, { pal: tpal, flip });
      if (st.stage === 'chop') {
        worker(ctx, 'chop', 20 + i, t, tx - 9, false);
        chips(ctx, tx - 3, -5, t, 40 + i, ['#d39a66', '#a86e43', '#f2e6d0']);
      }
      if (st.carrier) carriers.push([pileX + 6 + (tx - pileX - 12) * st.carrier.pos, i, st.carrier.loaded]);
    }
    item(ctx, 'logpile_' + plan.piles, pileX);
    if (plan.sawhorse) item(ctx, 'sawhorse', X(30));
    for (const d of plan.lamps) item(ctx, lit ? 'lamp_on' : 'lamp_off', X(d));
    // Träger: leer hin (nach rechts), mit Stamm auf der Schulter zurück
    for (const [x, i, loaded] of carriers) worker(ctx, loaded ? 'carry' : 'walk', 30 + i, t, x, loaded);
    // steht das Werk, sitzt einer am Sägebock
    if (!on && plan.sawhorse) worker(ctx, 'sit', 50, t, X(30) - 12, false);
  }

  /** Laternen-Lichter (Welt-x, y über dem Boden, Radius) für village.lights(). */
  lights(out: [number, number, number][], stein: number | null, holz: number | null) {
    const t = this.h.time;
    if (!lampsLit(t)) return;
    if (stein !== null && werkOn(this.h.state, 'steinbruch')) for (const d of steinPlan(this.h.level('steinbruch')).lamps) out.push([stein - d - 5, -12, 12]);
    if (holz !== null && werkOn(this.h.state, 'saegewerk')) for (const d of holzPlan(this.h.level('saegewerk')).lamps) out.push([holz + d + 5, -12, 12]);
  }
}
