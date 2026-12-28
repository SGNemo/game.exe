// Runde 44 (Kritiker-Paket „HUD entrümpeln“, von der Person freigegeben): seltene HUD-Knöpfe (Dorfbrett, Schätze,
// Album, Erfolge) wohnen in einem Menü „Mehr“. Die Knöpfe bleiben dieselben Elemente (Ids, Zähler, hidden), sie
// werden nur umgehängt; so ändert sich in daily/collect/achievements nichts. Neues im Menü = Gold-Punkt am Knopf,
// bis man das Menü öffnet. Dazu ein sanfter Hinweis-Chip, wenn am Brett Münzen oder Würfe bzw. am Rad Drehungen
// warten: nur ein Angebot (Klick fährt hin), nie Pflicht, kein Blinken.
import type { Game } from '../world/game';
import { isUnlocked } from '../data/unlocks';
import { HUD_TIPS } from './hudtip';
import { gambleAutoOn } from '../data/gamblehand';
import { SLIM } from '../data/schlank';

/** Diese Knöpfe ziehen ins Menü „Mehr“ (in dieser Reihenfolge). */
/** Schlanke Fassung: „Erfolge“ steht direkt in der Reihe, sonst gäbe es das Menü nur für diesen einen Knopf. */
export const MORE_IDS: readonly string[] = ['btn-daily', 'btn-treasure', 'btn-album', ...(SLIM ? [] : ['btn-ach'])];
const SEEN_KEY = 'kb-more-seen';

let game: Game;
let btn: HTMLButtonElement;
let menu: HTMLDivElement;
let chip: HTMLButtonElement;
let seen = new Set<string>();

function loadSeen() {
  try { seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { seen = new Set(); }
}
function saveSeen() {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch { /* egal */ }
}

const items = () => MORE_IDS.map(id => document.getElementById(id)).filter((b): b is HTMLElement => !!b);

export function initHudMore(g: Game) {
  game = g;
  const row = document.getElementById('hudbtns');
  if (!row) return;
  loadSeen();
  btn = document.createElement('button');
  btn.id = 'btn-more';
  btn.className = 'big';
  btn.title = 'Mehr: Dorfbrett, Schätze, Album, Erfolge';
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<span class="ico moreico" aria-hidden="true"><i></i><i></i><i></i></span>Mehr<em class="moredot" hidden></em>';
  row.appendChild(btn);
  // der Kern-Knopf bleibt ganz rechts vor „Mehr“; Ultra/Bonus davor
  menu = document.createElement('div');
  menu.id = 'moremenu';
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  for (const b of items()) {
    const tip = HUD_TIPS[b.id];
    if (tip) { b.dataset.desc = tip[1]; b.title = tip[1]; }
    b.setAttribute('role', 'menuitem');
    menu.appendChild(b);
  }
  document.getElementById('hud')!.appendChild(menu);
  btn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
  menu.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) close(); });
  document.addEventListener('pointerdown', e => {
    if (menu.hidden) return;
    const t = e.target as Node;
    if (!menu.contains(t) && !btn.contains(t)) close();
  }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) close(); });

  chip = document.createElement('button');
  chip.id = 'gamblehint';
  chip.hidden = true;
  chip.title = 'Hinfahren und selbst spielen (sonst spielen die Gäste später allein)';
  chip.addEventListener('click', () => { game.userActed(); lookHall(); });
  document.getElementById('goal')?.before(chip);
}

function toggle() { if (menu.hidden) open(); else close(); }

function open() {
  menu.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  btn.classList.add('on');
  for (const b of items()) if (!b.hidden) seen.add(b.id);
  saveSeen();
  place();
}

export function close() {
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  btn.setAttribute('aria-expanded', 'false');
  btn.classList.remove('on');
}

/** Menü direkt unter den Knopf (im HUD, zoom-Koordinaten wie das HUD-Schild). */
function place() {
  const hud = menu.parentElement!, hr = hud.getBoundingClientRect(), br = btn.getBoundingClientRect();
  const z = hr.width / (hud.offsetWidth || 1) || 1;
  const right = (hr.right - br.right) / z;
  menu.style.right = Math.max(0, right) + 'px';
  menu.style.top = ((br.bottom - hr.top) / z + 4) + 'px';
}

/** Ist das Menü zu, zeigt ein Element darin auf „Mehr“ (für Tipp-Pfeile). */
export function moreProxy(el: HTMLElement | null): HTMLElement | null {
  if (!el || !menu || !menu.contains(el) || !menu.hidden) return el;
  return el.hidden ? el : btn;
}

/** Kamera zur Spielhalle (Brett, Automat, Spielstube). */
function lookHall() {
  const b = game.boardHall.box();
  game.focusRect([b.L, b.top, b.R, b.floor]);
}

/** Was am Brett/Rad gerade auf einen Klick wartet (nur Text, null = nichts). */
export function gambleWaiting(g: Game): string | null {
  const s = g.s, G = s.gamble, parts: string[] = [];
  // ab dem 3. Kernbruch spielen die Gäste ohnehin von selbst: dann kein Hinweis mehr (weniger HUD)
  if (gambleAutoOn(s)) return null;
  if (g.px.slotOn() && (G.tokens || 0) > 0) parts.push(`${G.tokens} ${G.tokens === 1 ? 'Münze' : 'Münzen'}`);
  if (isUnlocked(s, 'rubbel') && (G.diceN || 0) > 0) parts.push(`${G.diceN} ${G.diceN === 1 ? 'Wurf' : 'Würfe'}`);
  if (!parts.length) return null;
  return parts.join(' · ');
}

let lastChip = '';
/** 10× pro Sekunde mit dem HUD. */
export function updateHudMore() {
  if (!btn) return;
  const shown = items().filter(b => !b.hidden);
  if (btn.hidden !== !shown.length) btn.hidden = !shown.length;
  if (!menu.hidden && !shown.length) close();
  const fresh = shown.some(b => !seen.has(b.id) || b.classList.contains('curionew') || b.classList.contains('crateready'));
  const dot = btn.querySelector<HTMLElement>('.moredot')!;
  if (dot.hidden === fresh) dot.hidden = !fresh;
  // Hinweis-Chip: nur wenn gerade niemand von selbst spielt und man nicht schon dort ist
  const txt = game.headless ? null : gambleWaiting(game);
  // Runde 50: der Knopf „Stube“ zeigt dieselbe Zahl schon; dann kein zweiter Hinweis darunter
  const stube = document.getElementById('btn-stube');
  const on = !!txt && !game.cinema.active && (!stube || stube.hidden);
  if (chip.hidden === on) chip.hidden = !on;
  if (on && txt !== lastChip) { lastChip = txt!; chip.innerHTML = `<i aria-hidden="true"></i><span>Spielstube: ${txt}</span><b>Hin ▸</b>`; }
}
