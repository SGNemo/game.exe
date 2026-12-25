// Hauptmenü-Hintergrund (Polish nach Runde 11): die echte Spielwelt läuft hinter dem Menü.
// Mit Spielstand sieht man das eigene Dorf, ohne einen Schau-Spielstand (Mid-Game, siehe tools: npm run menudemo).
// Gezeichnet wird mit der normalen Spiel-Engine (Game.update/render), also immer mit den aktuellen Sprites, Bauten,
// Wetter, Biomen und Höhlen. Nur Anzeige: es wird nie gespeichert, Effekt-Töne sind stumm (Musik und Umgebung bleiben).
import { SLIM } from '../data/schlank';
import { Game } from '../world/game';
import { BLOCK, GROUND_Y } from '../world/field';
import { SKY } from '../world/layout';
import { DAY_LEN } from '../world/sky';
import { SPACE_Y } from '../world/cosmos';
import { KIND_NAME } from '../world/game';
import { deserialize, type GameState } from '../state';
import { hushSfx } from '../sfx';
import type { WeatherId } from '../data/stories';
import type { Monster } from './../world/monsters';

type Shot = 'village' | 'krumel' | 'field' | 'board' | 'sky' | 'jukebox' | 'portal' | 'camp' | 'monster'
  | 'wheel' | 'zoo' | 'fest' | 'areal';
interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Wetter, das im Menü zwischendurch aufzieht (zufällig, damit jedes Öffnen anders aussieht). */
// Runde 25 (Freunde, Wunsch der Person: heller, cleaner): kein Sturm/Nebel mehr, die machten das Bild trüb
const MENU_WEATHER: WeatherId[] = ['klar', 'schnee', 'sterne', 'klar', 'regen', 'klar'];
/** Reihenfolge der Kamera-Fahrten (Krümel-Nahaufnahmen dazwischen). */
// Runde 25: mehr helles Dorf und Nagelbrett, das dunkle Feld seltener
// Runde 41 (erster Eindruck: Menü zu voll/dunkel): das ruhige, helle Dorf jedes zweite Mal, nur eine Nahaufnahme
const SHOTS: Shot[] = ['village', 'field', 'village', 'krumel', 'village', 'board'];
/** Besondere Orte (Runde 13+): kommen nur, wenn es sie im Spielstand gibt, abwechselnd zwischen den normalen Fahrten. */
// Runde 18: Glücksrad (dreht sich), Tiergarten, Dorffest (fängt an, wenn die Kamera kommt) und Areale hinter den Schluchten
/** Ab so vielen Bildschirmen Weg wird geschnitten statt gefahren, Dauer je Hälfte (s). */
const CUT_FAR = 1.3, CUT_SEC = 0.55;
const SPECIALS: Shot[] = ['fest', 'sky', 'wheel', 'areal', 'jukebox', 'zoo', 'portal', 'camp', 'monster'];
/** Neue Krümel-Arten (Runde 15) kommen in Nahaufnahmen öfter dran, mit Namen der Art in der Beschriftung. */
const NEW_KINDS = new Set(['igel', 'wolke', 'laterne', 'golem', 'mond', 'phoenix', 'uhrwerk']);
/** Kleine Beschriftung unten im Bild je Einstellung (Krümel: der Name). */
const CAPTION: Partial<Record<Shot, string>> = {
  village: 'Das Dorf', field: 'Unter dem Dorf', board: 'Das Nagelbrett', sky: 'Der Sternenhimmel',
  jukebox: 'Die Musik-Box', portal: 'Das Krümel-Portal', camp: 'Das Basislager',
  wheel: 'Das Glücksrad', zoo: 'Der Tiergarten', fest: 'Dorffest',
};
const ease = (p: number) => p * p * (3 - 2 * p);

/** Schau-Spielstand für das erste Öffnen ohne eigenes Dorf (eigener Chunk, lädt nur bei Bedarf). */
async function demoState(): Promise<GameState | null> {
  try {
    // die schlanke Fassung zeigt ihr eigenes Dorf (ohne Ruhmeshalle und andere Orte, die es dort nicht gibt)
    const m = SLIM ? await import('../data/menudemo-schlank.json') : await import('../data/menudemo.json');
    const s = deserialize(JSON.stringify(m.default ?? m));
    if (s) s.lastSave = Date.now();
    return s;
  } catch { return null; }
}

