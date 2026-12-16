// Runde 15: kleine Pixel-Symbole für Upgrade-Meilensteine (Stern, Krone) als Canvas, scharf skaliert.
const STAR = [
  '..#..',
  '..#..',
  '#####',
  '.###.',
  '.#.#.',
];
const CROWN = [
  '#.#.#',
  '#####',
  '#####',
];

/** Pixel-Symbol in Farbe c (dunkler Umriss rundherum). */
export function msIcon(kind: 'star' | 'crown', c: string): HTMLCanvasElement {
  const m = kind === 'crown' ? CROWN : STAR;
  const w = m[0].length + 2, h = m.length + 2;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.className = 'msi ' + kind;
  const x = cv.getContext('2d');
  if (!x) return cv;
  x.fillStyle = '#1a0f2c';
  for (let j = 0; j < m.length; j++) for (let i = 0; i < m[j].length; i++) if (m[j][i] === '#') x.fillRect(i, j, 3, 3);
  x.fillStyle = c;
  for (let j = 0; j < m.length; j++) for (let i = 0; i < m[j].length; i++) if (m[j][i] === '#') x.fillRect(i + 1, j + 1, 1, 1);
  // Glanz-Pixel oben links
  x.fillStyle = 'rgba(255,255,255,.75)';
  const fy = m.findIndex(r => r.includes('#')), fx = m[fy].indexOf('#');
  x.fillRect(fx + 1, fy + 1, 1, 1);
  return cv;
}
