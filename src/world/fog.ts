// Runde 18 (Wunsch der Person, nur Optik): „Fog of War“ im Untergrund.
// Sichtbar ist, was die Krümel schon aufgedeckt haben (offene Gänge, die von oben erreichbar sind), dazu 1-2 Blöcke
// dahinter. Weiter weg wird es weich schwarz. Unentdeckte Höhlen bleiben verborgen, bis ein Gang sie anschneidet;
// Seitenstollen hinter den Schluchten erst ab der Brücke. Keine Wirkung auf das Spiel (Bot/Balancing unverändert).

/** Kleinste Sicht auf das Feld, die der Nebel braucht (rein, damit testbar). */
export interface FogGrid {
  cols: number;
  rows: number;
  /** offen = begehbar (abgebaut, Höhle, Brücke) */
  isOpen(i: number): boolean;
  /** darf der Blick in diese Zelle wandern? (z. B. nicht in Seitenstollen ohne Brücke) */
  canSee(i: number): boolean;
  /** weitere bekannte Zellen (z. B. Krümel-Portale: die Höhle dahinter ist erreicht) */
  extra?: readonly number[];
  /** Spalten, in denen der Schacht von oben ins Feld führt (nur dort ist die Oberkante bekannt; ohne = alle) */
  entry?(x: number): boolean;
}

/** Abstand ab dem es ganz dunkel ist. */
export const FOG_CAP = 6;
/**
 * Größte Deckkraft ganz weit weg. Runde 31: nicht mehr ganz schwarz (neues Feld wirkte kaputt). Runde 32 (Person:
 * zu viel sichtbar): wieder fast dicht, nur die Form ist ganz dunkel zu erahnen.
 */
export const FOG_FAR = 0.97;
/** 26.12. (Person: man sieht die bedeckten Blöcke zu schnell): nur der freigelegte Block ist klar, schon der nächste liegt fast im Dunkeln. */
/** Deckkraft je Abstand zum Aufgedeckten (0 = aufgedeckt, 1 = sichtbar, ab 2 weich ins Dunkle; Wunsch der Person: einen Block früher). */
export const FOG_ALPHA = [0, 0, 0.82, 0.94, FOG_FAR, FOG_FAR, FOG_FAR];

/**
 * Abstand jeder Zelle zum Aufgedeckten (0 … FOG_CAP).
 * Aufgedeckt = offene Zellen, die über offene Zellen mit der Oberkante des Feldes verbunden sind.
 * Bekannt ist die Oberkante nur, wo der Schacht ins Feld führt (`entry`): unter dem Fels des Dorfes sieht man nichts.
 */
