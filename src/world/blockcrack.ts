/**
 * Runde 51 (Wunsch der Person: „Rand unten voller Löcher, sieht fürchterlich aus“): Risse in angeschlagenen Blöcken.
 * Vorher trug jeder angeschlagene Block dasselbe X aus dem Sheet `block_crack` (gleiche Lage, gleiche Richtung,
 * mit lila Kanten). Spät schlagen viele Krümel und Flächen-Fähigkeiten fast jeden Block an, dann sah das ganze
 * Feld wie ein Lochmuster aus. Jetzt: je Block eine eigene Riss-Form aus seinem Hash (Kante, Ecke, Haarriss,
 * selten ein Stern), die mit dem Schaden wächst. Die erste Stufe ist nur ein kleiner Abplatzer an der Kante.
 * Pixel: dunkler Kern, darunter/rechts eine helle Bruchkante (Tiefe statt flacher Strich), keine lila Farbe.
 * Rein und getestet (`tests/risse51.test.ts`); gemalt einmal in ein Bild `crackAtlas()`. Vergleich `?risse=0`.
 */
export const CRACK_VARIANTS = 24;
export const CRACK_STAGES = 4;
const B = 16;

/** Ton je Pixel: 0 = Kern (dunkel), 1 = Schatten daneben, 2 = helle Bruchkante. */
export interface CrackPx { x: number; y: number; tone: 0 | 1 | 2 }