/** Ab so vielen echten Pixeln zeichnet die Menü-Kulisse mit halber Auflösung (1920x1080 = 2,07 Mio bleibt scharf). */
const MENU_MAX_PX = 2_400_000;
/** Dunkelheit im Menü zu diesem Anteil (Runde 26: abends gemütlich, aber Titel/Dorf noch gut zu sehen). */
const MENU_DARK = 0.8;
/** Runde 26: Menü beginnt am Abend (Tagesstelle, siehe world/sky.ts). */
// Runde 41 (erster Eindruck: Menü zu dunkel): etwas früher am Abend, noch Dämmerlicht, Laternen brennen schon
const MENU_EVENING = 0.88;

export class MenuWorld {
  readonly root = document.createElement('div');
  private cv = document.createElement('canvas');
  private dark = document.createElement('canvas');
  private light = document.createElement('canvas');
  private fxCv = document.createElement('canvas');
  private ctx = this.cv.getContext('2d')!;
  private fx = this.fxCv.getContext('2d')!;
  private g: Game;
  /** Breite des Menüs links in CSS-Pixeln: die Kamera zeigt die Welt im freien Teil rechts daneben. */
  private menuW = 0;
  private shotI = 0;
  private shotT = 0;
  private shot: Shot = 'village';
  private cam = { x: 0, y: 0, z: 1 };
  private camSet = false;
  /** Weicher Schnitt bei weiten Wegen (Runde 41): 0 = aus, sonst Fortschritt 0..2 (abblenden, springen, aufblenden). */
  private cutT = 0;
  private eventT = 25;
  private t = 0;
  private names = new Set<string>();
  private shotLen = 13;
  private focusX = 0;
  private focusY = 0;
  /** nächster besonderer Ort (reihum) und welche Einstellung gerade läuft */
  private specialI = 0;
  private baseN = 0;
  private mon: Monster | null = null;
  /** Glücksrad: dreht an, sobald die Kamera da ist; Areal: Seite und Blickpunkt */
  private spinIn = 0;
  private arealAt = { x: 0, y: 0, name: '' };
  /** Beschriftung unten im freien Bild (sanft ein- und ausgeblendet, kein Blinken) */
  readonly cap = document.createElement('div');
  /** Übergang ins Spiel: Kamera fährt ins Bild hinein */
  private dive = 0;
  private diveZ = 0;

  private constructor(s: GameState, _own: boolean) {
    this.root.className = 'mm-world';
    for (const c of [this.cv, this.dark, this.light, this.fxCv]) this.root.appendChild(c);
    this.dark.className = 'mm-dark';
    this.light.className = 'mm-light';
    this.fxCv.className = 'mm-fx';
    this.cap.className = 'mm-cap';
    this.root.appendChild(this.cap);
    this.g = new Game(s);
    const g = this.g;
    g.idleDelay = 0; // Kino-Modus macht hier die Menü-Kamera
    g.layers.dark = this.dark;
    g.layers.light = this.light;
    g.layers.fx = this.fx;
    // Tageszeit zufällig (eigenes Dorf: wie es gerade ist, plus etwas Zufall), damit jedes Öffnen anders aussieht
    // Runde 26 (Wunsch der Person: gemütlich und dunkel, keine Flashbangs): Abend bis Nacht, Laternen brennen.
    // Tagesstelle 0,9-0,98 + gut 3 Minuten Menü bleibt sicher vor dem Morgen (0,42).
    const phase = MENU_EVENING + Math.random() * 0.05;
    g.time = ((phase - 0.36 + 1) % 1) * DAY_LEN;
    if (Math.random() < 0.35) g.weather.set(MENU_WEATHER[Math.floor(Math.random() * MENU_WEATHER.length)], true);
    this.shotI = 0; // Runde 25: immer im hellen Dorf anfangen (erster Eindruck)
    this.shot = SHOTS[this.shotI];
    this.shotT = 12;
    this.specialI = Math.floor(Math.random() * SPECIALS.length);
    this.caption(CAPTION[this.shot] ?? '');
    // Test (Runde 18): ?menushot=wheel zeigt immer diese Einstellung (Bilder für Vorher/Nachher)
    const force = new URLSearchParams(location.search).get('menushot') as Shot | null;
    if (force) { this.forced = force; this.shotT = 0; }
  }
  private forced: Shot | null = null;
  private aimed = false;

