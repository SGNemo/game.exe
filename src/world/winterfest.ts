// Runde 45: Winterfest (game.winter). Baum mit Geschenken und Punsch-Bude auf dem Dorfplatz, Lichterketten an den Dächern,
// Kränze, Mützen, Schnee. Regeln und Zahlen: data/winterfest.ts. Nur mit Grafik: der Bot merkt nichts davon.
import { drawSprite, frameAt, hasAnim, hasSheet, sheets } from '../assets';
import { oreTxt } from '../coins';
import { isNewYear, momentDue, NEWYEAR_SEC, openPackage, openPresent, ORNAMENTS, PACKAGE_AUTO, PRESENT_CAP, PRESENT_EVERY, startBescherung, startSilvester, stepPresents, winterOn, winterYear, type WinterMode, type WinterMoment } from '../data/winterfest';
import { isUnlocked } from '../data/unlocks';
import { fmtLeft } from '../data/villagelife';
import { sfx } from '../sfx';
import { RectBatch } from './batch';
import { GROUND_Y } from './field';
import { fxN } from './fx';
import type { Game } from './game';
import { glow } from './glow';
import { goldArrow } from './marks';
import { Feuerwerk, SHOW_SEC } from './feuerwerk';
import { DAY_LEN, daylight, dayPhase } from './sky';
import type { EnvProp } from './village';
import { topProfile } from './villagefx';

const rnd = Math.random;
const WARM = '255,190,110';
/** Feste, warme Birnchen-Farben (kein Farbwechsel, kein Blinken). */
const BULBS = ['#ffd58a', '#f08a7a', '#ffe9b8', '#8fc8a0', '#ffc070', '#a8b8f0'];
const PAPER = ['#f0787a', '#ffdf8a', '#a4d4f4', '#a6e08c', '#eab0ee', '#fff3dc'];
/** Plätze der zwölf Anhänger im Baum (x zur Mitte, y über dem Boden), so dass früh schon alle Etagen etwas haben. */
export const ORN_AT: [number, number][] = [
  [-7, -29], [9, -41], [2, -55], [-15, -17], [14, -21], [-3, -44], [0, -13], [-12, -38], [19, -12], [4, -30], [-22, -13], [6, -66],
];
/** Plätze der wartenden Geschenke am Fuß des Baums. */
const GIFT_AT = [24, -16, 14];
/** Runde 49: Sack bzw. Silvester-Kiste stehen links vom Baum, die Päckchen liegen davor (Reihenfolge = Auspacken, oben zuerst). */
const SPOT_X = -27;
const PACK_AT: [number, number][] = [[-3, -19], [-24, -10], [7, -10], [-34, -10], [-8, -10]];
/** Kerzen im Baum ab der Bescherung. */
const CANDLES: [number, number][] = [[-18, -20], [17, -20], [-9, -23], [10, -29], [-12, -34], [9, -44], [-6, -48], [3, -59], [-1, -35], [1, -22]];
/** Krümel-Arten mit freiem Kopf: nur sie tragen eine Mütze (die anderen haben schon Helm, Blatt, Docht …). */
export const HAT_KINDS = new Set(['knabber', 'maulwurf', 'sammler', 'dicker', 'spiegel']);

const hash = (n: number) => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };

export function readWinterMode(): WinterMode {
  try { const v = localStorage.getItem('kb-winter'); return v === 'an' || v === 'aus' ? v : 'auto'; } catch { return 'auto'; }
}

/** Oberkante des Kopfs je Bild (x zur Bildmitte, y ab Bild-Oberkante), einmal je Sheet ausgemessen. */
const heads = new Map<string, ([number, number] | null)[]>();
function headTops(sheet: string): ([number, number] | null)[] {
  let out = heads.get(sheet);
  if (out) return out;
  out = [];
  const sh = sheets[sheet];
  try {
    const n = Math.max(0, ...Object.values(sh.animations).flatMap(a => a.frames)) + 1;
    const cv = document.createElement('canvas');
    cv.width = sh.frameW; cv.height = sh.frameH;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    for (let f = 0; f < n; f++) {
      c.clearRect(0, 0, sh.frameW, sh.frameH);
      c.drawImage(sh.img, (f % sh.cols) * sh.frameW, Math.floor(f / sh.cols) * sh.frameH, sh.frameW, sh.frameH, 0, 0, sh.frameW, sh.frameH);
      out.push(headOf(c.getImageData(0, 0, sh.frameW, sh.frameH).data, sh.frameW, sh.frameH));
    }
  } catch { /* nicht messbar: keine Mütze */ }
  heads.set(sheet, out);
  return out;
}
/** Erste Zeile von oben mit mindestens 4 zusammenhängenden Pixeln nahe der Mitte (kleine z, Noten und Werkzeuge zählen nicht). */
export function headOf(d: ArrayLike<number>, w: number, h: number): [number, number] | null {
  for (let y = 0; y < h; y++) {
    let run = 0;
    for (let x = 0; x <= w; x++) {
      if (x < w && d[(y * w + x) * 4 + 3] > 100) { run++; continue; }
      const mid = x - run / 2 - w / 2;
      if (run >= 4 && Math.abs(mid) <= 3) return [Math.round(mid), y];
      run = 0;
    }
  }
  return null;
}

