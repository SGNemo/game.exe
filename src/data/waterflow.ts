/**
 * Runde 21 (Wunsch der Person): fließendes Wasser im Untergrund. Rein, ohne Spiel-Bezug, getestet.
 *
 * Jede Zelle des Felds hält eine Wassermenge (1 = Zelle voll). Wasser fällt in offene Zellen darunter,
 * breitet sich auf festem Boden seitlich aus (läuft so über Kanten weiter nach unten), füllt Mulden von
 * unten auf und versickert: ganz unten im Feld zügig durch den Boden, auf Zwischenböden nur sehr langsam.
 * In eine Schlucht fällt es einfach hinab. Nur Optik: das Spiel (und der Bot) merken davon nichts.
 */

/** Art einer Zelle für das Wasser. */
export const W_ROCK = 0, W_OPEN = 1, W_CHASM = 2;

export interface WaterGrid {
  cols: number;
  rows: number;
  /** je Zelle W_ROCK, W_OPEN oder W_CHASM */
  cell: Uint8Array;
}

export interface WaterState {
  /** Wassermenge je Zelle (0..1) */
  w: Float32Array;
  /** wie viel gerade nach unten fällt (Menge je Sekunde, geglättet) – für die Strahlen */
  fall: Float32Array;
  /** wie viel gerade seitlich in eine Schlucht läuft (-: nach links, +: nach rechts, geglättet) */
  edge: Float32Array;
  /** wie viel gerade versickert (Menge je Sekunde, geglättet) – für die Tropfen im Boden */
  seep: Float32Array;
  /** nasse Spur: 1 = gerade Wasser, klingt langsam ab */
  wet: Float32Array;
  /** wechselt die Richtung beim seitlichen Verteilen (sonst läuft alles nach links) */
  flip: boolean;
}

export const WATER = {
  /** so schnell fällt Wasser (Zellen-Mengen je Sekunde) */
  FALL: 7,
  /** so schnell gleicht es sich seitlich aus (Anteil des Unterschieds je Sekunde) */
  SPREAD: 5,
  /** ganz unten im Feld: Versickern je Zelle und Sekunde */
  SEEP_BOTTOM: 0.045,
  /** auf Zwischenböden: Versickern je Zelle und Sekunde (Pfützen bleiben eine ganze Weile) */
  SEEP_FLOOR: 0.0035,
  /** dünner als das breitet sich nichts mehr aus (Oberflächenspannung: Pfützen bleiben Pfützen) */
  FILM: 0.035,
  /** darunter ist die Zelle trocken */
  MIN: 0.003,
  /** so lange (s) bleibt eine nasse Spur sichtbar */
  WET_SEC: 40,
} as const;

export function waterState(n: number): WaterState {
  return { w: new Float32Array(n), fall: new Float32Array(n), edge: new Float32Array(n), seep: new Float32Array(n), wet: new Float32Array(n), flip: false };
}

/** Gesamtmenge Wasser. */
export function waterTotal(st: WaterState): number {
  let s = 0;
  for (let i = 0; i < st.w.length; i++) s += st.w[i];
  return s;
}

/**
 * Ein Schritt. dt in Sekunden (für gleichmäßiges Fließen höchstens ~1/20 s; größere Schritte teilt die Funktion).
 * Gibt die Menge zurück, die versickert oder in Schluchten gefallen ist.
 */
