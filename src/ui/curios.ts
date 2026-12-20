// Kuriositäten-Kabinett: Sammelstelle der Easter Eggs (data/curios.ts). Erreichbar über das Erz-Album,
// sobald die erste Kuriosität gefunden ist. Fehlende stehen als „???“ mit einem vagen Tipp da.
import './curios.css';
import { hasAnim, spriteCanvas } from '../assets';
import { CURIO_BY_ID, CURIO_DATES, CURIO_DMG, CURIO_DMG_MAX, CURIO_MAIN, CURIOS, curioCount, curioDmg, curioText, dateCount, mainCount, type CurioDef } from '../data/curios';
import { pct } from '../format';
import type { GameState } from '../state';
import { esc, openModal } from './modal';

/** Knopf für den Kopf des Erz-Albums (leer, solange nichts gefunden ist). */
export function cabinetButton(s: GameState, onOpen: () => void): HTMLElement | null {
  const n = curioCount(s);
  if (!n) return null;
  const fresh = CURIOS.some(d => s.curio.found[d.id] && !s.curio.seen[d.id]);
  const b = document.createElement('button');
  b.className = 'cabbtn' + (fresh ? ' fresh' : '');
  b.innerHTML = `<span class="cico"></span>Kuriositäten-Kabinett <b>${mainCount(s)} / ${CURIO_MAIN.length}</b>${fresh ? '<em>NEU</em>' : ''}`;
  const first = CURIOS.find(d => s.curio.found[d.id]);
  if (first && hasAnim('curio', first.id)) b.querySelector('.cico')!.appendChild(spriteCanvas('curio', first.id, 2));
  b.addEventListener('click', onOpen);
  return b;
}

export function openCabinet(s: GameState, back?: () => void) {
  const n = mainCount(s), nd = dateCount(s);
  const p = openModal(`
    <h2>Kuriositäten-Kabinett</h2>
    <p>Seltsame Funde. Manche kommen einem bekannt vor …
    Jede bringt +${pct(CURIO_DMG)} Schaden (höchstens +${pct(CURIO_DMG_MAX)}).</p>
    <div class="cabhead"><b>${n} / ${CURIO_MAIN.length} gefunden</b><span class="bar"><i style="width:${((n / CURIO_MAIN.length) * 100).toFixed(1)}%"></i></span>
      <b>Bonus: +${pct(curioDmg(s) - 1)} Schaden</b></div>
    <div class="cabgrid"></div>
    <h3 class="cabcal">Kalender-Funde <small>${nd} / ${CURIO_DATES.length}</small></h3>
    <p class="cabcalp">Die kommen nur an ganz bestimmten Tagen ins Dorf. Wer sie verpasst, kann es nächstes Jahr wieder versuchen.</p>
    <div class="cabgrid cabdates"></div>
    ${back ? '<button class="cabback">← Zurück zum Album</button>' : ''}`);
  const fill = (grid: Element, list: CurioDef[]) => list.forEach((d, i) => {
    const at = s.curio.found[d.id];
    const el = document.createElement('section');
    el.className = 'cab' + (at ? '' : ' locked') + (at && !s.curio.seen[d.id] ? ' fresh' : '');
    el.style.setProperty('--cc', d.color);
    el.style.setProperty('--tilt', `${(((i * 7) % 5) - 2) * 0.6}deg`);
    el.innerHTML = `<div class="cpic"></div><div class="ctext">
      <h3>${at ? esc(d.name) : '???'}</h3>
      <p>${at ? esc(curioText(d, s.curio.by[d.id])) : esc(d.after && !s.curio.found[d.after] ? 'Hier geht eine andere Geschichte weiter. Erst muss sie anfangen …' : d.hint)}</p>
      ${d.after && s.curio.found[d.after] ? `<small>Fortsetzung von „${esc(CURIO_BY_ID[d.after]?.name || '')}“</small>` : ''}
      ${at ? `<small>gefunden am ${new Date(at).toLocaleDateString('de-DE')}${s.curio.by[d.id] ? ` von ${esc(s.curio.by[d.id])}` : ''}</small>` : ''}
    </div>`;
    const pic = el.querySelector('.cpic')!;
    if (hasAnim('curio', d.id)) {
      const cv = spriteCanvas('curio', d.id, 4);
      if (!at) cv.style.filter = 'brightness(0) opacity(.5)';
      pic.appendChild(cv);
    } else pic.textContent = at ? '★' : '?';
    grid.appendChild(el);
  });
  fill(p.querySelector('.cabgrid')!, CURIO_MAIN);
  fill(p.querySelector('.cabdates')!, CURIO_DATES);
  for (const d of CURIOS) if (s.curio.found[d.id]) s.curio.seen[d.id] = Date.now();
  p.querySelector('.cabback')?.addEventListener('click', () => back?.());
}
