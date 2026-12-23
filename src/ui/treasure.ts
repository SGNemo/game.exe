// Schätze-Menü (Fundstücke mit Seltenheit und Level) und, getrennt davon, der Ultra-Laden.
import { hasAnim, spriteCanvas } from '../assets';
import { RARITY } from '../data/cards';
import { levelProgress } from '../data/levels';
import { RELICS, ULTRAS } from '../data/treasure';
import type { Game } from '../world/game';
import { effectStep, esc, openModal } from './modal';

const ORDER = ['mythic', 'legendary', 'epic', 'rare', 'common'] as const;

/** Icon eines Fundstücks: eigenes Sprite (Sheet "relic"), sonst das allgemeine Fundstück-Erz. */
export function relicIcon(id: string, scale: number): HTMLCanvasElement {
  return hasAnim('relic', id) ? spriteCanvas('relic', id, scale) : spriteCanvas('ore', 'relic', scale);
}

export function openTreasureMenu(game: Game) {
  const s = game.s;
  const found = RELICS.filter(r => s.relics[r.id]).length;
  const p = openModal(`
    <h2>Fundstücke</h2>
    <p>Fundstücke im Feld steigen mit jedem Fund im Level (1, 3, 5, 10, 25 …). Gefunden: ${found} von ${RELICS.length}.</p>
    <div class="cards" id="relics"></div>
    <div class="row" style="margin-top:12px"><button id="to-ultra">Zum Ultra-Laden (${s.ultra} Ultra-Punkte)</button></div>`);
  p.querySelector('#to-ultra')!.addEventListener('click', () => openUltraMenu(game));
  const rl = p.querySelector('#relics')!;
  const list = [...RELICS].sort((a, b) => ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity));
  for (const r of list) {
    const copies = s.relics[r.id] || 0;
    const pr = levelProgress(copies);
    const rr = RARITY[r.rarity];
    const el = document.createElement('div');
    el.className = `card relic r-${r.rarity}` + (copies ? '' : ' unknown');
    el.innerHTML = `<span class="cl">${copies ? 'Lv ' + pr.level : ''}</span><span class="ic"></span>
      <span class="cn">${esc(copies ? r.name : '???')}</span>
      <span class="cr" style="color:${rr.color}">${rr.name}</span>
      <span class="ce">${esc(copies ? r.effect(pr.level) : 'noch nicht gefunden')}</span>
      ${copies ? `<span class="cbar${pr.next ? '' : ' max'}"><i style="width:${Math.round(pr.frac * 100)}%"></i><b>${pr.next ? `${copies}/${pr.next}` : 'MAX'}</b></span>` : ''}`;
    const ic = relicIcon(r.id, 4);
    if (!copies) ic.style.filter = 'brightness(0)';
    el.querySelector('.ic')!.appendChild(ic);
    rl.appendChild(el);
  }
}

export function openUltraMenu(game: Game) {
  const s = game.s;
  const p = openModal(`
    <h2>Ultra-Laden <span style="color:#b6f0ff">· ${s.ultra} Ultra-Punkte</span></h2>
    <p>Pro Feld sind nur wenige Ultra-Punkte versteckt. Man sieht sie erst, wenn die Krümel den Block freilegen.</p>
    <div class="cards" id="ultras"></div>`);
  const ul = p.querySelector('#ultras')!;
  for (const u of ULTRAS) {
    const lvl = s.ultraUps[u.id] || 0;
    const max = u.max !== undefined && lvl >= u.max;
    const cost = u.cost(lvl);
    const el = document.createElement('div');
    el.className = 'card r-epic';
    el.innerHTML = `<span class="cl">${lvl ? 'Lv ' + lvl : ''}</span><span class="ic"></span><span class="cn">${esc(u.name)}</span>
      <span class="ce">${!lvl ? esc(u.effect(1)) : max ? esc(u.effect(lvl)) : effectStep(u.effect(lvl), u.effect(lvl + 1))}</span>
      <button ${max || s.ultra < cost ? 'disabled' : ''}>${max ? 'MAX' : `${cost} Ultra`}</button>`;
    // Runde 53: eigenes Bild je Ultra-Upgrade (Sheet `ultra_icons`, 26×26)
    if (hasAnim('ultra_icons', u.id)) el.querySelector('.ic')!.appendChild(spriteCanvas('ultra_icons', u.id, 2));
    el.querySelector('button')!.addEventListener('click', () => {
      if (s.ultra < cost || max) return;
      s.ultra -= cost;
      s.ultraUps[u.id] = lvl + 1;
      game.refreshStats();
      openUltraMenu(game);
    });
    ul.appendChild(el);
  }
}
