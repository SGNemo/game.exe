// Wunder-Galerie: alle Wunder im Hintergrund der Höhlen (data/wonders.ts). Erreichbar über das Erz-Album,
// sobald das erste Wunder freigelegt ist. Fehlende stehen als Schatten mit der Tiefe, ab der sie vorkommen.
import './curios.css';
import { spriteCanvas } from '../assets';
import { WONDERS, WONDER_SPEED, WONDER_SPEED_MAX, wonderGolds, wonderKinds, wonderSpeed } from '../data/wonders';
import { pct } from '../format';
import type { GameState } from '../state';
import { wonderAnim, wonderImage } from '../world/wonders';
import { esc, openModal } from './modal';
import { zeichen } from './zeichen';

const SEEN_KEY = 'kb-wonders-seen';
const seenCount = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return 0; } };
/** Neue Wunder seit dem letzten Blick in die Galerie? (Stern am Album-Knopf) */
export function wondersFresh(s: GameState): boolean {
  return wonderKinds(s).size + wonderGolds(s).size > seenCount();
}

/** Knopf für den Kopf des Erz-Albums (leer, solange kein Wunder gefunden ist). */
export function galleryButton(s: GameState, onOpen: () => void): HTMLElement | null {
  const n = wonderKinds(s).size;
  if (!n) return null;
  const fresh = wondersFresh(s);
  const b = document.createElement('button');
  b.className = 'cabbtn wonbtn' + (fresh ? ' fresh' : '');
  b.innerHTML = `<span class="cico">${zeichen('funke', 1, 2)}</span>Wunder-Galerie <b>${n} / ${WONDERS.length}</b>${fresh ? '<em>NEU</em>' : ''}`;
  b.addEventListener('click', onOpen);
  return b;
}

function picture(id: string, gold: boolean, found: boolean): HTMLCanvasElement | null {
  const anim = found ? wonderAnim(id, gold) : null;
  if (anim) return spriteCanvas('wonder', anim, 2);
  const img = wonderImage(id, 0, gold);
  if (!img) return null;
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d')!.drawImage(img, 0, 0);
  return c;
}

export function openGallery(s: GameState, back?: () => void) {
  const kinds = wonderKinds(s), golds = wonderGolds(s);
  const n = kinds.size;
  const p = openModal(`
    <h2>Wunder-Galerie</h2>
    <p>Riesige, uralte Dinge, die tief im Berg schlafen. Jedes Wunder liegt immer an derselben Tiefe. Ganz selten ist eins golden …
    Jede entdeckte Art lässt die Krümel +${pct(WONDER_SPEED)} schneller laufen (zusammen höchstens +${pct(WONDER_SPEED_MAX)}), weil sie mehr sehen wollen.</p>
    <div class="cabhead"><b>${n} / ${WONDERS.length} entdeckt${golds.size ? ` · ${golds.size} golden` : ''}</b><span class="bar"><i style="width:${((n / WONDERS.length) * 100).toFixed(1)}%"></i></span>
      <b>Bonus: +${pct(wonderSpeed(s) - 1)} Tempo</b></div>
    <div class="cabgrid wongrid"></div>
    ${back ? '<button class="cabback">← Zurück zum Album</button>' : ''}`);
  const grid = p.querySelector('.cabgrid')!;
  WONDERS.forEach((d, i) => {
    const found = kinds.has(d.id), gold = golds.has(d.id);
    const el = document.createElement('section');
    el.className = 'cab won' + (found ? '' : ' locked') + (gold ? ' gold' : '');
    el.style.setProperty('--cc', gold ? '#ffd04d' : d.color);
    el.style.setProperty('--tilt', `${(((i * 7) % 5) - 2) * 0.4}deg`);
    el.innerHTML = `<div class="cpic"></div><div class="ctext">
      <h3>${found ? esc(d.name) : '???'}${gold ? ` <span class="wgold">${zeichen('stern')} golden</span>` : ''}</h3>
      <p>${found ? esc(d.sub) : `Schläft irgendwo ab ${d.from} m Tiefe.`}</p>
    </div>`;
    const cv = picture(d.id, gold, found);
    if (cv) { if (!found) cv.style.filter = 'brightness(0) opacity(.5)'; el.querySelector('.cpic')!.appendChild(cv); }
    grid.appendChild(el);
  });
  try { localStorage.setItem(SEEN_KEY, String(kinds.size + golds.size)); } catch { /* egal */ }
  p.querySelector('.cabback')?.addEventListener('click', () => back?.());
}
