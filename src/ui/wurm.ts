// Runde 48: Grabwurm in der Bedienung: Kasten neben dem Kugel-Knopf (Losschicken, Futter) und das Futter-Fenster.
// Regeln in data/wurm.ts, Ablauf im Feld in world/wurm.ts.
import { canFeed, FUTTER, mealCost, meals, WURM_MEALS, WURM_SEC, WURM_WAIT, wurmArt, wurmLen, wurmName, wurmOre, wurmReady, wurmSide, type Futter } from '../data/wurm';
import { drawSprite, spriteCanvas } from '../assets';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { closeModal, openModal } from './modal';
import './wurm.css';

const ICO: Record<Futter, string> = { stein: 'stone', zahnrad: 'cog', glibber: 'glibber' };
const el = () => document.getElementById('wurmbox') as HTMLElement;
let key = '', art = '', placedAt = -1e9;

/** Klick auf „Losschicken“: zielen, noch ein Klick bricht ab. Ist das Feld nicht im Bild, fährt die Kamera hin. */
function aim(game: Game) {
  const w = game.wurm;
  if (!w.on || w.digging || !wurmReady(w.state)) return;
  w.aim = !w.aim;
  if (w.aim) {
    const f = game.field, [, top] = game.toScreen(0, 0), [, bottom] = game.toScreen(0, f.height);
    if (bottom < game.viewH * 0.3 || top > game.viewH * 0.7 || game.zoom < 1.2) game.focus('field');
  }
  updateWurmHud(game);
}

export function initWurm(game: Game) {
  const b = el();
  b.querySelector('.wb-go')!.addEventListener('click', () => { if (wurmReady(game.wurm.state)) aim(game); else openWurm(game); });
  b.querySelector('.wb-feed')!.addEventListener('click', () => openWurm(game));
  game.wurm.onOpen = () => openWurm(game);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && game.wurm.aim) { game.wurm.aim = false; updateWurmHud(game); } });
}

