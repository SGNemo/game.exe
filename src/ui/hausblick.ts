// Runde 50 (Wunsch der Person): in die Wohnhäuser hineinschauen. Klick aufs Haus -> „Hineinschauen“ ->
// die Kamera zoomt ans Haus, dann öffnet sich das Haus als Schnitt (Puppenhaus): Stube, Schlafkammer, Dachboden.
// Drinnen tun die Bewohner, was zur Tageszeit, zu ihrem Wesen und zum Haus passt (data/hausblick.ts), Arbeiter-Krümel
// schlafen auf Matten, und es gibt kleine Geheimnisse zum Anklicken. Nur Optik: nichts wird gespeichert außer
// den gefundenen Geheimnissen (localStorage `kb-haus-funde`, nicht im Spielstand).
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { WORKERS } from '../data/cards';
import {
  bettenVon, GEHEIMNISSE, GEHEIMNIS_BY_ID, geheimnisseVon, hashN, INNEN_STIL, moebel, planeHaus, zimmerFuer,
  type InnenStil, type Mitglied, type Szene, type Tageszeit, type Zimmer,
} from '../data/hausblick';
import { HOUSE_STYLE_NAMES } from '../data/village';
import { VILLAGER_NAMES } from '../data/villagers';
import { sfx } from '../sfx';
import { GROUND_Y } from '../world/field';
import type { Game } from '../world/game';
import { dayPhase, daylight, skyPart } from '../world/sky';
import type { EnvProp, Villager } from '../world/village';
import { isModalOpen } from './modal';
import { glowDisc } from './parkart';
import { zeichen } from './zeichen';

// ------------------------------------------------------------ Maße (Szenen-Pixel)
/** Nummern der Familien in leeren Häusern (weit über allen echten Bewohnern, für Name und Wesen). */
const FAMILY_ID = 9000;
const SW = 264;
const WALL = 6;
const RW = 184;
const RH = 52;
const SLAB = 6;
const HX = Math.round((SW - RW) / 2) - WALL;
const RX = HX + WALL;
const ROOF_H = 34, ATTIC_H = 50;
const GROUND = 16;
const TOP = 12;

const FUNDE_KEY = 'kb-haus-funde';
function funde(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(FUNDE_KEY) || '[]')); } catch { return new Set(); }
}
function merke(id: string): boolean {
  const f = funde();
  if (f.has(id)) return false;
  f.add(id);
  try { localStorage.setItem(FUNDE_KEY, JSON.stringify([...f])); } catch { /* egal */ }
  return true;
}

// ------------------------------------------------------------ Farben je Innen-Stil
interface Look { wand: string[]; boden: string[]; balken: string[]; aussen: string[]; dach: string[]; dachHell: string }
const LOOK: Record<InnenStil, Look> = {
  holz: { wand: ['#3a2420', '#4a2e26', '#5a382c', '#6a4434'], boden: ['#2c1a16', '#4a2e22', '#6a4430', '#86583c'], balken: ['#21130f', '#33201a', '#4a2e22'], aussen: ['#2e1c18', '#4a2e24', '#6a4432'], dach: ['#3a1620', '#5a2230', '#7a3040'], dachHell: '#94404c' },
  stein: { wand: ['#2c2834', '#3a3442', '#484152', '#585062'], boden: ['#211d28', '#38323f', '#4c4555', '#625a6c'], balken: ['#1c1416', '#2e2020', '#44302a'], aussen: ['#2a2632', '#423b4c', '#5c5468'], dach: ['#1c2232', '#2a3248', '#3a4560'], dachHell: '#52608a' },
  stadt: { wand: ['#2a2638', '#3c3450', '#4a4060', '#5a3e52'], boden: ['#2a1814', '#46281e', '#62382a', '#7c4a34'], balken: ['#1e1214', '#30201c', '#46302a'], aussen: ['#2c2a3a', '#46425a', '#625c78'], dach: ['#143032', '#1e4446', '#2a5a58'], dachHell: '#3c7a72' },
  pilz: { wand: ['#3c3028', '#4e3e32', '#5e4c3c', '#6e5a46'], boden: ['#1c2018', '#2a3222', '#3c4a2c', '#4e5e36'], balken: ['#2a2018', '#3c2e22', '#54402e'], aussen: ['#4a3c30', '#6a5844', '#8a765c'], dach: ['#4a1418', '#701e22', '#94302e'], dachHell: '#b84a3c' },
};
const CURTAIN = ['#8a3a52', '#3a5a8a', '#4a7a4a', '#8a6a2a', '#6a4a8a'];
/** Himmel im Fenster je Tageszeit [oben, unten] */
/** Raster für weiche Farb-Übergänge in Pixel-Art */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SKY: Record<Tageszeit, [string, string]> = {
  Morgen: ['#4a3a7a', '#d68a7a'], Tag: ['#3a4a8a', '#8a86c0'], Abend: ['#3e2868', '#c86a6a'], Nacht: ['#0e0a22', '#1e1640'],
};
/** ferne Landschaft im Fenster je Biom */
const LAND: Record<string, string> = { tal: '#2a4a32', herbst: '#5a3a1e', winter: '#8a92b0', wueste: '#8a5a32', kueste: '#24486a', kristall: '#4a3a7a' };

/** Feste Plätze im Zimmer (x ab Zimmer-Innenkante). */
const PLATZ_X: Record<Zimmer, Record<string, number>> = {
  stube: { herd: 24, feuer: 44, uhr: 54, fenster: 76, mitte: 70, tisch: 122, sitzL: 103, sitzR: 141, sessel: 160, lampe: 178, regal: 122, bild: 160, katze: 46, maus: 92, bett: 156, pflanze: 92 },
  kammer: { bett: 26, bett2: 158, bett3: 64, nachttisch: 92, truhe: 118, fenster: 108, vorbett: 46, bild: 26, matte: 96 },
  boden: { staffelei: 40, teleskop: 112, kisten: 152, spiel: 72, kraeuter: 92, fenster: 92 },
};

interface Person { v: Villager; s: Szene; x: number; y: number; z: Zimmer; flip: boolean; anim: string; hop: number; say: string; sayT: number }
interface Hit { x: number; y: number; w: number; h: number; kind: 'p' | 'g'; id: string | number }
interface Fx { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'steam' | 'smoke' | 'spark' | 'heart' | 'note' | 'z' | 'crumb' | 'star'; c?: string }

let offen: HausBlick | null = null;

/** Tupfen auf dem Pilz-Dach: Lage im Dach (−1…1, 0…1) und Radius */
const TUPFEN: readonly (readonly [number, number, number])[] = [
  [-0.86, 0.8, 4], [-0.72, 0.56, 2.5], [-0.58, 0.6, 1.6], [-0.5, 0.32, 4.5], [-0.3, 0.2, 2.4], [-0.14, 0.09, 3.4], [0.1, 0.13, 4.6], [0.3, 0.14, 2.2], [0.42, 0.33, 3.8], [0.6, 0.42, 2.4], [0.72, 0.62, 4.4], [0.9, 0.86, 3],
];
export function openHausBlick(g: Game, n: number) {
  if (offen) return;
  const p = g.village.props.find(q => q.kind.startsWith('house_') && q.n === n);
  if (!p) return;
  offen = new HausBlick(g, p);
}

