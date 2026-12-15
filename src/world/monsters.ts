// Monster im Untergrund, Jäger-Krümel und der Friedhof im Dorf (Runde 3).
// - Monster wachen beim Graben auf, laufen durch offene Gänge und erschrecken Krümel.
// - Erschreckte Krümel rennen weg und arbeiten woanders weiter (die Wegsuche meidet Monster).
//   Selten erwischt es einen: Er schwebt als Geistchen auf den Friedhof und steigt nach einer Weile wieder aus dem Grab.
// - Jäger-Krümel jagen Monster mit dem Holzschwert; besiegte Monster lassen Glibber fallen (s.mats.glibber, z. B. für Trampoline).
// - Nach einer Weile werden Monster müde und buddeln sich wieder ein, damit nichts ewig blockiert.
// Ton: cozy, nie frustrierend. Höchstens 20 % des Schwarms liegen gleichzeitig im Grab.
import { drawSprite, hasAnim, hasSheet } from '../assets';
import { deathChance, maxMonsters, monstersAt, spawnChance, type MonsterType } from '../data/monsters';
import { fmt } from '../format';
import { sfx, wsfx } from '../sfx';
import { BLOCK, GROUND_Y, type Field } from './field';
import { glow } from './glow';
import type { Game, Krumel } from './game';
import type { EnvProp } from './village';

