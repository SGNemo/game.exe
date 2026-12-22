// Runde 47: Knopf „Weltenkraft“ neben dem Kugel-Knopf (gibt es ab dem ersten Weltenbruch). Zeigt Druse in der Farbe
// der Welt, Name der Kraft und das Laden als Balken; voll = Klick löst aus, sonst kommt sie nach einer Minute von selbst.
import { weltArt } from '../data/weltfx';
import { KRAFT_SEC, KRAFT_WAIT, kraftReady, regelOf } from '../data/weltregel';
import type { Game } from '../world/game';
import { druseImage } from '../world/drusen';
import './weltkraft.css';

let shownArt = '', key = '', placedAt = -1e9;
const el = () => document.getElementById('weltkraft') as HTMLButtonElement;

export function initWeltKraft(game: Game) {
  el().addEventListener('click', () => { if (game.regel.kraft()) updateWeltKraft(game); });
}

export function updateWeltKraft(game: Game) {
  const b = el(), s = game.s, art = weltArt(s), R = regelOf(art?.id);
  const show = !!art && !!R;
  if (b.hidden === show) b.hidden = !show;
  if (!art || !R) return;
  if (shownArt !== art.id) {
    shownArt = art.id;
    b.querySelector('.wk-ico')!.replaceChildren(copy(druseImage(art.id, 1)));
    b.querySelector('b')!.textContent = R.kraft;
    b.style.setProperty('--wk', art.color);
    b.title = `Weltenkraft der ${art.name}: ${R.kraftText} Lädt in ${KRAFT_SEC / 60} Minuten, danach klicken. Nach ${KRAFT_WAIT} Sekunden löst sie von selbst aus.`;
  }
  const have = s.welt.kraft || 0, ready = kraftReady(s.welt);
  const left = Math.ceil(KRAFT_SEC - have);
  const txt = ready ? 'bereit: klicken!' : `lädt noch ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (txt !== key) {
    key = txt;
    b.querySelector('small')!.textContent = txt;
    b.querySelector<HTMLElement>('.fill')!.style.width = `${Math.min(100, have / KRAFT_SEC * 100).toFixed(1)}%`;
    b.classList.toggle('ready', ready);
  }
  // Lage: links neben dem Kugel-Knopf (bzw. rechts, wenn der links sitzt); Layout höchstens 1× je Sekunde abfragen
  const now = performance.now();
  if (now - placedAt < 1000) return;
  placedAt = now;
  const r = document.getElementById('drop')!.getBoundingClientRect();
  if (!r.width) { b.style.visibility = 'hidden'; return; }
  b.style.visibility = '';
  const right = r.left + r.width / 2 > innerWidth / 2, st = b.style;
  st.left = right ? '' : `${Math.round(r.right + 8)}px`;
  st.right = right ? `${Math.round(innerWidth - r.left + 8)}px` : '';
  st.bottom = `${Math.round(innerHeight - r.bottom)}px`;
}

function copy(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}
