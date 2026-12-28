// Zonen-Leben (Runde 3): Zonen-Erz sammeln (dauerhafte Boni) und Zonen-Ereignisse im Feld:
// Sporenflug, Einsturz, Quelle, Kristallregen, Erzriss und Lava-Fluss. Je Zone ein eigenes Ereignis,
// tiefer kommen auch die Ereignisse der Zonen darüber vor.
import { noteMoment } from '../data/recap';
import { drawSprite, hasAnim } from '../assets';
import { EVENT_DUR_BASE, RARITY_BY_ID, rollEventRarity, STICKERS, stickersOf, ZONE_BY_ORE, ZONE_EVENTS, ZONES, zoneBonusText, zoneLevel, zoneNeed, type EventRarity, type EventRarityDef, type ZoneEventDef, type ZoneEventId } from '../data/zones';
import { fmt } from '../format';
import { isUnlocked } from '../data/unlocks';
import { sfx } from '../sfx';
import { BLOCK, zoneIndex } from './field';
import { glow } from './glow';
import { N, O, S, W, NO, SO, SW, NW, paintLavaCell } from './lavaart';
import { drawTile, TileStore } from './tilestore';
import { FC } from './fc';
import type { Game } from './game';

const rnd = Math.random;
/** Leuchtfarbe (rgb) der Zonen-Erze, für Blöcke und Funken. */
export const ZONE_GLOW: Record<string, string> = {
  bernstein: '255,179,71', jade: '95,211,138', saphir: '90,160,255', rubin: '255,79,109', leerkristall: '185,140,255', sonnenstein: '255,210,63',
};
/** Wert-Faktor der Ereignis-Blöcke. */
export const RUBBLE_VALUE = 3;
export const CRUST_VALUE = 5;
export const RIFT_VALUE = 5;

interface Drop { x: number; y: number; tx: number; ty: number; vy: number; cell: number; kind: 'rock' | 'crystal' }
interface Spore { x: number; y: number; vx: number; vy: number; life: number; ph: number }

interface Active {
  def: ZoneEventDef;
  rarity: EventRarityDef;
  t: number;      // vergangene Zeit
  dur: number;
  power: number;
  // je Ereignis
  cells: number[];          // Quelle: Mittelpunkt; Lava: geflutete Zellen; Einsturz: Ziel-Zellen
  front: number[];          // Lava: nächste Zellen
  y0: number; y1: number;   // Erzriss: Reihen-Band
  acc: number;
}

/** Runde 54: sichtbarer Anteil der Sporen im Sporen-Ereignis (nur Optik; vorher wirkte der Schwarm wie ein Störbild). */
const SPORE_SHOWN = 0.4;

export class ZoneFx {
  active: Active | null = null;
  /** Sekunden bis zum nächsten Ereignis */
  nextT = 60 + rnd() * 60;
  private drops: Drop[] = [];
  private spores: Spore[] = [];
  private lavaSet = new Set<number>();

  constructor(private g: Game) {}

  reset() { this.active = null; this.drops = []; this.spores = []; this.lavaSet.clear(); this.nextT = 60 + rnd() * 60; }
  /** Neues Feld (Ebene geschafft): laufende Feld-Ereignisse enden. */
  onNewField() { this.drops = []; this.lavaSet.clear(); if (this.active && this.active.def.id !== 'spore') this.active = null; }

