// Expedition 2 (Runde 6), läuft als Teil von world/expedition.ts (game.expedition.plus):
// - Basislager: Zelte unten im Schacht, müde Krümel schlafen dort statt im Dorf (kürzere Wege).
// - Seilbahn: Gondel über dem Feld zwischen den Seitenstollen; Krümel queren schneller, Stollen-Loot höher.
// - Expeditions-Ziele im Seitenstollen (Pilzgrotte, Alte Ruine, Kristallhöhle, Verlassenes Lager): ganz abbauen = Belohnung.
// - Tiefen-Scanner: ortet Ultra-Punkte (Krümel graben gezielt hin), höhere Stufen verstecken mehr davon.
// - Wasser- und Gastaschen: gesperrt, bis Krümel eine Pumpe/einen Lüfter gebaut haben. Nie ein Hindernis für die Ebene.
// Knappe Materialien als Tor: Holz, Zahnräder und Leuchtkristalle (aus Kristallhöhlen, selten aus tiefen Fundstellen).
// Grafik: Sprites aus Sheet 'expedition2', solange es fehlt Platzhalter.
import { oreTxt } from '../coins';
import { fmt } from '../format';
import { sfx } from '../sfx';
import { isUnlocked } from '../data/unlocks';
import {
  CABLE_COGS, CABLE_CRYSTAL, CABLE_WOOD, CAMP_COGS, CAMP_WOOD, DEEP_COGS, DEEP_CRYSTAL, GOAL_BY_ID, SECURE_TIME,
  cableLoot, cableMult, campRest, campShare, deepEvery, goalReward, pickGoal, pocketCost, pocketReward, pocketsFor, secureTimeMult, ultraExtra,
} from '../data/expedition';
import { BLOCK, type Field } from './field';
import type { Pocket } from './expgen';
import { glow } from './glow';
import { drawSprite, hasAnim, sheets } from '../assets';
import type { Game } from './game';

const rnd = Math.random;
/** k.house für Krümel, die im Basislager schlafen */
export const CAMP_HOUSE = -2;

type Kr = Game['krumel'][number];
interface Need { x: number; y: number; holz: number; zahnrad: number; kristall: number; label: string }

export class ExpeditionPlus {
  private field: Field | null = null;
  /** geortete Ultra-Punkte (Zellen) */
  ultraFound = new Set<number>();
  private deepT = 12;
  private deepPulse: { y: number; max: number } | null = null;
  private fxT = 0;
  private campUsed = 0;
  private gondola = 0;
  private gondolaDir = 1;
  private needs: Need[] = [];
  private buildMsgT = 0;

  constructor(private g: Game) {}

  private sync() {
    const f = this.g.field;
    if (this.field === f) return;
    this.field = f;
    this.ultraFound = new Set();
    this.deepPulse = null;
    this.needs = [];
  }

  // ---------------- Feld-Erzeugung ----------------
  /** Zusatz für SpecialChances: Ziel im Seitenstollen, Taschen, Extra-Ultra-Punkte, Seilbahn-Loot. */
  chances(wing: number, wingLoot: number) {
    const g = this.g, s = g.s, ex = g.st.expedition, f = g.field as Field | undefined;
    const depth = f ? f.depth0 + f.span : s.run?.maxDepth || 0;
    const out: { goal?: string; pockets?: { wasser: number; gas: number }; ultraExtra?: number; wingLoot: number } = { wingLoot };
    if (s.exp.cableBuilt && ex.cable) out.wingLoot = wingLoot * cableLoot(ex.cable);
    if (!isUnlocked(s, 'expedition')) return out;
    if (wing && ex.goal && rnd() < ex.goal) out.goal = pickGoal(depth, s.mats.kristall || 0);
    out.pockets = pocketsFor(depth, g.st.fieldCols * g.st.fieldRows);
    if (ex.deep && s.exp.deepBuilt && isUnlocked(s, 'ultra')) out.ultraExtra = ultraExtra(ex.deep);
    return out;
  }

