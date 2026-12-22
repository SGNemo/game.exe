// Runde 50: höchstens drei Stellen rufen gleichzeitig mit Gold, der Rest wartet still (Klasse `hush`).
// Regeln in data/calmcalls.ts. Nur Anzeige: Zahlen bleiben sichtbar, Klicks wirken wie vorher.
import { CALL_ORDER, loudCalls } from '../data/calmcalls';

const CALL_CLASSES = ['waits', 'wait', 'ready', 'hungry', 'aim', 'set', 'crateready', 'curionew', 'cardnew'];
let last = 0;

function calling(el: HTMLElement): boolean {
  if (el.hidden || !el.offsetParent) return false;
  if (CALL_CLASSES.some(c => el.classList.contains(c))) return true;
  if (el.querySelector('.hungry, .ready')) return true;
  const em = el.querySelector<HTMLElement>(':scope > em');
  if (em && !em.hidden && em.textContent?.trim() && em.textContent.trim() !== '0') return true;
  const dot = el.querySelector<HTMLElement>('.moredot');
  return !!dot && !dot.hidden;
}

/** Aus der HUD-Schleife (10×/s), rechnet höchstens 2×/s. */
export function updateCalmCalls() {
  const now = performance.now();
  if (now - last < 500) return;
  last = now;
  const els = CALL_ORDER.map(id => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
  const on = els.filter(e => { const c = calling(e); if (!c) e.classList.remove('hush'); return c; });
  const loud = loudCalls(on.map(e => e.id));
  for (const e of on) e.classList.toggle('hush', !loud.has(e.id));
}
