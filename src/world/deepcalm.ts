/**
 * Runde 28 „Tiefe gemütlich“ (nur Optik, Wunsch der Person: gemütlich und dunkel, keine harten Stilbrüche, keine „Flashbangs“).
 * Ab etwa 60 m legt sich über den ganzen Höhlen-Hintergrund (Rückwand, Silhouetten, ferne Kulisse, Wunder) eine ruhige
 * Farbstimmung: grelle Neon-/Glut-Flächen werden entsättigt und etwas abgedunkelt. Lichter, Blöcke und Krümel kommen danach
 * und bleiben unverändert hell, so wirken sie als warme Lichtinseln.
 * Rein; gemalt in `scenery.renderCalm` als zwei senkrechte Verläufe (Sättigung, warm abdunkeln). Nichts in `update` → Bot unverändert.
 */

/** Ab dieser Tiefe beginnt die Stimmung, bei CALM_FULL ist sie voll. */
export const CALM_START = 55, CALM_FULL = 100;

/** Je Höhle: wie stark entsättigt (`sat`, 0..1) und abgedunkelt (`dim`, 0..1). Grelle Höhlen mehr. */
export const CALM: Record<string, { sat: number; dim: number }> = {
  eis: { sat: 0.25, dim: 0.2 },
  obsidian: { sat: 0.3, dim: 0.25 },
  riss: { sat: 0.35, dim: 0.25 },
  magma: { sat: 0.45, dim: 0.4 },
  asche: { sat: 0.15, dim: 0.2 },
  kern: { sat: 0.45, dim: 0.4 },
  stern: { sat: 0.25, dim: 0.25 },
  leere: { sat: 0.3, dim: 0.25 },
  urfeuer: { sat: 0.55, dim: 0.5 },
  herz: { sat: 0.45, dim: 0.35 },
  jenseits: { sat: 0.3, dim: 0.25 },
  // Seitenhöhlen (zählen erst in der Tiefe)
  moos: { sat: 0.25, dim: 0.2 },
  bernstein: { sat: 0.3, dim: 0.25 },
  halle: { sat: 0.15, dim: 0.15 },
  jade: { sat: 0.35, dim: 0.25 },
  geist: { sat: 0.25, dim: 0.2 },
  schwefel: { sat: 0.45, dim: 0.35 },
  schatz: { sat: 0.25, dim: 0.2 },
  koralle: { sat: 0.3, dim: 0.2 },
  stube: { sat: 0.15, dim: 0.15 },
  uhr: { sat: 0.2, dim: 0.2 },
};
/** Standard für tiefe Höhlen ohne eigenen Eintrag. */
const CALM_DEFAULT = { sat: 0.25, dim: 0.2 };

/** Warmes Dunkel, mit dem multipliziert wird (statt Grau: hält die Stimmung gemütlich). */
export const CALM_TONE = '120,96,104';

/** Stärke der Stimmung für eine Höhle in einer Tiefe (Meter). Rein. */
export function calmFor(caveId: string, depth: number): { sat: number; dim: number } {
  const k = Math.max(0, Math.min(1, (depth - CALM_START) / (CALM_FULL - CALM_START)));
  if (k <= 0) return { sat: 0, dim: 0 };
  const c = CALM[caveId] ?? CALM_DEFAULT;
  return { sat: c.sat * k, dim: c.dim * k };
}

/**
 * Stimmung je Feld-Reihe: Mittel über die Höhlen-Arten der Reihe (Anteil der 4-px-Teile), danach über ±CALM_BLUR
 * Reihen weich gemittelt, damit Zonen-Wechsel nicht als Kante sichtbar werden. Rein.
 */
export const CALM_BLUR = 6;
export function calmRows(map: { w: number; h: number; sub(sx: number, sy: number): number }, rows: number,
  depthOf: (r: number) => number, idOf: (ci: number) => string): { sat: Float32Array; dim: Float32Array } {
  const sub = Math.max(1, Math.round(map.h / Math.max(1, rows)));
  const rs = new Float32Array(rows), rd = new Float32Array(rows);
  for (let r = 0; r < rows; r++) {
    const sy = Math.min(map.h - 1, r * sub + (sub >> 1)), d = depthOf(r);
    let s = 0, m = 0;
    for (let sx = 0; sx < map.w; sx++) { const c = calmFor(idOf(map.sub(sx, sy)), d); s += c.sat; m += c.dim; }
    rs[r] = s / Math.max(1, map.w); rd[r] = m / Math.max(1, map.w);
  }
  const blur = (a: Float32Array) => {
    const o = new Float32Array(rows);
    for (let r = 0; r < rows; r++) {
      let s = 0, n = 0;
      for (let k = -CALM_BLUR; k <= CALM_BLUR; k++) { const j = r + k; if (j < 0 || j >= rows) continue; const wt = CALM_BLUR + 1 - Math.abs(k); s += a[j] * wt; n += wt; }
      o[r] = s / n;
    }
    return o;
  };
  return { sat: blur(rs), dim: blur(rd) };
}