  // ---------------- Krümel ----------------
  scoreBias(i: number): number {
    const f = this.g.field;
    if (this.ultraFound.size && this.ultraFound.has(i)) return -9;
    const gl = f.wing.goal;
    if (gl && !gl.done && gl.cells.includes(i)) return -3;
    return 0;
  }

  /** Seilbahn: quer über die oberen Reihen geht es schneller. */
  moveMult(k: { x: number; y: number }, dx: number, dy: number): number {
    const ex = this.g.st.expedition;
    if (!ex.cable || !this.g.s.exp.cableBuilt || !this.g.field.wing.wl) return 1;
    if (Math.abs(dx) <= Math.abs(dy) * 1.5 || k.y > BLOCK * 3 || k.y < -BLOCK) return 1;
    return cableMult(ex.cable);
  }

  // ---------------- Basislager ----------------
  campCenter(): [number, number] {
    const f = this.g.field;
    return [f.shaftX0 + 18, -6];
  }

  /** Müder Krümel im Feld: Platz im Basislager? Dann dorthin schlafen gehen (true). */
  toCamp(k: Kr): boolean {
    const g = this.g, ex = g.st.expedition, f = g.field;
    if (!ex.camp || !g.s.exp.campBuilt || f.appear < 1 || k.y <= 0 || k.kind === 'geist') return false;
    const cap = Math.max(2, g.st.beds * campShare(ex.camp));
    if (cap - this.campUsed < k.weight * 0.5) return false;
    const [cx, cy] = this.campCenter();
    const p = g.pathHome(k, cx);
    const path: number[] = [];
    for (let n = 0; n < p.length; n += 2) {
      if (p[n + 1] < cy - 3) break;
      path.push(p[n], p[n + 1]);
    }
    // nur über den Hauptschacht (am Kletterseil oben ginge es quer durchs Erdreich)
    const lx = path.length ? path[path.length - 2] : k.x;
    if (lx < f.shaftX0 - 2 || lx > f.shaftX1 + 2) return false;
    path.push(cx + (rnd() - 0.5) * 20, cy);
    this.campUsed += k.weight;
    k.mining = false; k.mode = 'tobed'; k.house = CAMP_HOUSE; k.target = -1;
    k.path = path; k.pi = 0;
    if (rnd() < 0.25) g.float(k.x, k.y - 12, ['ab ins Zelt', 'gähn', 'Lagerfeuer!'][Math.floor(rnd() * 3)], '#ffd9a0', 6);
    return true;
  }

  /** Ausgeschlafen im Basislager: gleich unten weiterarbeiten. */
  wakeCamp(k: Kr) {
    const [cx, cy] = this.campCenter();
    k.x = cx + (rnd() - 0.5) * 24;
    k.y = cy - 2;
  }

  // ---------------- Ablauf ----------------
  update(dt: number) {
    this.sync();
    const g = this.g, f = g.field, s = g.s, ex = g.st.expedition;
    let used = 0;
    const faster = ex.camp ? 1 / campRest(ex.camp) - 1 : 0;
    for (const k of g.krumel) if (k.house === CAMP_HOUSE && (k.mode === 'tobed' || k.mode === 'sleep')) {
      used += k.weight;
      if (k.mode === 'sleep') k.rest -= dt * faster;
    }
    this.campUsed = used;
    if (f.appear < 1) return;
    this.fxT -= dt;
    this.buildMsgT -= dt;
    this.autoBuild();
    if (f.wing.pockets?.length) this.updatePockets(dt);
    this.updateDeep(dt);
    if (s.exp.cableBuilt && ex.cable && f.wing.wl) {
      this.gondola += this.gondolaDir * dt * 0.12 * cableMult(ex.cable);
      if (this.gondola >= 1) { this.gondola = 1; this.gondolaDir = -1; }
      if (this.gondola <= 0) { this.gondola = 0; this.gondolaDir = 1; }
    }
    if (this.fxT <= 0) this.fxT = 0.3;
  }

