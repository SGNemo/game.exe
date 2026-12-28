// Gemütliche Atmosphäre (Runde 9): warmes, farbiges Licht über der Dunkelheit, Farbstimmung je Zone und
// Tageszeit, Lichtstrahlen in den Schacht mit Staub darin, Umgebungs-Geräusche, Übergang Dorf -> Untergrund
// (Grasüberhang, Wurzeln, Steinchen), Tiefen-Schilder und kleine Rastplätze der Krümel im Stollen.
// Reine Optik und Ton: ändert nichts am Spiel.
import { FUNCTION_BUILDINGS } from '../data/places';
import { StripCache } from './stripcache';
import type { Game } from './game';
import { BLOCK, GROUND_Y } from './field';
import { dayPhase, daylight, twilight } from './sky';
import { glow, glowCone, glowMany, glowPx, glowSink } from './glow';
import { FX } from './fx';
import { drawSprite, hasAnim } from '../assets';
import type { AmbMix } from '../ambsound';
import { traumLicht, traumSchein } from './traumwelt';
import { weltArt } from '../data/weltfx';

// Ton-Teil erst beim Spielen laden (braucht den Browser; Tests und Bot laufen ohne)
let snd: typeof import('../ambsound') | null = null;
let sndLoading = false;
let mus: typeof import('../music') | null = null;
let musLoading = false;
/** Musik-Teil (Runde 10): Ort an die Musik melden, damit sie zu Höhle, Biom, Tageszeit und Wetter passt */
function music(): typeof import('../music') | null {
  if (!mus && !musLoading && typeof window !== 'undefined') { musLoading = true; void import('../music').then(m => { mus = m; }, () => {}); }
  return mus;
}
function sound(): typeof import('../ambsound') | null {
  if (!snd && !sndLoading && typeof window !== 'undefined') { sndLoading = true; void import('../ambsound').then(m => { snd = m; }, () => {}); }
  return snd;
}
import type { Biome } from './scenery';

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (s: string): RGB => s.split(',').map(Number) as RGB;
/** Fester Zufall 0..1 je Ort (gleiche Stelle = gleiches Ergebnis, kein Flackern). */
export function h3(a: number, b: number, c = 0): number {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

// Farbe der Dunkelheit (die Ebene über der Welt). Grundton wie bisher: tiefes Lila.
const DARK_BASE: RGB = [9, 4, 22];
const SURF_DAY: RGB = [26, 12, 22], SURF_DUSK: RGB = [44, 14, 30], SURF_NIGHT: RGB = [8, 8, 34];

/** Warmes Licht: Fackel, Lampe, Lagerfeuer, Fenster. */
const WARM = '255,150,70', WARM_CORE = '255,206,130', WINDOW = '255,186,110', MOON = '150,170,255';

/** Art eines Rastplatzes und ob er leuchtet (Licht-Radius in Welt-Pixeln). */
export const REST_KINDS: { id: string; light: number; hang?: boolean; w: number; deep?: number }[] = [
  { id: 'candle_jar', light: 26, w: 4 },
  { id: 'mug_steam', light: 0, w: 3 },
  { id: 'lantern_hang', light: 34, hang: true, w: 2 },
  { id: 'crate', light: 0, w: 2 },
  { id: 'firefly_jar', light: 22, w: 2 },
  { id: 'cat_sleep', light: 0, w: 1 },
  { id: 'mushroom_lamp', light: 24, w: 2, deep: 30 },
];
const REST_W = REST_KINDS.reduce((s, k) => s + k.w, 0);
/** Ungefähr jede wievielte freie Bodenzelle einen Rastplatz bekommt. */
export const REST_EVERY = 26;

/**
 * Rastplatz an dieser Zelle? Rein und getestet: nur freie Zellen mit festem Boden (bzw. Decke für Laternen),
 * nie in der obersten Reihe (Schacht-Eingang), fest je Ort und Tiefe.
 */
export function restAt(x: number, y: number, depth: number, free: (x: number, y: number) => boolean, rows: number): string | null {
  if (y < 1 || !free(x, y)) return null;
  const r = h3(x, depth, 7);
  if (r * REST_EVERY >= 1) return null;
  let pick = h3(x, depth, 11) * REST_W;
  let kind = REST_KINDS[0];
  for (const k of REST_KINDS) { if ((pick -= k.w) < 0) { kind = k; break; } }
  if (kind.deep && depth < kind.deep) kind = REST_KINDS[0];
  if (kind.hang) return y > 0 && !free(x, y - 1) ? kind.id : null;
  const floor = y >= rows - 1 || !free(x, y + 1);
  return floor ? kind.id : null;
}

/** Meter, an denen ein Holzschild hängt (alle 5 m). */
export function signRows(rows: number, rowDepth: (y: number) => number): [number, number][] {
  const out: [number, number][] = [];
  for (let y = 0; y < rows; y++) {
    const d = rowDepth(y);
    if (d > 0 && d % 5 === 0 && (y === 0 || rowDepth(y - 1) !== d)) out.push([y, d]);
  }
  return out;
}

// 3x5-Pixel-Ziffern für die Schilder
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];

/** Runde 16: Höhlen mit Kristall-Klingeln, Wasser-Plätschern und hohlem Atem (Stärke 0..1). */
const CHIME_CAVES: Record<string, number> = {
  hardstone: 1, eis: 0.9, jade: 0.7, riss: 0.8, stern: 0.9, leere: 0.5, jenseits: 0.8, schatz: 0.6, koralle: 0.5, herz: 0.4,
};
const WATER_CAVES: Record<string, number> = { see: 1, koralle: 0.8, stone: 0.45, moos: 0.35, tropf: 0.45 };
const HOLLOW_CAVES: Record<string, number> = { halle: 1, geist: 0.9, leere: 0.8, jenseits: 0.6, obsidian: 0.4 };

