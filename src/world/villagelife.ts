// Dorfleben (Runde 6): Bewohner mit Jobs, Tag/Nacht-Alltag (abends heim, Nachtwächter) und Dorffeste.
// Village (village.ts) bewegt die Bewohner; hier wird entschieden, wohin sie gehen und was sie tun.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { FEST_BY_ID, FEST_FIRST, FEST_GIFT_EXTEND, FEST_GIFT_SEC, festGap, openJobs, possibleFests, type FestDef, type JobDef, type WorkAnim } from '../data/villagelife';
import { oreTxt } from '../coins';
import { drawFestDeco, drawFestGift, festLights, FEST_SPOT } from './festdeco';
import { sfx } from '../sfx';
import { VILLAGE_LOG_WOOD } from '../data/build';
import { BUILDINGS } from '../data/village';
import { currentWish, favPlace, persona, villagerLine, PLACE_NAME, type Persona } from '../data/villagers';
import { Errands } from './errands';
import { GROUND_Y } from './field';
import { fxN } from './fx';
import { daylight, dayPhase } from './sky';
import type { EnvProp, Village, Villager } from './village';

const rnd = Math.random;
const CONFETTI = ['#ff8ad8', '#ffd36a', '#8af0ff', '#b98aff', '#8fe3a8', '#ff9a6a'];

/** Was ein Bewohner gerade tut (für die Gebäude-Info). */
const VERB: Record<WorkAnim, string> = {
  chop: 'hackt Holz', hammer: 'hämmert am Amboss', stir: 'rührt im Kessel', sell: 'preist Waren an', dig: 'gräbt im Beet', read: 'liest', pump: 'pumpt Wasser',
};
const CARRY_NAME: Record<string, string> = {
  log: 'Holz', bucket: 'Wasser', tool: 'eine frische Spitzhacke', bread: 'Brot', coin: 'Münzen', veg: 'Gemüse', flour: 'Mehl', book: 'ein Buch', pack: 'ein Pack',
};

export class VillageLife {
  /** Runde 16: dur = Gesamtdauer (mit Verlängerung), gift = Festgeschenk hängt noch (1) / abgeholt (2), roles = Platz je Bewohner */
  fest: { def: FestDef; left: number; dur: number; x: number; gift: number; roles: Map<Villager, number> } | null = null;
  /** Runde 16: nicht abgeholtes Festgeschenk fliegt nach dem Fest davon */
  private flyaway: { x: number; y: number; c: string } | null = null;
  night = false;
  /** Häuser (x), in denen nachts jemand schläft: Fenster leuchten */
  private lit = new Set<number>();
  private rockets: { x: number; y: number; vy: number; c: string; t: number }[] = [];
  private rocketT = 0;
  private wasNight = false;
  /** Runde 12: Wesen je Bewohner-Nummer (fest je Spielstand) */
  private people = new Map<number, Persona>();
  private peopleSeed = -1;
  /** gebaute Gebäude beim letzten Blick (für „Wunsch erfüllt!“) */
  private built: Set<string> | null = null;
  private builtT = 0;
  /** Abstand bis zur nächsten Sprechblase mit Text irgendwo im Dorf */
  private sayT = 20;

  /** Runde 18: Bitten der Bewohner (world/errands.ts) */
  readonly errands: Errands;

  constructor(private v: Village) { this.errands = new Errands(v, this); }

  // ---------------- Runde 12: Namen, Wesen, Tagesablauf ----------------
  /** Wesen eines Bewohners (null für Boten). */
  who(p: Villager): Persona | null {
    if (p.courier || p.id === undefined) return null;
    const seed = this.g.s.nameSeed || 0;
    if (seed !== this.peopleSeed) { this.people.clear(); this.peopleSeed = seed; }
    let q = this.people.get(p.id);
    if (!q) { q = persona(seed, p.id); this.people.set(p.id, q); }
    return q;
  }
  /** Name eines Bewohners („Dorfkrümel“ für Boten). */
  nameOf(p: Villager): string { return this.who(p)?.name ?? 'Bote'; }

  /** Gibt es diese Art Ort im Dorf? (Bäume zählen in allen Sorten, der Schacht immer.) */
  private hasPlace(kind: string): boolean {
    if (kind === 'shaft') return true;
    if (kind === 'tree') return this.v.props.some(q => q.kind.startsWith('tree'));
    return this.v.props.some(q => q.kind === kind);
  }
  private placeX(kind: string, near: number): number | null {
    if (kind === 'shaft') return (this.g.field.shaftX0 + this.g.field.shaftX1) / 2;
    const ps = this.v.props.filter(q => kind === 'tree' ? q.kind.startsWith('tree') : q.kind === kind).sort((a, b) => Math.abs(a.x - near) - Math.abs(b.x - near));
    return ps.length ? ps[0].x : null;
  }
  fav(p: Villager): string | null { const q = this.who(p); return q ? favPlace(q, k => this.hasPlace(k)) : null; }
  favName(p: Villager): string { const f = this.fav(p); return f ? PLACE_NAME[f] ?? f : 'überall'; }
  friendOf(p: Villager): Villager | undefined {
    const q = this.who(p);
    return q ? this.v.villagers.find(o => !o.courier && o.id === q.friend) : undefined;
  }
  wish(p: Villager): { id: string | null; text: string } | null {
    const q = this.who(p);
    return q ? currentWish(q, id => this.L(id) > 0) : null;
  }
  /** Ein Satz, passend zur Lage (wechselt etwa jede Minute). */
  line(p: Villager): string {
    const q = this.who(p);
    if (!q) return '';
    if (p.asleep) return 'Chrrr … zzz …';
    if (this.fest) return 'Was für ein Fest!';
    if (p.plan === 'eule') return 'Schlafen? Später.';
    return villagerLine(q, Math.floor(this.g.time / 60), p.job?.id);
  }

