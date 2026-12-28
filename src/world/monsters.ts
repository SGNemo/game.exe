// Monster im Untergrund, Jäger-Krümel und der Friedhof im Dorf (Runde 3).
// - Monster wachen beim Graben auf, laufen durch offene Gänge und erschrecken Krümel.
// - Erschreckte Krümel rennen weg und arbeiten woanders weiter (die Wegsuche meidet Monster).
//   Selten erwischt es einen: Er schwebt als Geistchen auf den Friedhof und steigt nach einer Weile wieder aus dem Grab.
// - Jäger-Krümel jagen Monster mit dem Holzschwert; besiegte Monster lassen Glibber fallen (s.mats.glibber, z. B. für Trampoline).
// - Nach einer Weile werden Monster müde und buddeln sich wieder ein, damit nichts ewig blockiert.
// Ton: cozy, nie frustrierend. Höchstens 20 % des Schwarms liegen gleichzeitig im Grab.
import { kaefigeDa, SLIM } from '../data/schlank';
import { isUnlocked } from '../data/unlocks';
import { oreTxt } from '../coins';
import { drawSprite, hasAnim, hasSheet, sheetFrameH } from '../assets';
import { freeMat } from '../data/upgrades';
import { markWarden, WARDEN_BLOCKS, WARDEN_BY_TYPE, WARDEN_HP, WARDEN_INTRO, WARDEN_LIFE, WARDEN_ORE, WARDEN_ROAR, wardenDue, MONSTER_BY_ID, type WardenDef, BOSS_CHANCE, BOSS_DEPTH, BOSS_HP, BOSS_LIFE, BOSS_NAME, BOSS_ORE_SEC, bossGlibber, deathChance, maxMonsters, monstersAt, NEST_DEPTH, NEST_EGGS, NEST_EVERY, NEST_GLIBBER, NEST_HP, NEST_ORE_SEC, nestsPerField, spawnChance, TRAP_COST, TRAP_USES, type MonsterType } from '../data/monsters';
import { ZOO_DEPTH } from '../data/zoo';
import { addFame } from '../data/fame';
import { noteMoment } from '../data/recap';
import { fmt } from '../format';
import { sfx, wsfx } from '../sfx';
import { BLOCK, GROUND_Y, type Field } from './field';
import { glow } from './glow';
import type { Game, Krumel } from './game';
import type { EnvProp } from './village';
import { MonsterFx } from './monsterfx';
import type { WeltBossDef } from '../data/weltboss';
import { wbDmgMult, WB_CLICK, WB_CLICK_WEAK, WB_OMEN } from '../data/weltboss';
import { WeltBoss, type WbMon } from './weltboss';
import { BADGE_MAX, BOSS_OMEN, RAGE_AT, REEL_AT, DASH_EVERY, DASH_MULT, DASH_TIME, QUIRK_TEXT, RAGE_STOMP, RALLY_DMG, RALLY_EVERY, RALLY_MAX, RALLY_R, SHELL_EVERY, STOMP_EVERY, STOMP_R, STOMP_WARN, TUNNEL_DIST, TUNNEL_EVERY, TUNNEL_TIME, badgeCount, badgeHunt, bossPhase, phaseSpeed, quirkOf, span } from '../data/monsterfight';

const rnd = Math.random;
const DIRS: [number, number][] = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const SPAWN_PAUSE = 25;   // s zwischen zwei Monstern
const CHASE_R = 5;        // Blöcke: so nah sieht ein Monster einen Krümel
const SAFE_DIST = 6;      // Blöcke: so weit rennt ein Krümel weg
const WARDEN_CALL_MAX = 3; // Runde 12: so viele kleine Monster darf ein rufender Wächter um sich haben
export const GRAVEYARD_W = 64;
const STONES = ['cross', 'round', 'plank', 'shroom'];

export interface Monster {
  type: MonsterType;
  x: number; y: number;      // Welt-Pixel
  cell: number; next: number; // aktuelle Zelle und Ziel-Zelle (Feld-Index)
  hp: number; maxHp: number;
  t: number;                 // Animations-Zeit
  cd: number;                // Wartezeit bis zum nächsten Erschrecken
  life: number;              // bis es müde wird und sich einbuddelt
  hurt: number; stun: number;
  dir: number;
  dying: number;             // >= 0: Sterbe-Animation läuft (s)
  burrow: number;            // >= 0: buddelt sich ein (s)
  chasing: boolean;
  rise: number;              // Auftauch-Animation (s)
  boss: boolean;             // Runde 6: seltener Boss (doppelt so groß, Krone, große Beute)
  /** Runde 12: Wächter einer Kern-Schicht (Boss mit eigenem Auftritt und Brüllen) */
  warden?: WardenDef;
  roarT?: number;
  /** nur Optik: Angriffs-Animation läuft noch so lange (s) */
  atk?: number;
  /** Runde 40: Zeitgeber der Eigenart (Tunnel, Sturm-Lauf), Panzer-Pause, Sturm-Lauf läuft, unter der Erde (s) + Ziel */
  qT?: number; shellT?: number; dashT?: number; tunnel?: number; tunTo?: number;
  /** Runde 40 Bosse: Stampfer-Zeitgeber, Vorwarnung läuft (s, < 0 = nein), Phase, Steinchen-Takt */
  stompT?: number; warnT?: number; phase?: 'calm' | 'rage' | 'reel'; rallyT?: number;
  /** nur Optik: Rückstoß nach einem Treffer (px), Spur-Takt */
  kb?: number; trailT?: number;
  /** Runde 50: Boss einer Welt nach dem Weltenbruch (world/weltboss.ts) und sein Takt */
  welt?: WeltBossDef; wb?: WbMon;
  /** schlanke Fassung: so lange hat man ihn im Boden schon gesehen (s); vorher bricht er nicht heraus */
  blick?: number;
}
/** Runde 6: Monster-Nest auf dem Boden einer Höhle. Wacht auf, wenn Krümel in die Nähe kommen, und brütet ein paar Monster aus. */
export interface Nest { cell: number; x: number; y: number; hp: number; maxHp: number; eggs: number; next: number; active: boolean; hurt: number; dying: number; t: number }
/** Runde 6: Klebefalle aus Holz und Glibber. */
export interface Trap { cell: number; x: number; y: number; uses: number; cd: number; snap: number; t: number }
type Target = { x: number; y: number; cell: number; m?: Monster; n?: Nest };
interface Soul { k: Krumel; x: number; y: number; x0: number; y0: number; t: number; dur: number }
interface Drop { x: number; y: number; vx: number; vy: number; life: number }

/** So lange muss man einen wartenden Boss im Bild haben, bis er herausbricht (s). */
const BLICK_SEC = 0.7;
/** Dauer der Angriffs-Animation (6 Bilder bei 12 fps), nur Optik. */
const ATTACK_ANIM = 0.5;

