// HUD für Belohnungen: Level-Leiste (XP), laufende Powerups mit Restzeit und kleine Meldungen (Toasts).
// Die Elemente werden hier erzeugt, damit index.html unverändert bleiben kann.
import { POWER_BY_ID, xpNeed, type PowerKind } from '../data/rewards';
import { fmt } from '../format';
import type { Game } from '../world/game';
import type { Toast } from '../world/rewards';

const MAX_TOASTS = 4;

export class RewardHud {
  private lvl: HTMLElement;
  private bar: HTMLElement;
  private txt: HTMLElement;
  private box: HTMLElement;
  private boosts: HTMLElement;
  private toasts: HTMLElement;
  private chips = new Map<PowerKind, { el: HTMLElement; fill: HTMLElement; t: HTMLElement }>();
  private last = '';

  constructor(private game: Game) {
    const hud = document.getElementById('hud')!;
    this.box = document.createElement('div');
    this.box.className = 'res xp';
    this.box.title = 'Spieler-Level: XP fallen beim Abbauen, jedes Level gibt ein Booster-Pack';
    this.box.innerHTML = '<span class="lv">LV <b>1</b></span><span class="bar xpbar"><i></i></span><small>0 / 30</small>';
    this.lvl = this.box.querySelector('b')!;
    this.bar = this.box.querySelector('i')!;
    this.txt = this.box.querySelector('small')!;
    const shard = hud.querySelector('.res.shard');
    if (shard?.nextSibling) hud.insertBefore(this.box, shard.nextSibling); else hud.appendChild(this.box);
    this.boosts = document.createElement('div');
    this.boosts.className = 'boosts';
    hud.insertBefore(this.boosts, this.box.nextSibling);
    this.toasts = document.createElement('div');
    this.toasts.id = 'toasts';
    document.getElementById('stage')!.appendChild(this.toasts);
    game.rewards.onToast(t => this.toast(t));
  }

  /** Bildschirm-Mitte der XP-Leiste, Ziel für die fliegenden XP-Kugeln */
  target(): { x: number; y: number } {
    const r = this.bar.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  update() {
    const g = this.game, p = g.s.xp, need = xpNeed(p.lvl);
    const key = `${p.lvl}|${Math.floor(p.xp)}`;
    if (key !== this.last) {
      this.last = key;
      this.lvl.textContent = String(p.lvl);
      this.bar.style.width = Math.min(100, (p.xp / need) * 100).toFixed(1) + '%';
      this.txt.textContent = `${fmt(Math.floor(p.xp))} / ${fmt(need)}`;
    }
    this.box.classList.toggle('pulse', g.rewards.pulse > 0.4);
    // Meldungen mittig über der Spielfläche (rechts liegt die Upgrade-Leiste)
    const left = Math.round(g.viewW / 2 / (g.uiScale || 1)) + "px";
    if (this.toasts.style.left !== left) this.toasts.style.left = left;
    // laufende Powerups
    const act = g.rewards.active;
    for (const [id, c] of this.chips) if (!act.has(id)) { c.el.remove(); this.chips.delete(id); }
    for (const [id, a] of act) {
      let c = this.chips.get(id);
      const def = POWER_BY_ID[id];
      if (!c) {
        const el = document.createElement('div');
        el.className = 'boost';
        el.style.setProperty('--c', def.color);
        el.innerHTML = `<span class="nm"></span><span class="tm"></span><span class="fl"><i></i></span>`;
        el.title = def.name;
        this.boosts.appendChild(el);
        c = { el, fill: el.querySelector('i')!, t: el.querySelector('.tm')! };
        this.chips.set(id, c);
      }
      (c.el.querySelector('.nm') as HTMLElement).textContent = (a.mega ? 'MEGA ' : '') + def.name;
      c.t.textContent = Math.ceil(a.t) + ' s';
      c.fill.style.width = Math.max(0, (a.t / a.max) * 100).toFixed(1) + '%';
      c.el.classList.toggle('mega', a.mega);
      c.el.classList.toggle('ending', a.t < 4);
    }
  }

  private toast(t: Toast) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.setProperty('--c', t.color);
    el.innerHTML = `<b></b><small></small>`;
    el.querySelector('b')!.textContent = t.text;
    el.querySelector('small')!.textContent = t.sub;
    this.toasts.prepend(el);
    while (this.toasts.children.length > MAX_TOASTS) this.toasts.lastElementChild!.remove();
    setTimeout(() => el.classList.add('out'), 3600);
    setTimeout(() => el.remove(), 4200);
  }
}
