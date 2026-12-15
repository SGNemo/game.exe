// Pixel-Icons der Münzstufen (src/coins.ts), im Code gezeichnet: 10×10-Pixelkarten mit 4 Tönen.
// o = Umriss, d = dunkel, m = mittel, h = hell, . = durchsichtig.
// Liefert Canvas-Bilder fürs Spielfeld (Schwebe-Zahlen) und CSS-Klassen .coin.c<N> fürs HUD.
import { COIN_TIERS, coinSplit, type CoinTier } from '../coins';
import { fmt } from '../format';

const MAPS: Record<CoinTier['shape'], string[]> = {
  // Erz-Brocken (Stufe 0)
  ore: [
    '..........',
    '...oooo...',
    '..ommmmo..',
    '.ommhmmmo.',
    '.omhhmdmo.',
    'ommmmmddmo',
    'omdmmmmdmo',
    'oddmmddddo',
    '.oddddddo.',
    '..oooooo..',
  ],
  // Münze mit Rand und Prägung
  coin: [
    '...oooo...',
    '.oohhhhoo.',
    '.ohmmmmdo.',
    'ohmmhhmmdo',
    'ohmhddhmdo',
    'ohmhddhmdo',
    'ohmmhhmmdo',
    '.ommmmmdo.',
    '.oodddddo.',
    '...oooo...',
  ],
  // geschliffener Edelstein
  gem: [
    '..........',
    '..oooooo..',
    '.ohhmmhmo.',
    'ohhmmhmmdo',
    'oooooooooo',
    '.ommhmmdo.',
    '..omhmdo..',
    '...omdo...',
    '....oo....',
    '..........',
  ],
  // Kristall-Säule
  crystal: [
    '....oo....',
    '...ohmo...',
    '..ohhmmo..',
    '..ohmmdo..',
    '..ohmmdo..',
    '.oohmmdoo.',
    'ohmohmdomo',
    'ohmohmdodo',
    '.oo.oo.oo.',
    '..........',
  ],
  // Stern
  star: [
    '....oo....',
    '...ohho...',
    '...ohmo...',
    'oooohmoooo',
    'ohhhhmmmdo',
    '.ohmmmmdo.',
    '..ohmmdo..',
    '.ohmdomdo.',
    '.omdo.odo.',
    '.oo....oo.',
  ],
  // Kosmos-Kugel mit Ring
  orb: [
    '...oooo...',
    '..ohhmmo..',
    '.ohhmmmdo.',
    'oooooooooo',
    'hhmmmmmmhh',
    'oooooooooo',
    '.ommmmddo.',
    '..ommddo..',
    '...oooo...',
    '..........',
  ],
};

const SIZE = 10;
const cache: HTMLCanvasElement[] = [];

/** Canvas (10×10) für eine Stufe. */
export function coinCanvas(t: number): HTMLCanvasElement {
  if (cache[t]) return cache[t];
  const tier = COIN_TIERS[t] || COIN_TIERS[0];
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const x = c.getContext('2d')!;
  const map = MAPS[tier.shape];
  const col: Record<string, string> = { o: tier.pal[0], d: tier.pal[1], m: tier.pal[2], h: tier.pal[3] };
  for (let y = 0; y < SIZE; y++) for (let i = 0; i < SIZE; i++) {
    const ch = map[y][i];
    if (ch === '.') continue;
    x.fillStyle = col[ch];
    x.fillRect(i, y, 1, 1);
  }
  cache[t] = c;
  return c;
}

let styled = false;
/** CSS-Klassen .coin.c0 … .cN mit den Icons als Bild einhängen (einmal beim Start). */
export function installCoinCss() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  let css = '';
  COIN_TIERS.forEach((tier, t) => {
    css += `.coin.c${t}{background-image:url(${coinCanvas(t).toDataURL()});--coin:${tier.color}}\n`;
  });
  const el = document.createElement('style');
  el.id = 'coin-css';
  el.textContent = css;
  document.head.appendChild(el);
}

/** HTML: Zahl + Icon, z. B. für Fenster und Meldungen. */
export function coinHtml(value: string, t: number): string {
  return `<span class="coinnum" style="color:${COIN_TIERS[t].color}">${value}</span><i class="coin c${t}" title="${COIN_TIERS[t].name}"></i>`;
}

/** Beliebige große Zahl als HTML: ab 1 Mio in Münzstufen mit kleinem Icon (Splitter, XP, Kernsplitter …). */
export function numHtml(n: number): string {
  const { t, v } = coinSplit(n);
  return t ? `${fmt(v)}<i class="coin sm c${t}" title="${COIN_TIERS[t].name}"></i>` : fmt(v);
}
