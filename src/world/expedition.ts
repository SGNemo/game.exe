// Expedition in den Untergrund (Gefühl wie eine Bohr-Expedition, eigene Umsetzung):
// - Seitenstollen links und rechts hinter einer Schlucht. Erst wenn Krümel an der Schlucht ankommen
//   und genug Holz (tiefer auch Zahnräder) da ist, bauen sie eine Hängebrücke. Dahinter: reicher Loot, ein Schatz.
// - Versteckte Fundstellen in jedem Feld geben Zahnräder und Bonus-Erz. Der Schatz-Scanner ortet sie
//   (Puls von einem Krümel aus), geortete Fundstellen graben die Krümel gezielt aus und geben ×3.
// - Förderkorb: Aufzug im Hauptschacht, der mit dem Schacht nach unten wächst; Krümel fahren darin schneller.
// game.ts ruft nur Haken auf: chances, wingFor, scoreBias, moveMult, onBreak, update, render.
// Platzhalter-Grafik (Rechtecke/Text), bis es echte Sprites gibt.
import { kaefigeDa } from '../data/schlank';
import { oreTxt } from '../coins';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { isUnlocked } from '../data/unlocks';
import { GOAL_BY_ID, bridgeCost, cacheCogs, cachesFor, FOUND_MULT, LIFT_COGS, LIFT_WOOD, CAMP_WOOD, CABLE_WOOD } from '../data/expedition';
import { RUF } from '../data/expquest';
import { BUILDINGS, buildUnlocked } from '../data/village';
import { playerLevel, shopLevel } from '../data/shop';
import { matCost } from '../data/buildmats';
import { BLOCK, CHASM, GROUND_Y, type Field, type SpecialChances } from './field';
import { AREAL_BY_ID, pickAreale } from '../data/areale';
import { glow } from './glow';
import { RectBatch } from './batch';
import { drawSprite, hasAnim } from '../assets';
import type { Game } from './game';
import { ExpeditionPlus } from './expedition2';
import { Reisen } from './reisen';
import { outlined } from './label';
import { chasmCenter, chasmJob, unexploredLayers, veilJob, vnoise } from './chasmart';
import { sliceValue, type Job } from './slicejob';
import { SIDE_CAVES } from './scenery';

const rnd = Math.random;

interface Pulse { x: number; y: number; r: number; max: number }
interface Need { row: number; holz: number; zahnrad: number }

/** Runde 47: Sekunden, in denen der Areal-Schleier eines neuen Felds einblendet. */
const VEIL_IN = 0.6;
interface VeilArt { key: string; c: HTMLCanvasElement; t: number; seed: number; depth: number; cols: number; rows: number }

/** Förderkorb-Optik: Grundtempo und Zuschlag je Ausbau-Faktor, in Pixeln pro Sekunde. */
const LIFT_VIEW_SPEED = 14;
const LIFT_VIEW_STEP = 3;

export class Expedition {
  /** Leistung: Zwischenspeicher für den wabernden Nebel über unerforschten Stollen (je Seite) */
  private fogCv: (HTMLCanvasElement[] | undefined)[] = [];
  private fogKey: string[] = [];
  private field: Field | null = null;
  private pulses: Pulse[] = [];
  private scanT = 8;
  private fxT = 0;
  private need: (Need | null)[] = [null, null];
  private scanned = new Set<number>();
  /** Unterkante des Förderkorb-Schachts (Welt-y) und Kabinen-Position 0..1 */
  liftBottom = 0;
  /** Kabine: Höhe in Pixeln unter der Oberkante (fährt ruhig, wartet kurz an den Enden) */
  private cabY = 0;
  private cabDir = 1;
  private cabWait = 0;
  private cabSpin = 0;

  /** Expedition 2 (Runde 6): Basislager, Seilbahn, Ziele, Tiefen-Scanner, Taschen */
  plus: ExpeditionPlus;
  reisen: Reisen; // Runde 49

  constructor(private g: Game) { this.plus = new ExpeditionPlus(g); this.reisen = new Reisen(g); }

  /** Holz, das eine wartende Hängebrücke braucht: Leitern, Brücken und Fallen lassen so viel liegen. */
  woodReserve(): number {
    let r = 0;
    for (const n of this.need) if (n) r = Math.max(r, n.holz);
    // Runde 13: auch für gekaufte, noch nicht gebaute Bauten (Förderkorb, Basislager, Seilbahn) Holz zurücklegen,
    // sonst fressen Leitern und Brücken jedes Holz auf und das Basislager entsteht oft nie
    const ex = this.g.st.expedition, e = this.g.s.exp;
    if (ex.lift && !e.liftBuilt) r = Math.max(r, LIFT_WOOD);
    if (ex.camp && !e.campBuilt) r = Math.max(r, CAMP_WOOD);
    if (ex.cable && !e.cableBuilt && this.g.field.wing.wl) r = Math.max(r, CABLE_WOOD);
    return Math.max(r, this.buildingWood());
  }

  /** Runde 15: Holz fürs nächste Dorf-Gebäude, das schon gebaut werden darf (das mit dem wenigsten Holz).
   *  Sonst verbauen Leitern und Brücken alles und z. B. Glücksrad (120 Holz) entsteht nie. */
  buildingWood(): number {
    const s = this.g.s;
    if (!isUnlocked(s, 'dorf') || !isUnlocked(s, 'bauen')) return 0;
    const pl = playerLevel(s);
    let best = 0;
    for (const id of BUILDINGS) {
      if ((s.upgrades[id] || 0) > 0 || pl < shopLevel(id) || !buildUnlocked(id, s)) continue;
      const h = matCost(s, id).holz || 0;
      if (h > 0 && (!best || h < best)) best = h;
    }
    return best;
  }

  private sync() {
    const f = this.g.field;
    if (this.field === f) return;
    this.field = f;
    this.pulses = [];
    this.need = [null, null];
    this.scanned = new Set(f.wing.scanned);
  }