export function fogDistance(g: FogGrid, cap = FOG_CAP): Uint8Array {
  const { cols, rows } = g, n = cols * rows;
  const d = new Uint8Array(n).fill(cap);
  const q: number[] = [];
  const entry = (x: number) => !g.entry || g.entry(x);
  // 1) Flut vom Schacht aus durch offene Gänge
  for (let x = 0; x < cols && x < n; x++) if (entry(x) && g.isOpen(x) && g.canSee(x)) { d[x] = 0; q.push(x); }
  for (const i of g.extra ?? []) if (i >= 0 && i < n && d[i] !== 0 && g.isOpen(i)) { d[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % cols;
    for (let k = 0; k < 4; k++) {
      const j = k === 0 ? (x > 0 ? i - 1 : -1) : k === 1 ? (x < cols - 1 ? i + 1 : -1) : k === 2 ? i - cols : i + cols;
      if (j < 0 || j >= n || d[j] === 0 || !g.isOpen(j) || !g.canSee(j)) continue;
      d[j] = 0; q.push(j);
    }
  }
  // 2) wo der Schacht ins Feld führt, ist die Oberkante bekannt
  for (let x = 0; x < cols && x < n; x++) if (entry(x) && d[x] > 1) { d[x] = 1; q.push(x); }
  // 3) Abstand nach außen (durch alles, auch Fels und über die Schlucht: man sieht 1-2 Blöcke hinüber)
  for (let h = 0; h < q.length; h++) {
    const i = q[h], v = d[i] + 1;
    if (v >= cap) continue;
    const x = i % cols;
    for (let k = 0; k < 4; k++) {
      const j = k === 0 ? (x > 0 ? i - 1 : -1) : k === 1 ? (x < cols - 1 ? i + 1 : -1) : k === 2 ? i - cols : i + cols;
      if (j < 0 || j >= n || d[j] <= v) continue;
      d[j] = v; q.push(j);
    }
  }
  return d;
}

/** Licht lichtet den Nebel (Wunsch der Person): ganz klar bis zu diesem Anteil des Radius, dann weich ausblenden. */
export const LIGHT_INNER = 0.5;
/** Lichter zählen nur, wenn sie selbst im Aufgedeckten stehen (sonst würde eine Lampe in einer unentdeckten Höhle sie verraten). */
export const LIGHT_MAX_DIST = 1;
/**
 * Runde 32 (Person: hinter dem Nebel schienen Fackeln, Stege, Truhen durch): Licht lichtet nur den Rand am Aufgedeckten
 * (Abstand bis hier), nie tiefer – sonst leuchtet eine Fackel am Schluchtrand das ganze Areal dahinter aus.
 */
export const LIGHT_REACH_DIST = 2;
/** 26.12.: Licht hellt verdeckte Blöcke nur etwas auf, es deckt sie nicht mehr auf (über der Grenze von `hidden`). */
export const LIGHT_COVERED = 0.64;

/**
 * Deckkraft-Deckel je Zelle durch Licht (1 = kein Licht, 0 = ganz hell).
 * lights = flache Liste [Spalte, Reihe, Radius in Zellen, …] in Gitter-Koordinaten (Zellen-Mitte = x + 0.5).
 */
export function lightReveal(cols: number, rows: number, dist: Uint8Array, lights: ArrayLike<number>, out?: Float32Array): Float32Array {
  const n = cols * rows;
  const o = out && out.length === n ? out : new Float32Array(n);
  o.fill(1);
  for (let k = 0; k + 2 < lights.length; k += 3) {
    const lx = lights[k], ly = lights[k + 1], R = lights[k + 2];
    const cx = Math.floor(lx), cy = Math.floor(ly);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows || R <= 0) continue;
    if (dist[cy * cols + cx] > LIGHT_MAX_DIST) continue;
    const r0 = R * LIGHT_INNER, span = R - r0;
    const x0 = Math.max(0, Math.floor(lx - R)), x1 = Math.min(cols - 1, Math.floor(lx + R));
    const y0 = Math.max(0, Math.floor(ly - R)), y1 = Math.min(rows - 1, Math.floor(ly + R));
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - ly;
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - lx, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= R) continue;
        let a = d <= r0 ? 0 : (d - r0) / span;
        a = a * a * (3 - 2 * a); // weich
        const i = y * cols + x;
        if (dist[i] > LIGHT_REACH_DIST) continue;
        if (dist[i] > 1 && a < LIGHT_COVERED) a = LIGHT_COVERED;
        if (a < o[i]) o[i] = a;
      }
    }
  }
  return o;
}

/** Wie schnell sich Nebel lichtet bzw. schließt (Deckkraft je Sekunde). */
const CLEAR_RATE = 1.1, CLOSE_RATE = 1.2;
/** Rand neben dem Feld (Spalten), damit das Gestein daneben genauso ausblendet. */
export const FOG_MARGIN = 6;
/**
 * Runde 43 (Wunsch der Person: neben dem Feld nur Schwarz): liegt neben dem Feld Fels-Kulisse (`sideClear`),
 * dunkelt der Nebel dort nur bis `SIDE_DIM`; oben (unter dem Erdreich) über `SIDE_RAMP_TOP` Reihen weich aus dem
 * Dunkel, unten über `SIDE_RAMP_BOT` Reihen ganz klar, damit es an der Halle ohne Stufe weitergeht.
 */
export const SIDE_DIM = 0.3, SIDE_RAMP_TOP = 5, SIDE_RAMP_BOT = 6;

/** Deckkraft neben dem Feld in Feld-Reihe r von rows (rein). */
export function sideFog(r: number, rows: number): number {
  const ease = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
  const top = FOG_FAR + (SIDE_DIM - FOG_FAR) * ease((r + 0.5) / SIDE_RAMP_TOP);
  return top * ease((rows - 1 - r + 0.5) / SIDE_RAMP_BOT);
}

/**
 * Nebel-Ebene: eine kleine Leinwand mit einem Pixel je Zelle (Deckkraft), beim Zeichnen weich hochskaliert.
 * Neu berechnet nur, wenn sich das Feld ändert; Übergänge laufen sanft (kein Blinken).
 */
