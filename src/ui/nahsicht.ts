// Runde 51 (Kritiker-Paket 4): Leiste der Nahansicht in der Spielstube. ◀ Gerät ▶, „Ganze Stube“.
// Lage: unten mittig in der freien Fläche des Bilds (game.freeArea). Logik in world/nahsicht.ts.
import type { Game } from '../world/game';
import { GERAET_NAME } from '../world/nahsicht';
import { isModalOpen } from './modal';
import './nahsicht.css';

export function initNahsicht(game: Game) {
  const stage = document.getElementById('stage') ?? document.body;
  const el = document.createElement('div');
  el.id = 'nahbar';
  el.hidden = true;
  el.innerHTML = '<button class="nb-prev" title="Voriges Gerät (Pfeil links)">◀</button>'
    + '<span class="nb-name"></span><span class="nb-n"></span>'
    + '<button class="nb-next" title="Nächstes Gerät (Pfeil rechts)">▶</button>'
    + '<button class="nb-wide" title="Ganze Stube zeigen (Esc)">Ganze Stube</button>';
  stage.appendChild(el);
  const nm = el.querySelector('.nb-name') as HTMLElement, cnt = el.querySelector('.nb-n') as HTMLElement;
  const prev = el.querySelector('.nb-prev') as HTMLButtonElement, next = el.querySelector('.nb-next') as HTMLButtonElement;
  const stop = (e: Event) => { e.stopPropagation(); game.noteInput(); };
  el.addEventListener('pointerdown', stop);
  prev.addEventListener('click', e => { stop(e); game.nah.step(-1); });
  next.addEventListener('click', e => { stop(e); game.nah.step(1); });
  (el.querySelector('.nb-wide') as HTMLElement).addEventListener('click', e => { stop(e); game.nah.wide(); });
  let key = '';
  const place = () => {
    const f = game.freeArea?.() ?? { x0: 0, x1: game.viewW, y0: 0, y1: game.viewH };
    const k = `${Math.round(f.x0)}|${Math.round(f.x1)}|${Math.round(f.y1)}|${game.viewX}`;
    if (k === key) return;
    key = k;
    el.style.left = `${Math.round(game.viewX + (f.x0 + f.x1) / 2)}px`;
    el.style.bottom = `${Math.round(innerHeight - f.y1 + 16)}px`;
  };
  const show = () => {
    const cur = game.nah.cur;
    el.hidden = !cur;
    if (!cur) return;
    const order = game.nah.order();
    nm.textContent = GERAET_NAME[cur];
    cnt.textContent = order.length > 1 ? `${order.indexOf(cur) + 1}/${order.length}` : '';
    prev.hidden = next.hidden = order.length < 2;
    key = '';
    place();
  };
  game.nah.onChange = show;
  window.addEventListener('resize', () => { key = ''; if (game.nah.cur) place(); });
  window.addEventListener('keydown', e => {
    if (!game.nah.cur || (e.target as HTMLElement).closest?.('textarea, input')) return;
    if (isModalOpen() || document.querySelector('.packstage')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); game.nah.step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); game.nah.step(1); }
    else if (e.key === 'Escape') game.nah.wide();
  }, true);
  // Lage nachführen, falls Leisten auf-/zugehen
  setInterval(() => { if (game.nah.cur) place(); }, 500);
}
