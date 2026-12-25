// HUD für Belohnungen: Level-Leiste (XP), laufende Powerups mit Restzeit und die Meldungs-Spur.
// Meldungs-Spur: fester Platz rechts oben unter den Kamera-Knöpfen. Alle Meldungen des Spiels (auch
// `game.banner = …`) landen hier, stapeln sich, gleiche werden zusammengezählt, zu viele warten in einer Schlange.
// Die Elemente werden hier erzeugt, damit index.html unverändert bleiben kann.
import { numHtml } from './coinart';
import { POWER_BY_ID, xpNeed, type PowerKind } from '../data/rewards';
import type { Game } from '../world/game';
import { pct } from '../format';
import type { Toast } from '../world/rewards';
import { setZeichen } from './zeichen';

/** So viele Meldungen sind gleichzeitig zu sehen, der Rest wartet (höchstens MAX_QUEUE, die ältesten fallen weg). */
const MAX_TOASTS = 3, MAX_QUEUE = 8; // Runde 14: 3 statt 4, die Liste verdeckt sonst das Bild
/** Pack-Bühne offen? Dann bleiben alle Meldungen versteckt und warten. */
export const packOpen = () => !!document.querySelector('.packstage');
interface Shown { el: HTMLElement; text: string; n: number; out: number; gone: number }