export function updateWurmHud(game: Game) {
  const b = el(), W = game.wurm;
  if (b.hidden === W.on) b.hidden = !W.on;
  if (!W.on) return;
  const w = W.state, a = wurmArt(w), ready = wurmReady(w);
  if (a !== art) { art = a; b.querySelector('.wb-ico')!.replaceChildren(spriteCanvas('wurm', `${a}_idle`, 2)); }
  const left = Math.max(0, Math.ceil(WURM_SEC - w.load)), hungry = FUTTER.some(f => canFeed(w, game.s.mats, f.id));
  const txt = W.digging ? 'gräbt gerade' : W.aim ? 'Klick ins Feld!' : ready ? 'losschicken!' : `ruht noch ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const k = `${txt}|${hungry}|${wurmName(w)}`;
  if (k !== key) {
    key = k;
    b.querySelector('b')!.textContent = wurmName(w);
    b.querySelector('small')!.textContent = txt;
    b.querySelector<HTMLElement>('.fill')!.style.width = `${W.digging ? 0 : Math.min(100, w.load / WURM_SEC * 100).toFixed(1)}%`;
    b.classList.toggle('ready', ready && !W.digging);
    b.classList.toggle('aim', W.aim);
    b.classList.toggle('hungry', hungry);
    b.querySelector<HTMLElement>('.wb-go')!.title = ready
      ? `Klick hier, dann ins Feld: Der Wurm gräbt dorthin. Sonst gräbt er nach ${WURM_WAIT} Sekunden von selbst.`
      : 'Nach dem Graben ruht der Wurm zweieinhalb Minuten.';
    b.querySelector<HTMLElement>('.wb-feed')!.title = hungry ? 'Er hat Hunger: Futter aussuchen' : 'Futter und Können ansehen';
  }
  const now = performance.now();
  if (now - placedAt < 1000) return;
  placedAt = now;
  const r = document.getElementById('drop')!.getBoundingClientRect(), wk = document.getElementById('weltkraft')!.getBoundingClientRect();
  if (!r.width) { b.style.visibility = 'hidden'; return; }
  b.style.visibility = '';
  const right = r.left + r.width / 2 > innerWidth / 2, st = b.style;
  st.left = right ? '' : `${Math.round(r.right + 8)}px`;
  st.right = right ? `${Math.round(innerWidth - r.left + 8)}px` : '';
  st.bottom = `${Math.round(innerHeight - (wk.height ? wk.top - 8 : r.bottom))}px`;
}

/** Der ganze Wurm, liegend: Schwanz, Ringe je Mahlzeit, Kopf. */
function portrait(game: Game): HTMLCanvasElement {
  const w = game.wurm.state, a = wurmArt(w), n = 4 + meals(w), c = document.createElement('canvas'), S = 5;
  c.width = (30 + n * 7) * S; c.height = 26 * S;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let k = 0; k <= n; k++) {
    const x = (9 + k * 7) * S, y = (17 - (k % 2 ? 1 : 0)) * S;
    drawSprite(ctx, 'wurm', k ? `${a}_body` : `${a}_tail`, 0, x, y, { scale: S, frame: k ? (k < n * 0.3 ? 2 : k < n * 0.6 ? 1 : 0) : 0 });
  }
  drawSprite(ctx, 'wurm', `${a}_side`, 0, (15 + n * 7) * S, 13 * S, { scale: S, frame: 0 });
  return c;
}

export function openWurm(game: Game) {
  const W = game.wurm;
  if (!W.on) return;
  W.aim = false;
  const w = W.state, n = meals(w), eaten = FUTTER.flatMap(f => Array<string>(w.eat[f.id]).fill(ICO[f.id]));
  const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
  const p = openModal(`<h2>${wurmName(w)}</h2>
    <div class="wf-top"><div class="wf-pic"></div>
      <div class="wf-stats"><span>Gang <b>${wurmLen(w)} Blöcke</b></span><span>Seiten <b>+${wurmSide(w)} Blöcke</b></span><span>Erz <b>×${num(wurmOre(w))}</b></span></div></div>
    <p>Futter macht ihn größer. Was er am meisten frisst, das wird er. Beim Kernbruch schlüpft ein neuer.</p>
    <div class="wf-meals" title="Mahlzeiten in diesem Lauf">${Array.from({ length: WURM_MEALS }, (_, i) => `<i>${eaten[i] ? `<span class="matico ${eaten[i]}"></span>` : ''}</i>`).join('')}<small>${n >= WURM_MEALS ? 'Er ist satt.' : `${n} von ${WURM_MEALS} Mahlzeiten`}</small></div>
    <div class="wf-food">${FUTTER.map(f => {
      const c = mealCost(w, f.id), have = Math.floor(game.s.mats[f.id] || 0);
      return `<div class="wf-card"><div class="wf-ico" data-art="${f.id}"></div><b>${f.name}</b><span>${f.effect[0].toUpperCase() + f.effect.slice(1)}</span>
        ${c === null ? '' : `<small class="${have >= c ? 'ok' : ''}"><span class="matico ${ICO[f.id]}"></span>${fmt(have)} / ${fmt(c)}</small>`}
        <button data-f="${f.id}" ${canFeed(w, game.s.mats, f.id) ? '' : 'disabled'}>${c === null ? 'satt' : 'Füttern'}</button></div>`;
    }).join('')}</div>
    <div class="row wf-foot"><button class="primary" id="wf-go" ${wurmReady(w) && !W.digging ? '' : 'disabled'}>Losschicken</button><small>${W.digging ? 'Er gräbt gerade.' : wurmReady(w) ? 'Danach ins Feld klicken.' : 'Er ruht noch.'}</small></div>`);
  p.classList.add('wurmpanel');
  p.querySelector('.wf-pic')!.appendChild(portrait(game));
  for (const d of p.querySelectorAll<HTMLElement>('.wf-ico')) d.appendChild(spriteCanvas('wurm', `${d.dataset.art}_idle`, 3));
  for (const b of p.querySelectorAll<HTMLButtonElement>('[data-f]')) b.addEventListener('click', () => { if (W.feed(b.dataset.f as Futter)) openWurm(game); });
  p.querySelector('#wf-go')!.addEventListener('click', () => { closeModal(); aim(game); });
}
