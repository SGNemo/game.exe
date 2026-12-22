// Kino-Modus (Runde 11, Wunsch der Person): ruhige Kamerafahrten statt hektischer Wechsel.
// Eine „Einstellung“ (Shot) zeigt ein Ziel eine Weile: meist einen Krümel, ab und zu ein Ereignis im Feld,
// ein Monster, ein Tier oder einen Bürger im Dorf. Beim Wechsel zoomt die Kamera raus, fährt hinüber
// und zoomt bei der Ankunft wieder rein. Startet nach idleDelay ohne Eingabe oder per Knopf (forced).
import { BLOCK, GROUND_Y } from './field';
import { KIND_NAME, TRAIT_NAME, type Game, type Krumel } from './game';

const rnd = Math.random;

type Kind = 'krumel' | 'event' | 'monster' | 'pet' | 'villager';
interface Shot {
  kind: Kind;
  /** aktuelle Welt-Position des Ziels, null = Ziel ist weg */
  pos: () => [number, number] | null;
  /** Zoom (wie userZoom) beim Ankommen */
  z: number;
  label: string;
  dur: number;
  k?: Krumel;
}

/** Sekunden je Einstellung (Krümel / andere) und Dauer der Überfahrt. */
export const CINE_SHOT = 16, CINE_SHOT_OTHER = 12, CINE_TRAVEL = 3.2;
/** Anteil der Einstellungen, die nicht auf einen Krümel gehen (wenn es etwas anderes gibt). */
export const CINE_OTHER = 0.3;

/** Zoom je Art (1 = so nah wie der alte Kino-Modus bei einem Krümel). */
const ZOOM_OF: Record<Kind, number> = { krumel: 0.7, villager: 0.65, pet: 0.65, monster: 0.6, event: 0.4 };

const ease = (u: number) => u * u * (3 - 2 * u);

export class Cinema {
  /** per Knopf eingeschaltet: bleibt an, bis man ins Feld/auf ein Gebäude klickt oder den Knopf drückt */
  forced = false;
  shot: Shot | null = null;
  private t = 0;
  /** Überfahrt: Startpunkt und -zoom, Fortschritt 0..1 (1 = angekommen) */
  private from = { x: 0, y: 0, z: 1 };
  private u = 1;
  private lastKind: Kind = 'krumel';
  constructor(private g: Game) {}

  get active() { return !!this.shot; }

  /** Spielzeit, zu der der Kino-Modus zuletzt endete (für game.camSpot: danach nicht dorthin zurückfahren). */
  endedAt = -99;
  stop() {
    if (this.shot) this.endedAt = this.g.time;
    this.shot = null;
    this.g.follow = null;
  }

  /** Nächste Einstellung wählen: meist ein arbeitender Krümel, ab und zu etwas anderes (nie zweimal dasselbe Andere). */
  private pick(): Shot | null {
    const g = this.g;
    const others: Shot[] = [];
    const ev = g.zones.active;
    if (ev && ev.cells.length) {
      const c = ev.cells[0];
      others.push({ kind: 'event', pos: () => g.zones.active === ev ? g.field.center(c) : null, z: 2.2, label: ev.def.name, dur: CINE_SHOT_OTHER });
    }
    const mons = g.monsters.list.filter(m => m.hp > 0);
    if (mons.length) {
      const m = mons.find(q => q.boss) ?? mons[Math.floor(rnd() * mons.length)];
      others.push({ kind: 'monster', pos: () => (m.hp > 0 && g.monsters.list.includes(m) ? [m.x, m.y] : null), z: 2.4, label: m.boss ? 'Boss!' : '', dur: CINE_SHOT_OTHER });
    }
    const pets = g.zoo.petSpots();
    if (pets.length) {
      const p = pets[Math.floor(rnd() * pets.length)];
      others.push({ kind: 'pet', pos: () => [p.x, GROUND_Y - 6], z: 3, label: '', dur: CINE_SHOT_OTHER });
    }
    const vs = g.village.villagers.filter(v => !v.inside && !v.asleep);
    if (vs.length) {
      const v = vs[Math.floor(rnd() * vs.length)];
      others.push({ kind: 'villager', pos: () => (g.village.villagers.includes(v) ? [v.x, GROUND_Y - 8] : null), z: 3, label: g.village.life.nameOf(v), dur: CINE_SHOT_OTHER });
    }
    // Ereignisse und Bosse sind selten und spannend: die bekommen Vorrang
    const hot = others.filter(o => (o.kind === 'event' || (o.kind === 'monster' && o.label)) && o.kind !== this.lastKind);
    const fresh = others.filter(o => o.kind !== this.lastKind);
    if (hot.length && rnd() < 0.7) return hot[0];
    if (fresh.length && (this.lastKind !== 'krumel' ? false : rnd() < CINE_OTHER)) return fresh[Math.floor(rnd() * fresh.length)];
    const ks = g.krumel.filter(k => k.mode === 'work');
    const pool = ks.length ? ks : g.krumel;
    if (!pool.length) return fresh[0] ?? others[0] ?? null;
    const k = pool[Math.floor(rnd() * pool.length)];
    const label = g.nameOf(k) + ' · ' + (k.shiny ? 'Shiny-' : '') + KIND_NAME[k.kind] + (k.trait ? ' · ' + TRAIT_NAME[k.trait] : '');
    return { kind: 'krumel', k, pos: () => (g.krumel.includes(k) ? [k.x, k.y] : null), z: 0, label, dur: CINE_SHOT };
  }

  private begin(s: Shot) {
    const g = this.g;
    // Zoom je Art relativ zu „ein Krümel mit Umgebung“ (wie der alte Kino-Modus)
    const b = g.bounds(), base = Math.max(1.5, (b.x1 - b.x0) / (BLOCK * 18));
    s.z = base * ZOOM_OF[s.kind];
    this.shot = s;
    this.t = 0;
    this.from = { x: g.camX, y: g.camY, z: g.userZoom };
    this.u = 0;
    this.lastKind = s.kind;
    g.follow = s.k ?? null;
  }

  /** Läuft jedes Bild, solange der Kino-Modus an ist. */
  update(dt: number) {
    const g = this.g;
    let s = this.shot;
    if (!s || this.t >= s.dur || !s.pos()) {
      const n = this.pick();
      if (!n) { this.stop(); return; }
      this.begin(n);
      s = n;
    }
    this.t += dt;
    const p = s.pos();
    if (!p) return;
    if (this.u < 1) {
      // Überfahrt: rauszoomen, rüberfahren, bei der Ankunft reinzoomen
      this.u = Math.min(1, this.u + dt / CINE_TRAVEL);
      const e = ease(this.u);
      const far = Math.max(1, Math.min(this.from.z, s.z) * 0.45);
      const dip = Math.sin(Math.PI * this.u);
      g.camX = this.from.x + (p[0] - this.from.x) * e;
      g.camY = this.from.y + (p[1] - this.from.y) * e;
      const base = this.from.z + (s.z - this.from.z) * e;
      g.userZoom = base + (far - base) * dip * 0.85;
      if (this.u >= 1 && s.label && s.kind !== 'pet' && s.kind !== 'villager') g.float(p[0], p[1] - 16, s.label, '#ffffff', 6);
      return;
    }
    // angekommen: sanft dranbleiben, ganz langsam etwas näher ran
    const k = Math.min(1, dt * 2);
    g.camX += (p[0] - g.camX) * k;
    g.camY += (p[1] - g.camY) * k;
    const want = s.z * (1 + 0.12 * Math.min(1, this.t / s.dur));
    g.userZoom += (want - g.userZoom) * Math.min(1, dt * 0.8);
  }
}
