/**
 * Runde 40 (Dauerthema Dopaminhits, nur Optik): wie ein Block zerbricht. Rein (kein DOM, kein Zufall),
 * damit die Regeln testbar sind. Die Welt (`game.breakFx`) setzt daraus kleine Pixel-Brocken mit dunklem Rand,
 * die kurz wegspringen, einmal aufprallen und still verblassen, plus eine leise Zutat je Material.
 * Kein Weiß, kein Blinken, wenige Teile (Regel der Person: gemütlich und dunkel, keine „Flashbangs“).
 */

/** Zutat je Material: Staub (Erde), Splitter (Obsidian), Glut (Magma), Funken (Metall), Funkeln (Edelstein). */
export type BreakExtra = 'dust' | 'none' | 'slivers' | 'embers' | 'sparks' | 'twinkle';

export interface BreakStyle {
  /** so viele Brocken springen weg */
  chunks: number;
  /** Brocken-Größe in Pixeln (kleinste, größte) */
  size: [number, number];
  /** Rückprall beim Aufschlag (0 = bleibt liegen, 1 = springt gleich hoch) */
  bounce: number;
  /** wie hoch die Brocken springen (Pixel/s nach oben) */
  hop: number;
  /** Staubwölkchen */
  dust: number;
  extra: BreakExtra;
  /** so viele Teile der Zutat */
  extraN: number;
}

const BASE: Record<string, BreakStyle> = {
  soft: { chunks: 4, size: [2, 2], bounce: 0.15, hop: 70, dust: 2, extra: 'dust', extraN: 0 },
  stone: { chunks: 4, size: [2, 3], bounce: 0.35, hop: 90, dust: 1, extra: 'none', extraN: 0 },
  glass: { chunks: 3, size: [2, 3], bounce: 0.5, hop: 100, dust: 0, extra: 'slivers', extraN: 3 },
  magma: { chunks: 3, size: [2, 3], bounce: 0.3, hop: 80, dust: 1, extra: 'embers', extraN: 4 },
  metal: { chunks: 4, size: [2, 3], bounce: 0.4, hop: 95, dust: 1, extra: 'sparks', extraN: 3 },
  gem: { chunks: 4, size: [2, 3], bounce: 0.45, hop: 100, dust: 0, extra: 'twinkle', extraN: 2 },
  wood: { chunks: 3, size: [2, 2], bounce: 0.25, hop: 80, dust: 1, extra: 'none', extraN: 0 },
};

/** Besondere Block-Arten (zäh, Eisen …) brechen wie ihr Material, schwere etwas gröber. */
const KIND: Record<string, Partial<BreakStyle> & { mat?: string }> = {
  zaeh: { mat: 'soft', chunks: 5, size: [2, 3], bounce: 0.2 },
  urgestein: { mat: 'stone', chunks: 5, size: [3, 3], bounce: 0.25, dust: 2 },
  panzer: { mat: 'metal', chunks: 5, size: [3, 3], bounce: 0.3 },
  eisen: { mat: 'metal' },
  glut: { mat: 'magma', extraN: 5 },
  tresor: { mat: 'metal', extraN: 4 },
};

/** Bruch-Stil aus dem Material (`matOf`) und der Block-Art (falls eine). */
export function breakStyle(mat: string, kind?: string | null): BreakStyle {
  const k = kind ? KIND[kind] : undefined;
  const base = BASE[k?.mat ?? mat] ?? BASE.stone;
  if (!k) return base;
  const { mat: _m, ...rest } = k;
  return { ...base, ...rest };
}

/** Farbe je Gestein/Erz für die Brocken (ruhig, nie Weiß). Fehlt etwas, nimmt die Welt ihre Erz-Farbe. */
export const BREAK_COLOR: Record<string, string> = {
  grass: '#6f9a52', dirt: '#8a6448', loam: '#9a7454', stone: '#a9a6b8', hardstone: '#8a7fa8',
  obsidian: '#6a4fa0', magma: '#c8663e', coal: '#4a4452', copper: '#d99a6c', iron: '#b0a49a',
  crystal: '#9ad7e0', gold: '#f0d070', emerald: '#5fd38a', stardust: '#b6a2e0',
};

/** Zutat-Farbe je Material (warm getönt). */
export const EXTRA_COLOR: Record<BreakExtra, string> = {
  dust: 'rgba(150,120,100,', none: 'rgba(190,180,210,', slivers: '#c8b0f0', embers: '#ffb060', sparks: '#ffd890', twinkle: '#f0e4ff',
};

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex(r: number, g: number, b: number) {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}
/** Dunkler Rand eines Brockens: Farbe stark abgedunkelt und leicht nach Lila geschoben (passt zur Palette). */
export function rimOf(c: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return '#241c30';
  const [r, g, b] = hex(c);
  return toHex(r * 0.3 + 14, g * 0.26 + 10, b * 0.32 + 22);
}
/** Brocken-Farbe: etwas dunkler als die Kachel, damit er im dunklen Gang nicht grell wirkt. */
export function bodyOf(c: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return c;
  const [r, g, b] = hex(c);
  return toHex(r * 0.78, g * 0.76, b * 0.82);
}
/** Glanz-Pixel oben links: heller, aber gedeckelt (kein Reinweiß). */
export function shineOf(c: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(c)) return '#d8d0e8';
  const [r, g, b] = hex(c);
  const m = (v: number) => Math.min(236, v + (255 - v) * 0.45);
  return toHex(m(r), m(g), m(b));
}

/**
 * Wie viele Erz-Nuggets bei einem Erz-Fund aus dem Block hüpfen: arm 1, normal 1, dick 2.
 * 0 = kein Erz (nur Gestein).
 */
export function nuggetCount(hasVein: boolean, density: number): number {
  if (!hasVein) return 0;
  return density >= 2 ? 2 : 1;
}

/**
 * Funkel-Kreuz (Erz-Fund, Edelstein): Armlänge 0 → 2 → 0 über die Lebenszeit, ein einziger Bogen (kein Blinken).
 * `t` = 0 … 1 (verstrichener Anteil).
 */
export function twinkleArm(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  return Math.round(Math.sin(t * Math.PI) * 2);
}

/** Bruch-Effekte je Sekunde (Leistung: im Late brechen sehr viele Blöcke; darüber nur noch der alte schlichte Weg). */
export const BREAK_FX_PER_SEC = 36;
/** höchstens so viele Bruch-Effekte auf Vorrat */
export const BREAK_FX_BURST = 12;

/** Nimmt einen Bruch-Effekt aus dem Vorrat (Topf füllt sich mit `BREAK_FX_PER_SEC`). Gibt den neuen Vorrat zurück, < 0 = keiner frei. */
export function takeBreakFx(pot: number): number {
  return pot >= 1 ? pot - 1 : -1;
}
