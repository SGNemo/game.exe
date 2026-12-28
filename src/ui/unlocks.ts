// HUD-Teil für Freischaltungen (Runde 4): Knöpfe erscheinen erst, wenn ihre Funktion freigeschaltet ist,
// und der Pack-Bote (Lauf-Automatik) öffnet Packs von selbst.
import { RARITY } from '../data/cards';
import { autoEvery, automationOn, isUnlocked, PACK_BOT_EVERY, tailwindDepth } from '../data/unlocks';
import { fmt } from '../format';
import { sfx } from '../sfx';
import type { Game } from '../world/game';
import { isModalOpen } from './modal';
import { openOnePack } from './packs';

const RANK: Record<string, number> = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };
/** Wie oft der Pack-Bote ein Pack öffnet (Sekunden). */

let botT = 0;
const shown = new Map<string, boolean>();

function show(id: string, on: boolean) {
  if (shown.get(id) === on) return;
  const el = document.getElementById(id);
  if (!el) return;
  shown.set(id, on);
  el.hidden = !on;
  if (on) { el.classList.remove('newly'); void el.offsetWidth; el.classList.add('newly'); }
}

/** Läuft mit dem HUD (10x pro Sekunde). dt in Sekunden. */
export function updateUnlockHud(game: Game, dt: number) {
  const s = game.s;
  // Sicherheitsnetz: wer ein Pack besitzt, kann es immer öffnen, auch wenn es vor der Freischaltung kam
  show('btn-packs', isUnlocked(s, 'packs') || s.packs > 0);
  const shard = document.querySelector<HTMLElement>('#hud .res.shard');
  if (shard && shard.hidden !== !isUnlocked(s, 'packs')) shard.hidden = !isUnlocked(s, 'packs');
  show('btn-treasure', isUnlocked(s, 'schaetze'));
  // Runde 5: Spieler-Level (XP-Leiste) erst mit den Packs; der alte Markier-Knopf entfällt (Klick markiert immer)
  const xp = document.querySelector<HTMLElement>('#hud .res.xp');
  // Runde 6: Spieler-Level von Anfang an sichtbar (Level schalten den Laden frei)
  if (xp && xp.hidden) xp.hidden = false;
  show('btn-ultra', isUnlocked(s, 'ultra'));

  // Rückenwind-Anzeige oben rechts
  let tw = document.getElementById('tailwind');
  if (!tw) {
    tw = document.createElement('span');
    tw.id = 'tailwind';
    tw.title = 'Rückenwind nach dem Kernbruch: mehr Schaden und Erz, bis du die halbe Rekordtiefe erreicht hast';
    document.getElementById('fieldinfo')?.appendChild(tw);
  }
  const f = game.st.tailwind;
  const twT = f > 1.01 ? `Rückenwind ×${fmt(f)} bis ${tailwindDepth(s)} m` : '';
  if (tw.textContent !== twT) { tw.textContent = twT; tw.hidden = !twT; }

  // Pack-Bote: öffnet von selbst, aber nicht, während ein Fenster offen ist
  if (automationOn(s, 'a_packs') && isUnlocked(s, 'packs') && s.packs > 0 && !isModalOpen()) {
    botT += dt;
    if (botT >= autoEvery(s, 'a_packs', PACK_BOT_EVERY)) {
      botT = 0;
      const pulls = openOnePack(game);
      if (pulls.length) {
        const best = pulls.reduce((a, b) => (RANK[b.def.rarity] > RANK[a.def.rarity] || (b.after > b.before && a.after <= a.before) ? b : a));
        const r = RARITY[best.def.rarity];
        const up = best.after > best.before ? (best.before ? ` · Lv ${best.after}` : ' · NEU!') : '';
        game.float(0, -40, `Pack-Bote: ${best.def.name}${up}`, r.color, 7);
        if (RANK[best.def.rarity] >= 2) { game.banner = { text: 'Pack-Bote: ' + r.name + '!', sub: best.def.name + up, life: 2.4, color: r.color, keep: RANK[best.def.rarity] >= 3 }; sfx('relic'); }
      }
    }
  } else botT = 0;
}