  /** Gibt es diesen besonderen Ort im Spielstand (sonst wird er übersprungen)? */
  private has(shot: Shot): boolean {
    const g = this.g;
    if (shot === 'sky') return g.cosmos.open;
    if (shot === 'jukebox') return g.village.props.some(p => p.kind === 'jukebox');
    if (shot === 'portal') return g.portals.gateReady;
    if (shot === 'camp') return !!g.expedition.plus.campLayout();
    if (shot === 'monster') return g.monsters.list.some(m => m.hp > 0);
    if (shot === 'wheel') return g.village.wheel.built() && g.village.props.some(p => p.kind === 'gluecksrad');
    if (shot === 'zoo') return g.village.props.some(p => p.kind === 'tiergarten') && g.zoo.petSpots().length > 0;
    if (shot === 'fest') return !!g.village.life.fest || g.village.life.canFest();
    // Runde 41: nur wenn dort schon gegraben wurde (sonst zeigt die Kamera fast nur Nebel)
    if (shot === 'areal') return ([-1, 1] as const).some(sd => g.field.arealOf(sd) && this.arealOpen(sd) > 6);
    return true;
  }

  /** Nächste Einstellung: normale Fahrten, nach jeder zweiten ein besonderer Ort (falls vorhanden). */
  private nextShot(): Shot {
    if (this.forced && this.has(this.forced)) return this.forced;
    if (++this.baseN % 2 === 0) {
      for (let n = 0; n < SPECIALS.length; n++) {
        const sp = SPECIALS[this.specialI++ % SPECIALS.length];
        if (this.has(sp)) return sp;
      }
    }
    this.shotI = (this.shotI + 1) % SHOTS.length;
    return SHOTS[this.shotI];
  }

  private caption(text: string) {
    this.cap.classList.remove('on');
    if (!text) return;
    setTimeout(() => { this.cap.textContent = text; this.cap.classList.add('on'); }, 700);
  }

  /** Übergang ins Spiel: Kamera fährt langsam ins Bild hinein, Beschriftung geht weg. */
  diveIn() { this.dive = 0.001; this.cap.classList.remove('on'); }

  /** Baut die Welt aus dem eigenen Spielstand (Kopie!) oder dem Schau-Spielstand. null = ging nicht (altes Bild bleibt). */
  static async create(own: GameState | null): Promise<MenuWorld | null> {
    const s = own ?? await demoState();
    if (!s) return null;
    try {
      const w = new MenuWorld(s, !!own);
      // ein paar Sekunden vorlaufen lassen: Krümel sind unterwegs, Kugeln rollen schon
      hushSfx(true);
      try { for (let i = 0; i < 90; i++) w.g.update(1 / 30); } finally { hushSfx(false); }
      w.aim();
      return w;
    } catch (e) {
      console.warn('Hauptmenü: Spielwelt konnte nicht starten', e);
      hushSfx(false);
      return null;
    }
  }

  fit(menuW: number) {
    this.menuW = menuW;
    this.g.skyInset = menuW; // Sonne/Mond nicht hinter dem Titel
    // Leistung (Wunsch der Person: Menü ruckelte auf 2560x1440): große Fenster mit halber Auflösung zeichnen.
    // Die Kulisse ist Pixel-Art hinter dem Menü, das fällt kaum auf, spart aber 3/4 der Pixel.
    const w = innerWidth, h = innerHeight, raw = devicePixelRatio || 1;
    const dpr = w * h * raw * raw > MENU_MAX_PX ? raw / 2 : raw;
    for (const c of [this.cv, this.fxCv]) { c.width = Math.floor(w * dpr); c.height = Math.floor(h * dpr); }
    for (const x of [this.ctx, this.fx]) { x.setTransform(dpr, 0, 0, dpr, 0, 0); x.imageSmoothingEnabled = false; }
    this.g.setView(w, h);
    this.cap.style.left = (w - menuW > w * 0.45 ? menuW : 0) + 'px';
  }

  update(dt: number) {
    const g = this.g;
    this.t += dt;
    hushSfx(true);
    try {
      g.markActive(); // im Menü schaut man zu: Krümel arbeiten normal (kein Trödeln)
      const steps = Math.min(4, Math.ceil(dt * 60 - 0.01));
      for (let i = 0; i < steps; i++) g.update(dt / steps);
      this.events(dt);
      // Schwebe-Zahlen (Krit, Combo …) sind im Menü nur Unruhe: weg damit, nur der Krümel-Name bleibt
      g.splash = null; // großer Zonen-Schriftzug gehört ins Spiel, nicht hinters Menü
      if (g.floaters.length) g.floaters = g.floaters.filter(f => this.names.has(f.text));
    } finally { hushSfx(false); }
    this.director(dt);
  }