/** '#ff7a3c' -> '255,122,60' (für glow). */
function hexRgb(h: string): string {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** Begehbare Zelle für Monster und Fluchtwege: abgebaut und kein unabbaubarer Fels (Holz-Thread: Field.solid). */
export function walkable(f: Field, i: number): boolean {
  return f.isOpen(i);
}

export class Monsters {
  list: Monster[] = [];
  private souls: Soul[] = [];
  private drops: Drop[] = [];
  private spawnT = 10;
  private fieldRef: Field | null = null;
  nests: Nest[] = [];
  traps: Trap[] = [];
  private trapT = 4;
  /** schon ein Boss auf dieser Ebene? (höchstens einer je Ebene) */
  bossHere = false;
  /** Runde 40: Kampf-Optik (nur mit Grafik) */
  fx = new MonsterFx();
  /** Runde 50: Boss der Welt nach dem Weltenbruch */
  wb: WeltBoss;
  /** Runde 12: abgebaute Blöcke in der Schicht, deren Wächter noch fällig ist */
  private wardenBlocks = 0;
  private wardenFor = '';
  private prev = new Int32Array(0);
  private dist = new Int32Array(0);
  private queue = new Int32Array(0);

  /** Schlanke Fassung (Wunsch der Person): Bosse verpasst man nicht mehr. Er kommt in der nächsten Ebene wieder, wenn diese vorher fertig ist. */
  private wieder: { type: MonsterType; hp: number; warden: boolean } | null = null;
  private wiederT = 0;
  /** Der Boss dieser Ebene, solange er wartet oder kämpft (Kasten im HUD). */
  get boss(): Monster | null { return this.list.find(m => m.boss && !m.welt && m.dying < 0 && m.burrow < 0) ?? null; }
  /** Wartet er noch im Boden darauf, dass jemand hinsieht? */
  wartet(m: Monster) { return SLIM && !this.g.headless && m.rise > 0 && (m.blick ?? 0) < BLICK_SEC; }
  private gesehen(m: Monster) { const g = this.g; return !document.hidden && !document.querySelector('#overlay:not([hidden]), #neucard:not([hidden])') && g.zoom > 0.8 && g.inView(m.x, m.y, -8); }

  constructor(private g: Game) { this.wb = new WeltBoss(g, this); }

  reset() {
    this.wieder = null;
    this.list = [];
    this.souls = [];
    this.drops = [];
    this.spawnT = 10;
    this.fieldRef = null;
    this.nests = [];
    this.traps = [];
    this.bossHere = false;
    this.fx.reset();
  }

  /** Friedhof steht im Dorf, sobald der erste Krümel gestorben ist. */
  hasGraveyard(): boolean { return (this.g.s.monster?.deaths || 0) > 0; }

  private awake() { return this.list.filter(m => m.dying < 0 && m.burrow < 0); }

  // ---------------- Auftauchen ----------------
  /** Ein Block ist zerbrochen: vielleicht wacht darin ein Monster auf. */
  onBreak(i: number) {
    const g = this.g, f = g.field;
    if (f !== this.fieldRef) return;
    const depth = f.depth(i);
    if (this.wb.onBreak(i)) return;
    // Runde 12: Betritt man eine neue Kern-Schicht, kommt ihr Wächter nach ein paar Blöcken sicher (einmal je Lauf)
    const due = this.bossHere ? null : wardenDue(this.g.s, depth);
    if (due) {
      if (this.wardenFor !== due.type) { this.wardenFor = due.type; this.wardenBlocks = 0; }
      if (++this.wardenBlocks >= WARDEN_BLOCKS && walkable(f, i)) { this.spawn(MONSTER_BY_ID[due.type], i, true); return; }
    }
    const mon = (g.st.boon?.monster ?? 1) * (g.ort?.monster ?? 1); // Runde 46: Monster-Lauf
    if (this.spawnT > 0 || this.list.length >= Math.round(maxMonsters(depth) * Math.min(2, mon)) || rnd() >= spawnChance(depth) * mon) return;
    const types = monstersAt(depth);
    if (!types.length || !walkable(f, i)) return;
    const boss = depth >= BOSS_DEPTH && !this.bossHere && rnd() < BOSS_CHANCE;
    this.spawn(types[Math.floor(rnd() * types.length)], i, boss);
  }

  /** Bosse kommen nur dort heraus, wo man schon hinsieht: sonst die nächste offene, aufgedeckte Zelle (ohne Grafik unverändert). */
  sichtbar(cell: number): number {
    const g = this.g, f = g.field;
    if (g.headless || !g.fog?.hidden(cell)) return cell;
    const cx = f.x(cell), cy = f.y(cell);
    let best = cell, d = Infinity;
    for (let i = 0; i < f.cols * f.rows; i++) {
      if (!walkable(f, i) || g.fog.hidden(i)) continue;
      const q = (f.x(i) - cx) ** 2 + (f.y(i) - cy) ** 2;
      if (q < d) { d = q; best = i; }
    }
    return best;
  }

  spawn(type: MonsterType, cell: number, boss = false, fromNest = false) {
    if (boss) cell = this.sichtbar(cell);
    const g = this.g, f = g.field;
    const [x, y] = f.center(cell);
    const warden = boss && type.deep ? WARDEN_BY_TYPE[type.id] : undefined;
    const maxHp = this.baseHp() * type.hp * (1 + f.depth(cell) / 120) * (boss ? BOSS_HP : 1) * (warden ? WARDEN_HP : 1);
    this.list.push({
      type, x, y, cell, next: cell, hp: maxHp, maxHp, t: rnd() * 5, cd: 2.5, life: warden ? WARDEN_LIFE : boss ? BOSS_LIFE : 70 + rnd() * 40, hurt: 0, stun: 0,
      dir: rnd() < 0.5 ? -1 : 1, dying: -1, burrow: -1, chasing: false, rise: warden ? WARDEN_INTRO : boss ? BOSS_OMEN : 0.8, boss,
      warden, roarT: WARDEN_ROAR[0] * 0.6,
      // Runde 40: Eigenart und Boss-Muster
      qT: span(rnd(), TUNNEL_EVERY), shellT: 0, dashT: 0, tunnel: -1, stompT: span(rnd(), STOMP_EVERY) * 0.6, warnT: -1, phase: 'calm', rallyT: 0, kb: 0, trailT: 0,
    });
    if (!fromNest) this.spawnT = SPAWN_PAUSE * (0.7 + rnd() * 0.6);
    if (warden) { this.wardenIntro(type, warden, x, y); markWarden(g.s, type.id); this.bossHere = true; this.logSeen(); return; }
    if (boss) {
      // Runde 40: erst bebt der Boden (Vorzeichen), dann bricht der Boss heraus (bossArrive)
      this.bossHere = true;
      g.chips(x, y + 4, type.col[1], 8);
      if (!g.headless) this.fx.crack(x, y + 6, BOSS_OMEN + 0.6, '255,170,90');
      g.float(x, y - 14, 'Der Boden bebt ...', '#ffc890', 8);
      g.rewards.toast({ text: 'Der Boden bebt ...', sub: SLIM ? 'Ein Boss wartet darauf, dass ihr hinschaut. Ein Klick auf den Kasten über dem Kugel-Knopf bringt euch hin.' : 'Etwas Großes regt sich im Untergrund!', life: SLIM ? 8 : 4, color: '#ffc890', icon: 'monster' });
      if (g.onScreen(x, y)) sfx('heartbeat', 0.8);
      this.logSeen(type);
      return;
    }
    g.chips(x, y, type.col[0], 10);
    g.ring(x, y, type.col[0], 16);
    g.float(x, y - 12, type.name + '!', type.col[0], 7);
    if (g.onScreen(x, y)) sfx('heartbeat', 1.4);
    this.logSeen(type);
  }

  /** Der Boss aus der vorigen Ebene gräbt sich hier wieder heraus (gleiches Leben wie vorher). */
  private kommtWieder(f: Field) {
    const w = this.wieder!, orte = this.g.exposed().filter(i => f.isAlive(i) && !f.solid[i]);
    for (let n = 0; n < 40 && orte.length; n++) {
      const i = orte[Math.floor(Math.random() * orte.length)];
      const frei = f.neighbors(i).find(j => walkable(f, j));
      if (frei === undefined) continue;
      this.wieder = null;
      this.spawn(w.type, frei, true);
      const m = this.list[this.list.length - 1];
      m.hp = m.maxHp * w.hp;
      return;
    }
    this.wiederT = 3;
  }

  /** Runde 40: Ende des Bebens: der Boss bricht heraus. */
  private bossArrive(m: Monster) {
    const g = this.g, x = m.x, y = m.y, type = m.type;
    const name = BOSS_NAME[type.id] || type.name;
    g.chips(x, y, type.col[0], 30);
    g.ring(x, y, type.col[0], 40);
    g.ring(x, y, '#ffd166', 60);
    g.boom(x, y, 14, 0.5);
    if (g.onScreen(x, y)) g.shake = Math.max(g.shake, 4);
    g.float(x, y - 30, 'BOSS: ' + name + '!', '#ffd166', 10);
    const had = (g.s.monster.badges?.[type.id] || 0) > 0;
    g.rewards.toast({ text: `Ein Boss ist aufgewacht: ${name}!`, sub: 'Er erschreckt nur, er tut keinem was. Er stampft (roter Kreis = weg da!), wird bei halbem Leben wütend und taumelt am Ende: dann werfen alle Krümel mit.' + (had ? '' : ' Sieg = neues Boss-Abzeichen!'), life: 9, color: '#ffd166', icon: 'monster' });
    if (g.onScreen(x, y)) sfx('epic', 0.7);
  }

  /** Erstes Monster: Pack mit garantiertem Jäger und Tipp. Zählt gesehene Monster. */
  private logSeen(type?: MonsterType) {
    const g = this.g;
    const log = g.s.monster;
    // Runde 40: beim ersten Treffen einer Art kurz sagen, was sie Besonderes kann
    if (type && log.seen) {
      const met = log.met || (log.met = {});
      if (!met[type.id]) {
        met[type.id] = 1;
        g.rewards.toast({ text: `Neues Monster: ${type.name}`, sub: `Es ${QUIRK_TEXT[quirkOf(type.id)]}.`, life: 6, color: type.col[0], icon: 'monster', quiet: g.calmStart(), keep: true });
      }
    } else if (type) (log.met || (log.met = {}))[type.id] = 1;
    if (!log.seen) {
      // Runde 5: beim ersten Monster gibt es ein Pack mit garantiertem Jäger-Krümel und einen klaren Tipp
      const promise = !(g.s.cards.jaeger > 0);
      if (promise) { g.s.packPromise = 'jaeger'; g.s.packs += 1; g.emitPack(); }
      g.rewards.toast({ text: 'Ein Monster ist aufgewacht!', sub: promise ? 'Tipp: Öffne jetzt ein Pack (Knopf „Packs“ oben), um Monster zu bekämpfen. Darin wartet ein Jäger-Krümel!' : 'Krümel rennen weg und graben woanders weiter · Jäger-Krümel helfen', life: 9, color: '#ff9a7a', icon: 'pack' });
    }
    log.seen++;
  }

  /** Runde 12: Auftritt eines Wächters: Grollen, Lichtsäule, Name mit Titel. Das Auftauchen selbst läuft in update/draw. */
  private wardenIntro(type: MonsterType, w: WardenDef, x: number, y: number) {
    const g = this.g;
    const name = BOSS_NAME[type.id] || type.name;
    g.ring(x, y, w.color, 30);
    g.shake = Math.max(g.shake, 3);
    g.rewards.toast({ text: `Ein Wächter erwacht: ${name}!`, sub: `${w.title}. Er erschreckt nur, er tut keinem was. Besiegt ihn für große Beute und einen goldenen Käfig!`, life: 9, color: w.color, icon: 'monster' });
    if (g.onScreen(x, y)) sfx('heartbeat', 0.6);
  }

  /** Runde 12: Wächter ist ganz aufgetaucht (Ende des Grollens). */
  private wardenArrive(m: Monster) {
    const g = this.g, w = m.warden!;
    g.ring(m.x, m.y, w.color, 70);
    g.ring(m.x, m.y, '#ffe9c0', 40);
    g.chips(m.x, m.y, m.type.col[0], 36);
    g.sparkle(m.x, m.y - 10, 24);
    g.boom(m.x, m.y, 20, 0.6);
    if (g.onScreen(m.x, m.y)) { g.shake = Math.max(g.shake, 7); sfx('epic', 0.6); }
    g.float(m.x, m.y - 46, (BOSS_NAME[m.type.id] || m.type.name).toUpperCase(), w.color, 12);
    g.float(m.x, m.y - 34, w.title, '#ffffff', 8);
  }

  /** Runde 12: Brüllen des Wächters in Abständen: Krümel wegschubsen, kleine Monster rufen oder Funken regnen lassen. */
  private roar(m: Monster) {
    const g = this.g, f = g.field, w = m.warden!;
    const on = g.onScreen(m.x, m.y);
    m.atk = ATTACK_ANIM;
    g.ring(m.x, m.y, w.color, 46);
    g.ring(m.x, m.y, w.color, 26);
    if (on) { g.shake = Math.max(g.shake, 3); sfx('heartbeat', 0.5); }
    const words: Record<WardenDef['roar'], string[]> = { push: ['WUMMS!', 'BRUMM!'], call: ['Kommt her, Kinder!', 'HUUUH!'], sparks: ['FAUCH!', 'Funkenregen!'] };
    const list = words[w.roar];
    g.float(m.x, m.y - 40, list[Math.floor(rnd() * list.length)], w.color, 9);
    if (w.roar === 'call') {
      // ruft bis zu zwei kleine Monster seiner Art (nur wenn noch Platz ist)
      const room = Math.min(maxMonsters(f.depth(m.cell)), WARDEN_CALL_MAX + 1) - this.list.length;
      for (let n = 0; n < Math.min(2, room); n++) this.spawn(m.type, m.cell, false, true);
      return;
    }
    if (w.roar === 'sparks') {
      g.sparkle(m.x, m.y - 16, 24);
      g.chips(m.x, m.y - 10, m.type.col[2], 20);
    }
    // Krümel in der Nähe rennen kurz weg (keiner kommt ins Grab)
    const r = (w.roar === 'push' ? 5 : 4) * BLOCK;
    for (const k of g.krumel) {
      if (k.mode !== 'work' || k.kind === 'jaeger' || k.kind === 'geist') continue;
      if (Math.abs(k.x - m.x) < r && Math.abs(k.y - m.y) < r) this.flee(k, m);
    }
  }

  /** Lebenspunkte eines Grund-Monsters: so viel wie ca. 10 Jäger-Hiebe ohne Upgrades. */
  baseHp() {
    const g = this.g;
    let w = 0;
    for (const k of g.krumel) w += k.weight;
    const avg = g.krumel.length ? w / g.krumel.length : 1;
    return Math.max(1, g.st.dmg * 10 * Math.max(1, avg));
  }

  // ---------------- Ablauf ----------------
  update(dt: number) {
    const g = this.g, f = g.field;
    if (f !== this.fieldRef) {
      // neues Feld (Ebene geschafft, Feld vergrößert, Kernbruch): alte Monster sind weg
      this.fieldRef = f;
      for (const m of this.list) if (m.welt) this.wb.leave(m, true);
      if (SLIM && !g.headless && f.layer > 0) { const b = this.boss; if (b) { this.wieder = { type: b.type, hp: b.rise > 0 ? 1 : b.hp / b.maxHp, warden: !!b.warden }; this.wiederT = 6; } }
      this.list = [];
      this.nests = [];
      this.traps = [];
      this.bossHere = false;
      if (f.appear < 1) this.seedNests(f);
    }
    this.spawnT -= dt * (this.g.st.boon?.monster ?? 1) * (this.g.ort?.monster ?? 1);
    this.updateNests(dt);
    this.updateTraps(dt);
    if (this.wieder && f.appear >= 1 && (this.wiederT -= dt) <= 0) this.kommtWieder(f);
    for (const m of this.list) {
      m.t += dt;
      m.hurt = Math.max(0, m.hurt - dt * 4);
      if (m.atk) m.atk = Math.max(0, m.atk - dt);
      if (m.rise > 0) {
        // Wächter: grollt erst im Boden, dann bricht er heraus
        if (m.welt) {
          if (!g.headless && rnd() < dt * 12) g.chips(m.x + (rnd() - 0.5) * 30, m.y + 5, m.type.col[1], 1);
          if (m.rise > 0.8 && g.onScreen(m.x, m.y)) g.shake = Math.max(g.shake, 1 + (WB_OMEN - m.rise) * 0.7);
          if (m.rise > 0.8 && m.rise - dt <= 0.8) this.wb.arrive(m);
        } else if (this.wartet(m)) { // er rumort im Boden, bis man wirklich hinschaut
          if (this.gesehen(m)) m.blick = (m.blick ?? 0) + dt;
          if (Math.random() < dt * 4) g.chips(m.x + (Math.random() - 0.5) * 24, m.y + 5, m.type.col[1], 1);
          continue;
        } else if (m.warden) {
          if (rnd() < dt * 14) g.chips(m.x + (rnd() - 0.5) * 28, m.y + 4, m.type.col[1], 1);
          if (m.rise > 1.2 && g.onScreen(m.x, m.y)) g.shake = Math.max(g.shake, 1.5 + (WARDEN_INTRO - m.rise) * 1.2);
          if (m.rise > 1.2 && m.rise - dt <= 1.2) this.wardenArrive(m);
        } else if (m.boss) {
          // Runde 40: Boss-Vorzeichen: Beben, Steinchen springen, dann bricht er heraus
          if (!g.headless && rnd() < dt * 10) g.chips(m.x + (rnd() - 0.5) * 24, m.y + 5, m.type.col[1], 1);
          if (m.rise > 0.6 && g.onScreen(m.x, m.y)) g.shake = Math.max(g.shake, 0.8 + (BOSS_OMEN - m.rise) * 0.6);
          if (m.rise > 0.6 && m.rise - dt <= 0.6) this.bossArrive(m);
        }
        m.rise -= dt;
        continue;
      }
      if (m.kb) m.kb *= Math.max(0, 1 - dt * 10);
      if ((m.tunnel ?? -1) >= 0) { this.tunnelStep(m, dt); continue; }
      if (m.dying >= 0) { m.dying += dt; continue; }
      if (m.burrow >= 0) { m.burrow += dt; if (rnd() < dt * 10) g.chips(m.x, m.y + 4, m.type.col[1], 1); continue; }
      if (!walkable(f, m.cell)) { m.burrow = 0; continue; }
      m.cd -= dt;
      if (!(SLIM && m.boss && !m.welt && !g.headless && !this.gesehen(m))) m.life -= dt; // schaut niemand hin, bleibt er
      if (m.life <= 0) {
        m.burrow = 0;
        if (m.welt) { this.wb.leave(m); continue; }
        g.float(m.x, m.y - 12, m.boss ? 'Der Boss zieht weiter ...' : 'gähn ... buddelt sich ein', '#c8c0e0', m.boss ? 8 : 6);
        continue;
      }
      if (m.stun > 0) { m.stun -= dt; continue; }
      if (m.welt) {
        if (this.wb.step(m, dt)) continue;
        this.move(m, dt);
        this.scare(m);
        continue;
      }
      if (m.boss && !m.warden && this.bossPattern(m, dt)) continue;
      if (this.quirk(m, dt)) continue;
      this.move(m, dt);
      this.scare(m);
      if (!g.headless) this.trailStep(m, dt);
      if (m.warden) {
        m.roarT = (m.roarT ?? 0) - dt;
        if (m.roarT <= 0) { m.roarT = WARDEN_ROAR[0] + rnd() * (WARDEN_ROAR[1] - WARDEN_ROAR[0]); this.roar(m); }
      }
    }
    this.list = this.list.filter(m => m.dying < 0.6 && m.burrow < 1.2);
    // Geistchen schweben zum Friedhof
    for (const s of this.souls) s.t += dt;
    this.souls = this.souls.filter(s => s.t < s.dur && s.k.mode === 'dead');
    if (!g.headless) this.fx.update(dt);
    for (const d of this.drops) { d.life -= dt; d.vy += 220 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    this.drops = this.drops.filter(d => d.life > 0);
  }

  // ---------------- Runde 40: Eigenarten ----------------
  /** Eigenart je Art. true = dieser Schritt ist damit erledigt (z. B. unter der Erde). */
  private quirk(m: Monster, dt: number): boolean {
    const q = quirkOf(m.type.id);
    if (m.shellT) m.shellT = Math.max(0, m.shellT - dt);
    if (m.dashT) m.dashT = Math.max(0, m.dashT - dt);
    m.qT = (m.qT ?? 0) - dt;
    if (q === 'dash') {
      if (m.chasing && m.qT <= 0) {
        m.qT = DASH_EVERY * (0.8 + rnd() * 0.4);
        m.dashT = DASH_TIME;
        if (!this.g.headless) { this.g.chips(m.x, m.y + 5, '#6a5a7a', 4); if (this.g.onScreen(m.x, m.y)) wsfx('pip', 0.8); }
      }
      if (!this.g.headless && (m.dashT ?? 0) > 0 && rnd() < dt * 20) this.fx.trail(m.x - m.dir * 4, m.y + 6, '#8a7a9a', undefined, 0.5, 2);
      return false;
    }
    if (q === 'tunnel' && !m.boss && !m.chasing && m.qT <= 0) {
      m.qT = span(rnd(), TUNNEL_EVERY);
      const to = this.tunnelTarget(m);
      if (to < 0) return false;
      m.tunnel = 0; m.tunTo = to;
      if (!this.g.headless) { this.g.chips(m.x, m.y + 4, m.type.col[1], 8); this.fx.crack(m.x, m.y + 6, 0.8, '200,150,110'); }
      return true;
    }
    return false;
  }

  /** Freie Zelle ein paar Schritte weiter (für den Tunnel), -1 = keine. */
  private tunnelTarget(m: Monster): number {
    const f = this.g.field, cx = f.x(m.cell), cy = f.y(m.cell);
    for (let n = 0; n < 12; n++) {
      const d = Math.round(span(rnd(), TUNNEL_DIST)), dx = Math.round((rnd() * 2 - 1) * d), dy = (d - Math.abs(dx)) * (rnd() < 0.5 ? -1 : 1);
      const j = f.at(cx + dx, cy + dy);
      if (j >= 0 && j !== m.cell && walkable(f, j) && !(this.g.fog?.hidden(j))) return j;
    }
    return -1;
  }

  /** Unter der Erde: erst einsinken, auf halber Zeit umziehen, dann auftauchen. */
  private tunnelStep(m: Monster, dt: number) {
    const before = m.tunnel!;
    m.tunnel = before + dt;
    if (before < TUNNEL_TIME / 2 && m.tunnel >= TUNNEL_TIME / 2 && m.tunTo !== undefined && walkable(this.g.field, m.tunTo)) {
      const [x, y] = this.g.field.center(m.tunTo);
      m.x = x; m.y = y; m.cell = m.next = m.tunTo;
      if (!this.g.headless) { this.g.chips(x, y + 4, m.type.col[1], 8); this.fx.crack(x, y + 6, 0.7, '200,150,110'); }
    }
    if (m.tunnel >= TUNNEL_TIME) { m.tunnel = -1; m.cd = Math.max(m.cd, 0.8); }
  }

  /** Spur am Boden (hüpfen = Glibber, Spur = Glut). Nur Optik. */
  private trailStep(m: Monster, dt: number) {
    const q = quirkOf(m.type.id);
    if (q !== 'hop' && q !== 'trail') return;
    m.trailT = (m.trailT ?? 0) - dt;
    if (m.trailT > 0 || !this.g.inView(m.x, m.y, 30)) return;
    m.trailT = q === 'hop' ? 0.3 : 0.18;
    const big = m.boss ? 2 : 1;
    if (q === 'hop') this.fx.trail(m.x, m.y + 6, m.type.col[0], undefined, 2.2, 3 * big);
    else this.fx.trail(m.x, m.y + 6, m.type.col[0], m.type.glow || '255,130,60', 2.8, 3 * big);
  }

  // ---------------- Runde 40: Boss-Muster ----------------
  /** Stampfer mit Vorwarnung und Steinchen-Hagel, wenn er taumelt. true = steht gerade (Vorwarnung). */
  private bossPattern(m: Monster, dt: number): boolean {
    const g = this.g;
    if (m.phase === 'reel') this.rally(m, dt);
    if ((m.warnT ?? -1) >= 0) {
      m.warnT! -= dt;
      if (!g.headless && rnd() < dt * 8) g.chips(m.x + (rnd() - 0.5) * 10, m.y + 5, m.type.col[1], 1);
      if (m.warnT! < 0) this.stomp(m);
      return true;
    }
    m.stompT = (m.stompT ?? 0) - dt * (m.phase === 'rage' ? 1 / RAGE_STOMP : 1);
    if (m.stompT <= 0 && m.phase !== 'reel') {
      m.stompT = span(rnd(), STOMP_EVERY);
      m.warnT = STOMP_WARN;
      m.atk = STOMP_WARN; // holt aus
      if (!g.headless) {
        this.fx.warn(m.x, m.y + 6, STOMP_R * BLOCK, STOMP_WARN, m.phase === 'rage' ? '#ff6a5a' : '#ff9a6a');
        if (g.onScreen(m.x, m.y) && rnd() < 0.5) g.float(m.x, m.y - 34, ['Hmmmpf ...', 'Holt aus ...', 'Grrr ...'][Math.floor(rnd() * 3)], '#ffb090', 7);
      }
      return true;
    }
    return false;
  }

  /** Stampfer: Krümel im Kreis rennen weg (keiner kommt ins Grab), Jäger hüpfen kurz zurück. */
  private stomp(m: Monster) {
    const g = this.g, r = STOMP_R * BLOCK;
    m.warnT = -1;
    m.atk = ATTACK_ANIM;
    if (!g.headless) {
      g.chips(m.x, m.y + 4, m.type.col[1], 16);
      g.ring(m.x, m.y + 4, m.type.col[0], r);
      g.boom(m.x, m.y + 4, 10, 0.4);
      if (g.onScreen(m.x, m.y)) { g.shake = Math.max(g.shake, 3); sfx('heartbeat', 0.5); }
      g.float(m.x, m.y - 34, m.phase === 'rage' ? 'RUMMS!!' : 'RUMMS!', '#ffb090', 9);
    }
    for (const k of g.krumel) {
      if (k.mode !== 'work' || k.kind === 'geist' || Math.abs(k.x - m.x) > r || Math.abs(k.y - m.y) > r) continue;
      if (k.kind === 'jaeger') { k.x += (k.x >= m.x ? 1 : -1) * 5; if (!g.headless) g.float(k.x, k.y - 12, 'Hopp!', '#ffd0a0', 6); continue; }
      this.flee(k, m);
    }
  }

  /** Taumelnder Boss: Krümel in der Nähe werfen Steinchen (sie graben dabei weiter). */
  private rally(m: Monster, dt: number) {
    const g = this.g;
    m.rallyT = (m.rallyT ?? 0) - dt;
    if (m.rallyT > 0) return;
    m.rallyT = RALLY_EVERY * (0.85 + rnd() * 0.3);
    const r = RALLY_R * BLOCK;
    let n = 0;
    for (const k of g.krumel) {
      if (n >= RALLY_MAX || m.dying >= 0) break;
      if (k.mode !== 'work' || k.kind === 'jaeger' || k.kind === 'geist' || Math.abs(k.x - m.x) > r || Math.abs(k.y - m.y) > r) continue;
      n++;
      this.damage(m, g.power(k) * RALLY_DMG, k);
      if (!g.headless) {
        this.fx.pebble(k.x, k.y - 8, m.x + (rnd() - 0.5) * 10, m.y - 6);
        k.toss = Math.max(k.toss ?? 0, 0.3);
        if (rnd() < 0.15) g.float(k.x, k.y - 14, ['Wirf!', 'Hier!', 'Für das Dorf!', 'Treffer!'][Math.floor(rnd() * 4)], '#ffe0a0', 6);
      }
    }
  }

  /** Läuft von Zelle zu Zelle durch offene Gänge; sieht es einen Krümel, schleicht es hinterher. */
  private move(m: Monster, dt: number) {
    const f = this.g.field;
    const [tx, ty] = f.center(m.next);
    const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
    const v = m.type.speed * BLOCK * (m.chasing ? 1.25 : 1) * (m.boss ? 0.7 * phaseSpeed(m.phase || 'calm') : 1) * ((m.dashT ?? 0) > 0 ? DASH_MULT : 1) * dt;
    if (d > v) {
      m.x += (dx / d) * v; m.y += (dy / d) * v;
      if (Math.abs(dx) > 0.5) m.dir = dx > 0 ? 1 : -1;
      return;
    }
    m.x = tx; m.y = ty; m.cell = m.next;
    // nächste Zelle wählen
    const prey = this.nearestKrumel(m);
    m.chasing = !!prey;
    const cx = f.x(m.cell), cy = f.y(m.cell);
    let best = -1, bs = Infinity;
    for (const [ox, oy] of DIRS) {
      const j = f.at(cx + ox, cy + oy);
      if (!walkable(f, j)) continue;
      let sc = rnd() * 3;
      if (prey) { const [px, py] = f.center(j); sc += Math.hypot(px - prey.x, py - prey.y) / BLOCK * 4; }
      if (oy === -1 && !m.type.fly) sc += 1.5; // lieber am Boden bleiben
      if (sc < bs) { bs = sc; best = j; }
    }
    if (best >= 0) m.next = best;
  }

  private nearestKrumel(m: Monster): Krumel | null {
    let best: Krumel | null = null, bd = CHASE_R * BLOCK;
    for (const k of this.g.krumel) {
      if (k.mode !== 'work' || k.kind === 'geist' || k.y < 0) continue;
      const d = Math.hypot(k.x - m.x, k.y - m.y);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  /** Berührt das Monster einen Krümel: schubsen (mutig), wegrennen oder ab auf den Friedhof. */
  private scare(m: Monster) {
    if (m.cd > 0) return;
    const g = this.g, ms = g.st.monster;
    for (const k of g.krumel) {
      if ((k.mode !== 'work' && k.mode !== 'flee') || k.kind === 'geist') continue;
      if (Math.abs(k.x - m.x) > 10 || Math.abs(k.y - m.y) > 10) continue;
      m.cd = 2.2;
      m.atk = ATTACK_ANIM;
      if (k.kind === 'jaeger') {
        // Jäger stecken einen Treffer meist weg (Bosse erschrecken nur)
        if (!m.boss && rnd() < deathChance(ms.angel, true, this.deadShare())) { this.kill(k, m); return; }
        k.x -= m.dir * -6;
        g.float(k.x, k.y - 12, 'Bonk!', '#ffd0a0', 6);
        return;
      }
      const brave = ms.brave + (k.trait === 'mutig' ? 0.25 : 0);
      if (rnd() < brave) {
        this.damage(m, m.maxHp * (m.boss ? 0.04 : 0.25), k);
        m.stun = 1.2;
        g.float(k.x, k.y - 12, 'Schubs!', '#ffe9a0', 7);
        g.ring(m.x, m.y, '#ffe9a0', 12);
        k.party = 0.8;
        return;
      }
      if (!m.boss && rnd() < deathChance(0, false, this.deadShare())) {
        if (rnd() < ms.angel) {
          g.float(k.x, k.y - 18, 'Schutzengel!', '#fff4c0', 8);
          g.sparkle(k.x, k.y - 8, 10);
          this.flee(k, m);
        } else this.kill(k, m);
        return;
      }
      this.flee(k, m);
      // Nachbarn erschrecken mit
      for (const o of g.krumel) {
        if (o === k || o.mode !== 'work' || o.kind === 'jaeger' || o.kind === 'geist') continue;
        if (Math.abs(o.x - m.x) < BLOCK * 2 && Math.abs(o.y - m.y) < BLOCK * 2) this.flee(o, m);
      }
      return;
    }
  }

  private deadShare() {
    const g = this.g;
    let dead = 0, all = 0;
    for (const k of g.krumel) { all += k.weight; if (k.mode === 'dead') dead += k.weight; }
    return all ? dead / all : 0;
  }

  // ---------------- Krümel: Flucht, Grab, Jagd ----------------
  /** Rennt weg: Weg durch offene Gänge zu einer Stelle weit genug vom Monster (oder hoch zum Schacht). */
  flee(k: Krumel, m: Monster) {
    const g = this.g, f = g.field;
    const mx = f.x(m.cell), my = f.y(m.cell);
    const path = this.bfs(k, (ex, ey) => ey === 0 || Math.abs(ex - mx) + Math.abs(ey - 1 - my) >= SAFE_DIST);
    k.mining = false; k.target = -1; k.hits = 0;
    if (!path) { k.x += (k.x - m.x >= 0 ? 1 : -1) * 6; k.retryT = 0; return; }
    k.mode = 'flee';
    k.path = path; k.pi = 0;
    k.idle = '';
    if (rnd() < 0.7) g.float(k.x, k.y - 12, ['Iiieh!', 'Hilfe!', 'Lauf!', '!!'][Math.floor(rnd() * 4)], '#ffd0d0', 6);
    if (g.onScreen(k.x, k.y)) wsfx('pip', 1.9);
  }

  /** Ab auf den Friedhof: ein Geistchen schwebt hin, nach einer Weile steigt der Krümel wieder aus dem Grab. */
  kill(k: Krumel, m: Monster | null) {
    const g = this.g;
    const x0 = k.x, y0 = k.y;
    k.mode = 'dead';
    k.deadT = g.st.monster.graveTime * (0.85 + rnd() * 0.3);
    k.mining = false; k.target = -1; k.path = []; k.pi = 0; k.rest = 0; k.frenzy = 0; k.spin = 0; k.idle = '';
    if (k.house >= 0 && g.houses[k.house]) g.houses[k.house].used--;
    k.house = -1;
    const log = g.s.monster;
    const first = !log.deaths;
    log.deaths++;
    g.float(x0, y0 - 12, 'Autsch!', '#ffb0b0', 8);
    g.flash(x0, y0, '#ffd0d0', 8);
    if (m) m.cd = 3;
    const [gx, gy] = this.gravePos(k);
    k.x = gx; k.y = gy; k.vx = 0; k.vy = 0;
    this.souls.push({ k, x: x0, y: y0, x0, y0, t: 0, dur: 2.6 });
    if (first) g.banner = { text: 'Ein Krümel liegt auf dem Friedhof', sub: `keine Sorge: in ${fmt(k.deadT)} s steigt er wieder aus dem Grab${isUnlocked(g.s, 'dorf') ? ' · Friedhof-Upgrades im Dorf' : ''}`, life: 5, color: '#d8c8ff' };
  }

  private revive(k: Krumel) {
    const g = this.g, st = g.st, ms = st.monster;
    k.mode = 'work';
    k.deadT = 0;
    k.retryT = 0; k.target = -1; k.path = []; k.idle = '';
    k.energy = (60 + rnd() * 40) * st.energyMult;
    k.rested = 30;
    if (ms.reviveFrenzy > 0) k.frenzy = ms.reviveFrenzy;
    g.s.monster.revived++;
    g.chips(k.x, k.y, '#6a4a3a', 10);
    g.sparkle(k.x, k.y - 6, 10);
    g.float(k.x, k.y - 14, ['Wieder da!', 'Ausgeschlafen!', 'Huch, frische Luft!'][Math.floor(rnd() * 3)], '#e0d0ff', 7);
    if (ms.flowerSec > 0 && g.s.oreRate > 0) {
      const v = g.s.oreRate * ms.flowerSec;
      g.addOre(v, k.x, k.y, true);
      g.float(k.x, k.y - 24, '+' + oreTxt(v), '#ffd166', 7);
    }
    if (g.onScreen(k.x, k.y)) sfx('relic', 1.3);
  }

  /** Übernimmt einen Krümel in Grab, Flucht oder Jagd. true = erledigt, das normale Verhalten fällt aus. */
  updateKrumel(k: Krumel, sp: number, dt: number): boolean {
    const g = this.g;
    if (k.mode === 'dead') {
      k.deadT = (k.deadT ?? 0) - dt;
      const [gx, gy] = this.gravePos(k);
      k.x = gx; k.y = gy;
      if (k.deadT <= 0) this.revive(k);
      return true;
    }
    if (k.mode === 'flee') {
      const gx = k.path[k.pi * 2], gy = k.path[k.pi * 2 + 1];
      if (gx === undefined) { k.mode = 'work'; k.retryT = 0; k.target = -1; k.path = []; return true; }
      g.walk(k, gx, gy, sp * 1.7 * g.kindSpeed(k), dt);
      if (Math.hypot(gx - k.x, gy - k.y) < 3) k.pi++;
      return true;
    }
    if (k.kind === 'jaeger' && k.mode === 'work' && k.rest <= 0) return this.hunt(k, sp, dt);
    return false;
  }

  /** Jäger: läuft zum nächsten erreichbaren Monster und haut mit dem Holzschwert drauf. */
  private hunt(k: Krumel, sp: number, dt: number): boolean {
    const g = this.g, f = g.field;
    const prey: Target[] = this.awake().filter(m => m.rise <= 0 && (m.tunnel ?? -1) < 0).map(m => ({ x: m.x, y: m.y, cell: m.cell, m }));
    for (const n of this.nests) if (n.active && n.dying < 0) prey.push({ x: n.x, y: n.y, cell: n.cell, n });
    k.hunt = (k.hunt ?? 0) - dt;
    if (!prey.length || f.appear < 1) {
      if (k.huntOn) { k.huntOn = false; k.path = []; k.target = -1; k.retryT = 0; }
      return false;
    }
    // nah genug: zuschlagen
    let near: Target | null = null;
    for (const m of prey) if (Math.abs(m.x - k.x) < 13 && Math.abs(m.y - k.y) < 13) { near = m; break; }
    if (near) {
      if (!k.huntOn) { k.huntOn = true; k.path = []; }
      k.mining = false; k.target = -1;
      k.vx = near.x < k.x ? -0.5 : 0.5; k.vy = 0; // zum Monster schauen
      k.bite = Math.max(0, k.bite - dt);
      if (k.hunt <= 0) {
        k.hunt = 0.7 * (0.85 + rnd() * 0.3);
        k.bite = 0.4; // Schwert-Animation
        const dmg = g.power(k) * g.st.monster.swordMult;
        if (!g.headless) { this.fx.slash(k.x, k.y, near.x < k.x ? -1 : 1); this.fx.hit(near.x, near.y - 4, near.m ? near.m.type.col[2] : '#ffb09a', 4); }
        if (near.m) { this.damage(near.m, dmg, k); near.m.stun = Math.max(near.m.stun, 0.25); } else if (near.n) this.damageNest(near.n, dmg, k);
        if (rnd() < 0.35) g.float(near.x, near.y - 12, ['Zack!', 'Hah!', 'Pock!'][Math.floor(rnd() * 3)], '#ffe0a0', 6);
      }
      return true;
    }
    if (k.hunt <= 0 || (k.huntOn && k.pi * 2 >= k.path.length)) {
      k.hunt = k.huntOn ? 1 : 2.5;
      const cells = new Set(prey.map(m => m.cell));
      const path = this.bfs(k, (ex, ey) => ey > 0 && cells.has((ey - 1) * f.cols + ex));
      if (!path) {
        // kein Monster erreichbar: weitergraben
        if (k.huntOn) { k.huntOn = false; k.path = []; k.target = -1; k.retryT = 0; }
        k.hunt = 2.5;
        return false;
      }
      if (!k.huntOn && rnd() < 0.4) g.float(k.x, k.y - 14, 'Ich komme!', '#ffb09a', 6);
      k.huntOn = true;
      k.mining = false; k.target = -1;
      k.path = path; k.pi = 0;
      k.hunt = 1;
    }
    if (!k.huntOn) return false;
    const gx = k.path[k.pi * 2], gy = k.path[k.pi * 2 + 1];
    if (gx === undefined) { k.hunt = 0; return true; }
    g.walk(k, gx, gy, sp * 1.25 * g.kindSpeed(k), dt);
    if (Math.hypot(gx - k.x, gy - k.y) < 3) k.pi++;
    return true;
  }

  /** raw = Schaden ohne Welt-Boss-Faktor (Klick rechnet selbst) */
  damage(m: Monster, dmg: number, by: Krumel | null, raw = false) {
    const g = this.g;
    if (m.dying >= 0 || (m.tunnel ?? -1) >= 0 || (m.welt && m.rise > 0)) return;
    if (m.welt && !raw) dmg *= wbDmgMult(this.wb.weak(m));
    // Runde 40: Panzer: ab und zu prallt ein Krümel-Treffer ab (Klicks und Fallen nie)
    if (by && quirkOf(m.type.id) === 'shell' && !(m.shellT! > 0)) {
      m.shellT = SHELL_EVERY;
      if (!g.headless) {
        g.float(m.x, m.y - 16, 'Klonk!', '#c8e8ff', 7);
        this.fx.hit(m.x + (by.x < m.x ? -5 : 5), m.y - 4, '#e0f4ff', 6);
        if (g.onScreen(m.x, m.y)) wsfx('pip', 0.6);
      }
      return;
    }
    m.hp -= dmg;
    m.hurt = 1;
    g.chips(m.x, m.y, m.type.col[0], 3);
    if (by && !g.headless) m.kb = (m.x >= by.x ? 1 : -1) * (m.boss ? 1.5 : 3);
    if (m.hp <= 0) { this.defeat(m, by); return; }
    if (m.boss && !m.warden && !m.welt) {
      const ph = bossPhase(m.hp / m.maxHp);
      if (ph !== (m.phase || 'calm')) {
        m.phase = ph;
        const name = BOSS_NAME[m.type.id] || m.type.name;
        if (ph === 'rage') {
          m.stompT = Math.min(m.stompT ?? 0, 2);
          g.float(m.x, m.y - 36, 'wird wütend!', '#ff7a6a', 9);
          if (!g.headless) this.fx.hit(m.x, m.y - 8, '#ff7a6a', 12);
          if (g.onScreen(m.x, m.y)) { g.shake = Math.max(g.shake, 3); sfx('heartbeat', 0.6); }
          g.rewards.toast({ text: `${name} wird wütend!`, sub: 'Halbes Leben geschafft. Jetzt stampft er öfter.', life: 4, color: '#ff7a6a', icon: 'monster' });
        } else if (ph === 'reel') {
          m.warnT = -1; m.atk = 0;
          g.float(m.x, m.y - 36, 'taumelt!', '#ffe08a', 9);
          g.sparkle(m.x, m.y - 16, 12);
          g.rewards.toast({ text: `${name} taumelt!`, sub: 'Fast geschafft: alle Krümel in der Nähe werfen jetzt Steinchen mit!', life: 4, color: '#ffe08a', icon: 'monster' });
          for (const k of g.krumel) if (k.mode === 'work' && k.kind !== 'geist' && Math.abs(k.x - m.x) < RALLY_R * BLOCK && Math.abs(k.y - m.y) < RALLY_R * BLOCK) k.party = Math.max(k.party ?? 0, 0.6);
        }
      }
    }
  }

  /** Monster besiegt: Glibber, Kopfgeld, Konfetti, Jubel. */
  private defeat(m: Monster, by: Krumel | null) {
    const g = this.g, ms = g.st.monster, s = g.s;
    m.dying = 0;
    if ((g.st.boon?.monster ?? 1) > 1) g.boonCount('monster', 1); // Runde 46: Monster-Lauf zählt mit
    if (m.welt) { this.wb.defeat(m, by); return; }
    if (m.boss) { this.defeatBoss(m, by); return; }
    const n = Math.round((m.type.glibber + ms.glibberBonus) * (g.st.boon?.loot ?? 1));
    s.mats.glibber = (s.mats.glibber || 0) + n;
    s.monster.kills++;
    g.float(m.x, m.y - 14, `+${n} Glibber`, '#9af07a', 9);
    for (let i = 0; i < Math.min(8, n + 2); i++) this.drops.push({ x: m.x, y: m.y, vx: (rnd() - 0.5) * 90, vy: -70 - rnd() * 70, life: 0.9 + rnd() * 0.4 });
    g.confetti(m.x, m.y, 18);
    g.sparkle(m.x, m.y, 10);
    g.ring(m.x, m.y, '#9af07a', 22);
    g.shake = Math.max(g.shake, 2);
    if (ms.bountySec > 0 && s.oreRate > 0) {
      const v = s.oreRate * ms.bountySec;
      g.addOre(v, m.x, m.y, true);
      g.float(m.x, m.y - 26, 'Kopfgeld +' + fmt(v), '#ffd166', 8);
    }
    if (by) by.party = 1.4;
    for (const k of g.krumel) if (k.mode === 'work' && Math.abs(k.x - m.x) < BLOCK * 4 && Math.abs(k.y - m.y) < BLOCK * 4) k.party = 1;
    if (!s.monster.kills || s.monster.kills === 1) g.banner = { text: 'Monster besiegt!', sub: 'Glibber gesammelt · daraus lassen sich später Trampoline bauen', life: 3.5, color: '#9af07a' };
    if (g.onScreen(m.x, m.y)) sfx('win', 1.1);
  }

  /** Klick auf ein Monster: kräftiger Stups. */
  click(x: number, y: number): boolean {
    for (const m of this.awake()) {
      if (m.welt && m.rise <= 0 && Math.abs(m.x - x) < 20 && y > m.y - 36 && y < m.y + 9) {
        // Runde 50: Welt-Boss: in der Schwäche trifft ein Klick kräftig, sonst nur ein bisschen
        const weak = this.wb.weak(m);
        this.damage(m, m.maxHp * (weak ? WB_CLICK_WEAK : WB_CLICK), null, true);
        this.g.ring(m.x, m.y - 8, weak ? '#ffe08a' : '#e0d8f0', weak ? 22 : 14);
        this.g.float(m.x, m.y - 30, weak ? 'Volltreffer!' : 'Stups!', weak ? '#ffe08a' : '#e0d8f0', weak ? 9 : 7);
        if (weak) this.fx.hit(m.x, m.y - 10, '#ffe08a', 8);
        this.g.shake = Math.max(this.g.shake, weak ? 3 : 1);
        return true;
      }
      if (m.rise > 0 || Math.abs(m.x - x) > 11 || Math.abs(m.y - y) > 11) continue;
      this.damage(m, m.maxHp * (m.boss ? 0.04 : 0.3), null);
      m.stun = Math.max(m.stun, 0.6);
      this.g.ring(m.x, m.y, '#ffe9c0', 14);
      this.g.float(m.x, m.y - 12, 'Stups!', '#ffe9c0', 7);
      this.g.shake = Math.max(this.g.shake, 2);
      return true;
    }
    for (const n of this.nests) {
      if (n.dying >= 0 || Math.abs(n.x - x) > 12 || Math.abs(n.y - y) > 10) continue;
      this.damageNest(n, n.maxHp * 0.15, null);
      n.active = true;
      this.g.float(n.x, n.y - 12, 'Stups!', '#ffffff', 7);
      return true;
    }
    return false;
  }

  // ---------------- Runde 6: Boss-Beute ----------------
  /** Boss besiegt: viel Glibber, Erz, ein Pack, ein Tresor-Schlüssel, Tierfutter und ab 70 m ein goldener Käfig. */
  private defeatBoss(m: Monster, by: Krumel | null) {
    const g = this.g, ms = g.st.monster, s = g.s, f = g.field;
    const lm = ms.lootMult;
    const depth = f.depth(m.cell);
    const w = m.warden;
    const n = Math.round((bossGlibber(m.type) + ms.glibberBonus) * lm * (w ? 1.5 : 1));
    s.mats.glibber = (s.mats.glibber || 0) + n;
    s.monster.kills++;
    s.monster.bosses++;
    for (let i = 0; i < 14; i++) this.drops.push({ x: m.x, y: m.y, vx: (rnd() - 0.5) * 160, vy: -90 - rnd() * 110, life: 1 + rnd() * 0.6 });
    const loot: string[] = [`+${n} Glibber`];
    if (s.oreRate > 0) {
      const v = s.oreRate * BOSS_ORE_SEC * lm * (w ? WARDEN_ORE : 1);
      g.addOre(v, m.x, m.y, true);
      loot.push(`+${oreTxt(v)}`);
      g.float(m.x, m.y - 34, '+' + oreTxt(v), '#ffd166', 10);
    }
    s.packs += 1; g.emitPack(); loot.push('1 Pack');
    if (!SLIM) { s.gamble.keys = (s.gamble.keys || 0) + 1; loot.push('1 Tresor-Schlüssel'); } // schlank: keine Tresore
    if (g.zoo.feedable()) { g.zoo.addFood(3, m.x, m.y); loot.push('3 Tierfutter'); }
    if (depth >= ZOO_DEPTH && kaefigeDa(s)) { g.zoo.spawnCage(m.x, m.y - 4, depth, true, w?.animal); loot.push('ein goldener Käfig'); }
    // Runde 40: Boss-Abzeichen je Art (erstes Mal = dauerhaft mehr Jäger-Schaden und Beute)
    const bd = s.monster.badges || (s.monster.badges = {});
    const newBadge = !bd[m.type.id];
    bd[m.type.id] = (bd[m.type.id] || 0) + 1;
    const nb = badgeCount(bd);
    if (newBadge) loot.push(`Boss-Abzeichen ${nb}/${BADGE_MAX} (Jäger +${Math.round((badgeHunt(nb) - 1) * 100)} %)`);
    if (!g.headless) {
      // Sieges-Jubel: Krümel in der Nähe rufen, Funken in Boss-Farbe
      let said = 0;
      for (const k of g.krumel) {
        if (said >= 4 || k.mode !== 'work' || Math.abs(k.x - m.x) > BLOCK * 7 || Math.abs(k.y - m.y) > BLOCK * 7) continue;
        g.float(k.x, k.y - 14 - said * 2, ['Geschafft!', 'Juhu!', 'Sieg!', 'Hurra!'][said], '#ffe9a0', 7);
        said++;
      }
      this.fx.hit(m.x, m.y - 8, m.type.col[0], 14);
      this.fx.hit(m.x, m.y - 8, '#ffd166', 10);
    }
    let firstWarden = false;
    if (w) {
      const wl = s.monster.wardens || (s.monster.wardens = {});
      firstWarden = !wl[m.type.id];
      wl[m.type.id] = (wl[m.type.id] || 0) + 1;
      g.ring(m.x, m.y, w.color, 110);
      g.sparkle(m.x, m.y - 12, 40);
    }
    g.float(m.x, m.y - 22, `+${n} Glibber`, '#9af07a', 10);
    g.confetti(m.x, m.y, 70);
    g.sparkle(m.x, m.y, 30);
    if (!g.wucht.schlag(m.x, m.y, '#ffd166', 2)) g.ring(m.x, m.y, '#ffd166', 50);
    g.boom(m.x, m.y, 30, 1);
    g.shake = Math.max(g.shake, 7);
    if (by) by.party = 2.5;
    for (const k of g.krumel) if (k.mode === 'work' && Math.abs(k.x - m.x) < BLOCK * 8 && Math.abs(k.y - m.y) < BLOCK * 8) k.party = 2;
    // Runde 8: der Bosstöter (oder der nächste Krümel, wenn eine Falle/ein Klick es war) kommt in die Ruhmeshalle
    let hero = by;
    if (!hero) {
      let bd = (BLOCK * 6) ** 2;
      for (const k of g.krumel) { const d = (k.x - m.x) ** 2 + (k.y - m.y) ** 2; if (k.mode !== 'dead' && d < bd) { bd = d; hero = k; } }
    }
    const bossName = BOSS_NAME[m.type.id] || m.type.name;
    const heroName = hero ? g.nameOf(hero) : '';
    if (hero && addFame(s, hero.kind, g.rewards.data(hero).slot, 'boss', g.rewards.level(hero))) g.rewards.fameToast(heroName, 'boss');
    noteMoment(s, 'boss', heroName ? `${heroName} besiegte ${bossName}` : `${bossName} besiegt`, 60, '#ffd166');
    if (w) g.banner = { text: `WÄCHTER BESIEGT: ${bossName}!`, sub: (firstWarden ? `Zum ersten Mal! ${w.title} ist bezwungen · ` : '') + (heroName ? `Held: ${heroName} · ` : '') + loot.join(' · '), life: 6, color: w.color };
    else g.banner = { text: `BOSS BESIEGT: ${bossName}!`, sub: (heroName ? `Held: ${heroName} · ` : '') + loot.join(' · '), life: 5, color: '#ffd166' };
    sfx('legendary');
  }

  // ---------------- Runde 6: Nester ----------------
  /** Neues Feld: Nester auf Höhlenböden (offene Zelle mit festem Block darunter). */
  private seedNests(f: Field) {
    const depth = f.depth0 + f.rows / 2;
    const want0 = nestsPerField(depth);
    let want = Math.floor(want0) + (rnd() < want0 - Math.floor(want0) ? 1 : 0);
    if (!want) return;
    const cand: number[] = [];
    for (let i = 0; i < f.hp.length; i++) {
      if (!f.isOpen(i) || f.y(i) < 3 || f.depth(i) < NEST_DEPTH) continue;
      const below = f.at(f.x(i), f.y(i) + 1);
      if (below < 0 || f.isOpen(below) || f.special[i] === 'tree') continue;
      cand.push(i);
    }
    while (want-- > 0 && cand.length) {
      const i = cand.splice(Math.floor(rnd() * cand.length), 1)[0];
      if (this.nests.some(n => Math.abs(f.x(n.cell) - f.x(i)) + Math.abs(f.y(n.cell) - f.y(i)) < 6)) continue;
      const [x, y] = f.center(i);
      const hp = this.baseHp() * NEST_HP * (1 + f.depth(i) / 120);
      const eggs = NEST_EGGS[0] + Math.floor(rnd() * (NEST_EGGS[1] - NEST_EGGS[0] + 1));
      this.nests.push({ cell: i, x, y: y + BLOCK / 2 - 1, hp, maxHp: hp, eggs, next: 6, active: false, hurt: 0, dying: -1, t: rnd() * 5 });
    }
  }

  private updateNests(dt: number) {
    if (!this.nests.length) return;
    const g = this.g, f = g.field;
    for (const n of this.nests) {
      n.t += dt;
      n.hurt = Math.max(0, n.hurt - dt * 3);
      if (n.dying >= 0) { n.dying += dt; continue; }
      if (!n.active) {
        // wacht auf, sobald ein Krümel in der Nähe gräbt
        for (const k of g.krumel) {
          if (k.mode !== 'work' || k.y < 0) continue;
          if (Math.abs(k.x - n.x) < BLOCK * 6 && Math.abs(k.y - n.y) < BLOCK * 5) { n.active = true; break; }
        }
        if (!n.active) continue;
        g.float(n.x, n.y - 14, 'Ein Monster-Nest!', '#ffb09a', 8);
        g.ring(n.x, n.y - 4, '#ffb09a', 20);
        if (!g.s.monster.nests && !this.nests.some(o => o !== n && o.active)) g.rewards.toast({ text: 'Ein Monster-Nest in der Höhle!', sub: 'Daraus schlüpfen ein paar Monster. Jäger oder Klicks zerstören es: Glibber und Erz als Beute.', life: 7, color: '#ffb09a', icon: 'monster' });
        if (g.onScreen(n.x, n.y)) sfx('heartbeat', 1.1);
      }
      n.next -= dt;
      if (n.next > 0) continue;
      const depth = f.depth(n.cell);
      if (this.list.length >= maxMonsters(depth) + 1) { n.next = 5; continue; }
      const types = monstersAt(depth);
      if (!types.length) { n.next = 10; continue; }
      n.eggs--;
      n.next = NEST_EVERY[0] + rnd() * (NEST_EVERY[1] - NEST_EVERY[0]);
      n.hurt = 0.5;
      // das letzte Ei ist manchmal ein Boss
      const boss = n.eggs <= 0 && depth >= BOSS_DEPTH && !this.bossHere && rnd() < 0.25;
      this.spawn(types[Math.floor(rnd() * types.length)], n.cell, boss, true);
      if (n.eggs <= 0) {
        // leer geschlüpft: zerfällt von selbst, ein bisschen Glibber bleibt liegen
        n.dying = 0;
        const gl = Math.max(1, Math.round(NEST_GLIBBER / 3));
        g.s.mats.glibber = (g.s.mats.glibber || 0) + gl;
        g.float(n.x, n.y - 14, `leeres Nest · +${gl} Glibber`, '#9af07a', 7);
        g.chips(n.x, n.y, '#8a6a4a', 10);
      }
    }
    this.nests = this.nests.filter(n => n.dying < 1);
  }

  private damageNest(n: Nest, dmg: number, by: Krumel | null) {
    if (n.dying >= 0) return;
    const g = this.g;
    n.hp -= dmg;
    n.hurt = 1;
    g.chips(n.x, n.y - 3, '#8a6a4a', 3);
    if (n.hp > 0) return;
    // Nest zerstört: volle Beute
    const ms = g.st.monster, s = g.s;
    n.dying = 0;
    s.monster.nests++;
    const gl = Math.round((NEST_GLIBBER + ms.glibberBonus) * ms.lootMult);
    s.mats.glibber = (s.mats.glibber || 0) + gl;
    for (let i = 0; i < 9; i++) this.drops.push({ x: n.x, y: n.y - 4, vx: (rnd() - 0.5) * 110, vy: -80 - rnd() * 80, life: 0.9 + rnd() * 0.5 });
    let sub = `+${gl} Glibber`;
    if (s.oreRate > 0) {
      const v = s.oreRate * NEST_ORE_SEC * ms.lootMult;
      g.addOre(v, n.x, n.y, true);
      sub += ` · +${oreTxt(v)}`;
    }
    if (g.zoo.feedable()) { g.zoo.addFood(2, n.x, n.y); sub += ' · 2 Tierfutter'; }
    g.float(n.x, n.y - 16, 'NEST ZERSTÖRT!', '#ffd166', 9);
    g.float(n.x, n.y - 26, sub, '#9af07a', 7);
    g.confetti(n.x, n.y, 30);
    g.ring(n.x, n.y, '#9af07a', 30);
    g.shake = Math.max(g.shake, 3);
    if (by) by.party = 1.6;
    if (s.monster.nests === 1) g.banner = { text: 'Erstes Nest zerstört!', sub, life: 4, color: '#9af07a' };
    if (g.onScreen(n.x, n.y)) sfx('win', 0.9);
  }

  // ---------------- Runde 6: Fallen ----------------
  /** Krümel stellen Klebefallen auf (Holz + Glibber), vor Monster und Nester; Monster, die drüberlaufen, kleben fest. */
  private updateTraps(dt: number) {
    const g = this.g, f = g.field, ms = g.st.monster, s = g.s;
    for (const tr of this.traps) { tr.t += dt; tr.cd = Math.max(0, tr.cd - dt); tr.snap = Math.max(0, tr.snap - dt); }
    // zuschnappen
    if (this.traps.length) {
      for (const m of this.list) {
        if (m.rise > 0 || m.dying >= 0 || m.burrow >= 0 || m.stun > 0) continue;
        const flyHigh = m.type.fly && !m.boss;
        for (const tr of this.traps) {
          if (tr.uses <= 0 || tr.cd > 0 || flyHigh && rnd() < 0.5) continue;
          if (Math.abs(m.x - tr.x) > 5 || Math.abs(m.y - tr.y) > 6) continue;
          tr.uses--;
          tr.snap = 0.6;
          tr.cd = ms.trapStun + 1.5;
          m.stun = ms.trapStun * (m.boss ? 0.5 : 1);
          s.monster.trapped++;
          g.float(m.x, m.y - 14, ['Klebt!', 'Pitsch!', 'Erwischt!'][Math.floor(rnd() * 3)], '#9af07a', 8);
          g.chips(tr.x, tr.y, '#9af07a', 8);
          g.ring(tr.x, tr.y, '#9af07a', 14);
          if (s.monster.trapped === 1) g.banner = { text: 'Die erste Falle hat zugeschnappt!', sub: 'Monster kleben fest und verlieren Leben', life: 3.5, color: '#9af07a' };
          if (g.onScreen(tr.x, tr.y)) sfx('click', 0.7);
          this.damage(m, m.maxHp * ms.trapDmg * (m.boss ? 0.2 : 1), null);
          break;
        }
      }
      this.traps = this.traps.filter(tr => tr.uses > 0 || tr.snap > 0);
    }
    // aufstellen
    this.trapT -= dt;
    if (this.trapT > 0) return;
    this.trapT = 5 + rnd() * 4;
    if (this.traps.length >= ms.trapMax || f.appear < 1) return;
    if (freeMat(s, 'holz') - g.expedition.woodReserve() < TRAP_COST.holz || freeMat(s, 'glibber') < TRAP_COST.glibber) return; // Runde 36: Material der Spar-Ziele bleibt liegen
    const spots: number[] = [];
    for (const m of this.awake()) if (m.rise <= 0) spots.push(m.cell);
    for (const n of this.nests) if (n.active && n.dying < 0) spots.push(n.cell);
    if (!spots.length) return;
    const c0 = spots[Math.floor(rnd() * spots.length)];
    const x0 = f.x(c0), y0 = f.y(c0);
    const cand: number[] = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < 2 || d > 4) continue;
      const i = f.at(x0 + dx, y0 + dy);
      if (i < 0 || !walkable(f, i) || this.traps.some(t => t.cell === i)) continue;
      cand.push(i);
    }
    if (!cand.length) return;
    const cell = cand[Math.floor(rnd() * cand.length)];
    const [x, y] = f.center(cell);
    // ein Krümel in der Nähe baut sie
    let builder: Krumel | null = null, bd = BLOCK * 12;
    for (const k of g.krumel) {
      if (k.mode !== 'work' || k.y < 0) continue;
      const d = Math.hypot(k.x - x, k.y - y);
      if (d < bd) { bd = d; builder = k; }
    }
    if (!builder) return;
    s.mats.holz -= TRAP_COST.holz;
    s.mats.glibber -= TRAP_COST.glibber;
    this.traps.push({ cell, x, y: y + BLOCK / 2 - 2, uses: TRAP_USES, cd: 0, snap: 0, t: 0 });
    builder.party = 0.8;
    g.float(builder.x, builder.y - 12, 'Falle gestellt!', '#e0c090', 6);
    g.chips(x, y + 4, '#a0703a', 6);
    if (g.onScreen(x, y)) wsfx('pip', 1.2);
  }

  /** Helfer-Igel (Tiergarten): pikst das wache Monster, das (x, y) am nächsten ist. Zurück: wo, oder null. */
  poke(x: number, y: number): [number, number] | null {
    let best: Monster | null = null, bd = Infinity;
    for (const m of this.awake()) { const d = Math.hypot(m.x - x, m.y - y); if (m.rise <= 0 && d < bd) { bd = d; best = m; } }
    if (!best) return null;
    this.damage(best, best.maxHp * (best.boss ? 0.03 : 0.2), null);
    best.stun = Math.max(best.stun, 1);
    this.g.ring(best.x, best.y, '#ffd8b0', 12);
    return [best.x, best.y];
  }

  /** Strafe für die Wegsuche: Blöcke nahe einem wachen Monster meiden die Krümel. */
  danger(cx: number, cy: number): number {
    if (!this.list.length) return 0;
    const f = this.g.field;
    let p = 0;
    for (const m of this.list) {
      if (m.dying >= 0 || m.burrow >= 0) continue;
      const d = Math.abs(f.x(m.cell) - cx) + Math.abs(f.y(m.cell) - cy);
      if (d <= 3) p += 14 - d * 2;
    }
    return p;
  }

  /**
   * Breitensuche durch offene Zellen (Reihe 0 = Schachtboden/Kletterseile oben, darunter das Feld).
   * goal(ex, ey) prüft eine Zelle; zurück kommen Wegpunkte (x, y, x, y ...) oder null.
   */
  private bfs(k: Krumel, goal: (ex: number, ey: number) => boolean): number[] | null {
    const f = this.g.field, W = f.cols, H = f.rows + 1, N = W * H;
    if (this.prev.length < N) { this.prev = new Int32Array(N); this.dist = new Int32Array(N); this.queue = new Int32Array(N); }
    const prev = this.prev, dist = this.dist, q = this.queue;
    dist.fill(-1, 0, N);
    const open = (ex: number, ey: number) => (ey === 0 ? f.isEntry(ex) : walkable(f, (ey - 1) * W + ex));
    const out: number[] = [];
    if (!isFinite(k.x) || !isFinite(k.y)) return null;
    let sx = Math.max(0, Math.min(W - 1, Math.floor((k.x - f.left) / BLOCK)));
    let sy = k.y < 0 ? 0 : Math.min(H - 1, Math.floor(k.y / BLOCK) + 1);
    if (k.y < -BLOCK / 2) {
      // oben im Dorf: erst zum Schacht, dann hinunter
      const cx0 = (f.shaftX0 + f.shaftX1) / 2;
      sx = Math.max(0, Math.min(W - 1, Math.floor((cx0 - f.left) / BLOCK)));
      sy = 0;
      out.push(cx0, GROUND_Y - 8, cx0, -8);
    }
    if (!open(sx, sy)) {
      // steht am Block: eine offene Nachbarzelle nehmen
      let found = false;
      for (const [dx, dy] of DIRS) { const nx = sx + dx, ny = sy + dy; if (nx >= 0 && nx < W && ny >= 0 && ny < H && open(nx, ny)) { sx = nx; sy = ny; found = true; break; } }
      if (!found) return null;
    }
    const s0 = sy * W + sx;
    let qh = 0, qt = 0, end = -1;
    q[qt++] = s0; dist[s0] = 0; prev[s0] = -1;
    while (qh < qt && qh < 6000) {
      const e = q[qh++];
      const ex = e % W, ey = (e - ex) / W;
      if (e !== s0 && goal(ex, ey)) { end = e; break; }
      for (const [dx, dy] of DIRS) {
        const nx = ex + dx, ny = ey + dy;
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
        const ne = ny * W + nx;
        if (dist[ne] >= 0 || !open(nx, ny)) continue;
        dist[ne] = dist[e] + 1; prev[ne] = e; q[qt++] = ne;
      }
    }
    if (end < 0) return null;
    const cells: number[] = [];
    for (let e = end; e >= 0; e = prev[e]) cells.push(e);
    for (let n = cells.length - 1; n >= 0; n--) {
      const e = cells[n], ex = e % W, ey = (e - ex) / W;
      out.push(f.left + ex * BLOCK + BLOCK / 2 + (rnd() - 0.5) * 3, ey === 0 ? -8 : (ey - 1) * BLOCK + BLOCK / 2);
    }
    return out;
  }

  // ---------------- Friedhof ----------------
  private graveyardX(): number {
    const p = this.g.village.props.find(q => q.kind === 'friedhof');
    return p ? p.x : -this.g.villageHalf - GRAVEYARD_W / 2;
  }
  /** Platz für das Grab eines Krümels (Welt-Koordinaten, Krümel steht davor). */
  private gravePos(k: Krumel): [number, number] {
    const slot = this.graveSlot(k);
    const [dx, dy] = slotOffset(slot);
    return [this.graveyardX() + dx, GROUND_Y - 8 + dy];
  }
  private graveSlot(k: Krumel): number {
    let n = 0;
    for (const o of this.g.krumel) { if (o === k) return n; if (o.mode === 'dead') n++; }
    return n;
  }

  /** Zeichnet den Friedhof im Dorf (ctx steht auf Bodenhöhe). */
  drawGraveyard(ctx: CanvasRenderingContext2D, p: EnvProp) {
    const g = this.g, t = g.time, x = p.x, lvl = g.s.upgrades.friedhof || 0;
    const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(xx), Math.round(yy), w, h); };
    const half = GRAVEYARD_W / 2;
    // Boden: etwas dunkleres Gras
    r(x - half, -2, GRAVEYARD_W, 2, '#2c4a36');
    // Runde 11 (Polish): ganzer Hintergrund als ein Bild (Weide, Mauer, Zaun, Torbogen, Gruft, Rabe)
    const bg = hasSheet('friedhof_bg');
    if (bg) drawSprite(ctx, 'friedhof_bg', 'idle', t + x * 0.1, x, -22);
    // Trauerweide links
    const props = hasSheet('friedhof_props');
    if (bg) { /* schon im Hintergrund */ }
    else if (props) drawSprite(ctx, 'friedhof_props', 'willow', 0, x - half + 6, -10, { scale: 1.5 });
    else {
      r(x - half + 4, -26, 3, 24, '#5a3a2a');
      for (let i = 0; i < 7; i++) {
        const sw = Math.sin(t * 1.2 + i) * 1.2;
        r(x - half + i * 2 + sw, -30 + (i % 2), 2, 14 + (i % 3) * 3, i % 2 ? '#4a8a5a' : '#5aa06a');
      }
      r(x - half - 2, -32, 16, 5, '#5aa06a');
    }
    // Zaun und Tor
    if (bg) { /* Zaun und Tor im Hintergrund */ }
    else if (props) {
      for (let fx = x - half + 18; fx <= x + half - 6; fx += 16) if (Math.abs(fx - (x + 6)) >= 10) drawSprite(ctx, 'friedhof_props', 'fence', 0, fx, -10);
      drawSprite(ctx, 'friedhof_props', 'gate', 0, x + 6, -10);
    } else for (let fx = x - half + 10; fx <= x + half; fx += 6) {
      if (Math.abs(fx - (x + 6)) < 5) continue; // Tor
      r(fx, -9, 2, 9, '#4a3a5a');
      r(fx, -10, 2, 1, '#6a5a7a');
    }
    if (!props && !bg) {
      r(x - half + 10, -7, GRAVEYARD_W - 10, 1, '#4a3a5a');
      r(x - half + 10, -3, GRAVEYARD_W - 10, 1, '#4a3a5a');
      r(x + 1, -14, 1, 14, '#6a5a7a'); r(x + 11, -14, 1, 14, '#6a5a7a');
      r(x + 1, -15, 11, 1, '#8a7a9a');
    }
    // Laterne und Blumen mit dem Pflege-Upgrade
    if (lvl >= 1) {
      if (props) drawSprite(ctx, 'friedhof_props', 'lantern', 0, x + half - 4, -10);
      else { r(x + half - 4, -18, 1, 18, '#3a3048'); r(x + half - 6, -22, 5, 4, '#ffcf7a'); }
      glow(ctx, x + half - 4, -20, 14 + Math.sin(t * 5) * 1, '255,190,120', 0.5, 'lin');
    }
    for (let i = 0; i < Math.min(8, lvl); i++) r(x - half + 12 + i * 6, -2, 2, 2, ['#ff9ad0', '#ffd166', '#9ad7ff', '#c8a0ff'][i % 4]);
    // alte Grabsteine (Deko)
    for (const [ox, kind] of [[-22, 0], [29, 1]] as [number, number][]) this.drawStone(ctx, x + ox, 0, kind, 0.85);
    // Gräber der Krümel, die gerade hier liegen
    let n = 0;
    for (const k of g.krumel) {
      if (k.mode !== 'dead') continue;
      const [dx, dy] = slotOffset(n++);
      const gx = x + dx, gy = dy;
      const done = 1 - Math.max(0, k.deadT ?? 0) / Math.max(1, g.st.monster.graveTime);
      const wob = (k.deadT ?? 0) < 1.5 ? Math.sin(t * 40) * 0.8 : 0;
      // Grabstein und frischer Erdhügel mit Blume
      this.drawStone(ctx, gx + wob, gy - 5, n % 4, 1);
      if (hasSheet('grave_fresh')) drawSprite(ctx, 'grave_fresh', 'fresh', 0, gx + wob, gy - 6);
      else {
        r(gx - 5 + wob, gy - 2, 10, 2, '#6a4a3a');
        r(gx - 4 + wob, gy - 3, 8, 1, '#7a5a42');
        r(gx + 3, gy - 5, 1, 2, '#5aa06a');
        r(gx + 2, gy - 6, 3, 1, ['#ff9ad0', '#ffd166', '#9ad7ff'][n % 3]);
      }
      // Fortschritt: kleines Licht im Stein
      r(gx - 3, gy - 20, 6, 1, '#2a2040');
      r(gx - 3, gy - 20, Math.round(6 * done), 1, '#c8b0ff');
      // Geistchen schwebt über dem Grab (wenn es schon angekommen ist)
      if (!this.souls.some(s => s.k === k)) this.drawGhost(ctx, gx, gy - 28 + Math.sin(t * 2 + n) * 2, 0.6, t + n);
    }
    // Runde 13: Kerzen, Blumen, Besucher, Nebel und Glühwürmchen (nur Optik)
    g.village.places.graveFront(ctx, x);
  }
  /** Runde 13: Plätze der Gräber, in denen gerade ein Krümel liegt (relativ zur Mitte des Friedhofs). */
  graveSpots(): [number, number][] {
    let n = 0;
    const out: [number, number][] = [];
    for (const k of this.g.krumel) if (k.mode === 'dead') out.push(slotOffset(n++));
    return out;
  }

  private drawStone(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number, a: number) {
    const name = STONES[kind % 4];
    if (hasSheet('grave') && hasAnim('grave', name)) { drawSprite(ctx, 'grave', name, 0, x, y - 7, { alpha: a }); return; }
    const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(xx), Math.round(yy), w, h); };
    ctx.globalAlpha = a;
    if (kind === 0) { r(x - 3, y - 11, 6, 11, '#8a8aa8'); r(x - 2, y - 12, 4, 1, '#8a8aa8'); r(x - 1, y - 10, 2, 6, '#5a5a78'); r(x - 2, y - 8, 4, 1, '#5a5a78'); }
    else if (kind === 1) { r(x - 1, y - 12, 2, 12, '#9a9ab8'); r(x - 4, y - 9, 8, 2, '#9a9ab8'); }
    else if (kind === 2) { r(x - 3, y - 9, 6, 9, '#8a6a4a'); r(x - 2, y - 7, 4, 1, '#5a3a2a'); }
    else { r(x - 1, y - 5, 2, 5, '#e8e0d0'); r(x - 4, y - 9, 8, 4, '#d85a6a'); r(x - 2, y - 8, 1, 1, '#ffffff'); r(x + 1, y - 7, 1, 1, '#ffffff'); }
    ctx.globalAlpha = 1;
  }

  drawGhost(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, t: number) {
    if (hasSheet('ghost_krumel')) { drawSprite(ctx, 'ghost_krumel', 'float', t, x, y, { alpha: a }); return; }
    const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(xx), Math.round(yy), w, h); };
    ctx.globalAlpha = a;
    r(x - 3, y - 7, 6, 1, '#ffe9a0'); // Heiligenschein
    r(x - 4, y - 4, 8, 6, '#eef0ff');
    r(x - 3, y - 5, 6, 1, '#eef0ff');
    const w = Math.floor(t * 4) % 2;
    r(x - 4 + w, y + 2, 2, 1, '#eef0ff'); r(x + 1 - w, y + 2, 2, 1, '#eef0ff');
    r(x - 2, y - 2, 1, 1, '#3a3060'); r(x + 1, y - 2, 1, 1, '#3a3060');
    ctx.globalAlpha = 1;
  }

  // ---------------- Zeichnen im Feld ----------------
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    // Runde 18: Nester und Monster im Nebel bleiben verborgen, bis ein Gang sie freilegt
    for (const n of this.nests) if (g.inView(n.x, n.y, 20) && !g.fogAt(n.x, n.y)) this.drawNest(ctx, n);
    for (const tr of this.traps) if (g.inView(tr.x, tr.y, 12)) this.drawTrap(ctx, tr);
    const vis = (x: number, y: number, mm: number) => g.inView(x, y, mm) && !g.fogAt(x, y);
    this.fx.renderBack(ctx, vis);
    for (const m of this.list) if (g.inView(m.x, m.y, m.boss ? 40 : 20) && !g.fogAt(m.x, m.y)) this.drawMonster(ctx, m);
    this.fx.renderFront(ctx, vis);
    const item = hasSheet('item_glibber');
    for (const d of this.drops) {
      if (item) { drawSprite(ctx, 'item_glibber', 'glibber', 0, d.x, d.y); continue; }
      ctx.fillStyle = '#9af07a';
      ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 1, 3, 3);
      ctx.fillStyle = '#eaffd0';
      ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 1, 1, 1);
    }
    for (const s of this.souls) {
      const [tx, ty] = this.gravePos(s.k);
      const p = s.t / s.dur, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const x = s.x0 + (tx - s.x0) * e + Math.sin(s.t * 5) * 4;
      const y = s.y0 + (ty - 22 - s.y0) * e - Math.sin(p * Math.PI) * 30;
      if (g.inView(x, y, 20)) {
        this.drawGhost(ctx, x, y, 0.85, s.t);
        glow(ctx, x, y - 2, 10, '220,220,255', 0.35, 'soft');
      }
    }
  }

  /** Nest: Zweige, Glibber und Eier (Sprite monster_nest, sonst Platzhalter). (x, y) = Boden. */
  private drawNest(ctx: CanvasRenderingContext2D, n: Nest) {
    const t = this.g.time + n.t;
    const alpha = n.dying >= 0 ? Math.max(0, 1 - n.dying) : 1;
    const x = Math.round(n.x + (n.hurt > 0.5 ? Math.sin(t * 50) : 0)), y = Math.round(n.y);
    if (n.active && n.dying < 0) glow(ctx, x, y - 4, 16 + Math.sin(t * 3) * 2, '255,140,120', 0.3, 'soft');
    if (hasSheet('monster_nest')) {
      const anim = n.dying >= 0 && hasAnim('monster_nest', 'empty') ? 'empty' : n.hurt > 0.5 && hasAnim('monster_nest', 'hurt') ? 'hurt' : 'idle';
      drawSprite(ctx, 'monster_nest', anim, t, x, y - 8, { alpha });
    } else {
      ctx.save();
      ctx.globalAlpha = alpha;
      const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = n.hurt > 0.7 ? '#ffffff' : c; ctx.fillRect(Math.round(xx), Math.round(yy), w, h); };
      r(x - 9, y - 4, 18, 4, '#6a4a2a');
      r(x - 10, y - 5, 3, 2, '#8a6a3a'); r(x + 7, y - 5, 3, 2, '#8a6a3a'); r(x - 5, y - 6, 10, 2, '#7a5a32');
      r(x - 8, y - 2, 16, 1, '#4a3420');
      r(x - 6, y - 5, 12, 1, '#7ae07a');
      const eggs = n.dying >= 0 ? 0 : Math.min(3, n.eggs);
      for (let e = 0; e < eggs; e++) {
        const ex = x - 5 + e * 4, wob = n.next < 4 ? Math.round(Math.sin(t * 20 + e)) : 0;
        r(ex + wob, y - 9, 3, 4, '#f0e6c8'); r(ex + wob, y - 10, 2, 1, '#f0e6c8'); r(ex + 1 + wob, y - 8, 1, 1, '#c8a0e0');
      }
      ctx.restore();
    }
    if (n.hp < n.maxHp && n.dying < 0) {
      ctx.fillStyle = 'rgba(20,10,30,0.8)';
      ctx.fillRect(x - 9, y - 16, 18, 3);
      ctx.fillStyle = '#ffb09a';
      ctx.fillRect(x - 8, y - 15, Math.max(1, Math.round(16 * n.hp / n.maxHp)), 1);
    }
  }

  /** Klebefalle: Holzrahmen mit Glibber (Sprite trap, sonst Platzhalter). (x, y) = Boden. */
  private drawTrap(ctx: CanvasRenderingContext2D, tr: Trap) {
    const t = this.g.time + tr.t, x = Math.round(tr.x), y = Math.round(tr.y);
    if (hasSheet('trap')) { drawSprite(ctx, 'trap', tr.snap > 0 && hasAnim('trap', 'snap') ? 'snap' : 'set', tr.snap > 0 ? 0.6 - tr.snap : t, x, y - 6); return; }
    const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(xx, yy, w, h); };
    const shut = tr.snap > 0 ? 2 : 0;
    r(x - 6, y - 1, 12, 2, '#8a5a2a');
    r(x - 6, y - 5 + shut, 1, 5 - shut, '#a0703a'); r(x + 5, y - 5 + shut, 1, 5 - shut, '#a0703a');
    r(x - 5, y - 2, 10, 1, Math.sin(t * 4) > 0.6 ? '#c8ffb0' : '#7ae07a');
    r(x - 3, y - 3, 6, 1, '#9af07a');
    for (let u = 0; u < tr.uses; u++) r(x - 3 + u * 3, y + 2, 2, 1, '#e0c090');
  }

  /** Runde 50: Welt-Boss mit eigenem großen Bild, Namen, Titel, Lebensbalken in Weltfarbe. */
  private drawWeltBoss(ctx: CanvasRenderingContext2D, m: Monster) {
    const def = m.welt!, fy = m.y + 6, sheet = 'weltboss_' + def.welt;
    if (m.rise > 0.8) {
      // Beben: nur ein warmer Schein im Boden, der wächst
      glow(ctx, m.x, fy - 2, 10 + (WB_OMEN - m.rise) * 7, def.glow, 0.22, 'soft');
      return;
    }
    glow(ctx, m.x, fy - 16, 34 + Math.sin(m.t * 2) * 2, def.glow, 0.3, 'soft');
    this.wb.renderBack(ctx, m);
    if (hasSheet(sheet)) this.drawMonsterBody(ctx, m, sheet, 2.6);
    else {
      ctx.save();
      ctx.translate(m.x, fy); ctx.scale(2.4, 2.4); ctx.translate(-m.x, -fy);
      this.drawMonsterBody(ctx, m);
      ctx.restore();
    }
    const fh = hasSheet(sheet) ? sheetFrameH(sheet) : 40;
    const x = Math.round(m.x), top = Math.round(fy - fh + 4 + (m.rise > 0 ? m.rise * 12 : 0) + (m.burrow >= 0 ? m.burrow * 8 : 0));
    this.wb.renderFront(ctx, m, top);
    if (m.dying >= 0 || m.burrow >= 0) return;
    ctx.fillStyle = 'rgba(20,10,30,0.85)';
    ctx.fillRect(x - 19, top - 9, 38, 4);
    ctx.fillStyle = def.color;
    ctx.fillRect(x - 18, top - 8, Math.max(1, Math.round(36 * m.hp / m.maxHp)), 2);
    ctx.font = '6px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = def.color;
    ctx.fillText(def.name, x, top - 11);
    ctx.font = '5px Silkscreen, monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(def.title, x, top - 18);
    ctx.textAlign = 'left';
  }

  private drawMonster(ctx: CanvasRenderingContext2D, m: Monster) {
    if (m.welt) { this.drawWeltBoss(ctx, m); return; }
    if (m.boss) {
      // Boss: doppelt so groß, mit Krone und Namen; Wächter (Runde 12) noch größer, in ihrer Farbe, mit Auftritt
      const fy = m.y + 6;
      const w = m.warden, sc = w ? 2.5 : 2;
      const wc = w ? hexRgb(w.color) : '255,209,102';
      if (w && m.rise > 0) {
        // Auftritt: Lichtsäule aus dem Boden, Risse, erst danach bricht der Wächter heraus
        const p = 1 - m.rise / WARDEN_INTRO;
        const hgt = 30 + p * 90;
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.35 * Math.sin(p * Math.PI);
        ctx.fillStyle = w.color;
        const bw = 4 + p * 14;
        ctx.fillRect(Math.round(m.x - bw / 2), Math.round(fy - hgt), Math.round(bw), Math.round(hgt));
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(m.x - bw / 6), Math.round(fy - hgt), Math.max(1, Math.round(bw / 3)), Math.round(hgt));
        ctx.restore();
        glow(ctx, m.x, fy - 8, 20 + p * 30, wc, 0.5, 'soft');
        ctx.fillStyle = '#1a1226';
        for (let k = -3; k <= 3; k++) if (k) ctx.fillRect(Math.round(m.x + k * 4 * p * 2), Math.round(fy - 1 - (Math.abs(k) % 2)), 3, 1);
        if (m.rise > 1.2) return;
      }
      if (!w && m.rise > 0.6) { glow(ctx, m.x, fy - 2, 10 + (BOSS_OMEN - m.rise) * 6, '255,170,90', 0.2, 'soft'); return; }
      // Runde 40: Wut = rötlicher, größerer Schein (sanft, kein Blinken)
      const rage = !w && m.phase === 'rage';
      glow(ctx, m.x, fy - 12, (w ? 40 : rage ? 36 : 30) + Math.sin(m.t * 3) * 3, rage ? '255,110,90' : wc, w ? 0.4 : rage ? 0.38 : 0.3, 'soft');
      // Runde 13: eigene Boss-Bilder in voller Auflösung (statt das kleine Monster grob hochzuskalieren)
      const bossSheet = 'boss_' + m.type.id;
      if (hasSheet(bossSheet)) this.drawMonsterBody(ctx, m, bossSheet, sc);
      else {
        ctx.save();
        ctx.translate(m.x, fy);
        ctx.scale(sc, sc);
        ctx.translate(-m.x, -fy);
        this.drawMonsterBody(ctx, m);
        ctx.restore();
      }
      const alpha = m.dying >= 0 ? Math.max(0, 1 - m.dying / 0.6) : m.burrow >= 0 ? Math.max(0, 1 - m.burrow / 1.2) : 1;
      const x = Math.round(m.x), top = Math.round(fy - (w ? 37 : 30) + (m.rise > 0 ? Math.min(1.6, m.rise) * 10 : 0) + (m.burrow >= 0 ? m.burrow * 8 : 0));
      if (hasSheet('boss_crown')) drawSprite(ctx, 'boss_crown', 'idle', m.t, x, top - 3, { alpha });
      else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x - 5, top - 2, 10, 3);
        ctx.fillRect(x - 5, top - 5, 2, 3); ctx.fillRect(x - 1, top - 6, 2, 4); ctx.fillRect(x + 3, top - 5, 2, 3);
        ctx.fillStyle = '#ff5a9a';
        ctx.fillRect(x - 1, top - 1, 2, 1);
        ctx.globalAlpha = 1;
      }
      if (m.dying < 0 && m.burrow < 0) {
        ctx.fillStyle = 'rgba(20,10,30,0.85)';
        ctx.fillRect(x - 15, top - 11, 30, 4);
        ctx.fillStyle = w ? w.color : '#ffd166';
        ctx.fillRect(x - 14, top - 10, Math.max(1, Math.round(28 * m.hp / m.maxHp)), 2);
        ctx.font = '6px Silkscreen, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = w ? w.color : '#ffe9a0';
        ctx.fillText(BOSS_NAME[m.type.id] || m.type.name, x, top - 13);
        if (w) {
          ctx.font = '5px Silkscreen, monospace';
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillText(w.title, x, top - 20);
        }
        ctx.textAlign = 'left';
        if (!w) {
          // Runde 40: Marken bei halbem Leben (wütend) und 20 % (taumelt) im Lebensbalken
          ctx.fillStyle = '#1a1226';
          ctx.fillRect(x - 14 + Math.round(28 * RAGE_AT), top - 11, 1, 4);
          ctx.fillRect(x - 14 + Math.round(28 * REEL_AT), top - 11, 1, 4);
          if (m.phase === 'reel') {
            // taumelt: drei Sternchen kreisen über dem Kopf
            for (let i = 0; i < 3; i++) {
              const a = m.t * 3 + i * 2.09, sx = Math.round(x + Math.cos(a) * 9), sy = Math.round(top + 4 + Math.sin(a) * 3);
              ctx.fillStyle = '#1a1226'; ctx.fillRect(sx - 1, sy - 1, 3, 3);
              ctx.fillStyle = '#ffe08a'; ctx.fillRect(sx, sy - 1, 1, 3); ctx.fillRect(sx - 1, sy, 3, 1);
            }
          }
        }
      }
      return;
    }
    this.drawMonsterBody(ctx, m);
  }

  /** big: eigenes Boss-Sheet, das schon groß gemalt ist (Faktor nur für Schatten, Licht und Einsinken). */
  private drawMonsterBody(ctx: CanvasRenderingContext2D, m: Monster, big?: string, sc = 1) {
    const t = m.t, id = m.type.id, [c0, c1, c2] = m.type.col;
    // Runde 40: Tunnel (einsinken/auftauchen), Hüpfen, Rückstoß, Ducken vor dem Stampfer
    const tun = (m.tunnel ?? -1) >= 0 ? 1 - Math.abs(m.tunnel! / TUNNEL_TIME * 2 - 1) : 0;
    const alpha = (m.dying >= 0 ? Math.max(0, 1 - m.dying / 0.6) : m.burrow >= 0 ? Math.max(0, 1 - m.burrow / 1.2) : 1) * (1 - tun);
    if (alpha <= 0.02) return;
    const hop = !m.welt && quirkOf(id) === 'hop' && m.stun <= 0 && m.dying < 0 && m.rise <= 0 ? Math.round(Math.abs(Math.sin(t * 7)) * 3 * sc) : 0;
    const crouch = (m.warnT ?? -1) >= 0 ? Math.round(sc) : 0;
    const sink = (m.burrow >= 0 ? m.burrow * 8 : m.rise > 0 ? Math.min(1.6, m.rise) * 10 : tun * 12) * sc;
    const x = Math.round(m.x + (m.kb || 0)), y = Math.round(m.y + 6 + sink + crouch - hop); // y = Füße
    const moving = m.stun <= 0 && m.dying < 0;
    const sheet = big || 'monster_' + id;
    if (m.type.glow || id === 'krabbe') glow(ctx, x, y - 5 * sc, 14 * sc, m.type.glow || '120,220,255', 0.35, 'soft');
    // Schatten wie bei den Krümeln: zwei dunkle Pixel-Streifen unter den Füßen (Fledermaus fliegt: kleiner und blasser)
    if (sink < 2 * sc) {
      const fly = !!m.type.fly, w = Math.round((fly ? 3 : 5) * sc);
      ctx.fillStyle = `rgba(4,1,10,${((fly ? 0.2 : 0.34) * alpha).toFixed(2)})`;
      ctx.fillRect(x - w + 1, y + hop - 1, w * 2 - 2, 1);
      ctx.fillStyle = `rgba(4,1,10,${((fly ? 0.12 : 0.22) * alpha).toFixed(2)})`;
      ctx.fillRect(x - w, y + hop, w * 2, 1);
    }
    if (hasSheet(sheet)) {
      // Runde 13: Angriff (Ausholen + Zuschlagen) und Sterben laufen ab ihrem Anfang statt mitten in der Schleife
      const atk = (m.atk ?? 0) > 0 && m.dying < 0 && hasAnim(sheet, 'attack');
      // Runde 50: Welt-Boss holt in der Vorwarnung aus (cast) und ist danach schwach (weak)
      const wbA = m.wb && m.dying < 0 ? (m.wb.weak >= 0 && hasAnim(sheet, 'weak') ? 'weak' : m.wb.warn >= 0 && hasAnim(sheet, 'cast') ? 'cast' : '') : '';
      const anim = m.dying >= 0 && hasAnim(sheet, 'die') ? 'die' : m.hurt > 0.5 && hasAnim(sheet, 'hurt') ? 'hurt' : atk ? 'attack' : wbA || (moving && hasAnim(sheet, 'move') ? 'move' : 'idle');
      const at = anim === 'die' ? m.dying : anim === 'attack' ? Math.min(ATTACK_ANIM - 0.01, ATTACK_ANIM - (m.atk ?? 0)) : anim === 'hurt' ? 0.5 - m.hurt * 0.5 : t;
      drawSprite(ctx, sheet, anim, at, x, y - Math.round(sheetFrameH(sheet) / 2), { flip: m.dir < 0, alpha });
    } else {
      ctx.save();
      ctx.globalAlpha = alpha;
      const r = (xx: number, yy: number, w: number, h: number, c: string) => { ctx.fillStyle = m.hurt > 0.6 ? '#ffffff' : c; ctx.fillRect(Math.round(xx), Math.round(yy), w, h); };
      const f = m.dir;
      const eyes = (ex: number, ey: number) => { r(ex - 2, ey, 2, 2, c2); r(ex + 1, ey, 2, 2, c2); r(ex - 1 + (f > 0 ? 1 : 0) - 1, ey + 1, 1, 1, '#1a1226'); r(ex + 1 + (f > 0 ? 1 : 0), ey + 1, 1, 1, '#1a1226'); };
      if (id === 'schleim') {
        const sq = Math.sin(t * 6) * 1.2;
        const w = 12 + sq, h = 8 - sq;
        r(x - w / 2, y - h, w, h, c0);
        r(x - w / 2 + 1, y - h - 1, w - 2, 1, c0);
        r(x - w / 2, y - 2, w, 2, c1);
        r(x - w / 2 + 2, y - h + 1, 2, 2, '#ffffff');
        eyes(x + f, y - h + 3);
      } else if (id === 'wurm') {
        for (let i = 3; i >= 0; i--) {
          const sx = x - f * i * 3, sy = y - 4 - Math.abs(Math.sin(t * 6 - i)) * 2;
          r(sx - 3, sy - 2, 6, 5, i % 2 ? c1 : c0);
        }
        eyes(x + f * 1, y - 7);
        r(x + f * 3, y - 3, 2, 1, '#ff9ad0');
      } else if (id === 'fledermaus') {
        const by = y - 10 + Math.sin(t * 5) * 2, flap = Math.floor(t * 10) % 2;
        r(x - 3, by - 3, 6, 6, c0);
        r(x - 3, by - 5, 1, 2, c0); r(x + 2, by - 5, 1, 2, c0);
        if (flap) { r(x - 9, by - 3, 6, 2, c1); r(x + 3, by - 3, 6, 2, c1); r(x - 8, by - 1, 3, 1, c1); r(x + 5, by - 1, 3, 1, c1); }
        else { r(x - 8, by, 5, 2, c1); r(x + 3, by, 5, 2, c1); r(x - 9, by + 2, 2, 1, c1); r(x + 7, by + 2, 2, 1, c1); }
        eyes(x, by - 2);
      } else if (id === 'krabbe') {
        const cl = Math.floor(t * 4) % 2;
        for (let i = 0; i < 3; i++) { r(x - 6 + i * 2, y - 2 + ((i + cl) % 2), 1, 2, c1); r(x + 3 + i * 2, y - 2 + ((i + cl + 1) % 2), 1, 2, c1); }
        r(x - 5, y - 6, 10, 4, c0);
        r(x - 4, y - 7, 8, 1, c2);
        r(x - 8, y - 9 - cl, 3, 3, c0); r(x + 5, y - 9 - (1 - cl), 3, 3, c0);
        r(x - 2, y - 10, 1, 3, c1); r(x + 1, y - 10, 1, 3, c1);
        r(x - 3, y - 11, 2, 2, '#1a1226'); r(x + 1, y - 11, 2, 2, '#1a1226');
      } else if (id === 'kaefer') {
        const st = Math.floor(t * 8) % 2;
        for (let i = 0; i < 3; i++) r(x - 4 + i * 3, y - 2 + ((i + st) % 2), 1, 2, '#1a1226');
        r(x - 6, y - 8, 12, 6, c0);
        r(x - 5, y - 9, 10, 1, c0);
        r(x, y - 9, 1, 7, c1);
        r(x - 4, y - 7, 2, 1, c2);
        r(x + f * 6 - 2, y - 6, 4, 4, c1);
        r(x + f * 7 - 1, y - 5, 1, 1, c2);
      } else {
        // Lava-Schnecke
        const str = Math.sin(t * 3) * 1;
        r(x - 7 - str, y - 3, 14 + str, 3, c2);
        r(x + f * 6 - 1, y - 6, 3, 4, c2);
        r(x + f * 6, y - 8, 1, 2, c2);
        r(x - 5, y - 11, 9, 8, c0);
        r(x - 4, y - 12, 7, 1, c0);
        r(x - 2, y - 9, 4, 4, c1);
        r(x - 1, y - 8, 2, 2, '#ffe36a');
        r(x + f * 7, y - 9, 1, 1, '#1a1226');
      }
      ctx.restore();
    }
    // Lebensbalken nach dem ersten Treffer, Ausrufezeichen beim Verfolgen
    if (m.hp < m.maxHp && m.dying < 0 && !m.boss) {
      ctx.fillStyle = 'rgba(20,10,30,0.8)';
      ctx.fillRect(x - 7, y - 18, 14, 3);
      ctx.fillStyle = '#9af07a';
      ctx.fillRect(x - 6, y - 17, Math.max(1, Math.round(12 * m.hp / m.maxHp)), 1);
    }
    if (m.chasing && !m.boss && m.dying < 0 && m.burrow < 0 && (m.tunnel ?? -1) < 0) {
      ctx.fillStyle = '#ff7a7a';
      ctx.fillRect(x - 1, y - 24, 2, 4);
      ctx.fillRect(x - 1, y - 19, 2, 1);
    }
  }
}

/** Grab-Plätze: zwei Reihen hinter dem Zaun, versetzt. */
function slotOffset(n: number): [number, number] {
  const row = Math.floor(n / 5) % 2, col = n % 5;
  return [-16 + col * 9 + row * 4, -row * 3];
}
