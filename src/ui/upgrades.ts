// Upgrade-Liste in der Seitenleiste. Wird einmal gebaut und danach nur aktualisiert.
import { bulkCost, capOf, costMult, isVisible, nextCapDepth, UPGRADES, type UpgradeDef } from '../data/upgrades';
import { fmt } from '../format';
import type { Game } from '../world/game';

const WIP: [string, string][] = [
  ['Neue Dimension (WIP)', 'zweite Prestige-Ebene mit neuen Regeln'],
  ['Dorf-Bewohner (WIP)', 'Händler, Köche und Gäste, die im Dorf mithelfen'],
  ['Sammelalbum (WIP)', 'alle Karten, Fundstücke und Shinys gesammelt'],
];

export type Tab = 'village' | 'field' | 'board';
// Drei Bereiche wie die Kamera: Dorf oben, Krümel/Feld in der Mitte, Plinko unten
const TABS: { id: Tab; label: string; groups: string[] }[] = [
  { id: 'village', label: 'Dorf', groups: ['Dorf', 'Packs', 'Offline'] },
  { id: 'field', label: 'Krümel', groups: ['Krümel', 'Spezial-Krümel', 'Klicken', 'Feld'] },
  { id: 'board', label: 'Plinko', groups: ['Nagelbrett', 'Glücksspiel'] },
];
const tabOf = (group: string): Tab => TABS.find(t => t.groups.includes(group))?.id ?? 'field';

interface Row { def: UpgradeDef; el: HTMLButtonElement; lv: HTMLElement; ef: HTMLElement; ct: HTMLElement }

export class UpgradePanel {
  private rows: Row[] = [];
  private shown = new Set<string>();
  private root = document.getElementById('upgrades')!;
  private tabEls = new Map<Tab, HTMLButtonElement>();
  tab: Tab = 'field';

  constructor(private game: Game) {
    const bm = document.getElementById('buymode')!;
    bm.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      this.game.s.buyMode = Number(b.dataset.n);
      this.update();
    });
    const bar = document.getElementById('uptabs')!;
    for (const t of TABS) {
      const b = document.createElement('button');
      b.dataset.tab = t.id;
      b.innerHTML = `${t.label}<i class="dot"></i>`;
      b.addEventListener('click', () => this.setTab(t.id));
      bar.appendChild(b);
      this.tabEls.set(t.id, b);
    }
    this.rebuild(true);
  }

  setTab(t: Tab) {
    if (t === this.tab) return;
    this.tab = t;
    this.rebuild(true);
  }

  private visibleDefs() {
    const s = this.game.s;
    const order = TABS.flatMap(t => t.groups);
    return UPGRADES.filter(u => isVisible(s, u))
      .map((u, i) => ({ u, i })).sort((a, b) => order.indexOf(a.u.group) - order.indexOf(b.u.group) || a.i - b.i).map(e => e.u);
  }

  private rebuild(initial = false) {
    const defs = this.visibleDefs().filter(d => tabOf(d.group) === this.tab);
    for (const [id, b] of this.tabEls) b.classList.toggle('on', id === this.tab);
    this.root.innerHTML = '';
    this.rows = [];
    let group = '';
    for (const def of defs) {
      if (def.group !== group) {
        group = def.group;
        const h = document.createElement('div');
        h.className = 'grp';
        h.textContent = group;
        this.root.appendChild(h);
      }
      const el = document.createElement('button');
      el.className = 'up';
      el.id = 'up-' + def.id;
      el.innerHTML = `<span class="nm"></span><span class="ct"></span><span class="ef"></span>`;
      el.querySelector('.nm')!.textContent = def.name;
      const lv = document.createElement('span');
      lv.className = 'lv';
      el.querySelector('.nm')!.appendChild(lv);
      if (!initial && !this.shown.has(def.id)) el.classList.add('new');
      this.shown.add(def.id);
      el.addEventListener('click', () => this.buy(def));
      this.root.appendChild(el);
      this.rows.push({ def, el, lv, ef: el.querySelector('.ef')!, ct: el.querySelector('.ct')! });
    }
    // Ideen, die schon geplant, aber noch nicht spielbar sind
    if (this.tab !== 'village') { this.update(); return; }
    const h = document.createElement('div');
    h.className = 'grp';
    h.textContent = 'Bald (WIP)';
    this.root.appendChild(h);
    for (const [nm, ef] of WIP) {
      const el = document.createElement('div');
      el.className = 'up wip';
      el.innerHTML = `<span class="nm"></span><span class="ct">WIP</span><span class="ef"></span>`;
      el.querySelector('.nm')!.textContent = nm;
      el.querySelector('.ef')!.textContent = ef;
      this.root.appendChild(el);
    }
    this.update();
  }

  private affordable(def: UpgradeDef) {
    const s = this.game.s, lvl = s.upgrades[def.id] || 0;
    if (lvl >= capOf(s, def)) return false;
    return bulkCost(def, lvl, Infinity, 1, costMult(s)).cost <= s.ore;
  }

  private buy(def: UpgradeDef) {
    const s = this.game.s;
    const lvl = s.upgrades[def.id] || 0;
    const { n, cost } = bulkCost(def, lvl, s.ore, s.buyMode, costMult(s), capOf(s, def));
    if (n === 0 || cost > s.ore) return;
    s.ore -= cost;
    s.upgrades[def.id] = lvl + n;
    this.game.refreshStats();
    this.update();
  }

  update() {
    const s = this.game.s;
    const vis = this.visibleDefs();
    if (vis.filter(d => tabOf(d.group) === this.tab).length !== this.rows.length) { this.rebuild(); return; }
    // Punkt am Reiter, wenn dort etwas kaufbar ist
    for (const [id, b] of this.tabEls) b.classList.toggle('can', id !== this.tab && vis.some(d => tabOf(d.group) === id && this.affordable(d)));
    for (const b of document.querySelectorAll<HTMLButtonElement>('#buymode button')) b.classList.toggle('on', Number(b.dataset.n) === s.buyMode);
    for (const r of this.rows) {
      const lvl = s.upgrades[r.def.id] || 0;
      const atMax = r.def.max !== undefined && lvl >= r.def.max;
      const cap = capOf(s, r.def);
      const locked = !atMax && lvl >= cap; // Tiefen-Stufe: erst tiefer graben
      const want = s.buyMode === 0 ? 0 : s.buyMode;
      let { n, cost } = bulkCost(r.def, lvl, s.ore, want, costMult(s), cap);
      if (s.buyMode === 0 && n === 0) ({ n, cost } = bulkCost(r.def, lvl, Infinity, 1, costMult(s), cap));
      const can = !atMax && !locked && n > 0 && cost <= s.ore;
      r.el.classList.toggle('can', can);
      r.el.classList.toggle('max', atMax);
      r.el.classList.toggle('locked', locked);
      r.el.setAttribute('aria-disabled', String(!can));
      r.lv.textContent = lvl ? ` Lv ${lvl}${r.def.max ? '/' + r.def.max : ''}` : '';
      const next = atMax ? '' : ` → ${r.def.effect(lvl + Math.max(1, n))}`;
      r.ef.textContent = lvl === 0 ? r.def.effect(Math.max(1, n)) : r.def.effect(lvl) + next;
      r.ct.textContent = atMax ? 'MAX' : locked ? `ab ${nextCapDepth(r.def, lvl)} m` : (n > 1 ? `×${n} ` : '') + fmt(cost);
    }
  }
}
