// Upgrade-Leiste: Reiter (Krümel/Spezial/Feld/Bauen/Kampf/Dorf/Plinko, nur sichtbare) > einklappbare Kategorien mit Icon > Upgrades.
// Damit man den Überblick behält, zeigt jede Kategorie nur, was gerade zählt:
// gekaufte und bezahlbare Upgrades plus das nächste Ziel. Der Rest steckt in einer „+N weitere“-Zeile,
// fertige (MAX) Upgrades in einer „N fertig“-Zeile. „Alle“ oben zeigt wieder alles.
import { coinSplit, oreTxt } from '../coins';
import { nextTierLevel, roman, shopLevel, tierIndex } from '../data/shop';
import { drawSprite, hasAnim, spriteCanvas } from '../assets';
import { sfx } from '../sfx';
import { sparks, tag } from './juice';
import { bulkCost, capOf, costMult, hardMax, isVisible, memOf, nextCapDepth, OVERCAP, UPGRADES, type UpgradeDef } from '../data/upgrades';
import { fmt } from '../format';
import type { Game } from '../world/game';
import { kindIcon, upgradeIcon, type IconKind } from './icons';
import { FUNCTION_BUILDINGS, PLACE_NAME, placeOf, type Place, type PlaceTab } from '../data/places';
import { hasSheet } from '../assets';

export type Tab = PlaceTab;
/** Kamera-Bereiche (Dorf oben, Feld in der Mitte, Plinko unten) und welche Reiter dazu gehören. */
export type Area = 'village' | 'field' | 'board';
// Runde 12 (Wunsch der Person, „alles etwas aufgeräumter“): Reiter = Orte im Spiel. Arbeiter-Upgrades an der
// Krümel-Statue, Plinko am Brett, jedes Gebäude hat seine eigenen Upgrades, Wohnhäuser eigene. Übergeordnetes
// (Feld, Bauen, Kampf, Automatik) bleibt als normales Menü dahinter. Wo was steht: src/data/places.ts.
// Ein Reiter erscheint erst, wenn er etwas zeigt; am Anfang sieht man also nur „Arbeiter“.
const TABS: { id: Tab; label: string; icon: IconKind; area: Area; groups: string[]; tip: string }[] = [
  { id: 'krumel', label: 'Arbeiter', icon: 'krumel', area: 'field', groups: ['Krümel', 'Klicken', 'Spezial-Krümel'], tip: 'Krümel-Statue: alles für deine Arbeiter' },
  { id: 'board', label: 'Plinko', icon: 'peg', area: 'board', groups: ['Nagelbrett', 'Glücksspiel'], tip: 'Nagelbrett und Glücksautomat' },
  { id: 'village', label: 'Dorf', icon: 'building', area: 'village', groups: ['Neu bauen', 'Packs', 'Tiergarten'], tip: 'Neue Gebäude bauen' },
  { id: 'bldg', label: 'Gebäude', icon: 'store', area: 'village', groups: [], tip: 'Gebäude mit Funktion: jedes hat eigene Upgrades (auch per Klick im Dorf)' },
  { id: 'homes', label: 'Häuser', icon: 'house', area: 'village', groups: ['Häuser', 'Offline'], tip: 'Wohnhäuser: Betten, Stockwerke, Ausbau, Nachtschicht' },
  { id: 'feld', label: 'Feld', icon: 'block', area: 'field', groups: ['Feld', 'Werkzeug', 'Powerups'], tip: 'Feld, Blöcke und Powerups' },
  { id: 'bau', label: 'Bauen', icon: 'wood', area: 'field', groups: ['Bauen', 'Expedition'], tip: 'Holz, Bauen und Expedition' },
  { id: 'kampf', label: 'Kampf', icon: 'monster', area: 'field', groups: ['Monster', 'Friedhof'], tip: 'Monster und Friedhof' },
  // Runde 9: Automatik bekommt einen eigenen Reiter (türkis, Zahnrad), damit man sie nicht mit normalen Upgrades verwechselt
  { id: 'auto', label: 'Auto', icon: 'gear', area: 'field', groups: ['Automatik', 'Automatik-Ausbau'], tip: 'Automatik an/aus und Ausbau' },
];
/** Anzeigename und Icon je Kategorie */
const CATS: Record<string, { label: string; icon: IconKind }> = {
  Dorf: { label: 'Dorf & Gebäude', icon: 'building' },
  'Neu bauen': { label: 'Neu bauen', icon: 'building' },
  'Häuser': { label: 'Wohnhäuser', icon: 'house' },
  Packs: { label: 'Packs', icon: 'pack' },
  Offline: { label: 'Offline', icon: 'offline' },
  'Krümel': { label: 'Krümel', icon: 'krumel' },
  'Spezial-Krümel': { label: 'Spezial-Krümel', icon: 'special' },
  Bauen: { label: 'Holz & Bauen', icon: 'wood' },
  Expedition: { label: 'Expedition', icon: 'bridge' },
  Klicken: { label: 'Klicken', icon: 'click' },
  Werkzeug: { label: 'Werkzeug', icon: 'axe' },
  Feld: { label: 'Feld & Blöcke', icon: 'block' },
  Powerups: { label: 'Powerups & XP', icon: 'powerup' },
  Nagelbrett: { label: 'Nagelbrett', icon: 'peg' },
  'Glücksspiel': { label: 'Glücksspiel', icon: 'gamble' },
  Monster: { label: 'Monster', icon: 'monster' },
  Friedhof: { label: 'Friedhof', icon: 'friedhof' },
  Tiergarten: { label: 'Tiergarten', icon: 'luck' },
  Automatik: { label: 'Automatik · an/aus', icon: 'gear' },
  'Automatik-Ausbau': { label: 'Automatik-Ausbau', icon: 'gear' },
};
/** Reihenfolge der Gruppen: wie in TABS, unbekannte Gruppen hinten. */
const GROUP_ORDER = TABS.flatMap(t => t.groups);
const groupRank = (g: string) => { const i = GROUP_ORDER.indexOf(g); return i < 0 ? GROUP_ORDER.length : i; };
/** wie viele noch zu teure Upgrades pro Kategorie als „nächstes Ziel“ sichtbar bleiben */
const TEASERS = 1;