  /** Tagesablauf ohne Job: Ziel-x oder null (dann geht es irgendwohin). Setzt p.plan für die Karte. */
  idleTarget(p: Villager): number | null {
    p.plan = undefined;
    const q = this.who(p);
    if (!q || p.job) return null;
    const ph = dayPhase(this.g.time);
    const r = rnd();
    // abends: Feierabend am Lagerfeuer oder in der Taverne
    if (ph >= 0.86 && r < 0.6) {
      const k = this.hasPlace('campfire') ? 'campfire' : this.hasPlace('tavern') ? 'tavern' : null;
      const x = k ? this.placeX(k, p.x) : null;
      if (x != null) { p.plan = 'feierabend'; return x + (rnd() - 0.5) * 30; }
    }
    // mittags gern zum Freund
    if (ph >= 0.6 && ph < 0.75 && r < 0.4) {
      const f = this.friendOf(p);
      if (f && f.inside <= 0 && !f.asleep) { p.plan = 'freund'; return f.x + (f.x > p.x ? -5 : 5); }
    }
    // sonst oft zum Lieblingsort
    if (r < 0.45) {
      const k = this.fav(p), x = k ? this.placeX(k, p.x) : null;
      if (x != null) { p.plan = 'fav'; return x + (rnd() - 0.5) * 14; }
    }
    return null;
  }

  /** Kleiner Freudensprung mit Sternchen (Wunsch erfüllt, gegrüßt). */
  cheer(p: Villager, text?: string) {
    p.hop = 1.2;
    for (let k = 0; k < 6; k++) this.v.parts.push({ x: p.x, y: -12, vx: (rnd() - 0.5) * 30, vy: -20 - rnd() * 20, life: 1, max: 1, kind: k % 2 ? 'star' : 'confetti', c: CONFETTI[k % CONFETTI.length] });
    if (text) this.g.float(p.x, GROUND_Y - 16, text, '#ffe9c8', 6);
  }

  /** Klick „Hallo!“ auf der Karte: der Bewohner freut sich und sagt etwas. */
  greet(p: Villager) {
    if (p.asleep) { this.g.float(p.x, GROUND_Y - 16, 'zzz …', '#c8b0ff', 6); return; }
    this.cheer(p, `${this.line(p)}`);
  }

  /** Runde 12: Wünsche, Sprüche, Hüpfer (nur Optik). */
  private updatePeople(dt: number) {
    for (const p of this.v.villagers) if (p.hop) p.hop = Math.max(0, p.hop - dt);
    // Wunsch erfüllt? (einmal pro Sekunde nachsehen)
    this.builtT -= dt;
    if (this.builtT <= 0) {
      this.builtT = 1;
      const now = new Set(BUILDINGS.filter(b => this.L(b) > 0));
      if (this.built) {
        for (const b of now) if (!this.built.has(b)) {
          for (const p of this.v.villagers) {
            const q = this.who(p);
            if (q && q.wishOrder.find(w => !this.built!.has(w)) === b && !p.asleep) this.cheer(p, 'Mein Wunsch! Juhu!');
          }
        }
      }
      this.built = now;
    }
    // ab und zu sagt jemand etwas (selten, kurz)
    if (this.g.headless) return;
    this.sayT -= dt;
    if (this.sayT <= 0) {
      this.sayT = 35 + rnd() * 50;
      const awake = this.v.villagers.filter(p => !p.courier && p.inside <= 0 && !p.asleep);
      const p = awake[Math.floor(rnd() * awake.length)];
      if (p) this.g.float(p.x, GROUND_Y - 16, this.line(p), '#ffe9c8', 5);
    }
  }

  private get g() { return this.v.game; }
  private get T() { return this.g.s.village; }
  private L(id: string) { return this.g.s.upgrades[id] || 0; }

  // ---------------- Faktoren für die Krümel ----------------
  // Runde 10: das Gewächshaus macht nur den Bonus-Anteil stärker
  private boost(v: number) { return 1 + (v - 1) * (this.g.st.village.festPower || 1); }
  get speed() { return this.fest ? this.boost(this.fest.def.speed) : 1; }
  get dmg() { return this.fest ? this.boost(this.fest.def.dmg) : 1; }
  get ore() { return this.fest ? this.boost(this.fest.def.ore) : 1; }

