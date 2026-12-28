// Runde 12: Sternenhimmel – Knopf ✦ bei den Zoom-Knöpfen (fährt hoch ins All, zeigt wartende Sterne) und
// Fenster „Sternenkarte“ mit allen Sternenbildern, ihren Boni und woher Sterne kommen. Logik: data/cosmos.ts.
import './cosmos.css';
import {
  completedCount, CONSTELLATIONS, cosmosBonus, dustTotal, isComplete, litIn, MILESTONES, nextMilestone, nextSlot, pickFocus, STARDUST_PER_STAR, starDay, TOTAL_STARS, type CosmosState,
} from '../data/cosmos';
import { isUnlocked } from '../data/unlocks';
import { SPACE_Y } from '../world/cosmos';
import type { Game } from '../world/game';
import { sfx } from '../sfx';
import { closeModal, esc, openModal } from './modal';
import { zeichen } from './zeichen';

let game: Game;
let btn: HTMLButtonElement | null = null;
let badge: HTMLElement | null = null;

export function initCosmos(g: Game) {
  game = g;
  btn = document.createElement('button');
  btn.id = 'skybtn';
  btn.hidden = true;
  btn.title = 'Sternenhimmel: hoch ins All schauen (nochmal klicken: Sternenkarte)';
  btn.setAttribute('aria-label', 'Sternenhimmel');
  btn.innerHTML = zeichen('funke', 1, 2) + '<em hidden></em>';
  badge = btn.querySelector('em');
  const box = document.getElementById('camctl');
  const ref = document.getElementById('expmap');
  if (box) box.insertBefore(btn, ref);
  btn.addEventListener('click', () => {
    g.userActed();
    // schon oben: Sternenkarte öffnen, sonst hochfahren
    if (g.camY < SPACE_Y - 60) openStarMap();
    else g.lookSky();
  });
  g.cosmos.onOpen = () => openStarMap();
}

/** Läuft mit dem HUD (10x pro Sekunde). */
export function updateCosmosHud(g: Game) {
  if (!btn) return;
  const on = isUnlocked(g.s, 'sterne');
  if (btn.hidden === on) {
    btn.hidden = !on;
    if (on) { btn.classList.remove('newly'); void btn.offsetWidth; btn.classList.add('newly'); }
  }
  const n = g.s.cosmos?.pending || 0;
  if (badge) {
    const t = String(n);
    if (badge.textContent !== t) badge.textContent = t;
    if (badge.hidden !== (n <= 0)) badge.hidden = n <= 0;
  }
  btn.classList.toggle('wait', n > 0);
}

/** Kleines Bild eines Sternenbilds (Pixel, gesetzte Sterne hell). */
function miniCanvas(ci: number, placed: CosmosState): HTMLCanvasElement {
  const c = CONSTELLATIONS[ci], S = 7, pad = 6;
  const w = Math.max(...c.pts.map(p => p[0])), h = Math.max(...c.pts.map(p => p[1]));
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * S + pad * 2); cv.height = Math.ceil(h * S + pad * 2);
  cv.className = 'cmini';
  const x = cv.getContext('2d')!;
  const lit = litIn(placed, ci), full = isComplete(placed, ci);
  const P = (i: number) => [Math.round(pad + c.pts[i][0] * S), Math.round(pad + c.pts[i][1] * S)];
  for (const [a, b] of c.lines) {
    const on = a < lit && b < lit;
    const [ax, ay] = P(a), [bx, by] = P(b);
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 2));
    x.fillStyle = on ? (full ? '#ffe3a0' : '#9fc0ff') : '#3a3058';
    for (let i = 1; i < n; i++) if (on || i % 2 === 0) x.fillRect(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), 1, 1);
  }
  c.pts.forEach((_, i) => {
    const [px, py] = P(i);
    if (i < lit) { x.fillStyle = full ? '#fff3c8' : '#ffffff'; x.fillRect(px - 1, py - 1, 3, 3); x.globalAlpha = 0.5; x.fillRect(px - 2, py, 5, 1); x.fillRect(px, py - 2, 1, 5); x.globalAlpha = 1; }
    else { x.fillStyle = '#5a5080'; x.fillRect(px, py, 1, 1); }
  });
  return cv;
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

