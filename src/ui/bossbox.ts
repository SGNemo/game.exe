// Schlanke Fassung (Wunsch der Person: „Boss komplett verpasst“): Kasten über dem Kugel-Knopf, solange ein Boss wartet oder kämpft.
// Klick fährt die Kamera hin. Der Boss bricht erst heraus, wenn man ihn im Bild hat (world/monsters.ts).
import { hasSheet, spriteCanvas } from '../assets';
import { BOSS_NAME } from '../data/monsters';
import { SLIM } from '../data/schlank';
import type { Game } from '../world/game';
import './klang.css';

const el = () => document.getElementById('bossbox') as HTMLButtonElement;
let art = '', da = false;

export function updateBossHud(game: Game) {
  if (!SLIM) return;
  const b = el(), m = game.monsters.boss;
  if (b.hidden === !!m) b.hidden = !m;
  if (!m) return;
  if (!da) { da = true; b.addEventListener('click', () => { const x = game.monsters.boss; if (x) game.focusRect([x.x - 120, x.y - 80, x.x + 120, x.y + 60]); }); b.title = 'Klick: Kamera zum Boss'; }
  if (art !== m.type.id) {
    art = m.type.id;
    const sheet = 'boss_' + art;
    b.querySelector('.kl-ico')!.replaceChildren(...(hasSheet(sheet) ? [spriteCanvas(sheet, 'idle', 1)] : []));
  }
  const wartet = game.monsters.wartet(m), txt = wartet ? 'Wartet auf euch' : 'Kampf ansehen', name = BOSS_NAME[m.type.id] || m.type.name;
  if (b.querySelector('b')!.textContent !== name) b.querySelector('b')!.textContent = name;
  if (b.querySelector('small')!.textContent !== txt) b.querySelector('small')!.textContent = txt;
  b.classList.toggle('ready', wartet);
  b.querySelector<HTMLElement>('.fill')!.style.width = wartet ? '0%' : `${Math.round(m.hp / m.maxHp * 100)}%`;
}