  // ---------------- Feld-Erzeugung ----------------
  /** Spalten je Seite für ein neues Feld mit diesem Hauptfeld (kleine Felder bekommen keine Stollen). */
  wingFor(mainCols: number) {
    const w = this.g.st.expedition.wing;
    return w && mainCols >= 16 ? w : 0;
  }
  chances() {
    const st = this.g.st, ex = st.expedition;
    const wing = this.wingFor(st.fieldCols);
    // Fundstellen erst mit der Freischaltung „Expedition“ (vorher wäre es nur Verwirrung)
    const caches = isUnlocked(this.g.s, 'expedition') ? cachesFor(st.fieldCols, st.fieldRows) : 0;
    const out: Partial<SpecialChances> = { ...this.plus.chances(wing, ex.wingLoot), wing, caches };
    // Runde 17: Areale hinter den Schluchten, je Lauf zwei neue Arten
    if (wing) {
      const s = this.g.s;
      if (!s.run.areas) { s.run.areas = pickAreale(rnd, s.kern.lastAreas); s.kern.lastAreas = [...s.run.areas]; }
      out.areas = s.run.areas;
      // das Lieblings-Ziel eines Areals kommt öfter (statt eines zufälligen Ziels, Menge gleich)
      if (out.goal && rnd() < 0.5) {
        const f = this.g.field as Field | undefined, depth = f ? f.depth0 + f.span : s.run.maxDepth || 0;
        const pref = s.run.areas.map(id => AREAL_BY_ID[id]?.goal).filter((g): g is string => !!g && !!GOAL_BY_ID[g] && depth >= GOAL_BY_ID[g].minDepth);
        if (pref.length) out.goal = pref[Math.floor(rnd() * pref.length)];
      }
    }
    return out;
  }

  // ---------------- Krümel ----------------
  /** Ziel-Wertung: geortete Fundstellen ziehen Krümel an, offene Seitenstollen locken zum Erkunden. */
  scoreBias(i: number): number {
    const f = this.g.field;
    if (this.scanned.size && this.scanned.has(i)) return -9;
    const pb = this.plus.scoreBias(i);
    if (pb) return pb;
    if (f.wing.wl) { const s = f.sideOf(i); if (s === -1 || s === 1) return -1.5; }
    return 0;
  }

  /** Tempo im Förderkorb: senkrecht im Hauptschacht, solange der Schacht offen ist. */
  moveMult(k: { x: number; y: number }, dx: number, dy: number): number {
    const cable = this.plus.moveMult(k, dx, dy);
    if (cable !== 1) return cable;
    const lift = this.g.st.expedition.lift;
    if (!lift || !this.g.s.exp.liftBuilt) return 1;
    if (Math.abs(dy) <= Math.abs(dx) * 1.2) return 1;
    const f = this.g.field;
    if (k.x < f.shaftX0 || k.x > f.shaftX1 || k.y < GROUND_Y - 12 || k.y > this.liftBottom + 4) return 1;
    return lift;
  }

  /** Block i (Anker) zerbrochen: Fundstelle? */
  onBreak(i: number, x: number, y: number) {
    const f = this.g.field, w = f.wing;
    this.plus.onBreak(i, x, y);
    if (!w.caches.length) return;
    for (const c of f.cellsOf(i)) {
      const n = w.caches.indexOf(c);
      if (n < 0) continue;
      w.caches.splice(n, 1);
      const found = this.scanned.has(c);
      if (found) { this.scanned.delete(c); w.scanned = w.scanned.filter(v => v !== c); }
      this.reward(x, y, found);
    }
  }

  private reward(x: number, y: number, found: boolean) {
    const g = this.g, s = g.s, f = g.field;
    const mult = found ? FOUND_MULT : 1;
    const cogs = cacheCogs(f.layer) * mult + this.plus.perks().cacheCogs;
    s.mats.zahnrad = (s.mats.zahnrad || 0) + cogs;
    // tief unten (ab 60 m) steckt manchmal ein Leuchtkristall in der Fundstelle
    const crystal = f.depth0 >= 60 && rnd() < (found ? 0.45 : 0.2) ? 1 : 0;
    if (crystal) s.mats.kristall = (s.mats.kristall || 0) + 1;
    const ore = Math.max(25, s.oreRate * 6) * mult;
    g.addOre(ore, x, y, true);
    s.exp.finds++;
    g.float(x, y - 22, found ? 'FUNDSTELLE ×' + FOUND_MULT + '!' : 'Fundstelle!', '#8af0ff', found ? 10 : 8);
    g.float(x, y - 10, `+${cogs} Zahnrad${crystal ? ' · +1 Leuchtkristall' : ''} · +${oreTxt(ore)}`, '#e0d0a0', 7);
    g.confetti(x, y, found ? 50 : 20);
    g.ring(x, y, '#8af0ff', found ? 26 : 14);
    g.sparkle(x, y, found ? 16 : 6);
    if (g.onScreen(x, y)) sfx('relic', found ? 1.2 : 1);
    this.plus.addRuf(found ? RUF.found : RUF.find, x, y);
    g.emit('stats');
  }

  // ---------------- Ablauf ----------------
  update(dt: number) {
    this.sync();
    this.reisen.update(dt);
    const g = this.g, f = g.field;
    if (f.appear < 1) return;
    this.fxT -= dt;
    if (f.wing.wl) for (const k of [0, 1] as const) this.updateBridge(k, dt);
    this.updateScanner(dt);
    this.updateLift(dt);
    this.plus.update(dt);
    if (this.fxT <= 0) this.fxT = 0.3;
  }

  /** Brücken-Stelle: oberste Reihe, an der das Hauptfeld an der Schlucht offen ist und drüben kein Fels liegt. */
  private bridgeRow(k: 0 | 1): number {
    const f = this.g.field;
    for (let y = 0; y < f.rows; y++) {
      // Runde 17: die Schlucht verläuft schräg, Hauptfeld-Spalte und Landeplatz je Reihe
      const c = f.chasmX(k, y);
      const mx = k === 0 ? c + 2 : c - 1;          // Hauptfeld-Spalte an der Schlucht
      const lx = k === 0 ? c - 1 : c + 2;          // Landeplatz drüben
      const m = f.at(mx, y), l = f.at(lx, y);
      if (m >= 0 && l >= 0 && f.isOpen(m) && !f.solid[l]) return y;
    }
    return -1;
  }