class HausBlick {
  private root: HTMLDivElement;
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tcv: HTMLCanvasElement;
  private tctx: CanvasRenderingContext2D;
  private shade = document.createElement('canvas');
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  private sh = 200; private k = 4;
  private zimmer: Zimmer[] = ['stube'];
  private stil: InnenStil = 'holz';
  private styleIdx = 0;
  private tier = 0;
  private hat = new Set<string>();
  private betten = 1;
  private geheim: string[] = [];
  private leute: Person[] = [];
  private workers: { sheet: string; x: number; z: Zimmer }[] = [];
  private fx: Fx[] = [];
  private hits: Hit[] = [];
  private hover: Hit | null = null;
  private act: Record<string, number> = {};
  private note: { text: string; sub: string; t: number } | null = null;
  private t = 0;
  private last = performance.now();
  private raf = 0;
  private closing = false;
  private planT = 0;
  private zeit: Tageszeit = 'Tag';
  private back: { x: number; y: number; z: number };
  private head: HTMLElement; private list: HTMLElement; private hint: HTMLElement;
  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !isModalOpen()) { e.stopPropagation(); this.close(); } };
  private onResize = () => this.fit();

  constructor(private g: Game, private p: EnvProp) {
    const anyG = g as unknown as { camX: number; camY: number; userZoom: number };
    this.back = { x: anyG.camX, y: anyG.camY, z: anyG.userZoom };
    g.zoomTo(p.x, GROUND_Y - 20, 8);
    sfx('open', 1.1);
    const root = this.root = document.createElement('div');
    root.className = 'hausblick';
    root.innerHTML = `
      <canvas class="hb-cv"></canvas><canvas class="hb-tx"></canvas>
      <div class="hb-top">
        <div class="hb-box"><b class="hb-title"></b><div class="hb-list"></div></div>
        <div class="hb-btns"><button class="px-btn hb-close">Zurück ${zeichen('kreuz')}</button></div>
      </div>
      <div class="hb-hint"></div>`;
    this.cv = root.querySelector('.hb-cv')!;
    this.ctx = this.cv.getContext('2d')!;
    this.tcv = root.querySelector('.hb-tx')!;
    this.tctx = this.tcv.getContext('2d')!;
    this.head = root.querySelector('.hb-title')!;
    this.list = root.querySelector('.hb-list')!;
    this.hint = root.querySelector('.hb-hint')!;
    root.querySelector('.hb-close')!.addEventListener('click', () => this.close());
    this.cv.addEventListener('pointermove', e => this.move(e));
    this.cv.addEventListener('pointerdown', e => this.click(e));
    root.addEventListener('pointerdown', e => { if (e.target === root) this.close(); });
    document.body.appendChild(root);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('resize', this.onResize);
    this.setup();
    this.fit();
    setTimeout(() => { if (!this.closing) { root.classList.add('on'); g.parkOpen = true; } }, 480);
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.g.parkOpen = false;
    this.root.classList.remove('on');
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('resize', this.onResize);
    this.g.zoomTo(this.back.x, this.back.y, Math.max(1, this.back.z));
    sfx('close', 0.9);
    setTimeout(() => { cancelAnimationFrame(this.raf); this.root.remove(); offen = null; }, 360);
  }

  // ------------------------------------------------------------ Aufbau
  private setup() {
    const p = this.p, vil = this.g.village;
    const n = p.n ?? 0;
    this.styleIdx = vil.styleOf(n);
    this.stil = INNEN_STIL[this.styleIdx] ?? 'holz';
    this.tier = p.tier ?? 0;
    this.zimmer = zimmerFuer(p.floors ?? 0);
    this.hat = moebel(this.tier);
    this.betten = bettenVon(this.zimmer, this.tier);
    this.geheim = geheimnisseVon(n, this.zimmer, this.hat);
    this.sh = TOP + (this.zimmer.includes('boden') ? ATTIC_H + 8 : ROOF_H) + this.zimmer.filter(z => z !== 'boden').length * (RH + SLAB) + GROUND;
    this.plan();
  }

  /** Bodenhöhe (Szenen-y) eines Zimmers. */
  private floorY(z: Zimmer): number {
    const base = this.sh - GROUND;
    if (z === 'stube') return base;
    if (z === 'kammer') return base - (RH + SLAB);
    return base - (this.zimmer.includes('kammer') ? 2 : 1) * (RH + SLAB);
  }

  private residents(): Villager[] {
    const vil = this.g.village;
    const all = vil.villagers.filter(v => !v.courier);
    const own = all.filter(v => vil.life.homeX(v) === this.p.x).slice(0, 4);
    this.besuch = null;
    // wer eingetragen wohnt, ist tagsüber oft bei der Arbeit: ein Familienmitglied hütet immer das Haus
    if (own.length) return own.length < 4 ? [...own, this.familie()[0]] : own;
    // Im Dorf wohnen weniger Bewohner, als es Häuser gibt. Ein Haus ohne eingetragene Bewohner hat
    // trotzdem eine kleine Familie (nur Bild, nicht in der Dorf-Liste, keine Wirkung aufs Spiel).
    const fam = this.familie();
    if (this.zeit === 'Nacht') return fam;
    // tagsüber schaut manchmal ein Nachbar vorbei (fest je Haus und fünf Minuten, damit es nicht springt)
    const awake = all.filter(v => !v.asleep);
    if (!awake.length || hashN((this.p.n ?? 0) * 11 + Math.floor(this.g.time / 300)) % 3 !== 0) return fam;
    const v = awake[hashN((this.p.n ?? 0) * 7 + Math.floor(this.g.time / 300)) % awake.length];
    this.besuch = v;
    return [...fam.slice(0, 3), v];
  }
  /** Familie eines Hauses ohne Bewohner: 1–3 Krümel, fest je Hausnummer (eigene Nummern ab FAMILY_ID). */
  private fam: Villager[] | null = null;
  private familie(): Villager[] {
    if (this.fam) return this.fam;
    const n = this.p.n ?? 0;
    const size = 1 + hashN(n * 13 + 5) % 3;
    const look = ['', '_b', '_c'];
    this.fam = Array.from({ length: size }, (_, k) => ({
      x: 0, tx: 0, wait: 0, inside: 1, v: 0, dir: 1, carry: '', phase: k,
      variant: look[hashN(n * 5 + k * 3 + 1) % 3], id: FAMILY_ID + n * 4 + k,
    } as Villager));
    return this.fam;
  }
  private besuch: Villager | null = null;
  /** Name für die Anzeige: Familienmitglieder bekommen eigene Namen ohne Nummer, nie doppelt im Haus. */
  private famNames: Map<Villager, string> | null = null;
  private nameOf(v: Villager): string {
    if ((v.id ?? 0) < FAMILY_ID) return this.g.village.life.nameOf(v);
    if (!this.famNames) {
      this.famNames = new Map();
      const life = this.g.village.life;
      const used = new Set(this.g.village.villagers.filter(o => (o.id ?? 0) < FAMILY_ID && life.homeX(o) === this.p.x).map(o => life.nameOf(o)));
      if (this.besuch) used.add(life.nameOf(this.besuch));
      const n = this.p.n ?? 0, len = VILLAGER_NAMES.length;
      let k = hashN(n * 17 + 3) % len;
      for (const m of this.familie()) {
        let tries = 0;
        while (used.has(VILLAGER_NAMES[k % len]) && tries++ < len) k += 7;
        const name = VILLAGER_NAMES[k % len];
        used.add(name); this.famNames.set(m, name); k += 11;
      }
    }
    return this.famNames.get(v) ?? this.g.village.life.nameOf(v);
  }

  /** Wer ist daheim, was tut er, wo steht er. Alle paar Sekunden neu (die Tätigkeit wechselt langsam). */
  private plan() {
    const g = this.g, vil = g.village, life = vil.life;
    const ph = dayPhase(g.time);
    this.zeit = skyPart(ph) as Tageszeit;
    const res = this.residents();
    const mit: Mitglied[] = res.map((v, i) => ({ id: v.id ?? i, wesen: life.who(v)?.trait.id, job: v === this.besuch ? undefined : v.job?.name, schlaeft: v !== this.besuch && !!v.asleep, gast: v === this.besuch, drin: v === this.fam?.[0] }));
    const szenen = planeHaus(this.p.n ?? 0, mit, this.zeit, g.time, this.zimmer, this.hat, this.betten);
    const old = new Map(this.leute.map(q => [q.v, q]));
    const used: Record<string, number> = {};
    this.leute = [];
    res.forEach((v, i) => {
      const s = szenen[i];
      if (!s?.tat) { this.leute.push({ v, s, x: -99, y: 0, z: 'stube', flip: false, anim: 'idle', hop: 0, say: '', sayT: 0 }); return; }
      const z = s.zimmer ?? s.tat.zimmer;
      const P = PLATZ_X[z];
      const key = s.tat.platz;
      const nth = used[z + key] = (used[z + key] ?? 0) + 1;
      let x = P[key] ?? 90;
      let flip = false;
      if (key === 'tisch') { x = nth === 1 ? P.sitzL : P.sitzR; flip = nth !== 1; }
      if (key === 'bett') x = nth === 1 ? P.bett : nth === 2 ? P.bett2 : P.bett3;
      if (key === 'mitte') x = 70 + ((hashN((v.id ?? i) * 3 + Math.floor(g.time / 40)) % 50) - 25);
      if (key === 'herd') { x = P.herd + 16; flip = true; }
      if (key === 'feuer') { x = P.feuer; flip = true; }
      if (key === 'sessel') { x = P.sessel; }
      if (key === 'fenster') { x = P.fenster + (z === 'kammer' ? -12 : 0); }
      if (key === 'staffelei') { x = P.staffelei + 14; flip = true; }
      if (key === 'teleskop') { x = P.teleskop + 10; flip = true; }
      if (key === 'kisten') { x = P.kisten - 16; }
      if (key === 'vorbett') x = P.vorbett + (nth - 1) * 16;
      if (z === 'stube' && key === 'bett') x = P.bett;
      const q = old.get(v);
      this.leute.push({ v, s, x, y: this.floorY(z), z, flip: key === 'bett' ? false : flip, anim: s.tat.anim, hop: q?.hop ?? 0, say: q?.say ?? '', sayT: q?.sayT ?? 0 });
    });
    // müde Arbeiter-Krümel, die gerade in diesem Haus schlafen
    const hi = g.houses.findIndex(h => h.x === this.p.x);
    const kinds: string[] = [];
    if (hi >= 0) for (const k of g.krumel) if (k.house === hi && (k.mode === 'sleep' || k.mode === 'tobed')) kinds.push(k.kind);
    const wz: Zimmer = this.zimmer.includes('kammer') ? 'kammer' : 'stube';
    this.workers = kinds.slice(0, 3).map((kind, i) => {
      const sheet = WORKERS[kind]?.sheet ?? 'krumel';
      const x = wz === 'kammer' ? PLATZ_X.kammer.matte + i * 22 - (i === 2 ? 66 : 0) : 30 + i * 20;
      return { sheet: hasSheet(sheet) && hasAnim(sheet, 'sleep') ? sheet : 'krumel', x, z: wz };
    });
    this.renderList(szenen, res);
  }

  private renderList(sz: Szene[], res: Villager[]) {
    const esc = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
    this.head.textContent = `Haus ${(this.p.n ?? 0) + 1} · ${HOUSE_STYLE_NAMES[this.styleIdx] ?? ''} · ${this.zeit}`;
    const rows = res.map((v, i) => {
      const s = sz[i];
      const gast = v === this.besuch ? ' <i>(zu Besuch)</i>' : '';
      return `<div class="hb-row${s?.tat ? '' : ' weg'}"><b>${esc(this.nameOf(v))}</b>${gast} ${esc(s?.tat ? s.tat.text : s?.weg ?? '')}</div>`;
    });
    if (this.workers.length) rows.push(`<div class="hb-row"><b>${this.workers.length === 1 ? 'Ein Arbeiter-Krümel' : `${this.workers.length} Arbeiter-Krümel`}</b> ${this.workers.length === 1 ? 'ruht sich aus' : 'ruhen sich aus'}</div>`);
    if (!rows.length) rows.push('<div class="hb-row weg">Gerade ist niemand daheim. Die Katze hütet das Haus.</div>');
    this.list.innerHTML = rows.join('');
    this.renderHint();
  }

  private renderHint() {
    const f = funde();
    const n = GEHEIMNISSE.filter(x => f.has(x.id)).length;
    const hier = this.geheim.filter(id => !f.has(id)).length;
    this.hint.textContent = `Bewohner anklicken = Hallo sagen · Geheimnisse im Dorf: ${n}/${GEHEIMNISSE.length}${hier ? ` · hier ist noch etwas versteckt` : ''}`;
  }

  private fit() {
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth * dpr, H = window.innerHeight * dpr;
    this.k = Math.max(2, Math.floor(Math.min((W * 0.94) / SW, (H * 0.8) / this.sh)));
    this.cv.width = SW; this.cv.height = this.sh;
    const cw = (SW * this.k) / dpr, ch = (this.sh * this.k) / dpr;
    for (const c of [this.cv, this.tcv]) {
      c.style.width = `${cw}px`; c.style.height = `${ch}px`;
      c.style.left = `${Math.round((window.innerWidth - cw) / 2)}px`;
      c.style.top = `${Math.round((window.innerHeight - ch) / 2 + ch * 0.03)}px`;
    }
    this.tcv.width = SW * this.k; this.tcv.height = this.sh * this.k;
    this.ctx.imageSmoothingEnabled = false;
    this.shade.width = SW; this.shade.height = this.sh;
    this.bgKey = '';
  }

  // ------------------------------------------------------------ Hintergrund (Haus, Wände, Fenster), gemalt einmal je Tageszeit
  private bake(): HTMLCanvasElement {
    const bio = this.g.surface?.biome?.id ?? 'tal';
    const key = `${this.zeit}|${bio}|${this.sh}`;
    if (this.bg && this.bgKey === key) return this.bg;
    this.bgKey = key;
    const cv = this.bg ?? document.createElement('canvas');
    cv.width = SW; cv.height = this.sh;
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, SW, this.sh);
    const L = LOOK[this.stil];
    const px = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // Himmel hinter dem Haus: Stufen mit gerastertem Übergang (Runde 51, vorher harte Streifen)
    const [st, sb] = SKY[this.zeit];
    const sky = this.sh - GROUND;
    const N = 14, stufen = Array.from({ length: N + 1 }, (_, b) => mix(st, sb, b / N));
    for (let y = 0; y < sky; y++) {
      const v = (y / sky) * N, b = Math.floor(v);
      px(0, y, SW, 1, stufen[b]);
      for (let k = 0; k < 4; k++) if (v - b > (BAYER4[(y & 3) * 4 + k] + 0.5) / 16) { c.fillStyle = stufen[b + 1]; for (let x = k; x < SW; x += 4) c.fillRect(x, y, 1, 1); }
    }
    if (this.zeit === 'Nacht' || this.zeit === 'Abend') for (let i = 0; i < 40; i++) {
      const h = hashN(i * 7 + 3), x = h % SW, y = (h >>> 9) % Math.max(10, sky - 30);
      if (x > HX - 4 && x < HX + RW + 2 * WALL + 4) continue;
      px(x, y, 1, 1, this.zeit === 'Nacht' ? '#c8b8f0' : '#a890d0');
    }
    // ferne Hügel und Boden
    const land = LAND[bio] ?? LAND.tal;
    for (let x = 0; x < SW; x++) { const h = 6 + Math.round(4 * Math.sin(x * 0.05) + 3 * Math.sin(x * 0.13 + 1)); px(x, sky - h, 1, h, mix(land, '#100a1c', this.zeit === 'Nacht' ? 0.6 : 0.35)); }
    for (let y = sky; y < this.sh; y++) px(0, y, SW, 1, mix(bio === 'winter' ? '#c8d0e8' : bio === 'wueste' ? '#b08048' : '#3a6a3a', '#0c0818', 0.35 + (y - sky) * 0.04 + (this.zeit === 'Nacht' ? 0.25 : 0)));
    for (let x = 0; x < SW; x += 1) if (hashN(x * 13) % 5 === 0) px(x, sky - 1, 1, 1 + (hashN(x) % 2), bio === 'winter' ? '#e8ecf8' : '#4a7a42');
    // Haus-Hülle
    const hx0 = HX, hx1 = HX + RW + 2 * WALL;
    const bottom = sky;
    const topRoom = this.zimmer.includes('boden') ? this.floorY('boden') : this.floorY(this.zimmer[this.zimmer.length - 1]) - RH;
    const shellTop = this.zimmer.includes('boden') ? topRoom : topRoom - SLAB;
    for (let y = shellTop; y < bottom; y++) for (let x = hx0; x < hx1; x++) {
      const k = hashN(x * 7 + y * 131) % 9;
      px(x, y, 1, 1, L.aussen[k === 0 ? 0 : k === 1 ? 2 : 1]);
    }
    // Zimmer
    for (const z of this.zimmer) this.paintRoom(c, z, L);
    // Dach
    this.paintRoof(c, L, shellTop);
    // Grasnarbe vor dem Haus
    for (let x = hx0 - 4; x < hx1 + 4; x++) if (hashN(x * 5 + 1) % 3 === 0) px(x, bottom - 1, 1, 2, bio === 'winter' ? '#dce2f2' : '#3e6e3a');
    return (this.bg = cv);
  }

  private paintRoom(c: CanvasRenderingContext2D, z: Zimmer, L: Look) {
    const px = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const fy = this.floorY(z);
    const attic = z === 'boden';
    const top = attic ? fy - ATTIC_H : fy - RH;
    const inside = (x: number, y: number) => {
      if (!attic) return true;
      const knee = 12, ridge = ATTIC_H, mid = RX + RW / 2;
      const h = knee + (ridge - knee) * (1 - Math.abs(x + 0.5 - mid) / (RW / 2));
      return y >= fy - h;
    };
    // Wand
    for (let y = top; y < fy; y++) for (let x = RX; x < RX + RW; x++) {
      if (!inside(x, y)) continue;
      const rx = x - RX, ry = y - top;
      let col = L.wand[1];
      const h = hashN(x * 31 + y * 7 + 5);
      if (this.stil === 'holz' || attic) {
        const plank = Math.floor(rx / 7), d = rx % 7;
        col = L.wand[d === 0 ? 0 : d === 1 ? 3 : (plank + Math.floor(ry / 19)) % 3 === 0 ? 2 : 1];
        if (d > 1 && h % 23 === 0) col = L.wand[0];
      } else if (this.stil === 'stein') {
        const row = Math.floor(ry / 7), off = row % 2 ? 6 : 0, bx = (rx + off) % 12, by = ry % 7;
        col = by === 0 || bx === 0 ? L.wand[0] : by === 1 || bx === 1 ? L.wand[3] : (hashN(Math.floor((rx + off) / 12) * 17 + row * 5) % 3 === 0 ? L.wand[2] : L.wand[1]);
        if (col !== L.wand[0] && h % 17 === 0) col = L.wand[0];
      } else if (this.stil === 'stadt') {
        const panel = fy - y <= 12;
        if (panel) col = fy - y === 12 ? '#7a5038' : fy - y === 11 ? '#3a2018' : (rx % 12 === 0 ? '#2a1610' : '#4e2e22');
        else { const s = Math.floor(rx / 4) % 2; col = s ? L.wand[2] : L.wand[1]; if (s && (ry % 8 === 3) && rx % 4 === 1) col = L.wand[3]; }
      } else {
        // Pilz: weiche Lehm-Wand mit Flecken, Ecken rund
        const n = (Math.sin(rx * 0.21 + ry * 0.13) + Math.sin(rx * 0.07 - ry * 0.3)) * 0.5;
        col = n > 0.45 ? L.wand[3] : n > 0 ? L.wand[2] : n > -0.5 ? L.wand[1] : L.wand[0];
        const cx = Math.min(rx, RW - 1 - rx), cy = ry;
        if (cx < 4 && cy < 4 && (4 - cx) ** 2 + (4 - cy) ** 2 > 16) col = L.aussen[0];
      }
      // Schatten unter der Decke und in den Ecken (macht den Raum tiefer)
      if (ry < 3 && !attic) col = mix(col, '#0c0814', 0.55 - ry * 0.15);
      if (rx < 2 || rx > RW - 3) col = mix(col, '#0c0814', 0.35);
      px(x, y, 1, 1, col);
    }
    if (!attic) {
      // Deckenbalken
      for (let x = RX; x < RX + RW; x += 46) { px(x + 20, top, 5, 3, L.balken[1]); px(x + 20, top, 5, 1, L.balken[2]); px(x + 24, top, 1, 3, L.balken[0]); }
    } else {
      // Sparren und rundes Giebelfenster
      for (let x = RX + 8; x < RX + RW - 8; x += 22) for (let y = top; y < fy; y++) if (inside(x, y) && inside(x + 2, y)) { px(x, y, 2, 1, L.balken[1]); px(x, y, 1, 1, L.balken[2]); }
    }
    // Fußleiste und Boden-Brett
    px(RX, fy - 2, RW, 2, L.balken[2]); px(RX, fy - 2, RW, 1, L.balken[1]);
    for (let x = RX - WALL; x < RX + RW + WALL; x++) {
      const k = (x - RX) % 9;
      px(x, fy, 1, 1, L.boden[3]);
      px(x, fy + 1, 1, 1, k === 0 ? L.boden[0] : L.boden[2]);
      for (let y = fy + 2; y < fy + SLAB; y++) px(x, y, 1, 1, y === fy + SLAB - 1 ? L.boden[0] : L.boden[1]);
    }
    // Fenster
    const P = PLATZ_X[z];
    const wx = RX + (P.fenster ?? 90);
    if (attic) this.paintRound(c, wx, top + 18, L);
    else this.paintWindow(c, wx, fy - 40, z === 'stube' ? 18 : 16, 18, L);
  }

  private paintWindow(c: CanvasRenderingContext2D, cx: number, y0: number, w: number, h: number, L: Look) {
    const px = (x: number, y: number, ww: number, hh: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
    const x0 = Math.round(cx - w / 2);
    const bio = this.g.surface?.biome?.id ?? 'tal';
    const [st, sb] = SKY[this.zeit];
    for (let y = 0; y < h; y++) px(x0, y0 + y, w, 1, mix(st, sb, y / h));
    if (this.zeit === 'Nacht') { px(x0 + 3, y0 + 3, 1, 1, '#d8c8ff'); px(x0 + w - 5, y0 + 6, 1, 1, '#b8a8e8'); px(x0 + w - 6, y0 + 2, 3, 3, '#e8e0c8'); px(x0 + w - 5, y0 + 2, 2, 2, '#f4ecd8'); }
    const land = LAND[bio] ?? LAND.tal;
    for (let x = 0; x < w; x++) { const hh = 3 + Math.round(2 * Math.sin((x + cx) * 0.4)); px(x0 + x, y0 + h - hh, 1, hh, mix(land, '#0c0818', this.zeit === 'Nacht' ? 0.55 : 0.2)); }
    if (bio === 'winter') for (let x = 0; x < w; x++) px(x0 + x, y0 + h - 2, 1, 1, '#e8ecf8');
    // Rahmen, Sprossen, Fensterbank
    const fr = L.balken;
    px(x0 - 2, y0 - 2, w + 4, 2, fr[2]); px(x0 - 2, y0 + h, w + 4, 2, fr[1]);
    px(x0 - 2, y0, 2, h, fr[2]); px(x0 + w, y0, 2, h, fr[1]);
    px(Math.round(cx) - 1, y0, 1, h, fr[1]); px(x0, y0 + Math.floor(h / 2), w, 1, fr[1]);
    px(x0 - 4, y0 + h + 2, w + 8, 2, fr[2]); px(x0 - 4, y0 + h + 2, w + 8, 1, '#8a6a4e');
    // Vorhänge
    const cur = CURTAIN[hashN((this.p.n ?? 0) * 3 + 1) % CURTAIN.length];
    for (let y = -3; y < h - 2; y++) {
      const wL = y < h - 6 ? 3 : 2;
      px(x0 - 4, y0 + y, wL, 1, (y % 4 === 0) ? mix(cur, '#000', 0.3) : cur);
      px(x0 + w + 4 - wL, y0 + y, wL, 1, (y % 4 === 2) ? mix(cur, '#000', 0.3) : cur);
    }
    px(x0 - 6, y0 - 4, w + 12, 1, '#5a4030');
    // Blumentopf auf der Bank
    px(x0 + 2, y0 + h - 1, 4, 3, '#a8563a'); px(x0 + 2, y0 + h - 1, 4, 1, '#c8744a');
    px(x0 + 3, y0 + h - 4, 1, 3, '#3e7a42'); px(x0 + 2, y0 + h - 5, 3, 1, '#d86a8a'); px(x0 + 3, y0 + h - 6, 1, 1, '#f09aaa');
  }

  private paintRound(c: CanvasRenderingContext2D, cx: number, cy: number, L: Look) {
    const [st, sb] = SKY[this.zeit];
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
      const d = Math.hypot(x, y);
      if (d > 8.5) continue;
      c.fillStyle = d > 6.5 ? (x + y < 0 ? L.balken[2] : L.balken[1]) : mix(st, sb, (y + 6) / 12);
      c.fillRect(cx + x, cy + y, 1, 1);
    }
    c.fillStyle = L.balken[1]; c.fillRect(cx, cy - 6, 1, 13); c.fillRect(cx - 6, cy, 13, 1);
    if (this.zeit === 'Nacht') { c.fillStyle = '#d8c8ff'; c.fillRect(cx - 3, cy - 3, 1, 1); c.fillRect(cx + 3, cy + 2, 1, 1); }
  }

  private paintRoof(c: CanvasRenderingContext2D, L: Look, shellTop: number) {
    const px = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const attic = this.zimmer.includes('boden');
    const over = 8;
    const x0 = HX - over, x1 = HX + RW + 2 * WALL + over, mid = (x0 + x1) / 2;
    const base = attic ? this.floorY('boden') - 10 : shellTop;
    const peak = attic ? this.floorY('boden') - ATTIC_H - 8 : shellTop - ROOF_H;
    const half = (x1 - x0) / 2;
    // Schornstein über dem Herd
    const chx = RX + PLATZ_X.stube.herd + 4;
    for (let y = peak + 4; y < base; y++) for (let x = chx; x < chx + 7; x++) px(x, y, 1, 1, (x === chx ? '#6a5a6a' : x === chx + 6 ? '#2a2230' : ((y >> 1) % 3 === 0 ? '#3a3040' : '#4a3e52')));
    px(chx - 1, peak + 3, 9, 2, '#2a2230');
    const pilz = this.stil === 'pilz';
    for (let y = peak; y < base + (pilz ? 4 : 0); y++) {
      const t = (y - peak) / (base - peak);
      const w = pilz ? half * Math.sqrt(Math.min(1, t * 1.2 + 0.05)) : half * t;
      for (let x = Math.round(mid - w); x < Math.round(mid + w); x++) {
        // innen frei für den Dachboden (der ist schon gemalt)
        if (attic) {
          const fy = this.floorY('boden');
          const knee = 12, ridge = ATTIC_H, m2 = RX + RW / 2;
          const h = knee + (ridge - knee) * (1 - Math.abs(x + 0.5 - m2) / (RW / 2));
          if (x >= RX && x < RX + RW && y >= fy - h && y < fy) continue;
        }
        const edge = x < mid - w + 2 || x >= mid + w - 2;
        const row = Math.floor((y - peak) / 3);
        const tile = ((x + (row % 2) * 3) % 6 === 0) || (y - peak) % 3 === 0;
        let col = edge ? L.dach[0] : tile ? L.dach[0] : x < mid ? L.dach[2] : L.dach[1];
        if (pilz && !edge) {
          // Pilz-Hut statt Ziegel: weiche Lamellen-Tönung und runde Tupfen mit Rand und Schatten
          const n = Math.sin(x * 0.19 + y * 0.31) + Math.sin(x * 0.07 - y * 0.23), k = hashN(x * 11 + y * 37) % 21;
          col = x < mid - w * 0.25 ? (n > 0.9 ? L.dachHell : L.dach[2]) : n > 0.7 ? L.dach[2] : L.dach[1];
          if (k === 0) col = L.dach[0];
          if (y > base) col = L.dach[0];
          for (const [tx, ty, r] of TUPFEN) {
            const dx = (x + 0.5 - (mid + tx * half)) / r, dy = (y + 0.5 - (peak + ty * (base - peak))) / (r * 0.75), q = dx * dx + dy * dy;
            if (q > 1.35 || q > 1 && r < 2) continue;
            col = q > 1 ? L.dach[0] : dx + dy > 0.65 ? '#a89a94' : dx + dy < -0.5 ? '#eadfcc' : '#cfc0b0';
          }
        } else if (!edge && !tile && (y - peak) % 3 === 1 && x < mid - 2) col = L.dachHell;
        px(x, y, 1, 1, col);
      }
    }
    if (attic) {
      // Mauer vom Dachboden bis zur Traufe
      const fy = this.floorY('boden');
      for (let y = fy - 10; y < fy; y++) for (const x of [HX, HX + 1, HX + 2, HX + 3, HX + 4, HX + 5, RX + RW, RX + RW + 1, RX + RW + 2, RX + RW + 3, RX + RW + 4, RX + RW + 5]) px(x, y, 1, 1, LOOK[this.stil].aussen[1]);
    }
    // Schnee im Winter
    if ((this.g.surface?.biome?.id ?? '') === 'winter') for (let x = Math.round(x0); x < x1; x++) {
      const t = Math.abs(x + 0.5 - mid) / half;
      const y = Math.round(peak + (base - peak) * t) - 1;
      px(x, y, 1, 2, '#e8ecf8');
    }
  }

  // ------------------------------------------------------------ Ablauf
  private update(dt: number) {
    this.t += dt;
    this.planT -= dt;
    if (this.planT <= 0) { this.planT = 2; const z = this.zeit; this.plan(); if (z !== this.zeit) this.bgKey = ''; }
    for (const k of Object.keys(this.act)) { this.act[k] -= dt; if (this.act[k] <= 0) delete this.act[k]; }
    if (this.note) { this.note.t -= dt; if (this.note.t <= 0) this.note = null; }
    for (const q of this.leute) { if (q.hop > 0) q.hop = Math.max(0, q.hop - dt); if (q.sayT > 0) q.sayT -= dt; }
    // Dampf, Rauch, Noten, zzz
    const fire = this.fireOn();
    const chx = RX + PLATZ_X.stube.herd + 7;
    if (fire && Math.random() < dt * 2.5) this.fx.push({ x: chx + Math.random() * 3, y: this.roofPeak() + 3, vx: 2 + Math.random() * 2, vy: -6 - Math.random() * 3, life: 4, max: 4, kind: 'smoke' });
    for (const q of this.leute) {
      const d = q.s?.tat?.ding;
      if (!q.s?.tat || q.x < 0) continue;
      if ((d === 'kelle' || d === 'kessel') && Math.random() < dt * 3) this.fx.push({ x: RX + PLATZ_X.stube.herd - 4 + Math.random() * 6, y: q.y - 22, vx: (Math.random() - 0.5) * 2, vy: -8, life: 1.6, max: 1.6, kind: 'steam' });
      if ((d === 'schale' || d === 'tasse') && Math.random() < dt * 1.2) this.fx.push({ x: RX + q.x + (q.flip ? -7 : 7), y: q.y - 13, vx: 0, vy: -5, life: 1.2, max: 1.2, kind: 'steam' });
      if (d === 'noten' && Math.random() < dt * 0.9) this.fx.push({ x: RX + q.x + 3, y: q.y - 13, vx: 3, vy: -6, life: 1.8, max: 1.8, kind: 'note', c: ['#f0c8ff', '#ffe08a', '#a8e8c0'][Math.floor(Math.random() * 3)] });
      if (d === 'zzz' && Math.random() < dt * 0.6) this.fx.push({ x: RX + q.x + (q.s.tat.liegt ? -6 : 2), y: q.y - (q.s.tat.liegt ? 14 : 14), vx: 2.5, vy: -4, life: 2.4, max: 2.4, kind: 'z' });
    }
    for (const w of this.workers) if (Math.random() < dt * 0.4) this.fx.push({ x: RX + w.x + 4, y: this.floorY(w.z) - 8, vx: 2.5, vy: -4, life: 2.4, max: 2.4, kind: 'z' });
    if (this.act.funken && Math.random() < dt * 30) this.fx.push({ x: RX + PLATZ_X.stube.herd + (Math.random() - 0.5) * 8, y: this.floorY('stube') - 8, vx: (Math.random() - 0.5) * 20, vy: -18 - Math.random() * 12, life: 0.8, max: 0.8, kind: 'spark' });
    for (const f of this.fx) {
      f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.kind === 'spark' || f.kind === 'crumb') f.vy += 40 * dt;
      if (f.kind === 'smoke') f.vx += 0.5 * dt;
    }
    this.fx = this.fx.filter(f => f.life > 0);
    if (this.fx.length > 140) this.fx.splice(0, this.fx.length - 140);
  }

  private roofPeak(): number {
    const attic = this.zimmer.includes('boden');
    if (attic) return this.floorY('boden') - ATTIC_H - 8 + 4;
    const top = this.floorY(this.zimmer[this.zimmer.length - 1]) - RH - SLAB;
    return top - ROOF_H + 4;
  }
  private fireOn(): boolean {
    return this.zeit !== 'Tag' || this.leute.some(q => q.s?.tat?.platz === 'herd' || q.s?.tat?.platz === 'feuer');
  }
  private night(): number { return 1 - daylight(dayPhase(this.g.time)); }

  // ------------------------------------------------------------ Zeichnen
  /** Möbel aus dem Sheet haus_innen, fy = Boden (unterste Reihe des Bilds). */
  private spr(name: string, _unused: string, x: number, fy: number, o: { flip?: boolean; frame?: number; t?: number } = {}) {
    drawSprite(this.ctx, 'haus_innen', name, o.t ?? this.t, Math.round(x), Math.round(fy - 20), { flip: o.flip, frame: o.frame });
  }

  private draw() {
    const c = this.ctx;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, SW, this.sh);
    c.drawImage(this.bake(), 0, 0);
    this.hits = [];
    const hi = hasSheet('haus_innen');
    const lights: [number, number, number, string, number][] = [];
    for (const z of this.zimmer) {
      const fy = this.floorY(z);
      if (hi) this.drawRoom(z, fy, lights);
    }
    // Rauch über dem Dach
    for (const f of this.fx) this.drawFx(f);
    // Licht: Raum dunkel, Lichtinseln warm (in Stufen, kein glatter Schein)
    const n = this.night();
    const dark = 0.18 + 0.5 * n + (this.zeit === 'Abend' || this.zeit === 'Morgen' ? 0.08 : 0);
    const s = this.shade.getContext('2d')!;
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, SW, this.sh);
    // draußen (Hauswand, Dach, Himmel) wird nachts auch dunkler, drinnen mehr
    if (n > 0.05) { s.fillStyle = `rgba(12,6,28,${(0.45 * n).toFixed(3)})`; s.fillRect(0, 0, SW, this.sh); }
    s.fillStyle = `rgba(12,6,28,${dark.toFixed(3)})`;
    const top = this.zimmer.includes('boden') ? this.floorY('boden') - ATTIC_H : this.floorY(this.zimmer[this.zimmer.length - 1]) - RH;
    s.fillRect(RX, top, RW, this.floorY('stube') - top);
    if (this.zimmer.includes('boden')) {
      // Dachboden ist schräg: über der Dachschräge nicht abdunkeln (sonst liegt ein Kasten über dem Dach)
      const mid = RX + RW / 2;
      s.fillStyle = `rgba(12,6,28,${(0.45 * n).toFixed(3)})`;
      for (let x = RX; x < RX + RW; x++) {
        const h = Math.ceil(12 + (ATTIC_H - 12) * (1 - Math.abs(x + 0.5 - mid) / (RW / 2)));
        s.clearRect(x, top, 1, ATTIC_H - h);
        if (n > 0.05) s.fillRect(x, top, 1, ATTIC_H - h);
      }
    }
    s.globalCompositeOperation = 'destination-out';
    s.globalAlpha = 0.8; // Licht hellt auf, aber nie ganz bis zum Tag (sonst wirkt der Kreis grau)
    for (const [x, y, r] of lights) { const d = glowDisc(r, '255,255,255'); s.drawImage(d, Math.round(x - r), Math.round(y - r)); }
    s.globalAlpha = 1;
    c.drawImage(this.shade, 0, 0);
    c.globalCompositeOperation = 'lighter';
    for (const [x, y, r, col, a] of lights) { c.globalAlpha = Math.min(1, a * (0.45 + 0.75 * n)); const rr = Math.round(r * 0.85); c.drawImage(glowDisc(rr, col), Math.round(x - rr), Math.round(y - rr)); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(this.edge(), 0, 0);
    c.globalCompositeOperation = 'source-over';
    this.drawText();
  }

  /** Weicher Rand (Pixel-Raster, kein glatter Verlauf): die Szene läuft in den dunklen Hintergrund aus. */
  private edgeCv: HTMLCanvasElement | null = null;
  private edge(): HTMLCanvasElement {
    if (this.edgeCv && this.edgeCv.height === this.sh) return this.edgeCv;
    const cv = this.edgeCv ?? document.createElement('canvas');
    cv.width = SW; cv.height = this.sh;
    const c = cv.getContext('2d')!, im = c.createImageData(SW, this.sh);
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const BAND = 10;
    for (let y = 0; y < this.sh; y++) for (let x = 0; x < SW; x++) {
      const d = Math.min(x, SW - 1 - x, y, this.sh - 1 - y);
      if (d >= BAND) continue;
      const f = 1 - d / BAND;
      if (f * f * 16 <= B[(y & 3) * 4 + (x & 3)]) continue;
      const o = (y * SW + x) * 4;
      im.data[o] = 0x1a; im.data[o + 1] = 0x13; im.data[o + 2] = 0x2d; im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    return this.edgeCv = cv;
  }

  private drawRoom(z: Zimmer, fy: number, lights: [number, number, number, string, number][]) {
    const P = PLATZ_X[z], has = (k: string) => this.hat.has(k), t = this.t;
    const X = (k: string) => RX + (P[k] ?? 0);
    const ofen = this.stil === 'stein' ? 'kamin' : this.stil === 'pilz' ? 'pilzofen' : 'herd';
    const ppl = this.leute.filter(q => q.z === z && q.x >= 0);
    const g = (id: string) => this.geheim.includes(id);
    if (z === 'stube') {
      if (has('teppich')) this.spr('teppich', '', X('tisch') - 4, fy + 1);
      // hinten an der Wand
      if (has('regal')) { this.spr('regal', '', X('regal'), fy - 24); if (g('keksdose')) this.hit(X('regal') + 6, fy - 33, 10, 8, 'keksdose'); }
      if (has('bild')) this.spr('bild_' + (hashN((this.p.n ?? 0) + 7) % 3), '', X('bild'), fy - 22);
      if (has('uhr')) {
        const kuck = this.act.kuckuck !== undefined;
        drawSprite(this.ctx, 'haus_innen', kuck ? 'uhr_kuckuck' : 'uhr', t, X('uhr'), fy - 48);
        if (g('kuckuck')) this.hit(X('uhr') - 6, fy - 58, 13, 22, 'kuckuck');
      }
      if (has('pflanze') && hasAnim('stube', 'plant')) drawSprite(this.ctx, 'stube', 'plant', 0, X('pflanze') + 20, fy - 20 + 1, { flip: true });
      this.spr(ofen, '', X('herd'), fy, { t: t * (this.fireOn() ? 1 : 0) });
      if (this.fireOn()) lights.push([X('herd'), fy - 8, 28, '255,150,60', 0.5]);
      if (g('funken')) this.hit(X('herd') - 10, fy - 18, 20, 16, 'funken');
      // Maus
      const mx = X('maus');
      this.spr(this.act.maus !== undefined ? 'maus' : 'mausloch', '', mx, fy - 1);
      if (g('maus')) this.hit(mx - 5, fy - 7, 10, 7, 'maus');
      // Sessel/Lampe oder Bettnische (ohne Kammer)
      const nische = !this.zimmer.includes('kammer');
      if (nische) this.spr('bett', '', X('bett'), fy);
      else if (has('sessel')) this.spr('sessel', '', X('sessel'), fy);
      if (has('lampe') && !nische) { this.spr('lampe', '', X('lampe'), fy); if (this.zeit !== 'Tag') lights.push([X('lampe'), fy - 26, 26, '255,190,110', 0.45]); }
      // Katze (schläft am Ofen bzw. auf dem Teppich)
      const kx = X('katze');
      if (g('katze') || !ppl.length) {
        if (hasAnim('cozy', 'cat_sleep')) drawSprite(this.ctx, 'cozy', 'cat_sleep', t, kx, fy - 8);
        this.hit(kx - 7, fy - 10, 14, 10, 'katze');
      }
      // Leute (hinter dem Tisch, vor der Wand)
      for (const q of ppl) this.drawPerson(q, nische);
      this.spr('hocker', '', RX + P.sitzL, fy); this.spr('hocker', '', RX + P.sitzR, fy);
      for (const q of ppl) if (q.s?.tat?.platz === 'tisch') this.drawPerson(q, nische, true);
      this.spr('tisch', '', X('tisch'), fy);
      this.drawTable(ppl, fy);
      if (nische) this.drawBlankets(ppl.filter(q => q.s?.tat?.liegt), fy);
      lights.push([X('fenster'), fy - 30, 18, '170,160,255', 0.25 * (1 - this.night())]);
      this.drawWorkers('stube', fy);
    } else if (z === 'kammer') {
      const b = this.betten;
      const beds: [number, boolean][] = [[X('bett'), false], ...(b >= 2 ? [[X('bett2'), true] as [number, boolean]] : []), ...(b >= 3 ? [[X('bett3'), false] as [number, boolean]] : [])];
      if (has('bild')) this.spr('bild_' + ((hashN((this.p.n ?? 0) + 3) % 3)), '', X('bild') + 4, fy - 24);
      for (const [bx, fl] of beds) this.spr('bett', '', bx, fy, { flip: fl });
      if (g('socke')) { this.spr('socke', '', X('bett') + 14, fy + 2); this.hit(X('bett') + 10, fy - 6, 9, 7, 'socke'); }
      this.spr('nachttisch', '', X('nachttisch'), fy);
      const candle = this.zeit !== 'Tag';
      if (candle) { this.flame(X('nachttisch') - 1, fy - 17); lights.push([X('nachttisch'), fy - 16, 20, '255,190,110', 0.5]); }
      if (has('truhe')) { this.spr(this.act.brief !== undefined ? 'truhe_auf' : 'truhe', '', X('truhe'), fy); if (g('brief')) this.hit(X('truhe') - 8, fy - 10, 17, 10, 'brief'); }
      this.drawWorkers('kammer', fy);
      for (const q of ppl) this.drawPerson(q, false);
      this.drawBlankets(ppl.filter(q => q.s?.tat?.liegt), fy, beds);
      lights.push([X('fenster'), fy - 30, 16, '170,160,255', 0.25 * (1 - this.night())]);
    } else {
      this.spr('kraeuter', '', X('kraeuter') - 30, fy - ATTIC_H + 54);
      this.spr('staffelei', '', X('staffelei'), fy, { frame: ppl.some(q => q.s?.tat?.platz === 'staffelei') ? 1 : 0 });
      this.spr('spielkiste', '', X('spiel'), fy);
      this.spr('kisten', '', X('kisten'), fy);
      this.spr('teleskop', '', X('teleskop'), fy);
      for (const q of ppl) this.drawPerson(q, false);
      // Laterne am Sparren
      const lx = RX + RW / 2 + 30, ly = fy - 30;
      this.ctx.fillStyle = '#3a3044'; this.ctx.fillRect(lx, ly - 8, 1, 8); this.ctx.fillRect(lx - 2, ly, 5, 6);
      this.ctx.fillStyle = this.zeit === 'Tag' ? '#8a7a5a' : '#ffd98a'; this.ctx.fillRect(lx - 1, ly + 1, 3, 4);
      if (this.zeit !== 'Tag') lights.push([lx, ly + 3, 24, '255,200,120', 0.45]);
      // Spinne
      if (this.geheim.includes('spinne')) {
        const sx = RX + 26, drop = this.act.spinne !== undefined ? Math.sin(Math.min(1, (3 - this.act.spinne) / 1.2) * Math.PI / 2) * 14 : 0, sy = fy - 34 + drop;
        this.ctx.fillStyle = '#5a5068'; this.ctx.fillRect(sx, fy - 38, 1, Math.round(sy - (fy - 38)));
        this.ctx.fillStyle = '#1a1226'; this.ctx.fillRect(sx - 1, Math.round(sy), 3, 2); this.ctx.fillRect(sx - 2, Math.round(sy) + 1, 1, 1); this.ctx.fillRect(sx + 2, Math.round(sy) + 1, 1, 1);
        this.hit(sx - 4, fy - 40, 9, 12 + drop, 'spinne');
      }
      if (this.geheim.includes('sternschnuppe')) {
        const wx = X('fenster'), wy = fy - ATTIC_H + 18;
        this.hit(wx - 8, wy - 8, 17, 17, 'sternschnuppe');
        if (this.act.sternschnuppe !== undefined) {
          const k = 1 - this.act.sternschnuppe / 1.5;
          const sx = Math.round(wx + 6 - k * 12), sy = Math.round(wy - 5 + k * 8);
          this.ctx.fillStyle = '#fff0b4'; this.ctx.fillRect(sx, sy, 1, 1);
          this.ctx.fillStyle = '#c8a8ff'; this.ctx.fillRect(sx + 1, sy - 1, 1, 1); this.ctx.fillRect(sx + 2, sy - 1, 1, 1);
        }
      }
      lights.push([X('fenster'), fy - ATTIC_H + 18, 16, '170,160,255', 0.25 * (1 - this.night())]);
    }
  }

  private flame(x: number, y: number) {
    const c = this.ctx, f = Math.floor(this.t * 5) % 3;
    c.fillStyle = '#f08a28'; c.fillRect(x, y, 2, 2);
    c.fillStyle = '#fde08a'; c.fillRect(x + (f === 1 ? 1 : 0), y - 1, 1, 2);
  }

  /** Bewohner: steht, sitzt (seitlich am Tisch) oder liegt (gedreht im Bett, Decke kommt danach). */
  private drawPerson(q: Person, nische: boolean, front = false) {
    const tat = q.s?.tat;
    if (!tat) return;
    const isTable = tat.platz === 'tisch';
    if (isTable !== front) return;
    const c = this.ctx, v = q.v;
    const x = RX + q.x;
    let fy = q.y;
    const variant = v.variant ?? '';
    let anim = q.anim + variant;
    if (!hasAnim('villager', anim)) anim = 'idle' + variant;
    if (!hasAnim('villager', anim)) anim = 'idle';
    const hop = q.hop > 0 ? Math.round(Math.sin((1 - q.hop / 0.5) * Math.PI) * 3) : 0;
    if (tat.liegt) {
      // im Bett liegen: Bild um 90° gedreht, Kopf aufs Kissen
      const flip = this.bedFlip(q, nische);
      c.save();
      c.translate(Math.round(x + (flip ? 6 : -6)), Math.round(fy - 9));
      c.rotate(flip ? Math.PI / 2 : -Math.PI / 2);
      drawSprite(c, 'villager', 'idle' + (hasAnim('villager', 'idle' + variant) ? variant : ''), 0, 0, 0, { frame: 0 });
      c.restore();
      this.hit(x - 14, fy - 14, 28, 12, q);
      if (tat.ding === 'buch') { c.fillStyle = '#4f64a8'; c.fillRect(x + (flip ? -2 : 0), fy - 15, 4, 3); c.fillStyle = '#e2d1b8'; c.fillRect(x + (flip ? -1 : 1), fy - 15, 2, 1); }
      return;
    }
    if (tat.sitzt) fy -= tat.platz === 'sessel' ? 4 : 5;
    drawSprite(c, 'villager', anim, this.t + q.v.phase, x, fy - 6 - hop, { flip: q.flip });
    this.hit(x - 6, fy - 13, 12, 13, q);
    // Kleinkram in der Hand
    const hx = x + (q.flip ? -4 : 4), hy = fy - 6;
    const d = tat.ding;
    c.fillStyle = '#1a1226';
    if (d === 'buch') { c.fillRect(hx - 2, hy - 2, 5, 4); c.fillStyle = '#902f3a'; c.fillRect(hx - 1, hy - 1, 3, 2); c.fillStyle = '#e2d1b8'; c.fillRect(hx, hy - 1, 1, 2); }
    else if (d === 'wolle') { c.fillRect(hx - 1, hy - 1, 4, 4); c.fillStyle = '#cc5096'; c.fillRect(hx, hy, 2, 2); c.fillStyle = '#c8a060'; c.fillRect(hx - 2, hy - 2, 1, 3); c.fillRect(hx + 3, hy - 2, 1, 3); }
    else if (d === 'kelle') { c.fillStyle = '#8a8298'; c.fillRect(hx, hy - 5, 1, 5); c.fillRect(hx - 1, hy - 6, 3, 1); }
    else if (d === 'pinsel') { c.fillStyle = '#a06a42'; c.fillRect(hx, hy - 3, 1, 4); c.fillStyle = '#d66a5e'; c.fillRect(hx, hy - 4, 1, 1); }
    else if (d === 'kessel') { c.fillRect(hx - 2, hy - 1, 5, 4); c.fillStyle = '#4c455a'; c.fillRect(hx - 1, hy, 3, 2); }
    else if (d === 'ball') { const by = hy - 6 - Math.abs(Math.round(Math.sin(this.t * 4) * 6)); c.fillRect(hx + 2, by - 1, 4, 4); c.fillStyle = '#d66a5e'; c.fillRect(hx + 3, by, 2, 2); c.fillStyle = '#f2e6d0'; c.fillRect(hx + 3, by, 1, 1); }
    else if (tat.platz === 'teleskop' || tat.platz === 'fenster') { /* schaut nur */ }
  }

  private bedFlip(q: Person, nische: boolean): boolean {
    if (nische || q.z === 'stube') return false;
    return q.x === PLATZ_X.kammer.bett2;
  }

  private drawBlankets(ppl: Person[], fy: number, beds?: [number, boolean][]) {
    for (const q of ppl) {
      const bx = RX + q.x;
      const fl = beds?.find(b => b[0] === bx)?.[1] ?? false;
      this.spr('decke_' + (hashN((q.v.id ?? 0) * 5 + (this.p.n ?? 0)) % 5), '', bx, fy, { flip: fl });
    }
  }

  private drawTable(ppl: Person[], fy: number) {
    const c = this.ctx, X = RX + PLATZ_X.stube.tisch;
    // Brot und Krug stehen immer da; Schalen/Tassen/Karten je nach Tätigkeit
    c.fillStyle = '#1a1226'; c.fillRect(X - 3, fy - 15, 7, 3); c.fillStyle = '#c08a46'; c.fillRect(X - 2, fy - 15, 5, 2); c.fillStyle = '#e0b070'; c.fillRect(X - 2, fy - 15, 3, 1);
    for (const q of ppl) {
      const d = q.s?.tat?.ding, sx = RX + q.x + (q.flip ? -8 : 8);
      if (q.s?.tat?.platz !== 'tisch') continue;
      if (d === 'schale') { c.fillStyle = '#1a1226'; c.fillRect(sx - 2, fy - 14, 5, 2); c.fillStyle = '#e2d1b8'; c.fillRect(sx - 1, fy - 14, 3, 1); c.fillStyle = '#d66a5e'; c.fillRect(sx, fy - 15, 1, 1); }
      if (d === 'tasse') { c.fillStyle = '#1a1226'; c.fillRect(sx - 1, fy - 15, 4, 3); c.fillStyle = '#7088c6'; c.fillRect(sx, fy - 14, 2, 2); }
      if (d === 'karten') { c.fillStyle = '#1a1226'; c.fillRect(sx - 2, fy - 14, 5, 2); c.fillStyle = '#f2e6d0'; c.fillRect(sx - 1, fy - 14, 3, 1); c.fillStyle = '#b8464a'; c.fillRect(sx, fy - 14, 1, 1); }
    }
  }

  private drawWorkers(z: Zimmer, fy: number) {
    for (const w of this.workers) if (w.z === z) {
      this.spr('matte', '', RX + w.x, fy + 1);
      drawSprite(this.ctx, w.sheet, 'sleep', this.t, RX + w.x + 1, fy - 7);
    }
  }

  private hit(x: number, y: number, w: number, h: number, id: string | Person) {
    if (typeof id === 'string') this.hits.push({ x, y, w, h, kind: 'g', id });
    else this.hits.push({ x, y, w, h, kind: 'p', id: this.leute.indexOf(id) });
  }

  private drawFx(f: Fx) {
    const c = this.ctx, a = Math.max(0, Math.min(1, f.life / f.max));
    const x = Math.round(f.x), y = Math.round(f.y);
    c.globalAlpha = f.kind === 'smoke' ? a * 0.5 : f.kind === 'steam' ? a * 0.55 : a;
    if (f.kind === 'smoke') { c.fillStyle = '#6a6078'; const s = 2 + Math.round((1 - a) * 3); c.fillRect(x, y, s, s); }
    else if (f.kind === 'steam') { c.fillStyle = '#d8d0e8'; c.fillRect(x, y, 1, 2); }
    else if (f.kind === 'spark') { c.fillStyle = a > 0.5 ? '#fde08a' : '#f08a28'; c.fillRect(x, y, 1, 1); }
    else if (f.kind === 'crumb') { c.fillStyle = '#c08a46'; c.fillRect(x, y, 1, 1); }
    else if (f.kind === 'heart') { c.fillStyle = '#e86a9a'; c.fillRect(x, y, 1, 1); c.fillRect(x + 2, y, 1, 1); c.fillRect(x, y + 1, 3, 1); c.fillRect(x + 1, y + 2, 1, 1); }
    else if (f.kind === 'note') { c.fillStyle = f.c ?? '#f0c8ff'; c.fillRect(x, y, 2, 2); c.fillRect(x + 1, y - 3, 1, 3); c.fillRect(x + 2, y - 3, 1, 1); }
    else if (f.kind === 'z') { c.fillStyle = '#b8a8f0'; c.fillRect(x, y, 3, 1); c.fillRect(x + 1, y + 1, 1, 1); c.fillRect(x, y + 2, 3, 1); }
    else if (f.kind === 'star') { c.fillStyle = '#ffe08a'; c.fillRect(x, y - 1, 1, 3); c.fillRect(x - 1, y, 3, 1); }
    c.globalAlpha = 1;
  }

  // ------------------------------------------------------------ Schrift (volle Auflösung)
  private drawText() {
    const c = this.tctx, k = this.k;
    c.clearRect(0, 0, this.tcv.width, this.tcv.height);
    const label = (text: string, x: number, y: number, size: number, col: string) => {
      c.font = `${Math.round(size * k)}px Silkscreen, monospace`;
      c.textAlign = 'center'; c.textBaseline = 'bottom';
      c.lineWidth = Math.max(2, Math.round(k * 0.9)); c.strokeStyle = '#120c1c'; c.lineJoin = 'round';
      c.strokeText(text, Math.round(x * k), Math.round(y * k));
      c.fillStyle = col; c.fillText(text, Math.round(x * k), Math.round(y * k));
    };
    for (const q of this.leute) {
      if (q.x < 0 || !q.s?.tat) continue;
      const hov = this.hover?.kind === 'p' && this.leute[this.hover.id as number] === q;
      const x = RX + q.x, y = q.y - (q.s.tat.liegt ? 15 : 15);
      if (q.sayT > 0) label(`„${q.say}“`, clampX(x), y - 6, 4.2, '#fff0f8');
      if (hov) { label(this.nameOf(q.v), clampX(x), y - (q.sayT > 0 ? 12 : 4), 4.6, '#ffd166'); label(q.s.tat.text, clampX(x), y - (q.sayT > 0 ? 7 : -1) + (q.sayT > 0 ? 0 : 0), 3.6, '#e8d8f8'); }
    }
    if (this.hover?.kind === 'g' && !this.note) {
      const h = this.hover;
      label('?', h.x + h.w / 2, h.y - 1, 5, '#ffd166');
    }
    if (this.note) {
      const a = Math.min(1, this.note.t / 0.5);
      c.globalAlpha = a;
      label(this.note.text, SW / 2, 10, 5.2, '#ffd166');
      label(this.note.sub, SW / 2, 16, 3.8, '#f0e4ff');
      c.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------ Eingabe
  private toScene(e: PointerEvent): [number, number] {
    const r = this.cv.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SW, ((e.clientY - r.top) / r.height) * this.sh];
  }
  private at(x: number, y: number): Hit | null {
    for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h; }
    return null;
  }
  private move(e: PointerEvent) {
    const [x, y] = this.toScene(e);
    this.hover = this.at(x, y);
    this.cv.style.cursor = this.hover ? 'pointer' : 'default';
  }
  private click(e: PointerEvent) {
    e.stopPropagation();
    const [x, y] = this.toScene(e);
    const h = this.at(x, y);
    if (!h) return;
    if (h.kind === 'p') {
      const q = this.leute[h.id as number];
      if (!q) return;
      const life = this.g.village.life;
      if (q.s?.tat?.liegt || q.v.asleep) { q.say = 'zzz …'; sfx('pop', 0.7); }
      else { q.say = life.line(q.v); q.hop = 0.5; sfx('pet', 1.1); for (let i = 0; i < 3; i++) this.fx.push({ x: RX + q.x - 2 + i * 2, y: q.y - 15, vx: (i - 1) * 4, vy: -10, life: 1.1, max: 1.1, kind: 'heart' }); }
      q.sayT = 3.2;
      return;
    }
    const id = h.id as string;
    const gm = GEHEIMNIS_BY_ID[id];
    if (!gm) return;
    const dur: Record<string, number> = { kuckuck: 1.6, maus: 2.2, brief: 3.5, spinne: 3, sternschnuppe: 1.5, funken: 0.6 };
    this.act[id] = dur[id] ?? 1;
    if (id === 'katze') for (let i = 0; i < 4; i++) this.fx.push({ x: h.x + h.w / 2 - 3 + i * 2, y: h.y, vx: (i - 1.5) * 3, vy: -9, life: 1.3, max: 1.3, kind: 'heart' });
    if (id === 'keksdose') for (let i = 0; i < 6; i++) this.fx.push({ x: h.x + h.w / 2, y: h.y + 2, vx: (Math.random() - 0.5) * 18, vy: -10, life: 1, max: 1, kind: 'crumb' });
    if (id === 'socke' || id === 'sternschnuppe') for (let i = 0; i < 3; i++) this.fx.push({ x: h.x + h.w / 2 + (i - 1) * 4, y: h.y, vx: 0, vy: -6, life: 1, max: 1, kind: 'star' });
    const neu = merke(id);
    sfx(id === 'kuckuck' ? 'bell' : id === 'katze' ? 'pet' : neu ? 'chime' : 'pop', 1);
    this.note = { text: neu ? `Entdeckt: ${gm.name}` : gm.name, sub: gm.text, t: 4 };
    if (neu) this.renderHint();
  }
}

function clampX(x: number) { return Math.max(24, Math.min(SW - 24, x)); }

function mix(a: string, b: string, t: number): string {
  const p = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const A = p(a), B = p(b.length === 4 ? '#000000' : b), k = Math.max(0, Math.min(1, t));
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`;
}
