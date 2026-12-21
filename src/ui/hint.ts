// Tipp-Kasten „Warum geht's nicht weiter?“ unter der Ziel-Leiste. Erscheint nur bei Stillstand,
// verschwindet von selbst, sobald es wieder vorangeht. Logik: data/hints.ts.
import { stuckHint } from '../data/hints';
import type { Game } from '../world/game';

const SNOOZE_SEC = 240;

export class HintBox {
  private el: HTMLElement;
  private txt: HTMLElement;
  private sub: HTMLElement;
  private last = '';
  private t = 0;
  private snoozeUntil = 0;

  constructor(private game: Game) {
    this.el = document.createElement('div');
    this.el.id = 'stuckhint';
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    this.el.innerHTML = '<span class="hl">Tipp: Warum geht\'s nicht weiter?</span><button class="hx" title="Tipp ausblenden" aria-label="Tipp ausblenden">×</button><span class="ht"></span><span class="hb" hidden></span>';
    this.txt = this.el.querySelector('.ht')!;
    this.sub = this.el.querySelector('.hb')!;
    this.el.querySelector('.hx')!.addEventListener('click', () => { this.snoozeUntil = this.game.time + SNOOZE_SEC; this.el.hidden = true; });
    const hud = document.getElementById('hud')!;
    const goal = document.getElementById('goal');
    if (goal?.nextSibling) hud.insertBefore(this.el, goal.nextSibling); else hud.appendChild(this.el);
  }

  /** Höchstens einmal pro Sekunde neu rechnen (der Berater probiert alle Upgrades durch). */
  update(dt: number) {
    this.t += dt;
    if (this.t < 1) return;
    this.t = 0;
    const g = this.game;
    const h = g.time < this.snoozeUntil ? null : stuckHint(g.s, g.st, g.stallInfo());
    if (!h) { if (!this.el.hidden) this.el.hidden = true; return; }
    if (h.text !== this.last) { this.last = h.text; this.txt.textContent = h.text; }
    // Wand-Brecher: wann bricht er die Wand? (Wunsch der Person: Wände klar erklären)
    const sub = h.sub ?? '';
    if (this.sub.textContent !== sub) this.sub.textContent = sub;
    if (this.sub.hidden !== !sub) this.sub.hidden = !sub;
    if (this.el.hidden) { this.el.hidden = false; this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop'); }
  }
}