  private updateBridge(k: 0 | 1, dt: number) {
    const g = this.g, f = g.field, w = f.wing, s = g.s;
    if (w.open[k]) { this.need[k] = null; return; }
    if (w.bRow[k] >= 0) {
      w.bProg[k] += dt;
      const [x, y] = this.bridgePos(k, w.bRow[k]);
      if (this.fxT <= 0 && g.onScreen(x, y)) {
        g.chips(x + (rnd() - 0.5) * BLOCK * 2, y, '#c08a50', 2);
        if (rnd() < 0.35) sfx('tick', 0.7 + rnd() * 0.3);
        if (rnd() < 0.08) g.float(x, y - 12, ['klopf', 'hämmer', 'fast!'][Math.floor(rnd() * 3)], '#e0c090', 6);
      }
      if (w.bProg[k] >= g.st.expedition.bridgeTime * this.plus.perks().bridgeTime * this.plus.benchMult()) this.finishBridge(k);
      return;
    }
    if (this.fxT > 0) return;
    const row = this.bridgeRow(k);
    if (row < 0) { this.need[k] = null; return; }
    const c = bridgeCost(f.layer, g.st.expedition.bridgeCostLvl);
    const holz = s.mats.holz || 0, zr = s.mats.zahnrad || 0;
    if (holz < c.holz || zr < c.zahnrad) { this.need[k] = { row, ...c }; return; }
    s.mats.holz = holz - c.holz;
    if (c.zahnrad) s.mats.zahnrad = zr - c.zahnrad;
    this.need[k] = null;
    w.bRow[k] = row; w.bProg[k] = 0;
    f.countAlive(); // Seitenstollen zählt ab jetzt zur Ebene (sie endet nicht, bevor die Brücke steht)
    g.dirty();
    const [x, y] = this.bridgePos(k, row);
    g.float(x, y - 14, 'Brücke wird gebaut!', '#ffe08a', 8);
    g.ring(x, y, '#ffe08a', 20);
    if (g.onScreen(x, y)) sfx('card', 0.8);
    g.emit('stats');
  }

  private finishBridge(k: 0 | 1) {
    const g = this.g, f = g.field;
    const row = f.wing.bRow[k];
    f.openBridge(k, row);
    g.dirty();
    g.s.exp.bridges++;
    const [x, y] = this.bridgePos(k, row);
    g.confetti(x, y, 80);
    g.ring(x, y, '#ffe08a', 40);
    g.shake = Math.max(g.shake, 4);
    sfx('win');
    this.plus.addRuf(RUF.bridge, x, y);
    const ar = f.arealOf(k === 0 ? -1 : 1);
    g.banner = ar
      ? { text: `Areal offen: ${ar.name}`, sub: `${ar.text} · Loot dort ×${fmt(f.wing.loot)}`, life: 4, color: '#ffe08a' }
      : { text: 'Hängebrücke fertig!', sub: `Neuer Seitenstollen ${k === 0 ? 'links' : 'rechts'} · Loot dort ×${fmt(f.wing.loot)}`, life: 3, color: '#ffe08a' };
    for (const kr of g.krumel) kr.retryT = 0;
    // Tiergarten: seltener Käfig gleich hinter der Brücke (ab 70 m)
    if (f.depth(f.at(0, row)) >= 70 && kaefigeDa(g.s) && rnd() < 0.5) {
      const lx = k === 0 ? f.chasmX(0, row) - 1 : f.chasmX(1, row) + 2;
      const [cx, cy] = f.center(f.at(lx, row));
      g.zoo.spawnCage(cx, cy, f.depth(f.at(lx, row)), true);
    }
    g.emit('field');
  }

  private bridgePos(k: 0 | 1, row: number): [number, number] {
    const f = this.g.field;
    const x = f.left + (f.chasmX(k, row) + 1) * BLOCK;
    return [x, row * BLOCK + BLOCK / 2];
  }

  private updateScanner(dt: number) {
    const g = this.g, f = g.field, ex = g.st.expedition;
    for (const p of this.pulses) {
      p.r += dt * BLOCK * 16;
      for (const c of f.wing.caches) {
        if (this.scanned.has(c)) continue;
        const [cx, cy] = f.center(c);
        if (Math.hypot(cx - p.x, cy - p.y) > Math.min(p.r, p.max)) continue;
        this.scanned.add(c);
        f.wing.scanned.push(c);
        g.float(cx, cy - 12, 'geortet!', '#8af0ff', 7);
        g.ring(cx, cy, '#8af0ff', 16);
        if (g.onScreen(cx, cy)) sfx('coin', 1.3);
        for (const k of g.krumel) k.retryT = 0;
      }
    }
    this.pulses = this.pulses.filter(p => p.r < p.max + BLOCK * 2);
    if (!ex.scanner || !f.wing.caches.length) return;
    if ((this.scanT -= dt) > 0) return;
    this.scanT = ex.scanEvery * (0.85 + rnd() * 0.3);
    // Puls geht von einem arbeitenden Krümel im Feld aus, sonst vom Schacht
    const inField = g.krumel.filter(k => k.mode === 'work' && k.y > 0);
    const src = inField.length ? inField[Math.floor(rnd() * inField.length)] : null;
    const x = src ? src.x : (f.shaftX0 + f.shaftX1) / 2, y = src ? src.y : BLOCK;
    this.pulses.push({ x, y, r: 0, max: ex.scanRange * BLOCK });
    if (src) g.float(x, y - 16, 'piep!', '#8af0ff', 6);
    if (g.onScreen(x, y)) sfx('portal');
  }

  private updateLift(dt: number) {
    const g = this.g, f = g.field, s = g.s;
    if (!g.st.expedition.lift) return;
    // Schacht-Tiefe: so weit der Hauptschacht (mittlere drei Spalten) von oben her offen ist; der Korb fährt mit nach unten
    const c = Math.floor(f.cols / 2);
    const open = (y: number) => [c - 1, c, c + 1].some(x => x >= 0 && x < f.cols && f.isOpen(f.at(x, y)));
    let y = 0;
    while (y < f.rows && open(y)) y++;
    this.liftBottom = y * BLOCK - BLOCK / 2;
    if (!s.exp.liftBuilt) {
      if ((s.mats.holz || 0) >= LIFT_WOOD && (s.mats.zahnrad || 0) >= LIFT_COGS) {
        s.mats.holz -= LIFT_WOOD;
        s.mats.zahnrad -= LIFT_COGS;
        s.exp.liftBuilt = true;
        g.banner = { text: 'Förderkorb gebaut!', sub: 'Krümel fahren jetzt schneller durch den Hauptschacht', life: 3, color: '#ffe08a' };
        g.confetti((f.shaftX0 + f.shaftX1) / 2, GROUND_Y, 60);
        sfx('win');
        g.emit('stats');
      }
      return;
    }
    // Nur Optik: ruhiges Tempo (wird mit dem Ausbau etwas schneller), kurze Pause oben und unten.
    // Die Kabine merkt sich ihre Höhe in Pixeln: wird der Schacht tiefer oder flacher, springt sie nicht.
    const span = Math.max(8, this.liftBottom - (GROUND_Y - 6));
    if (this.cabY > span) this.cabY = span;
    if (this.cabWait > 0) { this.cabWait = Math.max(0, this.cabWait - dt); return; }
    const v = LIFT_VIEW_SPEED + LIFT_VIEW_STEP * g.st.expedition.lift;
    this.cabY += this.cabDir * dt * v;
    this.cabSpin += this.cabDir * dt;
    if (this.cabY >= span) { this.cabY = span; this.cabDir = -1; this.cabWait = 1.5; }
    if (this.cabY <= 0) { this.cabY = 0; this.cabDir = 1; this.cabWait = 1.5; }
  }