export class RewardHud {
  private lvl: HTMLElement;
  private bar: HTMLElement;
  private txt: HTMLElement;
  private box: HTMLElement;
  private boosts: HTMLElement;
  private toasts: HTMLElement;
  private chips = new Map<PowerKind, { el: HTMLElement; fill: HTMLElement; t: HTMLElement }>();
  /** Runde 38: Streichel-Glück der Tiere als eigener Balken in der Powerup-Reihe. */
  private petChip: { el: HTMLElement; fill: HTMLElement; t: HTMLElement; nm: HTMLElement; max: number; last: number } | null = null;
  private last = '';
  private shown: Shown[] = [];
  private queue: Toast[] = [];
  private hold = false;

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
    if (shard?.parentElement) shard.parentElement.insertBefore(this.box, shard.nextSibling); else hud.appendChild(this.box);
    this.boosts = document.createElement('div');
    this.boosts.className = 'boosts';
    hud.insertBefore(this.boosts, document.getElementById('hudmain')?.nextSibling ?? null);
    this.toasts = document.createElement('div');
    this.toasts.id = 'toasts';
    (document.getElementById('lane') ?? document.getElementById('stage')!).appendChild(this.toasts);
    game.rewards.onToast(t => { if (!t.quiet) this.toast(t); });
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
      this.txt.innerHTML = `${numHtml(Math.floor(p.xp))} / ${numHtml(need)}`;
      this.box.title = `Spieler-Level ${p.lvl}: ${this.txt.textContent} XP · XP fallen beim Abbauen, jedes Level gibt ein Booster-Pack`;
    }
    this.box.classList.toggle('pulse', g.rewards.pulse > 0.4);
    // großer Zonen-Schriftzug läuft oder ein Pack ist offen: die Spur macht Platz, Meldungen warten so lange
    // (beim Pack ganz: nichts blinkt dazwischen, danach kommen die wartenden Meldungen der Reihe nach)
    const pack = packOpen();
    const hold = !!g.splash || pack;
    if (hold !== this.hold) {
      this.hold = hold;
      this.toasts.parentElement?.classList.toggle('hold', hold);
      if (hold) for (const o of this.shown) { if (pack) this.pause(o); else this.arm(o, g.splash!.life + 2.5); }
      else {
        for (const o of this.shown) if (!o.out) this.arm(o, 3);
        while (this.shown.length < MAX_TOASTS && this.queue.length) this.toast(this.queue.shift()!);
      }
    }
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
    this.petBuffChip(g);
  }

  /** Runde 38 (Wunsch der Person: sehen, dass Tiere etwas bringen): laufendes Streichel-Glück zeigen. */
  private petBuffChip(g: Game) {
    const left = g.zoo?.buff || 0;
    if (left <= 0) { if (this.petChip) { this.petChip.el.remove(); this.petChip = null; } return; }
    let c = this.petChip;
    if (!c) {
      const el = document.createElement('div');
      el.className = 'boost petbuff';
      el.style.setProperty('--c', '#ff9ad0');
      el.innerHTML = `<span class="nm"></span><span class="tm"></span><span class="fl"><i></i></span>`;
      el.title = 'Streichel-Glück: gestreichelte oder gepflegte Tiere geben kurz mehr Erz';
      this.boosts.appendChild(el);
      c = this.petChip = { el, fill: el.querySelector('i')!, t: el.querySelector('.tm')!, nm: el.querySelector('.nm')!, max: left, last: left };
    }
    if (left > c.last + 0.5) c.max = left; // neu gestreichelt: Balken wieder voll
    c.max = Math.max(c.max, left); c.last = left;
    setZeichen(c.nm as HTMLElement, 'herz', `Tiere: Erz +${pct(g.st.zoo.petBuff)}`);
    c.t.textContent = Math.ceil(left) + ' s';
    c.fill.style.width = ((left / c.max) * 100).toFixed(1) + '%';
    c.el.classList.toggle('ending', left < 4);
  }

  private toast(t: Toast) {
    // dieselbe Meldung nochmal: zählen statt stapeln
    const same = this.shown.find(o => o.text === t.text && !o.el.classList.contains('out'));
    if (same) {
      same.n++;
      same.el.querySelector('em')!.textContent = '×' + same.n;
      same.el.querySelector('small')!.textContent = t.sub;
      same.el.classList.remove('bump'); void same.el.offsetWidth; same.el.classList.add('bump');
      this.arm(same, t.life);
      return;
    }
    // Runde 52: Ankündigungen (mit Klick) gelten nur jetzt: nie in die Warteschlange, notfalls eine mehr in der Spur
    if (t.go && this.hold) return;
    if (!t.go && (this.shown.length >= MAX_TOASTS || this.hold)) {
      const q = this.queue.find(o => o.text === t.text);
      if (q) { q.sub = t.sub; return; }
      this.queue.push(t);
      if (this.queue.length > MAX_QUEUE) this.queue.shift();
      return;
    }
    const el = document.createElement('div');
    el.className = 'toast' + (t.look ? ' ' + t.look : '');
    el.style.setProperty('--c', t.color);
    el.innerHTML = `<b><span></span><em></em></b><small></small>`;
    el.querySelector('span')!.textContent = t.text;
    el.querySelector('small')!.textContent = t.sub;
    if (t.go) { const go = t.go; el.classList.add('go'); el.addEventListener('click', () => { go(); el.classList.add('out'); }); }
    this.toasts.appendChild(el);
    const o: Shown = { el, text: t.text, n: 1, out: 0, gone: 0 };
    this.shown.push(o);
    this.arm(o, t.life);
  }

  /** Hält eine Meldung an (Pack offen): sie bleibt stehen, bis die Spur wieder frei ist. */
  private pause(o: Shown) {
    clearTimeout(o.out); clearTimeout(o.gone);
    o.out = 0; o.gone = 0;
  }

  /** Startet (oder verlängert) die Zeit, nach der die Meldung verschwindet und die nächste nachrückt. */
  private arm(o: Shown, life = 3.6) {
    clearTimeout(o.out); clearTimeout(o.gone);
    // wartet schon etwas? Dann zügiger durchblättern
    const ms = Math.max(1600, life * 1000 * (this.queue.length > 2 ? 0.6 : 1));
    o.out = window.setTimeout(() => { o.el.classList.add('out'); }, ms);
    o.gone = window.setTimeout(() => {
      o.el.remove();
      this.shown = this.shown.filter(x => x !== o);
      const nx = this.hold ? undefined : this.queue.shift();
      if (nx) this.toast(nx);
    }, ms + 350);
  }
}
