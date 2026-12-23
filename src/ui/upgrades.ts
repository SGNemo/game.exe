// Upgrade-Leiste: Reiter (Krümel/Spezial/Feld/Bauen/Kampf/Dorf/Plinko, nur sichtbare) > einklappbare Kategorien mit Icon > Upgrades.
// Damit man den Überblick behält, zeigt jede Kategorie nur, was gerade zählt:
// gekaufte und bezahlbare Upgrades plus das nächste Ziel. Der Rest steckt in einer „+N weitere“-Zeile,
// fertige (MAX) Upgrades in einer „N fertig“-Zeile. „Alle“ oben zeigt wieder alles.
import { __T } from '../lang/t';
import { coinSplit, oreTxt } from '../coins';
import { nextTierLevel, roman, shopLevel, tierIndex } from '../data/shop';
import { drawSprite, hasAnim, spriteCanvas } from '../assets';
import { sfx } from '../sfx';
import { bump, fireworks, sparks, spent, tag } from './juice';
import { isCrown, milestones, msCrossed, msLook, msNext, msProgress, msRank, placeGlanz } from '../data/upmilestones';
import { msIcon } from './msicon';
import { bedLimited, bulkCost, canSpend, capOf, costMult, goalBudget, goalList, goalReadyFor, hardMax, hasMatsFor, heldMats, isVisible, MAX_GOALS, memOf, nextCapDepth, nextSleepMat, nextLevelCost, OVERCAP, UPGRADE_BY_ID, UPGRADES, type UpgradeDef } from '../data/upgrades';
import { etaText, goalEta, keyMarks, type KeyMarks } from '../data/savegoal';
import { fmt } from '../format';
import { effectStep } from './modal';
import type { Game } from '../world/game';
import { bldChipCanvas, kindIcon, upgradeIcon, type IconKind } from './icons';
import { paintWheel } from '../world/wheel';
import { wheelSegments } from '../data/wheel';
import { worldView } from '../world/showoff';
import { BUILD_HELP } from '../data/buildhelp';
import { FUNCTION_BUILDINGS, PLACE_NAME, placeOf, SUB_ORDER, type Place, type PlaceTab } from '../data/places';
import { hasMats, matCost, MAT_NAME, payMats, type Mat } from '../data/buildmats';
import { BUILD_REQ, buildUnlocked, erstSpaeter } from '../data/village';
import { isUnlocked } from '../data/unlocks';
import { hasSheet } from '../assets';
import { setZeichen, zeichen } from './zeichen';