export class Winterfest {
  mode: WinterMode = readWinterMode();
  private chk = 0;
  private cached = false;
  private batch = new RectBatch();
  private garlands = new Map<string, HTMLCanvasElement | null>();
  /** eben aufgehängter Anhänger (klingt sanft aus) */
  private fresh = { orn: -1, t: 0 };
  /** Runde 49: Bescherung und Silvester */
  readonly show = new Feuerwerk();
  private fake: string | null = null;
  private packT = PACKAGE_AUTO;
  private said: WinterMoment | null = null;
  private shownNight = -1;

  constructor(private g: Game) {}

  setMode(m: WinterMode) {
    this.mode = m; this.chk = 0;
    try { localStorage.setItem('kb-winter', m); } catch { /* egal */ }
  }

  /** Läuft das Winterfest? (ohne Grafik nie; Ansicht zum Testen: ?winterfest=1 bzw. 0) */
  get on(): boolean {
    if (this.g.headless || typeof document === 'undefined') return false;
    if (this.chk <= 0) {
      this.chk = 10;
      const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('winterfest') : null;
      this.fake = q === 'heiligabend' || q === 'silvester' ? q : null;
      this.cached = q === '1' || this.fake !== null || (q !== '0' && winterOn(this.mode, new Date()));
    }
    return this.cached;
  }

  /** Heutiges Datum (zum Testen: ?winterfest=heiligabend bzw. silvester). */
  private today(): Date {
    const d = new Date();
    return this.fake ? new Date(d.getFullYear(), 11, this.fake === 'silvester' ? 31 : 24, 18) : d;
  }
  /** Sack oder Kiste neben dem Baum (erst wenn die Päckchen der Bescherung ausgepackt sind). */
  private get due(): WinterMoment | null { return this.g.s.winter.p > 0 ? null : momentDue(this.g.s.winter, this.today()); }
  /** Sekunden, bis die Nacht lang genug für ein ganzes Feuerwerk ist (0 = jetzt). */
  private get nightIn(): number {
    const p = dayPhase(this.g.time), left = ((0.42 - p + 1) % 1) * DAY_LEN;
    return daylight(p) === 0 && left >= SHOW_SEC ? 0 : ((0.965 - p + 1) % 1) * DAY_LEN;
  }

  private get tree(): EnvProp | undefined { return this.on ? this.g.envProps.find(p => p.kind === 'winterbaum') : undefined; }
  /** Mitte des Baums (Festplatz beim Punschabend). */
  get treeX(): number | null { return this.tree?.x ?? null; }
  private get full() { return this.g.s.winter.n >= ORNAMENTS.length; }

  update(dt: number) {
    this.chk -= dt;
    if (!this.on) return;
    this.fresh.t = Math.max(0, this.fresh.t - dt);
    const g = this.g, w = g.s.winter;
    if (!isUnlocked(g.s, 'dorf') || !this.tree) return;
    const now = this.today(), y = winterYear(now);
    if (w.y !== y) {
      w.y = y;
      g.rewards.toast({ text: 'Winterfest im Dorf!', sub: 'neben dem Schacht steht ein Baum · ab und zu liegt ein Geschenk darunter', color: '#ffb0a0' });
    }
    if (stepPresents(w, dt) && w.w === 1) g.rewards.toast({ text: 'Ein Geschenk liegt unter dem Baum', sub: 'anklicken zum Auspacken · es wartet auf dich', color: '#ffdf8a', quiet: w.o > 0 });
    this.moments(dt, now);
  }