export class Fog {
  /** Schalter zum Vergleichen (?nebel=0 hinter der Adresse) */
  on = typeof location === 'undefined' || !/[?&]nebel=0/.test(location.search);
  private key = '';
  /** Runde 43: Fels-Kulisse neben dem Feld sichtbar lassen (setzt die Brett-Halle je Bild) */
  private sideOn = false;
  get sideClear() { return this.sideOn; }
  set sideClear(v: boolean) { if (v !== this.sideOn) { this.sideOn = v; this.dirty = true; } }
  private ver = -1;
  private at = -99;
  dist: Uint8Array = new Uint8Array(0);
  private cur = new Float32Array(0);
  private cv: HTMLCanvasElement | null = null;
  private img: ImageData | null = null;
  private dirty = true;
  private cols = 0;
  private rows = 0;
  /** Reihen Erdreich über dem Feld (Fels unter dem Dorf), die mit im Nebel-Gitter liegen */
  private top = 0;
  /** Licht-Deckel je Zelle (aus dem letzten Bild, siehe setLights) */
  private lit: Float32Array = new Float32Array(0);

  /** Deckkraft (0..1) über Zelle i, wie gerade gezeichnet. */
  alpha(i: number): number { return this.on ? this.cur[i + this.top * this.cols] ?? 0 : 0; }
  /** Zelle (fast) ganz im Dunkeln: dann auch kein Leuchten durchscheinen lassen. */
  hidden(i: number): boolean { return this.on && (this.cur[i + this.top * this.cols] ?? 0) > 0.6; }
  /** Deckkraft (0..1) im ganzen Gitter (Reihe 0 = Dorf-Boden); außerhalb: 0 */
  alphaAt(col: number, row: number): number {
    if (!this.on || col < 0 || col >= this.cols || row < 0 || row >= this.rows) return 0;
    return this.cur[row * this.cols + col] ?? 0;
  }
  /** wie hidden, aber Zeile/Spalte im ganzen Gitter (Reihe 0 = Dorf-Boden); außerhalb: false */
  hiddenAt(col: number, row: number): boolean {
    if (!this.on || col < 0 || col >= this.cols || row < 0 || row >= this.rows) return false;
    return (this.cur[row * this.cols + col] ?? 0) > 0.6;
  }
  /**
   * Lichter dieses Bildes (Fackeln, Laternen, Krümel …) in Gitter-Koordinaten: [Spalte, Reihe, Radius in Zellen, …].
   * Wirkt ab dem nächsten update (ein Bild später, merkt man nicht).
   */
  setLights(lights: ArrayLike<number>) {
    if (!this.on || !this.cols || this.dist.length !== this.cols * this.rows) return;
    this.lit = lightReveal(this.cols, this.rows, this.dist, lights, this.lit);
  }
  /** Reihen über dem Feld im Gitter */
  get topRows() { return this.top; }

  /**
   * Abstände holen (bei Feldwechsel sofort ohne Übergang), höchstens 4x je Sekunde neu.
   * Das Gitter beginnt `top` Reihen über dem Feld (am Dorf-Boden): so zählt das Ausblenden ab dem Dorf.
   */
  update(g: FogGrid, key: string, ver: number, time: number, dt: number, top = 0) {
    if (!this.on) return;
    const n = g.cols * g.rows;
    const fresh = key !== this.key || this.cur.length !== n || top !== this.top;
    if (fresh || (ver !== this.ver && time - this.at > 0.25) || time - this.at > 2) {
      this.dist = fogDistance(g);
      this.ver = ver; this.at = time;
      if (fresh) {
        this.key = key; this.cols = g.cols; this.rows = g.rows; this.top = top;
        this.cur = new Float32Array(n);
        for (let i = 0; i < n; i++) this.cur[i] = FOG_ALPHA[this.dist[i]] ?? FOG_FAR;
        this.lit = new Float32Array(0);
        this.img = null; this.dirty = true;
      }
    }
    // sanft zum Ziel
    const d = this.dist, c = this.cur, up = CLOSE_RATE * dt, down = CLEAR_RATE * dt;
    const lit = this.lit.length === n ? this.lit : null;
    for (let i = 0; i < n; i++) {
      let goal = FOG_ALPHA[d[i]] ?? FOG_FAR;
      if (lit && lit[i] < goal) goal = lit[i];
      const v = c[i];
      if (v === goal) continue;
      c[i] = v < goal ? Math.min(goal, v + up) : Math.max(goal, v - down);
      this.dirty = true;
    }
  }

