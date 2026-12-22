// Runde 49: Knopf „Geode offen“ neben dem Kugel-Knopf, solange man Kristalle wählen darf. Klick = Kamera fährt hin.
// Regeln in data/geode.ts, Ablauf im Feld in world/geode.ts, Aussehen in klang.css (.feldbox).
import { geodeArt, SELF_SEC, WAHL } from '../data/geode';
import { spriteCanvas } from '../assets';
import type { Game } from '../world/game';

const el = () => document.getElementById('geodebox') as HTMLButtonElement;
let key = '', pic = '';

export function initGeode(game: Game) {
  el().addEventListener('click', () => { if (game.geode.open) game.zoomTo(...game.geode.center(), 4.2 / game.fitZoom()); });
}

export function updateGeodeHud(game: Game) {
  const b = el(), g = game.geode, on = g.open;
  if (b.hidden === on) { b.hidden = !on; }
  if (!on) return;
  const k = g.now!, left = Math.ceil(g.left);
  if (pic !== k.art) {
    pic = k.art;
    b.querySelector('.kl-ico')!.replaceChildren(spriteCanvas('geode_kristall', `${k.art}_herz`, 2));
    b.style.setProperty('--art', geodeArt(k.art).color);
  }
  const txt = left ? `noch ${WAHL - k.picks.length} wählen · ${left} s` : 'Krümel greifen zu';
  if (txt !== key) {
    key = txt;
    b.querySelector('small')!.textContent = txt;
    b.querySelector<HTMLElement>('.fill')!.style.width = `${((g.left / SELF_SEC) * 100).toFixed(1)}%`;
    b.title = 'Klick hier: Die Kamera fährt zur Geode. Dann klick auf Kristalle. Einer ist der Herzkristall, er glimmt doppelt. Von dir genommen bringen sie dreimal so viel wie von den Krümeln.';
  }
  // Lage: im Stapel über dem Kugel-Knopf (#actdock, Runde 50), gesetzt in layerbar.ts
}