export function openStarMap() {
  const s = game.s, c = s.cosmos;
  const done = completedCount(c), b = cosmosBonus({ cosmos: { ...c, night: -1 } }); // ohne den Bonus dieser Nacht
  const next = nextSlot(c), nm = nextMilestone(s);
  const today = c.day === starDay();
  const dustLeft = STARDUST_PER_STAR - (dustTotal(s) - c.dust);
  const bon: string[] = [];
  if (b.dmg) bon.push(`+${pct(b.dmg)} Krümel-Kraft`);
  if (b.ore) bon.push(`+${pct(b.ore)} Erz`);
  if (b.speed) bon.push(`+${pct(b.speed)} Lauftempo`);
  if (b.xp) bon.push(`+${pct(b.xp)} Spieler-XP`);
  if (b.offlineH) bon.push(`+${String(b.offlineH).replace('.', ',')} h Offline-Zeit`);
  const msDone = MILESTONES.filter(m => c.ms[m.id]).length;
  const p = openModal(`
    <h2 class="ctitle">Sternenkarte</h2>
    <p class="cnote">${c.placed}/${TOTAL_STARS} Sterne · ${done}/${CONSTELLATIONS.length} Bilder voll. <b>Klick ein Bild an</b>, dann wächst es als Nächstes. Volle Bilder helfen für immer, und jede Nacht leuchtet eins über dem Dorf und wirkt viel stärker.</p>
    ${c.night >= 0 ? `<p class="cnight">${zeichen('mond')} Heute Nacht: ${esc(CONSTELLATIONS[c.night].name)} · ${esc(CONSTELLATIONS[c.night].nightText)}</p>` : ''}
    ${bon.length ? `<p class="cbonus">Dein Sternen-Bonus: ${bon.join(' · ')}</p>` : ''}
    <div class="csrc">
      <div><b>${zeichen(today ? 'haken' : 'funke')} Stern des Tages</b><small>${today ? 'heute schon da · morgen wieder' : 'kommt gleich'} · keine Serie, verpasste Tage sind egal</small></div>
      <div><b>${zeichen('funke')} Meilensteine ${msDone}/${MILESTONES.length}</b><small>${nm ? 'nächster: ' + esc(nm.text) : 'alle geschafft'}</small></div>
      <div><b>${zeichen('funke')} Sternenstaub</b><small>jede Nacht fällt ein Wunschstern ins Dorf, anklicken bringt mehr · noch ${Math.max(0, dustLeft)} bis zum nächsten Stern</small></div>
    </div>
    ${c.pending > 0 ? `<button id="cplace" class="big">Stern setzen (${c.pending} warten)</button>` : ''}
    <div class="cgrid" id="cgrid"></div>
    <button id="cgo">Zum Sternenhimmel schauen</button>`, true);
  const grid = p.querySelector('#cgrid')!;
  CONSTELLATIONS.forEach((d, ci) => {
    const lit = litIn(c, ci), full = isComplete(c, ci), cur = next?.ci === ci;
    const el = document.createElement('button');
    el.className = 'ccard' + (full ? ' full' : cur ? ' cur' : lit ? '' : ' far');
    el.disabled = full;
    el.appendChild(miniCanvas(ci, c));
    const t = document.createElement('div');
    t.innerHTML = `<b>${esc(d.name)}</b><small>${lit}/${d.pts.length} Sterne</small><small class="cbon">${full ? zeichen('haken') + ' ' : ''}${esc(d.bonusText)}</small><small class="cngt">${zeichen('mond')} ${esc(d.nightText)}</small>${cur ? '<small class="ccur">wächst als Nächstes</small>' : ''}`;
    el.addEventListener('click', () => { if (pickFocus(c, ci)) { sfx('click'); openStarMap(); } });
    el.appendChild(t);
    grid.appendChild(el);
  });
  p.querySelector('#cgo')?.addEventListener('click', () => { closeModal(); game.lookSky(); });
  p.querySelector('#cplace')?.addEventListener('click', () => {
    closeModal(); game.lookSky();
    setTimeout(() => { game.cosmos.place(true); }, 900);
  });
}