  // ---------------- Runde 49: Bescherung und Silvester ----------------
  private moments(dt: number, now: Date) {
    const g = this.g, w = g.s.winter, due = this.due;
    if (due && due !== this.said) {
      this.said = due;
      g.rewards.toast(due === 'bescherung'
        ? { text: 'Heute ist Bescherung!', sub: 'am Winterfest-Baum steht ein Sack · anklicken, wann du magst', color: '#ffcf8a' }
        : { text: 'Silvester im Dorf!', sub: 'neben dem Baum steht eine Kiste mit Raketen · anklicken, wann du magst', color: '#a8b8f0' });
    }
    if (w.p > 0) {
      this.packT -= dt;
      if (this.packT <= 0) this.unpack();
    }
    if (this.show.on) {
      if (this.show.update(dt)) g.rewards.toast({ text: `Frohes neues Jahr ${winterYear(now) + 1}!`, sub: 'wünscht dir das ganze Dorf', color: '#ffdf8a' });
      return;
    }
    if (this.nightIn > 0) return;
    // An Silvester und Neujahr jede Nacht, sonst einmal, wenn man die Kiste geöffnet hat
    const night = Math.floor((g.time + DAY_LEN / 2) / DAY_LEN);
    if (!w.r && (!isNewYear(now) || night === this.shownNight)) return;
    this.shownNight = night;
    if (w.r) { w.r = 0; g.village.life.winterMoment('silvester'); }
    this.show.start(this.tree!.x, winterYear(now) + 1, () => this.inView());
  }

  /** Sieht man das Dorf gerade? (nur dann klingt das Feuerwerk) */
  private inView(): boolean {
    const v = this.g.view, x = this.treeX ?? 0;
    return v.y0 < GROUND_Y - 60 && v.x0 < x + 120 && v.x1 > x - 120;
  }

  private burst(x: number, n: number) {
    const parts = this.g.village.parts;
    for (let k = 0; k < fxN(n); k++) parts.push({ x, y: -10, vx: (rnd() - 0.5) * 70, vy: -30 - rnd() * 45, life: 1.6, max: 1.6, kind: 'confetti', c: PAPER[k % PAPER.length] });
  }
  private joy(x: number) {
    for (const v of this.g.village.villagers) if (Math.abs(v.x - x) < 60 && !v.asleep && v.inside <= 0) this.g.village.life.cheer(v);
  }

  private unpack() {
    const g = this.g, w = g.s.winter, i = PACK_AT.length - w.p, p = openPackage(w);
    this.packT = PACKAGE_AUTO;
    if (!p) return;
    const x = (this.treeX ?? 0) + PACK_AT[i][0], v = Math.max(1, g.s.oreRate) * p.sec;
    g.addOre(v, x, GROUND_Y - 14, true);
    g.float(x, GROUND_Y - 30, p.text, '#ffdf8a', 11);
    this.burst(x, 22); this.joy(x);
    if (this.inView()) sfx('win');
    if (p.last) g.rewards.toast({ text: 'Alles ausgepackt!', sub: 'der Holzzug fährt jetzt um den Baum', color: '#ffcf8a' });
    g.emit('stats');
  }

  private spotAt(x: number, y: number): boolean {
    const tr = this.tree;
    return !!tr && this.due !== null && Math.abs(x - tr.x - SPOT_X) <= 12 && y > GROUND_Y - 26 && y < GROUND_Y + 3;
  }
  private packAt(x: number, y: number): boolean {
    const tr = this.tree, n = this.g.s.winter.p;
    if (!tr || n <= 0) return false;
    return PACK_AT.slice(PACK_AT.length - n).some(([px, py]) => Math.abs(x - tr.x - px) <= 7 && y > GROUND_Y + py - 6 && y < GROUND_Y + py + 12);
  }
  private startMoment() {
    const g = this.g, w = g.s.winter, now = this.today(), x = this.treeX! + SPOT_X;
    if (startBescherung(w, now)) {
      this.packT = PACKAGE_AUTO + 4;
      g.village.life.winterMoment('bescherung');
    } else if (startSilvester(w, now)) {
      const v = Math.max(1, g.s.oreRate) * NEWYEAR_SEC, wait = this.nightIn;
      g.addOre(v, x, GROUND_Y - 14, true);
      g.float(x, GROUND_Y - 30, `Viel Glück! +${oreTxt(v)}`, '#ffdf8a', 11);
      g.rewards.toast({ text: 'Die Raketen stehen bereit!', sub: wait > 0 ? `das Feuerwerk beginnt, sobald es dunkel ist (in ${fmtLeft(wait)})` : 'schau in den Himmel über dem Dorf', color: '#a8b8f0' });
      this.burst(x, 26); this.joy(x); sfx('win');
    }
    g.emit('stats');
  }

