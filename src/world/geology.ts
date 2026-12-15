/**
 * Geologie eines Feldes (Runde 11, Map-Design): damit das Feld wie echter Untergrund wirkt und nicht kastig.
 * Alles hier ist rein (nur Saat + Koordinaten) und wird für die Optik und für die Form der Erzeugung benutzt:
 * - Schichtung: Gesteinsbänder fallen leicht schräg ein und sind wellig, an einer Verwerfung springen sie ein Stück.
 * - Linsen: flache, ovale Einschlüsse eines Nachbar-Gesteins (z. B. Lehm-Linse im Stein), entlang der Schichten.
 * - Klüfte: jedes Feld hat eine Haupt-Richtung, in der Erz-Adern das Gestein durchschlagen.
 * Erz-Menge und Härte hängen nicht daran (Gestein ist reine Optik, siehe `Field.rock`).
 */

export interface Lens { x: number; y: number; rx: number; ry: number; step: -1 | 1 }
export interface Geo {
  /** Schichten-Einfallen (Reihen je Spalte) */
  dip: number;
  amp: number; freq: number; ph: number;
  /** Verwerfung: Lage (Spalte relativ zur Mitte), Neigung (Spalten je Reihe), Versatz (Reihen) */
  faultX: number; faultSlope: number; throw: number;
  /** Bänder-Dicke in Reihen */
  thick: number;
  /** Kluft-Richtung der Erz-Adern (Winkel in Bogenmaß, 0 = waagerecht) */
  vein: number;
  lenses: Lens[];
}

/** Kleiner deterministischer Zufall aus einer Saat. */
export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<number, Geo>();

/** Geologie zur Saat eines Feldes. x-Koordinaten sind relativ zur Feld-Mitte, damit Vergrößern nichts verschiebt. */
export function geoFor(seed: number): Geo {
  const hit = cache.get(seed);
  if (hit) return hit;
  const r = seeded(seed + 101);
  const g: Geo = {
    dip: (r() - 0.5) * 0.5,
    amp: 0.6 + r() * 1.4,
    freq: 0.12 + r() * 0.2,
    ph: r() * 6.283,
    faultX: (r() - 0.5) * 24,
    faultSlope: (r() - 0.5) * 0.8,
    throw: r() < 0.6 ? (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 3)) : 0,
    thick: 2 + r() * 2,
    vein: (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.6),
    lenses: [],
  };
  // Linsen über ein großes Gebiet verteilt (unabhängig von der Feldgröße), flach und entlang der Schichten
  const n = 5 + Math.floor(r() * 5);
  for (let k = 0; k < n; k++)
    g.lenses.push({ x: (r() - 0.5) * 60, y: r() * 30, rx: 2.5 + r() * 4.5, ry: 0.9 + r() * 1.3, step: r() < 0.5 ? -1 : 1 });
  if (cache.size > 64) cache.clear();
  cache.set(seed, g);
  return g;
}

/** Versatz der Schichten an Spalte xc (relativ zur Mitte) und Reihe y: Einfallen + Wellen + Verwerfung. */
export function strataShift(g: Geo, xc: number, y: number): number {
  return g.dip * xc + g.amp * Math.sin(xc * g.freq + g.ph) + (xc > g.faultX + g.faultSlope * y ? g.throw : 0);
}

/** Schicht-Koordinate: gleiche Zahl = gleiche Schicht. */
export function strataY(g: Geo, xc: number, y: number): number { return y + strataShift(g, xc, y); }

function hash(a: number, b: number): number {
  return ((((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000) / 1000;
}

/**
 * Helligkeit eines Gesteins-Blocks (-0,16 … +0,13): Bänder hell/dunkel nach der Schicht, dazu leichte Körnung.
 * Positiv = heller, negativ = dunkler.
 */
export function bandTint(g: Geo, xc: number, y: number, seed: number): number {
  const band = Math.floor(strataY(g, xc, y) / g.thick);
  const h = hash(band + seed, 7);
  const base = h < 0.3 ? -0.13 : h < 0.55 ? -0.05 : h < 0.85 ? 0.04 : 0.1;
  const grain = hash(Math.round(xc * 3) + seed, y * 5 + 1);
  return base + (grain < 0.12 ? -0.03 : grain > 0.92 ? 0.03 : 0);
}

/** Linse an dieser Stelle? Gibt -1 (Gestein von oben), +1 (Gestein von unten) oder 0 zurück. */
export function lensAt(g: Geo, xc: number, y: number): -1 | 0 | 1 {
  const sy = strataY(g, xc, y);
  for (const l of g.lenses) {
    const dx = (xc - l.x) / l.rx;
    // die Linse folgt der Schicht: gemessen in Schicht-Koordinaten, nicht in Reihen
    const dy = (sy - strataY(g, l.x, l.y)) / l.ry;
    if (dx * dx + dy * dy <= 1) return l.step;
  }
  return 0;
}