  render() {
    hushSfx(true);
    try { this.g.render(this.ctx); this.g.flattenLayers(this.ctx, MENU_DARK); } finally { hushSfx(false); }
  }

  /** Kleine Zufalls-Ereignisse, damit immer etwas passiert: Wetter zieht auf, Kugeln fallen, Funkenregen. */
  private events(dt: number) {
    const g = this.g;
    if ((this.eventT -= dt) > 0) return;
    this.eventT = 25 + Math.random() * 30;
    const r = Math.random();
    if (r < 0.4) g.weather.set(MENU_WEATHER[Math.floor(Math.random() * MENU_WEATHER.length)], true);
    else if (r < 0.7) g.dropAll();
    else if (r < 0.85) { const k = this.pickKrumel(); if (k) g.confetti(k.x, k.y - 8, 40); }
    else g.stories.begin();
  }

  /** Merkt sich, wo gerade gegraben wird (für die Feld-Einstellung). */
  private aim() {
    const k = this.pickKrumel(), f = this.g.field;
    this.aimed = !!k; // ohne Krümel (ganz am Anfang) später nochmal zielen, sonst schaut die Kamera in den Nebel
    this.focusX = k ? k.x : f.left + f.width / 2;
    this.focusY = k ? k.y : f.height / 2;
  }

  private pickKrumel(preferNew = false) {
    const ks = this.g.krumel.filter(k => k.mode !== 'dead' && k.mode !== 'sleep');
    // Nahaufnahme: die neuen Arten (Pilz, Imker, Spiegel) jedes zweite Mal, wenn es sie gibt
    const fresh = preferNew && Math.random() < 0.5 ? ks.filter(k => NEW_KINDS.has(k.kind)) : [];
    const pool = fresh.length ? fresh : ks;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : this.g.krumel[0];
  }

  /** Schon aufgedeckt? Sonst schaute die Kamera in schwarzen Nebel. */
  private hell(x: number, y: number): boolean {
    return !this.g.fogAt(this.g.field.left + (x + 0.5) * BLOCK, (y + 0.5) * BLOCK);
  }

  /** Offene Zellen auf einer Areal-Seite. */
  private arealOpen(sd: -1 | 1): number {
    const f = this.g.field;
    let n = 0;
    for (let y = 0; y < f.rows; y++) for (let x = 0; x < f.cols; x++) {
      if (f.side(x, y) !== sd) continue;
      const i = f.at(x, y);
      if (i >= 0 && !f.solid[i] && this.hell(x, y)) n++;
    }
    return n;
  }

  /** Areal-Einstellung: eine Seite mit Areal wählen und dorthin schauen, wo es schon offen ist (sonst in die Mitte). */
  private aimAreal() {
    const f = this.g.field;
    const sides = ([-1, 1] as const).filter(sd => f.arealOf(sd) && this.arealOpen(sd) > 6);
    const sd = sides[Math.floor(Math.random() * sides.length)] ?? -1;
    let n = 0, sx = 0, sy = 0, m = 0, mx = 0, my = 0;
    for (let y = 0; y < f.rows; y++) for (let x = 0; x < f.cols; x++) {
      if (f.side(x, y) !== sd) continue;
      const i = f.at(x, y);
      m++; mx += x; my += y;
      if (i >= 0 && !f.solid[i] && this.hell(x, y)) { n++; sx += x; sy += y; }
    }
    const [cx, cy] = n > 6 ? [sx / n, sy / n] : m ? [mx / m, my / m] : [sd < 0 ? 2 : f.cols - 3, f.rows / 2];
    this.arealAt = { x: f.left + (cx + 0.5) * BLOCK, y: (cy + 0.5) * BLOCK, name: f.arealOf(sd)?.name ?? '' };
  }

