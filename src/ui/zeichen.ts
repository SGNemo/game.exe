// Runde 53 (Paket „Icons und Zeichen“, Wunsch der Person: Stil überall gleich): kleine Pixel-Zeichen
// (Sheet `zeichen`, 9×9, dunkler Rand, Licht oben links) statt Schriftzeichen wie ★ ♥ ♪ 🔒 ✕ aus der
// Schrift des Computers. Ein Bild-Pixel = ein CSS-Pixel; die Fenster sind schon mit `zoom: var(--ui)`
// vergrößert, also ganzzahlig wie alles andere. 9 px ist etwa die Höhe der Großbuchstaben daneben.
// Fehlt das Sheet (noch nicht geladen), steht das alte Schriftzeichen da.
import { hasAnim, spriteCanvas } from '../assets';

export type Zeichen =
  | 'stern' | 'stern_leer' | 'herz' | 'note' | 'schloss' | 'kreuz' | 'haken' | 'funke' | 'splitter'
  | 'zahnrad' | 'mond' | 'raute' | 'geschenk' | 'verbot' | 'pfeil_r' | 'pfeil_l';

/** Schriftzeichen, das das Bild ersetzt (Rückfall und Text für Vorleser). */
export const ZEICHEN_TEXT: Record<Zeichen, string> = {
  stern: '★', stern_leer: '☆', herz: '♥', note: '♪', schloss: '🔒', kreuz: '✕', haken: '✓', funke: '✦',
  splitter: '✧', zahnrad: '⚙', mond: '☾', raute: '◆', geschenk: '🎁', verbot: '⊘', pfeil_r: '▶', pfeil_l: '◀',
};

const URL = new Map<Zeichen, string>();
const CANVAS = new Map<string, HTMLCanvasElement>();

function url(z: Zeichen): string | null {
  let u = URL.get(z);
  if (u) return u;
  if (!hasAnim('zeichen', z)) return null;
  u = spriteCanvas('zeichen', z, 1).toDataURL();
  URL.set(z, u);
  return u;
}

/** Feste Größe 9 × 9 (im Fenster mit dem UI-Faktor gezoomt). Kein CSS nötig. */
const STYLE = 'width:9px;height:9px;image-rendering:pixelated;vertical-align:-1px;display:inline-block;margin:0 1px';

/** HTML für ein Zeichen, zum Einsetzen in innerHTML. `n` wiederholt es (z. B. drei Sterne), `mal` = 2 für Knöpfe,
 *  oder eine CSS-Länge für Dinge, die mit ihrem Fenster wachsen (Karten mit `--u`). */
export function zeichen(z: Zeichen, n = 1, mal: 1 | 2 | string = 1): string {
  if (n <= 0) return '';
  const u = url(z);
  if (!u) return ZEICHEN_TEXT[z].repeat(n);
  const big = (w: string) => STYLE.replace('width:9px;height:9px', `width:${w};height:${w}`).replace('vertical-align:-1px', 'vertical-align:middle');
  const st = mal === 1 ? STYLE : mal === 2 ? big('18px') : big(mal);
  return `<img src="${u}" alt="${ZEICHEN_TEXT[z]}" draggable="false" style="${st}">`.repeat(n);
}

/** Setzt ein Zeichen (mit Text dahinter) in ein Element, wo vorher textContent stand. */
export function setZeichen(el: HTMLElement, z: Zeichen, rest = ''): void {
  el.innerHTML = zeichen(z) + (rest ? ' ' + escText(rest.trimStart()) : '');
}

function escText(s: string): string {
  return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
}

/** Zeichen auf eine Leinwand malen (Spielwelt/Szenen), Mitte bei x, y, ganzzahliger Maßstab. */
export function drawZeichen(ctx: CanvasRenderingContext2D, z: Zeichen, x: number, y: number, scale = 1): boolean {
  if (!hasAnim('zeichen', z)) return false;
  const key = z + scale;
  let c = CANVAS.get(key);
  if (!c) { c = spriteCanvas('zeichen', z, scale); CANVAS.set(key, c); }
  ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2));
  return true;
}
