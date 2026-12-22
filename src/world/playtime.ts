/**
 * Runde 34 „Spielecke“ (Wunsch der Person): Krümel machen ab und zu eine Spielpause und sind dafür stärker.
 * Die Regel (wann, wie lange, wie viel stärker) steht in `game.updateKrumel` und `data/playtime.ts` und läuft auch im Bot.
 * Hier nur die Optik (nie im Bot): zur nächsten Spielecke laufen, Platz in der Reihe (Wippe, Ball, Fangen),
 * Wippe und Ballkiste zeichnen, Bälle fliegen lassen. Alles aus Zeit und Hash, kein `rnd()`.
 */
import type { Game, Krumel } from './game';
import { BLOCK, GROUND_Y } from './field';
import { h3 } from './ambience';
import { campAt } from './cavelife';
import { glow } from './glow';
import { ballArc, playRole, playSlot, playSpotAt, PLAY_REACH, PLAY_WALK, seesawTilt } from '../data/playtime';

/** Höchstens so viele Krümel je Spielecke, der Rest spielt an Ort und Stelle. */
const SPOT_MAX = 8;
/** So nah (px) müssen zwei Krümel stehen, die an Ort und Stelle Ball spielen. */
const MATE_DIST = 44;

const OUT = '#170d1c';
const WOOD = ['#4a2f2a', '#7a4e36', '#a8724a', '#c89466'];
const BALLS = [['#b8524c', '#e08a72'], ['#5a7ab8', '#8fb0e0'], ['#c8a04a', '#ecd38a'], ['#6a9a5a', '#9cc888']];

interface Spot { x: number; y: number; floor: number; left: boolean; right: boolean; n: number; seed: number }

export class Playground {
  /** besetzte Spielecken dieses Bildes (Schlüssel = Zelle) */
  private spots = new Map<number, Spot>();
  /** Ball-Partner an Ort und Stelle (links → rechts) */
  private mates = new Map<Krumel, Krumel>();
  private mateOf = new Map<Krumel, Krumel>();

  /** Leistung Runde 34: Wippe/Kiste/Laterne als kleine Bilder (je Neigungs-Muster bzw. Kisten-Farbe), statt je Bild ~100 Einzelpixel */
  private sprites = new Map<string, HTMLCanvasElement>();

  constructor(private g: Game) {}