  /** Basislager, Seilbahn und Tiefen-Scanner bauen sich von selbst, sobald das Material reicht. */
  private autoBuild() {
    const g = this.g, s = g.s, ex = g.st.expedition, m = s.mats, f = g.field;
    const has = (h: number, z: number, k: number) => (m.holz || 0) >= h && (m.zahnrad || 0) >= z && (m.kristall || 0) >= k;
    const pay = (h: number, z: number, k: number) => { m.holz = (m.holz || 0) - h; m.zahnrad = (m.zahnrad || 0) - z; if (k) m.kristall = (m.kristall || 0) - k; };
    const cx = (f.shaftX0 + f.shaftX1) / 2;
    if (ex.camp && !s.exp.campBuilt && has(CAMP_WOOD, CAMP_COGS, 0)) {
      pay(CAMP_WOOD, CAMP_COGS, 0);
      s.exp.campBuilt = true;
      this.celebrate('Basislager gebaut!', 'Müde Krümel schlafen jetzt unten im Schacht', cx, -8);
    }
    if (ex.cable && !s.exp.cableBuilt && f.wing.wl && has(CABLE_WOOD, CABLE_COGS, CABLE_CRYSTAL)) {
      pay(CABLE_WOOD, CABLE_COGS, CABLE_CRYSTAL);
      s.exp.cableBuilt = true;
      this.celebrate('Seilbahn gebaut!', `Die Gondel verbindet die Seitenstollen · Loot dort ×${fmt(cableLoot(ex.cable))} ab der nächsten Ebene`, cx, -4);
    }
    if (ex.deep && !s.exp.deepBuilt && has(0, DEEP_COGS, DEEP_CRYSTAL)) {
      pay(0, DEEP_COGS, DEEP_CRYSTAL);
      s.exp.deepBuilt = true;
      this.deepT = 2;
      this.celebrate('Tiefen-Scanner gebaut!', 'Er ortet jetzt Ultra-Punkte im Feld', cx, f.height);
    }
  }

  private celebrate(text: string, sub: string, x: number, y: number) {
    const g = this.g;
    g.banner = { text, sub, life: 3, color: '#ffe08a' };
    g.confetti(x, y, 60);
    g.ring(x, y, '#ffe08a', 30);
    sfx('win');
    g.emit('stats');
  }

  // ---------------- Wasser- und Gastaschen ----------------
  private pocketPos(p: Pocket): [number, number] {
    const f = this.g.field;
    let x = 0, y = 0;
    for (const c of p.cells) { const [cx, cy] = f.center(c); x += cx; y += cy; }
    return [x / p.cells.length, y / p.cells.length];
  }

  private updatePockets(dt: number) {
    const g = this.g, f = g.field, s = g.s, ex = g.st.expedition;
    const time = SECURE_TIME * secureTimeMult(ex.secure);
    if (this.fxT <= 0) this.needs = [];
    for (const p of f.wing.pockets!) {
      if (p.secured) continue;
      const [x, y] = this.pocketPos(p);
      if (p.prog >= 0) {
        p.prog += dt;
        if (this.fxT <= 0 && g.onScreen(x, y)) {
          g.chips(x + (rnd() - 0.5) * BLOCK, y, p.kind === 'wasser' ? '#7ac8ff' : '#a0f070', 2);
          if (rnd() < 0.3) sfx('tick', 0.6 + rnd() * 0.3);
          if (rnd() < 0.08) g.float(x, y - 14, p.kind === 'wasser' ? ['pump pump', 'gluck'][Math.floor(rnd() * 2)] : ['surr', 'frische Luft!'][Math.floor(rnd() * 2)], '#e0e8ff', 6);
        }
        if (p.prog >= time) this.securePocket(p, x, y);
        continue;
      }
      if (this.fxT > 0) continue;
      if (!p.cells.some(c => f.exposed[c])) continue; // noch nicht freigelegt
      const c = pocketCost(p.kind, f.layer, ex.secure);
      if ((s.mats.holz || 0) < c.holz || (s.mats.zahnrad || 0) < c.zahnrad) {
        this.needs.push({ x, y, holz: c.holz, zahnrad: c.zahnrad, kristall: 0, label: p.kind === 'wasser' ? 'PUMPE' : 'LÜFTER' });
        continue;
      }
      s.mats.holz = (s.mats.holz || 0) - c.holz;
      if (c.zahnrad) s.mats.zahnrad = (s.mats.zahnrad || 0) - c.zahnrad;
      p.prog = 0;
      g.float(x, y - 14, p.kind === 'wasser' ? 'Pumpe wird gebaut!' : 'Lüfter wird gebaut!', '#ffe08a', 7);
      g.ring(x, y, '#ffe08a', 16);
      if (g.onScreen(x, y)) sfx('card', 0.9);
      g.emit('stats');
    }
  }