/** Runde 27: Umgebung der Spielstube (warm, Kamin, leises Gemurmel) und des Tiergarten-Gebiets (gemütliche Nacht). */
export const HALL_MIX: AmbMix = { wind: 0, crickets: 0, birds: 0, fire: 0.9, drip: 0.15, hum: 0.35, lava: 0, rain: 0, murmur: 1 };
export const PARK_MIX: AmbMix = { wind: 0.35, crickets: 1, birds: 0, fire: 0, drip: 0, hum: 0, lava: 0, rain: 0, water: 0.7, owl: 0.8, frogs: 0.8 };
/**
 * Runde 48: eigene Umgebung je Welt nach dem Weltenbruch (nur unter der Erde, weich dazugemischt mit WELT_AMB).
 * Amethyst = Klangschalen und Kristall-Glöckchen, Gold = warme Schatzkammer, Türkis = Wasser, Rosen = Garten bei Nacht, Glut = Glimmen.
 */
export const WELT_MIX: Record<string, Partial<AmbMix>> = {
  amethyst: { glass: 1, chime: 0.45, hollow: 0.35 },
  gold: { glass: 0.45, chime: 0.3, fire: 0.35 },
  tuerkis: { water: 0.8, drip: 0.7 },
  rosen: { crickets: 0.45, water: 0.25, owl: 0.2 },
  glut: { fire: 0.6, lava: 0.45, hollow: 0.3 },
};
/** So stark legt sich die Welt über den Ort (Rest bleibt die Höhle). */
export const WELT_AMB = 0.55;
/** Runde 48: Winterfest im Dorf: ganz leise Schellen in der Ferne. */
export const WINTER_JINGLE = 0.7;
/** Gleich wie `AMB_KEYS` in ambsound.ts (Test prüft das); hier eigene Liste, damit ambience.ts den Ton nicht lädt. */
export const MIX_KEYS = ['wind', 'crickets', 'birds', 'fire', 'drip', 'hum', 'lava', 'rain', 'chime', 'water', 'hollow', 'tick', 'owl', 'smith', 'mill', 'bell', 'murmur', 'frogs', 'glass', 'jingle'] as const;
/** Überblend-Tempo (je Sekunde): ganz drin nach gut 1,5 s. */
export const PLACE_FADE = 0.7;
/** Zwei Mischungen weich mischen (k = 0: a, 1: b), auch die optionalen Klänge. */
const AMB_ZERO: AmbMix = { wind: 0, crickets: 0, birds: 0, fire: 0, drip: 0, hum: 0, lava: 0, rain: 0 };
/** Runde 48: je Klang das Lautere von beiden (die Welt legt sich drüber, nimmt der Höhle aber nichts weg). */
export function maxMix(a: AmbMix, b: AmbMix): AmbMix {
  const out = {} as Record<string, number>;
  for (const key of MIX_KEYS) out[key] = Math.max(a[key] ?? 0, b[key] ?? 0);
  return out as unknown as AmbMix;
}
export function blendMix(a: AmbMix, b: AmbMix, k: number): AmbMix {
  const out = {} as Record<string, number>;
  for (const key of MIX_KEYS) out[key] = (a[key] ?? 0) * (1 - k) + (b[key] ?? 0) * k;
  return out as unknown as AmbMix;
}

export class Ambience {
  /** aktuelle Farbe der Dunkelheit (weich überblendet) */
  private dark: RGB = [...DARK_BASE];
  private darkA = 0.4;
  private soundT = 0;
  /** Lichter der Rastplätze und Lichterkette dieses Bildes, für die Dunkel-Ebene: x, y, Radius */
  lights: [number, number, number][] = [];
  private rest: { x: number; y: number; kind: string; light: number }[] = [];
  private signCache: { f: unknown; rows: number; out: [number, number][] } | null = null;
  /** Wie viel Tag gerade im Dorf ist (0..1) */
  private day = 0;
  private dusk = 0;

  constructor(private g: Game) {}