  // ---------------- Zonen-Erz ----------------
  /** Ein Block aus Zonen-Erz ist zerbrochen: zählen, funkeln, ggf. neue Sammel-Stufe. */
  onZoneOre(ore: string, x: number, y: number, giga: boolean) {
    const z = ZONE_BY_ORE[ore];
    if (!z) return;
    const g = this.g, s = g.s;
    const before = zoneLevel(s.zoneOre[ore] || 0);
    if (!s.zoneGiga) s.zoneGiga = {};
    const stBefore = stickersOf(s.zoneOre[ore] || 0, s.zoneGiga[ore] || 0);
    s.zoneOre[ore] = (s.zoneOre[ore] || 0) + (giga ? 4 : 1);
    if (giga) { s.zoneGiga[ore] = (s.zoneGiga[ore] || 0) + 1; noteMoment(s, 'ore', `Riesenbrocken ${z.oreName}`, 20, z.color); }
    const lvl = zoneLevel(s.zoneOre[ore]);
    // Erz-Album (Runde 7): neuer Sticker = kleine Meldung; volle Seite = großer Moment
    const stAfter = stickersOf(s.zoneOre[ore], s.zoneGiga[ore] || 0);
    if (stAfter > stBefore && isUnlocked(s, 'album')) {
      const st = STICKERS.filter(x => x.has(s.zoneOre[ore], s.zoneGiga[ore] || 0)).pop()!;
      if (stAfter >= STICKERS.length) {
        g.rewards.toast({ text: `Album-Seite ${z.name} voll!`, sub: `${zoneBonusText(z, 1)} extra · für immer`, color: z.color, life: 4 });
        g.ring(x, y, z.color, 44);
        sfx('relic', 1.6);
        g.refreshStats();
      } else g.rewards.toast({ text: `Neuer Sticker: ${st.name}`, sub: `Erz-Album · ${z.oreName} ${stAfter}/${STICKERS.length}`, color: z.color });
    }
    g.sparkle(x, y, 6);
    if (rnd() < 0.5) g.float(x, y - 12, z.oreName + '!', z.color, 7);
    if (lvl > before) {
      g.ring(x, y, z.color, 30);
      g.sparkle(x, y, 30);
      g.banner = { text: `${z.oreName}-Sammlung Stufe ${lvl}!`, sub: `${zoneBonusText(z, lvl)} · für immer · nächste Stufe bei ${fmt(zoneNeed(lvl + 1))}`, life: 3.2, color: z.color };
      sfx('relic', 1.3);
      g.refreshStats();
    }
  }

  // ---------------- Ereignisse ----------------
  /** Wert-Faktor für einen zerbrechenden Block (Erzriss). */
  valueMult(i: number): number {
    const a = this.active;
    if (!a || a.def.id !== 'rift') return 1;
    const y = this.g.field.y(i);
    return y >= a.y0 && y <= a.y1 ? RIFT_VALUE * a.power : 1;
  }
  /** Tempo-Faktor der Krümel (Sporenflug). */
  get speedMult(): number { return this.active?.def.id === 'spore' ? 1 + 0.5 * this.active.power : 1; }