  /**
   * Runde 22: Kanten weicher machen (Befund „treppig“). Weichzeichnen (1-2-1) der Deckkraft, damit der Rand zum Gestein
   * neben dem Feld und Ecken nicht Reihe für Reihe als Stufe sichtbar sind. Klare Zellen (Deckkraft 0) im Feld bleiben klar.
   */
  private blurBuf = new Uint8ClampedArray(0);
  private soften(px: Uint8ClampedArray, W: number, H: number, M: number) {
    const n = W * H;
    if (this.blurBuf.length !== n) this.blurBuf = new Uint8ClampedArray(n);
    const a = this.blurBuf;
    for (let i = 0; i < n; i++) a[i] = px[i * 4 + 3];
    for (let y = 0; y < H; y++) {
      const y0 = y > 0 ? y - 1 : y, y1 = y < H - 1 ? y + 1 : y;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const inField = x >= M && x < W - M;
        if (inField && a[i] === 0) continue; // Aufgedecktes bleibt klar
        const x0 = x > 0 ? x - 1 : x, x1 = x < W - 1 ? x + 1 : x;
        const r0 = y0 * W, r1 = y * W, r2 = y1 * W;
        const v = a[r0 + x0] + 2 * a[r0 + x] + a[r0 + x1]
          + 2 * a[r1 + x0] + 4 * a[i] + 2 * a[r1 + x1]
          + a[r2 + x0] + 2 * a[r2 + x] + a[r2 + x1];
        px[i * 4 + 3] = (v + 8) >> 4;
      }
    }
  }

  /** Nebel über das Feld legen (Welt-Koordinaten, Feld beginnt bei left/0). */
  draw(ctx: CanvasRenderingContext2D, left: number, block: number, viewX0: number, viewX1: number, _fieldH: number) {
    if (!this.on || !this.cols) return;
    const M = FOG_MARGIN, W = this.cols + M * 2, H = this.rows;
    if (!this.cv) this.cv = document.createElement('canvas');
    const cv = this.cv;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; this.img = null; }
    const x = cv.getContext('2d')!;
    if (!this.img) { this.img = x.createImageData(W, H); this.dirty = true; }
    if (this.dirty) {
      const px = this.img.data, c = this.cur, cols = this.cols;
      for (let y = 0; y < H; y++) {
        // Gestein neben dem Feld: unter dem Dorf weich ab dem Boden ausgeblendet, tiefer dunkel, zum Feldrand hin angeglichen
        const side = y < this.top ? Math.round(255 * (FOG_ALPHA[Math.min(FOG_CAP, y + 1)] ?? FOG_FAR))
          : Math.round(255 * (this.sideOn ? sideFog(y - this.top, H - this.top) : FOG_FAR));
        for (let xx = 0; xx < W; xx++) {
          const cx = xx - M;
          let a: number;
          if (cx >= 0 && cx < cols) a = Math.round(c[y * cols + cx] * 255);
          else {
            // zum Feldrand hin weich an die Randzelle angleichen
            const edge = c[y * cols + (cx < 0 ? 0 : cols - 1)] * 255, far = side;
            const k = (cx < 0 ? -cx : cx - cols + 1) / M;
            a = Math.round(edge + (far - edge) * Math.min(1, k * 1.5));
          }
          const o = (y * W + xx) * 4;
          px[o] = 6; px[o + 1] = 3; px[o + 2] = 14; px[o + 3] = a;
        }
      }
      this.soften(px, W, H, M);
      x.putImageData(this.img, 0, 0);
      this.dirty = false;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // eine halbe Zelle nach innen versetzt: Pixel-Mitte = Zellen-Mitte, Rand läuft weich über die Zellgrenze
    const y0 = -this.top * block;
    // Politur 25.12.: Mitte und Ränder stoßen genau auf einer Bildschirm-Pixel-Grenze aneinander. Vorher lagen sie 0,5 px
    // übereinander, das gab links und rechts eine feine dunkle Linie vom Dorfboden bis ganz nach unten.
    const m = ctx.getTransform(), L = left - M * block, R = left + (this.cols + M) * block;
    const Ls = (Math.ceil(m.a * L + m.e) - m.e) / m.a, Rs = (Math.floor(m.a * R + m.e) - m.e) / m.a;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Ls, y0, Rs - Ls, H * block);
    ctx.clip();
    ctx.drawImage(cv, 0, 0, W, H, L, y0, W * block, H * block);
    ctx.restore();
    // weiter draußen: die äußerste Spalte der Leinwand in die Breite ziehen, damit Höhe für Höhe genau dieselbe Deckkraft
    // weiterläuft (Runde 22: vorher eigener Verlauf, der an der Grenze eine sichtbare Kante/Stufe gab)
    if (viewX0 < Ls) ctx.drawImage(cv, 0, 0, 1, H, viewX0, y0, Ls - viewX0, H * block);
    if (viewX1 > Rs) ctx.drawImage(cv, W - 1, 0, 1, H, Rs, y0, viewX1 - Rs, H * block);
    ctx.restore();
  }
}
