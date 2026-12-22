// Runde 49: Knopf „Herzschlag“ neben dem Kugel-Knopf (nur auf den letzten Metern vor dem Kern). Zeigt die Zeit bis zum
// nächsten Schlag; Klick = Klangsteine ins Feld stellen. Regeln in data/klang.ts, Ablauf im Feld in world/klang.ts.
import { beatSec, SELF_SEC, toKern } from '../data/klang';
import { spriteCanvas } from '../assets';
import type { Game } from '../world/game';
import './klang.css';

const el = () => document.getElementById('klangbox') as HTMLButtonElement;
let key = '', placedAt = -1e9, pic = false;

/** Zielen an/aus. Stehen schon alle Steine, nimmt der Klick sie zurück und fängt neu an. */
function aim(game: Game) {
  const k = game.klang;
  if (!k.on || k.busy) return;
  if (k.aim) k.aim = false;
  else {
    if (k.self || k.stones.length >= k.max) k.clear();
    k.aim = true; game.wurm.aim = false;
    // Feld nicht im Bild oder zu weit weg zum Zielen: Kamera fährt dorthin, wo gerade gegraben wird
    const f = game.field, [, top] = game.toScreen(0, 0), [, bottom] = game.toScreen(0, f.height), i = k.spot();
    if (bottom < game.viewH * 0.3 || top > game.viewH * 0.7 || game.zoom < 2.2) { if (i >= 0) game.zoomTo(...f.center(i), 3.2 / game.fitZoom()); else game.focus('field'); }
  }
  updateKlangHud(game);
}

export function initKlang(game: Game) {
  el().addEventListener('click', () => aim(game));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && game.klang.aim) { game.klang.aim = false; updateKlangHud(game); } });
}

export function updateKlangHud(game: Game) {
  const b = el(), k = game.klang;
  if (b.hidden === k.on) b.hidden = !k.on;
  if (!k.on) return;
  if (!pic) { pic = true; b.querySelector('.kl-ico')!.replaceChildren(spriteCanvas('klang_icon', 'idle', 2)); }
  const left = Math.ceil(k.left), n = k.stones.length, max = k.max, time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const txt = k.busy ? 'der Kern schlägt' : k.aim ? `${time} · Stein ${Math.min(max, n + 1)}/${max} · ${k.preview().length} Blöcke` : n > 1 ? `${time} · ${k.preview().length} Blöcke` : `${time} · Steine stellen`;
  if (txt !== key) {
    key = txt;
    b.querySelector('small')!.textContent = txt;
    b.querySelector<HTMLElement>('.fill')!.style.width = `${Math.min(100, (1 - k.left / beatSec(toKern(game.s))) * 100).toFixed(1)}%`;
    b.classList.toggle('aim', k.aim);
    b.classList.toggle('set', n > 1 && !k.self);
    b.title = `Klick hier, dann ins Feld: So stellst du ${max} Klangsteine auf. Beim nächsten Herzschlag bricht alles zwischen ihnen. Ohne dich stellen die Krümel sie ${SELF_SEC} Sekunden vorher auf, nur enger.`;
  }
  const now = performance.now();
  if (now - placedAt < 1000) return;
  placedAt = now;
  const rect = (id: string) => document.getElementById(id)!.getBoundingClientRect(), r = rect('drop');
  if (!r.width) { b.style.visibility = 'hidden'; return; }
  b.style.visibility = '';
  // über Weltenkraft und Grabwurm, wenn es sie gibt
  const over = [rect('wurmbox'), rect('weltkraft')].filter(q => q.height).map(q => q.top - 8);
  const right = r.left + r.width / 2 > innerWidth / 2, st = b.style;
  st.left = right ? '' : `${Math.round(r.right + 8)}px`;
  st.right = right ? `${Math.round(innerWidth - r.left + 8)}px` : '';
  st.bottom = `${Math.round(innerHeight - (over.length ? Math.min(...over) : r.bottom))}px`;
}
