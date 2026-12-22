/**
 * Runde 49: Riesen-Geode im Feld (Regeln und Zahlen: data/geode.ts, Knopf „Geode offen“: ui/geode.ts).
 * Geschlossen ist sie eine große Form (Field.knolle): freigraben, dann bricht sie am Stück auf. Danach stehen sechs
 * Kristalle in der Höhlung, drei davon nimmt man per Klick, sonst nach einer Weile die Krümel. Ohne Grafik sofort.
 */
import { artFor, GEODE_H, GEODE_W, geodeArt, geodeDue, GNADE_SEC, herzOf, lohn, selfOrder, SELF_SEC, SELF_STEP, WAHL, type Knolle } from '../data/geode';
import { drawSprite } from '../assets';
import { oreTxt } from '../coins';
import { packCost } from '../data/cards';
import { isUnlocked } from '../data/unlocks';
import { sfx } from '../sfx';
import { BLOCK, type Field } from './field';
import type { Game } from './game';
import { glow } from './glow';
import { outlined } from './label';

/** Standplätze der Kristalle in der Höhlung (Fuß, Bild-Pixel ab linker oberer Ecke): hinten drei, vorne drei. */
const PLATZ: [number, number][] = [[47, 62], [73, 56], [99, 63], [39, 86], [70, 92], [102, 88]];
const KW = 22, KH = 30;
/** Takt des Glimmens: normale Kristalle einmal, das Herz zweimal kurz hintereinander. */
const GLIMM = 5.2;
const NOTE_SEC = 3.2;

export class Geode {
  /** Kristall unter der Maus (-1 = keiner) */
  over = -1;
  private next = 0;
  private gnade = GNADE_SEC;
  /** frisch aufgebrochen bzw. fertig: Sekunden seitdem, nur Optik */
  private since = 99;
  private end = 0;
  private field: Field | null = null;
  /** Was ein Kristall gebracht hat, steht kurz an seinem Platz. */
  private notes: { x: number; y: number; t: number; lines: string[]; color: string }[] = [];

  constructor(private g: Game) {}

  get now(): Knolle | undefined { return this.g.field.knolle; }
  /** Offen und es darf noch gewählt werden */
  get open(): boolean { const k = this.now; return !!k?.auf && k.picks.length < WAHL; }
  /** Sekunden, bis die Krümel selbst zugreifen */
  get left(): number { const l = Math.max(0, SELF_SEC - (this.now?.t || 0)); return this.g.clearT >= 0 ? Math.min(l, this.gnade) : l; }
  /** Ebene ist geschafft, aber jemand ist da und darf noch wählen: kurz warten (höchstens GNADE_SEC). */
  get holds(): boolean { return !this.g.headless && this.g.clearT >= 0 && this.open && this.gnade > 0 && this.g.afkT < 45; }
  /** Mitte in Welt-Koordinaten */
  center(k = this.now!): [number, number] { return [this.g.field.left + (k.x + GEODE_W / 2) * BLOCK, (k.y + GEODE_H / 2) * BLOCK]; }

  /** Neue Ebene: Kommt hier eine Geode? */
  plant() {
    const g = this.g, f = g.field, s = g.s;
    if (!geodeDue(s.run.geode, f.depth0 + f.span, s.totals.playSec, f.layer)) return;
    const st = s.run.geode ?? { n: 0, at: 0, layer: 0, herz: 0, own: 0 };
    if (!f.plantGeode(artFor(st.n))) return;
    s.run.geode = st;
    st.n++; st.at = s.totals.playSec; st.layer = f.layer;
  }

  update(dt: number) {
    const g = this.g, f = g.field, k = f.knolle;
    if (f !== this.field) { this.field = f; this.over = -1; this.next = 0; this.gnade = GNADE_SEC; this.since = 99; this.end = 0; this.notes = []; }
    if (!k) return;
    if (this.notes.length) { for (const n of this.notes) n.t += dt; this.notes = this.notes.filter(n => n.t < NOTE_SEC); }
    this.since += dt;
    if (!k.auf) {
      // Sicherheitsnetz: alle Zellen einzeln weggesprengt
      if (f.appear >= 1 && !f.knolleCells().some(c => f.isAlive(c))) this.burst(f);
      return;
    }
    if (k.picks.length >= WAHL) { this.end += dt; return; }
    k.t = (k.t || 0) + dt;
    // Ebene geschafft: der Rest wird noch schnell eingesammelt, nichts geht verloren
    const eilig = g.clearT >= 0 && !this.holds;
    if (this.holds) this.gnade = Math.max(0, this.gnade - dt);
    if (k.t < SELF_SEC && !eilig) return;
    this.next -= dt;
    while (this.next <= 0 && k.picks.length < WAHL) { this.self(k); this.next += eilig ? 0.15 : SELF_STEP; }
  }
  private self(k: Knolle) { const i = selfOrder(k.seed).find(q => !k.picks.includes(q)); if (i !== undefined) this.take(k, i, false); }