  // ---------------- Klick ----------------
  /** Nummer des Geschenks unter dem Punkt (Welt-Koordinaten) oder -1. */
  giftAt(x: number, y: number): number {
    const tr = this.tree, n = this.g.s.winter.w;
    if (!tr || n <= 0 || y < GROUND_Y - 15 || y > GROUND_Y + 3) return -1;
    for (let i = n - 1; i >= 0; i--) if (Math.abs(x - (tr.x + GIFT_AT[i])) <= 7) return i;
    return -1;
  }

  click(x: number, y: number): boolean {
    if (this.spotAt(x, y)) { this.startMoment(); return true; }
    if (this.packAt(x, y)) { this.unpack(); return true; }
    const i = this.giftAt(x, y);
    return i >= 0 && this.takeGift(i);
  }
  /** Geschenk Nummer i am Baum auspacken. */
  takeGift(i: number): boolean {
    if (!this.tree || this.g.s.winter.w <= 0) return false;
    const g = this.g, w = g.s.winter, tr = this.tree, gx = tr.x + GIFT_AT[i], p = openPresent(w);
    if (!p) return false;
    if (p.orn >= 0) {
      const v = Math.max(1, g.s.oreRate) * p.sec;
      g.addOre(v, gx, GROUND_Y - 14, true);
      g.rewards.toast({ text: `Für den Baum: ${p.text}!`, sub: `+${oreTxt(v)} · ${w.n} von ${ORNAMENTS.length} Anhängern`, color: '#ffdf8a' });
      g.float(gx, GROUND_Y - 26, `+${oreTxt(v)}`, '#ffdf8a', 11);
      this.fresh = { orn: p.orn, t: 6 };
      if (this.full) g.rewards.toast({ text: 'Der Baum ist fertig geschmückt!', sub: 'jetzt leuchtet der Stern auf der Spitze', color: '#ffdf8a' });
    } else g.float(gx, GROUND_Y - 26, p.text, '#ffdf8a', 11);
    sfx('win');
    const parts = g.village.parts;
    for (let k = 0; k < fxN(26); k++) parts.push({ x: gx, y: -8, vx: (rnd() - 0.5) * 70, vy: -30 - rnd() * 45, life: 1.6, max: 1.6, kind: 'confetti', c: PAPER[k % PAPER.length] });
    // wer gerade in der Nähe ist, freut sich mit
    for (const v of g.village.villagers) if (Math.abs(v.x - tr.x) < 60 && !v.asleep && v.inside <= 0) g.village.life.cheer(v);
    g.emit('stats');
    return true;
  }

  info(kind: string): { title: string; lines: string[]; timer?: { text: string; frac: number } } {
    if (kind === 'winterstand') return { title: 'Punsch-Bude', lines: ['Heißer Punsch, Lebkuchen und kandierte Äpfel.', 'In der Winterfest-Zeit ist hier jedes zweite Dorffest ein Punschabend.'] };
    const w = this.g.s.winter, lines = [`${w.n} von ${ORNAMENTS.length} Anhängern hängen am Baum.`];
    if (w.w > 0) lines.push(w.w === 1 ? 'Ein Geschenk wartet: anklicken!' : `${w.w} Geschenke warten: anklicken!`);
    const due = this.due;
    if (due === 'bescherung') lines.push('Der Sack steht bereit: anklicken für die Bescherung. Das geht bis zum 6. Januar.');
    else if (due === 'silvester') lines.push('Die Raketen-Kiste steht bereit: anklicken. Das geht bis zum 6. Januar.');
    else if (w.r) lines.push(`Das Feuerwerk beginnt in ${fmtLeft(this.nightIn)}, wenn es dunkel ist.`);
    lines.push('Geschenke verfallen nie. Der Schmuck bleibt für das nächste Jahr aufgehoben.');
    return { title: 'Winterfest-Baum', lines, timer: w.w < PRESENT_CAP ? { text: `Nächstes Geschenk in ${fmtLeft(w.t)}`, frac: 1 - Math.min(1, w.t / PRESENT_EVERY) } : undefined };
  }