  /** Startet ein Ereignis (Zufall nach Zone, oder gezielt für Tests). */
  start(id?: ZoneEventId, rarity?: EventRarity): boolean {
    const g = this.g, f = g.field;
    if (f.appear < 1) return false;
    if (this.active) this.finish(this.active);
    const z = zoneIndex(Math.max(0, f.depth0 + Math.floor(f.span / 2)));
    if (!id) {
      // meistens das Ereignis der eigenen Zone, manchmal eines von weiter oben
      const zi = z > 0 && rnd() < 0.3 ? Math.floor(rnd() * z) : z;
      id = ZONES[zi].event;
    }
    const def = ZONE_EVENTS[id];
    // Seltenheit: Geschichten bekommen im letzten Kapitel etwas mehr Glück
    const story = g.stories.run;
    const luck = story && story.step >= story.def.steps.length - 1 ? 2 : 1;
    const rar = rarity ? RARITY_BY_ID[rarity] : rollEventRarity(rnd(), luck);
    const a: Active = { def, rarity: rar, t: 0, dur: def.dur * EVENT_DUR_BASE * rar.dur * g.st.eventDur, power: g.st.eventPower * rar.power, cells: [], front: [], y0: 0, y1: 0, acc: 0 };
    const ex = g.exposed();
    if (id === 'quake') {
      // offene Zellen mit Boden darunter: dort landet Geröll
      const open: number[] = [];
      for (let i = 0; i < f.hp.length; i++) {
        if (!f.isOpen(i) || f.build[i] || f.y(i) < 1) continue;
        const below = f.at(f.x(i), f.y(i) + 1);
        if (below >= 0 && !f.isAlive(below) && !f.solid[below]) continue;
        if (this.occupied(i)) continue;
        open.push(i);
      }
      if (open.length < 3) return false;
      const c0 = open[Math.floor(rnd() * open.length)];
      const near = open.filter(i => Math.abs(f.x(i) - f.x(c0)) <= 6 && Math.abs(f.y(i) - f.y(c0)) <= 4);
      const n = Math.min(near.length, 6 + Math.floor(rnd() * 7 * a.power));
      for (let k = 0; k < n; k++) {
        const i = near.splice(Math.floor(rnd() * near.length), 1)[0];
        const [tx, ty] = f.center(i);
        this.drops.push({ x: tx + (rnd() - 0.5) * 20, y: ty - 120 - rnd() * 80, tx, ty, vy: 0, cell: i, kind: 'rock' });
      }
      g.shake = Math.max(g.shake, 8);
    } else if (id === 'spring' || id === 'crystal') {
      if (!ex.length) return false;
      if (id === 'spring') {
        const c = ex[Math.floor(rnd() * ex.length)];
        a.cells = [c];
        const r = 3, x0 = f.x(c), y0 = f.y(c);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r + 1) continue;
          const j = f.at(x0 + dx, y0 + dy);
          if (j >= 0 && f.isMinable(j)) { for (const cc of f.cellsOf(j)) f.hp[cc] = Math.max(1e-9, f.hp[cc] * Math.max(0.15, 0.5 / a.power)); f.flash[j] = 1; }
        }
      }
    } else if (id === 'rift') {
      const y0 = Math.floor(rnd() * Math.max(1, f.rows - 3));
      a.y0 = y0; a.y1 = Math.min(f.rows - 1, y0 + 2);
    } else if (id === 'lava') {
      // Lava quillt an einer offenen Zelle am Rand eines Gangs hervor
      const open: number[] = [];
      for (let i = 0; i < f.hp.length; i++) if (f.isOpen(i) && f.y(i) > 1 && !f.build[i]) open.push(i);
      if (open.length < 4) return false;
      const c = open[Math.floor(rnd() * open.length)];
      a.cells = [c]; a.front = [c]; this.lavaSet = new Set([c]);
    }
    this.active = a;
    if (rar.id === 'normal') g.banner = { text: def.name, sub: def.sub, life: 3, color: def.color, art: 'ereignis' };
    else {
      // seltene Ereignisse: Seltenheit im Titel, in ihrer Farbe, länger zu sehen; ab Episch ein Leucht-Ring übers Feld
      g.banner = { text: `${rar.name}: ${def.name}!`, sub: `${def.sub} · dauert länger, wirkt stärker`, life: rar.id === 'selten' ? 3.5 : 4.5, color: rar.color };
      if (rar.id !== 'selten') {
        g.ring(f.left + f.width / 2, f.height / 2, rar.color, Math.max(60, f.width / 2));
        if (rar.id === 'legendaer') { g.confetti(f.left + f.width / 2, f.height * 0.3, 80); noteMoment(g.s, 'stern', `Legendäres Ereignis: ${def.name}`, 30, rar.color); }
      }
    }
    sfx(id === 'quake' ? 'giga' : 'relic', id === 'quake' ? 0.7 : 1.4);
    g.emit('event', id);
    return true;
  }

  private occupied(i: number): boolean {
    const [cx, cy] = this.g.field.center(i);
    return this.g.krumel.some(k => Math.abs(k.x - cx) < BLOCK && Math.abs(k.y - cy) < BLOCK);
  }

  update(dt: number) {
    const g = this.g, f = g.field;
    // nächstes Ereignis
    if (!this.active && f.appear >= 1 && g.st.eventEvery > 0 && !g.stories.busy) {
      this.nextT -= dt * g.weather.eventMult;
      if (this.nextT <= 0) {
        if (!this.start()) this.nextT = 10;
        else this.nextT = g.st.eventEvery * (0.7 + rnd() * 0.6);
      }
    }
    // fallende Brocken und Kristalle
    for (const d of this.drops) {
      d.vy += 520 * dt;
      d.y += d.vy * dt;
      d.x += (d.tx - d.x) * Math.min(1, dt * 4);
    }
    const landed = this.drops.filter(d => d.y >= d.ty);
    if (landed.length) {
      this.drops = this.drops.filter(d => d.y < d.ty);
      for (const d of landed) this.land(d);
    }
    for (const p of this.spores) { p.life -= dt; p.x += p.vx * dt + Math.sin(g.time * 1.5 + p.ph) * 6 * dt; p.y += p.vy * dt; }
    this.spores = this.spores.filter(p => p.life > 0);

    const a = this.active;
    if (!a) return;
    a.t += dt;
    if (a.def.id === 'spore') {
      a.acc += dt * 30;
      while (a.acc >= 1 && this.spores.length < 160) {
        a.acc--;
        const v = g.view;
        this.spores.push({ x: v.x0 + rnd() * (v.x1 - v.x0), y: Math.max(v.y0, -20) + rnd() * Math.max(40, Math.min(f.height, v.y1) - Math.max(v.y0, -20)), vx: (rnd() - 0.5) * 12, vy: -6 - rnd() * 10, life: 2 + rnd() * 3, ph: rnd() * 9 });
      }
    } else if (a.def.id === 'crystal') {
      a.acc += dt * 4 * a.power;
      while (a.acc >= 1) {
        a.acc--;
        const ex = g.exposed();
        if (!ex.length) break;
        const c = ex[Math.floor(rnd() * ex.length)];
        const [tx, ty] = f.center(c);
        this.drops.push({ x: tx + (rnd() - 0.5) * 60, y: ty - 200 - rnd() * 100, tx, ty, vy: 0, cell: c, kind: 'crystal' });
      }
    } else if (a.def.id === 'lava') {
      // Lava breitet sich langsam durch offene Zellen aus und schmilzt Nachbar-Blöcke an
      a.acc += dt * 6;
      while (a.acc >= 1 && a.cells.length < 40 && a.t < a.dur * 0.7) {
        a.acc--;
        const next: number[] = [];
        for (const c of a.front) for (const j of f.neighbors(c)) {
          if (this.lavaSet.has(j) || !f.isOpen(j) || f.build[j]) continue;
          if (f.y(j) < f.y(c) && rnd() < 0.85) continue; // Lava fließt lieber nach unten und zur Seite
          next.push(j);
        }
        if (!next.length) break;
        const j = next[Math.floor(rnd() * next.length)];
        this.lavaSet.add(j); a.cells.push(j); a.front.push(j);
        if (a.front.length > 6) a.front.shift();
      }
      const dmg = g.st.dps * 0.04 * a.power * dt;
      for (const c of a.cells) for (const j of f.neighbors(c)) if (f.isMinable(j) && f.special[j] !== 'tree') g.hit(j, dmg);
    }
    if (a.t >= a.dur) this.finish(a);
  }

  private land(d: Drop) {
    const g = this.g, f = g.field;
    if (d.kind === 'rock') {
      // Geröll: leichter Block mit viel Loot
      if (!this.occupied(d.cell) && f.revive(d.cell, f.hpOf(f.depth0) * 0.25, 'rubble')) { g.dirty(); f.exposed[d.cell] = f.calcExposed(d.cell); }
      g.boom(d.tx, d.ty, 10, 0.6);
      g.chips(d.tx, d.ty, '#b89a7a', 6);
      g.shake = Math.max(g.shake, 2);
    } else {
      // Kristall: trifft den Block, gibt Bonus-Erz und manchmal Splitter
      const p = this.active?.power ?? 1;
      if (f.isMinable(d.cell)) g.hit(d.cell, g.st.dps * 0.3 * p);
      const v = Math.max(5, g.s.oreRate) * 0.6 * p;
      g.addOre(v, d.tx, d.ty, true);
      if (rnd() < 0.08) g.addShards(1, d.tx, d.ty);
      g.sparkle(d.tx, d.ty, 5);
      if (rnd() < 0.3) g.floatNum(d.tx, d.ty - 10, v, FC.zone, 6);
    }
  }

  private finish(a: Active) {
    const g = this.g, f = g.field;
    if (a.def.id === 'lava') {
      // die Lava erstarrt zu Basalt-Kruste: wertvoller Block
      let n = 0;
      for (const c of a.cells) if (!this.occupied(c) && f.revive(c, f.hpOf(f.depth0) * 0.4, 'crust')) n++;
      if (n) { g.dirty(); g.float(...f.center(a.cells[0]), `${n}× Basalt-Kruste`, '#ff9a5a', 8); }
      this.lavaSet.clear();
    }
    this.active = null;
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, t = g.time, a = this.active;
    // seltenes Ereignis: ein ruhiges, langsam atmendes Leuchten in seiner Farbe über dem Feld (kein Blinken)
    if (a && a.rarity.id !== 'normal') {
      const q = Math.min(1, a.t / 2, (a.dur - a.t) / 2);
      const n = parseInt(a.rarity.color.slice(1), 16), rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
      const k = a.rarity.id === 'selten' ? 0.06 : a.rarity.id === 'episch' ? 0.09 : 0.12;
      glow(ctx, f.left + f.width / 2, f.height / 2, Math.max(f.width, f.height) * 0.7, rgb, k * q * (0.85 + 0.15 * Math.sin(t * 0.8)));
    }
    if (a?.def.id === 'rift') {
      const q = Math.min(1, a.t / 0.6, (a.dur - a.t) / 0.8);
      for (let x = 0; x < f.cols; x++) for (let y = a.y0; y <= a.y1; y++) {
        const i = f.at(x, y);
        if (!f.isMinable(i)) continue;
        const [cx, cy] = f.center(i);
        if (hasAnim('fx_event', 'rift')) drawSprite(ctx, 'fx_event', 'rift', t + x * 0.13, cx, cy, { alpha: 0.75 * q });
        else { ctx.fillStyle = `rgba(224,176,255,${0.25 * q})`; ctx.fillRect(cx - BLOCK / 2, cy - BLOCK / 2, BLOCK, BLOCK); }
        if ((x + y) % 4 === 0) glow(ctx, cx, cy, 10 + 3 * Math.sin(t * 3 + x), '224,176,255', 0.35 * q);
      }
    }
    if (a?.def.id === 'spring' && a.cells.length) {
      const [cx, cy] = f.center(a.cells[0]);
      const q = Math.min(1, a.t / 0.5, (a.dur - a.t) / 0.8);
      if (hasAnim('fx_event', 'spring')) drawSprite(ctx, 'fx_event', 'spring', t, cx, cy - 4, { scale: 2, alpha: q });
      glow(ctx, cx, cy, 30 + 4 * Math.sin(t * 4), '143,211,255', 0.4 * q);
      if (rnd() < 0.3) g.chips(cx + (rnd() - 0.5) * 30, cy + (rnd() - 0.5) * 30, '#8fd3ff', 1);
    }
    if (this.lavaSet.size) {
      this.drawLava(ctx);
      for (const c of this.lavaSet) {
        if (c % 3) continue;
        const [cx, cy] = f.center(c);
        glow(ctx, cx, cy, 16 + 2 * Math.sin(t * 1.5 + c), '255,120,40', 0.4);
      }
    }
    for (const d of this.drops) {
      if (d.kind === 'rock') {
        if (hasAnim('fx_rubble', 'fall')) drawSprite(ctx, 'fx_rubble', 'fall', t, d.x, d.y);
        else { ctx.fillStyle = '#8a7a6a'; ctx.fillRect(d.x - 5, d.y - 5, 10, 10); }
      } else {
        if (hasAnim('fx_crystal_rain', 'fall')) drawSprite(ctx, 'fx_crystal_rain', 'fall', t, d.x, d.y, { scale: 1.5 });
        else { ctx.fillStyle = '#d7a6ff'; ctx.fillRect(d.x - 2, d.y - 4, 4, 8); }
        glow(ctx, d.x, d.y, 8, '215,166,255', 0.5);
      }
    }
    for (const p of this.spores) {
      if (p.ph > SPORE_SHOWN * 9 || g.fogAt(p.x, p.y)) continue; // Runde 54: nur ein Teil ist zu sehen, nie im Dunkeln
      const al = Math.min(1, p.life);
      if (hasAnim('fx_event', 'spore')) drawSprite(ctx, 'fx_event', 'spore', t + p.ph, p.x, p.y, { alpha: al });
      else { ctx.fillStyle = `rgba(200,255,138,${al})`; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
      glow(ctx, p.x, p.y, 6, '160,210,120', 0.14 * al);
    }
  }

  /** Welche Nachbarn einer Zelle gehören mit zur Masse? */
  private mask(i: number, da: (j: number) => boolean): number {
    const f = this.g.field, x = f.x(i), y = f.y(i), q = (dx: number, dy: number, bit: number) => { const j = f.at(x + dx, y + dy); return j >= 0 && da(j) ? bit : 0; };
    return q(0, -1, N) | q(1, 0, O) | q(0, 1, S) | q(-1, 0, W) | q(1, -1, NO) | q(1, 1, SO) | q(-1, 1, SW) | q(-1, -1, NW);
  }
  private lava: { cv: HTMLCanvasElement; key: string; x: number; y: number; w: number; h: number } | null = null;
  /** Runde 52: Lava-Fluss als eine Masse (ein Bild, viermal je Sekunde neu) statt lauter gleicher Kacheln. */
  private drawLava(ctx: CanvasRenderingContext2D) {
    const f = this.g.field, frame = Math.floor(this.g.time * 4), key = `${f.layer}|${f.cols}|${this.lavaSet.size}|${frame}`;
    if (this.lava?.key !== key) {
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (const c of this.lavaSet) { const x = f.x(c), y = f.y(c); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const w = (x1 - x0 + 1) * BLOCK, h = (y1 - y0 + 1) * BLOCK, l = this.lava ??= { cv: document.createElement('canvas'), key, x: 0, y: 0, w, h };
      if (l.cv.width < w) l.cv.width = w;
      if (l.cv.height < h) l.cv.height = h;
      const c2 = l.cv.getContext('2d')!, img = c2.createImageData(l.cv.width, l.cv.height);
      for (const c of this.lavaSet) paintLavaCell(img.data, l.cv.width, (f.x(c) - x0) * BLOCK, (f.y(c) - y0) * BLOCK, f.xc(f.x(c)) * BLOCK, f.y(c) * BLOCK, this.mask(c, j => this.lavaSet.has(j)), frame, 'lava');
      c2.putImageData(img, 0, 0);
      l.key = key; l.w = w; l.h = h; l.x = f.left + x0 * BLOCK; l.y = y0 * BLOCK;
    }
    const l = this.lava!;
    ctx.drawImage(l.cv, 0, 0, l.w, l.h, l.x, l.y, l.w, l.h);
  }
  private kruste = new TileStore<string>(BLOCK, 256);
  /** Geröll: eigener Block-Sprite. Basalt-Kruste: zusammenhängend wie die Lava davor (Runde 52). */
  drawBlock(ctx: CanvasRenderingContext2D, sp: string, i: number, x: number, y: number) {
    if (sp === 'crust' && typeof document !== 'undefined') {
      const f = this.g.field, m = this.mask(i, j => f.special[j] === 'crust' && f.isAlive(j)), wx = f.xc(f.x(i)) * BLOCK, wy = f.y(i) * BLOCK, key = `${wx}|${wy}|${m}`;
      let t = this.kruste.get(key);
      if (!t) { const img = new ImageData(BLOCK, BLOCK); paintLavaCell(img.data, BLOCK, 0, 0, wx, wy, m, 0, 'kruste'); t = this.kruste.put(key, img); }
      drawTile(ctx, t, Math.round(x - BLOCK / 2), Math.round(y - BLOCK / 2));
      return;
    }
    const anim = 'rubble' + ['_a', '_b', '_c'][i % 3];
    if (hasAnim('fx_event', anim)) drawSprite(ctx, 'fx_event', anim, 0, x, y);
    else { ctx.fillStyle = '#7a6a5a'; ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK); }
  }
}