  /** Die Knolle ist aufgebrochen */
  burst(f: Field) {
    const g = this.g, k = f.knolle;
    if (!k || k.auf) return;
    k.auf = true; k.t = 0;
    if (g.headless) { while (k.picks.length < WAHL) this.self(k); return; }
    this.since = 0; this.next = 0;
    const [x, y] = this.center(k), a = geodeArt(k.art);
    g.sparkle(x, y, 26);
    g.shake = Math.max(g.shake, 4);
    if (g.onScreen(x, y)) { sfx('giga'); sfx('chime'); }
    g.rewards.toast({ text: 'Die Geode ist offen!', sub: `${a.name}: Wähle ${WAHL} Kristalle.`, color: a.color });
  }

  private take(k: Knolle, i: number, own: boolean) {
    const g = this.g, s = g.s, p = lohn(k, i, own), herz = i === herzOf(k.seed), a = geodeArt(k.art), [x, y] = this.foot(k, i);
    k.picks.push(i);
    const st = s.run.geode;
    if (st) { if (herz) st.herz++; if (own) st.own++; }
    const parts: string[] = [];
    // was es noch nicht gibt, wird zu Erz
    let ore = p.oreSec || 0;
    if (p.los) { if (g.luck.ticketsOn()) { g.luck.addTicket(p.los, x, y); parts.push(p.los > 1 ? `${p.los} Rubbellose` : 'Rubbellos'); } else ore += 30 * p.los; }
    if (p.packFrac) {
      if (isUnlocked(s, 'packs')) {
        const n = Math.max(1, Math.round(packCost(s.packsOpened + s.packs, g.st.packDiscount) * p.packFrac));
        g.addShards(n / Math.max(1e-9, g.st.shardMult * g.rewards.shardMult()), x, y); parts.push(oreTxt(n, 'Splitter'));
      } else ore += 130 * p.packFrac;
    }
    if (p.stein) { if (isUnlocked(s, 'dorf')) { s.mats.stein = (s.mats.stein || 0) + p.stein; parts.push(`${p.stein} Stein`); } else ore += 10; }
    if (p.balls) { g.rainBalls(p.balls, Math.max(1, g.px.avgBall) * p.balls); parts.push(`${p.balls} Kugeln`); }
    if (ore) { const v = g.px.oreFor(ore, 1); g.addOre(v, x, y, true); parts.unshift(oreTxt(v)); }
    if (g.headless) return;
    g.sparkle(x, y - 12, herz ? 18 : 6);
    if (herz) g.ring(x, y - 12, a.color, 34);
    // eigene Schrift statt Schwebe-Text: bleibt länger stehen und fällt im Gedränge nicht weg
    this.notes = this.notes.filter(n => Math.abs(n.y - y + 9) > 14 || Math.abs(n.x - x) > 60);
    this.notes.push({ x, y: y - 9, t: 0, lines: herz ? ['Herzkristall!', '+' + parts.join(', ')] : ['+' + parts.join(', ')], color: herz ? '#fff1cf' : a.color });
    if (g.onScreen(x, y)) { if (herz) sfx('ultra'); else sfx('klang', 1 + (i % 3) * 0.125); }
    if (k.picks.length >= WAHL) { this.end = 0; this.over = -1; }
  }

  // ------------------------------------------------------------------ Klick und Maus
  private foot(k: Knolle, i: number): [number, number] { return [this.g.field.left + k.x * BLOCK + PLATZ[i][0], k.y * BLOCK + PLATZ[i][1]]; }
  private at(x: number, y: number): number {
    const k = this.now;
    if (!k || !this.open || this.g.field !== this.field) return -1;
    for (let i = PLATZ.length - 1; i >= 0; i--) {
      const [fx, fy] = this.foot(k, i);
      if (!k.picks.includes(i) && Math.abs(x - fx) <= KW / 2 + 1 && y <= fy + 3 && y >= fy - KH) return i;
    }
    return -1;
  }
  click(x: number, y: number): boolean {
    const i = this.at(x, y);
    if (i < 0) return false;
    this.take(this.now!, i, true);
    this.over = -1;
    return true;
  }
  hover(x: number, y: number): boolean { return (this.over = this.at(x, y)) >= 0; }

