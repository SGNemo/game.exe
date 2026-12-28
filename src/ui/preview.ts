// Vorfreude-Kasten (Runde 7) unter der Ziel-Leiste: was das nächste Level bringt und was als Nächstes
// freigeschaltet wird. Zwei kurze Zeilen; der volle Text steht im Tooltip. Zahlen aus data/preview.ts.
import { oreTxt } from '../coins';
import { DEMO } from '../data/demo';
import { nextLevelPreview, unlockSoon, type LevelPreview } from '../data/preview';
import { xpNeed } from '../data/rewards';
import { hasAnim, spriteCanvas } from '../assets';
import type { Game } from '../world/game';

/** Ab so viel Anteil an der XP-Leiste glänzt die Level-Zeile („gleich!“). */
export const PEEK_ALMOST = 0.85;

function levelText(p: LevelPreview): string {
  const parts: string[] = [];
  if (p.packs) parts.push(`${p.packs} ${p.packs > 1 ? 'Packs' : 'Pack'}`);
  parts.push(...p.items);
  return parts.join(' · ');
}
/** Kurz für die Leiste: so viele Dinge, wie in zwei Zeilen passen, der Rest als Zahl (alles steht im Tooltip). */
export function kurzeListe(text: string, platz = 52): string {
  const teile = text.split(' · ');
  let out = '', n = 0;
  for (const t of teile) {
    const rest = teile.length - n - 1, neu = out ? `${out} · ${t}` : t;
    if (n && neu.length + (rest ? 10 : 0) > platz) break;
    out = neu; n++;
  }
  return n < teile.length ? `${out} · +${teile.length - n} mehr` : out;
}

export class PeekBox {
  private el: HTMLElement;
  private lvL: HTMLElement;
  private lvT: HTMLElement;
  private unRow: HTMLElement;
  private unL: HTMLElement;
  private unT: HTMLElement;
  private unBar: HTMLElement;
  private last = '';
  private t = 0;

  constructor(private game: Game) {
    this.el = document.createElement('div');
    this.el.id = 'peek';
    this.el.innerHTML = `<div class="pk pk-lv"><span class="pl"></span><span class="pt"></span></div>
      <div class="pk pk-un"><span class="pl">Bald</span><span class="pt"></span><span class="bar"><i></i></span></div>`;
    const [lv, un] = this.el.querySelectorAll<HTMLElement>('.pk');
    this.lvL = lv.querySelector('.pl')!;
    this.lvT = lv.querySelector('.pt')!;
    this.unRow = un;
    this.unL = un.querySelector('.pl')!;
    this.unT = un.querySelector('.pt')!;
    this.unBar = un.querySelector('i')!;
    // Grafik Runde 7: kleine Icons vor den Zeilen (fehlt das Sheet, bleibt es beim Text)
    for (const [row, icon] of [[lv, 'next_level'], [un, 'unlock_soon']] as const) {
      if (!hasAnim('ui_icons', icon)) continue;
      const c = spriteCanvas('ui_icons', icon, 2);
      c.className = 'pi';
      row.querySelector('.pl')!.prepend(c);
    }
    const goal = document.getElementById('goal');
    if (goal?.parentElement) goal.parentElement.insertBefore(this.el, goal.nextSibling);
    else document.getElementById('hud')?.appendChild(this.el);
  }

  /** Läuft mit dem HUD (10× pro Sekunde); rechnet nur zweimal pro Sekunde neu. */
  update(dt = 0.1) {
    const s = this.game.s;
    const almost = s.xp.xp / xpNeed(s.xp.lvl) >= PEEK_ALMOST;
    this.el.classList.toggle('almost', almost);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    const { next, later } = nextLevelPreview(s);
    let lvLabel = `LV ${next.lvl}`, lvText = levelText(next), lvTip = `Nächstes Level (${next.lvl}) bringt: ${lvText || 'nichts Neues im Laden'}`;
    if (later) {
      const lt = levelText({ ...later, packs: 0 });
      lvText = (lvText ? lvText + ' · ' : '') + `LV ${later.lvl}: ${lt}`;
      lvTip += `\nNeu im Laden ab Level ${later.lvl}: ${lt}`;
    }
    const left = Math.max(0, xpNeed(s.xp.lvl) - s.xp.xp);
    if (!lvText) lvText = `noch ${oreTxt(Math.ceil(left), 'XP')}`;
    lvTip += `\nNoch ${oreTxt(Math.ceil(left), 'XP')} bis Level ${next.lvl}.`;
    const un = unlockSoon(s);
    const key = `${lvLabel}|${lvText}|${un?.name}|${un?.text}|${un ? Math.round(un.prog * 50) : -1}`;
    if (key === this.last) return;
    const prevUn = this.last.split('|')[2];
    this.last = key;
    if (this.lvL.lastChild?.nodeType === 3) this.lvL.lastChild.textContent = lvLabel; else this.lvL.append(lvLabel);
    this.lvT.textContent = kurzeListe(lvText);
    this.lvL.parentElement!.title = lvTip;
    this.unRow.hidden = !un;
    if (un) {
      const lb = un.def ? 'Bald' : DEMO ? 'Demo' : 'Kern';
      if (this.unL.lastChild?.nodeType === 3) this.unL.lastChild.textContent = lb; else this.unL.append(lb);
      this.unT.innerHTML = '';
      const b = document.createElement('b');
      b.textContent = un.name;
      this.unT.append(b, ' ' + un.text);
      this.unBar.style.width = Math.round(un.prog * 100) + '%';
      this.unRow.title = `Als Nächstes freigeschaltet: ${un.name}\n${un.def?.text ?? ''}\n${un.text}`.trim();
      // neues Ziel in der Zeile: kurz aufleuchten
      if (prevUn !== undefined && prevUn !== un.name) { this.unRow.classList.remove('newly'); void this.unRow.offsetWidth; this.unRow.classList.add('newly'); }
    }
  }
}
