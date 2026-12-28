// Bildschirm-Einstellungen: UI-Größe (skaliert mit der Auflösung) und Grafik-Qualität (Render-Auflösung).
import { FX_LEVELS, type FxLevel } from '../world/fx';

const UI_KEY = 'kb-ui-size';
const GFX_KEY = 'kb-gfx';

/** UI-Größe als freier Regler: 0 = automatisch passend zur Auflösung, jede Stufe ±0,25 (alte Werte -1..2 bleiben gültig). */
export type UiSize = number;
export type Gfx = 'auto' | 'sharp' | 'fast';
export const UI_SIZE_MIN = -2, UI_SIZE_MAX = 4, UI_SIZE_STEP = 0.5;
export const UI_SIZES: { v: UiSize; label: string }[] = [
  { v: -1, label: 'Klein' }, { v: 0, label: 'Normal' }, { v: 1, label: 'Groß' }, { v: 2, label: 'Riesig' },
];
/** Breite der Upgrade-Leiste in UI-Pixeln (wird mit der UI-Größe mitskaliert). */
const SIDE_KEY = 'kb-side-w';
export const SIDE_MIN = 300, SIDE_MAX = 640, SIDE_DEF = 420;
export const GFX_MODES: { v: Gfx; label: string; hint: string }[] = [
  { v: 'auto', label: 'Automatisch', hint: 'senkt die Auflösung, wenn es ruckelt' },
  { v: 'sharp', label: 'Scharf', hint: 'immer volle Auflösung' },
  { v: 'fast', label: 'Flüssig', hint: 'halbe Auflösung, sehr schnell' },
];

function read<T>(key: string, ok: (v: unknown) => boolean, def: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return def;
    const v = JSON.parse(raw);
    return ok(v) ? (v as T) : def;
  } catch { return def; }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* egal */ }
}

const okSize = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= UI_SIZE_MIN && v <= UI_SIZE_MAX;
export const getUiSize = () => read<UiSize>(UI_KEY, okSize, 0);
export const setUiSize = (v: UiSize) => write(UI_KEY, v);
export const getGfx = () => read<Gfx>(GFX_KEY, v => GFX_MODES.some(s => s.v === v), 'auto');
export const getSideW = () => read<number>(SIDE_KEY, v => typeof v === 'number' && v >= SIDE_MIN && v <= SIDE_MAX, SIDE_DEF);
export const setSideW = (v: number) => write(SIDE_KEY, Math.round(Math.min(SIDE_MAX, Math.max(SIDE_MIN, v))));
export const setGfx = (v: Gfx) => write(GFX_KEY, v);
/** Seite der Upgrade-Leiste (Runde 11, Wunsch der Person: Upgrades links, Rest rechts). */
const SIDE_LEFT_KEY = 'kb-side-left';
export const getSideLeft = () => read<boolean>(SIDE_LEFT_KEY, v => typeof v === 'boolean', true);
export const setSideLeft = (v: boolean) => write(SIDE_LEFT_KEY, v);

/** Regler „Effekte“: wenig / normal / viel (Faktoren in src/world/fx.ts). */
const FX_KEY = 'kb-fx';
export const getFx = () => read<FxLevel>(FX_KEY, v => FX_LEVELS.some(s => s.v === v), 'normal');
export const setFx = (v: FxLevel) => write(FX_KEY, v);

/** Kino-Modus: Sekunden ohne Eingabe, bis die Kamera Krümeln folgt (0 = nie). */
const CINEMA_KEY = 'kb-cinema';
export const CINEMA_DELAYS: { v: number; label: string }[] = [
  { v: 10, label: '10 s' }, { v: 20, label: '20 s' }, { v: 45, label: '45 s' }, { v: 90, label: '90 s' }, { v: 0, label: 'Nie' },
];
export const getCinema = () => read<number>(CINEMA_KEY, v => CINEMA_DELAYS.some(s => s.v === v), 20);
export const setCinema = (v: number) => write(CINEMA_KEY, v);

/**
 * UI-Faktor in halben Schritten (Pixel-Schrift bleibt so gleichmäßig):
 * 1 bis etwa 1600x900, 1.5 bei 1920x1080, 2 bei 2560x1440, 3 bei 4K.
 */
/** Breite in UI-Pixeln, die Leiste + Knopfreihe + HUD zusammen brauchen. */
const UI_FIT_W = 1100;
export function uiScaleFor(w: number, h: number, size: UiSize): number {
  if (w <= 820) return 1;
  // Automatisch höchstens so groß, dass Upgrade-Leiste, Knopfreihe und HUD nebeneinander passen
  // (bei 1600×900 überdeckte sonst der Leisten-Knopf das Erz-Symbol im HUD)
  const fit = Math.floor((w / UI_FIT_W) * 4) / 4;
  const base = Math.max(1, Math.min(fit, Math.round(Math.min(w / 1280, h / 720) * 2) / 2));
  // Nicht größer als der Bildschirm sinnvoll zulässt (sonst passt die Upgrade-Leiste nicht mehr hin)
  const most = Math.max(1, Math.min(w / 700, h / 420));
  return Math.min(most, Math.max(0.75, base + size * 0.5));
}
/** Text für den Regler: Größe relativ zur automatisch passenden Größe. */
export function uiSizeLabel(w: number, h: number, size: UiSize): string {
  const pct = Math.round((uiScaleFor(w, h, size) / uiScaleFor(w, h, 0)) * 100);
  return size === 0 ? `Automatisch (100 %)` : `${pct} %`;
}