  // ---------------- Zeichnen (Pixel-Sprites aus Sheet expedition/chasm, sonst Platzhalter) ----------------
  render(ctx: CanvasRenderingContext2D) {
    this.sync();
    const g = this.g, f = g.field, w = f.wing, t = g.time, v = g.view;
    if (w.wl) {
      // Schlucht: dunkler Abgrund mit Staub
      // Runde 22: weicher, schräger Abgrund mit ausgefranster Felskante (einmal je Feld gemalt, chasmart.ts)
      const r0 = Math.max(0, Math.floor(v.y0 / BLOCK) - 1), r1 = Math.min(f.rows - 1, Math.ceil(v.y1 / BLOCK) + 1);
      let rb = r0;
      while (rb <= r1 && !f.built(f.at(f.chasmX(0, rb), rb))) rb++;
      for (const k of [0, 1] as const) {
        if (rb > r1) break;
        const art = this.artOn ? this.chasmCanvas(k) : null;
        if (!art && !this.artOn && hasAnim('chasm', 'chasm')) {
          // alter Weg (Vergleich ?schlucht=0): Pixel-Kacheln je Zelle
          for (let y = rb; y <= r1; y++) for (let n = 0; n < 2; n++) {
            const x = f.chasmX(k, y) + n, i = f.at(x, y), h = ((i * 2654435761) >>> 0) % 97;
            drawSprite(ctx, 'chasm', n === 0 && k === 0 ? 'edge_l' : n === 1 && k === 1 ? 'edge_r' : 'chasm', 0, f.left + x * BLOCK + BLOCK / 2, y * BLOCK + BLOCK / 2, { frame: (n === 0 && k === 0) || (n === 1 && k === 1) ? undefined : h % 3 });
          }
          continue;
        }
        if (!art && this.artOn && f.appear < 1) continue; // kommt gleich (Häppchen), das Feld baut sich noch auf
        if (!art) {
          ctx.fillStyle = '#040108';
          // Vorbild, bis das Bild fertig ist: gleicher Verlauf, weich von Reihe zu Reihe geführt statt als schwarze Treppe
          for (let y = rb; y <= r1; y++) for (let s = 0; s < BLOCK; s += 2) {
            const u = (s + 1) / BLOCK - 0.5, nb = Math.max(rb, Math.min(f.rows - 1, y + (u < 0 ? -1 : 1)));
            const x = f.left + Math.round((f.chasmX(k, y) * (1 - Math.abs(u)) + f.chasmX(k, nb) * Math.abs(u)) * BLOCK);
            ctx.globalAlpha = 0.45; ctx.fillRect(x + 4, y * BLOCK + s, BLOCK * 2 - 8, 2);
            ctx.globalAlpha = 0.8; ctx.fillRect(x + 9, y * BLOCK + s, BLOCK * 2 - 18, 2);
          }
          ctx.globalAlpha = 1;
          continue;
        }
        const ax = f.left + art.x0 * BLOCK;
        if (ax + art.c.width < v.x0 || ax > v.x1) continue;
        ctx.drawImage(art.c, 0, rb * BLOCK, art.c.width, (r1 - rb + 1) * BLOCK, ax, rb * BLOCK, art.c.width, (r1 - rb + 1) * BLOCK);
      }
      // Staub, der langsam in die Tiefe sinkt
      for (let y = Math.max(rb, r0); y <= r1; y++) for (let n = 0; n < 4; n++) {
        const x = f.chasmX(n < 2 ? 0 : 1, y) + (n & 1), wx = f.left + x * BLOCK;
        if (wx + BLOCK < v.x0 || wx > v.x1) continue;
        const i = f.at(x, y);
        const h = ((i * 2654435761) >>> 0) % 97;
        ctx.fillStyle = h % 3 ? 'rgba(120,90,160,0.22)' : 'rgba(170,150,210,0.18)';
        ctx.fillRect(wx + (h % 13) + 1, y * BLOCK + ((h * 7 + t * (4 + h % 5)) % BLOCK), 1, 1);
      }
      for (const k of [0, 1] as const) this.renderWing(ctx, k);
    }
    // geortete Fundstellen
    for (const c of this.scanned) {
      if (!f.isAlive(c)) continue;
      const [x, y] = f.center(c);
      if (!g.inView(x, y, BLOCK)) continue;
      const p = 0.5 + 0.5 * Math.sin(t * 2 + c);
      glow(ctx, x, y, 9 + 3 * p, '120,240,255', 0.35);
      if (hasAnim('expedition', 'cache_ping')) {
        drawSprite(ctx, 'expedition', 'cache_ping', t + c * 0.1, x, y);
        drawSprite(ctx, 'expedition', 'cog', t, x, y - BLOCK + Math.sin(t * 4 + c) * 1.5, { alpha: 0.9 });
      } else {
        ctx.strokeStyle = `rgba(138,240,255,${0.5 + 0.4 * p})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(x - BLOCK / 2 + 0.5 - p, y - BLOCK / 2 + 0.5 - p, BLOCK - 1 + 2 * p, BLOCK - 1 + 2 * p);
        ctx.fillStyle = '#8af0ff';
        ctx.font = '8px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', x, y - BLOCK + Math.sin(t * 4 + c) * 1.5);
      }
    }
    // Scanner-Pulse
    for (const p of this.pulses) {
      const r = Math.min(p.r, p.max), a = Math.max(0, 1 - p.r / (p.max + BLOCK * 2));
      ctx.strokeStyle = `rgba(138,240,255,${0.55 * a})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(138,240,255,${0.2 * a})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.8, 0, Math.PI * 2); ctx.stroke();
    }
    this.renderLift(ctx);
    this.plus.render(ctx);
  }