  private securePocket(p: Pocket, x: number, y: number) {
    const g = this.g, f = g.field, s = g.s, st = g.st;
    f.securePocket(p);
    g.dirty();
    s.exp.secured++;
    const mult = pocketReward(st.expedition.secure);
    const water = p.kind === 'wasser';
    const ore = Math.max(30, s.oreRate * (water ? 8 : 12)) * mult;
    g.addOre(ore, x, y, true);
    for (const k of g.krumel) {
      if (water) k.warm = Math.max(k.warm, st.warmDur || 20);
      else k.rested = Math.max(k.rested, 60);
      k.retryT = 0;
    }
    g.confetti(x, y, 40);
    g.ring(x, y, water ? '#7ac8ff' : '#a0f070', 30);
    if (g.onScreen(x, y)) sfx('relic', water ? 1 : 1.15);
    g.rewards.toast({
      text: water ? 'Wassertasche gesichert!' : 'Gastasche gesichert!',
      sub: `${water ? 'Frisches Quellwasser: alle Krümel sind aufgewärmt' : 'Leuchtgas abgefüllt: alle Krümel sind erholt'} · +${oreTxt(ore)}`,
      color: water ? '#7ac8ff' : '#a0f070',
    });
    g.emit('field');
  }

  /** Klick auf eine ungesicherte Tasche: sagen, was fehlt. */
  hint(i: number): boolean {
    const g = this.g, f = g.field;
    if (i < 0 || !f.pocketLock[i]) return false;
    const p = f.wing.pockets?.find(q => q.cells.includes(i));
    if (!p) return false;
    const c = pocketCost(p.kind, f.layer, g.st.expedition.secure);
    const [x, y] = f.center(i);
    const what = p.kind === 'wasser' ? 'Wassertasche: Krümel bauen eine Pumpe' : 'Gastasche: Krümel bauen einen Lüfter';
    g.float(x, y - 10, `${what} (${c.holz} Holz${c.zahnrad ? ` + ${c.zahnrad} Zahnräder` : ''})`, '#cfe6ff', 6);
    return true;
  }

  // ---------------- Expeditions-Ziele ----------------
  /** Block zerbrochen: Teil eines Ziels? Ganzes Ziel abgebaut = Belohnung. */
  onBreak(i: number, x: number, y: number) {
    const g = this.g, f = g.field, gl = f.wing.goal;
    this.ultraFound.delete(i);
    if (!gl || gl.done) return;
    let hit = false;
    for (const c of f.cellsOf(i)) { const n = gl.cells.indexOf(c); if (n >= 0) { gl.cells.splice(n, 1); hit = true; } }
    if (!hit) return;
    const def = GOAL_BY_ID[gl.kind];
    if (gl.cells.length) {
      if (rnd() < 0.5) g.float(x, y - 12, `${def?.name ?? 'Ziel'} ${gl.total - gl.cells.length}/${gl.total}`, def?.color ?? '#fff', 6);
      return;
    }
    gl.done = true;
    this.goalReward(gl.kind, x, y);
  }

