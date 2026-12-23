// Runde 7: Karten-Fusion (3 gleiche Karten -> 1 Shiny) mit großer Animation auf der Pack-Bühne.
// Ablauf: drei Kopien erscheinen, zittern, wirbeln zusammen, weißer Blitz, die Shiny-Karte springt mit
// Regenbogen-Glanz, Konfetti und Sternen heraus. "Alle fusionieren" spielt eine schnelle Kette.
import { hasAnim } from '../assets';
import { CARD_BY_ID, RARITY, type CardDef } from '../data/cards';
import {
  FUSE_COST, fusable, fusableCount, fuse, fuseAll, fusedOf, MAX_STARS, shinyCards, shinyProgress, shinySets,
  SHINY_MAX, SHINY_STEPS, shinyText, spareCopies, totalStars, type FuseResult,
} from '../data/fusion';
import type { GameState } from '../state';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { esc } from './modal';
import { zeichen } from './zeichen';
import {
  banner, bigCard, cardUnit, closeStage, confetti, fitCard, flashScreen, loopCanvas, makeStage, openPackMenu, shake,
} from './packs';

const RAINBOW = ['#ff4fb4', '#ffd04d', '#5cf07a', '#3ff0dc', '#5ab0ff', '#bd6bff', '#ffffff'];

/** Sterne als Text (★ voll, ☆ leer). */
export function starLine(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, SHINY_MAX - stars));
}

/** Shiny-Look auf eine große Karte legen: Regenbogen-Folie, Sterne oben, glitzernder Rahmen. */
export function addShinyLook(el: HTMLElement, stars: number, u: number) {
  el.classList.add('shiny');
  el.style.setProperty('--stars', String(stars));
  if (hasAnim('card_shiny', 'shiny')) {
    for (const a of ['shiny', 'border', 'sparkle']) {
      if (!hasAnim('card_shiny', a)) continue;
      const foil = loopCanvas('card_shiny', a, u);
      foil.className = 'sfoil s-' + a;
      el.appendChild(foil);
    }
  } else {
    const f = document.createElement('i');
    f.className = 'shinyfoil';
    el.appendChild(f);
  }
  const b = document.createElement('span');
  b.className = 'pstars';
  b.innerHTML = zeichen('stern', stars, 'calc(4 * var(--u))') + zeichen('stern_leer', Math.max(0, SHINY_MAX - stars), 'calc(4 * var(--u))');
  b.title = `Shiny ${stars} von ${SHINY_MAX} Sternen`;
  el.appendChild(b);
}

/** Fusions-Knopf unter einer Album-Karte (nur wenn genug freie Kopien da sind). */
export function addFuseButton(el: HTMLElement, game: Game, def: CardDef) {
  const s = game.s;
  const n = fusable(s, def.id);
  const spare = spareCopies(s, def.id);
  const fz = fusedOf(s, def.id);
  const pr = shinyProgress(fz);
  const tip = `Glanz: ${spare % FUSE_COST} von ${FUSE_COST} (Doppelte verschmelzen beim Öffnen von selbst)` + (fz ? ` · ${fz} Fusionen, ${pr.next ? `nächster Stern bei ${pr.next}` : 'alle Sterne'}` : '');
  el.title = (el.title ? el.title + '\n' : '') + tip;
  if (n <= 0) {
    // kleine Anzeige, wie weit es bis zur nächsten Fusion ist
    const m = document.createElement('span');
    m.className = 'fusemeter';
    m.innerHTML = `<i style="width:${Math.round(((spare % FUSE_COST) / FUSE_COST) * 100)}%"></i>`;
    m.title = `${spare % FUSE_COST} von ${FUSE_COST} freien Kopien bis zur nächsten Fusion`;
    el.appendChild(m);
    return;
  }
  const b = document.createElement('button');
  b.className = 'fusebtn';
  b.innerHTML = `Fusion${n > 1 ? ` ×${n}` : ''}`;
  if (hasAnim('card_fusion', 'ready')) b.prepend(loopCanvas('card_fusion', 'ready', 1));
  else b.insertAdjacentHTML('afterbegin', zeichen('funke') + ' ');
  b.title = `Alte Doppelte: 3 gleiche Karten verschmelzen zu Glanz (${n}× möglich). Neue Doppelte verschmelzen von selbst.`;
  b.addEventListener('click', e => { e.stopPropagation(); fuseScene(game, def.id); });
  el.appendChild(b);
}