  /** Runde 18: Nebel und Name über unerforschten Stollen, nach dem Fog of War gezeichnet (liegt darüber). */
  renderUnexplored(ctx: CanvasRenderingContext2D) {
    const f = this.g.field;
    if (!f.wing.wl && !f.wing.wr) return;
    for (const k of [0, 1] as const) if ((k === 0 ? f.wing.wl : f.wing.wr) && !f.wing.open[k]) this.renderUnexploredWing(ctx, k);
  }

  /** Bilder für den Nebel über dem unerforschten Areal: dunkle Fläche und zwei Schwaden, neu nur bei anderem Feld. */
  private unexplored(k: 0 | 1, ww: number): HTMLCanvasElement[] {
    const f = this.g.field, w = f.wing, H = f.rows * BLOCK / 2;
    // Kante zur Schlucht je Reihe, in Pixeln (Raster 2) ab der Außenwand
    const at = (r: number) => { const y = Math.max(0, Math.min(f.rows - 1, r)); return !w.cs ? ww : k === 0 ? f.chasmX(0, y) : f.cols - f.chasmX(1, y) - CHASM; };
    let W = 0, key = `${f.layer}:${f.depth0}:${f.rows}`;
    for (let r = 0; r < f.rows; r++) { const c = at(r); W = Math.max(W, c); key += ',' + c; }
    W = Math.max(1, (W + 1) * BLOCK / 2);
    const cvs = this.fogCv[k] ??= [0, 1, 2].map(() => document.createElement('canvas'));
    if (this.fogKey[k] !== key) {
      this.fogKey[k] = key;
      // dieselbe geschwungene Mitte wie die Schlucht selbst, bis knapp an ihren Rand
      const cseed = (f.seed | 0) + k * 977;
      const end = (y: number) => {
        if (!w.cs) return ww * BLOCK / 2;
        const c = chasmCenter(r => f.chasmX(k, r), f.rows, BLOCK, y * 2 + 1, cseed);
        return ((k === 0 ? c : f.cols * BLOCK - c) - 10) / 2;
      };
      unexploredLayers(W, H, end, 71 + k * 13 + (f.depth0 % 97), k === 1).forEach((px, i) => {
        const c = cvs[i];
        c.width = W; c.height = H;
        const x = c.getContext('2d')!, d = x.createImageData(W, H);
        d.data.set(px);
        x.putImageData(d, 0, 0);
      });
    }
    return cvs;
  }

  private renderUnexploredWing(ctx: CanvasRenderingContext2D, k: 0 | 1) {
    const g = this.g, f = g.field, w = f.wing, t = g.time;
    const x0 = k === 0 ? f.left : f.left + (f.cols - w.wr + 2) * BLOCK;
    const ww = (k === 0 ? w.wl : w.wr) - 2;
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    {
      // unerforscht: Nebel über dem Stollen (Runde 49: ein weiches Bild je Feld statt Kacheln)
      const building = w.bRow[k] >= 0;
      const [dark, va, vb] = this.unexplored(k, ww);
      const cw = dark.width * 2, X = k === 0 ? f.left : f.left + f.width - cw, q = 0.5 + 0.5 * Math.sin(t * 0.35 + k);
      const sm = ctx.imageSmoothingEnabled, pa = ctx.globalAlpha;
      ctx.imageSmoothingEnabled = false;
      if (building) ctx.globalAlpha = pa * 0.55;
      ctx.drawImage(dark, X, 0, cw, dark.height * 2);
      if (!building) {
        // zwei Schwaden-Ebenen lösen sich langsam ab: der Nebel wabert, ohne zu wandern
        ctx.globalAlpha = pa * (0.35 + 0.65 * q); ctx.drawImage(va, X, 0, cw, va.height * 2);
        ctx.globalAlpha = pa * (1 - 0.65 * q); ctx.drawImage(vb, X, 0, cw, vb.height * 2);
      }
      ctx.globalAlpha = pa; ctx.imageSmoothingEnabled = sm;
      if (!building) {
        ctx.fillStyle = 'rgba(200,180,240,0.7)';
        const ar = f.arealOf(k === 0 ? -1 : 1);
        outlined(ctx, ar ? ar.name.toUpperCase() : 'UNERFORSCHT', x0 + ww * BLOCK / 2, BLOCK * 1.5);
        ctx.fillText('?', x0 + ww * BLOCK / 2, BLOCK * 2.5 + Math.sin(t * 2 + k) * 2);
      }
    }
  }

  private renderWing(ctx: CanvasRenderingContext2D, k: 0 | 1) {
    const g = this.g, f = g.field, w = f.wing, t = g.time;
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    this.renderAreal(ctx, k);
    // Brücke im Bau: Gerüst + Fortschritt
    if (w.bRow[k] >= 0 && !w.open[k]) {
      const [bx, by] = this.bridgePos(k, w.bRow[k]);
      const q = Math.min(1, w.bProg[k] / (g.st.expedition.bridgeTime * this.plus.perks().bridgeTime * this.plus.benchMult()));
      const L = bx - BLOCK, W = BLOCK * 2;
      if (hasAnim('expedition', 'scaffold')) {
        // Gerüst: Bretter kommen Stück für Stück dazu (von der Feld-Seite aus)
        drawSprite(ctx, 'expedition', 'scaffold', 0, bx, by + BLOCK / 2 - 3, { frame: Math.min(3, Math.floor(q * 4)), flip: k === 0 });
      } else {
        ctx.fillStyle = '#6e4230';
        const len = Math.round(W * q);
        ctx.fillRect(k === 0 ? L + W - len : L, by + BLOCK / 2 - 3, len, 3);
        ctx.fillStyle = '#c08a50';
        for (let p = 0; p < len; p += 4) ctx.fillRect((k === 0 ? L + W - len : L) + p, by + BLOCK / 2 - 3, 3, 1);
      }
      ctx.fillStyle = '#0c0912'; ctx.fillRect(L, by - BLOCK, W, 4);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(L + 1, by - BLOCK + 1, Math.round((W - 2) * q), 2);
    }
    // Hinweis: was fehlt für die Brücke
    const n = this.need[k];
    if (n && !w.open[k] && w.bRow[k] < 0) {
      const [bx, by] = this.bridgePos(k, n.row);
      const s = g.s, holz = s.mats.holz || 0, zr = s.mats.zahnrad || 0;
      const a = 0.75 + 0.25 * Math.sin(t * 3);
      ctx.fillStyle = `rgba(12,9,18,${0.8})`;
      ctx.fillRect(bx - 30, by - 22, 60, n.zahnrad ? 18 : 11);
      ctx.fillStyle = `rgba(255,224,138,${a})`;
      ctx.fillText('BRÜCKE', bx, by - 18);
      ctx.fillStyle = holz >= n.holz ? '#a0e0a0' : '#ff9a8a';
      ctx.fillText(`Holz ${fmt(Math.floor(holz))}/${n.holz}`, bx, by - 12);
      if (n.zahnrad) {
        ctx.fillStyle = zr >= n.zahnrad ? '#a0e0a0' : '#ff9a8a';
        ctx.fillText(`Zahnrad ${fmt(Math.floor(zr))}/${n.zahnrad}`, bx, by - 6);
      }
    }
  }

