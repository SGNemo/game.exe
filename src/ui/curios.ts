// Kuriositäten-Kabinett: Sammelstelle der Easter Eggs (data/curios.ts). Erreichbar über das Erz-Album,
// sobald die erste Kuriosität gefunden ist. Fehlende stehen als „???“ mit einem vagen Tipp da.
import './curios.css';
import { drawSprite, hasAnim, spriteCanvas } from '../assets';
import { ausgestellt, istSchau, PLATZ_AB, stelleAus, stueckWirkung, THEMA_OF, THEMEN } from '../data/ausstellung';
import { sfx } from '../sfx';
import { CURIO_BY_ID, CURIO_DATES, CURIO_DMG, CURIO_DMG_MAX, CURIO_MAIN, CURIOS, curioCount, curioDmg, curioText, dateCount, mainCount, type CurioDef } from '../data/curios';
import { pct } from '../format';
import type { GameState } from '../state';
import { esc, openModal } from './modal';

/** linke obere Ecke der drei Fächer im Bild `forscher` (wie REGAL_FACH in world/village.ts) */
const FACH: [number, number][] = [[15, 9], [4, 34], [25, 34]];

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

const prozent = (v: number) => (v * 100).toFixed(1).replace('.', ',') + ' %';
/** Gewählter Regal-Platz */
let platz = 0;

/** Runde 49: das Regal vom Forscherhaus, groß: Platz wählen, dann unten „Ausstellen“. */
function regal(s: GameState, redraw: () => void): HTMLElement {
  const n = curioCount(s), ids = ausgestellt(s.curio), schau = istSchau(ids);
  const box = document.createElement('div');
  box.className = 'fsregal';
  if (platz >= ids.length) platz = 0;
  const Z = 5, c = document.createElement('canvas');
  c.width = 46 * Z; c.height = 60 * Z; c.className = 'fsbild';
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawSprite(ctx, 'forscher', 'idle', 0, 52 * Z, 30 * Z, { scale: Z, frame: 0 });
  FACH.forEach(([x, y], i) => {
    if (ids[i] && hasAnim('curio', ids[i])) drawSprite(ctx, 'curio', ids[i], 0, (x + 8) * Z, (y + 8) * Z, { scale: Z, frame: 0 });
    if (i === platz && ids.length) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Z; ctx.strokeRect((x - 0.5) * Z, (y - 0.5) * Z, 17 * Z, 17 * Z); }
  });
  c.addEventListener('click', e => {
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 46, y = (e.clientY - r.top) / r.height * 60;
    const i = y < 30 ? 0 : x < 23 ? 1 : 2;
    if (i < ids.length) { platz = i; redraw(); }
  });
  box.appendChild(c);
  const side = document.createElement('div');
  side.className = 'fsplaetze';
  side.innerHTML = PLATZ_AB.map((ab, i) => {
    const id = ids[i];
    if (!id) return `<div class="fsplatz leer"><b>Platz ${i + 1}</b><small>ab ${ab === 1 ? 'dem ersten Fund' : `${ab} Funden`}</small></div>`;
    const t = THEMEN[THEMA_OF[id]];
    return `<button class="fsplatz${i === platz ? ' on' : ''}" data-i="${i}" style="--c:${t.color}"><b>${esc(CURIO_BY_ID[id].name)}</b><span>${t.name}: +${prozent(stueckWirkung(id, n, schau))} ${t.text}</span></button>`;
  }).join('') + `<p class="fsinfo">${schau ? '<b>Themen-Schau!</b> Drei gleiche Themen wirken 25 % stärker.' : 'Drei gleiche Themen wirken zusammen 25 % stärker.'} Jeder neue Fund macht alle Stücke stärker.</p>`;
  side.querySelectorAll<HTMLElement>('[data-i]').forEach(b => b.addEventListener('click', () => { platz = Number(b.dataset.i); redraw(); }));
  box.appendChild(side);
  return box;
}