  private goalReward(kind: string, x: number, y: number) {
    const g = this.g, s = g.s, f = g.field, def = GOAL_BY_ID[kind];
    const r = goalReward(kind, f.layer);
    const parts: string[] = [];
    if (r.holz) { s.mats.holz = (s.mats.holz || 0) + r.holz; parts.push(`+${r.holz} Holz`); }
    if (r.zahnrad) { s.mats.zahnrad = (s.mats.zahnrad || 0) + r.zahnrad; parts.push(`+${r.zahnrad} Zahnräder`); }
    if (r.kristall) { s.mats.kristall = (s.mats.kristall || 0) + r.kristall; parts.push(`+${r.kristall} Leuchtkristalle`); }
    if (r.packs) { s.packs += r.packs; g.emitPack(); parts.push(`+${r.packs} Booster-Pack`); }
    if (r.ultra) {
      if (isUnlocked(s, 'ultra')) { s.ultra += r.ultra; g.emit('ultra'); parts.push(`+${r.ultra} Ultra-Punkt`); }
      else { s.mats.kristall = (s.mats.kristall || 0) + 1; parts.push('+1 Leuchtkristall'); }
    }
    const ore = Math.max(40, s.oreRate * 15);
    g.addOre(ore, x, y, true);
    parts.push(`+${oreTxt(ore)}`);
    const first = !s.expLog[kind];
    s.expLog[kind] = (s.expLog[kind] || 0) + 1;
    g.confetti(x, y, 90);
    for (let n = 0; n < 3; n++) g.ring(x, y, [def.color, '#ffffff', '#ffe08a'][n], 24 + n * 18);
    g.sparkle(x, y, 24);
    g.shake = Math.max(g.shake, 5);
    sfx(first ? 'epic' : 'relic');
    g.banner = { text: (first ? 'Neu entdeckt: ' : '') + def.name + '!', sub: parts.join(' · '), life: 3.6, color: def.color };
    g.emit('stats');
  }

  // ---------------- Tiefen-Scanner ----------------
  private updateDeep(dt: number) {
    const g = this.g, f = g.field, ex = g.st.expedition;
    if (this.deepPulse) {
      const p = this.deepPulse;
      p.y -= dt * BLOCK * 14;
      for (let i = 0; i < f.special.length; i++) {
        if (f.special[i] !== 'ultra' || !f.isAlive(i) || this.ultraFound.has(i)) continue;
        const [cx, cy] = f.center(i);
        if (cy < p.y) continue;
        this.ultraFound.add(i);
        g.float(cx, cy - 12, 'ULTRA geortet!', '#b6f0ff', 8);
        g.ring(cx, cy, '#b6f0ff', 22);
        if (g.onScreen(cx, cy)) sfx('coin', 1.6);
        for (const k of g.krumel) k.retryT = 0;
      }
      if (p.y < -BLOCK) this.deepPulse = null;
    }
    if (!ex.deep || !g.s.exp.deepBuilt || !isUnlocked(g.s, 'ultra')) return;
    if ((this.deepT -= dt) > 0) return;
    this.deepT = deepEvery(ex.deep) * (0.85 + rnd() * 0.3);
    if (f.ultraLeft <= this.ultraFound.size) return;
    this.deepPulse = { y: f.height + BLOCK, max: f.height };
    const x = (f.shaftX0 + f.shaftX1) / 2;
    if (g.onScreen(x, f.height)) sfx('portal', 0.7);
  }

