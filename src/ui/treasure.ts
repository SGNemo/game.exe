// Schätze-Menü: gefundene Fundstücke und der Ultra-Laden.
import { spriteCanvas } from '../assets';
import { RELICS, ULTRAS } from '../data/treasure';
import type { Game } from '../world/game';
import { esc, openModal } from './modal';

export function openTreasureMenu(game: Game) {
  const s = game.s;
  const p = openModal(`
    <h2>Schätze</h2>
    <p>Im Feld sind Fundstücke vergraben und pro Feld nur wenige Ultra-Punkte versteckt. Beides siehst du erst, wenn die Krümel den Block freilegen.</p>
    <h3>Ultra-Laden <span style="color:#b6f0ff">· ${s.ultra} Ultra-Punkte</span></h3>
    <div class="cards" id="ultras"></div>
    <h3>Fundstücke</h3>
    <div class="cards" id="relics"></div>`);
  const ul = p.querySelector('#ultras')!;
  for (const u of ULTRAS) {
    const lvl = s.ultraUps[u.id] || 0;
    const max = u.max !== undefined && lvl >= u.max;
    const cost = u.cost(lvl);
    const el = document.createElement('div');
    el.className = 'card r-epic';
    el.innerHTML = `<span class="cl">${lvl ? 'Lv ' + lvl : ''}</span><span class="cn">${esc(u.name)}</span>
      <span class="ce">${esc(lvl ? u.effect(lvl) : 'noch nicht gekauft')}${max ? '' : ` → ${esc(u.effect(lvl + 1))}`}</span>
      <button ${max || s.ultra < cost ? 'disabled' : ''}>${max ? 'MAX' : `${cost} Ultra`}</button>`;
    el.querySelector('button')!.addEventListener('click', () => {
      if (s.ultra < cost || max) return;
      s.ultra -= cost;
      s.ultraUps[u.id] = lvl + 1;
      game.refreshStats();
      openTreasureMenu(game);
    });
    ul.appendChild(el);
  }
  const rl = p.querySelector('#relics')!;
  for (const r of RELICS) {
    const n = s.relics[r.id] || 0;
    const el = document.createElement('div');
    el.className = 'card' + (n ? ' r-legendary' : ' unknown');
    el.innerHTML = `<span class="cl">${n ? '×' + n : ''}</span><span class="ic"></span><span class="cn">${esc(n ? r.name : '???')}</span><span class="ce">${esc(n ? r.effect(n) : 'noch nicht gefunden')}</span>`;
    const ic = spriteCanvas('ore', 'relic', 4);
    if (!n) ic.style.filter = 'brightness(0)';
    el.querySelector('.ic')!.appendChild(ic);
    rl.appendChild(el);
  }
}
