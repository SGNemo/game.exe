// Runde 38: Helden-Krümel – großer Fund-Moment und Helden-Buch (Daten in data/helden.ts).
import { hasSheet, spriteCanvas } from '../assets';
import { HELDEN, HELD_BY_ID, type Held } from '../data/helden';
import type { Game } from '../world/game';
import { esc, isModalOpen, openModal } from './modal';
import { sfx } from '../sfx';

const SCALE = 6;

function heroPic(h: Held, anim = 'idle', scale = SCALE, dark = false): HTMLCanvasElement {
  const sheet = hasSheet(h.sheet) ? h.sheet : 'krumel';
  const c = spriteCanvas(sheet, anim, scale, hasSheet(h.sheet) ? undefined : h.color);
  if (dark) {
    const g = c.getContext('2d')!;
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#20142e';
    g.fillRect(0, 0, c.width, c.height);
  }
  c.classList.add('hd-pic');
  return c;
}

/** Der große Moment: ein Held schließt sich an. Wartet, bis kein anderes Fenster/Pack offen ist. */
export function showHeroFind(game: Game, h: Held) {
  if (isModalOpen() || document.querySelector('.packstage')) { setTimeout(() => showHeroFind(game, h), 800); return; }
  const p = openModal(`
    <div class="hd-find" style="--hd:${h.color}">
      <p class="hd-kicker">Ein Held schließt sich an!</p>
      <div class="hd-stage"><div class="hd-rays"></div><div class="hd-slot"></div></div>
      <h2 class="hd-name">${esc(h.name)}</h2>
      <p class="hd-title">${esc(h.title)}</p>
      <p class="hd-story">${esc(h.story)}</p>
      <div class="hd-skill"><b>${esc(h.skill)}</b><span>${esc(h.skillText)}</span></div>
      <p class="hd-note">Einzelstück: gräbt ab jetzt für immer mit, auch nach dem Kernbruch.</p>
      <button class="hd-ok">Willkommen, ${esc(h.name.split(' ')[0])}!</button>
    </div>`);
  p.classList.add('hdpanel');
  p.querySelector('.hd-slot')!.appendChild(heroPic(h, 'cheer'));
  p.querySelector('.hd-ok')!.addEventListener('click', () => (p.querySelector('.close') as HTMLElement)?.click());
  sfx('unlock');
  void game;
}

/** Helden-Buch: gefundene mit Geschichte, fehlende als Schatten mit Hinweis, wo sie warten. */
export function renderHelden(game: Game, ziel: HTMLElement) {
  const found = game.s.helden ?? [];
  const rows = HELDEN.map(h => {
    const has = found.includes(h.id);
    const where = `wartet ab ${h.depth} m${h.kern ? `, nach ${h.kern} ${h.kern === 1 ? 'Kernbruch' : 'Kernbrüchen'}` : ''}`;
    return `<div class="hd-row${has ? '' : ' hd-miss'}" style="--hd:${h.color}" data-id="${h.id}">
      <div class="hd-rpic"></div>
      <div class="hd-rtxt">
        <h3>${has ? esc(h.name) : '???'}</h3>
        <p class="hd-title">${has ? esc(h.title) : esc(where)}</p>
        ${has ? `<p class="hd-story">${esc(h.story)}</p><div class="hd-skill"><b>${esc(h.skill)}</b><span>${esc(h.skillText)}</span></div>` : '<p class="hd-story">Irgendwo da unten wartet noch jemand.</p>'}
      </div></div>`;
  }).join('');
  ziel.innerHTML = `<p class="hd-sub">Einzelstücke mit eigenem Namen. Jeder wartet in einer bestimmten Tiefe und bleibt für immer.</p>
    <div class="hd-list">${rows}</div>`;
  ziel.querySelectorAll<HTMLElement>('.hd-row').forEach(el => {
    const h = HELD_BY_ID[el.dataset.id!];
    el.querySelector('.hd-rpic')!.appendChild(heroPic(h, 'idle', 4, !found.includes(h.id)));
  });
}
export function openHelden(game: Game, back?: () => void) {
  const p = openModal(`<h2>Helden-Krümel <span class="hd-count">${(game.s.helden ?? []).length}/${HELDEN.length}</span></h2>
    <div class="hd-buch"></div>${back ? '<button class="hd-back">Zurück</button>' : ''}`);
  p.classList.add('hdpanel');
  renderHelden(game, p.querySelector<HTMLElement>('.hd-buch')!);
  p.querySelector('.hd-back')?.addEventListener('click', () => back?.());
}