export type Tab = PlaceTab;
/** Kamera-Bereiche (Dorf oben, Feld in der Mitte, Plinko unten) und welche Reiter dazu gehören. */
export type Area = 'village' | 'field' | 'board';
/** Runde 45 (Wunsch der Person: Upgrades je Ort, nicht alles auf einem Haufen): Bereiche der Leiste = Orte der Welt. */
const AREAS: { id: Area; label: string; icon: IconKind; tip: string }[] = [
  { id: 'village', label: 'Dorf', icon: 'house', tip: 'Oben: Dorf, Gebäude und Häuser' },
  { id: 'field', label: 'Mine', icon: 'block', tip: 'Mitte: Arbeiter, Feld, Bauen, Kampf, Automatik' },
  { id: 'board', label: 'Plinko', icon: 'peg', tip: 'Unten: Nagelbrett und Spielstube' },
];
// Runde 12 (Wunsch der Person, „alles etwas aufgeräumter“): Reiter = Orte im Spiel. Arbeiter-Upgrades an der
// Krümel-Statue, Plinko am Brett, jedes Gebäude hat seine eigenen Upgrades, Wohnhäuser eigene. Übergeordnetes
// (Feld, Bauen, Kampf, Automatik) bleibt als normales Menü dahinter. Wo was steht: src/data/places.ts.
// Ein Reiter erscheint erst, wenn er etwas zeigt; am Anfang sieht man also nur „Arbeiter“.
const TABS: { id: Tab; label: string; icon: IconKind; area: Area; groups: string[]; tip: string }[] = [
  { id: 'krumel', label: 'Arbeiter', icon: 'krumel', area: 'field', groups: ['Krümel', 'Klicken', 'Spezial-Krümel'], tip: 'Krümel-Statue: alles für deine Arbeiter' },
  { id: 'board', label: 'Plinko', icon: 'peg', area: 'board', groups: ['Nagelbrett', 'Glücksspiel'], tip: 'Nagelbrett und Glücksautomat' },
  { id: 'village', label: 'Dorf', icon: 'building', area: 'village', groups: ['Packs', 'Tiergarten'], tip: 'Packs und Tiergarten (solange es Kartenladen und Tiergarten noch nicht gibt)' },
  { id: 'bldg', label: 'Gebäude', icon: 'store', area: 'village', groups: [], tip: 'Gebäude bauen (mit Stein und anderem Material) und ausbauen: jedes hat eigene Upgrades (auch per Klick im Dorf)' },
  { id: 'homes', label: 'Häuser', icon: 'house', area: 'village', groups: ['Häuser', 'Offline'], tip: 'Wohnhäuser: Betten, Stockwerke, Ausbau, Nachtschicht' },
  // Runde 17 (Wunsch der Person): alles, was die Karte verändert, an einem Ort; Kauf = Kamera fährt hin
  { id: 'welt', label: 'Welt', icon: 'bridge', area: 'field', groups: [], tip: 'Was die Welt verändert: Feldgröße, Schächte, Seitenstollen, Basislager. Beim Kauf fährt die Kamera hin.' },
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
  // Runde 12b: Unterkategorien (src/data/places.ts)
  Schwarm: { label: 'Schwarm', icon: 'krumel' }, Biss: { label: 'Biss', icon: 'damage' }, Ausdauer: { label: 'Ausdauer', icon: 'sleep' },
  Klettern: { label: 'Klettern', icon: 'speed' }, 'Brett & Fächer': { label: 'Brett & Fächer', icon: 'bin' }, 'Nägel': { label: 'Nägel', icon: 'peg' },
  Kugeln: { label: 'Kugeln', icon: 'ball' }, 'Erz & Adern': { label: 'Erz & Adern', icon: 'ore' }, 'Sonderblöcke': { label: 'Sonderblöcke', icon: 'block' },
  'Beben & Sprengen': { label: 'Beben & Sprengen', icon: 'aoe' }, Ereignisse: { label: 'Ereignisse', icon: 'luck' },
  Basislager: { label: 'Basislager', icon: 'sleep' },
  'Feldgröße': { label: 'Feldgröße', icon: 'field' }, 'Schächte': { label: 'Schächte', icon: 'ladder' }, Seitenstollen: { label: 'Seitenstollen', icon: 'bridge' },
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
/** Reihenfolge der Kategorien im Reiter: erst Unterkategorien, dann Gruppen, Gebäude in Dorf-Reihenfolge. */
const CAT_ORDER = [...SUB_ORDER, ...GROUP_ORDER, ...FUNCTION_BUILDINGS.map(b => 'b:' + b)];
const catRank = (c: string) => { const i = CAT_ORDER.indexOf(c); return i < 0 ? CAT_ORDER.length : i; };
/** Kurz-Bedingung für gesperrte Gebäude: nur Tiefe („20 m“) oder Lauf („Lauf 2“), sonst nichts (Text beim Anklicken). */
export const lockShort = (id: string) => {
  const text = BUILD_REQ[id]?.text ?? '', lauf = /Lauf \d+/.exec(text)?.[0], m = /(\d+) m tief/.exec(text)?.[1];
  return lauf ?? (m ? `${m} m` : ''); // Runde 51: kommt es erst in einem späteren Lauf, steht das da
};
const groupRank = (g: string) => { const i = GROUP_ORDER.indexOf(g); return i < 0 ? GROUP_ORDER.length : i; };
/** wie viele noch zu teure Upgrades pro Kategorie als „nächstes Ziel“ sichtbar bleiben */
const TEASERS = 1;
/** Icon-Klasse je Material (wie im HUD). */
const MAT_ICO: Record<Mat, string> = { stein: 'stone', holz: 'wood', glibber: 'glibber', zahnrad: 'cog', kristall: 'crystal' };

const PREF_KEY = 'kb-upgrade-ui';
/** Runde 7: welche Ausbau-Stufe je Upgrade der Spieler schon gesehen hat (für „NEU“ / „NEU II“-Glanz). */
const SEEN_KEY = 'kb-shop-seen';
/** So lange (Sekunden) steht „NEU“ sichtbar in der offenen Leiste, dann gilt es als gesehen. */
const FRESH_SECONDS = 6;
const stripTags = (t: string) => t.replace(/<[^>]*>/g, '');
/** Runde 33: so oft (Sekunden) rechnet die Leiste neu, welche Upgrades „lohnt“/„öffnet“ bekommen */
const MARK_EVERY = 3;
/** Pixel-Nadel fürs Spar-Ziel (wie die anderen Pixel-Symbole: klare Kästchen, kein Weichzeichnen) */
const PIN_SVG = '<svg class="pinico" viewBox="0 0 7 9" width="14" height="18" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="0" width="5" height="1" fill="#6b2a10"/><rect x="0" y="1" width="7" height="3" fill="#6b2a10"/><rect x="1" y="1" width="5" height="2" fill="#ff8a5a"/><rect x="2" y="1" width="2" height="1" fill="#ffd0b0"/><rect x="2" y="4" width="3" height="1" fill="#6b2a10"/><rect x="3" y="5" width="1" height="4" fill="#cfc6e0"/></svg>';

/**
 * Runde 15: Kauf zeigt die Wirkung als kleine aufsteigende Zahl über der Zeile: nur der Teil, der sich ändert
 * („+35“, „×1,52“), grün. Rein optisch.
 */
function deltaTag(el: HTMLElement, a: string, b: string) {
  if (!el.offsetParent) return;
  const nums = (t: string) => stripTags(t).match(/[×+\-−]?\d[\d.,]*(?:\s?%|[KMBTQ]\b|\s?s\b|\s?m\b)?/g) ?? [];
  const na = nums(a), nb = nums(b);
  let t = '';
  for (let i = 0; i < nb.length; i++) if (na[i] !== nb[i]) { t = nb[i].trim(); break; }
  if (!t) t = stripTags(b).split('·')[0].trim();
  if (t.length > 22) t = t.slice(0, 21) + '…';
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'jdelta';
  d.textContent = t;
  d.style.left = `${r.left + r.width * 0.62}px`;
  d.style.top = `${r.top - 4}px`;
  document.body.appendChild(d);
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { window.setTimeout(() => d.remove(), 1200); return; }
  d.animate([{ transform: 'translate(-50%,0) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-10px) scale(1.1)', opacity: 1, offset: 0.18 },
    { transform: 'translate(-50%,-34px) scale(1)', opacity: 0 }], { duration: 1500, easing: 'ease-out' }).onfinish = () => d.remove();
}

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

interface Row { nm: HTMLElement; pin?: HTMLElement; ms?: HTMLElement; mbar?: HTMLElement; lastLvl?: number; msKey?: string; mc?: HTMLElement; def: UpgradeDef; el: HTMLButtonElement; nb?: HTMLElement; glow?: HTMLCanvasElement; lv: HTMLElement; ef: HTMLElement; ct: HTMLElement }
interface Cat { group: string; el: HTMLElement; n: HTMLElement }
interface Plan { group: string; rows: UpgradeDef[]; hidden: number; nextCost: number; maxed: number }

export class UpgradePanel {
  private rows: Row[] = [];
  private cats: Cat[] = [];
  private shown = new Set<string>();
  /** einmal bezahlbar gewesen = bleibt sichtbar (Liste springt nicht hin und her) */
  private sticky = new Set<string>();
  /** Seit wann eine „NEU“-Zeile zu sehen ist, je Upgrade (überlebt den Neuaufbau der Liste; spät baut sie sich alle paar Sekunden neu auf) */
  private seenSince = new Map<string, number>();
  private root = document.getElementById('upgrades')!;
  private lastBuy = ''; // Runde 43: zuletzt gekaufte Zeile hält beim Neuaufbau ihre Lage
  private lastBuyT = 0;
  private tabEls = new Map<Tab, HTMLButtonElement>();
  /** Runde 45: Bereich-Knöpfe (Dorf/Mine/Plinko) über den Reitern; Maus über der Leiste = Kamera wechselt sie nicht. */
  private areaEls = new Map<Area, HTMLButtonElement>();
  private hoverSide = false;
  /** Leiste folgt der Kamera (Einstellung kb-up-follow). */
  follow = (() => { try { return localStorage.getItem('kb-up-follow') !== '0'; } catch { return true; } })();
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
  /** Runde 12b: Kategorien des Reiters (Reihe oben) und die gewählte je Reiter ('' = alle zeigen) */
  private catList: string[] = [];
  private sel: Partial<Record<Tab, string>> = {};
  private chips = new Map<string, HTMLButtonElement>();
  /** Runde 12: kaufbare Upgrades je Ort in der Welt (Gebäude-Art, 'statue', 'homes', 'board'): Pfeil darüber */
  readonly hints = new Map<string, number>();
  /** Runde 15: Glanz je Ort in der Welt (0..5 Sterne), aus den Meilensteinen seiner Upgrades. */
  readonly glanz = new Map<string, number>();
  /** Runde 15: Meilensteine, die gleich als eine Meldung gesammelt kommen. */
  private msQueue: { def: UpgradeDef; lvl: number }[] = [];
  private msTimer = 0;
  /** Runde 33: Spar-Ziel-Kasten über der Liste und wichtige Upgrades (neu berechnet alle MARK_EVERY s) */
  private goalBox!: HTMLElement;
  private marks: KeyMarks = { top: new Set(), opens: new Set(), suggest: null };
  private marksAt = -Infinity;
  private goalKey = '';
  /** Runde 36: kleine Spar-Ziel-Anzeige im HUD (unter dem Erz). */
  private hudGoal: HTMLElement | null = null;
  /** Spar-Ziel sofort kaufen, sobald genug Erz da ist (Schalter im Kasten) */
  private goalAuto = (() => { try { return localStorage.getItem('kb-goal-auto') !== '0'; } catch { return true; } })();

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
    const areaBar = document.createElement('nav');
    areaBar.id = 'uparea';
    areaBar.setAttribute('aria-label', 'Orte');
    for (const a of AREAS) {
      const b = document.createElement('button');
      b.dataset.area = a.id;
      b.title = a.tip;
      b.appendChild(kindIcon(a.icon));
      const lb = document.createElement('span');
      lb.className = 'tl';
      lb.textContent = a.label;
      b.appendChild(lb);
      const dot = document.createElement('i');
      dot.className = 'dot';
      b.appendChild(dot);
      b.addEventListener('click', () => {
        this.game.userActed();
        if (a.id !== this.area()) sfx('tab');
        this.setArea(a.id);
        this.game.focus(a.id);
      });
      areaBar.appendChild(b);
      this.areaEls.set(a.id, b);
    }
    bar.parentElement!.insertBefore(areaBar, bar);
    const side = document.getElementById('side');
    side?.addEventListener('pointerenter', () => { this.hoverSide = true; });
    side?.addEventListener('pointerleave', () => { this.hoverSide = false; });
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
      b.addEventListener('click', () => { if (t.id !== this.tab) sfx('tab'); this.setTab(t.id); });
      bar.appendChild(b);
      this.tabEls.set(t.id, b);
    }
    // Runde 33 (Wunsch der Person): Spar-Ziel-Kasten zwischen Kaufmenge und Liste, immer sichtbar
    this.goalBox = document.createElement('div');
    this.goalBox.id = 'savegoal';
    this.root.parentElement!.insertBefore(this.goalBox, this.root);
    this.goalBox.addEventListener('click', e => this.goalClick(e));
    this.hudGoal = document.getElementById('hudgoal');
    this.hudGoal?.addEventListener('click', () => { const id = this.hudGoal?.dataset.id; if (id) this.showUpgrade(id); });
    this.seedSeen();
    this.rebuild(true);
  }

  /** Budget für ein Upgrade: ein Spar-Ziel nimmt alles außer dem der Ziele davor, sonst nur den freien Rest. */
  private budget(def: UpgradeDef): number {
    return goalBudget(this.game.s, def.id);
  }
  private isGoal(id: string): boolean { return (this.game.s.saveGoals ?? []).includes(id); }

  /** Spar-Ziel setzen bzw. (gleiches Upgrade nochmal) lösen. Runde 36: bis zu MAX_GOALS, hinten angehängt. */
  setGoal(id: string | undefined) {
    const s = this.game.s;
    const list = (s.saveGoals ?? []).filter(g => goalList(s).some(u => u.id === g));
    if (!id) { s.saveGoals = []; this.goalKey = ''; sfx('toggle', 0.7); this.update(); return; }
    if (list.includes(id)) {
      s.saveGoals = list.filter(g => g !== id);
      sfx('toggle', 0.7);
    } else {
      if (list.length >= MAX_GOALS) {
        this.game.rewards.toast({ text: `Höchstens ${MAX_GOALS} Spar-Ziele`, sub: 'Löse erst ein anderes (Kreuz im Kasten oben)', color: '#ffb36a', icon: 'feat' });
        bump(this.goalBox, 'jbump');
        sfx('deny');
        return;
      }
      s.saveGoals = [...list, id];
      sfx('toggle', 1.1);
      const def = UPGRADE_BY_ID[id];
      const mats = Object.keys(matCost(s, id)).length ? 'Erz und Material' : 'Erz';
      this.game.rewards.toast({ text: list.length ? `Spar-Ziel ${list.length + 1} gesetzt` : 'Spar-Ziel gesetzt', sub: `${def?.name ?? id} · ${mats} dafür wird zurückgelegt`, color: '#ffd166', icon: 'feat' });
      const row = this.rows.find(r => r.def.id === id);
      if (row) { bump(row.el, 'bought'); tag(row.pin ?? row.el, 'Ziel!', '#ffd166'); }
    }
    this.goalKey = '';
    this.update();
  }

  /** Ziel eine Stelle nach vorn (bekommt sein Erz zuerst). */
  private goalUp(id: string) {
    const s = this.game.s, l = [...(s.saveGoals ?? [])], i = l.indexOf(id);
    if (i <= 0) return;
    [l[i - 1], l[i]] = [l[i], l[i - 1]];
    s.saveGoals = l;
    sfx('toggle', 1);
    this.goalKey = '';
    this.update();
  }

  /** Zum Upgrade in der Leiste springen. */
  showUpgrade(id: string) {
    const d = UPGRADE_BY_ID[id];
    if (!d) return;
    const p = this.placeOf(d);
    this.openPlace(p.tab, p.cat.startsWith('b:') ? p.cat.slice(2) : undefined, true, p.cat.startsWith('b:') ? undefined : p.cat);
    window.setTimeout(() => document.getElementById('up-' + d.id)?.scrollIntoView({ block: 'center' }), 60);
  }

  private goalClick(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-g]');
    if (!b) return;
    const a = b.dataset.g, id = b.dataset.id;
    if (a === 'clear' && id) this.setGoal(id);
    else if (a === 'up' && id) this.goalUp(id);
    else if (a === 'buy' && id) { const d = UPGRADE_BY_ID[id]; if (d) this.buy(d, true); }
    else if (a === 'auto') { this.goalAuto = !this.goalAuto; try { localStorage.setItem('kb-goal-auto', this.goalAuto ? '1' : '0'); } catch { /* egal */ } this.goalKey = ''; sfx('toggle', this.goalAuto ? 1.1 : 0.7); }
    else if (a === 'pin' && id) this.setGoal(id);
    else if (a === 'show' && id) this.showUpgrade(id);
  }

  /** Kasten oben: Fortschritt je Spar-Ziel (oder ein Vorschlag, wenn keins gesetzt ist), dazu die kleine HUD-Anzeige. */
  private renderGoal() {
    const s = this.game.s, box = this.goalBox;
    const goals = goalList(s);
    // fertige (MAX) oder nach dem Kernbruch nicht mehr sichtbare Ziele fallen still heraus
    if ((s.saveGoals?.length ?? 0) !== goals.length) s.saveGoals = goals.map(u => u.id);
    this.renderHudGoal(goals);
    if (!goals.length) {
      const sg = this.marks.suggest;
      const key = 'none|' + (sg?.u.id ?? '');
      box.classList.remove('ready');
      box.classList.toggle('empty', true);
      // ganz am Anfang (nur eine Handvoll Upgrades) bleibt der Kasten weg, damit die Leiste ruhig ist
      box.hidden = s.totals.playSec < 600 && !sg;
      if (this.goalKey === key) return;
      this.goalKey = key;
      // Runde 50 (Übersicht): leerer Kasten nur eine Zeile; die Erklärung steht im Schild beim Drüberfahren
      // und nur noch, solange es keinen Vorschlag gibt
      box.title = `Spar-Ziel: Tippe auf die Nadel an einem Upgrade (bis zu ${MAX_GOALS}). Erz und Material dafür werden zurückgelegt.`;
      box.innerHTML = `<div class="sg-hd">${PIN_SVG}<span>Spar-Ziel</span></div>`
        + (sg ? '' : `<div class="sg-hint">Tippe ${PIN_SVG} an einem Upgrade (bis zu ${MAX_GOALS}): Erz und Material dafür werden zurückgelegt.</div>`)
        + (sg ? `<button class="sg-sug" data-g="pin" data-id="${sg.u.id}" title="Als Spar-Ziel anpinnen">Vorschlag: <b>${sg.u.name}</b> <span class="sg-cost">· ${oreTxt(sg.cost)}</span></button>` : '');
      return;
    }
    box.hidden = false;
    box.title = '';
    box.classList.remove('empty');
    const info = goals.map(u => ({ u, lvl: s.upgrades[u.id] || 0, ready: goalReadyFor(s, u), mats: matCost(s, u.id) as Partial<Record<Mat, number>> }));
    box.classList.toggle('ready', info.some(g => g.ready));
    const key = info.map(g => `${g.u.id}:${g.lvl}:${g.ready}:${Object.keys(g.mats).join('')}`).join('|') + '|' + this.goalAuto;
    if (this.goalKey !== key) {
      this.goalKey = key;
      let h = `<div class="sg-hd">${PIN_SVG}<span>${goals.length > 1 ? `Spar-Ziele ${goals.length}/${MAX_GOALS}` : 'Spar-Ziel'}</span></div>`;
      info.forEach((g, i) => {
        h += `<div class="sg-goal${g.ready ? ' ready' : ''}" data-i="${i}">`
          + `<div class="sg-top"><button class="sg-name" data-g="show" data-id="${g.u.id}" title="Zum Upgrade springen"><span class="sg-ico"></span><b>${g.u.name}</b>${g.lvl ? `<i>→ Lv ${g.lvl + 1}</i>` : ''}</button>`
          + (i > 0 ? `<button class="sg-x" data-g="up" data-id="${g.u.id}" title="Nach vorn: bekommt sein Erz zuerst">▲</button>` : '')
          + `<button class="sg-x" data-g="clear" data-id="${g.u.id}" title="Dieses Spar-Ziel lösen">${zeichen('kreuz')}</button></div>`
          + `<div class="sg-bar"><i></i></div>`
          + `<div class="sg-row"><span class="sg-num"></span><span class="sg-eta"></span></div>`
          + (Object.keys(g.mats).length ? `<div class="sg-mats"></div>` : '')
          + (g.ready ? `<div class="sg-row"><button class="sg-buy" data-g="buy" data-id="${g.u.id}">Jetzt kaufen</button></div>` : '')
          + `</div>`;
      });
      h += `<div class="sg-row sg-foot"><button class="sg-auto${this.goalAuto ? ' on' : ''}" data-g="auto" title="Sobald genug da ist, kauft das Spiel die Ziele selbst (der Reihe nach)">${this.goalAuto ? '☑' : '☐'} selbst kaufen</button></div>`;
      box.innerHTML = h;
      box.querySelectorAll<HTMLElement>('.sg-goal').forEach((el, i) => el.querySelector('.sg-ico')!.appendChild(upgradeIcon(info[i].u)));
    }
    // Zahlen je Ziel: Erz, das nach den Zielen davor übrig ist, gegen den Preis; Material ebenso
    let before = 0;
    const els = box.querySelectorAll<HTMLElement>('.sg-goal');
    info.forEach((g, i) => {
      const el = els[i];
      if (!el) return;
      const cost = nextLevelCost(s, g.u);
      const have = Math.max(0, Math.min(cost, s.ore - before));
      before += cost;
      const f = Math.max(0, Math.min(1, have / Math.max(1, cost)));
      const fill = el.querySelector<HTMLElement>('.sg-bar i');
      const w = Math.round(f * 1000) / 10 + '%';
      if (fill && fill.style.width !== w) fill.style.width = w;
      const num = el.querySelector<HTMLElement>('.sg-num'), eta = el.querySelector<HTMLElement>('.sg-eta');
      const nT = `${Math.floor(f * 100)} % von ${oreTxt(cost)}`;
      if (num && num.textContent !== nT) num.textContent = nT;
      const matsOk = hasMatsFor(s, g.u.id);
      const eT = g.ready ? 'bereit!' : f >= 1 && !matsOk ? 'Material fehlt' : etaText(goalEta(before - s.ore, s.oreRate));
      if (eta && eta.textContent !== eT) eta.textContent = eT;
      const mEl = el.querySelector<HTMLElement>('.sg-mats');
      if (mEl) {
        const held = heldMats(s, i);
        const mh = (Object.entries(g.mats) as [Mat, number][]).map(([m, n]) => {
          const got = Math.max(0, Math.min(n, Math.floor((s.mats[m] || 0) - (held[m] || 0))));
          return `<i class="${got >= n ? 'ok' : ''}"><span class="matico ${MAT_ICO[m]}"></span>${fmt(got)}/${fmt(n)} ${MAT_NAME[m]}</i>`;
        }).join('');
        if (mEl.dataset.k !== mh) { mEl.dataset.k = mh; mEl.innerHTML = mh; }
      }
    });
  }

  /** Runde 36: kleine Anzeige im HUD unter dem Erz (erstes Ziel, Balken, Prozent; Klick springt hin). */
  private renderHudGoal(goals: UpgradeDef[]) {
    const el = this.hudGoal;
    if (!el) return;
    const s = this.game.s;
    if (!goals.length) { if (!el.hidden) el.hidden = true; return; }
    el.hidden = false;
    const g = goals[0];
    const cost = nextLevelCost(s, g), f = Math.max(0, Math.min(1, s.ore / Math.max(1, cost)));
    const ready = goalReadyFor(s, g);
    const key = g.id + '|' + goals.length + '|' + ready;
    if (el.dataset.k !== key) {
      el.dataset.k = key;
      el.dataset.id = g.id;
      el.classList.toggle('ready', ready);
      el.innerHTML = `${PIN_SVG}<span class="hg-n">${g.name}</span>${goals.length > 1 ? `<small>+${goals.length - 1}</small>` : ''}<span class="bar"><i></i></span><b class="hg-p"></b>`;
      el.title = `Spar-Ziel: ${g.name}` + (goals.length > 1 ? ` (und ${goals.length - 1} weitere)` : '') + ' · Klick: zum Upgrade';
    }
    const matsOk = hasMatsFor(s, g.id);
    const p = ready ? 'bereit' : f >= 1 && !matsOk ? 'Material' : Math.floor(f * 100) + ' %';
    const pe = el.querySelector<HTMLElement>('.hg-p');
    if (pe && pe.textContent !== p) pe.textContent = p;
    const fill = el.querySelector<HTMLElement>('.bar i');
    const w = Math.round(f * 1000) / 10 + '%';
    if (fill && fill.style.width !== w) fill.style.width = w;
  }

  /** Runde 33: wichtige Upgrades neu bestimmen (Berater rechnet alle durch, deshalb nur ab und zu). */
  private refreshMarks(now: number) {
    if (now - this.marksAt < MARK_EVERY) return;
    this.marksAt = now;
    try { this.marks = keyMarks(this.game.s); } catch { /* Anzeige darf nie das Spiel stören */ }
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
  /** Runde 12/15: zu welchem Ort in der Welt ein Upgrade gehört (Statue, Gebäude, Häuser, Brett) oder ''. */
  private worldKey(d: UpgradeDef): string {
    const p = this.placeOf(d);
    const bk = p.cat.startsWith('b:') ? p.cat.slice(2) : '';
    return bk ? (this.built(bk) ? bk : 'plot') : p.tab === 'krumel' ? 'statue' : p.tab === 'homes' ? 'homes' : p.tab === 'board' ? 'board' : p.tab === 'village' ? 'plot' : '';
  }
  private bldName(kind: string): string {
    const def = UPGRADES.find(u => u.id === kind);
    const lv = this.game.s.upgrades[kind] || 0;
    return (def?.name ?? PLACE_NAME[kind] ?? kind) + (def && lv ? ` · Stufe ${lv}` : '');
  }

  /**
   * Runde 12b: Reihe oben im Reiter mit allen Kategorien (bei Gebäuden: die Gebäude).
   * Klick = nur diese zeigen, nochmal Klick = abwählen (alle zeigen). Zahl = was dort kaufbar ist.
   */
  private catBar() {
    const bar = document.createElement('div');
    bar.className = 'bldbar' + (this.tab === 'bldg' ? '' : ' subbar');
    this.chips.clear();
    const cur = this.sel[this.tab] ?? '';
    for (const c of this.catList) {
      const b = document.createElement('button');
      const k = c.replace(/^(b|lock):/, '');
      const bld = c.startsWith('b:') || c.startsWith('lock:');
      b.className = (bld ? 'bldchip' : 'subchip') + (c === cur ? ' on' : '');
      b.dataset.cat = c;
      if (bld) {
        b.dataset.bld = k;
        b.dataset.tip = 'bld-' + k;
        b.title = c.startsWith('lock:') ? 'Bauplan: ' + this.bldName(k) : this.bldName(k);
        const sheet = ['env_detail', 'env_wide', 'env'].find(n => hasSheet(n) && hasAnim(n, k));
        // Runde 52: Steinbruch, Sägewerk und Glücksrad haben kein kleines Gebäude-Bild: eigener Ausschnitt
        const chip = sheet ? null : bldChipCanvas(k, (x, R) => paintWheel(x, R, 0, wheelSegments(this.game.s.upgrades.radgold || 0)));
        b.appendChild(sheet ? spriteCanvas(sheet, k, 1) : chip ?? kindIcon(k === 'friedhof' ? 'friedhof' : k === 'tiergarten' ? 'luck' : 'building'));
        if (c.startsWith('lock:')) {
          b.classList.add('lock');
          const l = document.createElement('span');
          l.className = 'lk';
          const d = lockShort(k);
          setZeichen(l, 'schloss', d ? String(d) : '');
          b.appendChild(l);
        } else if (!(this.game.s.upgrades[k] || 0) && !PLACE_NAME[k]) b.classList.add('todo');
      } else {
        b.appendChild(kindIcon(CATS[c]?.icon ?? 'krumel'));
        const t = document.createElement('span');
        t.textContent = __T(CATS[c]?.label ?? c);
        b.appendChild(t);
      }
      const dot = document.createElement('i');
      dot.className = 'dot';
      b.appendChild(dot);
      b.addEventListener('click', () => {
        const pick = (this.sel[this.tab] ?? '') !== c;
        this.sel[this.tab] = pick ? c : '';
        this.rebuild(true);
        // Runde 52 (Wunsch der Person): Gebäude gewählt -> Kamera fährt hin (steht es schon im Bild, bleibt sie)
        if (pick && c.startsWith('b:') && this.built(k)) this.game.showPlace(k, true);
      });
      bar.appendChild(b);
      this.chips.set(c, b);
    }
    this.root.appendChild(bar);
  }

  /** Gesperrtes Gebäude gewählt: was es braucht (erst hier steht der Text). */
  private lockInfo(kind: string) {
    const body = this.section('lock:' + kind, 'Bauplan: ' + this.bldName(kind), 'building', false);
    const p = document.createElement('p');
    p.className = 'bld-info';
    p.textContent = `Gesperrt. Braucht: ${BUILD_REQ[kind]?.text ?? '?'}.`;
    body.appendChild(p);
  }

  /**
   * Runde 12: Ort öffnen (Klick auf Gebäude, Statue, Haus oder Brett in der Welt).
   * flash = Leiste kurz aufleuchten lassen, damit man sieht, wo es hingeht.
   */
  openPlace(tab: Tab, bld?: string, flash = true, cat?: string) {
    const want = bld ? 'b:' + bld : cat;
    const same = tab === this.tab && (!want || this.sel[tab] === want);
    if (want) this.sel[tab] = want;
    this.tab = tab;
    this.rebuild(true);
    if (!same) { this.root.scrollTop = 0; bump(this.root, 'tabin'); }
    // Runde 45: ohne Chip-Reihe (2–3 Kategorien) zur Kategorie scrollen, z. B. Glücksspiel unter dem Nagelbrett
    if (cat && !this.sel[tab]) {
      const sec = [...this.root.querySelectorAll<HTMLElement>('section.cat')].find(e => e.dataset.group === cat);
      if (sec) {
        const rb = this.root.getBoundingClientRect(), sb = sec.getBoundingClientRect();
        // nur scrollen, wenn die Überschrift nicht schon im Blick ist (wiederholte Klicks auf den Automaten reißen nicht)
        if (sb.top < rb.top || sb.top > rb.bottom - 60) this.root.scrollTop = Math.max(0, sb.top - rb.top + this.root.scrollTop - 4);
      }
    }
    if (flash) { const el = document.getElementById('side'); el?.classList.remove('placeflash'); void el?.offsetWidth; el?.classList.add('placeflash'); }
  }

  private savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(this.prefs)); } catch { /* egal */ }
  }

  /** Runde 45: Bereich des aktuellen Reiters. */
  area(): Area { return tabArea(this.tab); }

  /** Runde 45: Kamera ist in einen anderen Bereich gefahren: Leiste zieht mit (nicht, solange die Maus auf der Leiste ist). */
  followArea(a: Area) {
    if (!this.follow || this.hoverSide || a === this.area()) return;
    if (!TABS.some(t => t.area === a && this.live.has(t.id))) return;
    this.setArea(a);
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
    bump(this.root, 'tabin'); // Runde 12: Inhalt gleitet weich herein statt hart zu wechseln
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
    return { lvl, atMax, locked, one, can: one <= s.ore && canSpend(s, one, def.id) && hasMatsFor(s, def.id) };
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
    // Runde 12b: Kategorien des Reiters als Reihe oben; gewählt = nur diese, sonst alle
    this.catList = [...new Set(defs.map(catOf))].sort((a, b) => catRank(a) - catRank(b));
    // Gebäude: die nächsten gesperrten als Schloss dazu (Bedingung erst beim Anklicken)
    if (this.tab === 'bldg' && isUnlocked(this.game.s, 'dorf')) {
      const locked = FUNCTION_BUILDINGS.filter(b => UPGRADES.some(u => u.id === b) && !buildUnlocked(b, this.game.s))
        .sort((a, b) => Number(erstSpaeter(a, this.game.s)) - Number(erstSpaeter(b, this.game.s))).slice(0, 2);
      this.catList.push(...locked.map(b => 'lock:' + b));
    }
    if (this.tab === 'bldg' && !this.live.has('bldg') && this.catList.length) this.live.add('bldg');
    let cur = this.sel[this.tab] ?? '';
    if (cur && !this.catList.includes(cur)) cur = this.sel[this.tab] = '';
    // ohne Chip-Reihe (2–3 Kategorien) gibt es nichts zum Abwählen: immer alle zeigen
    if (cur && this.tab !== 'bldg' && this.catList.length <= 3) cur = this.sel[this.tab] = '';
    const cats = cur ? [cur] : this.catList.filter(c => !c.startsWith('lock:'));
    void tab;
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
        if (st.atMax && !(d.id === 'more' && bedLimited(this.game.s))) { maxed++; if (showMax) rows.push(d); continue; }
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
    return this.tab + '|' + (this.sel[this.tab] ?? '') + ':' + this.catList.join(',') + '|' + [...this.live].join(',') + '|' + p.map(c => `${c.group}:${c.rows.map(r => r.id).join(',')}:${c.hidden}:${c.maxed}`).join('|');
  }

  private rebuild(initial = false, plan = this.plan()) {
    this.key = this.planKey(plan);
    // Runde 45: nur die Reiter des Bereichs, in dem man gerade ist; die anderen Bereiche als Knöpfe darüber
    const area = this.area();
    const liveAreas = AREAS.filter(a => TABS.some(t => t.area === a.id && this.live.has(t.id)));
    for (const [id, b] of this.areaEls) {
      b.classList.toggle('on', id === area);
      const hide = !liveAreas.some(a => a.id === id);
      if (b.hidden !== hide) { b.hidden = hide; if (!hide && !initial) { b.classList.remove('newly'); void b.offsetWidth; b.classList.add('newly'); } }
    }
    const areaBar = document.getElementById('uparea');
    if (areaBar) areaBar.hidden = liveAreas.length < 2;
    for (const [id, b] of this.tabEls) {
      b.classList.toggle('on', id === this.tab);
      const other = tabArea(id) !== area;
      if (other) b.dataset.other = '1'; else delete b.dataset.other;
      const hide = !this.live.has(id) || other;
      if (b.hidden !== hide) { b.hidden = hide; if (!hide && !initial && !other) { b.classList.remove('newly'); void b.offsetWidth; b.classList.add('newly'); } }
    }
    const nTabs = TABS.filter(t => this.live.has(t.id) && t.area === area).length;
    // Ab 6 Reitern zwei Reihen (Symbol neben dem Namen), damit die Namen nicht abgeschnitten werden
    const tabsEl = document.getElementById('uptabs');
    tabsEl?.style.setProperty('--ntab', String(Math.max(1, nTabs > 5 ? Math.ceil(nTabs / 2) : nTabs)));
    tabsEl?.classList.toggle('two', nTabs > 5);
    tabsEl?.classList.toggle('many', nTabs > 6); // Runde 12: 4 je Reihe -> Symbol über dem Namen, sonst wird er abgeschnitten
    tabsEl?.classList.toggle('solo', nTabs < 2); // Runde 45: nur ein Reiter im Bereich -> Reiter-Reihe weg
    const scroll = this.root.scrollTop;
    // Runde 43 (Fehler der Person: nach einem Kauf sprang die Liste): Zeile oben im Blick merken und nach dem
    // Neuaufbau an dieselbe Stelle setzen; reines scrollTop passt nicht, wenn darüber Zeilen kommen oder gehen.
    const anchor = this.anchorRow();
    this.root.innerHTML = '';
    this.rows = [];
    this.cats = [];
    // Erster Eindruck: bei 2–3 Kategorien reichen die Überschriften (Chip-Reihe wäre doppelt); dann alle zeigen
    if (this.catList.length > 3 || this.tab === 'bldg') this.catBar();
    const cur = this.sel[this.tab] ?? '';
    if (cur.startsWith('lock:')) this.lockInfo(cur.slice(5));
    for (const c of plan) {
      const bk = c.group.startsWith('b:') ? c.group.slice(2) : '';
      const body = bk ? this.section(c.group, this.bldName(bk), 'building') : this.section(c.group, __T(CATS[c.group]?.label ?? c.group), CATS[c.group]?.icon ?? 'krumel');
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
    // erst nach update(): das blendet Zeilen ein/aus und ändert die Höhe darüber
    if (anchor) {
      const el = this.root.querySelector<HTMLElement>('#' + anchor.id);
      if (el) this.root.scrollTop = this.rowY(el) - anchor.top;
    }
  }

  /** Erste sichtbare Upgrade-Zeile (Id + Abstand zur Oberkante der Liste), nur wenn die Liste gescrollt ist. */
  private anchorRow(): { id: string; top: number } | null {
    if (this.root.scrollTop < 1) return null;
    const st = this.root.scrollTop, h = this.root.clientHeight;
    // Zeile unter der Maus bzw. gerade gekauft bleibt stehen, sonst die oberste sichtbare
    const hov = this.root.querySelector<HTMLElement>('.up[id]:hover') ?? (this.lastBuy ? this.root.querySelector<HTMLElement>('#up-' + this.lastBuy) : null);
    if (hov) { const y = this.rowY(hov); if (y + hov.offsetHeight > st && y < st + h) return { id: hov.id, top: y - st }; }
    for (const el of this.root.querySelectorAll<HTMLElement>('.up[id]')) {
      const y = this.rowY(el);
      if (y + el.offsetHeight > st + 4 && el.offsetHeight > 0) return { id: el.id, top: y - st };
    }
    return null;
  }

  /** Lage einer Zeile in der Liste (ohne Animations-Verschiebung, anders als getBoundingClientRect). */
  private rowY(el: HTMLElement): number {
    let y = 0;
    for (let e: HTMLElement | null = el; e && e !== this.root; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
    return y;
  }

  /** Kategorie-Kasten mit klickbarem Kopf (einklappen merkt sich das Spiel). */
  private section(group: string, label: string, icon: IconKind, count = true): HTMLElement {
    const cat = document.createElement('section');
    cat.className = 'cat';
    cat.dataset.group = group;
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
    // Runde 15: Meilenstein-Stern hinter der Stufe und dünner Balken bis zum nächsten Meilenstein (unten an der Zeile)
    const ms = document.createElement('span');
    ms.className = 'ms';
    nm.insertBefore(ms, lv.nextSibling);
    const mbar = document.createElement('i');
    mbar.className = 'mbar';
    mbar.appendChild(document.createElement('b'));
    el.appendChild(mbar);
    // Runde 12b: Baumaterial (nur beim Bauen eines Gebäudes)
    const mc = document.createElement('span');
    mc.className = 'mc';
    el.appendChild(mc);
    // Runde 9: Automatik anders markiert: Schalter (0/1) mit „AUTO“-Schild, Ausbau mit „AUSBAU“-Schild
    if (def.group === 'Automatik' || def.group === 'Automatik-Ausbau') {
      const sw = def.group === 'Automatik';
      el.classList.add(sw ? 'auto-sw' : 'auto-up');
      const ab = document.createElement('span');
      ab.className = 'ab';
      setZeichen(ab, 'zahnrad', sw ? 'AUTO' : 'AUSBAU');
      nm.insertBefore(ab, lv);
    }
    if (!initial && !this.shown.has(def.id)) el.classList.add('new');
    this.shown.add(def.id);
    el.addEventListener('click', () => this.buy(def));
    // Runde 33: Spar-Ziel-Nadel rechts oben an der Zeile (Rechtsklick auf die Zeile geht auch)
    let pin: HTMLElement | undefined;
    if (!def.autoOf && def.group !== 'Automatik') {
      pin = document.createElement('span');
      pin.className = 'pin';
      pin.setAttribute('role', 'button');
      pin.title = 'Als Spar-Ziel anpinnen: Erz dafür wird zurückgelegt';
      pin.innerHTML = PIN_SVG;
      pin.addEventListener('click', e => { e.stopPropagation(); this.setGoal(def.id); });
      el.addEventListener('contextmenu', e => { e.preventDefault(); this.setGoal(def.id); });
      el.appendChild(pin);
    }
    const row: Row = { def, el, nm, lv, ef, ct, mc, ms, mbar, pin };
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

  private buy(def: UpgradeDef, fromGoal = false) {
    const s = this.game.s;
    const lvl = s.upgrades[def.id] || 0;
    // Runde 9: gekaufter Automatik-Schalter: Klick schaltet an/aus
    if (def.autoOf && lvl > 0) {
      if (s.autoOff[def.autoOf]) delete s.autoOff[def.autoOf]; else s.autoOff[def.autoOf] = 1;
      this.game.refreshStats();
      sfx('toggle', s.autoOff[def.autoOf] ? 0.6 : 1.1);
      this.update();
      return;
    }
    const isGoal = this.isGoal(def.id);
    // Runde 33: Spar-Ziel kauft immer genau eine Stufe; andere dürfen das zurückgelegte Erz nicht anbrechen
    const budget = this.budget(def);
    const { n, cost } = bulkCost(def, lvl, budget, isGoal ? 1 : s.buyMode, costMult(s, def), capOf(s, def), memOf(s, def), hardMax(s, def));
    if (n === 0 || cost > budget) {
      const want = n === 0 ? bulkCost(def, lvl, Infinity, 1, costMult(s, def), capOf(s, def), memOf(s, def), hardMax(s, def)).cost : cost;
      if (!isGoal && want <= s.ore && goalList(s).length) {
        const row = this.rows.find(r => r.def.id === def.id);
        if (row) { tag(row.el.querySelector('.ct'), 'Erz ist fürs Ziel', '#ffd166'); bump(row.el, 'denied'); }
        bump(this.goalBox, 'jbump');
        sfx('deny');
      }
      return;
    }
    // Runde 12b: Gebäude bauen braucht Material aus dem Untergrund
    if (!hasMatsFor(s, def.id)) { const row = this.rows.find(r => r.def.id === def.id); if (row) tag(row.el.querySelector('.mc'), hasMats(s, def.id) ? 'Material ist fürs Ziel' : 'Material fehlt', hasMats(s, def.id) ? '#ffd166' : '#ff8a8a'); if (row) bump(row.el, 'denied'); sfx('deny'); return; }
    payMats(s, def.id);
    this.lastBuy = def.id;
    window.clearTimeout(this.lastBuyT);
    this.lastBuyT = window.setTimeout(() => { this.lastBuy = ''; }, 6000);
    const before = new Set(this.visibleDefs().map(d => d.id));
    const efBefore = lvl > 0 ? def.effect(lvl) : '';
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
      // Runde 12: Zeile leuchtet einmal weich auf, Erz-Zähler zeigt, dass etwas abgezogen wurde
      bump(row.el, full ? 'boughtmax' : 'bought');
      sfx(full ? 'buymax' : 'buy');
      // Runde 15: Vorher/Nachher steigt als kleine Zahl aus der Zeile auf („+34 → +35 Krümel“)
      if (!def.autoOf) deltaTag(row.el, efBefore, def.effect(lvl + n));
    }
    // Runde 15: Meilenstein (Stern/Krone) gleich hier feiern, nicht erst beim nächsten update()
    this.msCheck(def, lvl, lvl + n, row);
    if (row) row.lastLvl = lvl + n;
    // Runde 54 (Wunsch der Person: mehr Wirkung): der Kauf läuft als Welle durch die Mine bzw. das Nagelbrett
    if (!def.autoOf) {
      const tab = this.placeOf(def).tab, stark = lvl === 0 || lvl + n >= hardMax(s, def) || msCrossed(lvl, lvl + n, def.max).length > 0;
      if (tab === 'board') this.game.wucht.kauf('brett', stark);
      else if (tab === 'krumel' || tab === 'feld' || tab === 'kampf' || this.placeOf(def).cat === 'b:smithy') this.game.wucht.kauf('mine', stark);
    }
    // Runde 15: Gebäude neu gebaut: Konfetti am Gebäude im Dorf und Meldung
    if (lvl === 0 && FUNCTION_BUILDINGS.includes(def.id)) {
      this.game.village.placeParty(def.id, '#ffd166', true);
      this.game.rewards.toast({ text: `${def.name} gebaut!`, sub: BUILD_HELP[def.id]?.bringt ?? 'Steht jetzt im Dorf · Klick drauf für seine Upgrades', color: '#ffd166', icon: 'feat' });
    }
    spent(cost);
    // Runde 33: Spar-Ziel gekauft: Ziel lösen und feiern
    if (isGoal) {
      s.saveGoals = (s.saveGoals ?? []).filter(g => g !== def.id);
      this.goalKey = '';
      this.game.rewards.toast({ text: 'Spar-Ziel erreicht!', sub: fromGoal ? `${def.name} gekauft (selbst, sobald genug da war)` : `${def.name} gekauft`, color: '#ffd166', icon: 'feat' });
      sparks(this.goalBox, 18, ['#ffd166', '#fff3a8', '#ffffff']);
      bump(this.goalBox, 'jbump');
    }
    // Runde 17 (Wunsch der Person): Kauf verändert die Welt? Kamera fährt kurz hin, damit man sieht, was passiert
    const view = worldView(this.game, def.id, lvl);
    if (view) this.game.showOff(view);
    else {
      // Runde 52 (Wunsch der Person): Upgrade eines Gebäudes gekauft -> Kamera zeigt das Gebäude (nur wenn es nicht
      // schon im Bild steht; bei schnellem Nachkaufen bleibt sie einfach dort, siehe game.showPlace)
      const pl = this.placeOf(def);
      const k = pl.cat.startsWith('b:') ? pl.cat.slice(2) : '';
      if (k && !fromGoal && this.built(k)) this.game.showPlace(k);
    }
    this.update();
    // Runde 15: hat der Kauf etwas Neues freigeschaltet? Dann sagen, was, und die neuen Zeilen kurz aufleuchten lassen
    const fresh = this.visibleDefs().filter(d => !before.has(d.id));
    if (fresh.length) {
      const names = fresh.map(d => d.name);
      this.game.rewards.toast({ text: fresh.length > 1 ? `${fresh.length} neue Upgrades` : 'Neues Upgrade', sub: names.slice(0, 3).join(' · ') + (names.length > 3 ? ` · +${names.length - 3}` : ''), color: '#8fd3ff', icon: 'feat' });
      if (row) tag(row.el.querySelector('.nm'), fresh.length > 1 ? `+${fresh.length} neu!` : '+1 neu!', '#8fd3ff');
      sfx('unlock');
      window.setTimeout(() => {
        for (const d of fresh) {
          const r = this.rows.find(q => q.def.id === d.id);
          if (r && r.el.offsetParent) { bump(r.el, 'unlockpop'); sparks(r.el, 14, ['#8fd3ff', '#d8f4ff', '#ffffff']); }
        }
      }, 120);
    }
  }

  /** Runde 15: Stern/Krone und Fortschrittsbalken einer Zeile; merkt Stufen-Sprünge (auch durch Automatik). */
  private msShow(r: Row, lvl: number) {
    const max = r.def.max;
    if (r.lastLvl !== undefined && lvl > r.lastLvl) this.msCheck(r.def, r.lastLvl, lvl, r, true);
    r.lastLvl = lvl;
    if (r.def.autoOf || r.def.group === 'Automatik') { if (r.mbar) r.mbar.hidden = true; return; }
    const rank = msRank(lvl, max);
    const crown = isCrown(rank, max);
    const key = rank ? `${rank}${crown ? 'c' : ''}` : '';
    if (r.ms && r.msKey !== key) {
      r.msKey = key;
      r.ms.textContent = '';
      if (rank) {
        const look = msLook(rank, max);
        r.ms.appendChild(msIcon(crown ? 'crown' : 'star', look.color));
        // bei unbegrenzten Upgrades zählt die Zahl die Sterne mit (ab dem zweiten)
        if (!crown && rank > 1 && !Number.isFinite(max ?? Infinity)) { const b = document.createElement('b'); b.textContent = String(rank); b.style.color = look.color; r.ms.appendChild(b); }
        r.ms.title = crown ? 'Krone: Höchststufe erreicht' : `${look.name}-Stern: Meilenstein Lv ${milestones(max)[rank - 1]} erreicht`;
      } else r.ms.title = '';
    }
    if (r.mbar) {
      const nx = msNext(lvl, max);
      r.mbar.hidden = !nx || lvl === 0;
      if (nx && lvl > 0) {
        const w = Math.round(msProgress(lvl, max) * 100) + '%';
        const fill = r.mbar.firstChild as HTMLElement;
        if (fill.style.width !== w) fill.style.width = w;
        const c = msLook(rank + 1, max).color;
        if (fill.style.background !== c) fill.style.background = c;
        const t = `Nächster Meilenstein: Lv ${nx.to} (${msLook(rank + 1, max).name}${isCrown(rank + 1, max) ? '' : '-Stern'})`;
        if (r.mbar.title !== t) r.mbar.title = t;
      }
    }
  }

  /** Runde 15: Meilenstein erreicht? Funken und Schriftzug an der Zeile, Konfetti am Ort im Dorf, eine gesammelte Meldung. */
  private msCheck(def: UpgradeDef, before: number, after: number, row?: Row, auto = false) {
    if (def.autoOf || def.group === 'Automatik') return;
    const hit = msCrossed(before, after, def.max);
    if (!hit.length) return;
    const rank = msRank(after, def.max), crown = isCrown(rank, def.max), look = msLook(rank, def.max);
    // Runde 54: Sterne aus Automatik-Käufen stehen nur im Verlauf, gefeiert wird erst die Krone
    if (auto && !crown) {
      this.game.rewards.toast({ text: `${def.name}: ${look.name}-Stern`, sub: `Meilenstein Lv ${hit[hit.length - 1]}`, color: look.color, icon: 'feat', quiet: true });
      return;
    }
    if (row && row.el.offsetParent) {
      sparks(row.el, crown ? 30 : 22, [look.color, look.glow, '#ffffff']);
      bump(row.el, 'msup');
      if (!crown) tag(row.ms ?? row.lv, `Lv ${hit[hit.length - 1]}!`, look.color);
    }
    const key = this.worldKey(def);
    if (key === 'board') this.game.art.party(look.color, crown || rank >= 3);
    else if (key && key !== 'plot') this.game.village.placeParty(key, look.color, crown || rank >= 3);
    if (crown || rank >= 3) fireworks(this.game, crown ? 3 : 2);
    sfx('milestone', crown ? 1.33 : 1 + Math.min(4, rank - 1) * 0.06);
    this.msQueue.push({ def, lvl: hit[hit.length - 1] });
    if (!this.msTimer) this.msTimer = window.setTimeout(() => this.msFlush(), 700);
  }

  private msFlush() {
    this.msTimer = 0;
    const q = this.msQueue.splice(0);
    if (!q.length) return;
    if (q.length === 1) {
      const { def, lvl } = q[0];
      const rank = msRank(lvl, def.max), look = msLook(rank, def.max), crown = isCrown(rank, def.max);
      this.game.rewards.toast({ text: crown ? `${def.name}: Krone!` : `${def.name}: ${look.name}-Stern`, sub: `Meilenstein Lv ${lvl} · ${stripTags(def.effect(lvl))}`, color: look.color, icon: 'feat' });
    } else {
      const names = [...new Set(q.map(e => e.def.name))];
      this.game.rewards.toast({ text: `${q.length} Meilensteine`, sub: names.slice(0, 3).join(' · ') + (names.length > 3 ? ` · +${names.length - 3}` : ''), color: '#ffd166', icon: 'feat' });
    }
  }

  update(check = true) {
    const s = this.game.s;
    if (check) {
      const p = this.plan();
      if (this.planKey(p) !== this.key) { this.rebuild(false, p); return; }
    }
    // Runde 33: wichtige Upgrades, Spar-Ziel-Kasten, Ziel selbst kaufen
    const now0 = performance.now() / 1000;
    this.refreshMarks(now0);
    if (this.goalAuto) { const d = goalList(s).find(u => goalReadyFor(s, u)); if (d) { this.buy(d, true); return; } }
    this.renderGoal();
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
      // Runde 33: Reiter mit einem „lohnt sich“-Upgrade oder dem Spar-Ziel bekommt ein kleines Zeichen
      b.classList.toggle('hastop', vis.some(d => this.placeOf(d).tab === id && this.marks.top.has(d.id)));
      b.classList.toggle('hasgoal', vis.some(d => this.isGoal(d.id) && this.placeOf(d).tab === id));
    }
    // Runde 45: Zahl am Bereich-Knopf = kaufbar in den anderen Bereichen
    const curArea = this.area();
    for (const [id, b] of this.areaEls) {
      const nCan = id === curArea ? 0 : vis.filter(d => tabArea(this.placeOf(d).tab) === id && this.affordable(d)).length;
      b.classList.toggle('can', nCan > 0);
      const dot = b.querySelector<HTMLElement>('.dot');
      if (dot) { const t = nCan > 9 ? '9+' : nCan ? String(nCan) : ''; if (dot.textContent !== t) dot.textContent = t; }
      b.classList.toggle('fresh', id !== curArea && vis.some(d => tabArea(this.placeOf(d).tab) === id && this.isFresh(d)));
      b.classList.toggle('hasgoal', vis.some(d => this.isGoal(d.id) && tabArea(this.placeOf(d).tab) === id));
    }
    // Runde 12: kaufbare Upgrades je Gebäude (Zahl an der Gebäude-Reihe) und je Ort in der Welt (goldener Pfeil)
    this.hints.clear();
    for (const d of vis) {
      if (!this.affordable(d)) continue;
      const key = this.worldKey(d);
      if (key) this.hints.set(key, (this.hints.get(key) ?? 0) + 1);
    }
    // Runde 15: Glanz je Ort (Sterne am Gebäude in der Welt): gekaufte Meilensteine aller Upgrades dort
    const byKey = new Map<string, { lvl: number; max: number | undefined }[]>();
    for (const d of vis) {
      if (d.group === 'Automatik' || d.group === 'Automatik-Ausbau') continue;
      const key = this.worldKey(d);
      if (!key || key === 'plot') continue;
      let l = byKey.get(key);
      if (!l) byKey.set(key, l = []);
      l.push({ lvl: s.upgrades[d.id] || 0, max: d.max });
    }
    this.glanz.clear();
    for (const [k, l] of byKey) { const g = placeGlanz(l); if (g) this.glanz.set(k, g); }
    const perCat = new Map<string, number>();
    for (const d of vis) if (this.affordable(d)) { const c = this.placeOf(d).cat; perCat.set(c, (perCat.get(c) ?? 0) + 1); }
    for (const [k, b] of this.chips) {
      const n = k === (this.sel[this.tab] ?? '') ? 0 : perCat.get(k) ?? 0;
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
        const t0 = this.seenSince.get(r.def.id) ?? now;
        this.seenSince.set(r.def.id, t0);
        if (now - t0 > FRESH_SECONDS) { this.seenSince.delete(r.def.id); this.clearFresh(r); }
      } else if (r.nb) this.seenSince.delete(r.def.id);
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
      const isGoal = this.isGoal(r.def.id), budget = this.budget(r.def);
      let { n, cost } = bulkCost(r.def, lvl, budget, isGoal ? 1 : want, costMult(s, r.def), cap, memOf(s, r.def), max);
      if (s.buyMode === 0 && n === 0) ({ n, cost } = bulkCost(r.def, lvl, Infinity, 1, costMult(s, r.def), cap, memOf(s, r.def), max));
      const can = !atMax && !locked && n > 0 && cost <= budget && hasMatsFor(s, r.def.id);
      r.el.classList.toggle('can', can);
      // Runde 33: Spar-Ziel und wichtige Upgrades markieren; „gesperrt fürs Ziel“ = genug Erz, aber zurückgelegt
      r.el.classList.toggle('goal', isGoal);
      const held = !atMax && !isGoal && n > 0 && ((cost <= s.ore && cost > budget) || (cost <= budget && hasMats(s, r.def.id) && !hasMatsFor(s, r.def.id)));
      r.el.classList.toggle('held', held);
      const mk = atMax || r.def.autoOf ? '' : this.marks.top.has(r.def.id) ? 'top' : this.marks.opens.has(r.def.id) ? 'opens' : '';
      if ((r.el.dataset.mark || '') !== mk) {
        r.el.dataset.mark = mk;
        r.nm.querySelector('.kmark')?.remove();
        if (mk) {
          const b = document.createElement('span');
          b.className = 'kmark ' + mk;
          setZeichen(b, mk === 'top' ? 'stern' : 'raute', mk === 'top' ? 'lohnt' : 'öffnet');
          b.title = mk === 'top' ? 'Bringt gerade am meisten Fortschritt für sein Erz' : 'Erste Stufe öffnet Neues (Gebäude oder weitere Upgrades)';
          r.nm.insertBefore(b, r.lv);
        }
      }
      if (r.pin) r.pin.classList.toggle('on', isGoal);
      r.el.classList.toggle('max', atMax);
      r.el.classList.toggle('locked', locked);
      r.el.setAttribute('aria-disabled', String(!can));
      const tier = tierIndex(s, r.def.id);
      const lvT = (tier > 1 ? ` ${roman(tier)}` : '') + (lvl ? ` Lv ${lvl}${Number.isFinite(max) ? '/' + max : ''}` : '');
      if (r.lv.textContent !== lvT) r.lv.textContent = lvT;
      this.msShow(r, lvl);
      // Runde 14: Vorher/Nachher nur an den Stellen, die sich ändern („+34 → +35 Krümel im Schwarm“)
      // Runde 16: Krümel brauchen Betten
      const beds = atMax && r.def.id === 'more' && bedLimited(s);
      const efT0 = beds ? `${r.def.effect(lvl)} · Betten voll: ${isUnlocked(s, 'dorf') ? 'bau ein Haus' : nextSleepMat(s) ? `nächste Schlafmatte bei ${nextSleepMat(s)} m` : 'Häuser kommen mit dem Dorf'}` : lvl === 0 || atMax ? r.def.effect(lvl === 0 ? Math.max(1, n) : lvl) : effectStep(r.def.effect(lvl), r.def.effect(lvl + Math.max(1, n)));
      // Runde 30 (Wunsch der Person): ungebautes Gebäude sagt, wo man es nutzt
      const bh = lvl === 0 ? BUILD_HELP[r.def.id] : undefined;
      const efT = bh ? `${efT0}<span class="bh">${bh.nutzen}</span>` : efT0;
      if (r.ef.dataset.t !== efT) { r.ef.dataset.t = efT; r.ef.innerHTML = efT; }
      const nextT = atMax ? nextTierLevel(s, r.def.id) : null;
      // Münzstufen: Preis in seiner Stufe (z. B. „406K“ + Silber-Icon)
      const cc = coinSplit(cost);
      const ctT = beds ? 'Betten voll' : atMax ? (nextT ? `mehr ab Lv ${nextT}` : 'MAX') : (n > 1 ? `×${n} ` : '') + fmt(cc.v) + (over ? ' ▲' : '');
      const ctTier = atMax || !cc.t ? '' : String(cc.t);
      if (r.ct.textContent !== ctT || (r.ct.dataset.coin || '') !== ctTier) {
        r.ct.dataset.coin = ctTier;
        if (ctTier) r.ct.innerHTML = `${(n > 1 ? `×${n} ` : '') + fmt(cc.v)}<i class="coin c${ctTier}"></i>${over ? ' ▲' : ''}`;
        else r.ct.textContent = ctT;
      }
      r.el.classList.toggle('over', over);
      if (r.mc) {
        const need = matCost(s, r.def.id) as Partial<Record<Mat, number>>;
        const html = (Object.entries(need) as [Mat, number][]).map(([m, k]) => `<i class="${(s.mats[m] || 0) >= k ? '' : 'miss'}"><span class="matico ${MAT_ICO[m]}"></span>${fmt(Math.floor(s.mats[m] || 0))}/${fmt(k)} ${MAT_NAME[m]}</i>`).join('');
        if (r.mc.innerHTML !== html) r.mc.innerHTML = html;
        r.mc.hidden = !html;
      }
      if (r.def.autoOf && lvl > 0) {
        const on = !s.autoOff[r.def.autoOf];
        const t2 = on ? 'AN' : 'AUS';
        if (r.ct.textContent !== t2) r.ct.textContent = t2;
        const e2 = r.def.effect(1) + (on ? ' · läuft' : ' · aus');
        if (r.ef.dataset.t !== e2) { r.ef.dataset.t = e2; r.ef.textContent = e2; }
        if (r.lv.textContent) r.lv.textContent = '';
        r.el.classList.toggle('on', on);
        r.el.classList.toggle('off', !on);
        r.el.classList.remove('max', 'can');
        r.el.setAttribute('aria-disabled', 'false');
        r.el.title = on ? 'Klick: ausschalten' : 'Klick: wieder einschalten';
        continue;
      }
      const tip = locked ? `Grab tiefer: die nächste Stufe gibt es ab ${nextCapDepth(r.def, lvl)} m.` : over ? `Tiefen-Stufe erreicht: jede Stufe mehr kostet ×${fmt(OVERCAP)} und mehr. Ab ${nextCapDepth(r.def, lvl)} m wird sie wieder normal teuer.` : '';
      const tip2 = held ? 'Erz ist fürs Spar-Ziel zurückgelegt (oben in der Leiste lösen)' + (tip ? ' · ' + tip : '') : tip;
      if (r.el.title !== tip2) r.el.title = tip2;
      // Erinnerung: Stufe schon in einem früheren Lauf gekauft -> billiger
      const mem = !atMax && !locked && lvl < memOf(s, r.def);
      if (r.ct.classList.contains('mem') !== mem) { r.ct.classList.toggle('mem', mem); r.ct.title = mem ? 'Erinnerung: kennst du schon aus dem letzten Lauf, kostet nur die Hälfte' : ''; }
    }
  }
}


/** Runde 45: zu welchem Bereich (Dorf/Mine/Plinko) ein Reiter gehört. */
export function tabArea(t: Tab): Area { return TABS.find(x => x.id === t)?.area ?? 'field'; }
