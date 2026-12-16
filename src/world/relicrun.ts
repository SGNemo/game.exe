// Runde 20 (Wunsch der Person): Fundstücke zählen erst, wenn ein Krümel sie ins Lager hochgetragen hat.
// Beim Fund freut sich der Krümel kurz (das Fundstück hüpft ihm in die Arme), dann trägt er es sichtbar
// über dem Kopf durch die Gänge nach oben zum Lager im Dorf (ohne Lager: zur Statue am Schacht).
// Erst dort wird es gutgeschrieben, mit kleinem Ankunfts-Moment.
//
// Nie verlieren, nie hängen:
// - Wartende Fundstücke stehen im Spielstand (`s.relicCarry`); ein geladener Spielstand schreibt sie sofort gut
//   (`deserialize`), also auch nach Schließen des Spiels oder offline.
// - Kernbruch/neuer Lauf, Krümel weg, Zeitüberschreitung, kein Träger: sofort gutschreiben.
// - Flucht vor Monstern unterbricht nur; danach trägt der Krümel weiter. Im Grab: sofort gutschreiben.
// - Ohne Grafik (Bot, `headless`) wird wie früher sofort gutgeschrieben: Bot und Balancing bleiben gleich.
import { drawSprite, hasAnim } from '../assets';
import { RARITY } from '../data/cards';
import { RELICS } from '../data/treasure';
import { FC } from './fc';
import type { Game, Krumel } from './game';

/** Länger als so viele Sekunden unterwegs: Fundstück trotzdem gutschreiben. */
export const CARRY_MAX_SEC = 150;
/** So lange freut sich der Krümel nach dem Aufheben, bevor er losläuft. */
export const JOY_SEC = 1.1;
/** Tragen ist schwer: etwas langsamer als sonst (so sieht man den Weg auch). */
export const CARRY_SPEED = 0.55;

interface Run { k: Krumel; id: string; x0: number; y0: number; t: number; walking: boolean }

const BY_ID = new Map(RELICS.map(r => [r.id, r]));

export class RelicRun {
  runs: Run[] = [];
  constructor(private g: Game) {}

  /** Ein Fundstück wurde gefunden. Gibt true zurück, wenn ein Krümel es trägt (sonst gleich gutschreiben). */
  pickUp(id: string, x: number, y: number, k: Krumel | null): boolean {
    const g = this.g;
    if (g.headless || !k || k.mode !== 'work' || k.kind === 'geist' || g.field.appear < 1) return false;
    if (this.runs.some(r => r.k === k)) return false; // trägt schon etwas
    const s = g.s;
    (s.relicCarry ??= []).push(id);
    this.runs.push({ k, id, x0: x, y0: y, t: 0, walking: false });
    k.mode = 'carry';
    k.mining = false; k.target = -1; k.path = []; k.pi = 0; k.rest = 0;
    k.party = JOY_SEC;
    const r = BY_ID.get(id);
    const col = r ? RARITY[r.rarity].color : '#ffd166';
    const big = r?.rarity === 'epic' || r?.rarity === 'legendary';
    g.sparkle(x, y, big ? 26 : 12);
    g.ring(x, y, col, big ? 24 : 14);
    g.float(k.x, k.y - 16, big ? 'WOW!' : ['juhu!', 'oh!', 'schau!'][Math.floor(Math.random() * 3)], FC.talk, 7);
    g.float(x, y - 10, 'Fundstück!', col, 8);
    return true;
  }

  /** Lauf-Schritt eines tragenden Krümels (aus updateKrumel, nur mode 'carry'). */
  step(k: Krumel, sp: number, dt: number) {
    const g = this.g;
    const run = this.runs.find(r => r.k === k);
    if (!run) { k.mode = 'work'; k.retryT = 0; return; }
    run.t += dt;
    if (!run.walking) {
      // kurz freuen, das Fundstück hüpft dabei in die Arme
      k.vx *= 0.7; k.vy *= 0.7;
      if (run.t < JOY_SEC) return;
      run.walking = true;
      k.path = g.pathHome(k, this.destX()); k.pi = 0;
    }
    const gx = k.path[k.pi * 2], gy = k.path[k.pi * 2 + 1];
    if (gx === undefined || run.t > CARRY_MAX_SEC) { this.deliver(run, gx === undefined); return; }
    g.walk(k, gx, gy, sp * CARRY_SPEED * g.kindSpeed(k), dt);
    if (Math.hypot(gx - k.x, gy - k.y) < 2.5) g.portals.next(k);
  }