  /** Leuchten die Fenster dieses Hauses (es schläft ein Bewohner darin)? */
  litHome(x: number) { return this.lit.has(x); }

  /** Sekunden bis zum nächsten Dorffest (null = noch keine Feste möglich). */
  nextFestIn(): number | null {
    if (!possibleFests(id => this.L(id), true).length) return null;
    const T = this.T;
    if (!T.festNext) return FEST_FIRST;
    return Math.max(0, T.festNext - (T.fest || 0));
  }

  // ---------------- Jobs vergeben ----------------
  /** Jeder offene Job bekommt einen Bewohner; Jobs, die es nicht mehr gibt (Kernbruch), werden frei. */
  assign() {
    const jobs = openJobs(id => this.L(id));
    const people = this.v.villagers.filter(p => !p.courier);
    for (const p of people) if (p.job && !jobs.includes(p.job)) { p.job = undefined; p.js = undefined; }
    for (const j of jobs) {
      if (people.some(p => p.job === j)) continue;
      const free = people.find(p => !p.job);
      if (!free) break;
      free.job = j; free.js = undefined; free.v = 16 + rnd() * 8; // wer einen Job hat, läuft zügig
    }
    const houses = this.houseProps();
    for (const p of people) if (p.home === undefined || p.home >= houses.length) p.home = houses.length ? Math.floor(rnd() * houses.length) : undefined;
  }

  /** Wohnhäuser im Dorf, gemerkt bis das Dorf neu angeordnet wird (wird jedes Bild gebraucht). */
  private houseProps() {
    const ps = this.v.props, c = this.houseCache;
    if (c && c.ps === ps && c.n === ps.length) return c.out;
    const out = ps.filter(q => q.kind.startsWith('house_'));
    this.houseCache = { ps, n: ps.length, out };
    return out;
  }
  private houseCache: { ps: unknown; n: number; out: VillageLife['v']['props'] } | null = null;

  homeX(p: Villager): number | null {
    const houses = this.houseProps();
    if (!houses.length || p.home === undefined) return null;
    return houses[p.home % houses.length].x;
  }

  /** Arbeitsplatz eines Jobs: Holzfäller an einen Baum am Rand, sonst neben das Gebäude. */
  private workX(j: JobDef, p: Villager): number | null {
    if (j.at === 'tree') {
      const pile = this.v.props.find(q => q.kind === 'woodpile');
      const side = pile ? Math.sign(pile.x) : (p.variant === '_b' ? -1 : 1);
      const trees = this.v.props.filter(q => q.kind.startsWith('tree') && Math.sign(q.x) === side).sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
      if (!trees.length) return null;
      const t = trees[Math.floor(rnd() * Math.min(3, trees.length))];
      return t.x + (t.x > 0 ? -9 : 9);
    }
    const b = this.v.props.find(q => q.kind === j.at);
    if (!b) return null;
    return b.x + (p.variant === '_b' ? -1 : 1) * (b.w / 2 - 4);
  }

