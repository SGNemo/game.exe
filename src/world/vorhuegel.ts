// Erste Stunde (nur Optik): solange vor den fernen Bergen noch nichts steht, liegt dort ein Waldhügel. Vorher endeten die Berge
// an einer schnurgeraden Linie mit einem Streifen Himmel darunter. Rein gerechnet, ein umlaufendes Bild.
export const HUEGEL_W = 384, HUEGEL_H = 48;
/** So hoch steht der Hügel überall mindestens (die Berge enden 14 px über dem Boden). */
export const HUEGEL_MIN = 17;
/** Dunkel nach hell; 0 = leer. */
export const HUEGEL_PAL = ['', '#151029', '#1e1738', '#282046', '#332a55', '#443a69'];
const T = Math.PI * 2 / HUEGEL_W;
const zufall = (n: number) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
export const kamm = (x: number, reihe: number) => reihe
  ? Math.round(19 + 2 * Math.sin(x * T * 3 + 1) + 1.5 * Math.sin(x * T * 7))
  : Math.round(26 + 3.5 * Math.sin(x * T * 2) + 2 * Math.sin(x * T * 5 + 2));

export function huegelPixel(): Uint8Array {
  const W = HUEGEL_W, H = HUEGEL_H, p = new Uint8Array(W * H);
  const set = (x: number, hoch: number, c: number) => { if (hoch >= 0 && hoch < H) p[(H - 1 - hoch) * W + ((x % W) + W) % W] = c; };
  const tanne = (x: number, fuss: number, h: number, c: number) => {
    for (let k = 0; k < h; k++) { // von der Spitze nach unten, je drei Zeilen ein Kranz
      const w = Math.min(4, Math.floor(k / 3) + (k % 3 ? 1 : 0)), y = fuss + h - k;
      for (let d = -w; d <= w; d++) set(x + d, y, Math.abs(d) === w || k % 3 === 2 && d > 0 ? c - 1 : d < 0 ? c + 1 : c);
    }
  };
  for (const reihe of [0, 1]) {
    const c = reihe ? 3 : 2;
    for (let i = 0, x = 0; x < W - 4; i++) {
      const z = zufall(i + reihe * 200);
      if (Math.sin(x * T * 4 + reihe * 2) + z > 0.1) tanne(x, kamm(x, reihe) - 2, 7 + Math.floor(zufall(i + 57 + reihe * 200) * 6), c);
      x += 5 + Math.floor(z * 7);
    }
    for (let x = 0; x < W; x++) {
      const top = kamm(x, reihe);
      for (let y = 0; y <= top; y++) {
        const t = top - y, n = zufall(x * 7 + reihe);
        set(x, y, t === 0 ? c + 2 : t < 2 + n * 4 ? c + 1 : c); // Kante mit Licht, darunter Grasfransen
      }
    }
    // Büsche und Grasbüschel am Hang: Licht oben links, Schatten rechts und unten
    for (let i = 0; i < (reihe ? 34 : 14); i++) {
      const x = Math.floor(zufall(i * 3 + 400 + reihe) * W), y = 2 + Math.floor(zufall(i * 5 + 700 + reihe) * (kamm(x, reihe) - 8));
      if (i % 3) { set(x, y, c + 1); set(x + 1, y + 1, c + 1); set(x + 2, y, c + 1); set(x + 3, y + 1, c + 1); set(x + 1, y - 1, c - 1); set(x + 2, y - 1, c - 1); continue; }
      const r = 3 + Math.floor(zufall(i + 900) * 3);
      for (let d = -r; d <= r; d++) {
        const h = Math.round(Math.sqrt(r * r - d * d) * 0.9) + (d & 1);
        for (let q = 0; q <= h; q++) set(x + d, y + q, q === h ? (d < r / 2 ? c + 2 : c) : q === 0 || d > r / 2 ? c - 1 : (d + q) % 3 ? c : c + 1);
        if (Math.abs(d) < r - (i & 1) && (d + i) % 4) set(x + d, y - 1, c - 1);
      }
    }
  }
  return p;
}