  /** Jedes Bild: Träger, die nicht mehr tragen (Grab, verschwunden), schreiben gut; nach einer Flucht weitertragen. */
  update() {
    for (const run of [...this.runs]) {
      const k = run.k;
      if (!this.g.krumel.includes(k)) { this.deliver(run, false); continue; }
      if (k.mode === 'carry') continue;
      if (k.mode === 'work') {
        // Flucht vorbei: weitertragen
        k.mode = 'carry'; k.mining = false; k.target = -1;
        k.path = this.g.pathHome(k, this.destX()); k.pi = 0; run.walking = true;
        continue;
      }
      if (k.mode === 'flee') continue;
      this.deliver(run, false);
    }
  }

  /** Alles sofort gutschreiben (neuer Lauf, Kernbruch). */
  flushAll() {
    for (const run of [...this.runs]) this.deliver(run, false);
    // Reste aus dem Spielstand (z. B. vom Hauptmenü übernommen)
    const s = this.g.s;
    for (const id of s.relicCarry ?? []) this.g.creditRelic(id, this.g.field.left, 0, false);
    s.relicCarry = [];
  }

  private deliver(run: Run, arrived: boolean) {
    const g = this.g, s = g.s, k = run.k;
    this.runs.splice(this.runs.indexOf(run), 1);
    const list = s.relicCarry ?? [];
    const at = list.indexOf(run.id);
    if (at >= 0) list.splice(at, 1);
    if (k.mode === 'carry') { k.mode = 'work'; k.retryT = 0; k.target = -1; k.path = []; }
    g.creditRelic(run.id, k.x, k.y - 8, arrived);
    if (arrived) {
      const col = RARITY[BY_ID.get(run.id)?.rarity ?? 'common'].color;
      k.party = 0.9;
      g.float(k.x, k.y - 18, 'ins Lager!', col, 8);
      g.village.placeParty(this.storeKey(), col, false);
    }
  }

  private storeKey() {
    return this.g.village.props.some(p => p.kind === 'storehouse') ? 'storehouse' : 'statue';
  }

  /** Ziel: Lager im Dorf, sonst die Statue neben dem Schacht, sonst der Schacht. */
  destX(): number {
    const props = this.g.village.props;
    const p = props.find(q => q.kind === 'storehouse') ?? props.find(q => q.kind === 'statue') ?? props.find(q => q.kind === 'shaft');
    return p ? p.x : (this.g.field.shaftX0 + this.g.field.shaftX1) / 2;
  }

  /** Fundstück über dem Kopf des Trägers (in der Freu-Zeit fliegt es vom Block in die Arme). dy = Oberkante des Krümels. */
  draw(ctx: CanvasRenderingContext2D, k: Krumel, x: number, top: number, t: number) {
    const run = this.runs.find(r => r.k === k);
    if (!run) return;
    const sheet = hasAnim('relic', run.id) ? 'relic' : 'ore';
    const anim = sheet === 'relic' ? run.id : 'relic';
    const scale = sheet === 'relic' ? 1 : 2;
    let px = x, py = top - 6 + Math.sin(t * 9 + k.phase) * 0.6;
    if (!run.walking) {
      // Bogen vom Block in die Arme, dann hochhalten
      const u = Math.min(1, run.t / 0.45), e = 1 - (1 - u) * (1 - u);
      px = run.x0 + (x - run.x0) * e;
      py = run.y0 + (py - run.y0) * e - Math.sin(u * Math.PI) * 10;
      if (run.t > 0.45) py -= Math.abs(Math.sin((run.t - 0.45) * 9)) * 2; // stolz hochhalten
    }
    const r = BY_ID.get(run.id);
    // kleiner warmer Schein in der Seltenheits-Farbe (gleichmäßig, kein Blinken)
    const cx = Math.round(px), cy = Math.round(py);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = r ? RARITY[r.rarity].color : '#ffd166';
    ctx.fillRect(cx - 9, cy - 4, 18, 8);
    ctx.fillRect(cx - 4, cy - 9, 8, 18);
    ctx.fillRect(cx - 7, cy - 7, 14, 14);
    ctx.globalAlpha = 1;
    drawSprite(ctx, sheet, anim, t, px, py, { smooth: true, scale });
  }
}
