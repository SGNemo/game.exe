// Runde 8: Ruhmeshalle-Fenster. Öffnet per Klick auf die Halle im Dorf (oder im Kern-Menü).
// Jeder besondere Krümel bekommt eine Ehrentafel: Bild, Name mit Beinamen, Level und warum er hier ist.
import { hasAnim, spriteCanvas } from '../assets';
import { FAME_REASONS, fameList, fameName, type FameWhy } from '../data/fame';
import { krumelLevel } from '../data/rewards';
import type { Game } from '../world/game';
import { esc, openModal } from './modal';
import { kindName, krumelPic } from './recap';

export function openFameHall(game: Game, after?: () => void) {
  const s = game.s;
  const list = fameList(s);
  const p = openModal(`
    <div class="fame">
      <h2 style="color:#ffd166">Ruhmeshalle</h2>
      <p class="rc-dim">Hier stehen deine besonderen Krümel – für immer, auch nach jedem Kernbruch. ${list.length} ${list.length === 1 ? 'Krümel' : 'Krümel'} geehrt.</p>
      <div class="fame-grid"></div>
      <p class="rc-dim fame-how">Wer kommt hierher? ${(Object.keys(FAME_REASONS) as FameWhy[]).map(w => `<b style="color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}</b> (${esc(FAME_REASONS[w].text)})`).join(' · ')}</p>
    </div>`, true, after);
  const grid = p.querySelector('.fame-grid')!;
  if (!list.length) grid.innerHTML = '<p class="rc-dim">Noch leer. Werde Meister mit einem Krümel, besiege einen Boss oder brich den Kern.</p>';
  for (const e of list) {
    const el = document.createElement('div');
    el.className = 'fame-card';
    const lvl = Math.max(e.lvl, krumelLevel(s.crew[e.kind]?.[e.slot] || 0));
    const plaque = hasAnim('fame_plaque', 'idle') ? spriteCanvas('fame_plaque', 'idle', 2) : null;
    if (plaque) { plaque.className = 'fame-plaque'; el.appendChild(plaque); }
    el.appendChild(krumelPic(e.kind, 5));
    const why = (Object.keys(FAME_REASONS) as FameWhy[]).filter(w => (e.why[w] || 0) > 0)
      .map(w => `<span class="fame-tag" style="border-color:${FAME_REASONS[w].color};color:${FAME_REASONS[w].color}">${esc(FAME_REASONS[w].name)}${(e.why[w] || 0) > 1 ? ' ×' + e.why[w] : ''}</span>`).join('');
    el.insertAdjacentHTML('beforeend', `<b class="fame-name">${esc(fameName(s, e))}</b>
      <small>${esc(kindName(e.kind))} · Level ${lvl} · seit ${new Date(e.at).toLocaleDateString('de-DE')}</small>
      <div class="fame-tags">${why}</div>`);
    grid.appendChild(el);
  }
}
