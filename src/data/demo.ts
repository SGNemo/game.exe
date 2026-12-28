// Demo-Fassung (fürs Steam Next Fest): gleiches Spiel, aber die Mine endet bei DEMO_DEPTH Metern.
// Eigene Bau-Variante: `npm run build:demo` setzt __DEMO__ (vite.config.ts), im normalen Spiel ist DEMO immer false.
// Hier nur Regeln (rein, Test tests/demo.test.ts); das Ende selbst zeigt src/ui/demoende.ts.
import type { GameState } from '../state';

declare const __DEMO__: boolean | undefined;
export const DEMO: boolean = typeof __DEMO__ !== 'undefined' && !!__DEMO__;
/** So tief geht die Demo (Wahl der Person, 23.12.2026). */
export const DEMO_DEPTH = 45;
/** Merker im Browser-Speicher: das Demo-Ende wurde schon gezeigt. */
export const DEMO_END_KEY = 'kb-demo-ende';
/** Letzte Ebene mindestens so viele Meter hoch, sonst beginnt sie etwas weiter oben. */
const MIN_SPAN = 3;

/** Ende der Demo erreicht (in der Vollversion nie)? */
export const demoDone = (s: GameState): boolean => DEMO && (s.run?.maxDepth || 0) >= DEMO_DEPTH;

/**
 * Nächste Ebene in der Demo: nie tiefer als DEMO_DEPTH. Ist man unten angekommen, wächst das letzte Stück immer wieder
 * nach, damit Krümel, Kugeln und Dorf weiterlaufen.
 */
export function demoNext(depth0: number, span: number): { depth0: number; span: number } {
  if (depth0 + span <= DEMO_DEPTH) return { depth0, span };
  if (DEMO_DEPTH - depth0 >= MIN_SPAN) return { depth0, span: DEMO_DEPTH - depth0 };
  return { depth0: DEMO_DEPTH - span, span };
}

/**
 * Nachgewachsenes Stück am Demo-Ende? Dann zählt die Ebene nicht noch einmal (keine Boni-Wahl, kein Gebiets-Pack),
 * sonst ließe sich der Spielstand für die Vollversion endlos aufblasen. Die Ebenen-Nummer bleibt dabei stehen.
 */
export const demoRepeat = (s: GameState, layer: number): boolean => demoDone(s) && s.run.layers > layer;

/** Nachgewachsenes Gestein ist so hart, als ginge es weiter hinunter (so viele Meter je Mal). Die Beute bleibt die von 45 m. */
const HARD_STEP = 9;
/** Zusätzliche Tiefe nur für die Härte; das Spiel setzt sie vor jedem neuen Feld (Field.hpOf). */
export const demoHard = { m: 0 };
export function setDemoHard(s: GameState): void {
  // jede nachgewachsene Ebene zählt nur in totals, nicht im Lauf (demoRepeat): die Differenz sagt, wie oft schon
  demoHard.m = demoDone(s) ? HARD_STEP * Math.max(0, s.totals.layers - s.run.layers + 1) : 0;
}

/** Passt der Spielstand in die Demo? Stände aus dem vollen Spiel (tiefer oder mit Kernbruch) nicht. */
export function fitsDemo(s: GameState): boolean {
  const f = s.field;
  return !(s.kern?.count > 0) && !(s.kern?.best > DEMO_DEPTH) && (s.run?.maxDepth || 0) <= DEMO_DEPTH && (s.totals?.maxDepth || 0) <= DEMO_DEPTH
    && (!f || f.depth0 + (f.span ?? f.rows) <= DEMO_DEPTH);
}

/** Freischaltungen, die „Bald“ in der Demo ankündigen darf (alles andere kommt erst tiefer oder nach dem Kernbruch). */
const DEMO_UNLOCKS = new Set(['brett', 'feld', 'dorf', 'bauen', 'packs', 'powerups', 'schaetze', 'album', 'shiny', 'fusion',
  'daily', 'gamble', 'expedition', 'tiefkruemel', 'offline', 'ultra']);
export const demoHides = (unlockId: string): boolean => DEMO && !DEMO_UNLOCKS.has(unlockId);