const PREF_KEY = 'kb-upgrade-ui';
/** Runde 7: welche Ausbau-Stufe je Upgrade der Spieler schon gesehen hat (für „NEU“ / „NEU II“-Glanz). */
const SEEN_KEY = 'kb-shop-seen';
/** So lange (Sekunden) steht „NEU“ sichtbar in der offenen Leiste, dann gilt es als gesehen. */
const FRESH_SECONDS = 6;
function loadSeen(): Record<string, number> | null {
  try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}
interface Prefs { shut: string[]; all: boolean; open: string[] }
function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    return { shut: Array.isArray(p.shut) ? p.shut : ['Bald (WIP)'], all: !!p.all, open: Array.isArray(p.open) ? p.open : [] };
  } catch { return { shut: ['Bald (WIP)'], all: false, open: [] }; }
}

interface Row { def: UpgradeDef; el: HTMLButtonElement; nb?: HTMLElement; seenFor?: number; glow?: HTMLCanvasElement; lv: HTMLElement; ef: HTMLElement; ct: HTMLElement }
interface Cat { group: string; el: HTMLElement; n: HTMLElement }
interface Plan { group: string; rows: UpgradeDef[]; hidden: number; nextCost: number; maxed: number }

export class UpgradePanel {
  private rows: Row[] = [];
  private cats: Cat[] = [];
  private shown = new Set<string>();
  /** einmal bezahlbar gewesen = bleibt sichtbar (Liste springt nicht hin und her) */
  private sticky = new Set<string>();
  private root = document.getElementById('upgrades')!;
  private tabEls = new Map<Tab, HTMLButtonElement>();
  private prefs = loadPrefs();
  /** gesehene Ausbau-Stufe je Upgrade (null = alter Spielstand: einmal still alles Sichtbare merken) */
  private seen = loadSeen();
  private key = '';
  tab: Tab = 'krumel';
  /** Reiter, die gerade etwas zeigen (die anderen sind ausgeblendet) */
  private live = new Set<Tab>();
  /** Runde 12: Ort je sichtbarem Upgrade (Reiter + Kategorie), neu berechnet in plan() */
  private places = new Map<string, Place>();
  /** Gebäude, die gerade etwas anbieten, und das gewählte im Reiter „Gebäude“ */
  private blds: string[] = [];
  bld = '';
  private chips = new Map<string, HTMLButtonElement>();
  /** Runde 12: kaufbare Upgrades je Ort in der Welt (Gebäude-Art, 'statue', 'homes', 'board'): Pfeil darüber */
  readonly hints = new Map<string, number>();