  /** Rechteck der Welt, das eine Einstellung zeigen soll. */
  private rectFor(shot: Shot): Rect | null {
    const g = this.g, f = g.field;
    const aspect = g.viewH / Math.max(1, g.viewW - this.menuW);
    const p = 1 - Math.max(0, this.shotT) / this.shotLen; // Fortschritt der Einstellung 0..1
    if (shot === 'village') {
      // Dorf nah genug, dass man die Häuser erkennt; bei großen Dörfern langsam von links nach rechts fahren
      const half = Math.max(170, g.villageHalf), hw = Math.min(half, 11 * BLOCK);
      const cx = half > hw ? (-half + hw) + (2 * (half - hw)) * (this.shotI % 2 ? 1 - p : p) : 0;
      const y1 = GROUND_Y + 5 * BLOCK, h = Math.max(2 * hw * aspect, SKY * 0.6);
      return { x0: cx - hw, x1: cx + hw, y0: y1 - h, y1 };
    }
    if (shot === 'field') {
      if (!this.aimed) this.aim();
      const hw = Math.min(f.width / 2 + 12, 12 * BLOCK); // Runde 25: näher dran, weniger Gewimmel
      const cx = Math.max(f.left + hw - 12, Math.min(f.left + f.width - hw + 12, this.focusX));
      const cy = Math.max(GROUND_Y + hw * aspect - 30, this.focusY);
      return { x0: cx - hw, x1: cx + hw, y0: cy - hw * aspect, y1: cy + hw * aspect };
    }
    if (shot === 'board') return { x0: g.boardLeft - 10, x1: g.boardRight + 10, y0: g.boardTop - 50, y1: g.boardBottom() + 30 };
    const around = (x: number, y: number, hw: number): Rect => ({ x0: x - hw, x1: x + hw, y0: y - hw * aspect, y1: y + hw * aspect });
    if (shot === 'sky') {
      // langsam vom Dorf-Himmel hinauf zu den Sternenbildern
      const [x, y] = g.cosmos.viewPoint();
      const y0 = SPACE_Y + 120;
      return around(x, y0 + (y - y0) * ease(Math.min(1, p * 1.5)), 30 * BLOCK);
    }
    if (shot === 'jukebox') {
      const jb = g.village.props.find(q => q.kind === 'jukebox');
      return jb ? around(jb.x, GROUND_Y - 30, 6 * BLOCK - p * BLOCK) : null;
    }
    if (shot === 'portal') return around(g.portals.gateX, g.portals.gateY - 30 + p * 20, 7 * BLOCK);
    if (shot === 'camp') {
      const lay = g.expedition.plus.campLayout();
      return lay ? around((lay.x0 + lay.x1) / 2, -30, Math.max(7 * BLOCK, (lay.x1 - lay.x0) / 2 + 24)) : null;
    }
    if (shot === 'monster') return this.mon ? around(this.mon.x, this.mon.y, 7 * BLOCK) : null;
    if (shot === 'wheel') {
      const w = g.village.props.find(q => q.kind === 'gluecksrad');
      return w ? around(w.x, GROUND_Y - 32, 5 * BLOCK - p * BLOCK * 0.6) : null;
    }
    if (shot === 'zoo') {
      const z = g.village.props.find(q => q.kind === 'tiergarten');
      return z ? around(z.x + Math.sin(p * Math.PI) * BLOCK, GROUND_Y - 22, 7 * BLOCK) : null;
    }
    if (shot === 'fest') {
      const fe = g.village.life.fest;
      return fe ? around(fe.x, GROUND_Y - 28, 9 * BLOCK - p * BLOCK) : null;
    }
    if (shot === 'areal') return around(this.arealAt.x, this.arealAt.y + p * BLOCK, 10 * BLOCK);
    const k = g.follow;
    if (!k) return null;
    const hw = 7 * BLOCK;
    return { x0: k.x - hw, x1: k.x + hw, y0: k.y - hw * aspect, y1: k.y + hw * aspect };
  }