/** Kasten oben im Album: Überblick und "Alle fusionieren". */
export function fusionPanel(s: GameState): string {
  const ready = fusableCount(s);
  const stars = totalStars(s.fused);
  return `<div class="fusionbox">
    <div class="fz-ico"></div>
    <div>
      <b class="rainbow">Karten-Fusion</b>
      <details class="fzinfo"><summary>Wie geht Fusion?</summary><p>Das geht von selbst: Ziehst du eine Karte doppelt, füllt sie ihren Glanz-Balken.
      Je 3 Extra-Kopien verschmelzen beim Öffnen zu Glanz, die Karte wird eine <b class="rainbow">Shiny-Karte</b>.
      Das Karten-Level bleibt gleich. Mehr Fusionen geben Sterne (bei ${SHINY_STEPS.join(', ')} Fusionen),
      jeder Stern gibt etwas Schaden, ein Set ganz in Shiny wirkt 20 % stärker.</p></details>
      <div class="fz-stats"><span>${shinyCards(s.fused)} Shiny-Karten</span><span>${stars} / ${MAX_STARS()} Sterne</span>
        <span>${shinySets(s.fused)} Shiny-Sets</span><span>${esc(shinyText(s.fused))}</span></div>
    </div>
    <button class="primary fz-all" id="f-all" ${ready ? '' : 'disabled'}>${ready ? `Alte Doppelte verschmelzen (${ready})` : 'Verschmilzt von selbst'}</button>
  </div>`;
}