  constructor(private game: Game) {
    const bm = document.getElementById('buymode')!;
    bm.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      this.game.s.buyMode = Number(b.dataset.n);
      this.update();
    });
    // „Alle“: auch Gesperrtes/zu Teures und Fertiges zeigen
    const all = document.createElement('button');
    all.id = 'showall';
    all.title = 'Auch zu teure und fertige Upgrades zeigen';
    all.textContent = 'Alle';
    all.classList.toggle('on', this.prefs.all);
    all.addEventListener('click', () => { this.prefs.all = !this.prefs.all; all.classList.toggle('on', this.prefs.all); this.savePrefs(); this.rebuild(true); });
    bm.parentElement!.insertBefore(all, bm);
    const bar = document.getElementById('uptabs')!;
    for (const t of TABS) {
      const b = document.createElement('button');
      b.dataset.tab = t.id;
      b.title = t.tip;
      b.appendChild(kindIcon(t.icon));
      const lb = document.createElement('span');
      lb.className = 'tl';
      lb.textContent = t.label;
      b.appendChild(lb);
      const dot = document.createElement('i');
      dot.className = 'dot';
      b.appendChild(dot);
      if (t.id === 'auto') b.classList.add('tab-auto');
      b.addEventListener('click', () => this.setTab(t.id));
      bar.appendChild(b);
      this.tabEls.set(t.id, b);
    }
    this.seedSeen();
    this.rebuild(true);
  }

  private tierOf(def: UpgradeDef) { return Math.max(1, tierIndex(this.game.s, def.id)); }
  /** Neu im Laden (ab Level 2) oder als neue Ausbau-Stufe zurück, und noch nicht angeschaut? */
  private isFresh(def: UpgradeDef) {
    if (!this.seen) return false;
    const t = this.tierOf(def);
    return (this.seen[def.id] ?? 0) < t && (t > 1 || shopLevel(def.id) > 1);
  }
  private markSeen(def: UpgradeDef) {
    if (!this.seen || !this.isFresh(def)) return;
    this.seen[def.id] = this.tierOf(def);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(this.seen)); } catch { /* egal */ }
  }
  /** Erster Start mit Runde 7: alles, was schon im Laden steht, gilt als gesehen (keine NEU-Flut). */
  private seedSeen() {
    if (this.seen) return;
    const s = this.game.s;
    this.seen = {};
    for (const u of UPGRADES) if (isVisible(s, u)) this.seen[u.id] = this.tierOf(u);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(this.seen)); } catch { /* egal */ }
  }

  /** Steht ein Gebäude (oder Friedhof/Tiergarten) im Dorf? */
  private built(kind: string): boolean {
    const g = this.game;
    if (kind === 'friedhof') return g.monsters.hasGraveyard();
    if (kind === 'tiergarten') return g.zoo.hasGarden();
    return (g.s.upgrades[kind] || 0) > 0;
  }
  private where(d: UpgradeDef): Place { return placeOf(d, k => this.built(k)); }
  private placeOf(d: UpgradeDef): Place { return this.places.get(d.id) ?? this.where(d); }
  private bldName(kind: string): string {
    const def = UPGRADES.find(u => u.id === kind);
    const lv = this.game.s.upgrades[kind] || 0;
    return (def?.name ?? PLACE_NAME[kind] ?? kind) + (def && lv ? ` · Stufe ${lv}` : '');
  }

  /** Reihe mit allen Gebäuden (Reiter „Gebäude“): Klick = hineingehen, Zahl = was dort kaufbar ist. */
  private buildingBar() {
    const bar = document.createElement('div');
    bar.className = 'bldbar';
    this.chips.clear();
    for (const k of this.blds) {
      const b = document.createElement('button');
      b.className = 'bldchip' + (k === this.bld ? ' on' : '');
      b.dataset.bld = k;
      b.dataset.tip = 'bld-' + k;
      b.title = this.bldName(k);
      const sheet = ['env_detail', 'env_wide', 'env'].find(n => hasSheet(n) && hasAnim(n, k));
      b.appendChild(sheet ? spriteCanvas(sheet, k, 1) : kindIcon(k === 'friedhof' ? 'friedhof' : k === 'tiergarten' ? 'luck' : 'building'));
      const dot = document.createElement('i');
      dot.className = 'dot';
      b.appendChild(dot);
      b.addEventListener('click', () => this.openPlace('bldg', k, false));
      bar.appendChild(b);
      this.chips.set(k, b);
    }
    this.root.appendChild(bar);
  }

  /**
   * Runde 12: Ort öffnen (Klick auf Gebäude, Statue, Haus oder Brett in der Welt).
   * flash = Leiste kurz aufleuchten lassen, damit man sieht, wo es hingeht.
   */
  openPlace(tab: Tab, bld?: string, flash = true) {
    const same = tab === this.tab && (!bld || bld === this.bld);
    if (bld) this.bld = bld;
    this.tab = tab;
    this.rebuild(true);
    if (!same) this.root.scrollTop = 0;
    if (flash) { const el = document.getElementById('side'); el?.classList.remove('placeflash'); void el?.offsetWidth; el?.classList.add('placeflash'); }
  }

  private savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(this.prefs)); } catch { /* egal */ }
  }

  /** Kamera-Ansicht gewechselt: passenden Reiter zeigen (bleibt, wenn der aktuelle schon dazu gehört). */
  setArea(a: Area) {
    if (TABS.find(t => t.id === this.tab)?.area === a) return;
    const t = TABS.find(t => t.area === a && this.live.has(t.id)) ?? TABS.find(t => t.area === a)!;
    this.setTab(t.id);
  }

  setTab(t: Tab) {
    if (t === this.tab) return;
    this.tab = t;
    this.rebuild(true);
    this.root.scrollTop = 0;
  }

  private visibleDefs() {
    const s = this.game.s;
    return UPGRADES.filter(u => isVisible(s, u))
      .map((u, i) => ({ u, i })).sort((a, b) => groupRank(a.u.group) - groupRank(b.u.group) || a.i - b.i).map(e => e.u);
  }

  private state(def: UpgradeDef) {
    const s = this.game.s, lvl = s.upgrades[def.id] || 0;
    const max = hardMax(s, def);
    const atMax = lvl >= max;
    const cap = capOf(s, def);
    // weiche Tiefen-Grenze (Runde 3): über der Tiefen-Stufe kaufbar, aber teurer
    const locked = false; // Runde 5: über der Tiefen-Grenze immer kaufbar, nur sehr teuer
    const one = atMax ? Infinity : bulkCost(def, lvl, Infinity, 1, costMult(s, def), cap, memOf(s, def), max).cost;
    return { lvl, atMax, locked, one, can: one <= s.ore };
  }

  /** Was pro Kategorie im aktuellen Reiter gezeigt wird. */
  private plan(): Plan[] {
    const all = this.visibleDefs();
    this.places.clear();
    for (const d of all) this.places.set(d.id, this.where(d));
    this.live = new Set(all.map(d => this.places.get(d.id)!.tab));
    // aktueller Reiter leer (z. B. am Anfang)? Dann zum ersten, der etwas zeigt
    if (!this.live.has(this.tab) && this.live.size) this.tab = TABS.find(t => this.live.has(t.id))!.id;
    const defs = all.filter(d => this.places.get(d.id)!.tab === this.tab);
    const tab = TABS.find(t => t.id === this.tab)!;
    const catOf = (d: UpgradeDef) => this.places.get(d.id)!.cat;
    // Reiter „Gebäude“: oben eine Reihe mit allen Gebäuden, darunter nur das gewählte (wie „hineingehen“)
    this.blds = FUNCTION_BUILDINGS.filter(b => all.some(d => this.places.get(d.id)!.cat === 'b:' + b));
    if (!this.blds.includes(this.bld)) this.bld = this.blds[0] ?? '';
    const cats = this.tab === 'bldg' ? (this.bld ? ['b:' + this.bld] : [])
      : [...tab.groups, ...[...new Set(defs.map(catOf))].filter(g => !tab.groups.includes(g))];
    const out: Plan[] = [];
    for (const g of cats) {
      const list = defs.filter(d => catOf(d) === g);
      if (!list.length) continue;
      if (this.prefs.all) { out.push({ group: g, rows: list, hidden: 0, nextCost: Infinity, maxed: 0 }); continue; }
      const showMax = this.prefs.open.includes(g);
      const rows: UpgradeDef[] = [], rest: { d: UpgradeDef; cost: number }[] = [];
      let maxed = 0;
      for (const d of list) {
        const st = this.state(d);
        if (st.can) this.sticky.add(d.id);
        if (d.autoOf && st.lvl > 0) { rows.push(d); continue; } // gekaufter Schalter bleibt stehen (an/aus)
        if (st.atMax) { maxed++; if (showMax) rows.push(d); continue; }
        if (st.lvl > 0 || st.can || this.sticky.has(d.id) || this.isFresh(d)) rows.push(d);
        else rest.push({ d, cost: st.one });
      }
      rest.sort((a, b) => a.cost - b.cost);
      for (const r of rest.splice(0, TEASERS)) rows.push(r.d);
      const keep = new Set(rows.map(r => r.id));
      out.push({ group: g, rows: list.filter(d => keep.has(d.id)), hidden: rest.length, nextCost: rest[0]?.cost ?? Infinity, maxed: showMax ? 0 : maxed });
    }
    return out;
  }

  private planKey(p: Plan[]) {
    return this.tab + '|' + this.bld + ':' + this.blds.join(',') + '|' + [...this.live].join(',') + '|' + p.map(c => `${c.group}:${c.rows.map(r => r.id).join(',')}:${c.hidden}:${c.maxed}`).join('|');
  }

  private rebuild(initial = false, plan = this.plan()) {
    this.key = this.planKey(plan);
    for (const [id, b] of this.tabEls) {
      b.classList.toggle('on', id === this.tab);
      const hide = !this.live.has(id);
      if (b.hidden !== hide) { b.hidden = hide; if (!hide && !initial) { b.classList.remove('newly'); void b.offsetWidth; b.classList.add('newly'); } }
    }
    const nTabs = TABS.filter(t => this.live.has(t.id)).length;
    // Ab 6 Reitern zwei Reihen (Symbol neben dem Namen), damit die Namen nicht abgeschnitten werden
    const tabsEl = document.getElementById('uptabs');
    tabsEl?.style.setProperty('--ntab', String(Math.max(1, nTabs > 5 ? Math.ceil(nTabs / 2) : nTabs)));
    tabsEl?.classList.toggle('two', nTabs > 5);
    tabsEl?.classList.toggle('many', nTabs > 6); // Runde 12: 4 je Reihe -> Symbol über dem Namen, sonst wird er abgeschnitten
    const scroll = this.root.scrollTop;
    this.root.innerHTML = '';
    this.rows = [];
    this.cats = [];
    if (this.tab === 'bldg') this.buildingBar();
    for (const c of plan) {
      const bk = c.group.startsWith('b:') ? c.group.slice(2) : '';
      const body = bk ? this.section(c.group, this.bldName(bk), 'building') : this.section(c.group, CATS[c.group]?.label ?? c.group, CATS[c.group]?.icon ?? 'krumel');
      for (const def of c.rows) body.appendChild(this.row(def, initial));
      if (c.hidden > 0) {
        const m = document.createElement('button');
        m.className = 'more';
        m.textContent = `+${c.hidden} weitere${isFinite(c.nextCost) ? ` · ab ${oreTxt(c.nextCost)}` : ''}`;
        m.title = 'Alle Upgrades zeigen';
        m.addEventListener('click', () => { this.prefs.all = true; document.getElementById('showall')?.classList.add('on'); this.savePrefs(); this.rebuild(true); });
        body.appendChild(m);
      }
      if (c.maxed > 0 || (!this.prefs.all && this.prefs.open.includes(c.group))) {
        const open = this.prefs.open.includes(c.group);
        const m = document.createElement('button');
        m.className = 'more';
        m.textContent = open ? 'fertige ausblenden' : `${c.maxed} fertig (MAX) zeigen`;
        m.addEventListener('click', () => {
          this.prefs.open = open ? this.prefs.open.filter(g => g !== c.group) : [...this.prefs.open, c.group];
          this.savePrefs();
          this.rebuild(true);
        });
        if (open || c.maxed > 0) body.appendChild(m);
      }
    }
    this.root.scrollTop = scroll;
    this.update(false);
  }

  /** Kategorie-Kasten mit klickbarem Kopf (einklappen merkt sich das Spiel). */
  private section(group: string, label: string, icon: IconKind, count = true): HTMLElement {
    const cat = document.createElement('section');
    cat.className = 'cat';
    cat.classList.toggle('shut', this.prefs.shut.includes(group));
    const hd = document.createElement('button');
    hd.className = 'hd';
    hd.setAttribute('aria-expanded', String(!cat.classList.contains('shut')));
    hd.appendChild(kindIcon(icon));
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = label;
    const n = document.createElement('span');
    n.className = 'n';
    const ar = document.createElement('span');
    ar.className = 'ar';
    ar.textContent = '▾';
    hd.append(t, n, ar);
    hd.addEventListener('click', () => {
      const shut = cat.classList.toggle('shut');
      hd.setAttribute('aria-expanded', String(!shut));
      this.prefs.shut = shut ? [...this.prefs.shut, group] : this.prefs.shut.filter(g => g !== group);
      this.savePrefs();
    });
    const bd = document.createElement('div');
    bd.className = 'bd';
    cat.append(hd, bd);
    this.root.appendChild(cat);
    if (count) this.cats.push({ group, el: cat, n });
    return bd;
  }

  private row(def: UpgradeDef, initial: boolean): HTMLButtonElement {
    const el = document.createElement('button');
    el.className = 'up';
    el.id = 'up-' + def.id;
    el.appendChild(upgradeIcon(def));
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = def.name;
    const lv = document.createElement('span');
    lv.className = 'lv';
    nm.appendChild(lv);
    const ct = document.createElement('span');
    ct.className = 'ct';
    const ef = document.createElement('span');
    ef.className = 'ef';
    el.append(nm, ct, ef);
    // Runde 9: Automatik anders markiert: Schalter (0/1) mit „AUTO“-Schild, Ausbau mit „AUSBAU“-Schild
    if (def.group === 'Automatik' || def.group === 'Automatik-Ausbau') {
      const sw = def.group === 'Automatik';
      el.classList.add(sw ? 'auto-sw' : 'auto-up');
      const ab = document.createElement('span');
      ab.className = 'ab';
      ab.textContent = sw ? '⚙ AUTO' : '⚙ AUSBAU';
      nm.insertBefore(ab, lv);
    }
    if (!initial && !this.shown.has(def.id)) el.classList.add('new');
    this.shown.add(def.id);
    el.addEventListener('click', () => this.buy(def));
    const row: Row = { def, el, lv, ef, ct };
    // Runde 7: „NEU“ / „NEU II“ mit Glanz, bis man mit der Maus drüber war oder kauft
    if (this.isFresh(def)) {
      const t = this.tierOf(def);
      const nb = document.createElement('span');
      nb.className = 'nb';
      nb.textContent = t > 1 ? 'NEUE STUFE' : 'NEU';
      // Grafik Runde 7: Stufen-Schild (II Silber, III Gold …) vor dem Text, umlaufender Goldglanz übers Icon
      if (t > 1 && hasAnim('tier_badge', roman(t))) { const b = spriteCanvas('tier_badge', roman(t), 3); b.className = 'tb'; nb.prepend(b); }
      nm.appendChild(nb);
      if (t > 1 && hasAnim('tier_glow', 'glow')) {
        const g = document.createElement('canvas');
        g.width = g.height = 24;
        g.className = 'tglow';
        el.insertBefore(g, el.firstChild!.nextSibling);
        row.glow = g;
      }
      el.classList.add('fresh');
      el.classList.toggle('tierup', t > 1);
      row.nb = nb;
      el.addEventListener('pointerleave', () => this.clearFresh(row), { once: true });
    }
    this.rows.push(row);
    return el;
  }

  private clearFresh(r: Row) {
    this.markSeen(r.def);
    this.sticky.add(r.def.id); // bleibt sichtbar, springt nicht weg
    r.el.classList.remove('fresh', 'tierup');
    r.nb?.remove();
    r.nb = undefined;
    r.glow?.remove();
    r.glow = undefined;
  }

  private affordable(def: UpgradeDef) {
    return this.state(def).can;
  }

  private buy(def: UpgradeDef) {
    const s = this.game.s;
    const lvl = s.upgrades[def.id] || 0;
    // Runde 9: gekaufter Automatik-Schalter: Klick schaltet an/aus
    if (def.autoOf && lvl > 0) {
      if (s.autoOff[def.autoOf]) delete s.autoOff[def.autoOf]; else s.autoOff[def.autoOf] = 1;
      this.game.refreshStats();
      sfx('coin', s.autoOff[def.autoOf] ? 0.6 : 1.1);
      this.update();
      return;
    }
    const { n, cost } = bulkCost(def, lvl, s.ore, s.buyMode, costMult(s, def), capOf(s, def), memOf(s, def), hardMax(s, def));
    if (n === 0 || cost > s.ore) return;
    s.ore -= cost;
    s.upgrades[def.id] = lvl + n;
    this.game.refreshStats();
    // Runde 7: Kauf fühlt sich gut an: Funken am Knopf, bei voller Stufe ein „MAX!“
    const row = this.rows.find(r => r.def.id === def.id);
    if (row) {
      this.clearFresh(row);
      if (def.autoOf) { sparks(row.el, 22, ['#5ae0d0', '#b8fff4', '#ffffff', '#ffd04d']); tag(row.el.querySelector('.ct'), 'AN!', '#5ae0d0'); }
      const full = lvl + n >= hardMax(s, def);
      sparks(row.el, full ? 26 : 6 + 2 * Math.min(5, n), full ? ['#ffd04d', '#fff3a8', '#ffffff', '#ff9a4a'] : undefined);
      if (full) tag(row.el.querySelector('.ct'), 'MAX!', '#ffd04d');
      sfx('coin', full ? 1.3 : 0.8);
    }
    this.update();
  }

  update(check = true) {
    const s = this.game.s;
    if (check) {
      const p = this.plan();
      if (this.planKey(p) !== this.key) { this.rebuild(false, p); return; }
    }
    const vis = this.visibleDefs();
    // Punkt am Reiter, wenn dort etwas kaufbar ist
    for (const [id, b] of this.tabEls) {
      // Runde 11: Zahl am Reiter = wie viele Upgrades dort gerade kaufbar sind (gut sichtbar statt nur Punkt)
      const nCan = id === this.tab ? 0 : vis.filter(d => this.placeOf(d).tab === id && this.affordable(d)).length;
      b.classList.toggle('can', nCan > 0);
      const dot = b.querySelector<HTMLElement>('.dot');
      if (dot) { const t = nCan > 9 ? '9+' : nCan ? String(nCan) : ''; if (dot.textContent !== t) dot.textContent = t; }
      // Runde 7: Glanz am Reiter, wenn dort etwas Neues oder eine neue Stufe wartet
      b.classList.toggle('fresh', id !== this.tab && vis.some(d => this.placeOf(d).tab === id && this.isFresh(d)));
    }
    // Runde 12: kaufbare Upgrades je Gebäude (Zahl an der Gebäude-Reihe) und je Ort in der Welt (goldener Pfeil)
    this.hints.clear();
    for (const d of vis) {
      if (!this.affordable(d)) continue;
      const p = this.placeOf(d);
      const key = p.cat.startsWith('b:') ? p.cat.slice(2) : p.tab === 'krumel' ? 'statue' : p.tab === 'homes' ? 'homes' : p.tab === 'board' ? 'board' : p.tab === 'village' ? 'plot' : '';
      if (key) this.hints.set(key, (this.hints.get(key) ?? 0) + 1);
    }
    for (const [k, b] of this.chips) {
      const n = k === this.bld ? 0 : this.hints.get(k) ?? 0;
      b.classList.toggle('can', n > 0);
      const dot = b.querySelector<HTMLElement>('.dot');
      if (dot) { const t = n > 9 ? '9+' : n ? String(n) : ''; if (dot.textContent !== t) dot.textContent = t; }
    }
    for (const b of document.querySelectorAll<HTMLButtonElement>('#buymode button')) b.classList.toggle('on', Number(b.dataset.n) === s.buyMode);
    // Kategorie-Kopf: wie viel davon gerade kaufbar ist (auch wenn eingeklappt)
    for (const c of this.cats) {
      const k = vis.filter(d => this.placeOf(d).cat === c.group && this.affordable(d)).length;
      const t = k ? `${k} kaufbar` : '';
      if (c.n.textContent !== t) c.n.textContent = t;
      c.el.classList.toggle('has', k > 0);
    }
    const now = performance.now() / 1000;
    // Runde 11: „NEU“/„NEUE STUFE“ gilt als angeschaut, wenn die Zeile ein paar Sekunden offen zu sehen war
    const open = !document.body.classList.contains('collapsed') && !document.hidden;
    for (const r of this.rows) {
      const vr = r.nb && open && r.el.offsetParent ? r.el.getBoundingClientRect() : null;
      if (vr && vr.bottom > 0 && vr.top < innerHeight - vr.height / 2) {
        r.seenFor ??= now;
        if (now - r.seenFor > FRESH_SECONDS) this.clearFresh(r);
      } else if (r.nb) r.seenFor = undefined;
    }
    for (const r of this.rows) {
      if (r.glow) { const x = r.glow.getContext('2d')!; x.clearRect(0, 0, 24, 24); x.imageSmoothingEnabled = false; drawSprite(x, 'tier_glow', 'glow', now, 12, 12, { scale: 1 }); }
      const lvl = s.upgrades[r.def.id] || 0;
      const max = hardMax(s, r.def);
      const atMax = lvl >= max;
      const cap = capOf(s, r.def);
      const locked = false; // Runde 5: über der Tiefen-Grenze immer kaufbar, nur sehr teuer
      const over = !atMax && lvl >= cap; // über der Tiefen-Stufe: kaufbar, aber ×OVERCAP teurer (jede weitere noch teurer)
      const want = s.buyMode === 0 ? 0 : s.buyMode;
      let { n, cost } = bulkCost(r.def, lvl, s.ore, want, costMult(s, r.def), cap, memOf(s, r.def), max);
      if (s.buyMode === 0 && n === 0) ({ n, cost } = bulkCost(r.def, lvl, Infinity, 1, costMult(s, r.def), cap, memOf(s, r.def), max));
      const can = !atMax && !locked && n > 0 && cost <= s.ore;
      r.el.classList.toggle('can', can);
      r.el.classList.toggle('max', atMax);
      r.el.classList.toggle('locked', locked);
      r.el.setAttribute('aria-disabled', String(!can));
      const tier = tierIndex(s, r.def.id);
      const lvT = (tier > 1 ? ` ${roman(tier)}` : '') + (lvl ? ` Lv ${lvl}${Number.isFinite(max) ? '/' + max : ''}` : '');
      if (r.lv.textContent !== lvT) r.lv.textContent = lvT;
      const next = atMax ? '' : ` → ${r.def.effect(lvl + Math.max(1, n))}`;
      const efT = lvl === 0 ? r.def.effect(Math.max(1, n)) : r.def.effect(lvl) + next;
      if (r.ef.textContent !== efT) r.ef.textContent = efT;
      const nextT = atMax ? nextTierLevel(s, r.def.id) : null;
      // Münzstufen: Preis in seiner Stufe (z. B. „406K“ + Silber-Icon)
      const cc = coinSplit(cost);
      const ctT = atMax ? (nextT ? `mehr ab Lv ${nextT}` : 'MAX') : (n > 1 ? `×${n} ` : '') + fmt(cc.v) + (over ? ' ▲' : '');
      const ctTier = atMax || !cc.t ? '' : String(cc.t);
      if (r.ct.textContent !== ctT || (r.ct.dataset.coin || '') !== ctTier) {
        r.ct.dataset.coin = ctTier;
        if (ctTier) r.ct.innerHTML = `${(n > 1 ? `×${n} ` : '') + fmt(cc.v)}<i class="coin c${ctTier}"></i>${over ? ' ▲' : ''}`;
        else r.ct.textContent = ctT;
      }
      r.el.classList.toggle('over', over);
      if (r.def.autoOf && lvl > 0) {
        const on = !s.autoOff[r.def.autoOf];
        const t2 = on ? 'AN' : 'AUS';
        if (r.ct.textContent !== t2) r.ct.textContent = t2;
        const e2 = r.def.effect(1) + (on ? ' · läuft' : ' · aus');
        if (r.ef.textContent !== e2) r.ef.textContent = e2;
        if (r.lv.textContent) r.lv.textContent = '';
        r.el.classList.toggle('on', on);
        r.el.classList.toggle('off', !on);
        r.el.classList.remove('max', 'can');
        r.el.setAttribute('aria-disabled', 'false');
        r.el.title = on ? 'Klick: ausschalten' : 'Klick: wieder einschalten';
        continue;
      }
      const tip = locked ? `Grab tiefer: die nächste Stufe gibt es ab ${nextCapDepth(r.def, lvl)} m.` : over ? `Tiefen-Stufe erreicht: jede Stufe mehr kostet ×${fmt(OVERCAP)} und mehr. Ab ${nextCapDepth(r.def, lvl)} m wird sie wieder normal teuer.` : '';
      if (r.el.title !== tip) r.el.title = tip;
      // Erinnerung: Stufe schon in einem früheren Lauf gekauft -> billiger
      const mem = !atMax && !locked && lvl < memOf(s, r.def);
      if (r.ct.classList.contains('mem') !== mem) { r.ct.classList.toggle('mem', mem); r.ct.title = mem ? 'Erinnerung: kennst du schon aus dem letzten Lauf, kostet nur ein Viertel' : ''; }
    }
  }
}