function rng(seed: number) {
  let s = (seed * 2654435761 + 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = 'edge' | 'corner' | 'hair' | 'star';
/** Art je Variante: meist Kante oder Ecke, ein paar Haarrisse, selten ein Stern aus der Mitte. */
export function crackKind(v: number): Kind {
  const k = v % 12;
  return k < 5 ? 'edge' : k < 8 ? 'corner' : k < 11 ? 'hair' : 'star';
}

/** Länge des Hauptrisses und Zahl der Äste je Stufe (0 = gerade angeschlagen). */
const LEN = [3, 6, 9, 12];
const BRANCH = [0, 0, 1, 2];

/** Pixel des Risses von Variante v in Stufe 0..3 (wächst: Stufe n enthält alle Kern-Pixel von n-1). */
export function crackPixels(v: number, stage: number): CrackPx[] {
  const r = rng(v + 1), kind = crackKind(v);
  stage = Math.max(0, Math.min(CRACK_STAGES - 1, stage));
  // Start und Richtung
  let sx: number, sy: number, ang: number;
  if (kind === 'star') { sx = 5 + Math.floor(r() * 6); sy = 5 + Math.floor(r() * 6); ang = r() * Math.PI * 2; }
  else if (kind === 'corner') {
    const c = Math.floor(r() * 4);
    sx = c & 1 ? B - 1 : 0; sy = c & 2 ? B - 1 : 0;
    ang = Math.atan2(B / 2 - sy, B / 2 - sx) + (r() - 0.5) * 0.9;
  } else {
    const side = Math.floor(r() * 4), p = 3 + Math.floor(r() * 10);
    [sx, sy] = side === 0 ? [p, 0] : side === 1 ? [B - 1, p] : side === 2 ? [p, B - 1] : [0, p];
    ang = Math.atan2(B / 2 - sy, B / 2 - sx) + (r() - 0.5) * 1.3;
  }
  const wig = kind === 'hair' ? 0.25 : 0.55;
  // Alle Würfe fest vorab, damit jede Stufe dieselbe Form weiterführt
  const steps = LEN[CRACK_STAGES - 1] + (kind === 'hair' ? 4 : 0);
  const turns = Array.from({ length: steps }, () => (r() - 0.5) * wig * 2);
  const brAt = [2 + Math.floor(r() * 3), 5 + Math.floor(r() * 3)], brSide = [r() < 0.5 ? -1 : 1, r() < 0.5 ? -1 : 1];
  const brTurns = Array.from({ length: 6 }, () => (r() - 0.5) * 0.8);
  const extra = kind === 'star' ? [r() * Math.PI * 2, r() * Math.PI * 2] : [];
  const len = LEN[stage] + (kind === 'hair' ? Math.round(stage * 1.3) : 0);
  const core = new Map<number, number>(); // Schlüssel y*B+x -> Breite (1 = dünn)
  const put = (x: number, y: number) => {
    const X = Math.round(x), Y = Math.round(y);
    if (X < 0 || Y < 0 || X >= B || Y >= B) return false;
    core.set(Y * B + X, 1);
    return true;
  };
  const walk = (x: number, y: number, a: number, n: number, tw: number[], off = 0) => {
    const pts: [number, number][] = [];
    for (let s = 0; s < n; s++) {
      if (!put(x, y)) break;
      pts.push([x, y]);
      a += tw[(s + off) % tw.length];
      x += Math.cos(a); y += Math.sin(a);
    }
    return pts;
  };
  const main = walk(sx, sy, ang, len, turns);
  // Äste ab Stufe 2
  for (let b = 0; b < BRANCH[stage] && b < brAt.length; b++) {
    const at = main[Math.min(main.length - 1, brAt[b])];
    if (!at) break;
    walk(at[0], at[1], ang + brSide[b] * (0.9 + 0.3 * b), 2 + stage, brTurns, b * 3);
  }
  for (const a of extra) if (stage >= 1) walk(sx, sy, a, LEN[stage - 1], brTurns, 1);
  // Kerbe am Anfang (Abplatzer): ab Stufe 1 ein Pixel breiter, dort wo der Riss die Kante trifft
  if (kind !== 'hair' && stage >= 1 && main.length) {
    const [x0, y0] = main[0];
    const nx = Math.round(x0 + (Math.abs(Math.cos(ang)) > 0.5 ? 0 : 1)), ny = Math.round(y0 + (Math.abs(Math.cos(ang)) > 0.5 ? 1 : 0));
    if (nx >= 0 && ny >= 0 && nx < B && ny < B) core.set(ny * B + nx, 1);
  }
  const out: CrackPx[] = [];
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < B && y < B && core.has(y * B + x);
  for (const k of core.keys()) out.push({ x: k % B, y: (k / B) | 0, tone: 0 });
  for (const k of core.keys()) {
    const x = k % B, y = (k / B) | 0;
    // helle Bruchkante unten/rechts, Schatten oben/links (nur bei breiteren Stufen)
    if (!has(x, y + 1) && y + 1 < B && !has(x + 1, y + 1)) out.push({ x, y: y + 1, tone: 2 });
    if (stage >= 2 && !has(x - 1, y) && x > 0 && !has(x - 1, y - 1)) out.push({ x: x - 1, y, tone: 1 });
  }
  // doppelte Rand-Pixel weg (Kern hat Vorrang)
  const seen = new Set<number>();
  return out.filter(p => { const k = p.y * B + p.x; if (seen.has(k)) return false; seen.add(k); return true; });
}

const TONE = ['rgba(14,7,20,0.78)', 'rgba(14,7,20,0.3)', 'rgba(255,226,196,0.17)'];
let atlas: HTMLCanvasElement | null = null;
/** Alle Risse als ein Bild: Spalte = Variante, Zeile = Stufe. */
export function crackAtlas(): HTMLCanvasElement | null {
  if (atlas || typeof document === 'undefined') return atlas;
  const c = document.createElement('canvas');
  c.width = B * CRACK_VARIANTS; c.height = B * CRACK_STAGES;
  const x = c.getContext('2d');
  if (!x) return null;
  for (let v = 0; v < CRACK_VARIANTS; v++) for (let s = 0; s < CRACK_STAGES; s++) {
    for (const t of [2, 1, 0] as const) {
      x.fillStyle = TONE[t];
      for (const p of crackPixels(v, s)) if (p.tone === t) x.fillRect(v * B + p.x, s * B + p.y, 1, 1);
    }
  }
  atlas = c;
  return c;
}

/** Riss für Block-Hash hh in Stufe st mittig auf (cx, cy) zeichnen. */
export function drawCrack(ctx: CanvasRenderingContext2D, hh: number, st: number, cx: number, cy: number): boolean {
  const a = crackAtlas();
  if (!a) return false;
  const v = ((hh >>> 5) ^ (hh >>> 17)) % CRACK_VARIANTS;
  ctx.drawImage(a, v * B, st * B, B, B, Math.round(cx - B / 2), Math.round(cy - B / 2), B, B);
  return true;
}