  /** Farbe der Dunkel-Ebene als CSS-Farbe. */
  darkFill(): string {
    const [r, g, b] = this.dark;
    return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${this.darkA.toFixed(3)})`;
  }

  /** Höhlen-Art in der Bildmitte (oder null über der Erde). */
  private caveHere(): Biome | null {
    const g = this.g, f = g.field;
    if (g.camY < 4) return null;
    const cx = Math.max(0, Math.min(f.cols - 1, Math.floor((g.camX - f.left) / BLOCK)));
    const cy = Math.max(0, Math.min(f.rows - 1, Math.floor(g.camY / BLOCK)));
    return g.camY > f.height + BLOCK * 2 ? null : g.scenery.caveCell(cx, cy);
  }

  update(dt: number) {
    const g = this.g;
    if (g.headless) return;
    const p = dayPhase(g.time);
    this.day = daylight(p);
    this.dusk = twilight(p);
    const cave = this.caveHere();
    let target: RGB, ta: number;
    if (g.camY < 4) {
      target = mix(mix(SURF_NIGHT, SURF_DAY, this.day), SURF_DUSK, this.dusk * 0.7);
      ta = 0.42 - 0.12 * this.day;
    } else if (cave) {
      // Zonen-Farbe färbt die Schatten: warmes Braun oben, Türkis am See, Glut-Rot in der Magmakammer
      target = mix(DARK_BASE, rgb(cave.tint), 0.16);
      ta = 0.42;
    } else { target = DARK_BASE; ta = 0.4; }
    const tl = g.camY > GROUND_Y + 30 ? traumLicht(g) : undefined;
    if (tl) target = mix(target, tl.dunkel, 0.8);
    const k = 1 - Math.exp(-dt * 0.8);
    this.dark = mix(this.dark, target, k);
    this.darkA += (ta - this.darkA) * k;
    this.soundT -= dt;
    if (this.soundT <= 0) {
      this.soundT = 0.25;
      sound()?.setAmbience(this.placeMix(this.soundMix(cave), 0.25), 0.25);
      const f = g.field, cy = Math.max(0, Math.min(f.rows - 1, Math.floor(g.camY / BLOCK)));
      music()?.setMusicMood({
        place: g.camY < 4 ? 'dorf' : 'hoehle', cave: cave?.id, biome: g.surface?.biome.id,
        night: 1 - this.day, dusk: this.dusk, weather: g.winter.on && g.weather.id === 'klar' ? 'schnee' : g.weather.id, depth: g.camY < 4 ? 0 : f.rowDepth(cy),
        fest: !!g.village?.life.fest,
        hall: g.camY > 4 && g.boardHall.stube.inHall(g.camX, g.camY),
        park: g.parkOpen,
        welt: weltArt(g.s)?.id,
        winter: g.winter.on,
      });
    }
  }

  /** Was man gerade hören soll: Dorf (Wind, Vögel, Grillen, Regen), Feuer in der Nähe, Höhle (Tropfen, Brummen, Lava). */
  private soundMix(cave: Biome | null): AmbMix {
    const g = this.g, f = g.field;
    const near = Math.max(0, Math.min(1, (g.zoom - 0.9) / 2.2)); // reingezoomt = mehr Welt
    const surf = Math.max(0, Math.min(1, (GROUND_Y + 40 - g.camY) / 120)); // 1 = Kamera über der Erde
    const under = 1 - surf;
    const w = g.weather.id;
    // Feuer: nächste Fackel/Lagerfeuer in Bildmitte
    let fire = 0;
    const cx = g.camX, cy = g.camY;
    for (const [x, y] of g.shownTorches()) { const d = Math.hypot(x - cx, y - cy); if (d < 160) fire = Math.max(fire, 1 - d / 160); }
    for (const p of g.envProps) if (p.kind === 'campfire') { const d = Math.hypot(p.x - cx, GROUND_Y - cy); if (d < 220) fire = Math.max(fire, 1 - d / 220); }
    const deep = cave ? f.rowDepth(Math.max(0, Math.min(f.rows - 1, Math.floor(cy / BLOCK)))) : 0;
    const lava = cave && (cave.particle === 'ember' || cave.amb.includes('bubble') || cave.rock === 'magma') ? 1 : 0;
    const wet = cave && (cave.particle === 'drip' || cave.amb.includes('drip')) ? 1 : 0.45;
    return {
      wind: surf * Math.min(1, 0.35 + (w === 'schnee' || w === 'nebel' ? 0.35 : 0) + Math.abs(g.weather.wind) * 0.5 + 0.15 * (1 - near)),
      birds: surf * this.day * (w === 'regen' ? 0.2 : w === 'sturm' || w === 'gewitter' ? 0 : 1) * (0.4 + 0.6 * near),
      crickets: surf * (1 - this.day) * (w === 'schnee' || w === 'gewitter' || w === 'sturm' ? 0 : 1) * (0.4 + 0.6 * near),
      rain: surf * (w === 'regen' ? 1 : w === 'gewitter' ? 1.4 : 0) * g.weather.k,
      fire: fire * (0.35 + 0.65 * near),
      drip: under * wet * (0.5 + 0.5 * near),
      hum: under * Math.min(1, 0.25 + deep / 120),
      lava: under * lava,
      // Runde 16: eigene Klänge je Ort
      chime: under * (CHIME_CAVES[cave?.id ?? ''] ?? 0) * (0.45 + 0.55 * near),
      water: under * (WATER_CAVES[cave?.id ?? ''] ?? 0) * (0.4 + 0.6 * near),
      hollow: under * (HOLLOW_CAVES[cave?.id ?? ''] ?? 0),
      tick: under * (cave?.id === 'uhr' ? 1 : 0) * (0.4 + 0.6 * near),
      owl: surf * (1 - this.day) * (w === 'sturm' || w === 'gewitter' || w === 'regen' ? 0 : 1) * (0.6 + 0.4 * near),
      smith: surf * this.day * this.nearProp('smithy', 260) * (0.4 + 0.6 * near),
      mill: surf * this.nearProp('windmill', 240) * (0.4 + 0.6 * near),
      bell: surf * this.day * (g.envProps.some(p => p.kind === 'belltower') ? Math.max(0.35, this.nearProp('belltower', 500)) : 0),
    };
  }

  /** Runde 27: weicher Übergang 0..1 in die eigene Umgebung von Spielstube und Tiergarten-Gebiet. */
  private hallK = 0;
  private parkK = 0;
  private weltK = 0;
  private weltId = '';
  private winterK = 0;
  /** Eigene Klänge für Spielstube (Kaminknistern, Gemurmel) und Tiergarten-Gebiet (Nacht: Grillen, Wasser, Eule, Frösche), weich überblendet. */
  private placeMix(base: AmbMix, dt: number): AmbMix {
    const g = this.g;
    const inHall = g.camY > 4 && g.boardHall.stube.inHall(g.camX, g.camY) ? 1 : 0;
    const inPark = g.parkOpen ? 1 : 0;
    const step = (k: number, t: number) => k + Math.max(-1, Math.min(1, t - k)) * Math.min(1, Math.max(0, dt) * PLACE_FADE);
    this.hallK = step(this.hallK, inHall); this.parkK = step(this.parkK, inPark);
    let m: AmbMix = base;
    // Runde 48: Welt-Klang unter der Erde, Winterfest-Schellen oben (beides weich ein- und ausgeblendet)
    const welt = weltArt(g.s)?.id ?? '';
    const under = g.camY >= 4 ? 1 : 0;
    this.weltK = step(this.weltK, welt && WELT_MIX[welt] ? under : 0);
    if (welt) this.weltId = welt;
    const wm = WELT_MIX[this.weltId];
    if (wm && this.weltK > 0.001) {
      const add = { ...AMB_ZERO, ...wm } as AmbMix;
      if (this.weltId === 'tuerkis') add.water = Math.min(1.4, (add.water ?? 0) + g.regel.flutQ * 0.9);
      m = blendMix(m, maxMix(m, add), this.weltK * WELT_AMB);
    }
    this.winterK = step(this.winterK, g.winter.on && !under ? 1 : 0);
    if (this.winterK > 0.001) m = { ...m, jingle: Math.max(m.jingle ?? 0, WINTER_JINGLE * this.winterK) };
    if (this.hallK > 0.001) m = blendMix(m, HALL_MIX, this.hallK);
    if (this.parkK > 0.001) m = blendMix(m, PARK_MIX, this.parkK);
    return m;
  }

  /** Runde 16: 1 = Kamera direkt am Gebäude, 0 = weiter weg als `range` oder nicht gebaut. */
  private nearProp(kind: string, range: number): number {
    const g = this.g;
    let best = 0;
    for (const p of g.envProps) if (p.kind === kind) best = Math.max(best, 1 - Math.hypot(p.x - g.camX, GROUND_Y - g.camY) / range);
    return Math.max(0, best);
  }

  // ---------------- Welt-Details (im Welt-Koordinatensystem gezeichnet) ----------------

  /** Übergang Dorf -> Untergrund: Grasüberhang, Wurzeln, Steinchen in der Erdschicht, Lichterkette am Schacht. */
  renderSurface(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time;
    if (v.y0 > 40 || v.y1 < GROUND_Y - 40) return;
    const S0 = f.shaftX0, S1 = f.shaftX1;
    const gr = g.surface ? g.weltOben.grass(g.surface.biome.grass) : ['#2f6e4f', '#3f8a5c', '#6fc98a']; // Gras-Farbe je Oberwelt-Biom (Runde 10)
    // Runde 14 (Leistung): Gras, Wurzeln und Steinchen stehen still, darum in Kacheln zwischengespeichert
    this.edgeCache.draw(ctx, v.x0, v.x1, `${S0}|${S1}|${f.left}|${f.width}|${gr.join()}`, (c, xa, xb) => this.paintEdge(c, xa, xb, gr));
    // Lichterkette erst ab Oberwelt-Stufe 1 (Runde 10: die Lichtung startet schlicht)
    const la = Math.max(0, Math.min(1, g.surface?.level ?? 1));
    if (la > 0.02) { ctx.globalAlpha = la; this.renderStringLights(ctx, t); ctx.globalAlpha = 1; }
  }
  private edgeCache = new StripCache(GROUND_Y - 3, 60);
  /** Gras an der Kante, Wurzeln und Steinchen in der Erde für alle x (in 4er-Schritten) zwischen xa und xb. */
  private paintEdge(ctx: CanvasRenderingContext2D, xa: number, xb: number, gr: string[]) {
    const f = this.g.field;
    const S0 = f.shaftX0, S1 = f.shaftX1;
    const inShaft = (x: number) => x > S0 - 2 && x < S1 + 2;
    for (let x = Math.floor(xa / 4) * 4; x < xb; x += 4) {
      const r = h3(x, 3);
      // Gras hängt ein, zwei Pixel über die Kante
      if (!inShaft(x)) {
        ctx.fillStyle = r < 0.5 ? gr[0] : gr[1];
        ctx.fillRect(x, GROUND_Y + 1, 4, 1 + (r < 0.3 ? 1 : 0));
        if (r > 0.82) { ctx.fillStyle = gr[2]; ctx.fillRect(x + 1, GROUND_Y - 2, 1, 2); }
      }
      // Wurzeln: dünne, krumme Fäden nach unten
      if (!inShaft(x) && r > 0.86) {
        const len = 6 + Math.floor(h3(x, 5) * 16);
        ctx.fillStyle = 'rgba(92,58,44,0.85)';
        let xx = x + 1;
        for (let y = 2; y < len; y++) {
          if (h3(x, y) > 0.78) xx += h3(x, y, 1) < 0.5 ? -1 : 1;
          ctx.fillRect(xx, GROUND_Y + y, 1, 1);
        }
        ctx.fillStyle = 'rgba(140,96,70,0.7)';
        ctx.fillRect(xx, GROUND_Y + len, 1, 1);
      }
      // Steinchen und mal ein Knöchelchen in der Erde
      if (!inShaft(x) && r > 0.35 && r < 0.4) {
        const y = GROUND_Y + 10 + Math.floor(h3(x, 9) * 40);
        if (y < 0 || x < f.left - 2 || x > f.left + f.width + 2) {
          ctx.fillStyle = 'rgba(30,18,40,0.55)'; ctx.fillRect(x, y + 1, 3, 1);
          ctx.fillStyle = h3(x, 12) < 0.15 ? 'rgba(232,220,200,0.7)' : 'rgba(120,104,130,0.75)';
          ctx.fillRect(x, y, h3(x, 12) < 0.15 ? 4 : 2, 1);
        }
      }
    }
    // Gras hängt am Schacht-Rand ein Stück hinein
    for (const [ex, dir] of [[S0, 1], [S1, -1]] as const) {
      for (let k = 0; k < 4; k++) {
        const len = 2 + Math.floor(h3(ex, k) * 4);
        ctx.fillStyle = k % 2 ? gr[1] : gr[0];
        ctx.fillRect(dir > 0 ? ex + k : ex - k - 1, GROUND_Y, 1, len);
      }
    }
  }

  private slCanvas: HTMLCanvasElement | null = null;
  private slKey = '';
  private paintStringBase(ctx: CanvasRenderingContext2D, a: number, b: number, top: number) {
    for (const x of [a, b]) {
      ctx.fillStyle = '#3a2630'; ctx.fillRect(x - 1, top, 2, 26);
      ctx.fillStyle = '#5a3c40'; ctx.fillRect(x - 1, top, 1, 26);
      ctx.fillStyle = '#2a1a24'; ctx.fillRect(x - 2, top - 1, 4, 2);
    }
    const sag = 7;
    ctx.fillStyle = 'rgba(40,26,40,0.9)';
    let px = a, py = top + 1;
    for (let i = 1; i <= 24; i++) {
      const u = i / 24, x = a + (b - a) * u, y = top + 1 + Math.sin(u * Math.PI) * sag;
      const steps = Math.max(Math.abs(x - px), Math.abs(y - py));
      for (let s = 0; s < steps; s++) ctx.fillRect(Math.round(px + (x - px) * s / steps), Math.round(py + (y - py) * s / steps), 1, 1);
      px = x; py = y;
    }
  }
  /** Lichterkette über dem Schacht-Eingang: zwei Pfosten, durchhängende Schnur, warme Birnchen. */
  private renderStringLights(ctx: CanvasRenderingContext2D, t: number) {
    const f = this.g.field;
    const a = f.shaftX0 - 10, b = f.shaftX1 + 10, top = GROUND_Y - 26;
    // Pfosten und Schnur stehen still: einmal in eine kleine Leinwand malen
    const key = `${a}|${b}`;
    if (this.slKey !== key && typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = b - a + 6; cv.height = 30;
      const c2 = cv.getContext('2d')!;
      c2.translate(2 - a, 2 - top);
      this.paintStringBase(c2, a, b, top);
      this.slCanvas = cv; this.slKey = key;
    }
    if (this.slCanvas && this.slKey === key) ctx.drawImage(this.slCanvas, a - 2, top - 2);
    else this.paintStringBase(ctx, a, b, top);
    const n = 9, sag = 7;
    const night = 1 - this.day * 0.7;
    const cols = ['255,200,110', '255,150,90', '255,224,150', '255,170,200', '190,230,150'];
    for (let i = 1; i < n; i++) {
      const u = i / n, x = Math.round(a + (b - a) * u), y = Math.round(top + 2 + Math.sin(u * Math.PI) * sag);
      const c = cols[i % cols.length];
      const tw = 0.75 + 0.25 * Math.sin(t * 1.7 + i * 2.1);
      ctx.fillStyle = `rgba(${c},${(0.55 + 0.45 * tw * night).toFixed(2)})`;
      ctx.fillRect(x - 1, y, 2, 2);
      ctx.fillStyle = 'rgba(255,255,230,0.8)'; ctx.fillRect(x - 1, y, 1, 1);
      glow(ctx, x, y + 1, 7, c, 0.3 * tw * night);
      this.lights.push([x, y + 1, 26 * night]);
    }
  }

  /** Im Stollen: Tiefen-Schilder am linken Rand und kleine Rastplätze (Kerze, Tasse, Laterne, Katze …). */
  renderMine(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time;
    this.rest.length = 0;
    if (v.y1 < 0 || v.y0 > f.height) return;
    // Schilder
    const sc = this.signCache;
    const signs = sc && sc.f === f && sc.rows === f.rows ? sc.out : (this.signCache = { f, rows: f.rows, out: signRows(f.rows, y => f.rowDepth(y)) }).out;
    for (const [y, d] of signs) {
      const sy = y * BLOCK + 4;
      if (sy < v.y0 - 20 || sy > v.y1 + 20) continue;
      for (const sx of [f.left - 16, f.left + f.width + 4]) if (sx > v.x0 - 20 && sx < v.x1 + 20) this.drawSign(ctx, sx, sy, d);
    }
    // Rastplätze in freien Zellen
    const c0 = Math.max(0, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 1, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(1, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1 || (c1 - c0) * (r1 - r0) > 6000) return;
    const free = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && !f.isAlive(i); };
    for (let y = r0; y <= r1; y++) {
      const depth = f.rowDepth(y) * 1000 + f.layer * 37;
      for (let x = c0; x <= c1; x++) {
        const kind = restAt(x, y, depth + y, free, f.rows);
        if (!kind || this.g.rockscape?.sceneNear(x, y, 1)) continue;
        const def = REST_KINDS.find(k => k.id === kind)!;
        const L = f.left + x * BLOCK, T = y * BLOCK;
        const ox = 3 + Math.floor(h3(x, y, 3) * 10);
        // Runde 19: die schlafende Höhlenkatze lässt sich streicheln (streckt sich kurz, nicht im Nebel)
        const catKey = kind === 'cat_sleep' ? `katze:${f.layer}:${x}:${y}` : '';
        this.drawRest(ctx, kind, L + ox + (catKey ? g.pets.wiggle(catKey) : 0), (def.hang ? T : T + BLOCK) - (catKey ? Math.round(g.pets.lift(catKey) * 0.5) : 0), t + x);
        if (catKey && !g.fogAt(L + ox, T + BLOCK - 3)) g.pets.add({ key: catKey, x: L + ox, y: T + BLOCK, w: 11, h: 8, name: 'Höhlenkatze' });
        if (def.light) {
          const ly = def.hang ? T + 9 : T + BLOCK - 5;
          this.rest.push({ x: L + ox, y: ly, kind, light: def.light });
          this.lights.push([L + ox, ly, def.light * (g.calm ? 1.2 : 1.6)]);
          glowPx(ctx, L + ox, ly, def.light * 0.45, kind === 'firefly_jar' ? 'moss' : kind === 'mushroom_lamp' ? 'cool' : 'warm', 0.3); // Runde 12: kleine Lichtinsel
        }
      }
    }
  }

  private drawSign(ctx: CanvasRenderingContext2D, x: number, y: number, d: number) {
    const s = String(d) + 'm';
    const w = Math.max(12, s.length * 4 + 3);
    if (hasAnim('cozy', 'depth_sign')) drawSprite(ctx, 'cozy', 'depth_sign', 0, x + w / 2, y + 4, { frame: d % 2 });
    else {
      ctx.fillStyle = '#2a1a24'; ctx.fillRect(x + w / 2 - 1, y - 3, 2, 3); // Haken
      ctx.fillStyle = '#6a4630'; ctx.fillRect(x, y, w, 8);
      ctx.fillStyle = '#8a5e3e'; ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = '#4a2e22'; ctx.fillRect(x, y + 7, w, 1);
    }
    const tx = x + Math.round((w - (s.length * 4 - 1)) / 2);
    // Ziffern einmal je Text als kleines Bild (statt bis zu 40 Pixel je Schild und Bild)
    let im = this.signText.get(s);
    if (im === undefined && typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = s.length * 4; cv.height = 8;
      this.paintSignText(cv.getContext('2d')!, s, 0, 0);
      this.signText.set(s, im = cv);
    }
    if (im) ctx.drawImage(im, tx, y); else this.paintSignText(ctx, s, tx, y);
  }
  private signText = new Map<string, HTMLCanvasElement>();
  private paintSignText(ctx: CanvasRenderingContext2D, s: string, cx: number, y: number) {
    ctx.fillStyle = '#f3dcb0';
    for (const ch of s) {
      if (ch === 'm') { ctx.fillRect(cx, y + 3, 3, 1); ctx.fillRect(cx, y + 4, 1, 2); ctx.fillRect(cx + 1, y + 4, 1, 1); ctx.fillRect(cx + 2, y + 4, 1, 2); }
      else {
        const bits = DIGITS[+ch];
        for (let i = 0; i < 15; i++) if (bits[i] === '1') ctx.fillRect(cx + (i % 3), y + 1 + Math.floor(i / 3), 1, 1);
      }
      cx += 4;
    }
  }

  /** Rastplatz zeichnen: Sprite aus dem Sheet `cozy`, sonst kleine Pixel-Variante. y = Boden (bzw. Decke bei Laternen). */
  private drawRest(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, t: number) {
    if (hasAnim('cozy', kind)) { drawSprite(ctx, 'cozy', kind, t, x, kind === 'lantern_hang' ? y + 8 : y - 8); return; }
    const fl = Math.sin(t * 9) * 0.5 + Math.sin(t * 13.3) * 0.5;
    switch (kind) {
      case 'candle_jar':
        ctx.fillStyle = 'rgba(170,200,220,0.5)'; ctx.fillRect(x - 2, y - 5, 5, 5);
        ctx.fillStyle = '#f2e6d0'; ctx.fillRect(x - 1, y - 4, 3, 4);
        ctx.fillStyle = fl > 0 ? '#ffd36a' : '#ffb04a'; ctx.fillRect(x, y - 6 - (fl > 0.5 ? 1 : 0), 1, 2);
        break;
      case 'mug_steam':
        ctx.fillStyle = '#c86a5a'; ctx.fillRect(x - 2, y - 4, 4, 4);
        ctx.fillStyle = '#e88a7a'; ctx.fillRect(x - 2, y - 4, 4, 1);
        ctx.fillStyle = '#c86a5a'; ctx.fillRect(x + 2, y - 3, 1, 2);
        ctx.fillStyle = 'rgba(230,220,255,0.35)';
        for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3) % 1; ctx.fillRect(x - 1 + Math.round(Math.sin(ph * 6 + k) * 1), y - 6 - Math.round(ph * 6), 1, 1); }
        break;
      case 'lantern_hang':
        ctx.fillStyle = '#2a1a24'; ctx.fillRect(x, y, 1, 4);
        ctx.fillStyle = '#4a3040'; ctx.fillRect(x - 2, y + 4, 5, 1); ctx.fillRect(x - 2, y + 10, 5, 1);
        ctx.fillStyle = fl > -0.3 ? '#ffcf6a' : '#ffb45a'; ctx.fillRect(x - 1, y + 5, 3, 5);
        ctx.fillStyle = '#fff2c0'; ctx.fillRect(x, y + 6, 1, 2);
        break;
      case 'crate':
        ctx.fillStyle = '#6a4630'; ctx.fillRect(x - 3, y - 5, 6, 5);
        ctx.fillStyle = '#8a5e3e'; ctx.fillRect(x - 3, y - 5, 6, 1); ctx.fillRect(x - 3, y - 3, 6, 1);
        ctx.fillStyle = '#b4b4c8'; ctx.fillRect(x - 1, y - 7, 1, 2); ctx.fillRect(x - 2, y - 7, 3, 1); // Spitzhacke drauf
        break;
      case 'firefly_jar':
        ctx.fillStyle = 'rgba(160,210,200,0.45)'; ctx.fillRect(x - 2, y - 6, 4, 6);
        ctx.fillStyle = '#6a4630'; ctx.fillRect(x - 2, y - 7, 4, 1);
        for (let k = 0; k < 3; k++) if (Math.sin(t * 2 + k * 2.3) > 0) { ctx.fillStyle = '#d8ff7a'; ctx.fillRect(x - 1 + (k % 2) * 2, y - 5 + k * 2 - (k > 1 ? 1 : 0), 1, 1); }
        break;
      case 'cat_sleep': {
        const br = Math.sin(t * 1.5) > 0 ? 1 : 0;
        ctx.fillStyle = '#e8a060'; ctx.fillRect(x - 4, y - 3 - br, 7, 3 + br);
        ctx.fillStyle = '#c87840'; ctx.fillRect(x - 4, y - 1, 7, 1);
        ctx.fillStyle = '#e8a060'; ctx.fillRect(x + 2, y - 5, 3, 3); ctx.fillRect(x + 2, y - 6, 1, 1); ctx.fillRect(x + 4, y - 6, 1, 1);
        ctx.fillStyle = '#c87840'; ctx.fillRect(x - 5, y - 2, 1, 2);
        if (Math.sin(t * 0.7) > 0.6) { ctx.fillStyle = 'rgba(200,190,240,0.7)'; ctx.fillRect(x + 5, y - 9 - Math.round((t * 3) % 3), 2, 1); }
        break;
      }
      case 'mushroom_lamp':
        ctx.fillStyle = '#d8d0e8'; ctx.fillRect(x - 1, y - 4, 2, 4);
        ctx.fillStyle = '#7ad8ff'; ctx.fillRect(x - 3, y - 6, 6, 2); ctx.fillRect(x - 2, y - 7, 4, 1);
        ctx.fillStyle = '#d8f6ff'; ctx.fillRect(x - 1, y - 6, 1, 1);
        break;
    }
  }

  // ---------------- Licht-Ebene (eigenes Canvas über der Dunkelheit, „Aufhellen“ gemischt) ----------------

  /**
   * Farbiges Licht: dort, wo es hell ist, wird es auch warm. Halbe Auflösung, der Browser legt die Ebene
   * mit `mix-blend-mode: screen` über alles. Bei „Effekte: Wenig“ oder Ruckeln deutlich sparsamer.
   */
  renderLight(cv: HTMLCanvasElement | null, lean: boolean) {
    if (!cv) return;
    const g = this.g, W = g.viewW, H = g.viewH, t = g.time;
    const pw = Math.ceil(W / 2), ph = Math.ceil(H / 2);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const d = cv.getContext('2d')!;
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.clearRect(0, 0, pw, ph);
    if (FX.level === 'low' && lean) return;
    const z = g.zoom / 2;
    d.setTransform(z, 0, 0, z, (W / 2 - g.camX * g.zoom) / 2, (H / 2 - g.camY * g.zoom) / 2);
    d.imageSmoothingEnabled = true;
    const v = g.view;
    const vis = (x: number, y: number, r: number) => x + r > v.x0 && x - r < v.x1 && y + r > v.y0 && y - r < v.y1;
    const night = 1 - this.day;
    // Sonnenstrahlen fallen in den Schacht (nachts schwaches Mondlicht)
    this.renderRays(d, t);
    // Runde 16: Lichter der fernen Kulisse und warmes Licht an der Kern-Naht
    g.deepVista.light(d);
    g.klang.light(d); // Runde 49
    g.geode.light(d);
    g.ding.light(d);
    g.gaeste.light(d);
    g.klopf.light(d);
    traumSchein(d, g);
    // Fackeln: warmer Schein, Kern flackert
    for (const [x, y] of g.shownTorches()) {
      if (!vis(x, y, 60) || g.intro?.hidesTorch(x, y)) continue;
      const fl = Math.sin(t * 9 + x) * 0.5 + Math.sin(t * 13.7 + y) * 0.5;
      glow(d, x, y - 4, (g.calm ? 40 : 52) + fl * 4, WARM, g.calm ? 0.17 : 0.22); // Runde 22: ruhige Tiefe, kleinerer Hof
      glow(d, x, y - 5, 14 + fl * 2, WARM_CORE, 0.35);
      // Runde 12: Lichtkegel nach unten mit Staub darin (Fackeln am Feldrand und an Gangwänden)
      if (y > GROUND_Y + 30) {
        glowCone(d, x, y - 2, 50, 70, WARM, 0.14);
        if (!lean) this.coneDust(d, x, y - 2, 46, 64, 7, t);
      } else if (!lean) this.motes(d, x, y - 6, 22, 3, t);
    }
    g.winter.light(d, night, vis); // Runde 45
    // Dorf: Lampen, Lagerfeuer, Schmiede, Fenster
    for (const p of g.envProps) {
      if (!vis(p.x, GROUND_Y, 90)) continue;
      const fl = Math.sin(t * 7 + p.x) * 0.5 + Math.sin(t * 11.3 + p.x) * 0.5;
      if (p.kind === 'campfire') {
        glow(d, p.x, GROUND_Y - 6, 80 + fl * 6, WARM, 0.26);
        glow(d, p.x, GROUND_Y - 5, 22 + fl * 3, WARM_CORE, 0.4);
        if (night > 0.2) this.groundPool(d, p.x, 46 + fl * 3, WARM, 0.22 * night); // Runde 28: Feuerschein auf dem Platz
        if (!lean) this.motes(d, p.x, GROUND_Y - 14, 30, 5, t);
      } else if (p.kind === 'lamp') {
        glow(d, p.x, GROUND_Y - 22, 40 + fl * 2, WARM, 0.12 + 0.18 * night);
        // Runde 28: abends fällt ein weicher Lichtkegel auf den Weg und bildet eine warme Pfütze am Boden
        if (night > 0.2) {
          glowCone(d, p.x, GROUND_Y - 21, 26, 21, WARM, 0.16 * night);
          this.groundPool(d, p.x, 22, WARM_CORE, 0.2 * night);
        }
      }
      else if (p.kind === 'smithy') glow(d, p.x + 8, GROUND_Y - 9, 30 + fl * 3, '255,120,60', 0.25);
      // Runde 29: Gebäude mit Funktion werfen abends warmes Licht vor die Tür
      if (night > 0.25 && FUNCTION_BUILDINGS.includes(p.kind) && p.kind !== 'tiergarten' && p.kind !== 'campfire') this.groundPool(d, p.x, Math.max(18, p.w * 0.55), WINDOW, 0.16 * night);
    }
    for (const h of g.houses) if (h.used > 0 && vis(h.x, GROUND_Y, 40)) glow(d, h.x - 6, GROUND_Y - 14, 20, WINDOW, (0.12 + 0.28 * night) * (0.9 + 0.1 * Math.sin(t * 2 + h.x)));
    for (const [x, y, r] of g.village.lights()) if (vis(x, GROUND_Y + y, r)) glow(d, x, GROUND_Y + y, r * 0.9, WARM, 0.08 + 0.14 * night);
    for (const [x, y, r] of this.lights) if (vis(x, y, r) && !g.fogAt(x, y)) glow(d, x, y, r * 0.7, WARM, 0.18);
    // Höhlen-Deko, Glühwürmchen, Lava: in ihrer eigenen Farbe
    // Runde 49: immer alle Lichter. Vorher bei vielen nur jedes zweite oder dritte, beim Scrollen wechselte dann, welche an waren
    const onGpu = glowSink.ctx === d && !!glowSink.list;
    const near = g.scenery.colLights.filter(([x, y, , r]) => vis(x, y, r * 3) && !g.fogAt(x, y));
    glowMany(d, near, 0.14, 3);
    // Laternen der Krümel unter Tage: kleine warme Kreise
    if (!lean) {
      let n = 0;
      for (const k of g.krumel) {
        if (k.y < 2 || !vis(k.x, k.y, 16)) continue;
        if (n++ > (onGpu ? 240 : 70)) break;
        glow(d, k.x, k.y - 4, 16, WARM, 0.09);
      }
    }
    // Mond
    for (const [x, y, r, a] of g.sky.lights) if (vis(x, y, r)) glow(d, x, y, r * 0.8, night > 0.5 ? MOON : '255,220,160', 0.06 * a);
  }

  /** Runde 28: flache, weiche Lichtpfütze auf dem Dorfboden (Ellipse, 1/4 so hoch wie breit). */
  private groundPool(d: CanvasRenderingContext2D, x: number, r: number, rgb: string, a: number) {
    d.save();
    d.translate(x, GROUND_Y);
    d.scale(1, 0.25);
    glow(d, 0, 0, r, rgb, a);
    d.restore();
  }

  /** Runde 12: Staub im Lichtkegel einer Fackel, sinkt langsam und taumelt (feste Bahnen, keine Partikel-Objekte). */
  private coneDust(d: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, t: number) {
    const a = 0.55 * FX.glow;
    for (let i = 0; i < n; i++) {
      const s = h3(x, y, 40 + i);
      const u = (t * (0.025 + s * 0.03) + s * 5) % 1; // 0 oben .. 1 unten, sehr langsam
      const side = h3(x, y, 60 + i) - 0.5;
      const mx = x + side * w * (0.15 + u * 0.75) + Math.sin(t * 0.6 + i * 2.1) * 2;
      const my = y + 4 + u * h * 0.85;
      const al = a * Math.sin(u * Math.PI) * (0.6 + 0.4 * Math.sin(t * 1.1 + i * 1.7 + s * 6));
      if (al < 0.03) continue;
      d.fillStyle = `rgba(255,226,180,${al.toFixed(2)})`;
      d.fillRect(mx, my, 1, 1);
    }
  }

  /** Staub, der im Licht schwebt: feste Bahnen je Lichtquelle, keine Partikel-Objekte. */
  private motes(d: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, t: number) {
    const a = 0.5 * FX.glow;
    for (let i = 0; i < n; i++) {
      const s = h3(x, y, i);
      const ph = t * (0.05 + s * 0.06) + s * 10;
      const mx = x + Math.sin(ph * 2.1 + i) * r * (0.4 + s * 0.6);
      const my = y - ((ph * r * 0.6) % (r * 1.4)) + r * 0.5;
      const al = a * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7 + s * 6));
      d.fillStyle = `rgba(255,220,170,${al.toFixed(2)})`;
      d.fillRect(mx, my, 1, 1);
    }
  }

  private rayField: unknown = null;
  private rayBot = 0;
  private rayT = 0;
  /** Lichtstrahlen von oben durch den Schacht-Eingang ins Feld (Tag: golden, Nacht: kühl und schwach). */
  private renderRays(d: CanvasRenderingContext2D, t: number) {
    const g = this.g, f = g.field, v = g.view;
    if (v.y0 > f.height || v.y1 < GROUND_Y - 30) return;
    const day = this.day, dusk = this.dusk;
    const str = (0.07 * day + 0.03 * (1 - day)) * FX.glow;
    if (str < 0.005) return;
    const col = mix(mix([150, 170, 255], [255, 226, 160], day), [255, 160, 120], dusk * 0.8);
    const c = `${Math.round(col[0])},${Math.round(col[1])},${Math.round(col[2])}`;
    const S0 = f.shaftX0, S1 = f.shaftX1, top = GROUND_Y - 30;
    const slant = 0.22; // Strahlen fallen leicht schräg
    // Runde 52: nur so tief, wie der Schacht aufgedeckt ist (sonst lagen schräge Bänder auf dem dunklen Nebel); wächst weich mit
    const end = Math.min(f.height, BLOCK * 14);
    let goal = BLOCK;
    while (goal < end && !g.fogAt((S0 + S1) / 2 + (goal - top) * slant, goal)) goal += BLOCK;
    goal = Math.min(goal, end);
    if (this.rayField !== f) { this.rayField = f; this.rayBot = goal; } else this.rayBot += (goal - this.rayBot) * Math.min(1, Math.abs(t - this.rayT) * 1.5);
    this.rayT = t;
    const bot = this.rayBot;
    for (let k = 0; k < 3; k++) {
      const u0 = (k + 0.15) / 3, u1 = (k + 0.7) / 3;
      const a = str * (0.6 + 0.4 * Math.sin(t * 0.4 + k * 2.2));
      const xa = S0 + (S1 - S0) * u0, xb = S0 + (S1 - S0) * u1;
      const gr = d.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0, `rgba(${c},0)`);
      gr.addColorStop(0.15, `rgba(${c},${a.toFixed(3)})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      d.fillStyle = gr;
      d.beginPath();
      d.moveTo(xa, top); d.lineTo(xb, top);
      d.lineTo(xb + (bot - top) * slant + 10, bot); d.lineTo(xa + (bot - top) * slant - 6, bot);
      d.closePath(); d.fill();
    }
    // Staub im Strahl
    const n = 26;
    for (let i = 0; i < n; i++) {
      const s = h3(i, 77);
      const yy = top + 10 + ((t * (3 + s * 4) + s * 400) % (bot - top - 10));
      const xx = S0 + (S1 - S0) * h3(i, 78) + (yy - top) * slant + Math.sin(t * 0.7 + i) * 3;
      const al = str * 6 * (0.4 + 0.6 * Math.sin(t * 1.3 + i * 2.3)) * (1 - (yy - top) / (bot - top));
      if (al <= 0.02) continue;
      d.fillStyle = `rgba(${c},${Math.min(0.8, al).toFixed(2)})`;
      d.fillRect(xx, yy, 1, 1);
    }
  }
}