  // ---------------- Zeichnen (ctx auf Bodenhöhe) ----------------
  drawProp(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const t = this.g.time, x = Math.round(p.x);
    if (p.kind === 'winterstand') {
      drawSprite(ctx, 'winter_stand', 'stand', 0, x, -16);
      if (this.g.s.winter.v > 0 && hasSheet('winter_moment')) drawSprite(ctx, 'winter_moment', 'schwein', 0, x + 28, -14); // Glücksschwein seit Silvester
      // Dampf über dem Punsch-Kessel
      for (let k = 0; k < 3; k++) {
        const q = (t * 0.32 + k / 3) % 1;
        ctx.fillStyle = `rgba(236,220,232,${(0.34 * Math.min(1, q * 5) * (1 - q)).toFixed(3)})`;
        ctx.fillRect(x - 11 + Math.round(Math.sin(q * 6 + k * 2) * 1.5), -16 - Math.round(q * 9), 2, 1);
      }
      return;
    }
    const w = this.g.s.winter;
    const own = hasSheet('winter_moment'), train = own && w.b > 0 && w.p === 0;
    if (train) this.drawTrain(ctx, x, t, false);
    drawSprite(ctx, 'winter_tree', 'tree', 0, x, -40);
    for (let i = 0; i < Math.min(w.n, ORN_AT.length); i++) {
      const [dx, dy] = ORN_AT[i], hop = this.fresh.orn === i && this.fresh.t > 0 ? Math.round(Math.sin(t * 5) * Math.min(1, this.fresh.t / 3)) : 0;
      drawSprite(ctx, 'winter', 'orn_' + i, 0, x + dx + hop, dy - 4);
    }
    drawSprite(ctx, 'winter', this.full ? 'star' : 'star_dim', 0, x, -77);
    for (let i = 0; i < w.w; i++) drawSprite(ctx, 'winter', 'gift_' + ((w.o + i) % 4), 0, x + GIFT_AT[i], -10); // liegt auf dem Schnee
    if (w.b > 0) for (const [dx, dy] of CANDLES) {
      ctx.fillStyle = '#120c1c'; ctx.fillRect(x + dx - 1, dy, 3, 4);
      ctx.fillStyle = '#fff3dc'; ctx.fillRect(x + dx, dy, 1, 3);
      ctx.fillStyle = '#ffb050'; ctx.fillRect(x + dx, dy - 2, 1, 2);
    }
    if (own) {
      for (let i = PACK_AT.length - w.p; i < PACK_AT.length; i++) drawSprite(ctx, 'winter', 'gift_' + (i % 4), 0, x + PACK_AT[i][0], PACK_AT[i][1]);
      if (train) this.drawTrain(ctx, x, t, true);
      if (w.p > 0 || this.due) return;
    }
    if (w.w > 0) goldArrow(ctx, x + GIFT_AT[0], -24 + Math.round(Math.sin(t * 2)), 1);
  }

  /** Holzzug aus der Bescherung: fährt gemächlich vor und hinter dem Baum im Kreis. */
  private drawTrain(ctx: CanvasRenderingContext2D, x: number, t: number, front: boolean) {
    for (let k = 0; k < 3; k++) {
      const a = t * 0.32 - k * 0.36, s = Math.sin(a);
      if ((s > 0) !== front) continue;
      drawSprite(ctx, 'winter_moment', k ? 'wagen_' + (k - 1) : 'lok', 0, x + Math.round(Math.cos(a) * 31), -14 + Math.round(s * 2), { flip: front });
    }
  }

  /** Schneehäufchen am Wegrand (hinter den Gebäuden). */
  renderGround(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    if (!this.on || !hasSheet('winter')) return;
    this.show.render(ctx); // hinter den Häusern
    const f = this.g.field;
    for (let k = Math.floor(x0 / 23) - 1; k * 23 < x1 + 16; k++) {
      const h = hash(k), x = k * 23 + Math.round(hash(k + 500) * 12);
      if (h > 0.7 || (x > f.shaftX0 - 10 && x < f.shaftX1 + 10)) continue;
      drawSprite(ctx, 'winter', 'drift_' + Math.floor(h * 4.2), 0, x, -8, { flip: hash(k + 90) < 0.5 });
    }
  }