/**
 * Passt die Render-Auflösung an die Bildrate an. Gemessen wird die mittlere Bildzeit;
 * ist sie über längere Zeit zu hoch, geht es eine Stufe runter. Hoch geht es höchstens einmal,
 * damit es nicht hin und her springt.
 */
export class AutoRes {
  static readonly STEPS = [1, 0.75, 0.5];
  level = 0;
  private acc = 0;
  private n = 0;
  private wentUp = false;
  private goodFor = 0;
  constructor(public mode: Gfx) {}
  get scale() {
    if (this.mode === 'sharp') return 1;
    if (this.mode === 'fast') return 0.5;
    return AutoRes.STEPS[this.level];
  }
  /** Bildzeit in Sekunden melden; gibt true zurück, wenn sich die Auflösung ändern soll. */
  sample(dt: number): boolean {
    if (this.mode !== 'auto' || dt > 0.2) return false; // Tab im Hintergrund o. ä.
    this.acc += dt; this.n++;
    if (this.acc < 2) return false;
    const avg = this.acc / this.n;
    this.acc = 0; this.n = 0;
    if (avg > 1 / 42 && this.level < AutoRes.STEPS.length - 1) { this.level++; this.goodFor = 0; return true; }
    if (avg < 1 / 75 && this.level > 0 && !this.wentUp) {
      this.goodFor += 2;
      if (this.goodFor >= 10) { this.level--; this.wentUp = true; this.goodFor = 0; return true; }
    } else this.goodFor = 0;
    return false;
  }
}

/** Leistung (Dauerthema „flüssig“): höchste Bildrate. 0 = so schnell wie der Bildschirm (z. B. 144 Hz). */
const FPS_KEY = 'kb-fps';
export const FPS_CAPS: { v: number; label: string; hint: string }[] = [
  { v: 30, label: '30', hint: '30 Bilder je Sekunde: am sparsamsten' },
  { v: 60, label: '60', hint: '60 Bilder je Sekunde: flüssig und sparsam (empfohlen)' },
  { v: 0, label: 'Max', hint: 'so viele Bilder, wie der Bildschirm kann (z. B. 144): braucht am meisten Leistung' },
];
export const getFpsCap = () => read<number>(FPS_KEY, v => FPS_CAPS.some(s => s.v === v), 60);
export const setFpsCap = (v: number) => write(FPS_KEY, v);

/** Runde 43: kleine Anzeige „Bilder je Sekunde · ms Rechenzeit“ (zum Prüfen, wie flüssig es läuft). */
const SHOWFPS_KEY = 'kb-show-fps';
export const getShowFps = () => read<boolean>(SHOWFPS_KEY, v => typeof v === 'boolean', false);
export const setShowFps = (v: boolean) => write(SHOWFPS_KEY, v);
/** Runde 43: Leistungs-Modus = halbe Auflösung, wenig Effekte und kleine Deko (Moos am Fels, Tiefen-Motive, Dorf-Rauch) weglassen. */
const LITE_KEY = 'kb-lite';
export const getLite = () => read<boolean>(LITE_KEY, v => typeof v === 'boolean', false);
export const setLite = (v: boolean) => write(LITE_KEY, v);

/** Sparen, wenn das Spiel-Fenster nicht aktiv ist (man schaut woanders hin): keine Schwebe-Zahlen, höchstens 30 Bilder/s. */
const AWAY_KEY = 'kb-away-save';
export const AWAY_FPS = 30;
export const getAwaySave = () => read<boolean>(AWAY_KEY, v => typeof v === 'boolean', true);
export const setAwaySave = (v: boolean) => write(AWAY_KEY, v);

/**
 * Bildraten-Bremse: entscheidet je Bildschirm-Bild (requestAnimationFrame), ob gezeichnet wird.
 * Mit Rest-Zeit, damit z. B. auf 144 Hz im Schnitt genau 60 Bilder herauskommen (abwechselnd jedes 2. und 3.).
 */
export class FrameGate {
  private acc = 0;
  private prev = -1;
  /** t = Zeitstempel von requestAnimationFrame (ms), cap = Bilder je Sekunde (0 = jedes Bild). */
  pass(t: number, cap: number): boolean {
    const d = this.prev < 0 ? 1e9 : t - this.prev;
    this.prev = t;
    if (!cap) { this.acc = 0; return true; }
    const iv = 1000 / cap;
    this.acc += d;
    if (this.acc < iv - 1) return false; // 1 ms Spielraum: rAF-Zeiten schwanken leicht
    this.acc = Math.min(iv, Math.max(0, this.acc - iv));
    return true;
  }
}

/** Runde 43c: Licht über die Grafikkarte (schön) oder der alte Weg (einfach). Leistungs-Modus stellt auf einfach. */
const LIGHT_KEY = 'kb-light';
export const getGpuLight = () => read<boolean>(LIGHT_KEY, v => typeof v === 'boolean', true);
export const setGpuLight = (v: boolean) => write(LIGHT_KEY, v);