  /**
   * Runde 17: Areal sichtbar machen (nur Optik): leichter Farbschleier in der Farbe der Areal-Art und eine
   * deutliche Felskante an der festen Linie oben/unten und an der Außenwand (unzerstörbar).
   */
  private arealBatch = new RectBatch();
  private renderAreal(ctx: CanvasRenderingContext2D, k: 0 | 1) {
    const f = this.g.field, v = this.g.view, ar = f.arealOf(k === 0 ? -1 : 1);
    if (!ar) return;
    const cave = SIDE_CAVES.find(c => c.id === ar.cave);
    const tint = cave?.tint ?? '200,200,255';
    const r0 = Math.max(0, Math.floor(v.y0 / BLOCK) - 1), r1 = Math.min(f.rows - 1, Math.ceil(v.y1 / BLOCK) + 1);
    const sd = k === 0 ? -1 : 1;
    const inA = (x: number, y: number) => x >= 0 && x < f.cols && y >= 0 && y < f.rows && f.side(x, y) === sd;
    const fixed = (x: number, y: number) => { const i = f.at(x, y); return i >= 0 && f.solid[i] && !f.isChasm(i) && inA(x, y); };
    // Runde 22: Schleier mit Flecken und Dunkel zur Außenwand statt flacher Fläche
    const veil = this.artOn ? this.veilCanvas(k, tint) : null;
    if (!this.artOn) {
      ctx.fillStyle = `rgba(${tint},0.10)`;
      for (let y = r0; y <= r1; y++) {
        const [a, b] = k === 0 ? [0, f.chasmX(0, y)] : [f.chasmX(1, y) + CHASM, f.cols];
        ctx.fillRect(f.left + a * BLOCK, y * BLOCK, (b - a) * BLOCK, BLOCK);
      }
    }
    if (veil) {
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      // neues Feld: der Schleier blendet weich ein, statt plötzlich da zu sein
      const a0 = ctx.globalAlpha, u = Math.max(0, Math.min(1, (this.g.time - veil.t) / VEIL_IN));
      if (u < 1) ctx.globalAlpha = a0 * u;
      ctx.drawImage(veil.c, f.left + (f.cols - veil.cols) * BLOCK / 2, 0, veil.cols * BLOCK, veil.rows * BLOCK);
      ctx.globalAlpha = a0;
      ctx.imageSmoothingEnabled = sm;
    }
    // feste Felskante: mit der Felskulisse malt die Kulisse den Fels selbst (runde Kanten), hier nichts mehr drüber
    const scape = this.g.rockscape.on, B = this.arealBatch, soft = scape && this.artOn;
    const dark = scape ? 'rgba(8,4,14,0.18)' : 'rgba(8,4,14,0.55)', edge = `rgba(${tint},${scape ? 0.3 : 0.45})`;
    for (let y = r0; y <= r1; y++) for (let x = 0; x < f.cols; x++) {
      if (!fixed(x, y)) continue;
      if (soft && this.g.rockscape.isRock(f, f.at(x, y))) continue;
      const px = f.left + x * BLOCK, py = y * BLOCK;
      if (px + BLOCK < v.x0 || px > v.x1) continue;
      const open = (dx: number, dy: number) => inA(x + dx, y + dy) && !fixed(x + dx, y + dy);
      B.add(dark, px, py, BLOCK, BLOCK);
      if (soft) continue;
      if (open(0, 1)) B.add(edge, px, py + BLOCK - 2, BLOCK, 2);
      if (open(0, -1)) B.add(edge, px, py, BLOCK, 2);
      if (open(1, 0)) B.add(edge, px + BLOCK - 2, py + (open(0, -1) ? 2 : 0), 2, BLOCK - (open(0, -1) ? 2 : 0) - (open(0, 1) ? 2 : 0));
      if (open(-1, 0)) B.add(edge, px, py + (open(0, -1) ? 2 : 0), 2, BLOCK - (open(0, -1) ? 2 : 0) - (open(0, 1) ? 2 : 0));
    }
    B.flush(ctx);
    // Name am offenen Areal klein oben
    if (f.wing.open[k]) {
      const cx = k === 0 ? f.left + f.chasmX(0, 1) * BLOCK / 2 : f.left + (f.chasmX(1, 1) + CHASM + f.cols) * BLOCK / 2;
      if (cx > v.x0 - 80 && cx < v.x1 + 80 && v.y0 < BLOCK * 2) {
        ctx.fillStyle = `rgba(${tint},0.9)`;
        outlined(ctx, ar.name.toUpperCase(), cx, BLOCK * 0.5);
      }
    }
  }

  /** Runde 22: neue Schlucht-/Areal-Optik an (Vergleich mit altem Aussehen: ?schlucht=0) */
  artOn = typeof location === 'undefined' || !/[?&]schlucht=0/.test(location.search);