  /** Lichterketten an den Dächern, Kränze an den Türen, Schleifen an den Laternen (vor den Gebäuden). */
  renderDecor(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    if (!this.on || !hasSheet('winter')) return;
    const tr = this.tree, due = this.due;
    if (tr && due && hasSheet('winter_moment')) { // vor Bude und Baum
      const x = Math.round(tr.x) + SPOT_X;
      drawSprite(ctx, 'winter_moment', due === 'bescherung' ? 'sack' : 'kiste', 0, x, -13);
      goldArrow(ctx, x, -32 + Math.round(Math.sin(this.g.time * 2)), 1);
    }
    for (const p of this.g.envProps) {
      if (p.x < x0 - 34 || p.x > x1 + 34) continue;
      if (p.kind.startsWith('house_')) {
        const st = p.kind.slice(-1), cv = this.garland('house_parts2', 'house_roof_' + st, true, p.n ?? 0), top = -32 - 16 * (p.floors ?? 0);
        if (cv) ctx.drawImage(cv, Math.round(p.x - cv.width / 2), top);
        if (hasAnim('house_parts2', 'house_base_' + st)) drawSprite(ctx, 'winter', 'wreath', 0, p.x + (st === 'e' || st === 'h' ? 0 : 6), -11);
      } else if (p.kind === 'lamp') drawSprite(ctx, 'winter', 'bow', 0, p.x, -19);
      else if (ROOFED.has(p.kind) && hasAnim('env_grand', p.kind)) {
        const [sh, anim, mid] = this.g.village.bauBild(p) ?? ['env_grand', p.kind, -28]; // Runde 52b: Bild-Stufe
        const cv = this.garland(sh, anim, false, 0);
        if (cv) ctx.drawImage(cv, Math.round(p.x - cv.width / 2), mid * 2);
      }
    }
  }

  /** Kette als fertiges Bild: Häuser als Tannengirlande unter der Traufe, Gebäude als Birnchen entlang der Dachkante. */
  private garland(sheet: string, anim: string, eave: boolean, n: number): HTMLCanvasElement | null {
    const key = `${sheet}|${anim}|${n % 3}`;
    const got = this.garlands.get(key);
    if (got !== undefined) return got;
    let cv: HTMLCanvasElement | null = null;
    const prof = topProfile(sheet, anim), sh = sheets[sheet];
    if (prof && sh) {
      cv = document.createElement('canvas');
      cv.width = sh.frameW; cv.height = sh.frameH + 6;
      const c = cv.getContext('2d')!;
      const px = (col: string, x: number, y: number) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
      const a = prof.findIndex(v => v >= 0), b = prof.length - 1 - [...prof].reverse().findIndex(v => v >= 0);
      if (eave) {
        const w = b - a - 1, swags = w > 20 ? 3 : 2;
        for (let i = 1; i < w; i++) {
          const q = (i / w * swags) % 1, y = sh.frameH - 1 + Math.round(Math.sin(q * Math.PI) * 2);
          px('#120c1c', a + i, y + 1);
          px(i % 3 ? '#2a5f5c' : '#3f8a7a', a + i, y);
          if (i % 3 === 1) px(BULBS[(Math.floor(i / 3) + n) % BULBS.length], a + i, y + 1);
        }
      } else {
        for (let i = a + 2, k = 0; i < b - 1; i += 4, k++) {
          const l = prof[i - 1], r = prof[i + 1];
          if (prof[i] < 0 || Math.abs(l - prof[i]) > 2 || Math.abs(r - prof[i]) > 2) continue;
          px('#120c1c', i, prof[i] + 2); px(BULBS[k % BULBS.length], i, prof[i] + 3);
        }
      }
    }
    this.garlands.set(key, cv);
    return cv;
  }

  /** Mütze auf einen Kopf setzen. (x, y) = Mitte des Körper-Bilds, wie bei drawSprite. */
  hat(ctx: CanvasRenderingContext2D, sheet: string, anim: string, time: number, x: number, y: number, flip: boolean, n: number, small = false) {
    const sh = sheets[sheet], a = sh?.animations[anim];
    if (!a || !hasSheet('winter')) return;
    const h = headTops(sheet)[a.frames[frameAt(time, a.fps, a.frames.length)]];
    if (!h) return;
    const k = Math.floor(hash(n * 3.7 + 11) * 4);
    // Fellrand sitzt auf der Stirn: Unterkante der Mütze (Bildmitte + 7) zwei Pixel unter der Kopf-Oberkante
    drawSprite(ctx, 'winter', (small ? 'cap_' : 'hat_') + k, 0, x + (flip ? -h[0] : h[0]), y - sh.frameH / 2 + h[1] + (small ? 2 : 3) - 7, { flip, smooth: !small });
  }