// ---------------------------------------------------------------- Einzel-Fusion
function fuseScene(game: Game, id: string) {
  const def = CARD_BY_ID[id];
  const s = game.s;
  if (!def || fusable(s, id) <= 0) return;
  const level = s.cards[id] || 1, copies = s.cardCopies[id] || 0;
  const res = fuse(s, id, 1)!;
  game.refreshStats();
  const u = cardUnit(3, 0.4);
  const scene = makeStage('fusion');
  scene.innerHTML = `<div class="dim"></div><div class="hint">Fusion!</div><div class="fzarena"></div><div class="after"></div>`;
  const arena = scene.querySelector<HTMLElement>('.fzarena')!;
  const cw = 40 * u, gap = Math.round(cw * 0.25);
  const trio: HTMLElement[] = [];
  for (let i = 0; i < 3; i++) {
    const c = bigCard(def, copies, level, u, false, res.starsBefore);
    c.classList.add('fzcopy');
    c.style.left = `calc(50% + ${(i - 1) * (cw + gap)}px - ${cw / 2}px)`;
    arena.appendChild(c);
    trio.push(c);
    requestAnimationFrame(() => fitCard(c));
    c.animate([{ transform: 'translateY(60vh) rotate(0deg) scale(.6)', opacity: 0 }, { transform: 'translateY(0) rotate(0deg) scale(1)', opacity: 1 }],
      { duration: 420, delay: i * 120, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' });
  }
  setTimeout(() => sfx('card', 0.9), 0);
  setTimeout(() => sfx('card', 1.05), 120);
  setTimeout(() => sfx('card', 1.2), 240);
  // 1) zittern mit steigendem Ton
  setTimeout(() => { trio.forEach(c => c.classList.add('fzshake')); sfx('riser'); }, 650);
  // 2) zusammen wirbeln
  setTimeout(() => {
    trio.forEach((c, i) => {
      const dx = (1 - i) * (cw + gap);
      c.animate([{ transform: 'translate(0,0) rotate(0) scale(1)' }, { transform: `translate(${dx * 0.6}px,-4vh) rotate(${(i - 1) * 200}deg) scale(.9)`, offset: 0.6 },
        { transform: `translate(${dx}px,0) rotate(${(i - 1) * 540}deg) scale(.4)`, opacity: 0.2 }],
      { duration: 700, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' });
    });
    sfx('heartbeat');
    if (hasAnim('card_fusion', 'fuse')) {
      const sw = loopCanvas('card_fusion', 'fuse', Math.max(3, Math.round(u * 1.4)));
      sw.className = 'fzswirl';
      arena.appendChild(sw);
      setTimeout(() => sw.remove(), 1150);
    }
  }, 1350);
  // 3) Blitz und Shiny-Karte
  setTimeout(() => {
    trio.forEach(c => c.remove());
    flashScreen('#fff', 500, 0.95);
    shake(scene, true);
    const shiny = bigCard(def, copies, level, Math.round(u * 1.15), false, res.starsAfter);
    shiny.classList.add('fzresult');
    arena.appendChild(shiny);
    requestAnimationFrame(() => fitCard(shiny));
    const rays = document.createElement('div');
    rays.className = 'rays burst fzrays';
    arena.prepend(rays);
    shiny.animate([{ transform: 'translateX(-50%) scale(.2) rotate(-12deg)', filter: 'brightness(4)' },
      { transform: 'translateX(-50%) scale(1.15) rotate(3deg)', filter: 'brightness(1.6)', offset: 0.6 },
      { transform: 'translateX(-50%) scale(1) rotate(0)', filter: 'brightness(1)' }], { duration: 650, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'both' });
    const r = shiny.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    confetti(cx, cy, 70, RAINBOW, 14, 1.3);
    setTimeout(() => confetti(cx, cy, 40, RAINBOW, 10, 0.8), 380);
    const newStar = res.starsAfter > res.starsBefore;
    banner(scene, newStar ? (res.starsAfter === 1 ? 'SHINY!' : `${res.starsAfter} STERNE!`) : 'FUSION!', '255,255,255', newStar);
    sfx('holo');
    if (newStar) setTimeout(() => sfx(res.starsAfter >= 3 ? 'legendary' : 'epic'), 260);
    scene.querySelector('.hint')!.classList.add('gone');
    finish(game, scene, def, res);
  }, 2100);
  scene.querySelector('.dim')!.addEventListener('click', () => { if (scene.classList.contains('finished')) closeStage(); });
}

function finish(game: Game, scene: HTMLElement, def: CardDef, res: FuseResult) {
  scene.classList.add('dealt', 'finished');
  const s = game.s;
  const more = fusable(s, def.id), any = fusableCount(s);
  const pr = shinyProgress(res.after);
  const after = scene.querySelector('.after')!;
  after.innerHTML = `<div class="packsum"><span class="tag fz">${esc(def.name)} · Shiny ${zeichen('stern', res.starsAfter)}</span>
      <span class="tag">${pr.next ? `${res.after} / ${pr.next} Fusionen bis Stern ${pr.stars + 1}` : 'alle Sterne!'}</span>
      <span class="tag up2">${esc(shinyText(s.fused))}</span></div>
    <div class="row">${more ? `<button class="primary" id="fz-again">Nochmal (${more})</button>` : ''}
      ${any && !more ? `<button class="primary" id="fz-all">Alle fusionieren (${any})</button>` : ''}
      <button id="fz-album">Album</button><button id="fz-back">Weiterspielen</button></div>`;
  after.querySelector('#fz-again')?.addEventListener('click', () => fuseScene(game, def.id));
  after.querySelector('#fz-all')?.addEventListener('click', () => fuseAllScene(game));
  after.querySelector('#fz-album')!.addEventListener('click', () => closeStage(() => openPackMenu(game)));
  after.querySelector('#fz-back')!.addEventListener('click', () => closeStage());
  (after.querySelector<HTMLElement>('#fz-again') || after.querySelector<HTMLElement>('#fz-back'))?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- Alle auf einmal
export function fuseAllScene(game: Game) {
  const s = game.s;
  const before = new Map(Object.entries(s.fused || {}));
  const results = fuseAll(s);
  if (!results.length) return;
  game.refreshStats();
  // seltenste und neue Sterne zuletzt (Höhepunkt am Ende)
  const rank = (r: FuseResult) => ['common', 'rare', 'epic', 'legendary', 'mythic'].indexOf(CARD_BY_ID[r.id].rarity) + (r.starsAfter > r.starsBefore ? 4 : 0);
  results.sort((a, b) => rank(a) - rank(b));
  const scene = makeStage('fusion fzall');
  const n = results.length;
  const u = Math.max(3, Math.min(cardUnit(Math.min(n, 8), 0.3), cardUnit(Math.min(n, 6), 0.26)));
  scene.innerHTML = `<div class="dim"></div><div class="hint">${n} Karten verschmelzen …</div><div class="fzgrid"></div><div class="after"></div>`;
  const grid = scene.querySelector<HTMLElement>('.fzgrid')!;
  const step = Math.max(110, Math.min(380, 2600 / n));
  results.forEach((r, i) => {
    setTimeout(() => {
      const def = CARD_BY_ID[r.id];
      const c = bigCard(def, s.cardCopies[r.id] || 0, s.cards[r.id] || 1, u, false, r.starsAfter);
      const wrap = document.createElement('div');
      wrap.className = 'fzcell';
      wrap.appendChild(c);
      if (r.n > 1) wrap.insertAdjacentHTML('beforeend', `<em class="fzn">×${r.n}</em>`);
      grid.appendChild(wrap);
      requestAnimationFrame(() => fitCard(c));
      wrap.animate([{ transform: 'scale(.2) rotate(-20deg)', filter: 'brightness(5)', opacity: 0 }, { transform: 'scale(1.12)', filter: 'brightness(1.5)', opacity: 1, offset: 0.6 },
        { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });
      const rr = wrap.getBoundingClientRect();
      const newStar = r.starsAfter > r.starsBefore;
      confetti(rr.left + rr.width / 2, rr.top + rr.height / 2, newStar ? 26 : 10, newStar ? RAINBOW : [RARITY[def.rarity].color, '#fff'], newStar ? 4 : 0, 0.7);
      sfx(newStar ? 'holo' : 'card', 0.9 + Math.min(0.8, i * 0.04));
      if (i === n - 1) {
        setTimeout(() => {
          flashScreen('#fff', 380, 0.7);
          banner(scene, 'FUSION KOMPLETT!', '255,255,255', true);
          sfx('legendary');
          finishAll(game, scene, results, before);
        }, 350);
      }
    }, 300 + i * step);
  });
  scene.querySelector('.dim')!.addEventListener('click', () => { if (scene.classList.contains('finished')) closeStage(); });
}

function finishAll(game: Game, scene: HTMLElement, results: FuseResult[], _before: Map<string, number>) {
  scene.classList.add('dealt', 'finished');
  scene.querySelector('.hint')!.classList.add('gone');
  const s = game.s;
  const fusions = results.reduce((a, r) => a + r.n, 0);
  const newShiny = results.filter(r => r.starsBefore === 0).length;
  const newStars = results.reduce((a, r) => a + (r.starsAfter - r.starsBefore), 0);
  const after = scene.querySelector('.after')!;
  after.innerHTML = `<div class="packsum"><span class="tag fz">${fusions} Fusionen</span>${newShiny ? `<span class="tag">${newShiny} neue Shiny-Karten</span>` : ''}
      ${newStars ? `<span class="tag up2">+${newStars} Sterne</span>` : ''}<span class="tag up2">${esc(shinyText(s.fused))}</span></div>
    <div class="row"><button class="primary" id="fz-album">Album</button><button id="fz-back">Weiterspielen</button></div>`;
  after.querySelector('#fz-album')!.addEventListener('click', () => closeStage(() => openPackMenu(game)));
  after.querySelector('#fz-back')!.addEventListener('click', () => closeStage());
  after.querySelector<HTMLElement>('#fz-album')?.focus({ preventScroll: true });
}