export function stepWater(g: WaterGrid, st: WaterState, dt: number): number {
  if (dt > 0.05) {
    let lost = 0, rest = dt;
    while (rest > 1e-6) { const d = Math.min(0.05, rest); lost += stepWater(g, st, d); rest -= d; }
    return lost;
  }
  const { cols, rows, cell } = g, { w, fall, edge, seep, wet } = st;
  const smooth = Math.min(1, dt * 6);
  let lost = 0;
  st.flip = !st.flip;
  // von unten nach oben: was unten Platz macht, kann im selben Schritt nachrutschen
  for (let y = rows - 1; y >= 0; y--) {
    for (let n = 0; n < cols; n++) {
      const x = st.flip ? n : cols - 1 - n;
      const i = y * cols + x;
      let a = w[i];
      let fl = 0, ed = 0, sp = 0;
      if (a > 0) {
        if (cell[i] !== W_OPEN) { lost += a; w[i] = a = 0; }
      }
      if (a > 0) {
        wet[i] = 1;
        const bottom = y === rows - 1;
        const j = i + cols;
        const below = bottom ? W_ROCK : cell[j];
        // 1. fallen
        if (below === W_CHASM) {
          const m = Math.min(a, WATER.FALL * dt);
          a -= m; lost += m; fl = m / dt;
        } else if (below === W_OPEN) {
          const m = Math.min(a, WATER.FALL * dt, Math.max(0, 1 - w[j]));
          if (m > 0) { a -= m; w[j] += m; fl = m / dt; }
        }
        const supported = below === W_ROCK || (below === W_OPEN && w[j] >= 0.999);
        // 2. seitlich ausgleichen (nur auf festem Grund oder auf vollem Wasser)
        if (supported && a > WATER.FILM) {
          for (const d of st.flip ? [-1, 1] : [1, -1]) {
            const xx = x + d;
            if (xx < 0 || xx >= cols) continue;
            const k = i + d;
            if (cell[k] === W_OPEN) {
              const diff = a - w[k];
              if (diff <= 0.004) continue;
              const m = diff * Math.min(0.5, WATER.SPREAD * dt) * 0.5;
              a -= m; w[k] += m;
            } else if (cell[k] === W_CHASM) {
              // über die Kante in die Schlucht
              const m = Math.min(a, a * Math.min(0.5, WATER.SPREAD * dt) * 0.6 + 0.02 * dt);
              a -= m; lost += m; ed += d * m / dt;
            }
          }
        }
        // 3. versickern (ganz unten zügig, sonst nur auf Fels-Boden langsam)
        if (supported && a > 0) {
          const rate = bottom ? WATER.SEEP_BOTTOM : below === W_ROCK ? WATER.SEEP_FLOOR : 0;
          if (rate > 0) {
            const m = Math.min(a, rate * dt * Math.min(1, 0.4 + a));
            a -= m; lost += m; sp = m / dt;
          }
          if (a < WATER.MIN) { lost += a; a = 0; }
        }
        w[i] = a;
      } else if (wet[i] > 0) wet[i] = Math.max(0, wet[i] - dt / WATER.WET_SEC);
      fall[i] += (fl - fall[i]) * smooth;
      edge[i] += (ed - edge[i]) * smooth;
      seep[i] += (sp - seep[i]) * smooth;
    }
  }
  return lost;
}

/**
 * Pegel einer Reihe zum Zeichnen: zusammenhängende Wasser-Zellen auf festem Grund bekommen einen gemeinsamen,
 * flachen Spiegel (Mittelwert). Gibt je Zelle den Pegel (0..1) zurück, 0 = nichts Stehendes.
 */
export function poolLevels(g: WaterGrid, st: WaterState, y: number, out: Float32Array): Float32Array {
  const { cols, rows, cell } = g, { w } = st;
  out.fill(0, 0, cols);
  const standing = (x: number) => {
    const i = y * cols + x;
    if (cell[i] !== W_OPEN || w[i] < 0.01) return false;
    if (y === rows - 1) return true;
    const j = i + cols;
    return cell[j] === W_ROCK || (cell[j] === W_OPEN && w[j] >= 0.98);
  };
  let x = 0;
  while (x < cols) {
    if (!standing(x)) { x++; continue; }
    let e = x, sum = 0;
    while (e < cols && standing(e)) { sum += w[y * cols + e]; e++; }
    const lvl = Math.min(1, sum / (e - x));
    for (let k = x; k < e; k++) out[k] = lvl;
    x = e;
  }
  return out;
}