  /** Runde 22c: Felskante der Schlucht zu offenen Höhlen nur als schmaler Rand (Vergleich: false) */
  edgeOpen = true;
  /** Runde 30 (Wunsch der Person: keine harten Schnitte): Schlucht-Fels im Gestein der Nachbar-Blöcke (Vergleich ?schluchtfels=0) */
  hostRock = typeof location === 'undefined' || !/[?&]schluchtfels=0/.test(location.search);
  /** Runde 22: gemalte Schlucht je Seite, neu nur wenn sich Feld oder Verlauf ändert. */
  private chasmArt: [{ base: string; key: string; c: HTMLCanvasElement; x0: number } | null, { base: string; key: string; c: HTMLCanvasElement; x0: number } | null] = [null, null];
  private chasmTmp: HTMLCanvasElement | null = null;
  /**
   * Runde 47 (Leistung): Schlucht und Schleier entstehen in Häppchen. Gehen nur Nachbarblöcke auf, bleibt das alte Bild
   * so lange stehen; bei einem neuen Feld kommt das Bild, während sich das Feld noch von unten aufbaut. Ein laufender
   * Neubau wird nur bei einem anderen Feld abgebrochen (sonst käme er bei schnellem Abbau nie zu Ende).
   */
  private chasmJobs: [{ base: string; key: string; job: Job<{ c: HTMLCanvasElement; x0: number }> } | null, { base: string; key: string; job: Job<{ c: HTMLCanvasElement; x0: number }> } | null] = [null, null];
  /** Zweite Leinwand je Seite: darauf wird gemalt, während die andere noch zu sehen ist. */
  private chasmSpare: [HTMLCanvasElement | null, HTMLCanvasElement | null] = [null, null];
  private chasmCanvas(k: 0 | 1) {
    const f = this.g.field;
    if (typeof document === 'undefined') return null;
    let base = `${f.seed}|${f.depth0}|${f.rows}|${f.cols}|${this.edgeOpen}|${this.hostRock}|`, key = '';
    // offene Nachbarzellen (Höhle neben der Schlucht) ändern die Felskante: Bitmuster je Reihe im Schlüssel
    const open = (x: number, y: number) => this.edgeOpen && x >= 0 && x < f.cols && y >= 0 && y < f.rows && f.isOpen(f.at(x, y));
    for (let y = 0; y < f.rows; y++) {
      const cx = f.chasmX(k, y);
      base += cx + ',';
      key += (open(cx - 1, y) ? 1 : 0) + (open(cx + 2, y) ? 2 : 0);
    }
    const old = this.chasmArt[k];
    const okOld = old && old.base === base ? old : null;
    if (okOld && okOld.key === key) return okOld;
    let j = this.chasmJobs[k];
    if (!j || j.base !== base) j = this.chasmJobs[k] = { base, key, job: this.chasmPaint(k, open) };
    const done = sliceValue(j.job);
    if (!done) return okOld;
    this.chasmJobs[k] = null;
    this.chasmSpare[k] = old?.c ?? null;
    return (this.chasmArt[k] = { base, key: j.key, c: done.c, x0: done.x0 });
  }
  private *chasmPaint(k: 0 | 1, now: (x: number, y: number) => boolean): Job<{ c: HTMLCanvasElement; x0: number }> {
    const f = this.g.field;
    // Stand der offenen Nachbarzellen zu Beginn festhalten (während der Häppchen wird weiter gegraben)
    const seen = new Uint8Array(f.cols * f.rows);
    for (let y = 0; y < f.rows; y++) { const cx = f.chasmX(k, y); for (const x of [cx - 1, cx + 2]) if (now(x, y)) seen[y * f.cols + x] = 1; }
    const open = (x: number, y: number) => x >= 0 && x < f.cols && y >= 0 && y < f.rows && seen[y * f.cols + x] === 1;
    const art = yield* chasmJob(y => f.chasmX(k, y), f.rows, BLOCK, (f.seed | 0) + k * 977, open, this.hostRock);
    yield;
    const c = this.chasmSpare[k] ?? document.createElement('canvas'); // Leistung Runde 32: Leinwand weiterverwenden
    this.chasmSpare[k] = null;
    c.width = art.w; c.height = art.h;
    const cc = c.getContext('2d')!;
    if (art.rock) {
      // Runde 30: Fels in den Schlucht-Zellen = Gestein wie die Nachbar-Blöcke (läuft ohne Schnitt herein), nur wo das Bild Fels zeigt
      cc.save();
      cc.translate(-(f.left + art.x0 * BLOCK), 0);
      // Runde 32: auch in offene Nachbarzellen, wo der Schlucht-Rand hineinschwingt (Gestein der angrenzenden Schlucht-Zelle)
      const hostAt = (y: number, x: number, dy = 0) => {
        const c = f.chasmX(k, y), n = x - c;
        if (n < -1 || n > 2 || x < 0 || x >= f.cols || ((n < 0 || n > 1) && !open(x, y))) return;
        const i = f.at(c + Math.max(0, Math.min(1, n)), y);
        this.g.paintHost(cc, i, f.left + x * BLOCK + BLOCK / 2, y * BLOCK + BLOCK / 2 + dy, ((i + f.depth0 * 977) * 2654435761) >>> 0, null);
      };
      const xs = (y: number) => { const c = f.chasmX(k, y); return [c - 1, c, c + 1, c + 2]; };
      for (let y = 0; y < f.rows; y++) { for (const x of xs(y)) hostAt(y, x); if (y % 4 === 3) yield; }
      // Runde 32: Gesteinswechsel zwischen zwei Reihen wellig statt waagerechter Naht
      const seed = (f.seed | 0) + k * 977;
      for (let y = 1; y < f.rows; y++) {
        const yb = y * BLOCK, x0 = (f.chasmX(k, y) - 1) * BLOCK, x1 = (f.chasmX(k, y) + 3) * BLOCK;
        for (const dir of [1, -1]) {
          cc.save();
          cc.beginPath();
          for (let px = x0; px < x1; px++) {
            const wv = Math.round((vnoise(px / 6, y * 3.1, seed + 211) - 0.5) * 14);
            if (dir === 1 && wv > 0) cc.rect(f.left + px, yb, 1, wv);
            if (dir === -1 && wv < 0) cc.rect(f.left + px, yb + wv, 1, -wv);
          }
          cc.clip();
          // obere Reihe läuft nach unten herein bzw. untere nach oben (gleiches Bild, nur verschoben)
          if (dir === 1) for (const x of xs(y - 1)) hostAt(y - 1, x, BLOCK);
          else for (const x of xs(y)) hostAt(y, x, -BLOCK);
          cc.restore();
        }
        if (y % 2) yield;
      }
      cc.restore();
      yield;
      // Leistung Runde 32: Fels-Maske per destination-in statt getImageData (Rücklesen von der Grafikkarte ist langsam),
      // Maske ist 0 oder 255 → gleiches Ergebnis wie Alpha auf 0 setzen
      const mk = new ImageData(art.w, art.h), md = mk.data;
      for (let p = 0; p < art.rock.length; p++) if (art.rock[p]) md[p * 4 + 3] = 255;
      const tmp = this.chasmTmp ?? (this.chasmTmp = document.createElement('canvas'));
      tmp.width = art.w; tmp.height = art.h;
      const tc = tmp.getContext('2d')!;
      tc.putImageData(mk, 0, 0);
      cc.globalCompositeOperation = 'destination-in';
      cc.drawImage(tmp, 0, 0);
      cc.globalCompositeOperation = 'source-over';
      tc.putImageData(new ImageData(art.data, art.w, art.h), 0, 0);
      cc.drawImage(tmp, 0, 0);
    } else cc.putImageData(new ImageData(art.data, art.w, art.h), 0, 0);
    return { c, x0: art.x0 };
  }