  private targetX(j: JobDef, from: number): number | null {
    for (const kind of j.to) {
      if (kind === 'house') {
        // eines der näheren Häuser, damit niemand ewig quer durchs Dorf läuft
        const hs = this.v.props.filter(q => q.kind.startsWith('house_')).sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from));
        if (hs.length) return hs[Math.floor(rnd() * Math.min(4, hs.length))].x;
        continue;
      }
      if (kind === 'shaft') return (this.g.field.shaftX0 + this.g.field.shaftX1) / 2;
      const b = this.v.props.find(q => q.kind === kind);
      if (b) return b.x;
    }
    return null;
  }

  // ---------------- Ablauf ----------------
  update(dt: number) {
    const g = this.g, T = this.T;
    const d = daylight(dayPhase(g.time));
    this.night = d < 0.12;
    this.updatePeople(dt);
    this.errands.update(dt);
    // Morgens wachen die Schläfer nach und nach auf (Runde 12: Frühaufsteher ohne Job zuerst, Gemütliche zuletzt)
    if (!this.night) {
      for (const p of this.v.villagers) if (p.asleep && rnd() < dt * this.wakeRate(p, d)) {
        p.asleep = false; p.inside = 0; p.js = undefined; p.wait = rnd() * 2;
        if (rnd() < 0.15) g.float(p.x, GROUND_Y - 14, rnd() < 0.5 ? '*gähn*' : 'Guten Morgen!', '#ffe9c8', 5);
      }
    }
    if (this.night && !this.wasNight && !this.fest) this.dusk();
    this.wasNight = this.night;
    this.lit.clear();
    for (const p of this.v.villagers) if (p.asleep) { const x = this.homeX(p); if (x !== null) this.lit.add(x); }

    // Dorffeste
    const fests = possibleFests(id => this.L(id), this.night);
    if (fests.length) {
      if (!T.festNext) T.festNext = FEST_FIRST;
      if (!this.fest) {
        T.fest = (T.fest || 0) + dt;
        // Runde 16: das erste Fest nach einem Kernbruch ist die Kernbruch-Feier (einmal je Lauf)
        if (T.fest >= T.festNext) this.startFest(g.s.kern.count > 0 && !T.kernFest ? FEST_BY_ID.kern : this.winterFest() ?? fests[Math.floor(rnd() * fests.length)]);
      }
    }
    if (this.fest) {
      this.fest.left -= dt;
      this.festFx(dt);
      if (this.fest.left <= 0) this.endFest();
    }
    if (this.flyaway) { this.flyaway.y -= 14 * dt; this.flyaway.x += 4 * dt; if (this.flyaway.y < -260) this.flyaway = null; }
    // Feuerwerks-Raketen
    for (const r of this.rockets) {
      r.t -= dt; r.y += r.vy * dt; r.vy += 30 * dt;
      if (rnd() < 0.6) this.v.parts.push({ x: r.x, y: r.y, vx: (rnd() - 0.5) * 6, vy: 6, life: 0.4, max: 0.4, kind: 'spark', c: '#ffe0a0' });
      if (r.t <= 0) {
        const n = fxN(26);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2, s = 40 + rnd() * 30;
          this.v.parts.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.4, max: 1.4, kind: 'firework', c: rnd() < 0.2 ? '#ffffff' : r.c });
        }
        sfx('bumper', 0.5 + rnd() * 0.3);
      }
    }
    this.rockets = this.rockets.filter(r => r.t > 0);
  }

  /** Abends: alle bis auf den Nachtwächter gehen heim. */
  private dusk() {
    const people = this.v.villagers.filter(p => !p.courier);
    const watch = this.L('house') >= 5 ? people.find(p => !p.job) ?? people[people.length - 1] : undefined;
    for (const p of people) p.watch = p === watch;
  }

  /**
   * Entscheidet für einen Bewohner, was er tut. true = erledigt (Village bewegt ihn nur noch zum Ziel).
   * arrived = er steht an seinem Ziel.
   */
  step(p: Villager, dt: number, arrived: boolean): boolean {
    // 1) Dorffest: alle tanzen am Festplatz
    if (this.fest) {
      if (p.js !== 'fest') { p.js = 'fest'; p.carry = ''; p.wait = 0; }
      p.tx = this.festSpot(p);
      return true;
    }
    if (p.js === 'fest') { p.js = undefined; p.wait = rnd() * 2; }
    // 2) Nacht: heimgehen und schlafen (Nachtwächter macht seine Runde)
    if (this.night) {
      if (p.watch) {
        if (arrived) { p.tx = p.x > 0 ? -this.v.half + 12 : this.v.half - 12; p.v = 7; }
        return true;
      }
      // Runde 12: Nachteulen ohne Job bleiben am Anfang der Nacht noch am Feuer
      if (!p.job && !p.asleep && this.who(p)?.trait.id === 'eule' && (dayPhase(this.g.time) >= 0.96 || dayPhase(this.g.time) < 0.05)) {
        const x = this.placeX(this.hasPlace('campfire') ? 'campfire' : 'shaft', p.x);
        if (x !== null && p.plan !== 'eule') { p.plan = 'eule'; p.js = undefined; p.tx = x + (rnd() - 0.5) * 24; }
        return true;
      }
      const hx = this.homeX(p);
      if (hx === null) return false;
      if (p.js !== 'home') { p.js = 'home'; p.tx = hx; p.plan = undefined; }
      else if (arrived) { p.asleep = true; p.inside = 1e9; p.carry = ''; }
      return true;
    }
    if (p.watch) { p.watch = false; p.v = 9 + rnd() * 7; }
    if (p.js === 'home') p.js = undefined;
    // 3) Job
    const j = p.job;
    if (!j) return false;
    if (!p.js) {
      const x = this.workX(j, p);
      if (x === null) return false;
      p.js = 'go'; p.tx = x; p.carry = '';
      return true;
    }
    if (!arrived) return true;
    if (p.js === 'go') { p.js = 'work'; p.jt = j.workSec * (0.8 + rnd() * 0.5); p.dir = this.faceDir(j, p); return true; }
    if (p.js === 'work') {
      p.jt = (p.jt ?? 0) - dt;
      this.workFx(j.work, p, dt);
      if (p.jt <= 0) {
        const to = this.targetX(j, p.x);
        if (to === null) { p.js = undefined; return true; }
        p.js = 'carry'; p.carry = j.carry; p.tx = to;
      }
      return true;
    }
    if (p.js === 'carry') {
      // abgeliefert: kleiner Staub-Puff, beim Holzplatz wächst der Stapel
      for (let k = 0; k < 4; k++) this.v.parts.push({ x: p.x + (rnd() - 0.5) * 6, y: -3, vx: (rnd() - 0.5) * 14, vy: -6 - rnd() * 6, life: 0.6, max: 0.6, kind: 'dust' });
      if (j.to[0] === 'woodpile' && this.v.props.some(q => q.kind === 'woodpile')) {
        this.T.logs = (this.T.logs || 0) + 1;
        // der Stamm kommt wirklich an: ein bisschen Holz für Leitern und Brücken
        const m = this.g.s.mats;
        m.holz = (m.holz || 0) + VILLAGE_LOG_WOOD;
      }
      p.carry = '';
      p.js = undefined;
      if (rnd() < 0.3) p.inside = 1 + rnd() * 2;
      return true;
    }
    return false;
  }

  /** Aufwach-Tempo am Morgen. Nur Bewohner ohne Job haben eigene Zeiten (Arbeit bleibt wie sie ist). */
  private wakeRate(p: Villager, d: number): number {
    const base = d > 0.5 ? 2 : 0.4;
    const t = p.job ? undefined : this.who(p)?.trait.id;
    if (t === 'frueh') return 3;
    if (t === 'gemuetlich' || t === 'eule') return d > 0.8 ? 1.5 : 0.1;
    return base;
  }

  private faceDir(j: JobDef, p: Villager): number {
    const b = j.at === 'tree' ? this.v.props.filter(q => q.kind.startsWith('tree')).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0] : this.v.props.find(q => q.kind === j.at);
    return b ? (b.x >= p.x ? 1 : -1) : p.dir;
  }

  private workFx(w: WorkAnim, p: Villager, dt: number) {
    const parts = this.v.parts, x = p.x + p.dir * 5;
    if (w === 'chop' && rnd() < dt * 3) for (let k = 0; k < 3; k++) parts.push({ x, y: -6, vx: p.dir * (10 + rnd() * 20), vy: -20 - rnd() * 20, life: 0.7, max: 0.7, kind: 'chip', c: '#c89a5a' });
    if (w === 'hammer' && rnd() < dt * 3) for (let k = 0; k < 4; k++) parts.push({ x, y: -5, vx: (rnd() - 0.5) * 50, vy: -25 - rnd() * 25, life: 0.45, max: 0.45, kind: 'spark', c: '#ffc46a' });
    if (w === 'dig' && rnd() < dt * 2.5) for (let k = 0; k < 3; k++) parts.push({ x, y: -1, vx: p.dir * (5 + rnd() * 15), vy: -15 - rnd() * 10, life: 0.6, max: 0.6, kind: 'chip', c: '#6a4a3a' });
    if (w === 'stir' && rnd() < dt * 1.5) parts.push({ x, y: -8, vx: (rnd() - 0.5) * 4, vy: -8, life: 1.4, max: 1.4, kind: 'steam' });
    if (w === 'pump' && rnd() < dt * 2) parts.push({ x, y: -4, vx: (rnd() - 0.5) * 10, vy: -12, life: 0.5, max: 0.5, kind: 'spark', c: '#8ad0ff' });
    if (w === 'sell' && rnd() < dt * 0.25) { parts.push({ x, y: -10, vx: 0, vy: -30, life: 0.8, max: 0.8, kind: 'coin' }); if (rnd() < 0.3) this.g.float(p.x, GROUND_Y - 16, ['Frisches Erz!', 'Ganz billig!', 'Kommt her!'][Math.floor(rnd() * 3)], '#ffe9a8', 5); }
    if (w === 'read' && rnd() < dt * 0.4) parts.push({ x, y: -10, vx: 0, vy: -10, life: 1, max: 1, kind: 'star' });
  }

  // ---------------- Dorffest ----------------
  private festX(): number {
    const m = this.v.props.find(q => q.kind === 'campfire') ?? this.v.props.find(q => q.kind === 'maypole');
    return m ? m.x : 0;
  }

  /** Hauptmenü (Runde 18, nur Schau auf einer Kopie): gäbe es hier gerade ein Fest? */
  canFest(): boolean { return possibleFests(id => this.L(id), this.night).length > 0; }
  /** Hauptmenü: ein normales Fest sofort beginnen (nicht die Kernbruch-Feier). false = hier gibt es keine Feste. */
  showFest(): boolean {
    if (this.fest) return true;
    const fests = possibleFests(id => this.L(id), this.night).filter(f => !f.special);
    if (!fests.length) return false;
    this.startFest(this.winterFest() ?? fests[Math.floor(rnd() * fests.length)]);
    return true;
  }

  /** Runde 45: in der Winterfest-Zeit ist jedes zweite Fest ein Punschabend am Baum. */
  private winterFest(): FestDef | null {
    return this.g.winter.treeX !== null && (this.T.fests || 0) % 2 === 0 ? FEST_BY_ID.punsch : null;
  }

  /** Runde 49: Bescherung oder Silvester am Winterbaum (world/winterfest.ts). */
  winterMoment(id: 'bescherung' | 'silvester') {
    if (this.fest) this.endFest();
    this.startFest(FEST_BY_ID[id]);
  }

  private startFest(def: FestDef) {
    const g = this.g, T = this.T;
    T.fest = 0;
    T.festNext = festGap(rnd()) * (g.st.village.festGapMult || 1);
    const x = (def.deco === 'punsch' ? this.g.winter.treeX : null) ?? this.festX();
    this.fest = { def, left: def.dur, dur: def.dur, x, gift: def.calm ? 0 : 1, roles: new Map() };
    if (def.id === 'kern') T.kernFest = 1;
    this.flyaway = null;
    for (const p of this.v.villagers) if (!p.courier) { p.asleep = false; p.inside = 0; p.js = undefined; p.watch = false; }
    g.banner = { text: `Dorffest: ${def.name}!`, sub: def.sub, life: 3.2, color: def.color };
    sfx('win');
    for (let k = 0; k < fxN(40); k++) this.v.parts.push({ x: x + (rnd() - 0.5) * 20, y: -10, vx: (rnd() - 0.5) * 90, vy: -50 - rnd() * 60, life: 2, max: 2, kind: 'confetti', c: CONFETTI[k % CONFETTI.length] });
    g.emit('stats');
  }

  private endFest() {
    const T = this.T;
    T.fests = (T.fests || 0) + 1;
    const f = this.fest;
    const name = f?.def.name ?? '';
    if (f) {
      T['fk_' + f.def.id] = (T['fk_' + f.def.id] || 0) + 1;
      const tot = this.g.s.totals;
      tot.fests = (tot.fests || 0) + 1;
      if (f.gift === 1) this.flyaway = { x: f.x + FEST_SPOT.gift, y: this.giftY(), c: f.def.color };
    }
    this.fest = null;
    for (const p of this.v.villagers) if (p.js === 'fest') { p.js = undefined; p.wait = rnd() * 3; }
    this.g.rewards.toast({ text: `${name} vorbei`, sub: `${T.fests}. Dorffest · nächstes in ca. ${Math.round((T.festNext || 0) / 60)} min`, color: '#ffd9a0' });
    this.g.emit('stats');
  }

  /**
   * Runde 16: Wo steht ein Bewohner beim Fest? Der erste spielt Musik, beim Hammerfest haut einer den Krümel,
   * bei der Sternennacht schaut einer durchs Fernrohr, alle anderen tanzen im Kreis ums Feuer.
   */
  private festSpot(p: Villager): number {
    const f = this.fest!;
    let k = f.roles.get(p);
    if (k === undefined) { k = f.roles.size; f.roles.set(p, k); }
    if (k === 0) return f.x + FEST_SPOT.music;
    if (k === 1 && (f.def.deco === 'lukas' || f.def.deco === 'scope')) return f.x + FEST_SPOT.side - 4;
    if (f.def.calm) return Math.round(f.x + (k % 2 ? 1 : -1) * (30 + ((k - 1) >> 1) * 8)); // Runde 49: Halbkreis, damit man Baum und Päckchen sieht
    const n = Math.max(1, f.roles.size - 1), a = this.g.time * 0.5 + (k / n) * Math.PI * 2;
    return Math.round(f.x + Math.cos(a) * (12 + (k % 3) * 6));
  }

  /** Höhe des Festgeschenks (sanftes Schaukeln). */
  private giftY(): number { return (this.fest?.def.deco === 'punsch' ? -92 : -48) + Math.round(Math.sin(this.g.time * 1.3) * 2); }

  /** Runde 16: Liegt der Punkt auf dem Festgeschenk? */
  giftHit(x: number, y: number): boolean {
    const f = this.fest;
    if (!f || f.gift !== 1) return false;
    const gx = f.x + FEST_SPOT.gift, gy = GROUND_Y + this.giftY();
    return Math.abs(x - gx) <= 9 && y >= gy - 20 && y <= gy + 3;
  }

  /** Runde 16: Klick aufs Festgeschenk (Welt-Koordinaten). */
  click(x: number, y: number): boolean {
    if (!this.giftHit(x, y)) return false;
    const f = this.fest!, g = this.g, T = this.T;
    const gx = f.x + FEST_SPOT.gift, gy = GROUND_Y + this.giftY();
    f.gift = 2;
    f.left += FEST_GIFT_EXTEND; f.dur += FEST_GIFT_EXTEND;
    const v = Math.max(1, g.s.oreRate) * FEST_GIFT_SEC;
    g.addOre(v, gx, gy, true);
    T.festGifts = (T.festGifts || 0) + 1;
    g.s.totals.festGifts = (g.s.totals.festGifts || 0) + 1;
    g.float(gx, gy - 12, `Festgeschenk! +${oreTxt(v)}`, f.def.color, 9);
    g.float(gx, gy - 4, `Fest +${FEST_GIFT_EXTEND} s`, '#ffe9c8', 7);
    sfx('win');
    for (let k = 0; k < fxN(60); k++) this.v.parts.push({ x: gx, y: gy - GROUND_Y, vx: (rnd() - 0.5) * 120, vy: -40 - rnd() * 70, life: 2.2, max: 2.2, kind: 'confetti', c: CONFETTI[k % CONFETTI.length] });
    for (let k = 0; k < 3; k++) this.rockets.push({ x: f.x + (k - 1) * 40, y: -6, vy: -100 - k * 12, c: CONFETTI[(k * 2) % CONFETTI.length], t: 0.8 + k * 0.2 });
    for (const p of this.v.villagers) if (p.js === 'fest') p.hop = 0.6;
    return true;
  }

  private festFx(dt: number) {
    const f = this.fest!, parts = this.v.parts;
    if (rnd() < dt * 3) parts.push({ x: f.x + FEST_SPOT.music + (rnd() - 0.5) * 8, y: -14, vx: (rnd() - 0.5) * 10, vy: -16, life: 1.6, max: 1.6, kind: 'note' });
    if (f.def.calm) return; // Runde 49: Bescherung ohne Raketen, Silvester hat sein eigenes, ruhiges Feuerwerk
    if (rnd() < dt * 4) parts.push({ x: f.x + (rnd() - 0.5) * 80, y: -60 - rnd() * 20, vx: (rnd() - 0.5) * 10, vy: 10 + rnd() * 10, life: 3, max: 3, kind: 'confetti', c: CONFETTI[Math.floor(rnd() * CONFETTI.length)] });
    // nachts (oder bei Nacht-Festen): Feuerwerk
    if (this.night || f.def.night || f.def.special) {
      this.rocketT -= dt;
      if (this.rocketT <= 0) {
        this.rocketT = 0.8 + rnd() * 1.4;
        this.rockets.push({ x: f.x + (rnd() - 0.5) * 120, y: -6, vy: -95 - rnd() * 30, c: CONFETTI[Math.floor(rnd() * CONFETTI.length)], t: 0.9 + rnd() * 0.4 });
      }
    }
  }

  // ---------------- Zeichnen ----------------
  /** Hüpfen beim Tanzen (Pixel nach oben). */
  lift(p: Villager): number {
    if (p.hop) return Math.round(Math.abs(Math.sin(p.hop * 8)) * 4);
    if (p.js === 'fest') {
      if (this.fest?.roles.get(p) === 0) return 0; // Musikant steht
      return Math.round(Math.abs(Math.sin(this.g.time * 5 + (p.id || 0) * 1.3)) * 2);
    }
    if (p.hop) return Math.round(Math.abs(Math.sin(p.hop * 8)) * 4);
    return 0;
  }

  /** Sprite-Animation für Arbeit/Tanz/Laterne (null = normale Lauf-/Steh-Animation). */
  jobAnim(p: Villager, moving: boolean): string | null {
    let a: string | null = null;
    if (p.watch && this.night) a = 'lantern';
    else if (p.js === 'fest' && !moving) a = 'dance';
    else if (p.js === 'work' && p.job) a = p.job.work === 'sell' ? 'sell' : p.job.work === 'chop' || p.job.work === 'dig' ? 'chop' : p.job.work === 'hammer' ? 'hammer' : null;
    else if (p.carry && p.job && moving) a = 'carry';
    if (!a || !hasSheet('villager_job')) return null;
    if (hasAnim('villager_job', a + p.variant)) return a + p.variant;
    return hasAnim('villager_job', a) ? a : null;
  }

  /** Werkzeug und Laterne als Platzhalter über dem Bewohner (wenn es kein Job-Sprite gibt). */
  drawTool(ctx: CanvasRenderingContext2D, p: Villager, y: number) {
    const t = this.g.time, x = Math.round(p.x), d = p.dir;
    if (p.watch && this.night) {
      const sw = Math.round(Math.sin(t * 3 + p.phase));
      ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x + d * 3, y - 8, 1, 3);
      ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + d * 3 - 1 + sw * 0.5, y - 5, 3, 3);
      return;
    }
    if (p.js === 'fest' && this.fest?.roles.get(p) === 0 && Math.abs(p.tx - p.x) < 1) {
      // Runde 16: Musikant mit Laute
      const st = Math.sin(t * 9 + p.phase) > 0 ? 1 : 0;
      ctx.fillStyle = '#8a5a2a'; ctx.fillRect(x + d * 1 - 1, y - 6, 4, 3);
      ctx.fillStyle = '#5a3a1a'; ctx.fillRect(x + d * 1, y - 5, 1, 1);
      ctx.fillStyle = '#c8a070'; ctx.fillRect(x + d * 4, y - 8, 1, 1); ctx.fillRect(x + d * 5, y - 9, 1, 1);
      ctx.fillStyle = '#ffd8b0'; ctx.fillRect(x - d * 1, y - 6 + st, 1, 1);
      return;
    }
    if (p.js !== 'work' || !p.job) return;
    const w = p.job.work, swing = Math.sin(this.g.time * (w === 'hammer' ? 9 : 6) + p.phase);
    ctx.save();
    ctx.translate(x + d * 2, y - 6);
    if (w === 'chop' || w === 'hammer' || w === 'dig') {
      ctx.rotate(d * (swing > 0 ? -0.9 : 0.5));
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(0, -6, 1, 6);
      ctx.fillStyle = w === 'hammer' ? '#9a9ab0' : w === 'dig' ? '#7a7a8a' : '#c8c8d8';
      ctx.fillRect(w === 'dig' ? -1 : -1, -7, 3, 2);
    } else if (w === 'stir') {
      ctx.fillStyle = '#8a6a4a'; ctx.fillRect(d * 2 + Math.round(swing * 1.5), -3, 1, 5);
    } else if (w === 'read') {
      ctx.fillStyle = '#6a8aff'; ctx.fillRect(d * 2 - 1, -1, 4, 3);
      ctx.fillStyle = '#efe6ff'; ctx.fillRect(d * 2, -1, 2, 1);
    } else if (w === 'sell' && swing > 0.3) {
      ctx.fillStyle = '#ffd8b0'; ctx.fillRect(d * 3, -6, 1, 3);
    } else if (w === 'pump') {
      ctx.fillStyle = '#8ab0d8'; ctx.fillRect(d * 3 - 1, -1 + Math.round(swing), 3, 3);
    }
    ctx.restore();
  }

  /** Wimpelketten beim Fest und die Feuerwerks-Raketen (ctx auf Bodenhöhe). */
  render(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
    const t = this.g.time;
    if (this.fest && this.fest.x > x0 - 60 && this.fest.x < x1 + 60) drawFestDeco(ctx, this.fest.def, this.fest.x, t, this.night);
    if (this.fest?.gift === 1) drawFestGift(ctx, this.fest.x + FEST_SPOT.gift, this.giftY(), this.fest.def.color, t);
    if (this.flyaway) drawFestGift(ctx, this.flyaway.x, this.flyaway.y, this.flyaway.c, t);
    if (this.fest) {
      const anchors = this.v.props.filter(p => p.w >= 26 && !p.kind.startsWith('tree') && !/plot|bench|fence|friedhof|tiergarten|werkhof/.test(p.kind)).sort((a, b) => a.x - b.x);
      const own = hasSheet('env') && hasAnim('env', 'bunting');
      for (let k = 0; k + 1 < anchors.length; k++) {
        const a = anchors[k], b = anchors[k + 1];
        if (b.x < x0 || a.x > x1 || b.x - a.x > 80 || a.kind === 'shaft' || b.kind === 'shaft') continue;
        if (own) { drawSprite(ctx, 'env', 'bunting', t + k, (a.x + b.x) / 2, -30); continue; }
        const n = Math.max(3, Math.round((b.x - a.x) / 5));
        ctx.fillStyle = 'rgba(40,24,50,0.8)';
        for (let j = 0; j <= n; j++) { const q = j / n; ctx.fillRect(a.x + (b.x - a.x) * q, -30 + Math.sin(q * Math.PI) * 4, 1.5, 0.5); }
        for (let j = 1; j < n; j++) {
          const q = j / n, x = a.x + (b.x - a.x) * q, y = -30 + Math.sin(q * Math.PI) * 4, fl = Math.round(Math.sin(t * 5 + j + k) * 0.6);
          ctx.fillStyle = CONFETTI[(j + k) % CONFETTI.length];
          ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x - 0.5 + fl * 0.5, y + 1, 2, 1); ctx.fillRect(x + fl * 0.5, y + 2, 1, 1);
        }
      }
    }
    for (const r of this.rockets) { ctx.fillStyle = '#fff2c0'; ctx.fillRect(r.x - 0.5, r.y - 1, 1.5, 2); }
  }

  /** Lichter fürs Dunkel: Nachtwächter-Laterne, Feuerwerk, Festplatz. */
  lights(out: [number, number, number][]) {
    for (const p of this.v.villagers) if (p.watch && this.night && p.inside <= 0) out.push([p.x + p.dir * 3, -4, 26]);
    for (const r of this.rockets) out.push([r.x, r.y, 14]);
    if (this.fest) { out.push([this.fest.x, -10, 70]); festLights(this.fest.def, this.fest.x, out); }
    for (const q of this.v.parts) if (q.kind === 'firework' && q.life > q.max * 0.5 && rnd() < 0.15) out.push([q.x, q.y, 10]);
  }

  /** Kurzer Status eines Bewohners für die Gebäude-Info. */
  status(p: Villager): string {
    if (p.asleep) return 'schläft';
    if (p.js === 'fest') return 'feiert';
    if (p.js === 'work' && p.job) return VERB[p.job.work];
    if (p.js === 'carry' && p.carry) return `bringt ${CARRY_NAME[p.carry] ?? 'etwas'}`;
    if (p.js === 'go') return 'ist auf dem Weg';
    if (p.plan === 'eule') return 'bleibt noch auf';
    if (p.plan === 'feierabend') return 'macht Feierabend';
    if (p.plan === 'freund') { const f = this.friendOf(p); return f ? `besucht ${this.nameOf(f)}` : 'besucht jemanden'; }
    if (p.plan === 'fav') return Math.abs(p.tx - p.x) < 1 ? 'genießt den Lieblingsort' : 'geht zum Lieblingsort';
    return Math.abs(p.tx - p.x) < 1 ? 'macht Pause' : 'bummelt herum';
  }

  /** Bewohner, die an diesem Ort arbeiten. */
  workersAt(prop: EnvProp): Villager[] {
    return this.v.villagers.filter(p => p.job && (p.job.at === prop.kind || (p.job.at === 'tree' && prop.kind === 'woodpile')));
  }
}
