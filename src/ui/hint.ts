// Tipp-Kasten „Warum geht's nicht weiter?“ unter der Ziel-Leiste. Erscheint nur bei Stillstand,
// verschwindet von selbst, sobald es wieder vorangeht. Logik: data/hints.ts.
// Runde 55: auch wenn Erz lange ungenutzt liegt oder Packs warten (`spareHint`), und ein Klick
// führt hin (Upgrade in der Leiste zeigen bzw. Packs öffnen).
import { hintTitle, spareHint, stuckHint, type Hint } from '../data/hints';
import type { Game } from '../world/game';

const SNOOZE_SEC = 240;

export interface HintActions {
  /** Upgrade in der Leiste zeigen */
  show(id: string): void;
  /** Packs öffnen */
  packs(): void;
}

/** Summe aller Upgrade-Stufen: ändert sie sich, wurde etwas gekauft (von Hand oder von selbst). */
function upSum(up: Record<string, number>): number {
  let n = 0;
  for (const k in up) n += up[k] || 0;
  return n;
}

export class HintBox {
  private el: HTMLElement;
  private head: HTMLElement;
  private txt: HTMLElement;
  private sub: HTMLElement;
  private last = '';
  private t = 0;
  private snoozeUntil = 0;
  private cur: Hint | null = null;
  private ups = -1;
  private sinceBuy = 0;
  private packsWait = 0;

  constructor(private game: Game, private act?: HintActions) {
    this.el = document.createElement('div');
    this.el.id = 'stuckhint';
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    this.el.innerHTML = '<span class="hl">Tipp: Warum geht\'s nicht weiter?</span><button class="hx" title="Tipp ausblenden" aria-label="Tipp ausblenden">×</button><span class="ht"></span><span class="hgo" hidden>Zeigen ▸</span><span class="hb" hidden></span>';
    this.head = this.el.querySelector('.hl')!;
    this.txt = this.el.querySelector('.ht')!;
    this.sub = this.el.querySelector('.hb')!;
    this.el.querySelector('.hx')!.addEventListener('click', e => { e.stopPropagation(); this.snoozeUntil = this.game.time + SNOOZE_SEC; this.el.hidden = true; });
    this.el.addEventListener('click', () => {
      const h = this.cur;
      if (!h || !this.act) return;
      if (h.kind === 'packs') this.act.packs();
      else if (h.upgrade) this.act.show(h.upgrade);
    });
    const hud = document.getElementById('hud')!;
    const goal = document.getElementById('goal');
    if (goal?.nextSibling) hud.insertBefore(this.el, goal.nextSibling); else hud.appendChild(this.el);
  }

  /** Höchstens einmal pro Sekunde neu rechnen (der Berater probiert alle Upgrades durch). */
  update(dt: number) {
    this.t += dt;
    if (this.t < 1) return;
    const step = this.t;
    this.t = 0;
    const g = this.game, s = g.s;
    const n = upSum(s.upgrades);
    if (n !== this.ups) { this.ups = n; this.sinceBuy = 0; } else this.sinceBuy += step;
    this.packsWait = s.packs > 0 ? this.packsWait + step : 0;
    const h = g.time < this.snoozeUntil ? null : stuckHint(s, g.st, g.stallInfo()) ?? spareHint(s, this.sinceBuy, this.packsWait);
    this.cur = h;
    if (!h) { if (!this.el.hidden) this.el.hidden = true; return; }
    const go = !!this.act && (h.kind === 'packs' || !!h.upgrade);
    const key = h.text + '|' + h.kind;
    if (key !== this.last) {
      this.last = key;
      this.txt.textContent = h.text;
      this.head.textContent = hintTitle(h);
      (this.el.querySelector('.hgo') as HTMLElement).hidden = !go;
      this.el.classList.toggle('go', go);
    }
    // Wand-Brecher: wann bricht er die Wand? (Wunsch der Person: Wände klar erklären)
    const sub = h.sub ?? '';
    if (this.sub.textContent !== sub) this.sub.textContent = sub;
    if (this.sub.hidden !== !sub) this.sub.hidden = !sub;
    if (this.el.hidden) { this.el.hidden = false; this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop'); }
  }
}
