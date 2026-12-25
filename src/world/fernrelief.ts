// Relief der fernsten Bergkette (nur Optik): Grate mit Licht von links und Schatten rechts, Schneereste oben, Dunst am Fuß.
// Rein: Stufe je Pixel, 0 = nichts, 1 = Schatten, 2 = tiefer Schatten, 3 = Licht, 4 = helle Kante. Farbe kommt vom Himmel darunter.
import { runAll, type Job } from './slicejob';

const h2 = (a: number, b: number, c: number) => { const v = Math.sin(a * 127.1 + b * 269.5 + c * 53.7) * 43758.5453; return v - Math.floor(v); };
const weich = (x: number, y: number, s: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b;
};
export const RELIEF_H = 160;
/** Höhe eines Grats: Rücken laufen vom Kamm schräg nach unten und verzweigen sich. */
const grat = (x: number, y: number) => {
  const wx = x + (weich(x / 40, y / 26, 3) - 0.5) * 26, t = 1 - Math.abs(weich(wx / 27, y / 62, 5) * 2 - 1), f = 1 - Math.abs(weich((wx + y * 0.4) / 11, y / 24, 9) * 2 - 1);
  return t + f * 0.32;
};
/** Bild x0..x0+w, unterste Zeile = Horizont. kamm(x) = Höhe der Bergkette. */
export const reliefPixel = (x0: number, w: number, kamm: (x: number) => number): Uint8Array => runAll(reliefJob(x0, w, kamm));
/** Dasselbe in Häppchen: am Stück hielt jeder Abschnitt beim ersten Blick ins Dorf das Bild an. */
export function* reliefJob(x0: number, w: number, kamm: (x: number) => number): Job<Uint8Array> {
  const out = new Uint8Array(w * RELIEF_H);
  for (let i = 0; i < w; i++) {
    if ((i & 7) === 7) yield;
    const x = x0 + i, top = kamm(x), links = kamm(x - 4), rechts = kamm(x + 4);
    for (let y = 26; y <= top && y < RELIEF_H; y++) { // darunter verschluckt der Dunst alles
      const t = top - y, d = (grat(x + 1.5, y) - grat(x - 1.5, y)) * 3 + (rechts - links) * 0.02 + (h2(x, y, 1) - 0.5) * 0.12;
      let v = d > 0.3 ? 3 : d < -0.42 ? 2 : d < -0.2 ? 1 : 0;
      if (t < 2) v = rechts >= links ? 4 : 3;
      else if (t < 13 * weich(x / 9, 2, 21) && v !== 2) v = v === 1 ? 0 : 4; // Schneereste
      if (y < 58 && h2(x >> 1, y >> 1, 7) > (y - 26) / 32) v = 0; // unten verschluckt der Dunst alles
      out[(RELIEF_H - y) * w + i] = v;
    }
  }
  return out;
}