  // ---------------- Zeichnen ----------------
  render(ctx: CanvasRenderingContext2D) {
    this.sync();
    const g = this.g, f = g.field, t = g.time, s = g.s;
    ctx.font = '6px Silkscreen, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Ziel im Seitenstollen
    const gl = f.wing.goal;
    if (gl && !gl.done) {
      const def = GOAL_BY_ID[gl.kind];
      for (const c of gl.cells) {
        if (!f.isAlive(c)) continue;
        const [x, y] = f.center(c);
        if (!g.inView(x, y, BLOCK)) continue;
        this.drawGoalCell(ctx, gl.kind, c, x, y, t);
      }
      const open = f.wing.open[gl.side < 0 ? 0 : 1];
      if (gl.cells.length) {
        const [x, y] = f.center(gl.cells[0]);
        if (g.inView(x, y, 40)) {
          ctx.fillStyle = 'rgba(12,9,18,0.75)';
          ctx.fillRect(x - 28, y - BLOCK - 8, 56 + BLOCK * 2, 9);
          ctx.fillStyle = def?.color ?? '#fff';
          ctx.fillText((open ? '' : '? ') + (def?.name ?? 'Ziel').toUpperCase(), x + BLOCK, y - BLOCK - 3.5 + Math.sin(t * 2) * 0.5);
        }
      }
    }
    // Taschen
    for (const p of f.wing.pockets || []) {
      if (p.secured) continue;
      const water = p.kind === 'wasser';
      for (const c of p.cells) {
        if (!f.isAlive(c)) continue;
        const [x, y] = f.center(c);
        if (!g.inView(x, y, BLOCK)) continue;
        const sheet = water ? 'pocket_water' : 'pocket_gas';
        if (hasAnim('expedition2', sheet)) drawSprite(ctx, 'expedition2', sheet, t + c * 0.21, x, y, { alpha: 0.9 });
        else {
          const a = 0.35 + 0.15 * Math.sin(t * 2 + c);
          ctx.fillStyle = water ? `rgba(90,170,255,${a})` : `rgba(150,230,90,${a})`;
          ctx.fillRect(x - BLOCK / 2, y - BLOCK / 2, BLOCK, BLOCK);
          ctx.fillStyle = water ? 'rgba(200,235,255,0.7)' : 'rgba(220,255,190,0.7)';
          const b = (t * (water ? 6 : 4) + c * 3) % BLOCK;
          ctx.fillRect(x - 4 + (c % 3) * 3, y + BLOCK / 2 - b, 2, 2);
        }
      }
      const [x, y] = this.pocketPos(p);
      if (!g.inView(x, y, 40)) continue;
      if (p.prog >= 0) {
        const q = Math.min(1, p.prog / (SECURE_TIME * secureTimeMult(g.st.expedition.secure)));
        const tool = water ? 'pump' : 'vent';
        if (hasAnim('expedition2', tool)) drawSprite(ctx, 'expedition2', tool, t, x, y - BLOCK);
        else { ctx.fillStyle = '#8a7a6a'; ctx.fillRect(x - 4, y - BLOCK - 4, 8, 7); ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 1, y - BLOCK - 2, 2, 2); }
        ctx.fillStyle = '#0c0912'; ctx.fillRect(x - 12, y - BLOCK - 10, 24, 4);
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - 11, y - BLOCK - 9, Math.round(22 * q), 2);
      }
    }
    for (const n of this.needs) {
      if (!g.inView(n.x, n.y, 40)) continue;
      const holz = s.mats.holz || 0, zr = s.mats.zahnrad || 0;
      ctx.fillStyle = 'rgba(12,9,18,0.8)';
      ctx.fillRect(n.x - 30, n.y - 22, 60, n.zahnrad ? 18 : 11);
      ctx.fillStyle = `rgba(255,224,138,${0.75 + 0.25 * Math.sin(t * 3)})`;
      ctx.fillText(n.label, n.x, n.y - 18);
      ctx.fillStyle = holz >= n.holz ? '#a0e0a0' : '#ff9a8a';
      ctx.fillText(`Holz ${fmt(Math.floor(holz))}/${n.holz}`, n.x, n.y - 12);
      if (n.zahnrad) { ctx.fillStyle = zr >= n.zahnrad ? '#a0e0a0' : '#ff9a8a'; ctx.fillText(`Zahnrad ${fmt(Math.floor(zr))}/${n.zahnrad}`, n.x, n.y - 6); }
    }
    // geortete Ultra-Punkte
    for (const c of this.ultraFound) {
      if (!f.isAlive(c)) continue;
      const [x, y] = f.center(c);
      if (!g.inView(x, y, BLOCK)) continue;
      const p = 0.5 + 0.5 * Math.sin(t * 5 + c);
      glow(ctx, x, y, 10 + 4 * p, '182,240,255', 0.4);
      ctx.strokeStyle = `rgba(230,250,255,${0.5 + 0.4 * p})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - BLOCK / 2 + 0.5 - p, y - BLOCK / 2 + 0.5 - p, BLOCK - 1 + 2 * p, BLOCK - 1 + 2 * p);
      ctx.fillStyle = '#e6faff';
      ctx.fillText('U', x, y - BLOCK + Math.sin(t * 4 + c) * 1.5);
    }
    // Tiefen-Scanner-Puls: Linie, die von unten nach oben durchs Feld läuft
    if (this.deepPulse) {
      const y = this.deepPulse.y;
      ctx.fillStyle = 'rgba(182,240,255,0.35)';
      ctx.fillRect(f.left, y - 1, f.width, 2);
      ctx.fillStyle = 'rgba(182,240,255,0.12)';
      ctx.fillRect(f.left, y, f.width, 10);
    }
    this.renderCable(ctx);
    this.renderCamp(ctx);
  }

  private drawGoalCell(ctx: CanvasRenderingContext2D, kind: string, c: number, x: number, y: number, t: number) {
    const name = 'goal_' + kind;
    const h = BLOCK / 2, hh = (c * 2654435761) >>> 0;
    if (hasAnim('expedition2', name)) {
      // fps 0 = Varianten: fest je Zelle eine wählen
      const a = sheets.expedition2.animations[name];
      drawSprite(ctx, 'expedition2', name, t + c * 0.13, x, y, a.fps === 0 ? { frame: hh % a.frames.length } : undefined);
      return;
    }
    if (kind === 'ruine') {
      ctx.fillStyle = 'rgba(200,180,140,0.55)';
      for (let r = 0; r < 3; r++) ctx.fillRect(x - h + 1 + (r % 2) * 3, y - h + 2 + r * 5, 12, 3);
    } else if (kind === 'pilz') {
      ctx.fillStyle = '#ff9ad0'; ctx.fillRect(x - 4 + (hh % 4), y - 3, 7, 3);
      ctx.fillStyle = '#f0e0d0'; ctx.fillRect(x - 1 + (hh % 4), y, 2, 4);
    } else if (kind === 'kristall') {
      const p = 0.5 + 0.5 * Math.sin(t * 3 + c);
      ctx.fillStyle = `rgba(160,245,255,${0.4 + 0.4 * p})`;
      ctx.fillRect(x - 2 + (hh % 5) - 2, y - 5, 3, 8); ctx.fillRect(x + 2, y - 2, 2, 5);
    } else if (kind === 'lager') {
      ctx.fillStyle = '#8a5a30'; ctx.fillRect(x - 5, y - 3, 10, 8);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 5, y, 10, 1);
    }
  }

  private renderCamp(ctx: CanvasRenderingContext2D) {
    const g = this.g, t = g.time;
    if (!g.st.expedition.camp || !g.s.exp.campBuilt) return;
    const [cx, cy] = this.campCenter();
    if (!g.inView(cx, cy, 60)) return;
    // Plattform, zwei Zelte, Lagerfeuer
    ctx.fillStyle = '#5a3420'; ctx.fillRect(cx - 18, cy + 4, 40, 3);
    ctx.fillStyle = '#a8703f'; ctx.fillRect(cx - 18, cy + 4, 40, 1);
    for (const [k, tx] of [[0, cx - 10], [1, cx + 12]] as const) {
      if (hasAnim('expedition2', 'camp_tent')) drawSprite(ctx, 'expedition2', 'camp_tent', 0, tx, cy - 1, { frame: k });
      else {
        ctx.fillStyle = k ? '#c06a50' : '#5a8ac0';
        ctx.beginPath(); ctx.moveTo(tx - 7, cy + 4); ctx.lineTo(tx, cy - 6); ctx.lineTo(tx + 7, cy + 4); ctx.fill();
        ctx.fillStyle = '#1a1020'; ctx.fillRect(tx - 1, cy, 2, 4);
      }
    }
    if (hasAnim('expedition2', 'camp_fire')) drawSprite(ctx, 'expedition2', 'camp_fire', t, cx + 1, cy + 1);
    else {
      const fl = 2 + Math.sin(t * 12) * 1;
      ctx.fillStyle = '#ff9a4a'; ctx.fillRect(cx, cy + 3 - fl, 3, fl);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(cx + 1, cy + 3 - fl * 0.6, 1, fl * 0.6);
    }
    glow(ctx, cx + 1, cy + 1, 12 + Math.sin(t * 9), '255,170,90', 0.35);
    if (this.campUsed > 0) {
      ctx.fillStyle = 'rgba(185,167,232,0.85)';
      ctx.fillText('z', cx - 6 + Math.sin(t * 2) * 2, cy - 10 - ((t * 6) % 6));
      if (this.campUsed > 1) ctx.fillText('z', cx + 16 + Math.sin(t * 2 + 1) * 2, cy - 10 - ((t * 6 + 3) % 6));
    }
  }

  private renderCable(ctx: CanvasRenderingContext2D) {
    const g = this.g, f = g.field, ex = g.st.expedition, t = g.time;
    if (!ex.cable || !g.s.exp.cableBuilt || !f.wing.wl) return;
    const x0 = f.left + BLOCK, x1 = f.left + f.width - BLOCK, y = -20;
    if (!g.inView((x0 + x1) / 2, y, f.width / 2)) return;
    // Masten an beiden Enden und Seil mit leichtem Durchhang
    ctx.fillStyle = '#5a3420';
    ctx.fillRect(x0 - 1, y - 4, 3, 14); ctx.fillRect(x1 - 1, y - 4, 3, 14);
    ctx.strokeStyle = 'rgba(200,184,160,0.85)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y - 3); ctx.quadraticCurveTo((x0 + x1) / 2, y + 4, x1, y - 3); ctx.stroke();
    const q = this.gondola, gx = x0 + (x1 - x0) * q, gy = y - 3 + 7 * 4 * q * (1 - q) * 0.5 + 0.5;
    if (hasAnim('expedition2', 'cable_car')) drawSprite(ctx, 'expedition2', 'cable_car', t, gx, gy + 6);
    else {
      ctx.fillStyle = '#b8a890'; ctx.fillRect(gx, gy, 1, 4);
      ctx.fillStyle = '#c06a50'; ctx.fillRect(gx - 5, gy + 4, 11, 7);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(gx - 3, gy + 6, 2, 2); ctx.fillRect(gx + 2, gy + 6, 2, 2);
    }
  }

  /** Lichter: Basislager-Feuer, geortete Ultra-Punkte */
  lights(out: [number, number, number][]) {
    const g = this.g, f = g.field;
    if (g.st.expedition.camp && g.s.exp.campBuilt) { const [cx, cy] = this.campCenter(); out.push([cx, cy, 26]); }
    for (const c of this.ultraFound) if (f.isAlive(c)) { const [x, y] = f.center(c); out.push([x, y, 16]); }
  }
}

/** Zum Testen und für die Karte: Werte für den Bau-Status */
export const BUILD_COSTS = {
  camp: { holz: CAMP_WOOD, zahnrad: CAMP_COGS, kristall: 0 },
  cable: { holz: CABLE_WOOD, zahnrad: CABLE_COGS, kristall: CABLE_CRYSTAL },
  deep: { holz: 0, zahnrad: DEEP_COGS, kristall: DEEP_CRYSTAL },
};