/** Kabinett in ein Element zeichnen. onChange = Ausstellung geändert (Werte neu rechnen). */
export function renderCabinet(p: HTMLElement, s: GameState, onChange?: () => void, back?: () => void) {
  const n = mainCount(s), nd = dateCount(s), ids = ausgestellt(s.curio), redraw = () => renderCabinet(p, s, onChange, back);
  const all = curioCount(s);
  p.innerHTML = `
    <div class="cabhead"><b>${n} / ${CURIO_MAIN.length} gefunden</b><span class="bar"><i style="width:${((n / CURIO_MAIN.length) * 100).toFixed(1)}%"></i></span>
      <b title="Je Fund +${pct(CURIO_DMG)}, höchstens +${pct(CURIO_DMG_MAX)}">Sammel-Bonus: +${pct(curioDmg(s) - 1)} Schaden</b></div>
    <div class="cabgrid"></div>
    <h3 class="cabcal">Kalender-Funde <small>${nd} / ${CURIO_DATES.length}</small></h3>
    <p class="cabcalp">Die kommen nur an ganz bestimmten Tagen ins Dorf. Wer sie verpasst, kann es nächstes Jahr wieder versuchen.</p>
    <div class="cabgrid cabdates"></div>
    ${back ? '<button class="cabback">← Zurück zum Album</button>' : ''}`;
  if (all) p.prepend(regal(s, redraw));
  else { const e = document.createElement('p'); e.textContent = 'Noch ist das Regal leer. Ganz selten taucht beim Graben etwas Seltsames auf …'; p.prepend(e); }
  const fill = (grid: Element, list: CurioDef[]) => [...list].sort((a, b) => (s.curio.found[b.id] ? 1 : 0) - (s.curio.found[a.id] ? 1 : 0)).forEach((d, i) => {
    const at = s.curio.found[d.id], t = THEMEN[THEMA_OF[d.id]], steht = ids.includes(d.id);
    const el = document.createElement('section');
    el.className = 'cab' + (at ? '' : ' locked') + (at && !s.curio.seen[d.id] ? ' fresh' : '') + (steht ? ' steht' : '');
    el.style.setProperty('--cc', d.color);
    el.style.setProperty('--tilt', `${(((i * 7) % 5) - 2) * 0.6}deg`);
    el.innerHTML = `<div class="cpic"></div><div class="ctext">
      <h3>${at ? esc(d.name) : '???'}</h3>
      <p>${at ? esc(curioText(d, s.curio.by[d.id])) : esc(d.after && !s.curio.found[d.after] ? 'Hier geht eine andere Geschichte weiter. Erst muss sie anfangen …' : d.hint)}</p>
      ${d.after && s.curio.found[d.after] ? `<small>Fortsetzung von „${esc(CURIO_BY_ID[d.after]?.name || '')}“</small>` : ''}
      ${at ? `<small>gefunden am ${new Date(at).toLocaleDateString('de-DE')}${s.curio.by[d.id] ? ` von ${esc(s.curio.by[d.id])}` : ''}</small>` : ''}
      ${at && t ? `<div class="cabwirk" style="--c:${t.color}"><span>${t.name}: +${prozent(stueckWirkung(d.id, all))} ${t.text}</span>${steht ? '<em>steht im Regal</em>' : `<button data-show="${d.id}">Ausstellen</button>`}</div>` : ''}
    </div>`;
    const pic = el.querySelector('.cpic')!;
    if (hasAnim('curio', d.id)) {
      const cv = spriteCanvas('curio', d.id, 4);
      if (!at) cv.style.filter = 'brightness(0) opacity(.5)';
      pic.appendChild(cv);
    } else pic.textContent = at ? '★' : '?';
    el.querySelector('[data-show]')?.addEventListener('click', () => { if (stelleAus(s.curio, d.id, platz)) { sfx('card'); onChange?.(); redraw(); } });
    grid.appendChild(el);
  });
  fill(p.querySelector('.cabgrid')!, CURIO_MAIN);
  fill(p.querySelector('.cabdates')!, CURIO_DATES);
  for (const d of CURIOS) if (s.curio.found[d.id]) s.curio.seen[d.id] = Date.now();
  p.querySelector('.cabback')?.addEventListener('click', () => back?.());
}

export function openCabinet(s: GameState, back?: () => void, onChange?: () => void) {
  const p = openModal('<h2>Kuriositäten-Kabinett</h2><div class="cabbody"></div>');
  renderCabinet(p.querySelector('.cabbody')!, s, onChange, back);
}
