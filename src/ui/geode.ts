// Runde 49: Knopf „Geode offen“ neben dem Kugel-Knopf, solange man Kristalle wählen darf. Klick = Kamera fährt hin.
// Regeln in data/geode.ts, Ablauf im Feld in world/geode.ts, Aussehen in klang.css (.feldbox).
import { geodeArt, SELF_SEC, WAHL } from '../data/geode';
import { spriteCanvas } from '../assets';
import type { Game } from '../world/game';

const el = () => document.getElementById('geodebox') as HTMLButtonElement;
let key = '', placedAt = -1e9, pic = '';

export function initGeode(game: Game) {
  el().addEventListener('click', () => { if (game.geode.open) game.zoomTo(...game.geode.center(), 4.2 / game.fitZoom()); });
}

export function updateGeodeHud(game: Game) {
  const b = el(), g = game.geode, on = g.open;
  if (b.hidden === on) { b.hidden = !on; placedAt = -1e9; }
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
    b.title = 'Klick hier: Die Kamera fährt zur Geode. Dann klick auf Kristalle. Einer ist der Herzkristall, er glimmt doppelt. Ohne dich nehmen die Krümel irgendwelche.';
  }
  const now = performance.now();
  if (now - placedAt < 1000) return;
  placedAt = now;
  const rect = (id: string) => document.getElementById(id)!.getBoundingClientRect(), r = rect('drop');
  if (!r.width) { b.style.visibility = 'hidden'; return; }
  b.style.visibility = '';
  const over = [rect('wurmbox'), rect('weltkraft'), rect('klangbox')].filter(q => q.height).map(q => q.top - 8);
  const right = r.left + r.width / 2 > innerWidth / 2, st = b.style;
  st.left = right ? '' : `${Math.round(r.right + 8)}px`;
  st.right = right ? `${Math.round(innerWidth - r.left + 8)}px` : '';
  st.bottom = `${Math.round(innerHeight - (over.length ? Math.min(...over) : r.bottom))}px`;
}