  /** Runde 22: Areal-Schleier je Seite (4 Teile je Zelle, weich hochskaliert). */
  private veilArt: [VeilArt | null, VeilArt | null] = [null, null];
  private veilJobs: [{ key: string; job: Job<HTMLCanvasElement> } | null, { key: string; job: Job<HTMLCanvasElement> } | null] = [null, null];
  private veilCanvas(k: 0 | 1, tint: string) {
    const f = this.g.field;
    if (typeof document === 'undefined') return null;
    const sd = k === 0 ? -1 : 1;
    let key = `${f.seed}|${f.depth0}|${f.rows}|${f.cols}|${tint}|`;
    for (let y = 0; y < f.rows; y++) key += f.chasmX(k, y) + ',';
    const old = this.veilArt[k];
    if (old && old.key === key) return old;
    let j = this.veilJobs[k];
    if (!j || j.key !== key) j = this.veilJobs[k] = { key, job: this.veilPaint(k, sd, tint) };
    const done = sliceValue(j.job);
    // Feld wächst: bis zum neuen Bild bleibt der alte Schleier in der Mitte stehen, dann ohne Einblenden wechseln
    const same = old && old.seed === f.seed && old.depth === f.depth0 ? old : null;
    if (!done) return same;
    this.veilJobs[k] = null;
    return (this.veilArt[k] = { key, c: done, t: same || !old ? -9 : this.g.time, seed: f.seed, depth: f.depth0, cols: f.cols, rows: f.rows });
  }
  private *veilPaint(k: 0 | 1, sd: number, tint: string): Job<HTMLCanvasElement> {
    const f = this.g.field;
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < f.cols && y < f.rows && f.side(x, y) === sd;
    // Wand = Außenrand des Areals (Felslinie oben/unten, Außenwand, ausgefranster Rand), nicht die Schlucht-Seite
    const walls: [number, number][] = [];
    for (let y = -1; y <= f.rows; y++) for (let x = -1; x <= f.cols; x++) {
      const outer = x < 0 || y < 0 || x >= f.cols || y >= f.rows;
      if (outer ? (x < 0 ? k === 0 : x >= f.cols ? k === 1 : inside(Math.max(0, Math.min(f.cols - 1, x)), Math.max(0, Math.min(f.rows - 1, y))))
        : inside(x, y) && (f.edge[f.at(x, y)] === 1 || y === 0 || y === f.rows - 1 || x === 0 || x === f.cols - 1)) walls.push([x, y]);
    }
    const grid = new Map<number, [number, number][]>();
    for (const w of walls) { const gk = (w[0] >> 2) * 4096 + (w[1] >> 2); (grid.get(gk) ?? grid.set(gk, []).get(gk)!).push(w); }
    const wall = (u: number, v: number) => {
      let best = 9;
      const gx = Math.floor(u) >> 2, gy = Math.floor(v) >> 2;
      for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const [x, y] of grid.get(a * 4096 + b) ?? []) {
        const dx = Math.max(x - u, 0, u - (x + 1)), dy = Math.max(y - v, 0, v - (y + 1));
        best = Math.min(best, Math.hypot(dx, dy));
      }
      return best;
    };
    const rgb = tint.split(',').map(Number) as [number, number, number];
    yield;
    const art = yield* veilJob(f.cols, f.rows, 4, rgb, (f.seed | 0) + 31 + k * 53, inside, wall);
    const c = document.createElement('canvas');
    c.width = art.w; c.height = art.h;
    c.getContext('2d')!.putImageData(new ImageData(art.data, art.w, art.h), 0, 0);
    return c;
  }

  private renderLift(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field;
    if (!g.st.expedition.lift || !g.s.exp.liftBuilt) return;
    const cx = (f.shaftX0 + f.shaftX1) / 2;
    const top = GROUND_Y - 6, bot = Math.max(top + 8, this.liftBottom);
    const cy = Math.round(top + Math.min(this.cabY, bot - top));
    if (!g.inView(cx, cy, 80) && !g.inView(cx, top, 40)) return;
    // Führungsschienen und Seil
    ctx.fillStyle = 'rgba(90,70,60,0.7)';
    ctx.fillRect(cx - 9, top, 1, bot - top + 6);
    ctx.fillRect(cx + 8, top, 1, bot - top + 6);
    ctx.fillStyle = '#b8a890';
    ctx.fillRect(cx, top - 6, 1, cy - top + 2);
    if (hasAnim('expedition', 'lift_cabin')) {
      // Kabine und Umlenkrad als Pixel-Sprites; das Rad dreht sich, während der Korb fährt
      drawSprite(ctx, 'expedition', 'lift_cabin', 0, cx, cy + 0.5);
      drawSprite(ctx, 'expedition', 'lift_wheel', this.cabSpin, cx + 0.5, top - 8);
      return;
    }
    // Kabine
    ctx.fillStyle = '#5a3420'; ctx.fillRect(cx - 8, cy - 4, 16, 9);
    ctx.fillStyle = '#a8703f'; ctx.fillRect(cx - 7, cy - 3, 14, 2);
    ctx.fillStyle = '#c08a50'; ctx.fillRect(cx - 8, cy + 4, 16, 1);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(cx - 1, cy - 2, 2, 2);
    // Umlenkrad oben
    ctx.fillStyle = '#8a7a6a'; ctx.fillRect(cx - 3, top - 9, 7, 3);
  }

  /** Lichter für den Licht-Pass (Fundstellen leuchten leicht). */
  lights(): [number, number, number][] {
    const f = this.g.field, out: [number, number, number][] = [];
    for (const c of this.scanned) if (f.isAlive(c)) { const [x, y] = f.center(c); out.push([x, y, 14]); }
    this.plus.lights(out);
    return out;
  }
}