  // ------------------------------------------------------------------ Bild
  /** 0..1: Glimmen von Kristall i. Das Herz glimmt doppelt. */
  private glimm(k: Knolle, i: number): number {
    const t = (this.g.time + i * 0.83) % GLIMM, puls = (q: number) => Math.max(0, 1 - Math.abs(t - q) / 0.34);
    return Math.max(puls(0.5), i === herzOf(k.seed) ? puls(1.25) : 0);
  }
  private shown(k: Knolle): boolean { return this.g.inView(...this.center(k), 90); }
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, k = f.knolle;
    if (!k || !this.shown(k)) return;
    const [x, y] = this.center(k);
    if (!k.auf) {
      if (f.appear < 1 && !f.built(f.at(k.x + 4, k.y))) return;
      const c = f.knolleCells().find(q => f.isAlive(q));
      if (c === undefined) return;
      const rest = f.hp[c] / f.maxHp[c];
      const j = f.flash[c] > 0.5 ? Math.sin(g.time * 60) * 0.5 : 0; // zittert leicht, wenn gerade gehauen wird
      drawSprite(ctx, 'geode', `zu_${k.art}`, 0, x + Math.round(j), y, { frame: rest > 0.7 ? 0 : rest > 0.35 ? 1 : 2 });
      return;
    }
    if (this.open || this.notes.length) g.ambience.lights.push([x, y, 92], [x, y - 58, 60]); // die Höhlung und ihre Beschriftung sind gut zu sehen
    drawSprite(ctx, 'geode', `auf_${k.art}`, 0, x, y);
    const fade = k.picks.length < WAHL ? 1 : Math.max(0, 1 - Math.max(0, this.end - 1.6) / 1.4);
    if (!fade) return;
    const done = k.picks.length >= WAHL;
    for (let i = 0; i < PLATZ.length; i++) {
      if (k.picks.includes(i)) continue;
      const [fx, fy] = this.foot(k, i), up = Math.min(1, Math.max(0, (this.since - 0.25 - i * 0.12) / 0.35));
      if (!up) continue;
      const herz = done && i === herzOf(k.seed), hop = this.over === i ? 2 : 0;
      drawSprite(ctx, 'geode_kristall', `${k.art}${herz ? '_herz' : i % 3}`, 0, fx, fy - KH / 2 + 1 - hop + Math.round((1 - up) * 8), { alpha: fade * up * (done && !herz ? 0.45 : 1) });
      if (done) continue;
      // Glimmen: ein kleiner Pixel-Stern wandert auf der Spitze
      const gl = this.glimm(k, i), sy = Math.round(fy - 20 - hop), sx = Math.round(fx);
      if (gl > 0.05) {
        ctx.globalAlpha = gl * 0.85; ctx.fillStyle = '#fff1cf';
        const r = gl > 0.6 ? 3 : 2;
        ctx.fillRect(sx - r, sy, r * 2 + 1, 1); ctx.fillRect(sx, sy - r, 1, r); ctx.fillRect(sx, sy + 1, 1, r);
        ctx.globalAlpha = 1;
      }
    }
  }
  /** Beschriftung über den Krümeln */
  renderFront(ctx: CanvasRenderingContext2D) {
    const k = this.now;
    if (!k?.auf || !this.shown(k) || this.since < 1) return;
    ctx.font = '7px Silkscreen, monospace'; ctx.textAlign = 'center';
    for (const n of this.notes) {
      ctx.globalAlpha = Math.min(1, (NOTE_SEC - n.t) * 2); ctx.fillStyle = n.color;
      n.lines.forEach((l, i) => outlined(ctx, l, n.x, n.y + i * 9 - Math.min(6, n.t * 14)));
    }
    ctx.globalAlpha = 1;
    if (!this.open) return;
    const [x] = this.center(k), n = WAHL - k.picks.length;
    ctx.fillStyle = geodeArt(k.art).color;
    outlined(ctx, n > 1 ? `Nimm ${n} Kristalle` : 'Nimm noch einen', x, k.y * BLOCK + 4);
  }
  /** Farbiges Licht: geschlossen ein sanfter Schein, der auch durch den Nebel lockt; offen leuchten die Kristalle. */
  light(d: CanvasRenderingContext2D) {
    const g = this.g, k = this.now;
    if (!k || !this.shown(k)) return;
    const [x, y] = this.center(k), rgb = geodeArt(k.art).rgb, a = Math.min(1, g.field.appear);
    if (!k.auf) { glow(d, x, y, 78, rgb, (0.19 + 0.05 * Math.sin(g.time * 0.9)) * a); return; }
    glow(d, x, y, 84, rgb, 0.16 + 0.3 * Math.max(0, 1 - this.since / 1.4));
    if (!this.open) return;
    for (let i = 0; i < PLATZ.length; i++) if (!k.picks.includes(i)) {
      const [fx, fy] = this.foot(k, i);
      glow(d, fx, fy - 12, 17, rgb, 0.22 + 0.25 * this.glimm(k, i) + (this.over === i ? 0.2 : 0));
    }
  }
}