  private sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
    let c = this.sprites.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = w; c.height = h;
      paint(c.getContext('2d')!);
      this.sprites.set(key, c);
    }
    return c;
  }

  private free = (x: number, y: number) => { const f = this.g.field, i = f.at(x, y); return i >= 0 && !f.isAlive(i) && !f.solid[i]; };
  private base(cy: number) { const f = this.g.field; return f.rowDepth(cy) * 1000 + f.layer * 37; }

  /** Spielecke an Zelle (x, y)? (mit Lager in der Nähe fast immer) */
  spotAt(x: number, y: number): boolean {
    const f = this.g.field, base = this.base(y);
    // Leistung: zuerst, was fast jede Zelle ausschließt (Bedingungen aus playSpotAt: drei freie Zellen mit Boden, Luft darüber)
    for (let d = -1; d <= 1; d++) if (!this.free(x + d, y) || (y < f.rows - 1 && this.free(x + d, y + 1))) return false;
    if (!this.free(x, y - 1)) return false;
    if (this.g.rockscape?.sceneNear(x, y)) return false; // Runde 36: Szenen-Vorlage hat den Platz
    let camp = false;
    for (let d = -3; d <= 2 && !camp; d++) camp = !!campAt(x + d, y, base, this.free, f.rows);
    return playSpotAt(x, y, base + y, this.free, f.rows, camp);
  }

  /** Nächste Spielecke in derselben Reihe mit offenem Weg: Zelle oder -1. */
  private findSpot(k: Krumel): number {
    const f = this.g.field;
    if (k.y < GROUND_Y + BLOCK) return -1;
    const cx = Math.floor((k.x - f.left) / BLOCK), cy = Math.floor(k.y / BLOCK);
    if (cy < 1 || cy >= f.rows) return -1;
    for (let r = 0; r <= PLAY_REACH; r++) {
      for (const x of r ? [cx - r, cx + r] : [cx]) {
        let open = true;
        for (let s = Math.min(x, cx); s <= Math.max(x, cx); s++) if (!this.free(s, cy)) { open = false; break; }
        if (open && this.spotAt(x, cy)) return f.at(x, cy);
      }
    }
    // keine feste Spielecke in der Nähe: zu Freunden, die hier schon spielen, sonst selbst einen Spielkreis aufmachen
    for (const o of this.g.krumel) {
      if (o === k || !o.playing || o.rest <= 0 || !(o.playX === o.playX) || o.playX === undefined || Math.abs(o.y - k.y) > 6) continue;
      const ox = Math.floor((o.playX - f.left) / BLOCK);
      if (Math.abs(ox - cx) > PLAY_REACH) continue;
      let open = true;
      for (let s = Math.min(ox, cx); s <= Math.max(ox, cx); s++) if (!this.free(s, cy)) { open = false; break; }
      if (open) return f.at(ox, cy);
    }
    const floor = (x: number) => cy >= f.rows - 1 || !this.free(x, cy + 1);
    if (this.free(cx, cy) && floor(cx) && ((this.free(cx - 1, cy) && floor(cx - 1)) || (this.free(cx + 1, cy) && floor(cx + 1)))) return f.at(cx, cy);
    return -1;
  }

  /** Spielraum um eine Zelle: offene Zellen mit Boden, höchstens 2 je Seite (px links/rechts der Mitte). */
  private span(key: number): [number, number] {
    const f = this.g.field, x = f.x(key), y = f.y(key);
    const ok = (xx: number) => this.free(xx, y) && (y >= f.rows - 1 || !this.free(xx, y + 1));
    let l = 0, r = 0;
    while (l < 2 && ok(x - l - 1)) l++;
    while (r < 2 && ok(x + r + 1)) r++;
    return [-(l * BLOCK + 8), r * BLOCK + 8];
  }

  /** Einmal je Bild (nur mit Grafik): wer spielt wo, welcher Platz, wer spielt mit wem Ball. */
  update() {
    const g = this.g, f = g.field, t = g.time;
    if (g.playOn && g.s.tips && !g.s.tips.spielecke && g.krumel.some(k => k.playing)) {
      g.s.tips.spielecke = 1; // einmal erklären, bleibt für immer
      g.rewards.toast({ text: 'Spielecke!', sub: 'Krümel spielen ab und zu (Ball, Wippe, Fangen) und graben danach kräftiger.', color: '#e8b070' });
    }
    this.spots.clear(); this.mates.clear(); this.mateOf.clear();
    const at = new Map<number, Krumel[]>(), loose: Krumel[] = [];
    for (const k of g.krumel) {
      if (!k.playing || k.rest <= 0 || k.playX === undefined) continue;
      if (k.playX === k.playX) {
        const key = f.at(Math.floor((k.playX - f.left) / BLOCK), Math.floor(k.y / BLOCK));
        if (key >= 0) { let l = at.get(key); if (!l) at.set(key, l = []); l.push(k); continue; }
      }
      loose.push(k);
    }
    for (const [key, list] of at) {
      list.sort((a, b) => a.phase - b.phase);
      const [sx, sy] = f.center(key);
      const sp: Spot = { x: sx, y: sy, floor: f.y(key) * BLOCK + BLOCK, left: false, right: false, n: list.length, seed: key };
      // feste Spielecke: Wippe, Ball, Fangen; Spielkreis ohne Wippe: gleich Ball und Fangen, im Platz, den der Gang hergibt
      const fixed = this.spotAt(f.x(key), f.y(key)), [lo, hi] = this.span(key);
      list.forEach((k, n0) => {
        if (n0 >= SPOT_MAX) { k.playX = NaN; loose.push(k); return; }
        const n = fixed ? n0 : n0 + 2;
        k.playN = n;
        k.playGo = sx + Math.max(lo, Math.min(hi, playSlot(n, t + (key % 7)) * (fixed ? 1 : 0.7)));
        const there = Math.abs(k.x - k.playGo) < 2;
        if (there && n === 0) sp.left = true;
        if (there && n === 1) sp.right = true;
      });
      this.spots.set(key, sp);
    }
    // an Ort und Stelle: Nachbarn in derselben Reihe spielen sich den Ball zu
    loose.sort((a, b) => (a.y - b.y) || (a.x - b.x));
    for (let i = 0; i + 1 < loose.length; i++) {
      const a = loose[i], b = loose[i + 1];
      if (Math.abs(a.y - b.y) < 6 && b.x - a.x > 10 && b.x - a.x < MATE_DIST) { this.mates.set(a, b); this.mateOf.set(b, a); i++; }
    }
  }

  /** Pausen-Schritt (nur mit Grafik): zur Spielecke laufen und den Platz halten. */
  step(k: Krumel, dt: number) {
    const g = this.g;
    if (k.playX === undefined) {
      const c = this.findSpot(k);
      k.playX = c >= 0 ? g.field.center(c)[0] : NaN;
      k.playN = 0; k.playGo = k.playX;
    }
    if (k.playX === k.playX && k.playGo !== undefined) {
      const d = k.playGo - k.x;
      if (Math.abs(d) > 0.6) {
        const role = playRole(k.playN ?? 0), sp = role === 'fangen' ? PLAY_WALK * 1.3 : PLAY_WALK;
        k.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
        k.vx = Math.sign(d) * sp;
        // der Weg hin (und später zurück) geht von der Spielzeit ab, damit es mit Grafik nicht länger dauert als im Bot
        if (role !== 'fangen') k.rest -= dt;
        return;
      }
      // angekommen: zur Mitte schauen (Wippe/Ball), Fänger schauen in Laufrichtung
      k.vx = k.x < k.playX ? 0.1 : -0.1;
      return;
    }
    const m = this.mates.get(k) ?? this.mateOf.get(k);
    if (m) k.vx = m.x > k.x ? 0.1 : -0.1;
  }

  /** Animation beim Spielen ('' = normale Wahl, z. B. Laufen). */
  anim(k: Krumel, moving: boolean, has: (n: string) => boolean): string {
    if (moving) return '';
    const pick = (...n: string[]) => n.find(has) ?? '';
    if (k.playX === k.playX && k.playX !== undefined) {
      const role = playRole(k.playN ?? 0);
      if (role === 'wippe') return pick('sit', 'idle');
      if (role === 'ball') return !this.pairOf(k) ? pick(['juggle', 'kick', 'dance'][k.vari % 3], 'idle') : this.catching(k) ? pick('cheer', 'idle') : pick('idle');
      return pick('cheer', 'idle');
    }
    if (this.mates.has(k) || this.mateOf.has(k)) return this.catching(k) ? pick('cheer', 'idle') : pick('idle');
    return pick(['juggle', 'kick', 'dance'][k.vari % 3], 'dance', 'idle');
  }

  /** Höhe auf der Wippe (px, negativ = oben). */
  lift(k: Krumel): number {
    if (!(k.playX === k.playX) || k.playX === undefined || playRole(k.playN ?? 0) !== 'wippe') return 0;
    const f = this.g.field, key = f.at(Math.floor((k.playX - f.left) / BLOCK), Math.floor(k.y / BLOCK));
    const sp = this.spots.get(key);
    if (!sp || Math.abs(k.x - (k.playGo ?? k.x)) > 2) return 0;
    const tilt = seesawTilt(sp.left, sp.right, this.g.time, sp.seed);
    // linke Seite unten bei tilt < 0
    return (k.playN === 0 ? -tilt : tilt) * -3 - 2;
  }

  /** Ball gerade bei diesem Krümel? (kurz jubeln beim Fangen) */
  private catching(k: Krumel): boolean {
    const pair = this.pairOf(k);
    if (!pair) return false;
    const { q } = ballArc(this.g.time + pair.seed);
    return pair.a === k ? q < 0.1 : q > 0.9;
  }

  private pairOf(k: Krumel): { a: Krumel; b: Krumel; seed: number } | null {
    const m = this.mates.get(k);
    if (m) return { a: k, b: m, seed: (k.phase * 7) % 3 };
    const o = this.mateOf.get(k);
    if (o) return { a: o, b: k, seed: (o.phase * 7) % 3 };
    if (k.playX === k.playX && k.playX !== undefined && playRole(k.playN ?? 0) === 'ball') {
      const want = k.playN === 2 ? 3 : 2;
      for (const o2 of this.g.krumel) {
        if (o2 === k || !o2.playing || o2.playX !== k.playX || o2.playN !== want || Math.abs(o2.y - k.y) > 6) continue;
        if (Math.abs(o2.x - (o2.playGo ?? o2.x)) > 2 || Math.abs(k.x - (k.playGo ?? k.x)) > 2) return null;
        const a = k.x < o2.x ? k : o2, b = a === k ? o2 : k;
        return { a, b, seed: (k.playX % 5) };
      }
    }
    return null;
  }

  /** Wippe, Ballkiste und Laterne je sichtbarer Spielecke (vor den Krümeln). */
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, v = g.view, t = g.time;
    if (!g.playOn || g.zoom < 0.9 || v.y1 < 0 || v.y0 > f.height) return;
    const c0 = Math.max(1, Math.floor((v.x0 - f.left) / BLOCK)), c1 = Math.min(f.cols - 2, Math.floor((v.x1 - f.left) / BLOCK));
    const r0 = Math.max(1, Math.floor(v.y0 / BLOCK)), r1 = Math.min(f.rows - 1, Math.floor(v.y1 / BLOCK));
    if (c0 > c1 || r0 > r1 || (c1 - c0 + 1) * (r1 - r0 + 1) > 6000) return;
    for (let y = r0; y <= r1; y++) {
      for (let x = c0; x <= c1; x++) {
        if (!this.free(x, y) || !this.spotAt(x, y)) continue;
        const i = f.at(x, y), [cx] = f.center(i), floor = y * BLOCK + BLOCK;
        if (g.fogAt(cx, floor - 6)) continue;
        const sp = this.spots.get(i);
        const tilt = sp ? seesawTilt(sp.left, sp.right, t, sp.seed) : seesawTilt(false, false, t, i);
        this.drawLantern(ctx, cx - 22, floor, t, i);
        this.drawSeesaw(ctx, cx, floor, tilt);
        this.drawCrate(ctx, cx + 21, floor, i);
      }
    }
  }

  /** Bälle (nach den Krümeln, damit sie vorne fliegen). */
  renderFront(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    if (!g.playOn || g.zoom < 0.9) return;
    const done = new Set<Krumel>();
    for (const k of g.krumel) {
      if (!k.playing || k.rest <= 0 || done.has(k) || !g.inView(k.x, k.y, 40)) continue;
      const p = this.pairOf(k);
      if (p) {
        done.add(p.a); done.add(p.b);
        const { q, h } = ballArc(g.time + p.seed);
        const x = p.a.x + 4 + (p.b.x - p.a.x - 8) * q, y = (p.a.y + (p.b.y - p.a.y) * q) - 7 - h;
        if (!g.fogAt(x, y)) this.drawBall(ctx, x, y, ((Math.floor(p.seed + p.a.phase) % BALLS.length) + BALLS.length) % BALLS.length);
      }
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, c: number) {
    const X = Math.round(x) - 2, Y = Math.round(y) - 2, [fill, hi] = BALLS[c] ?? BALLS[0];
    ctx.fillStyle = OUT;
    ctx.fillRect(X + 1, Y, 3, 5); ctx.fillRect(X, Y + 1, 5, 3);
    ctx.fillStyle = fill;
    ctx.fillRect(X + 1, Y + 1, 3, 3);
    ctx.fillStyle = hi;
    ctx.fillRect(X + 1, Y + 1, 1, 1);
    // kleiner Schatten am Boden fehlt absichtlich: der Ball fliegt über Krümel-Höhe
  }

  /** Wippe als Bild: Schlüssel = Pixel-Versatz je Brett-Spalte (nur wenige Muster). */
  private drawSeesaw(ctx: CanvasRenderingContext2D, cx: number, floor: number, tilt: number) {
    let key = 'w';
    for (let dx = -14; dx <= 14; dx += 1) key += Math.round(dx / 14 * tilt * 3) + 3;
    key += ':' + Math.round(-tilt * 3) + ':' + Math.round(tilt * 3) + ':' + Math.round(-10 / 14 * tilt * 3) + ':' + Math.round(10 / 14 * tilt * 3);
    const img = this.sprite(key, 34, 18, c => this.paintSeesaw(c, 17, 17, tilt));
    ctx.drawImage(img, Math.round(cx) - 17, floor - 17);
  }

  /** Wippe: Bock in der Mitte, Brett 23 px, neigt sich (-1 = links unten). Pixel mit dunklem Rand. */
  private paintSeesaw(ctx: CanvasRenderingContext2D, cx: number, floor: number, tilt: number) {
    const px = Math.round(cx);
    // Schatten
    ctx.fillStyle = 'rgba(4,1,10,0.3)';
    ctx.fillRect(px - 15, floor - 1, 30, 1);
    // Bock (Dreieck) mit Rand
    for (let r = 0; r < 5; r++) {
      const w = 1 + r * 2;
      ctx.fillStyle = OUT; ctx.fillRect(px - r - 1, floor - 5 + r, w + 2, 1);
      ctx.fillStyle = r < 2 ? WOOD[2] : WOOD[1]; ctx.fillRect(px - r, floor - 5 + r, w, 1);
    }
    ctx.fillStyle = OUT; ctx.fillRect(px - 1, floor - 6, 3, 1);
    // Brett: je Spalte eine Höhe, dunkler Rand oben/unten, Holz innen, Griffe an den Enden
    const half = 14, top = floor - 7;
    for (let dx = -half; dx <= half; dx++) {
      const yy = top + Math.round(dx / half * tilt * 3);
      ctx.fillStyle = OUT; ctx.fillRect(px + dx, yy - 1, 1, 4);
      ctx.fillStyle = Math.abs(dx) % 6 === 0 ? WOOD[1] : WOOD[3]; ctx.fillRect(px + dx, yy, 1, 1);
      ctx.fillStyle = WOOD[2]; ctx.fillRect(px + dx, yy + 1, 1, 1);
    }
    ctx.fillStyle = OUT;
    ctx.fillRect(px - half - 1, top + Math.round(-tilt * 3) - 1, 1, 4);
    ctx.fillRect(px + half + 1, top + Math.round(tilt * 3) - 1, 1, 4);
    for (const s of [-1, 1]) {
      const gx = px + s * 10, gy = top + Math.round(s * 10 / half * tilt * 3);
      ctx.fillStyle = OUT; ctx.fillRect(gx - 1, gy - 4, 3, 3);
      ctx.fillStyle = WOOD[2]; ctx.fillRect(gx, gy - 3, 1, 2);
    }
  }

  private drawCrate(ctx: CanvasRenderingContext2D, x: number, floor: number, seed: number) {
    const img = this.sprite('k' + (seed % BALLS.length), 12, 12, c => this.paintCrate(c, 6, 12, seed));
    ctx.drawImage(img, Math.round(x) - 6, floor - 12);
  }

  /** Ballkiste: kleine Holzkiste, oben schauen zwei bunte Bälle heraus. */
  private paintCrate(ctx: CanvasRenderingContext2D, x: number, floor: number, seed: number) {
    const X = Math.round(x) - 4, Y = floor - 6;
    ctx.fillStyle = 'rgba(4,1,10,0.3)'; ctx.fillRect(X - 1, floor - 1, 10, 1);
    const a = BALLS[seed % BALLS.length], b = BALLS[(seed + 1) % BALLS.length];
    ctx.fillStyle = OUT; ctx.fillRect(X + 1, Y - 3, 3, 4); ctx.fillRect(X + 4, Y - 2, 3, 3);
    ctx.fillStyle = a[0]; ctx.fillRect(X + 2, Y - 2, 1, 2);
    ctx.fillStyle = b[0]; ctx.fillRect(X + 5, Y - 1, 1, 1);
    ctx.fillStyle = a[1]; ctx.fillRect(X + 2, Y - 2, 1, 1);
    ctx.fillStyle = OUT; ctx.fillRect(X, Y, 8, 6);
    ctx.fillStyle = WOOD[1]; ctx.fillRect(X + 1, Y + 1, 6, 4);
    ctx.fillStyle = WOOD[2]; ctx.fillRect(X + 1, Y + 1, 6, 1); ctx.fillRect(X + 1, Y + 3, 6, 1);
    ctx.fillStyle = WOOD[0]; ctx.fillRect(X + 3, Y + 1, 1, 4);
  }

  /** Kleine Laterne auf einem Stab: warmes, ruhiges Licht für die Spielecke (kein Flackern). */
  private drawLantern(ctx: CanvasRenderingContext2D, x: number, floor: number, t: number, seed: number) {
    const X = Math.round(x);
    ctx.drawImage(this.sprite('l', 5, 16, c => {
      c.fillStyle = OUT; c.fillRect(1, 5, 3, 11);
      c.fillStyle = WOOD[1]; c.fillRect(2, 6, 1, 10);
      c.fillStyle = OUT; c.fillRect(0, 0, 5, 6);
    }), X - 2, floor - 16);
    const a = 0.85 + 0.08 * Math.sin(t * 1.4 + h3(seed, 2) * 6);
    ctx.fillStyle = `rgba(255,176,96,${a.toFixed(2)})`; ctx.fillRect(X - 1, floor - 15, 3, 4);
    ctx.fillStyle = 'rgba(255,228,170,0.95)'; ctx.fillRect(X, floor - 14, 1, 2);
    glow(ctx, X + 0.5, floor - 13, 14, '255,170,90', 0.22);
  }
}