  /** Langsame Kamerafahrten zwischen Dorf, Feld, Nagelbrett und einzelnen Krümeln. */
  private director(dt: number) {
    const g = this.g;
    this.shotT -= dt;
    const lost = (this.shot === 'krumel' && (!g.follow || !g.krumel.includes(g.follow)))
      || (this.shot === 'monster' && (!this.mon || this.mon.hp <= 0 || !g.monsters.list.includes(this.mon)));
    if (this.dive <= 0 && (this.shotT <= 0 || lost)) {
      this.shot = this.nextShot();
      this.shotT = this.shotLen = this.shot === 'krumel' || this.shot === 'monster' ? 9 : this.shot === 'sky' ? 16 : 14;
      g.follow = null;
      this.mon = null;
      this.names.clear();
      if (this.shot === 'monster') {
        const ms = g.monsters.list.filter(m => m.hp > 0);
        this.mon = ms[Math.floor(Math.random() * ms.length)] ?? null;
        if (!this.mon) this.shot = 'field';
      }
      // Feld: dort hinschauen, wo gerade gegraben wird (große Felder nicht ganz zeigen, sonst ist alles winzig)
      this.aim();
      let cap = '';
      if (this.shot === 'krumel') {
        const k = this.pickKrumel(true);
        if (k) {
          g.follow = k; const n = g.nameOf(k); this.names.add(n); g.float(k.x, k.y - 16, n, '#ffffff', 7);
          if (NEW_KINDS.has(k.kind)) cap = `${KIND_NAME[k.kind]}-Krümel`;
        } else { this.shot = 'village'; }
      }
      if (this.shot === 'fest' && !g.village.life.fest && !g.village.life.showFest()) this.shot = 'village';
      if (this.shot === 'fest') cap = g.village.life.fest?.def.name ?? '';
      if (this.shot === 'wheel') {
        // Rad hat sonst vielleicht gerade keine Ladung: im Menü (nie gespeichert) eine geben, dann dreht es nach der Fahrt
        g.s.village.radN = Math.max(1, g.s.village.radN || 0);
        this.spinIn = 3;
      }
      if (this.shot === 'areal') { this.aimAreal(); cap = this.arealAt.name ? `Areal: ${this.arealAt.name}` : ''; }
      this.caption(cap || (this.shot === 'monster' && this.mon ? this.mon.type.name : CAPTION[this.shot] ?? ''));
      if (this.shot === 'board' && g.s.store.n > 0) g.dropAll();
    }
    if (this.spinIn > 0 && (this.spinIn -= dt) <= 0) g.village.wheel.start(false);
    const r = this.rectFor(this.shot) ?? this.rectFor('village')!;
    // freie Fläche rechts vom Menü (auf schmalen Bildschirmen das ganze Bild)
    const W = g.viewW, H = g.viewH;
    const free = W - this.menuW > W * 0.45 ? W - this.menuW : W;
    const z = Math.max(0.6, Math.min(free / (r.x1 - r.x0), H / (r.y1 - r.y0)));
    const sway = Math.sin(this.t * 0.13) * 6;
    const tx = (r.x0 + r.x1) / 2 + sway, ty = (r.y0 + r.y1) / 2;
    if (!this.camSet) { this.cam = { x: tx, y: ty, z }; this.camSet = true; }
    // Weiter Weg (z. B. vom Sternenhimmel ins Dorf): statt langer Fahrt durch dunkle Leere kurz ab- und aufblenden
    if (this.dive <= 0 && !this.cutT && this.shotT > this.shotLen - 0.1) {
      const far = Math.hypot(tx - this.cam.x, ty - this.cam.y) * this.cam.z;
      if (far > Math.max(W, H) * CUT_FAR) this.cutT = 0.001;
    }
    if (this.cutT > 0) {
      const was = this.cutT;
      this.cutT += dt / CUT_SEC;
      if (was < 1 && this.cutT >= 1) this.cam = { x: tx, y: ty, z };
      this.root.style.opacity = String(this.cutT < 1 ? 1 - ease(this.cutT) : this.cutT < 2 ? ease(this.cutT - 1) : 1);
      if (this.cutT >= 2) { this.cutT = 0; this.root.style.opacity = ''; }
    }
    // Übergang ins Spiel: Kamera bleibt, wo sie ist, und zoomt sanft hinein (0,7 s), danach blendet das Menü aus
    if (this.dive > 0) {
      if (!this.diveZ) this.diveZ = this.cam.z;
      this.dive = Math.min(1, this.dive + dt / 0.7);
      this.cam.z = this.diveZ * (1 + 0.5 * ease(this.dive));
    } else {
      const k = Math.min(1, dt * (this.shot === 'krumel' || this.shot === 'monster' ? 0.9 : 0.45));
      this.cam.x += (tx - this.cam.x) * k;
      this.cam.y += (ty - this.cam.y) * k;
      this.cam.z += (z - this.cam.z) * k * 0.8;
    }
    // Bildmitte des freien Bereichs auf das Ziel legen
    const offX = (W - free) / 2;
    g.zoom = this.cam.z;
    g.camX = this.cam.x - offX / this.cam.z;
    g.camY = this.cam.y;
  }
}