  /** Ruhig fallende Flocken über dem Dorf (nur aus der Zeit berechnet), wenn es nicht ohnehin schneit oder regnet. */
  renderFlakes(ctx: CanvasRenderingContext2D) {
    const g = this.g, wx = g.weather, v = g.view, t = g.time;
    if (!this.on || v.y0 > GROUND_Y || (wx.id !== 'klar' && wx.id !== 'nebel' && wx.id !== 'sterne' && wx.k > 0.4)) return;
    const H = 230, W = 120;
    for (let cx = Math.floor((v.x0 - 30) / W); cx * W < v.x1 + 30; cx++) for (let i = 0; i < 13; i++) {
      const s = cx * 31 + i * 7.3, near = hash(s + 3) > 0.7;
      const q = (hash(s) + t * (near ? 0.052 : 0.034)) % 1;
      const x = Math.round(cx * W + hash(s + 1) * W + Math.sin(t * 0.5 + s) * 7), y = Math.round(GROUND_Y - H + q * H);
      if (y < v.y0 - 2 || y > v.y1) continue;
      const a = Math.min(1, q * 6, (1 - q) * 12);
      this.batch.add(`rgba(214,222,250,${(Math.ceil(a * 4) / 4 * (near ? 0.6 : 0.36)).toFixed(2)})`, x, y, 1, 1);
      if (near) this.batch.add(`rgba(214,222,250,${(Math.ceil(a * 4) / 4 * 0.3).toFixed(2)})`, x + 1, y, 1, 1);
    }
    this.batch.flush(ctx);
  }

  /** Farbiges Licht über der Dunkelheit (aus ambience.renderLight, Welt-Koordinaten): langsam atmend. */
  light(d: CanvasRenderingContext2D, night: number, vis: (x: number, y: number, r: number) => boolean) {
    const tr = this.tree, t = this.g.time;
    if (!tr) return;
    const br = 0.94 + 0.06 * Math.sin(t * 0.7), y = GROUND_Y;
    if (vis(tr.x, y - 36, 70)) {
      glow(d, tr.x, y - 34, 62, WARM, (0.06 + 0.13 * night) * br);
      // Kerzen im Baum: je Anhänger ein kleiner Lichtpunkt mehr
      for (let i = 0; i < 6; i++) glow(d, tr.x + ORN_AT[i][0] + 4, y + ORN_AT[i][1] - 5, 7, WARM, (0.1 + 0.2 * night) * (0.85 + 0.15 * Math.sin(t * 0.8 + i * 2)));
      if (this.full) glow(d, tr.x, y - 75, 24, '255,220,140', (0.2 + 0.25 * night) * br);
    }
    for (const [x, by, r, c, a] of this.show.glows()) if (vis(x, y + by, r)) glow(d, x, y + by, r, c, a);
    if (this.g.s.winter.b > 0) for (const [dx, dy] of CANDLES) glow(d, tr.x + dx, y + dy - 1, 6, WARM, 0.12 + 0.22 * night);
    if (night > 0.2) for (const p of this.g.envProps) {
      if (p.kind === 'winterstand' && vis(p.x, y - 14, 40)) glow(d, p.x, y - 14, 34, WARM, 0.26 * night);
      else if (p.kind.startsWith('house_') && vis(p.x, y - 20, 24)) glow(d, p.x, y - 15 - 16 * (p.floors ?? 0), 19, WARM, 0.12 * night * br);
    }
  }

  /** Lichtinseln in der Dunkelheit (relativ zum Boden). */
  lights(out: [number, number, number][]) {
    if (!this.on) return;
    for (const [x, y, r] of this.show.glows()) out.push([x, y, Math.round(r)]);
    for (const p of this.g.envProps) {
      if (p.kind === 'winterbaum') out.push([p.x, -20, 34], [p.x, -50, 24], [p.x, -74, this.full ? 16 : 8]);
      else if (p.kind === 'winterstand') out.push([p.x, -14, 26]);
    }
  }
}

/** Gebäude mit Dach, das eine Lichterkette trägt (Sheet env_grand). */
const ROOFED = new Set(['tavern', 'smithy', 'stall', 'library', 'storehouse', 'bakery', 'bank', 'cardshop', 'townhall', 'steinbruch', 'saegewerk']);