const rnd = Math.random;
const DIRS: [number, number][] = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const SPAWN_PAUSE = 25;   // s zwischen zwei Monstern
const CHASE_R = 5;        // Blöcke: so nah sieht ein Monster einen Krümel
const SAFE_DIST = 6;      // Blöcke: so weit rennt ein Krümel weg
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
}
interface Soul { k: Krumel; x: number; y: number; x0: number; y0: number; t: number; dur: number }
interface Drop { x: number; y: number; vx: number; vy: number; life: number }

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
  private prev = new Int32Array(0);
  private dist = new Int32Array(0);
  private queue = new Int32Array(0);

  constructor(private g: Game) {}

  reset() {
    this.list = [];
    this.souls = [];
    this.drops = [];
    this.spawnT = 10;
    this.fieldRef = null;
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
    if (this.spawnT > 0 || this.list.length >= maxMonsters(depth) || rnd() >= spawnChance(depth)) return;
    const types = monstersAt(depth);
    if (!types.length || !walkable(f, i)) return;
    this.spawn(types[Math.floor(rnd() * types.length)], i);
  }

  spawn(type: MonsterType, cell: number) {
    const g = this.g, f = g.field;
    const [x, y] = f.center(cell);
    const maxHp = this.baseHp() * type.hp * (1 + f.depth(cell) / 120);
    this.list.push({
      type, x, y, cell, next: cell, hp: maxHp, maxHp, t: rnd() * 5, cd: 2.5, life: 70 + rnd() * 40, hurt: 0, stun: 0,
      dir: rnd() < 0.5 ? -1 : 1, dying: -1, burrow: -1, chasing: false, rise: 0.8,
    });
    this.spawnT = SPAWN_PAUSE * (0.7 + rnd() * 0.6);
    g.chips(x, y, type.col[0], 10);
    g.ring(x, y, type.col[0], 16);
    g.float(x, y - 12, type.name + '!', type.col[0], 7);
    if (g.onScreen(x, y)) sfx('heartbeat', 1.4);
    const log = g.s.monster;
    if (!log.seen) {
      // Runde 5: beim ersten Monster gibt es ein Pack mit garantiertem Jäger-Krümel und einen klaren Tipp
      const promise = !(g.s.cards.jaeger > 0);
      if (promise) { g.s.packPromise = 'jaeger'; g.s.packs += 1; g.emitPack(); }
      g.rewards.toast({ text: 'Ein Monster ist aufgewacht!', sub: promise ? 'Tipp: Öffne jetzt ein Pack (oben links), um Monster zu bekämpfen. Darin wartet ein Jäger-Krümel!' : 'Krümel rennen weg und graben woanders weiter · Jäger-Krümel helfen', life: 9, color: '#ff9a7a', icon: 'pack' });
    }
    log.seen++;
  }

  /** Lebenspunkte eines Grund-Monsters: so viel wie ca. 10 Jäger-Hiebe ohne Upgrades. */
  private baseHp() {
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
      this.list = [];
    }
    this.spawnT -= dt;
    for (const m of this.list) {
      m.t += dt;
      m.hurt = Math.max(0, m.hurt - dt * 4);
      if (m.rise > 0) { m.rise -= dt; continue; }
      if (m.dying >= 0) { m.dying += dt; continue; }
      if (m.burrow >= 0) { m.burrow += dt; if (rnd() < dt * 10) g.chips(m.x, m.y + 4, m.type.col[1], 1); continue; }
      if (!walkable(f, m.cell)) { m.burrow = 0; continue; }
      m.cd -= dt;
      m.life -= dt;
      if (m.life <= 0) {
        m.burrow = 0;
        g.float(m.x, m.y - 12, 'gähn ... buddelt sich ein', '#c8c0e0', 6);
        continue;
      }
      if (m.stun > 0) { m.stun -= dt; continue; }
      this.move(m, dt);
      this.scare(m);
    }
    this.list = this.list.filter(m => m.dying < 0.6 && m.burrow < 1.2);
    // Geistchen schweben zum Friedhof
    for (const s of this.souls) s.t += dt;
    this.souls = this.souls.filter(s => s.t < s.dur && s.k.mode === 'dead');
    for (const d of this.drops) { d.life -= dt; d.vy += 220 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    this.drops = this.drops.filter(d => d.life > 0);
  }

  /** Läuft von Zelle zu Zelle durch offene Gänge; sieht es einen Krümel, schleicht es hinterher. */
  private move(m: Monster, dt: number) {
    const f = this.g.field;
    const [tx, ty] = f.center(m.next);
    const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
    const v = m.type.speed * BLOCK * (m.chasing ? 1.25 : 1) * dt;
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
      if (k.kind === 'jaeger') {
        // Jäger stecken einen Treffer meist weg
        if (rnd() < deathChance(ms.angel, true, this.deadShare())) { this.kill(k, m); return; }
        k.x -= m.dir * -6;
        g.float(k.x, k.y - 12, 'Bonk!', '#ffd0a0', 6);
        return;
      }
      const brave = ms.brave + (k.trait === 'mutig' ? 0.25 : 0);
      if (rnd() < brave) {
        this.damage(m, m.maxHp * 0.25, k);
        m.stun = 1.2;
        g.float(k.x, k.y - 12, 'Schubs!', '#ffe9a0', 7);
        g.ring(m.x, m.y, '#ffe9a0', 12);
        k.party = 0.8;
        return;
      }
      if (rnd() < deathChance(0, false, this.deadShare())) {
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
    g.flash(x0, y0, '#ffffff', 10);
    if (m) m.cd = 3;
    const [gx, gy] = this.gravePos(k);
    k.x = gx; k.y = gy; k.vx = 0; k.vy = 0;
    this.souls.push({ k, x: x0, y: y0, x0, y0, t: 0, dur: 2.6 });
    if (first) g.banner = { text: 'Ein Krümel liegt auf dem Friedhof', sub: `keine Sorge: in ${fmt(k.deadT)} s steigt er wieder aus dem Grab · Friedhof-Upgrades im Dorf`, life: 5, color: '#d8c8ff' };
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
      g.float(k.x, k.y - 24, '+' + fmt(v) + ' Erz', '#ffd166', 7);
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
    const prey = this.awake().filter(m => m.rise <= 0);
    k.hunt = (k.hunt ?? 0) - dt;
    if (!prey.length || f.appear < 1) {
      if (k.huntOn) { k.huntOn = false; k.path = []; k.target = -1; k.retryT = 0; }
      return false;
    }
    // nah genug: zuschlagen
    let near: Monster | null = null;
    for (const m of prey) if (Math.abs(m.x - k.x) < 13 && Math.abs(m.y - k.y) < 13) { near = m; break; }
    if (near) {
      if (!k.huntOn) { k.huntOn = true; k.path = []; }
      k.mining = false; k.target = -1;
      k.vx = near.x < k.x ? -0.5 : 0.5; k.vy = 0; // zum Monster schauen
      k.bite = Math.max(0, k.bite - dt);
      if (k.hunt <= 0) {
        k.hunt = 0.7 * (0.85 + rnd() * 0.3);
        k.bite = 0.4; // Schwert-Animation
        this.damage(near, g.power(k) * g.st.monster.swordMult, k);
        near.stun = Math.max(near.stun, 0.25);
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

  private damage(m: Monster, dmg: number, by: Krumel | null) {
    const g = this.g;
    if (m.dying >= 0) return;
    m.hp -= dmg;
    m.hurt = 1;
    g.chips(m.x, m.y, m.type.col[0], 3);
    if (m.hp <= 0) this.defeat(m, by);
  }

  /** Monster besiegt: Glibber, Kopfgeld, Konfetti, Jubel. */
  private defeat(m: Monster, by: Krumel | null) {
    const g = this.g, ms = g.st.monster, s = g.s;
    m.dying = 0;
    const n = m.type.glibber + ms.glibberBonus;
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
      if (m.rise > 0 || Math.abs(m.x - x) > 11 || Math.abs(m.y - y) > 11) continue;
      this.damage(m, m.maxHp * 0.3, null);
      m.stun = Math.max(m.stun, 0.6);
      this.g.ring(m.x, m.y, '#ffffff', 14);
      this.g.float(m.x, m.y - 12, 'Stups!', '#ffffff', 7);
      this.g.shake = Math.max(this.g.shake, 2);
      return true;
    }
    return false;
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
    // Trauerweide links
    const props = hasSheet('friedhof_props');
    if (props) drawSprite(ctx, 'friedhof_props', 'willow', 0, x - half + 6, -10, { scale: 1.5 });
    else {
      r(x - half + 4, -26, 3, 24, '#5a3a2a');
      for (let i = 0; i < 7; i++) {
        const sw = Math.sin(t * 1.2 + i) * 1.2;
        r(x - half + i * 2 + sw, -30 + (i % 2), 2, 14 + (i % 3) * 3, i % 2 ? '#4a8a5a' : '#5aa06a');
      }
      r(x - half - 2, -32, 16, 5, '#5aa06a');
    }
    // Zaun und Tor
    if (props) {
      for (let fx = x - half + 18; fx <= x + half - 6; fx += 16) if (Math.abs(fx - (x + 6)) >= 10) drawSprite(ctx, 'friedhof_props', 'fence', 0, fx, -10);
      drawSprite(ctx, 'friedhof_props', 'gate', 0, x + 6, -10);
    } else for (let fx = x - half + 10; fx <= x + half; fx += 6) {
      if (Math.abs(fx - (x + 6)) < 5) continue; // Tor
      r(fx, -9, 2, 9, '#4a3a5a');
      r(fx, -10, 2, 1, '#6a5a7a');
    }
    if (!props) {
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

  private drawGhost(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, t: number) {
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
    for (const m of this.list) if (g.inView(m.x, m.y, 20)) this.drawMonster(ctx, m);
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

  private drawMonster(ctx: CanvasRenderingContext2D, m: Monster) {
    const t = m.t, id = m.type.id, [c0, c1, c2] = m.type.col;
    const alpha = m.dying >= 0 ? Math.max(0, 1 - m.dying / 0.6) : m.burrow >= 0 ? Math.max(0, 1 - m.burrow / 1.2) : 1;
    const sink = m.burrow >= 0 ? m.burrow * 8 : m.rise > 0 ? m.rise * 10 : 0;
    const x = Math.round(m.x), y = Math.round(m.y + 6 + sink); // y = Füße
    const moving = m.stun <= 0 && m.dying < 0;
    const sheet = 'monster_' + id;
    if (m.type.id === 'schnecke' || m.type.id === 'krabbe') glow(ctx, x, y - 5, 14, id === 'schnecke' ? '255,130,60' : '120,220,255', 0.35, 'soft');
    // Schatten wie bei den Krümeln: zwei dunkle Pixel-Streifen unter den Füßen (Fledermaus fliegt: kleiner und blasser)
    if (sink < 2) {
      const fly = id === 'fledermaus', w = fly ? 3 : 5;
      ctx.fillStyle = `rgba(4,1,10,${((fly ? 0.2 : 0.34) * alpha).toFixed(2)})`;
      ctx.fillRect(x - w + 1, y - 1, w * 2 - 2, 1);
      ctx.fillStyle = `rgba(4,1,10,${((fly ? 0.12 : 0.22) * alpha).toFixed(2)})`;
      ctx.fillRect(x - w, y, w * 2, 1);
    }
    if (hasSheet(sheet)) {
      const anim = m.dying >= 0 && hasAnim(sheet, 'die') ? 'die' : m.hurt > 0.5 && hasAnim(sheet, 'hurt') ? 'hurt' : moving && hasAnim(sheet, 'move') ? 'move' : 'idle';
      drawSprite(ctx, sheet, anim, t, x, y - 7, { flip: m.dir < 0, alpha });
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
    if (m.hp < m.maxHp && m.dying < 0) {
      ctx.fillStyle = 'rgba(20,10,30,0.8)';
      ctx.fillRect(x - 7, y - 18, 14, 3);
      ctx.fillStyle = '#9af07a';
      ctx.fillRect(x - 6, y - 17, Math.max(1, Math.round(12 * m.hp / m.maxHp)), 1);
    }
    if (m.chasing && m.dying < 0 && m.burrow < 0 && Math.floor(m.t * 3) % 2 === 0) {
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
